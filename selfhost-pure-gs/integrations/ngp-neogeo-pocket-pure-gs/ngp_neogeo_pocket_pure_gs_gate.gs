// Pure-GS zero-libc strict SNK Neo Geo Pocket (.ngp/.ngc) 48-byte ROM header
// parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Reference license strings:
//   s[7800..7827] = "COPYRIGHT BY SNK CORPORATION"
//   s[7832..7859] = " LICENSED BY SNK CORPORATION"
// Scratch slots: s[7900]=lic1_bad, s[7901]=lic2_bad, s[7902]=title_bad
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1313296433) ("NGP1")
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn u8(s:ints, off:int) -> int = r(s, off) % 256;

fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn write_snk_tail(s:ints, base:int) -> ints =
  // " BY SNK CORPORATION" (19 bytes at base+9..base+27)
  let s1 = w4(s, base + 9, 32, 66, 89, 32) in
  let s2 = w4(s1, base + 13, 83, 78, 75, 32) in
  let s3 = w4(s2, base + 17, 67, 79, 82, 80) in
  let s4 = w4(s3, base + 21, 79, 82, 65, 84) in
  w(w(w(s4, base + 25, 73), base + 26, 79), base + 27, 78);

fn write_lic_copyright(s:ints, base:int) -> ints =
  // "COPYRIGHT" (9 bytes at base+0..base+8)
  let s1 = w4(s, base, 67, 79, 80, 89) in
  let s2 = w4(s1, base + 4, 82, 73, 71, 72) in
  write_snk_tail(w(s2, base + 8, 84), base);

fn write_lic_licensed(s:ints, base:int) -> ints =
  // " LICENSED" (9 bytes at base+0..base+8)
  let s1 = w4(s, base, 32, 76, 73, 67) in
  let s2 = w4(s1, base + 4, 69, 78, 83, 69) in
  write_snk_tail(w(s2, base + 8, 68), base);

fn check_lic_step(s:ints, i:int) -> ints =
  let b = u8(s, i) in
  let r1 = u8(s, 7800 + i) in
  let r2 = u8(s, 7832 + i) in
  let p1 = r(s, 7900) in
  let p2 = r(s, 7901) in
  w(w(s, 7900, (b == r1) ? p1 : 1), 7901, (b == r2) ? p2 : 1);

fn check_title_step(s:ints, i:int) -> ints =
  let c = u8(s, 36 + i) in
  let ok = (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0 in
  let prev = r(s, 7902) in
  w(s, 7902, (ok == 1) ? prev : 1);

fn check_start_pc(s:ints) -> int =
  let b2 = u8(s, 30) in
  let b3 = u8(s, 31) in
  (b3 == 0 && ((b2 >= 32 && b2 <= 63) || (b2 >= 128 && b2 <= 159))) ? 1 : 0;

fn validate_and_save(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let s1 = w(w(w(s, 7900, 0), 7901, 0), 7902, 0) in
  let s2 = iterate(check_lic_step, 28, s1) in
  let s3 = iterate(check_title_step, 12, s2) in
  let ok_len = (buf_len >= 48) ? 1 : 0 in
  let ok_lic = (r(s3, 7900) == 0 || r(s3, 7901) == 0) ? 1 : 0 in
  let ok_pc = check_start_pc(s3) in
  let cm = u8(s3, 35) in
  let ok_cm = (cm == 0 || cm == 16) ? 1 : 0 in
  let ok_title = (r(s3, 7902) == 0) ? 1 : 0 in
  let got =
    (ok_len == 0) ? 1
    : (ok_lic == 0) ? 2
    : (ok_pc == 0) ? 3
    : (ok_cm == 0) ? 4
    : (ok_title == 0) ? 5
    : 0 in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s3, 7944 + idx, ok), 7988 + idx, got);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn build_base(s:ints, licensed:int, b0:int, b1:int, b2:int, b3:int, compat:int) -> ints =
  let s0 = iterate(zero_step, 64, s) in
  let s1 = (licensed == 0) ? write_lic_copyright(s0, 0) : write_lic_licensed(s0, 0) in
  let s2 = w4(s1, 28, b0, b1, b2, b3) in
  w(s2, 35, compat);

