// Standalone Pure-GS Zero-Libc HTTP Security Header Guard:
//   - Content-Security-Policy (CSP3) parser & security evaluator
//   - Cache-Control (RFC 9111) freshness & conflict validator
//   - ETag / If-None-Match (RFC 9110) strong & weak comparison
//   - Range (RFC 9110) parser & anti-range-bomb overlap guard
// Subsystem: selfhost-pure-gs/integrations/http-csp-cache-pure-gs/http_csp_cache_pure_gs_gate.{gs,elf}
// Compiler: ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile <src> <out> \
//           --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, zero imports, deterministic, fail-closed.
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion,
// zero nested iterate) per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// All scalar values read before ints_set are passed as call-by-value int parameters.
//
// Error codes:
//   0  = OK
//   1  = ERR_CSP_CTRL
//   2  = ERR_CSP_DUP_DIR
//   3  = ERR_CSP_UNSAFE_INLINE
//   4  = ERR_CSP_UNSAFE_EVAL
//   5  = ERR_CSP_WILDCARD
//   6  = ERR_CSP_BAD_SCHEME
//   7  = ERR_CSP_EMPTY
//   10 = ERR_CC_CTRL
//   11 = ERR_CC_BAD_NUM
//   12 = ERR_CC_CONFLICT
//   13 = ERR_CC_EMPTY
//   14 = ERR_ETAG_BAD
//   15 = ERR_RANGE_BAD
//   16 = ERR_RANGE_UNSAT
//   17 = ERR_RANGE_OVERLAP
//   18 = ERR_RANGE_TOO_MANY

// ---------------------------------------------------------------------------
// Linear ints primitives
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Result slots: s[1120]=ok, s[1121]=err, s[1122]=aux1, s[1123]=aux2
fn set_res(s:ints, ok:int, err:int, aux1:int, aux2:int) -> ints =
  w(w(w(w(s, 1120, ok), 1121, err), 1122, aux1), 1123, aux2);

