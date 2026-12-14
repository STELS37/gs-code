import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession,nativeEditDelta} from "../src/native-edit-session.mjs";
import {nativeExpressionObjectHash} from "../src/native-expression-graph.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {memorySharedExpressionSchema} from "../src/native-memory-expressions.mjs";

const op=(name,...args)=>({op:name,args}),v=name=>({op:"var",name}),lit=value=>({op:"literal",value});
function constant(start,depth=24){
  let source=String(start),tree=lit(start);
  for(let i=1;i<=depth;i++){
    source="("+source+" + "+(start+i)+")";tree=op("add",tree,lit(start+i));
  }
  return {source,tree};
}
const program=(c)=>compileNative("fn f(x:int)->int ensures result>=x = x+"+c.source+"; fn g(x:int)->int ensures result>=x = x;");
const goal=(c,name="g")=>({function:name,ensures:[op("eq",v("after.result"),op("add",v("arg.x"),c.tree))]});
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-shared-expression-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const config={autoCompact:false,indexCheckpoints:false};
const file=(dir,n)=>path.join(dir,"agent-memory","commits",String(n).padStart(16,"0")+".json");
const physical=(dir,n)=>JSON.parse(readFileSync(file(dir,n),"utf8")).payload;
function refs(payload){return Array.isArray(payload)&&payload[0]===memorySharedExpressionSchema?
  payload[3].filter(n=>typeof n[0]==="string").map(n=>n[0]):[];}
function saveTask(memory,p,revision,raw){
  const definition=compileNativeTask(p,[raw]);
  const id=memory.putTask({revision,baseline:p.semanticHash,goalsHash:definition.goalsHash,goals:definition.goals});
  return {id,definition,record:memory.get(id)};
}

test("goal and handoff share authoritative program roots; verified integration and migration preserve exact logical records",async t=>{
  const dir=fixture(t),project=path.join(dir,"project"),c=constant(1000),p=program(c);
  const store=openNativeStore(project,config);store.initialize(p);
  const session=await createNativeEditSession({store});
  let task,proposal,original;
  try{
    task=await session.defineTask({expectedRevision:0,goals:[goal(c)]});
    const body=p.functions.find(f=>f.name==="f").body,root=nativeExpressionObjectHash(body);
    const subtree=nativeExpressionObjectHash(body.args[1]),target={function:"g",section:"body",path:[]};
    assert.ok(refs(physical(project,1)).includes(subtree));
    const node=await session.inspect({expectedRevision:0,target});
    const preview=await session.preview({expectedRevision:0,taskId:task.taskId,
      operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:body}]});
    assert.equal(preview.taskGoals.status,"proven");
    proposal=preview.handoffId;
    const memory=store.agentMemory();
    assert.ok(refs(physical(project,2)).includes(root));
    original=[...memory.records()];
    assert.equal(original[1].id,proposal);
    assert.equal(original[0].id,task.taskId);
    assert.equal(memory.fragmentStats().expressions.programReferences,2);
    assert.deepEqual(original[1].operations,nativeEditDelta(p,compileNative("fn f(x:int)->int ensures result>=x = x+"+c.source+"; fn g(x:int)->int ensures result>=x = x+"+c.source+";")));
  }finally{await session.close();}
  const destination=path.join(dir,"migrated");
  migrateNativeStore(project,destination);
  for(const location of [project,destination]){
    const current=openNativeStore(location,config);
    try{
      assert.deepEqual([...current.agentMemory().records()],original);
      assert.equal(restoreNativeTask(p,original[0].goals,original[0].goalsHash).goalsHash,task.goalsHash);
    }finally{current.close();}
  }
  const restored=await createNativeEditSession({store:openNativeStore(destination)});
  try{
    const result=await restored.integrate({handoffId:proposal,goalChanges:{activate:[task.taskId]}});
    assert.equal(result.status,"merged",JSON.stringify(result).slice(0,400));
    assert.equal(result.revision,1);
    assert.equal((await restored.activeGoals({})).items[0].taskId,task.taskId);
  }finally{await restored.close();}
});

test("uncommitted expression vertices share across handoff and task kinds in both directions",t=>{
  const dir=fixture(t),project=path.join(dir,"project"),p=program(constant(10,1)),c=constant(3000),d=constant(5000);
  const store=openNativeStore(project,config);store.initialize(p);
  try{
    const memory=store.agentMemory(),candidate=program(c);
    const delta=nativeEditDelta(p,candidate);
    const a=memory.putHandoff({revision:0,baseline:p.semanticHash,candidate:candidate.semanticHash,operations:delta});
    const b=saveTask(memory,p,0,goal(c));
    const second=physical(project,2);
    assert.equal(second[0],memorySharedExpressionSchema);
    assert.ok(second[3].some(n=>Array.isArray(n[0])&&n[0][0]===1));
    const third=saveTask(memory,p,0,goal(d));
    const another=program(d),nextDelta=nativeEditDelta(p,another);
    const fourth=memory.putHandoff({revision:0,baseline:p.semanticHash,candidate:another.semanticHash,operations:nextDelta});
    const payload=physical(project,4);
    assert.equal(payload[0],memorySharedExpressionSchema);
    assert.ok(payload[3].some(n=>Array.isArray(n[0])&&n[0][0]===3));
    assert.equal(memory.get(a).id,a);assert.deepEqual(memory.get(b.id),b.record);
    assert.deepEqual(memory.get(third.id),third.record);assert.deepEqual(memory.get(fourth).operations,nextDelta);
    assert.ok(memory.fragmentStats().expressions.packedOperations>0);
  }finally{store.close();}
  const reopened=openNativeStore(project,config);
  try{assert.equal(reopened.agentMemory().list().total,4);assert.equal([...reopened.agentMemory().records()].length,4);}
  finally{reopened.close();}
});

