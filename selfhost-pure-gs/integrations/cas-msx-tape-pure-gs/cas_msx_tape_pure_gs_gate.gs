// Pure-GS zero-libc MSX .cas cassette tape image header sync & chunk framing validator.
// Strict linear s:ints, single flat iterate() parser state machine, no nested iterate.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x1FA6DEBA, pass_count, total_tests, det_sum]
//   512..530   : parser state
//     512: buf_len, 513: pos, 514: done, 515: err
//     516: hdr_count, 517: data_count, 518: bin_count, 519: asc_count, 520: bas_count
//     521: cur_type (1=BIN, 2=ASC, 3=BAS)
//     522: last_start, 523: last_end, 527: last_exec
//     528: mode (0=expect_hdr, 1=expect_bin_hdr, 2=scan_payload)
//     529: pay_start
//   1024..3999 : input byte buffer (1 byte per int slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator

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

fn wr_magic(s:ints, off:int) -> ints =
  let s1 = wr_u8(s, off, 31) in
  let s2 = wr_u8(s1, off + 1, 166) in
  let s3 = wr_u8(s2, off + 2, 222) in
  let s4 = wr_u8(s3, off + 3, 186) in
  let s5 = wr_u8(s4, off + 4, 204) in
  let s6 = wr_u8(s5, off + 5, 19) in
  let s7 = wr_u8(s6, off + 6, 125) in
  wr_u8(s7, off + 7, 116);

fn wr_type10(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v) in
  let s2 = wr_u8(s1, off + 1, v) in
  let s3 = wr_u8(s2, off + 2, v) in
  let s4 = wr_u8(s3, off + 3, v) in
  let s5 = wr_u8(s4, off + 4, v) in
  let s6 = wr_u8(s5, off + 5, v) in
  let s7 = wr_u8(s6, off + 6, v) in
  let s8 = wr_u8(s7, off + 7, v) in
  let s9 = wr_u8(s8, off + 8, v) in
  wr_u8(s9, off + 9, v);

fn wr_name6(s:ints, off:int, c0:int, c1:int) -> ints =
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, c1) in
  let s3 = wr_u8(s2, off + 2, 32) in
  let s4 = wr_u8(s3, off + 3, 32) in
  let s5 = wr_u8(s4, off + 4, 32) in
  wr_u8(s5, off + 5, 32);

fn is_cas_magic(s:ints, off:int) -> int =
  (b(s, off) == 31
    && b(s, off + 1) == 166
    && b(s, off + 2) == 222
    && b(s, off + 3) == 186
    && b(s, off + 4) == 204
    && b(s, off + 5) == 19
    && b(s, off + 6) == 125
    && b(s, off + 7) == 116) ? 1 : 0;

fn classify_type_byte(s:ints, off:int) -> int =
  let v = b(s, off) in
  let eq_all = (b(s, off + 1) == v
    && b(s, off + 2) == v
    && b(s, off + 3) == v
    && b(s, off + 4) == v
    && b(s, off + 5) == v
    && b(s, off + 6) == v
    && b(s, off + 7) == v
    && b(s, off + 8) == v
    && b(s, off + 9) == v) ? 1 : 0 in
  (eq_all == 0) ? 0 :
  (v == 208) ? 1 :
  (v == 234) ? 2 :
  (v == 211) ? 3 : 0;

fn is_printable_name_char(c:int) -> int =
  (c >= 32 && c <= 126) ? 1 : 0;

fn name6_ok(s:ints, off:int) -> int =
  (is_printable_name_char(b(s, off)) == 1
    && is_printable_name_char(b(s, off + 1)) == 1
    && is_printable_name_char(b(s, off + 2)) == 1
    && is_printable_name_char(b(s, off + 3)) == 1
    && is_printable_name_char(b(s, off + 4)) == 1
    && is_printable_name_char(b(s, off + 5)) == 1) ? 1 : 0;

fn __set_err(s:ints, code:int) -> ints =
  let s1 = w(s, 515, code) in
  w(s1, 514, 1);

fn __inc_type(s:ints, ty:int) -> ints =
  (ty == 1) ? add_at(s, 518, 1) :
  (ty == 2) ? add_at(s, 519, 1) :
  add_at(s, 520, 1);

