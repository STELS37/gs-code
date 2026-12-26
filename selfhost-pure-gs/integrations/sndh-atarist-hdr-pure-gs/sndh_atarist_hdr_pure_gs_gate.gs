// Atari ST SNDH YM2149 sound file header & metadata tag verifier (Pure-GS zero-libc)
// Validates 3x 68k BRA entry instructions at offsets 0/4/8 (0x60xx), exact "SNDH"
// magic at offset 12, tag walk for TITL/COMM/RIPP/CONV/YEAR/TC/TIME/##/!#,
// printable ASCII/NUL bounds, and exact "HDNS" terminator within buf_len.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn inc_slot(s:ints, slot:int) -> ints =
  let v = r(s, slot) in
  w(s, slot, v + 1);

fn rd_u8(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn wr_be16(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 8) & 255) in
  wr_u8(s1, off + 1, v & 255);

fn wr4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, c1) in
  let s3 = wr_u8(s2, off + 2, c2) in
  wr_u8(s3, off + 3, c3);

fn is_fourcc(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (rd_u8(s, off) == c0 && rd_u8(s, off + 1) == c1 && rd_u8(s, off + 2) == c2 && rd_u8(s, off + 3) == c3) ? 1 : 0;

fn is_two(s:ints, off:int, c0:int, c1:int) -> int =
  (rd_u8(s, off) == c0 && rd_u8(s, off + 1) == c1) ? 1 : 0;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn is_sndh(s:ints, off:int) -> int = is_fourcc(s, off, 83, 78, 68, 72);
fn is_hdns(s:ints, off:int) -> int = is_fourcc(s, off, 72, 68, 78, 83);
fn is_titl(s:ints, off:int) -> int = is_fourcc(s, off, 84, 73, 84, 76);
fn is_comm(s:ints, off:int) -> int = is_fourcc(s, off, 67, 79, 77, 77);
fn is_ripp(s:ints, off:int) -> int = is_fourcc(s, off, 82, 73, 80, 80);
fn is_conv(s:ints, off:int) -> int = is_fourcc(s, off, 67, 79, 78, 86);
fn is_year(s:ints, off:int) -> int = is_fourcc(s, off, 89, 69, 65, 82);
fn is_time(s:ints, off:int) -> int = is_fourcc(s, off, 84, 73, 77, 69);
fn is_tc(s:ints, off:int) -> int = is_two(s, off, 84, 67);
fn is_subtunes(s:ints, off:int) -> int = is_two(s, off, 35, 35);
fn is_default(s:ints, off:int) -> int = is_two(s, off, 33, 35);

fn is_str_tag(s:ints, off:int) -> int =
  (is_titl(s, off) == 1 || is_comm(s, off) == 1 || is_ripp(s, off) == 1 ||
   is_conv(s, off) == 1 || is_year(s, off) == 1) ? 1 : 0;

// State slots (512..526):
//   512: buf_len, 513: pos, 515: err, 516: tag_count, 517: found_hdns
//   518: num_tunes, 519: default_tune, 520: has_titl, 521: has_comm
//   522: tc_rate, 523: str_len, 524: str_err, 525: str_done, 526: str_base

fn mark_str_done(s:ints, slen:int) -> ints =
  let s1 = w(s, 525, 1) in
  w(s1, 523, slen);

fn mark_hdns(s:ints, pos:int) -> ints =
  let s1 = w(s, 517, 1) in
  w(s1, 513, pos + 4);

fn str_scan_step(s:ints, i:int, buf_len:int) -> ints =
  let done = r(s, 525) in
  let err = r(s, 524) in
  let off = r(s, 526) + i in
  (done != 0 || err != 0) ? s :
  (off >= buf_len) ? w(s, 524, 1) :
  let c = rd_u8(s, off) in
  (c == 0) ? mark_str_done(s, i) :
  (is_print(c) != 1) ? w(s, 524, 2) : s;

fn __l_str_finish(s:ints, next_pos:int, tag_flag:int) -> ints =
  let s1 = w(s, 513, next_pos) in
  let s2 = (tag_flag == 1) ? w(s1, 520, 1) : (tag_flag == 2) ? w(s1, 521, 1) : s1 in
  inc_slot(s2, 516);

fn __l_str_post(s:ints, pos:int, buf_len:int, tag_flag:int) -> ints =
  (r(s, 524) == 1) ? w(s, 515, 11) :
  (r(s, 524) == 2) ? w(s, 515, 12) :
  (r(s, 525) == 0) ? w(s, 515, 13) :
  let slen = r(s, 523) in
  (slen < 1 || slen > 64) ? w(s, 515, 14) :
  let nxt = pos + 4 + slen + 1 in
  let pad = ((nxt & 1) == 1 && nxt < buf_len && rd_u8(s, nxt) == 0) ? 1 : 0 in
  __l_str_finish(s, nxt + pad, tag_flag);

fn parse_str_tag(s:ints, pos:int, buf_len:int, tag_flag:int) -> ints =
  let s1 = w(s, 523, 0) in
  let s2 = w(s1, 524, 0) in
  let s3 = w(s2, 525, 0) in
  let s4 = w(s3, 526, pos + 4) in
  __l_str_post(iterate(str_scan_step, 65, s4, buf_len), pos, buf_len, tag_flag);

fn __l_two_save(s:ints, pos:int, slot:int, val:int) -> ints =
  let s1 = w(s, slot, val) in
  let s2 = w(s1, 513, pos + 4) in
  inc_slot(s2, 516);

fn parse_two_digit_tag(s:ints, pos:int, buf_len:int, slot:int) -> ints =
  (pos + 4 > buf_len) ? w(s, 515, 15) :
  let d0 = rd_u8(s, pos + 2) in
  let d1 = rd_u8(s, pos + 3) in
  (is_digit(d0) != 1 || is_digit(d1) != 1) ? w(s, 515, 16) :
  let val = ((d0 - 48) * 10) + (d1 - 48) in
  (val < 1 || val > 99) ? w(s, 515, 17) :
  __l_two_save(s, pos, slot, val);

fn __l_tc_done(s:ints, pos:int, dlen:int, rate:int) -> ints =
  (rate < 1 || rate > 999) ? w(s, 515, 19) :
  let s1 = w(s, 522, rate) in
  let s2 = w(s1, 513, pos + 2 + dlen) in
  inc_slot(s2, 516);

fn parse_tc_tag(s:ints, pos:int, buf_len:int) -> ints =
  (pos + 4 > buf_len) ? w(s, 515, 18) :
  let d0 = rd_u8(s, pos + 2) in
  let d1 = rd_u8(s, pos + 3) in
  let d2 = (pos + 5 <= buf_len) ? rd_u8(s, pos + 4) : 0 in
  (is_digit(d0) != 1 || is_digit(d1) != 1) ? w(s, 515, 18) :
  (is_digit(d2) == 1) ?
    __l_tc_done(s, pos, 3, ((d0 - 48) * 100) + ((d1 - 48) * 10) + (d2 - 48)) :
    __l_tc_done(s, pos, 2, ((d0 - 48) * 10) + (d1 - 48));

fn parse_time_tag(s:ints, pos:int, buf_len:int) -> ints =
  let nt = r(s, 518) in
  let n = (nt >= 1) ? nt : 1 in
  let tlen = n * 2 in
  (pos + 4 + tlen > buf_len) ? w(s, 515, 20) :
  let s1 = w(s, 513, pos + 4 + tlen) in
  inc_slot(s1, 516);

fn __l_tag_dispatch(s:ints, pos:int, buf_len:int) -> ints =
  (pos + 4 <= buf_len && is_hdns(s, pos) == 1) ? mark_hdns(s, pos) :
  (pos + 4 <= buf_len && is_titl(s, pos) == 1) ? parse_str_tag(s, pos, buf_len, 1) :
  (pos + 4 <= buf_len && is_comm(s, pos) == 1) ? parse_str_tag(s, pos, buf_len, 2) :
  (pos + 4 <= buf_len && is_str_tag(s, pos) == 1) ? parse_str_tag(s, pos, buf_len, 0) :
  (pos + 4 <= buf_len && is_time(s, pos) == 1) ? parse_time_tag(s, pos, buf_len) :
  (pos + 2 <= buf_len && is_subtunes(s, pos) == 1) ? parse_two_digit_tag(s, pos, buf_len, 518) :
  (pos + 2 <= buf_len && is_default(s, pos) == 1) ? parse_two_digit_tag(s, pos, buf_len, 519) :
  (pos + 2 <= buf_len && is_tc(s, pos) == 1) ? parse_tc_tag(s, pos, buf_len) :
  w(s, 515, 10);

fn tag_step(s:ints, i:int, buf_len:int) -> ints =
  let err = r(s, 515) in
  let done = r(s, 517) in
  let pos = r(s, 513) in
  let tc = r(s, 516) in
  (err != 0 || done != 0) ? s :
  (tc >= 16) ? w(s, 515, 40) :
  (pos >= buf_len) ? w(s, 515, 9) :
  __l_tag_dispatch(s, pos, buf_len);

fn __l_sndh_done(s:ints) -> ints =
  (r(s, 515) != 0) ? s :
  (r(s, 517) != 1) ? w(s, 515, 9) : s;

fn __l_sndh_walk(s:ints, buf_len:int) -> ints =
  __l_sndh_done(iterate(tag_step, 17, s, buf_len));

fn __l_sndh_check(s:ints, buf_len:int) -> ints =
  (buf_len < 20) ? w(s, 515, 1) :
  (rd_u8(s, 0) != 96) ? w(s, 515, 2) :
  (rd_u8(s, 4) != 96) ? w(s, 515, 3) :
  (rd_u8(s, 8) != 96) ? w(s, 515, 4) :
  (is_sndh(s, 12) != 1) ? w(s, 515, 5) :
  __l_sndh_walk(s, buf_len);

fn parse_sndh(s:ints, buf_len:int) -> ints =
  let s0 = zero_range(s, 515, 8) in
  let s1 = w(s0, 512, buf_len) in
  let s2 = w(s1, 513, 16) in
  __l_sndh_check(s2, buf_len);

// Builders
fn wr_entry(s:ints) -> ints =
  let s1 = wr_be16(s, 0, 24576) in
  let s2 = wr_be16(s1, 2, 32) in
  let s3 = wr_be16(s2, 4, 24576) in
  let s4 = wr_be16(s3, 6, 48) in
  let s5 = wr_be16(s4, 8, 24576) in
  let s6 = wr_be16(s5, 10, 64) in
  wr4(s6, 12, 83, 78, 68, 72);

fn build_min_sndh(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 96) in
  let s1 = wr_entry(s0) in
  wr4(s1, 16, 72, 68, 78, 83);

fn wr_full_tags_a(s:ints) -> ints =
  let s1 = wr4(s, 16, 84, 73, 84, 76) in
  let s2 = wr4(s1, 20, 72, 105, 0, 0) in
  let s3 = wr4(s2, 24, 67, 79, 77, 77) in
  wr4(s3, 28, 77, 101, 0, 0);

fn wr_full_tags_b(s:ints) -> ints =
  let s1 = wr4(s, 32, 35, 35, 48, 50) in
  let s2 = wr4(s1, 36, 33, 35, 48, 49) in
  let s3 = wr4(s2, 40, 84, 67, 53, 48) in
  let s4 = wr4(s3, 44, 84, 73, 77, 69) in
  let s5 = wr_be16(s4, 48, 120) in
  let s6 = wr_be16(s5, 50, 90) in
  wr4(s6, 52, 72, 68, 78, 83);

fn build_full_sndh(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 96) in
  let s1 = wr_entry(s0) in
  wr_full_tags_b(wr_full_tags_a(s1));

fn wr_n_sub_step(s:ints, i:int, base:int) -> ints =
  wr4(s, base + (i * 4), 35, 35, 48, 49);

fn __l_fill_sub(s:ints, n:int) -> ints =
  let s1 = iterate(wr_n_sub_step, n, s, 16) in
  wr4(s1, 16 + (n * 4), 72, 68, 78, 83);

fn build_n_tags(s:ints, n:int) -> ints =
  let s0 = zero_range(s, 1024, 160) in
  __l_fill_sub(wr_entry(s0), n);

fn wr_long_step(s:ints, i:int, base:int) -> ints =
  wr_u8(s, base + i, 65);

fn __l_fill_long(s:ints, slen:int) -> ints =
  let s1 = iterate(wr_long_step, slen, s, 20) in
  let s2 = wr_u8(s1, 20 + slen, 0) in
  wr4(s2, 20 + slen + 1, 72, 68, 78, 83);

fn build_long_titl(s:ints, slen:int) -> ints =
  let s0 = zero_range(s, 1024, 160) in
  let s1 = wr_entry(s0) in
  let s2 = wr4(s1, 16, 84, 73, 84, 76) in
  __l_fill_long(s2, slen);

fn build_tag4(s:ints, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s0 = zero_range(s, 1024, 64) in
  let s1 = wr_entry(s0) in
  let s2 = wr4(s1, 16, c0, c1, c2, c3) in
  wr4(s2, 20, 72, 68, 78, 83);

fn build_str_tag(s:ints, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s0 = zero_range(s, 1024, 64) in
  let s1 = wr_entry(s0) in
  let s2 = wr4(s1, 16, c0, c1, c2, c3) in
  let s3 = wr4(s2, 20, 65, 0, 72, 68) in
  wr4(s3, 24, 78, 83, 0, 0);

fn build_time_min(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 64) in
  let s1 = wr_entry(s0) in
  let s2 = wr4(s1, 16, 84, 73, 77, 69) in
  let s3 = wr4(s2, 20, 0, 60, 72, 68) in
  wr4(s3, 24, 78, 83, 0, 0);

fn build_tc200(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 64) in
  let s1 = wr_entry(s0) in
  let s2 = wr4(s1, 16, 84, 67, 50, 48) in
  let s3 = wr_u8(s2, 20, 48) in
  wr4(s3, 21, 72, 68, 78, 83);

fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  w(s, 4000 + idx, (ok != 0) ? 1 : 0);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == want) ? 1 : 0);

fn rec_ok_full(s:ints, idx:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 517) == 1 && r(s, 518) == 2 && r(s, 519) == 1 && r(s, 520) == 1 && r(s, 521) == 1 && r(s, 522) == 50) ? 1 : 0);

