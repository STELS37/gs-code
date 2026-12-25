// http_auth_problem_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc HTTP Authentication
// (RFC 7617 Basic, RFC 6750 Bearer, RFC 7616 Digest) and
// RFC 9457 / 7807 Problem Details JSON guard & 40-check self-verifying gate.
// Strict linear `s:ints`: no recursion, no linear binding reuse.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..127]      : primary input bytes (header / detail)
//   s[256..383]    : decoded Basic output bytes
//   s[512..639]    : secondary input bytes (instance / title / scratch)
//   s[1024..1039]  : state registers (1024=err, 1025=scheme, 1026=dlen,
//                    1027=colon_pos, 1028=pad_cnt, 1029=eq_seen,
//                    1030=digest_flags, 1031=auth_ok, 1032=problem_ok,
//                    1033=fmt_ok, 1034=scan_hit)
//   s[7936..7943]  : Summary tuple (overall_ok, passed, total, last_fail,
//                    auth_ok, problem_ok, abi_ver, magic)
//                    abi_ver = 1, magic = 1096111176 (0x41555448 "AUTH")
//   s[7944..7983]  : Per-check PASS(1)/FAIL(0) flags for checks 1..40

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
  zero_range(zero_range(zero_range(zero_range(s, 0, 128), 256, 128), 512, 128), 1024, 32);

fn is_ctrl_or_crlf(c:int) -> int =
  (c < 32 || c == 127) ? 1 : 0;

fn ctrl_step(s:ints, i:int, base:int) -> ints =
  is_ctrl_or_crlf(b(s, base + i)) == 1 ? set_err(s, 2) : s;

fn scan_ctrl(s:ints, base:int, len:int) -> ints =
  iterate(ctrl_step, len, s, base);

// ---------------------------------------------------------------------------
// 1. Basic Auth (RFC 7617): Base64 decode + NUL/ctrl/colon/empty-user checks
//    Token in s[0..tlen), decoded bytes written to s[256..]
// ---------------------------------------------------------------------------
fn b64_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  c == 43 ? 62 :
  c == 47 ? 63 :
  c == 61 ? 64 : -1;

fn b64_dec_step(s:ints, q:int, tlen:int) -> ints =
  let i = q * 4 in
  let v0 = b64_val(b(s, i)) in
  let v1 = b64_val(b(s, i + 1)) in
  let v2 = b64_val(b(s, i + 2)) in
  let v3 = b64_val(b(s, i + 3)) in
  let bad = (v0 < 0 || v0 == 64 || v1 < 0 || v1 == 64 || v2 < 0 || v3 < 0) ? 1 : 0 in
  let bad_mid = (v2 == 64 && v3 != 64) ? 1 : 0 in
  let bad_early = ((v2 == 64 || v3 == 64) && (i + 4 < tlen)) ? 1 : 0 in
  let err0 = (bad == 1 || bad_mid == 1 || bad_early == 1) ? set_err(s, 4) : s in
  let o = 256 + q * 3 in
  let b0 = ((v0 << 2) | (v1 >> 4)) & 255 in
  let b1 = (((v1 & 15) << 4) | (v2 >> 2)) & 255 in
  let b2 = (((v2 & 3) << 6) | v3) & 255 in
  let s1 = r(err0, 1024) == 0 ? w(err0, o, b0) : err0 in
  let s2 = (r(s1, 1024) == 0 && v2 != 64) ? w(s1, o + 1, b1) : s1 in
  let s3 = (r(s2, 1024) == 0 && v3 != 64) ? w(s2, o + 2, b2) : s2 in
  let inc = (v2 == 64) ? 1 : (v3 == 64 ? 2 : 3) in
  r(s3, 1024) == 0 ? w(s3, 1026, r(s3, 1026) + inc) : s3;

fn basic_scan_step(s:ints, i:int, dummy:int) -> ints =
  let c = b(s, 256 + i) in
  let s1 = is_ctrl_or_crlf(c) == 1 ? set_err(s, 2) : s in
  (c == 58 && r(s1, 1027) < 0) ? w(s1, 1027, i) : s1;

