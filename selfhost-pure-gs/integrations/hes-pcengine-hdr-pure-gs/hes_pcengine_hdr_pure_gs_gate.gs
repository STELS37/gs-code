// Pure-GS zero-libc strict PC Engine / TurboGrafx-16 (.hes) sound file header
// & initial DATA sub-chunk parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1212502833) ("HES1")
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn u8(s:ints, off:int) -> int = r(s, off) % 256;
fn le16(s:ints, off:int) -> int = u8(s, off) + u8(s, off + 1) * 256;

fn check_hesm_magic(s:ints) -> int =
  (u8(s, 0) == 72 && u8(s, 1) == 69 && u8(s, 2) == 83 && u8(s, 3) == 77) ? 1 : 0;

fn check_data_magic(s:ints) -> int =
  (u8(s, 16) == 68 && u8(s, 17) == 65 && u8(s, 18) == 84 && u8(s, 19) == 65) ? 1 : 0;

fn check_reserved_zero(s:ints) -> int =
  (u8(s, 28) == 0 && u8(s, 29) == 0 && u8(s, 30) == 0 && u8(s, 31) == 0) ? 1 : 0;

fn check_mpr(s:ints) -> int =
  (u8(s, 8) == 255 && u8(s, 9) == 248) ? 1 : 0;

fn data_size_cap_ok(s:ints) -> int =
  let b0 = u8(s, 20) in
  let b1 = u8(s, 21) in
  let b2 = u8(s, 22) in
  let b3 = u8(s, 23) in
  let nonzero = (b0 != 0) || (b1 != 0) || (b2 != 0) || (b3 != 0) in
  let cap_ok = (b3 == 0) && (b2 <= 16) in
  (nonzero && cap_ok) ? 1 : 0;

fn load_addr_ok(s:ints) -> int =
  let b2 = u8(s, 26) in
  let b3 = u8(s, 27) in
  (b3 == 0 && b2 < 32) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  u8(s, off) + u8(s, off + 1) * 256 + u8(s, off + 2) * 65536;

fn validate_hes(s:ints, buf_len:int) -> int =
  let ok_len = (buf_len >= 32) ? 1 : 0 in
  let ok_hesm = (ok_len == 1) ? check_hesm_magic(s) : 0 in
  let ok_ver = (ok_len == 1 && u8(s, 4) == 0) ? 1 : 0 in
  let ok_req = (ok_len == 1 && le16(s, 6) != 0) ? 1 : 0 in
  let ok_data = (ok_len == 1) ? check_data_magic(s) : 0 in
  let ok_dcap = (ok_len == 1) ? data_size_cap_ok(s) : 0 in
  let dsz = (ok_dcap == 1) ? le32_pos(s, 20) : 0 in
  let ok_dbnd = (ok_dcap == 1 && (32 + dsz <= buf_len)) ? 1 : 0 in
  let ok_laddr = (ok_len == 1) ? load_addr_ok(s) : 0 in
  let laddr = (ok_laddr == 1) ? le32_pos(s, 24) : 0 in
  let ok_lspan = (ok_laddr == 1 && ok_dcap == 1 && (laddr + dsz <= 2097152)) ? 1 : 0 in
  let ok_resv = (ok_len == 1) ? check_reserved_zero(s) : 0 in
  let ok_mpr = (ok_len == 1) ? check_mpr(s) : 0 in
  (ok_len == 0) ? 1
  : (ok_hesm == 0) ? 2
  : (ok_ver == 0) ? 3
  : (ok_req == 0) ? 4
  : (ok_data == 0) ? 5
  : (ok_dcap == 0) ? 6
  : (ok_dbnd == 0) ? 7
  : (ok_laddr == 0) ? 8
  : (ok_lspan == 0) ? 9
  : (ok_resv == 0) ? 10
  : (ok_mpr == 0) ? 11
  : 0;

fn w_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn w_le32_b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 % 256), off + 1, b1 % 256), off + 2, b2 % 256), off + 3, b3 % 256);

fn w_le32(s:ints, off:int, v:int) -> ints =
  w_le32_b(s, off, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn build_base(s:ints, ver:int, song:int, req:int, dsz:int, laddr:int) -> ints =
  let s0 = iterate(zero_step, 256, s) in
  let s1 = w_le32_b(s0, 0, 72, 69, 83, 77) in
  let s2 = w(w(s1, 4, ver), 5, song) in
  let s3 = w_le16(s2, 6, req) in
  let s4 = w_le32_b(s3, 8, 255, 248, 1, 2) in
  let s5 = w_le32_b(s4, 12, 3, 4, 5, 6) in
  let s6 = w_le32_b(s5, 16, 68, 65, 84, 65) in
  let s7 = w_le32(s6, 20, dsz) in
  w_le32(s7, 24, laddr);

fn save_case(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let got = validate_hes(s, buf_len) in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s, 7944 + idx, ok), 7988 + idx, got);

