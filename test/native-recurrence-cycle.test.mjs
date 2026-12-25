import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {countedRecurrence,executeStateRecurrence} from "../src/native-recurrence-state.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {compileNativeFirmware} from "../src/native-machine-selfhost.mjs";
import {verifyNative} from "../src/native-proof.mjs";
import {machineResidueClass,machineResidueImage} from "../src/native-machine-control-codegen.mjs";
import {machineControlPlan,sharedMachineControlPlans} from "../src/native-machine-control.mjs";
import {machineFunction} from "../src/native-machine-domain.mjs";
import {eventPhaseCertificate} from "../src/native-recurrence-event.mjs";
import {dynamicEventNames,computedGuardNames,arithmeticObservationNames,eventProjectionNames,eventCases,eventReference} from "./native-event-cases.mjs";

const source=readFileSync(new URL("../examples/native-control-cycle.gs",import.meta.url),"utf8"),program=compileNative(source);
const load=async m=>(await import("data:text/javascript,"+encodeURIComponent(m.source))).nativeFunctions;
const fn=name=>program.functions.find(f=>f.name===name),rec=name=>countedRecurrence(fn(name));
const run=(name,args)=>runNativeProgram(program,name,Object.fromEntries(fn(name).parameters.map((p,i)=>[p.name,args[i]])));
const step=name=>(...args)=>run(name,args);
const raw=r=>Buffer.from(r.hex,"hex"),options=r=>({target:r.target,width:r.evidence.width,interpretation:r.evidence.interpretation});
const T=n=>n*(n-1n)/2n,S2=n=>n*(n-1n)*(2n*n-1n)/6n;
const max0=n=>n>0n?n:0n;
const altSum=n=>3n*(n/2n)+2n*(n%2n);
const clockSum=(n,start,k)=>n*(start+k)+2n*T(n)+k*(n*(start+1n)**2n+4n*(start+1n)*T(n)+4n*S2(n));
const names=["cycle_even","cycle_odd","cycle_clock_projection","cycle_rot_projection","cycle_arbitrary","cycle_any_three",
  "cycle_any_four","cycle_any_six","cycle_dynamic_entry","cycle_polynomial","cycle_signed_residue","cycle_full_abi","cycle_any_clock"];
const allNames=[...names,...eventProjectionNames];
const rotSum=n=>9n*(n/3n)+[0n,1n,5n][Number(n%3n)];
function reference(name,values){
  const [n,c=0n,y=0n,z=0n]=values,k=max0(n);
  if(name==="cycle_arbitrary")return altSum(k);
  if(name==="cycle_any_three")return rotSum(k);
  if(name==="cycle_any_four"||name==="cycle_any_six"){
    let x=name==="cycle_any_four"?1n:-1n,y=0n,a=0n;
    for(let i=0n;i<k;i++){a+=x<0n?1n:4n;[x,y]=[-y,name==="cycle_any_four"?x:x+y];}
    return a;
  }
  if(name==="cycle_dynamic_entry")return c===0n?2n*k*y:(3n*(k/2n)+(k%2n)*(c<0n?1n:2n))*y;
  if(name==="cycle_polynomial")return rotSum(n*n+c*c);
  if(name==="cycle_signed_residue")return n*n%3n;
  if(name==="cycle_full_abi")return rotSum(k)+c+y+z;
  if(name==="cycle_any_clock"){const b=k/2n;return clockSum(b,0n,3n)+(k%2n)*(2n*b+3n);}
  return expected(name,n,c);
}
function expected(name,n,c=0n){
  switch(name){
    case "cycle_even":return 3n*max0(n)*c;
    case "cycle_odd":return n<0n?0n:(3n*n+2n)*c;
    case "cycle_clock_projection":return n<0n?0n:clockSum(n,0n,3n)+2n*n+3n;
    case "cycle_rot_projection":return n<0n?0n:9n*n+5n;
    default:throw Error(name);
  }
}
function samples(name,width=32){
  if(eventProjectionNames.includes(name))return eventCases(name,width);
  let seed=0x16ad13n;
  const rnd=m=>BigInt.asUintN(64,seed=seed*6364136223846793005n+1442695040888963407n)%m;
  const limit=name==="cycle_clock_projection"?50n:name==="cycle_any_clock"?100n:name==="cycle_polynomial"?20n:1000n;
  return Array.from({length:64},(_,j)=>{
    const n=j===0?-10n:j===1?-1n:j===2?0n:j===3?1n:j===4?limit:rnd(limit+11n)-10n,
      c=j===0?-1000n:j===1?1000n:j===2?0n:rnd(2001n)-1000n,
      bound=1n<<BigInt(width-1),edge=[-bound,-bound+1n,-1n,0n,1n,bound-2n,bound-1n],
      signed=j<edge.length?edge[j]:BigInt.asIntN(width,rnd(1n<<BigInt(width))),
      values=name==="cycle_signed_residue"?[signed]:name==="cycle_dynamic_entry"?[n,signed,c]:
        name==="cycle_polynomial"?[n,rnd(41n)-20n]:name==="cycle_full_abi"?[n,rnd(201n)-100n,rnd(201n)-100n,rnd(201n)-100n]:
        fn(name).parameters.length===2?[n,c]:[n];
    return {name,values,expected:reference(name,values)};
  });
}

