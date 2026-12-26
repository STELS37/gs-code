// default-bind9-etc-hdr-pure-gs: Debian/Ubuntu /etc/default/bind9 KEY=VALUE validator
// Pure-GS static zero-libc ELF64 gate (--det-compile --geo 16384,0,0 --region-result).
// Allowlisted keys (uppercase+digits+underscore):
//   TICK, FREQ, ADJTIMEX_OPTS, ENABLE, VERBOSE, DEBUG,
//   LOGFILE, PIDFILE, OPTIONS, USER, GROUP, MODE.
// Supports: KEY=VALUE, KEY="VALUE", # full-line comments, blank lines, LF/CRLF.
// Duplicate key rejection via staged pending key bit (slot 6) flushed into seen_mask (slot 5) on EOL.
// Rejects: unknown keys, duplicate keys, missing '=', empty unquoted values, space before '=',
//          unclosed quotes, trailing garbage after closing quote, spaces in unquoted values,
//          bare CR, control bytes, DEL.
// Magic: 1145128010 ("DADJ")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_key_start(b:int) -> int = (is_upper(b) == 1 || b == 95) ? 1 : 0;
fn is_key_ch(b:int) -> int = (is_upper(b) == 1 || is_digit(b) == 1 || b == 95) ? 1 : 0;
fn is_unq_ch(b:int) -> int = (b >= 33 && b <= 126 && b != 34 && b != 39 && b != 92 && b != 35) ? 1 : 0;
fn is_q_ch(b:int) -> int = (b >= 32 && b <= 126 && b != 34 && b != 92) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn key_id(hv:int, n:int) -> int =
  (n == 10 && hv == 89965) ? 1 :
  (n == 7 && hv == 734360) ? 2 :
  (n == 7 && hv == 707485) ? 3 :
  (n == 10 && hv == 886213) ? 4 :
  (n == 10 && hv == 426025) ? 5 :
  (n == 11 && hv == 257473) ? 6 :
  (n == 7 && hv == 960417) ? 7 :
  (n == 7 && hv == 501287) ? 8 :
  (n == 7 && hv == 266340) ? 9 :
  (n == 5 && hv == 920947) ? 10 :
  (n == 6 && hv == 161982) ? 11 :
  (n == 4 && hv == 371997) ? 12 :
  0;

fn bit_of(kid:int) -> int = (kid >= 1 && kid <= 12) ? (1 << (kid - 1)) : 0;

fn reset_st(s:ints) -> ints =
  let s0 = w(s, 0, 0) in
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 0) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  w(s5, 6, 0);

fn feed_byte(s:ints, b:int) -> ints =
  let err = r(s, 0) in
  let ph = r(s, 1) in
  let hv = r(s, 2) in
  let ln = r(s, 3) in
  let scr = r(s, 4) in
  let seen = r(s, 5) in
  let pbit = r(s, 6) in
  let bad_ctrl = is_bad_ctrl(b) in
  let is_cr = (b == 13) ? 1 : 0 in
  let is_lf = (b == 10) ? 1 : 0 in
  let bare_cr = (scr == 1 && is_lf == 0) ? 1 : 0 in
  let n_err_pre = bad_ctrl == 1 ? 1 : bare_cr == 1 ? 9 : 0 in
  let eol_err = (ph == 1) ? 3 : (ph == 2) ? 4 : (ph == 4) ? 7 : 0 in
  let eol_commit = (ph == 3 || ph == 5 || ph == 6) ? 1 : 0 in
  let ws = is_ws(b) in
  let is_eq = (b == 61) ? 1 : 0 in
  let is_dq = (b == 34) ? 1 : 0 in
  let is_hash = (b == 35) ? 1 : 0 in
  let p0_ph = ws == 1 ? 0 : is_hash == 1 ? 7 : is_key_start(b) == 1 ? 1 : 0 in
  let p0_err = (ws == 1 || is_hash == 1 || is_key_start(b) == 1) ? 0 : 2 in
  let p0_hv = is_key_start(b) == 1 ? hstep(0, b) : 0 in
  let p0_ln = is_key_start(b) == 1 ? 1 : 0 in
  let k_cont = (is_key_ch(b) == 1 && ln < 32) ? 1 : 0 in
  let k_kid = key_id(hv, ln) in
  let k_bit = bit_of(k_kid) in
  let k_dup = (is_eq == 1 && k_kid != 0 && (seen & k_bit) != 0) ? 1 : 0 in
  let p1_ph = k_cont == 1 ? 1 : is_eq == 1 ? 2 : 0 in
  let p1_err = k_cont == 1 ? 0 : is_eq == 1 ? (k_kid == 0 ? 2 : k_dup == 1 ? 5 : 0) : ws == 1 ? 3 : 2 in
  let p1_hv = k_cont == 1 ? hstep(hv, b) : hv in
  let p1_ln = k_cont == 1 ? (ln + 1) : ln in
  let p1_pbit = is_eq == 1 ? k_bit : pbit in
  let p2_ph = is_dq == 1 ? 4 : is_unq_ch(b) == 1 ? 3 : 0 in
  let p2_err = (is_dq == 1 || is_unq_ch(b) == 1) ? 0 : ws == 1 ? 4 : 6 in
  let p3_ph = is_unq_ch(b) == 1 ? 3 : ws == 1 ? 6 : 0 in
  let p3_err = (is_unq_ch(b) == 1 || ws == 1) ? 0 : 6 in
  let p4_ph = is_dq == 1 ? 5 : is_q_ch(b) == 1 ? 4 : 0 in
  let p4_err = (is_dq == 1 || is_q_ch(b) == 1) ? 0 : 6 in
  let p5_ph = ws == 1 ? 5 : 0 in
  let p5_err = ws == 1 ? 0 : 8 in
  let p6_ph = ws == 1 ? 6 : 0 in
  let p6_err = ws == 1 ? 0 : 6 in
  let c_ph = ph == 0 ? p0_ph : ph == 1 ? p1_ph : ph == 2 ? p2_ph : ph == 3 ? p3_ph : ph == 4 ? p4_ph : ph == 5 ? p5_ph : ph == 6 ? p6_ph : 7 in
  let c_err = ph == 0 ? p0_err : ph == 1 ? p1_err : ph == 2 ? p2_err : ph == 3 ? p3_err : ph == 4 ? p4_err : ph == 5 ? p5_err : ph == 6 ? p6_err : 0 in
  let c_hv = ph == 0 ? p0_hv : ph == 1 ? p1_hv : 0 in
  let c_ln = ph == 0 ? p0_ln : ph == 1 ? p1_ln : 0 in
  let c_pbit = ph == 1 ? p1_pbit : pbit in
  let do_eol = is_lf in
  let do_cr = (is_cr == 1 && bare_cr == 0 && bad_ctrl == 0) ? 1 : 0 in
  let f_err = err != 0 ? err : n_err_pre != 0 ? n_err_pre : do_cr == 1 ? 0 : do_eol == 1 ? eol_err : c_err in
  let f_ph = err != 0 ? ph : do_cr == 1 ? ph : do_eol == 1 ? 0 : c_ph in
  let f_hv = err != 0 ? hv : (do_cr == 1 || do_eol == 1) ? 0 : c_hv in
  let f_ln = err != 0 ? ln : (do_cr == 1 || do_eol == 1) ? 0 : c_ln in
  let f_scr = err != 0 ? scr : do_cr == 1 ? 1 : 0 in
  let do_commit = (err == 0 && n_err_pre == 0 && do_eol == 1 && eol_err == 0 && eol_commit == 1) ? 1 : 0 in
  let f_seen = do_commit == 1 ? (seen | pbit) : seen in
  let f_pbit = (err != 0 || do_cr == 1) ? pbit : do_eol == 1 ? 0 : c_pbit in
  let u0 = w(s, 0, f_err) in
  let u1 = w(u0, 1, f_ph) in
  let u2 = w(u1, 2, f_hv) in
  let u3 = w(u2, 3, f_ln) in
  let u4 = w(u3, 4, f_scr) in
  let u5 = w(u4, 5, f_seen) in
  w(u5, 6, f_pbit);

