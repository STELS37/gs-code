// PHP Composer composer.json manifest JSON validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x434D5052 "CMPR")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active composer.json document bytes
//   4000..4063 : JSON parser FSM & top-level state registers
//   4100..4131 : Container stack (kind: 1=obj, 2=arr) indexed by depth
//   4140..4171 : Expect stack (0=top, 1=key, 2=colon, 3=val, 4=comma_or_end)
//   4180..4195 : Per-depth key_id stack
//   4200..4231 : Seen top-level key hash table (16 slots x 2 words: h1, h2)

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_low_alnum(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_name_sep(c:int) -> int = (c == 95 || c == 46 || c == 45) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_esc_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

fn eq_name(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 110) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 109) && (ints_get(s, pos + 3, 0) == 101)) ? 1 : 0;
fn eq_type(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 116) && (ints_get(s, pos + 1, 0) == 121) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 101)) ? 1 : 0;
fn eq_minstab(s:ints, pos:int, slen:int) -> int =
  ((slen == 17) && (ints_get(s, pos + 0, 0) == 109) && (ints_get(s, pos + 1, 0) == 105) && (ints_get(s, pos + 2, 0) == 110) && (ints_get(s, pos + 3, 0) == 105) && (ints_get(s, pos + 4, 0) == 109) && (ints_get(s, pos + 5, 0) == 117) && (ints_get(s, pos + 6, 0) == 109) && (ints_get(s, pos + 7, 0) == 45) && (ints_get(s, pos + 8, 0) == 115) && (ints_get(s, pos + 9, 0) == 116) && (ints_get(s, pos + 10, 0) == 97) && (ints_get(s, pos + 11, 0) == 98) && (ints_get(s, pos + 12, 0) == 105) && (ints_get(s, pos + 13, 0) == 108) && (ints_get(s, pos + 14, 0) == 105) && (ints_get(s, pos + 15, 0) == 116) && (ints_get(s, pos + 16, 0) == 121)) ? 1 : 0;
fn eq_prefstab(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 101) && (ints_get(s, pos + 3, 0) == 102) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 114) && (ints_get(s, pos + 6, 0) == 45) && (ints_get(s, pos + 7, 0) == 115) && (ints_get(s, pos + 8, 0) == 116) && (ints_get(s, pos + 9, 0) == 97) && (ints_get(s, pos + 10, 0) == 98) && (ints_get(s, pos + 11, 0) == 108) && (ints_get(s, pos + 12, 0) == 101)) ? 1 : 0;
fn eq_require(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 114) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 113) && (ints_get(s, pos + 3, 0) == 117) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 114) && (ints_get(s, pos + 6, 0) == 101)) ? 1 : 0;
fn eq_reqdev(s:ints, pos:int, slen:int) -> int =
  ((slen == 11) && (ints_get(s, pos + 0, 0) == 114) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 113) && (ints_get(s, pos + 3, 0) == 117) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 114) && (ints_get(s, pos + 6, 0) == 101) && (ints_get(s, pos + 7, 0) == 45) && (ints_get(s, pos + 8, 0) == 100) && (ints_get(s, pos + 9, 0) == 101) && (ints_get(s, pos + 10, 0) == 118)) ? 1 : 0;
fn eq_autoload(s:ints, pos:int, slen:int) -> int =
  ((slen == 8) && (ints_get(s, pos + 0, 0) == 97) && (ints_get(s, pos + 1, 0) == 117) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 111) && (ints_get(s, pos + 4, 0) == 108) && (ints_get(s, pos + 5, 0) == 111) && (ints_get(s, pos + 6, 0) == 97) && (ints_get(s, pos + 7, 0) == 100)) ? 1 : 0;
fn eq_psr4(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 115) && (ints_get(s, pos + 2, 0) == 114) && (ints_get(s, pos + 3, 0) == 45) && (ints_get(s, pos + 4, 0) == 52)) ? 1 : 0;
fn eq_lib(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 108) && (ints_get(s, pos + 1, 0) == 105) && (ints_get(s, pos + 2, 0) == 98) && (ints_get(s, pos + 3, 0) == 114) && (ints_get(s, pos + 4, 0) == 97) && (ints_get(s, pos + 5, 0) == 114) && (ints_get(s, pos + 6, 0) == 121)) ? 1 : 0;
fn eq_proj(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 106) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 99) && (ints_get(s, pos + 6, 0) == 116)) ? 1 : 0;
fn eq_meta(s:ints, pos:int, slen:int) -> int =
  ((slen == 11) && (ints_get(s, pos + 0, 0) == 109) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 97) && (ints_get(s, pos + 4, 0) == 112) && (ints_get(s, pos + 5, 0) == 97) && (ints_get(s, pos + 6, 0) == 99) && (ints_get(s, pos + 7, 0) == 107) && (ints_get(s, pos + 8, 0) == 97) && (ints_get(s, pos + 9, 0) == 103) && (ints_get(s, pos + 10, 0) == 101)) ? 1 : 0;
