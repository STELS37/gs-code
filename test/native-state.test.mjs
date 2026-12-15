import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNativeState,compileVerifiedNativeState,verifyNativeState,stepNativeState,batchNativeState,planNativeStateBatch,createNativeStateSession} from "../src/native-state.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";

const fixture=fileURLToPath(new URL("../examples/native-ledger-state.json",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const raw=JSON.parse(readFileSync(fixture,"utf8"));
const model=compileNativeState(raw);
const initial={balance:"100",savings:"25",frozen:false};
const request=(revision,operation,args={})=>({expectedRevision:revision,operation,arguments:args});
const copy=()=>structuredClone(raw);
const literal=value=>({op:"literal",value});
const variable=name=>({op:"var",name});
const binary=(op,a,b)=>({op,args:[a,b]});
function temp(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-state-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return path.join(dir,"state.sqlite");
}
test("native state proves invariants and operation guarantees over exact integer states",async()=>{
  const proof=await verifyNativeState(model);
  assert.equal(proof.status,"proven");
  assert.equal(proof.stateSpace,"proven");
  assert.equal(proof.operations.length,3);
  assert.deepEqual(proof.operations.map(o=>o.status),["proven","proven","proven"]);
  assert.deepEqual(proof.operations[0].effects,{reads:["balance","savings","frozen"],writes:["balance","savings"]});
  assert.deepEqual(proof.operations[2].effects,{reads:["balance","savings"],writes:["frozen"]});
  assert.equal(compileNativeState(copy()).modelHash,model.modelHash);
  assert.ok(Object.isFrozen(model.operations[0].updates[0].expression));
});
test("state operations construct atomic updates from guarantees in the existing proof and journal",async t=>{
  const source=[
    "state balance:int; state savings:int; state frozen:bool; state label:text; state history:ints;",
    "invariant before.balance>=0; invariant before.savings>=0;",
    "op transfer(amount:int) requires 0<=arg.amount<=before.balance requires !before.frozen set balance set savings ensures after.balance+arg.amount==before.balance ensures after.balance+after.savings==before.balance+before.savings;",
    "op withdraw(amount:int) requires 0<=arg.amount<=before.savings set savings ensures after.savings+arg.amount==before.savings;",
    "op swap() set balance set savings ensures after.balance==before.savings && after.savings==before.balance;",
    "op freeze(value:bool) set frozen ensures after.frozen==arg.value;",
    "op rename(value:text) set label ensures after.label==arg.value;"
  ].join("\n");
  const explicit=source.replace("set balance set savings ensures after.balance+arg.amount",
    "set balance=before.balance-arg.amount set savings=before.savings+arg.amount ensures after.balance+arg.amount")
    .replace("set savings ensures after.savings+arg.amount","set savings=before.savings-arg.amount ensures after.savings+arg.amount")
    .replace("set balance set savings ensures after.balance==before.savings","set balance=before.savings set savings=before.balance ensures after.balance==before.savings")
    .replace("set frozen ensures","set frozen=arg.value ensures").replace("set label ensures","set label=arg.value ensures");
  const execution=await compileVerifiedNativeState(source,{solver:"native"});
  assert.equal(execution.proof.status,"proven",JSON.stringify(execution.proof.operations));
  assert.deepEqual(execution.optimization.provenOperations,["transfer","withdraw","swap","freeze","rename"]);
  assert.deepEqual(execution.model.operations[0].effects.writes,["balance","savings"]);
  const steps=[
    {operation:"transfer",arguments:{amount:30}},
    {operation:"withdraw",arguments:{amount:10}},
    {operation:"swap",arguments:{}},
    {operation:"rename",arguments:{value:"NEXT"}},
    {operation:"freeze",arguments:{value:true}}
  ];
  const initial={balance:"100",savings:"25",frozen:false,label:"GS",history:["2","8"]},
    expected={balance:"45",savings:"70",frozen:true,label:"NEXT",history:["2","8"]};
  const result=batchNativeState(execution,initial,steps);
  assert.deepEqual(result.after,expected);
  assert.deepEqual(result.after,batchNativeState(explicit,initial,steps).after);
  assert.equal(result.execution.postconditionsEvaluated,0);
  const filename=temp(t),store=openNativeStateStore(filename,execution);
  try{
    store.initialize(initial);
    assert.equal(store.apply({expectedRevision:0,steps}).status,"applied");
    assert.deepEqual(store.snapshot().state,expected);
    const before=store.snapshot();
    assert.equal(store.apply({expectedRevision:1,steps:[
      {operation:"rename",arguments:{value:"BAD"}},
      {operation:"transfer",arguments:{amount:1}}
    ]}).status,"rejected");
    assert.deepEqual(store.snapshot(),before);
  }finally{store.close();}
  const reopened=openNativeStateStore(filename,execution);
  try{assert.deepEqual(reopened.snapshot().state,expected);}finally{reopened.close();}
});

test("constructive state operations preserve nested fields and solve mixed explicit and implicit updates",async()=>{
  const source='state account:record(balance:int,active:bool,name:text); state savings:int; invariant before.account.balance>=0; invariant before.savings>=0; '+
    'op transfer(amount:int) requires 0<=arg.amount<=before.account.balance set account set savings=before.savings+arg.amount ensures after.account.balance+arg.amount==before.account.balance; '+
    'op replace(value:record(balance:int,active:bool,name:text)) requires arg.value.balance>=0 set account ensures after.account==arg.value;';
  const execution=await compileVerifiedNativeState(source,{solver:"native"});
  assert.equal(execution.proof.status,"proven",JSON.stringify(execution.proof.operations));
  const initial={account:{balance:"100",active:true,name:"GS"},savings:"25"};
  assert.deepEqual(stepNativeState(execution,initial,"transfer",{amount:30}).after,
    {account:{balance:"70",active:true,name:"GS"},savings:"55"});
  assert.deepEqual(stepNativeState(execution,initial,"replace",{value:{balance:42,active:false,name:"NEXT"}}).after,
    {account:{balance:"42",active:false,name:"NEXT"},savings:"25"});
  const impossible="state a:int; op change() set a ensures after.a==1 ensures after.a==2;";
  assert.equal((await verifyNativeState(impossible,{solver:"native"})).status,"failed");
  assert.equal(stepNativeState(impossible,{a:0},"change",{}).status,"rejected");
  assert.throws(()=>compileNativeState("state a:int; op change() set a;"),/cannot construct updates/);
  assert.throws(()=>compileNativeState("state a:int; op change() set a set a ensures after.a==1;"),/duplicate update/);
});

test("state transition evaluates all updates from the old state and leaves rejected transitions untouched",()=>{
  const s=createNativeStateSession(model,{balance:"1000000000000000000000",savings:"25",frozen:false});
  const before=s.snapshot();
  const preview=s.preview({...request(0,"transfer",{amount:"40"}),expectedStateHash:before.stateHash});
  assert.equal(preview.status,"ok");
  assert.equal(preview.after.balance,"999999999999999999960");
  assert.equal(preview.after.savings,"65");
  assert.deepEqual(s.snapshot(),before);
  const a=s.apply(request(0,"transfer",{amount:"40"}));
  assert.equal(a.revision,1);
  const swap=s.apply(request(1,"swap"));
  assert.equal(swap.state.balance,"65");
  assert.equal(swap.state.savings,"999999999999999999960");
  const rejected=s.apply(request(2,"transfer",{amount:"66"}));
  assert.equal(rejected.reason,"precondition");
  assert.equal(s.snapshot().revision,2);
  assert.deepEqual(s.snapshot().state,swap.state);
  assert.throws(()=>s.apply(request(1,"swap")),/stale revision/);
  const frozen=s.apply(request(2,"set_frozen",{value:true}));
  assert.equal(frozen.state.frozen,true);
  const locked=s.apply(request(3,"transfer",{amount:1}));
  assert.equal(locked.reason,"precondition");
  assert.equal(s.snapshot().revision,3);
  assert.throws(()=>s.apply({...request(3,"swap"),expectedStateHash:"wrong"}),/stale state fingerprint/);
  assert.throws(()=>createNativeStateSession(model,{balance:-1,savings:0,frozen:false}),/initial state/);
  assert.throws(()=>stepNativeState(model,initial,"transfer",{amount:1.5}),/invalid int/);
});
test("solver identifies a defective transition and reconstructs the exact proposed state",async()=>{
  const broken=copy();
  broken.operations[0].updates[1].expression=binary("add",variable("before.savings"),binary("add",variable("arg.amount"),literal(1)));
  const proof=await verifyNativeState(broken);
  assert.equal(proof.status,"failed");
  const transfer=proof.operations[0],w=transfer.counterexample;
  assert.equal(transfer.status,"failed");
  assert.equal(proof.operations[1].status,"proven");
  assert.equal(BigInt(w.after.balance)+BigInt(w.after.savings),BigInt(w.before.balance)+BigInt(w.before.savings)+1n);
  assert.ok(w.violations.some(v=>v.kind==="postcondition"&&v.index===1));
  const s=createNativeStateSession(broken,w.before),before=s.snapshot();
  const actual=s.apply(request(0,"transfer",w.arguments));
  assert.equal(actual.reason,"guarantee");
  assert.deepEqual(actual.proposed,w.after);
  assert.deepEqual(actual.violations,w.violations);
  assert.deepEqual(s.snapshot(),before);
  const overdraft=copy();overdraft.operations[0].requires.pop();
  const p=await verifyNativeState(overdraft);
  assert.equal(p.status,"failed");
  assert.ok(p.operations[0].counterexample.violations.some(v=>v.kind==="invariant"&&v.index===1));
});
test("state compiler validates binding phases, field types and duplicate assignments",()=>{
  const bad=copy();
  bad.operations[0].requires=[variable("after.frozen")];
  assert.throws(()=>compileNativeState(bad),/unavailable binding/);
  const type=copy();type.operations[0].updates[0].expression=literal(false);
  assert.throws(()=>compileNativeState(type),/incompatible operands/);
  const duplicate=copy();duplicate.operations[0].updates.push(duplicate.operations[0].updates[0]);
  assert.throws(()=>compileNativeState(duplicate),/duplicate update/);
  const wrong=copy();wrong.operations[0].ensures=[variable("arg.amount")];
  assert.throws(()=>compileNativeState(wrong),/contract must be bool/);
});
test("inconsistent or absent guarantees are not reported as proven operations",async()=>{
  const impossible=copy();impossible.invariants.push(literal(false));
  const p=await verifyNativeState(impossible);
  assert.equal(p.status,"failed");assert.equal(p.stateSpace,"unreachable");
  assert.ok(p.operations.every(o=>o.status==="unreachable"));
  const unchecked=copy();unchecked.invariants=[];
  unchecked.operations=unchecked.operations.slice(0,1);
  unchecked.operations[0].ensures=[];
  const u=await verifyNativeState(unchecked);
  assert.equal(u.status,"unchecked");assert.equal(u.operations[0].status,"unchecked");
});
test("durable state writes only changed fields, rejects stale revisions, and reopens exactly",t=>{
  const file=temp(t),a=openNativeStateStore(file,model),b=openNativeStateStore(file,model);
  try{
    const zero=a.initialize(initial);
    assert.equal(zero.revision,0);
    assert.deepEqual(b.snapshot(),zero);
    const p=b.preview(request(0,"transfer",{amount:30}));
    assert.equal(p.status,"ok");assert.deepEqual(a.snapshot(),zero);
    const applied=a.apply(request(0,"transfer",{amount:30}));
    assert.equal(applied.writtenFields,2);
    assert.deepEqual(applied.state,{balance:"70",savings:"55",frozen:false});
    assert.throws(()=>b.apply(request(0,"transfer",{amount:2})),/Stale native runtime revision/);
    const noop=b.apply(request(1,"transfer",{amount:0}));
    assert.equal(noop.writtenFields,0);assert.equal(noop.revision,2);
    const rejected=a.apply(request(2,"transfer",{amount:100}));
    assert.equal(rejected.status,"rejected");assert.equal(rejected.writtenFields,0);
    assert.deepEqual(b.snapshot().state,applied.state);assert.equal(b.snapshot().revision,2);
    const locked=b.apply(request(2,"set_frozen",{value:true}));
    assert.equal(locked.writtenFields,1);assert.equal(locked.revision,3);
  }finally{a.close();b.close();}
  const reopened=openNativeStateStore(file,model);
  try{
    assert.deepEqual(reopened.snapshot().state,{balance:"70",savings:"55",frozen:true});
    assert.equal(reopened.snapshot().revision,3);
  }finally{reopened.close();}
});
test("durable state transaction rolls back all writes on a mid-operation storage error",t=>{
  const file=temp(t),store=openNativeStateStore(file,model);
  try{
    const before=store.initialize(initial);
    const injector=new DatabaseSync(file);
    try{injector.exec("CREATE TRIGGER fixture_failure BEFORE UPDATE ON gs_state_fields WHEN NEW.name='savings' BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");}
    finally{injector.close();}
    assert.throws(()=>store.apply(request(0,"transfer",{amount:10})),/fixture failure/);
    assert.deepEqual(store.snapshot(),before);
  }finally{store.close();}
});
test("durable state detects model mismatches and stored data corruption",t=>{
  const file=temp(t),store=openNativeStateStore(file,model);
  store.initialize(initial);store.close();
  const altered=copy();altered.operations[0].name="send";
  const other=openNativeStateStore(file,altered);
  try{assert.throws(()=>other.snapshot(),/model mismatch/);}finally{other.close();}
  const injector=new DatabaseSync(file);
  try{injector.prepare("UPDATE gs_state_fields SET value=? WHERE name='balance'").run(JSON.stringify("101"));}
  finally{injector.close();}
  const corrupt=openNativeStateStore(file,model);
  try{assert.throws(()=>corrupt.snapshot(),/fingerprint mismatch/);}finally{corrupt.close();}
});
test("standard MCP exposes verified state and atomic transitions from independent processes",async t=>{
  const file=temp(t),store=openNativeStateStore(file,model);store.initialize(initial);
  const client=new Client({name:"native-state-client",version:"1.0.0"});
  const call=async(name,args={},error=false)=>{
    const r=await client.callTool({name,arguments:args});
    if(error){assert.equal(r.isError,true);return r.content;}
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-state",fixture,"--state-store",file]}));
    const names=(await client.listTools()).tools.map(t=>t.name);
    assert.equal(new Set(names).size,names.length);
    for(const name of ["gs_state_describe","gs_state_check","gs_state_snapshot","gs_state_preview","gs_state_apply","gs_state_plan"])
      assert.ok(names.includes(name),name);
    const description=await call("gs_state_describe");
    assert.equal(description.modelHash,model.modelHash);
    assert.deepEqual(description.optimization.provenOperations,["transfer","swap","set_frozen"]);
    assert.equal((await call("gs_state_check")).status,"proven");
    const before=await call("gs_state_snapshot");
    const p=await call("gs_state_preview",request(0,"transfer",{amount:25}));
    assert.equal(p.status,"ok");assert.deepEqual(store.snapshot(),before);
    const applied=await call("gs_state_apply",request(0,"transfer",{amount:25}));
    assert.equal(applied.writtenFields,2);
    assert.equal(store.snapshot().state.balance,"75");
    await call("gs_state_apply",request(0,"swap"),true);
    const frozen=store.apply(request(1,"set_frozen",{value:true}));
    assert.equal(frozen.revision,2);
    const rejected=await call("gs_state_apply",request(2,"transfer",{amount:1}));
    assert.equal(rejected.reason,"precondition");
    assert.equal((await call("gs_state_snapshot")).revision,2);
    const transaction={expectedRevision:2,steps:[
      {operation:"set_frozen",arguments:{value:false}},
      {operation:"transfer",arguments:{amount:5}},
      {operation:"transfer",arguments:{amount:10}}
    ]};
    const schedule=await call("gs_state_plan",{steps:transaction.steps});
    assert.deepEqual(schedule.waves,[[1],[2],[3]]);
    const batch=await call("gs_state_preview",transaction);
    assert.equal(batch.stepsApplied,3);
    assert.equal(store.snapshot().revision,2);
    const committed=await call("gs_state_apply",transaction);
    assert.equal(committed.revision,3);
    assert.equal(committed.stepsApplied,3);
    // The validated SQLite resident state survives the preceding preview.
    assert.equal(committed.execution.invariantsEvaluated,0);
    assert.equal(committed.execution.invariantsProven,4);
    assert.equal(committed.execution.postconditionsEvaluated,0);
    assert.equal(committed.execution.postconditionsProven,7);
    assert.equal(committed.writtenFields,3);
    assert.deepEqual(committed.state,{balance:"60",savings:"65",frozen:false});
    assert.deepEqual(store.snapshot().state,committed.state);
  }finally{await client.close();store.close();}
});

test("compact textual state and structured state share exactly the same semantic model",()=>{
  const text=readFileSync(new URL("../examples/native-ledger-state.gs",import.meta.url),"utf8");
  const parsed=compileNativeState(text);
  assert.deepEqual(parsed,model);
  assert.equal(parsed.modelHash,model.modelHash);
  assert.deepEqual(stepNativeState(parsed,initial,"transfer",{amount:20}),stepNativeState(model,initial,"transfer",{amount:20}));
  assert.throws(()=>compileNativeState(text.replace("set balance = before.balance - arg.amount","set balance = after.balance - arg.amount")),/unknown expression or variable/);
});
const step=(operation,args={})=>({operation,arguments:args});
test("ordered transactions publish only the net state and reject the entire sequence on a failed step",()=>{
  const steps=[step("transfer",{amount:25}),step("swap"),step("swap"),step("set_frozen",{value:true}),step("set_frozen",{value:false})];
  let expected=initial;
  for(const item of steps){
    const next=stepNativeState(model,expected,item.operation,item.arguments);
    assert.equal(next.status,"ok");expected=next.after;
  }
  const result=batchNativeState(model,initial,steps);
  assert.equal(result.stepsApplied,5);
  assert.deepEqual(result.after,expected);
  assert.deepEqual(result.changed.map(v=>v.field),["balance","savings"]);
  assert.deepEqual(result.effects.writes,["balance","savings","frozen"]);
  const s=createNativeStateSession(model,initial),start=s.snapshot();
  assert.equal(s.preview({expectedRevision:0,steps}).status,"ok");
  assert.deepEqual(s.snapshot(),start);
  const bad=s.apply({expectedRevision:0,steps:[step("transfer",{amount:25}),step("transfer",{amount:100})]});
  assert.equal(bad.failedStep,2);
  assert.equal(bad.failedTransition.before.balance,"75");
  assert.deepEqual(s.snapshot(),start);
  const applied=s.apply({expectedRevision:0,steps});
  assert.equal(applied.stepsApplied,5);assert.equal(applied.revision,1);
  assert.deepEqual(applied.state,expected);
  assert.throws(()=>s.apply({expectedRevision:1,steps:[],operation:"swap",arguments:{}}),/not both/);
  assert.throws(()=>s.apply({expectedRevision:1,steps:[]}),/nonempty transaction/);
  assert.throws(()=>s.apply({expectedRevision:0,steps}),/stale revision/);
});
test("batch runtime persists the net changed fields once and rolls back on rejection or storage failure",t=>{
  const file=temp(t),store=openNativeStateStore(file,model);
  try{
    const initialSnapshot=store.initialize(initial);
    const reject=store.apply({expectedRevision:0,steps:[step("transfer",{amount:5}),step("set_frozen",{value:true}),step("swap")]});
    assert.equal(reject.failedStep,3);assert.equal(reject.writtenFields,0);
    assert.deepEqual(store.snapshot(),initialSnapshot);
    const same=store.apply({expectedRevision:0,steps:[step("swap"),step("swap")]});
    assert.equal(same.writtenFields,0);assert.equal(same.stepsApplied,2);assert.equal(same.revision,1);
    assert.deepEqual(same.state,initialSnapshot.state);
    const req={expectedRevision:1,steps:[step("transfer",{amount:10}),step("transfer",{amount:20}),step("set_frozen",{value:true}),step("set_frozen",{value:false})]};
    const preview=store.preview(req);
    assert.equal(preview.stepsApplied,4);
    const applied=store.apply(req);
    assert.equal(applied.writtenFields,2);assert.equal(applied.revision,2);
    assert.deepEqual(applied.state,preview.after);
    assert.throws(()=>store.apply(req),/Stale native runtime revision/);
    const before=store.snapshot(),injector=new DatabaseSync(file);
    try{injector.exec("CREATE TRIGGER fixture_batch_failure BEFORE UPDATE ON gs_state_fields WHEN NEW.name='savings' BEGIN SELECT RAISE(ABORT,'fixture batch failure'); END;");}
    finally{injector.close();}
    assert.throws(()=>store.apply({expectedRevision:2,steps:[step("transfer",{amount:1}),step("transfer",{amount:2})]}),/fixture batch failure/);
    assert.deepEqual(store.snapshot(),before);
  }finally{store.close();}
});

test("state execution reuses untouched invariants and derives exact static hazard waves",()=>{
  const source=[
    "state x:int; state y:int; state z:int;",
    "invariant before.x >= 0; invariant before.y >= 0; invariant before.z >= 0;",
    "op add_x(v:int) requires arg.v >= 0 set x = before.x + arg.v ensures after.x == before.x + arg.v;",
    "op add_y(v:int) requires arg.v >= 0 set y = before.y + arg.v ensures after.y == before.y + arg.v;",
    "op copy_y() set z = before.y ensures after.z == before.y;",
    "op cross() set x = before.z ensures after.x == before.z;",
    "op inspect() ensures after.y >= 0;",
    "op break_y() set y = -1;"
  ].join("\n");
  const m=compileNativeState(source),initial={x:"1",y:"2",z:"3"};
  const steps=[step("add_x",{v:4}),step("add_y",{v:5}),step("copy_y"),step("cross"),step("inspect"),step("add_y",{v:2})];
  const schedule=planNativeStateBatch(m,steps);
  assert.deepEqual(schedule.waves,[[1,2],[3,5],[4,6]]);
  assert.equal(schedule.maxWidth,2);
  let state=initial;
  for(const item of steps)state=stepNativeState(m,state,item.operation,item.arguments).after;
  const batch=batchNativeState(m,initial,steps);
  assert.deepEqual(batch.after,state);
  assert.deepEqual(batch.after,{x:"7",y:"9",z:"7"});
  assert.deepEqual(batch.execution,{invariantsEvaluated:8,invariantsReused:13,invariantsProven:0,postconditionsEvaluated:6,postconditionsProven:0,assignmentEvaluations:5});
  const bad=batchNativeState(m,initial,[step("add_x",{v:4}),step("break_y")]);
  assert.equal(bad.failedStep,2);
  assert.deepEqual(bad.violations,[{kind:"invariant",index:2}]);
  assert.deepEqual(bad.failedTransition.before,{x:"5",y:"2",z:"3"});
  assert.deepEqual(bad.failedTransition.proposed,{x:"5",y:"-1",z:"3"});
  const coupled=compileNativeState(source.replace("invariant before.x >= 0;","invariant before.x >= 0; invariant before.x + before.y <= 100;"));
  assert.deepEqual(planNativeStateBatch(coupled,steps.slice(0,2)).waves,[[1],[2]]);
  const rejected=batchNativeState(coupled,{x:"50",y:"50",z:"0"},[step("add_y",{v:1})]);
  assert.deepEqual(rejected.violations,[{kind:"invariant",index:2}]);
});

test("compile-time evidence discharges only proven runtime guarantees, not input guards",async()=>{
  const text="state x:int; invariant before.x >= 0; "+
    "op add(v:int) requires arg.v >= 0 set x = before.x + arg.v ensures after.x >= before.x; "+
    "op broken() set x = -1; "+
    "op square() set x = before.x * before.x ensures after.x >= 0;";
  const execution=await compileVerifiedNativeState(text,{solver:"native"});
  assert.deepEqual(execution.optimization,{provenOperations:["add"],checkedOperations:["broken","square"]});
  assert.equal(execution.proof.status,"failed");
  assert.equal(execution.proof.operations[2].status,"unknown");
  const start={x:"2"},steps=[step("add",{v:1}),step("square"),step("add",{v:3})];
  const normal=batchNativeState(text,start,steps),fast=batchNativeState(execution,start,steps);
  assert.deepEqual(fast.after,normal.after);
  assert.deepEqual(fast.after,{x:"12"});
  assert.deepEqual(fast.execution,{invariantsEvaluated:2,invariantsReused:0,invariantsProven:2,postconditionsEvaluated:1,postconditionsProven:2,assignmentEvaluations:3});
  const denied=batchNativeState(execution,start,[step("add",{v:-5})]);
  assert.equal(denied.reason,"precondition");
  const invalid=batchNativeState(execution,{x:"-1"},[step("add",{v:1})]);
  assert.equal(invalid.reason,"initial-invariant");
  const broken=batchNativeState(execution,start,[step("add",{v:1}),step("broken")]);
  assert.equal(broken.reason,"guarantee");assert.equal(broken.failedStep,2);
  assert.deepEqual(broken.violations,[{kind:"invariant",index:1}]);
  assert.throws(()=>batchNativeState(execution,start,[step("add",{v:1.25})]),/invalid int/);
  assert.throws(()=>batchNativeState(structuredClone(execution),start,steps),/invalid object/);
  assert.throws(()=>{execution.optimization.provenOperations.push("broken");},TypeError);
  const s=createNativeStateSession(execution,start);
  const accepted=s.apply({expectedRevision:0,steps});
  assert.equal(accepted.execution.postconditionsProven,2);
  const before=s.snapshot();
  assert.equal(s.apply({expectedRevision:1,steps:[step("broken")]}).status,"rejected");
  assert.deepEqual(s.snapshot(),before);
});
test("durable verified execution retains boundary checks, atomicity and exact model identity",async t=>{
  const execution=await compileVerifiedNativeState(model,{solver:"native"});
  const file=temp(t),store=openNativeStateStore(file,execution);
  try{
    const before=store.initialize(initial);
    const steps=[step("transfer",{amount:10}),step("transfer",{amount:20})];
    const a=store.apply({expectedRevision:0,steps});
    assert.equal(a.status,"applied");
    // The established initial state is retained across this transaction.
    assert.equal(a.execution.invariantsEvaluated,0);
    assert.equal(a.execution.invariantsProven,4);
    assert.equal(a.execution.postconditionsEvaluated,0);
    assert.equal(a.execution.postconditionsProven,6);
    assert.equal(a.state.balance,"70");
    const now=store.snapshot();
    const rejected=store.apply({expectedRevision:1,steps:[step("transfer",{amount:1}),step("transfer",{amount:100})]});
    assert.equal(rejected.failedStep,2);
    assert.deepEqual(store.snapshot(),now);
    const modified=copy();modified.operations[0].updates[1].expression=literal(0);
    const other=await compileVerifiedNativeState(modified,{solver:"native"});
    const mismatched=openNativeStateStore(file,other);
    try{assert.throws(()=>mismatched.snapshot(),/model mismatch/);}finally{mismatched.close();}
  }finally{store.close();}
});
