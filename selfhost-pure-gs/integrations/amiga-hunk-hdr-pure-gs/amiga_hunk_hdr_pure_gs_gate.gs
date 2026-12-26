// Autonomous deterministic Pure-GS zero-libc AmigaOS Hunk executable header validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..63]      : active HUNK_HEADER input bytes (big-endian)
//   s[1000]       : parser error code (0=OK)
//   s[1001]       : cumulative hunk_size_longs accumulator
//   s[2000..2063] : valid 32-byte HUNK_HEADER template (table_size=4, first=0, last=2)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, 44, passed, failed, 16, 14, 14, 0x48554E4B)
//
// Error codes:
//   0=OK, 1=trunc<20, 2=bad magic (!=0x000003F3), 3=non-empty lib list,
//   4=table_size==0 or hi!=0, 5=table_size>256, 6=bad first_hunk,
//   7=last_hunk<first_hunk, 8=bad last_hunk, 9=truncated hunk table,
//   10=hunk_size_longs==0, 11=unsupported ext flag (0xC0), 12=cumulative overflow

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn load_template(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 64, s) in
  let s2 = iterate(__l_copy_step, 64, s1) in
  let s3 = w(s2, 1000, 0) in
  w(s3, 1001, 0);

fn be16_lo(s:ints, off:int) -> int =
  r(s, off + 2) * 256 + r(s, off + 3);

fn be32_hi_nz(s:ints, off:int) -> int =
  (r(s, off) != 0 || r(s, off + 1) != 0) ? 1 : 0;

fn check_magic(s:ints) -> ints =
  let ok = (r(s, 0) == 0 && r(s, 1) == 0 && r(s, 2) == 3 && r(s, 3) == 243) ? 1 : 0 in
  __l_set_err(s, ok == 1 ? 0 : 2);

fn check_lib_list(s:ints) -> ints =
  let nz = (r(s, 4) != 0 || r(s, 5) != 0 || r(s, 6) != 0 || r(s, 7) != 0) ? 1 : 0 in
  __l_set_err(s, nz == 0 ? 0 : 3);

fn check_table_size(s:ints) -> ints =
  let hi = be32_hi_nz(s, 8) in
  let lo = be16_lo(s, 8) in
  let code = hi != 0 ? 4 : lo == 0 ? 4 : lo > 256 ? 5 : 0 in
  __l_set_err(s, code);

fn check_ranges(s:ints) -> ints =
  let tsize = be16_lo(s, 8) in
  let fhi = be32_hi_nz(s, 12) in
  let flo = be16_lo(s, 12) in
  let lhi = be32_hi_nz(s, 16) in
  let llo = be16_lo(s, 16) in
  let code = fhi != 0 ? 6 : flo >= tsize ? 6 : lhi != 0 ? 8 : llo < flo ? 7 : llo >= tsize ? 8 : 0 in
  __l_set_err(s, code);

fn __l_hunk_step(s:ints, idx:int) -> ints =
  let cur = r(s, 1000) in
  let off = 20 + idx * 4 in
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  let flags = b0 / 64 in
  let b0m = b0 & 63 in
  let sz = b0m * 16777216 + b1 * 65536 + b2 * 256 + b3 in
  let acc = r(s, 1001) in
  let lim = 1073741823 - acc in
  let err = flags == 3 ? 11 : sz == 0 ? 10 : sz > lim ? 12 : 0 in
  let next_acc = (cur == 0 && err == 0) ? (acc + sz) : acc in
  let s1 = __l_set_err(s, err) in
  w(s1, 1001, next_acc);

fn check_hunk_table(s:ints, buf_len:int) -> ints =
  let cur = r(s, 1000) in
  let flo = be16_lo(s, 12) in
  let llo = be16_lo(s, 16) in
  let count = llo - flo + 1 in
  let need = 20 + count * 4 in
  let s1 = __l_set_err(s, buf_len < need ? 9 : 0) in
  let iters = (cur == 0 && buf_len >= need && count > 0) ? count : 0 in
  iterate(__l_hunk_step, iters, s1);

fn verify_hunk_hdr(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 20 ? 1 : 0) in
  let s1 = w(s0, 1001, 0) in
  let s2 = check_magic(s1) in
  let s3 = check_lib_list(s2) in
  let s4 = check_table_size(s3) in
  let s5 = check_ranges(s4) in
  check_hunk_table(s5, buf_len);

fn set_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn init_template(s:ints) -> ints =
  let s0 = set_u32(s, 2000, 0, 0, 3, 243) in
  let s1 = set_u32(s0, 2004, 0, 0, 0, 0) in
  let s2 = set_u32(s1, 2008, 0, 0, 0, 4) in
  let s3 = set_u32(s2, 2012, 0, 0, 0, 0) in
  let s4 = set_u32(s3, 2016, 0, 0, 0, 2) in
  let s5 = set_u32(s4, 2020, 0, 0, 1, 0) in
  let s6 = set_u32(s5, 2024, 64, 0, 0, 64) in
  set_u32(s6, 2028, 128, 0, 0, 128);

fn record_result(s:ints, tid:int, expected:int) -> ints =
  let actual = r(s, 1000) in
  let pass = actual == expected ? 1 : 0 in
  let s1 = w(s, 7000 + tid, pass) in
  w(s1, 7100 + tid, actual);

fn run_case(s:ints, tid:int, buf_len:int, expected:int) -> ints =
  let s1 = verify_hunk_hdr(s, buf_len) in
  record_result(s1, tid, expected);

