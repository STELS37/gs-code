import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compileNative } from "../src/native-language.mjs";
import { compileNativeLinuxExecutable } from "../src/native-machine-linux.mjs";

const REGION_OPTS = { width: 32, interpretation: "signed", maxLength: 16 };

function packS32(values) {
  const b = Buffer.alloc(8 + values.length * 4);
  b.writeBigInt64LE(BigInt(values.length), 0);
  for (let i = 0; i < values.length; i += 1) {
    b.writeInt32LE(values[i], 8 + i * 4);
  }
  return b;
}

function runElf(exe, args) {
  const r = spawnSync(exe, [], { input: packS32(args), env: { PATH: "" } });
  assert.equal(r.status, 0, `ELF ${exe} exited ${r.status}: ${r.stderr?.toString()}`);
  return r.stdout.readBigInt64LE(0);
}

test("fused 0xc5 int_div fallback rolls back shared.values instead of poisoning base_c", () => {
  const source = `
fn fused_c5_shared(req:ints) -> int =
  let base_c = ints_get(req, 0, 0) in
  let sep = ints_get(req, 1, 0) in
  let factor = (ints_get(req, 2, 0) >= 0 && ints_get(req, 2, 0) <= 32000) ? ints_get(req, 2, 0) : 10000 in
  let eligible = base_c - sep in
  base_c + int_div(eligible * (factor - 10000) + 5000, 10000);

fn fused_c5_inlined(req:ints) -> int =
  let base_c = (ints_get(req, 0, 0) >= 0 ? ints_get(req, 0, 0) : 0) in
  let sep = (ints_get(req, 1, 0) >= 0 ? ints_get(req, 1, 0) : 0) in
  let factor = (ints_get(req, 2, 0) >= 10000 && ints_get(req, 2, 0) <= 32000) ? ints_get(req, 2, 0) : 10000 in
  let eligible = base_c - sep in
  int_div(eligible * (factor - 10000) + 5000, 10000) + base_c;

fn fused_c5_direct_reuse(req:ints) -> int =
  let base_c = ints_get(req, 0, 0) + 1 in
  let sep = ints_get(req, 1, 0) in
  let factor = (ints_get(req, 2, 0) >= 10000 && ints_get(req, 2, 0) <= 32000) ? ints_get(req, 2, 0) : 10000 in
  let eligible = base_c - sep in
  int_div(eligible * (factor - 10000) + 5000, 10000) + eligible + base_c;
`;
  const program = compileNative(source);
  const workDir = mkdtempSync(join(tmpdir(), "gs-fused-c5-"));
  try {
    const cases = [
      { entry: "fused_c5_shared", vec: [100000, 20000, 14500], expected: 136000n },
      { entry: "fused_c5_shared", vec: [2000000000, 0, 14500], expected: 2900000000n },
      { entry: "fused_c5_inlined", vec: [100000, 20000, 14500], expected: 136000n },
      { entry: "fused_c5_direct_reuse", vec: [100000, 20000, 14500], expected: 216002n },
    ];
    for (const { entry, vec, expected } of cases) {
      const compiled = compileNativeLinuxExecutable(program, entry, {
        isolate: true,
        regionOptions: REGION_OPTS,
      });
      const exe = join(workDir, entry);
      writeFileSync(exe, compiled.image);
      chmodSync(exe, 0o755);
      const got = runElf(exe, vec);
      assert.equal(got, expected, `${entry}(${vec.join(",")}) expected ${expected}, got ${got}`);
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});
