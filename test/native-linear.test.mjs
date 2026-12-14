import test from "node:test";
import assert from "node:assert/strict";
import {verifyNative} from "../src/native-proof.mjs";
import {createLinearAlgebra,LinearUndecided} from "../src/native-linear.mjs";
import {verifyNativeState} from "../src/native-state.mjs";
import {readFileSync,mkdtempSync,cpSync,rmSync,existsSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync,spawnSync} from "node:child_process";

test("native exact arithmetic handles negative coefficients, integer divisibility, boolean branches and calls",async()=>{
  const source=[
    "fn parity(x:int) -> int requires 2*x == 1 ensures result == x = x;",
    "fn negative(x:int) -> int requires -3*x <= -10 ensures result >= 4 = x;",
    "fn large(x:int) -> int ensures result > x = x + 1000000000000000000000000000000000000000;",
    "fn invert(b:bool) -> bool ensures result != b = !b;",
    "fn guard(x:int) -> int requires x >= 0 ensures result >= 0 = x;",
    "fn safe(x:int,b:bool) -> int ensures result >= 0 = b && x >= 0 ? guard(x) : 0;",
    "fn bad(x:int) -> int ensures result >= 0 = guard(x);",
    "fn badint(x:int) -> int requires -3*x <= -10 ensures result >= 5 = x;"
  ].join("\n");
  const a=await verifyNative(source,{solver:"native"}),b=await verifyNative(source,{solver:"z3"});
  assert.deepEqual(a.functions.map(f=>f.status),["unreachable","proven","proven","proven","proven","proven","failed","failed"]);
  assert.deepEqual(a.functions.map(f=>f.status),b.functions.map(f=>f.status));
  assert.equal(a.functions[6].counterexample.failure,"call-precondition");
  assert.equal(a.functions[7].counterexample.arguments.x,"4");
  assert.equal(a.externalChecked,0);
  assert.equal(a.solverInitialized,false);
});
test("undecided native obligations never become a proof and auto delegates only unresolved cases",async()=>{
  const source="fn product(x:int,y:int) -> int requires x >= 0 && y >= 0 ensures result >= 0 = x*y; fn linear(x:int) -> int ensures result > x = x + 1;";
  const n=await verifyNative(source,{solver:"native"});
  assert.deepEqual(n.functions.map(f=>f.status),["unknown","proven"]);
  assert.equal(n.nativeUndecided,1);assert.equal(n.externalChecked,0);
  const auto=await verifyNative(source);
  assert.equal(auto.status,"proven");assert.equal(auto.nativeChecked,2);
  assert.equal(auto.nativeUndecided,1);assert.equal(auto.externalChecked,1);
  const a=createLinearAlgebra([{name:"x",type:"int"}],{maxWork:1});
  const x=a.variable("int","x"),one=a.constant("int",1);
  a.binary("add",x,one);
  assert.throws(()=>a.binary("add",x,one),LinearUndecided);
});
test("native-only CLI and persistent cache work without any installed npm packages",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-standalone-core-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=fileURLToPath(new URL("../",import.meta.url));
  cpSync(path.join(root,"src"),path.join(dir,"src"),{recursive:true});
  cpSync(path.join(root,"examples/native-wallet.gs"),path.join(dir,"wallet.gs"));
  cpSync(path.join(root,"examples/native-ledger-state.gs"),path.join(dir,"state.gs"));
  assert.equal(existsSync(path.join(dir,"node_modules")),false);
  const run=(command,file,solver="native")=>JSON.parse(execFileSync(process.execPath,[path.join(dir,"src/cli.mjs"),command,path.join(dir,file),"--solver",solver,"--proof-cache",path.join(dir,"cache")],{cwd:dir,encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  for(const [command,file] of [["native-check","wallet.gs"],["native-state-check","state.gs"]]){
    const first=run(command,file),second=run(command,file,"auto");
    assert.equal(first.status,"proven");assert.equal(first.externalChecked,0);
    assert.equal(first.persistent.enabled,true);
    assert.equal(second.status,"proven");assert.equal(second.checked,0);
    assert.equal(second.persistent.hits,4);assert.equal(second.solverInitialized,false);
    assert.deepEqual(second.persistent.backends,["native"]);
  }
  const mixed=path.join(dir,"mixed.gs");
  writeFileSync(mixed,"fn product(x:int,y:int) -> int requires x >= 0 && y >= 0 ensures result >= 0 = x*y; fn linear(x:int) -> int ensures result > x = x + 1;");
  const runMixed=()=>spawnSync(process.execPath,[path.join(dir,"src/cli.mjs"),"native-check",mixed,"--proof-cache",path.join(dir,"cache")],{cwd:dir,encoding:"utf8"});
  const unresolved=runMixed();
  assert.equal(unresolved.status,3,unresolved.stderr);
  const report=JSON.parse(unresolved.stdout);
  assert.deepEqual(report.functions.map(f=>f.status),["unknown","proven"]);
  assert.equal(report.externalChecked,0);
  assert.ok(report.externalUnavailable);
  assert.equal(report.persistent.enabled,true);
  assert.deepEqual(report.persistent.backends,["native"]);
  const repeated=JSON.parse(runMixed().stdout);
  assert.equal(repeated.persistent.hits,1);
});

test("native and external proof caches are separated by the backend that established the result",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-proof-backends-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source="fn product(x:int,y:int) -> int requires x >= 0 && y >= 0 ensures result >= 0 = x*y; fn linear(x:int) -> int ensures result > x = x + 1;";
  const external=await verifyNative(source,{solver:"z3",proofCacheDir:dir});
  assert.equal(external.status,"proven");
  assert.equal(external.externalChecked,2);
  const native=await verifyNative(source,{solver:"native",proofCacheDir:dir});
  assert.deepEqual(native.functions.map(f=>f.status),["unknown","proven"]);
  assert.equal(native.persistent.hits,0);
  assert.equal(native.persistent.writes,1);
  const auto=await verifyNative(source,{proofCacheDir:dir});
  assert.equal(auto.status,"proven");
  assert.equal(auto.persistent.hits,2);
  assert.equal(auto.externalChecked,0);
  assert.equal(auto.solverInitialized,false);
  assert.equal(auto.nativeChecked,1);
  assert.deepEqual(auto.persistent.backends,["native","z3"]);
});
