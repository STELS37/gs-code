// std/test.gs — std/kit Layer 2 testing: assert_eq, assert_str_eq, assert_rc,
// assert_sha256, bench_ns, PASS/FAIL + exit(0/1). Pure-GS zero-libc.
// Test state `st` (64 B): st+0=pass, st+4=fail, st+16..63=internal scratch.

/// Return 0 after resetting the pass/fail unsigned 32-bit counters at offsets 0 and 4 of the caller's writable 64-byte test state.
/// The remaining state bytes, including scratch, are not initialized by this helper.
effect(mmap) fn test_init(st:int) -> int =
  let _0 = k_put_u32_le(st, 0, 0) in
  k_put_u32_le(st, 4, 0 + (_0 & 0));

effect(clock_gettime,mmap)
/// [test] bench ns. Params: (ts). Returns: int (negative/non-zero signals contract error).
fn bench_ns(ts:int) -> int =
  let _r = k_fx_clock_mono(ts) in
  k_get_u64_le(ts, 0) * 1000000000 + k_get_u64_le(ts, 8);

effect(write,mmap)
/// [test] t emit. Params: (st, out, ok, name). Returns: int (negative/non-zero signals contract error).
fn t_emit(st:int, out:int, ok:int, name:int) -> int =
  let _0 = ksb(out, 0, ok == 1 ? 80 : 70) in
  let _1 = ksb(out, 1, 65) in
  let _2 = ksb(out, 2, ok == 1 ? 83 : 73) in
  let _3 = ksb(out, 3, ok == 1 ? 83 : 76) in
  let _4 = ksb(out, 4, 32) in
  let o1 = k_put_cstr(out, 5, name, 0, st + 16) in
  let _n = ksb(out, o1, 10) in
  k_print_buf(out, o1 + 1 + ((_0+_1+_2+_3+_4+_n) & 0), st + 16);

effect(write,mmap)
/// [test] t record. Params: (st, out, cond, name). Returns: int (negative/non-zero signals contract error).
fn t_record(st:int, out:int, cond:int, name:int) -> int =
  cond == 1 ?
    let _p = k_put_u32_le(st, 0, k_get_u32_le(st, 0) + 1) in
    let _e = t_emit(st + (_p & 0), out, 1, name) in
    1 + (_e & 0) :
    let _f = k_put_u32_le(st, 4, k_get_u32_le(st, 4) + 1) in
    let _e = t_emit(st + (_f & 0), out, 0, name) in
    (_e & 0);

/// Return 1 when the supplied integers got and exp are equal, otherwise 0; increment the corresponding unsigned 32-bit counter and emit a PASS/FAIL label line.
/// The result is the comparison outcome, not a write status. Caller supplies initialized 64-byte state,
/// a NUL-terminated label within the 4096-byte scan, and output space for the five-byte prefix, label, and LF.
/// Keep counters within their unsigned 32-bit range.
effect(write,mmap) fn assert_eq(st:int, out:int, got:int, exp:int, name:int) -> int =
  t_record(st, out, got == exp ? 1 : 0, name);

/// Return 1 for exact equality of the supplied actual and expected integer codes (including negative codes), otherwise 0.
/// Record and emit the comparison using the same state, label, and output-buffer contract as assert_eq; it does not report an I/O status.
effect(write,mmap) fn assert_rc(st:int, out:int, rc:int, exp_rc:int, name:int) -> int =
  t_record(st, out, rc == exp_rc ? 1 : 0, name);

/// For n > 0 compare exactly n readable bytes at each input, including NUL bytes; return 1 for equality, otherwise 0.
/// For n <= 0 the existing comparison checks no bytes and passes; this is not a length validator.
/// Record and emit the result using the same state, label, and output-buffer contract as assert_eq.
effect(write,mmap) fn assert_str_eq(st:int, out:int, a:int, b:int, n:int, name:int) -> int =
  let eq = k_memeq(a, 0, b, 0, n, st + 16) in
  t_record(st, out, eq, name);

effect(write,mmap)
/// [test] assert sha256. Params: (st, out, ctx, exp_hex, name). Returns: int (negative/non-zero signals contract error).
fn assert_sha256(st:int, out:int, ctx:int, exp_hex:int, name:int) -> int =
  let eq = sha256_eq_hex(ctx, exp_hex, st + 16) in
  t_record(st, out, eq, name);

// Emits the legacy "KIT_PASS p=<P> f=0\n" or "KIT_FAIL p=<P> f=<F>\n" and returns 0/1.
/// Emit the legacy summary with decimal unsigned 32-bit counters: KIT_PASS p=<P> f=0 or KIT_FAIL p=<P> f=<F>, followed by LF.
/// Return 0 when fail count is zero, otherwise 1. This does not exit the process, reset counters, or report a write status.
/// Caller provides initialized 64-byte state; a writable 35-byte output buffer suffices for two maximum unsigned 32-bit counters.
effect(write,mmap) fn test_finish(st:int, out:int) -> int =
  let p = k_get_u32_le(st, 0) in
  let f = k_get_u32_le(st, 4) in
  let _0 = ksb(out, 0, 75) in
  let _1 = ksb(out, 1, 73) in
  let _2 = ksb(out, 2, 84) in
  let _3 = ksb(out, 3, 95) in
  let _4 = ksb(out, 4, f == 0 ? 80 : 70) in
  let _5 = ksb(out, 5, 65) in
  let _6 = ksb(out, 6, f == 0 ? 83 : 73) in
  let _7 = ksb(out, 7, f == 0 ? 83 : 76) in
  let _8 = ksb(out, 8, 32) in
  let _9 = ksb(out, 9, 112) in
  let _a = ksb(out, 10, 61) in
  let o1 = k_put_i64(out, 11, p, st + 16) in
  let _b = ksb(out, o1, 32) in
  let _c = ksb(out, o1 + 1, 102) in
  let _d = ksb(out, o1 + 2, 61) in
  let o2 = k_put_i64(out, o1 + 3, f, st + 16) in
  let _n = ksb(out, o2, 10) in
  let _w = k_print_buf(out, o2 + 1 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_n) & 0), st + 16) in
  (f == 0 ? 0 : 1) + (_w & 0);
