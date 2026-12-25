// Standalone Pure-GS Zero-Libc Strict XML Security Guard &
// SAML 2.0 Response/Assertion Verifier (Anti-XSW, XXE, DTD, Depth Bomb)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate + explicit tag stack).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (40)
//   s[16002] = checks_total (40)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = xml_sec_ok (1 = checks 1..14 PASS)
//   s[16005] = saml_pos_ok (1 = checks 15..18 PASS)
//   s[16006] = saml_neg_ok (1 = checks 19..40 PASS)
//   s[16007] = magic (1396788556 = 0x53414D4C "SAML")
//   s[4096..4135] = per-check PASS(1)/FAIL(0) flags (1..40)
//
// Error / Reason codes (s[2] / s[14]):
//   0  = ALLOW / OK
//   1  = MALFORMED_XML
//   2  = DTD_FORBIDDEN (<!DOCTYPE)
//   3  = ENTITY_FORBIDDEN (<!ENTITY)
//   4  = PI_FORBIDDEN (<?...?>)
//   5  = COMMENT_FORBIDDEN (<!--...-->)
//   6  = CDATA_FORBIDDEN (<![CDATA[)
//   7  = DUP_ATTR (duplicate attribute on same element)
//   8  = TAG_MISMATCH (mismatched or unclosed tag)
//   9  = DEPTH_LIMIT (nesting depth > 8)
//   10 = TRAILING_GARBAGE (extra bytes after closing root)
//   11 = ENTITY_REF_FORBIDDEN (&...; reference)
//   12 = BAD_ASSERTION_COUNT (expected exactly 1 Assertion)
//   13 = XSW_WRAPPED_ASSERTION (Assertion not direct child of Response)
//   14 = BAD_SIGNATURE_COUNT (expected exactly 1 Signature inside Assertion)
//   15 = XSW_SIGNATURE_REF_MISMATCH (Signature URI != "#" + Assertion.ID)
//   16 = DUP_ID (duplicate ID attribute across document)
//   17 = ISSUER_MISMATCH
//   18 = AUDIENCE_MISMATCH
//   19 = RECIPIENT_MISMATCH
//   20 = IN_RESPONSE_TO_MISMATCH
//   21 = NOT_YET_VALID (now + skew < NotBefore)
//   22 = EXPIRED (now >= NotOnOrAfter + skew)
//   23 = MISSING_SAML_FIELD

import std/binary

// --- Low-level byte & memory helpers (strict linear single-use s:ints) ---

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn __l_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, b_get(s, src + i));

fn mem_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(__l_copy_step, n, s, src, dst);

fn __l_clear_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  n <= 0 ? s : iterate(__l_clear_step, n, s, base);

fn __l_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  b_get(s, a + i) == b_get(s, b + i) ? s : ints_set(s, 7, 0);

fn mem_eq(s:ints, a:int, alen:int, b:int, blen:int) -> ints =
  alen != blen ? ints_set(s, 7, 0) :
  alen <= 0 ? ints_set(s, 7, 1) :
  iterate(__l_eq_step, alen, ints_set(s, 7, 1), a, b);

fn is_ws(c:int) -> int =
  c == 32 || c == 9 || c == 10 || c == 13 ? 1 : 0;

fn is_name_char(c:int) -> int =
  (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 58 ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 2, code);

// --- Scanner primitives ---

fn __l_ws_step(s:ints, i:int) -> ints =
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? s :
  is_ws(b_get(s, p)) == 1 ? ints_set(s, 0, p + 1) : s;

