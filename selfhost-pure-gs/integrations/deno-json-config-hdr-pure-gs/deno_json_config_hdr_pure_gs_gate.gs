// Deno deno.json configuration validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x44454E4F "DENO")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active deno.json document bytes
//   4000..4063 : JSON parser FSM & top-level state registers
//   4100..4131 : Container stack (kind: 1=obj, 2=arr) indexed by depth
//   4140..4171 : Expect stack (0=top, 1=key, 2=colon, 3=val, 4=comma_or_end)
//   4180..4195 : Per-depth key_id stack

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_name_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 46 || c == 95 || c == 45) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_esc_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;
fn has_dot_slash(s:ints, pos:int, slen:int) -> int =
  ((slen >= 2) && (rd(s, pos) == 46) && (rd(s, pos + 1) == 47)) ? 1 : 0;
fn is_export_key_ok(s:ints, pos:int, slen:int) -> int =
  (((slen == 1) && (rd(s, pos) == 46)) || (has_dot_slash(s, pos, slen) == 1)) ? 1 : 0;

fn eq_name(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 110) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 109) && (ints_get(s, pos + 3, 0) == 101)) ? 1 : 0;
fn eq_version(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 118) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 114) && (ints_get(s, pos + 3, 0) == 115) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 111) && (ints_get(s, pos + 6, 0) == 110)) ? 1 : 0;
fn eq_exports(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 101) && (ints_get(s, pos + 1, 0) == 120) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 111) && (ints_get(s, pos + 4, 0) == 114) && (ints_get(s, pos + 5, 0) == 116) && (ints_get(s, pos + 6, 0) == 115)) ? 1 : 0;
fn eq_tasks(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 116) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 115) && (ints_get(s, pos + 3, 0) == 107) && (ints_get(s, pos + 4, 0) == 115)) ? 1 : 0;
fn eq_imports(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 105) && (ints_get(s, pos + 1, 0) == 109) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 111) && (ints_get(s, pos + 4, 0) == 114) && (ints_get(s, pos + 5, 0) == 116) && (ints_get(s, pos + 6, 0) == 115)) ? 1 : 0;
fn eq_lock(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 108) && (ints_get(s, pos + 1, 0) == 111) && (ints_get(s, pos + 2, 0) == 99) && (ints_get(s, pos + 3, 0) == 107)) ? 1 : 0;


// State slots:
//   4000: err, 4001: pos, 4002: doc_len, 4003: depth, 4004: in_str, 4005: esc
//   4006: in_num, 4007: lit_kind (1=true, 2=false, 3=null), 4008: str_start, 4009: str_len
//   4012: lit_len, 4013: str_is_key, 4014: saw_top_obj, 4015: done_top
//   4016: top_key_cnt, 4017: name_ok, 4018: name_stage (0=start, 1=plain, 2=scope, 3=pkg_start, 4=pkg)
//   4019: ver_ok, 4020: ver_dots, 4021: ver_drun
//   4029: top_expect, 4031: saw_comma
//   4040..4046: seen top-level keys (indexed by key_id 1..6)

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
fn parent_kid(s:ints) -> int =
  let d = rd(s, 4003) in
  (d > 0) ? rd(s, 4180 + d - 1) : 0;

// Key IDs: 1=name, 2=version, 3=exports, 4=tasks, 5=imports, 6=lock
fn on_key_depth1(s:ints, st:int, slen:int) -> ints =
  let kid =
    (eq_name(s, st, slen) == 1) ? 1 :
    (eq_version(s, st, slen) == 1) ? 2 :
    (eq_exports(s, st, slen) == 1) ? 3 :
    (eq_tasks(s, st, slen) == 1) ? 4 :
    (eq_imports(s, st, slen) == 1) ? 5 :
    (eq_lock(s, st, slen) == 1) ? 6 : 0 in
  let seen = (kid > 0) ? rd(s, 4040 + kid) : 0 in
  let err_c = (kid == 0) ? 4 : ((seen == 1) ? 5 : 0) in
  let cnt = rd(s, 4016) in
  let s1 = (err_c != 0) ? wr(s, 4000, err_c) : s in
  let s2 = (kid > 0) ? wr(s1, 4040 + kid, 1) : s1 in
  let s3 = wr(s2, 4016, cnt + 1) in
  wr(s3, 4180 + 1, kid);

fn on_key_depth2(s:ints, st:int, slen:int) -> ints =
  let pk = parent_kid(s) in
  let bad_ek = (pk == 3 && is_export_key_ok(s, st, slen) == 0) ? 1 : 0 in
  let s1 = (bad_ek == 1) ? wr(s, 4000, 8) : s in
  wr(s1, 4180 + 2, 9);

fn on_close_key(s:ints) -> ints =
  let d = rd(s, 4003) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let s1 = wr(s, 4004, 0) in
  let s2 = (d == 1) ? on_key_depth1(s1, st, slen) :
           (d == 2) ? on_key_depth2(s1, st, slen) :
           wr(s1, 4180 + d, 9) in
  set_expect(s2, 2);