fn finish_eof(s:ints) -> ints =
  let err = r(s, 0) in
  let scr = r(s, 4) in
  let ph = r(s, 1) in
  let eol_err = (scr == 1) ? 9 : (ph == 1) ? 3 : (ph == 2) ? 4 : (ph == 4) ? 7 : 0 in
  w(s, 0, err != 0 ? err : eol_err);





fn vec_0(s:ints) -> ints =
  let a0 = reset_st(s) in
  let af = finish_eof(a0) in
  let got = r(af, 0) in
  w(af, 3000, got == 0 ? 1 : 0);

fn vec_1(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 35) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 47) in
  let a4 = feed_byte(a3, 101) in
  let a5 = feed_byte(a4, 116) in
  let a6 = feed_byte(a5, 99) in
  let a7 = feed_byte(a6, 47) in
  let a8 = feed_byte(a7, 100) in
  let a9 = feed_byte(a8, 101) in
  let a10 = feed_byte(a9, 102) in
  let a11 = feed_byte(a10, 97) in
  let a12 = feed_byte(a11, 117) in
  let a13 = feed_byte(a12, 108) in
  let a14 = feed_byte(a13, 116) in
  let a15 = feed_byte(a14, 47) in
  let a16 = feed_byte(a15, 98) in
  let a17 = feed_byte(a16, 105) in
  let a18 = feed_byte(a17, 110) in
  let a19 = feed_byte(a18, 100) in
  let a20 = feed_byte(a19, 57) in
  let a21 = feed_byte(a20, 10) in
  let af = finish_eof(a21) in
  let got = r(af, 0) in
  w(af, 3001, got == 0 ? 1 : 0);

fn vec_2(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 35) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 104) in
  let a4 = feed_byte(a3, 101) in
  let a5 = feed_byte(a4, 97) in
  let a6 = feed_byte(a5, 100) in
  let a7 = feed_byte(a6, 101) in
  let a8 = feed_byte(a7, 114) in
  let a9 = feed_byte(a8, 13) in
  let a10 = feed_byte(a9, 10) in
  let a11 = feed_byte(a10, 35) in
  let a12 = feed_byte(a11, 32) in
  let a13 = feed_byte(a12, 108) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 110) in
  let a16 = feed_byte(a15, 101) in
  let a17 = feed_byte(a16, 50) in
  let a18 = feed_byte(a17, 13) in
  let a19 = feed_byte(a18, 10) in
  let af = finish_eof(a19) in
  let got = r(af, 0) in
  w(af, 3002, got == 0 ? 1 : 0);

fn vec_3(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 10) in
  let a2 = feed_byte(a1, 10) in
  let a3 = feed_byte(a2, 32) in
  let a4 = feed_byte(a3, 32) in
  let a5 = feed_byte(a4, 32) in
  let a6 = feed_byte(a5, 10) in
  let a7 = feed_byte(a6, 9) in
  let a8 = feed_byte(a7, 10) in
  let af = finish_eof(a8) in
  let got = r(af, 0) in
  w(af, 3003, got == 0 ? 1 : 0);

fn vec_4(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 110) in
  let a13 = feed_byte(a12, 111) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3004, got == 0 ? 1 : 0);

fn vec_5(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 79) in
  let a2 = feed_byte(a1, 80) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 34) in
  let a10 = feed_byte(a9, 45) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 32) in
  let a13 = feed_byte(a12, 98) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 110) in
  let a16 = feed_byte(a15, 100) in
  let a17 = feed_byte(a16, 34) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3005, got == 0 ? 1 : 0);

fn vec_6(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 69) in
  let a2 = feed_byte(a1, 78) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 68) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 49) in
  let a10 = feed_byte(a9, 10) in
  let af = finish_eof(a10) in
  let got = r(af, 0) in
  w(af, 3006, got == 0 ? 1 : 0);

