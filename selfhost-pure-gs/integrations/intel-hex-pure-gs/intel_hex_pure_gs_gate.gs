// GS-CODE-PURE-GS-INTEL-HEX-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Intel HEX (.hex / .ihx) firmware files.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..2047    : ASCII input byte buffer (1 byte per int)
//   7000..7019 : parser state & output counters
//   7050       : fixture write cursor
//   7936..7943 : summary <8i (pass, fail, total, overall_ok, 0, 0, 0, 0)
//   7944..7985 : per-check flags (42 checks: 1=PASS, 0=FAIL)

fn r_u8(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn hex_val(c:int) -> int =
  ((c >= 48) && (c <= 57)) ? (c - 48) :
  ((c >= 65) && (c <= 70)) ? (c - 55) :
  ((c >= 97) && (c <= 102)) ? (c - 87) :
  -1;

fn hex_char(n:int) -> int =
  let d = n & 15 in
  (d < 10) ? (48 + d) : (55 + d);

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 7000, code);

// --- End-of-line verification ---

fn on_type_0(s:ints, ll:int) -> ints =
  let dlines = ints_get(s, 7013, 0) + 1 in
  let dbytes = ints_get(s, 7017, 0) + ll in
  let s1 = ints_set(s, 7013, dlines) in
  ints_set(s1, 7017, dbytes);

fn on_type_ext(s:ints, ll:int, addr_nz:int) -> ints =
  let ec = ints_get(s, 7015, 0) + 1 in
  ((ll != 2) || (addr_nz != 0)) ? set_err(s, 12) : ints_set(s, 7015, ec);

fn on_type_start(s:ints, ll:int, addr_nz:int) -> ints =
  let sc = ints_get(s, 7016, 0) + 1 in
  ((ll != 4) || (addr_nz != 0)) ? set_err(s, 13) : ints_set(s, 7016, sc);

fn check_type_rules(s:ints) -> ints =
  let ll = ints_get(s, 7007, 0) in
  let ahi = ints_get(s, 7008, 0) in
  let alo = ints_get(s, 7009, 0) in
  let rtype = ints_get(s, 7010, 0) in
  let addr_nz = ((ahi != 0) || (alo != 0)) ? 1 : 0 in
  (rtype > 5) ? set_err(s, 8) :
  (rtype == 0) ? on_type_0(s, ll) :
  (rtype == 1) ? (((ll != 0) || (addr_nz != 0)) ? set_err(s, 9) : ints_set(s, 7014, 1)) :
  ((rtype == 2) || (rtype == 4)) ? on_type_ext(s, ll, addr_nz) :
  on_type_start(s, ll, addr_nz);

fn finish_line_ok(s:ints) -> ints =
  let s1 = ints_set(s, 7002, 0) in
  check_type_rules(s1);

fn finish_line(s:ints) -> ints =
  let have_hi = ints_get(s, 7004, 0) in
  let bidx = ints_get(s, 7006, 0) in
  let ll = ints_get(s, 7007, 0) in
  let sum = ints_get(s, 7011, 0) in
  let expected = 5 + ll in
  (have_hi == 1) ? set_err(s, 4) :
  (bidx < 5) ? set_err(s, 5) :
  (bidx != expected) ? set_err(s, 6) :
  ((sum & 255) != 0) ? set_err(s, 7) :
  finish_line_ok(s);

fn process_data_byte(s:ints, bidx:int) -> ints =
  let exp_tot = 5 + ints_get(s, 7007, 0) in
  ((bidx + 1) > exp_tot) ? set_err(s, 6) : s;

fn process_byte(s:ints, b:int) -> ints =
  let bidx = ints_get(s, 7006, 0) in
  let sum = (ints_get(s, 7011, 0) + b) & 255 in
  let s1 = ints_set(s, 7011, sum) in
  let s2 = ints_set(s1, 7006, bidx + 1) in
  (bidx == 0) ? ((b > 64) ? set_err(s2, 16) : ints_set(s2, 7007, b)) :
  (bidx == 1) ? ints_set(s2, 7008, b) :
  (bidx == 2) ? ints_set(s2, 7009, b) :
  (bidx == 3) ? ints_set(s2, 7010, b) :
  process_data_byte(s2, bidx);

fn handle_hex_char(s:ints, c:int) -> ints =
  let nib = hex_val(c) in
  let have_hi = ints_get(s, 7004, 0) in
  let hi = ints_get(s, 7005, 0) in
  (nib < 0) ? set_err(s, 3) :
  (have_hi == 0) ? ints_set(ints_set(s, 7004, 1), 7005, nib) :
  process_byte(ints_set(s, 7004, 0), (hi * 16) + nib);

