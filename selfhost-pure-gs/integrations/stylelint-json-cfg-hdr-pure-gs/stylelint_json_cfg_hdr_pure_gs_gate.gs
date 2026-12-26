// Stylelint .stylelintrc.json configuration validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x5354594C "STYL")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active .stylelintrc.json document bytes
//   4000..4039 : JSON parser FSM & top-level state registers
//   4040..4055 : Seen top-level key flags (indexed by key_id 1..5)
//   4100..4131 : Container stack (kind: 1=obj, 2=arr) indexed by depth
//   4140..4171 : Expect stack (0=top, 1=key, 2=colon, 3=val, 4=comma_or_end)
//   4180..4211 : Per-depth key_id stack

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_esc_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

// Key matchers
// 1: "extends" (7)
fn eq_extends(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) &&
   (ints_get(s, pos + 0, 0) == 101) &&
   (ints_get(s, pos + 1, 0) == 120) &&
   (ints_get(s, pos + 2, 0) == 116) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 110) &&
   (ints_get(s, pos + 5, 0) == 100) &&
   (ints_get(s, pos + 6, 0) == 115)) ? 1 : 0;

// 2: "plugins" (7)
fn eq_plugins(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) &&
   (ints_get(s, pos + 0, 0) == 112) &&
   (ints_get(s, pos + 1, 0) == 108) &&
   (ints_get(s, pos + 2, 0) == 117) &&
   (ints_get(s, pos + 3, 0) == 103) &&
   (ints_get(s, pos + 4, 0) == 105) &&
   (ints_get(s, pos + 5, 0) == 110) &&
   (ints_get(s, pos + 6, 0) == 115)) ? 1 : 0;

// 3: "rules" (5)
fn eq_rules(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) &&
   (ints_get(s, pos + 0, 0) == 114) &&
   (ints_get(s, pos + 1, 0) == 117) &&
   (ints_get(s, pos + 2, 0) == 108) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 115)) ? 1 : 0;

// 4: "ignoreFiles" (11)
fn eq_ignore_files(s:ints, pos:int, slen:int) -> int =
  ((slen == 11) &&
   (ints_get(s, pos + 0, 0) == 105) &&
   (ints_get(s, pos + 1, 0) == 103) &&
   (ints_get(s, pos + 2, 0) == 110) &&
   (ints_get(s, pos + 3, 0) == 111) &&
   (ints_get(s, pos + 4, 0) == 114) &&
   (ints_get(s, pos + 5, 0) == 101) &&
   (ints_get(s, pos + 6, 0) == 70) &&
   (ints_get(s, pos + 7, 0) == 105) &&
   (ints_get(s, pos + 8, 0) == 108) &&
   (ints_get(s, pos + 9, 0) == 101) &&
   (ints_get(s, pos + 10, 0) == 115)) ? 1 : 0;

// 5: "customSyntax" (12)
fn eq_custom_syntax(s:ints, pos:int, slen:int) -> int =
  ((slen == 12) &&
   (ints_get(s, pos + 0, 0) == 99) &&
   (ints_get(s, pos + 1, 0) == 117) &&
   (ints_get(s, pos + 2, 0) == 115) &&
   (ints_get(s, pos + 3, 0) == 116) &&
   (ints_get(s, pos + 4, 0) == 111) &&
   (ints_get(s, pos + 5, 0) == 109) &&
   (ints_get(s, pos + 6, 0) == 83) &&
   (ints_get(s, pos + 7, 0) == 121) &&
   (ints_get(s, pos + 8, 0) == 110) &&
   (ints_get(s, pos + 9, 0) == 116) &&
   (ints_get(s, pos + 10, 0) == 97) &&
   (ints_get(s, pos + 11, 0) == 120)) ? 1 : 0;

// State slots:
//   4000: err, 4001: pos, 4002: doc_len, 4003: depth, 4004: in_str, 4005: esc
//   4006: in_num, 4007: lit_kind (1=true, 2=false, 3=null), 4008: str_start, 4009: str_len
//   4012: lit_len, 4013: str_is_key, 4014: saw_top_obj, 4015: done_top
//   4016: top_key_cnt, 4029: top_expect, 4031: saw_comma

