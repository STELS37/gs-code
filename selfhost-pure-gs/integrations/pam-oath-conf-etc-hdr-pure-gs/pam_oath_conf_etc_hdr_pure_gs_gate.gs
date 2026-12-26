// pam_oath_conf_etc_hdr_pure_gs_gate.gs
// Pure-GS zero-libc validator for Linux PAM pam_oath (/etc/users.oath)
// Allowlisted token types: HOTP, HOTP/T30, HOTP/T60, HOTP/E, HOTP/T30/6, HOTP/T30/8
// Syntax: <token_type> <username> <pin_or_dash> <hex_secret>
// MAGIC = 0x4F415448 ("OATH" = 1329681480)

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(c: int) -> int = bor(c == 32 ? 1 : 0, c == 9 ? 1 : 0);
fn is_ctl(c: int) -> int =
  let n9 = bnot(c == 9 ? 1 : 0) in
  let n10 = bnot(c == 10 ? 1 : 0) in
  let n13 = bnot(c == 13 ? 1 : 0) in
  bor(band(c < 32 ? 1 : 0, band(n9, band(n10, n13))), c >= 127 ? 1 : 0);

fn is_digit(c: int) -> int = band(c >= 48 ? 1 : 0, c <= 57 ? 1 : 0);
fn is_upper(c: int) -> int = band(c >= 65 ? 1 : 0, c <= 90 ? 1 : 0);
fn is_lower(c: int) -> int = band(c >= 97 ? 1 : 0, c <= 122 ? 1 : 0);
fn is_alnum(c: int) -> int = bor(is_digit(c), bor(is_upper(c), is_lower(c)));
fn is_user_char(c: int) -> int =
  bor(is_alnum(c), bor(c == 46 ? 1 : 0, bor(c == 95 ? 1 : 0, c == 45 ? 1 : 0)));
fn is_hex_char(c: int) -> int =
  bor(is_digit(c), bor(band(c >= 65 ? 1 : 0, c <= 70 ? 1 : 0), band(c >= 97 ? 1 : 0, c <= 102 ? 1 : 0)));

fn is_valid_tok(h1: int, h2: int) -> int =
  band(h1 == 923361 ? 1 : 0, h2 == 361485 ? 1 : 0) == 1 ? 1 :
  band(h1 == 198385 ? 1 : 0, h2 == 72581 ? 1 : 0) == 1 ? 1 :
  band(h1 == 198478 ? 1 : 0, h2 == 72974 ? 1 : 0) == 1 ? 1 :
  band(h1 == 348786 ? 1 : 0, h2 == 245612 ? 1 : 0) == 1 ? 1 :
  band(h1 == 648926 ? 1 : 0, h2 == 527667 ? 1 : 0) == 1 ? 1 :
  band(h1 == 648928 ? 1 : 0, h2 == 527669 ? 1 : 0) == 1 ? 1 :
  0;

