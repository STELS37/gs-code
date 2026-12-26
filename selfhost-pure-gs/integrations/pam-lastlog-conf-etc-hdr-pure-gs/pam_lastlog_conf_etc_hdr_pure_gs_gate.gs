// pam_lastlog_conf_etc_hdr_pure_gs_gate.gs
// Pure-GS zero-libc validator for Linux PAM pam_lastlog(8) configuration
// (pivoted after confirming access-conf, group-conf, and time-conf exist on origin/main).
//
// Allowlisted keys (11):
//   Flag keys (no '= value'): debug, silent, never, nodate, nohost, noterm,
//                             nowtmp, noupdate, showfailed, unlimited
//   Unsigned integer key: inactive
// MAGIC = 0x4C415354 ("LAST" = 1279349588)
//
// Output ABI (s:ints, nw=8192):
//   s[0] = 1279349588 ("LAST")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==48 and FAIL==0)
//   s[5] = TEST_MAGIC (1279349588)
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
  let lo = band(b < 32 ? 1 : 0, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn key_bit(h1: int, h2: int) -> int =
  band(h1 == 152720 ? 1 : 0, h2 == 780243 ? 1 : 0) == 1 ? 1 :
  band(h1 == 147222 ? 1 : 0, h2 == 624474 ? 1 : 0) == 1 ? 2 :
  band(h1 == 406638 ? 1 : 0, h2 == 23370 ? 1 : 0) == 1 ? 4 :
  band(h1 == 301006 ? 1 : 0, h2 == 430830 ? 1 : 0) == 1 ? 8 :
  band(h1 == 433608 ? 1 : 0, h2 == 663035 ? 1 : 0) == 1 ? 16 :
  band(h1 == 781452 ? 1 : 0, h2 == 467488 ? 1 : 0) == 1 ? 32 :
  band(h1 == 885088 ? 1 : 0, h2 == 468293 ? 1 : 0) == 1 ? 64 :
  band(h1 == 335978 ? 1 : 0, h2 == 242777 ? 1 : 0) == 1 ? 128 :
  band(h1 == 990753 ? 1 : 0, h2 == 379532 ? 1 : 0) == 1 ? 256 :
  band(h1 == 872614 ? 1 : 0, h2 == 956603 ? 1 : 0) == 1 ? 512 :
  band(h1 == 74457 ? 1 : 0, h2 == 497662 ? 1 : 0) == 1 ? 1024 :
  0;

fn key_kind(h1: int, h2: int) -> int =
  band(h1 == 152720 ? 1 : 0, h2 == 780243 ? 1 : 0) == 1 ? 0 :
  band(h1 == 147222 ? 1 : 0, h2 == 624474 ? 1 : 0) == 1 ? 0 :
  band(h1 == 406638 ? 1 : 0, h2 == 23370 ? 1 : 0) == 1 ? 0 :
  band(h1 == 301006 ? 1 : 0, h2 == 430830 ? 1 : 0) == 1 ? 0 :
  band(h1 == 433608 ? 1 : 0, h2 == 663035 ? 1 : 0) == 1 ? 0 :
  band(h1 == 781452 ? 1 : 0, h2 == 467488 ? 1 : 0) == 1 ? 0 :
  band(h1 == 885088 ? 1 : 0, h2 == 468293 ? 1 : 0) == 1 ? 0 :
  band(h1 == 335978 ? 1 : 0, h2 == 242777 ? 1 : 0) == 1 ? 0 :
  band(h1 == 990753 ? 1 : 0, h2 == 379532 ? 1 : 0) == 1 ? 0 :
  band(h1 == 872614 ? 1 : 0, h2 == 956603 ? 1 : 0) == 1 ? 0 :
  band(h1 == 74457 ? 1 : 0, h2 == 497662 ? 1 : 0) == 1 ? 1 :
  0;

fn has_bit(mask: int, bit: int) -> int = bit > 0 ? ((mask / bit) % 2) : 0;

// ph: 0=line_start, 1=in_key, 2=ws_after_key, 3=saw_eq, 4=in_val, 5=ws_after_val, 6=comment, 7=saw_cr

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
  let ok = err0 == 0 ? 1 : 0 in
  let p7_err = band(ok, band(ph0 == 7 ? 1 : 0, bnot(is_lf))) in
  let p7_ok = band(ok, band(ph0 == 7 ? 1 : 0, is_lf)) in
  let e_ctl = band(ok, is_ctl(b)) in
  let eol = band(ok, is_lf) in
  let cr = band(ok, band(bnot(p7_err), is_cr)) in
  let reg = band(ok, band(bnot(e_ctl), band(bnot(p7_err), band(bnot(eol), bnot(cr))))) in
  let eph = p7_ok == 1 ? prev_ph : ph0 in
  let e_in_key = band(eol, eph == 1 ? 1 : 0) in
  let rbit = e_in_key == 1 ? key_bit(kh1_0, kh2_0) : pbit0 in
  let rknd = e_in_key == 1 ? key_kind(kh1_0, kh2_0) : pknd0 in
  let is_flag_e = rknd == 0 ? 1 : 0 in
  let e_unk_e = band(e_in_key, rbit == 0 ? 1 : 0) in
  let e_dup_e = band(band(e_in_key, rbit > 0 ? 1 : 0), has_bit(seen0, rbit)) in
  let e_miss_e = band(eol, bor(band(bor(eph == 1 ? 1 : 0, eph == 2 ? 1 : 0), bnot(is_flag_e)), eph == 3 ? 1 : 0)) in
  let e_ok_rule = band(eol, bor(band(bor(eph == 1 ? 1 : 0, eph == 2 ? 1 : 0), is_flag_e), bor(eph == 4 ? 1 : 0, eph == 5 ? 1 : 0))) in
  let d0 = band(reg, ph0 == 0 ? 1 : 0) in
  let d0_h = band(d0, is_hash) in
  let d0_k = band(d0, band(bnot(ws), bnot(is_hash))) in
  let d1 = band(reg, ph0 == 1 ? 1 : 0) in
  let d1_end = band(d1, bor(ws, is_eq)) in
  let d1_eq = band(d1, is_eq) in
  let d1_k = band(d1, band(bnot(ws), bnot(is_eq))) in
  let kbit_1 = key_bit(kh1_0, kh2_0) in
  let kknd_1 = key_kind(kh1_0, kh2_0) in
  let e_unk_1 = band(d1_end, kbit_1 == 0 ? 1 : 0) in
  let e_dup_1 = band(band(d1_end, kbit_1 > 0 ? 1 : 0), has_bit(seen0, kbit_1)) in
  let e_flag_eq_1 = band(d1_eq, kknd_1 == 0 ? 1 : 0) in
  let d2 = band(reg, ph0 == 2 ? 1 : 0) in
  let d2_eq = band(d2, is_eq) in
  let d2_bad = band(d2, band(bnot(ws), bnot(is_eq))) in
  let e_flag_eq_2 = band(d2_eq, pknd0 == 0 ? 1 : 0) in
  let d3 = band(reg, ph0 == 3 ? 1 : 0) in
  let d3_v = band(d3, bnot(ws)) in
  let d4 = band(reg, ph0 == 4 ? 1 : 0) in
  let d4_w = band(d4, ws) in
  let d4_v = band(d4, bnot(ws)) in
  let d5 = band(reg, ph0 == 5 ? 1 : 0) in
  let d5_bad = band(d5, bnot(ws)) in
  let e_bad_v = band(bor(d3_v, d4_v), band(pknd0 == 1 ? 1 : 0, bnot(is_digit(b)))) in
  let next_err = err0 > 0 ? err0 :
    (e_ctl == 1 ? 1 :
    (p7_err == 1 ? 2 :
    (bor(e_unk_1, e_unk_e) == 1 ? 8 :
    (bor(e_dup_1, e_dup_e) == 1 ? 6 :
    (bor(bor(e_flag_eq_1, e_flag_eq_2), bor(bor(d2_bad, d5_bad), e_miss_e)) == 1 ? 3 :
    (e_bad_v == 1 ? 4 : 0)))))) in
  let nph_r = d0_h == 1 ? 6 :
    (d0_k == 1 ? 1 :
    (d1_eq == 1 ? 3 :
    (band(d1, ws) == 1 ? 2 :
    (d2_eq == 1 ? 3 :
    (d3_v == 1 ? 4 :
    (d4_w == 1 ? 5 : ph0)))))) in
  let nph = eol == 1 ? 0 : (cr == 1 ? 7 : (reg == 1 ? nph_r : ph0)) in
  let npph = cr == 1 ? ph0 : (eol == 1 ? 0 : prev_ph) in
  let nseen = band(e_ok_rule, next_err == 0 ? 1 : 0) == 1 ? (seen0 + rbit) : seen0 in
  let npbit = eol == 1 ? 0 : (d1_end == 1 ? kbit_1 : pbit0) in
  let npknd = eol == 1 ? 0 : (d1_end == 1 ? kknd_1 : pknd0) in
  let nkh1 = eol == 1 ? 17 : (d0_k == 1 ? hstep(17, b) : (d1_k == 1 ? hstep(kh1_0, b) : kh1_0)) in
  let nkh2 = eol == 1 ? 37 : (d0_k == 1 ? hstep2(37, b) : (d1_k == 1 ? hstep2(kh2_0, b) : kh2_0)) in
  let nrc = band(e_ok_rule, next_err == 0 ? 1 : 0) == 1 ? (rc0 + 1) : rc0 in
  let s1 = ints_set(s, 10, next_err) in
  let s2 = ints_set(s1, 11, nph) in
  let s3 = ints_set(s2, 12, npph) in
  let s4 = ints_set(s3, 13, nseen) in
  let s5 = ints_set(s4, 14, npbit) in
  let s6 = ints_set(s5, 15, npknd) in
  let s7 = ints_set(s6, 16, nkh1) in
  let s8 = ints_set(s7, 17, nkh2) in
  ints_set(s8, 18, nrc);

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
  let s1 = ints_set(s, 1, p0 + ok) in
  let s2 = ints_set(s1, 2, f0 + (1 - ok)) in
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

// test_1: flag_silent (len=7, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 1, 0);

// test_2: flag_never (len=6, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 118) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 10) in
  let r = run_validate(w5, 6) in
  record_result(r, 2, 0);

// test_3: flag_nodate (len=7, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 100) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 3, 0);

// test_4: flag_nohost (len=7, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 115) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 4, 0);

// test_5: flag_noterm (len=7, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 109) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 5, 0);

// test_6: flag_nowtmp (len=7, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 119) in
  let w3 = ints_set(w2, 403, 116) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 112) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 6, 0);

