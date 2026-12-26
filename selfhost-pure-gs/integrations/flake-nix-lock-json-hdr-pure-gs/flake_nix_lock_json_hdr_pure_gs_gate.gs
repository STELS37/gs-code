// Nix flake.lock JSON lockfile validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x464C4B37 "FLK7")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active flake.lock JSON document bytes
//   4000..4063 : JSON parser FSM & top-level state registers
//   4100..4131 : Container stack (kind: 1=obj, 2=arr) indexed by depth
//   4140..4171 : Expect stack (0=top, 1=key, 2=colon, 3=val, 4=comma_or_end)
//   4180..4195 : Per-depth key_id stack
//   4200..4263 : Nodes table (16 nodes x 4 words: h1, h2, has_locked, type_ok)
//   4270..4301 : Input refs table (16 refs x 2 words: h1, h2)

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_b64(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 43 || c == 47 || c == 61) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_esc_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

fn eq_version(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 118) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 114) && (ints_get(s, pos + 3, 0) == 115) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 111) && (ints_get(s, pos + 6, 0) == 110)) ? 1 : 0;
fn eq_root(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 114) && (ints_get(s, pos + 1, 0) == 111) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 116)) ? 1 : 0;
fn eq_nodes(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 110) && (ints_get(s, pos + 1, 0) == 111) && (ints_get(s, pos + 2, 0) == 100) && (ints_get(s, pos + 3, 0) == 101) && (ints_get(s, pos + 4, 0) == 115)) ? 1 : 0;
fn eq_locked(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) && (ints_get(s, pos + 0, 0) == 108) && (ints_get(s, pos + 1, 0) == 111) && (ints_get(s, pos + 2, 0) == 99) && (ints_get(s, pos + 3, 0) == 107) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 100)) ? 1 : 0;
fn eq_inputs(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) && (ints_get(s, pos + 0, 0) == 105) && (ints_get(s, pos + 1, 0) == 110) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 117) && (ints_get(s, pos + 4, 0) == 116) && (ints_get(s, pos + 5, 0) == 115)) ? 1 : 0;
fn eq_type(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 116) && (ints_get(s, pos + 1, 0) == 121) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 101)) ? 1 : 0;
fn eq_narhash(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 110) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 114) && (ints_get(s, pos + 3, 0) == 72) && (ints_get(s, pos + 4, 0) == 97) && (ints_get(s, pos + 5, 0) == 115) && (ints_get(s, pos + 6, 0) == 104)) ? 1 : 0;
fn eq_github(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) && (ints_get(s, pos + 0, 0) == 103) && (ints_get(s, pos + 1, 0) == 105) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 104) && (ints_get(s, pos + 4, 0) == 117) && (ints_get(s, pos + 5, 0) == 98)) ? 1 : 0;
fn eq_gitlab(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) && (ints_get(s, pos + 0, 0) == 103) && (ints_get(s, pos + 1, 0) == 105) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 108) && (ints_get(s, pos + 4, 0) == 97) && (ints_get(s, pos + 5, 0) == 98)) ? 1 : 0;
fn eq_git(s:ints, pos:int, slen:int) -> int =
  ((slen == 3) && (ints_get(s, pos + 0, 0) == 103) && (ints_get(s, pos + 1, 0) == 105) && (ints_get(s, pos + 2, 0) == 116)) ? 1 : 0;
fn eq_path(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 104)) ? 1 : 0;
fn pfx_sha256(s:ints, pos:int, slen:int) -> int =
  ((slen >= 7) && (ints_get(s, pos + 0, 0) == 115) && (ints_get(s, pos + 1, 0) == 104) && (ints_get(s, pos + 2, 0) == 97) && (ints_get(s, pos + 3, 0) == 50) && (ints_get(s, pos + 4, 0) == 53) && (ints_get(s, pos + 5, 0) == 54) && (ints_get(s, pos + 6, 0) == 45)) ? 1 : 0;


// 4031: saw_comma (reject trailing commas before } or ])
fn clr_range_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_range_step, 310, s, 0) in
  let s2 = wr(s1, 4002, doc_len) in
  wr(s2, 4025, -1);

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

fn is_valid_locked_type(s:ints, pos:int, slen:int) -> int =
  (eq_github(s, pos, slen) == 1 ||
   eq_gitlab(s, pos, slen) == 1 ||
   eq_git(s, pos, slen) == 1 ||
   eq_path(s, pos, slen) == 1) ? 1 : 0;

fn is_valid_narhash(s:ints, pos:int, slen:int, b64_ok:int) -> int =
  let body = slen - 7 in
  ((pfx_sha256(s, pos, slen) == 1) && (body == 43 || body == 44) && (b64_ok == 1)) ? 1 : 0;

fn on_key_depth1(s:ints, st:int, slen:int) -> ints =
  let is_v = eq_version(s, st, slen) in
  let is_r = eq_root(s, st, slen) in
  let is_n = eq_nodes(s, st, slen) in
  let dup =
    (is_v == 1 && rd(s, 4016) == 1) ? 1 :
    (is_r == 1 && rd(s, 4018) == 1) ? 1 :
    (is_n == 1 && rd(s, 4022) == 1) ? 1 : 0 in
  let kid = (is_v == 1) ? 1 : ((is_r == 1) ? 2 : ((is_n == 1) ? 3 : 9)) in
  let s1 = (dup == 1) ? wr(s, 4000, 3) : s in
  let s2 = (is_v == 1) ? wr(s1, 4016, 1) : s1 in
  let s3 = (is_r == 1) ? wr(s2, 4018, 1) : s2 in
  let s4 = (is_n == 1) ? wr(s3, 4022, 1) : s3 in
  wr(s4, 4180 + 1, kid);

fn on_key_depth2(s:ints, st:int, slen:int) -> ints =
  let pk = parent_kid(s) in
  let ncnt = rd(s, 4023) in
  let h1 = rd(s, 4010) in
  let h2 = rd(s, 4011) in
  let is_node = (pk == 3 && ncnt < 16) ? 1 : 0 in
  let woff = 4200 + ncnt * 4 in
  let s1 = (is_node == 1) ? wr(s, woff, h1) : s in
  let s2 = (is_node == 1) ? wr(s1, woff + 1, h2) : s1 in
  let s3 = (is_node == 1) ? wr(s2, woff + 2, 0) : s2 in
  let s4 = (is_node == 1) ? wr(s3, woff + 3, 0) : s3 in
  let s5 = (is_node == 1) ? wr(s4, 4025, ncnt) : s4 in
  let s6 = (is_node == 1) ? wr(s5, 4023, ncnt + 1) : s5 in
  wr(s6, 4180 + 2, (pk == 3) ? 8 : 9);

