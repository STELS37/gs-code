import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,copyFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {readNativeApplicationSource} from "../src/native-application-source.mjs";
import {nativeApplicationCompositionSchema} from "../src/native-application-composition.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {compileNativeState,exportNativeStateModel,nativeStateInitial,stepNativeState,batchNativeState,verifyNativeState,compileNativeStateAuthority} from "../src/native-state.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeApplicationHost} from "../src/native-application-host.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {countedRecurrence} from "../src/native-recurrence-state.mjs";
import {compileVerifiedNativeState} from "../src/native-state.mjs";

const example=fileURLToPath(new URL("../examples/native-commerce.gs",import.meta.url)),
  examples=path.dirname(example),proof={solver:"native",proofSpace:false};
const temporary=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
const amount=n=>({amount:String(n)});
const steps=n=>[{operation:"ledger__transfer",arguments:amount(n)},{operation:"orders__book",arguments:amount(n)}];
const compose=(components,rest={})=>({schema:nativeApplicationCompositionSchema,components,...rest});

test("independently constructed application components link shared state and prove a conserved atomic workflow",async t=>{
  const source=readNativeApplicationSource(example),compiled=compileNativeApplicationModel(source),
    initial=nativeStateInitial(compiled.state);
  assert.equal(compiled.composition.logicalFields,5);
  assert.equal(compiled.composition.physicalFields,4);
  assert.equal(compiled.state.invariants.length,3);
  assert.deepEqual(initial,{balance:"120000",ledger__frozen:false,ledger__savings:"80000",orders__booked:"0"});
  const original=compileNativeApplicationModel(source.components.ledger).state;
  assert.equal(compileNativeState(exportNativeStateModel(original)).modelHash,original.modelHash);
  assert.deepEqual(nativeStateInitial(compileNativeState(exportNativeStateModel(original))),nativeStateInitial(original));
  const reordered={...source,components:Object.fromEntries(Object.entries(source.components).reverse()),
    share:{balance:source.share.balance.slice().reverse()}};
  assert.equal(compileNativeApplicationModel(reordered).state.modelHash,compiled.state.modelHash);
  const checked=await verifyNativeState(compiled.state,proof);
  assert.equal(checked.status,"proven");assert.equal(checked.operations.length,4);
  const values=[0n,1n,10n,120000n,1n<<130n];
  let observations=0;
  for(const balance of values)for(const savings of [0n,17n,1n<<129n])
    for(const booked of [0n,9n])for(const frozen of [false,true])
      for(const n of [-1n,0n,1n,balance,balance+1n,1n<<131n]){
        const state={balance:String(balance),ledger__frozen:frozen,ledger__savings:String(savings),orders__booked:String(booked)};
        const flow=stepNativeState(compiled.state,state,"settle",amount(n)),batch=batchNativeState(compiled.state,state,steps(n));
        const accepted=!frozen&&n>=0n&&n<=balance;
        assert.equal(flow.status,accepted?"ok":"rejected");
        assert.equal(flow.status,batch.status);
        if(accepted){
          const expected={balance:String(balance-n),ledger__frozen:frozen,ledger__savings:String(savings+n),orders__booked:String(booked+n)};
          assert.deepEqual(flow.after,expected);assert.deepEqual(batch.after,expected);
        }else{assert.deepEqual(flow.before,state);assert.deepEqual(batch.before,state);}
        observations++;
      }
  const batchBytes=Buffer.byteLength(JSON.stringify({expectedRevision:0,steps:steps(2500)})),
    flowBytes=Buffer.byteLength(JSON.stringify({expectedRevision:0,operation:"settle",arguments:amount(2500)}));
  assert.ok(flowBytes<batchBytes);
  t.diagnostic(JSON.stringify({observations,logicalFields:5,physicalFields:4,batchBytes,flowBytes,provenOperations:4}));
  const authority=compileNativeStateAuthority(compiled.state,{read:["balance","ledger__frozen","ledger__savings"],write:["balance","ledger__savings"]});
  assert.ok(authority.descriptor.operations.includes("ledger__transfer"));
  assert.ok(!authority.descriptor.operations.includes("settle"));
  assert.throws(()=>authority.admit(["settle"]),/outside the supplied authority/);
});

test("linking preserves intermediate guarantees and binds explicit arguments against the current step",async()=>{
  const a="state balance:int=100; invariant before.balance>=0; op debit(n:int) requires arg.n>=0 && arg.n<=before.balance set balance=before.balance-arg.n; op credit(n:int) requires arg.n>=0 set balance=before.balance+arg.n;";
  const b="state cash:int=100; state booked:int=0; invariant before.cash>=50; invariant before.booked>=0; op book(amount:int) set booked=before.booked+arg.amount ensures after.booked>=before.booked;";
  const source=compose({a,b},{share:{cash:["a.balance","b.cash"]},workflows:[
    {name:"round_trip",parameters:[{name:"n",type:"int"}],steps:[{operation:"a.debit"},{operation:"a.credit"}]},
    {name:"book_remaining",parameters:[{name:"n",type:"int"}],steps:[{operation:"a.debit"},{operation:"b.book",arguments:["before.cash"]}]}
  ]});
  const {state}=compileNativeApplicationModel(source),initial=nativeStateInitial(state);
  const checked=await verifyNativeState(state,proof);
  assert.equal(checked.operations.find(o=>o.name==="a__debit").status,"failed");
  assert.equal(checked.operations.find(o=>o.name==="round_trip").status,"proven");
  // A later credit would repair the final balance, but ordinary GS batch
  // semantics validate each intermediate admitted state as well.
  assert.equal(stepNativeState(state,initial,"round_trip",{n:"80"}).status,"rejected");
  assert.equal(batchNativeState(state,initial,[{operation:"a__debit",arguments:{n:"80"}},{operation:"a__credit",arguments:{n:"80"}}]).status,"rejected");
  const valid=stepNativeState(state,initial,"book_remaining",{n:"15"});
  assert.deepEqual(valid.after,{b__booked:"85",cash:"85"});
  assert.deepEqual(valid.after,batchNativeState(state,initial,[{operation:"a__debit",arguments:{n:"15"}},{operation:"b__book",arguments:{amount:"85"}}]).after);
  const app=await createNativeApplication({model:source,storePath:":memory:",...proof});
  try{
    const pin=app.snapshot(),request=n=>({contractHash:app.contract.contractHash,expectedRevision:pin.revision,
      expectedStateHash:pin.stateHash,operation:"round_trip",arguments:{n}});
    assert.equal(app.invoke("apply",request("80")).status,"rejected");assert.deepEqual(app.snapshot(),pin);
    const accepted=app.invoke("apply",request("25"));assert.equal(accepted.status,"applied");assert.equal(accepted.revision,1);
    assert.deepEqual(accepted.state,pin.state);
  }finally{app.close();}
});