fn val_type_err(d:int, kid:int, pk:int, is_str:int) -> int =
  (d == 1 && kid == 1 && is_str == 0) ? 6 :
  (d == 1 && kid == 2 && is_str == 0) ? 7 :
  (d == 1 && kid == 3 && is_str == 0) ? 8 :
  (d == 1 && (kid == 4 || kid == 5)) ? 9 :
  (d == 1 && kid == 6 && is_str == 0) ? 10 :
  (d == 2 && pk == 3 && is_str == 0) ? 8 :
  (d == 2 && (pk == 4 || pk == 5) && is_str == 0) ? 9 : 0;

fn on_close_val_str(s:ints) -> ints =
  let d = rd(s, 4003) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let kid = cur_kid(s) in
  let pk = parent_kid(s) in
  let nok = rd(s, 4017) in
  let nstg = rd(s, 4018) in
  let vok = rd(s, 4019) in
  let vdots = rd(s, 4020) in
  let vdrun = rd(s, 4021) in
  let name_valid = (nok == 1 && (nstg == 1 || nstg == 4)) ? 1 : 0 in
  let ver_valid = (vok == 1 && vdots == 2 && vdrun > 0) ? 1 : 0 in
  let err_c =
    (d == 1 && kid == 1 && name_valid == 0) ? 6 :
    (d == 1 && kid == 2 && ver_valid == 0) ? 7 :
    (d == 1 && kid == 3 && has_dot_slash(s, st, slen) == 0) ? 8 :
    (d == 1 && (kid == 4 || kid == 5)) ? 9 :
    (d == 1 && kid == 6 && slen == 0) ? 10 :
    (d == 2 && pk == 3 && has_dot_slash(s, st, slen) == 0) ? 8 :
    (d == 2 && (pk == 4 || pk == 5) && slen == 0) ? 9 : 0 in
  let s1 = wr(s, 4004, 0) in
  let s2 = (err_c != 0) ? wr(s1, 4000, err_c) : s1 in
  set_expect(s2, (d == 0) ? 1 : 4);

fn step_name_char(s:ints, c:int) -> ints =
  let nok = rd(s, 4017) in
  let stg = rd(s, 4018) in
  let nc = is_name_char(c) in
  let at = (c == 64) ? 1 : 0 in
  let sl = (c == 47) ? 1 : 0 in
  let nstg =
    (stg == 0 && at == 1) ? 2 :
    (stg == 0 && nc == 1) ? 1 :
    (stg == 1 && nc == 1) ? 1 :
    (stg == 2 && nc == 1) ? 2 :
    (stg == 2 && sl == 1 && rd(s, 4009) > 1) ? 3 :
    (stg == 3 && nc == 1) ? 4 :
    (stg == 4 && nc == 1) ? 4 : -1 in
  let nnok = (nok == 1 && nstg >= 0) ? 1 : 0 in
  let s1 = wr(s, 4017, nnok) in
  wr(s1, 4018, (nstg >= 0) ? nstg : 0);

fn step_ver_char(s:ints, c:int) -> ints =
  let vok = rd(s, 4019) in
  let vdots = rd(s, 4020) in
  let vdrun = rd(s, 4021) in
  let is_dot = (c == 46) ? 1 : 0 in
  let is_dig = is_digit(c) in
  let nvok = (is_dot == 1) ? ((vok == 1 && vdrun > 0 && vdots < 2) ? 1 : 0) :
             ((is_dig == 1) ? vok : 0) in
  let nvd = (is_dot == 1) ? (vdots + 1) : vdots in
  let nvr = (is_dot == 1) ? 0 : ((is_dig == 1) ? (vdrun + 1) : vdrun) in
  let s1 = wr(s, 4019, nvok) in
  let s2 = wr(s1, 4020, nvd) in
  wr(s2, 4021, nvr);

fn step_in_str(s:ints, c:int) -> ints =
  let esc = rd(s, 4005) in
  let slen = rd(s, 4009) in
  let is_key = rd(s, 4013) in
  let d = rd(s, 4003) in
  let kid = cur_kid(s) in
  let is_nv = (d == 1 && kid == 1 && is_key == 0) ? 1 : 0 in
  let is_vv = (d == 1 && kid == 2 && is_key == 0) ? 1 : 0 in
  (esc == 1) ? (
    (is_esc_ok(c) == 1) ? wr(wr(s, 4005, 0), 4009, slen + 1) : wr(s, 4000, 2)
  ) :
  (c == 92) ? wr(s, 4005, 1) :
  (c == 34) ? ((is_key == 1) ? on_close_key(s) : on_close_val_str(s)) :
  (c < 32) ? wr(s, 4000, 1) :
  let s1 = (is_nv == 1) ? step_name_char(s, c) : ((is_vv == 1) ? step_ver_char(s, c) : s) in
  wr(s1, 4009, slen + 1);

