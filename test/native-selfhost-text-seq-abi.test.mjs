import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repoRoot = resolve(import.meta.dirname, '..');
const compiler = join(repoRoot, 'scripts/gs-selfhost-compile.sh');

function compileAndRun(source, { regions = 0, scalars = 0, scalarResult = true, geo = null, ordinal = -1 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'gs-text-seq-'));
  try {
    const srcPath = join(dir, 't.gs');
    const outPath = join(dir, 't.elf');
    writeFileSync(srcPath, source);
    const args = [srcPath, outPath, '--ordinal', String(ordinal), '--regions', String(regions), '--scalars', String(scalars)];
    if (geo) args.push('--geo', geo);
    args.push(scalarResult ? '--scalar-result' : '--region-result');
    execFileSync(compiler, args, { stdio: 'pipe' });
    const elfBytes = readFileSync(outPath);
    const input = Buffer.alloc(scalars * 8);
    const out = execFileSync(outPath, [], { input, timeout: 5000 });
    return { elfBytes, out };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('rodata string pool is forwarded from S1->S2->S4->S5 into emitter.gs js_add ELF', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gs-rodata-pool-'));
  try {
    const outPath = join(dir, 'js_add.elf');
    execFileSync(compiler, [
      join(repoRoot, 'src/selfhost/emitter.gs'),
      outPath,
      '--ordinal', '0',
      '--regions', '2',
      '--scalars', '0',
      '--region-result',
    ], { stdio: 'pipe' });
    const elf = readFileSync(outPath);
    assert.ok(elf.includes(Buffer.from('(+)')), 'expected "(+)" string literal in emitted ELF .rodata');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('text_len returns literal byte length', () => {
  const { out } = compileAndRun('fn main() -> int = text_len("hello world");');
  assert.equal(out.length, 8);
  assert.equal(out.readBigInt64LE(0), 11n);
});

test('text_slice slices and clamps bounds accurately', () => {
  const mid = compileAndRun('fn main() -> int = text_len(text_slice("abcdef", 1, 4));');
  assert.equal(mid.out.readBigInt64LE(0), 3n);

  const clamped = compileAndRun('fn main() -> int = text_len(text_slice("abc", -5, 99));');
  assert.equal(clamped.out.readBigInt64LE(0), 3n);

  const empty = compileAndRun('fn main() -> int = text_len(text_slice("abcdef", 5, 2));');
  assert.equal(empty.out.readBigInt64LE(0), 0n);
});

test('text_concat compiles and traps safely without bump arena', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gs-text-concat-'));
  try {
    const srcPath = join(dir, 't.gs');
    const outPath = join(dir, 't.elf');
    writeFileSync(srcPath, 'fn main() -> int = text_len(text_concat("foo", "bars"));\n');
    execFileSync(compiler, [srcPath, outPath, '--regions', '0', '--scalars', '0', '--scalar-result'], { stdio: 'pipe' });
    let status = 0;
    try {
      execFileSync(outPath, [], { input: Buffer.alloc(0), timeout: 5000 });
    } catch (err) {
      status = err.status;
    }
    assert.equal(status, 3, 'expected safe bounds-check exit 3 when no bump region is provided');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('seq(text, ...) compiles and executes cleanly', () => {
  const { out } = compileAndRun('fn main() -> int = seq_len(seq(text, "a", "b", "c"));');
  assert.equal(out.length, 8);
  assert.ok(out.readBigInt64LE(0) >= 3n);
});
