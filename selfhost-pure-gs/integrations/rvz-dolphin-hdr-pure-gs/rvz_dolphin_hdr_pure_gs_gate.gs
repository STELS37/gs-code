// Pure-GS zero-libc strict Dolphin GameCube/Wii (.rvz/.wia) 72-byte
// wia_file_head_t header parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1381386801) ("RVZ1")
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn u8(s:ints, off:int) -> int = r(s, off) % 256;

fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn check_magic(s:ints) -> int =
  let b0 = u8(s, 0) in
  let b1 = u8(s, 1) in
  let b2 = u8(s, 2) in
  let b3 = u8(s, 3) in
  let is_wia = (b0 == 87 && b1 == 73 && b2 == 65 && b3 == 1) ? 1 : 0 in
  let is_rvz = (b0 == 82 && b1 == 86 && b2 == 90 && b3 == 1) ? 1 : 0 in
  (is_wia == 1 || is_rvz == 1) ? 1 : 0;

fn check_ver(s:ints, off:int) -> int =
  let b0 = u8(s, off) in
  let b1 = u8(s, off + 1) in
  let b2 = u8(s, off + 2) in
  let b3 = u8(s, off + 3) in
  let v1 = (b0 == 0 && b1 >= 1) ? 1 : 0 in
  let v2 = (b0 == 1 && b1 == 0 && b2 == 0 && b3 == 0) ? 1 : 0 in
  (v1 == 1 || v2 == 1) ? 1 : 0;

fn be32_ge(s:ints, off:int, minv:int) -> int =
  let b0 = u8(s, off) in
  let b1 = u8(s, off + 1) in
  let b2 = u8(s, off + 2) in
  let b3 = u8(s, off + 3) in
  let pos = (b0 < 128) ? 1 : 0 in
  let hi = (b0 > 0 || b1 > 0 || b2 > 0) ? 1 : 0 in
  (pos == 1 && (hi == 1 || b3 >= minv)) ? 1 : 0;

fn be64_hi_zero(s:ints, off:int) -> int =
  (u8(s, off) == 0 && u8(s, off + 1) == 0 && u8(s, off + 2) == 0 && u8(s, off + 3) == 0) ? 1 : 0;

fn validate_and_save(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let ok_len = (buf_len >= 72) ? 1 : 0 in
  let ok_mag = (ok_len == 1) ? check_magic(s) : 0 in
  let ok_ver = (ok_len == 1) ? check_ver(s, 4) : 0 in
  let ok_vc = (ok_len == 1) ? check_ver(s, 8) : 0 in
  let ok_disc = (ok_len == 1) ? be32_ge(s, 12, 136) : 0 in
  let ok_wia = (ok_len == 1) ? be32_ge(s, 16, 72) : 0 in
  let ok_iso = (ok_len == 1 && be64_hi_zero(s, 20) == 1 && be32_ge(s, 24, 1) == 1) ? 1 : 0 in
  let ok_wia64 = (ok_len == 1 && be64_hi_zero(s, 28) == 1 && be32_ge(s, 32, 72) == 1) ? 1 : 0 in
  let got =
    (ok_len == 0) ? 1
    : (ok_mag == 0) ? 2
    : (ok_ver == 0) ? 3
    : (ok_vc == 0) ? 4
    : (ok_disc == 0) ? 5
    : (ok_wia == 0) ? 6
    : (ok_iso == 0) ? 7
    : (ok_wia64 == 0) ? 8
    : 0 in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s, 7944 + idx, ok), 7988 + idx, got);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn build_base(s:ints, rvz:int, ver_b0:int, ver_b1:int, disc:int, wia:int, iso:int, wia64:int) -> ints =
  let s0 = iterate(zero_step, 128, s) in
  let s1 = (rvz == 0) ? w4(s0, 0, 87, 73, 65, 1) : w4(s0, 0, 82, 86, 90, 1) in
  let s2 = w4(s1, 4, ver_b0, ver_b1, 0, 0) in
  let s3 = w4(s2, 8, ver_b0, ver_b1, 0, 0) in
  let s4 = w4(s3, 12, (disc / 16777216) % 256, (disc / 65536) % 256, (disc / 256) % 256, disc % 256) in
  let s5 = w4(s4, 16, (wia / 16777216) % 256, (wia / 65536) % 256, (wia / 256) % 256, wia % 256) in
  let s6 = w4(s5, 24, (iso / 16777216) % 256, (iso / 65536) % 256, (iso / 256) % 256, iso % 256) in
  w4(s6, 32, (wia64 / 16777216) % 256, (wia64 / 65536) % 256, (wia64 / 256) % 256, wia64 % 256);

