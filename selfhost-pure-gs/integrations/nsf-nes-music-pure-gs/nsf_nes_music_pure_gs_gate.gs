// NES Sound Format (.nsf) 128-byte header parser & security verifier (Pure-GS zero-libc)
// Validates "NESM\x1a" magic, version (1..2), total_songs (1..255), start_song (1..total),
// LE16 load/init/play addresses, NTSC/PAL play speeds, 8-byte bankswitch init values,
// PAL/NTSC/dual flags, extra sound chip bitmask (0x3F: VRC6/VRC7/FDS/MMC5/N163/S5B),
// printable ASCII/NUL metadata strings, and reserved zero bytes.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u8(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn rd_le16(s:ints, off:int) -> int =
  rd_u8(s, off) + (rd_u8(s, off + 1) * 256);

fn wr_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn is_nesm_magic(s:ints) -> int =
  (rd_u8(s, 0) == 78 && rd_u8(s, 1) == 69 && rd_u8(s, 2) == 83 && rd_u8(s, 3) == 77 && rd_u8(s, 4) == 26) ? 1 : 0;

fn is_str_byte_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

// State slots (512..526):
//   512: buf_len, 515: err, 516: version, 517: total_songs, 518: start_song
//   519: load_addr, 520: init_addr, 521: play_addr
//   522: ntsc_speed, 523: pal_speed, 524: region_flags, 525: chip_mask
//   526: bad_str

fn str_check_step(s:ints, i:int, base:int) -> ints =
  (is_str_byte_ok(rd_u8(s, base + i)) == 1) ? s : w(s, 526, 1);

fn check_strings(s:ints) -> ints =
  let s1 = w(s, 526, 0) in
  let s2 = iterate(str_check_step, 32, s1, 14) in
  let s3 = iterate(str_check_step, 32, s2, 46) in
  iterate(str_check_step, 32, s3, 78);

fn __l_save_addrs(s:ints, la:int, ia:int, pa:int) -> ints =
  let s1 = w(s, 519, la) in
  let s2 = w(s1, 520, ia) in
  w(s2, 521, pa);

fn __l_save_timing(s:ints, ns:int, ps:int, rf:int, cm:int) -> ints =
  let s1 = w(s, 522, ns) in
  let s2 = w(s1, 523, ps) in
  let s3 = w(s2, 524, rf) in
  w(s3, 525, cm);

fn __l_check_res(s:ints, ver:int) -> ints =
  let r0 = rd_u8(s, 124) in
  let r1 = rd_u8(s, 125) in
  let r2 = rd_u8(s, 126) in
  let r3 = rd_u8(s, 127) in
  (ver == 1 && (r0 != 0 || r1 != 0 || r2 != 0 || r3 != 0)) ? w(s, 515, 13) : s;

fn __l_check_timing(s:ints, ver:int) -> ints =
  let ns = rd_le16(s, 110) in
  let ps = rd_le16(s, 120) in
  let rf = rd_u8(s, 122) in
  let cm = rd_u8(s, 123) in
  ((rf & 252) != 0) ? w(s, 515, 10) :
  ((cm & 192) != 0) ? w(s, 515, 11) :
  ((rf == 0 || (rf & 2) != 0) && ns == 0) ? w(s, 515, 12) :
  ((rf == 1 || (rf & 2) != 0) && ps == 0) ? w(s, 515, 12) :
  __l_check_res(__l_save_timing(s, ns, ps, rf, cm), ver);

fn __l_check_addrs(s:ints, ver:int) -> ints =
  let cm = rd_u8(s, 123) in
  let min_addr = ((cm & 4) != 0) ? 24576 : 32768 in
  let la = rd_le16(s, 8) in
  let ia = rd_le16(s, 10) in
  let pa = rd_le16(s, 12) in
  (la < min_addr) ? w(s, 515, 6) :
  (ia < min_addr) ? w(s, 515, 7) :
  (pa != 0 && pa < min_addr) ? w(s, 515, 8) :
  __l_check_timing(__l_save_addrs(s, la, ia, pa), ver);

fn __l_after_strings(s:ints, ver:int) -> ints =
  (r(s, 526) != 0) ? w(s, 515, 9) :
  __l_check_addrs(s, ver);

