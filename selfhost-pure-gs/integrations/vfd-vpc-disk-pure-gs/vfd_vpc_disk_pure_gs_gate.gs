// vfd_vpc_disk_pure_gs_gate.gs
// Pure-GS zero-libc PC-AT / Virtual Floppy (.vfd/.flp) 512-byte FAT12 BPB boot-sector validator.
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
//   s[16006] = magic (5654084 = 0x564644 "VFD")

fn rd_u8(s:ints, off:int) -> int =
  ints_get(s, off, 0);

fn rd_le16(s:ints, off:int) -> int =
  rd_u8(s, off) + rd_u8(s, off + 1) * 256;

fn bad_ascii(c:int) -> int =
  (c < 32 || c > 126) ? 1 : 0;

fn oem_bad(s:ints) -> int =
  bad_ascii(rd_u8(s, 3)) + bad_ascii(rd_u8(s, 4)) + bad_ascii(rd_u8(s, 5)) + bad_ascii(rd_u8(s, 6)) +
  bad_ascii(rd_u8(s, 7)) + bad_ascii(rd_u8(s, 8)) + bad_ascii(rd_u8(s, 9)) + bad_ascii(rd_u8(s, 10));

fn total_sec_ok(t:int) -> int =
  (t == 320 || t == 360 || t == 640 || t == 720 || t == 1280 ||
   t == 1440 || t == 2400 || t == 2880 || t == 5760) ? 1 : 0;

fn media_ok(m:int) -> int =
  (m == 240 || m == 248 || m == 249 || m == 252 || m == 253 || m == 254 || m == 255) ? 1 : 0;

fn spc_ok(c:int) -> int =
  (c == 1 || c == 2 || c == 4 || c == 8) ? 1 : 0;

// Stores error code in s[1024]:
//   0 = valid
//   1 = truncated (buf_len < 512)
//   2 = bad jump instruction (expected EB xx 90 or E9 xx xx)
//   3 = non-printable ASCII in OEM name (0x03..0x0A)
//   4 = bad bytes_per_sector (expected 512)
//   5 = bad sectors_per_cluster (expected 1, 2, 4, or 8)
//   6 = bad reserved_sectors (expected >= 1)
//   7 = bad num_fats (expected 1 or 2)
//   8 = bad root_entries (expected 16..512, multiple of 16)
//   9 = bad total_sectors (not a standard floppy count)
//  10 = bad media_desc (expected F0, F8, F9, FC..FF)
//  11 = bad sectors_per_fat (expected >= 1)
//  12 = bad sectors_per_track (expected 1..36)
//  13 = bad num_heads (expected 1 or 2)
//  14 = bad boot signature (expected 0x55 0xAA at 0x1FE..0x1FF)
fn validate_vfd(s:ints, buf_len:int) -> ints =
  let b0 = rd_u8(s, 0) in
  let b2 = rd_u8(s, 2) in
  let jmp_ok = ((b0 == 235 && b2 == 144) || b0 == 233) ? 1 : 0 in
  let obad = oem_bad(s) in
  let bps = rd_le16(s, 11) in
  let spc = rd_u8(s, 13) in
  let rsv = rd_le16(s, 14) in
  let fats = rd_u8(s, 16) in
  let roots = rd_le16(s, 17) in
  let root_ok = (roots >= 16 && roots <= 512 && (roots - (roots / 16) * 16) == 0) ? 1 : 0 in
  let tsec = rd_le16(s, 19) in
  let med = rd_u8(s, 21) in
  let spf = rd_le16(s, 22) in
  let spt = rd_le16(s, 24) in
  let heads = rd_le16(s, 26) in
  let sig_ok = (rd_u8(s, 510) == 85 && rd_u8(s, 511) == 170) ? 1 : 0 in
  let err =
    buf_len < 512 ? 1 :
    (jmp_ok == 0 ? 2 :
    (obad != 0 ? 3 :
    (bps != 512 ? 4 :
    (spc_ok(spc) == 0 ? 5 :
    (rsv < 1 ? 6 :
    ((fats != 1 && fats != 2) ? 7 :
    (root_ok == 0 ? 8 :
    (total_sec_ok(tsec) == 0 ? 9 :
    (media_ok(med) == 0 ? 10 :
    (spf < 1 ? 11 :
    ((spt < 1 || spt > 36) ? 12 :
    ((heads != 1 && heads != 2) ? 13 :
    (sig_ok == 0 ? 14 : 0))))))))))))) in
  ints_set(s, 1024, err);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clr_sec(s:ints) -> ints =
  iterate(clr_step, 512, s);

fn wr_le16(s:ints, off:int, val:int) -> ints =
  let hi = val / 256 in
  let lo = val - hi * 256 in
  ints_set(ints_set(s, off, lo), off + 1, hi);

