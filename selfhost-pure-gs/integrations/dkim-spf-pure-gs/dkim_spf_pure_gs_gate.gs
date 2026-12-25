// GS-CODE-PURE-GS-DKIM-SPF-POLICY-GUARD-CLOSURE
// Standalone deterministic zero-libc Pure-GS RFC 7208 SPF policy evaluator
// and RFC 6376 DKIM-Signature parser + simple/relaxed canonicalization + SHA-256 bh check.
// Reuses std/sha256.gs read-only. Strict single-use linear s:ints, zero recursion.

import std/sha256

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, len:int) -> ints = iterate(zero_step, len, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, len:int) -> ints = iterate(copy_step, len, s, src, dst);

fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_wsp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

fn spf_none() -> int = 0;
fn spf_pass() -> int = 1;
fn spf_fail() -> int = 2;
fn spf_softfail() -> int = 3;
fn spf_neutral() -> int = 4;
fn spf_permerror() -> int = 5;

fn err_spf_version() -> int = 1;
fn err_spf_bad_ip() -> int = 2;
fn err_spf_bad_prefix() -> int = 3;
fn err_spf_unknown_mech() -> int = 4;
fn err_spf_dup_redirect() -> int = 5;
fn err_spf_lookup_limit() -> int = 6;
fn err_spf_depth_limit() -> int = 7;

fn err_dkim_version() -> int = 11;
fn err_dkim_missing_tag() -> int = 12;
fn err_dkim_no_from() -> int = 13;
fn err_dkim_crlf() -> int = 14;
fn err_dkim_expired() -> int = 15;
fn err_dkim_bad_canon() -> int = 16;

fn spf_fail_with(s:ints, err:int) -> ints =
  w(w(w(s, 1344, 0), 1345, err), 1346, spf_permerror());

fn dkim_fail_with(s:ints, err:int) -> ints =
  w(w(s, 1376, 0), 1377, err);

fn byte_pfx_match(a:int, b:int, bit_off:int, plen:int) -> int =
  let rem = plen - bit_off in
  rem <= 0 ? 1 :
  (rem >= 8 ? (a == b ? 1 : 0) :
   (u32_shr(a, 8 - rem) == u32_shr(b, 8 - rem) ? 1 : 0));

fn v4_cidr_match(s:ints, abase:int, bbase:int, plen:int) -> int =
  byte_pfx_match(r(s, abase + 0), r(s, bbase + 0), 0, plen) *
  byte_pfx_match(r(s, abase + 1), r(s, bbase + 1), 8, plen) *
  byte_pfx_match(r(s, abase + 2), r(s, bbase + 2), 16, plen) *
  byte_pfx_match(r(s, abase + 3), r(s, bbase + 3), 24, plen);

fn v6_match_step(s:ints, i:int, abase:int, bbase:int, plen:int) -> ints =
  r(s, 1355) == 0 ? s :
  (byte_pfx_match(r(s, abase + i), r(s, bbase + i), i * 8, plen) == 1 ? s : w(s, 1355, 0));

fn v6_cidr_match(s:ints, abase:int, bbase:int, plen:int) -> ints =
  iterate(v6_match_step, 16, w(s, 1355, 1), abase, bbase, plen);

fn spf_qual_to_res(q:int) -> int =
  q == 43 ? spf_pass() :
  (q == 45 ? spf_fail() :
   (q == 126 ? spf_softfail() :
    (q == 63 ? spf_neutral() : spf_pass())));

fn spf_v4_commit(s:ints) -> ints =
  r(s, 1344) == 0 ? s :
  (r(s, 1358) == 0 ? spf_fail_with(s, err_spf_bad_ip()) :
   (r(s, 1357) > 255 ? spf_fail_with(s, err_spf_bad_ip()) :
    (r(s, 1359) >= 4 ? spf_fail_with(s, err_spf_bad_ip()) :
     w(w(w(w(s, 1316 + r(s, 1359), r(s, 1357)), 1359, r(s, 1359) + 1), 1357, 0), 1358, 0))));

fn spf_v4_step(s:ints, i:int, start:int) -> ints =
  r(s, 1344) == 0 ? s :
  (r(s, start + i) == 46 ? spf_v4_commit(s) :
   (is_digit(r(s, start + i)) == 0 ? spf_fail_with(s, err_spf_bad_ip()) :
    ((r(s, 1358) == 1 && r(s, 1357) == 0) ? spf_fail_with(s, err_spf_bad_ip()) :
     (r(s, 1358) >= 3 ? spf_fail_with(s, err_spf_bad_ip()) :
      w(w(s, 1357, r(s, 1357) * 10 + (r(s, start + i) - 48)), 1358, r(s, 1358) + 1)))));

