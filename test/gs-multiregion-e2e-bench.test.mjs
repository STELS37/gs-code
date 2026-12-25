import test from "node:test";
import assert from "node:assert/strict";
import {join, resolve} from "node:path";
import {spawnSync} from "node:child_process";

const linux = process.platform === "linux" && process.arch === "x64";
const repoRoot = resolve(import.meta.dirname, "..");
const benchScript = join(repoRoot, "scripts", "legacy-archive", "benchmark-gs-multiregion-e2e.mjs");

test("unified zero-libc / seccomp-BPF e2e benchmark (multi-region, crypto, IPv4+IPv6 HTTP, gs_detect_scalars.elf)", {skip: !linux}, () => {
  const run = spawnSync(process.execPath, [benchScript, "--quick", "--skip-apps", "--json"], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 120000,
  });
  assert.equal(run.status, 0, "e2e bench failed:\n" + run.stdout + "\n" + run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.overall, "PASS");
  assert.equal(report.multiregion_no_zero_owned.length, 7);
  for (const row of report.multiregion_no_zero_owned) assert.equal(row.status, "PASS");
  assert.equal(report.crypto_sp800_38d_pq.kat_status, "PASS");
  assert.equal(report.http_loopback.ipv4.status, "PASS");
  assert.ok(["PASS", "SKIP"].includes(report.http_loopback.ipv6.status));
  assert.equal(report.detect_scalars_elf.apps.length, 6);
  for (const app of report.detect_scalars_elf.apps) assert.equal(app.status, "PASS");
});
