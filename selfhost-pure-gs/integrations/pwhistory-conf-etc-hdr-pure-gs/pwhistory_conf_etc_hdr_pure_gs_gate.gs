// pwhistory-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM pwhistory.conf(5) (/etc/security/pwhistory.conf).
// Pivoted after confirming limits-conf, namespace-conf, and pam-env-conf exist on origin/main.
//
// Allowlisted keys (5):
//   Flag keys (no '= value'): debug, enforce_for_root
//   Unsigned integer keys: remember, retry
//   String/path keys: file
// Supports '#' full-line comments, blank lines, LF/CRLF, duplicate key rejection via staged
// pending key-bit slot -> seen bitmask, bare CR rejection, control/DEL rejection, >4096 rejection.
//
// MAGIC = 0x50574843 ("PWHC") = 1347897411
// Output ABI (s:ints, nw=8192):
//   s[0] = 1347897411 ("PWHC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1347897411)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn key_bit(h1: int, h2: int) -> int =
  band(h1 == 152720 ? 1 : 0, h2 == 780243 ? 1 : 0) == 1 ? 1 :
  band(h1 == 271419 ? 1 : 0, h2 == 734441 ? 1 : 0) == 1 ? 2 :
  band(h1 == 529493 ? 1 : 0, h2 == 879863 ? 1 : 0) == 1 ? 4 :
  band(h1 == 99198 ? 1 : 0, h2 == 951601 ? 1 : 0) == 1 ? 8 :
  band(h1 == 842839 ? 1 : 0, h2 == 251322 ? 1 : 0) == 1 ? 16 :
  0;

fn key_kind(h1: int, h2: int) -> int =
  band(h1 == 152720 ? 1 : 0, h2 == 780243 ? 1 : 0) == 1 ? 0 :
  band(h1 == 271419 ? 1 : 0, h2 == 734441 ? 1 : 0) == 1 ? 0 :
  band(h1 == 529493 ? 1 : 0, h2 == 879863 ? 1 : 0) == 1 ? 1 :
  band(h1 == 99198 ? 1 : 0, h2 == 951601 ? 1 : 0) == 1 ? 1 :
  band(h1 == 842839 ? 1 : 0, h2 == 251322 ? 1 : 0) == 1 ? 2 :
  0;

fn has_bit(mask: int, bit: int) -> int = bit > 0 ? ((mask / bit) % 2) : 0;

