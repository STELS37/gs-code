// Pure-GS zero-libc ZX Spectrum .fdi Full Disk Image 14-byte header
// & track/sector descriptor table validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x46444930 ("FDI0"), pass_count, total_tests, det_sum]
//   512..528   : parser state
//     512: pos, 513: mode (0=track, 1=sector), 514: done, 515: err,
//     516: cylinders, 517: sides, 518: text_offset, 519: data_offset,
//     520: ext_hdr_len, 521: total_tracks, 522: tracks_done, 523: rem_secs,
//     524: cur_track_off, 525: sectors_ok, 526: buf_len, 527: max_sec_len,
//     528: write_protect
//   1024..2047 : .fdi image header/table byte buffer (1 byte per int slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_magic, 3=bad_write_protect, 4=bad_cylinders,
//   5=bad_sides, 6=bad_text_offset, 7=bad_data_offset, 8=track_table_oob,
//   9=bad_sector_count, 10=bad_size_code, 11=sector_oob, 12=table_incomplete

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn rd_u16le(s:ints, off:int) -> int =
  b(s, off) + (b(s, off + 1) * 256);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 320, s, 0);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 512, 0) in
  let s2 = w(s1, 513, 0) in
  let s3 = w(s2, 514, 0) in
  let s4 = w(s3, 515, 0) in
  let s5 = w(s4, 516, 0) in
  let s6 = w(s5, 517, 0) in
  let s7 = w(s6, 518, 0) in
  let s8 = w(s7, 519, 0) in
  let s9 = w(s8, 520, 0) in
  let s10 = w(s9, 521, 0) in
  let s11 = w(s10, 522, 0) in
  let s12 = w(s11, 523, 0) in
  let s13 = w(s12, 524, 0) in
  let s14 = w(s13, 525, 0) in
  let s15 = w(s14, 526, 0) in
  let s16 = w(s15, 527, 0) in
  w(s16, 528, 0);

fn sec_len_from_code(code:int) -> int =
  (code == 0) ? 128 :
  (code == 1) ? 256 :
  (code == 2) ? 512 :
  (code == 3) ? 1024 :
  (code == 4) ? 2048 :
  (code == 5) ? 4096 :
  (code == 6) ? 8192 : 0;

fn __step_track(s:ints, pos:int) -> ints =
  let text_off = r(s, 518) in
  let data_off = r(s, 519) in
  let buf_len = r(s, 526) in
  let total_trk = r(s, 521) in
  let trk_done = r(s, 522) in
  (trk_done >= total_trk) ? w(s, 514, 1) :
  (pos + 7 > text_off) ? w(s, 515, 8) :
  let t0 = b(s, pos) in
  let t1 = b(s, pos + 1) in
  let t2 = b(s, pos + 2) in
  let t3 = b(s, pos + 3) in
  (t3 >= 128) ? w(s, 515, 8) :
  let t_off = t0 + (t1 * 256) + (t2 * 65536) + (t3 * 16777216) in
  (t_off > buf_len - data_off) ? w(s, 515, 8) :
  let sc = b(s, pos + 6) in
  (sc > 26) ? w(s, 515, 9) :
  let s1 = w(s, 512, pos + 7) in
  let s2 = w(s1, 522, trk_done + 1) in
  let s3 = w(s2, 523, sc) in
  let s4 = w(s3, 524, t_off) in
  w(s4, 513, (sc == 0) ? 0 : 1);

fn __step_sector(s:ints, pos:int) -> ints =
  let text_off = r(s, 518) in
  let data_off = r(s, 519) in
  let buf_len = r(s, 526) in
  let t_off = r(s, 524) in
  let rem = r(s, 523) in
  let max_sl = r(s, 527) in
  (pos + 7 > text_off) ? w(s, 515, 8) :
  let scode = b(s, pos + 3) in
  (scode > 6) ? w(s, 515, 10) :
  let slen = sec_len_from_code(scode) in
  let soff = rd_u16le(s, pos + 5) in
  let avail0 = buf_len - data_off in
  let avail1 = avail0 - t_off in
  (soff > avail1) ? w(s, 515, 11) :
  let avail2 = avail1 - soff in
  (slen > avail2) ? w(s, 515, 11) :
  let s1 = w(s, 512, pos + 7) in
  let s2 = w(s1, 523, rem - 1) in
  let s3 = w(s2, 513, (rem - 1 == 0) ? 0 : 1) in
  let s4 = add_at(s3, 525, 1) in
  w(s4, 527, (slen > max_sl) ? slen : max_sl);