fn on_open_brace(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let kid = cur_kid(s) in
  let pk = parent_kid(s) in
  let nd = d + 1 in
  let te = (d == 1 && kid == 1) ? 6 :
           (d == 1 && kid == 2) ? 7 :
           (d == 1 && kid == 6) ? 10 :
           (d == 2 && pk == 3) ? 8 :
           (d == 2 && (pk == 4 || pk == 5)) ? 9 : 0 in
  (exp != 0 && exp != 3) ? wr(s, 4000, 2) :
  (nd > 16) ? wr(s, 4000, 2) :
  (te != 0) ? wr(s, 4000, te) :
  let s0 = wr(s, 4031, 0) in
  let s1 = (d == 0) ? wr(s0, 4014, 1) : s0 in
  let s2 = wr(s1, 4003, nd) in
  let s3 = wr(s2, 4100 + nd, 1) in
  wr(s3, 4140 + nd, 1);

fn on_open_brack(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let nd = d + 1 in
  let te = val_type_err(d, cur_kid(s), parent_kid(s), 0) in
  (d == 0 || exp != 3 || nd > 16) ? wr(s, 4000, 2) :
  (te != 0) ? wr(s, 4000, te) :
  let s0 = wr(s, 4031, 0) in
  let s1 = wr(s0, 4003, nd) in
  let s2 = wr(s1, 4100 + nd, 2) in
  wr(s2, 4140 + nd, 3);

fn on_close_delim(s:ints, want_kind:int) -> ints =
  let d = rd(s, 4003) in
  let k = cur_kind(s) in
  let exp = cur_expect(s) in
  let sc = rd(s, 4031) in
  let allow_empty = (sc == 0 && ((want_kind == 1 && exp == 1) || (want_kind == 2 && exp == 3))) ? 1 : 0 in
  let ok_end = (exp == 4 || allow_empty == 1) ? 1 : 0 in
  (d == 0 || k != want_kind || ok_end == 0) ? wr(s, 4000, 2) :
  let nd = d - 1 in
  let s0 = wr(s, 4031, 0) in
  let s1 = wr(s0, 4003, nd) in
  let s2 = (nd == 0) ? wr(s1, 4015, 1) : s1 in
  set_expect(s2, (nd == 0) ? 1 : 4);

fn on_quote(s:ints, ap:int) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let is_key = (exp == 1) ? 1 : 0 in
  let is_val = (exp == 3) ? 1 : 0 in
  (d == 0 || (is_key == 0 && is_val == 0)) ? wr(s, 4000, 2) :
  let kid = cur_kid(s) in
  let is_nv = (is_val == 1 && d == 1 && kid == 1) ? 1 : 0 in
  let is_vv = (is_val == 1 && d == 1 && kid == 2) ? 1 : 0 in
  let s0 = wr(s, 4031, 0) in
  let s1 = wr(s0, 4004, 1) in
  let s2 = wr(s1, 4005, 0) in
  let s3 = wr(s2, 4008, ap + 1) in
  let s4 = wr(s3, 4009, 0) in
  let s5 = wr(s4, 4013, is_key) in
  let s6 = (is_nv == 1) ? wr(wr(s5, 4017, 1), 4018, 0) : s5 in
  (is_vv == 1) ? wr(wr(wr(s6, 4019, 1), 4020, 0), 4021, 0) : s6;

fn finish_num(s:ints) -> ints =
  let d = rd(s, 4003) in
  let te = val_type_err(d, cur_kid(s), parent_kid(s), 0) in
  let s1 = wr(s, 4006, 0) in
  let s2 = (te != 0) ? wr(s1, 4000, te) : s1 in
  set_expect(s2, (d == 0) ? 1 : 4);

fn step_lit(s:ints, c:int) -> ints =
  let lk = rd(s, 4007) in
  let ll = rd(s, 4012) in
  let exp_c =
    (lk == 1 && ll == 1) ? 114 : (lk == 1 && ll == 2) ? 117 : (lk == 1 && ll == 3) ? 101 :
    (lk == 2 && ll == 1) ? 97  : (lk == 2 && ll == 2) ? 108 : (lk == 2 && ll == 3) ? 115 : (lk == 2 && ll == 4) ? 101 :
    (lk == 3 && ll == 1) ? 117 : (lk == 3 && ll == 2) ? 108 : (lk == 3 && ll == 3) ? 108 : -1 in
  let done_len = (lk == 2) ? 5 : 4 in
  (c != exp_c) ? wr(s, 4000, 2) :
  let nll = ll + 1 in
  (nll == done_len) ? (
    let d = rd(s, 4003) in
    let is_bool = (lk == 1 || lk == 2) ? 1 : 0 in
    let kid = cur_kid(s) in
    let te = (d == 1 && kid == 6 && is_bool == 1) ? 0 : val_type_err(d, kid, parent_kid(s), 0) in
    let s1 = wr(s, 4007, 0) in
    let s2 = (te != 0) ? wr(s1, 4000, te) : s1 in
    set_expect(s2, (d == 0) ? 1 : 4)
  ) : wr(s, 4012, nll);

fn step_normal_char(s:ints, c:int, ap:int) -> ints =
  let exp = cur_expect(s) in
  (is_ws(c) == 1) ? s :
  (c == 123) ? on_open_brace(s) :
  (c == 125) ? on_close_delim(s, 1) :
  (c == 91) ? on_open_brack(s) :
  (c == 93) ? on_close_delim(s, 2) :
  (c == 34) ? on_quote(s, ap) :
  (c == 58) ? ((exp == 2) ? set_expect(s, 3) : wr(s, 4000, 2)) :
  (c == 44) ? ((exp == 4) ? set_expect(wr(s, 4031, 1), (cur_kind(s) == 1) ? 1 : 3) : wr(s, 4000, 2)) :
  (is_digit(c) == 1 && exp == 3) ? wr(wr(s, 4031, 0), 4006, 1) :
  (c == 116 && exp == 3) ? wr(wr(wr(s, 4031, 0), 4007, 1), 4012, 1) :
  (c == 102 && exp == 3) ? wr(wr(wr(s, 4031, 0), 4007, 2), 4012, 1) :
  (c == 110 && exp == 3) ? wr(wr(wr(s, 4031, 0), 4007, 3), 4012, 1) :
  wr(s, 4000, 2);

fn step_byte(s:ints, i:int, d:int) -> ints =
  let err = rd(s, 4000) in
  let pos = rd(s, 4001) in
  let n = rd(s, 4002) in
  let done = (err != 0 || pos >= n) ? 1 : 0 in
  let ap = 1000 + pos in
  let c = rd(s, ap) in
  let in_s = rd(s, 4004) in
  let in_n = rd(s, 4006) in
  let lk = rd(s, 4007) in
  (done == 1) ? s :
  let s1 = wr(s, 4001, pos + 1) in
  (is_ctrl_bad(c) == 1) ? wr(s1, 4000, 1) :
  (in_s == 1) ? step_in_str(s1, c) :
  (lk != 0) ? step_lit(s1, c) :
  (in_n == 1) ? (
    (is_digit(c) == 1) ? s1 : step_normal_char(finish_num(s1), c, ap)
  ) :
  step_normal_char(s1, c, ap);

fn finalize_code(s:ints) -> int =
  let err = rd(s, 4000) in
  let d = rd(s, 4003) in
  let in_s = rd(s, 4004) in
  let lk = rd(s, 4007) in
  let saw_top = rd(s, 4014) in
  let done_top = rd(s, 4015) in
  let cnt = rd(s, 4016) in
  (err != 0) ? err :
  (in_s == 1 || lk != 0 || d != 0 || saw_top == 0 || done_top == 0) ? 2 :
  (cnt == 0) ? 3 : 0;

fn run_test_eval(s:ints, tidx:int, doc_len:int, expected:int) -> ints =
  let s1 = reset_state(s, doc_len) in
  let s2 = iterate(step_byte, doc_len, s1, 0) in
  let s3 = (rd(s2, 4006) == 1) ? finish_num(s2) : s2 in
  let got = finalize_code(s3) in
  let ok = (got == expected) ? 1 : 0 in
  let s4 = wr(s3, 16 + tidx, ok) in
  wr(s4, 64 + tidx, got);

fn w8(s:ints, off:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = ints_set(s, off, b0) in
  let s1 = ints_set(s0, off + 1, b1) in
  let s2 = ints_set(s1, off + 2, b2) in
  let s3 = ints_set(s2, off + 3, b3) in
  let s4 = ints_set(s3, off + 4, b4) in
  let s5 = ints_set(s4, off + 5, b5) in
  let s6 = ints_set(s5, off + 6, b6) in
  ints_set(s6, off + 7, b7);

fn w4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s0 = ints_set(s, off, b0) in
  let s1 = ints_set(s0, off + 1, b1) in
  let s2 = ints_set(s1, off + 2, b2) in
  ints_set(s2, off + 3, b3);

// T01_scoped_ver (len=39, expected=0)
fn run_T01_scoped_ver(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 64, 115, 99, 111, 112, 101, 47) in
  let a2 = w8(a1, 1016, 112, 107, 103, 34, 44, 34, 118, 101) in
  let a3 = w8(a2, 1024, 114, 115, 105, 111, 110, 34, 58, 34) in
  let a4 = w4(a3, 1032, 49, 46, 50, 46) in
  let a5 = ints_set(a4, 1036, 51) in
  let a6 = ints_set(a5, 1037, 34) in
  let a7 = ints_set(a6, 1038, 125) in
  run_test_eval(a7, 0, 39, 0);

// T02_plain_name (len=21, expected=0)
fn run_T02_plain_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 109, 121, 45, 112, 107, 103, 95) in
  let a2 = w4(a1, 1016, 49, 46, 48, 34) in
  let a3 = ints_set(a2, 1020, 125) in
  run_test_eval(a3, 1, 21, 0);

// T03_ver_only (len=19, expected=0)
fn run_T03_ver_only(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 34, 48, 46, 48, 46) in
  let a2 = ints_set(a1, 1016, 49) in
  let a3 = ints_set(a2, 1017, 34) in
  let a4 = ints_set(a3, 1018, 125) in
  run_test_eval(a4, 2, 19, 0);

// T04_exports_str (len=22, expected=0)
fn run_T04_exports_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 101, 120, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 34, 46, 47, 109, 111) in
  let a2 = w4(a1, 1016, 100, 46, 116, 115) in
  let a3 = ints_set(a2, 1020, 34) in
  let a4 = ints_set(a3, 1021, 125) in
  run_test_eval(a4, 3, 22, 0);

// T05_exports_map (len=53, expected=0)
fn run_T05_exports_map(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 101, 120, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 123, 34, 46, 34, 58) in
  let a2 = w8(a1, 1016, 34, 46, 47, 109, 111, 100, 46, 116) in
  let a3 = w8(a2, 1024, 115, 34, 44, 34, 46, 47, 117, 116) in
  let a4 = w8(a3, 1032, 105, 108, 34, 58, 34, 46, 47, 115) in
  let a5 = w8(a4, 1040, 114, 99, 47, 117, 116, 105, 108, 46) in
  let a6 = w4(a5, 1048, 116, 115, 34, 125) in
  let a7 = ints_set(a6, 1052, 125) in
  run_test_eval(a7, 4, 53, 0);

// T06_tasks (len=58, expected=0)
fn run_T06_tasks(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 116, 97, 115, 107, 115, 34) in
  let a1 = w8(a0, 1008, 58, 123, 34, 100, 101, 118, 34, 58) in
  let a2 = w8(a1, 1016, 34, 100, 101, 110, 111, 32, 114, 117) in
  let a3 = w8(a2, 1024, 110, 32, 45, 65, 32, 109, 97, 105) in
  let a4 = w8(a3, 1032, 110, 46, 116, 115, 34, 44, 34, 116) in
  let a5 = w8(a4, 1040, 101, 115, 116, 34, 58, 34, 100, 101) in
  let a6 = w8(a5, 1048, 110, 111, 32, 116, 101, 115, 116, 34) in
  let a7 = ints_set(a6, 1056, 125) in
  let a8 = ints_set(a7, 1057, 125) in
  run_test_eval(a8, 5, 58, 0);

// T07_imports (len=47, expected=0)
fn run_T07_imports(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 105, 109, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 123, 34, 64, 115, 116) in
  let a2 = w8(a1, 1016, 100, 47, 97, 115, 115, 101, 114, 116) in
  let a3 = w8(a2, 1024, 34, 58, 34, 106, 115, 114, 58, 64) in
  let a4 = w8(a3, 1032, 115, 116, 100, 47, 97, 115, 115, 101) in
  let a5 = w4(a4, 1040, 114, 116, 64, 49) in
  let a6 = ints_set(a5, 1044, 34) in
  let a7 = ints_set(a6, 1045, 125) in
  let a8 = ints_set(a7, 1046, 125) in
  run_test_eval(a8, 6, 47, 0);

// T08_lock_true (len=13, expected=0)
fn run_T08_lock_true(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 116, 114, 117, 101) in
  let a2 = ints_set(a1, 1012, 125) in
  run_test_eval(a2, 7, 13, 0);

// T09_lock_false (len=14, expected=0)
fn run_T09_lock_false(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 102, 97, 108, 115) in
  let a2 = ints_set(a1, 1012, 101) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 8, 14, 0);

