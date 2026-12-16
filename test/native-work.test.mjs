import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";
import {openNativeProofCache} from "../src/native-proof-cache.mjs";

const kernel=process.platform==="linux"||process.platform==="win32";
const workURL=new URL("../src/native-work.mjs",import.meta.url).href;
const proofURL=new URL("../src/native-proof.mjs",import.meta.url).href;
const fixture=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-work-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
function worker(t,code,args=[]){
  const child=spawn(process.execPath,["--input-type=module","-e",code,...args],{stdio:["ignore","pipe","pipe","ipc"]});
  let stderr="",stdout="";
  child.stderr.setEncoding("utf8").on("data",s=>stderr+=s);
  child.stdout.setEncoding("utf8").on("data",s=>stdout+=s);
  let readyResolve,readyReject;
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const done=new Promise((resolve,reject)=>{
    child.on("message",m=>{if(m.ready)readyResolve(m);});
    child.once("error",error=>{readyReject(error);reject(error);});
    child.once("close",(code,signal)=>{
      if(code!==0){const error=new Error("worker "+code+" "+signal+": "+stderr);readyReject(error);reject(error);}
      else{readyResolve();try{resolve(JSON.parse(stdout));}catch(error){reject(error);}}
    });
  });
  // Tests which intentionally terminate a holder observe its rejection.
  ready.catch(()=>{});done.catch(()=>{});
  t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill();});
  return {child,ready,done,go:()=>child.send("go")};
}
async function together(workers){
  await Promise.all(workers.map(w=>w.ready));
  for(const w of workers)w.go();
  return Promise.all(workers.map(w=>w.done));
}
function assertStoredContracts(disk,reports,expected){
  // The memo also stores property families and formula evidence. Count
  // authenticated contract identities, not unrelated physical cache rows.
  const hashes=new Set(reports.flatMap(r=>r.functions.map(f=>f.proofHash)));
  assert.equal(hashes.size,expected);
  for(const hash of hashes){const stored=disk.read(hash);
    assert.equal(stored.status,"hit",hash);assert.equal(stored.result.status,"proven",hash);
  }
}
function assertSharedFormulaSearches(reports,count){
  assert.equal(reports.reduce((n,r)=>n+r.knowledge.searches,0),2);
  assert.equal(reports.reduce((n,r)=>n+r.knowledge.formulaPublications,0),2);
  // Whole semantic evidence can now avoid both formula lookups. Every
  // follower must reuse the proof either there or at the formula layer.
  assert.equal(reports.reduce((n,r)=>n+r.knowledge.hits+2*(r.semanticReused??0),0),2*(count-1));
}
const verifierWorker="import {createNativeVerifier} from "+JSON.stringify(proofURL)+";"+
  'const [dir,mode,source,groups]=process.argv.slice(1);const v=await createNativeVerifier({solver:mode,proofCacheDir:dir,coordination:groups==="group"?{nativeGroups:true}:undefined});'+
  'try{const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;'+
  'const report=await v.check(source);console.log(JSON.stringify(report));}finally{await v.close();process.disconnect();}';

test("identical normalized native proof batches are computed once across independent processes",{skip:!kernel,timeout:20000},async t=>{
  const dir=fixture(t),count=180;
  const source=i=>Array.from({length:count},(_,j)=>
    "fn f"+i+"_"+j+"(x:int,y:int)->int requires x<=y && y<="+j+" ensures result<="+j+"=x;").join("\n");
  const reports=await together(Array.from({length:4},(_,i)=>worker(t,verifierWorker,[dir,"native",source(i)])));
  assert.ok(reports.every(r=>r.status==="proven"));
  assert.equal(reports.reduce((n,r)=>n+r.checked,0),count);
  assert.equal(reports.reduce((n,r)=>n+r.nativeChecked,0),count);
  assert.equal(reports.reduce((n,r)=>n+r.persistent.hits,0),count*3);
  assert.ok(reports.every(r=>r.coordination.bypasses===0));
  assert.ok(readdirSync(dir).every(n=>n==="key"||/^memo-[0-9a-f]{2}\.pack$/.test(n)));
});

