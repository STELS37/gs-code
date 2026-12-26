// Pure-GS zero-libc strict Unreal Engine 1/2 Package (.umx/.u/.utx) header
// parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1431132209)
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn u8(s:ints, off:int) -> int = r(s, off) % 256;
fn le16(s:ints, off:int) -> int = u8(s, off) + u8(s, off + 1) * 256;

fn check_magic(s:ints) -> int =
  (u8(s, 0) == 193 && u8(s, 1) == 131 && u8(s, 2) == 42 && u8(s, 3) == 158) ? 1 : 0;

fn is_count_valid(s:ints, off:int, allow_zero:int) -> int =
  let b0 = u8(s, off) in
  let b1 = u8(s, off + 1) in
  let b2 = u8(s, off + 2) in
  let b3 = u8(s, off + 3) in
  let hi_ok = (b3 == 0) && ((b2 == 0) || (b2 == 1 && b1 == 0 && b0 == 0)) in
  let nonzero = (b0 != 0) || (b1 != 0) || (b2 != 0) || (b3 != 0) in
  let lo_ok = (allow_zero == 1) || nonzero in
  (hi_ok && lo_ok) ? 1 : 0;

fn is_off_valid(s:ints, off:int, buf_len:int) -> int =
  let b0 = u8(s, off) in
  let b1 = u8(s, off + 1) in
  let b2 = u8(s, off + 2) in
  let b3 = u8(s, off + 3) in
  let pos_ok = (b3 == 0) && (b2 == 0) in
  let v = b0 + b1 * 256 in
  (pos_ok && v >= 36 && v <= buf_len) ? 1 : 0;

fn is_gen_count_ok(s:ints, off:int) -> int =
  let b0 = u8(s, off) in
  let b1 = u8(s, off + 1) in
  let b2 = u8(s, off + 2) in
  let b3 = u8(s, off + 3) in
  (b3 == 0 && b2 == 0 && b1 == 0 && b0 <= 16) ? 1 : 0;

fn validate_gen(s:ints, ver:int, buf_len:int) -> int =
  let need = (ver >= 68) ? 1 : 0 in
  let ok_cnt = (need == 0) ? 1 : is_gen_count_ok(s, 52) in
  let gcnt = u8(s, 52) in
  let end_off = 56 + (gcnt * 8) in
  let ok_len = (need == 0) ? 1 : ((end_off <= buf_len) ? 1 : 0) in
  (ok_cnt == 0) ? 11 : ((ok_len == 0) ? 12 : 0);

fn validate_umx(s:ints, buf_len:int) -> int =
  let ok_len = (buf_len >= 64) ? 1 : 0 in
  let ok_mag = (ok_len == 1) ? check_magic(s) : 0 in
  let ver = (ok_len == 1) ? le16(s, 4) : 0 in
  let lic = (ok_len == 1) ? le16(s, 6) : 0 in
  let ok_ver = (ver >= 61 && ver <= 150) ? 1 : 0 in
  let ok_lic = (lic <= 1000) ? 1 : 0 in
  let ok_nc = (ok_len == 1) ? is_count_valid(s, 12, 0) : 0 in
  let ok_no = (ok_len == 1) ? is_off_valid(s, 16, buf_len) : 0 in
  let ok_ec = (ok_len == 1) ? is_count_valid(s, 20, 1) : 0 in
  let ok_eo = (ok_len == 1) ? is_off_valid(s, 24, buf_len) : 0 in
  let ok_ic = (ok_len == 1) ? is_count_valid(s, 28, 1) : 0 in
  let ok_io = (ok_len == 1) ? is_off_valid(s, 32, buf_len) : 0 in
  let gerr = (ok_len == 1) ? validate_gen(s, ver, buf_len) : 1 in
  (ok_len == 0) ? 1
  : (ok_mag == 0) ? 2
  : (ok_ver == 0) ? 3
  : (ok_lic == 0) ? 4
  : (ok_nc == 0) ? 5
  : (ok_no == 0) ? 6
  : (ok_ec == 0) ? 7
  : (ok_eo == 0) ? 8
  : (ok_ic == 0) ? 9
  : (ok_io == 0) ? 10
  : gerr;

fn w_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn w_le32_b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 % 256), off + 1, b1 % 256), off + 2, b2 % 256), off + 3, b3 % 256);

fn w_le32(s:ints, off:int, v:int) -> ints =
  w_le32_b(s, off, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn build_base(s:ints, ver:int, lic:int, flags:int, ncnt:int, noff:int, ecnt:int, eoff:int, icnt:int, ioff:int, gcnt:int) -> ints =
  let s0 = iterate(zero_step, 256, s) in
  let s1 = w_le32_b(s0, 0, 193, 131, 42, 158) in
  let s2 = w_le16(s1, 4, ver) in
  let s3 = w_le16(s2, 6, lic) in
  let s4 = w_le32(s3, 8, flags) in
  let s5 = w_le32(s4, 12, ncnt) in
  let s6 = w_le32(s5, 16, noff) in
  let s7 = w_le32(s6, 20, ecnt) in
  let s8 = w_le32(s7, 24, eoff) in
  let s9 = w_le32(s8, 28, icnt) in
  let s10 = w_le32(s9, 32, ioff) in
  w_le32(s10, 52, gcnt);

fn save_case(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let got = validate_umx(s, buf_len) in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s, 7944 + idx, ok), 7988 + idx, got);