// T10_lock_str (len=24, expected=0)
fn run_T10_lock_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w8(a0, 1008, 34, 46, 47, 99, 117, 115, 116, 111) in
  let a2 = w8(a1, 1016, 109, 46, 108, 111, 99, 107, 34, 125) in
  run_test_eval(a2, 9, 24, 0);

// T11_full (len=145, expected=0)
fn run_T11_full(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 64, 97, 99, 109, 101, 47, 108) in
  let a2 = w8(a1, 1016, 105, 98, 34, 44, 34, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 34, 58, 34, 50) in
  let a4 = w8(a3, 1032, 46, 51, 46, 52, 34, 44, 34, 101) in
  let a5 = w8(a4, 1040, 120, 112, 111, 114, 116, 115, 34, 58) in
  let a6 = w8(a5, 1048, 34, 46, 47, 109, 111, 100, 46, 116) in
  let a7 = w8(a6, 1056, 115, 34, 44, 34, 116, 97, 115, 107) in
  let a8 = w8(a7, 1064, 115, 34, 58, 123, 34, 99, 104, 101) in
  let a9 = w8(a8, 1072, 99, 107, 34, 58, 34, 100, 101, 110) in
  let a10 = w8(a9, 1080, 111, 32, 99, 104, 101, 99, 107, 32) in
  let a11 = w8(a10, 1088, 109, 111, 100, 46, 116, 115, 34, 125) in
  let a12 = w8(a11, 1096, 44, 34, 105, 109, 112, 111, 114, 116) in
  let a13 = w8(a12, 1104, 115, 34, 58, 123, 34, 115, 116, 100) in
  let a14 = w8(a13, 1112, 34, 58, 34, 106, 115, 114, 58, 64) in
  let a15 = w8(a14, 1120, 115, 116, 100, 47, 112, 97, 116, 104) in
  let a16 = w8(a15, 1128, 64, 49, 34, 125, 44, 34, 108, 111) in
  let a17 = w8(a16, 1136, 99, 107, 34, 58, 116, 114, 117, 101) in
  let a18 = ints_set(a17, 1144, 125) in
  run_test_eval(a18, 10, 145, 0);