fn skip_ws(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  iterate(__l_ws_step, 16, s);

fn __l_name_step(s:ints, i:int) -> ints =
  ints_get(s, 6, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? ints_set(s, 6, 1) :
  is_name_char(b_get(s, p)) == 1 ? ints_set(s, 0, p + 1) : ints_set(s, 6, 1);

fn __l_read_name_after(s:ints, start:int) -> ints =
  let n = ints_get(s, 0, 0) - start in
  n <= 0 ? set_err(s, 1) :
  ints_set(ints_set(s, 8, start), 9, n);

fn read_name(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let start = ints_get(s, 0, 0) in
  __l_read_name_after(iterate(__l_name_step, 32, ints_set(s, 6, 0)), start);

fn __l_parse_u_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let c = b_get(s, off + i) in
  c < 48 || c > 57 ? set_err(s, 1) :
  ints_set(s, 41, ints_get(s, 41, 0) * 10 + (c - 48));

fn parse_uint_slice(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  iterate(__l_parse_u_step, len, ints_set(s, 41, 0), off);

// --- Duplicate attribute & document-wide ID checks ---

fn __l_eq_to_dup(s:ints) -> ints =
  ints_get(s, 7, 0) == 1 ? ints_set(s, 11, 1) : s;

fn __l_dup_attr_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 11, 0) != 0 ? s :
  let base = 300 + i * 2 in
  __l_eq_to_dup(mem_eq(s, ints_get(s, base, 0), ints_get(s, base + 1, 0), off, len));

fn __l_rec_attr(s:ints, cnt:int, off:int, len:int) -> ints =
  ints_get(s, 11, 0) != 0 ? set_err(s, 7) :
  cnt >= 8 ? s :
  let base = 300 + cnt * 2 in
  ints_set(ints_set(ints_set(s, base, off), base + 1, len), 10, cnt + 1);

fn check_dup_attr(s:ints, off:int, len:int) -> ints =
  let cnt = ints_get(s, 10, 0) in
  let s0 = ints_set(s, 11, 0) in
  let s1 = cnt <= 0 ? s0 : iterate(__l_dup_attr_step, cnt, s0, off, len) in
  __l_rec_attr(s1, cnt, off, len);

fn __l_dup_id_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 11, 0) != 0 ? s :
  let base = 400 + i * 2 in
  __l_eq_to_dup(mem_eq(s, ints_get(s, base, 0), ints_get(s, base + 1, 0), off, len));

fn __l_rec_id(s:ints, cnt:int, off:int, len:int) -> ints =
  ints_get(s, 11, 0) != 0 ? set_err(s, 16) :
  cnt >= 8 ? s :
  let base = 400 + cnt * 2 in
  ints_set(ints_set(ints_set(s, base, off), base + 1, len), 12, cnt + 1);

fn check_dup_id(s:ints, off:int, len:int) -> ints =
  let cnt = ints_get(s, 12, 0) in
  let s0 = ints_set(s, 11, 0) in
  let s1 = cnt <= 0 ? s0 : iterate(__l_dup_id_step, cnt, s0, off, len) in
  __l_rec_id(s1, cnt, off, len);

// --- Helper: compare slice with fixture constant ---

fn __l_set_reg_if_eq(s:ints, bit:int, val_off:int, val_len:int, off_reg:int, len_reg:int) -> ints =
  ints_get(s, 7, 0) == 1 ?
    ints_set(ints_set(ints_set(s, off_reg, val_off), len_reg, val_len), 35, ints_get(s, 35, 0) | bit) : s;

fn __l_set_ts_if_eq(s:ints, bit:int, val_off:int, val_len:int, ts_reg:int) -> ints =
  ints_get(s, 7, 0) == 1 ?
    __l_commit_ts(parse_uint_slice(s, val_off, val_len), ts_reg, bit) : s;

fn __l_commit_ts(s:ints, ts_reg:int, bit:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_set(ints_set(s, ts_reg, ints_get(s, 41, 0)), 35, ints_get(s, 35, 0) | bit);

fn __l_handle_id_attr(s:ints, voff:int, vlen:int) -> ints =
  ints_get(s, 7, 0) != 1 ? s :
  let s1 = check_dup_id(s, voff, vlen) in
  ints_get(s1, 2, 0) != 0 ? s1 :
  ints_get(s1, 19, 0) == 1 && ints_get(s1, 4, 0) == 2 ?
    ints_set(ints_set(ints_set(s1, 21, voff), 22, vlen), 35, ints_get(s1, 35, 0) | 64) : s1;

fn __l_handle_id_after(s:ints, voff:int, vlen:int) -> ints =
  ints_get(s, 7, 0) != 1 ? s :
  __l_handle_id_rec(check_dup_id(s, voff, vlen), voff, vlen);

fn __l_handle_id_rec(s:ints, voff:int, vlen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 19, 0) == 1 && ints_get(s, 4, 0) == 2 ?
    ints_set(ints_set(ints_set(s, 21, voff), 22, vlen), 35, ints_get(s, 35, 0) | 64) : s;

fn __l_handle_uri_after(s:ints, voff:int, vlen:int) -> ints =
  ints_get(s, 7, 0) == 1 && ints_get(s, 20, 0) == 1 ?
    ints_set(ints_set(ints_set(s, 23, voff), 24, vlen), 35, ints_get(s, 35, 0) | 128) : s;

// Constant string offsets in s[1024..1535]:
// 1024:"ID"(2)  1032:"URI"(3)  1040:"Recipient"(9)  1056:"InResponseTo"(12)
// 1072:"NotBefore"(9)  1088:"NotOnOrAfter"(12)
// 1104:"Response"(8)  1120:"Assertion"(9)  1136:"Signature"(9)
// 1152:"Issuer"(6)  1160:"Audience"(8)
// 1176:"https://idp.gs.local"(20)
// 1200:"https://sp.gs.local"(19)
// 1224:"https://sp.gs.local/acs"(23)
// 1256:"req-1001"(8)

fn __l_rec_saml_attr_rest(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let s2 = __l_handle_uri_after(mem_eq(s, noff, nlen, 1032, 3), voff, vlen) in
  let s3 = __l_set_reg_if_eq(mem_eq(s2, noff, nlen, 1040, 9), 4, voff, vlen, 29, 30) in
  let s4 = __l_set_reg_if_eq(mem_eq(s3, noff, nlen, 1056, 12), 8, voff, vlen, 31, 32) in
  let s5 = __l_set_ts_if_eq(mem_eq(s4, noff, nlen, 1072, 9), 16, voff, vlen, 33) in
  __l_set_ts_if_eq(mem_eq(s5, noff, nlen, 1088, 12), 32, voff, vlen, 34);

fn record_saml_attr(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  __l_rec_saml_attr_rest(__l_handle_id_after(mem_eq(s, noff, nlen, 1024, 2), voff, vlen), noff, nlen, voff, vlen);

// --- Attribute parsing loop ---

fn __l_scan_q_step(s:ints, i:int) -> ints =
  ints_get(s, 6, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? ints_set(set_err(s, 1), 6, 1) :
  let c = b_get(s, p) in
  c == 34 ? ints_set(ints_set(s, 0, p + 1), 6, 1) :
  c == 38 ? ints_set(set_err(s, 11), 6, 1) :
  c == 60 ? ints_set(set_err(s, 1), 6, 1) :
  ints_set(s, 0, p + 1);

fn __l_after_attr_val(s:ints, vstart:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let vlen = (ints_get(s, 0, 0) - 1) - vstart in
  let noff = ints_get(s, 42, 0) in
  let nlen = ints_get(s, 43, 0) in
  record_saml_attr(s, noff, nlen, vstart, vlen);

fn __l_after_attr_eq(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e || b_get(s, p) != 34 ? set_err(s, 1) :
  let vstart = p + 1 in
  __l_after_attr_val(iterate(__l_scan_q_step, 64, ints_set(ints_set(s, 0, vstart), 6, 0)), vstart);

fn __l_after_attr_name(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let noff = ints_get(s, 8, 0) in
  let nlen = ints_get(s, 9, 0) in
  let s1 = ints_set(ints_set(s, 42, noff), 43, nlen) in
  __l_after_attr_dup(check_dup_attr(s1, noff, nlen));

fn __l_after_attr_dup(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let s1 = skip_ws(s) in
  __l_after_eq_char(s1);

fn __l_after_eq_char(s:ints) -> ints =
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e || b_get(s, p) != 61 ? set_err(s, 1) :
  __l_after_attr_eq(skip_ws(ints_set(s, 0, p + 1)));

fn __l_attr_step(s:ints, i:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 46, 0) != 0 ? s :
  __l_attr_body(skip_ws(s));

fn __l_attr_body(s:ints) -> ints =
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? set_err(s, 1) :
  let c = b_get(s, p) in
  c == 62 ? ints_set(ints_set(ints_set(s, 0, p + 1), 40, 0), 46, 1) :
  c == 47 ?
    (p + 1 < e && b_get(s, p + 1) == 62 ?
      ints_set(ints_set(ints_set(s, 0, p + 2), 40, 1), 46, 1) : set_err(s, 1)) :
  __l_after_attr_name(read_name(s));

// --- Element open / close handlers ---

fn __l_on_open_assertion(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? s :
  let d = ints_get(s, 4, 0) in
  d != 1 ? set_err(s, 13) :
  ints_set(ints_set(s, 17, ints_get(s, 17, 0) + 1), 19, 1);

fn __l_on_open_signature(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? s :
  let d = ints_get(s, 4, 0) in
  ints_get(s, 19, 0) == 1 && d == 2 ?
    ints_set(ints_set(s, 18, ints_get(s, 18, 0) + 1), 20, 1) :
  ints_set(s, 18, ints_get(s, 18, 0) + 1);

fn __l_push_tag_rest(s:ints, d:int, noff:int, nlen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let s2 = __l_on_open_signature(mem_eq(s, noff, nlen, 1136, 9)) in
  let base = 200 + d * 2 in
  ints_set(ints_set(ints_set(s2, base, noff), base + 1, nlen), 4, d + 1);

fn __l_push_tag(s:ints, noff:int, nlen:int) -> ints =
  let d = ints_get(s, 4, 0) in
  d >= 8 ? set_err(s, 9) :
  __l_push_tag_rest(__l_on_open_assertion(mem_eq(s, noff, nlen, 1120, 9)), d, noff, nlen);

fn __l_after_open_attrs(s:ints, noff:int, nlen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 46, 0) == 0 ? set_err(s, 1) :
  ints_get(s, 40, 0) == 1 ?
    __l_pop_self_close(s) : s;

fn __l_pop_self_close(s:ints) -> ints =
  let d = ints_get(s, 4, 0) in
  d <= 0 ? set_err(s, 8) :
  let nd = d - 1 in
  let s1 = ints_set(s, 4, nd) in
  let s2 = nd == 1 ? ints_set(s1, 19, 0) : s1 in
  nd == 2 ? ints_set(s2, 20, 0) : s2;

fn __l_open_tag_attrs(s:ints, noff:int, nlen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  __l_after_open_attrs(iterate(__l_attr_step, 10, ints_set(ints_set(s, 46, 0), 40, 0)), noff, nlen);

fn __l_open_tag_after_name(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let noff = ints_get(s, 8, 0) in
  let nlen = ints_get(s, 9, 0) in
  __l_open_tag_attrs(__l_push_tag(ints_set(ints_set(s, 5, 1), 10, 0), noff, nlen), noff, nlen);

fn __l_check_close_match(s:ints, nd:int) -> ints =
  ints_get(s, 7, 0) != 1 ? set_err(s, 8) :
  let s1 = ints_set(s, 4, nd) in
  let s2 = nd == 1 ? ints_set(s1, 19, 0) : s1 in
  let s3 = nd == 2 ? ints_set(s2, 20, 0) : s2 in
  skip_ws(s3);

fn __l_close_after_ws(s:ints, nd:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e || b_get(s, p) != 62 ? set_err(s, 1) : ints_set(s, 0, p + 1);

fn __l_close_tag_after_name(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let d = ints_get(s, 4, 0) in
  d <= 0 ? set_err(s, 8) :
  let nd = d - 1 in
  let base = 200 + nd * 2 in
  let noff = ints_get(s, 8, 0) in
  let nlen = ints_get(s, 9, 0) in
  __l_close_after_ws(__l_check_close_match(mem_eq(s, ints_get(s, base, 0), ints_get(s, base + 1, 0), noff, nlen), nd), nd);

// --- Text content capture (checks Issuer / Audience exact values & forbids & / <) ---

fn __l_text_step(s:ints, i:int) -> ints =
  ints_get(s, 6, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? ints_set(s, 6, 1) :
  let c = b_get(s, p) in
  c == 60 ? ints_set(s, 6, 1) :
  c == 38 ? ints_set(set_err(s, 11), 6, 1) :
  ints_set(s, 0, p + 1);

fn __l_capture_text(s:ints, tstart:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let tlen = ints_get(s, 0, 0) - tstart in
  tlen <= 0 ? s :
  let d = ints_get(s, 4, 0) in
  d <= 0 ? set_err(s, 10) :
  let base = 200 + (d - 1) * 2 in
  let noff = ints_get(s, base, 0) in
  let nlen = ints_get(s, base + 1, 0) in
  let s1 = __l_set_reg_if_eq(mem_eq(s, noff, nlen, 1152, 6), 1, tstart, tlen, 25, 26) in
  __l_set_reg_if_eq(mem_eq(s1, noff, nlen, 1160, 8), 2, tstart, tlen, 27, 28);

// --- Bang / PI detection: <!DOCTYPE, <!ENTITY, <!--, <![CDATA[, <? ---

fn __l_check_bang(s:ints, p:int, e:int) -> ints =
  p + 2 < e && b_get(s, p + 1) == 45 && b_get(s, p + 2) == 45 ? set_err(s, 5) :
  p + 7 < e && b_get(s, p + 1) == 68 && b_get(s, p + 2) == 79 && b_get(s, p + 3) == 67 ? set_err(s, 2) :
  p + 6 < e && b_get(s, p + 1) == 69 && b_get(s, p + 2) == 78 && b_get(s, p + 3) == 84 ? set_err(s, 3) :
  p + 7 < e && b_get(s, p + 1) == 91 && b_get(s, p + 2) == 67 && b_get(s, p + 3) == 68 ? set_err(s, 6) :
  set_err(s, 1);

fn __l_xml_token(s:ints, i:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? s :
  let c = b_get(s, p) in
  c == 60 ?
    (p + 1 >= e ? set_err(s, 1) :
     let n = b_get(s, p + 1) in
     n == 63 ? set_err(s, 4) :
     n == 33 ? __l_check_bang(s, p + 1, e) :
     n == 47 ? __l_close_tag_after_name(read_name(ints_set(s, 0, p + 2))) :
     ints_get(s, 5, 0) == 1 && ints_get(s, 4, 0) == 0 ? set_err(s, 10) :
     __l_open_tag_after_name(read_name(ints_set(s, 0, p + 1)))) :
  ints_get(s, 4, 0) == 0 ?
    (is_ws(c) == 1 ? ints_set(s, 0, p + 1) : set_err(s, 10)) :
    __l_capture_text(iterate(__l_text_step, 64, ints_set(s, 6, 0)), p);

fn __l_xml_finish(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 5, 0) != 1 ? set_err(s, 1) :
  ints_get(s, 4, 0) != 0 ? set_err(s, 8) :
  ints_get(s, 0, 0) != ints_get(s, 1, 0) ? set_err(s, 10) : s;

// --- SAML 2.0 Policy Verification (fail-closed) ---

fn pol_deny(s:ints, r:int) -> ints =
  ints_set(ints_set(s, 13, 0), 14, r);

fn __l_eq_deny(s:ints, r:int) -> ints =
  ints_get(s, 7, 0) != 1 ? pol_deny(s, r) : s;

fn pol_saml_checks(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? pol_deny(s, ints_get(s, 2, 0)) :
  ints_get(s, 17, 0) != 1 ? pol_deny(s, 12) :
  ints_get(s, 18, 0) != 1 ? pol_deny(s, 14) :
  ints_get(s, 35, 0) != 255 ? pol_deny(s, 23) :
  __l_pol_sig_uri(s);

fn __l_pol_sig_uri(s:ints) -> ints =
  let uoff = ints_get(s, 23, 0) in
  let ulen = ints_get(s, 24, 0) in
  ulen < 2 || b_get(s, uoff) != 35 ? pol_deny(s, 15) :
  __l_pol_after_uri(mem_eq(s, uoff + 1, ulen - 1, ints_get(s, 21, 0), ints_get(s, 22, 0)));

fn __l_pol_after_uri(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? pol_deny(s, 15) :
  __l_pol_after_iss(mem_eq(s, ints_get(s, 25, 0), ints_get(s, 26, 0), 1176, 20));

fn __l_pol_after_iss(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? pol_deny(s, 17) :
  __l_pol_after_aud(mem_eq(s, ints_get(s, 27, 0), ints_get(s, 28, 0), 1200, 19));

fn __l_pol_after_aud(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? pol_deny(s, 18) :
  __l_pol_after_rec(mem_eq(s, ints_get(s, 29, 0), ints_get(s, 30, 0), 1224, 23));

fn __l_pol_after_rec(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? pol_deny(s, 19) :
  __l_pol_after_irt(mem_eq(s, ints_get(s, 31, 0), ints_get(s, 32, 0), 1256, 8));

fn __l_pol_after_irt(s:ints) -> ints =
  ints_get(s, 7, 0) != 1 ? pol_deny(s, 20) :
  let now = ints_get(s, 15, 0) in
  let skew = ints_get(s, 16, 0) in
  let nbf = ints_get(s, 33, 0) in
  let noa = ints_get(s, 34, 0) in
  now + skew < nbf ? pol_deny(s, 21) :
  now >= noa + skew ? pol_deny(s, 22) : s;

fn saml_verify(s:ints, buf:int, len:int, now_ts:int, skew:int) -> ints =
  let s0 = mem_clear(s, 0, 47) in
  let s1 = ints_set(ints_set(s0, 0, buf), 1, buf + len) in
  let s2 = ints_set(ints_set(s1, 13, 1), 14, 0) in
  let s3 = ints_set(ints_set(s2, 15, now_ts), 16, skew) in
  pol_saml_checks(__l_xml_finish(iterate(__l_xml_token, 64, s3)));

// --- XML builder helpers (writes at s[3]) ---

fn w_b(s:ints, b:int) -> ints =
  let p = ints_get(s, 3, 0) in
  ints_set(ints_set(s, p, b & 255), 3, p + 1);

fn w_raw(s:ints, src:int, len:int) -> ints =
  let p = ints_get(s, 3, 0) in
  ints_set(mem_copy(s, src, p, len), 3, p + len);

fn w_tag_open(s:ints, name_off:int, name_len:int) -> ints =
  w_raw(w_b(s, 60), name_off, name_len);

fn w_tag_end(s:ints) -> ints = w_b(s, 62);
fn w_tag_sc(s:ints) -> ints = w_b(w_b(s, 47), 62);

fn w_tag_close(s:ints, name_off:int, name_len:int) -> ints =
  w_b(w_raw(w_b(w_b(s, 60), 47), name_off, name_len), 62);

fn w_attr(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  w_b(w_raw(w_b(w_b(w_raw(w_b(s, 32), noff, nlen), 61), 34), voff, vlen), 34);

fn w_elem_text(s:ints, noff:int, nlen:int, voff:int, vlen:int) -> ints =
  w_tag_close(w_raw(w_tag_end(w_tag_open(s, noff, nlen)), voff, vlen), noff, nlen);

// --- Fixture Strings ---

fn init_consts(s:ints) -> ints =
  // "ID"(2) at 1024
  let s1 = ints_set(ints_set(s, 1024, 73), 1025, 68) in
  // "URI"(3) at 1032
  let s2 = ints_set(ints_set(ints_set(s1, 1032, 85), 1033, 82), 1034, 73) in
  // "Recipient"(9) at 1040
  let s3 = ints_set(ints_set(ints_set(ints_set(ints_set(s2, 1040, 82), 1041, 101), 1042, 99), 1043, 105), 1044, 112) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, 1045, 105), 1046, 101), 1047, 110), 1048, 116) in
  // "InResponseTo"(12) at 1056
  let s5 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s4, 1056, 73), 1057, 110), 1058, 82), 1059, 101), 1060, 115), 1061, 112) in
  let s6 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s5, 1062, 111), 1063, 110), 1064, 115), 1065, 101), 1066, 84), 1067, 111) in
  // "NotBefore"(9) at 1072
  let s7 = ints_set(ints_set(ints_set(ints_set(ints_set(s6, 1072, 78), 1073, 111), 1074, 116), 1075, 66), 1076, 101) in
  let s8 = ints_set(ints_set(ints_set(ints_set(s7, 1077, 102), 1078, 111), 1079, 114), 1080, 101) in
  // "NotOnOrAfter"(12) at 1088
  let s9 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s8, 1088, 78), 1089, 111), 1090, 116), 1091, 79), 1092, 110), 1093, 79) in
  let s10 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s9, 1094, 114), 1095, 65), 1096, 102), 1097, 116), 1098, 101), 1099, 114) in
  // "Response"(8) at 1104
  let s11 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s10, 1104, 82), 1105, 101), 1106, 115), 1107, 112), 1108, 111), 1109, 110), 1110, 115), 1111, 101) in
  // "Assertion"(9) at 1120
  let s12 = ints_set(ints_set(ints_set(ints_set(ints_set(s11, 1120, 65), 1121, 115), 1122, 115), 1123, 101), 1124, 114) in
  let s13 = ints_set(ints_set(ints_set(ints_set(s12, 1125, 116), 1126, 105), 1127, 111), 1128, 110) in
  // "Signature"(9) at 1136
  let s14 = ints_set(ints_set(ints_set(ints_set(ints_set(s13, 1136, 83), 1137, 105), 1138, 103), 1139, 110), 1140, 97) in
  let s15 = ints_set(ints_set(ints_set(ints_set(s14, 1141, 116), 1142, 117), 1143, 114), 1144, 101) in
  // "Issuer"(6) at 1152
  let s16 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s15, 1152, 73), 1153, 115), 1154, 115), 1155, 117), 1156, 101), 1157, 114) in
  // "Audience"(8) at 1160
  let s17 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s16, 1160, 65), 1161, 117), 1162, 100), 1163, 105), 1164, 101), 1165, 110), 1166, 99), 1167, 101) in
  init_urls(s17);

