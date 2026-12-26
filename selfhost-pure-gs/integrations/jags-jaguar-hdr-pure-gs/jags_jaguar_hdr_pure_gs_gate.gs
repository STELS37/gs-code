// Pure-GS zero-libc validator for Atari Jaguar (.j64/.jag) ROM & ABS boot headers.
// Strict linear s:ints, flat iterate, no recursion, no bit-31 signed shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=mode (0=64B cart slice, 1=0x400 universal header), 67=err.
// Header slice base: 256 (offsets 0..63).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 64, s);

fn set_hdr_base(s:ints) -> ints =
  let s1 = wb(s, 0, 4) in
  let s2 = wb(s1, 4, 4) in
  let s3 = wb(s2, 8, 0) in
  let s4 = wb(s3, 9, 128) in
  let s5 = wb(s4, 10, 32) in
  let s6 = wb(s5, 11, 0) in
  let s7 = wb(s6, 12, 0) in
  let s8 = wb(s7, 13, 0) in
  let s9 = wb(s8, 14, 1) in
  wb(s9, 15, 2);

fn set_atari_magic(s:ints) -> ints =
  let s1 = wb(s, 32, 65) in
  let s2 = wb(s1, 33, 84) in
  let s3 = wb(s2, 34, 65) in
  let s4 = wb(s3, 35, 82) in
  wb(s4, 36, 73);

fn build_valid_cart(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_hdr_base(s1) in
  let s3 = w(s2, 65, 64) in
  w(s3, 66, 0);

fn build_valid_univ(s:ints) -> ints =
  let s1 = build_valid_cart(s) in
  let s2 = set_atari_magic(s1) in
  let s3 = w(s2, 65, 1088) in
  w(s3, 66, 1);

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 67) in
  cur == 0 ? w(s, 67, code) : s;

fn atari_byte(i:int) -> int =
  i == 0 ? 65 :
  i == 1 ? 84 :
  i == 2 ? 65 :
  i == 3 ? 82 : 73;

fn chk_mode(s:ints) -> ints =
  let m = r(s, 66) in
  (m == 0 || m == 1) ? s : set_err(s, 13);

fn chk_len(s:ints) -> ints =
  let bl = r(s, 65) in
  bl < 64 ? set_err(s, 1) : s;

fn chk_bus_width(s:ints) -> ints =
  let bw = rb(s, 0) in
  (bw == 0 || bw == 1 || bw == 2 || bw == 4) ? s : set_err(s, 2);

fn chk_res1_step(s:ints, i:int) -> ints =
  let v = rb(s, 1 + i) in
  v != 0 ? set_err(s, 3) : s;

fn chk_res1(s:ints) -> ints =
  iterate(chk_res1_step, 3, s);

fn chk_mem_cfg(s:ints) -> ints =
  let mc = rb(s, 4) in
  (mc < 0 || mc > 15) ? set_err(s, 4) : s;

fn chk_start_hi(s:ints) -> ints =
  let b0 = rb(s, 8) in
  b0 >= 128 ? set_err(s, 5) : s;

fn chk_start_align(s:ints) -> ints =
  let b3 = rb(s, 11) in
  (b3 % 4) != 0 ? set_err(s, 6) : s;

fn chk_start_range(s:ints) -> ints =
  let b0 = rb(s, 8) in
  let b1 = rb(s, 9) in
  let b2 = rb(s, 10) in
  let b3 = rb(s, 11) in
  let addr = (b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3 in
  let in_rom = (addr >= 8388608 && addr <= 14680063) ? 1 : 0 in
  let is_abs = (addr == 16384) ? 1 : 0 in
  (in_rom == 1 || is_abs == 1) ? s : set_err(s, 7);

fn chk_cart_id_hi(s:ints) -> ints =
  let c0 = rb(s, 12) in
  c0 >= 128 ? set_err(s, 8) : s;

fn chk_cart_id_nz(s:ints) -> ints =
  let c0 = rb(s, 12) in
  let c1 = rb(s, 13) in
  let c2 = rb(s, 14) in
  let c3 = rb(s, 15) in
  (c0 == 0 && c1 == 0 && c2 == 0 && c3 == 0) ? set_err(s, 9) : s;

fn chk_res2_step(s:ints, i:int) -> ints =
  let v = rb(s, 16 + i) in
  v != 0 ? set_err(s, 10) : s;

fn chk_res2(s:ints) -> ints =
  iterate(chk_res2_step, 8, s);

fn chk_univ_len(s:ints) -> ints =
  let m = r(s, 66) in
  let bl = r(s, 65) in
  (m == 1 && bl < 1088) ? set_err(s, 11) : s;

fn chk_atari_step(s:ints, i:int) -> ints =
  let m = r(s, 66) in
  let v = rb(s, 32 + i) in
  (m == 1 && v != atari_byte(i)) ? set_err(s, 12) : s;

fn chk_atari(s:ints) -> ints =
  iterate(chk_atari_step, 5, s);

fn validate_all(s:ints) -> ints =
  let s0 = w(s, 67, 0) in
  let s1 = chk_mode(s0) in
  let s2 = chk_len(s1) in
  let s3 = chk_bus_width(s2) in
  let s4 = chk_res1(s3) in
  let s5 = chk_mem_cfg(s4) in
  let s6 = chk_start_hi(s5) in
  let s7 = chk_start_align(s6) in
  let s8 = chk_start_range(s7) in
  let s9 = chk_cart_id_hi(s8) in
  let s10 = chk_cart_id_nz(s9) in
  let s11 = chk_res2(s10) in
  let s12 = chk_univ_len(s11) in
  chk_atari(s12);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..15)
