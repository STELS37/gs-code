// default-multipath-tools-etc-hdr-pure-gs: Debian/Ubuntu /etc/default/multipath-tools KEY=VALUE validator
// Pure-GS static zero-libc ELF64 gate (--det-compile --geo 16384,0,0 --region-result).
// Allowlisted keys (uppercase+digits+underscore):
//   MULTIPATHD_OPTS, MULTIPATH_CONFIG, PIDFILE, LOG_LEVEL, VERBOSITY, QUEUE_WITHOUT_DAEMON,
//   START_DAEMON, POLLING_INTERVAL, FIND_MULTIPATHS, USER_FRIENDLY_NAMES, BINDINGS_FILE, DEBUG.
// Supports: KEY=VALUE, KEY="VALUE", # full-line comments, blank lines, LF/CRLF.
// Duplicate key rejection via staged pending key bit (slot 6) flushed into seen_mask (slot 5) on EOL.
// Rejects: unknown keys, duplicate keys, missing '=', empty unquoted values, space before '=',
//          unclosed quotes, trailing garbage after closing quote, spaces in unquoted values,
//          bare CR, control bytes, DEL.
// Magic: 1145917524 ("DMPT")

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
  (n == 15 && hv == 942394) ? 1 :
  (n == 16 && hv == 54528) ? 2 :
  (n == 7 && hv == 960417) ? 3 :
  (n == 9 && hv == 42560) ? 4 :
  (n == 9 && hv == 958512) ? 5 :
  (n == 20 && hv == 65013) ? 6 :
  (n == 12 && hv == 690937) ? 7 :
  (n == 16 && hv == 38757) ? 8 :
  (n == 15 && hv == 412389) ? 9 :
  (n == 19 && hv == 717161) ? 10 :
  (n == 13 && hv == 177876) ? 11 :
  (n == 5 && hv == 920947) ? 12 :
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
  let a17 = feed_byte(a16, 117) in
  let a18 = feed_byte(a17, 108) in
  let a19 = feed_byte(a18, 116) in
  let a20 = feed_byte(a19, 105) in
  let a21 = feed_byte(a20, 112) in
  let a22 = feed_byte(a21, 97) in
  let a23 = feed_byte(a22, 116) in
  let a24 = feed_byte(a23, 104) in
  let a25 = feed_byte(a24, 45) in
  let a26 = feed_byte(a25, 116) in
  let a27 = feed_byte(a26, 111) in
  let a28 = feed_byte(a27, 111) in
  let a29 = feed_byte(a28, 108) in
  let a30 = feed_byte(a29, 115) in
  let a31 = feed_byte(a30, 10) in
  let af = finish_eof(a31) in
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
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 95) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 84) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 34) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 100) in
  let a20 = feed_byte(a19, 32) in
  let a21 = feed_byte(a20, 45) in
  let a22 = feed_byte(a21, 115) in
  let a23 = feed_byte(a22, 34) in
  let a24 = feed_byte(a23, 10) in
  let af = finish_eof(a24) in
  let got = r(af, 0) in
  w(af, 3003, got == 0 ? 1 : 0);

fn vec_4(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 95) in
  let a11 = feed_byte(a10, 67) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 70) in
  let a15 = feed_byte(a14, 73) in
  let a16 = feed_byte(a15, 71) in
  let a17 = feed_byte(a16, 61) in
  let a18 = feed_byte(a17, 47) in
  let a19 = feed_byte(a18, 101) in
  let a20 = feed_byte(a19, 116) in
  let a21 = feed_byte(a20, 99) in
  let a22 = feed_byte(a21, 47) in
  let a23 = feed_byte(a22, 109) in
  let a24 = feed_byte(a23, 117) in
  let a25 = feed_byte(a24, 108) in
  let a26 = feed_byte(a25, 116) in
  let a27 = feed_byte(a26, 105) in
  let a28 = feed_byte(a27, 112) in
  let a29 = feed_byte(a28, 97) in
  let a30 = feed_byte(a29, 116) in
  let a31 = feed_byte(a30, 104) in
  let a32 = feed_byte(a31, 46) in
  let a33 = feed_byte(a32, 99) in
  let a34 = feed_byte(a33, 111) in
  let a35 = feed_byte(a34, 110) in
  let a36 = feed_byte(a35, 102) in
  let a37 = feed_byte(a36, 10) in
  let af = finish_eof(a37) in
  let got = r(af, 0) in
  w(af, 3004, got == 0 ? 1 : 0);