// Per-check flags s[7944..7983] (40 checks)
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn rec_ok(s:ints, idx:int) -> ints = rec(s, idx, r(s, 1120) == 1 ? 1 : 0);
fn rec_err(s:ints, idx:int, err:int) -> ints = rec(s, idx, (r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);
fn rec_ok_acc(s:ints, acc:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, 1120) == 1) ? 1 : 0);
fn rec_eq(s:ints, idx:int, off:int, want:int) -> ints = rec(s, idx, r(s, off) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Character & byte-slice helpers
// ---------------------------------------------------------------------------
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? c + 32 : c;

// Case-insensitive match helper for short ASCII literals (flat checks, no nested iterate)
fn ci_eq(s:ints, off:int, i:int, want:int) -> int = to_lower(r(s, off + i)) == want ? 1 : 0;

fn match_default_src(s:ints, off:int, len:int) -> int =
  len == 11 && ci_eq(s, off, 0, 100) == 1 && ci_eq(s, off, 1, 101) == 1 &&
  ci_eq(s, off, 2, 102) == 1 && ci_eq(s, off, 3, 97) == 1 && ci_eq(s, off, 4, 117) == 1 &&
  ci_eq(s, off, 5, 108) == 1 && ci_eq(s, off, 6, 116) == 1 && ci_eq(s, off, 7, 45) == 1 &&
  ci_eq(s, off, 8, 115) == 1 && ci_eq(s, off, 9, 114) == 1 && ci_eq(s, off, 10, 99) == 1 ? 1 : 0;

fn match_script_src(s:ints, off:int, len:int) -> int =
  len == 10 && ci_eq(s, off, 0, 115) == 1 && ci_eq(s, off, 1, 99) == 1 &&
  ci_eq(s, off, 2, 114) == 1 && ci_eq(s, off, 3, 105) == 1 && ci_eq(s, off, 4, 112) == 1 &&
  ci_eq(s, off, 5, 116) == 1 && ci_eq(s, off, 6, 45) == 1 && ci_eq(s, off, 7, 115) == 1 &&
  ci_eq(s, off, 8, 114) == 1 && ci_eq(s, off, 9, 99) == 1 ? 1 : 0;

fn match_object_src(s:ints, off:int, len:int) -> int =
  len == 10 && ci_eq(s, off, 0, 111) == 1 && ci_eq(s, off, 1, 98) == 1 &&
  ci_eq(s, off, 2, 106) == 1 && ci_eq(s, off, 3, 101) == 1 && ci_eq(s, off, 4, 99) == 1 &&
  ci_eq(s, off, 5, 116) == 1 && ci_eq(s, off, 6, 45) == 1 && ci_eq(s, off, 7, 115) == 1 &&
  ci_eq(s, off, 8, 114) == 1 && ci_eq(s, off, 9, 99) == 1 ? 1 : 0;

fn match_frame_anc(s:ints, off:int, len:int) -> int =
  len == 15 && ci_eq(s, off, 0, 102) == 1 && ci_eq(s, off, 1, 114) == 1 &&
  ci_eq(s, off, 2, 97) == 1 && ci_eq(s, off, 3, 109) == 1 && ci_eq(s, off, 4, 101) == 1 &&
  ci_eq(s, off, 5, 45) == 1 && ci_eq(s, off, 6, 97) == 1 && ci_eq(s, off, 7, 110) == 1 &&
  ci_eq(s, off, 8, 99) == 1 && ci_eq(s, off, 9, 101) == 1 && ci_eq(s, off, 10, 115) == 1 &&
  ci_eq(s, off, 11, 116) == 1 && ci_eq(s, off, 12, 111) == 1 && ci_eq(s, off, 13, 114) == 1 &&
  ci_eq(s, off, 14, 115) == 1 ? 1 : 0;

fn match_unsafe_inline(s:ints, off:int, len:int) -> int =
  len == 15 && r(s, off) == 39 && r(s, off + 14) == 39 &&
  ci_eq(s, off, 1, 117) == 1 && ci_eq(s, off, 2, 110) == 1 && ci_eq(s, off, 3, 115) == 1 &&
  ci_eq(s, off, 4, 97) == 1 && ci_eq(s, off, 5, 102) == 1 && ci_eq(s, off, 6, 101) == 1 &&
  ci_eq(s, off, 7, 45) == 1 && ci_eq(s, off, 8, 105) == 1 && ci_eq(s, off, 9, 110) == 1 &&
  ci_eq(s, off, 10, 108) == 1 && ci_eq(s, off, 11, 105) == 1 && ci_eq(s, off, 12, 110) == 1 &&
  ci_eq(s, off, 13, 101) == 1 ? 1 : 0;

fn match_unsafe_eval(s:ints, off:int, len:int) -> int =
  len == 13 && r(s, off) == 39 && r(s, off + 12) == 39 &&
  ci_eq(s, off, 1, 117) == 1 && ci_eq(s, off, 2, 110) == 1 && ci_eq(s, off, 3, 115) == 1 &&
  ci_eq(s, off, 4, 97) == 1 && ci_eq(s, off, 5, 102) == 1 && ci_eq(s, off, 6, 101) == 1 &&
  ci_eq(s, off, 7, 45) == 1 && ci_eq(s, off, 8, 101) == 1 && ci_eq(s, off, 9, 118) == 1 &&
  ci_eq(s, off, 10, 97) == 1 && ci_eq(s, off, 11, 108) == 1 ? 1 : 0;

fn match_nonce_pfx(s:ints, off:int, len:int) -> int =
  len >= 9 && r(s, off) == 39 && r(s, off + len - 1) == 39 &&
  ci_eq(s, off, 1, 110) == 1 && ci_eq(s, off, 2, 111) == 1 && ci_eq(s, off, 3, 110) == 1 &&
  ci_eq(s, off, 4, 99) == 1 && ci_eq(s, off, 5, 101) == 1 && ci_eq(s, off, 6, 45) == 1 ? 1 : 0;

fn match_hash_pfx(s:ints, off:int, len:int) -> int =
  len >= 10 && r(s, off) == 39 && r(s, off + len - 1) == 39 &&
  ci_eq(s, off, 1, 115) == 1 && ci_eq(s, off, 2, 104) == 1 && ci_eq(s, off, 3, 97) == 1 &&
  r(s, off + 7) == 45 &&
  ((ci_eq(s, off, 4, 50) == 1 && ci_eq(s, off, 5, 53) == 1 && ci_eq(s, off, 6, 54) == 1) ||
   (ci_eq(s, off, 4, 51) == 1 && ci_eq(s, off, 5, 56) == 1 && ci_eq(s, off, 6, 52) == 1) ||
   (ci_eq(s, off, 4, 53) == 1 && ci_eq(s, off, 5, 49) == 1 && ci_eq(s, off, 6, 50) == 1)) ? 1 : 0;

fn match_js_scheme(s:ints, off:int, len:int) -> int =
  len >= 11 && ci_eq(s, off, 0, 106) == 1 && ci_eq(s, off, 1, 97) == 1 &&
  ci_eq(s, off, 2, 118) == 1 && ci_eq(s, off, 3, 97) == 1 && ci_eq(s, off, 4, 115) == 1 &&
  ci_eq(s, off, 5, 99) == 1 && ci_eq(s, off, 6, 114) == 1 && ci_eq(s, off, 7, 105) == 1 &&
  ci_eq(s, off, 8, 112) == 1 && ci_eq(s, off, 9, 116) == 1 && r(s, off + 10) == 58 ? 1 : 0;

fn match_data_scheme(s:ints, off:int, len:int) -> int =
  len >= 5 && ci_eq(s, off, 0, 100) == 1 && ci_eq(s, off, 1, 97) == 1 &&
  ci_eq(s, off, 2, 116) == 1 && ci_eq(s, off, 3, 97) == 1 && r(s, off + 4) == 58 ? 1 : 0;

fn match_cc_word(s:ints, off:int, len:int) -> int =
  (len == 8 && ci_eq(s, off, 0, 110) == 1 && ci_eq(s, off, 1, 111) == 1 && r(s, off + 2) == 45 &&
   ci_eq(s, off, 3, 115) == 1 && ci_eq(s, off, 4, 116) == 1 && ci_eq(s, off, 5, 111) == 1 &&
   ci_eq(s, off, 6, 114) == 1 && ci_eq(s, off, 7, 101) == 1) ? 1 :
  (len == 8 && ci_eq(s, off, 0, 110) == 1 && ci_eq(s, off, 1, 111) == 1 && r(s, off + 2) == 45 &&
   ci_eq(s, off, 3, 99) == 1 && ci_eq(s, off, 4, 97) == 1 && ci_eq(s, off, 5, 99) == 1 &&
   ci_eq(s, off, 6, 104) == 1 && ci_eq(s, off, 7, 101) == 1) ? 2 :
  (len == 7 && ci_eq(s, off, 0, 112) == 1 && ci_eq(s, off, 1, 114) == 1 && ci_eq(s, off, 2, 105) == 1 &&
   ci_eq(s, off, 3, 118) == 1 && ci_eq(s, off, 4, 97) == 1 && ci_eq(s, off, 5, 116) == 1 &&
   ci_eq(s, off, 6, 101) == 1) ? 3 :
  (len == 6 && ci_eq(s, off, 0, 112) == 1 && ci_eq(s, off, 1, 117) == 1 && ci_eq(s, off, 2, 98) == 1 &&
   ci_eq(s, off, 3, 108) == 1 && ci_eq(s, off, 4, 105) == 1 && ci_eq(s, off, 5, 99) == 1) ? 4 :
  (len >= 9 && ci_eq(s, off, 0, 109) == 1 && ci_eq(s, off, 1, 97) == 1 && ci_eq(s, off, 2, 120) == 1 &&
   r(s, off + 3) == 45 && ci_eq(s, off, 4, 97) == 1 && ci_eq(s, off, 5, 103) == 1 &&
   ci_eq(s, off, 6, 101) == 1 && r(s, off + 7) == 61) ? 5 :
  (len >= 10 && ci_eq(s, off, 0, 115) == 1 && r(s, off + 1) == 45 && ci_eq(s, off, 2, 109) == 1 &&
   ci_eq(s, off, 3, 97) == 1 && ci_eq(s, off, 4, 120) == 1 &&
   ci_eq(s, off, 5, 97) == 1 && ci_eq(s, off, 6, 103) == 1 && ci_eq(s, off, 7, 101) == 1 &&
   r(s, off + 8) == 61) ? 6 :
  0;

// ---------------------------------------------------------------------------
// Module 1: CSP3 Parser & Security Evaluator
// State s[1200..1211]:
//   1200=err, 1201=seen_mask (bit1=default, bit2=script, bit4=object, bit8=frame-anc)
//   1202=cur_dir_id, 1203=tok_start, 1204=tok_len, 1205=in_tok
//   1206=expect_dir (1=next token is directive name, 0=source value)
//   1207=nonce_cnt, 1208=hash_cnt, 1209=dir_cnt
// ---------------------------------------------------------------------------
fn csp_fail(s:ints, err:int) -> ints = r(s, 1200) == 0 ? w(s, 1200, err) : s;

fn __l_csp_dir_ok(s:ints, id:int, bit:int, mask:int, dcnt:int) -> ints =
  let s1 = w(w(s, 1201, u32_or(mask, bit)), 1202, id) in
  w(w(s1, 1206, 0), 1209, dcnt);

fn csp_handle_dir(s:ints, off:int, len:int) -> ints =
  let id = match_default_src(s, off, len) == 1 ? 1 :
           match_script_src(s, off, len) == 1 ? 2 :
           match_object_src(s, off, len) == 1 ? 3 :
           match_frame_anc(s, off, len) == 1 ? 4 : 9 in
  let bit = id == 1 ? 1 : id == 2 ? 2 : id == 3 ? 4 : id == 4 ? 8 : 0 in
  (bit != 0 && u32_and(r(s, 1201), bit) != 0) ? csp_fail(s, 2) :
  __l_csp_dir_ok(s, id, bit, r(s, 1201), r(s, 1209) + 1);

fn csp_handle_src(s:ints, off:int, len:int) -> ints =
  let dir = r(s, 1202) in
  match_unsafe_inline(s, off, len) == 1 ? csp_fail(s, 3) :
  match_unsafe_eval(s, off, len) == 1 ? csp_fail(s, 4) :
  (len == 1 && r(s, off) == 42 && (dir == 1 || dir == 2)) ? csp_fail(s, 5) :
  match_js_scheme(s, off, len) == 1 ? csp_fail(s, 6) :
  (dir == 2 && match_data_scheme(s, off, len) == 1) ? csp_fail(s, 6) :
  match_nonce_pfx(s, off, len) == 1 ? w(s, 1207, r(s, 1207) + 1) :
  match_hash_pfx(s, off, len) == 1 ? w(s, 1208, r(s, 1208) + 1) :
  s;

fn csp_flush_tok(s:ints) -> ints =
  r(s, 1205) == 0 ? s :
  let s1 = r(s, 1206) == 1 ? csp_handle_dir(s, r(s, 1203), r(s, 1204)) :
                             csp_handle_src(s, r(s, 1203), r(s, 1204)) in
  w(w(s1, 1205, 0), 1204, 0);

fn csp_step(s:ints, i:int, off:int) -> ints =
  r(s, 1200) != 0 ? s :
  let c = r(s, off + i) in
  is_ctrl(c) == 1 ? csp_fail(s, 1) :
  c == 59 ? w(csp_flush_tok(s), 1206, 1) :
  c == 32 ? csp_flush_tok(s) :
  r(s, 1205) == 0 ? w(w(w(s, 1203, off + i), 1204, 1), 1205, 1) :
  w(s, 1204, r(s, 1204) + 1);

fn csp_finish(s:ints) -> ints =
  let s1 = r(s, 1200) == 0 ? csp_flush_tok(s) : s in
  r(s1, 1200) != 0 ? set_res(s1, 0, r(s1, 1200), r(s1, 1209), r(s1, 1207) + r(s1, 1208)) :
  r(s1, 1209) == 0 ? set_res(s1, 0, 7, 0, 0) :
  set_res(s1, 1, 0, r(s1, 1209), r(s1, 1207) + r(s1, 1208));

fn csp_eval(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_res(s, 0, 7, 0, 0) :
  let s0 = put8(s, 1200, 0, 0, 0, 0, 0, 0, 1, 0) in
  let s1 = w(w(s0, 1208, 0), 1209, 0) in
  csp_finish(iterate(csp_step, len, s1, off));

// ---------------------------------------------------------------------------
// Module 2: Cache-Control (RFC 9111)
// State s[1220..1231]:
//   1220=err, 1221=flags (1=no-store, 2=no-cache, 4=private, 8=public)
//   1222=max_age, 1223=has_smax, 1224=s_maxage
//   1225=tok_start, 1226=tok_len, 1227=in_tok
// ---------------------------------------------------------------------------
fn cc_fail(s:ints, err:int) -> ints = r(s, 1220) == 0 ? w(s, 1220, err) : s;

fn cc_num_d(s:ints, off:int, len:int, i:int) -> ints =
  i >= len ? s :
  r(s, 1229) != 0 ? s :
  is_digit(r(s, off + i)) == 0 ? w(s, 1229, 11) :
  w(s, 1228, r(s, 1228) * 10 + (r(s, off + i) - 48));

fn cc_parse_num(s:ints, off:int, len:int, dst_val:int, dst_has:int) -> ints =
  (len <= 0 || len > 9) ? cc_fail(s, 11) :
  let a0 = w(w(s, 1228, 0), 1229, 0) in
  let a1 = cc_num_d(cc_num_d(cc_num_d(a0, off, len, 0), off, len, 1), off, len, 2) in
  let a2 = cc_num_d(cc_num_d(cc_num_d(a1, off, len, 3), off, len, 4), off, len, 5) in
  let s1 = cc_num_d(cc_num_d(cc_num_d(a2, off, len, 6), off, len, 7), off, len, 8) in
  r(s1, 1229) != 0 ? cc_fail(s1, 11) :
  dst_has == 0 ? w(s1, dst_val, r(s1, 1228)) :
  w(w(s1, dst_val, r(s1, 1228)), dst_has, 1);

fn cc_flush(s:ints) -> ints =
  r(s, 1227) == 0 ? s :
  let off = r(s, 1225) in
  let len = r(s, 1226) in
  let k = match_cc_word(s, off, len) in
  let s1 = k == 1 ? w(s, 1221, u32_or(r(s, 1221), 1)) :
           k == 2 ? w(s, 1221, u32_or(r(s, 1221), 2)) :
           k == 3 ? w(s, 1221, u32_or(r(s, 1221), 4)) :
           k == 4 ? w(s, 1221, u32_or(r(s, 1221), 8)) :
           k == 5 ? cc_parse_num(s, off + 8, len - 8, 1222, 0) :
           k == 6 ? cc_parse_num(s, off + 9, len - 9, 1224, 1223) : s in
  w(w(s1, 1227, 0), 1226, 0);

fn cc_step(s:ints, i:int, off:int) -> ints =
  r(s, 1220) != 0 ? s :
  let c = r(s, off + i) in
  is_ctrl(c) == 1 ? cc_fail(s, 10) :
  (c == 44 || c == 32) ? cc_flush(s) :
  r(s, 1227) == 0 ? w(w(w(s, 1225, off + i), 1226, 1), 1227, 1) :
  w(s, 1226, r(s, 1226) + 1);

fn cc_finish(s:ints) -> ints =
  let s1 = r(s, 1220) == 0 ? cc_flush(s) : s in
  r(s1, 1220) != 0 ? set_res(s1, 0, r(s1, 1220), 0, 0) :
  (u32_and(r(s1, 1221), 4) != 0 && u32_and(r(s1, 1221), 8) != 0) ? set_res(s1, 0, 12, r(s1, 1221), 0) :
  let eff = (u32_and(r(s1, 1221), 3) != 0) ? 0 :
            r(s1, 1223) == 1 ? r(s1, 1224) : r(s1, 1222) in
  set_res(s1, 1, 0, eff, r(s1, 1221));

fn cc_eval(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_res(s, 0, 13, 0, 0) :
  let s0 = put8(s, 1220, 0, 0, 0, 0, 0, 0, 0, 0) in
  cc_finish(iterate(cc_step, len, s0, off));

// ---------------------------------------------------------------------------
// Module 3: ETag / If-None-Match (RFC 9110)
// ---------------------------------------------------------------------------
fn etag_ctrl_step(s:ints, i:int, off:int) -> ints =
  (is_ctrl(r(s, off + i)) == 1 || r(s, off + i) == 34) ? w(s, 1240, 1) : s;

// Writes kind (0=invalid, 1=strong, 2=weak, 3=wildcard) into s[dst]
fn etag_classify_into(s:ints, off:int, len:int, dst:int) -> ints =
  (len == 1 && r(s, off) == 42) ? w(s, dst, 3) :
  (len >= 2 && r(s, off) == 34 && r(s, off + len - 1) == 34) ? (
    let s1 = iterate(etag_ctrl_step, len - 2, w(s, 1240, 0), off + 1) in
    w(s1, dst, r(s1, 1240) == 0 ? 1 : 0)
  ) :
  (len >= 4 && r(s, off) == 87 && r(s, off + 1) == 47 && r(s, off + 2) == 34 && r(s, off + len - 1) == 34) ? (
    let s1 = iterate(etag_ctrl_step, len - 4, w(s, 1240, 0), off + 3) in
    w(s1, dst, r(s1, 1240) == 0 ? 2 : 0)
  ) :
  w(s, dst, 0);

fn eq_bytes_step(s:ints, i:int, a:int, b:int) -> ints =
  r(s, a + i) != r(s, b + i) ? w(s, 1241, 1) : s;

fn etag_match_cmp(s:ints, ao:int, al:int, bo:int, bl:int) -> ints =
  al != bl ? set_res(s, 1, 0, 0, 0) :
  let s1 = iterate(eq_bytes_step, al, w(s, 1241, 0), ao, bo) in
  r(s1, 1241) == 0 ? set_res(s1, 1, 0, 1, 0) : set_res(s1, 1, 0, 0, 0);

fn etag_match_eval(s:ints, a_off:int, a_len:int, b_off:int, b_len:int, strong_mode:int, ka:int, kb:int) -> ints =
  (ka == 0 || kb == 0) ? set_res(s, 0, 14, ka, kb) :
  kb == 3 ? set_res(s, 1, 0, 1, 0) :
  (strong_mode == 1 && (ka == 2 || kb == 2)) ? set_res(s, 1, 0, 0, 1) :
  etag_match_cmp(s, ka == 2 ? a_off + 3 : a_off + 1, ka == 2 ? a_len - 4 : a_len - 2,
                    kb == 2 ? b_off + 3 : b_off + 1, kb == 2 ? b_len - 4 : b_len - 2);

// strong_mode: 1=strong compare, 0=weak compare
fn etag_match(s:ints, a_off:int, a_len:int, b_off:int, b_len:int, strong_mode:int) -> ints =
  let s1 = etag_classify_into(s, a_off, a_len, 1242) in
  let s2 = etag_classify_into(s1, b_off, b_len, 1243) in
  etag_match_eval(s2, a_off, a_len, b_off, b_len, strong_mode, r(s2, 1242), r(s2, 1243));

// ---------------------------------------------------------------------------
// Module 4: Range Anti-DoS / Overlap Guard (RFC 9110)
// State s[1250..1269]:
//   1250=err, 1251=mode (0=start, 1=end), 1252=cur_val, 1253=saw_digit
//   1254=cur_start, 1255=cnt, 1256=total_len
//   1260..1267 = stored (start, end) pairs for up to 4 ranges
// ---------------------------------------------------------------------------
fn rng_fail(s:ints, err:int) -> ints = r(s, 1250) == 0 ? w(s, 1250, err) : s;

fn rng_ov_flag(s:ints, i:int, cnt:int, st:int, en:int) -> int =
  (i < cnt && st <= r(s, 1261 + i * 2) && r(s, 1260 + i * 2) <= en) ? 1 : 0;

fn __l_rng_store(s:ints, cnt:int, st:int, en:int) -> ints =
  let s1 = w(w(s, 1260 + cnt * 2, st), 1261 + cnt * 2, en) in
  w(w(w(w(s1, 1255, cnt + 1), 1251, 0), 1252, 0), 1253, 0);

fn rng_commit_chk(s:ints, cnt:int, st:int, en:int) -> ints =
  (st > en || en >= r(s, 1256)) ? rng_fail(s, 16) :
  (rng_ov_flag(s, 0, cnt, st, en) == 1 || rng_ov_flag(s, 1, cnt, st, en) == 1 ||
   rng_ov_flag(s, 2, cnt, st, en) == 1 || rng_ov_flag(s, 3, cnt, st, en) == 1) ? rng_fail(s, 17) :
  __l_rng_store(s, cnt, st, en);

fn rng_commit(s:ints) -> ints =
  r(s, 1250) != 0 ? s :
  (r(s, 1251) != 1 || r(s, 1253) == 0) ? rng_fail(s, 15) :
  r(s, 1255) >= 4 ? rng_fail(s, 18) :
  rng_commit_chk(s, r(s, 1255), r(s, 1254), r(s, 1252));

fn rng_step_char(s:ints, c:int) -> ints =
  c == 32 ? s :
  is_digit(c) == 1 ? w(w(s, 1252, r(s, 1252) * 10 + (c - 48)), 1253, 1) :
  c == 45 ? (
    (r(s, 1251) != 0 || r(s, 1253) == 0) ? rng_fail(s, 15) :
    w(w(w(w(s, 1254, r(s, 1252)), 1252, 0), 1253, 0), 1251, 1)
  ) :
  rng_fail(s, 15);

fn rng_step(s:ints, i:int, off:int, n:int) -> ints =
  r(s, 1250) != 0 ? s :
  (i == n || r(s, off + i) == 44) ? rng_commit(s) :
  rng_step_char(s, r(s, off + i));

fn rng_finish(s:ints) -> ints =
  r(s, 1250) != 0 ? set_res(s, 0, r(s, 1250), r(s, 1255), 0) :
  set_res(s, 1, 0, r(s, 1255), 0);

fn range_eval(s:ints, off:int, len:int, total_len:int) -> ints =
  (len < 9 || r(s, off) != 98 || r(s, off + 1) != 121 || r(s, off + 2) != 116 ||
   r(s, off + 3) != 101 || r(s, off + 4) != 115 || r(s, off + 5) != 61) ?
    set_res(s, 0, 15, 0, 0) :
  let s0 = put8(s, 1250, 0, 0, 0, 0, 0, 0, total_len, 0) in
  rng_finish(iterate(rng_step, len - 5, s0, off + 6, len - 6));

// ---------------------------------------------------------------------------
// Fixtures in s[2048..]
// ---------------------------------------------------------------------------
fn load_csp_fix(s:ints) -> ints =
  // C1: "default-src 'self'" (18 B) at s[2048]
  let c1 = put8(put8(w(w(s, 2064, 102), 2065, 39), 2048, 100,101,102,97,117,108,116,45), 2056, 115,114,99,32,39,115,101,108) in
  // C2: "script-src 'nonce-abc123'" (25 B) at s[2080]
  let c2a = put8(put8(c1, 2080, 115,99,114,105,112,116,45,115), 2088, 114,99,32,39,110,111,110,99) in
  let c2 = put8(w(c2a, 2104, 39), 2096, 101,45,97,98,99,49,50,51) in
  // C3: "script-src 'sha256-xyz'" (23 B) at s[2120]
  let c3a = put8(put8(c2, 2120, 115,99,114,105,112,116,45,115), 2128, 114,99,32,39,115,104,97,50) in
  let c3 = put8(c3a, 2136, 53,54,45,120,121,122,39,0) in
  // C4: "default-src 'self'; object-src 'none'" (37 B) at s[2160]
  let c4a = put8(put8(c3, 2160, 100,101,102,97,117,108,116,45), 2168, 115,114,99,32,39,115,101,108) in
  let c4b = put8(put8(c4a, 2176, 102,39,59,32,111,98,106,101), 2184, 99,116,45,115,114,99,32,39) in
  let c4 = put8(c4b, 2192, 110,111,110,101,39,0,0,0) in
  // C5: "script-src 'unsafe-inline'" (26 B) at s[2208]
  let c5a = put8(put8(c4, 2208, 115,99,114,105,112,116,45,115), 2216, 114,99,32,39,117,110,115,97) in
  let c5b = put8(c5a, 2224, 102,101,45,105,110,108,105,110) in
  let c5 = w(w(c5b, 2232, 101), 2233, 39) in
  // C6: "script-src 'unsafe-eval'" (24 B) at s[2248]
  let c6a = put8(put8(c5, 2248, 115,99,114,105,112,116,45,115), 2256, 114,99,32,39,117,110,115,97) in
  let c6 = put8(c6a, 2264, 102,101,45,101,118,97,108,39) in
  // C7: "default-src *" (13 B) at s[2280]
  let c7 = put8(put8(c6, 2280, 100,101,102,97,117,108,116,45), 2288, 115,114,99,32,42,0,0,0) in
  // C8: "script-src javascript:x" (23 B) at s[2304]
  let c8a = put8(put8(c7, 2304, 115,99,114,105,112,116,45,115), 2312, 114,99,32,106,97,118,97,115) in
  let c8 = put8(c8a, 2320, 99,114,105,112,116,58,120,0) in
  // C9: "script-src data:x" (17 B) at s[2336]
  let c9a = put8(put8(c8, 2336, 115,99,114,105,112,116,45,115), 2344, 114,99,32,100,97,116,97,58) in
  let c9 = w(c9a, 2352, 120) in
  // C10: "default-src 'self'; default-src 'none'" (38 B) at s[2368] (duplicate directive)
  let c10a = put8(put8(c9, 2368, 100,101,102,97,117,108,116,45), 2376, 115,114,99,32,39,115,101,108) in
  let c10b = put8(put8(c10a, 2384, 102,39,59,32,100,101,102,97), 2392, 117,108,116,45,115,114,99,32) in
  let c10 = put8(c10b, 2400, 39,110,111,110,101,39,0,0) in
  // C11: "default-src \r\n" (14 B) at s[2416] (CRLF injection)
  let c11 = put8(put8(c10, 2416, 100,101,102,97,117,108,116,45), 2424, 115,114,99,32,13,10,0,0) in
  // C12: "frame-ancestors 'none'" (22 B) at s[2440]
  let c12a = put8(put8(c11, 2440, 102,114,97,109,101,45,97,110), 2448, 99,101,115,116,111,114,115,32) in
  put8(c12a, 2456, 39,110,111,110,101,39,0,0);

fn load_other_fix(s:ints) -> ints =
  // CC1: "public, max-age=60" (18 B) at s[2512]
  let k1 = put8(put8(w(w(s, 2528, 54), 2529, 48), 2512, 112,117,98,108,105,99,44,32), 2520, 109,97,120,45,97,103,101,61) in
  // CC2: "public, max-age=60, s-maxage=300" (32 B) at s[2544]
  let k2a = put8(put8(k1, 2544, 112,117,98,108,105,99,44,32), 2552, 109,97,120,45,97,103,101,61) in
  let k2b = put8(put8(k2a, 2560, 54,48,44,32,115,45,109,97), 2568, 120,97,103,101,61,51,48,48) in
  // CC3: "no-store, max-age=60" (20 B) at s[2592]
  let k3a = put8(put8(k2b, 2592, 110,111,45,115,116,111,114,101), 2600, 44,32,109,97,120,45,97,103) in
  let k3 = put4(k3a, 2608, 101,61,54,48) in
  // CC4: "public, private" (15 B) at s[2624]
  let k4 = put8(put8(k3, 2624, 112,117,98,108,105,99,44,32), 2632, 112,114,105,118,97,116,101,0) in
  // CC5: "max-age=abc" (11 B) at s[2648]
  let k5 = put8(put4(k4, 2656, 97,98,99,0), 2648, 109,97,120,45,97,103,101,61) in
  // CC6: "max-age=10\r\n" (12 B) at s[2672]
  let k6 = put8(put4(k5, 2680, 49,48,13,10), 2672, 109,97,120,45,97,103,101,61) in
  // ETags at s[2704..]:
  //   2704: "\"abc\"" (5 B)
  //   2712: "W/\"abc\"" (7 B)
  //   2720: "\"xyz\"" (5 B)
  //   2728: "*" (1 B)
  //   2736: "abc" (3 B invalid)
  let e1 = put8(k6, 2704, 34,97,98,99,34,0,0,0) in
  let e2 = put8(e1, 2712, 87,47,34,97,98,99,34,0) in
  let e3 = put8(e2, 2720, 34,120,121,122,34,0,0,0) in
  let e4 = w(e3, 2728, 42) in
  let e5 = put4(e4, 2736, 97,98,99,0) in
  // Ranges at s[2752..]:
  //   R1: "bytes=0-9" (9 B) at s[2752]
  //   R2: "bytes=0-9,20-29" (15 B) at s[2768]
  //   R3: "bytes=0-10,5-15" (15 B) at s[2792] (overlap)
  //   R4: "bytes=20-10" (11 B) at s[2816] (unsat start>end)
  //   R5: "bytes=0-100" (11 B) at s[2832] (unsat >= total=100)
  //   R6: "bytes=0-1,2-3,4-5,6-7,8-9" (25 B) at s[2848] (5 ranges > max 4)
  //   R7: "items=0-5" (9 B) at s[2880] (bad unit)
  let r1 = put8(w(e5, 2760, 57), 2752, 98,121,116,101,115,61,48,45) in
  let r2 = put8(put8(r1, 2768, 98,121,116,101,115,61,48,45), 2776, 57,44,50,48,45,50,57,0) in
  let r3 = put8(put8(r2, 2792, 98,121,116,101,115,61,48,45), 2800, 49,48,44,53,45,49,53,0) in
  let r4 = put8(put4(r3, 2824, 45,49,48,0), 2816, 98,121,116,101,115,61,50,48) in
  let r5 = put8(put4(r4, 2840, 49,48,48,0), 2832, 98,121,116,101,115,61,48,45) in
  let r6a = put8(put8(r5, 2848, 98,121,116,101,115,61,48,45), 2856, 49,44,50,45,51,44,52,45) in
  let r6 = put8(w(r6a, 2872, 57), 2864, 53,44,54,45,55,44,56,45) in
  put8(w(r6, 2888, 53), 2880, 105,116,101,109,115,61,48,45);

fn load_fixtures(s:ints) -> ints = load_other_fix(load_csp_fix(s));

// ---------------------------------------------------------------------------
// Group 1: CSP3 Checks (1-16)
// ---------------------------------------------------------------------------
fn run_group1(s:ints) -> ints =
  let s1 = rec_ok(csp_eval(s, 2048, 18), 1) in
  let s2p = csp_eval(s1, 2080, 25) in
  let s2 = rec(s2p, 2, (r(s2p, 1120) == 1 && r(s2p, 1123) == 1) ? 1 : 0) in
  let s3p = csp_eval(s2, 2120, 23) in
  let s3 = rec(s3p, 3, (r(s3p, 1120) == 1 && r(s3p, 1123) == 1) ? 1 : 0) in
  let s4p = csp_eval(s3, 2160, 37) in
  let s4 = rec(s4p, 4, (r(s4p, 1120) == 1 && r(s4p, 1122) == 2) ? 1 : 0) in
  let s5 = rec_ok(csp_eval(s4, 2440, 22), 5) in
  let s6 = rec_err(csp_eval(s5, 2208, 26), 6, 3) in
  let s7 = rec_err(csp_eval(s6, 2248, 24), 7, 4) in
  let s8 = rec_err(csp_eval(s7, 2280, 13), 8, 5) in
  let s9 = rec_err(csp_eval(s8, 2304, 23), 9, 6) in
  let s10 = rec_err(csp_eval(s9, 2336, 17), 10, 6) in
  let s11 = rec_err(csp_eval(s10, 2368, 38), 11, 2) in
  let s12 = rec_err(csp_eval(s11, 2416, 14), 12, 1) in
  let s13 = rec_err(csp_eval(s12, 2048, 0), 13, 7) in
  // 14. E2E nonce + hash match checks
  let s14 = rec(s13, 14, (match_nonce_pfx(s13, 2091, 14) == 1 && match_hash_pfx(s13, 2131, 12) == 1) ? 1 : 0) in
  // 15. E2E data: allowed outside script-src? (test match_data_scheme negative on nonce)
  let s15 = rec(s14, 15, (match_js_scheme(s14, 2315, 12) == 1 && match_data_scheme(s14, 2091, 14) == 0) ? 1 : 0) in
  // 16. E2E duplicate mask detection
  rec_err(csp_eval(s15, 2368, 38), 16, 2);

// ---------------------------------------------------------------------------
// Group 2: Cache-Control RFC 9111 Checks (17-24)
// ---------------------------------------------------------------------------
fn run_group2(s:ints) -> ints =
  let p17 = cc_eval(s, 2512, 18) in
  let s17 = rec(p17, 17, (r(p17, 1120) == 1 && r(p17, 1122) == 60) ? 1 : 0) in
  // 18. s-maxage=300 overrides max-age=60 -> eff=300
  let p18 = cc_eval(s17, 2544, 32) in
  let s18 = rec(p18, 18, (r(p18, 1120) == 1 && r(p18, 1122) == 300) ? 1 : 0) in
  // 19. no-store zeroes freshness -> eff=0
  let p19 = cc_eval(s18, 2592, 20) in
  let s19 = rec(p19, 19, (r(p19, 1120) == 1 && r(p19, 1122) == 0) ? 1 : 0) in
  // 20. public + private conflict rejected (err=12)
  let s20 = rec_err(cc_eval(s19, 2624, 15), 20, 12) in
  // 21. non-digit max-age=abc rejected (err=11)
  let s21 = rec_err(cc_eval(s20, 2648, 11), 21, 11) in
  // 22. CRLF control byte rejected (err=10)
  let s22 = rec_err(cc_eval(s21, 2672, 12), 22, 10) in
  // 23. empty Cache-Control rejected (err=13)
  let s23 = rec_err(cc_eval(s22, 2512, 0), 23, 13) in
  // 24. public flag bit=8 recorded
  let p24 = cc_eval(s23, 2512, 18) in
  rec(p24, 24, (r(p24, 1120) == 1 && u32_and(r(p24, 1123), 8) != 0) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 3: ETag & Range Anti-DoS Checks (25-40)
// ---------------------------------------------------------------------------
// Range test descriptor table at s[3000..]: 6 ints per case (off, len, total, want_ok, want_v, check_idx)
fn rec_eq_acc(s:ints, acc:int, off:int, want:int) -> ints =
  w(s, acc, (r(s, acc) == 1 && r(s, off) == want) ? 1 : 0);

fn load_rng_cases(s:ints) -> ints =
  let c1 = put8(put4(s, 3000, 2752, 9, 100, 1), 3004, 1, 32, 2768, 15, 100, 1, 2, 33) in
  let c2 = put8(put4(c1, 3012, 2792, 15, 100, 0), 3016, 17, 34, 2816, 11, 100, 0, 16, 35) in
  let c3 = put8(put4(c2, 3024, 2832, 11, 100, 0), 3028, 16, 36, 2848, 25, 100, 0, 18, 37) in
  put8(put4(c3, 3036, 2880, 9, 100, 0), 3040, 15, 38, 2792, 15, 50, 0, 17, 40);

fn rng_case_rec(s:ints, want_ok:int, want_v:int, idx:int) -> ints =
  want_ok == 1 ? rec(s, idx, (r(s, 1120) == 1 && r(s, 1122) == want_v) ? 1 : 0) :
  rec_err(s, idx, want_v);

fn rng_case_step(s:ints, i:int) -> ints =
  let b = 3000 + i * 6 in
  rng_case_rec(range_eval(s, r(s, b), r(s, b + 1), r(s, b + 2)), r(s, b + 3), r(s, b + 4), r(s, b + 5));

fn run_group3(s:ints) -> ints =
  // 25. strong ETag == strong ETag (strong mode) -> match=1
  let e25 = etag_match(s, 2704, 5, 2704, 5, 1) in
  let s25 = rec(e25, 25, (r(e25, 1120) == 1 && r(e25, 1122) == 1) ? 1 : 0) in
  // 26. weak ETag vs strong ETag (strong mode) -> match=0
  let e26 = etag_match(s25, 2712, 7, 2704, 5, 1) in
  let s26 = rec(e26, 26, (r(e26, 1120) == 1 && r(e26, 1122) == 0) ? 1 : 0) in
  // 27. weak ETag vs strong ETag (weak mode) -> match=1
  let e27 = etag_match(s26, 2712, 7, 2704, 5, 0) in
  let s27 = rec(e27, 27, (r(e27, 1120) == 1 && r(e27, 1122) == 1) ? 1 : 0) in
  // 28. different strong ETags -> match=0
  let e28 = etag_match(s27, 2704, 5, 2720, 5, 1) in
  let s28 = rec(e28, 28, (r(e28, 1120) == 1 && r(e28, 1122) == 0) ? 1 : 0) in
  // 29. If-None-Match: * wildcard -> match=1
  let e29 = etag_match(s28, 2704, 5, 2728, 1, 1) in
  let s29 = rec(e29, 29, (r(e29, 1120) == 1 && r(e29, 1122) == 1) ? 1 : 0) in
  // 30. invalid unquoted ETag rejected (err=14)
  let s30 = rec_err(etag_match(s29, 2736, 3, 2704, 5, 1), 30, 14) in
  // 31. ETag classify strong/weak/invalid
  let c31a = etag_classify_into(s30, 2704, 5, 1244) in
  let c31b = etag_classify_into(c31a, 2712, 7, 1245) in
  let c31c = etag_classify_into(c31b, 2736, 3, 1246) in
  let s31 = rec(c31c, 31, (r(c31c, 1244) == 1 && r(c31c, 1245) == 2 && r(c31c, 1246) == 0) ? 1 : 0) in
  // 32-38 & 40. Table-driven Range anti-DoS/overlap/bounds checks (1 call site!)
  let s38 = iterate(rng_case_step, 8, load_rng_cases(s31)) in
  // 39. Full E2E safe CSP + Cache-Control + ETag + Range (reusing verified check 33) PASS
  let s39a = rec_ok_acc(w(csp_eval(s38, 2160, 37), 1128, 1), 1128) in
  let s39b = rec_ok_acc(cc_eval(s39a, 2544, 32), 1128) in
  let s39c = rec_ok_acc(etag_match(s39b, 2704, 5, 2704, 5, 1), 1128) in
  rec_eq(rec_eq_acc(s39c, 1128, 7976, 1), 39, 1128, 1);

fn sum_flag_step(s:ints, i:int, start:int, n_off:int) -> ints =
  let v = r(s, 7944 + start + i) in
  w(s, n_off, r(s, n_off) + (v == 1 ? 1 : 0));

fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) != 1) ? w(s, 7939, i + 1) : s;

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 56) in
  let s1 = load_fixtures(s0) in
  let s2 = run_group1(s1) in
  let s3 = run_group2(s2) in
  let s4 = run_group3(s3) in
  let s5 = iterate(sum_flag_step, 16, w(s4, 7940, 0), 0, 7940) in
  let s6 = iterate(sum_flag_step, 8, w(s5, 7941, 0), 16, 7941) in
  let s7 = iterate(sum_flag_step, 16, w(s6, 7942, 0), 24, 7942) in
  let g1 = r(s7, 7940) == 16 ? 1 : 0 in
  let g2 = r(s7, 7941) == 8 ? 1 : 0 in
  let g3 = r(s7, 7942) == 16 ? 1 : 0 in
  let passed = r(s7, 7940) + r(s7, 7941) + r(s7, 7942) in
  let s8 = iterate(first_fail_step, 40, w(s7, 7939, 0)) in
  let all_ok = (passed == 40 && r(s8, 7939) == 0) ? 1 : 0 in
  let s9 = w(w(w(s8, 7936, all_ok), 7937, passed), 7938, 40) in
  w(w(w(w(s9, 7940, g1), 7941, g2), 7942, g3), 7943, 1129533507);
