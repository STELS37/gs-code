import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compileNative,nativeProgramGraphStats} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

test("constructive substitution and forwarding need no solver",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source="fn f(x:int) -> int ensures result == x+1 = x+1; fn g(x:int) -> int ensures result == x+1 = f(x);";
    const a=await v.check(source);
    assert.equal(a.status,"proven");
    assert.equal(a.constructionChecked,2);assert.equal(a.nativeChecked,0);
    assert.deepEqual(a.functions.map(f=>f.proofMethod),["structural-construction","contract-forwarding"]);
    const b=await v.check(source.replace("= x+1;","= x-1;"));
    assert.equal(b.status,"failed");
    assert.equal(b.functions.filter(f=>f.status==="failed").length,2);
  }finally{await v.close();}
});

test("abstract countermodels fall back to actual execution, not false regressions",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source="fn f(x:int) -> int ensures result >= x = x+1; fn g(x:int) -> int ensures result == x+1 = f(x); fn h(x:int) -> int ensures result >= x = f(x);";
    const a=await v.check(source);assert.equal(a.status,"proven");
    assert.equal(a.compositionFallback,1);
    const b=await v.check(source.replace("= x+1;","= x+2;"));
    assert.equal(b.status,"failed");
    assert.equal(b.functions.find(f=>f.name==="g").status,"failed");
    assert.equal(b.functions.find(f=>f.name==="h").status,"proven");
    assert.equal(b.compositionReused,1);
    const c=await v.check(source.replace("= x+1;","= x-1;"));
    assert.equal(c.compositionReused,0);
    assert.equal(c.functions.filter(f=>f.status==="failed").length,3);
  }finally{await v.close();}
});

test("conditional theorems survive a separate process without repeating caller proofs",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-test-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),file=path.join(dir,"source.gs"),cache=path.join(dir,"proof");
  const source="fn f(x:int) -> int ensures result >= x = x+1; fn g(x:int) -> int ensures result >= x+3 = f(x)+3;";
  const run=text=>{
    writeFileSync(file,text);
    return JSON.parse(execFileSync(process.execPath,[cli,"native-check",file,"--solver","native","--proof-cache",cache],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  };
  const a=run(source),b=run(source.replace("= x+1;","= x+2;"));
  assert.equal(a.status,"proven");assert.equal(a.checked,2);
  assert.equal(b.status,"proven");assert.equal(b.checked,1);assert.equal(b.compositionReused,1);
  assert.equal(b.persistent.hits,1);assert.equal(b.persistent.writes,1);
  assert.equal(a.functions[1].obligationHash,b.functions[1].obligationHash);
  assert.notEqual(a.functions[1].executionHash,b.functions[1].executionHash);
});

test("composition preserves shared call DAGs and never expands a repeated computation into its source tree",async()=>{
  const depth=36,body="let q0=f(x) in "+Array.from({length:depth},(_,i)=>"let q"+(i+1)+"=q"+i+"+q"+i+" in ").join("")+"q"+depth;
  const source="fn f(x:int)->int ensures result>=0=x*x; fn g(x:int)->int ensures result>=0="+body+";";
  const p=compileNative(source,{schema:nativeGraphSchema}),stats=nativeProgramGraphStats(p);
  assert.ok(stats.source.occurrences>200000000000);
  assert.ok(stats.computation.uniqueNodes<50);
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=await v.checkProgram(p);
    assert.equal(a.status,"proven");
    assert.equal(a.functions[1].proofMethod,"contract-composition");
    assert.equal(a.functions[1].abstractCalls,1);
    assert.equal(a.functions[1].abstractValues,1);
    assert.equal(a.compositionFallback,0);
    const b=await v.checkProgram(compileNative(source.replace("=x*x;","=x*x+1;"),{schema:nativeGraphSchema}));
    assert.equal(b.status,"proven");assert.equal(b.checked,1);assert.equal(b.compositionReused,1);
    assert.equal(a.functions[1].obligationHash,b.functions[1].obligationHash);
    assert.notEqual(a.functions[1].executionHash,b.functions[1].executionHash);
  }finally{await v.close();}
});

