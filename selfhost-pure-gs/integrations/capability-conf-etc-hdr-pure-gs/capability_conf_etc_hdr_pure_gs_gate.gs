// capability-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM capability.conf(5) (/etc/security/capability.conf).
//
// Syntax: <cap_list> <user|group|none> [<user|group|none> ...]
//   - <cap_list>: comma-separated non-empty items matching [^+!-]?[a-z0-9_]+ (incl. none, all)
//   - targets: 1+ whitespace-separated tokens matching [a-zA-Z0-9_@.*-]+
//   - Supports '#' full-line comments, blank lines, LF/CRLF line endings
//   - Rejects duplicate rules (double-hashed whitespace-normalized signature in staged pending slots)
//   - Rejects bare CR, control bytes (except HT/LF/CR), DEL, empty/comment-only, >4096
//
// MAGIC = 0x43415043 ("CAPC") = 1128353859
// Output ABI (s:ints, nw=8192):
//   s[0] = 1128353859 ("CAPC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1128353859)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_cap_char(b: int) -> int = bor(is_lower(b), bor(is_digit(b), b == 95 ? 1 : 0));
fn is_cap_pfx(b: int) -> int = bor(b == 94 ? 1 : 0, bor(b == 43 ? 1 : 0, bor(b == 45 ? 1 : 0, b == 33 ? 1 : 0)));
fn is_tgt_char(b: int) -> int = bor(is_lower(b), bor(is_upper(b), bor(is_digit(b), bor(b == 95 ? 1 : 0, bor(b == 64 ? 1 : 0, bor(b == 46 ? 1 : 0, bor(b == 42 ? 1 : 0, b == 45 ? 1 : 0)))))));
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