fn vec_5(s:ints) -> ints =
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
  let a15 = feed_byte(a14, 117) in
  let a16 = feed_byte(a15, 108) in
  let a17 = feed_byte(a16, 116) in
  let a18 = feed_byte(a17, 105) in
  let a19 = feed_byte(a18, 112) in
  let a20 = feed_byte(a19, 97) in
  let a21 = feed_byte(a20, 116) in
  let a22 = feed_byte(a21, 104) in
  let a23 = feed_byte(a22, 100) in
  let a24 = feed_byte(a23, 46) in
  let a25 = feed_byte(a24, 112) in
  let a26 = feed_byte(a25, 105) in
  let a27 = feed_byte(a26, 100) in
  let a28 = feed_byte(a27, 10) in
  let af = finish_eof(a28) in
  let got = r(af, 0) in
  w(af, 3005, got == 0 ? 1 : 0);

fn vec_6(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 76) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 71) in
  let a4 = feed_byte(a3, 95) in
  let a5 = feed_byte(a4, 76) in
  let a6 = feed_byte(a5, 69) in
  let a7 = feed_byte(a6, 86) in
  let a8 = feed_byte(a7, 69) in
  let a9 = feed_byte(a8, 76) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 50) in
  let a12 = feed_byte(a11, 10) in
  let af = finish_eof(a12) in
  let got = r(af, 0) in
  w(af, 3006, got == 0 ? 1 : 0);

fn vec_7(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 73) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 89) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 50) in
  let a12 = feed_byte(a11, 10) in
  let af = finish_eof(a12) in
  let got = r(af, 0) in
  w(af, 3007, got == 0 ? 1 : 0);

fn vec_8(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 81) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 69) in
  let a6 = feed_byte(a5, 95) in
  let a7 = feed_byte(a6, 87) in
  let a8 = feed_byte(a7, 73) in
  let a9 = feed_byte(a8, 84) in
  let a10 = feed_byte(a9, 72) in
  let a11 = feed_byte(a10, 79) in
  let a12 = feed_byte(a11, 85) in
  let a13 = feed_byte(a12, 84) in
  let a14 = feed_byte(a13, 95) in
  let a15 = feed_byte(a14, 68) in
  let a16 = feed_byte(a15, 65) in
  let a17 = feed_byte(a16, 69) in
  let a18 = feed_byte(a17, 77) in
  let a19 = feed_byte(a18, 79) in
  let a20 = feed_byte(a19, 78) in
  let a21 = feed_byte(a20, 61) in
  let a22 = feed_byte(a21, 110) in
  let a23 = feed_byte(a22, 111) in
  let a24 = feed_byte(a23, 10) in
  let af = finish_eof(a24) in
  let got = r(af, 0) in
  w(af, 3008, got == 0 ? 1 : 0);

fn vec_9(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 121) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3009, got == 0 ? 1 : 0);

fn vec_10(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 80) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 76) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 71) in
  let a8 = feed_byte(a7, 95) in
  let a9 = feed_byte(a8, 73) in
  let a10 = feed_byte(a9, 78) in
  let a11 = feed_byte(a10, 84) in
  let a12 = feed_byte(a11, 69) in
  let a13 = feed_byte(a12, 82) in
  let a14 = feed_byte(a13, 86) in
  let a15 = feed_byte(a14, 65) in
  let a16 = feed_byte(a15, 76) in
  let a17 = feed_byte(a16, 61) in
  let a18 = feed_byte(a17, 53) in
  let a19 = feed_byte(a18, 10) in
  let af = finish_eof(a19) in
  let got = r(af, 0) in
  w(af, 3010, got == 0 ? 1 : 0);

