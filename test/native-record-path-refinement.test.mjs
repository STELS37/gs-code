import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const scalarFields=[{base:0,stride:4,offset:0,kind:"u32"}];
function instantiate(code,minimum=1){
  const memory=new WebAssembly.Memory({initial:minimum});
  return new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports;
}
function runTextScalarElf(image,s){
  const dir=mkdtempSync(join(tmpdir(),"gs-path-ref-"));
  try{
    const file=join(dir,"program");writeFileSync(file,image,{mode:0o700});
    const header=Buffer.alloc(8);header.writeBigUInt64LE(BigInt(s.length),0);
    const r=spawnSync(file,[],{input:Buffer.concat([header,Buffer.from(s,"utf16le")]),env:{PATH:""},timeout:10000});
    assert.equal(r.status,0,r.error?.message??String(r.signal));
    assert.equal(r.stdout.length,8);
    return r.stdout.readBigInt64LE(0);
  }finally{rmSync(dir,{recursive:true,force:true});}
}

test("path-sensitive interval refinement admits guarded i64 decimal parsing across Wasm and Linux ELF",()=>{
  const source=[
    "fn step(acc:int,i:int,s:text)->int=acc<0?-1:let c=text_at(s,i) in c<48||c>57?-1:let d=c-48 in acc>900719925474099?-1:acc==900719925474099&&d>1?-1:acc*10+d;",
    "fn parse_dec(s:text)->int=text_len(s)==0?-1:iterate(step,text_len(s),0,s);"
  ].join("\n");
  const program=compileNative(source);
  const compiled=compileNativeLinuxExecutable(program,"parse_dec",{isolate:true});
  assert.ok(compiled.image.length>0);
  const verification=verifyNativeLinuxExecutable(program,"parse_dec",compiled.image,compiled.manifest);
  assert.equal(verification.status,"reproduced");
  assert.equal(verification.imageHash,compiled.manifest.imageHash);assert.equal(verification.runtime.libc,false);
  if(linux){
    const cases=["","0","7","42","9007199254740990","9007199254740991","9007199254740992","9999999999999999","12a3","00000000000000000001"];
    for(const s of cases){
      const expected=runNativeProgram(program,"parse_dec",{s});
      const actual=runTextScalarElf(compiled.image,s);
      assert.equal(actual,expected,`parse_dec(${JSON.stringify(s)})`);
    }
  }
});

test("path-sensitive refinement handles and, or (De Morgan), not, ne endpoint narrowing, and soundness",()=>{
  const source=[
    "fn guarded_mul(a:int,b:int)->int=a>=0&&a<=1000000000&&b>=0&&b<=1000000000?a*b:-1;",
    "fn demorgan_sq(x:int)->int=x<0||x>1000000000?-1:x*x;",
    "fn negated_sq(x:int)->int=!(x<0)&&!(x>1000000000)?x*x:-1;",
    "fn narrow_guarded(a:int,b:int)->int=a>=0&&a<=65535&&b>=0&&b<=65535?(a+b)*(a+b):-1;",
    "fn ne_endpoint(x:int)->int=x>=0&&x<=1000000000&&x!=1000000000?x*x:-1;",
    "fn unreachable_guard(x:int)->int=x<0&&x>10?x+1:0;"
  ].join("\n");
  const program=compileNative(source);
  const code=compileNativeRecordBuffer(program,{fields:scalarFields});
  assert.ok(code.pathRefinements>0,"expected pathRefinements > 0");
  assert.ok(code.optimization.narrowArithmetic>0,"expected narrow 32-bit arithmetic inside guarded branch");
  const run=instantiate(code),cap=2;
  const pairs=[[-1n,5n],[0n,0n],[17n,23n],[1000000000n,1000000000n],[1000000001n,2n],[65535n,65535n],[65536n,1n]];
  for(const [a,b] of pairs){
    assert.equal(run.guarded_mul(cap,a,b),runNativeProgram(program,"guarded_mul",{a,b}));
    assert.equal(run.narrow_guarded(cap,a,b),runNativeProgram(program,"narrow_guarded",{a,b}));
  }
  for(const x of [-5n,-1n,0n,1n,42n,999999999n,1000000000n,1000000001n]){
    assert.equal(run.demorgan_sq(cap,x),runNativeProgram(program,"demorgan_sq",{x}));
    assert.equal(run.negated_sq(cap,x),runNativeProgram(program,"negated_sq",{x}));
    assert.equal(run.ne_endpoint(cap,x),runNativeProgram(program,"ne_endpoint",{x}));
    assert.equal(run.unreachable_guard(cap,x),runNativeProgram(program,"unreachable_guard",{x}));
  }
  // Soundness: unguarded multiplication still fails exact i64 proof.
  assert.throws(()=>compileNativeRecordBuffer(compileNative("fn bad(a:int,b:int)->int=a*b;"),{fields:scalarFields}),/exact i64 range/);
  // Soundness: reversed guard does not refine the wrong branch.
  assert.throws(()=>compileNativeRecordBuffer(compileNative("fn bad_branch(x:int)->int=x>=0&&x<=1000?-1:x*x;"),{fields:scalarFields}),/exact i64 range/);
});

