import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,validateNativeProgram,nativeValidationStats,nativeProgramGraphStats,runNativeProgram,NativePreconditionError,upgradeNativeProgram} from "../src/native-language.mjs";
import {nativeNode,applyNativeEdits,nativeEditDelta,createNativeEditSession} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate,createNativeCertificate,verifyNativeCertificate} from "../src/native-proof.mjs";
import {encodeProgramObjects,decodeProgramObjects,exportNativeProgramGraph,nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {nativeConditionalProgram} from "../src/native-condition-opt.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

test("native validation reuses only immutable compiler-owned functions and subtrees",()=>{
  const source="fn f(x:int) -> int requires x >= 0 ensures result >= 0 = (x + 1) + (x + 2);\nfn g(y:int) -> int ensures result == y = y;";
  const initial=compileNative(source);
  const target={function:"f",section:"body",path:[1,1]},node=nativeNode(initial,target);
  const op={kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:3}};
  const result=applyNativeEdits(initial,[op]);
  const stats=nativeValidationStats(result);
  assert.equal(stats.functionsValidated,1);
  assert.equal(stats.functionsReused,1);
  assert.equal(stats.expressionsValidated,3);
  assert.equal(stats.expressionSubtreesReused,4);
  assert.equal(result.functions[1],initial.functions[1]);
  assert.equal(result.functions[0].body.args[0],initial.functions[0].body.args[0]);
  assert.equal(result.functions[0].requires[0],initial.functions[0].requires[0]);
  assert.ok(Object.isFrozen(result.functions[0].body.args));
  assert.throws(()=>{result.functions[0].body.args[0].type="bool";},TypeError);
  assert.deepEqual(result,applyNativeEdits(structuredClone(initial),[op]));
  const {semanticHash,...body}=result;
  assert.equal(semanticHash,hashObject(body));
  const untrusted=structuredClone(result);
  untrusted.functions[0].body.args[0].type="bool";
  Object.freeze(untrusted.functions[0]);
  assert.throws(()=>validateNativeProgram(untrusted),/type annotation/);
});
test("native validation invalidates retained nodes when bindings or call signatures change",()=>{
  const initial=compileNative("fn f(x:int) -> int = x; fn g(x:int) -> int = f(x);");
  const incompatible=compileNative("fn f(x:bool) -> int = x ? 1 : 0;");
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[incompatible.functions[0],initial.functions[1]]}),/argument types/);
  const changed={...initial.functions[1],parameters:[{name:"x",type:"bool"}]};
  delete changed.semanticHash;
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[initial.functions[0],changed]}),/type annotation|argument types/);
  const removed={schema:initial.schema,functions:[initial.functions[1]]};
  assert.throws(()=>validateNativeProgram(removed),/unknown function/);
  const cyclic={...initial.functions[0],body:{op:"call",callee:"g",args:[{op:"var",name:"x"}]}};
  delete cyclic.semanticHash;
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[cyclic,initial.functions[1]]}),/recursive/);
});
test("cached subtree depth remains checked at its new location",()=>{
  const initial=compileNative("fn f(x:int) -> int = "+"x + ".repeat(70)+"x"+";");
  const original=initial.functions[0];
  let body=original.body;
  for(let i=0;i<60;i++)body={op:"add",args:[body,{op:"literal",value:"1"}]};
  const f={...original,body};delete f.semanticHash;
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[f]}),/nesting exceeds/);
});

