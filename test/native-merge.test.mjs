import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession,applyNativeEdits,nativeNode} from "../src/native-edit-session.mjs";
import {mergeNativePrograms} from "../src/native-edit-session.mjs";

const expression=(program,fn,path,value)=>{const target={function:fn,section:"body",path};
  return {kind:"replace-expression",target,expectedNode:nativeNode(program,target).nodeHash,expression:{op:"literal",value}};};
const source="fn a(x:int) -> int ensures result >= 0 = 1;\nfn b(x:int) -> int ensures result >= 0 = 1;\nfn total(x:int) -> int ensures result >= 0 = a(x) + b(x) - 1;\nfn pair(x:int) -> int ensures result >= 0 = 1 + 2;";
const base=compileNative(source);
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
function fixture(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-merge-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"project.sqlite"),store=openNativeStore(file);
  try{store.initialize(base);}finally{store.close();}
  return file;
}
test("three-way semantic merge combines disjoint expressions, deduplicates identical edits and reports overlap",()=>{
  const l=applyNativeEdits(base,[expression(base,"pair",[0],3)]);
  const r=applyNativeEdits(base,[expression(base,"pair",[1],4)]);
  const merged=mergeNativePrograms(base,l,r);
  assert.equal(merged.status,"merged");
  assert.deepEqual(merged.program,applyNativeEdits(l,[expression(l,"pair",[1],4)]));
  assert.deepEqual(mergeNativePrograms(base,r,l).program,merged.program);
  assert.deepEqual(mergeNativePrograms(base,l,l).program,l);
  const conflict=mergeNativePrograms(base,l,applyNativeEdits(base,[expression(base,"pair",[0],9)]));
  assert.equal(conflict.status,"conflict");
  assert.deepEqual(conflict.conflicts[0].target,{function:"pair",section:"body",path:[0]});
  const target={function:"pair",section:"body",path:[]};
  const old=nativeNode(base,target);
  const ancestor=applyNativeEdits(base,[{kind:"replace-expression",target,expectedNode:old.nodeHash,
    expression:{op:"mul",args:old.node.args}}]);
  const overlapping=mergeNativePrograms(base,l,ancestor);
  assert.equal(overlapping.status,"conflict");
  assert.deepEqual(overlapping.conflicts[0].target.path,[]);
});
test("independent individually proven edits can jointly violate a dependent function; no merged revision is published",async t=>{
  const file=fixture(t),a=await createNativeEditSession({store:openNativeStore(file)});
  let b;
  try{
    b=await createNativeEditSession({store:openNativeStore(file)});
    const ap=await a.preview({expectedRevision:0,operations:[expression(base,"a",[],0)]});
    const bp=await b.preview({expectedRevision:0,operations:[expression(base,"b",[],0)]});
    assert.equal(ap.status,"proven");assert.equal(bp.status,"proven");
    await a.accept({expectedRevision:0,id:ap.id});
    const merged=await b.merge({expectedRevision:0,id:bp.id});
    assert.equal(merged.status,"unproven");assert.equal(merged.proofStatus,"failed");
    assert.equal(merged.issues[0].name,"total");
    assert.equal(merged.issues[0].counterexample.result,"-1");
    assert.equal((await b.status()).revision,0);
    const store=openNativeStore(file);
    try{assert.equal(store.head().revision,1);assert.equal(store.stats().revisions,2);}finally{store.close();}
  }finally{await b?.close();await a.close();}
});
test("standard MCP merges disjoint edits from separate processes and preserves conflicting previews",async t=>{
  const file=fixture(t),a=await createNativeEditSession({store:openNativeStore(file)});
  const client=new Client({name:"native-merge-independent-client",version:"1.0.0"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",file]}));
    const left=await a.preview({expectedRevision:0,operations:[expression(base,"pair",[0],3)]});
    const right=await call("gs_native_preview",{expectedRevision:0,operations:[expression(base,"pair",[1],4)]});
    await a.accept({expectedRevision:0,id:left.id});
    const result=await call("gs_native_merge",{expectedRevision:0,id:right.id});
    assert.equal(result.status,"merged");assert.equal(result.revision,2);assert.equal(result.proofStatus,"proven");
    assert.equal((await call("gs_native_run",{expectedRevision:2,function:"pair",arguments:{x:0}})).value,"7");
    const latest=await a.refresh();
    assert.equal(latest.revision,2);
    const program=(await a.export({expectedRevision:2})).program;
    const c=await a.preview({expectedRevision:2,operations:[expression(program,"pair",[0],5)]});
    const d=await call("gs_native_preview",{expectedRevision:2,operations:[expression(program,"pair",[0],6)]});
    await a.accept({expectedRevision:2,id:c.id});
    const conflict=await call("gs_native_merge",{expectedRevision:2,id:d.id});
    assert.equal(conflict.status,"conflict");
    assert.deepEqual(conflict.conflicts[0].target.path,[0]);
    assert.equal((await call("gs_native_status")).pending.length,1);
    const store=openNativeStore(file);
    try{assert.equal(store.head().revision,3);assert.equal(store.stats().revisions,4);}finally{store.close();}
  }finally{await client.close();await a.close();}
});