test("pure component applications share only the same declaration and equivalent symbolic arguments",async()=>{
  const prefix="fn f(x:int)->int ensures result>=x=x+1; fn q(x:int)->int ensures result>=x=x+2;";
  const source=prefix+" fn g(x:int)->int ensures result==0=f(x+0)-f(x);";
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=await v.check(source),f=a.functions[2];
    assert.equal(a.status,"proven");assert.equal(f.proofMethod,"contract-composition");
    assert.equal(f.abstractCalls,2);assert.equal(f.abstractComponents,1);assert.equal(f.abstractValues,1);
    // Both declarations have the same interface, but different results.
    // A previously established theorem about equal calls cannot be reused.
    const b=await v.check(source.replace("f(x+0)-f(x)","f(x+0)-q(x)"));
    assert.equal(b.status,"failed");assert.equal(b.compositionReused,0);
    assert.equal(b.functions[2].counterexample.result,"-1");
    // Different argument values of one component are also distinct.
    const c=await v.check(source.replace("f(x+0)-f(x)","f(x+1)-f(x)"));
    assert.equal(c.status,"failed");assert.equal(c.functions[2].counterexample.result,"1");
  }finally{await v.close();}
});

test("equivalent reordered, reversed and duplicated contract premises preserve dependent theorems",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-conjunction-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const caller=" fn g(x:int)->int requires x>=0 && x<=5 ensures result>=x=f(x);";
  const a="fn f(x:int)->int requires x>=0 requires x<=5 ensures result>=x ensures result<=x+3=x+1;"+caller;
  const b="fn f(x:int)->int requires 5>=x && 0<=x ensures x+3>=result && x<=result && x<=result=x+2;"+caller;
  const run=async source=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{return await v.check(source);}finally{await v.close();}};
  const first=await run(a),second=await run(b);
  assert.equal(first.status,"proven");assert.equal(first.functions[1].proofMethod,"contract-forwarding");
  assert.equal(second.status,"proven");assert.equal(second.checked,1);assert.equal(second.compositionReused,1);
  assert.equal(second.persistent.hits,1);
  assert.equal(first.functions[1].obligationHash,second.functions[1].obligationHash);
  assert.notEqual(first.functions[1].executionHash,second.functions[1].executionHash);
  const weakened=await run(b.replace("x+3>=result && x<=result && x<=result=x+2","x+3>=result=x-1"));
  assert.equal(weakened.status,"failed");assert.equal(weakened.compositionReused,0);
  assert.equal(weakened.functions[1].counterexample.result,"-1");
});

test("call-safety-only components compose and persist without inventing output guarantees",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-call-safe-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source="fn leaf(x:int)->int requires x>=0=x+1; fn mid(x:int)->int requires x>=0=leaf(x); "+
    "fn top(x:int)->int requires x>=0 ensures result==0=mid(x)-mid(x);";
  const run=async text=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{return await v.check(text);}finally{await v.close();}};
  const a=await run(source);
  assert.equal(a.status,"unchecked");
  assert.equal(a.functions[0].callSafety,undefined);
  assert.equal(a.functions[1].status,"unchecked");assert.equal(a.functions[1].callSafety,"proven");
  assert.equal(a.functions[2].status,"proven");
  assert.equal(a.functions[2].proofMethod,"contract-composition");
  const b=await run(source.replace("=x+1;","=x+2;"));
  assert.equal(b.status,"unchecked");assert.equal(b.compositionReused,2);
  assert.equal(b.functions[1].callSafety,"proven");assert.equal(b.functions[2].status,"proven");
  const bad=await run(source.replace("requires x>=0=leaf(x)","=leaf(x)"));
  assert.equal(bad.status,"failed");
  assert.equal(bad.functions[1].counterexample.failure,"call-precondition");
  const unreachable=await run("fn f(x:int)->int requires x<0 && x>=0=x; fn g(x:int)->int requires x<0 && x>=0=f(x);");
  assert.equal(unreachable.functions[1].status,"unreachable");
});

test("shared abstract calls retain lazy admission and every distinct argument precondition",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const good="fn f(x:int)->int requires x>=0 ensures result>=0=x*x; "+
      "fn g(x:int)->int ensures result==0=x>=0?f(x)-f(x):0;";
    const a=await v.check(good);assert.equal(a.status,"proven");
    assert.equal(a.functions[1].proofMethod,"contract-composition");
    assert.equal(a.functions[1].abstractCalls,1);
    const bad=await v.check(good.replace("x>=0?f(x)-f(x):0","x<0?f(x)-f(x):0"));
    assert.equal(bad.status,"failed");
    assert.equal(bad.functions[1].counterexample.failure,"call-precondition");
    const nested="fn f(x:int)->int requires x>=0 ensures result==x=x; "+
      "fn g(x:int)->int ensures result==0=f(x)-f(x+0);";
    const c=await v.check(nested);assert.equal(c.status,"failed");
    assert.equal(c.functions[1].counterexample.failure,"call-precondition");
  }finally{await v.close();}
});

