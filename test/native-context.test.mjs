import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,validateNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,createNativeObjectReader} from "../src/native-program-codec.mjs";
import {unpackNativeExpressionGraph,nativeExpressionObjectHash,encodeNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeContextQuery} from "../src/native-context.mjs";

const schema=nativeGraphSchema;
const source=`fn leaf(x:int)->int ensures result>=x = x+1;
fn bridge(x:int)->int ensures result>=x = leaf(x)+2;
fn unrelated(x:int)->int ensures result>=x = x+100;
fn entry(x:int)->int ensures result>=x = bridge(x)+3;`;
const program=compileNative(source,{schema});
function fixture(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-context-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
function create(t,p=program,options={}){
  const dir=path.join(fixture(t),"project"),store=openNativeStore(dir,options);
  store.initialize(p);return {dir,store};
}
function large(n=160){
  const extras=Array.from({length:n},(_,i)=>{
    let body="x+"+(10000+i*64);
    for(let j=1;j<24;j++)body="("+body+"+"+(10000+i*64+j)+")";
    return "fn extra"+i+"(x:int)->int ensures result>=x = "+body+";";
  });
  return compileNative([source,...extras].join("\n"),{schema});
}
function validateContext(result,p){
  const expected=exportNativeProgramGraph(p),objects=new Map(expected.objects);
  assert.equal(result.root,expected.root);assert.equal(result.semanticHash,p.semanticHash);
  for(const fn of result.functions){
    const original=p.functions[fn.ordinal];
    assert.equal(fn.name,original.name);assert.equal(fn.semanticHash,original.semanticHash);
    assert.equal(fn.body,nativeExpressionObjectHash(original.body));
    assert.deepEqual(fn.requires,original.requires.map(nativeExpressionObjectHash));
    assert.deepEqual(fn.ensures,original.ensures.map(nativeExpressionObjectHash));
  }
  if(result.transport==="dag"){
    const roots=unpackNativeExpressionGraph(result.graph);
    assert.deepEqual(roots.map(nativeExpressionObjectHash),result.rootHashes);
  }else for(const [hash,value] of result.objects){
    assert.deepEqual(value,objects.get(hash));assert.equal(hashObject(value),hash);
  }
}

test("semantic projection preserves canonical roots, expands exact dependencies, and sends one shared expression DAG",t=>{
  const {store}=create(t);
  try{
    const result=store.context({names:["entry"],dependencyDepth:1});
    assert.equal(result.headRevision,0);
    assert.deepEqual(result.functions.map(f=>[f.name,f.distance,f.mode]),[["entry",0,"implementation"],["bridge",1,"contracts"]]);
    assert.deepEqual(result.functions[0].dependencies,["bridge"]);
    assert.deepEqual(result.functions[0].contractDependencies,[]);
    assert.deepEqual(result.unexpandedDependencies,[]);
    assert.equal(result.transport,"dag");
    validateContext(result,program);
    assert.ok(!result.rootHashes.includes(nativeExpressionObjectHash(program.functions[1].body)));
    const contracts=store.context({names:["entry"],mode:"contracts"});
    assert.deepEqual(contracts.functions[0].contractDependencies,[]);
    assert.deepEqual(contracts.unexpandedDependencies,[]);
    assert.equal(contracts.functions[0].dependencies,undefined);
    assert.ok(!contracts.rootHashes.includes(nativeExpressionObjectHash(program.functions[3].body)));
    const complete=store.context({names:["entry"],dependencyDepth:4,dependencyMode:"implementation"});
    validateContext(complete,program);
    assert.equal(complete.functions.length,3);
    assert.equal(complete.graph.nodes.length,new Set(complete.graph.nodes.map(n=>JSON.stringify(n))).size);
    const first=store.context({names:["bridge"],transport:"objects"});
    const second=store.context({names:["entry"],dependencyDepth:2,dependencyMode:"implementation",transport:"objects"});
    const knownObjects=first.objects.map(([key])=>key);
    const delta=store.context({names:["entry"],dependencyDepth:2,dependencyMode:"implementation",knownObjects});
    assert.equal(delta.transport,"objects");
    assert.ok(delta.selection.reusedObjects>0);
    assert.deepEqual(delta.objects,second.objects.filter(([key])=>!knownObjects.includes(key)));
    validateContext(delta,program);
    result.functions[0].name="mutated";
    assert.equal(store.context({names:["entry"]}).functions[0].name,"entry");
  }finally{store.close();}
});

test("shared exact expression roots reuse dependency scans without hiding emitted objects",t=>{
  const count=128;
  let body="leaf(x)";
  for(let i=1;i<=32;i++)body="("+body+"+"+i+")";
  const p=compileNative(["fn leaf(x:int)->int=x+1;",
    ...Array.from({length:count},(_,i)=>"fn alias"+i+"(x:int)->int ensures result>=x = "+body+";")].join("\n"),{schema});
  const {store}=create(t,p);
  try{
    const result=store.context({query:"alias",mode:"implementation",limit:count,transport:"objects"});
    validateContext(result,p);
    assert.equal(result.functions.length,count);
    for(const f of result.functions)assert.deepEqual(f.dependencies,["leaf"]);
    assert.equal(result.selection.reusedScans,2*(count-1));
    const single=store.context({names:["alias0"],transport:"objects"});
    assert.equal(result.selection.expressionVisits,single.selection.expressionVisits);
    assert.equal(result.selection.expressionObjects,single.selection.expressionObjects);
    assert.deepEqual(result.objects,single.objects);
    const knownObjects=result.objects.map(([key])=>key);
    const delta=store.context({query:"alias",mode:"implementation",limit:count,knownObjects});
    assert.deepEqual(delta.objects,[]);
    assert.equal(delta.selection.reusedObjects,knownObjects.length);
    assert.equal(delta.selection.reusedScans,result.selection.reusedScans);
    const dag=store.context({query:"alias",mode:"implementation",limit:count});
    validateContext(dag,p);
    assert.equal(dag.selection.expressionVisits,single.selection.expressionVisits);
  }finally{store.close();}

  // A signature-only dependency search can encounter a root before a
  // different selected declaration actually requests its implementation.
  const mixed=compileNative(`fn target(x:int)->int=x+1;
fn helper(x:int)->int=target(x);
fn caller(x:int)->int=target(x);
fn entry(x:int)->int=helper(x)+target(x);`,{schema});
  const second=create(t,mixed).store;
  try{
    const options={names:["caller","entry"],mode:"signatures",dependencyDepth:1,dependencyMode:"implementation"};
    const result=second.context({...options,transport:"objects"});
    validateContext(result,mixed);
    const helper=result.functions.find(f=>f.name==="helper");
    assert.equal(helper.mode,"implementation");
    assert.deepEqual(helper.dependencies,["target"]);
    assert.ok(result.objects.some(([hash])=>hash===helper.body));
    const dag=second.context(options);
    validateContext(dag,mixed);
    assert.ok(dag.rootHashes.includes(helper.body));
  }finally{second.close();}
});

test("canonical object projection is identical to decoded expression graph encoding",()=>{
  const p=compileNative(`fn leaf(x:int)->int=x+1;
fn step(a:int,i:int)->int=a+i;
fn branch(x:int)->int= x>0?leaf(x):iterate(step,4,x);
fn alias(x:int)->int= x>0?leaf(x):iterate(step,4,x);`,{schema});
  const exported=exportNativeProgramGraph(p),objects=new Map(exported.objects);
  const roots=p.functions.flatMap(f=>[...f.requires,...f.ensures,f.body]).map(nativeExpressionObjectHash);
  roots.push(roots[0],roots.at(-1));
  const reader=createNativeObjectReader(h=>objects.get(h));
  const expected=encodeNativeExpressionGraph(roots.map(h=>reader.expression(h).value));
  assert.deepEqual(reader.expressionGraph(roots),expected);
  assert.deepEqual(reader.expressionGraph(roots.slice().reverse()),
    encodeNativeExpressionGraph(roots.slice().reverse().map(h=>reader.expression(h).value)));
  assert.deepEqual(reader.expressionGraph([]),encodeNativeExpressionGraph([]));
  assert.ok(Object.isFrozen(reader.expressionGraph(roots).nodes));
});

test("canonical reader enforces the same edge shape and depth for both projections",()=>{
  const objects=new Map(),put=value=>{const hash=hashObject(value);objects.set(hash,value);return hash;};
  const malformed=put({kind:"expression",op:"var",type:"int",name:"x",args:[]});
  const invalidEdge=put({kind:"expression",op:"neg",type:"int",children:["not-a-hash"]});
  const reader=createNativeObjectReader(h=>objects.get(h));
  for(const root of [malformed,invalidEdge]){
    assert.throws(()=>reader.expression(root),/stored expression children/);
    assert.throws(()=>reader.expressionGraph([root]),/stored expression children/);
  }
  let root=put({kind:"expression",op:"var",type:"int",name:"x"});
  const leaf=root;
  for(let i=0;i<128;i++)root=put({kind:"expression",op:"neg",type:"int",children:[root]});
  assert.deepEqual(reader.expressionGraph([leaf,root]),encodeNativeExpressionGraph([reader.expression(leaf).value,reader.expression(root).value]));
  const deep=put({kind:"expression",op:"neg",type:"int",children:[root]});
  assert.throws(()=>reader.expression(deep),/nesting exceeds/);
  assert.throws(()=>reader.expressionGraph([root,deep]),/nesting exceeds/);
});

test("ordinal and name queries are sparse, page-bounded and paginated without decoding unrelated bodies",t=>{
  const p=large(),{dir,store}=create(t,p);
  const full=exportNativeProgramGraph(p);
  store.close();const current=openNativeStore(dir);
  try{
    const metadata=current.context({limit:0});
    assert.equal(metadata.functionCount,p.functions.length);
    assert.equal(metadata.functions.length,0);assert.equal(metadata.selection.expressionObjects,0);
    const page=current.context({offset:33,limit:2});
    assert.deepEqual(page.functions.map(f=>f.ordinal),[33,34]);
    assert.equal(page.selection.expressionObjects,0);
    assert.ok(page.storageRead.programPageReads<=5);
    const ordinal=current.context({indices:[83]});
    const named=current.context({names:[p.functions[83].name]});
    validateContext(ordinal,p);validateContext(named,p);
    assert.deepEqual(ordinal.functions,named.functions);
    assert.deepEqual(ordinal.graph,named.graph);
    for(const result of [ordinal,named]){
      assert.ok(result.storageRead.programPageReads>=0&&result.storageRead.programPageReads<16,JSON.stringify(result.storageRead));
      assert.ok(result.storageRead.programPageReads+result.storageRead.programPageHits>0);
      assert.equal(result.storageRead.programReads,undefined);
      assert.ok(result.selection.expressionObjects<full.objects.length/40);
      assert.ok(Buffer.byteLength(JSON.stringify(result))<Buffer.byteLength(JSON.stringify(full))/50);
    }
    const query=current.context({query:"extra1",offset:2,limit:3});
    const matches=p.functions.filter(f=>f.name.includes("extra1"));
    assert.equal(query.total,matches.length);
    assert.deepEqual(query.functions.map(f=>f.name),matches.slice(2,5).map(f=>f.name));
    assert.throws(()=>current.context({names:["absent"]}),/unknown function/);
    assert.throws(()=>current.context({indices:[9999]}),/unknown function ordinal/);
    assert.throws(()=>current.context({names:["entry"],indices:[0]}),/invalid selection/);
  }finally{current.close();}
});

test("checkpoint name metadata restores sparse name selection, historical cutoffs and current active-goal evidence",async t=>{
  const p=large(96),{dir,store}=create(t,p,{indexCheckpointMinRecords:32,indexCheckpointMaxRatio:2});
  const changed=compileNative(source.replace("x+1;","x+2;")+"\n"+p.functions.slice(4).map(f=>"fn "+f.name+"(x:int)->int ensures result>=x = x;").join("\n"),{schema});
  store.commit(0,changed);
  for(let n=2;n<=64;n++)store.commit(n-1,changed);
  store.close();
  const options={indexCheckpointMinRecords:32,indexCheckpointMaxRatio:2};
  let current=openNativeStore(dir,options);
  try{assert.equal(current.storage().programIndex.recovery.status,"created");}finally{current.close();}
  current=openNativeStore(dir,options);
  try{
    assert.equal(current.storage().programIndex.recovery.status,"reused");
    const result=current.context({revision:0,expectedRevision:64,names:["extra41"],includeActiveGoals:true});
    validateContext(result,p);
    assert.equal(result.goalEvidence.status,"historical-unavailable");
    assert.ok(result.storageRead.programPageReads<16,JSON.stringify(result.storageRead));
    assert.throws(()=>current.context({expectedRevision:0}),/Stale native store revision/);
    assert.notEqual(result.functions[0].body,current.context({names:["extra41"]}).functions[0].body);
  }finally{current.close();}
  const {store:small}=create(t);
  const session=await createNativeEditSession({store:small});
  try{
    const definition=await session.defineTask({expectedRevision:0,goals:["leaf=before.result"]});
    await session.updateGoals({expectedRevision:0,goalChanges:{activate:[definition.taskId]}});
    const evidence=await session.context({names:["leaf"],includeActiveGoals:true,expectedRevision:1});
    assert.equal(evidence.goalEvidence.status,"recorded");
    assert.equal(evidence.goalEvidence.items[0].taskId,definition.taskId);
    assert.equal(evidence.goalEvidence.items[0].verifiedRevision,1);
    const unrelated=await session.context({names:["unrelated"],includeActiveGoals:true});
    assert.equal(unrelated.goalEvidence.items.length,0);
  }finally{await session.close();}
});

test("read-only native context does not initialize the complete edit session or verification",async t=>{
  const {store}=create(t);let headReads=0,memoryOpens=0;
  const wrapped={...store,head(){headReads++;return store.head();},
    agentMemory(){memoryOpens++;return store.agentMemory();}};
  const session=await createNativeEditSession({store:wrapped,deferVerification:true});
  try{
    assert.equal(headReads,0);
    const result=await session.context({names:["entry"],dependencyDepth:1});
    validateContext(result,program);
    assert.equal(headReads,0);assert.equal(memoryOpens,0);
    assert.equal((await session.status({limit:0})).revision,0);
    assert.equal(headReads,1);assert.equal(memoryOpens,1);
    assert.equal((await session.run({expectedRevision:0,function:"entry",arguments:{x:0}})).value,"6");
  }finally{await session.close();}
  const fresh=create(t).store;
  const readOnly=await createNativeEditSession({store:fresh,deferVerification:true});
  await readOnly.context({limit:0});await readOnly.close();
  assert.throws(()=>fresh.head(),/closed/);
});

test("source sessions and native MCP share the projection contract and keep normal edit semantics",async t=>{
  const local=await createNativeEditSession({program});
  try{validateContext(await local.context({names:["bridge"],dependencyDepth:1}),program);}
  finally{await local.close();}
  const {dir,store}=create(t);store.close();
  const client=new Client({name:"native-context-test",version:"1"});
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",dir],
    env:{...process.env,GS_CODE_EVOLUTION_STORE:path.join(fixture(t),"research")}}));
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const tools=await client.listTools();assert.ok(tools.tools.some(t=>t.name==="gs_native_context"));
    const result=await call("gs_native_context",{names:["entry"],dependencyDepth:2});
    validateContext(result,program);
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
    const fn=await call("gs_native_context",{names:["unrelated"]});
    const target={function:"unrelated",section:"body",path:[]};
    const preview=await call("gs_native_preview",{expectedRevision:0,operations:[{
      kind:"replace-expression",target,expectedNode:fn.functions[0].body,expression:{op:"add",args:[{op:"var",name:"x"},{op:"literal",value:101}]}}]});
    assert.equal(preview.status,"proven");
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:preview.id});assert.equal(accepted.revision,1);
    assert.notEqual((await call("gs_native_context",{names:["unrelated"],expectedRevision:1})).functions[0].body,fn.functions[0].body);
    assert.equal((await call("gs_native_context",{names:["unrelated"],revision:0,expectedRevision:1})).functions[0].body,fn.functions[0].body);
  }finally{await client.close();}
});