fn case_0(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 72), 0, 0, 72);
fn case_1(s:ints) -> ints = validate_and_save(build_base(s, 1, 1, 0, 136, 72, 1, 72), 1, 0, 72);
fn case_2(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 256, 128, 1024, 128), 2, 0, 72);
fn case_3(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1, 0, 4096, 2048, 65536, 2048), 8, 0, 1, 0, 0), 3, 0, 128);
fn case_4(s:ints) -> ints = validate_and_save(w4(w4(build_base(s, 0, 0, 1, 1000, 500, 1000000, 500), 4, 0, 1, 1, 0), 8, 0, 1, 0, 0), 4, 0, 72);
fn case_5(s:ints) -> ints =
  validate_and_save(w4(w4(w4(w4(build_base(s, 1, 1, 0, 136, 72, 1, 72), 12, 127, 255, 255, 255), 16, 127, 255, 255, 255), 24, 127, 255, 255, 255), 32, 127, 255, 255, 255), 5, 0, 72);
fn case_6(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 2, 137, 73, 2, 73), 8, 0, 1, 0, 0), 6, 0, 72);
fn case_7(s:ints) -> ints = validate_and_save(w4(w4(build_base(s, 1, 0, 1, 512, 256, 4096, 256), 4, 0, 1, 0, 1), 8, 0, 1, 0, 0), 7, 0, 72);
fn case_8(s:ints) -> ints = validate_and_save(w4(w4(build_base(s, 0, 0, 255, 136, 72, 1, 72), 4, 0, 255, 255, 255), 8, 0, 1, 0, 0), 8, 0, 72);
fn case_9(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1, 0, 2048, 1024, 2048, 1024), 8, 0, 1, 2, 0), 9, 0, 72);
fn case_10(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 72), 10, 0, 256);
fn case_11(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1, 0, 136, 72, 1, 72), 36, 17, 34, 51, 68), 11, 0, 72);
fn case_12(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 16777216, 65536, 16777216, 65536), 12, 0, 72);
fn case_13(s:ints) -> ints = validate_and_save(build_base(s, 1, 1, 0, 136, 72, 100, 72), 13, 0, 72);

fn case_14(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 72), 14, 1, 0);
fn case_15(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 72), 15, 1, 36);
fn case_16(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 72), 16, 1, 71);
fn case_17(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 3, 2), 17, 2, 72);
fn case_18(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1, 0, 136, 72, 1, 72), 3, 2), 18, 2, 72);
fn case_19(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 3, 0), 19, 2, 72);
fn case_20(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1, 0, 136, 72, 1, 72), 3, 0), 20, 2, 72);
fn case_21(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 0, 73, 83, 79, 1), 21, 2, 72);
fn case_22(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 0, 0, 0, 0, 0), 22, 2, 72);
fn case_23(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 4, 0, 0, 0, 0), 23, 3, 72);
fn case_24(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 4, 0, 0, 255, 255), 24, 3, 72);
fn case_25(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1, 0, 136, 72, 1, 72), 4, 1, 0, 0, 1), 25, 3, 72);
fn case_26(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1, 0, 136, 72, 1, 72), 4, 2, 0, 0, 0), 26, 3, 72);
fn case_27(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 4, 128, 1, 0, 0), 27, 3, 72);
fn case_28(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 8, 0, 0, 0, 0), 28, 4, 72);
fn case_29(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 8, 0, 0, 1, 0), 29, 4, 72);
fn case_30(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 1, 136, 72, 1, 72), 8, 128, 1, 0, 0), 30, 4, 72);
fn case_31(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 0, 72, 1, 72), 31, 5, 72);
fn case_32(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 135, 72, 1, 72), 32, 5, 72);
fn case_33(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 12, 128), 33, 5, 72);
fn case_34(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 0, 1, 72), 34, 6, 72);
fn case_35(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 71, 1, 72), 35, 6, 72);
fn case_36(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 16, 128), 36, 6, 72);
fn case_37(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 23, 1), 37, 7, 72);
fn case_38(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 0, 72), 38, 7, 72);
fn case_39(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 24, 128), 39, 7, 72);
fn case_40(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 31, 1), 40, 8, 72);
fn case_41(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 0), 41, 8, 72);
fn case_42(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 1, 136, 72, 1, 71), 42, 8, 72);
fn case_43(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 1, 136, 72, 1, 72), 32, 128), 43, 8, 72);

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
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1381386801);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(s)));