// test_7: flag_noupdate (len=9, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 117) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 100) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 7, 0);

// test_8: flag_showfailed (len=11, exp_err=0)
fn test_8(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 104) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 119) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 105) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 100) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 8, 0);

// test_9: flag_unlimited (len=10, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 117) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 105) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 100) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 9, 0);

// test_10: uint_inactive (len=14, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 57) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 10, 0);

// test_11: inactive_tight (len=12, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 51) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 11, 0);

// test_12: inactive_zero (len=13, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 48) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 12, 0);

// test_13: inactive_ws (len=25, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 9) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 105) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 99) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 118) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 9) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 61) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 9) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 51) in
  let w19 = ints_set(w18, 419, 54) in
  let w20 = ints_set(w19, 420, 53) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 9) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 10) in
  let r = run_validate(w24, 25) in
  record_result(r, 13, 0);

// test_14: inactive_no_nl (len=10, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 55) in
  let r = run_validate(w9, 10) in
  record_result(r, 14, 0);

// test_15: flag_no_nl (len=10, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 104) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 119) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 105) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 100) in
  let r = run_validate(w9, 10) in
  record_result(r, 15, 0);

// test_16: full_lf (len=60, exp_err=0)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 95) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 115) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 111) in
  let w12 = ints_set(w11, 412, 103) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 111) in
  let w16 = ints_set(w15, 416, 110) in
  let w17 = ints_set(w16, 417, 102) in
  let w18 = ints_set(w17, 418, 105) in
  let w19 = ints_set(w18, 419, 103) in
  let w20 = ints_set(w19, 420, 10) in
  let w21 = ints_set(w20, 421, 115) in
  let w22 = ints_set(w21, 422, 104) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 119) in
  let w25 = ints_set(w24, 425, 102) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 105) in
  let w28 = ints_set(w27, 428, 108) in
  let w29 = ints_set(w28, 429, 101) in
  let w30 = ints_set(w29, 430, 100) in
  let w31 = ints_set(w30, 431, 10) in
  let w32 = ints_set(w31, 432, 115) in
  let w33 = ints_set(w32, 433, 105) in
  let w34 = ints_set(w33, 434, 108) in
  let w35 = ints_set(w34, 435, 101) in
  let w36 = ints_set(w35, 436, 110) in
  let w37 = ints_set(w36, 437, 116) in
  let w38 = ints_set(w37, 438, 10) in
  let w39 = ints_set(w38, 439, 110) in
  let w40 = ints_set(w39, 440, 111) in
  let w41 = ints_set(w40, 441, 119) in
  let w42 = ints_set(w41, 442, 116) in
  let w43 = ints_set(w42, 443, 109) in
  let w44 = ints_set(w43, 444, 112) in
  let w45 = ints_set(w44, 445, 10) in
  let w46 = ints_set(w45, 446, 105) in
  let w47 = ints_set(w46, 447, 110) in
  let w48 = ints_set(w47, 448, 97) in
  let w49 = ints_set(w48, 449, 99) in
  let w50 = ints_set(w49, 450, 116) in
  let w51 = ints_set(w50, 451, 105) in
  let w52 = ints_set(w51, 452, 118) in
  let w53 = ints_set(w52, 453, 101) in
  let w54 = ints_set(w53, 454, 32) in
  let w55 = ints_set(w54, 455, 61) in
  let w56 = ints_set(w55, 456, 32) in
  let w57 = ints_set(w56, 457, 54) in
  let w58 = ints_set(w57, 458, 48) in
  let w59 = ints_set(w58, 459, 10) in
  let r = run_validate(w59, 60) in
  record_result(r, 16, 0);