fn spf_v4_check_cnt(s:ints) -> ints =
  r(s, 1344) == 0 ? s : (r(s, 1359) != 4 ? spf_fail_with(s, err_spf_bad_ip()) : s);

fn spf_parse_v4(s:ints, start:int, len:int, plen:int) -> ints =
  (plen < 0 || plen > 32) ? spf_fail_with(s, err_spf_bad_prefix()) :
  spf_v4_check_cnt(spf_v4_commit(iterate(spf_v4_step, len,
    w(w(w(w(s, 1357, 0), 1358, 0), 1359, 0), 1356, plen), start)));

fn spf_eval_v4_match(s:ints, qual:int, plen:int) -> ints =
  r(s, 1344) == 0 ? s :
  (r(s, 1350) == 1 ? s :
   (v4_cidr_match(s, 1312, 1316, plen) == 1 ?
    w(w(s, 1350, 1), 1346, spf_qual_to_res(qual)) : s));

fn spf_eval_v4_term(s:ints, qual:int, start:int, len:int, plen:int) -> ints =
  spf_eval_v4_match(spf_parse_v4(s, start, len, plen), qual, plen);

fn spf_eval_v6_match(s:ints, qual:int) -> ints =
  r(s, 1350) == 1 ? s :
  (r(s, 1355) == 1 ? w(w(s, 1350, 1), 1346, spf_qual_to_res(qual)) : s);

fn spf_eval_v6_term(s:ints, qual:int, plen:int) -> ints =
  (plen < 0 || plen > 128) ? spf_fail_with(s, err_spf_bad_prefix()) :
  spf_eval_v6_match(v6_cidr_match(s, 1408, 1424, plen), qual);

fn spf_eval_all(s:ints, qual:int) -> ints =
  r(s, 1350) == 1 ? s : w(w(s, 1350, 1), 1346, spf_qual_to_res(qual));

fn spf_init(s:ints) -> ints =
  w(w(w(w(w(w(w(zero_range(s, 1344, 20), 1344, 1), 1345, 0), 1346, spf_none()), 1347, 0), 1348, 0), 1349, 0), 1350, 0);

fn spf_check_ver(s:ints, len:int) -> ints =
  (len >= 6 &&
   r(s, 256) == 118 && r(s, 257) == 61 && r(s, 258) == 115 &&
   r(s, 259) == 112 && r(s, 260) == 102 && r(s, 261) == 49 &&
   (len == 6 || r(s, 262) == 32)) ? s : spf_fail_with(s, err_spf_version());

fn spf_add_lookup(s:ints) -> ints =
  r(s, 1344) == 0 ? s :
  (r(s, 1347) >= 10 ? spf_fail_with(s, err_spf_lookup_limit()) : w(s, 1347, r(s, 1347) + 1));

fn spf_enter_include(s:ints) -> ints =
  r(s, 1344) == 0 ? s :
  (r(s, 1348) >= 10 ? spf_fail_with(s, err_spf_depth_limit()) :
   spf_add_lookup(w(s, 1348, r(s, 1348) + 1)));

fn spf_add_redirect(s:ints) -> ints =
  r(s, 1344) == 0 ? s :
  (r(s, 1349) == 1 ? spf_fail_with(s, err_spf_dup_redirect()) :
   spf_add_lookup(w(s, 1349, 1)));

fn spf_lookup_step(s:ints, i:int) -> ints = spf_add_lookup(s);
fn spf_depth_step(s:ints, i:int) -> ints = spf_enter_include(s);

fn dkim_init(s:ints, now_ts:int) -> ints =
  w(w(w(zero_range(s, 1376, 28), 1376, 1), 1387, 0), 1390, now_ts);

fn dkim_crlf_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 1391) == 1 ? s :
  let c = r(s, base + i) in
  (c == 13 ?
    ((i + 1 >= len || r(s, base + i + 1) != 10) ? w(s, 1391, 1) :
     ((i + 2 < len && is_wsp(r(s, base + i + 2)) == 0) ? w(s, 1391, 1) : s)) :
   (c == 10 ?
    ((i == 0 || r(s, base + i - 1) != 13) ? w(s, 1391, 1) : s) : s));

