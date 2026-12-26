// .npmrc npm registry & config INI validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x4E504D52 "NPMR")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active .npmrc test document bytes
//   4000..4063 : Validator FSM state & seen-key/scope registers

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_low_alnum(c:int) -> int = (is_lower(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_scope_rest(c:int) -> int = (is_low_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn eq_k_registry(s:ints, pos:int, slen:int) -> int =
  ((slen == 8) && (ints_get(s, pos + 0, 0) == 114) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 103) && (ints_get(s, pos + 3, 0) == 105) && (ints_get(s, pos + 4, 0) == 115) && (ints_get(s, pos + 5, 0) == 116) && (ints_get(s, pos + 6, 0) == 114) && (ints_get(s, pos + 7, 0) == 121)) ? 1 : 0;
fn eq_k_eng(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) && (ints_get(s, pos + 0, 0) == 101) && (ints_get(s, pos + 1, 0) == 110) && (ints_get(s, pos + 2, 0) == 103) && (ints_get(s, pos + 3, 0) == 105) && (ints_get(s, pos + 4, 0) == 110) && (ints_get(s, pos + 5, 0) == 101) && (ints_get(s, pos + 6, 0) == 45) && (ints_get(s, pos + 7, 0) == 115) && (ints_get(s, pos + 8, 0) == 116) && (ints_get(s, pos + 9, 0) == 114) && (ints_get(s, pos + 10, 0) == 105) && (ints_get(s, pos + 11, 0) == 99) && (ints_get(s, pos + 12, 0) == 116)) ? 1 : 0;
fn eq_k_save(s:ints, pos:int, slen:int) -> int =
  ((slen == 10) && (ints_get(s, pos + 0, 0) == 115) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 118) && (ints_get(s, pos + 3, 0) == 101) && (ints_get(s, pos + 4, 0) == 45) && (ints_get(s, pos + 5, 0) == 101) && (ints_get(s, pos + 6, 0) == 120) && (ints_get(s, pos + 7, 0) == 97) && (ints_get(s, pos + 8, 0) == 99) && (ints_get(s, pos + 9, 0) == 116)) ? 1 : 0;
fn eq_k_audit(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 97) && (ints_get(s, pos + 1, 0) == 117) && (ints_get(s, pos + 2, 0) == 100) && (ints_get(s, pos + 3, 0) == 105) && (ints_get(s, pos + 4, 0) == 116)) ? 1 : 0;
fn eq_k_fund(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 102) && (ints_get(s, pos + 1, 0) == 117) && (ints_get(s, pos + 2, 0) == 110) && (ints_get(s, pos + 3, 0) == 100)) ? 1 : 0;
fn eq_k_legacy(s:ints, pos:int, slen:int) -> int =
  ((slen == 16) && (ints_get(s, pos + 0, 0) == 108) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 103) && (ints_get(s, pos + 3, 0) == 97) && (ints_get(s, pos + 4, 0) == 99) && (ints_get(s, pos + 5, 0) == 121) && (ints_get(s, pos + 6, 0) == 45) && (ints_get(s, pos + 7, 0) == 112) && (ints_get(s, pos + 8, 0) == 101) && (ints_get(s, pos + 9, 0) == 101) && (ints_get(s, pos + 10, 0) == 114) && (ints_get(s, pos + 11, 0) == 45) && (ints_get(s, pos + 12, 0) == 100) && (ints_get(s, pos + 13, 0) == 101) && (ints_get(s, pos + 14, 0) == 112) && (ints_get(s, pos + 15, 0) == 115)) ? 1 : 0;
fn eq_k_ssl(s:ints, pos:int, slen:int) -> int =
  ((slen == 10) && (ints_get(s, pos + 0, 0) == 115) && (ints_get(s, pos + 1, 0) == 116) && (ints_get(s, pos + 2, 0) == 114) && (ints_get(s, pos + 3, 0) == 105) && (ints_get(s, pos + 4, 0) == 99) && (ints_get(s, pos + 5, 0) == 116) && (ints_get(s, pos + 6, 0) == 45) && (ints_get(s, pos + 7, 0) == 115) && (ints_get(s, pos + 8, 0) == 115) && (ints_get(s, pos + 9, 0) == 108)) ? 1 : 0;
fn eq_k_retries(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) && (ints_get(s, pos + 0, 0) == 102) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 99) && (ints_get(s, pos + 4, 0) == 104) && (ints_get(s, pos + 5, 0) == 45) && (ints_get(s, pos + 6, 0) == 114) && (ints_get(s, pos + 7, 0) == 101) && (ints_get(s, pos + 8, 0) == 116) && (ints_get(s, pos + 9, 0) == 114) && (ints_get(s, pos + 10, 0) == 105) && (ints_get(s, pos + 11, 0) == 101) && (ints_get(s, pos + 12, 0) == 115)) ? 1 : 0;
fn eq_k_timeout(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) && (ints_get(s, pos + 0, 0) == 102) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 99) && (ints_get(s, pos + 4, 0) == 104) && (ints_get(s, pos + 5, 0) == 45) && (ints_get(s, pos + 6, 0) == 116) && (ints_get(s, pos + 7, 0) == 105) && (ints_get(s, pos + 8, 0) == 109) && (ints_get(s, pos + 9, 0) == 101) && (ints_get(s, pos + 10, 0) == 111) && (ints_get(s, pos + 11, 0) == 117) && (ints_get(s, pos + 12, 0) == 116)) ? 1 : 0;
fn eq_k_cache(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 99) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 99) && (ints_get(s, pos + 3, 0) == 104) && (ints_get(s, pos + 4, 0) == 101)) ? 1 : 0;
fn eq_true(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 116) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 117) && (ints_get(s, pos + 3, 0) == 101)) ? 1 : 0;
fn eq_false(s:ints, pos:int, slen:int) -> int =
  ((slen == 5) && (ints_get(s, pos + 0, 0) == 102) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 108) && (ints_get(s, pos + 3, 0) == 115) && (ints_get(s, pos + 4, 0) == 101)) ? 1 : 0;