test("caller proofs depend only on sufficient guarantees and survive a relaxed callee admission",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-sufficient-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const callers=" fn g(x:int)->int requires x>=0 && x<=5 ensures result>=x+3=f(x)+3;"+
    " fn h(x:int)->int requires x>=0 && x<=5 ensures result<=x+13=f(x)+3;"+
    " fn z(x:int)->int requires x>=0 && x<=5 ensures result==0=f(x)-f(x);";
  const a="fn f(x:int)->int requires x>=0 && x<=5 ensures result>=x ensures result<=x+10 ensures result*result>=0=x+1;"+callers;
  const b="fn f(x:int)->int requires x>=0 ensures result>=x ensures result*result+1>0=x+15;"+callers;
  const run=async text=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{return await v.check(text);}finally{await v.close();}};
  const first=await run(a);
  assert.equal(first.status,"proven");
  assert.equal(first.functions[1].availablePremises,3);
  assert.equal(first.functions[1].requiredPremises,1);
  assert.equal(first.functions[2].requiredPremises,1);
  assert.equal(first.functions[3].requiredPremises,0);
  const second=await run(b);
  assert.equal(second.status,"failed");
  assert.equal(second.checked,2);assert.equal(second.compositionReused,2);
  assert.equal(second.persistent.hits,2);assert.equal(second.persistent.invalid,0);
  assert.equal(second.functions[1].status,"proven");
  assert.equal(second.functions[1].obligationHash,first.functions[1].obligationHash);
  assert.equal(second.functions[1].availablePremises,2);
  assert.equal(second.functions[2].status,"failed");
  assert.equal(BigInt(second.functions[2].counterexample.result)-BigInt(second.functions[2].counterexample.arguments.x),18n);
  assert.equal(second.functions[3].obligationHash,first.functions[3].obligationHash);
  // The stronger input guard has a real failing call at x=5. The old
  // theorem is not sufficient even for a caller with no output premise.
  const stricter=await run(a.replace("x>=0 && x<=5 ensures result>=x ensures","x>=0 && x<=4 ensures result>=x ensures").replace("=x+1;","=x+2;"));
  assert.equal(stricter.status,"failed");
  assert.equal(stricter.compositionReused,0);
  for(const f of stricter.functions.slice(1)){
    assert.equal(f.status,"failed");assert.equal(f.counterexample.failure,"call-precondition");
    assert.equal(f.counterexample.arguments.x,"5");
  }
});

test("incomparable sufficient cores persist in one family through alternating component implementations",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-alternative-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const caller="; fn g(x:int)->int ensures result>=x+3=f(x)+3;";
  const run=async suffix=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{
    return await v.check("fn f(x:int)->int "+suffix+caller);
  }finally{await v.close();}};
  const a=await run("ensures result>=x=x+1"),b=await run("ensures result==x+2=x+2");
  assert.equal(a.status,"proven");assert.equal(b.status,"proven");
  assert.equal(a.checked,2);assert.equal(b.checked,2);
  assert.notEqual(a.functions[1].obligationHash,b.functions[1].obligationHash);
  const c=await run("ensures result>=x=x+3"),d=await run("ensures result==x+2=x+3-1");
  for(const r of [c,d]){
    assert.equal(r.status,"proven");
    assert.equal(r.compositionReused,1);assert.equal(r.persistent.hits,1);
  }
  assert.equal(c.checked,1);
  // x+3-1 is the already established computation x+2.
  assert.equal(d.checked,0);assert.equal(d.semanticReused,1);
  assert.equal(c.functions[1].obligationHash,a.functions[1].obligationHash);
  assert.equal(d.functions[1].obligationHash,b.functions[1].obligationHash);
});

