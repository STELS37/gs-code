// namespace-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM namespace.conf(5) (/etc/security/namespace.conf).
//
// Syntax: <polydir> <instance_prefix> <method> <list_of_users>
//   - Exactly 4 non-empty whitespace-separated columns per rule line
//   - Allowlisted base methods: user, context, level, both, tmpfs (optional ':opts' suffix)
//   - Supports '#' full-line comments, blank lines, LF/CRLF line endings
//   - Rejects duplicate rules (double-hashed canonical 4-col signature in staged pending slots)
//   - Rejects bare CR, control bytes (except HT/LF/CR), DEL, empty/comment-only, oversized (>4096)
//
// MAGIC = 0x4E534346 ("NSCF") = 1314079558
// Output ABI (s:ints, nw=8192):
//   s[0] = 1314079558 ("NSCF")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1314079558)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn is_incomplete_ph(ph: int) -> int =
  bor(ph == 1 ? 1 : 0, bor(ph == 2 ? 1 : 0, bor(ph == 3 ? 1 : 0, bor(ph == 4 ? 1 : 0, bor(ph == 5 ? 1 : 0, bor(ph == 6 ? 1 : 0, ph == 7 ? 1 : 0))))));

fn is_valid_method(h1: int, h2: int) -> int =
  let m_user = band(h1 == 299107 ? 1 : 0, h2 == 142271 ? 1 : 0) in let m_context = band(h1 == 607456 ? 1 : 0, h2 == 719279 ? 1 : 0) in let m_level = band(h1 == 559596 ? 1 : 0, h2 == 42959 ? 1 : 0) in let m_both = band(h1 == 729692 ? 1 : 0, h2 == 363272 ? 1 : 0) in let m_tmpfs = band(h1 == 180340 ? 1 : 0, h2 == 845918 ? 1 : 0) in
  bor(m_user, bor(m_context, bor(m_level, bor(m_both, m_tmpfs))));

fn next_err(ph: int, prev_ph: int, b: int, mh1: int, mh2: int) -> int =
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_colon = b == 58 ? 1 : 0 in
  let m_ok = is_valid_method(mh1, mh2) in
  let prev_inc = is_incomplete_ph(prev_ph) in
  ctl == 1 ? 1 :
  ph == 11 ? (is_lf == 1 ? (prev_inc == 1 ? 3 : 0) : 2) :
  is_cr == 1 ? 0 :
  ph == 10 ? 0 :
  is_lf == 1 ? (
    ph == 0 ? 0 :
    ph == 8 ? 0 :
    ph == 9 ? 0 : 3
  ) :
  ph == 5 ? (
    bor(ws, is_colon) == 1 ? (m_ok == 1 ? 0 : 8) : 0
  ) :
  ph == 9 ? (ws == 1 ? 0 : 4) : 0;

fn next_ph(ph: int, b: int) -> int =
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_hash = b == 35 ? 1 : 0 in
  let is_colon = b == 58 ? 1 : 0 in
  ph == 11 ? 0 :
  is_cr == 1 ? 11 :
  is_lf == 1 ? 0 :
  ph == 10 ? 10 :
  ph == 0 ? (ws == 1 ? 0 : (is_hash == 1 ? 10 : 1)) :
  ph == 1 ? (ws == 1 ? 2 : 1) :
  ph == 2 ? (ws == 1 ? 2 : 3) :
  ph == 3 ? (ws == 1 ? 4 : 3) :
  ph == 4 ? (ws == 1 ? 4 : 5) :
  ph == 5 ? (ws == 1 ? 7 : (is_colon == 1 ? 6 : 5)) :
  ph == 6 ? (ws == 1 ? 7 : 6) :
  ph == 7 ? (ws == 1 ? 7 : 8) :
  ph == 8 ? (ws == 1 ? 9 : 8) :
  ph == 9 ? 9 : 10;

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let prev_ph = ints_get(s, 12, 0) in
  let rc0 = ints_get(s, 13, 0) in
  let h1_0 = ints_get(s, 14, 17) in
  let h2_0 = ints_get(s, 15, 37) in
  let mh1_0 = ints_get(s, 16, 17) in
  let mh2_0 = ints_get(s, 17, 37) in
  let b = ints_get(s, 400 + idx, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_colon = b == 58 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let active = err0 == 0 ? 1 : 0 in
  let ne = active == 1 ? next_err(ph0, prev_ph, b, mh1_0, mh2_0) : err0 in
  let nph = active == 1 ? next_ph(ph0, b) : ph0 in
  let err_fin = band(active, ne > 0 ? 1 : 0) == 1 ? ne : err0 in
  let flush_lf = band(is_lf, bor(ph0 == 8 ? 1 : 0, ph0 == 9 ? 1 : 0)) in
  let flush_crlf = band(band(is_lf, ph0 == 11 ? 1 : 0), bor(prev_ph == 8 ? 1 : 0, prev_ph == 9 ? 1 : 0)) in
  let do_flush = band(band(active, err_fin == 0 ? 1 : 0), bor(flush_lf, flush_crlf)) in
  let nprev = band(active, is_cr) == 1 ? ph0 : prev_ph in
  // Canonical rule hash: ignore leading/trailing ws; emit exactly one sentinel 31 before col 1, 2, 3
  let non_sep = bnot(bor(ws, bor(is_lf, is_cr))) in
  let start_col0 = band(band(ph0 == 0 ? 1 : 0, non_sep), bnot(is_hash)) in
  let start_next_col = band(bor(ph0 == 2 ? 1 : 0, bor(ph0 == 4 ? 1 : 0, ph0 == 7 ? 1 : 0)), non_sep) in
  let cont_col = band(bor(ph0 == 1 ? 1 : 0, bor(ph0 == 3 ? 1 : 0, bor(ph0 == 5 ? 1 : 0, bor(ph0 == 6 ? 1 : 0, ph0 == 8 ? 1 : 0)))), non_sep) in
  let feed_byte = bor(start_col0, cont_col) in
  let nh1_a = do_flush == 1 ? 17 : (start_next_col == 1 ? hstep(hstep(h1_0, 31), b) : (feed_byte == 1 ? hstep(h1_0, b) : h1_0)) in
  let nh2_a = do_flush == 1 ? 37 : (start_next_col == 1 ? hstep2(hstep2(h2_0, 31), b) : (feed_byte == 1 ? hstep2(h2_0, b) : h2_0)) in
  let nh1 = active == 1 ? (band(is_lf, bnot(do_flush)) == 1 ? 17 : nh1_a) : h1_0 in
  let nh2 = active == 1 ? (band(is_lf, bnot(do_flush)) == 1 ? 37 : nh2_a) : h2_0 in
  let start_meth = band(ph0 == 4 ? 1 : 0, non_sep) in
  let cont_meth = band(band(ph0 == 5 ? 1 : 0, non_sep), bnot(is_colon)) in
  let feed_meth = bor(start_meth, cont_meth) in
  let nmh1 = active == 1 ? (is_lf == 1 ? 17 : (feed_meth == 1 ? hstep(mh1_0, b) : mh1_0)) : mh1_0 in
  let nmh2 = active == 1 ? (is_lf == 1 ? 37 : (feed_meth == 1 ? hstep2(mh2_0, b) : mh2_0)) : mh2_0 in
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
  let s7 = ints_set(s6, 16, nmh1) in
  let s8 = ints_set(s7, 17, nmh2) in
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
  let eof_cr = ph0 == 11 ? 1 : 0 in
  let eof_incomplete = is_incomplete_ph(ph0) in
  let eof_flush = band(err0 == 0 ? 1 : 0, bor(ph0 == 8 ? 1 : 0, ph0 == 9 ? 1 : 0)) in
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
    (eof_incomplete == 1 ? 3 :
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

// test_0: basic_user (len=30, exp_err=0)
fn test_0(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 44) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 10) in
  let r = run_validate(w29, 30) in
  record_result(r, 0, 0);

// test_1: basic_context (len=45, exp_err=0)
fn test_1(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 118) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 109) in
  let w7 = ints_set(w6, 407, 112) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 47) in
  let w10 = ints_set(w9, 410, 118) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 47) in
  let w14 = ints_set(w13, 414, 116) in
  let w15 = ints_set(w14, 415, 109) in
  let w16 = ints_set(w15, 416, 112) in
  let w17 = ints_set(w16, 417, 47) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 109) in
  let w20 = ints_set(w19, 420, 112) in
  let w21 = ints_set(w20, 421, 45) in
  let w22 = ints_set(w21, 422, 105) in
  let w23 = ints_set(w22, 423, 110) in
  let w24 = ints_set(w23, 424, 115) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 99) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 110) in
  let w31 = ints_set(w30, 431, 116) in
  let w32 = ints_set(w31, 432, 101) in
  let w33 = ints_set(w32, 433, 120) in
  let w34 = ints_set(w33, 434, 116) in
  let w35 = ints_set(w34, 435, 32) in
  let w36 = ints_set(w35, 436, 114) in
  let w37 = ints_set(w36, 437, 111) in
  let w38 = ints_set(w37, 438, 111) in
  let w39 = ints_set(w38, 439, 116) in
  let w40 = ints_set(w39, 440, 44) in
  let w41 = ints_set(w40, 441, 97) in
  let w42 = ints_set(w41, 442, 100) in
  let w43 = ints_set(w42, 443, 109) in
  let w44 = ints_set(w43, 444, 10) in
  let r = run_validate(w44, 45) in
  record_result(r, 1, 0);

