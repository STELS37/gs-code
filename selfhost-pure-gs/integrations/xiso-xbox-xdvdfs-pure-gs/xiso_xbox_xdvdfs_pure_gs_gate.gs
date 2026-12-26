// Pure-GS zero-libc strict Original Xbox XISO / XDVDFS 2048-byte Volume Descriptor
// (sector 32, 0x000..0x7FF) parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Reference 20-byte magic "MICROSOFT*XBOX*MEDIA" stored at s[7800..7819]
// Scratch slots: s[7900]=head_bad, s[7901]=pad_bad, s[7902]=tail_bad
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1481197873) ("XIS1")
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn u8(s:ints, off:int) -> int = r(s, off) % 256;

fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn write_magic(s:ints, base:int) -> ints =
  // "MICROSOFT*XBOX*MEDIA" (20 bytes)
  let s1 = w4(s, base, 77, 73, 67, 82) in
  let s2 = w4(s1, base + 4, 79, 83, 79, 70) in
  let s3 = w4(s2, base + 8, 84, 42, 88, 66) in
  let s4 = w4(s3, base + 12, 79, 88, 42, 77) in
  w4(s4, base + 16, 69, 68, 73, 65);

fn check_head_step(s:ints, i:int) -> ints =
  let a = u8(s, i) in
  let b = u8(s, 7800 + i) in
  let prev = r(s, 7900) in
  w(s, 7900, (a == b) ? prev : 1);

fn check_tail_step(s:ints, i:int) -> ints =
  let a = u8(s, 2028 + i) in
  let b = u8(s, 7800 + i) in
  let prev = r(s, 7902) in
  w(s, 7902, (a == b) ? prev : 1);

fn check_pad_step(s:ints, i:int) -> ints =
  let b = u8(s, 36 + i) in
  let prev = r(s, 7901) in
  w(s, 7901, (b == 0) ? prev : 1);

fn check_root_sector(s:ints) -> int =
  let b0 = u8(s, 20) in
  let b1 = u8(s, 21) in
  let b2 = u8(s, 22) in
  let b3 = u8(s, 23) in
  let pos = (b3 < 128) ? 1 : 0 in
  let nz = (b0 != 0 || b1 != 0 || b2 != 0 || b3 != 0) ? 1 : 0 in
  (pos == 1 && nz == 1) ? 1 : 0;

fn check_root_size(s:ints) -> int =
  let b0 = u8(s, 24) in
  let b1 = u8(s, 25) in
  let b2 = u8(s, 26) in
  let b3 = u8(s, 27) in
  let nz = (b0 != 0 || b1 != 0 || b2 != 0 || b3 != 0) ? 1 : 0 in
  let cap = (b3 == 0 || (b3 == 1 && b2 == 0 && b1 == 0 && b0 == 0)) ? 1 : 0 in
  (nz == 1 && cap == 1) ? 1 : 0;

fn validate_and_save(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let s1 = w(w(w(s, 7900, 0), 7901, 0), 7902, 0) in
  let s2 = iterate(check_head_step, 20, s1) in
  let s3 = iterate(check_pad_step, 1992, s2) in
  let s4 = iterate(check_tail_step, 20, s3) in
  let ok_len = (buf_len >= 2048) ? 1 : 0 in
  let ok_head = (r(s4, 7900) == 0) ? 1 : 0 in
  let ok_sec = check_root_sector(s4) in
  let ok_sz = check_root_size(s4) in
  let ok_pad = (r(s4, 7901) == 0) ? 1 : 0 in
  let ok_tail = (r(s4, 7902) == 0) ? 1 : 0 in
  let got =
    (ok_len == 0) ? 1
    : (ok_head == 0) ? 2
    : (ok_sec == 0) ? 3
    : (ok_sz == 0) ? 4
    : (ok_pad == 0) ? 5
    : (ok_tail == 0) ? 6
    : 0 in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s4, 7944 + idx, ok), 7988 + idx, got);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn build_base(s:ints, sec:int, sz:int) -> ints =
  let s0 = iterate(zero_step, 2048, s) in
  let s1 = write_magic(s0, 0) in
  let s2 = w4(s1, 20, sec % 256, (sec / 256) % 256, (sec / 65536) % 256, (sec / 16777216) % 256) in
  let s3 = w4(s2, 24, sz % 256, (sz / 256) % 256, (sz / 65536) % 256, (sz / 16777216) % 256) in
  write_magic(s3, 2028);

