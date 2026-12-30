/// Pure-GS zero-libc compiler-lowered zero-cost context structs canonical tool (Task 298960).
/// Packs >6-field context bundles into a contiguous 8-byte-aligned arena-backed struct
/// passed as a single pointer/offset argument, enforcing strict ABI arity <= 6.
/// Direct-offset lowering emits buf_u64(b, ctx_off + <const>) loads for zero-cost parity.
/// Header layout (16 B at arena + ctx_off):
///   +0 : magic (0x4753435458303031)
///   +8 : field_count (1..64)
/// Body layout (field_count * 8 B):
///   +16 + idx * 8 : field[idx] (u64)
/// Modes (argv[1] first char):
///   (none) or 't' : run positive + negative selftests, emit summary, exit 0 on PASS.
///   'p'           : benchmark base-shifted ctx_ptr path (buf_u64(ctx_ptr, <const>), 2 ABI args, 200000 iters).
///   'd'           : benchmark direct-offset lowered ctx-struct path (200000 iters).
///   'l'           : benchmark helper-call lowered ctx-struct path (200000 iters).
///   's'           : benchmark legacy manual scratch-slot path (200000 iters).
///   'n'           : run negative invalid-layout probe (expect RC=1).
/// Zero .rodata, zero libc, zero heap; all fn params <= 6, all iterate() nargs <= 6.

/// Return canonical context struct magic constant.
fn ctx_magic() -> int = 5139526455265144881;

/// Return maximum allowed context struct field count.
fn ctx_max_fields() -> int = 64;

/// Return header byte size (magic + field_count = 16 bytes).
fn ctx_hdr_bytes() -> int = 16;

/// Compute total arena byte footprint for nfields context slots.
fn ctx_byte_size(nfields: int) -> int =
  ctx_hdr_bytes() + (nfields * 8);

/// Validate lowering ABI contract: raw_fields >= 1, <= 64, lowered_args in 1..6.
fn ctx_check_lowering(raw_fields: int, lowered_args: int) -> int =
  raw_fields <= 0 ? 1 :
  raw_fields > ctx_max_fields() ? 2 :
  (lowered_args <= 0 || lowered_args > 6) ? 6 : 0;

/// Validate context struct header and alignment at arena offset ctx_off.
effect(mmap) fn ctx_validate(b: int, ctx_off: int) -> int =
  (ctx_off & 7) != 0 ? 5 :
  buf_u64(b, ctx_off) != ctx_magic() ? 3 :
  (let nf = buf_u64(b, ctx_off + 8) in
   nf <= 0 ? 1 :
   nf > ctx_max_fields() ? 2 : 0);

/// Initialize a zero-cost arena-backed context struct header at ctx_off.
effect(mmap) fn ctx_init(b: int, ctx_off: int, nfields: int) -> int =
  (ctx_off & 7) != 0 ? 5 :
  nfields <= 0 ? 1 :
  nfields > ctx_max_fields() ? 2 :
  (let _m = buf_set_u64(b, ctx_off, ctx_magic()) in
   let _n = buf_set_u64(b, ctx_off + 8, nfields) in 0);

/// Store u64 value into context struct field slot idx with bounds validation.
effect(mmap) fn ctx_set(b: int, ctx_off: int, idx: int, val: int) -> int =
  let err = ctx_validate(b, ctx_off) in
  err != 0 ? err :
  (let nf = buf_u64(b, ctx_off + 8) in
   (idx < 0 || idx >= nf) ? 4 :
   (let _w = buf_set_u64(b, ctx_off + ctx_hdr_bytes() + (idx * 8), val) in 0));

/// Load u64 value from context struct field slot idx (caller validates header).
effect(mmap) fn ctx_get_unchecked(b: int, ctx_off: int, idx: int) -> int =
  buf_u64(b, ctx_off + ctx_hdr_bytes() + (idx * 8));