test("overlapping external obligations in different batches share the authenticated result",{skip:!kernel,timeout:20000},async t=>{
  const dir=fixture(t);
  const common="fn f(x:int,y:int)->int requires x<=y && y<=10 ensures result<=10=x;";
  const a=common+" fn extra(x:int)->int ensures result==x+1=x+1;";
  const b=common.replace("fn f","fn renamed").replaceAll("x","u").replaceAll("y","v")+
    " fn extra(x:int)->int ensures result==x+2=x+2;";
  const reports=await together([worker(t,verifierWorker,[dir,"z3",a]),worker(t,verifierWorker,[dir,"z3",b])]);
  assert.ok(reports.every(r=>r.status==="proven"));
  assert.equal(reports.reduce((n,r)=>n+r.externalChecked,0),3);
  assert.equal(reports.reduce((n,r)=>n+r.persistent.writes,0),3);
  assert.equal(reports.reduce((n,r)=>n+r.persistent.hits,0),1);
  assert.ok(reports.every(r=>r.coordination.bypasses===0));
});
test("overlapping goal and behavior obligations coalesce across distinct program pairs",{skip:!kernel,timeout:20000},async t=>{
  const dir=fixture(t);
  const code="import {createNativeVerifier} from "+JSON.stringify(proofURL)+";"+
    'import {compileNative} from '+JSON.stringify(new URL("../src/native-language.mjs",import.meta.url).href)+';'+
    'const [dir,id]=process.argv.slice(1);const v=await createNativeVerifier({solver:"z3",proofCacheDir:dir});'+
    'try{const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;'+
    'const extra=" fn unchanged(x:int)->int=x+"+id+";",a=compileNative("fn f(x:int)->int=x+1;"+extra),b=compileNative("fn f(x:int)->int=x+2;"+extra);'+
    'const goals=[{function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"var",name:"before.result"},{op:"literal",value:1}]}]}]}];'+
    'console.log(JSON.stringify({goal:await v.verifyGoals(a,b,goals),behavior:await v.compareBehavior(a,b)}));}finally{await v.close();process.disconnect();}';
  const reports=await together([worker(t,code,[dir,"1"]),worker(t,code,[dir,"2"])]);
  assert.ok(reports.every(r=>r.goal.status==="proven"&&r.behavior.status==="changed"));
  assert.equal(reports.reduce((n,r)=>n+r.goal.externalChecked,0),1);
  assert.equal(reports.reduce((n,r)=>n+r.behavior.externalChecked,0),1);
  assert.deepEqual(reports[0].behavior.functions[0].counterexample,reports[1].behavior.functions[0].counterexample);
});

test("competing native publications merge disjoint batches instead of losing a shard update",{skip:!kernel,timeout:20000},async t=>{
  const dir=fixture(t),count=40;
  const sources=Array.from({length:4},(_,i)=>Array.from({length:count},(_,j)=>{
    const k=i*count+j;
    return "fn f"+j+"(x:int,y:int)->int requires x<=y && y<="+k+" ensures result<="+k+"=x;";
  }).join("\n"));
  const reports=await together(sources.map(source=>worker(t,verifierWorker,[dir,"native",source])));
  assert.ok(reports.every(r=>r.status==="proven"&&r.checked===count));
  const disk=openNativeProofCache(dir);
  try{assertStoredContracts(disk,reports,count*4);}finally{disk.close();}
});

test("kernel releases an abandoned claim on owner death; waiting never becomes proof evidence",{skip:!kernel,timeout:15000},async t=>{
  const dir=fixture(t);
  const code="import {createNativeWorkCoordinator} from "+JSON.stringify(workURL)+";"+
    'const w=createNativeWorkCoordinator(process.argv[1]);await w.exclusive("batch","dead",async()=>{process.send({ready:true});await new Promise(()=>{});});';
  const owner=worker(t,code,[dir]);
  await owner.ready;
  const w=createNativeWorkCoordinator(dir,{waitMs:5000});
  let started=false;
  const run=w.exclusive("batch","dead",()=>{started=true;return 7;});
  await delay(40);assert.equal(started,false);
  owner.child.kill("SIGKILL");
  await assert.rejects(owner.done);
  assert.equal(await run,7);
  assert.equal(w.stats().waits,1);assert.equal(w.stats().bypasses,0);
  assert.deepEqual(readdirSync(dir),[]);
});

