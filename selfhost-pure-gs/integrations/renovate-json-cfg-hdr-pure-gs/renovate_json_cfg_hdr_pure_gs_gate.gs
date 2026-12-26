// Renovate Bot renovate.json configuration validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x524E5654 "RNVT")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active renovate.json document bytes
//   4000..4063 : JSON parser FSM & top-level state registers
//   4100..4131 : Container stack (kind: 1=obj, 2=arr) indexed by depth
//   4140..4171 : Expect stack (0=top, 1=key, 2=colon, 3=val, 4=comma_or_end)
//   4180..4199 : Per-depth key_id stack

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_esc_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

// "https://" prefix check (must have at least 1 char after prefix, i.e. slen >= 9)
fn has_https_prefix(s:ints, pos:int, slen:int) -> int =
  ((slen >= 9) &&
   (ints_get(s, pos + 0, 0) == 104) &&
   (ints_get(s, pos + 1, 0) == 116) &&
   (ints_get(s, pos + 2, 0) == 116) &&
   (ints_get(s, pos + 3, 0) == 112) &&
   (ints_get(s, pos + 4, 0) == 115) &&
   (ints_get(s, pos + 5, 0) == 58) &&
   (ints_get(s, pos + 6, 0) == 47) &&
   (ints_get(s, pos + 7, 0) == 47)) ? 1 : 0;

// Top-level key matchers:
// 1: "$schema" (7)
fn eq_schema(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) &&
   (ints_get(s, pos + 0, 0) == 36) &&
   (ints_get(s, pos + 1, 0) == 115) &&
   (ints_get(s, pos + 2, 0) == 99) &&
   (ints_get(s, pos + 3, 0) == 104) &&
   (ints_get(s, pos + 4, 0) == 101) &&
   (ints_get(s, pos + 5, 0) == 109) &&
   (ints_get(s, pos + 6, 0) == 97)) ? 1 : 0;

// 2: "extends" (7)
fn eq_extends(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) &&
   (ints_get(s, pos + 0, 0) == 101) &&
   (ints_get(s, pos + 1, 0) == 120) &&
   (ints_get(s, pos + 2, 0) == 116) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 110) &&
   (ints_get(s, pos + 5, 0) == 100) &&
   (ints_get(s, pos + 6, 0) == 115)) ? 1 : 0;

// 3: "automerge" (9)
fn eq_automerge(s:ints, pos:int, slen:int) -> int =
  ((slen == 9) &&
   (ints_get(s, pos + 0, 0) == 97) &&
   (ints_get(s, pos + 1, 0) == 117) &&
   (ints_get(s, pos + 2, 0) == 116) &&
   (ints_get(s, pos + 3, 0) == 111) &&
   (ints_get(s, pos + 4, 0) == 109) &&
   (ints_get(s, pos + 5, 0) == 101) &&
   (ints_get(s, pos + 6, 0) == 114) &&
   (ints_get(s, pos + 7, 0) == 103) &&
   (ints_get(s, pos + 8, 0) == 101)) ? 1 : 0;

// 4: "prHourlyLimit" (13)
fn eq_pr_hourly(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) &&
   (ints_get(s, pos + 0, 0) == 112) &&
   (ints_get(s, pos + 1, 0) == 114) &&
   (ints_get(s, pos + 2, 0) == 72) &&
   (ints_get(s, pos + 3, 0) == 111) &&
   (ints_get(s, pos + 4, 0) == 117) &&
   (ints_get(s, pos + 5, 0) == 114) &&
   (ints_get(s, pos + 6, 0) == 108) &&
   (ints_get(s, pos + 7, 0) == 121) &&
   (ints_get(s, pos + 8, 0) == 76) &&
   (ints_get(s, pos + 9, 0) == 105) &&
   (ints_get(s, pos + 10, 0) == 109) &&
   (ints_get(s, pos + 11, 0) == 105) &&
   (ints_get(s, pos + 12, 0) == 116)) ? 1 : 0;