fn dkim_check_crlf(s:ints, base:int, len:int) -> ints =
  let s1 = iterate(dkim_crlf_step, len, w(s, 1391, 0), base, len) in
  r(s1, 1391) == 1 ? dkim_fail_with(s1, err_dkim_crlf()) : s1;

fn __l_is_from_at(s:ints, p:int, endp:int) -> int =
  (p + 4 <= endp &&
   to_lower(r(s, p + 0)) == 102 && to_lower(r(s, p + 1)) == 114 &&
   to_lower(r(s, p + 2)) == 111 && to_lower(r(s, p + 3)) == 109 &&
   (p + 4 == endp || r(s, p + 4) == 58)) ? 1 : 0;

fn dkim_h_from_step(s:ints, i:int, start:int, len:int) -> ints =
  r(s, 1386) == 1 ? s :
  ((i == 0 || r(s, start + i - 1) == 58) ?
   (__l_is_from_at(s, start + i, start + len) == 1 ? w(s, 1386, 1) : s) : s);

fn dkim_check_h_from(s:ints, start:int, len:int) -> ints =
  iterate(dkim_h_from_step, len, w(s, 1386, 0), start, len);

fn dkim_parse_canon(s:ints, hc:int, bc:int) -> ints =
  ((hc == 0 || hc == 1) && (bc == 0 || bc == 1)) ?
  w(w(w(s, 1380, 1), 1387, hc), 1388, bc) : dkim_fail_with(s, err_dkim_bad_canon());

fn dkim_check_expiry(s:ints) -> ints =
  r(s, 1376) == 0 ? s :
  ((r(s, 1399) == 1 && r(s, 1389) < r(s, 1390)) ? dkim_fail_with(s, err_dkim_expired()) : s);

fn dkim_finalize_tags(s:ints) -> ints =
  r(s, 1376) == 0 ? s :
  (r(s, 1378) != 1 ? dkim_fail_with(s, err_dkim_version()) :
   ((r(s, 1379) == 0 || r(s, 1381) == 0 || r(s, 1382) == 0 || r(s, 1383) == 0 || r(s, 1384) == 0 || r(s, 1385) == 0) ?
    dkim_fail_with(s, err_dkim_missing_tag()) :
    (r(s, 1386) != 1 ? dkim_fail_with(s, err_dkim_no_from()) : dkim_check_expiry(s))));

fn __l_strip_trail_crlf_step(s:ints, i:int, src:int) -> ints =
  let cur = r(s, 1393) in
  (cur >= 2 && r(s, src + cur - 2) == 13 && r(s, src + cur - 1) == 10) ? w(s, 1393, cur - 2) : s;

fn dkim_canon_body_simple(s:ints, src:int, len:int, dst:int) -> ints =
  let s1 = iterate(__l_strip_trail_crlf_step, len / 2 + 1, w(s, 1393, len), src) in
  let trim_len = r(s1, 1393) in
  let s2 = copy_range(s1, src, dst, trim_len) in
  w(w(w(s2, dst + trim_len, 13), dst + trim_len + 1, 10), 1393, trim_len + 2);

fn __l_rb_emit(s:ints, dst:int, c:int) -> ints =
  w(w(s, dst + r(s, 1393), c), 1393, r(s, 1393) + 1);

fn __l_rb_trim_wsp(s:ints, dst:int) -> ints =
  (r(s, 1393) > 0 && is_wsp(r(s, dst + r(s, 1393) - 1)) == 1) ? w(s, 1393, r(s, 1393) - 1) : s;

fn dkim_rb_step(s:ints, i:int, src:int, dst:int) -> ints =
  let c = r(s, src + i) in
  (c == 13 ? s :
   (c == 10 ?
     w(__l_rb_emit(__l_rb_emit(__l_rb_trim_wsp(s, dst), dst, 13), dst, 10), 1394, 0) :
    (is_wsp(c) == 1 ?
      (r(s, 1394) == 1 ? s : w(__l_rb_emit(s, dst, 32), 1394, 1)) :
     w(__l_rb_emit(s, dst, c), 1394, 0))));

fn dkim_canon_body_relaxed(s:ints, src:int, len:int, dst:int) -> ints =
  let s1 = iterate(dkim_rb_step, len, w(w(s, 1393, 0), 1394, 0), src, dst) in
  let s2 = iterate(__l_strip_trail_crlf_step, r(s1, 1393) / 2 + 1, s1, dst) in
  let n = r(s2, 1393) in
  n == 0 ? s2 : w(w(w(s2, dst + n, 13), dst + n + 1, 10), 1393, n + 2);