fn eval_basic_body(s:ints, tlen:int) -> ints =
  let s1 = iterate(b64_dec_step, tlen / 4, w(w(s, 1026, 0), 1027, -1), tlen) in
  let dlen = r(s1, 1026) in
  let s2 = r(s1, 1024) == 0 ? iterate(basic_scan_step, dlen, s1, 0) : s1 in
  let cp = r(s2, 1027) in
  let s3 = (r(s2, 1024) == 0 && cp <= 0) ? set_err(s2, 5) : s2 in
  r(s3, 1024) == 0 ? w(s3, 1031, 1) : s3;

fn eval_basic(s:ints, tlen:int) -> ints =
  let s1 = w(w(s, 1025, 1), 1031, 0) in
  let s2 = tlen <= 0 ? set_err(s1, 1) : s1 in
  let s3 = scan_ctrl(s2, 0, tlen) in
  let s4 = (r(s3, 1024) == 0 && (tlen & 3) != 0) ? set_err(s3, 4) : s3 in
  r(s4, 1024) == 0 ? eval_basic_body(s4, tlen) : s4;

// ---------------------------------------------------------------------------
// 2. Bearer Auth (RFC 6750): strict token68 charlist, no CRLF/ws smuggling
//    Token in s[0..tlen)
// ---------------------------------------------------------------------------
fn is_token68_body(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 45 || c == 46 ||
   c == 95 || c == 126 || c == 43 || c == 47) ? 1 : 0;

fn bearer_step(s:ints, i:int, dummy:int) -> ints =
  let c = b(s, i) in
  c == 61 ? w(s, 1029, 1) :
  is_token68_body(c) == 1 ? (r(s, 1029) == 1 ? set_err(s, 6) : s) :
  set_err(s, 6);

fn eval_bearer(s:ints, tlen:int) -> ints =
  let s1 = w(w(w(s, 1025, 2), 1029, 0), 1031, 0) in
  let s2 = tlen <= 0 ? set_err(s1, 1) : s1 in
  let s3 = (r(s2, 1024) == 0 && tlen > 256) ? set_err(s2, 6) : s2 in
  let s4 = r(s3, 1024) == 0 ? scan_ctrl(s3, 0, tlen) : s3 in
  let s5 = r(s4, 1024) == 0 ? iterate(bearer_step, tlen, s4, 0) : s4 in
  r(s5, 1024) == 0 ? w(s5, 1031, 1) : s5;

// ---------------------------------------------------------------------------
// 3. Unknown scheme reject
// ---------------------------------------------------------------------------
fn eval_unknown_scheme(s:ints) -> ints =
  set_err(w(w(s, 1025, 0), 1031, 0), 3);

// ---------------------------------------------------------------------------
// 4. Digest Auth (RFC 7616) strict policy evaluator
//    flags bitmask:
//      1=realm, 2=nonce, 4=uri, 8=response, 16=nc, 32=cnonce,
//      64=qop_auth, 128=alg_sha256, 256=alg_md5
// ---------------------------------------------------------------------------
fn eval_digest_flags(s:ints, flags:int) -> ints =
  let s1 = w(w(w(s, 1025, 3), 1030, flags), 1031, 0) in
  let s2 = (flags & 256) != 0 ? set_err(s1, 7) : s1 in
  let s3 = (r(s2, 1024) == 0 && ((flags & 128) == 0 || (flags & 64) == 0)) ? set_err(s2, 8) : s2 in
  let req = 63 in
  let s4 = (r(s3, 1024) == 0 && (flags & req) != req) ? set_err(s3, 9) : s3 in
  r(s4, 1024) == 0 ? w(s4, 1031, 1) : s4;