test("machine residue permutation is exact on the full signed byte domain",()=>{
  for(let p=2n;p<=31n;p++)if(p%2n!==0n||(p&(p-1n))===0n)for(let r=0n;r<p;r++){
    const c=machineResidueClass(p,r,8);
    for(let x=-128n;x<128n;x++){
      const want=(x%p+p)%p===r,actual=c.mask!==undefined?
        (x&c.mask)===c.limit:BigInt.asUintN(8,(x+c.offset)*c.inverse)<=c.limit;
      assert.equal(actual,want);
    }
  }
});

test("one signed modular image partitions every odd residue on the complete byte domain",t=>{
  let checks=0;
  for(let p=3n;p<=31n;p+=2n)for(let r=0n;r<p;r++){
    const c=machineResidueImage(p,r,8);
    for(let x=-128n;x<128n;x++){
      const v=BigInt.asIntN(8,c.coefficient*x+c.constant);
      assert.equal(v>=c.lo&&v<c.hi,(x%p+p)%p===r);
      checks++;
    }
  }
  t.diagnostic(JSON.stringify({residueImageChecks:checks}));
});

test("shared polynomial and modular observations refine the entire source decision graph",t=>{
  const names=["event_threshold","event_down","event_stride","event_reverse"],metrics=[];
  const polynomial=(ts,values)=>ts.reduce((sum,t)=>{
    let v=t.coefficient;
    for(let j=0;j<t.powers.length;j+=2)v*=values[t.powers[j]]**BigInt(t.powers[j+1]);
    return sum+v;
  },0n);
  function leaf(plan,inputs,width){
    const values=inputs.slice();
    for(const o of plan.observations??[]){
      const v=polynomial(o.terms,values);
      values.push(o.modular?BigInt.asIntN(width,v):v);
    }
    let n=plan.root;
    while(n.kind==="branch"){
      const g=n.guard;
      let truth;
      if(g.computed){
        const v=polynomial(g.terms,values);truth=g.op==="lt"?v<0n:v===0n;
      }else if(g.op==="residue"){
        const p=BigInt(g.right.modulus);truth=(values[g.left]%p+p)%p===BigInt(g.right.value);
      }else{
        const a=values[g.left],b=g.right.kind==="parameter"?values[g.right.index]:BigInt(g.right.value);
        truth=g.op==="lt"?a<b:a===b;
      }
      n=truth?n.yes:n.no;
    }
    return n;
  }
  let checkedPaths=0;
  for(const target of ["x86_64-sysv","armv7m-thumb","riscv32-ilp32"])for(const name of names){
    const {fn}=machineFunction(program,name,target),base=machineControlPlan(fn,target),
      variants=sharedMachineControlPlans(fn,target,base),width=target==="x86_64-sysv"?64:32;
    assert.ok(variants.some(p=>p.observations?.length===2));
    for(const v of variants.slice(1))for(const c of eventCases(name)){
      assert.equal(leaf(v,c.values,width),leaf(base,c.values,width));checkedPaths++;
    }
    const a=compileNativeMachine(program,name,{target,optimize:false}),b=compileNativeMachine(program,name,{target,storage:"registers"}),
      v=verifyNativeMachine(program,name,raw(b),options(b));
    assert.deepEqual(v,b.evidence);assert.equal(v.stackBytes,0);assert.equal(v.control.guardObservations,2);assert.ok(v.control.sharedObservations>=2);
    assert.ok(v.control.reusedGuardComputations>=20);assert.ok(v.control.decisions<base.decisions.length);
    assert.ok(v.bytes<a.evidence.bytes);assert.ok(v.control.maxPathInstructions<a.evidence.control.maxPathInstructions);
    const corrupt=raw(b);corrupt[0]^=1;assert.throws(()=>verifyNativeMachine(program,name,corrupt,options(b)));
    metrics.push({name,target,baselineBytes:a.evidence.bytes,optimizedBytes:v.bytes,baselinePath:a.evidence.control.maxPathInstructions,
      optimizedPath:v.control.maxPathInstructions,observations:v.control.sharedObservations,stack:v.stackBytes});
  }
  t.diagnostic(JSON.stringify({checkedPaths,metrics}));
});

