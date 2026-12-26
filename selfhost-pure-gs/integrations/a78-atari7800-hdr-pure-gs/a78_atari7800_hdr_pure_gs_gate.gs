// GS-CODE-PURE-GS-A78-ATARI7800-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Atari 7800 .a78
// 128-byte cartridge header security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..127     : 128-byte .a78 header buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 128)
//                2=ERR_VERSION (version not in {1, 2, 3, 4})
//                3=ERR_SIG_MAGIC (bytes 0x01..0x10 != "ATARI7800       ")
//                4=ERR_TITLE_CTRL (title[0x11..0x30] has byte != 0 and outside 0x20..0x7E)
//                5=ERR_ROM_SIZE_OVF (BE32 rom_size bit-31 set)
//                6=ERR_ROM_SIZE_MIN (rom_size < 4096)
//                7=ERR_ROM_SIZE_MISMATCH (buf_len > 128 && rom_size != buf_len - 128)
//                8=ERR_CTRL1 (controller1 > 12)
//                9=ERR_CTRL2 (controller2 > 12)
//                10=ERR_TV_TYPE (tv_type not in {0, 1})
//                11=ERR_SAVE_DEV (save_device > 3)
//                12=ERR_FOOTER_MAGIC (bytes 0x64..0x7F != "ACTUAL CART DATA STARTS HERE")
//   7801       : tmp_sig_bad
//   7802       : tmp_title_bad
//   7803       : tmp_ftr_bad
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be32_u31(s:ints, o:int) -> int =
  let b0 = r(s, o) in
  b0 >= 128 ? -1 : (b0 * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3));

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_128(s:ints) -> ints = iterate(__l_clr_step, 128, s, 0);

// "ATARI7800       " (16 bytes)
fn sig_byte(i:int) -> int =
  i == 0 ? 65 : (i == 1 ? 84 : (i == 2 ? 65 : (i == 3 ? 82 : (i == 4 ? 73 :
  (i == 5 ? 55 : (i == 6 ? 56 : (i == 7 ? 48 : (i == 8 ? 48 : 32))))))));

// "ACTUAL CART DATA STARTS HERE" (28 bytes)
fn ftr_byte(i:int) -> int =
  i == 0 ? 65 : (i == 1 ? 67 : (i == 2 ? 84 : (i == 3 ? 85 : (i == 4 ? 65 : (i == 5 ? 76 :
  (i == 6 ? 32 : (i == 7 ? 67 : (i == 8 ? 65 : (i == 9 ? 82 : (i == 10 ? 84 : (i == 11 ? 32 :
  (i == 12 ? 68 : (i == 13 ? 65 : (i == 14 ? 84 : (i == 15 ? 65 : (i == 16 ? 32 :
  (i == 17 ? 83 : (i == 18 ? 84 : (i == 19 ? 65 : (i == 20 ? 82 : (i == 21 ? 84 :
  (i == 22 ? 83 : (i == 23 ? 32 : (i == 24 ? 72 : (i == 25 ? 69 : (i == 26 ? 82 : 69))))))))))))))))))))))))));

fn __l_sig_step(s:ints, i:int, ctx:int) -> ints =
  r(s, 1 + i) != sig_byte(i) ? w(s, 7801, 1) : s;

fn __l_title_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, 17 + i) in
  (b != 0 && (b < 32 || b > 126)) ? w(s, 7802, 1) : s;

fn __l_ftr_step(s:ints, i:int, ctx:int) -> ints =
  r(s, 100 + i) != ftr_byte(i) ? w(s, 7803, 1) : s;

fn __l_check_strs(s:ints) -> ints =
  let s1 = w(s, 7801, 0) in
  let s2 = iterate(__l_sig_step, 16, s1, 0) in
  let s3 = w(s2, 7802, 0) in
  let s4 = iterate(__l_title_step, 32, s3, 0) in
  let s5 = w(s4, 7803, 0) in
  iterate(__l_ftr_step, 28, s5, 0);

