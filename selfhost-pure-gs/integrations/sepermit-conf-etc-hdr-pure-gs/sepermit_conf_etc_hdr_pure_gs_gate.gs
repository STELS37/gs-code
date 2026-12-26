// sepermit-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM sepermit.conf(5) (/etc/security/sepermit.conf).
//
// Syntax: <user|@group|%seuser>[:exclusive|:ignore]
//   - Subject name: [a-zA-Z_][a-zA-Z0-9_.-]*
//   - Allowlisted options after ':': exclusive, ignore
//   - Supports '#' full-line comments, blank lines, LF/CRLF line endings
//   - Rejects duplicate rules (double-hashed canonical signature in staged pending slots)
//   - Rejects bare CR, control bytes (except HT/LF/CR), DEL, empty/comment-only, >4096
//
// MAGIC = 0x53455043 ("SEPC") = 1397051459
// Output ABI (s:ints, nw=8192):
//   s[0] = 1397051459 ("SEPC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1397051459)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_alpha(b: int) -> int = bor(band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0), band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0));
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_name_start(b: int) -> int = bor(is_alpha(b), b == 95 ? 1 : 0);
fn is_name_char(b: int) -> int = bor(is_name_start(b), bor(is_digit(b), bor(b == 45 ? 1 : 0, b == 46 ? 1 : 0)));
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn is_valid_opt(h1: int, h2: int) -> int =
  let o_exclusive = band(h1 == 581979 ? 1 : 0, h2 == 232774 ? 1 : 0) in let o_ignore = band(h1 == 78835 ? 1 : 0, h2 == 146501 ? 1 : 0) in
  bor(o_exclusive, o_ignore);