test("nested component admission and output proofs activate only the premises needed across calls",async()=>{
  const a="fn f(x:int)->int ensures result>=x ensures result<=x+5=x+1;"+
    " fn q(y:int)->int requires y>=0 ensures result>=y ensures result<=y+5=y+1;"+
    " fn g(x:int)->int requires x>=0 ensures result>=x=q(f(x));";
  const b=a.replace("ensures result<=x+5=x+1","ensures result<=x+7=x+2")
    .replace("ensures result<=y+5=y+1","ensures result<=y+8=y+3");
  const v=await createNativeVerifier({solver:"native"});
  try{
    const first=await v.check(a);
    assert.equal(first.status,"proven");
    assert.equal(first.functions[2].proofMethod,"contract-composition");
    assert.equal(first.functions[2].abstractComponents,2);
    assert.equal(first.functions[2].availablePremises,4);
    assert.equal(first.functions[2].requiredPremises,2);
    const second=await v.check(b);
    assert.equal(second.status,"proven");assert.equal(second.checked,2);
    assert.equal(second.compositionReused,1);
    assert.equal(second.functions[2].obligationHash,first.functions[2].obligationHash);
    const bad=await v.check(b.replace("ensures result>=x ensures result<=x+7=x+2","ensures result<=x+7=x-1"));
    assert.equal(bad.status,"failed");
    assert.equal(bad.compositionReused,0);
    assert.equal(bad.functions[2].counterexample.failure,"call-precondition");
  }finally{await v.close();}
});

test("a theorem with no output premises remains usable when a leaf no longer declares an output guarantee",async()=>{
  const a="fn f(x:int)->int requires x>=0 ensures result>=x=x+1;"+
    " fn g(x:int)->int requires x>=0 ensures result==0=f(x)-f(x);";
  const v=await createNativeVerifier({solver:"native"});
  try{
    const first=await v.check(a);
    assert.equal(first.status,"proven");assert.equal(first.functions[1].requiredPremises,0);
    const second=await v.check(a.replace("requires x>=0 ensures result>=x=x+1","=x-9"));
    assert.equal(second.status,"unchecked");
    assert.equal(second.functions[1].status,"proven");assert.equal(second.compositionReused,1);
    assert.equal(second.functions[1].availablePremises,0);
    assert.equal(second.functions[1].obligationHash,first.functions[1].obligationHash);
  }finally{await v.close();}
});

test("a failed conjunct does not destroy proven properties or authorize false ones",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-property-isolation-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const caller=" fn g(x:int)->int ensures result>=x+3=f(x)+3; fn h(x:int)->int ensures result<=x=f(x);";
  const source="fn f(x:int)->int ensures result>=x ensures result<=x=x+1;"+caller;
  const run=async text=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{return await v.check(text);}finally{await v.close();}};
  const a=await run(source);
  assert.equal(a.status,"failed");assert.equal(a.functions[0].status,"failed");
  assert.equal(a.functions[0].independentCallSafety,"proven");
  const atom=(r,n)=>r.functions[0].properties.find(p=>p.postconditions.includes(n));
  assert.equal(atom(a,1).status,"proven");assert.equal(atom(a,2).status,"failed");
  assert.equal(a.functions[1].status,"proven");assert.equal(a.functions[1].proofMethod,"contract-composition");
  assert.equal(a.functions[1].availablePremises,1);
  assert.equal(a.functions[2].status,"failed");assert.equal(a.functions[2].counterexample.failedPostconditions[0],1);
  assert.equal(a.propertyChecked,1);
  const b=await run(source);
  assert.equal(b.checked,0);assert.equal(b.propertyChecked,0);assert.ok(b.propertyReused>=1);
  assert.equal(atom(b,1).status,"proven");assert.equal(atom(b,2).status,"failed");
  const fixed=await run(source.replace(" ensures result<=x=x+1;","=x+1;"));
  assert.equal(fixed.functions[0].status,"proven");
  assert.equal(fixed.functions[0].proofMethod,"independent-property-composition");
  assert.equal(fixed.propertyChecked,0);
  assert.equal(fixed.functions[1].status,"proven");assert.equal(fixed.functions[2].status,"failed");
  // A changed body must not inherit a property of the old execution.
  const changed=await run(source.replace("=x+1;","=x-1;"));
  assert.equal(changed.functions[0].status,"failed");
  assert.equal(atom(changed,1).status,"failed");assert.equal(atom(changed,2).status,"proven");
  assert.equal(changed.functions[1].status,"failed");assert.equal(changed.functions[2].status,"proven");
});