fn pfx_https(s:ints, pos:int, slen:int) -> int =
  ((slen >= 8) && (ints_get(s, pos + 0, 0) == 104) && (ints_get(s, pos + 1, 0) == 116) && (ints_get(s, pos + 2, 0) == 116) && (ints_get(s, pos + 3, 0) == 112) && (ints_get(s, pos + 4, 0) == 115) && (ints_get(s, pos + 5, 0) == 58) && (ints_get(s, pos + 6, 0) == 47) && (ints_get(s, pos + 7, 0) == 47)) ? 1 : 0;


// Check ":registry" suffix at end of key [pos .. pos+klen-1]
fn has_scope_suffix(s:ints, pos:int, klen:int) -> int =
  let off = pos + klen - 9 in
  let m0 = (rd(s, off + 0) == 58) ? 1 : 0 in
  let m1 = (rd(s, off + 1) == 114) ? 1 : 0 in
  let m2 = (rd(s, off + 2) == 101) ? 1 : 0 in
  let m3 = (rd(s, off + 3) == 103) ? 1 : 0 in
  let m4 = (rd(s, off + 4) == 105) ? 1 : 0 in
  let m5 = (rd(s, off + 5) == 115) ? 1 : 0 in
  let m6 = (rd(s, off + 6) == 116) ? 1 : 0 in
  let m7 = (rd(s, off + 7) == 114) ? 1 : 0 in
  let m8 = (rd(s, off + 8) == 121) ? 1 : 0 in
  ((m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m8) == 9) ? 1 : 0;

// State slots:
//   4000: err
//   4001: pos
//   4002: doc_len
//   4003: mode (0=sol, 1=comment, 2=key, 3=val_start, 4=ws_eq, 5=val)
//   4004: key_start
//   4005: key_len
//   4006: key_id (1=registry, 2=@scope:registry, 3..8=bools, 9=retries, 10=timeout, 11=cache)
//   4007: val_start
//   4008: val_len
//   4009: val_last_nw
//   4010: entry_count
//   4011: val_num (parsed int value)
//   4012: val_num_ok (1 if all digits and no overflow)
//   4013: val_has_ws (1 if internal whitespace inside value)
//   4014: scope_ok (1 if current key is valid @scope:registry)
//   4015: scope_h1 (hash1 of scope)
//   4016: scope_h2 (hash2 of scope)
//   4017: scope_cnt (number of seen scopes, max 8)
//   4018: scope_stage (0=none, 1=in_scope, 2=past_colon)
//   4019: val_ws_pending (1 if ws seen after last non-ws in current value)
//   4020..4031: seen_key flags (indexed by key_id)
//   4040..4055: seen scope hashes (h1, h2) pairs for 8 scopes

fn clr_state_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_state_step, 64, s, 0) in
  wr(s1, 4002, doc_len);

fn classify_fixed_key(s:ints, pos:int, klen:int) -> int =
  (eq_k_registry(s, pos, klen) == 1) ? 1 :
  (eq_k_eng(s, pos, klen) == 1) ? 3 :
  (eq_k_save(s, pos, klen) == 1) ? 4 :
  (eq_k_audit(s, pos, klen) == 1) ? 5 :
  (eq_k_fund(s, pos, klen) == 1) ? 6 :
  (eq_k_legacy(s, pos, klen) == 1) ? 7 :
  (eq_k_ssl(s, pos, klen) == 1) ? 8 :
  (eq_k_retries(s, pos, klen) == 1) ? 9 :
  (eq_k_timeout(s, pos, klen) == 1) ? 10 :
  (eq_k_cache(s, pos, klen) == 1) ? 11 : 0;

fn scope_dup_match(s:ints, slot:int, h1:int, h2:int) -> int =
  let cnt = rd(s, 4017) in
  let sh1 = rd(s, 4040 + slot * 2) in
  let sh2 = rd(s, 4040 + slot * 2 + 1) in
  ((slot < cnt) && (sh1 == h1) && (sh2 == h2)) ? 1 : 0;

fn is_scope_dup(s:ints, h1:int, h2:int) -> int =
  (scope_dup_match(s, 0, h1, h2) == 1 ||
   scope_dup_match(s, 1, h1, h2) == 1 ||
   scope_dup_match(s, 2, h1, h2) == 1 ||
   scope_dup_match(s, 3, h1, h2) == 1 ||
   scope_dup_match(s, 4, h1, h2) == 1 ||
   scope_dup_match(s, 5, h1, h2) == 1 ||
   scope_dup_match(s, 6, h1, h2) == 1 ||
   scope_dup_match(s, 7, h1, h2) == 1) ? 1 : 0;

fn commit_scope_key(s:ints, kst:int, klen:int) -> ints =
  let suf = (klen > 10) ? has_scope_suffix(s, kst, klen) : 0 in
  let sok = rd(s, 4014) in
  let h1 = rd(s, 4015) in
  let h2 = rd(s, 4016) in
  let cnt = rd(s, 4017) in
  let stg = rd(s, 4018) in
  let dup = is_scope_dup(s, h1, h2) in
  let bad = (suf == 0) ? 1 : ((sok == 0) ? 1 : ((stg != 2) ? 1 : 0)) in
  let err_c = (bad == 1) ? 6 : ((dup == 1) ? 5 : 0) in
  let rec_ok = (err_c == 0 && cnt < 8) ? 1 : 0 in
  let ncnt = (rec_ok == 1) ? (cnt + 1) : cnt in
  let woff = 4040 + cnt * 2 in
  let old_h1 = rd(s, woff) in
  let old_h2 = rd(s, woff + 1) in
  let nh1 = (rec_ok == 1) ? h1 : old_h1 in
  let nh2 = (rec_ok == 1) ? h2 : old_h2 in
  let s1 = wr(s, 4000, err_c) in
  let s2 = wr(s1, 4006, 2) in
  let s3 = wr(s2, 4017, ncnt) in
  let s4 = wr(s3, woff, nh1) in
  let s5 = wr(s4, woff + 1, nh2) in
  wr(s5, 4003, 3);

