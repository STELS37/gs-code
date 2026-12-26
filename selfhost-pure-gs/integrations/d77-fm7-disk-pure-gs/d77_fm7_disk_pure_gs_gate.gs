// Pure-GS zero-libc Fujitsu FM-7/FM-77 .d77 floppy disk image
// 688-byte header & 164-entry track offset table validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x44373730 ("D770"), pass_count, total_tests, det_sum]
//   512..521   : parser state
//     515: err, 516: write_protect, 517: media_type, 518: disk_size,
//     519: present_tracks, 520: bad_name, 521: bad_rsv
//   1024..1711 : 688-byte .d77 header buffer (0x000..0x2AF)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_name, 3=nonzero_reserved, 4=bad_write_protect,
//   5=bad_media_type, 6=disk_size_overflow, 7=bad_disk_size,
//   8=track_off_overflow, 9=track_off_oob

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
fn wr_u32le(s:ints, off:int, lo:int, hi:int) -> ints =
  let s1 = wr_u16le(s, off, lo) in
  wr_u16le(s1, off + 2, hi);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 688, s, 0);

fn name_char_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn check_name_step(s:ints, i:int, dummy:int) -> ints =
  let ok = name_char_ok(b(s, i)) in
  (ok == 1) ? s : w(s, 520, 1);

fn check_rsv_step(s:ints, i:int, dummy:int) -> ints =
  let c = b(s, 17 + i) in
  (c == 0) ? s : w(s, 521, 1);

fn walk_tracks_step(s:ints, i:int, disk_size:int) -> ints =
  let err = r(s, 515) in
  (err != 0) ? s :
  let pos = 32 + (i * 4) in
  let b3 = b(s, pos + 3) in
  (b3 >= 128) ? w(s, 515, 8) :
  let off = b(s, pos) + (b(s, pos + 1) * 256) + (b(s, pos + 2) * 65536) + (b3 * 16777216) in
  (off == 0) ? s :
  (off < 688 || off >= disk_size) ? w(s, 515, 9) :
  add_at(s, 519, 1);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  w(s6, 521, 0);

fn media_ok(m:int) -> int =
  (m == 0 || m == 16 || m == 32 || m == 48 || m == 64) ? 1 : 0;

fn __parse_body(s:ints, buf_len:int, exact:int) -> ints =
  let wp = b(s, 26) in
  let mt = b(s, 27) in
  (wp != 0 && wp != 16) ? w(s, 515, 4) :
  (media_ok(mt) == 0) ? w(s, 515, 5) :
  let d3 = b(s, 31) in
  (d3 >= 128) ? w(s, 515, 6) :
  let dsz = b(s, 28) + (b(s, 29) * 256) + (b(s, 30) * 65536) + (d3 * 16777216) in
  (dsz < 688) ? w(s, 515, 7) :
  (exact == 1 && dsz != buf_len) ? w(s, 515, 7) :
  (dsz > buf_len) ? w(s, 515, 7) :
  let s1 = w(s, 516, wp) in
  let s2 = w(s1, 517, mt) in
  let s3 = w(s2, 518, dsz) in
  iterate(walk_tracks_step, 164, s3, dsz);

fn parse_d77(s:ints, buf_len:int, exact:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 688) ? w(s0, 515, 1) :
  let s1 = iterate(check_name_step, 17, s0, 0) in
  (r(s1, 520) != 0) ? w(s1, 515, 2) :
  let s2 = iterate(check_rsv_step, 9, s1, 0) in
  (r(s2, 521) != 0) ? w(s2, 515, 3) :
  __parse_body(s2, buf_len, exact);

fn wr_hdr(s:ints, wp:int, mt:int, dsz_lo:int, dsz_hi:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u8(s0, 0, 70) in
  let s2 = wr_u8(s1, 1, 77) in
  let s3 = wr_u8(s2, 2, 55) in
  let s4 = wr_u8(s3, 26, wp) in
  let s5 = wr_u8(s4, 27, mt) in
  wr_u32le(s5, 28, dsz_lo, dsz_hi);

fn wr_trk(s:ints, i:int, lo:int, hi:int) -> ints =
  wr_u32le(s, 32 + (i * 4), lo, hi);

fn wr_all_trks_step(s:ints, i:int, dummy:int) -> ints =
  wr_trk(s, i, 688 + (i * 16), 0);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01..T05: valid media types 0x00, 0x10, 0x20, 0x30, 0x40
fn t01(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 688, 0), 688, 1), 0, 0);
fn t02(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 16, 688, 0), 688, 1), 1, 0);
fn t03(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 32, 688, 0), 688, 1), 2, 0);
fn t04(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 48, 688, 0), 688, 1), 3, 0);
fn t05(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 64, 688, 0), 688, 1), 4, 0);

// T06: valid write_protect=0x10
fn t06(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 16, 0, 1024, 0), 1024, 1), 5, 0);

// T07: valid non-exact mode (dsz <= buf_len)
fn t07(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 1024, 0), 2048, 0), 6, 0);

