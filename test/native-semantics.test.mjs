import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,evaluateNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {evaluateNativeGraph} from "../src/native-expression-graph.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {invocationSignature,nativeTypes} from "../src/native-values.mjs";

function referenceSignature(op,types){
  if(op==="call")return {parameters:types};
  if(op==="map_ints"&&types.length>=1&&types[0]==="ints")
    return {parameters:["int","int",...types.slice(1)],stepResult:"int",resultType:"ints"};
  if(op==="iterate"&&types.length>=2&&types[0]==="int")
    return {parameters:[types[1],"int",...types.slice(2)],stepResult:types[1],resultType:types[1]};
  if(op==="fold"&&types.length>=2&&["ints","text"].includes(types[0]))
    return {parameters:[types[1],"int","int",...types.slice(2)],stepResult:types[1],resultType:types[1]};
}
test("GS signature plans preserve every typed invocation shape through four arguments",()=>{
  let count=0;
  function check(types){
    for(const op of ["call","map_ints","iterate","fold","unknown"]){
      assert.deepEqual(invocationSignature(op,types.map(type=>({type}))),referenceSignature(op,types));
      count++;
    }
    if(types.length<4)for(const type of nativeTypes)check([...types,type]);
  }
  check([]);
  assert.equal(count,1705);
});

test("GS construction plans preserve typed trees, association and exact source round trips",()=>{
  const source=[
    "fn f(a:int,b:int,c:int)->int=-a+b*c-a;",
    "fn g(a:bool,b:bool,c:bool)->bool=!(a&&b)||c?a:b?c:a;",
    "fn h(a:int,b:int,c:int)->int=a-(b-c);",
    "fn k(a:int)->int="+"(".repeat(360)+"a"+")".repeat(360)+";"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema});
    assert.deepEqual(p,compileNative(renderNativeSource(p),{schema}));
    assert.deepEqual(p,validateNativeProgram(JSON.parse(JSON.stringify(p))));
    assert.equal(runNativeProgram(p,"f",{a:2,b:3,c:4}),8n);
    assert.equal(runNativeProgram(p,"h",{a:10,b:8,c:3}),5n);
    assert.equal(runNativeProgram(p,"k",{a:42}),42n);
  }
  assert.throws(()=>compileNative("fn f(a:int)->int=a?1:2;"),/incompatible operands for if/);
  assert.throws(()=>compileNative("fn f(a:int)->int=1+true;"),/incompatible operands for add/);
  assert.throws(()=>compileNative("fn f(a:bool)->int=a?1;"),/expected ":"/);
});

test("native selection is lazy in direct, graph and generated execution",async()=>{
  const source=[
    "fn positive(x:int)->int requires x>=0=x+1;",
    "fn check(x:int)->bool requires x>=0=x>0;",
    "fn f(b:bool,x:int)->int=b?positive(x):positive(0);",
    "fn a(b:bool,x:int)->bool=b&&check(x);",
    "fn o(b:bool,x:int)->bool=b||check(x);"
  ].join("\n");
  const p=compileNative(source),functions=new Map(p.functions.map(f=>[f.name,f]));
  const m=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)));
  for(const [name,b,expected] of [["f",false,1n],["a",false,false],["o",true,true]]){
    const body=functions.get(name).body,env=new Map([["b",b],["x",-1n]]);
    assert.equal(evaluateNative(body,env,functions),expected);
    assert.equal(evaluateNativeGraph([body],env,functions)[0],expected);
    assert.equal(m.nativeFunctions[name](b,-1n),expected);
    const bad=new Map(env);bad.set("b",!b);
    assert.throws(()=>evaluateNative(body,bad,functions),/precondition/);
    assert.throws(()=>evaluateNativeGraph([body],bad,functions),/precondition/);
    assert.throws(()=>m.nativeFunctions[name](!b,-1n),/precondition/);
  }
});

test("GS scalar and equality semantics agree across both interpreters and compiled output",async()=>{
  const p=compileNative([
    "fn calc(a:int,b:int)->int=-a+a*b-b;",
    "fn cmp(a:int,b:int)->bool=a<b||a<=b||a>b||a>=b;",
    ...nativeTypes.flatMap(t=>["eq","ne"].map(op=>"fn "+op+"_"+t+"(a:"+t+",b:"+t+")->bool=a"+(op==="eq"?"==":"!=")+"b;"))
  ].join("\n"));
  const m=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)));
  const values={int:[-1n,0n,1n,10n**80n],bool:[false,true],text:["","a","\uD800","\uD83D\uDE00"],ints:[[],[1n],[1n,2n],[1n,2n],[2n,1n]]};
  for(const t of nativeTypes)for(const a of values[t])for(const b of values[t]){
    const same=t==="ints"?a.length===b.length&&a.every((x,i)=>x===b[i]):a===b;
    for(const op of ["eq","ne"]){
      const name=op+"_"+t,expected=op==="eq"?same:!same;
      const fn=p.functions.find(f=>f.name===name),env=new Map([["a",a],["b",b]]);
      assert.equal(evaluateNative(fn.body,env),expected);
      assert.equal(evaluateNativeGraph([fn.body],env)[0],expected);
      assert.equal(m.nativeFunctions[name](a,b),expected);
    }
  }
  for(const a of values.int)for(const b of values.int){
    assert.equal(runNativeProgram(p,"calc",{a,b}),-a+a*b-b);
    assert.equal(m.nativeFunctions.calc(a,b),-a+a*b-b);
    assert.equal(runNativeProgram(p,"cmp",{a,b}),true);
  }
});

test("the live compiler establishes its own native semantic module contracts",async()=>{
  const p=compileNative(readFileSync(new URL("../src/selfhost/semantics.gs",import.meta.url),"utf8"));
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const result=await verifier.checkProgram(p);
    assert.equal(result.status,"proven");
    assert.deepEqual(result.functions.map(f=>f.name).sort(),p.functions.map(f=>f.name).sort());
    for(const name of ["sum","count","all","any","filter_ints"])
      assert.ok(result.functions.some(f=>f.name==="reduction_"+name&&f.status==="proven"));
    assert.ok(result.functions.every(f=>f.status==="proven"));
  }finally{await verifier.close();}
});