// ph:
//  0 = line start / leading ws
//  1 = inside key
//  2 = ws after key
//  3 = saw '=', expecting value
//  4 = inside value
//  5 = ws after value (only ws or EOL allowed)
//  6 = '#' comment until EOL
//  7 = saw CR (expecting LF)

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let prev_ph = ints_get(s, 12, 0) in
  let seen0 = ints_get(s, 13, 0) in
  let pbit0 = ints_get(s, 14, 0) in
  let pknd0 = ints_get(s, 15, 0) in
  let kh1_0 = ints_get(s, 16, 17) in
  let kh2_0 = ints_get(s, 17, 37) in
  let rc0 = ints_get(s, 18, 0) in
  let b = ints_get(s, 400 + idx, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_hash = b == 35 ? 1 : 0 in
  let is_eq = b == 61 ? 1 : 0 in
  let dig = is_digit(b) in
  let ctl = is_ctl(b) in
  let active = err0 == 0 ? 1 : 0 in
  let non_sep = bnot(bor(ws, bor(is_lf, is_cr))) in
  let start_key = band(band(ph0 == 0 ? 1 : 0, non_sep), bnot(bor(is_hash, is_eq))) in
  let cont_key = band(band(ph0 == 1 ? 1 : 0, non_sep), bnot(is_eq)) in
  let feed_key = bor(start_key, cont_key) in
  let kh1_new = feed_key == 1 ? hstep(kh1_0, b) : kh1_0 in
  let kh2_new = feed_key == 1 ? hstep2(kh2_0, b) : kh2_0 in
  let exit_key = band(ph0 == 1 ? 1 : 0, bor(ws, bor(is_eq, bor(is_lf, is_cr)))) in
  let rbit = exit_key == 1 ? key_bit(kh1_0, kh2_0) : pbit0 in
  let rknd = exit_key == 1 ? key_kind(kh1_0, kh2_0) : pknd0 in
  let is_flag = rknd == 0 ? 1 : 0 in
  let is_uint = rknd == 1 ? 1 : 0 in
  let eol_ph = ph0 == 7 ? prev_ph : ph0 in
  let err_ctl = ctl == 1 ? 1 : 0 in
  let err_cr = band(ph0 == 7 ? 1 : 0, bnot(is_lf)) == 1 ? 2 : 0 in
  let err_eq_start = band(ph0 == 0 ? 1 : 0, is_eq) == 1 ? 8 : 0 in
  let err_unk = band(exit_key, rbit == 0 ? 1 : 0) == 1 ? 8 : 0 in
  let err_dup = band(band(exit_key, rbit > 0 ? 1 : 0), has_bit(seen0, rbit)) == 1 ? 6 : 0 in
  let err_eq_flag = band(band(bor(ph0 == 1 ? 1 : 0, ph0 == 2 ? 1 : 0), is_eq), is_flag) == 1 ? 4 : 0 in
  let err_tok_after_key = band(band(ph0 == 2 ? 1 : 0, non_sep), bnot(is_eq)) == 1 ? 4 : 0 in
  let err_uint_bad = band(band(bor(ph0 == 3 ? 1 : 0, ph0 == 4 ? 1 : 0), non_sep), band(is_uint, bnot(dig))) == 1 ? 4 : 0 in
  let err_after_val = band(ph0 == 5 ? 1 : 0, non_sep) == 1 ? 4 : 0 in
  let err_eol_miss = band(is_lf, bor(band(bor(eol_ph == 1 ? 1 : 0, eol_ph == 2 ? 1 : 0), bnot(is_flag)), eol_ph == 3 ? 1 : 0)) == 1 ? 3 : 0 in
  let ne = err_ctl > 0 ? err_ctl :
    (err_cr > 0 ? err_cr :
    (err_eq_start > 0 ? err_eq_start :
    (err_unk > 0 ? err_unk :
    (err_dup > 0 ? err_dup :
    (err_eq_flag > 0 ? err_eq_flag :
    (err_tok_after_key > 0 ? err_tok_after_key :
    (err_uint_bad > 0 ? err_uint_bad :
    (err_after_val > 0 ? err_after_val :
    (err_eol_miss > 0 ? err_eol_miss : 0))))))))) in
  let err_fin = band(active, ne > 0 ? 1 : 0) == 1 ? ne : err0 in
  let nph_raw =
    ph0 == 7 ? 0 :
    is_cr == 1 ? 7 :
    is_lf == 1 ? 0 :
    ph0 == 6 ? 6 :
    ph0 == 0 ? (ws == 1 ? 0 : (is_hash == 1 ? 6 : 1)) :
    ph0 == 1 ? (ws == 1 ? 2 : (is_eq == 1 ? 3 : 1)) :
    ph0 == 2 ? (ws == 1 ? 2 : (is_eq == 1 ? 3 : 2)) :
    ph0 == 3 ? (ws == 1 ? 3 : 4) :
    ph0 == 4 ? (ws == 1 ? 5 : 4) :
    ph0 == 5 ? 5 : 6 in
  let nph = active == 1 ? nph_raw : ph0 in
  let nprev = band(active, is_cr) == 1 ? ph0 : prev_ph in
  let rule_eol = bor(band(bor(eol_ph == 1 ? 1 : 0, eol_ph == 2 ? 1 : 0), is_flag), bor(eol_ph == 4 ? 1 : 0, eol_ph == 5 ? 1 : 0)) in
  let do_flush = band(band(active, err_fin == 0 ? 1 : 0), band(is_lf, rule_eol)) in
  let seen_fin = do_flush == 1 ? (seen0 + rbit) : seen0 in
  let rc_fin = do_flush == 1 ? (rc0 + 1) : rc0 in
  let pbit_fin = active == 1 ? (is_lf == 1 ? 0 : rbit) : pbit0 in
  let pknd_fin = active == 1 ? (is_lf == 1 ? 0 : rknd) : pknd0 in
  let kh1_fin = active == 1 ? (is_lf == 1 ? 17 : kh1_new) : kh1_0 in
  let kh2_fin = active == 1 ? (is_lf == 1 ? 37 : kh2_new) : kh2_0 in
  let s1 = ints_set(s, 10, err_fin) in
  let s2 = ints_set(s1, 11, nph) in
  let s3 = ints_set(s2, 12, nprev) in
  let s4 = ints_set(s3, 13, seen_fin) in
  let s5 = ints_set(s4, 14, pbit_fin) in
  let s6 = ints_set(s5, 15, pknd_fin) in
  let s7 = ints_set(s6, 16, kh1_fin) in
  let s8 = ints_set(s7, 17, kh2_fin) in
  ints_set(s8, 18, rc_fin);

fn finalize(s: ints, n: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let seen0 = ints_get(s, 13, 0) in
  let pbit0 = ints_get(s, 14, 0) in
  let pknd0 = ints_get(s, 15, 0) in
  let kh1_0 = ints_get(s, 16, 17) in
  let kh2_0 = ints_get(s, 17, 37) in
  let rc0 = ints_get(s, 18, 0) in
  let eof_cr = ph0 == 7 ? 1 : 0 in
  let eof_in_key = ph0 == 1 ? 1 : 0 in
  let rbit = eof_in_key == 1 ? key_bit(kh1_0, kh2_0) : pbit0 in
  let rknd = eof_in_key == 1 ? key_kind(kh1_0, kh2_0) : pknd0 in
  let is_flag = rknd == 0 ? 1 : 0 in
  let eof_unk = band(eof_in_key, rbit == 0 ? 1 : 0) in
  let eof_dup = band(band(eof_in_key, rbit > 0 ? 1 : 0), has_bit(seen0, rbit)) in
  let eof_miss = bor(band(bor(ph0 == 1 ? 1 : 0, ph0 == 2 ? 1 : 0), bnot(is_flag)), ph0 == 3 ? 1 : 0) in
  let eof_ok_rule = bor(band(bor(ph0 == 1 ? 1 : 0, ph0 == 2 ? 1 : 0), is_flag), bor(ph0 == 4 ? 1 : 0, ph0 == 5 ? 1 : 0)) in
  let nrc = band(err0 == 0 ? 1 : 0, eof_ok_rule) == 1 ? (rc0 + 1) : rc0 in
  let err_eof = err0 > 0 ? err0 :
    (n > 4096 ? 7 :
    (eof_cr == 1 ? 2 :
    (eof_unk == 1 ? 8 :
    (eof_dup == 1 ? 6 :
    (eof_miss == 1 ? 3 :
    (nrc == 0 ? 5 : 0)))))) in
  let s1 = ints_set(s, 10, err_eof) in
  ints_set(s1, 18, nrc);

fn reset_state(s: ints) -> ints =
  let s1 = ints_set(s, 10, 0) in
  let s2 = ints_set(s1, 11, 0) in
  let s3 = ints_set(s2, 12, 0) in
  let s4 = ints_set(s3, 13, 0) in
  let s5 = ints_set(s4, 14, 0) in
  let s6 = ints_set(s5, 15, 0) in
  let s7 = ints_set(s6, 16, 17) in
  let s8 = ints_set(s7, 17, 37) in
  ints_set(s8, 18, 0);

fn run_validate(s: ints, n: int) -> ints =
  let s0 = reset_state(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  finalize(s1, n);

fn record_result(s: ints, tid: int, exp_err: int) -> ints =
  let got = ints_get(s, 10, 0) in
  let ok = got == exp_err ? 1 : 0 in
  let p0 = ints_get(s, 1, 0) in
  let f0 = ints_get(s, 2, 0) in
  let np = ok == 1 ? (p0 + 1) : p0 in
  let nf = ok == 0 ? (f0 + 1) : f0 in
  let s1 = ints_set(s, 1, np) in
  let s2 = ints_set(s1, 2, nf) in
  ints_set(s2, 100 + tid, ok);

// test_0: flag_debug (len=6, exp_err=0)
fn test_0(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 10) in
  let r = run_validate(w5, 6) in
  record_result(r, 0, 0);

// test_1: flag_enforce (len=17, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 101) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 99) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 102) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 95) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 111) in
  let w15 = ints_set(w14, 415, 116) in
  let w16 = ints_set(w15, 416, 10) in
  let r = run_validate(w16, 17) in
  record_result(r, 1, 0);

// test_2: val_remember_5 (len=13, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 53) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 2, 0);

// test_3: val_remember_0 (len=13, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 48) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 3, 0);

// test_4: val_remember_nosp (len=12, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 50) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 4, 0);

// test_5: val_retry_3 (len=10, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 51) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 5, 0);

// test_6: val_retry_nosp (len=8, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 49) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 6, 0);

// test_7: val_file_default (len=29, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 99) in
  let w11 = ints_set(w10, 411, 47) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 117) in
  let w16 = ints_set(w15, 416, 114) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 121) in
  let w20 = ints_set(w19, 420, 47) in
  let w21 = ints_set(w20, 421, 111) in
  let w22 = ints_set(w21, 422, 112) in
  let w23 = ints_set(w22, 423, 97) in
  let w24 = ints_set(w23, 424, 115) in
  let w25 = ints_set(w24, 425, 115) in
  let w26 = ints_set(w25, 426, 119) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 10) in
  let r = run_validate(w28, 29) in
  record_result(r, 7, 0);

