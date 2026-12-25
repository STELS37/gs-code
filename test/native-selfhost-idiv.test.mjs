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

test("selfhost native / and % (IDIV REX.W F7): signs, zero, INT64_MIN/-1, precedence, comments", {skip: !linux}, () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-idiv-"));
  try {
    runIntCase(
      dir,
      "idiv_signs",
      `fn d(a:int, b:int) -> int = a / b;
fn m(a:int, b:int) -> int = a % b;
// ensure line comments still parse after adding /
fn entry(r:ints) -> ints =
  ints_set(r, 0,
    (d(42, 6) == 7 ? 1 : 0) +
    (m(42, 5) == 2 ? 2 : 0) +
    (d(0 - 17, 5) == 0 - 3 ? 4 : 0) +
    (m(0 - 17, 5) == 0 - 2 ? 8 : 0) +
    (d(17, 0 - 5) == 0 - 3 ? 16 : 0) +
    (m(17, 0 - 5) == 2 ? 32 : 0) +
    (d(0 - 17, 0 - 5) == 3 ? 64 : 0) +
    (m(0 - 17, 0 - 5) == 0 - 2 ? 128 : 0)
  );
`,
      [[0, 0, 0, 0]],
      255
    );

    runIntCase(
      dir,
      "idiv_edges",
      `fn d(a:int, b:int) -> int = a / b;
fn m(a:int, b:int) -> int = a % b;
fn entry(r:ints) -> ints =
  let mn = (0 - 2147483648) * 4294967296 in
  ints_set(r, 0,
    (d(42, 0) == 0 ? 1 : 0) +
    (m(42, 0) == 0 ? 2 : 0) +
    (d(0, 0) == 0 ? 4 : 0) +
    (m(0, 0) == 0 ? 8 : 0) +
    (d(mn, 0 - 1) == mn ? 16 : 0) +
    (m(mn, 0 - 1) == 0 ? 32 : 0)
  );
`,
      [[0, 0, 0, 0]],
      63
    );

    runIntCase(
      dir,
      "idiv_prec",
      `fn entry(r:ints) -> ints =
  ints_set(r, 0,
    (10 + 6 / 2 == 13 ? 1 : 0) +
    (20 / 4 * 3 == 15 ? 2 : 0) +
    (20 / 4 / 2 == 2 ? 4 : 0) +
    (100 % 30 + 7 == 17 ? 8 : 0) +
    (100 - 17 % 5 * 3 == 94 ? 16 : 0) +
    ((10 + 6) / 2 == 8 ? 32 : 0) +
    (ints_get(r, 0, 0) / ints_get(r, 1, 0) == 7 ? 64 : 0) +
    (ints_get(r, 0, 0) % ints_get(r, 1, 0) == 5 ? 128 : 0)
  );
`,
      [[47, 6, 0, 0]],
      255
    );
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