test("a nested failed property retains its valid composition but not a failing call admission",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source="fn leaf(x:int)->int requires x>=0 ensures result>=x ensures result<=x=x+1; "+
      "fn mid(x:int)->int requires x>=0 ensures result>=x+1 ensures result<=x=leaf(x)+1; "+
      "fn top(x:int)->int requires x>=0 ensures result>=x=mid(x);";
    const a=await v.check(source);
    assert.equal(a.status,"failed");
    assert.equal(a.functions[0].properties.find(p=>p.postconditions[0]===1).status,"proven");
    assert.equal(a.functions[1].status,"failed");
    assert.equal(a.functions[1].properties.find(p=>p.postconditions[0]===1).status,"proven");
    assert.equal(a.functions[2].status,"proven");
    assert.equal(a.functions[2].proofMethod,"contract-composition");
    assert.ok(a.propertyCompositionChecked>=1);
    const bad=await v.check(source.replace("fn mid(x:int)->int requires x>=0","fn mid(x:int)->int"));
    assert.equal(bad.status,"failed");
    const mid=bad.functions[1],safetyWitness=mid.callSafetyWitness===0?mid.counterexample:
      mid.propertyCounterexamples[mid.callSafetyWitness-1];
    assert.equal(safetyWitness.failure,"call-precondition");
    assert.ok(mid.properties.every(p=>p.status==="failed"));
    assert.equal(mid.independentCallSafety,"failed");
    assert.equal(bad.functions[2].status,"proven");
    const unsafe=await v.check(source.replace("fn mid(x:int)->int requires x>=0","fn mid(x:int)->int").replace("fn top(x:int)->int requires x>=0","fn top(x:int)->int"));
    assert.equal(unsafe.functions[2].status,"failed");
    assert.equal(unsafe.functions[2].counterexample.failure,"call-precondition");
  }finally{await v.close();}
});

test("one conjunct of a single postcondition is established independently of the other",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const r=await v.check("fn f(x:int)->int ensures result>=x && result<=x=x+1; fn g(x:int)->int ensures result>=x=f(x);");
    assert.equal(r.status,"failed");assert.equal(r.functions[0].postconditions,1);
    assert.equal(r.functions[0].properties.length,2);
    assert.ok(r.functions[0].properties.every(p=>p.postconditions[0]===1));
    assert.equal(r.functions[0].properties.filter(p=>p.status==="proven").length,1);
    assert.equal(r.functions[0].properties.filter(p=>p.status==="failed").length,1);
    assert.equal(r.functions[1].status,"proven");
    assert.equal(r.functions[1].proofMethod,"contract-forwarding");
  }finally{await v.close();}
});

test("unchanged executable semantics preserve properties through independent specification edits",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-property-revision-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const run=async text=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{return await v.check(text);}finally{await v.close();}};
  const a=await run("fn f(x:int)->int ensures result>=x ensures result<=x+2=x+1;");
  assert.equal(a.status,"proven");assert.equal(a.propertyChecked,0);assert.equal(a.propertyPersistent.writes,1);
  const b=await run("fn f(y:int)->int ensures result<=y+2 ensures y<=result ensures result<y=y+1;");
  assert.equal(b.status,"failed");assert.equal(b.propertyReused,2);assert.equal(b.propertyChecked,1);
  assert.equal(b.functions[0].properties.filter(p=>p.status==="proven").length,2);
  assert.equal(b.functions[0].properties.filter(p=>p.status==="failed").length,1);
  assert.deepEqual(b.functions[0].counterexample.failedPostconditions,[3]);
  assert.equal(b.propertyPersistent.hits,1);
  const c=await run("fn f(z:int)->int ensures z<=result=z+1;");
  assert.equal(c.status,"proven");assert.equal(c.checked,0);assert.equal(c.propertyChecked,0);
  assert.equal(c.propertyReused,1);
});

test("undecided properties cannot erase established observations or repeat residual search in one pass",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-property-unknown-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source="fn f(x:int,y:int)->int ensures result==x*y ensures (x>=0 && y>=0 ? result>=0 : true)=x*y; "+
    "fn g(x:int,y:int)->int ensures result==x*y=f(x,y);";
  const run=async()=>{const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});try{return await v.check(source);}finally{await v.close();}};
  const a=await run();
  assert.equal(a.status,"unknown");assert.equal(a.functions[0].status,"unknown");
  assert.equal(a.functions[0].properties.find(p=>p.postconditions[0]===1).status,"proven");
  assert.equal(a.functions[0].properties.find(p=>p.postconditions[0]===2).status,"unknown");
  assert.equal(a.functions[1].status,"proven");assert.equal(a.functions[1].proofMethod,"contract-forwarding");
  const b=await run();
  assert.equal(b.status,"unknown");assert.equal(b.functions[1].status,"proven");
  assert.equal(b.functions[0].properties.find(p=>p.postconditions[0]===2).status,"unknown");
  assert.equal(b.propertyChecked,1);assert.ok(b.propertyReused>=1);
  assert.equal(b.propertyPersistent.hits,1);
});