// T12_empty_maps (len=38, expected=0)
fn run_T12_empty_maps(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 116, 97, 115, 107, 115, 34) in
  let a1 = w8(a0, 1008, 58, 123, 125, 44, 34, 105, 109, 112) in
  let a2 = w8(a1, 1016, 111, 114, 116, 115, 34, 58, 123, 125) in
  let a3 = w8(a2, 1024, 44, 34, 101, 120, 112, 111, 114, 116) in
  let a4 = w4(a3, 1032, 115, 34, 58, 123) in
  let a5 = ints_set(a4, 1036, 125) in
  let a6 = ints_set(a5, 1037, 125) in
  run_test_eval(a6, 11, 38, 0);

// T13_ws_crlf (len=60, expected=0)
fn run_T13_ws_crlf(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 13, 10, 32, 32, 34, 110, 97) in
  let a1 = w8(a0, 1008, 109, 101, 34, 58, 32, 34, 97, 112) in
  let a2 = w8(a1, 1016, 112, 34, 44, 10, 9, 34, 118, 101) in
  let a3 = w8(a2, 1024, 114, 115, 105, 111, 110, 34, 58, 32) in
  let a4 = w8(a3, 1032, 34, 49, 46, 48, 46, 48, 34, 44) in
  let a5 = w8(a4, 1040, 10, 32, 32, 34, 108, 111, 99, 107) in
  let a6 = w8(a5, 1048, 34, 58, 32, 102, 97, 108, 115, 101) in
  let a7 = w4(a6, 1056, 10, 125, 13, 10) in
  run_test_eval(a7, 12, 60, 0);