/// Load u64 value from context struct field slot idx with full validation into dst_off.
effect(mmap) fn ctx_get_checked(b: int, ctx_off: int, idx: int, dst_off: int) -> int =
  let err = ctx_validate(b, ctx_off) in
  err != 0 ? err :
  (let nf = buf_u64(b, ctx_off + 8) in
   (idx < 0 || idx >= nf) ? 4 :
   (let _w = buf_set_u64(b, dst_off, ctx_get_unchecked(b, ctx_off, idx)) in 0));

/// Mix accumulator acc with field value v using constant-time shift-xor-add step.
fn mix_step(acc: int, v: int) -> int =
  let h = (acc ^ v) + 2654435761 in
  (h << 5) ^ (h >> 3);

/// Base-shifted ctx_ptr 10-field function: caller passes b + ctx_off (2 ABI args).
/// Every field load is buf_u64(ctx_ptr, <const>), matching manual scratch-slot codegen.
effect(mmap) fn eval_10field_ctxptr(ctx_ptr: int, salt: int) -> int =
  let a0 = mix_step(salt, buf_u64(ctx_ptr, 16)) in
  let a1 = mix_step(a0, buf_u64(ctx_ptr, 24)) in
  let a2 = mix_step(a1, buf_u64(ctx_ptr, 32)) in
  let a3 = mix_step(a2, buf_u64(ctx_ptr, 40)) in
  let a4 = mix_step(a3, buf_u64(ctx_ptr, 48)) in
  let a5 = mix_step(a4, buf_u64(ctx_ptr, 56)) in
  let a6 = mix_step(a5, buf_u64(ctx_ptr, 64)) in
  let a7 = mix_step(a6, buf_u64(ctx_ptr, 72)) in
  let a8 = mix_step(a7, buf_u64(ctx_ptr, 80)) in
  mix_step(a8, buf_u64(ctx_ptr, 88));

/// Benchmark iteration step for base-shifted ctx_ptr path (zero per-field offset add).
effect(mmap) fn bench_ctxptr_step(b: int, i: int) -> int =
  let prev = buf_u64(b, 64) in
  let v = eval_10field_ctxptr(b + 256, prev + i) in
  let _w = buf_set_u64(b, 64, v) in b;

/// Direct-offset lowered 10-field context function: inline ctx_off + <const> loads (3 ABI args).
effect(mmap) fn eval_10field_direct(b: int, ctx_off: int, salt: int) -> int =
  let a0 = mix_step(salt, buf_u64(b, ctx_off + 16)) in
  let a1 = mix_step(a0, buf_u64(b, ctx_off + 24)) in
  let a2 = mix_step(a1, buf_u64(b, ctx_off + 32)) in
  let a3 = mix_step(a2, buf_u64(b, ctx_off + 40)) in
  let a4 = mix_step(a3, buf_u64(b, ctx_off + 48)) in
  let a5 = mix_step(a4, buf_u64(b, ctx_off + 56)) in
  let a6 = mix_step(a5, buf_u64(b, ctx_off + 64)) in
  let a7 = mix_step(a6, buf_u64(b, ctx_off + 72)) in
  let a8 = mix_step(a7, buf_u64(b, ctx_off + 80)) in
  mix_step(a8, buf_u64(b, ctx_off + 88));

/// Helper-call lowered 10-field context function (baseline non-inlined comparison).
effect(mmap) fn eval_10field_lowered(b: int, ctx_off: int, salt: int) -> int =
  let a0 = mix_step(salt, ctx_get_unchecked(b, ctx_off, 0)) in
  let a1 = mix_step(a0, ctx_get_unchecked(b, ctx_off, 1)) in
  let a2 = mix_step(a1, ctx_get_unchecked(b, ctx_off, 2)) in
  let a3 = mix_step(a2, ctx_get_unchecked(b, ctx_off, 3)) in
  let a4 = mix_step(a3, ctx_get_unchecked(b, ctx_off, 4)) in
  let a5 = mix_step(a4, ctx_get_unchecked(b, ctx_off, 5)) in
  let a6 = mix_step(a5, ctx_get_unchecked(b, ctx_off, 6)) in
  let a7 = mix_step(a6, ctx_get_unchecked(b, ctx_off, 7)) in
  let a8 = mix_step(a7, ctx_get_unchecked(b, ctx_off, 8)) in
  mix_step(a8, ctx_get_unchecked(b, ctx_off, 9));