// test_2: basic_level (len=27, exp_err=0)
fn test_2(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 108) in
  let w17 = ints_set(w16, 417, 101) in
  let w18 = ints_set(w17, 418, 118) in
  let w19 = ints_set(w18, 419, 101) in
  let w20 = ints_set(w19, 420, 108) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 114) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 111) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 2, 0);

// test_3: basic_both (len=30, exp_err=0)
fn test_3(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 98) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 104) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 44) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 10) in
  let r = run_validate(w29, 30) in
  record_result(r, 3, 0);

// test_4: basic_tmpfs (len=31, exp_err=0)
fn test_4(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 116) in
  let w17 = ints_set(w16, 417, 109) in
  let w18 = ints_set(w17, 418, 112) in
  let w19 = ints_set(w18, 419, 102) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 114) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 111) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 44) in
  let w27 = ints_set(w26, 427, 97) in
  let w28 = ints_set(w27, 428, 100) in
  let w29 = ints_set(w28, 429, 109) in
  let w30 = ints_set(w29, 430, 10) in
  let r = run_validate(w30, 31) in
  record_result(r, 4, 0);

// test_5: method_with_opts (len=47, exp_err=0)
fn test_5(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 58) in
  let w21 = ints_set(w20, 421, 99) in
  let w22 = ints_set(w21, 422, 114) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 97) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 61) in
  let w28 = ints_set(w27, 428, 48) in
  let w29 = ints_set(w28, 429, 55) in
  let w30 = ints_set(w29, 430, 48) in
  let w31 = ints_set(w30, 431, 48) in
  let w32 = ints_set(w31, 432, 44) in
  let w33 = ints_set(w32, 433, 114) in
  let w34 = ints_set(w33, 434, 111) in
  let w35 = ints_set(w34, 435, 111) in
  let w36 = ints_set(w35, 436, 116) in
  let w37 = ints_set(w36, 437, 32) in
  let w38 = ints_set(w37, 438, 114) in
  let w39 = ints_set(w38, 439, 111) in
  let w40 = ints_set(w39, 440, 111) in
  let w41 = ints_set(w40, 441, 116) in
  let w42 = ints_set(w41, 442, 44) in
  let w43 = ints_set(w42, 443, 97) in
  let w44 = ints_set(w43, 444, 100) in
  let w45 = ints_set(w44, 445, 109) in
  let w46 = ints_set(w45, 446, 10) in
  let r = run_validate(w46, 47) in
  record_result(r, 5, 0);

// test_6: context_with_opts (len=53, exp_err=0)
fn test_6(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 118) in
  let w2 = ints_set(w1, 402, 97) in
  let w3 = ints_set(w2, 403, 114) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 116) in
  let w6 = ints_set(w5, 406, 109) in
  let w7 = ints_set(w6, 407, 112) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 47) in
  let w10 = ints_set(w9, 410, 118) in
  let w11 = ints_set(w10, 411, 97) in
  let w12 = ints_set(w11, 412, 114) in
  let w13 = ints_set(w12, 413, 47) in
  let w14 = ints_set(w13, 414, 116) in
  let w15 = ints_set(w14, 415, 109) in
  let w16 = ints_set(w15, 416, 112) in
  let w17 = ints_set(w16, 417, 45) in
  let w18 = ints_set(w17, 418, 105) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 47) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 99) in
  let w25 = ints_set(w24, 425, 111) in
  let w26 = ints_set(w25, 426, 110) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 101) in
  let w29 = ints_set(w28, 429, 120) in
  let w30 = ints_set(w29, 430, 116) in
  let w31 = ints_set(w30, 431, 58) in
  let w32 = ints_set(w31, 432, 105) in
  let w33 = ints_set(w32, 433, 115) in
  let w34 = ints_set(w33, 434, 99) in
  let w35 = ints_set(w34, 435, 114) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 112) in
  let w38 = ints_set(w37, 438, 116) in
  let w39 = ints_set(w38, 439, 61) in
  let w40 = ints_set(w39, 440, 110) in
  let w41 = ints_set(w40, 441, 115) in
  let w42 = ints_set(w41, 442, 46) in
  let w43 = ints_set(w42, 443, 105) in
  let w44 = ints_set(w43, 444, 110) in
  let w45 = ints_set(w44, 445, 105) in
  let w46 = ints_set(w45, 446, 116) in
  let w47 = ints_set(w46, 447, 32) in
  let w48 = ints_set(w47, 448, 114) in
  let w49 = ints_set(w48, 449, 111) in
  let w50 = ints_set(w49, 450, 111) in
  let w51 = ints_set(w50, 451, 116) in
  let w52 = ints_set(w51, 452, 10) in
  let r = run_validate(w52, 53) in
  record_result(r, 6, 0);

