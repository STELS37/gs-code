import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {openNativeStateStore,migrateNativeStateStore} from "../src/native-state-store.mjs";
import {compileVerifiedNativeState,prepareNativeStateRequest,establishNativeState} from "../src/native-state.mjs";
import {createNativeApplication} from "../src/native-application.mjs";

const file=fileURLToPath(new URL("../examples/native-ledger-state.gs",import.meta.url));
const model=readFileSync(file,"utf8");
const initial={balance:"100",savings:"25",frozen:false};
const step=amount=>({operation:"transfer",arguments:{amount}});
const fixture=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-state-journal-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
test("native state journal preserves atomicity and inherits established state evidence",async t=>{
  const dir=fixture(t),execution=await compileVerifiedNativeState(model,{solver:"native"});
  const a=openNativeStateStore(dir,execution),b=openNativeStateStore(dir,execution);
  try{
    const before=a.initialize(initial);
    assert.deepEqual(b.snapshot(),before);
    const req={expectedRevision:0,steps:[step(10),step(20)]};
    const p=a.preview(req);
    assert.equal(p.execution.invariantsEvaluated,0);
    assert.equal(p.execution.postconditionsEvaluated,0);
    assert.deepEqual(a.snapshot(),before);
    const r=a.apply(req);
    assert.equal(r.state.balance,"70");assert.equal(r.revision,1);
    assert.deepEqual(b.snapshot().state,r.state);
    assert.throws(()=>b.apply(req),/Stale native runtime revision/);
    const no=b.apply({expectedRevision:1,...step(0)});
    assert.equal(no.revision,2);assert.equal(no.writtenFields,0);
    const current=a.snapshot();
    assert.equal(a.apply({expectedRevision:2,steps:[step(1),step(100)]}).status,"rejected");
    assert.deepEqual(a.snapshot(),current);
    a.checkpoint();
    const c=openNativeStateStore(dir,execution);
    try{
      assert.deepEqual(c.snapshot(),current);
      const applied=c.apply({expectedRevision:2,steps:[step(1),step(2)]});
      assert.equal(applied.execution.invariantsEvaluated,0);
      assert.equal(applied.state.balance,"67");
    }finally{c.close();}
    // An arbitrary frozen state does not inherit compiler-owned evidence.
    assert.equal(prepareNativeStateRequest(execution,Object.freeze({...initial,balance:"-1"}),{...step(0)},{retainState:true}).reason,"initial-invariant");
    assert.throws(()=>establishNativeState(execution,{...initial,balance:"-1"}),/violates invariants/);
    const entry=JSON.parse(readFileSync(path.join(dir,"commits","0000000000000003.json"),"utf8"));
    assert.equal(entry.payload.changed.length,2);assert.equal(entry.payload.expectedRevision,2);
    entry.payload.changed[0].after="999";
    writeFileSync(path.join(dir,"commits","0000000000000003.json"),JSON.stringify(entry));
    assert.throws(()=>openNativeStateStore(dir,execution).snapshot(),/checksum mismatch/);
  }finally{a.close();b.close();}
});
test("legacy snapshot migration retains its exact revision and can resume native transactions",t=>{
  const dir=fixture(t),legacy=path.join(dir,"legacy.sqlite"),target=path.join(dir,"native");
  const old=openNativeStateStore(legacy,model);
  try{
    old.initialize(initial);
    old.apply({expectedRevision:0,...step(10)});
    old.apply({expectedRevision:1,...step(20)});
    const expected=old.snapshot(),result=migrateNativeStateStore(legacy,target,model);
    assert.equal(result.revision,2);assert.equal(result.stateHash,expected.stateHash);
    assert.equal(migrateNativeStateStore(legacy,target,model).revision,2);
    const n=openNativeStateStore(target,model);
    try{
      assert.deepEqual(n.snapshot(),expected);
      assert.equal(n.apply({expectedRevision:2,...step(1)}).revision,3);
      n.checkpoint();
      const reopened=openNativeStateStore(target,model);
      try{assert.equal(reopened.snapshot().revision,3);assert.equal(reopened.snapshot().state.balance,"69");}finally{reopened.close();}
      assert.throws(()=>migrateNativeStateStore(legacy,target,model),/Destination state differs/);
      assert.deepEqual(old.snapshot(),expected);
    }finally{n.close();}
  }finally{old.close();}
});
test("application and standard MCP share the native state journal across processes",async t=>{
  const dir=fixture(t),app=await createNativeApplication({model,storePath:dir,initialState:initial,solver:"native"});
  const client=new Client({name:"native-state-journal-test",version:"1.0.0"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-state",file,"--state-store",dir]}));
    const state=app.snapshot();
    await call("gs_state_apply",{expectedRevision:state.revision,...step(13)});
    const current=app.snapshot();
    assert.equal(current.state.balance,"87");
    const result=app.invoke("apply",{contractHash:app.contract.contractHash,expectedRevision:current.revision,expectedStateHash:current.stateHash,...step(7)});
    assert.equal(result.status,"applied");
    assert.equal((await call("gs_state_snapshot")).state.balance,"80");
    assert.equal((await call("gs_state_checkpoint")).revision,2);
  }finally{await client.close();app.close();}
});
