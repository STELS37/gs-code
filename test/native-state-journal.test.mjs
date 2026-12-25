import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {openNativeStateStore,migrateNativeStateStore,evolveNativeStateStore} from "../src/native-state-store.mjs";
import {compileVerifiedNativeState,prepareNativeStateRequest,establishNativeState,compileNativeStateEvolution,verifyNativeStateEvolution,evaluateNativeStateEvolution} from "../src/native-state.mjs";
import {createNativeApplication} from "../src/native-application.mjs";

const file=fileURLToPath(new URL("../examples/native-ledger-state.gs",import.meta.url));
const model=readFileSync(file,"utf8");
const initial={balance:"100",savings:"25",frozen:false};
const step=amount=>({operation:"transfer",arguments:{amount}});
const fixture=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-state-journal-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
test("native state journal preserves atomicity and inherits established state evidence",async t=>{
  const dir=fixture(t),execution=await compileVerifiedNativeState(model,{solver:"native"});
  const a=openNativeStateStore(dir,execution),b=openNativeStateStore(dir,execution);
  try{
    const before=a.initialize(initial);
    assert.deepEqual(b.snapshot(),before);
    const req={expectedRevision:0,steps:[step(10),step(20)]};
    const p=a.preview(req);
    assert.equal(p.execution.invariantsEvaluated,0);
    assert.equal(p.execution.postconditionsEvaluated,0);
    assert.deepEqual(a.snapshot(),before);
    const r=a.apply(req);
    assert.equal(r.state.balance,"70");assert.equal(r.revision,1);
    assert.deepEqual(b.snapshot().state,r.state);
    assert.throws(()=>b.apply(req),/Stale native runtime revision/);
    const no=b.apply({expectedRevision:1,...step(0)});
    assert.equal(no.revision,2);assert.equal(no.writtenFields,0);
    const current=a.snapshot();
    assert.equal(a.apply({expectedRevision:2,steps:[step(1),step(100)]}).status,"rejected");
    assert.deepEqual(a.snapshot(),current);
    a.checkpoint();
    const c=openNativeStateStore(dir,execution);
    try{
      assert.deepEqual(c.snapshot(),current);
      const applied=c.apply({expectedRevision:2,steps:[step(1),step(2)]});
      assert.equal(applied.execution.invariantsEvaluated,0);
      assert.equal(applied.state.balance,"67");
    }finally{c.close();}
    // An arbitrary frozen state does not inherit compiler-owned evidence.
    assert.equal(prepareNativeStateRequest(execution,Object.freeze({...initial,balance:"-1"}),{...step(0)},{retainState:true}).reason,"initial-invariant");
    assert.throws(()=>establishNativeState(execution,{...initial,balance:"-1"}),/violates invariants/);
    const entry=JSON.parse(readFileSync(path.join(dir,"commits","0000000000000003.json"),"utf8"));
    assert.equal(entry.payload.changed.length,2);assert.equal(entry.payload.expectedRevision,2);
    entry.payload.changed[0].after="999";
    writeFileSync(path.join(dir,"commits","0000000000000003.json"),JSON.stringify(entry));
    assert.throws(()=>openNativeStateStore(dir,execution).snapshot(),/checksum mismatch/);
  }finally{a.close();b.close();}
});
test("legacy snapshot migration retains its exact revision and can resume native transactions",t=>{
  const dir=fixture(t),legacy=path.join(dir,"legacy.sqlite"),target=path.join(dir,"native");
  const old=openNativeStateStore(legacy,model);
  try{
    old.initialize(initial);
    old.apply({expectedRevision:0,...step(10)});
    old.apply({expectedRevision:1,...step(20)});
    const expected=old.snapshot(),result=migrateNativeStateStore(legacy,target,model);
    assert.equal(result.revision,2);assert.equal(result.stateHash,expected.stateHash);
    assert.equal(migrateNativeStateStore(legacy,target,model).revision,2);
    const n=openNativeStateStore(target,model);
    try{
      assert.deepEqual(n.snapshot(),expected);
      assert.equal(n.apply({expectedRevision:2,...step(1)}).revision,3);
      n.checkpoint();
      const reopened=openNativeStateStore(target,model);
      try{assert.equal(reopened.snapshot().revision,3);assert.equal(reopened.snapshot().state.balance,"69");}finally{reopened.close();}
      assert.throws(()=>migrateNativeStateStore(legacy,target,model),/Destination state differs/);
      assert.deepEqual(old.snapshot(),expected);
    }finally{n.close();}
  }finally{old.close();}
});
test("schema evolution derives preserved coordinates and exact new values, then durably binds the new instance to its source",async t=>{
  const dir=fixture(t),old="state cash:int; state reserve:int; state history:ints; invariant before.cash>=0; invariant before.reserve>=0; op move(n:int) requires arg.n>=0 && arg.n<=before.cash set cash=before.cash-arg.n set reserve=before.reserve+arg.n;",
    target="state balance:int; state reserve:int; state history:ints; state enabled:bool=true; state limit:int=100; invariant before.balance>=0; invariant before.reserve>=0; invariant before.limit>=0; op add(n:int) requires arg.n>=0 set balance=before.balance+arg.n;",
    seed={cash:"1000000000000000000000000000000000000000",reserve:"20",history:Array.from({length:2048},(_,i)=>String(i))};
  const plan=compileNativeStateEvolution(old,target,{balance:"before.cash"});
  assert.equal(compileNativeStateEvolution(old,target,{balance:"before.cash",reserve:"before.reserve"}).planHash,plan.planHash);
  assert.deepEqual(plan.preserved,["reserve","history"]);
  assert.deepEqual(plan.removed,["cash"]);
  assert.equal((await verifyNativeStateEvolution(plan,{solver:"native",proofSpace:false})).status,"proven");
  for(const sourceBackend of ["sqlite","native","tree"]){
    const source=path.join(dir,"source-"+sourceBackend),s=openNativeStateStore(source,old,{backend:sourceBackend});
    try{
      s.initialize(seed);s.apply({expectedRevision:0,operation:"move",arguments:{n:"3"}});
      const pin=s.snapshot();
      for(const backend of ["native","tree"]){
        const dest=path.join(dir,sourceBackend+"-"+backend);
        const options={sourceBackend,backend,mapping:{balance:"before.cash"},solver:"native",proofSpace:false,
          expectedRevision:pin.revision,expectedStateHash:pin.stateHash};
        const p=await evolveNativeStateStore(source,dest,old,target,{...options,preview:true});
        assert.equal(p.status,"preview");assert.equal(p.proof.status,"proven");assert.equal(existsSync(dest),false);
        const staged=await evolveNativeStateStore(source,dest,old,target,options);
        assert.equal(staged.status,"staged");assert.deepEqual(staged.origin,p.origin);
        assert.equal(staged.target.revision,2);
        assert.deepEqual(staged.target.state,{balance:pin.state.cash,reserve:"23",history:seed.history,enabled:true,limit:"100"});
        const repeated=await evolveNativeStateStore(source,dest,old,target,options);
        const {reuse,...identity}=staged;
        assert.deepEqual(repeated,identity);
        if(sourceBackend==="tree"&&backend==="tree"){
          assert.equal(reuse.fields,1);assert.ok(reuse.linked>0);assert.equal(reuse.copied,0);
        }
        const next=openNativeStateStore(dest,target,{backend});
        try{
          assert.deepEqual(next.evolutionOrigin(),staged.origin);
          assert.equal(next.apply({expectedRevision:2,operation:"add",arguments:{n:"5"}}).revision,3);
          next.checkpoint();
          if(backend==="tree")assert.equal(next.audit().status,"verified");
        }finally{next.close();}
        const reopened=openNativeStateStore(dest,target,{backend});
        try{
          assert.equal(reopened.snapshot().state.balance,String(BigInt(pin.state.cash)+5n));
          assert.deepEqual(reopened.evolutionOrigin(),staged.origin);
        }finally{reopened.close();}
        await assert.rejects(evolveNativeStateStore(source,dest,old,target,options),/Destination state evolution differs/);
        assert.deepEqual(s.snapshot(),pin);
      }
    }finally{s.close();}
  }
});
test("evolution reuses source domains and inherited invariants across reordered and renamed state coordinates",async t=>{
  const dir=fixture(t),options={solver:"native",proofCacheDir:path.join(dir,"proof-cache"),proofSpace:false,knowledge:false},
    n=256,make=(count,{renamed=false,reverse=false,offset=-1}={})=>{
      const indices=Array.from({length:count},(_,i)=>i);
      if(reverse)indices.reverse();
      const name=i=>renamed&&i===3?"renamed":"f"+i;
      return indices.map(i=>"state "+name(i)+":int="+i+";").join(" ")+
        indices.map(i=>"invariant before."+name(i)+">="+(i===offset?i+1:i)+";").join(" ")+
        "op add(d:int) requires arg.d>=0 set f0=before.f0+arg.d;";
    },source=make(n),baseline=await compileVerifiedNativeState(source,options);
  assert.equal(baseline.proof.status,"proven");
  assert.equal(baseline.proof.checked,n+1);
  const scenarios=[
    {name:"identity",target:source,mapping:{},inherited:n,checked:0,reused:n,status:"proven"},
    {name:"renamed-and-expanded",target:make(n+1,{renamed:true,reverse:true}),mapping:{renamed:"before.f3"},
      inherited:n,checked:1,reused:n,status:"proven"},
    {name:"changed-mapping",target:make(n+1,{renamed:true,reverse:true}),mapping:{renamed:"before.f3+1"},
      inherited:n-1,checked:1,reused:n+1,status:"proven"},
    {name:"tightened",target:make(n+1,{renamed:true,offset:17}),mapping:{renamed:"before.f3"},
      inherited:n-1,checked:1,reused:n+1,status:"failed"}
  ];
  for(const scenario of scenarios){
    const started=performance.now(),plan=compileNativeStateEvolution(source,scenario.target,scenario.mapping),compiled=performance.now(),
      proof=await verifyNativeStateEvolution(plan,options),finished=performance.now(),{domains,targets,...metrics}=proof.proofScopes;
    assert.equal(proof.status,scenario.status,scenario.name);
    assert.equal(metrics.inheritedInvariants,scenario.inherited,scenario.name);
    assert.equal(proof.checked,scenario.checked,scenario.name);assert.equal(proof.reused,scenario.reused,scenario.name);
    assert.equal(metrics.denseMaterialized,false);
    assert.deepEqual(domains.map(d=>d.proofHash),baseline.proof.proofScopes.domains.map(d=>d.proofHash));
    assert.ok(targets.filter(r=>r.method==="source-invariant-substitution").every(r=>r.status==="proven"));
    if(scenario.status==="failed"){
      assert.equal(proof.counterexample.before.f17,"17");
      assert.equal(proof.counterexample.before.f255,"255");
      assert.deepEqual(proof.counterexample.violations,[{kind:"invariant",index:18}]);
      assert.throws(()=>evaluateNativeStateEvolution(plan,proof.counterexample.before),/violates invariants/);
    }else{
      const before=Object.fromEntries(Array.from({length:n},(_,i)=>["f"+i,String(BigInt(i)+10n**30n)]));
      const actual=evaluateNativeStateEvolution(plan,before);
      if(scenario.mapping.renamed)assert.equal(actual.state.renamed,String(BigInt(before.f3)+(scenario.name==="changed-mapping"?1n:0n)));
    }
    t.diagnostic(JSON.stringify({scenario:scenario.name,status:proof.status,checked:proof.checked,reused:proof.reused,
      compileMs:compiled-started,verifyMs:finished-compiled,...metrics}));
  }
});