fn vec_11(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 70) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 68) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 77) in
  let a7 = feed_byte(a6, 85) in
  let a8 = feed_byte(a7, 76) in
  let a9 = feed_byte(a8, 84) in
  let a10 = feed_byte(a9, 73) in
  let a11 = feed_byte(a10, 80) in
  let a12 = feed_byte(a11, 65) in
  let a13 = feed_byte(a12, 84) in
  let a14 = feed_byte(a13, 72) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 115) in
  let a18 = feed_byte(a17, 109) in
  let a19 = feed_byte(a18, 97) in
  let a20 = feed_byte(a19, 114) in
  let a21 = feed_byte(a20, 116) in
  let a22 = feed_byte(a21, 10) in
  let af = finish_eof(a22) in
  let got = r(af, 0) in
  w(af, 3011, got == 0 ? 1 : 0);

fn vec_12(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 85) in
  let a2 = feed_byte(a1, 83) in
  let a3 = feed_byte(a2, 69) in
  let a4 = feed_byte(a3, 82) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 70) in
  let a7 = feed_byte(a6, 82) in
  let a8 = feed_byte(a7, 73) in
  let a9 = feed_byte(a8, 69) in
  let a10 = feed_byte(a9, 78) in
  let a11 = feed_byte(a10, 68) in
  let a12 = feed_byte(a11, 76) in
  let a13 = feed_byte(a12, 89) in
  let a14 = feed_byte(a13, 95) in
  let a15 = feed_byte(a14, 78) in
  let a16 = feed_byte(a15, 65) in
  let a17 = feed_byte(a16, 77) in
  let a18 = feed_byte(a17, 69) in
  let a19 = feed_byte(a18, 83) in
  let a20 = feed_byte(a19, 61) in
  let a21 = feed_byte(a20, 121) in
  let a22 = feed_byte(a21, 101) in
  let a23 = feed_byte(a22, 115) in
  let a24 = feed_byte(a23, 10) in
  let af = finish_eof(a24) in
  let got = r(af, 0) in
  w(af, 3012, got == 0 ? 1 : 0);

fn vec_13(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 66) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 68) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 71) in
  let a8 = feed_byte(a7, 83) in
  let a9 = feed_byte(a8, 95) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 76) in
  let a13 = feed_byte(a12, 69) in
  let a14 = feed_byte(a13, 61) in
  let a15 = feed_byte(a14, 47) in
  let a16 = feed_byte(a15, 101) in
  let a17 = feed_byte(a16, 116) in
  let a18 = feed_byte(a17, 99) in
  let a19 = feed_byte(a18, 47) in
  let a20 = feed_byte(a19, 109) in
  let a21 = feed_byte(a20, 117) in
  let a22 = feed_byte(a21, 108) in
  let a23 = feed_byte(a22, 116) in
  let a24 = feed_byte(a23, 105) in
  let a25 = feed_byte(a24, 112) in
  let a26 = feed_byte(a25, 97) in
  let a27 = feed_byte(a26, 116) in
  let a28 = feed_byte(a27, 104) in
  let a29 = feed_byte(a28, 47) in
  let a30 = feed_byte(a29, 98) in
  let a31 = feed_byte(a30, 105) in
  let a32 = feed_byte(a31, 110) in
  let a33 = feed_byte(a32, 100) in
  let a34 = feed_byte(a33, 105) in
  let a35 = feed_byte(a34, 110) in
  let a36 = feed_byte(a35, 103) in
  let a37 = feed_byte(a36, 115) in
  let a38 = feed_byte(a37, 10) in
  let af = finish_eof(a38) in
  let got = r(af, 0) in
  w(af, 3013, got == 0 ? 1 : 0);

fn vec_14(s:ints) -> ints =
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
  w(af, 3014, got == 0 ? 1 : 0);