// test_7: tmpfs_with_opts (len=54, exp_err=0)
fn test_7(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 100) in
  let w2 = ints_set(w1, 402, 101) in
  let w3 = ints_set(w2, 403, 118) in
  let w4 = ints_set(w3, 404, 47) in
  let w5 = ints_set(w4, 405, 115) in
  let w6 = ints_set(w5, 406, 104) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 47) in
  let w10 = ints_set(w9, 410, 100) in
  let w11 = ints_set(w10, 411, 101) in
  let w12 = ints_set(w11, 412, 118) in
  let w13 = ints_set(w12, 413, 47) in
  let w14 = ints_set(w13, 414, 115) in
  let w15 = ints_set(w14, 415, 104) in
  let w16 = ints_set(w15, 416, 109) in
  let w17 = ints_set(w16, 417, 45) in
  let w18 = ints_set(w17, 418, 105) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 47) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 109) in
  let w26 = ints_set(w25, 426, 112) in
  let w27 = ints_set(w26, 427, 102) in
  let w28 = ints_set(w27, 428, 115) in
  let w29 = ints_set(w28, 429, 58) in
  let w30 = ints_set(w29, 430, 109) in
  let w31 = ints_set(w30, 431, 110) in
  let w32 = ints_set(w31, 432, 116) in
  let w33 = ints_set(w32, 433, 95) in
  let w34 = ints_set(w33, 434, 111) in
  let w35 = ints_set(w34, 435, 112) in
  let w36 = ints_set(w35, 436, 116) in
  let w37 = ints_set(w36, 437, 115) in
  let w38 = ints_set(w37, 438, 61) in
  let w39 = ints_set(w38, 439, 109) in
  let w40 = ints_set(w39, 440, 111) in
  let w41 = ints_set(w40, 441, 100) in
  let w42 = ints_set(w41, 442, 101) in
  let w43 = ints_set(w42, 443, 61) in
  let w44 = ints_set(w43, 444, 49) in
  let w45 = ints_set(w44, 445, 55) in
  let w46 = ints_set(w45, 446, 55) in
  let w47 = ints_set(w46, 447, 55) in
  let w48 = ints_set(w47, 448, 32) in
  let w49 = ints_set(w48, 449, 114) in
  let w50 = ints_set(w49, 450, 111) in
  let w51 = ints_set(w50, 451, 111) in
  let w52 = ints_set(w51, 452, 116) in
  let w53 = ints_set(w52, 453, 10) in
  let r = run_validate(w53, 54) in
  record_result(r, 7, 0);

// test_8: no_trailing_lf (len=25, exp_err=0)
fn test_8(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let r = run_validate(w24, 25) in
  record_result(r, 8, 0);

// test_9: crlf_line (len=31, exp_err=0)
fn test_9(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 44) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 13) in
  let w30 = ints_set(w29, 430, 10) in
  let r = run_validate(w30, 31) in
  record_result(r, 9, 0);

// test_10: comment_and_rule (len=42, exp_err=0)
fn test_10(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 80) in
  let w3 = ints_set(w2, 403, 65) in
  let w4 = ints_set(w3, 404, 77) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 110) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 109) in
  let w9 = ints_set(w8, 409, 101) in
  let w10 = ints_set(w9, 410, 115) in
  let w11 = ints_set(w10, 411, 112) in
  let w12 = ints_set(w11, 412, 97) in
  let w13 = ints_set(w12, 413, 99) in
  let w14 = ints_set(w13, 414, 101) in
  let w15 = ints_set(w14, 415, 10) in
  let w16 = ints_set(w15, 416, 47) in
  let w17 = ints_set(w16, 417, 116) in
  let w18 = ints_set(w17, 418, 109) in
  let w19 = ints_set(w18, 419, 112) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 47) in
  let w22 = ints_set(w21, 422, 116) in
  let w23 = ints_set(w22, 423, 109) in
  let w24 = ints_set(w23, 424, 112) in
  let w25 = ints_set(w24, 425, 45) in
  let w26 = ints_set(w25, 426, 105) in
  let w27 = ints_set(w26, 427, 110) in
  let w28 = ints_set(w27, 428, 115) in
  let w29 = ints_set(w28, 429, 116) in
  let w30 = ints_set(w29, 430, 47) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 117) in
  let w33 = ints_set(w32, 433, 115) in
  let w34 = ints_set(w33, 434, 101) in
  let w35 = ints_set(w34, 435, 114) in
  let w36 = ints_set(w35, 436, 32) in
  let w37 = ints_set(w36, 437, 114) in
  let w38 = ints_set(w37, 438, 111) in
  let w39 = ints_set(w38, 439, 111) in
  let w40 = ints_set(w39, 440, 116) in
  let w41 = ints_set(w40, 441, 10) in
  let r = run_validate(w41, 42) in
  record_result(r, 10, 0);

// test_11: blank_lines (len=33, exp_err=0)
fn test_11(s: ints) -> ints =
  let w0 = ints_set(s, 400, 10) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 32) in
  let w3 = ints_set(w2, 403, 9) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 10) in
  let w6 = ints_set(w5, 406, 47) in
  let w7 = ints_set(w6, 407, 116) in
  let w8 = ints_set(w7, 408, 109) in
  let w9 = ints_set(w8, 409, 112) in
  let w10 = ints_set(w9, 410, 32) in
  let w11 = ints_set(w10, 411, 47) in
  let w12 = ints_set(w11, 412, 116) in
  let w13 = ints_set(w12, 413, 109) in
  let w14 = ints_set(w13, 414, 112) in
  let w15 = ints_set(w14, 415, 45) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 110) in
  let w18 = ints_set(w17, 418, 115) in
  let w19 = ints_set(w18, 419, 116) in
  let w20 = ints_set(w19, 420, 47) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 117) in
  let w23 = ints_set(w22, 423, 115) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 114) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 114) in
  let w28 = ints_set(w27, 428, 111) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 116) in
  let w31 = ints_set(w30, 431, 10) in
  let w32 = ints_set(w31, 432, 10) in
  let r = run_validate(w32, 33) in
  record_result(r, 11, 0);

// test_12: leading_ws (len=29, exp_err=0)
fn test_12(s: ints) -> ints =
  let w0 = ints_set(s, 400, 32) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 9) in
  let w3 = ints_set(w2, 403, 47) in
  let w4 = ints_set(w3, 404, 116) in
  let w5 = ints_set(w4, 405, 109) in
  let w6 = ints_set(w5, 406, 112) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 112) in
  let w12 = ints_set(w11, 412, 45) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 115) in
  let w16 = ints_set(w15, 416, 116) in
  let w17 = ints_set(w16, 417, 47) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 117) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 101) in
  let w22 = ints_set(w21, 422, 114) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 114) in
  let w25 = ints_set(w24, 425, 111) in
  let w26 = ints_set(w25, 426, 111) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 10) in
  let r = run_validate(w28, 29) in
  record_result(r, 12, 0);

// test_13: trailing_ws (len=30, exp_err=0)
fn test_13(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 9) in
  let w28 = ints_set(w27, 428, 32) in
  let w29 = ints_set(w28, 429, 10) in
  let r = run_validate(w29, 30) in
  record_result(r, 13, 0);