// T14_task_escape (len=30, expected=0)
fn run_T14_task_escape(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 116, 97, 115, 107, 115, 34) in
  let a1 = w8(a0, 1008, 58, 123, 34, 104, 105, 34, 58, 34) in
  let a2 = w8(a1, 1016, 101, 99, 104, 111, 32, 92, 34, 111) in
  let a3 = w4(a2, 1024, 107, 92, 34, 34) in
  let a4 = ints_set(a3, 1028, 125) in
  let a5 = ints_set(a4, 1029, 125) in
  run_test_eval(a5, 13, 30, 0);

// T15_empty (len=0, expected=2)
fn run_T15_empty(s:ints) -> ints =
  run_test_eval(s, 14, 0, 2);

// T16_top_array (len=2, expected=2)
fn run_T16_top_array(s:ints) -> ints =
  let a0 = ints_set(s, 1000, 91) in
  let a1 = ints_set(a0, 1001, 93) in
  run_test_eval(a1, 15, 2, 2);

// T17_unclosed_obj (len=13, expected=2)
fn run_T17_unclosed_obj(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 112, 112) in
  let a2 = ints_set(a1, 1012, 34) in
  run_test_eval(a2, 16, 13, 2);

// T18_unclosed_str (len=13, expected=2)
fn run_T18_unclosed_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 112, 112) in
  let a2 = ints_set(a1, 1012, 125) in
  run_test_eval(a2, 17, 13, 2);

// T19_bad_escape (len=14, expected=2)
fn run_T19_bad_escape(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 92, 113) in
  let a2 = ints_set(a1, 1012, 34) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 18, 14, 2);

// T20_trailing_comma (len=14, expected=2)
fn run_T20_trailing_comma(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 116, 114, 117, 101) in
  let a2 = ints_set(a1, 1012, 44) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 19, 14, 2);

// T21_trailing_garbage (len=14, expected=2)
fn run_T21_trailing_garbage(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 116, 114, 117, 101) in
  let a2 = ints_set(a1, 1012, 125) in
  let a3 = ints_set(a2, 1013, 120) in
  run_test_eval(a3, 20, 14, 2);

// T22_ctrl_byte (len=14, expected=1)
fn run_T22_ctrl_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 116, 114, 117, 101) in
  let a2 = ints_set(a1, 1012, 1) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 21, 14, 1);

// T23_del_byte (len=14, expected=1)
fn run_T23_del_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 116, 114, 117, 101) in
  let a2 = ints_set(a1, 1012, 127) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 22, 14, 1);

// T24_empty_obj (len=2, expected=3)
fn run_T24_empty_obj(s:ints) -> ints =
  let a0 = ints_set(s, 1000, 123) in
  let a1 = ints_set(a0, 1001, 125) in
  run_test_eval(a1, 23, 2, 3);

