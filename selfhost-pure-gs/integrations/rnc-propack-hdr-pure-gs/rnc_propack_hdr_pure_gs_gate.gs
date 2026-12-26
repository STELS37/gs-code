// Pure-GS zero-libc validator for Rob Northern Computing ProPack (RNC\x01/RNC\x02)
// 18-byte compressed archive header.
// Strict linear s:ints, flat iterate, no recursion, no bit-31 signed shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=strict_mode (0=fit <=, 1=exact ==), 67=err.
// Buffer base: 256 (offsets 0..17).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 18, s);

fn read_u32_be(s:ints, off:int) -> int =
  let b0 = rb(s, off) in
  let b1 = rb(s, off + 1) in
  let b2 = rb(s, off + 2) in
  let b3 = rb(s, off + 3) in
  (b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3;

fn set_u32_be(s:ints, off:int, v:int) -> ints =
  let b3 = v % 256 in
  let r1 = v / 256 in
  let b2 = r1 % 256 in
  let r2 = r1 / 256 in
  let b1 = r2 % 256 in
  let b0 = r2 / 256 in
  let s1 = wb(s, off, b0) in
  let s2 = wb(s1, off + 1, b1) in
  let s3 = wb(s2, off + 2, b2) in
  wb(s3, off + 3, b3);

fn set_magic_hdr(s:ints) -> ints =
  let s1 = wb(s, 0, 82) in
  let s2 = wb(s1, 1, 78) in
  let s3 = wb(s2, 2, 67) in
  wb(s3, 3, 1);

fn set_sizes_meta(s:ints) -> ints =
  let s1 = set_u32_be(s, 4, 4096) in
  let s2 = set_u32_be(s1, 8, 1024) in
  let s3 = wb(s2, 12, 18) in
  let s4 = wb(s3, 13, 52) in
  let s5 = wb(s4, 14, 86) in
  let s6 = wb(s5, 15, 120) in
  let s7 = wb(s6, 16, 2) in
  wb(s7, 17, 1);

fn build_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_magic_hdr(s1) in
  let s3 = set_sizes_meta(s2) in
  let s4 = w(s3, 65, 1042) in
  w(s4, 66, 0);

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 67) in
  cur == 0 ? w(s, 67, code) : s;

fn chk_mode(s:ints) -> ints =
  let m = r(s, 66) in
  (m == 0 || m == 1) ? s : set_err(s, 11);

fn chk_len(s:ints) -> ints =
  let bl = r(s, 65) in
  bl < 18 ? set_err(s, 1) : s;

fn chk_magic_byte(s:ints, off:int, exp:int) -> ints =
  let v = rb(s, off) in
  v != exp ? set_err(s, 2) : s;

fn chk_magic(s:ints) -> ints =
  let s1 = chk_magic_byte(s, 0, 82) in
  let s2 = chk_magic_byte(s1, 1, 78) in
  chk_magic_byte(s2, 2, 67);

fn chk_method(s:ints) -> ints =
  let mt = rb(s, 3) in
  (mt == 1 || mt == 2) ? s : set_err(s, 3);

fn chk_unpacked_hi(s:ints) -> ints =
  let b0 = rb(s, 4) in
  b0 >= 128 ? set_err(s, 4) : s;

fn chk_unpacked_nz(s:ints) -> ints =
  let u = read_u32_be(s, 4) in
  u == 0 ? set_err(s, 5) : s;

fn chk_unpacked_cap(s:ints) -> ints =
  let u = read_u32_be(s, 4) in
  u > 67108864 ? set_err(s, 6) : s;

fn chk_packed_hi(s:ints) -> ints =
  let b0 = rb(s, 8) in
  b0 >= 128 ? set_err(s, 7) : s;

fn chk_packed_nz(s:ints) -> ints =
  let p = read_u32_be(s, 8) in
  p == 0 ? set_err(s, 8) : s;

fn chk_chunks(s:ints) -> ints =
  let ch = rb(s, 17) in
  ch < 1 ? set_err(s, 9) : s;

fn chk_payload_fit(s:ints) -> ints =
  let p = read_u32_be(s, 8) in
  let bl = r(s, 65) in
  let sm = r(s, 66) in
  let need = 18 + p in
  let bad_fit = (need > bl) ? 1 : 0 in
  let bad_exact = (sm == 1 && need != bl) ? 1 : 0 in
  (bad_fit == 1 || bad_exact == 1) ? set_err(s, 10) : s;

