import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  detectNativeSublanguage,
  diagnoseAnyNativeSource,
  summarizeAnyNativeSource,
  sliceNativeSource
} from "../src/native-unified.mjs";
import { repairNativeStateSource } from "../src/native-state-repair.mjs";
import { repairNativePurePreconditions } from "../src/native-pure-repair.mjs";
import { readNativeApplicationSource } from "../src/native-application-source.mjs";
import { compileNativeApplicationModel } from "../src/native-projection.mjs";
import { verifyNativeState } from "../src/native-state.mjs";

const root = path.resolve(import.meta.dirname, "..");

test("wave8: state WP auto-repair prunes redundant guards to minimal proven set", async () => {
  // Operation modifies both `cash` and `savings` with `arg.amount >= 0`;
  // `before.savings + arg.amount >= 0` is redundant because invariant `before.savings >= 0` + `arg.amount >= 0` already imply it.
  // Only `before.cash >= arg.amount` is strictly required!
  const src = [
    "state cash:int = 100;",
    "state savings:int = 50;",
    "invariant before.cash >= 0;",
    "invariant before.savings >= 0;",
    "op transfer(amount:int)",
    "  requires arg.amount >= 0",
    "  set cash = before.cash - arg.amount",
    "  set savings = before.savings + arg.amount",
    "  ensures after.cash + after.savings == before.cash + before.savings;"
  ].join("\n");
  const repaired = await repairNativeStateSource(src, { sublanguage: "state", solver: "native" });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.equal(repaired.injectedGuards.length, 1, `expected 1 minimal guard, got: ${JSON.stringify(repaired.injectedGuards)}`);
  assert.ok((repaired.prunedGuards?.length ?? 0) >= 1, "expected at least 1 redundant guard pruned");
  assert.match(repaired.injectedGuards[0].guard, /before\.cash >= arg\.amount/);
});

test("wave8: pure WP auto-repair prunes redundant guards and simplifies negated comparisons", async () => {
  const src = [
    "fn safe_sub(a:int, b:int)->int",
    "  requires a >= 0",
    "  requires b >= 0",
    "  requires a >= b",
    "  ensures result >= 0",
    "  = a - b;",
    "fn debit_with_fee(bal:int, amt:int)->int",
    "  requires bal >= 10",
    "  requires amt >= 0",
    "  ensures result >= 0",
    "  = safe_sub(bal, amt);"
  ].join("\n");
  const repaired = await repairNativePurePreconditions(src, { failedFunctions: ["debit_with_fee"], solver: "native" });
  assert.equal(repaired.status, "repaired");
  assert.equal(repaired.verification.status, "proven");
  assert.equal(repaired.injectedGuards.length, 1, `expected 1 minimal guard, got: ${JSON.stringify(repaired.injectedGuards)}`);
  assert.ok((repaired.prunedGuards?.length ?? 0) >= 1, `expected >=1 pruned guard, got: ${JSON.stringify(repaired.prunedGuards)}`);
  assert.match(repaired.injectedGuards[0].guard, /bal >= amt/);
});

test("wave8: GreenChat multi-component compose app compiles, proves natively, and diagnoses via unified kernel", async () => {
  const composePath = path.join(root, "examples/greenchat-native-commerce-compose.gs");
  const raw = fs.readFileSync(composePath, "utf8");
  assert.equal(detectNativeSublanguage(raw), "compose");

  // Direct compilation + proof
  const appSrc = readNativeApplicationSource(composePath);
  const compiled = compileNativeApplicationModel(appSrc);
  assert.equal(compiled.composition.logicalFields, 4);
  assert.equal(compiled.composition.physicalFields, 3);
  const proof = await verifyNativeState(compiled.state, { solver: "native", proofSpace: false });
  assert.equal(proof.status, "proven");
  assert.ok(proof.operations.length >= 3);

  // Unified diagnoseAnyNativeSource with targetFile + verify: true
  const diag = await diagnoseAnyNativeSource(raw, { targetFile: composePath, verify: true, solver: "native" });
  assert.equal(diag.sublanguage, "compose");
  assert.equal(diag.ok, true);
  assert.equal(diag.verification.status, "proven");
  assert.equal(diag.summary.physicalFields, 3);

  // Outline & slicing
  const outline = summarizeAnyNativeSource(raw);
  assert.equal(outline.ok, true);
  assert.equal(outline.sublanguage, "compose");
  assert.equal(outline.functionCount, 1);

  const sliced = sliceNativeSource(raw, ["fund_deal"]);
  assert.equal(sliced.ok, true);
  assert.equal(sliced.sublanguage, "compose");
  assert.deepEqual(sliced.includedFlows, ["fund_deal"]);
  assert.ok(sliced.includedUses.includes("treasury"));
  assert.ok(sliced.includedUses.includes("escrow"));
  assert.ok(sliced.metrics.compressionPct > 40);
});

test("wave8: diagnoseAnyNativeSource handles inline compose without targetFile", async () => {
  const inlineCompose = [
    "compose;",
    'use a "a.gs";',
    'use b "b.gs";',
    "share x = a.x, b.x;",
    "flow sync(n:int) call a.step call b.step;"
  ].join("\n");
  const diag = await diagnoseAnyNativeSource(inlineCompose);
  assert.equal(diag.sublanguage, "compose");
  assert.equal(diag.ok, true);
  assert.equal(diag.summary.uses, 2);
  assert.equal(diag.summary.flows, 1);
});
