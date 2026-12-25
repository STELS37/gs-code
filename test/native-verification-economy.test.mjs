import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative,evaluateNative} from "../src/native-language.mjs";
import {createNativeVerifier,verifyNative} from "../src/native-proof.mjs";
import {decideNativeExecution} from "../src/native-verification-economy.mjs";
import {compileNativeState,compileVerifiedNativeState,batchNativeState} from "../src/native-state.mjs";

const bounds="x >= -2 && x <= 2 && y >= -2 && y <= 2";
const finite="fn f(x:int,y:int) -> int requires "+bounds+" && x*y >= 0 ensures result >= 0 = x*y;";
const fn=(p,name)=>p.functions.find(f=>f.name===name);
const row=(r,name)=>r.functions.find(f=>f.name===name);
const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value}),op=(op,...args)=>({op,args});

test("finite nonlinear contracts use complete native execution before external solving",async()=>{
  const r=await verifyNative(finite,{solver:"auto"});
  assert.equal(r.status,"proven");
  assert.equal(r.externalChecked,0);
  assert.equal(r.solverInitialized,false);
  assert.equal(r.functions[0].proofMethod,"finite-domain-execution");
  assert.equal(r.functions[0].domainCells,25);
  assert.equal(r.functions[0].examinedCells,25);
  assert.equal(r.functions[0].admittedCells,17);
  const bad=await verifyNative(finite.replace("result >= 0","result > 0"),{solver:"native"});
  const witness=bad.functions[0].counterexample;
  assert.equal(bad.status,"failed");
  assert.equal(witness.result,"0");
  assert.equal(BigInt(witness.arguments.x)*BigInt(witness.arguments.y),0n);
});

test("native execution covers strict and reversed bounds and does not confuse open disjunctions with finite domains",()=>{
  function decide(source,predicate=()=>true){
    const f=compileNative(source).functions[0];
    return decideNativeExecution({parameters:f.parameters,guards:f.requires,bodies:[["result",f.body]],
      examine:env=>f.requires.every(e=>evaluateNative(e,env))?predicate(env):undefined});
  }
  const r=decide("fn f(x:int,b:bool) -> int requires -2 < x && 2 > x = b ? x : 0;");
  assert.deepEqual(r,{kind:"exhaustive",examinedCells:6,admittedCells:6,domainCells:6});
  const empty=decide("fn f(x:int) -> int requires x > 2 && x <= 2 = x;");
  assert.deepEqual(empty,{kind:"exhaustive",examinedCells:0,admittedCells:0,domainCells:0});
  assert.equal(decide("fn f(x:int) -> int requires (x >= -2 && x <= 2) || x >= 100 = x;"),undefined);
  assert.equal(decide("fn f(x:int,y:int) -> int requires x >= 0 && x <= 100 && y >= 0 && y <= 100 = x*y;"),undefined);
  const far=decide("fn f(x:int) -> int requires (x >= -2 && x <= 2) || x == 123456789 = x;",
    env=>env.get("x")!==123456789n?true:{x:env.get("x")});
  assert.equal(far.kind,"counterexample");
  assert.equal(far.outcome.x,123456789n);
});

test("bounded transitive calls are checked and changed dependencies invalidate the persistent proof",async t=>{
  const cache=mkdtempSync(path.join(tmpdir(),"gs-verification-economy-"));
  t.after(()=>rmSync(cache,{recursive:true,force:true}));
  const source="fn leaf(x:int,y:int) -> int = x*y; "+finite.replace("= x*y;","= leaf(x,y);")+
    " fn keep(x:int) -> int ensures result == x = x;";
  async function check(text){
    const v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
    try{return await v.check(text);}finally{await v.close();}
  }
  const a=await check(source),b=await check(source);
  assert.equal(row(a,"f").proofMethod,"finite-domain-execution");
  assert.equal(row(a,"f").status,"proven");
  assert.equal(b.persistent.hits,2);
  assert.equal(row(b,"f").proofHash,row(a,"f").proofHash);
  const c=await check(source.replace("= x*y;","= -(x*y);"));
  assert.notEqual(row(c,"f").proofHash,row(a,"f").proofHash);
  assert.equal(row(c,"f").status,"failed");
  assert.ok(BigInt(row(c,"f").counterexample.result)<0n);
  assert.equal(c.persistent.hits,1);
  const renamed=await check(source.replaceAll("x","a").replaceAll("y","b"));
  assert.equal(row(renamed,"f").status,"proven");
  assert.equal(row(renamed,"f").proofHash,row(a,"f").proofHash);
});

