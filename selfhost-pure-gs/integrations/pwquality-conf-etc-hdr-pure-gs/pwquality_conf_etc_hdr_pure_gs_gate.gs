// pwquality-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM pwquality.conf(5) (/etc/security/pwquality.conf).
//
// Allowlisted keys (12, all signed integer KEY=VALUE):
//   difok, minlen, dcredit, ucredit, lcredit, ocredit,
//   minclass, maxrepeat, maxclassrepeat, gecoscheck, dictcheck, usercheck
// Supports '#' full-line comments, blank lines, LF/CRLF, duplicate key rejection via staged
// pending key-bit slot -> seen bitmask, bare CR rejection, control/DEL rejection, >4096 rejection.
//
// MAGIC = 0x50575143 ("PWQC") = 1347899715
// Output ABI (s:ints, nw=8192):
//   s[0] = 1347899715 ("PWQC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1347899715)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_minus(b: int) -> int = b == 45 ? 1 : 0;
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn key_bit(h1: int, h2: int) -> int =
  band(h1 == 275546 ? 1 : 0, h2 == 840172 ? 1 : 0) == 1 ? 1 :
  band(h1 == 438856 ? 1 : 0, h2 == 940037 ? 1 : 0) == 1 ? 2 :
  band(h1 == 805477 ? 1 : 0, h2 == 712525 ? 1 : 0) == 1 ? 4 :
  band(h1 == 322790 ? 1 : 0, h2 == 13565 ? 1 : 0) == 1 ? 8 :
  band(h1 == 813625 ? 1 : 0, h2 == 677730 ? 1 : 0) == 1 ? 16 :
  band(h1 == 316679 ? 1 : 0, h2 == 789686 ? 1 : 0) == 1 ? 32 :
  band(h1 == 627412 ? 1 : 0, h2 == 559024 ? 1 : 0) == 1 ? 64 :
  band(h1 == 611630 ? 1 : 0, h2 == 789148 ? 1 : 0) == 1 ? 128 :
  band(h1 == 172196 ? 1 : 0, h2 == 507037 ? 1 : 0) == 1 ? 256 :
  band(h1 == 51195 ? 1 : 0, h2 == 82851 ? 1 : 0) == 1 ? 512 :
  band(h1 == 206667 ? 1 : 0, h2 == 275775 ? 1 : 0) == 1 ? 1024 :
  band(h1 == 405493 ? 1 : 0, h2 == 679714 ? 1 : 0) == 1 ? 2048 :
  0;

fn has_bit(mask: int, bit: int) -> int = bit > 0 ? ((mask / bit) % 2) : 0;