fn t00(s:ints) -> ints = rec_test(build_valid_cart(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 0), 1, 0);
fn t02(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 1), 2, 0);
fn t03(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 2), 3, 0);
fn t04(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 4), 4, 0);
fn t05(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 4, 0), 5, 0);
fn t06(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 4, 15), 6, 0);
fn t07(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 8, 0), 9, 128), 10, 0), 11, 0), 7, 0);
fn t08(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 8, 0), 9, 223), 10, 255), 11, 252), 8, 0);
fn t09(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 8, 0), 9, 0), 10, 64), 11, 0), 9, 0);
fn t10(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 12, 127), 13, 255), 14, 255), 15, 255), 10, 0);
fn t11(s:ints) -> ints = rec_test(w(build_valid_cart(s), 65, 2097152), 11, 0);
fn t12(s:ints) -> ints = rec_test(build_valid_univ(s), 12, 0);
fn t13(s:ints) -> ints = rec_test(w(build_valid_univ(s), 65, 4194304), 13, 0);
fn t14(s:ints) -> ints = rec_test(wb(build_valid_univ(s), 0, 2), 14, 0);
fn t15(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_univ(s), 8, 0), 9, 0), 10, 64), 11, 0), 15, 0);

// Negative vectors (16..43)
fn t16(s:ints) -> ints = rec_test(w(build_valid_cart(s), 65, 0), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_valid_cart(s), 65, 32), 17, 1);
fn t18(s:ints) -> ints = rec_test(w(build_valid_cart(s), 65, 63), 18, 1);
fn t19(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 3), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 5), 20, 2);
fn t21(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 0, 255), 21, 2);
fn t22(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 1, 1), 22, 3);
fn t23(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 3, 255), 23, 3);
fn t24(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 4, 16), 24, 4);
fn t25(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 4, 255), 25, 4);
fn t26(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 8, 128), 26, 5);
fn t27(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 8, 255), 27, 5);
fn t28(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 11, 1), 28, 6);
fn t29(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 11, 2), 29, 6);
fn t30(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 8, 0), 9, 127), 10, 255), 11, 252), 30, 7);
fn t31(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 8, 0), 9, 224), 10, 0), 11, 0), 31, 7);
fn t32(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 8, 0), 9, 0), 10, 32), 11, 0), 32, 7);
fn t33(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 12, 128), 33, 8);
fn t34(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid_cart(s), 12, 0), 13, 0), 14, 0), 15, 0), 34, 9);
fn t35(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 16, 1), 35, 10);
fn t36(s:ints) -> ints = rec_test(wb(build_valid_cart(s), 23, 170), 36, 10);
fn t37(s:ints) -> ints = rec_test(w(build_valid_univ(s), 65, 64), 37, 11);
fn t38(s:ints) -> ints = rec_test(w(build_valid_univ(s), 65, 1087), 38, 11);
fn t39(s:ints) -> ints = rec_test(wb(build_valid_univ(s), 32, 66), 39, 12);
fn t40(s:ints) -> ints = rec_test(wb(build_valid_univ(s), 34, 88), 40, 12);
fn t41(s:ints) -> ints = rec_test(wb(build_valid_univ(s), 36, 74), 41, 12);
fn t42(s:ints) -> ints = rec_test(w(build_valid_cart(s), 66, 2), 42, 13);
fn t43(s:ints) -> ints = rec_test(w(build_valid_cart(s), 66, 99), 43, 13);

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