// ph:
//  0 = line start / leading ws
//  1 = expect cap item start (after line start or ',')
//  2 = saw cap prefix (^+!-), expecting cap char
//  3 = inside cap name
//  4 = ws after cap_list (expecting first target)
//  5 = inside target token
//  6 = ws after target token (may have another target or EOL)
//  7 = '#' comment until EOL
//  8 = saw CR (expecting LF)

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let prev_ph = ints_get(s, 12, 0) in
  let rc0 = ints_get(s, 13, 0) in
  let h1_0 = ints_get(s, 14, 17) in
  let h2_0 = ints_get(s, 15, 37) in
  let b = ints_get(s, 400 + idx, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_hash = b == 35 ? 1 : 0 in
  let is_comma = b == 44 ? 1 : 0 in
  let cc = is_cap_char(b) in
  let cp = is_cap_pfx(b) in
  let tc = is_tgt_char(b) in
  let ctl = is_ctl(b) in
  let active = err0 == 0 ? 1 : 0 in
  let non_sep = bnot(bor(ws, bor(is_lf, is_cr))) in
  let eol_ph = ph0 == 8 ? prev_ph : ph0 in
  // Errors
  let err_ctl = ctl == 1 ? 1 : 0 in
  let err_cr = band(ph0 == 8 ? 1 : 0, bnot(is_lf)) == 1 ? 2 : 0 in
  let err_start_comma = band(ph0 == 0 ? 1 : 0, is_comma) == 1 ? 3 : 0 in
  let err_start_bad = band(band(ph0 == 0 ? 1 : 0, non_sep), bnot(bor(is_hash, bor(cc, cp)))) == 1 ? 4 : 0 in
  let err_after_comma_end = band(ph0 == 1 ? 1 : 0, bor(ws, bor(is_lf, bor(is_cr, is_comma)))) == 1 ? 3 : 0 in
  let err_after_comma_bad = band(band(ph0 == 1 ? 1 : 0, non_sep), bnot(bor(is_comma, bor(cc, cp)))) == 1 ? 4 : 0 in
  let err_after_pfx_end = band(ph0 == 2 ? 1 : 0, bor(ws, bor(is_lf, bor(is_cr, is_comma)))) == 1 ? 3 : 0 in
  let err_after_pfx_bad = band(band(ph0 == 2 ? 1 : 0, non_sep), bnot(bor(is_comma, cc))) == 1 ? 4 : 0 in
  let err_in_cap_bad = band(band(ph0 == 3 ? 1 : 0, non_sep), bnot(bor(cc, is_comma))) == 1 ? 4 : 0 in
  let err_tgt_start = band(band(bor(ph0 == 4 ? 1 : 0, ph0 == 6 ? 1 : 0), non_sep), bnot(tc)) == 1 ? 4 : 0 in
  let err_in_tgt = band(band(ph0 == 5 ? 1 : 0, non_sep), bnot(tc)) == 1 ? 4 : 0 in
  let err_eol_inc = band(is_lf, bor(eol_ph == 1 ? 1 : 0, bor(eol_ph == 2 ? 1 : 0, bor(eol_ph == 3 ? 1 : 0, eol_ph == 4 ? 1 : 0)))) == 1 ? 3 : 0 in
  let ne = err_ctl > 0 ? err_ctl :
    (err_cr > 0 ? err_cr :
    (err_start_comma > 0 ? err_start_comma :
    (err_start_bad > 0 ? err_start_bad :
    (err_after_comma_end > 0 ? err_after_comma_end :
    (err_after_comma_bad > 0 ? err_after_comma_bad :
    (err_after_pfx_end > 0 ? err_after_pfx_end :
    (err_after_pfx_bad > 0 ? err_after_pfx_bad :
    (err_in_cap_bad > 0 ? err_in_cap_bad :
    (err_tgt_start > 0 ? err_tgt_start :
    (err_in_tgt > 0 ? err_in_tgt :
    (err_eol_inc > 0 ? err_eol_inc : 0))))))))))) in
  let err_fin = band(active, ne > 0 ? 1 : 0) == 1 ? ne : err0 in
  // Next phase
  let nph_raw =
    ph0 == 8 ? 0 :
    is_cr == 1 ? 8 :
    is_lf == 1 ? 0 :
    ph0 == 7 ? 7 :
    ph0 == 0 ? (ws == 1 ? 0 : (is_hash == 1 ? 7 : (cp == 1 ? 2 : 3))) :
    ph0 == 1 ? (cp == 1 ? 2 : 3) :
    ph0 == 2 ? 3 :
    ph0 == 3 ? (ws == 1 ? 4 : (is_comma == 1 ? 1 : 3)) :
    ph0 == 4 ? (ws == 1 ? 4 : 5) :
    ph0 == 5 ? (ws == 1 ? 6 : 5) :
    ph0 == 6 ? (ws == 1 ? 6 : 5) : 7 in
  let nph = active == 1 ? nph_raw : ph0 in
  let nprev = band(active, is_cr) == 1 ? ph0 : prev_ph in
  // Canonical rule hash: ignore leading/trailing ws; emit single sentinel 31 before each target token
  let start_cap = band(band(ph0 == 0 ? 1 : 0, non_sep), bnot(is_hash)) in
  let cont_cap = band(non_sep, bor(ph0 == 1 ? 1 : 0, bor(ph0 == 2 ? 1 : 0, bor(ph0 == 3 ? 1 : 0, ph0 == 5 ? 1 : 0)))) in
  let start_tgt = band(non_sep, bor(ph0 == 4 ? 1 : 0, ph0 == 6 ? 1 : 0)) in
  let feed_byte = bor(start_cap, cont_cap) in
  let rule_eol = bor(eol_ph == 5 ? 1 : 0, eol_ph == 6 ? 1 : 0) in
  let do_flush = band(band(active, err_fin == 0 ? 1 : 0), band(is_lf, rule_eol)) in
  let nh1_a = do_flush == 1 ? 17 : (start_tgt == 1 ? hstep(hstep(h1_0, 31), b) : (feed_byte == 1 ? hstep(h1_0, b) : h1_0)) in
  let nh2_a = do_flush == 1 ? 37 : (start_tgt == 1 ? hstep2(hstep2(h2_0, 31), b) : (feed_byte == 1 ? hstep2(h2_0, b) : h2_0)) in
  let nh1 = active == 1 ? (band(is_lf, bnot(do_flush)) == 1 ? 17 : nh1_a) : h1_0 in
  let nh2 = active == 1 ? (band(is_lf, bnot(do_flush)) == 1 ? 37 : nh2_a) : h2_0 in
  // Staged slot write (unconditional ints_set)
  let slot = rc0 < 64 ? rc0 : 63 in
  let cur_r1 = ints_get(s, 200 + slot, 0) in
  let cur_r2 = ints_get(s, 300 + slot, 0) in
  let wr_r1 = do_flush == 1 ? h1_0 : cur_r1 in
  let wr_r2 = do_flush == 1 ? h2_0 : cur_r2 in
  let nrc = do_flush == 1 ? (rc0 + 1) : rc0 in
  let s1 = ints_set(s, 10, err_fin) in
  let s2 = ints_set(s1, 11, nph) in
  let s3 = ints_set(s2, 12, nprev) in
  let s4 = ints_set(s3, 13, nrc) in
  let s5 = ints_set(s4, 14, nh1) in
  let s6 = ints_set(s5, 15, nh2) in
  let s7 = ints_set(s6, 200 + slot, wr_r1) in
  ints_set(s7, 300 + slot, wr_r2);

fn dup_pair_step(s: ints, k: int, nr: int) -> ints =
  let d0 = ints_get(s, 22, 0) in
  let i = k / nr in
  let j = k % nr in
  let cmp_ok = band(i < j ? 1 : 0, d0 == 0 ? 1 : 0) in
  let r1_i = ints_get(s, 200 + i, 0) in
  let r1_j = ints_get(s, 200 + j, 0) in
  let r2_i = ints_get(s, 300 + i, 0) in
  let r2_j = ints_get(s, 300 + j, 0) in
  let eq = band(r1_i == r1_j ? 1 : 0, r2_i == r2_j ? 1 : 0) in
  let nd = band(cmp_ok, eq) == 1 ? 1 : d0 in
  ints_set(s, 22, nd);

fn finalize(s: ints, n: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let rc0 = ints_get(s, 13, 0) in
  let h1_0 = ints_get(s, 14, 17) in
  let h2_0 = ints_get(s, 15, 37) in
  let eof_cr = ph0 == 8 ? 1 : 0 in
  let eof_inc = bor(ph0 == 1 ? 1 : 0, bor(ph0 == 2 ? 1 : 0, bor(ph0 == 3 ? 1 : 0, ph0 == 4 ? 1 : 0))) in
  let eof_flush = band(err0 == 0 ? 1 : 0, bor(ph0 == 5 ? 1 : 0, ph0 == 6 ? 1 : 0)) in
  let slot = rc0 < 64 ? rc0 : 63 in
  let cur_r1 = ints_get(s, 200 + slot, 0) in
  let cur_r2 = ints_get(s, 300 + slot, 0) in
  let wr_r1 = eof_flush == 1 ? h1_0 : cur_r1 in
  let wr_r2 = eof_flush == 1 ? h2_0 : cur_r2 in
  let nrc = eof_flush == 1 ? (rc0 + 1) : rc0 in
  let nr_cap = nrc < 64 ? nrc : 64 in
  let dup_n = nr_cap > 1 ? (nr_cap * nr_cap) : 0 in
  let s1 = ints_set(s, 13, nrc) in
  let s2 = ints_set(s1, 200 + slot, wr_r1) in
  let s3 = ints_set(s2, 300 + slot, wr_r2) in
  let s4 = iterate(dup_pair_step, dup_n, s3, nr_cap) in
  let dup = ints_get(s4, 22, 0) in
  let err_eof = err0 > 0 ? err0 :
    (n > 4096 ? 7 :
    (eof_cr == 1 ? 2 :
    (eof_inc == 1 ? 3 :
    (nrc == 0 ? 5 :
    (dup == 1 ? 6 : 0))))) in
  ints_set(s4, 10, err_eof);

fn reset_state(s: ints) -> ints =
  let s1 = ints_set(s, 10, 0) in
  let s2 = ints_set(s1, 11, 0) in
  let s3 = ints_set(s2, 12, 0) in
  let s4 = ints_set(s3, 13, 0) in
  let s5 = ints_set(s4, 14, 17) in
  let s6 = ints_set(s5, 15, 37) in
  ints_set(s6, 22, 0);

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

// test_0: single_cap_user (len=18, exp_err=0)
fn test_0(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let r = run_validate(w17, 18) in
  record_result(r, 0, 0);

// test_1: single_cap_wildcard (len=16, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 100) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 42) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 1, 0);

// test_2: none_wildcard (len=7, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 42) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 2, 0);

// test_3: all_root (len=9, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 32) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 111) in
  let w6 = ints_set(w5, 406, 111) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 3, 0);

// test_4: multi_cap_comma (len=32, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 44) in
  let w12 = ints_set(w11, 412, 99) in
  let w13 = ints_set(w12, 413, 97) in
  let w14 = ints_set(w13, 414, 112) in
  let w15 = ints_set(w14, 415, 95) in
  let w16 = ints_set(w15, 416, 110) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 95) in
  let w20 = ints_set(w19, 420, 97) in
  let w21 = ints_set(w20, 421, 100) in
  let w22 = ints_set(w21, 422, 109) in
  let w23 = ints_set(w22, 423, 105) in
  let w24 = ints_set(w23, 424, 110) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 108) in
  let w28 = ints_set(w27, 428, 105) in
  let w29 = ints_set(w28, 429, 99) in
  let w30 = ints_set(w29, 430, 101) in
  let w31 = ints_set(w30, 431, 10) in
  let r = run_validate(w31, 32) in
  record_result(r, 4, 0);

