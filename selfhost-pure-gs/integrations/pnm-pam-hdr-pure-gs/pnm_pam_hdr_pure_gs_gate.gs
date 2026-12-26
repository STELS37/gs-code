// Pure-GS zero-libc Netpbm PNM/PAM (P1..P7) header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/pnm-pam-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1039] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1347308855)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 40, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

// Write ASCII string helper slots via tiny builders
fn wb1(s:ints, off:int, c0:int) -> ints = w(s, off, c0);
fn wb2(s:ints, off:int, c0:int, c1:int) -> ints = w(w(s, off, c0), off + 1, c1);
fn wb3(s:ints, off:int, c0:int, c1:int, c2:int) -> ints = w(w(w(s, off, c0), off + 1, c1), off + 2, c2);
fn wb4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);
fn wb5(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  w(wb4(s, off, c0, c1, c2, c3), off + 4, c4);
fn wb6(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> ints =
  w(wb5(s, off, c0, c1, c2, c3, c4), off + 5, c5);

// ---------------------------------------------------------------------------
// Whitespace & strict `#` comment skipper (rejects NUL / control bytes != \t,\n,\r)
// ---------------------------------------------------------------------------
fn skip_ws_step(s:ints, i:int, unused:int) -> ints =
  let stop = r(s, 1016) in
  let err = r(s, 1008) in
  let pos = r(s, 1001) in
  let blen = r(s, 1000) in
  (stop != 0 || err != 0 || pos >= blen) ? s :
  let in_c = r(s, 1015) in
  let c = rb(s, pos) in
  (in_c == 1) ?
    ((c == 10) ? w(w(s, 1001, pos + 1), 1015, 0) :
    ((c == 0 || (c < 32 && c != 9 && c != 13) || c == 127) ? w(w(s, 1008, 2), 1016, 1) :
    w(s, 1001, pos + 1))) :
  ((c == 35) ?
    let cs = r(s, 1012) in
    w(w(w(s, 1001, pos + 1), 1015, 1), 1012, cs + 1) :
  ((is_ws(c) == 1) ? w(s, 1001, pos + 1) : w(s, 1016, 1)));

fn __l_skip_ws_finish(s:ints) -> ints =
  (r(s, 1008) == 0 && r(s, 1015) == 1) ? w(s, 1008, 3) : s;

fn skip_ws_comments(s:ints) -> ints =
  __l_skip_ws_finish(iterate(skip_ws_step, 256, w(w(s, 1015, 0), 1016, 0), 0));

// ---------------------------------------------------------------------------
// ASCII decimal uint parser (max 7 digits, overflow-safe, stops on ws/# / non-digit)
// Outputs: s[1013]=value, s[1021]=digits_count, s[1020]=overflow
// ---------------------------------------------------------------------------
fn parse_uint_step(s:ints, i:int, unused:int) -> ints =
  let stop = r(s, 1016) in
  let pos = r(s, 1001) in
  let blen = r(s, 1000) in
  (stop != 0 || pos >= blen) ? s :
  let c = rb(s, pos) in
  let d = r(s, 1021) in
  let v = r(s, 1013) in
  (is_digit(c) == 1) ?
    ((d >= 7) ? w(w(s, 1020, 1), 1016, 1) :
    let nv = v * 10 + (c - 48) in
    w(w(w(s, 1013, nv), 1021, d + 1), 1001, pos + 1)) :
  w(s, 1016, 1);

fn parse_uint(s:ints) -> ints =
  iterate(parse_uint_step, 16, w(w(w(w(s, 1013, 0), 1021, 0), 1020, 0), 1016, 0), 0);

// ---------------------------------------------------------------------------
// Token scanner (stops on whitespace or EOF). Outputs s[1017]=start, s[1018]=len
// ---------------------------------------------------------------------------
fn scan_tok_step(s:ints, i:int, unused:int) -> ints =
  let stop = r(s, 1016) in
  let pos = r(s, 1001) in
  let blen = r(s, 1000) in
  (stop != 0 || pos >= blen) ? s :
  let c = rb(s, pos) in
  let ln = r(s, 1018) in
  (is_ws(c) == 1) ? w(s, 1016, 1) :
  w(w(s, 1001, pos + 1), 1018, ln + 1);

fn scan_tok(s:ints) -> ints =
  let start = r(s, 1001) in
  iterate(scan_tok_step, 32, w(w(w(s, 1017, start), 1018, 0), 1016, 0), 0);

// Keyword matchers (start=off, len=ln)
fn eq_width(s:ints, off:int, ln:int) -> int =
  (ln == 5 && rb(s, off) == 87 && rb(s, off + 1) == 73 && rb(s, off + 2) == 68 &&
   rb(s, off + 3) == 84 && rb(s, off + 4) == 72) ? 1 : 0;

fn eq_height(s:ints, off:int, ln:int) -> int =
  (ln == 6 && rb(s, off) == 72 && rb(s, off + 1) == 69 && rb(s, off + 2) == 73 &&
   rb(s, off + 3) == 71 && rb(s, off + 4) == 72 && rb(s, off + 5) == 84) ? 1 : 0;

fn eq_depth(s:ints, off:int, ln:int) -> int =
  (ln == 5 && rb(s, off) == 68 && rb(s, off + 1) == 69 && rb(s, off + 2) == 80 &&
   rb(s, off + 3) == 84 && rb(s, off + 4) == 72) ? 1 : 0;

fn eq_maxval(s:ints, off:int, ln:int) -> int =
  (ln == 6 && rb(s, off) == 77 && rb(s, off + 1) == 65 && rb(s, off + 2) == 88 &&
   rb(s, off + 3) == 86 && rb(s, off + 4) == 65 && rb(s, off + 5) == 76) ? 1 : 0;

fn eq_tupltype(s:ints, off:int, ln:int) -> int =
  (ln == 8 && rb(s, off) == 84 && rb(s, off + 1) == 85 && rb(s, off + 2) == 80 &&
   rb(s, off + 3) == 76 && rb(s, off + 4) == 84 && rb(s, off + 5) == 89 &&
   rb(s, off + 6) == 80 && rb(s, off + 7) == 69) ? 1 : 0;

fn eq_endhdr(s:ints, off:int, ln:int) -> int =
  (ln == 6 && rb(s, off) == 69 && rb(s, off + 1) == 78 && rb(s, off + 2) == 68 &&
   rb(s, off + 3) == 72 && rb(s, off + 4) == 68 && rb(s, off + 5) == 82) ? 1 : 0;

// TUPLTYPE allowlist:
//   1 = BLACKANDWHITE (13)
//   2 = GRAYSCALE (9)
//   3 = RGB (3)
//   4 = RGB_ALPHA (9)
fn match_tupltype(s:ints, off:int, ln:int) -> int =
  (ln == 3 && rb(s, off) == 82 && rb(s, off + 1) == 71 && rb(s, off + 2) == 66) ? 3 :
  ((ln == 9 && rb(s, off) == 71 && rb(s, off + 1) == 82 && rb(s, off + 2) == 65 &&
    rb(s, off + 3) == 89 && rb(s, off + 4) == 83 && rb(s, off + 5) == 67 &&
    rb(s, off + 6) == 65 && rb(s, off + 7) == 76 && rb(s, off + 8) == 69) ? 2 :
  ((ln == 9 && rb(s, off) == 82 && rb(s, off + 1) == 71 && rb(s, off + 2) == 66 &&
    rb(s, off + 3) == 95 && rb(s, off + 4) == 65 && rb(s, off + 5) == 76 &&
    rb(s, off + 6) == 80 && rb(s, off + 7) == 72 && rb(s, off + 8) == 65) ? 4 :
  ((ln == 13 && rb(s, off) == 66 && rb(s, off + 1) == 76 && rb(s, off + 2) == 65 &&
    rb(s, off + 3) == 67 && rb(s, off + 4) == 75 && rb(s, off + 5) == 65 &&
    rb(s, off + 6) == 78 && rb(s, off + 7) == 68 && rb(s, off + 8) == 87 &&
    rb(s, off + 9) == 72 && rb(s, off + 10) == 73 && rb(s, off + 11) == 84 &&
    rb(s, off + 12) == 69) ? 1 : 0)));

// ---------------------------------------------------------------------------
// Exact binary payload bounds verifier (overflow-safe)
// ---------------------------------------------------------------------------
fn check_bin_payload(s:ints) -> ints =
  let err = r(s, 1008) in
  let fmt = r(s, 1002) in
  let wid = r(s, 1003) in
  let hgt = r(s, 1004) in
  let maxv = r(s, 1005) in
  let dep = r(s, 1006) in
  let bps = (fmt == 4) ? 1 : ((maxv <= 255) ? 1 : 2) in
  let hdr_end = r(s, 1010) in
  let blen = r(s, 1000) in
  let plen = blen - hdr_end in
  (err != 0) ? s :
  ((fmt == 1 || fmt == 2 || fmt == 3) ?
    w(w(s, 1022, bps), 1023, plen) :
  let row_bytes = (fmt == 4) ? ((wid + 7) / 8) : wid in
  let mult = (fmt == 4) ? 1 : (dep * bps) in
  let max_h = (1073741823 / row_bytes) / mult in
  (hgt > max_h) ? w(s, 1008, 14) :
  let exp_b = row_bytes * hgt * mult in
  let s1 = w(w(w(s, 1022, bps), 1011, exp_b), 1023, plen) in
  (plen < exp_b) ? w(s1, 1008, 12) :
  ((plen > exp_b) ? w(s1, 1008, 13) : s1));

// ---------------------------------------------------------------------------
// P1..P6 header parser
// ---------------------------------------------------------------------------
fn __l_pnm_hdr_end(s:ints) -> ints =
  let pos = r(s, 1001) in
  let blen = r(s, 1000) in
  let fmt = r(s, 1002) in
  (fmt == 1 || fmt == 2 || fmt == 3) ?
    w(s, 1010, pos) :
  ((pos >= blen || is_ws(rb(s, pos)) == 0) ? w(s, 1008, 12) :
    w(w(s, 1010, pos + 1), 1001, pos + 1));

fn __l_pnm_after_maxval(s:ints) -> ints =
  let ovf = r(s, 1020) in
  let dg = r(s, 1021) in
  let mv = r(s, 1013) in
  (ovf != 0 || dg == 0 || mv < 1 || mv > 65535) ? w(s, 1008, 6) :
  __l_pnm_hdr_end(w(s, 1005, mv));

fn __l_pnm_maxval(s:ints) -> ints =
  let fmt = r(s, 1002) in
  (r(s, 1008) != 0) ? s :
  ((fmt == 1 || fmt == 4) ? __l_pnm_hdr_end(w(s, 1005, 1)) :
  let s1 = skip_ws_comments(s) in
  (r(s1, 1008) != 0) ? s1 : __l_pnm_after_maxval(parse_uint(s1)));

fn __l_pnm_after_height(s:ints) -> ints =
  let ovf = r(s, 1020) in
  let dg = r(s, 1021) in
  let h = r(s, 1013) in
  (ovf != 0 || dg == 0 || h < 1 || h > 16384) ? w(s, 1008, 5) :
  __l_pnm_maxval(w(s, 1004, h));

fn __l_pnm_height(s:ints) -> ints =
  let s1 = skip_ws_comments(s) in
  (r(s1, 1008) != 0) ? s1 : __l_pnm_after_height(parse_uint(s1));

fn __l_pnm_after_width(s:ints) -> ints =
  let ovf = r(s, 1020) in
  let dg = r(s, 1021) in
  let wid = r(s, 1013) in
  (ovf != 0 || dg == 0 || wid < 1 || wid > 16384) ? w(s, 1008, 4) :
  __l_pnm_height(w(s, 1003, wid));

fn parse_pnm(s:ints) -> ints =
  let fmt = r(s, 1002) in
  let dep = (fmt == 3 || fmt == 6) ? 3 : 1 in
  let s1 = skip_ws_comments(w(s, 1006, dep)) in
  (r(s1, 1008) != 0) ? s1 :
  check_bin_payload(__l_pnm_after_width(parse_uint(s1)));

// ---------------------------------------------------------------------------
// P7 PAM header parser
// ---------------------------------------------------------------------------
fn __l_p7_num_commit(s:ints, mask:int, bit:int, lo:int, hi:int, dst:int, err_bad:int) -> ints =
  let ovf = r(s, 1020) in
  let dg = r(s, 1021) in
  let v = r(s, 1013) in
  (ovf != 0 || dg == 0 || v < lo || v > hi) ? w(s, 1008, err_bad) :
  w(w(s, dst, v), 1009, mask + bit);

fn __l_p7_num_after_ws(s:ints, mask:int, bit:int, lo:int, hi:int, dst:int, err_bad:int) -> ints =
  (r(s, 1008) != 0) ? s :
  __l_p7_num_commit(parse_uint(s), mask, bit, lo, hi, dst, err_bad);

fn __l_p7_val_num(s:ints, bit:int, lo:int, hi:int, dst:int, err_bad:int) -> ints =
  let mask = r(s, 1009) in
  ((mask & bit) != 0) ? w(s, 1008, 9) :
  __l_p7_num_after_ws(skip_ws_comments(s), mask, bit, lo, hi, dst, err_bad);

fn __l_p7_tupl_done(s:ints, mask:int) -> ints =
  let off = r(s, 1017) in
  let ln = r(s, 1018) in
  let tt = match_tupltype(s, off, ln) in
  (tt == 0) ? w(s, 1008, 8) :
  w(w(s, 1007, tt), 1009, mask + 16);

fn __l_p7_tupl_after_ws(s:ints, mask:int) -> ints =
  (r(s, 1008) != 0) ? s : __l_p7_tupl_done(scan_tok(s), mask);

fn __l_p7_tupl(s:ints) -> ints =
  let mask = r(s, 1009) in
  ((mask & 16) != 0) ? w(s, 1008, 9) :
  __l_p7_tupl_after_ws(skip_ws_comments(s), mask);

fn __l_p7_dispatch(s:ints) -> ints =
  let off = r(s, 1017) in
  let ln = r(s, 1018) in
  let pos = r(s, 1001) in
  let blen = r(s, 1000) in
  (ln == 0) ? w(s, 1008, 11) :
  ((eq_endhdr(s, off, ln) == 1) ?
    ((pos >= blen || is_ws(rb(s, pos)) == 0) ? w(s, 1008, 11) :
    w(w(w(s, 1010, pos + 1), 1009, r(s, 1009) + 32), 1019, 1)) :
  ((eq_width(s, off, ln) == 1) ? __l_p7_val_num(s, 1, 1, 16384, 1003, 4) :
  ((eq_height(s, off, ln) == 1) ? __l_p7_val_num(s, 2, 1, 16384, 1004, 5) :
  ((eq_depth(s, off, ln) == 1) ? __l_p7_val_num(s, 4, 1, 4, 1006, 7) :
  ((eq_maxval(s, off, ln) == 1) ? __l_p7_val_num(s, 8, 1, 65535, 1005, 6) :
  ((eq_tupltype(s, off, ln) == 1) ? __l_p7_tupl(s) :
  w(s, 1008, 10)))))));

fn p7_line_step(s:ints, i:int, unused:int) -> ints =
  (r(s, 1008) != 0 || r(s, 1019) != 0) ? s :
  let s1 = skip_ws_comments(s) in
  (r(s1, 1008) != 0) ? s1 : __l_p7_dispatch(scan_tok(s1));

fn __l_p7_finalize(s:ints) -> ints =
  (r(s, 1008) != 0) ? s :
  let mask = r(s, 1009) in
  (mask != 63) ? w(s, 1008, 11) : check_bin_payload(s);

fn parse_p7(s:ints) -> ints =
  __l_p7_finalize(iterate(p7_line_step, 12, s, 0));

// ---------------------------------------------------------------------------
// Top-level PNM/PAM entry point
// ---------------------------------------------------------------------------
fn parse_pnm_pam(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 1000, buf_len) in
  (buf_len < 3) ? w(s1, 1008, 1) :
  let c0 = rb(s1, 0) in
  let c1 = rb(s1, 1) in
  let c2 = rb(s1, 2) in
  let fmt = c1 - 48 in
  (c0 != 80 || fmt < 1 || fmt > 7 || is_ws(c2) == 0) ? w(s1, 1008, 1) :
  let s2 = w(w(s1, 1002, fmt), 1001, 2) in
  (fmt == 7) ? parse_p7(s2) : parse_pnm(s2);

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------
// "P6\n2 2\n255\n" (11 bytes) + 12 bytes payload = 23 bytes
fn fix_p6_ok(s:ints) -> ints =
  wb5(wb6(init_region(s), 0, 80, 54, 10, 50, 32, 50), 6, 10, 50, 53, 53, 10);

// "P5\n2 2\n65535\n" (13 bytes) + 8 bytes payload = 21 bytes
fn fix_p5_16_ok(s:ints) -> ints =
  wb1(wb6(wb6(init_region(s), 0, 80, 53, 10, 50, 32, 50), 6, 10, 54, 53, 53, 51, 53), 12, 10);

// "P4\n# c\n9 2\n" (11 bytes) + 4 bytes payload = 15 bytes
fn fix_p4_comment_ok(s:ints) -> ints =
  wb5(wb6(init_region(s), 0, 80, 52, 10, 35, 32, 99), 6, 10, 57, 32, 50, 10);

// "P1\n2 2\n" (7 bytes)
fn fix_p1_ok(s:ints) -> ints =
  wb1(wb6(init_region(s), 0, 80, 49, 10, 50, 32, 50), 6, 10);

// "P2\n2 2\n255\n" (11 bytes)
fn fix_p2_ok(s:ints) -> ints =
  wb5(wb6(init_region(s), 0, 80, 50, 10, 50, 32, 50), 6, 10, 50, 53, 53, 10);

// "P3\n# x\n2 2\n65535\n" (17 bytes)
fn fix_p3_ok(s:ints) -> ints =
  wb6(wb6(wb5(init_region(s), 0, 80, 51, 10, 35, 32), 5, 120, 10, 50, 32, 50, 10), 11, 54, 53, 53, 51, 53, 10);

// "P7\nWIDTH 2\nHEIGHT 2\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n" (65 bytes) + 16 = 81
fn fix_p7_base(s:ints) -> ints =
  let a = wb3(init_region(s), 0, 80, 55, 10) in // P7\n (3)
  let b = wb6(a, 3, 87, 73, 68, 84, 72, 32) in  // WIDTH  (6 -> 9)
  let c = wb2(b, 9, 50, 10) in                  // 2\n (11)
  let d = wb6(c, 11, 72, 69, 73, 71, 72, 84) in // HEIGHT (17)
  let e = wb3(d, 17, 32, 50, 10) in             //  2\n (20)
  let f = wb6(e, 20, 68, 69, 80, 84, 72, 32) in // DEPTH  (26)
  let g = wb2(f, 26, 52, 10) in                 // 4\n (28)
  let h = wb6(g, 28, 77, 65, 88, 86, 65, 76) in // MAXVAL (34)
  let k = wb5(h, 34, 32, 50, 53, 53, 10) in     //  255\n (39)
  wb6(wb3(k, 39, 84, 85, 80), 42, 76, 84, 89, 80, 69, 32); // TUPLTYPE  (48)

fn fix_p7_rgba(s:ints) -> ints =
  let a = wb6(fix_p7_base(s), 48, 82, 71, 66, 95, 65, 76) in
  let b = wb4(a, 54, 80, 72, 65, 10) in // RGB_ALPHA\n (58)
  wb1(wb6(b, 58, 69, 78, 68, 72, 68, 82), 64, 10); // ENDHDR\n (65)

fn fix_p7_rgb(s:ints) -> ints =
  let a = wb4(fix_p7_base(s), 48, 82, 71, 66, 10) in // RGB\n (52)
  wb1(wb6(a, 52, 69, 78, 68, 72, 68, 82), 58, 10); // ENDHDR\n (59) + 16 = 75

fn fix_p7_gray(s:ints) -> ints =
  let a = wb6(fix_p7_base(s), 48, 71, 82, 65, 89, 83, 67) in
  let b = wb4(a, 54, 65, 76, 69, 10) in // GRAYSCALE\n (58)
  wb1(wb6(b, 58, 69, 78, 68, 72, 68, 82), 64, 10); // ENDHDR\n (65) + 16 = 81

fn fix_p7_bw(s:ints) -> ints =
  let a = wb6(fix_p7_base(s), 48, 66, 76, 65, 67, 75, 65) in
  let b = wb6(a, 54, 78, 68, 87, 72, 73, 84) in
  let c = wb2(b, 60, 69, 10) in // BLACKANDWHITE\n (62)
  wb1(wb6(c, 62, 69, 78, 68, 72, 68, 82), 68, 10); // ENDHDR\n (69) + 16 = 85

// "P6\n16385 2\n255\n" (15 bytes)
fn fix_w_bomb(s:ints) -> ints =
  wb6(wb6(wb3(init_region(s), 0, 80, 54, 10), 3, 49, 54, 51, 56, 53, 32), 9, 50, 10, 50, 53, 53, 10);

// "P6\n2 16385\n255\n" (15 bytes)
fn fix_h_bomb(s:ints) -> ints =
  wb6(wb6(wb3(init_region(s), 0, 80, 54, 10), 3, 50, 32, 49, 54, 51, 56), 9, 53, 10, 50, 53, 53, 10);

// "P6\n2 2\n65536\n" (13 bytes)
fn fix_mv_high(s:ints) -> ints =
  wb1(wb6(wb6(init_region(s), 0, 80, 54, 10, 50, 32, 50), 6, 10, 54, 53, 53, 51, 54), 12, 10);

// "P7\nWIDTH 2\nWIDTH 2\n" (19 bytes)
fn fix_p7_dup(s:ints) -> ints =
  let a = wb6(wb3(init_region(s), 0, 80, 55, 10), 3, 87, 73, 68, 84, 72, 32) in
  let b = wb2(a, 9, 50, 10) in
  wb2(wb6(b, 11, 87, 73, 68, 84, 72, 32), 17, 50, 10);

// "P7\nWIDTH 2\nHEIGHT 2\nDEPTH 4\nMAXVAL 255\nTUPLTYPE CMYK\nENDHDR\n" (60 bytes)
fn fix_p7_bad_tupl(s:ints) -> ints =
  let a = wb5(fix_p7_base(s), 48, 67, 77, 89, 75, 10) in // CMYK\n (53)
  wb1(wb6(a, 53, 69, 78, 68, 72, 68, 82), 59, 10);

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_8(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 1008), 0)),
    2, eq(r(s, 1002), 6)),
    3, eq(r(s, 1003), 2)),
    4, eq(r(s, 1004), 2)),
    5, eq(r(s, 1005), 255)),
    6, eq(r(s, 1022), 1)),
    7, eq(r(s, 1010), 11)),
    8, eq(r(s, 1011), 12));
