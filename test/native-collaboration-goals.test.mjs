import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
function fixture(t,source){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-joint-goals-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"project"),proofCacheDir=path.join(dir,"proof");
  const s=openNativeStore(storePath);try{s.initialize(compileNative(source));}finally{s.close();}
  return {dir,storePath,proofCacheDir,open:()=>createNativeEditSession({store:openNativeStore(storePath),proofCacheDir})};
}
async function connect(f){
  const client=new Client({name:"gs-joint-goals-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",f.storePath,"--proof-cache",f.proofCacheDir]}));
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  return {call,close:()=>client.close(),inspect:args=>call("gs_native_inspect",args),preview:args=>call("gs_native_preview",args)};
}
async function edit(session,fn,value,{revision=0,path=[],goals,intendedChanges,extra=[]}={}){
  const target={function:fn,section:"body",path};
  const node=await session.inspect({expectedRevision:revision,target});
  return session.preview({expectedRevision:revision,operations:[
    {kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value}},...extra],
    ...(goals?{goals}:{}),...(intendedChanges?{intendedChanges}:{})});
}
const bound=(fn,op,value)=>({function:fn,ensures:[{op,args:[{op:"var",name:"after.result"},{op:"literal",value}]}]});
const scalar="fn f(x:int) -> int ensures result >= 0 = 0;";
test("six independent goals publish in one revision; concurrent duplicate composition is idempotent and migrates",async t=>{
  const count=6,f=fixture(t,Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+0;").join("\n"));
  const agents=await Promise.all(Array.from({length:count},()=>connect(f)));
  try{
    const p=await Promise.all(agents.map((a,i)=>edit(a,"f"+i,i+1,{path:[1],goals:["f"+i+"=before.result+"+(i+1)]})));
    const ids=p.map(x=>x.handoffId);
    const preview=await agents[0].call("gs_native_compose",{handoffIds:[...ids].reverse(),previewOnly:true});
    assert.equal(preview.status,"composition-preview");assert.equal(preview.method,"structural");
    assert.equal(preview.taskGoals.length,count);assert.ok(preview.taskGoals.every(g=>g.status==="proven"));
    const pre=openNativeStore(f.storePath);try{assert.equal(pre.stats().headRevision,0);}finally{pre.close();}
    const results=await Promise.all([agents[0].call("gs_native_compose",{handoffIds:ids}),
      agents[1].call("gs_native_compose",{handoffIds:[...ids].reverse().concat(ids[0])})]);
    assert.deepEqual(results.map(r=>r.status).sort(),["already-integrated","composed"]);
    assert.ok(results.every(r=>r.revision===1&&r.compositionId===preview.compositionId));
    assert.equal(results.find(r=>r.status==="composed").semanticHash,preview.semanticHash);
    await agents[0].call("gs_native_refresh");
    for(let i=0;i<count;i++)assert.equal((await agents[0].call("gs_native_run",{expectedRevision:1,function:"f"+i,arguments:{x:10}})).value,String(11+i));
    const s=openNativeStore(f.storePath);
    try{
      assert.equal(s.stats().revisions,2);const receipt=s.revisionReceipt(1);
      assert.equal(receipt.schema,"gs-code/native-composition-receipt-v1");assert.equal(receipt.items.length,count);
      assert.deepEqual(receipt.members,ids.slice().sort());
      for(const id of ids)assert.equal(s.handoffReceipts(id).total,1);
    }finally{s.close();}
    const destination=path.join(f.dir,"migrated");migrateNativeStore(f.storePath,destination);
    const migrated=openNativeStore(destination);
    try{
      assert.equal(migrated.stats().headRevision,1);
      for(const id of ids)assert.equal(migrated.handoffReceipts(id).items[0].compositionMethod,"structural");
      assert.equal(migrated.agentMemory().list({state:"integrated"}).total,count);
    }finally{migrated.close();}
  }finally{await Promise.all(agents.map(a=>a.close()));}
});
test("conflicting exact goals produce a witness attributed to both agents",async t=>{
  const f=fixture(t,scalar),a=await f.open(),b=await f.open();
  try{
    const l=await edit(a,"f",1,{goals:["f=before.result+1"]}),r=await edit(b,"f",2,{goals:["f=before.result+2"]});
    const result=await a.compose({handoffIds:[l.handoffId,r.handoffId]});
    assert.equal(result.status,"conflicting-goals");
    assert.deepEqual(result.conflict.requiredValues.slice().sort(),["1","2"]);
    assert.deepEqual(result.conflict.goals.flat().map(g=>g.handoffId).sort(),[l.handoffId,r.handoffId].sort());
    assert.equal((await a.memory({state:"pending"})).total,2);
    const s=openNativeStore(f.storePath);try{assert.equal(s.stats().headRevision,0);}finally{s.close();}
  }finally{await a.close();await b.close();}
});
test("incompatible implementations synthesize a third solution while retaining task-free contract and body edits",async t=>{
  const f=fixture(t,scalar+"\nfn g(x:int) -> int ensures result >= 0 = 0;"),a=await f.open(),b=await f.open();
  try{
    const l=await edit(a,"f",5,{goals:[bound("f","gte",2)]}),r=await edit(b,"f",1,{goals:[bound("f","lte",4)]});
    assert.equal(l.taskGoals.status,"proven");assert.equal(r.taskGoals.status,"proven");
    const contract={function:"g",section:"ensures",clause:0,path:[1]};
    const old=await a.inspect({expectedRevision:0,target:contract});
    const extra=await edit(a,"g",7,{extra:[{kind:"replace-expression",target:contract,expectedNode:old.nodeHash,expression:{op:"literal",value:7}}]});
    const ids=[l.handoffId,r.handoffId,extra.handoffId];
    assert.equal((await a.compose({handoffIds:ids,synthesize:false})).status,"conflict");
    const result=await b.compose({handoffIds:ids});
    assert.equal(result.status,"composed",JSON.stringify(result));assert.equal(result.method,"synthesized");
    assert.ok(result.taskGoals.every(g=>g.status==="proven"));
    const value=Number((await b.run({expectedRevision:1,function:"f",arguments:{x:0}})).value);
    assert.ok(value>=2&&value<=4);
    assert.equal((await b.run({expectedRevision:1,function:"g",arguments:{x:0}})).value,"7");
    assert.equal((await b.inspect({expectedRevision:1,target:contract})).node.value,"7");
    assert.equal((await b.memory({state:"integrated"})).total,3);
  }finally{await a.close();await b.close();}
});
test("different historical revisions retain distinct before.result semantics",async t=>{
  const f=fixture(t,scalar+"\nfn g(x:int) -> int ensures result >= 0 = 0;"),a=await f.open(),b=await f.open();
  try{
    const early=await edit(a,"f",3,{goals:["f=before.result+3"]});
    const setup=await edit(b,"g",10);
    assert.equal((await b.integrate({handoffId:setup.handoffId})).status,"merged");
    const late=await edit(b,"g",12,{revision:1,goals:["g=before.result+2"]});
    const result=await a.compose({handoffIds:[late.handoffId,early.handoffId]});
    assert.equal(result.status,"composed",JSON.stringify(result));assert.equal(result.method,"structural");
    assert.deepEqual(result.taskGoals.map(g=>g.baselineRevision).sort(),[0,1]);
    assert.ok(result.taskGoals.every(g=>g.status==="proven"));
    assert.equal((await a.run({expectedRevision:2,function:"f",arguments:{x:0}})).value,"3");
    assert.equal((await a.run({expectedRevision:2,function:"g",arguments:{x:0}})).value,"12");
  }finally{await a.close();await b.close();}
});
test("joint contract failure never publishes a partial batch",async t=>{
  const f=fixture(t,"fn a(x:int) -> int ensures result >= 0 = 1;\nfn b(x:int) -> int ensures result >= 0 = 1;\nfn total(x:int) -> int ensures result >= 0 = a(x)+b(x)-1;"),a=await f.open(),b=await f.open();
  try{
    const l=await edit(a,"a",0,{intendedChanges:["a","total"]}),r=await edit(b,"b",0,{intendedChanges:["b","total"]});
    const result=await a.compose({handoffIds:[l.handoffId,r.handoffId]});
    assert.equal(result.status,"unproven");assert.equal(result.issues[0].name,"total");
    assert.equal((await a.memory({state:"pending"})).total,2);
    const s=openNativeStore(f.storePath);try{assert.equal(s.stats().headRevision,0);}finally{s.close();}
  }finally{await a.close();await b.close();}
});


test("equivalent semantic effects at different nodes are not applied twice",async t=>{
  const f=fixture(t,"fn f(x:int) -> int ensures result >= x = (x+0)+0;"),a=await f.open(),b=await f.open();
  try{
    const l=await edit(a,"f",1,{path:[0,1],goals:["f=before.result+1"]});
    const r=await edit(b,"f",1,{path:[1],goals:["f=before.result+1"]});
    const result=await a.compose({handoffIds:[l.handoffId,r.handoffId]});
    assert.equal(result.status,"composed",JSON.stringify(result));assert.equal(result.method,"synthesized");
    assert.equal((await a.run({expectedRevision:1,function:"f",arguments:{x:10}})).value,"11");
    assert.ok(result.replaced.some(r=>r.operations.some(o=>o.reason==="equivalent-execution")));
    const s=openNativeStore(f.storePath);
    try{
      assert.ok(s.revisionReceipt(1).items.some(i=>i.replacedOperations?.some(o=>o.reason==="equivalent-execution")));
    }finally{s.close();}
  }finally{await a.close();await b.close();}
});
test("an already integrated task remains an original obligation when explicitly included",async t=>{
  const f=fixture(t,scalar),a=await f.open(),b=await f.open();
  try{
    const l=await edit(a,"f",1,{goals:["f=before.result+1"]}),r=await edit(b,"f",2,{goals:["f=before.result+2"]});
    assert.equal((await a.integrate({handoffId:l.handoffId})).status,"merged");
    const result=await b.compose({handoffIds:[r.handoffId,l.handoffId]});
    assert.equal(result.status,"conflicting-goals");assert.deepEqual(result.alreadyIntegrated,[l.handoffId]);
    const s=openNativeStore(f.storePath);try{assert.equal(s.stats().headRevision,1);assert.equal(s.handoffReceipts(l.handoffId).total,1);assert.equal(s.handoffReceipts(r.handoffId).total,0);}finally{s.close();}
  }finally{await a.close();await b.close();}
});
test("structurally independent fragment of a goal-owned body survives joint repair",async t=>{
  const f=fixture(t,"fn f(x:int) -> int requires x >= 0 ensures result >= 0 = x*0+1;"),a=await f.open(),b=await f.open();
  try{
    const target={function:"f",section:"body",path:[1]};
    const node=await a.inspect({expectedRevision:0,target});
    const lower={function:"f",ensures:[{op:"gte",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"mul",args:[{op:"var",name:"arg.x"},{op:"literal",value:2}]},{op:"literal",value:1}]}]}]};
    const upper={function:"f",ensures:[{op:"lte",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"mul",args:[{op:"var",name:"arg.x"},{op:"literal",value:4}]},{op:"literal",value:3}]}]}]};
    const l=await edit(a,"f",5,{path:[0,1],goals:[lower],extra:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:2}}]});
    const r=await edit(b,"f",1,{path:[0,1],goals:[upper]});
    const result=await a.compose({handoffIds:[l.handoffId,r.handoffId]});
    assert.equal(result.status,"composed",JSON.stringify(result));
    assert.equal((await a.inspect({expectedRevision:1,target})).node.value,"2");
    assert.equal((await a.run({expectedRevision:1,function:"f",arguments:{x:0}})).value,"2");
    assert.ok(result.taskGoals.every(g=>g.status==="proven"));
  }finally{await a.close();await b.close();}
});