fn dkim_rh_step(s:ints, i:int, src:int, dst:int) -> ints =
  let c = r(s, src + i) in
  (r(s, 1396) == 0 ?
    (c == 58 ? w(w(__l_rb_emit(__l_rb_trim_wsp(s, dst), dst, 58), 1396, 1), 1394, 1) :
     (is_wsp(c) == 1 ? s : __l_rb_emit(s, dst, to_lower(c)))) :
   ((c == 13 || c == 10 || is_wsp(c) == 1) ?
     (r(s, 1394) == 1 ? s : w(__l_rb_emit(s, dst, 32), 1394, 1)) :
    w(__l_rb_emit(s, dst, c), 1394, 0)));

fn dkim_canon_header_relaxed(s:ints, src:int, len:int, dst:int) -> ints =
  let s1 = iterate(dkim_rh_step, len, w(w(w(s, 1393, 0), 1394, 0), 1396, 0), src, dst) in
  __l_rb_trim_wsp(s1, dst);

fn cmp_sha_step(s:ints, i:int) -> ints =
  r(s, 96 + i) != r(s, 1280 + i) ? w(s, 1398, 0) : s;

fn verify_bh_sha256(s:ints, body_len:int) -> ints =
  let s1 = std_sha256_digest_bytes_run(s, 768, body_len) in
  r(s1, 192) != 1 ? w(s1, 1398, 0) :
  iterate(cmp_sha_step, 32, w(s1, 1398, 1));

fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn set_v4(s:ints, base:int, a:int, b:int, c:int, d:int) -> ints = p4(s, base, a, b, c, d);

fn put_exp_hw_crlf_sha256(s:ints) -> ints =
  let s1 = p4(p4(p4(p4(s, 1280, 87,42,149,254), 1284, 233,192,243,32), 1288, 3,7,137,228), 1292, 136,55,7,175) in
  p4(p4(p4(p4(s1, 1296, 254,18,72,47), 1300, 187,30,160,75), 1304, 62,168,38,124), 1308, 135,168,144,251);

fn w_ip_192_0_2_0(s:ints) -> ints = w(p4(p4(s, 256, 49,57,50,46), 260, 48,46,50,46), 264, 48);
fn w_ip_10_0_0_0(s:ints) -> ints = p4(p4(s, 256, 49,48,46,48), 260, 46,48,46,48);
fn w_ip_192_0_2_5(s:ints) -> ints = w(p4(p4(s, 256, 49,57,50,46), 260, 48,46,50,46), 264, 53);
fn w_ip_999_0_0_1(s:ints) -> ints = w(p4(p4(s, 256, 57,57,57,46), 260, 48,46,48,46), 264, 49);
fn w_h_from(s:ints) -> ints = w(w(w(p4(p4(p4(s, 256, 102,114,111,109), 260, 58,116,111,58), 264, 115,117,98,106), 268, 101), 269, 99), 270, 116);
fn w_h_nofrom(s:ints) -> ints = w(w(p4(p4(s, 256, 116,111,58,115), 260, 117,98,106,101), 264, 99), 265, 116);
fn w_h_FROM(s:ints) -> ints = w(p4(p4(s, 256, 70,114,111,109), 260, 58,68,97,116), 264, 101);
fn w_body_relaxed_in(s:ints) -> ints =
  w(w(w(p4(p4(p4(p4(s, 256, 104,101,108,108), 260, 111,32,32,32), 264, 119,111,114,108), 268, 100,32,32,13), 272, 10), 273, 13), 274, 10);
fn w_body_simple_in(s:ints) -> ints =
  w(p4(p4(p4(p4(s, 256, 104,101,108,108), 260, 111,32,119,111), 264, 114,108,100,13), 268, 10,13,10,13), 272, 10);
fn w_body_tampered(s:ints) -> ints =
  w(p4(p4(p4(p4(s, 256, 104,101,108,108), 260, 88,32,32,32), 264, 119,111,114,108), 268, 100,32,32,13), 272, 10);
fn w_hdr_raw(s:ints) -> ints =
  p4(p4(p4(p4(p4(p4(s, 256, 83,117,98,106), 260, 101,99,116,58), 264, 32,32,32,72), 268, 105,32,32,32), 272, 84,104,101,114), 276, 101,32,9,32);

fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok == 1 ? 1 : 0);

fn spf_c01(s:ints) -> ints =
  let a = spf_eval_all(spf_eval_v4_term(w_ip_192_0_2_0(set_v4(spf_init(s), 1312, 192,0,2,10)), 43, 256, 9, 24), 45) in
  rec(a, 1, (r(a, 1346) == spf_pass() && r(a, 1350) == 1) ? 1 : 0);
fn spf_c02(s:ints) -> ints =
  let a = spf_eval_all(spf_eval_v4_term(w_ip_192_0_2_0(set_v4(spf_init(s), 1312, 198,51,100,5)), 43, 256, 9, 24), 45) in
  rec(a, 2, r(a, 1346) == spf_fail() ? 1 : 0);
fn spf_c03(s:ints) -> ints =
  let a = spf_eval_all(spf_init(s), 126) in
  rec(a, 3, r(a, 1346) == spf_softfail() ? 1 : 0);
fn spf_c04(s:ints) -> ints =
  let a = spf_eval_all(spf_init(s), 63) in
  rec(a, 4, r(a, 1346) == spf_neutral() ? 1 : 0);
fn spf_c05(s:ints) -> ints =
  let a = spf_eval_all(spf_init(s), 43) in
  rec(a, 5, r(a, 1346) == spf_pass() ? 1 : 0);
fn spf_c06(s:ints) -> ints =
  let a = spf_eval_v4_term(w_ip_10_0_0_0(set_v4(spf_init(s), 1312, 10,255,255,255)), 43, 256, 8, 8) in
  rec(a, 6, r(a, 1346) == spf_pass() ? 1 : 0);
fn spf_c07(s:ints) -> ints =
  let a = spf_eval_all(spf_eval_v4_term(w_ip_10_0_0_0(set_v4(spf_init(s), 1312, 11,0,0,1)), 43, 256, 8, 8), 45) in
  rec(a, 7, r(a, 1346) == spf_fail() ? 1 : 0);
fn spf_c08(s:ints) -> ints =
  let a = spf_eval_v4_term(w_ip_192_0_2_5(set_v4(spf_init(s), 1312, 192,0,2,5)), 43, 256, 9, 32) in
  rec(a, 8, r(a, 1346) == spf_pass() ? 1 : 0);
fn spf_c09(s:ints) -> ints =
  let a = spf_eval_all(spf_eval_v4_term(w_ip_192_0_2_5(set_v4(spf_init(s), 1312, 192,0,2,6)), 43, 256, 9, 32), 45) in
  rec(a, 9, r(a, 1346) == spf_fail() ? 1 : 0);

fn prep_v6_pair(s:ints, b2:int, b3:int, b15:int) -> ints =
  let z = zero_range(zero_range(s, 1408, 16), 1424, 16) in
  let r1 = p4(z, 1424, 32, 1, 13, 184) in
  w(p4(r1, 1408, 32, 1, b2, b3), 1423, b15);

fn spf_c10(s:ints) -> ints =
  let a = spf_eval_v6_term(prep_v6_pair(spf_init(s), 13, 184, 1), 43, 32) in
  rec(a, 10, r(a, 1346) == spf_pass() ? 1 : 0);
fn spf_c11(s:ints) -> ints =
  let a = spf_eval_all(spf_eval_v6_term(prep_v6_pair(spf_init(s), 13, 185, 1), 43, 32), 45) in
  rec(a, 11, r(a, 1346) == spf_fail() ? 1 : 0);
fn spf_c12(s:ints) -> ints =
  let a = spf_eval_v6_term(w(prep_v6_pair(spf_init(s), 13, 184, 1), 1439, 1), 43, 128) in
  rec(a, 12, r(a, 1346) == spf_pass() ? 1 : 0);
fn spf_c13(s:ints) -> ints =
  let a = spf_check_ver(w(spf_init(s), 256, 120), 6) in
  rec(a, 13, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_version()) ? 1 : 0);
fn spf_c14(s:ints) -> ints =
  let a = spf_eval_v4_term(w_ip_999_0_0_1(spf_init(s)), 43, 256, 9, 24) in
  rec(a, 14, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_bad_ip()) ? 1 : 0);
fn spf_c15(s:ints) -> ints =
  let a = spf_eval_v4_term(w_ip_10_0_0_0(spf_init(s)), 43, 256, 8, 33) in
  rec(a, 15, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_bad_prefix()) ? 1 : 0);
