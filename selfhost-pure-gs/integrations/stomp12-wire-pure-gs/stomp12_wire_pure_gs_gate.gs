// GS-CODE-PURE-GS-STOMP12-WIRE-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc STOMP 1.2 frame parser and
// security verifier (verb allowlist, strict header escaping, duplicate cap,
// content-length + NUL framing, required headers, heart-beat bounds).
// Strict single-use linear s:ints (every ints binding referenced exactly once),
// pure iterate(...), zero recursion.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_stom() -> int = 1398034253; // "STOM"

// Error codes
fn err_none() -> int = 0;
fn err_trunc() -> int = 1;
fn err_verb() -> int = 2;
fn err_crlf() -> int = 3;
fn err_hdr_sep() -> int = 4;
fn err_hdr_key_empty() -> int = 5;
fn err_escape() -> int = 6;
fn err_hdr_cap() -> int = 7;
fn err_dup_cap() -> int = 8;
fn err_cl_syntax() -> int = 9;
fn err_cl_neg() -> int = 10;
fn err_cl_big() -> int = 11;
fn err_cl_mismatch() -> int = 12;
fn err_nul_missing() -> int = 13;
fn err_req_header() -> int = 14;
fn err_hb_syntax() -> int = 15;
fn err_hb_bound() -> int = 16;
fn err_nul_in_hdr() -> int = 17;
fn err_extra_bytes() -> int = 18;

// Verb IDs (strict STOMP 1.2 allowlist)
fn v_connect() -> int = 1;
fn v_stomp() -> int = 2;
fn v_send() -> int = 3;
fn v_subscribe() -> int = 4;
fn v_unsubscribe() -> int = 5;
fn v_ack() -> int = 6;
fn v_nack() -> int = 7;
fn v_disconnect() -> int = 8;
fn v_message() -> int = 9;
fn v_receipt() -> int = 10;
fn v_error() -> int = 11;
fn v_connected() -> int = 12;

fn max_body_len() -> int = 256;
fn max_hdr_count() -> int = 12;
fn max_dup_count() -> int = 4;
fn max_hb_ms() -> int = 300000;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

fn fail_st(s:ints, err:int) -> ints = w(w(w(s, 720, 0), 721, err), 727, 1);

// --- Verb matcher against s[off..off+vlen-1] ---
fn eq2(s:ints, off:int, a:int, b:int) -> int =
  r(s, off) == a && r(s, off + 1) == b ? 1 : 0;

fn eq3(s:ints, off:int, a:int, b:int, c:int) -> int =
  r(s, off) == a && r(s, off + 1) == b && r(s, off + 2) == c ? 1 : 0;

fn eq4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  eq2(s, off, a, b) == 1 && eq2(s, off + 2, c, d) == 1 ? 1 : 0;

fn eq5(s:ints, off:int, a:int, b:int, c:int, d:int, e:int) -> int =
  eq3(s, off, a, b, c) == 1 && eq2(s, off + 3, d, e) == 1 ? 1 : 0;