// 5: "prConcurrentLimit" (17)
fn eq_pr_concurrent(s:ints, pos:int, slen:int) -> int =
  ((slen == 17) &&
   (ints_get(s, pos + 0, 0) == 112) &&
   (ints_get(s, pos + 1, 0) == 114) &&
   (ints_get(s, pos + 2, 0) == 67) &&
   (ints_get(s, pos + 3, 0) == 111) &&
   (ints_get(s, pos + 4, 0) == 110) &&
   (ints_get(s, pos + 5, 0) == 99) &&
   (ints_get(s, pos + 6, 0) == 117) &&
   (ints_get(s, pos + 7, 0) == 114) &&
   (ints_get(s, pos + 8, 0) == 114) &&
   (ints_get(s, pos + 9, 0) == 101) &&
   (ints_get(s, pos + 10, 0) == 110) &&
   (ints_get(s, pos + 11, 0) == 116) &&
   (ints_get(s, pos + 12, 0) == 76) &&
   (ints_get(s, pos + 13, 0) == 105) &&
   (ints_get(s, pos + 14, 0) == 109) &&
   (ints_get(s, pos + 15, 0) == 105) &&
   (ints_get(s, pos + 16, 0) == 116)) ? 1 : 0;

// 6: "labels" (6)
fn eq_labels(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) &&
   (ints_get(s, pos + 0, 0) == 108) &&
   (ints_get(s, pos + 1, 0) == 97) &&
   (ints_get(s, pos + 2, 0) == 98) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 108) &&
   (ints_get(s, pos + 5, 0) == 115)) ? 1 : 0;

// 7: "assignees" (9)
fn eq_assignees(s:ints, pos:int, slen:int) -> int =
  ((slen == 9) &&
   (ints_get(s, pos + 0, 0) == 97) &&
   (ints_get(s, pos + 1, 0) == 115) &&
   (ints_get(s, pos + 2, 0) == 115) &&
   (ints_get(s, pos + 3, 0) == 105) &&
   (ints_get(s, pos + 4, 0) == 103) &&
   (ints_get(s, pos + 5, 0) == 110) &&
   (ints_get(s, pos + 6, 0) == 101) &&
   (ints_get(s, pos + 7, 0) == 101) &&
   (ints_get(s, pos + 8, 0) == 115)) ? 1 : 0;

// 8: "packageRules" (12)
fn eq_package_rules(s:ints, pos:int, slen:int) -> int =
  ((slen == 12) &&
   (ints_get(s, pos + 0, 0) == 112) &&
   (ints_get(s, pos + 1, 0) == 97) &&
   (ints_get(s, pos + 2, 0) == 99) &&
   (ints_get(s, pos + 3, 0) == 107) &&
   (ints_get(s, pos + 4, 0) == 97) &&
   (ints_get(s, pos + 5, 0) == 103) &&
   (ints_get(s, pos + 6, 0) == 101) &&
   (ints_get(s, pos + 7, 0) == 82) &&
   (ints_get(s, pos + 8, 0) == 117) &&
   (ints_get(s, pos + 9, 0) == 108) &&
   (ints_get(s, pos + 10, 0) == 101) &&
   (ints_get(s, pos + 11, 0) == 115)) ? 1 : 0;

// State slots:
//   4000: err, 4001: pos, 4002: doc_len, 4003: depth, 4004: in_str, 4005: esc
//   4006: in_num, 4007: lit_kind (1=true, 2=false, 3=null), 4008: str_start, 4009: str_len
//   4012: lit_len, 4013: str_is_key, 4014: saw_top_obj, 4015: done_top
//   4016: top_key_cnt, 4020: num_val, 4021: num_digits, 4022: num_bad
//   4029: top_expect, 4031: saw_comma
//   4040..4048: seen top-level keys (indexed by key_id 1..8)

fn clr_range_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_range_step, 200, s, 0) in
  wr(s1, 4002, doc_len);

fn cur_expect(s:ints) -> int =
  let d = rd(s, 4003) in
  (d == 0) ? rd(s, 4029) : rd(s, 4140 + d);

fn set_expect(s:ints, e:int) -> ints =
  let d = rd(s, 4003) in
  (d == 0) ? wr(s, 4029, e) : wr(s, 4140 + d, e);

fn cur_kind(s:ints) -> int = rd(s, 4100 + rd(s, 4003));
fn cur_kid(s:ints) -> int = rd(s, 4180 + rd(s, 4003));

fn is_str_arr_key(kid:int) -> int = (kid == 2 || kid == 6 || kid == 7) ? 1 : 0;
fn is_limit_key(kid:int) -> int = (kid == 4 || kid == 5) ? 1 : 0;