test("solver permits span independent cache directories and do not serialize unrelated claims",{skip:!kernel,timeout:15000},async t=>{
  const dir=fixture(t),other=fixture(t);
  const code="import {createNativeWorkCoordinator} from "+JSON.stringify(workURL)+";"+
    'import {setTimeout as delay} from "node:timers/promises";const w=createNativeWorkCoordinator(process.argv[1],{maxConcurrent:1});'+
    'const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;'+
    'const result=await w.compute(async()=>{const start=Date.now();await delay(60);return {start,end:Date.now()};});'+
    'console.log(JSON.stringify({result,stats:w.stats()}));process.disconnect();';
  const reports=await together([worker(t,code,[dir]),worker(t,code,[other]),worker(t,code,[dir])]);
  const intervals=reports.map(r=>r.result).sort((a,b)=>a.start-b.start);
  for(let i=1;i<intervals.length;i++)assert.ok(intervals[i].start>=intervals[i-1].end);
  assert.ok(reports.every(r=>r.stats.solverClaims===1&&r.stats.bypasses===0));
  const w=createNativeWorkCoordinator(dir);
  let aReady,release;
  const ready=new Promise(resolve=>aReady=resolve),hold=new Promise(resolve=>release=resolve);
  const a=w.exclusive("batch","a",async()=>{aReady();await hold;});
  await ready;
  try{assert.equal(await w.exclusive("batch","b",()=>42),42);}finally{release();await a;}
});

test("proof and worker groups share permits across independent cache directories",{skip:!kernel,timeout:15000},async t=>{
  const dir=fixture(t),other=fixture(t);
  const code="import {createNativeWorkCoordinator} from "+JSON.stringify(workURL)+";"+
    'import {setTimeout as delay} from "node:timers/promises";const w=createNativeWorkCoordinator(process.argv[1],{maxConcurrent:2});'+
    'const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;'+
    'const result=await w.computeGroup(Number(process.argv[2]),async count=>{const start=Date.now();await delay(80);return {start,end:Date.now(),count};},{kind:process.argv[3]});'+
    'console.log(JSON.stringify({result:result.value,stats:w.stats()}));process.disconnect();';
  const reports=await together([worker(t,code,[dir,"1","proof"]),worker(t,code,[other,"2","fold"]),worker(t,code,[dir,"2","fold"])]);
  const intervals=reports.map(r=>r.result);
  for(const {start} of intervals)assert.ok(intervals.filter(r=>r.start<=start&&r.end>start).reduce((sum,r)=>sum+r.count,0)<=2);
  assert.ok(reports.every(r=>r.stats.activePermits===0&&r.stats.bypasses===0));
  assert.deepEqual(readdirSync(dir),[]);assert.deepEqual(readdirSync(other),[]);
});

test("a bounded coordination wait degrades to ordinary computation and releases on exceptions",async t=>{
  const dir=fixture(t),a=createNativeWorkCoordinator(dir),b=createNativeWorkCoordinator(dir,{waitMs:0});
  let ready,release;
  const started=new Promise(resolve=>ready=resolve),hold=new Promise(resolve=>release=resolve);
  const first=a.exclusive("batch","shared",async()=>{ready();await hold;});
  await started;
  try{
    assert.equal(await b.exclusive("batch","shared",()=>123),123);
    assert.equal(b.stats().bypasses,1);
  }finally{release();await first;}
  await assert.rejects(a.exclusive("batch","shared",()=>{throw new Error("failed work");}),/failed work/);
  assert.equal(await b.exclusive("batch","shared",()=>321),321);
  assert.equal(b.stats().bypasses,1);
});

