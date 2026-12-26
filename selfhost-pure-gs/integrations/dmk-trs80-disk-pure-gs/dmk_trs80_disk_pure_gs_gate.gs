// Pure-GS zero-libc TRS-80 .dmk floppy disk image 16-byte header & track length validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x444D4B31 ("DMK1"), pass_count, total_tests, det_sum]
//   512..525   : parser state
//     515: err, 516: write_protect, 517: num_tracks, 518: track_len,
//     519: flags, 520: sides, 521: real_disk_flag, 522: expected_len
//   1024..1039 : 16-byte .dmk header buffer (1 byte per int slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_wp, 3=bad_tracks, 4=bad_track_len,
//   5=bad_flags, 6=nonzero_reserved, 7=bad_magic, 8=size_mismatch

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn u16_le(s:ints, off:int) -> int = b(s, off) + (b(s, off + 1) * 256);

fn wr_u16_le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn wr_magic(s:ints, m0:int, m1:int, m2:int, m3:int) -> ints =
  let s1 = wr_u8(s, 12, m0) in
  let s2 = wr_u8(s1, 13, m1) in
  let s3 = wr_u8(s2, 14, m2) in
  wr_u8(s3, 15, m3);

fn reserved_zero_ok(s:ints) -> int =
  (b(s, 5) == 0 && b(s, 6) == 0 && b(s, 7) == 0 && b(s, 8) == 0
    && b(s, 9) == 0 && b(s, 10) == 0 && b(s, 11) == 0) ? 1 : 0;

fn magic_kind(s:ints) -> int =
  // Returns 0=virtual (0x00000000), 1=real (0x12345678 LE: 78 56 34 12), -1=invalid
  let m0 = b(s, 12) in
  let m1 = b(s, 13) in
  let m2 = b(s, 14) in
  let m3 = b(s, 15) in
  (m0 == 0 && m1 == 0 && m2 == 0 && m3 == 0) ? 0 :
  (m0 == 120 && m1 == 86 && m2 == 52 && m3 == 18) ? 1 : -1;

fn __init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  let s7 = w(s6, 521, 0) in
  w(s7, 522, 0);

fn __save_parsed(s:ints, wp:int, trk:int, tlen:int, flg:int, sides:int, mk:int, exp:int) -> ints =
  let s1 = w(s, 516, wp) in
  let s2 = w(s1, 517, trk) in
  let s3 = w(s2, 518, tlen) in
  let s4 = w(s3, 519, flg) in
  let s5 = w(s4, 520, sides) in
  let s6 = w(s5, 521, mk) in
  w(s6, 522, exp);

fn __check_fields(s:ints, hdr_len:int, declared_len:int) -> ints =
  (hdr_len < 16) ? w(s, 515, 1) :
  let wp = b(s, 0) in
  (wp != 0 && wp != 255) ? w(s, 515, 2) :
  let trk = b(s, 1) in
  (trk < 1 || trk > 80) ? w(s, 515, 3) :
  let tlen = u16_le(s, 2) in
  (tlen < 128 || tlen > 16384) ? w(s, 515, 4) :
  let flg = b(s, 4) in
  ((flg & 47) != 0) ? w(s, 515, 5) :
  (reserved_zero_ok(s) == 0) ? w(s, 515, 6) :
  let mk = magic_kind(s) in
  (mk < 0) ? w(s, 515, 7) :
  let sides = ((flg & 16) != 0) ? 1 : 2 in
  let exp = 16 + (trk * sides * tlen) in
  (declared_len != exp) ? w(s, 515, 8) :
  __save_parsed(s, wp, trk, tlen, flg, sides, mk, exp);

fn parse_dmk(s:ints, hdr_len:int, declared_len:int) -> ints =
  __check_fields(__init_state(s), hdr_len, declared_len);

fn build_valid_dmk(s:ints, wp:int, trk:int, tlen:int, flg:int) -> ints =
  let s1 = wr_u8(s, 0, wp) in
  let s2 = wr_u8(s1, 1, trk) in
  let s3 = wr_u16_le(s2, 2, tlen) in
  let s4 = wr_u8(s3, 4, flg) in
  let s5 = wr_u8(s4, 5, 0) in
  let s6 = wr_u8(s5, 6, 0) in
  let s7 = wr_u8(s6, 7, 0) in
  let s8 = wr_u8(s7, 8, 0) in
  let s9 = wr_u8(s8, 9, 0) in
  let s10 = wr_u8(s9, 10, 0) in
  let s11 = wr_u8(s10, 11, 0) in
  wr_magic(s11, 0, 0, 0, 0);

fn rec(s:ints, tid:int, cond:int) -> ints =
  let ok = (cond != 0) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, ok) in
  add_at(s1, 7031, ok * (tid + 1));

fn rec_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  rec(s, tid, ok);

fn def_byte_err(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  // Default valid SS 40-track 6400B -> 16 + 40 * 1 * 6400 = 256016
  rec_err(parse_dmk(wr_u8(build_valid_dmk(s, 0, 40, 6400, 16), off, val), 16, 256016), tid, exp);

fn check_t0(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 0 && r(s, 517) == 40 && r(s, 518) == 6400
    && r(s, 519) == 16 && r(s, 520) == 1 && r(s, 521) == 0 && r(s, 522) == 256016) ? 1 : 0 in
  rec(s, 0, ok);

fn check_t1(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 255 && r(s, 517) == 80 && r(s, 518) == 16384
    && r(s, 519) == 0 && r(s, 520) == 2 && r(s, 522) == 2621456) ? 1 : 0 in
  rec(s, 1, ok);

fn check_t2(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 521) == 1 && r(s, 522) == 144) ? 1 : 0 in
  rec(s, 2, ok);

