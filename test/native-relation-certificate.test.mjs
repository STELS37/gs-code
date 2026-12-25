import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const before="fn f(x:int,y:int) -> int requires x <= y && y <= 10 = x;";
const after=before.replace("= x;","= x <= 10 ? x : 10;");
const goal={function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"var",name:"before.result"}]}]};
const fixture=t=>{const d=mkdtempSync(path.join(tmpdir(),"gs-rel-cert-"));t.after(()=>rmSync(d,{recursive:true,force:true}));return d;};

test("finite result set task proofs retain the historical result and reject forged obligations",async()=>{
  const source="fn f(x:int)->int ensures true=x;";
  const old=compileNative(source,{schema:"gs-code/native-v1"});
  const current=compileNative(source.replace("=x;","=x+1;"),{schema:"gs-code/native-v1"});
  const goal="f: result==before.result+1 || result==before.result+3";
  const selector={kind:"goal",goal};
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.verifyGoals(old,current,[goal]);
    assert.equal(report.status,"proven",JSON.stringify(report));
    assert.equal(report.nativeChecked,0);assert.equal(report.externalChecked,0);
    assert.equal(report.goals[0].method,"finite-result-set");
    const evidence=await v.relationCertificate(old,current,selector);
    assert.equal(evidence.status,"available");
    assert.equal(verifyNativeRelationCertificate(old,current,selector,evidence.certificate).status,"verified");
    const wrong=compileNative(source.replace("=x;","=x+2;"),{schema:"gs-code/native-v1"});
    const failed=await v.verifyGoals(old,wrong,[goal]);
    assert.equal(failed.status,"failed");
    assert.equal(verifyNativeRelationCertificate(old,wrong,selector,{...evidence.certificate,
      obligationHash:failed.goals[0].obligationHash}).status,"rejected");
    assert.equal(verifyNativeRelationCertificate(wrong,current,selector,evidence.certificate).status,"rejected");
    const empty="f when false: result==before.result+1 || result==before.result+3";
    assert.notEqual((await v.verifyGoals(old,current,[empty])).status,"proven");
  }finally{await v.close();}
  const s=await createNativeEditSession({program:old});
  try{
    const r=await s.repair({expectedRevision:0,goals:["f: result!=before.result && result!=x-1 && result!=x+1"],
      maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
    assert.equal(r.preview.taskGoals.goals[0].method,"finite-result-set");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:9}})).value,"7");
  }finally{await s.close();}
});

