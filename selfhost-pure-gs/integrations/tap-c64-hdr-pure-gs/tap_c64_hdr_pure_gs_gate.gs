// Pure-GS zero-libc strict Commodore 64 (.tap) raw tape image 20-byte header
// and v1/v2 pulse-escape security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.
//
// Scratch slots for v1/v2 pulse-escape scanner: s[7900]=pos, s[7901]=buf_len, s[7902]=err
// Results summary: s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1413566513) ("TAP1")
// Per-case flags: s[7944..7987] (1=PASS, 0=FAIL)
// Per-case got error code: s[7988..8031]

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn u8(s:ints, off:int) -> int = r(s, off) % 256;

fn check_magic(s:ints) -> int =
  // "C64-TAPE-RAW" = 67,54,52,45,84,65,80,69,45,82,65,87
  (u8(s, 0) == 67 && u8(s, 1) == 54 && u8(s, 2) == 52 && u8(s, 3) == 45
   && u8(s, 4) == 84 && u8(s, 5) == 65 && u8(s, 6) == 80 && u8(s, 7) == 69
   && u8(s, 8) == 45 && u8(s, 9) == 82 && u8(s, 10) == 65 && u8(s, 11) == 87) ? 1 : 0;

fn check_reserved(s:ints) -> int =
  (u8(s, 13) == 0 && u8(s, 14) == 0 && u8(s, 15) == 0) ? 1 : 0;

fn check_data_size(s:ints, buf_len:int) -> int =
  let b0 = u8(s, 16) in
  let b1 = u8(s, 17) in
  let b2 = u8(s, 18) in
  let b3 = u8(s, 19) in
  let pos_ok = (b3 == 0 && b2 == 0) ? 1 : 0 in
  let dsz = b0 + b1 * 256 in
  (pos_ok == 1 && dsz >= 1 && (20 + dsz) == buf_len) ? 1 : 0;

fn scan_step(s:ints, i:int) -> ints =
  let pos = r(s, 7900) in
  let blen = r(s, 7901) in
  let err = r(s, 7902) in
  let do_scan = r(s, 7903) in
  let active = (do_scan == 1 && err == 0 && pos < blen) ? 1 : 0 in
  let b = (active == 1) ? u8(s, pos) : 1 in
  let is_esc = (active == 1 && b == 0) ? 1 : 0 in
  let esc_bad = (is_esc == 1 && (pos + 4 > blen)) ? 1 : 0 in
  let next_pos = (active == 0) ? pos : ((is_esc == 1) ? (pos + 4) : (pos + 1)) in
  let next_err = (esc_bad == 1) ? 6 : err in
  w(w(s, 7900, next_pos), 7902, next_err);

fn validate_and_save(s:ints, idx:int, exp:int, buf_len:int) -> ints =
  let ok_len = (buf_len >= 20) ? 1 : 0 in
  let ok_mag = (ok_len == 1) ? check_magic(s) : 0 in
  let ver = (ok_len == 1) ? u8(s, 12) : 255 in
  let ok_ver = (ver == 0 || ver == 1 || ver == 2) ? 1 : 0 in
  let ok_resv = (ok_len == 1) ? check_reserved(s) : 0 in
  let ok_dsz = (ok_len == 1) ? check_data_size(s, buf_len) : 0 in
  let pre_err =
    (ok_len == 0) ? 1
    : (ok_mag == 0) ? 2
    : (ok_ver == 0) ? 3
    : (ok_resv == 0) ? 4
    : (ok_dsz == 0) ? 5
    : 0 in
  let need_scan = (pre_err == 0 && (ver == 1 || ver == 2)) ? 1 : 0 in
  let s1 = w(w(w(w(s, 7900, 20), 7901, buf_len), 7902, (need_scan == 1) ? 0 : pre_err), 7903, need_scan) in
  let s2 = iterate(scan_step, 256, s1) in
  let got = r(s2, 7902) in
  let ok = (got == exp) ? 1 : 0 in
  w(w(s2, 7944 + idx, ok), 7988 + idx, got);

fn w_le32_b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 % 256), off + 1, b1 % 256), off + 2, b2 % 256), off + 3, b3 % 256);

fn w_le32(s:ints, off:int, v:int) -> ints =
  w_le32_b(s, off, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn fill_nonzero_step(s:ints, i:int) -> ints =
  w(s, 20 + i, 48);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);

fn build_base(s:ints, ver:int, dsz:int) -> ints =
  let s0 = iterate(zero_step, 256, s) in
  let s1 = w_le32_b(s0, 0, 67, 54, 52, 45) in
  let s2 = w_le32_b(s1, 4, 84, 65, 80, 69) in
  let s3 = w_le32_b(s2, 8, 45, 82, 65, 87) in
  let s4 = w(s3, 12, ver) in
  w_le32(s4, 16, dsz);

fn build_nz(s:ints, ver:int, dsz:int) -> ints =
  iterate(fill_nonzero_step, 236, build_base(s, ver, dsz));