// T25_unknown_key (len=13, expected=4)
fn run_T25_unknown_key(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 102, 111, 111, 34, 58, 34) in
  let a1 = w4(a0, 1008, 98, 97, 114, 34) in
  let a2 = ints_set(a1, 1012, 125) in
  run_test_eval(a2, 24, 13, 4);

// T26_dup_name (len=23, expected=5)
fn run_T26_dup_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 34, 44, 34, 110, 97, 109) in
  let a2 = w4(a1, 1016, 101, 34, 58, 34) in
  let a3 = ints_set(a2, 1020, 98) in
  let a4 = ints_set(a3, 1021, 34) in
  let a5 = ints_set(a4, 1022, 125) in
  run_test_eval(a5, 25, 23, 5);

// T27_dup_ver (len=37, expected=5)
fn run_T27_dup_ver(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 34, 49, 46, 48, 46) in
  let a2 = w8(a1, 1016, 48, 34, 44, 34, 118, 101, 114, 115) in
  let a3 = w8(a2, 1024, 105, 111, 110, 34, 58, 34, 50, 46) in
  let a4 = w4(a3, 1032, 48, 46, 48, 34) in
  let a5 = ints_set(a4, 1036, 125) in
  run_test_eval(a5, 26, 37, 5);

// T28_dup_lock (len=26, expected=5)
fn run_T28_dup_lock(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w8(a0, 1008, 116, 114, 117, 101, 44, 34, 108, 111) in
  let a2 = w8(a1, 1016, 99, 107, 34, 58, 102, 97, 108, 115) in
  let a3 = ints_set(a2, 1024, 101) in
  let a4 = ints_set(a3, 1025, 125) in
  run_test_eval(a4, 27, 26, 5);

// T29_name_int (len=10, expected=6)
fn run_T29_name_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = ints_set(a0, 1008, 49) in
  let a2 = ints_set(a1, 1009, 125) in
  run_test_eval(a2, 28, 10, 6);

// T30_name_empty (len=11, expected=6)
fn run_T30_name_empty(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = ints_set(a0, 1008, 34) in
  let a2 = ints_set(a1, 1009, 34) in
  let a3 = ints_set(a2, 1010, 125) in
  run_test_eval(a3, 29, 11, 6);

// T31_name_upper (len=16, expected=6)
fn run_T31_name_upper(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 77, 121, 80, 107, 103, 34, 125) in
  run_test_eval(a1, 30, 16, 6);

// T32_name_bad_scope (len=18, expected=6)
fn run_T32_name_bad_scope(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 64, 115, 99, 111, 112, 101, 47) in
  let a2 = ints_set(a1, 1016, 34) in
  let a3 = ints_set(a2, 1017, 125) in
  run_test_eval(a3, 31, 18, 6);

// T33_ver_two_parts (len=17, expected=7)
fn run_T33_ver_two_parts(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 34, 49, 46, 50, 34) in
  let a2 = ints_set(a1, 1016, 125) in
  run_test_eval(a2, 32, 17, 7);

// T34_ver_trail_dot (len=18, expected=7)
fn run_T34_ver_trail_dot(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 34, 49, 46, 50, 46) in
  let a2 = ints_set(a1, 1016, 34) in
  let a3 = ints_set(a2, 1017, 125) in
  run_test_eval(a3, 33, 18, 7);

// T35_ver_int (len=13, expected=7)
fn run_T35_ver_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w4(a0, 1008, 110, 34, 58, 49) in
  let a2 = ints_set(a1, 1012, 125) in
  run_test_eval(a2, 34, 13, 7);

// T36_exports_no_dot (len=20, expected=8)
fn run_T36_exports_no_dot(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 101, 120, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 34, 109, 111, 100, 46) in
  let a2 = w4(a1, 1016, 116, 115, 34, 125) in
  run_test_eval(a2, 35, 20, 8);

// T37_exports_bad_key (len=28, expected=8)
fn run_T37_exports_bad_key(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 101, 120, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 123, 34, 98, 97, 100) in
  let a2 = w8(a1, 1016, 34, 58, 34, 46, 47, 97, 46, 116) in
  let a3 = w4(a2, 1024, 115, 34, 125, 125) in
  run_test_eval(a3, 36, 28, 8);

// T38_exports_bad_val (len=26, expected=8)
fn run_T38_exports_bad_val(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 101, 120, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 123, 34, 46, 47, 97) in
  let a2 = w8(a1, 1016, 34, 58, 34, 97, 46, 116, 115, 34) in
  let a3 = ints_set(a2, 1024, 125) in
  let a4 = ints_set(a3, 1025, 125) in
  run_test_eval(a4, 37, 26, 8);

// T39_exports_int (len=15, expected=8)
fn run_T39_exports_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 101, 120, 112, 111, 114, 116) in
  let a1 = w4(a0, 1008, 115, 34, 58, 49) in
  let a2 = ints_set(a1, 1012, 50) in
  let a3 = ints_set(a2, 1013, 51) in
  let a4 = ints_set(a3, 1014, 125) in
  run_test_eval(a4, 38, 15, 8);

// T40_tasks_arr (len=12, expected=9)
fn run_T40_tasks_arr(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 116, 97, 115, 107, 115, 34) in
  let a1 = w4(a0, 1008, 58, 91, 93, 125) in
  run_test_eval(a1, 39, 12, 9);

// T41_tasks_int (len=21, expected=9)
fn run_T41_tasks_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 116, 97, 115, 107, 115, 34) in
  let a1 = w8(a0, 1008, 58, 123, 34, 100, 101, 118, 34, 58) in
  let a2 = w4(a1, 1016, 49, 50, 51, 125) in
  let a3 = ints_set(a2, 1020, 125) in
  run_test_eval(a3, 40, 21, 9);