fn eq_plugin(s:ints, pos:int, slen:int) -> int =
  ((slen == 15) && (ints_get(s, pos + 0, 0) == 99) && (ints_get(s, pos + 1, 0) == 111) && (ints_get(s, pos + 2, 0) == 109) && (ints_get(s, pos + 3, 0) == 112) && (ints_get(s, pos + 4, 0) == 111) && (ints_get(s, pos + 5, 0) == 115) && (ints_get(s, pos + 6, 0) == 101) && (ints_get(s, pos + 7, 0) == 114) && (ints_get(s, pos + 8, 0) == 45) && (ints_get(s, pos + 9, 0) == 112) && (ints_get(s, pos + 10, 0) == 108) && (ints_get(s, pos + 11, 0) == 117) && (ints_get(s, pos + 12, 0) == 103) && (ints_get(s, pos + 13, 0) == 105) && (ints_get(s, pos + 14, 0) == 110)) ? 1 : 0;
fn eq_dev(s:ints, pos:int, slen:int) -> int =
  ((slen == 3) && (ints_get(s, pos + 0, 0) == 100) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 118)) ? 1 : 0;
fn eq_alpha(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 97) && (ints_get(s, pos + 1, 0) == 108) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 104) && (ints_get(s, pos + 4, 0) == 97)) ? 1 : 0;
fn eq_beta(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 98) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 97)) ? 1 : 0;
fn eq_rc(s:ints, pos:int, slen:int) -> int =
  ((slen == 2) && (ints_get(s, pos + 0, 0) == 82) && (ints_get(s, pos + 1, 0) == 67)) ? 1 : 0;
fn eq_stable(s:ints, pos:int, slen:int) -> int =
  ((slen == 6) && (ints_get(s, pos + 0, 0) == 115) && (ints_get(s, pos + 1, 0) == 116) && (ints_get(s, pos + 2, 0) == 97) && (ints_get(s, pos + 3, 0) == 98) && (ints_get(s, pos + 4, 0) == 108) && (ints_get(s, pos + 5, 0) == 101)) ? 1 : 0;


// State slots:
//   4000: err
//   4001: pos
//   4002: doc_len
//   4003: depth (0..16)
//   4004: in_str (0/1)
//   4005: esc (0/1)
//   4006: in_num (0/1)
//   4007: lit_kind (0=none, 1=true, 2=false, 3=null)
//   4008: str_start
//   4009: str_len
//   4010: str_h1
//   4011: str_h2
//   4012: lit_len
//   4013: str_is_key
//   4014: saw_top_obj
//   4015: done_top
//   4016: has_name
//   4017: name_ok
//   4018: name_stage (0=v_start, 1=v_alnum, 2=v_sep, 3=p_start, 4=p_alnum, 5=p_sep)
//   4019: top_key_cnt
//   4029: top_expect
//   4031: saw_comma

fn clr_range_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_range_step, 240, s, 0) in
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

// Key IDs: 1=name, 2=type, 3=minimum-stability, 4=prefer-stable, 5=require, 6=require-dev, 7=autoload, 8=psr-4, 9=other
fn is_valid_type(s:ints, pos:int, slen:int) -> int =
  (eq_lib(s, pos, slen) == 1 || eq_proj(s, pos, slen) == 1 ||
   eq_meta(s, pos, slen) == 1 || eq_plugin(s, pos, slen) == 1) ? 1 : 0;

fn is_valid_stab(s:ints, pos:int, slen:int) -> int =
  (eq_dev(s, pos, slen) == 1 || eq_alpha(s, pos, slen) == 1 ||
   eq_beta(s, pos, slen) == 1 || eq_rc(s, pos, slen) == 1 ||
   eq_stable(s, pos, slen) == 1) ? 1 : 0;

fn top_key_match(s:ints, idx:int, h1:int, h2:int) -> int =
  let cnt = rd(s, 4019) in
  let sh1 = rd(s, 4200 + idx * 2) in
  let sh2 = rd(s, 4200 + idx * 2 + 1) in
  ((idx < cnt) && (sh1 == h1) && (sh2 == h2)) ? 1 : 0;

fn is_dup_top_key(s:ints, h1:int, h2:int) -> int =
  (top_key_match(s, 0, h1, h2) == 1 || top_key_match(s, 1, h1, h2) == 1 ||
   top_key_match(s, 2, h1, h2) == 1 || top_key_match(s, 3, h1, h2) == 1 ||
   top_key_match(s, 4, h1, h2) == 1 || top_key_match(s, 5, h1, h2) == 1 ||
   top_key_match(s, 6, h1, h2) == 1 || top_key_match(s, 7, h1, h2) == 1 ||
   top_key_match(s, 8, h1, h2) == 1 || top_key_match(s, 9, h1, h2) == 1 ||
   top_key_match(s, 10, h1, h2) == 1 || top_key_match(s, 11, h1, h2) == 1 ||
   top_key_match(s, 12, h1, h2) == 1 || top_key_match(s, 13, h1, h2) == 1 ||
   top_key_match(s, 14, h1, h2) == 1 || top_key_match(s, 15, h1, h2) == 1) ? 1 : 0;