fn vec_15(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 121) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 13) in
  let a18 = feed_byte(a17, 10) in
  let a19 = feed_byte(a18, 86) in
  let a20 = feed_byte(a19, 69) in
  let a21 = feed_byte(a20, 82) in
  let a22 = feed_byte(a21, 66) in
  let a23 = feed_byte(a22, 79) in
  let a24 = feed_byte(a23, 83) in
  let a25 = feed_byte(a24, 73) in
  let a26 = feed_byte(a25, 84) in
  let a27 = feed_byte(a26, 89) in
  let a28 = feed_byte(a27, 61) in
  let a29 = feed_byte(a28, 51) in
  let a30 = feed_byte(a29, 13) in
  let a31 = feed_byte(a30, 10) in
  let af = finish_eof(a31) in
  let got = r(af, 0) in
  w(af, 3015, got == 0 ? 1 : 0);

fn vec_16(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 32) in
  let a2 = feed_byte(a1, 32) in
  let a3 = feed_byte(a2, 70) in
  let a4 = feed_byte(a3, 73) in
  let a5 = feed_byte(a4, 78) in
  let a6 = feed_byte(a5, 68) in
  let a7 = feed_byte(a6, 95) in
  let a8 = feed_byte(a7, 77) in
  let a9 = feed_byte(a8, 85) in
  let a10 = feed_byte(a9, 76) in
  let a11 = feed_byte(a10, 84) in
  let a12 = feed_byte(a11, 73) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 65) in
  let a15 = feed_byte(a14, 84) in
  let a16 = feed_byte(a15, 72) in
  let a17 = feed_byte(a16, 83) in
  let a18 = feed_byte(a17, 61) in
  let a19 = feed_byte(a18, 115) in
  let a20 = feed_byte(a19, 116) in
  let a21 = feed_byte(a20, 114) in
  let a22 = feed_byte(a21, 105) in
  let a23 = feed_byte(a22, 99) in
  let a24 = feed_byte(a23, 116) in
  let a25 = feed_byte(a24, 10) in
  let af = finish_eof(a25) in
  let got = r(af, 0) in
  w(af, 3016, got == 0 ? 1 : 0);

fn vec_17(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 95) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 84) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 34) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 118) in
  let a20 = feed_byte(a19, 32) in
  let a21 = feed_byte(a20, 50) in
  let a22 = feed_byte(a21, 32) in
  let a23 = feed_byte(a22, 45) in
  let a24 = feed_byte(a23, 107) in
  let a25 = feed_byte(a24, 34) in
  let a26 = feed_byte(a25, 10) in
  let af = finish_eof(a26) in
  let got = r(af, 0) in
  w(af, 3017, got == 0 ? 1 : 0);

fn vec_18(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 80) in
  let a2 = feed_byte(a1, 79) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 76) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 71) in
  let a8 = feed_byte(a7, 95) in
  let a9 = feed_byte(a8, 73) in
  let a10 = feed_byte(a9, 78) in
  let a11 = feed_byte(a10, 84) in
  let a12 = feed_byte(a11, 69) in
  let a13 = feed_byte(a12, 82) in
  let a14 = feed_byte(a13, 86) in
  let a15 = feed_byte(a14, 65) in
  let a16 = feed_byte(a15, 76) in
  let a17 = feed_byte(a16, 61) in
  let a18 = feed_byte(a17, 49) in
  let a19 = feed_byte(a18, 48) in
  let a20 = feed_byte(a19, 10) in
  let a21 = feed_byte(a20, 68) in
  let a22 = feed_byte(a21, 69) in
  let a23 = feed_byte(a22, 66) in
  let a24 = feed_byte(a23, 85) in
  let a25 = feed_byte(a24, 71) in
  let a26 = feed_byte(a25, 61) in
  let a27 = feed_byte(a26, 49) in
  let af = finish_eof(a27) in
  let got = r(af, 0) in
  w(af, 3018, got == 0 ? 1 : 0);