// ph:
//  0 = line start / leading ws
//  1 = saw '@' or '%', expecting name start char
//  2 = inside subject name
//  3 = saw ':', expecting option start char
//  4 = inside option name
//  5 = trailing ws after valid rule
//  6 = '#' comment until EOL
//  7 = saw CR (expecting LF)

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let prev_ph = ints_get(s, 12, 0) in
  let rc0 = ints_get(s, 13, 0) in
  let h1_0 = ints_get(s, 14, 17) in
  let h2_0 = ints_get(s, 15, 37) in
  let oh1_0 = ints_get(s, 16, 17) in
  let oh2_0 = ints_get(s, 17, 37) in
  let b = ints_get(s, 400 + idx, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_hash = b == 35 ? 1 : 0 in
  let is_at = b == 64 ? 1 : 0 in
  let is_pct = b == 37 ? 1 : 0 in
  let is_colon = b == 58 ? 1 : 0 in
  let ns = is_name_start(b) in
  let nc = is_name_char(b) in
  let ctl = is_ctl(b) in
  let active = err0 == 0 ? 1 : 0 in
  let non_sep = bnot(bor(ws, bor(is_lf, is_cr))) in
  let eol_ph = ph0 == 7 ? prev_ph : ph0 in
  // Option validity when leaving ph=4 on ws, LF, or CR
  let exit_opt_lf = band(is_lf, eol_ph == 4 ? 1 : 0) in
  let exit_opt_ws = band(ph0 == 4 ? 1 : 0, ws) in
  let chk_opt = bor(exit_opt_lf, exit_opt_ws) in
  let opt_ok = is_valid_opt(oh1_0, oh2_0) in
  // Errors
  let err_ctl = ctl == 1 ? 1 : 0 in
  let err_cr = band(ph0 == 7 ? 1 : 0, bnot(is_lf)) == 1 ? 2 : 0 in
  let err_start = band(band(ph0 == 0 ? 1 : 0, non_sep), bnot(bor(is_hash, bor(is_at, bor(is_pct, ns))))) == 1 ? 3 : 0 in
  let err_after_pfx = band(ph0 == 1 ? 1 : 0, bnot(ns)) == 1 ? 3 : 0 in
  let err_in_name = band(band(ph0 == 2 ? 1 : 0, non_sep), bnot(bor(nc, is_colon))) == 1 ? 8 : 0 in
  let err_after_colon = band(ph0 == 3 ? 1 : 0, bnot(nc)) == 1 ? (is_colon == 1 ? 4 : 3) : 0 in
  let err_in_opt_colon = band(ph0 == 4 ? 1 : 0, is_colon) == 1 ? 4 : 0 in
  let err_in_opt_bad = band(band(ph0 == 4 ? 1 : 0, non_sep), bnot(bor(nc, is_colon))) == 1 ? 4 : 0 in
  let err_bad_opt = band(chk_opt, bnot(opt_ok)) == 1 ? 4 : 0 in
  let err_extra = band(ph0 == 5 ? 1 : 0, non_sep) == 1 ? 4 : 0 in
  let err_eol_empty = band(is_lf, bor(eol_ph == 1 ? 1 : 0, eol_ph == 3 ? 1 : 0)) == 1 ? 3 : 0 in
  let ne = err_ctl > 0 ? err_ctl :
    (err_cr > 0 ? err_cr :
    (err_start > 0 ? err_start :
    (err_after_pfx > 0 ? err_after_pfx :
    (err_in_name > 0 ? err_in_name :
    (err_after_colon > 0 ? err_after_colon :
    (err_in_opt_colon > 0 ? err_in_opt_colon :
    (err_in_opt_bad > 0 ? err_in_opt_bad :
    (err_bad_opt > 0 ? err_bad_opt :
    (err_extra > 0 ? err_extra :
    (err_eol_empty > 0 ? err_eol_empty : 0)))))))))) in
  let err_fin = band(active, ne > 0 ? 1 : 0) == 1 ? ne : err0 in
  // Next phase
  let nph_raw =
    ph0 == 7 ? 0 :
    is_cr == 1 ? 7 :
    is_lf == 1 ? 0 :
    ph0 == 6 ? 6 :
    ph0 == 0 ? (ws == 1 ? 0 : (is_hash == 1 ? 6 : (bor(is_at, is_pct) == 1 ? 1 : 2))) :
    ph0 == 1 ? 2 :
    ph0 == 2 ? (ws == 1 ? 5 : (is_colon == 1 ? 3 : 2)) :
    ph0 == 3 ? 4 :
    ph0 == 4 ? (ws == 1 ? 5 : 4) :
    ph0 == 5 ? 5 : 6 in
  let nph = active == 1 ? nph_raw : ph0 in
  let nprev = band(active, is_cr) == 1 ? ph0 : prev_ph in
  // Rule hash update (canonical non-ws rule bytes)
  let rule_byte = band(non_sep, bor(band(ph0 == 0 ? 1 : 0, bnot(is_hash)), bor(ph0 == 1 ? 1 : 0, bor(ph0 == 2 ? 1 : 0, bor(ph0 == 3 ? 1 : 0, ph0 == 4 ? 1 : 0))))) in
  let rule_eol = bor(eol_ph == 2 ? 1 : 0, bor(eol_ph == 4 ? 1 : 0, eol_ph == 5 ? 1 : 0)) in
  let do_flush = band(band(active, err_fin == 0 ? 1 : 0), band(is_lf, rule_eol)) in
  let nh1 = active == 1 ? (is_lf == 1 ? 17 : (rule_byte == 1 ? hstep(h1_0, b) : h1_0)) : h1_0 in
  let nh2 = active == 1 ? (is_lf == 1 ? 37 : (rule_byte == 1 ? hstep2(h2_0, b) : h2_0)) : h2_0 in
  // Option hash update
  let opt_byte = band(non_sep, bor(ph0 == 3 ? 1 : 0, ph0 == 4 ? 1 : 0)) in
  let noh1 = active == 1 ? (is_lf == 1 ? 17 : (opt_byte == 1 ? hstep(oh1_0, b) : oh1_0)) : oh1_0 in
  let noh2 = active == 1 ? (is_lf == 1 ? 37 : (opt_byte == 1 ? hstep2(oh2_0, b) : oh2_0)) : oh2_0 in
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
  let s7 = ints_set(s6, 16, noh1) in
  let s8 = ints_set(s7, 17, noh2) in
  let s9 = ints_set(s8, 200 + slot, wr_r1) in
  ints_set(s9, 300 + slot, wr_r2);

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
  let oh1_0 = ints_get(s, 16, 17) in
  let oh2_0 = ints_get(s, 17, 37) in
  let eof_cr = ph0 == 7 ? 1 : 0 in
  let eof_empty = bor(ph0 == 1 ? 1 : 0, ph0 == 3 ? 1 : 0) in
  let eof_bad_opt = band(ph0 == 4 ? 1 : 0, bnot(is_valid_opt(oh1_0, oh2_0))) in
  let eof_ok_rule = bor(ph0 == 2 ? 1 : 0, bor(ph0 == 4 ? 1 : 0, ph0 == 5 ? 1 : 0)) in
  let eof_flush = band(err0 == 0 ? 1 : 0, band(eof_ok_rule, bnot(eof_bad_opt))) in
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
    (eof_empty == 1 ? 3 :
    (eof_bad_opt == 1 ? 4 :
    (nrc == 0 ? 5 :
    (dup == 1 ? 6 : 0)))))) in
  ints_set(s4, 10, err_eof);