fn eq7(s:ints, off:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  eq4(s, off, a, b, c, d) == 1 && eq3(s, off + 4, e, f, g) == 1 ? 1 : 0;

fn eq9(s:ints, off:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int) -> int =
  eq4(s, off, a, b, c, d) == 1 && eq5(s, off + 4, e, f, g, h, i) == 1 ? 1 : 0;

fn eq10(s:ints, off:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int) -> int =
  eq5(s, off, a, b, c, d, e) == 1 && eq5(s, off + 5, f, g, h, i, j) == 1 ? 1 : 0;

fn eq11(s:ints, off:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int, k:int) -> int =
  eq5(s, off, a, b, c, d, e) == 1 && eq5(s, off + 5, f, g, h, i, j) == 1 && r(s, off + 10) == k ? 1 : 0;

fn match_verb(s:ints, off:int, vlen:int) -> int =
  vlen == 3 && eq3(s, off, 65, 67, 75) == 1 ? v_ack() :
  vlen == 4 && eq4(s, off, 83, 69, 78, 68) == 1 ? v_send() :
  vlen == 4 && eq4(s, off, 78, 65, 67, 75) == 1 ? v_nack() :
  vlen == 5 && eq5(s, off, 83, 84, 79, 77, 80) == 1 ? v_stomp() :
  vlen == 5 && eq5(s, off, 69, 82, 82, 79, 82) == 1 ? v_error() :
  vlen == 7 && eq7(s, off, 67, 79, 78, 78, 69, 67, 84) == 1 ? v_connect() :
  vlen == 7 && eq7(s, off, 77, 69, 83, 83, 65, 71, 69) == 1 ? v_message() :
  vlen == 7 && eq7(s, off, 82, 69, 67, 69, 73, 80, 84) == 1 ? v_receipt() :
  vlen == 9 && eq9(s, off, 83, 85, 66, 83, 67, 82, 73, 66, 69) == 1 ? v_subscribe() :
  vlen == 9 && eq9(s, off, 67, 79, 78, 78, 69, 67, 84, 69, 68) == 1 ? v_connected() :
  vlen == 10 && eq10(s, off, 68, 73, 83, 67, 79, 78, 78, 69, 67, 84) == 1 ? v_disconnect() :
  vlen == 11 && eq11(s, off, 85, 78, 83, 85, 66, 83, 67, 82, 73, 66, 69) == 1 ? v_unsubscribe() :
  0;

// --- Find LF in s[start..frame_len-1], storing position in 750 (-1 if none) ---
fn __l_find_lf_step(s:ints, i:int, start:int, flen:int) -> ints =
  let found = r(s, 750) in
  let pos = start + i in
  (found >= 0 || pos >= flen) ? s :
  r(s, pos) == 10 ? w(s, 750, pos) : s;

fn find_lf(s:ints, start:int, flen:int) -> ints =
  let s1 = w(s, 750, -1) in
  iterate(__l_find_lf_step, 256, s1, start, flen);

// --- Check bare CR or NUL inside s[start..end_excl-1] ---
fn __l_check_cr_step(s:ints, i:int, start:int, end_excl:int) -> ints =
  let pos = start + i in
  (r(s, 720) == 0 || pos >= end_excl) ? s :
  r(s, pos) == 13 ? fail_st(s, err_crlf()) :
  r(s, pos) == 0 ? fail_st(s, err_nul_in_hdr()) : s;

// --- Find first ':' in s[start..end_excl-1], storing position in 751 ---
fn __l_find_colon_step(s:ints, i:int, start:int, end_excl:int) -> ints =
  let found = r(s, 751) in
  let pos = start + i in
  (found >= 0 || pos >= end_excl) ? s :
  r(s, pos) == 58 ? w(s, 751, pos) : s;

// --- Strict STOMP 1.2 unescaper: \r -> 13, \n -> 10, \c -> 58, \\ -> 92 ---
fn __l_unesc_emit_esc(s:ints, dst:int, olen:int, pos:int, ch:int, esc:int) -> ints =
  let s1 = w(s, dst + olen, ch) in
  let s2 = w(s1, 753, olen + 1) in
  let s3 = w(s2, 754, pos + 2) in
  w(s3, 746, esc + 1);

fn __l_unesc_emit_lit(s:ints, dst:int, olen:int, pos:int, b:int) -> ints =
  let s1 = w(s, dst + olen, b) in
  let s2 = w(s1, 753, olen + 1) in
  w(s2, 754, pos + 1);

fn __l_unesc_esc(s:ints, dst:int, olen:int, pos:int, end_excl:int) -> ints =
  pos + 1 >= end_excl ? w(w(s, 752, 0), 755, 1) :
  let n = r(s, pos + 1) in
  let esc = r(s, 746) in
  let ch = n == 114 ? 13 : n == 110 ? 10 : n == 99 ? 58 : n == 92 ? 92 : -1 in
  ch < 0 ? w(w(s, 752, 0), 755, 1) :
  __l_unesc_emit_esc(s, dst, olen, pos, ch, esc);

fn __l_unesc_step(s:ints, i:int, start:int, end_excl:int, dst:int, max_out:int) -> ints =
  let done = r(s, 755) in
  let ok = r(s, 752) in
  (done != 0 || ok == 0) ? s :
  let pos = r(s, 754) in
  pos >= end_excl ? w(s, 755, 1) :
  let b = r(s, pos) in
  let olen = r(s, 753) in
  olen >= max_out ? w(w(s, 752, 0), 755, 1) :
  b != 92 ? __l_unesc_emit_lit(s, dst, olen, pos, b) :
  __l_unesc_esc(s, dst, olen, pos, end_excl);

fn __l_unesc_post(s:ints) -> ints =
  let ok = r(s, 752) in
  let done = r(s, 755) in
  (ok == 1 && done == 1) ? s : w(s, 752, 0);

fn unescape_slice(s:ints, start:int, end_excl:int, dst:int, max_out:int) -> ints =
  let s1 = w(w(w(w(s, 752, 1), 753, 0), 754, start), 755, 0) in
  __l_unesc_post(iterate(__l_unesc_step, 128, s1, start, end_excl, dst, max_out));

// --- Header key matching against decoded key at s[544..544+klen-1] ---
fn hdr_key_tag(s:ints, klen:int) -> int =
  klen == 2 && eq2(s, 544, 105, 100) == 1 ? 1 :
  klen == 4 && eq4(s, 544, 104, 111, 115, 116) == 1 ? 2 :
  klen == 11 && eq11(s, 544, 100, 101, 115, 116, 105, 110, 97, 116, 105, 111, 110) == 1 ? 3 :
  klen == 14 && eq10(s, 544, 97, 99, 99, 101, 112, 116, 45, 118, 101, 114) == 1 && eq4(s, 554, 115, 105, 111, 110) == 1 ? 4 :
  klen == 14 && eq10(s, 544, 99, 111, 110, 116, 101, 110, 116, 45, 108, 101) == 1 && eq4(s, 554, 110, 103, 116, 104) == 1 ? 5 :
  klen == 10 && eq10(s, 544, 104, 101, 97, 114, 116, 45, 98, 101, 97, 116) == 1 ? 6 :
  klen == 7 && eq7(s, 544, 114, 101, 99, 101, 105, 112, 116) == 1 ? 7 :
  klen == 10 && eq10(s, 544, 109, 101, 115, 115, 97, 103, 101, 45, 105, 100) == 1 ? 8 :
  klen == 12 && eq10(s, 544, 115, 117, 98, 115, 99, 114, 105, 112, 116, 105) == 1 && eq2(s, 554, 111, 110) == 1 ? 9 :
  klen == 7 && eq7(s, 544, 118, 101, 114, 115, 105, 111, 110) == 1 ? 10 :
  0;

fn __l_khash_step(s:ints, i:int, klen:int) -> ints =
  i >= klen ? s :
  let h = r(s, 758) in
  let c = r(s, 544 + i) in
  w(s, 758, u32_and(h * 131 + c, 2147483647));

fn __l_check_dup_step(s:ints, i:int, hcount:int, kh:int) -> ints =
  i >= hcount ? s :
  r(s, 800 + i) == kh ? w(s, 759, 1) : s;

// --- Parse non-negative decimal integer in s[off..end_excl-1] ---
fn __l_num_step(s:ints, i:int, off:int, end_excl:int) -> ints =
  let pos = off + i in
  (r(s, 757) == 0 || pos >= end_excl) ? s :
  let b = r(s, pos) in
  (b < 48 || b > 57) ? w(s, 757, 0) :
  let acc = r(s, 758) in
  acc > 1000000 ? w(s, 757, 0) :
  w(s, 758, acc * 10 + (b - 48));

fn parse_uint(s:ints, off:int, vlen:int) -> ints =
  vlen <= 0 ? w(w(s, 757, 0), 758, 0) :
  iterate(__l_num_step, 16, w(w(s, 757, 1), 758, 0), off, off + vlen);

// --- Parse content-length (single-use linear helpers) ---
fn __l_cl_post(s:ints) -> ints =
  let ok = r(s, 757) in
  let cv = r(s, 758) in
  ok == 0 ? fail_st(s, err_cl_syntax()) :
  cv > max_body_len() ? fail_st(s, err_cl_big()) :
  w(w(s, 732, 1), 733, cv);

fn __l_apply_cl_val(s:ints, vlen:int) -> ints =
  vlen <= 0 ? fail_st(s, err_cl_syntax()) :
  r(s, 608) == 45 ? fail_st(s, err_cl_neg()) :
  __l_cl_post(parse_uint(s, 608, vlen));

fn apply_cl(s:ints, vlen:int) -> ints =
  r(s, 732) == 1 ? s : __l_apply_cl_val(s, vlen);

// --- Parse heart-beat:cx,cy (single-use linear helpers) ---
fn __l_find_comma_step(s:ints, i:int, vlen:int) -> ints =
  let found = r(s, 759) in
  (found >= 0 || i >= vlen) ? s :
  r(s, 608 + i) == 44 ? w(s, 759, i) : s;

fn __l_hb_cy_post(s:ints, cx:int) -> ints =
  let ok = r(s, 757) in
  let cy = r(s, 758) in
  ok == 0 ? fail_st(s, err_hb_syntax()) :
  (cx > max_hb_ms() || cy > max_hb_ms()) ? fail_st(s, err_hb_bound()) :
  w(w(w(s, 734, 1), 735, cx), 736, cy);

fn __l_hb_cx_post(s:ints, vlen:int, cpos:int) -> ints =
  let ok = r(s, 757) in
  let cx = r(s, 758) in
  ok == 0 ? fail_st(s, err_hb_syntax()) :
  __l_hb_cy_post(parse_uint(s, 608 + cpos + 1, vlen - cpos - 1), cx);

fn __l_hb_after_comma(s:ints, vlen:int) -> ints =
  let cpos = r(s, 759) in
  (cpos <= 0 || cpos >= vlen - 1) ? fail_st(s, err_hb_syntax()) :
  __l_hb_cx_post(parse_uint(s, 608, cpos), vlen, cpos);

fn apply_hb(s:ints, vlen:int) -> ints =
  r(s, 734) == 1 ? s :
  __l_hb_after_comma(iterate(__l_find_comma_step, 64, w(s, 759, -1), vlen), vlen);

// --- Record header semantics (first-header-wins) ---
fn __l_record_hdr_tag(s:ints, tag:int, vlen:int) -> ints =
  tag == 1 ? (r(s, 731) == 0 ? w(s, 731, 1) : s) :
  tag == 2 ? (r(s, 729) == 0 ? w(s, 729, 1) : s) :
  tag == 3 ? (r(s, 730) == 0 ? w(s, 730, 1) : s) :
  tag == 4 ? (r(s, 728) == 0 ? w(s, 728, 1) : s) :
  tag == 5 ? apply_cl(s, vlen) :
  tag == 6 ? apply_hb(s, vlen) :
  tag == 7 ? (r(s, 741) == 0 ? w(s, 741, 1) : s) :
  tag == 8 ? (r(s, 742) == 0 ? w(s, 742, 1) : s) :
  tag == 9 ? (r(s, 743) == 0 ? w(s, 743, 1) : s) :
  tag == 10 ? (r(s, 745) == 0 ? w(s, 745, 1) : s) :
  s;

fn __l_commit_after_dup(s:ints, hcount:int, kh:int, klen:int, vlen:int) -> ints =
  let is_dup = r(s, 759) in
  let old_dups = r(s, 726) in
  let new_dups = old_dups + is_dup in
  let tag = hdr_key_tag(s, klen) in
  new_dups > max_dup_count() ? fail_st(s, err_dup_cap()) :
  let s1 = w(w(w(s, 800 + hcount, kh), 725, hcount + 1), 726, new_dups) in
  is_dup == 1 ? s1 : __l_record_hdr_tag(s1, tag, vlen);

fn __l_commit_after_hash(s:ints, hcount:int, klen:int, vlen:int) -> ints =
  let kh = r(s, 758) in
  __l_commit_after_dup(iterate(__l_check_dup_step, 16, w(s, 759, 0), hcount, kh), hcount, kh, klen, vlen);

fn __l_commit_hdr(s:ints, klen:int, vlen:int) -> ints =
  let hcount = r(s, 725) in
  hcount >= max_hdr_count() ? fail_st(s, err_hdr_cap()) :
  __l_commit_after_hash(iterate(__l_khash_step, 32, w(s, 758, 17), klen), hcount, klen, vlen);

fn __l_after_val_unesc(s:ints, klen:int) -> ints =
  let ok = r(s, 752) in
  let vlen = r(s, 753) in
  ok == 0 ? fail_st(s, err_escape()) :
  __l_commit_hdr(w(s, 749, vlen), klen, vlen);

fn __l_after_key_unesc(s:ints, sep:int, end_excl:int) -> ints =
  let ok = r(s, 752) in
  let klen = r(s, 753) in
  ok == 0 ? fail_st(s, err_escape()) :
  __l_after_val_unesc(unescape_slice(w(s, 748, klen), sep + 1, end_excl, 608, 95), klen);

fn __l_parse_hdr_kv(s:ints, start:int, end_excl:int, sep:int) -> ints =
  sep <= start ? fail_st(s, sep < 0 ? err_hdr_sep() : err_hdr_key_empty()) :
  __l_after_key_unesc(unescape_slice(s, start, sep, 544, 63), sep, end_excl);

fn __l_after_hdr_kv(s:ints, lf:int) -> ints =
  r(s, 720) == 0 ? s : w(s, 723, lf + 1);

fn __l_after_find_colon(s:ints, start:int, end_excl:int, lf:int) -> ints =
  let sep = r(s, 751) in
  __l_after_hdr_kv(__l_parse_hdr_kv(s, start, end_excl, sep), lf);

fn __l_after_check_cr(s:ints, start:int, end_excl:int, lf:int) -> ints =
  r(s, 720) == 0 ? s :
  __l_after_find_colon(iterate(__l_find_colon_step, 128, w(s, 751, -1), start, end_excl), start, end_excl, lf);

fn __l_parse_one_hdr(s:ints, start:int, lf:int) -> ints =
  let crlf = lf > start && r(s, lf - 1) == 13 ? 1 : 0 in
  let end_excl = crlf == 1 ? lf - 1 : lf in
  __l_after_check_cr(iterate(__l_check_cr_step, 128, s, start, end_excl), start, end_excl, lf);

fn __l_hdr_after_lf(s:ints, start:int) -> ints =
  let lf = r(s, 750) in
  lf < 0 ? fail_st(s, err_trunc()) :
  let crlf = lf > start && r(s, lf - 1) == 13 ? 1 : 0 in
  let end_excl = crlf == 1 ? lf - 1 : lf in
  end_excl == start ? w(w(w(s, 723, lf + 1), 737, lf + 1), 727, 1) :
  __l_parse_one_hdr(s, start, lf);

fn __l_hdr_loop_step(s:ints, i:int) -> ints =
  let done = r(s, 727) in
  let ok = r(s, 720) in
  let start = r(s, 723) in
  let flen = r(s, 724) in
  (done != 0 || ok == 0) ? s :
  __l_hdr_after_lf(find_lf(s, start, flen), start);

// --- Required headers per STOMP 1.2 verb ---
fn check_required_headers(s:ints) -> ints =
  let v = r(s, 722) in
  (v == v_connect() || v == v_stomp()) && (r(s, 728) == 0 || r(s, 729) == 0) ? fail_st(s, err_req_header()) :
  v == v_send() && r(s, 730) == 0 ? fail_st(s, err_req_header()) :
  v == v_subscribe() && (r(s, 730) == 0 || r(s, 731) == 0) ? fail_st(s, err_req_header()) :
  v == v_unsubscribe() && r(s, 731) == 0 ? fail_st(s, err_req_header()) :
  (v == v_ack() || v == v_nack()) && r(s, 731) == 0 ? fail_st(s, err_req_header()) :
  v == v_message() && (r(s, 730) == 0 || r(s, 742) == 0 || r(s, 743) == 0) ? fail_st(s, err_req_header()) :
  v == v_receipt() && r(s, 741) == 0 ? fail_st(s, err_req_header()) :
  v == v_connected() && r(s, 745) == 0 ? fail_st(s, err_req_header()) :
  s;

// --- Body & trailing NUL framing ---
fn __l_find_nul_step(s:ints, i:int, start:int, flen:int) -> ints =
  let found = r(s, 750) in
  let pos = start + i in
  (found >= 0 || pos >= flen) ? s :
  r(s, pos) == 0 ? w(s, 750, pos) : s;

fn check_body_with_cl(s:ints, boff:int, flen:int, cl:int) -> ints =
  boff + cl >= flen ? fail_st(s, err_cl_mismatch()) :
  r(s, boff + cl) != 0 ? fail_st(s, err_nul_missing()) :
  boff + cl + 1 != flen ? fail_st(s, err_extra_bytes()) :
  w(s, 738, cl);

fn __l_body_no_cl_post(s:ints, boff:int, flen:int) -> ints =
  let npos = r(s, 750) in
  npos < 0 ? fail_st(s, err_nul_missing()) :
  npos + 1 != flen ? fail_st(s, err_extra_bytes()) :
  w(s, 738, npos - boff);

fn check_body_no_cl(s:ints, boff:int, flen:int) -> ints =
  __l_body_no_cl_post(iterate(__l_find_nul_step, 260, w(s, 750, -1), boff, flen), boff, flen);

fn check_body(s:ints) -> ints =
  let boff = r(s, 737) in
  let flen = r(s, 724) in
  let has_cl = r(s, 732) in
  let cl = r(s, 733) in
  has_cl == 1 ? check_body_with_cl(s, boff, flen, cl) :
  check_body_no_cl(s, boff, flen);

// --- Verb line parser (single-use linear helpers) ---
fn __l_after_req_hdrs(s:ints) -> ints =
  r(s, 720) == 0 ? s : check_body(s);

fn __l_after_hdr_loop(s:ints) -> ints =
  r(s, 720) == 0 ? s :
  r(s, 727) == 0 ? fail_st(s, err_hdr_cap()) :
  __l_after_req_hdrs(check_required_headers(s));

fn __l_after_verb_cr(s:ints, vlen:int, lf:int, crlf:int) -> ints =
  let ok = r(s, 720) in
  let vid = match_verb(s, 0, vlen) in
  ok == 0 ? s :
  vid == 0 ? fail_st(s, err_verb()) :
  __l_after_hdr_loop(iterate(__l_hdr_loop_step, 18, w(w(w(s, 722, vid), 723, lf + 1), 739, crlf)));

fn __l_parse_verb_line(s:ints) -> ints =
  let lf = r(s, 750) in
  let crlf = lf > 0 && r(s, lf - 1) == 13 ? 1 : 0 in
  let vlen = crlf == 1 ? lf - 1 : lf in
  lf < 0 ? fail_st(s, err_trunc()) :
  __l_after_verb_cr(iterate(__l_check_cr_step, 32, s, 0, vlen), vlen, lf, crlf);

fn parse_stomp_frame(s:ints, flen:int) -> ints =
  let s1 = w(w(clr_range(s, 512, 320), 720, 1), 724, flen) in
  flen < 3 ? fail_st(s1, err_trunc()) :
  __l_parse_verb_line(find_lf(s1, 0, flen));

fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok);