fn vec_19(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 121) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 10) in
  let a18 = feed_byte(a17, 70) in
  let a19 = feed_byte(a18, 73) in
  let a20 = feed_byte(a19, 78) in
  let a21 = feed_byte(a20, 68) in
  let a22 = feed_byte(a21, 95) in
  let a23 = feed_byte(a22, 77) in
  let a24 = feed_byte(a23, 85) in
  let a25 = feed_byte(a24, 76) in
  let a26 = feed_byte(a25, 84) in
  let a27 = feed_byte(a26, 73) in
  let a28 = feed_byte(a27, 80) in
  let a29 = feed_byte(a28, 65) in
  let a30 = feed_byte(a29, 84) in
  let a31 = feed_byte(a30, 72) in
  let a32 = feed_byte(a31, 83) in
  let a33 = feed_byte(a32, 61) in
  let a34 = feed_byte(a33, 121) in
  let a35 = feed_byte(a34, 101) in
  let a36 = feed_byte(a35, 115) in
  let a37 = feed_byte(a36, 10) in
  let a38 = feed_byte(a37, 85) in
  let a39 = feed_byte(a38, 83) in
  let a40 = feed_byte(a39, 69) in
  let a41 = feed_byte(a40, 82) in
  let a42 = feed_byte(a41, 95) in
  let a43 = feed_byte(a42, 70) in
  let a44 = feed_byte(a43, 82) in
  let a45 = feed_byte(a44, 73) in
  let a46 = feed_byte(a45, 69) in
  let a47 = feed_byte(a46, 78) in
  let a48 = feed_byte(a47, 68) in
  let a49 = feed_byte(a48, 76) in
  let a50 = feed_byte(a49, 89) in
  let a51 = feed_byte(a50, 95) in
  let a52 = feed_byte(a51, 78) in
  let a53 = feed_byte(a52, 65) in
  let a54 = feed_byte(a53, 77) in
  let a55 = feed_byte(a54, 69) in
  let a56 = feed_byte(a55, 83) in
  let a57 = feed_byte(a56, 61) in
  let a58 = feed_byte(a57, 110) in
  let a59 = feed_byte(a58, 111) in
  let a60 = feed_byte(a59, 10) in
  let af = finish_eof(a60) in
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
  let a1 = feed_byte(a0, 115) in
  let a2 = feed_byte(a1, 116) in
  let a3 = feed_byte(a2, 97) in
  let a4 = feed_byte(a3, 114) in
  let a5 = feed_byte(a4, 116) in
  let a6 = feed_byte(a5, 95) in
  let a7 = feed_byte(a6, 100) in
  let a8 = feed_byte(a7, 97) in
  let a9 = feed_byte(a8, 101) in
  let a10 = feed_byte(a9, 109) in
  let a11 = feed_byte(a10, 111) in
  let a12 = feed_byte(a11, 110) in
  let a13 = feed_byte(a12, 61) in
  let a14 = feed_byte(a13, 121) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3021, got != 0 ? 1 : 0);

fn vec_22(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 121) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 115) in
  let a17 = feed_byte(a16, 10) in
  let a18 = feed_byte(a17, 83) in
  let a19 = feed_byte(a18, 84) in
  let a20 = feed_byte(a19, 65) in
  let a21 = feed_byte(a20, 82) in
  let a22 = feed_byte(a21, 84) in
  let a23 = feed_byte(a22, 95) in
  let a24 = feed_byte(a23, 68) in
  let a25 = feed_byte(a24, 65) in
  let a26 = feed_byte(a25, 69) in
  let a27 = feed_byte(a26, 77) in
  let a28 = feed_byte(a27, 79) in
  let a29 = feed_byte(a28, 78) in
  let a30 = feed_byte(a29, 61) in
  let a31 = feed_byte(a30, 110) in
  let a32 = feed_byte(a31, 111) in
  let a33 = feed_byte(a32, 10) in
  let af = finish_eof(a33) in
  let got = r(af, 0) in
  w(af, 3022, got != 0 ? 1 : 0);

