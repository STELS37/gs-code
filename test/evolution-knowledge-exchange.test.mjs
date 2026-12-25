import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore,readEvolutionCatalog,writeEvolutionCatalog,bundleSchema} from "../src/evolution.mjs";
import {createEvolutionPeerServer} from "../src/evolution-exchange.mjs";
import {hashObject} from "../src/snapshot.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const fixture=t=>{
  const root=mkdtempSync(path.join(tmpdir(),"gs-knowledge-network-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
};
const records=store=>store.find({kind:"learned",limit:1000}).items.sort((a,b)=>a.id.localeCompare(b.id));
const withoutPrograms=store=>{
  for(const kind of ["program","experiment","evidence"])assert.equal(store.find({kind,limit:0}).total,0);
};
const source=(name,params,body)=>"fn "+name+"("+params+")->int = "+body+";";
function signature(n){
  return ["x:int","k:int",...Array.from({length:7},(_,i)=>"a"+i+":"+((n>>i)&1?"bool":"int"))].join(",");
}
async function accept(store,n,coefficient=3){
  const params=signature(n),name="training"+n,
    before=graph(source(name,params,"x+1")),
    after=graph(source(name,params,"((x+1)+"+coefficient+")*"+coefficient));
  const session=await createNativeEditSession({program:before,research:store,solver:"native",proofSpace:false});
  try{
    const target={function:name,section:"body",path:[]};
    const node=await session.inspect({expectedRevision:0,target});
    const preview=await session.preview({expectedRevision:0,intendedChanges:[name],
      goals:[name+"=(before.result+"+coefficient+")*"+coefficient],
      operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:after.functions[0].body}]});
    assert.equal(preview.taskGoals.status,"proven");
    const result=await session.accept({expectedRevision:0,id:preview.id});
    assert.ok(["recorded","reused"].includes(result.learnedKnowledge?.status),JSON.stringify(result));
    return result.learnedKnowledge.records[0];
  }finally{await session.close();}
}
async function serve(t,directory){
  const server=createEvolutionPeerServer(directory);
  await new Promise((resolve,reject)=>{
    server.once("error",reject);server.listen(0,"127.0.0.1",resolve);
  });
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  return "http://127.0.0.1:"+server.address().port;
}
const traffic=r=>({strategy:r.strategy,records:r.recordsReceived,checks:r.knowledgeChecked,
  requests:r.requests,bytes:r.descriptorBytes+r.recordBytes+r.requestBodyBytes,inserted:r.inserted});
test("knowledge-only HTTP replicas cold-scan, exchange deltas, and forward learned identities without program records",async t=>{
  const root=fixture(t),author=openEvolutionStore(path.join(root,"author")),
    receiver=openEvolutionStore(path.join(root,"receiver")),catalog=path.join(root,"catalog"),
    replica=path.join(root,"replica");
  const count=70,ids=[];
  for(let i=0;i<count;i++)ids.push(await accept(author,i,i+3));
  // Other local research is not part of the knowledge publication.
  const privateCase=await author.contribute({proposal:{area:"agent",problem:"Private application",hypothesis:"Private evidence"},
    baseline:"fn private_case(x:int)->int=x+1;",candidate:"fn private_case(x:int)->int=x+2;",
    goals:["private_case=before.result+1"]});
  assert.equal(privateCase.status,"positive");assert.equal(author.find({kind:"program",limit:0}).total,2);
  const published=author.publishKnowledge({directory:catalog});
  assert.equal(published.inserted,count);
  assert.ok(readEvolutionCatalog(catalog).records.every(r=>r.kind==="learned"));
  assert.equal((await accept(receiver,0,211)),ids[0]);
  const url=await serve(t,catalog);
  const first=await receiver.sync({peer:url,scope:"knowledge",mirror:replica});
  assert.equal(first.strategy,"scan");assert.equal(first.recordsReceived,count);
  assert.equal(first.inserted,count-1);assert.equal(first.knowledgeChecked,count-1);
  assert.equal(first.mirrored,count);assert.equal(first.receiptsCompared,0);
  withoutPrograms(receiver);
  assert.deepEqual(readEvolutionCatalog(replica).records,readEvolutionCatalog(catalog).records);
  const stable=await receiver.sync({peer:url,scope:"knowledge",mirror:replica});
  assert.equal(stable.recordsReceived,0);assert.equal(stable.knowledgeChecked,0);assert.equal(stable.requests,1);
  const extra=await accept(author,count,99);
  assert.equal(author.publishKnowledge({directory:catalog,records:[extra]}).inserted,1);
  const delta=await receiver.sync({peer:url,scope:"knowledge",mirror:replica});
  assert.equal(delta.strategy,"merkle");assert.equal(delta.recordsReceived,1);assert.equal(delta.knowledgeChecked,1);
  assert.equal(delta.inserted,1);assert.equal(delta.mirrored,1);
  assert.ok(traffic(delta).bytes<traffic(first).bytes);
  const third=openEvolutionStore(path.join(root,"third"));
  const forwarded=await third.sync({peer:replica,scope:"knowledge"});
  assert.equal(forwarded.recordsReceived,count+1);assert.equal(forwarded.knowledgeChecked,count+1);
  assert.deepEqual(records(third),records(receiver));withoutPrograms(third);
  const reopened=openEvolutionStore(path.join(root,"receiver"));
  assert.equal((await reopened.sync({peer:url,scope:"knowledge"})).recordsReceived,0);
  assert.equal(reopened.get(extra).body.identity,author.get(extra).body.identity);
  // A receiver can solve a new task using the forwarded rule without an
  // experiment body or prior receipt being present in its research store.
  const program=graph(source("invoice",signature(count),"x*x+10"));
  const session=await createNativeEditSession({program,research:third,solver:"native",proofSpace:false});
  try{
    const r=await session.repair({expectedRevision:0,goals:["invoice=(before.result+7)*7"],
      maxCandidates:1,maxIterations:1,maxTopologySteps:1});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(s=>s.record),[extra]);
  }finally{await session.close();}
  console.log(JSON.stringify({knowledgeRules:count+1,cold:traffic(first),warm:traffic(stable),delta:traffic(delta),forwarded:traffic(forwarded)}));
});

