// Pure-GS zero-libc Commodore 128 .g71 (GCR-1571) 12-byte header
// & track/speed-zone offset table validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x47373130 ("G710"), pass_count, total_tests, det_sum]
//   512..523   : parser state
//     515: err, 516: num_tracks, 517: max_track_size, 518: data_start,
//     519: buf_len, 520: present_tracks, 521: const_zones, 522: off_zones,
//     523: bad_magic
//   1024..2400 : .g71 header/table byte buffer (max table = 12 + 168*8 = 1356 B)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_magic, 3=bad_version, 4=bad_num_tracks,
//   5=bad_max_track_size, 6=table_trunc, 7=track_off_overflow,
//   8=track_off_oob, 9=speed_zone_overflow, 10=bad_speed_zone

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

fn rd_u16le(s:ints, off:int) -> int =
  b(s, off) + (b(s, off + 1) * 256);

fn magic_byte(i:int) -> int =
  // "GCR-1571" (8 bytes)
  (i == 0) ? 71 : (i == 1) ? 67 : (i == 2) ? 82 : (i == 3) ? 45 :
  (i == 4) ? 49 : (i == 5) ? 53 : (i == 6) ? 55 : 49;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 1368, s, 0);

fn wr_magic_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, magic_byte(i));

fn check_magic_step(s:ints, i:int, dummy:int) -> ints =
  let ok = (b(s, i) == magic_byte(i)) ? 1 : 0 in
  (ok == 1) ? s : w(s, 523, 1);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  let s7 = w(s6, 521, 0) in
  let s8 = w(s7, 522, 0) in
  w(s8, 523, 0);

fn __check_sz(s:ints, sz_off:int, data_start:int, buf_len:int) -> ints =
  let z3 = b(s, sz_off + 3) in
  (z3 >= 128) ? w(s, 515, 9) :
  let sz = b(s, sz_off) + (b(s, sz_off + 1) * 256) + (b(s, sz_off + 2) * 65536) + (z3 * 16777216) in
  (sz <= 3) ? add_at(s, 521, 1) :
  (sz < data_start || sz >= buf_len) ? w(s, 515, 10) :
  add_at(s, 522, 1);

fn walk_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 515) in
  (err != 0) ? s :
  let nt = r(s, 516) in
  let data_start = r(s, 518) in
  let buf_len = r(s, 519) in
  let t_off_pos = 12 + (i * 4) in
  let sz_pos = 12 + (nt * 4) + (i * 4) in
  let b3 = b(s, t_off_pos + 3) in
  (b3 >= 128) ? w(s, 515, 7) :
  let off = b(s, t_off_pos) + (b(s, t_off_pos + 1) * 256) + (b(s, t_off_pos + 2) * 65536) + (b3 * 16777216) in
  (off != 0 && (off < data_start || off >= buf_len)) ? w(s, 515, 8) :
  let s1 = (off != 0) ? add_at(s, 520, 1) : s in
  __check_sz(s1, sz_pos, data_start, buf_len);

fn __save_hdr(s:ints, nt:int, max_sz:int, data_start:int, buf_len:int) -> ints =
  let s1 = w(s, 516, nt) in
  let s2 = w(s1, 517, max_sz) in
  let s3 = w(s2, 518, data_start) in
  w(s3, 519, buf_len);

fn __parse_after_magic(s:ints, buf_len:int) -> ints =
  let ver = b(s, 8) in
  let nt = b(s, 9) in
  let max_sz = rd_u16le(s, 10) in
  (ver != 0) ? w(s, 515, 3) :
  (nt < 1 || nt > 168) ? w(s, 515, 4) :
  (max_sz < 128 || max_sz > 16384) ? w(s, 515, 5) :
  let data_start = 12 + (nt * 8) in
  (buf_len < data_start) ? w(s, 515, 6) :
  let s1 = __save_hdr(s, nt, max_sz, data_start, buf_len) in
  iterate(walk_step, nt, s1, 0);

fn parse_g71(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 12) ? w(s0, 515, 1) :
  let s1 = iterate(check_magic_step, 8, s0, 0) in
  (r(s1, 523) != 0) ? w(s1, 515, 2) :
  __parse_after_magic(s1, buf_len);

