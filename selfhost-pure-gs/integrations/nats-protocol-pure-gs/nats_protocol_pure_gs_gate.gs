// Pure-GS zero-libc strict NATS client/server wire protocol parser &
// security verifier gate.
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
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;

// State slots:
//  0: mode
//     0 = VERB
//     1 = EXPECT_CRLF (after verb or finished args)
//     2 = EXPECT_LF (just saw '\r' on control line)
//     3 = ARGS_SKIP_WS (skip spaces before next token)
//     4 = ARG_TOK (reading a non-ws token)
//     5 = JSON_BODY (INFO / CONNECT remainder until \r\n)
//     6 = ERR_BODY (-ERR remainder until \r\n)
//     7 = PAYLOAD_BODY (counting payload bytes)
//     8 = PAYLOAD_EXPECT_CR
//     9 = PAYLOAD_EXPECT_LF
//    10 = AFTER_FRAME (must be at end, else ERR_TRAILING)
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: pos
//  2: end
//  3: verb (1=PING,2=PONG,3=+OK,4=-ERR,5=INFO,6=CONNECT,7=SUB,8=UNSUB,9=PUB,10=HPUB,11=MSG,12=HMSG)
//  4: tok_off
//  5: tok_len
//  6: argc (number of tokens parsed so far on control line)
//  7: hdr_len
//  8: total_len
//  9: err (0=OK, 1..14)
// 10: payload_read
// 11: tok0_off .. tok0_len (for subj)
// 12: tok0_len
// 13: tok1_off
// 14: tok1_len
// 15: tok2_off
// 16: tok2_len
// 17: tok3_off
// 18: tok3_len
// 19: tok4_off
// 20: tok4_len
// 21: cur_case_id
// 22: subj_valid_flag
// 23: num_tmp
// 24: hdr_chk_mode (0=off, 1=check NATS/1.0 prefix & no bare CR/LF)
// 25: last_was_cr_in_hdr
//
// 2000..2999: input buffer

fn fail(s:ints, code:int) -> ints =
  w(w(s, 9, code), 0, 26);

fn adv(s:ints) -> ints =
  w(s, 1, r(s, 1) + 1);

// Slice literal matchers
fn eq2(s:ints, o:int, l:int, a:int, b:int) -> int =
  (l == 2 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b) ? 1 : 0;
fn eq3(s:ints, o:int, l:int, a:int, b:int, c:int) -> int =
  (l == 3 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c) ? 1 : 0;
fn eq4(s:ints, o:int, l:int, a:int, b:int, c:int, d:int) -> int =
  (l == 4 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d) ? 1 : 0;
