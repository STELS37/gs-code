// g64_c64_disk_pure_gs_gate.gs
// Pure-GS zero-libc Commodore 64 .g64 (GCR-1541) header & track/speed-zone validator.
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
//   s[16006] = magic (4666932 = 0x473634 "G64")

fn rd_u8(s:ints, off:int) -> int =
  ints_get(s, off, 0);

fn rd_le16(s:ints, off:int) -> int =
  rd_u8(s, off) + rd_u8(s, off + 1) * 256;

fn rd_le32_pos(s:ints, off:int) -> int =
  rd_u8(s, off) + rd_u8(s, off + 1) * 256 + rd_u8(s, off + 2) * 65536 + rd_u8(s, off + 3) * 16777216;

fn magic_ok(s:ints) -> int =
  (rd_u8(s, 0) == 71 && rd_u8(s, 1) == 67 && rd_u8(s, 2) == 82 && rd_u8(s, 3) == 45 &&
   rd_u8(s, 4) == 49 && rd_u8(s, 5) == 53 && rd_u8(s, 6) == 52 && rd_u8(s, 7) == 49) ? 1 : 0;

// Check single track_offset[i] and speed_zone[i]. Stores first error in s[1024].
fn chk_step(s:ints, i:int) -> ints =
  let cur = ints_get(s, 1024, 0) in
  let min_off = ints_get(s, 1025, 0) in
  let buf_len = ints_get(s, 1026, 0) in
  let nt = ints_get(s, 1027, 0) in
  let toff_pos = 12 + i * 4 in
  let spz_pos = 12 + nt * 4 + i * 4 in
  let tb3 = rd_u8(s, toff_pos + 3) in
  let toff = tb3 >= 128 ? 0 : rd_le32_pos(s, toff_pos) in
  let t_err = tb3 >= 128 ? 7 : ((toff != 0 && (toff < min_off || toff >= buf_len)) ? 8 : 0) in
  let sb3 = rd_u8(s, spz_pos + 3) in
  let spz = sb3 >= 128 ? 0 : rd_le32_pos(s, spz_pos) in
  let s_err = sb3 >= 128 ? 9 : ((spz > 3 && (spz < min_off || spz >= buf_len)) ? 10 : 0) in
  let step_err = t_err != 0 ? t_err : s_err in
  let next_err = cur != 0 ? cur : step_err in
  ints_set(s, 1024, next_err);

// Stores error code in s[1024] (0 = valid, 1..10 = failure reason).
fn validate_g64(s:ints, buf_len:int) -> ints =
  let ver = rd_u8(s, 8) in
  let nt = rd_u8(s, 9) in
  let max_ts = rd_le16(s, 10) in
  let min_off = 12 + nt * 8 in
  let hdr_err =
    buf_len < 12 ? 1 :
    (magic_ok(s) == 0 ? 2 :
    (ver != 0 ? 3 :
    ((nt < 1 || nt > 84) ? 4 :
    ((max_ts < 128 || max_ts > 16384) ? 5 :
    (buf_len < min_off ? 6 : 0))))) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 1024, hdr_err), 1025, min_off), 1026, buf_len), 1027, nt) in
  let n_iter = hdr_err != 0 ? 0 : nt in
  iterate(chk_step, n_iter, s1);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clr_buf(s:ints) -> ints =
  iterate(clr_step, 704, s);

fn wr_g64(s:ints, ver:int, nt:int, max_ts_lo:int, max_ts_hi:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  ints_set(
                    ints_set(
                      ints_set(
                        ints_set(clr_buf(s), 0, 71),
                        1, 67),
                      2, 82),
                    3, 45),
                  4, 49),
                5, 53),
              6, 52),
            7, 49),
          8, ver),
        9, nt),
      10, max_ts_lo),
    11, max_ts_hi);

fn wr_u32_le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn base_1(s:ints) -> ints =
  wr_g64(s, 0, 1, 248, 30);

fn rec_test(s:ints, idx:int, buf_len:int, want:int) -> ints =
  let s1 = validate_g64(s, buf_len) in
  let got = ints_get(s1, 1024, 0) in
  ints_set(s1, 4096 + idx, got == want ? 1 : 0);