// ph:
//  0 = line start / leading ws
//  1 = inside key
//  2 = ws after key (expecting '=')
//  3 = saw '=', expecting '-' or digit
//  4 = saw '-' (expecting at least one digit)
//  5 = inside integer digits
//  6 = ws after value (only ws or EOL allowed)
//  7 = '#' comment until EOL
//  8 = saw CR (expecting LF)

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let prev_ph = ints_get(s, 12, 0) in
  let seen0 = ints_get(s, 13, 0) in
  let pbit0 = ints_get(s, 14, 0) in
  let kh1_0 = ints_get(s, 15, 17) in
  let kh2_0 = ints_get(s, 16, 37) in
  let rc0 = ints_get(s, 17, 0) in
  let b = ints_get(s, 400 + idx, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_hash = b == 35 ? 1 : 0 in
  let is_eq = b == 61 ? 1 : 0 in
  let dig = is_digit(b) in
  let mns = is_minus(b) in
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
  let eol_ph = ph0 == 8 ? prev_ph : ph0 in
  let err_ctl = ctl == 1 ? 1 : 0 in
  let err_cr = band(ph0 == 8 ? 1 : 0, bnot(is_lf)) == 1 ? 2 : 0 in
  let err_eq_start = band(ph0 == 0 ? 1 : 0, is_eq) == 1 ? 8 : 0 in
  let err_unk = band(exit_key, rbit == 0 ? 1 : 0) == 1 ? 8 : 0 in
  let err_dup = band(band(exit_key, rbit > 0 ? 1 : 0), has_bit(seen0, rbit)) == 1 ? 6 : 0 in
  let err_after_key = band(band(ph0 == 2 ? 1 : 0, non_sep), bnot(is_eq)) == 1 ? 4 : 0 in
  let err_val_start = band(band(ph0 == 3 ? 1 : 0, non_sep), bnot(bor(dig, mns))) == 1 ? 4 : 0 in
  let err_after_minus = band(ph0 == 4 ? 1 : 0, bnot(dig)) == 1 ? 4 : 0 in
  let err_in_val = band(band(ph0 == 5 ? 1 : 0, non_sep), bnot(dig)) == 1 ? 4 : 0 in
  let err_after_val = band(ph0 == 6 ? 1 : 0, non_sep) == 1 ? 4 : 0 in
  let err_eol_miss = band(is_lf, bor(eol_ph == 1 ? 1 : 0, bor(eol_ph == 2 ? 1 : 0, bor(eol_ph == 3 ? 1 : 0, eol_ph == 4 ? 1 : 0)))) == 1 ? 3 : 0 in
  let ne = err_ctl > 0 ? err_ctl :
    (err_cr > 0 ? err_cr :
    (err_eq_start > 0 ? err_eq_start :
    (err_unk > 0 ? err_unk :
    (err_dup > 0 ? err_dup :
    (err_after_key > 0 ? err_after_key :
    (err_val_start > 0 ? err_val_start :
    (err_after_minus > 0 ? err_after_minus :
    (err_in_val > 0 ? err_in_val :
    (err_after_val > 0 ? err_after_val :
    (err_eol_miss > 0 ? err_eol_miss : 0)))))))))) in
  let err_fin = band(active, ne > 0 ? 1 : 0) == 1 ? ne : err0 in
  let nph_raw =
    ph0 == 8 ? 0 :
    is_cr == 1 ? 8 :
    is_lf == 1 ? 0 :
    ph0 == 7 ? 7 :
    ph0 == 0 ? (ws == 1 ? 0 : (is_hash == 1 ? 7 : 1)) :
    ph0 == 1 ? (ws == 1 ? 2 : (is_eq == 1 ? 3 : 1)) :
    ph0 == 2 ? (ws == 1 ? 2 : (is_eq == 1 ? 3 : 2)) :
    ph0 == 3 ? (ws == 1 ? 3 : (mns == 1 ? 4 : 5)) :
    ph0 == 4 ? 5 :
    ph0 == 5 ? (ws == 1 ? 6 : 5) :
    ph0 == 6 ? 6 : 7 in
  let nph = active == 1 ? nph_raw : ph0 in
  let nprev = band(active, is_cr) == 1 ? ph0 : prev_ph in
  let rule_eol = bor(eol_ph == 5 ? 1 : 0, eol_ph == 6 ? 1 : 0) in
  let do_flush = band(band(active, err_fin == 0 ? 1 : 0), band(is_lf, rule_eol)) in
  let seen_fin = do_flush == 1 ? (seen0 + rbit) : seen0 in
  let rc_fin = do_flush == 1 ? (rc0 + 1) : rc0 in
  let pbit_fin = active == 1 ? (is_lf == 1 ? 0 : rbit) : pbit0 in
  let kh1_fin = active == 1 ? (is_lf == 1 ? 17 : kh1_new) : kh1_0 in
  let kh2_fin = active == 1 ? (is_lf == 1 ? 37 : kh2_new) : kh2_0 in
  let s1 = ints_set(s, 10, err_fin) in
  let s2 = ints_set(s1, 11, nph) in
  let s3 = ints_set(s2, 12, nprev) in
  let s4 = ints_set(s3, 13, seen_fin) in
  let s5 = ints_set(s4, 14, pbit_fin) in
  let s6 = ints_set(s5, 15, kh1_fin) in
  let s7 = ints_set(s6, 16, kh2_fin) in
  ints_set(s7, 17, rc_fin);

fn finalize(s: ints, n: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let seen0 = ints_get(s, 13, 0) in
  let pbit0 = ints_get(s, 14, 0) in
  let kh1_0 = ints_get(s, 15, 17) in
  let kh2_0 = ints_get(s, 16, 37) in
  let rc0 = ints_get(s, 17, 0) in
  let eof_cr = ph0 == 8 ? 1 : 0 in
  let eof_in_key = ph0 == 1 ? 1 : 0 in
  let rbit = eof_in_key == 1 ? key_bit(kh1_0, kh2_0) : pbit0 in
  let eof_unk = band(eof_in_key, rbit == 0 ? 1 : 0) in
  let eof_dup = band(band(eof_in_key, rbit > 0 ? 1 : 0), has_bit(seen0, rbit)) in
  let eof_miss = bor(ph0 == 1 ? 1 : 0, bor(ph0 == 2 ? 1 : 0, bor(ph0 == 3 ? 1 : 0, ph0 == 4 ? 1 : 0))) in
  let eof_ok_rule = bor(ph0 == 5 ? 1 : 0, ph0 == 6 ? 1 : 0) in
  let nrc = band(err0 == 0 ? 1 : 0, eof_ok_rule) == 1 ? (rc0 + 1) : rc0 in
  let err_eof = err0 > 0 ? err0 :
    (n > 4096 ? 7 :
    (eof_cr == 1 ? 2 :
    (eof_unk == 1 ? 8 :
    (eof_dup == 1 ? 6 :
    (eof_miss == 1 ? 3 :
    (nrc == 0 ? 5 : 0)))))) in
  let s1 = ints_set(s, 10, err_eof) in
  ints_set(s1, 17, nrc);

fn reset_state(s: ints) -> ints =
  let s1 = ints_set(s, 10, 0) in
  let s2 = ints_set(s1, 11, 0) in
  let s3 = ints_set(s2, 12, 0) in
  let s4 = ints_set(s3, 13, 0) in
  let s5 = ints_set(s4, 14, 0) in
  let s6 = ints_set(s5, 15, 17) in
  let s7 = ints_set(s6, 16, 37) in
  ints_set(s7, 17, 0);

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

// test_0: difok (len=10, exp_err=0)
fn test_0(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 107) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 53) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 0, 0);