fn __enter_after_hdr(s:ints, pos:int, ty:int) -> ints =
  let s1 = w(s, 521, ty) in
  let s2 = add_at(s1, 516, 1) in
  let s3 = __inc_type(s2, ty) in
  let s4 = w(s3, 513, pos + 32) in
  let s5 = w(s4, 529, pos + 32) in
  (ty == 1) ? w(s5, 528, 1) : w(s5, 528, 2);

fn __step_hdr(s:ints, pos:int, buf_len:int) -> ints =
  (r(s, 516) >= 16) ? __set_err(s, 9) :
  (pos >= buf_len) ? w(s, 514, 1) :
  (pos + 8 > buf_len) ? __set_err(s, 1) :
  (is_cas_magic(s, pos) == 0) ? __set_err(s, 1) :
  (pos + 24 > buf_len) ? __set_err(s, 2) :
  let ty = classify_type_byte(s, pos + 8) in
  (ty == 0) ? __set_err(s, 3) :
  (name6_ok(s, pos + 18) == 0) ? __set_err(s, 4) :
  (pos + 32 > buf_len) ? __set_err(s, 5) :
  (is_cas_magic(s, pos + 24) == 0) ? __set_err(s, 5) :
  __enter_after_hdr(s, pos, ty);

fn __save_bin_hdr(s:ints, pos:int, st:int, en:int, ex:int) -> ints =
  let s1 = w(s, 522, st) in
  let s2 = w(s1, 523, en) in
  let s3 = w(s2, 527, ex) in
  let s4 = w(s3, 513, pos + 6) in
  let s5 = w(s4, 529, pos + 6) in
  w(s5, 528, 2);

fn __step_bin_hdr(s:ints, pos:int, buf_len:int) -> ints =
  (pos + 6 > buf_len) ? __set_err(s, 6) :
  let st = u16_le(s, pos) in
  let en = u16_le(s, pos + 2) in
  let ex = u16_le(s, pos + 4) in
  (en < st || ex < st || ex > en) ? __set_err(s, 7) :
  __save_bin_hdr(s, pos, st, en, ex);

fn __finish_payload_eof(s:ints, pos:int) -> ints =
  let ty = r(s, 521) in
  let need = (ty == 1) ? (r(s, 523) - r(s, 522) + 1) : 0 in
  let have = pos - r(s, 529) in
  (ty == 1 && need > have) ? __set_err(s, 8) :
  let s1 = add_at(s, 517, 1) in
  w(s1, 514, 1);

fn __finish_payload_next(s:ints, pos:int) -> ints =
  let ty = r(s, 521) in
  let need = (ty == 1) ? (r(s, 523) - r(s, 522) + 1) : 0 in
  let have = pos - r(s, 529) in
  (ty == 1 && need > have) ? __set_err(s, 8) :
  let s1 = add_at(s, 517, 1) in
  w(s1, 528, 0);

fn __step_scan(s:ints, pos:int, buf_len:int) -> ints =
  (pos >= buf_len) ? __finish_payload_eof(s, pos) :
  (pos + 8 <= buf_len && is_cas_magic(s, pos) == 1) ? __finish_payload_next(s, pos) :
  w(s, 513, pos + 1);

fn cas_step(s:ints, i:int, buf_len:int) -> ints =
  let done = r(s, 514) in
  let mode = r(s, 528) in
  let pos = r(s, 513) in
  (done != 0) ? s :
  (mode == 0) ? __step_hdr(s, pos, buf_len) :
  (mode == 1) ? __step_bin_hdr(s, pos, buf_len) :
  __step_scan(s, pos, buf_len);

fn __init_state(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 512, buf_len) in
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
  let s13 = w(s12, 527, 0) in
  let s14 = w(s13, 528, 0) in
  w(s14, 529, 0);

fn __check_done(s:ints) -> ints =
  (r(s, 514) == 0) ? __set_err(s, 9) : s;

fn __run_parse(s:ints, buf_len:int) -> ints =
  (buf_len < 8) ? __set_err(s, 1) :
  __check_done(iterate(cas_step, 512, s, buf_len));

fn parse_cas(s:ints, buf_len:int) -> ints =
  __run_parse(__init_state(s, buf_len), buf_len);

fn rec(s:ints, tid:int, cond:int) -> ints =
  let ok = (cond != 0) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, ok) in
  add_at(s1, 7031, ok * (tid + 1));

