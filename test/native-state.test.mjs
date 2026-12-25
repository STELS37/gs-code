import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNativeState,compileVerifiedNativeState,verifyNativeState,stepNativeState,batchNativeState,planNativeStateBatch,createNativeStateSession} from "../src/native-state.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";

const fixture=fileURLToPath(new URL("../examples/native-ledger-state.json",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const raw=JSON.parse(readFileSync(fixture,"utf8"));
const model=compileNativeState(raw);
const initial={balance:"100",savings:"25",frozen:false};
const request=(revision,operation,args={})=>({expectedRevision:revision,operation,arguments:args});
test("source defaults initialize direct state sessions, CLI and independent MCP clients",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-state-genesis-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source="state count:int = 2+3; invariant before.count>=0; op add(n:int) requires arg.n>=0 set count=before.count+arg.n;";
  const memory=createNativeStateSession(source);
  assert.equal(memory.snapshot().state.count,"5");
  const file=path.join(dir,"source.gs"),db=path.join(dir,"state.sqlite"),cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  writeFileSync(file,source);
  const init=JSON.parse(execFileSync(process.execPath,[cli,"native-state-init",file,db],{encoding:"utf8"}));
  assert.equal(init.state.count,"5");
  const client=new Client({name:"source-genesis-test",version:"1"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  const journal=path.join(dir,"journal");
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-state",file,"--state-store",journal]}));
    const before=await call("gs_state_snapshot");
    assert.equal(before.state.count,"5");
    assert.equal((await call("gs_state_apply",request(0,"add",{n:7}))).revision,1);
    assert.equal((await call("gs_state_snapshot")).state.count,"12");
  }finally{await client.close();}
  const store=openNativeStateStore(journal,source);
  try{assert.equal(store.snapshot().state.count,"12");}finally{store.close();}
});
test("typed local definitions share the lazy demand cache and preserve proof and authority semantics",async()=>{
  const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value}),binary=(op,a,b)=>({op,args:[a,b]});
  const definition={
    schema:"gs-code/native-state-v1",fields:[{name:"secret",type:"int"},{name:"out",type:"int"}],invariants:[],
    operations:[{name:"choose",parameters:[{name:"use",type:"bool"}],requires:[],
      locals:[{name:"square",type:"int",expression:binary("mul",variable("before.secret"),variable("before.secret"))},
        {name:"chosen",type:"int",expression:{op:"if",args:[variable("arg.use"),variable("local.square"),literal("0")]}}],
      updates:[{field:"out",expression:variable("local.chosen")}],
      ensures:[binary("eq",variable("after.out"),variable("local.chosen"))]}]};
  const model=compileNativeState(definition),initial={secret:"123456789012345678901234567890",out:"0"};
  const run=(use,input=model)=>batchNativeState(input,initial,[{operation:"choose",arguments:{use}}]);
  const no=run(false),yes=run(true);
  assert.equal(no.after.out,"0");assert.equal(no.execution.localEvaluations,1);
  assert.equal(yes.after.out,String(BigInt(initial.secret)**2n));assert.equal(yes.execution.localEvaluations,2);
  const authority=(await import("../src/native-state.mjs")).compileNativeStateAuthority(model,{read:[],write:["out"]});
  assert.throws(()=>authority.admit(["choose"]),/outside the supplied authority/);
  const verified=await compileVerifiedNativeState(model,{solver:"native",proofSpace:false});
  // Nonlinear conditional domains may remain undecided. They must keep
  // their runtime obligations rather than obtain evidence from the local
  // evaluator alone. A proven result may discharge those obligations.
  const status=verified.proof.operations[0].status;
  assert.ok(["proven","unknown"].includes(status));
  const replay=run(true,verified);
  assert.deepEqual(replay.after,yes.after);
  assert.equal(replay.execution.postconditionsEvaluated,status==="unknown"?1:0);
  assert.equal(replay.execution.postconditionsProven,status==="proven"?1:0);
  // A demand interval cannot cover an unrelated definition merely
  // because its declaration happens to lie between required coordinates.
  const sparse=structuredClone(definition);
  sparse.operations[0].locals=[
    {name:"one",type:"int",expression:binary("add",variable("before.out"),literal("1"))},
    {name:"unrelated",type:"int",expression:binary("mul",variable("before.secret"),variable("before.secret"))},
    {name:"chosen",type:"int",expression:binary("add",variable("local.one"),literal("1"))}
  ];
  const sparseResult=run(false,compileNativeState(sparse));
  assert.equal(sparseResult.after.out,"2");
  assert.equal(sparseResult.execution.localEvaluations,2);
  const invalid=structuredClone(definition);
  invalid.operations[0].locals[0].expression=variable("local.chosen");
  assert.throws(()=>compileNativeState(invalid),/unavailable binding/);
  const bad=structuredClone(definition);
  bad.operations[0].locals[0].expression=variable("after.out");
  assert.throws(()=>compileNativeState(bad),/unavailable binding/);
  // The proof witness must reconstruct the actual transition with the
  // compiler-owned local coordinates, not arbitrary free intermediate data.
  const broken={schema:"gs-code/native-state-v1",fields:[{name:"x",type:"int"}],invariants:[],operations:[{
    name:"bad",parameters:[],requires:[],locals:[{name:"next",type:"int",expression:binary("add",variable("before.x"),literal("1"))}],
    updates:[{field:"x",expression:variable("local.next")}],ensures:[binary("lt",variable("after.x"),variable("before.x"))]}]};
  const correct=structuredClone(broken);
  correct.operations[0].ensures[0].op="gt";
  assert.equal((await verifyNativeState(correct,{solver:"native",proofSpace:false})).operations[0].status,"proven");
  const report=await verifyNativeState(broken,{solver:"native",proofSpace:false});
  assert.equal(report.operations[0].status,"failed");
  const witness=report.operations[0].counterexample;
  assert.equal(witness.after.x,String(BigInt(witness.before.x)+1n));
});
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

