import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession,applyNativeEdits,nativeNode} from "../src/native-edit-session.mjs";

const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-program-journal-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const base=compileNative("fn a(x:int) -> int ensures result >= 0 = x*x+1; fn b(x:int) -> int ensures result >= 0 = 1+2; fn c(x:int) -> int ensures result >= 0 = b(x);");
const operation=(p,name,nodePath,value)=>{
  const target={function:name,section:"body",path:nodePath};
  return {kind:"replace-expression",target,expectedNode:nativeNode(p,target).nodeHash,expression:{op:"literal",value}};
};
const next=applyNativeEdits(base,[operation(base,"b",[1],4)]);
const revisionFile=(directory,revision)=>path.join(directory,"commits",String(revision).padStart(16,"0")+".json");

test("native revision packs deduplicate the same canonical graph as the legacy store",t=>{
  const d=fixture(t),native=path.join(d,"native"),a=openNativeStore(native),b=openNativeStore(native),legacy=openNativeStore(path.join(d,"legacy.sqlite"));
  try{
    assert.equal(a.head(),null);
    const first=a.initialize(base);
    assert.equal(legacy.initialize(base).root,first.root);
    assert.throws(()=>b.initialize(base),/already initialized/);
    const previous=b.head();
    const edit=a.commit(0,next),oldEdit=legacy.commit(0,next);
    assert.equal(edit.root,oldEdit.root);assert.equal(edit.inserted,oldEdit.inserted);
    assert.equal(edit.serializedFunctions,1);
    assert.equal(JSON.parse(readFileSync(revisionFile(native,1),"utf8")).payload.objects.length,edit.inserted);
    const observed=b.head();
    assert.deepEqual(observed.program,next);
    assert.equal(previous.program.functions[0],observed.program.functions[0]);
    assert.equal(previous.program.functions[2],observed.program.functions[2]);
    assert.throws(()=>b.commit(0,base),e=>e.code==="GS_NATIVE_STALE_REVISION");
    const restored=b.commit(1,base);
    assert.equal(restored.root,first.root);assert.equal(restored.inserted,0);
    assert.equal(JSON.parse(readFileSync(revisionFile(native,2),"utf8")).payload.objects.length,0);
    assert.deepEqual(a.checkout(1).program,next);
    assert.deepEqual(a.head().program,base);
    const c=openNativeStore(native);
    try{assert.deepEqual(c.head().program,base);assert.deepEqual(c.stats(),a.stats());}
    finally{c.close();}
  }finally{a.close();b.close();legacy.close();}
});

test("legacy history migration is non-destructive, resumable, and preserves roots",t=>{
  const d=fixture(t),source=path.join(d,"legacy.sqlite"),destination=path.join(d,"native");
  const old=openNativeStore(source),target=openNativeStore(destination);
  try{
    old.initialize(base);old.commit(0,next);old.commit(1,base);
    target.initialize(base);target.close();
    const result=migrateNativeStore(source,destination);
    assert.equal(result.reusedRevisions,1);assert.equal(result.migratedRevisions,2);
    assert.equal(migrateNativeStore(source,destination).migratedRevisions,0);
    const migrated=openNativeStore(destination);
    try{
      for(let i=0;i<3;i++)assert.deepEqual(migrated.checkout(i),old.checkout(i));
      assert.deepEqual(migrated.stats(),old.stats());
    }finally{migrated.close();}
    assert.equal(old.stats().headRevision,2);
    const incompatible=path.join(d,"other"),bad=openNativeStore(incompatible);
    bad.initialize(next);bad.close();
    assert.throws(()=>migrateNativeStore(source,incompatible),/history differs/);
  }finally{old.close();target.close();}
});

test("native program pack checksum corruption is detected on reopening",t=>{
  const d=fixture(t),store=openNativeStore(d);
  store.initialize(base);store.commit(0,next);store.close();
  const file=revisionFile(d,1),entry=JSON.parse(readFileSync(file,"utf8"));
  entry.payload.root="a".repeat(64);
  writeFileSync(file,JSON.stringify(entry));
  assert.throws(()=>openNativeStore(d),/checksum mismatch/);
});

test("MCP agents use the native journal for concurrent semantic merges and history",async t=>{
  const d=fixture(t),store=openNativeStore(d);store.initialize(base);
  const local=await createNativeEditSession({store});
  const client=new Client({name:"native-journal-agent",version:"1.0.0"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",d]}));
    const left=await local.preview({expectedRevision:0,operations:[operation(base,"b",[0],3)]});
    const right=await call("gs_native_preview",{expectedRevision:0,operations:[operation(base,"b",[1],4)]});
    await local.accept({expectedRevision:0,id:left.id});
    const merged=await call("gs_native_merge",{expectedRevision:0,id:right.id});
    assert.equal(merged.status,"merged");assert.equal(merged.revision,2);
    assert.equal((await call("gs_native_run",{expectedRevision:2,function:"c",arguments:{x:0}})).value,"7");
    assert.deepEqual((await call("gs_native_history",{expectedRevision:2,revision:0})).program,base);
    assert.equal((await local.refresh()).revision,2);
    assert.equal(readdirSync(path.join(d,"commits")).filter(n=>n.endsWith(".json")).length,3);
  }finally{await client.close();await local.close();}
});