fn start_new_line_ok(s:ints, lcnt:int) -> ints =
  let s1 = ints_set(s, 7002, 1) in
  let s2 = ints_set(s1, 7004, 0) in
  let s3 = ints_set(s2, 7005, 0) in
  let s4 = ints_set(s3, 7006, 0) in
  let s5 = ints_set(s4, 7007, 0) in
  let s6 = ints_set(s5, 7008, 0) in
  let s7 = ints_set(s6, 7009, 0) in
  let s8 = ints_set(s7, 7010, 0) in
  let s9 = ints_set(s8, 7011, 0) in
  ints_set(s9, 7012, lcnt);

fn start_new_line(s:ints) -> ints =
  let eof = ints_get(s, 7014, 0) in
  let lcnt = ints_get(s, 7012, 0) + 1 in
  (eof == 1) ? set_err(s, 10) :
  (lcnt > 32) ? set_err(s, 14) :
  start_new_line_ok(s, lcnt);

fn on_lf(s:ints) -> ints =
  let in_line = ints_get(s, 7002, 0) in
  let s1 = ints_set(s, 7003, 0) in
  (in_line == 1) ? finish_line(s1) : s1;

fn on_cr(s:ints) -> ints =
  ints_set(s, 7003, 1);

fn on_char_in_line(s:ints, c:int) -> ints =
  (c == 13) ? on_cr(s) :
  (c == 10) ? on_lf(s) :
  ((c < 32) || (c >= 127)) ? set_err(s, 15) :
  handle_hex_char(s, c);

fn on_char_idle(s:ints, c:int) -> ints =
  (c == 13) ? on_cr(s) :
  (c == 10) ? s :
  ((c < 32) || (c >= 127)) ? set_err(s, 15) :
  (c == 58) ? start_new_line(s) :
  set_err(s, 2);

fn parse_char(s:ints, c:int) -> ints =
  let exp_lf = ints_get(s, 7003, 0) in
  let in_line = ints_get(s, 7002, 0) in
  (exp_lf == 1) ? ((c == 10) ? on_lf(s) : set_err(s, 15)) :
  (in_line == 1) ? on_char_in_line(s, c) :
  on_char_idle(s, c);

fn parse_step(s:ints, i:int, _arg:int) -> ints =
  let err = ints_get(s, 7000, 0) in
  let blen = ints_get(s, 7001, 0) in
  ((err != 0) || (i >= blen)) ? s :
  parse_char(s, r_u8(s, i));

fn finalize_check_eof(s:ints) -> ints =
  let err2 = ints_get(s, 7000, 0) in
  let lcnt = ints_get(s, 7012, 0) in
  let eof = ints_get(s, 7014, 0) in
  (err2 != 0) ? s :
  (lcnt == 0) ? set_err(s, 1) :
  (eof == 0) ? set_err(s, 11) :
  s;

fn finalize_in_line(s:ints) -> ints =
  let in_line = ints_get(s, 7002, 0) in
  let s1 = (in_line == 1) ? finish_line(s) : s in
  finalize_check_eof(s1);

fn finalize_parse(s:ints) -> ints =
  let err = ints_get(s, 7000, 0) in
  let exp_lf = ints_get(s, 7003, 0) in
  (err != 0) ? s :
  (exp_lf == 1) ? set_err(s, 15) :
  finalize_in_line(s);

fn reset_state(s:ints, blen:int) -> ints =
  let s0 = ints_set(s, 7000, 0) in
  let s1 = ints_set(s0, 7001, blen) in
  let s2 = ints_set(s1, 7002, 0) in
  let s3 = ints_set(s2, 7003, 0) in
  let s4 = ints_set(s3, 7004, 0) in
  let s5 = ints_set(s4, 7005, 0) in
  let s6 = ints_set(s5, 7006, 0) in
  let s7 = ints_set(s6, 7007, 0) in
  let s8 = ints_set(s7, 7008, 0) in
  let s9 = ints_set(s8, 7009, 0) in
  let s10 = ints_set(s9, 7010, 0) in
  let s11 = ints_set(s10, 7011, 0) in
  let s12 = ints_set(s11, 7012, 0) in
  let s13 = ints_set(s12, 7013, 0) in
  let s14 = ints_set(s13, 7014, 0) in
  let s15 = ints_set(s14, 7015, 0) in
  let s16 = ints_set(s15, 7016, 0) in
  ints_set(s16, 7017, 0);