fn is_seen_8(s: ints, sc: int, th1: int, th2: int) -> int =
  let m0 = band(0 < sc ? 1 : 0, band(ints_get(s, 200, 0) == th1 ? 1 : 0, ints_get(s, 210, 0) == th2 ? 1 : 0)) in
  let m1 = band(1 < sc ? 1 : 0, band(ints_get(s, 201, 0) == th1 ? 1 : 0, ints_get(s, 211, 0) == th2 ? 1 : 0)) in
  let m2 = band(2 < sc ? 1 : 0, band(ints_get(s, 202, 0) == th1 ? 1 : 0, ints_get(s, 212, 0) == th2 ? 1 : 0)) in
  let m3 = band(3 < sc ? 1 : 0, band(ints_get(s, 203, 0) == th1 ? 1 : 0, ints_get(s, 213, 0) == th2 ? 1 : 0)) in
  let m4 = band(4 < sc ? 1 : 0, band(ints_get(s, 204, 0) == th1 ? 1 : 0, ints_get(s, 214, 0) == th2 ? 1 : 0)) in
  let m5 = band(5 < sc ? 1 : 0, band(ints_get(s, 205, 0) == th1 ? 1 : 0, ints_get(s, 215, 0) == th2 ? 1 : 0)) in
  let m6 = band(6 < sc ? 1 : 0, band(ints_get(s, 206, 0) == th1 ? 1 : 0, ints_get(s, 216, 0) == th2 ? 1 : 0)) in
  let m7 = band(7 < sc ? 1 : 0, band(ints_get(s, 207, 0) == th1 ? 1 : 0, ints_get(s, 217, 0) == th2 ? 1 : 0)) in
  bor(bor(bor(bor(bor(bor(bor(bor(0, m0), m1), m2), m3), m4), m5), m6), m7);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let pph0 = ints_get(s, 12, 0) in
  let ve0 = ints_get(s, 13, 0) in
  let th1_0 = ints_get(s, 14, 17) in
  let th2_0 = ints_get(s, 15, 37) in
  let uh1_0 = ints_get(s, 16, 17) in
  let uh2_0 = ints_get(s, 17, 37) in
  let pdash0 = ints_get(s, 18, 0) in
  let hlen0 = ints_get(s, 19, 0) in
  let pact0 = ints_get(s, 20, 0) in
  let ph1_0 = ints_get(s, 21, 0) in
  let ph2_0 = ints_get(s, 22, 0) in
  let sc0 = ints_get(s, 23, 0) in
  let c = ints_get(s, 400 + idx, 0) in
  let ws = is_ws(c) in
  let is_lf = c == 10 ? 1 : 0 in
  let is_cr = c == 13 ? 1 : 0 in
  let is_h = c == 35 ? 1 : 0 in
  let ok = err0 == 0 ? 1 : 0 in
  let p10_err = band(ok, band(ph0 == 10 ? 1 : 0, bnot(is_lf))) in
  let p10_ok = band(ok, band(ph0 == 10 ? 1 : 0, is_lf)) in
  let e_ctl = band(ok, is_ctl(c)) in
  let eol = band(ok, is_lf) in
  let cr = band(ok, band(bnot(p10_err), is_cr)) in
  let reg = band(ok, band(bnot(e_ctl), band(bnot(p10_err), band(bnot(eol), bnot(cr))))) in
  // EOL check
  let eph = p10_ok == 1 ? pph0 : ph0 in
  let e_empty = bor(eph == 0 ? 1 : 0, eph == 1 ? 1 : 0) in
  let e_entry = bor(eph == 8 ? 1 : 0, eph == 9 ? 1 : 0) in
  let hlen_ok = band(hlen0 > 0 ? 1 : 0, (hlen0 % 2) == 0 ? 1 : 0) in
  let e_ok = band(e_entry, hlen_ok) in
  let e_bad_hex = band(eol, band(e_entry, bnot(hlen_ok))) in
  let e_bad_fld = band(eol, band(bnot(e_empty), bnot(e_entry))) in
  let dup_hit = band(eol, band(e_ok, pact0)) == 1 ? is_seen_8(s, sc0, ph1_0, ph2_0) : 0 in
  let e_dup = band(eol, band(e_ok, band(pact0, dup_hit))) in
  let commit = band(eol, band(e_ok, band(pact0, bnot(dup_hit)))) in
  // Regular byte field transitions
  let d0_t = band(reg, band(ph0 == 0 ? 1 : 0, band(bnot(ws), bnot(is_h)))) in
  let d0_h = band(reg, band(ph0 == 0 ? 1 : 0, is_h)) in
  let d2 = band(reg, ph0 == 2 ? 1 : 0) in
  let d2_w = band(d2, ws) in
  let d2_c = band(d2, bnot(ws)) in
  let d3_c = band(reg, band(ph0 == 3 ? 1 : 0, bnot(ws))) in
  let d4 = band(reg, ph0 == 4 ? 1 : 0) in
  let d4_w = band(d4, ws) in
  let d4_c = band(d4, bnot(ws)) in
  let d5_c = band(reg, band(ph0 == 5 ? 1 : 0, bnot(ws))) in
  let d6_c = band(reg, band(ph0 == 6 ? 1 : 0, bnot(ws))) in
  let d7_c = band(reg, band(ph0 == 7 ? 1 : 0, bnot(ws))) in
  let d8 = band(reg, ph0 == 8 ? 1 : 0) in
  let d8_w = band(d8, ws) in
  let d8_c = band(d8, bnot(ws)) in
  let d9_b = band(reg, band(ph0 == 9 ? 1 : 0, bnot(ws))) in
  // Field errors
  let e_tok = band(d2_w, bnot(is_valid_tok(th1_0, th2_0))) in
  let e_usr = band(bor(d3_c, d4_c), bnot(is_user_char(c))) in
  let e_pin = bor(band(d5_c, bnot(is_user_char(c))), band(d6_c, bor(pdash0, bnot(is_user_char(c))))) in
  let e_hex = bor(band(bor(d7_c, d8_c), bnot(is_hex_char(c))), band(d8_w, (hlen0 % 2) == 1 ? 1 : 0)) in
  let next_err = err0 > 0 ? err0 :
    (e_ctl == 1 ? 1 :
    (p10_err == 1 ? 2 :
    (e_tok == 1 ? 3 :
    (e_usr == 1 ? 4 :
    (e_pin == 1 ? 5 :
    (bor(e_hex, e_bad_hex) == 1 ? 6 :
    (bor(d9_b, e_bad_fld) == 1 ? 7 :
    (e_dup == 1 ? 8 : 0)))))))) in
  // Next phase
  let nph_r = d0_h == 1 ? 1 :
    (d0_t == 1 ? 2 :
    (d2_w == 1 ? 3 :
    (d3_c == 1 ? 4 :
    (d4_w == 1 ? 5 :
    (d5_c == 1 ? 6 :
    (band(reg, band(ph0 == 6 ? 1 : 0, ws)) == 1 ? 7 :
    (d7_c == 1 ? 8 :
    (d8_w == 1 ? 9 : ph0)))))))) in
  let nph = eol == 1 ? 0 : (cr == 1 ? 10 : (reg == 1 ? nph_r : ph0)) in
  let npph = cr == 1 ? ph0 : (eol == 1 ? 0 : pph0) in
  let nth1 = eol == 1 ? 17 : (d0_t == 1 ? hstep(17, c) : (d2_c == 1 ? hstep(th1_0, c) : th1_0)) in
  let nth2 = eol == 1 ? 37 : (d0_t == 1 ? hstep2(37, c) : (d2_c == 1 ? hstep2(th2_0, c) : th2_0)) in
  let nuh1 = eol == 1 ? 17 : (d3_c == 1 ? hstep(17, c) : (d4_c == 1 ? hstep(uh1_0, c) : uh1_0)) in
  let nuh2 = eol == 1 ? 37 : (d3_c == 1 ? hstep2(37, c) : (d4_c == 1 ? hstep2(uh2_0, c) : uh2_0)) in
  let npdash = eol == 1 ? 0 : (band(d5_c, c == 45 ? 1 : 0) == 1 ? 1 : pdash0) in
  let nhlen = eol == 1 ? 0 : (bor(d7_c, d8_c) == 1 ? (hlen0 + 1) : hlen0) in
  let npact = eol == 1 ? 0 : (d4_w == 1 ? 1 : pact0) in
  let nph1 = eol == 1 ? 0 : (d4_w == 1 ? uh1_0 : ph1_0) in
  let nph2 = eol == 1 ? 0 : (d4_w == 1 ? uh2_0 : ph2_0) in
  let do_store = band(commit, band(next_err == 0 ? 1 : 0, sc0 < 8 ? 1 : 0)) in
  let w_i1 = do_store == 1 ? (200 + sc0) : 237 in
  let w_i2 = do_store == 1 ? (210 + sc0) : 237 in
  let old_v1 = ints_get(s, w_i1, 0) in
  let old_v2 = ints_get(s, w_i2, 0) in
  let s1 = ints_set(s, w_i1, do_store == 1 ? ph1_0 : old_v1) in
  let s2 = ints_set(s1, w_i2, do_store == 1 ? ph2_0 : old_v2) in
  let s3 = ints_set(s2, 10, next_err) in
  let s4 = ints_set(s3, 11, nph) in
  let s5 = ints_set(s4, 12, npph) in
  let s6 = ints_set(s5, 13, ve0 + band(commit, next_err == 0 ? 1 : 0)) in
  let s7 = ints_set(s6, 14, nth1) in
  let s8 = ints_set(s7, 15, nth2) in
  let s9 = ints_set(s8, 16, nuh1) in
  let s10 = ints_set(s9, 17, nuh2) in
  let s11 = ints_set(s10, 18, npdash) in
  let s12 = ints_set(s11, 19, nhlen) in
  let s13 = ints_set(s12, 20, npact) in
  let s14 = ints_set(s13, 21, nph1) in
  let s15 = ints_set(s14, 22, nph2) in
  ints_set(s15, 23, sc0 + do_store);