test("path-sensitive constant comparison and dead branch folding prunes unreachable branches soundly", () => {
  const src = [
    "fn dead_overflow(s:ints, x:int) -> int =",
    "  (x >= 0 && x <= 100) ? ((x < 0) ? (x * x * x * x) : (x + 1)) : 0;",
    "fn dead_short_circuit(s:ints, x:int) -> bool =",
    "  (x >= 10) ? ((x < 5 && x * x * x * x > 0) || (x >= 10 && x <= 20)) : false;",
    "fn fold_eq(s:ints, x:int) -> int =",
    "  (x == 42) ? ((x == 42) ? 7 : (999999999999999999 * x)) : 0;"
  ].join("\n");
  const program = compileNative(src);
  const compiled = compileNativeRecordBuffer(program, {
    entries: ["dead_overflow", "dead_short_circuit", "fold_eq"],
    fields: [{ base: 0, stride: 4, offset: 0, kind: "u32" }],
    minimumRecords: 1,
    maxRecords: 1
  });
  assert.ok(compiled.pathRefinements > 0, `expected pathRefinements > 0, got ${compiled.pathRefinements}`);
  assert.ok(compiled.foldedComparisons >= 2, `expected foldedComparisons >= 2, got ${compiled.foldedComparisons}`);
  assert.ok(compiled.deadBranchesEliminated >= 3, `expected deadBranchesEliminated >= 3, got ${compiled.deadBranchesEliminated}`);
  const inst = new WebAssembly.Instance(new WebAssembly.Module(compiled.bytes), {
    env: { memory: new WebAssembly.Memory({ initial: 1 }) }
  });
  const ex = inst.exports;
  assert.equal(ex.dead_overflow(1, 50n), 51n);
  assert.equal(ex.dead_overflow(1, -5n), 0n);
  assert.equal(ex.dead_short_circuit(1, 15n), 1);
  assert.equal(ex.dead_short_circuit(1, 25n), 0);
  assert.equal(ex.fold_eq(1, 42n), 7n);
  assert.equal(ex.fold_eq(1, 41n), 0n);
  const s = [0n];
  assert.equal(runNativeProgram(program, "dead_overflow", { s, x: 50n }), 51n);
  assert.equal(runNativeProgram(program, "dead_overflow", { s, x: -5n }), 0n);
  assert.equal(runNativeProgram(program, "dead_short_circuit", { s, x: 15n }), true);
  assert.equal(runNativeProgram(program, "dead_short_circuit", { s, x: 25n }), false);
  assert.equal(runNativeProgram(program, "fold_eq", { s, x: 42n }), 7n);
  assert.equal(runNativeProgram(program, "fold_eq", { s, x: 41n }), 0n);
  const elf = compileNativeLinuxExecutable(program, "dead_overflow", {
    fields: [{ base: 0, stride: 4, offset: 0, kind: "u32" }],
    minimumRecords: 1,
    maxRecords: 1
  });
  assert.ok(elf.image.length > 0);
});

