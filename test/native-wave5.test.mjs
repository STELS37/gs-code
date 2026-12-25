import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {diagnoseAnyNativeSource,sliceNativeSource} from "../src/native-unified.mjs";
import {verifyNative} from "../src/native-proof.mjs";
import {buildModuleSymbolIndex} from "../src/native-module-resolver.mjs";

test("WP auto-repair synthesizes missing preconditions for broken state ops and proves repaired model natively",async()=>{
  const broken=`
state balance:int;
invariant before.balance >= 0;
op withdraw(amount:int)
  requires arg.amount > 0
  set balance = before.balance - arg.amount;
`;
  const res=await diagnoseAnyNativeSource(broken,{verify:true,repair:true,solver:"native"});
  assert.equal(res.sublanguage,"state");
  assert.equal(res.ok,false);
  assert.equal(res.repair?.status,"repaired");
  assert.equal(res.repair?.method,"weakest-precondition-guard-synthesis");
  assert.deepEqual(res.repair?.repairedOperations,["withdraw"]);
  assert.equal(res.repair?.verification?.status,"proven");
  assert.ok(res.repair.source.includes("before.balance >= arg.amount"));

  // Re-diagnosing the repaired source directly must be ok + proven
  const recheck=await diagnoseAnyNativeSource(res.repair.source,{verify:true,solver:"native"});
  assert.equal(recheck.ok,true);
  assert.equal(recheck.verification?.status,"proven");
});

test("WP auto-repair fixes multiple failing operations simultaneously in a presentation app while preserving screen",async()=>{
  const brokenApp=`
state available:int;
state escrow:int;
state rate_msgs:int;
invariant before.available >= 0;
invariant before.escrow >= 0;
invariant before.rate_msgs >= 0 && before.rate_msgs <= 60;
op lock_funds(amount:int)
  requires arg.amount > 0
  set available = before.available - arg.amount
  set escrow = before.escrow + arg.amount;
op post_msg()
  set rate_msgs = before.rate_msgs + 1;
screen "Test Room";
grid main "Room" 2;
  value avail "Available" state.available;
  action lock "Lock" lock_funds;
  action post "Post" post_msg;
end;
end;
`;
  const res=await diagnoseAnyNativeSource(brokenApp,{verify:true,repair:true,solver:"native"});
  assert.equal(res.sublanguage,"presentation");
  assert.equal(res.repair?.status,"repaired");
  assert.deepEqual(res.repair?.repairedOperations,["lock_funds","post_msg"]);
  assert.equal(res.repair?.verification?.status,"proven");
  assert.ok(res.repair.source.includes('screen "Test Room"'));
});

test("GreenChat E2EE Chat + In-Chat P2P Escrow app compiles and proves all 7 invariants and 6 operations natively",async()=>{
  const src=readFileSync("examples/greenchat-native-escrow-chat-app.gs","utf8");
  const diag=await diagnoseAnyNativeSource(src,{verify:true,solver:"native"});
  assert.equal(diag.sublanguage,"presentation");
  assert.equal(diag.ok,true);
  assert.equal(diag.verification?.status,"proven");
  assert.equal(diag.summary.invariants,7);
  assert.equal(diag.summary.operations.length,6);
});

test("state/presentation slicing extracts minimal verifiable sub-model for a single operation",async()=>{
  const src=readFileSync("examples/greenchat-native-escrow-chat-app.gs","utf8");
  const sliced=sliceNativeSource(src,["send_message"]);
  assert.equal(sliced.ok,true);
  assert.equal(sliced.sublanguage,"presentation");
  assert.equal(sliced.omittedOperations,5);
  assert.ok(sliced.metrics.compressionPct>85,`expected >85% compression, got ${sliced.metrics.compressionPct}%`);
  assert.ok(!sliced.slice.includes("buyer_available"));
  assert.ok(!sliced.slice.includes("screen"));

  // The extracted slice itself must be a valid, mathematically provable state model!
  const verifySlice=await diagnoseAnyNativeSource(sliced.slice,{verify:true,solver:"native"});
  assert.equal(verifySlice.ok,true);
  assert.equal(verifySlice.verification?.status,"proven");
});

test("multi-file GreenChat fees module auto-resolves greenchat-native-core.gs, proves natively, and cross-module slices",async()=>{
  const index=buildModuleSymbolIndex({rootDir:process.cwd()});
  const targetFile="examples/greenchat-native-fees.gs";
  const src=readFileSync(targetFile,"utf8");
  const diag=await diagnoseAnyNativeSource(src,{autoResolve:true,targetFile,moduleIndex:index,verify:true,solver:"native"});
  assert.equal(diag.ok,true);
  assert.ok(diag.autoResolved.preludes.includes("examples/greenchat-native-core.gs"));
  assert.equal(diag.verification?.status,"proven");

  const sliced=sliceNativeSource(src,["safe_fill_with_reserve"],{depth:1,autoResolve:true,targetFile,moduleIndex:index});
  assert.equal(sliced.ok,true);
  assert.ok(sliced.externalDependencies.some(d=>d.symbol==="bounded_fill_amount"));
  assert.ok(sliced.metrics.crossModuleCompressionPct>60);
});

test("native-proof total-call structural tautology proves unconditional-callee wrapper natively",async()=>{
  const src=`
fn helper_fee(amount:int, fee_bps:int) -> int
  ensures result == amount * fee_bps
  = amount * fee_bps;

fn wrapped_check(body:text, amount:int, fee_bps:int) -> bool
  requires amount >= 0 && fee_bps >= 0
  ensures result == (text_len(body) >= 1 && helper_fee(amount, fee_bps) >= 0)
  = text_len(body) >= 1 && helper_fee(amount, fee_bps) >= 0;
`;
  const report=await verifyNative(src,{solver:"native"});
  assert.equal(report.status,"proven");
  const wrapped=report.functions.find(f=>f.name==="wrapped_check");
  assert.equal(wrapped.status,"proven");
  assert.ok(["structural-construction-feasible-domain","total-observation-equation"].includes(wrapped.proofMethod));
});

test("CLI native-slice works on presentation app and CLI native-diagnose --repair repairs state from stdin",()=>{
  const sliceOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-slice","examples/greenchat-native-escrow-chat-app.gs","--target","send_message"],{encoding:"utf8"}));
  assert.equal(sliceOut.ok,true);
  assert.ok(sliceOut.metrics.compressionPct>85);

  const broken="state x:int;\ninvariant before.x >= 0;\nop dec(d:int) requires arg.d > 0 set x = before.x - arg.d;\n";
  const repairOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-diagnose","-","--repair"],{input:broken,encoding:"utf8"}));
  assert.equal(repairOut.repair?.status,"repaired");
  assert.equal(repairOut.repair?.verification?.status,"proven");
});