function forged(record,mutate){
  const value=structuredClone(record);mutate(value.body);
  value.body.identity=hashObject([value.body.schema,value.body.signature,value.body.pattern,value.body.template]);
  const {id:old,...base}=value;return {...base,id:hashObject(base)};
}
test("typed graph and universal equality are verified before atomic import; scope cannot import unrelated records",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a")),b=openEvolutionStore(path.join(root,"b"));
  const good=await accept(a,0),record=a.get(good);
  const variants=[
    forged(record,b=>{b.template.nodes[b.template.roots[0]].op="add";}),
    forged(record,b=>{b.pattern.nodes[b.pattern.roots[0]].args.push(b.pattern.roots[0]-1);}),
    forged(record,b=>{b.root="add:int:2";}),
    forged(record,b=>{b.parameters+=1;}),
    forged(record,b=>{b.template.roots.push(b.template.roots[0]);})
  ];
  for(const invalid of variants){
    await assert.rejects(b.importBundle({schema:bundleSchema,records:[record,invalid]}),/learned transformation did not reproduce/);
    assert.equal(records(b).length,0);
  }
  const valid=await b.importBundle(a.exportBundle(good));
  assert.equal(valid.knowledgeChecked,1);assert.equal(valid.inserted,1);
  const repeated=await b.importBundle(a.exportBundle(good));
  assert.equal(repeated.knowledgeChecked,undefined);assert.equal(repeated.inserted,0);
  // Even a warm proof cache cannot authenticate altered metadata.
  await assert.rejects(b.importBundle({schema:bundleSchema,records:[variants[3]]}),/learned transformation did not reproduce/);
  const unrelated=a.propose({area:"agent",problem:"Other records",hypothesis:"Not a mathematical identity"}).record;
  const mixed=path.join(root,"mixed");
  writeEvolutionCatalog(mixed,{schema:bundleSchema,records:[record,unrelated]});
  await assert.rejects(b.sync({peer:mixed,scope:"knowledge"}),/unexpected peer record|invalid or unordered peer scan record/);
  assert.equal(b.find({kind:"proposal",limit:0}).total,0);
  withoutPrograms(b);
});
test("local knowledge review and physical retention survive remote replication and explicit recall",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a")),b=openEvolutionStore(path.join(root,"b")),catalog=path.join(root,"catalog");
  const key=await accept(a,0);
  a.publishKnowledge({directory:catalog});
  await b.sync({peer:catalog,scope:"knowledge"});
  b.reviewKnowledge({target:key,state:"discarded",reason:"Local knowledge review"});
  assert.equal(b.publishKnowledge({directory:path.join(root,"inactive")}).selected,0);
  assert.equal(records(b).length,0);
  assert.equal((await b.sync({peer:catalog,scope:"knowledge"})).recordsReceived,0);
  b.retainKnowledge({apply:true});
  assert.throws(()=>b.get(key),/forgotten/);
  assert.equal((await b.sync({peer:catalog,scope:"knowledge"})).recordsReceived,0);
  const restored=await b.importBundle(a.exportBundle(key),{recall:[key]});
  assert.equal(restored.knowledgeChecked,1);
  assert.equal(records(b).length,1);assert.equal(b.get(key).id,key);
});
async function connect(t,{directory,source:code,peers=[],catalog}){
  const client=new Client({name:"distributed-learning",version:"1"});
  const file=path.join(directory+".gs");writeFileSync(file,code);
  const env={...process.env,GS_CODE_EVOLUTION_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_PEERS:JSON.stringify(peers),
    GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG:catalog??""};
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,"--evolution-store",directory],env}));
  t.after(()=>client.close());
  return async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
}
test("configured MCP agents automatically publish accepted knowledge, pull on repair demand, and tolerate a missing peer",async t=>{
  const root=fixture(t),aDir=path.join(root,"first"),bDir=path.join(root,"second"),
    aCatalog=path.join(root,"a-catalog"),bCatalog=path.join(root,"b-catalog");
  const a=await connect(t,{directory:aDir,source:source("private_fn","x:int,k:int","x+1"),catalog:aCatalog});
  const target={function:"private_fn",section:"body",path:[]},node=await a("gs_native_inspect",{expectedRevision:0,target});
  const preview=await a("gs_native_preview",{expectedRevision:0,intendedChanges:["private_fn"],
    goals:["private_fn=(before.result+3)*3"],operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,
      expression:graph(source("private_fn","x:int,k:int","((x+1)+3)*3")).functions[0].body}]});
  const accepted=await a("gs_native_accept",{expectedRevision:0,id:preview.id});
  assert.equal(accepted.learnedKnowledge.publication.status,"published");
  assert.equal(accepted.learnedKnowledge.publication.inserted,1);
  const record=accepted.learnedKnowledge.records[0],published=readEvolutionCatalog(aCatalog).records;
  assert.deepEqual(published.map(r=>r.id),[record]);
  assert.ok(!JSON.stringify(published).includes("private_fn"));
  const url=await serve(t,aCatalog);
  const b=await connect(t,{directory:bDir,source:source("other","q:int,p:int","q*q+10"),
    peers:[path.join(root,"missing"),url],catalog:bCatalog});
  // No guide or sync call precedes this repair.
  const result=await b("gs_native_repair",{expectedRevision:0,goals:["other=(before.result+7)*7"],
    maxCandidates:1,maxIterations:1,maxTopologySteps:1,brief:true});
  assert.equal(result.status,"solution",JSON.stringify(result));assert.equal(result.preview.taskGoals.status,"proven");
  assert.deepEqual(result.knowledgeReuse.selected.learnedSources.map(s=>s.record),[record]);
  const committed=await b("gs_native_accept",{expectedRevision:0,id:result.preview.id});
  assert.equal(committed.learnedKnowledge.status,"reused");
  assert.equal(committed.learnedKnowledge.publication.inserted,0);
  assert.deepEqual(readEvolutionCatalog(bCatalog).records,published);
  // The receiver remains open while the publisher learns a distinct
  // identity. A local miss on the next repair discovers the delta.
  const nextNode=await a("gs_native_inspect",{expectedRevision:1,target});
  const next=await a("gs_native_preview",{expectedRevision:1,intendedChanges:["private_fn"],
    goals:["private_fn=before.result*before.result"],operations:[{kind:"replace-expression",target,expectedNode:nextNode.nodeHash,
      expression:graph(source("private_fn","x:int,k:int","(((x+1)+3)*3)*(((x+1)+3)*3)")).functions[0].body}]});
  const newer=await a("gs_native_accept",{expectedRevision:1,id:next.id});
  const extra=newer.learnedKnowledge.records[0];
  assert.equal(newer.learnedKnowledge.publication.inserted,1);
  const subsequent=await b("gs_native_repair",{expectedRevision:1,goals:["other=before.result*before.result"],
    maxCandidates:1,maxIterations:1,maxTopologySteps:1,brief:true});
  assert.equal(subsequent.status,"solution",JSON.stringify(subsequent));
  assert.deepEqual(subsequent.knowledgeReuse.selected.learnedSources.map(s=>s.record),[extra]);
  assert.equal(readEvolutionCatalog(bCatalog).records.length,2);
  const agenda=await b("gs_evolution_agenda",{limit:0});
  assert.deepEqual(agenda.knowledgeExchange.results.map(r=>r.status),["failed","received"]);
  const third=openEvolutionStore(path.join(root,"third"));
  assert.equal((await third.sync({peer:bCatalog,scope:"knowledge"})).knowledgeChecked,2);
  withoutPrograms(third);
});
