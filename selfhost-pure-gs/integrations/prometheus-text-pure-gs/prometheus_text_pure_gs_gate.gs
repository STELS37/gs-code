// Pure-GS zero-libc strict Prometheus Exposition 0.0.4 / OpenMetrics 1.0.0
// text format parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Character classes
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_metric_start(c:int) -> int = (is_alpha(c) == 1 || c == 95 || c == 58) ? 1 : 0;
fn is_metric_cont(c:int) -> int = (is_alnum(c) == 1 || c == 95 || c == 58) ? 1 : 0;
fn is_label_start(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
fn is_label_cont(c:int) -> int = (is_alnum(c) == 1 || c == 95) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10) || c == 127) ? 1 : 0;

// State slots:
//  0: mode (0..25 parser, 26 = CASE_DONE, 27 = LOAD_CASE, 28 = ALL_DONE)
//  1: pos
//  2: end
//  3: openmetrics (0/1)
//  4: sample_cap
//  5: line_cap
//  6: samples
//  7: lines
//  8: saw_eof
//  9: err (0=OK, 1..20)
// 10: lbl_count
// 11: lbl_cur_off
// 12: lbl_cur_len
// 13: meta_kind (1=HELP, 2=TYPE, 3=UNIT)
// 14: meta_name_off
// 15: meta_name_len
// 16: cur_tok_off
// 17: cur_tok_len
// 18: type_cnt
// 19: line_len
// 20: line_len_cap (256)
// 21: flt_st (0=init, 1=int, 2=after_dot, 3=frac, 4=after_e, 5=after_e_sign, 6=exp_dig, 7=bad)
// 22: flt_digits
// 23: flt_exp_digits
// 24: ts_digits
// 25: cur_case_id
// 26: unused
// 27: unused
// 28: unused
// 29: unused
//
// 100..115: lbl_off[0..15]
// 116..131: lbl_len[0..15]
// 200..215: type_name_off[0..15]
// 216..231: type_name_len[0..15]
// 232..247: type_code[0..15]
// 2000..2999: input buffer

fn fail(s:ints, code:int) -> ints =
  w(w(s, 9, code), 0, 26);

fn adv_only(s:ints) -> ints =
  w(s, 1, r(s, 1) + 1);

// Non-iterative slice equality (for short metric/label names up to 16 chars)
fn eq_at(s:ints, a:int, b:int, i:int, l:int) -> int =
  (i >= l) ? 1 : (r(s, 2000 + a + i) == r(s, 2000 + b + i)) ? 1 : 0;

fn eq_slice_16(s:ints, a:int, al:int, b:int, bl:int) -> int =
  (al != bl || al > 16) ? 0
  : (eq_at(s, a, b, 0, al) == 1
     && eq_at(s, a, b, 1, al) == 1
     && eq_at(s, a, b, 2, al) == 1
     && eq_at(s, a, b, 3, al) == 1
     && eq_at(s, a, b, 4, al) == 1
     && eq_at(s, a, b, 5, al) == 1
     && eq_at(s, a, b, 6, al) == 1
     && eq_at(s, a, b, 7, al) == 1
     && eq_at(s, a, b, 8, al) == 1
     && eq_at(s, a, b, 9, al) == 1
     && eq_at(s, a, b, 10, al) == 1
     && eq_at(s, a, b, 11, al) == 1
     && eq_at(s, a, b, 12, al) == 1
     && eq_at(s, a, b, 13, al) == 1
     && eq_at(s, a, b, 14, al) == 1
     && eq_at(s, a, b, 15, al) == 1) ? 1 : 0;

fn eq3(s:ints, o:int, l:int, a:int, b:int, c:int) -> int =
  (l == 3 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c) ? 1 : 0;
fn eq4(s:ints, o:int, l:int, a:int, b:int, c:int, d:int) -> int =
  (l == 4 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d) ? 1 : 0;