fn on_key_depth3(s:ints, st:int, slen:int) -> ints =
  let pk = parent_kid(s) in
  let is_l = eq_locked(s, st, slen) in
  let is_i = eq_inputs(s, st, slen) in
  let nidx = rd(s, 4025) in
  let kid = (pk == 8 && is_l == 1) ? 4 : ((pk == 8 && is_i == 1) ? 5 : 9) in
  let mark_l = (pk == 8 && is_l == 1 && nidx >= 0) ? 1 : 0 in
  let s1 = (mark_l == 1) ? wr(s, 4200 + nidx * 4 + 2, 1) : s in
  wr(s1, 4180 + 3, kid);

fn on_key_depth4(s:ints, st:int, slen:int) -> ints =
  let pk = parent_kid(s) in
  let is_t = eq_type(s, st, slen) in
  let is_nh = eq_narhash(s, st, slen) in
  let kid = (pk == 4 && is_t == 1) ? 6 : ((pk == 4 && is_nh == 1) ? 7 : ((pk == 5) ? 10 : 9)) in
  wr(s, 4180 + 4, kid);

fn on_close_key(s:ints) -> ints =
  let d = rd(s, 4003) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let s1 = wr(s, 4004, 0) in
  let s2 = (d == 1) ? on_key_depth1(s1, st, slen) :
           (d == 2) ? on_key_depth2(s1, st, slen) :
           (d == 3) ? on_key_depth3(s1, st, slen) :
           (d == 4) ? on_key_depth4(s1, st, slen) :
           wr(s1, 4180 + d, 9) in
  set_expect(s2, 2);

fn on_close_val_str(s:ints) -> ints =
  let d = rd(s, 4003) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let h1 = rd(s, 4010) in
  let h2 = rd(s, 4011) in
  let b64ok = rd(s, 4012) in
  let kid = cur_kid(s) in
  let nidx = rd(s, 4025) in
  let rcnt = rd(s, 4024) in
  let is_ver_str = (d == 1 && kid == 1) ? 1 : 0 in
  let is_root_str = (d == 1 && kid == 2) ? 1 : 0 in
  let is_ltype = (d == 4 && kid == 6) ? 1 : 0 in
  let is_nh = (d == 4 && kid == 7) ? 1 : 0 in
  let is_iref = (d == 4 && kid == 10 && rcnt < 16) ? 1 : 0 in
  let ltype_ok = is_valid_locked_type(s, st, slen) in
  let nh_ok = is_valid_narhash(s, st, slen, b64ok) in
  let err_c =
    (is_ver_str == 1) ? 4 :
    (is_root_str == 1 && slen == 0) ? 5 :
    (is_ltype == 1 && ltype_ok == 0) ? 8 :
    (is_nh == 1 && nh_ok == 0) ? 9 : 0 in
  let s1 = wr(s, 4004, 0) in
  let s2 = (err_c != 0) ? wr(s1, 4000, err_c) : s1 in
  let s3 = (is_root_str == 1) ? wr(wr(wr(s2, 4019, slen), 4020, h1), 4021, h2) : s2 in
  let s4 = (is_ltype == 1 && ltype_ok == 1 && nidx >= 0) ? wr(s3, 4200 + nidx * 4 + 3, 1) : s3 in
  let s5 = (is_iref == 1) ? wr(wr(wr(s4, 4270 + rcnt * 2, h1), 4270 + rcnt * 2 + 1, h2), 4024, rcnt + 1) : s4 in
  set_expect(s5, (d == 0) ? 1 : 4);

fn finish_num(s:ints) -> ints =
  let d = rd(s, 4003) in
  let kid = cur_kid(s) in
  let nv = rd(s, 4007) in
  let is_ver = (d == 1 && kid == 1) ? 1 : 0 in
  let is_root = (d == 1 && kid == 2) ? 1 : 0 in
  let err_c = (is_root == 1) ? 5 : ((is_ver == 1 && nv != 7) ? 4 : 0) in
  let s1 = wr(s, 4006, 0) in
  let s2 = (err_c != 0) ? wr(s1, 4000, err_c) : s1 in
  let s3 = (is_ver == 1 && nv == 7) ? wr(s2, 4017, 1) : s2 in
  set_expect(s3, (d == 0) ? 1 : 4);

fn step_in_str(s:ints, c:int, ap:int) -> ints =
  let esc = rd(s, 4005) in
  let slen = rd(s, 4009) in
  let h1 = rd(s, 4010) in
  let h2 = rd(s, 4011) in
  let b64ok = rd(s, 4012) in
  let is_key = rd(s, 4013) in
  (esc == 1) ? (
    (is_esc_ok(c) == 1) ? wr(wr(s, 4005, 0), 4009, slen + 1) : wr(s, 4000, 2)
  ) :
  (c == 92) ? wr(s, 4005, 1) :
  (c == 34) ? ((is_key == 1) ? on_close_key(s) : on_close_val_str(s)) :
  (c < 32) ? wr(s, 4000, 1) :
  let nh1 = (h1 * 31 + c) % 65521 in
  let nh2 = (h2 * 131 + c) % 65519 in
  let nb64 = (slen >= 7) ? ((b64ok == 1 && is_b64(c) == 1) ? 1 : 0) : b64ok in
  let s1 = wr(s, 4009, slen + 1) in
  let s2 = wr(s1, 4010, nh1) in
  let s3 = wr(s2, 4011, nh2) in
  wr(s3, 4012, nb64);