fn on_key_depth1(s:ints, st:int, slen:int) -> ints =
  let h1 = rd(s, 4010) in
  let h2 = rd(s, 4011) in
  let cnt = rd(s, 4019) in
  let dup = is_dup_top_key(s, h1, h2) in
  let is_n = eq_name(s, st, slen) in
  let kid =
    (is_n == 1) ? 1 :
    (eq_type(s, st, slen) == 1) ? 2 :
    (eq_minstab(s, st, slen) == 1) ? 3 :
    (eq_prefstab(s, st, slen) == 1) ? 4 :
    (eq_require(s, st, slen) == 1) ? 5 :
    (eq_reqdev(s, st, slen) == 1) ? 6 :
    (eq_autoload(s, st, slen) == 1) ? 7 : 9 in
  let rec_ok = (dup == 0 && cnt < 16) ? 1 : 0 in
  let woff = 4200 + cnt * 2 in
  let s1 = (dup == 1) ? wr(s, 4000, 3) : s in
  let s2 = (rec_ok == 1) ? wr(wr(wr(s1, woff, h1), woff + 1, h2), 4019, cnt + 1) : s1 in
  let s3 = (is_n == 1) ? wr(s2, 4016, 1) : s2 in
  wr(s3, 4180 + 1, kid);

fn on_key_depth2(s:ints, st:int, slen:int) -> ints =
  let pk = parent_kid(s) in
  let is_p4 = eq_psr4(s, st, slen) in
  let kid = (pk == 7 && is_p4 == 1) ? 8 : 9 in
  wr(s, 4180 + 2, kid);

fn on_close_key(s:ints) -> ints =
  let d = rd(s, 4003) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let s1 = wr(s, 4004, 0) in
  let s2 = (d == 1) ? on_key_depth1(s1, st, slen) :
           (d == 2) ? on_key_depth2(s1, st, slen) :
           wr(s1, 4180 + d, 9) in
  set_expect(s2, 2);

fn val_type_err(d:int, kid:int, pk:int, ppk:int, is_str:int) -> int =
  (d == 1 && kid == 1 && is_str == 0) ? 4 :
  (d == 1 && kid == 2 && is_str == 0) ? 6 :
  (d == 1 && kid == 3 && is_str == 0) ? 7 :
  (d == 1 && kid == 4) ? 8 :
  (d == 1 && (kid == 5 || kid == 6)) ? 9 :
  (d == 1 && kid == 7) ? 10 :
  (d == 2 && pk == 7 && kid == 8) ? 10 :
  (d == 2 && (pk == 5 || pk == 6) && is_str == 0) ? 9 :
  (d == 3 && ppk == 7 && pk == 8 && is_str == 0) ? 10 : 0;

fn parent_parent_kid(s:ints) -> int =
  let d = rd(s, 4003) in
  (d > 1) ? rd(s, 4180 + d - 2) : 0;

fn on_close_val_str(s:ints) -> ints =
  let d = rd(s, 4003) in
  let st = rd(s, 4008) in
  let slen = rd(s, 4009) in
  let nok = rd(s, 4017) in
  let nstg = rd(s, 4018) in
  let kid = cur_kid(s) in
  let pk = parent_kid(s) in
  let ppk = parent_parent_kid(s) in
  let is_name = (d == 1 && kid == 1) ? 1 : 0 in
  let is_type = (d == 1 && kid == 2) ? 1 : 0 in
  let is_stab = (d == 1 && kid == 3) ? 1 : 0 in
  let is_pref = (d == 1 && kid == 4) ? 1 : 0 in
  let is_req_v = (d == 2 && (pk == 5 || pk == 6)) ? 1 : 0 in
  let is_p4_v = (d == 3 && ppk == 7 && pk == 8) ? 1 : 0 in
  let name_valid = (nok == 1 && nstg == 4) ? 1 : 0 in
  let err_c =
    (is_name == 1 && name_valid == 0) ? 5 :
    (is_type == 1 && is_valid_type(s, st, slen) == 0) ? 6 :
    (is_stab == 1 && is_valid_stab(s, st, slen) == 0) ? 7 :
    (is_pref == 1) ? 8 :
    (is_req_v == 1 && slen == 0) ? 9 :
    (is_p4_v == 1 && slen == 0) ? 10 :
    (d == 1 && (kid == 5 || kid == 6)) ? 9 :
    (d == 1 && kid == 7) ? 10 :
    (d == 2 && pk == 7 && kid == 8) ? 10 : 0 in
  let s1 = wr(s, 4004, 0) in
  let s2 = (err_c != 0) ? wr(s1, 4000, err_c) : s1 in
  set_expect(s2, (d == 0) ? 1 : 4);

fn step_name_char(s:ints, c:int) -> ints =
  let nok = rd(s, 4017) in
  let stg = rd(s, 4018) in
  let al = is_low_alnum(c) in
  let sp = is_name_sep(c) in
  let sl = (c == 47) ? 1 : 0 in
  let nstg =
    (stg == 0 && al == 1) ? 1 :
    (stg == 1 && al == 1) ? 1 :
    (stg == 1 && sp == 1) ? 2 :
    (stg == 1 && sl == 1) ? 3 :
    (stg == 2 && al == 1) ? 1 :
    (stg == 3 && al == 1) ? 4 :
    (stg == 4 && al == 1) ? 4 :
    (stg == 4 && sp == 1) ? 5 :
    (stg == 5 && al == 1) ? 4 : -1 in
  let nnok = (nok == 1 && nstg >= 0) ? 1 : 0 in
  let s1 = wr(s, 4017, nnok) in
  wr(s1, 4018, (nstg >= 0) ? nstg : 0);