// test_8: val_file_custom (len=26, exp_err=0)
fn test_8(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 61) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 47) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 98) in
  let w13 = ints_set(w12, 413, 47) in
  let w14 = ints_set(w13, 414, 112) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 109) in
  let w17 = ints_set(w16, 417, 47) in
  let w18 = ints_set(w17, 418, 111) in
  let w19 = ints_set(w18, 419, 112) in
  let w20 = ints_set(w19, 420, 97) in
  let w21 = ints_set(w20, 421, 115) in
  let w22 = ints_set(w21, 422, 115) in
  let w23 = ints_set(w22, 423, 119) in
  let w24 = ints_set(w23, 424, 100) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 8, 0);

// test_9: no_trailing_lf_flag (len=5, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let r = run_validate(w4, 5) in
  record_result(r, 9, 0);

// test_10: no_trailing_lf_uint (len=13, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 48) in
  let r = run_validate(w12, 13) in
  record_result(r, 10, 0);

// test_11: no_trailing_lf_str (len=28, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 99) in
  let w11 = ints_set(w10, 411, 47) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 117) in
  let w16 = ints_set(w15, 416, 114) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 121) in
  let w20 = ints_set(w19, 420, 47) in
  let w21 = ints_set(w20, 421, 111) in
  let w22 = ints_set(w21, 422, 112) in
  let w23 = ints_set(w22, 423, 97) in
  let w24 = ints_set(w23, 424, 115) in
  let w25 = ints_set(w24, 425, 115) in
  let w26 = ints_set(w25, 426, 119) in
  let w27 = ints_set(w26, 427, 100) in
  let r = run_validate(w27, 28) in
  record_result(r, 11, 0);

