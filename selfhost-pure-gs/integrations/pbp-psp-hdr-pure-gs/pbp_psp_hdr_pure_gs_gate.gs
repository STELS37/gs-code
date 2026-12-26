// Pure-GS zero-libc validator for PlayStation Portable (.pbp) 40-byte header
// and 8-section offset table (PARAM.SFO .. DATA.PSAR).
// Strict linear s:ints, flat iterate, no recursion, no bit-31 signed shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 67=err. Buffer base: 256 (offsets 0..39).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 40, s);

fn read_u32_le(s:ints, off:int) -> int =
  let b0 = rb(s, off) in
  let b1 = rb(s, off + 1) in
  let b2 = rb(s, off + 2) in
  let b3 = rb(s, off + 3) in
  b0 + (b1 * 256) + (b2 * 65536) + (b3 * 16777216);

fn set_u32_le(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let r1 = v / 256 in
  let b1 = r1 % 256 in
  let r2 = r1 / 256 in
  let b2 = r2 % 256 in
  let b3 = r2 / 256 in
  let s1 = wb(s, off, b0) in
  let s2 = wb(s1, off + 1, b1) in
  let s3 = wb(s2, off + 2, b2) in
  wb(s3, off + 3, b3);

fn set_magic_ver(s:ints) -> ints =
  let s1 = wb(s, 0, 0) in
  let s2 = wb(s1, 1, 80) in
  let s3 = wb(s2, 2, 66) in
  let s4 = wb(s3, 3, 80) in
  let s5 = wb(s4, 4, 0) in
  let s6 = wb(s5, 5, 0) in
  let s7 = wb(s6, 6, 1) in
  wb(s7, 7, 0);

fn set_offsets_a(s:ints) -> ints =
  let s1 = set_u32_le(s, 8, 40) in
  let s2 = set_u32_le(s1, 12, 168) in
  let s3 = set_u32_le(s2, 16, 424) in
  set_u32_le(s3, 20, 424);

fn set_offsets_b(s:ints) -> ints =
  let s1 = set_u32_le(s, 24, 680) in
  let s2 = set_u32_le(s1, 28, 936) in
  let s3 = set_u32_le(s2, 32, 936) in
  set_u32_le(s3, 36, 1448);

fn build_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_magic_ver(s1) in
  let s3 = set_offsets_a(s2) in
  let s4 = set_offsets_b(s3) in
  w(s4, 65, 2000);

fn build_min_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_magic_ver(s1) in
  let s3 = set_u32_le(s2, 8, 40) in
  let s4 = set_u32_le(s3, 12, 41) in
  let s5 = set_u32_le(s4, 16, 41) in
  let s6 = set_u32_le(s5, 20, 41) in
  let s7 = set_u32_le(s6, 24, 41) in
  let s8 = set_u32_le(s7, 28, 41) in
  let s9 = set_u32_le(s8, 32, 41) in
  let s10 = set_u32_le(s9, 36, 41) in
  w(s10, 65, 41);

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 67) in
  cur == 0 ? w(s, 67, code) : s;

fn chk_len(s:ints) -> ints =
  let bl = r(s, 65) in
  bl < 40 ? set_err(s, 1) : s;

fn chk_magic_byte(s:ints, off:int, exp:int) -> ints =
  let v = rb(s, off) in
  v != exp ? set_err(s, 2) : s;

fn chk_magic(s:ints) -> ints =
  let s1 = chk_magic_byte(s, 0, 0) in
  let s2 = chk_magic_byte(s1, 1, 80) in
  let s3 = chk_magic_byte(s2, 2, 66) in
  chk_magic_byte(s3, 3, 80);

fn chk_ver_byte(s:ints, off:int, exp:int) -> ints =
  let v = rb(s, off) in
  v != exp ? set_err(s, 3) : s;

fn chk_ver(s:ints) -> ints =
  let s1 = chk_ver_byte(s, 4, 0) in
  let s2 = chk_ver_byte(s1, 5, 0) in
  let s3 = chk_ver_byte(s2, 6, 1) in
  chk_ver_byte(s3, 7, 0);

fn chk_off_hi_step(s:ints, i:int) -> ints =
  let b3 = rb(s, 8 + i * 4 + 3) in
  b3 >= 128 ? set_err(s, 4) : s;

fn chk_off_hi(s:ints) -> ints =
  iterate(chk_off_hi_step, 8, s);

fn chk_off0(s:ints) -> ints =
  let o0 = read_u32_le(s, 8) in
  o0 < 40 ? set_err(s, 5) : s;