fn p01(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 97), 9, 99), 10, 99), 11, 101), 12, 112), 13, 116), 14, 45), 15, 118) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 101), 17, 114), 18, 115), 19, 105), 20, 111), 21, 110), 22, 58), 23, 49) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 46), 25, 50), 26, 10), 27, 104), 28, 111), 29, 115), 30, 116), 31, 58) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 98), 33, 114), 34, 111), 35, 107), 36, 101), 37, 114), 38, 10), 39, 10) in
  let s6 = w(s5, 40, 0) in
  let a = parse_stomp_frame(s6, 41) in
  rec(a, 1, (r(a,720)==1 && r(a,722)==1 && r(a,728)==1 && r(a,729)==1) ? 1 : 0);

fn p02(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 84), 2, 79), 3, 77), 4, 80), 5, 10), 6, 97), 7, 99) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 99), 9, 101), 10, 112), 11, 116), 12, 45), 13, 118), 14, 101), 15, 114) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 115), 17, 105), 18, 111), 19, 110), 20, 58), 21, 49), 22, 46), 23, 50) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 10), 25, 104), 26, 111), 27, 115), 28, 116), 29, 58), 30, 98), 31, 114) in
  let s5 = w(w(w(w(w(w(w(s4, 32, 111), 33, 107), 34, 101), 35, 114), 36, 10), 37, 10), 38, 0) in
  let a = parse_stomp_frame(s5, 39) in
  rec(a, 2, (r(a,720)==1 && r(a,722)==2) ? 1 : 0);