fn on_key_depth1(s:ints, st:int, slen:int) -> ints =
  let kid =
    (eq_schema(s, st, slen) == 1) ? 1 :
    (eq_extends(s, st, slen) == 1) ? 2 :
    (eq_automerge(s, st, slen) == 1) ? 3 :
    (eq_pr_hourly(s, st, slen) == 1) ? 4 :
    (eq_pr_concurrent(s, st, slen) == 1) ? 5 :
    (eq_labels(s, st, slen) == 1) ? 6 :
    (eq_assignees(s, st, slen) == 1) ? 7 :
    (eq_package_rules(s, st, slen) == 1) ? 8 : 0 in
  (kid == 0) ? wr(s, 4000, 10) :
  let seen = rd(s, 4040 + kid) in
  (seen == 1) ? wr(s, 4000, 20) :
  let s1 = wr(s, 4040 + kid, 1) in
  let cnt = rd(s1, 4016) in
  let s2 = wr(s1, 4016, cnt + 1) in
  let s3 = wr(s2, 4180 + 1, kid) in
  set_expect(s3, 2);

fn finish_str(s:ints) -> ints =
  let d = rd(s, 4003) in
  let is_k = rd(s, 4013) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let s0 = wr(s, 4004, 0) in
  let s1 = wr(s0, 4005, 0) in
  (is_k == 1) ?
    ((d == 1) ? on_key_depth1(s1, st, slen) : set_expect(s1, 2)) :
  let kid = rd(s1, 4180 + d) in
  let knd = rd(s1, 4100 + d) in
  (d == 1 && kid == 1) ?
    ((has_https_prefix(s1, st, slen) == 1) ? set_expect(s1, 4) : wr(s1, 4000, 31)) :
  (d == 1 && kid != 1) ?
    wr(s1, 4000, 32) :
  (d == 2 && knd == 2 && is_str_arr_key(kid) == 1) ?
    ((slen >= 1) ? set_expect(s1, 4) : wr(s1, 4000, 33)) :
  (d == 2 && knd == 2 && kid == 8) ?
    wr(s1, 4000, 34) :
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
    (d == 1 && kid == 3) ?
      ((lk == 1 || lk == 2) ? set_expect(s2, 4) : wr(s2, 4000, 41)) :
    (d == 1 && kid != 3) ?
      wr(s2, 4000, 42) :
    (d == 2 && knd == 2) ?
      wr(s2, 4000, 43) :
    set_expect(s2, 4) :
  wr(s, 4012, nll);

fn finish_num(s:ints) -> ints =
  let d = rd(s, 4003) in
  let kid = rd(s, 4180 + d) in
  let knd = rd(s, 4100 + d) in
  let nval = rd(s, 4020) in
  let ndig = rd(s, 4021) in
  let nbad = rd(s, 4022) in
  let s1 = wr(s, 4006, 0) in
  (d == 1 && is_limit_key(kid) == 1) ?
    ((nbad == 0 && ndig >= 1 && nval >= 0 && nval <= 100) ? set_expect(s1, 4) : wr(s1, 4000, 51)) :
  (d == 1 && is_limit_key(kid) == 0) ?
    wr(s1, 4000, 52) :
  (d == 2 && knd == 2) ?
    wr(s1, 4000, 53) :
  set_expect(s1, 4);

fn is_num_char(c:int) -> int =
  (is_digit(c) == 1 || c == 45 || c == 43 || c == 46 || c == 101 || c == 69) ? 1 : 0;

fn step_in_num_char(s:ints, c:int) -> ints =
  (is_digit(c) == 1) ?
    let nv = rd(s, 4020) in
    let nd = rd(s, 4021) in
    let s1 = wr(s, 4021, nd + 1) in
    ((nv > 1000) ? wr(s1, 4022, 1) : wr(s1, 4020, nv * 10 + (c - 48))) :
  wr(s, 4022, 1);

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
  (d == 1) ? wr(s, 4000, 61) :
  (d == 2 && knd == 2 && is_str_arr_key(kid) == 1) ? wr(s, 4000, 62) :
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
  (d == 1 && is_str_arr_key(kid) == 0 && kid != 8) ? wr(s, 4000, 63) :
  (d == 2 && knd == 2) ? wr(s, 4000, 64) :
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
  (is_digit(c) == 1) ?
    let s2 = wr(s1, 4006, 1) in
    let s3 = wr(s2, 4020, c - 48) in
    let s4 = wr(s3, 4021, 1) in
    wr(s4, 4022, 0) :
  (c == 45) ?
    let s2 = wr(s1, 4006, 1) in
    let s3 = wr(s2, 4020, 0) in
    let s4 = wr(s3, 4021, 0) in
    wr(s4, 4022, 1) :
  wr(s1, 4000, 5);