test("a busy obligation does not block independent ready work or release dependent proofs early",{timeout:15000},async t=>{
  const dir=fixture(t);
  const {createNativeVerifier}=await import(proofURL);
  const source="fn dependent(x:int)->int ensures result>=x+3=slow(x)+3; fn slow(x:int)->int ensures result>=x=x+1; fn independent(x:int)->int ensures result>=x=x+2;";
  const reference=await createNativeVerifier({solver:"native",coordination:false});
  let hashes;
  try{
    const report=await reference.check(source);
    assert.equal(report.status,"proven");
    hashes=Object.fromEntries(report.functions.map(f=>[f.name,f.proofHash]));
  }finally{await reference.close();}
  const disk=openNativeProofCache(dir,{solver:"z3"});
  const coordinator=createNativeWorkCoordinator(dir);
  const verifier=await createNativeVerifier({solver:"z3",proofCacheDir:dir});
  let acquired,release,checking;
  const held=new Promise(resolve=>acquired=resolve),hold=new Promise(resolve=>release=resolve);
  const owner=coordinator.exclusive("obligation",[disk.namespace,["contract",hashes.slow]],async()=>{acquired();await hold;});
  try{
    await held;
    checking=verifier.check(source);
    let independent=false;
    const deadline=Date.now()+8000;
    while(Date.now()<deadline){
      if(disk.read(hashes.independent,{fresh:true}).status==="hit"){independent=true;break;}
      await delay(20);
    }
    assert.ok(independent,"independent obligation should complete while slow is claimed");
    assert.equal(disk.read(hashes.slow,{fresh:true}).status,"miss");
    release();await owner;
    const report=await checking;
    assert.equal(report.status,"proven");
    assert.ok(report.coordination.deferred>=1);
    assert.equal(report.functions.find(f=>f.name==="dependent").status,"proven");
  }finally{
    release();await owner;
    if(checking)await checking.catch(()=>{});
    await verifier.close();disk.close();
  }
});

test("partially overlapping native batches share each semantic contract once",{skip:!kernel,timeout:20000},async t=>{
  const dir=fixture(t),common=64,unique=16,count=4;
  const source=agent=>Array.from({length:common+unique},(_,i)=>{
    const k=i<common?i:common+agent*unique+i-common;
    return "fn agent"+agent+"_"+i+"(x:int,y:int)->int requires x<=y && y<="+k+" ensures result<="+k+"=x;";
  }).join("\n");
  const reports=await together(Array.from({length:count},(_,i)=>worker(t,verifierWorker,[dir,"native",source(i),"group"])));
  assert.ok(reports.every(r=>r.status==="proven"));
  assert.equal(reports.reduce((n,r)=>n+r.nativeChecked,0),common+unique*count);
  assert.equal(reports.reduce((n,r)=>n+r.checked,0),common+unique*count);
  assert.equal(reports.reduce((n,r)=>n+r.persistent.hits,0),common*(count-1));
  assert.ok(reports.every(r=>r.coordination.nativeGroupClaims>0&&r.coordination.bypasses===0));
  const disk=openNativeProofCache(dir);
  try{assertStoredContracts(disk,reports,common+unique*count);}finally{disk.close();}
});

test("native goal and behavior groups coalesce across distinct program pairs and preserve report order",{skip:!kernel,timeout:20000},async t=>{
  const dir=fixture(t),count=12;
  const code="import {createNativeVerifier} from "+JSON.stringify(proofURL)+";"+
    'import {compileNative} from '+JSON.stringify(new URL("../src/native-language.mjs",import.meta.url).href)+';'+
    'const [dir,id,n]=process.argv.slice(1);const v=await createNativeVerifier({solver:"native",proofCacheDir:dir,coordination:{nativeGroups:true}});'+
    'try{const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;'+
    'const names=Array.from({length:Number(n)},(_,i)=>"f"+i),extra=" fn unchanged(x:int)->int=x+"+id+";";'+
    'const before=compileNative(names.map((name,i)=>"fn "+name+"(x:int)->int=x+"+i+";").join(" ")+extra);'+
    'const after=compileNative(names.map((name,i)=>"fn "+name+"(x:int)->int=x+"+(2*i+1)+";").join(" ")+extra);'+
    'const goals=names.map((name,i)=>({function:name,ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"var",name:"before.result"},{op:"literal",value:i+1}]}]}]})).reverse();'+
    'console.log(JSON.stringify({goal:await v.verifyGoals(before,after,goals),behavior:await v.compareBehavior(before,after)}));}finally{await v.close();process.disconnect();}';
  const reports=await together([worker(t,code,[dir,"100",String(count)]),worker(t,code,[dir,"200",String(count)])]);
  const names=Array.from({length:count},(_,i)=>"f"+i);
  for(const r of reports){
    assert.equal(r.goal.status,"proven");assert.equal(r.behavior.status,"changed");
    assert.deepEqual(r.goal.goals.map(g=>g.function),names.slice().reverse());
    assert.deepEqual(r.behavior.functions.map(f=>f.name),names);
  }
  assert.equal(reports.reduce((n,r)=>n+r.goal.nativeChecked,0),count);
  assert.equal(reports.reduce((n,r)=>n+r.behavior.nativeChecked,0),count);
  assert.deepEqual(reports[0].goal.goals,reports[1].goal.goals);
  assert.deepEqual(reports[0].behavior.functions,reports[1].behavior.functions);
});