fn p03(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 47), 20, 97), 21, 10), 22, 10), 23, 104) in
  let s4 = w(w(w(w(w(s3, 24, 101), 25, 108), 26, 108), 27, 111), 28, 0) in
  let a = parse_stomp_frame(s4, 29) in
  rec(a, 3, (r(a,720)==1 && r(a,722)==3 && r(a,738)==5) ? 1 : 0);

fn p04(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 85), 2, 66), 3, 83), 4, 67), 5, 82), 6, 73), 7, 66) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 69), 9, 10), 10, 100), 11, 101), 12, 115), 13, 116), 14, 105), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 97), 17, 116), 18, 105), 19, 111), 20, 110), 21, 58), 22, 47), 23, 113) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 47), 25, 97), 26, 10), 27, 105), 28, 100), 29, 58), 30, 48), 31, 10) in
  let s5 = w(w(s4, 32, 10), 33, 0) in
  let a = parse_stomp_frame(s5, 34) in
  rec(a, 4, (r(a,720)==1 && r(a,722)==4 && r(a,730)==1 && r(a,731)==1) ? 1 : 0);

fn p05(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 85), 1, 78), 2, 83), 3, 85), 4, 66), 5, 83), 6, 67), 7, 82) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 73), 9, 66), 10, 69), 11, 10), 12, 105), 13, 100), 14, 58), 15, 48) in
  let s3 = w(w(w(s2, 16, 10), 17, 10), 18, 0) in
  let a = parse_stomp_frame(s3, 19) in
  rec(a, 5, (r(a,720)==1 && r(a,722)==5) ? 1 : 0);