test("a program reference is constrained to the owning historical revision, including every child",t=>{
  const dir=fixture(t),project=path.join(dir,"project"),a=constant(1000),b=constant(6000),p=program(a),later=program(b);
  let store=openNativeStore(project,config);store.initialize(p);store.commit(0,later);
  try{
    const memory=store.agentMemory();
    const old=saveTask(memory,p,0,goal(a));
    const futureHash=nativeExpressionObjectHash(later.functions[0].body.args[1]);
    assert.ok(refs(physical(project,1)).length);
    // Even though the later body is already committed, a task anchored to
    // genesis cannot select its newly introduced objects.
    const historic=saveTask(memory,p,0,goal(b));
    assert.ok(!refs(physical(project,2)).includes(futureHash));
    assert.deepEqual(memory.get(old.id),old.record);
    assert.deepEqual(memory.get(historic.id),historic.record);
  }finally{store.close();}
  const name=file(project,1),entry=JSON.parse(readFileSync(name,"utf8")),{recordHash,...body}=entry;
  const futureHash=nativeExpressionObjectHash(later.functions[0].body.args[1]);
  body.payload[3].find(n=>typeof n[0]==="string")[0]=futureHash;
  writeFileSync(name,JSON.stringify({...body,recordHash:hashObject(body)}));
  store=openNativeStore(project,config);
  try{assert.throws(()=>store.agentMemory().list(),/Missing native object/);}finally{store.close();}
});

test("shared references verify kind and canonical content before reconstructing a record",t=>{
  const dir=fixture(t),project=path.join(dir,"project"),c=constant(1000),p=program(c);
  let store=openNativeStore(project,config);const saved=store.initialize(p);
  try{saveTask(store.agentMemory(),p,0,goal(c));}finally{store.close();}
  const name=file(project,1),entry=JSON.parse(readFileSync(name,"utf8"));
  for(const replacement of [saved.root,hashObject("absent")]){
    const {recordHash,...body}=structuredClone(entry);
    body.payload[3].find(n=>typeof n[0]==="string")[0]=replacement;
    writeFileSync(name,JSON.stringify({...body,recordHash:hashObject(body)}));
    store=openNativeStore(project,config);
    try{assert.throws(()=>store.agentMemory().list(),/Native object kind mismatch|Missing native object/);}finally{store.close();}
  }
});

test("ordinary program history is independent of the agent-memory journal",t=>{
  const dir=fixture(t),project=path.join(dir,"project"),c=constant(1000),p=program(c);
  let store=openNativeStore(project,config);store.initialize(p);
  try{saveTask(store.agentMemory(),p,0,goal(c));}finally{store.close();}
  rmSync(path.join(project,"agent-memory"),{recursive:true});
  store=openNativeStore(project,config);
  try{assert.deepEqual(store.head().program,p);assert.equal(store.commit(0,program(constant(5000))).revision,1);}
  finally{store.close();}
});

test("shared historical roots remain readable and publishable after program index recovery",t=>{
  const dir=fixture(t),project=path.join(dir,"project"),c=constant(1000,48),initial=program(c);
  const settings={autoCompact:true,indexCheckpointMinRecords:32,indexCheckpointMaxRatio:1};
  let store=openNativeStore(project,settings);store.initialize(initial);
  for(let revision=1;revision<=64;revision++)store.commit(revision-1,program(constant(4000+revision*2,4)));
  store.close();
  store=openNativeStore(project,settings);
  try{assert.equal(store.storage().programIndex.recovery.status,"created");}finally{store.close();}
  store=openNativeStore(project,settings);
  let original;
  try{
    const before=store.storage().programIndex;
    assert.equal(before.recovery.status,"reused");assert.equal(before.lastReplay.records,0);
    // The genesis expression is no longer in the head. The reference
    // must resolve through the recovered historical object location.
    const memory=store.agentMemory(),saved=saveTask(memory,initial,0,goal(c));
    original=saved.record;
    assert.equal(memory.fragmentStats().expressions.programReferences,1);
    assert.deepEqual(memory.get(saved.id),saved.record);
    assert.equal(store.stats().headRevision,64);
  }finally{store.close();}
  store=openNativeStore(project,settings);
  try{
    assert.deepEqual(store.agentMemory().get(original.id),original);
    assert.equal(store.checkout(0).program.semanticHash,initial.semanticHash);
  }finally{store.close();}
});