fn eq5(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (l == 5 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d && r(s, 2000 + o + 4) == e) ? 1 : 0;
fn eq7(s:ints, o:int, l:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (l == 7 && r(s, 2000 + o) == a && r(s, 2000 + o + 1) == b && r(s, 2000 + o + 2) == c && r(s, 2000 + o + 3) == d && r(s, 2000 + o + 4) == e && r(s, 2000 + o + 5) == f && r(s, 2000 + o + 6) == g) ? 1 : 0;

// Verb allowlist
fn classify_verb(s:ints, o:int, l:int) -> int =
  // 1=PING,2=PONG,3=+OK,4=-ERR,5=INFO,6=CONNECT,7=SUB,8=UNSUB,9=PUB,10=HPUB,11=MSG,12=HMSG
  (eq4(s, o, l, 80, 73, 78, 71) == 1) ? 1
  : (eq4(s, o, l, 80, 79, 78, 71) == 1) ? 2
  : (eq3(s, o, l, 43, 79, 75) == 1) ? 3
  : (eq4(s, o, l, 45, 69, 82, 82) == 1) ? 4
  : (eq4(s, o, l, 73, 78, 70, 79) == 1) ? 5
  : (eq7(s, o, l, 67, 79, 78, 78, 69, 67, 84) == 1) ? 6
  : (eq3(s, o, l, 83, 85, 66) == 1) ? 7
  : (eq5(s, o, l, 85, 78, 83, 85, 66) == 1) ? 8
  : (eq3(s, o, l, 80, 85, 66) == 1) ? 9
  : (eq4(s, o, l, 72, 80, 85, 66) == 1) ? 10
  : (eq3(s, o, l, 77, 83, 71) == 1) ? 11
  : (eq4(s, o, l, 72, 77, 83, 71) == 1) ? 12
  : 0;

// Parse unsigned decimal integer up to 6 digits (no inner loop)
fn dig_at(s:ints, o:int, i:int, l:int) -> int =
  (i >= l) ? -1
  : let c = r(s, 2000 + o + i) in
    (is_digit(c) == 1) ? (c - 48) : -2;

fn parse_uint6(s:ints, o:int, l:int) -> int =
  (l <= 0 || l > 6) ? -1
  : let d0 = dig_at(s, o, 0, l) in
    let d1 = dig_at(s, o, 1, l) in
    let d2 = dig_at(s, o, 2, l) in
    let d3 = dig_at(s, o, 3, l) in
    let d4 = dig_at(s, o, 4, l) in
    let d5 = dig_at(s, o, 5, l) in
    (d0 < 0 || d1 == -2 || d2 == -2 || d3 == -2 || d4 == -2 || d5 == -2) ? -1
    : let v1 = (d1 < 0) ? d0 : (d0 * 10 + d1) in
      let v2 = (d2 < 0) ? v1 : (v1 * 10 + d2) in
      let v3 = (d3 < 0) ? v2 : (v2 * 10 + d3) in
      let v4 = (d4 < 0) ? v3 : (v3 * 10 + d4) in
      (d5 < 0) ? v4 : (v4 * 10 + d5);

// Subject validation (unrolled up to 16 chars; returns 0=OK, 5=ERR_SUBJECT, 6=ERR_WILDCARD)
// Tracks per-char: allow_wc (1 for SUB, 0 for PUB/HPUB/reply)
// Checks: non-empty, len<=128, no leading/trailing '.', no '..', no bad ctrl/ws
// Wildcard rules when allow_wc==1:
//   '*' must be whole token (alone between '.' or start/end)
//   '>' must be whole token AND last token (at end of subject)
fn subj_chk_ch(s:ints, o:int, l:int, i:int, allow_wc:int) -> int =
  (i >= l) ? 0
  : let c = r(s, 2000 + o + i) in
    let prev = (i == 0) ? 46 : r(s, 2000 + o + i - 1) in
    let next = (i + 1 >= l) ? 46 : r(s, 2000 + o + i + 1) in
    (c <= 32 || c == 127) ? 5
    : (c == 46 && (i == 0 || i + 1 == l || prev == 46)) ? 5
    : (c == 42) ? (
        (allow_wc == 0) ? 6
        : (prev == 46 && next == 46) ? 0
        : 6
      )
    : (c == 62) ? (
        (allow_wc == 0) ? 6
        : (prev == 46 && i + 1 == l) ? 0
        : 6
      )
    : 0;

fn subj_4(s:ints, o:int, l:int, b:int, wc:int) -> int =
  let a = subj_chk_ch(s, o, l, b, wc) in
  (a != 0) ? a
  : let x = subj_chk_ch(s, o, l, b + 1, wc) in
    (x != 0) ? x
    : let y = subj_chk_ch(s, o, l, b + 2, wc) in
      (y != 0) ? y
      : subj_chk_ch(s, o, l, b + 3, wc);

fn check_subject(s:ints, o:int, l:int, allow_wc:int) -> int =
  (l <= 0 || l > 128) ? 5
  : let a = subj_4(s, o, l, 0, allow_wc) in
    (a != 0) ? a
    : let b = subj_4(s, o, l, 4, allow_wc) in
      (b != 0) ? b
      : let c = subj_4(s, o, l, 8, allow_wc) in
        (c != 0) ? c
        : subj_4(s, o, l, 12, allow_wc);

// Store finished argument token into tok0..tok4 slots (11..20)
fn save_tok(s:ints) -> ints =
  let ac = r(s, 6) in
  let o = r(s, 4) in
  let l = r(s, 5) in
  (ac == 0) ? w(w(w(s, 11, o), 12, l), 6, 1)
  : (ac == 1) ? w(w(w(s, 13, o), 14, l), 6, 2)
  : (ac == 2) ? w(w(w(s, 15, o), 16, l), 6, 3)
  : (ac == 3) ? w(w(w(s, 17, o), 18, l), 6, 4)
  : (ac == 4) ? w(w(w(s, 19, o), 20, l), 6, 5)
  : fail(s, 4);

// Validate header prefix "NATS/1.0" (8 bytes) at buf[o..]
fn has_nats_hdr_prefix(s:ints, o:int, hl:int) -> int =
  (hl < 10) ? 0
  : (r(s, 2000 + o) == 78 && r(s, 2000 + o + 1) == 65
     && r(s, 2000 + o + 2) == 84 && r(s, 2000 + o + 3) == 83
     && r(s, 2000 + o + 4) == 47 && r(s, 2000 + o + 5) == 49
     && r(s, 2000 + o + 6) == 46 && r(s, 2000 + o + 7) == 48) ? 1 : 0;

// Validate finalized control line per verb when \r\n completed
fn val_sub(s:ints) -> ints =
  let ac = r(s, 6) in
  (ac != 2 && ac != 3) ? fail(s, 4)
  : let se = check_subject(s, r(s, 11), r(s, 12), 1) in
    (se != 0) ? fail(s, se)
    : w(s, 0, 10);

fn val_unsub(s:ints) -> ints =
  let ac = r(s, 6) in
  (ac != 1 && ac != 2) ? fail(s, 4)
  : (ac == 2 && parse_uint6(s, r(s, 13), r(s, 14)) < 0) ? fail(s, 7)
  : w(s, 0, 10);

fn __l_enter_payload(s:ints, hl:int, tl:int) -> ints =
  (tl < 0) ? fail(s, 7)
  : (tl > 65536) ? fail(s, 8)
  : (hl > tl) ? fail(s, 10)
  : (hl > 0 && has_nats_hdr_prefix(s, r(s, 1) + 1, hl) == 0) ? fail(s, 11)
  : (tl == 0) ? w(w(w(s, 7, hl), 8, tl), 0, 8)
  : w(w(w(w(s, 7, hl), 8, tl), 10, 0), 0, 7);

fn val_pub(s:ints) -> ints =
  let ac = r(s, 6) in
  (ac != 2 && ac != 3) ? fail(s, 4)
  : let se = check_subject(s, r(s, 11), r(s, 12), 0) in
    (se != 0) ? fail(s, se)
    : let re = (ac == 3) ? check_subject(s, r(s, 13), r(s, 14), 0) : 0 in
      (re != 0) ? fail(s, re)
      : let tl = (ac == 2) ? parse_uint6(s, r(s, 13), r(s, 14)) : parse_uint6(s, r(s, 15), r(s, 16)) in
        __l_enter_payload(s, 0, tl);

fn val_hpub(s:ints) -> ints =
  let ac = r(s, 6) in
  (ac != 3 && ac != 4) ? fail(s, 4)
  : let se = check_subject(s, r(s, 11), r(s, 12), 0) in
    (se != 0) ? fail(s, se)
    : let re = (ac == 4) ? check_subject(s, r(s, 13), r(s, 14), 0) : 0 in
      (re != 0) ? fail(s, re)
      : let hl = (ac == 3) ? parse_uint6(s, r(s, 13), r(s, 14)) : parse_uint6(s, r(s, 15), r(s, 16)) in
        let tl = (ac == 3) ? parse_uint6(s, r(s, 15), r(s, 16)) : parse_uint6(s, r(s, 17), r(s, 18)) in
        (hl < 0 || tl < 0) ? fail(s, 7)
        : __l_enter_payload(s, hl, tl);

fn val_msg(s:ints) -> ints =
  let ac = r(s, 6) in
  (ac != 3 && ac != 4) ? fail(s, 4)
  : let se = check_subject(s, r(s, 11), r(s, 12), 0) in
    (se != 0) ? fail(s, se)
    : let re = (ac == 4) ? check_subject(s, r(s, 15), r(s, 16), 0) : 0 in
      (re != 0) ? fail(s, re)
      : let tl = (ac == 3) ? parse_uint6(s, r(s, 15), r(s, 16)) : parse_uint6(s, r(s, 17), r(s, 18)) in
        __l_enter_payload(s, 0, tl);

fn val_hmsg(s:ints) -> ints =
  let ac = r(s, 6) in
  (ac != 4 && ac != 5) ? fail(s, 4)
  : let se = check_subject(s, r(s, 11), r(s, 12), 0) in
    (se != 0) ? fail(s, se)
    : let re = (ac == 5) ? check_subject(s, r(s, 15), r(s, 16), 0) : 0 in
      (re != 0) ? fail(s, re)
      : let hl = (ac == 4) ? parse_uint6(s, r(s, 15), r(s, 16)) : parse_uint6(s, r(s, 17), r(s, 18)) in
        let tl = (ac == 4) ? parse_uint6(s, r(s, 17), r(s, 18)) : parse_uint6(s, r(s, 19), r(s, 20)) in
        (hl < 0 || tl < 0) ? fail(s, 7)
        : __l_enter_payload(s, hl, tl);

fn val_json_ctrl(s:ints) -> ints =
  let o = r(s, 11) in
  let l = r(s, 12) in
  (l < 2 || r(s, 2000 + o) != 123 || r(s, 2000 + o + l - 1) != 125) ? fail(s, 12)
  : w(s, 0, 10);

fn finalize_ctrl(s:ints) -> ints =
  let v = r(s, 3) in
  // 1=PING,2=PONG,3=+OK,4=-ERR,5=INFO,6=CONNECT,7=SUB,8=UNSUB,9=PUB,10=HPUB,11=MSG,12=HMSG
  (v == 1 || v == 2 || v == 3) ? ((r(s, 6) == 0) ? w(s, 0, 10) : fail(s, 4))
  : (v == 4) ? ((r(s, 6) >= 1) ? w(s, 0, 10) : fail(s, 4))
  : (v == 5 || v == 6) ? val_json_ctrl(s)
  : (v == 7) ? val_sub(s)
  : (v == 8) ? val_unsub(s)
  : (v == 9) ? val_pub(s)
  : (v == 10) ? val_hpub(s)
  : (v == 11) ? val_msg(s)
  : (v == 12) ? val_hmsg(s)
  : fail(s, 3);

// Step handlers (strictly linear)
fn __l_finish_verb(s:ints, c:int) -> ints =
  let v = classify_verb(s, r(s, 4), r(s, 5)) in
  (v == 0) ? fail(s, 3)
  : (c == 13) ? w(w(s, 3, v), 0, 2)
  : (c == 10) ? fail(s, 1)
  : (is_ws(c) == 1) ? (
      (v == 1 || v == 2 || v == 3) ? fail(s, 4)
      : (v == 5 || v == 6) ? w(w(s, 3, v), 0, 5)
      : (v == 4) ? w(w(s, 3, v), 0, 6)
      : w(w(s, 3, v), 0, 3)
    )
  : fail(s, 3);

fn step_verb(s:ints, c:int) -> ints =
  (c == 13 || c == 10 || is_ws(c) == 1) ? __l_finish_verb(s, c)
  : (is_ctrl_bad(c) == 1) ? fail(s, 2)
  : w(s, 5, r(s, 5) + 1);

fn step_expect_lf(s:ints, c:int) -> ints =
  (c == 10) ? finalize_ctrl(s)
  : fail(s, 1);

fn step_args_ws(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s
  : (c == 13) ? w(s, 0, 2)
  : (c == 10) ? fail(s, 1)
  : (is_ctrl_bad(c) == 1) ? fail(s, 2)
  : w(w(w(s, 0, 4), 4, r(s, 1)), 5, 1);

fn __l_after_tok(s:ints, c:int) -> ints =
  (r(s, 9) != 0) ? s
  : (c == 13) ? w(s, 0, 2)
  : (c == 10) ? fail(s, 1)
  : w(s, 0, 3);

fn step_arg_tok(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13 || c == 10) ? __l_after_tok(save_tok(s), c)
  : (is_ctrl_bad(c) == 1) ? fail(s, 2)
  : w(s, 5, r(s, 5) + 1);

fn step_json_body(s:ints, c:int) -> ints =
  (is_ws(c) == 1 && r(s, 6) == 0) ? s
  : (c == 13) ? w(s, 0, 2)
  : (c == 10) ? fail(s, 1)
  : (is_ctrl_bad(c) == 1) ? fail(s, 2)
  : (r(s, 6) == 0) ? w(w(w(s, 11, r(s, 1)), 12, 1), 6, 1)
  : w(s, 12, r(s, 12) + 1);

fn step_err_body(s:ints, c:int) -> ints =
  (c == 13) ? w(s, 0, 2)
  : (c == 10) ? fail(s, 1)
  : (is_ctrl_bad(c) == 1) ? fail(s, 2)
  : w(s, 6, 1);

fn step_payload(s:ints, c:int) -> ints =
  let pr = r(s, 10) + 1 in
  let tl = r(s, 8) in
  (pr >= tl) ? w(w(s, 10, pr), 0, 8)
  : w(s, 10, pr);

fn step_pay_cr(s:ints, c:int) -> ints =
  (c == 13) ? w(s, 0, 9) : fail(s, 9);

fn step_pay_lf(s:ints, c:int) -> ints =
  (c == 10) ? w(s, 0, 10) : fail(s, 9);

fn step_after_frame(s:ints, c:int) -> ints =
  fail(s, 13);

fn dispatch_char(s:ints, m:int, c:int) -> ints =
  (m == 0) ? step_verb(s, c)
  : (m == 2) ? step_expect_lf(s, c)
  : (m == 3) ? step_args_ws(s, c)
  : (m == 4) ? step_arg_tok(s, c)
  : (m == 5) ? step_json_body(s, c)
  : (m == 6) ? step_err_body(s, c)
  : (m == 7) ? step_payload(s, c)
  : (m == 8) ? step_pay_cr(s, c)
  : (m == 9) ? step_pay_lf(s, c)
  : (m == 10) ? step_after_frame(s, c)
  : s;

fn finish_eof(s:ints) -> ints =
  let m = r(s, 0) in
  (m == 10) ? w(s, 0, 26)
  : (m == 7 || m == 8 || m == 9) ? fail(s, 9)
  : (m == 2) ? fail(s, 1)
  : fail(s, 1);

fn __l_step_adv(s:ints) -> ints =
  (r(s, 9) != 0 || r(s, 0) == 26) ? s : adv(s);

// Byte writers for fixtures
fn b8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put8(s, 2000 + o, a, b, c, d, e, f, g, h);
fn b4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  put4(s, 2000 + o, a, b, c, d);
fn b1(s:ints, o:int, a:int) -> ints = w(s, 2000 + o, a);
fn b2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, 2000 + o, a), 2000 + o + 1, b);
fn b3(s:ints, o:int, a:int, b:int, c:int) -> ints = w(w(w(s, 2000 + o, a), 2000 + o + 1, b), 2000 + o + 2, c);

// Group 1 (0..15)
fn lc00(s:ints) -> ints = b2(b4(s, 0, 80, 73, 78, 71), 4, 13, 10); // PING\r\n (6)
fn lc01(s:ints) -> ints = b2(b4(s, 0, 80, 79, 78, 71), 4, 13, 10); // PONG\r\n (6)
fn lc02(s:ints) -> ints = b1(b4(s, 0, 43, 79, 75, 13), 4, 10); // +OK\r\n (5)
fn lc03(s:ints) -> ints = b3(b4(b8(s, 0, 45, 69, 82, 82, 32, 39, 97, 117), 8, 116, 104, 39, 13), 12, 10, 0, 0); // -ERR 'auth'\r\n (13)
fn lc04(s:ints) -> ints = b4(b8(s, 0, 73, 78, 70, 79, 32, 123, 34, 118), 8, 34, 58, 49, 125); // + \r\n (14)
fn lc04f(s:ints) -> ints = b2(lc04(s), 12, 13, 10);
fn lc05(s:ints) -> ints = b1(b8(b8(s, 0, 67, 79, 78, 78, 69, 67, 84, 32), 8, 123, 34, 110, 34, 58, 49, 125, 13), 16, 10); // CONNECT {"n":1}\r\n (17)
fn lc06(s:ints) -> ints = b3(b4(b8(s, 0, 83, 85, 66, 32, 102, 111, 111, 46), 8, 98, 97, 114, 32), 12, 49, 13, 10); // SUB foo.bar 1\r\n (15)
fn lc07(s:ints) -> ints = b4(b4(b8(s, 0, 83, 85, 66, 32, 102, 111, 111, 46), 8, 42, 32, 113, 49), 12, 32, 50, 13, 10); // SUB foo.* q1 2\r\n (16)
fn lc08(s:ints) -> ints = b1(b4(b8(s, 0, 83, 85, 66, 32, 102, 111, 111, 46), 8, 62, 32, 51, 13), 12, 10); // SUB foo.> 3\r\n (13)
fn lc09(s:ints) -> ints = b1(b8(s, 0, 85, 78, 83, 85, 66, 32, 49, 13), 8, 10); // UNSUB 1\r\n (9)
fn lc10(s:ints) -> ints = b3(b8(s, 0, 85, 78, 83, 85, 66, 32, 49, 32), 8, 53, 13, 10); // UNSUB 1 5\r\n (11)
fn lc11(s:ints) -> ints = b4(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 51, 13, 10, 120), 12, 121, 122, 13, 10); // PUB a.b 3\r\nxyz\r\n (16)
fn lc12(s:ints) -> ints = b3(b8(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 114, 46, 99, 32, 50, 13, 10, 104), 16, 105, 13, 10); // PUB a.b r.c 2\r\nhi\r\n (19)
fn lc13(s:ints) -> ints = b1(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 48, 13, 10, 13), 12, 10); // PUB a.b 0\r\n\r\n (13)
fn lc14(s:ints) -> ints = b4(b4(b8(s, 0, 77, 83, 71, 32, 97, 46, 98, 32), 8, 49, 32, 50, 13), 12, 10, 111, 107, 13); // + \n (17)
fn lc14f(s:ints) -> ints = b1(lc14(s), 16, 10);
fn lc15(s:ints) -> ints = b4(b8(b8(s, 0, 77, 83, 71, 32, 97, 46, 98, 32), 8, 49, 32, 114, 46, 99, 32, 49, 13), 16, 10, 120, 13, 10); // MSG a.b 1 r.c 1\r\nx\r\n (20)

