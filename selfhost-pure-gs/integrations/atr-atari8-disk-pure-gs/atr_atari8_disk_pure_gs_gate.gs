// atr_atari8_disk_pure_gs_gate.gs
// Pure-GS zero-libc Atari 8-bit .atr 16-byte disk image header validator.
// Strict linear s:ints, flat iterate, no recursion, no bit-31 signed i32 shifts.

fn rd_u8(s:ints, off:int) -> int =
  ints_get(s, off, 0);

fn rd_le16(s:ints, off:int) -> int =
  rd_u8(s, off) + rd_u8(s, off + 1) * 256;

fn check_unused_nz(s:ints) -> int =
  (rd_u8(s, 7) != 0 ? 1 : 0) +
  (rd_u8(s, 8) != 0 ? 1 : 0) +
  (rd_u8(s, 9) != 0 ? 1 : 0) +
  (rd_u8(s, 10) != 0 ? 1 : 0) +
  (rd_u8(s, 11) != 0 ? 1 : 0) +
  (rd_u8(s, 12) != 0 ? 1 : 0) +
  (rd_u8(s, 13) != 0 ? 1 : 0) +
  (rd_u8(s, 14) != 0 ? 1 : 0);

// Returns:
//   0 = valid
//   1 = truncated (buf_len < 16)
//   2 = bad magic (expected LE16 0x0296: 0x96, 0x02)
//   3 = invalid sector size (expected 128, 256, or 512)
//   4 = zero paragraphs (24-bit count == 0)
//   5 = non-zero unused bytes 0x07..0x0E in strict mode
//   6 = reserved upper bits set in flags byte 0x0F (must be 0..3)
//   7 = exact size mismatch (16 + paragraphs * 16 != buf_len)
fn validate_atr(s:ints, buf_len:int, strict_mode:int, exact_mode:int) -> int =
  let b0 = rd_u8(s, 0) in
  let b1 = rd_u8(s, 1) in
  let p_lo = rd_le16(s, 2) in
  let sec = rd_le16(s, 4) in
  let p_hi = rd_u8(s, 6) in
  let flags = rd_u8(s, 15) in
  let paragraphs = p_lo + p_hi * 65536 in
  let unused_nz = check_unused_nz(s) in
  let sec_ok = (sec == 128 || sec == 256 || sec == 512) ? 1 : 0 in
  let expected_len = 16 + paragraphs * 16 in
  buf_len < 16 ? 1 :
  ((b0 != 150 || b1 != 2) ? 2 :
  (sec_ok == 0 ? 3 :
  (paragraphs < 1 ? 4 :
  ((strict_mode == 1 && unused_nz != 0) ? 5 :
  ((flags < 0 || flags > 3) ? 6 :
  ((exact_mode == 1 && expected_len != buf_len) ? 7 : 0))))));

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clr_hdr(s:ints) -> ints =
  iterate(clr_step, 16, s);

fn wr_hdr(s:ints, p_lo_l:int, p_lo_h:int, sec_l:int, sec_h:int, p_hi:int, flags:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(clr_hdr(s), 0, 150),
                1, 2),
              2, p_lo_l),
            3, p_lo_h),
          4, sec_l),
        5, sec_h),
      6, p_hi),
    15, flags);

fn set_ss(s:ints) -> ints =
  wr_hdr(s, 128, 22, 128, 0, 0, 0);

fn rec_test(s:ints, idx:int, buf_len:int, strict_mode:int, exact_mode:int, want:int) -> ints =
  let got = validate_atr(s, buf_len, strict_mode, exact_mode) in
  ints_set(s, 4096 + idx, got == want ? 1 : 0);