test("long exact affine workflows eliminate intermediate work and establish the final contract",async t=>{
  const count=2048,multiplier=1n<<BigInt(count),source=compose({calc:"state x:int=1; op twice() set x=before.x+before.x;"},{
    workflows:[{name:"run",parameters:[],steps:Array.from({length:count},()=>({operation:"calc.twice"})),
      ensures:["after.calc__x == before.calc__x * "+multiplier]}]});
  const {state,composition}=compileNativeApplicationModel(source),op=state.operations[1];
  assert.equal(op.locals,undefined);
  assert.equal(composition.workflows[0].eliminatedCoordinates,count);
  assert.equal(composition.workflows[0].localCoordinates,0);
  assert.equal(op.updates.length,1);assert.equal(op.updates[0].expression.op,"mul");
  assert.equal((await verifyNativeState(state,proof)).operations[1].status,"proven");
  for(const x of [-3n,0n,1n,1n<<130n]){
    let expected=x;for(let i=0;i<count;i++)expected+=expected;
    const result=stepNativeState(state,{calc__x:String(x)},"run",{});
    assert.equal(result.status,"ok");assert.equal(result.after.calc__x,String(expected));
  }
  assert.equal(compileNativeState(exportNativeStateModel(state)).modelHash,state.modelHash);
  t.diagnostic(JSON.stringify({steps:count,eliminated:count,finalAssignments:op.updates.length,
    compiledBytes:Buffer.byteLength(JSON.stringify(op)),proof:"proven"}));

  // Several simultaneous coordinates, signed coefficients, cancellation
  // and an argument shared by every step use the same exact integer basis.
  const matrix=compose({m:"state x:int=1; state y:int=2; op step(d:int) set x=2*before.x-before.y+arg.d set y=before.x+3*before.y-arg.d;"},{
    workflows:[{name:"run",parameters:[{name:"d",type:"int"}],steps:Array.from({length:64},()=>({operation:"m.step"}))}]});
  const linked=compileNativeApplicationModel(matrix);
  assert.equal(linked.composition.workflows[0].eliminatedCoordinates,128);
  for(const [initialX,initialY,d] of [[1n,2n,3n],[-7n,13n,-19n],[1n<<130n,-(1n<<128n),-1n]]){
    let x=initialX,y=initialY;
    for(let i=0;i<64;i++)[x,y]=[2n*x-y+d,x+3n*y-d];
    assert.deepEqual(stepNativeState(linked.state,{m__x:String(initialX),m__y:String(initialY)},"run",{d:String(d)}).after,
      {m__x:String(x),m__y:String(y)});
  }
});

test("a long nonlinear workflow retains a bounded expression per coordinate and demands each value once",t=>{
  const count=4096,component="state x:int=1; op advance(k:int) set x=before.x<500000 ? before.x+before.x+arg.k : before.x-500000;",
    flow=n=>({name:"run",parameters:[{name:"k",type:"int"}],steps:Array.from({length:n},()=>({operation:"calc.advance"}))});
  const {state,composition}=compileNativeApplicationModel(compose({calc:component},{workflows:[flow(count)]}));
  const op=state.operations[1];
  assert.equal(op.locals.length,count);assert.equal(composition.workflows[0].eliminatedCoordinates,0);
  const oracle=(n,k)=>{let x=1n;for(let i=0;i<n;i++)x=x<500000n?x+x+k:x-500000n;return String(x);};
  const result=batchNativeState(state,nativeStateInitial(state),[{operation:"run",arguments:{k:"3"}}]);
  assert.equal(result.status,"ok");assert.equal(result.after.calc__x,oracle(count,3n));
  assert.equal(result.execution.localEvaluations,count);
  assert.equal(compileNativeState(exportNativeStateModel(state)).modelHash,state.modelHash);
  const root=temporary(t),store=openNativeStateStore(root,state,{backend:"tree"});
  try{
    store.initialize(nativeStateInitial(state));
    const applied=store.apply({expectedRevision:0,operation:"run",arguments:{k:"3"}});
    assert.equal(applied.revision,1);assert.equal(applied.writtenFields,1);
    assert.equal(applied.state.calc__x,oracle(count,3n));
  }finally{store.close();}
  const reopened=openNativeStateStore(root,state,{backend:"tree"});
  try{assert.equal(reopened.snapshot().revision,1);assert.equal(reopened.snapshot().state.calc__x,oracle(count,3n));}
  finally{reopened.close();}
  t.diagnostic(JSON.stringify({steps:count,localCoordinates:op.locals.length,evaluated:result.execution.localEvaluations,
    compiledBytes:Buffer.byteLength(JSON.stringify(op)),value:result.after.calc__x}));
  // A retained workflow is itself an ordinary independently linkable
  // operation. Its local namespace is re-bound, not captured by its caller.
  const inner=compose({calc:component},{workflows:[flow(64)]}),
    outer=compose({inner},{workflows:[{name:"twice",parameters:[{name:"k",type:"int"}],
      steps:[{operation:"inner.run"},{operation:"inner.run"}]}]});
  const nested=compileNativeApplicationModel(outer).state;
  assert.equal(nested.operations.at(-1).locals.length,128);
  assert.deepEqual(stepNativeState(nested,nativeStateInitial(nested),"twice",{k:"3"}).after,{inner__calc__x:oracle(128,3n)});
  const guarded=compileNativeApplicationModel(compose({calc:component+" op admit(expected:int) requires before.x==arg.expected;"},{
    workflows:[{...flow(256),parameters:[{name:"k",type:"int"},{name:"expected",type:"int"}],
      steps:[...flow(256).steps,{operation:"calc.admit"}]}]})).state;
  const guardedStore=openNativeStateStore(path.join(root,"guarded"),guarded,{backend:"tree"});
  try{
    const pin=guardedStore.initialize(nativeStateInitial(guarded)),expected=oracle(256,3n);
    const rejected=guardedStore.apply({expectedRevision:0,operation:"run",arguments:{k:"3",expected:String(BigInt(expected)+1n)}});
    assert.equal(rejected.status,"rejected");assert.deepEqual(guardedStore.snapshot(),pin);
    const admitted=guardedStore.apply({expectedRevision:0,operation:"run",arguments:{k:"3",expected}});
    assert.equal(admitted.revision,1);assert.equal(admitted.state.calc__x,expected);
  }finally{guardedStore.close();}
});

