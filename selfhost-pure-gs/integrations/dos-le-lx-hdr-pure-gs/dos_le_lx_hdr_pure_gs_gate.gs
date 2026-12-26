// OS/2 & DOS4GW Linear Executable ("LE"/"LX") 196-byte header (0x00..0xC3)
// & page/object table bounds validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = truncated header (< 196 bytes)
//   2  = header byte out of range (0..255)
//   3  = invalid magic (not "LE" = 0x4C 0x45 or "LX" = 0x4C 0x58)
//   4  = invalid byte_order (expected 0=LE or 1=BE)
//   5  = invalid word_order (expected 0=LE or 1=BE)
//   6  = non-zero format_level (0x04..0x07)
//   7  = invalid cpu_type (0x08..0x09: expected 1..5, 0x20, or 0x40)
//   8  = invalid os_type (0x0A..0x0B: expected 1..4)
//   9  = invalid page_size (0x28..0x2B: expected power of 2 in 512..65536)
//   10 = invalid num_pages (0x14..0x17: expected >= 1, no bit-31 overflow)
//   11 = invalid obj_table_off (0x40..0x43: expected >= 196, no bit-31 overflow)
//   12 = invalid obj_count (0x44..0x47: expected >= 1, no bit-31 overflow)
//   13 = object table exceeds buf_len (obj_table_off + obj_count * 24 > buf_len)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn rng_step(s:ints, i:int) -> ints =
  (r(s, 1026) == 1) ? s : ((r(s, i) < 0 || r(s, i) > 255) ? set_err(s, 2) : s);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;
fn le32_ok(s:ints, off:int) -> int = (r(s, off + 3) < 128) ? 1 : 0;
fn le32_nz(s:ints, off:int) -> int =
  (r(s, off) + r(s, off + 1) + r(s, off + 2) + r(s, off + 3) > 0) ? 1 : 0;
fn le32_val(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + r(s, off + 3) * 16777216;

fn chk_obj_bounds(s:ints, blen:int, off:int, cnt:int) -> ints =
  (off >= blen) ? set_err(s, 13) :
  ((cnt > ((blen - off) / 24)) ? set_err(s, 13) : set_ok(s));

fn chk_obj_cnt(s:ints, blen:int) -> ints =
  (le32_ok(s, 68) == 0 || le32_nz(s, 68) == 0) ? set_err(s, 12) :
  chk_obj_bounds(s, blen, le32_val(s, 64), le32_val(s, 68));

fn chk_obj_off(s:ints, blen:int) -> ints =
  (le32_ok(s, 64) == 0 || le32_val(s, 64) < 196) ? set_err(s, 11) : chk_obj_cnt(s, blen);

fn chk_num_pages(s:ints, blen:int) -> ints =
  (le32_ok(s, 20) == 0 || le32_nz(s, 20) == 0) ? set_err(s, 10) : chk_obj_off(s, blen);

fn page_sz_ok(s:ints) -> int =
  (r(s, 43) != 0) ? 0 :
  ((r(s, 42) == 1 && r(s, 41) == 0 && r(s, 40) == 0) ? 1 :
   ((r(s, 42) != 0 || r(s, 40) != 0) ? 0 :
    ((r(s, 41) == 2 || r(s, 41) == 4 || r(s, 41) == 8 || r(s, 41) == 16 ||
      r(s, 41) == 32 || r(s, 41) == 64 || r(s, 41) == 128) ? 1 : 0)));

fn chk_page_sz(s:ints, blen:int) -> ints =
  (page_sz_ok(s) == 0) ? set_err(s, 9) : chk_num_pages(s, blen);

fn os_ok(v:int) -> int = (v >= 1 && v <= 4) ? 1 : 0;
fn chk_os(s:ints, blen:int) -> ints =
  (os_ok(le16(s, 10)) == 0) ? set_err(s, 8) : chk_page_sz(s, blen);

fn cpu_ok(v:int) -> int = ((v >= 1 && v <= 5) || v == 32 || v == 64) ? 1 : 0;
fn chk_cpu(s:ints, blen:int) -> ints =
  (cpu_ok(le16(s, 8)) == 0) ? set_err(s, 7) : chk_os(s, blen);

fn chk_fmt_lvl(s:ints, blen:int) -> ints =
  (le32_nz(s, 4) == 1) ? set_err(s, 6) : chk_cpu(s, blen);

fn chk_word_ord(s:ints, blen:int) -> ints =
  (r(s, 3) > 1) ? set_err(s, 5) : chk_fmt_lvl(s, blen);

fn chk_byte_ord(s:ints, blen:int) -> ints =
  (r(s, 2) > 1) ? set_err(s, 4) : chk_word_ord(s, blen);

fn magic_ok(s:ints) -> int =
  (r(s, 0) == 76 && (r(s, 1) == 69 || r(s, 1) == 88)) ? 1 : 0;

fn chk_magic(s:ints, blen:int) -> ints =
  (magic_ok(s) == 0) ? set_err(s, 3) : chk_byte_ord(s, blen);

fn after_rng(s:ints, blen:int) -> ints =
  (r(s, 1026) == 1) ? s : chk_magic(s, blen);

fn parse_lelx(s:ints, blen:int) -> ints =
  (blen < 196) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) :
  after_rng(iterate(rng_step, 196, w(w(w(s, 1024, 0), 1025, 0), 1026, 0)), blen);