fn init_urls(s:ints) -> ints =
  // "https://idp.gs.local"(20) at 1176
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 1176, 104), 1177, 116), 1178, 116), 1179, 112), 1180, 115) in
  let s2 = ints_set(ints_set(ints_set(ints_set(ints_set(s1, 1181, 58), 1182, 47), 1183, 47), 1184, 105), 1185, 100) in
  let s3 = ints_set(ints_set(ints_set(ints_set(ints_set(s2, 1186, 112), 1187, 46), 1188, 103), 1189, 115), 1190, 46) in
  let s4 = ints_set(ints_set(ints_set(ints_set(ints_set(s3, 1191, 108), 1192, 111), 1193, 99), 1194, 97), 1195, 108) in
  // "https://sp.gs.local"(19) at 1200
  let s5 = mem_copy(s4, 1176, 1200, 8) in
  let s6 = ints_set(ints_set(ints_set(s5, 1208, 115), 1209, 112), 1210, 46) in
  let s7 = mem_copy(s6, 1188, 1211, 8) in
  // "https://sp.gs.local/acs"(23) at 1224
  let s8 = mem_copy(s7, 1200, 1224, 19) in
  let s9 = ints_set(ints_set(ints_set(ints_set(s8, 1243, 47), 1244, 97), 1245, 99), 1246, 115) in
  // "req-1001"(8) at 1256
  let s10 = ints_set(ints_set(ints_set(ints_set(s9, 1256, 114), 1257, 101), 1258, 113), 1259, 45) in
  let s11 = ints_set(ints_set(ints_set(ints_set(s10, 1260, 49), 1261, 48), 1262, 48), 1263, 49) in
  init_more_consts(s11);