test("a violated callee precondition is returned as an actual witness",async()=>{
  const source="fn leaf(x:int,y:int) -> int requires x*y > 0 = x*y; "+
    "fn f(x:int,y:int) -> int requires "+bounds+" ensures result >= 0 = leaf(x,y);";
  const r=await verifyNative(source,{solver:"native"});
  const f=row(r,"f");
  assert.equal(f.status,"failed");
  assert.equal(f.proofMethod,"generated-counterexample");
  assert.equal(f.counterexample.failure,"call-precondition");
  assert.equal(f.counterexample.callee,"leaf");
  assert.ok(BigInt(f.counterexample.arguments.x)*BigInt(f.counterexample.arguments.y)<=0n);
});

test("unbounded positive samples are not proof, but concrete nonlinear regressions are",async()=>{
  const r=await verifyNative("fn f(x:int,y:int) -> int requires x*y >= 0 ensures result >= 0 = x*y;",{solver:"native"});
  assert.equal(r.status,"unknown");
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=compileNative("fn f(x:int,y:int) -> int = x*y;"),b=compileNative("fn f(x:int,y:int) -> int = x*x;");
    const report=await v.compareBehavior(a,b);
    assert.equal(report.status,"changed");
    assert.equal(report.functions[0].method,"generated-counterexample");
    const w=report.functions[0].counterexample;
    assert.notEqual(w.before.value,w.after.value);
    assert.equal(BigInt(w.before.value),BigInt(w.arguments.x)*BigInt(w.arguments.y));
    assert.equal(BigInt(w.after.value),BigInt(w.arguments.x)**2n);
    const repeat=await v.compareBehavior(a,b);
    assert.equal(repeat.checked,0);
    assert.equal(repeat.reused,1);
  }finally{await v.close();}
});

test("complete bounded behavior and independent goals use the same engine and domain semantics",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=compileNative("fn f(x:int,y:int) -> int requires x >= 0 && x <= 1 && y >= 0 && y <= 1 = x*y;");
    const b=compileNative("fn f(x:int,y:int) -> int requires x >= 0 && x <= 1 && y >= 0 && y <= 1 = x == 1 && y == 1 ? 1 : 0;");
    const r=await v.compareBehavior(a,b);
    assert.equal(r.status,"preserved");
    assert.equal(r.functions[0].method,"finite-domain-execution");
    assert.equal(r.functions[0].examinedCells,4);
    const p=compileNative(finite),after=variable("after.result");
    const good=await v.verifyGoals(p,p,[{function:"f",ensures:[op("gte",after,literal(0))]}]);
    assert.equal(good.status,"proven");
    assert.equal(good.goals[0].method,"finite-domain-execution");
    assert.equal(good.goals[0].admittedCells,17);
    const wrong=await v.verifyGoals(p,p,[{function:"f",ensures:[op("gt",after,literal(0))]}]);
    assert.equal(wrong.status,"failed");
    assert.equal(wrong.goals[0].counterexample.after.value,"0");
    const input=await v.verifyGoals(p,p,[{function:"f",domain:"inputs",
      when:op("eq",variable("arg.x"),literal(-1)),ensures:[op("eq",after,variable("before.result"))]}]);
    assert.equal(input.status,"failed");
    assert.equal(input.goals[0].counterexample.failure,"baseline-undefined");
  }finally{await v.close();}
});

test("expensive or unsupported execution leaves verification to the ordinary solver",()=>{
  const p=compileNative("fn f(x:int) -> int = x;");
  const f=fn(p,"f"),x=f.body;
  let heavy=x;
  for(let i=0;i<20;i++)heavy={op:"mul",type:"int",args:[heavy,heavy]};
  let calls=0;
  const run=body=>decideNativeExecution({parameters:f.parameters,guards:[],bodies:[["result",body]],examine:()=>{calls++;return true;}});
  assert.equal(run(heavy),undefined);
  assert.equal(run({op:"iterate",type:"int",args:[x]}),undefined);
  assert.equal(calls,0);
});