// test_14: multi_ws_between_cols (len=35, exp_err=0)
fn test_14(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 9) in
  let w5 = ints_set(w4, 405, 9) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 32) in
  let w8 = ints_set(w7, 408, 47) in
  let w9 = ints_set(w8, 409, 116) in
  let w10 = ints_set(w9, 410, 109) in
  let w11 = ints_set(w10, 411, 112) in
  let w12 = ints_set(w11, 412, 45) in
  let w13 = ints_set(w12, 413, 105) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 115) in
  let w16 = ints_set(w15, 416, 116) in
  let w17 = ints_set(w16, 417, 47) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 32) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 117) in
  let w22 = ints_set(w21, 422, 115) in
  let w23 = ints_set(w22, 423, 101) in
  let w24 = ints_set(w23, 424, 114) in
  let w25 = ints_set(w24, 425, 9) in
  let w26 = ints_set(w25, 426, 114) in
  let w27 = ints_set(w26, 427, 111) in
  let w28 = ints_set(w27, 428, 111) in
  let w29 = ints_set(w28, 429, 116) in
  let w30 = ints_set(w29, 430, 44) in
  let w31 = ints_set(w30, 431, 97) in
  let w32 = ints_set(w31, 432, 100) in
  let w33 = ints_set(w32, 433, 109) in
  let w34 = ints_set(w33, 434, 10) in
  let r = run_validate(w34, 35) in
  record_result(r, 14, 0);

// test_15: two_distinct_rules (len=67, exp_err=0)
fn test_15(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 44) in
  let w26 = ints_set(w25, 426, 97) in
  let w27 = ints_set(w26, 427, 100) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 10) in
  let w30 = ints_set(w29, 430, 47) in
  let w31 = ints_set(w30, 431, 118) in
  let w32 = ints_set(w31, 432, 97) in
  let w33 = ints_set(w32, 433, 114) in
  let w34 = ints_set(w33, 434, 47) in
  let w35 = ints_set(w34, 435, 116) in
  let w36 = ints_set(w35, 436, 109) in
  let w37 = ints_set(w36, 437, 112) in
  let w38 = ints_set(w37, 438, 32) in
  let w39 = ints_set(w38, 439, 47) in
  let w40 = ints_set(w39, 440, 118) in
  let w41 = ints_set(w40, 441, 97) in
  let w42 = ints_set(w41, 442, 114) in
  let w43 = ints_set(w42, 443, 47) in
  let w44 = ints_set(w43, 444, 116) in
  let w45 = ints_set(w44, 445, 109) in
  let w46 = ints_set(w45, 446, 112) in
  let w47 = ints_set(w46, 447, 45) in
  let w48 = ints_set(w47, 448, 105) in
  let w49 = ints_set(w48, 449, 110) in
  let w50 = ints_set(w49, 450, 115) in
  let w51 = ints_set(w50, 451, 116) in
  let w52 = ints_set(w51, 452, 47) in
  let w53 = ints_set(w52, 453, 32) in
  let w54 = ints_set(w53, 454, 99) in
  let w55 = ints_set(w54, 455, 111) in
  let w56 = ints_set(w55, 456, 110) in
  let w57 = ints_set(w56, 457, 116) in
  let w58 = ints_set(w57, 458, 101) in
  let w59 = ints_set(w58, 459, 120) in
  let w60 = ints_set(w59, 460, 116) in
  let w61 = ints_set(w60, 461, 32) in
  let w62 = ints_set(w61, 462, 114) in
  let w63 = ints_set(w62, 463, 111) in
  let w64 = ints_set(w63, 464, 111) in
  let w65 = ints_set(w64, 465, 116) in
  let w66 = ints_set(w65, 466, 10) in
  let r = run_validate(w66, 67) in
  record_result(r, 15, 0);

// test_16: three_distinct_rules (len=95, exp_err=0)
fn test_16(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 118) in
  let w28 = ints_set(w27, 428, 97) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 47) in
  let w31 = ints_set(w30, 431, 116) in
  let w32 = ints_set(w31, 432, 109) in
  let w33 = ints_set(w32, 433, 112) in
  let w34 = ints_set(w33, 434, 32) in
  let w35 = ints_set(w34, 435, 47) in
  let w36 = ints_set(w35, 436, 118) in
  let w37 = ints_set(w36, 437, 97) in
  let w38 = ints_set(w37, 438, 114) in
  let w39 = ints_set(w38, 439, 47) in
  let w40 = ints_set(w39, 440, 116) in
  let w41 = ints_set(w40, 441, 109) in
  let w42 = ints_set(w41, 442, 112) in
  let w43 = ints_set(w42, 443, 45) in
  let w44 = ints_set(w43, 444, 105) in
  let w45 = ints_set(w44, 445, 110) in
  let w46 = ints_set(w45, 446, 115) in
  let w47 = ints_set(w46, 447, 116) in
  let w48 = ints_set(w47, 448, 47) in
  let w49 = ints_set(w48, 449, 32) in
  let w50 = ints_set(w49, 450, 108) in
  let w51 = ints_set(w50, 451, 101) in
  let w52 = ints_set(w51, 452, 118) in
  let w53 = ints_set(w52, 453, 101) in
  let w54 = ints_set(w53, 454, 108) in
  let w55 = ints_set(w54, 455, 32) in
  let w56 = ints_set(w55, 456, 114) in
  let w57 = ints_set(w56, 457, 111) in
  let w58 = ints_set(w57, 458, 111) in
  let w59 = ints_set(w58, 459, 116) in
  let w60 = ints_set(w59, 460, 10) in
  let w61 = ints_set(w60, 461, 36) in
  let w62 = ints_set(w61, 462, 72) in
  let w63 = ints_set(w62, 463, 79) in
  let w64 = ints_set(w63, 464, 77) in
  let w65 = ints_set(w64, 465, 69) in
  let w66 = ints_set(w65, 466, 32) in
  let w67 = ints_set(w66, 467, 36) in
  let w68 = ints_set(w67, 468, 72) in
  let w69 = ints_set(w68, 469, 79) in
  let w70 = ints_set(w69, 470, 77) in
  let w71 = ints_set(w70, 471, 69) in
  let w72 = ints_set(w71, 472, 47) in
  let w73 = ints_set(w72, 473, 36) in
  let w74 = ints_set(w73, 474, 85) in
  let w75 = ints_set(w74, 475, 83) in
  let w76 = ints_set(w75, 476, 69) in
  let w77 = ints_set(w76, 477, 82) in
  let w78 = ints_set(w77, 478, 46) in
  let w79 = ints_set(w78, 479, 105) in
  let w80 = ints_set(w79, 480, 110) in
  let w81 = ints_set(w80, 481, 115) in
  let w82 = ints_set(w81, 482, 116) in
  let w83 = ints_set(w82, 483, 47) in
  let w84 = ints_set(w83, 484, 32) in
  let w85 = ints_set(w84, 485, 117) in
  let w86 = ints_set(w85, 486, 115) in
  let w87 = ints_set(w86, 487, 101) in
  let w88 = ints_set(w87, 488, 114) in
  let w89 = ints_set(w88, 489, 32) in
  let w90 = ints_set(w89, 490, 114) in
  let w91 = ints_set(w90, 491, 111) in
  let w92 = ints_set(w91, 492, 111) in
  let w93 = ints_set(w92, 493, 116) in
  let w94 = ints_set(w93, 494, 10) in
  let r = run_validate(w94, 95) in
  record_result(r, 16, 0);

