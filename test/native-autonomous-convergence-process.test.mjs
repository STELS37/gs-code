import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {fork,spawnSync} from "node:child_process";
import {once} from "node:events";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";

const worker=fileURLToPath(new URL("../integration/native-autonomous-convergence/worker.mjs",import.meta.url));
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const mcp=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const source="fn f(x:int)->int ensures result>=x = x+0;\nfn g(x:int)->int ensures result>=x = x+0;";
function fixture(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-autonomous-process-")),storePath=path.join(dir,"program");
  const store=openNativeStore(storePath);store.initialize(compileNative(source));store.close();
  const env={...process.env,GS_CODE_EVOLUTION_STORE:path.join(dir,"cli-research"),GS_CODE_EVOLUTION_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG:""};
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return {dir,storePath,env};
}
async function peer(t,storePath,uncoordinated=false){
  const child=fork(worker,[storePath,...(uncoordinated?["uncoordinated"]:[])],{silent:true}),pending=new Map();
  let sequence=0,stderr="";
  child.stderr.on("data",chunk=>{stderr+=chunk;});child.stdout.resume();
  const exited=once(child,"exit");
  let readyResolve,readyReject;
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  child.on("message",message=>{
    if(message.ready){readyResolve();return;}
    const item=pending.get(message.id);if(!item)return;
    clearTimeout(item.timer);pending.delete(message.id);
    if(message.error)item.reject(new Error(message.error));else item.resolve(message.result);
  });
  child.on("error",readyReject);
  child.on("exit",(code,signal)=>{
    const error=new Error(`Peer exited ${code??signal}: ${stderr}`);readyReject(error);
    for(const item of pending.values()){clearTimeout(item.timer);item.reject(error);}pending.clear();
  });
  t.after(async()=>{if(child.exitCode===null&&child.signalCode===null)child.kill("SIGKILL");await exited;});
  await ready;
  return {child,exited,call:(action,request)=>new Promise((resolve,reject)=>{
    const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(new Error("Peer action timed out: "+action));},20000);
    pending.set(id,{resolve,reject,timer});child.send({id,action,request});
  })};
}
const preview=(p,name,n)=>p.call("preview",{expectedRevision:0,source:`${name}=x+${n};`,goals:[`${name}=before.result+${n}`]});
function command(f,name,request,extra=[]){
  const args=[cli,name,f.storePath,...(request===undefined?[]:["-"]),"--solver","native",...extra];
  const result=spawnSync(process.execPath,args,{input:request===undefined?undefined:JSON.stringify(request),encoding:"utf8",env:f.env,maxBuffer:8*1024*1024,timeout:20000});
  return {...result,result:result.stdout?.trimStart().startsWith("{")?JSON.parse(result.stdout):undefined};
}

test("four independent processes discover the same queue and publish exactly once",{timeout:30000},async t=>{
  const f=fixture(t),peers=await Promise.all(Array.from({length:4},()=>peer(t,f.storePath)));
  const p=await Promise.all([preview(peers[0],"f",1),preview(peers[1],"g",2)]);
  const results=await Promise.all(peers.map(p=>p.call("converge",{})));
  assert.equal(results.filter(r=>r.status==="composed").length,1);
  assert.ok(results.every(r=>["composed","idle","already-integrated"].includes(r.status)));
  const store=openNativeStore(f.storePath);
  try{assert.equal(store.stats().headRevision,1);for(const proposal of p)assert.equal(store.handoffReceipts(proposal.handoffId).total,1);}
  finally{store.close();}
});

test("independent processes remain idempotent without the coalescing hint",{timeout:30000},async t=>{
  const f=fixture(t),peers=await Promise.all(Array.from({length:4},()=>peer(t,f.storePath,true)));
  const p=await Promise.all([preview(peers[0],"f",1),preview(peers[1],"g",2)]),handoffIds=p.map(p=>p.handoffId);
  const results=await Promise.all(peers.map(p=>p.call("converge",{handoffIds})));
  assert.equal(results.filter(r=>r.status==="composed").length,1);
  assert.equal(results.filter(r=>r.status==="already-integrated").length,3);
});

test("killed authors leave recoverable proposals; killed publication owners leave no stale lock",{timeout:30000},async t=>{
  const f=fixture(t),author=await peer(t,f.storePath),proposal=await preview(author,"f",5);
  author.child.kill("SIGKILL");await author.exited;
  const owner=await peer(t,f.storePath);assert.equal((await owner.call("hold-publication")).status,"held");
  const waiter=await peer(t,f.storePath),result=waiter.call("converge",{});
  owner.child.kill("SIGKILL");await owner.exited;
  const recovered=await result;assert.equal(recovered.status,"composed");assert.deepEqual(recovered.integrated,[proposal.handoffId]);
  assert.equal((await waiter.call("run",{expectedRevision:1,function:"f",arguments:{x:10}})).value,"15");
});