fn rec_ok_tc(s:ints, idx:int, rate:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 522) == rate) ? 1 : 0);

fn rec_ok_nt(s:ints, idx:int, nt:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 518) == nt) ? 1 : 0);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_full(parse_sndh(build_full_sndh(s), 56), 0) in
  let s1 = rec_err(parse_sndh(build_min_sndh(s0), 20), 1, 0) in
  let s2 = rec_err(parse_sndh(build_min_sndh(s1), 64), 2, 0) in
  let s3 = rec_err(parse_sndh(build_str_tag(s2, 82, 73, 80, 80), 26), 3, 0) in
  let s4 = rec_err(parse_sndh(build_str_tag(s3, 67, 79, 78, 86), 26), 4, 0) in
  let s5 = rec_err(parse_sndh(build_str_tag(s4, 89, 69, 65, 82), 26), 5, 0) in
  let s6 = rec_err(parse_sndh(build_str_tag(s5, 84, 73, 84, 76), 26), 6, 0) in
  let s7 = rec_err(parse_sndh(build_str_tag(s6, 67, 79, 77, 77), 26), 7, 0) in
  let s8 = rec_ok_tc(parse_sndh(build_tc200(s7), 25), 8, 200) in
  rec_ok_tc(parse_sndh(build_tag4(s8, 84, 67, 53, 48), 24), 9, 50);

