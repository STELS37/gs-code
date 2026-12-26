// UPS binary patch ("UPS1") header, VLQ source/target sizes,
// XOR hunk stream & 12-byte CRC32 footer validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated (< 18 bytes: missing magic, header VLQs, or 12-byte footer)
//   2 = invalid magic (not "UPS1" = 0x55 0x50 0x53 0x31)
//   3 = byte out of range (0..255)
//   4 = truncated / malformed VLQ before 12-byte footer
//   5 = VLQ overflow (bit-31 guard)
//   6 = hunk offset or XOR byte exceeds max(input_size, output_size)
//   7 = missing 0x00 hunk terminator before 12-byte footer
//   8 = empty hunk (immediate 0x00 with zero XOR bytes)
//   9 = stream exceeded flat iteration step limit

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn inc_pos(s:ints) -> ints = w(s, 1027, r(s, 1027) + 1);
fn inc_hoff(s:ints) -> ints = w(s, 1030, r(s, 1030) + 1);
fn inc_hcnt(s:ints) -> ints = w(s, 1035, r(s, 1035) + 1);
fn inc_xor(s:ints) -> ints = w(s, 1036, r(s, 1036) + 1);
fn inc_vlen(s:ints) -> ints = w(s, 1034, r(s, 1034) + 1);
fn upd_vval(s:ints, digit:int) -> ints = w(s, 1032, r(s, 1032) + digit * r(s, 1033) + r(s, 1033) * 128);
fn upd_vshift(s:ints) -> ints = w(s, 1033, r(s, 1033) * 128);
fn add_hoff(s:ints, val:int) -> ints = w(s, 1030, r(s, 1030) + val);
fn set_max_sz(s:ints, val:int) -> ints = w(s, 1029, (r(s, 1037) >= val) ? r(s, 1037) : val);
fn reset_vlq(s:ints) -> ints = w(w(w(s, 1032, 0), 1033, 1), 1034, 0);

fn rng_step(s:ints, i:int) -> ints =
  (r(s, 1026) == 1) ? s : ((r(s, i) < 0 || r(s, i) > 255) ? set_err(s, 3) : s);

fn magic_ok(s:ints) -> int =
  (r(s, 0) == 85 && r(s, 1) == 80 && r(s, 2) == 83 && r(s, 3) == 49) ? 1 : 0;

fn finish_in_vlq(s:ints, val:int) -> ints =
  reset_vlq(w(inc_pos(w(s, 1037, val)), 1031, 1));

fn finish_out_vlq(s:ints, val:int) -> ints =
  reset_vlq(w(inc_pos(set_max_sz(w(s, 1038, val), val)), 1031, 2));

fn finish_rel_vlq(s:ints, val:int) -> ints =
  (val > (r(s, 1029) - r(s, 1030))) ? set_err(s, 6) :
  reset_vlq(w(w(inc_pos(add_hoff(s, val)), 1031, 3), 1036, 0));

fn vlq_term(s:ints, val:int) -> ints =
  (r(s, 1031) == 0) ? finish_in_vlq(s, val) :
  ((r(s, 1031) == 1) ? finish_out_vlq(s, val) : finish_rel_vlq(s, val));

fn vlq_cont(s:ints, digit:int) -> ints =
  inc_pos(inc_vlen(upd_vshift(upd_vval(s, digit))));

fn vlq_byte(s:ints, b:int) -> ints =
  (r(s, 1034) >= 4) ? set_err(s, 5) :
  ((r(s, 1034) == 3 && b < 128) ? set_err(s, 5) :
   ((b >= 128) ? vlq_term(s, r(s, 1032) + (b - 128) * r(s, 1033)) : vlq_cont(s, b)));

fn step_vlq(s:ints) -> ints =
  (r(s, 1027) >= r(s, 1028)) ?
    ((r(s, 1031) == 2 && r(s, 1034) == 0 && r(s, 1027) == r(s, 1028)) ? set_ok(s) : set_err(s, 4)) :
    vlq_byte(s, r(s, r(s, 1027)));

