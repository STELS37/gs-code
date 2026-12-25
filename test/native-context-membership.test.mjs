import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {compileNative} from "../src/native-language.mjs";
import {exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {createNativeContextQuery} from "../src/native-context.mjs";
import {verifyNativeContextMembership,nativeContextMembershipSchema} from "../src/native-context-membership.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";

const schema="gs-code/native-v1",clone=structuredClone;
// Deliberately independent materialized canonical JSON + platform SHA-256,
// not the producer's streaming serializer or the consumer's hash helper.
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?
  Object.fromEntries(Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash("sha256").update(JSON.stringify(canonical(x))).digest("hex");
const source=count=>Array.from({length:count},(_,i)=>
  `fn f${i}(x:int)->int requires x>=-100 ensures result>=x = x+${i+1};`).join("\n");
function fixture(count=65,selectedSchema=schema){
  const program=compileNative(source(count),{schema:selectedSchema}),graph=exportNativeProgramGraph(program),objects=new Map(graph.objects),
    row={root:graph.root,semanticHash:graph.semanticHash,revision:3},query=createNativeContextQuery();
  return {program,graph,objects,row,read:options=>query.read(row,{includeMembership:true,...options},key=>objects.get(key))};
}
const check=(context,options={})=>verifyNativeContextMembership(context,{expectedRoot:context.root,...options});
const rejected=(context,mutate,pattern=/Native context membership/)=>{
  const changed=clone(context);mutate(changed);
  assert.throws(()=>verifyNativeContextMembership(changed,{expectedRoot:context.root}),pattern);
};

test("shared ordinal witnesses authenticate both native schemas without unrelated function bodies",()=>{
  for(const selectedSchema of [schema,"gs-code/native-v0"]){
    const f=fixture(1057,selectedSchema),context=f.read({indices:[0,1,32,1024,1056]}),result=check(context,{requiredIndices:[0,1,32,1024,1056],requireExpressions:true});
    assert.equal(result.status,"authenticated");assert.equal(result.functions.length,5);
    assert.ok(result.checked.indexObjects<=8,JSON.stringify(result.checked));
    assert.equal(digest(context.membership.program),f.graph.root);
    for(const [hash,value] of context.membership.index)assert.equal(digest(value),hash);
    for(const item of result.functions){
      assert.equal(digest(item.descriptor),item.functionHash);
      assert.equal(item.descriptor.name,f.program.functions[item.ordinal].name);
      assert.deepEqual(item.descriptor,f.objects.get(item.functionHash));
    }
    assert.equal(result.revision,undefined);assert.equal(result.goalEvidence,undefined);
    assert.equal(result.functions[0].dependencies,undefined);
    assert.deepEqual(context.membership,f.read({names:context.functions.map(x=>x.name)}).membership);
    const plain=f.read({indices:[0],includeMembership:false});assert.equal(plain.membership,undefined);
    assert.throws(()=>f.read({includeMembership:"yes"}),/invalid selection/);
  }
});

test("index boundaries, empty programs and metadata-only requests have exact sparse witnesses",()=>{
  for(const count of [0,1,31,32,33,1023,1024,1025]){
    const f=fixture(count),indices=count?[0,count-1]:[],context=f.read({indices});
    assert.equal(check(context).functionCount,count);
    const metadata=f.read({limit:0});
    assert.equal(check(metadata).functions.length,0);
    assert.equal(metadata.membership.index.length,count?0:1);
    if(count){
      for(const ordinal of [0,Math.floor(count/2),count-1]){
        const c=f.read({indices:[ordinal]});
        const depth=Math.max(1,Math.ceil(Math.log(count)/Math.log(32)));
        assert.equal(c.membership.index.length,depth);
        assert.equal(check(c).functions[0].ordinal,ordinal);
      }
    }
  }
});

test("a caller-pinned root and explicit requested functions cannot be substituted or omitted",()=>{
  const f=fixture(),context=f.read({indices:[0,32,64]});
  assert.throws(()=>verifyNativeContextMembership(context),/pinned expectedRoot/);
  assert.throws(()=>verifyNativeContextMembership(context,{expectedRoot:"a".repeat(64)}),/root mismatch/);
  assert.throws(()=>check(context,{requiredNames:["f1"]}),/required function missing/);
  assert.throws(()=>check(context,{requiredIndices:[33]}),/required function missing/);
  for(const mutate of [c=>{delete c.membership;},c=>{c.membership.schema="other";},
    c=>{c.functionCount++;},c=>{c.programSchema="gs-code/native-v0";},c=>{c.semanticHash="0".repeat(64);},
    c=>{c.membership.program.functionCount++;},c=>{c.membership.program.functionsRoot="0".repeat(64);},
    c=>{c.functions[0].ordinal=1;},c=>{c.functions[0].name="f1";},
    c=>{c.functions[0].parameters[0].name="y";},c=>{c.functions[0].resultType="bool";},
    c=>{c.functions[0].semanticHash="0".repeat(64);},c=>{c.functions[0].functionHash=c.functions[1].functionHash;},
    c=>{c.functions.push(clone(c.functions[0]));},c=>{c.functions[0].ordinal=-1;},
    c=>{c.functions[0].ordinal=Number.MAX_SAFE_INTEGER+1;}])rejected(context,mutate);
});

test("every altered path digest, truncated witness, wrong position and surplus index object is rejected",()=>{
  const f=fixture(1057),context=f.read({indices:[0,33,1056]});
  for(let i=0;i<context.membership.index.length;i++){
    rejected(context,c=>{c.membership.index.splice(i,1);});
    rejected(context,c=>{c.membership.index[i][0]="f".repeat(64);});
    rejected(context,c=>{c.membership.index[i][1].level++;});
    for(let j=0;j<context.membership.index[i][1].children.length;j++)
      rejected(context,c=>{c.membership.index[i][1].children[j]="0".repeat(64);});
  }
  rejected(context,c=>{c.membership.index.push(clone(c.membership.index[0]));});
  const extra={kind:"function-index",level:0,children:["f".repeat(64)]};
  rejected(context,c=>{c.membership.index.push([digest(extra),extra]);},/unreferenced/);
});

test("independently pinned malformed directories fail even when all their object hashes match",()=>{
  const base=fixture(33).read({indices:[32]});
  function altered(leafChange){
    const c=clone(base),leaf=c.membership.index.find(([,n])=>n.level===0),old=leaf[0];
    leafChange(leaf[1]);leaf[0]=digest(leaf[1]);
    const parent=c.membership.index.find(([,n])=>n.level===1);
    parent[1].children=parent[1].children.map(h=>h===old?leaf[0]:h);parent[0]=digest(parent[1]);
    c.membership.program.functionsRoot=parent[0];c.root=digest(c.membership.program);c.semanticHash=c.root;return c;
  }
  for(const c of [altered(n=>n.children.push(n.children[0])),altered(n=>n.level=1),
    altered(n=>n.extra=1),altered(n=>n.children=[])])assert.throws(()=>check(c),/index path/);
});

test("DAG contents, selected root coverage and object deltas are independently checked",()=>{
  const f=fixture(),dag=f.read({indices:[3,4]});
  rejected(dag,c=>{c.graph.nodes.find(n=>n.op==="literal").value="999";});
  rejected(dag,c=>{c.graph.nodes.find(n=>n.args).args[0]=9999;});
  rejected(dag,c=>{c.rootHashes.pop();});
  rejected(dag,c=>{c.graph.roots.reverse();});
  rejected(dag,c=>{c.graph.nodes.push({op:"literal",type:"int",value:"999"});});
  const full=f.read({indices:[3,4],transport:"objects"}),known=new Map(full.objects),
    delta=f.read({indices:[3,4],knownObjects:[...known.keys()]});
  assert.equal(delta.objects.length,0);
  assert.throws(()=>check(delta),/missing expression/);
  assert.deepEqual(check(delta,{loadKnownObject:key=>known.get(key)}).content,check(full).content);
  const bad=clone(known),key=[...bad.keys()][0];bad.set(key,{...bad.get(key),type:"changed"});
  assert.throws(()=>check(delta,{loadKnownObject:k=>bad.get(k)}),/cached expression fingerprint/);
  rejected(full,c=>{c.objects.push(clone(c.objects[0]));});
  const extra={kind:"expression",op:"literal",type:"int",value:"998877"};
  rejected(full,c=>{c.objects.push([digest(extra),extra]);},/unreferenced/);
});

test("signatures, contracts, dependencies and source presentations retain an honest authentication scope",()=>{
  const p=compileNative("fn leaf(x:int)->int=x+1; fn entry(x:int)->int ensures result>x=leaf(x);",{schema}),
    graph=exportNativeProgramGraph(p),objects=new Map(graph.objects),query=createNativeContextQuery(),
    read=options=>query.read({...graph,revision:0},{names:["entry"],includeMembership:true,...options},key=>objects.get(key));
  for(const mode of ["signatures","contracts","implementation"]){
    const context=read({mode,dependencyDepth:1}),result=check(context);
    assert.equal(result.functions.length,2);
    assert.ok(result.content.objects.every(([key])=>objects.has(key)));
  }
  const sourceView=read({transport:"source"});assert.equal(sourceView.transport,"source");
  const result=check(sourceView);
  assert.equal(result.content.status,"commitments-only");assert.equal(result.content.sourceVerified,false);
  assert.equal(result.source,undefined);
  assert.throws(()=>check(sourceView,{requireExpressions:true}),/not authenticated expression/);
  const changed=clone(sourceView);changed.source="fn entry(x:int)->int=0;";
  assert.deepEqual(check(changed),result); // no claim about presentation bytes
});

test("authenticated output owns and seals data without retaining input or cache aliases",()=>{
  const f=fixture(),context=clone(f.read({indices:[2],transport:"objects"})),cache=new Map(context.objects),
    delta=clone(f.read({indices:[2],knownObjects:[...cache.keys()]})),checked=check(delta,{loadKnownObject:k=>cache.get(k)}),before=JSON.stringify(checked);
  delta.functions[0].parameters[0].name="changed";
  for(const value of cache.values())value.op="changed";
  assert.equal(JSON.stringify(checked),before);
  assert.ok(Object.isFrozen(checked.functions[0].descriptor.parameters[0]));
  assert.throws(()=>{checked.functions[0].descriptor.parameters[0].name="bad";},TypeError);
});

test("full safe-integer directory geometry is verified without enumerating its functions",()=>{
  const template=fixture(1).read({indices:[0]});
  for(const count of [32**6+1,2**32-1,2**40,Number.MAX_SAFE_INTEGER]){
    for(const ordinal of [0,Math.floor(count/2),count-1]){
      const c=clone(template);c.functions[0].ordinal=ordinal;c.functionCount=count;
      let level=0,capacity=32;while(capacity<count){capacity*=32;level++;}
      const path=[];let base=0,length=count;
      for(let depth=level;depth>=0;depth--){
        const stride=32**depth,index=Math.floor((ordinal-base)/stride),children=Array(Math.ceil(length/stride)).fill("0".repeat(64));
        path.push({depth,index,children});const next=base+index*stride;length=Math.min(stride,base+length-next);base=next;
      }
      let hash=c.functions[0].functionHash;const index=[];
      for(const row of path.reverse()){
        row.children[row.index]=hash;const node={kind:"function-index",level:row.depth,children:row.children};hash=digest(node);index.unshift([hash,node]);
      }
      c.membership={schema:nativeContextMembershipSchema,program:{kind:"program",schema,functionCount:count,functionsRoot:hash},index};
      c.root=digest(c.membership.program);c.semanticHash=c.root;
      assert.equal(check(c).functions[0].ordinal,ordinal);
    }
  }
});

test("legacy flat directories remain portable without pretending their semantic hash is the graph root",()=>{
  const f=fixture(3,"gs-code/native-v0"),c=f.read({indices:[1]}),refs=f.program.functions.map(fn=>
    [...f.objects].find(([,obj])=>obj.kind==="function"&&obj.name===fn.name)[0]);
  c.membership.program={kind:"program",schema:"gs-code/native-v0",semanticHash:f.graph.semanticHash,functions:refs};
  c.membership.index=[];c.root=digest(c.membership.program);
  assert.equal(check(c).semanticHash,f.graph.semanticHash);
  assert.notEqual(c.root,c.semanticHash);
});

test("persistent historical context witnesses survive reopen without edit-verifier initialization",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-membership-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let store=openNativeStore(dir);const f=fixture(65);store.initialize(f.program);
  const original=store.context({names:["f33"],includeMembership:true});
  store.commit(0,compileNative(source(65).replace("x+34","x+35"),{schema}));store.close();store=openNativeStore(dir);
  let headReads=0;const wrapped={...store,head(){headReads++;return store.head();}},
    session=await createNativeEditSession({store:wrapped,deferVerification:true});
  try{
    const current=await session.context({names:["f33"],includeMembership:true}),
      historical=await session.context({names:["f33"],revision:0,expectedRevision:1,includeMembership:true});
    assert.equal(headReads,0);assert.equal(historical.root,original.root);
    assert.equal(verifyNativeContextMembership(historical,{expectedRoot:original.root}).status,"authenticated");
    assert.throws(()=>verifyNativeContextMembership(current,{expectedRoot:original.root}),/root mismatch/);
    assert.equal(check(current).functions[0].descriptor.name,"f33");
  }finally{await session.close();}
});

test("ordinary MCP context accepts the additive witness option and remains read-only",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-membership-mcp-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const f=fixture(33),store=openNativeStore(path.join(dir,"store"));store.initialize(f.program);store.close();
  const client=new Client({name:"membership-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-store",path.join(dir,"store")],env:{...process.env,GS_CODE_EVOLUTION_STORE:path.join(dir,"research")}}));
  try{
    const call=await client.callTool({name:"gs_native_context",arguments:{names:["f32"],includeMembership:true}});
    assert.notEqual(call.isError,true,JSON.stringify(call));
    const result=verifyNativeContextMembership(call.structuredContent,{expectedRoot:f.graph.root,requiredNames:["f32"]});
    assert.equal(result.functions[0].ordinal,32);assert.equal(call.structuredContent.revision,0);
  }finally{await client.close();}
});