// test_12: crlf_flag (len=18, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 101) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 99) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 102) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 95) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 111) in
  let w15 = ints_set(w14, 415, 116) in
  let w16 = ints_set(w15, 416, 13) in
  let w17 = ints_set(w16, 417, 10) in
  let r = run_validate(w17, 18) in
  record_result(r, 12, 0);

// test_13: crlf_uint (len=14, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 53) in
  let w12 = ints_set(w11, 412, 13) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 13, 0);

// test_14: crlf_str (len=30, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 99) in
  let w11 = ints_set(w10, 411, 47) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 117) in
  let w16 = ints_set(w15, 416, 114) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 121) in
  let w20 = ints_set(w19, 420, 47) in
  let w21 = ints_set(w20, 421, 111) in
  let w22 = ints_set(w21, 422, 112) in
  let w23 = ints_set(w22, 423, 97) in
  let w24 = ints_set(w23, 424, 115) in
  let w25 = ints_set(w24, 425, 115) in
  let w26 = ints_set(w25, 426, 119) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 13) in
  let w29 = ints_set(w28, 429, 10) in
  let r = run_validate(w29, 30) in
  record_result(r, 14, 0);

// test_15: all_5_keys (len=75, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 110) in
  let w8 = ints_set(w7, 408, 102) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 99) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 95) in
  let w14 = ints_set(w13, 414, 102) in
  let w15 = ints_set(w14, 415, 111) in
  let w16 = ints_set(w15, 416, 114) in
  let w17 = ints_set(w16, 417, 95) in
  let w18 = ints_set(w17, 418, 114) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 111) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 10) in
  let w23 = ints_set(w22, 423, 114) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 109) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 109) in
  let w28 = ints_set(w27, 428, 98) in
  let w29 = ints_set(w28, 429, 101) in
  let w30 = ints_set(w29, 430, 114) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 61) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 53) in
  let w35 = ints_set(w34, 435, 10) in
  let w36 = ints_set(w35, 436, 114) in
  let w37 = ints_set(w36, 437, 101) in
  let w38 = ints_set(w37, 438, 116) in
  let w39 = ints_set(w38, 439, 114) in
  let w40 = ints_set(w39, 440, 121) in
  let w41 = ints_set(w40, 441, 32) in
  let w42 = ints_set(w41, 442, 61) in
  let w43 = ints_set(w42, 443, 32) in
  let w44 = ints_set(w43, 444, 51) in
  let w45 = ints_set(w44, 445, 10) in
  let w46 = ints_set(w45, 446, 102) in
  let w47 = ints_set(w46, 447, 105) in
  let w48 = ints_set(w47, 448, 108) in
  let w49 = ints_set(w48, 449, 101) in
  let w50 = ints_set(w49, 450, 32) in
  let w51 = ints_set(w50, 451, 61) in
  let w52 = ints_set(w51, 452, 32) in
  let w53 = ints_set(w52, 453, 47) in
  let w54 = ints_set(w53, 454, 101) in
  let w55 = ints_set(w54, 455, 116) in
  let w56 = ints_set(w55, 456, 99) in
  let w57 = ints_set(w56, 457, 47) in
  let w58 = ints_set(w57, 458, 115) in
  let w59 = ints_set(w58, 459, 101) in
  let w60 = ints_set(w59, 460, 99) in
  let w61 = ints_set(w60, 461, 117) in
  let w62 = ints_set(w61, 462, 114) in
  let w63 = ints_set(w62, 463, 105) in
  let w64 = ints_set(w63, 464, 116) in
  let w65 = ints_set(w64, 465, 121) in
  let w66 = ints_set(w65, 466, 47) in
  let w67 = ints_set(w66, 467, 111) in
  let w68 = ints_set(w67, 468, 112) in
  let w69 = ints_set(w68, 469, 97) in
  let w70 = ints_set(w69, 470, 115) in
  let w71 = ints_set(w70, 471, 115) in
  let w72 = ints_set(w71, 472, 119) in
  let w73 = ints_set(w72, 473, 100) in
  let w74 = ints_set(w73, 474, 10) in
  let r = run_validate(w74, 75) in
  record_result(r, 15, 0);