fn vec_23(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 13) in
  let a9 = feed_byte(a8, 10) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 69) in
  let a12 = feed_byte(a11, 66) in
  let a13 = feed_byte(a12, 85) in
  let a14 = feed_byte(a13, 71) in
  let a15 = feed_byte(a14, 61) in
  let a16 = feed_byte(a15, 49) in
  let a17 = feed_byte(a16, 13) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3023, got != 0 ? 1 : 0);

fn vec_24(s:ints) -> ints =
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
  let a13 = feed_byte(a12, 10) in
  let af = finish_eof(a13) in
  let got = r(af, 0) in
  w(af, 3024, got != 0 ? 1 : 0);

fn vec_25(s:ints) -> ints =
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
  let a14 = feed_byte(a13, 10) in
  let af = finish_eof(a14) in
  let got = r(af, 0) in
  w(af, 3025, got != 0 ? 1 : 0);

fn vec_26(s:ints) -> ints =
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
  let a13 = feed_byte(a12, 32) in
  let a14 = feed_byte(a13, 61) in
  let a15 = feed_byte(a14, 121) in
  let a16 = feed_byte(a15, 101) in
  let a17 = feed_byte(a16, 115) in
  let a18 = feed_byte(a17, 10) in
  let af = finish_eof(a18) in
  let got = r(af, 0) in
  w(af, 3026, got != 0 ? 1 : 0);

fn vec_27(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 95) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 84) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 34) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 100) in
  let a20 = feed_byte(a19, 10) in
  let af = finish_eof(a20) in
  let got = r(af, 0) in
  w(af, 3027, got != 0 ? 1 : 0);

fn vec_28(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 95) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 84) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 34) in
  let a18 = feed_byte(a17, 45) in
  let a19 = feed_byte(a18, 100) in
  let a20 = feed_byte(a19, 34) in
  let a21 = feed_byte(a20, 101) in
  let a22 = feed_byte(a21, 120) in
  let a23 = feed_byte(a22, 116) in
  let a24 = feed_byte(a23, 114) in
  let a25 = feed_byte(a24, 97) in
  let a26 = feed_byte(a25, 10) in
  let af = finish_eof(a26) in
  let got = r(af, 0) in
  w(af, 3028, got != 0 ? 1 : 0);

fn vec_29(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 95) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 84) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 45) in
  let a18 = feed_byte(a17, 100) in
  let a19 = feed_byte(a18, 32) in
  let a20 = feed_byte(a19, 45) in
  let a21 = feed_byte(a20, 115) in
  let a22 = feed_byte(a21, 10) in
  let af = finish_eof(a22) in
  let got = r(af, 0) in
  w(af, 3029, got != 0 ? 1 : 0);

fn vec_30(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 13) in
  let af = finish_eof(a8) in
  let got = r(af, 0) in
  w(af, 3030, got != 0 ? 1 : 0);

fn vec_31(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 13) in
  let a9 = feed_byte(a8, 83) in
  let a10 = feed_byte(a9, 84) in
  let a11 = feed_byte(a10, 65) in
  let a12 = feed_byte(a11, 82) in
  let a13 = feed_byte(a12, 84) in
  let a14 = feed_byte(a13, 95) in
  let a15 = feed_byte(a14, 68) in
  let a16 = feed_byte(a15, 65) in
  let a17 = feed_byte(a16, 69) in
  let a18 = feed_byte(a17, 77) in
  let a19 = feed_byte(a18, 79) in
  let a20 = feed_byte(a19, 78) in
  let a21 = feed_byte(a20, 61) in
  let a22 = feed_byte(a21, 121) in
  let a23 = feed_byte(a22, 101) in
  let a24 = feed_byte(a23, 115) in
  let a25 = feed_byte(a24, 10) in
  let af = finish_eof(a25) in
  let got = r(af, 0) in
  w(af, 3031, got != 0 ? 1 : 0);