fn reset_state(s: ints) -> ints =
  let s1 = ints_set(s, 10, 0) in
  let s2 = ints_set(s1, 11, 0) in
  let s3 = ints_set(s2, 12, 0) in
  let s4 = ints_set(s3, 13, 0) in
  let s5 = ints_set(s4, 14, 17) in
  let s6 = ints_set(s5, 15, 37) in
  let s7 = ints_set(s6, 16, 17) in
  let s8 = ints_set(s7, 17, 37) in
  ints_set(s8, 22, 0);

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

// test_0: user_simple (len=6, exp_err=0)
fn test_0(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 10) in
  let r = run_validate(w5, 6) in
  record_result(r, 0, 0);

// test_1: user_underscore (len=10, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 95) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 118) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 95) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 99) in
  let w7 = ints_set(w6, 407, 99) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 1, 0);

// test_2: user_digits_dash_dot (len=11, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 98) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 98) in
  let w3 = ints_set(w2, 403, 45) in
  let w4 = ints_set(w3, 404, 48) in
  let w5 = ints_set(w4, 405, 49) in
  let w6 = ints_set(w5, 406, 46) in
  let w7 = ints_set(w6, 407, 111) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 115) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 2, 0);

// test_3: user_uppercase (len=11, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 65) in
  let w1 = ints_set(w0, 401, 100) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 105) in
  let w4 = ints_set(w3, 404, 110) in
  let w5 = ints_set(w4, 405, 95) in
  let w6 = ints_set(w5, 406, 85) in
  let w7 = ints_set(w6, 407, 115) in
  let w8 = ints_set(w7, 408, 101) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 3, 0);

// test_4: group_simple (len=7, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 119) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 108) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 4, 0);

// test_5: group_dash (len=12, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 101) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 45) in
  let w5 = ints_set(w4, 405, 97) in
  let w6 = ints_set(w5, 406, 100) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 110) in
  let w10 = ints_set(w9, 410, 115) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 5, 0);

// test_6: seuser_simple (len=9, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 102) in
  let w6 = ints_set(w5, 406, 95) in
  let w7 = ints_set(w6, 407, 117) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 6, 0);

// test_7: seuser_sysadm (len=10, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 121) in
  let w3 = ints_set(w2, 403, 115) in
  let w4 = ints_set(w3, 404, 97) in
  let w5 = ints_set(w4, 405, 100) in
  let w6 = ints_set(w5, 406, 109) in
  let w7 = ints_set(w6, 407, 95) in
  let w8 = ints_set(w7, 408, 117) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 7, 0);

// test_8: user_exclusive (len=16, exp_err=0)
fn test_8(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 120) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 108) in
  let w10 = ints_set(w9, 410, 117) in
  let w11 = ints_set(w10, 411, 115) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 118) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 8, 0);

// test_9: user_ignore (len=13, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 105) in
  let w7 = ints_set(w6, 407, 103) in
  let w8 = ints_set(w7, 408, 110) in
  let w9 = ints_set(w8, 409, 111) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 9, 0);

// test_10: group_exclusive (len=17, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 119) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 108) in
  let w6 = ints_set(w5, 406, 58) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 120) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 117) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 118) in
  let w15 = ints_set(w14, 415, 101) in
  let w16 = ints_set(w15, 416, 10) in
  let r = run_validate(w16, 17) in
  record_result(r, 10, 0);