test("evolution scopes include connected source constraints and replay complete cross-domain counterexamples",async()=>{
  const options={solver:"native",proofSpace:false},
    source="state x:int; state y:int; state z:int; state other:int; state label:text; "+
      "invariant before.x>=0; invariant before.y>=before.x; invariant before.z>=before.y; invariant before.other>=7; op keep();",
    target="state balance:int; state other:int; state label:text; "+
      "invariant before.balance>=0; invariant before.other>=7; op keep();",
    mapping={balance:"before.z-before.x"};
  const good=await verifyNativeStateEvolution(compileNativeStateEvolution(source,target,mapping),options);
  assert.equal(good.status,"proven");
  assert.deepEqual(good.proofScopes.targets[0].sourceFields,["x","y","z"]);
  assert.equal(good.proofScopes.targets[1].method,"source-invariant-substitution");
  const stronger=target.replace("before.balance>=0","before.balance>=1"),
    badPlan=compileNativeStateEvolution(source,stronger,mapping),
    bad=await verifyNativeStateEvolution(badPlan,options);
  assert.equal(bad.status,"failed");assert.equal(bad.proofScopes.denseMaterialized,false);
  assert.ok(BigInt(bad.counterexample.before.other)>=7n);
  assert.equal(bad.counterexample.before.label,"");
  assert.deepEqual(bad.counterexample.violations,[{kind:"invariant",index:1}]);
  // Independent target failures are all reported for the actual global
  // witness, not fabricated by combining incompatible local witnesses.
  const two=compileNativeStateEvolution(source,stronger.replace("before.other>=7","before.other<7"),mapping),
    both=await verifyNativeStateEvolution(two,options);
  assert.equal(both.status,"failed");assert.equal(both.proofScopes.targets[0].status,"failed");assert.equal(both.proofScopes.targets[1].status,"failed");
  assert.ok(both.counterexample.violations.some(v=>v.index===1));
  assert.ok(both.counterexample.violations.some(v=>v.index===2));
  assert.throws(()=>evaluateNativeStateEvolution(two,both.counterexample.before),/violates invariants/);
  const impossible=source.replace("op keep();","invariant before.other<7; op keep();"),
    empty=await verifyNativeStateEvolution(compileNativeStateEvolution(impossible,target,mapping),options);
  assert.equal(empty.sourceSpace,"unreachable");
  assert.equal(empty.proofScopes.fallback,"global-domain-not-established");
  assert.equal(empty.counterexample,undefined);
  // Renaming a whole product retains its field predicate. A type
  // conversion and a tightened product predicate use exact typed
  // equations; unrelated collections remain unconstrained coordinates.
  const recordSource="state account:record(balance:int,active:bool,name:text); state history:ints; state count:int; "+
    "invariant before.account.balance>=0; invariant before.count>=7; op keep();",
    recordTarget="state wallet:record(balance:int,active:bool,name:text); state history:ints; state enabled:bool; "+
    "invariant before.wallet.balance>=0; invariant before.enabled==true; op keep();",
    recordMapping={wallet:"before.account",enabled:"before.count>=7"},
    recordPlan=compileNativeStateEvolution(recordSource,recordTarget,recordMapping),
    recordProof=await verifyNativeStateEvolution(recordPlan,options);
  assert.equal(recordProof.status,"proven");assert.equal(recordProof.proofScopes.inheritedInvariants,1);
  const values={account:{balance:"1",active:true,name:"GS"},history:["3","4"],count:"9"};
  assert.deepEqual(evaluateNativeStateEvolution(recordPlan,values).state,
    {wallet:values.account,history:values.history,enabled:true});
  const invalidRecord=await verifyNativeStateEvolution(compileNativeStateEvolution(recordSource,
    recordTarget.replace("before.wallet.balance>=0","before.wallet.balance>=1"),recordMapping),options);
  assert.equal(invalidRecord.status,"failed");
  assert.equal(invalidRecord.counterexample.after.wallet.balance,"0");
  assert.equal(invalidRecord.counterexample.after.enabled,true);
  assert.deepEqual(invalidRecord.counterexample.violations,[{kind:"invariant",index:1}]);
  const unconstrained="state x:int; op keep();",free=await verifyNativeStateEvolution(
    compileNativeStateEvolution(unconstrained,"state y:int; op keep();",{y:"before.x+1"}),options);
  assert.equal(free.status,"proven");assert.equal(free.proofScopes.transitionObligations,0);
});