fn vec_32(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 0) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3032, got != 0 ? 1 : 0);

fn vec_33(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 7) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3033, got != 0 ? 1 : 0);

fn vec_34(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 27) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
  let got = r(af, 0) in
  w(af, 3034, got != 0 ? 1 : 0);

fn vec_35(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 68) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 66) in
  let a4 = feed_byte(a3, 85) in
  let a5 = feed_byte(a4, 71) in
  let a6 = feed_byte(a5, 61) in
  let a7 = feed_byte(a6, 48) in
  let a8 = feed_byte(a7, 127) in
  let a9 = feed_byte(a8, 10) in
  let af = finish_eof(a9) in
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
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 95) in
  let a11 = feed_byte(a10, 67) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 78) in
  let a14 = feed_byte(a13, 70) in
  let a15 = feed_byte(a14, 73) in
  let a16 = feed_byte(a15, 71) in
  let a17 = feed_byte(a16, 61) in
  let a18 = feed_byte(a17, 47) in
  let a19 = feed_byte(a18, 101) in
  let a20 = feed_byte(a19, 116) in
  let a21 = feed_byte(a20, 99) in
  let a22 = feed_byte(a21, 47) in
  let a23 = feed_byte(a22, 109) in
  let a24 = feed_byte(a23, 117) in
  let a25 = feed_byte(a24, 108) in
  let a26 = feed_byte(a25, 116) in
  let a27 = feed_byte(a26, 105) in
  let a28 = feed_byte(a27, 112) in
  let a29 = feed_byte(a28, 97) in
  let a30 = feed_byte(a29, 116) in
  let a31 = feed_byte(a30, 104) in
  let a32 = feed_byte(a31, 46) in
  let a33 = feed_byte(a32, 99) in
  let a34 = feed_byte(a33, 111) in
  let a35 = feed_byte(a34, 110) in
  let a36 = feed_byte(a35, 102) in
  let a37 = feed_byte(a36, 35) in
  let a38 = feed_byte(a37, 98) in
  let a39 = feed_byte(a38, 97) in
  let a40 = feed_byte(a39, 100) in
  let a41 = feed_byte(a40, 10) in
  let af = finish_eof(a41) in
  let got = r(af, 0) in
  w(af, 3038, got != 0 ? 1 : 0);

fn vec_39(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 80) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 68) in
  let a4 = feed_byte(a3, 70) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 76) in
  let a7 = feed_byte(a6, 69) in
  let a8 = feed_byte(a7, 61) in
  let a9 = feed_byte(a8, 39) in
  let a10 = feed_byte(a9, 115) in
  let a11 = feed_byte(a10, 105) in
  let a12 = feed_byte(a11, 110) in
  let a13 = feed_byte(a12, 103) in
  let a14 = feed_byte(a13, 108) in
  let a15 = feed_byte(a14, 101) in
  let a16 = feed_byte(a15, 39) in
  let a17 = feed_byte(a16, 10) in
  let af = finish_eof(a17) in
  let got = r(af, 0) in
  w(af, 3039, got != 0 ? 1 : 0);

fn vec_40(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 66) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 68) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 78) in
  let a7 = feed_byte(a6, 71) in
  let a8 = feed_byte(a7, 83) in
  let a9 = feed_byte(a8, 95) in
  let a10 = feed_byte(a9, 70) in
  let a11 = feed_byte(a10, 73) in
  let a12 = feed_byte(a11, 76) in
  let a13 = feed_byte(a12, 69) in
  let a14 = feed_byte(a13, 61) in
  let a15 = feed_byte(a14, 92) in
  let a16 = feed_byte(a15, 112) in
  let a17 = feed_byte(a16, 97) in
  let a18 = feed_byte(a17, 116) in
  let a19 = feed_byte(a18, 104) in
  let a20 = feed_byte(a19, 10) in
  let af = finish_eof(a20) in
  let got = r(af, 0) in
  w(af, 3040, got != 0 ? 1 : 0);