fn step_in_str(s:ints, c:int) -> ints =
  let esc = rd(s, 4005) in
  let slen = rd(s, 4009) in
  let h1 = rd(s, 4010) in
  let h2 = rd(s, 4011) in
  let is_key = rd(s, 4013) in
  let d = rd(s, 4003) in
  let kid = cur_kid(s) in
  let is_name_val = (d == 1 && kid == 1 && is_key == 0) ? 1 : 0 in
  (esc == 1) ? (
    (is_esc_ok(c) == 1) ? wr(wr(s, 4005, 0), 4009, slen + 1) : wr(s, 4000, 2)
  ) :
  (c == 92) ? wr(s, 4005, 1) :
  (c == 34) ? ((is_key == 1) ? on_close_key(s) : on_close_val_str(s)) :
  (c < 32) ? wr(s, 4000, 1) :
  let nh1 = (h1 * 31 + c) % 65521 in
  let nh2 = (h2 * 131 + c) % 65519 in
  let s1 = (is_name_val == 1) ? step_name_char(s, c) : s in
  let s2 = wr(s1, 4009, slen + 1) in
  let s3 = wr(s2, 4010, nh1) in
  wr(s3, 4011, nh2);

fn on_open_brace(s:ints) -> ints =
  let d = rd(s, 4003) in
  let exp = cur_expect(s) in
  let kid = cur_kid(s) in
  let pk = parent_kid(s) in
  let ppk = parent_parent_kid(s) in
  let nd = d + 1 in
  let te = (d == 1 && kid == 1) ? 4 :
           (d == 1 && kid == 2) ? 6 :
           (d == 1 && kid == 3) ? 7 :
           (d == 1 && kid == 4) ? 8 :
           (d == 2 && (pk == 5 || pk == 6)) ? 9 :
           (d == 3 && ppk == 7 && pk == 8) ? 10 : 0 in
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
  let kid = cur_kid(s) in
  let pk = parent_kid(s) in
  let ppk = parent_parent_kid(s) in
  let nd = d + 1 in
  let te = val_type_err(d, kid, pk, ppk, 0) in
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
  let s0 = wr(s, 4031, 0) in
  let s1 = wr(s0, 4004, 1) in
  let s2 = wr(s1, 4005, 0) in
  let s3 = wr(s2, 4008, ap + 1) in
  let s4 = wr(s3, 4009, 0) in
  let s5 = wr(s4, 4010, 0) in
  let s6 = wr(s5, 4011, 0) in
  let s7 = wr(s6, 4013, is_key) in
  let s8 = wr(s7, 4017, (is_val == 1 && d == 1 && cur_kid(s7) == 1) ? 1 : rd(s7, 4017)) in
  wr(s8, 4018, (is_val == 1 && d == 1 && cur_kid(s8) == 1) ? 0 : rd(s8, 4018));

fn finish_num(s:ints) -> ints =
  let d = rd(s, 4003) in
  let te = val_type_err(d, cur_kid(s), parent_kid(s), parent_parent_kid(s), 0) in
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
    let te = (d == 1 && kid == 4 && is_bool == 1) ? 0 : val_type_err(d, kid, parent_kid(s), parent_parent_kid(s), 0) in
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
  let has_name = rd(s, 4016) in
  (err != 0) ? err :
  (in_s == 1 || lk != 0 || d != 0 || saw_top == 0 || done_top == 0) ? 2 :
  (has_name == 0) ? 4 : 0;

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

// T01_minimal (len=19, expected=0)
fn run_T01_minimal(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 97, 112) in
  let a2 = ints_set(a1, 1016, 112) in
  let a3 = ints_set(a2, 1017, 34) in
  let a4 = ints_set(a3, 1018, 125) in
  run_test_eval(a4, 0, 19, 0);