// test_1: minlen (len=12, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 50) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 1, 0);

// test_2: dcredit_neg (len=13, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 2, 0);

// test_3: ucredit_neg (len=13, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 117) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 3, 0);

// test_4: lcredit_neg (len=13, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 108) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 4, 0);

// test_5: ocredit_neg (len=13, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 111) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 5, 0);

// test_6: dcredit_pos (len=12, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 49) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 6, 0);

// test_7: minclass (len=13, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 115) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 51) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 7, 0);

// test_8: maxrepeat (len=14, exp_err=0)
fn test_8(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 120) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 112) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 61) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 51) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 8, 0);

// test_9: maxclassrepeat (len=19, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 120) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 115) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 112) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 61) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 52) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 9, 0);

// test_10: gecoscheck (len=15, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 103) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 99) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 115) in
  let w5 = ints_set(w4, 405, 99) in
  let w6 = ints_set(w5, 406, 104) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 107) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 61) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 49) in
  let w14 = ints_set(w13, 414, 10) in
  let r = run_validate(w14, 15) in
  record_result(r, 10, 0);

// test_11: dictcheck (len=14, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 99) in
  let w3 = ints_set(w2, 403, 116) in
  let w4 = ints_set(w3, 404, 99) in
  let w5 = ints_set(w4, 405, 104) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 107) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 61) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 11, 0);

