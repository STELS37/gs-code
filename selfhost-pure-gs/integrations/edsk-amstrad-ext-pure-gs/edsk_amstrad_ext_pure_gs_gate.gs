// Pure-GS zero-libc Amstrad CPC Extended .dsk 256-byte header & track-size table validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x4544534B ("EDSK"), pass_count, total_tests, det_sum]
//   512..525   : parser state
//     515: err, 516: num_tracks, 517: num_sides, 518: entry_count,
//     519: non_empty_tracks, 520: cum_track_bytes, 521: total_min_len, 522: bad_creator
//   1024..1279 : 256-byte Extended CPC DSK header buffer (1 byte per int slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_magic, 3=bad_creator, 4=bad_tracks,
//   5=bad_sides, 6=nonzero_unused, 7=track_oob

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn sig_byte(i:int) -> int =
  // "EXTENDED CPC DSK File\r\nDisk-Info\r\n" (34 bytes)
  (i == 0) ? 69 : (i == 1) ? 88 : (i == 2) ? 84 : (i == 3) ? 69 :
  (i == 4) ? 78 : (i == 5) ? 68 : (i == 6) ? 69 : (i == 7) ? 68 :
  (i == 8) ? 32 : (i == 9) ? 67 : (i == 10) ? 80 : (i == 11) ? 67 :
  (i == 12) ? 32 : (i == 13) ? 68 : (i == 14) ? 83 : (i == 15) ? 75 :
  (i == 16) ? 32 : (i == 17) ? 70 : (i == 18) ? 105 : (i == 19) ? 108 :
  (i == 20) ? 101 : (i == 21) ? 13 : (i == 22) ? 10 : (i == 23) ? 68 :
  (i == 24) ? 105 : (i == 25) ? 115 : (i == 26) ? 107 : (i == 27) ? 45 :
  (i == 28) ? 73 : (i == 29) ? 110 : (i == 30) ? 102 : (i == 31) ? 111 :
  (i == 32) ? 13 : 10;

fn wr_sig_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, sig_byte(i));

fn check_sig_step(s:ints, i:int, dummy:int) -> ints =
  let ok = (b(s, i) == sig_byte(i)) ? 1 : 0 in
  (ok == 1) ? s : w(s, 523, 1);

fn creator_char_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn check_creator_step(s:ints, i:int, dummy:int) -> ints =
  let ok = creator_char_ok(b(s, 34 + i)) in
  (ok == 1) ? s : w(s, 522, 1);

fn zero_hdr_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn walk_tracks_step(s:ints, i:int, count:int) -> ints =
  (i >= count) ? s :
  let msb = b(s, 52 + i) in
  (msb == 0) ? s :
  let s1 = add_at(s, 519, 1) in
  add_at(s1, 520, msb * 256);

fn __init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  let s7 = w(s6, 521, 0) in
  let s8 = w(s7, 522, 0) in
  w(s8, 523, 0);

fn __after_walk(s:ints, declared_len:int) -> ints =
  let total = 256 + r(s, 520) in
  let s1 = w(s, 521, total) in
  (declared_len < total) ? w(s1, 515, 7) : s1;

fn __save_geom(s:ints, trk:int, sides:int, count:int) -> ints =
  let s1 = w(s, 516, trk) in
  let s2 = w(s1, 517, sides) in
  w(s2, 518, count);

fn __check_table(s:ints, declared_len:int) -> ints =
  let trk = b(s, 48) in
  (trk < 1 || trk > 84) ? w(s, 515, 4) :
  let sides = b(s, 49) in
  (sides < 1 || sides > 2) ? w(s, 515, 5) :
  (b(s, 50) != 0 || b(s, 51) != 0) ? w(s, 515, 6) :
  let count = trk * sides in
  let s1 = __save_geom(s, trk, sides, count) in
  let s2 = iterate(walk_tracks_step, 168, s1, count) in
  __after_walk(s2, declared_len);