// test_11: group_ignore (len=12, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 111) in
  let w2 = ints_set(w1, 402, 112) in
  let w3 = ints_set(w2, 403, 115) in
  let w4 = ints_set(w3, 404, 58) in
  let w5 = ints_set(w4, 405, 105) in
  let w6 = ints_set(w5, 406, 103) in
  let w7 = ints_set(w6, 407, 110) in
  let w8 = ints_set(w7, 408, 111) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 11, 0);

// test_12: seuser_exclusive (len=19, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 102) in
  let w6 = ints_set(w5, 406, 95) in
  let w7 = ints_set(w6, 407, 117) in
  let w8 = ints_set(w7, 408, 58) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 120) in
  let w11 = ints_set(w10, 411, 99) in
  let w12 = ints_set(w11, 412, 108) in
  let w13 = ints_set(w12, 413, 117) in
  let w14 = ints_set(w13, 414, 115) in
  let w15 = ints_set(w14, 415, 105) in
  let w16 = ints_set(w15, 416, 118) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 10) in
  let r = run_validate(w18, 19) in
  record_result(r, 12, 0);

// test_13: seuser_ignore (len=15, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 117) in
  let w2 = ints_set(w1, 402, 115) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 95) in
  let w6 = ints_set(w5, 406, 117) in
  let w7 = ints_set(w6, 407, 58) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 103) in
  let w10 = ints_set(w9, 410, 110) in
  let w11 = ints_set(w10, 411, 111) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 10) in
  let r = run_validate(w14, 15) in
  record_result(r, 13, 0);

// test_14: no_trailing_lf (len=5, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let r = run_validate(w4, 5) in
  record_result(r, 14, 0);

// test_15: no_trailing_lf_opt (len=16, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 119) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 108) in
  let w6 = ints_set(w5, 406, 58) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 120) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 117) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 118) in
  let w15 = ints_set(w14, 415, 101) in
  let r = run_validate(w15, 16) in
  record_result(r, 15, 0);

// test_16: crlf_user (len=7, exp_err=0)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 16, 0);

// test_17: crlf_opt (len=17, exp_err=0)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 102) in
  let w6 = ints_set(w5, 406, 95) in
  let w7 = ints_set(w6, 407, 117) in
  let w8 = ints_set(w7, 408, 58) in
  let w9 = ints_set(w8, 409, 105) in
  let w10 = ints_set(w9, 410, 103) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 111) in
  let w13 = ints_set(w12, 413, 114) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 13) in
  let w16 = ints_set(w15, 416, 10) in
  let r = run_validate(w16, 17) in
  record_result(r, 17, 0);

// test_18: comment_and_rules (len=54, exp_err=0)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 80) in
  let w3 = ints_set(w2, 403, 65) in
  let w4 = ints_set(w3, 404, 77) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 114) in
  let w11 = ints_set(w10, 411, 109) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 10) in
  let w15 = ints_set(w14, 415, 97) in
  let w16 = ints_set(w15, 416, 108) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 99) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 10) in
  let w21 = ints_set(w20, 421, 64) in
  let w22 = ints_set(w21, 422, 119) in
  let w23 = ints_set(w22, 423, 104) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 101) in
  let w26 = ints_set(w25, 426, 108) in
  let w27 = ints_set(w26, 427, 58) in
  let w28 = ints_set(w27, 428, 101) in
  let w29 = ints_set(w28, 429, 120) in
  let w30 = ints_set(w29, 430, 99) in
  let w31 = ints_set(w30, 431, 108) in
  let w32 = ints_set(w31, 432, 117) in
  let w33 = ints_set(w32, 433, 115) in
  let w34 = ints_set(w33, 434, 105) in
  let w35 = ints_set(w34, 435, 118) in
  let w36 = ints_set(w35, 436, 101) in
  let w37 = ints_set(w36, 437, 10) in
  let w38 = ints_set(w37, 438, 37) in
  let w39 = ints_set(w38, 439, 115) in
  let w40 = ints_set(w39, 440, 116) in
  let w41 = ints_set(w40, 441, 97) in
  let w42 = ints_set(w41, 442, 102) in
  let w43 = ints_set(w42, 443, 102) in
  let w44 = ints_set(w43, 444, 95) in
  let w45 = ints_set(w44, 445, 117) in
  let w46 = ints_set(w45, 446, 58) in
  let w47 = ints_set(w46, 447, 105) in
  let w48 = ints_set(w47, 448, 103) in
  let w49 = ints_set(w48, 449, 110) in
  let w50 = ints_set(w49, 450, 111) in
  let w51 = ints_set(w50, 451, 114) in
  let w52 = ints_set(w51, 452, 101) in
  let w53 = ints_set(w52, 453, 10) in
  let r = run_validate(w53, 54) in
  record_result(r, 18, 0);

