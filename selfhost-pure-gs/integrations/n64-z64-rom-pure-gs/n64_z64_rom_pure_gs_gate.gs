// GS-CODE-PURE-GS-N64-Z64-ROM-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Nintendo 64 .z64 big-endian
// 64-byte ROM header security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..127     : 64-byte N64 ROM header buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 64)
//                2=ERR_MAGIC_V64 (byte-swapped 37 80 40 12)
//                3=ERR_MAGIC_N64 (little-endian 40 12 37 80)
//                4=ERR_MAGIC_BAD (other magic != 80 37 12 40)
//                5=ERR_BOOT_ADDR_ZERO (boot_addr == 0x00000000)
//                6=ERR_BOOT_ADDR_RANGE (outside KSEG0 0x80000000..0x807FFFFF and KSEG1 0xA0000000..0xA07FFFFF)
//                7=ERR_RES1_NZ (bytes 0x18..0x1F non-zero)
//                8=ERR_NAME_CTRL (internal name[0x20..0x33] outside printable ASCII 0x20..0x7E)
//                9=ERR_RES2_NZ (bytes 0x34..0x3A non-zero)
//                10=ERR_CART_ID (bytes 0x3B..0x3D outside printable ASCII 0x20..0x7E)
//                11=ERR_REGION (byte 0x3E not in {E,J,P,D,F,U,A})
//   7801       : tmp_res1_bad
//   7802       : tmp_name_bad
//   7803       : tmp_res2_bad
//   7804       : tmp_cart_bad
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_64(s:ints) -> ints = iterate(__l_clr_step, 64, s, 0);

fn is_printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn is_region_ok(b:int) -> int =
  (b == 69 || b == 74 || b == 80 || b == 68 || b == 70 || b == 85 || b == 65) ? 1 : 0;

fn __l_res1_step(s:ints, i:int, ctx:int) -> ints =
  r(s, 24 + i) != 0 ? w(s, 7801, 1) : s;

fn __l_name_step(s:ints, i:int, ctx:int) -> ints =
  is_printable(r(s, 32 + i)) == 0 ? w(s, 7802, 1) : s;

fn __l_res2_step(s:ints, i:int, ctx:int) -> ints =
  r(s, 52 + i) != 0 ? w(s, 7803, 1) : s;

fn __l_cart_step(s:ints, i:int, ctx:int) -> ints =
  is_printable(r(s, 59 + i)) == 0 ? w(s, 7804, 1) : s;

fn __l_check_ranges(s:ints) -> ints =
  let s1 = w(s, 7801, 0) in
  let s2 = iterate(__l_res1_step, 8, s1, 0) in
  let s3 = w(s2, 7802, 0) in
  let s4 = iterate(__l_name_step, 20, s3, 0) in
  let s5 = w(s4, 7803, 0) in
  let s6 = iterate(__l_res2_step, 7, s5, 0) in
  let s7 = w(s6, 7804, 0) in
  iterate(__l_cart_step, 3, s7, 0);

fn __l_parse_fields(s:ints) -> ints =
  let m0 = r(s, 0) in
  let m1 = r(s, 1) in
  let m2 = r(s, 2) in
  let m3 = r(s, 3) in
  let is_z64 = (m0 == 128 && m1 == 55 && m2 == 18 && m3 == 64) ? 1 : 0 in
  let is_v64 = (m0 == 55 && m1 == 128 && m2 == 64 && m3 == 18) ? 1 : 0 in
  let is_n64 = (m0 == 64 && m1 == 18 && m2 == 55 && m3 == 128) ? 1 : 0 in
  // Check boot_addr (0x08..0x0B) byte-by-byte without signed bit-31 shifts
  let a0 = r(s, 8) in
  let a1 = r(s, 9) in
  let a2 = r(s, 10) in
  let a3 = r(s, 11) in
  let addr_zero = (a0 == 0 && a1 == 0 && a2 == 0 && a3 == 0) ? 1 : 0 in
  let addr_kseg = ((a0 == 128 || a0 == 160) && a1 < 8) ? 1 : 0 in
  let s1 = __l_check_ranges(s) in
  let r1_bad = r(s1, 7801) in
  let n_bad = r(s1, 7802) in
  let r2_bad = r(s1, 7803) in
  let c_bad = r(s1, 7804) in
  let reg_ok = is_region_ok(r(s1, 62)) in
  let e = is_v64 != 0 ? 2 :
          (is_n64 != 0 ? 3 :
          (is_z64 == 0 ? 4 :
          (addr_zero != 0 ? 5 :
          (addr_kseg == 0 ? 6 :
          (r1_bad != 0 ? 7 :
          (n_bad != 0 ? 8 :
          (r2_bad != 0 ? 9 :
          (c_bad != 0 ? 10 :
          (reg_ok == 0 ? 11 : 0))))))))) in
  w(s1, 7800, e);