fn rec_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  rec(s, tid, ok);

fn check_t0(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 1 && r(s, 517) == 1 && r(s, 518) == 1 && r(s, 522) == 32768 && r(s, 523) == 32771 && r(s, 527) == 32768) ? 1 : 0 in
  rec(s, 0, ok);

fn check_t1(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 519) == 1) ? 1 : 0 in
  rec(s, 1, ok);

fn check_t2(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 520) == 1) ? 1 : 0 in
  rec(s, 2, ok);

fn check_t3(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 516) == 2 && r(s, 517) == 2 && r(s, 519) == 2) ? 1 : 0 in
  rec(s, 3, ok);

fn check_t4(s:ints) -> ints =
  let ok = (r(s, 515) == 0 && r(s, 518) == 1 && r(s, 520) == 1 && r(s, 527) == 4097) ? 1 : 0 in
  rec(s, 4, ok);

fn build_hdr(s:ints, off:int, ty:int, c0:int, c1:int) -> ints =
  let s1 = wr_magic(s, off) in
  let s2 = wr_type10(s1, off + 8, ty) in
  wr_name6(s2, off + 18, c0, c1);

fn build_valid_bin(s:ints) -> ints =
  let s1 = build_hdr(s, 0, 208, 71, 83) in
  let s2 = wr_magic(s1, 24) in
  let s3 = wr_u16_le(s2, 32, 32768) in
  let s4 = wr_u16_le(s3, 34, 32771) in
  let s5 = wr_u16_le(s4, 36, 32768) in
  let s6 = wr_u8(s5, 38, 170) in
  let s7 = wr_u8(s6, 39, 187) in
  let s8 = wr_u8(s7, 40, 204) in
  wr_u8(s8, 41, 221);

fn build_valid_asc(s:ints) -> ints =
  let s1 = build_hdr(s, 0, 234, 84, 88) in
  let s2 = wr_magic(s1, 24) in
  let s3 = wr_u8(s2, 32, 65) in
  let s4 = wr_u8(s3, 33, 66) in
  wr_u8(s4, 34, 26);

fn build_valid_bas(s:ints) -> ints =
  let s1 = build_hdr(s, 0, 211, 66, 65) in
  let s2 = wr_magic(s1, 24) in
  let s3 = wr_u8(s2, 32, 128) in
  let s4 = wr_u8(s3, 33, 129) in
  let s5 = wr_u8(s4, 34, 0) in
  wr_u8(s5, 35, 0);

fn build_two_asc(s:ints) -> ints =
  let s1 = build_hdr(s, 0, 234, 70, 49) in
  let s2 = wr_magic(s1, 24) in
  let s3 = wr_u8(s2, 32, 65) in
  let s4 = build_hdr(s3, 33, 234, 70, 50) in
  let s5 = wr_magic(s4, 57) in
  wr_u8(s5, 65, 66);

fn build_bin_plus_bas(s:ints) -> ints =
  let s1 = build_hdr(s, 0, 208, 77, 49) in
  let s2 = wr_magic(s1, 24) in
  let s3 = wr_u16_le(s2, 32, 4096) in
  let s4 = wr_u16_le(s3, 34, 4097) in
  let s5 = wr_u16_le(s4, 36, 4097) in
  let s6 = wr_u8(s5, 38, 201) in
  let s7 = wr_u8(s6, 39, 0) in
  let s8 = build_hdr(s7, 40, 211, 77, 50) in
  let s9 = wr_magic(s8, 64) in
  let s10 = wr_u8(s9, 72, 16) in
  wr_u8(s10, 73, 0);