fn p06(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 65), 1, 67), 2, 75), 3, 10), 4, 105), 5, 100), 6, 58), 7, 109) in
  let s2 = w(w(w(w(s1, 8, 49), 9, 10), 10, 10), 11, 0) in
  let a = parse_stomp_frame(s2, 12) in
  rec(a, 6, (r(a,720)==1 && r(a,722)==6) ? 1 : 0);

fn p07(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 78), 1, 65), 2, 67), 3, 75), 4, 10), 5, 105), 6, 100), 7, 58) in
  let s2 = w(w(w(w(w(s1, 8, 109), 9, 49), 10, 10), 11, 10), 12, 0) in
  let a = parse_stomp_frame(s2, 13) in
  rec(a, 7, (r(a,720)==1 && r(a,722)==7) ? 1 : 0);

fn p08(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 68), 1, 73), 2, 83), 3, 67), 4, 79), 5, 78), 6, 78), 7, 69) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 67), 9, 84), 10, 10), 11, 114), 12, 101), 13, 99), 14, 101), 15, 105) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 112), 17, 116), 18, 58), 19, 114), 20, 49), 21, 10), 22, 10), 23, 0) in
  let a = parse_stomp_frame(s3, 24) in
  rec(a, 8, (r(a,720)==1 && r(a,722)==8 && r(a,741)==1) ? 1 : 0);

fn p09(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 77), 1, 69), 2, 83), 3, 83), 4, 65), 5, 71), 6, 69), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 100), 9, 101), 10, 115), 11, 116), 12, 105), 13, 110), 14, 97), 15, 116) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 105), 17, 111), 18, 110), 19, 58), 20, 47), 21, 113), 22, 47), 23, 97) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 10), 25, 109), 26, 101), 27, 115), 28, 115), 29, 97), 30, 103), 31, 101) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 45), 33, 105), 34, 100), 35, 58), 36, 49), 37, 10), 38, 115), 39, 117) in
  let s6 = w(w(w(w(w(w(w(w(s5, 40, 98), 41, 115), 42, 99), 43, 114), 44, 105), 45, 112), 46, 116), 47, 105) in
  let s7 = w(w(w(w(w(w(w(w(s6, 48, 111), 49, 110), 50, 58), 51, 48), 52, 10), 53, 10), 54, 104), 55, 105) in
  let s8 = w(s7, 56, 0) in
  let a = parse_stomp_frame(s8, 57) in
  rec(a, 9, (r(a,720)==1 && r(a,722)==9 && r(a,738)==2) ? 1 : 0);

fn p10(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 82), 1, 69), 2, 67), 3, 69), 4, 73), 5, 80), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 114), 9, 101), 10, 99), 11, 101), 12, 105), 13, 112), 14, 116), 15, 58) in
  let s3 = w(w(w(w(w(s2, 16, 114), 17, 49), 18, 10), 19, 10), 20, 0) in
  let a = parse_stomp_frame(s3, 21) in
  rec(a, 10, (r(a,720)==1 && r(a,722)==10) ? 1 : 0);

fn p11(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 69), 1, 82), 2, 82), 3, 79), 4, 82), 5, 10), 6, 10), 7, 98) in
  let s2 = w(w(w(w(s1, 8, 111), 9, 111), 10, 109), 11, 0) in
  let a = parse_stomp_frame(s2, 12) in
  rec(a, 11, (r(a,720)==1 && r(a,722)==11 && r(a,738)==4) ? 1 : 0);

