// default-saned-etc-hdr-pure-gs: Debian/Ubuntu /etc/default/saned KEY=VALUE validator
// Pure-GS static zero-libc ELF64 gate (--det-compile --geo 16384,0,0 --region-result).
// Allowlisted keys (uppercase):
//   RUN, RUN_AS_USER, RUN_AS_GROUP, DAEMON_OPTS, SANE_PORT, SANE_CONFIG_DIR,
//   SANE_DEBUG, PIDFILE, LOGFILE, TIMEOUT, MAX_CLIENTS, UMASK.
// Supports: KEY=VALUE, KEY="VALUE", # full-line comments, blank lines, LF/CRLF.
// Duplicate key rejection via staged pending key bit (slot 6) flushed into seen_mask (slot 5) on EOL.
// Rejects: unknown keys, duplicate keys, missing '=', empty unquoted values, space before '=',
//          unclosed quotes, trailing garbage after closing quote, spaces in unquoted values,
//          bare CR, control bytes, DEL.
// Magic: 1146306894 ("DSAN")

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
  (n == 3 && hv == 81515) ? 1 :
  (n == 11 && hv == 16596) ? 2 :
  (n == 12 && hv == 565213) ? 3 :
  (n == 11 && hv == 539784) ? 4 :
  (n == 9 && hv == 971631) ? 5 :
  (n == 15 && hv == 405478) ? 6 :
  (n == 10 && hv == 725071) ? 7 :
  (n == 7 && hv == 960417) ? 8 :
  (n == 7 && hv == 501287) ? 9 :
  (n == 7 && hv == 252422) ? 10 :
  (n == 11 && hv == 247106) ? 11 :
  (n == 5 && hv == 858065) ? 12 :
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
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 97) in
  let a18 = feed_byte(a17, 110) in
  let a19 = feed_byte(a18, 101) in
  let a20 = feed_byte(a19, 100) in
  let a21 = feed_byte(a20, 10) in
  let af = finish_eof(a21) in
  let got = r(af, 0) in
  w(af, 3001, got == 0 ? 1 : 0);

fn vec_2(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 32) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 32) in
  let a4 = feed_byte(a3, 10) in
  let a5 = feed_byte(a4, 9) in
  let a6 = feed_byte(a5, 10) in
  let a7 = feed_byte(a6, 35) in
  let a8 = feed_byte(a7, 32) in
  let a9 = feed_byte(a8, 99) in
  let a10 = feed_byte(a9, 111) in
  let a11 = feed_byte(a10, 109) in
  let a12 = feed_byte(a11, 109) in
  let a13 = feed_byte(a12, 101) in
  let a14 = feed_byte(a13, 110) in
  let a15 = feed_byte(a14, 116) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3002, got == 0 ? 1 : 0);

fn vec_3(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 10) in
  let af = finish_eof(a8) in
  let got = r(af, 0) in
  w(af, 3003, got == 0 ? 1 : 0);

fn vec_4(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 95) in
  let a5 = feed_byte(a4, 65) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 85) in
  let a9 = feed_byte(a8, 83) in
  let a10 = feed_byte(a9, 69) in
  let a11 = feed_byte(a10, 82) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 115) in
  let a14 = feed_byte(a13, 97) in
  let a15 = feed_byte(a14, 110) in
  let a16 = feed_byte(a15, 101) in
  let a17 = feed_byte(a16, 100) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3004, got == 0 ? 1 : 0);

fn vec_5(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 95) in
  let a5 = feed_byte(a4, 65) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 71) in
  let a9 = feed_byte(a8, 82) in
  let a10 = feed_byte(a9, 79) in
  let a11 = feed_byte(a10, 85) in
  let a12 = feed_byte(a11, 80) in
  let a13 = feed_byte(a12, 61) in
  let a14 = feed_byte(a13, 115) in
  let a15 = feed_byte(a14, 97) in
  let a16 = feed_byte(a15, 110) in
  let a17 = feed_byte(a16, 101) in
  let a18 = feed_byte(a17, 100) in
  let a19 = feed_byte(a18, 10) in
  let af = finish_eof(a19) in
  let got = r(af, 0) in
  w(af, 3005, got == 0 ? 1 : 0);

