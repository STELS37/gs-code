// markdownlint .markdownlint.json configuration validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x4D444C54 "MDLT")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active .markdownlint.json document bytes
//   4000..4039 : JSON parser FSM & top-level state registers
//   4040..4119 : Seen top-level key flags (indexed by key_id 1..64)
//   4120..4151 : Container stack (kind: 1=obj, 2=arr) indexed by depth
//   4160..4191 : Expect stack (0=top, 1=key, 2=colon, 3=val, 4=comma_or_end)
//   4200..4231 : Per-depth key_id / option_id stack

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_esc_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

// Key matchers
// "default" (7) -> kid 1
fn eq_default(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) &&
   (ints_get(s, pos + 0, 0) == 100) &&
   (ints_get(s, pos + 1, 0) == 101) &&
   (ints_get(s, pos + 2, 0) == 102) &&
   (ints_get(s, pos + 3, 0) == 97) &&
   (ints_get(s, pos + 4, 0) == 117) &&
   (ints_get(s, pos + 5, 0) == 108) &&
   (ints_get(s, pos + 6, 0) == 116)) ? 1 : 0;

// "MD###" where 001..056 -> returns 2..57, else 0
fn match_md_rule(s:ints, pos:int, slen:int) -> int =
  (slen != 5) ? 0 :
  let c0 = ints_get(s, pos + 0, 0) in
  let c1 = ints_get(s, pos + 1, 0) in
  let c2 = ints_get(s, pos + 2, 0) in
  let c3 = ints_get(s, pos + 3, 0) in
  let c4 = ints_get(s, pos + 4, 0) in
  (c0 != 77 || c1 != 68 || is_digit(c2) == 0 || is_digit(c3) == 0 || is_digit(c4) == 0) ? 0 :
  let num = (c2 - 48) * 100 + (c3 - 48) * 10 + (c4 - 48) in
  (num >= 1 && num <= 56) ? (num + 1) : 0;

// "line_length" (11)
fn eq_line_length(s:ints, pos:int, slen:int) -> int =
  ((slen == 11) &&
   (ints_get(s, pos + 0, 0) == 108) &&
   (ints_get(s, pos + 1, 0) == 105) &&
   (ints_get(s, pos + 2, 0) == 110) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 95) &&
   (ints_get(s, pos + 5, 0) == 108) &&
   (ints_get(s, pos + 6, 0) == 101) &&
   (ints_get(s, pos + 7, 0) == 110) &&
   (ints_get(s, pos + 8, 0) == 103) &&
   (ints_get(s, pos + 9, 0) == 116) &&
   (ints_get(s, pos + 10, 0) == 104)) ? 1 : 0;

// "line-length" (11)
fn eq_line_length_dash(s:ints, pos:int, slen:int) -> int =
  ((slen == 11) &&
   (ints_get(s, pos + 0, 0) == 108) &&
   (ints_get(s, pos + 1, 0) == 105) &&
   (ints_get(s, pos + 2, 0) == 110) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 45) &&
   (ints_get(s, pos + 5, 0) == 108) &&
   (ints_get(s, pos + 6, 0) == 101) &&
   (ints_get(s, pos + 7, 0) == 110) &&
   (ints_get(s, pos + 8, 0) == 103) &&
   (ints_get(s, pos + 9, 0) == 116) &&
   (ints_get(s, pos + 10, 0) == 104)) ? 1 : 0;

// "indent" (6)
fn eq_indent(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) &&
   (ints_get(s, pos + 0, 0) == 105) &&
   (ints_get(s, pos + 1, 0) == 110) &&
   (ints_get(s, pos + 2, 0) == 100) &&
   (ints_get(s, pos + 3, 0) == 101) &&
   (ints_get(s, pos + 4, 0) == 110) &&
   (ints_get(s, pos + 5, 0) == 116)) ? 1 : 0;

// "ul-indent" (9)
fn eq_ul_indent(s:ints, pos:int, slen:int) -> int =
  ((slen == 9) &&
   (ints_get(s, pos + 0, 0) == 117) &&
   (ints_get(s, pos + 1, 0) == 108) &&
   (ints_get(s, pos + 2, 0) == 45) &&
   (ints_get(s, pos + 3, 0) == 105) &&
   (ints_get(s, pos + 4, 0) == 110) &&
   (ints_get(s, pos + 5, 0) == 100) &&
   (ints_get(s, pos + 6, 0) == 101) &&
   (ints_get(s, pos + 7, 0) == 110) &&
   (ints_get(s, pos + 8, 0) == 116)) ? 1 : 0;