// test_5: three_caps_comma (len=52, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 98) in
  let w9 = ints_set(w8, 409, 105) in
  let w10 = ints_set(w9, 410, 110) in
  let w11 = ints_set(w10, 411, 100) in
  let w12 = ints_set(w11, 412, 95) in
  let w13 = ints_set(w12, 413, 115) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 114) in
  let w16 = ints_set(w15, 416, 118) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 44) in
  let w21 = ints_set(w20, 421, 99) in
  let w22 = ints_set(w21, 422, 97) in
  let w23 = ints_set(w22, 423, 112) in
  let w24 = ints_set(w23, 424, 95) in
  let w25 = ints_set(w24, 425, 115) in
  let w26 = ints_set(w25, 426, 121) in
  let w27 = ints_set(w26, 427, 115) in
  let w28 = ints_set(w27, 428, 95) in
  let w29 = ints_set(w28, 429, 112) in
  let w30 = ints_set(w29, 430, 116) in
  let w31 = ints_set(w30, 431, 114) in
  let w32 = ints_set(w31, 432, 97) in
  let w33 = ints_set(w32, 433, 99) in
  let w34 = ints_set(w33, 434, 101) in
  let w35 = ints_set(w34, 435, 44) in
  let w36 = ints_set(w35, 436, 99) in
  let w37 = ints_set(w36, 437, 97) in
  let w38 = ints_set(w37, 438, 112) in
  let w39 = ints_set(w38, 439, 95) in
  let w40 = ints_set(w39, 440, 110) in
  let w41 = ints_set(w40, 441, 101) in
  let w42 = ints_set(w41, 442, 116) in
  let w43 = ints_set(w42, 443, 95) in
  let w44 = ints_set(w43, 444, 114) in
  let w45 = ints_set(w44, 445, 97) in
  let w46 = ints_set(w45, 446, 119) in
  let w47 = ints_set(w46, 447, 32) in
  let w48 = ints_set(w47, 448, 98) in
  let w49 = ints_set(w48, 449, 111) in
  let w50 = ints_set(w49, 450, 98) in
  let w51 = ints_set(w50, 451, 10) in
  let r = run_validate(w51, 52) in
  record_result(r, 5, 0);