fn on_open_brace(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let nd = d + 1 in
  (exp != 0 && exp != 3) ? wr(s, 4000, 2) :
  (nd > 16) ? wr(s, 4000, 2) :
  let s0 = wr(s, 4031, 0) in
  let s1 = (d == 0) ? wr(s0, 4014, 1) : s0 in
  let s2 = wr(s1, 4003, nd) in
  let s3 = wr(s2, 4100 + nd, 1) in
  wr(s3, 4140 + nd, 1);

fn on_open_brack(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let kid = cur_kid(s) in
  let nd = d + 1 in
  (d == 0) ? wr(s, 4000, 2) :
  (exp != 3) ? wr(s, 4000, 2) :
  (nd > 16) ? wr(s, 4000, 2) :
  (d == 1 && kid == 3) ? wr(s, 4000, 6) :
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
  let s0 = wr(s, 4031, 0) in
  let s1 = wr(s0, 4004, 1) in
  let s2 = wr(s1, 4005, 0) in
  let s3 = wr(s2, 4008, ap + 1) in
  let s4 = wr(s3, 4009, 0) in
  let s5 = wr(s4, 4010, 0) in
  let s6 = wr(s5, 4011, 0) in
  let s7 = wr(s6, 4012, 1) in
  wr(s7, 4013, is_key);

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
  (is_digit(c) == 1 && exp == 3) ? wr(wr(wr(s, 4031, 0), 4006, 1), 4007, c - 48) :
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
  (done == 1) ? s :
  let s1 = wr(s, 4001, pos + 1) in
  (is_ctrl_bad(c) == 1) ? wr(s1, 4000, 1) :
  (in_s == 1) ? step_in_str(s1, c, ap) :
  (in_n == 1) ? (
    (is_digit(c) == 1) ? wr(s1, 4007, rd(s1, 4007) * 10 + (c - 48)) :
    step_normal_char(finish_num(s1), c, ap)
  ) :
  step_normal_char(s1, c, ap);

fn node_matches(s:ints, idx:int, h1:int, h2:int) -> int =
  let ncnt = rd(s, 4023) in
  let nh1 = rd(s, 4200 + idx * 4) in
  let nh2 = rd(s, 4200 + idx * 4 + 1) in
  ((idx < ncnt) && (nh1 == h1) && (nh2 == h2)) ? 1 : 0;

fn hash_in_nodes(s:ints, h1:int, h2:int) -> int =
  (node_matches(s, 0, h1, h2) == 1 || node_matches(s, 1, h1, h2) == 1 ||
   node_matches(s, 2, h1, h2) == 1 || node_matches(s, 3, h1, h2) == 1 ||
   node_matches(s, 4, h1, h2) == 1 || node_matches(s, 5, h1, h2) == 1 ||
   node_matches(s, 6, h1, h2) == 1 || node_matches(s, 7, h1, h2) == 1 ||
   node_matches(s, 8, h1, h2) == 1 || node_matches(s, 9, h1, h2) == 1 ||
   node_matches(s, 10, h1, h2) == 1 || node_matches(s, 11, h1, h2) == 1 ||
   node_matches(s, 12, h1, h2) == 1 || node_matches(s, 13, h1, h2) == 1 ||
   node_matches(s, 14, h1, h2) == 1 || node_matches(s, 15, h1, h2) == 1) ? 1 : 0;

fn check_node_err(s:ints, idx:int) -> int =
  let ncnt = rd(s, 4023) in
  let rh1 = rd(s, 4020) in
  let rh2 = rd(s, 4021) in
  let nh1 = rd(s, 4200 + idx * 4) in
  let nh2 = rd(s, 4200 + idx * 4 + 1) in
  let hl = rd(s, 4200 + idx * 4 + 2) in
  let to = rd(s, 4200 + idx * 4 + 3) in
  let is_root = (nh1 == rh1 && nh2 == rh2) ? 1 : 0 in
  (idx >= ncnt || is_root == 1) ? 0 :
  (hl == 0) ? 7 :
  (to == 0) ? 8 : 0;

fn check_all_nodes(s:ints) -> int =
  let e0 = check_node_err(s, 0) in
  let e1 = (e0 != 0) ? e0 : check_node_err(s, 1) in
  let e2 = (e1 != 0) ? e1 : check_node_err(s, 2) in
  let e3 = (e2 != 0) ? e2 : check_node_err(s, 3) in
  let e4 = (e3 != 0) ? e3 : check_node_err(s, 4) in
  let e5 = (e4 != 0) ? e4 : check_node_err(s, 5) in
  let e6 = (e5 != 0) ? e5 : check_node_err(s, 6) in
  let e7 = (e6 != 0) ? e6 : check_node_err(s, 7) in
  (e7 != 0) ? e7 : 0;

fn check_ref_err(s:ints, idx:int) -> int =
  let rcnt = rd(s, 4024) in
  let h1 = rd(s, 4270 + idx * 2) in
  let h2 = rd(s, 4270 + idx * 2 + 1) in
  (idx >= rcnt) ? 0 :
  (hash_in_nodes(s, h1, h2) == 1) ? 0 : 10;

fn check_all_refs(s:ints) -> int =
  let e0 = check_ref_err(s, 0) in
  let e1 = (e0 != 0) ? e0 : check_ref_err(s, 1) in
  let e2 = (e1 != 0) ? e1 : check_ref_err(s, 2) in
  let e3 = (e2 != 0) ? e2 : check_ref_err(s, 3) in
  let e4 = (e3 != 0) ? e3 : check_ref_err(s, 4) in
  let e5 = (e4 != 0) ? e4 : check_ref_err(s, 5) in
  let e6 = (e5 != 0) ? e5 : check_ref_err(s, 6) in
  let e7 = (e6 != 0) ? e6 : check_ref_err(s, 7) in
  e7;

fn finalize_code(s:ints) -> int =
  let err = rd(s, 4000) in
  let d = rd(s, 4003) in
  let in_s = rd(s, 4004) in
  let saw_top = rd(s, 4014) in
  let done_top = rd(s, 4015) in
  let has_ver = rd(s, 4016) in
  let ver_ok = rd(s, 4017) in
  let has_root = rd(s, 4018) in
  let rlen = rd(s, 4019) in
  let rh1 = rd(s, 4020) in
  let rh2 = rd(s, 4021) in
  let has_nodes = rd(s, 4022) in
  let root_in_nodes = hash_in_nodes(s, rh1, rh2) in
  let ne = check_all_nodes(s) in
  let re = check_all_refs(s) in
  (err != 0) ? err :
  (in_s == 1 || d != 0 || saw_top == 0 || done_top == 0) ? 2 :
  (has_ver == 0 || ver_ok == 0) ? 4 :
  (has_root == 0 || rlen == 0) ? 5 :
  (has_nodes == 0 || root_in_nodes == 0) ? 6 :
  (ne != 0) ? ne :
  (re != 0) ? re : 0;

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

// T01_minimal (len=47, expected=0)
fn run_T01_minimal(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w4(a4, 1040, 116, 34, 58, 123) in
  let a6 = ints_set(a5, 1044, 125) in
  let a7 = ints_set(a6, 1045, 125) in
  let a8 = ints_set(a7, 1046, 125) in
  run_test_eval(a8, 0, 47, 0);

// T02_github_hash44 (len=165, expected=0)
fn run_T02_github_hash44(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 34, 105, 110, 112) in
  let a6 = w8(a5, 1048, 117, 116, 115, 34, 58, 123, 34, 110) in
  let a7 = w8(a6, 1056, 112, 34, 58, 34, 110, 112, 34, 125) in
  let a8 = w8(a7, 1064, 125, 44, 34, 110, 112, 34, 58, 123) in
  let a9 = w8(a8, 1072, 34, 108, 111, 99, 107, 101, 100, 34) in
  let a10 = w8(a9, 1080, 58, 123, 34, 116, 121, 112, 101, 34) in
  let a11 = w8(a10, 1088, 58, 34, 103, 105, 116, 104, 117, 98) in
  let a12 = w8(a11, 1096, 34, 44, 34, 110, 97, 114, 72, 97) in
  let a13 = w8(a12, 1104, 115, 104, 34, 58, 34, 115, 104, 97) in
  let a14 = w8(a13, 1112, 50, 53, 54, 45, 65, 65, 65, 65) in
  let a15 = w8(a14, 1120, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a16 = w8(a15, 1128, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a17 = w8(a16, 1136, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a18 = w8(a17, 1144, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a19 = w8(a18, 1152, 65, 65, 65, 65, 65, 65, 65, 61) in
  let a20 = w4(a19, 1160, 34, 125, 125, 125) in
  let a21 = ints_set(a20, 1164, 125) in
  run_test_eval(a21, 1, 165, 0);

// T03_gitlab_orig (len=110, expected=0)
fn run_T03_gitlab_orig(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 103) in
  let a6 = w8(a5, 1048, 108, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 103, 105) in
  let a9 = w8(a8, 1072, 116, 108, 97, 98, 34, 125, 44, 34) in
  let a10 = w8(a9, 1080, 111, 114, 105, 103, 105, 110, 97, 108) in
  let a11 = w8(a10, 1088, 34, 58, 123, 34, 116, 121, 112, 101) in
  let a12 = w8(a11, 1096, 34, 58, 34, 103, 105, 116, 108, 97) in
  let a13 = w4(a12, 1104, 98, 34, 125, 125) in
  let a14 = ints_set(a13, 1108, 125) in
  let a15 = ints_set(a14, 1109, 125) in
  run_test_eval(a15, 2, 110, 0);

// T04_git_type (len=77, expected=0)
fn run_T04_git_type(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 103) in
  let a6 = w8(a5, 1048, 34, 58, 123, 34, 108, 111, 99, 107) in
  let a7 = w8(a6, 1056, 101, 100, 34, 58, 123, 34, 116, 121) in
  let a8 = w8(a7, 1064, 112, 101, 34, 58, 34, 103, 105, 116) in
  let a9 = w4(a8, 1072, 34, 125, 125, 125) in
  let a10 = ints_set(a9, 1076, 125) in
  run_test_eval(a10, 3, 77, 0);

// T05_path_type (len=78, expected=0)
fn run_T05_path_type(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 112) in
  let a6 = w8(a5, 1048, 34, 58, 123, 34, 108, 111, 99, 107) in
  let a7 = w8(a6, 1056, 101, 100, 34, 58, 123, 34, 116, 121) in
  let a8 = w8(a7, 1064, 112, 101, 34, 58, 34, 112, 97, 116) in
  let a9 = w4(a8, 1072, 104, 34, 125, 125) in
  let a10 = ints_set(a9, 1076, 125) in
  let a11 = ints_set(a10, 1077, 125) in
  run_test_eval(a11, 4, 78, 0);

// T06_hash43 (len=143, expected=0)
fn run_T06_hash43(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 120) in
  let a6 = w8(a5, 1048, 34, 58, 123, 34, 108, 111, 99, 107) in
  let a7 = w8(a6, 1056, 101, 100, 34, 58, 123, 34, 116, 121) in
  let a8 = w8(a7, 1064, 112, 101, 34, 58, 34, 103, 105, 116) in
  let a9 = w8(a8, 1072, 104, 117, 98, 34, 44, 34, 110, 97) in
  let a10 = w8(a9, 1080, 114, 72, 97, 115, 104, 34, 58, 34) in
  let a11 = w8(a10, 1088, 115, 104, 97, 50, 53, 54, 45, 66) in
  let a12 = w8(a11, 1096, 66, 66, 66, 66, 66, 66, 66, 66) in
  let a13 = w8(a12, 1104, 66, 66, 66, 66, 66, 66, 66, 66) in
  let a14 = w8(a13, 1112, 66, 66, 66, 66, 66, 66, 66, 66) in
  let a15 = w8(a14, 1120, 66, 66, 66, 66, 66, 66, 66, 66) in
  let a16 = w8(a15, 1128, 66, 66, 66, 66, 66, 66, 66, 66) in
  let a17 = w4(a16, 1136, 66, 66, 34, 125) in
  let a18 = ints_set(a17, 1140, 125) in
  let a19 = ints_set(a18, 1141, 125) in
  let a20 = ints_set(a19, 1142, 125) in
  run_test_eval(a20, 5, 143, 0);

// T07_valid_input_ref (len=100, expected=0)
fn run_T07_valid_input_ref(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 34, 105, 110, 112) in
  let a6 = w8(a5, 1048, 117, 116, 115, 34, 58, 123, 34, 97) in
  let a7 = w8(a6, 1056, 34, 58, 34, 110, 49, 34, 125, 125) in
  let a8 = w8(a7, 1064, 44, 34, 110, 49, 34, 58, 123, 34) in
  let a9 = w8(a8, 1072, 108, 111, 99, 107, 101, 100, 34, 58) in
  let a10 = w8(a9, 1080, 123, 34, 116, 121, 112, 101, 34, 58) in
  let a11 = w8(a10, 1088, 34, 103, 105, 116, 104, 117, 98, 34) in
  let a12 = w4(a11, 1096, 125, 125, 125, 125) in
  run_test_eval(a12, 6, 100, 0);

// T08_rev_key_order (len=79, expected=0)
fn run_T08_rev_key_order(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 111, 100, 101, 115, 34) in
  let a1 = w8(a0, 1008, 58, 123, 34, 110, 49, 34, 58, 123) in
  let a2 = w8(a1, 1016, 34, 108, 111, 99, 107, 101, 100, 34) in
  let a3 = w8(a2, 1024, 58, 123, 34, 116, 121, 112, 101, 34) in
  let a4 = w8(a3, 1032, 58, 34, 112, 97, 116, 104, 34, 125) in
  let a5 = w8(a4, 1040, 125, 44, 34, 114, 111, 111, 116, 34) in
  let a6 = w8(a5, 1048, 58, 123, 125, 125, 44, 34, 114, 111) in
  let a7 = w8(a6, 1056, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a8 = w8(a7, 1064, 116, 34, 44, 34, 118, 101, 114, 115) in
  let a9 = w4(a8, 1072, 105, 111, 110, 34) in
  let a10 = ints_set(a9, 1076, 58) in
  let a11 = ints_set(a10, 1077, 55) in
  let a12 = ints_set(a11, 1078, 125) in
  run_test_eval(a12, 7, 79, 0);

// T09_whitespace_crlf (len=65, expected=0)
fn run_T09_whitespace_crlf(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 13, 10, 32, 32, 34, 118, 101) in
  let a1 = w8(a0, 1008, 114, 115, 105, 111, 110, 34, 58, 32) in
  let a2 = w8(a1, 1016, 55, 44, 10, 9, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 58, 32, 34, 114, 111, 111) in
  let a4 = w8(a3, 1032, 116, 34, 44, 10, 32, 32, 34, 110) in
  let a5 = w8(a4, 1040, 111, 100, 101, 115, 34, 58, 32, 123) in
  let a6 = w8(a5, 1048, 32, 34, 114, 111, 111, 116, 34, 58) in
  let a7 = w8(a6, 1056, 32, 123, 125, 32, 125, 10, 125, 13) in
  let a8 = ints_set(a7, 1064, 10) in
  run_test_eval(a8, 8, 65, 0);

// T10_escaped_str (len=106, expected=0)
fn run_T10_escaped_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 97) in
  let a6 = w8(a5, 1048, 34, 58, 123, 34, 108, 111, 99, 107) in
  let a7 = w8(a6, 1056, 101, 100, 34, 58, 123, 34, 116, 121) in
  let a8 = w8(a7, 1064, 112, 101, 34, 58, 34, 103, 105, 116) in
  let a9 = w8(a8, 1072, 34, 125, 44, 34, 111, 114, 105, 103) in
  let a10 = w8(a9, 1080, 105, 110, 97, 108, 34, 58, 123, 34) in
  let a11 = w8(a10, 1088, 114, 101, 102, 34, 58, 34, 102, 101) in
  let a12 = w8(a11, 1096, 97, 116, 92, 47, 49, 34, 125, 125) in
  let a13 = ints_set(a12, 1104, 125) in
  let a14 = ints_set(a13, 1105, 125) in
  run_test_eval(a14, 9, 106, 0);

// T11_custom_root_name (len=47, expected=0)
fn run_T11_custom_root_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 109, 97, 105) in
  let a3 = w8(a2, 1024, 110, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 109, 97, 105) in
  let a5 = w4(a4, 1040, 110, 34, 58, 123) in
  let a6 = ints_set(a5, 1044, 125) in
  let a7 = ints_set(a6, 1045, 125) in
  let a8 = ints_set(a7, 1046, 125) in
  run_test_eval(a8, 10, 47, 0);

// T12_no_narhash (len=81, expected=0)
fn run_T12_no_narhash(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 112, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 103, 105) in
  let a9 = w8(a8, 1072, 116, 104, 117, 98, 34, 125, 125, 125) in
  let a10 = ints_set(a9, 1080, 125) in
  run_test_eval(a10, 11, 81, 0);

// T13_empty (len=0, expected=2)
fn run_T13_empty(s:ints) -> ints =
  run_test_eval(s, 12, 0, 2);

// T14_top_array (len=2, expected=2)
fn run_T14_top_array(s:ints) -> ints =
  let a0 = ints_set(s, 1000, 91) in
  let a1 = ints_set(a0, 1001, 93) in
  run_test_eval(a1, 13, 2, 2);

// T15_unclosed_obj (len=12, expected=2)
fn run_T15_unclosed_obj(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w4(a0, 1008, 110, 34, 58, 55) in
  run_test_eval(a1, 14, 12, 2);

// T16_unclosed_arr (len=20, expected=2)
fn run_T16_unclosed_arr(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 120, 34) in
  let a2 = w4(a1, 1016, 58, 91, 49, 125) in
  run_test_eval(a2, 15, 20, 2);

// T17_unclosed_str (len=30, expected=2)
fn run_T17_unclosed_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 117, 110, 99) in
  let a3 = w4(a2, 1024, 108, 111, 115, 101) in
  let a4 = ints_set(a3, 1028, 100) in
  let a5 = ints_set(a4, 1029, 125) in
  run_test_eval(a5, 16, 30, 2);

// T18_bad_escape (len=43, expected=2)
fn run_T18_bad_escape(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 97, 92, 113) in
  let a3 = w8(a2, 1024, 34, 44, 34, 110, 111, 100, 101, 115) in
  let a4 = w8(a3, 1032, 34, 58, 123, 34, 97, 34, 58, 123) in
  let a5 = ints_set(a4, 1040, 125) in
  let a6 = ints_set(a5, 1041, 125) in
  let a7 = ints_set(a6, 1042, 125) in
  run_test_eval(a7, 17, 43, 2);

// T19_trailing_comma (len=14, expected=2)
fn run_T19_trailing_comma(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w4(a0, 1008, 110, 34, 58, 55) in
  let a2 = ints_set(a1, 1012, 44) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 18, 14, 2);

// T20_trailing_garbage (len=48, expected=2)
fn run_T20_trailing_garbage(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 125, 125, 120) in
  run_test_eval(a5, 19, 48, 2);

// T21_depth_over16 (len=109, expected=2)
fn run_T21_depth_over16(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 97, 34, 58, 123, 34, 97) in
  let a1 = w8(a0, 1008, 34, 58, 123, 34, 97, 34, 58, 123) in
  let a2 = w8(a1, 1016, 34, 97, 34, 58, 123, 34, 97, 34) in
  let a3 = w8(a2, 1024, 58, 123, 34, 97, 34, 58, 123, 34) in
  let a4 = w8(a3, 1032, 97, 34, 58, 123, 34, 97, 34, 58) in
  let a5 = w8(a4, 1040, 123, 34, 97, 34, 58, 123, 34, 97) in
  let a6 = w8(a5, 1048, 34, 58, 123, 34, 97, 34, 58, 123) in
  let a7 = w8(a6, 1056, 34, 97, 34, 58, 123, 34, 97, 34) in
  let a8 = w8(a7, 1064, 58, 123, 34, 97, 34, 58, 123, 34) in
  let a9 = w8(a8, 1072, 97, 34, 58, 123, 34, 97, 34, 58) in
  let a10 = w8(a9, 1080, 123, 34, 97, 34, 58, 123, 34, 98) in
  let a11 = w8(a10, 1088, 34, 58, 49, 125, 125, 125, 125, 125) in
  let a12 = w8(a11, 1096, 125, 125, 125, 125, 125, 125, 125, 125) in
  let a13 = w4(a12, 1104, 125, 125, 125, 125) in
  let a14 = ints_set(a13, 1108, 125) in
  run_test_eval(a14, 20, 109, 2);

// T22_ctrl_byte (len=14, expected=1)
fn run_T22_ctrl_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w4(a0, 1008, 110, 34, 58, 55) in
  let a2 = ints_set(a1, 1012, 1) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 21, 14, 1);

// T23_del_byte (len=14, expected=1)
fn run_T23_del_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w4(a0, 1008, 110, 34, 58, 55) in
  let a2 = ints_set(a1, 1012, 127) in
  let a3 = ints_set(a2, 1013, 125) in
  run_test_eval(a3, 22, 14, 1);

// T24_dup_version (len=59, expected=3)
fn run_T24_dup_version(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 118, 101) in
  let a2 = w8(a1, 1016, 114, 115, 105, 111, 110, 34, 58, 55) in
  let a3 = w8(a2, 1024, 44, 34, 114, 111, 111, 116, 34, 58) in
  let a4 = w8(a3, 1032, 34, 114, 111, 111, 116, 34, 44, 34) in
  let a5 = w8(a4, 1040, 110, 111, 100, 101, 115, 34, 58, 123) in
  let a6 = w8(a5, 1048, 34, 114, 111, 111, 116, 34, 58, 123) in
  let a7 = ints_set(a6, 1056, 125) in
  let a8 = ints_set(a7, 1057, 125) in
  let a9 = ints_set(a8, 1058, 125) in
  run_test_eval(a9, 23, 59, 3);

// T25_dup_root (len=61, expected=3)
fn run_T25_dup_root(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 114, 111, 111, 116) in
  let a4 = w8(a3, 1032, 34, 58, 34, 114, 111, 111, 116, 34) in
  let a5 = w8(a4, 1040, 44, 34, 110, 111, 100, 101, 115, 34) in
  let a6 = w8(a5, 1048, 58, 123, 34, 114, 111, 111, 116, 34) in
  let a7 = w4(a6, 1056, 58, 123, 125, 125) in
  let a8 = ints_set(a7, 1060, 125) in
  run_test_eval(a8, 24, 61, 3);

// T26_dup_nodes (len=67, expected=3)
fn run_T26_dup_nodes(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 125, 44, 34) in
  let a6 = w8(a5, 1048, 110, 111, 100, 101, 115, 34, 58, 123) in
  let a7 = w8(a6, 1056, 34, 114, 111, 111, 116, 34, 58, 123) in
  let a8 = ints_set(a7, 1064, 125) in
  let a9 = ints_set(a8, 1065, 125) in
  let a10 = ints_set(a9, 1066, 125) in
  run_test_eval(a10, 25, 67, 3);

// T27_missing_ver (len=35, expected=4)
fn run_T27_missing_ver(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 114, 111, 111, 116, 34, 58) in
  let a1 = w8(a0, 1008, 34, 114, 111, 111, 116, 34, 44, 34) in
  let a2 = w8(a1, 1016, 110, 111, 100, 101, 115, 34, 58, 123) in
  let a3 = w8(a2, 1024, 34, 114, 111, 111, 116, 34, 58, 123) in
  let a4 = ints_set(a3, 1032, 125) in
  let a5 = ints_set(a4, 1033, 125) in
  let a6 = ints_set(a5, 1034, 125) in
  run_test_eval(a6, 26, 35, 4);

// T28_ver_6 (len=47, expected=4)
fn run_T28_ver_6(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 54, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w4(a4, 1040, 116, 34, 58, 123) in
  let a6 = ints_set(a5, 1044, 125) in
  let a7 = ints_set(a6, 1045, 125) in
  let a8 = ints_set(a7, 1046, 125) in
  run_test_eval(a8, 27, 47, 4);

// T29_ver_8 (len=47, expected=4)
fn run_T29_ver_8(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 56, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w4(a4, 1040, 116, 34, 58, 123) in
  let a6 = ints_set(a5, 1044, 125) in
  let a7 = ints_set(a6, 1045, 125) in
  let a8 = ints_set(a7, 1046, 125) in
  run_test_eval(a8, 28, 47, 4);

// T30_ver_str (len=49, expected=4)
fn run_T30_ver_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 34, 55, 34, 44, 34) in
  let a2 = w8(a1, 1016, 114, 111, 111, 116, 34, 58, 34, 114) in
  let a3 = w8(a2, 1024, 111, 111, 116, 34, 44, 34, 110, 111) in
  let a4 = w8(a3, 1032, 100, 101, 115, 34, 58, 123, 34, 114) in
  let a5 = w8(a4, 1040, 111, 111, 116, 34, 58, 123, 125, 125) in
  let a6 = ints_set(a5, 1048, 125) in
  run_test_eval(a6, 29, 49, 4);

// T31_missing_root (len=33, expected=5)
fn run_T31_missing_root(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 110, 111) in
  let a2 = w8(a1, 1016, 100, 101, 115, 34, 58, 123, 34, 114) in
  let a3 = w8(a2, 1024, 111, 111, 116, 34, 58, 123, 125, 125) in
  let a4 = ints_set(a3, 1032, 125) in
  run_test_eval(a4, 30, 33, 5);

// T32_empty_root (len=43, expected=5)
fn run_T32_empty_root(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 34, 44, 34) in
  let a3 = w8(a2, 1024, 110, 111, 100, 101, 115, 34, 58, 123) in
  let a4 = w8(a3, 1032, 34, 114, 111, 111, 116, 34, 58, 123) in
  let a5 = ints_set(a4, 1040, 125) in
  let a6 = ints_set(a5, 1041, 125) in
  let a7 = ints_set(a6, 1042, 125) in
  run_test_eval(a7, 31, 43, 5);

// T33_root_int (len=42, expected=5)
fn run_T33_root_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 49, 44, 34, 110) in
  let a3 = w8(a2, 1024, 111, 100, 101, 115, 34, 58, 123, 34) in
  let a4 = w8(a3, 1032, 114, 111, 111, 116, 34, 58, 123, 125) in
  let a5 = ints_set(a4, 1040, 125) in
  let a6 = ints_set(a5, 1041, 125) in
  run_test_eval(a6, 32, 42, 5);

// T34_missing_nodes (len=27, expected=6)
fn run_T34_missing_nodes(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = ints_set(a2, 1024, 116) in
  let a4 = ints_set(a3, 1025, 34) in
  let a5 = ints_set(a4, 1026, 125) in
  run_test_eval(a5, 33, 27, 6);

// T35_root_not_in_nodes (len=74, expected=6)
fn run_T35_root_not_in_nodes(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 111, 116, 104) in
  let a5 = w8(a4, 1040, 101, 114, 34, 58, 123, 34, 108, 111) in
  let a6 = w8(a5, 1048, 99, 107, 101, 100, 34, 58, 123, 34) in
  let a7 = w8(a6, 1056, 116, 121, 112, 101, 34, 58, 34, 103) in
  let a8 = w8(a7, 1064, 105, 116, 104, 117, 98, 34, 125, 125) in
  let a9 = ints_set(a8, 1072, 125) in
  let a10 = ints_set(a9, 1073, 125) in
  run_test_eval(a10, 34, 74, 6);

// T36_node_no_locked (len=55, expected=7)
fn run_T36_node_no_locked(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w4(a5, 1048, 49, 34, 58, 123) in
  let a7 = ints_set(a6, 1052, 125) in
  let a8 = ints_set(a7, 1053, 125) in
  let a9 = ints_set(a8, 1054, 125) in
  run_test_eval(a9, 35, 55, 7);

// T37_bad_locked_type (len=82, expected=8)
fn run_T37_bad_locked_type(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 49, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 116, 97) in
  let a9 = w8(a8, 1072, 114, 98, 97, 108, 108, 34, 125, 125) in
  let a10 = ints_set(a9, 1080, 125) in
  let a11 = ints_set(a10, 1081, 125) in
  run_test_eval(a11, 36, 82, 8);

// T38_missing_locked_type (len=66, expected=8)
fn run_T38_missing_locked_type(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 49, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 125, 125) in
  let a8 = ints_set(a7, 1064, 125) in
  let a9 = ints_set(a8, 1065, 125) in
  run_test_eval(a9, 37, 66, 8);

// T39_bad_narhash_pfx (len=145, expected=9)
fn run_T39_bad_narhash_pfx(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 49, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 103, 105) in
  let a9 = w8(a8, 1072, 116, 104, 117, 98, 34, 44, 34, 110) in
  let a10 = w8(a9, 1080, 97, 114, 72, 97, 115, 104, 34, 58) in
  let a11 = w8(a10, 1088, 34, 115, 104, 97, 53, 49, 50, 45) in
  let a12 = w8(a11, 1096, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a13 = w8(a12, 1104, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a14 = w8(a13, 1112, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a15 = w8(a14, 1120, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a16 = w8(a15, 1128, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a17 = w8(a16, 1136, 65, 65, 65, 61, 34, 125, 125, 125) in
  let a18 = ints_set(a17, 1144, 125) in
  run_test_eval(a18, 38, 145, 9);

// T40_narhash_42 (len=143, expected=9)
fn run_T40_narhash_42(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 49, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 103, 105) in
  let a9 = w8(a8, 1072, 116, 104, 117, 98, 34, 44, 34, 110) in
  let a10 = w8(a9, 1080, 97, 114, 72, 97, 115, 104, 34, 58) in
  let a11 = w8(a10, 1088, 34, 115, 104, 97, 50, 53, 54, 45) in
  let a12 = w8(a11, 1096, 67, 67, 67, 67, 67, 67, 67, 67) in
  let a13 = w8(a12, 1104, 67, 67, 67, 67, 67, 67, 67, 67) in
  let a14 = w8(a13, 1112, 67, 67, 67, 67, 67, 67, 67, 67) in
  let a15 = w8(a14, 1120, 67, 67, 67, 67, 67, 67, 67, 67) in
  let a16 = w8(a15, 1128, 67, 67, 67, 67, 67, 67, 67, 67) in
  let a17 = w4(a16, 1136, 67, 67, 34, 125) in
  let a18 = ints_set(a17, 1140, 125) in
  let a19 = ints_set(a18, 1141, 125) in
  let a20 = ints_set(a19, 1142, 125) in
  run_test_eval(a20, 39, 143, 9);

// T41_narhash_45 (len=146, expected=9)
fn run_T41_narhash_45(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 49, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 103, 105) in
  let a9 = w8(a8, 1072, 116, 104, 117, 98, 34, 44, 34, 110) in
  let a10 = w8(a9, 1080, 97, 114, 72, 97, 115, 104, 34, 58) in
  let a11 = w8(a10, 1088, 34, 115, 104, 97, 50, 53, 54, 45) in
  let a12 = w8(a11, 1096, 68, 68, 68, 68, 68, 68, 68, 68) in
  let a13 = w8(a12, 1104, 68, 68, 68, 68, 68, 68, 68, 68) in
  let a14 = w8(a13, 1112, 68, 68, 68, 68, 68, 68, 68, 68) in
  let a15 = w8(a14, 1120, 68, 68, 68, 68, 68, 68, 68, 68) in
  let a16 = w8(a15, 1128, 68, 68, 68, 68, 68, 68, 68, 68) in
  let a17 = w8(a16, 1136, 68, 68, 68, 68, 68, 34, 125, 125) in
  let a18 = ints_set(a17, 1144, 125) in
  let a19 = ints_set(a18, 1145, 125) in
  run_test_eval(a19, 40, 146, 9);

// T42_narhash_bad_char (len=145, expected=9)
fn run_T42_narhash_bad_char(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 125, 44, 34, 110) in
  let a6 = w8(a5, 1048, 49, 34, 58, 123, 34, 108, 111, 99) in
  let a7 = w8(a6, 1056, 107, 101, 100, 34, 58, 123, 34, 116) in
  let a8 = w8(a7, 1064, 121, 112, 101, 34, 58, 34, 103, 105) in
  let a9 = w8(a8, 1072, 116, 104, 117, 98, 34, 44, 34, 110) in
  let a10 = w8(a9, 1080, 97, 114, 72, 97, 115, 104, 34, 58) in
  let a11 = w8(a10, 1088, 34, 115, 104, 97, 50, 53, 54, 45) in
  let a12 = w8(a11, 1096, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a13 = w8(a12, 1104, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a14 = w8(a13, 1112, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a15 = w8(a14, 1120, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a16 = w8(a15, 1128, 65, 65, 65, 65, 65, 65, 65, 65) in
  let a17 = w8(a16, 1136, 65, 65, 64, 61, 34, 125, 125, 125) in
  let a18 = ints_set(a17, 1144, 125) in
  run_test_eval(a18, 41, 145, 9);

// T43_dangling_input (len=69, expected=10)
fn run_T43_dangling_input(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w8(a3, 1032, 115, 34, 58, 123, 34, 114, 111, 111) in
  let a5 = w8(a4, 1040, 116, 34, 58, 123, 34, 105, 110, 112) in
  let a6 = w8(a5, 1048, 117, 116, 115, 34, 58, 123, 34, 120) in
  let a7 = w8(a6, 1056, 34, 58, 34, 103, 104, 111, 115, 116) in
  let a8 = w4(a7, 1064, 34, 125, 125, 125) in
  let a9 = ints_set(a8, 1068, 125) in
  run_test_eval(a9, 42, 69, 10);

// T44_nodes_array (len=38, expected=6)
fn run_T44_nodes_array(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 118, 101, 114, 115, 105, 111) in
  let a1 = w8(a0, 1008, 110, 34, 58, 55, 44, 34, 114, 111) in
  let a2 = w8(a1, 1016, 111, 116, 34, 58, 34, 114, 111, 111) in
  let a3 = w8(a2, 1024, 116, 34, 44, 34, 110, 111, 100, 101) in
  let a4 = w4(a3, 1032, 115, 34, 58, 91) in
  let a5 = ints_set(a4, 1036, 93) in
  let a6 = ints_set(a5, 1037, 125) in
  run_test_eval(a6, 43, 38, 6);

fn count_pass_step(s:ints, i:int, d:int) -> ints =
  let cur = rd(s, 2) in
  let ok = rd(s, 16 + i) in
  wr(s, 2, cur + ok);

fn main(s:ints) -> ints =
  let t0 = run_T01_minimal(s) in
  let t1 = run_T02_github_hash44(t0) in
  let t2 = run_T03_gitlab_orig(t1) in
  let t3 = run_T04_git_type(t2) in
  let t4 = run_T05_path_type(t3) in
  let t5 = run_T06_hash43(t4) in
  let t6 = run_T07_valid_input_ref(t5) in
  let t7 = run_T08_rev_key_order(t6) in
  let t8 = run_T09_whitespace_crlf(t7) in
  let t9 = run_T10_escaped_str(t8) in
  let t10 = run_T11_custom_root_name(t9) in
  let t11 = run_T12_no_narhash(t10) in
  let t12 = run_T13_empty(t11) in
  let t13 = run_T14_top_array(t12) in
  let t14 = run_T15_unclosed_obj(t13) in
  let t15 = run_T16_unclosed_arr(t14) in
  let t16 = run_T17_unclosed_str(t15) in
  let t17 = run_T18_bad_escape(t16) in
  let t18 = run_T19_trailing_comma(t17) in
  let t19 = run_T20_trailing_garbage(t18) in
  let t20 = run_T21_depth_over16(t19) in
  let t21 = run_T22_ctrl_byte(t20) in
  let t22 = run_T23_del_byte(t21) in
  let t23 = run_T24_dup_version(t22) in
  let t24 = run_T25_dup_root(t23) in
  let t25 = run_T26_dup_nodes(t24) in
  let t26 = run_T27_missing_ver(t25) in
  let t27 = run_T28_ver_6(t26) in
  let t28 = run_T29_ver_8(t27) in
  let t29 = run_T30_ver_str(t28) in
  let t30 = run_T31_missing_root(t29) in
  let t31 = run_T32_empty_root(t30) in
  let t32 = run_T33_root_int(t31) in
  let t33 = run_T34_missing_nodes(t32) in
  let t34 = run_T35_root_not_in_nodes(t33) in
  let t35 = run_T36_node_no_locked(t34) in
  let t36 = run_T37_bad_locked_type(t35) in
  let t37 = run_T38_missing_locked_type(t36) in
  let t38 = run_T39_bad_narhash_pfx(t37) in
  let t39 = run_T40_narhash_42(t38) in
  let t40 = run_T41_narhash_45(t39) in
  let t41 = run_T42_narhash_bad_char(t40) in
  let t42 = run_T43_dangling_input(t41) in
  let t43 = run_T44_nodes_array(t42) in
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
  wr(r5, 7, 1179405111);
