// Pure-GS zero-libc Apple II .nib GCR nibble floppy track & sector prologue/epilogue validator.
// Strict linear s:ints, single flat iterate() state machine, no nested iterate.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x4E494231 ("NIB1"), pass_count, total_tests, det_sum]
//   512..530   : parser state
//     512: buf_len, 513: pos, 514: done, 515: err
//     516: sec_count, 517: last_vol, 518: last_trk, 519: last_sec
//     520: mode (0=addr_prolog, 1=data_prolog, 2=data_epilog)
//   1024..3999 : input byte buffer (1 byte per int slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=no_sectors/empty, 2=bad_addr_prolog, 3=bad_44_encoding,
//   4=bad_checksum, 5=oob_track, 6=oob_sector, 7=bad_addr_epilog,
//   8=missing_data_field, 9=bad_data_prolog, 10=missing_data_epilog,
//   11=bad_data_epilog, 12=premature_d5_in_data, 13=too_many_sectors,
//   14=bad_full_image_geom

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn enc44_odd(v:int) -> int = ((v >> 1) | 170) & 255;
fn enc44_even(v:int) -> int = (v | 170) & 255;
fn dec44(odd:int, even:int) -> int = (((odd << 1) | 1) & even) & 255;
fn is_44_ok(odd:int, even:int) -> int =
  (((odd & 170) == 170) && ((even & 170) == 170)) ? 1 : 0;

fn wr_44(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, enc44_odd(v)) in
  wr_u8(s1, off + 1, enc44_even(v));

fn is_addr_prolog(s:ints, off:int) -> int =
  (b(s, off) == 213 && b(s, off + 1) == 170 && b(s, off + 2) == 150) ? 1 : 0;

fn is_data_prolog(s:ints, off:int) -> int =
  (b(s, off) == 213 && b(s, off + 1) == 170 && b(s, off + 2) == 173) ? 1 : 0;

fn is_epilog(s:ints, off:int) -> int =
  (b(s, off) == 222 && b(s, off + 1) == 170 && b(s, off + 2) == 235) ? 1 : 0;

fn check_full_geom(declared_len:int) -> int =
  (declared_len == 232960 && (declared_len % 6656) == 0 && (declared_len / 6656) == 35) ? 0 : 14;

fn __set_err(s:ints, code:int) -> ints =
  let s1 = w(s, 515, code) in
  w(s1, 514, 1);

fn __save_addr(s:ints, pos:int, vol:int, trk:int, sec:int) -> ints =
  let s1 = w(s, 517, vol) in
  let s2 = w(s1, 518, trk) in
  let s3 = w(s2, 519, sec) in
  let s4 = w(s3, 513, pos + 14) in
  w(s4, 520, 1);

fn __parse_addr_field(s:ints, pos:int, buf_len:int) -> ints =
  (pos + 14 > buf_len) ? __set_err(s, 2) :
  (is_addr_prolog(s, pos) == 0) ? __set_err(s, 2) :
  let vo = b(s, pos + 3) in
  let ve = b(s, pos + 4) in
  let to = b(s, pos + 5) in
  let te = b(s, pos + 6) in
  let so = b(s, pos + 7) in
  let se = b(s, pos + 8) in
  let co = b(s, pos + 9) in
  let ce = b(s, pos + 10) in
  (is_44_ok(vo, ve) == 0 || is_44_ok(to, te) == 0 || is_44_ok(so, se) == 0 || is_44_ok(co, ce) == 0) ? __set_err(s, 3) :
  let vol = dec44(vo, ve) in
  let trk = dec44(to, te) in
  let sec = dec44(so, se) in
  let cks = dec44(co, ce) in
  (cks != (vol ^ trk ^ sec)) ? __set_err(s, 4) :
  (trk > 34) ? __set_err(s, 5) :
  (sec > 15) ? __set_err(s, 6) :
  (is_epilog(s, pos + 11) == 0) ? __set_err(s, 7) :
  __save_addr(s, pos, vol, trk, sec);