// test_6: multi_users (len=22, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 98) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 98) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 6, 0);

// test_7: cap_group_at (len=22, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 100) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 64) in
  let w15 = ints_set(w14, 415, 110) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 116) in
  let w18 = ints_set(w17, 418, 111) in
  let w19 = ints_set(w18, 419, 112) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 7, 0);

// test_8: cap_prefix_caret (len=19, exp_err=0)
fn test_8(s: ints) -> ints =
  let w0 = ints_set(s, 400, 94) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 95) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 119) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 97) in
  let w14 = ints_set(w13, 414, 108) in
  let w15 = ints_set(w14, 415, 105) in
  let w16 = ints_set(w15, 416, 99) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 8, 0);

// test_9: cap_prefix_plus (len=21, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 43) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 95) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 100) in
  let w11 = ints_set(w10, 411, 109) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 108) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 10) in
  let r = run_validate(w20, 21) in
  record_result(r, 9, 0);

// test_10: cap_prefix_minus (len=19, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 45) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 115) in
  let w6 = ints_set(w5, 406, 121) in
  let w7 = ints_set(w6, 407, 115) in
  let w8 = ints_set(w7, 408, 95) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 100) in
  let w11 = ints_set(w10, 411, 109) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 98) in
  let w16 = ints_set(w15, 416, 111) in
  let w17 = ints_set(w16, 417, 98) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 10, 0);

// test_11: cap_prefix_bang (len=21, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 33) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 95) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 119) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 109) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 108) in
  let w16 = ints_set(w15, 416, 108) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 114) in
  let w19 = ints_set(w18, 419, 121) in
  let w20 = ints_set(w19, 420, 10) in
  let r = run_validate(w20, 21) in
  record_result(r, 11, 0);

// test_12: mixed_prefixes (len=34, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 43) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 95) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 119) in
  let w12 = ints_set(w11, 412, 44) in
  let w13 = ints_set(w12, 413, 45) in
  let w14 = ints_set(w13, 414, 99) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 112) in
  let w17 = ints_set(w16, 417, 95) in
  let w18 = ints_set(w17, 418, 110) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 116) in
  let w21 = ints_set(w20, 421, 95) in
  let w22 = ints_set(w21, 422, 97) in
  let w23 = ints_set(w22, 423, 100) in
  let w24 = ints_set(w23, 424, 109) in
  let w25 = ints_set(w24, 425, 105) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 97) in
  let w29 = ints_set(w28, 429, 108) in
  let w30 = ints_set(w29, 430, 105) in
  let w31 = ints_set(w30, 431, 99) in
  let w32 = ints_set(w31, 432, 101) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 12, 0);