// Group 2 (16..27)
fn w_nats10_hi(s:ints, o:int) -> ints =
  b4(b2(b8(s, o, 78, 65, 84, 83, 47, 49, 46, 48), o + 8, 13, 10), o + 10, 104, 105, 13, 10);
fn w_nats10_empty(s:ints, o:int) -> ints =
  b4(b8(s, o, 78, 65, 84, 83, 47, 49, 46, 48), o + 8, 13, 10, 13, 10);

fn lc16(s:ints) -> ints =
  // "HPUB a.b 10 12\r\nNATS/1.0\r\nhi\r\n" (30)
  w_nats10_hi(b8(b8(s, 0, 72, 80, 85, 66, 32, 97, 46, 98), 8, 32, 49, 48, 32, 49, 50, 13, 10), 16);
fn lc17(s:ints) -> ints =
  // "HPUB a.b r.c 10 10\r\nNATS/1.0\r\n\r\n" (32)
  w_nats10_empty(b4(b8(b8(s, 0, 72, 80, 85, 66, 32, 97, 46, 98), 8, 32, 114, 46, 99, 32, 49, 48, 32), 16, 49, 48, 13, 10), 20);
fn lc18(s:ints) -> ints =
  // "HMSG a.b 1 10 12\r\nNATS/1.0\r\nhi\r\n" (32)
  w_nats10_hi(b2(b8(b8(s, 0, 72, 77, 83, 71, 32, 97, 46, 98), 8, 32, 49, 32, 49, 48, 32, 49, 50), 16, 13, 10), 18);
