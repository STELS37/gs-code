// Thin node --test adapter delegating stdio MCP session execution, framing,
// env filtering, timeouts, and child lifecycle to the zero-libc ELF64 harness:
//   selfhost-pure-gs/src-clusters/zero-dep-mcp-client/gs_zero_dep_mcp_client.elf
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {fileURLToPath} from "node:url";
import path from "node:path";

const HARNESS_ELF = fileURLToPath(
  new URL("../../selfhost-pure-gs/src-clusters/zero-dep-mcp-client/gs_zero_dep_mcp_client.elf", import.meta.url)
);

const DEFAULT_INHERITED_ENV_VARS = [
  "HOME","LOGNAME","PATH","SHELL","TERM","USER","TMPDIR","TMP","TEMP",
  "LANG","LC_ALL","LC_CTYPE","NODE_ENV","NODE_OPTIONS","NO_COLOR","FORCE_COLOR"
];

export function getDefaultEnvironment() {
  const env = {};
  for (const key of DEFAULT_INHERITED_ENV_VARS) {
    const val = process.env[key];
    if (val !== undefined && !val.startsWith("()")) env[key] = val;
  }
  for (const [key, val] of Object.entries(process.env)) {
    if (val !== undefined && (key.startsWith("GS_CODE_") || key.startsWith("XDG_")) && !val.startsWith("()")) {
      env[key] = val;
    }
  }
  return env;
}

export class StdioClientTransport {
  constructor(options = {}) {
    this._options = options;
    this._child = null;
    this._rl = null;
    this._closed = false;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
  }

  get stderr() { return this._child?.stderr ?? null; }
  get pid() { return this._child?.pid ?? null; }

  async start(clientInfo = {name: "gs-code-zero-client", version: "0.5.1"}, timeoutMs = 120000) {
    if (this._child) throw new Error("StdioClientTransport already started");
    const {command, args = [], env, cwd, stderr = "inherit"} = this._options;
    if (!command) throw new Error("StdioClientTransport requires command");

    const mergedEnv = env
      ? Object.fromEntries(Object.entries({...getDefaultEnvironment(), ...env}).filter(([, v]) => v !== undefined))
      : getDefaultEnvironment();

    const harnessArgs = [
      "session",
      "--timeout-ms", String(timeoutMs),
      "--client-name", clientInfo?.name ?? "gs-code-zero-client",
      "--client-version", clientInfo?.version ?? "0.5.1",
    ];
    if (cwd) harnessArgs.push("--cwd", cwd);
    harnessArgs.push("--", command, ...args);

    const child = spawn(HARNESS_ELF, harnessArgs, {
      env: mergedEnv,
      cwd: path.dirname(HARNESS_ELF),
      stdio: ["pipe", "pipe", stderr],
      windowsHide: true
    });
    this._child = child;

    await new Promise((resolve, reject) => {
      const onError = err => { child.removeListener("spawn", onSpawn); reject(err); };
      const onSpawn = () => { child.removeListener("error", onError); resolve(); };
      child.once("error", onError);
      child.once("spawn", onSpawn);
    });

    child.on("error", err => this.onerror?.(err));
    child.on("close", () => {
      this._closed = true;
      this.onclose?.();
    });

    const rl = createInterface({input: child.stdout, crlfDelay: Infinity});
    this._rl = rl;
    rl.on("line", line => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        this.onmessage?.(JSON.parse(trimmed));
      } catch (err) {
        this.onerror?.(err);
      }
    });
  }

  async send(message) {
    if (!this._child || !this._child.stdin || this._child.stdin.destroyed) {
      throw new Error("StdioClientTransport is not connected");
    }
    const payload = JSON.stringify(message) + "\n";
    await new Promise((resolve, reject) => {
      const ok = this._child.stdin.write(payload, err => (err ? reject(err) : resolve()));
      if (!ok) this._child.stdin.once("drain", resolve);
    });
  }

  async close() {
    if (this._closed && !this._child) return;
    this._closed = true;
    if (this._rl) {
      try { this._rl.close(); } catch {}
      this._rl = null;
    }
    const child = this._child;
    this._child = null;
    if (!child) return;
    try { child.stdin?.end(); } catch {}
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      child.once("exit", done);
      child.once("close", done);
      const timer = setTimeout(() => {
        try { child.kill("SIGTERM"); } catch {}
        const killTimer = setTimeout(() => {
          try { child.kill("SIGKILL"); } catch {}
          done();
        }, 500);
        killTimer.unref?.();
      }, 1000);
      timer.unref?.();
    });
  }
}

