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
test("counted polynomial observations clear exact denominators before proof and replay",async()=>{
  const step="fn step(a:int,i:int)->int=a+i*i;",
    formula="n*(n-1)*(2*n-1)",
    source=step+
      "fn sums(n:int)->int requires n>=0 && n>=10 ensures 6*result=="+formula+"=iterate(step,n,0);"+
      "fn squared(n:int)->int requires n>=0 ensures 36*result*result==n*n*(n-1)*(n-1)*(2*n-1)*(2*n-1)=iterate(step,n,0);"+
      "fn bounded(n:int,b:int)->int requires n>=0 && b>=0 ensures 6*result>="+formula+"=iterate(step,n,b);"+
      "fn unguarded(n:int)->int ensures 6*result==(n>=0 ? "+formula+" : 0)=iterate(step,n,0);"+
      "fn bad(n:int)->int requires n>=0 ensures 6*result=="+formula+"+1=iterate(step,n,0);"+
      "fn negative(n:int)->int ensures 6*result=="+formula+"=iterate(step,n,0);"+
      "fn badbound(n:int,b:int)->int requires n>=0 && b>=-1 ensures 6*result>="+formula+"=iterate(step,n,b);";
  const program=compileNative(source),v=await createNativeVerifier({solver:"native",proofSpace:false});
  try{
    const report=await v.checkProgram(program);
    for(const name of ["sums","squared","bounded","unguarded"]){
      const result=report.functions.find(f=>f.name===name),evidence=createNativeCertificate(program,name);
      assert.equal(result.status,"proven",name);assert.equal(evidence.status,"proven",name);
      assert.equal(verifyNativeCertificate(program,name,evidence.certificate).status,"verified",name);
      if(name==="sums"){
        assert.equal(evidence.certificate.method,"total-observation-equation");
        assert.equal(evidence.certificate.domainWitness["$0"],"10");
        assert.equal(verifyNativeCertificate(program,name,{...evidence.certificate,domainWitness:{"$0":"0"}}).status,"rejected");
      }
      if(name==="bounded"){
        assert.equal(evidence.certificate.lowering,"scaled-observation-v1");
        const {lowering,...legacy}=evidence.certificate;
        assert.equal(verifyNativeCertificate(program,name,legacy).status,"rejected");
        assert.equal(verifyNativeCertificate(program,name,{...evidence.certificate,lowering:"untrusted"}).status,"rejected");
      }
    }
    for(const name of ["bad","negative","badbound"]){
      const result=report.functions.find(f=>f.name===name),evidence=createNativeCertificate(program,name);
      assert.equal(result.status,"failed",name);assert.equal(evidence.status,"failed",name);
      assert.deepEqual(result.counterexample.failedPostconditions,[1]);assert.deepEqual(evidence.counterexample.failedPostconditions,[1]);
    }
    assert.ok(BigInt(report.functions.find(f=>f.name==="negative").counterexample.arguments.n)<0n);
  }finally{await v.close();}
  // The zero-count recurrence still eagerly evaluates a partial capture.
  // Clearing a denominator cannot erase that callable's admission.
  const partial="fn positive(x:int)->int requires x>0=x; "+
    "fn step(a:int,i:int,c:int)->int=a+i*i+c-c; "+
    "fn f(n:int,x:int)->int ensures 6*result==(n>=0 ? n*(n-1)*(2*n-1) : 0)=iterate(step,n,0,positive(x));";
  assert.notEqual(createNativeCertificate(partial,"f").status,"proven");
});

