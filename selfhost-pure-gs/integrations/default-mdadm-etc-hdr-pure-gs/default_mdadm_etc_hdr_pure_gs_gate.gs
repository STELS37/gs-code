// default-mdadm-etc-hdr-pure-gs: Debian/Ubuntu /etc/default/mdadm KEY=VALUE validator
// Pure-GS static zero-libc ELF64 gate (--det-compile --geo 16384,0,0 --region-result).
// Allowlisted keys (uppercase+digits+underscore):
//   AUTOCHECK, START_DAEMON, DAEMON_OPTIONS, VERBOSE, MAIL_TO, MAIL_FROM,
//   USE_SYSLOG, SCAN, DEVICE, ARRAY, PIDFILE, AUTOSCAN.
// Supports: KEY=VALUE, KEY="VALUE", # full-line comments, blank lines, LF/CRLF.
// Duplicate key rejection via staged pending key bit (slot 6) flushed into seen_mask (slot 5) on EOL.
// Rejects: unknown keys, duplicate keys, missing '=', empty unquoted values, space before '=',
//          unclosed quotes, trailing garbage after closing quote, spaces in unquoted values,
//          bare CR, control bytes, DEL.
// Magic: 1145914445 ("DMDM")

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
  (n == 9 && hv == 174977) ? 1 :
  (n == 12 && hv == 690937) ? 2 :
  (n == 14 && hv == 437414) ? 3 :
  (n == 7 && hv == 266340) ? 4 :
  (n == 7 && hv == 242575) ? 5 :
  (n == 9 && hv == 702214) ? 6 :
  (n == 10 && hv == 541034) ? 7 :
  (n == 4 && hv == 539127) ? 8 :
  (n == 6 && hv == 133503) ? 9 :
  (n == 5 && hv == 552447) ? 10 :
  (n == 7 && hv == 960417) ? 11 :
  (n == 8 && hv == 477380) ? 12 :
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
  let a16 = feed_byte(a15, 109) in
  let a17 = feed_byte(a16, 100) in
  let a18 = feed_byte(a17, 97) in
  let a19 = feed_byte(a18, 100) in
  let a20 = feed_byte(a19, 109) in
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
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 117) in
  let a14 = feed_byte(a13, 101) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3003, got == 0 ? 1 : 0);

fn vec_4(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 84) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 82) in
  let a5 = feed_byte(a4, 84) in
  let a6 = feed_byte(a5, 95) in
  let a7 = feed_byte(a6, 68) in
  let a8 = feed_byte(a7, 65) in
  let a9 = feed_byte(a8, 69) in
  let a10 = feed_byte(a9, 77) in
  let a11 = feed_byte(a10, 79) in
  let a12 = feed_byte(a11, 78) in
  let a13 = feed_byte(a12, 61) in
  let a14 = feed_byte(a13, 116) in
  let a15 = feed_byte(a14, 114) in
  let a16 = feed_byte(a15, 117) in
  let a17 = feed_byte(a16, 101) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3004, got == 0 ? 1 : 0);

fn vec_5(s:ints) -> ints =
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
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 45) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 115) in
  let a20 = feed_byte(a19, 121) in
  let a21 = feed_byte(a20, 115) in
  let a22 = feed_byte(a21, 108) in
  let a23 = feed_byte(a22, 111) in
  let a24 = feed_byte(a23, 103) in
  let a25 = feed_byte(a24, 34) in
  let a26 = feed_byte(a25, 10) in
  let af = finish_eof(a26) in
  let got = r(af, 0) in
  w(af, 3005, got == 0 ? 1 : 0);

fn vec_6(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 102) in
  let a10 = feed_byte(a9, 97) in
  let a11 = feed_byte(a10, 108) in
  let a12 = feed_byte(a11, 115) in
  let a13 = feed_byte(a12, 101) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3006, got == 0 ? 1 : 0);

fn vec_7(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 73) in
  let a4 = feed_byte(a3, 76) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 84) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 114) in
  let a10 = feed_byte(a9, 111) in
  let a11 = feed_byte(a10, 111) in
  let a12 = feed_byte(a11, 116) in
  let a13 = feed_byte(a12, 10) in
  let af = finish_eof(a13) in
  let got = r(af, 0) in
  w(af, 3007, got == 0 ? 1 : 0);