// T02_full (len=208, expected=0)
fn run_T02_full(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 97, 112) in
  let a2 = w8(a1, 1016, 112, 34, 44, 34, 116, 121, 112, 101) in
  let a3 = w8(a2, 1024, 34, 58, 34, 108, 105, 98, 114, 97) in
  let a4 = w8(a3, 1032, 114, 121, 34, 44, 34, 108, 105, 99) in
  let a5 = w8(a4, 1040, 101, 110, 115, 101, 34, 58, 34, 77) in
  let a6 = w8(a5, 1048, 73, 84, 34, 44, 34, 109, 105, 110) in
  let a7 = w8(a6, 1056, 105, 109, 117, 109, 45, 115, 116, 97) in
  let a8 = w8(a7, 1064, 98, 105, 108, 105, 116, 121, 34, 58) in
  let a9 = w8(a8, 1072, 34, 115, 116, 97, 98, 108, 101, 34) in
  let a10 = w8(a9, 1080, 44, 34, 112, 114, 101, 102, 101, 114) in
  let a11 = w8(a10, 1088, 45, 115, 116, 97, 98, 108, 101, 34) in
  let a12 = w8(a11, 1096, 58, 116, 114, 117, 101, 44, 34, 114) in
  let a13 = w8(a12, 1104, 101, 113, 117, 105, 114, 101, 34, 58) in
  let a14 = w8(a13, 1112, 123, 34, 112, 104, 112, 34, 58, 34) in
  let a15 = w8(a14, 1120, 62, 61, 56, 46, 50, 34, 125, 44) in
  let a16 = w8(a15, 1128, 34, 114, 101, 113, 117, 105, 114, 101) in
  let a17 = w8(a16, 1136, 45, 100, 101, 118, 34, 58, 123, 34) in
  let a18 = w8(a17, 1144, 112, 104, 112, 117, 110, 105, 116, 47) in
  let a19 = w8(a18, 1152, 112, 104, 112, 117, 110, 105, 116, 34) in
  let a20 = w8(a19, 1160, 58, 34, 94, 49, 49, 46, 48, 34) in
  let a21 = w8(a20, 1168, 125, 44, 34, 97, 117, 116, 111, 108) in
  let a22 = w8(a21, 1176, 111, 97, 100, 34, 58, 123, 34, 112) in
  let a23 = w8(a22, 1184, 115, 114, 45, 52, 34, 58, 123, 34) in
  let a24 = w8(a23, 1192, 65, 112, 112, 92, 92, 34, 58, 34) in
  let a25 = w8(a24, 1200, 115, 114, 99, 47, 34, 125, 125, 125) in
  run_test_eval(a25, 1, 208, 0);

// T03_type_project (len=37, expected=0)
fn run_T03_type_project(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 115, 105) in
  let a2 = w8(a1, 1016, 116, 101, 34, 44, 34, 116, 121, 112) in
  let a3 = w8(a2, 1024, 101, 34, 58, 34, 112, 114, 111, 106) in
  let a4 = w4(a3, 1032, 101, 99, 116, 34) in
  let a5 = ints_set(a4, 1036, 125) in
  run_test_eval(a5, 2, 37, 0);

// T04_type_meta (len=41, expected=0)
fn run_T04_type_meta(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 109, 101) in
  let a2 = w8(a1, 1016, 116, 97, 34, 44, 34, 116, 121, 112) in
  let a3 = w8(a2, 1024, 101, 34, 58, 34, 109, 101, 116, 97) in
  let a4 = w8(a3, 1032, 112, 97, 99, 107, 97, 103, 101, 34) in
  let a5 = ints_set(a4, 1040, 125) in
  run_test_eval(a5, 3, 41, 0);

// T05_type_plugin (len=45, expected=0)
fn run_T05_type_plugin(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 112, 108) in
  let a2 = w8(a1, 1016, 117, 103, 34, 44, 34, 116, 121, 112) in
  let a3 = w8(a2, 1024, 101, 34, 58, 34, 99, 111, 109, 112) in
  let a4 = w8(a3, 1032, 111, 115, 101, 114, 45, 112, 108, 117) in
  let a5 = w4(a4, 1040, 103, 105, 110, 34) in
  let a6 = ints_set(a5, 1044, 125) in
  run_test_eval(a6, 4, 45, 0);

// T06_stab_rc (len=44, expected=0)
fn run_T06_stab_rc(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 97, 112) in
  let a2 = w8(a1, 1016, 112, 34, 44, 34, 109, 105, 110, 105) in
  let a3 = w8(a2, 1024, 109, 117, 109, 45, 115, 116, 97, 98) in
  let a4 = w8(a3, 1032, 105, 108, 105, 116, 121, 34, 58, 34) in
  let a5 = w4(a4, 1040, 82, 67, 34, 125) in
  run_test_eval(a5, 5, 44, 0);

// T07_stab_dev (len=45, expected=0)
fn run_T07_stab_dev(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 97, 112) in
  let a2 = w8(a1, 1016, 112, 34, 44, 34, 109, 105, 110, 105) in
  let a3 = w8(a2, 1024, 109, 117, 109, 45, 115, 116, 97, 98) in
  let a4 = w8(a3, 1032, 105, 108, 105, 116, 121, 34, 58, 34) in
  let a5 = w4(a4, 1040, 100, 101, 118, 34) in
  let a6 = ints_set(a5, 1044, 125) in
  run_test_eval(a6, 6, 45, 0);

// T08_stab_alpha (len=47, expected=0)
fn run_T08_stab_alpha(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 97, 112) in
  let a2 = w8(a1, 1016, 112, 34, 44, 34, 109, 105, 110, 105) in
  let a3 = w8(a2, 1024, 109, 117, 109, 45, 115, 116, 97, 98) in
  let a4 = w8(a3, 1032, 105, 108, 105, 116, 121, 34, 58, 34) in
  let a5 = w4(a4, 1040, 97, 108, 112, 104) in
  let a6 = ints_set(a5, 1044, 97) in
  let a7 = ints_set(a6, 1045, 34) in
  let a8 = ints_set(a7, 1046, 125) in
  run_test_eval(a8, 7, 47, 0);