fn run_c1_8(s:ints) -> ints = __l_c1_8(parse_pnm_pam(fix_p6_ok(s), 23));

fn __l_c9_12(s:ints) -> ints =
  rec(rec(rec(rec(s,
    9, eq(r(s, 1008), 0)),
    10, eq(r(s, 1002), 5)),
    11, eq(r(s, 1022), 2)),
    12, eq(r(s, 1011), 8));
fn run_c9_12(s:ints) -> ints = __l_c9_12(parse_pnm_pam(fix_p5_16_ok(s), 21));

fn __l_c13_15(s:ints) -> ints =
  rec(rec(rec(s,
    13, eq(r(s, 1008), 0)),
    14, eq(r(s, 1012), 1)),
    15, eq(r(s, 1011), 4));
fn run_c13_15(s:ints) -> ints = __l_c13_15(parse_pnm_pam(fix_p4_comment_ok(s), 15));

fn __l_c16(s:ints) -> ints = rec(s, 16, (r(s, 1008) == 0 && r(s, 1002) == 1) ? 1 : 0);
fn run_c16(s:ints) -> ints = __l_c16(parse_pnm_pam(fix_p1_ok(s), 7));

fn __l_c17(s:ints) -> ints = rec(s, 17, (r(s, 1008) == 0 && r(s, 1002) == 2) ? 1 : 0);
fn run_c17(s:ints) -> ints = __l_c17(parse_pnm_pam(fix_p2_ok(s), 11));