fn run_tests_b(s:ints) -> ints =
  let s10 = rec_ok_nt(parse_sndh(build_tag4(s, 35, 35, 48, 49), 24), 10, 1) in
  let s11 = rec_ok_nt(parse_sndh(build_tag4(s10, 35, 35, 57, 57), 24), 11, 99) in
  let s12 = rec_err(parse_sndh(build_tag4(s11, 33, 35, 48, 49), 24), 12, 0) in
  let s13 = rec_err(parse_sndh(build_time_min(s12), 26), 13, 0) in
  let s14 = rec_err(parse_sndh(build_long_titl(s13, 64), 89), 14, 0) in
  let s15 = rec_err(parse_sndh(build_n_tags(s14, 15), 80), 15, 0) in
  let s16 = rec_err(parse_sndh(build_n_tags(s15, 16), 84), 16, 40) in
  let s17 = rec_err(parse_sndh(build_min_sndh(s16), 0), 17, 1) in
  let s18 = rec_err(parse_sndh(build_min_sndh(s17), 19), 18, 1) in
  rec_err(parse_sndh(wr_u8(build_min_sndh(s18), 0, 0), 20), 19, 2);

fn run_tests_c(s:ints) -> ints =
  let s20 = rec_err(parse_sndh(wr_u8(build_min_sndh(s), 4, 78), 20), 20, 3) in
  let s21 = rec_err(parse_sndh(wr_u8(build_min_sndh(s20), 8, 97), 20), 21, 4) in
  let s22 = rec_err(parse_sndh(wr_u8(build_min_sndh(s21), 12, 88), 20), 22, 5) in
  let s23 = rec_err(parse_sndh(wr_u8(build_min_sndh(s22), 15, 88), 20), 23, 5) in
  let s24 = rec_err(parse_sndh(wr_u8(build_min_sndh(s23), 16, 88), 20), 24, 10) in
  let s25 = rec_err(parse_sndh(wr4(build_min_sndh(s24), 16, 0, 0, 0, 0), 20), 25, 10) in
  let s26 = rec_err(parse_sndh(wr_u8(build_str_tag(s25, 84, 73, 84, 76), 21, 65), 22), 26, 11) in
  let s27 = rec_err(parse_sndh(wr_u8(build_str_tag(s26, 84, 73, 84, 76), 20, 1), 26), 27, 12) in
  let s28 = rec_err(parse_sndh(wr_u8(build_str_tag(s27, 84, 73, 84, 76), 20, 127), 26), 28, 12) in
  rec_err(parse_sndh(build_long_titl(s28, 65), 90), 29, 13);