fn vec_7(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 78) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 77) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 68) in
  let a6 = feed_byte(a5, 95) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 47) in
  let a13 = feed_byte(a12, 101) in
  let a14 = feed_byte(a13, 116) in
  let a15 = feed_byte(a14, 99) in
  let a16 = feed_byte(a15, 47) in
  let a17 = feed_byte(a16, 98) in
  let a18 = feed_byte(a17, 105) in
  let a19 = feed_byte(a18, 110) in
  let a20 = feed_byte(a19, 100) in
  let a21 = feed_byte(a20, 47) in
  let a22 = feed_byte(a21, 110) in
  let a23 = feed_byte(a22, 97) in
  let a24 = feed_byte(a23, 109) in
  let a25 = feed_byte(a24, 101) in
  let a26 = feed_byte(a25, 100) in
  let a27 = feed_byte(a26, 46) in
  let a28 = feed_byte(a27, 99) in
  let a29 = feed_byte(a28, 111) in
  let a30 = feed_byte(a29, 110) in
  let a31 = feed_byte(a30, 102) in
  let a32 = feed_byte(a31, 10) in
  let af = finish_eof(a32) in
  let got = r(af, 0) in
  w(af, 3007, got == 0 ? 1 : 0);

fn vec_8(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 78) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 77) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 68) in
  let a6 = feed_byte(a5, 95) in
  let a7 = feed_byte(a6, 85) in
  let a8 = feed_byte(a7, 83) in
  let a9 = feed_byte(a8, 69) in
  let a10 = feed_byte(a9, 82) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 98) in
  let a13 = feed_byte(a12, 105) in
  let a14 = feed_byte(a13, 110) in
  let a15 = feed_byte(a14, 100) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3008, got == 0 ? 1 : 0);

fn vec_9(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 78) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 77) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 68) in
  let a6 = feed_byte(a5, 95) in
  let a7 = feed_byte(a6, 71) in
  let a8 = feed_byte(a7, 82) in
  let a9 = feed_byte(a8, 79) in
  let a10 = feed_byte(a9, 85) in
  let a11 = feed_byte(a10, 80) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 98) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 110) in
  let a16 = feed_byte(a15, 100) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3009, got == 0 ? 1 : 0);

fn vec_10(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 80) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 68) in
  let a4 = feed_byte(a3, 70) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 76) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 47) in
  let a10 = feed_byte(a9, 118) in
  let a11 = feed_byte(a10, 97) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 47) in
  let a14 = feed_byte(a13, 114) in
  let a15 = feed_byte(a14, 117) in
  let a16 = feed_byte(a15, 110) in
  let a17 = feed_byte(a16, 47) in
  let a18 = feed_byte(a17, 98) in
  let a19 = feed_byte(a18, 105) in
  let a20 = feed_byte(a19, 110) in
  let a21 = feed_byte(a20, 100) in
  let a22 = feed_byte(a21, 57) in
  let a23 = feed_byte(a22, 46) in
  let a24 = feed_byte(a23, 112) in
  let a25 = feed_byte(a24, 105) in
  let a26 = feed_byte(a25, 100) in
  let a27 = feed_byte(a26, 10) in
  let af = finish_eof(a27) in
  let got = r(af, 0) in
  w(af, 3010, got == 0 ? 1 : 0);

fn vec_11(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 76) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 71) in
  let a4 = feed_byte(a3, 70) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 76) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 47) in
  let a10 = feed_byte(a9, 118) in
  let a11 = feed_byte(a10, 97) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 47) in
  let a14 = feed_byte(a13, 108) in
  let a15 = feed_byte(a14, 111) in
  let a16 = feed_byte(a15, 103) in
  let a17 = feed_byte(a16, 47) in
  let a18 = feed_byte(a17, 98) in
  let a19 = feed_byte(a18, 105) in
  let a20 = feed_byte(a19, 110) in
  let a21 = feed_byte(a20, 100) in
  let a22 = feed_byte(a21, 57) in
  let a23 = feed_byte(a22, 46) in
  let a24 = feed_byte(a23, 108) in
  let a25 = feed_byte(a24, 111) in
  let a26 = feed_byte(a25, 103) in
  let a27 = feed_byte(a26, 10) in
  let af = finish_eof(a27) in
  let got = r(af, 0) in
  w(af, 3011, got == 0 ? 1 : 0);

fn vec_12(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 48) in
  let a10 = feed_byte(a9, 10) in
  let af = finish_eof(a10) in
  let got = r(af, 0) in
  w(af, 3012, got == 0 ? 1 : 0);

fn vec_13(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 10) in
  let af = finish_eof(a8) in
  let got = r(af, 0) in
  w(af, 3013, got == 0 ? 1 : 0);

fn vec_14(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 67) in
  let a2 = feed_byte(a1, 72) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 84) in
  let a7 = feed_byte(a6, 61) in
  let a8 = feed_byte(a7, 47) in
  let a9 = feed_byte(a8, 118) in
  let a10 = feed_byte(a9, 97) in
  let a11 = feed_byte(a10, 114) in
  let a12 = feed_byte(a11, 47) in
  let a13 = feed_byte(a12, 99) in
  let a14 = feed_byte(a13, 104) in
  let a15 = feed_byte(a14, 114) in
  let a16 = feed_byte(a15, 111) in
  let a17 = feed_byte(a16, 111) in
  let a18 = feed_byte(a17, 116) in
  let a19 = feed_byte(a18, 47) in
  let a20 = feed_byte(a19, 98) in
  let a21 = feed_byte(a20, 105) in
  let a22 = feed_byte(a21, 110) in
  let a23 = feed_byte(a22, 100) in
  let a24 = feed_byte(a23, 57) in
  let a25 = feed_byte(a24, 10) in
  let af = finish_eof(a25) in
  let got = r(af, 0) in
  w(af, 3014, got == 0 ? 1 : 0);

