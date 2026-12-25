import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeAgentMemory,nativeTaskId} from "../src/native-program-journal.mjs";
import {openNativeStore,migrateNativeStore} from "../src/native-state.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {nativeExpressionObjectHash} from "../src/native-expression-graph.mjs";
import {memoryExpressionSchema} from "../src/native-program-journal.mjs";

const op=(name,...args)=>({op:name,args}),variable=name=>({op:"var",name}),lit=value=>({op:"literal",value});
const program=compileNative("fn f(x:int)->int = x; fn g(x:int)->int = x; fn h(x:int)->int = x;");
const identity=hashObject("memory-expression-tests");
const options={projectIdentity:identity,revisionHash:()=>program.semanticHash,autoCompact:false,indexCheckpoints:false};
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-memory-expression-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const file=(dir,n)=>path.join(dir,"commits",String(n).padStart(16,"0")+".json");
function goal(n,name="f",compact=false){
  let rhs=variable("arg.x");
  for(let i=0;i<(compact?12:18);i++)rhs=compact?op("add",rhs,rhs):op("add",rhs,lit(i+1));
  return {function:name,ensures:[op("eq",variable("after.result"),op("add",rhs,lit(n)))]};
}
function record(revision,goals){
  const task=compileNativeTask(program,goals);
  return {kind:"task",id:nativeTaskId(revision,task.baseline,task.goalsHash),revision,baseline:task.baseline,
    goalsHash:task.goalsHash,goals:task.goals};
}
function physical(dir,revision){return JSON.parse(readFileSync(file(dir,revision),"utf8")).payload;}

test("different tree goals reuse canonical typed vertices from a legacy record, preserving all logical identities",t=>{
  const dir=fixture(t),records=[record(0,[goal(1)]),record(1,[goal(2,"g")]),record(2,[goal(2,"g")])];
  assert.ok(records.every(r=>!r.goals[0].graph));
  let memory=openNativeAgentMemory(dir,{...options,deduplicateExpressions:false});
  try{memory.putTask(records[0]);}finally{memory.close();}
  memory=openNativeAgentMemory(dir,options);
  try{
    memory.putTask(records[1]);memory.putTask(records[2]);
    const pooled=physical(dir,2);
    assert.equal(pooled[0],memoryExpressionSchema);
    const refs=pooled[3].filter(n=>Array.isArray(n[0]));
    assert.ok(refs.length>=2&&refs.length<8);
    assert.ok(refs.every(n=>n[0][0]===1&&n[0][1]===0));
    const whole=physical(dir,3);
    assert.equal(whole[0],"gs-code/native-memory-fragments-v1");
    assert.deepEqual(whole[1].goals,[[2,0]]);
    assert.deepEqual([...memory.records()],records);
    const stats=memory.fragmentStats();
    assert.ok(stats.expressions.reusedNodes>=2);
    assert.equal(stats.expressions.pooledRecords,1);
    assert.equal(stats.references,1);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,options);
  try{
    for(const r of records){
      const actual=memory.get(r.id);
      assert.deepEqual(actual,r);
      assert.equal(restoreNativeTask(program,actual.goals,actual.goalsHash).goalsHash,r.goalsHash);
    }
    const iterator=memory.records(),first=iterator.next().value;
    first.goals[0].ensures[0].args[0].name="mutated";
    assert.deepEqual(iterator.next().value,records[1]);iterator.return();
  }finally{memory.close();}
});

