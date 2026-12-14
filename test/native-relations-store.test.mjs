import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,writeFileSync,unlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {openNativeJournal,NativeJournalConflict} from "../src/native-journal.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";

const modelFile=fileURLToPath(new URL("../examples/native-logistics-relations.gs",import.meta.url));
const source=readFileSync(modelFile,"utf8");
const empty={orders:[],expenses:[]};
const setup=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-relations-journal-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
const order={relation:"orders",op:"upsert",row:{id:1,customer:"A",revenue:100,completed:true}};
const expense=amount=>({relation:"expenses",op:"upsert",row:{id:1,order_id:1,amount}});
const query=s=>s.query({relation:"customer_profit",key:{customer:"A"}});
const files=dir=>readdirSync(path.join(dir,"commits")).filter(n=>n.endsWith(".json")).sort();
const revFile=n=>String(n).padStart(16,"0")+".json";

test("durable sparse transactions coalesce, preserve materialized views, and restore from checkpoints",t=>{
  const dir=setup(t),a=openNativeRelationsStore(dir,source,{initial:empty}),b=openNativeRelationsStore(dir,source);
  query(a);query(b);
  const request={expectedRevision:0,changes:[order,expense(10),expense(37)]};
  assert.equal(a.preview(request).revision,0);assert.equal(files(dir).length,1);
  const result=a.apply(request);
  assert.equal(result.revision,1);assert.equal(files(dir).length,2);
  const entry=JSON.parse(readFileSync(path.join(dir,"commits",revFile(1)),"utf8"));
  assert.equal(entry.payload.changes.length,2);
  assert.equal(entry.payload.changes[1].row.amount,"37");
  assert.equal(query(b).row.profit,"63");
  assert.equal(query(b).headHash,result.headHash);
  assert.throws(()=>b.apply(request),/revision conflict/);
  assert.equal(b.apply({expectedRevision:1,changes:[expense(37)]}).changed,false);
  assert.equal(files(dir).length,2);
  assert.throws(()=>a.apply({expectedRevision:1,changes:[expense(4),expense(1.5)]}),/invalid int/);
  assert.equal(query(a).row.profit,"63");
  assert.equal(a.checkpoint().revision,1);
  assert.equal(a.apply({expectedRevision:1,changes:[expense(12)]}).revision,2);
  const c=openNativeRelationsStore(dir,source);
  assert.equal(query(c).row.profit,"88");assert.equal(query(c).revision,2);
  assert.equal(c.checkpoint().retired,1);
  assert.deepEqual(readdirSync(path.join(dir,"checkpoints")),[revFile(2)]);
  assert.equal(openNativeRelationsStore(dir,source).describe().revision,2);
  assert.equal(query(b).row.profit,"88");
  assert.equal(files(dir).length,3);
  const summary=c.changes({afterRevision:0,limit:1});
  assert.equal(summary.nextAfterRevision,1);assert.equal(summary.remaining,1);
  assert.equal(summary.transactions[0].changes,undefined);
  assert.equal(summary.transactions[0].totalChanges,2);
  const feed=c.changes({afterRevision:summary.nextAfterRevision,includeChanges:true,relations:["expenses"]});
  assert.equal(feed.nextAfterRevision,2);assert.equal(feed.remaining,0);
  assert.deepEqual(feed.transactions[0].changes,[{relation:"expenses",op:"upsert",row:{id:"1",order_id:"1",amount:"12"}}]);
  assert.equal(feed.transactions[0].previousHash,summary.transactions[0].headHash);
  assert.equal(c.changes({afterRevision:0,limit:0}).remaining,2);
  assert.throws(()=>openNativeRelationsStore(dir,source,{initial:{orders:[order.row]}}),/Initial facts differ/);
  assert.throws(()=>openNativeRelationsStore(dir,source.replace("revenue = sum(row.revenue)","revenue = count()")),/identity/);
});

test("immutable journal CAS allows only one writer at a revision, including stale cursors",t=>{
  const dir=setup(t),opts={kind:"test",identity:"a".repeat(64),initial:{value:0}};
  const a=openNativeJournal(dir,opts),b=openNativeJournal(dir,opts);
  const first=a.append(a.genesis,{value:1});
  assert.throws(()=>b.append(b.genesis,{value:2}),NativeJournalConflict);
  const observed=b.next(b.genesis);
  assert.equal(observed.recordHash,first.recordHash);
  const second=b.append(observed,{value:3});
  assert.equal(second.previous,first.recordHash);
  assert.throws(()=>a.append({...first},{value:9}),/Invalid journal cursor/);
  assert.throws(()=>a.append(first,{value:9}),NativeJournalConflict);
  assert.equal(a.next(first).recordHash,second.recordHash);
});