test("a claimed native group leaves independent groups available and respects the dependency frontier",{timeout:15000},async t=>{
  const dir=fixture(t),{createNativeVerifier}=await import(proofURL);
  const reference=await createNativeVerifier({solver:"native",coordination:false});
  const names=Array.from({length:24},(_,i)=>"f"+i);
  const src=names.map((name,i)=>"fn "+name+"(x:int,y:int)->int requires x<=y && y<="+i+" ensures result<="+i+"=x;").join("\n");
  let report;
  try{report=await reference.check(src);}finally{await reference.close();}
  const disk=openNativeProofCache(dir),group=disk.group(report.functions[0].proofHash);
  const independent=report.functions.find(f=>disk.group(f.proofHash)!==group);
  assert.ok(independent);
  const coordinator=createNativeWorkCoordinator(dir),verifier=await createNativeVerifier({solver:"native",proofCacheDir:dir,coordination:{nativeGroups:true}});
  let acquired,release,checking;
  const held=new Promise(resolve=>acquired=resolve),hold=new Promise(resolve=>release=resolve);
  const owner=coordinator.exclusive("nativeGroup",[disk.namespace,group],async()=>{acquired();await hold;});
  try{
    await held;
    checking=verifier.check(src);
    let done=false;
    const deadline=Date.now()+8000;
    while(Date.now()<deadline){
      if(disk.read(independent.proofHash,{fresh:true}).status==="hit"){done=true;break;}
      await delay(20);
    }
    assert.ok(done);
    assert.equal(disk.read(report.functions[0].proofHash,{fresh:true}).status,"miss");
    release();await owner;
    const actual=await checking;
    assert.equal(actual.status,"proven");
    assert.ok(actual.coordination.deferred>0);
    assert.deepEqual(actual.functions,report.functions);
  }finally{
    release();await owner;
    if(checking)await checking.catch(()=>{});
    await verifier.close();disk.close();
  }
});

test("automatic native scheduling selects cheap batches and groups substantial obligations",{timeout:15000},async t=>{
  const dir=fixture(t),{createNativeVerifier}=await import(proofURL);
  const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});
  const names=Array.from({length:24},(_,i)=>"x"+i);
  const parameters=names.map(n=>n+":int").join(",");
  const premises=names.slice(1).map((n,i)=>names[i]+"<="+n).join(" && ");
  const wide=i=>"fn wide"+i+"("+parameters+")->int requires "+premises+" && "+names.at(-1)+"<="+i+" ensures result<="+i+"=x0;";
  try{
    const cheap=await v.check("fn f(x:int,y:int)->int requires x<=y && y<=10 ensures result<=10=x;");
    assert.equal(cheap.status,"proven");
    assert.equal(cheap.coordination.nativeGroupPolicy,"auto");
    assert.equal(cheap.coordination.nativeGroupedPasses,0);
    assert.equal(cheap.coordination.nativeGroupClaims,0);
    const substantial=await v.check(wide(12)+wide(13));
    assert.equal(substantial.status,"proven");
    assert.equal(substantial.coordination.nativeGroupedPasses,1);
    assert.ok(substantial.coordination.nativeGroupClaims>0);
    const warm=await v.check(wide(12)+wide(13));
    assert.equal(warm.checked,0);
    assert.equal(warm.coordination.nativeGroupClaims,substantial.coordination.nativeGroupClaims);
  }finally{await v.close();}
});