test("exact repetition powers a simultaneous affine map without expanding its intermediate states",async t=>{
  const count=2048,multiplier=1n<<BigInt(count),
    component="state x:int=1; invariant before.x>=0; op twice() requires before.x>=0 set x=before.x+before.x;",
    source=compose({calc:component},{workflows:[{name:"run",parameters:[],steps:[{operation:"calc.twice",repeat:String(count)}],
      ensures:["after.calc__x == before.calc__x * "+multiplier]}]});
  const {state,composition}=compileNativeApplicationModel(source),op=state.operations.at(-1),descriptor=composition.workflows[0].steps[0];
  assert.equal(descriptor.strategy,"affine-power");
  assert.equal(descriptor.repeat,String(count));assert.ok(descriptor.transformCompositions<=2*Math.ceil(Math.log2(count))+1);
  assert.equal(composition.workflows[0].steps.length,1);
  assert.equal(op.locals,undefined);assert.equal(op.updates.length,1);
  assert.equal((await verifyNativeState(state,proof)).operations.at(-1).status,"proven");
  for(const x of [0n,1n,1n<<130n]){
    let expected=x;for(let i=0;i<count;i++)expected+=expected;
    assert.deepEqual(stepNativeState(state,{calc__x:String(x)},"run",{}).after,{calc__x:String(expected)});
  }
  const n=10n**30n+1n,swap=compose({m:"state x:int=1; state y:int=2; op swap(d:int) set x=before.y+arg.d set y=before.x-arg.d;"},{
    workflows:[{name:"run",parameters:[{name:"d",type:"int"}],steps:[{operation:"m.swap",repeat:String(n)}]}]});
  const linked=compileNativeApplicationModel(swap);
  assert.equal(linked.composition.workflows[0].steps[0].strategy,"affine-power");
  assert.equal(stepNativeState(linked.state,{m__x:"123456789012345678901234567890",m__y:"-13"},"run",{d:"17"}).after.m__x,"4");
  assert.equal(stepNativeState(linked.state,{m__x:"123456789012345678901234567890",m__y:"-13"},"run",{d:"17"}).after.m__y,"123456789012345678901234567873");
  // Every explicit argument is evaluated against the current step,
  // not once at entry. This call doubles its coordinate.
  const argument=compileNativeApplicationModel(compose({m:"state x:int=1; op add(d:int) set x=before.x+arg.d;"},{
    workflows:[{name:"run",parameters:[],steps:[{operation:"m.add",arguments:["before.m__x"],repeat:"64"}]}]}));
  assert.equal(argument.composition.workflows[0].steps[0].strategy,"affine-power");
  assert.equal(stepNativeState(argument.state,{m__x:"3"},"run",{}).after.m__x,String(3n<<64n));
  // Exercise simultaneous signed coefficients, constants and captures
  // over a family of independently evaluated matrices.
  let observations=0;
  for(let k=0;k<12;k++){
    const a=BigInt(k%5-2),b=BigInt((k*3)%5-2),c=BigInt((k*7)%5-2),d=BigInt((k*11)%5-2),
      u=BigInt(k%3-1),v=BigInt(k%4-2),repeat=2+k*3;
    const linked=compileNativeApplicationModel(compose({m:
      "state x:int=1; state y:int=2; op step(p:int) set x=("+a+")*before.x+("+b+")*before.y+arg.p+("+u+") set y=("+c+")*before.x+("+d+")*before.y-arg.p+("+v+");"},
      {workflows:[{name:"run",parameters:[{name:"p",type:"int"}],steps:[{operation:"m.step",repeat}]}]}));
    for(const x0 of [-19n,0n,1n<<129n])for(const y0 of [-7n,3n])for(const p of [-3n,0n,8n]){
      let x=x0,y=y0;for(let i=0;i<repeat;i++)[x,y]=[a*x+b*y+p+u,c*x+d*y-p+v];
      const result=stepNativeState(linked.state,{m__x:String(x0),m__y:String(y0)},"run",{p:String(p)});
      assert.deepEqual(result.after,{m__x:String(x),m__y:String(y)});observations++;
    }
  }
  t.diagnostic(JSON.stringify({steps:count,transformCompositions:descriptor.transformCompositions,
    compiledBytes:Buffer.byteLength(JSON.stringify(op)),matrixObservations:observations,proof:"proven"}));
});