test("state write inference constructs only referenced next coordinates and shares explicit model identity",async()=>{
  const prefix="state balance:int; state savings:int; state frozen:bool; state note:text; "+
    "invariant before.balance>=0; invariant before.savings>=0; ";
  const operation="op transfer(amount:int) requires 0<=arg.amount<=before.balance requires !before.frozen ";
  const guarantees=" ensures after.balance+arg.amount==before.balance "+
    "ensures after.balance+after.savings==before.balance+before.savings "+
    "ensures after.frozen==before.frozen;";
  const inferred=prefix+operation+"set *"+guarantees;
  const named=prefix+operation+"set balance set savings"+guarantees;
  const a=compileNativeState(inferred),b=compileNativeState(named);
  assert.deepEqual(a,b);
  assert.deepEqual(a.operations[0].effects.writes,["balance","savings"]);
  const execution=await compileVerifiedNativeState(a,{solver:"native",proofSpace:false});
  assert.equal(execution.proof.status,"proven");
  const initial={balance:(2n**150n).toString(),savings:"25",frozen:false,note:"unchanged"};
  const amount=(2n**100n).toString();
  const applied=stepNativeState(execution,initial,"transfer",{amount});
  assert.deepEqual(applied.after,{balance:(2n**150n-2n**100n).toString(),savings:(25n+2n**100n).toString(),frozen:false,note:"unchanged"});
  assert.equal(stepNativeState(execution,{...initial,frozen:true},"transfer",{amount:1}).status,"rejected");
  const noop=compileNativeState("state x:int; state y:int; op observe() set * ensures after.x==before.x;");
  assert.deepEqual(noop.operations[0].updates,[]);
  assert.deepEqual(noop.operations[0].effects.writes,[]);
  assert.equal(compileNativeState("state x:int; state y:int; op observe() set *;").modelHash,
    compileNativeState("state x:int; state y:int; op observe();").modelHash);
  assert.throws(()=>compileNativeState("state x:int; op bad() set * set * ensures after.x==1;"),/duplicate inferred update/);
  const impossible="state x:int; op bad() set * ensures after.x==1 ensures after.x==2;";
  assert.equal((await verifyNativeState(impossible,{solver:"native"})).status,"failed");
  assert.equal(stepNativeState(impossible,{x:0},"bad",{}).status,"rejected");
});