fn __after_sig_creator(s:ints, declared_len:int) -> ints =
  (r(s, 523) != 0) ? w(s, 515, 2) :
  (r(s, 522) != 0) ? w(s, 515, 3) :
  __check_table(s, declared_len);

fn __parse_full(s:ints, declared_len:int) -> ints =
  let s1 = iterate(check_sig_step, 34, s, 0) in
  let s2 = iterate(check_creator_step, 14, s1, 0) in
  __after_sig_creator(s2, declared_len);

fn parse_edsk(s:ints, hdr_len:int, declared_len:int) -> ints =
  let s0 = __init_state(s) in
  (hdr_len < 256) ? w(s0, 515, 1) :
  __parse_full(s0, declared_len);

fn build_valid_edsk(s:ints, trk:int, sides:int, msb:int) -> ints =
  // Builds a valid 256B header with 1st track size = msb * 256 (0 if msb==0)
  let s1 = iterate(zero_hdr_step, 256, s, 0) in
  let s2 = iterate(wr_sig_step, 34, s1, 0) in
  let s3 = wr_u8(s2, 34, 67) in
  let s4 = wr_u8(s3, 35, 80) in
  let s5 = wr_u8(s4, 36, 67) in
  let s6 = wr_u8(s5, 48, trk) in
  let s7 = wr_u8(s6, 49, sides) in
  wr_u8(s7, 52, msb);

fn rec(s:ints, tid:int, cond:int) -> ints =
  let ok = (cond != 0) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, ok) in
  add_at(s1, 7031, ok * (tid + 1));

fn rec_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  rec(s, tid, ok);

fn def_byte_err(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  // Default valid 40 tracks x 1 side, track 0 = 20*256 = 5120B, min total = 5376
  rec_err(parse_edsk(wr_u8(build_valid_edsk(s, 40, 1, 20), off, val), 256, 5376), tid, exp);

fn check_t0(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 40 && r(s, 517) == 1 && r(s, 518) == 40
    && r(s, 519) == 1 && r(s, 520) == 5120 && r(s, 521) == 5376) ? 1 : 0 in
  rec(s, 0, ok);

fn check_t1(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 84 && r(s, 517) == 2 && r(s, 518) == 168
    && r(s, 519) == 2 && r(s, 520) == 65792 && r(s, 521) == 66048) ? 1 : 0 in
  rec(s, 1, ok);

fn check_t2(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 519) == 0 && r(s, 520) == 0 && r(s, 521) == 256) ? 1 : 0 in
  rec(s, 2, ok);

fn run_tests_a(s:ints) -> ints =
  let s0 = check_t0(parse_edsk(build_valid_edsk(s, 40, 1, 20), 256, 5376)) in
  let s1 = check_t1(parse_edsk(wr_u8(build_valid_edsk(s0, 84, 2, 255), 219, 2), 256, 66048)) in
  let s2 = check_t2(parse_edsk(build_valid_edsk(s1, 1, 1, 0), 256, 256)) in
  let s3 = rec_err(parse_edsk(build_valid_edsk(s2, 40, 1, 20), 256, 10000), 3, 0) in
  let s4 = rec_err(parse_edsk(wr_u8(wr_u8(build_valid_edsk(s3, 40, 1, 20), 34, 32), 47, 126), 256, 5376), 4, 0) in
  let s5 = rec_err(parse_edsk(wr_u8(build_valid_edsk(s4, 1, 1, 1), 53, 255), 256, 512), 5, 0) in
  let s6 = rec_err(parse_edsk(build_valid_edsk(s5, 40, 1, 20), 0, 5376), 6, 1) in
  let s7 = rec_err(parse_edsk(build_valid_edsk(s6, 40, 1, 20), 34, 5376), 7, 1) in
  let s8 = rec_err(parse_edsk(build_valid_edsk(s7, 40, 1, 20), 255, 5376), 8, 1) in
  let s9 = def_byte_err(s8, 9, 0, 65, 2) in
  def_byte_err(s9, 10, 1, 0, 2);