fn lc19(s:ints) -> ints =
  // "HMSG a.b 1 r.c 10 12\r\nNATS/1.0\r\nhi\r\n" (36)
  w_nats10_hi(b4(b2(b8(b8(s, 0, 72, 77, 83, 71, 32, 97, 46, 98), 8, 32, 49, 32, 114, 46, 99, 32, 49), 16, 48, 32), 18, 49, 50, 13, 10), 22);
fn lc20(s:ints) -> ints = b1(b8(s, 0, 83, 85, 66, 32, 42, 32, 49, 13), 8, 10); // SUB * 1\r\n (9)
fn lc21(s:ints) -> ints = b1(b8(s, 0, 83, 85, 66, 32, 62, 32, 49, 13), 8, 10); // SUB > 1\r\n (9)
fn lc22(s:ints) -> ints = b1(b4(s, 0, 80, 73, 78, 71), 4, 10); // PING\n (5)
fn lc23(s:ints) -> ints = b1(b4(s, 0, 80, 73, 78, 71), 4, 13); // PING\r (5)
fn lc24(s:ints) -> ints = b2(b4(s, 0, 80, 73, 78, 71), 4, 13, 88); // PING\rX (6)
fn lc25(s:ints) -> ints = b1(b4(s, 0, 70, 79, 79, 13), 4, 10); // FOO\r\n (5)
fn lc26(s:ints) -> ints = b4(b4(s, 0, 80, 73, 78, 71), 4, 32, 120, 13, 10); // PING x\r\n (8)
fn lc27(s:ints) -> ints = b2(b8(s, 0, 73, 78, 70, 79, 32, 98, 97, 100), 8, 13, 10); // INFO bad\r\n (10)