// test_16: comment_and_kv (len=54, exp_err=0)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 119) in
  let w4 = ints_set(w3, 404, 104) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 111) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 121) in
  let w11 = ints_set(w10, 411, 46) in
  let w12 = ints_set(w11, 412, 99) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 102) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 114) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 109) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 109) in
  let w22 = ints_set(w21, 422, 98) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 114) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 61) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 53) in
  let w29 = ints_set(w28, 429, 10) in
  let w30 = ints_set(w29, 430, 35) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 114) in
  let w33 = ints_set(w32, 433, 111) in
  let w34 = ints_set(w33, 434, 111) in
  let w35 = ints_set(w34, 435, 116) in
  let w36 = ints_set(w35, 436, 10) in
  let w37 = ints_set(w36, 437, 101) in
  let w38 = ints_set(w37, 438, 110) in
  let w39 = ints_set(w38, 439, 102) in
  let w40 = ints_set(w39, 440, 111) in
  let w41 = ints_set(w40, 441, 114) in
  let w42 = ints_set(w41, 442, 99) in
  let w43 = ints_set(w42, 443, 101) in
  let w44 = ints_set(w43, 444, 95) in
  let w45 = ints_set(w44, 445, 102) in
  let w46 = ints_set(w45, 446, 111) in
  let w47 = ints_set(w46, 447, 114) in
  let w48 = ints_set(w47, 448, 95) in
  let w49 = ints_set(w48, 449, 114) in
  let w50 = ints_set(w49, 450, 111) in
  let w51 = ints_set(w50, 451, 111) in
  let w52 = ints_set(w51, 452, 116) in
  let w53 = ints_set(w52, 453, 10) in
  let r = run_validate(w53, 54) in
  record_result(r, 16, 0);

// test_17: blank_lines_and_tabs (len=31, exp_err=0)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 10) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 9) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 109) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 109) in
  let w12 = ints_set(w11, 412, 98) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 114) in
  let w15 = ints_set(w14, 415, 9) in
  let w16 = ints_set(w15, 416, 61) in
  let w17 = ints_set(w16, 417, 9) in
  let w18 = ints_set(w17, 418, 53) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 10) in
  let w22 = ints_set(w21, 422, 9) in
  let w23 = ints_set(w22, 423, 100) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 98) in
  let w26 = ints_set(w25, 426, 117) in
  let w27 = ints_set(w26, 427, 103) in
  let w28 = ints_set(w27, 428, 9) in
  let w29 = ints_set(w28, 429, 10) in
  let w30 = ints_set(w29, 430, 10) in
  let r = run_validate(w30, 31) in
  record_result(r, 17, 0);