// "single-h1" (9)
fn eq_single_h1(s:ints, pos:int, slen:int) -> int =
  ((slen == 9) &&
   (ints_get(s, pos + 0, 0) == 115) &&
   (ints_get(s, pos + 1, 0) == 105) &&
   (ints_get(s, pos + 2, 0) == 110) &&
   (ints_get(s, pos + 3, 0) == 103) &&
   (ints_get(s, pos + 4, 0) == 108) &&
   (ints_get(s, pos + 5, 0) == 101) &&
   (ints_get(s, pos + 6, 0) == 45) &&
   (ints_get(s, pos + 7, 0) == 104) &&
   (ints_get(s, pos + 8, 0) == 49)) ? 1 : 0;

// "first-line-h1" (13)
fn eq_first_line_h1(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) &&
   (ints_get(s, pos + 0, 0) == 102) &&
   (ints_get(s, pos + 1, 0) == 105) &&
   (ints_get(s, pos + 2, 0) == 114) &&
   (ints_get(s, pos + 3, 0) == 115) &&
   (ints_get(s, pos + 4, 0) == 116) &&
   (ints_get(s, pos + 5, 0) == 45) &&
   (ints_get(s, pos + 6, 0) == 108) &&
   (ints_get(s, pos + 7, 0) == 105) &&
   (ints_get(s, pos + 8, 0) == 110) &&
   (ints_get(s, pos + 9, 0) == 101) &&
   (ints_get(s, pos + 10, 0) == 45) &&
   (ints_get(s, pos + 11, 0) == 104) &&
   (ints_get(s, pos + 12, 0) == 49)) ? 1 : 0;

// "no-inline-html" (14)
fn eq_no_inline_html(s:ints, pos:int, slen:int) -> int =
  ((slen == 14) &&
   (ints_get(s, pos + 0, 0) == 110) &&
   (ints_get(s, pos + 1, 0) == 111) &&
   (ints_get(s, pos + 2, 0) == 45) &&
   (ints_get(s, pos + 3, 0) == 105) &&
   (ints_get(s, pos + 4, 0) == 110) &&
   (ints_get(s, pos + 5, 0) == 108) &&
   (ints_get(s, pos + 6, 0) == 105) &&
   (ints_get(s, pos + 7, 0) == 110) &&
   (ints_get(s, pos + 8, 0) == 101) &&
   (ints_get(s, pos + 9, 0) == 45) &&
   (ints_get(s, pos + 10, 0) == 104) &&
   (ints_get(s, pos + 11, 0) == 116) &&
   (ints_get(s, pos + 12, 0) == 109) &&
   (ints_get(s, pos + 13, 0) == 108)) ? 1 : 0;

// State slots:
//   4000: err, 4001: pos, 4002: doc_len, 4003: depth, 4004: in_str, 4005: esc
//   4006: in_num, 4007: lit_kind (1=true, 2=false, 3=null), 4008: str_start, 4009: str_len
//   4012: lit_len, 4013: str_is_key, 4014: saw_top_obj, 4015: done_top
//   4016: top_key_cnt, 4020: num_val, 4021: num_digits, 4022: num_bad
//   4029: top_expect, 4031: saw_comma

fn clr_range_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_range_step, 240, s, 0) in
  wr(s1, 4002, doc_len);

fn cur_expect(s:ints) -> int =
  let d = rd(s, 4003) in
  (d == 0) ? rd(s, 4029) : rd(s, 4160 + d);

fn set_expect(s:ints, e:int) -> ints =
  let d = rd(s, 4003) in
  (d == 0) ? wr(s, 4029, e) : wr(s, 4160 + d, e);