test("disjunctive interval join (or-true / and-false) proves safe bounds across disjuncts soundly", () => {
  const src = [
    "fn disj_parse_step(acc:int, d:int) -> int =",
    "  (acc >= 0 && d >= 0 && d <= 9 && (acc < 900719925474099 || (acc == 900719925474099 && d <= 1)))",
    "    ? (acc * 10 + d) : -1;",
    "fn and_false_join(x:int) -> int =",
    "  !(x >= 0 && x <= 1000000000) ? -1 : x * x;"
  ].join("\n");
  const program = compileNative(src);
  const code = compileNativeRecordBuffer(program, { fields: scalarFields });
  assert.ok(code.pathRefinements > 0);
  const run = instantiate(code), cap = 2;
  for (const [acc, d] of [[0n, 5n], [900719925474098n, 9n], [900719925474099n, 1n], [900719925474099n, 2n], [-1n, 0n]]) {
    assert.equal(run.disj_parse_step(cap, acc, d), runNativeProgram(program, "disj_parse_step", { acc, d }));
  }
  for (const x of [-1n, 0n, 42n, 1000000000n, 1000000001n]) {
    assert.equal(run.and_false_join(cap, x), runNativeProgram(program, "and_false_join", { x }));
  }
  // Soundness: if one disjunct leaves x unbounded, join must NOT narrow x.
  assert.throws(
    () => compileNativeRecordBuffer(compileNative("fn bad_disj(x:int, y:int)->int=(x>=0&&x<=1000||y==0)?x*x:-1;"), { fields: scalarFields }),
    /exact i64 range/,
  );
});

test("CSE shared.values rollback preserves soundness when a shared subexpression is first evaluated inside a folded comparison", () => {
  const src = [
    "fn helper(n:int, k:int) -> int = (n >= 1 && n <= 100 && k >= 1 && k <= 100) ? (n * k + 10) : -1;",
    "fn cse_fold_regression(s:ints, n:int, k:int, total:int, target:int) -> int =",
    "  (n >= 1 && n <= 100 && k >= 1 && k <= 100 && total >= 0 && total <= 1000000 && target >= 0 && target <= 1000000)",
    "    ? (let fee = helper(n, k),",
    "           chg = (fee >= 0 && fee <= 100000) ? (total - target - fee) : -1 in",
    "       (fee >= 0 && chg >= 500) ? 1 : 0)",
    "    : -1;"
  ].join("\n");
  const program = compileNative(src);
  const code = compileNativeRecordBuffer(program, { fields: scalarFields, entries: ["cse_fold_regression"] });
  assert.ok(code.foldedComparisons > 0, "expected foldedComparisons > 0");
  const run = instantiate(code), cap = 2;
  const s = [0n];
  // Crucial case: total - target = 2000 >= 500, but fee = 10*344 + 10 = 3450, so chg = -1450 < 500!
  // Without CSE rollback, `fee` would read uninitialized local 0 and wrongly return 1 instead of 0.
  for (const [n, k, total, target] of [
    [10n, 34n, 160000n, 158000n],
    [100n, 34n, 160000n, 158000n],
    [4n, 80n, 160000n, 158000n],
    [1n, 1n, 10000n, 9000n],
    [10n, 10n, 1000n, 500n],
  ]) {
    assert.equal(
      run.cse_fold_regression(cap, n, k, total, target),
      runNativeProgram(program, "cse_fold_regression", { s, n, k, total, target }),
      `mismatch for (${n}, ${k}, ${total}, ${target})`,
    );
  }
});

test("pure bool helper-call predicate unfolding refines caller intervals across nested helpers and ternary guards", () => {
  const src = [
    "fn in_unit(v:int) -> bool = v >= 0 && v <= 10000;",
    "fn valid_pair(a:int, b:int) -> bool = in_unit(a) ? in_unit(b) : false;",
    "fn safe_prod(s:ints, x:int, y:int) -> int = valid_pair(x, y) ? (x * y) : -1;"
  ].join("\n");
  const program = compileNative(src);
  const code = compileNativeRecordBuffer(program, { fields: scalarFields, entries: ["safe_prod"] });
  assert.ok(code.pathRefinements >= 2, `expected pathRefinements >= 2, got ${code.pathRefinements}`);
  const run = instantiate(code), cap = 2, s = [0n];
  for (const [x, y] of [
    [-1n, 5n], [5n, -1n], [0n, 0n], [10000n, 10000n], [10001n, 2n], [2n, 10001n],
    [-(1n << 50n), 1n << 50n], [123n, 456n]
  ]) {
    assert.equal(
      run.safe_prod(cap, x, y),
      runNativeProgram(program, "safe_prod", { s, x, y }),
      `mismatch for (${x}, ${y})`,
    );
  }
});