fn case_0(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 0), 0, 0, 33);
fn case_1(s:ints) -> ints = save_case(build_base(s, 0, 1, 16384, 16, 8192), 1, 0, 48);
fn case_2(s:ints) -> ints = save_case(build_base(s, 0, 255, 65535, 64, 65536), 2, 0, 96);
fn case_3(s:ints) -> ints = save_case(build_base(s, 0, 2, 12288, 128, 32768), 3, 0, 160);
fn case_4(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 16, 0), 4, 0, 200);
fn case_5(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 2097151), 5, 0, 33);
fn case_6(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 192, 2096896), 6, 0, 224);
fn case_7(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 224, 0), 7, 0, 256);
fn case_8(s:ints) -> ints = save_case(build_base(s, 0, 0, 1, 1, 0), 8, 0, 33);
fn case_9(s:ints) -> ints = save_case(w_le16(w_le32_b(build_base(s, 0, 0, 8192, 16, 0), 10, 0, 0, 0, 0), 14, 0), 9, 0, 48);
fn case_10(s:ints) -> ints = save_case(w_le16(w_le32_b(build_base(s, 0, 0, 8192, 16, 0), 10, 255, 255, 255, 255), 14, 65535), 10, 0, 48);
fn case_11(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 32, 1048576), 11, 0, 64);
fn case_12(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 1), 12, 0, 33);
fn case_13(s:ints) -> ints = save_case(build_base(s, 0, 128, 57344, 48, 4096), 13, 0, 80);

fn case_14(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 0), 14, 1, 0);
fn case_15(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 0), 15, 1, 15);
fn case_16(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 0), 16, 1, 31);
fn case_17(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 0, 71), 17, 2, 33);
fn case_18(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 1, 70), 18, 2, 33);
fn case_19(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 2, 84), 19, 2, 33);
fn case_20(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 3, 78), 20, 2, 33);
fn case_21(s:ints) -> ints = save_case(w_le32_b(build_base(s, 0, 0, 8192, 1, 0), 0, 0, 0, 0, 0), 21, 2, 33);
fn case_22(s:ints) -> ints = save_case(w_le32_b(build_base(s, 0, 0, 8192, 1, 0), 0, 77, 83, 69, 72), 22, 2, 33);
fn case_23(s:ints) -> ints = save_case(build_base(s, 1, 0, 8192, 1, 0), 23, 3, 33);
fn case_24(s:ints) -> ints = save_case(build_base(s, 255, 0, 8192, 1, 0), 24, 3, 33);
fn case_25(s:ints) -> ints = save_case(build_base(s, 0, 0, 0, 1, 0), 25, 4, 33);

fn case_26(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 16, 67), 26, 5, 33);
fn case_27(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 17, 66), 27, 5, 33);
fn case_28(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 18, 85), 28, 5, 33);
fn case_29(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 19, 66), 29, 5, 33);
fn case_30(s:ints) -> ints = save_case(w_le32_b(build_base(s, 0, 0, 8192, 1, 0), 16, 0, 0, 0, 0), 30, 5, 33);
fn case_31(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 0, 0), 31, 6, 33);
fn case_32(s:ints) -> ints = save_case(w_le32_b(build_base(s, 0, 0, 8192, 1, 0), 20, 16, 0, 0, 128), 32, 6, 64);
fn case_33(s:ints) -> ints = save_case(w_le32_b(build_base(s, 0, 0, 8192, 1, 0), 20, 0, 0, 17, 0), 33, 6, 64);
fn case_34(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 17, 0), 34, 7, 48);
fn case_35(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 0), 35, 7, 32);
fn case_36(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 225, 0), 36, 7, 256);
fn case_37(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 1, 2097152), 37, 8, 33);
fn case_38(s:ints) -> ints = save_case(w_le32_b(build_base(s, 0, 0, 8192, 1, 0), 24, 0, 0, 0, 128), 38, 8, 33);
fn case_39(s:ints) -> ints = save_case(build_base(s, 0, 0, 8192, 2, 2097151), 39, 9, 34);
fn case_40(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 28, 1), 40, 10, 33);
fn case_41(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 31, 255), 41, 10, 33);
fn case_42(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 8, 254), 42, 11, 33);
fn case_43(s:ints) -> ints = save_case(w(build_base(s, 0, 0, 8192, 1, 0), 9, 247), 43, 11, 33);

fn run_suite_a(s:ints) -> ints =
  case_21(case_20(case_19(case_18(case_17(case_16(case_15(case_14(case_13(case_12(case_11(case_10(case_9(case_8(case_7(case_6(case_5(case_4(case_3(case_2(case_1(case_0(s))))))))))))))))))))));

fn run_suite_b(s:ints) -> ints =
  case_43(case_42(case_41(case_40(case_39(case_38(case_37(case_36(case_35(case_34(case_33(case_32(case_31(case_30(case_29(case_28(case_27(case_26(case_25(case_24(case_23(case_22(s))))))))))))))))))))));

fn sum_pass_step(s:ints, i:int) -> ints =
  let prev = r(s, 7938) in
  let flag = r(s, 7944 + i) in
  w(s, 7938, prev + flag);

fn finalize_summary(s:ints) -> ints =
  let s1 = w(s, 7938, 0) in
  let s2 = iterate(sum_pass_step, 44, s1) in
  let passed = r(s2, 7938) in
  let failed = 44 - passed in
  let all_ok = (failed == 0) ? 1 : 0 in
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1212502833);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(s)));