test("repeat admits every intermediate guard, including nonlinear and nonconvex fallback relations",t=>{
  const fixtures=[
    {source:"state x:int=0; op step(d:int) requires before.x<5 && arg.d>=0 set x=before.x+arg.d;",strategy:"affine-translation"},
    {source:"state x:int=0; op step(d:int) requires !(before.x>=5) set x=before.x+arg.d;",strategy:"affine-translation"},
    {source:"state x:int=0; op step(d:int) requires before.x!=2 set x=before.x+arg.d;",strategy:"ordered-relation"},
    {source:"state x:int=0; op step(d:int) requires before.x<2 || before.x>2 set x=before.x+arg.d;",strategy:"ordered-relation"},
    {source:"state x:int=0; op step(d:int) requires before.x>=0 set x=-before.x;",strategy:"ordered-relation"},
    {source:"state x:int=0; op step(d:int) requires before.x!=0 set x=-before.x;",strategy:"affine-power"},
    {source:"state x:int=0; op step(d:int) requires before.x>0 set x=0;",strategy:"ordered-relation"},
    {source:"state x:int=0; op step(d:int) set x=before.x<5 ? before.x+arg.d : before.x-5;",strategy:"ordered-relation"},
    {source:"state x:int=0; op step(d:int) set x=before.x+arg.d ensures after.x<5;",strategy:"affine-translation"}
  ];
  let observations=0;
  for(const fixture of fixtures){
    for(const repeat of [2,3,5,8]){
      const source=compose({m:fixture.source},{
        workflows:[{name:"run",parameters:[{name:"d",type:"int"}],steps:[{operation:"m.step",repeat}]}]});
      const {state,composition}=compileNativeApplicationModel(source),
        legacy=compileNativeApplicationModel({...source,schema:"gs-code/native-application-composition-v2"});
      assert.equal(legacy.composition.workflows[0].steps[0].strategy,fixture.strategy,fixture.source);
      assert.equal(composition.workflows[0].steps[0].strategy,fixture.strategy==="ordered-relation"?"native-recurrence":fixture.strategy,fixture.source);
      for(let x=-6;x<=9;x++)for(let d=-2;d<=4;d++){
        const initial={m__x:String(x)},args={d:String(d)};
        const compact=stepNativeState(state,initial,"run",args),ordered=batchNativeState(state,initial,
          Array.from({length:repeat},()=>({operation:"m__step",arguments:args})));
        const old=stepNativeState(legacy.state,initial,"run",args);
        assert.equal(compact.status,ordered.status,JSON.stringify({fixture:fixture.source,x,d,repeat}));
        assert.equal(old.status,ordered.status);
        if(ordered.status==="ok"){assert.deepEqual(compact.after,ordered.after);assert.deepEqual(old.after,ordered.after);}
        else{assert.deepEqual(compact.before,initial);assert.deepEqual(ordered.before,initial);}
        observations++;
      }
    }
  }
  t.diagnostic(JSON.stringify({intermediateAdmissionObservations:observations}));
});

test("one static or runtime repeat represents an exact atomic transfer of arbitrarily large counts",async t=>{
  const count=10n**24n,initialBalance=10n**30n,
    component="state balance:int; state savings:int=0; state frozen:bool=false; invariant before.balance>=0; invariant before.savings>=0; "+
    "op transfer(amount:int) requires !before.frozen requires arg.amount>=0 && arg.amount<=before.balance "+
    "set balance=before.balance-arg.amount set savings=before.savings+arg.amount "+
    "ensures after.balance+after.savings==before.balance+before.savings;",
    parameters=[{name:"amount",type:"int"}],
    ensures=["after.m__balance+after.m__savings == before.m__balance+before.m__savings"],
    source=compose({m:component},{workflows:[
      {name:"fixed",parameters,steps:[{operation:"m.transfer",repeat:String(count)}],ensures},
      {name:"variable",parameters:[...parameters,{name:"times",type:"int"}],steps:[{operation:"m.transfer",repeat:"arg.times"}],ensures},
      {name:"zero",parameters,steps:[{operation:"m.transfer",repeat:0}],ensures}
    ]});
  const {state,composition}=compileNativeApplicationModel(source),initial={m__balance:String(initialBalance),m__frozen:false,m__savings:"0"};
  assert.deepEqual(composition.workflows.map(f=>f.steps[0].strategy),["affine-translation","affine-parameterized-translation","identity"]);
  assert.equal(composition.workflows[0].steps[0].transformCompositions,0);
  const checked=await verifyNativeState(state,proof);
  assert.equal(checked.operations.find(o=>o.name==="fixed").status,"proven");
  const expected={...initial,m__balance:String(initialBalance-3n*count),m__savings:String(3n*count)};
  assert.deepEqual(stepNativeState(state,initial,"fixed",{amount:"3"}).after,expected);
  assert.deepEqual(stepNativeState(state,initial,"variable",{amount:"3",times:String(count)}).after,expected);
  const frozen={...initial,m__frozen:true};
  assert.deepEqual(stepNativeState(state,frozen,"zero",{amount:"-3"}).after,frozen);
  assert.deepEqual(stepNativeState(state,frozen,"variable",{amount:"-3",times:"0"}).after,frozen);
  assert.equal(stepNativeState(state,initial,"variable",{amount:"3",times:"-1"}).status,"rejected");
  assert.equal(stepNativeState(state,initial,"variable",{amount:"3",times:String(initialBalance)}).status,"rejected");
  assert.equal(stepNativeState(state,frozen,"variable",{amount:"1",times:"1"}).status,"rejected");
  let observations=0;
  for(const balance of [0n,1n,10n,100n,1n<<130n])for(const savings of [0n,19n])
    for(const frozen of [false,true])for(const amount of [-1n,0n,1n,3n,101n])
      for(const times of [0,1,2,3,7]){
        const before={m__balance:String(balance),m__savings:String(savings),m__frozen:frozen};
        const args={amount:String(amount)},result=stepNativeState(state,before,"variable",{...args,times:String(times)});
        const valid=times===0||!frozen&&amount>=0n&&amount*BigInt(times)<=balance;
        assert.equal(result.status,valid?"ok":"rejected");
        if(times){
          const ordered=batchNativeState(state,before,Array.from({length:times},()=>({operation:"m__transfer",arguments:args})));
          assert.equal(result.status,ordered.status);
          if(valid)assert.deepEqual(result.after,ordered.after);
        }else assert.deepEqual(result.after,before);
        observations++;
      }
  const root=temporary(t),store=openNativeStateStore(root,state,{backend:"tree"});
  try{
    const pin=store.initialize(initial),bad=store.apply({expectedRevision:0,operation:"variable",arguments:{amount:"3",times:String(initialBalance)}});
    assert.equal(bad.status,"rejected");assert.deepEqual(store.snapshot(),pin);
    const good=store.apply({expectedRevision:0,operation:"variable",arguments:{amount:"3",times:String(count)}});
    assert.equal(good.revision,1);assert.equal(good.writtenFields,2);assert.deepEqual(good.state,expected);
  }finally{store.close();}
  const reopened=openNativeStateStore(root,state,{backend:"tree"});
  try{assert.equal(reopened.snapshot().revision,1);assert.deepEqual(reopened.snapshot().state,expected);}
  finally{reopened.close();}
  t.diagnostic(JSON.stringify({repeat:String(count),observations,staticProof:checked.operations.find(o=>o.name==="fixed").status,
    runtimeProof:checked.operations.find(o=>o.name==="variable").status,
    staticBytes:Buffer.byteLength(JSON.stringify(state.operations.find(o=>o.name==="fixed"))),
    runtimeBytes:Buffer.byteLength(JSON.stringify(state.operations.find(o=>o.name==="variable")))}));
});