fn validate_ihex(s:ints, blen:int) -> ints =
  let s0 = reset_state(s, blen) in
  let s1 = iterate(parse_step, 1024, s0, 0) in
  finalize_parse(s1);

// --- Fixture writers ---

fn w_byte(s:ints, ch:int) -> ints =
  let cur = ints_get(s, 7050, 0) in
  let s1 = ints_set(s, cur, ch) in
  ints_set(s1, 7050, cur + 1);

fn w_hex2(s:ints, v:int) -> ints =
  let s1 = w_byte(s, hex_char(v / 16)) in
  w_byte(s1, hex_char(v));

fn w_cur_reset(s:ints) -> ints = ints_set(s, 7050, 0);

fn w_eof(s:ints) -> ints =
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 0) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 0) in
  let s5 = w_hex2(s4, 1) in
  let s6 = w_hex2(s5, 255) in
  w_byte(s6, 10);

fn w_eof_no_nl(s:ints) -> ints =
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 0) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 0) in
  let s5 = w_hex2(s4, 1) in
  w_hex2(s5, 255);

fn w_eof_crlf(s:ints) -> ints =
  let s1 = w_eof_no_nl(s) in
  let s2 = w_byte(s1, 13) in
  w_byte(s2, 10);

fn w_eof_lower(s:ints) -> ints =
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 0) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 0) in
  let s5 = w_hex2(s4, 1) in
  let s6 = w_byte(s5, 102) in
  let s7 = w_byte(s6, 102) in
  w_byte(s7, 10);

fn w_data2(s:ints, addr:int, b0:int, b1:int) -> ints =
  let ahi = (addr / 256) & 255 in
  let alo = addr & 255 in
  let sum = (2 + ahi + alo + 0 + b0 + b1) & 255 in
  let cs = (256 - sum) & 255 in
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 2) in
  let s3 = w_hex2(s2, ahi) in
  let s4 = w_hex2(s3, alo) in
  let s5 = w_hex2(s4, 0) in
  let s6 = w_hex2(s5, b0) in
  let s7 = w_hex2(s6, b1) in
  let s8 = w_hex2(s7, cs) in
  w_byte(s8, 10);

fn w_data4(s:ints, addr:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let ahi = (addr / 256) & 255 in
  let alo = addr & 255 in
  let sum = (4 + ahi + alo + 0 + b0 + b1 + b2 + b3) & 255 in
  let cs = (256 - sum) & 255 in
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 4) in
  let s3 = w_hex2(s2, ahi) in
  let s4 = w_hex2(s3, alo) in
  let s5 = w_hex2(s4, 0) in
  let s6 = w_hex2(s5, b0) in
  let s7 = w_hex2(s6, b1) in
  let s8 = w_hex2(s7, b2) in
  let s9 = w_hex2(s8, b3) in
  let s10 = w_hex2(s9, cs) in
  w_byte(s10, 10);

fn w_ext(s:ints, rtype:int, hi:int, lo:int) -> ints =
  let sum = (2 + 0 + 0 + rtype + hi + lo) & 255 in
  let cs = (256 - sum) & 255 in
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 2) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 0) in
  let s5 = w_hex2(s4, rtype) in
  let s6 = w_hex2(s5, hi) in
  let s7 = w_hex2(s6, lo) in
  let s8 = w_hex2(s7, cs) in
  w_byte(s8, 10);

fn w_start(s:ints, rtype:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let sum = (4 + 0 + 0 + rtype + b0 + b1 + b2 + b3) & 255 in
  let cs = (256 - sum) & 255 in
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, 4) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 0) in
  let s5 = w_hex2(s4, rtype) in
  let s6 = w_hex2(s5, b0) in
  let s7 = w_hex2(s6, b1) in
  let s8 = w_hex2(s7, b2) in
  let s9 = w_hex2(s8, b3) in
  let s10 = w_hex2(s9, cs) in
  w_byte(s10, 10);

fn w_raw_hdr_line(s:ints, ll:int, ahi:int, alo:int, rtype:int) -> ints =
  let sum = (ll + ahi + alo + rtype) & 255 in
  let cs = (256 - sum) & 255 in
  let s1 = w_byte(s, 58) in
  let s2 = w_hex2(s1, ll) in
  let s3 = w_hex2(s2, ahi) in
  let s4 = w_hex2(s3, alo) in
  let s5 = w_hex2(s4, rtype) in
  let s6 = w_hex2(s5, cs) in
  w_byte(s6, 10);

