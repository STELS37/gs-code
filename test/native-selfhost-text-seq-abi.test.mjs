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

test('chained text_concat (8 ops) succeeds inside default zero-libc arena', () => {
  const src = [
    'fn main() -> int = text_len(',
    '  text_concat("a", text_concat("bb", text_concat("ccc", text_concat("d",',
    '    text_concat("ee", text_concat("fff", text_concat("g", text_concat("hh", "ii"))))))))',
    ');',
  ].join('\n');
  const { out } = compileAndRun(src, { regions: 0, scalars: 0, scalarResult: true });
  assert.equal(out.length, 8);
  assert.equal(out.readBigInt64LE(0), 17n);
});

test('zero-libc text_concat scratch arena supports 121/512/2048/4088/65528/65529 B and 131064 B, trapping at 131065 B', () => {
  // Default --regions 0 maps 131072 B in el_map and passes esi=131072 from el_emit_mid (aligned with tf_gate_b).
  // After the 8 B bump cursor at [rdi], 131064 B are usable; 131065 B traps cleanly with rc=3.
  for (const total of [121, 512, 2048, 4088, 4089]) {
    const a = Math.floor(total / 2);
    const b = total - a;
    const res = compileAndRun(`fn main() -> int = text_len(text_concat("${'a'.repeat(a)}", "${'b'.repeat(b)}"));`, {
      regions: 0, scalars: 0, scalarResult: true,
    });
    assert.equal(res.out.readBigInt64LE(0), BigInt(total));
  }
  const make64kChain = (tailLen) => [
    'fn build_64k() -> text =',
    `  let c1 = "${'a'.repeat(1000)}" in`,
    '  let c2 = text_concat(c1, c1) in',
    '  let c4 = text_concat(c2, c2) in',
    '  let c8 = text_concat(c4, c4) in',
    '  let c16 = text_concat(c8, c8) in',
    `  text_concat(c16, "${'b'.repeat(tailLen)}");`,
    'fn main() -> int = text_len(build_64k());',
  ].join('\n');
  assert.equal(compileAndRun(make64kChain(19528), { regions: 0, scalars: 0, scalarResult: true }).out.readBigInt64LE(0), 35528n);
  assert.equal(compileAndRun(make64kChain(19529), { regions: 0, scalars: 0, scalarResult: true }).out.readBigInt64LE(0), 35529n);

  // Exact 128 KiB boundary: c2=4000, c4=8000 (12000), c8=16000 (28000), c16=32000 (60000).
  // Final concat allocates 32000 + tailLen -> 60000 + 32000 + 39064 = 131064 B (rc=0), 39065 -> 131065 B (rc=3).
  const make128kChain = (tailLen) => [
    'fn build_128k() -> text =',
    `  let c1 = "${'a'.repeat(2000)}" in`,
    '  let c2 = text_concat(c1, c1) in',
    '  let c4 = text_concat(c2, c2) in',
    '  let c8 = text_concat(c4, c4) in',
    '  let c16 = text_concat(c8, c8) in',
    `  text_concat(c16, "${'b'.repeat(tailLen)}");`,
    'fn main() -> int = text_len(build_128k());',
  ].join('\n');
  const okRes = compileAndRun(make128kChain(39064), { regions: 0, scalars: 0, scalarResult: true });
  assert.equal(okRes.out.readBigInt64LE(0), 71064n);
  assert.throws(
    () => compileAndRun(make128kChain(39065), { regions: 0, scalars: 0, scalarResult: true }),
    (err) => err && err.status === 3,
  );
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

test('text_concat allocates in zero-libc mmap scratch arena without input regions', () => {
  const { out } = compileAndRun('fn main() -> int = text_len(text_concat("foo", "bars"));', {
    regions: 0,
    scalars: 0,
    scalarResult: true,
  });
  assert.equal(out.length, 8);
  assert.equal(out.readBigInt64LE(0), 7n);
});

test('seq(text, ...) excludes type token from seq_len', () => {
  const { out } = compileAndRun('fn main() -> int = seq_len(seq(text, "a", "b", "c"));');
  assert.equal(out.length, 8);
  assert.equal(out.readBigInt64LE(0), 3n);
});

test('two-word (ptr, len) ABI preserves text length across user calls and returns', () => {
  const { out } = compileAndRun('fn id(s:text) -> text = s;\nfn main(c:int) -> int = text_len(id("abcde"));\n', {
    regions: 0,
    scalars: 1,
    scalarResult: true,
  });
  assert.equal(out.length, 8);
  assert.equal(out.readBigInt64LE(0), 5n);

  const wrapped = compileAndRun(
    'fn wrap(s:text) -> text = text_concat("[", text_concat(s, "]"));\nfn main() -> int = text_len(wrap("hello"));\n',
    { regions: 0, scalars: 0, scalarResult: true }
  );
  assert.equal(wrapped.out.length, 8);
  assert.equal(wrapped.out.readBigInt64LE(0), 7n);
});

test('4088/4089 B multi-chunk text_concat chain succeeds under 64 KiB arena', () => {
  const okChain = [
    'fn build_chain() -> text =',
    `  let s1 = text_concat("${'a'.repeat(200)}", "${'b'.repeat(200)}") in`,
    `  let s2 = text_concat(s1, "${'c'.repeat(400)}") in`,
    `  let s3 = text_concat(s2, "${'d'.repeat(200)}") in`,
    `  text_concat(s3, "${'e'.repeat(888)}");`,
    'fn main() -> int = text_len(build_chain());',
  ].join('\n');
  const okRes = compileAndRun(okChain, { regions: 0, scalars: 0, scalarResult: true });
  assert.equal(okRes.out.readBigInt64LE(0), 1888n);

  const over4kSrc = [
    'fn build_chain() -> text =',
    `  let s1 = text_concat("${'a'.repeat(200)}", "${'b'.repeat(200)}") in`,
    `  let s2 = text_concat(s1, "${'c'.repeat(400)}") in`,
    `  let s3 = text_concat(s2, "${'d'.repeat(200)}") in`,
    `  text_concat(s3, "${'e'.repeat(889)}");`,
    'fn main() -> int = text_len(build_chain());',
  ].join('\n');
  const over4kRes = compileAndRun(over4kSrc, { regions: 0, scalars: 0, scalarResult: true });
  assert.equal(over4kRes.out.readBigInt64LE(0), 1889n);
});

test('S1 string pool supports >32 KiB literals up to 131072 B and rejects 131073 B fail-closed', () => {
  // S1 stores raw string literals in s[917504..1048575] (131072 B) with cursor at s[917503].
  // Verify >32 KiB (40000 B) and exact 131072 B pass, while 131073 B fails closed in compiler.
  const mid = compileAndRun(`fn main() -> int = text_len("${'x'.repeat(40000)}");`);
  assert.equal(mid.out.readBigInt64LE(0), 40000n);

  const exact = compileAndRun(`fn main() -> int = text_len("${'a'.repeat(65536)}${'b'.repeat(0)}");`);
  assert.equal(exact.out.readBigInt64LE(0), 65536n);

  const fullPool = compileAndRun(
    `fn main() -> int = text_len("${'a'.repeat(65536)}") + text_len("${'b'.repeat(65536)}");`
  );
  assert.equal(fullPool.out.readBigInt64LE(0), 131072n);

  assert.throws(
    () => compileAndRun(
      `fn main() -> int = text_len("${'a'.repeat(65536)}") + text_len("${'b'.repeat(65537)}");`
    ),
    (err) => err && err.status !== 0,
  );
});

test('all 4 previously failing unicode.gs text functions compile cleanly', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gs-unicode-4-'));
  try {
    const cases = [
      ['36', 'unicode_key_hex_into', '1', '1'],
      ['37', 'unicode_key_hex', '0', '1'],
      ['38', 'unicode_identifier_key_step', '1', '2'],
      ['39', 'unicode_identifier_key', '1', '0'],
    ];
    for (const [ord, name, reg, sca] of cases) {
      const outPath = join(dir, `${name}.elf`);
      execFileSync(compiler, [
        join(repoRoot, 'src/selfhost/unicode.gs'),
        outPath,
        '--ordinal', ord,
        '--regions', reg,
        '--scalars', sca,
        '--geo', '262144,0,0',
        '--scalar-result',
      ], { stdio: 'pipe' });
      assert.ok(readFileSync(outPath).length > 0, `expected non-empty ELF for ${name}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