// ---------------------------------------------------------------------------
// 5. RFC 9457 / 7807 Problem Details guard
//    detail in s[0..dlen), instance in s[512..512+ilen)
// ---------------------------------------------------------------------------
fn is_xss_char(c:int) -> int =
  (c == 60 || c == 62 || c == 34 || c == 92) ? 1 : 0;

fn detail_char_step(s:ints, i:int, dummy:int) -> ints =
  let c = b(s, i) in
  is_ctrl_or_crlf(c) == 1 ? set_err(s, 2) :
  is_xss_char(c) == 1 ? set_err(s, 12) : s;

fn inst_char_step(s:ints, i:int, dummy:int) -> ints =
  let c = b(s, 512 + i) in
  is_ctrl_or_crlf(c) == 1 ? set_err(s, 2) :
  (is_xss_char(c) == 1) ? set_err(s, 12) :
  (c == 32 || c == 9 || c == 35) ? set_err(s, 14) : s;

// Secret prefix detectors in s[0..dlen): "Bearer ", "password="
fn match_bearer_at(s:ints, i:int, dlen:int) -> int =
  (i + 7 <= dlen &&
   b(s, i) == 66 && b(s, i + 1) == 101 && b(s, i + 2) == 97 &&
   b(s, i + 3) == 114 && b(s, i + 4) == 101 && b(s, i + 5) == 114 &&
   b(s, i + 6) == 32) ? 1 : 0;

fn match_pwd_at(s:ints, i:int, dlen:int) -> int =
  (i + 9 <= dlen &&
   b(s, i) == 112 && b(s, i + 1) == 97 && b(s, i + 2) == 115 &&
   b(s, i + 3) == 115 && b(s, i + 4) == 119 && b(s, i + 5) == 111 &&
   b(s, i + 6) == 114 && b(s, i + 7) == 100 && b(s, i + 8) == 61) ? 1 : 0;

fn secret_step(s:ints, i:int, dlen:int) -> ints =
  (match_bearer_at(s, i, dlen) == 1 || match_pwd_at(s, i, dlen) == 1)
    ? set_err(s, 13) : s;

fn eval_problem_details(s:ints, status:int, type_len:int, title_len:int, dlen:int, ilen:int) -> ints =
  let s1 = w(w(s, 1032, 0), 1033, 0) in
  let s2 = (status < 400 || status > 599) ? set_err(s1, 10) : s1 in
  let s3 = (r(s2, 1024) == 0 && (type_len <= 0 || title_len <= 0)) ? set_err(s2, 11) : s2 in
  let s4 = r(s3, 1024) == 0 ? iterate(detail_char_step, dlen, s3, 0) : s3 in
  let s5 = r(s4, 1024) == 0 ? iterate(secret_step, dlen, s4, dlen) : s4 in
  let s6 = (r(s5, 1024) == 0 && ilen > 0) ? iterate(inst_char_step, ilen, s5, 0) : s5 in
  r(s6, 1024) == 0 ? w(w(s6, 1032, 1), 1033, 1) : s6;

// ---------------------------------------------------------------------------
// Test vector writers
// ---------------------------------------------------------------------------
fn put4(s:ints, o:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, o, c0), o + 1, c1), o + 2, c2), o + 3, c3);

// "dXNlcjpwYXNz" (12) -> "user:pass"
fn put_b64_user_pass(s:ints) -> ints =
  put4(put4(put4(s, 0, 100, 88, 78, 108), 4, 99, 106, 112, 119), 8, 89, 88, 78, 122);

// "YWJjOmRlZg==" (12) -> "abc:def"
fn put_b64_abc_def(s:ints) -> ints =
  put4(put4(put4(s, 0, 89, 87, 74, 106), 4, 79, 109, 82, 108), 8, 90, 103, 61, 61);

// "bm9jb2xvbg==" (12) -> "nocolon"
fn put_b64_nocolon(s:ints) -> ints =
  put4(put4(put4(s, 0, 98, 109, 57, 106), 4, 98, 50, 120, 118), 8, 98, 103, 61, 61);