// T09_prefer_false (len=41, expected=0)
fn run_T09_prefer_false(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 99, 109, 101, 47, 97, 112) in
  let a2 = w8(a1, 1016, 112, 34, 44, 34, 112, 114, 101, 102) in
  let a3 = w8(a2, 1024, 101, 114, 45, 115, 116, 97, 98, 108) in
  let a4 = w8(a3, 1032, 101, 34, 58, 102, 97, 108, 115, 101) in
  let a5 = ints_set(a4, 1040, 125) in
  run_test_eval(a5, 8, 41, 0);

// T10_name_seps (len=32, expected=0)
fn run_T10_name_seps(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 109, 121, 95, 111, 114, 103, 46) in
  let a2 = w8(a1, 1016, 118, 50, 47, 119, 101, 98, 45, 97) in
  let a3 = w8(a2, 1024, 112, 112, 95, 49, 46, 48, 34, 125) in
  run_test_eval(a3, 9, 32, 0);

// T11_ws_crlf (len=67, expected=0)
fn run_T11_ws_crlf(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 13, 10, 32, 32, 34, 110, 97) in
  let a1 = w8(a0, 1008, 109, 101, 34, 58, 32, 34, 97, 47) in
  let a2 = w8(a1, 1016, 98, 34, 44, 10, 9, 34, 97, 117) in
  let a3 = w8(a2, 1024, 116, 111, 108, 111, 97, 100, 34, 58) in
  let a4 = w8(a3, 1032, 32, 123, 32, 34, 112, 115, 114, 45) in
  let a5 = w8(a4, 1040, 52, 34, 58, 32, 123, 32, 34, 65) in
  let a6 = w8(a5, 1048, 92, 92, 34, 58, 32, 34, 115, 114) in
  let a7 = w8(a6, 1056, 99, 47, 34, 32, 125, 32, 125, 10) in
  let a8 = ints_set(a7, 1064, 125) in
  let a9 = ints_set(a8, 1065, 13) in
  let a10 = ints_set(a9, 1066, 10) in
  run_test_eval(a10, 10, 67, 0);

// T12_empty_maps (len=51, expected=0)
fn run_T12_empty_maps(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 34, 58) in
  let a3 = w8(a2, 1024, 123, 125, 44, 34, 97, 117, 116, 111) in
  let a4 = w8(a3, 1032, 108, 111, 97, 100, 34, 58, 123, 34) in
  let a5 = w8(a4, 1040, 112, 115, 114, 45, 52, 34, 58, 123) in
  let a6 = ints_set(a5, 1048, 125) in
  let a7 = ints_set(a6, 1049, 125) in
  let a8 = ints_set(a7, 1050, 125) in
  run_test_eval(a8, 11, 51, 0);

// T13_empty (len=0, expected=2)
fn run_T13_empty(s:ints) -> ints =
  run_test_eval(s, 12, 0, 2);

// T14_top_array (len=2, expected=2)
fn run_T14_top_array(s:ints) -> ints =
  let a0 = ints_set(s, 1000, 91) in
  let a1 = ints_set(a0, 1001, 93) in
  run_test_eval(a1, 13, 2, 2);

// T15_unclosed_obj (len=13, expected=2)
fn run_T15_unclosed_obj(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 34) in
  run_test_eval(a2, 14, 13, 2);

// T16_unclosed_arr (len=21, expected=2)
fn run_T16_unclosed_arr(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 120) in
  let a2 = w4(a1, 1016, 34, 58, 91, 49) in
  let a3 = ints_set(a2, 1020, 125) in
  run_test_eval(a3, 15, 21, 2);

// T17_unclosed_str (len=13, expected=2)
fn run_T17_unclosed_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 125) in
  run_test_eval(a2, 16, 13, 2);

// T18_bad_escape (len=29, expected=2)
fn run_T18_bad_escape(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 108) in
  let a2 = w8(a1, 1016, 105, 99, 101, 110, 115, 101, 34, 58) in
  let a3 = w4(a2, 1024, 34, 92, 113, 34) in
  let a4 = ints_set(a3, 1028, 125) in
  run_test_eval(a4, 17, 29, 2);

// T19_trailing_comma (len=15, expected=2)
fn run_T19_trailing_comma(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 34) in
  let a3 = ints_set(a2, 1013, 44) in
  let a4 = ints_set(a3, 1014, 125) in
  run_test_eval(a4, 18, 15, 2);

// T20_trailing_garbage (len=15, expected=2)
fn run_T20_trailing_garbage(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 34) in
  let a3 = ints_set(a2, 1013, 125) in
  let a4 = ints_set(a3, 1014, 120) in
  run_test_eval(a4, 19, 15, 2);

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

// T22_ctrl_byte (len=15, expected=1)
fn run_T22_ctrl_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 34) in
  let a3 = ints_set(a2, 1013, 1) in
  let a4 = ints_set(a3, 1014, 125) in
  run_test_eval(a4, 21, 15, 1);

// T23_del_byte (len=15, expected=1)
fn run_T23_del_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 34) in
  let a3 = ints_set(a2, 1013, 127) in
  let a4 = ints_set(a3, 1014, 125) in
  run_test_eval(a4, 22, 15, 1);

// T24_dup_name (len=27, expected=3)
fn run_T24_dup_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 110) in
  let a2 = w8(a1, 1016, 97, 109, 101, 34, 58, 34, 99, 47) in
  let a3 = ints_set(a2, 1024, 100) in
  let a4 = ints_set(a3, 1025, 34) in
  let a5 = ints_set(a4, 1026, 125) in
  run_test_eval(a5, 23, 27, 3);