fn vec_15(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 68) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 48) in
  let a7 = feed_byte(a6, 54) in
  let a8 = feed_byte(a7, 52) in
  let a9 = feed_byte(a8, 52) in
  let a10 = feed_byte(a9, 10) in
  let af = finish_eof(a10) in
  let got = r(af, 0) in
  w(af, 3015, got == 0 ? 1 : 0);

fn vec_16(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 49) in
  let a13 = feed_byte(a12, 10) in
  let a14 = feed_byte(a13, 79) in
  let a15 = feed_byte(a14, 80) in
  let a16 = feed_byte(a15, 84) in
  let a17 = feed_byte(a16, 73) in
  let a18 = feed_byte(a17, 79) in
  let a19 = feed_byte(a18, 78) in
  let a20 = feed_byte(a19, 83) in
  let a21 = feed_byte(a20, 61) in
  let a22 = feed_byte(a21, 49) in
  let a23 = feed_byte(a22, 10) in
  let a24 = feed_byte(a23, 69) in
  let a25 = feed_byte(a24, 78) in
  let a26 = feed_byte(a25, 65) in
  let a27 = feed_byte(a26, 66) in
  let a28 = feed_byte(a27, 76) in
  let a29 = feed_byte(a28, 69) in
  let a30 = feed_byte(a29, 68) in
  let a31 = feed_byte(a30, 61) in
  let a32 = feed_byte(a31, 49) in
  let a33 = feed_byte(a32, 10) in
  let a34 = feed_byte(a33, 78) in
  let a35 = feed_byte(a34, 65) in
  let a36 = feed_byte(a35, 77) in
  let a37 = feed_byte(a36, 69) in
  let a38 = feed_byte(a37, 68) in
  let a39 = feed_byte(a38, 95) in
  let a40 = feed_byte(a39, 67) in
  let a41 = feed_byte(a40, 79) in
  let a42 = feed_byte(a41, 78) in
  let a43 = feed_byte(a42, 70) in
  let a44 = feed_byte(a43, 61) in
  let a45 = feed_byte(a44, 49) in
  let a46 = feed_byte(a45, 10) in
  let a47 = feed_byte(a46, 78) in
  let a48 = feed_byte(a47, 65) in
  let a49 = feed_byte(a48, 77) in
  let a50 = feed_byte(a49, 69) in
  let a51 = feed_byte(a50, 68) in
  let a52 = feed_byte(a51, 95) in
  let a53 = feed_byte(a52, 85) in
  let a54 = feed_byte(a53, 83) in
  let a55 = feed_byte(a54, 69) in
  let a56 = feed_byte(a55, 82) in
  let a57 = feed_byte(a56, 61) in
  let a58 = feed_byte(a57, 49) in
  let a59 = feed_byte(a58, 10) in
  let a60 = feed_byte(a59, 78) in
  let a61 = feed_byte(a60, 65) in
  let a62 = feed_byte(a61, 77) in
  let a63 = feed_byte(a62, 69) in
  let a64 = feed_byte(a63, 68) in
  let a65 = feed_byte(a64, 95) in
  let a66 = feed_byte(a65, 71) in
  let a67 = feed_byte(a66, 82) in
  let a68 = feed_byte(a67, 79) in
  let a69 = feed_byte(a68, 85) in
  let a70 = feed_byte(a69, 80) in
  let a71 = feed_byte(a70, 61) in
  let a72 = feed_byte(a71, 49) in
  let a73 = feed_byte(a72, 10) in
  let a74 = feed_byte(a73, 80) in
  let a75 = feed_byte(a74, 73) in
  let a76 = feed_byte(a75, 68) in
  let a77 = feed_byte(a76, 70) in
  let a78 = feed_byte(a77, 73) in
  let a79 = feed_byte(a78, 76) in
  let a80 = feed_byte(a79, 69) in
  let a81 = feed_byte(a80, 61) in
  let a82 = feed_byte(a81, 49) in
  let a83 = feed_byte(a82, 10) in
  let a84 = feed_byte(a83, 76) in
  let a85 = feed_byte(a84, 79) in
  let a86 = feed_byte(a85, 71) in
  let a87 = feed_byte(a86, 70) in
  let a88 = feed_byte(a87, 73) in
  let a89 = feed_byte(a88, 76) in
  let a90 = feed_byte(a89, 69) in
  let a91 = feed_byte(a90, 61) in
  let a92 = feed_byte(a91, 49) in
  let a93 = feed_byte(a92, 10) in
  let a94 = feed_byte(a93, 86) in
  let a95 = feed_byte(a94, 69) in
  let a96 = feed_byte(a95, 82) in
  let a97 = feed_byte(a96, 66) in
  let a98 = feed_byte(a97, 79) in
  let a99 = feed_byte(a98, 83) in
  let a100 = feed_byte(a99, 69) in
  let a101 = feed_byte(a100, 61) in
  let a102 = feed_byte(a101, 49) in
  let a103 = feed_byte(a102, 10) in
  let a104 = feed_byte(a103, 68) in
  let a105 = feed_byte(a104, 69) in
  let a106 = feed_byte(a105, 66) in
  let a107 = feed_byte(a106, 85) in
  let a108 = feed_byte(a107, 71) in
  let a109 = feed_byte(a108, 61) in
  let a110 = feed_byte(a109, 49) in
  let a111 = feed_byte(a110, 10) in
  let a112 = feed_byte(a111, 67) in
  let a113 = feed_byte(a112, 72) in
  let a114 = feed_byte(a113, 82) in
  let a115 = feed_byte(a114, 79) in
  let a116 = feed_byte(a115, 79) in
  let a117 = feed_byte(a116, 84) in
  let a118 = feed_byte(a117, 61) in
  let a119 = feed_byte(a118, 49) in
  let a120 = feed_byte(a119, 10) in
  let a121 = feed_byte(a120, 77) in
  let a122 = feed_byte(a121, 79) in
  let a123 = feed_byte(a122, 68) in
  let a124 = feed_byte(a123, 69) in
  let a125 = feed_byte(a124, 61) in
  let a126 = feed_byte(a125, 49) in
  let a127 = feed_byte(a126, 10) in
  let af = finish_eof(a127) in
  let got = r(af, 0) in
  w(af, 3016, got == 0 ? 1 : 0);