fn p12(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 69) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 68), 9, 10), 10, 118), 11, 101), 12, 114), 13, 115), 14, 105), 15, 111) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 110), 17, 58), 18, 49), 19, 46), 20, 50), 21, 10), 22, 10), 23, 0) in
  let a = parse_stomp_frame(s3, 24) in
  rec(a, 12, (r(a,720)==1 && r(a,722)==12 && r(a,745)==1) ? 1 : 0);

fn p13(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 13) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 10), 9, 97), 10, 99), 11, 99), 12, 101), 13, 112), 14, 116), 15, 45) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 118), 17, 101), 18, 114), 19, 115), 20, 105), 21, 111), 22, 110), 23, 58) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 49), 25, 46), 26, 50), 27, 13), 28, 10), 29, 104), 30, 111), 31, 115) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 58), 34, 98), 35, 13), 36, 10), 37, 13), 38, 10), 39, 0) in
  let a = parse_stomp_frame(s5, 40) in
  rec(a, 13, (r(a,720)==1 && r(a,739)==1) ? 1 : 0);

fn p14(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 13), 5, 10), 6, 100), 7, 101) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 115), 9, 116), 10, 105), 11, 110), 12, 97), 13, 116), 14, 105), 15, 111) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 110), 17, 58), 18, 47), 19, 113), 20, 47), 21, 49), 22, 13), 23, 10) in
  let s4 = w(w(w(w(w(s3, 24, 13), 25, 10), 26, 111), 27, 107), 28, 0) in
  let a = parse_stomp_frame(s4, 29) in
  rec(a, 14, (r(a,720)==1 && r(a,738)==2) ? 1 : 0);

fn p15(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 13), 3, 78), 4, 68), 5, 10), 6, 100), 7, 101) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 115), 9, 116), 10, 105), 11, 110), 12, 97), 13, 116), 14, 105), 15, 111) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 110), 17, 58), 18, 47), 19, 113), 20, 47), 21, 49), 22, 10), 23, 10) in
  let s4 = w(s3, 24, 0) in
  let a = parse_stomp_frame(s4, 25) in
  rec(a, 15, (r(a,720)==0 && r(a,721)==3) ? 1 : 0);

fn p16(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(s0, 0, 71), 1, 69), 2, 84), 3, 10), 4, 10), 5, 0) in
  let a = parse_stomp_frame(s1, 6) in
  rec(a, 16, (r(a,720)==0 && r(a,721)==2) ? 1 : 0);

fn p17(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 99), 1, 111), 2, 110), 3, 110), 4, 101), 5, 99), 6, 116), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 97), 9, 99), 10, 99), 11, 101), 12, 112), 13, 116), 14, 45), 15, 118) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 101), 17, 114), 18, 115), 19, 105), 20, 111), 21, 110), 22, 58), 23, 49) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 46), 25, 50), 26, 10), 27, 104), 28, 111), 29, 115), 30, 116), 31, 58) in
  let s5 = w(w(w(w(s4, 32, 98), 33, 10), 34, 10), 35, 0) in
  let a = parse_stomp_frame(s5, 36) in
  rec(a, 17, (r(a,720)==0 && r(a,721)==2) ? 1 : 0);

fn p18(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 88) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 10), 9, 97), 10, 99), 11, 99), 12, 101), 13, 112), 14, 116), 15, 45) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 118), 17, 101), 18, 114), 19, 115), 20, 105), 21, 111), 22, 110), 23, 58) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 49), 25, 46), 26, 50), 27, 10), 28, 104), 29, 111), 30, 115), 31, 116) in
  let s5 = w(w(w(w(w(s4, 32, 58), 33, 98), 34, 10), 35, 10), 36, 0) in
  let a = parse_stomp_frame(s5, 37) in
  rec(a, 18, (r(a,720)==0 && r(a,721)==2) ? 1 : 0);

fn p19(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 47), 20, 97), 21, 92), 22, 99), 23, 98) in
  let s4 = w(w(w(s3, 24, 10), 25, 10), 26, 0) in
  let a = parse_stomp_frame(s4, 27) in
  rec(a, 19, (r(a,720)==1 && r(a,746)==1) ? 1 : 0);

fn p20(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 47), 20, 97), 21, 92), 22, 92), 23, 98) in
  let s4 = w(w(w(s3, 24, 10), 25, 10), 26, 0) in
  let a = parse_stomp_frame(s4, 27) in
  rec(a, 20, (r(a,720)==1 && r(a,746)==1) ? 1 : 0);

fn p21(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 47), 20, 97), 21, 92), 22, 110), 23, 98) in
  let s4 = w(w(w(w(w(w(s3, 24, 92), 25, 114), 26, 99), 27, 10), 28, 10), 29, 0) in
  let a = parse_stomp_frame(s4, 30) in
  rec(a, 21, (r(a,720)==1 && r(a,746)==2) ? 1 : 0);

fn p22(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 47), 20, 97), 21, 92), 22, 116), 23, 98) in
  let s4 = w(w(w(s3, 24, 10), 25, 10), 26, 0) in
  let a = parse_stomp_frame(s4, 27) in
  rec(a, 22, (r(a,720)==0 && r(a,721)==6) ? 1 : 0);

fn p23(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 47), 20, 97), 21, 92), 22, 10), 23, 10) in
  let s4 = w(s3, 24, 0) in
  let a = parse_stomp_frame(s4, 25) in
  rec(a, 23, (r(a,720)==0 && r(a,721)==6) ? 1 : 0);

fn p24(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 98), 6, 97), 7, 100) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 107), 9, 101), 10, 121), 11, 92), 12, 120), 13, 58), 14, 118), 15, 97) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 108), 17, 10), 18, 100), 19, 101), 20, 115), 21, 116), 22, 105), 23, 110) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 97), 25, 116), 26, 105), 27, 111), 28, 110), 29, 58), 30, 47), 31, 113) in
  let s5 = w(w(w(s4, 32, 10), 33, 10), 34, 0) in
  let a = parse_stomp_frame(s5, 35) in
  rec(a, 24, (r(a,720)==0 && r(a,721)==6) ? 1 : 0);