// T08: valid all 164 tracks present
fn t08(s:ints) -> ints =
  let s1 = iterate(wr_all_trks_step, 164, wr_hdr(s, 0, 0, 4096, 0), 0) in
  let s2 = parse_d77(s1, 4096, 1) in
  let ok = (r(s2, 515) == 0 && r(s2, 519) == 164) ? 1 : 0 in
  record_test(s2, 7, ok);

// T09: valid boundary track offsets (688 and disk_size - 1)
fn t09(s:ints) -> ints =
  let s1 = wr_trk(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 0, 688, 0), 163, 999, 0) in
  let s2 = parse_d77(s1, 1000, 1) in
  let ok = (r(s2, 515) == 0 && r(s2, 519) == 2) ? 1 : 0 in
  record_test(s2, 8, ok);

// T10..T11: truncated buffer (0, 687)
fn t10(s:ints) -> ints = check_err(parse_d77(clear_buf(s), 0, 1), 9, 1);
fn t11(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 688, 0), 687, 1), 10, 1);

// T12..T15: bad disk name characters (ctrl 1, 31, 127, 200)
fn t12(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 0, 1), 688, 1), 11, 2);
fn t13(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 8, 31), 688, 1), 12, 2);
fn t14(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 16, 127), 688, 1), 13, 2);
fn t15(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 5, 200), 688, 1), 14, 2);

// T16..T18: nonzero reserved bytes (0x11, 0x15, 0x19)
fn t16(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 17, 1), 688, 1), 15, 3);
fn t17(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 21, 16), 688, 1), 16, 3);
fn t18(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 25, 255), 688, 1), 17, 3);

// T19..T22: bad write_protect (1, 15, 17, 255)
fn t19(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 1, 0, 688, 0), 688, 1), 18, 4);
fn t20(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 15, 0, 688, 0), 688, 1), 19, 4);
fn t21(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 17, 0, 688, 0), 688, 1), 20, 4);
fn t22(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 255, 0, 688, 0), 688, 1), 21, 4);

// T23..T27: bad media_type (1, 15, 31, 80, 255)
fn t23(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 1, 688, 0), 688, 1), 22, 5);
fn t24(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 15, 688, 0), 688, 1), 23, 5);
fn t25(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 31, 688, 0), 688, 1), 24, 5);
fn t26(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 80, 688, 0), 688, 1), 25, 5);
fn t27(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 255, 688, 0), 688, 1), 26, 5);

// T28..T29: disk_size bit-31 overflow
fn t28(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 0, 32768), 1000, 1), 27, 6);
fn t29(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 65535, 65535), 1000, 1), 28, 6);

// T30..T34: bad disk_size (0, 687, mismatch in exact mode, > buf_len in non-exact)
fn t30(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 0, 0), 688, 1), 29, 7);
fn t31(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 687, 0), 688, 1), 30, 7);
fn t32(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 1000, 0), 1001, 1), 31, 7);
fn t33(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 1000, 0), 999, 1), 32, 7);
fn t34(s:ints) -> ints = check_err(parse_d77(wr_hdr(s, 0, 0, 2000, 0), 1000, 0), 33, 7);

// T35..T36: track offset bit-31 overflow (slot 0, slot 163)
fn t35(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 0, 0, 32768), 1000, 1), 34, 8);
fn t36(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 163, 0, 65535), 1000, 1), 35, 8);

// T37..T41: track offset OOB (1, 687, == disk_size, > disk_size, slot 163 == disk_size)
fn t37(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 0, 1, 0), 1000, 9), 36, 9);
fn t38(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 0, 687, 0), 1000, 9), 37, 9);
fn t39(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 0, 1000, 0), 1000, 9), 38, 9);
fn t40(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 0, 5000, 0), 1000, 9), 39, 9);
fn t41(s:ints) -> ints = check_err(parse_d77(wr_trk(wr_hdr(s, 0, 0, 1000, 0), 163, 1000, 0), 1000, 9), 40, 9);

// T42..T44: valid empty name, valid max ASCII chars (32 & 126), valid sparse tracks
fn t42(s:ints) -> ints = check_err(parse_d77(wr_u8(wr_hdr(s, 0, 0, 688, 0), 0, 0), 688, 1), 41, 0);
fn t43(s:ints) -> ints =
  let s1 = wr_u8(wr_u8(wr_hdr(s, 0, 0, 688, 0), 0, 32), 16, 126) in
  check_err(parse_d77(s1, 688, 1), 42, 0);
fn t44(s:ints) -> ints =
  let s1 = wr_trk(wr_trk(wr_hdr(s, 0, 32, 2048, 0), 5, 688, 0), 80, 1500, 0) in
  let s2 = parse_d77(s1, 2048, 1) in
  let ok = (r(s2, 515) == 0 && r(s2, 519) == 2 && r(s2, 518) == 2048) ? 1 : 0 in
  record_test(s2, 43, ok);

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
  let s1 = w(s, 0, 1144469296) in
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