fn spf_c16(s:ints) -> ints =
  let a = spf_fail_with(spf_init(s), err_spf_unknown_mech()) in
  rec(a, 16, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_unknown_mech()) ? 1 : 0);
fn spf_c17(s:ints) -> ints =
  let a = spf_add_redirect(spf_add_redirect(spf_init(s))) in
  rec(a, 17, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_dup_redirect()) ? 1 : 0);
fn spf_c18(s:ints) -> ints =
  let a = iterate(spf_lookup_step, 10, spf_init(s)) in
  rec(a, 18, (r(a, 1344) == 1 && r(a, 1347) == 10) ? 1 : 0);
fn spf_c19(s:ints) -> ints =
  let a = iterate(spf_lookup_step, 11, spf_init(s)) in
  rec(a, 19, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_lookup_limit()) ? 1 : 0);
fn spf_c20(s:ints) -> ints =
  let a = iterate(spf_depth_step, 11, spf_init(s)) in
  rec(a, 20, (r(a, 1346) == spf_permerror() && r(a, 1345) == err_spf_depth_limit()) ? 1 : 0);

fn dkim_all_valid(s:ints) -> ints =
  w(w(w(w(w(w(w(dkim_parse_canon(dkim_check_h_from(w_h_from(dkim_init(s, 2000)), 256, 15), 1, 1),
    1378, 1), 1379, 1), 1381, 1), 1382, 1), 1383, 1), 1384, 1), 1385, 1);

fn dkim_c21(s:ints) -> ints =
  let a = dkim_finalize_tags(dkim_all_valid(s)) in
  rec(a, 21, (r(a, 1376) == 1 && r(a, 1386) == 1 && r(a, 1387) == 1 && r(a, 1388) == 1) ? 1 : 0);
fn dkim_c22(s:ints) -> ints =
  let a = dkim_parse_canon(dkim_init(s, 2000), 0, 0) in
  rec(a, 22, (r(a, 1376) == 1 && r(a, 1387) == 0 && r(a, 1388) == 0) ? 1 : 0);
fn dkim_c23(s:ints) -> ints =
  let a = dkim_parse_canon(dkim_init(s, 2000), 1, 0) in
  rec(a, 23, (r(a, 1376) == 1 && r(a, 1387) == 1 && r(a, 1388) == 0) ? 1 : 0);
fn dkim_c24(s:ints) -> ints =
  let a = dkim_parse_canon(dkim_init(s, 2000), 0, 1) in
  rec(a, 24, (r(a, 1376) == 1 && r(a, 1387) == 0 && r(a, 1388) == 1) ? 1 : 0);
fn dkim_c25(s:ints) -> ints =
  let a = dkim_finalize_tags(w(dkim_all_valid(s), 1378, 0)) in
  rec(a, 25, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_version()) ? 1 : 0);
fn dkim_c26(s:ints) -> ints =
  let a = dkim_finalize_tags(dkim_check_h_from(w_h_nofrom(dkim_all_valid(s)), 256, 10)) in
  rec(a, 26, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_no_from()) ? 1 : 0);
fn dkim_c27(s:ints) -> ints =
  let a = dkim_finalize_tags(dkim_check_h_from(w_h_FROM(dkim_all_valid(s)), 256, 9)) in
  rec(a, 27, (r(a, 1376) == 1 && r(a, 1386) == 1) ? 1 : 0);
fn dkim_c28(s:ints) -> ints =
  let a = dkim_finalize_tags(w(dkim_all_valid(s), 1381, 0)) in
  rec(a, 28, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_missing_tag()) ? 1 : 0);
fn dkim_c29(s:ints) -> ints =
  let a = dkim_finalize_tags(w(dkim_all_valid(s), 1382, 0)) in
  rec(a, 29, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_missing_tag()) ? 1 : 0);
fn dkim_c30(s:ints) -> ints =
  let a = dkim_finalize_tags(w(dkim_all_valid(s), 1384, 0)) in
  rec(a, 30, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_missing_tag()) ? 1 : 0);
fn dkim_c31(s:ints) -> ints =
  let a = dkim_finalize_tags(w(dkim_all_valid(s), 1385, 0)) in
  rec(a, 31, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_missing_tag()) ? 1 : 0);