// Group 3 (28..41)
fn lc28(s:ints) -> ints = b2(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 46, 98), 8, 32, 48, 13, 10), 12, 13, 10); // PUB a..b 0\r\n\r\n (14)
fn lc29(s:ints) -> ints = b4(b8(s, 0, 80, 85, 66, 32, 46, 97, 32, 48), 8, 13, 10, 13, 10); // PUB .a 0\r\n\r\n (12)
fn lc30(s:ints) -> ints = b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 32, 48), 8, 13, 10, 13, 10); // PUB a. 0\r\n\r\n (12)
fn lc31(s:ints) -> ints = b1(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 42, 32), 8, 48, 13, 10, 13), 12, 10); // PUB a.* 0\r\n\r\n (13)
fn lc32(s:ints) -> ints = b1(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 62, 32), 8, 48, 13, 10, 13), 12, 10); // PUB a.> 0\r\n\r\n (13)
fn lc33(s:ints) -> ints = b1(b8(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 42, 46, 114, 32, 48, 13, 10, 13), 16, 10); // PUB a.b *.r 0\r\n\r\n (17)
fn lc34(s:ints) -> ints = b1(b4(b8(s, 0, 83, 85, 66, 32, 97, 46, 62, 46), 8, 98, 32, 49, 13), 12, 10); // SUB a.>.b 1\r\n (13)
fn lc35(s:ints) -> ints = b4(b8(s, 0, 83, 85, 66, 32, 97, 46, 98, 42), 8, 32, 49, 13, 10); // SUB a.b* 1\r\n (12)
fn lc36(s:ints) -> ints = b4(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 52, 13, 10, 120), 12, 121, 122, 13, 10); // PUB a.b 4\r\nxyz\r\n (16)
fn lc37(s:ints) -> ints = b4(b4(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 50, 13, 10, 120), 12, 121, 122, 13, 10); // PUB a.b 2\r\nxyz\r\n (16)
fn lc38(s:ints) -> ints = b1(b8(b8(s, 0, 80, 85, 66, 32, 97, 46, 98, 32), 8, 54, 53, 53, 51, 55, 13, 10, 13), 16, 10); // PUB a.b 65537\r\n\r\n (17)
fn lc39(s:ints) -> ints = w_nats10_empty(b8(b8(s, 0, 72, 80, 85, 66, 32, 97, 46, 98), 8, 32, 49, 53, 32, 49, 48, 13, 10), 16); // hdr 15 > total 10 (28)
fn lc40(s:ints) -> ints =
  // "HPUB a.b 10 10\r\nEVIL/1.0\r\n\r\n" (28)
  b4(b8(b8(b8(s, 0, 72, 80, 85, 66, 32, 97, 46, 98), 8, 32, 49, 48, 32, 49, 48, 13, 10), 16, 69, 86, 73, 76, 47, 49, 46, 48), 24, 13, 10, 13, 10);