fn run_tests_a(s:ints) -> ints =
  let s0 = check_t0(parse_dmk(build_valid_dmk(s, 0, 40, 6400, 16), 16, 256016)) in
  let s1 = check_t1(parse_dmk(build_valid_dmk(s0, 255, 80, 16384, 0), 16, 2621456)) in
  let s2 = check_t2(parse_dmk(wr_magic(build_valid_dmk(s1, 0, 1, 128, 16), 120, 86, 52, 18), 16, 144)) in
  let s3 = rec_err(parse_dmk(build_valid_dmk(s2, 0, 40, 6400, 64), 16, 512016), 3, 0) in
  let s4 = rec_err(parse_dmk(build_valid_dmk(s3, 0, 40, 6400, 128), 16, 512016), 4, 0) in
  let s5 = rec_err(parse_dmk(build_valid_dmk(s4, 0, 40, 6400, 80), 16, 256016), 5, 0) in
  let s6 = rec_err(parse_dmk(build_valid_dmk(s5, 0, 40, 6400, 144), 16, 256016), 6, 0) in
  let s7 = rec_err(parse_dmk(build_valid_dmk(s6, 0, 40, 6400, 192), 16, 512016), 7, 0) in
  let s8 = rec_err(parse_dmk(build_valid_dmk(s7, 0, 40, 6400, 208), 16, 256016), 8, 0) in
  let s9 = rec_err(parse_dmk(build_valid_dmk(s8, 0, 40, 6400, 16), 0, 256016), 9, 1) in
  rec_err(parse_dmk(build_valid_dmk(s9, 0, 40, 6400, 16), 15, 256016), 10, 1);

fn run_tests_b(s:ints) -> ints =
  let s11 = def_byte_err(s, 11, 0, 1, 2) in
  let s12 = def_byte_err(s11, 12, 0, 127, 2) in
  let s13 = def_byte_err(s12, 13, 0, 254, 2) in
  let s14 = def_byte_err(s13, 14, 1, 0, 3) in
  let s15 = def_byte_err(s14, 15, 1, 81, 3) in
  let s16 = def_byte_err(s15, 16, 1, 255, 3) in
  let s17 = rec_err(parse_dmk(build_valid_dmk(s16, 0, 40, 0, 16), 16, 16), 17, 4) in
  let s18 = rec_err(parse_dmk(build_valid_dmk(s17, 0, 40, 127, 16), 16, 5096), 18, 4) in
  let s19 = rec_err(parse_dmk(build_valid_dmk(s18, 0, 40, 16385, 16), 16, 655416), 19, 4) in
  let s20 = rec_err(parse_dmk(build_valid_dmk(s19, 0, 40, 65535, 16), 16, 2621416), 20, 4) in
  def_byte_err(s20, 21, 4, 1, 5);

fn run_tests_c(s:ints) -> ints =
  let s22 = def_byte_err(s, 22, 4, 2, 5) in
  let s23 = def_byte_err(s22, 23, 4, 4, 5) in
  let s24 = def_byte_err(s23, 24, 4, 8, 5) in
  let s25 = def_byte_err(s24, 25, 4, 32, 5) in
  let s26 = def_byte_err(s25, 26, 4, 255, 5) in
  let s27 = def_byte_err(s26, 27, 5, 1, 6) in
  let s28 = def_byte_err(s27, 28, 6, 1, 6) in
  let s29 = def_byte_err(s28, 29, 7, 1, 6) in
  let s30 = def_byte_err(s29, 30, 8, 1, 6) in
  let s31 = def_byte_err(s30, 31, 9, 1, 6) in
  def_byte_err(s31, 32, 10, 1, 6);

fn run_tests_d(s:ints) -> ints =
  let s33 = def_byte_err(s, 33, 11, 255, 6) in
  let s34 = def_byte_err(s33, 34, 12, 1, 7) in
  let s35 = def_byte_err(s34, 35, 13, 1, 7) in
  let s36 = def_byte_err(s35, 36, 14, 1, 7) in
  let s37 = def_byte_err(s36, 37, 15, 1, 7) in
  let s38 = rec_err(parse_dmk(wr_magic(build_valid_dmk(s37, 0, 40, 6400, 16), 18, 52, 86, 120), 16, 256016), 38, 7) in
  let s39 = rec_err(parse_dmk(wr_magic(build_valid_dmk(s38, 0, 40, 6400, 16), 120, 86, 52, 19), 16, 256016), 39, 7) in
  let s40 = rec_err(parse_dmk(build_valid_dmk(s39, 0, 40, 6400, 16), 16, 256015), 40, 8) in
  let s41 = rec_err(parse_dmk(build_valid_dmk(s40, 0, 40, 6400, 16), 16, 256017), 41, 8) in
  let s42 = rec_err(parse_dmk(build_valid_dmk(s41, 0, 40, 6400, 16), 16, 512016), 42, 8) in
  rec_err(parse_dmk(build_valid_dmk(s42, 0, 40, 6400, 16), 16, 0), 43, 8);

fn sum_pass_step(s:ints, i:int, dummy:int) -> ints =
  let v = r(s, 4000 + i) in
  add_at(s, 1, v);

fn write_hdr(s:ints) -> ints =
  let d = r(s, 7031) in
  // 0x444D4B31 ("DMK1") = 1145916209
  let s1 = w(s, 0, 1145916209) in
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