fn __step_addr_prolog(s:ints, pos:int, buf_len:int) -> ints =
  (r(s, 516) >= 16) ? __set_err(s, 13) :
  (pos >= buf_len) ? ((r(s, 516) == 0) ? __set_err(s, 1) : w(s, 514, 1)) :
  let c = b(s, pos) in
  (c == 255) ? w(s, 513, pos + 1) :
  (c == 213) ? __parse_addr_field(s, pos, buf_len) :
  __set_err(s, 2);

fn __step_data_prolog(s:ints, pos:int, buf_len:int) -> ints =
  (pos >= buf_len) ? __set_err(s, 8) :
  let c = b(s, pos) in
  (c == 255) ? w(s, 513, pos + 1) :
  (pos + 3 > buf_len) ? __set_err(s, 9) :
  (is_data_prolog(s, pos) == 0) ? __set_err(s, 9) :
  let s1 = w(s, 513, pos + 3) in
  w(s1, 520, 2);

fn __finish_data_epilog(s:ints, pos:int) -> ints =
  let s1 = add_at(s, 516, 1) in
  let s2 = w(s1, 513, pos + 3) in
  w(s2, 520, 0);

fn __step_data_epilog(s:ints, pos:int, buf_len:int) -> ints =
  (pos >= buf_len) ? __set_err(s, 10) :
  let c = b(s, pos) in
  (c == 213) ? __set_err(s, 12) :
  (c == 222) ? ((pos + 3 > buf_len || is_epilog(s, pos) == 0) ? __set_err(s, 11) : __finish_data_epilog(s, pos)) :
  w(s, 513, pos + 1);

fn nib_step(s:ints, i:int, buf_len:int) -> ints =
  let done = r(s, 514) in
  let mode = r(s, 520) in
  let pos = r(s, 513) in
  (done != 0) ? s :
  (mode == 0) ? __step_addr_prolog(s, pos, buf_len) :
  (mode == 1) ? __step_data_prolog(s, pos, buf_len) :
  __step_data_epilog(s, pos, buf_len);

fn __init_state(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 512, buf_len) in
  let s2 = w(s1, 513, 0) in
  let s3 = w(s2, 514, 0) in
  let s4 = w(s3, 515, 0) in
  let s5 = w(s4, 516, 0) in
  let s6 = w(s5, 517, 0) in
  let s7 = w(s6, 518, 0) in
  let s8 = w(s7, 519, 0) in
  w(s8, 520, 0);

fn __check_done(s:ints) -> ints =
  (r(s, 514) == 0) ? __set_err(s, 13) : s;

fn __run_parse(s:ints, buf_len:int) -> ints =
  (buf_len <= 0) ? __set_err(s, 1) :
  __check_done(iterate(nib_step, 512, s, buf_len));

fn parse_nib(s:ints, buf_len:int) -> ints =
  __run_parse(__init_state(s, buf_len), buf_len);

fn wr_sector(s:ints, off:int, vol:int, trk:int, sec:int) -> ints =
  // 24 bytes: D5 AA 96 (3B) + 4-and-4 V,T,S,C (8B) + DE AA EB (3B) + D5 AA AD (3B) + 4B data + DE AA EB (3B)
  let cks = vol ^ trk ^ sec in
  let s1 = wr_u8(s, off, 213) in
  let s2 = wr_u8(s1, off + 1, 170) in
  let s3 = wr_u8(s2, off + 2, 150) in
  let s4 = wr_44(s3, off + 3, vol) in
  let s5 = wr_44(s4, off + 5, trk) in
  let s6 = wr_44(s5, off + 7, sec) in
  let s7 = wr_44(s6, off + 9, cks) in
  let s8 = wr_u8(s7, off + 11, 222) in
  let s9 = wr_u8(s8, off + 12, 170) in
  let s10 = wr_u8(s9, off + 13, 235) in
  let s11 = wr_u8(s10, off + 14, 213) in
  let s12 = wr_u8(s11, off + 15, 170) in
  let s13 = wr_u8(s12, off + 16, 173) in
  let s14 = wr_u8(s13, off + 17, 150) in
  let s15 = wr_u8(s14, off + 18, 151) in
  let s16 = wr_u8(s15, off + 19, 152) in
  let s17 = wr_u8(s16, off + 20, 153) in
  let s18 = wr_u8(s17, off + 21, 222) in
  let s19 = wr_u8(s18, off + 22, 170) in
  wr_u8(s19, off + 23, 235);