// test_17: excluded_users_tilde (len=32, exp_err=0)
fn test_17(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 126) in
  let w22 = ints_set(w21, 422, 114) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 111) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 44) in
  let w27 = ints_set(w26, 427, 126) in
  let w28 = ints_set(w27, 428, 97) in
  let w29 = ints_set(w28, 429, 100) in
  let w30 = ints_set(w29, 430, 109) in
  let w31 = ints_set(w30, 431, 10) in
  let r = run_validate(w31, 32) in
  record_result(r, 17, 0);

// test_18: wildcard_user (len=23, exp_err=0)
fn test_18(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 42) in
  let w22 = ints_set(w21, 422, 10) in
  let r = run_validate(w22, 23) in
  record_result(r, 18, 0);

// test_19: crlf_comment_multi (len=76, exp_err=0)
fn test_19(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 104) in
  let w3 = ints_set(w2, 403, 100) in
  let w4 = ints_set(w3, 404, 114) in
  let w5 = ints_set(w4, 405, 13) in
  let w6 = ints_set(w5, 406, 10) in
  let w7 = ints_set(w6, 407, 47) in
  let w8 = ints_set(w7, 408, 116) in
  let w9 = ints_set(w8, 409, 109) in
  let w10 = ints_set(w9, 410, 112) in
  let w11 = ints_set(w10, 411, 32) in
  let w12 = ints_set(w11, 412, 47) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 109) in
  let w15 = ints_set(w14, 415, 112) in
  let w16 = ints_set(w15, 416, 45) in
  let w17 = ints_set(w16, 417, 105) in
  let w18 = ints_set(w17, 418, 110) in
  let w19 = ints_set(w18, 419, 115) in
  let w20 = ints_set(w19, 420, 116) in
  let w21 = ints_set(w20, 421, 47) in
  let w22 = ints_set(w21, 422, 32) in
  let w23 = ints_set(w22, 423, 117) in
  let w24 = ints_set(w23, 424, 115) in
  let w25 = ints_set(w24, 425, 101) in
  let w26 = ints_set(w25, 426, 114) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 114) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 111) in
  let w31 = ints_set(w30, 431, 116) in
  let w32 = ints_set(w31, 432, 13) in
  let w33 = ints_set(w32, 433, 10) in
  let w34 = ints_set(w33, 434, 35) in
  let w35 = ints_set(w34, 435, 32) in
  let w36 = ints_set(w35, 436, 109) in
  let w37 = ints_set(w36, 437, 105) in
  let w38 = ints_set(w37, 438, 100) in
  let w39 = ints_set(w38, 439, 13) in
  let w40 = ints_set(w39, 440, 10) in
  let w41 = ints_set(w40, 441, 47) in
  let w42 = ints_set(w41, 442, 118) in
  let w43 = ints_set(w42, 443, 97) in
  let w44 = ints_set(w43, 444, 114) in
  let w45 = ints_set(w44, 445, 47) in
  let w46 = ints_set(w45, 446, 116) in
  let w47 = ints_set(w46, 447, 109) in
  let w48 = ints_set(w47, 448, 112) in
  let w49 = ints_set(w48, 449, 32) in
  let w50 = ints_set(w49, 450, 47) in
  let w51 = ints_set(w50, 451, 118) in
  let w52 = ints_set(w51, 452, 97) in
  let w53 = ints_set(w52, 453, 114) in
  let w54 = ints_set(w53, 454, 47) in
  let w55 = ints_set(w54, 455, 116) in
  let w56 = ints_set(w55, 456, 109) in
  let w57 = ints_set(w56, 457, 112) in
  let w58 = ints_set(w57, 458, 45) in
  let w59 = ints_set(w58, 459, 105) in
  let w60 = ints_set(w59, 460, 110) in
  let w61 = ints_set(w60, 461, 115) in
  let w62 = ints_set(w61, 462, 116) in
  let w63 = ints_set(w62, 463, 47) in
  let w64 = ints_set(w63, 464, 32) in
  let w65 = ints_set(w64, 465, 98) in
  let w66 = ints_set(w65, 466, 111) in
  let w67 = ints_set(w66, 467, 116) in
  let w68 = ints_set(w67, 468, 104) in
  let w69 = ints_set(w68, 469, 32) in
  let w70 = ints_set(w69, 470, 114) in
  let w71 = ints_set(w70, 471, 111) in
  let w72 = ints_set(w71, 472, 111) in
  let w73 = ints_set(w72, 473, 116) in
  let w74 = ints_set(w73, 474, 13) in
  let w75 = ints_set(w74, 475, 10) in
  let r = run_validate(w75, 76) in
  record_result(r, 19, 0);

// test_20: same_polydir_diff_users (len=51, exp_err=0)
fn test_20(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 112) in
  let w30 = ints_set(w29, 430, 32) in
  let w31 = ints_set(w30, 431, 47) in
  let w32 = ints_set(w31, 432, 116) in
  let w33 = ints_set(w32, 433, 109) in
  let w34 = ints_set(w33, 434, 112) in
  let w35 = ints_set(w34, 435, 45) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 110) in
  let w38 = ints_set(w37, 438, 115) in
  let w39 = ints_set(w38, 439, 116) in
  let w40 = ints_set(w39, 440, 47) in
  let w41 = ints_set(w40, 441, 32) in
  let w42 = ints_set(w41, 442, 117) in
  let w43 = ints_set(w42, 443, 115) in
  let w44 = ints_set(w43, 444, 101) in
  let w45 = ints_set(w44, 445, 114) in
  let w46 = ints_set(w45, 446, 32) in
  let w47 = ints_set(w46, 447, 97) in
  let w48 = ints_set(w47, 448, 100) in
  let w49 = ints_set(w48, 449, 109) in
  let w50 = ints_set(w49, 450, 10) in
  let r = run_validate(w50, 51) in
  record_result(r, 20, 0);

// test_21: same_polydir_diff_method (len=55, exp_err=0)
fn test_21(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 112) in
  let w30 = ints_set(w29, 430, 32) in
  let w31 = ints_set(w30, 431, 47) in
  let w32 = ints_set(w31, 432, 116) in
  let w33 = ints_set(w32, 433, 109) in
  let w34 = ints_set(w33, 434, 112) in
  let w35 = ints_set(w34, 435, 45) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 110) in
  let w38 = ints_set(w37, 438, 115) in
  let w39 = ints_set(w38, 439, 116) in
  let w40 = ints_set(w39, 440, 47) in
  let w41 = ints_set(w40, 441, 32) in
  let w42 = ints_set(w41, 442, 99) in
  let w43 = ints_set(w42, 443, 111) in
  let w44 = ints_set(w43, 444, 110) in
  let w45 = ints_set(w44, 445, 116) in
  let w46 = ints_set(w45, 446, 101) in
  let w47 = ints_set(w46, 447, 120) in
  let w48 = ints_set(w47, 448, 116) in
  let w49 = ints_set(w48, 449, 32) in
  let w50 = ints_set(w49, 450, 114) in
  let w51 = ints_set(w50, 451, 111) in
  let w52 = ints_set(w51, 452, 111) in
  let w53 = ints_set(w52, 453, 116) in
  let w54 = ints_set(w53, 454, 10) in
  let r = run_validate(w54, 55) in
  record_result(r, 21, 0);