// T25_dup_type (len=48, expected=3)
fn run_T25_dup_type(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 116) in
  let a2 = w8(a1, 1016, 121, 112, 101, 34, 58, 34, 108, 105) in
  let a3 = w8(a2, 1024, 98, 114, 97, 114, 121, 34, 44, 34) in
  let a4 = w8(a3, 1032, 116, 121, 112, 101, 34, 58, 34, 112) in
  let a5 = w8(a4, 1040, 114, 111, 106, 101, 99, 116, 34, 125) in
  run_test_eval(a5, 24, 48, 3);

// T26_dup_require (len=40, expected=3)
fn run_T26_dup_require(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 34, 58) in
  let a3 = w8(a2, 1024, 123, 125, 44, 34, 114, 101, 113, 117) in
  let a4 = w8(a3, 1032, 105, 114, 101, 34, 58, 123, 125, 125) in
  run_test_eval(a4, 25, 40, 3);

// T27_missing_name (len=18, expected=4)
fn run_T27_missing_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 116, 121, 112, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 108, 105, 98, 114, 97, 114, 121) in
  let a2 = ints_set(a1, 1016, 34) in
  let a3 = ints_set(a2, 1017, 125) in
  run_test_eval(a3, 26, 18, 4);

// T28_name_int (len=12, expected=4)
fn run_T28_name_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 49, 50, 51, 125) in
  run_test_eval(a1, 27, 12, 4);

// T29_name_noslash (len=18, expected=5)
fn run_T29_name_noslash(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 110, 111, 115, 108, 97, 115, 104) in
  let a2 = ints_set(a1, 1016, 34) in
  let a3 = ints_set(a2, 1017, 125) in
  run_test_eval(a3, 28, 18, 5);

// T30_name_upper (len=19, expected=5)
fn run_T30_name_upper(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 65, 99, 109, 101, 47, 65, 112) in
  let a2 = ints_set(a1, 1016, 112) in
  let a3 = ints_set(a2, 1017, 34) in
  let a4 = ints_set(a3, 1018, 125) in
  run_test_eval(a4, 29, 19, 5);

// T31_name_two_slash (len=16, expected=5)
fn run_T31_name_two_slash(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 47, 99, 34, 125) in
  run_test_eval(a1, 30, 16, 5);

// T32_name_dbl_sep (len=17, expected=5)
fn run_T32_name_dbl_sep(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 45, 45, 98, 47, 99, 34) in
  let a2 = ints_set(a1, 1016, 125) in
  run_test_eval(a2, 31, 17, 5);

// T33_name_lead_sep (len=15, expected=5)
fn run_T33_name_lead_sep(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 45, 97, 47) in
  let a2 = ints_set(a1, 1012, 98) in
  let a3 = ints_set(a2, 1013, 34) in
  let a4 = ints_set(a3, 1014, 125) in
  run_test_eval(a4, 32, 15, 5);

// T34_name_trail_sep (len=15, expected=5)
fn run_T34_name_trail_sep(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w4(a0, 1008, 34, 97, 47, 98) in
  let a2 = ints_set(a1, 1012, 45) in
  let a3 = ints_set(a2, 1013, 34) in
  let a4 = ints_set(a3, 1014, 125) in
  run_test_eval(a4, 33, 15, 5);

// T35_bad_type (len=30, expected=6)
fn run_T35_bad_type(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 116) in
  let a2 = w8(a1, 1016, 121, 112, 101, 34, 58, 34, 98, 117) in
  let a3 = w4(a2, 1024, 110, 100, 108, 101) in
  let a4 = ints_set(a3, 1028, 34) in
  let a5 = ints_set(a4, 1029, 125) in
  run_test_eval(a5, 34, 30, 6);

// T36_bad_stab_lc (len=39, expected=7)
fn run_T36_bad_stab_lc(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 109) in
  let a2 = w8(a1, 1016, 105, 110, 105, 109, 117, 109, 45, 115) in
  let a3 = w8(a2, 1024, 116, 97, 98, 105, 108, 105, 116, 121) in
  let a4 = w4(a3, 1032, 34, 58, 34, 114) in
  let a5 = ints_set(a4, 1036, 99) in
  let a6 = ints_set(a5, 1037, 34) in
  let a7 = ints_set(a6, 1038, 125) in
  run_test_eval(a7, 35, 39, 7);

// T37_prefer_str (len=37, expected=8)
fn run_T37_prefer_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 112) in
  let a2 = w8(a1, 1016, 114, 101, 102, 101, 114, 45, 115, 116) in
  let a3 = w8(a2, 1024, 97, 98, 108, 101, 34, 58, 34, 116) in
  let a4 = w4(a3, 1032, 114, 117, 101, 34) in
  let a5 = ints_set(a4, 1036, 125) in
  run_test_eval(a5, 36, 37, 8);

// T38_prefer_int (len=32, expected=8)
fn run_T38_prefer_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 112) in
  let a2 = w8(a1, 1016, 114, 101, 102, 101, 114, 45, 115, 116) in
  let a3 = w8(a2, 1024, 97, 98, 108, 101, 34, 58, 49, 125) in
  run_test_eval(a3, 37, 32, 8);

