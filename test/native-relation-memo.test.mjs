import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {openNativeProofCache} from "../src/native-machine-verify.mjs";

const fixture=t=>{const d=mkdtempSync(path.join(tmpdir(),"gs-relation-memo-"));t.after(()=>rmSync(d,{recursive:true,force:true}));return d;};
const v=name=>({op:"var",name}),lit=value=>({op:"literal",value}),op=(op,...args)=>({op,args});
const goal=(name,amount)=>({function:name,ensures:[op("eq",v("after.result"),op("add",v("before.result"),lit(amount)))]});
const before="fn f(x:int) -> int = x+1; fn g(x:int) -> int = f(x);";
const after="fn f(x:int) -> int = x+2; fn g(x:int) -> int = f(x);";

test("independent processes reuse goal and behavior evidence and rebind actual counterexamples",t=>{
  const directory=fixture(t);
  const proof=new URL("../src/native-proof.mjs",import.meta.url).href,lang=new URL("../src/native-language.mjs",import.meta.url).href;
  const program="import {createNativeVerifier} from "+JSON.stringify(proof)+";import {compileNative} from "+JSON.stringify(lang)+";"+
    'const [dir,old,next,goals]=process.argv.slice(1);const v=await createNativeVerifier({solver:"native",proofCacheDir:dir});'+
    'try{const a=compileNative(old),b=compileNative(next);console.log(JSON.stringify({goals:await v.verifyGoals(a,b,JSON.parse(goals)),impact:await v.compareBehavior(a,b),sqlite:process.moduleLoadList.some(s=>/sqlite/i.test(s))}));}finally{await v.close();}';
  const run=(old,next,goals)=>JSON.parse(execFileSync(process.execPath,["--input-type=module","-e",program,directory,old,next,JSON.stringify(goals)],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  const first=run(before,after,[goal("f",1),goal("f",5)]);
  assert.equal(first.goals.status,"failed");assert.equal(first.goals.checked,2);
  assert.equal(first.impact.checked,1);assert.equal(first.impact.status,"changed");
  assert.equal(first.goals.persistent.writes,2);assert.equal(first.impact.persistent.writes,1);
  const renamed=s=>s.replaceAll("x","y");
  const second=run(renamed(before),renamed(after),[goal("f",1),goal("f",5)]);
  assert.equal(second.goals.checked,0);assert.equal(second.goals.persistent.hits,2);
  assert.equal(second.impact.checked,0);assert.equal(second.impact.persistent.hits,1);
  assert.equal(second.goals.nativeChecked+second.impact.nativeChecked,0);
  assert.equal(second.goals.goals[1].status,"failed");
  assert.deepEqual(Object.keys(second.goals.goals[1].counterexample.arguments),["y"]);
  assert.deepEqual(Object.keys(second.impact.functions[0].counterexample.arguments),["y"]);
  assert.equal(second.sqlite,false);
  // A different goal must not consume the proof of either prior goal.
  const changed=run(before,after,[goal("f",2)]);
  assert.equal(changed.goals.checked,1);assert.equal(changed.goals.status,"failed");
  assert.equal(changed.impact.checked,0);
});
test("altered relational evidence is rejected and unresolved outcomes are not retained",async t=>{
  const directory=fixture(t),a=compileNative(before),b=compileNative(after);
  const run=async()=>{
    const verifier=await createNativeVerifier({solver:"native",proofCacheDir:directory});
    try{return await verifier.verifyGoals(a,b,[goal("f",5)]);}finally{await verifier.close();}
  };
  const first=await run();assert.equal(first.status,"failed");
  const file=path.join(directory,readdirSync(directory).find(n=>n.endsWith(".pack")));
  const pack=JSON.parse(readFileSync(file,"utf8"));
  pack.rows[0][2]=JSON.stringify({status:"proven"});
  writeFileSync(file,JSON.stringify(pack));
  const next=await run();
  assert.equal(next.status,"failed");assert.equal(next.persistent.invalid,1);assert.equal(next.checked,1);
  const disk=openNativeProofCache(directory);
  try{
    assert.equal(disk.writeRelations("goal",new Map([["a".repeat(64),{status:"unknown"}]])),0);
    assert.equal(disk.readRelation("goal","a".repeat(64)).status,"miss");
    assert.equal(disk.readRelation("behavior","a".repeat(64)).status,"miss");
  }finally{disk.close();}
});
test("a verification read pass uses one shard snapshot and the next pass observes new entries",t=>{
  const dir=fixture(t),a=openNativeProofCache(dir),b=openNativeProofCache(dir);
  const first="a".repeat(64),second="a".repeat(62)+"8a";
  try{
    a.write(new Map([[first,{status:"proven",postconditions:1}]]));
    a.beginRead();
    assert.equal(a.read(first).status,"hit");
    b.write(new Map([[second,{status:"proven",postconditions:1}]]));
    // Both keys map to the same shard. Existing evidence remains valid even
    // if this pass does not see another agent's latest cache additions.
    assert.equal(a.read(second).status,"miss");
    a.endRead();
    assert.equal(a.read(second).status,"hit");
  }finally{a.close();b.close();}
});

test("nonlinear relational evidence retains the backend that established it",async t=>{
  const directory=fixture(t),a=compileNative("fn f(x:int,y:int) -> int requires x >= 0 && y >= 0 = 0;"),b=compileNative("fn f(x:int,y:int) -> int requires x >= 0 && y >= 0 = x*y;");
  const goals=[{function:"f",ensures:[op("gte",v("after.result"),lit(0))]}];
  const run=async solver=>{
    const verifier=await createNativeVerifier({solver,proofCacheDir:directory});
    try{return {goals:await verifier.verifyGoals(a,b,goals),impact:await verifier.compareBehavior(a,b)};}
    finally{await verifier.close();}
  };
  const first=await run("z3");
  assert.equal(first.goals.status,"proven");assert.equal(first.impact.status,"changed");
  assert.equal(first.goals.externalChecked,1);assert.equal(first.impact.externalChecked,1);
  const native=await run("native");
  assert.equal(native.goals.status,"not-established");
  // The nonlinear proof is still external-only. Behavior change can now
  // be established independently by the native generated witness path.
  assert.equal(native.impact.status,"changed");
  assert.equal(native.impact.externalChecked,0);assert.equal(native.impact.nativeChecked,1);
  assert.equal(native.impact.functions[0].method,"generated-counterexample");
  const witness=native.impact.functions[0].counterexample;
  const x=BigInt(witness.arguments.x),y=BigInt(witness.arguments.y);
  assert.ok(x>=0n&&y>=0n&&x*y!==0n);
  assert.deepEqual(witness.before,{status:"ok",value:"0"});
  assert.deepEqual(witness.after,{status:"ok",value:String(x*y)});
  assert.equal(native.goals.persistent.hits,0);assert.equal(native.impact.persistent.hits,0);
  const automatic=await run("auto");
  assert.equal(automatic.goals.status,"proven");assert.equal(automatic.impact.status,"changed");
  assert.equal(automatic.goals.persistent.hits,1);assert.equal(automatic.impact.persistent.hits,1);
  assert.equal(automatic.impact.functions[0].method,"generated-counterexample");
  assert.equal(automatic.goals.externalChecked+automatic.impact.externalChecked,0);
});