fn vec_8(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 73) in
  let a4 = feed_byte(a3, 76) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 70) in
  let a7 = feed_byte(a6, 82) in
  let a8 = feed_byte(a7, 79) in
  let a9 = feed_byte(a8, 77) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 109) in
  let a12 = feed_byte(a11, 100) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 100) in
  let a15 = feed_byte(a14, 109) in
  let a16 = feed_byte(a15, 64) in
  let a17 = feed_byte(a16, 108) in
  let a18 = feed_byte(a17, 111) in
  let a19 = feed_byte(a18, 99) in
  let a20 = feed_byte(a19, 97) in
  let a21 = feed_byte(a20, 108) in
  let a22 = feed_byte(a21, 104) in
  let a23 = feed_byte(a22, 111) in
  let a24 = feed_byte(a23, 115) in
  let a25 = feed_byte(a24, 116) in
  let a26 = feed_byte(a25, 10) in
  let af = finish_eof(a26) in
  let got = r(af, 0) in
  w(af, 3008, got == 0 ? 1 : 0);

fn vec_9(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 85) in
  let a2 = feed_byte(a1, 83) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 95) in
  let a5 = feed_byte(a4, 83) in
  let a6 = feed_byte(a5, 89) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 76) in
  let a9 = feed_byte(a8, 79) in
  let a10 = feed_byte(a9, 71) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 116) in
  let a13 = feed_byte(a12, 114) in
  let a14 = feed_byte(a13, 117) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3009, got == 0 ? 1 : 0);

fn vec_10(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 67) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 78) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 116) in
  let a7 = feed_byte(a6, 114) in
  let a8 = feed_byte(a7, 117) in
  let a9 = feed_byte(a8, 101) in
  let a10 = feed_byte(a9, 10) in
  let af = finish_eof(a10) in
  let got = r(af, 0) in
  w(af, 3010, got == 0 ? 1 : 0);

fn vec_11(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 86) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 61) in
  let a8 = feed_byte(a7, 112) in
  let a9 = feed_byte(a8, 97) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 105) in
  let a13 = feed_byte(a12, 116) in
  let a14 = feed_byte(a13, 105) in
  let a15 = feed_byte(a14, 111) in
  let a16 = feed_byte(a15, 110) in
  let a17 = feed_byte(a16, 115) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3011, got == 0 ? 1 : 0);

fn vec_12(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 82) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 65) in
  let a5 = feed_byte(a4, 89) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 47) in
  let a8 = feed_byte(a7, 100) in
  let a9 = feed_byte(a8, 101) in
  let a10 = feed_byte(a9, 118) in
  let a11 = feed_byte(a10, 47) in
  let a12 = feed_byte(a11, 109) in
  let a13 = feed_byte(a12, 100) in
  let a14 = feed_byte(a13, 48) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3012, got == 0 ? 1 : 0);

fn vec_13(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 109) in
  let a15 = feed_byte(a14, 100) in
  let a16 = feed_byte(a15, 97) in
  let a17 = feed_byte(a16, 100) in
  let a18 = feed_byte(a17, 109) in
  let a19 = feed_byte(a18, 47) in
  let a20 = feed_byte(a19, 109) in
  let a21 = feed_byte(a20, 111) in
  let a22 = feed_byte(a21, 110) in
  let a23 = feed_byte(a22, 105) in
  let a24 = feed_byte(a23, 116) in
  let a25 = feed_byte(a24, 111) in
  let a26 = feed_byte(a25, 114) in
  let a27 = feed_byte(a26, 46) in
  let a28 = feed_byte(a27, 112) in
  let a29 = feed_byte(a28, 105) in
  let a30 = feed_byte(a29, 100) in
  let a31 = feed_byte(a30, 10) in
  let af = finish_eof(a31) in
  let got = r(af, 0) in
  w(af, 3013, got == 0 ? 1 : 0);

fn vec_14(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 83) in
  let a6 = feed_byte(a5, 67) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 78) in
  let a9 = feed_byte(a8, 61) in
  let a10 = feed_byte(a9, 116) in
  let a11 = feed_byte(a10, 114) in
  let a12 = feed_byte(a11, 117) in
  let a13 = feed_byte(a12, 101) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3014, got == 0 ? 1 : 0);

