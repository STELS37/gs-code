import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {emitNativePythonScalarModule} from "../src/native-python-codegen.mjs";
import {nativeFunctions as emitter} from "../scripts/legacy-archive/generated/native-emitter.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

test("GS executable emitter preserves exact operators and target-specific syntax",()=>{
  const a="p0",b="p1",c="p2";
  for(const [op,j,p] of [["add","+","+"],["sub","-","-"],["mul","*","*"],
    ["eq","===","=="],["ne","!==","!="],["lt","<","<"],["lte","<=","<="],
    ["gt",">",">"],["gte",">=",">="],["and","&&","and"],["or","||","or"]]){
    assert.equal(emitter["js_"+op](a,b),"("+a+j+b+")");
    assert.equal(emitter["py_"+op](a,b),"("+a+" "+p+" "+b+")");
  }
  assert.equal(emitter.js_if(a,b,c),"(p0?p1:p2)");
  assert.equal(emitter.py_if(a,b,c),"(p1 if p0 else p2)");
  assert.equal(emitter.js_neg(a),"(-p0)");
  assert.equal(emitter.py_neg(a),"(-p0)");
  assert.equal(emitter.js_not(a),"(!p0)");
  assert.equal(emitter.py_not(a),"(not p0)");
  assert.equal(emitter.js_eq_ints(a,b),"(nativeEqual(p0,p1))");
  assert.equal(emitter.js_ne_ints(a,b),"(!nativeEqual(p0,p1))");
  assert.equal(emitter.js_int("-3"),"(-3n)");
  assert.equal(emitter.py_int("-","ff"),"-0xff");
  assert.equal(emitter.emit_call("f0",""),"f0()");
  assert.equal(emitter.js_slot("s0","f0()"),"(s0??=f0())");
  assert.equal(emitter.js_step("f0","ctx,false,...xs"),"(...xs)=>f0(ctx,false,...xs)");
});

test("GS emission drives the real backends and preserves typed lazy execution",async()=>{
  const source="fn check(x:int)->int requires x>=0=x+1; fn f(x:int,b:bool)->int=b?check(x):int(-3); fn g(a:int,b:int)->bool=!(a<b)&&a!=b; fn n(a:ints,b:ints)->bool=a!=b; fn q(a:text,b:text)->bool=a==b;";
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema});
    const m=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p,{optimize:false})));
    assert.equal(m.nativeFunctions.f(-5n,false),-3n);
    assert.throws(()=>m.nativeFunctions.f(-5n,true),/precondition/);
    for(const x of [-1n,0n,4n,10n**80n])for(const y of [-1n,0n,4n]){
      assert.equal(m.nativeFunctions.g(x,y),runNativeProgram(p,"g",{a:x,b:y}));
    }
    assert.equal(m.nativeFunctions.n([1n,2n],[1n,2n]),false);
    assert.equal(m.nativeFunctions.n([1n],[2n]),true);
    assert.equal(m.nativeFunctions.q("a\uD800","a\uD800"),true);
  }
  const py=emitNativePythonScalarModule(compileNative("fn f(a:int,b:int,c:bool)->int=c?a-b:int(-255);"));
  assert.match(py,/return \(\(p0 - p1\) if p2 else -0xff\)/);
});

test("the live GS emitter proves length contracts by composing text laws with exact integer algebra",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const module=compileNative(readFileSync(new URL("../src/selfhost/emitter.gs",import.meta.url),"utf8"));
    const report=await v.checkProgram(module);
    assert.equal(report.status,"proven");
    assert.equal(report.functions.length,35);
    assert.equal(report.externalChecked,0);
    const p=await v.check([
      'fn valid(a:text,b:text)->text ensures text_len(result)==text_len(b)+text_len(a)+3 = text_concat(text_concat("(",a),text_concat(b,")!"));',
      'fn wrong(a:text,b:text)->text ensures text_len(result)==text_len(a)+text_len(b)+1 = text_concat(a,b);',
      'fn wrong_word(a:text,b:text)->text ensures result==text_concat(b,a) = text_concat(a,b);',
      'fn mixed(a:ints,b:ints)->int ensures result==ints_len(a)+ints_len(b) = ints_len(ints_concat(b,a));'
    ].join("\n"));
    assert.equal(p.functions[0].status,"proven");
    assert.notEqual(p.functions[1].status,"proven");
    assert.notEqual(p.functions[2].status,"proven");
    assert.equal(p.functions[3].status,"proven");
  }finally{await v.close();}
});

test("signature discovery preserves forward calls and diagnostic precedence with cached declarations",()=>{
  const p=compileNative('fn first(a:int)->int=last(a); fn last(b:int)->int=b+1; fn quoted()->text="; fn hidden()";');
  assert.equal(runNativeProgram(p,"first",{a:4}),5n);
  assert.equal(runNativeProgram(p,"quoted",{}),"; fn hidden()");
  assert.throws(()=>compileNative("fn f(x:int,x:int)->int=x; fn g(x:int)->bad=x;"),/expected native type/);
  assert.throws(()=>compileNative("fn f(x:int,x:int)->int=x; fn g()->int=1;"),/duplicate parameter x at offset 13/);
  assert.throws(()=>compileNative("fn f()->int=unknown; fn g(x:int,x:int)->int=x;"),/unknown expression or variable/);
});