test("sparse alternatives retain every admissible value without enumerating their interval hull",()=>{
  const source="fn f(x:int,y:int) -> int requires ((x == -1000000000 && y == 1) || (x == 1000000000 && y == 2)) && x != 0 = x*y;";
  const f=compileNative(source).functions[0],seen=[];
  const r=decideNativeExecution({parameters:f.parameters,guards:f.requires,bodies:[["result",f.body]],examine:env=>{
    if(!f.requires.every(e=>evaluateNative(e,env)))return;
    seen.push([env.get("x"),env.get("y")]);return true;
  }});
  assert.deepEqual(r,{kind:"exhaustive",examinedCells:4,admittedCells:2,domainCells:4});
  assert.deepEqual(seen,[[-1000000000n,1n],[1000000000n,2n]]);
  const holes=compileNative("fn f(x:int) -> int requires -2 <= x && x <= 2 && x != 0 = x;").functions[0];
  const values=[];
  const h=decideNativeExecution({parameters:holes.parameters,guards:holes.requires,bodies:[["result",holes.body]],examine:env=>{
    if(!holes.requires.every(e=>evaluateNative(e,env)))return;
    values.push(env.get("x"));return true;
  }});
  assert.equal(h.domainCells,4);
  assert.deepEqual(values,[-2n,-1n,1n,2n]);
});

test("acyclic coordinate elimination reconstructs exact witnesses and retains contradictory constraints",()=>{
  function decide(source){
    const f=compileNative(source).functions[0],rows=[];
    const result=decideNativeExecution({parameters:f.parameters,guards:f.requires,bodies:[["result",f.body]],examine:env=>{
      if(!f.requires.every(e=>evaluateNative(e,env)))return;
      rows.push(Object.fromEntries(env));return true;
    }});
    return {result,rows};
  }
  const chain=decide("fn f(x:int,y:int,z:int) -> int requires -2 <= x && x <= 2 && y == x*x && z == y*x = z;");
  assert.equal(chain.result.derivedCoordinates,2);
  assert.equal(chain.result.domainCells,5);
  assert.deepEqual(chain.rows.map(r=>r.z),[-8n,-1n,0n,1n,8n]);
  assert.ok(chain.rows.every(r=>r.y===r.x*r.x&&r.z===r.x*r.y));
  const cycle=decide("fn f(x:int,y:int,z:int) -> int requires 0 <= x && x <= 2 && x == y && y == z && z == x = z;");
  assert.equal(cycle.result.derivedCoordinates,2);
  assert.equal(cycle.result.admittedCells,3);
  assert.ok(cycle.rows.every(r=>r.x===r.y&&r.y===r.z));
  const empty=decide("fn f(x:int,y:int) -> int requires 0 <= x && x <= 2 && x == y && y == x+1 = y;");
  assert.equal(empty.result.kind,"exhaustive");
  assert.equal(empty.result.admittedCells,0);
  const open=decide("fn f(x:int,y:int) -> int requires x == y && y == x+1 = y;");
  assert.equal(open.result,undefined);
});

test("unobserved projection never infers independence from an arbitrary execution callback",async()=>{
  const f=compileNative("fn f(x:int,hidden:int) -> int requires 0 <= x && x <= 2 = x;").functions[0];
  const r=decideNativeExecution({parameters:f.parameters,guards:f.requires,bodies:[["result",f.body]],
    examine:env=>f.requires.every(e=>evaluateNative(e,env))?true:undefined});
  assert.equal(r,undefined);
  const source="fn f(x:int,y:int,hidden:text) -> int requires "+bounds+" && x*y >= 0 ensures result >= 0 = x*y;";
  const proof=await verifyNative(source,{solver:"native"});
  assert.equal(proof.status,"proven");
  assert.equal(proof.functions[0].proofMethod,"finite-domain-execution");
  assert.equal(proof.functions[0].unobservedCoordinates,1);
  assert.equal(proof.functions[0].domainCells,25);
  const observed=compileNative("fn f(x:int,history:ints) -> int requires 0 <= x && x <= 2 = x+ints_len(history);").functions[0];
  let calls=0;
  const unknown=decideNativeExecution({parameters:observed.parameters,guards:observed.requires,bodies:[["result",observed.body]],
    projectUnobserved:true,defaultValue:()=>[],examine:()=>{calls++;return true;}});
  assert.equal(unknown,undefined);
  assert.equal(calls,0);
});