fn vec_6(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 34) in
  let a14 = feed_byte(a13, 45) in
  let a15 = feed_byte(a14, 97) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3006, got == 0 ? 1 : 0);

fn vec_7(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 82) in
  let a9 = feed_byte(a8, 84) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 54) in
  let a12 = feed_byte(a11, 53) in
  let a13 = feed_byte(a12, 54) in
  let a14 = feed_byte(a13, 54) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3007, got == 0 ? 1 : 0);

fn vec_8(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 67) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 78) in
  let a9 = feed_byte(a8, 70) in
  let a10 = feed_byte(a9, 73) in
  let a11 = feed_byte(a10, 71) in
  let a12 = feed_byte(a11, 95) in
  let a13 = feed_byte(a12, 68) in
  let a14 = feed_byte(a13, 73) in
  let a15 = feed_byte(a14, 82) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 47) in
  let a18 = feed_byte(a17, 101) in
  let a19 = feed_byte(a18, 116) in
  let a20 = feed_byte(a19, 99) in
  let a21 = feed_byte(a20, 47) in
  let a22 = feed_byte(a21, 115) in
  let a23 = feed_byte(a22, 97) in
  let a24 = feed_byte(a23, 110) in
  let a25 = feed_byte(a24, 101) in
  let a26 = feed_byte(a25, 46) in
  let a27 = feed_byte(a26, 100) in
  let a28 = feed_byte(a27, 10) in
  let af = finish_eof(a28) in
  let got = r(af, 0) in
  w(af, 3008, got == 0 ? 1 : 0);

fn vec_9(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 68) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 66) in
  let a9 = feed_byte(a8, 85) in
  let a10 = feed_byte(a9, 71) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 48) in
  let a13 = feed_byte(a12, 10) in
  let af = finish_eof(a13) in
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
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 110) in
  let a13 = feed_byte(a12, 47) in
  let a14 = feed_byte(a13, 115) in
  let a15 = feed_byte(a14, 97) in
  let a16 = feed_byte(a15, 110) in
  let a17 = feed_byte(a16, 101) in
  let a18 = feed_byte(a17, 100) in
  let a19 = feed_byte(a18, 47) in
  let a20 = feed_byte(a19, 115) in
  let a21 = feed_byte(a20, 97) in
  let a22 = feed_byte(a21, 110) in
  let a23 = feed_byte(a22, 101) in
  let a24 = feed_byte(a23, 100) in
  let a25 = feed_byte(a24, 46) in
  let a26 = feed_byte(a25, 112) in
  let a27 = feed_byte(a26, 105) in
  let a28 = feed_byte(a27, 100) in
  let a29 = feed_byte(a28, 10) in
  let af = finish_eof(a29) in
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
  let a18 = feed_byte(a17, 115) in
  let a19 = feed_byte(a18, 97) in
  let a20 = feed_byte(a19, 110) in
  let a21 = feed_byte(a20, 101) in
  let a22 = feed_byte(a21, 100) in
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
  let a1 = feed_byte(a0, 84) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 77) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 85) in
  let a7 = feed_byte(a6, 84) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 54) in
  let a10 = feed_byte(a9, 48) in
  let a11 = feed_byte(a10, 10) in
  let af = finish_eof(a11) in
  let got = r(af, 0) in
  w(af, 3012, got == 0 ? 1 : 0);

fn vec_13(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 88) in
  let a4 = feed_byte(a3, 95) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 76) in
  let a7 = feed_byte(a6, 73) in
  let a8 = feed_byte(a7, 69) in
  let a9 = feed_byte(a8, 78) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 49) in
  let a14 = feed_byte(a13, 54) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3013, got == 0 ? 1 : 0);

