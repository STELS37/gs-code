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
import { compileNativeApplicationModel } from "../src/native-projection.mjs";
import { verifyNativeState } from "../src/native-state.mjs";
import { compileNativePhysical } from "../src/native-physical.mjs";

const root = path.resolve(import.meta.dirname, "..");

test("wave7: compose sublanguage detection, outlining, and slicing", () => {
  const commerce = fs.readFileSync(path.join(root, "examples/native-commerce.gs"), "utf8");
  assert.equal(detectNativeSublanguage(commerce), "compose");
  const outline = summarizeAnyNativeSource(commerce);
  assert.equal(outline.ok, true);
  assert.equal(outline.sublanguage, "compose");
  assert.equal(outline.functionCount, 1);
  assert.match(outline.outline, /flow settle\(/);
  assert.match(outline.outline, /use ledger/);

  const sliced = sliceNativeSource(commerce, ["settle"]);
  assert.equal(sliced.ok, true);
  assert.equal(sliced.sublanguage, "compose");
  assert.deepEqual(sliced.includedFlows, ["settle"]);
  assert.ok(sliced.includedUses.includes("ledger"));
  assert.ok(sliced.includedUses.includes("orders"));
  assert.ok(sliced.metrics.compressionPct > 0);
});

test("wave7: state components with view declarations outline cleanly via structural fallback", () => {
  for (const rel of ["examples/native-accumulator-component.gs", "examples/native-order-component.gs"]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    const outline = summarizeAnyNativeSource(src);
    assert.equal(outline.ok, true, `${rel} should outline ok`);
    assert.equal(outline.sublanguage, "state");
    assert.ok(outline.summary.views >= 1);
    assert.match(outline.outline, /view /);
    assert.match(outline.outline, /op /);
  }
});

test("wave7: physical slicing omits unused cells and autoFix normalizes word aliases", async () => {
  const multiCell = [
    "cell unused_buf: exclusive = 536870000 count 64;",
    "cell balances: exclusive = 536870912 count 1024;",
    "physical credit(i:index(1024), delta)->word32",
    "  load cur=balances(i);",
    "  store balances(i)=cur+delta;",
    "  return cur+delta;"
  ].join("\n");
  const sliced = sliceNativeSource(multiCell, ["credit"]);
  assert.equal(sliced.ok, true);
  assert.equal(sliced.sublanguage, "physical");
  assert.deepEqual(sliced.includedCells, ["balances"]);
  assert.equal(sliced.omittedDeclarations, 1);
  assert.doesNotMatch(sliced.slice, /unused_buf/);

  const badAlias = multiCell.replace("->word32", "->u32");
  const diag = await diagnoseAnyNativeSource(badAlias, { autoFix: true });
  assert.equal(diag.sublanguage, "physical");
  assert.ok(diag.appliedFixes.some(f => f.kind === "physical-word-alias"));
  assert.match(diag.source, /->word32/);
});

test("wave7: GreenChat notifications presentation app is 100% natively verified", async () => {
  const src = fs.readFileSync(path.join(root, "examples/greenchat-native-notifications-app.gs"), "utf8");
  const model = compileNativeApplicationModel(src);
  const report = await verifyNativeState(model.state);
  assert.equal(report.status, "proven");
  assert.equal(report.operations.length, 5);
  for (const op of report.operations) {
    assert.equal(op.status, "proven", `op ${op.name} failed verification`);
  }
  const sliced = sliceNativeSource(src, ["mark_read"]);
  assert.equal(sliced.ok, true);
  assert.ok(sliced.metrics.compressionPct > 65);
});

test("wave7: GreenChat settlement physical kernel compiles and slices natively", () => {
  const src = fs.readFileSync(path.join(root, "examples/greenchat-native-settlement-physical.gs"), "utf8");
  const ir = compileNativePhysical(src);
  assert.equal(ir.name, "apply_settlement");
  assert.equal(ir.cells.length, 1);
  assert.equal(ir.cells[0].count, 2048);
  const outline = summarizeAnyNativeSource(src);
  assert.equal(outline.ok, true);
  assert.equal(outline.sublanguage, "physical");
  const sliced = sliceNativeSource(src, ["apply_settlement"]);
  assert.equal(sliced.ok, true);
  assert.deepEqual(sliced.includedCells.sort(), ["channel_balances", "settlement_audit"]);
});

test("wave7: structural fallbacks handle partial relations, tensor, and physical files", () => {
  const badRel = "relation users(id:int) key(id);\ngroup broken from nonexistent sum(x);";
  const rOut = summarizeAnyNativeSource(badRel);
  assert.equal(rOut.ok, true);
  assert.equal(rOut.partial, true);
  assert.match(rOut.outline, /relation users/);

  const badTensor = "input x:f32(2,3);\noutput y:f32(99,99) = broken(x);";
  const tOut = summarizeAnyNativeSource(badTensor);
  assert.equal(tOut.ok, true);
  assert.equal(tOut.partial, true);
  assert.match(tOut.outline, /input x/);

  const badPhys = "cell mem: exclusive = 536870912 count 8;\nphysical broken(i:index(8))->word32\n  return unknown_var;";
  const pOut = summarizeAnyNativeSource(badPhys);
  assert.equal(pOut.ok, true);
  assert.equal(pOut.partial, true);
  assert.match(pOut.outline, /cell mem/);
});