fn finalize(s: ints, n: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let ve0 = ints_get(s, 13, 0) in
  let hlen0 = ints_get(s, 19, 0) in
  let pact0 = ints_get(s, 20, 0) in
  let ph1_0 = ints_get(s, 21, 0) in
  let ph2_0 = ints_get(s, 22, 0) in
  let sc0 = ints_get(s, 23, 0) in
  let e_cr = ph0 == 10 ? 1 : 0 in
  let e_empty = bor(ph0 == 0 ? 1 : 0, ph0 == 1 ? 1 : 0) in
  let e_entry = bor(ph0 == 8 ? 1 : 0, ph0 == 9 ? 1 : 0) in
  let hlen_ok = band(hlen0 > 0 ? 1 : 0, (hlen0 % 2) == 0 ? 1 : 0) in
  let e_ok = band(e_entry, hlen_ok) in
  let e_bad_hex = band(e_entry, bnot(hlen_ok)) in
  let e_bad_fld = band(bnot(e_empty), bnot(e_entry)) in
  let dup_hit = band(err0 == 0 ? 1 : 0, band(e_ok, pact0)) == 1 ? is_seen_8(s, sc0, ph1_0, ph2_0) : 0 in
  let e_dup = band(e_ok, band(pact0, dup_hit)) in
  let nve = band(err0 == 0 ? 1 : 0, band(e_ok, bnot(dup_hit))) == 1 ? (ve0 + 1) : ve0 in
  let err_f = err0 > 0 ? err0 :
    (n > 4096 ? 9 :
    (e_cr == 1 ? 2 :
    (e_bad_fld == 1 ? 7 :
    (e_bad_hex == 1 ? 6 :
    (e_dup == 1 ? 8 :
    (nve == 0 ? 9 : 0)))))) in
  let s1 = ints_set(s, 10, err_f) in
  ints_set(s1, 13, nve);

fn reset_state(s: ints) -> ints =
  let s0 = ints_set(s, 10, 0) in
  let s1 = ints_set(s0, 11, 0) in
  let s2 = ints_set(s1, 12, 0) in
  let s3 = ints_set(s2, 13, 0) in
  let s4 = ints_set(s3, 14, 17) in
  let s5 = ints_set(s4, 15, 37) in
  let s6 = ints_set(s5, 16, 17) in
  let s7 = ints_set(s6, 17, 37) in
  let s8 = ints_set(s7, 18, 0) in
  let s9 = ints_set(s8, 19, 0) in
  let s10 = ints_set(s9, 20, 0) in
  let s11 = ints_set(s10, 21, 0) in
  let s12 = ints_set(s11, 22, 0) in
  ints_set(s12, 23, 0);

fn run_validate(s: ints, n: int) -> ints =
  let s0 = reset_state(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  finalize(s1, n);

fn record_result(s: ints, tidx: int, exp_err: int) -> ints =
  let got = ints_get(s, 10, 0) in
  let ok = got == exp_err ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let s0 = ints_set(s, 1, p + ok) in
  let s1 = ints_set(s0, 2, f + (1 - ok)) in
  ints_set(s1, 100 + tidx, ok);

// test_0: valid_hotp (len=34, exp_err=0)
fn test_0(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 51) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 52) in
  let w22 = ints_set(w21, 422, 52) in
  let w23 = ints_set(w22, 423, 53) in
  let w24 = ints_set(w23, 424, 53) in
  let w25 = ints_set(w24, 425, 54) in
  let w26 = ints_set(w25, 426, 54) in
  let w27 = ints_set(w26, 427, 55) in
  let w28 = ints_set(w27, 428, 55) in
  let w29 = ints_set(w28, 429, 56) in
  let w30 = ints_set(w29, 430, 56) in
  let w31 = ints_set(w30, 431, 57) in
  let w32 = ints_set(w31, 432, 57) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 0, 0);

// test_1: valid_hotp_t30 (len=36, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 98) in
  let w10 = ints_set(w9, 410, 111) in
  let w11 = ints_set(w10, 411, 98) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 45) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 97) in
  let w17 = ints_set(w16, 417, 98) in
  let w18 = ints_set(w17, 418, 98) in
  let w19 = ints_set(w18, 419, 99) in
  let w20 = ints_set(w19, 420, 99) in
  let w21 = ints_set(w20, 421, 100) in
  let w22 = ints_set(w21, 422, 100) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 102) in
  let w26 = ints_set(w25, 426, 102) in
  let w27 = ints_set(w26, 427, 48) in
  let w28 = ints_set(w27, 428, 48) in
  let w29 = ints_set(w28, 429, 49) in
  let w30 = ints_set(w29, 430, 49) in
  let w31 = ints_set(w30, 431, 50) in
  let w32 = ints_set(w31, 432, 50) in
  let w33 = ints_set(w32, 433, 51) in
  let w34 = ints_set(w33, 434, 51) in
  let w35 = ints_set(w34, 435, 10) in
  let r = run_validate(w35, 36) in
  record_result(r, 1, 0);

