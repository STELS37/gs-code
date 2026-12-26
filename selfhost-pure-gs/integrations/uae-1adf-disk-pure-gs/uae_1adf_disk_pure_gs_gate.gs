// Amiga Extended ADF ("UAE-1ADF") 12-byte header & track descriptor table validator (Pure-GS zero-libc S1)
// Header (12 bytes):
//   0x00..0x07: exact 8-byte ASCII signature "UAE-1ADF"
//   0x08..0x09: BE16 reserved == 0
//   0x0A..0x0B: BE16 num_tracks in 1..164
// Track descriptor table (12 bytes per track, starting at offset 12):
//   +0x00..+0x03: BE32 reserved == 0
//   +0x04..+0x07: BE32 track_type in {0 (AmigaDOS standard), 1 (raw MFM sync)}
//   +0x08..+0x0B: BE32 track_bytes_or_bits >= 1, bit-31 clear (< 0x80000000)
// Overflow-safe cumulative payload bounds:
//   12 + num_tracks * 12 <= blen, and for each track: track_len <= avail - cum_payload
//
// Return codes (slot 2048 = ok 1/0, slot 2049 = rc):
//   0  = OK
//   1  = truncated header (< 12 bytes)
//   2  = bad magic (not "UAE-1ADF")
//   3  = non-zero header reserved
//   4  = invalid num_tracks (not 1..164)
//   5  = descriptor table truncated (12 + num_tracks * 12 > blen)
//   6  = non-zero track reserved
//   7  = invalid track_type (not in {0, 1})
//   8  = bit-31 overflow in track_bytes_or_bits
//   9  = zero track_bytes_or_bits
//   10 = track payload out of bounds (cumulative)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 2048, 0), 2049, rc), 2050, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 2048, 1), 2049, 0), 2050, 1);

fn be16(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);
fn be32_zero(s:ints, off:int) -> int = (r(s, off) == 0 && r(s, off + 1) == 0 && r(s, off + 2) == 0 && r(s, off + 3) == 0) ? 1 : 0;
fn be32_type(s:ints, off:int) -> int = (r(s, off) == 0 && r(s, off + 1) == 0 && r(s, off + 2) == 0 && (r(s, off + 3) == 0 || r(s, off + 3) == 1)) ? 1 : 0;
fn be32_pos(s:ints, off:int) -> int = r(s, off) * 16777216 + r(s, off + 1) * 65536 + r(s, off + 2) * 256 + r(s, off + 3);

fn is_magic(s:ints) -> int = (r(s, 0) == 85 && r(s, 1) == 65 && r(s, 2) == 69 && r(s, 3) == 45 && r(s, 4) == 49 && r(s, 5) == 65 && r(s, 6) == 68 && r(s, 7) == 70) ? 1 : 0;

fn chk_len_bounds(s:ints, tlen:int) -> ints = (tlen == 0) ? set_err(s, 9) : ((tlen > r(s, 2054) - r(s, 2055)) ? set_err(s, 10) : w(s, 2055, r(s, 2055) + tlen));
fn chk_track_len(s:ints, off:int) -> ints = (r(s, off + 8) >= 128) ? set_err(s, 8) : chk_len_bounds(s, be32_pos(s, off + 8));
fn chk_track_type(s:ints, off:int) -> ints = (be32_type(s, off + 4) == 0) ? set_err(s, 7) : chk_track_len(s, off);
fn chk_track_at(s:ints, off:int) -> ints = (be32_zero(s, off) == 0) ? set_err(s, 6) : chk_track_type(s, off);

fn walk_step(s:ints, i:int) -> ints = (r(s, 2050) == 1 || i >= r(s, 2051)) ? s : chk_track_at(s, 12 + i * 12);
fn finish_walk(s:ints) -> ints = (r(s, 2050) == 1) ? s : set_ok(s);

fn init_walk(s:ints, blen:int, ntrk:int, tbl_end:int) -> ints = w(w(w(w(w(w(w(s, 2048, 0), 2049, 0), 2050, 0), 2051, ntrk), 2052, blen), 2053, tbl_end), 2054, blen - tbl_end);
fn run_walk(s:ints, blen:int, ntrk:int) -> ints = finish_walk(iterate(walk_step, 164, w(init_walk(s, blen, ntrk, 12 + ntrk * 12), 2055, 0)));

fn chk_tbl(s:ints, blen:int, ntrk:int) -> ints = (12 + ntrk * 12 > blen) ? set_err(s, 5) : run_walk(s, blen, ntrk);
fn chk_ntrk(s:ints, blen:int, ntrk:int) -> ints = (ntrk < 1 || ntrk > 164) ? set_err(s, 4) : chk_tbl(s, blen, ntrk);
fn chk_rsv(s:ints, blen:int) -> ints = (be16(s, 8) != 0) ? set_err(s, 3) : chk_ntrk(s, blen, be16(s, 10));
fn chk_magic(s:ints, blen:int) -> ints = (is_magic(s) == 0) ? set_err(s, 2) : chk_rsv(s, blen);
fn parse_u1adf(s:ints, blen:int) -> ints = (blen < 12) ? set_err(s, 1) : chk_magic(s, blen);

// Buffer helpers
fn put_hdr(s:ints, ntrk:int) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 128), 0, 85), 1, 65), 2, 69), 3, 45), 4, 49), 5, 65), 6, 68), 7, 70), 8, 0), 9, 0), 10, 0), 11, ntrk);
fn put_trk(s:ints, idx:int, ttype:int, b0:int, b1:int, b2:int, b3:int) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 12 + idx * 12, 0), 13 + idx * 12, 0), 14 + idx * 12, 0), 15 + idx * 12, 0), 16 + idx * 12, 0), 17 + idx * 12, 0), 18 + idx * 12, 0), 19 + idx * 12, ttype), 20 + idx * 12, b0), 21 + idx * 12, b1), 22 + idx * 12, b2), 23 + idx * 12, b3);