fn asc_byte_err(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  rec_err(parse_cas(wr_u8(build_valid_asc(s), off, val), 35), tid, exp);

fn asc_len_err(s:ints, tid:int, len:int, exp:int) -> ints =
  rec_err(parse_cas(build_valid_asc(s), len), tid, exp);

fn run_tests_a(s:ints) -> ints =
  let s0 = check_t0(parse_cas(build_valid_bin(s), 42)) in
  let s1 = check_t1(parse_cas(build_valid_asc(s0), 35)) in
  let s2 = check_t2(parse_cas(build_valid_bas(s1), 36)) in
  let s3 = check_t3(parse_cas(build_two_asc(s2), 66)) in
  let s4 = check_t4(parse_cas(build_bin_plus_bas(s3), 74)) in
  let s5 = rec_err(parse_cas(s4, 0), 5, 1) in
  let s6 = rec_err(parse_cas(s5, 1), 6, 1) in
  let s7 = rec_err(parse_cas(s6, 7), 7, 1) in
  let s8 = asc_byte_err(s7, 8, 0, 0, 1) in
  let s9 = asc_byte_err(s8, 9, 1, 0, 1) in
  asc_byte_err(s9, 10, 2, 0, 1);

fn run_tests_b(s:ints) -> ints =
  let s11 = asc_byte_err(s, 11, 3, 0, 1) in
  let s12 = asc_byte_err(s11, 12, 4, 0, 1) in
  let s13 = asc_byte_err(s12, 13, 5, 0, 1) in
  let s14 = asc_byte_err(s13, 14, 6, 0, 1) in
  let s15 = asc_byte_err(s14, 15, 7, 0, 1) in
  let s16 = asc_len_err(s15, 16, 8, 2) in
  let s17 = asc_len_err(s16, 17, 17, 2) in
  let s18 = asc_len_err(s17, 18, 23, 2) in
  let s19 = rec_err(parse_cas(wr_type10(build_valid_asc(s18), 8, 170), 35), 19, 3) in
  let s20 = asc_byte_err(s19, 20, 12, 208, 3) in
  rec_err(parse_cas(wr_type10(build_valid_asc(s20), 8, 0), 35), 21, 3);

fn run_tests_c(s:ints) -> ints =
  let s22 = asc_byte_err(s, 22, 18, 0, 4) in
  let s23 = asc_byte_err(s22, 23, 19, 31, 4) in
  let s24 = asc_byte_err(s23, 24, 20, 127, 4) in
  let s25 = asc_byte_err(s24, 25, 21, 128, 4) in
  let s26 = asc_byte_err(s25, 26, 22, 255, 4) in
  let s27 = asc_byte_err(s26, 27, 23, 10, 4) in
  let s28 = rec_err(parse_cas(wr_u8(wr_u8(build_valid_asc(s27), 18, 32), 23, 126), 35), 28, 0) in
  let s29 = rec_err(parse_cas(wr_u8(wr_u8(build_valid_asc(s28), 18, 48), 23, 122), 35), 29, 0) in
  let s30 = asc_len_err(s29, 30, 24, 5) in
  let s31 = asc_len_err(s30, 31, 31, 5) in
  asc_byte_err(s31, 32, 24, 0, 5);

fn run_tests_d(s:ints) -> ints =
  let s33 = asc_len_err(s, 33, 32, 0) in
  let s34 = rec_err(parse_cas(build_valid_bas(s33), 32), 34, 0) in
  let s35 = rec_err(parse_cas(build_valid_bin(s34), 32), 35, 6) in
  let s36 = rec_err(parse_cas(build_valid_bin(s35), 37), 36, 6) in
  let s37 = rec_err(parse_cas(wr_u16_le(wr_u16_le(build_valid_bin(s36), 32, 32780), 34, 32770), 42), 37, 7) in
  let s38 = rec_err(parse_cas(wr_u16_le(build_valid_bin(s37), 36, 32767), 42), 38, 7) in
  let s39 = rec_err(parse_cas(wr_u16_le(build_valid_bin(s38), 36, 32772), 42), 39, 7) in
  let s40 = rec_err(parse_cas(build_valid_bin(s39), 41), 40, 8) in
  let hi_s = wr_u8(wr_u16_le(wr_u16_le(wr_u16_le(build_valid_bin(s40), 32, 65534), 34, 65534), 36, 65534), 38, 201) in
  let s41 = rec_err(parse_cas(hi_s, 39), 41, 0) in
  let s42 = rec_err(parse_cas(wr_u8(build_two_asc(s41), 57, 0), 66), 42, 5) in
  rec_err(parse_cas(wr_u8(build_valid_bin(s42), 42, 0), 43), 43, 0);

fn sum_pass_step(s:ints, i:int, dummy:int) -> ints =
  let v = r(s, 4000 + i) in
  add_at(s, 1, v);

fn write_hdr(s:ints) -> ints =
  let d = r(s, 7031) in
  let s1 = w(s, 0, 531029690) in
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