test("affine comparison refinement folds bounds from x + c and c - x guards", () => {
  const src = `
    fn affine_guard(buf: ints, off: int) -> int =
      off >= 0 && off + 4 <= 10
        ? (off <= 6 && 10 - off >= 4 ? ints_get(buf, off, 0) : -1)
        : (10 - off < 4 && off >= 0 ? (off >= 7 ? 1 : -2) : 0);
  `;
  const program = compileNative(src);
  const compiled = compileNativeRecordBuffer(program, {
    fields: [{ kind: "u8", base: 0, stride: 1, offset: 0 }],
    entries: ["affine_guard"],
  });
  assert.ok(compiled.pathRefinements > 0, "expected path refinements from affine guards");
  assert.ok(compiled.foldedComparisons >= 3, `expected >= 3 folded comparisons, got ${compiled.foldedComparisons}`);
  assert.ok(compiled.deadBranchesEliminated >= 3, `expected >= 3 dead branches eliminated, got ${compiled.deadBranchesEliminated}`);
  const memory = new WebAssembly.Memory({ initial: 1 });
  new Uint8Array(memory.buffer, 0, 8).set([10, 20, 30, 40, 50, 60, 70, 80]);
  const inst = new WebAssembly.Instance(new WebAssembly.Module(compiled.bytes), { env: { memory } });
  const fn = inst.exports.affine_guard;
  assert.equal(fn(8, 0n), 10n);
  assert.equal(fn(8, 6n), 70n);
  assert.equal(fn(8, 7n), 1n);
  assert.equal(fn(8, 12n), 1n);
  assert.equal(fn(8, -1n), 0n);
});

test("direct text-literal equality, prefix slice matching, and length-bucketed disjunction match oracle", () => {
  const src = `
    fn classify_code(code: text) -> int =
      code == "" ? 0
      : (code == "OK" || code == "NO" || code == "YES" || code == "VERY_LONG_STATUS_CODE_ALPHA" || code == "VERY_LONG_STATUS_CODE_BETA") ? 1
      : text_slice(code, 0, 4) == "ERR_" ? 2
      : text_slice(code, 0, 2) == "TOO_LONG" ? 99
      : ("abc" == "abc" && "abc" != "xyz" ? 3 : -1);
  `;
  const program = compileNative(src);
  const compiled = compileNativeRecordBuffer(program, {
    fields: [{ kind: "u16", base: 0, stride: 2, offset: 0 }],
    entries: ["classify_code"],
  });
  const memory = new WebAssembly.Memory({ initial: 1 });
  const view = new Uint16Array(memory.buffer);
  const inst = new WebAssembly.Instance(new WebAssembly.Module(compiled.bytes), { env: { memory } });
  const fn = inst.exports.classify_code;
  const run = (s) => {
    for (let i = 0; i < s.length; i += 1) view[i] = s.charCodeAt(i);
    return fn(s.length);
  };
  const cases = [
    "", "OK", "NO", "YES", "O", "OK!", "NOO", "YE",
    "VERY_LONG_STATUS_CODE_ALPHA",
    "VERY_LONG_STATUS_CODE_BETA",
    "VERY_LONG_STATUS_CODE_GAMMA",
    "VERY_LONG_STATUS_CODE_ALPH",
    "ERR_", "ERR_TIMEOUT", "ERR", "XERR_", "OTHER",
  ];
  for (const c of cases) {
    assert.equal(
      run(c),
      runNativeProgram(program, "classify_code", { code: c }),
      `mismatch for ${JSON.stringify(c)}`,
    );
  }
});