fn seed_1(s:ints, ttype:int, b0:int, b1:int, b2:int, b3:int) -> ints = put_trk(put_hdr(s, 1), 0, ttype, b0, b1, b2, b3);
fn seed_2(s:ints) -> ints = put_trk(put_trk(put_hdr(s, 2), 0, 0, 0, 0, 4, 0), 1, 1, 0, 0, 8, 0);
fn seed_4(s:ints) -> ints = put_trk(put_trk(put_trk(put_trk(put_hdr(s, 4), 0, 0, 0, 0, 1, 0), 1, 1, 0, 0, 2, 0), 2, 0, 0, 0, 3, 0), 3, 1, 0, 0, 4, 0);

fn fill_trk_step(s:ints, i:int) -> ints = put_trk(s, i, i % 2, 0, 0, 0, 16);
fn seed_164(s:ints) -> ints = iterate(fill_trk_step, 164, w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 2000), 0, 85), 1, 65), 2, 69), 3, 45), 4, 49), 5, 65), 6, 68), 7, 70), 8, 0), 9, 0), 10, 0), 11, 164));

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 2048) == 1 && r(s, 2049) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 2048) == 0 && r(s, 2049) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), 25), 0);
fn t01(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 1, 0, 0, 0, 1), 25), 1);
fn t02(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 0, 0, 0, 22, 0), 5656), 2);
fn t03(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 1, 0, 0, 48, 0), 16384), 3);
fn t04(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 0, 0, 1, 0, 0), 65560), 4);
fn t05(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 1, 0, 16, 0, 0), 1048600), 5);
fn t06(s:ints) -> ints = rec_ok(parse_u1adf(seed_1(s, 0, 127, 255, 255, 0), 2147483647), 6);
fn t07(s:ints) -> ints = rec_ok(parse_u1adf(seed_2(s), 3108), 7);
fn t08(s:ints) -> ints = rec_ok(parse_u1adf(seed_2(s), 4096), 8);
fn t09(s:ints) -> ints = rec_ok(parse_u1adf(seed_4(s), 2620), 9);
fn t10(s:ints) -> ints = rec_ok(parse_u1adf(seed_4(s), 8192), 10);
fn t11(s:ints) -> ints = rec_ok(parse_u1adf(seed_164(s), 4604), 11);
fn t12(s:ints) -> ints = rec_ok(parse_u1adf(seed_164(s), 8192), 12);
fn t13(s:ints) -> ints = rec_ok(parse_u1adf(put_trk(put_trk(put_hdr(s, 2), 0, 0, 63, 255, 255, 0), 1, 1, 63, 255, 255, 0), 2147483647), 13);

// 30 negative tests (14..43)
// Truncated header (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), -1), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), 0), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), 7), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), 11), 17, 1);
// Bad magic (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 0, 88), 25), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 3, 95), 25), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 4, 50), 25), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 7, 71), 25), 21, 2);
fn t22(s:ints) -> ints = rec_err(parse_u1adf(clr_range(s, 64), 64), 22, 2);
// Non-zero header reserved (rc=3)
fn t23(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 8, 1), 25), 23, 3);
fn t24(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 9, 1), 25), 24, 3);
// Invalid num_tracks (rc=4)
fn t25(s:ints) -> ints = rec_err(parse_u1adf(put_hdr(s, 0), 64), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_u1adf(put_hdr(s, 165), 4096), 26, 4);
fn t27(s:ints) -> ints = rec_err(parse_u1adf(put_hdr(s, 255), 4096), 27, 4);
fn t28(s:ints) -> ints = rec_err(parse_u1adf(w(put_hdr(s, 0), 10, 1), 4096), 28, 4);
// Descriptor table truncated (rc=5)
fn t29(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), 23), 29, 5);
fn t30(s:ints) -> ints = rec_err(parse_u1adf(seed_2(s), 35), 30, 5);
fn t31(s:ints) -> ints = rec_err(parse_u1adf(seed_164(s), 1979), 31, 5);
// Non-zero track reserved (rc=6)
fn t32(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 12, 1), 25), 32, 6);
fn t33(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 15, 1), 25), 33, 6);
fn t34(s:ints) -> ints = rec_err(parse_u1adf(w(seed_2(s), 27, 2), 4096), 34, 6);
// Invalid track_type (rc=7)
fn t35(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 2, 0, 0, 0, 1), 25), 35, 7);
fn t36(s:ints) -> ints = rec_err(parse_u1adf(w(seed_1(s, 0, 0, 0, 0, 1), 18, 1), 25), 36, 7);
fn t37(s:ints) -> ints = rec_err(parse_u1adf(w(seed_2(s), 31, 255), 4096), 37, 7);
// Bit-31 overflow in track_bytes_or_bits (rc=8)
fn t38(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 128, 0, 0, 0), 2147483647), 38, 8);
fn t39(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 1, 255, 255, 255, 255), 2147483647), 39, 8);
// Zero track_bytes_or_bits (rc=9)
fn t40(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 0), 64), 40, 9);
// Track payload OOB / cumulative (rc=10)
fn t41(s:ints) -> ints = rec_err(parse_u1adf(seed_1(s, 0, 0, 0, 0, 1), 24), 41, 10);
fn t42(s:ints) -> ints = rec_err(parse_u1adf(seed_2(s), 3107), 42, 10);
fn t43(s:ints) -> ints = rec_err(parse_u1adf(put_trk(put_trk(put_hdr(s, 2), 0, 0, 64, 0, 0, 0), 1, 1, 64, 0, 0, 1), 2147483647), 43, 10);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1429291334);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