// test_17: full_crlf (len=41, exp_err=0)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 97) in
  let w5 = ints_set(w4, 405, 100) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 114) in
  let w8 = ints_set(w7, 408, 13) in
  let w9 = ints_set(w8, 409, 10) in
  let w10 = ints_set(w9, 410, 100) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 98) in
  let w13 = ints_set(w12, 413, 117) in
  let w14 = ints_set(w13, 414, 103) in
  let w15 = ints_set(w14, 415, 13) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 110) in
  let w18 = ints_set(w17, 418, 111) in
  let w19 = ints_set(w18, 419, 100) in
  let w20 = ints_set(w19, 420, 97) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 101) in
  let w23 = ints_set(w22, 423, 13) in
  let w24 = ints_set(w23, 424, 10) in
  let w25 = ints_set(w24, 425, 105) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 99) in
  let w29 = ints_set(w28, 429, 116) in
  let w30 = ints_set(w29, 430, 105) in
  let w31 = ints_set(w30, 431, 118) in
  let w32 = ints_set(w31, 432, 101) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 61) in
  let w35 = ints_set(w34, 435, 32) in
  let w36 = ints_set(w35, 436, 49) in
  let w37 = ints_set(w36, 437, 56) in
  let w38 = ints_set(w37, 438, 48) in
  let w39 = ints_set(w38, 439, 13) in
  let w40 = ints_set(w39, 440, 10) in
  let r = run_validate(w40, 41) in
  record_result(r, 17, 0);

