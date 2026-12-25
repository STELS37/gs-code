import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,writeFileSync,unlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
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

test("pinned change feed pages retain their immutable head during concurrent publication",t=>{
  const dir=setup(t),a=openNativeRelationsStore(dir,source,{initial:empty}),b=openNativeRelationsStore(dir,source);
  a.apply({expectedRevision:0,changes:[order,expense(1)]});
  const second=a.apply({expectedRevision:1,changes:[expense(2)]});
  const page=a.changes({afterRevision:0,throughRevision:2,limit:1,includeChanges:true});
  assert.equal(page.revision,2);assert.equal(page.headHash,second.headHash);assert.equal(page.remaining,1);
  b.apply({expectedRevision:2,changes:[expense(3)]});
  const next=a.changes({afterRevision:page.nextAfterRevision,throughRevision:2,limit:5,includeChanges:true});
  assert.equal(next.revision,2);assert.equal(next.headHash,second.headHash);
  assert.equal(next.transactions.length,1);assert.equal(next.transactions[0].changes[0].row.amount,"2");
  assert.equal(next.remaining,0);assert.equal(next.replayed,1);
  const emptyPage=a.changes({afterRevision:0,throughRevision:0,limit:5});
  assert.equal(emptyPage.revision,0);assert.equal(emptyPage.transactions.length,0);
  assert.throws(()=>a.changes({afterRevision:2,throughRevision:1}),/cursor/);
  assert.throws(()=>a.changes({afterRevision:0,throughRevision:4}),/ahead/);
  assert.throws(()=>a.query({relation:"customer_profit",key:{customer:"A"},expectedRevision:2}),/revision conflict/);
  assert.equal(a.changes({afterRevision:2,limit:5,includeChanges:true}).transactions[0].changes[0].row.amount,"3");
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,source);
  assert.equal(reopened.changes({afterRevision:1,throughRevision:2}).headHash,second.headHash);
});


test("one native relation lineage evolves executable rules and additive schemas without copying durable rows",t=>{
  const dir=setup(t),lineage="fixture/relation-evolution";
  const v1=`relation jobs(id:text,n:int) key(id);
action bump(id:text)
  read item from jobs(id=arg.id);
  require present.item else "missing";
  set item(n=item.n+1);
  return (n=item.n+1);
end;`;
  const v2=v1.replaceAll("item.n+1","item.n+2");
  const v3=v2.replace("id:text,n:int)","id:text,n:int,note:text)")+
    '\nrelation receipts(id:text,job:text) key(id); reference receipts(job) to jobs(id);';
  const a=openNativeRelationsStore(dir,v1,{lineage,initial:{jobs:[{id:"a",n:0},{id:"b",n:4}]}});
  const peer=openNativeRelationsStore(dir,v1,{lineage});
  const request={operation:"bump",arguments:{id:"a"},limit:0};
  assert.equal(a.apply(request).result.n,"1");
  const genesis=a.describe().storage.genesis;
  const u1=a.upgrade(v2,{expectedRevision:1});
  assert.equal(u1.revision,2);
  assert.throws(()=>peer.apply(request),/executable model changed/);
  assert.throws(()=>openNativeRelationsStore(dir,v1,{lineage}),/executable model changed/);
  const b=openNativeRelationsStore(dir,v2,{lineage});
  assert.equal(b.describe().storage.genesis,genesis);
  assert.equal(b.apply(request).result.n,"3");
  assert.throws(()=>b.upgrade(v3,{expectedRevision:2,defaults:{jobs:{note:"new"}}}),/revision conflict/);
  assert.throws(()=>b.upgrade(v3,{expectedRevision:3}),/Missing relation evolution default/);
  assert.throws(()=>b.upgrade(v3,{expectedRevision:3,defaults:{jobs:{note:1}}}),/invalid text argument/);
  const invalid=v3+'\nderive negative from jobs where row.n>0 select n:int=row.n; assert empty negative;';
  assert.throws(()=>b.upgrade(invalid,{expectedRevision:3,defaults:{jobs:{note:"new"}}}),/constraint|assert|empty/);
  assert.equal(b.describe().revision,3);
  const u2=b.upgrade(v3,{expectedRevision:3,defaults:{jobs:{note:"new"}}});
  assert.equal(u2.revision,4);
  const c=openNativeRelationsStore(dir,v3,{lineage});
  assert.equal(c.describe().revision,4);
  assert.equal(c.query({relation:"jobs",key:{id:"a"}}).row.note,"new");
  assert.equal(c.query({relation:"jobs",key:{id:"b"}}).row.n,"4");
  assert.equal(c.query({relation:"receipts"}).total,0);
  assert.equal(c.apply(request).result.n,"5");
  const history=c.changes({afterRevision:0,includeChanges:true,limit:20});
  assert.equal(history.transactions.length,5);
  assert.equal(history.transactions[1].totalChanges,0);
  assert.deepEqual(history.transactions[1].modelTransition,{previous:u1.previousModelHash,next:u1.modelHash});
  assert.deepEqual(history.transactions[3].modelTransition,{previous:u2.previousModelHash,next:u2.modelHash});
  const entry=JSON.parse(readFileSync(path.join(dir,"commits",revFile(4)),"utf8"));
  assert.equal(entry.payload.changes,undefined);
  assert.deepEqual(entry.payload.modelUpgrade.defaults,{jobs:{note:"new"}});
  c.checkpoint();
  const reopened=openNativeRelationsStore(dir,v3,{lineage});
  assert.equal(reopened.describe().storage.genesis,genesis);
  assert.equal(reopened.query({relation:"jobs",key:{id:"a"}}).row.n,"5");
  assert.equal(reopened.changes({afterRevision:0,limit:20}).transactions.length,5);
  assert.equal(reopened.upgrade(v3,{expectedRevision:5}).changed,false);
  assert.throws(()=>openNativeRelationsStore(dir,v3,{lineage:"different"}),/identity/);
});