test("typed source nodes are physically shared across functions, projects and revisions without merging edit paths",()=>{
  const first=compileNative("fn f(x:int) -> int = (x+1)*(x+1); fn g(x:int) -> int = (x+1)*(x+1);");
  const second=compileNative("fn h(x:int,y:bool) -> int = y ? (x+1)*(x+1) : 0;");
  const [f,g]=first.functions;
  assert.equal(f.body,g.body);
  assert.equal(f.body.args[0],f.body.args[1]);
  assert.equal(f.body,second.functions[0].body.args[1]);
  assert.ok(Object.isFrozen(f.body));
  assert.deepEqual(nativeProgramGraphStats(first),{
    source:{uniqueNodes:4,occurrences:14},computation:{uniqueNodes:4,occurrences:14}});
  const target={function:"f",section:"body",path:[0,1]},node=nativeNode(first,target);
  const revised=applyNativeEdits(first,[{kind:"replace-expression",target,expectedNode:node.nodeHash,
    expression:{op:"literal",value:2}}]);
  assert.equal(revised.functions[0].body.args[1],f.body.args[1]);
  assert.equal(revised.functions[1],g);
  assert.equal(runNativeProgram(revised,"f",{x:3}),20n);
  assert.equal(runNativeProgram(revised,"g",{x:3}),16n);
  assert.equal(runNativeProgram(first,"f",{x:3}),16n);
  const {semanticHash,...fields}=revised;
  assert.equal(semanticHash,hashObject(fields));
  // Compiler provenance cannot authorize an incompatible binding.
  const {semanticHash:ignored,...old}=f;
  assert.throws(()=>validateNativeProgram({schema:first.schema,functions:[{...old,parameters:[{name:"x",type:"bool"}]}]}),
    /type annotation|incompatible operands/);
});

test("resident computation graphs preserve lazy partial calls and keep scope and program values independent",async()=>{
  let repeated="checked(x)";
  for(let i=0;i<4;i++)repeated="("+repeated+"+"+repeated+")";
  const source="fn checked(x:int)->int requires x>=0=x+1; "+
    "fn f(x:int,b:bool)->int=b?(x>=0?checked(x):0):checked(x); "+
    "fn twice(x:int,b:bool)->int=b?checked(x)+checked(x):0; "+
    "fn different(x:int)->int=checked(x)+checked(x+1); "+
    "fn many(x:int,b:bool)->int=b?"+repeated+":0;";
  const p=compileNative(source);
  const q=compileNative(source.replace("requires x>=0=x+1;","requires x>=0=x+9;"));
  // The same shared symbolic call syntax resolves against the actual program,
  // never against a previous invocation's result or callee definition.
  for(const x of [0n,1n,12345678901234567890n]){
    assert.equal(runNativeProgram(p,"twice",{x,b:true}),2n*(x+1n));
    assert.equal(runNativeProgram(q,"twice",{x,b:true}),2n*(x+9n));
    assert.equal(runNativeProgram(p,"different",{x}),2n*x+3n);
    assert.equal(runNativeProgram(p,"many",{x,b:true}),16n*(x+1n));
    assert.equal(runNativeProgram(q,"many",{x,b:true}),16n*(x+9n));
  }
  for(const program of [p,q]){
    assert.equal(runNativeProgram(program,"f",{x:-1,b:true}),0n);
    assert.equal(runNativeProgram(program,"twice",{x:-1,b:false}),0n);
    assert.equal(runNativeProgram(program,"many",{x:-1,b:false}),0n);
    assert.throws(()=>runNativeProgram(program,"many",{x:-1,b:true}),e=>e instanceof NativePreconditionError&&e.callee==="checked");
    assert.throws(()=>runNativeProgram(program,"f",{x:-1,b:false}),e=>e instanceof NativePreconditionError&&e.callee==="checked");
    assert.throws(()=>runNativeProgram(program,"twice",{x:-1,b:true}),e=>e instanceof NativePreconditionError&&e.callee==="checked");
  }
  const residual=nativeConditionalProgram(p);
  const body=residual.program.functions[1].body;
  assert.equal(residual.isAdmitted(body.args[1].args[1]),true);
  assert.equal(residual.isAdmitted(body.args[2]),false);
  const js=await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source));
  assert.equal(js.nativeFunctions.f(-1n,true),0n);
  assert.throws(()=>js.nativeFunctions.f(-1n,false),e=>e.callee==="checked");
  const stats=nativeProgramGraphStats(p);
  assert.ok(stats.computation.uniqueNodes<stats.source.uniqueNodes);
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.verifyGoals(p,q,["different=before.result+16","twice=b?before.result+16:before.result"]);
    assert.equal(report.status,"proven");
    const selector={kind:"goal",goal:"different=before.result+16"};
    const cert=await v.relationCertificate(p,q,selector);
    assert.equal(cert.status,"available");
    assert.equal(verifyNativeRelationCertificate(p,q,selector,cert.certificate).status,"verified");
    const invalid=await v.verifyGoals(p,p,["different=before.result+16"]);
    assert.equal(invalid.status,"failed");
  }finally{await v.close();}
});