fn walk_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 515) in
  let done = r(s, 514) in
  (err != 0 || done != 0) ? s :
  let pos = r(s, 512) in
  let mode = r(s, 513) in
  (mode == 0) ? __step_track(s, pos) : __step_sector(s, pos);

fn __check_done(s:ints) -> ints =
  let err = r(s, 515) in
  let trk_done = r(s, 522) in
  let total_trk = r(s, 521) in
  (err != 0) ? s :
  (trk_done < total_trk) ? w(s, 515, 12) : s;

fn __save_hdr(s:ints, cyl:int, sides:int, text_off:int, data_off:int, ext_len:int) -> ints =
  let s1 = w(s, 516, cyl) in
  let s2 = w(s1, 517, sides) in
  let s3 = w(s2, 518, text_off) in
  let s4 = w(s3, 519, data_off) in
  let s5 = w(s4, 520, ext_len) in
  let s6 = w(s5, 521, cyl * sides) in
  w(s6, 512, 14 + ext_len);

fn __parse_after_hdr(s:ints, buf_len:int) -> ints =
  let wp = b(s, 3) in
  let cyl = rd_u16le(s, 4) in
  let sides = rd_u16le(s, 6) in
  let text_off = rd_u16le(s, 8) in
  let data_off = rd_u16le(s, 10) in
  let ext_len = rd_u16le(s, 12) in
  (wp > 1) ? w(s, 515, 3) :
  (cyl < 1 || cyl > 85) ? w(s, 515, 4) :
  (sides < 1 || sides > 2) ? w(s, 515, 5) :
  (text_off < 14 || text_off > data_off) ? w(s, 515, 6) :
  (data_off < text_off || data_off > buf_len) ? w(s, 515, 7) :
  (14 + ext_len > text_off) ? w(s, 515, 7) :
  let s1 = w(s, 528, wp) in
  let s2 = w(s1, 526, buf_len) in
  let s3 = __save_hdr(s2, cyl, sides, text_off, data_off, ext_len) in
  let s4 = iterate(walk_step, 48, s3, 0) in
  __check_done(s4);

fn parse_fdi(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 14) ? w(s0, 515, 1) :
  let m0 = b(s0, 0) in
  let m1 = b(s0, 1) in
  let m2 = b(s0, 2) in
  (m0 != 70 || m1 != 68 || m2 != 73) ? w(s0, 515, 2) :
  __parse_after_hdr(s0, buf_len);

fn wr_hdr(s:ints, wp:int, cyl:int, sides:int, text_off:int, data_off:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u8(s0, 0, 70) in
  let s2 = wr_u8(s1, 1, 68) in
  let s3 = wr_u8(s2, 2, 73) in
  let s4 = wr_u8(s3, 3, wp) in
  let s5 = wr_u16le(s4, 4, cyl) in
  let s6 = wr_u16le(s5, 6, sides) in
  let s7 = wr_u16le(s6, 8, text_off) in
  let s8 = wr_u16le(s7, 10, data_off) in
  wr_u16le(s8, 12, 0);

fn wr_track(s:ints, off:int, trk_off_b3:int, trk_off_lo:int, sec_cnt:int) -> ints =
  let s1 = wr_u16le(s, off, trk_off_lo) in
  let s2 = wr_u8(s1, off + 2, 0) in
  let s3 = wr_u8(s2, off + 3, trk_off_b3) in
  let s4 = wr_u16le(s3, off + 4, 0) in
  wr_u8(s4, off + 6, sec_cnt);

fn wr_sector(s:ints, off:int, scode:int, sec_off:int) -> ints =
  let s1 = wr_u8(s, off, 0) in
  let s2 = wr_u8(s1, off + 1, 0) in
  let s3 = wr_u8(s2, off + 2, 1) in
  let s4 = wr_u8(s3, off + 3, scode) in
  let s5 = wr_u8(s4, off + 4, 0) in
  wr_u16le(s5, off + 5, sec_off);

fn wr_26_secs_step(s:ints, i:int, dummy:int) -> ints =
  wr_sector(s, 21 + (i * 7), 0, i * 128);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01: valid 1 cyl, 1 side, 1 sector (256 B)
fn t01(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 1, 0) in
  let s4 = parse_fdi(s3, 284) in
  check_err(s4, 0, 0);

// T02: valid write_protect=1
fn t02(s:ints) -> ints =
  let s1 = wr_hdr(s, 1, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 1, 0) in
  let s4 = parse_fdi(s3, 284) in
  check_err(s4, 1, 0);

// T03: valid 1 cyl, 2 sides, 1 sector each
fn t03(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 2, 42, 42) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 0, 0) in
  let s4 = wr_track(s3, 28, 0, 128, 1) in
  let s5 = wr_sector(s4, 35, 0, 0) in
  let s6 = parse_fdi(s5, 298) in
  let ok = (r(s6, 515) == 0 && r(s6, 522) == 2 && r(s6, 525) == 2) ? 1 : 0 in
  record_test(s6, 2, ok);