test("graph-local ordinals are remapped losslessly; same fields with different children remain different semantic vertices",t=>{
  const dir=fixture(t),records=[record(0,[goal(1,"f",true)]),record(1,[goal(2,"g",true),goal(3,"h",true)])];
  assert.ok(records.every(r=>r.goals.every(g=>g.graph)));
  const memory=openNativeAgentMemory(dir,options);
  try{
    for(const r of records)memory.putTask(r);
    const payload=physical(dir,2);
    assert.equal(payload[0],memoryExpressionSchema);
    assert.ok(payload[1].goals.every(g=>g[0]==="g"));
    assert.ok(payload[3].some(n=>Array.isArray(n[0])));
    assert.deepEqual([...memory.records()],records);
    const graphs=memory.get(records[1].id).goals.map(g=>g.graph);
    assert.notDeepEqual(graphs[0],graphs[1]);
    assert.equal(restoreNativeTask(program,records[1].goals,records[1].goalsHash).goalsHash,records[1].goalsHash);
    const stats=memory.fragmentStats();
    assert.ok(stats.expressions.uniqueNodes>12);
    assert.ok(stats.expressions.reusedNodes>0);
    const common=records[0].goals[0].graph.nodes.find(n=>n.op==="var"&&n.name==="arg.x");
    assert.equal(nativeExpressionObjectHash(common),hashObject({kind:"expression",...common}));
  }finally{memory.close();}
});

test("local pool and backward references are validated before accepting any reconstructed record",t=>{
  const dir=fixture(t),a=record(0,[goal(1)]),b=record(1,[goal(2,"g")]);
  let memory=openNativeAgentMemory(dir,options);
  try{memory.putTask(a);memory.putTask(b);}finally{memory.close();}
  const name=file(dir,2),original=JSON.parse(readFileSync(name,"utf8"));
  assert.equal(original.payload[0],memoryExpressionSchema);
  const mutate=change=>{
    const entry=structuredClone(original),{recordHash,...body}=entry;
    change(body.payload);
    writeFileSync(name,JSON.stringify({...body,recordHash:hashObject(body)}));
    const m=openNativeAgentMemory(dir,options);
    try{assert.throws(()=>m.list(),/backward node reference|node reference must address|missing referenced node|pool child reference|logical record fingerprint mismatch/);}
    finally{m.close();}
  };
  mutate(payload=>{const node=payload[3].find(n=>Array.isArray(n[0]));node[0][0]=2;});
  mutate(payload=>{const node=payload[3].find(n=>Array.isArray(n[0]));node[0][2]=99999;});
  mutate(payload=>{const node=payload[3].find(n=>n.length===2);node[1][0]=payload[3].length;});
  mutate(payload=>{const node=payload[3].find(n=>Array.isArray(n[0])&&n[0][2]!==0);node[0][2]=0;});
});

test("expression dictionary survives sealed index recovery, new appends, and independent writer races",async t=>{
  const dir=fixture(t),config={...options,autoCompact:true,indexCheckpoints:true,indexCheckpointMinRecords:32,indexCheckpointMaxRatio:1};
  const records=Array.from({length:38},(_,i)=>record(i,[goal(i+1,i%2?"f":"g")]));
  let memory=openNativeAgentMemory(dir,config);
  try{for(const r of records.slice(0,32))memory.putTask(r);}finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  let stats;
  try{
    assert.equal(memory.list().total,32);
    stats=memory.fragmentStats();
    assert.equal(stats.indexRecovery.status,"created",JSON.stringify(stats));
    assert.ok(stats.expressions.reusedNodes>=60);
  }finally{memory.close();}
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,32);
    assert.equal(memory.fragmentStats().lastReplay.records,0);
    assert.deepEqual(memory.fragmentStats().expressions,stats.expressions);
  }finally{memory.close();}
  const module=new URL("../src/native-agent-memory.mjs",import.meta.url).href;
  const code="import {openNativeAgentMemory} from "+JSON.stringify(module)+";\n"+`
const [dir,projectIdentity,baseline,raw]=process.argv.slice(1);
const m=openNativeAgentMemory(dir,{projectIdentity,revisionHash:()=>baseline,indexCheckpointMinRecords:32});
try{console.log(m.putTask(JSON.parse(raw)));}finally{m.close();}
`;
  const exec=promisify(execFile),results=await Promise.all(records.slice(32).map(r=>
    exec(process.execPath,["--input-type=module","-e",code,dir,identity,program.semanticHash,JSON.stringify(r)])));
  assert.deepEqual(results.map(r=>r.stdout.trim()),records.slice(32).map(r=>r.id));
  memory=openNativeAgentMemory(dir,config);
  try{
    assert.equal(memory.list().total,38);
    assert.equal(memory.fragmentStats().lastReplay.records,6);
    for(const r of records)assert.deepEqual(memory.get(r.id),r);
  }finally{memory.close();}
});