test("content-addressed persistence hashes each shared expression once and revalidates restored bindings",()=>{
  const source=Array.from({length:100},(_,i)=>"fn f"+i+"(x:int)->int=(x+1)*(x+1);").join("\n");
  const p=compileNative(source),objects=new Map();
  const {saved}=encodeProgramObjects(p,(key,value)=>{objects.set(key,value);return true;});
  assert.equal(saved.expressionObjectsHashed,4);
  assert.ok(saved.expressionReferenceHits>=100);
  const restored=decodeProgramObjects({root:saved.root,revision:0,parent:null,semanticHash:p.semanticHash},h=>objects.get(h)).program;
  assert.equal(restored.semanticHash,p.semanticHash);
  assert.equal(restored.functions[0].body,restored.functions[99].body);
  assert.equal(restored.functions[0].body,p.functions[0].body);
  assert.equal(runNativeProgram(restored,"f99",{x:99}),10000n);
  assert.ok(nativeValidationStats(restored).expressionSubtreesReused>=99);
  const copy=structuredClone(restored);
  assert.equal(copy.functions[0].body,copy.functions[99].body);
  copy.functions[0].body.args[0].args[1].type="bool";
  assert.throws(()=>validateNativeProgram(copy),/type annotation/);
});

const double=(depth,name="x")=>{
  let body={op:"var",type:"int",name};
  for(let i=0;i<depth;i++)body={op:"add",type:"int",args:[body,body]};
  return body;
};
const graphFunction=(name,body,ensures=[])=>({name,parameters:[{name:"x",type:"int"}],
  resultType:"int",requires:[],ensures,body});
const graphProgram=functions=>validateNativeProgram({schema:nativeGraphSchema,functions});
const varNode=name=>({op:"var",name}),lit=value=>({op:"literal",value:String(value)}),
  op=(op,...args)=>({op,args});
test("graph-native program and function identity equal their stored objects; legacy identities survive upgrade",()=>{
  const source="fn f(x:int)->int=x+1; fn g(x:int)->int=f(x);";
  const old=compileNative(source),p=compileNative(source,{schema:nativeGraphSchema});
  assert.deepEqual(upgradeNativeProgram(old),p);
  const {semanticHash,...fields}=old;assert.equal(semanticHash,hashObject(fields));
  const oldWire=exportNativeProgramGraph(old),wire=exportNativeProgramGraph(p);
  assert.notEqual(oldWire.root,old.semanticHash);
  assert.equal(wire.root,p.semanticHash);
  const objects=new Map(wire.objects);
  assert.ok(p.functions.every(fn=>objects.get(fn.semanticHash)?.kind==="function"));
  assert.deepEqual(validateNativeProgram(JSON.parse(JSON.stringify(wire))),p);
  assert.deepEqual(validateNativeProgram(oldWire),old);
  const corrupt=structuredClone(wire);corrupt.objects[0][1].type="bool";
  assert.throws(()=>validateNativeProgram(corrupt),/fingerprint mismatch/);
  const missing=structuredClone(wire);missing.objects.shift();
  assert.throws(()=>validateNativeProgram(missing),/Missing native object/);
  const wrong={...wire,semanticHash:old.semanticHash};
  assert.throws(()=>validateNativeProgram(wrong),/Invalid native graph program root/);
  const raw=structuredClone(p);
  raw.functions[0].semanticHash=old.functions[0].semanticHash;
  assert.throws(()=>validateNativeProgram(raw),/fingerprint mismatch/);
});