fn case_0(s:ints) -> ints = save_case(build_base(s, 61, 0, 0, 1, 36, 0, 36, 0, 36, 0), 0, 0, 64);
fn case_1(s:ints) -> ints = save_case(build_base(s, 67, 10, 1, 10, 64, 2, 80, 3, 100, 0), 1, 0, 128);
fn case_2(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 56, 0, 56, 0, 56, 0), 2, 0, 64);
fn case_3(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 5, 64, 1, 64, 1, 64, 1), 3, 0, 64);
fn case_4(s:ints) -> ints = save_case(build_base(s, 69, 5, 0, 100, 72, 50, 90, 20, 110, 2), 4, 0, 128);
fn case_5(s:ints) -> ints = save_case(build_base(s, 100, 100, 0, 1024, 88, 256, 128, 64, 200, 4), 5, 0, 256);
fn case_6(s:ints) -> ints = save_case(build_base(s, 150, 1000, 0, 1, 64, 0, 64, 0, 64, 1), 6, 0, 128);
fn case_7(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 65536, 64, 0, 64, 0, 64, 0), 7, 0, 64);
fn case_8(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 65536, 64, 0, 64, 0), 8, 0, 64);
fn case_9(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 64, 65536, 64, 0), 9, 0, 64);
fn case_10(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 16), 10, 0, 184);
fn case_11(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 128, 0, 128, 0, 128, 1), 11, 0, 128);
fn case_12(s:ints) -> ints = save_case(build_base(s, 67, 0, 0, 1, 36, 0, 36, 0, 36, 0), 12, 0, 64);
fn case_13(s:ints) -> ints = save_case(w(w(build_base(s, 69, 42, 65539, 12, 64, 4, 120, 2, 160, 1), 36, 17), 51, 254), 13, 0, 200);

fn case_14(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 36, 0, 36, 0, 36, 0), 14, 1, 0);
fn case_15(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 36, 0, 36, 0, 36, 0), 15, 1, 35);
fn case_16(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 36, 0, 36, 0, 36, 0), 16, 1, 63);
fn case_17(s:ints) -> ints = save_case(w(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 0, 192), 17, 2, 64);
fn case_18(s:ints) -> ints = save_case(w(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 1, 132), 18, 2, 64);
fn case_19(s:ints) -> ints = save_case(w(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 2, 43), 19, 2, 64);
fn case_20(s:ints) -> ints = save_case(w(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 3, 159), 20, 2, 64);
fn case_21(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 0, 0, 0, 0, 0), 21, 2, 64);
fn case_22(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 0, 158, 42, 131, 193), 22, 2, 64);
fn case_23(s:ints) -> ints = save_case(build_base(s, 60, 0, 0, 1, 64, 0, 64, 0, 64, 0), 23, 3, 64);
fn case_24(s:ints) -> ints = save_case(build_base(s, 0, 0, 0, 1, 64, 0, 64, 0, 64, 0), 24, 3, 64);
fn case_25(s:ints) -> ints = save_case(build_base(s, 151, 0, 0, 1, 64, 0, 64, 0, 64, 0), 25, 3, 64);
fn case_26(s:ints) -> ints = save_case(build_base(s, 65535, 0, 0, 1, 64, 0, 64, 0, 64, 0), 26, 3, 64);
fn case_27(s:ints) -> ints = save_case(build_base(s, 68, 1001, 0, 1, 64, 0, 64, 0, 64, 0), 27, 4, 64);

fn case_28(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 0, 64, 0, 64, 0, 64, 0), 28, 5, 64);
fn case_29(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 65537, 64, 0, 64, 0, 64, 0), 29, 5, 64);
fn case_30(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 12, 1, 0, 0, 128), 30, 5, 64);
fn case_31(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 35, 0, 64, 0, 64, 0), 31, 6, 64);
fn case_32(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 65, 0, 64, 0, 64, 0), 32, 6, 64);
fn case_33(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 16, 64, 0, 0, 128), 33, 6, 64);
fn case_34(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 65537, 64, 0, 64, 0), 34, 7, 64);
fn case_35(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 35, 0, 64, 0), 35, 8, 64);
fn case_36(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 65, 0, 64, 0), 36, 8, 64);
fn case_37(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 24, 64, 0, 0, 128), 37, 8, 64);
fn case_38(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 64, 65537, 64, 0), 38, 9, 64);
fn case_39(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 35, 0), 39, 10, 64);
fn case_40(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 32, 64, 0, 0, 128), 40, 10, 64);
fn case_41(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 17), 41, 11, 256);
fn case_42(s:ints) -> ints = save_case(w_le32_b(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 0), 52, 1, 0, 0, 128), 42, 11, 256);
fn case_43(s:ints) -> ints = save_case(build_base(s, 68, 0, 0, 1, 64, 0, 64, 0, 64, 2), 43, 12, 71);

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
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1431132209);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(s)));