test("logical migration and verified composition retain exact goals using a shared typed expression pool",async t=>{
  const dir=fixture(t),project=path.join(dir,"project"),store=openNativeStore(project);
  const initial=compileNative("fn f(x:int)->int ensures result>=x = x; fn g(x:int)->int ensures result>=x = x;");
  store.initialize(initial);
  const session=await createNativeEditSession({store});
  let tasks=[],proposals=[];
  try{
    for(const name of ["f","g"]){
      // A long chain of exact additions is the same mathematical relation
      // in both tasks, but the function identities are deliberately distinct.
      const raw=goal(1,name),definition=await session.defineTask({expectedRevision:0,goals:[raw]});
      tasks.push(definition);
      const target={function:name,section:"body",path:[]};
      const node=await session.inspect({expectedRevision:0,target});
      const preview=await session.preview({expectedRevision:0,taskId:definition.taskId,
        operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:op("add",variable("x"),lit(172))}]});
      assert.equal(preview.taskGoals.status,"proven");proposals.push(preview.handoffId);
    }
    assert.ok((await session.storage({})).agentFragments.expressions.pooledRecords>0);
  }finally{await session.close();}
  const destination=path.join(dir,"migrated");migrateNativeStore(project,destination);
  const a=openNativeStore(project),b=openNativeStore(destination);
  try{assert.deepEqual([...a.agentMemory().records()],[...b.agentMemory().records()]);}
  finally{a.close();b.close();}
  const restored=await createNativeEditSession({store:openNativeStore(destination)});
  try{
    const result=await restored.compose({handoffIds:proposals,goalChanges:{activate:[tasks[0].taskId]}});
    assert.equal(result.status,"composed",JSON.stringify(result));
    assert.equal(result.revision,1);
    assert.ok(result.taskGoals.every(g=>g.status==="proven"));
    assert.equal((await restored.activeGoals({})).items[0].taskId,tasks[0].taskId);
  }finally{await restored.close();}
});

test("canonical roots can share dependencies across many revisions without storing intermediate aliases",t=>{
  const dir=fixture(t),memory=openNativeAgentMemory(dir,options),records=[];
  let shared=variable("arg.x");
  for(let i=0;i<16;i++)shared=op("add",shared,lit(i+1));
  try{
    for(let i=0;i<48;i++){
      shared=op("add",shared,lit(i+100));
      const r=record(i,[{function:"f",ensures:[op("eq",variable("after.result"),shared)]}]);
      records.push(r);memory.putTask(r);
    }
    const last=physical(dir,48);
    assert.equal(last[0],memoryExpressionSchema);
    assert.ok(last[3].some(n=>Array.isArray(n[0])&&n[0][0]===47&&n[0][1]===-1));
    assert.ok(last[3].length<8);
  }finally{memory.close();}
  const reopened=openNativeAgentMemory(dir,options);
  try{
    assert.deepEqual(reopened.get(records.at(-1).id),records.at(-1));
    assert.deepEqual([...reopened.records()],records);
  }finally{reopened.close();}
});

test("publication cache never treats mutable caller data as an authoritative historical source",t=>{
  const dir=fixture(t),memory=openNativeAgentMemory(dir,options);
  const records=Array.from({length:4},(_,i)=>record(i,[goal(i+1,"f")]));
  try{
    const mutable=structuredClone(records[0]);memory.putTask(mutable);
    mutable.goals[0].ensures[0].args[0].name="corrupted-after-commit";
    const second=structuredClone(records[1]);memory.putTask(second);
    second.goals[0].ensures[0].args[0].name="also-mutated";
    for(const r of records.slice(2))memory.putTask(r);
    assert.deepEqual([...memory.records()],records);
  }finally{memory.close();}
});
