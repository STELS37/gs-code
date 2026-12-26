// Mattel Intellivision (.rom) Intellicart / Cuttle Cart 3 header & segment table validator (Pure-GS zero-libc S1)
// Header (5 bytes):
//   0x00: magic (0xA8 Intellicart or 0x61 CC3)
//   0x01: inverted_magic (255 - magic)
//   0x02: segment_count (1..32)
//   0x03: rom_adj (0..255)
//   0x04: header checksum ((b0 + b1 + b2 + b3) % 256)
// Segment table (2 bytes per segment starting at offset 5):
//   {start_256, end_256} in 0..255, start_256 <= end_256
// Payload bounds:
//   Each segment requires (end_256 - start_256 + 1) * 512 bytes (256 * 2),
//   plus a trailing 2-byte CRC-16 slot at end of file.
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = truncated header (< 5 bytes)
//   2  = bad magic (not 0xA8 or 0x61)
//   3  = inverted_magic mismatch
//   4  = invalid segment_count (not 1..32)
//   5  = header checksum mismatch
//   6  = segment table or trailing 2-byte CRC-16 truncated
//   7  = inverted segment range (start_256 > end_256)
//   8  = descriptor byte out of range (0..255)
//   9  = segment payload out of bounds
//   10 = total payload size mismatch / trailing bytes

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn byte_ok(v:int) -> int = (v >= 0 && v <= 255) ? 1 : 0;
fn hdr_cksum(s:ints) -> int = (r(s, 0) + r(s, 1) + r(s, 2) + r(s, 3)) % 256;

fn seg_add(s:ints, sz:int) -> ints = (sz > r(s, 1029) - r(s, 1030)) ? set_err(s, 9) : w(s, 1030, r(s, 1030) + sz);
fn seg_pair(s:ints, st:int, en:int) -> ints = (byte_ok(st) == 0 || byte_ok(en) == 0) ? set_err(s, 8) : ((st > en) ? set_err(s, 7) : seg_add(s, (en - st + 1) * 512));
fn walk_step(s:ints, i:int) -> ints = (r(s, 1026) == 1 || i >= r(s, 1027)) ? s : seg_pair(s, r(s, 5 + i * 2), r(s, 6 + i * 2));
fn finish_walk(s:ints) -> ints = (r(s, 1026) == 1) ? s : ((r(s, 1030) != r(s, 1029)) ? set_err(s, 10) : set_ok(s));

fn init_walk(s:ints, nseg:int, avail:int) -> ints = w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, nseg), 1029, avail), 1030, 0);
fn run_walk(s:ints, blen:int, nseg:int) -> ints = finish_walk(iterate(walk_step, 32, init_walk(s, nseg, blen - (5 + nseg * 2 + 2))));

fn chk_tbl(s:ints, blen:int, nseg:int) -> ints = (5 + nseg * 2 + 2 > blen) ? set_err(s, 6) : run_walk(s, blen, nseg);
fn chk_cksum(s:ints, blen:int) -> ints = (r(s, 4) != hdr_cksum(s)) ? set_err(s, 5) : chk_tbl(s, blen, r(s, 2));
fn chk_nseg(s:ints, blen:int) -> ints = (r(s, 2) < 1 || r(s, 2) > 32) ? set_err(s, 4) : chk_cksum(s, blen);
fn chk_inv(s:ints, blen:int) -> ints = (r(s, 1) != 255 - r(s, 0)) ? set_err(s, 3) : chk_nseg(s, blen);
fn chk_magic(s:ints, blen:int) -> ints = (r(s, 0) != 168 && r(s, 0) != 97) ? set_err(s, 2) : chk_inv(s, blen);
fn parse_intv(s:ints, blen:int) -> ints = (blen < 5) ? set_err(s, 1) : chk_magic(s, blen);

// Builders
fn put_hdr(s:ints, mag:int, nseg:int, adj:int) -> ints = w(w(w(w(w(clr_range(s, 128), 0, mag), 1, 255 - mag), 2, nseg), 3, adj), 4, (255 + nseg + adj) % 256);
fn put_seg(s:ints, idx:int, st:int, en:int) -> ints = w(w(s, 5 + idx * 2, st), 6 + idx * 2, en);