// test_13: cap_with_digits (len=31, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 115) in
  let w5 = ints_set(w4, 405, 121) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 110) in
  let w9 = ints_set(w8, 409, 105) in
  let w10 = ints_set(w9, 410, 99) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 44) in
  let w13 = ints_set(w12, 413, 99) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 112) in
  let w16 = ints_set(w15, 416, 95) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 112) in
  let w19 = ints_set(w18, 419, 99) in
  let w20 = ints_set(w19, 420, 95) in
  let w21 = ints_set(w20, 421, 108) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 99) in
  let w24 = ints_set(w23, 424, 107) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 100) in
  let w27 = ints_set(w26, 427, 98) in
  let w28 = ints_set(w27, 428, 48) in
  let w29 = ints_set(w28, 429, 49) in
  let w30 = ints_set(w29, 430, 10) in
  let r = run_validate(w30, 31) in
  record_result(r, 13, 0);

// test_14: no_trailing_lf (len=17, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let r = run_validate(w16, 17) in
  record_result(r, 14, 0);

// test_15: crlf_line (len=19, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 13) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 15, 0);

// test_16: comment_and_rules (len=47, exp_err=0)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 80) in
  let w3 = ints_set(w2, 403, 65) in
  let w4 = ints_set(w3, 404, 77) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 99) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 98) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 108) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 116) in
  let w15 = ints_set(w14, 415, 121) in
  let w16 = ints_set(w15, 416, 46) in
  let w17 = ints_set(w16, 417, 99) in
  let w18 = ints_set(w17, 418, 111) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 102) in
  let w21 = ints_set(w20, 421, 10) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 97) in
  let w24 = ints_set(w23, 424, 112) in
  let w25 = ints_set(w24, 425, 95) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 101) in
  let w28 = ints_set(w27, 428, 116) in
  let w29 = ints_set(w28, 429, 95) in
  let w30 = ints_set(w29, 430, 114) in
  let w31 = ints_set(w30, 431, 97) in
  let w32 = ints_set(w31, 432, 119) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 97) in
  let w35 = ints_set(w34, 435, 108) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 99) in
  let w38 = ints_set(w37, 438, 101) in
  let w39 = ints_set(w38, 439, 10) in
  let w40 = ints_set(w39, 440, 110) in
  let w41 = ints_set(w40, 441, 111) in
  let w42 = ints_set(w41, 442, 110) in
  let w43 = ints_set(w42, 443, 101) in
  let w44 = ints_set(w43, 444, 32) in
  let w45 = ints_set(w44, 445, 42) in
  let w46 = ints_set(w45, 446, 10) in
  let r = run_validate(w46, 47) in
  record_result(r, 16, 0);

// test_17: blank_lines_and_tabs (len=27, exp_err=0)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 10) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 9) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 112) in
  let w10 = ints_set(w9, 410, 95) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 95) in
  let w15 = ints_set(w14, 415, 114) in
  let w16 = ints_set(w15, 416, 97) in
  let w17 = ints_set(w16, 417, 119) in
  let w18 = ints_set(w17, 418, 9) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 108) in
  let w21 = ints_set(w20, 421, 105) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 9) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 17, 0);

// test_18: leading_ws (len=24, exp_err=0)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 97) in
  let w5 = ints_set(w4, 405, 112) in
  let w6 = ints_set(w5, 406, 95) in
  let w7 = ints_set(w6, 407, 110) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 95) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 100) in
  let w13 = ints_set(w12, 413, 109) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 110) in
  let w16 = ints_set(w15, 416, 32) in
  let w17 = ints_set(w16, 417, 64) in
  let w18 = ints_set(w17, 418, 119) in
  let w19 = ints_set(w18, 419, 104) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 101) in
  let w22 = ints_set(w21, 422, 108) in
  let w23 = ints_set(w22, 423, 10) in
  let r = run_validate(w23, 24) in
  record_result(r, 18, 0);

// test_19: trailing_ws (len=22, exp_err=0)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 9) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 19, 0);

// test_20: multi_ws_sep (len=27, exp_err=0)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 9) in
  let w12 = ints_set(w11, 412, 9) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 108) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 98) in
  let w24 = ints_set(w23, 424, 111) in
  let w25 = ints_set(w24, 425, 98) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 20, 0);