// T39_req_array (len=27, expected=9)
fn run_T39_req_array(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 34, 58) in
  let a3 = ints_set(a2, 1024, 91) in
  let a4 = ints_set(a3, 1025, 93) in
  let a5 = ints_set(a4, 1026, 125) in
  run_test_eval(a5, 38, 27, 9);

// T40_req_int_val (len=34, expected=9)
fn run_T40_req_int_val(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 34, 58) in
  let a3 = w8(a2, 1024, 123, 34, 112, 104, 112, 34, 58, 56) in
  let a4 = ints_set(a3, 1032, 125) in
  let a5 = ints_set(a4, 1033, 125) in
  run_test_eval(a5, 39, 34, 9);

// T41_reqdev_empty (len=39, expected=9)
fn run_T41_reqdev_empty(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 45, 100) in
  let a3 = w8(a2, 1024, 101, 118, 34, 58, 123, 34, 112, 47) in
  let a4 = w4(a3, 1032, 117, 34, 58, 34) in
  let a5 = ints_set(a4, 1036, 34) in
  let a6 = ints_set(a5, 1037, 125) in
  let a7 = ints_set(a6, 1038, 125) in
  run_test_eval(a7, 40, 39, 9);

// T42_autoload_arr (len=28, expected=10)
fn run_T42_autoload_arr(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 97) in
  let a2 = w8(a1, 1016, 117, 116, 111, 108, 111, 97, 100, 34) in
  let a3 = w4(a2, 1024, 58, 91, 93, 125) in
  run_test_eval(a3, 41, 28, 10);

// T43_psr4_arr (len=38, expected=10)
fn run_T43_psr4_arr(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 97) in
  let a2 = w8(a1, 1016, 117, 116, 111, 108, 111, 97, 100, 34) in
  let a3 = w8(a2, 1024, 58, 123, 34, 112, 115, 114, 45, 52) in
  let a4 = w4(a3, 1032, 34, 58, 91, 93) in
  let a5 = ints_set(a4, 1036, 125) in
  let a6 = ints_set(a5, 1037, 125) in
  run_test_eval(a6, 42, 38, 10);

// T44_psr4_int (len=45, expected=10)
fn run_T44_psr4_int(s:ints) -> ints =
  let a0 = w8(s, 1000, 123, 34, 110, 97, 109, 101, 34, 58) in
  let a1 = w8(a0, 1008, 34, 97, 47, 98, 34, 44, 34, 97) in
  let a2 = w8(a1, 1016, 117, 116, 111, 108, 111, 97, 100, 34) in
  let a3 = w8(a2, 1024, 58, 123, 34, 112, 115, 114, 45, 52) in
  let a4 = w8(a3, 1032, 34, 58, 123, 34, 65, 92, 92, 34) in
  let a5 = w4(a4, 1040, 58, 49, 125, 125) in
  let a6 = ints_set(a5, 1044, 125) in
  run_test_eval(a6, 43, 45, 10);

fn count_pass_step(s:ints, i:int, d:int) -> ints =
  let cur = rd(s, 2) in
  let ok = rd(s, 16 + i) in
  wr(s, 2, cur + ok);

fn main(s:ints) -> ints =
  let t0 = run_T01_minimal(s) in
  let t1 = run_T02_full(t0) in
  let t2 = run_T03_type_project(t1) in
  let t3 = run_T04_type_meta(t2) in
  let t4 = run_T05_type_plugin(t3) in
  let t5 = run_T06_stab_rc(t4) in
  let t6 = run_T07_stab_dev(t5) in
  let t7 = run_T08_stab_alpha(t6) in
  let t8 = run_T09_prefer_false(t7) in
  let t9 = run_T10_name_seps(t8) in
  let t10 = run_T11_ws_crlf(t9) in
  let t11 = run_T12_empty_maps(t10) in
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
  let t23 = run_T24_dup_name(t22) in
  let t24 = run_T25_dup_type(t23) in
  let t25 = run_T26_dup_require(t24) in
  let t26 = run_T27_missing_name(t25) in
  let t27 = run_T28_name_int(t26) in
  let t28 = run_T29_name_noslash(t27) in
  let t29 = run_T30_name_upper(t28) in
  let t30 = run_T31_name_two_slash(t29) in
  let t31 = run_T32_name_dbl_sep(t30) in
  let t32 = run_T33_name_lead_sep(t31) in
  let t33 = run_T34_name_trail_sep(t32) in
  let t34 = run_T35_bad_type(t33) in
  let t35 = run_T36_bad_stab_lc(t34) in
  let t36 = run_T37_prefer_str(t35) in
  let t37 = run_T38_prefer_int(t36) in
  let t38 = run_T39_req_array(t37) in
  let t39 = run_T40_req_int_val(t38) in
  let t40 = run_T41_reqdev_empty(t39) in
  let t41 = run_T42_autoload_arr(t40) in
  let t42 = run_T43_psr4_arr(t41) in
  let t43 = run_T44_psr4_int(t42) in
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
  wr(r5, 7, 1129136210);