// test_18: leading_ws_flag (len=24, exp_err=0)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 102) in
  let w7 = ints_set(w6, 407, 111) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 95) in
  let w12 = ints_set(w11, 412, 102) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 114) in
  let w15 = ints_set(w14, 415, 95) in
  let w16 = ints_set(w15, 416, 114) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 111) in
  let w19 = ints_set(w18, 419, 116) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 18, 0);

// test_19: trailing_comment (len=16, exp_err=0)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 50) in
  let w9 = ints_set(w8, 409, 10) in
  let w10 = ints_set(w9, 410, 35) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 100) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 19, 0);

// test_20: crlf_multi (len=69, exp_err=0)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 100) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 10) in
  let w7 = ints_set(w6, 407, 100) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 98) in
  let w10 = ints_set(w9, 410, 117) in
  let w11 = ints_set(w10, 411, 103) in
  let w12 = ints_set(w11, 412, 13) in
  let w13 = ints_set(w12, 413, 10) in
  let w14 = ints_set(w13, 414, 114) in
  let w15 = ints_set(w14, 415, 101) in
  let w16 = ints_set(w15, 416, 109) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 109) in
  let w19 = ints_set(w18, 419, 98) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 61) in
  let w24 = ints_set(w23, 424, 32) in
  let w25 = ints_set(w24, 425, 56) in
  let w26 = ints_set(w25, 426, 13) in
  let w27 = ints_set(w26, 427, 10) in
  let w28 = ints_set(w27, 428, 114) in
  let w29 = ints_set(w28, 429, 101) in
  let w30 = ints_set(w29, 430, 116) in
  let w31 = ints_set(w30, 431, 114) in
  let w32 = ints_set(w31, 432, 121) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 61) in
  let w35 = ints_set(w34, 435, 32) in
  let w36 = ints_set(w35, 436, 50) in
  let w37 = ints_set(w36, 437, 13) in
  let w38 = ints_set(w37, 438, 10) in
  let w39 = ints_set(w38, 439, 102) in
  let w40 = ints_set(w39, 440, 105) in
  let w41 = ints_set(w40, 441, 108) in
  let w42 = ints_set(w41, 442, 101) in
  let w43 = ints_set(w42, 443, 32) in
  let w44 = ints_set(w43, 444, 61) in
  let w45 = ints_set(w44, 445, 32) in
  let w46 = ints_set(w45, 446, 47) in
  let w47 = ints_set(w46, 447, 101) in
  let w48 = ints_set(w47, 448, 116) in
  let w49 = ints_set(w48, 449, 99) in
  let w50 = ints_set(w49, 450, 47) in
  let w51 = ints_set(w50, 451, 115) in
  let w52 = ints_set(w51, 452, 101) in
  let w53 = ints_set(w52, 453, 99) in
  let w54 = ints_set(w53, 454, 117) in
  let w55 = ints_set(w54, 455, 114) in
  let w56 = ints_set(w55, 456, 105) in
  let w57 = ints_set(w56, 457, 116) in
  let w58 = ints_set(w57, 458, 121) in
  let w59 = ints_set(w58, 459, 47) in
  let w60 = ints_set(w59, 460, 111) in
  let w61 = ints_set(w60, 461, 112) in
  let w62 = ints_set(w61, 462, 97) in
  let w63 = ints_set(w62, 463, 115) in
  let w64 = ints_set(w63, 464, 115) in
  let w65 = ints_set(w64, 465, 119) in
  let w66 = ints_set(w65, 466, 100) in
  let w67 = ints_set(w66, 467, 13) in
  let w68 = ints_set(w67, 468, 10) in
  let r = run_validate(w68, 69) in
  record_result(r, 20, 0);

// test_21: empty (len=0, exp_err=5)
fn test_21(s: ints) -> ints =
  let r = run_validate(s, 0) in
  record_result(r, 21, 5);

// test_22: ws_only (len=9, exp_err=5)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 10) in
  let w7 = ints_set(w6, 407, 9) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 22, 5);

// test_23: comment_only (len=24, exp_err=5)
fn test_23(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 99) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 109) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 110) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 49) in
  let w11 = ints_set(w10, 411, 10) in
  let w12 = ints_set(w11, 412, 35) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 111) in
  let w16 = ints_set(w15, 416, 109) in
  let w17 = ints_set(w16, 417, 109) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 116) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 23, 5);