fn run_cur(s:ints) -> ints =
  let blen = ints_get(s, 7050, 0) in
  validate_ihex(s, blen);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, (got == expected) ? 1 : 0);

fn chk_ok_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, ((st == 0) && (got == expected)) ? 1 : 0);

fn w_data2_step(s:ints, _i:int, _arg:int) -> ints =
  w_data2(s, 0, 17, 34);

// --- Check groups ---

fn run_g1(s:ints) -> ints =
  let c0 = chk_eq(run_cur(w_eof(w_cur_reset(s))), 0, 7000, 0) in
  let c1 = chk_eq(run_cur(w_eof(w_data2(w_cur_reset(c0), 16, 170, 85))), 1, 7000, 0) in
  let c2 = chk_eq(run_cur(w_eof(w_data4(w_cur_reset(c1), 32, 1, 2, 3, 4))), 2, 7000, 0) in
  let c3 = chk_eq(run_cur(w_eof_crlf(w_cur_reset(c2))), 3, 7000, 0) in
  let c4 = chk_eq(run_cur(w_eof_lower(w_cur_reset(c3))), 4, 7000, 0) in
  let c5 = chk_eq(run_cur(w_eof_no_nl(w_cur_reset(c4))), 5, 7000, 0) in
  let c6 = chk_eq(run_cur(w_eof(w_byte(w_cur_reset(c5), 10))), 6, 7000, 0) in
  let c7 = chk_eq(run_cur(w_eof(w_data2(w_ext(w_cur_reset(c6), 2, 16, 0), 0, 1, 2))), 7, 7000, 0) in
  let c8 = chk_eq(run_cur(w_eof(w_data4(w_ext(w_cur_reset(c7), 4, 8, 0), 0, 1, 2, 3, 4))), 8, 7000, 0) in
  let c9 = chk_eq(run_cur(w_eof(w_start(w_cur_reset(c8), 3, 0, 16, 0, 0))), 9, 7000, 0) in
  chk_eq(run_cur(w_eof(w_start(w_cur_reset(c9), 5, 8, 0, 0, 1))), 10, 7000, 0);

fn run_g2(s:ints) -> ints =
  let f = run_cur(w_eof(w_start(w_data4(w_ext(w_cur_reset(s), 4, 8, 0), 0, 1, 2, 3, 4), 5, 8, 0, 0, 1))) in
  let c11 = chk_ok_eq(f, 11, 7012, 4) in
  let c12 = chk_eq(c11, 12, 7013, 1) in
  let c13 = chk_eq(c12, 13, 7017, 4) in
  let c14 = chk_eq(c13, 14, 7014, 1) in
  let c15 = chk_eq(c14, 15, 7015, 1) in
  let c16 = chk_eq(c15, 16, 7016, 1) in
  let c17 = chk_eq(run_cur(w_cur_reset(c16)), 17, 7000, 1) in
  let c18 = chk_eq(run_cur(w_byte(w_byte(w_cur_reset(c17), 10), 10)), 18, 7000, 1) in
  let c19 = chk_eq(run_cur(w_hex2(w_cur_reset(c18), 0)), 19, 7000, 2) in
  let c20 = chk_eq(run_cur(w_byte(w_byte(w_cur_reset(c19), 58), 71)), 20, 7000, 3) in
  chk_eq(run_cur(w_byte(w_byte(w_cur_reset(c20), 58), 32)), 21, 7000, 3);

fn run_g3(s:ints) -> ints =
  let c22 = chk_eq(run_cur(w_byte(w_byte(w_byte(w_cur_reset(s), 58), 48), 10)), 22, 7000, 4) in
  let s23 = w_byte(w_hex2(w_hex2(w_hex2(w_hex2(w_byte(w_cur_reset(c22), 58), 0), 0), 0), 1), 10) in
  let c23 = chk_eq(run_cur(s23), 23, 7000, 5) in
  let s24 = w_byte(w_hex2(w_hex2(w_hex2(w_hex2(w_hex2(w_hex2(w_byte(w_cur_reset(c23), 58), 2), 0), 0), 0), 1), 253), 10) in
  let c24 = chk_eq(run_cur(s24), 24, 7000, 6) in
  let s25 = w_byte(w_hex2(w_eof_no_nl(w_cur_reset(c24)), 0), 10) in
  let c25 = chk_eq(run_cur(s25), 25, 7000, 6) in
  let s26 = w_byte(w_hex2(w_hex2(w_hex2(w_hex2(w_hex2(w_byte(w_cur_reset(c25), 58), 0), 0), 0), 1), 254), 10) in
  let c26 = chk_eq(run_cur(s26), 26, 7000, 7) in
  let s27 = ints_set(w_eof(w_data2(w_cur_reset(c26), 0, 1, 2)), 14, 48) in
  let c27 = chk_eq(run_cur(s27), 27, 7000, 7) in
  let c28 = chk_eq(run_cur(w_raw_hdr_line(w_cur_reset(c27), 0, 0, 0, 6)), 28, 7000, 8) in
  let c29 = chk_eq(run_cur(w_raw_hdr_line(w_cur_reset(c28), 0, 0, 0, 255)), 29, 7000, 8) in
  let c30 = chk_eq(run_cur(w_byte(w_hex2(w_hex2(w_hex2(w_hex2(w_hex2(w_hex2(w_byte(w_cur_reset(c29), 58), 1), 0), 0), 1), 0), 254), 10)), 30, 7000, 9) in
  chk_eq(run_cur(w_raw_hdr_line(w_cur_reset(c30), 0, 0, 1, 1)), 31, 7000, 9);