test("runtime repeat freezes its count at entry and keeps nested flow and source identities",t=>{
  const dir=temporary(t),module=path.join(dir,"counter.gs"),file=path.join(dir,"repeat.gs");
  writeFileSync(module,"state x:int=3; state y:int=7; op swap() set x=before.y set y=before.x; op inc() set x=before.x+1;");
  writeFileSync(file,'compose; use m "counter.gs"; flow run() call m.swap call m.inc repeat before.m__x; flow twice() call run repeat 2;');
  const source=readNativeApplicationSource(file),{state,composition}=compileNativeApplicationModel(source);
  assert.equal(composition.workflows[0].steps[1].strategy,"affine-parameterized-translation");
  assert.deepEqual(stepNativeState(state,{m__x:"3",m__y:"7"},"run",{}).after,{m__x:"14",m__y:"3"});
  assert.deepEqual(stepNativeState(state,{m__x:"3",m__y:"7"},"twice",{}).after,{m__x:"6",m__y:"14"});
  const zero=compileNativeApplicationModel(compose({m:"state x:int=0; op inc() set x=before.x+1;"},{
    workflows:[{name:"run",parameters:[],steps:[{operation:"m.inc",repeat:"2*0"}]}]}));
  assert.equal(zero.composition.workflows[0].steps[0].repeat,"0");
  assert.equal(zero.state.operations.at(-1).updates.length,0);
  assert.throws(()=>compileNativeApplicationModel(compose({m:"state x:int=0; op inc() set x=before.x+1;"},{
    workflows:[{name:"run",parameters:[],steps:[{operation:"m.inc",repeat:"-1"}]}]})),/nonnegative/);
  const dynamic=compose({m:"state x:int=0; op flip() set x=-before.x;"},{
    workflows:[{name:"run",parameters:[{name:"times",type:"int"}],steps:[{operation:"m.flip",repeat:"arg.times"}]}]});
  assert.throws(()=>compileNativeApplicationModel({...dynamic,schema:"gs-code/native-application-composition-v2"}),/runtime repeat has no compact/);
  const huge=compose({m:"state x:int=0; op step() set x=before.x<5 ? before.x+1 : before.x-5;"},{
    workflows:[{name:"run",parameters:[],steps:[{operation:"m.step",repeat:"100000000000000000000000000"}]}]});
  assert.throws(()=>compileNativeApplicationModel({...huge,schema:"gs-code/native-application-composition-v2"}),/materialization capacity/);
  assert.equal(compileNativeApplicationModel(dynamic).composition.workflows[0].steps[0].strategy,"native-recurrence");
  assert.equal(compileNativeApplicationModel(huge).state.functions.length,1);
});

test("the ordinary recurrence kernel eliminates periodic and polynomial application transitions",t=>{
  const count=10n**33n+1n,source=compose({m:"state x:int=7; op step() set x=-before.x;"},{
    workflows:[{name:"run",parameters:[{name:"times",type:"int"}],steps:[{operation:"m.step",repeat:"arg.times"}]}]});
  const {state,composition}=compileNativeApplicationModel(source);
  assert.equal(composition.workflows[0].steps[0].strategy,"native-recurrence");
  assert.equal(state.functions.length,1);
  assert.equal(countedRecurrence(state.functions[0]).period,"2");
  for(const n of [0n,1n,2n,count,count+1n]){
    const result=stepNativeState(state,{m__x:"7"},"run",{times:String(n)});
    assert.deepEqual(result.after,{m__x:n%2n?"-7":"7"});
  }
  assert.equal(stepNativeState(state,{m__x:"7"},"run",{times:"-1"}).status,"rejected");
  const n=10n**24n,poly=compileNativeApplicationModel(compose({m:"state x:int=0; state y:int=1; op step() set x=before.x+before.y*before.y set y=before.y+1;"},{
    workflows:[{name:"run",parameters:[{name:"times",type:"int"}],steps:[{operation:"m.step",repeat:"arg.times"}]}]}));
  const plan=countedRecurrence(poly.state.functions[0]);
  assert.ok(plan?.observables);assert.equal(plan.schema,"gs-code/affine-state-recurrence-v1");
  const expected=n*(n+1n)*(2n*n+1n)/6n;
  assert.deepEqual(stepNativeState(poly.state,{m__x:"0",m__y:"1"},"run",{times:String(n)}).after,
    {m__x:String(expected),m__y:String(n+1n)});
  assert.equal(compileNativeState(exportNativeStateModel(poly.state)).modelHash,poly.state.modelHash);
  t.diagnostic(JSON.stringify({periodicCount:String(count),polynomialCount:String(n),observables:plan.observables.length,
    resultDigits:String(expected).length,helperBytes:Buffer.byteLength(JSON.stringify(poly.state.functions))}));
});