// test_24: unknown_key_kv (len=10, exp_err=8)
fn test_24(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 32) in
  let w4 = ints_set(w3, 404, 61) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 98) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 24, 8);

// test_25: unknown_key_flag (len=8, exp_err=8)
fn test_25(s: ints) -> ints =
  let w0 = ints_set(s, 400, 117) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 107) in
  let w3 = ints_set(w2, 403, 110) in
  let w4 = ints_set(w3, 404, 111) in
  let w5 = ints_set(w4, 405, 119) in
  let w6 = ints_set(w5, 406, 110) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 25, 8);

// test_26: unknown_key_upper (len=13, exp_err=8)
fn test_26(s: ints) -> ints =
  let w0 = ints_set(s, 400, 82) in
  let w1 = ints_set(w0, 401, 69) in
  let w2 = ints_set(w1, 402, 77) in
  let w3 = ints_set(w2, 403, 69) in
  let w4 = ints_set(w3, 404, 77) in
  let w5 = ints_set(w4, 405, 66) in
  let w6 = ints_set(w5, 406, 69) in
  let w7 = ints_set(w6, 407, 82) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 53) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 26, 8);

// test_27: eq_at_start (len=4, exp_err=8)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 61) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 53) in
  let w3 = ints_set(w2, 403, 10) in
  let r = run_validate(w3, 4) in
  record_result(r, 27, 8);

// test_28: remember_no_eq_lf (len=9, exp_err=3)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 28, 3);

// test_29: retry_no_eq_eof (len=5, exp_err=3)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let r = run_validate(w4, 5) in
  record_result(r, 29, 3);

// test_30: file_no_eq_crlf (len=6, exp_err=3)
fn test_30(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 13) in
  let w5 = ints_set(w4, 405, 10) in
  let r = run_validate(w5, 6) in
  record_result(r, 30, 3);

// test_31: remember_empty_val (len=11, exp_err=3)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 31, 3);

// test_32: file_empty_val_ws (len=11, exp_err=3)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 9) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 32, 3);

// test_33: retry_empty_val_eof (len=6, exp_err=3)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let w5 = ints_set(w4, 405, 61) in
  let r = run_validate(w5, 6) in
  record_result(r, 33, 3);

// test_34: flag_debug_eq (len=10, exp_err=4)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 49) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 34, 4);

// test_35: flag_enforce_eq (len=22, exp_err=4)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 101) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 99) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 102) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 95) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 111) in
  let w15 = ints_set(w14, 415, 116) in
  let w16 = ints_set(w15, 416, 61) in
  let w17 = ints_set(w16, 417, 116) in
  let w18 = ints_set(w17, 418, 114) in
  let w19 = ints_set(w18, 419, 117) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 35, 4);

// test_36: flag_trailing_tok (len=12, exp_err=4)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 120) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 36, 4);

// test_37: remember_alpha (len=16, exp_err=4)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 102) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 118) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 37, 4);

// test_38: remember_neg (len=14, exp_err=4)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 38, 4);

// test_39: retry_trailing_tok (len=16, exp_err=4)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 51) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 120) in
  let w12 = ints_set(w11, 412, 116) in
  let w13 = ints_set(w12, 413, 114) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 39, 4);

// test_40: file_trailing_tok (len=26, exp_err=4)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 99) in
  let w11 = ints_set(w10, 411, 47) in
  let w12 = ints_set(w11, 412, 111) in
  let w13 = ints_set(w12, 413, 112) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 115) in
  let w16 = ints_set(w15, 416, 115) in
  let w17 = ints_set(w16, 417, 119) in
  let w18 = ints_set(w17, 418, 100) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 120) in
  let w22 = ints_set(w21, 422, 116) in
  let w23 = ints_set(w22, 423, 114) in
  let w24 = ints_set(w23, 424, 97) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 40, 4);

// test_41: dup_remember (len=26, exp_err=6)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 53) in
  let w12 = ints_set(w11, 412, 10) in
  let w13 = ints_set(w12, 413, 114) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 109) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 109) in
  let w18 = ints_set(w17, 418, 98) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 114) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 61) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 56) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 41, 6);

// test_42: dup_flag (len=22, exp_err=6)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 114) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 121) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 61) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 50) in
  let w15 = ints_set(w14, 415, 10) in
  let w16 = ints_set(w15, 416, 100) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 98) in
  let w19 = ints_set(w18, 419, 117) in
  let w20 = ints_set(w19, 420, 103) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 42, 6);