fn vec_17(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 34) in
  let a13 = feed_byte(a12, 111) in
  let a14 = feed_byte(a13, 107) in
  let a15 = feed_byte(a14, 34) in
  let a16 = feed_byte(a15, 13) in
  let a17 = feed_byte(a16, 10) in
  let a18 = feed_byte(a17, 79) in
  let a19 = feed_byte(a18, 80) in
  let a20 = feed_byte(a19, 84) in
  let a21 = feed_byte(a20, 73) in
  let a22 = feed_byte(a21, 79) in
  let a23 = feed_byte(a22, 78) in
  let a24 = feed_byte(a23, 83) in
  let a25 = feed_byte(a24, 61) in
  let a26 = feed_byte(a25, 34) in
  let a27 = feed_byte(a26, 111) in
  let a28 = feed_byte(a27, 107) in
  let a29 = feed_byte(a28, 34) in
  let a30 = feed_byte(a29, 13) in
  let a31 = feed_byte(a30, 10) in
  let a32 = feed_byte(a31, 69) in
  let a33 = feed_byte(a32, 78) in
  let a34 = feed_byte(a33, 65) in
  let a35 = feed_byte(a34, 66) in
  let a36 = feed_byte(a35, 76) in
  let a37 = feed_byte(a36, 69) in
  let a38 = feed_byte(a37, 68) in
  let a39 = feed_byte(a38, 61) in
  let a40 = feed_byte(a39, 34) in
  let a41 = feed_byte(a40, 111) in
  let a42 = feed_byte(a41, 107) in
  let a43 = feed_byte(a42, 34) in
  let a44 = feed_byte(a43, 13) in
  let a45 = feed_byte(a44, 10) in
  let a46 = feed_byte(a45, 78) in
  let a47 = feed_byte(a46, 65) in
  let a48 = feed_byte(a47, 77) in
  let a49 = feed_byte(a48, 69) in
  let a50 = feed_byte(a49, 68) in
  let a51 = feed_byte(a50, 95) in
  let a52 = feed_byte(a51, 67) in
  let a53 = feed_byte(a52, 79) in
  let a54 = feed_byte(a53, 78) in
  let a55 = feed_byte(a54, 70) in
  let a56 = feed_byte(a55, 61) in
  let a57 = feed_byte(a56, 34) in
  let a58 = feed_byte(a57, 111) in
  let a59 = feed_byte(a58, 107) in
  let a60 = feed_byte(a59, 34) in
  let a61 = feed_byte(a60, 13) in
  let a62 = feed_byte(a61, 10) in
  let a63 = feed_byte(a62, 78) in
  let a64 = feed_byte(a63, 65) in
  let a65 = feed_byte(a64, 77) in
  let a66 = feed_byte(a65, 69) in
  let a67 = feed_byte(a66, 68) in
  let a68 = feed_byte(a67, 95) in
  let a69 = feed_byte(a68, 85) in
  let a70 = feed_byte(a69, 83) in
  let a71 = feed_byte(a70, 69) in
  let a72 = feed_byte(a71, 82) in
  let a73 = feed_byte(a72, 61) in
  let a74 = feed_byte(a73, 34) in
  let a75 = feed_byte(a74, 111) in
  let a76 = feed_byte(a75, 107) in
  let a77 = feed_byte(a76, 34) in
  let a78 = feed_byte(a77, 13) in
  let a79 = feed_byte(a78, 10) in
  let a80 = feed_byte(a79, 78) in
  let a81 = feed_byte(a80, 65) in
  let a82 = feed_byte(a81, 77) in
  let a83 = feed_byte(a82, 69) in
  let a84 = feed_byte(a83, 68) in
  let a85 = feed_byte(a84, 95) in
  let a86 = feed_byte(a85, 71) in
  let a87 = feed_byte(a86, 82) in
  let a88 = feed_byte(a87, 79) in
  let a89 = feed_byte(a88, 85) in
  let a90 = feed_byte(a89, 80) in
  let a91 = feed_byte(a90, 61) in
  let a92 = feed_byte(a91, 34) in
  let a93 = feed_byte(a92, 111) in
  let a94 = feed_byte(a93, 107) in
  let a95 = feed_byte(a94, 34) in
  let a96 = feed_byte(a95, 13) in
  let a97 = feed_byte(a96, 10) in
  let a98 = feed_byte(a97, 80) in
  let a99 = feed_byte(a98, 73) in
  let a100 = feed_byte(a99, 68) in
  let a101 = feed_byte(a100, 70) in
  let a102 = feed_byte(a101, 73) in
  let a103 = feed_byte(a102, 76) in
  let a104 = feed_byte(a103, 69) in
  let a105 = feed_byte(a104, 61) in
  let a106 = feed_byte(a105, 34) in
  let a107 = feed_byte(a106, 111) in
  let a108 = feed_byte(a107, 107) in
  let a109 = feed_byte(a108, 34) in
  let a110 = feed_byte(a109, 13) in
  let a111 = feed_byte(a110, 10) in
  let a112 = feed_byte(a111, 76) in
  let a113 = feed_byte(a112, 79) in
  let a114 = feed_byte(a113, 71) in
  let a115 = feed_byte(a114, 70) in
  let a116 = feed_byte(a115, 73) in
  let a117 = feed_byte(a116, 76) in
  let a118 = feed_byte(a117, 69) in
  let a119 = feed_byte(a118, 61) in
  let a120 = feed_byte(a119, 34) in
  let a121 = feed_byte(a120, 111) in
  let a122 = feed_byte(a121, 107) in
  let a123 = feed_byte(a122, 34) in
  let a124 = feed_byte(a123, 13) in
  let a125 = feed_byte(a124, 10) in
  let a126 = feed_byte(a125, 86) in
  let a127 = feed_byte(a126, 69) in
  let a128 = feed_byte(a127, 82) in
  let a129 = feed_byte(a128, 66) in
  let a130 = feed_byte(a129, 79) in
  let a131 = feed_byte(a130, 83) in
  let a132 = feed_byte(a131, 69) in
  let a133 = feed_byte(a132, 61) in
  let a134 = feed_byte(a133, 34) in
  let a135 = feed_byte(a134, 111) in
  let a136 = feed_byte(a135, 107) in
  let a137 = feed_byte(a136, 34) in
  let a138 = feed_byte(a137, 13) in
  let a139 = feed_byte(a138, 10) in
  let a140 = feed_byte(a139, 68) in
  let a141 = feed_byte(a140, 69) in
  let a142 = feed_byte(a141, 66) in
  let a143 = feed_byte(a142, 85) in
  let a144 = feed_byte(a143, 71) in
  let a145 = feed_byte(a144, 61) in
  let a146 = feed_byte(a145, 34) in
  let a147 = feed_byte(a146, 111) in
  let a148 = feed_byte(a147, 107) in
  let a149 = feed_byte(a148, 34) in
  let a150 = feed_byte(a149, 13) in
  let a151 = feed_byte(a150, 10) in
  let a152 = feed_byte(a151, 67) in
  let a153 = feed_byte(a152, 72) in
  let a154 = feed_byte(a153, 82) in
  let a155 = feed_byte(a154, 79) in
  let a156 = feed_byte(a155, 79) in
  let a157 = feed_byte(a156, 84) in
  let a158 = feed_byte(a157, 61) in
  let a159 = feed_byte(a158, 34) in
  let a160 = feed_byte(a159, 111) in
  let a161 = feed_byte(a160, 107) in
  let a162 = feed_byte(a161, 34) in
  let a163 = feed_byte(a162, 13) in
  let a164 = feed_byte(a163, 10) in
  let a165 = feed_byte(a164, 77) in
  let a166 = feed_byte(a165, 79) in
  let a167 = feed_byte(a166, 68) in
  let a168 = feed_byte(a167, 69) in
  let a169 = feed_byte(a168, 61) in
  let a170 = feed_byte(a169, 34) in
  let a171 = feed_byte(a170, 111) in
  let a172 = feed_byte(a171, 107) in
  let a173 = feed_byte(a172, 34) in
  let a174 = feed_byte(a173, 13) in
  let a175 = feed_byte(a174, 10) in
  let af = finish_eof(a175) in
  let got = r(af, 0) in
  w(af, 3017, got == 0 ? 1 : 0);