// test_22: trailing_comment_line (len=40, exp_err=0)
fn test_22(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 35) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 101) in
  let w29 = ints_set(w28, 429, 110) in
  let w30 = ints_set(w29, 430, 100) in
  let w31 = ints_set(w30, 431, 32) in
  let w32 = ints_set(w31, 432, 99) in
  let w33 = ints_set(w32, 433, 111) in
  let w34 = ints_set(w33, 434, 109) in
  let w35 = ints_set(w34, 435, 109) in
  let w36 = ints_set(w35, 436, 101) in
  let w37 = ints_set(w36, 437, 110) in
  let w38 = ints_set(w37, 438, 116) in
  let w39 = ints_set(w38, 439, 10) in
  let r = run_validate(w39, 40) in
  record_result(r, 22, 0);

// test_23: dollar_home_polydir (len=34, exp_err=0)
fn test_23(s: ints) -> ints =
  let w0 = ints_set(s, 400, 36) in
  let w1 = ints_set(w0, 401, 72) in
  let w2 = ints_set(w1, 402, 79) in
  let w3 = ints_set(w2, 403, 77) in
  let w4 = ints_set(w3, 404, 69) in
  let w5 = ints_set(w4, 405, 32) in
  let w6 = ints_set(w5, 406, 36) in
  let w7 = ints_set(w6, 407, 72) in
  let w8 = ints_set(w7, 408, 79) in
  let w9 = ints_set(w8, 409, 77) in
  let w10 = ints_set(w9, 410, 69) in
  let w11 = ints_set(w10, 411, 47) in
  let w12 = ints_set(w11, 412, 36) in
  let w13 = ints_set(w12, 413, 85) in
  let w14 = ints_set(w13, 414, 83) in
  let w15 = ints_set(w14, 415, 69) in
  let w16 = ints_set(w15, 416, 82) in
  let w17 = ints_set(w16, 417, 46) in
  let w18 = ints_set(w17, 418, 105) in
  let w19 = ints_set(w18, 419, 110) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 116) in
  let w22 = ints_set(w21, 422, 47) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 117) in
  let w25 = ints_set(w24, 425, 115) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 114) in
  let w28 = ints_set(w27, 428, 32) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 111) in
  let w31 = ints_set(w30, 431, 111) in
  let w32 = ints_set(w31, 432, 116) in
  let w33 = ints_set(w32, 433, 10) in
  let r = run_validate(w33, 34) in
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

// test_26: comment_only (len=26, exp_err=5)
fn test_26(s: ints) -> ints =
  let w0 = ints_set(s, 400, 35) in
  let w1 = ints_set(w0, 401, 32) in
  let w2 = ints_set(w1, 402, 111) in
  let w3 = ints_set(w2, 403, 110) in
  let w4 = ints_set(w3, 404, 108) in
  let w5 = ints_set(w4, 405, 121) in
  let w6 = ints_set(w5, 406, 32) in
  let w7 = ints_set(w6, 407, 97) in
  let w8 = ints_set(w7, 408, 32) in
  let w9 = ints_set(w8, 409, 99) in
  let w10 = ints_set(w9, 410, 111) in
  let w11 = ints_set(w10, 411, 109) in
  let w12 = ints_set(w11, 412, 109) in
  let w13 = ints_set(w12, 413, 101) in
  let w14 = ints_set(w13, 414, 110) in
  let w15 = ints_set(w14, 415, 116) in
  let w16 = ints_set(w15, 416, 10) in
  let w17 = ints_set(w16, 417, 35) in
  let w18 = ints_set(w17, 418, 32) in
  let w19 = ints_set(w18, 419, 115) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 99) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 110) in
  let w24 = ints_set(w23, 424, 100) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 26, 5);

// test_27: one_col_only (len=5, exp_err=3)
fn test_27(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 10) in
  let r = run_validate(w4, 5) in
  record_result(r, 27, 3);

// test_28: two_cols_only (len=16, exp_err=3)
fn test_28(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 10) in
  let r = run_validate(w15, 16) in
  record_result(r, 28, 3);

// test_29: three_cols_only (len=21, exp_err=3)
fn test_29(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 10) in
  let r = run_validate(w20, 21) in
  record_result(r, 29, 3);

// test_30: three_cols_eof (len=20, exp_err=3)
fn test_30(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let r = run_validate(w19, 20) in
  record_result(r, 30, 3);

// test_31: three_cols_crlf (len=25, exp_err=3)
fn test_31(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 99) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 110) in
  let w19 = ints_set(w18, 419, 116) in
  let w20 = ints_set(w19, 420, 101) in
  let w21 = ints_set(w20, 421, 120) in
  let w22 = ints_set(w21, 422, 116) in
  let w23 = ints_set(w22, 423, 13) in
  let w24 = ints_set(w23, 424, 10) in
  let r = run_validate(w24, 25) in
  record_result(r, 31, 3);

// test_32: valid_then_incomplete (len=50, exp_err=3)
fn test_32(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 118) in
  let w28 = ints_set(w27, 428, 97) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 47) in
  let w31 = ints_set(w30, 431, 116) in
  let w32 = ints_set(w31, 432, 109) in
  let w33 = ints_set(w32, 433, 112) in
  let w34 = ints_set(w33, 434, 32) in
  let w35 = ints_set(w34, 435, 47) in
  let w36 = ints_set(w35, 436, 118) in
  let w37 = ints_set(w36, 437, 97) in
  let w38 = ints_set(w37, 438, 114) in
  let w39 = ints_set(w38, 439, 47) in
  let w40 = ints_set(w39, 440, 116) in
  let w41 = ints_set(w40, 441, 109) in
  let w42 = ints_set(w41, 442, 112) in
  let w43 = ints_set(w42, 443, 45) in
  let w44 = ints_set(w43, 444, 105) in
  let w45 = ints_set(w44, 445, 110) in
  let w46 = ints_set(w45, 446, 115) in
  let w47 = ints_set(w46, 447, 116) in
  let w48 = ints_set(w47, 448, 47) in
  let w49 = ints_set(w48, 449, 10) in
  let r = run_validate(w49, 50) in
  record_result(r, 32, 3);

// test_33: five_cols (len=32, exp_err=4)
fn test_33(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 120) in
  let w28 = ints_set(w27, 428, 116) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 97) in
  let w31 = ints_set(w30, 431, 10) in
  let r = run_validate(w31, 32) in
  record_result(r, 33, 4);

// test_34: five_cols_eof (len=31, exp_err=4)
fn test_34(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 120) in
  let w28 = ints_set(w27, 428, 116) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 97) in
  let r = run_validate(w30, 31) in
  record_result(r, 34, 4);

// test_35: five_cols_crlf (len=33, exp_err=4)
fn test_35(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 32) in
  let w26 = ints_set(w25, 426, 101) in
  let w27 = ints_set(w26, 427, 120) in
  let w28 = ints_set(w27, 428, 116) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 97) in
  let w31 = ints_set(w30, 431, 13) in
  let w32 = ints_set(w31, 432, 10) in
  let r = run_validate(w32, 33) in
  record_result(r, 35, 4);

