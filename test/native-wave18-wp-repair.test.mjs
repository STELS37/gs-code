import test from "node:test";
import assert from "node:assert/strict";
import { compileNative } from "../src/native-language.mjs";
import { createNativeVerifier } from "../src/native-proof.mjs";
import { repairNativePurePreconditions } from "../src/native-pure-repair.mjs";
import { repairNativeStateSource } from "../src/native-state-repair.mjs";
import { diagnoseAnyNativeSource } from "../src/native-unified.mjs";

test("wave18: 3-hop bottom-up call-chain propagation with linear shift simplification", async () => {
  const src = [
    "fn leaf(x:int)->int requires x >= 10 ensures result >= 0 = x - 10;",
    "fn mid(y:int)->int ensures result >= 0 = leaf(y - 2);",
    "fn top(z:int)->int ensures result >= 0 = mid(z);"
  ].join("\n");

  const repaired = await repairNativePurePreconditions(src, {
    failedFunctions: ["top", "mid"],
    solver: "native"
  });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.deepEqual(repaired.editedFunctions.sort(), ["mid", "top"]);

  const midGuard = repaired.injectedGuards.find(g => g.function === "mid");
  const topGuard = repaired.injectedGuards.find(g => g.function === "top");
  assert.ok(midGuard, "expected guard on mid");
  assert.ok(topGuard, "expected guard on top");
  assert.equal(midGuard.guard, "y >= 12");
  assert.equal(topGuard.guard, "z >= 12");

  // Independently re-verify compiled repaired program
  const program = compileNative(repaired.source);
  const verifier = await createNativeVerifier({ solver: "native" });
  try {
    const report = await verifier.checkProgram(program);
    assert.equal(report.status, "proven");
  } finally {
    await verifier.close();
  }
});

test("wave18: 4-hop diamond call chain with conditional branch and redundant guard pruning", async () => {
  const src = [
    "fn leaf_debit(bal:int, amt:int)->int requires bal >= amt && amt >= 0 ensures result >= 0 = bal - amt;",
    "fn fee_debit(bal:int, amt:int)->int requires amt >= 0 ensures result >= 0 = leaf_debit(bal, amt + 5);",
    "fn vip_debit(bal:int, amt:int)->int requires amt >= 0 ensures result >= 0 = leaf_debit(bal, amt);",
    "fn settle(bal:int, amt:int, vip:bool)->int requires amt >= 0 ensures result >= 0 = vip ? vip_debit(bal, amt) : fee_debit(bal, amt);"
  ].join("\n");

  const repaired = await repairNativePurePreconditions(src, {
    failedFunctions: ["settle", "fee_debit", "vip_debit"],
    solver: "native"
  });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.ok(repaired.editedFunctions.includes("settle"));
  assert.ok(repaired.editedFunctions.includes("fee_debit"));
  assert.ok(repaired.editedFunctions.includes("vip_debit"));

  const settleGuards = repaired.injectedGuards.filter(g => g.function === "settle").map(g => g.guard);
  assert.ok(settleGuards.length >= 1 && settleGuards.length <= 2, `unexpected settle guards: ${JSON.stringify(settleGuards)}`);
});

test("wave18: ensures-wp through single and chained pure helper calls", async () => {
  const src = [
    "fn double_val(x:int)->int = x * 2;",
    "fn add_fee(x:int)->int = double_val(x) + 1;",
    "fn min_quote(x:int)->int ensures result >= 5 = add_fee(x);"
  ].join("\n");

  const repaired = await repairNativePurePreconditions(src, {
    failedFunctions: ["min_quote"],
    solver: "native"
  });
  assert.equal(repaired.status, "repaired");
  assert.ok(repaired.verification.provenFunctions.includes("min_quote"), "expected min_quote to be proven");
  assert.equal(repaired.injectedGuards.length, 1);
  // x * 2 + 1 >= 5 simplifies to x * 2 >= 4
  assert.equal(repaired.injectedGuards[0].guard, "x * 2 >= 4");
});