fn run_tests_b(s:ints) -> ints =
  let s11 = def_byte_err(s, 11, 8, 65, 2) in
  let s12 = def_byte_err(s11, 12, 16, 65, 2) in
  let s13 = def_byte_err(s12, 13, 21, 10, 2) in
  let s14 = def_byte_err(s13, 14, 22, 13, 2) in
  let s15 = def_byte_err(s14, 15, 23, 100, 2) in
  let s16 = def_byte_err(s15, 16, 31, 79, 2) in
  let s17 = def_byte_err(s16, 17, 32, 0, 2) in
  let s18 = def_byte_err(s17, 18, 33, 0, 2) in
  let s19 = def_byte_err(s18, 19, 34, 1, 3) in
  let s20 = def_byte_err(s19, 20, 35, 31, 3) in
  def_byte_err(s20, 21, 40, 127, 3);

fn run_tests_c(s:ints) -> ints =
  let s22 = def_byte_err(s, 22, 42, 128, 3) in
  let s23 = def_byte_err(s22, 23, 47, 255, 3) in
  let s24 = def_byte_err(s23, 24, 46, 10, 3) in
  let s25 = def_byte_err(s24, 25, 48, 0, 4) in
  let s26 = def_byte_err(s25, 26, 48, 85, 4) in
  let s27 = def_byte_err(s26, 27, 48, 255, 4) in
  let s28 = def_byte_err(s27, 28, 49, 0, 5) in
  let s29 = def_byte_err(s28, 29, 49, 3, 5) in
  let s30 = def_byte_err(s29, 30, 49, 255, 5) in
  let s31 = def_byte_err(s30, 31, 50, 1, 6) in
  def_byte_err(s31, 32, 51, 1, 6);

fn run_tests_d(s:ints) -> ints =
  let s33 = def_byte_err(s, 33, 50, 255, 6) in
  let s34 = def_byte_err(s33, 34, 51, 128, 6) in
  let s35 = rec_err(parse_edsk(build_valid_edsk(s34, 40, 1, 20), 256, 5375), 35, 7) in
  let s36 = rec_err(parse_edsk(build_valid_edsk(s35, 40, 1, 20), 256, 256), 36, 7) in
  let s37 = rec_err(parse_edsk(build_valid_edsk(s36, 40, 1, 20), 256, 0), 37, 7) in
  let s38 = rec_err(parse_edsk(wr_u8(build_valid_edsk(s37, 2, 1, 1), 53, 1), 256, 767), 38, 7) in
  let s39 = rec_err(parse_edsk(wr_u8(build_valid_edsk(s38, 2, 1, 1), 53, 1), 256, 768), 39, 0) in
  let s40 = rec_err(parse_edsk(build_valid_edsk(s39, 84, 2, 255), 256, 65535), 40, 7) in
  let s41 = rec_err(parse_edsk(build_valid_edsk(s40, 84, 2, 255), 256, 65536), 41, 0) in
  let s42 = rec_err(parse_edsk(build_valid_edsk(s41, 1, 2, 10), 256, 2816), 42, 0) in
  rec_err(parse_edsk(wr_u8(build_valid_edsk(s42, 1, 2, 10), 53, 1), 256, 3071), 43, 7);

fn sum_pass_step(s:ints, i:int, dummy:int) -> ints =
  let v = r(s, 4000 + i) in
  add_at(s, 1, v);

fn write_hdr(s:ints) -> ints =
  let d = r(s, 7031) in
  // 0x4544534B ("EDSK") = 1162105675
  let s1 = w(s, 0, 1162105675) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, d);

fn main(s:ints) -> ints =
  let s1 = run_tests_a(s) in
  let s2 = run_tests_b(s1) in
  let s3 = run_tests_c(s2) in
  let s4 = run_tests_d(s3) in
  let s5 = w(s4, 1, 0) in
  let s6 = iterate(sum_pass_step, 44, s5, 0) in
  write_hdr(s6);
