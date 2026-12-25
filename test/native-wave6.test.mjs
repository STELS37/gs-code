import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {diagnoseNativeSource} from "../src/native-diagnostics.mjs";
import {diagnoseAnyNativeSource,sliceNativeSource} from "../src/native-unified.mjs";
import {compileNativeRelations} from "../src/native-relations.mjs";
import {compileNativeTensor} from "../src/native-tensor.mjs";

test("Wave 6: pure GS interprocedural callee-precondition WP auto-repair (without ensures)",async()=>{
  const src=[
    "fn withdraw(bal:int, amt:int) -> int requires bal >= amt && amt > 0 ensures result >= 0 = bal - amt;",
    "fn double_withdraw(bal:int, a:int, b:int) -> int = withdraw(withdraw(bal, a), b);"
  ].join("\n");
  const res=await diagnoseNativeSource(src,{verify:true,repair:true,solver:"native"});
  assert.equal(res.ok,false);
  assert.equal(res.repair?.status,"repaired");
  assert.equal(res.repair?.strategy,"pure-wp-precondition-synthesis");
  assert.ok(res.repair.editedFunctions.includes("double_withdraw"));
  const check=await diagnoseNativeSource(res.repair.source,{verify:true,solver:"native"});
  assert.equal(check.ok,true);
  assert.ok(check.verification?.status==="proven"||check.verification?.status==="unchecked");
});

test("Wave 6: multi-file pure GS --auto-resolve --verify --repair strips prelude cleanly",async()=>{
  const brokenCaller=[
    "// Calls escrow_net_scaled from examples/greenchat-native-core.gs without full precondition",
    "fn net_plus_bonus(amount:int, fee_bps:int, bonus:int) -> int requires bonus >= 0 = escrow_net_scaled(amount, fee_bps) + bonus;"
  ].join("\n");
  const res=await diagnoseAnyNativeSource(brokenCaller,{
    verify:true,
    repair:true,
    autoResolve:true,
    solver:"native"
  });
  assert.equal(res.sublanguage,"pure");
  assert.ok(res.autoResolved?.preludes?.some(p=>p.includes("greenchat-native-core.gs")));
  assert.equal(res.repair?.status,"repaired");
  assert.ok(!res.repair.source.includes("fn escrow_net_scaled"),"repaired source should not contain prelude functions");
  assert.ok(res.repair.source.includes("fn net_plus_bonus"));
  const recheck=await diagnoseAnyNativeSource(res.repair.source,{verify:true,autoResolve:true,solver:"native"});
  assert.equal(recheck.ok,true);
  assert.ok(recheck.verification?.status==="proven"||recheck.verification?.status==="unchecked");
});

test("Wave 6: pure GS direct postcondition WP auto-repair",async()=>{
  const src="fn safe_diff(a:int, b:int) -> int ensures result >= 0 = a - b;";
  const res=await diagnoseNativeSource(src,{verify:true,repair:true,solver:"native"});
  assert.equal(res.ok,false);
  assert.equal(res.repair?.status,"repaired");
  const check=await diagnoseNativeSource(res.repair.source,{verify:true,solver:"native"});
  assert.equal(check.ok,true);
});

test("Wave 6: state operation ensures-WP auto-repair when invariants hold but ensures fails",async()=>{
  const src=[
    "state balance:int;",
    "invariant before.balance >= 0;",
    "op debit_keep_reserve(amt:int)",
    "  requires arg.amt > 0 && before.balance >= arg.amt",
    "  set balance = before.balance - arg.amt",
    "  ensures after.balance >= 10;"
  ].join("\n");
  const res=await diagnoseAnyNativeSource(src,{verify:true,repair:true,solver:"native"});
  assert.equal(res.ok,false);
  assert.equal(res.repair?.status,"repaired");
  assert.ok(res.repair.repairedOperations.includes("debit_keep_reserve"));
  const recheck=await diagnoseAnyNativeSource(res.repair.source,{verify:true,solver:"native"});
  assert.equal(recheck.ok,true);
  assert.ok(recheck.verification?.status==="proven"||recheck.verification?.status==="unchecked");
});