fn commit_fixed_key(s:ints, kid:int) -> ints =
  let seen = rd(s, 4020 + kid) in
  let err_c = (kid == 0) ? 4 : ((seen == 1) ? 5 : 0) in
  let s1 = wr(s, 4000, err_c) in
  let s2 = wr(s1, 4006, kid) in
  let s3 = wr(s2, 4020 + kid, (kid > 0) ? 1 : 0) in
  wr(s3, 4003, 3);

fn finish_key(s:ints) -> ints =
  let kst = rd(s, 4004) in
  let klen = rd(s, 4005) in
  let first_b = rd(s, kst) in
  (first_b == 64) ? commit_scope_key(s, kst, klen) :
  commit_fixed_key(s, classify_fixed_key(s, kst, klen));

fn finalize_val(s:ints, vlen:int) -> ints =
  let kid = rd(s, 4006) in
  let vst = rd(s, 4007) in
  let num = rd(s, 4011) in
  let num_ok = rd(s, 4012) in
  let has_ws = rd(s, 4013) in
  let url_ok = (vlen > 8 && pfx_https(s, vst, vlen) == 1 && has_ws == 0) ? 1 : 0 in
  let bool_ok = (eq_true(s, vst, vlen) == 1 || eq_false(s, vst, vlen) == 1) ? 1 : 0 in
  let ret_ok = (vlen > 0 && num_ok == 1 && num >= 0 && num <= 10) ? 1 : 0 in
  let tmo_ok = (vlen > 0 && num_ok == 1 && num >= 1 && num <= 300000) ? 1 : 0 in
  let cache_ok = (vlen > 0) ? 1 : 0 in
  let err_c =
    (kid == 1 || kid == 2) ? ((url_ok == 1) ? 0 : 7) :
    (kid >= 3 && kid <= 8) ? ((bool_ok == 1) ? 0 : 8) :
    (kid == 9) ? ((ret_ok == 1) ? 0 : 9) :
    (kid == 10) ? ((tmo_ok == 1) ? 0 : 9) :
    (kid == 11) ? ((cache_ok == 1) ? 0 : 10) : 4 in
  let ec = rd(s, 4010) in
  let nec = (err_c == 0) ? (ec + 1) : ec in
  let s1 = wr(s, 4000, err_c) in
  let s2 = wr(s1, 4010, nec) in
  wr(s2, 4003, 0);

fn step_sol(s:ints, c:int, ap:int) -> ints =
  let skip = (is_ws(c) == 1 || c == 13 || c == 10) ? 1 : 0 in
  (skip == 1) ? s :
  (c == 35 || c == 59) ? wr(s, 4003, 1) :
  let s1 = wr(s, 4004, ap) in
  let s2 = wr(s1, 4005, 1) in
  let s3 = wr(s2, 4014, 1) in
  let s4 = wr(s3, 4015, 0) in
  let s5 = wr(s4, 4016, 0) in
  let s6 = wr(s5, 4018, (c == 64) ? 1 : 0) in
  wr(s6, 4003, 2);

fn step_key_scope_char(s:ints, c:int, klen:int) -> ints =
  let stg = rd(s, 4018) in
  let sok = rd(s, 4014) in
  let h1 = rd(s, 4015) in
  let h2 = rd(s, 4016) in
  let is_colon = (c == 58) ? 1 : 0 in
  let nstg = (stg == 1 && is_colon == 1) ? 2 : stg in
  let char_ok = (klen == 1) ? is_low_alnum(c) : is_scope_rest(c) in
  let nsok = (stg == 1 && is_colon == 0) ? ((sok == 1 && char_ok == 1) ? 1 : 0) :
             (stg == 1 && is_colon == 1) ? ((klen > 1 && sok == 1) ? 1 : 0) : sok in
  let nh1 = (stg == 1 && is_colon == 0) ? ((h1 * 31 + c) % 65521) : h1 in
  let nh2 = (stg == 1 && is_colon == 0) ? ((h2 * 131 + c) % 65519) : h2 in
  let s1 = wr(s, 4018, nstg) in
  let s2 = wr(s1, 4014, nsok) in
  let s3 = wr(s2, 4015, nh1) in
  wr(s3, 4016, nh2);

fn step_key(s:ints, c:int) -> ints =
  let klen = rd(s, 4005) in
  let stg = rd(s, 4018) in
  (c == 61) ? finish_key(s) :
  (is_ws(c) == 1) ? wr(s, 4003, 4) :
  (c == 10 || c == 13) ? wr(s, 4000, 3) :
  let s1 = (stg >= 1) ? step_key_scope_char(s, c, klen) : s in
  wr(s1, 4005, klen + 1);

fn step_ws_eq(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 61) ? finish_key(s) :
  wr(s, 4000, 3);

fn step_val_start(s:ints, c:int, ap:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 10 || c == 13) ? finalize_val(s, 0) :
  let dig = is_digit(c) in
  let num = (dig == 1) ? (c - 48) : 0 in
  let s1 = wr(s, 4007, ap) in
  let s2 = wr(s1, 4008, 1) in
  let s3 = wr(s2, 4009, ap) in
  let s4 = wr(s3, 4011, num) in
  let s5 = wr(s4, 4012, dig) in
  let s6 = wr(s5, 4013, 0) in
  let s7 = wr(s6, 4019, 0) in
  wr(s7, 4003, 5);

fn step_val(s:ints, c:int, ap:int) -> ints =
  let vst = rd(s, 4007) in
  let vlen = rd(s, 4008) in
  let vlnw = rd(s, 4009) in
  let num = rd(s, 4011) in
  let num_ok = rd(s, 4012) in
  let has_ws = rd(s, 4013) in
  let wsp = rd(s, 4019) in
  (c == 10 || c == 13) ? finalize_val(s, vlnw - vst + 1) :
  let ws = is_ws(c) in
  let dig = is_digit(c) in
  let nvlnw = (ws == 1) ? vlnw : ap in
  let nwsp = (ws == 1) ? 1 : 0 in
  let nhws = (has_ws == 1 || (ws == 0 && wsp == 1)) ? 1 : 0 in
  let nnum_ok = (num_ok == 1 && dig == 1 && ws == 0 && wsp == 0 && num <= 10000000) ? 1 : 0 in
  let nnum = (nnum_ok == 1) ? (num * 10 + (c - 48)) : num in
  let s1 = wr(s, 4008, vlen + 1) in
  let s2 = wr(s1, 4009, nvlnw) in
  let s3 = wr(s2, 4011, nnum) in
  let s4 = wr(s3, 4012, nnum_ok) in
  let s5 = wr(s4, 4013, nhws) in
  wr(s5, 4019, nwsp);