fn init_more_consts(s:ints) -> ints =
  // "r1"(2) at 1272, "a1"(2) at 1280, "#a1"(3) at 1288, "#x1"(3) at 1296
  let s1 = ints_set(ints_set(s, 1272, 114), 1273, 49) in
  let s2 = ints_set(ints_set(s1, 1280, 97), 1281, 49) in
  let s3 = ints_set(ints_set(ints_set(s2, 1288, 35), 1289, 97), 1290, 49) in
  let s4 = ints_set(ints_set(ints_set(s3, 1296, 35), 1297, 120), 1298, 49) in
  // "1000"(4) at 1304, "2000"(4) at 1312
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, 1304, 49), 1305, 48), 1306, 48), 1307, 48) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, 1312, 50), 1313, 48), 1314, 48), 1315, 48) in
  // "evil"(4) at 1320, "Status"(6) at 1328, "Ext"(3) at 1336, "a2"(2) at 1344
  let s7 = ints_set(ints_set(ints_set(ints_set(s6, 1320, 101), 1321, 118), 1322, 105), 1323, 108) in
  let s8 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s7, 1328, 83), 1329, 116), 1330, 97), 1331, 116), 1332, 117), 1333, 115) in
  let s9 = ints_set(ints_set(ints_set(s8, 1336, 69), 1337, 120), 1338, 116) in
  ints_set(ints_set(s9, 1344, 97), 1345, 50);

