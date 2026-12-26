// PlayStation 1 PSF1 (.psf / .minipsf) "PSF\x01" 16-byte header,
// overflow-safe bounds & optional trailing [TAG] 5-byte marker validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated header (< 16 bytes)
//   2 = invalid magic (not "PSF\x01" = 0x50 0x53 0x46 0x01)
//   3 = header byte out of range (0..255)
//   4 = zero compressed_size
//   5 = overflow or 16 + reserved_size + compressed_size > buf_len
//   6 = truncated trailing tag marker (1..4 trailing bytes)
//   7 = invalid trailing [TAG] marker

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn rng_step(s:ints, i:int) -> ints =
  (r(s, 1026) == 1) ? s : ((r(s, i) < 0 || r(s, i) > 255) ? set_err(s, 3) : s);

fn magic_ok(s:ints) -> int =
  (r(s, 0) == 80 && r(s, 1) == 83 && r(s, 2) == 70 && r(s, 3) == 1) ? 1 : 0;

fn tag_ok(s:ints, off:int) -> int =
  (r(s, off) == 91 && r(s, off + 1) == 84 && r(s, off + 2) == 65 && r(s, off + 3) == 71 && r(s, off + 4) == 93) ? 1 : 0;

// 16-bit limb helpers to avoid any signed i32 bit-31 overflow
fn r_lo(s:ints) -> int = r(s, 4) + r(s, 5) * 256;
fn r_hi(s:ints) -> int = r(s, 6) + r(s, 7) * 256;
fn c_lo(s:ints) -> int = r(s, 8) + r(s, 9) * 256;
fn c_hi(s:ints) -> int = r(s, 10) + r(s, 11) * 256;

fn sum_lo_raw(s:ints) -> int = 16 + r_lo(s) + c_lo(s);
fn sum_lo(s:ints) -> int = sum_lo_raw(s) % 65536;
fn sum_hi(s:ints) -> int = r_hi(s) + c_hi(s) + (sum_lo_raw(s) / 65536);

fn bounds_ok(s:ints, blen:int) -> int =
  (sum_hi(s) >= 32768) ? 0 :
  ((sum_hi(s) < (blen / 65536)) ? 1 :
   ((sum_hi(s) == (blen / 65536) && sum_lo(s) <= (blen % 65536)) ? 1 : 0));

fn end_off(s:ints) -> int = sum_hi(s) * 65536 + sum_lo(s);

fn chk_tag(s:ints, off:int, trailing:int) -> ints =
  (trailing == 0) ? set_ok(s) :
  ((trailing < 5) ? set_err(s, 6) :
   ((tag_ok(s, off) == 1) ? set_ok(s) : set_err(s, 7)));

fn chk_bounds(s:ints, blen:int) -> ints =
  (bounds_ok(s, blen) == 0) ? set_err(s, 5) : chk_tag(s, end_off(s), blen - end_off(s));

fn chk_comp(s:ints, blen:int) -> ints =
  (c_lo(s) + c_hi(s) == 0) ? set_err(s, 4) : chk_bounds(s, blen);

fn chk_magic(s:ints, blen:int) -> ints =
  (magic_ok(s) == 0) ? set_err(s, 2) : chk_comp(s, blen);

fn after_rng(s:ints, blen:int) -> ints =
  (r(s, 1026) == 1) ? s : chk_magic(s, blen);

fn parse_psf1(s:ints, blen:int) -> ints =
  (blen < 16) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) :
  after_rng(iterate(rng_step, 16, w(w(w(s, 1024, 0), 1025, 0), 1026, 0)), blen);

// Builders for test vectors (strictly linear s:ints)
fn set_le32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn set_tag(s:ints, off:int) -> ints =
  w(w(w(w(w(s, off, 91), off + 1, 84), off + 2, 65), off + 3, 71), off + 4, 93);

fn seed_psf(s:ints) -> ints =
  w(w(w(w(w(clr_range(s, 64), 0, 80), 1, 83), 2, 70), 3, 1), 8, 1);

fn rec_ok(s:ints, tid:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);