// test_2: valid_hotp_t60 (len=53, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 54) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 114) in
  let w12 = ints_set(w11, 412, 111) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 50) in
  let w17 = ints_set(w16, 417, 51) in
  let w18 = ints_set(w17, 418, 52) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 48) in
  let w21 = ints_set(w20, 421, 48) in
  let w22 = ints_set(w21, 422, 49) in
  let w23 = ints_set(w22, 423, 49) in
  let w24 = ints_set(w23, 424, 50) in
  let w25 = ints_set(w24, 425, 50) in
  let w26 = ints_set(w25, 426, 51) in
  let w27 = ints_set(w26, 427, 51) in
  let w28 = ints_set(w27, 428, 52) in
  let w29 = ints_set(w28, 429, 52) in
  let w30 = ints_set(w29, 430, 53) in
  let w31 = ints_set(w30, 431, 53) in
  let w32 = ints_set(w31, 432, 54) in
  let w33 = ints_set(w32, 433, 54) in
  let w34 = ints_set(w33, 434, 55) in
  let w35 = ints_set(w34, 435, 55) in
  let w36 = ints_set(w35, 436, 56) in
  let w37 = ints_set(w36, 437, 56) in
  let w38 = ints_set(w37, 438, 57) in
  let w39 = ints_set(w38, 439, 57) in
  let w40 = ints_set(w39, 440, 97) in
  let w41 = ints_set(w40, 441, 97) in
  let w42 = ints_set(w41, 442, 98) in
  let w43 = ints_set(w42, 443, 98) in
  let w44 = ints_set(w43, 444, 99) in
  let w45 = ints_set(w44, 445, 99) in
  let w46 = ints_set(w45, 446, 100) in
  let w47 = ints_set(w46, 447, 100) in
  let w48 = ints_set(w47, 448, 101) in
  let w49 = ints_set(w48, 449, 101) in
  let w50 = ints_set(w49, 450, 102) in
  let w51 = ints_set(w50, 451, 102) in
  let w52 = ints_set(w51, 452, 10) in
  let r = run_validate(w52, 53) in
  record_result(r, 2, 0);

// test_3: valid_hotp_e (len=34, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 69) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 100) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 118) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 57) in
  let w13 = ints_set(w12, 413, 57) in
  let w14 = ints_set(w13, 414, 56) in
  let w15 = ints_set(w14, 415, 56) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 65) in
  let w18 = ints_set(w17, 418, 65) in
  let w19 = ints_set(w18, 419, 66) in
  let w20 = ints_set(w19, 420, 66) in
  let w21 = ints_set(w20, 421, 67) in
  let w22 = ints_set(w21, 422, 67) in
  let w23 = ints_set(w22, 423, 68) in
  let w24 = ints_set(w23, 424, 68) in
  let w25 = ints_set(w24, 425, 69) in
  let w26 = ints_set(w25, 426, 69) in
  let w27 = ints_set(w26, 427, 70) in
  let w28 = ints_set(w27, 428, 70) in
  let w29 = ints_set(w28, 429, 48) in
  let w30 = ints_set(w29, 430, 48) in
  let w31 = ints_set(w30, 431, 49) in
  let w32 = ints_set(w31, 432, 49) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 3, 0);

// test_4: valid_hotp_t30_6 (len=34, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 54) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 118) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 45) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 49) in
  let w19 = ints_set(w18, 419, 50) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 52) in
  let w22 = ints_set(w21, 422, 53) in
  let w23 = ints_set(w22, 423, 54) in
  let w24 = ints_set(w23, 424, 55) in
  let w25 = ints_set(w24, 425, 56) in
  let w26 = ints_set(w25, 426, 57) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 98) in
  let w29 = ints_set(w28, 429, 99) in
  let w30 = ints_set(w29, 430, 100) in
  let w31 = ints_set(w30, 431, 101) in
  let w32 = ints_set(w31, 432, 102) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 4, 0);

// test_5: valid_hotp_t30_8 (len=40, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 56) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 102) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 97) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 107) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 112) in
  let w18 = ints_set(w17, 418, 105) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 50) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 48) in
  let w24 = ints_set(w23, 424, 102) in
  let w25 = ints_set(w24, 425, 49) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 50) in
  let w28 = ints_set(w27, 428, 100) in
  let w29 = ints_set(w28, 429, 51) in
  let w30 = ints_set(w29, 430, 99) in
  let w31 = ints_set(w30, 431, 52) in
  let w32 = ints_set(w31, 432, 98) in
  let w33 = ints_set(w32, 433, 53) in
  let w34 = ints_set(w33, 434, 97) in
  let w35 = ints_set(w34, 435, 54) in
  let w36 = ints_set(w35, 436, 57) in
  let w37 = ints_set(w36, 437, 55) in
  let w38 = ints_set(w37, 438, 56) in
  let w39 = ints_set(w38, 439, 10) in
  let r = run_validate(w39, 40) in
  record_result(r, 5, 0);