const formulaWorker="import {createNativeVerifier,verifyNativeCertificate,verifyNativeRelationCertificate} from "+JSON.stringify(proofURL)+";"+
  "import {compileNative} from "+JSON.stringify(new URL("../src/native-language.mjs",import.meta.url).href)+";"+
  `const [dir,source,kind,canonical]=process.argv.slice(1);
const v=await createNativeVerifier({solver:"native",proofSpace:dir,theoremTransfer:canonical==="true",theoremCanonical:canonical==="true",
  coordination:{nativeGroups:false,formulas:true}});
try{
  const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;
  const program=compileNative(source);let report,verified;
  if(kind==="goal"){
    const name=program.functions[0].name,goal={function:name,ensures:[{op:"lte",args:[{op:"var",name:"after.result"},{op:"literal",value:10}]}]};
    report=await v.verifyGoals(program,program,[goal]);
    const cert=await v.relationCertificate(program,program,{kind:"goal",goal});
    verified=cert.certificate&&verifyNativeRelationCertificate(program,program,{kind:"goal",goal},cert.certificate).status;
  }else{
    report=await v.checkProgram(program);
    if(report.status==="proven"){
      const cert=await v.certificate(program,program.functions[0].name);
      verified=cert.certificate&&verifyNativeCertificate(program,program.functions[0].name,cert.certificate).status;
    }
  }
  console.log(JSON.stringify({report,verified}));
}finally{await v.close();process.disconnect();}`;

const formulaSource=(i,width=48,post=true)=>{
  const names=Array.from({length:width},(_,j)=>"x"+j),limit=10;
  return "fn f"+i+"("+names.map(n=>n+":int").join(",")+")->int requires "+
    names.slice(1).map((n,j)=>names[j]+"<="+n).join(" && ")+" && "+names.at(-1)+"<="+limit+
    (post?" ensures result<="+limit:"")+"=x0+x"+(i+1)+"-x"+(i+1)+";";
};
test("distinct source obligations share one definitive search per formula across processes",{skip:!kernel,timeout:30000},async t=>{
  const dir=fixture(t),count=6;
  const results=await together(Array.from({length:count},(_,i)=>worker(t,formulaWorker,[dir,formulaSource(i),"contract","false"])));
  const reports=results.map(r=>r.report);
  assert.ok(results.every(r=>r.report.status==="proven"&&r.verified==="verified"));
  assert.equal(new Set(reports.map(r=>r.functions[0].proofHash)).size,count);
  assertSharedFormulaSearches(reports,count);
  assert.equal(reports.reduce((n,r)=>n+r.persistent.hits,0),0);
  assert.ok(reports.every(r=>r.coordination.bypasses===0));
  assert.ok(readdirSync(dir).every(n=>n==="key"||/^memo-[0-9a-f]{2}\.pack$/.test(n)));
});

test("independent relational goals coalesce by formula, not source or task identity",{skip:!kernel,timeout:30000},async t=>{
  const dir=fixture(t),count=5;
  const results=await together(Array.from({length:count},(_,i)=>worker(t,formulaWorker,[dir,formulaSource(i,40,false),"goal","false"])));
  const reports=results.map(r=>r.report);
  assert.ok(results.every(r=>r.report.status==="proven"&&r.verified==="verified"));
  assert.equal(new Set(reports.map(r=>r.goals[0].obligationHash)).size,count);
  assertSharedFormulaSearches(reports,count);
});

