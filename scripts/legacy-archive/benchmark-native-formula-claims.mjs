// Cold independent agents with distinct source obligations but equal
// lowered formulas. Both policies retain the same bounded proof memo.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {performance} from "node:perf_hooks";

const agents=Number(process.argv[2]??6),families=Number(process.argv[3]??8),
  width=Number(process.argv[4]??48),rounds=Number(process.argv[5]??3),groups=process.argv[6]??"auto";
if([agents,families,width,rounds].some(n=>!Number.isSafeInteger(n)||n<1)||agents>=width||width>96||
  !["auto","off"].includes(groups))throw new Error("Expected agents < width <= 96, positive families/rounds, auto or off");
const proofURL=new URL("../src/native-proof.mjs",import.meta.url).href,languageURL=new URL("../src/native-language.mjs",import.meta.url).href;
const source=i=>{
  const names=Array.from({length:width},(_,j)=>"x"+j),parameters=names.map(n=>n+":int").join(","),
    chain=names.slice(1).map((n,j)=>names[j]+"<="+n).join(" && ")+" && "+names.at(-1)+"<=10";
  return Array.from({length:families},(_,j)=>"fn f"+j+"("+parameters+")->int requires "+chain+" && x0>="+(-j-1)+
    " ensures result<=10=x0+x"+(i+1)+"-x"+(i+1)+";").join("\n");
};
const code="import {createNativeVerifier,verifyNativeCertificate} from "+JSON.stringify(proofURL)+";"+
  "import {compileNative} from "+JSON.stringify(languageURL)+";"+
  `const [dir,source,mode,groups]=process.argv.slice(1);
const program=compileNative(source),v=await createNativeVerifier({solver:"native",proofSpace:dir,theoremTransfer:false,
  coordination:{nativeGroups:groups==="auto"?"auto":false,formulas:mode==="coordinated"?"auto":false}});
try{
  const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;
  const cpu=process.cpuUsage(),t=performance.now(),report=await v.checkProgram(program);
  const wallMs=performance.now()-t,used=process.cpuUsage(cpu);
  if(report.status!=="proven")throw new Error(JSON.stringify(report));
  process.send({computed:true,wallMs,cpuMs:(used.user+used.system)/1000,
    hashes:report.functions.map(f=>f.proofHash),knowledge:report.knowledge,coordination:report.coordination,persistent:report.persistent});
  for(const fn of program.functions){
    const cert=await v.certificate(program,fn.name);
    if(!cert.certificate||verifyNativeCertificate(program,fn.name,cert.certificate).status!=="verified")throw new Error("Invalid certificate");
  }
}finally{await v.close();process.disconnect();}`;
function worker(dir,i,mode){
  const child=spawn(process.execPath,["--input-type=module","-e",code,dir,source(i),mode,groups],{stdio:["ignore","ignore","pipe","ipc"]});
  let error="",result,readyResolve,readyReject,computedResolve;
  child.stderr.setEncoding("utf8").on("data",s=>error+=s);
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const computed=new Promise(resolve=>computedResolve=resolve);
  const done=new Promise((resolve,reject)=>{
    child.on("message",m=>{if(m.ready)readyResolve();if(m.computed){result=m;computedResolve(m);}});
    child.once("error",e=>{readyReject(e);reject(e);});
    child.once("close",(code,signal)=>{
      if(code!==0||!result){const e=new Error("worker "+code+" "+signal+": "+error);readyReject(e);reject(e);}
      else resolve(result);
    });
  });
  ready.catch(()=>{});done.catch(()=>{});
  return {ready,computed,done,go:()=>child.send("go"),close(){if(child.exitCode===null&&child.signalCode===null)child.kill();}};
}
async function run(mode){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-formula-claims-bench-")),workers=[];
  try{
    for(let i=0;i<agents;i++)workers.push(worker(dir,i,mode));
    await Promise.all(workers.map(w=>w.ready));
    const start=performance.now();
    for(const w of workers)w.go();
    const results=await Promise.all(workers.map(w=>Promise.race([w.computed,w.done])));
    const wallMs=performance.now()-start;
    await Promise.all(workers.map(w=>w.done));
    assert.equal(new Set(results.flatMap(r=>r.hashes)).size,agents*families);
    const sum=fn=>results.reduce((n,r)=>n+fn(r),0),files=readdirSync(dir);
    const report={wallMs,cpuMs:sum(r=>r.cpuMs),searches:sum(r=>r.knowledge.searches),
      verifiedFormulaHits:sum(r=>r.knowledge.hits),claimHits:sum(r=>r.knowledge.formulaClaimHits),
      formulaPublications:sum(r=>r.knowledge.formulaPublications),formulaClaims:sum(r=>r.coordination.formulaClaims),
      bypasses:sum(r=>r.coordination.bypasses),proofs:agents*families,
      storedBytes:files.reduce((n,f)=>n+statSync(path.join(dir,f)).size,0),files:files.length};
    assert.equal(report.bypasses,0);
    if(mode==="coordinated")assert.equal(report.searches,2*families);
    return report;
  }finally{
    for(const w of workers)w.close();
    await Promise.allSettled(workers.map(w=>w.done));
    rmSync(dir,{recursive:true,force:true});
  }
}
const samples={ordinary:[],coordinated:[]};
for(let i=0;i<rounds;i++)
  for(const mode of i%2?["coordinated","ordinary"]:["ordinary","coordinated"])samples[mode].push(await run(mode));
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const medians=Object.fromEntries(Object.entries(samples).map(([mode,rows])=>[mode,Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(r=>r[k]))]))]));
console.log(JSON.stringify({agents,families,width,rounds,groups,medians,samples,
  scope:"Cold simultaneous local processes, distinct source obligation hashes, identical normalized formulas per family. Exact formula knowledge and existing batch/source coordination are enabled in both policies, theorem transfer disabled to isolate formula claims. Each process starts verification after a readiness barrier; compilation, verifier creation and independent certificate checking are outside the measured interval. CPU sums process user and system time. Cache bytes are physical file sizes, not allocated blocks. Each scenario uses a fresh memo and removes it after verification."},null,2));
