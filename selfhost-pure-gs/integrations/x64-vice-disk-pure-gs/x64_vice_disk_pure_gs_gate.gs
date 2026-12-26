// x64_vice_disk_pure_gs_gate.gs
// Pure-GS zero-libc VICE .x64 extended Commodore disk image 64-byte header validator.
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
//   s[16006] = magic (5781044 = 0x583634 "X64")

fn rd_u8(s:ints, off:int) -> int =
  ints_get(s, off, 0);

fn magic_ok(s:ints) -> int =
  (rd_u8(s, 0) == 67 && rd_u8(s, 1) == 21 && rd_u8(s, 2) == 65 && rd_u8(s, 3) == 100) ? 1 : 0;

// Flat iteration over i = 0..31:
//   - Checks description byte s[16 + i] is 0 or printable ASCII (32..126) -> err 10
//   - Checks reserved s[10 + i] for i < 6 -> err 9
//   - Checks trailing zero s[48 + i] for i < 16 -> err 9
fn chk_body_step(s:ints, i:int) -> ints =
  let cur = ints_get(s, 1024, 0) in
  let dc = rd_u8(s, 16 + i) in
  let desc_bad = (dc != 0 && (dc < 32 || dc > 126)) ? 10 : 0 in
  let res_bad = (i < 6 && rd_u8(s, 10 + i) != 0) ? 9 : 0 in
  let tail_bad = (i < 16 && rd_u8(s, 48 + i) != 0) ? 9 : 0 in
  let step_err = res_bad != 0 ? res_bad : (tail_bad != 0 ? tail_bad : desc_bad) in
  let next_err = cur != 0 ? cur : step_err in
  ints_set(s, 1024, next_err);

// Stores error code in s[1024]:
//   0 = valid
//   1 = truncated (buf_len < 64)
//   2 = bad magic (expected 0x43 0x15 0x41 0x64)
//   3 = bad major_ver (expected 1..2)
//   4 = bad minor_ver (expected 0..9)
//   5 = invalid device_type (expected 0..8)
//   6 = invalid max_tracks (expected 1..84)
//   7 = invalid max_sides (expected 1..2)
//   8 = invalid err_flag (expected 0..1)
//   9 = non-zero reserved/trailing bytes (0x0A..0x0F or 0x30..0x3F)
//  10 = non-printable/non-NUL byte in description (0x10..0x2F)
fn validate_x64(s:ints, buf_len:int) -> ints =
  let maj = rd_u8(s, 4) in
  let minv = rd_u8(s, 5) in
  let dev = rd_u8(s, 6) in
  let trk = rd_u8(s, 7) in
  let sides = rd_u8(s, 8) in
  let eflg = rd_u8(s, 9) in
  let hdr_err =
    buf_len < 64 ? 1 :
    (magic_ok(s) == 0 ? 2 :
    ((maj < 1 || maj > 2) ? 3 :
    ((minv < 0 || minv > 9) ? 4 :
    ((dev < 0 || dev > 8) ? 5 :
    ((trk < 1 || trk > 84) ? 6 :
    ((sides < 1 || sides > 2) ? 7 :
    ((eflg < 0 || eflg > 1) ? 8 : 0))))))) in
  let s1 = ints_set(s, 1024, hdr_err) in
  let n_iter = hdr_err != 0 ? 0 : 32 in
  iterate(chk_body_step, n_iter, s1);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clr_hdr(s:ints) -> ints =
  iterate(clr_step, 64, s);

fn wr_x64(s:ints, maj:int, minv:int, dev:int, trk:int, sides:int, eflg:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  ints_set(
                    ints_set(clr_hdr(s), 0, 67),
                    1, 21),
                  2, 65),
                3, 100),
              4, maj),
            5, minv),
          6, dev),
        7, trk),
      8, sides),
    9, eflg);

fn base_1541(s:ints) -> ints =
  wr_x64(s, 1, 2, 0, 35, 1, 0);

fn rec_test(s:ints, idx:int, buf_len:int, want:int) -> ints =
  let s1 = validate_x64(s, buf_len) in
  let got = ints_get(s1, 1024, 0) in
  ints_set(s1, 4096 + idx, got == want ? 1 : 0);

