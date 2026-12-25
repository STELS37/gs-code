import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {spawnSync} from "node:child_process";

const linux = process.platform === "linux" && process.arch === "x64";
const repoRoot = resolve(import.meta.dirname, "..");
const compiler = join(repoRoot, "scripts", "gs-selfhost-compile.sh");

function packI32(words) {
  const buf = Buffer.alloc(words.length * 4);
  words.forEach((v, i) => buf.writeInt32LE(v, i * 4));
  return buf;
}

function buildInput(regions) {
  const header = Buffer.alloc(regions.length * 8);
  regions.forEach((r, i) => header.writeBigUInt64LE(BigInt(r.length), i * 8));
  return Buffer.concat([header, ...regions.map(packI32)]);
}

function runIntCase(dir, name, src, regions, expected) {
  const srcPath = join(dir, `${name}.gs`);
  const elfPath = join(dir, `${name}.elf`);
  writeFileSync(srcPath, src);
  const build = spawnSync(
    "sh",
    [compiler, srcPath, elfPath, "--ordinal", "-1", "--regions", "1", "--scalars", "0", "--geo", "4", "--region-result"],
    {cwd: repoRoot, encoding: "utf8"}
  );
  assert.equal(build.status, 0, `compile ${name} failed: ${build.stdout}\n${build.stderr}`);
  const run = spawnSync(elfPath, [], {input: buildInput(regions)});
  assert.equal(run.status, 0, `run ${name} crashed/failed: status=${run.status} signal=${run.signal} stderr=${run.stderr?.toString()}`);
  const actual = run.stdout.readInt32LE(0);
  assert.equal(actual, expected, `${name}: expected ${expected}, got ${actual}`);
}

test("selfhost native 64-bit bitwise &, |, ^, >>, << (REX.W) + precedence + u32 compat", {skip: !linux}, () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-i64-bw-"));
  try {
    runIntCase(
      dir,
      "i64_bw_ops",
      `fn entry(r:ints) -> ints =
  let b40 = 1 << 40 in
  let b50 = 1 << 50 in
  let b61 = 1 << 61 in
  let m = b40 | b50 | b61 in
  ints_set(r, 0,
    ((m & b50) == b50 ? 1 : 0) +
    ((m & b40) == b40 ? 2 : 0) +
    ((m & (1 << 41)) == 0 ? 4 : 0) +
    ((m >> 50) == (1 | (1 << 11)) ? 8 : 0) +
    (((m ^ b50) & b50) == 0 ? 16 : 0) +
    (((m ^ b50) & b61) == b61 ? 32 : 0) +
    ((((b61 << 1) - 1) & b61) == b61 ? 64 : 0) +
    (((b61 >> 61) & 1) == 1 ? 128 : 0)
  );
`,
      [[0, 0, 0, 0]],
      255
    );

    runIntCase(
      dir,
      "i64_bw_prec",
      `fn entry(r:ints) -> ints =
  ints_set(r, 0,
    ((1 | 2 & 4) == 1 ? 1 : 0) +
    ((1 ^ 3 & 2) == 3 ? 2 : 0) +
    ((1 | 2 ^ 3) == 1 ? 4 : 0) +
    ((1 << 2 + 1) == 8 ? 8 : 0) +
    ((16 >> 1 + 1) == 4 ? 16 : 0) +
    (((6 | 3) == 7) ? 32 : 0) +
    (((6 ^ 3) == 5) ? 64 : 0) +
    ((1 << 10 == 1024) ? 128 : 0)
  );
`,
      [[0, 0, 0, 0]],
      255
    );

    runIntCase(
      dir,
      "u32_compat",
      `fn entry(r:ints) -> ints =
  let big = (1 << 40) | 7 in
  ints_set(r, 0,
    (u32_and(big, 15) == 7 ? 1 : 0) +
    (u32_shr(big, 2) == 1 ? 2 : 0) +
    (u32_or(u32_shl(1, 31), 0) == 2147483648 ? 4 : 0) +
    (u32_xor(u32_shl(1, 32), 5) == 4 ? 8 : 0)
  );
`,
      [[0, 0, 0, 0]],
      15
    );
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