fn fill_title12(s:ints, i:int) -> ints = w(s, 36 + i, 65 + i);

fn case_0(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 0), 0, 0, 48);
fn case_1(s:ints) -> ints = validate_and_save(build_base(s, 1, 0, 0, 32, 0, 16), 1, 0, 48);
fn case_2(s:ints) -> ints = validate_and_save(build_base(s, 0, 255, 255, 63, 0, 0), 2, 0, 48);
fn case_3(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 128, 0, 16), 3, 0, 48);
fn case_4(s:ints) -> ints = validate_and_save(build_base(s, 1, 255, 255, 159, 0, 16), 4, 0, 48);
fn case_5(s:ints) -> ints = validate_and_save(iterate(fill_title12, 12, build_base(s, 0, 4, 1, 33, 0, 16)), 5, 0, 48);
fn case_6(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 16, 48, 0, 0), 32, 1, 2, 3, 0), 6, 0, 48);
fn case_7(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 16, 32, 144, 0, 16), 32, 255, 255, 255, 16), 7, 0, 48);
fn case_8(s:ints) -> ints = validate_and_save(w4(build_base(s, 0, 0, 0, 32, 0, 0), 36, 77, 69, 84, 65), 8, 0, 48);
fn case_9(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 16), 36, 32), 9, 0, 48);
fn case_10(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 0, 0, 32, 0, 16), 47, 126), 10, 0, 48);
fn case_11(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 40, 0, 0), 11, 0, 128);
fn case_12(s:ints) -> ints = validate_and_save(build_base(s, 1, 0, 0, 136, 0, 0), 12, 0, 64);
fn case_13(s:ints) -> ints = validate_and_save(build_base(s, 0, 1, 2, 63, 0, 16), 13, 0, 48);

fn case_14(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 0), 14, 1, 0);
fn case_15(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 0), 15, 1, 28);
fn case_16(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 0), 16, 1, 47);
fn case_17(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 0, 88), 17, 2, 48);
fn case_18(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 10, 65), 18, 2, 48);
fn case_19(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 27, 77), 19, 2, 48);
fn case_20(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 0, 0, 32, 0, 0), 1, 77), 20, 2, 48);
fn case_21(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 0, 0, 32, 0, 0), 13, 90), 21, 2, 48);
fn case_22(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 0, 0, 32, 0, 0), 27, 0), 22, 2, 48);
fn case_23(s:ints) -> ints = validate_and_save(iterate(zero_step, 28, build_base(s, 0, 0, 0, 32, 0, 0)), 23, 2, 48);
fn case_24(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 0, 0, 0), 24, 3, 48);
fn case_25(s:ints) -> ints = validate_and_save(build_base(s, 0, 255, 255, 31, 0, 0), 25, 3, 48);
fn case_26(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 64, 0, 0), 26, 3, 48);
fn case_27(s:ints) -> ints = validate_and_save(build_base(s, 0, 255, 255, 127, 0, 0), 27, 3, 48);
fn case_28(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 160, 0, 0), 28, 3, 48);
fn case_29(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 1, 0), 29, 3, 48);
fn case_30(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 128, 0), 30, 3, 48);
fn case_31(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 255, 0), 31, 3, 48);
fn case_32(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 1), 32, 4, 48);
fn case_33(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 15), 33, 4, 48);
fn case_34(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 17), 34, 4, 48);
fn case_35(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 32), 35, 4, 48);
fn case_36(s:ints) -> ints = validate_and_save(build_base(s, 0, 0, 0, 32, 0, 255), 36, 4, 48);
fn case_37(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 36, 1), 37, 5, 48);
fn case_38(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 40, 10), 38, 5, 48);
fn case_39(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 41, 13), 39, 5, 48);
fn case_40(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 42, 31), 40, 5, 48);
fn case_41(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 46, 127), 41, 5, 48);
fn case_42(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 47, 128), 42, 5, 48);
fn case_43(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 0, 0, 32, 0, 0), 36, 255), 43, 5, 48);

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
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1313296433);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(write_lic_licensed(write_lic_copyright(s, 7800), 7832))));