fn w_bad_ext_addr(s:ints) -> ints =
  let s1 = w_byte(w_cur_reset(s), 58) in
  let s2 = w_hex2(s1, 2) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 1) in
  let s5 = w_hex2(s4, 4) in
  let s6 = w_hex2(s5, 0) in
  let s7 = w_hex2(s6, 0) in
  let s8 = w_hex2(s7, 249) in
  w_byte(s8, 10);

fn w_bad_start_addr(s:ints) -> ints =
  let s1 = w_byte(w_cur_reset(s), 58) in
  let s2 = w_hex2(s1, 4) in
  let s3 = w_hex2(s2, 0) in
  let s4 = w_hex2(s3, 1) in
  let s5 = w_hex2(s4, 5) in
  let s6 = w_hex2(s5, 0) in
  let s7 = w_hex2(s6, 0) in
  let s8 = w_hex2(s7, 0) in
  let s9 = w_hex2(s8, 0) in
  let s10 = w_hex2(s9, 246) in
  w_byte(s10, 10);

fn run_g4(s:ints) -> ints =
  let c32 = chk_eq(run_cur(w_eof(w_eof(w_cur_reset(s)))), 32, 7000, 10) in
  let c33 = chk_eq(run_cur(w_data2(w_eof(w_cur_reset(c32)), 0, 1, 2)), 33, 7000, 10) in
  let c34 = chk_eq(run_cur(w_data2(w_cur_reset(c33), 0, 1, 2)), 34, 7000, 11) in
  let c35 = chk_eq(run_cur(w_raw_hdr_line(w_cur_reset(c34), 0, 0, 0, 2)), 35, 7000, 12) in
  let c36 = chk_eq(run_cur(w_bad_ext_addr(c35)), 36, 7000, 12) in
  let c37 = chk_eq(run_cur(w_raw_hdr_line(w_cur_reset(c36), 0, 0, 0, 3)), 37, 7000, 13) in
  let c38 = chk_eq(run_cur(w_bad_start_addr(c37)), 38, 7000, 13) in
  let c39 = chk_eq(run_cur(w_eof(iterate(w_data2_step, 32, w_cur_reset(c38), 0))), 39, 7000, 14) in
  let c40 = chk_eq(run_cur(w_byte(w_cur_reset(c39), 7)), 40, 7000, 15) in
  chk_eq(run_cur(w_byte(w_byte(w_cur_reset(c40), 13), 58)), 41, 7000, 15);

fn inc_slot(s:ints, slot:int) -> ints =
  let cur = ints_get(s, slot, 0) in
  ints_set(s, slot, cur + 1);

fn sum_step(s:ints, i:int, _arg:int) -> ints =
  let v = ints_get(s, 7944 + i, 0) in
  (v == 1) ? inc_slot(s, 7936) : inc_slot(s, 7937);

fn finalize(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 7936, 0), 7937, 0) in
  let s2 = iterate(sum_step, 42, s1, 0) in
  let p = ints_get(s2, 7936, 0) in
  let f = ints_get(s2, 7937, 0) in
  let s3 = ints_set(s2, 7938, 42) in
  let s4 = ints_set(s3, 7939, ((p == 42) && (f == 0)) ? 1 : 0) in
  let s5 = ints_set(s4, 7940, 0) in
  let s6 = ints_set(s5, 7941, 0) in
  let s7 = ints_set(s6, 7942, 0) in
  ints_set(s7, 7943, 0);

fn main(s:ints) -> ints =
  finalize(run_g4(run_g3(run_g2(run_g1(s)))));