test("general repeated operations preserve heterogeneous values, exact argument binding and atomic rejection",async t=>{
  const source=compose({m:"state x:int=0; state flag:bool=false; state log:ints=ints(); invariant before.x>=0; "+
    "op step(d:int) requires before.x<10 set x=before.x+(before.flag ? arg.d : arg.d+1) set flag=!before.flag "+
    "set log=ints_concat(before.log,ints(before.x)) ensures after.x>=before.x;"},
    {workflows:[{name:"run",parameters:[{name:"d",type:"int"},{name:"times",type:"int"}],
      steps:[{operation:"m.step",repeat:"arg.times"}]}]});
  const {state,composition}=compileNativeApplicationModel(source),initial=nativeStateInitial(state);
  assert.ok(composition.workflows[0].steps[0].stateType.startsWith("record("));
  assert.equal(composition.workflows[0].steps[0].guarded,true);
  let observations=0;
  for(const x of [0,1,4,8,10])for(const flag of [false,true])for(const d of [-2,0,1,2])
    for(const times of [0,1,2,3,7]){
      const before={m__x:String(x),m__flag:flag,m__log:["99"]},args={d:String(d)};
      const result=stepNativeState(state,before,"run",{...args,times:String(times)});
      if(times){
        const ordered=batchNativeState(state,before,Array.from({length:times},()=>({operation:"m__step",arguments:args})));
        assert.equal(result.status,ordered.status);
        if(result.status==="ok")assert.deepEqual(result.after,ordered.after);
        else assert.deepEqual(result.before,before);
      }else{assert.equal(result.status,"ok");assert.deepEqual(result.after,before);}
      observations++;
    }
  const huge="10000000000000000000000000000000000000",root=temporary(t),store=openNativeStateStore(root,state,{backend:"tree"});
  try{
    const pin=store.initialize(initial);
    assert.equal(store.apply({expectedRevision:0,operation:"run",arguments:{d:"2",times:huge}}).status,"rejected");
    assert.deepEqual(store.snapshot(),pin);
    const admitted=store.apply({expectedRevision:0,operation:"run",arguments:{d:"2",times:"3"}});
    assert.equal(admitted.revision,1);assert.deepEqual(admitted.state,{m__x:"8",m__flag:true,m__log:["0","3","5"]});
  }finally{store.close();}
  const reopened=openNativeStateStore(root,state,{backend:"tree"});
  try{assert.equal(reopened.snapshot().revision,1);assert.deepEqual(reopened.snapshot().state.m__log,["0","3","5"]);}
  finally{reopened.close();}
  const rejected=compileNativeApplicationModel(compose({m:"state x:int=0; op deny() requires false; op slow() set x=before.x*before.x+2;"},{
    workflows:[{name:"run",parameters:[],steps:[{operation:"m.deny"},{operation:"m.slow",repeat:huge}]}]}));
  assert.equal(stepNativeState(rejected.state,nativeStateInitial(rejected.state),"run",{}).status,"rejected");
  // An undecided proof cannot discharge a false final guarantee.
  const bad=compileNativeApplicationModel({...source,workflows:[{...source.workflows[0],ensures:["after.m__x==before.m__x"]}]});
  const checked=await compileVerifiedNativeState(bad.state,proof);
  assert.notEqual(checked.proof.operations.at(-1).status,"proven");
  assert.equal(stepNativeState(checked,nativeStateInitial(bad.state),"run",{d:"2",times:"1"}).status,"rejected");
  t.diagnostic(JSON.stringify({mixedStateObservations:observations,earlyRejectedCount:huge,proof:checked.proof.operations.at(-1).status}));
});

test("long repeated units intern balanced pure regions and imported recurrence helpers remain closed",t=>{
  const n=4096,component="state x:int=1; op step(k:int) set x=before.x<500000 ? before.x+before.x+arg.k : before.x-500000;",
    parameters=[{name:"k",type:"int"}],source=compose({m:component},{
      workflows:[{name:"inner",parameters,steps:Array.from({length:n},()=>({operation:"m.step"}))},
        {name:"run",parameters:[...parameters,{name:"times",type:"int"}],steps:[{operation:"inner",repeat:"arg.times"}]}]});
  const {state,composition}=compileNativeApplicationModel(source);
  assert.equal(composition.workflows[1].steps[0].strategy,"native-recurrence");
  assert.ok(state.functions.length<64);
  const expected=(count,k=3n)=>{let x=1n;for(let i=0;i<count;i++)x=x<500000n?x+x+k:x-500000n;return String(x);};
  assert.deepEqual(stepNativeState(state,nativeStateInitial(state),"run",{k:"3",times:"3"}).after,{m__x:expected(3*n)});
  assert.equal(compileNativeState(exportNativeStateModel(state)).modelHash,state.modelHash);
  const inner=compose({m:component},{workflows:[{name:"run",parameters:[...parameters,{name:"times",type:"int"}],steps:[{operation:"m.step",repeat:"arg.times"}]}]});
  const linked=compileNativeApplicationModel(compose({a:inner,b:inner},{
    workflows:[{name:"both",parameters:[...parameters,{name:"times",type:"int"}],steps:[{operation:"a.run"},{operation:"b.run"}]}]}));
  assert.equal(linked.state.functions.length,1);
  assert.deepEqual(stepNativeState(linked.state,nativeStateInitial(linked.state),"both",{k:"3",times:"25"}).after,
    {a__m__x:expected(25),b__m__x:expected(25)});
  const restricted=compileNativeStateAuthority(linked.state,{read:["a__m__x"],write:["a__m__x"]});
  assert.throws(()=>restricted.admit(["both"]),/outside the supplied authority/);
  t.diagnostic(JSON.stringify({unitSteps:n,repeatedSteps:3*n,helperFunctions:state.functions.length,
    helperBytes:Buffer.byteLength(JSON.stringify(state.functions)),repeatedOperationBytes:Buffer.byteLength(JSON.stringify(state.operations.at(-1)))}));
});

test("shared identities require exact types and unambiguous initial values; file imports are captured once",t=>{
  const a="state count:int=1; op inc() set count=before.count+1;",
    b="state count:int=2; op inc() set count=before.count+1;";
  assert.equal(compileNativeApplicationModel(compose({a,b})).state.fields.length,2);
  const share={count:["a.count","b.count"]};
  assert.throws(()=>compileNativeApplicationModel(compose({a,b},{share})),/conflicting initial values/);
  const linked=compileNativeApplicationModel(compose({a,b},{share,initial:[{field:"count",expression:"3"}]}));
  assert.deepEqual(nativeStateInitial(linked.state),{count:"3"});
  assert.throws(()=>compileNativeApplicationModel(compose({a,b:"state count:bool=true; op flip() set count=!before.count;"},{share})),/incompatible/);
  assert.throws(()=>compileNativeApplicationModel(compose({a,b},{share:{count:["a.count","b.missing"]}})),/incompatible/);
  const wrong=compose({a,b},{workflows:[{name:"flow",parameters:[],steps:[{operation:"a.missing"}]}]});
  assert.throws(()=>compileNativeApplicationModel(wrong),/unknown component operation/);
  const wrongArg=compose({a:"state count:int=0; op add(n:int) set count=before.count+arg.n;"},{
    workflows:[{name:"flow",parameters:[{name:"n",type:"bool"}],steps:[{operation:"a.add"}]}]});
  assert.throws(()=>compileNativeApplicationModel(wrongArg),/no matching flow parameter/);
  const dir=temporary(t),one=path.join(dir,"one.gs"),two=path.join(dir,"two.gs");
  writeFileSync(one,'compose; use two "two.gs";');writeFileSync(two,'compose; use one "one.gs";');
  assert.throws(()=>readNativeApplicationSource(one),/import cycle/);
  const cyclic=compose({});cyclic.components.self=cyclic;
  assert.throws(()=>compileNativeApplicationModel(cyclic),/composition cycle/);
});