fn step_xor_zero(s:ints) -> ints =
  (r(s, 1036) == 0) ? set_err(s, 8) :
  reset_vlq(w(inc_pos(inc_hcnt(inc_hoff(s))), 1031, 2));

fn step_xor_nz(s:ints) -> ints =
  (r(s, 1030) >= r(s, 1029)) ? set_err(s, 6) :
  inc_pos(inc_xor(inc_hoff(s)));

fn step_xor(s:ints) -> ints =
  (r(s, 1027) >= r(s, 1028)) ? set_err(s, 7) :
  ((r(s, r(s, 1027)) == 0) ? step_xor_zero(s) : step_xor_nz(s));

fn stream_step(s:ints, i:int) -> ints =
  (r(s, 1026) == 1) ? s : ((r(s, 1031) == 3) ? step_xor(s) : step_vlq(s));

fn after_walk(s:ints) -> ints =
  (r(s, 1026) == 1) ? s : set_err(s, 9);

fn init_walk(s:ints, blen:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s, 1027, 4), 1028, blen - 12), 1029, 0), 1030, 0), 1031, 0), 1032, 0), 1033, 1), 1034, 0), 1035, 0), 1036, 0), 1037, 0);

fn after_magic(s:ints, blen:int) -> ints =
  (magic_ok(s) == 0) ? set_err(s, 2) : after_walk(iterate(stream_step, 96, init_walk(s, blen)));

fn after_rng(s:ints, blen:int) -> ints =
  (r(s, 1026) == 1) ? s : after_magic(s, blen);

fn parse_ups(s:ints, blen:int) -> ints =
  (blen < 18) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) :
  after_rng(iterate(rng_step, blen, w(w(w(s, 1024, 0), 1025, 0), 1026, 0)), blen);

// Builders for test vectors (strictly linear s:ints, shallow nesting)
fn seed_ups(s:ints) -> ints =
  w(w(w(w(clr_range(s, 80), 0, 85), 1, 80), 2, 83), 3, 49);

fn put_crc_a(s:ints, off:int) -> ints =
  w(w(w(w(w(w(s, off, 1), off + 1, 2), off + 2, 3), off + 3, 4), off + 4, 5), off + 5, 6);

fn put_crc_b(s:ints, off:int) -> ints =
  w(w(w(w(w(w(s, off + 6, 7), off + 7, 8), off + 8, 9), off + 9, 10), off + 10, 11), off + 11, 12);

fn put_crc_footer(s:ints, off:int) -> ints =
  put_crc_b(put_crc_a(s, off), off);

fn p_empty(s:ints) -> ints =
  put_crc_footer(w(w(seed_ups(s), 4, 128), 5, 128), 6);

fn p_hdr16(s:ints) -> ints =
  w(w(seed_ups(s), 4, 144), 5, 144);

fn put4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn rec_ok(s:ints, tid:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);