test("projection never emits a corrupted canonical object supplied by an adapter",()=>{
  const graph=exportNativeProgramGraph(program),objects=new Map(graph.objects),reader=createNativeContextQuery();
  const body=nativeExpressionObjectHash(program.functions[3].body),value=objects.get(body);
  objects.set(body,{...value,op:"sub"});
  assert.throws(()=>reader.read({root:graph.root,semanticHash:graph.semanticHash,revision:0},{indices:[3]},key=>objects.get(key)),/fingerprint mismatch/);
});

test("selected GS source views preserve exact declarations and never expand a larger shared graph",t=>{
  const {store}=create(t);
  try{
    const options={names:["entry"],dependencyDepth:4,dependencyMode:"implementation"},
      dag=store.context(options),compact=store.context({...options,transport:"source"});
    assert.equal(compact.transport,"source");
    assert.equal(compact.graph,undefined);assert.equal(compact.selection.emittedObjects,0);
    assert.equal(compact.semanticHash,program.semanticHash);
    assert.ok(Buffer.byteLength(JSON.stringify(compact))<Buffer.byteLength(JSON.stringify(dag)));
    const reconstructed=compileNative(compact.source,{schema});
    for(const f of reconstructed.functions)assert.equal(f.semanticHash,program.functions.find(g=>g.name===f.name).semanticHash);
    assert.doesNotMatch(compact.source,/unrelated/);
    const contract=store.context({names:["entry"],mode:"contracts",transport:"source"});
    assert.equal(contract.transport,"source");assert.match(contract.source,/ensures result >= x/);
    assert.doesNotMatch(contract.source,/bridge\(x\)/);
  }finally{store.close();}
  const initial=compileNative("fn shared(x:int)->int=x;",{schema});
  let body=initial.functions[0].body;
  for(let i=0;i<30;i++)body={op:"add",type:"int",args:[body,body]};
  const {semanticHash,...f}=initial.functions[0],p=validateNativeProgram({schema,functions:[{...f,body}]});
  const large=create(t,p).store;
  try{
    const result=large.context({names:["shared"],transport:"source"});
    assert.equal(result.transport,"source");
    assert.match(result.source,/let v/);
    assert.equal(compileNative(result.source,{schema}).semanticHash,p.semanticHash);
    assert.equal(result.graph,undefined);
  }finally{large.close();}
});