fn on_key_depth1(s:ints, st:int, slen:int) -> ints =
  let md = match_md_rule(s, st, slen) in
  let kid =
    (eq_default(s, st, slen) == 1) ? 1 :
    (md > 0) ? md :
    (eq_line_length(s, st, slen) == 1) ? 58 :
    (eq_line_length_dash(s, st, slen) == 1) ? 59 :
    (eq_indent(s, st, slen) == 1) ? 60 :
    (eq_ul_indent(s, st, slen) == 1) ? 61 :
    (eq_single_h1(s, st, slen) == 1) ? 62 :
    (eq_first_line_h1(s, st, slen) == 1) ? 63 :
    (eq_no_inline_html(s, st, slen) == 1) ? 64 : 0 in
  (kid == 0) ? wr(s, 4000, 10) :
  let seen = rd(s, 4040 + kid) in
  (seen == 1) ? wr(s, 4000, 20) :
  let s1 = wr(s, 4040 + kid, 1) in
  let cnt = rd(s1, 4016) in
  let s2 = wr(s1, 4016, cnt + 1) in
  let s3 = wr(s2, 4200 + 1, kid) in
  set_expect(s3, 2);

// At depth 2 (rule options object): track option_id 1=line_length, 2=indent, 0=other
fn on_key_depth2(s:ints, st:int, slen:int) -> ints =
  let oid =
    (eq_line_length(s, st, slen) == 1) ? 1 :
    (eq_indent(s, st, slen) == 1) ? 2 : 0 in
  let s1 = wr(s, 4200 + 2, oid) in
  set_expect(s1, 2);

fn finish_str(s:ints) -> ints =
  let d = rd(s, 4003) in
  let is_k = rd(s, 4013) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let s0 = wr(s, 4004, 0) in
  let s1 = wr(s0, 4005, 0) in
  (is_k == 1) ?
    ((d == 1) ? on_key_depth1(s1, st, slen) :
     (d == 2) ? on_key_depth2(s1, st, slen) :
     set_expect(s1, 2)) :
  (d == 1) ? wr(s1, 4000, 31) :
  let oid = rd(s1, 4200 + 2) in
  (d == 2 && (oid == 1 || oid == 2)) ? wr(s1, 4000, 32) :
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
    let oid = rd(s, 4200 + 2) in
    let s1 = wr(s, 4007, 0) in
    let s2 = wr(s1, 4012, 0) in
    (d == 1) ?
      ((lk == 1 || lk == 2) ? set_expect(s2, 4) : wr(s2, 4000, 41)) :
    (d == 2 && (oid == 1 || oid == 2)) ?
      wr(s2, 4000, 42) :
    set_expect(s2, 4) :
  wr(s, 4012, nll);

fn finish_num(s:ints) -> ints =
  let d = rd(s, 4003) in
  let oid = rd(s, 4200 + 2) in
  let nval = rd(s, 4020) in
  let ndig = rd(s, 4021) in
  let nbad = rd(s, 4022) in
  let s1 = wr(s, 4006, 0) in
  (d == 1) ? wr(s1, 4000, 51) :
  (d == 2 && oid == 1) ?
    ((nbad == 0 && ndig >= 1 && nval >= 1 && nval <= 500) ? set_expect(s1, 4) : wr(s1, 4000, 52)) :
  (d == 2 && oid == 2) ?
    ((nbad == 0 && ndig >= 1 && nval >= 1 && nval <= 16) ? set_expect(s1, 4) : wr(s1, 4000, 53)) :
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
  let kid = rd(s, 4200 + 1) in
  let oid = rd(s, 4200 + 2) in
  (d >= 16) ? wr(s, 4000, 6) :
  (d == 0) ?
    ((rd(s, 4014) == 1) ? wr(s, 4000, 7) :
     let s1 = wr(s, 4014, 1) in
     let s2 = wr(s1, 4003, 1) in
     let s3 = wr(s2, 4120 + 1, 1) in
     let s4 = wr(s3, 4160 + 1, 1) in
     wr(s4, 4031, 0)) :
  (exp != 3) ? wr(s, 4000, 8) :
  (d == 1 && kid == 1) ? wr(s, 4000, 61) :
  (d == 2 && (oid == 1 || oid == 2)) ? wr(s, 4000, 62) :
  let nd = d + 1 in
  let s1 = wr(s, 4003, nd) in
  let s2 = wr(s1, 4120 + nd, 1) in
  let s3 = wr(s2, 4160 + nd, 1) in
  let s4 = wr(s3, 4200 + nd, 0) in
  wr(s4, 4031, 0);