fn clr_range_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_range_step, 220, s, 0) in
  wr(s1, 4002, doc_len);

fn cur_expect(s:ints) -> int =
  let d = rd(s, 4003) in
  (d == 0) ? rd(s, 4029) : rd(s, 4140 + d);

fn set_expect(s:ints, e:int) -> ints =
  let d = rd(s, 4003) in
  (d == 0) ? wr(s, 4029, e) : wr(s, 4140 + d, e);

fn on_key_depth1(s:ints, st:int, slen:int) -> ints =
  let kid =
    (eq_extends(s, st, slen) == 1) ? 1 :
    (eq_plugins(s, st, slen) == 1) ? 2 :
    (eq_rules(s, st, slen) == 1) ? 3 :
    (eq_ignore_files(s, st, slen) == 1) ? 4 :
    (eq_custom_syntax(s, st, slen) == 1) ? 5 : 0 in
  (kid == 0) ? wr(s, 4000, 10) :
  let seen = rd(s, 4040 + kid) in
  (seen == 1) ? wr(s, 4000, 20) :
  let s1 = wr(s, 4040 + kid, 1) in
  let cnt = rd(s1, 4016) in
  let s2 = wr(s1, 4016, cnt + 1) in
  let s3 = wr(s2, 4180 + 1, kid) in
  set_expect(s3, 2);

fn is_str_or_arr_key(kid:int) -> int = (kid == 1 || kid == 4) ? 1 : 0;
fn is_str_arr_only_key(kid:int) -> int = (kid == 2) ? 1 : 0;
fn is_any_str_arr_key(kid:int) -> int = (kid == 1 || kid == 2 || kid == 4) ? 1 : 0;

fn finish_str(s:ints) -> ints =
  let d = rd(s, 4003) in
  let is_k = rd(s, 4013) in
  let slen = rd(s, 4009) in
  let s0 = wr(s, 4004, 0) in
  let s1 = wr(s0, 4005, 0) in
  (is_k == 1) ?
    ((d == 1) ? on_key_depth1(s1, rd(s1, 4008), slen) : set_expect(s1, 2)) :
  let kid = rd(s1, 4180 + d) in
  let knd = rd(s1, 4100 + d) in
  (d == 1 && (kid == 1 || kid == 4 || kid == 5)) ?
    ((slen >= 1) ? set_expect(s1, 4) : wr(s1, 4000, 31)) :
  (d == 1) ?
    wr(s1, 4000, 32) :
  (d == 2 && knd == 2 && is_any_str_arr_key(kid) == 1) ?
    ((slen >= 1) ? set_expect(s1, 4) : wr(s1, 4000, 33)) :
  set_expect(s1, 4);

fn step_in_str(s:ints, c:int) -> ints =
  let esc = rd(s, 4005) in
  (esc == 1) ?
    ((is_esc_ok(c) == 1) ? wr(s, 4005, 0) : wr(s, 4000, 2)) :
  (c == 92) ? wr(s, 4005, 1) :
  (c == 34) ? finish_str(s) :
  let sl = rd(s, 4009) in
  wr(s, 4009, sl + 1);

fn check_lit_char(kind:int, idx:int, c:int) -> int =
  (kind == 1) ?
    ((idx == 1 && c == 114) || (idx == 2 && c == 117) || (idx == 3 && c == 101) ? 1 : 0) :
  (kind == 2) ?
    ((idx == 1 && c == 97) || (idx == 2 && c == 108) || (idx == 3 && c == 115) || (idx == 4 && c == 101) ? 1 : 0) :
  ((idx == 1 && c == 117) || (idx == 2 && c == 108) || (idx == 3 && c == 108) ? 1 : 0);

fn lit_target_len(kind:int) -> int = (kind == 2) ? 5 : 4;

