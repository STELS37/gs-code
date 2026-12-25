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

function unpackI32(buf) {
  const out = [];
  for (let i = 0; i + 4 <= buf.length; i += 4) out.push(buf.readInt32LE(i));
  return out;
}

function buildSource(regionCount) {
  const names = Array.from({length: regionCount}, (_, i) => `r${i}`);
  const params = names.map((n) => `${n}:ints`).join(", ");
  const sumExpr = names.map((n) => `ints_get(${n},0,0)`).join("+");
  return `fn sum${regionCount}(${params})->ints = ints_set(${names[0]},0,${sumExpr});\n`;
}

function buildInput(regions) {
  const header = Buffer.alloc(regions.length * 8);
  regions.forEach((r, i) => header.writeBigUInt64LE(BigInt(r.length), i * 8));
  return Buffer.concat([header, ...regions.map(packI32)]);
}

test("selfhost record-elf-linker: --region-result without --zero-owned works for sum2..sum8 under seccomp-BPF", {skip: !linux}, () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-nozo-"));
  try {
    for (let k = 2; k <= 8; k += 1) {
      const srcPath = join(dir, `sum${k}.gs`);
      const elfPath = join(dir, `sum${k}.elf`);
      writeFileSync(srcPath, buildSource(k));
      const geo = Array.from({length: k}, () => "4").join(",");
      const build = spawnSync("sh", [compiler, srcPath, elfPath, "--ordinal", "0", "--regions", String(k), "--scalars", "0", "--geo", geo, "--region-result"], {
        cwd: repoRoot,
        encoding: "utf8",
      });
      assert.equal(build.status, 0, `compile sum${k} failed: ${build.stdout}\n${build.stderr}`);

      const regions = [[5, 1, 2, 3]];
      let expectedSum = 5;
      for (let i = 1; i < k; i += 1) {
        const val = i * 10;
        regions.push([val, 0, 0, 0]);
        expectedSum += val;
      }

      const run = spawnSync(elfPath, [], {
        input: buildInput(regions),
        env: {PATH: ""},
      });
      assert.equal(run.status, 0, `run sum${k} failed (rc=${run.status}): ${run.stderr?.toString() ?? ""}`);
      assert.deepEqual(unpackI32(run.stdout), [expectedSum, 1, 2, 3], `sum${k} output mismatch`);
    }
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