// test_19: blank_lines_and_ws (len=27, exp_err=0)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 10) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 108) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 99) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 9) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 9) in
  let w18 = ints_set(w17, 418, 64) in
  let w19 = ints_set(w18, 419, 119) in
  let w20 = ints_set(w19, 420, 104) in
  let w21 = ints_set(w20, 421, 101) in
  let w22 = ints_set(w21, 422, 101) in
  let w23 = ints_set(w22, 423, 108) in
  let w24 = ints_set(w23, 424, 9) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 19, 0);

// test_20: same_name_user_vs_group (len=13, exp_err=0)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 119) in
  let w1 = ints_set(w0, 401, 104) in
  let w2 = ints_set(w1, 402, 101) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 64) in
  let w7 = ints_set(w6, 407, 119) in
  let w8 = ints_set(w7, 408, 104) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 108) in
  let w12 = ints_set(w11, 412, 10) in
  let r = run_validate(w12, 13) in
  record_result(r, 20, 0);

// test_21: same_name_group_vs_seuser (len=18, exp_err=0)
fn test_21(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 102) in
  let w6 = ints_set(w5, 406, 95) in
  let w7 = ints_set(w6, 407, 117) in
  let w8 = ints_set(w7, 408, 10) in
  let w9 = ints_set(w8, 409, 37) in
  let w10 = ints_set(w9, 410, 115) in
  let w11 = ints_set(w10, 411, 116) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 102) in
  let w14 = ints_set(w13, 414, 102) in
  let w15 = ints_set(w14, 415, 95) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 10) in
  let r = run_validate(w17, 18) in
  record_result(r, 21, 0);

// test_22: same_subj_diff_opt (len=29, exp_err=0)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 120) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 108) in
  let w10 = ints_set(w9, 410, 117) in
  let w11 = ints_set(w10, 411, 115) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 118) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 10) in
  let w16 = ints_set(w15, 416, 97) in
  let w17 = ints_set(w16, 417, 108) in
  let w18 = ints_set(w17, 418, 105) in
  let w19 = ints_set(w18, 419, 99) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 58) in
  let w22 = ints_set(w21, 422, 105) in
  let w23 = ints_set(w22, 423, 103) in
  let w24 = ints_set(w23, 424, 110) in
  let w25 = ints_set(w24, 425, 111) in
  let w26 = ints_set(w25, 426, 114) in
  let w27 = ints_set(w26, 427, 101) in
  let w28 = ints_set(w27, 428, 10) in
  let r = run_validate(w28, 29) in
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

// test_26: bare_at (len=2, exp_err=3)
fn test_26(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 10) in
  let r = run_validate(w1, 2) in
  record_result(r, 26, 3);

// test_27: bare_percent (len=2, exp_err=3)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 10) in
  let r = run_validate(w1, 2) in
  record_result(r, 27, 3);

// test_28: bare_colon (len=11, exp_err=3)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 58) in
  let w1 = ints_set(w0, 401, 101) in
  let w2 = ints_set(w1, 402, 120) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 117) in
  let w6 = ints_set(w5, 406, 115) in
  let w7 = ints_set(w6, 407, 105) in
  let w8 = ints_set(w7, 408, 118) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 10) in
  let r = run_validate(w10, 11) in
  record_result(r, 28, 3);

// test_29: empty_opt_lf (len=7, exp_err=3)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 29, 3);