fn p25(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 99), 21, 111), 22, 110), 23, 116) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 101), 25, 110), 26, 116), 27, 45), 28, 108), 29, 101), 30, 110), 31, 103) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 104), 34, 58), 35, 53), 36, 10), 37, 10), 38, 97), 39, 0) in
  let s6 = w(w(w(w(s5, 40, 98), 41, 0), 42, 99), 43, 0) in
  let a = parse_stomp_frame(s6, 44) in
  rec(a, 25, (r(a,720)==1 && r(a,732)==1 && r(a,733)==5 && r(a,738)==5) ? 1 : 0);

fn p26(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 99), 21, 111), 22, 110), 23, 116) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 101), 25, 110), 26, 116), 27, 45), 28, 108), 29, 101), 30, 110), 31, 103) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 104), 34, 58), 35, 49), 36, 48), 37, 10), 38, 10), 39, 97) in
  let s6 = w(w(w(s5, 40, 98), 41, 99), 42, 0) in
  let a = parse_stomp_frame(s6, 43) in
  rec(a, 26, (r(a,720)==0 && r(a,721)==12) ? 1 : 0);

fn p27(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 99), 21, 111), 22, 110), 23, 116) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 101), 25, 110), 26, 116), 27, 45), 28, 108), 29, 101), 30, 110), 31, 103) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 104), 34, 58), 35, 45), 36, 49), 37, 10), 38, 10), 39, 0) in
  let a = parse_stomp_frame(s5, 40) in
  rec(a, 27, (r(a,720)==0 && r(a,721)==10) ? 1 : 0);

fn p28(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 99), 21, 111), 22, 110), 23, 116) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 101), 25, 110), 26, 116), 27, 45), 28, 108), 29, 101), 30, 110), 31, 103) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 104), 34, 58), 35, 57), 36, 57), 37, 57), 38, 10), 39, 10) in
  let s6 = w(s5, 40, 0) in
  let a = parse_stomp_frame(s6, 41) in
  rec(a, 28, (r(a,720)==0 && r(a,721)==11) ? 1 : 0);

fn p29(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 10), 21, 104), 22, 101), 23, 108) in
  let s4 = w(w(s3, 24, 108), 25, 111) in
  let a = parse_stomp_frame(s4, 26) in
  rec(a, 29, (r(a,720)==0 && r(a,721)==13) ? 1 : 0);

fn p30(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 10), 21, 104), 22, 105), 23, 0) in
  let s4 = w(w(w(w(w(s3, 24, 69), 25, 88), 26, 84), 27, 82), 28, 65) in
  let a = parse_stomp_frame(s4, 29) in
  rec(a, 30, (r(a,720)==0 && r(a,721)==18) ? 1 : 0);

fn p31(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 99), 21, 111), 22, 110), 23, 116) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 101), 25, 110), 26, 116), 27, 45), 28, 108), 29, 101), 30, 110), 31, 103) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 104), 34, 58), 35, 49), 36, 50), 37, 120), 38, 10), 39, 10) in
  let s6 = w(s5, 40, 0) in
  let a = parse_stomp_frame(s6, 41) in
  rec(a, 31, (r(a,720)==0 && r(a,721)==9) ? 1 : 0);

fn p32(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 97), 9, 99), 10, 99), 11, 101), 12, 112), 13, 116), 14, 45), 15, 118) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 101), 17, 114), 18, 115), 19, 105), 20, 111), 21, 110), 22, 58), 23, 49) in
  let s4 = w(w(w(w(w(s3, 24, 46), 25, 50), 26, 10), 27, 10), 28, 0) in
  let a = parse_stomp_frame(s4, 29) in
  rec(a, 32, (r(a,720)==0 && r(a,721)==14) ? 1 : 0);

fn p33(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 104), 9, 111), 10, 115), 11, 116), 12, 58), 13, 98), 14, 10), 15, 10) in
  let s3 = w(s2, 16, 0) in
  let a = parse_stomp_frame(s3, 17) in
  rec(a, 33, (r(a,720)==0 && r(a,721)==14) ? 1 : 0);

fn p34(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 10), 6, 104), 7, 105) in
  let s2 = w(s1, 8, 0) in
  let a = parse_stomp_frame(s2, 9) in
  rec(a, 34, (r(a,720)==0 && r(a,721)==14) ? 1 : 0);

fn p35(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 85), 2, 66), 3, 83), 4, 67), 5, 82), 6, 73), 7, 66) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 69), 9, 10), 10, 100), 11, 101), 12, 115), 13, 116), 14, 105), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 97), 17, 116), 18, 105), 19, 111), 20, 110), 21, 58), 22, 47), 23, 113) in
  let s4 = w(w(w(s3, 24, 10), 25, 10), 26, 0) in
  let a = parse_stomp_frame(s4, 27) in
  rec(a, 35, (r(a,720)==0 && r(a,721)==14) ? 1 : 0);

fn p36(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 85), 2, 66), 3, 83), 4, 67), 5, 82), 6, 73), 7, 66) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 69), 9, 10), 10, 105), 11, 100), 12, 58), 13, 48), 14, 10), 15, 10) in
  let s3 = w(s2, 16, 0) in
  let a = parse_stomp_frame(s3, 17) in
  rec(a, 36, (r(a,720)==0 && r(a,721)==14) ? 1 : 0);

fn p37(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 97), 9, 99), 10, 99), 11, 101), 12, 112), 13, 116), 14, 45), 15, 118) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 101), 17, 114), 18, 115), 19, 105), 20, 111), 21, 110), 22, 58), 23, 49) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 46), 25, 50), 26, 10), 27, 104), 28, 111), 29, 115), 30, 116), 31, 58) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 98), 33, 10), 34, 104), 35, 101), 36, 97), 37, 114), 38, 116), 39, 45) in
  let s6 = w(w(w(w(w(w(w(w(s5, 40, 98), 41, 101), 42, 97), 43, 116), 44, 58), 45, 49), 46, 48), 47, 48) in
  let s7 = w(w(w(w(w(w(w(w(s6, 48, 48), 49, 44), 50, 50), 51, 48), 52, 48), 53, 48), 54, 10), 55, 10) in
  let s8 = w(s7, 56, 0) in
  let a = parse_stomp_frame(s8, 57) in
  rec(a, 37, (r(a,720)==1 && r(a,734)==1 && r(a,735)==1000 && r(a,736)==2000) ? 1 : 0);