fn build_one_sec(s:ints, vol:int, trk:int, sec:int) -> ints =
  wr_sector(s, 0, vol, trk, sec);

fn build_two_sec(s:ints) -> ints =
  let s1 = wr_sector(s, 0, 254, 0, 0) in
  wr_sector(s1, 24, 254, 0, 1);

fn build_sec_with_sync(s:ints) -> ints =
  let s1 = wr_u8(s, 0, 255) in
  let s2 = wr_u8(s1, 1, 255) in
  let s3 = wr_sector(s2, 2, 254, 17, 8) in
  let s4 = wr_u8(s3, 26, 255) in
  wr_u8(s4, 27, 255);

fn build_three_sec(s:ints) -> ints =
  let s1 = wr_sector(s, 0, 254, 34, 13) in
  let s2 = wr_sector(s1, 24, 254, 34, 14) in
  wr_sector(s2, 48, 254, 34, 15);

fn build_gap_between(s:ints) -> ints =
  // Address field + 2x FF gap + data field (26 bytes total)
  let s1 = wr_sector(s, 0, 254, 5, 3) in
  let s2 = wr_u8(s1, 14, 255) in
  let s3 = wr_u8(s2, 15, 255) in
  let s4 = wr_u8(s3, 16, 213) in
  let s5 = wr_u8(s4, 17, 170) in
  let s6 = wr_u8(s5, 18, 173) in
  let s7 = wr_u8(s6, 19, 150) in
  let s8 = wr_u8(s7, 20, 151) in
  let s9 = wr_u8(s8, 21, 152) in
  let s10 = wr_u8(s9, 22, 153) in
  let s11 = wr_u8(s10, 23, 222) in
  let s12 = wr_u8(s11, 24, 170) in
  wr_u8(s12, 25, 235);

fn rec(s:ints, tid:int, cond:int) -> ints =
  let ok = (cond != 0) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, ok) in
  add_at(s1, 7031, ok * (tid + 1));

fn rec_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  rec(s, tid, ok);

