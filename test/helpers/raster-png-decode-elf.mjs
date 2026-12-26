import {spawnSync} from "node:child_process";
import {mkdtempSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const ELF = fileURLToPath(new URL("../../selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.elf", import.meta.url));
const ORACLE_ELF = fileURLToPath(new URL("./zero-libc/gs_test_helpers_oracle_gs.elf", import.meta.url));
export const rasterPNGDecodeKernelHash = "418141817313101e";

function checkPngBudgetOracle(w, h, depth, maxMemKib) {
  const buf = Buffer.alloc(8 + 64 * 4);
  buf.writeBigInt64LE(64n, 0);
  buf.writeInt32LE(3, 8);
  buf.writeInt32LE(w | 0, 12);
  buf.writeInt32LE(h | 0, 16);
  buf.writeInt32LE(depth | 0, 20);
  buf.writeInt32LE(maxMemKib | 0, 24);
  const r = spawnSync(ORACLE_ELF, [], { input: buf, env: { PATH: "" }, maxBuffer: 4096 });
  if (r.error || r.status !== 0 || !r.stdout || r.stdout.length !== 256) {
    throw new NativePNGDecodeError("PNG budget oracle exec failed", 2);
  }
  return [r.stdout.readInt32LE(0), r.stdout.readInt32LE(4)];
}

export class NativePNGDecodeError extends Error {
  constructor(message, status = 2) {
    super(message);
    this.name = "NativePNGDecodeError";
    this.status = status;
  }
}

function asBytes(input) {
  if (!(input instanceof Uint8Array)) throw new TypeError("PNG input must be a Uint8Array");
  return input;
}

function withTempPng(bytes, fn) {
  const dir = mkdtempSync(join(tmpdir(), "gs-png-elf-"));
  const file = join(dir, "in.png");
  try {
    writeFileSync(file, bytes, {mode: 0o600});
    return fn(file);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}

function runElf(args) {
  const r = spawnSync(ELF, args, {env: {PATH: ""}, encoding: "utf8", timeout: 20000, maxBuffer: 64 * 1024 * 1024});
  if (r.error) throw new NativePNGDecodeError(`ELF exec failed: `, 2);
  if (r.status !== 0) throw new NativePNGDecodeError((r.stderr || r.stdout || `exit `).trim(), 2);
  return r.stdout.trim();
}

function parseInspect(out) {
  const kv = {};
  for (const part of out.split(/\s+/)) {
    const idx = part.indexOf("=");
    if (idx > 0) kv[part.slice(0, idx)] = part.slice(idx + 1);
  }
  return {
    width: Number(kv.width),
    height: Number(kv.height),
    bitDepth: Number(kv.bitDepth),
    colorType: Number(kv.colorType),
    interlaced: kv.interlaced === "true",
    compressedBytes: Number(kv.compressedBytes),
    bytesRead: Number(kv.bytesRead),
  };
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length >>> 1);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function inspectNativeRasterPNG(input) {
  return withTempPng(asBytes(input), (file) => parseInspect(runElf(["inspect", file])));
}

export function decodeNativeRasterPNG(input, options = {}) {
  const bytes = asBytes(input);
  const outputDepth = options.outputDepth ?? 8;
  if (outputDepth !== 8 && outputDepth !== 16) throw new RangeError("outputDepth must be 8 or 16");
  const maxMem = options.maximumMemoryBytes;
  if (maxMem !== undefined) {
    if (!Number.isFinite(maxMem) || !Number.isInteger(maxMem) || maxMem < 65536 || maxMem > 0x100000000) {
      throw new RangeError("maximumMemoryBytes out of range");
    }
  }
  return withTempPng(bytes, (file) => {
    const info = parseInspect(runElf(["inspect", file]));
    const maxMemKib = maxMem === undefined ? 4194304 : Math.floor(maxMem / 1024);
    const [bRc] = checkPngBudgetOracle(info.width, info.height, outputDepth, maxMemKib);
    if (bRc === 1) throw new RangeError("outputDepth must be 8 or 16");
    if (bRc === 3) throw new RangeError("maximumMemoryBytes out of range");
    if (bRc === 4) throw new RangeError("PNG exceeds maximumMemoryBytes");
    const hex = runElf(["decode", file, "--depth", String(outputDepth), "--hex"]);
    return {width: info.width, height: info.height, depth: outputDepth, channels: 4, rgba: hexToBytes(hex)};
  });
}