// test_12: usercheck (len=14, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 117) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 101) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 99) in
  let w5 = ints_set(w4, 405, 104) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 107) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 61) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 12, 0);

// test_13: no_spaces_around_eq (len=10, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 49) in
  let w8 = ints_set(w7, 408, 52) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 13, 0);

// test_14: no_trailing_lf (len=9, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 107) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 51) in
  let r = run_validate(w8, 9) in
  record_result(r, 14, 0);

// test_15: crlf_line (len=13, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 13) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 15, 0);

// test_16: comment_and_kv (len=44, exp_err=0)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 119) in
  let w4 = ints_set(w3, 404, 113) in
  let w5 = ints_set(w4, 405, 117) in
  let w6 = ints_set(w5, 406, 97) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 121) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 99) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 102) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 103) in
  let w18 = ints_set(w17, 418, 10) in
  let w19 = ints_set(w18, 419, 109) in
  let w20 = ints_set(w19, 420, 105) in
  let w21 = ints_set(w20, 421, 110) in
  let w22 = ints_set(w21, 422, 108) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 110) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 61) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 49) in
  let w29 = ints_set(w28, 429, 50) in
  let w30 = ints_set(w29, 430, 10) in
  let w31 = ints_set(w30, 431, 100) in
  let w32 = ints_set(w31, 432, 99) in
  let w33 = ints_set(w32, 433, 114) in
  let w34 = ints_set(w33, 434, 101) in
  let w35 = ints_set(w34, 435, 100) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 116) in
  let w38 = ints_set(w37, 438, 32) in
  let w39 = ints_set(w38, 439, 61) in
  let w40 = ints_set(w39, 440, 32) in
  let w41 = ints_set(w40, 441, 45) in
  let w42 = ints_set(w41, 442, 49) in
  let w43 = ints_set(w42, 443, 10) in
  let r = run_validate(w43, 44) in
  record_result(r, 16, 0);

// test_17: blank_lines_and_tabs (len=34, exp_err=0)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 10) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 9) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 110) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 9) in
  let w14 = ints_set(w13, 414, 61) in
  let w15 = ints_set(w14, 415, 9) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 54) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 10) in
  let w21 = ints_set(w20, 421, 9) in
  let w22 = ints_set(w21, 422, 100) in
  let w23 = ints_set(w22, 423, 105) in
  let w24 = ints_set(w23, 424, 102) in
  let w25 = ints_set(w24, 425, 111) in
  let w26 = ints_set(w25, 426, 107) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 61) in
  let w29 = ints_set(w28, 429, 32) in
  let w30 = ints_set(w29, 430, 52) in
  let w31 = ints_set(w30, 431, 9) in
  let w32 = ints_set(w31, 432, 10) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 17, 0);