test("ordinary relational verification produces portable proofs once, without transmitting derivations in summaries",async t=>{
  const dir=fixture(t),a=compileNative(before),b=compileNative(after);
  let v=await createNativeVerifier({solver:"native",proofCacheDir:dir});
  const selectors=[{kind:"goal",goal},{kind:"behavior",function:"f"}];
  const bundles=[];
  try{
    const g=await v.verifyGoals(a,b,[goal]),r=await v.compareBehavior(a,b);
    assert.equal(g.status,"proven");assert.equal(r.status,"preserved");
    for(const row of [g.goals[0],r.functions[0]]){
      assert.equal(row.certificateAvailable,true);assert.equal(row.certificate,undefined);
    }
    for(const selector of selectors){
      const bundle=await v.relationCertificate(a,b,selector);
      assert.equal(bundle.status,"available");
      const checked=verifyNativeRelationCertificate(a,b,selector,bundle.certificate);
      assert.equal(checked.status,"verified");assert.ok(checked.steps>0);
      assert.equal(verifyNativeRelationCertificate(before.replaceAll("x","z"),after.replaceAll("x","z"),selector,bundle.certificate).status,"verified");
      const wrong=structuredClone(bundle.certificate);wrong.refutation.branches.pop();
      assert.equal(verifyNativeRelationCertificate(a,b,selector,wrong).status,"rejected");
      const outside=structuredClone(bundle.certificate);outside.domainWitness.$1="11";
      assert.equal(verifyNativeRelationCertificate(a,b,selector,outside).status,"rejected");
      assert.equal(verifyNativeRelationCertificate(a,compileNative(before.replace("= x;","= x+1;")),selector,bundle.certificate).status,"rejected");
      bundles.push(bundle);
    }
  }finally{await v.close();}
  v=await createNativeVerifier({solver:"native",proofCacheDir:dir});
  try{
    for(let i=0;i<selectors.length;i++)assert.deepEqual(await v.relationCertificate(a,b,selectors[i]),bundles[i]);
    assert.equal((await v.verifyGoals(a,b,[goal])).checked,0);
    assert.equal((await v.compareBehavior(a,b)).checked,0);
  }finally{await v.close();}
  const bundleFile=path.join(dir,"bundle.json"),oldFile=path.join(dir,"before.gs"),nextFile=path.join(dir,"after.gs");
  writeFileSync(bundleFile,JSON.stringify({...bundles[0],selector:selectors[0]}));
  writeFileSync(oldFile,before);writeFileSync(nextFile,after);
  // Run the checker in a separate process with no shared cache configuration.
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const checked=JSON.parse(execFileSync(process.execPath,[cli,"native-relation-certificate-check",oldFile,nextFile,bundleFile],{encoding:"utf8"}));
  assert.equal(checked.status,"verified");assert.equal(checked.claim,"proven");
});
test("unreachable domains, candidate definedness, and transparent identity retain distinct meanings",async()=>{
  const a=compileNative(before),b=compileNative(after),v=await createNativeVerifier({solver:"native"});
  try{
    const impossible={...goal,when:{op:"literal",value:false}};
    assert.equal((await v.verifyGoals(a,b,[impossible])).status,"not-established");
    const selector={kind:"goal",goal:impossible};
    const cert=(await v.relationCertificate(a,b,selector)).certificate;
    assert.equal(cert.claim,"unreachable");
    assert.equal(verifyNativeRelationCertificate(a,b,selector,cert).status,"verified");
    const changedGoal={kind:"goal",goal};
    assert.equal(verifyNativeRelationCertificate(a,b,changedGoal,cert).status,"rejected");
    const narrowed=compileNative(after.replace("y <= 10","y <= 9"));
    assert.equal((await v.verifyGoals(a,narrowed,[goal])).status,"failed");
    assert.equal((await v.relationCertificate(a,narrowed,changedGoal)).status,"not-available");
    const identity={kind:"behavior",function:"f"};
    const e=(await v.relationCertificate(a,a,identity)).certificate;
    assert.equal(verifyNativeRelationCertificate(a,a,identity,e).steps,0);
    assert.equal(verifyNativeRelationCertificate(a,b,identity,e).status,"rejected");
    const original=compileNative("fn h(x:int) -> int = x*x; fn f(x:int) -> int = h(x);");
    const replacement=compileNative("fn h(x:int) -> int = x*x; fn f(x:int) -> int = x*x;");
    const forward=(await v.relationCertificate(original,replacement,identity)).certificate;
    assert.equal(verifyNativeRelationCertificate(original,replacement,identity,forward).method,"execution-identity");
  }finally{await v.close();}
});
test("agent exports the typed goal and its proof for a pending revision",async()=>{
  const session=await createNativeEditSession({source:before});
  try{
    const target={function:"f",section:"body",path:[]};
    const node=await session.inspect({expectedRevision:0,target});
    const preview=await session.preview({expectedRevision:0,goals:[goal],operations:[
      {kind:"replace-expression",target,expectedNode:node.nodeHash,
        expression:{op:"if",args:[{op:"lte",args:[{op:"var",name:"x"},{op:"literal",value:10}]},{op:"var",name:"x"},{op:"literal",value:10}]}}]});
    const bundle=await session.export({expectedRevision:0,id:preview.id,format:"relation-certificate",relation:"goal",goalIndex:0});
    assert.equal(bundle.status,"available");
    assert.equal(verifyNativeRelationCertificate(before,after,bundle.selector,bundle.certificate).status,"verified");
    assert.equal((await session.status({limit:0})).revision,0);
  }finally{await session.close();}
});