fn step_doc(s:ints, i:int, d:int) -> ints =
  (rd(s, 4000) != 0) ? s :
  let c = rd(s, 1000 + i) in
  (is_ctrl_bad(c) == 1) ? wr(s, 4000, 1) :
  (rd(s, 4004) == 1) ? step_in_str(s, c) :
  (rd(s, 4007) != 0) ? step_in_lit(s, c) :
  (rd(s, 4006) == 1) ?
    ((is_num_char(c) == 1) ? step_in_num_char(s, c) :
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

// Byte-writing helper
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

// Common key writers (write `"<key>":` starting at offset o)
// "$schema": (10 bytes)
fn kw_schema(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 36, 115, 99, 104, 101, 109, 97) in
  p4(s1, o + 8, 34, 58, 0, 0);
// "extends": (10 bytes)
fn kw_extends(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 101, 120, 116, 101, 110, 100, 115) in
  p4(s1, o + 8, 34, 58, 0, 0);
// "automerge": (12 bytes)
fn kw_automerge(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 97, 117, 116, 111, 109, 101, 114) in
  p4(s1, o + 8, 103, 101, 34, 58);
// "prHourlyLimit": (16 bytes)
fn kw_pr_hourly(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 112, 114, 72, 111, 117, 114, 108) in
  p8(s1, o + 8, 121, 76, 105, 109, 105, 116, 34, 58);
// "prConcurrentLimit": (20 bytes)
fn kw_pr_concurrent(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 112, 114, 67, 111, 110, 99, 117) in
  let s2 = p8(s1, o + 8, 114, 114, 101, 110, 116, 76, 105, 109) in
  p4(s2, o + 16, 105, 116, 34, 58);
// "labels": (9 bytes)
fn kw_labels(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 108, 97, 98, 101, 108, 115, 34) in
  p1(s1, o + 8, 58);
// "assignees": (12 bytes)
fn kw_assignees(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 97, 115, 115, 105, 103, 110, 101) in
  p4(s1, o + 8, 101, 115, 34, 58);
// "packageRules": (15 bytes)
fn kw_pkg_rules(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 112, 97, 99, 107, 97, 103, 101) in
  let s2 = p4(s1, o + 8, 82, 117, 108, 101) in
  let s3 = p1(s2, o + 12, 115) in
  let s4 = p1(s3, o + 13, 34) in
  p1(s4, o + 14, 58);

// Helpers for common values
// "https://x.io" (14 bytes incl quotes)
fn vw_https(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 104, 116, 116, 112, 115, 58, 47) in
  let s2 = p4(s1, o + 8, 47, 120, 46, 105) in
  let s3 = p1(s2, o + 12, 111) in
  p1(s3, o + 13, 34);
// "http://x.io" (13 bytes incl quotes)
fn vw_http(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 104, 116, 116, 112, 58, 47, 47) in
  let s2 = p4(s1, o + 8, 120, 46, 105, 111) in
  p1(s2, o + 12, 34);
// "https://" (10 bytes incl quotes)
fn vw_https_bare(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 104, 116, 116, 112, 115, 58, 47) in
  let s2 = p1(s1, o + 8, 47) in
  p1(s2, o + 9, 34);
// ["a"] (5 bytes)
fn vw_arr_a(s:ints, o:int) -> ints =
  let s1 = p4(s, o, 91, 34, 97, 34) in
  p1(s1, o + 4, 93);
// ["a","b"] (9 bytes)
fn vw_arr_ab(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 91, 34, 97, 34, 44, 34, 98, 34) in
  p1(s1, o + 8, 93);
// true (4 bytes)
fn vw_true(s:ints, o:int) -> ints = p4(s, o, 116, 114, 117, 101);
// false (5 bytes)
fn vw_false(s:ints, o:int) -> ints =
  let s1 = p4(s, o, 102, 97, 108, 115) in
  p1(s1, o + 4, 101);
// null (4 bytes)
fn vw_null(s:ints, o:int) -> ints = p4(s, o, 110, 117, 108, 108);

// === 44 Self-Test Vectors ===
// T00 valid: {"$schema":"https://x.io"} (26 bytes)
fn t00(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_schema(s2, 1) in
  let s4 = vw_https(s3, 11) in
  let s5 = p1(s4, 25, 125) in
  rec_test(s5, 0, 26, 1);

// T01 valid: {"extends":["a"]} (17 bytes)
fn t01(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = vw_arr_a(s3, 11) in
  let s5 = p1(s4, 16, 125) in
  rec_test(s5, 1, 17, 1);

// T02 valid: {"extends":["a","b"]} (21 bytes)
fn t02(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = vw_arr_ab(s3, 11) in
  let s5 = p1(s4, 20, 125) in
  rec_test(s5, 2, 21, 1);

// T03 valid: {"automerge":true} (18 bytes)
fn t03(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = vw_true(s3, 13) in
  let s5 = p1(s4, 17, 125) in
  rec_test(s5, 3, 18, 1);

// T04 valid: {"automerge":false} (19 bytes)
fn t04(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = vw_false(s3, 13) in
  let s5 = p1(s4, 18, 125) in
  rec_test(s5, 4, 19, 1);

// T05 valid: {"prHourlyLimit":0} (19 bytes)
fn t05(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p1(s3, 17, 48) in
  let s5 = p1(s4, 18, 125) in
  rec_test(s5, 5, 19, 1);

// T06 valid: {"prHourlyLimit":10} (20 bytes)
fn t06(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p1(s3, 17, 49) in
  let s5 = p1(s4, 18, 48) in
  let s6 = p1(s5, 19, 125) in
  rec_test(s6, 6, 20, 1);

// T07 valid: {"prHourlyLimit":100} (21 bytes)
fn t07(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p4(s3, 17, 49, 48, 48, 125) in
  rec_test(s4, 7, 21, 1);

// T08 valid: {"prConcurrentLimit":0} (23 bytes)
fn t08(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_concurrent(s2, 1) in
  let s4 = p1(s3, 21, 48) in
  let s5 = p1(s4, 22, 125) in
  rec_test(s5, 8, 23, 1);

// T09 valid: {"prConcurrentLimit":25} (24 bytes)
fn t09(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_concurrent(s2, 1) in
  let s4 = p1(s3, 21, 50) in
  let s5 = p1(s4, 22, 53) in
  let s6 = p1(s5, 23, 125) in
  rec_test(s6, 9, 24, 1);

// T10 valid: {"prConcurrentLimit":100} (25 bytes)
fn t10(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_concurrent(s2, 1) in
  let s4 = p4(s3, 21, 49, 48, 48, 125) in
  rec_test(s4, 10, 25, 1);

// T11 valid: {"labels":["a","b"]} (20 bytes)
fn t11(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_labels(s2, 1) in
  let s4 = vw_arr_ab(s3, 10) in
  let s5 = p1(s4, 19, 125) in
  rec_test(s5, 11, 20, 1);

// T12 valid: {"assignees":["a"]} (19 bytes)
fn t12(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_assignees(s2, 1) in
  let s4 = vw_arr_a(s3, 13) in
  let s5 = p1(s4, 18, 125) in
  rec_test(s5, 12, 19, 1);

// T13 valid: combined full config with packageRules=[{"a":true}]
fn t13(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_schema(s2, 1) in
  let s4 = vw_https(s3, 11) in
  let s5 = p1(s4, 25, 44) in
  let s6 = kw_extends(s5, 26) in
  let s7 = vw_arr_a(s6, 36) in
  let s8 = p1(s7, 41, 44) in
  let s9 = kw_automerge(s8, 42) in
  let s10 = vw_true(s9, 54) in
  let s11 = p1(s10, 58, 44) in
  let s12 = kw_pr_hourly(s11, 59) in
  let s13 = p1(s12, 75, 50) in
  let s14 = p1(s13, 76, 44) in
  let s15 = kw_pr_concurrent(s14, 77) in
  let s16 = p1(s15, 97, 53) in
  let s17 = p1(s16, 98, 44) in
  let s18 = kw_labels(s17, 99) in
  let s19 = vw_arr_a(s18, 108) in
  let s20 = p1(s19, 113, 44) in
  let s21 = kw_assignees(s20, 114) in
  let s22 = vw_arr_a(s21, 126) in
  let s23 = p1(s22, 131, 44) in
  let s24 = kw_pkg_rules(s23, 132) in
  let s25 = p8(s24, 147, 91, 123, 34, 97, 34, 58, 116, 114) in
  let s26 = p4(s25, 155, 117, 101, 125, 93) in
  let s27 = p1(s26, 159, 125) in
  rec_test(s27, 13, 160, 1);

// T14 invalid: empty doc
fn t14(s:ints) -> ints = rec_test(cb(s), 14, 0, 0);

// T15 invalid: empty object {}
fn t15(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = p1(s2, 1, 125) in
  rec_test(s3, 15, 2, 0);

// T16 invalid: root array []
fn t16(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 91) in
  let s3 = p1(s2, 1, 93) in
  rec_test(s3, 16, 2, 0);

// T17 invalid: unclosed brace {"automerge":true
fn t17(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = vw_true(s3, 13) in
  rec_test(s4, 17, 17, 0);

// T18 invalid: trailing comma in object {"automerge":true,}
fn t18(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = vw_true(s3, 13) in
  let s5 = p1(s4, 17, 44) in
  let s6 = p1(s5, 18, 125) in
  rec_test(s6, 18, 19, 0);

// T19 invalid: trailing comma in array {"extends":["a",]}
fn t19(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 91, 34, 97, 34) in
  let s5 = p4(s4, 15, 44, 93, 125, 0) in
  rec_test(s5, 19, 18, 0);

// T20 invalid: trailing garbage {"automerge":true}x
fn t20(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = vw_true(s3, 13) in
  let s5 = p1(s4, 17, 125) in
  let s6 = p1(s5, 18, 120) in
  rec_test(s6, 20, 19, 0);

// T21 invalid: unknown top-level key {"foo":"bar"}
fn t21(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p8(s1, 0, 123, 34, 102, 111, 111, 34, 58, 34) in
  let s3 = p4(s2, 8, 98, 97, 114, 34) in
  let s4 = p1(s3, 12, 125) in
  rec_test(s4, 21, 13, 0);

// T22 invalid: duplicate $schema key
fn t22(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_schema(s2, 1) in
  let s4 = vw_https(s3, 11) in
  let s5 = p1(s4, 25, 44) in
  let s6 = kw_schema(s5, 26) in
  let s7 = vw_https(s6, 36) in
  let s8 = p1(s7, 50, 125) in
  rec_test(s8, 22, 51, 0);

// T23 invalid: duplicate extends key
fn t23(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = vw_arr_a(s3, 11) in
  let s5 = p1(s4, 16, 44) in
  let s6 = kw_extends(s5, 17) in
  let s7 = vw_arr_a(s6, 27) in
  let s8 = p1(s7, 32, 125) in
  rec_test(s8, 23, 33, 0);

// T24 invalid: duplicate automerge key
fn t24(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = vw_true(s3, 13) in
  let s5 = p1(s4, 17, 44) in
  let s6 = kw_automerge(s5, 18) in
  let s7 = vw_false(s6, 30) in
  let s8 = p1(s7, 35, 125) in
  rec_test(s8, 24, 36, 0);

// T25 invalid: duplicate labels key
fn t25(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_labels(s2, 1) in
  let s4 = vw_arr_a(s3, 10) in
  let s5 = p1(s4, 15, 44) in
  let s6 = kw_labels(s5, 16) in
  let s7 = vw_arr_a(s6, 25) in
  let s8 = p1(s7, 30, 125) in
  rec_test(s8, 25, 31, 0);

// T26 invalid: $schema with http:// instead of https://
fn t26(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_schema(s2, 1) in
  let s4 = vw_http(s3, 11) in
  let s5 = p1(s4, 24, 125) in
  rec_test(s5, 26, 25, 0);

// T27 invalid: $schema with bare "https://"
fn t27(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_schema(s2, 1) in
  let s4 = vw_https_bare(s3, 11) in
  let s5 = p1(s4, 21, 125) in
  rec_test(s5, 27, 22, 0);

// T28 invalid: $schema not a string (123)
fn t28(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_schema(s2, 1) in
  let s4 = p4(s3, 11, 49, 50, 51, 125) in
  rec_test(s4, 28, 15, 0);

// T29 invalid: extends not an array ("a")
fn t29(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 34, 97, 34, 125) in
  rec_test(s4, 29, 15, 0);

// T30 invalid: extends element is number [42]
fn t30(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 91, 52, 50, 93) in
  let s5 = p1(s4, 15, 125) in
  rec_test(s5, 30, 16, 0);

// T31 invalid: extends element is empty string [""]
fn t31(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_extends(s2, 1) in
  let s4 = p4(s3, 11, 91, 34, 34, 93) in
  let s5 = p1(s4, 15, 125) in
  rec_test(s5, 31, 16, 0);

// T32 invalid: automerge is string "true"
fn t32(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_automerge(s2, 1) in
  let s4 = p1(s3, 13, 34) in
  let s5 = vw_true(s4, 14) in
  let s6 = p1(s5, 18, 34) in
  let s7 = p1(s6, 19, 125) in
  rec_test(s7, 32, 20, 0);

// T33 invalid: prHourlyLimit negative (-1)
fn t33(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p4(s3, 17, 45, 49, 125, 0) in
  rec_test(s4, 33, 20, 0);

// T34 invalid: prHourlyLimit out of range (101)
fn t34(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p4(s3, 17, 49, 48, 49, 125) in
  rec_test(s4, 34, 21, 0);

// T35 invalid: prHourlyLimit float (1.5)
fn t35(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p4(s3, 17, 49, 46, 53, 125) in
  rec_test(s4, 35, 21, 0);

// T36 invalid: prHourlyLimit string ("5")
fn t36(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_hourly(s2, 1) in
  let s4 = p4(s3, 17, 34, 53, 34, 125) in
  rec_test(s4, 36, 21, 0);

// T37 invalid: prConcurrentLimit negative (-5)
fn t37(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_concurrent(s2, 1) in
  let s4 = p4(s3, 21, 45, 53, 125, 0) in
  rec_test(s4, 37, 24, 0);

// T38 invalid: prConcurrentLimit out of range (101)
fn t38(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pr_concurrent(s2, 1) in
  let s4 = p4(s3, 21, 49, 48, 49, 125) in
  rec_test(s4, 38, 25, 0);

// T39 invalid: labels element is bool [true]
fn t39(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_labels(s2, 1) in
  let s4 = p1(s3, 10, 91) in
  let s5 = vw_true(s4, 11) in
  let s6 = p1(s5, 15, 93) in
  let s7 = p1(s6, 16, 125) in
  rec_test(s7, 39, 17, 0);

// T40 invalid: labels element is empty string [""]
fn t40(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_labels(s2, 1) in
  let s4 = p4(s3, 10, 91, 34, 34, 93) in
  let s5 = p1(s4, 14, 125) in
  rec_test(s5, 40, 15, 0);

// T41 invalid: assignees element is null [null]
fn t41(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_assignees(s2, 1) in
  let s4 = p1(s3, 13, 91) in
  let s5 = vw_null(s4, 14) in
  let s6 = p1(s5, 18, 93) in
  let s7 = p1(s6, 19, 125) in
  rec_test(s7, 41, 20, 0);

// T42 invalid: packageRules element is string ["x"]
fn t42(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_pkg_rules(s2, 1) in
  let s4 = p4(s3, 16, 91, 34, 120, 34) in
  let s5 = p1(s4, 20, 93) in
  let s6 = p1(s5, 21, 125) in
  rec_test(s6, 42, 22, 0);

// T43 invalid: control byte inside string {"labels":["a\x01b"]}
fn t43(s:ints) -> ints =
  let s1 = cb(s) in
  let s2 = p1(s1, 0, 123) in
  let s3 = kw_labels(s2, 1) in
  let s4 = p8(s3, 10, 91, 34, 97, 1, 98, 34, 93, 125) in
  rec_test(s4, 43, 18, 0);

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
  wr(s51, 7, 1380865620);

fn main(s:ints) -> ints = run_tests(s);