fn __l_parse_fields(s:ints, buf_len:int) -> ints =
  let ver = r(s, 0) in
  let rsz = be32_u31(s, 49) in
  let c1 = r(s, 55) in
  let c2 = r(s, 56) in
  let tv = r(s, 57) in
  let sv = r(s, 58) in
  let s1 = __l_check_strs(s) in
  let sig_bad = r(s1, 7801) in
  let ttl_bad = r(s1, 7802) in
  let ftr_bad = r(s1, 7803) in
  let sz_mis = (buf_len > 128 && rsz != buf_len - 128) ? 1 : 0 in
  let e = (ver < 1 || ver > 4) ? 2 :
          (sig_bad != 0 ? 3 :
          (ttl_bad != 0 ? 4 :
          (rsz < 0 ? 5 :
          (rsz < 4096 ? 6 :
          (sz_mis != 0 ? 7 :
          (c1 > 12 ? 8 :
          (c2 > 12 ? 9 :
          ((tv != 0 && tv != 1) ? 10 :
          (sv > 3 ? 11 :
          (ftr_bad != 0 ? 12 : 0)))))))))) in
  w(s1, 7800, e);

fn parse_a78(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 128 ? w(s0, 7800, 1) : __l_parse_fields(s0, buf_len);

fn wr_be32_val(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, (v / 16777216) % 128) in
  let s2 = w(s1, off + 1, (v / 65536) % 256) in
  let s3 = w(s2, off + 2, (v / 256) % 256) in
  w(s3, off + 3, v % 256);

fn wr_be32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn __l_wr_sig(s:ints, i:int, ctx:int) -> ints = w(s, 1 + i, sig_byte(i));
fn __l_wr_ftr(s:ints, i:int, ctx:int) -> ints = w(s, 100 + i, ftr_byte(i));

// Baseline valid 128-byte .a78 header
// ver=3, sig="ATARI7800       ", title="GS TEST", rom_size=32768,
// c1=1, c2=1, tv=0 (NTSC), save=0, footer="ACTUAL CART DATA STARTS HERE"
fn build_valid_a78(s:ints) -> ints =
  let s0 = clr_128(s) in
  let s1 = w(s0, 0, 3) in
  let s2 = iterate(__l_wr_sig, 16, s1, 0) in
  let s3 = w(s2, 17, 71) in   // G
  let s4 = w(s3, 18, 83) in   // S
  let s5 = w(s4, 19, 32) in   // ' '
  let s6 = w(s5, 20, 84) in   // T
  let s7 = w(s6, 21, 69) in   // E
  let s8 = w(s7, 22, 83) in   // S
  let s9 = w(s8, 23, 84) in   // T
  let s10 = wr_be32_val(s9, 49, 32768) in
  let s11 = w(s10, 55, 1) in
  let s12 = w(s11, 56, 1) in
  let s13 = w(s12, 57, 0) in
  let s14 = w(s13, 58, 0) in
  iterate(__l_wr_ftr, 28, s14, 0);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + version + signature + title
fn t01(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 128), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 32896), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 64), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 127), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 0, 1), 128), 6, 0);
fn t07(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 0, 4), 128), 7, 0);
fn t08(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 0, 0), 128), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 0, 5), 128), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 1, 66), 128), 10, 3);
fn t11(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 9, 49), 128), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 16, 0), 128), 12, 3);
fn t13(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 17, 7), 128), 13, 4);
fn t14(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 48, 127), 128), 14, 4);
fn t15(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 48, 200), 128), 15, 4);