fn __l_check_songs(s:ints, ver:int) -> ints =
  let tot = rd_u8(s, 6) in
  let st = rd_u8(s, 7) in
  (tot < 1) ? w(s, 515, 4) :
  (st < 1 || st > tot) ? w(s, 515, 5) :
  let s1 = w(s, 517, tot) in
  let s2 = w(s1, 518, st) in
  __l_after_strings(check_strings(s2), ver);

fn parse_nsf(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 512, buf_len) in
  let s1 = w(s0, 515, 0) in
  let s2 = w(s1, 526, 0) in
  (buf_len < 128) ? w(s2, 515, 1) :
  (is_nesm_magic(s2) != 1) ? w(s2, 515, 2) :
  let ver = rd_u8(s2, 5) in
  (ver != 1 && ver != 2) ? w(s2, 515, 3) :
  __l_check_songs(w(s2, 516, ver), ver);

// Test vector builder (valid 128-byte NSF v1 header)
fn wr_magic(s:ints) -> ints =
  let s1 = wr_u8(s, 0, 78) in
  let s2 = wr_u8(s1, 1, 69) in
  let s3 = wr_u8(s2, 2, 83) in
  let s4 = wr_u8(s3, 3, 77) in
  wr_u8(s4, 4, 26);

fn wr_valid_nsf_a(s:ints) -> ints =
  let s1 = wr_magic(s) in
  let s2 = wr_u8(s1, 5, 1) in
  let s3 = wr_u8(s2, 6, 8) in
  let s4 = wr_u8(s3, 7, 1) in
  let s5 = wr_le16(s4, 8, 32768) in
  let s6 = wr_le16(s5, 10, 32768) in
  wr_le16(s6, 12, 32771);

fn wr_valid_nsf_b(s:ints) -> ints =
  let s1 = wr_u8(s, 14, 78) in
  let s2 = wr_u8(s1, 15, 83) in
  let s3 = wr_u8(s2, 16, 70) in
  let s4 = wr_u8(s3, 46, 65) in
  let s5 = wr_u8(s4, 78, 67) in
  let s6 = wr_le16(s5, 110, 16666) in
  wr_le16(s6, 120, 20000);

fn build_valid_nsf(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 144) in
  wr_valid_nsf_b(wr_valid_nsf_a(s0));

fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  w(s, 4000 + idx, (ok != 0) ? 1 : 0);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == want) ? 1 : 0);

fn rec_ok_valid(s:ints, idx:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == 1 && r(s, 517) == 8 && r(s, 518) == 1 && r(s, 519) == 32768 && r(s, 520) == 32768 && r(s, 521) == 32771) ? 1 : 0);

fn rec_ok_chip(s:ints, idx:int, cm:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 525) == cm) ? 1 : 0);

fn rec_ok_rf(s:ints, idx:int, rf:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 524) == rf) ? 1 : 0);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_valid(parse_nsf(build_valid_nsf(s), 128), 0) in
  let s1 = rec_err(parse_nsf(build_valid_nsf(s0), 256), 1, 0) in
  let s2 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s1), 5, 2), 128), 2, 0) in
  let s3 = rec_err(parse_nsf(wr_u8(wr_u8(build_valid_nsf(s2), 5, 2), 124, 1), 128), 3, 0) in
  let s4 = rec_err(parse_nsf(wr_u8(wr_u8(build_valid_nsf(s3), 6, 255), 7, 255), 128), 4, 0) in
  let s5 = rec_err(parse_nsf(wr_u8(wr_u8(build_valid_nsf(s4), 6, 1), 7, 1), 128), 5, 0) in
  let s6 = rec_err(parse_nsf(wr_le16(build_valid_nsf(s5), 12, 0), 128), 6, 0) in
  let s7 = rec_err(parse_nsf(wr_le16(build_valid_nsf(s6), 8, 65535), 128), 7, 0) in
  let s8 = rec_ok_rf(parse_nsf(wr_u8(build_valid_nsf(s7), 122, 1), 128), 8, 1) in
  rec_ok_rf(parse_nsf(wr_u8(build_valid_nsf(s8), 122, 2), 128), 9, 2);