// test_18: all_12_keys (len=163, exp_err=0)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 107) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 51) in
  let w9 = ints_set(w8, 409, 10) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 110) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 61) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 50) in
  let w21 = ints_set(w20, 421, 10) in
  let w22 = ints_set(w21, 422, 100) in
  let w23 = ints_set(w22, 423, 99) in
  let w24 = ints_set(w23, 424, 114) in
  let w25 = ints_set(w24, 425, 101) in
  let w26 = ints_set(w25, 426, 100) in
  let w27 = ints_set(w26, 427, 105) in
  let w28 = ints_set(w27, 428, 116) in
  let w29 = ints_set(w28, 429, 32) in
  let w30 = ints_set(w29, 430, 61) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 45) in
  let w33 = ints_set(w32, 433, 49) in
  let w34 = ints_set(w33, 434, 10) in
  let w35 = ints_set(w34, 435, 117) in
  let w36 = ints_set(w35, 436, 99) in
  let w37 = ints_set(w36, 437, 114) in
  let w38 = ints_set(w37, 438, 101) in
  let w39 = ints_set(w38, 439, 100) in
  let w40 = ints_set(w39, 440, 105) in
  let w41 = ints_set(w40, 441, 116) in
  let w42 = ints_set(w41, 442, 32) in
  let w43 = ints_set(w42, 443, 61) in
  let w44 = ints_set(w43, 444, 32) in
  let w45 = ints_set(w44, 445, 45) in
  let w46 = ints_set(w45, 446, 49) in
  let w47 = ints_set(w46, 447, 10) in
  let w48 = ints_set(w47, 448, 108) in
  let w49 = ints_set(w48, 449, 99) in
  let w50 = ints_set(w49, 450, 114) in
  let w51 = ints_set(w50, 451, 101) in
  let w52 = ints_set(w51, 452, 100) in
  let w53 = ints_set(w52, 453, 105) in
  let w54 = ints_set(w53, 454, 116) in
  let w55 = ints_set(w54, 455, 32) in
  let w56 = ints_set(w55, 456, 61) in
  let w57 = ints_set(w56, 457, 32) in
  let w58 = ints_set(w57, 458, 45) in
  let w59 = ints_set(w58, 459, 49) in
  let w60 = ints_set(w59, 460, 10) in
  let w61 = ints_set(w60, 461, 111) in
  let w62 = ints_set(w61, 462, 99) in
  let w63 = ints_set(w62, 463, 114) in
  let w64 = ints_set(w63, 464, 101) in
  let w65 = ints_set(w64, 465, 100) in
  let w66 = ints_set(w65, 466, 105) in
  let w67 = ints_set(w66, 467, 116) in
  let w68 = ints_set(w67, 468, 32) in
  let w69 = ints_set(w68, 469, 61) in
  let w70 = ints_set(w69, 470, 32) in
  let w71 = ints_set(w70, 471, 45) in
  let w72 = ints_set(w71, 472, 49) in
  let w73 = ints_set(w72, 473, 10) in
  let w74 = ints_set(w73, 474, 109) in
  let w75 = ints_set(w74, 475, 105) in
  let w76 = ints_set(w75, 476, 110) in
  let w77 = ints_set(w76, 477, 99) in
  let w78 = ints_set(w77, 478, 108) in
  let w79 = ints_set(w78, 479, 97) in
  let w80 = ints_set(w79, 480, 115) in
  let w81 = ints_set(w80, 481, 115) in
  let w82 = ints_set(w81, 482, 32) in
  let w83 = ints_set(w82, 483, 61) in
  let w84 = ints_set(w83, 484, 32) in
  let w85 = ints_set(w84, 485, 51) in
  let w86 = ints_set(w85, 486, 10) in
  let w87 = ints_set(w86, 487, 109) in
  let w88 = ints_set(w87, 488, 97) in
  let w89 = ints_set(w88, 489, 120) in
  let w90 = ints_set(w89, 490, 114) in
  let w91 = ints_set(w90, 491, 101) in
  let w92 = ints_set(w91, 492, 112) in
  let w93 = ints_set(w92, 493, 101) in
  let w94 = ints_set(w93, 494, 97) in
  let w95 = ints_set(w94, 495, 116) in
  let w96 = ints_set(w95, 496, 32) in
  let w97 = ints_set(w96, 497, 61) in
  let w98 = ints_set(w97, 498, 32) in
  let w99 = ints_set(w98, 499, 50) in
  let w100 = ints_set(w99, 500, 10) in
  let w101 = ints_set(w100, 501, 109) in
  let w102 = ints_set(w101, 502, 97) in
  let w103 = ints_set(w102, 503, 120) in
  let w104 = ints_set(w103, 504, 99) in
  let w105 = ints_set(w104, 505, 108) in
  let w106 = ints_set(w105, 506, 97) in
  let w107 = ints_set(w106, 507, 115) in
  let w108 = ints_set(w107, 508, 115) in
  let w109 = ints_set(w108, 509, 114) in
  let w110 = ints_set(w109, 510, 101) in
  let w111 = ints_set(w110, 511, 112) in
  let w112 = ints_set(w111, 512, 101) in
  let w113 = ints_set(w112, 513, 97) in
  let w114 = ints_set(w113, 514, 116) in
  let w115 = ints_set(w114, 515, 32) in
  let w116 = ints_set(w115, 516, 61) in
  let w117 = ints_set(w116, 517, 32) in
  let w118 = ints_set(w117, 518, 51) in
  let w119 = ints_set(w118, 519, 10) in
  let w120 = ints_set(w119, 520, 103) in
  let w121 = ints_set(w120, 521, 101) in
  let w122 = ints_set(w121, 522, 99) in
  let w123 = ints_set(w122, 523, 111) in
  let w124 = ints_set(w123, 524, 115) in
  let w125 = ints_set(w124, 525, 99) in
  let w126 = ints_set(w125, 526, 104) in
  let w127 = ints_set(w126, 527, 101) in
  let w128 = ints_set(w127, 528, 99) in
  let w129 = ints_set(w128, 529, 107) in
  let w130 = ints_set(w129, 530, 32) in
  let w131 = ints_set(w130, 531, 61) in
  let w132 = ints_set(w131, 532, 32) in
  let w133 = ints_set(w132, 533, 49) in
  let w134 = ints_set(w133, 534, 10) in
  let w135 = ints_set(w134, 535, 100) in
  let w136 = ints_set(w135, 536, 105) in
  let w137 = ints_set(w136, 537, 99) in
  let w138 = ints_set(w137, 538, 116) in
  let w139 = ints_set(w138, 539, 99) in
  let w140 = ints_set(w139, 540, 104) in
  let w141 = ints_set(w140, 541, 101) in
  let w142 = ints_set(w141, 542, 99) in
  let w143 = ints_set(w142, 543, 107) in
  let w144 = ints_set(w143, 544, 32) in
  let w145 = ints_set(w144, 545, 61) in
  let w146 = ints_set(w145, 546, 32) in
  let w147 = ints_set(w146, 547, 49) in
  let w148 = ints_set(w147, 548, 10) in
  let w149 = ints_set(w148, 549, 117) in
  let w150 = ints_set(w149, 550, 115) in
  let w151 = ints_set(w150, 551, 101) in
  let w152 = ints_set(w151, 552, 114) in
  let w153 = ints_set(w152, 553, 99) in
  let w154 = ints_set(w153, 554, 104) in
  let w155 = ints_set(w154, 555, 101) in
  let w156 = ints_set(w155, 556, 99) in
  let w157 = ints_set(w156, 557, 107) in
  let w158 = ints_set(w157, 558, 32) in
  let w159 = ints_set(w158, 559, 61) in
  let w160 = ints_set(w159, 560, 32) in
  let w161 = ints_set(w160, 561, 49) in
  let w162 = ints_set(w161, 562, 10) in
  let r = run_validate(w162, 163) in
  record_result(r, 18, 0);