fn rec_err(s:ints, tid:int, rc:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_psf1(seed_psf(s), 17), 0);
fn t01(s:ints) -> ints = rec_ok(parse_psf1(set_le32(set_le32(seed_psf(s), 4, 4, 0, 0, 0), 8, 8, 0, 0, 0), 28), 1);
fn t02(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 12, 222, 173, 190, 239), 17), 2);
fn t03(s:ints) -> ints = rec_ok(parse_psf1(set_tag(set_le32(seed_psf(s), 8, 4, 0, 0, 0), 20), 25), 3);
fn t04(s:ints) -> ints = rec_ok(parse_psf1(set_tag(set_le32(seed_psf(s), 8, 4, 0, 0, 0), 20), 36), 4);
fn t05(s:ints) -> ints = rec_ok(parse_psf1(set_tag(set_le32(set_le32(seed_psf(s), 4, 8, 0, 0, 0), 8, 12, 0, 0, 0), 36), 41), 5);
fn t06(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 4, 0, 1, 0, 0), 273), 6);
fn t07(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 8, 0, 1, 0, 0), 272), 7);
fn t08(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 12, 255, 255, 255, 255), 17), 8);
fn t09(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 12, 0, 0, 0, 128), 17), 9);
fn t10(s:ints) -> ints = rec_ok(parse_psf1(set_tag(set_le32(seed_psf(s), 4, 16, 0, 0, 0), 33), 38), 10);
fn t11(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 4, 1, 0, 0, 0), 18), 11);
fn t12(s:ints) -> ints = rec_ok(parse_psf1(set_tag(set_le32(seed_psf(s), 8, 20, 0, 0, 0), 36), 41), 12);
fn t13(s:ints) -> ints = rec_ok(parse_psf1(set_le32(seed_psf(s), 8, 1, 0, 1, 0), 65553), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_psf1(seed_psf(s), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_psf1(seed_psf(s), 1), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_psf1(seed_psf(s), 15), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_psf1(seed_psf(s), -1), 17, 1);
// Invalid magic (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 0, 81), 17), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 1, 84), 17), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 2, 71), 17), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 3, 2), 17), 21, 2);
fn t22(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 3, 0), 17), 22, 2);
fn t23(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 3, 33), 17), 23, 2);
// Header byte out of range (rc=3)
fn t24(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 4, 256), 17), 24, 3);
fn t25(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 8, -1), 17), 25, 3);
fn t26(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 15, -1), 17), 26, 3);
fn t27(s:ints) -> ints = rec_err(parse_psf1(w(seed_psf(s), 12, 256), 17), 27, 3);
// Zero compressed_size (rc=4)
fn t28(s:ints) -> ints = rec_err(parse_psf1(set_le32(seed_psf(s), 8, 0, 0, 0, 0), 16), 28, 4);
fn t29(s:ints) -> ints = rec_err(parse_psf1(set_le32(set_le32(seed_psf(s), 4, 4, 0, 0, 0), 8, 0, 0, 0, 0), 20), 29, 4);
// Overflow / out of bounds (rc=5)
fn t30(s:ints) -> ints = rec_err(parse_psf1(set_le32(seed_psf(s), 8, 4, 0, 0, 0), 19), 30, 5);
fn t31(s:ints) -> ints = rec_err(parse_psf1(set_le32(seed_psf(s), 4, 10, 0, 0, 0), 26), 31, 5);
fn t32(s:ints) -> ints = rec_err(parse_psf1(set_le32(seed_psf(s), 4, 0, 0, 0, 128), 100), 32, 5);
fn t33(s:ints) -> ints = rec_err(parse_psf1(set_le32(seed_psf(s), 8, 0, 0, 0, 128), 100), 33, 5);
fn t34(s:ints) -> ints = rec_err(parse_psf1(set_le32(seed_psf(s), 4, 255, 255, 255, 255), 100), 34, 5);
fn t35(s:ints) -> ints = rec_err(parse_psf1(set_le32(set_le32(seed_psf(s), 4, 255, 255, 255, 127), 8, 255, 255, 255, 127), 100), 35, 5);
fn t36(s:ints) -> ints = rec_err(parse_psf1(set_le32(set_le32(seed_psf(s), 4, 0, 0, 255, 255), 8, 0, 0, 1, 0), 100), 36, 5);
// Truncated trailing tag marker (rc=6)
fn t37(s:ints) -> ints = rec_err(parse_psf1(seed_psf(s), 18), 37, 6);
fn t38(s:ints) -> ints = rec_err(parse_psf1(seed_psf(s), 21), 38, 6);
// Invalid trailing [TAG] marker (rc=7)
fn t39(s:ints) -> ints = rec_err(parse_psf1(w(set_tag(seed_psf(s), 17), 17, 40), 22), 39, 7);
fn t40(s:ints) -> ints = rec_err(parse_psf1(w(set_tag(seed_psf(s), 17), 18, 116), 22), 40, 7);
fn t41(s:ints) -> ints = rec_err(parse_psf1(w(set_tag(seed_psf(s), 17), 19, 88), 22), 41, 7);
fn t42(s:ints) -> ints = rec_err(parse_psf1(w(set_tag(seed_psf(s), 17), 20, 90), 22), 42, 7);
fn t43(s:ints) -> ints = rec_err(parse_psf1(w(set_tag(seed_psf(s), 17), 21, 125), 22), 43, 7);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1347634737);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