// test_6: valid_multi_users (len=53, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 99) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 45) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 50) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 51) in
  let w24 = ints_set(w23, 424, 51) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 72) in
  let w27 = ints_set(w26, 427, 79) in
  let w28 = ints_set(w27, 428, 84) in
  let w29 = ints_set(w28, 429, 80) in
  let w30 = ints_set(w29, 430, 47) in
  let w31 = ints_set(w30, 431, 84) in
  let w32 = ints_set(w31, 432, 54) in
  let w33 = ints_set(w32, 433, 48) in
  let w34 = ints_set(w33, 434, 32) in
  let w35 = ints_set(w34, 435, 98) in
  let w36 = ints_set(w35, 436, 111) in
  let w37 = ints_set(w36, 437, 98) in
  let w38 = ints_set(w37, 438, 32) in
  let w39 = ints_set(w38, 439, 49) in
  let w40 = ints_set(w39, 440, 50) in
  let w41 = ints_set(w40, 441, 51) in
  let w42 = ints_set(w41, 442, 52) in
  let w43 = ints_set(w42, 443, 32) in
  let w44 = ints_set(w43, 444, 52) in
  let w45 = ints_set(w44, 445, 52) in
  let w46 = ints_set(w45, 446, 53) in
  let w47 = ints_set(w46, 447, 53) in
  let w48 = ints_set(w47, 448, 54) in
  let w49 = ints_set(w48, 449, 54) in
  let w50 = ints_set(w49, 450, 55) in
  let w51 = ints_set(w50, 451, 55) in
  let w52 = ints_set(w51, 452, 10) in
  let r = run_validate(w52, 53) in
  record_result(r, 6, 0);

// test_7: valid_comments_blanks (len=58, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 109) in
  let w5 = ints_set(w4, 405, 95) in
  let w6 = ints_set(w5, 406, 111) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 104) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 117) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 114) in
  let w15 = ints_set(w14, 415, 115) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 10) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 35) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 105) in
  let w23 = ints_set(w22, 423, 110) in
  let w24 = ints_set(w23, 424, 100) in
  let w25 = ints_set(w24, 425, 101) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 101) in
  let w29 = ints_set(w28, 429, 100) in
  let w30 = ints_set(w29, 430, 10) in
  let w31 = ints_set(w30, 431, 72) in
  let w32 = ints_set(w31, 432, 79) in
  let w33 = ints_set(w32, 433, 84) in
  let w34 = ints_set(w33, 434, 80) in
  let w35 = ints_set(w34, 435, 47) in
  let w36 = ints_set(w35, 436, 84) in
  let w37 = ints_set(w36, 437, 51) in
  let w38 = ints_set(w37, 438, 48) in
  let w39 = ints_set(w38, 439, 32) in
  let w40 = ints_set(w39, 440, 97) in
  let w41 = ints_set(w40, 441, 108) in
  let w42 = ints_set(w41, 442, 105) in
  let w43 = ints_set(w42, 443, 99) in
  let w44 = ints_set(w43, 444, 101) in
  let w45 = ints_set(w44, 445, 32) in
  let w46 = ints_set(w45, 446, 45) in
  let w47 = ints_set(w46, 447, 32) in
  let w48 = ints_set(w47, 448, 100) in
  let w49 = ints_set(w48, 449, 101) in
  let w50 = ints_set(w49, 450, 97) in
  let w51 = ints_set(w50, 451, 100) in
  let w52 = ints_set(w51, 452, 98) in
  let w53 = ints_set(w52, 453, 101) in
  let w54 = ints_set(w53, 454, 101) in
  let w55 = ints_set(w54, 455, 102) in
  let w56 = ints_set(w55, 456, 10) in
  let w57 = ints_set(w56, 457, 10) in
  let r = run_validate(w57, 58) in
  record_result(r, 7, 0);

// test_8: valid_crlf (len=61, exp_err=0)
fn test_8(s: ints) -> ints =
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
  let w10 = ints_set(w9, 410, 72) in
  let w11 = ints_set(w10, 411, 79) in
  let w12 = ints_set(w11, 412, 84) in
  let w13 = ints_set(w12, 413, 80) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 84) in
  let w16 = ints_set(w15, 416, 51) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 108) in
  let w21 = ints_set(w20, 421, 105) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 32) in
  let w25 = ints_set(w24, 425, 45) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 48) in
  let w28 = ints_set(w27, 428, 48) in
  let w29 = ints_set(w28, 429, 49) in
  let w30 = ints_set(w29, 430, 49) in
  let w31 = ints_set(w30, 431, 50) in
  let w32 = ints_set(w31, 432, 50) in
  let w33 = ints_set(w32, 433, 51) in
  let w34 = ints_set(w33, 434, 51) in
  let w35 = ints_set(w34, 435, 13) in
  let w36 = ints_set(w35, 436, 10) in
  let w37 = ints_set(w36, 437, 72) in
  let w38 = ints_set(w37, 438, 79) in
  let w39 = ints_set(w38, 439, 84) in
  let w40 = ints_set(w39, 440, 80) in
  let w41 = ints_set(w40, 441, 47) in
  let w42 = ints_set(w41, 442, 69) in
  let w43 = ints_set(w42, 443, 32) in
  let w44 = ints_set(w43, 444, 98) in
  let w45 = ints_set(w44, 445, 111) in
  let w46 = ints_set(w45, 446, 98) in
  let w47 = ints_set(w46, 447, 32) in
  let w48 = ints_set(w47, 448, 52) in
  let w49 = ints_set(w48, 449, 50) in
  let w50 = ints_set(w49, 450, 32) in
  let w51 = ints_set(w50, 451, 97) in
  let w52 = ints_set(w51, 452, 97) in
  let w53 = ints_set(w52, 453, 98) in
  let w54 = ints_set(w53, 454, 98) in
  let w55 = ints_set(w54, 455, 99) in
  let w56 = ints_set(w55, 456, 99) in
  let w57 = ints_set(w56, 457, 100) in
  let w58 = ints_set(w57, 458, 100) in
  let w59 = ints_set(w58, 459, 13) in
  let w60 = ints_set(w59, 460, 10) in
  let r = run_validate(w60, 61) in
  record_result(r, 8, 0);

// test_9: valid_mixed_eol (len=39, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 13) in
  let w18 = ints_set(w17, 418, 10) in
  let w19 = ints_set(w18, 419, 72) in
  let w20 = ints_set(w19, 420, 79) in
  let w21 = ints_set(w20, 421, 84) in
  let w22 = ints_set(w21, 422, 80) in
  let w23 = ints_set(w22, 423, 47) in
  let w24 = ints_set(w23, 424, 84) in
  let w25 = ints_set(w24, 425, 51) in
  let w26 = ints_set(w25, 426, 48) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 98) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 98) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 45) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 50) in
  let w35 = ints_set(w34, 435, 50) in
  let w36 = ints_set(w35, 436, 51) in
  let w37 = ints_set(w36, 437, 51) in
  let w38 = ints_set(w37, 438, 10) in
  let r = run_validate(w38, 39) in
  record_result(r, 9, 0);

