import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,compileNativeDelta,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const source=readFileSync(new URL("../examples/native-wallet.gs",import.meta.url),"utf8");
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const target={function:"debit",section:"body",path:[]};
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-store-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return path.join(dir,"program.sqlite");
};

test("empty GS programs have canonical authenticated roots and preserve genesis across both storage adapters",t=>{
  const base=path.dirname(fixture(t));
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const empty=compileNative("",{schema});
    assert.deepEqual(compileNative("// no declarations yet\\n",{schema}),empty);
    assert.throws(()=>compileNativeDelta(empty,""),/empty native delta/);
    const graph=exportNativeProgramGraph(empty);
    assert.equal(graph.objects.length,2);
    assert.deepEqual(importNativeProgramGraph(graph),empty);
    const missing={...graph,objects:graph.objects.filter(([,value])=>value.kind!=="function-index")};
    assert.throws(()=>importNativeProgramGraph(missing),/Missing native object/);
    const first=compileNativeDelta(empty,"fn f(x:int)->int ensures result==x+1;");
    for(const backend of ["native","sqlite"]){
      const location=path.join(base,schema.endsWith("v0")?"v0-"+backend:"v1-"+backend)+(backend==="sqlite"?".sqlite":"");
      const store=openNativeStore(location,{backend});
      try{
        assert.equal(store.initialize(empty).revision,0);
        assert.deepEqual(store.head().program,empty);
        assert.throws(()=>store.initialize(empty),/already initialized/);
        assert.equal(store.commit(0,first).revision,1);
        assert.deepEqual(store.checkout(0).program,empty);
      }finally{store.close();}
      const reopened=openNativeStore(location,{backend});
      try{
        assert.equal(reopened.head().revision,1);
        assert.deepEqual(reopened.checkout(0).program,empty);
        assert.equal(runNativeProgram(reopened.head().program,"f",{x:7}),8n);
      }finally{reopened.close();}
    }
  }
});

test("native store shares immutable expression objects and preserves exact historical programs",t=>{
  const file=fixture(t),a=openNativeStore(file),b=openNativeStore(file);
  try{
    const original=compileNative(source);
    const candidate=compileNative(source.replace("= balance - amount;","= balance + amount;"));
    const first=a.initialize(original);
    assert.equal(first.revision,0);
    assert.equal(first.reused,0);
    assert.throws(()=>b.initialize(original),/already initialized/);
    const second=a.commit(0,candidate);
    assert.equal(second.revision,1);
    assert.equal(second.inserted,4); // changed expression, function, index leaf, root
    assert.ok(second.reused>second.inserted);
    assert.equal(second.reusedFunctions,3);
    assert.equal(second.serializedFunctions,1);
    const counts=a.stats();
    assert.throws(()=>b.commit(0,original),/Stale native store revision/);
    assert.deepEqual(b.stats(),counts);
    assert.deepEqual(b.checkout(0).program,original);
    assert.deepEqual(b.head().program,candidate);
    const restored=b.commit(1,original);
    assert.equal(restored.inserted,0);
    assert.equal(restored.serializedFunctions,original.functions.length); // other connection published a revision
    assert.equal(restored.root,first.root);
    assert.equal(restored.revision,2);
    assert.deepEqual(a.head().program,original);
    assert.equal(a.stats().objects,counts.objects);
    assert.equal(runNativeProgram(a.head().program,"checkout",{balance:100,amount:30}),70n);
  }finally{a.close();b.close();}
  const reopened=openNativeStore(file);
  try{assert.equal(reopened.head().revision,2);assert.deepEqual(reopened.head().program,compileNative(source));}
  finally{reopened.close();}
});

test("native store verifies stored object fingerprints instead of trusting the database",t=>{
  const file=fixture(t),store=openNativeStore(file);
  const initial=store.initialize(compileNative(source));store.close();
  const db=new DatabaseSync(file);
  try{db.prepare("UPDATE gs_native_objects SET body=? WHERE hash=?").run("{}",initial.root);}
  finally{db.close();}
  const corrupt=openNativeStore(file);
  try{assert.throws(()=>corrupt.head(),/fingerprint mismatch/);}
  finally{corrupt.close();}
});

test("native session and standard MCP coordinate durable edits across processes",async t=>{
  const file=fixture(t),initial=openNativeStore(file);
  initial.initialize(compileNative(source));initial.close();
  const local=await createNativeEditSession({store:openNativeStore(file)});
  const client=new Client({name:"native-store-independent-client",version:"1.0.0"});
  const call=async(name,args={},error=false)=>{
    const r=await client.callTool({name,arguments:args});
    if(error){assert.equal(r.isError,true);return r.content;}
    assert.notEqual(r.isError,true,JSON.stringify(r));
    return r.structuredContent;
  };
  try{
    const old=await local.inspect({expectedRevision:0,target});
    const competing=await local.preview({expectedRevision:0,operations:[{
      kind:"replace-expression",target,expectedNode:old.nodeHash,expression:{op:"add",args:old.node.args}
    }]});
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",file]}));
    const names=(await client.listTools()).tools.map(t=>t.name);
    assert.equal(new Set(names).size,names.length);
    for(const name of ["gs_native_status","gs_native_inspect","gs_native_preview","gs_native_accept","gs_native_merge","gs_native_refresh","gs_native_history"])
      assert.ok(names.includes(name),name);
    assert.ok(!names.includes("gs_native_goal_update"));
    const node=await call("gs_native_inspect",{expectedRevision:0,target});
    // An equivalent representation changes storage but not the declared behavior.
    const preview=await call("gs_native_preview",{expectedRevision:0,operations:[{
      kind:"replace-expression",target,expectedNode:node.nodeHash,
      expression:{op:"add",args:[node.node,{op:"literal",value:0}]}
    }]});
    assert.equal(preview.status,"proven");
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:preview.id});
    assert.equal(accepted.revision,1);
    assert.ok(accepted.storage.inserted>0);
    assert.equal(accepted.persistent,true);
    await assert.rejects(local.accept({expectedRevision:0,id:competing.id}),/Stale native store revision/);
    assert.equal((await local.status()).revision,0);
    assert.equal((await local.refresh()).revision,1);
    assert.equal((await local.status()).pending.length,0);
    const historical=await call("gs_native_history",{expectedRevision:1,revision:0});
    assert.deepEqual(historical.program,compileNative(source));
    assert.equal((await local.run({expectedRevision:1,function:"checkout",arguments:{balance:100,amount:30}})).value,"70");
  }finally{await client.close();await local.close();}
  const reopened=openNativeStore(file);
  try{
    assert.equal(reopened.head().revision,1);
    assert.equal(reopened.stats().revisions,2);
    assert.equal(runNativeProgram(reopened.head().program,"checkout",{balance:100,amount:30}),70n);
  }finally{reopened.close();}
});