// test_19: crlf_mixed_comments (len=56, exp_err=0)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 100) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 10) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 110) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 61) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 13) in
  let w19 = ints_set(w18, 419, 10) in
  let w20 = ints_set(w19, 420, 35) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 109) in
  let w23 = ints_set(w22, 423, 105) in
  let w24 = ints_set(w23, 424, 100) in
  let w25 = ints_set(w24, 425, 13) in
  let w26 = ints_set(w25, 426, 10) in
  let w27 = ints_set(w26, 427, 109) in
  let w28 = ints_set(w27, 428, 97) in
  let w29 = ints_set(w28, 429, 120) in
  let w30 = ints_set(w29, 430, 114) in
  let w31 = ints_set(w30, 431, 101) in
  let w32 = ints_set(w31, 432, 112) in
  let w33 = ints_set(w32, 433, 101) in
  let w34 = ints_set(w33, 434, 97) in
  let w35 = ints_set(w34, 435, 116) in
  let w36 = ints_set(w35, 436, 32) in
  let w37 = ints_set(w36, 437, 61) in
  let w38 = ints_set(w37, 438, 32) in
  let w39 = ints_set(w38, 439, 51) in
  let w40 = ints_set(w39, 440, 13) in
  let w41 = ints_set(w40, 441, 10) in
  let w42 = ints_set(w41, 442, 117) in
  let w43 = ints_set(w42, 443, 115) in
  let w44 = ints_set(w43, 444, 101) in
  let w45 = ints_set(w44, 445, 114) in
  let w46 = ints_set(w45, 446, 99) in
  let w47 = ints_set(w46, 447, 104) in
  let w48 = ints_set(w47, 448, 101) in
  let w49 = ints_set(w48, 449, 99) in
  let w50 = ints_set(w49, 450, 107) in
  let w51 = ints_set(w50, 451, 32) in
  let w52 = ints_set(w51, 452, 61) in
  let w53 = ints_set(w52, 453, 32) in
  let w54 = ints_set(w53, 454, 49) in
  let w55 = ints_set(w54, 455, 10) in
  let r = run_validate(w55, 56) in
  record_result(r, 19, 0);