// --- Reusable SAML 2.0 Response builder ---
// flags via compact args:
//   mode: 0=valid, 1=with Status, 2=no Assertion, 3=2 Assertions, 4=wrapped Ext, 5=wrapped Status
//         6=no Sig, 7=2 Sigs, 8=wrong URI, 9=no # URI, 10=dup ID resp/assert, 11=dup ID other
//         12=wrong Issuer, 13=wrong Aud, 14=wrong Recip, 15=wrong IRT
//         16=no Issuer, 17=no Aud, 18=no Recip, 19=no IRT, 20=no NBF, 21=no NOA

fn __l_build_assert(s:ints, mode:int, id_off:int, id_len:int) -> ints =
  let s0 = w_attr(w_tag_open(s, 1120, 9), 1024, 2, id_off, id_len) in
  let s1 = mode == 20 ? s0 : w_attr(s0, 1072, 9, 1304, 4) in
  let s2 = mode == 21 ? s1 : w_attr(s1, 1088, 12, 1312, 4) in
  let s3 = mode == 18 ? s2 : w_attr(s2, 1040, 9, mode == 14 ? 1320 : 1224, mode == 14 ? 4 : 23) in
  let s4 = w_tag_end(s3) in
  let s5 = mode == 16 ? s4 : w_elem_text(s4, 1152, 6, mode == 12 ? 1320 : 1176, mode == 12 ? 4 : 20) in
  let s6 = mode == 17 ? s5 : w_elem_text(s5, 1160, 8, mode == 13 ? 1320 : 1200, mode == 13 ? 4 : 19) in
  let uri_off = mode == 8 ? 1296 : mode == 9 ? 1280 : 1288 in
  let uri_len = mode == 9 ? 2 : 3 in
  let s7 = mode == 6 ? s6 : w_tag_sc(w_attr(w_tag_open(s6, 1136, 9), 1032, 3, uri_off, uri_len)) in
  let s8 = mode == 7 ? w_tag_sc(w_attr(w_tag_open(s7, 1136, 9), 1032, 3, uri_off, uri_len)) : s7 in
  w_tag_close(s8, 1120, 9);

