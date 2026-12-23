import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,readdirSync,existsSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createInterface} from "node:readline";
import {openNativeStateTree} from "../src/native-state-tree.mjs";
import {acquireNativeStateIntent} from "../src/native-state-intent.mjs";

const model="state keys:ints; state rows:seq(record(id:int,values:ints)); state other:ints; "+
  "op replace(k:ints,r:seq(record(id:int,values:ints)),o:ints) set keys=arg.k set rows=arg.r set other=arg.o;";
const open=directory=>openNativeStateTree(directory,model,{cacheNodes:0,cacheBytes:0});
const fixture=t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-reader-roots-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));return directory;
};
const values=(n,count=4096)=>Array.from({length:count},(_,i)=>String(n*100000+i));
function input(n){
  const other=values(n+100);
  other[other.length-1]=String(-n-1);
  return {keys:values(n),rows:[{id:"0",values:values(n+200,2048)},
    {id:"1",values:values(n+300,2048)}],other};
}
function replace(store,n){
  const {keys,rows,other}=input(n);
  return store.apply({expectedRevision:store.typedSnapshot().revision,operation:"replace",arguments:{k:keys,r:rows,o:other}});
}
const code=`
  import assert from "node:assert/strict";
  import path from "node:path";
  import {readFileSync,readdirSync} from "node:fs";
  import {createInterface} from "node:readline";
  import {setImmediate as nextTurn} from "node:timers/promises";
  import {openNativeStateTree} from "./src/native-state-tree.mjs";
  import {nativeSequenceAt,nativeSequenceSplice} from "./src/native-persistent-sequence.mjs";
  import {nativeCollectionAt} from "./src/native-values.mjs";
  const [directory,model]=process.argv.slice(1),store=openNativeStateTree(directory,model,{cacheNodes:0,cacheBytes:0});
  function capture(){
    const snapshot=store.typedSnapshot();
    return {revision:snapshot.revision,derived:nativeSequenceSplice(snapshot.state.keys,0,512,[]),
      nested:nativeCollectionAt(snapshot.state.rows,1).values,locator:store.keyLocator(snapshot.state.other)};
  }
  const holds=capture(),intents=path.join(directory,"state-intents");
  assert.equal(typeof holds.locator,"function");
  const marker=readdirSync(intents).find(name=>name.startsWith("reader-")&&name.includes("-"+process.pid+"-"));
  function pin(){return JSON.parse(readFileSync(path.join(intents,marker),"utf8"));}
  function readHeld(){
    return {derived:holds.derived?String(nativeSequenceAt(holds.derived,3072)):null,
      nested:holds.nested?String(nativeSequenceAt(holds.nested,1535)):null,
      locator:holds.locator?holds.locator("-2"):null};
  }
  async function settle({present=[],absent=[]}){
    for(let i=0;i<100;i++){
      await nextTurn();global.gc();await nextTurn();
      const roots=new Set(pin().roots.map(r=>r.hash));
      if(present.every(h=>roots.has(h))&&absent.every(h=>!roots.has(h)))return pin();
    }
    throw Error("Live roots did not converge: "+JSON.stringify(pin()));
  }
  console.log(JSON.stringify({ready:true,revision:holds.revision}));
  try{
    for await(const line of createInterface({input:process.stdin})){
      try{
        const command=JSON.parse(line);
        if(command.action==="refresh")store.typedSnapshot();
        if(command.action==="release")for(const key of command.keys)holds[key]=undefined;
        if(command.action==="close"){console.log(JSON.stringify({closed:true}));break;}
        const current=command.settle?await settle(command.settle):pin();
        console.log(JSON.stringify({pin:current,...readHeld(),metrics:store.storageMetrics()}));
      }catch(error){console.log(JSON.stringify({error:String(error.stack??error)}));}
    }
  }finally{store.close();}
`;

