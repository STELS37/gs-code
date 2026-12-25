import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import net from "node:net";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
const ROOT = process.cwd();
const ZERO_CLI_ELF = path.join(ROOT, "selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf");
const runZeroCli = async (args) => JSON.parse(execFileSync(ZERO_CLI_ELF, args, { encoding: "utf8" }));
const packZeroDepDistribution = (outDir) => JSON.parse(execFileSync(ZERO_CLI_ELF, ["pack-zero-dist", outDir, "--src-root", path.join(ROOT, "src")], { encoding: "utf8", env: { PATH: "" } }));
const HTTP_EXAMPLE = path.join(ROOT, "examples/native-http-service.gs");
const linux = process.platform === "linux" && process.arch === "x64";

async function getFreePort() {
  const srv = net.createServer();
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const { port } = srv.address();
  await new Promise((res) => srv.close(res));
  return port;
}

function sendHttp(port, raw) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const sock = net.connect(port, "127.0.0.1", () => sock.write(raw));
    sock.on("data", (c) => chunks.push(c));
    sock.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    sock.on("error", reject);
  });
}

async function waitForServer(port, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await sendHttp(port, "GET /health HTTP/1.1\r\nHost: local\r\nConnection: close\r\n\r\n");
      if (res.startsWith("HTTP/1.1 200")) return res;
    } catch {}
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`HTTP ELF did not respond on 127.0.0.1:${port}`);
}

test("Wave 13: CLI compile-http-elf compiles native-http-service.gs into zero-libc persistent HTTP/1.1 + SO_REUSEPORT ELF64 and serves live requests", { skip: !linux }, async () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "gs-wave13-http-"));
  const port = await getFreePort();
  let child = null;
  try {
    const outElf = path.join(tmpDir, "http-service.elf");
    const res = await runZeroCli([
      "compile-http-elf", HTTP_EXAMPLE, "native_http_service",
      "--transport", "listen", "--host", "127.0.0.1", "--port", String(port),
      "--keep-alive", "--reuse-port", "--out", outElf
    ]);
    assert.equal(res.ok, true);
    assert.equal(res.audit.zeroDependency, true);
    assert.equal(res.audit.hasInterp, false);
    assert.equal(res.audit.hasDynamic, false);
    assert.equal(res.manifest.runtime.libc, false);
    assert.equal(res.manifest.runtime.node, false);
    assert.equal(res.manifest.runtime.keepAlive, true);
    assert.equal(res.manifest.runtime.concurrency, "multi-worker-reuseport");
    assert.equal(existsSync(outElf), true);

    child = spawn(outElf, [], { env: { PATH: "" }, stdio: "ignore" });
    const health = await waitForServer(port);
    assert.ok(health.startsWith("HTTP/1.1 200"));
    assert.ok(health.toLowerCase().includes("connection: close"));

    // Verify keep-alive reuse over one TCP socket + POST /echo
    const sock = net.connect(port, "127.0.0.1");
    await once(sock, "connect");
    let buf = Buffer.alloc(0);
    const nextResp = () => new Promise((resolve, reject) => {
      const check = () => {
        const idx = buf.indexOf("\r\n\r\n");
        if (idx < 0) return false;
        const head = buf.subarray(0, idx).toString("utf8");
        const clMatch = head.match(/content-length:\s*(\d+)/i);
        const cl = clMatch ? Number(clMatch[1]) : 0;
        if (buf.length < idx + 4 + cl) return false;
        const msg = buf.subarray(0, idx + 4 + cl).toString("utf8");
        buf = buf.subarray(idx + 4 + cl);
        sock.off("data", onData);
        resolve(msg);
        return true;
      };
      const onData = (c) => { buf = Buffer.concat([buf, c]); check(); };
      if (!check()) { sock.on("data", onData); sock.once("error", reject); }
    });

    sock.write("POST /echo HTTP/1.1\r\nHost: local\r\nContent-Length: 11\r\n\r\nhello-gs-13");
    const r1 = await nextResp();
    assert.ok(r1.startsWith("HTTP/1.1 200"));
    assert.ok(r1.toLowerCase().includes("connection: keep-alive"));
    assert.ok(r1.endsWith("hello-gs-13"));

    sock.write("GET /health HTTP/1.1\r\nHost: local\r\nConnection: close\r\n\r\n");
    const r2 = await nextResp();
    assert.ok(r2.startsWith("HTTP/1.1 200"));
    assert.ok(r2.toLowerCase().includes("connection: close"));
    await once(sock, "end");
  } finally {
    if (child && child.exitCode === null) {
      child.kill("SIGTERM");
      await once(child, "exit");
    }
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Wave 13: isolated ZERO-node_modules distribution compiles HTTP/1.1 ELF via both CLI and MCP gs_native_compile_http_elf", { skip: !linux }, () => {
  const tmpDist = mkdtempSync(path.join(os.tmpdir(), "gs-wave13-dist-"));
  try {
    const packed = packZeroDepDistribution(tmpDist);
    assert.equal(packed.ok, true);
    assert.equal(packed.externalPackages, 0);
    assert.equal(packed.nodeModulesPresent, false);
    assert.ok(packed.copiedGsFiles >= 10);

    const distCli = path.join(tmpDist, "gs_native_zero_cli.elf");
    const distHttpElf = path.join(tmpDist, "dist-http.elf");
    const cliRes = JSON.parse(execFileSync(distCli, [
      "compile-http-elf", HTTP_EXAMPLE, "native_http_service",
      "--transport", "listen", "--port", "18089", "--keep-alive", "--reuse-port",
      "--out", distHttpElf
    ], { encoding: "utf8", cwd: tmpDist, env: { PATH: process.env.PATH } }));
    assert.equal(cliRes.ok, true);
    assert.equal(cliRes.audit.zeroDependency, true);
    assert.equal(existsSync(distHttpElf), true);

    const mcpIn = [
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
      JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
      JSON.stringify({
        jsonrpc: "2.0", id: 3, method: "tools/call",
        params: {
          name: "gs_native_compile_http_elf",
          arguments: {
            source: readFileSync(HTTP_EXAMPLE, "utf8"),
            entry: "native_http_service",
            transport: "listen",
            port: 18090,
            keepAlive: true,
            reusePort: true
          }
        }
      })
    ].join("\n") + "\n";
    const mcpOut = execFileSync(distCli, ["mcp"], {
      input: mcpIn, encoding: "utf8", cwd: tmpDist, env: { PATH: process.env.PATH }
    }).trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(mcpOut[1].result.tools.length, 5);
    const httpTool = JSON.parse(mcpOut[2].result.content[0].text);
    assert.equal(httpTool.ok, true);
    assert.equal(httpTool.audit.zeroDependency, true);
    assert.equal(httpTool.manifest.runtime.keepAlive, true);
    assert.equal(httpTool.manifest.runtime.concurrency, "multi-worker-reuseport");
  } finally {
    rmSync(tmpDist, { recursive: true, force: true });
  }
});