fn seed_1(s:ints, mag:int, st:int, en:int) -> ints = put_seg(put_hdr(s, mag, 1, 0), 0, st, en);
fn seed_2(s:ints) -> ints = put_seg(put_seg(put_hdr(s, 168, 2, 0), 0, 80, 81), 1, 160, 162);
fn seed_4(s:ints) -> ints = put_seg(put_seg(put_seg(put_seg(put_hdr(s, 97, 4, 1), 0, 0, 0), 1, 16, 17), 2, 32, 33), 3, 255, 255);

fn fill_seg32(s:ints, i:int) -> ints = put_seg(s, i, i, i);
fn seed_32(s:ints) -> ints = iterate(fill_seg32, 32, put_hdr(s, 168, 32, 0));

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 168, 80, 80), 521), 0);
fn t01(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 97, 80, 80), 521), 1);
fn t02(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 168, 0, 0), 521), 2);
fn t03(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 168, 255, 255), 521), 3);
fn t04(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 168, 80, 81), 1033), 4);
fn t05(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 97, 0, 15), 8201), 5);
fn t06(s:ints) -> ints = rec_ok(parse_intv(seed_1(s, 168, 0, 255), 131081), 6);
fn t07(s:ints) -> ints = rec_ok(parse_intv(seed_2(s), 2571), 7);
fn t08(s:ints) -> ints = rec_ok(parse_intv(seed_4(s), 3087), 8);
fn t09(s:ints) -> ints = rec_ok(parse_intv(seed_32(s), 16455), 9);
fn t10(s:ints) -> ints = rec_ok(parse_intv(put_seg(put_hdr(s, 168, 1, 1), 0, 16, 16), 521), 10);
fn t11(s:ints) -> ints = rec_ok(parse_intv(put_seg(put_hdr(s, 168, 1, 255), 0, 16, 16), 521), 11);
fn t12(s:ints) -> ints = rec_ok(parse_intv(put_seg(put_hdr(s, 97, 1, 128), 0, 100, 103), 2057), 12);
fn t13(s:ints) -> ints = rec_ok(parse_intv(put_seg(put_seg(put_hdr(s, 97, 2, 7), 0, 0, 0), 1, 255, 255), 1035), 13);

// 30 negative tests (14..43)
// Truncated header (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), -1), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 0), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 1), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 4), 17, 1);
// Bad magic (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 0, 0), 521), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 0, 167), 521), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 0, 96), 521), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 0, 255), 521), 21, 2);
// Inverted magic mismatch (rc=3)
fn t22(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 1, 86), 521), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 97, 80, 80), 1, 0), 521), 23, 3);
fn t24(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 1, 168), 521), 24, 3);
// Invalid segment_count (rc=4)
fn t25(s:ints) -> ints = rec_err(parse_intv(put_hdr(s, 168, 0, 0), 64), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_intv(put_hdr(s, 168, 33, 0), 1024), 26, 4);
fn t27(s:ints) -> ints = rec_err(parse_intv(put_hdr(s, 97, 255, 0), 4096), 27, 4);
// Header checksum mismatch (rc=5)
fn t28(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 168, 80, 80), 4, 1), 521), 28, 5);
fn t29(s:ints) -> ints = rec_err(parse_intv(w(seed_1(s, 97, 80, 80), 4, 255), 521), 29, 5);
// Truncated segment table or CRC-16 slot (rc=6)
fn t30(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 6), 30, 6);
fn t31(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 8), 31, 6);
fn t32(s:ints) -> ints = rec_err(parse_intv(seed_2(s), 10), 32, 6);
fn t33(s:ints) -> ints = rec_err(parse_intv(seed_32(s), 70), 33, 6);
// Inverted segment range (rc=7)
fn t34(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 81, 80), 521), 34, 7);
fn t35(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 255, 0), 521), 35, 7);
fn t36(s:ints) -> ints = rec_err(parse_intv(put_seg(seed_2(s), 1, 163, 162), 2571), 36, 7);
// Descriptor byte out of range (rc=8)
fn t37(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, -1, 10), 521), 37, 8);
fn t38(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 10, 256), 521), 38, 8);
// Payload OOB (rc=9)
fn t39(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 520), 39, 9);
fn t40(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 9), 40, 9);
fn t41(s:ints) -> ints = rec_err(parse_intv(seed_2(s), 2570), 41, 9);
// Total payload size mismatch / trailing bytes (rc=10)
fn t42(s:ints) -> ints = rec_err(parse_intv(seed_1(s, 168, 80, 80), 522), 42, 10);
fn t43(s:ints) -> ints = rec_err(parse_intv(seed_2(s), 2572), 43, 10);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1229870166);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
