// jv1_trs80_disk_pure_gs_gate.gs
// Pure-GS zero-libc TRS-80 .jv1 raw single-density disk image geometry &
// 32-byte TRSDOS directory entry validator.
// Strict linear single-use s:ints, flat iterate, no recursion, no bit-31 signed i32 shifts.
// Does not use reserved keyword `record`.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (44)
//   s[16002] = checks_total (44)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (22)
//   s[16005] = group_b_ok (1 = checks 23..44 PASS)
//   s[16006] = magic (4871729 = 0x4A5631 "JV1")

fn rd_u8(s:ints, off:int) -> int =
  ints_get(s, off, 0);

fn bad_ascii(c:int) -> int =
  (c < 32 || c > 126) ? 1 : 0;

fn chk_name_bad(s:ints, base:int) -> int =
  bad_ascii(rd_u8(s, base + 5)) +
  bad_ascii(rd_u8(s, base + 6)) +
  bad_ascii(rd_u8(s, base + 7)) +
  bad_ascii(rd_u8(s, base + 8)) +
  bad_ascii(rd_u8(s, base + 9)) +
  bad_ascii(rd_u8(s, base + 10)) +
  bad_ascii(rd_u8(s, base + 11)) +
  bad_ascii(rd_u8(s, base + 12)) +
  bad_ascii(rd_u8(s, base + 13)) +
  bad_ascii(rd_u8(s, base + 14)) +
  bad_ascii(rd_u8(s, base + 15));

// Flat check of one 32-byte TRSDOS directory entry at i * 32.
// Stores first non-zero error code in s[1024].
fn chk_entry(s:ints, i:int) -> ints =
  let cur = ints_get(s, 1024, 0) in
  let base = i * 32 in
  let attr = rd_u8(s, base) in
  let eof_off = rd_u8(s, base + 3) in
  let gran = rd_u8(s, base + 4) in
  let nbad = chk_name_bad(s, base) in
  let e_err =
    attr == 0 ? 0 :
    ((attr < 0 || attr >= 128) ? 4 :
    ((eof_off < 0 || eof_off > 255) ? 5 :
    ((gran < 0 || gran > 80) ? 6 :
    (nbad != 0 ? 7 : 0)))) in
  let next_err = cur != 0 ? cur : e_err in
  ints_set(s, 1024, next_err);

// Validates geometry (full_mode=1: buf_len % 2560 == 0, tracks 35..80;
// full_mode=0: compact dir-sector slice >= 256 bytes) and 8 dir entries.
// Stores error code in s[1024]:
//   0 = valid
//   1 = truncated
//   2 = misaligned size (not multiple of 2560)
//   3 = invalid track count (not in 35..80)
//   4 = invalid attr flags
//   5 = invalid eof_offset (> 255 or < 0)
//   6 = invalid granule_count (> 80 or < 0)
//   7 = non-printable ASCII / control byte in filename or extension
fn validate_jv1(s:ints, buf_len:int, full_mode:int) -> ints =
  let tracks = buf_len / 2560 in
  let rem = buf_len - tracks * 2560 in
  let geom_err =
    full_mode == 1 ?
      (buf_len < 2560 ? 1 :
      (rem != 0 ? 2 :
      ((tracks < 35 || tracks > 80) ? 3 : 0))) :
      (buf_len < 256 ? 1 : 0) in
  let s1 = ints_set(s, 1024, geom_err) in
  let n_iter = geom_err != 0 ? 0 : 8 in
  iterate(chk_entry, n_iter, s1);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clr_sec(s:ints) -> ints =
  iterate(clr_step, 256, s);

// Writes a valid active TRSDOS entry "BOOT    SYS" at slot i*32.
fn wr_entry(s:ints, i:int, attr:int, eof_off:int, gran:int) -> ints =
  let b = i * 32 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    b + 0, attr),
    b + 3, eof_off),
    b + 4, gran),
    b + 5, 66), b + 6, 79), b + 7, 79), b + 8, 84),
    b + 9, 32), b + 10, 32), b + 11, 32), b + 12, 32),
    b + 13, 83), b + 14, 89), b + 15, 83);

fn rec_test(s:ints, idx:int, buf_len:int, full_mode:int, want:int) -> ints =
  let s1 = validate_jv1(s, buf_len, full_mode) in
  let got = ints_get(s1, 1024, 0) in
  ints_set(s1, 4096 + idx, got == want ? 1 : 0);