test("identical concurrent submissions share the canonical proposal and one acceptance",{timeout:30000},async t=>{
  const f=fixture(t),peers=await Promise.all(Array.from({length:4},()=>peer(t,f.storePath)));
  const results=await Promise.all(peers.map(p=>p.call("submit",{expectedRevision:0,goals:["f=before.result+1"],brief:true})));
  assert.equal(new Set(results.map(r=>r.handoffId)).size,1);
  assert.equal(results.filter(r=>r.status==="composed").length,1);
  assert.equal(results.filter(r=>r.status==="already-integrated").length,3);
  const store=openNativeStore(f.storePath);
  try{assert.equal(store.stats().headRevision,1);assert.equal(store.agentMemory().list({kind:"handoff",state:"integrated",limit:0}).total,1);}
  finally{store.close();}
});

test("CLI source and goal submission, idle convergence, and proof failure have machine-readable outcomes",{timeout:30000},async t=>{
  const f=fixture(t);
  const first=command(f,"native-submit",{expectedRevision:0,goals:["f=before.result+1"],brief:true});
  assert.equal(first.status,0,first.stderr);assert.equal(first.result.published,true);assert.equal(first.result.revision,1);
  const idle=command(f,"native-converge");assert.equal(idle.status,0,idle.stderr);assert.equal(idle.result.status,"idle");
  const fail=command(f,"native-submit",{expectedRevision:1,source:"g=x-1;",publication:{synthesize:false}});
  assert.equal(fail.status,3,fail.stderr);assert.equal(fail.result.published,false);assert.equal(fail.result.status,"unproven");
  const pending=command(f,"native-converge",{synthesize:false});assert.equal(pending.status,3);assert.equal(pending.result.remaining,1);
  const stale=command(f,"native-submit",{expectedRevision:0,goals:["f=before.result+1"]});assert.equal(stale.status,1);assert.match(stale.stderr,/Stale native revision/);
  const malformed=command(f,"native-converge",{maxProposals:0});assert.equal(malformed.status,1);assert.match(malformed.stderr,/Invalid native/);
});

test("CLI accepts an explicit request file and keeps proof/transport errors distinct",{timeout:30000},t=>{
  const f=fixture(t),request=path.join(f.dir,"request.json");writeFileSync(request,JSON.stringify({expectedRevision:0,source:"f=x+3;"}));
  const result=spawnSync(process.execPath,[cli,"native-submit",f.storePath,request,"--solver","native"],{encoding:"utf8",env:f.env,timeout:20000});
  assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).status,"composed");
  for(const args of [["native-submit",f.storePath],["native-converge",f.storePath,"--unknown"],["native-converge",f.storePath,"--solver","bogus"]]){
    const invalid=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",env:f.env,timeout:20000});assert.equal(invalid.status,1);
  }
});

test("optional MCP exposes automatic actions and the guide follows actual registered capabilities",{timeout:30000},async t=>{
  const f=fixture(t),client=new Client({name:"autonomous-test",version:"1.0.0"});
  const evolution=path.join(f.dir,"research");
  await client.connect(new StdioClientTransport({command:process.execPath,env:f.env,args:[mcp,"--native-store",f.storePath,"--evolution-store",evolution]}));
  try{
    const tools=await client.listTools();for(const name of ["gs_native_submit","gs_native_converge"])assert.ok(tools.tools.some(t=>t.name===name));
    const call=async(name,args={})=>{const result=await client.callTool({name,arguments:args});assert.notEqual(result.isError,true,JSON.stringify(result));return result.structuredContent;};
    const result=await call("gs_native_submit",{expectedRevision:0,source:"f=x+1;",goals:["f=before.result+1"]});
    assert.equal(result.published,true);assert.equal((await call("gs_native_converge")).status,"idle");
    assert.match(JSON.stringify(await call("gs_code_guide",{topic:"native"})),/gs_native_submit/);
  }finally{await client.close();}
});

test("automatic receipts and outstanding drafts migrate through the existing store format",{timeout:30000},async t=>{
  const f=fixture(t),session=await createNativeEditSession({store:openNativeStore(f.storePath),solver:"native"});
  let accepted,pending;
  try{
    pending=await session.preview({expectedRevision:0,source:"g=x+7;"});
    accepted=await session.submit({expectedRevision:0,goals:["f=before.result+1"]});
  }finally{await session.close();}
  const target=path.join(f.dir,"migrated");migrateNativeStore(f.storePath,target);
  const migrated=await createNativeEditSession({store:openNativeStore(target),solver:"native"});
  try{
    assert.equal((await migrated.converge({handoffIds:[accepted.handoffId]})).status,"already-integrated");
    const result=await migrated.converge();assert.equal(result.status,"composed");assert.deepEqual(result.integrated,[pending.handoffId]);
    assert.equal((await migrated.run({expectedRevision:2,function:"g",arguments:{x:3}})).value,"10");
  }finally{await migrated.close();}
});