fn p38(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 97), 9, 99), 10, 99), 11, 101), 12, 112), 13, 116), 14, 45), 15, 118) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 101), 17, 114), 18, 115), 19, 105), 20, 111), 21, 110), 22, 58), 23, 49) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 46), 25, 50), 26, 10), 27, 104), 28, 111), 29, 115), 30, 116), 31, 58) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 98), 33, 10), 34, 104), 35, 101), 36, 97), 37, 114), 38, 116), 39, 45) in
  let s6 = w(w(w(w(w(w(w(w(s5, 40, 98), 41, 101), 42, 97), 43, 116), 44, 58), 45, 49), 46, 48), 47, 48) in
  let s7 = w(w(w(w(s6, 48, 48), 49, 10), 50, 10), 51, 0) in
  let a = parse_stomp_frame(s7, 52) in
  rec(a, 38, (r(a,720)==0 && r(a,721)==15) ? 1 : 0);

fn p39(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 97), 9, 99), 10, 99), 11, 101), 12, 112), 13, 116), 14, 45), 15, 118) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 101), 17, 114), 18, 115), 19, 105), 20, 111), 21, 110), 22, 58), 23, 49) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 46), 25, 50), 26, 10), 27, 104), 28, 111), 29, 115), 30, 116), 31, 58) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 98), 33, 10), 34, 104), 35, 101), 36, 97), 37, 114), 38, 116), 39, 45) in
  let s6 = w(w(w(w(w(w(w(w(s5, 40, 98), 41, 101), 42, 97), 43, 116), 44, 58), 45, 57), 46, 57), 47, 57) in
  let s7 = w(w(w(w(w(w(w(w(s6, 48, 57), 49, 57), 50, 57), 51, 44), 52, 48), 53, 10), 54, 10), 55, 0) in
  let a = parse_stomp_frame(s7, 56) in
  rec(a, 39, (r(a,720)==0 && r(a,721)==16) ? 1 : 0);

fn p40(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 99), 21, 111), 22, 110), 23, 116) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 101), 25, 110), 26, 116), 27, 45), 28, 108), 29, 101), 30, 110), 31, 103) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 116), 33, 104), 34, 58), 35, 50), 36, 10), 37, 99), 38, 111), 39, 110) in
  let s6 = w(w(w(w(w(w(w(w(s5, 40, 116), 41, 101), 42, 110), 43, 116), 44, 45), 45, 108), 46, 101), 47, 110) in
  let s7 = w(w(w(w(w(w(w(w(s6, 48, 103), 49, 116), 50, 104), 51, 58), 52, 57), 53, 57), 54, 10), 55, 10) in
  let s8 = w(w(w(s7, 56, 111), 57, 107), 58, 0) in
  let a = parse_stomp_frame(s8, 59) in
  rec(a, 40, (r(a,720)==1 && r(a,733)==2 && r(a,726)==1) ? 1 : 0);

fn p41(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 10), 20, 120), 21, 58), 22, 49), 23, 10) in
  let s4 = w(w(w(w(w(w(w(w(s3, 24, 120), 25, 58), 26, 50), 27, 10), 28, 120), 29, 58), 30, 51), 31, 10) in
  let s5 = w(w(w(w(w(w(w(w(s4, 32, 120), 33, 58), 34, 52), 35, 10), 36, 120), 37, 58), 38, 53), 39, 10) in
  let s6 = w(w(w(w(w(w(s5, 40, 120), 41, 58), 42, 54), 43, 10), 44, 10), 45, 0) in
  let a = parse_stomp_frame(s6, 46) in
  rec(a, 41, (r(a,720)==0 && r(a,721)==8) ? 1 : 0);

fn p42(s:ints) -> ints =
  let s0 = clr_range(s, 0, 260) in
  let s1 = w(w(w(w(w(w(w(w(s0, 0, 83), 1, 69), 2, 78), 3, 68), 4, 10), 5, 100), 6, 101), 7, 115) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 116), 9, 105), 10, 110), 11, 97), 12, 116), 13, 105), 14, 111), 15, 110) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 58), 17, 47), 18, 113), 19, 13), 20, 120), 21, 58), 22, 49), 23, 10) in
  let s4 = w(w(s3, 24, 10), 25, 0) in
  let a = parse_stomp_frame(s4, 26) in
  rec(a, 42, (r(a,720)==0 && r(a,721)==3) ? 1 : 0);

fn __l_sum_pass(s:ints, i:int) -> ints =
  let old = r(s, 7938) in
  let fl = r(s, 7944 + i) in
  w(s, 7938, old + fl);

fn rb1(s:ints) -> ints = p10(p09(p08(p07(p06(p05(p04(p03(p02(p01(s))))))))));
fn rb2(s:ints) -> ints = p20(p19(p18(p17(p16(p15(p14(p13(p12(p11(s))))))))));
fn rb3(s:ints) -> ints = p30(p29(p28(p27(p26(p25(p24(p23(p22(p21(s))))))))));
fn rb4(s:ints) -> ints = p42(p41(p40(p39(p38(p37(p36(p35(p34(p33(p32(p31(s))))))))))));

fn __l_fin_post(s:ints) -> ints =
  let passed = r(s, 7938) in
  let failed = 42 - passed in
  let status = failed == 0 ? 1 : 0 in
  w(w(w(w(w(w(s,
    7936, status),
    7939, failed),
    7940, 1),
    7941, 1),
    7942, 1),
    7943, magic_stom());

fn finalize(s:ints) -> ints =
  __l_fin_post(iterate(__l_sum_pass, 42, w(w(s, 7937, 42), 7938, 0)));

fn main(s:ints) -> ints = finalize(rb4(rb3(rb2(rb1(s)))));