fn eq5(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (l == 5 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d && r(s, 2000 + o + 4) == e) ? 1 : 0;
fn eq7(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (l == 7 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d && r(s, 2000 + o + 4) == e && r(s, 2000 + o + 5) == f && r(s, 2000 + o + 6) == g) ? 1 : 0;
fn eq9(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int) -> int =
  (l == 9 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d && r(s, 2000 + o + 4) == e && r(s, 2000 + o + 5) == f && r(s, 2000 + o + 6) == g && r(s, 2000 + o + 7) == h && r(s, 2000 + o + 8) == k) ? 1 : 0;

// Unrolled duplicate-label check over 0..15
fn lbl_hit(s:ints, i:int, n:int, o:int, l:int) -> int =
  (i < n && eq_slice_16(s, r(s, 100 + i), r(s, 116 + i), o, l) == 1) ? 1 : 0;

fn has_dup_lbl(s:ints) -> int =
  let n = r(s, 10) in
  let o = r(s, 11) in
  let l = r(s, 12) in
  (lbl_hit(s, 0, n, o, l) == 1 || lbl_hit(s, 1, n, o, l) == 1
   || lbl_hit(s, 2, n, o, l) == 1 || lbl_hit(s, 3, n, o, l) == 1
   || lbl_hit(s, 4, n, o, l) == 1 || lbl_hit(s, 5, n, o, l) == 1
   || lbl_hit(s, 6, n, o, l) == 1 || lbl_hit(s, 7, n, o, l) == 1
   || lbl_hit(s, 8, n, o, l) == 1 || lbl_hit(s, 9, n, o, l) == 1
   || lbl_hit(s, 10, n, o, l) == 1 || lbl_hit(s, 11, n, o, l) == 1
   || lbl_hit(s, 12, n, o, l) == 1 || lbl_hit(s, 13, n, o, l) == 1
   || lbl_hit(s, 14, n, o, l) == 1 || lbl_hit(s, 15, n, o, l) == 1) ? 1 : 0;

fn commit_label_key(s:ints, next_mode:int) -> ints =
  let dup = has_dup_lbl(s) in
  let cnt = r(s, 10) in
  (dup == 1) ? fail(s, 6)
  : (cnt >= 16) ? fail(s, 7)
  : w(w(w(w(s, 100 + cnt, r(s, 11)), 116 + cnt, r(s, 12)), 10, cnt + 1), 0, next_mode);

// Unrolled # TYPE allowlist & conflict check over 0..15
fn classify_type(s:ints, o:int, l:int) -> int =
  (eq7(s, o, l, 99, 111, 117, 110, 116, 101, 114) == 1) ? 1
  : (eq5(s, o, l, 103, 97, 117, 103, 101) == 1) ? 2
  : (eq9(s, o, l, 104, 105, 115, 116, 111, 103, 114, 97, 109) == 1) ? 3
  : (eq7(s, o, l, 115, 117, 109, 109, 97, 114, 121) == 1) ? 4
  : (eq7(s, o, l, 117, 110, 116, 121, 112, 101, 100) == 1) ? 5
  : 0;

fn type_slot_code(s:ints, i:int, n:int, o:int, l:int) -> int =
  (i < n && eq_slice_16(s, r(s, 200 + i), r(s, 216 + i), o, l) == 1) ? r(s, 232 + i) : 0;

fn find_type_code(s:ints) -> int =
  let n = r(s, 18) in
  let o = r(s, 14) in
  let l = r(s, 15) in
  let a = type_slot_code(s, 0, n, o, l) + type_slot_code(s, 1, n, o, l) + type_slot_code(s, 2, n, o, l) + type_slot_code(s, 3, n, o, l) in
  let b = type_slot_code(s, 4, n, o, l) + type_slot_code(s, 5, n, o, l) + type_slot_code(s, 6, n, o, l) + type_slot_code(s, 7, n, o, l) in
  let c = type_slot_code(s, 8, n, o, l) + type_slot_code(s, 9, n, o, l) + type_slot_code(s, 10, n, o, l) + type_slot_code(s, 11, n, o, l) in
  let d = type_slot_code(s, 12, n, o, l) + type_slot_code(s, 13, n, o, l) + type_slot_code(s, 14, n, o, l) + type_slot_code(s, 15, n, o, l) in
  a + b + c + d;

fn inc_line(s:ints) -> ints =
  let nl = r(s, 7) + 1 in
  (nl > r(s, 5)) ? fail(s, 15) : w(w(s, 7, nl), 19, 0);

fn inc_sample(s:ints) -> ints =
  let ns = r(s, 6) + 1 in
  (ns > r(s, 4)) ? fail(s, 14) : w(s, 6, ns);

fn finish_sample_nl(s:ints) -> ints =
  let ns = r(s, 6) + 1 in
  let nl = r(s, 7) + 1 in
  (ns > r(s, 4)) ? fail(s, 14)
  : (nl > r(s, 5)) ? fail(s, 15)
  : w(w(w(w(s, 6, ns), 7, nl), 19, 0), 0, 0);

fn commit_type_decl(s:ints, next_mode:int, is_nl:int) -> ints =
  let code = classify_type(s, r(s, 16), r(s, 17)) in
  let existing = find_type_code(s) in
  let tc = r(s, 18) in
  (code == 0) ? fail(s, 10)
  : (existing != 0 && existing != code) ? fail(s, 11)
  : (existing == code) ? ((is_nl == 1) ? inc_line(w(s, 0, 0)) : w(s, 0, next_mode))
  : (tc >= 16) ? ((is_nl == 1) ? inc_line(w(s, 0, 0)) : w(s, 0, next_mode))
  : (is_nl == 1) ? inc_line(w(w(w(w(w(s, 200 + tc, r(s, 14)), 216 + tc, r(s, 15)), 232 + tc, code), 18, tc + 1), 0, 0))
  : w(w(w(w(w(s, 200 + tc, r(s, 14)), 216 + tc, r(s, 15)), 232 + tc, code), 18, tc + 1), 0, next_mode);

// Inline float FSM (O(1) per byte, zero inner loops!)
fn is_special_float(s:ints, o:int, l:int) -> int =
  (eq3(s, o, l, 78, 97, 78) == 1) ? 1
  : (eq3(s, o, l, 73, 110, 102) == 1) ? 1
  : (eq4(s, o, l, 43, 73, 110, 102) == 1) ? 1
  : (eq4(s, o, l, 45, 73, 110, 102) == 1) ? 1
  : 0;

fn flt_feed_char(s:ints, c:int) -> ints =
  let st = r(s, 21) in
  (st == 0) ? (
    (c == 43 || c == 45) ? w(s, 21, 1)
    : (is_digit(c) == 1) ? w(w(s, 21, 1), 22, r(s, 22) + 1)
    : (c == 46) ? w(s, 21, 2)
    : w(s, 21, 7)
  ) : (st == 1) ? (
    (is_digit(c) == 1) ? w(s, 22, r(s, 22) + 1)
    : (c == 46) ? w(s, 21, 2)
    : (c == 101 || c == 69) ? ((r(s, 22) > 0) ? w(s, 21, 4) : w(s, 21, 7))
    : w(s, 21, 7)
  ) : (st == 2) ? (
    (is_digit(c) == 1) ? w(w(s, 21, 3), 22, r(s, 22) + 1)
    : (c == 101 || c == 69) ? ((r(s, 22) > 0) ? w(s, 21, 4) : w(s, 21, 7))
    : w(s, 21, 7)
  ) : (st == 3) ? (
    (is_digit(c) == 1) ? w(s, 22, r(s, 22) + 1)
    : (c == 101 || c == 69) ? w(s, 21, 4)
    : w(s, 21, 7)
  ) : (st == 4) ? (
    (c == 43 || c == 45) ? w(s, 21, 5)
    : (is_digit(c) == 1) ? w(w(s, 21, 6), 23, r(s, 23) + 1)
    : w(s, 21, 7)
  ) : (st == 5) ? (
    (is_digit(c) == 1) ? w(w(s, 21, 6), 23, r(s, 23) + 1)
    : w(s, 21, 7)
  ) : (st == 6) ? (
    (is_digit(c) == 1) ? w(s, 23, r(s, 23) + 1)
    : w(s, 21, 7)
  ) : w(s, 21, 7);

fn flt_is_ok(s:ints) -> int =
  (is_special_float(s, r(s, 16), r(s, 17)) == 1) ? 1
  : let st = r(s, 21) in
    let d = r(s, 22) in
    let ed = r(s, 23) in
    (r(s, 17) <= 0 || st == 7 || d == 0) ? 0
    : (st == 4 || st == 5) ? 0
    : (st == 6 && ed == 0) ? 0
    : 1;

fn finish_val_tok(s:ints, next_mode:int, is_nl:int) -> ints =
  (flt_is_ok(s) == 0) ? fail(s, 8)
  : (is_nl == 1) ? finish_sample_nl(s)
  : w(s, 0, next_mode);

// Metadata keyword classification after "# "
fn __l_meta_key_fin(s:ints, c:int) -> ints =
  let o = r(s, 16) in
  let l = r(s, 17) in
  (eq3(s, o, l, 69, 79, 70) == 1) ? (
    (c == 10) ? inc_line(w(w(s, 8, 1), 0, 25))
    : (is_ws(c) == 1) ? w(w(s, 8, 1), 0, 25)
    : fail(s, 18)
  ) : (eq4(s, o, l, 72, 69, 76, 80) == 1) ? (
    (c == 32) ? w(w(s, 13, 1), 0, 18) : fail(s, 20)
  ) : (eq4(s, o, l, 84, 89, 80, 69) == 1) ? (
    (c == 32) ? w(w(s, 13, 2), 0, 18) : fail(s, 20)
  ) : (eq4(s, o, l, 85, 78, 73, 84) == 1) ? (
    (c == 32) ? w(w(s, 13, 3), 0, 18) : fail(s, 20)
  ) : (
    (c == 10) ? inc_line(w(s, 0, 0)) : w(s, 0, 16)
  );

// Single-character dispatch helpers (strictly linear)
fn step_line_start(s:ints, c:int) -> ints =
  (c == 10) ? inc_line(s)
  : (is_ws(c) == 1) ? s
  : (c == 35) ? w(s, 0, 15)
  : (is_metric_start(c) == 1) ? w(w(w(w(s, 0, 1), 16, r(s, 1)), 17, 1), 10, 0)
  : fail(s, 2);

fn step_metric_name(s:ints, c:int) -> ints =
  (is_metric_cont(c) == 1) ? w(s, 17, r(s, 17) + 1)
  : (c == 123) ? w(s, 0, 3)
  : (is_ws(c) == 1) ? w(s, 0, 10)
  : (c == 10) ? fail(s, 8)
  : fail(s, 2);

fn step_lbl_pre_key(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 125) ? w(s, 0, 2)
  : (is_label_start(c) == 1) ? w(w(w(s, 0, 4), 11, r(s, 1)), 12, 1)
  : fail(s, 3);

fn step_lbl_key(s:ints, c:int) -> ints =
  (is_label_cont(c) == 1) ? w(s, 12, r(s, 12) + 1)
  : (c == 61) ? commit_label_key(s, 6)
  : (is_ws(c) == 1) ? commit_label_key(s, 5)
  : fail(s, 3);

fn step_lbl_after_key(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 61) ? w(s, 0, 6)
  : fail(s, 4);

fn step_lbl_after_eq(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 34) ? w(s, 0, 7)
  : fail(s, 4);

fn step_lbl_val(s:ints, c:int) -> ints =
  (c == 34) ? w(s, 0, 9)
  : (c == 92) ? w(s, 0, 8)
  : (c == 10) ? fail(s, 4)
  : s;

fn step_lbl_val_esc(s:ints, c:int) -> ints =
  (c == 92 || c == 34 || c == 110) ? w(s, 0, 7)
  : fail(s, 5);

fn step_lbl_after_val(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 44) ? w(s, 0, 3)
  : (c == 125) ? w(s, 0, 2)
  : fail(s, 4);

fn step_after_rbrace(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? w(s, 0, 10)
  : fail(s, 18);

fn step_val_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 10) ? fail(s, 8)
  : flt_feed_char(w(w(w(w(w(w(s, 0, 11), 16, r(s, 1)), 17, 1), 21, 0), 22, 0), 23, 0), c);

fn step_val_body(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? finish_val_tok(s, 12, 0)
  : (c == 10) ? finish_val_tok(s, 0, 1)
  : flt_feed_char(w(s, 17, r(s, 17) + 1), c);

fn step_ts_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 10) ? finish_sample_nl(s)
  : (is_digit(c) == 1) ? w(w(s, 0, 13), 24, 1)
  : fail(s, 9);

fn step_ts_body(s:ints, c:int) -> ints =
  (is_digit(c) == 1) ? ((r(s, 24) >= 13) ? fail(s, 9) : w(s, 24, r(s, 24) + 1))
  : (is_ws(c) == 1) ? w(s, 0, 14)
  : (c == 10) ? finish_sample_nl(s)
  : fail(s, 9);

fn step_after_ts(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 10) ? finish_sample_nl(s)
  : fail(s, 18);

fn step_comment_start(s:ints, c:int) -> ints =
  (c == 10) ? inc_line(w(s, 0, 0))
  : (c == 32) ? w(w(w(s, 0, 17), 16, r(s, 1) + 1), 17, 0)
  : w(s, 0, 16);

fn step_comment_skip(s:ints, c:int) -> ints =
  (c == 10) ? inc_line(w(s, 0, 0)) : s;

fn step_meta_key(s:ints, c:int) -> ints =
  (is_alpha(c) == 1) ? w(s, 17, r(s, 17) + 1)
  : __l_meta_key_fin(s, c);

fn step_meta_pre_name(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (is_metric_start(c) == 1) ? w(w(w(s, 0, 19), 14, r(s, 1)), 15, 1)
  : fail(s, 20);

fn step_meta_name(s:ints, c:int) -> ints =
  (is_metric_cont(c) == 1) ? w(s, 15, r(s, 15) + 1)
  : (is_ws(c) == 1) ? (
    (r(s, 13) == 1) ? w(s, 0, 21)
    : (r(s, 13) == 2) ? w(s, 0, 20)
    : (r(s, 13) == 3) ? w(s, 0, 20)
    : fail(s, 20)
  ) : fail(s, 20);

fn step_meta_pre_arg(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 10) ? ((r(s, 13) == 2) ? fail(s, 10) : fail(s, 17))
  : (r(s, 13) == 2) ? w(w(w(s, 0, 22), 16, r(s, 1)), 17, 1)
  : (r(s, 13) == 3) ? w(w(w(s, 0, 23), 16, r(s, 1)), 17, 1)
  : fail(s, 20);

fn step_meta_type_val(s:ints, c:int) -> ints =
  (is_alpha(c) == 1) ? w(s, 17, r(s, 17) + 1)
  : (c == 10) ? commit_type_decl(s, 0, 1)
  : (is_ws(c) == 1) ? commit_type_decl(s, 24, 0)
  : fail(s, 10);

fn step_meta_unit_val(s:ints, c:int) -> ints =
  (is_alnum(c) == 1 || c == 95) ? w(s, 17, r(s, 17) + 1)
  : (c == 10) ? inc_line(w(s, 0, 0))
  : (is_ws(c) == 1) ? w(s, 0, 24)
  : fail(s, 17);

fn step_meta_after_arg(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 10) ? inc_line(w(s, 0, 0))
  : fail(s, 18);

fn step_after_eof(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 10) ? s
  : fail(s, 13);

fn dispatch_char(s:ints, m:int, c:int) -> ints =
  (m == 0) ? step_line_start(s, c)
  : (m == 1) ? step_metric_name(s, c)
  : (m == 2) ? step_after_rbrace(s, c)
  : (m == 3) ? step_lbl_pre_key(s, c)
  : (m == 4) ? step_lbl_key(s, c)
  : (m == 5) ? step_lbl_after_key(s, c)
  : (m == 6) ? step_lbl_after_eq(s, c)
  : (m == 7) ? step_lbl_val(s, c)
  : (m == 8) ? step_lbl_val_esc(s, c)
  : (m == 9) ? step_lbl_after_val(s, c)
  : (m == 10) ? step_val_start(s, c)
  : (m == 11) ? step_val_body(s, c)
  : (m == 12) ? step_ts_start(s, c)
  : (m == 13) ? step_ts_body(s, c)
  : (m == 14) ? step_after_ts(s, c)
  : (m == 15) ? step_comment_start(s, c)
  : (m == 16) ? step_comment_skip(s, c)
  : (m == 17) ? step_meta_key(s, c)
  : (m == 18) ? step_meta_pre_name(s, c)
  : (m == 19) ? step_meta_name(s, c)
  : (m == 20) ? step_meta_pre_arg(s, c)
  : (m == 21) ? step_comment_skip(s, c)
  : (m == 22) ? step_meta_type_val(s, c)
  : (m == 23) ? step_meta_unit_val(s, c)
  : (m == 24) ? step_meta_after_arg(s, c)
  : (m == 25) ? step_after_eof(s, c)
  : s;

fn finish_eof(s:ints) -> ints =
  let m = r(s, 0) in
  let om = r(s, 3) in
  let saw = r(s, 8) in
  (m == 11) ? (
    (flt_is_ok(s) == 0) ? fail(s, 8)
    : (om == 1 && saw == 0) ? fail(s, 12)
    : w(inc_sample(s), 0, 26)
  ) : (m == 13 || m == 14) ? (
    (om == 1 && saw == 0) ? fail(s, 12) : w(inc_sample(s), 0, 26)
  ) : (m == 17) ? (
    (eq3(s, r(s, 16), r(s, 17), 69, 79, 70) == 1) ? w(w(s, 8, 1), 0, 26)
    : (om == 1) ? fail(s, 12) : w(s, 0, 26)
  ) : (m == 22) ? (
    (om == 1 && saw == 0) ? fail(commit_type_decl(s, 26, 0), 12)
    : commit_type_decl(s, 26, 0)
  ) : (m == 1 || m == 2 || m == 3 || m == 4 || m == 5 || m == 6 || m == 7 || m == 8 || m == 9 || m == 10 || m == 18 || m == 19 || m == 20) ? fail(s, 19)
  : (om == 1 && saw == 0) ? fail(s, 12)
  : w(s, 0, 26);

fn __l_step_adv(s:ints) -> ints =
  (r(s, 9) != 0 || r(s, 0) == 26) ? s : adv_only(s);

// Byte writers for fixtures
fn b8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put8(s, 2000 + o, a, b, c, d, e, f, g, h);
fn b4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  put4(s, 2000 + o, a, b, c, d);
fn b1(s:ints, o:int, a:int) -> ints = w(s, 2000 + o, a);
fn b2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, 2000 + o, a), 2000 + o + 1, b);
fn b3(s:ints, o:int, a:int, b:int, c:int) -> ints = w(w(w(s, 2000 + o, a), 2000 + o + 1, b), 2000 + o + 2, c);

fn w_type_f(s:ints) -> ints =
  b1(b8(s, 0, 35, 32, 84, 89, 80, 69, 32, 102), 8, 32);

fn w_lbl_pair(s:ints, idx:int, sep:int) -> ints =
  put4(w(w(s, 2000 + 2 + idx * 6 + 4, 34), 2000 + 2 + idx * 6 + 5, sep), 2000 + 2 + idx * 6, 97 + idx, 61, 34, 49);

fn w_17lbl(s:ints) -> ints =
  let s1 = b2(s, 0, 109, 123) in
  let s2 = w_lbl_pair(w_lbl_pair(w_lbl_pair(w_lbl_pair(s1, 0, 44), 1, 44), 2, 44), 3, 44) in
  let s3 = w_lbl_pair(w_lbl_pair(w_lbl_pair(w_lbl_pair(s2, 4, 44), 5, 44), 6, 44), 7, 44) in
  let s4 = w_lbl_pair(w_lbl_pair(w_lbl_pair(w_lbl_pair(s3, 8, 44), 9, 44), 10, 44), 11, 44) in
  let s5 = w_lbl_pair(w_lbl_pair(w_lbl_pair(w_lbl_pair(s4, 12, 44), 13, 44), 14, 44), 15, 44) in
  b3(w_lbl_pair(s5, 16, 125), 104, 32, 49, 10);

fn lc00(s:ints) -> ints = b4(b8(s, 0, 104, 116, 116, 112, 95, 114, 101, 113), 8, 32, 52, 50, 10);
fn lc01(s:ints) -> ints = b8(b8(s, 0, 115, 118, 99, 58, 104, 116, 116, 112), 8, 58, 114, 32, 51, 46, 49, 52, 10);
fn lc02(s:ints) -> ints = b4(b8(b8(s, 0, 114, 123, 109, 61, 34, 71, 69, 84), 8, 34, 44, 99, 61, 34, 50, 34, 125), 16, 32, 49, 48, 10);
fn lc03(s:ints) -> ints = b4(b8(s, 0, 114, 123, 97, 61, 34, 49, 34, 44), 8, 125, 32, 53, 10);
fn lc04(s:ints) -> ints = b4(b8(b8(s, 0, 109, 123, 107, 61, 34, 97, 92, 92), 8, 98, 92, 34, 99, 92, 110, 100, 34), 16, 125, 32, 49, 10);
fn lc05(s:ints) -> ints = b3(b4(s, 0, 117, 112, 123, 125), 4, 32, 49, 10);
fn lc06(s:ints) -> ints = b2(b8(b8(s, 0, 98, 123, 108, 101, 61, 34, 43, 73), 8, 110, 102, 34, 125, 32, 43, 73, 110), 16, 102, 10);
fn lc07(s:ints) -> ints = b3(b4(s, 0, 116, 32, 45, 73), 4, 110, 102, 10);
fn lc08(s:ints) -> ints = b2(b4(s, 0, 114, 32, 78, 97), 4, 78, 10);
fn lc09(s:ints) -> ints = b2(b8(s, 0, 108, 32, 49, 46, 50, 53, 101, 45), 8, 51, 10);
fn lc10(s:ints) -> ints = b3(b4(b8(s, 0, 117, 32, 49, 32, 49, 55, 48, 48), 8, 48, 48, 48, 48), 12, 48, 48, 10);
fn lc11(s:ints) -> ints = b3(b4(s, 0, 100, 32, 45, 48), 4, 46, 53, 10);
fn lc12(s:ints) -> ints = b1(b4(s, 0, 102, 32, 46, 53), 4, 10);
fn lc13(s:ints) -> ints = b1(b4(s, 0, 119, 32, 53, 46), 4, 10);
fn lc14(s:ints) -> ints = b1(b4(b8(s, 0, 35, 32, 99, 10, 10, 97, 32, 49), 8, 10, 98, 32, 50), 12, 10);
fn lc15(s:ints) -> ints = b2(b8(s, 0, 115, 32, 43, 50, 46, 53, 69, 43), 8, 52, 10);

fn lc16(s:ints) -> ints = b8(b8(b8(b8(s, 0, 35, 32, 72, 69, 76, 80, 32, 102), 8, 32, 100, 10, 35, 32, 84, 89, 80), 16, 69, 32, 102, 32, 99, 111, 117, 110), 24, 116, 101, 114, 10, 102, 32, 49, 10);
fn lc17(s:ints) -> ints = b2(b4(w_type_f(s), 9, 103, 97, 117, 103), 13, 101, 10);
fn lc18(s:ints) -> ints = b2(b8(w_type_f(s), 9, 104, 105, 115, 116, 111, 103, 114, 97), 17, 109, 10);
fn lc19(s:ints) -> ints = b8(w_type_f(s), 9, 115, 117, 109, 109, 97, 114, 121, 10);
fn lc20(s:ints) -> ints = b8(w_type_f(s), 9, 117, 110, 116, 121, 112, 101, 100, 10);
fn lc21(s:ints) -> ints = b1(b4(b8(s, 0, 35, 32, 85, 78, 73, 84, 32, 102), 8, 32, 115, 101, 99), 12, 10);
fn lc22(s:ints) -> ints = b2(b4(b8(b8(b8(s, 0, 35, 32, 84, 89, 80, 69, 32, 102), 8, 32, 103, 97, 117, 103, 101, 10, 35), 16, 32, 84, 89, 80, 69, 32, 102, 32), 24, 103, 97, 117, 103), 28, 101, 10);
fn lc23(s:ints) -> ints = b2(b8(s, 0, 97, 32, 49, 10, 35, 32, 69, 79), 8, 70, 10);
fn lc24(s:ints) -> ints = b2(b4(w_type_f(s), 9, 98, 111, 103, 117), 13, 115, 10);
fn lc25(s:ints) -> ints = b8(b8(b8(b8(s, 0, 35, 32, 84, 89, 80, 69, 32, 102), 8, 32, 103, 97, 117, 103, 101, 10, 35), 16, 32, 84, 89, 80, 69, 32, 102, 32), 24, 99, 111, 117, 110, 116, 101, 114, 10);
fn lc26(s:ints) -> ints = b4(s, 0, 97, 32, 49, 10);
fn lc27(s:ints) -> ints = b2(b8(s, 0, 35, 32, 69, 79, 70, 10, 97, 32), 8, 49, 10);

fn lc28(s:ints) -> ints = b3(b4(b8(b8(s, 0, 109, 123, 97, 61, 34, 49, 34, 44), 8, 98, 61, 34, 50, 34, 44, 97, 61), 16, 34, 51, 34, 125), 20, 32, 49, 10);
fn lc29(s:ints) -> ints = w_17lbl(s);
fn lc30(s:ints) -> ints = b4(b8(s, 0, 97, 32, 49, 10, 98, 32, 50, 10), 8, 99, 32, 51, 10);
fn lc31(s:ints) -> ints = b8(b8(s, 0, 97, 32, 49, 10, 98, 32, 50, 10), 8, 99, 32, 51, 10, 100, 32, 52, 10);
fn lc32(s:ints) -> ints = b2(b4(s, 0, 117, 112, 32, 49), 4, 13, 10);
fn lc33(s:ints) -> ints = b2(b4(s, 0, 117, 112, 1, 32), 4, 49, 10);
fn lc34(s:ints) -> ints = b3(b4(s, 0, 57, 98, 97, 100), 4, 32, 49, 10);
fn lc35(s:ints) -> ints = b1(b4(b8(s, 0, 109, 123, 97, 58, 98, 61, 34, 49), 8, 34, 125, 32, 49), 12, 10);
fn lc36(s:ints) -> ints = b2(b4(b8(s, 0, 109, 123, 97, 61, 34, 120, 92, 116), 8, 121, 34, 125, 32), 12, 49, 10);
fn lc37(s:ints) -> ints = b4(b8(s, 0, 109, 123, 97, 61, 34, 117, 110, 116), 8, 101, 114, 109, 10);
fn lc38(s:ints) -> ints = b3(b8(s, 0, 109, 32, 49, 50, 46, 51, 52, 46), 8, 53, 54, 10);
fn lc39(s:ints) -> ints = b2(b4(s, 0, 109, 32, 49, 101), 4, 43, 10);
fn lc40(s:ints) -> ints = b3(b4(s, 0, 109, 32, 49, 32), 4, 45, 53, 10);
fn lc41(s:ints) -> ints = b2(b8(b8(s, 0, 35, 32, 84, 89, 80, 69, 32, 49), 8, 98, 97, 100, 32, 103, 97, 117, 103), 16, 101, 10);

fn load_case_a(s:ints, id:int) -> ints =
  (id == 0) ? lc00(s) : (id == 1) ? lc01(s) : (id == 2) ? lc02(s) : (id == 3) ? lc03(s)
  : (id == 4) ? lc04(s) : (id == 5) ? lc05(s) : (id == 6) ? lc06(s) : (id == 7) ? lc07(s)
  : (id == 8) ? lc08(s) : (id == 9) ? lc09(s) : (id == 10) ? lc10(s) : (id == 11) ? lc11(s)
  : (id == 12) ? lc12(s) : (id == 13) ? lc13(s) : (id == 14) ? lc14(s) : lc15(s);

fn load_case_b(s:ints, id:int) -> ints =
  (id == 16) ? lc16(s) : (id == 17) ? lc17(s) : (id == 18) ? lc18(s) : (id == 19) ? lc19(s)
  : (id == 20) ? lc20(s) : (id == 21) ? lc21(s) : (id == 22) ? lc22(s) : (id == 23) ? lc23(s)
  : (id == 24) ? lc24(s) : (id == 25) ? lc25(s) : (id == 26) ? lc26(s) : lc27(s);

fn load_case_c(s:ints, id:int) -> ints =
  (id == 28) ? lc28(s) : (id == 29) ? lc29(s) : (id == 30) ? lc30(s) : (id == 31) ? lc31(s)
  : (id == 32) ? lc32(s) : (id == 33) ? lc33(s) : (id == 34) ? lc34(s) : (id == 35) ? lc35(s)
  : (id == 36) ? lc36(s) : (id == 37) ? lc37(s) : (id == 38) ? lc38(s) : (id == 39) ? lc39(s)
  : (id == 40) ? lc40(s) : lc41(s);

fn load_case(s:ints, id:int) -> ints =
  (id < 16) ? load_case_a(s, id)
  : (id < 28) ? load_case_b(s, id)
  : load_case_c(s, id);

fn case_len(id:int) -> int =
  (id == 0) ? 12 : (id == 1) ? 16 : (id == 2) ? 20 : (id == 3) ? 12
  : (id == 4) ? 20 : (id == 5) ? 7 : (id == 6) ? 18 : (id == 7) ? 7
  : (id == 8) ? 6 : (id == 9) ? 10 : (id == 10) ? 15 : (id == 11) ? 7
  : (id == 12) ? 5 : (id == 13) ? 5 : (id == 14) ? 13 : (id == 15) ? 10
  : (id == 16) ? 32 : (id == 17) ? 15 : (id == 18) ? 19 : (id == 19) ? 17
  : (id == 20) ? 17 : (id == 21) ? 13 : (id == 22) ? 30 : (id == 23) ? 10
  : (id == 24) ? 15 : (id == 25) ? 32 : (id == 26) ? 4 : (id == 27) ? 10
  : (id == 28) ? 23 : (id == 29) ? 107 : (id == 30) ? 12 : (id == 31) ? 16
  : (id == 32) ? 6 : (id == 33) ? 6 : (id == 34) ? 7 : (id == 35) ? 13
  : (id == 36) ? 14 : (id == 37) ? 12 : (id == 38) ? 11 : (id == 39) ? 6
  : (id == 40) ? 7 : 18;

fn case_om(id:int) -> int = (id == 23 || id == 26 || id == 27) ? 1 : 0;
fn case_scap(id:int) -> int = (id == 30) ? 2 : 64;
fn case_lcap(id:int) -> int = (id == 31) ? 3 : 128;

fn case_exp(id:int) -> int =
  (id <= 23) ? 0
  : (id == 24) ? 10 : (id == 25) ? 11 : (id == 26) ? 12 : (id == 27) ? 13
  : (id == 28) ? 6 : (id == 29) ? 7 : (id == 30) ? 14 : (id == 31) ? 15
  : (id == 32) ? 1 : (id == 33) ? 1 : (id == 34) ? 2 : (id == 35) ? 3
  : (id == 36) ? 5 : (id == 37) ? 4 : (id == 38) ? 8 : (id == 39) ? 8
  : (id == 40) ? 9 : 20;

fn init_case_state(s:ints, id:int) -> ints =
  put8(put8(put8(load_case(s, id), 0, 0, 0, case_len(id), case_om(id), case_scap(id), case_lcap(id), 0, 0), 8, 0, 0, 0, 0, 0, 0, 0, 0), 16, 0, 0, 0, 0, 256, 0, 0, 0);

fn record_and_next(s:ints) -> ints =
  let id = r(s, 25) in
  let got = r(s, 9) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 25, id + 1), 0, 27);

// SINGLE FLAT LOOP across all 42 test cases (zero nested iterate!)
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 25))
  : (m == 26) ? record_and_next(s)
  : (r(s, 1) >= r(s, 2)) ? finish_eof(s)
  : let c = r(s, 2000 + r(s, 1)) in
    let ll = r(s, 19) + 1 in
    (is_ctrl_bad(c) == 1) ? fail(s, 1)
    : (ll > r(s, 20)) ? fail(s, 16)
    : __l_step_adv(dispatch_char(w(s, 19, ll), m, c));

fn zero_step(s:ints, i:int, o:int) -> ints = w(s, o + i, 0);
fn sum_flag_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, 7944 + base + i));
fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) == 0) ? w(s, 7939, i + 1) : s;

fn __l_emit_hdr(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = (r(s, 7940) == 16) ? 1 : 0 in
  let g2 = (r(s, 7941) == 12) ? 1 : 0 in
  let g3 = (r(s, 7942) == 14) ? 1 : 0 in
  let all = (passed == 42 && ff == 0) ? 1 : 0 in
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1347571540);

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 16, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 12, s2, 16, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 25, 0) in
  summarize(iterate(harness_tick, 2000, s1));