fn lc41(s:ints) -> ints = b2(b8(s, 0, 80, 73, 78, 71, 13, 10, 74, 85), 8, 78, 75); // PING\r\nJUNK (10)

fn load_case_a(s:ints, id:int) -> ints =
  (id == 0) ? lc00(s) : (id == 1) ? lc01(s) : (id == 2) ? lc02(s) : (id == 3) ? lc03(s)
  : (id == 4) ? lc04f(s) : (id == 5) ? lc05(s) : (id == 6) ? lc06(s) : (id == 7) ? lc07(s)
  : (id == 8) ? lc08(s) : (id == 9) ? lc09(s) : (id == 10) ? lc10(s) : (id == 11) ? lc11(s)
  : (id == 12) ? lc12(s) : (id == 13) ? lc13(s) : (id == 14) ? lc14f(s) : lc15(s);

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
  (id == 0) ? 6 : (id == 1) ? 6 : (id == 2) ? 5 : (id == 3) ? 13
  : (id == 4) ? 14 : (id == 5) ? 17 : (id == 6) ? 15 : (id == 7) ? 16
  : (id == 8) ? 13 : (id == 9) ? 9 : (id == 10) ? 11 : (id == 11) ? 16
  : (id == 12) ? 19 : (id == 13) ? 13 : (id == 14) ? 17 : (id == 15) ? 20
  : (id == 16) ? 30 : (id == 17) ? 32 : (id == 18) ? 32 : (id == 19) ? 36
  : (id == 20) ? 9 : (id == 21) ? 9 : (id == 22) ? 5 : (id == 23) ? 5
  : (id == 24) ? 6 : (id == 25) ? 5 : (id == 26) ? 8 : (id == 27) ? 10
  : (id == 28) ? 14 : (id == 29) ? 12 : (id == 30) ? 12 : (id == 31) ? 13
  : (id == 32) ? 13 : (id == 33) ? 17 : (id == 34) ? 13 : (id == 35) ? 12
  : (id == 36) ? 16 : (id == 37) ? 16 : (id == 38) ? 17 : (id == 39) ? 28
  : (id == 40) ? 28 : 10;