fn run_tests_d(s:ints) -> ints =
  let s30 = rec_err(parse_sndh(wr_u8(build_str_tag(s, 84, 73, 84, 76), 20, 0), 26), 30, 14) in
  let s31 = rec_err(parse_sndh(build_tag4(s30, 35, 35, 48, 0), 19), 31, 1) in
  let s32 = rec_err(parse_sndh(build_tag4(s31, 35, 35, 65, 49), 24), 32, 16) in
  let s33 = rec_err(parse_sndh(build_tag4(s32, 35, 35, 48, 48), 24), 33, 17) in
  let s34 = rec_err(parse_sndh(build_tag4(s33, 33, 35, 48, 48), 24), 34, 17) in
  let s35 = rec_err(parse_sndh(build_tag4(s34, 84, 67, 53, 0), 19), 35, 1) in
  let s36 = rec_err(parse_sndh(build_tag4(s35, 84, 67, 88, 48), 24), 36, 18) in
  let s37 = rec_err(parse_sndh(build_tag4(s36, 84, 67, 48, 48), 24), 37, 19) in
  let s38 = rec_err(parse_sndh(build_time_min(s37), 21), 38, 20) in
  let s39 = rec_err(parse_sndh(build_full_sndh(s38), 55), 39, 10) in
  let s40 = rec_err(parse_sndh(build_full_sndh(s39), 51), 40, 20) in
  let s41 = rec_err(parse_sndh(wr_u8(build_full_sndh(s40), 52, 88), 56), 41, 10) in
  rec_err(parse_sndh(wr_u8(build_min_sndh(s41), 16, 72), 18), 42, 1);

fn sum_step(s:ints, i:int, unused:int) -> ints =
  w(s, 7031, r(s, 7031) + r(s, 4000 + i));

fn main(s:ints) -> ints =
  let s1 = zero_range(s, 4000, 64) in
  let s2 = run_tests_a(s1) in
  let s3 = run_tests_b(s2) in
  let s4 = run_tests_c(s3) in
  let s5 = run_tests_d(s4) in
  let s6 = w(s5, 7031, 0) in
  let s7 = iterate(sum_step, 43, s6, 0) in
  let pc = r(s7, 7031) in
  let s8 = w(s7, 0, 1397638216) in
  let s9 = w(s8, 1, pc) in
  let s10 = w(s9, 2, 43) in
  w(s10, 3, (pc == 43) ? 1 : 0);