fn vec_18(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 79) in
  let a2 = feed_byte(a1, 80) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 34) in
  let a10 = feed_byte(a9, 34) in
  let a11 = feed_byte(a10, 10) in
  let af = finish_eof(a11) in
  let got = r(af, 0) in
  w(af, 3018, got == 0 ? 1 : 0);

fn vec_19(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 32) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 83) in
  let a6 = feed_byte(a5, 79) in
  let a7 = feed_byte(a6, 76) in
  let a8 = feed_byte(a7, 86) in
  let a9 = feed_byte(a8, 67) in
  let a10 = feed_byte(a9, 79) in
  let a11 = feed_byte(a10, 78) in
  let a12 = feed_byte(a11, 70) in
  let a13 = feed_byte(a12, 61) in
  let a14 = feed_byte(a13, 121) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3019, got == 0 ? 1 : 0);

fn vec_20(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 9) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 65) in
  let a5 = feed_byte(a4, 66) in
  let a6 = feed_byte(a5, 76) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 68) in
  let a9 = feed_byte(a8, 61) in
  let a10 = feed_byte(a9, 49) in
  let a11 = feed_byte(a10, 10) in
  let af = finish_eof(a11) in
  let got = r(af, 0) in
  w(af, 3020, got == 0 ? 1 : 0);

fn vec_21(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 69) in
  let a2 = feed_byte(a1, 78) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 68) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 49) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3021, got == 0 ? 1 : 0);

fn vec_22(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 35) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 116) in
  let a4 = feed_byte(a3, 97) in
  let a5 = feed_byte(a4, 105) in
  let a6 = feed_byte(a5, 108) in
  let af = finish_eof(a6) in
  let got = r(af, 0) in
  w(af, 3022, got == 0 ? 1 : 0);

fn vec_23(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 69) in
  let a2 = feed_byte(a1, 78) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 68) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 49) in
  let a10 = feed_byte(a9, 10) in
  let a11 = feed_byte(a10, 35) in
  let a12 = feed_byte(a11, 32) in
  let a13 = feed_byte(a12, 110) in
  let a14 = feed_byte(a13, 111) in
  let a15 = feed_byte(a14, 116) in
  let a16 = feed_byte(a15, 101) in
  let a17 = feed_byte(a16, 10) in
  let a18 = feed_byte(a17, 86) in
  let a19 = feed_byte(a18, 69) in
  let a20 = feed_byte(a19, 82) in
  let a21 = feed_byte(a20, 66) in
  let a22 = feed_byte(a21, 79) in
  let a23 = feed_byte(a22, 83) in
  let a24 = feed_byte(a23, 69) in
  let a25 = feed_byte(a24, 61) in
  let a26 = feed_byte(a25, 48) in
  let a27 = feed_byte(a26, 10) in
  let af = finish_eof(a27) in
  let got = r(af, 0) in
  w(af, 3023, got == 0 ? 1 : 0);