// Group 2 (16..30): rom_size + controllers + TV type + save device
fn t16(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 48, 126), 128), 16, 0);
fn t17(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 17, 0), 128), 17, 0);
fn t18(s:ints) -> ints = check_err(parse_a78(wr_be32_raw(build_valid_a78(s), 49, 128, 0, 128, 0), 128), 18, 5);
fn t19(s:ints) -> ints = check_err(parse_a78(wr_be32_val(build_valid_a78(s), 49, 0), 128), 19, 6);
fn t20(s:ints) -> ints = check_err(parse_a78(wr_be32_val(build_valid_a78(s), 49, 4095), 128), 20, 6);
fn t21(s:ints) -> ints = check_err(parse_a78(wr_be32_val(build_valid_a78(s), 49, 4096), 4224), 21, 0);
fn t22(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 32895), 22, 7);
fn t23(s:ints) -> ints = check_err(parse_a78(build_valid_a78(s), 32897), 23, 7);
fn t24(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 55, 0), 128), 24, 0);
fn t25(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 55, 12), 128), 25, 0);
fn t26(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 55, 13), 128), 26, 8);
fn t27(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 56, 12), 128), 27, 0);
fn t28(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 56, 13), 128), 28, 9);
fn t29(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 56, 255), 128), 29, 9);
fn t30(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 57, 1), 128), 30, 0);

// Group 3 (31..44): TV type + save device + footer magic + edge cases
fn t31(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 57, 2), 128), 31, 10);
fn t32(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 57, 255), 128), 32, 10);
fn t33(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 58, 0), 128), 33, 0);
fn t34(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 58, 3), 128), 34, 0);
fn t35(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 58, 4), 128), 35, 11);
fn t36(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 58, 255), 128), 36, 11);
fn t37(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 100, 66), 128), 37, 12);
fn t38(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 106, 65), 128), 38, 12);
fn t39(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 115, 66), 128), 39, 12);
fn t40(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 127, 70), 128), 40, 12);
fn t41(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 127, 0), 128), 41, 12);
fn t42(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 53, 255), 128), 42, 0); // cart_type hi
fn t43(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 54, 170), 128), 43, 0); // cart_type lo
fn t44(s:ints) -> ints = check_err(parse_a78(w(build_valid_a78(s), 0, 2), 128), 44, 0);   // version 2

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + ok) in
  (ok == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let gslot = 7936 + (ctx % 256) in
  let ok = r(s, 7943 + start + i) in
  ok == 0 ? w(s, gslot, 0) : s;

fn run_g1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in let s5 = t05(s4) in
  let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in
  let s11 = t11(s10) in let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in t15(s14);

fn run_g2(s:ints) -> ints =
  let s16 = t16(s) in let s17 = t17(s16) in let s18 = t18(s17) in let s19 = t19(s18) in let s20 = t20(s19) in
  let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in let s24 = t24(s23) in let s25 = t25(s24) in
  let s26 = t26(s25) in let s27 = t27(s26) in let s28 = t28(s27) in let s29 = t29(s28) in t30(s29);

fn run_g3(s:ints) -> ints =
  let s31 = t31(s) in let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in let s35 = t35(s34) in
  let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in let s40 = t40(s39) in
  let s41 = t41(s40) in let s42 = t42(s41) in let s43 = t43(s42) in t44(s43);

fn finalize(s:ints) -> ints =
  let a1 = w(s, 7937, 0) in
  let a2 = w(a1, 7938, 44) in
  let a3 = w(a2, 7939, 0) in
  let a4 = w(a3, 7940, 1) in
  let a5 = w(a4, 7941, 1) in
  let a6 = w(a5, 7942, 1) in
  let a7 = w(a6, 7943, 1094137928) in
  let b1 = iterate(__l_sum_passed, 44, a7, 0) in
  let b2 = iterate(__l_sum_g, 15, b1, 1 * 256 + 4) in
  let b3 = iterate(__l_sum_g, 15, b2, 16 * 256 + 5) in
  let b4 = iterate(__l_sum_g, 14, b3, 31 * 256 + 6) in
  let overall = (r(b4, 7937) == 44 && r(b4, 7940) == 1 && r(b4, 7941) == 1 && r(b4, 7942) == 1) ? 1 : 0 in
  w(b4, 7936, overall);

fn main(s:ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  finalize(s3);