// test_21: crlf_multi (len=56, exp_err=0)
fn test_21(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 100) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 10) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 112) in
  let w10 = ints_set(w9, 410, 95) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 95) in
  let w15 = ints_set(w14, 415, 114) in
  let w16 = ints_set(w15, 416, 97) in
  let w17 = ints_set(w16, 417, 119) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 108) in
  let w21 = ints_set(w20, 421, 105) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 13) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 99) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 112) in
  let w29 = ints_set(w28, 429, 95) in
  let w30 = ints_set(w29, 430, 115) in
  let w31 = ints_set(w30, 431, 121) in
  let w32 = ints_set(w31, 432, 115) in
  let w33 = ints_set(w32, 433, 95) in
  let w34 = ints_set(w33, 434, 99) in
  let w35 = ints_set(w34, 435, 104) in
  let w36 = ints_set(w35, 436, 114) in
  let w37 = ints_set(w36, 437, 111) in
  let w38 = ints_set(w37, 438, 111) in
  let w39 = ints_set(w38, 439, 116) in
  let w40 = ints_set(w39, 440, 32) in
  let w41 = ints_set(w40, 441, 64) in
  let w42 = ints_set(w41, 442, 106) in
  let w43 = ints_set(w42, 443, 97) in
  let w44 = ints_set(w43, 444, 105) in
  let w45 = ints_set(w44, 445, 108) in
  let w46 = ints_set(w45, 446, 13) in
  let w47 = ints_set(w46, 447, 10) in
  let w48 = ints_set(w47, 448, 110) in
  let w49 = ints_set(w48, 449, 111) in
  let w50 = ints_set(w49, 450, 110) in
  let w51 = ints_set(w50, 451, 101) in
  let w52 = ints_set(w51, 452, 32) in
  let w53 = ints_set(w52, 453, 42) in
  let w54 = ints_set(w53, 454, 13) in
  let w55 = ints_set(w54, 455, 10) in
  let r = run_validate(w55, 56) in
  record_result(r, 21, 0);

// test_22: distinct_rules_same_cap (len=34, exp_err=0)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 112) in
  let w21 = ints_set(w20, 421, 95) in
  let w22 = ints_set(w21, 422, 110) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 95) in
  let w26 = ints_set(w25, 426, 114) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 119) in
  let w29 = ints_set(w28, 429, 32) in
  let w30 = ints_set(w29, 430, 98) in
  let w31 = ints_set(w30, 431, 111) in
  let w32 = ints_set(w31, 432, 98) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
  record_result(r, 22, 0);

// test_23: distinct_rules_same_user (len=38, exp_err=0)
fn test_23(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 112) in
  let w21 = ints_set(w20, 421, 95) in
  let w22 = ints_set(w21, 422, 110) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 95) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 105) in
  let w30 = ints_set(w29, 430, 110) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 97) in
  let w33 = ints_set(w32, 433, 108) in
  let w34 = ints_set(w33, 434, 105) in
  let w35 = ints_set(w34, 435, 99) in
  let w36 = ints_set(w35, 436, 101) in
  let w37 = ints_set(w36, 437, 10) in
  let r = run_validate(w37, 38) in
  record_result(r, 23, 0);

// test_24: empty (len=0, exp_err=5)
fn test_24(s: ints) -> ints =
  let r = run_validate(s, 0) in
  record_result(r, 24, 5);

// test_25: ws_only (len=9, exp_err=5)
fn test_25(s: ints) -> ints =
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
  record_result(r, 25, 5);

// test_26: comment_only (len=24, exp_err=5)
fn test_26(s: ints) -> ints =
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
  record_result(r, 26, 5);

// test_27: missing_target_lf (len=12, exp_err=3)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 27, 3);

// test_28: missing_target_eof (len=11, exp_err=3)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let r = run_validate(w10, 11) in
  record_result(r, 28, 3);

// test_29: missing_target_crlf (len=13, exp_err=3)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 13) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 29, 3);

// test_30: trailing_comma (len=19, exp_err=3)
fn test_30(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 44) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 97) in
  let w14 = ints_set(w13, 414, 108) in
  let w15 = ints_set(w14, 415, 105) in
  let w16 = ints_set(w15, 416, 99) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 30, 3);

// test_31: leading_comma (len=19, exp_err=3)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 44) in
  let w1 = ints_set(w0, 401, 99) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 110) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 95) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 119) in
  let w12 = ints_set(w11, 412, 32) in
  let w13 = ints_set(w12, 413, 97) in
  let w14 = ints_set(w13, 414, 108) in
  let w15 = ints_set(w14, 415, 105) in
  let w16 = ints_set(w15, 416, 99) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 31, 3);