// test_18: mixed_eol (len=25, exp_err=0)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 111) in
  let w4 = ints_set(w3, 404, 115) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 13) in
  let w7 = ints_set(w6, 407, 10) in
  let w8 = ints_set(w7, 408, 110) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 116) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 109) in
  let w14 = ints_set(w13, 414, 10) in
  let w15 = ints_set(w14, 415, 110) in
  let w16 = ints_set(w15, 416, 111) in
  let w17 = ints_set(w16, 417, 117) in
  let w18 = ints_set(w17, 418, 112) in
  let w19 = ints_set(w18, 419, 100) in
  let w20 = ints_set(w19, 420, 97) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 101) in
  let w23 = ints_set(w22, 423, 13) in
  let w24 = ints_set(w23, 424, 10) in
  let r = run_validate(w24, 25) in
  record_result(r, 18, 0);

// test_19: all_11_keys (len=89, exp_err=0)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 108) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 110) in
  let w11 = ints_set(w10, 411, 116) in
  let w12 = ints_set(w11, 412, 10) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 118) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 114) in
  let w18 = ints_set(w17, 418, 10) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 111) in
  let w21 = ints_set(w20, 421, 100) in
  let w22 = ints_set(w21, 422, 97) in
  let w23 = ints_set(w22, 423, 116) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 111) in
  let w28 = ints_set(w27, 428, 104) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 115) in
  let w31 = ints_set(w30, 431, 116) in
  let w32 = ints_set(w31, 432, 10) in
  let w33 = ints_set(w32, 433, 110) in
  let w34 = ints_set(w33, 434, 111) in
  let w35 = ints_set(w34, 435, 116) in
  let w36 = ints_set(w35, 436, 101) in
  let w37 = ints_set(w36, 437, 114) in
  let w38 = ints_set(w37, 438, 109) in
  let w39 = ints_set(w38, 439, 10) in
  let w40 = ints_set(w39, 440, 110) in
  let w41 = ints_set(w40, 441, 111) in
  let w42 = ints_set(w41, 442, 119) in
  let w43 = ints_set(w42, 443, 116) in
  let w44 = ints_set(w43, 444, 109) in
  let w45 = ints_set(w44, 445, 112) in
  let w46 = ints_set(w45, 446, 10) in
  let w47 = ints_set(w46, 447, 110) in
  let w48 = ints_set(w47, 448, 111) in
  let w49 = ints_set(w48, 449, 117) in
  let w50 = ints_set(w49, 450, 112) in
  let w51 = ints_set(w50, 451, 100) in
  let w52 = ints_set(w51, 452, 97) in
  let w53 = ints_set(w52, 453, 116) in
  let w54 = ints_set(w53, 454, 101) in
  let w55 = ints_set(w54, 455, 10) in
  let w56 = ints_set(w55, 456, 115) in
  let w57 = ints_set(w56, 457, 104) in
  let w58 = ints_set(w57, 458, 111) in
  let w59 = ints_set(w58, 459, 119) in
  let w60 = ints_set(w59, 460, 102) in
  let w61 = ints_set(w60, 461, 97) in
  let w62 = ints_set(w61, 462, 105) in
  let w63 = ints_set(w62, 463, 108) in
  let w64 = ints_set(w63, 464, 101) in
  let w65 = ints_set(w64, 465, 100) in
  let w66 = ints_set(w65, 466, 10) in
  let w67 = ints_set(w66, 467, 117) in
  let w68 = ints_set(w67, 468, 110) in
  let w69 = ints_set(w68, 469, 108) in
  let w70 = ints_set(w69, 470, 105) in
  let w71 = ints_set(w70, 471, 109) in
  let w72 = ints_set(w71, 472, 105) in
  let w73 = ints_set(w72, 473, 116) in
  let w74 = ints_set(w73, 474, 101) in
  let w75 = ints_set(w74, 475, 100) in
  let w76 = ints_set(w75, 476, 10) in
  let w77 = ints_set(w76, 477, 105) in
  let w78 = ints_set(w77, 478, 110) in
  let w79 = ints_set(w78, 479, 97) in
  let w80 = ints_set(w79, 480, 99) in
  let w81 = ints_set(w80, 481, 116) in
  let w82 = ints_set(w81, 482, 105) in
  let w83 = ints_set(w82, 483, 118) in
  let w84 = ints_set(w83, 484, 101) in
  let w85 = ints_set(w84, 485, 61) in
  let w86 = ints_set(w85, 486, 52) in
  let w87 = ints_set(w86, 487, 53) in
  let w88 = ints_set(w87, 488, 10) in
  let r = run_validate(w88, 89) in
  record_result(r, 19, 0);