fn validate_all(s:ints) -> ints =
  let s0 = w(s, 67, 0) in
  let s1 = chk_mode(s0) in
  let s2 = chk_len(s1) in
  let s3 = chk_magic(s2) in
  let s4 = chk_method(s3) in
  let s5 = chk_unpacked_hi(s4) in
  let s6 = chk_unpacked_nz(s5) in
  let s7 = chk_unpacked_cap(s6) in
  let s8 = chk_packed_hi(s7) in
  let s9 = chk_packed_nz(s8) in
  let s10 = chk_chunks(s9) in
  chk_payload_fit(s10);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_valid(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 2), 1, 0);
fn t02(s:ints) -> ints = rec_test(w(build_valid(s), 65, 2048), 2, 0);
fn t03(s:ints) -> ints = rec_test(w(build_valid(s), 66, 1), 3, 0);
fn t04(s:ints) -> ints = rec_test(w(set_u32_be(set_u32_be(build_valid(s), 4, 1), 8, 1), 65, 19), 4, 0);
fn t05(s:ints) -> ints = rec_test(set_u32_be(build_valid(s), 4, 67108864), 5, 0);
fn t06(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 0), 6, 0);
fn t07(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 255), 7, 0);
fn t08(s:ints) -> ints = rec_test(wb(build_valid(s), 17, 255), 8, 0);
fn t09(s:ints) -> ints = rec_test(wb(wb(build_valid(s), 12, 0), 13, 0), 9, 0);
fn t10(s:ints) -> ints = rec_test(wb(wb(build_valid(s), 14, 255), 15, 255), 10, 0);
fn t11(s:ints) -> ints = rec_test(w(wb(build_valid(s), 3, 2), 66, 1), 11, 0);
fn t12(s:ints) -> ints = rec_test(w(set_u32_be(build_valid(s), 8, 2000), 65, 2018), 12, 0);
fn t13(s:ints) -> ints = rec_test(w(set_u32_be(build_valid(s), 8, 16), 65, 100), 13, 0);

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_valid(s), 65, 3), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_valid(s), 65, 17), 16, 1);
fn t17(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 83), 17, 2);
fn t18(s:ints) -> ints = rec_test(wb(build_valid(s), 1, 79), 18, 2);
fn t19(s:ints) -> ints = rec_test(wb(build_valid(s), 2, 68), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 0), 20, 3);
fn t21(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 3), 21, 3);
fn t22(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 255), 22, 3);
fn t23(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 128), 23, 4);
fn t24(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 255), 24, 4);
fn t25(s:ints) -> ints = rec_test(set_u32_be(build_valid(s), 4, 0), 25, 5);
fn t26(s:ints) -> ints = rec_test(set_u32_be(build_valid(s), 4, 67108865), 26, 6);
fn t27(s:ints) -> ints = rec_test(set_u32_be(build_valid(s), 4, 134217728), 27, 6);
fn t28(s:ints) -> ints = rec_test(wb(build_valid(s), 8, 128), 28, 7);
fn t29(s:ints) -> ints = rec_test(wb(build_valid(s), 8, 255), 29, 7);
fn t30(s:ints) -> ints = rec_test(set_u32_be(build_valid(s), 8, 0), 30, 8);
fn t31(s:ints) -> ints = rec_test(wb(build_valid(s), 17, 0), 31, 9);
fn t32(s:ints) -> ints = rec_test(w(build_valid(s), 65, 1041), 32, 10);
fn t33(s:ints) -> ints = rec_test(w(build_valid(s), 65, 18), 33, 10);
fn t34(s:ints) -> ints = rec_test(w(w(build_valid(s), 65, 1043), 66, 1), 34, 10);
fn t35(s:ints) -> ints = rec_test(w(w(build_valid(s), 65, 1041), 66, 1), 35, 10);
fn t36(s:ints) -> ints = rec_test(w(set_u32_be(build_valid(s), 8, 2000), 65, 2017), 36, 10);
fn t37(s:ints) -> ints = rec_test(w(w(set_u32_be(build_valid(s), 8, 2000), 65, 2019), 66, 1), 37, 10);
fn t38(s:ints) -> ints = rec_test(w(build_valid(s), 66, 2), 38, 11);
fn t39(s:ints) -> ints = rec_test(w(build_valid(s), 66, 99), 39, 11);
fn t40(s:ints) -> ints = rec_test(wb(wb(build_valid(s), 0, 88), 3, 2), 40, 2);
fn t41(s:ints) -> ints = rec_test(w(wb(build_valid(s), 17, 0), 65, 1041), 41, 9);
fn t42(s:ints) -> ints = rec_test(wb(set_u32_be(build_valid(s), 4, 0), 3, 9), 42, 3);
fn t43(s:ints) -> ints = rec_test(w(set_u32_be(build_valid(s), 8, 0), 65, 17), 43, 1);

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