// Group A: 22 positive / boundary / flags / mode cases
fn t_a1(s:ints) -> ints = rec_test(set_ss(s), 0, 92176, 1, 1, 0);
fn t_a2(s:ints) -> ints = rec_test(wr_hdr(s, 128, 32, 128, 0, 0, 0), 1, 133136, 1, 1, 0);
fn t_a3(s:ints) -> ints = rec_test(wr_hdr(s, 232, 44, 0, 1, 0, 0), 2, 183952, 1, 1, 0);
fn t_a4(s:ints) -> ints = rec_test(wr_hdr(s, 0, 4, 0, 2, 0, 0), 3, 16400, 1, 1, 0);
fn t_a5(s:ints) -> ints = rec_test(wr_hdr(s, 1, 0, 128, 0, 0, 0), 4, 32, 1, 1, 0);
fn t_a6(s:ints) -> ints = rec_test(wr_hdr(s, 0, 0, 128, 0, 1, 0), 5, 1048592, 1, 1, 0);
fn t_a7(s:ints) -> ints = rec_test(wr_hdr(s, 255, 255, 128, 0, 255, 0), 6, 268435456, 1, 1, 0);
fn t_a8(s:ints) -> ints = rec_test(wr_hdr(s, 255, 255, 256 - 256, 1, 0, 0), 7, 1048576, 1, 1, 0);
fn t_a9(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 128, 0, 0, 1), 8, 92176, 1, 1, 0);
fn t_a10(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 128, 0, 0, 2), 9, 92176, 1, 1, 0);
fn t_a11(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 128, 0, 0, 3), 10, 92176, 1, 1, 0);
fn t_a12(s:ints) -> ints = rec_test(ints_set(set_ss(s), 7, 1), 11, 92176, 0, 1, 0);
fn t_a13(s:ints) -> ints = rec_test(ints_set(set_ss(s), 10, 170), 12, 92176, 0, 1, 0);
fn t_a14(s:ints) -> ints = rec_test(ints_set(set_ss(s), 14, 255), 13, 92176, 0, 1, 0);
fn t_a15(s:ints) -> ints = rec_test(set_ss(s), 14, 92192, 1, 0, 0);
fn t_a16(s:ints) -> ints = rec_test(set_ss(s), 15, 16, 1, 0, 0);
fn t_a17(s:ints) -> ints = rec_test(wr_hdr(s, 16, 0, 0, 1, 0, 0), 16, 272, 1, 1, 0);
fn t_a18(s:ints) -> ints = rec_test(wr_hdr(s, 0, 0, 0, 2, 1, 0), 17, 1048592, 1, 1, 0);
fn t_a19(s:ints) -> ints = rec_test(wr_hdr(s, 0, 0, 128, 0, 1, 1), 18, 1048592, 1, 1, 0);
fn t_a20(s:ints) -> ints = rec_test(wr_hdr(s, 255, 0, 128, 0, 0, 0), 19, 4096, 1, 1, 0);
fn t_a21(s:ints) -> ints = rec_test(wr_hdr(s, 160, 5, 128, 0, 0, 1), 20, 23056, 1, 1, 0);
fn t_a22(s:ints) -> ints = rec_test(ints_set(wr_hdr(s, 128, 22, 128, 0, 0, 2), 9, 42), 21, 92200, 0, 0, 0);

// Group B: 22 negative / rejection cases
fn t_b23(s:ints) -> ints = rec_test(set_ss(s), 22, 0, 1, 1, 1);
fn t_b24(s:ints) -> ints = rec_test(set_ss(s), 23, 15, 1, 1, 1);
fn t_b25(s:ints) -> ints = rec_test(ints_set(set_ss(s), 0, 149), 24, 92176, 1, 1, 2);
fn t_b26(s:ints) -> ints = rec_test(ints_set(set_ss(s), 1, 3), 25, 92176, 1, 1, 2);
fn t_b27(s:ints) -> ints = rec_test(ints_set(ints_set(set_ss(s), 0, 2), 1, 150), 26, 92176, 1, 1, 2);
fn t_b28(s:ints) -> ints = rec_test(ints_set(ints_set(set_ss(s), 0, 0), 1, 0), 27, 92176, 1, 1, 2);
fn t_b29(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 0, 0, 0, 0), 28, 92176, 1, 1, 3);
fn t_b30(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 64, 0, 0, 0), 29, 92176, 1, 1, 3);
fn t_b31(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 129, 0, 0, 0), 30, 92176, 1, 1, 3);
fn t_b32(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 0, 4, 0, 0), 31, 92176, 1, 1, 3);
fn t_b33(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 0, 3, 0, 0), 32, 92176, 1, 1, 3);
fn t_b34(s:ints) -> ints = rec_test(wr_hdr(s, 0, 0, 128, 0, 0, 0), 33, 16, 1, 1, 4);
fn t_b35(s:ints) -> ints = rec_test(ints_set(set_ss(s), 7, 1), 34, 92176, 1, 1, 5);
fn t_b36(s:ints) -> ints = rec_test(ints_set(set_ss(s), 11, 8), 35, 92176, 1, 1, 5);
fn t_b37(s:ints) -> ints = rec_test(ints_set(set_ss(s), 14, 1), 36, 92176, 1, 1, 5);
fn t_b38(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 128, 0, 0, 4), 37, 92176, 1, 1, 6);
fn t_b39(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 128, 0, 0, 128), 38, 92176, 1, 1, 6);
fn t_b40(s:ints) -> ints = rec_test(wr_hdr(s, 128, 22, 128, 0, 0, 255), 39, 92176, 1, 1, 6);
fn t_b41(s:ints) -> ints = rec_test(set_ss(s), 40, 92175, 1, 1, 7);
fn t_b42(s:ints) -> ints = rec_test(set_ss(s), 41, 92177, 1, 1, 7);
fn t_b43(s:ints) -> ints = rec_test(set_ss(s), 42, 92192, 1, 1, 7);
fn t_b44(s:ints) -> ints = rec_test(set_ss(s), 43, 16, 1, 1, 7);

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
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 4281426);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