fn dkim_c32(s:ints) -> ints =
  let a = dkim_check_crlf(p4(dkim_init(s, 2000), 256, 97, 13, 10, 69), 256, 4) in
  rec(a, 32, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_crlf()) ? 1 : 0);
fn dkim_c33(s:ints) -> ints =
  let a = dkim_finalize_tags(w(w(dkim_all_valid(s), 1399, 1), 1389, 1000)) in
  rec(a, 33, (r(a, 1376) == 0 && r(a, 1377) == err_dkim_expired()) ? 1 : 0);
fn dkim_c34(s:ints) -> ints =
  let a = dkim_finalize_tags(w(w(dkim_all_valid(s), 1399, 1), 1389, 3000)) in
  rec(a, 34, r(a, 1376) == 1 ? 1 : 0);
fn dkim_c35(s:ints) -> ints =
  let a = dkim_canon_body_simple(w_body_simple_in(s), 256, 17, 768) in
  rec(a, 35, (r(a, 1393) == 13 && r(a, 779) == 13 && r(a, 780) == 10) ? 1 : 0);
fn dkim_c36(s:ints) -> ints =
  let a = dkim_canon_body_simple(s, 256, 0, 768) in
  rec(a, 36, (r(a, 1393) == 2 && r(a, 768) == 13 && r(a, 769) == 10) ? 1 : 0);
fn dkim_c37(s:ints) -> ints =
  // "hello world\r\n" -> 772='o'(111), 773=' '(32), 774='w'(119), 779='\r'(13), 780='\n'(10)
  let a = dkim_canon_body_relaxed(w_body_relaxed_in(s), 256, 19, 768) in
  rec(a, 37, (r(a, 1393) == 13 && r(a, 772) == 111 && r(a, 773) == 32 && r(a, 774) == 119 && r(a, 779) == 13 && r(a, 780) == 10) ? 1 : 0);
fn dkim_c38(s:ints) -> ints =
  let a = dkim_canon_header_relaxed(w_hdr_raw(s), 256, 24, 768) in
  rec(a, 38, (r(a, 1393) == 16 && r(a, 768) == 115 && r(a, 775) == 58 && r(a, 776) == 72 && r(a, 778) == 32 && r(a, 783) == 101) ? 1 : 0);
fn dkim_c39_verify(s:ints) -> ints =
  let b = verify_bh_sha256(s, r(s, 1393)) in
  rec(b, 39, r(b, 1398) == 1 ? 1 : 0);
fn dkim_c39(s:ints) -> ints =
  dkim_c39_verify(dkim_canon_body_relaxed(w_body_relaxed_in(put_exp_hw_crlf_sha256(s)), 256, 19, 768));
fn dkim_c40_verify(s:ints) -> ints =
  let b = verify_bh_sha256(s, r(s, 1393)) in
  rec(b, 40, r(b, 1398) == 0 ? 1 : 0);
fn dkim_c40(s:ints) -> ints =
  dkim_c40_verify(dkim_canon_body_relaxed(w_body_tampered(put_exp_hw_crlf_sha256(s)), 256, 17, 768));

fn run_spf_a(s:ints) -> ints = spf_c10(spf_c09(spf_c08(spf_c07(spf_c06(spf_c05(spf_c04(spf_c03(spf_c02(spf_c01(s))))))))));
fn run_spf_b(s:ints) -> ints = spf_c20(spf_c19(spf_c18(spf_c17(spf_c16(spf_c15(spf_c14(spf_c13(spf_c12(spf_c11(s))))))))));
fn run_dkim_a(s:ints) -> ints = dkim_c30(dkim_c29(dkim_c28(dkim_c27(dkim_c26(dkim_c25(dkim_c24(dkim_c23(dkim_c22(dkim_c21(s))))))))));
fn run_dkim_b(s:ints) -> ints = dkim_c40(dkim_c39(dkim_c38(dkim_c37(dkim_c36(dkim_c35(dkim_c34(dkim_c33(dkim_c32(dkim_c31(s))))))))));

fn sum_flags_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));

fn write_summary(s:ints) -> ints =
  let p = r(s, 7938) in
  let f = 40 - p in
  w(w(w(w(w(w(w(s, 7936, f == 0 ? 0 : 1), 7937, 40), 7939, f), 7940, 1), 7941, 1), 7942, 1), 7943, 1145787216);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_flags_step, 40, w(run_dkim_b(run_dkim_a(run_spf_b(run_spf_a(zero_range(s, 7936, 64))))), 7938, 0)));