test("journal refuses corrupted records and missing history instead of silently resetting",t=>{
  const dir=setup(t),s=openNativeRelationsStore(dir,source,{initial:empty});
  s.apply({expectedRevision:0,changes:[order,expense(30)]});
  s.apply({expectedRevision:1,changes:[expense(40)]});
  const file=path.join(dir,"commits",revFile(2)),bytes=readFileSync(file,"utf8");
  const altered=JSON.parse(bytes);altered.payload.changes[0].row.amount="900";
  writeFileSync(file,JSON.stringify(altered));
  assert.throws(()=>openNativeRelationsStore(dir,source),/checksum mismatch/);
  writeFileSync(file,bytes);
  unlinkSync(path.join(dir,"commits",revFile(1)));
  assert.throws(()=>openNativeRelationsStore(dir,source),/history gap/);
});

test("two independent operating-system processes compete at a fixed journal cursor",async t=>{
  const dir=setup(t),opts={kind:"race",identity:"b".repeat(64),initial:{value:0}};
  const j=openNativeJournal(dir,opts);
  const url=new URL("../src/native-journal.mjs",import.meta.url).href;
  const code="import {openNativeJournal} from "+JSON.stringify(url)+";\n"+`
const [dir,value]=process.argv.slice(1);
const j=openNativeJournal(dir,{kind:"race",identity:"b".repeat(64)});
const head=j.genesis;
console.log("ready");
process.stdin.once("data",()=>{
  try{j.append(head,{value});console.log("accepted");}
  catch(e){console.log(e.name);}
  process.stdin.pause();
});`;
  function worker(value){
    const child=spawn(process.execPath,["--input-type=module","-e",code,dir,value],{stdio:["pipe","pipe","pipe"]});
    t.after(()=>{if(child.exitCode===null)child.kill();});
    let output="",errors="";
    const ready=new Promise((resolve,reject)=>{
      child.on("error",reject);
      child.stdout.on("data",chunk=>{output+=chunk.toString();if(output.includes("ready\n"))resolve();});
      child.stderr.on("data",chunk=>errors+=chunk);
      child.on("exit",code=>{if(!output.includes("ready\n"))reject(new Error("Child failed "+code+" "+errors));});
    });
    const done=new Promise((resolve,reject)=>{
      child.on("error",reject);child.on("exit",code=>code===0?resolve(output.trim().split("\n").at(-1)):reject(new Error(errors)));
    });
    return {ready,done,start:()=>child.stdin.end("go")};
  }
  const a=worker("a"),b=worker("b");
  await Promise.all([a.ready,b.ready]);a.start();b.start();
  assert.deepEqual((await Promise.all([a.done,b.done])).sort(),["NativeJournalConflict","accepted"]);
  assert.equal(files(dir).length,2);
  assert.ok(["a","b"].includes(j.next(j.genesis).payload.value));
});

test("standard MCP durable session observes another process and can restart without data loss",async t=>{
  const dir=setup(t),local=openNativeRelationsStore(dir,source,{initial:empty});
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const connect=async()=>{
    const client=new Client({name:"durable-test",version:"1.0.0"});
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-relations",modelFile,"--store",dir]}));
    return client;
  };
  const call=async(client,name,args)=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  let client=await connect();
  try{
    await call(client,"gs_relations_query",{relation:"customer_profit",limit:0});
    local.apply({expectedRevision:0,changes:[order,expense(37)]});
    const first=await call(client,"gs_relations_query",{relation:"customer_profit",key:{customer:"A"}});
    assert.equal(first.row.profit,"63");assert.equal(first.replayed,1);
    await call(client,"gs_relations_apply",{expectedRevision:1,changes:[expense(11)]});
    assert.equal(query(local).row.profit,"89");
    const feed=await call(client,"gs_relations_changes",{afterRevision:1,includeChanges:true});
    assert.equal(feed.transactions[0].changes[0].row.amount,"11");
    assert.equal(feed.remaining,0);
    await call(client,"gs_relations_checkpoint",{});
    await client.close();client=await connect();
    const restored=await call(client,"gs_relations_query",{relation:"customer_profit",key:{customer:"A"}});
    assert.equal(restored.revision,2);assert.equal(restored.row.profit,"89");
  }finally{await client.close();}
});