fn run_group_a(s:ints) -> ints =
  let s0 = run_case(load_template(s), 0, 32, 0) in
  let s1 = run_case(load_template(s0), 1, 0, 1) in
  let s2 = run_case(load_template(s1), 2, 19, 1) in
  let s3 = run_case(load_template(s2), 3, 3, 1) in
  let s4 = run_case(w(load_template(s3), 0, 1), 4, 32, 2) in
  let s5 = run_case(w(load_template(s4), 1, 1), 5, 32, 2) in
  let s6 = run_case(w(load_template(s5), 2, 4), 6, 32, 2) in
  let s7 = run_case(w(load_template(s6), 3, 242), 7, 32, 2) in
  let s8 = run_case(w(load_template(s7), 3, 233), 8, 32, 2) in
  let s9 = run_case(w(load_template(s8), 3, 244), 9, 32, 2) in
  let s10 = run_case(w(load_template(s9), 7, 1), 10, 32, 3) in
  let s11 = run_case(w(load_template(s10), 4, 128), 11, 32, 3) in
  let s12 = run_case(w(load_template(s11), 11, 0), 12, 32, 4) in
  let s13 = run_case(w(load_template(s12), 10, 1), 13, 32, 5) in
  let s14 = run_case(w(load_template(s13), 8, 128), 14, 32, 4) in
  let t15 = w(w(load_template(s14), 10, 1), 11, 0) in
  run_case(t15, 15, 32, 0);

fn run_group_b(s:ints) -> ints =
  let s16 = run_case(w(load_template(s), 15, 4), 16, 32, 6) in
  let s17 = run_case(w(load_template(s16), 15, 5), 17, 32, 6) in
  let s18 = run_case(w(load_template(s17), 12, 128), 18, 32, 6) in
  let s19 = run_case(w(load_template(s18), 15, 3), 19, 32, 7) in
  let s20 = run_case(w(load_template(s19), 19, 4), 20, 32, 8) in
  let s21 = run_case(w(load_template(s20), 19, 255), 21, 32, 8) in
  let s22 = run_case(w(load_template(s21), 16, 128), 22, 32, 8) in
  let s23 = run_case(load_template(s22), 23, 20, 9) in
  let s24 = run_case(load_template(s23), 24, 28, 9) in
  let s25 = run_case(load_template(s24), 25, 31, 9) in
  let s26 = run_case(w(load_template(s25), 15, 2), 26, 24, 0) in
  let s27 = run_case(w(load_template(s26), 19, 0), 27, 24, 0) in
  let t28 = w(w(load_template(s27), 15, 1), 19, 3) in
  let s28 = run_case(t28, 28, 32, 0) in
  let t29 = w(w(load_template(s28), 15, 1), 19, 3) in
  run_case(t29, 29, 31, 9);

fn run_group_c(s:ints) -> ints =
  let s30 = run_case(set_u32(load_template(s), 20, 0, 0, 0, 0), 30, 32, 10) in
  let s31 = run_case(set_u32(load_template(s30), 24, 64, 0, 0, 0), 31, 32, 10) in
  let s32 = run_case(set_u32(load_template(s31), 28, 128, 0, 0, 0), 32, 32, 10) in
  let s33 = run_case(w(load_template(s32), 20, 192), 33, 32, 11) in
  let s34 = run_case(w(load_template(s33), 24, 192), 34, 32, 11) in
  let s35 = run_case(w(load_template(s34), 28, 192), 35, 32, 11) in
  let t36 = set_u32(set_u32(load_template(s35), 20, 32, 0, 0, 0), 24, 32, 0, 0, 0) in
  let s36 = run_case(t36, 36, 32, 12) in
  let t37 = set_u32(set_u32(load_template(s36), 20, 63, 255, 255, 255), 24, 0, 0, 0, 1) in
  let s37 = run_case(t37, 37, 32, 12) in
  let s38 = run_case(set_u32(load_template(s37), 20, 64, 0, 0, 1), 38, 32, 0) in
  let s39 = run_case(set_u32(load_template(s38), 24, 128, 0, 0, 1), 39, 32, 0) in
  let s40 = run_case(set_u32(load_template(s39), 28, 63, 255, 0, 0), 40, 32, 0) in
  let t41 = set_u32(set_u32(set_u32(load_template(s40), 20, 31, 255, 255, 255), 24, 31, 255, 255, 255), 28, 0, 0, 0, 2) in
  let s41 = run_case(t41, 41, 32, 12) in
  let t42 = set_u32(set_u32(set_u32(load_template(s41), 20, 31, 255, 255, 255), 24, 31, 255, 255, 255), 28, 0, 0, 0, 1) in
  let s42 = run_case(t42, 42, 32, 0) in
  run_case(load_template(s42), 43, 64, 0);

fn __l_count_pass(s:ints, i:int) -> ints =
  let cur = r(s, 7938) in
  w(s, 7938, cur + r(s, 7000 + i));

fn main(s:ints) -> ints =
  let s0 = init_template(s) in
  let sa = run_group_a(s0) in
  let sb = run_group_b(sa) in
  let sc = run_group_c(sb) in
  let sp0 = w(sc, 7938, 0) in
  let sp1 = iterate(__l_count_pass, 44, sp0) in
  let passed = r(sp1, 7938) in
  let failed = 44 - passed in
  let overall = passed == 44 ? 1 : 0 in
  let r0 = w(sp1, 7936, overall) in
  let r1 = w(r0, 7937, 44) in
  let r2 = w(r1, 7938, passed) in
  let r3 = w(r2, 7939, failed) in
  let r4 = w(r3, 7940, 16) in
  let r5 = w(r4, 7941, 14) in
  let r6 = w(r5, 7942, 14) in
  w(r6, 7943, 1213550155);