fn case_0(s:ints) -> ints = validate_and_save(build_nz(s, 0, 1), 0, 0, 21);
fn case_1(s:ints) -> ints = validate_and_save(w(build_base(s, 0, 1), 20, 0), 1, 0, 21);
fn case_2(s:ints) -> ints = validate_and_save(w(w(build_base(s, 0, 5), 21, 48), 23, 66), 2, 0, 25);
fn case_3(s:ints) -> ints = validate_and_save(build_nz(s, 1, 4), 3, 0, 24);
fn case_4(s:ints) -> ints = validate_and_save(w_le32_b(build_base(s, 1, 4), 20, 0, 16, 32, 48), 4, 0, 24);
fn case_5(s:ints) -> ints = validate_and_save(build_base(s, 1, 4), 5, 0, 24);
fn case_6(s:ints) -> ints =
  validate_and_save(w_le32_b(w_le32_b(w(w(build_base(s, 1, 10), 20, 48), 25, 64), 21, 0, 1, 2, 3), 26, 0, 4, 5, 6), 6, 0, 30);
fn case_7(s:ints) -> ints = validate_and_save(build_nz(s, 2, 3), 7, 0, 23);
fn case_8(s:ints) -> ints = validate_and_save(w_le32_b(w(build_base(s, 2, 5), 20, 48), 21, 0, 17, 34, 51), 8, 0, 25);
fn case_9(s:ints) -> ints = validate_and_save(w_le32_b(w_le32_b(build_base(s, 2, 8), 20, 0, 0, 1, 2), 24, 0, 3, 4, 5), 9, 0, 28);
fn case_10(s:ints) -> ints = validate_and_save(build_nz(s, 1, 236), 10, 0, 256);
fn case_11(s:ints) -> ints = validate_and_save(w(build_nz(s, 2, 236), 252, 0), 11, 0, 256);
fn case_12(s:ints) -> ints = validate_and_save(build_base(s, 0, 236), 12, 0, 256);
fn case_13(s:ints) -> ints = validate_and_save(w(w_le32_b(build_base(s, 1, 5), 20, 0, 1, 2, 3), 24, 85), 13, 0, 25);

fn case_14(s:ints) -> ints = validate_and_save(build_nz(s, 1, 1), 14, 1, 0);
fn case_15(s:ints) -> ints = validate_and_save(build_nz(s, 1, 1), 15, 1, 12);
fn case_16(s:ints) -> ints = validate_and_save(build_nz(s, 1, 1), 16, 1, 19);
fn case_17(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 0, 68), 17, 2, 21);
fn case_18(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 3, 95), 18, 2, 21);
fn case_19(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 4, 83), 19, 2, 21);
fn case_20(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 8, 95), 20, 2, 21);
fn case_21(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 11, 88), 21, 2, 21);
fn case_22(s:ints) -> ints = validate_and_save(w_le32_b(build_nz(s, 1, 1), 0, 0, 0, 0, 0), 22, 2, 21);
fn case_23(s:ints) -> ints = validate_and_save(build_nz(s, 3, 1), 23, 3, 21);
fn case_24(s:ints) -> ints = validate_and_save(build_nz(s, 4, 1), 24, 3, 21);
fn case_25(s:ints) -> ints = validate_and_save(build_nz(s, 255, 1), 25, 3, 21);
fn case_26(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 13, 1), 26, 4, 21);
fn case_27(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 14, 2), 27, 4, 21);
fn case_28(s:ints) -> ints = validate_and_save(w(build_nz(s, 1, 1), 15, 255), 28, 4, 21);

fn case_29(s:ints) -> ints = validate_and_save(build_nz(s, 1, 0), 29, 5, 20);
fn case_30(s:ints) -> ints = validate_and_save(w_le32_b(build_nz(s, 1, 4), 16, 4, 0, 0, 128), 30, 5, 24);
fn case_31(s:ints) -> ints = validate_and_save(w_le32_b(build_nz(s, 1, 4), 16, 0, 0, 1, 0), 31, 5, 24);
fn case_32(s:ints) -> ints = validate_and_save(build_nz(s, 1, 5), 32, 5, 24);
fn case_33(s:ints) -> ints = validate_and_save(build_nz(s, 1, 4), 33, 5, 25);
fn case_34(s:ints) -> ints = validate_and_save(build_nz(s, 1, 237), 34, 5, 256);

fn case_35(s:ints) -> ints = validate_and_save(build_base(s, 1, 1), 35, 6, 21);
fn case_36(s:ints) -> ints = validate_and_save(build_base(s, 1, 2), 36, 6, 22);
fn case_37(s:ints) -> ints = validate_and_save(build_base(s, 1, 3), 37, 6, 23);
fn case_38(s:ints) -> ints = validate_and_save(w_le32_b(build_base(s, 1, 4), 20, 48, 0, 1, 2), 38, 6, 24);
fn case_39(s:ints) -> ints = validate_and_save(w(w_le32_b(build_base(s, 1, 5), 20, 0, 1, 2, 3), 24, 0), 39, 6, 25);
fn case_40(s:ints) -> ints = validate_and_save(build_base(s, 2, 1), 40, 6, 21);
fn case_41(s:ints) -> ints = validate_and_save(build_base(s, 2, 2), 41, 6, 22);
fn case_42(s:ints) -> ints = validate_and_save(build_base(s, 2, 3), 42, 6, 23);
fn case_43(s:ints) -> ints = validate_and_save(w(w_le32_b(build_base(s, 2, 6), 20, 0, 1, 2, 3), 24, 0), 43, 6, 26);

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
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1413566513);

fn main(s:ints) -> ints =
  finalize_summary(run_suite_b(run_suite_a(s)));