fn vec_14(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 85) in
  let a2 = feed_byte(a1, 77) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 83) in
  let a5 = feed_byte(a4, 75) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 50) in
  let a9 = feed_byte(a8, 50) in
  let a10 = feed_byte(a9, 10) in
  let af = finish_eof(a10) in
  let got = r(af, 0) in
  w(af, 3014, got == 0 ? 1 : 0);

fn vec_15(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 110) in
  let a6 = feed_byte(a5, 111) in
  let a7 = feed_byte(a6, 13) in
  let a8 = feed_byte(a7, 10) in
  let a9 = feed_byte(a8, 83) in
  let a10 = feed_byte(a9, 65) in
  let a11 = feed_byte(a10, 78) in
  let a12 = feed_byte(a11, 69) in
  let a13 = feed_byte(a12, 95) in
  let a14 = feed_byte(a13, 80) in
  let a15 = feed_byte(a14, 79) in
  let a16 = feed_byte(a15, 82) in
  let a17 = feed_byte(a16, 84) in
  let a18 = feed_byte(a17, 61) in
  let a19 = feed_byte(a18, 54) in
  let a20 = feed_byte(a19, 53) in
  let a21 = feed_byte(a20, 54) in
  let a22 = feed_byte(a21, 54) in
  let a23 = feed_byte(a22, 13) in
  let a24 = feed_byte(a23, 10) in
  let af = finish_eof(a24) in
  let got = r(af, 0) in
  w(af, 3015, got == 0 ? 1 : 0);

fn vec_16(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 32) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 83) in
  let a4 = feed_byte(a3, 65) in
  let a5 = feed_byte(a4, 78) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 68) in
  let a9 = feed_byte(a8, 69) in
  let a10 = feed_byte(a9, 66) in
  let a11 = feed_byte(a10, 85) in
  let a12 = feed_byte(a11, 71) in
  let a13 = feed_byte(a12, 61) in
  let a14 = feed_byte(a13, 49) in
  let a15 = feed_byte(a14, 32) in
  let a16 = feed_byte(a15, 32) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3016, got == 0 ? 1 : 0);

fn vec_17(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 34) in
  let a14 = feed_byte(a13, 45) in
  let a15 = feed_byte(a14, 97) in
  let a16 = feed_byte(a15, 32) in
  let a17 = feed_byte(a16, 115) in
  let a18 = feed_byte(a17, 97) in
  let a19 = feed_byte(a18, 110) in
  let a20 = feed_byte(a19, 101) in
  let a21 = feed_byte(a20, 100) in
  let a22 = feed_byte(a21, 32) in
  let a23 = feed_byte(a22, 45) in
  let a24 = feed_byte(a23, 100) in
  let a25 = feed_byte(a24, 49) in
  let a26 = feed_byte(a25, 50) in
  let a27 = feed_byte(a26, 56) in
  let a28 = feed_byte(a27, 34) in
  let a29 = feed_byte(a28, 10) in
  let af = finish_eof(a29) in
  let got = r(af, 0) in
  w(af, 3017, got == 0 ? 1 : 0);