// Group A: 22 positive / boundary cases
fn t_a1(s:ints) -> ints = rec_test(base_1(s), 0, 20, 0);
fn t_a2(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(base_1(s), 12, 20, 0, 0, 0), 16, 3, 0, 0, 0), 1, 21, 0);
fn t_a3(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(base_1(s), 12, 100, 0, 0, 0), 16, 1, 0, 0, 0), 2, 8028, 0);
fn t_a4(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(base_1(s), 12, 20, 0, 0, 0), 16, 20, 0, 0, 0), 3, 100, 0);
fn t_a5(s:ints) -> ints = rec_test(wr_u32_le(wr_g64(s, 0, 2, 248, 30), 24, 1, 0, 0, 0), 4, 28, 0);
fn t_a6(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(wr_u32_le(wr_g64(s, 0, 2, 248, 30), 16, 28, 0, 0, 0), 20, 2, 0, 0, 0), 24, 3, 0, 0, 0), 5, 100, 0);
fn t_a7(s:ints) -> ints = rec_test(wr_g64(s, 0, 35, 248, 30), 6, 292, 0);
fn t_a8(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(wr_g64(s, 0, 42, 248, 30), 12, 92, 1, 0, 0), 12 + 41 * 4, 92, 1, 0, 0), 7, 1024, 0);
fn t_a9(s:ints) -> ints = rec_test(wr_g64(s, 0, 84, 248, 30), 8, 684, 0);
fn t_a10(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(wr_g64(s, 0, 84, 248, 30), 12, 172, 2, 0, 0), 12 + 83 * 4, 172, 2, 0, 0), 9, 700, 0);
fn t_a11(s:ints) -> ints = rec_test(wr_g64(s, 0, 1, 128, 0), 10, 20, 0);
fn t_a12(s:ints) -> ints = rec_test(wr_g64(s, 0, 1, 0, 64), 11, 20, 0);
fn t_a13(s:ints) -> ints = rec_test(wr_g64(s, 0, 3, 248, 30), 12, 36, 0);
fn t_a14(s:ints) -> ints = rec_test(wr_g64(s, 0, 83, 248, 30), 13, 676, 0);
fn t_a15(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 0, 0, 0, 0), 14, 20, 0);
fn t_a16(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 1, 0, 0, 0), 15, 20, 0);
fn t_a17(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 2, 0, 0, 0), 16, 20, 0);
fn t_a18(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 3, 0, 0, 0), 17, 20, 0);
fn t_a19(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 20, 0, 0, 0), 18, 21, 0);
fn t_a20(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 12, 99, 0, 0, 0), 19, 100, 0);
fn t_a21(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(base_1(s), 12, 64, 13, 3, 0), 16, 68, 13, 3, 0), 20, 262144, 0);
fn t_a22(s:ints) -> ints = rec_test(wr_u32_le(wr_u32_le(wr_u32_le(wr_u32_le(wr_u32_le(wr_u32_le(wr_g64(s, 0, 4, 248, 30), 12, 44, 0, 0, 0), 16, 100, 0, 0, 0), 24, 200, 0, 0, 0), 32, 1, 0, 0, 0), 36, 2, 0, 0, 0), 40, 3, 0, 0, 0), 21, 300, 0);

// Group B: 22 negative / rejection cases
fn t_b23(s:ints) -> ints = rec_test(base_1(s), 22, 0, 1);
fn t_b24(s:ints) -> ints = rec_test(base_1(s), 23, 11, 1);
fn t_b25(s:ints) -> ints = rec_test(ints_set(base_1(s), 0, 88), 24, 20, 2);
fn t_b26(s:ints) -> ints = rec_test(ints_set(base_1(s), 3, 95), 25, 20, 2);
fn t_b27(s:ints) -> ints = rec_test(ints_set(base_1(s), 7, 50), 26, 20, 2);
fn t_b28(s:ints) -> ints = rec_test(wr_g64(s, 1, 1, 248, 30), 27, 20, 3);
fn t_b29(s:ints) -> ints = rec_test(wr_g64(s, 255, 1, 248, 30), 28, 20, 3);
fn t_b30(s:ints) -> ints = rec_test(wr_g64(s, 0, 0, 248, 30), 29, 20, 4);
fn t_b31(s:ints) -> ints = rec_test(wr_g64(s, 0, 85, 248, 30), 30, 1024, 4);
fn t_b32(s:ints) -> ints = rec_test(wr_g64(s, 0, 255, 248, 30), 31, 4096, 4);
fn t_b33(s:ints) -> ints = rec_test(wr_g64(s, 0, 1, 0, 0), 32, 20, 5);
fn t_b34(s:ints) -> ints = rec_test(wr_g64(s, 0, 1, 127, 0), 33, 20, 5);
fn t_b35(s:ints) -> ints = rec_test(wr_g64(s, 0, 1, 1, 64), 34, 20, 5);
fn t_b36(s:ints) -> ints = rec_test(base_1(s), 35, 19, 6);
fn t_b37(s:ints) -> ints = rec_test(wr_g64(s, 0, 84, 248, 30), 36, 683, 6);
fn t_b38(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 12, 0, 0, 0, 128), 37, 1024, 7);
fn t_b39(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 12, 255, 255, 255, 255), 38, 1024, 7);
fn t_b40(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 12, 12, 0, 0, 0), 39, 1024, 8);
fn t_b41(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 12, 100, 0, 0, 0), 40, 100, 8);
fn t_b42(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 0, 0, 0, 128), 41, 1024, 9);
fn t_b43(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 4, 0, 0, 0), 42, 1024, 10);
fn t_b44(s:ints) -> ints = rec_test(wr_u32_le(base_1(s), 16, 100, 0, 0, 0), 43, 100, 10);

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
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 4666932);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