// test_20: trailing_comment_line (len=17, exp_err=0)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 56) in
  let w10 = ints_set(w9, 410, 10) in
  let w11 = ints_set(w10, 411, 35) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 100) in
  let w16 = ints_set(w15, 416, 10) in
  let r = run_validate(w16, 17) in
  record_result(r, 20, 0);

// test_21: leading_ws (len=20, exp_err=0)
fn test_21(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 110) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 108) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 115) in
  let w11 = ints_set(w10, 411, 115) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 61) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 52) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 21, 0);

// test_22: zero_value (len=14, exp_err=0)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 120) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 112) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 61) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 22, 0);

// test_23: empty (len=0, exp_err=5)
fn test_23(s: ints) -> ints =
  let r = run_validate(s, 0) in
  record_result(r, 23, 5);

// test_24: ws_only (len=9, exp_err=5)
fn test_24(s: ints) -> ints =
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
  record_result(r, 24, 5);

// test_25: comment_only (len=24, exp_err=5)
fn test_25(s: ints) -> ints =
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
  record_result(r, 25, 5);

// test_26: unknown_key (len=8, exp_err=8)
fn test_26(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 32) in
  let w4 = ints_set(w3, 404, 61) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 49) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 26, 8);

// test_27: unknown_key_upper (len=12, exp_err=8)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 77) in
  let w1 = ints_set(w0, 401, 73) in
  let w2 = ints_set(w1, 402, 78) in
  let w3 = ints_set(w2, 403, 76) in
  let w4 = ints_set(w3, 404, 69) in
  let w5 = ints_set(w4, 405, 78) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 50) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 27, 8);

// test_28: unknown_key_no_eq (len=7, exp_err=8)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 98) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 100) in
  let w3 = ints_set(w2, 403, 107) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 121) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 28, 8);

// test_29: eq_at_start (len=5, exp_err=8)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 61) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 49) in
  let w3 = ints_set(w2, 403, 50) in
  let w4 = ints_set(w3, 404, 10) in
  let r = run_validate(w4, 5) in
  record_result(r, 29, 8);

// test_30: missing_eq_lf (len=7, exp_err=3)
fn test_30(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 30, 3);

// test_31: missing_eq_eof (len=5, exp_err=3)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 107) in
  let r = run_validate(w4, 5) in
  record_result(r, 31, 3);

// test_32: missing_eq_crlf (len=10, exp_err=3)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 115) in
  let w8 = ints_set(w7, 408, 13) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 32, 3);

// test_33: empty_val (len=9, exp_err=3)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 33, 3);

// test_34: empty_val_ws (len=14, exp_err=3)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 9) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 34, 3);

