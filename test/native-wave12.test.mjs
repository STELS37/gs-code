import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { compileNative } from "../src/native-language.mjs";
import { verifyNative } from "../src/native-proof.mjs";
import { DEFAULT_PURE_GS_COMPILER } from "../src/migration-pure-gs-backend.mjs";

const ROOT = process.cwd();
const ZERO_CLI_ELF = path.join(ROOT, "selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf");
const runZeroCli = async (args) => JSON.parse(execFileSync(ZERO_CLI_ELF, args, { encoding: "utf8" }));
const packZeroDepDistribution = (outDir) => JSON.parse(execFileSync(ZERO_CLI_ELF, ["pack-zero-dist", outDir, "--src-root", path.join(ROOT, "src")], { encoding: "utf8", env: { PATH: "" } }));
const DISPATCH_GS = path.join(ROOT, "src/selfhost/authoring-kernel-dispatch.gs");

test("Wave 12: self-hosted authoring-kernel-dispatch.gs proves 6/6 natively without z3-solver", async () => {
  const src = readFileSync(DISPATCH_GS, "utf8");
  const compiled = compileNative(src);
  assert.equal(compiled.functions.length, 6);
  const proof = await verifyNative(src, { solver: "native" });
  assert.equal(proof.status, "proven");
});

test("Wave 12: CLI compile-elf compiles authoring-kernel-dispatch.gs via zero-libc gs-native-linux.elf and executes on x86-64 CPU", async () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "gs-wave12-elf-"));
  try {
    const outElf = path.join(tmpDir, "authoring-kernel-dispatch.elf");
    const res = await runZeroCli(["compile-elf", DISPATCH_GS, "dispatch", "--out", outElf]);
    assert.equal(res.ok, true);
    assert.equal(res.audit.zeroDependency, true);
    assert.equal(res.audit.hasInterp, false);
    assert.equal(res.audit.hasDynamic, false);
    assert.equal(existsSync(outElf), true);

    // Execute zero-libc ELF64 directly on CPU with empty PATH (binary LE int64 stdin/stdout ABI)!
    const run = (...args) => {
      const input = Buffer.alloc(args.length * 8);
      args.forEach((v, i) => input.writeBigInt64LE(BigInt(v), i * 8));
      const r = spawnSync(outElf, [], { input, env: { PATH: "" }, timeout: 3000 });
      assert.equal(r.status, 0);
      return r.stdout.readBigInt64LE(0).toString();
    };
    assert.equal(run(0, 22754, 3841, 0), "18913"); // saved_bytes
    assert.equal(run(1, 22754, 3841, 0), "1");     // meets_half_compression_int
    assert.equal(run(1, 1000, 600, 0), "0");       // < 50% compression
    assert.equal(run(2, 7, 2, 0), "5");            // pruned_guard_count
    assert.equal(run(3, 1, 1, 1), "1");            // cache_reuse_int
    assert.equal(run(3, 1, 0, 1), "0");            // solver mismatch
    assert.equal(run(4, 2, 0, 0), "1");            // verifiable sublanguage
    assert.equal(run(4, 5, 0, 0), "0");            // non-verifiable sublanguage

    const elfAudit = await runZeroCli(["elf-audit", outElf]);
    assert.equal(elfAudit.zeroDependency, true);
    assert.equal(elfAudit.hasInterp, false);
    assert.equal(elfAudit.hasDynamic, false);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Wave 12: CLI elf-audit proves gs-native-linux.elf compiler itself is 100% static zero-libc", async () => {
  const audit = await runZeroCli(["elf-audit", DEFAULT_PURE_GS_COMPILER]);
  assert.equal(audit.ok, true);
  assert.equal(audit.zeroDependency, true);
  assert.equal(audit.elfClass, "ELF64");
  assert.equal(audit.arch, "x86-64");
  assert.equal(audit.hasInterp, false);
  assert.equal(audit.hasDynamic, false);
});

test("Wave 12: pack-zero-dist builds a standalone ZERO-node_modules distribution that diagnoses, compiles ELF, and serves MCP", () => {
  const tmpDist = mkdtempSync(path.join(os.tmpdir(), "gs-wave12-dist-"));
  try {
    const packed = packZeroDepDistribution(tmpDist);
    assert.equal(packed.ok, true);
    assert.equal(packed.externalPackages, 0);
    assert.equal(packed.nodeModulesPresent, false);
    assert.equal(packed.packageJsonPresent, false);
    assert.equal(packed.compilerElfIncluded, true);
    assert.ok(packed.copiedMjsFiles >= 200);
    assert.equal(existsSync(path.join(tmpDist, "node_modules")), false);
    assert.equal(existsSync(path.join(tmpDist, "package.json")), false);

    const distCli = path.join(tmpDist, "gs_native_zero_cli.elf");
    const env = { PATH: process.env.PATH };

    // 1. Diagnose + native prove inside isolated zero-dep dist
    const diag = JSON.parse(execFileSync(distCli, [
      "diagnose", DISPATCH_GS, "--verify", "--solver", "native"
    ], { encoding: "utf8", cwd: tmpDist, env }));
    assert.equal(diag.ok, true);
    assert.equal(diag.stage, "verify");

    // 2. Compile pure-GS -> static x86-64 ELF inside isolated zero-dep dist and run it!
    const distElf = path.join(tmpDist, "dispatch.elf");
    const compiled = JSON.parse(execFileSync(distCli, [
      "compile-elf", DISPATCH_GS, "dispatch", "--out", distElf
    ], { encoding: "utf8", cwd: tmpDist, env }));
    assert.equal(compiled.ok, true);
    assert.equal(compiled.audit.zeroDependency, true);
    const distIn = Buffer.alloc(32);
    [0n, 10000n, 2500n, 0n].forEach((v, i) => distIn.writeBigInt64LE(v, i * 8));
    const distRun = spawnSync(distElf, [], { input: distIn, env: { PATH: "" }, timeout: 3000 });
    assert.equal(distRun.status, 0);
    assert.equal(distRun.stdout.readBigInt64LE(0), 7500n);

    // 3. JSON-RPC 2.0 MCP stdio inside isolated zero-dep dist (including gs_native_compile_elf!)
    const mcpIn = [
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
      JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
      JSON.stringify({
        jsonrpc: "2.0", id: 3, method: "tools/call",
        params: { name: "gs_native_compile_elf", arguments: { source: readFileSync(DISPATCH_GS, "utf8"), entry: "dispatch" } }
      })
    ].join("\n") + "\n";
    const mcpOut = execFileSync(distCli, ["mcp"], {
      input: mcpIn, encoding: "utf8", cwd: tmpDist, env
    }).trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(mcpOut[0].result.protocolVersion, "2024-11-05");
    assert.ok(mcpOut[1].result.tools.length >= 4);
    const mcpElf = JSON.parse(mcpOut[2].result.content[0].text);
    assert.equal(mcpElf.ok, true);
    assert.equal(mcpElf.audit.zeroDependency, true);
  } finally {
    rmSync(tmpDist, { recursive: true, force: true });
  }
});