test("Wave 6: relations dialect auto-fix and minimal context slicing",async()=>{
  const dirtyRel=[
    "table users(id:integer, name:string, active:boolean) key(id);",
    "group active_users from users where row.active === true aggregate total = count();"
  ].join("\n");
  const fixed=await diagnoseAnyNativeSource(dirtyRel,{autoFix:true});
  assert.equal(fixed.sublanguage,"relations");
  assert.equal(fixed.ok,true);
  assert.ok(fixed.autoFix?.applied?.length>=3);

  const gcRel=readFileSync("examples/greenchat-native-channels-relations.gs","utf8");
  const sl=sliceNativeSource(gcRel,"governed_channels");
  assert.equal(sl.ok,true);
  assert.equal(sl.sublanguage,"relations");
  assert.deepEqual(sl.includedRelations,["channels","memberships"]);
  assert.deepEqual(sl.includedViews,["admin_counts","governed_channels"]);
  assert.ok(sl.omittedDeclarations>=4);
  assert.ok(sl.metrics.compressionPct>40);
  // Slice compiles standalone cleanly
  const ir=compileNativeRelations(sl.slice);
  assert.equal(ir.relations.length,2);
  assert.equal(ir.views.length,2);
});

test("Wave 6: tensor dialect auto-fix and minimal context slicing",async()=>{
  const dirtyTen=[
    "input a:float32(4,8);",
    "input b:float32(4,8);",
    "output y=mm(a,T(b));"
  ].join("\n");
  const fixed=await diagnoseAnyNativeSource(dirtyTen,{autoFix:true});
  assert.equal(fixed.sublanguage,"tensor");
  assert.equal(fixed.ok,true);
  assert.ok(fixed.autoFix?.applied?.length>=2);

  const gcTen=readFileSync("examples/greenchat-native-risk-scoring.gs","utf8");
  const sl=sliceNativeSource(gcTen,"liquidity_scores");
  assert.equal(sl.ok,true);
  assert.equal(sl.sublanguage,"tensor");
  assert.deepEqual(sl.includedInputs,["liquidity_features","liquidity_weights"]);
  assert.deepEqual(sl.includedLets,["liq_logits"]);
  assert.deepEqual(sl.includedOutputs,["liquidity_scores"]);
  assert.ok(sl.omittedDeclarations>=7);
  assert.ok(sl.metrics.compressionPct>60);
  const ir=compileNativeTensor(sl.slice);
  assert.equal(ir.inputs.length,2);
  assert.equal(ir.outputs.length,1);
});

test("Wave 6: all 3 new GreenChat ecosystem modules compile and governance app proves 5/5 natively",async()=>{
  const relRes=await diagnoseAnyNativeSource(readFileSync("examples/greenchat-native-channels-relations.gs","utf8"));
  assert.equal(relRes.ok,true);
  assert.equal(relRes.sublanguage,"relations");
  assert.equal(relRes.summary.relations.length,3);
  assert.equal(relRes.summary.views.length,6);

  const tenRes=await diagnoseAnyNativeSource(readFileSync("examples/greenchat-native-risk-scoring.gs","utf8"));
  assert.equal(tenRes.ok,true);
  assert.equal(tenRes.sublanguage,"tensor");
  assert.equal(tenRes.summary.inputs.length,7);
  assert.equal(tenRes.summary.outputs.length,3);

  const govRes=await diagnoseAnyNativeSource(readFileSync("examples/greenchat-native-governance-app.gs","utf8"),{
    verify:true,
    solver:"native"
  });
  assert.equal(govRes.ok,true);
  assert.equal(govRes.sublanguage,"presentation");
  assert.equal(govRes.verification?.status,"proven");
  assert.equal(govRes.summary.operations.length,5);
});

test("Wave 6: CLI native-slice supports relations and tensor sublanguages",()=>{
  const relOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-slice","examples/greenchat-native-channels-relations.gs","--target","governed_channels"],{encoding:"utf8"}));
  assert.equal(relOut.ok,true);
  assert.equal(relOut.sublanguage,"relations");
  const tenOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-slice","examples/greenchat-native-risk-scoring.gs","--target","liquidity_scores"],{encoding:"utf8"}));
  assert.equal(tenOut.ok,true);
  assert.equal(tenOut.sublanguage,"tensor");
});