fn build_saml(s:ints, mode:int) -> ints =
  let s0 = ints_set(s, 3, 2048) in
  let r_id_off = mode == 10 ? 1280 : 1272 in
  let s1 = w_attr(w_tag_open(s0, 1104, 8), 1024, 2, r_id_off, 2) in
  let s2 = mode == 19 ? s1 : w_attr(s1, 1056, 12, mode == 15 ? 1320 : 1256, mode == 15 ? 4 : 8) in
  let s3 = w_tag_end(s2) in
  let s4 = mode == 1 ? w_tag_sc(w_tag_open(s3, 1328, 6)) : s3 in
  let s5 = mode == 11 ? w_tag_sc(w_attr(w_tag_open(s4, 1328, 6), 1024, 2, 1272, 2)) : s4 in
  let s6 = mode == 2 ? s5 :
    mode == 4 ? w_tag_close(__l_build_assert(w_tag_end(w_tag_open(s5, 1336, 3)), 0, 1280, 2), 1336, 3) :
    mode == 5 ? w_tag_close(__l_build_assert(w_tag_end(w_tag_open(s5, 1328, 6)), 0, 1280, 2), 1328, 6) :
    __l_build_assert(s5, mode, 1280, 2) in
  let s7 = mode == 3 ? __l_build_assert(s6, 0, 1344, 2) : s6 in
  w_tag_close(s7, 1104, 8);