test("previously published V1 composition identities remain reproducible and evolve into compact V2 state",async t=>{
  const source=compose({calc:"state x:int=1; op twice() set x=before.x+before.x;"},{
    workflows:[{name:"run",parameters:[],steps:[{operation:"calc.twice"},{operation:"calc.twice"}]}]});
  const legacy={...source,schema:"gs-code/native-application-composition-v1"},
    old=compileNativeApplicationModel(legacy),next=compileNativeApplicationModel(source);
  const inline=compileNativeState("state calc__x:int=1; op calc__twice() set calc__x=before.calc__x+before.calc__x; "+
    "op run() set calc__x=(before.calc__x+before.calc__x)+(before.calc__x+before.calc__x);");
  assert.equal(old.state.modelHash,inline.modelHash);
  assert.equal(old.composition.workflows[0].localCoordinates,undefined);
  assert.equal(next.composition.workflows[0].eliminatedCoordinates,2);
  assert.notEqual(next.state.modelHash,old.state.modelHash);
  const root=temporary(t);let host=await createNativeApplicationHost({model:legacy,storePath:root,...proof});
  try{
    const pin=host.publicationIdentity(),first=host.version(),contractHash=host.contract.contractHash;
    assert.equal(host.invoke("apply",{contractHash,expectedRevision:pin.revision,expectedStateHash:pin.stateHash,operation:"run",arguments:{}}).status,"applied");
    host.close();host=await createNativeApplicationHost({model:source,storePath:root,...proof});
    assert.equal(host.version().id,first.id);assert.equal(host.contract.contractHash,contractHash);
    assert.deepEqual(host.snapshot().state,{calc__x:"4"});
    const upgraded=await host.upgrade(source);
    assert.equal(upgraded.activation.revision,2);assert.equal(upgraded.proof.status,"proven");
    assert.deepEqual(host.snapshot().state,{calc__x:"4"});
    const current=host.publicationIdentity();
    assert.equal(host.invoke("apply",{contractHash:host.contract.contractHash,expectedRevision:current.revision,expectedStateHash:current.stateHash,operation:"run",arguments:{}}).status,"applied");
    assert.deepEqual(host.snapshot().state,{calc__x:"16"});
  }finally{host.close();}
});

test("V2 nonlinear repetitions recover and evolve to the V3 counted recurrence through the existing publication",async t=>{
  const dir=temporary(t),file=path.join(dir,"native-accumulator-repeat.gs"),store=path.join(dir,"state");
  for(const name of ["native-accumulator-component.gs","native-accumulator-repeat.gs"])
    copyFileSync(path.join(examples,name),path.join(dir,name));
  const modern=readNativeApplicationSource(file),old={...modern,schema:"gs-code/native-application-composition-v2",
    workflows:[{...modern.workflows[0],steps:[{operation:"accumulator.accumulate",repeat:5}],
      ensures:["after.accumulator__index==before.accumulator__index+5"]}]};
  old.workflows[0].parameters=[];
  const prior=compileNativeApplicationModel(old),current=compileNativeApplicationModel(modern);
  assert.equal(prior.composition.workflows[0].steps[0].strategy,"ordered-relation");
  assert.equal(current.composition.workflows[0].steps[0].strategy,"native-recurrence");
  const checked=await verifyNativeState(current.state,proof),result=checked.operations.at(-1);
  assert.equal(result.status,"proven");assert.equal(result.relationProjection,"deterministic");
  assert.equal(result.scaledObservations,2);assert.equal(result.proofMethod,"total-observation-equation");
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),
    entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const ir=JSON.parse(execFileSync(process.execPath,[cli,"native-app-ir",file],{cwd:tmpdir(),encoding:"utf8"}));
  assert.equal(ir.state.modelHash,current.state.modelHash);assert.equal(ir.state.functions.length,1);
  const client=new Client({name:"gs-recurrent-publication",version:"1"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  let server,recovered;
  try{
    server=await createNativeHttpServer({model:old,storePath:store,versioned:true,...proof});
    await new Promise((resolve,reject)=>{server.server.once("error",reject);server.server.listen(0,"127.0.0.1",resolve);});
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      entry,"--native-state",file,"--state-store",store,"--state-backend","tree","--evolution-store",path.join(dir,"research")]}));
    const initial=await call("gs_state_describe");
    assert.equal(initial.composition.workflows[0].steps[0].strategy,"ordered-relation");
    const first=await call("gs_state_apply",{expectedRevision:0,operation:"accumulate_many",arguments:{}});
    assert.equal(first.revision,1);assert.equal(first.state.accumulator__total,"55");
    const changed=await server.upgrade(modern);
    assert.equal(changed.activation.revision,2);
    const desc=await call("gs_state_describe");
    assert.equal(desc.composition.workflows[0].steps[0].strategy,"native-recurrence");
    const n=10n**24n,end=n+5n,sum=end*(end+1n)*(2n*end+1n)/6n,
      request={expectedRevision:2,operation:"accumulate_many",arguments:{times:String(n)}};
    assert.equal((await call("gs_state_preview",request)).status,"ok");
    assert.equal((await call("gs_state_snapshot")).revision,2);
    assert.equal((await call("gs_state_apply",request)).revision,3);
    const url="http://127.0.0.1:"+server.server.address().port,
      snapshot=await(await fetch(url+"/api/state")).json();
    assert.deepEqual(snapshot.state,{accumulator__index:String(end+1n),accumulator__total:String(sum)});
    await server.close();server=undefined;
    recovered=await createNativeApplicationHost({model:old,storePath:store,...proof});
    assert.equal(recovered.version().id,changed.id);
    assert.deepEqual(recovered.snapshot().state,snapshot.state);
  }finally{recovered?.close();await server?.close();await client.close();}
});