test("cross-leaf polynomial residency uses dominating publications and exact decoded substitution",t=>{
  let paths=0;const metrics=[];
  const dir=mkdtempSync(join(tmpdir(),"gs-machine-observation-proof-"));
  try{
    for(const target of ["x86_64-sysv","armv7m-thumb","riscv32-ilp32"])for(const name of arithmeticObservationNames){
      const {fn}=machineFunction(program,name,target),base=machineControlPlan(fn,target),
        variants=sharedMachineControlPlans(fn,target,base),width=target==="x86_64-sysv"?64:32;
      if(name==="shared_product"){
        assert.ok(variants.some(p=>p.observationAt&&[...p.observationAt.keys()].some(n=>n!==p.root)));
      }
      if(name==="shared_wrapped")assert.ok(variants.some(p=>p.observations?.some(o=>o.leafOnly&&o.modular)));
      const before=compileNativeMachine(program,name,{target,optimize:false}),
        after=compileNativeMachine(program,name,{target,storage:"registers",objective:"size",proofCacheDir:dir}),
        evidence=verifyNativeMachine(program,name,raw(after),options(after)),c=evidence.control;
      assert.equal(evidence.stackBytes,0);
      // The size objective may correctly reject an equal-sized hoist
      // with a longer execution path. Thumb's mixed-degree factor case
      // exposes precisely that tradeoff; the proposal must still exist.
      const equalSizeFactor=name==="shared_factor"&&target==="armv7m-thumb";
      if(equalSizeFactor)assert.ok(variants.some(p=>p.leafBodies?.size>=2));
      else{
        assert.ok(c.observedLeaves>=2,name+" "+target);
        assert.ok(c.leafObservationUses>=c.observedLeaves);
      }
      if(name==="shared_product")assert.ok(c.deferredObservations>=1);
      if(name==="shared_bridge")assert.equal(c.guardObservations,1);
      assert.ok(evidence.bytes<before.evidence.bytes);
      const latency=compileNativeMachine(program,name,{target});
      if(name==="shared_square"||name==="shared_bridge"){
        assert.ok(latency.evidence.control.observedLeaves>=2);
        if(name==="shared_square")assert.ok(latency.evidence.control.deferredObservations>=1);
      }
      assert.ok(latency.selection.estimatedPathCost<=after.selection.estimatedPathCost);
      assert.ok(evidence.bytes<=latency.evidence.bytes);
      assert.equal(compileNativeMachine(program,name,{target,storage:"registers",objective:"size",proofCacheDir:dir}).evidence.cacheStatus,"hit");
      for(const a of eventCases(name,width))assert.equal(run(name,a.values),a.expected);
      paths+=eventCases(name,width).length;
      // A changed first transfer or publication instruction cannot be
      // justified by the reconstructed placement and decoded semantics.
      const bad=raw(after);bad[0]^=1;assert.throws(()=>verifyNativeMachine(program,name,bad,options(after)));
      metrics.push({name,target,before:before.evidence.bytes,after:evidence.bytes,baselinePath:before.evidence.control.maxPathInstructions,
        path:c.maxPathInstructions,observedLeaves:c.observedLeaves,deferred:c.deferredObservations});
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({paths,metrics}));
});

test("SMT proves arbitrary count residue bounds and multivariate polynomial counts",async()=>{
  const src=source+"\nfn arbitrary_proof(n:int)->int requires n>=0 ensures 2*result>=3*n && 2*result<=3*n+1=ints_get(iterate(cycle_alt_step,n,ints(1,0),1),1,0);";
  const r=await verifyNative(src,{solver:"auto"});
  assert.equal(r.functions.find(f=>f.name==="arbitrary_proof").status,"proven");
  for(const name of ["cycle_polynomial","cycle_dynamic_entry","cycle_any_clock"])for(const c of samples(name)){
    assert.equal(run(name,c.values),c.expected);
  }
});

test("control repetition separates growing data from exact branch words",async t=>{
  const a=await load(compileNativeModule(program)),n=10n**12n,b=n/2n,m={},c={},r={},q={},z={};
  const alt=rec("cycle_alt_step");
  assert.ok(alt.events.cycles.length>alt.events.cycleKernels.length);
  assert.ok(alt.events.cycles.every(x=>Object.isFrozen(x)&&Object.isFrozen(x.conditions)));
  assert.deepEqual(executeStateRecurrence(n,[1n,0n],[1n],alt,step("cycle_alt_step"),m),[1n,3n*b]);
  assert.equal(m.matrixVectorProducts,1);assert.equal(m.controlRuns,1);assert.equal(m.originalSteps,undefined);
  assert.deepEqual(a.cycle_alt(n,[1n,0n],1n),[1n,3n*b]);
  assert.deepEqual(executeStateRecurrence(n,[1n,0n],[3n],rec("cycle_clock_step"),step("cycle_clock_step"),c,7n),[1n,clockSum(b,7n,3n)]);
  assert.equal(c.controlPeriod,2);assert.ok(c.matrixVectorProducts<=3);
  assert.deepEqual(executeStateRecurrence(n,[0n,1n,2n,0n],[],rec("cycle_rot_step"),step("cycle_rot_step"),r),[1n,2n,0n,9n*(n/3n)+1n]);
  assert.equal(r.controlPeriod,3);
  assert.deepEqual(executeStateRecurrence(n,[3n,5n],[7n],rec("cycle_nonlinear_step"),step("cycle_nonlinear_step"),q,11n),[3n,5n+3n*(b*11n+2n*T(b))+63n*b]);
  assert.deepEqual(a.cycle_scale(1000n,[1n,0n]),[2n**1000n,2000n]);
  const reset=rec("cycle_reset_step");assert.ok(reset.events.nodes.some(v=>v.kernel===null));
  assert.deepEqual(executeStateRecurrence(n,[1n,0n],[],reset,step("cycle_reset_step"),z),[1n,0n]);
  assert.equal(z.controlRuns,1);
  t.diagnostic(JSON.stringify({logicalSteps:String(n),alternating:m,clock:c,rotation:r,nonlinear:q,reset:z}));
});

test("finite control blocks stop exactly before threshold and equality events",async t=>{
  const n=10n**12n,a=await load(compileNativeModule(program)),p=rec("cycle_threshold_step"),q=rec("cycle_pulse_step");
  assert.ok(p.events.cycles.some(c=>c.finite&&c.conditions.some(g=>g.drift!==undefined)));
  assert.ok(q.events.cycles.some(c=>c.finite&&c.conditions.some(g=>g.kind==="eq"&&g.drift!==undefined)));
  const metrics=[];
  for(const threshold of [300000000000n,300000000001n,300000000002n,300000000003n]){
    let lo=0n,hi=n;
    while(lo<hi){const mid=(lo+hi)/2n;if(altSum(mid)>=threshold)hi=mid;else lo=mid+1n;}
    const want=[1n,altSum(n)+100n*(n-lo)],m={};
    assert.deepEqual(executeStateRecurrence(n,[1n,0n],[threshold,1n],p,step("cycle_threshold_step"),m),want);
    assert.deepEqual(a.cycle_threshold(n,[1n,0n],threshold,1n),want);
    assert.ok(m.controlRuns<=3);assert.ok((m.originalSteps??0)<=4);
    metrics.push({threshold:String(threshold),...m});
  }
  const start=27n,huge=10n**40n+1n;
  for(const pulse of [start-1n,start,start+1n,start+huge/2n,start+huge-1n,start+huge]){
    const m={},want=[-1n,altSum(huge)+(pulse>=start&&pulse<start+huge?100n:0n)];
    assert.deepEqual(executeStateRecurrence(huge,[1n,0n],[pulse],q,step("cycle_pulse_step"),m,start),want);
    assert.ok((m.originalSteps??0)<=5);
  }
  t.diagnostic(JSON.stringify({logicalSteps:String(n),thresholds:metrics}));
});

test("control certificates agree with original execution on signed seeds, captures, shapes and clocks",async()=>{
  const a=await load(compileNativeModule(program)),b=await load(compileNativeModule(program,{optimize:false}));
  let seed=0x53f73n;
  const rnd=m=>Number(BigInt.asUintN(32,seed=seed*1664525n+1013904223n)%BigInt(m));
  const specs=[["cycle_alt",2,1],["cycle_clock",2,1],["cycle_rot",4,0],["cycle_nonlinear",2,1],
    ["cycle_scale",2,0],["cycle_threshold",2,2],["cycle_pulse",2,1],["cycle_reset",2,0]];
  for(const [name,width,captures] of specs)for(let j=0;j<240;j++){
    const n=BigInt(rnd(121)-3),length=j%9===0?rnd(width+3):width,
      state=Array.from({length},()=>BigInt(rnd(15)-7)),cs=Array.from({length:captures},()=>BigInt(rnd(31)-15));
    // A zero sign may repeatedly square the reset coordinate. Use a
    // bounded direct count on that unaccelerated explosive orbit.
    const count=name==="cycle_reset"&&(state[0]??1n)===0n?BigInt(rnd(5)):n,args=[count,state,...cs],want=b[name](...args);
    assert.deepEqual(a[name](...args),want,name);
    assert.deepEqual(run(name,args),want,name);
  }
});

test("fixed and dynamic count residues reach symbolic contracts and machine proof",async t=>{
  const proof=await verifyNative(source+"\nfn verified(n:int,c:int)->int requires n>=0 ensures result==(3*n+2)*c=ints_get(iterate(cycle_alt_step,2*n+1,ints(1,0),c),1,0);",{solver:"auto"});
  assert.equal(proof.functions.find(f=>f.name==="verified").status,"proven");
  const dir=mkdtempSync(join(tmpdir(),"gs-control-proof-")),metrics=[];
  try{
    for(const target of ["x86_64-sysv","armv7m-thumb","riscv32-ilp32"]){
      for(const name of names){
        const r=compileNativeMachine(program,name,{target,proofCacheDir:dir}),v=verifyNativeMachine(program,name,raw(r),options(r));
        assert.equal(v.recurrences.steps[0].representation,"proved-control-block-residue");
        assert.equal(compileNativeMachine(program,name,{target,proofCacheDir:dir}).evidence.cacheStatus,"hit");
        const corrupt=raw(r);corrupt[corrupt.length-1]^=0x80;assert.throws(()=>verifyNativeMachine(program,name,corrupt,options(r)));
        metrics.push({target,name,bytes:v.bytes,instructions:v.instructions});
      }
      const full=compileNativeMachine(program,"cycle_full_abi",{target});
      if(target==="armv7m-thumb"){
        assert.equal(full.evidence.stackBytes,8);
        assert.equal(full.evidence.stackReads,4);assert.equal(full.evidence.stackWrites,4);
        assert.throws(()=>compileNativeMachine(program,"cycle_full_abi",{target,storage:"registers"}),/private stack/);
      }
      const parity=compileNativeMachine(program,"cycle_arbitrary",{target}),broken=raw(parity);
      const needle=target==="x86_64-sysv"?Buffer.from([0x48,0xf7,0xc7,1]):target==="armv7m-thumb"?Buffer.from([0x10,0xf0,1,0x0f]):Buffer.from([0x13,0x7f,0x15,0]);
      const offset=broken.indexOf(needle);assert.ok(offset>=0,target);broken[offset+needle.length-2]^=1;
      assert.throws(()=>verifyNativeMachine(program,"cycle_arbitrary",broken,options(parity)));
    }
    const changed=compileNative(source.replace("ints_get(s,0,1)<0?c:2*c","ints_get(s,0,1)<0?c:3*c"));
    const old=compileNativeMachine(program,"cycle_odd",{proofCacheDir:dir}),next=compileNativeMachine(changed,"cycle_odd",{proofCacheDir:dir});
    assert.equal(old.evidence.functionHash,next.evidence.functionHash);assert.notEqual(old.evidence.executionHash,next.evidence.executionHash);
    assert.throws(()=>verifyNativeMachine(changed,"cycle_odd",raw(old),options(old)));
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify(metrics));
});

test("dynamic phase partitions establish exact moving boundaries and preserve absolute time",async t=>{
  const a=await load(compileNativeModule(program)),b=await load(compileNativeModule(program,{optimize:false}));
  let comparisons=0;
  for(const name of dynamicEventNames){
    const stepName=name==="event_pulse"?"cycle_pulse_step":name==="event_threshold"?"cycle_threshold_step":name+"_step",
      plan=rec(stepName),certificate=eventPhaseCertificate(plan);
    assert.ok(certificate,name);
    assert.equal(typeof plan.events.phaseKey,"string");
    assert.equal(certificate.monotone??false,["event_threshold","event_down"].includes(name));
    if(name==="event_dual")assert.equal(certificate.cuts.length,2);
    if(["event_stride","event_reverse","event_sparse_pulse"].includes(name))
      assert.equal(BigInt(certificate.cuts[0].stride)**2n,9n);
    for(const c of eventCases(name)){
      assert.equal(b[name](...c.values),c.expected,name);
      assert.equal(a[name](...c.values),c.expected,name);
      assert.equal(run(name,c.values),c.expected,name);comparisons++;
    }
  }
  const n=10n**12n,c=300000000001n;
  const huge=compileNative(source+"\nfn huge(n:int,c:int)->int=ints_get(iterate(cycle_threshold_step,n,ints(1,0),c,1),1,0);");
  const h=await load(compileNativeModule(huge));
  let lo=0n,hi=n;
  while(lo<hi){const mid=(lo+hi)/2n;if(altSum(mid)>=c)hi=mid;else lo=mid+1n;}
  assert.equal(h.huge(n,c),altSum(n)+100n*(n-lo));
  t.diagnostic(JSON.stringify({comparisons,logicalIterations:String(n)}));
});

test("dynamic event machine proofs bind the phase identity and computed guard frame",t=>{
  const metrics=[];
  for(const target of ["x86_64-sysv","armv7m-thumb","riscv32-ilp32"])for(const name of eventProjectionNames){
    const r=compileNativeMachine(program,name,{target}),bytes=raw(r),v=verifyNativeMachine(program,name,bytes,options(r));
    assert.deepEqual(v,r.evidence);
    if(dynamicEventNames.includes(name)){
      assert.equal(v.recurrences.steps[0].representation,"proved-dynamic-event-composition");
      assert.match(v.recurrences.steps[0].phaseIdentity,/^[a-f0-9]{64}$/);
    }else if(computedGuardNames.includes(name)){
      if(target==="armv7m-thumb"){
        assert.ok(v.stackBytes>=16);
        assert.throws(()=>compileNativeMachine(program,name,{target,storage:"registers"}),/private stack frame/);
      }else{
        assert.equal(v.stackBytes,0);
        assert.equal(compileNativeMachine(program,name,{target,storage:"registers"}).hex,r.hex);
      }
      // Mutate the actual argument-preserving arithmetic prefix or
      // its private frame; the independent decoder must reject it.
      bytes[0]^=1;assert.throws(()=>verifyNativeMachine(program,name,bytes,options(r)));
    }
    metrics.push({target,name,bytes:v.bytes,maxPath:v.control.maxPathInstructions,stack:v.stackBytes});
  }
  const unsafe=compileNative("fn f(x:int,y:int)->int=x*x+y<0?1:2;");
  for(const target of ["x86_64-sysv","armv7m-thumb","riscv32-ilp32"])
    assert.throws(()=>compileNativeMachine(unsafe,"f",{target}),/signed machine word/);
  t.diagnostic(JSON.stringify(metrics));
});

test("x86-64 executes verified control-block quotients and residual prefixes",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-control-x86-"));let calls=0;
  try{
    const objects=[],decls=[],checks=[];
    for(const name of allNames)for(const [optimize,objective,suffix] of [[false,"latency","_base"],[true,"latency","_opt"],
      ...(arithmeticObservationNames.includes(name)?[[true,"size","_size"]]:[])]){
      const r=compileNativeMachine(program,name,{optimize,objective}),symbol=r.symbol+suffix,
        asm=join(dir,symbol+".s"),obj=join(dir,symbol+".o"),bin=join(dir,symbol+".bin");
      writeFileSync(asm,r.assembly.replaceAll(r.symbol,symbol));execFileSync("gcc",["-c",asm,"-o",obj]);
      execFileSync("objcopy",["-O","binary","-j",".text",obj,bin]);assert.deepEqual(readFileSync(bin),raw(r));
      objects.push(obj);decls.push("extern int64_t "+symbol+"("+fn(name).parameters.map(()=>"int64_t").join(",")+");");
      for(const c of samples(name,64)){
        const literal=v=>v===-(1n<<63n)?"(-9223372036854775807LL-1LL)":String(v)+"LL";
        checks.push("if("+symbol+"("+c.values.map(literal).join(",")+")!="+c.expected+")return "+(calls%250+1)+";");calls++;
      }
    }
    const file=join(dir,"test.c"),exe=join(dir,"test");
    writeFileSync(file,["#include <stdint.h>",...decls,"int main(void){",...checks,"return 0;}"].join("\n"));
    execFileSync("gcc",["-O1",file,...objects,"-o",exe]);execFileSync(exe);
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualControlCalls:calls}));
});

test("Cortex-M3 reset image executes verified control-block projections",{
  skip:spawnSync("qemu-system-arm",["--version"]).status!==0,timeout:30000
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-control-arm-"));let calls=0;
  try{
    for(const [optimize,objective,names] of [[false,"latency",allNames],[true,"latency",allNames],[true,"size",arithmeticObservationNames]]){
      const cases=names.flatMap(name=>samples(name)),wanted=Buffer.alloc(cases.length*4);calls+=cases.length;
      cases.forEach((c,i)=>wanted.writeUInt32LE(Number(BigInt.asUintN(32,c.expected)),i*4));
      const r=compileNativeFirmware(program,cases.map(c=>({function:c.name,arguments:Object.fromEntries(fn(c.name).parameters.map((p,i)=>[p.name,String(c.values[i])]))})),{optimize,objective,testExit:true}),
        file=join(dir,"image.bin");writeFileSync(file,r.image);
      const run=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio",
        "-semihosting-config","enable=on,target=native","-kernel",file],{timeout:20000,maxBuffer:1024*1024});
      assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());assert.deepEqual(run.stdout,wanted);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify({actualControlCalls:calls}));
});