fn step_in_lit(s:ints, c:int) -> ints =
  let lk = rd(s, 4007) in
  let ll = rd(s, 4012) in
  let tlen = lit_target_len(lk) in
  (check_lit_char(lk, ll, c) == 0) ? wr(s, 4000, 3) :
  let nll = ll + 1 in
  (nll == tlen) ?
    let d = rd(s, 4003) in
    let kid = rd(s, 4180 + d) in
    let knd = rd(s, 4100 + d) in
    let s1 = wr(s, 4007, 0) in
    let s2 = wr(s1, 4012, 0) in
    (d == 1) ? wr(s2, 4000, 41) :
    (d == 2 && knd == 2 && is_any_str_arr_key(kid) == 1) ? wr(s2, 4000, 42) :
    set_expect(s2, 4) :
  wr(s, 4012, nll);

fn finish_num(s:ints) -> ints =
  let d = rd(s, 4003) in
  let kid = rd(s, 4180 + d) in
  let knd = rd(s, 4100 + d) in
  let s1 = wr(s, 4006, 0) in
  (d == 1) ? wr(s1, 4000, 51) :
  (d == 2 && knd == 2 && is_any_str_arr_key(kid) == 1) ? wr(s1, 4000, 52) :
  set_expect(s1, 4);

fn is_num_char(c:int) -> int =
  (is_digit(c) == 1 || c == 45 || c == 43 || c == 46 || c == 101 || c == 69) ? 1 : 0;