test("finite result sets have independently replayable certificates, without scalar search",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-finite-certificate-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const count=256,join=(terms,op)=>terms.length===1?terms[0]:
    "("+join(terms.slice(0,terms.length>>1),op)+op+join(terms.slice(terms.length>>1),op)+")";
  const allowed=join(Array.from({length:count},(_,i)=>"result==x+"+(2*i+1))," || ");
  const excluded=join(Array.from({length:count},(_,i)=>"result!=x+"+(i+1))," && ");
  const p=compileNative("fn allowed(x:int)->int ensures "+allowed+"; fn excluded(x:int)->int ensures "+excluded+";",{schema:"gs-code/native-v1"});
  let v=await createNativeVerifier({solver:"native",proofCacheDir:dir});
  const certificates=[];
  try{
    const r=await v.checkProgram(p);
    assert.equal(r.status,"proven");
    assert.equal(r.nativeChecked,0);assert.equal(r.externalChecked,0);assert.equal(r.constructionChecked,2);
    for(const name of ["allowed","excluded"]){
      const evidence=await v.certificate(p,name);
      assert.equal(evidence.status,"available");
      assert.equal(evidence.certificate.method,"finite-result-set");
      assert.equal(evidence.certificate.refutation,undefined);
      const verified=verifyNativeCertificate(p,name,evidence.certificate);
      assert.equal(verified.status,"verified",JSON.stringify(verified));
      assert.ok(verified.work<40*count,JSON.stringify(verified));
      assert.deepEqual(createNativeCertificate(p,name).certificate,evidence.certificate);
      certificates.push(evidence);
      const tampered={...evidence.certificate,refutation:{}};
      assert.equal(verifyNativeCertificate(p,name,tampered).status,"rejected");
    }
  }finally{await v.close();}
  v=await createNativeVerifier({solver:"native",proofCacheDir:dir});
  try{
    const report=await v.checkProgram(p);
    assert.equal(report.checked,0);assert.equal(report.persistent.hits,2);
    for(const [i,name] of ["allowed","excluded"].entries())
      assert.deepEqual(await v.certificate(p,name),certificates[i]);
  }finally{await v.close();}
  const separate=compileNative("fn f(x:int)->int "+Array.from({length:count},(_,i)=>"ensures result!=x+"+(i+1)).join(" ")+";",{schema:"gs-code/native-v1"});
  const separateProof=createNativeCertificate(separate,"f");
  assert.equal(separateProof.certificate.method,"finite-result-set");
  const separateCheck=verifyNativeCertificate(separate,"f",separateProof.certificate);
  assert.equal(separateCheck.status,"verified");
  assert.ok(separateCheck.work<40*count,JSON.stringify(separateCheck));
  const good="fn f(x:int,b:bool)->int ensures result==x || result==x+1 = ((0==x || 0==x+1) && b)?0:x;";
  const goodProof=createNativeCertificate(good,"f");
  assert.equal(goodProof.certificate.method,"finite-result-set");
  assert.equal(verifyNativeCertificate(good,"f",goodProof.certificate).status,"verified");
  const wrong=good.replace("&& b","|| b");
  const wrongMin="fn f(a:int,b:int)->int ensures result!=a && result!=b = (a>b?a:b)-1;";
  const correctMin=wrongMin.replace("a>b","a<b");
  const minProof=createNativeCertificate(correctMin,"f");
  assert.equal(minProof.certificate.method,"finite-result-set");
  for(const [code,evidence] of [[wrong,goodProof.certificate],[wrongMin,minProof.certificate]]){
    const v=await createNativeVerifier({solver:"native"});
    try{
      const r=await v.check(code);
      assert.equal(r.status,"failed",JSON.stringify(r));
      assert.equal(verifyNativeCertificate(code,"f",{...evidence,obligationHash:r.functions[0].proofHash}).status,"rejected");
    }finally{await v.close();}
  }
  const empty=good.replace("ensures","requires false ensures");
  assert.equal(createNativeCertificate(empty,"f").status,"unreachable");
});

test("exact product-call projection proves selected values without erasing partial computations",async()=>{
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const code="fn pair(x:int)->ints=ints(x+1,7); fn next(x:int)->ints=pair(x); "+
      "fn stable(x:int)->int ensures result==7=ints_get(next(x),1,0); "+
      "fn indexed(x:int,i:int)->int ensures result==(i==0?x+1:i==1?7:-1)=ints_get(next(x),i,-1);";
    const program=compileNative(code,{schema}),changed=compileNative(code.replace("x+1,7","x+2,7")
      .replace("i==0?x+1","i==0?x+2"),{schema});
    for(const name of ["stable","indexed"]){
      const proof=createNativeCertificate(program,name);
      assert.equal(proof.status,"proven",JSON.stringify(proof));
      assert.equal(verifyNativeCertificate(program,name,proof.certificate).status,"verified");
      assert.equal(verifyNativeCertificate(changed,name,proof.certificate).status,"rejected");
    }
    const v=await createNativeVerifier({solver:"native"});
    try{
      const report=await v.checkProgram(program);
      assert.equal(report.functions.find(f=>f.name==="stable").status,"proven");
      const comparison=await v.compareBehavior(program,changed);
      assert.equal(comparison.functions.find(f=>f.name==="stable").status,"preserved");
      assert.equal(comparison.functions.find(f=>f.name==="indexed").status,"changed");
    }finally{await v.close();}
    const partial=[
      "fn risky(x:int)->int requires x>=0=x; fn pair(x:int)->ints=ints(risky(x),7); fn stable(x:int)->int ensures result==7=ints_get(pair(x),1,0);",
      "fn risky(x:int)->int requires x>=0=x; fn pair(x:int,y:int)->ints=ints(x,7); fn stable(x:int)->int ensures result==7=ints_get(pair(x,risky(x)),1,0);",
      "fn pair(x:int)->ints requires x>=0=ints(x,7); fn stable(x:int)->int ensures result==7=ints_get(pair(x),1,0);"
    ];
    for(const source of partial){
      const p=compileNative(source,{schema}),v=await createNativeVerifier({solver:"native"});
      try{
        const r=await v.checkProgram(p);
        assert.notEqual(r.functions.find(f=>f.name==="stable").status,"proven",source);
        assert.notEqual(createNativeCertificate(p,"stable").status,"proven",source);
      }finally{await v.close();}
    }
  }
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