fn vec_18(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 10) in
  let a9 = feed_byte(a8, 35) in
  let a10 = feed_byte(a9, 32) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 108) in
  let a16 = feed_byte(a15, 105) in
  let a17 = feed_byte(a16, 110) in
  let a18 = feed_byte(a17, 103) in
  let a19 = feed_byte(a18, 32) in
  let a20 = feed_byte(a19, 99) in
  let a21 = feed_byte(a20, 111) in
  let a22 = feed_byte(a21, 109) in
  let a23 = feed_byte(a22, 109) in
  let a24 = feed_byte(a23, 101) in
  let a25 = feed_byte(a24, 110) in
  let a26 = feed_byte(a25, 116) in
  let a27 = feed_byte(a26, 10) in
  let a28 = feed_byte(a27, 84) in
  let a29 = feed_byte(a28, 73) in
  let a30 = feed_byte(a29, 77) in
  let a31 = feed_byte(a30, 69) in
  let a32 = feed_byte(a31, 79) in
  let a33 = feed_byte(a32, 85) in
  let a34 = feed_byte(a33, 84) in
  let a35 = feed_byte(a34, 61) in
  let a36 = feed_byte(a35, 49) in
  let a37 = feed_byte(a36, 50) in
  let a38 = feed_byte(a37, 48) in
  let a39 = feed_byte(a38, 10) in
  let af = finish_eof(a39) in
  let got = r(af, 0) in
  w(af, 3018, got == 0 ? 1 : 0);