test("canonical formula claims share proofs and witnesses across dimensions and permutations",{skip:!kernel,timeout:30000},async t=>{
  const dir=fixture(t),count=5;
  function source(i,invalid=false){
    const width=32+i,columns=Array.from({length:12},(_,j)=>(i*3+j*7)%width),
      // The selected column sequence must be injective even when the
      // ambient width shares a divisor with the step.
      ordered=[...new Set(columns)];
    for(let j=0;ordered.length<12;j++)if(!ordered.includes(j))ordered.push(j);
    const names=Array.from({length:width},(_,j)=>"v"+j),xs=ordered.map(j=>names[j]),bound=10+i*101;
    return "fn f"+i+"("+names.map(n=>n+":int").join(",")+")->int requires "+
      xs.slice(1).map((n,j)=>xs[j]+"<="+n).join(" && ")+" && "+xs.at(-1)+"<="+bound+
      " ensures result<="+(bound+(invalid?-1:1))+"="+xs[0]+";";
  }
  const results=await together(Array.from({length:count},(_,i)=>worker(t,formulaWorker,[dir,source(i),"contract","true"])));
  const reports=results.map(r=>r.report);
  assert.ok(results.every(r=>r.report.status==="proven"&&r.verified==="verified"));
  assert.equal(reports.reduce((n,r)=>n+r.knowledge.searches,0),2);
  assert.equal(reports.reduce((n,r)=>n+r.knowledge.canonicalFormulaHits,0),2*(count-1));
  const failed=await together(Array.from({length:count},(_,i)=>worker(t,formulaWorker,[dir,source(i,true),"contract","true"])));
  assert.ok(failed.every(r=>r.report.status==="failed"&&r.report.functions[0].counterexample));
  assert.equal(failed.reduce((n,r)=>n+r.report.knowledge.searches,0),1);
  assert.equal(failed.reduce((n,r)=>n+r.report.knowledge.canonicalFormulaHits,0),count-1);
});

test("waiting on a formula claim refreshes evidence, but cannot turn invalid evidence into a proof",{timeout:15000},async t=>{
  const dir=fixture(t),width=32,source=formulaSource(0,width);
  const {createNativeVerifier,verifyNativeCertificate}=await import(proofURL);
  const {createLinearAlgebra}=await import("../src/native-linear.mjs");
  const {nativeFormulaKey,nativeKnowledgeSchema}=await import("../src/native-knowledge.mjs");
  const {linearRefutationSchema}=await import("../src/native-linear-certificate.mjs");
  const params=Array.from({length:width},(_,i)=>({name:"$"+i,type:"int"})),a=createLinearAlgebra(params);
  const xs=params.map(p=>a.variable(p.type,p.name)),limit=a.constant("int",10n);
  const pre=a.and(...xs.slice(1).map((x,i)=>a.binary("lte",xs[i],x)),a.binary("lte",xs.at(-1),limit));
  const key=nativeFormulaKey(a.and(pre,a.not(a.binary("lte",xs[0],limit))),params);
  assert.ok(key);
  const disk=openNativeProofCache(dir),work=createNativeWorkCoordinator(dir);
  const v=await createNativeVerifier({solver:"native",proofSpace:dir,theoremTransfer:false,coordination:{nativeGroups:false,formulas:true}});
  let acquired,release,checking;
  const held=new Promise(resolve=>acquired=resolve),hold=new Promise(resolve=>release=resolve);
  const owner=work.exclusive("formula",[disk.namespace,key],async()=>{acquired();await hold;});
  try{
    await held;checking=v.check(source);
    let waiting=false;
    for(let i=0;i<200;i++){
      if(v.resourceStats().coordination.waits){waiting=true;break;}
      await delay(5);
    }
    assert.ok(waiting,"the verification must wait for the exact formula claim");
    disk.writeKnowledge([[key,{schema:nativeKnowledgeSchema,status:"unsat",certificate:{schema:linearRefutationSchema,branches:[]}}]]);
    release();await owner;
    const report=await checking;
    assert.equal(report.status,"proven");
    assert.equal(report.knowledge.invalid,1);
    assert.equal(report.knowledge.searches,2);
    assert.equal(report.knowledge.formulaClaimHits,0);
    const {compileNative}=await import("../src/native-language.mjs");
    const cert=await v.certificate(compileNative(source),"f0");
    assert.equal(verifyNativeCertificate(source,"f0",cert.certificate).status,"verified");
  }finally{release();await owner;await checking?.catch(()=>{});await v.close();disk.close();}
});