fn sec_byte_err(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  rec_err(parse_nib(wr_u8(build_one_sec(s, 254, 0, 0), off, val), 24), tid, exp);

fn sec_len_err(s:ints, tid:int, len:int, exp:int) -> ints =
  rec_err(parse_nib(build_one_sec(s, 254, 0, 0), len), tid, exp);

fn geom_test(s:ints, tid:int, decl:int, exp:int) -> ints =
  let ok = (check_full_geom(decl) == exp) ? 1 : 0 in
  rec(s, tid, ok);

fn check_t0(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 1 && r(s, 517) == 254 && r(s, 518) == 0 && r(s, 519) == 0) ? 1 : 0 in
  rec(s, 0, ok);

fn check_t1(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 2 && r(s, 519) == 1) ? 1 : 0 in
  rec(s, 1, ok);

fn check_t2(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 1 && r(s, 518) == 17 && r(s, 519) == 8) ? 1 : 0 in
  rec(s, 2, ok);

fn check_t3(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 3 && r(s, 518) == 34 && r(s, 519) == 15) ? 1 : 0 in
  rec(s, 3, ok);

fn check_t4(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 1 && r(s, 518) == 5 && r(s, 519) == 3) ? 1 : 0 in
  rec(s, 4, ok);

fn run_tests_a(s:ints) -> ints =
  let s0 = check_t0(parse_nib(build_one_sec(s, 254, 0, 0), 24)) in
  let s1 = check_t1(parse_nib(build_two_sec(s0), 48)) in
  let s2 = check_t2(parse_nib(build_sec_with_sync(s1), 28)) in
  let s3 = check_t3(parse_nib(build_three_sec(s2), 72)) in
  let s4 = check_t4(parse_nib(build_gap_between(s3), 26)) in
  let s5 = rec_err(parse_nib(build_one_sec(s4, 0, 0, 0), 24), 5, 0) in
  let s6 = rec_err(parse_nib(build_one_sec(s5, 255, 34, 15), 24), 6, 0) in
  let s7 = geom_test(s6, 7, 232960, 0) in
  let s8 = geom_test(s7, 8, 0, 14) in
  let s9 = geom_test(s8, 9, 6656, 14) in
  geom_test(s9, 10, 6655, 14);

fn run_tests_b(s:ints) -> ints =
  let s11 = geom_test(s, 11, 226304, 14) in
  let s12 = geom_test(s11, 12, 239616, 14) in
  let s13 = geom_test(s12, 13, 232961, 14) in
  let s14 = rec_err(parse_nib(s13, 0), 14, 1) in
  let s15 = rec_err(parse_nib(wr_u8(wr_u8(s14, 0, 255), 1, 255), 2), 15, 1) in
  let s16 = sec_byte_err(s15, 16, 0, 0, 2) in
  let s17 = sec_byte_err(s16, 17, 1, 0, 2) in
  let s18 = sec_byte_err(s17, 18, 2, 173, 2) in
  let s19 = sec_len_err(s18, 19, 1, 2) in
  let s20 = sec_len_err(s19, 20, 13, 2) in
  sec_byte_err(s20, 21, 3, 0, 3);

fn run_tests_c(s:ints) -> ints =
  let s22 = sec_byte_err(s, 22, 4, 0, 3) in
  let s23 = sec_byte_err(s22, 23, 5, 127, 3) in
  let s24 = sec_byte_err(s23, 24, 10, 85, 3) in
  let s25 = sec_byte_err(s24, 25, 9, enc44_odd(1), 4) in
  let s26 = sec_byte_err(s25, 26, 10, enc44_even(1), 4) in
  let s27 = rec_err(parse_nib(build_one_sec(s26, 254, 35, 0), 24), 27, 5) in
  let s28 = rec_err(parse_nib(build_one_sec(s27, 254, 255, 0), 24), 28, 5) in
  let s29 = rec_err(parse_nib(build_one_sec(s28, 254, 0, 16), 24), 29, 6) in
  let s30 = rec_err(parse_nib(build_one_sec(s29, 254, 0, 255), 24), 30, 6) in
  let s31 = sec_byte_err(s30, 31, 11, 0, 7) in
  sec_byte_err(s31, 32, 12, 0, 7);

fn run_tests_d(s:ints) -> ints =
  let s33 = sec_byte_err(s, 33, 13, 0, 7) in
  let s34 = sec_len_err(s33, 34, 14, 8) in
  let s35 = sec_len_err(s34, 35, 15, 9) in
  let s36 = sec_len_err(s35, 36, 16, 9) in
  let s37 = sec_byte_err(s36, 37, 14, 0, 9) in
  let s38 = sec_byte_err(s37, 38, 15, 0, 9) in
  let s39 = sec_byte_err(s38, 39, 16, 150, 9) in
  let s40 = sec_len_err(s39, 40, 21, 10) in
  let s41 = sec_len_err(s40, 41, 22, 11) in
  let s42 = sec_byte_err(s41, 42, 23, 0, 11) in
  sec_byte_err(s42, 43, 19, 213, 12);

fn sum_pass_step(s:ints, i:int, dummy:int) -> ints =
  let v = r(s, 4000 + i) in
  add_at(s, 1, v);

fn write_hdr(s:ints) -> ints =
  let d = r(s, 7031) in
  // 0x4E494231 ("NIB1") = 1313423921
  let s1 = w(s, 0, 1313423921) in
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