fn run_tests_b(s:ints) -> ints =
  let s10 = rec_ok_rf(parse_nsf(wr_u8(build_valid_nsf(s), 122, 3), 128), 10, 3) in
  let s11 = rec_ok_rf(parse_nsf(wr_le16(wr_u8(build_valid_nsf(s10), 122, 0), 120, 0), 128), 11, 0) in
  let s12 = rec_ok_rf(parse_nsf(wr_le16(wr_u8(build_valid_nsf(s11), 122, 1), 110, 0), 128), 12, 1) in
  let s13 = rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s12), 123, 1), 128), 13, 1) in
  let s14 = rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s13), 123, 2), 128), 14, 2) in
  let s15 = rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s14), 123, 4), 128), 15, 4) in
  let s16 = rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s15), 123, 8), 128), 16, 8) in
  let s17 = rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s16), 123, 16), 128), 17, 16) in
  let s18 = rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s17), 123, 32), 128), 18, 32) in
  rec_ok_chip(parse_nsf(wr_u8(build_valid_nsf(s18), 123, 63), 128), 19, 63);

fn run_tests_c(s:ints) -> ints =
  let s20 = rec_ok_chip(parse_nsf(wr_le16(wr_le16(wr_le16(wr_u8(build_valid_nsf(s), 123, 4), 8, 24576), 10, 24576), 12, 24576), 128), 20, 4) in
  let s21 = rec_err(parse_nsf(wr_u8(wr_u8(build_valid_nsf(s20), 112, 1), 119, 7), 128), 21, 0) in
  let s22 = rec_err(parse_nsf(build_valid_nsf(s21), 0), 22, 1) in
  let s23 = rec_err(parse_nsf(build_valid_nsf(s22), 127), 23, 1) in
  let s24 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s23), 0, 88), 128), 24, 2) in
  let s25 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s24), 4, 0), 128), 25, 2) in
  let s26 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s25), 5, 0), 128), 26, 3) in
  let s27 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s26), 5, 3), 128), 27, 3) in
  let s28 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s27), 6, 0), 128), 28, 4) in
  rec_err(parse_nsf(wr_u8(build_valid_nsf(s28), 7, 0), 128), 29, 5);

fn run_tests_d(s:ints) -> ints =
  let s30 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s), 7, 9), 128), 30, 5) in
  let s31 = rec_err(parse_nsf(wr_le16(build_valid_nsf(s30), 8, 32767), 128), 31, 6) in
  let s32 = rec_err(parse_nsf(wr_le16(build_valid_nsf(s31), 10, 32767), 128), 32, 7) in
  let s33 = rec_err(parse_nsf(wr_le16(build_valid_nsf(s32), 12, 32767), 128), 33, 8) in
  let s34 = rec_err(parse_nsf(wr_le16(wr_u8(build_valid_nsf(s33), 123, 4), 8, 24575), 128), 34, 6) in
  let s35 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s34), 14, 1), 128), 35, 9) in
  let s36 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s35), 46, 127), 128), 36, 9) in
  let s37 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s36), 109, 31), 128), 37, 9) in
  let s38 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s37), 122, 4), 128), 38, 10) in
  let s39 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s38), 123, 64), 128), 39, 11) in
  let s40 = rec_err(parse_nsf(wr_u8(build_valid_nsf(s39), 123, 128), 128), 40, 11) in
  let s41 = rec_err(parse_nsf(wr_le16(build_valid_nsf(s40), 110, 0), 128), 41, 12) in
  let s42 = rec_err(parse_nsf(wr_le16(wr_u8(build_valid_nsf(s41), 122, 1), 120, 0), 128), 42, 12) in
  rec_err(parse_nsf(wr_u8(build_valid_nsf(s42), 127, 1), 128), 43, 13);

fn sum_step(s:ints, i:int, unused:int) -> ints =
  w(s, 7031, r(s, 7031) + r(s, 4000 + i));

fn main(s:ints) -> ints =
  let s1 = zero_range(s, 4000, 64) in
  let s2 = run_tests_a(s1) in
  let s3 = run_tests_b(s2) in
  let s4 = run_tests_c(s3) in
  let s5 = run_tests_d(s4) in
  let s6 = w(s5, 7031, 0) in
  let s7 = iterate(sum_step, 44, s6, 0) in
  let pc = r(s7, 7031) in
  let s8 = w(s7, 0, 1313166157) in
  let s9 = w(s8, 1, pc) in
  let s10 = w(s9, 2, 44) in
  w(s10, 3, (pc == 44) ? 1 : 0);