test("total hardware int_div and int_rem match oracle across interpreter, Wasm, and Linux x86_64 ELF", () => {
  const src = `
    fn div_rem_mix(buf: ints) -> int =
      ints_len(buf) < 2 ? 0
      : let a = ints_get(buf, 0, 0) in
        let b = ints_get(buf, 1, 0) in
        let q_guarded = int_div(a, b) in
        let r_guarded = int_rem(a, b) in
        let q_proven = b >= 1 ? int_div(a * 1000000, b * 100) : 0 in
        let r_proven = b >= 1 ? int_rem(a * 1000000, b * 100) : 0 in
        q_guarded + r_guarded + q_proven + r_proven;
  `;
  const program = compileNative(src);
  const compiled = compileNativeRecordBuffer(program, {
    fields: [{ kind: "s32", base: 0, stride: 4, offset: 0 }],
    entries: ["div_rem_mix"],
  });
  const memory = new WebAssembly.Memory({ initial: 1 });
  const i32 = new Int32Array(memory.buffer);
  const inst = new WebAssembly.Instance(new WebAssembly.Module(compiled.bytes), { env: { memory } });
  const fn = inst.exports.div_rem_mix;

  const elf = compileNativeLinuxExecutable(program, "div_rem_mix", { source: src, regionOptions: { kind: "s32" } });
  const verified = verifyNativeLinuxExecutable(program, "div_rem_mix", elf.image, { regionOptions: { kind: "s32" } });
  assert.ok(verified.imageHash);

  const dir = mkdtempSync(join(tmpdir(), "gs-int-div-"));
  const exe = join(dir, "div_rem_mix");
  writeFileSync(exe, elf.image, { mode: 0o700 });
  try {
    const pairs = [
      [100, 0], [0, 0], [-50, 0],
      [100, 7], [-100, 7], [100, -7], [-100, -7],
      [1000000, 333], [999999, 1], [-123456, 97], [0, 13],
    ];
    for (const [a, b] of pairs) {
      i32[0] = a; i32[1] = b;
      const expected = runNativeProgram(program, "div_rem_mix", { buf: [BigInt(a), BigInt(b)] });
      assert.equal(fn(2), expected, `Wasm mismatch for (${a}, ${b})`);
      const input = Buffer.alloc(16);
      input.writeBigInt64LE(2n, 0);
      input.writeInt32LE(a, 8);
      input.writeInt32LE(b, 12);
      const r = spawnSync(exe, [], { input, env: { PATH: "" } });
      assert.equal(r.status, 0, `ELF failed for (${a}, ${b}): status=${r.status}`);
      assert.equal(r.stdout.readBigInt64LE(0), expected, `ELF mismatch for (${a}, ${b})`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("branchless int_min/int_max/int_abs/int_clamp (cmovz) and pow2 int_div/int_rem strength reduction match oracle across interpreter, Wasm, and Linux x86_64 ELF", async () => {
  const source = `
fn mix_ops(buf:ints) -> int =
  let a = ints_get(buf, 0, 0) in
  let b = ints_get(buf, 1, 0) in
  let c = ints_get(buf, 2, 0) in
  let lo = int_min(a, b) in
  let hi = int_max(a, b) in
  let ab = int_abs(a) in
  let cl = int_clamp(c, lo, hi) in
  let wide = (a >= 0 && a <= 1000000 && b >= 0 && b <= 1000000)
    ? int_div(a * 100000 + b, 64) + int_rem(a * 100000 + b, 64) + int_div(a, 1) + int_rem(b, 1)
    : 0 in
  let p2 = (c >= 0 && c <= 1000000) ? int_div(c, 16) + int_rem(c, 16) : 0 in
  lo + hi * 2 + ab * 3 + cl * 5 + wide + p2;
`;
  const program = compileNative(source);
  const regionOptions = { kind: "s32" };
  const compiled = compileNativeRecordBuffer(program, {
    fields: [{ kind: "s32", base: 0, stride: 4, offset: 0 }],
    entries: ["mix_ops"],
  });
  const memory = new WebAssembly.Memory({ initial: 1 });
  const i32 = new Int32Array(memory.buffer);
  const inst = new WebAssembly.Instance(new WebAssembly.Module(compiled.bytes), { env: { memory } });
  const fn = inst.exports.mix_ops;

  const elf = compileNativeLinuxExecutable(program, "mix_ops", { source, regionOptions });
  verifyNativeLinuxExecutable(program, "mix_ops", elf.image, { regionOptions });
  const dir = mkdtempSync(join(tmpdir(), "gs-cmov-pow2-"));
  const exe = join(dir, "mix_ops");
  writeFileSync(exe, elf.image, { mode: 0o700 });
  try {
    const triples = [
      [0, 0, 0], [-100, 50, 20], [50, -100, -200], [50, -100, 200],
      [12345, 67890, 55555], [-999, -10, -500], [1000000, 999999, 1000000],
      [17, 17, 16], [0, 1024, 63], [-1, 1, 0],
    ];
    for (const [a, b, c] of triples) {
      i32[0] = a; i32[1] = b; i32[2] = c;
      const expected = runNativeProgram(program, "mix_ops", { buf: [BigInt(a), BigInt(b), BigInt(c)] });
      assert.equal(fn(3), expected, `Wasm mismatch for (${a}, ${b}, ${c})`);
      const input = Buffer.alloc(20);
      input.writeBigInt64LE(3n, 0);
      input.writeInt32LE(a, 8);
      input.writeInt32LE(b, 12);
      input.writeInt32LE(c, 16);
      const r = spawnSync(exe, [], { input, env: { PATH: "" } });
      assert.equal(r.status, 0, `ELF failed for (${a}, ${b}, ${c}): status=${r.status}`);
      assert.equal(r.stdout.readBigInt64LE(0), expected, `ELF mismatch for (${a}, ${b}, ${c})`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