// --- Check helpers ---

fn set_flag(s:ints, id:int, ok:int) -> ints =
  ints_set(s, 4095 + id, ok != 0 ? 1 : 0);

fn verify_buf(s:ints, now_ts:int) -> ints =
  saml_verify(s, 2048, ints_get(s, 3, 0) - 2048, now_ts, 30);

fn check_allow(s:ints, id:int) -> ints =
  set_flag(s, id, ints_get(s, 13, 0) == 1 && ints_get(s, 14, 0) == 0 ? 1 : 0);

fn check_deny(s:ints, id:int, want:int) -> ints =
  set_flag(s, id, ints_get(s, 13, 0) == 0 && ints_get(s, 14, 0) == want ? 1 : 0);

// --- Raw XML writer for Group A negative cases ---

fn w_str4(s:ints, a:int, b:int, c:int, d:int) -> ints = w_b(w_b(w_b(w_b(s, a), b), c), d);

fn chk_01(s:ints) -> ints =
  // "<!DOCTYPE x>" -> err 2
  let s1 = w_b(w_str4(w_str4(w_str4(ints_set(s, 3, 2048), 60, 33, 68, 79), 67, 84, 89, 80), 69, 32, 120, 62), 62) in
  check_deny(verify_buf(s1, 1500), 1, 2);

fn chk_02(s:ints) -> ints =
  // "<!ENTITY x>" -> err 3
  let s1 = w_str4(w_str4(w_str4(ints_set(s, 3, 2048), 60, 33, 69, 78), 84, 73, 84, 89), 32, 120, 62, 62) in
  check_deny(verify_buf(s1, 1500), 2, 3);

fn chk_03(s:ints) -> ints =
  // "<?xml?>" -> err 4
  let s1 = w_str4(w_str4(ints_set(s, 3, 2048), 60, 63, 120, 109), 108, 63, 62, 32) in
  check_deny(verify_buf(s1, 1500), 3, 4);

fn chk_04(s:ints) -> ints =
  // "<!--x-->" -> err 5
  let s1 = w_str4(w_str4(ints_set(s, 3, 2048), 60, 33, 45, 45), 120, 45, 45, 62) in
  check_deny(verify_buf(s1, 1500), 4, 5);

fn chk_05(s:ints) -> ints =
  // "<![CDATA[x]]>" -> err 6
  let s1 = w_str4(w_str4(w_str4(ints_set(s, 3, 2048), 60, 33, 91, 67), 68, 65, 84, 65), 91, 120, 93, 62) in
  check_deny(verify_buf(s1, 1500), 5, 6);

fn chk_06(s:ints) -> ints =
  // "<a>&x;</a>" -> err 11
  let s1 = w_str4(w_str4(w_b(w_b(ints_set(s, 3, 2048), 60), 97), 62, 38, 120, 59), 60, 47, 97, 62) in
  check_deny(verify_buf(s1, 1500), 6, 11);

fn chk_07(s:ints) -> ints =
  // Duplicate attribute on <Response ID="r1" ID="a1"/> -> err 7
  let s1 = w_tag_sc(w_attr(w_attr(w_tag_open(ints_set(s, 3, 2048), 1104, 8), 1024, 2, 1272, 2), 1024, 2, 1280, 2)) in
  check_deny(verify_buf(s1, 1500), 7, 7);