// Builders for valid 196-byte LE/LX headers (strictly linear s:ints)
fn put_le32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn seed_a(s:ints) -> ints =
  w(w(w(w(clr_range(s, 196), 0, 76), 1, 69), 8, 3), 10, 1);

fn seed_le(s:ints) -> ints =
  put_le32(put_le32(put_le32(put_le32(seed_a(s), 20, 4, 0, 0, 0), 40, 0, 16, 0, 0), 64, 196, 0, 0, 0), 68, 2, 0, 0, 0);

fn seed_lx(s:ints) -> ints = w(seed_le(s), 1, 88);

fn rec_ok(s:ints, tid:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);

fn rec_err(s:ints, tid:int, rc:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_lelx(seed_le(s), 244), 0);
fn t01(s:ints) -> ints = rec_ok(parse_lelx(seed_lx(s), 244), 1);
fn t02(s:ints) -> ints = rec_ok(parse_lelx(w(w(seed_le(s), 2, 1), 3, 1), 244), 2);
fn t03(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 8, 1), 244), 3);
fn t04(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 8, 5), 244), 4);
fn t05(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 8, 32), 244), 5);
fn t06(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 8, 64), 244), 6);
fn t07(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 10, 2), 244), 7);
fn t08(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 10, 3), 244), 8);
fn t09(s:ints) -> ints = rec_ok(parse_lelx(w(seed_le(s), 10, 4), 244), 9);
fn t10(s:ints) -> ints = rec_ok(parse_lelx(put_le32(seed_le(s), 40, 0, 2, 0, 0), 244), 10);
fn t11(s:ints) -> ints = rec_ok(parse_lelx(put_le32(seed_le(s), 40, 0, 128, 0, 0), 244), 11);
fn t12(s:ints) -> ints = rec_ok(parse_lelx(put_le32(seed_le(s), 40, 0, 0, 1, 0), 244), 12);
fn t13(s:ints) -> ints = rec_ok(parse_lelx(put_le32(put_le32(seed_lx(s), 64, 0, 1, 0, 0), 68, 4, 0, 0, 0), 4096), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_lelx(seed_le(s), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_lelx(seed_le(s), 128), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_lelx(seed_le(s), 195), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_lelx(seed_le(s), -1), 17, 1);
// Byte out of range (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 0, 256), 244), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 10, -1), 244), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 195, 300), 244), 20, 2);
// Invalid magic (rc=3)
fn t21(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 0, 77), 244), 21, 3);
fn t22(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 1, 90), 244), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 1, 69 + 1), 244), 23, 3);
// Invalid byte_order (rc=4)
fn t24(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 2, 2), 244), 24, 4);
fn t25(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 2, 255), 244), 25, 4);
// Invalid word_order (rc=5)
fn t26(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 3, 2), 244), 26, 5);
fn t27(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 3, 128), 244), 27, 5);
// Non-zero format_level (rc=6)
fn t28(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 4, 1), 244), 28, 6);
fn t29(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 7, 1), 244), 29, 6);
// Invalid cpu_type (rc=7)
fn t30(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 8, 0), 244), 30, 7);
fn t31(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 8, 6), 244), 31, 7);
fn t32(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 8, 33), 244), 32, 7);
// Invalid os_type (rc=8)
fn t33(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 10, 0), 244), 33, 8);
fn t34(s:ints) -> ints = rec_err(parse_lelx(w(seed_le(s), 10, 5), 244), 34, 8);
// Invalid page_size (rc=9)
fn t35(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 40, 0, 0, 0, 0), 244), 35, 9);
fn t36(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 40, 0, 1, 0, 0), 244), 36, 9);
fn t37(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 40, 0, 3, 0, 0), 244), 37, 9);
fn t38(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 40, 0, 0, 2, 0), 244), 38, 9);
// Invalid num_pages (rc=10)
fn t39(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 20, 0, 0, 0, 0), 244), 39, 10);
fn t40(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 20, 1, 0, 0, 128), 244), 40, 10);
// Invalid obj_table_off (rc=11)
fn t41(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 64, 195, 0, 0, 0), 244), 41, 11);
// Invalid obj_count (rc=12)
fn t42(s:ints) -> ints = rec_err(parse_lelx(put_le32(seed_le(s), 68, 0, 0, 0, 0), 244), 42, 12);
// Object table exceeds buf_len (rc=13)
fn t43(s:ints) -> ints = rec_err(parse_lelx(seed_le(s), 243), 43, 13);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1279610968);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