// test_20: unk_foo (len=4, exp_err=8)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 102) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 10) in
  let r = run_validate(w3, 4) in
  record_result(r, 20, 8);

// test_21: unk_upper (len=6, exp_err=8)
fn test_21(s: ints) -> ints =
  let w0 = ints_set(s, 400, 68) in
  let w1 = ints_set(w0, 401, 69) in
  let w2 = ints_set(w1, 402, 66) in
  let w3 = ints_set(w2, 403, 85) in
  let w4 = ints_set(w3, 404, 71) in
  let w5 = ints_set(w4, 405, 10) in
  let r = run_validate(w5, 6) in
  record_result(r, 21, 8);

// test_22: unk_kv (len=13, exp_err=8)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 116) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 111) in
  let w5 = ints_set(w4, 405, 117) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 51) in
  let w11 = ints_set(w10, 411, 48) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 22, 8);

// test_23: unk_typo (len=13, exp_err=8)
fn test_23(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 104) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 119) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 105) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 23, 8);

// test_24: unk_hyphen (len=8, exp_err=8)
fn test_24(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 45) in
  let w3 = ints_set(w2, 403, 104) in
  let w4 = ints_set(w3, 404, 111) in
  let w5 = ints_set(w4, 405, 115) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 24, 8);

// test_25: dup_debug (len=12, exp_err=6)
fn test_25(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 100) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 98) in
  let w9 = ints_set(w8, 409, 117) in
  let w10 = ints_set(w9, 410, 103) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 25, 6);

// test_26: dup_silent_crlf (len=16, exp_err=6)
fn test_26(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 13) in
  let w7 = ints_set(w6, 407, 10) in
  let w8 = ints_set(w7, 408, 115) in
  let w9 = ints_set(w8, 409, 105) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 13) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 26, 6);