// "OnBhc3M=" (8) -> ":pass"
fn put_b64_empty_user(s:ints) -> ints =
  put4(put4(s, 0, 79, 110, 66, 104), 4, 99, 51, 77, 61);

// "dQA6cA==" (8) -> "u\0:p"
fn put_b64_nul(s:ints) -> ints =
  put4(put4(s, 0, 100, 81, 65, 54), 4, 99, 65, 61, 61);

// "eyJhbGciOi.a-1_~+/=" (19)
fn put_bearer_ok(s:ints) -> ints =
  w(w(w(put4(put4(put4(put4(s, 0, 101, 121, 74, 104), 4, 98, 71, 99, 105), 8, 79, 105, 46, 97), 12, 45, 49, 95, 126), 16, 43), 17, 47), 18, 61);

// "Invalid token" (13)
fn put_detail_ok(s:ints) -> ints =
  w(put4(put4(put4(s, 0, 73, 110, 118, 97), 4, 108, 105, 100, 32), 8, 116, 111, 107, 101), 12, 110);

// "Bearer xyz" (10)
fn put_detail_bearer(s:ints) -> ints =
  w(w(put4(put4(s, 0, 66, 101, 97, 114), 4, 101, 114, 32, 120), 8, 121), 9, 122);

// "password=1" (10)
fn put_detail_pwd(s:ints) -> ints =
  w(w(put4(put4(s, 0, 112, 97, 115, 115), 4, 119, 111, 114, 100), 8, 61), 9, 49);

// "/req/1" (6) at offset 512
fn put_inst_ok(s:ints) -> ints =
  w(w(put4(s, 512, 47, 114, 101, 113), 516, 47), 517, 49);