test("projected state proof discharges runtime guarantees and invalidates changed transitions",async t=>{
  const cache=mkdtempSync(path.join(tmpdir(),"gs-state-projected-proof-"));
  t.after(()=>rmSync(cache,{recursive:true,force:true}));
  const source="state x:int; state y:int; state label:text; state history:ints; state account:record(active:bool,name:text); "+
    "invariant 0<=before.x<=2; invariant 0<=before.y<=2; "+
    "op mix() requires before.x*before.y<=2 set x=before.x*before.y ensures after.x==before.x*before.y;";
  const options={solver:"native",proofCacheDir:cache};
  const first=await compileVerifiedNativeState(source,options);
  const op=first.proof.operations[0];
  assert.equal(first.proof.status,"proven");
  assert.equal(op.proofMethod,"finite-domain-execution");
  assert.equal(op.domainCells,9);
  // The state proof scope now eliminates the unrelated fields before
  // finite-domain coordinate elimination, rather than projecting them
  // out of a dense ten-parameter transition.
  assert.deepEqual(op.proofScope.fields,["x","y"]);
  assert.equal(op.proofScope.parameters,4);
  assert.equal(op.proofScope.fullParameters,10);
  assert.equal(first.proof.proofScopes.denseMaterialized,false);
  assert.equal(op.derivedCoordinates,2);
  assert.equal(op.unobservedCoordinates??0,0);
  assert.deepEqual(first.optimization.provenOperations,["mix"]);
  const repeated=await compileVerifiedNativeState(source,options);
  assert.equal(repeated.proof.checked,0);
  assert.equal(repeated.proof.persistent.hits,2);
  const initial={x:2,y:1,label:"independent",history:[4,9],account:{active:true,name:"GS"}};
  const steps=Array.from({length:32},()=>({operation:"mix",arguments:{}}));
  const checked=batchNativeState(compileNativeState(source),initial,steps);
  const optimized=batchNativeState(first,initial,steps);
  assert.equal(optimized.status,"ok");
  assert.deepEqual(optimized.after,checked.after);
  assert.equal(checked.execution.postconditionsEvaluated,32);
  assert.equal(optimized.execution.postconditionsEvaluated,0);
  assert.equal(optimized.execution.invariantsProven,32);
  assert.equal(optimized.execution.postconditionsProven,32);
  assert.equal(optimized.execution.invariantsEvaluated,2);
  const broken=await compileVerifiedNativeState(source.replace("requires before.x*before.y<=2 ",""),options);
  assert.equal(broken.proof.status,"failed");
  assert.notEqual(broken.proof.operations[0].proofHash,op.proofHash);
  assert.equal(broken.proof.persistent.hits,1);
  assert.deepEqual(broken.optimization.provenOperations,[]);
  const witness=broken.proof.operations[0].counterexample;
  assert.deepEqual(witness.violations,[{kind:"invariant",index:1}]);
  assert.equal(witness.before.x,"2");
  assert.equal(witness.before.y,"2");
  assert.equal(witness.after.x,"4");
  assert.equal(batchNativeState(broken,witness.before,[{operation:"mix",arguments:{}}]).status,"rejected");
});

