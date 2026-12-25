// cookie_cors_pure_gs_gate.gs — Pure-GS zero-libc RFC 6265bis Cookie/Set-Cookie
// & CORS Origin/Preflight policy evaluator gate (40/40 deterministic checks).
//
// Region ABI (8192 int64 slots, stdin/stdout):
//   s[0..127]     : Primary byte buffer (Cookie / Set-Cookie header or Origin)
//   s[512..639]   : Secondary byte buffer (Host / Allowed Origin)
//   s[1024..1079] : Metadata & verdict slots
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_CTRL_CRLF, 3=SIZE_LIMIT, 4=ATTR_LIMIT,
//                      5=HOST_PREFIX_VIOL, 6=SECURE_PREFIX_VIOL, 7=SAMESITE_NONE_INSEC,
//                      8=DOMAIN_MISMATCH, 9=PUBLIC_SUFFIX_REJECT, 10=CORS_NULL_ORIGIN,
//                      11=CORS_WILDCARD_CRED, 12=CORS_PATH_SMUGGLE,
//                      13=CORS_SCHEME_HOST_PORT_MISMATCH, 14=CORS_DISALLOWED_METHOD,
//                      15=CORS_DISALLOWED_HEADER)
//     1025 = has_secure, 1026 = has_domain, 1027 = path_is_root, 1028 = samesite_none
//     1029 = attr_count, 1030 = prefix_kind (0=none, 1=__Host-, 2=__Secure-)
//     1031 = domain_ok, 1032 = is_public_suffix, 1033 = cors_ok
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, cookie_ok, cors_ok, abi_ver, magic)
//     abi_ver = 1, magic = 1129271635 (0x434F5253 "CORS")
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 128), 512, 64), 1024, 56);

fn ascii_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn is_ctrl_or_crlf(c:int) -> int =
  (c < 32 || c == 127) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. Control-byte / CRLF smuggling scan over s[0..len)
// ---------------------------------------------------------------------------
fn ctrl_step(s:ints, i:int, base:int) -> ints =
  is_ctrl_or_crlf(b(s, base + i)) == 1 ? set_err(s, 2) : s;

fn scan_ctrl(s:ints, base:int, len:int) -> ints =
  iterate(ctrl_step, len, s, base);

// ---------------------------------------------------------------------------
// 2. Domain match (RFC 6265 §5.1.3) & minimal public-suffix rejection
//    host in s[0..hlen), cookie_domain in s[512..512+dlen)
// ---------------------------------------------------------------------------
fn cmp_step(s:ints, i:int, off_pair:int) -> ints =
  let a0 = (off_pair >> 16) & 65535 in
  let b0 = off_pair & 65535 in
  ascii_lower(b(s, a0 + i)) == ascii_lower(b(s, b0 + i)) ? s : w(s, 1031, 0);

fn eq_ci(s:ints, a0:int, b0:int, len:int) -> ints =
  iterate(cmp_step, len, w(s, 1031, 1), ((a0 & 65535) << 16) | (b0 & 65535));

// Count dots in s[512..512+dlen) -> s[1032] = 1 if public suffix (<= 0 dots or bare TLD)
fn dot_step(s:ints, i:int, dummy:int) -> ints =
  b(s, 512 + i) == 46 ? w(s, 1034, r(s, 1034) + 1) : s;

fn check_public_suffix(s:ints, dlen:int) -> ints =
  let s1 = iterate(dot_step, dlen, w(s, 1034, 0), 0) in
  let dots = r(s1, 1034) in
  (dlen == 0 || dots == 0 || b(s1, 512) == 46 || b(s1, 512 + dlen - 1) == 46)
    ? w(s1, 1032, 1)
    : w(s1, 1032, 0);

// Domain match: exact CI equality OR host ends with "." + domain (dot-boundary)
fn check_domain_match_sub(s:ints, hlen:int, dlen:int) -> ints =
  let diff = hlen - dlen in
  let s1 = b(s, diff - 1) == 46 ? eq_ci(s, diff, 512, dlen) : w(s, 1031, 0) in
  r(s1, 1031) == 1 ? s1 : set_err(s1, 8);

fn check_domain_match(s:ints, hlen:int, dlen:int) -> ints =
  let s1 = check_public_suffix(s, dlen) in
  r(s1, 1032) == 1
    ? set_err(w(s1, 1031, 0), 9)
    : (hlen == dlen
        ? (r(eq_ci(s1, 0, 512, dlen), 1031) == 1 ? eq_ci(s1, 0, 512, dlen) : set_err(eq_ci(s1, 0, 512, dlen), 8))
        : (hlen > dlen ? check_domain_match_sub(s1, hlen, dlen) : set_err(w(s1, 1031, 0), 8)));

