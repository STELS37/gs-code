import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {createNativeCertificate,verifyNativeCertificate,createNativeVerifier} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const source="fn f(x:int,y:int) -> int requires x <= y && y <= 10 ensures result <= 10 = x;";
test("proof production retains a compact derivation; checking binds to the actual obligation",()=>{
  const r=createNativeCertificate(source,"f");
  assert.equal(r.status,"proven");
  const checked=verifyNativeCertificate(source,"f",r.certificate);
  assert.equal(checked.status,"verified");assert.equal(checked.branches,1);assert.ok(checked.steps>0);
  assert.equal(verifyNativeCertificate(source.replaceAll("x","u"),"f",r.certificate).status,"verified");
  assert.equal(verifyNativeCertificate(source.replace("= x;","= x+1;"),"f",r.certificate).status,"rejected");
  const mutations=[
    c=>c.refutation.branches.pop(),
    c=>c.refutation.branches[0].steps[0]=["e",0,0,0],
    c=>c.refutation.branches[0].contradiction=0,
    c=>c.domainWitness.$1="11",
    c=>c.claim="unreachable"
  ];
  for(const mutate of mutations){
    const bad=structuredClone(r.certificate);mutate(bad);
    assert.equal(verifyNativeCertificate(source,"f",bad).status,"rejected");
  }
});
test("integer divisibility, Boolean alternatives and callee safety have explicit evidence",()=>{
  const parity="fn f(x:int,b:bool) -> int requires b ? 2*x == 1 : 3*x == 2 ensures result >= 0 = x;";
  const r=createNativeCertificate(parity,"f");
  assert.equal(r.status,"unreachable");
  assert.equal(verifyNativeCertificate(parity,"f",r.certificate).status,"verified");
  assert.ok(r.certificate.refutation.branches.length>1);
  assert.ok(r.certificate.refutation.branches.some(b=>b.steps.some(s=>s[0]==="d")));
  const calls="fn callee(x:int) -> int requires x >= 0 ensures result >= 0 = x; fn f(x:int) -> int requires x >= 0 = callee(x);";
  const safety=createNativeCertificate(calls,"f");
  assert.equal(safety.status,"call-safe");
  assert.equal(verifyNativeCertificate(calls,"f",safety.certificate).status,"verified");
  assert.equal(verifyNativeCertificate(calls.replace("requires x >= 0 ensures","requires x > 0 ensures"),"f",safety.certificate).status,"rejected");
  const broken=createNativeCertificate(calls.replace("requires x >= 0 = callee","requires x >= -1 = callee"),"f");
  assert.equal(broken.status,"failed");assert.equal(broken.counterexample.failure,"call-precondition");
  const product="fn f(x:int,y:int) -> int requires x >= 0 && y >= 0 ensures result >= 0 = x*y;";
  const productProof=createNativeCertificate(product,"f");
  assert.equal(productProof.status,"proven");
  assert.equal(verifyNativeCertificate(product,"f",productProof.certificate).status,"verified");
  assert.equal(verifyNativeCertificate(product.replace("y >= 0","y >= -1"),"f",productProof.certificate).status,"rejected");
});
test("ordinary verification produces evidence once and can retrieve it from a new verifier",async t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-certificate-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const p=compileNative(source);
  let v=await createNativeVerifier({solver:"native",proofCacheDir:directory});
  let evidence;
  try{
    const report=await v.checkProgram(p);
    assert.equal(report.status,"proven");assert.equal(report.functions[0].certificateAvailable,true);
    assert.equal(report.functions[0].certificate,undefined);
    evidence=await v.certificate(p,"f");
    assert.equal(evidence.status,"available");
  }finally{await v.close();}
  v=await createNativeVerifier({solver:"native",proofCacheDir:directory});
  try{
    const retrieved=await v.certificate(p,"f");
    assert.deepEqual(retrieved,evidence);
    assert.equal(verifyNativeCertificate(p,"f",retrieved.certificate).status,"verified");
    const report=await v.checkProgram(p);
    assert.equal(report.checked,0);assert.equal(report.persistent.hits,1);
  }finally{await v.close();}
});
test("agent exports a certificate without changing a revision or invoking proof search",async()=>{
  const s=await createNativeEditSession({source});
  try{
    const e=await s.export({expectedRevision:0,format:"certificate",function:"f"});
    assert.equal(e.status,"available");
    assert.equal(verifyNativeCertificate(source,"f",e.certificate).status,"verified");
    assert.equal((await s.status({limit:0})).revision,0);
  }finally{await s.close();}
});

test("fixed-product contracts lower to portable scalar certificates without losing domain checks",()=>{
  const source="fn f(x:int,i:int)->ints requires x>=0 && 0<=i<2 ensures ints_get(result,i,0)>=0=ints(x,x+1);";
  const r=createNativeCertificate(source,"f");
  assert.equal(r.status,"proven",JSON.stringify(r));
  assert.equal(verifyNativeCertificate(source,"f",r.certificate).status,"verified");
  assert.equal(verifyNativeCertificate(source.replace("x,x+1","x,x-1"),"f",r.certificate).status,"rejected");
  const failed=createNativeCertificate(source.replace("x,x+1","x,x-1"),"f");
  assert.equal(failed.status,"failed");
  const set="fn f(x:int,i:int)->ints requires 0<=i<2 ensures ints_get(result,i,0)==x=ints_set(ints(0,0),i,x);";
  const update=createNativeCertificate(set,"f");
  assert.equal(update.status,"proven",JSON.stringify(update));
  assert.equal(verifyNativeCertificate(set,"f",update.certificate).status,"verified");
  const unreachable=createNativeCertificate(source.replace("x>=0","x>=0 && x<0"),"f");
  assert.equal(unreachable.status,"unreachable");
  assert.equal(verifyNativeCertificate(source.replace("x>=0","x>=0 && x<0"),"f",unreachable.certificate).status,"verified");
});