// Writes standard 1.44 MB floppy BPB (OEM "MSDOS5.0", 2880 sectors, 0xF0, 18 spt, 2 heads).
fn base_1440(s:ints) -> ints =
  let s1 = clr_sec(s) in
  let s2 = ints_set(ints_set(ints_set(s1, 0, 235), 1, 60), 2, 144) in
  let s3 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s2,
    3, 77), 4, 83), 5, 68), 6, 79), 7, 83), 8, 53), 9, 46), 10, 48) in
  let s4 = wr_le16(s3, 11, 512) in
  let s5 = ints_set(s4, 13, 1) in
  let s6 = wr_le16(s5, 14, 1) in
  let s7 = ints_set(s6, 16, 2) in
  let s8 = wr_le16(s7, 17, 224) in
  let s9 = wr_le16(s8, 19, 2880) in
  let s10 = ints_set(s9, 21, 240) in
  let s11 = wr_le16(s10, 22, 9) in
  let s12 = wr_le16(s11, 24, 18) in
  let s13 = wr_le16(s12, 26, 2) in
  ints_set(ints_set(s13, 510, 85), 511, 170);

fn rec_test(s:ints, idx:int, buf_len:int, want:int) -> ints =
  let s1 = validate_vfd(s, buf_len) in
  let got = ints_get(s1, 1024, 0) in
  ints_set(s1, 4096 + idx, got == want ? 1 : 0);

// Group A: 22 positive / boundary cases
fn t_a1(s:ints) -> ints = rec_test(base_1440(s), 0, 512, 0);
fn t_a2(s:ints) -> ints = rec_test(base_1440(s), 1, 1474560, 0);
fn t_a3(s:ints) -> ints = rec_test(ints_set(ints_set(base_1440(s), 0, 233), 2, 0), 2, 512, 0);
fn t_a4(s:ints) -> ints = rec_test(ints_set(base_1440(s), 13, 2), 3, 512, 0);
fn t_a5(s:ints) -> ints = rec_test(ints_set(base_1440(s), 13, 4), 4, 512, 0);
fn t_a6(s:ints) -> ints = rec_test(ints_set(base_1440(s), 13, 8), 5, 512, 0);
fn t_a7(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 14, 2), 6, 512, 0);
fn t_a8(s:ints) -> ints = rec_test(ints_set(base_1440(s), 16, 1), 7, 512, 0);
fn t_a9(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 17, 16), 8, 512, 0);
fn t_a10(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 17, 512), 9, 512, 0);
fn t_a11(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 320), 10, 512, 0);
fn t_a12(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 360), 11, 512, 0);
fn t_a13(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 640), 12, 512, 0);
fn t_a14(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 720), 13, 512, 0);
fn t_a15(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 1280), 14, 512, 0);
fn t_a16(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 1440), 15, 512, 0);
fn t_a17(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 2400), 16, 512, 0);
fn t_a18(s:ints) -> ints = rec_test(wr_le16(wr_le16(base_1440(s), 19, 5760), 24, 36), 17, 512, 0);
fn t_a19(s:ints) -> ints = rec_test(ints_set(base_1440(s), 21, 249), 18, 512, 0);
fn t_a20(s:ints) -> ints = rec_test(ints_set(base_1440(s), 21, 253), 19, 512, 0);
fn t_a21(s:ints) -> ints = rec_test(ints_set(base_1440(s), 21, 255), 20, 512, 0);
fn t_a22(s:ints) -> ints = rec_test(wr_le16(wr_le16(base_1440(s), 24, 1), 26, 1), 21, 512, 0);

// Group B: 22 negative / rejection cases
fn t_b23(s:ints) -> ints = rec_test(base_1440(s), 22, 0, 1);
fn t_b24(s:ints) -> ints = rec_test(base_1440(s), 23, 511, 1);
fn t_b25(s:ints) -> ints = rec_test(ints_set(base_1440(s), 0, 144), 24, 512, 2);
fn t_b26(s:ints) -> ints = rec_test(ints_set(base_1440(s), 2, 0), 25, 512, 2);
fn t_b27(s:ints) -> ints = rec_test(ints_set(base_1440(s), 3, 0), 26, 512, 3);
fn t_b28(s:ints) -> ints = rec_test(ints_set(base_1440(s), 10, 127), 27, 512, 3);
fn t_b29(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 11, 256), 28, 512, 4);
fn t_b30(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 11, 1024), 29, 512, 4);
fn t_b31(s:ints) -> ints = rec_test(ints_set(base_1440(s), 13, 0), 30, 512, 5);
fn t_b32(s:ints) -> ints = rec_test(ints_set(base_1440(s), 13, 3), 31, 512, 5);
fn t_b33(s:ints) -> ints = rec_test(ints_set(base_1440(s), 13, 16), 32, 512, 5);
fn t_b34(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 14, 0), 33, 512, 6);
fn t_b35(s:ints) -> ints = rec_test(ints_set(base_1440(s), 16, 0), 34, 512, 7);
fn t_b36(s:ints) -> ints = rec_test(ints_set(base_1440(s), 16, 3), 35, 512, 7);
fn t_b37(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 17, 15), 36, 512, 8);
fn t_b38(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 17, 225), 37, 512, 8);
fn t_b39(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 19, 1000), 38, 512, 9);
fn t_b40(s:ints) -> ints = rec_test(ints_set(base_1440(s), 21, 241), 39, 512, 10);
fn t_b41(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 22, 0), 40, 512, 11);
fn t_b42(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 24, 37), 41, 512, 12);
fn t_b43(s:ints) -> ints = rec_test(wr_le16(base_1440(s), 26, 3), 42, 512, 13);
fn t_b44(s:ints) -> ints = rec_test(ints_set(base_1440(s), 511, 171), 43, 512, 14);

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
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 5654084);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