test("a nested structural observation proves the entire scalar domain without observing unrelated fields",async()=>{
  const source="fn f(r:record(data:ints,label:text))->int requires ints_len(r.data)==2 && "+
    "-2<=ints_get(r.data,0,0)<=2 && -2<=ints_get(r.data,1,0)<=2 && ints_get(r.data,0,0)*ints_get(r.data,1,0)>=0 "+
    "ensures result>=0=ints_get(r.data,0,0)*ints_get(r.data,1,0);";
  const r=await verifyNative(source,{solver:"auto"});
  assert.equal(r.status,"proven");assert.equal(r.externalChecked,0);assert.equal(r.solverInitialized,false);
  const f=r.functions[0];
  assert.equal(f.proofMethod,"finite-domain-execution");
  assert.equal(f.projectedProducts,2);assert.equal(f.projectedCoordinates,3);
  assert.equal(f.unobservedCoordinates,1);assert.equal(f.domainCells,25);assert.equal(f.admittedCells,17);
  const bad=await verifyNative(source.replace("result>=0","result>0"),{solver:"native"});
  assert.equal(bad.status,"failed");
  const w=bad.functions[0].counterexample;
  assert.equal(w.arguments.r.data.length,2);assert.equal(w.result,"0");
  assert.equal(BigInt(w.arguments.r.data[0])*BigInt(w.arguments.r.data[1]),0n);
});

test("conditional nested record constructors preserve actual fields, regardless of declaration order",async()=>{
  const source="fn f(r:record(x:int,y:int,label:text),b:bool)->record(x:int,y:int,label:text) "+
    "requires -1<=r.x<=1 && -1<=r.y<=1 && r.x*r.y>=0 ensures result.x>=0 && result.label==r.label = "+
    "b?record(x:r.x*r.y,y:r.y,label:r.label):record(label:r.label,y:r.y,x:0);";
  const r=await verifyNative(source,{solver:"native"});
  assert.equal(r.status,"proven");assert.equal(r.functions[0].proofMethod,"finite-domain-execution");
  assert.equal(r.functions[0].domainCells,18);assert.equal(r.functions[0].admittedCells,14);
  assert.equal(r.functions[0].unobservedCoordinates,1);
  const changed=await verifyNative(source.replace("label:r.label,y:r.y,x:0","label:r.label,y:r.y,x:-1"),{solver:"native"});
  assert.equal(changed.status,"failed");assert.equal(changed.functions[0].counterexample.arguments.b,false);
  assert.equal(changed.functions[0].counterexample.result.x,"-1");
  const opaque=await verifyNative(source.replace("label:r.label,y:r.y,x:0","label:\"different\",y:r.y,x:0"),{solver:"native"});
  assert.notEqual(opaque.status,"proven");
});

test("fixed integer sequence projections preserve all indexed fallback and mutation cases",async()=>{
  const source="fn f(a:ints,i:int)->ints requires ints_len(a)==2 && -1<=ints_get(a,0,0)<=1 && "+
    "-1<=ints_get(a,1,0)<=1 && -1<=i<=2 ensures ints_get(result,i,7)==(i<0||i>=2?7:ints_get(a,0,0)*ints_get(a,1,0))"+
    "=ints_set(a,i,ints_get(a,0,0)*ints_get(a,1,0));";
  const r=await verifyNative(source,{solver:"native"});
  assert.equal(r.status,"proven");assert.equal(r.functions[0].proofMethod,"finite-domain-execution");
  assert.equal(r.functions[0].domainCells,36);
  const bad=await verifyNative(source.replace("i<0||i>=2?7:","i<0||i>=2?6:"),{solver:"native"});
  assert.equal(bad.status,"failed");
  const w=bad.functions[0].counterexample;
  assert.ok(BigInt(w.arguments.i)<0n||BigInt(w.arguments.i)>=2n);
  const empty=await verifyNative("fn f(a:ints)->int requires ints_len(a)==0 ensures result==7=ints_get(a,5,7);",{solver:"native"});
  assert.equal(empty.status,"proven");assert.equal(empty.functions[0].domainCells,1);
  const open=await verifyNative("fn f(a:ints)->int requires (ints_len(a)==2 || ints_len(a)==3) ensures result==2=ints_len(a);",{solver:"native"});
  assert.notEqual(open.status,"proven");
  const conflict=await verifyNative("fn f(a:ints)->int requires ints_len(a)==2 && ints_len(a)==3 ensures result==0=ints_len(a);",{solver:"native"});
  assert.equal(conflict.status,"failed");
  assert.equal(conflict.functions[0].status,"unreachable");
});