test("state write inference composes mixed explicit and structured result equations",async()=>{
  const source="state account:record(balance:int,active:bool,name:text); state savings:int; state untouched:ints; "+
    "invariant before.account.balance>=0; invariant before.savings>=0; "+
    "op transfer(amount:int) requires 0<=arg.amount<=before.account.balance "+
    "set * set savings=before.savings+arg.amount ensures after.account.balance+arg.amount==before.account.balance;";
  const execution=await compileVerifiedNativeState(source,{solver:"native",proofSpace:false});
  assert.equal(execution.proof.status,"proven");
  assert.deepEqual(execution.model.operations[0].effects.writes,["account","savings"]);
  assert.deepEqual(stepNativeState(execution,{account:{balance:"100",active:true,name:"GS"},savings:"25",untouched:["1","2"]},"transfer",{amount:30}).after,
    {account:{balance:"70",active:true,name:"GS"},savings:"55",untouched:["1","2"]});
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
test("independent invariant domains preserve obligation identities and reuse only established evidence",async t=>{
  const directory=path.dirname(temp(t)),cache=path.join(directory,"proof-cache"),
    options={solver:"native",proofCacheDir:cache,proofSpace:false,knowledge:false},
    source=(count,edit=-1,reverse=false)=>{
      const indices=Array.from({length:count},(_,i)=>i),order=reverse?indices.slice().reverse():indices;
      return order.map(i=>"state f"+i+":int="+i+";").join(" ")+
        order.map(i=>"invariant before.f"+i+">="+i+";").join(" ")+
        indices.map(i=>"op add"+i+"(d:int) requires arg.d>=0 set f"+i+"=before.f"+i+"+arg.d"+(i===edit?"+1":"")+
          " ensures after.f"+i+">=before.f"+i+";").join(" ");
    };
  const first=await verifyNativeState(source(32),options);
  assert.equal(first.status,"proven");assert.equal(first.checked,64);
  assert.equal(first.proofScopes.domainCount,32);assert.equal(first.proofScopes.denseMaterialized,false);
  assert.equal(first.proofScopes.scopedParameters,128);
  assert.equal(first.proofScopes.fullParameters,2112);
  assert.ok(first.operations.every(o=>o.proofScope.fields.length===1));
  const expanded=await verifyNativeState(source(33,-1,true),options);
  assert.equal(expanded.status,"proven");assert.equal(expanded.checked,2);assert.equal(expanded.reused,64);
  assert.equal(expanded.persistent.hits,64);
  assert.deepEqual(expanded.operations.slice(0,32).map(o=>o.proofHash),first.operations.map(o=>o.proofHash));
  const changed=await verifyNativeState(source(33,17),options);
  assert.equal(changed.status,"proven");assert.equal(changed.checked,1);assert.equal(changed.reused,65);
  assert.deepEqual(changed.operations.filter((o,i)=>o.proofHash!==expanded.operations[i].proofHash).map(o=>o.name),["add17"]);
  const verified=await compileVerifiedNativeState(source(33,17),options);
  assert.equal(verified.proof.checked,0);assert.equal(verified.proof.reused,66);
  const initial=Object.fromEntries(Array.from({length:33},(_,i)=>["f"+i,String(i)])),
    receipt=batchNativeState(verified,initial,[{operation:"add17",arguments:{d:"5"}}]);
  assert.equal(receipt.after.f17,"23");assert.equal(receipt.execution.postconditionsEvaluated,0);
  assert.equal(receipt.execution.postconditionsProven,1);
});

test("proof scope closes shared invariant chains and extends a local counterexample to the original state",async()=>{
  const options={solver:"native",proofSpace:false},fields=
    "state a:int; state b:int; state c:int; state d:int; state note:text; ",
    invariants="invariant before.a>=0; invariant before.b>=before.a; invariant before.c>=before.b; invariant before.d>=7;",
    operations="op inc() set a=before.a+1; op stable() set d=before.d+1; op observe() ensures after.note==before.note;";
  const p=await verifyNativeState(fields+invariants+operations,options);
  assert.equal(p.stateSpace,"proven");assert.equal(p.status,"failed");
  const [bad,stable,observe]=p.operations;
  assert.deepEqual(bad.proofScope.fields,["a","b","c"]);
  assert.equal(bad.proofScope.invariantCount,3);assert.equal(bad.status,"failed");
  assert.deepEqual(stable.proofScope.fields,["d"]);assert.equal(stable.status,"proven");
  assert.deepEqual(observe.proofScope.fields,["note"]);assert.equal(observe.status,"proven");
  assert.ok(BigInt(bad.counterexample.before.d)>=7n);assert.equal(bad.counterexample.before.note,"");
  assert.equal(bad.counterexample.before.d,bad.counterexample.after.d);
  assert.deepEqual(bad.counterexample.violations,[{kind:"invariant",index:2}]);
  assert.equal(p.proofScopes.fallback,undefined);
  const reordered=await verifyNativeState(fields+"invariant before.d>=7; invariant before.c>=before.b; invariant before.b>=before.a; invariant before.a>=0;"+operations,options);
  assert.deepEqual(reordered.operations.map(o=>o.proofHash),p.operations.map(o=>o.proofHash));
  assert.deepEqual(reordered.operations[0].counterexample.violations,[{kind:"invariant",index:3}]);
  const connected=await verifyNativeState(fields+invariants+" invariant before.d>=before.c;"+operations,options);
  assert.deepEqual(connected.operations[0].proofScope.fields,["a","b","c","d"]);
  assert.deepEqual(connected.operations[1].proofScope.fields,["a","b","c","d"]);
  assert.notEqual(connected.operations[0].proofHash,bad.proofHash);
  assert.notEqual(connected.operations[1].proofHash,stable.proofHash);
  assert.equal(connected.operations[2].proofHash,observe.proofHash);
  const impossible=await verifyNativeState(fields+invariants+" invariant before.d<7;"+operations,options);
  assert.equal(impossible.stateSpace,"unreachable");
  assert.equal(impossible.proofScopes.fallback,"global-domain-not-established");
  assert.equal(impossible.proofScopes.denseMaterialized,true);
  assert.ok(impossible.operations.every(o=>o.status==="unreachable"));
  const constant=await verifyNativeState(fields+invariants+" invariant false;"+operations,options);
  assert.equal(constant.stateSpace,"unreachable");assert.equal(constant.status,"failed");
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
  assert.deepEqual(batch.execution,{invariantsEvaluated:8,invariantsReused:13,invariantsProven:0,postconditionsEvaluated:6,postconditionsProven:0,assignmentEvaluations:5,preconditionsEvaluated:3,preconditionsReused:0,preconditionAtomsReused:0});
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

test("compile-time evidence discharges proven guarantees and retains unproved input guards",async()=>{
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
  assert.deepEqual(fast.execution,{invariantsEvaluated:2,invariantsReused:0,invariantsProven:2,postconditionsEvaluated:1,postconditionsProven:2,assignmentEvaluations:3,preconditionsEvaluated:2,preconditionsReused:0,preconditionAtomsReused:0});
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

test("MCP scoped state access shares the compiler authority and receipt boundary",async t=>{
  const file=temp(t),store=openNativeStateStore(file,model);store.initialize(initial);
  const client=new Client({name:"native-scoped-state-client",version:"1.0.0"});
  const child=[
    'import {readFileSync} from "node:fs";',
    'import {serveZeroDepCompatStdio as serveStdio} from '+JSON.stringify(new URL("../src/zero-dep-mcp.mjs",import.meta.url).href)+';',
    'import {compileNativeState} from '+JSON.stringify(new URL("../src/native-state.mjs",import.meta.url).href)+';',
    'import {openNativeStateStore} from '+JSON.stringify(new URL("../src/native-state-store.mjs",import.meta.url).href)+';',
    'import {createNativeStateMcpServer} from '+JSON.stringify(new URL("../src/native-state-mcp.mjs",import.meta.url).href)+';',
    'const model=compileNativeState(readFileSync('+JSON.stringify(fixture)+',"utf8"));',
    'const store=openNativeStateStore('+JSON.stringify(file)+',model);',
    'await serveStdio(()=>createNativeStateMcpServer(model,store,{grant:{read:["frozen"],write:["frozen"]}}));'
  ].join("\n");
  const call=async(name,args={},error=false)=>{
    const result=await client.callTool({name,arguments:args});
    if(error){assert.equal(result.isError,true,JSON.stringify(result));return result;}
    assert.notEqual(result.isError,true,JSON.stringify(result));return result.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:["--input-type=module","--eval",child]}));
    const names=(await client.listTools()).tools.map(t=>t.name);
    assert.ok(names.includes("gs_state_snapshot"));assert.ok(!names.includes("gs_state_check"));
    assert.deepEqual((await call("gs_state_describe")).access.operations,["set_frozen"]);
    const before=await call("gs_state_snapshot");
    assert.deepEqual(before.state,{frozen:false});assert.ok(!Object.hasOwn(before,"stateHash"));
    const forbidden={expectedRevision:0,steps:[{operation:"set_frozen",arguments:{value:true}},{operation:"swap",arguments:{}}]};
    for(const tool of ["gs_state_preview","gs_state_apply"])await call(tool,forbidden,true);
    await call("gs_state_plan",{steps:forbidden.steps},true);
    await call("gs_state_apply",{...request(0,"set_frozen",{value:true}),expectedStateHash:store.snapshot().stateHash},true);
    assert.equal(store.snapshot().revision,0);
    const preview=await call("gs_state_preview",request(0,"set_frozen",{value:true}));
    assert.deepEqual(preview.before,{frozen:false});assert.deepEqual(preview.after,{frozen:true});
    assert.ok(!Object.hasOwn(preview,"effects"));assert.equal(store.snapshot().revision,0);
    const applied=await call("gs_state_apply",request(0,"set_frozen",{value:true}));
    assert.deepEqual(applied.state,{frozen:true});assert.equal(applied.revision,1);
    assert.ok(!Object.hasOwn(applied,"stateHash"));assert.deepEqual(store.snapshot().state,{...initial,frozen:true});
  }finally{await client.close();store.close();}
});

test("state facts flow through admitted arguments, simultaneous assignments and invariant conjunctions",()=>{
  const model=compileNativeState([
    "state a:int; state b:int; state audit:int;",
    "invariant before.audit>=0;",
    "op load(v:int) requires arg.v>0 set a=arg.v;",
    "op use_a() requires before.a>0 && 0<=before.audit set audit=before.audit+1;",
    "op swap() set a=before.b set b=before.a;",
    "op use_b() requires 0<before.b set audit=before.audit+1;"
  ].join("\n"));
  const step=(operation,args={})=>({operation,arguments:args}),initial={a:-1,b:-2,audit:0};
  const steps=[step("load",{v:5}),step("use_a"),step("swap"),step("use_b")];
  const proof=planNativeStateBatch(model,steps).guardEvidence;
  assert.deepEqual(proof,{method:"conditional-state-fact-flow",provenGuards:2,checkedGuards:1,provenAtoms:0});
  const result=batchNativeState(model,initial,steps);
  assert.equal(result.status,"ok");assert.deepEqual(result.after,{a:"-2",b:"5",audit:"2"});
  assert.equal(result.execution.preconditionsEvaluated,1);
  assert.equal(result.execution.preconditionsReused,2);
  // A simultaneous swap must not propagate its new b fact back into a.
  const failed=batchNativeState(model,initial,[...steps,step("use_a")]);
  assert.equal(failed.status,"rejected");assert.equal(failed.failedStep,5);
  assert.deepEqual(failed.violations,[{kind:"precondition",index:1}]);
  assert.deepEqual(failed.before,{a:"-1",b:"-2",audit:"0"});
  const bad=batchNativeState(model,initial,[step("load",{v:0}),step("use_a")]);
  assert.equal(bad.failedStep,1);
});

test("established postconditions transport only next-state truth; failed or previewed work cannot publish facts",async()=>{
  const source="state x:int; state y:int; op prepare(v:int) set x=arg.v*arg.v ensures after.x>0; "+
    "op reset() set x=0 ensures before.x>0; "+
    "op use(v:int) requires before.x>0 && arg.v>0 requires arg.v<10 set y=before.y+arg.v;";
  const model=compileNativeState(source),execution=await compileVerifiedNativeState(model,{solver:"native"});
  for(const input of [model,execution]){
    const step=(operation,args={})=>({operation,arguments:args}),initial={x:0,y:0};
    const steps=[step("prepare",{v:2}),step("use",{v:3}),step("use",{v:4})];
    const result=batchNativeState(input,initial,steps);
    assert.equal(result.status,"ok");assert.deepEqual(result.after,{x:"4",y:"7"});
    assert.equal(result.execution.preconditionsReused,0);
    assert.equal(result.execution.preconditionsEvaluated,4);
    assert.equal(result.execution.preconditionAtomsReused,2);
    const old=batchNativeState(input,initial,[...steps,step("reset"),step("use",{v:1})]);
    assert.equal(old.failedStep,5);assert.equal(old.reason,"precondition");
    const invalid=batchNativeState(input,initial,[steps[0],step("use",{v:11})]);
    assert.deepEqual(invalid.violations,[{kind:"precondition",index:2}]);
    const broken=batchNativeState(input,initial,[step("prepare",{v:0}),steps[1]]);
    assert.equal(broken.reason,"guarantee");assert.equal(broken.failedStep,1);
    const s=createNativeStateSession(input,initial),before=s.snapshot();
    assert.equal(s.preview({expectedRevision:0,steps}).status,"ok");
    assert.deepEqual(s.snapshot(),before);
    assert.equal(s.apply({expectedRevision:0,...step("use",{v:1})}).status,"rejected");
    assert.deepEqual(s.snapshot(),before);
    assert.equal(s.apply({expectedRevision:0,...steps[0]}).status,"applied");
    const continued=s.apply({expectedRevision:1,steps:steps.slice(1)});
    assert.equal(continued.execution.preconditionAtomsReused,2);
    assert.deepEqual(continued.state,{x:"4",y:"7"});
  }
});

test("retained state guard evidence crosses committed revisions but is reconstructed after reopening",t=>{
  const model=compileNativeState("state ready:bool; state count:int; op open() set ready=true; "+
    "op take() requires before.ready set count=before.count+1; op close() set ready=false;");
  const step=operation=>({operation,arguments:{}}),initial={ready:false,count:0};
  for(const backend of ["native","tree"]){
    const dir=mkdtempSync(path.join(tmpdir(),"gs-state-fact-flow-"));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    const store=openNativeStateStore(dir,model,{backend});
    let snapshot;
    try{
      store.initialize(initial);
      assert.equal(store.apply({expectedRevision:0,...step("open")}).status,"applied");
      const before=store.snapshot(),p=store.preview({expectedRevision:1,steps:[step("take"),step("take")]});
      assert.equal(p.execution.preconditionsReused,2);
      assert.deepEqual(store.snapshot(),before);
      const r=store.apply({expectedRevision:1,steps:[step("take"),step("take")]});
      assert.equal(r.execution.preconditionsEvaluated,0);
      assert.equal(r.execution.preconditionsReused,2);
      snapshot=store.snapshot();
      const rejected=store.apply({expectedRevision:2,steps:[step("close"),step("take")]});
      assert.equal(rejected.status,"rejected");assert.equal(rejected.failedStep,2);
      assert.deepEqual(store.snapshot(),snapshot);
    }finally{store.close();}
    const reopened=openNativeStateStore(dir,model,{backend});
    try{
      assert.deepEqual(reopened.snapshot(),snapshot);
      const r=reopened.apply({expectedRevision:2,steps:[step("take"),step("take")]});
      assert.equal(r.status,"applied");assert.equal(r.state.count,"4");
      assert.equal(r.execution.preconditionsEvaluated,1);
      assert.equal(r.execution.preconditionsReused,1);
    }finally{reopened.close();}
  }
});

test("generated state chains agree with independent fresh-state steps through rejection and value changes",()=>{
  const model=compileNativeState("state x:int; state y:int; state ready:bool; "+
    "op seed(v:int) requires arg.v>0 set x=arg.v set ready=true; "+
    "op swap() set x=before.y set y=before.x; "+
    "op clear() set ready=false set x=0; "+
    "op tick(v:int) requires before.ready && before.x>0 && arg.v>=0 set y=before.y+arg.v; "+
    "op probe() requires before.y>0;");
  let seed=971;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<250;i++){
    const initial={x:String(rand(7)-3),y:String(rand(7)-3),ready:rand(2)===1};
    const steps=Array.from({length:1+rand(18)},()=>{
      const operation=["seed","swap","clear","tick","probe"][rand(5)];
      return {operation,arguments:["seed","tick"].includes(operation)?{v:rand(7)-2}:{}};
    });
    let state=initial,rejected;
    for(let index=0;index<steps.length;index++){
      const step=steps[index],r=stepNativeState(model,structuredClone(state),step.operation,step.arguments);
      if(r.status!=="ok"){rejected={index:index+1,result:r};break;}
      state=r.after;
    }
    const batch=batchNativeState(model,initial,steps);
    if(rejected){
      assert.equal(batch.status,"rejected");assert.equal(batch.failedStep,rejected.index);
      assert.deepEqual(batch.failedTransition,rejected.result);assert.deepEqual(batch.before,initial);
    }else{assert.equal(batch.status,"ok");assert.deepEqual(batch.after,state);}
  }
});

test("state fact preimages share record and collection observation laws instead of invalidating whole objects",()=>{
  const model=compileNativeState('state item:record(balance:int,label:text); state xs:ints; '+
    'op read() requires before.item.label=="ready" && ints_len(before.xs)==3 && ints_get(before.xs,0,-1)==7; '+
    'op move() set item=record(balance:before.item.balance+1,label:before.item.label) set xs=ints_set(before.xs,1,42); '+
    'op replace() set xs=ints_set(before.xs,0,9);');
  const initial={item:{balance:0,label:"ready"},xs:[7,2,3]},step=operation=>({operation,arguments:{}});
  const steps=[step("read"),step("move"),step("read")];
  const r=batchNativeState(model,initial,steps);
  assert.equal(r.status,"ok");
  assert.deepEqual(r.after,{item:{balance:"1",label:"ready"},xs:["7","42","3"]});
  assert.equal(r.execution.preconditionsEvaluated,1);
  assert.equal(r.execution.preconditionsReused,1);
  assert.equal(planNativeStateBatch(model,steps).guardEvidence.provenGuards,1);
  const failed=batchNativeState(model,initial,[...steps,step("replace"),step("read")]);
  assert.equal(failed.status,"rejected");assert.equal(failed.failedStep,5);
  assert.deepEqual(failed.violations,[{kind:"precondition",index:1}]);
});