// T04: valid 2 cyl, 1 side, 1 sector each
fn t04(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 2, 1, 42, 42) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 1, 0) in
  let s4 = wr_track(s3, 28, 0, 256, 1) in
  let s5 = wr_sector(s4, 35, 1, 0) in
  let s6 = parse_fdi(s5, 554) in
  check_err(s6, 3, 0);

// T05: valid ext_hdr_len=4
fn t05(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 32, 32) in
  let s2 = wr_u16le(s1, 12, 4) in
  let s3 = wr_track(s2, 18, 0, 0, 1) in
  let s4 = wr_sector(s3, 25, 0, 0) in
  let s5 = parse_fdi(s4, 160) in
  check_err(s5, 4, 0);

// T06: valid text_offset < data_offset
fn t06(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 44) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 0, 0) in
  let s4 = parse_fdi(s3, 172) in
  check_err(s4, 5, 0);

// T07: valid 0-sector empty track
fn t07(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_track(s1, 14, 0, 0, 0) in
  let s3 = parse_fdi(s2, 21) in
  let ok = (r(s3, 515) == 0 && r(s3, 522) == 1 && r(s3, 525) == 0) ? 1 : 0 in
  record_test(s3, 6, ok);

// T08: truncated buf_len=0
fn t08(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = parse_fdi(s1, 0) in
  check_err(s2, 7, 1);

// T09: truncated buf_len=13
fn t09(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = parse_fdi(s1, 13) in
  check_err(s2, 8, 1);

// T10: exact 14-byte header, missing track table -> track_table_oob (8)
fn t10(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 14, 14) in
  let s2 = parse_fdi(s1, 14) in
  check_err(s2, 9, 8);

// T11: bad magic byte 0
fn t11(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_u8(s1, 0, 88) in
  let s3 = parse_fdi(s2, 21) in
  check_err(s3, 10, 2);

// T12: bad magic byte 1
fn t12(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_u8(s1, 1, 88) in
  let s3 = parse_fdi(s2, 21) in
  check_err(s3, 11, 2);

// T13: bad magic byte 2
fn t13(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_u8(s1, 2, 88) in
  let s3 = parse_fdi(s2, 21) in
  check_err(s3, 12, 2);

// T14: lowercase "fdi" magic rejected
fn t14(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_u8(s1, 0, 102) in
  let s3 = parse_fdi(s2, 21) in
  check_err(s3, 13, 2);

// T15: bad write_protect=2
fn t15(s:ints) -> ints =
  let s1 = wr_hdr(s, 2, 1, 1, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 14, 3);

// T16: bad write_protect=255
fn t16(s:ints) -> ints =
  let s1 = wr_hdr(s, 255, 1, 1, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 15, 3);

// T17: bad cylinders=0
fn t17(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 0, 1, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 16, 4);

// T18: bad cylinders=86
fn t18(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 86, 1, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 17, 4);

// T19: bad cylinders=256
fn t19(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 256, 1, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 18, 4);

// T20: bad sides=0
fn t20(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 0, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 19, 5);

// T21: bad sides=3
fn t21(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 3, 21, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 20, 5);

// T22: bad text_offset=0
fn t22(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 0, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 21, 6);

// T23: bad text_offset=13
fn t23(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 13, 21) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 22, 6);

// T24: bad text_offset > data_offset
fn t24(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 30, 28) in
  let s2 = parse_fdi(s1, 284) in
  check_err(s2, 23, 6);

// T25: bad data_offset > buf_len
fn t25(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 50) in
  let s2 = parse_fdi(s1, 21) in
  check_err(s2, 24, 7);

// T26: bad data_offset < text_offset (via huge text_off)
fn t26(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 40, 21) in
  let s2 = parse_fdi(s1, 100) in
  check_err(s2, 25, 6);

// T27: bad ext_hdr_len pushes table start past text_offset
fn t27(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_u16le(s1, 12, 8) in
  let s3 = parse_fdi(s2, 21) in
  check_err(s3, 26, 7);

// T28: track header extends past text_offset by 1 byte
fn t28(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 20, 20) in
  let s2 = wr_track(s1, 14, 0, 0, 0) in
  let s3 = parse_fdi(s2, 200) in
  check_err(s3, 27, 8);

// T29: track_offset bit-31 set (0x80) rejected safely
fn t29(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_track(s1, 14, 128, 0, 0) in
  let s3 = parse_fdi(s2, 200) in
  check_err(s3, 28, 8);

// T30: track_offset > buf_len - data_offset
fn t30(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_track(s1, 14, 0, 500, 0) in
  let s3 = parse_fdi(s2, 200) in
  check_err(s3, 29, 8);

// T31: bad sector_count=27
fn t31(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_track(s1, 14, 0, 0, 27) in
  let s3 = parse_fdi(s2, 500) in
  check_err(s3, 30, 9);

// T32: bad sector_count=255
fn t32(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_track(s1, 14, 0, 0, 255) in
  let s3 = parse_fdi(s2, 500) in
  check_err(s3, 31, 9);

// T33: valid max sector_count=26 (all 128 B sectors)
fn t33(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 203, 203) in
  let s2 = wr_track(s1, 14, 0, 0, 26) in
  let s3 = iterate(wr_26_secs_step, 26, s2, 0) in
  let s4 = parse_fdi(s3, 203 + (26 * 128)) in
  let ok = (r(s4, 515) == 0 && r(s4, 525) == 26) ? 1 : 0 in
  record_test(s4, 32, ok);

// T34: sector header truncated past text_offset
fn t34(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 27, 27) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = parse_fdi(s2, 300) in
  check_err(s3, 33, 8);

// T35: bad track_offset high byte = 0x7F
fn t35(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 21, 21) in
  let s2 = wr_track(s1, 14, 127, 0, 0) in
  let s3 = parse_fdi(s2, 200) in
  check_err(s3, 34, 8);

// T36: bad size_code=7
fn t36(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 7, 0) in
  let s4 = parse_fdi(s3, 32768) in
  check_err(s4, 35, 10);

// T37: bad size_code=8
fn t37(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 8, 0) in
  let s4 = parse_fdi(s3, 32768) in
  check_err(s4, 36, 10);

// T38: bad size_code=255
fn t38(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 255, 0) in
  let s4 = parse_fdi(s3, 32768) in
  check_err(s4, 37, 10);

// T39: valid size_code=0 (128 B exact fit)
fn t39(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 0, 0) in
  let s4 = parse_fdi(s3, 156) in
  let ok = (r(s4, 515) == 0 && r(s4, 527) == 128) ? 1 : 0 in
  record_test(s4, 38, ok);

// T40: valid size_code=2 (512 B exact fit)
fn t40(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 2, 0) in
  let s4 = parse_fdi(s3, 540) in
  let ok = (r(s4, 515) == 0 && r(s4, 527) == 512) ? 1 : 0 in
  record_test(s4, 39, ok);

// T41: valid size_code=6 (8192 B exact fit)
fn t41(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 6, 0) in
  let s4 = parse_fdi(s3, 8220) in
  let ok = (r(s4, 515) == 0 && r(s4, 527) == 8192) ? 1 : 0 in
  record_test(s4, 40, ok);

// T42: sector_oob by 1 byte (size_code=1, buf_len=283)
fn t42(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 1, 0) in
  let s4 = parse_fdi(s3, 283) in
  check_err(s4, 41, 11);

// T43: sector_oob huge sec_off=0xFFFF
fn t43(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 0, 1) in
  let s3 = wr_sector(s2, 21, 0, 65535) in
  let s4 = parse_fdi(s3, 2000) in
  check_err(s4, 42, 11);

// T44: sector_oob via track_offset + sec_off + sec_len
fn t44(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 1, 28, 28) in
  let s2 = wr_track(s1, 14, 0, 100, 1) in
  let s3 = wr_sector(s2, 21, 0, 64) in
  let s4 = parse_fdi(s3, 300) in
  check_err(s4, 43, 11);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1178880304) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