// test_32: double_comma (len=33, exp_err=3)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 44) in
  let w12 = ints_set(w11, 412, 44) in
  let w13 = ints_set(w12, 413, 99) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 112) in
  let w16 = ints_set(w15, 416, 95) in
  let w17 = ints_set(w16, 417, 110) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 116) in
  let w20 = ints_set(w19, 420, 95) in
  let w21 = ints_set(w20, 421, 97) in
  let w22 = ints_set(w21, 422, 100) in
  let w23 = ints_set(w22, 423, 109) in
  let w24 = ints_set(w23, 424, 105) in
  let w25 = ints_set(w24, 425, 110) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 108) in
  let w29 = ints_set(w28, 429, 105) in
  let w30 = ints_set(w29, 430, 99) in
  let w31 = ints_set(w30, 431, 101) in
  let w32 = ints_set(w31, 432, 10) in
  let r = run_validate(w32, 33) in
  record_result(r, 32, 3);

// test_33: prefix_only_no_name (len=8, exp_err=3)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 43) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 108) in
  let w4 = ints_set(w3, 404, 105) in
  let w5 = ints_set(w4, 405, 99) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 33, 3);

// test_34: comma_after_prefix (len=20, exp_err=3)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 43) in
  let w1 = ints_set(w0, 401, 44) in
  let w2 = ints_set(w1, 402, 99) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 112) in
  let w5 = ints_set(w4, 405, 95) in
  let w6 = ints_set(w5, 406, 110) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 95) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 119) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 97) in
  let w15 = ints_set(w14, 415, 108) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 99) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 34, 3);

// test_35: bad_cap_upper (len=18, exp_err=4)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 67) in
  let w1 = ints_set(w0, 401, 65) in
  let w2 = ints_set(w1, 402, 80) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 78) in
  let w5 = ints_set(w4, 405, 69) in
  let w6 = ints_set(w5, 406, 84) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 82) in
  let w9 = ints_set(w8, 409, 65) in
  let w10 = ints_set(w9, 410, 87) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let r = run_validate(w17, 18) in
  record_result(r, 35, 4);

// test_36: bad_cap_slash (len=18, exp_err=4)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 47) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let r = run_validate(w17, 18) in
  record_result(r, 36, 4);

// test_37: bad_cap_eq (len=16, exp_err=4)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 61) in
  let w8 = ints_set(w7, 408, 49) in
  let w9 = ints_set(w8, 409, 32) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 108) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 99) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 37, 4);

// test_38: bad_user_slash (len=22, exp_err=4)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 47) in
  let w18 = ints_set(w17, 418, 98) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 98) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 38, 4);

// test_39: bad_user_colon (len=23, exp_err=4)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 58) in
  let w18 = ints_set(w17, 418, 114) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 111) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 39, 4);

// test_40: bad_user_eq (len=20, exp_err=4)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 61) in
  let w18 = ints_set(w17, 418, 49) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 40, 4);

// test_41: dup_exact (len=36, exp_err=6)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 112) in
  let w21 = ints_set(w20, 421, 95) in
  let w22 = ints_set(w21, 422, 110) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 95) in
  let w26 = ints_set(w25, 426, 114) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 119) in
  let w29 = ints_set(w28, 429, 32) in
  let w30 = ints_set(w29, 430, 97) in
  let w31 = ints_set(w30, 431, 108) in
  let w32 = ints_set(w31, 432, 105) in
  let w33 = ints_set(w32, 433, 99) in
  let w34 = ints_set(w33, 434, 101) in
  let w35 = ints_set(w34, 435, 10) in
  let r = run_validate(w35, 36) in
  record_result(r, 41, 6);

// test_42: dup_ws_normalized (len=41, exp_err=6)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 10) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 99) in
  let w21 = ints_set(w20, 421, 97) in
  let w22 = ints_set(w21, 422, 112) in
  let w23 = ints_set(w22, 423, 95) in
  let w24 = ints_set(w23, 424, 110) in
  let w25 = ints_set(w24, 425, 101) in
  let w26 = ints_set(w25, 426, 116) in
  let w27 = ints_set(w26, 427, 95) in
  let w28 = ints_set(w27, 428, 114) in
  let w29 = ints_set(w28, 429, 97) in
  let w30 = ints_set(w29, 430, 119) in
  let w31 = ints_set(w30, 431, 9) in
  let w32 = ints_set(w31, 432, 9) in
  let w33 = ints_set(w32, 433, 97) in
  let w34 = ints_set(w33, 434, 108) in
  let w35 = ints_set(w34, 435, 105) in
  let w36 = ints_set(w35, 436, 99) in
  let w37 = ints_set(w36, 437, 101) in
  let w38 = ints_set(w37, 438, 32) in
  let w39 = ints_set(w38, 439, 32) in
  let w40 = ints_set(w39, 440, 10) in
  let r = run_validate(w40, 41) in
  record_result(r, 42, 6);