test("projected behavior and task evidence share the original typed argument ABI and do not narrow input goals",async()=>{
  const domain="fn f(a:ints)->int requires ints_len(a)==2 && -2<=ints_get(a,0,0)<=2 && -2<=ints_get(a,1,0)<=2";
  const a=compileNative(domain+"=ints_get(a,0,0)*ints_get(a,1,0);"),
    b=compileNative(domain+"=ints_get(a,0,0)==0?0:ints_get(a,0,0)*ints_get(a,1,0);"),
    c=compileNative(domain+"=ints_get(a,0,0)*ints_get(a,0,0);");
  const v=await createNativeVerifier({solver:"native"});
  try{
    const good=await v.compareBehavior(a,b);
    assert.equal(good.status,"preserved");assert.equal(good.functions[0].method,"finite-domain-execution");
    assert.equal(good.functions[0].domainCells,25);
    const bad=await v.compareBehavior(a,c);
    assert.equal(bad.status,"changed");
    const w=bad.functions[0].counterexample,[x,y]=w.arguments.a.map(BigInt);
    assert.equal(BigInt(w.before.value),x*y);assert.equal(BigInt(w.after.value),x*x);
    const goal=await v.verifyGoals(a,c,[{function:"f",ensures:[op("gte",variable("after.result"),literal(0))]}]);
    assert.equal(goal.status,"proven");assert.equal(goal.goals[0].domainCells,25);
    const inputs=await v.verifyGoals(a,a,[{function:"f",domain:"inputs",ensures:[op("eq",variable("after.result"),variable("before.result"))]}]);
    assert.notEqual(inputs.status,"proven");
    const repeated=await v.compareBehavior(a,b);
    assert.equal(repeated.checked,0);assert.equal(repeated.reused,1);
  }finally{await v.close();}
});

test("nested state products use the existing proof capability and keep opaque fields unchanged",async t=>{
  const cache=mkdtempSync(path.join(tmpdir(),"gs-structural-state-"));
  t.after(()=>rmSync(cache,{recursive:true,force:true}));
  const source="state item:record(balance:int,factor:int,label:text); invariant 0<=before.item.balance<=2; "+
    "invariant 0<=before.item.factor<=2; op mix() requires before.item.balance*before.item.factor<=2 "+
    "set item=record(balance:before.item.balance*before.item.factor,factor:before.item.factor,label:before.item.label) "+
    "ensures after.item.balance==before.item.balance*before.item.factor ensures after.item.label==before.item.label;";
  const options={solver:"native",proofCacheDir:cache},e=await compileVerifiedNativeState(source,options);
  assert.equal(e.proof.status,"proven");assert.deepEqual(e.optimization.provenOperations,["mix"]);
  const p=e.proof.operations[0];
  assert.equal(p.proofMethod,"finite-domain-execution");assert.equal(p.domainCells,9);assert.equal(p.admittedCells,8);
  assert.equal(p.projectedProducts,2);assert.equal(p.derivedCoordinates,3);assert.equal(p.unobservedCoordinates,1);
  const again=await compileVerifiedNativeState(source,options);
  assert.equal(again.proof.checked,0);assert.equal(again.proof.persistent.hits,2);
  const initial={item:{balance:2,factor:1,label:"arbitrary text"}},steps=Array.from({length:20},()=>({operation:"mix",arguments:{}}));
  const checked=batchNativeState(compileNativeState(source),initial,steps),verified=batchNativeState(e,initial,steps);
  assert.deepEqual(verified.after,checked.after);assert.equal(verified.after.item.label,initial.item.label);
  assert.equal(verified.execution.invariantsProven,40);assert.equal(verified.execution.postconditionsProven,40);
  assert.equal(verified.execution.postconditionsEvaluated,0);
  const broken=await compileVerifiedNativeState(source.replace("requires before.item.balance*before.item.factor<=2 ",""),options);
  assert.equal(broken.proof.status,"failed");assert.equal(broken.proof.persistent.hits,1);
  const w=broken.proof.operations[0].counterexample;
  assert.equal(w.before.item.balance,"2");assert.equal(w.before.item.factor,"2");assert.equal(w.after.item.balance,"4");
  assert.equal(batchNativeState(broken,w.before,[{operation:"mix",arguments:{}}]).status,"rejected");
});