fn chk_mono_step(s:ints, i:int) -> ints =
  let prev = read_u32_le(s, 8 + i * 4) in
  let cur = read_u32_le(s, 12 + i * 4) in
  cur < prev ? set_err(s, 6) : s;

fn chk_mono(s:ints) -> ints =
  iterate(chk_mono_step, 7, s);

fn chk_sfo_nonempty(s:ints) -> ints =
  let o0 = read_u32_le(s, 8) in
  let o1 = read_u32_le(s, 12) in
  o1 == o0 ? set_err(s, 7) : s;

fn chk_oob(s:ints) -> ints =
  let o7 = read_u32_le(s, 36) in
  let bl = r(s, 65) in
  o7 > bl ? set_err(s, 8) : s;

fn validate_all(s:ints) -> ints =
  let s0 = w(s, 67, 0) in
  let s1 = chk_len(s0) in
  let s2 = chk_magic(s1) in
  let s3 = chk_ver(s2) in
  let s4 = chk_off_hi(s3) in
  let s5 = chk_off0(s4) in
  let s6 = chk_mono(s5) in
  let s7 = chk_sfo_nonempty(s6) in
  chk_oob(s7);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_valid(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_min_valid(s), 1, 0);
fn t02(s:ints) -> ints = rec_test(w(build_valid(s), 65, 1448), 2, 0);
fn t03(s:ints) -> ints = rec_test(w(build_valid(s), 65, 50000), 3, 0);
fn t04(s:ints) -> ints = rec_test(w(set_u32_le(build_valid(s), 36, 1000000), 65, 1000000), 4, 0);
fn t05(s:ints) -> ints = rec_test(w(set_u32_le(build_min_valid(s), 8, 64), 65, 64), 5, 6);
fn t06(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 8, 41), 6, 0);
fn t07(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 16, 168), 7, 0);
fn t08(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 20, 680), 8, 0);
fn t09(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 24, 936), 9, 0);
fn t10(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 28, 936), 10, 0);
fn t11(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 32, 1448), 11, 0);
fn t12(s:ints) -> ints = rec_test(w(set_u32_le(build_valid(s), 36, 1999), 65, 2000), 12, 0);
fn t13(s:ints) -> ints = rec_test(w(set_u32_le(build_valid(s), 36, 2000), 65, 2000), 13, 0);

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_valid(s), 65, 3), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_valid(s), 65, 4), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_valid(s), 65, 39), 17, 1);
fn t18(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 1), 18, 2);
fn t19(s:ints) -> ints = rec_test(wb(build_valid(s), 1, 81), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_valid(s), 2, 67), 20, 2);
fn t21(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 81), 21, 2);
fn t22(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 1), 22, 3);
fn t23(s:ints) -> ints = rec_test(wb(build_valid(s), 5, 1), 23, 3);
fn t24(s:ints) -> ints = rec_test(wb(build_valid(s), 6, 2), 24, 3);
fn t25(s:ints) -> ints = rec_test(wb(build_valid(s), 7, 1), 25, 3);
fn t26(s:ints) -> ints = rec_test(wb(build_valid(s), 6, 0), 26, 3);
fn t27(s:ints) -> ints = rec_test(wb(build_valid(s), 11, 128), 27, 4);
fn t28(s:ints) -> ints = rec_test(wb(build_valid(s), 23, 128), 28, 4);
fn t29(s:ints) -> ints = rec_test(wb(build_valid(s), 39, 255), 29, 4);
fn t30(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 8, 0), 30, 5);
fn t31(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 8, 39), 31, 5);
fn t32(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 12, 39), 32, 6);
fn t33(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 16, 167), 33, 6);
fn t34(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 20, 423), 34, 6);
fn t35(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 24, 423), 35, 6);
fn t36(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 28, 679), 36, 6);
fn t37(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 32, 935), 37, 6);
fn t38(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 36, 935), 38, 6);
fn t39(s:ints) -> ints = rec_test(set_u32_le(build_valid(s), 12, 40), 39, 7);
fn t40(s:ints) -> ints = rec_test(set_u32_le(build_min_valid(s), 12, 40), 40, 7);
fn t41(s:ints) -> ints = rec_test(set_u32_le(build_min_valid(s), 8, 41), 41, 7);
fn t42(s:ints) -> ints = rec_test(w(build_valid(s), 65, 1447), 42, 8);
fn t43(s:ints) -> ints = rec_test(w(build_valid(s), 65, 40), 43, 8);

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