fn case_exp(id:int) -> int =
  (id <= 21) ? 0
  : (id == 22) ? 1 : (id == 23) ? 1 : (id == 24) ? 1
  : (id == 25) ? 3 : (id == 26) ? 4 : (id == 27) ? 12
  : (id == 28) ? 5 : (id == 29) ? 5 : (id == 30) ? 5
  : (id == 31) ? 6 : (id == 32) ? 6 : (id == 33) ? 6
  : (id == 34) ? 6 : (id == 35) ? 6
  : (id == 36) ? 9 : (id == 37) ? 9
  : (id == 38) ? 8 : (id == 39) ? 10 : (id == 40) ? 11 : 13;

fn init_case_state(s:ints, id:int) -> ints =
  put8(put8(put8(load_case(s, id), 0, 0, 0, case_len(id), 0, 0, 0, 0, 0), 8, 0, 0, 0, 0, 0, 0, 0, 0), 16, 0, 0, 0, 0, 0, id, 0, 0);

fn record_and_next(s:ints) -> ints =
  let id = r(s, 21) in
  let got = r(s, 9) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 21, id + 1), 0, 27);

// SINGLE FLAT LOOP across all 42 test cases (zero nested iterate!)
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 21))
  : (m == 26) ? record_and_next(s)
  : (r(s, 1) >= r(s, 2)) ? finish_eof(s)
  : let c = r(s, 2000 + r(s, 1)) in
    __l_step_adv(dispatch_char(s, m, c));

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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1312904275);

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 16, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 12, s2, 16, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 21, 0) in
  summarize(iterate(harness_tick, 2000, s1));