fn chk(s:ints, num:int, slot:int, expect:int) -> ints =
  w(s, 7943 + num, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1..10: Basic Auth (RFC 7617)
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  let s1  = chk(eval_basic(put_b64_user_pass(reset_state(s)), 12), 1, 1031, 1) in
  let s2  = chk(eval_basic(put_b64_abc_def(reset_state(s1)), 12), 2, 1024, 0) in
  let s3  = chk(eval_basic(reset_state(s2), 0), 3, 1024, 1) in
  let s4  = chk(eval_basic(w(put_b64_user_pass(reset_state(s3)), 3, 10), 12), 4, 1024, 2) in
  let s5  = chk(eval_unknown_scheme(reset_state(s4)), 5, 1024, 3) in
  let s6  = chk(eval_basic(w(put_b64_user_pass(reset_state(s5)), 2, 64), 12), 6, 1024, 4) in
  let s7  = chk(eval_basic(put_b64_user_pass(reset_state(s6)), 10), 7, 1024, 4) in
  let s8  = chk(eval_basic(put_b64_nocolon(reset_state(s7)), 12), 8, 1024, 5) in
  let s9  = chk(eval_basic(put_b64_empty_user(reset_state(s8)), 8), 9, 1024, 5) in
  chk(eval_basic(put_b64_nul(reset_state(s9)), 8), 10, 1024, 2);

// ---------------------------------------------------------------------------
// Checks 11..20: Bearer Auth (RFC 6750)
// ---------------------------------------------------------------------------
fn run_c11_c20(s:ints) -> ints =
  let s11 = chk(eval_bearer(put_bearer_ok(reset_state(s)), 19), 11, 1031, 1) in
  let s12 = chk(eval_bearer(reset_state(s11), 0), 12, 1024, 1) in
  let s13 = chk(eval_bearer(w(put_bearer_ok(reset_state(s12)), 5, 32), 19), 13, 1024, 6) in
  let s14 = chk(eval_bearer(w(put_bearer_ok(reset_state(s13)), 5, 13), 19), 14, 1024, 2) in
  let s15 = chk(eval_bearer(w(put_bearer_ok(reset_state(s14)), 5, 60), 19), 15, 1024, 6) in
  let s16 = chk(eval_bearer(w(put_bearer_ok(reset_state(s15)), 5, 59), 19), 16, 1024, 6) in
  let s17 = chk(eval_bearer(w(put_bearer_ok(reset_state(s16)), 5, 61), 19), 17, 1024, 6) in
  let s18 = chk(eval_bearer(w(reset_state(s17), 0, 97), 1), 18, 1024, 0) in
  let s19 = chk(eval_bearer(w(put_bearer_ok(reset_state(s18)), 19, 61), 20), 19, 1024, 0) in
  chk(eval_bearer(w(reset_state(s19), 0, 97), 257), 20, 1024, 6);

// ---------------------------------------------------------------------------
// Checks 21..30: Digest Auth (RFC 7616) strict policy
// ---------------------------------------------------------------------------
fn run_c21_c30(s:ints) -> ints =
  let full = 255 in
  let s21 = chk(eval_digest_flags(reset_state(s), full), 21, 1031, 1) in
  let s22 = chk(eval_digest_flags(reset_state(s21), full | 256), 22, 1024, 7) in
  let s23 = chk(eval_digest_flags(reset_state(s22), full - 128), 23, 1024, 8) in
  let s24 = chk(eval_digest_flags(reset_state(s23), full - 64), 24, 1024, 8) in
  let s25 = chk(eval_digest_flags(reset_state(s24), full - 1), 25, 1024, 9) in
  let s26 = chk(eval_digest_flags(reset_state(s25), full - 2), 26, 1024, 9) in
  let s27 = chk(eval_digest_flags(reset_state(s26), full - 4), 27, 1024, 9) in
  let s28 = chk(eval_digest_flags(reset_state(s27), full - 8), 28, 1024, 9) in
  let s29 = chk(eval_digest_flags(reset_state(s28), full - 16), 29, 1024, 9) in
  chk(eval_digest_flags(reset_state(s29), full - 32), 30, 1024, 9);

// ---------------------------------------------------------------------------
// Checks 31..40: RFC 9457 / 7807 Problem Details guard
// ---------------------------------------------------------------------------
fn run_c31_c40(s:ints) -> ints =
  let s31 = chk(eval_problem_details(put_inst_ok(put_detail_ok(reset_state(s))), 401, 12, 12, 13, 6), 31, 1032, 1) in
  let s32 = chk(eval_problem_details(put_inst_ok(put_detail_ok(reset_state(s31))), 503, 12, 12, 13, 6), 32, 1024, 0) in
  let s33 = chk(eval_problem_details(put_inst_ok(put_detail_ok(reset_state(s32))), 200, 12, 12, 13, 6), 33, 1024, 10) in
  let s34 = chk(eval_problem_details(put_inst_ok(put_detail_ok(reset_state(s33))), 600, 12, 12, 13, 6), 34, 1024, 10) in
  let s35 = chk(eval_problem_details(put_inst_ok(put_detail_ok(reset_state(s34))), 404, 0, 12, 13, 6), 35, 1024, 11) in
  let s36 = chk(eval_problem_details(put_inst_ok(put_detail_ok(reset_state(s35))), 404, 12, 0, 13, 6), 36, 1024, 11) in
  let s37 = chk(eval_problem_details(put_inst_ok(w(put_detail_ok(reset_state(s36)), 4, 60)), 400, 12, 12, 13, 6), 37, 1024, 12) in
  let s38 = chk(eval_problem_details(put_inst_ok(put_detail_bearer(reset_state(s37))), 401, 12, 12, 10, 6), 38, 1024, 13) in
  let s39 = chk(eval_problem_details(put_inst_ok(put_detail_pwd(reset_state(s38))), 401, 12, 12, 10, 6), 39, 1024, 13) in
  chk(eval_problem_details(w(put_inst_ok(put_detail_ok(reset_state(s39))), 514, 10), 400, 12, 12, 13, 6), 40, 1024, 2);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1096111176);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c21_c30(run_c11_c20(run_c1_c10(zero_range(s, 7936, 48))))), 0));