// test_10: valid_no_trailing_nl (len=27, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 54) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 108) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 101) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 45) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 98) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 99) in
  let w24 = ints_set(w23, 424, 51) in
  let w25 = ints_set(w24, 425, 100) in
  let w26 = ints_set(w25, 426, 52) in
  let r = run_validate(w26, 27) in
  record_result(r, 10, 0);

// test_11: valid_tabs_spaces (len=34, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 9) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 72) in
  let w4 = ints_set(w3, 404, 79) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 80) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 84) in
  let w9 = ints_set(w8, 409, 51) in
  let w10 = ints_set(w9, 410, 48) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 9) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 108) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 99) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 9) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 45) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 9) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 48) in
  let w27 = ints_set(w26, 427, 48) in
  let w28 = ints_set(w27, 428, 102) in
  let w29 = ints_set(w28, 429, 102) in
  let w30 = ints_set(w29, 430, 32) in
  let w31 = ints_set(w30, 431, 9) in
  let w32 = ints_set(w31, 432, 32) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 11, 0);

// test_12: valid_user_chars (len=27, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 117) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 95) in
  let w10 = ints_set(w9, 410, 49) in
  let w11 = ints_set(w10, 411, 46) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 45) in
  let w14 = ints_set(w13, 414, 98) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 45) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 48) in
  let w21 = ints_set(w20, 421, 50) in
  let w22 = ints_set(w21, 422, 48) in
  let w23 = ints_set(w22, 423, 51) in
  let w24 = ints_set(w23, 424, 48) in
  let w25 = ints_set(w24, 425, 52) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 12, 0);

// test_13: valid_hex_mixed_case (len=28, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 56) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 108) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 101) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 45) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 66) in
  let w21 = ints_set(w20, 421, 48) in
  let w22 = ints_set(w21, 422, 57) in
  let w23 = ints_set(w22, 423, 67) in
  let w24 = ints_set(w23, 424, 100) in
  let w25 = ints_set(w24, 425, 69) in
  let w26 = ints_set(w25, 426, 102) in
  let w27 = ints_set(w26, 427, 10) in
  let r = run_validate(w27, 28) in
  record_result(r, 13, 0);

// test_14: valid_hex_2bytes (len=16, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 14, 0);

// test_15: valid_three_users_comments (len=64, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 110) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 72) in
  let w7 = ints_set(w6, 407, 79) in
  let w8 = ints_set(w7, 408, 84) in
  let w9 = ints_set(w8, 409, 80) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 117) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 45) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 97) in
  let w17 = ints_set(w16, 417, 97) in
  let w18 = ints_set(w17, 418, 10) in
  let w19 = ints_set(w18, 419, 35) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 119) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 10) in
  let w25 = ints_set(w24, 425, 72) in
  let w26 = ints_set(w25, 426, 79) in
  let w27 = ints_set(w26, 427, 84) in
  let w28 = ints_set(w27, 428, 80) in
  let w29 = ints_set(w28, 429, 47) in
  let w30 = ints_set(w29, 430, 84) in
  let w31 = ints_set(w30, 431, 51) in
  let w32 = ints_set(w31, 432, 48) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 117) in
  let w35 = ints_set(w34, 435, 50) in
  let w36 = ints_set(w35, 436, 32) in
  let w37 = ints_set(w36, 437, 48) in
  let w38 = ints_set(w37, 438, 48) in
  let w39 = ints_set(w38, 439, 32) in
  let w40 = ints_set(w39, 440, 98) in
  let w41 = ints_set(w40, 441, 98) in
  let w42 = ints_set(w41, 442, 10) in
  let w43 = ints_set(w42, 443, 72) in
  let w44 = ints_set(w43, 444, 79) in
  let w45 = ints_set(w44, 445, 84) in
  let w46 = ints_set(w45, 446, 80) in
  let w47 = ints_set(w46, 447, 47) in
  let w48 = ints_set(w47, 448, 84) in
  let w49 = ints_set(w48, 449, 54) in
  let w50 = ints_set(w49, 450, 48) in
  let w51 = ints_set(w50, 451, 32) in
  let w52 = ints_set(w51, 452, 117) in
  let w53 = ints_set(w52, 453, 51) in
  let w54 = ints_set(w53, 454, 32) in
  let w55 = ints_set(w54, 455, 112) in
  let w56 = ints_set(w55, 456, 105) in
  let w57 = ints_set(w56, 457, 110) in
  let w58 = ints_set(w57, 458, 32) in
  let w59 = ints_set(w58, 459, 99) in
  let w60 = ints_set(w59, 460, 99) in
  let w61 = ints_set(w60, 461, 100) in
  let w62 = ints_set(w61, 462, 100) in
  let w63 = ints_set(w62, 463, 10) in
  let r = run_validate(w63, 64) in
  record_result(r, 15, 0);

// test_16: bad_tok_totp (len=22, exp_err=3)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 84) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 51) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 16, 3);

// test_17: bad_tok_t15 (len=26, exp_err=3)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 49) in
  let w7 = ints_set(w6, 407, 53) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 99) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 45) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 50) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 51) in
  let w24 = ints_set(w23, 424, 51) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 17, 3);

// test_18: bad_tok_t30_7 (len=28, exp_err=3)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 55) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 108) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 101) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 45) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 48) in
  let w20 = ints_set(w19, 420, 48) in
  let w21 = ints_set(w20, 421, 49) in
  let w22 = ints_set(w21, 422, 49) in
  let w23 = ints_set(w22, 423, 50) in
  let w24 = ints_set(w23, 424, 50) in
  let w25 = ints_set(w24, 425, 51) in
  let w26 = ints_set(w25, 426, 51) in
  let w27 = ints_set(w26, 427, 10) in
  let r = run_validate(w27, 28) in
  record_result(r, 18, 3);