// test_36: bad_method_name (len=29, exp_err=8)
fn test_36(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 105) in
  let w17 = ints_set(w16, 417, 110) in
  let w18 = ints_set(w17, 418, 118) in
  let w19 = ints_set(w18, 419, 97) in
  let w20 = ints_set(w19, 420, 108) in
  let w21 = ints_set(w20, 421, 105) in
  let w22 = ints_set(w21, 422, 100) in
  let w23 = ints_set(w22, 423, 32) in
  let w24 = ints_set(w23, 424, 114) in
  let w25 = ints_set(w24, 425, 111) in
  let w26 = ints_set(w25, 426, 111) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 10) in
  let r = run_validate(w28, 29) in
  record_result(r, 36, 8);

// test_37: bad_method_upper (len=26, exp_err=8)
fn test_37(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 85) in
  let w17 = ints_set(w16, 417, 83) in
  let w18 = ints_set(w17, 418, 69) in
  let w19 = ints_set(w18, 419, 82) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 37, 8);

// test_38: bad_method_with_opts (len=39, exp_err=8)
fn test_38(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 98) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 103) in
  let w19 = ints_set(w18, 419, 117) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 58) in
  let w22 = ints_set(w21, 422, 99) in
  let w23 = ints_set(w22, 423, 114) in
  let w24 = ints_set(w23, 424, 101) in
  let w25 = ints_set(w24, 425, 97) in
  let w26 = ints_set(w25, 426, 116) in
  let w27 = ints_set(w26, 427, 101) in
  let w28 = ints_set(w27, 428, 61) in
  let w29 = ints_set(w28, 429, 48) in
  let w30 = ints_set(w29, 430, 55) in
  let w31 = ints_set(w30, 431, 48) in
  let w32 = ints_set(w31, 432, 48) in
  let w33 = ints_set(w32, 433, 32) in
  let w34 = ints_set(w33, 434, 114) in
  let w35 = ints_set(w34, 435, 111) in
  let w36 = ints_set(w35, 436, 111) in
  let w37 = ints_set(w36, 437, 116) in
  let w38 = ints_set(w37, 438, 10) in
  let r = run_validate(w38, 39) in
  record_result(r, 38, 8);

// test_39: empty_method_before_colon (len=26, exp_err=8)
fn test_39(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 58) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 112) in
  let w19 = ints_set(w18, 419, 116) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let r = run_validate(w25, 26) in
  record_result(r, 39, 8);

// test_40: dup_exact (len=52, exp_err=6)
fn test_40(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 116) in
  let w28 = ints_set(w27, 428, 109) in
  let w29 = ints_set(w28, 429, 112) in
  let w30 = ints_set(w29, 430, 32) in
  let w31 = ints_set(w30, 431, 47) in
  let w32 = ints_set(w31, 432, 116) in
  let w33 = ints_set(w32, 433, 109) in
  let w34 = ints_set(w33, 434, 112) in
  let w35 = ints_set(w34, 435, 45) in
  let w36 = ints_set(w35, 436, 105) in
  let w37 = ints_set(w36, 437, 110) in
  let w38 = ints_set(w37, 438, 115) in
  let w39 = ints_set(w38, 439, 116) in
  let w40 = ints_set(w39, 440, 47) in
  let w41 = ints_set(w40, 441, 32) in
  let w42 = ints_set(w41, 442, 117) in
  let w43 = ints_set(w42, 443, 115) in
  let w44 = ints_set(w43, 444, 101) in
  let w45 = ints_set(w44, 445, 114) in
  let w46 = ints_set(w45, 446, 32) in
  let w47 = ints_set(w46, 447, 114) in
  let w48 = ints_set(w47, 448, 111) in
  let w49 = ints_set(w48, 449, 111) in
  let w50 = ints_set(w49, 450, 116) in
  let w51 = ints_set(w50, 451, 10) in
  let r = run_validate(w51, 52) in
  record_result(r, 40, 6);

// test_41: dup_ws_normalized (len=60, exp_err=6)
fn test_41(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 32) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 47) in
  let w29 = ints_set(w28, 429, 116) in
  let w30 = ints_set(w29, 430, 109) in
  let w31 = ints_set(w30, 431, 112) in
  let w32 = ints_set(w31, 432, 9) in
  let w33 = ints_set(w32, 433, 9) in
  let w34 = ints_set(w33, 434, 47) in
  let w35 = ints_set(w34, 435, 116) in
  let w36 = ints_set(w35, 436, 109) in
  let w37 = ints_set(w36, 437, 112) in
  let w38 = ints_set(w37, 438, 45) in
  let w39 = ints_set(w38, 439, 105) in
  let w40 = ints_set(w39, 440, 110) in
  let w41 = ints_set(w40, 441, 115) in
  let w42 = ints_set(w41, 442, 116) in
  let w43 = ints_set(w42, 443, 47) in
  let w44 = ints_set(w43, 444, 32) in
  let w45 = ints_set(w44, 445, 32) in
  let w46 = ints_set(w45, 446, 32) in
  let w47 = ints_set(w46, 447, 117) in
  let w48 = ints_set(w47, 448, 115) in
  let w49 = ints_set(w48, 449, 101) in
  let w50 = ints_set(w49, 450, 114) in
  let w51 = ints_set(w50, 451, 32) in
  let w52 = ints_set(w51, 452, 32) in
  let w53 = ints_set(w52, 453, 114) in
  let w54 = ints_set(w53, 454, 111) in
  let w55 = ints_set(w54, 455, 111) in
  let w56 = ints_set(w55, 456, 116) in
  let w57 = ints_set(w56, 457, 32) in
  let w58 = ints_set(w57, 458, 32) in
  let w59 = ints_set(w58, 459, 10) in
  let r = run_validate(w59, 60) in
  record_result(r, 41, 6);

// test_42: dup_after_comment (len=62, exp_err=6)
fn test_42(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 98) in
  let w17 = ints_set(w16, 417, 111) in
  let w18 = ints_set(w17, 418, 116) in
  let w19 = ints_set(w18, 419, 104) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 10) in
  let w26 = ints_set(w25, 426, 35) in
  let w27 = ints_set(w26, 427, 32) in
  let w28 = ints_set(w27, 428, 99) in
  let w29 = ints_set(w28, 429, 111) in
  let w30 = ints_set(w29, 430, 109) in
  let w31 = ints_set(w30, 431, 109) in
  let w32 = ints_set(w31, 432, 101) in
  let w33 = ints_set(w32, 433, 110) in
  let w34 = ints_set(w33, 434, 116) in
  let w35 = ints_set(w34, 435, 10) in
  let w36 = ints_set(w35, 436, 47) in
  let w37 = ints_set(w36, 437, 116) in
  let w38 = ints_set(w37, 438, 109) in
  let w39 = ints_set(w38, 439, 112) in
  let w40 = ints_set(w39, 440, 32) in
  let w41 = ints_set(w40, 441, 47) in
  let w42 = ints_set(w41, 442, 116) in
  let w43 = ints_set(w42, 443, 109) in
  let w44 = ints_set(w43, 444, 112) in
  let w45 = ints_set(w44, 445, 45) in
  let w46 = ints_set(w45, 446, 105) in
  let w47 = ints_set(w46, 447, 110) in
  let w48 = ints_set(w47, 448, 115) in
  let w49 = ints_set(w48, 449, 116) in
  let w50 = ints_set(w49, 450, 47) in
  let w51 = ints_set(w50, 451, 32) in
  let w52 = ints_set(w51, 452, 98) in
  let w53 = ints_set(w52, 453, 111) in
  let w54 = ints_set(w53, 454, 116) in
  let w55 = ints_set(w54, 455, 104) in
  let w56 = ints_set(w55, 456, 32) in
  let w57 = ints_set(w56, 457, 114) in
  let w58 = ints_set(w57, 458, 111) in
  let w59 = ints_set(w58, 459, 111) in
  let w60 = ints_set(w59, 460, 116) in
  let w61 = ints_set(w60, 461, 10) in
  let r = run_validate(w61, 62) in
  record_result(r, 42, 6);

