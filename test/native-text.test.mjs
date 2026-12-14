import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {compileNativeState,stepNativeState,verifyNativeState} from "../src/native-state.mjs";

test("text has exact immutable code-unit semantics in source, IR and executable output",async()=>{
  const p=compileNative('fn f(s:text) -> text = text_concat(text_slice(s,1,3), "!"); fn n(s:text,i:int) -> int = text_at(s,i); fn size(s:text) -> int = text_len(s);');
  assert.deepEqual(compileNative(renderNativeSource(p)),p);
  const m=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)));
  const s="a\uD83D\uDE00z";
  assert.equal(m.nativeFunctions.f(s),"\uD83D\uDE00!");
  assert.equal(m.nativeFunctions.f(s),runNativeProgram(p,"f",{s}));
  assert.equal(m.nativeFunctions.size(s),4n);
  assert.equal(m.nativeFunctions.n(s,1n),0xD83Dn);
  assert.equal(m.nativeFunctions.n(s,10n**40n),-1n);
  assert.equal(m.nativeFunctions.n(s,-1n),-1n);
  assert.throws(()=>compileNative('fn f(s:text) -> int = s + 1;'),/incompatible operands/);
});

test("text construction proves laws and produces actual word counterexamples",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source='fn len(a:text,b:text) -> int ensures result == text_len(a)+text_len(b) = text_len(text_concat(a,b)); fn code(s:text,i:int) -> int ensures result >= -1 && result <= 65535 = text_at(s,i); fn closed() -> int ensures result == 1 = text_at("a",0); fn unresolved(s:text) -> bool ensures result = s == "abc";';
    const p=await v.check(source);
    assert.deepEqual(p.functions.map(f=>f.status),["proven","proven","failed","unknown"]);
    assert.equal(p.externalChecked,0);
    const a=compileNative('fn f(a:text,b:text,c:text) -> text = text_concat(text_concat(a,b),c);');
    const b=compileNative('fn f(a:text,b:text,c:text) -> text = text_concat(a,text_concat(b,c));');
    const c=compileNative('fn f(a:text,b:text,c:text) -> text = text_concat(text_concat(b,a),c);');
    const same=await v.compareBehavior(a,b),different=await v.compareBehavior(a,c);
    assert.equal(same.status,"preserved");assert.equal(same.nativeChecked,0);
    assert.equal(different.status,"changed");assert.equal(different.nativeChecked,0);
    assert.notEqual(different.functions[0].counterexample.before.value,different.functions[0].counterexample.after.value);
  }finally{await v.close();}
});

test("agent derives a text repair from a goal with independent constructive evidence",async()=>{
  const s=await createNativeEditSession({source:'fn f(s:text) -> text ensures text_len(result) >= 0 = s;'});
  try{
    const goals=[{function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"text_concat",args:[{op:"var",name:"before.result"},{op:"literal",type:"text",value:"!"}]}]}]}];
    const r=await s.repair({expectedRevision:0,goals});
    assert.equal(r.status,"solution");assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.externalChecked,0);
    assert.equal((await s.status({limit:0})).revision,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.deepEqual(await s.run({expectedRevision:1,function:"f",arguments:{s:"GS"}}),{revision:1,type:"text",value:"GS!"});
  }finally{await s.close();}
});

test("text state uses typed runtime semantics without claiming unsupported proofs",async()=>{
  const source='state name:text; invariant text_len(before.name) >= 0; op append(s:text) set name = text_concat(before.name,arg.s) ensures after.name == text_concat(before.name,arg.s);';
  const model=compileNativeState(source);
  const result=stepNativeState(model,{name:"GS"},"append",{s:" Code"});
  assert.equal(result.status,"ok");assert.equal(result.after.name,"GS Code");
  const proof=await verifyNativeState(model,{solver:"native"});
  assert.equal(proof.stateSpace,"proven");
  assert.equal(proof.operations[0].status,"unknown");
  assert.equal(proof.externalChecked,0);
});