test("counted source is directly available through CLI, MCP and a live HTTP application",async t=>{
  const dir=temporary(t),file=path.join(dir,"native-ledger-repeat.gs"),store=path.join(dir,"state"),
    count=10n**24n,initial=10n**30n;
  for(const name of ["native-ledger-repeat.gs","native-ledger-synthesis.gs"])
    copyFileSync(path.join(examples,name),path.join(dir,name));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const callCli=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{cwd:tmpdir(),encoding:"utf8"}));
  const ir=callCli("native-app-ir",file);
  assert.equal(ir.composition.workflows[0].steps[0].strategy,"affine-parameterized-translation");
  assert.equal(ir.composition.workflows[1].steps[0].repeat,"1000000000000");
  assert.equal(callCli("native-app-init",file,store,"--state-backend","tree","--solver","native").revision,0);
  const client=new Client({name:"gs-counted-application",version:"1"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  let server;
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      entry,"--native-state",file,"--state-store",store,"--state-backend","tree","--evolution-store",path.join(dir,"research")]}));
    assert.equal((await call("gs_state_describe")).composition.workflows[0].steps[0].repeat.name,"arg.times");
    const request={expectedRevision:0,operation:"transfer_many",arguments:{amount:"3",times:String(count)}};
    assert.equal((await call("gs_state_preview",request)).status,"ok");
    assert.equal((await call("gs_state_snapshot")).revision,0);
    assert.equal((await call("gs_state_apply",request)).revision,1);
    server=await createNativeHttpServer({model:readNativeApplicationSource(file),storePath:store,versioned:true,...proof});
    await new Promise((resolve,reject)=>{server.server.once("error",reject);server.server.listen(0,"127.0.0.1",resolve);});
    const url="http://127.0.0.1:"+server.server.address().port,
      get=async route=>(await fetch(url+"/api/"+route)).json(),
      before=await get("state");
    assert.equal(before.state.ledger__balance,String(initial-3n*count));
    const response=await fetch(url+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
      contractHash:server.contract.contractHash,expectedRevision:before.revision,expectedStateHash:before.stateHash,
      operation:"transfer_trillion",arguments:{amount:"2"}})});
    assert.equal(response.status,200);
    assert.equal((await get("state")).state.ledger__savings,String(3n*count+2n*10n**12n));
    writeFileSync(file,readFileSync(file,"utf8").replace("repeat 1000000000000","repeat 1000000000000000000000"));
    const changed=await server.upgrade(readNativeApplicationSource(file));
    assert.equal(changed.status,"activated");assert.equal(changed.activation.revision,3);
    assert.equal((await call("gs_state_describe")).composition.workflows[1].steps[0].repeat,"1000000000000000000000");
    assert.equal((await call("gs_state_apply",{expectedRevision:3,operation:"transfer_trillion",arguments:{amount:"1"}})).revision,4);
    const current=await get("state"),totalMoved=3n*count+2n*10n**12n+10n**21n;
    assert.deepEqual(current.state,{ledger__balance:String(initial-totalMoved),ledger__frozen:false,ledger__savings:String(totalMoved)});
    assert.equal(current.views.ledger__total,String(initial));
  }finally{await server?.close();await client.close();}
});

test("CLI, HTTP and a connected MCP agent share the composed model across a component-only live upgrade",async t=>{
  const dir=temporary(t),file=path.join(dir,"native-commerce.gs"),store=path.join(dir,"state");
  for(const name of ["native-commerce.gs","native-ledger-synthesis.gs","native-order-component.gs"])
    copyFileSync(path.join(examples,name),path.join(dir,name));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const callCli=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{cwd:tmpdir(),encoding:"utf8"}));
  const ir=callCli("native-app-ir",file);
  assert.equal(ir.composition.physicalFields,4);
  const initialized=callCli("native-app-init",file,store,"--state-backend","tree","--solver","native");
  assert.equal(initialized.revision,0);
  const client=new Client({name:"gs-composition-test",version:"1"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  let server,recovered;
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      entry,"--native-state",file,"--state-store",store,"--state-backend","tree","--evolution-store",path.join(dir,"research")]}));
    const descriptor=await call("gs_state_describe");
    assert.equal(descriptor.composition.workflows[0].name,"settle");
    const first=await call("gs_state_apply",{expectedRevision:0,operation:"settle",arguments:amount(2500)});
    assert.equal(first.revision,1);
    server=await createNativeHttpServer({model:readNativeApplicationSource(file),storePath:store,versioned:true,...proof});
    await new Promise((resolve,reject)=>{server.server.once("error",reject);server.server.listen(0,"127.0.0.1",resolve);});
    const url="http://127.0.0.1:"+server.server.address().port,
      get=async route=>(await fetch(url+"/api/"+route)).json(),
      apply=async n=>{
        const pin=await get("state"),response=await fetch(url+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},
          body:JSON.stringify({contractHash:server.contract.contractHash,expectedRevision:pin.revision,expectedStateHash:pin.stateHash,operation:"settle",arguments:amount(n)})});
        assert.equal(response.status,200);return response.json();
      };
    assert.equal((await get("contract")).composition.logicalFields,5);
    assert.equal((await apply(500)).revision,2);
    const rejected=await fetch(url+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
      contractHash:server.contract.contractHash,expectedRevision:2,operation:"settle",arguments:amount(999999)})});
    assert.equal(rejected.status,422);assert.equal((await get("state")).revision,2);
    const order=path.join(dir,"native-order-component.gs"),before=await get("state"),root=readFileSync(file,"utf8");
    writeFileSync(order,readFileSync(order,"utf8").replace("state booked:int = 0;","state booked:int = 0;\nstate active:bool = true;"));
    const changed=await server.upgrade(readNativeApplicationSource(file));
    assert.equal(readFileSync(file,"utf8"),root);
    assert.equal(changed.activation.revision,3);
    const after=await get("state");assert.deepEqual(after.state,{...before.state,orders__active:true});
    assert.equal((await call("gs_state_describe")).composition.physicalFields,5);
    assert.equal((await call("gs_state_apply",{expectedRevision:3,operation:"settle",arguments:amount(100)})).revision,4);
    assert.equal((await get("state")).state.orders__booked,"3100");
    await server.close();server=undefined;
    // Publication retained the exact resolved component sources; recovery
    // does not re-read any of the now absent authoring files.
    for(const name of ["native-commerce.gs","native-ledger-synthesis.gs","native-order-component.gs"])
      rmSync(path.join(dir,name));
    recovered=await createNativeApplicationHost({model:"state unused:int=0; op inc() set unused=before.unused+1;",storePath:store,...proof});
    assert.equal(recovered.version().id,changed.id);
    assert.equal(recovered.snapshot().revision,4);
    assert.equal(recovered.snapshot().state.orders__booked,"3100");
    assert.equal(recovered.contract.composition.physicalFields,5);
  }finally{recovered?.close();await server?.close();await client.close();}
});