// test_43: dup_crlf_vs_lf (len=55, exp_err=6)
fn test_43(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 116) in
  let w17 = ints_set(w16, 417, 109) in
  let w18 = ints_set(w17, 418, 112) in
  let w19 = ints_set(w18, 419, 102) in
  let w20 = ints_set(w19, 420, 115) in
  let w21 = ints_set(w20, 421, 32) in
  let w22 = ints_set(w21, 422, 114) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 111) in
  let w25 = ints_set(w24, 425, 116) in
  let w26 = ints_set(w25, 426, 13) in
  let w27 = ints_set(w26, 427, 10) in
  let w28 = ints_set(w27, 428, 47) in
  let w29 = ints_set(w28, 429, 116) in
  let w30 = ints_set(w29, 430, 109) in
  let w31 = ints_set(w30, 431, 112) in
  let w32 = ints_set(w31, 432, 32) in
  let w33 = ints_set(w32, 433, 47) in
  let w34 = ints_set(w33, 434, 116) in
  let w35 = ints_set(w34, 435, 109) in
  let w36 = ints_set(w35, 436, 112) in
  let w37 = ints_set(w36, 437, 45) in
  let w38 = ints_set(w37, 438, 105) in
  let w39 = ints_set(w38, 439, 110) in
  let w40 = ints_set(w39, 440, 115) in
  let w41 = ints_set(w40, 441, 116) in
  let w42 = ints_set(w41, 442, 47) in
  let w43 = ints_set(w42, 443, 32) in
  let w44 = ints_set(w43, 444, 116) in
  let w45 = ints_set(w44, 445, 109) in
  let w46 = ints_set(w45, 446, 112) in
  let w47 = ints_set(w46, 447, 102) in
  let w48 = ints_set(w47, 448, 115) in
  let w49 = ints_set(w48, 449, 32) in
  let w50 = ints_set(w49, 450, 114) in
  let w51 = ints_set(w50, 451, 111) in
  let w52 = ints_set(w51, 452, 111) in
  let w53 = ints_set(w52, 453, 116) in
  let w54 = ints_set(w53, 454, 10) in
  let r = run_validate(w54, 55) in
  record_result(r, 43, 6);

// test_44: bare_cr_mid (len=59, exp_err=2)
fn test_44(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 13) in
  let w26 = ints_set(w25, 426, 47) in
  let w27 = ints_set(w26, 427, 118) in
  let w28 = ints_set(w27, 428, 97) in
  let w29 = ints_set(w28, 429, 114) in
  let w30 = ints_set(w29, 430, 47) in
  let w31 = ints_set(w30, 431, 116) in
  let w32 = ints_set(w31, 432, 109) in
  let w33 = ints_set(w32, 433, 112) in
  let w34 = ints_set(w33, 434, 32) in
  let w35 = ints_set(w34, 435, 47) in
  let w36 = ints_set(w35, 436, 118) in
  let w37 = ints_set(w36, 437, 97) in
  let w38 = ints_set(w37, 438, 114) in
  let w39 = ints_set(w38, 439, 47) in
  let w40 = ints_set(w39, 440, 116) in
  let w41 = ints_set(w40, 441, 109) in
  let w42 = ints_set(w41, 442, 112) in
  let w43 = ints_set(w42, 443, 45) in
  let w44 = ints_set(w43, 444, 105) in
  let w45 = ints_set(w44, 445, 110) in
  let w46 = ints_set(w45, 446, 115) in
  let w47 = ints_set(w46, 447, 116) in
  let w48 = ints_set(w47, 448, 47) in
  let w49 = ints_set(w48, 449, 32) in
  let w50 = ints_set(w49, 450, 117) in
  let w51 = ints_set(w50, 451, 115) in
  let w52 = ints_set(w51, 452, 101) in
  let w53 = ints_set(w52, 453, 114) in
  let w54 = ints_set(w53, 454, 32) in
  let w55 = ints_set(w54, 455, 97) in
  let w56 = ints_set(w55, 456, 100) in
  let w57 = ints_set(w56, 457, 109) in
  let w58 = ints_set(w57, 458, 10) in
  let r = run_validate(w58, 59) in
  record_result(r, 44, 2);

// test_45: bare_cr_eof (len=26, exp_err=2)
fn test_45(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 13) in
  let r = run_validate(w25, 26) in
  record_result(r, 45, 2);

// test_46: ctl_nul (len=27, exp_err=1)
fn test_46(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 0) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 46, 1);

// test_47: ctl_del (len=27, exp_err=1)
fn test_47(s: ints) -> ints =
  let w0 = ints_set(s, 400, 47) in
  let w1 = ints_set(w0, 401, 116) in
  let w2 = ints_set(w1, 402, 109) in
  let w3 = ints_set(w2, 403, 112) in
  let w4 = ints_set(w3, 404, 32) in
  let w5 = ints_set(w4, 405, 47) in
  let w6 = ints_set(w5, 406, 116) in
  let w7 = ints_set(w6, 407, 109) in
  let w8 = ints_set(w7, 408, 112) in
  let w9 = ints_set(w8, 409, 45) in
  let w10 = ints_set(w9, 410, 105) in
  let w11 = ints_set(w10, 411, 110) in
  let w12 = ints_set(w11, 412, 115) in
  let w13 = ints_set(w12, 413, 116) in
  let w14 = ints_set(w13, 414, 47) in
  let w15 = ints_set(w14, 415, 32) in
  let w16 = ints_set(w15, 416, 117) in
  let w17 = ints_set(w16, 417, 115) in
  let w18 = ints_set(w17, 418, 101) in
  let w19 = ints_set(w18, 419, 114) in
  let w20 = ints_set(w19, 420, 32) in
  let w21 = ints_set(w20, 421, 114) in
  let w22 = ints_set(w21, 422, 111) in
  let w23 = ints_set(w22, 423, 111) in
  let w24 = ints_set(w23, 424, 116) in
  let w25 = ints_set(w24, 425, 127) in
  let w26 = ints_set(w25, 426, 10) in
  let r = run_validate(w26, 27) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1314079558) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1314079558) in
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