test("huge graph compiles, transfers, edits and proves exact arithmetic without expanding tree identities",async()=>{
  const depth=80,scale=2n**BigInt(depth),body=double(depth);
  const contract=op("eq",varNode("result"),op("mul",varNode("x"),lit(scale)));
  const p=graphProgram([graphFunction("f",body,[contract])]);
  const wire=exportNativeProgramGraph(p),restored=validateNativeProgram(JSON.parse(JSON.stringify(wire)));
  assert.equal(restored.semanticHash,p.semanticHash);
  assert.equal(runNativeProgram(restored,"f",{x:-7}),-7n*scale);
  assert.ok(wire.objects.length<100);
  assert.ok(Buffer.byteLength(JSON.stringify(wire))<30000);
  const target={function:"f",section:"body",path:[]},node=nativeNode(p,target);
  assert.equal(node.node.schema,"gs-code/native-expression-dag-v1");
  assert.equal(node.node.nodes.length,81);
  const unchanged=applyNativeEdits(p,[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:node.node}]);
  assert.equal(unchanged.semanticHash,p.semanticHash);
  const leaf={...target,path:Array(depth).fill(0)},leafNode=nativeNode(p,leaf);
  const edited=applyNativeEdits(p,[{kind:"replace-expression",target:leaf,expectedNode:leafNode.nodeHash,
    expression:op("add",varNode("x"),lit(1))}]);
  assert.equal(runNativeProgram(edited,"f",{x:5}),5n*scale+1n);
  assert.equal(runNativeProgram(p,"f",{x:5}),5n*scale);
  const delta=nativeEditDelta(p,edited);
  assert.equal(delta.length,1);assert.deepEqual(delta[0].target,leaf);
  assert.equal(applyNativeEdits(p,delta).semanticHash,edited.semanticHash);
  // A whole shared-node change has exponentially many source occurrences,
  // but a handoff is one compact graph replacement.
  const other=graphProgram([graphFunction("f",op("add",double(depth-1),double(depth-1)),[contract])]);
  assert.equal(other.semanticHash,p.semanticHash);
  let replacement={op:"literal",type:"int",value:"1"};
  for(let i=0;i<depth;i++)replacement={op:"add",type:"int",args:[replacement,replacement]};
  const constant=graphProgram([graphFunction("f",replacement,[contract])]);
  const sharedDelta=nativeEditDelta(p,constant);
  assert.equal(sharedDelta.length,1);
  assert.equal(sharedDelta[0].expression.schema,"gs-code/native-expression-dag-v1");
  assert.equal(applyNativeEdits(p,sharedDelta).semanticHash,constant.semanticHash);
  const cert=createNativeCertificate(p,"f");
  assert.equal(cert.status,"proven");
  assert.equal(verifyNativeCertificate(restored,"f",cert.certificate).status,"verified");
  assert.equal(verifyNativeCertificate(edited,"f",cert.certificate).status,"rejected");
  const v=await createNativeVerifier({solver:"native"});
  try{
    assert.equal((await v.checkProgram(p)).status,"proven");
    const failed=await v.checkProgram(edited);
    assert.equal(failed.status,"failed");
    const witness=failed.functions[0].counterexample;
    assert.equal(BigInt(witness.result),BigInt(witness.arguments.x)*scale+1n);
    const goal=await v.verifyGoals(p,edited,["f=before.result+1"]);
    assert.equal(goal.status,"proven");
    const selector={kind:"goal",goal:"f=before.result+1"};
    const relation=await v.relationCertificate(p,edited,selector);
    assert.equal(relation.status,"available");
    assert.equal(verifyNativeRelationCertificate(p,edited,selector,relation.certificate).status,"verified");
  }finally{await v.close();}
});