fn dispatch_mode(s:ints, mode:int, c:int, ap:int) -> ints =
  (mode == 0) ? step_sol(s, c, ap) :
  (mode == 1) ? ((c == 10) ? wr(s, 4003, 0) : s) :
  (mode == 2) ? step_key(s, c) :
  (mode == 3) ? step_val_start(s, c, ap) :
  (mode == 4) ? step_ws_eq(s, c) :
  (mode == 5) ? step_val(s, c, ap) :
  wr(s, 4000, 3);

fn step_byte(s:ints, i:int, d:int) -> ints =
  let err = rd(s, 4000) in
  let pos = rd(s, 4001) in
  let n = rd(s, 4002) in
  let done = (err != 0 || pos >= n) ? 1 : 0 in
  let ap = 1000 + pos in
  let c = rd(s, ap) in
  let mode = rd(s, 4003) in
  (done == 1) ? s :
  let s1 = wr(s, 4001, pos + 1) in
  (is_ctrl_bad(c) == 1) ? wr(s1, 4000, 1) :
  dispatch_mode(s1, mode, c, ap);

fn finalize_eof(s:ints) -> ints =
  let err = rd(s, 4000) in
  let mode = rd(s, 4003) in
  let vst = rd(s, 4007) in
  let vlnw = rd(s, 4009) in
  (err != 0) ? s :
  (mode == 2 || mode == 4) ? wr(s, 4000, 3) :
  (mode == 3) ? finalize_val(s, 0) :
  (mode == 5) ? finalize_val(s, vlnw - vst + 1) :
  s;

fn run_test_eval(s:ints, tidx:int, doc_len:int, expected:int) -> ints =
  let s1 = reset_state(s, doc_len) in
  let s2 = iterate(step_byte, doc_len, s1, 0) in
  let s3 = finalize_eof(s2) in
  let err = rd(s3, 4000) in
  let ec = rd(s3, 4010) in
  let got = (err != 0) ? err : ((ec == 0) ? 2 : 0) in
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