fn wr_hdr(s:ints, ver:int, nt:int, max_sz:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = iterate(wr_magic_step, 8, s0, 0) in
  let s2 = wr_u8(s1, 8, ver) in
  let s3 = wr_u8(s2, 9, nt) in
  wr_u16le(s3, 10, max_sz);

fn wr_entry(s:ints, nt:int, i:int, toff_lo:int, toff_hi:int, sz_lo:int) -> ints =
  let s1 = wr_u32le(s, 12 + (i * 4), toff_lo, toff_hi) in
  wr_u32le(s1, 12 + (nt * 4) + (i * 4), sz_lo, 0);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01: valid 1 track absent, const zone 0
fn t01(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 7928) in
  let s2 = parse_g71(s1, 20) in
  check_err(s2, 0, 0);

// T02: valid 1 track present at data_start=20, const zone 3
fn t02(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 7928) in
  let s2 = wr_entry(s1, 1, 0, 20, 0, 3) in
  let s3 = parse_g71(s2, 100) in
  let ok = (r(s3, 515) == 0 && r(s3, 520) == 1 && r(s3, 521) == 1) ? 1 : 0 in
  record_test(s3, 1, ok);

// T03: valid 2 tracks, const zones 1 & 2
fn t03(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 2, 7928) in
  let s2 = wr_entry(s1, 2, 0, 28, 0, 1) in
  let s3 = wr_entry(s2, 2, 1, 64, 0, 2) in
  let s4 = parse_g71(s3, 128) in
  let ok = (r(s4, 515) == 0 && r(s4, 520) == 2 && r(s4, 521) == 2) ? 1 : 0 in
  record_test(s4, 2, ok);

// T04: valid 1 track with speed_zone as offset (>= data_start, < buf_len)
fn t04(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 7928) in
  let s2 = wr_entry(s1, 1, 0, 20, 0, 50) in
  let s3 = parse_g71(s2, 100) in
  let ok = (r(s3, 515) == 0 && r(s3, 522) == 1) ? 1 : 0 in
  record_test(s3, 3, ok);

// T05: valid max num_tracks=168 (all absent, const zone 0)
fn t05(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 168, 7928) in
  let s2 = parse_g71(s1, 12 + (168 * 8)) in
  let ok = (r(s2, 515) == 0 && r(s2, 516) == 168 && r(s2, 521) == 168) ? 1 : 0 in
  record_test(s2, 4, ok);

// T06: valid min max_track_size=128
fn t06(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 128) in
  let s2 = parse_g71(s1, 20) in
  check_err(s2, 5, 0);

// T07: valid max max_track_size=16384
fn t07(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 16384) in
  let s2 = parse_g71(s1, 20) in
  check_err(s2, 6, 0);

// T08: truncated buf_len=0
fn t08(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = parse_g71(s1, 0) in
  check_err(s2, 7, 1);

// T09: truncated buf_len=11
fn t09(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 1, 7928) in
  let s2 = parse_g71(s1, 11) in
  check_err(s2, 8, 1);

// T10..T18: bad magic bytes 0..7 + lowercase 'g'
fn t10(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 0, 88) in check_err(parse_g71(s2, 20), 9, 2);
fn t11(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 1, 88) in check_err(parse_g71(s2, 20), 10, 2);
fn t12(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 2, 88) in check_err(parse_g71(s2, 20), 11, 2);
fn t13(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 3, 95) in check_err(parse_g71(s2, 20), 12, 2);
fn t14(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 4, 50) in check_err(parse_g71(s2, 20), 13, 2);
fn t15(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 5, 54) in check_err(parse_g71(s2, 20), 14, 2);
fn t16(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 6, 52) in check_err(parse_g71(s2, 20), 15, 2);
fn t17(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 7, 48) in check_err(parse_g71(s2, 20), 16, 2);
fn t18(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u8(s1, 0, 103) in check_err(parse_g71(s2, 20), 17, 2);

// T19..T20: bad version
fn t19(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 1, 1, 7928), 20), 18, 3);
fn t20(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 255, 1, 7928), 20), 19, 3);