test("graph revision hashes only one index path and reuses unchanged functions across durable reopen",t=>{
  const count=4096,depth=25,body=double(depth);
  const p=graphProgram(Array.from({length:count},(_,i)=>graphFunction("f"+i,body)));
  const target={function:"f2048",section:"body",path:Array(depth).fill(0)};
  const node=nativeNode(p,target);
  const q=applyNativeEdits(p,[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:lit(1)}]);
  const stats=nativeValidationStats(q);
  assert.equal(stats.functionsValidated,1);
  assert.equal(stats.functionsReused,count-1);
  assert.equal(stats.indexNodesRehashed,3);
  assert.equal(stats.indexNodesReused,130);
  assert.equal(runNativeProgram(q,"f2048",{x:2}),2n**26n-1n);
  assert.equal(runNativeProgram(q,"f2049",{x:2}),2n**26n);
  assert.equal(validateNativeProgram(exportNativeProgramGraph(q)).semanticHash,q.semanticHash);
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-graph-index-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const store=openNativeStore(path.join(dir,"store"));
  try{
    const initial=store.initialize(p);assert.equal(initial.root,p.semanticHash);
    const next=store.commit(0,q);assert.equal(next.root,q.semanticHash);
    assert.equal(next.serializedFunctions,1);
    assert.equal(next.inserted,depth+6); // literal, path, function, three index nodes, root
  }finally{store.close();}
  const reopened=openNativeStore(path.join(dir,"store"));
  try{
    assert.equal(reopened.checkout(0).program.semanticHash,p.semanticHash);
    const restored=reopened.head().program;
    assert.equal(restored.semanticHash,q.semanticHash);
    assert.equal(restored.functions[0].body,restored.functions[4095].body);
    assert.equal(runNativeProgram(restored,"f2048",{x:2}),2n**26n-1n);
  }finally{reopened.close();}
});

test("graph-native MCP repair, durable handoff and independent relation certificate",async t=>{
  const p=compileNative("fn f(x:int)->int ensures result>=x=x+1; fn g(x:int)->int ensures result>=x=f(x);",{schema:nativeGraphSchema});
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-graph-mcp-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"store"),proof=path.join(dir,"proof");
  const store=openNativeStore(file);store.initialize(p);store.close();
  const session=await createNativeEditSession({store:openNativeStore(file),proofCacheDir:proof});
  let handoff;
  try{
    const task=await session.defineTask({expectedRevision:0,goals:["f=>x+2"]});
    const r=await session.repair({expectedRevision:0,taskId:task.taskId,brief:true});
    assert.equal(r.status,"solution");handoff=await session.checkpoint({expectedRevision:0,id:r.preview.id});
  }finally{await session.close();}
  const client=new Client({name:"graph-native",version:"1.0.0"});
  const call=async(name,args)=>{
    const reply=await client.callTool({name,arguments:args});
    assert.notEqual(reply.isError,true,JSON.stringify(reply.content));return reply.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-store",file,"--proof-cache",proof]}));
    const r=await call("gs_native_resume",{expectedRevision:0,handoffId:handoff.handoffId});
    assert.equal(r.taskGoals.status,"proven");
    const graph=await call("gs_native_export",{expectedRevision:0,id:r.id,format:"graph"});
    const candidate=validateNativeProgram(graph.program);
    const bundle=await call("gs_native_export",{expectedRevision:0,id:r.id,format:"relation-certificate",relation:"goal",goalIndex:1});
    assert.equal(verifyNativeRelationCertificate(p,candidate,bundle.selector,bundle.certificate).status,"verified");
    assert.equal((await call("gs_native_accept",{expectedRevision:0,id:r.id,brief:true})).semanticHash,candidate.semanticHash);
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"g",arguments:{x:"7"}})).value,"9");
    const exported=await call("gs_native_export",{expectedRevision:1,format:"ir"});
    assert.equal(exported.program.root,candidate.semanticHash);
  }finally{await client.close();}
});
