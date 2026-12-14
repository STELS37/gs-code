import test from "node:test";
import assert from "node:assert/strict";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compareNativeContracts} from "../src/native-contract-compat.mjs";

const source="fn f(x:int) -> int requires x >= 0 ensures result > x = x + 1;";
const edit=async (s,section,operator,clause)=>{
  const target={function:"f",section,path:[],...(clause===undefined?{}:{clause})};
  const node=await s.inspect({expectedRevision:0,target});
  return {kind:"replace-operator",target,expectedNode:node.nodeHash,operator};
};

test("changing a requirement together with the implementation does not hide an old-contract regression",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const operations=[await edit(s,"body","sub"),await edit(s,"ensures","lt",0)];
    const p=await s.preview({expectedRevision:0,operations});
    assert.equal(p.status,"proven");
    assert.equal(p.contractCompatibility.status,"regression");
    const f=p.contractCompatibility.functions[0];
    assert.equal(f.name,"f");assert.equal(f.preChanged,false);assert.equal(f.postChanged,true);
    assert.deepEqual(f.counterexample.failedPostconditions,[1]);
    assert.equal(BigInt(f.counterexample.result),BigInt(f.counterexample.arguments.x)-1n);
    assert.equal((await s.status({expectedRevision:0,id:p.id,limit:0})).contractCompatibility.status,"regression");
    assert.equal((await s.run({expectedRevision:0,function:"f",arguments:{x:0}})).value,"1");
    const accepted=await s.accept({expectedRevision:0,id:p.id});
    assert.equal(accepted.contractCompatibility.status,"regression");
    assert.equal(accepted.revision,1); // evidence does not override explicit acceptance
  }finally{await s.close();}
});

test("strengthened preconditions expose previously valid inputs that are now rejected",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const p=await s.preview({expectedRevision:0,operations:[await edit(s,"requires","gt",0)]});
    assert.equal(p.status,"proven");
    const f=p.contractCompatibility.functions[0];
    assert.equal(f.status,"regression");assert.equal(f.preChanged,true);
    assert.equal(f.counterexample.failure,"call-precondition");
    assert.deepEqual(f.counterexample.arguments,{x:"0"});
    assert.equal(f.counterexample.callee,"f");
  }finally{await s.close();}
});

test("changed specifications can preserve old execution guarantees without claiming identical specifications",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const p=await s.preview({expectedRevision:0,operations:[await edit(s,"ensures","gte",0)]});
    assert.equal(p.status,"proven");
    assert.equal(p.contractCompatibility.status,"preserved");
    assert.equal(p.contractCompatibility.functions[0].postChanged,true);
    assert.equal(p.contractCompatibility.promiseStatus,"changed");
    const implication=p.contractCompatibility.functions[0].promiseImplication;
    assert.equal(implication.status,"failed");
    assert.equal(implication.counterexample.permittedResult,implication.counterexample.arguments.x);
    assert.deepEqual(implication.counterexample.failedPreviousPostconditions,[1]);
    assert.match(p.contractCompatibility.scope,/not establish equivalence/);
    const body=await s.preview({expectedRevision:0,operations:[await edit(s,"body","sub")]});
    assert.equal(body.status,"failed");
    assert.equal(body.contractCompatibility,undefined);
  }finally{await s.close();}
});

test("comparison supports renamed parameters, unreachable baseline and shadowed function name",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const old=compileNative("fn f(f:int) -> int requires f >= 0 ensures result > f = f + 1;");
    const next=compileNative("fn f(x:int) -> int requires x > 0 ensures result > x = x + 1;");
    const p=await compareNativeContracts(verifier,old,next);
    assert.equal(p.status,"regression");
    assert.deepEqual(p.functions[0].counterexample.arguments,{f:"0"});
    const impossible=compileNative("fn f(x:int) -> int requires x < 0 && x >= 0 ensures result > x = x + 1;");
    const p2=await compareNativeContracts(verifier,impossible,next);
    assert.equal(p2.status,"not-established");
    assert.equal(p2.functions[0].status,"unreachable");
    const renamed=compileNative("fn f(x:int) -> int requires x >= 0 ensures result > x = x + 1;");
    assert.equal(await compareNativeContracts(verifier,old,renamed),undefined);
  }finally{await verifier.close();}
});

test("stronger promises preserve old guarantees; boolean results and renamed arguments retain witness meaning",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const old=compileNative("fn f(x:int) -> int ensures result >= x = x + 1;");
    const next=compileNative("fn f(y:int) -> int ensures result > y = y + 1;");
    const stronger=await compareNativeContracts(v,old,next);
    assert.equal(stronger.status,"preserved");assert.equal(stronger.promiseStatus,"preserved");
    assert.equal(stronger.functions[0].promiseImplication.status,"proven");
    const a=compileNative("fn f(x:bool) -> bool ensures result == x = x;");
    const b=compileNative("fn f(y:bool) -> bool ensures true = y;");
    const weaker=await compareNativeContracts(v,a,b);
    assert.equal(weaker.status,"preserved");assert.equal(weaker.promiseStatus,"changed");
    const w=weaker.functions[0].promiseImplication.counterexample;
    assert.equal(w.permittedResult,!w.arguments.x);
    assert.deepEqual(w.failedPreviousPostconditions,[1]);
  }finally{await v.close();}
});