// T21..T23: bad num_tracks (0, 169, 255)
fn t21(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 0, 7928), 20), 20, 4);
fn t22(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 169, 7928), 2000), 21, 4);
fn t23(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 255, 7928), 3000), 22, 4);

// T24..T27: bad max_track_size (0, 127, 16385, 65535)
fn t24(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 1, 0), 20), 23, 5);
fn t25(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 1, 127), 20), 24, 5);
fn t26(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 1, 16385), 20), 25, 5);
fn t27(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 1, 65535), 20), 26, 5);

// T28..T29: table truncation
fn t28(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 1, 7928), 19), 27, 6);
fn t29(s:ints) -> ints = check_err(parse_g71(wr_hdr(s, 0, 168, 7928), 1355), 28, 6);

// T30..T34: track offset validation (bit-31, high word, below data_start, == buf_len, > buf_len)
fn t30(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 0, 32768, 0) in check_err(parse_g71(s2, 100), 29, 7);
fn t31(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 0, 65535, 0) in check_err(parse_g71(s2, 100), 30, 7);
fn t32(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 19, 0, 0) in check_err(parse_g71(s2, 100), 31, 8);
fn t33(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 100, 0, 0) in check_err(parse_g71(s2, 100), 32, 8);
fn t34(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 500, 0, 0) in check_err(parse_g71(s2, 100), 33, 8);

// T35..T36: valid track offset at exact boundaries (data_start, buf_len - 1)
fn t35(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 20, 0, 0) in check_err(parse_g71(s2, 21), 34, 0);
fn t36(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 99, 0, 0) in check_err(parse_g71(s2, 100), 35, 0);

// T37..T40: speed zone validation (bit-31, 4 < data_start, == buf_len, > buf_len)
fn t37(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_u32le(s1, 16, 0, 32768) in check_err(parse_g71(s2, 100), 36, 9);
fn t38(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 0, 0, 4) in check_err(parse_g71(s2, 100), 37, 10);
fn t39(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 0, 0, 100) in check_err(parse_g71(s2, 100), 38, 10);
fn t40(s:ints) -> ints = let s1 = wr_hdr(s, 0, 1, 7928) in let s2 = wr_entry(s1, 1, 0, 0, 0, 19) in check_err(parse_g71(s2, 100), 39, 10);

// T41..T42: valid mixed absent & present tracks
fn t41(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 3, 7928) in
  let s2 = wr_entry(s1, 3, 0, 36, 0, 0) in
  let s3 = wr_entry(s2, 3, 1, 0, 0, 1) in
  let s4 = wr_entry(s3, 3, 2, 80, 0, 2) in
  let s5 = parse_g71(s4, 120) in
  let ok = (r(s5, 515) == 0 && r(s5, 520) == 2 && r(s5, 521) == 3) ? 1 : 0 in
  record_test(s5, 40, ok);

fn t42(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 2, 7928) in
  let s2 = wr_entry(s1, 2, 0, 28, 0, 0) in
  let s3 = wr_entry(s2, 2, 1, 28, 0, 99) in
  let s4 = parse_g71(s3, 100) in
  let ok = (r(s4, 515) == 0 && r(s4, 521) == 1 && r(s4, 522) == 1) ? 1 : 0 in
  record_test(s4, 41, ok);

// T43..T44: error on second track entry (track_off_oob and bad_speed_zone)
fn t43(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 2, 7928) in
  let s2 = wr_entry(s1, 2, 0, 28, 0, 0) in
  let s3 = wr_entry(s2, 2, 1, 27, 0, 0) in
  check_err(parse_g71(s3, 100), 42, 8);

fn t44(s:ints) -> ints =
  let s1 = wr_hdr(s, 0, 2, 7928) in
  let s2 = wr_entry(s1, 2, 0, 28, 0, 0) in
  let s3 = wr_entry(s2, 2, 1, 28, 0, 150) in
  check_err(parse_g71(s3, 100), 43, 10);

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
  let s1 = w(s, 0, 1194799408) in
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