// test_35: empty_val_eof (len=10, exp_err=3)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 120) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 112) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 61) in
  let r = run_validate(w9, 10) in
  record_result(r, 35, 3);

// test_36: alpha_val (len=13, exp_err=4)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 98) in
  let w11 = ints_set(w10, 411, 99) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 36, 4);

// test_37: minus_only_val (len=12, exp_err=4)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 37, 4);

// test_38: double_minus (len=14, exp_err=4)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 38, 4);

// test_39: trailing_tok_after_val (len=18, exp_err=4)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 50) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 120) in
  let w14 = ints_set(w13, 414, 116) in
  let w15 = ints_set(w14, 415, 114) in
  let w16 = ints_set(w15, 416, 97) in
  let w17 = ints_set(w16, 417, 10) in
  let r = run_validate(w17, 18) in
  record_result(r, 39, 4);

// test_40: no_eq_trailing_tok (len=10, exp_err=4)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 49) in
  let w8 = ints_set(w7, 408, 50) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 40, 4);

// test_41: extra_eq_in_val (len=15, exp_err=4)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 50) in
  let w11 = ints_set(w10, 411, 61) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 52) in
  let w14 = ints_set(w13, 414, 10) in
  let r = run_validate(w14, 15) in
  record_result(r, 41, 4);

// test_42: dup_exact (len=24, exp_err=6)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 10) in
  let w12 = ints_set(w11, 412, 109) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 108) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 110) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 61) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 49) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 42, 6);

// test_43: dup_after_comment (len=32, exp_err=6)
fn test_43(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 114) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 45) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 10) in
  let w13 = ints_set(w12, 413, 35) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 109) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 100) in
  let w18 = ints_set(w17, 418, 10) in
  let w19 = ints_set(w18, 419, 100) in
  let w20 = ints_set(w19, 420, 99) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 101) in
  let w23 = ints_set(w22, 423, 100) in
  let w24 = ints_set(w23, 424, 105) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 61) in
  let w28 = ints_set(w27, 428, 32) in
  let w29 = ints_set(w28, 429, 45) in
  let w30 = ints_set(w29, 430, 50) in
  let w31 = ints_set(w30, 431, 10) in
  let r = run_validate(w31, 32) in
  record_result(r, 43, 6);

// test_44: dup_crlf_vs_lf (len=29, exp_err=6)
fn test_44(s: ints) -> ints =
  let w0 = ints_set(s, 400, 117) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 101) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 99) in
  let w5 = ints_set(w4, 405, 104) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 107) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 61) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 13) in
  let w14 = ints_set(w13, 414, 10) in
  let w15 = ints_set(w14, 415, 117) in
  let w16 = ints_set(w15, 416, 115) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 114) in
  let w19 = ints_set(w18, 419, 99) in
  let w20 = ints_set(w19, 420, 104) in
  let w21 = ints_set(w20, 421, 101) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 107) in
  let w24 = ints_set(w23, 424, 32) in
  let w25 = ints_set(w24, 425, 61) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 48) in
  let w28 = ints_set(w27, 428, 10) in
  let r = run_validate(w28, 29) in
  record_result(r, 44, 6);

// test_45: dup_eof (len=19, exp_err=6)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 102) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 107) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 51) in
  let w9 = ints_set(w8, 409, 10) in
  let w10 = ints_set(w9, 410, 100) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 102) in
  let w13 = ints_set(w12, 413, 111) in
  let w14 = ints_set(w13, 414, 107) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 61) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 53) in
  let r = run_validate(w18, 19) in
  record_result(r, 45, 6);

// test_46: bare_cr_mid (len=22, exp_err=2)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 13) in
  let w12 = ints_set(w11, 412, 100) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 102) in
  let w15 = ints_set(w14, 415, 111) in
  let w16 = ints_set(w15, 416, 107) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 61) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 46, 2);

// test_47: ctl_nul (len=13, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 109) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 0) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1347899715) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1347899715) in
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