test("wave18: piecewise ternary branch-splitting and sound branch discharge in pure functions", async () => {
  const src = [
    "fn branch_diff(x:int, y:int)->int",
    "  requires x > 0",
    "  ensures result >= 0",
    "  = x > 0 ? x - y : y - x;"
  ].join("\n");

  const repaired = await repairNativePurePreconditions(src, {
    failedFunctions: ["branch_diff"],
    solver: "native"
  });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.equal(repaired.injectedGuards.length, 1);
  assert.equal(repaired.injectedGuards[0].guard, "x >= y");
  assert.ok(repaired.prunedGuards.length >= 1, "expected dead else-branch guard to be pruned");
});

test("wave18: multi-requires function with disjunction does not corrupt syntax", async () => {
  const src = [
    "fn safe_sub(a:int, b:int)->int requires a >= b ensures result >= 0 = a - b;",
    "fn caller(x:int, y:int, ok:bool)->int",
    "  requires ok || x >= 0",
    "  requires y >= 0",
    "  ensures result >= 0",
    "  = safe_sub(x, y);"
  ].join("\n");

  const repaired = await repairNativePurePreconditions(src, {
    failedFunctions: ["caller"],
    solver: "native"
  });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.equal(repaired.injectedGuards.length, 1);
  assert.equal(repaired.injectedGuards[0].guard, "x >= y");
});

test("wave18: state conditional set RHS splits into simplified linear branch guards", async () => {
  const src = [
    "state bal:int = 100;",
    "invariant before.bal >= 0;",
    "op charge(amt:int, vip:bool)",
    "  requires arg.amt >= 0",
    "  set bal = arg.vip ? before.bal - arg.amt : before.bal - arg.amt - 5;"
  ].join("\n");

  const repaired = await repairNativeStateSource(src, { solver: "native" });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  const guards = repaired.injectedGuards.map(g => g.guard);
  assert.equal(guards.length, 2, `expected 2 linear branch guards, got: ${JSON.stringify(guards)}`);
  assert.ok(guards.includes("!arg.vip || before.bal >= arg.amt"));
  assert.ok(guards.includes("arg.vip || before.bal >= arg.amt + 5"));
});

test("wave18: state conditional set RHS prunes dead branch when condition is constrained", async () => {
  const src = [
    "state bal:int = 100;",
    "invariant before.bal >= 0;",
    "op charge_standard(amt:int, vip:bool)",
    "  requires arg.amt >= 0",
    "  requires !arg.vip",
    "  set bal = arg.vip ? before.bal - arg.amt : before.bal - arg.amt - 5;"
  ].join("\n");

  const repaired = await repairNativeStateSource(src, { solver: "native" });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.equal(repaired.injectedGuards.length, 1);
  assert.equal(repaired.injectedGuards[0].guard, "before.bal >= arg.amt + 5");
  assert.ok(repaired.prunedGuards.length >= 1, "expected dead vip branch to be pruned");
});

test("wave18: unified diagnoseAnyNativeSource auto-repairs GreenChat multi-hop settlement module", async () => {
  const src = [
    "fn net_after_fee(gross:int, fee:int)->int",
    "  requires gross >= fee && fee >= 0",
    "  ensures result >= 0",
    "  = gross - fee;",
    "fn escrow_release(gross:int, base_fee:int)->int",
    "  requires base_fee >= 0",
    "  ensures result >= 0",
    "  = net_after_fee(gross, base_fee + 2);",
    "fn checkout_payout(gross:int, base_fee:int)->int",
    "  requires base_fee >= 0",
    "  ensures result >= 0",
    "  = escrow_release(gross, base_fee);"
  ].join("\n");

  const diag = await diagnoseAnyNativeSource(src, {
    verify: true,
    repair: true,
    solver: "native",
    cache: false
  });
  assert.equal(diag.sublanguage, "pure");
  assert.equal(diag.repair?.status, "repaired");
  assert.equal(diag.repair?.verification?.status, "proven");
  assert.ok(diag.repair.editedFunctions.includes("escrow_release"));
  assert.ok(diag.repair.editedFunctions.includes("checkout_payout"));
});