fn case_0(s:ints) -> ints = validate_and_save(build_base(s, 1, 1), 0, 0, 2048);
fn case_1(s:ints) -> ints = validate_and_save(build_base(s, 33, 2048), 1, 0, 2048);
fn case_2(s:ints) -> ints = validate_and_save(build_base(s, 264, 4096), 2, 0, 2048);
fn case_3(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 20, 255, 255, 255, 127), 3, 0, 2048);
fn case_4(s:ints) -> ints = validate_and_save(build_base(s, 1, 16777216), 4, 0, 2048);
fn case_5(s:ints) -> ints = validate_and_save(build_base(s, 1, 16777215), 5, 0, 2048);
fn case_6(s:ints) -> ints = validate_and_save(w4(w4(build_base(s, 1, 2048), 28, 17, 34, 51, 68), 32, 85, 102, 119, 136), 6, 0, 2048);
fn case_7(s:ints) -> ints = validate_and_save(w4(w4(build_base(s, 1, 2048), 28, 255, 255, 255, 255), 32, 255, 255, 255, 255), 7, 0, 2048);
fn case_8(s:ints) -> ints = validate_and_save(build_base(s, 1, 2048), 8, 0, 4096);
fn case_9(s:ints) -> ints = validate_and_save(build_base(s, 100, 65536), 9, 0, 2048);
fn case_10(s:ints) -> ints = validate_and_save(build_base(s, 256, 256), 10, 0, 2048);
fn case_11(s:ints) -> ints = validate_and_save(build_base(s, 65536, 1048576), 11, 0, 2048);
fn case_12(s:ints) -> ints = validate_and_save(build_base(s, 16777216, 512), 12, 0, 2048);
fn case_13(s:ints) -> ints = validate_and_save(w(build_base(s, 500, 12345), 30, 99), 13, 0, 2048);

fn case_14(s:ints) -> ints = validate_and_save(build_base(s, 1, 1), 14, 1, 0);
fn case_15(s:ints) -> ints = validate_and_save(build_base(s, 1, 1), 15, 1, 20);
fn case_16(s:ints) -> ints = validate_and_save(build_base(s, 1, 1), 16, 1, 2027);
fn case_17(s:ints) -> ints = validate_and_save(build_base(s, 1, 1), 17, 1, 2047);
fn case_18(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 0, 78), 18, 2, 2048);
fn case_19(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 9, 45), 19, 2, 2048);
fn case_20(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 14, 45), 20, 2, 2048);
fn case_21(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 19, 66), 21, 2, 2048);
fn case_22(s:ints) -> ints = validate_and_save(iterate(zero_step, 20, build_base(s, 1, 1)), 22, 2, 2048);
fn case_23(s:ints) -> ints = validate_and_save(build_base(s, 0, 1), 23, 3, 2048);
fn case_24(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 20, 0, 0, 0, 128), 24, 3, 2048);
fn case_25(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 20, 1, 0, 0, 128), 25, 3, 2048);
fn case_26(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 20, 255, 255, 255, 255), 26, 3, 2048);
fn case_27(s:ints) -> ints = validate_and_save(build_base(s, 1, 0), 27, 4, 2048);
fn case_28(s:ints) -> ints = validate_and_save(build_base(s, 1, 16777217), 28, 4, 2048);
fn case_29(s:ints) -> ints = validate_and_save(build_base(s, 1, 33554432), 29, 4, 2048);
fn case_30(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 24, 1, 0, 0, 128), 30, 4, 2048);
fn case_31(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 24, 255, 255, 255, 255), 31, 4, 2048);
fn case_32(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 36, 1), 32, 5, 2048);
fn case_33(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 256, 85), 33, 5, 2048);
fn case_34(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 1024, 170), 34, 5, 2048);
fn case_35(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 1792, 1), 35, 5, 2048);
fn case_36(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2027, 255), 36, 5, 2048);
fn case_37(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2028, 78), 37, 6, 2048);
fn case_38(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2037, 45), 38, 6, 2048);
fn case_39(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2038, 89), 39, 6, 2048);
fn case_40(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2042, 45), 40, 6, 2048);
fn case_41(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2046, 74), 41, 6, 2048);
fn case_42(s:ints) -> ints = validate_and_save(w(build_base(s, 1, 1), 2047, 66), 42, 6, 2048);
fn case_43(s:ints) -> ints = validate_and_save(w4(build_base(s, 1, 1), 2028, 0, 0, 0, 0), 43, 6, 2048);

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
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1481197873);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(write_magic(s, 7800))));