fn vec_19(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 10) in
  let a9 = feed_byte(a8, 82) in
  let a10 = feed_byte(a9, 85) in
  let a11 = feed_byte(a10, 78) in
  let a12 = feed_byte(a11, 95) in
  let a13 = feed_byte(a12, 65) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 95) in
  let a16 = feed_byte(a15, 85) in
  let a17 = feed_byte(a16, 83) in
  let a18 = feed_byte(a17, 69) in
  let a19 = feed_byte(a18, 82) in
  let a20 = feed_byte(a19, 61) in
  let a21 = feed_byte(a20, 115) in
  let a22 = feed_byte(a21, 97) in
  let a23 = feed_byte(a22, 110) in
  let a24 = feed_byte(a23, 101) in
  let a25 = feed_byte(a24, 100) in
  let a26 = feed_byte(a25, 10) in
  let a27 = feed_byte(a26, 82) in
  let a28 = feed_byte(a27, 85) in
  let a29 = feed_byte(a28, 78) in
  let a30 = feed_byte(a29, 95) in
  let a31 = feed_byte(a30, 65) in
  let a32 = feed_byte(a31, 83) in
  let a33 = feed_byte(a32, 95) in
  let a34 = feed_byte(a33, 71) in
  let a35 = feed_byte(a34, 82) in
  let a36 = feed_byte(a35, 79) in
  let a37 = feed_byte(a36, 85) in
  let a38 = feed_byte(a37, 80) in
  let a39 = feed_byte(a38, 61) in
  let a40 = feed_byte(a39, 115) in
  let a41 = feed_byte(a40, 97) in
  let a42 = feed_byte(a41, 110) in
  let a43 = feed_byte(a42, 101) in
  let a44 = feed_byte(a43, 100) in
  let a45 = feed_byte(a44, 10) in
  let a46 = feed_byte(a45, 68) in
  let a47 = feed_byte(a46, 65) in
  let a48 = feed_byte(a47, 69) in
  let a49 = feed_byte(a48, 77) in
  let a50 = feed_byte(a49, 79) in
  let a51 = feed_byte(a50, 78) in
  let a52 = feed_byte(a51, 95) in
  let a53 = feed_byte(a52, 79) in
  let a54 = feed_byte(a53, 80) in
  let a55 = feed_byte(a54, 84) in
  let a56 = feed_byte(a55, 83) in
  let a57 = feed_byte(a56, 61) in
  let a58 = feed_byte(a57, 34) in
  let a59 = feed_byte(a58, 45) in
  let a60 = feed_byte(a59, 97) in
  let a61 = feed_byte(a60, 34) in
  let a62 = feed_byte(a61, 10) in
  let a63 = feed_byte(a62, 83) in
  let a64 = feed_byte(a63, 65) in
  let a65 = feed_byte(a64, 78) in
  let a66 = feed_byte(a65, 69) in
  let a67 = feed_byte(a66, 95) in
  let a68 = feed_byte(a67, 80) in
  let a69 = feed_byte(a68, 79) in
  let a70 = feed_byte(a69, 82) in
  let a71 = feed_byte(a70, 84) in
  let a72 = feed_byte(a71, 61) in
  let a73 = feed_byte(a72, 54) in
  let a74 = feed_byte(a73, 53) in
  let a75 = feed_byte(a74, 54) in
  let a76 = feed_byte(a75, 54) in
  let a77 = feed_byte(a76, 10) in
  let a78 = feed_byte(a77, 83) in
  let a79 = feed_byte(a78, 65) in
  let a80 = feed_byte(a79, 78) in
  let a81 = feed_byte(a80, 69) in
  let a82 = feed_byte(a81, 95) in
  let a83 = feed_byte(a82, 67) in
  let a84 = feed_byte(a83, 79) in
  let a85 = feed_byte(a84, 78) in
  let a86 = feed_byte(a85, 70) in
  let a87 = feed_byte(a86, 73) in
  let a88 = feed_byte(a87, 71) in
  let a89 = feed_byte(a88, 95) in
  let a90 = feed_byte(a89, 68) in
  let a91 = feed_byte(a90, 73) in
  let a92 = feed_byte(a91, 82) in
  let a93 = feed_byte(a92, 61) in
  let a94 = feed_byte(a93, 47) in
  let a95 = feed_byte(a94, 101) in
  let a96 = feed_byte(a95, 116) in
  let a97 = feed_byte(a96, 99) in
  let a98 = feed_byte(a97, 47) in
  let a99 = feed_byte(a98, 115) in
  let a100 = feed_byte(a99, 97) in
  let a101 = feed_byte(a100, 110) in
  let a102 = feed_byte(a101, 101) in
  let a103 = feed_byte(a102, 46) in
  let a104 = feed_byte(a103, 100) in
  let a105 = feed_byte(a104, 10) in
  let a106 = feed_byte(a105, 83) in
  let a107 = feed_byte(a106, 65) in
  let a108 = feed_byte(a107, 78) in
  let a109 = feed_byte(a108, 69) in
  let a110 = feed_byte(a109, 95) in
  let a111 = feed_byte(a110, 68) in
  let a112 = feed_byte(a111, 69) in
  let a113 = feed_byte(a112, 66) in
  let a114 = feed_byte(a113, 85) in
  let a115 = feed_byte(a114, 71) in
  let a116 = feed_byte(a115, 61) in
  let a117 = feed_byte(a116, 48) in
  let a118 = feed_byte(a117, 10) in
  let a119 = feed_byte(a118, 80) in
  let a120 = feed_byte(a119, 73) in
  let a121 = feed_byte(a120, 68) in
  let a122 = feed_byte(a121, 70) in
  let a123 = feed_byte(a122, 73) in
  let a124 = feed_byte(a123, 76) in
  let a125 = feed_byte(a124, 69) in
  let a126 = feed_byte(a125, 61) in
  let a127 = feed_byte(a126, 47) in
  let a128 = feed_byte(a127, 114) in
  let a129 = feed_byte(a128, 117) in
  let a130 = feed_byte(a129, 110) in
  let a131 = feed_byte(a130, 47) in
  let a132 = feed_byte(a131, 115) in
  let a133 = feed_byte(a132, 97) in
  let a134 = feed_byte(a133, 110) in
  let a135 = feed_byte(a134, 101) in
  let a136 = feed_byte(a135, 100) in
  let a137 = feed_byte(a136, 47) in
  let a138 = feed_byte(a137, 115) in
  let a139 = feed_byte(a138, 97) in
  let a140 = feed_byte(a139, 110) in
  let a141 = feed_byte(a140, 101) in
  let a142 = feed_byte(a141, 100) in
  let a143 = feed_byte(a142, 46) in
  let a144 = feed_byte(a143, 112) in
  let a145 = feed_byte(a144, 105) in
  let a146 = feed_byte(a145, 100) in
  let a147 = feed_byte(a146, 10) in
  let a148 = feed_byte(a147, 76) in
  let a149 = feed_byte(a148, 79) in
  let a150 = feed_byte(a149, 71) in
  let a151 = feed_byte(a150, 70) in
  let a152 = feed_byte(a151, 73) in
  let a153 = feed_byte(a152, 76) in
  let a154 = feed_byte(a153, 69) in
  let a155 = feed_byte(a154, 61) in
  let a156 = feed_byte(a155, 47) in
  let a157 = feed_byte(a156, 118) in
  let a158 = feed_byte(a157, 97) in
  let a159 = feed_byte(a158, 114) in
  let a160 = feed_byte(a159, 47) in
  let a161 = feed_byte(a160, 108) in
  let a162 = feed_byte(a161, 111) in
  let a163 = feed_byte(a162, 103) in
  let a164 = feed_byte(a163, 47) in
  let a165 = feed_byte(a164, 115) in
  let a166 = feed_byte(a165, 97) in
  let a167 = feed_byte(a166, 110) in
  let a168 = feed_byte(a167, 101) in
  let a169 = feed_byte(a168, 100) in
  let a170 = feed_byte(a169, 46) in
  let a171 = feed_byte(a170, 108) in
  let a172 = feed_byte(a171, 111) in
  let a173 = feed_byte(a172, 103) in
  let a174 = feed_byte(a173, 10) in
  let a175 = feed_byte(a174, 84) in
  let a176 = feed_byte(a175, 73) in
  let a177 = feed_byte(a176, 77) in
  let a178 = feed_byte(a177, 69) in
  let a179 = feed_byte(a178, 79) in
  let a180 = feed_byte(a179, 85) in
  let a181 = feed_byte(a180, 84) in
  let a182 = feed_byte(a181, 61) in
  let a183 = feed_byte(a182, 54) in
  let a184 = feed_byte(a183, 48) in
  let a185 = feed_byte(a184, 10) in
  let a186 = feed_byte(a185, 77) in
  let a187 = feed_byte(a186, 65) in
  let a188 = feed_byte(a187, 88) in
  let a189 = feed_byte(a188, 95) in
  let a190 = feed_byte(a189, 67) in
  let a191 = feed_byte(a190, 76) in
  let a192 = feed_byte(a191, 73) in
  let a193 = feed_byte(a192, 69) in
  let a194 = feed_byte(a193, 78) in
  let a195 = feed_byte(a194, 84) in
  let a196 = feed_byte(a195, 83) in
  let a197 = feed_byte(a196, 61) in
  let a198 = feed_byte(a197, 49) in
  let a199 = feed_byte(a198, 54) in
  let a200 = feed_byte(a199, 10) in
  let a201 = feed_byte(a200, 85) in
  let a202 = feed_byte(a201, 77) in
  let a203 = feed_byte(a202, 65) in
  let a204 = feed_byte(a203, 83) in
  let a205 = feed_byte(a204, 75) in
  let a206 = feed_byte(a205, 61) in
  let a207 = feed_byte(a206, 48) in
  let a208 = feed_byte(a207, 50) in
  let a209 = feed_byte(a208, 50) in
  let a210 = feed_byte(a209, 10) in
  let af = finish_eof(a210) in
  let got = r(af, 0) in
  w(af, 3019, got == 0 ? 1 : 0);