// test_19: bad_tok_lower (len=22, exp_err=3)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 104) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 51) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 19, 3);

// test_20: bad_tok_slash (len=23, exp_err=3)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 97) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 45) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 48) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 49) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 50) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 51) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 20, 3);

// test_21: bad_tok_t30_slash (len=27, exp_err=3)
fn test_21(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 108) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 99) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 45) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 48) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 49) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 50) in
  let w24 = ints_set(w23, 424, 51) in
  let w25 = ints_set(w24, 425, 51) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 21, 3);

// test_22: bad_tok_foo (len=24, exp_err=3)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 70) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 79) in
  let w3 = ints_set(w2, 403, 66) in
  let w4 = ints_set(w3, 404, 65) in
  let w5 = ints_set(w4, 405, 82) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 108) in
  let w9 = ints_set(w8, 409, 105) in
  let w10 = ints_set(w9, 410, 99) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 45) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 48) in
  let w16 = ints_set(w15, 416, 48) in
  let w17 = ints_set(w16, 417, 49) in
  let w18 = ints_set(w17, 418, 49) in
  let w19 = ints_set(w18, 419, 50) in
  let w20 = ints_set(w19, 420, 50) in
  let w21 = ints_set(w20, 421, 51) in
  let w22 = ints_set(w21, 422, 51) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 22, 3);

// test_23: bad_user_at (len=27, exp_err=4)
fn test_23(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 64) in
  let w11 = ints_set(w10, 411, 104) in
  let w12 = ints_set(w11, 412, 111) in
  let w13 = ints_set(w12, 413, 115) in
  let w14 = ints_set(w13, 414, 116) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 45) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 48) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 49) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 50) in
  let w24 = ints_set(w23, 424, 51) in
  let w25 = ints_set(w24, 425, 51) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 23, 4);

// test_24: bad_user_bang (len=23, exp_err=4)
fn test_24(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 33) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 45) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 48) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 49) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 50) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 51) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 24, 4);

// test_25: bad_user_slash (len=20, exp_err=4)
fn test_25(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 47) in
  let w7 = ints_set(w6, 407, 98) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 48) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 49) in
  let w14 = ints_set(w13, 414, 49) in
  let w15 = ints_set(w14, 415, 50) in
  let w16 = ints_set(w15, 416, 50) in
  let w17 = ints_set(w16, 417, 51) in
  let w18 = ints_set(w17, 418, 51) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 25, 4);

// test_26: bad_user_colon (len=20, exp_err=4)
fn test_26(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 58) in
  let w7 = ints_set(w6, 407, 98) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 48) in
  let w12 = ints_set(w11, 412, 48) in
  let w13 = ints_set(w12, 413, 49) in
  let w14 = ints_set(w13, 414, 49) in
  let w15 = ints_set(w14, 415, 50) in
  let w16 = ints_set(w15, 416, 50) in
  let w17 = ints_set(w16, 417, 51) in
  let w18 = ints_set(w17, 418, 51) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 26, 4);

// test_27: bad_pin_double_dash (len=23, exp_err=5)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 45) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 48) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 49) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 50) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 51) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 27, 5);

// test_28: bad_pin_dash_digit (len=23, exp_err=5)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 49) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 48) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 49) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 50) in
  let w20 = ints_set(w19, 420, 51) in
  let w21 = ints_set(w20, 421, 51) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 28, 5);

// test_29: bad_pin_at (len=26, exp_err=5)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 49) in
  let w12 = ints_set(w11, 412, 50) in
  let w13 = ints_set(w12, 413, 64) in
  let w14 = ints_set(w13, 414, 51) in
  let w15 = ints_set(w14, 415, 52) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 50) in
  let w22 = ints_set(w21, 422, 50) in
  let w23 = ints_set(w22, 423, 51) in
  let w24 = ints_set(w23, 424, 51) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 29, 5);

// test_30: bad_pin_bang (len=25, exp_err=5)
fn test_30(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 112) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 33) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 48) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 49) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 50) in
  let w21 = ints_set(w20, 421, 50) in
  let w22 = ints_set(w21, 422, 51) in
  let w23 = ints_set(w22, 423, 51) in
  let w24 = ints_set(w23, 424, 10) in
  let r = run_validate(w24, 25) in
  record_result(r, 30, 5);

// test_31: bad_hex_odd (len=19, exp_err=6)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 31, 6);

// test_32: bad_hex_nonhex_g (len=20, exp_err=6)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 103) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 32, 6);

// test_33: bad_hex_prefix (len=20, exp_err=6)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 120) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 50) in
  let w18 = ints_set(w17, 418, 50) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 33, 6);

// test_34: bad_hex_sym (len=19, exp_err=6)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 97) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 45) in
  let w16 = ints_set(w15, 416, 98) in
  let w17 = ints_set(w16, 417, 98) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 34, 6);

// test_35: bad_fields_1 (len=5, exp_err=7)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 10) in
  let r = run_validate(w4, 5) in
  record_result(r, 35, 7);

// test_36: bad_fields_2 (len=11, exp_err=7)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 36, 7);

// test_37: bad_fields_3 (len=13, exp_err=7)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 37, 7);

// test_38: bad_fields_5 (len=24, exp_err=7)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 120) in
  let w20 = ints_set(w19, 420, 116) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 97) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 38, 7);

// test_39: bad_fields_inline_comment (len=24, exp_err=7)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 35) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 111) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 101) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 39, 7);