fn on_open_obj(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let kid = rd(s, 4180 + d) in
  let knd = rd(s, 4100 + d) in
  (d >= 16) ? wr(s, 4000, 6) :
  (d == 0) ?
    ((rd(s, 4014) == 1) ? wr(s, 4000, 7) :
     let s1 = wr(s, 4014, 1) in
     let s2 = wr(s1, 4003, 1) in
     let s3 = wr(s2, 4100 + 1, 1) in
     let s4 = wr(s3, 4140 + 1, 1) in
     wr(s4, 4031, 0)) :
  (exp != 3) ? wr(s, 4000, 8) :
  (d == 1 && kid != 3) ? wr(s, 4000, 61) :
  (d == 2 && knd == 2 && is_any_str_arr_key(kid) == 1) ? wr(s, 4000, 62) :
  let nd = d + 1 in
  let s1 = wr(s, 4003, nd) in
  let s2 = wr(s1, 4100 + nd, 1) in
  let s3 = wr(s2, 4140 + nd, 1) in
  let s4 = wr(s3, 4180 + nd, kid) in
  wr(s4, 4031, 0);

fn on_open_arr(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let kid = rd(s, 4180 + d) in
  let knd = rd(s, 4100 + d) in
  (d >= 16) ? wr(s, 4000, 6) :
  (d == 0) ? wr(s, 4000, 9) :
  (exp != 3) ? wr(s, 4000, 8) :
  (d == 1 && is_any_str_arr_key(kid) == 0) ? wr(s, 4000, 63) :
  (d == 2 && knd == 2 && is_any_str_arr_key(kid) == 1) ? wr(s, 4000, 64) :
  let nd = d + 1 in
  let s1 = wr(s, 4003, nd) in
  let s2 = wr(s1, 4100 + nd, 2) in
  let s3 = wr(s2, 4140 + nd, 3) in
  let s4 = wr(s3, 4180 + nd, kid) in
  wr(s4, 4031, 0);

fn on_close_obj(s:ints) -> ints =
  let d = rd(s, 4003) in
  let knd = rd(s, 4100 + d) in
  let exp = cur_expect(s) in
  let sc = rd(s, 4031) in
  (d == 0 || knd != 1 || sc == 1) ? wr(s, 4000, 5) :
  (exp != 1 && exp != 4) ? wr(s, 4000, 5) :
  let nd = d - 1 in
  let s1 = wr(s, 4003, nd) in
  let s2 = wr(s1, 4031, 0) in
  (nd == 0) ? wr(s2, 4015, 1) : set_expect(s2, 4);

fn on_close_arr(s:ints) -> ints =
  let d = rd(s, 4003) in
  let knd = rd(s, 4100 + d) in
  let exp = cur_expect(s) in
  let sc = rd(s, 4031) in
  (d == 0 || knd != 2 || sc == 1) ? wr(s, 4000, 5) :
  (exp != 3 && exp != 4) ? wr(s, 4000, 5) :
  let nd = d - 1 in
  let s1 = wr(s, 4003, nd) in
  let s2 = wr(s1, 4031, 0) in
  set_expect(s2, 4);

fn on_comma(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let knd = rd(s, 4100 + d) in
  (d == 0 || exp != 4) ? wr(s, 4000, 5) :
  let s1 = wr(s, 4031, 1) in
  (knd == 1) ? set_expect(s1, 1) : set_expect(s1, 3);

fn on_colon(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let knd = rd(s, 4100 + d) in
  (d == 0 || knd != 1 || exp != 2) ? wr(s, 4000, 5) :
  set_expect(s, 3);

fn dispatch_char(s:ints, i:int, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (rd(s, 4015) == 1) ? wr(s, 4000, 4) :
  (c == 123) ? on_open_obj(s) :
  (c == 125) ? on_close_obj(s) :
  (c == 91) ? on_open_arr(s) :
  (c == 93) ? on_close_arr(s) :
  (c == 44) ? on_comma(s) :
  (c == 58) ? on_colon(s) :
  (c == 34) ?
    let exp = cur_expect(s) in
    let s1 = wr(s, 4031, 0) in
    (exp == 1) ?
      let s2 = wr(s1, 4004, 1) in
      let s3 = wr(s2, 4008, 1000 + i + 1) in
      let s4 = wr(s3, 4009, 0) in
      wr(s4, 4013, 1) :
    (exp == 3) ?
      let s2 = wr(s1, 4004, 1) in
      let s3 = wr(s2, 4008, 1000 + i + 1) in
      let s4 = wr(s3, 4009, 0) in
      wr(s4, 4013, 0) :
    wr(s1, 4000, 5) :
  (cur_expect(s) != 3) ? wr(s, 4000, 5) :
  let s1 = wr(s, 4031, 0) in
  (c == 116) ?
    let s2 = wr(s1, 4007, 1) in
    wr(s2, 4012, 1) :
  (c == 102) ?
    let s2 = wr(s1, 4007, 2) in
    wr(s2, 4012, 1) :
  (c == 110) ?
    let s2 = wr(s1, 4007, 3) in
    wr(s2, 4012, 1) :
  (is_digit(c) == 1 || c == 45) ?
    wr(s1, 4006, 1) :
  wr(s1, 4000, 5);

fn step_doc(s:ints, i:int, d:int) -> ints =
  (rd(s, 4000) != 0) ? s :
  let c = rd(s, 1000 + i) in
  (is_ctrl_bad(c) == 1) ? wr(s, 4000, 1) :
  (rd(s, 4004) == 1) ? step_in_str(s, c) :
  (rd(s, 4007) != 0) ? step_in_lit(s, c) :
  (rd(s, 4006) == 1) ?
    ((is_num_char(c) == 1) ? s :
     let s1 = finish_num(s) in
     (rd(s1, 4000) != 0) ? s1 : dispatch_char(s1, i, c)) :
  dispatch_char(s, i, c);

fn validate_doc(s:ints, doc_len:int) -> ints =
  let s0 = reset_state(s, doc_len) in
  (doc_len <= 0) ? wr(s0, 4000, 99) :
  let s1 = iterate(step_doc, doc_len, s0, 0) in
  (rd(s1, 4000) != 0) ? s1 :
  (rd(s1, 4004) != 0 || rd(s1, 4007) != 0 || rd(s1, 4006) != 0) ? wr(s1, 4000, 90) :
  (rd(s1, 4003) != 0 || rd(s1, 4015) != 1) ? wr(s1, 4000, 91) :
  (rd(s1, 4016) < 1) ? wr(s1, 4000, 92) :
  s1;

fn rec_test(s:ints, tidx:int, doc_len:int, expected_ok:int) -> ints =
  let s1 = validate_doc(s, doc_len) in
  let err = rd(s1, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let pass = (ok == expected_ok) ? 1 : 0 in
  let s2 = wr(s1, 16 + tidx, pass) in
  wr(s2, 64 + tidx, err);

// Byte-writing helpers
fn clr_buf_step(s:ints, i:int, d:int) -> ints = wr(s, 1000 + i, 0);
fn cb(s:ints) -> ints = iterate(clr_buf_step, 400, s, 0);
fn p1(s:ints, o:int, a:int) -> ints = wr(s, 1000 + o, a);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = wr(s, 1000 + o, a) in
  let s2 = wr(s1, 1000 + o + 1, b) in
  let s3 = wr(s2, 1000 + o + 2, c) in
  wr(s3, 1000 + o + 3, d);
fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  let s1 = p4(s, o, a, b, c, d) in
  p4(s1, o + 4, e, f, g, h);

// Key writers
// "extends": (10)
fn kw_extends(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 101, 120, 116, 101, 110, 100, 115) in
  p4(s1, o + 8, 34, 58, 0, 0);
// "plugins": (10)
fn kw_plugins(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 112, 108, 117, 103, 105, 110, 115) in
  p4(s1, o + 8, 34, 58, 0, 0);
// "rules": (8)
fn kw_rules(s:ints, o:int) -> ints =
  p8(s, o, 34, 114, 117, 108, 101, 115, 34, 58);
// "ignoreFiles": (14)
fn kw_ignore(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 105, 103, 110, 111, 114, 101, 70) in
  let s2 = p4(s1, o + 8, 105, 108, 101, 115) in
  let s3 = p1(s2, o + 12, 34) in
  p1(s3, o + 13, 58);
// "customSyntax": (15)
fn kw_syntax(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 99, 117, 115, 116, 111, 109, 83) in
  let s2 = p4(s1, o + 8, 121, 110, 116, 97) in
  let s3 = p1(s2, o + 12, 120) in
  let s4 = p1(s3, o + 13, 34) in
  p1(s4, o + 14, 58);

// Common values
fn vw_a(s:ints, o:int) -> ints =
  let s1 = p1(s, o, 34) in let s2 = p1(s1, o + 1, 97) in p1(s2, o + 2, 34);
fn vw_arr_a(s:ints, o:int) -> ints =
  let s1 = p4(s, o, 91, 34, 97, 34) in p1(s1, o + 4, 93);
fn vw_arr_ab(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 91, 34, 97, 34, 44, 34, 98, 34) in p1(s1, o + 8, 93);
fn vw_true(s:ints, o:int) -> ints = p4(s, o, 116, 114, 117, 101);
fn vw_null(s:ints, o:int) -> ints = p4(s, o, 110, 117, 108, 108);

// === 44 Self-Test Vectors ===
// T00 valid: {"extends":"a"} (15)
fn t00(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_a(s3, 11) in let s5 = p1(s4, 14, 125) in rec_test(s5, 0, 15, 1);

// T01 valid: {"extends":["a"]} (17)
fn t01(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_arr_a(s3, 11) in let s5 = p1(s4, 16, 125) in rec_test(s5, 1, 17, 1);

// T02 valid: {"extends":["a","b"]} (21)
fn t02(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_arr_ab(s3, 11) in let s5 = p1(s4, 20, 125) in rec_test(s5, 2, 21, 1);

// T03 valid: {"extends":[]} (14)
fn t03(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 91, 93, 125, 0) in rec_test(s4, 3, 14, 1);

// T04 valid: {"plugins":["a"]} (17)
fn t04(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = vw_arr_a(s3, 11) in let s5 = p1(s4, 16, 125) in rec_test(s5, 4, 17, 1);

// T05 valid: {"plugins":["a","b"]} (21)
fn t05(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = vw_arr_ab(s3, 11) in let s5 = p1(s4, 20, 125) in rec_test(s5, 5, 21, 1);

// T06 valid: {"rules":{}} (12)
fn t06(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = p4(s3, 9, 123, 125, 125, 0) in rec_test(s4, 6, 12, 1);

// T07 valid: {"rules":{"a":true}} (20)
fn t07(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = p8(s3, 9, 123, 34, 97, 34, 58, 116, 114, 117) in
  let s5 = p4(s4, 17, 101, 125, 125, 0) in rec_test(s5, 7, 20, 1);

// T08 valid: {"rules":{"a":null}} (20)
fn t08(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = p8(s3, 9, 123, 34, 97, 34, 58, 110, 117, 108) in
  let s5 = p4(s4, 17, 108, 125, 125, 0) in rec_test(s5, 8, 20, 1);

// T09 valid: {"rules":{"a":[2,{"b":true}]}} (29)
fn t09(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = p8(s3, 9, 123, 34, 97, 34, 58, 91, 50, 44) in
  let s5 = p8(s4, 17, 123, 34, 98, 34, 58, 116, 114, 117) in
  let s6 = p4(s5, 25, 101, 125, 93, 125) in let s7 = p1(s6, 29, 125) in rec_test(s7, 9, 30, 1);

// T10 valid: {"ignoreFiles":"a"} (19)
fn t10(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_ignore(s2, 1) in
  let s4 = vw_a(s3, 15) in let s5 = p1(s4, 18, 125) in rec_test(s5, 10, 19, 1);

// T11 valid: {"ignoreFiles":["a","b"]} (25)
fn t11(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_ignore(s2, 1) in
  let s4 = vw_arr_ab(s3, 15) in let s5 = p1(s4, 24, 125) in rec_test(s5, 11, 25, 1);

// T12 valid: {"customSyntax":"a"} (20)
fn t12(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_syntax(s2, 1) in
  let s4 = vw_a(s3, 16) in let s5 = p1(s4, 19, 125) in rec_test(s5, 12, 20, 1);

// T13 valid: combined all 5 keys (77)
fn t13(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in let s4 = vw_arr_a(s3, 11) in let s5 = p1(s4, 16, 44) in
  let s6 = kw_plugins(s5, 17) in let s7 = vw_arr_a(s6, 27) in let s8 = p1(s7, 32, 44) in
  let s9 = kw_rules(s8, 33) in let s10 = p4(s9, 41, 123, 125, 44, 0) in
  let s11 = kw_ignore(s10, 44) in let s12 = vw_arr_a(s11, 58) in let s13 = p1(s12, 63, 44) in
  let s14 = kw_syntax(s13, 64) in let s15 = vw_a(s14, 79) in let s16 = p1(s15, 82, 125) in
  rec_test(s16, 13, 83, 1);

// T14 invalid: empty doc
fn t14(s:ints) -> ints = rec_test(cb(s), 14, 0, 0);

// T15 invalid: empty object {}
fn t15(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = p1(s2, 1, 125) in
  rec_test(s3, 15, 2, 0);

// T16 invalid: root array []
fn t16(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 91) in let s3 = p1(s2, 1, 93) in
  rec_test(s3, 16, 2, 0);

// T17 invalid: unclosed brace {"extends":"a"
fn t17(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_a(s3, 11) in rec_test(s4, 17, 14, 0);

// T18 invalid: trailing comma in object {"extends":"a",}
fn t18(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_a(s3, 11) in let s5 = p1(s4, 14, 44) in let s6 = p1(s5, 15, 125) in
  rec_test(s6, 18, 16, 0);

// T19 invalid: trailing comma in array {"plugins":["a",]}
fn t19(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = p4(s3, 11, 91, 34, 97, 34) in let s5 = p4(s4, 15, 44, 93, 125, 0) in
  rec_test(s5, 19, 18, 0);

// T20 invalid: trailing garbage {"extends":"a"}x
fn t20(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_a(s3, 11) in let s5 = p1(s4, 14, 125) in let s6 = p1(s5, 15, 120) in
  rec_test(s6, 20, 16, 0);

// T21 invalid: unknown top-level key {"foo":"a"}
fn t21(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p8(s1, 0, 123, 34, 102, 111, 111, 34, 58, 34) in
  let s3 = p4(s2, 8, 97, 34, 125, 0) in rec_test(s3, 21, 11, 0);

// T22 invalid: duplicate extends
fn t22(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = vw_a(s3, 11) in let s5 = p1(s4, 14, 44) in let s6 = kw_extends(s5, 15) in
  let s7 = vw_a(s6, 25) in let s8 = p1(s7, 28, 125) in rec_test(s8, 22, 29, 0);

// T23 invalid: duplicate plugins
fn t23(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = vw_arr_a(s3, 11) in let s5 = p1(s4, 16, 44) in let s6 = kw_plugins(s5, 17) in
  let s7 = vw_arr_a(s6, 27) in let s8 = p1(s7, 32, 125) in rec_test(s8, 23, 33, 0);

// T24 invalid: duplicate rules
fn t24(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = p4(s3, 9, 123, 125, 44, 0) in let s5 = kw_rules(s4, 12) in
  let s6 = p4(s5, 20, 123, 125, 125, 0) in rec_test(s6, 24, 23, 0);

// T25 invalid: duplicate ignoreFiles
fn t25(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_ignore(s2, 1) in
  let s4 = vw_a(s3, 15) in let s5 = p1(s4, 18, 44) in let s6 = kw_ignore(s5, 19) in
  let s7 = vw_a(s6, 33) in let s8 = p1(s7, 36, 125) in rec_test(s8, 25, 37, 0);

// T26 invalid: duplicate customSyntax
fn t26(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_syntax(s2, 1) in
  let s4 = vw_a(s3, 16) in let s5 = p1(s4, 19, 44) in let s6 = kw_syntax(s5, 20) in
  let s7 = vw_a(s6, 35) in let s8 = p1(s7, 38, 125) in rec_test(s8, 26, 39, 0);

// T27 invalid: extends is empty string ""
fn t27(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 34, 34, 125, 0) in rec_test(s4, 27, 14, 0);

// T28 invalid: extends is number 1
fn t28(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = p1(s3, 11, 49) in let s5 = p1(s4, 12, 125) in rec_test(s5, 28, 13, 0);

// T29 invalid: extends is object {}
fn t29(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 123, 125, 125, 0) in rec_test(s4, 29, 14, 0);

// T30 invalid: extends element is empty string [""]
fn t30(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 91, 34, 34, 93) in let s5 = p1(s4, 15, 125) in rec_test(s5, 30, 16, 0);

// T31 invalid: extends element is number [1]
fn t31(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 91, 49, 93, 125) in rec_test(s4, 31, 15, 0);

// T32 invalid: plugins is string "a" (must be array)
fn t32(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = vw_a(s3, 11) in let s5 = p1(s4, 14, 125) in rec_test(s5, 32, 15, 0);

// T33 invalid: plugins element is bool [true]
fn t33(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = p1(s3, 11, 91) in let s5 = vw_true(s4, 12) in let s6 = p1(s5, 16, 93) in
  let s7 = p1(s6, 17, 125) in rec_test(s7, 33, 18, 0);

// T34 invalid: plugins element is empty string [""]
fn t34(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_plugins(s2, 1) in
  let s4 = p4(s3, 11, 91, 34, 34, 93) in let s5 = p1(s4, 15, 125) in rec_test(s5, 34, 16, 0);

// T35 invalid: rules is array []
fn t35(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = p4(s3, 9, 91, 93, 125, 0) in rec_test(s4, 35, 12, 0);

// T36 invalid: rules is string "a"
fn t36(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = vw_a(s3, 9) in let s5 = p1(s4, 12, 125) in rec_test(s5, 36, 13, 0);

// T37 invalid: rules is null
fn t37(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_rules(s2, 1) in
  let s4 = vw_null(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 37, 14, 0);

// T38 invalid: ignoreFiles is empty string ""
fn t38(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_ignore(s2, 1) in
  let s4 = p4(s3, 15, 34, 34, 125, 0) in rec_test(s4, 38, 18, 0);

// T39 invalid: ignoreFiles element is null [null]
fn t39(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_ignore(s2, 1) in
  let s4 = p1(s3, 15, 91) in let s5 = vw_null(s4, 16) in let s6 = p1(s5, 20, 93) in
  let s7 = p1(s6, 21, 125) in rec_test(s7, 39, 22, 0);

// T40 invalid: customSyntax is array ["a"]
fn t40(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_syntax(s2, 1) in
  let s4 = vw_arr_a(s3, 16) in let s5 = p1(s4, 21, 125) in rec_test(s5, 40, 22, 0);

// T41 invalid: customSyntax is empty string ""
fn t41(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_syntax(s2, 1) in
  let s4 = p4(s3, 16, 34, 34, 125, 0) in rec_test(s4, 41, 19, 0);

// T42 invalid: control byte inside string {"customSyntax":"a\x01b"}
fn t42(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_syntax(s2, 1) in
  let s4 = p8(s3, 16, 34, 97, 1, 98, 34, 125, 0, 0) in rec_test(s4, 42, 22, 0);

// T43 invalid: nesting depth > 16 inside rules
fn put_pair_step(s:ints, i:int, d:int) -> ints =
  let o = 1000 + 9 + i * 5 in
  let s1 = wr(s, o + 0, 123) in
  let s2 = wr(s1, o + 1, 34) in
  let s3 = wr(s2, o + 2, 97) in
  let s4 = wr(s3, o + 3, 34) in
  wr(s4, o + 4, 58);
fn put_close_step(s:ints, i:int, d:int) -> ints =
  wr(s, 1000 + 9 + 17 * 5 + 2 + i, 125);
fn t43(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_rules(s2, 1) in
  let s4 = iterate(put_pair_step, 17, s3, 0) in
  let s5 = p1(s4, 9 + 17 * 5, 49) in
  let s6 = p1(s5, 9 + 17 * 5 + 1, 125) in
  let s7 = iterate(put_close_step, 17, s6, 0) in
  rec_test(s7, 43, 9 + 17 * 5 + 2 + 17, 0);

fn tally_step(s:ints, i:int, d:int) -> ints =
  let p = rd(s, 16 + i) in
  let passed = rd(s, 2) in
  let failed = rd(s, 3) in
  (p == 1) ? wr(s, 2, passed + 1) : wr(s, 3, failed + 1);

fn run_tests(s:ints) -> ints =
  let s0 = t00(s) in let s1 = t01(s0) in let s2 = t02(s1) in let s3 = t03(s2) in
  let s4 = t04(s3) in let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in
  let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in let s11 = t11(s10) in
  let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in let s15 = t15(s14) in
  let s16 = t16(s15) in let s17 = t17(s16) in let s18 = t18(s17) in let s19 = t19(s18) in
  let s20 = t20(s19) in let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in
  let s24 = t24(s23) in let s25 = t25(s24) in let s26 = t26(s25) in let s27 = t27(s26) in
  let s28 = t28(s27) in let s29 = t29(s28) in let s30 = t30(s29) in let s31 = t31(s30) in
  let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in let s35 = t35(s34) in
  let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in
  let s40 = t40(s39) in let s41 = t41(s40) in let s42 = t42(s41) in let s43 = t43(s42) in
  let s44 = wr(s43, 2, 0) in
  let s45 = wr(s44, 3, 0) in
  let s46 = iterate(tally_step, 44, s45, 0) in
  let passed = rd(s46, 2) in
  let all_ok = (passed == 44) ? 1 : 0 in
  let s47 = wr(s46, 0, all_ok) in
  let s48 = wr(s47, 1, 44) in
  let s49 = wr(s48, 4, 1) in
  let s50 = wr(s49, 5, 1) in
  let s51 = wr(s50, 6, all_ok) in
  wr(s51, 7, 1398036812);

fn main(s:ints) -> ints = run_tests(s);