fn vec_20(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 70) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 79) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 49) in
  let a6 = feed_byte(a5, 10) in
  let af = finish_eof(a6) in
  let got = r(af, 0) in
  w(af, 3020, got != 0 ? 1 : 0);

fn vec_21(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 114) in
  let a2 = feed_byte(a1, 117) in
  let a3 = feed_byte(a2, 110) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 10) in
  let af = finish_eof(a8) in
  let got = r(af, 0) in
  w(af, 3021, got != 0 ? 1 : 0);

fn vec_22(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 10) in
  let a9 = feed_byte(a8, 82) in
  let a10 = feed_byte(a9, 85) in
  let a11 = feed_byte(a10, 78) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 110) in
  let a14 = feed_byte(a13, 111) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3022, got != 0 ? 1 : 0);

fn vec_23(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 82) in
  let a9 = feed_byte(a8, 84) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 54) in
  let a12 = feed_byte(a11, 53) in
  let a13 = feed_byte(a12, 54) in
  let a14 = feed_byte(a13, 54) in
  let a15 = feed_byte(a14, 13) in
  let a16 = feed_byte(a15, 10) in
  let a17 = feed_byte(a16, 83) in
  let a18 = feed_byte(a17, 65) in
  let a19 = feed_byte(a18, 78) in
  let a20 = feed_byte(a19, 69) in
  let a21 = feed_byte(a20, 95) in
  let a22 = feed_byte(a21, 80) in
  let a23 = feed_byte(a22, 79) in
  let a24 = feed_byte(a23, 82) in
  let a25 = feed_byte(a24, 84) in
  let a26 = feed_byte(a25, 61) in
  let a27 = feed_byte(a26, 54) in
  let a28 = feed_byte(a27, 53) in
  let a29 = feed_byte(a28, 54) in
  let a30 = feed_byte(a29, 55) in
  let a31 = feed_byte(a30, 13) in
  let a32 = feed_byte(a31, 10) in
  let af = finish_eof(a32) in
  let got = r(af, 0) in
  w(af, 3023, got != 0 ? 1 : 0);