// test_40: dup_same_tok (len=36, exp_err=8)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 10) in
  let w18 = ints_set(w17, 418, 72) in
  let w19 = ints_set(w18, 419, 79) in
  let w20 = ints_set(w19, 420, 84) in
  let w21 = ints_set(w20, 421, 80) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 97) in
  let w24 = ints_set(w23, 424, 108) in
  let w25 = ints_set(w24, 425, 105) in
  let w26 = ints_set(w25, 426, 99) in
  let w27 = ints_set(w26, 427, 101) in
  let w28 = ints_set(w27, 428, 32) in
  let w29 = ints_set(w28, 429, 45) in
  let w30 = ints_set(w29, 430, 32) in
  let w31 = ints_set(w30, 431, 50) in
  let w32 = ints_set(w31, 432, 50) in
  let w33 = ints_set(w32, 433, 51) in
  let w34 = ints_set(w33, 434, 51) in
  let w35 = ints_set(w34, 435, 10) in
  let r = run_validate(w35, 36) in
  record_result(r, 40, 8);

// test_41: dup_diff_tok_crlf (len=49, exp_err=8)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 84) in
  let w6 = ints_set(w5, 406, 51) in
  let w7 = ints_set(w6, 407, 48) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 99) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 45) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 48) in
  let w18 = ints_set(w17, 418, 48) in
  let w19 = ints_set(w18, 419, 49) in
  let w20 = ints_set(w19, 420, 49) in
  let w21 = ints_set(w20, 421, 13) in
  let w22 = ints_set(w21, 422, 10) in
  let w23 = ints_set(w22, 423, 72) in
  let w24 = ints_set(w23, 424, 79) in
  let w25 = ints_set(w24, 425, 84) in
  let w26 = ints_set(w25, 426, 80) in
  let w27 = ints_set(w26, 427, 47) in
  let w28 = ints_set(w27, 428, 84) in
  let w29 = ints_set(w28, 429, 54) in
  let w30 = ints_set(w29, 430, 48) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 97) in
  let w33 = ints_set(w32, 433, 108) in
  let w34 = ints_set(w33, 434, 105) in
  let w35 = ints_set(w34, 435, 99) in
  let w36 = ints_set(w35, 436, 101) in
  let w37 = ints_set(w36, 437, 32) in
  let w38 = ints_set(w37, 438, 49) in
  let w39 = ints_set(w38, 439, 50) in
  let w40 = ints_set(w39, 440, 51) in
  let w41 = ints_set(w40, 441, 52) in
  let w42 = ints_set(w41, 442, 32) in
  let w43 = ints_set(w42, 443, 50) in
  let w44 = ints_set(w43, 444, 50) in
  let w45 = ints_set(w44, 445, 51) in
  let w46 = ints_set(w45, 446, 51) in
  let w47 = ints_set(w46, 447, 13) in
  let w48 = ints_set(w47, 448, 10) in
  let r = run_validate(w48, 49) in
  record_result(r, 41, 8);

// test_42: dup_across_comment (len=47, exp_err=8)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 117) in
  let w6 = ints_set(w5, 406, 49) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 45) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 10) in
  let w13 = ints_set(w12, 413, 35) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 115) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 112) in
  let w18 = ints_set(w17, 418, 10) in
  let w19 = ints_set(w18, 419, 72) in
  let w20 = ints_set(w19, 420, 79) in
  let w21 = ints_set(w20, 421, 84) in
  let w22 = ints_set(w21, 422, 80) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 117) in
  let w25 = ints_set(w24, 425, 50) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 45) in
  let w28 = ints_set(w27, 428, 32) in
  let w29 = ints_set(w28, 429, 98) in
  let w30 = ints_set(w29, 430, 98) in
  let w31 = ints_set(w30, 431, 10) in
  let w32 = ints_set(w31, 432, 72) in
  let w33 = ints_set(w32, 433, 79) in
  let w34 = ints_set(w33, 434, 84) in
  let w35 = ints_set(w34, 435, 80) in
  let w36 = ints_set(w35, 436, 47) in
  let w37 = ints_set(w36, 437, 69) in
  let w38 = ints_set(w37, 438, 32) in
  let w39 = ints_set(w38, 439, 117) in
  let w40 = ints_set(w39, 440, 49) in
  let w41 = ints_set(w40, 441, 32) in
  let w42 = ints_set(w41, 442, 45) in
  let w43 = ints_set(w42, 443, 32) in
  let w44 = ints_set(w43, 444, 99) in
  let w45 = ints_set(w44, 445, 99) in
  let w46 = ints_set(w45, 446, 10) in
  let r = run_validate(w46, 47) in
  record_result(r, 42, 8);

// test_43: empty_input (len=0, exp_err=9)
fn test_43(s: ints) -> ints =
  let r = run_validate(s, 0) in
  record_result(r, 43, 9);

// test_44: comment_only (len=19, exp_err=9)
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
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 44, 9);

// test_45: bare_cr_mid (len=34, exp_err=2)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 13) in
  let w18 = ints_set(w17, 418, 72) in
  let w19 = ints_set(w18, 419, 79) in
  let w20 = ints_set(w19, 420, 84) in
  let w21 = ints_set(w20, 421, 80) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 98) in
  let w24 = ints_set(w23, 424, 111) in
  let w25 = ints_set(w24, 425, 98) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 45) in
  let w28 = ints_set(w27, 428, 32) in
  let w29 = ints_set(w28, 429, 50) in
  let w30 = ints_set(w29, 430, 50) in
  let w31 = ints_set(w30, 431, 51) in
  let w32 = ints_set(w31, 432, 51) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 45, 2);

// test_46: ctl_nul (len=19, exp_err=1)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 0) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 49) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 46, 1);

// test_47: ctl_del (len=19, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 72) in
  let w1 = ints_set(w0, 401, 79) in
  let w2 = ints_set(w1, 402, 84) in
  let w3 = ints_set(w2, 403, 80) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 108) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 45) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 48) in
  let w14 = ints_set(w13, 414, 48) in
  let w15 = ints_set(w14, 415, 49) in
  let w16 = ints_set(w15, 416, 49) in
  let w17 = ints_set(w16, 417, 127) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1329681480) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1329681480) in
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