fn vec_24(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 110) in
  let a13 = feed_byte(a12, 111) in
  let a14 = feed_byte(a13, 13) in
  let a15 = feed_byte(a14, 10) in
  let a16 = feed_byte(a15, 69) in
  let a17 = feed_byte(a16, 78) in
  let a18 = feed_byte(a17, 65) in
  let a19 = feed_byte(a18, 66) in
  let a20 = feed_byte(a19, 76) in
  let a21 = feed_byte(a20, 69) in
  let a22 = feed_byte(a21, 68) in
  let a23 = feed_byte(a22, 61) in
  let a24 = feed_byte(a23, 49) in
  let a25 = feed_byte(a24, 10) in
  let a26 = feed_byte(a25, 86) in
  let a27 = feed_byte(a26, 69) in
  let a28 = feed_byte(a27, 82) in
  let a29 = feed_byte(a28, 66) in
  let a30 = feed_byte(a29, 79) in
  let a31 = feed_byte(a30, 83) in
  let a32 = feed_byte(a31, 69) in
  let a33 = feed_byte(a32, 61) in
  let a34 = feed_byte(a33, 48) in
  let a35 = feed_byte(a34, 13) in
  let a36 = feed_byte(a35, 10) in
  let af = finish_eof(a36) in
  let got = r(af, 0) in
  w(af, 3024, got == 0 ? 1 : 0);

fn vec_25(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 79) in
  let a2 = feed_byte(a1, 80) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 34) in
  let a10 = feed_byte(a9, 45) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 32) in
  let a13 = feed_byte(a12, 98) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 110) in
  let a16 = feed_byte(a15, 100) in
  let a17 = feed_byte(a16, 32) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 52) in
  let a20 = feed_byte(a19, 32) in
  let a21 = feed_byte(a20, 45) in
  let a22 = feed_byte(a21, 99) in
  let a23 = feed_byte(a22, 32) in
  let a24 = feed_byte(a23, 47) in
  let a25 = feed_byte(a24, 101) in
  let a26 = feed_byte(a25, 116) in
  let a27 = feed_byte(a26, 99) in
  let a28 = feed_byte(a27, 47) in
  let a29 = feed_byte(a28, 98) in
  let a30 = feed_byte(a29, 105) in
  let a31 = feed_byte(a30, 110) in
  let a32 = feed_byte(a31, 100) in
  let a33 = feed_byte(a32, 47) in
  let a34 = feed_byte(a33, 110) in
  let a35 = feed_byte(a34, 97) in
  let a36 = feed_byte(a35, 109) in
  let a37 = feed_byte(a36, 101) in
  let a38 = feed_byte(a37, 100) in
  let a39 = feed_byte(a38, 46) in
  let a40 = feed_byte(a39, 99) in
  let a41 = feed_byte(a40, 111) in
  let a42 = feed_byte(a41, 110) in
  let a43 = feed_byte(a42, 102) in
  let a44 = feed_byte(a43, 34) in
  let a45 = feed_byte(a44, 10) in
  let af = finish_eof(a45) in
  let got = r(af, 0) in
  w(af, 3025, got == 0 ? 1 : 0);

fn vec_26(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 121) in
  let a13 = feed_byte(a12, 101) in
  let a14 = feed_byte(a13, 115) in
  let a15 = feed_byte(a14, 10) in
  let a16 = feed_byte(a15, 82) in
  let a17 = feed_byte(a16, 69) in
  let a18 = feed_byte(a17, 83) in
  let a19 = feed_byte(a18, 79) in
  let a20 = feed_byte(a19, 76) in
  let a21 = feed_byte(a20, 86) in
  let a22 = feed_byte(a21, 67) in
  let a23 = feed_byte(a22, 79) in
  let a24 = feed_byte(a23, 78) in
  let a25 = feed_byte(a24, 70) in
  let a26 = feed_byte(a25, 61) in
  let a27 = feed_byte(a26, 110) in
  let a28 = feed_byte(a27, 111) in
  let a29 = feed_byte(a28, 10) in
  let af = finish_eof(a29) in
  let got = r(af, 0) in
  w(af, 3026, got != 0 ? 1 : 0);

fn vec_27(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 69) in
  let a2 = feed_byte(a1, 78) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 68) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 49) in
  let a10 = feed_byte(a9, 13) in
  let a11 = feed_byte(a10, 10) in
  let a12 = feed_byte(a11, 69) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 65) in
  let a15 = feed_byte(a14, 66) in
  let a16 = feed_byte(a15, 76) in
  let a17 = feed_byte(a16, 69) in
  let a18 = feed_byte(a17, 68) in
  let a19 = feed_byte(a18, 61) in
  let a20 = feed_byte(a19, 48) in
  let a21 = feed_byte(a20, 13) in
  let a22 = feed_byte(a21, 10) in
  let af = finish_eof(a22) in
  let got = r(af, 0) in
  w(af, 3027, got != 0 ? 1 : 0);

fn vec_28(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 49) in
  let a10 = feed_byte(a9, 10) in
  let a11 = feed_byte(a10, 35) in
  let a12 = feed_byte(a11, 32) in
  let a13 = feed_byte(a12, 109) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 100) in
  let a16 = feed_byte(a15, 10) in
  let a17 = feed_byte(a16, 86) in
  let a18 = feed_byte(a17, 69) in
  let a19 = feed_byte(a18, 82) in
  let a20 = feed_byte(a19, 66) in
  let a21 = feed_byte(a20, 79) in
  let a22 = feed_byte(a21, 83) in
  let a23 = feed_byte(a22, 69) in
  let a24 = feed_byte(a23, 61) in
  let a25 = feed_byte(a24, 49) in
  let a26 = feed_byte(a25, 10) in
  let af = finish_eof(a26) in
  let got = r(af, 0) in
  w(af, 3028, got != 0 ? 1 : 0);

fn vec_29(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 68) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 48) in
  let a7 = feed_byte(a6, 54) in
  let a8 = feed_byte(a7, 52) in
  let a9 = feed_byte(a8, 52) in
  let a10 = feed_byte(a9, 10) in
  let a11 = feed_byte(a10, 77) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 68) in
  let a14 = feed_byte(a13, 69) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 48) in
  let a17 = feed_byte(a16, 54) in
  let a18 = feed_byte(a17, 48) in
  let a19 = feed_byte(a18, 48) in
  let a20 = feed_byte(a19, 10) in
  let af = finish_eof(a20) in
  let got = r(af, 0) in
  w(af, 3029, got != 0 ? 1 : 0);

