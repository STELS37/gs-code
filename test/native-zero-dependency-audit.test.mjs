import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { compileNative, runNativeProgram } from "../src/native-language.mjs";

const linux = process.platform === "linux" && process.arch === "x64";
const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

function packS32Frame(values) {
  const b = Buffer.alloc(8 + values.length * 4);
  b.writeBigInt64LE(BigInt(values.length), 0);
  for (let i = 0; i < values.length; i += 1) b.writeInt32LE(values[i], 8 + i * 4);
  return b;
}

function collectStaticImportClosure(entryRelPaths) {
  const visited = new Set();
  const external = [];
  const queue = entryRelPaths.map((p) => resolve(rootDir, p));
  const staticImportRe = /(?:^|\n)\s*(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;

  while (queue.length > 0) {
    const file = queue.pop();
    if (visited.has(file) || !existsSync(file)) continue;
    visited.add(file);
    const src = readFileSync(file, "utf8");
    for (const match of src.matchAll(staticImportRe)) {
      const spec = match[1];
      if (spec.startsWith("node:")) continue;
      if (spec.startsWith(".") || spec.startsWith("/")) {
        queue.push(resolve(dirname(file), spec));
      } else {
        external.push({ file: file.slice(rootDir.length + 1), spec });
      }
    }
  }
  return { visitedCount: visited.size, external };
}

test("native compiler core, record-buffer, record-machine, and native prover have ZERO static external npm dependencies", () => {
  const zeroNpmCore = [
    "src/native-language.mjs",
    "src/native-values.mjs",
    "src/native-record-buffer.mjs",
    "src/native-record-machine.mjs",
    "src/native-proof.mjs",
  ];
  const coreAudit = collectStaticImportClosure(zeroNpmCore);
  assert.ok(coreAudit.visitedCount >= 15, `expected >= 15 core modules, got ${coreAudit.visitedCount}`);
  assert.deepEqual(
    coreAudit.external,
    [],
    `Pure native core must have ZERO external npm imports, found: ${JSON.stringify(coreAudit.external)}`,
  );

  // Full Linux ELF backend + verifier closure: ZERO static external npm dependencies
  // (zero zod, zero typescript, zero z3-solver, zero MCP SDK).
  const fullAudit = collectStaticImportClosure([
    "src/native-machine-linux.mjs",
    "src/native-machine-linux-verify.mjs",
  ]);
  assert.ok(fullAudit.visitedCount >= 25, `expected >= 25 Linux backend modules, got ${fullAudit.visitedCount}`);
  assert.deepEqual(
    fullAudit.external,
    [],
    `Full Linux ELF backend + verifier must have ZERO static external npm imports, found: ${JSON.stringify(fullAudit.external)}`,
  );
});

test("zero-Node.js self-hosted compiler (scripts/gs-selfhost-compile.sh) compiles GreenChat dispute-rules.gs reproducibly and matches semantics", { skip: !linux }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gs-zero-dep-gc-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const out1 = join(dir, "dispute-1.elf");
  const out2 = join(dir, "dispute-2.elf");
  const args = [
    "integration/greenchat/dispute-rules.gs",
    out1,
    "--regions", "1",
    "--scalars", "0",
    "--geo", "32,0,0",
    "--scalar-result",
  ];

  // Execute with stripped environment (only standard POSIX PATH, no node/npm/python/gcc required)
  const env = { PATH: "/usr/bin:/bin" };
  const r1 = spawnSync(join(rootDir, "scripts/gs-selfhost-compile.sh"), args, { cwd: rootDir, env, encoding: "utf8" });
  assert.equal(r1.status, 0, `compile 1 failed: ${r1.stderr}`);
  const r2 = spawnSync(join(rootDir, "scripts/gs-selfhost-compile.sh"), [args[0], out2, ...args.slice(2)], { cwd: rootDir, env, encoding: "utf8" });
  assert.equal(r2.status, 0, `compile 2 failed: ${r2.stderr}`);

  const b1 = readFileSync(out1);
  const b2 = readFileSync(out2);
  assert.equal(sha256(b1), sha256(b2), "zero-dependency self-hosted compilation must be bit-reproducible");
  assert.ok(b1.length > 176 && b1[0] === 0x7f && b1[1] === 0x45 && b1[2] === 0x4c && b1[3] === 0x46, "output must be valid ELF");

  const src = readFileSync(join(rootDir, "integration/greenchat/dispute-rules.gs"), "utf8");
  const program = compileNative(src);
  const base = (over = {}) => {
    const r = [1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900];
    for (const [k, v] of Object.entries(over)) r[Number(k)] = v;
    return r;
  };
  const cases = [
    base({ 0: 0 }),                            // -1 INVALID_INPUT
    base({ 7: 1000, 8: 1100 }),                // -2 CONFLICTING_FACTS
    base({ 11: 1, 12: 1, 13: 0, 14: 49999 }),  // -3 INVALID_EVIDENCE
    base({ 10: 59 }),                          // -4 INVALID_POLICY
    base({ 9: 900 }),                          //  0 none
    base({ 8: 1200 }),                         //  1 mutual_cancellation
    base({ 7: 1200 }),                         //  2 seller_confirmed_payment
    base({ 9: 1000 }),                         //  3 payment_window_expired_unpaid
    base({ 6: 950, 11: 1, 12: 1, 13: 0 }),     //  4 authoritative_payment_settled
    base({ 6: 950, 11: 1, 12: 2, 13: 1 }),     //  5 authoritative_payment_reversed
  ];
  const seen = new Set();
  for (let i = 0; i < cases.length; i += 1) {
    const req = cases[i];
    const elfRes = spawnSync(out1, [], { input: packS32Frame(req), env: { PATH: "" } });
    assert.equal(elfRes.status, 0, `ELF execution failed on case ${i}`);
    const actual = Number(elfRes.stdout.readBigInt64LE(0));
    const expected = Number(runNativeProgram(program, "dispute_rule_evaluate", { req: req.map(BigInt) }));
    assert.equal(actual, expected, `self-compiled ELF mismatch on case ${i}`);
    seen.add(actual);
  }
  assert.equal(seen.size, 10, "all 10 distinct verdict/error codes (-4..5) must be exercised and matched");
});

test("zero-Node.js self-hosting bootstrap (scripts/gs-selfhost-bootstrap.sh) reaches bit-exact Gen 1 == Gen 2 fixed point", { skip: !linux }, () => {
  const r = spawnSync(join(rootDir, "scripts/gs-selfhost-bootstrap.sh"), [], {
    cwd: rootDir,
    env: { PATH: "/usr/bin:/bin" },
    encoding: "utf8",
    timeout: 60000,
  });
  assert.equal(r.status, 0, `zero-dep bootstrap failed: ${r.stderr}`);
  assert.match(r.stdout, /ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5\/5/);
});