fn on_open_arr(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let oid = rd(s, 4200 + 2) in
  (d >= 16) ? wr(s, 4000, 6) :
  (d == 0) ? wr(s, 4000, 9) :
  (exp != 3) ? wr(s, 4000, 8) :
  (d == 1) ? wr(s, 4000, 63) :
  (d == 2 && (oid == 1 || oid == 2)) ? wr(s, 4000, 64) :
  let nd = d + 1 in
  let s1 = wr(s, 4003, nd) in
  let s2 = wr(s1, 4120 + nd, 2) in
  let s3 = wr(s2, 4160 + nd, 3) in
  let s4 = wr(s3, 4200 + nd, 0) in
  wr(s4, 4031, 0);

fn on_close_obj(s:ints) -> ints =
  let d = rd(s, 4003) in
  let knd = rd(s, 4120 + d) in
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
  let knd = rd(s, 4120 + d) in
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
  let knd = rd(s, 4120 + d) in
  (d == 0 || exp != 4) ? wr(s, 4000, 5) :
  let s1 = wr(s, 4031, 1) in
  (knd == 1) ? set_expect(s1, 1) : set_expect(s1, 3);

fn on_colon(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let knd = rd(s, 4120 + d) in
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

// Common key writers (write `"<key>":` at offset o)
// "default": (10 bytes)
fn kw_default(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 100, 101, 102, 97, 117, 108, 116) in
  p4(s1, o + 8, 34, 58, 0, 0);
// "MD###": (8 bytes)
fn kw_md(s:ints, o:int, d1:int, d2:int, d3:int) -> ints =
  p8(s, o, 34, 77, 68, d1, d2, d3, 34, 58);
// "line_length": (14 bytes)
fn kw_line_len(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 108, 105, 110, 101, 95, 108, 101) in
  let s2 = p4(s1, o + 8, 110, 103, 116, 104) in
  let s3 = p1(s2, o + 12, 34) in
  p1(s3, o + 13, 58);
// "indent": (9 bytes)
fn kw_indent(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 34, 105, 110, 100, 101, 110, 116, 34) in
  p1(s1, o + 8, 58);
// true (4), false (5), null (4)
fn vw_true(s:ints, o:int) -> ints = p4(s, o, 116, 114, 117, 101);
fn vw_false(s:ints, o:int) -> ints =
  let s1 = p4(s, o, 102, 97, 108, 115) in
  p1(s1, o + 4, 101);
fn vw_null(s:ints, o:int) -> ints = p4(s, o, 110, 117, 108, 108);

// === 44 Self-Test Vectors ===
// T00 valid: {"default":true} (16)
fn t00(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_true(s3, 11) in let s5 = p1(s4, 15, 125) in rec_test(s5, 0, 16, 1);

// T01 valid: {"default":false} (17)
fn t01(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_false(s3, 11) in let s5 = p1(s4, 16, 125) in rec_test(s5, 1, 17, 1);

// T02 valid: {"MD001":true} (14)
fn t02(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 49) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 2, 14, 1);

// T03 valid: {"MD013":false} (15)
fn t03(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = vw_false(s3, 9) in let s5 = p1(s4, 14, 125) in rec_test(s5, 3, 15, 1);

// T04 valid: {"MD056":true} (14)
fn t04(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 53, 54) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 4, 14, 1);

// T05 valid: {"MD013":{"line_length":120}} (29)
fn t05(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p4(s5, 24, 49, 50, 48, 125) in let s7 = p1(s6, 28, 125) in rec_test(s7, 5, 29, 1);

// T06 valid: {"MD013":{"line_length":1}} (27)
fn t06(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p1(s5, 24, 49) in let s7 = p1(s6, 25, 125) in let s8 = p1(s7, 26, 125) in
  rec_test(s8, 6, 27, 1);

// T07 valid: {"MD013":{"line_length":500}} (29)
fn t07(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p4(s5, 24, 53, 48, 48, 125) in let s7 = p1(s6, 28, 125) in rec_test(s7, 7, 29, 1);

// T08 valid: {"MD007":{"indent":2}} (22)
fn t08(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 55) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_indent(s4, 10) in
  let s6 = p1(s5, 19, 50) in let s7 = p1(s6, 20, 125) in let s8 = p1(s7, 21, 125) in
  rec_test(s8, 8, 22, 1);

// T09 valid: {"MD007":{"indent":16}} (23)
fn t09(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 55) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_indent(s4, 10) in
  let s6 = p4(s5, 19, 49, 54, 125, 125) in rec_test(s6, 9, 23, 1);

// T10 valid: {"MD033":{"a":["br"]}} (23)
fn t10(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 51, 51) in
  let s4 = p8(s3, 9, 123, 34, 97, 34, 58, 91, 34, 98) in
  let s5 = p4(s4, 17, 114, 34, 93, 125) in let s6 = p1(s5, 21, 125) in rec_test(s6, 10, 22, 1);

// T11 valid: {"line_length":false} (21)
fn t11(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_line_len(s2, 1) in
  let s4 = vw_false(s3, 15) in let s5 = p1(s4, 20, 125) in rec_test(s5, 11, 21, 1);

// T12 valid: {"indent":{"indent":4}} (23)
fn t12(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_indent(s2, 1) in
  let s4 = p1(s3, 10, 123) in let s5 = kw_indent(s4, 11) in
  let s6 = p1(s5, 20, 52) in let s7 = p1(s6, 21, 125) in let s8 = p1(s7, 22, 125) in
  rec_test(s8, 12, 23, 1);

// T13 valid: combined {"default":true,"MD013":{"line_length":100},"MD007":{"indent":2},"MD033":false} (82)
fn t13(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in
  let s3 = kw_default(s2, 1) in let s4 = vw_true(s3, 11) in let s5 = p1(s4, 15, 44) in
  let s6 = kw_md(s5, 16, 48, 49, 51) in let s7 = p1(s6, 24, 123) in
  let s8 = kw_line_len(s7, 25) in let s9 = p4(s8, 39, 49, 48, 48, 125) in
  let s10 = p1(s9, 43, 44) in let s11 = kw_md(s10, 44, 48, 48, 55) in
  let s12 = p1(s11, 52, 123) in let s13 = kw_indent(s12, 53) in
  let s14 = p1(s13, 62, 50) in let s15 = p1(s14, 63, 125) in
  let s16 = p1(s15, 64, 44) in let s17 = kw_md(s16, 65, 48, 51, 51) in
  let s18 = vw_false(s17, 73) in let s19 = p1(s18, 78, 125) in
  rec_test(s19, 13, 79, 1);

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

// T17 invalid: unclosed brace {"default":true
fn t17(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_true(s3, 11) in rec_test(s4, 17, 15, 0);

// T18 invalid: trailing comma in object {"default":true,}
fn t18(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_true(s3, 11) in let s5 = p1(s4, 15, 44) in let s6 = p1(s5, 16, 125) in
  rec_test(s6, 18, 17, 0);

// T19 invalid: trailing comma in rule object {"MD013":{"line_length":80,}}
fn t19(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p4(s5, 24, 56, 48, 44, 125) in let s7 = p1(s6, 28, 125) in
  rec_test(s7, 19, 29, 0);

// T20 invalid: trailing garbage {"default":true}x
fn t20(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_true(s3, 11) in let s5 = p1(s4, 15, 125) in let s6 = p1(s5, 16, 120) in
  rec_test(s6, 20, 17, 0);

// T21 invalid: unknown top-level key {"foo":true}
fn t21(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p8(s1, 0, 123, 34, 102, 111, 111, 34, 58, 116) in
  let s3 = p4(s2, 8, 114, 117, 101, 125) in rec_test(s3, 21, 12, 0);

// T22 invalid: MD000 out of range
fn t22(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 48) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 22, 14, 0);

// T23 invalid: MD057 out of range
fn t23(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 53, 55) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 23, 14, 0);

// T24 invalid: MD999 out of range
fn t24(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 57, 57, 57) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 24, 14, 0);

// T25 invalid: duplicate default key
fn t25(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_true(s3, 11) in let s5 = p1(s4, 15, 44) in let s6 = kw_default(s5, 16) in
  let s7 = vw_false(s6, 26) in let s8 = p1(s7, 31, 125) in rec_test(s8, 25, 32, 0);

// T26 invalid: duplicate MD013 key
fn t26(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 44) in let s6 = kw_md(s5, 14, 48, 49, 51) in
  let s7 = vw_false(s6, 22) in let s8 = p1(s7, 27, 125) in rec_test(s8, 26, 28, 0);

// T27 invalid: duplicate MD007 key
fn t27(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 55) in
  let s4 = vw_true(s3, 9) in let s5 = p1(s4, 13, 44) in let s6 = kw_md(s5, 14, 48, 48, 55) in
  let s7 = vw_false(s6, 22) in let s8 = p1(s7, 27, 125) in rec_test(s8, 27, 28, 0);

// T28 invalid: duplicate line_length key
fn t28(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_line_len(s2, 1) in
  let s4 = vw_true(s3, 15) in let s5 = p1(s4, 19, 44) in let s6 = kw_line_len(s5, 20) in
  let s7 = vw_false(s6, 34) in let s8 = p1(s7, 39, 125) in rec_test(s8, 28, 40, 0);

// T29 invalid: default is string "true"
fn t29(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = p1(s3, 11, 34) in let s5 = vw_true(s4, 12) in let s6 = p1(s5, 16, 34) in
  let s7 = p1(s6, 17, 125) in rec_test(s7, 29, 18, 0);

// T30 invalid: default is number 1
fn t30(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = p1(s3, 11, 49) in let s5 = p1(s4, 12, 125) in rec_test(s5, 30, 13, 0);

// T31 invalid: default is object {}
fn t31(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = p4(s3, 11, 123, 125, 125, 0) in rec_test(s4, 31, 14, 0);

// T32 invalid: default is null
fn t32(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_default(s2, 1) in
  let s4 = vw_null(s3, 11) in let s5 = p1(s4, 15, 125) in rec_test(s5, 32, 16, 0);

// T33 invalid: rule MD013 is string "a"
fn t33(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p4(s3, 9, 34, 97, 34, 125) in rec_test(s4, 33, 13, 0);

// T34 invalid: rule MD013 is number 120
fn t34(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p4(s3, 9, 49, 50, 48, 125) in rec_test(s4, 34, 13, 0);

// T35 invalid: rule MD013 is array []
fn t35(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p4(s3, 9, 91, 93, 125, 0) in rec_test(s4, 35, 12, 0);

// T36 invalid: rule MD013 is null
fn t36(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = vw_null(s3, 9) in let s5 = p1(s4, 13, 125) in rec_test(s5, 36, 14, 0);

// T37 invalid: MD013.line_length == 0
fn t37(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p1(s5, 24, 48) in let s7 = p1(s6, 25, 125) in let s8 = p1(s7, 26, 125) in
  rec_test(s8, 37, 27, 0);

// T38 invalid: MD013.line_length == 501
fn t38(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p4(s5, 24, 53, 48, 49, 125) in let s7 = p1(s6, 28, 125) in rec_test(s7, 38, 29, 0);

// T39 invalid: MD013.line_length == -1
fn t39(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 49, 51) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_line_len(s4, 10) in
  let s6 = p4(s5, 24, 45, 49, 125, 125) in rec_test(s6, 39, 28, 0);

// T40 invalid: MD007.indent == 0
fn t40(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 55) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_indent(s4, 10) in
  let s6 = p1(s5, 19, 48) in let s7 = p1(s6, 20, 125) in let s8 = p1(s7, 21, 125) in
  rec_test(s8, 40, 22, 0);

// T41 invalid: MD007.indent == 17
fn t41(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 48, 55) in
  let s4 = p1(s3, 9, 123) in let s5 = kw_indent(s4, 10) in
  let s6 = p4(s5, 19, 49, 55, 125, 125) in rec_test(s6, 41, 23, 0);

// T42 invalid: control byte inside string {"MD033":{"a":"x\x01y"}}
fn t42(s:ints) -> ints =
  let s1 = cb(s) in let s2 = p1(s1, 0, 123) in let s3 = kw_md(s2, 1, 48, 51, 51) in
  let s4 = p8(s3, 9, 123, 34, 97, 34, 58, 34, 120, 1) in
  let s5 = p4(s4, 17, 121, 34, 125, 125) in rec_test(s5, 42, 21, 0);

// T43 invalid: nesting depth > 16
fn put_nested_step(s:ints, i:int, d:int) -> ints =
  let o = 10 + i * 4 in
  p4(s, o, 123, 34, 97, 34);
fn put_nested_col_step(s:ints, i:int, d:int) -> ints =
  wr(s, 1000 + 10 + i * 5 + 4, 58);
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
  let s3 = kw_md(s2, 1, 48, 51, 51) in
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
  wr(s51, 7, 1296321620);

fn main(s:ints) -> ints = run_tests(s);