fn vec_24(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 45) in
  let a14 = feed_byte(a13, 97) in
  let a15 = feed_byte(a14, 10) in
  let a16 = feed_byte(a15, 68) in
  let a17 = feed_byte(a16, 65) in
  let a18 = feed_byte(a17, 69) in
  let a19 = feed_byte(a18, 77) in
  let a20 = feed_byte(a19, 79) in
  let a21 = feed_byte(a20, 78) in
  let a22 = feed_byte(a21, 95) in
  let a23 = feed_byte(a22, 79) in
  let a24 = feed_byte(a23, 80) in
  let a25 = feed_byte(a24, 84) in
  let a26 = feed_byte(a25, 83) in
  let a27 = feed_byte(a26, 61) in
  let a28 = feed_byte(a27, 34) in
  let a29 = feed_byte(a28, 45) in
  let a30 = feed_byte(a29, 100) in
  let a31 = feed_byte(a30, 34) in
  let a32 = feed_byte(a31, 10) in
  let af = finish_eof(a32) in
  let got = r(af, 0) in
  w(af, 3024, got != 0 ? 1 : 0);

fn vec_25(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 10) in
  let af = finish_eof(a4) in
  let got = r(af, 0) in
  w(af, 3025, got != 0 ? 1 : 0);

fn vec_26(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 10) in
  let af = finish_eof(a5) in
  let got = r(af, 0) in
  w(af, 3026, got != 0 ? 1 : 0);

fn vec_27(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 32) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 121) in
  let a7 = feed_byte(a6, 101) in
  let a8 = feed_byte(a7, 115) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3027, got != 0 ? 1 : 0);

fn vec_28(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 34) in
  let a14 = feed_byte(a13, 45) in
  let a15 = feed_byte(a14, 97) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3028, got != 0 ? 1 : 0);

fn vec_29(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 34) in
  let a14 = feed_byte(a13, 45) in
  let a15 = feed_byte(a14, 97) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 101) in
  let a18 = feed_byte(a17, 120) in
  let a19 = feed_byte(a18, 116) in
  let a20 = feed_byte(a19, 114) in
  let a21 = feed_byte(a20, 97) in
  let a22 = feed_byte(a21, 10) in
  let af = finish_eof(a22) in
  let got = r(af, 0) in
  w(af, 3029, got != 0 ? 1 : 0);

