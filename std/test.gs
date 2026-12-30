import "std/fs_io.gs"
import "std/hash_io.gs"
// std/test.gs — std/kit Layer 2 testing: assert_eq, assert_str_eq, assert_rc,
// assert_sha256, bench_ns, PASS/FAIL + exit(0/1). Pure-GS zero-libc.
// Test state `st` (64 B): st+0=pass, st+4=fail, st+16..63=internal scratch.

effect(mmap)
/// [test] test init. Params: (st). Returns: int (negative/non-zero signals contract error).
fn test_init(st:int) -> int =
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

effect(write,mmap)
/// [test] assert eq. Params: (st, out, got, exp, name). Returns: int (negative/non-zero signals contract error).
fn assert_eq(st:int, out:int, got:int, exp:int, name:int) -> int =
  t_record(st, out, got == exp ? 1 : 0, name);

effect(write,mmap)
/// [test] assert rc. Params: (st, out, rc, exp_rc, name). Returns: int (negative/non-zero signals contract error).
fn assert_rc(st:int, out:int, rc:int, exp_rc:int, name:int) -> int =
  t_record(st, out, rc == exp_rc ? 1 : 0, name);

effect(write,mmap)
/// [test] assert str eq. Params: (st, out, a, b, n, name). Returns: int (negative/non-zero signals contract error).
fn assert_str_eq(st:int, out:int, a:int, b:int, n:int, name:int) -> int =
  let eq = k_memeq(a, 0, b, 0, n, st + 16) in
  t_record(st, out, eq, name);

effect(write,mmap)
/// [test] assert sha256. Params: (st, out, ctx, exp_hex, name). Returns: int (negative/non-zero signals contract error).
fn assert_sha256(st:int, out:int, ctx:int, exp_hex:int, name:int) -> int =
  let eq = sha256_eq_hex(ctx, exp_hex, st + 16) in
  t_record(st, out, eq, name);

// Emits "KIT_PASS pass=<P> fail=0\n" or "KIT_FAIL pass=<P> fail=<F>\n" and returns 0/1.
effect(write,mmap)
/// [test] test finish. Params: (st, out). Returns: int (negative/non-zero signals contract error).
fn test_finish(st:int, out:int) -> int =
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