fn vec_15(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 117) in
  let a14 = feed_byte(a13, 101) in
  let a15 = feed_byte(a14, 13) in
  let a16 = feed_byte(a15, 10) in
  let a17 = feed_byte(a16, 83) in
  let a18 = feed_byte(a17, 84) in
  let a19 = feed_byte(a18, 65) in
  let a20 = feed_byte(a19, 82) in
  let a21 = feed_byte(a20, 84) in
  let a22 = feed_byte(a21, 95) in
  let a23 = feed_byte(a22, 68) in
  let a24 = feed_byte(a23, 65) in
  let a25 = feed_byte(a24, 69) in
  let a26 = feed_byte(a25, 77) in
  let a27 = feed_byte(a26, 79) in
  let a28 = feed_byte(a27, 78) in
  let a29 = feed_byte(a28, 61) in
  let a30 = feed_byte(a29, 116) in
  let a31 = feed_byte(a30, 114) in
  let a32 = feed_byte(a31, 117) in
  let a33 = feed_byte(a32, 101) in
  let a34 = feed_byte(a33, 13) in
  let a35 = feed_byte(a34, 10) in
  let af = finish_eof(a35) in
  let got = r(af, 0) in
  w(af, 3015, got == 0 ? 1 : 0);

fn vec_16(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 32) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 86) in
  let a4 = feed_byte(a3, 69) in
  let a5 = feed_byte(a4, 82) in
  let a6 = feed_byte(a5, 66) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 83) in
  let a9 = feed_byte(a8, 69) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 117) in
  let a14 = feed_byte(a13, 101) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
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
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 45) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 100) in
  let a20 = feed_byte(a19, 101) in
  let a21 = feed_byte(a20, 108) in
  let a22 = feed_byte(a21, 97) in
  let a23 = feed_byte(a22, 121) in
  let a24 = feed_byte(a23, 32) in
  let a25 = feed_byte(a24, 51) in
  let a26 = feed_byte(a25, 48) in
  let a27 = feed_byte(a26, 48) in
  let a28 = feed_byte(a27, 32) in
  let a29 = feed_byte(a28, 45) in
  let a30 = feed_byte(a29, 45) in
  let a31 = feed_byte(a30, 115) in
  let a32 = feed_byte(a31, 121) in
  let a33 = feed_byte(a32, 115) in
  let a34 = feed_byte(a33, 108) in
  let a35 = feed_byte(a34, 111) in
  let a36 = feed_byte(a35, 103) in
  let a37 = feed_byte(a36, 34) in
  let a38 = feed_byte(a37, 10) in
  let af = finish_eof(a38) in
  let got = r(af, 0) in
  w(af, 3017, got == 0 ? 1 : 0);

fn vec_18(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 85) in
  let a2 = feed_byte(a1, 83) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 95) in
  let a5 = feed_byte(a4, 83) in
  let a6 = feed_byte(a5, 89) in
  let a7 = feed_byte(a6, 83) in
  let a8 = feed_byte(a7, 76) in
  let a9 = feed_byte(a8, 79) in
  let a10 = feed_byte(a9, 71) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 102) in
  let a13 = feed_byte(a12, 97) in
  let a14 = feed_byte(a13, 108) in
  let a15 = feed_byte(a14, 115) in
  let a16 = feed_byte(a15, 101) in
  let a17 = feed_byte(a16, 10) in
  let a18 = feed_byte(a17, 65) in
  let a19 = feed_byte(a18, 85) in
  let a20 = feed_byte(a19, 84) in
  let a21 = feed_byte(a20, 79) in
  let a22 = feed_byte(a21, 83) in
  let a23 = feed_byte(a22, 67) in
  let a24 = feed_byte(a23, 65) in
  let a25 = feed_byte(a24, 78) in
  let a26 = feed_byte(a25, 61) in
  let a27 = feed_byte(a26, 102) in
  let a28 = feed_byte(a27, 97) in
  let a29 = feed_byte(a28, 108) in
  let a30 = feed_byte(a29, 115) in
  let a31 = feed_byte(a30, 101) in
  let af = finish_eof(a31) in
  let got = r(af, 0) in
  w(af, 3018, got == 0 ? 1 : 0);

