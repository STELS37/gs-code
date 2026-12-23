import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,existsSync,readdirSync,statSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier,verifyNativeCertificate,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {openNativeProofCache} from "../src/native-proof-cache.mjs";
import {nativeProofSpaceDirectory} from "../src/native-proof-space.mjs";
import {nativeFormulaKey,nativeFormulaIdentity,nativeFormulaEvidence,reuseNativeFormula,nativeCanonicalFormulaEvidence,reuseNativeCanonicalFormula,nativeTheoremCore,nativeTheoremAnchors,transferNativeTheorem,createNativeBranchCandidates,nativeKnowledgeSchema} from "../src/native-knowledge.mjs";
import {canonicalNativeComponents,canonicalNativeEmbedding} from "../src/native-theorem-canonical.mjs";
import {createLinearAlgebra} from "../src/native-linear.mjs";
import {linearRefutationSchema,checkLinearRefutation} from "../src/native-linear-certificate.mjs";

const fixture=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-knowledge-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
const names=Array.from({length:32},(_,i)=>"x"+i),parameters=names.map(n=>n+":int").join(",");
const premise=names.slice(1).map((n,i)=>names[i]+"<="+n).join(" && ")+" && x31<=10";
const source=(name,body="x0",post="result<=10")=>"fn "+name+"("+parameters+")->int requires "+premise+(post?" ensures "+post:"")+"="+body+";";
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
async function check(space,text,options={theoremAbstraction:false}){
  const v=await createNativeVerifier({solver:"native",proofSpace:space,...options});
  try{
    const program=compileNative(text),report=await v.checkProgram(program);
    const cert=await v.certificate(program,program.functions[0].name);
    return {report,cert};
  }finally{await v.close();}
}
function formulaKey(domain=false){
  const params=names.map((_,i)=>({name:"$"+i,type:"int"})),a=createLinearAlgebra(params);
  const xs=params.map(p=>a.variable(p.type,p.name)),limit=a.constant("int",10n);
  const pre=a.and(...xs.slice(1).map((x,i)=>a.binary("lte",xs[i],x)),a.binary("lte",xs.at(-1),limit));
  return nativeFormulaKey(domain?pre:a.and(pre,a.not(a.binary("lte",xs[0],limit))),params);
}
test("the same independently checked refutation serves different source obligations, without sharing false claims",async t=>{
  const dir=fixture(t),a=source("first"),b=source("second","x0+x1-x1"),bad=source("bad","x0+1");
  const first=await check(dir,a),second=await check(dir,b);
  assert.equal(first.report.status,"proven");assert.equal(first.report.knowledge.writes,2);
  assert.equal(second.report.status,"proven");assert.equal(second.report.persistent.hits,0);
  assert.notEqual(first.report.functions[0].proofHash,second.report.functions[0].proofHash);
  assert.equal(second.report.checked,0);assert.equal(second.report.semanticReused,1);
  assert.equal(second.report.propertyPersistent.hits,1);
  assert.equal(second.report.knowledge.hits,0);assert.equal(second.report.knowledge.checks,0);
  assert.equal(second.report.knowledge.searches,0);assert.equal(second.report.knowledge.writes,0);
  // Explicit portable export checks the current refutation lazily.
  assert.equal(second.cert.status,"available");
  assert.equal(verifyNativeCertificate(b,"second",second.cert.certificate).status,"verified");
  assert.equal(verifyNativeCertificate(b,"second",first.cert.certificate).status,"rejected");
  const failed=await check(dir,bad);
  assert.equal(failed.report.status,"failed");assert.equal(failed.report.knowledge.hits,0);
  assert.ok(failed.report.functions[0].counterexample);
  const key=formulaKey(),disk=openNativeProofCache(dir);
  try{
    assert.equal(disk.readKnowledge(key).status,"hit");
    // Even an authenticated but mathematically invalid candidate is not
    // accepted as proof. The ordinary solver must establish it again.
    disk.writeKnowledge([[key,{schema:nativeKnowledgeSchema,status:"unsat",certificate:{schema:linearRefutationSchema,branches:[]}}],
      [formulaKey(true),{schema:nativeKnowledgeSchema,status:"sat",witness:names.map(()=> "100")}]]);
  }finally{disk.close();}
  const third=source("third","x0+x2-x2"),repaired=await check(dir,third);
  assert.equal(repaired.report.semanticReused,1);
  assert.equal(repaired.report.knowledge.invalid,0);
  assert.equal(repaired.report.knowledge.hits,0);
  assert.equal(repaired.report.status,"proven");
  assert.equal(verifyNativeCertificate(third,"third",repaired.cert.certificate).status,"verified");
  // The corrupted refutation and domain witness were not needed for
  // local semantic reuse. Explicit export must reconstruct valid ones.
  const repairedDisk=openNativeProofCache(dir);
  try{
    assert.ok(repairedDisk.readKnowledge(key).result.certificate.branches.length);
    assert.notDeepEqual(repairedDisk.readKnowledge(formulaKey(true)).result.witness,names.map(()=>"100"));
  }finally{repairedDisk.close();}
});
test("default CLI sessions in independent project directories share one bounded semantic space",t=>{
  const root=fixture(t),space=path.join(root,"knowledge");
  const a=path.join(root,"project-a"),b=path.join(root,"project-b");
  mkdirSync(a);mkdirSync(b);
  writeFileSync(path.join(a,"source.gs"),source("first"));
  writeFileSync(path.join(b,"source.gs"),source("second","x0+x1-x1"));
  const run=(cwd,args=[])=>JSON.parse(execFileSync(process.execPath,[cli,"native-check","source.gs","--solver","native",...args],
    {cwd,env:{...process.env,GS_CODE_PROOF_SPACE:space},encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  const first=run(a),second=run(b),again=run(b);
  assert.equal(first.proofSpace.shared,true);
  assert.equal(second.checked,0);assert.equal(second.semanticReused,1);
  assert.equal(second.propertyPersistent.hits,1);assert.equal(second.knowledge.hits,0);
  assert.equal(again.checked,0);assert.equal(again.semanticReused,1);
  assert.equal(again.propertyPersistent.hits,1);
  assert.deepEqual(readdirSync(a),["source.gs"]);assert.deepEqual(readdirSync(b),["source.gs"]);
  assert.ok(readdirSync(space).every(n=>n==="key"||/^memo-[0-9a-f]{2}\.pack$/.test(n)));
  if(process.getuid)assert.equal(statSync(space).mode&0o077,0);
  const isolated=run(b,["--proof-cache",path.join(root,"isolated")]);
  assert.equal(isolated.checked,1);assert.equal(isolated.knowledge,undefined);
  assert.equal(isolated.persistent.hits,0);
});
test("durable edit sessions automatically reuse proof evidence across distinct program journals",async t=>{
  const root=fixture(t),space=path.join(root,"shared"),old=process.env.GS_CODE_PROOF_SPACE;
  process.env.GS_CODE_PROOF_SPACE=space;
  t.after(()=>{if(old===undefined)delete process.env.GS_CODE_PROOF_SPACE;else process.env.GS_CODE_PROOF_SPACE=old;});
  const a=path.join(root,"store-a"),b=path.join(root,"store-b");
  for(const [dir,text] of [[a,source("first")],[b,source("renamed")]]){
    const store=openNativeStore(dir);
    try{store.initialize(compileNative(text));}finally{store.close();}
  }
  const first=await createNativeEditSession({store:openNativeStore(a)});
  try{assert.equal((await first.status({limit:0})).verification.checked,1);}finally{await first.close();}
  const second=await createNativeEditSession({store:openNativeStore(b)});
  try{
    const result=await second.status({limit:0,includeResources:true});
    assert.equal(result.verification.checked,0);assert.equal(result.verification.persistent.hits,1);
    assert.equal(result.revision,0);
  }finally{await second.close();}
  assert.equal(existsSync(path.join(a,"proof-memo")),false);assert.equal(existsSync(path.join(b,"proof-memo")),false);
  assert.equal(nativeProofSpaceDirectory(true,{GS_CODE_PROOF_SPACE:space}),space);
});
test("formula-level knowledge is available to independent task goals and still yields current portable certificates",async t=>{
  const dir=fixture(t),goal={function:"f",ensures:[{op:"lte",args:[{op:"var",name:"after.result"},{op:"literal",value:10}]}]};
  const before=compileNative(source("f","x0","")),a=compileNative(source("f","x0+x1-x1","")),b=compileNative(source("f","x0+x2-x2",""));
  let v=await createNativeVerifier({solver:"native",proofSpace:dir});
  let first;
  try{first=await v.verifyGoals(before,a,[goal]);assert.equal(first.status,"proven");assert.ok(first.knowledge.writes>0);}finally{await v.close();}
  v=await createNativeVerifier({solver:"native",proofSpace:dir});
  try{
    const second=await v.verifyGoals(before,b,[goal]);
    assert.equal(second.status,"proven");assert.notEqual(first.goals[0].obligationHash,second.goals[0].obligationHash);
    assert.equal(second.checked,0);assert.equal(second.semanticReused,1);
    assert.equal(second.semanticPersistent.hits,1);
    assert.equal(second.knowledge.hits,0);
    const selector={kind:"goal",goal};
    const evidence=await v.relationCertificate(before,b,selector);
    assert.equal(evidence.status,"available");
    assert.equal(verifyNativeRelationCertificate(before,b,selector,evidence.certificate).status,"verified");
  }finally{await v.close();}
});

test("integer translation shares mathematical knowledge across different numeric boundaries and source obligations",async t=>{
  const dir=fixture(t);
  const shifted=(name,limit,bad=false)=>"fn "+name+"("+parameters+")->int requires "+
    names.slice(1).map((n,i)=>names[i]+"<="+n).join(" && ")+" && x31<="+limit+
    " ensures result<="+limit+"="+(bad?"x0+1":"x0")+";";
  const seed=await check(dir,shifted("origin","10"));
  assert.equal(seed.report.knowledge.writes,2);
  for(const [i,limit] of ["-100000000000000000000","0","1000000000000000000000000000000"].entries()){
    const text=shifted("translated"+i,limit);
    const result=await check(dir,text);
    assert.equal(result.report.status,"proven");
    assert.notEqual(result.report.functions[0].proofHash,seed.report.functions[0].proofHash);
    assert.equal(result.report.persistent.hits,0);
    assert.equal(result.report.knowledge.refutationHits,1);
    assert.equal(result.report.knowledge.witnessHits,1);
    assert.equal(result.report.knowledge.searches,0);
    assert.equal(verifyNativeCertificate(text,"translated"+i,result.cert.certificate).status,"verified");
  }
  const bad=await check(dir,shifted("bad","-987654321",true));
  assert.equal(bad.report.status,"failed");assert.equal(bad.report.knowledge.refutationHits,0);
  const other=await check(dir,shifted("badAgain","123456789",true));
  assert.equal(other.report.status,"failed");assert.equal(other.report.knowledge.witnessHits,1);
  const witness=other.report.functions[0].counterexample;
  assert.equal(BigInt(witness.arguments.x0),123456789n);
});

test("translation preserves integer division refutations, Boolean branches and positional witnesses",()=>{
  const params=Array.from({length:16},(_,i)=>({name:"v"+i,type:"int"}));
  params.splice(3,0,{name:"flag",type:"bool"});
  function formula(shifts,unsat,change=false){
    const a=createLinearAlgebra(params,{certificates:true});
    const xs=params.filter(p=>p.type==="int").map((p,i)=>a.binary("sub",a.variable("int",p.name),a.constant("int",shifts[i])));
    const c=n=>a.constant("int",BigInt(n));
    const bound=a.binary("lte",a.binary("mul",c(2),xs[0]),c(change?3:1));
    const lower=a.binary("gte",xs[0],c(unsat?1:0));
    const chain=xs.slice(1).map((x,i)=>a.binary("lte",xs[i],x));
    const flag=a.variable("bool","flag"),end=a.binary("lte",xs.at(-1),c(4));
    const other=a.binary("gte",xs.at(-1),c(0));
    const f=a.and(bound,lower,...chain,a.or(a.and(flag,end),a.and(a.not(flag),other)));
    return {a,f,identity:nativeFormulaIdentity(f,params)};
  }
  const zero=Array(16).fill(0n),seed=formula(zero,true),sat=formula(zero,false);
  assert.ok(seed.identity);assert.ok(sat.identity);
  const result=seed.a.solve(seed.f),witness=sat.a.solve(sat.f);
  assert.equal(result.status,"unsat");assert.equal(witness.status,"sat");
  assert.ok(result.certificate.branches.some(b=>b.steps.some(step=>step[0]==="d")));
  const proof=nativeFormulaEvidence(result,params,seed.identity);
  const model=nativeFormulaEvidence(witness,params,sat.identity);
  for(let k=1;k<=20;k++){
    const shifts=zero.map((_,i)=>BigInt((i%2?-1:1)*(k*97+i*i)));
    const next=formula(shifts,true),nextSat=formula(shifts,false),different=formula(shifts,true,true);
    assert.equal(next.identity.key,seed.identity.key);
    assert.equal(nextSat.identity.key,sat.identity.key);
    assert.notEqual(different.identity.key,seed.identity.key);
    assert.equal(checkLinearRefutation(next.f,params,proof.certificate).status,"verified");
    assert.equal(reuseNativeFormula(next.f,params,proof,{identity:next.identity})?.status,"unsat");
    assert.equal(reuseNativeFormula(different.f,params,proof,{identity:different.identity}),undefined);
    const translated=reuseNativeFormula(nextSat.f,params,model,{identity:nextSat.identity});
    assert.equal(translated?.status,"sat");
    for(const [i,p] of params.filter(p=>p.type==="int").entries())
      assert.equal(translated.values.get(p.name),witness.values.get(p.name)+shifts[i]);
    assert.equal(translated.values.get("flag"),witness.values.get("flag"));
  }
});

test("a theorem proves weaker conclusions and stronger premises without repeating mathematical search",async t=>{
  const dir=fixture(t),seed=await check(dir,source("seed"));
  assert.equal(seed.report.status,"proven");
  assert.equal(seed.report.knowledge.theoremWrites,2);
  const weaker=source("weaker","x0","result<=15");
  const one=await check(dir,weaker);
  assert.equal(one.report.status,"proven");
  assert.notEqual(one.report.functions[0].proofHash,seed.report.functions[0].proofHash);
  assert.equal(one.report.knowledge.theoremShapeHits,1);
  assert.equal(one.report.knowledge.witnessHits,1);
  assert.equal(one.report.knowledge.searches,0);
  assert.equal(one.report.knowledge.writes,0);
  assert.equal(verifyNativeCertificate(weaker,"weaker",one.cert.certificate).status,"verified");
  const stronger=source("stronger").replace("x31<=10","x31<=8");
  const two=await check(dir,stronger);
  assert.equal(two.report.status,"proven");
  assert.equal(two.report.knowledge.theoremHits,1);
  assert.equal(verifyNativeCertificate(stronger,"stronger",two.cert.certificate).status,"verified");
  const falseClaim=source("falseClaim","x0","result<=9");
  const bad=await check(dir,falseClaim);
  assert.equal(bad.report.status,"failed");
  assert.equal(bad.report.knowledge.theoremHits,0);
  assert.ok(bad.report.knowledge.theoremRejected>=1);
  assert.ok(bad.report.functions[0].counterexample);
});

test("an existing refutation core survives reordered premises, additional constraints and extra Boolean branches",async t=>{
  const dir=fixture(t),seed=await check(dir,source("seed"));
  assert.equal(seed.report.status,"proven");
  const clauses=names.slice(1).map((n,i)=>names[i]+"<="+n).reverse();
  const text="fn extended("+parameters+")->int requires x15>=-100 && "+clauses.join(" && ")+" && x31<=10 ensures result<=13=x0;";
  const result=await check(dir,text);
  assert.equal(result.report.status,"proven");
  assert.equal(result.report.knowledge.theoremCoreHits,1);
  assert.equal(verifyNativeCertificate(text,"extended",result.cert.certificate).status,"verified");
  const branched="fn branched("+parameters+")->int requires (x15>=-100 || x15<=-101) && "+clauses.join(" && ")+" && x31<=10 ensures result<=14=x0;";
  const next=await check(dir,branched);
  assert.equal(next.report.status,"proven");
  assert.equal(next.report.knowledge.theoremCoreHits,1);
  assert.equal(verifyNativeCertificate(branched,"branched",next.cert.certificate).status,"verified");
});

test("core transfer reconstructs integer-division steps and rejects missing or insufficient hypotheses",()=>{
  const params=Array.from({length:16},(_,i)=>({name:"x"+i,type:"int"}));
  params.push({name:"flag",type:"bool"});
  function make({changed=false,extra=false,missing=false,branch=false}={}){
    const a=createLinearAlgebra(params,{certificates:true});
    const xs=params.slice(0,16).map(p=>a.variable("int",p.name)),c=v=>a.constant("int",BigInt(v));
    const upper=a.binary("lte",a.binary("mul",c(2),xs[0]),c(changed?3:1));
    const lower=a.binary("gte",xs[0],c(1));
    const chain=xs.slice(1).map((x,i)=>a.binary("lte",xs[i],x));
    const terms=[upper,...(missing?[]:[lower]),...chain];
    if(extra)terms.unshift(a.binary("gte",xs[15],c(-100)));
    if(branch){
      const flag=a.variable("bool","flag");
      terms.unshift(a.or(flag,a.binary("gte",xs[15],c(-1))));
    }
    const f=a.and(...(extra?terms.reverse():terms));
    return {a,f};
  }
  const old=make(),identity=nativeFormulaIdentity(old.f,params),solved=old.a.solve(old.f);
  assert.equal(solved.status,"unsat");
  assert.ok(solved.certificate.branches[0].steps.some(s=>s[0]==="d"));
  const evidence=nativeFormulaEvidence(solved,params,identity);
  evidence.core=nativeTheoremCore(old.f,params,solved.certificate);
  assert.ok(evidence.core);
  for(const options of [{extra:true},{extra:true,branch:true}]){
    const next=make(options),result=transferNativeTheorem(next.f,params,evidence);
    assert.equal(result?.method,"core");
    assert.equal(checkLinearRefutation(next.f,params,result.certificate).status,"verified");
    assert.ok(nativeTheoremAnchors(next.f,params).length>0);
  }
  for(const options of [{extra:true,changed:true},{extra:true,missing:true}]){
    const next=make(options);
    assert.equal(next.a.solve(next.f).status,"sat");
    assert.equal(transferNativeTheorem(next.f,params,evidence),undefined);
  }
  const next=make({extra:true});
  const corrupted={...evidence,core:{...evidence.core,inputs:evidence.core.inputs.map(([i])=>[i,"[]"])}};
  assert.equal(transferNativeTheorem(next.f,params,corrupted),undefined);
});

test("a retained remapping is checked against every new bound in the same pass",async t=>{
  const dir=fixture(t);
  await check(dir,source("seed"));
  const v=await createNativeVerifier({solver:"native",proofSpace:dir,coordination:{nativeGroups:false},theoremAbstraction:false});
  const clauses=names.slice(1).map((n,i)=>names[i]+"<="+n).reverse();
  const variant=(name,limit)=>"fn "+name+"("+parameters+")->int requires x15>=-100 && "+
    clauses.join(" && ")+" && x31<=10 ensures result<="+limit+"=x0;";
  const program=compileNative([variant("first",11),variant("second",12),variant("third",13),variant("falseClaim",9)].join(" "));
  try{
    const result=await v.checkProgram(program);
    assert.equal(result.status,"failed");
    assert.equal(result.knowledge.theoremCoreHits,1);
    assert.equal(result.knowledge.theoremPlanHits,2);
    assert.equal(result.knowledge.theoremHits,3);
    assert.ok(result.knowledge.theoremRejected>=1);
    assert.equal(result.functions.find(f=>f.name==="falseClaim").status,"failed");
    for(const name of ["first","second","third"]){
      const proof=await v.certificate(program,name);
      assert.equal(proof.status,"available");
      assert.equal(verifyNativeCertificate(program,name,proof.certificate).status,"verified");
    }
  }finally{await v.close();}
});
test("authenticated but invalid theorem references cannot establish a new obligation",async t=>{
  const dir=fixture(t);
  await check(dir,source("seed"));
  const key=formulaKey(),disk=openNativeProofCache(dir);
  try{
    const existing=disk.readKnowledge(key);
    assert.equal(existing.status,"hit");
    assert.ok(existing.result.core);
    disk.writeKnowledge([[key,{...existing.result,certificate:{schema:linearRefutationSchema,branches:[]}}]]);
  }finally{disk.close();}
  const text=source("newTheorem","x0","result<=12"),result=await check(dir,text);
  assert.equal(result.report.status,"proven");
  assert.equal(result.report.knowledge.theoremHits,0);
  assert.ok(result.report.knowledge.theoremRejected>=1);
  assert.ok(result.report.knowledge.searches>=1);
  assert.equal(verifyNativeCertificate(text,"newTheorem",result.cert.certificate).status,"verified");
});

const branchWidth=49;
const branchParameters=Array.from({length:branchWidth},(_,i)=>"x"+i+":int").join(",");
function branchChain(group,limit=10){
  const variables=["x0",...Array.from({length:16},(_,i)=>"x"+(1+group*16+i))];
  return variables.slice(1).map((x,i)=>variables[i]+"<="+x).join(" && ")+" && "+variables.at(-1)+"<="+limit;
}
const branchSource=(name,premise,limit=10)=>"fn "+name+"("+branchParameters+")->int requires "+premise+" ensures result<="+limit+"=x0;";
const alternative=(...clauses)=>"("+clauses.map(c=>"("+c+")").join(" || ")+")";

test("independent learned cores compose a portable refutation across multiple branches",async t=>{
  const dir=fixture(t);
  await check(dir,branchSource("pathA",branchChain(0)));
  await check(dir,branchSource("pathB",branchChain(1)));
  const text=branchSource("combined",alternative(branchChain(0),branchChain(1)),11);
  const result=await check(dir,text);
  assert.equal(result.report.status,"proven");
  assert.equal(result.report.knowledge.theoremAssemblyHits,1);
  assert.equal(result.report.knowledge.branchReuses,2);
  // Only feasibility still needs mathematical search.
  assert.equal(result.report.knowledge.searches,1);
  assert.equal(result.cert.certificate.refutation.branches.length,2);
  assert.equal(verifyNativeCertificate(text,"combined",result.cert.certificate).status,"verified");
  const corrupt=structuredClone(result.cert.certificate);
  corrupt.refutation.branches.pop();
  assert.equal(verifyNativeCertificate(text,"combined",corrupt).status,"rejected");
});

test("mixed proof search solves only uncovered branches and cannot conceal a satisfiable branch",async t=>{
  const dir=fixture(t);
  await check(dir,branchSource("pathA",branchChain(0)));
  await check(dir,branchSource("pathB",branchChain(1)));
  const text=branchSource("mixed",alternative(branchChain(0),branchChain(1),branchChain(2)),12);
  const result=await check(dir,text);
  assert.equal(result.report.status,"proven");
  assert.equal(result.report.knowledge.theoremPartialHits,1);
  assert.equal(result.report.knowledge.branchReuses,2);
  // One remaining contradiction branch and one domain-feasibility search.
  assert.equal(result.report.knowledge.branchSearches,2);
  assert.equal(result.cert.certificate.refutation.branches.length,3);
  assert.equal(verifyNativeCertificate(text,"mixed",result.cert.certificate).status,"verified");
  const bad=branchSource("falseClaim",alternative(branchChain(1,20),branchChain(0)),13);
  const failed=await check(dir,bad);
  assert.equal(failed.report.status,"failed");
  assert.equal(failed.report.knowledge.theoremAssemblyHits,0);
  assert.ok(BigInt(failed.report.functions[0].counterexample.arguments.x0)>13n);
  assert.equal(failed.cert.status,"not-available");
});

test("an independently solved multi-branch proof exports separate reusable cores",async t=>{
  const dir=fixture(t);
  const origin=branchSource("origin",alternative(branchChain(0),branchChain(1)),10);
  const initial=await check(dir,origin);
  assert.equal(initial.report.status,"proven");
  assert.equal(initial.report.knowledge.theoremWrites>=2,true);
  for(const [i,g] of [0,1].entries()){
    const text=branchSource("special"+i,branchChain(g),15);
    const result=await check(dir,text);
    assert.equal(result.report.status,"proven");
    assert.equal(result.report.knowledge.theoremAssemblyHits,1);
    assert.equal(result.report.knowledge.branchReuses,1);
    assert.equal(verifyNativeCertificate(text,"special"+i,result.cert.certificate).status,"verified");
  }
});

test("branch candidates supplied to the native solver are checked against actual rows",()=>{
  const parameters=[{name:"x",type:"int"}],a=createLinearAlgebra(parameters,{certificates:true});
  const x=a.variable("int","x"),c=v=>a.constant("int",BigInt(v));
  const formula=a.and(a.binary("gte",x,c(2)),a.binary("lte",x,c(5)));
  const result=a.solve(formula,{branchCandidates:function*(){
    yield {steps:[["e",0,1,0]],contradiction:2};
    yield {steps:[],contradiction:100};
  }});
  assert.equal(result.status,"sat");
  assert.equal(result.reusedBranches,0);assert.equal(result.searchedBranches,1);
  assert.ok(result.values.get("x")>=2n&&result.values.get("x")<=5n);
});

function dimensionSource(name,width,indices,bound,post,{missing=false,extra=false,flag=false}={}){
  const params=Array.from({length:width},(_,i)=>"v"+i+":int");
  if(flag)params.splice(1,0,"flag:bool");
  const xs=indices.map(i=>"v"+i);
  const clauses=xs.slice(1).map((x,i)=>"2*"+xs[i]+"<="+x);
  if(missing)clauses.pop();
  clauses.push(xs.at(-1)+"<="+(2n**BigInt(xs.length-1)*BigInt(bound)));
  if(extra)clauses.unshift("v"+Array.from({length:width},(_,i)=>i).find(i=>!indices.includes(i))+">=-100");
  if(flag)clauses.unshift("flag");
  return "fn "+name+"("+params.join(",")+")->int requires "+clauses.join(" && ")+" ensures result<="+post+"="+xs[0]+";";
}

test("one theorem spans variable permutations, changed dimensions and unrelated typed premises",async t=>{
  const dir=fixture(t),options={theoremAbstraction:true,theoremCanonical:false};
  const seed=await check(dir,dimensionSource("seed",18,[0,1,2,3,4,5,6,7],10,11),options);
  assert.equal(seed.report.status,"proven");
  assert.equal(seed.report.knowledge.theoremWrites,3);
  for(const [name,width,ids,extras] of [
    ["permuted",25,[22,10,9,14,3,6,0,2],{extra:true,flag:true}],
    ["widened",27,[0,1,2,3,4,5,6,7],{}],
    ["reduced",16,[15,1,9,5,3,13,10,4],{extra:true}]
  ]){
    const text=dimensionSource(name,width,ids,17,18,extras);
    const actual=await check(dir,text,options);
    assert.equal(actual.report.status,"proven");
    assert.equal(actual.report.knowledge.theoremAbstractHits,1);
    assert.equal(actual.report.knowledge.abstractBranchReuses,1);
    assert.equal(actual.report.knowledge.searches,1);
    assert.equal(actual.report.knowledge.writes,1);
    assert.equal(actual.cert.status,"available");
    assert.equal(verifyNativeCertificate(text,name,actual.cert.certificate).status,"verified");
  }
  for(const [name,post,extras] of [["weakPremise",16,{}],["missingPremise",18,{missing:true}]]){
    const text=dimensionSource(name,25,[22,10,9,14,3,6,0,2],17,post,extras);
    const result=await check(dir,text,options);
    assert.equal(result.report.status,"failed");
    assert.equal(result.report.knowledge.theoremAbstractHits,0);
    if(!extras.missing)assert.ok(result.report.knowledge.branchChecks>0);
    assert.ok(BigInt(result.report.functions[0].counterexample.arguments.v22)>BigInt(post));
  }
});

test("pattern embeddings retry a rejected placement and preserve integer-division pivots",()=>{
  const original=[{name:"a",type:"int"}],old=createLinearAlgebra(original,{certificates:true});
  const a=old.variable("int","a"),c=n=>old.constant("int",BigInt(n));
  const formula=old.and(old.binary("lte",old.binary("mul",c(2),a),c(1)),old.binary("gte",a,c(1)));
  const solved=old.solve(formula);
  assert.equal(solved.status,"unsat");
  assert.ok(solved.certificate.branches[0].steps.some(step=>step[0]==="d"));
  const evidence=nativeFormulaEvidence(solved,original,nativeFormulaIdentity(formula,original));
  evidence.core=nativeTheoremCore(formula,original,solved.certificate);
  assert.ok(evidence.core.pattern);
  const parameters=["x","unused","y","extra"].map(name=>({name,type:"int"}));
  const target=createLinearAlgebra(parameters,{certificates:true});
  const x=target.variable("int","x"),y=target.variable("int","y"),k=n=>target.constant("int",BigInt(n));
  const pair=(v,bound)=>target.and(target.binary("lte",target.binary("mul",k(2),v),k(bound)),target.binary("gte",v,k(1)));
  const next=target.and(pair(y,1),pair(x,3));
  const candidates=createNativeBranchCandidates(parameters,alias=>alias===evidence.core.pattern?[["seed",evidence]]:[],{abstraction:true});
  const result=target.solve(next,{branchCandidates:candidates});
  assert.equal(result.status,"unsat");
  assert.equal(result.reusedBranches,1);
  assert.equal(result.searchedBranches,0);
  assert.ok(result.branchChecks>=1);
  assert.equal(candidates.origin(result.certificate.branches[0]).abstract,true);
  assert.equal(checkLinearRefutation(next,parameters,result.certificate).status,"verified");
  const open=target.and(pair(x,3),pair(y,3));
  const rejected=target.solve(open,{branchCandidates:createNativeBranchCandidates(parameters,alias=>alias===evidence.core.pattern?[["seed",evidence]]:[],{abstraction:true})});
  assert.equal(rejected.status,"sat");
  assert.equal(rejected.reusedBranches,0);
  assert.ok(rejected.branchChecks>=1);
});

test("abstract matching preserves shared variable incidence and never identifies distinct source variables",()=>{
  const params=["a","b"].map(name=>({name,type:"int"})),old=createLinearAlgebra(params,{certificates:true});
  const [a,b]=params.map(p=>old.variable("int",p.name)),c=n=>old.constant("int",BigInt(n));
  const source=old.and(old.binary("lte",old.binary("add",a,b),c(0)),old.binary("gte",a,c(1)),old.binary("gte",b,c(0)));
  const proof=old.solve(source);
  assert.equal(proof.status,"unsat");
  const evidence=nativeFormulaEvidence(proof,params);
  evidence.core=nativeTheoremCore(source,params,proof.certificate);
  const nextParams=["x","y","z","w"].map(name=>({name,type:"int"}));
  const next=createLinearAlgebra(nextParams,{certificates:true}),[x,y,z,w]=nextParams.map(p=>next.variable("int",p.name)),k=n=>next.constant("int",BigInt(n));
  const sum=next.binary("lte",next.binary("add",z,w),k(0));
  const candidates=()=>createNativeBranchCandidates(nextParams,alias=>alias===evidence.core.pattern?[["seed",evidence]]:[],{abstraction:true});
  const closed=next.and(sum,next.binary("gte",w,k(0)),next.binary("gte",z,k(1)),next.binary("lte",x,k(8)));
  const result=next.solve(closed,{branchCandidates:candidates()});
  assert.equal(result.status,"unsat");assert.equal(result.reusedBranches,1);
  assert.equal(checkLinearRefutation(closed,nextParams,result.certificate).status,"verified");
  const disjoint=next.and(sum,next.binary("gte",x,k(1)),next.binary("gte",y,k(0)));
  const actual=next.solve(disjoint,{branchCandidates:candidates()});
  assert.equal(actual.status,"sat");assert.equal(actual.reusedBranches,0);
});

test("one abstract theorem closes several differently embedded Boolean alternatives",async t=>{
  const dir=fixture(t),options={theoremAbstraction:true};
  const original=dimensionSource("seed",18,[0,1,2,3,4,5,6,7],10,11);
  assert.equal((await check(dir,original,options)).report.status,"proven");
  const params=Array.from({length:30},(_,i)=>"v"+i+":int").join(",");
  function pathOf(ids,bound){
    const variables=ids.map(i=>"v"+i);
    return variables.slice(1).map((x,i)=>"2*"+variables[i]+"<="+x).join(" && ")+" && "+variables.at(-1)+"<="+(128*bound);
  }
  const left=[24,10,9,14,3,6,0,2],right=[24,11,13,17,21,23,26,29];
  const source=(name,bound)=>"fn "+name+"("+params+")->int requires "+alternative(pathOf(left,17),pathOf(right,bound))+" ensures result<=18=v24;";
  const text=source("branchedPattern",17),result=await check(dir,text,options);
  assert.equal(result.report.status,"proven");
  assert.equal(result.report.knowledge.theoremAbstractHits,1);
  assert.equal(result.report.knowledge.abstractBranchReuses,2);
  assert.equal(result.cert.certificate.refutation.branches.length,2);
  assert.equal(verifyNativeCertificate(text,"branchedPattern",result.cert.certificate).status,"verified");
  const bad=await check(dir,source("branchedCounterexample",25),options);
  assert.equal(bad.report.status,"failed");
  assert.equal(bad.report.knowledge.theoremAbstractHits,0);
  assert.ok(BigInt(bad.report.functions[0].counterexample.arguments.v24)>18n);
});

function unitDimension(name,width,indices,bound,post){
  const params=Array.from({length:width},(_,i)=>"v"+i+":int").join(",");
  const xs=indices.map(i=>"v"+i);
  const clauses=xs.slice(1).map((x,i)=>xs[i]+"<="+x);
  clauses.push(xs.at(-1)+"<="+bound);
  return "fn "+name+"("+params+")->int requires "+clauses.join(" && ")+" ensures result<="+post+"="+xs[0]+";";
}
test("canonical formulas reuse feasibility and refutation across dimensions, permutations and numeric origins",async t=>{
  const dir=fixture(t),options={theoremCanonical:true};
  const original=unitDimension("seed",18,[0,1,2,3,4,5,6,7],10,11);
  const seed=await check(dir,original,options);
  assert.equal(seed.report.status,"proven");
  assert.equal(seed.report.knowledge.searches,2);
  for(const [i,limit] of ["-1000000000000000000000","0","1000000000000000000000000000"].entries()){
    const bound=BigInt(limit),text=unitDimension("canonical"+i,25+i,[22,10,9,14,3,6,0,2],bound,bound+1n);
    const result=await check(dir,text,options);
    assert.equal(result.report.status,"proven");
    assert.notEqual(result.report.functions[0].proofHash,seed.report.functions[0].proofHash);
    assert.equal(result.report.knowledge.canonicalFormulaHits,2);
    assert.equal(result.report.knowledge.searches,0);
    assert.equal(result.report.knowledge.writes,0);
    assert.equal(verifyNativeCertificate(text,"canonical"+i,result.cert.certificate).status,"verified");
  }
  const bad=await check(dir,unitDimension("bad",25,[22,10,9,14,3,6,0,2],17,16),options);
  assert.equal(bad.report.status,"failed");
  assert.equal(bad.report.knowledge.searches,1);
  const again=await check(dir,unitDimension("badAgain",27,[7,5,8,3,11,2,10,1],29,28),options);
  assert.equal(again.report.status,"failed");
  assert.equal(again.report.knowledge.canonicalFormulaHits,1);
  assert.equal(again.report.knowledge.searches,0);
  assert.equal(BigInt(again.report.functions[0].counterexample.arguments.v7),29n);
});

test("canonical ordered formula transports typed witnesses, symmetric columns and elimination pivots",()=>{
  function make(width,columns,flagPosition,shift,unsat){
    const params=Array.from({length:width},(_,i)=>({name:"v"+i,type:"int"}));
    params.splice(flagPosition,0,{name:"flag",type:"bool"});
    params.push({name:"ignored",type:"bool"});
    const a=createLinearAlgebra(params,{certificates:true});
    const xs=columns.map(i=>a.variable("int","v"+i));
    const c=n=>a.constant("int",BigInt(n));
    const flag=a.variable("bool","flag"),sum=a.binary("add",xs[0],xs[1]);
    const constraints=[a.binary("lte",sum,c(unsat?1:2)),a.binary("gte",xs[2],c(1+shift)),
      a.binary("lte",xs[2],c(1+shift)),a.binary("gte",xs[0],c(1)),a.binary("gte",xs[1],c(1))];
    const f=a.and(...constraints,a.or(flag,a.binary("lte",xs[2],c(shift))));
    return {a,f,params,identity:nativeFormulaIdentity(f,params,{canonical:true})};
  }
  for(const unsat of [true,false]){
    const original=make(32,[0,1,2],0,4,unsat);
    const next=make(40,[23,7,13],15,-17,unsat);
    assert.ok(original.identity?.canonical);assert.ok(next.identity?.canonical);
    assert.equal(original.identity.canonical.key,next.identity.canonical.key);
    const solved=original.a.solve(original.f),evidence=nativeFormulaEvidence(solved,original.params,original.identity);
    evidence.canonicalFormula=nativeCanonicalFormulaEvidence(solved,original.params,original.identity);
    const result=reuseNativeCanonicalFormula(next.f,next.params,evidence,next.identity);
    assert.equal(result?.status,unsat?"unsat":"sat");
    if(unsat){
      assert.equal(checkLinearRefutation(next.f,next.params,result.certificate).status,"verified");
      const corrupt=structuredClone(evidence);corrupt.certificate.branches=[];
      assert.equal(reuseNativeCanonicalFormula(next.f,next.params,corrupt,next.identity),undefined);
    }else{
      assert.equal(result.values.get("flag"),true);
      assert.equal(result.values.get("v13"),-16n);
      assert.equal(result.values.get("v23")+result.values.get("v7"),2n);
      assert.equal(result.values.get("ignored"),false);
      const corrupt=structuredClone(evidence);corrupt.canonicalFormula.witness.fill("999999");
      assert.equal(reuseNativeCanonicalFormula(next.f,next.params,corrupt,next.identity),undefined);
    }
  }
});

test("canonical weighted trees ignore row and column numbering, but not incidence or coefficient changes",()=>{
  const seed=[[0,[[0,"2"],[1,"2"],[2,"-1"]]],[1,[[0,"-1"]]],[2,[[1,"-1"]]],[3,[[2,"1"]]]];
  const tree=canonicalNativeComponents(seed,()=>{})[0];
  assert.ok(tree);
  let state=17;
  const next=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
  for(let k=0;k<40;k++){
    const permutation=[3,7,11];
    if(next(2))permutation.reverse();
    const mapped=seed.map(([id,pairs])=>[id+100,pairs.map(([i,v])=>[permutation[i],v]).sort((a,b)=>a[0]-b[0])]);
    for(let i=mapped.length-1;i>0;i--){const j=next(i+1);[mapped[i],mapped[j]]=[mapped[j],mapped[i]];}
    mapped.push([200,[[99,"1"]]]);
    const target=canonicalNativeComponents(mapped,()=>{}).find(c=>c.key===tree.key);
    assert.ok(target);
    const match=canonicalNativeEmbedding(tree,target,()=>{});
    assert.ok(match);
    const byId=new Map(mapped);
    for(const [id,pairs] of seed){
      const transported=pairs.map(([i,v])=>[match.columns.get(i),v]).sort((a,b)=>a[0]-b[0]);
      assert.deepEqual(transported,byId.get(match.inputs.get(id)));
    }
  }
  const changed=structuredClone(seed);changed[0][1][0][1]="3";
  assert.notEqual(canonicalNativeComponents(changed,()=>{})[0].key,tree.key);
  assert.equal(canonicalNativeComponents([[0,[[0,"1"],[1,"-1"]]],[1,[[0,"-1"],[1,"1"]]]],()=>{}).length,0);
});

test("weighted canonical formulas reuse exact proofs and feasibility but retain integer remainders",async t=>{
  const dir=fixture(t),options={theoremCanonical:true};
  const seed=await check(dir,dimensionSource("seed",18,[0,1,2,3,4,5,6,7],10,11),options);
  assert.equal(seed.report.status,"proven");
  for(const [i,bound] of [-1000000,0,1234567].entries()){
    const name="weighted"+i,text=dimensionSource(name,25+i,[22,10,9,14,3,6,0,2],bound,bound+1);
    const result=await check(dir,text,options);
    assert.equal(result.report.status,"proven");
    assert.equal(result.report.knowledge.canonicalFormulaHits,2);
    assert.equal(result.report.knowledge.searches,0);
    assert.equal(result.report.knowledge.writes,0);
    assert.equal(verifyNativeCertificate(text,name,result.cert.certificate).status,"verified");
  }
  const extra=dimensionSource("extra",25,[22,10,9,14,3,6,0,2],17,18,{extra:true});
  const placed=await check(dir,extra,options);
  assert.equal(placed.report.status,"proven");
  assert.equal(placed.report.knowledge.theoremCanonicalHits,1);
  assert.equal(placed.report.knowledge.canonicalBranchReuses,1);
  assert.equal(verifyNativeCertificate(extra,"extra",placed.cert.certificate).status,"verified");
  // A shifted integer strip has the same shape, but a different remainder
  // can make it satisfiable. It must not share the exact canonical key.
  function strip(width,column,k,remainder){
    const params=Array.from({length:width},(_,i)=>({name:"v"+i,type:"int"}));
    const a=createLinearAlgebra(params,{certificates:true});
    const x=a.variable("int","v"+column),c=n=>a.constant("int",BigInt(n));
    const y=a.binary("mul",c(2),x);
    const f=a.and(a.binary("gte",y,c(2*k+1)),a.binary("lte",y,c(2*k+remainder)));
    return {a,f,params,identity:nativeFormulaIdentity(f,params,{canonical:true})};
  }
  const a=strip(70,0,5,1),b=strip(80,72,-23,1),different=strip(80,72,-23,2);
  assert.ok(a.identity?.canonical);
  assert.equal(a.identity.canonical.key,b.identity.canonical.key);
  assert.notEqual(a.identity.canonical.key,different.identity.canonical.key);
  const solved=a.a.solve(a.f),evidence=nativeFormulaEvidence(solved,a.params,a.identity);
  assert.equal(solved.status,"unsat");
  evidence.canonicalFormula=nativeCanonicalFormulaEvidence(solved,a.params,a.identity);
  const reused=reuseNativeCanonicalFormula(b.f,b.params,evidence,b.identity);
  assert.equal(reused?.status,"unsat");
  assert.equal(checkLinearRefutation(b.f,b.params,reused.certificate).status,"verified");
  assert.equal(reuseNativeCanonicalFormula(different.f,different.params,evidence,different.identity),undefined);
  assert.equal(different.a.solve(different.f).status,"sat");
});
