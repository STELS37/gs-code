import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const GEN_DIR = process.env.GS_SELFHOST_GEN_DIR || path.join(ROOT, 'selfhost-pure-gs', 'gen');
const BUILDER = path.join(GEN_DIR, 'native-source-inventory-builder-linux.elf');
const RESOLVER = path.join(GEN_DIR, 'native-source-inventory-resolver-linux.elf');

const DEP_FILES = [
  'src/selfhost/frontend.gs',
  'src/selfhost/parser-graph.gs',
  'src/selfhost/symbols.gs',
];

const EXTRA_HELPERS = [
  ['src/selfhost/x86-codegen.gs', 'xc_zero'],
  ['src/selfhost/x86-codegen.gs', 'xc_digit'],
  ['src/selfhost/x86-codegen.gs', 'xc_arity'],
  ['src/selfhost/x86-codegen.gs', 'xc_scalar_capacity'],
  ['src/selfhost/x86-control.gs', 'cc_arg_register'],
];

const TARGETS = [
  { file: 'src/selfhost/source-arithmetic.gs', expectedReg: 22 },
  { file: 'src/selfhost/source-context.gs', expectedReg: 8 },
];

const FN_RE = /^fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*->\s*([A-Za-z_][A-Za-z0-9_]*)/gm;

function extractFn(src, name) {
  const re = new RegExp(`^fn\\s+${name}\\([^;]+;`, 'm');
  const m = src.match(re);
  if (!m) throw new Error(`Missing helper function ${name}`);
  return m[0];
}

function parseFns(src) {
  const fns = [];
  let m;
  FN_RE.lastIndex = 0;
  while ((m = FN_RE.exec(src)) !== null) {
    const paramsStr = m[2].trim();
    const params = paramsStr ? paramsStr.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const regions = params.filter((p) => /:\s*ints\b/.test(p)).length;
    fns.push({ index: fns.length, name: m[1], ret: m[3], regions });
  }
  return fns;
}

function packBytesAsI32(buf) {
  const out = Buffer.alloc(4 * buf.length);
  for (let i = 0; i < buf.length; i++) out.writeInt32LE(buf[i], 4 * i);
  return out;
}

function frame(head, payload) {
  const h = Buffer.alloc(8 * head.length);
  for (let i = 0; i < head.length; i++) h.writeBigInt64LE(BigInt(head[i]), 8 * i);
  return Buffer.concat([h, payload]);
}

function runS1S2(srcBytes, packedBytes, idx, regions) {
  const rB = spawnSync(BUILDER, [], {
    input: frame([1048576, srcBytes.length, srcBytes.length, idx], packedBytes),
    env: { PATH: '' },
    timeout: 30000,
    maxBuffer: 128 * 1024 * 1024,
  });
  if (rB.status !== 0 || !rB.stdout || rB.stdout.length < 8) return { stage: 'S1_exec', st: -1, len: rB.status ?? -1 };
  const stB = rB.stdout.readInt32LE(0);
  const lenB = rB.stdout.readInt32LE(4);
  if (stB !== 1 || lenB <= 0 || lenB > 262144) return { stage: 'S1', st: stB, len: lenB };

  const inv = rB.stdout.subarray(2048 * 4, (2048 + lenB) * 4);
  const geo = [16, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 1; i < Math.min(regions, 8); i++) geo[i] = 16;

  const rR = spawnSync(RESOLVER, [], {
    input: frame([1048576, lenB, ...geo], inv),
    env: { PATH: '' },
    timeout: 30000,
    maxBuffer: 128 * 1024 * 1024,
  });
  if (rR.status !== 0 || !rR.stdout || rR.stdout.length < 8) return { stage: 'S2_exec', st: -1, len: rR.status ?? -1 };
  const stR = rR.stdout.readInt32LE(0);
  const lenR = rR.stdout.readInt32LE(4);
  if (stR !== 1 || lenR <= 0 || lenR > 760000) return { stage: 'S2', st: stR, len: lenR };
  return { stage: 'OK', lenB, lenR };
}

for (const bin of [BUILDER, RESOLVER]) {
  if (!fs.existsSync(bin)) throw new Error(`Missing compiler stage binary: ${bin}`);
}

const fileCache = new Map();
const readCached = (rel) => {
  if (!fileCache.has(rel)) fileCache.set(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  return fileCache.get(rel);
};

const depsSrc = [
  ...DEP_FILES.map(readCached),
  ...EXTRA_HELPERS.map(([rel, name]) => extractFn(readCached(rel), name)),
].join('\n') + '\n';

let allOk = true;
const summary = [];

for (const target of TARGETS) {
  const targetSrc = readCached(target.file);
  const targetFns = parseFns(targetSrc);
  const mergedSrc = depsSrc + targetSrc;
  const mergedFns = parseFns(mergedSrc);
  const nameToIdx = new Map(mergedFns.map((f) => [f.name, f.index]));
  const srcBytes = Buffer.from(mergedSrc, 'utf8');
  const packedBytes = packBytesAsI32(srcBytes);

  let s1All = 0;
  let s2All = 0;
  let s1Reg = 0;
  let s2Reg = 0;
  let totReg = 0;
  const regFails = [];

  for (const fn of targetFns) {
    const idx = nameToIdx.get(fn.name);
    const res = runS1S2(srcBytes, packedBytes, idx, fn.regions);
    const isReg = fn.regions >= 4;
    if (isReg) totReg++;
    if (res.stage === 'OK') {
      s1All++;
      s2All++;
      if (isReg) { s1Reg++; s2Reg++; }
    } else if (res.stage === 'S2') {
      s1All++;
      if (isReg) { s1Reg++; regFails.push({ name: fn.name, regions: fn.regions, ...res }); }
    } else if (isReg) {
      regFails.push({ name: fn.name, regions: fn.regions, ...res });
    }
  }

  const pass = totReg === target.expectedReg && s1Reg === totReg && s2Reg === totReg;
  if (!pass) allOk = false;
  summary.push({
    file: target.file,
    mergedBytes: srcBytes.length,
    totalFns: targetFns.length,
    s1All,
    s2All,
    totReg,
    s1Reg,
    s2Reg,
    pass,
    regFails,
  });
}

console.log(JSON.stringify({ ok: allOk, genDir: GEN_DIR, targets: summary }, null, 2));
if (!allOk) process.exit(1);