fn vec_19(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 117) in
  let a14 = feed_byte(a13, 101) in
  let a15 = feed_byte(a14, 10) in
  let a16 = feed_byte(a15, 83) in
  let a17 = feed_byte(a16, 84) in
  let a18 = feed_byte(a17, 65) in
  let a19 = feed_byte(a18, 82) in
  let a20 = feed_byte(a19, 84) in
  let a21 = feed_byte(a20, 95) in
  let a22 = feed_byte(a21, 68) in
  let a23 = feed_byte(a22, 65) in
  let a24 = feed_byte(a23, 69) in
  let a25 = feed_byte(a24, 77) in
  let a26 = feed_byte(a25, 79) in
  let a27 = feed_byte(a26, 78) in
  let a28 = feed_byte(a27, 61) in
  let a29 = feed_byte(a28, 116) in
  let a30 = feed_byte(a29, 114) in
  let a31 = feed_byte(a30, 117) in
  let a32 = feed_byte(a31, 101) in
  let a33 = feed_byte(a32, 10) in
  let a34 = feed_byte(a33, 77) in
  let a35 = feed_byte(a34, 65) in
  let a36 = feed_byte(a35, 73) in
  let a37 = feed_byte(a36, 76) in
  let a38 = feed_byte(a37, 95) in
  let a39 = feed_byte(a38, 84) in
  let a40 = feed_byte(a39, 79) in
  let a41 = feed_byte(a40, 61) in
  let a42 = feed_byte(a41, 97) in
  let a43 = feed_byte(a42, 100) in
  let a44 = feed_byte(a43, 109) in
  let a45 = feed_byte(a44, 105) in
  let a46 = feed_byte(a45, 110) in
  let a47 = feed_byte(a46, 64) in
  let a48 = feed_byte(a47, 101) in
  let a49 = feed_byte(a48, 120) in
  let a50 = feed_byte(a49, 97) in
  let a51 = feed_byte(a50, 109) in
  let a52 = feed_byte(a51, 112) in
  let a53 = feed_byte(a52, 108) in
  let a54 = feed_byte(a53, 101) in
  let a55 = feed_byte(a54, 46) in
  let a56 = feed_byte(a55, 99) in
  let a57 = feed_byte(a56, 111) in
  let a58 = feed_byte(a57, 109) in
  let a59 = feed_byte(a58, 10) in
  let af = finish_eof(a59) in
  let got = r(af, 0) in
  w(af, 3019, got == 0 ? 1 : 0);

fn vec_20(s:ints) -> ints =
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
  w(af, 3020, got != 0 ? 1 : 0);

fn vec_21(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 97) in
  let a2 = feed_byte(a1, 117) in
  let a3 = feed_byte(a2, 116) in
  let a4 = feed_byte(a3, 111) in
  let a5 = feed_byte(a4, 99) in
  let a6 = feed_byte(a5, 104) in
  let a7 = feed_byte(a6, 101) in
  let a8 = feed_byte(a7, 99) in
  let a9 = feed_byte(a8, 107) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 117) in
  let a14 = feed_byte(a13, 101) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3021, got != 0 ? 1 : 0);

fn vec_22(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 116) in
  let a12 = feed_byte(a11, 114) in
  let a13 = feed_byte(a12, 117) in
  let a14 = feed_byte(a13, 101) in
  let a15 = feed_byte(a14, 10) in
  let a16 = feed_byte(a15, 65) in
  let a17 = feed_byte(a16, 85) in
  let a18 = feed_byte(a17, 84) in
  let a19 = feed_byte(a18, 79) in
  let a20 = feed_byte(a19, 67) in
  let a21 = feed_byte(a20, 72) in
  let a22 = feed_byte(a21, 69) in
  let a23 = feed_byte(a22, 67) in
  let a24 = feed_byte(a23, 75) in
  let a25 = feed_byte(a24, 61) in
  let a26 = feed_byte(a25, 102) in
  let a27 = feed_byte(a26, 97) in
  let a28 = feed_byte(a27, 108) in
  let a29 = feed_byte(a28, 115) in
  let a30 = feed_byte(a29, 101) in
  let a31 = feed_byte(a30, 10) in
  let af = finish_eof(a31) in
  let got = r(af, 0) in
  w(af, 3022, got != 0 ? 1 : 0);

fn vec_23(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 13) in
  let a14 = feed_byte(a13, 10) in
  let a15 = feed_byte(a14, 86) in
  let a16 = feed_byte(a15, 69) in
  let a17 = feed_byte(a16, 82) in
  let a18 = feed_byte(a17, 66) in
  let a19 = feed_byte(a18, 79) in
  let a20 = feed_byte(a19, 83) in
  let a21 = feed_byte(a20, 69) in
  let a22 = feed_byte(a21, 61) in
  let a23 = feed_byte(a22, 102) in
  let a24 = feed_byte(a23, 97) in
  let a25 = feed_byte(a24, 108) in
  let a26 = feed_byte(a25, 115) in
  let a27 = feed_byte(a26, 101) in
  let a28 = feed_byte(a27, 13) in
  let a29 = feed_byte(a28, 10) in
  let af = finish_eof(a29) in
  let got = r(af, 0) in
  w(af, 3023, got != 0 ? 1 : 0);

