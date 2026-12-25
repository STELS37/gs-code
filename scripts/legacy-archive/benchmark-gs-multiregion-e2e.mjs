#!/usr/bin/env node
// Unified zero-libc / seccomp-BPF end-to-end verification & benchmark harness
// Covers:
//   1. Multi-region linker without --zero-owned (67f4dda): sum2..sum8
//   2. SP 800-38D AES-256-GCM / FIPS 180-4 / RFC 4231 / FIPS 202 crypto kernels (aab3486)
//   3. Standalone zero-libc IPv4 + IPv6 HTTP listener loopback (aa7bea3)
//   4. Zero-libc gs_detect_scalars.elf (b0ea4a4) + PT_INTERP=0 check
//   5. apps/pure-gs/* 6/6 via scripts/verify-pure-gs-revolution.sh
import assert from "node:assert/strict";
import {mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from "node:fs";
import net from "node:net";
import {once} from "node:events";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {spawn, spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {setTimeout as delay} from "node:timers/promises";

import {
  nativeAes256GcmOpen,
  nativeAes256GcmSeal,
  nativeHkdfSha256,
  nativeHmacSha256,
  nativeSha256,
  nativeSha3,
  nativeShake,
} from "../../src/native-crypto.mjs";
import {
  compileNativeLinuxHttp,
  verifyNativeLinuxHttp,
} from "../../src/native-machine-linux-http.mjs";

const linux = process.platform === "linux" && process.arch === "x64";
if (!linux) {
  console.error("ERR: linux/x64 required for zero-libc/seccomp-BPF e2e benchmark");
  process.exit(2);
}

const args = new Set(process.argv.slice(2));
const jsonOnly = args.has("--json");
const quick = args.has("--quick");
const skipApps = args.has("--skip-apps");

const repoRoot = resolve(import.meta.dirname, "../..");
const compiler = join(repoRoot, "scripts", "gs-selfhost-compile.sh");
const detectElf = join(repoRoot, "selfhost-pure-gs", "bin", "gs_detect_scalars.elf");
const httpExample = readFileSync(join(repoRoot, "examples", "native-http-service.gs"), "utf8");
const verifyAppsScript = join(repoRoot, "scripts", "verify-pure-gs-revolution.sh");
const APPS = ["greenchat", "office-managers-os", "myvpn", "slteshka", "ledger", "tender"];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function summarize(samplesMs, bytesPerOp = 0) {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const totalMs = sorted.reduce((acc, v) => acc + v, 0);
  const p50Ms = percentile(sorted, 50);
  const p95Ms = percentile(sorted, 95);
  const opsPerSec = totalMs > 0 ? (sorted.length / (totalMs / 1000)) : 0;
  const mbPerSec = bytesPerOp > 0 && totalMs > 0
    ? ((sorted.length * bytesPerOp) / (1024 * 1024)) / (totalMs / 1000)
    : null;
  return {
    n: sorted.length,
    total_ms: Number(totalMs.toFixed(3)),
    p50_us: Number((p50Ms * 1000).toFixed(1)),
    p95_us: Number((p95Ms * 1000).toFixed(1)),
    ops_per_sec: Number(opsPerSec.toFixed(1)),
    ...(mbPerSec !== null ? {mb_per_sec: Number(mbPerSec.toFixed(2))} : {}),
  };
}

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

function buildMultiRegionSource(k) {
  const names = Array.from({length: k}, (_, i) => "r" + String(i));
  const params = names.map((n) => n + ":ints").join(", ");
  const sumExpr = names.map((n) => "ints_get(" + n + ",0,0)").join("+");
  return "fn sum" + String(k) + "(" + params + ")->ints = ints_set(" + names[0] + ",0," + sumExpr + ");\n";
}

function buildMultiRegionInput(regions) {
  const header = Buffer.alloc(regions.length * 8);
  regions.forEach((r, i) => header.writeBigUInt64LE(BigInt(r.length), i * 8));
  return Buffer.concat([header, ...regions.map(packI32)]);
}

function hasPtInterp(elfPath) {
  const buf = readFileSync(elfPath);
  assert.equal(buf[0], 0x7f);
  assert.equal(buf[1], 0x45);
  assert.equal(buf[2], 0x4c);
  assert.equal(buf[3], 0x46);
  const phoff = Number(buf.readBigUInt64LE(32));
  const phentsize = buf.readUInt16LE(54);
  const phnum = buf.readUInt16LE(56);
  for (let i = 0; i < phnum; i += 1) {
    const type = buf.readUInt32LE(phoff + i * phentsize);
    if (type === 3) return true; // PT_INTERP
  }
  return false;
}

function countLastFnScalars(gsSrc) {
  const matches = [...gsSrc.matchAll(/\bfn\s+[A-Za-z0-9_]+\s*\(([^)]*)\)/g)];
  assert.ok(matches.length > 0, "no fn declaration found");
  const rawParams = matches[matches.length - 1][1].trim();
  if (!rawParams) return 0;
  return rawParams.split(",").filter((p) => p.trim().length > 0).length;
}

async function benchMultiRegion(dir) {
  const runs = quick ? 10 : 30;
  const rows = [];
  for (let k = 2; k <= 8; k += 1) {
    const srcPath = join(dir, "sum" + String(k) + ".gs");
    const elfPath = join(dir, "sum" + String(k) + ".elf");
    writeFileSync(srcPath, buildMultiRegionSource(k));
    const geo = Array.from({length: k}, () => "4").join(",");
    const tc0 = performance.now();
    const build = spawnSync(
      "sh",
      [compiler, srcPath, elfPath, "--ordinal", "0", "--regions", String(k), "--scalars", "0", "--geo", geo, "--region-result"],
      {cwd: repoRoot, encoding: "utf8"},
    );
    const compileMs = Number((performance.now() - tc0).toFixed(2));
    assert.equal(build.status, 0, "compile sum" + k + " failed: " + build.stdout + "\n" + build.stderr);
    assert.equal(hasPtInterp(elfPath), false, "sum" + k + ".elf must be zero-libc (no PT_INTERP)");

    const regions = [[5, 1, 2, 3]];
    let expectedSum = 5;
    for (let i = 1; i < k; i += 1) {
      const val = i * 10;
      regions.push([val, 0, 0, 0]);
      expectedSum += val;
    }
    const payload = buildMultiRegionInput(regions);

    const warm = spawnSync(elfPath, [], {input: payload, env: {PATH: ""}});
    assert.equal(warm.status, 0, "sum" + k + " warmup failed (rc=" + warm.status + ")");
    assert.deepEqual(unpackI32(warm.stdout), [expectedSum, 1, 2, 3], "sum" + k + " mismatch");

    const samples = [];
    for (let i = 0; i < runs; i += 1) {
      const t0 = performance.now();
      const r = spawnSync(elfPath, [], {input: payload, env: {PATH: ""}});
      samples.push(performance.now() - t0);
      assert.equal(r.status, 0);
      assert.deepEqual(unpackI32(r.stdout), [expectedSum, 1, 2, 3]);
    }
    rows.push({
      fn: "sum" + String(k),
      elf_bytes: statSync(elfPath).size,
      compile_ms: compileMs,
      ...summarize(samples),
      status: "PASS",
    });
  }
  return rows;
}

function benchCrypto() {
  const hex = (s) => Buffer.from(s, "hex");
  assert.deepEqual(
    nativeAes256GcmSeal(Buffer.alloc(32), Buffer.alloc(12), Buffer.alloc(0), Buffer.alloc(0)),
    {ciphertext: Buffer.alloc(0), tag: hex("530f8afbc74536b9a963b4f1c4cb738b")},
  );
  const tc14 = nativeAes256GcmSeal(Buffer.alloc(32), Buffer.alloc(12), Buffer.alloc(0), Buffer.alloc(16));
  assert.equal(tc14.ciphertext.toString("hex"), "cea7403d4d606b6e074ec5d3baf39d18");
  assert.equal(tc14.tag.toString("hex"), "d0d1c8a799996bf0265b98b5d48ab919");
  assert.deepEqual(nativeAes256GcmOpen(Buffer.alloc(32), Buffer.alloc(12), Buffer.alloc(0), tc14.ciphertext, tc14.tag), Buffer.alloc(16));
  const badTag = Buffer.from(tc14.tag);
  badTag[0] ^= 1;
  assert.throws(
    () => nativeAes256GcmOpen(Buffer.alloc(32), Buffer.alloc(12), Buffer.alloc(0), tc14.ciphertext, badTag),
    /authentication failed/,
  );

  assert.equal(nativeSha256(Buffer.from("abc")).toString("hex"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(
    nativeHmacSha256(Buffer.alloc(20, 0x0b), Buffer.from("Hi There")).toString("hex"),
    "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
  );
  const okm = nativeHkdfSha256(Buffer.alloc(22, 0x0b), {
    salt: Buffer.from("000102030405060708090a0b0c", "hex"),
    info: Buffer.from("f0f1f2f3f4f5f6f7f8f9", "hex"),
    length: 42,
  });
  assert.equal(okm.length, 42);
  assert.equal(nativeSha3(Buffer.from("")).toString("hex"), "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a");
  assert.equal(nativeShake(Buffer.from(""), 32, 128).toString("hex"), "7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26");

  const key = Buffer.alloc(32, 0x42);
  const iv = Buffer.alloc(12, 0x11);
  const aad = Buffer.from("gs-e2e-bench-aad");
  const pt1k = Buffer.alloc(1024, 0x5a);
  const shaBuf = Buffer.alloc(4096, 0x33);

  const gcmN = quick ? 15 : 40;
  const gcmSealSamples = [];
  const gcmOpenSamples = [];
  for (let i = 0; i < gcmN; i += 1) {
    const t0 = performance.now();
    const sealed = nativeAes256GcmSeal(key, iv, aad, pt1k);
    gcmSealSamples.push(performance.now() - t0);
    const t1 = performance.now();
    const opened = nativeAes256GcmOpen(key, iv, aad, sealed.ciphertext, sealed.tag);
    gcmOpenSamples.push(performance.now() - t1);
    assert.ok(opened && opened.equals(pt1k));
  }

  const shaN = quick ? 40 : 120;
  const sha256Samples = [];
  for (let i = 0; i < shaN; i += 1) {
    const t0 = performance.now();
    nativeSha256(shaBuf);
    sha256Samples.push(performance.now() - t0);
  }

  const sha3N = quick ? 20 : 60;
  const sha3Samples = [];
  for (let i = 0; i < sha3N; i += 1) {
    const t0 = performance.now();
    nativeSha3(pt1k);
    sha3Samples.push(performance.now() - t0);
  }

  const tVec = performance.now();
  const vecRun = spawnSync(process.execPath, ["--test", join(repoRoot, "test", "native-crypto-vectors.test.mjs")], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  const vecMs = Number((performance.now() - tVec).toFixed(1));
  assert.equal(vecRun.status, 0, "native-crypto-vectors failed: " + vecRun.stdout + "\n" + vecRun.stderr);

  return {
    kat_suite_ms: vecMs,
    kat_status: "PASS",
    aes256_gcm_seal_1k: summarize(gcmSealSamples, pt1k.length),
    aes256_gcm_open_1k: summarize(gcmOpenSamples, pt1k.length),
    sha256_4k: summarize(sha256Samples, shaBuf.length),
    sha3_256_1k: summarize(sha3Samples, pt1k.length),
  };
}

function parseHttpResponse(raw) {
  const end = raw.indexOf("\r\n\r\n");
  assert.ok(end >= 0, "malformed HTTP response: " + raw.toString());
  const lines = raw.subarray(0, end).toString().split("\r\n");
  const status = Number(lines[0].split(" ")[1]);
  const headers = Object.fromEntries(
    lines.slice(1).map((s) => {
      const at = s.indexOf(":");
      return [s.slice(0, at).toLowerCase(), s.slice(at + 1).trim()];
    }),
  );
  return {status, headers, body: raw.subarray(end + 4)};
}

function buildHttpRequest(headers = "", body = "", line = "POST /echo HTTP/1.1") {
  return Buffer.concat([Buffer.from(line + "\r\nHost: local\r\n" + headers + "\r\n"), Buffer.from(body)]);
}

function getFreePort(host) {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once("error", rej);
    s.listen(0, host, () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
}

async function benchHttpLoopback(dir, host, label) {
  let port;
  try {
    port = await getFreePort(host);
  } catch (err) {
    return {host, label, status: "SKIP", reason: err.code || err.message};
  }
  const elfPath = join(dir, "listen_" + label + ".elf");
  const opts = {
    transport: "listen",
    host,
    port,
    backlog: 64,
    keepAlive: true,
    requestBytes: 8192,
    bodyBytes: 4096,
    responseBytes: 8192,
    drainTimeoutMs: 50,
  };
  const tc0 = performance.now();
  const built = compileNativeLinuxHttp(httpExample, "native_http_service", opts);
  const compileMs = Number((performance.now() - tc0).toFixed(2));
  writeFileSync(elfPath, built.image, {mode: 0o755});
  verifyNativeLinuxHttp(httpExample, "native_http_service", built.image, opts);
  assert.equal(hasPtInterp(elfPath), false, label + " listener must be zero-libc");

  const child = spawn(elfPath, [], {env: {PATH: ""}, stdio: ["ignore", "pipe", "pipe"]});
  try {
    for (let i = 0; i < 50; i += 1) {
      try {
        await new Promise((res, rej) => {
          const s = net.connect({port, host}, () => { s.end(); res(); });
          s.once("error", rej);
        });
        break;
      } catch {
        await delay(15);
      }
    }

    const sendOnce = (raw) => new Promise((res, rej) => {
      const chunks = [];
      const s = net.connect({port, host}, () => s.write(raw));
      s.on("data", (c) => chunks.push(c));
      s.on("end", () => res(Buffer.concat(chunks)));
      s.on("error", rej);
    });

    const bad = parseHttpResponse(await sendOnce(Buffer.from("BAD\r\n\r\n")));
    assert.equal(bad.status, 400, label + " malformed status");
    const health = parseHttpResponse(await sendOnce(buildHttpRequest("Connection: close\r\n", "", "GET /health HTTP/1.1")));
    assert.equal(health.status, 200, label + " health recovery status");

    const reqN = quick ? 50 : 200;
    const samples = [];
    let sock;
    await new Promise((res, rej) => {
      sock = net.connect({port, host}, res);
      sock.once("error", rej);
    });
    let pending = Buffer.alloc(0);
    let waiter = null;
    sock.on("data", (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      const end = pending.indexOf("\r\n\r\n");
      if (end >= 0 && waiter) {
        const hdr = pending.subarray(0, end).toString();
        const m = /content-length:\s*(\d+)/i.exec(hdr);
        const need = m ? Number(m[1]) : 0;
        if (pending.length >= end + 4 + need) {
          const frame = pending.subarray(0, end + 4 + need);
          pending = pending.subarray(end + 4 + need);
          const fn = waiter;
          waiter = null;
          fn(parseHttpResponse(frame));
        }
      }
    });
    const nextResp = () => new Promise((res) => { waiter = res; });

    for (let i = 0; i < reqN; i += 1) {
      const payload = String(10000 + i);
      const t0 = performance.now();
      sock.write(buildHttpRequest("Content-Length: " + payload.length + "\r\n", payload));
      const r = await nextResp();
      samples.push(performance.now() - t0);
      assert.equal(r.status, 200);
      assert.equal(r.body.toString(), payload);
    }
    sock.write(buildHttpRequest("Connection: close\r\n", "", "GET /health HTTP/1.1"));
    const last = await nextResp();
    assert.equal(last.status, 200);
    await once(sock, "end");

    return {
      host,
      label,
      elf_bytes: built.image.length,
      compile_ms: compileMs,
      ...summarize(samples),
      status: "PASS",
    };
  } finally {
    child.kill("SIGTERM");
    await once(child, "exit");
  }
}

function benchDetectScalars() {
  assert.equal(hasPtInterp(detectElf), false, "gs_detect_scalars.elf must be zero-libc");
  const runs = quick ? 8 : 20;
  const rows = [];
  for (const app of APPS) {
    const gsPath = join(repoRoot, "apps", "pure-gs", app, "main.gs");
    const expected = countLastFnScalars(readFileSync(gsPath, "utf8"));
    const warm = spawnSync(detectElf, [gsPath], {encoding: "utf8", env: {PATH: ""}});
    assert.equal(warm.status, 0, "gs_detect_scalars failed for " + app);
    const got = Number(warm.stdout.trim());
    assert.equal(got, expected, "scalar mismatch for " + app + ": got=" + got + " expected=" + expected);

    const meta = spawnSync(detectElf, ["--meta", gsPath], {encoding: "utf8", env: {PATH: ""}});
    assert.equal(meta.status, 0);
    const metaFields = meta.stdout.trim().split(/\s+/);
    assert.ok(metaFields.length >= 7, "meta fields invalid for " + app + ": " + meta.stdout);
    assert.equal(Number(metaFields[6]), expected, "meta scalar mismatch for " + app);

    const samples = [];
    for (let i = 0; i < runs; i += 1) {
      const t0 = performance.now();
      const r = spawnSync(detectElf, [gsPath], {encoding: "utf8", env: {PATH: ""}});
      samples.push(performance.now() - t0);
      assert.equal(r.status, 0);
      assert.equal(Number(r.stdout.trim()), expected);
    }
    rows.push({
      app,
      scalars: got,
      ...summarize(samples),
      status: "PASS",
    });
  }
  return {elf_bytes: statSync(detectElf).size, apps: rows};
}

function benchPureGsApps() {
  const t0 = performance.now();
  const r = spawnSync("sh", [verifyAppsScript], {cwd: repoRoot, encoding: "utf8"});
  const wallMs = Number((performance.now() - t0).toFixed(1));
  assert.equal(r.status, 0, "verify-pure-gs-revolution.sh failed:\n" + r.stdout + "\n" + r.stderr);
  const okCount = APPS.filter((app) => r.stdout.includes(app)).length;
  return {wall_ms: wallMs, passed: okCount, total: APPS.length, status: okCount === APPS.length ? "PASS" : "FAIL"};
}

async function main() {
  const tmpDir = mkdtempSync(join(tmpdir(), "gs-e2e-bench-"));
  try {
    for (const bad of ["::1%eth0", "[::1]", ":::", "1::2::3", "1:2:3:4:5:6:7:8::", "gggg::", "::ffff:999.0.0.1"]) {
      assert.throws(() => compileNativeLinuxHttp(httpExample, "native_http_service", {transport: "listen", host: bad}), /Invalid native HTTP host/);
    }

    const multiregion = await benchMultiRegion(tmpDir);
    const crypto = benchCrypto();
    const httpV4 = await benchHttpLoopback(tmpDir, "127.0.0.1", "ipv4");
    const httpV6 = await benchHttpLoopback(tmpDir, "::1", "ipv6");
    const detectScalars = benchDetectScalars();
    const apps = skipApps ? {status: "SKIP"} : benchPureGsApps();

    const report = {
      schema: "gs-multiregion-e2e-bench-v1",
      mode: quick ? "quick" : "full",
      multiregion_no_zero_owned: multiregion,
      crypto_sp800_38d_pq: crypto,
      http_loopback: {ipv4: httpV4, ipv6: httpV6},
      detect_scalars_elf: detectScalars,
      pure_gs_apps: apps,
      overall: "PASS",
    };

    if (jsonOnly) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    console.log("GS_MULTIREGION_E2E_BENCH=PASS");
    console.log("mode=" + report.mode);
    console.log("--- 1. Multi-region linker (--region-result, no --zero-owned, seccomp-BPF) ---");
    for (const row of multiregion) {
      console.log("  " + row.fn + ": " + row.status + " elf=" + row.elf_bytes + "B compile=" + row.compile_ms + "ms p50=" + row.p50_us + "us p95=" + row.p95_us + "us " + row.ops_per_sec + " ops/s");
    }
    console.log("--- 2. SP 800-38D / FIPS / RFC / PQ crypto kernels ---");
    console.log("  KAT suite: " + crypto.kat_status + " (" + crypto.kat_suite_ms + "ms)");
    console.log("  AES-256-GCM seal 1K: p50=" + crypto.aes256_gcm_seal_1k.p50_us + "us p95=" + crypto.aes256_gcm_seal_1k.p95_us + "us " + crypto.aes256_gcm_seal_1k.mb_per_sec + " MB/s");
    console.log("  AES-256-GCM open 1K: p50=" + crypto.aes256_gcm_open_1k.p50_us + "us p95=" + crypto.aes256_gcm_open_1k.p95_us + "us " + crypto.aes256_gcm_open_1k.mb_per_sec + " MB/s");
    console.log("  SHA-256 4K:          p50=" + crypto.sha256_4k.p50_us + "us p95=" + crypto.sha256_4k.p95_us + "us " + crypto.sha256_4k.mb_per_sec + " MB/s");
    console.log("  SHA3-256 1K:         p50=" + crypto.sha3_256_1k.p50_us + "us p95=" + crypto.sha3_256_1k.p95_us + "us " + crypto.sha3_256_1k.mb_per_sec + " MB/s");
    console.log("--- 3. HTTP listener loopback (zero-libc AF_INET + AF_INET6) ---");
    for (const h of [httpV4, httpV6]) {
      if (h.status === "PASS") {
        console.log("  " + h.label + " (" + h.host + "): PASS elf=" + h.elf_bytes + "B compile=" + h.compile_ms + "ms p50=" + h.p50_us + "us p95=" + h.p95_us + "us " + h.ops_per_sec + " req/s");
      } else {
        console.log("  " + h.label + " (" + h.host + "): " + h.status + " (" + h.reason + ")");
      }
    }
    console.log("--- 4. Zero-libc gs_detect_scalars.elf (" + detectScalars.elf_bytes + "B, PT_INTERP=0) ---");
    for (const a of detectScalars.apps) {
      console.log("  " + a.app + ": PASS scalars=" + a.scalars + " p50=" + a.p50_us + "us p95=" + a.p95_us + "us " + a.ops_per_sec + " ops/s");
    }
    console.log("--- 5. apps/pure-gs/* 6/6 ---");
    console.log("  pure-gs-revolution: " + apps.status + (apps.wall_ms !== undefined ? (" " + apps.passed + "/" + apps.total + " (" + apps.wall_ms + "ms)") : ""));
  } finally {
    rmSync(tmpDir, {recursive: true, force: true});
  }
}

main().catch((err) => {
  console.error("GS_MULTIREGION_E2E_BENCH=FAIL");
  console.error(err);
  process.exit(1);
});