// Group A: 22 positive / boundary cases
fn t_a1(s:ints) -> ints = rec_test(clr_sec(s), 0, 89600, 1, 0);
fn t_a2(s:ints) -> ints = rec_test(clr_sec(s), 1, 102400, 1, 0);
fn t_a3(s:ints) -> ints = rec_test(clr_sec(s), 2, 204800, 1, 0);
fn t_a4(s:ints) -> ints = rec_test(clr_sec(s), 3, 256, 0, 0);
fn t_a5(s:ints) -> ints = rec_test(clr_sec(s), 4, 512, 0, 0);
fn t_a6(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 16, 0, 0), 5, 89600, 1, 0);
fn t_a7(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 16, 255, 80), 6, 89600, 1, 0);
fn t_a8(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 1, 128, 1), 7, 102400, 1, 0);
fn t_a9(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 127, 10, 40), 8, 204800, 1, 0);
fn t_a10(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 7, 16, 64, 12), 9, 89600, 1, 0);
fn t_a11(s:ints) -> ints = rec_test(wr_entry(wr_entry(clr_sec(s), 0, 16, 1, 2), 1, 16, 2, 3), 10, 89600, 1, 0);
fn t_a12(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 3, 24, 0, 5), 11, 256, 0, 0);
fn t_a13(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 5, 32), 12, 89600, 1, 0);
fn t_a14(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 15, 126), 13, 89600, 1, 0);
fn t_a15(s:ints) -> ints = rec_test(clr_sec(s), 14, 92160, 1, 0);
fn t_a16(s:ints) -> ints = rec_test(clr_sec(s), 15, 199680, 1, 0);
fn t_a17(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 2, 16, 200, 79), 16, 102400, 1, 0);
fn t_a18(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 4, 32, 0, 80), 17, 256, 0, 0);
fn t_a19(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 5, 48, 12, 33), 18, 89600, 1, 0);
fn t_a20(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 6, 80, 255, 0), 19, 1000, 0, 0);
fn t_a21(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 12, 48), 20, 89600, 1, 0);
fn t_a22(s:ints) -> ints = rec_test(wr_entry(wr_entry(clr_sec(s), 0, 16, 0, 10), 7, 16, 255, 80), 21, 204800, 1, 0);

// Group B: 22 negative / rejection cases
fn t_b23(s:ints) -> ints = rec_test(clr_sec(s), 22, 0, 1, 1);
fn t_b24(s:ints) -> ints = rec_test(clr_sec(s), 23, 2559, 1, 1);
fn t_b25(s:ints) -> ints = rec_test(clr_sec(s), 24, 0, 0, 1);
fn t_b26(s:ints) -> ints = rec_test(clr_sec(s), 25, 255, 0, 1);
fn t_b27(s:ints) -> ints = rec_test(clr_sec(s), 26, 89601, 1, 2);
fn t_b28(s:ints) -> ints = rec_test(clr_sec(s), 27, 89599, 1, 2);
fn t_b29(s:ints) -> ints = rec_test(clr_sec(s), 28, 2560 + 256, 1, 2);
fn t_b30(s:ints) -> ints = rec_test(clr_sec(s), 29, 87040, 1, 3);
fn t_b31(s:ints) -> ints = rec_test(clr_sec(s), 30, 207360, 1, 3);
fn t_b32(s:ints) -> ints = rec_test(clr_sec(s), 31, 2560, 1, 3);
fn t_b33(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 128, 0, 1), 32, 89600, 1, 4);
fn t_b34(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 3, 255, 0, 1), 33, 89600, 1, 4);
fn t_b35(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 16, 256, 1), 34, 89600, 1, 5);
fn t_b36(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 16, 0 - 1, 1), 35, 89600, 1, 5);
fn t_b37(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 0, 16, 0, 81), 36, 89600, 1, 6);
fn t_b38(s:ints) -> ints = rec_test(wr_entry(clr_sec(s), 7, 16, 0, 255), 37, 256, 0, 6);
fn t_b39(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 5, 0), 38, 89600, 1, 7);
fn t_b40(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 8, 31), 39, 89600, 1, 7);
fn t_b41(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 12, 127), 40, 89600, 1, 7);
fn t_b42(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 13, 10), 41, 89600, 1, 7);
fn t_b43(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 0, 16, 0, 1), 15, 200), 42, 256, 0, 7);
fn t_b44(s:ints) -> ints = rec_test(ints_set(wr_entry(clr_sec(s), 5, 16, 0, 1), 5 * 32 + 6, 13), 43, 89600, 1, 7);

fn run_a(s:ints) -> ints =
  t_a22(t_a21(t_a20(t_a19(t_a18(t_a17(t_a16(t_a15(t_a14(t_a13(t_a12(t_a11(t_a10(t_a9(t_a8(t_a7(t_a6(t_a5(t_a4(t_a3(t_a2(t_a1(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t_b44(t_b43(t_b42(t_b41(t_b40(t_b39(t_b38(t_b37(t_b36(t_b35(t_b34(t_b33(t_b32(t_b31(t_b30(t_b29(t_b28(t_b27(t_b26(t_b25(t_b24(t_b23(s))))))))))))))))))))));

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) in
  let passed = ints_get(s, 16001, 0) in
  let ffail = ints_get(s, 16003, 0) in
  let apass = ints_get(s, 16004, 0) in
  let bpass = ints_get(s, 16005, 0) in
  let n_pass = passed + ok in
  let n_ff = (ffail == 0 && ok == 0) ? (i + 1) : ffail in
  let n_a = i < 22 ? (apass + ok) : apass in
  let n_b = i >= 22 ? (bpass + ok) : bpass in
  ints_set(ints_set(ints_set(ints_set(s, 16001, n_pass), 16003, n_ff), 16004, n_a), 16005, n_b);

fn summarize(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_step, 44, s1) in
  let passed = ints_get(s2, 16001, 0) in
  let bpass = ints_get(s2, 16005, 0) in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = bpass == 22 ? 1 : 0 in
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 4871729);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