// test_27: dup_showfailed (len=28, exp_err=6)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 104) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 119) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 105) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 100) in
  let w10 = ints_set(w9, 410, 10) in
  let w11 = ints_set(w10, 411, 35) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 115) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 112) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 104) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 119) in
  let w21 = ints_set(w20, 421, 102) in
  let w22 = ints_set(w21, 422, 97) in
  let w23 = ints_set(w22, 423, 105) in
  let w24 = ints_set(w23, 424, 108) in
  let w25 = ints_set(w24, 425, 101) in
  let w26 = ints_set(w25, 426, 100) in
  let w27 = ints_set(w26, 427, 10) in
  let r = run_validate(w27, 28) in
  record_result(r, 27, 6);

// test_28: dup_inactive (len=24, exp_err=6)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 51) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 10) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 116) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 118) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 61) in
  let w21 = ints_set(w20, 421, 54) in
  let w22 = ints_set(w21, 422, 48) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 28, 6);

// test_29: dup_unlimited_eof (len=19, exp_err=6)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 117) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 105) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 100) in
  let w9 = ints_set(w8, 409, 10) in
  let w10 = ints_set(w9, 410, 117) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 108) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 109) in
  let w15 = ints_set(w14, 415, 105) in
  let w16 = ints_set(w15, 416, 116) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 100) in
  let r = run_validate(w18, 19) in
  record_result(r, 29, 6);

// test_30: flag_eq_val (len=10, exp_err=3)
fn test_30(s: ints) -> ints =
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
  record_result(r, 30, 3);

// test_31: flag_eq_empty (len=8, exp_err=3)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 115) in
  let w1 = ints_set(w0, 401, 105) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 61) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 31, 3);

// test_32: flag_trail_tok (len=13, exp_err=3)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 119) in
  let w3 = ints_set(w2, 403, 116) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 112) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 120) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 32, 3);

// test_33: val_trail_tok (len=19, exp_err=3)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 51) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 100) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 121) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 33, 3);

// test_34: miss_eq_eof (len=9, exp_err=3)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 61) in
  let r = run_validate(w8, 9) in
  record_result(r, 34, 3);

// test_35: miss_eq_nl (len=12, exp_err=3)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 35, 3);

// test_36: miss_no_eq (len=9, exp_err=3)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 36, 3);

// test_37: miss_ws_nl (len=12, exp_err=3)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 37, 3);

// test_38: bad_int_alpha (len=15, exp_err=4)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 98) in
  let w13 = ints_set(w12, 413, 99) in
  let w14 = ints_set(w13, 414, 10) in
  let r = run_validate(w14, 15) in
  record_result(r, 38, 4);

// test_39: bad_int_neg (len=14, exp_err=4)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 39, 4);

// test_40: bad_int_mix (len=15, exp_err=4)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 51) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 100) in
  let w14 = ints_set(w13, 414, 10) in
  let r = run_validate(w14, 15) in
  record_result(r, 40, 4);

// test_41: bad_int_plus (len=14, exp_err=4)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 43) in
  let w12 = ints_set(w11, 412, 53) in
  let w13 = ints_set(w12, 413, 10) in
  let r = run_validate(w13, 14) in
  record_result(r, 41, 4);

// test_42: bad_int_dot (len=15, exp_err=4)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 61) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 51) in
  let w12 = ints_set(w11, 412, 46) in
  let w13 = ints_set(w12, 413, 53) in
  let w14 = ints_set(w13, 414, 10) in
  let r = run_validate(w14, 15) in
  record_result(r, 42, 4);

// test_43: empty_input (len=0, exp_err=5)
fn test_43(s: ints) -> ints =
  let r = run_validate(s, 0) in
  record_result(r, 43, 5);

// test_44: comment_only (len=20, exp_err=5)
fn test_44(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 110) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 121) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 111) in
  let w9 = ints_set(w8, 409, 109) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 10) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 9) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 44, 5);

// test_45: bare_cr_mid (len=13, exp_err=2)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 108) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 110) in
  let w11 = ints_set(w10, 411, 116) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 45, 2);

// test_46: ctl_nul (len=7, exp_err=1)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 100) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 117) in
  let w4 = ints_set(w3, 404, 103) in
  let w5 = ints_set(w4, 405, 0) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 46, 1);

// test_47: ctl_del (len=13, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 105) in
  let w1 = ints_set(w0, 401, 110) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 118) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 61) in
  let w9 = ints_set(w8, 409, 49) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 127) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1279349588) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1279349588) in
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