// ---------------------------------------------------------------------------
// 3. RFC 6265bis Set-Cookie policy evaluator
//    prefix_kind: 0=none, 1=__Host-, 2=__Secure-
//    flags packed via explicit scalar args to keep linear s clean & exact
// ---------------------------------------------------------------------------
fn eval_set_cookie(s:ints, hdr_len:int, max_len:int, attr_cnt:int, max_attrs:int,
                   prefix_kind:int, has_secure:int, has_domain:int, path_is_root:int,
                   samesite_none:int) -> ints =
  let s1 = hdr_len <= 0 ? set_err(s, 1) : s in
  let s2 = hdr_len > max_len ? set_err(s1, 3) : s1 in
  let s3 = scan_ctrl(s2, 0, hdr_len > 120 ? 120 : hdr_len) in
  let s4 = attr_cnt > max_attrs ? set_err(s3, 4) : s3 in
  let s5 = (prefix_kind == 1 && (has_secure == 0 || has_domain == 1 || path_is_root == 0))
           ? set_err(s4, 5) : s4 in
  let s6 = (prefix_kind == 2 && has_secure == 0)
           ? set_err(s5, 6) : s5 in
  let s7 = (samesite_none == 1 && has_secure == 0)
           ? set_err(s6, 7) : s6 in
  w(w(w(w(w(w(s7, 1025, has_secure), 1026, has_domain), 1027, path_is_root), 1028, samesite_none), 1029, attr_cnt), 1030, prefix_kind);

// ---------------------------------------------------------------------------
// 4. CORS Origin validator & Preflight policy engine
//    Origin in s[0..olen), Allowed Origin in s[512..512+alen)
// ---------------------------------------------------------------------------
fn is_null_origin(s:ints, olen:int) -> int =
  (olen == 4 && ascii_lower(b(s, 0)) == 110 && ascii_lower(b(s, 1)) == 117
             && ascii_lower(b(s, 2)) == 108 && ascii_lower(b(s, 3)) == 108) ? 1 : 0;

fn is_wildcard_allowed(s:ints, alen:int) -> int =
  (alen == 1 && b(s, 512) == 42) ? 1 : 0;

// Detect path/query/fragment smuggling in Origin after "scheme://"
fn smuggle_step(s:ints, i:int, dummy:int) -> ints =
  let c = b(s, i) in
  (i >= 8 && (c == 47 || c == 63 || c == 35 || c == 92)) ? set_err(s, 12) : s;

fn scan_origin_smuggle(s:ints, olen:int) -> ints =
  iterate(smuggle_step, olen, s, 0);

fn eval_cors_origin(s:ints, olen:int, alen:int, allow_creds:int, allow_wildcard:int) -> ints =
  let s1 = olen <= 0 ? set_err(s, 1) : s in
  let s2 = scan_ctrl(s1, 0, olen > 120 ? 120 : olen) in
  let s3 = is_null_origin(s2, olen) == 1 ? set_err(s2, 10) : s2 in
  let s4 = (allow_creds == 1 && is_wildcard_allowed(s3, alen) == 1) ? set_err(s3, 11) : s3 in
  let s5 = scan_origin_smuggle(s4, olen) in
  let s6 = (r(s5, 1024) == 0 && allow_wildcard == 1 && allow_creds == 0 && is_wildcard_allowed(s5, alen) == 1)
           ? w(s5, 1033, 1)
           : (r(s5, 1024) == 0 && olen == alen
              ? (r(eq_ci(s5, 0, 512, olen), 1031) == 1 ? w(s5, 1033, 1) : set_err(w(s5, 1033, 0), 13))
              : set_err(w(s5, 1033, 0), 13)) in
  s6;

// Method/header bitmask preflight check (method_bit in allow_methods, req_hdrs subset of allow_hdrs)
fn eval_cors_preflight(s:ints, method_bit:int, allow_methods:int, req_hdrs:int, allow_hdrs:int) -> ints =
  let s1 = (method_bit == 0 || (method_bit & allow_methods) == 0) ? set_err(s, 14) : s in
  let s2 = ((req_hdrs & allow_hdrs) != req_hdrs) ? set_err(s1, 15) : s1 in
  r(s2, 1024) == 0 ? w(s2, 1033, 1) : w(s2, 1033, 0);

// ---------------------------------------------------------------------------
// Fixture writers (no std/ imports)
// ---------------------------------------------------------------------------
fn wb4(s:ints, o:int, a:int, b0:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b0), o + 2, c), o + 3, d);