/// Legacy manual scratch-slot 10-field function using scattered arena offsets.
effect(mmap) fn eval_10field_scratch(b: int, salt: int) -> int =
  let a0 = mix_step(salt, buf_u64(b, 1024)) in
  let a1 = mix_step(a0, buf_u64(b, 1096)) in
  let a2 = mix_step(a1, buf_u64(b, 1216)) in
  let a3 = mix_step(a2, buf_u64(b, 1280)) in
  let a4 = mix_step(a3, buf_u64(b, 1400)) in
  let a5 = mix_step(a4, buf_u64(b, 1536)) in
  let a6 = mix_step(a5, buf_u64(b, 1600)) in
  let a7 = mix_step(a6, buf_u64(b, 1728)) in
  let a8 = mix_step(a7, buf_u64(b, 1856)) in
  mix_step(a8, buf_u64(b, 1984));

/// Populate both the packed ctx struct at off=256 and scattered scratch slots identically.
effect(mmap) fn populate_fixtures(b: int) -> int =
  let _i = ctx_init(b, 256, 10) in
  let _c0 = ctx_set(b, 256, 0, 11) in
  let _c1 = ctx_set(b, 256, 1, 23) in
  let _c2 = ctx_set(b, 256, 2, 37) in
  let _c3 = ctx_set(b, 256, 3, 53) in
  let _c4 = ctx_set(b, 256, 4, 71) in
  let _c5 = ctx_set(b, 256, 5, 97) in
  let _c6 = ctx_set(b, 256, 6, 113) in
  let _c7 = ctx_set(b, 256, 7, 131) in
  let _c8 = ctx_set(b, 256, 8, 151) in
  let _c9 = ctx_set(b, 256, 9, 179) in
  let _s0 = buf_set_u64(b, 1024, 11) in
  let _s1 = buf_set_u64(b, 1096, 23) in
  let _s2 = buf_set_u64(b, 1216, 37) in
  let _s3 = buf_set_u64(b, 1280, 53) in
  let _s4 = buf_set_u64(b, 1400, 71) in
  let _s5 = buf_set_u64(b, 1536, 97) in
  let _s6 = buf_set_u64(b, 1600, 113) in
  let _s7 = buf_set_u64(b, 1728, 131) in
  let _s8 = buf_set_u64(b, 1856, 151) in
  let _s9 = buf_set_u64(b, 1984, 179) in
  b;

/// Benchmark iteration step for direct-offset lowered ctx-struct path.
effect(mmap) fn bench_direct_step(b: int, i: int) -> int =
  let prev = buf_u64(b, 64) in
  let v = eval_10field_direct(b, 256, prev + i) in
  let _w = buf_set_u64(b, 64, v) in b;

/// Benchmark iteration step for helper-call lowered ctx-struct path.
effect(mmap) fn bench_lowered_step(b: int, i: int) -> int =
  let prev = buf_u64(b, 64) in
  let v = eval_10field_lowered(b, 256, prev + i) in
  let _w = buf_set_u64(b, 64, v) in b;

/// Benchmark iteration step for legacy scattered scratch-slot path.
effect(mmap) fn bench_scratch_step(b: int, i: int) -> int =
  let prev = buf_u64(b, 64) in
  let v = eval_10field_scratch(b, prev + i) in
  let _w = buf_set_u64(b, 64, v) in b;

/// Run all 6 negative layout/bounds checks; return 0 iff all 6 fail closed with expected codes.
effect(mmap) fn run_neg_tests(b: int) -> int =
  let n1 = ctx_init(b, 2048, 0) in
  let n2 = ctx_init(b, 2048, 65) in
  let _bm = buf_set_u64(b, 2048, 12345) in
  let _bn = buf_set_u64(b, 2056, 10) in
  let n3 = ctx_validate(b, 2048) in
  let n4 = ctx_get_checked(b, 256, 10, 4096) in
  let n5 = ctx_validate(b, 259) in
  let n6 = ctx_check_lowering(10, 7) in
  (n1 == 1 && n2 == 2 && n3 == 3 && n4 == 4 && n5 == 5 && n6 == 6) ? 0 : 1;