fn vec_30(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 45) in
  let a14 = feed_byte(a13, 97) in
  let a15 = feed_byte(a14, 32) in
  let a16 = feed_byte(a15, 45) in
  let a17 = feed_byte(a16, 100) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3030, got != 0 ? 1 : 0);

fn vec_31(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 13) in
  let a9 = feed_byte(a8, 84) in
  let a10 = feed_byte(a9, 73) in
  let a11 = feed_byte(a10, 77) in
  let a12 = feed_byte(a11, 69) in
  let a13 = feed_byte(a12, 79) in
  let a14 = feed_byte(a13, 85) in
  let a15 = feed_byte(a14, 84) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 54) in
  let a18 = feed_byte(a17, 48) in
  let a19 = feed_byte(a18, 10) in
  let af = finish_eof(a19) in
  let got = r(af, 0) in
  w(af, 3031, got != 0 ? 1 : 0);

fn vec_32(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 84) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 77) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 85) in
  let a7 = feed_byte(a6, 84) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 54) in
  let a10 = feed_byte(a9, 13) in
  let a11 = feed_byte(a10, 48) in
  let a12 = feed_byte(a11, 10) in
  let af = finish_eof(a12) in
  let got = r(af, 0) in
  w(af, 3032, got != 0 ? 1 : 0);

fn vec_33(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 0) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3033, got != 0 ? 1 : 0);

fn vec_34(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 7) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3034, got != 0 ? 1 : 0);

fn vec_35(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 82) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 61) in
  let a5 = feed_byte(a4, 121) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 115) in
  let a8 = feed_byte(a7, 127) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3035, got != 0 ? 1 : 0);

fn vec_36(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 49) in
  let a2 = feed_byte(a1, 82) in
  let a3 = feed_byte(a2, 85) in
  let a4 = feed_byte(a3, 78) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 49) in
  let a7 = feed_byte(a6, 10) in
  let af = finish_eof(a7) in
  let got = r(af, 0) in
  w(af, 3036, got != 0 ? 1 : 0);

fn vec_37(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 61) in
  let a2 = feed_byte(a1, 121) in
  let a3 = feed_byte(a2, 101) in
  let a4 = feed_byte(a3, 115) in
  let a5 = feed_byte(a4, 10) in
  let af = finish_eof(a5) in
  let got = r(af, 0) in
  w(af, 3037, got != 0 ? 1 : 0);

fn vec_38(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 34) in
  let a15 = feed_byte(a14, 98) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3038, got != 0 ? 1 : 0);

fn vec_39(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 92) in
  let a15 = feed_byte(a14, 98) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3039, got != 0 ? 1 : 0);

fn vec_40(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 35) in
  let a15 = feed_byte(a14, 98) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3040, got != 0 ? 1 : 0);

fn vec_41(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 77) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 80) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 61) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 39) in
  let a15 = feed_byte(a14, 98) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3041, got != 0 ? 1 : 0);

fn vec_42(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 85) in
  let a2 = feed_byte(a1, 77) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 83) in
  let a5 = feed_byte(a4, 75) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 50) in
  let a9 = feed_byte(a8, 50) in
  let a10 = feed_byte(a9, 10) in
  let a11 = feed_byte(a10, 85) in
  let a12 = feed_byte(a11, 77) in
  let a13 = feed_byte(a12, 65) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 75) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 48) in
  let a18 = feed_byte(a17, 55) in
  let a19 = feed_byte(a18, 55) in
  let a20 = feed_byte(a19, 10) in
  let af = finish_eof(a20) in
  let got = r(af, 0) in
  w(af, 3042, got != 0 ? 1 : 0);

fn vec_43(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 70) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 61) in
  let a10 = feed_byte(a9, 98) in
  let a11 = feed_byte(a10, 97) in
  let a12 = feed_byte(a11, 114) in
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
  let u6 = w(u5, 16006, 1146306894) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);