// test_30: empty_opt_eof (len=6, exp_err=3)
fn test_30(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let r = run_validate(w5, 6) in
  record_result(r, 30, 3);

// test_31: empty_opt_crlf (len=9, exp_err=3)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 119) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 108) in
  let w6 = ints_set(w5, 406, 58) in
  let w7 = ints_set(w6, 407, 13) in
  let w8 = ints_set(w7, 408, 10) in
  let r = run_validate(w8, 9) in
  record_result(r, 31, 3);

// test_32: starts_with_digit (len=7, exp_err=3)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 57) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 105) in
  let w4 = ints_set(w3, 404, 99) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 32, 3);

// test_33: starts_with_dash (len=7, exp_err=3)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 45) in
  let w1 = ints_set(w0, 401, 97) in
  let w2 = ints_set(w1, 402, 108) in
  let w3 = ints_set(w2, 403, 105) in
  let w4 = ints_set(w3, 404, 99) in
  let w5 = ints_set(w4, 405, 101) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 33, 3);

// test_34: at_digit (len=8, exp_err=3)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 57) in
  let w2 = ints_set(w1, 402, 103) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 111) in
  let w5 = ints_set(w4, 405, 117) in
  let w6 = ints_set(w5, 406, 112) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 34, 3);

// test_35: extra_token (len=12, exp_err=4)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 120) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 114) in
  let w10 = ints_set(w9, 410, 97) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 35, 4);

// test_36: extra_token_after_opt (len=22, exp_err=4)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 120) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 108) in
  let w10 = ints_set(w9, 410, 117) in
  let w11 = ints_set(w10, 411, 115) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 118) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 101) in
  let w17 = ints_set(w16, 417, 120) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 97) in
  let w21 = ints_set(w20, 421, 10) in
  let r = run_validate(w21, 22) in
  record_result(r, 36, 4);

// test_37: bad_opt_name (len=12, exp_err=4)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 98) in
  let w7 = ints_set(w6, 407, 111) in
  let w8 = ints_set(w7, 408, 103) in
  let w9 = ints_set(w8, 409, 117) in
  let w10 = ints_set(w9, 410, 115) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 37, 4);

// test_38: bad_opt_upper (len=16, exp_err=4)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 69) in
  let w7 = ints_set(w6, 407, 88) in
  let w8 = ints_set(w7, 408, 67) in
  let w9 = ints_set(w8, 409, 76) in
  let w10 = ints_set(w9, 410, 85) in
  let w11 = ints_set(w10, 411, 83) in
  let w12 = ints_set(w11, 412, 73) in
  let w13 = ints_set(w12, 413, 86) in
  let w14 = ints_set(w13, 414, 69) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 38, 4);

// test_39: extra_colon (len=23, exp_err=4)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 58) in
  let w6 = ints_set(w5, 406, 101) in
  let w7 = ints_set(w6, 407, 120) in
  let w8 = ints_set(w7, 408, 99) in
  let w9 = ints_set(w8, 409, 108) in
  let w10 = ints_set(w9, 410, 117) in
  let w11 = ints_set(w10, 411, 115) in
  let w12 = ints_set(w11, 412, 105) in
  let w13 = ints_set(w12, 413, 118) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 58) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 103) in
  let w18 = ints_set(w17, 418, 110) in
  let w19 = ints_set(w18, 419, 111) in
  let w20 = ints_set(w19, 420, 114) in
  let w21 = ints_set(w20, 421, 101) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 39, 4);

// test_40: bad_char_slash (len=10, exp_err=8)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 98) in
  let w7 = ints_set(w6, 407, 111) in
  let w8 = ints_set(w7, 408, 98) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 40, 8);

// test_41: bad_char_eq (len=8, exp_err=8)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 61) in
  let w6 = ints_set(w5, 406, 49) in
  let w7 = ints_set(w6, 407, 10) in
  let r = run_validate(w7, 8) in
  record_result(r, 41, 8);

// test_42: dup_user (len=12, exp_err=6)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 97) in
  let w7 = ints_set(w6, 407, 108) in
  let w8 = ints_set(w7, 408, 105) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 101) in
  let w11 = ints_set(w10, 411, 10) in
  let r = run_validate(w11, 12) in
  record_result(r, 42, 6);