fn __l_c18_19(s:ints) -> ints =
  rec(rec(s, 18, eq(r(s, 1008), 0)), 19, eq(r(s, 1012), 1));
fn run_c18_19(s:ints) -> ints = __l_c18_19(parse_pnm_pam(fix_p3_ok(s), 17));

fn __l_c20_24(s:ints) -> ints =
  rec(rec(rec(rec(rec(s,
    20, eq(r(s, 1008), 0)),
    21, eq(r(s, 1002), 7)),
    22, eq(r(s, 1006), 4)),
    23, eq(r(s, 1007), 4)),
    24, eq(r(s, 1011), 16));
fn run_c20_24(s:ints) -> ints = __l_c20_24(parse_pnm_pam(fix_p7_rgba(s), 81));

fn __l_c25(s:ints) -> ints = rec(s, 25, (r(s, 1008) == 0 && r(s, 1007) == 1) ? 1 : 0);
fn run_c25(s:ints) -> ints = __l_c25(parse_pnm_pam(fix_p7_bw(s), 85));

fn __l_c26(s:ints) -> ints = rec(s, 26, (r(s, 1008) == 0 && r(s, 1007) == 2) ? 1 : 0);
fn run_c26(s:ints) -> ints = __l_c26(parse_pnm_pam(fix_p7_gray(s), 81));