fn chk_08(s:ints) -> ints =
  // Mismatched closing tag: "<Response></Status>" -> err 8
  let s1 = w_tag_close(w_tag_end(w_tag_open(ints_set(s, 3, 2048), 1104, 8)), 1328, 6) in
  check_deny(verify_buf(s1, 1500), 8, 8);

fn chk_09(s:ints) -> ints =
  // Unclosed root tag: "<Response>" -> err 8
  let s1 = w_tag_end(w_tag_open(ints_set(s, 3, 2048), 1104, 8)) in
  check_deny(verify_buf(s1, 1500), 9, 8);

fn __l_open_a(s:ints, i:int) -> ints = w_b(w_b(w_b(s, 60), 97), 62);
fn chk_10(s:ints) -> ints =
  // Nesting depth 9 > MAX_DEPTH(8) -> err 9
  check_deny(verify_buf(iterate(__l_open_a, 9, ints_set(s, 3, 2048)), 1500), 10, 9);

fn chk_11(s:ints) -> ints =
  // Trailing garbage after </Response>: "X" -> err 10
  check_deny(verify_buf(w_b(build_saml(s, 0), 88), 1500), 11, 10);

fn chk_12(s:ints) -> ints =
  // Malformed unterminated tag: "<Response" -> err 1
  check_deny(verify_buf(w_tag_open(ints_set(s, 3, 2048), 1104, 8), 1500), 12, 1);

fn chk_13(s:ints) -> ints =
  // Unquoted attribute: "<Response ID=r1/>" -> err 1
  let s1 = w_str4(w_raw(w_b(w_tag_open(ints_set(s, 3, 2048), 1104, 8), 32), 1024, 2), 61, 114, 49, 62) in
  check_deny(verify_buf(s1, 1500), 13, 1);

fn chk_14(s:ints) -> ints =
  // Bare '<' at EOF inside element: "<Response><" -> err 1
  check_deny(verify_buf(w_b(w_tag_end(w_tag_open(ints_set(s, 3, 2048), 1104, 8)), 60), 1500), 14, 1);

// --- Group B: Positive SAML 2.0 ALLOW (15..18) ---

fn chk_15(s:ints) -> ints = check_allow(verify_buf(build_saml(s, 0), 1500), 15);
fn chk_16(s:ints) -> ints = check_allow(verify_buf(build_saml(s, 0), 970), 16);
fn chk_17(s:ints) -> ints = check_allow(verify_buf(build_saml(s, 0), 2029), 17);
fn chk_18(s:ints) -> ints = check_allow(verify_buf(build_saml(s, 1), 1500), 18);

// --- Group C: SAML 2.0 XSW / Claims / Temporal Rejects (19..40) ---

fn chk_19(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 2), 1500), 19, 12);
fn chk_20(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 3), 1500), 20, 12);
fn chk_21(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 4), 1500), 21, 13);
fn chk_22(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 5), 1500), 22, 13);
fn chk_23(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 6), 1500), 23, 14);
fn chk_24(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 7), 1500), 24, 14);
fn chk_25(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 8), 1500), 25, 15);
fn chk_26(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 9), 1500), 26, 15);
fn chk_27(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 10), 1500), 27, 16);
fn chk_28(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 11), 1500), 28, 16);
fn chk_29(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 12), 1500), 29, 17);
fn chk_30(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 13), 1500), 30, 18);
fn chk_31(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 14), 1500), 31, 19);
fn chk_32(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 15), 1500), 32, 20);
fn chk_33(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 0), 969), 33, 21);
fn chk_34(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 0), 2030), 34, 22);
fn chk_35(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 16), 1500), 35, 23);
fn chk_36(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 17), 1500), 36, 23);
fn chk_37(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 18), 1500), 37, 23);
fn chk_38(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 19), 1500), 38, 23);
fn chk_39(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 20), 1500), 39, 23);
fn chk_40(s:ints) -> ints = check_deny(verify_buf(build_saml(s, 21), 1500), 40, 23);

// --- Aggregation ---

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) == 1 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 16001, passed + ok) in
  ok == 0 && ff == 0 ? ints_set(s1, 16003, i + 1) : s1;

fn group_ok_step(s:ints, i:int, start:int, out_reg:int) -> ints =
  ints_get(s, start + i, 0) == 1 ? s : ints_set(s, out_reg, 0);

fn finalize(s:ints) -> ints =
  let s0 = mem_clear(s, 16000, 8) in
  let s1 = iterate(sum_step, 40, s0) in
  let s2 = ints_set(s1, 16002, 40) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 14, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 4, s4, 4110, 16005) in
  let s6 = iterate(group_ok_step, 22, s5, 4114, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 40 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1396788556);

fn main(s:ints) -> ints =
  let s0 = init_consts(s) in
  let s1 = chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s0))))))) in
  let s2 = chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(s1))))))) in
  let s3 = chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s2))))))) in
  let s4 = chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(s3))))))) in
  let s5 = chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(s4)))))) in
  let s6 = chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(s5)))))) in
  finalize(s6);