test("live derived sequences, nested values and locators retain only their immutable roots after journal retirement",{timeout:30000},async t=>{
  const directory=fixture(t),writer=open(directory);
  let child,exited,lines,late;
  try{
    writer.initialize(input(0));replace(writer,1);
    const commit=JSON.parse(readFileSync(path.join(directory,"commits","0000000000000001.json"),"utf8"));
    const fields=commit.payload.snapshot.fields,blocks=path.join(directory,"state-blocks");
    const keyHash=fields.keys.sequence.hash,rowsHash=fields.rows.sequence.hash,otherHash=fields.other.sequence.hash;
    const rows=JSON.parse(readFileSync(path.join(blocks,rowsHash+".json"),"utf8"));
    const nestedHash=rows.values[1].fields.values.sequence.hash,unusedHash=rows.values[0].fields.values.sequence.hash;
    const has=hash=>existsSync(path.join(blocks,hash+".json"));
    child=spawn(process.execPath,["--expose-gc","--input-type=module","-e",code,directory,model],{stdio:["pipe","pipe","pipe"]});
    exited=once(child,"exit");
    let stderr="";child.stderr.on("data",b=>{stderr+=b;});
    lines=createInterface({input:child.stdout});
    const iterator=lines[Symbol.asyncIterator]();
    async function response(){
      const line=await iterator.next();
      assert.ok(!line.done,stderr);
      const message=JSON.parse(line.value);
      assert.ok(!message.error,message.error);return message;
    }
    async function send(command){
      child.stdin.write(JSON.stringify(command)+"\n");return response();
    }
    assert.deepEqual(await response(),{ready:true,revision:1});
    for(let n=2;n<=10;n++)replace(writer,n);
    const before=writer.maintain();
    writer.close();
    late=open(directory);
    const held=await send({action:"refresh",settle:{present:[keyHash,nestedHash,otherHash],absent:[rowsHash,unusedHash]}});
    assert.equal(held.pin.revision,10);
    assert.equal(held.derived,"103584");assert.equal(held.nested,"30101535");
    assert.equal(held.locator,4095);
    const report=late.prune(10);
    assert.equal(report.retainedFrom,10);assert.equal(report.historyRecords,1);
    assert.ok(report.readerOnlyBlocks>0);
    assert.ok(!has(rowsHash)&&!has(unusedHash));
    assert.ok(has(keyHash)&&has(nestedHash)&&has(otherHash));
    const old=await send({action:"read"});
    assert.equal(old.derived,held.derived);assert.equal(old.nested,held.nested);assert.equal(old.locator,held.locator);
    await send({action:"release",keys:["derived"],settle:{present:[nestedHash,otherHash],absent:[keyHash]}});
    const partial=late.maintain();
    assert.ok(!has(keyHash));assert.ok(has(nestedHash)&&has(otherHash));
    assert.ok(partial.readerOnlyBlocks<report.readerOnlyBlocks);
    await send({action:"release",keys:["nested","locator"],settle:{absent:[nestedHash,otherHash]}});
    const after=late.maintain();
    assert.equal(after.readerOnlyBlocks,0);assert.ok(!has(nestedHash)&&!has(otherHash));
    assert.equal((await send({action:"read"})).pin.revision,10);
    assert.equal(late.audit().status,"verified");
    t.diagnostic(JSON.stringify({retiredHistory:report.retiredRevisions,readerOnlyBlocks:report.readerOnlyBlocks,
      afterRelease:after.readerOnlyBlocks,allocatedBefore:before.after.allocatedBytes,allocatedWithLiveValues:report.after.allocatedBytes,
      allocatedAfterRelease:after.after.allocatedBytes}));
    assert.deepEqual(await send({action:"close"}),{closed:true});
    child.stdin.end();await exited;
  }finally{
    if(child&&child.exitCode===null&&child.signalCode===null){child.kill("SIGKILL");await exited;}
    lines?.close();late?.close();writer.close();
  }
});

test("malformed established reader ownership defers both physical reclamation and history retirement",t=>{
  const directory=fixture(t),store=open(directory);
  let reader;
  try{
    store.initialize(input(0));replace(store,1);
    const intents=path.join(directory,"state-intents");
    reader=acquireNativeStateIntent(intents,"reader");reader.pin(0);
    const marker=readdirSync(intents).filter(n=>n.startsWith("reader-")).find(n=>readFileSync(path.join(intents,n),"utf8")==="0\n");
    assert.ok(marker);
    writeFileSync(path.join(intents,marker),"{");
    const maintenance=store.maintain(),prune=store.prune(1);
    assert.equal(maintenance.status,"busy");assert.equal(maintenance.invalidReaders,1);
    assert.equal(prune.status,"busy");assert.equal(prune.invalidReaders,1);
    assert.equal(store.typedSnapshot().revision,1);
    reader.release();reader=undefined;
    assert.equal(store.prune(1).retainedFrom,1);
  }finally{reader?.release();store.close();}
});

test("reader pin publication coalesces synchronous revisions and maintenance observes the complete batch",async t=>{
  const directory=fixture(t),store=openNativeStateTree(directory,"state n:int; op set_n(v:int) set n=arg.v;");
  let pruner,opening;
  try{
    store.initialize({n:"0"});
    assert.equal(store.storageMetrics().readerUpdates,1);
    for(let i=1;i<=8;i++)store.apply({expectedRevision:i-1,operation:"set_n",arguments:{v:i}});
    assert.equal(store.storageMetrics().readerUpdates,1);
    assert.equal(store.storageMetrics().readerRevision,0);
    await Promise.resolve();
    assert.equal(store.storageMetrics().readerUpdates,2);
    assert.equal(store.storageMetrics().readerRevision,8);
    assert.equal(store.storageMetrics().readerParked,true);
    for(let i=9;i<=16;i++)store.apply({expectedRevision:i-1,operation:"set_n",arguments:{v:i}});
    assert.equal(store.storageMetrics().readerUpdates,3);
    assert.equal(store.storageMetrics().readerResumes,1);
    assert.equal(store.prune(16).retainedFrom,16);
    assert.equal(store.storageMetrics().readerUpdates,4);
    assert.equal(store.storageMetrics().readerRevision,16);
    pruner=acquireNativeStateIntent(path.join(directory,"state-intents"),"pruner");
    assert.equal(pruner.status,"acquired");
    opening=openNativeStateTree(directory,"state n:int; op set_n(v:int) set n=arg.v;");
    assert.equal(opening.maintain().status,"busy");
    pruner.release();pruner=undefined;
    assert.equal(opening.typedSnapshot().revision,16);
  }finally{pruner?.release();opening?.close();store.close();}
});