// Group A: 22 positive / boundary cases
fn t_a1(s:ints) -> ints = rec_test(base_1541(s), 0, 64, 0);
fn t_a2(s:ints) -> ints = rec_test(wr_x64(s, 1, 0, 0, 35, 1, 0), 1, 64, 0);
fn t_a3(s:ints) -> ints = rec_test(wr_x64(s, 2, 9, 0, 35, 1, 0), 2, 64, 0);
fn t_a4(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 1, 35, 1, 0), 3, 64, 0);
fn t_a5(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 2, 70, 2, 0), 4, 64, 0);
fn t_a6(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 3, 80, 2, 0), 5, 64, 0);
fn t_a7(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 4, 35, 1, 0), 6, 64, 0);
fn t_a8(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 5, 35, 1, 0), 7, 64, 0);
fn t_a9(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 6, 77, 1, 0), 8, 64, 0);
fn t_a10(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 7, 77, 2, 0), 9, 64, 0);
fn t_a11(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 8, 35, 1, 0), 10, 64, 0);
fn t_a12(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 1, 1, 0), 11, 64, 0);
fn t_a13(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 84, 1, 0), 12, 64, 0);
fn t_a14(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 35, 2, 0), 13, 64, 0);
fn t_a15(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 35, 1, 1), 14, 64, 0);
fn t_a16(s:ints) -> ints = rec_test(base_1541(s), 15, 174912, 0);
fn t_a17(s:ints) -> ints = rec_test(ints_set(base_1541(s), 16, 65), 16, 64, 0);
fn t_a18(s:ints) -> ints = rec_test(ints_set(base_1541(s), 16, 32), 17, 64, 0);
fn t_a19(s:ints) -> ints = rec_test(ints_set(base_1541(s), 47, 126), 18, 64, 0);
fn t_a20(s:ints) -> ints = rec_test(ints_set(ints_set(base_1541(s), 16, 67), 17, 54), 19, 64, 0);
fn t_a21(s:ints) -> ints = rec_test(wr_x64(s, 2, 0, 2, 42, 2, 1), 20, 4096, 0);
fn t_a22(s:ints) -> ints = rec_test(ints_set(wr_x64(s, 1, 9, 8, 84, 2, 1), 31, 90), 21, 64, 0);

// Group B: 22 negative / rejection cases
fn t_b23(s:ints) -> ints = rec_test(base_1541(s), 22, 0, 1);
fn t_b24(s:ints) -> ints = rec_test(base_1541(s), 23, 63, 1);
fn t_b25(s:ints) -> ints = rec_test(ints_set(base_1541(s), 0, 68), 24, 64, 2);
fn t_b26(s:ints) -> ints = rec_test(ints_set(base_1541(s), 1, 20), 25, 64, 2);
fn t_b27(s:ints) -> ints = rec_test(ints_set(base_1541(s), 3, 101), 26, 64, 2);
fn t_b28(s:ints) -> ints = rec_test(wr_x64(s, 0, 2, 0, 35, 1, 0), 27, 64, 3);
fn t_b29(s:ints) -> ints = rec_test(wr_x64(s, 3, 2, 0, 35, 1, 0), 28, 64, 3);
fn t_b30(s:ints) -> ints = rec_test(wr_x64(s, 1, 10, 0, 35, 1, 0), 29, 64, 4);
fn t_b31(s:ints) -> ints = rec_test(wr_x64(s, 1, 255, 0, 35, 1, 0), 30, 64, 4);
fn t_b32(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 9, 35, 1, 0), 31, 64, 5);
fn t_b33(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 255, 35, 1, 0), 32, 64, 5);
fn t_b34(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 0, 1, 0), 33, 64, 6);
fn t_b35(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 85, 1, 0), 34, 64, 6);
fn t_b36(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 35, 0, 0), 35, 64, 7);
fn t_b37(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 35, 3, 0), 36, 64, 7);
fn t_b38(s:ints) -> ints = rec_test(wr_x64(s, 1, 2, 0, 35, 1, 2), 37, 64, 8);
fn t_b39(s:ints) -> ints = rec_test(ints_set(base_1541(s), 10, 1), 38, 64, 9);
fn t_b40(s:ints) -> ints = rec_test(ints_set(base_1541(s), 15, 255), 39, 64, 9);
fn t_b41(s:ints) -> ints = rec_test(ints_set(base_1541(s), 48, 1), 40, 64, 9);
fn t_b42(s:ints) -> ints = rec_test(ints_set(base_1541(s), 63, 42), 41, 64, 9);
fn t_b43(s:ints) -> ints = rec_test(ints_set(base_1541(s), 16, 31), 42, 64, 10);
fn t_b44(s:ints) -> ints = rec_test(ints_set(base_1541(s), 47, 127), 43, 64, 10);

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
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 5781044);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