fn vec_30(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 85) in
  let a2 = feed_byte(a1, 78) in
  let a3 = feed_byte(a2, 75) in
  let a4 = feed_byte(a3, 78) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 87) in
  let a7 = feed_byte(a6, 78) in
  let a8 = feed_byte(a7, 95) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 69) in
  let a11 = feed_byte(a10, 89) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 49) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3030, got != 0 ? 1 : 0);

fn vec_31(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 88) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 49) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3031, got != 0 ? 1 : 0);

fn vec_32(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 10) in
  let af = finish_eof(a12) in
  let got = r(af, 0) in
  w(af, 3032, got != 0 ? 1 : 0);

fn vec_33(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 13) in
  let a13 = feed_byte(a12, 10) in
  let af = finish_eof(a13) in
  let got = r(af, 0) in
  w(af, 3033, got != 0 ? 1 : 0);

fn vec_34(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 10) in
  let af = finish_eof(a11) in
  let got = r(af, 0) in
  w(af, 3034, got != 0 ? 1 : 0);

fn vec_35(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 61) in
  let a2 = feed_byte(a1, 49) in
  let a3 = feed_byte(a2, 10) in
  let af = finish_eof(a3) in
  let got = r(af, 0) in
  w(af, 3035, got != 0 ? 1 : 0);

fn vec_36(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 79) in
  let a2 = feed_byte(a1, 80) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 34) in
  let a10 = feed_byte(a9, 97) in
  let a11 = feed_byte(a10, 98) in
  let a12 = feed_byte(a11, 99) in
  let a13 = feed_byte(a12, 10) in
  let af = finish_eof(a13) in
  let got = r(af, 0) in
  w(af, 3036, got != 0 ? 1 : 0);

fn vec_37(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 79) in
  let a2 = feed_byte(a1, 80) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 34) in
  let a10 = feed_byte(a9, 97) in
  let a11 = feed_byte(a10, 98) in
  let a12 = feed_byte(a11, 99) in
  let a13 = feed_byte(a12, 34) in
  let a14 = feed_byte(a13, 120) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3037, got != 0 ? 1 : 0);

fn vec_38(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 97) in
  let a13 = feed_byte(a12, 13) in
  let a14 = feed_byte(a13, 98) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3038, got != 0 ? 1 : 0);

fn vec_39(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 35) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 97) in
  let a4 = feed_byte(a3, 13) in
  let a5 = feed_byte(a4, 98) in
  let a6 = feed_byte(a5, 10) in
  let af = finish_eof(a6) in
  let got = r(af, 0) in
  w(af, 3039, got != 0 ? 1 : 0);

fn vec_40(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 97) in
  let a13 = feed_byte(a12, 0) in
  let a14 = feed_byte(a13, 98) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3040, got != 0 ? 1 : 0);

fn vec_41(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 97) in
  let a13 = feed_byte(a12, 7) in
  let a14 = feed_byte(a13, 98) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3041, got != 0 ? 1 : 0);

fn vec_42(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 86) in
  let a7 = feed_byte(a6, 67) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 97) in
  let a13 = feed_byte(a12, 127) in
  let a14 = feed_byte(a13, 98) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3042, got != 0 ? 1 : 0);

fn vec_43(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 114) in
  let a2 = feed_byte(a1, 101) in
  let a3 = feed_byte(a2, 115) in
  let a4 = feed_byte(a3, 111) in
  let a5 = feed_byte(a4, 108) in
  let a6 = feed_byte(a5, 118) in
  let a7 = feed_byte(a6, 99) in
  let a8 = feed_byte(a7, 111) in
  let a9 = feed_byte(a8, 110) in
  let a10 = feed_byte(a9, 102) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 49) in
  let a13 = feed_byte(a12, 10) in
  let af = finish_eof(a13) in
  let got = r(af, 0) in
  w(af, 3043, got != 0 ? 1 : 0);

fn tests_g0(s:ints) -> ints =
  let t0 = vec_0(s) in
  let t1 = vec_1(t0) in
  let t2 = vec_2(t1) in
  let t3 = vec_3(t2) in
  let t4 = vec_4(t3) in
  let t5 = vec_5(t4) in
  let t6 = vec_6(t5) in
  let t7 = vec_7(t6) in
  let t8 = vec_8(t7) in
  let t9 = vec_9(t8) in
  vec_10(t9);
fn tests_g1(s:ints) -> ints =
  let t11 = vec_11(s) in
  let t12 = vec_12(t11) in
  let t13 = vec_13(t12) in
  let t14 = vec_14(t13) in
  let t15 = vec_15(t14) in
  let t16 = vec_16(t15) in
  let t17 = vec_17(t16) in
  let t18 = vec_18(t17) in
  let t19 = vec_19(t18) in
  let t20 = vec_20(t19) in
  vec_21(t20);
fn tests_g2(s:ints) -> ints =
  let t22 = vec_22(s) in
  let t23 = vec_23(t22) in
  let t24 = vec_24(t23) in
  let t25 = vec_25(t24) in
  let t26 = vec_26(t25) in
  let t27 = vec_27(t26) in
  let t28 = vec_28(t27) in
  let t29 = vec_29(t28) in
  let t30 = vec_30(t29) in
  let t31 = vec_31(t30) in
  vec_32(t31);
fn tests_g3(s:ints) -> ints =
  let t33 = vec_33(s) in
  let t34 = vec_34(t33) in
  let t35 = vec_35(t34) in
  let t36 = vec_36(t35) in
  let t37 = vec_37(t36) in
  let t38 = vec_38(t37) in
  let t39 = vec_39(t38) in
  let t40 = vec_40(t39) in
  let t41 = vec_41(t40) in
  let t42 = vec_42(t41) in
  vec_43(t42);
fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 3000 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let t0 = tests_g0(s) in
  let t1 = tests_g1(t0) in
  let t2 = tests_g2(t1) in
  let t3 = tests_g3(t2) in
  let u0 = w(t3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1145196089) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);