// test_43: dup_after_comment (len=20, exp_err=6)
fn test_43(s: ints) -> ints =
  let w0 = ints_set(s, 400, 110) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 110) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 42) in
  let w6 = ints_set(w5, 406, 10) in
  let w7 = ints_set(w6, 407, 35) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 109) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 100) in
  let w12 = ints_set(w11, 412, 10) in
  let w13 = ints_set(w12, 413, 110) in
  let w14 = ints_set(w13, 414, 111) in
  let w15 = ints_set(w14, 415, 110) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 42) in
  let w19 = ints_set(w18, 419, 10) in
  let r = run_validate(w19, 20) in
  record_result(r, 43, 6);

// test_44: dup_crlf_vs_lf (len=45, exp_err=6)
fn test_44(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 100) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 105) in
  let w12 = ints_set(w11, 412, 110) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 64) in
  let w15 = ints_set(w14, 415, 110) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 116) in
  let w18 = ints_set(w17, 418, 111) in
  let w19 = ints_set(w18, 419, 112) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 13) in
  let w22 = ints_set(w21, 422, 10) in
  let w23 = ints_set(w22, 423, 99) in
  let w24 = ints_set(w23, 424, 97) in
  let w25 = ints_set(w24, 425, 112) in
  let w26 = ints_set(w25, 426, 95) in
  let w27 = ints_set(w26, 427, 110) in
  let w28 = ints_set(w27, 428, 101) in
  let w29 = ints_set(w28, 429, 116) in
  let w30 = ints_set(w29, 430, 95) in
  let w31 = ints_set(w30, 431, 97) in
  let w32 = ints_set(w31, 432, 100) in
  let w33 = ints_set(w32, 433, 109) in
  let w34 = ints_set(w33, 434, 105) in
  let w35 = ints_set(w34, 435, 110) in
  let w36 = ints_set(w35, 436, 32) in
  let w37 = ints_set(w36, 437, 64) in
  let w38 = ints_set(w37, 438, 110) in
  let w39 = ints_set(w38, 439, 101) in
  let w40 = ints_set(w39, 440, 116) in
  let w41 = ints_set(w40, 441, 111) in
  let w42 = ints_set(w41, 442, 112) in
  let w43 = ints_set(w42, 443, 115) in
  let w44 = ints_set(w43, 444, 10) in
  let r = run_validate(w44, 45) in
  record_result(r, 44, 6);

// test_45: dup_multi_user (len=46, exp_err=6)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 32) in
  let w18 = ints_set(w17, 418, 98) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 98) in
  let w21 = ints_set(w20, 421, 10) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 97) in
  let w24 = ints_set(w23, 424, 112) in
  let w25 = ints_set(w24, 425, 95) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 101) in
  let w28 = ints_set(w27, 428, 116) in
  let w29 = ints_set(w28, 429, 95) in
  let w30 = ints_set(w29, 430, 114) in
  let w31 = ints_set(w30, 431, 97) in
  let w32 = ints_set(w31, 432, 119) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 32) in
  let w35 = ints_set(w34, 435, 32) in
  let w36 = ints_set(w35, 436, 97) in
  let w37 = ints_set(w36, 437, 108) in
  let w38 = ints_set(w37, 438, 105) in
  let w39 = ints_set(w38, 439, 99) in
  let w40 = ints_set(w39, 440, 101) in
  let w41 = ints_set(w40, 441, 9) in
  let w42 = ints_set(w41, 442, 98) in
  let w43 = ints_set(w42, 443, 111) in
  let w44 = ints_set(w43, 444, 98) in
  let w45 = ints_set(w44, 445, 10) in
  let r = run_validate(w45, 46) in
  record_result(r, 45, 6);

// test_46: bare_cr_mid (len=25, exp_err=2)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 13) in
  let w18 = ints_set(w17, 418, 110) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 110) in
  let w21 = ints_set(w20, 421, 101) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 42) in
  let w24 = ints_set(w23, 424, 10) in
  let r = run_validate(w24, 25) in
  record_result(r, 46, 2);

// test_47: ctl_nul (len=19, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 99) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 95) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 114) in
  let w9 = ints_set(w8, 409, 97) in
  let w10 = ints_set(w9, 410, 119) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 108) in
  let w14 = ints_set(w13, 414, 105) in
  let w15 = ints_set(w14, 415, 99) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 0) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1128353859) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1128353859) in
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