// test_43: dup_ws_normalized (len=17, exp_err=6)
fn test_43(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 97) in
  let w9 = ints_set(w8, 409, 108) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 99) in
  let w12 = ints_set(w11, 412, 101) in
  let w13 = ints_set(w12, 413, 32) in
  let w14 = ints_set(w13, 414, 32) in
  let w15 = ints_set(w14, 415, 9) in
  let w16 = ints_set(w15, 416, 10) in
  let r = run_validate(w16, 17) in
  record_result(r, 43, 6);

// test_44: dup_with_opt (len=40, exp_err=6)
fn test_44(s: ints) -> ints =
  let w0 = ints_set(s, 400, 64) in
  let w1 = ints_set(w0, 401, 119) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 101) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 108) in
  let w6 = ints_set(w5, 406, 58) in
  let w7 = ints_set(w6, 407, 101) in
  let w8 = ints_set(w7, 408, 120) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 108) in
  let w11 = ints_set(w10, 411, 117) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 118) in
  let w15 = ints_set(w14, 415, 101) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 35) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 109) in
  let w20 = ints_set(w19, 420, 105) in
  let w21 = ints_set(w20, 421, 100) in
  let w22 = ints_set(w21, 422, 10) in
  let w23 = ints_set(w22, 423, 64) in
  let w24 = ints_set(w23, 424, 119) in
  let w25 = ints_set(w24, 425, 104) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 101) in
  let w28 = ints_set(w27, 428, 108) in
  let w29 = ints_set(w28, 429, 58) in
  let w30 = ints_set(w29, 430, 101) in
  let w31 = ints_set(w30, 431, 120) in
  let w32 = ints_set(w31, 432, 99) in
  let w33 = ints_set(w32, 433, 108) in
  let w34 = ints_set(w33, 434, 117) in
  let w35 = ints_set(w34, 435, 115) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 118) in
  let w38 = ints_set(w37, 438, 101) in
  let w39 = ints_set(w38, 439, 10) in
  let r = run_validate(w39, 40) in
  record_result(r, 44, 6);

// test_45: dup_crlf_vs_lf (len=33, exp_err=6)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 37) in
  let w1 = ints_set(w0, 401, 115) in
  let w2 = ints_set(w1, 402, 116) in
  let w3 = ints_set(w2, 403, 97) in
  let w4 = ints_set(w3, 404, 102) in
  let w5 = ints_set(w4, 405, 102) in
  let w6 = ints_set(w5, 406, 95) in
  let w7 = ints_set(w6, 407, 117) in
  let w8 = ints_set(w7, 408, 58) in
  let w9 = ints_set(w8, 409, 105) in
  let w10 = ints_set(w9, 410, 103) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 111) in
  let w13 = ints_set(w12, 413, 114) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 13) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 37) in
  let w18 = ints_set(w17, 418, 115) in
  let w19 = ints_set(w18, 419, 116) in
  let w20 = ints_set(w19, 420, 97) in
  let w21 = ints_set(w20, 421, 102) in
  let w22 = ints_set(w21, 422, 102) in
  let w23 = ints_set(w22, 423, 95) in
  let w24 = ints_set(w23, 424, 117) in
  let w25 = ints_set(w24, 425, 58) in
  let w26 = ints_set(w25, 426, 105) in
  let w27 = ints_set(w26, 427, 103) in
  let w28 = ints_set(w27, 428, 110) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 114) in
  let w31 = ints_set(w30, 431, 101) in
  let w32 = ints_set(w31, 432, 10) in
  let r = run_validate(w32, 33) in
  record_result(r, 45, 6);

// test_46: bare_cr_mid (len=10, exp_err=2)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 98) in
  let w7 = ints_set(w6, 407, 111) in
  let w8 = ints_set(w7, 408, 98) in
  let w9 = ints_set(w8, 409, 10) in
  let r = run_validate(w9, 10) in
  record_result(r, 46, 2);

// test_47: ctl_nul (len=7, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 97) in
  let w1 = ints_set(w0, 401, 108) in
  let w2 = ints_set(w1, 402, 105) in
  let w3 = ints_set(w2, 403, 99) in
  let w4 = ints_set(w3, 404, 101) in
  let w5 = ints_set(w4, 405, 0) in
  let w6 = ints_set(w5, 406, 10) in
  let r = run_validate(w6, 7) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1397051459) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1397051459) in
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