fn parse_n64(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 64 ? w(s0, 7800, 1) : __l_parse_fields(s0);

fn __l_fill_spaces(s:ints, i:int, ctx:int) -> ints =
  w(s, 32 + i, 32);

// Baseline valid 64-byte N64 .z64 ROM header
// magic=80 37 12 40, clock=0x0000000F, boot=0x80000400, release=0x00001444,
// name="SUPER TEST          ", cart="NSM", region='E', ver=0
fn build_valid_z64(s:ints) -> ints =
  let s0 = clr_64(s) in
  let s1 = w(s0, 0, 128) in
  let s2 = w(s1, 1, 55) in
  let s3 = w(s2, 2, 18) in
  let s4 = w(s3, 3, 64) in
  let s5 = w(s4, 7, 15) in
  let s6 = w(s5, 8, 128) in
  let s7 = w(s6, 10, 4) in
  let s8 = w(s7, 14, 20) in
  let s9 = w(s8, 15, 68) in
  let s10 = iterate(__l_fill_spaces, 20, s9, 0) in
  let s11 = w(s10, 32, 83) in  // S
  let s12 = w(s11, 33, 85) in  // U
  let s13 = w(s12, 34, 80) in  // P
  let s14 = w(s13, 35, 69) in  // E
  let s15 = w(s14, 36, 82) in  // R
  let s16 = w(s15, 59, 78) in  // N
  let s17 = w(s16, 60, 83) in  // S
  let s18 = w(s17, 61, 77) in  // M
  w(s18, 62, 69);              // E

fn set_magic(s:ints, m0:int, m1:int, m2:int, m3:int) -> ints =
  let s1 = w(s, 0, m0) in
  let s2 = w(s1, 1, m1) in
  let s3 = w(s2, 2, m2) in
  w(s3, 3, m3);

fn set_boot(s:ints, a0:int, a1:int, a2:int, a3:int) -> ints =
  let s1 = w(s, 8, a0) in
  let s2 = w(s1, 9, a1) in
  let s3 = w(s2, 10, a2) in
  w(s3, 11, a3);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + .v64/.n64/bad magic + boot_addr
fn t01(s:ints) -> ints = check_err(parse_n64(build_valid_z64(s), 64), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_n64(build_valid_z64(s), 8388608), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_n64(build_valid_z64(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_n64(build_valid_z64(s), 32), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_n64(build_valid_z64(s), 63), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_n64(set_magic(build_valid_z64(s), 55, 128, 64, 18), 64), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_n64(set_magic(build_valid_z64(s), 64, 18, 55, 128), 64), 7, 3);
fn t08(s:ints) -> ints = check_err(parse_n64(set_magic(build_valid_z64(s), 0, 0, 0, 0), 64), 8, 4);
fn t09(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 3, 65), 64), 9, 4);
fn t10(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 0, 0, 0, 0), 64), 10, 5);
fn t11(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 160, 0, 4, 0), 64), 11, 0); // KSEG1
fn t12(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 128, 7, 255, 252), 64), 12, 0);
fn t13(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 128, 8, 0, 0), 64), 13, 6);
fn t14(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 160, 8, 0, 0), 64), 14, 6);
fn t15(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 129, 0, 4, 0), 64), 15, 6);

// Group 2 (16..30): reserved1 + name + reserved2
fn t16(s:ints) -> ints = check_err(parse_n64(set_boot(build_valid_z64(s), 0, 0, 4, 0), 64), 16, 6);
fn t17(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 24, 1), 64), 17, 7);
fn t18(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 31, 255), 64), 18, 7);
fn t19(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 32, 0), 64), 19, 8);
fn t20(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 32, 31), 64), 20, 8);
fn t21(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 51, 127), 64), 21, 8);
fn t22(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 51, 200), 64), 22, 8);
fn t23(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 51, 126), 64), 23, 0);
fn t24(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 32, 32), 64), 24, 0);
fn t25(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 52, 1), 64), 25, 9);
fn t26(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 58, 1), 64), 26, 9);
fn t27(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 55, 255), 64), 27, 9);
fn t28(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 59, 0), 64), 28, 10);
fn t29(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 60, 10), 64), 29, 10);
fn t30(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 61, 127), 64), 30, 10);

// Group 3 (31..44): region codes + CRC/version tolerance + edge cases
fn t31(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 69), 64), 31, 0); // E
fn t32(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 74), 64), 32, 0); // J
fn t33(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 80), 64), 33, 0); // P
fn t34(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 68), 64), 34, 0); // D
fn t35(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 70), 64), 35, 0); // F
fn t36(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 85), 64), 36, 0); // U
fn t37(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 65), 64), 37, 0); // A
fn t38(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 0), 64), 38, 11);
fn t39(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 88), 64), 39, 11); // 'X'
fn t40(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 62, 101), 64), 40, 11); // 'e'
fn t41(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 16, 255), 64), 41, 0); // CRC byte
fn t42(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 23, 170), 64), 42, 0); // CRC byte
fn t43(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 63, 1), 64), 43, 0); // version
fn t44(s:ints) -> ints = check_err(parse_n64(w(build_valid_z64(s), 63, 255), 64), 44, 0); // version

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
  let a7 = w(a6, 7943, 1312175194) in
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