test("schema evolution distinguishes a universal counterexample from a valid concrete snapshot and never overwrites an unrelated destination",async t=>{
  const dir=fixture(t),old="state count:int; invariant before.count>=0; op add(n:int) requires arg.n>=0 set count=before.count+arg.n;",
    target=old.replace("before.count>=0","before.count>=10"),
    source=path.join(dir,"source"),dest=path.join(dir,"destination");
  const s=openNativeStateStore(source,old,{backend:"native"});
  try{
    const plan=compileNativeStateEvolution(old,target);
    const proof=await verifyNativeStateEvolution(plan,{solver:"native",proofSpace:false});
    assert.equal(proof.status,"failed");
    assert.ok(BigInt(proof.counterexample.before.count)<10n);
    assert.deepEqual(proof.counterexample.violations,[{kind:"invariant",index:1}]);
    assert.throws(()=>evaluateNativeStateEvolution(plan,{count:"0"}),/violates invariants/);
    const booleanTarget="state count:bool; op set(v:bool) set count=arg.v;";
    assert.throws(()=>compileNativeStateEvolution(old,booleanTarget),/requires a value for changed type count/);
    const converted=compileNativeStateEvolution(old,booleanTarget,{count:"before.count>=10"});
    assert.equal(evaluateNativeStateEvolution(converted,{count:"20"}).state.count,true);
    assert.throws(()=>compileNativeStateEvolution(old,"state extra:int; "+target),/new field extra/);
    assert.throws(()=>compileNativeStateEvolution(old,target,{missing:"1"}),/unknown evolution destination/);
    s.initialize({count:"0"});
    const options={solver:"native",proofSpace:false,backend:"native"};
    await assert.rejects(evolveNativeStateStore(source,dest,old,target,options),/violates invariants/);
    assert.equal(existsSync(dest),false);
    s.apply({expectedRevision:0,operation:"add",arguments:{n:"20"}});
    await assert.rejects(evolveNativeStateStore(source,dest,old,target,{...options,expectedRevision:0}),/Stale native state evolution revision/);
    await assert.rejects(evolveNativeStateStore(source,dest,old,target,{...options,expectedStateHash:"0".repeat(64)}),/Stale native state evolution fingerprint/);
    const unrelated=openNativeStateStore(dest,target,{backend:"native"});
    try{unrelated.initializeSnapshot({...establishNativeState(target,{count:"20"}),revision:2});}
    finally{unrelated.close();}
    await assert.rejects(evolveNativeStateStore(source,dest,old,target,options),/Destination state evolution differs/);
    const valid=await evolveNativeStateStore(source,path.join(dir,"valid"),old,target,options);
    assert.equal(valid.proof.status,"failed");assert.equal(valid.concreteAdmission,"validated");
    assert.equal(valid.target.state.count,"20");assert.equal(valid.target.revision,2);
    assert.equal(s.snapshot().revision,1);
    await assert.rejects(evolveNativeStateStore(source,source,old,target,options),/separate destination/);
  }finally{s.close();}
});
test("CLI evolves a single-source application and the generated interface opens the resulting state",async t=>{
  const dir=fixture(t),old=readFileSync(new URL("../examples/native-ledger-synthesis.gs",import.meta.url),"utf8"),
    next=old.replace("state balance:int = 120000;","state balance:int = 120000;\nstate fee:int = 3;")
      .replace("invariant before.balance >= 0;","invariant before.balance >= 0;\ninvariant before.fee >= 0;")
      .replace("view total:int","view service_fee:int = state.fee;\nview total:int"),
    source=path.join(dir,"old.gs"),target=path.join(dir,"next.gs"),sourceStore=path.join(dir,"source"),dest=path.join(dir,"target");
  writeFileSync(source,old);writeFileSync(target,next);
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),
    call=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8",cwd:dir}));
  const initial=call("native-app-init",source,sourceStore,"--state-backend","tree","--solver","native");
  const options=["--source-state-backend","tree","--solver","native","--expected-revision","0"];
  const preview=call("native-state-evolve",target,source,sourceStore,dest,...options,"--preview");
  assert.equal(preview.proof.status,"proven");assert.equal(existsSync(dest),false);
  const staged=call("native-state-evolve",target,source,sourceStore,dest,...options);
  assert.equal(staged.origin.id,preview.origin.id);
  assert.deepEqual(staged.target.state,{...initial.state,fee:"3"});
  const app=await createNativeApplication({model:next,storePath:dest,stateBackend:"tree",solver:"native",proofSpace:false});
  try{
    const current=app.snapshot();
    assert.equal(current.revision,1);assert.equal(current.state.fee,"3");
    assert.equal(current.views.total,"200000");
    assert.equal(current.views.service_fee,"3");
    assert.ok(app.contract.fields.some(f=>f.name==="fee"));
    const result=app.invoke("apply",{contractHash:app.contract.contractHash,expectedRevision:1,
      expectedStateHash:current.stateHash,operation:"transfer",arguments:{amount:"1"}});
    assert.equal(result.status,"applied");assert.equal(result.state.fee,"3");
  }finally{app.close();}
});
test("application and standard MCP share the native state journal across processes",async t=>{
  const dir=fixture(t),app=await createNativeApplication({model,storePath:dir,initialState:initial,solver:"native"});
  const client=new Client({name:"native-state-journal-test",version:"1.0.0"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-state",file,"--state-store",dir]}));
    const state=app.snapshot();
    await call("gs_state_apply",{expectedRevision:state.revision,...step(13)});
    const current=app.snapshot();
    assert.equal(current.state.balance,"87");
    const result=app.invoke("apply",{contractHash:app.contract.contractHash,expectedRevision:current.revision,expectedStateHash:current.stateHash,...step(7)});
    assert.equal(result.status,"applied");
    assert.equal((await call("gs_state_snapshot")).state.balance,"80");
    assert.equal((await call("gs_state_checkpoint")).revision,2);
  }finally{await client.close();app.close();}
});