fn __l_c27(s:ints) -> ints = rec(s, 27, (r(s, 1008) == 0 && r(s, 1007) == 3) ? 1 : 0);
fn run_c27(s:ints) -> ints = __l_c27(parse_pnm_pam(fix_p7_rgb(s), 75));

// Negative guards 28..42
fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1008), 1));
fn run_c28(s:ints) -> ints = __l_c28(parse_pnm_pam(w(fix_p6_ok(s), 0, 88), 23));

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1008), 1));
fn run_c29(s:ints) -> ints = __l_c29(parse_pnm_pam(w(fix_p6_ok(s), 1, 48), 23));

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1008), 1));
fn run_c30(s:ints) -> ints = __l_c30(parse_pnm_pam(w(fix_p6_ok(s), 1, 56), 23));

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1008), 2));
fn run_c31(s:ints) -> ints = __l_c31(parse_pnm_pam(w(fix_p4_comment_ok(s), 5, 0), 15));

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1008), 2));
fn run_c32(s:ints) -> ints = __l_c32(parse_pnm_pam(w(fix_p4_comment_ok(s), 5, 7), 15));

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1008), 4));
fn run_c33(s:ints) -> ints = __l_c33(parse_pnm_pam(w(fix_p6_ok(s), 3, 48), 23));

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1008), 4));
fn run_c34(s:ints) -> ints = __l_c34(parse_pnm_pam(fix_w_bomb(s), 15));

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1008), 5));
fn run_c35(s:ints) -> ints = __l_c35(parse_pnm_pam(fix_h_bomb(s), 15));

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1008), 6));
fn run_c36(s:ints) -> ints = __l_c36(parse_pnm_pam(wb3(fix_p6_ok(s), 7, 48, 32, 32), 23));

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1008), 6));
fn run_c37(s:ints) -> ints = __l_c37(parse_pnm_pam(fix_mv_high(s), 13));

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1008), 7));
fn run_c38(s:ints) -> ints = __l_c38(parse_pnm_pam(w(fix_p7_rgba(s), 26, 53), 81));

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1008), 8));
fn run_c39(s:ints) -> ints = __l_c39(parse_pnm_pam(fix_p7_bad_tupl(s), 76));

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1008), 9));
fn run_c40(s:ints) -> ints = __l_c40(parse_pnm_pam(fix_p7_dup(s), 19));

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1008), 12));
fn run_c41(s:ints) -> ints = __l_c41(parse_pnm_pam(fix_p6_ok(s), 22));

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1008), 13));
fn run_c42(s:ints) -> ints = __l_c42(parse_pnm_pam(fix_p6_ok(s), 24));

// Summary writer
fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 1029) in
  (ok == 1) ? w(s, 1029, cur + 1) : w(s, 1030, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 1029) in
  let last_fail = r(s, 1030) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 1347308855); // "PNM7"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 1029, 0), 1030, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c20_24(run_c18_19(run_c17(run_c16(run_c13_15(run_c9_12(run_c1_8(s)))))));
fn run_p2(s:ints) -> ints =
  run_c32(run_c31(run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(s))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(s))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