fn wb8(s:ints, o:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> ints =
  wb4(wb4(s, o, a0, a1, a2, a3), o + 4, a4, a5, a6, a7);

// "example.com" (11)
fn put_ex(s:ints, o:int) -> ints =
  wb4(wb8(s, o, 101, 120, 97, 109, 112, 108, 101, 46), o + 8, 99, 111, 109, 0);

// "api.example.com" (15)
fn put_api_ex(s:ints, o:int) -> ints =
  put_ex(wb4(s, o, 97, 112, 105, 46), o + 4);

// "notexample.com" (14)
fn put_not_ex(s:ints, o:int) -> ints =
  put_ex(wb4(s, o, 110, 111, 116, 0), o + 3);

// "com" (3)
fn put_com(s:ints, o:int) -> ints =
  wb4(s, o, 99, 111, 109, 0);

// "https://example.com" (19)
fn put_https_ex(s:ints, o:int) -> ints =
  put_ex(wb8(s, o, 104, 116, 116, 112, 115, 58, 47, 47), o + 8);

// "https://example.com:8443" (24)
fn put_https_ex_8443(s:ints, o:int) -> ints =
  wb4(w(put_https_ex(s, o), o + 19, 58), o + 20, 56, 52, 52, 51);

// "http://example.com" (18)
fn put_http_ex(s:ints, o:int) -> ints =
  put_ex(wb8(s, o, 104, 116, 116, 112, 58, 47, 47, 0), o + 7);

// "https://example.com/evil" (24)
fn put_https_ex_path(s:ints, o:int) -> ints =
  wb4(w(put_https_ex(s, o), o + 19, 47), o + 20, 101, 118, 105, 108);

// "null" (4)
fn put_null(s:ints, o:int) -> ints =
  wb4(s, o, 110, 117, 108, 108);

// "https://evil.com" (16)
fn put_https_evil(s:ints, o:int) -> ints =
  wb8(wb8(s, o, 104, 116, 116, 112, 115, 58, 47, 47), o + 8, 101, 118, 105, 108, 46, 99, 111, 109);

// ---------------------------------------------------------------------------
// Check recording helper
// ---------------------------------------------------------------------------
fn chk(s:ints, id:int, slot:int, expected:int) -> ints =
  w(s, 7944 + id - 1, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1..10: Cookie Set-Cookie prefixes, SameSite, limits & CRLF
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  let s1 = chk(eval_set_cookie(put_ex(reset_state(s), 0), 11, 4096, 3, 16, 0, 1, 0, 1, 0), 1, 1024, 0) in
  let s2 = chk(eval_set_cookie(reset_state(s1), 0, 4096, 0, 16, 0, 0, 0, 0, 0), 2, 1024, 1) in
  let s3 = chk(eval_set_cookie(put_ex(reset_state(s2), 0), 5000, 4096, 1, 16, 0, 1, 0, 1, 0), 3, 1024, 3) in
  let s4 = chk(eval_set_cookie(put_ex(reset_state(s3), 0), 11, 4096, 17, 16, 0, 1, 0, 1, 0), 4, 1024, 4) in
  let s5 = chk(eval_set_cookie(w(put_ex(reset_state(s4), 0), 5, 13), 11, 4096, 1, 16, 0, 1, 0, 1, 0), 5, 1024, 2) in
  let s6 = chk(eval_set_cookie(w(put_ex(reset_state(s5), 0), 4, 10), 11, 4096, 1, 16, 0, 1, 0, 1, 0), 6, 1024, 2) in
  let s7 = chk(eval_set_cookie(put_ex(reset_state(s6), 0), 11, 4096, 2, 16, 1, 1, 0, 1, 0), 7, 1024, 0) in
  let s8 = chk(eval_set_cookie(put_ex(reset_state(s7), 0), 11, 4096, 2, 16, 1, 0, 0, 1, 0), 8, 1024, 5) in
  let s9 = chk(eval_set_cookie(put_ex(reset_state(s8), 0), 11, 4096, 2, 16, 1, 1, 1, 1, 0), 9, 1024, 5) in
  chk(eval_set_cookie(put_ex(reset_state(s9), 0), 11, 4096, 2, 16, 1, 1, 0, 0, 0), 10, 1024, 5);

// ---------------------------------------------------------------------------
// Checks 11..20: __Secure-, SameSite=None, Domain match & Public Suffix
// ---------------------------------------------------------------------------
fn run_c11_c20(s:ints) -> ints =
  let s1 = chk(eval_set_cookie(put_ex(reset_state(s), 0), 11, 4096, 2, 16, 2, 1, 1, 1, 0), 11, 1024, 0) in
  let s2 = chk(eval_set_cookie(put_ex(reset_state(s1), 0), 11, 4096, 2, 16, 2, 0, 1, 1, 0), 12, 1024, 6) in
  let s3 = chk(eval_set_cookie(put_ex(reset_state(s2), 0), 11, 4096, 2, 16, 0, 1, 0, 1, 1), 13, 1024, 0) in
  let s4 = chk(eval_set_cookie(put_ex(reset_state(s3), 0), 11, 4096, 2, 16, 0, 0, 0, 1, 1), 14, 1024, 7) in
  let s5 = chk(check_domain_match(put_ex(put_ex(reset_state(s4), 0), 512), 11, 11), 15, 1024, 0) in
  let s6 = chk(check_domain_match(put_ex(put_api_ex(reset_state(s5), 0), 512), 15, 11), 16, 1024, 0) in
  let s7 = chk(check_domain_match(put_ex(put_not_ex(reset_state(s6), 0), 512), 14, 11), 17, 1024, 8) in
  let s8 = chk(check_domain_match(put_api_ex(put_ex(reset_state(s7), 0), 512), 11, 15), 18, 1024, 8) in
  let s9 = chk(check_domain_match(put_com(put_ex(reset_state(s8), 0), 512), 11, 3), 19, 1024, 9) in
  chk(check_domain_match(w(put_ex(put_ex(reset_state(s9), 0), 512), 512, 46), 11, 11), 20, 1024, 9);

// ---------------------------------------------------------------------------
// Checks 21..30: CORS Origin strict match, null, wildcard+creds, smuggling
// ---------------------------------------------------------------------------
fn run_c21_c30(s:ints) -> ints =
  let s1 = chk(eval_cors_origin(put_https_ex(put_https_ex(reset_state(s), 0), 512), 19, 19, 1, 0), 21, 1024, 0) in
  let s2 = chk(eval_cors_origin(put_https_ex(put_https_ex(reset_state(s1), 0), 512), 19, 19, 1, 0), 22, 1033, 1) in
  let s3 = chk(eval_cors_origin(put_https_ex(put_null(reset_state(s2), 0), 512), 4, 19, 0, 0), 23, 1024, 10) in
  let s4 = chk(eval_cors_origin(w(put_https_ex(reset_state(s3), 0), 512, 42), 19, 1, 1, 1), 24, 1024, 11) in
  let s5 = chk(eval_cors_origin(w(put_https_ex(reset_state(s4), 0), 512, 42), 19, 1, 0, 1), 25, 1024, 0) in
  let s6 = chk(eval_cors_origin(put_https_ex(put_https_ex_path(reset_state(s5), 0), 512), 24, 19, 0, 0), 26, 1024, 12) in
  let s7 = chk(eval_cors_origin(put_https_ex(put_http_ex(reset_state(s6), 0), 512), 18, 19, 0, 0), 27, 1024, 13) in
  let s8 = chk(eval_cors_origin(put_https_ex(put_https_ex_8443(reset_state(s7), 0), 512), 24, 19, 0, 0), 28, 1024, 13) in
  let s9 = chk(eval_cors_origin(put_https_ex(put_https_evil(reset_state(s8), 0), 512), 16, 19, 0, 0), 29, 1024, 13) in
  chk(eval_cors_origin(w(put_https_ex(put_https_ex(reset_state(s9), 0), 512), 2, 10), 19, 19, 0, 0), 30, 1024, 2);

// ---------------------------------------------------------------------------
// Checks 31..40: Case-insensitive Origin, smuggling chars, Preflight masks
// ---------------------------------------------------------------------------
fn run_c31_c40(s:ints) -> ints =
  let s1 = chk(eval_cors_origin(put_https_ex(w(put_https_ex(reset_state(s), 0), 8, 69), 512), 19, 19, 0, 0), 31, 1024, 0) in
  let s2 = chk(eval_cors_origin(put_https_ex(w(put_https_ex_path(reset_state(s1), 0), 19, 63), 512), 24, 19, 0, 0), 32, 1024, 12) in
  let s3 = chk(eval_cors_origin(put_https_ex(w(put_https_ex_path(reset_state(s2), 0), 19, 35), 512), 24, 19, 0, 0), 33, 1024, 12) in
  let s4 = chk(eval_cors_origin(put_https_ex(w(put_https_ex_path(reset_state(s3), 0), 19, 92), 512), 24, 19, 0, 0), 34, 1024, 12) in
  let s5 = chk(eval_cors_origin(put_https_ex(reset_state(s4), 0), 0, 19, 0, 0), 35, 1024, 1) in
  let s6 = chk(eval_cors_preflight(reset_state(s5), 1, 7, 3, 15), 36, 1024, 0) in
  let s7 = chk(eval_cors_preflight(reset_state(s6), 8, 7, 3, 15), 37, 1024, 14) in
  let s8 = chk(eval_cors_preflight(reset_state(s7), 2, 7, 16, 15), 38, 1024, 15) in
  let s9 = chk(eval_cors_preflight(reset_state(s8), 0, 7, 0, 15), 39, 1024, 14) in
  chk(eval_cors_preflight(reset_state(s9), 4, 7, 15, 15), 40, 1033, 1);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1129271635);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c21_c30(run_c11_c20(run_c1_c10(zero_range(s, 7936, 48))))), 0));