/// Write single ASCII byte into output buffer at cursor slot 48 (base 8192).
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let p = buf_u64(b, 48) in
  let w = buf_u64(b, 8192 + p) in
  let _s = buf_set_u64(b, 8192 + p, (w & (0 - 256)) | (ch & 255)) in
  let _p = buf_set_u64(b, 48, p + 1) in b;

/// Emit "CTX=PASS\n" via single sys_write (zero .rodata).
effect(mmap, write) fn emit_pass(b: int) -> int =
  let _p = buf_set_u64(b, 48, 0) in
  let b1 = out_ch(out_ch(out_ch(out_ch(b, 67), 84), 88), 61) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(b1, 80), 65), 83), 83), 10) in
  let _wr = sys_write(1, b2 + 8192, buf_u64(b2, 48)) in 0;

/// Emit "CTX=FAIL\n" via single sys_write (zero .rodata).
effect(mmap, write) fn emit_fail(b: int) -> int =
  let _p = buf_set_u64(b, 48, 0) in
  let b1 = out_ch(out_ch(out_ch(out_ch(b, 67), 84), 88), 61) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(b1, 70), 65), 73), 76), 10) in
  let _wr = sys_write(2, b2 + 8192, buf_u64(b2, 48)) in 1;

/// Run full positive + negative selftest suite; return 0 on PASS, 1 on FAIL.
effect(mmap, write) fn run_selftest(b: int) -> int =
  let p_low = ctx_check_lowering(10, 3) in
  let p_sz = ctx_byte_size(10) in
  let r_ptr1 = eval_10field_ctxptr(b + 256, 42) in
  let r_dir1 = eval_10field_direct(b, 256, 42) in
  let r_low1 = eval_10field_lowered(b, 256, 42) in
  let r_scr1 = eval_10field_scratch(b, 42) in
  let r_ptr2 = eval_10field_ctxptr(b + 256, 99991) in
  let r_dir2 = eval_10field_direct(b, 256, 99991) in
  let r_low2 = eval_10field_lowered(b, 256, 99991) in
  let r_scr2 = eval_10field_scratch(b, 99991) in
  let r_neg = run_neg_tests(b) in
  (p_low == 0 && p_sz == 96 && r_ptr1 == r_dir1 && r_dir1 == r_low1 && r_low1 == r_scr1 && r_ptr2 == r_dir2 && r_dir2 == r_low2 && r_low2 == r_scr2 && r_neg == 0) ?
    emit_pass(b) : emit_fail(b);

/// Entrypoint dispatching selftest, direct/lowered/scratch benchmarks, or negative probe.
effect(mmap, write) fn main() -> int =
  let b0 = sys_mmap_rw(16384) in
  let b1 = populate_fixtures(b0) in
  let argc = cli_argc() in
  let mode = argc >= 2 ? cli_argv_byte(1, 0) : 116 in
  mode == 112 ?
    (let _z = buf_set_u64(b1, 64, 42) in
     let b2 = iterate(bench_ctxptr_step, 200000, b1) in
     buf_u64(b2, 64) == 0 ? 1 : 0) :
  mode == 100 ?
    (let _z = buf_set_u64(b1, 64, 42) in
     let b2 = iterate(bench_direct_step, 200000, b1) in
     buf_u64(b2, 64) == 0 ? 1 : 0) :
  mode == 108 ?
    (let _z = buf_set_u64(b1, 64, 42) in
     let b2 = iterate(bench_lowered_step, 200000, b1) in
     buf_u64(b2, 64) == 0 ? 1 : 0) :
  mode == 115 ?
    (let _z = buf_set_u64(b1, 64, 42) in
     let b2 = iterate(bench_scratch_step, 200000, b1) in
     buf_u64(b2, 64) == 0 ? 1 : 0) :
  mode == 110 ?
    (ctx_init(b1, 2048, 65) != 0 ? 1 : 0) :
  run_selftest(b1);