fn rec_err(s:ints, tid:int, rc:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_ups(p_empty(s), 18), 0);
fn t01(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(p_hdr16(s), 6), 18), 1);
fn t02(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(w(w(p_hdr16(s), 6, 128), 7, 170), 8, 0), 9), 21), 2);
fn t03(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(put4(p_hdr16(s), 6, 130, 1, 2, 3), 10, 0), 11), 23), 3);
fn t04(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(w(w(put4(p_hdr16(s), 6, 129, 85, 0, 130), 10, 102), 11, 119), 12, 0), 13), 25), 4);
fn t05(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(put4(seed_ups(s), 4, 132, 144, 140, 255), 8, 0), 9), 21), 5);
fn t06(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(put4(seed_ups(s), 4, 144, 132, 143, 255), 8, 0), 9), 21), 6);
fn t07(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(put4(seed_ups(s), 4, 0, 128, 0, 128), 8), 20), 7);
fn t08(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(put4(put4(seed_ups(s), 4, 127, 128, 127, 128), 8, 0, 128, 42, 0), 12), 24), 8);
fn t09(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(put4(seed_ups(s), 4, 0, 0, 128, 128), 8), 20), 9);
fn t10_fill(s:ints, i:int) -> ints = w(s, 7 + i, 1 + i);
fn t10(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(iterate(t10_fill, 16, w(p_hdr16(s), 6, 128)), 23, 0), 24), 36), 10);
fn t11_crc(s:ints, i:int) -> ints = w(s, 6 + i, 255);
fn t11(s:ints) -> ints = rec_ok(parse_ups(iterate(t11_crc, 12, p_hdr16(s)), 18), 11);
fn t12(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(w(w(p_hdr16(s), 6, 143), 7, 1), 8, 0), 9), 21), 12);
fn t13(s:ints) -> ints = rec_ok(parse_ups(put_crc_footer(w(put4(seed_ups(s), 4, 0, 0, 0, 129), 8, 129), 9), 21), 13);

// 30 negative tests (14..43)
fn t14(s:ints) -> ints = rec_err(parse_ups(p_empty(s), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_ups(p_empty(s), 3), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_ups(p_empty(s), 17), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_ups(p_empty(s), -1), 17, 1);

fn t18(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 0, 66), 18), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 1, 81), 18), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 2, 84), 18), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 3, 50), 18), 21, 2);
fn t22(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 3, 48), 18), 22, 2);

fn t23(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 4, 256), 18), 23, 3);
fn t24(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 5, -1), 18), 24, 3);
fn t25(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 17, 300), 18), 25, 3);
fn t26(s:ints) -> ints = rec_err(parse_ups(w(p_empty(s), 10, -2), 18), 26, 3);

fn t27(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(seed_ups(s), 4, 1), 5, 2), 6), 18), 27, 4);
fn t28(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(seed_ups(s), 4, 128), 5, 1), 6), 18), 28, 4);
fn t29(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(p_hdr16(s), 6, 1), 7), 19), 29, 4);
fn t30(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(p_hdr16(s), 6, 1), 7, 2), 8), 20), 30, 4);

fn t31(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(put4(seed_ups(s), 4, 0, 0, 0, 0), 8, 128), 9), 21), 31, 5);
fn t32(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(put4(seed_ups(s), 4, 0, 0, 0, 0), 8), 20), 32, 5);
fn t33(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(put4(seed_ups(s), 4, 128, 0, 0, 0), 8, 0), 9, 128), 10), 22), 33, 5);
fn t34(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(put4(p_hdr16(s), 6, 0, 0, 0, 0), 10), 22), 34, 5);

fn t35(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(w(p_hdr16(s), 6, 145), 7, 1), 8, 0), 9), 21), 35, 6);
fn t36(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(put4(p_hdr16(s), 6, 143, 1, 2, 0), 10), 22), 36, 6);
fn t37(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(put4(seed_ups(s), 4, 128, 128, 129, 1), 8, 0), 9), 21), 37, 6);
fn t38(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(put4(seed_ups(s), 4, 129, 129, 128, 1), 8, 2), 9, 0), 10), 22), 38, 6);

fn t39(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(p_hdr16(s), 6, 128), 7, 170), 8), 20), 39, 7);
fn t40(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(p_hdr16(s), 6, 128), 7), 19), 40, 7);
fn t41(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(w(p_hdr16(s), 6, 128), 7, 1), 8, 2), 9), 21), 41, 7);

fn t42(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(p_hdr16(s), 6, 128), 7, 0), 8), 20), 42, 8);
fn t43(s:ints) -> ints = rec_err(parse_ups(put_crc_footer(w(w(put4(p_hdr16(s), 6, 128, 1, 0, 128), 10, 0), 11, 0), 12), 24), 43, 8);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1431327537);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