export class Client {
  constructor(clientInfo = {name: "gs-code-zero-client", version: "0.5.1"}, options = {}) {
    this._clientInfo = clientInfo;
    this._options = options;
    this._transport = null;
    this._nextId = 2; // id=1 is performed inside gs_zero_dep_mcp_client.elf session
    this._pending = new Map();
    this._serverCapabilities = undefined;
    this._serverVersion = undefined;
    this._instructions = undefined;
  }

  async connect(transport) {
    this._transport = transport;
    const initPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(1);
        reject(new Error("MCP request initialize timed out after 120000ms"));
      }, 120000);
      timer.unref?.();
      this._pending.set(1, {resolve, reject, timer});
    });

    transport.onmessage = msg => this._handleMessage(msg);
    transport.onerror = err => {
      for (const [, p] of this._pending) { clearTimeout(p.timer); p.reject(err); }
      this._pending.clear();
    };
    transport.onclose = () => {
      const err = new Error("MCP transport closed");
      for (const [, p] of this._pending) { clearTimeout(p.timer); p.reject(err); }
      this._pending.clear();
    };

    await transport.start(this._clientInfo, 120000);
    const init = await initPromise;
    this._serverCapabilities = init?.capabilities;
    this._serverVersion = init?.serverInfo;
    this._instructions = init?.instructions;
    return init;
  }

  _handleMessage(msg) {
    if (!msg || typeof msg !== "object") return;
    if (Object.hasOwn(msg, "id") && this._pending.has(msg.id)) {
      const entry = this._pending.get(msg.id);
      this._pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.error) {
        const err = new Error(msg.error.message ?? `MCP error ${msg.error.code}`);
        err.code = msg.error.code;
        if (msg.error.data !== undefined) err.data = msg.error.data;
        entry.reject(err);
      } else {
        entry.resolve(msg.result);
      }
    }
  }

  _request(method, params, options = {}) {
    if (!this._transport) return Promise.reject(new Error("MCP client is not connected"));
    const id = this._nextId++;
    const timeoutMs = options?.timeout ?? 120000;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(id);
        reject(new Error(`MCP request ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      timer.unref?.();
      this._pending.set(id, {resolve, reject, timer});
      this._transport.send({jsonrpc: "2.0", id, method, params}).catch(err => {
        if (this._pending.has(id)) {
          this._pending.delete(id);
          clearTimeout(timer);
          reject(err);
        }
      });
    });
  }

  getInstructions() { return this._instructions; }
  getServerVersion() { return this._serverVersion; }
  getServerCapabilities() { return this._serverCapabilities; }

  async ping(options) { return this._request("ping", {}, options); }
  async request(req, _resultSchema, options) {
    if (typeof req === "string") return this._request(req, {}, options);
    return this._request(req?.method, req?.params ?? {}, options);
  }
  async listTools(params, options) { return this._request("tools/list", params ?? {}, options); }
  async callTool(params, _resultSchema, options) {
    return this._request("tools/call", {name: params?.name, arguments: params?.arguments ?? {}}, options);
  }

  async close() {
    const err = new Error("MCP client closed");
    for (const [, p] of this._pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this._pending.clear();
    const t = this._transport;
    this._transport = null;
    if (t) await t.close();
  }
}
