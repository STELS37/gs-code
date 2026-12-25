import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {createNativeCertificate,verifyNativeCertificate,createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
const gs={refutationKernel:"gs-wasm",timeoutMs:10000,maxWork:2000000};
const source="fn f(x:int,y:int)->int requires x<=y && y<=10 ensures result<=10 = x;";

test("optional GS kernel verifies actual source-bound certificates without weakening identity or witnesses",()=>{
  const r=createNativeCertificate(source,"f");assert.equal(r.status,"proven");
  const baseline=verifyNativeCertificate(source,"f",r.certificate),checked=verifyNativeCertificate(source,"f",r.certificate,gs);
  assert.equal(checked.status,"verified");assert.equal(checked.kernel,"gs-linear-formula-v1");
  assert.equal(checked.obligationHash,baseline.obligationHash);assert.equal(checked.branches,baseline.branches);assert.equal(checked.steps,baseline.steps);
  assert.equal(verifyNativeCertificate(source.replaceAll("x","u"),"f",r.certificate,gs).status,"verified");
  for(const text of [source.replace("= x;","= x+1;"),source.replace("y<=10","y<=11"),source.replace("result<=10","result<10")])
    assert.equal(verifyNativeCertificate(text,"f",r.certificate,gs).status,"rejected");
  for(const change of [c=>c.refutation.branches.pop(),c=>c.refutation.branches[0].steps[0]=["e",0,0,0],
    c=>c.domainWitness.$1="11",c=>c.claim="unreachable",c=>c.lowering="untrusted",c=>c.obligationHash="0".repeat(64)]){
    const bad=structuredClone(r.certificate);change(bad);assert.notEqual(verifyNativeCertificate(source,"f",bad,gs).status,"verified");
  }
  assert.equal(verifyNativeCertificate(source,"f",r.certificate,{refutationKernel:"unknown"}).status,"rejected");
  assert.equal(verifyNativeCertificate(source,"f",r.certificate).kernel,undefined,"host remains the default");
});

test("integer divisibility, unreachable domains and callee preconditions remain distinct",()=>{
  const inputs=["fn f(x:int,b:bool)->int requires b ? 2*x==1 : 3*x==2 ensures result>=0 = x;",
    "fn callee(x:int)->int requires x>=0 ensures result>=0 = x; fn f(x:int)->int requires x>=0 = callee(x);",
    "fn f(x:int,y:int)->int requires x>=0 && y>=0 ensures result>=0 = x*y;",
    "fn f(x:int,b:bool)->int ensures result>=x = b ? x+2 : x+1;"];
  const claims=["unreachable","call-safe","proven","proven"];
  inputs.forEach((text,i)=>{
    const proof=createNativeCertificate(text,"f",{maxWork:2000000,timeoutMs:10000});assert.equal(proof.status,claims[i]);
    const host=verifyNativeCertificate(text,"f",proof.certificate),native=verifyNativeCertificate(text,"f",proof.certificate,gs);
    assert.equal(native.status,"verified",JSON.stringify(native));assert.equal(native.kernel,"gs-linear-formula-v1");
    assert.equal(native.claim,claims[i]);assert.equal(native.branches,host.branches);assert.equal(native.steps,host.steps);
  });
  const safe=createNativeCertificate(inputs[1],"f").certificate;
  assert.equal(verifyNativeCertificate(inputs[1].replace("requires x>=0 ensures","requires x>0 ensures"),"f",safe,gs).status,"rejected");
});

test("native resource exhaustion cannot fall through to the hosted acceptance path",()=>{
  const proof=createNativeCertificate(source,"f").certificate;
  for(const options of [{maxWork:0},{maxBits:0},{maxBits:30},{timeoutMs:0}])
    assert.notEqual(verifyNativeCertificate(source,"f",proof,{...gs,...options}).status,"verified");
  assert.equal(verifyNativeCertificate(source,"f",proof,gs).status,"verified");
  const large="fn f(x:int,y:int)->int requires x<=y && y<=1000000000000 ensures result<=1000000000000 = x;";
  const c=createNativeCertificate(large,"f").certificate;
  assert.equal(verifyNativeCertificate(large,"f",c).status,"verified");
  const bounded=verifyNativeCertificate(large,"f",c,gs);assert.equal(bounded.status,"unknown");
});

test("256 independent source contracts and edited obligations agree under both kernels",()=>{
  for(let i=0;i<256;i++){
    const bound=(i*37)%997-450,factor=1+i%11;
    const text=`fn f(x:int,b:bool)->int requires ${factor}*x<=${factor*bound} ensures result<=${bound+3} = b ? x+2 : x+3;`;
    const proof=createNativeCertificate(text,"f",{timeoutMs:10000,maxWork:2000000});assert.equal(proof.status,"proven");
    const host=verifyNativeCertificate(text,"f",proof.certificate),native=verifyNativeCertificate(text,"f",proof.certificate,gs);
    assert.equal(native.status,"verified",`contract ${i}: ${JSON.stringify(native)}`);
    assert.equal(native.branches,host.branches);assert.equal(native.steps,host.steps);
    assert.equal(verifyNativeCertificate(text.replace("x+3;","x+4;"),"f",proof.certificate,gs).status,"rejected");
  }
});

test("source-bound behavior/goal certificates select GS checking without duplicating the binding logic",async()=>{
  const before="fn f(x:int,y:int)->int requires x<=y && y<=10 = x;",after=before.replace("= x;","= x<=10 ? x : 10;");
  const a=compileNative(before),b=compileNative(after),goal={function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"var",name:"before.result"}]}]};
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    assert.equal((await verifier.verifyGoals(a,b,[goal])).status,"proven");
    assert.equal((await verifier.compareBehavior(a,b)).status,"preserved");
    for(const selector of [{kind:"goal",goal},{kind:"behavior",function:"f"}]){
      const result=await verifier.relationCertificate(a,b,selector);assert.equal(result.status,"available");
      const checked=verifyNativeRelationCertificate(a,b,selector,result.certificate,gs);
      assert.equal(checked.status,"verified");assert.equal(checked.kernel,"gs-linear-formula-v1");
      assert.ok(checked.steps>0);assert.equal(checked.obligationHash,verifyNativeRelationCertificate(a,b,selector,result.certificate).obligationHash);
      assert.equal(verifyNativeRelationCertificate(a,compileNative(before.replace("= x;","= x+1;")),selector,result.certificate,gs).status,"rejected");
      const bad=structuredClone(result.certificate);bad.refutation.branches.pop();
      assert.notEqual(verifyNativeRelationCertificate(a,b,selector,bad,gs).status,"verified");
      const witness=structuredClone(result.certificate);witness.domainWitness.$1="11";
      assert.equal(verifyNativeRelationCertificate(a,b,selector,witness,gs).status,"rejected");
    }
  }finally{await verifier.close();}
});