// test_43: dup_after_comment (len=40, exp_err=6)
fn test_43(s: ints) -> ints =
  let w0 = ints_set(s, 400, 101) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 99) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 102) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 95) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 111) in
  let w15 = ints_set(w14, 415, 116) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 35) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 109) in
  let w20 = ints_set(w19, 420, 105) in
  let w21 = ints_set(w20, 421, 100) in
  let w22 = ints_set(w21, 422, 10) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 110) in
  let w25 = ints_set(w24, 425, 102) in
  let w26 = ints_set(w25, 426, 111) in
  let w27 = ints_set(w26, 427, 114) in
  let w28 = ints_set(w27, 428, 99) in
  let w29 = ints_set(w28, 429, 101) in
  let w30 = ints_set(w29, 430, 95) in
  let w31 = ints_set(w30, 431, 102) in
  let w32 = ints_set(w31, 432, 111) in
  let w33 = ints_set(w32, 433, 114) in
  let w34 = ints_set(w33, 434, 95) in
  let w35 = ints_set(w34, 435, 114) in
  let w36 = ints_set(w35, 436, 111) in
  let w37 = ints_set(w36, 437, 111) in
  let w38 = ints_set(w37, 438, 116) in
  let w39 = ints_set(w38, 439, 10) in
  let r = run_validate(w39, 40) in
  record_result(r, 43, 6);

// test_44: dup_crlf_vs_lf (len=21, exp_err=6)
fn test_44(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 13) in
  let w10 = ints_set(w9, 410, 10) in
  let w11 = ints_set(w10, 411, 102) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 61) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 47) in
  let w19 = ints_set(w18, 419, 98) in
  let w20 = ints_set(w19, 420, 10) in
  let r = run_validate(w20, 21) in
  record_result(r, 44, 6);

// test_45: dup_eof (len=19, exp_err=6)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 121) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 49) in
  let w9 = ints_set(w8, 409, 10) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 116) in
  let w13 = ints_set(w12, 413, 114) in
  let w14 = ints_set(w13, 414, 121) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 61) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 50) in
  let r = run_validate(w18, 19) in
  record_result(r, 45, 6);

// test_46: bare_cr_mid (len=19, exp_err=2)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 114) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 109) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 98) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 114) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 61) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 53) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 46, 2);

// test_47: ctl_nul (len=14, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 114) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 98) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 53) in
  let w12 = ints_set(w11, 412, 0) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1347897411) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1347897411) in
  let t0 = test_0(s5) in
  let t1 = test_1(t0) in
  let t2 = test_2(t1) in
  let t3 = test_3(t2) in
  let t4 = test_4(t3) in
  let t5 = test_5(t4) in
  let t6 = test_6(t5) in
  let t7 = test_7(t6) in
  let t8 = test_8(t7) in
  let t9 = test_9(t8) in
  let t10 = test_10(t9) in
  let t11 = test_11(t10) in
  let t12 = test_12(t11) in
  let t13 = test_13(t12) in
  let t14 = test_14(t13) in
  let t15 = test_15(t14) in
  let t16 = test_16(t15) in
  let t17 = test_17(t16) in
  let t18 = test_18(t17) in
  let t19 = test_19(t18) in
  let t20 = test_20(t19) in
  let t21 = test_21(t20) in
  let t22 = test_22(t21) in
  let t23 = test_23(t22) in
  let t24 = test_24(t23) in
  let t25 = test_25(t24) in
  let t26 = test_26(t25) in
  let t27 = test_27(t26) in
  let t28 = test_28(t27) in
  let t29 = test_29(t28) in
  let t30 = test_30(t29) in
  let t31 = test_31(t30) in
  let t32 = test_32(t31) in
  let t33 = test_33(t32) in
  let t34 = test_34(t33) in
  let t35 = test_35(t34) in
  let t36 = test_36(t35) in
  let t37 = test_37(t36) in
  let t38 = test_38(t37) in
  let t39 = test_39(t38) in
  let t40 = test_40(t39) in
  let t41 = test_41(t40) in
  let t42 = test_42(t41) in
  let t43 = test_43(t42) in
  let t44 = test_44(t43) in
  let t45 = test_45(t44) in
  let t46 = test_46(t45) in
  let t47 = test_47(t46) in
  let pass_n = ints_get(t47, 1, 0) in
  let fail_n = ints_get(t47, 2, 0) in
  let all_ok = band(pass_n == 48 ? 1 : 0, fail_n == 0 ? 1 : 0) in
  ints_set(t47, 4, all_ok);