// T01_basic_registry (len=37, expected=0)
fn run_T01_basic_registry(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = w8(a0, 1008, 61, 104, 116, 116, 112, 115, 58, 47) in
  let a2 = w8(a1, 1016, 47, 114, 101, 103, 105, 115, 116, 114) in
  let a3 = w8(a2, 1024, 121, 46, 110, 112, 109, 106, 115, 46) in
  let a4 = w4(a3, 1032, 111, 114, 103, 47) in
  let a5 = ints_set(a4, 1036, 10) in
  run_test_eval(a5, 0, 37, 0);

// T02_scoped_registry (len=44, expected=0)
fn run_T02_scoped_registry(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 109, 121, 111, 114, 103, 58, 114) in
  let a1 = w8(a0, 1008, 101, 103, 105, 115, 116, 114, 121, 61) in
  let a2 = w8(a1, 1016, 104, 116, 116, 112, 115, 58, 47, 47) in
  let a3 = w8(a2, 1024, 110, 112, 109, 46, 112, 107, 103, 46) in
  let a4 = w8(a3, 1032, 103, 105, 116, 104, 117, 98, 46, 99) in
  let a5 = w4(a4, 1040, 111, 109, 47, 10) in
  run_test_eval(a5, 1, 44, 0);

// T03_full_valid (len=227, expected=0)
fn run_T03_full_valid(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = w8(a0, 1008, 61, 104, 116, 116, 112, 115, 58, 47) in
  let a2 = w8(a1, 1016, 47, 114, 101, 103, 105, 115, 116, 114) in
  let a3 = w8(a2, 1024, 121, 46, 110, 112, 109, 106, 115, 46) in
  let a4 = w8(a3, 1032, 111, 114, 103, 47, 10, 64, 97, 99) in
  let a5 = w8(a4, 1040, 109, 101, 58, 114, 101, 103, 105, 115) in
  let a6 = w8(a5, 1048, 116, 114, 121, 61, 104, 116, 116, 112) in
  let a7 = w8(a6, 1056, 115, 58, 47, 47, 110, 112, 109, 46) in
  let a8 = w8(a7, 1064, 97, 99, 109, 101, 46, 100, 101, 118) in
  let a9 = w8(a8, 1072, 47, 10, 101, 110, 103, 105, 110, 101) in
  let a10 = w8(a9, 1080, 45, 115, 116, 114, 105, 99, 116, 61) in
  let a11 = w8(a10, 1088, 116, 114, 117, 101, 10, 115, 97, 118) in
  let a12 = w8(a11, 1096, 101, 45, 101, 120, 97, 99, 116, 61) in
  let a13 = w8(a12, 1104, 116, 114, 117, 101, 10, 97, 117, 100) in
  let a14 = w8(a13, 1112, 105, 116, 61, 116, 114, 117, 101, 10) in
  let a15 = w8(a14, 1120, 102, 117, 110, 100, 61, 102, 97, 108) in
  let a16 = w8(a15, 1128, 115, 101, 10, 108, 101, 103, 97, 99) in
  let a17 = w8(a16, 1136, 121, 45, 112, 101, 101, 114, 45, 100) in
  let a18 = w8(a17, 1144, 101, 112, 115, 61, 102, 97, 108, 115) in
  let a19 = w8(a18, 1152, 101, 10, 115, 116, 114, 105, 99, 116) in
  let a20 = w8(a19, 1160, 45, 115, 115, 108, 61, 116, 114, 117) in
  let a21 = w8(a20, 1168, 101, 10, 102, 101, 116, 99, 104, 45) in
  let a22 = w8(a21, 1176, 114, 101, 116, 114, 105, 101, 115, 61) in
  let a23 = w8(a22, 1184, 51, 10, 102, 101, 116, 99, 104, 45) in
  let a24 = w8(a23, 1192, 116, 105, 109, 101, 111, 117, 116, 61) in
  let a25 = w8(a24, 1200, 54, 48, 48, 48, 48, 10, 99, 97) in
  let a26 = w8(a25, 1208, 99, 104, 101, 61, 47, 116, 109, 112) in
  let a27 = w8(a26, 1216, 47, 110, 112, 109, 45, 99, 97, 99) in
  let a28 = ints_set(a27, 1224, 104) in
  let a29 = ints_set(a28, 1225, 101) in
  let a30 = ints_set(a29, 1226, 10) in
  run_test_eval(a30, 2, 227, 0);

// T04_crlf (len=50, expected=0)
fn run_T04_crlf(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = w8(a0, 1008, 61, 104, 116, 116, 112, 115, 58, 47) in
  let a2 = w8(a1, 1016, 47, 114, 101, 103, 105, 115, 116, 114) in
  let a3 = w8(a2, 1024, 121, 46, 110, 112, 109, 106, 115, 46) in
  let a4 = w8(a3, 1032, 111, 114, 103, 47, 13, 10, 97, 117) in
  let a5 = w8(a4, 1040, 100, 105, 116, 61, 116, 114, 117, 101) in
  let a6 = ints_set(a5, 1048, 13) in
  let a7 = ints_set(a6, 1049, 10) in
  run_test_eval(a7, 3, 50, 0);

// T05_comments (len=68, expected=0)
fn run_T05_comments(s:ints) -> ints =
  let a0 = w8(s, 1000, 35, 32, 104, 97, 115, 104, 32, 99) in
  let a1 = w8(a0, 1008, 111, 109, 109, 101, 110, 116, 10, 59) in
  let a2 = w8(a1, 1016, 32, 115, 101, 109, 105, 32, 99, 111) in
  let a3 = w8(a2, 1024, 109, 109, 101, 110, 116, 10, 10, 114) in
  let a4 = w8(a3, 1032, 101, 103, 105, 115, 116, 114, 121, 61) in
  let a5 = w8(a4, 1040, 104, 116, 116, 112, 115, 58, 47, 47) in
  let a6 = w8(a5, 1048, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a7 = w8(a6, 1056, 46, 110, 112, 109, 106, 115, 46, 111) in
  let a8 = w4(a7, 1064, 114, 103, 47, 10) in
  run_test_eval(a8, 4, 68, 0);

// T06_whitespace (len=60, expected=0)
fn run_T06_whitespace(s:ints) -> ints =
  let a0 = w8(s, 1000, 32, 32, 114, 101, 103, 105, 115, 116) in
  let a1 = w8(a0, 1008, 114, 121, 32, 61, 32, 104, 116, 116) in
  let a2 = w8(a1, 1016, 112, 115, 58, 47, 47, 114, 101, 103) in
  let a3 = w8(a2, 1024, 105, 115, 116, 114, 121, 46, 110, 112) in
  let a4 = w8(a3, 1032, 109, 106, 115, 46, 111, 114, 103, 47) in
  let a5 = w8(a4, 1040, 32, 32, 10, 32, 32, 102, 117, 110) in
  let a6 = w8(a5, 1048, 100, 9, 61, 9, 102, 97, 108, 115) in
  let a7 = w4(a6, 1056, 101, 32, 32, 10) in
  run_test_eval(a7, 5, 60, 0);

// T07_two_scopes (len=74, expected=0)
fn run_T07_two_scopes(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 102, 111, 111, 58, 114, 101, 103) in
  let a1 = w8(a0, 1008, 105, 115, 116, 114, 121, 61, 104, 116) in
  let a2 = w8(a1, 1016, 116, 112, 115, 58, 47, 47, 97, 46) in
  let a3 = w8(a2, 1024, 101, 120, 97, 109, 112, 108, 101, 46) in
  let a4 = w8(a3, 1032, 99, 111, 109, 47, 10, 64, 98, 97) in
  let a5 = w8(a4, 1040, 114, 58, 114, 101, 103, 105, 115, 116) in
  let a6 = w8(a5, 1048, 114, 121, 61, 104, 116, 116, 112, 115) in
  let a7 = w8(a6, 1056, 58, 47, 47, 98, 46, 101, 120, 97) in
  let a8 = w8(a7, 1064, 109, 112, 108, 101, 46, 99, 111, 109) in
  let a9 = ints_set(a8, 1072, 47) in
  let a10 = ints_set(a9, 1073, 10) in
  run_test_eval(a10, 6, 74, 0);

// T08_retries_min (len=16, expected=0)
fn run_T08_retries_min(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a1 = w8(a0, 1008, 116, 114, 105, 101, 115, 61, 48, 10) in
  run_test_eval(a1, 7, 16, 0);

// T09_retries_max (len=17, expected=0)
fn run_T09_retries_max(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a1 = w8(a0, 1008, 116, 114, 105, 101, 115, 61, 49, 48) in
  let a2 = ints_set(a1, 1016, 10) in
  run_test_eval(a2, 8, 17, 0);

// T10_timeout_min (len=16, expected=0)
fn run_T10_timeout_min(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 116, 105) in
  let a1 = w8(a0, 1008, 109, 101, 111, 117, 116, 61, 49, 10) in
  run_test_eval(a1, 9, 16, 0);

// T11_timeout_max (len=21, expected=0)
fn run_T11_timeout_max(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 116, 105) in
  let a1 = w8(a0, 1008, 109, 101, 111, 117, 116, 61, 51, 48) in
  let a2 = w4(a1, 1016, 48, 48, 48, 48) in
  let a3 = ints_set(a2, 1020, 10) in
  run_test_eval(a3, 10, 21, 0);

// T12_all_false (len=100, expected=0)
fn run_T12_all_false(s:ints) -> ints =
  let a0 = w8(s, 1000, 101, 110, 103, 105, 110, 101, 45, 115) in
  let a1 = w8(a0, 1008, 116, 114, 105, 99, 116, 61, 102, 97) in
  let a2 = w8(a1, 1016, 108, 115, 101, 10, 115, 97, 118, 101) in
  let a3 = w8(a2, 1024, 45, 101, 120, 97, 99, 116, 61, 102) in
  let a4 = w8(a3, 1032, 97, 108, 115, 101, 10, 97, 117, 100) in
  let a5 = w8(a4, 1040, 105, 116, 61, 102, 97, 108, 115, 101) in
  let a6 = w8(a5, 1048, 10, 102, 117, 110, 100, 61, 102, 97) in
  let a7 = w8(a6, 1056, 108, 115, 101, 10, 108, 101, 103, 97) in
  let a8 = w8(a7, 1064, 99, 121, 45, 112, 101, 101, 114, 45) in
  let a9 = w8(a8, 1072, 100, 101, 112, 115, 61, 102, 97, 108) in
  let a10 = w8(a9, 1080, 115, 101, 10, 115, 116, 114, 105, 99) in
  let a11 = w8(a10, 1088, 116, 45, 115, 115, 108, 61, 102, 97) in
  let a12 = w4(a11, 1096, 108, 115, 101, 10) in
  run_test_eval(a12, 11, 100, 0);

// T13_scope_chars (len=46, expected=0)
fn run_T13_scope_chars(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 111, 114, 103, 95, 49, 46, 118) in
  let a1 = w8(a0, 1008, 50, 45, 98, 101, 116, 97, 58, 114) in
  let a2 = w8(a1, 1016, 101, 103, 105, 115, 116, 114, 121, 61) in
  let a3 = w8(a2, 1024, 104, 116, 116, 112, 115, 58, 47, 47) in
  let a4 = w8(a3, 1032, 112, 107, 103, 46, 105, 110, 116, 101) in
  let a5 = w4(a4, 1040, 114, 110, 97, 108) in
  let a6 = ints_set(a5, 1044, 47) in
  let a7 = ints_set(a6, 1045, 10) in
  run_test_eval(a7, 12, 46, 0);

// T14_no_trailing_nl (len=20, expected=0)
fn run_T14_no_trailing_nl(s:ints) -> ints =
  let a0 = w8(s, 1000, 99, 97, 99, 104, 101, 61, 47, 118) in
  let a1 = w8(a0, 1008, 97, 114, 47, 99, 97, 99, 104, 101) in
  let a2 = w4(a1, 1016, 47, 110, 112, 109) in
  run_test_eval(a2, 13, 20, 0);

// T15_empty (len=0, expected=2)
fn run_T15_empty(s:ints) -> ints =
  run_test_eval(s, 14, 0, 2);

// T16_comments_only (len=13, expected=2)
fn run_T16_comments_only(s:ints) -> ints =
  let a0 = w8(s, 1000, 35, 32, 111, 110, 101, 10, 59, 32) in
  let a1 = w4(a0, 1008, 116, 119, 111, 10) in
  let a2 = ints_set(a1, 1012, 10) in
  run_test_eval(a2, 15, 13, 2);

// T17_http_registry (len=36, expected=7)
fn run_T17_http_registry(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = w8(a0, 1008, 61, 104, 116, 116, 112, 58, 47, 47) in
  let a2 = w8(a1, 1016, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a3 = w8(a2, 1024, 46, 110, 112, 109, 106, 115, 46, 111) in
  let a4 = w4(a3, 1032, 114, 103, 47, 10) in
  run_test_eval(a4, 16, 36, 7);

// T18_empty_host (len=18, expected=7)
fn run_T18_empty_host(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = w8(a0, 1008, 61, 104, 116, 116, 112, 115, 58, 47) in
  let a2 = ints_set(a1, 1016, 47) in
  let a3 = ints_set(a2, 1017, 10) in
  run_test_eval(a3, 17, 18, 7);

// T19_empty_registry (len=10, expected=7)
fn run_T19_empty_registry(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = ints_set(a0, 1008, 61) in
  let a2 = ints_set(a1, 1009, 10) in
  run_test_eval(a2, 18, 10, 7);

// T20_http_scoped (len=36, expected=7)
fn run_T20_http_scoped(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 109, 121, 111, 114, 103, 58, 114) in
  let a1 = w8(a0, 1008, 101, 103, 105, 115, 116, 114, 121, 61) in
  let a2 = w8(a1, 1016, 104, 116, 116, 112, 58, 47, 47, 101) in
  let a3 = w8(a2, 1024, 120, 97, 109, 112, 108, 101, 46, 99) in
  let a4 = w4(a3, 1032, 111, 109, 47, 10) in
  run_test_eval(a4, 19, 36, 7);

// T21_upper_scope (len=37, expected=6)
fn run_T21_upper_scope(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 77, 121, 79, 114, 103, 58, 114) in
  let a1 = w8(a0, 1008, 101, 103, 105, 115, 116, 114, 121, 61) in
  let a2 = w8(a1, 1016, 104, 116, 116, 112, 115, 58, 47, 47) in
  let a3 = w8(a2, 1024, 101, 120, 97, 109, 112, 108, 101, 46) in
  let a4 = w4(a3, 1032, 99, 111, 109, 47) in
  let a5 = ints_set(a4, 1036, 10) in
  run_test_eval(a5, 20, 37, 6);

// T22_empty_scope (len=32, expected=6)
fn run_T22_empty_scope(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 58, 114, 101, 103, 105, 115, 116) in
  let a1 = w8(a0, 1008, 114, 121, 61, 104, 116, 116, 112, 115) in
  let a2 = w8(a1, 1016, 58, 47, 47, 101, 120, 97, 109, 112) in
  let a3 = w8(a2, 1024, 108, 101, 46, 99, 111, 109, 47, 10) in
  run_test_eval(a3, 21, 32, 6);

// T23_dash_scope (len=36, expected=6)
fn run_T23_dash_scope(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 45, 98, 97, 100, 58, 114, 101) in
  let a1 = w8(a0, 1008, 103, 105, 115, 116, 114, 121, 61, 104) in
  let a2 = w8(a1, 1016, 116, 116, 112, 115, 58, 47, 47, 101) in
  let a3 = w8(a2, 1024, 120, 97, 109, 112, 108, 101, 46, 99) in
  let a4 = w4(a3, 1032, 111, 109, 47, 10) in
  run_test_eval(a4, 22, 36, 6);

// T24_bad_scope_suffix (len=32, expected=6)
fn run_T24_bad_scope_suffix(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 102, 111, 111, 58, 111, 116, 104) in
  let a1 = w8(a0, 1008, 101, 114, 61, 104, 116, 116, 112, 115) in
  let a2 = w8(a1, 1016, 58, 47, 47, 101, 120, 97, 109, 112) in
  let a3 = w8(a2, 1024, 108, 101, 46, 99, 111, 109, 47, 10) in
  run_test_eval(a3, 23, 32, 6);

// T25_dup_registry (len=48, expected=5)
fn run_T25_dup_registry(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = w8(a0, 1008, 61, 104, 116, 116, 112, 115, 58, 47) in
  let a2 = w8(a1, 1016, 47, 97, 46, 99, 111, 109, 47, 10) in
  let a3 = w8(a2, 1024, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a4 = w8(a3, 1032, 61, 104, 116, 116, 112, 115, 58, 47) in
  let a5 = w8(a4, 1040, 47, 98, 46, 99, 111, 109, 47, 10) in
  run_test_eval(a5, 24, 48, 5);

// T26_dup_scope (len=58, expected=5)
fn run_T26_dup_scope(s:ints) -> ints =
  let a0 = w8(s, 1000, 64, 102, 111, 111, 58, 114, 101, 103) in
  let a1 = w8(a0, 1008, 105, 115, 116, 114, 121, 61, 104, 116) in
  let a2 = w8(a1, 1016, 116, 112, 115, 58, 47, 47, 97, 46) in
  let a3 = w8(a2, 1024, 99, 111, 109, 47, 10, 64, 102, 111) in
  let a4 = w8(a3, 1032, 111, 58, 114, 101, 103, 105, 115, 116) in
  let a5 = w8(a4, 1040, 114, 121, 61, 104, 116, 116, 112, 115) in
  let a6 = w8(a5, 1048, 58, 47, 47, 98, 46, 99, 111, 109) in
  let a7 = ints_set(a6, 1056, 47) in
  let a8 = ints_set(a7, 1057, 10) in
  run_test_eval(a8, 25, 58, 5);

// T27_dup_audit (len=23, expected=5)
fn run_T27_dup_audit(s:ints) -> ints =
  let a0 = w8(s, 1000, 97, 117, 100, 105, 116, 61, 116, 114) in
  let a1 = w8(a0, 1008, 117, 101, 10, 97, 117, 100, 105, 116) in
  let a2 = w4(a1, 1016, 61, 102, 97, 108) in
  let a3 = ints_set(a2, 1020, 115) in
  let a4 = ints_set(a3, 1021, 101) in
  let a5 = ints_set(a4, 1022, 10) in
  run_test_eval(a5, 26, 23, 5);

// T28_dup_retries (len=32, expected=5)
fn run_T28_dup_retries(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a1 = w8(a0, 1008, 116, 114, 105, 101, 115, 61, 49, 10) in
  let a2 = w8(a1, 1016, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a3 = w8(a2, 1024, 116, 114, 105, 101, 115, 61, 50, 10) in
  run_test_eval(a3, 27, 32, 5);

// T29_dup_cache (len=18, expected=5)
fn run_T29_dup_cache(s:ints) -> ints =
  let a0 = w8(s, 1000, 99, 97, 99, 104, 101, 61, 47, 97) in
  let a1 = w8(a0, 1008, 10, 99, 97, 99, 104, 101, 61, 47) in
  let a2 = ints_set(a1, 1016, 98) in
  let a3 = ints_set(a2, 1017, 10) in
  run_test_eval(a3, 28, 18, 5);

// T30_unknown_always_auth (len=17, expected=4)
fn run_T30_unknown_always_auth(s:ints) -> ints =
  let a0 = w8(s, 1000, 97, 108, 119, 97, 121, 115, 45, 97) in
  let a1 = w8(a0, 1008, 117, 116, 104, 61, 116, 114, 117, 101) in
  let a2 = ints_set(a1, 1016, 10) in
  run_test_eval(a2, 29, 17, 4);

// T31_unknown_foo (len=8, expected=4)
fn run_T31_unknown_foo(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 111, 111, 61, 98, 97, 114, 10) in
  run_test_eval(a0, 30, 8, 4);

// T32_missing_eq (len=9, expected=3)
fn run_T32_missing_eq(s:ints) -> ints =
  let a0 = w8(s, 1000, 114, 101, 103, 105, 115, 116, 114, 121) in
  let a1 = ints_set(a0, 1008, 10) in
  run_test_eval(a1, 31, 9, 3);

// T33_missing_eq_ws (len=11, expected=3)
fn run_T33_missing_eq_ws(s:ints) -> ints =
  let a0 = w8(s, 1000, 97, 117, 100, 105, 116, 32, 116, 114) in
  let a1 = ints_set(a0, 1008, 117) in
  let a2 = ints_set(a1, 1009, 101) in
  let a3 = ints_set(a2, 1010, 10) in
  run_test_eval(a3, 32, 11, 3);

// T34_bool_yes (len=10, expected=8)
fn run_T34_bool_yes(s:ints) -> ints =
  let a0 = w8(s, 1000, 97, 117, 100, 105, 116, 61, 121, 101) in
  let a1 = ints_set(a0, 1008, 115) in
  let a2 = ints_set(a1, 1009, 10) in
  run_test_eval(a2, 33, 10, 8);

// T35_bool_one (len=13, expected=8)
fn run_T35_bool_one(s:ints) -> ints =
  let a0 = w8(s, 1000, 115, 116, 114, 105, 99, 116, 45, 115) in
  let a1 = w4(a0, 1008, 115, 108, 61, 49) in
  let a2 = ints_set(a1, 1012, 10) in
  run_test_eval(a2, 34, 13, 8);

// T36_bool_upper (len=10, expected=8)
fn run_T36_bool_upper(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 117, 110, 100, 61, 84, 82, 85) in
  let a1 = ints_set(a0, 1008, 69) in
  let a2 = ints_set(a1, 1009, 10) in
  run_test_eval(a2, 35, 10, 8);

// T37_bool_empty (len=12, expected=8)
fn run_T37_bool_empty(s:ints) -> ints =
  let a0 = w8(s, 1000, 115, 97, 118, 101, 45, 101, 120, 97) in
  let a1 = w4(a0, 1008, 99, 116, 61, 10) in
  run_test_eval(a1, 36, 12, 8);

// T38_retries_11 (len=17, expected=9)
fn run_T38_retries_11(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a1 = w8(a0, 1008, 116, 114, 105, 101, 115, 61, 49, 49) in
  let a2 = ints_set(a1, 1016, 10) in
  run_test_eval(a2, 37, 17, 9);

// T39_retries_neg (len=17, expected=9)
fn run_T39_retries_neg(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a1 = w8(a0, 1008, 116, 114, 105, 101, 115, 61, 45, 49) in
  let a2 = ints_set(a1, 1016, 10) in
  run_test_eval(a2, 38, 17, 9);

// T40_retries_alpha (len=18, expected=9)
fn run_T40_retries_alpha(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 114, 101) in
  let a1 = w8(a0, 1008, 116, 114, 105, 101, 115, 61, 97, 98) in
  let a2 = ints_set(a1, 1016, 99) in
  let a3 = ints_set(a2, 1017, 10) in
  run_test_eval(a3, 39, 18, 9);

// T41_timeout_0 (len=16, expected=9)
fn run_T41_timeout_0(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 116, 105) in
  let a1 = w8(a0, 1008, 109, 101, 111, 117, 116, 61, 48, 10) in
  run_test_eval(a1, 40, 16, 9);

// T42_timeout_over (len=21, expected=9)
fn run_T42_timeout_over(s:ints) -> ints =
  let a0 = w8(s, 1000, 102, 101, 116, 99, 104, 45, 116, 105) in
  let a1 = w8(a0, 1008, 109, 101, 111, 117, 116, 61, 51, 48) in
  let a2 = w4(a1, 1016, 48, 48, 48, 49) in
  let a3 = ints_set(a2, 1020, 10) in
  run_test_eval(a3, 41, 21, 9);

// T43_cache_ws (len=10, expected=10)
fn run_T43_cache_ws(s:ints) -> ints =
  let a0 = w8(s, 1000, 99, 97, 99, 104, 101, 61, 32, 32) in
  let a1 = ints_set(a0, 1008, 32) in
  let a2 = ints_set(a1, 1009, 10) in
  run_test_eval(a2, 42, 10, 10);

// T44_ctrl_byte (len=12, expected=1)
fn run_T44_ctrl_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 97, 117, 100, 105, 116, 61, 116, 114) in
  let a1 = w4(a0, 1008, 117, 101, 1, 10) in
  run_test_eval(a1, 43, 12, 1);

fn count_pass_step(s:ints, i:int, d:int) -> ints =
  let cur = rd(s, 2) in
  let ok = rd(s, 16 + i) in
  wr(s, 2, cur + ok);

fn main(s:ints) -> ints =
  let t0 = run_T01_basic_registry(s) in
  let t1 = run_T02_scoped_registry(t0) in
  let t2 = run_T03_full_valid(t1) in
  let t3 = run_T04_crlf(t2) in
  let t4 = run_T05_comments(t3) in
  let t5 = run_T06_whitespace(t4) in
  let t6 = run_T07_two_scopes(t5) in
  let t7 = run_T08_retries_min(t6) in
  let t8 = run_T09_retries_max(t7) in
  let t9 = run_T10_timeout_min(t8) in
  let t10 = run_T11_timeout_max(t9) in
  let t11 = run_T12_all_false(t10) in
  let t12 = run_T13_scope_chars(t11) in
  let t13 = run_T14_no_trailing_nl(t12) in
  let t14 = run_T15_empty(t13) in
  let t15 = run_T16_comments_only(t14) in
  let t16 = run_T17_http_registry(t15) in
  let t17 = run_T18_empty_host(t16) in
  let t18 = run_T19_empty_registry(t17) in
  let t19 = run_T20_http_scoped(t18) in
  let t20 = run_T21_upper_scope(t19) in
  let t21 = run_T22_empty_scope(t20) in
  let t22 = run_T23_dash_scope(t21) in
  let t23 = run_T24_bad_scope_suffix(t22) in
  let t24 = run_T25_dup_registry(t23) in
  let t25 = run_T26_dup_scope(t24) in
  let t26 = run_T27_dup_audit(t25) in
  let t27 = run_T28_dup_retries(t26) in
  let t28 = run_T29_dup_cache(t27) in
  let t29 = run_T30_unknown_always_auth(t28) in
  let t30 = run_T31_unknown_foo(t29) in
  let t31 = run_T32_missing_eq(t30) in
  let t32 = run_T33_missing_eq_ws(t31) in
  let t33 = run_T34_bool_yes(t32) in
  let t34 = run_T35_bool_one(t33) in
  let t35 = run_T36_bool_upper(t34) in
  let t36 = run_T37_bool_empty(t35) in
  let t37 = run_T38_retries_11(t36) in
  let t38 = run_T39_retries_neg(t37) in
  let t39 = run_T40_retries_alpha(t38) in
  let t40 = run_T41_timeout_0(t39) in
  let t41 = run_T42_timeout_over(t40) in
  let t42 = run_T43_cache_ws(t41) in
  let t43 = run_T44_ctrl_byte(t42) in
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
  wr(r5, 7, 1313885522);