fn vec_41(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 86) in
  let a2 = feed_byte(a1, 69) in
  let a3 = feed_byte(a2, 82) in
  let a4 = feed_byte(a3, 66) in
  let a5 = feed_byte(a4, 79) in
  let a6 = feed_byte(a5, 83) in
  let a7 = feed_byte(a6, 73) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 89) in
  let a10 = feed_byte(a9, 61) in
  let a11 = feed_byte(a10, 49) in
  let a12 = feed_byte(a11, 10) in
  let a13 = feed_byte(a12, 86) in
  let a14 = feed_byte(a13, 69) in
  let a15 = feed_byte(a14, 82) in
  let a16 = feed_byte(a15, 66) in
  let a17 = feed_byte(a16, 79) in
  let a18 = feed_byte(a17, 83) in
  let a19 = feed_byte(a18, 73) in
  let a20 = feed_byte(a19, 84) in
  let a21 = feed_byte(a20, 89) in
  let a22 = feed_byte(a21, 61) in
  let a23 = feed_byte(a22, 50) in
  let a24 = feed_byte(a23, 10) in
  let af = finish_eof(a24) in
  let got = r(af, 0) in
  w(af, 3041, got != 0 ? 1 : 0);

fn vec_42(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 77) in
  let a2 = feed_byte(a1, 85) in
  let a3 = feed_byte(a2, 76) in
  let a4 = feed_byte(a3, 84) in
  let a5 = feed_byte(a4, 73) in
  let a6 = feed_byte(a5, 80) in
  let a7 = feed_byte(a6, 65) in
  let a8 = feed_byte(a7, 84) in
  let a9 = feed_byte(a8, 72) in
  let a10 = feed_byte(a9, 68) in
  let a11 = feed_byte(a10, 95) in
  let a12 = feed_byte(a11, 79) in
  let a13 = feed_byte(a12, 80) in
  let a14 = feed_byte(a13, 84) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 34) in
  let a18 = feed_byte(a17, 97) in
  let a19 = feed_byte(a18, 92) in
  let a20 = feed_byte(a19, 98) in
  let a21 = feed_byte(a20, 34) in
  let a22 = feed_byte(a21, 10) in
  let af = finish_eof(a22) in
  let got = r(af, 0) in
  w(af, 3042, got != 0 ? 1 : 0);

fn vec_43(s:ints) -> ints =
  let a0 = reset_st(s) in
  let a1 = feed_byte(a0, 70) in
  let a2 = feed_byte(a1, 73) in
  let a3 = feed_byte(a2, 78) in
  let a4 = feed_byte(a3, 68) in
  let a5 = feed_byte(a4, 95) in
  let a6 = feed_byte(a5, 77) in
  let a7 = feed_byte(a6, 85) in
  let a8 = feed_byte(a7, 76) in
  let a9 = feed_byte(a8, 84) in
  let a10 = feed_byte(a9, 73) in
  let a11 = feed_byte(a10, 80) in
  let a12 = feed_byte(a11, 65) in
  let a13 = feed_byte(a12, 84) in
  let a14 = feed_byte(a13, 72) in
  let a15 = feed_byte(a14, 83) in
  let a16 = feed_byte(a15, 61) in
  let a17 = feed_byte(a16, 121) in
  let a18 = feed_byte(a17, 101) in
  let a19 = feed_byte(a18, 115) in
  let a20 = feed_byte(a19, 10) in
  let a21 = feed_byte(a20, 70) in
  let a22 = feed_byte(a21, 79) in
  let a23 = feed_byte(a22, 79) in
  let a24 = feed_byte(a23, 61) in
  let a25 = feed_byte(a24, 98) in
  let a26 = feed_byte(a25, 97) in
  let a27 = feed_byte(a26, 114) in
  let a28 = feed_byte(a27, 10) in
  let af = finish_eof(a28) in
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
  let u6 = w(u5, 16006, 1145917524) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);