fn vec_24(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 10) in
  let af = finish_eof(a10) in
  let got = r(af, 0) in
  w(af, 3024, got != 0 ? 1 : 0);

fn vec_25(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 10) in
  let af = finish_eof(a11) in
  let got = r(af, 0) in
  w(af, 3025, got != 0 ? 1 : 0);

fn vec_26(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 72) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 67) in
  let a9 = feed_byte(a8, 75) in
  let a10 = feed_byte(a9, 32) in
  let a11 = feed_byte(a10, 61) in
  let a12 = feed_byte(a11, 116) in
  let a13 = feed_byte(a12, 114) in
  let a14 = feed_byte(a13, 117) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 10) in
  let af = finish_eof(a16) in
  let got = r(af, 0) in
  w(af, 3026, got != 0 ? 1 : 0);

fn vec_27(s:ints) -> ints =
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
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 45) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 115) in
  let a20 = feed_byte(a19, 121) in
  let a21 = feed_byte(a20, 115) in
  let a22 = feed_byte(a21, 108) in
  let a23 = feed_byte(a22, 111) in
  let a24 = feed_byte(a23, 103) in
  let a25 = feed_byte(a24, 10) in
  let af = finish_eof(a25) in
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
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 45) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 115) in
  let a20 = feed_byte(a19, 121) in
  let a21 = feed_byte(a20, 115) in
  let a22 = feed_byte(a21, 108) in
  let a23 = feed_byte(a22, 111) in
  let a24 = feed_byte(a23, 103) in
  let a25 = feed_byte(a24, 34) in
  let a26 = feed_byte(a25, 101) in
  let a27 = feed_byte(a26, 120) in
  let a28 = feed_byte(a27, 116) in
  let a29 = feed_byte(a28, 114) in
  let a30 = feed_byte(a29, 97) in
  let a31 = feed_byte(a30, 10) in
  let af = finish_eof(a31) in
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
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 45) in
  let a17 = feed_byte(a16, 45) in
  let a18 = feed_byte(a17, 100) in
  let a19 = feed_byte(a18, 101) in
  let a20 = feed_byte(a19, 108) in
  let a21 = feed_byte(a20, 97) in
  let a22 = feed_byte(a21, 121) in
  let a23 = feed_byte(a22, 32) in
  let a24 = feed_byte(a23, 51) in
  let a25 = feed_byte(a24, 48) in
  let a26 = feed_byte(a25, 48) in
  let a27 = feed_byte(a26, 10) in
  let af = finish_eof(a27) in
  let got = r(af, 0) in
  w(af, 3029, got != 0 ? 1 : 0);

fn vec_30(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 13) in
  let af = finish_eof(a13) in
  let got = r(af, 0) in
  w(af, 3030, got != 0 ? 1 : 0);

fn vec_31(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 13) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 67) in
  let a16 = feed_byte(a15, 65) in
  let a17 = feed_byte(a16, 78) in
  let a18 = feed_byte(a17, 61) in
  let a19 = feed_byte(a18, 116) in
  let a20 = feed_byte(a19, 114) in
  let a21 = feed_byte(a20, 117) in
  let a22 = feed_byte(a21, 101) in
  let a23 = feed_byte(a22, 10) in
  let af = finish_eof(a23) in
  let got = r(af, 0) in
  w(af, 3031, got != 0 ? 1 : 0);

fn vec_32(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 0) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3032, got != 0 ? 1 : 0);

fn vec_33(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 7) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3033, got != 0 ? 1 : 0);

fn vec_34(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 27) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3034, got != 0 ? 1 : 0);

fn vec_35(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 116) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 117) in
  let a12 = feed_byte(a11, 101) in
  let a13 = feed_byte(a12, 127) in
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3035, got != 0 ? 1 : 0);

fn vec_36(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 61) in
  let a2 = feed_byte(a1, 118) in
  let a3 = feed_byte(a2, 97) in
  let a4 = feed_byte(a3, 108) in
  let a5 = feed_byte(a4, 117) in
  let a6 = feed_byte(a5, 101) in
  let a7 = feed_byte(a6, 10) in
  let af = finish_eof(a7) in
  let got = r(af, 0) in
  w(af, 3036, got != 0 ? 1 : 0);

fn vec_37(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 49) in
  let a2 = feed_byte(a1, 66) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 68) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 49) in
  let a7 = feed_byte(a6, 10) in
  let af = finish_eof(a7) in
  let got = r(af, 0) in
  w(af, 3037, got != 0 ? 1 : 0);