test("shared logical premises collapse to one live arithmetic branch",async()=>{
  const count=32;
  const parameters=Array.from({length:count},(_,i)=>"x"+i+":int").join(",");
  const pre=Array.from({length:count-1},(_,i)=>"x"+i+" <= x"+(i+1)).concat("x"+(count-1)+" <= 100").join(" && ");
  const source="fn f("+parameters+") -> int requires "+pre+" = x0;";
  const a=compileNative(source),b=compileNative(source.replace("= x0;","= x0+0;"));
  const goal={function:"f",ensures:[{op:"lte",args:[{op:"var",name:"after.result"},{op:"literal",value:100}]}]};
  const selector={kind:"goal",goal},v=await createNativeVerifier({solver:"native"});
  try{
    assert.equal((await v.verifyGoals(a,b,[goal])).status,"proven");
    const result=await v.relationCertificate(a,b,selector);
    const checked=verifyNativeRelationCertificate(a,b,selector,result.certificate);
    assert.equal(checked.status,"verified");
    assert.equal(checked.branches,1);
    assert.equal(checked.steps,count);
  }finally{await v.close();}
});

test("fixed-product behavioral and guarded task certificates share exact scalar lowering",async()=>{
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const old=compileNative("fn f(x:int)->ints requires x>=0=ints(x,x+1);",{schema});
    const same=compileNative("fn f(x:int)->ints requires x>=0=ints(x+0,1+x);",{schema});
    const next=compileNative("fn f(x:int)->ints requires x>=0=ints(x>0?x+1:x,x+1);",{schema});
    const other=compileNative("fn f(x:int)->ints requires x>=0=ints(x,x+1,0);",{schema});
    const goal="f when x>0: ints_get(result,0,0)==x+1";
    const v=await createNativeVerifier({solver:"native",computationIdentity:false});
    try{
      const report=await v.compareBehavior(old,same);
      assert.equal(report.status,"preserved",JSON.stringify(report));
      const behavior={kind:"behavior",function:"f"};
      const proof=await v.relationCertificate(old,same,behavior);
      assert.equal(proof.status,"available",JSON.stringify(proof));
      assert.equal(verifyNativeRelationCertificate(old,same,behavior,proof.certificate).status,"verified");
      assert.equal((await v.compareBehavior(old,next)).status,"changed");
      assert.equal((await v.compareBehavior(old,other)).status,"changed");
      const g=await v.verifyGoals(old,next,[goal]);
      assert.equal(g.status,"proven",JSON.stringify(g));
      const selector={kind:"goal",goal};
      const goalProof=await v.relationCertificate(old,next,selector);
      assert.equal(goalProof.status,"available",JSON.stringify(goalProof));
      assert.equal(verifyNativeRelationCertificate(old,next,selector,goalProof.certificate).status,"verified");
      assert.equal(verifyNativeRelationCertificate(old,other,selector,goalProof.certificate).status,"rejected");
    }finally{await v.close();}
  }
});

test("guarded semantic execution equivalence is independently checkable without a solver",async()=>{
  const old=compileNative("fn leaf(x:int)->int requires x>=0=x+x; fn f(x:int)->int requires x>=0=leaf(x);");
  const current=compileNative("fn leaf(y:int)->int requires 2*y>=-1=2*y; fn f(y:int)->int requires !(y<0)=leaf(y+0);");
  const bad=compileNative("fn leaf(y:int)->int requires y>=1=2*y; fn f(y:int)->int requires !(y<0)=leaf(y+0);");
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.compareBehavior(old,current);
    assert.equal(report.status,"preserved");
    assert.equal(report.semanticEquivalent,2);assert.equal(report.checked,0);
    assert.equal(report.nativeChecked,0);assert.equal(report.externalChecked,0);
    for(const name of ["leaf","f"]){
      const selector={kind:"behavior",function:name};
      const {status,certificate}=await v.relationCertificate(old,current,selector);
      assert.equal(status,"available");
      assert.equal(certificate.method,"semantic-execution-identity");
      assert.equal(verifyNativeRelationCertificate(old,current,selector,certificate).status,"verified");
      assert.equal(verifyNativeRelationCertificate(old,current,selector,{...certificate,semanticExecutionHash:"0".repeat(64)}).status,"rejected");
      assert.equal(verifyNativeRelationCertificate(old,bad,selector,certificate).status,"rejected");
    }
    const changed=await v.compareBehavior(old,bad);
    assert.equal(changed.status,"changed");assert.equal(changed.semanticEquivalent,0);
    assert.equal(changed.functions.find(f=>f.name==="f").status,"changed");
  }finally{await v.close();}
});
