import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {performance} from "node:perf_hooks";
const agents=Number(process.argv[2]??4),nativeCount=Number(process.argv[3]??180),
  externalCount=Number(process.argv[4]??12),rounds=Number(process.argv[5]??3);
if([agents,nativeCount,externalCount,rounds].some(n=>!Number.isSafeInteger(n)||n<1)||agents<2)
  throw new Error("Expected agents >= 2 and positive counts and rounds");
const chain=Number(process.argv.find(v=>v.startsWith("--chain="))?.slice(8)??2);
if(!Number.isSafeInteger(chain)||chain<2||chain>96)throw new Error("Expected chain width 2..96");
const variables=Array.from({length:chain},(_,i)=>"x"+i),parameters=variables.map(x=>x+":int").join(",");
const premises=variables.slice(1).map((x,i)=>variables[i]+"<="+x).join(" && ");
function contract(name,k){
  return "fn "+name+"("+parameters+")->int requires "+premises+" && "+variables.at(-1)+"<="+k+" ensures result<="+k+"="+variables[0]+";";
}
const proof=new URL("../src/native-proof.mjs",import.meta.url).href;
const code="import {createNativeVerifier} from "+JSON.stringify(proof)+";"+
  'import {performance} from "node:perf_hooks";const [dir,solver,enabled,source]=process.argv.slice(1);'+
  'const v=await createNativeVerifier({solver,proofCacheDir:dir,coordination:enabled==="group"?{nativeGroups:true}:enabled==="yes"?{}:enabled==="batch"?{nativeGroups:false}:false});'+
  'try{const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;'+
  'const cpu=process.cpuUsage(),t=performance.now();const r=await v.check(source),used=process.cpuUsage(cpu);'+
  'console.log(JSON.stringify({status:r.status,checked:r.checked,reused:r.reused,nativeChecked:r.nativeChecked,externalChecked:r.externalChecked,cpuMs:(used.user+used.system)/1000,elapsedMs:performance.now()-t,coordination:r.coordination}));}finally{await v.close();process.disconnect();}';
function source(mode,agent){
  const count=mode==="z3"?externalCount:nativeCount;
  const common=Array.from({length:count},(_,i)=>
    contract("f"+agent+"_"+i,i)).join("\n");
  if(mode==="native-partial")return common+"\n"+Array.from({length:externalCount},(_,i)=>{
    const k=count+agent*externalCount+i;
    return contract("unique"+i,k);
  }).join("\n");
  return mode==="native"?common:common+" fn unique(x:int)->int ensures result==x+"+(count+agent+1)+"=x+"+(count+agent+1)+";";
}
function worker(dir,mode,enabled,agent){
  const child=spawn(process.execPath,["--input-type=module","-e",code,dir,mode==="z3"?"z3":"native",enabled?(mode==="native-partial"?"group":"yes"):mode==="native-partial"?"batch":"no",source(mode,agent)],{stdio:["ignore","pipe","pipe","ipc"]});
  let stdout="",stderr="";
  child.stdout.setEncoding("utf8").on("data",s=>stdout+=s);child.stderr.setEncoding("utf8").on("data",s=>stderr+=s);
  let ready,failed;
  const started=new Promise((resolve,reject)=>{ready=resolve;failed=reject;});
  const done=new Promise((resolve,reject)=>{
    child.on("message",m=>{if(m.ready)ready();});
    child.once("error",error=>{failed(error);reject(error);});
    child.once("close",(status,signal)=>{
      if(status!==0){const error=new Error("worker "+status+" "+signal+": "+stderr);failed(error);reject(error);}
      else{ready();try{resolve(JSON.parse(stdout));}catch(error){reject(error);}}
    });
  });
  started.catch(()=>{});done.catch(()=>{});
  return {child,started,done};
}
async function run(mode,enabled){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-work-bench-")),workers=[];
  try{
    for(let i=0;i<agents;i++)workers.push(worker(dir,mode,enabled,i));
    await Promise.all(workers.map(w=>w.started));
    const t=performance.now();for(const w of workers)w.child.send("go");
    const reports=await Promise.all(workers.map(w=>w.done)),wallMs=performance.now()-t;
    assert.ok(reports.every(r=>r.status==="proven"));
    const total=key=>reports.reduce((n,r)=>n+r[key],0);
    return {wallMs,cpuMs:total("cpuMs"),checked:total("checked"),nativeChecked:total("nativeChecked"),
      externalChecked:total("externalChecked"),reused:total("reused"),waits:reports.reduce((n,r)=>n+r.coordination.waits,0),
      deferrals:reports.reduce((n,r)=>n+r.coordination.deferred,0),bypasses:reports.reduce((n,r)=>n+r.coordination.bypasses,0)};
  }finally{
    for(const w of workers)if(w.child.exitCode===null&&w.child.signalCode===null)w.child.kill();
    await Promise.allSettled(workers.map(w=>w.done));
    rmSync(dir,{recursive:true,force:true});
  }
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const output=[];
for(const mode of process.argv.includes("--native-partial")?["native-partial"]:["native","native-partial","z3"]){
  const before=[],after=[];
  for(let i=0;i<rounds;i++){
    const a=await run(mode,!!(i%2)),b=await run(mode,!(i%2));
    before.push(i%2?b:a);after.push(i%2?a:b);
  }
  const summarize=samples=>Object.fromEntries(Object.keys(samples[0]).map(k=>[k,median(samples.map(s=>s[k]))]));
  const baseline=summarize(before),coordinated=summarize(after);
  output.push({mode,comparison:mode==="native-partial"?"whole-batch claims versus semantic-group claims":"coordination disabled versus enabled",baseline,coordinated,cpuSpeedup:baseline.cpuMs/coordinated.cpuMs,
    wallSpeedup:baseline.wallMs/coordinated.wallMs});
}
console.log(JSON.stringify({agents,nativeCount,externalCount,rounds,chain,output,
  scope:"Independent Node processes on one host, cold shared proof cache in each run, coordination disabled versus enabled. Identical native batches have the same normalized obligations. Native-partial batches compare the prior whole-batch coordinator with the semantic-group coordinator on shared obligations plus distinct contracts per agent. External batches share common obligations and have one unique function per agent. Agent initialization before the start barrier excluded; CPU includes solver threads and cache work during verification. Wall time includes worker completion. All returned function contracts proven. No server or persistent lock files."},null,2));