fn vec_38(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 109) in
  let a15 = feed_byte(a14, 100) in
  let a16 = feed_byte(a15, 97) in
  let a17 = feed_byte(a16, 100) in
  let a18 = feed_byte(a17, 109) in
  let a19 = feed_byte(a18, 46) in
  let a20 = feed_byte(a19, 112) in
  let a21 = feed_byte(a20, 105) in
  let a22 = feed_byte(a21, 100) in
  let a23 = feed_byte(a22, 35) in
  let a24 = feed_byte(a23, 98) in
  let a25 = feed_byte(a24, 97) in
  let a26 = feed_byte(a25, 100) in
  let a27 = feed_byte(a26, 10) in
  let af = finish_eof(a27) in
  let got = r(af, 0) in
  w(af, 3038, got != 0 ? 1 : 0);

fn vec_39(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 65) in
  let a3 = feed_byte(a2, 73) in
  let a4 = feed_byte(a3, 76) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 84) in
  let a7 = feed_byte(a6, 79) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 39) in
  let a10 = feed_byte(a9, 114) in
  let a11 = feed_byte(a10, 111) in
  let a12 = feed_byte(a11, 111) in
  let a13 = feed_byte(a12, 116) in
  let a14 = feed_byte(a13, 39) in
  let a15 = feed_byte(a14, 10) in
  let af = finish_eof(a15) in
  let got = r(af, 0) in
  w(af, 3039, got != 0 ? 1 : 0);

fn vec_40(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 86) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 67) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 61) in
  let a8 = feed_byte(a7, 92) in
  let a9 = feed_byte(a8, 100) in
  let a10 = feed_byte(a9, 101) in
  let a11 = feed_byte(a10, 118) in
  let a12 = feed_byte(a11, 10) in
  let af = finish_eof(a12) in
  let got = r(af, 0) in
  w(af, 3040, got != 0 ? 1 : 0);

fn vec_41(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 83) in
  let a2 = feed_byte(a1, 67) in
  let a3 = feed_byte(a2, 65) in
  let a4 = feed_byte(a3, 78) in
  let a5 = feed_byte(a4, 61) in
  let a6 = feed_byte(a5, 116) in
  let a7 = feed_byte(a6, 114) in
  let a8 = feed_byte(a7, 117) in
  let a9 = feed_byte(a8, 101) in
  let a10 = feed_byte(a9, 10) in
  let a11 = feed_byte(a10, 83) in
  let a12 = feed_byte(a11, 67) in
  let a13 = feed_byte(a12, 65) in
  let a14 = feed_byte(a13, 78) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 102) in
  let a17 = feed_byte(a16, 97) in
  let a18 = feed_byte(a17, 108) in
  let a19 = feed_byte(a18, 115) in
  let a20 = feed_byte(a19, 101) in
  let a21 = feed_byte(a20, 10) in
  let af = finish_eof(a21) in
  let got = r(af, 0) in
  w(af, 3041, got != 0 ? 1 : 0);

fn vec_42(s:ints) -> ints =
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
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 83) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 34) in
  let a17 = feed_byte(a16, 97) in
  let a18 = feed_byte(a17, 92) in
  let a19 = feed_byte(a18, 98) in
  let a20 = feed_byte(a19, 34) in
  let a21 = feed_byte(a20, 10) in
  let af = finish_eof(a21) in
  let got = r(af, 0) in
  w(af, 3042, got != 0 ? 1 : 0);

fn vec_43(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 65) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 84) in
  let a4 = feed_byte(a3, 79) in
  let a5 = feed_byte(a4, 83) in
  let a6 = feed_byte(a5, 67) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 78) in
  let a9 = feed_byte(a8, 61) in
  let a10 = feed_byte(a9, 116) in
  let a11 = feed_byte(a10, 114) in
  let a12 = feed_byte(a11, 117) in
  let a13 = feed_byte(a12, 101) in
  let a14 = feed_byte(a13, 10) in
  let a15 = feed_byte(a14, 70) in
  let a16 = feed_byte(a15, 79) in
  let a17 = feed_byte(a16, 79) in
  let a18 = feed_byte(a17, 61) in
  let a19 = feed_byte(a18, 98) in
  let a20 = feed_byte(a19, 97) in
  let a21 = feed_byte(a20, 114) in
  let a22 = feed_byte(a21, 10) in
  let af = finish_eof(a22) in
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
  let u6 = w(u5, 16006, 1145914445) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);