// T42_imports_empty (len=20, expected=9)
fn run_T42_imports_empty(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 105, 109, 112, 111, 114, 116) in
  let a1 = w8(a0, 1008, 115, 34, 58, 123, 34, 97, 34, 58) in
  let a2 = w4(a1, 1016, 34, 34, 125, 125) in
  run_test_eval(a2, 41, 20, 9);

// T43_lock_int (len=12, expected=10)
fn run_T43_lock_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = w4(a0, 1008, 49, 50, 51, 125) in
  run_test_eval(a1, 42, 12, 10);

// T44_lock_empty (len=11, expected=10)
fn run_T44_lock_empty(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 108, 111, 99, 107, 34, 58) in
  let a1 = ints_set(a0, 1008, 34) in
  let a2 = ints_set(a1, 1009, 34) in
  let a3 = ints_set(a2, 1010, 125) in
  run_test_eval(a3, 43, 11, 10);

fn count_pass_step(s:ints, i:int, d:int) -> ints =
  let cur = rd(s, 2) in
  let ok = rd(s, 16 + i) in
  wr(s, 2, cur + ok);

fn main(s:ints) -> ints =
  let t0 = run_T01_scoped_ver(s) in
  let t1 = run_T02_plain_name(t0) in
  let t2 = run_T03_ver_only(t1) in
  let t3 = run_T04_exports_str(t2) in
  let t4 = run_T05_exports_map(t3) in
  let t5 = run_T06_tasks(t4) in
  let t6 = run_T07_imports(t5) in
  let t7 = run_T08_lock_true(t6) in
  let t8 = run_T09_lock_false(t7) in
  let t9 = run_T10_lock_str(t8) in
  let t10 = run_T11_full(t9) in
  let t11 = run_T12_empty_maps(t10) in
  let t12 = run_T13_ws_crlf(t11) in
  let t13 = run_T14_task_escape(t12) in
  let t14 = run_T15_empty(t13) in
  let t15 = run_T16_top_array(t14) in
  let t16 = run_T17_unclosed_obj(t15) in
  let t17 = run_T18_unclosed_str(t16) in
  let t18 = run_T19_bad_escape(t17) in
  let t19 = run_T20_trailing_comma(t18) in
  let t20 = run_T21_trailing_garbage(t19) in
  let t21 = run_T22_ctrl_byte(t20) in
  let t22 = run_T23_del_byte(t21) in
  let t23 = run_T24_empty_obj(t22) in
  let t24 = run_T25_unknown_key(t23) in
  let t25 = run_T26_dup_name(t24) in
  let t26 = run_T27_dup_ver(t25) in
  let t27 = run_T28_dup_lock(t26) in
  let t28 = run_T29_name_int(t27) in
  let t29 = run_T30_name_empty(t28) in
  let t30 = run_T31_name_upper(t29) in
  let t31 = run_T32_name_bad_scope(t30) in
  let t32 = run_T33_ver_two_parts(t31) in
  let t33 = run_T34_ver_trail_dot(t32) in
  let t34 = run_T35_ver_int(t33) in
  let t35 = run_T36_exports_no_dot(t34) in
  let t36 = run_T37_exports_bad_key(t35) in
  let t37 = run_T38_exports_bad_val(t36) in
  let t38 = run_T39_exports_int(t37) in
  let t39 = run_T40_tasks_arr(t38) in
  let t40 = run_T41_tasks_int(t39) in
  let t41 = run_T42_imports_empty(t40) in
  let t42 = run_T43_lock_int(t41) in
  let t43 = run_T44_lock_empty(t42) in
  let z0 = wr(t43, 2, 0) in
  let z1 = iterate(count_pass_step, 44, z0, 0) in
  let passed = rd(z1, 2) in
  let failed = 44 - passed in
  let ok_all = (passed == 44) ? 1 : 0 in
  let r0 = wr(z1, 0, ok_all) in
  let r1 = wr(r0, 1, 44) in
  let r2 = wr(r1, 3, failed) in
  let r3 = wr(r2, 4, 1) in
  let r4 = wr(r3, 5, 1) in
  let r5 = wr(r4, 6, ok_all) in
  wr(r5, 7, 1145392719);