test("the existing canonical-object cache reuses authenticated index paths without trusting hash claims",()=>{
  const f=fixture(65),first=f.read({indices:[33]}),verified=check(first),
    cache=new Map([...verified.directoryObjects,...verified.content.objects]),
    next=f.read({indices:[33],knownObjects:[...cache.keys()]});
  assert.equal(next.membership.index.length,0);assert.equal(next.objects.length,0);
  assert.throws(()=>check(next),/missing or invalid index path/);
  const checked=check(next,{loadKnownObject:key=>cache.get(key),minimumMode:"implementation"});
  assert.deepEqual(checked,verified);
  const corrupt=structuredClone(cache),key=verified.directoryObjects[0][0];corrupt.get(key).children[0]="0".repeat(64);
  assert.throws(()=>check(next,{loadKnownObject:key=>corrupt.get(key)}),/cached index fingerprint/);
  const before=JSON.stringify(checked);corrupt.get(key).level=99;
  assert.equal(JSON.stringify(checked),before);assert.ok(Object.isFrozen(checked.directoryObjects[0][1].children));
});

test("a changed program sends only changed witness objects while old immutable paths remain reusable",()=>{
  const f=fixture(65),first=f.read({indices:[33]}),old=check(first),cache=new Map([...old.directoryObjects,...old.content.objects]),
    program=compileNative(source(65).replace("x+1;","x+2;"),{schema}),graph=exportNativeProgramGraph(program),objects=new Map(graph.objects),
    next=createNativeContextQuery().read({...graph,revision:1},{indices:[33],includeMembership:true,knownObjects:[...cache.keys()]},key=>objects.get(key));
  assert.notEqual(next.root,first.root);assert.equal(next.membership.index.length,1);assert.equal(next.objects.length,0);
  const verified=verifyNativeContextMembership(next,{expectedRoot:graph.root,requiredIndices:[33],minimumMode:"implementation",loadKnownObject:key=>cache.get(key)});
  assert.deepEqual(verified.functions,old.functions);assert.deepEqual(verified.content,old.content);
  assert.throws(()=>verifyNativeContextMembership(next,{expectedRoot:first.root,loadKnownObject:key=>cache.get(key)}),/root mismatch/);
  const empty=fixture(0),full=empty.read({limit:0}),emptyCache=new Map(check(full).directoryObjects),delta=empty.read({limit:0,knownObjects:[...emptyCache.keys()]});
  assert.equal(delta.membership.index.length,0);assert.equal(check(delta,{loadKnownObject:key=>emptyCache.get(key)}).functionCount,0);
});

// A correct descriptor commitment is not permission to silently omit its body.
test("caller-required content modes reject transport downgrade",()=>{
  const f=fixture(2),context=f.read({indices:[0],mode:"signatures"});
  assert.throws(()=>check(context,{requiredIndices:[0],minimumMode:"implementation"}),/downgraded/);
  assert.throws(()=>check(context,{minimumMode:"contracts"}),/downgraded/);
  assert.equal(check(f.read({indices:[0]}),{minimumMode:"implementation"}).status,"authenticated");
  assert.throws(()=>check(f.read({indices:[0],transport:"source"}),{minimumMode:"implementation"}),/not authenticated expression/);
});
