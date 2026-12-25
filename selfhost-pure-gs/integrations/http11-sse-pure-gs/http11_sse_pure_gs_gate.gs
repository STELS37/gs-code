// Standalone Pure-GS Zero-Libc HTTP/1.1 (RFC 9112) Parser/Serializer & SSE Decoder Gate
// Subsystem: selfhost-pure-gs/integrations/http11-sse-pure-gs/http11_sse_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : HTTP/1.1 input wire buffer (1 byte per slot)
//   s[1024..2047] : HTTP/1.1 output/decoded buffer (serialized, chunked enc/dec)
//   s[2048..2559] : SSE input stream buffer
//   s[2560..2815] : SSE decoded data buffer
//   s[2816..2879] : SSE decoded event buffer
//   s[2880..2943] : SSE decoded id buffer
//   s[3072..3583] : HTTP header table (max 16 headers * 4 words: name_off, name_len, val_off, val_len)
//   s[3584..4095] : Canonicalized lowercase header names scratch buffer
//   s[4096..4127] : HTTP/1.1 parse state & result struct
//     4096 = err (0=OK, 1=TRUNC, 2=BAD_START, 3=BAD_METHOD, 4=BAD_TARGET, 5=BAD_VERSION,
//                 6=BAD_STATUS, 7=BAD_HEADER, 8=CRLF_INJECT, 9=NUL_INJECT, 10=OBS_FOLD,
//                 11=CL_TE_SMUGGLE, 12=DUP_CL, 13=BAD_CL, 14=OVERSIZE_HDR, 15=OVERSIZE_BODY,
//                 16=BAD_CHUNK_HEX, 17=BAD_CHUNK_TERM, 18=DUP_TE, 19=BAD_TE)
//     4097 = is_resp (0=req, 1=resp)
//     4098 = method_off, 4099 = method_len
//     4100 = target_off, 4101 = target_len
//     4102 = status_code, 4103 = reason_off, 4104 = reason_len
//     4105 = version_minor (1 for HTTP/1.1)
//     4106 = hdr_count
//     4107 = has_cl, 4108 = cl_val
//     4109 = has_te, 4110 = te_chunked
//     4111 = hdr_end, 4112 = body_off, 4113 = body_len
//     4114 = out_len, 4115 = cur_pos, 4116 = tmp_val, 4117 = hdr_bytes
//     4118 = canon_pos, 4119 = chunk_done, 4120 = chunk_sz, 4121 = chunk_rem
//     4122 = chunk_state, 4123 = chunk_hex_digits, 4124 = chunk_in_ext
//     4125 = hdr_line_start, 4126 = hdr_colon, 4127 = hdr_state
//   s[4224..4247] : SSE parse state & result struct
//     4224 = sse_err (0=OK, 1=TRUNC, 2=BAD_UTF8, 3=BAD_CRLF, 4=NUL_BYTE, 5=BAD_RETRY,
//                     6=BAD_ID_NUL, 7=OVERSIZE_FIELD)
//     4225 = dispatched, 4226 = data_len, 4227 = event_len, 4228 = id_len
//     4229 = retry_ms (-1 unset), 4230 = comments, 4231 = pos, 4232 = line_start
//     4233 = has_data, 4234 = done, 4235 = last_data_len, 4236 = last_event_len
//     4237 = last_id_len, 4238 = last_retry_ms, 4239 = data_lines, 4240 = cur_data_lines
//     4241 = utf8_rem, 4242 = utf8_b1, 4243 = has_cr
//   s[7936..7943] : Gate summary ABI
//     7936 = overall_ok (1), 7937 = passed (32), 7938 = total (32), 7939 = first_fail (0)
//     7940 = http_ok (1), 7941 = sse_ok (1), 7942 = spec_rev (9112), 7943 = magic (1213486131)
//   s[7944..7975] : per-check PASS(1)/FAIL(0) flags (1..32)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, len:int) -> ints = iterate(zero_step, len, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, len:int) -> ints = iterate(copy_step, len, s, src, dst);

fn rec(s:ints, id:int, cond:int) -> ints =
  let tot = r(s, 7938) + 1 in
  let pas = r(s, 7937) + cond in
  let ff  = r(s, 7939) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(w(s, 7938, tot), 7937, pas), 7939, nff), 7943 + id, cond);

// ---------------------------------------------------------------------------
// Character classification helpers
// ---------------------------------------------------------------------------
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn to_lower(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;

fn hex_val(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) :
  (b >= 65 && b <= 70) ? (b - 55) :
  (b >= 97 && b <= 102) ? (b - 87) : -1;

fn is_tchar(b:int) -> int =
  (is_lower(b) == 1 || is_upper(b) == 1 || is_digit(b) == 1 ||
   b == 33 || b == 35 || b == 36 || b == 37 || b == 38 || b == 39 ||
   b == 42 || b == 43 || b == 45 || b == 46 || b == 94 || b == 95 ||
   b == 96 || b == 124 || b == 126) ? 1 : 0;

fn is_hex_byte(b:int) -> int = (hex_val(b) >= 0) ? 1 : 0;

fn lower_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, to_lower(r(s, src + i)));

fn lower_copy(s:ints, src:int, dst:int, len:int) -> ints =
  iterate(lower_copy_step, len, s, src, dst);

fn eq_ci_step(s:ints, i:int, a:int, b:int) -> ints =
  let ok = (to_lower(r(s, a + i)) == to_lower(r(s, b + i))) ? 1 : 0 in
  w(s, 4116, r(s, 4116) & ok);

fn eq_ci(s:ints, a:int, b:int, len:int) -> int =
  r(iterate(eq_ci_step, len, w(s, 4116, 1), a, b), 4116);

fn eq_exact_step(s:ints, i:int, a:int, b:int) -> ints =
  let ok = (r(s, a + i) == r(s, b + i)) ? 1 : 0 in
  w(s, 4116, r(s, 4116) & ok);

fn eq_exact(s:ints, a:int, b:int, len:int) -> int =
  r(iterate(eq_exact_step, len, w(s, 4116, 1), a, b), 4116);

// Check literal ASCII strings in region s at offset off (no heap strings needed)
fn match_cl_name(s:ints, off:int, len:int) -> int =
  (len == 14 &&
   to_lower(r(s, off + 0)) == 99  && to_lower(r(s, off + 1)) == 111 &&
   to_lower(r(s, off + 2)) == 110 && to_lower(r(s, off + 3)) == 116 &&
   to_lower(r(s, off + 4)) == 101 && to_lower(r(s, off + 5)) == 110 &&
   to_lower(r(s, off + 6)) == 116 && r(s, off + 7) == 45 &&
   to_lower(r(s, off + 8)) == 108 && to_lower(r(s, off + 9)) == 101 &&
   to_lower(r(s, off + 10)) == 110 && to_lower(r(s, off + 11)) == 103 &&
   to_lower(r(s, off + 12)) == 116 && to_lower(r(s, off + 13)) == 104) ? 1 : 0;

fn match_te_name(s:ints, off:int, len:int) -> int =
  (len == 17 &&
   to_lower(r(s, off + 0)) == 116 && to_lower(r(s, off + 1)) == 114 &&
   to_lower(r(s, off + 2)) == 97  && to_lower(r(s, off + 3)) == 110 &&
   to_lower(r(s, off + 4)) == 115 && to_lower(r(s, off + 5)) == 102 &&
   to_lower(r(s, off + 6)) == 101 && to_lower(r(s, off + 7)) == 114 &&
   r(s, off + 8) == 45 &&
   to_lower(r(s, off + 9)) == 101  && to_lower(r(s, off + 10)) == 110 &&
   to_lower(r(s, off + 11)) == 99  && to_lower(r(s, off + 12)) == 111 &&
   to_lower(r(s, off + 13)) == 100 && to_lower(r(s, off + 14)) == 105 &&
   to_lower(r(s, off + 15)) == 110 && to_lower(r(s, off + 16)) == 103) ? 1 : 0;

fn match_chunked_val(s:ints, off:int, len:int) -> int =
  (len == 7 &&
   to_lower(r(s, off + 0)) == 99  && to_lower(r(s, off + 1)) == 104 &&
   to_lower(r(s, off + 2)) == 117 && to_lower(r(s, off + 3)) == 110 &&
   to_lower(r(s, off + 4)) == 107 && to_lower(r(s, off + 5)) == 101 &&
   to_lower(r(s, off + 6)) == 100) ? 1 : 0;

fn match_http11(s:ints, off:int) -> int =
  (r(s, off + 0) == 72 && r(s, off + 1) == 84 && r(s, off + 2) == 84 &&
   r(s, off + 3) == 80 && r(s, off + 4) == 47 && r(s, off + 5) == 49 &&
   r(s, off + 6) == 46 && r(s, off + 7) == 49) ? 1 : 0;

// ---------------------------------------------------------------------------
// HTTP/1.1 Parser (RFC 9112) — strict, fail-closed, linear s:ints
// Limits: MAX_HDR_BYTES = 512, MAX_HEADERS = 16, MAX_BODY_BYTES = 256
// ---------------------------------------------------------------------------
fn http_err(s:ints, code:int) -> ints =
  r(s, 4096) == 0 ? w(s, 4096, code) : s;

fn parse_uint_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) in
  (r(s, 4096) != 0) ? s :
  (is_digit(b) == 0) ? w(s, 4096, 13) :
  let cur = r(s, 4116) in
  (cur > 100000000) ? w(s, 4096, 13) :
  w(s, 4116, cur * 10 + (b - 48));

fn trim_val_left_step(s:ints, i:int, v_end:int) -> ints =
  let p = r(s, 4115) in
  (p < v_end && (r(s, p) == 32 || r(s, p) == 9)) ? w(s, 4115, p + 1) : s;

fn trim_val_right_step(s:ints, i:int, v_start:int) -> ints =
  let e = r(s, 4116) in
  (e > v_start && (r(s, e - 1) == 32 || r(s, e - 1) == 9)) ? w(s, 4116, e - 1) : s;

fn check_hdr_name_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) in
  (r(s, 4096) != 0) ? s :
  (is_tchar(b) == 0) ? w(s, 4096, 7) : s;

fn check_hdr_val_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) in
  (r(s, 4096) != 0) ? s :
  (b == 0) ? w(s, 4096, 9) :
  (b == 13 || b == 10) ? w(s, 4096, 8) :
  (b < 32 && b != 9) ? w(s, 4096, 7) :
  (b == 127) ? w(s, 4096, 7) : s;

fn find_colon_step(s:ints, i:int, start:int) -> ints =
  (r(s, 4126) > 0) ? s :
  (r(s, start + i) == 58) ? w(s, 4126, start + i) : s;

fn http_apply_cl(s:ints, vs:int, vlen:int) -> ints =
  (r(s, 4107) == 1) ? w(s, 4096, 12) :
  (r(s, 4109) == 1) ? w(s, 4096, 11) :
  (vlen <= 0) ? w(s, 4096, 13) :
  let s8 = iterate(parse_uint_step, vlen, w(s, 4116, 0), vs) in
  (r(s8, 4096) != 0) ? s8 :
  (r(s8, 4116) > 256) ? w(s8, 4096, 15) :
  w(w(s8, 4107, 1), 4108, r(s8, 4116));

fn http_apply_te(s:ints, vs:int, vlen:int) -> ints =
  (r(s, 4109) == 1) ? w(s, 4096, 18) :
  (r(s, 4107) == 1) ? w(s, 4096, 11) :
  (match_chunked_val(s, vs, vlen) == 0) ? w(s, 4096, 19) :
  w(w(s, 4109, 1), 4110, 1);

fn http_store_hdr_cl_te(s:ints, cpos:int, nlen:int, vs:int, vlen:int) -> ints =
  (match_cl_name(s, cpos, nlen) == 1) ? http_apply_cl(s, vs, vlen) :
  (match_te_name(s, cpos, nlen) == 1) ? http_apply_te(s, vs, vlen) : s;

fn http_validate_and_store_hdr(s:ints, lstart:int, lend:int) -> ints =
  (r(s, 4096) != 0) ? s :
  let llen = lend - lstart in
  (llen <= 0) ? w(s, 4096, 7) :
  (r(s, lstart) == 32 || r(s, lstart) == 9) ? w(s, 4096, 10) :
  let hc = r(s, 4106) in
  (hc >= 16) ? w(s, 4096, 14) :
  let s1 = iterate(find_colon_step, llen, w(s, 4126, 0), lstart) in
  let colon = r(s1, 4126) in
  (colon <= lstart) ? w(s1, 4096, 7) :
  let nlen = colon - lstart in
  let s2 = iterate(check_hdr_name_step, nlen, s1, lstart) in
  (r(s2, 4096) != 0) ? s2 :
  let vs0 = colon + 1 in
  let s3 = iterate(trim_val_left_step, lend - vs0, w(s2, 4115, vs0), lend) in
  let vs = r(s3, 4115) in
  let s4 = iterate(trim_val_right_step, lend - vs, w(s3, 4116, lend), vs) in
  let ve = r(s4, 4116) in
  let vlen = ve - vs in
  let s5 = iterate(check_hdr_val_step, vlen, s4, vs) in
  (r(s5, 4096) != 0) ? s5 :
  let cpos = r(s5, 4118) in
  (cpos + nlen > 4096) ? w(s5, 4096, 14) :
  let s6 = lower_copy(s5, lstart, cpos, nlen) in
  let slot = 3072 + hc * 4 in
  let s7 = w(w(w(w(w(w(s6, slot, cpos), slot + 1, nlen), slot + 2, vs), slot + 3, vlen),
             4106, hc + 1), 4118, cpos + nlen) in
  http_store_hdr_cl_te(s7, cpos, nlen, vs, vlen);

fn find_crlf_step(s:ints, i:int, start:int, total_len:int) -> ints =
  let p = r(s, 4115) in
  let done = r(s, 4127) in
  (done != 0 || r(s, 4096) != 0) ? s :
  (p >= total_len) ? w(s, 4096, 1) :
  let b = r(s, p) in
  (b == 0) ? w(s, 4096, 9) : // NUL byte injection
  (b == 13) ? (
    (p + 1 >= total_len) ? w(s, 4096, 1) :
    (r(s, p + 1) == 10) ? w(w(s, 4127, 1), 4115, p) :
    w(s, 4096, 8) // bare CR injection
  ) :
  (b == 10) ? w(s, 4096, 8) : // bare LF injection
  w(s, 4115, p + 1);

fn find_line_end(s:ints, start:int, total_len:int) -> ints =
  let lim = total_len - start in
  (lim <= 0) ? w(s, 4096, 1) :
  let s1 = iterate(find_crlf_step, lim, w(w(s, 4115, start), 4127, 0), start, total_len) in
  (r(s1, 4096) != 0) ? s1 :
  (r(s1, 4127) == 0) ? w(s1, 4096, 1) : s1;

fn scan_hdrs_step(s:ints, i:int, total_len:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4111) != 0) ? s :
  let lstart = r(s, 4125) in
  (lstart - 0 > 512) ? w(s, 4096, 14) : // oversized header section
  let s1 = find_line_end(s, lstart, total_len) in
  (r(s1, 4096) != 0) ? s1 :
  let lend = r(s1, 4115) in
  (lend > 512) ? w(s1, 4096, 14) :
  (lend == lstart) ?
    // Empty line ends header section
    w(w(w(s1, 4111, lend + 2), 4112, lend + 2), 4117, lend + 2) :
  let s2 = http_validate_and_store_hdr(s1, lstart, lend) in
  w(s2, 4125, lend + 2);

fn check_method_step(s:ints, i:int, off:int) -> ints =
  (r(s, 4096) != 0) ? s :
  (is_tchar(r(s, off + i)) == 0) ? w(s, 4096, 3) : s;

fn check_target_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) in
  (r(s, 4096) != 0) ? s :
  (b == 0) ? w(s, 4096, 9) :
  (b <= 32 || b == 127) ? w(s, 4096, 4) : s;

fn find_sp1_step(s:ints, i:int) -> ints =
  (r(s, 4116) > 0) ? s :
  (r(s, i) == 32) ? w(s, 4116, i) : s;

fn find_sp2_step(s:ints, i:int, start:int) -> ints =
  (r(s, 4128) > 0) ? s :
  (r(s, start + i) == 32) ? w(s, 4128, start + i) : s;

fn http_parse_start_req(s:ints, lend:int) -> ints =
  let s1 = iterate(find_sp1_step, lend, w(s, 4116, 0)) in
  let sp1 = r(s1, 4116) in
  (sp1 <= 0) ? w(s1, 4096, 2) :
  let s2 = iterate(check_method_step, sp1, s1, 0) in
  (r(s2, 4096) != 0) ? s2 :
  let tstart = sp1 + 1 in
  let s3 = iterate(find_sp2_step, lend - tstart, w(s2, 4128, 0), tstart) in
  let sp2 = r(s3, 4128) in
  (sp2 <= tstart) ? w(s3, 4096, 2) :
  let tlen = sp2 - tstart in
  let s4 = iterate(check_target_step, tlen, s3, tstart) in
  (r(s4, 4096) != 0) ? s4 :
  let vstart = sp2 + 1 in
  let vlen = lend - vstart in
  (vlen != 8 || match_http11(s4, vstart) == 0) ? w(s4, 4096, 5) :
  w(w(w(w(w(w(s4, 4097, 0), 4098, 0), 4099, sp1), 4100, tstart), 4101, tlen), 4105, 1);

fn http_parse_start_resp(s:ints, lend:int) -> ints =
  (lend < 12) ? w(s, 4096, 2) :
  (match_http11(s, 0) == 0) ? w(s, 4096, 5) :
  (r(s, 8) != 32) ? w(s, 4096, 2) :
  let d0 = r(s, 9) in
  let d1 = r(s, 10) in
  let d2 = r(s, 11) in
  (is_digit(d0) == 0 || is_digit(d1) == 0 || is_digit(d2) == 0) ? w(s, 4096, 6) :
  let code = (d0 - 48) * 100 + (d1 - 48) * 10 + (d2 - 48) in
  (code < 100 || code > 599) ? w(s, 4096, 6) :
  (lend > 12 && r(s, 12) != 32) ? w(s, 4096, 6) :
  let roff = (lend > 12) ? 13 : 12 in
  let rlen = (lend > 12) ? (lend - 13) : 0 in
  w(w(w(w(w(s, 4097, 1), 4102, code), 4103, roff), 4104, rlen), 4105, 1);

fn http_parse_init(s:ints) -> ints =
  w(zero_range(s, 4096, 32), 4118, 3584);

fn http_parse_message(s:ints, total_len:int) -> ints =
  let s0 = http_parse_init(s) in
  (total_len < 12) ? w(s0, 4096, 1) :
  let s1 = find_line_end(s0, 0, total_len) in
  (r(s1, 4096) != 0) ? s1 :
  let lend = r(s1, 4115) in
  (lend > 512) ? w(s1, 4096, 14) :
  let is_resp = (lend >= 5 && r(s1, 0) == 72 && r(s1, 1) == 84 &&
                 r(s1, 2) == 84 && r(s1, 3) == 80 && r(s1, 4) == 47) ? 1 : 0 in
  let s2 = (is_resp == 1) ? http_parse_start_resp(s1, lend) : http_parse_start_req(s1, lend) in
  (r(s2, 4096) != 0) ? s2 :
  let s3 = iterate(scan_hdrs_step, 20, w(s2, 4125, lend + 2), total_len) in
  (r(s3, 4096) != 0) ? s3 :
  (r(s3, 4111) == 0) ? w(s3, 4096, 1) :
  // Determine body length if Content-Length is present
  let boff = r(s3, 4112) in
  let has_cl = r(s3, 4107) in
  let clv = r(s3, 4108) in
  (has_cl == 1) ? (
    (boff + clv > total_len) ? w(s3, 4096, 1) :
    w(s3, 4113, clv)
  ) :
  w(s3, 4113, (r(s3, 4109) == 1) ? 0 : (total_len - boff));

// Look up canonical lowercase header name stored in s[4352..4352+len-1]
fn eq_exact_into(s:ints, a:int, b:int, len:int) -> ints =
  iterate(eq_exact_step, len, w(s, 4116, 1), a, b);

fn hdr_lookup_step(s:ints, i:int, qoff:int, qlen:int) -> ints =
  (r(s, 4117) >= 0) ? s :
  let slot = 3072 + i * 4 in
  let n_off = r(s, slot) in
  let n_len = r(s, slot + 1) in
  (n_len != qlen) ? s :
  let s1 = eq_exact_into(s, n_off, qoff, qlen) in
  (r(s1, 4116) == 1) ? w(s1, 4117, i) : s1;

fn hdr_lookup_into(s:ints, qoff:int, qlen:int) -> ints =
  iterate(hdr_lookup_step, r(s, 4106), w(s, 4117, -1), qoff, qlen);

// ---------------------------------------------------------------------------
// HTTP/1.1 Chunked Transfer-Encoding Decode & Encode (RFC 9112 §7.1)
// ---------------------------------------------------------------------------
fn chunk_dec_step(s:ints, i:int, in_end:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4119) != 0) ? s :
  let p = r(s, 4115) in
  let st = r(s, 4122) in
  (p >= in_end) ? w(s, 4096, 17) :
  let b = r(s, p) in
  (st == 0) ? (
    // Reading hex chunk size line (optional ;ext after hex digits)
    (b == 13) ? (
      (p + 1 >= in_end || r(s, p + 1) != 10) ? w(s, 4096, 17) :
      (r(s, 4123) == 0) ? w(s, 4096, 16) :
      let csz = r(s, 4120) in
      (csz > 256) ? w(s, 4096, 15) :
      (csz == 0) ?
        w(w(s, 4115, p + 2), 4122, 4) : // expect final CRLF
        w(w(w(s, 4115, p + 2), 4121, csz), 4122, 1)
    ) :
    (b == 10) ? w(s, 4096, 17) :
    (r(s, 4124) == 1) ? (
      (b == 0) ? w(s, 4096, 9) : w(s, 4115, p + 1)
    ) :
    (b == 59) ? (
      (r(s, 4123) == 0) ? w(s, 4096, 16) :
      w(w(s, 4124, 1), 4115, p + 1)
    ) :
    let hv = hex_val(b) in
    (hv < 0) ? w(s, 4096, 16) :
    let cur = r(s, 4120) in
    (cur > 65536) ? w(s, 4096, 15) :
    w(w(w(s, 4120, cur * 16 + hv), 4123, r(s, 4123) + 1), 4115, p + 1)
  ) :
  (st == 1) ? (
    // Reading chunk data bytes
    let outl = r(s, 4114) in
    (outl >= 256) ? w(s, 4096, 15) :
    let rem = r(s, 4121) - 1 in
    let s1 = w(w(w(s, 1024 + outl, b), 4114, outl + 1), 4115, p + 1) in
    (rem == 0) ? w(w(s1, 4121, 0), 4122, 2) : w(s1, 4121, rem)
  ) :
  (st == 2) ? (
    // Expect CRLF after chunk data
    (b != 13 || p + 1 >= in_end || r(s, p + 1) != 10) ? w(s, 4096, 17) :
    w(w(w(w(w(s, 4115, p + 2), 4122, 0), 4120, 0), 4123, 0), 4124, 0)
  ) :
  (st == 4) ? (
    // Expect terminating CRLF after 0\r\n
    (b != 13 || p + 1 >= in_end || r(s, p + 1) != 10) ? w(s, 4096, 17) :
    w(w(s, 4115, p + 2), 4119, 1)
  ) : w(s, 4096, 17);

fn http_chunked_decode(s:ints, in_off:int, in_len:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s,
    4096, 0), 4114, 0), 4115, in_off), 4119, 0),
    4120, 0), 4121, 0), 4122, 0), 4123, 0) in
  let s1 = w(s0, 4124, 0) in
  let s2 = iterate(chunk_dec_step, in_len + 4, s1, in_off + in_len) in
  (r(s2, 4096) != 0) ? s2 :
  (r(s2, 4119) == 0) ? w(s2, 4096, 17) : s2;

fn hex_char(v:int) -> int = (v < 10) ? (48 + v) : (87 + v);

// Encode single chunk at dst = 1024 + out_len from src[0..len-1]
fn http_chunk_emit(s:ints, src_off:int, len:int, dst_off:int) -> ints =
  (len <= 0) ? s :
  (len < 16) ?
    let s1 = w(w(w(s, dst_off, hex_char(len)), dst_off + 1, 13), dst_off + 2, 10) in
    let s2 = copy_range(s1, src_off, dst_off + 3, len) in
    w(w(w(s2, dst_off + 3 + len, 13), dst_off + 4 + len, 10), 4114, dst_off - 1024 + len + 5) :
  let hi = (len >> 4) & 15 in
  let lo = len & 15 in
  let s1 = w(w(w(w(s, dst_off, hex_char(hi)), dst_off + 1, hex_char(lo)), dst_off + 2, 13), dst_off + 3, 10) in
  let s2 = copy_range(s1, src_off, dst_off + 4, len) in
  w(w(w(s2, dst_off + 4 + len, 13), dst_off + 5 + len, 10), 4114, dst_off - 1024 + len + 6);

fn http_chunk_emit_end(s:ints, dst_off:int) -> ints =
  w(w(w(w(w(s, dst_off, 48), dst_off + 1, 13), dst_off + 2, 10), dst_off + 3, 13), dst_off + 4, 10);

// Serialize minimal GET request into s[1024..]
fn http_ser_get(s:ints, target_off:int, target_len:int, host_off:int, host_len:int) -> ints =
  let s1 = w(w(w(w(s, 1024, 71), 1025, 69), 1026, 84), 1027, 32) in // "GET "
  let s2 = copy_range(s1, target_off, 1028, target_len) in
  let p1 = 1028 + target_len in
  let s3 = w(w(w(w(w(w(w(w(w(w(w(s2,
    p1, 32), p1 + 1, 72), p1 + 2, 84), p1 + 3, 84), p1 + 4, 80),
    p1 + 5, 47), p1 + 6, 49), p1 + 7, 46), p1 + 8, 49), p1 + 9, 13), p1 + 10, 10) in
  let p2 = p1 + 11 in
  let s4 = w(w(w(w(w(w(s3,
    p2, 72), p2 + 1, 111), p2 + 2, 115), p2 + 3, 116), p2 + 4, 58), p2 + 5, 32) in
  let p3 = p2 + 6 in
  let s5 = copy_range(s4, host_off, p3, host_len) in
  let p4 = p3 + host_len in
  w(w(w(w(w(s5, p4, 13), p4 + 1, 10), p4 + 2, 13), p4 + 3, 10), 4114, (p4 + 4) - 1024);

// ---------------------------------------------------------------------------
// SSE Stream Decoder (WHATWG EventSource) — strict UTF-8 & CRLF, linear s:ints
// Input: s[2048..2048+in_len-1]
// ---------------------------------------------------------------------------
fn utf8_step(s:ints, i:int, base:int) -> ints =
  (r(s, 4224) != 0) ? s :
  let b = r(s, base + i) in
  let rem = r(s, 4241) in
  (rem > 0) ? (
    // Continuation byte must be 0x80..0xBF
    ((b & 192) != 128) ? w(s, 4224, 2) :
    let b1 = r(s, 4242) in
    // Check special constraints on first continuation byte
    (b1 == 224 && b < 160) ? w(s, 4224, 2) : // overlong 3-byte
    (b1 == 237 && b > 159) ? w(s, 4224, 2) : // UTF-16 surrogate
    (b1 == 240 && b < 144) ? w(s, 4224, 2) : // overlong 4-byte
    (b1 == 244 && b > 143) ? w(s, 4224, 2) : // > U+10FFFF
    w(w(s, 4241, rem - 1), 4242, 0)
  ) :
  // Lead byte
  (b < 128) ? (b == 0 ? w(s, 4224, 4) : s) :
  (b >= 194 && b <= 223) ? w(w(s, 4241, 1), 4242, 0) :
  (b >= 224 && b <= 239) ? w(w(s, 4241, 2), 4242, b) :
  (b >= 240 && b <= 244) ? w(w(s, 4241, 3), 4242, b) :
  w(s, 4224, 2); // overlong C0/C1, lone continuation 80..BF, F5..FF

fn sse_validate_utf8(s:ints, base:int, len:int) -> ints =
  let s1 = iterate(utf8_step, len, w(w(s, 4241, 0), 4242, 0), base) in
  (r(s1, 4224) != 0) ? s1 :
  (r(s1, 4241) != 0) ? w(s1, 4224, 2) : s1;

fn sse_parse_retry_step(s:ints, i:int, off:int) -> ints =
  (r(s, 4224) != 0) ? s :
  let b = r(s, off + i) in
  (is_digit(b) == 0) ? w(s, 4224, 5) :
  let cur = r(s, 4247) in
  (cur > 100000000) ? w(s, 4224, 5) :
  w(s, 4247, cur * 10 + (b - 48));

fn sse_find_colon_step(s:ints, i:int, start:int) -> ints =
  (r(s, 4246) > 0) ? s :
  (r(s, start + i) == 58) ? w(s, 4246, start + i) : s;

fn sse_match_data(s:ints, off:int, len:int) -> int =
  (len == 4 && r(s, off) == 100 && r(s, off + 1) == 97 && r(s, off + 2) == 116 && r(s, off + 3) == 97) ? 1 : 0;

fn sse_match_event(s:ints, off:int, len:int) -> int =
  (len == 5 && r(s, off) == 101 && r(s, off + 1) == 118 && r(s, off + 2) == 101 && r(s, off + 3) == 110 && r(s, off + 4) == 116) ? 1 : 0;

fn sse_match_id(s:ints, off:int, len:int) -> int =
  (len == 2 && r(s, off) == 105 && r(s, off + 1) == 100) ? 1 : 0;

fn sse_match_retry(s:ints, off:int, len:int) -> int =
  (len == 5 && r(s, off) == 114 && r(s, off + 1) == 101 && r(s, off + 2) == 116 && r(s, off + 3) == 114 && r(s, off + 4) == 121) ? 1 : 0;

fn sse_process_line(s:ints, lstart:int, lend:int) -> ints =
  (r(s, 4224) != 0) ? s :
  let llen = lend - lstart in
  (llen == 0) ? (
    // Blank line: dispatch event if data was seen
    (r(s, 4233) == 1) ?
      let dlen = r(s, 4226) in
      // Strip trailing LF added after last data: line
      let final_dlen = (dlen > 0 && r(s, 2560 + dlen - 1) == 10) ? (dlen - 1) : dlen in
      w(w(w(w(w(w(w(w(w(s,
        4225, r(s, 4225) + 1),
        4235, final_dlen),
        4236, r(s, 4227)),
        4237, r(s, 4228)),
        4238, r(s, 4229)),
        4239, r(s, 4240)),
        4233, 0),
        4226, 0),
        4240, 0) :
      s
  ) :
  // Comment line starts with ':'
  (r(s, lstart) == 58) ? w(s, 4230, r(s, 4230) + 1) :
  let s1 = iterate(sse_find_colon_step, llen, w(s, 4246, 0), lstart) in
  let colon = r(s1, 4246) in
  let flen = (colon > 0) ? (colon - lstart) : llen in
  let vs0 = (colon > 0) ? (colon + 1) : lend in
  // Strip at most ONE leading space after colon per WHATWG SSE spec
  let vs = (vs0 < lend && r(s1, vs0) == 32) ? (vs0 + 1) : vs0 in
  let vlen = lend - vs in
  (sse_match_data(s1, lstart, flen) == 1) ? (
    let dlen = r(s1, 4226) in
    (dlen + vlen + 1 > 256) ? w(s1, 4224, 7) :
    let s2 = copy_range(s1, vs, 2560 + dlen, vlen) in
    w(w(w(w(s2, 2560 + dlen + vlen, 10), 4226, dlen + vlen + 1), 4233, 1), 4240, r(s2, 4240) + 1)
  ) :
  (sse_match_event(s1, lstart, flen) == 1) ? (
    (vlen > 64) ? w(s1, 4224, 7) :
    w(copy_range(s1, vs, 2816, vlen), 4227, vlen)
  ) :
  (sse_match_id(s1, lstart, flen) == 1) ? (
    (vlen > 64) ? w(s1, 4224, 7) :
    w(copy_range(s1, vs, 2880, vlen), 4228, vlen)
  ) :
  (sse_match_retry(s1, lstart, flen) == 1) ? (
    (vlen <= 0) ? w(s1, 4224, 5) :
    let s2 = iterate(sse_parse_retry_step, vlen, w(s1, 4247, 0), vs) in
    (r(s2, 4224) != 0) ? s2 : w(s2, 4229, r(s2, 4247))
  ) : s1;

fn sse_scan_step(s:ints, i:int, in_end:int) -> ints =
  (r(s, 4224) != 0) ? s :
  let p = 2048 + i in
  let b = r(s, p) in
  let has_cr = r(s, 4243) in
  (has_cr == 1) ? (
    // Must be LF after CR
    (b != 10) ? w(s, 4224, 3) :
    let ls = r(s, 4232) in
    let s1 = sse_process_line(w(s, 4243, 0), ls, p - 1) in
    w(s1, 4232, p + 1)
  ) :
  (b == 13) ? w(s, 4243, 1) :
  (b == 10) ? (
    let ls = r(s, 4232) in
    let s1 = sse_process_line(s, ls, p) in
    w(s1, 4232, p + 1)
  ) : s;

fn sse_parse_stream(s:ints, in_len:int) -> ints =
  let s0 = w(w(zero_range(s, 4224, 24), 4229, -1), 4232, 2048) in
  let s1 = sse_validate_utf8(s0, 2048, in_len) in
  (r(s1, 4224) != 0) ? s1 :
  let s2 = iterate(sse_scan_step, in_len, s1, 2048 + in_len) in
  (r(s2, 4224) != 0) ? s2 :
  (r(s2, 4243) == 1) ? w(s2, 4224, 3) : s2; // trailing bare CR

// ---------------------------------------------------------------------------
// Test buffer writers (compact helpers)
// ---------------------------------------------------------------------------
fn put_crlf(s:ints, o:int) -> ints = w(w(s, o, 13), o + 1, 10);
fn put_get_v1_chat(s:ints) -> ints =
  // "GET /v1/chat HTTP/1.1\r\n" (23 bytes)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    0,71),1,69),2,84),3,32),4,47),5,118),6,49),7,47),
    8,99),9,104),10,97),11,116),12,32),13,72),14,84),15,84),
    16,80),17,47),18,49),19,46),20,49),21,13),22,10);

fn put_host_api(s:ints, o:int) -> ints =
  // "Host: api.local\r\n" (17 bytes)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o,72),o+1,111),o+2,115),o+3,116),o+4,58),o+5,32),
    o+6,97),o+7,112),o+8,105),o+9,46),o+10,108),o+11,111),
    o+12,99),o+13,97),o+14,108),o+15,13),o+16,10);

fn put_cl_prefix(s:ints, o:int) -> ints =
  // "Content-Length: " (16 bytes)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o,67),o+1,111),o+2,110),o+3,116),o+4,101),o+5,110),o+6,116),o+7,45),
    o+8,76),o+9,101),o+10,110),o+11,103),o+12,116),o+13,104),o+14,58),o+15,32);

fn put_te_chunked(s:ints, o:int) -> ints =
  // "Transfer-Encoding: chunked\r\n" (28 bytes)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o,84),o+1,114),o+2,97),o+3,110),o+4,115),o+5,102),o+6,101),o+7,114),
    o+8,45),o+9,69),o+10,110),o+11,99),o+12,111),o+13,100),o+14,105),
    o+15,110),o+16,103),o+17,58),o+18,32),o+19,99),o+20,104),o+21,117),
    o+22,110),o+23,107),o+24,101),o+25,100),o+26,13),o+27,10);

fn put_http_200(s:ints) -> ints =
  // "HTTP/1.1 200 OK\r\n" (17 bytes)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    0,72),1,84),2,84),3,80),4,47),5,49),6,46),7,49),8,32),
    9,50),10,48),11,48),12,32),13,79),14,75),15,13),16,10);

// ---------------------------------------------------------------------------
// 32 Checks: 1..20 HTTP/1.1, 21..32 SSE
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  // Valid GET request with Host, User-Agent, Connection: close
  let s1 = put_host_api(put_get_v1_chat(s), 23) in
  let s2 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s1,
    40,85),41,115),42,101),43,114),44,45),45,65),46,103),47,101),48,110),49,116),50,58),51,32),52,103),53,115),54,13),55,10),
    56,67) in // "User-Agent: gs\r\n" (16B) -> 56
  let s3 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s2,
    57,111),58,110),59,110),60,101),61,99),62,116),63,105),64,111),65,110),66,58),67,32),
    68,99),69,108),70,111),71,115),72,101),73,13),74,10) in // "Connection: close\r\n" (19B) -> 75
  let s4 = put_crlf(s3, 75) in
  let s5 = http_parse_message(s4, 77) in
  let ok = (r(s5, 4096) == 0 && r(s5, 4097) == 0 && r(s5, 4099) == 3 && r(s5, 4101) == 8 && r(s5, 4105) == 1 && r(s5, 4106) == 3) ? 1 : 0 in
  rec(s5, 1, ok);

fn chk_02(s:ints) -> ints =
  // Valid POST with Content-Length: 5 and body "hello"
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    0,80),1,79),2,83),3,84),4,32),5,47),6,97),7,32),8,72),9,84),10,84),11,80),12,47),13,49),14,46),15,49),16,13),17,10) in
  let s2 = put_crlf(w(put_cl_prefix(s1, 18), 34, 53), 35) in // "Content-Length: 5\r\n" -> 37
  let s3 = w(w(w(w(w(put_crlf(s2, 37), 39, 104), 40, 101), 41, 108), 42, 108), 43, 111) in
  let s4 = http_parse_message(s3, 44) in
  let ok = (r(s4, 4096) == 0 && r(s4, 4107) == 1 && r(s4, 4108) == 5 && r(s4, 4113) == 5 && r(s4, r(s4, 4112)) == 104) ? 1 : 0 in
  rec(s4, 2, ok);

fn chk_03(s:ints) -> ints =
  // Valid HTTP/1.1 200 OK response with body "pong"
  let s1 = put_crlf(w(put_cl_prefix(put_http_200(s), 17), 33, 52), 34) in // 36
  let s2 = w(w(w(w(put_crlf(s1, 36), 38, 112), 39, 111), 40, 110), 41, 103) in
  let s3 = http_parse_message(s2, 42) in
  let ok = (r(s3, 4096) == 0 && r(s3, 4097) == 1 && r(s3, 4102) == 200 && r(s3, 4113) == 4) ? 1 : 0 in
  rec(s3, 3, ok);

fn chk_04(s:ints) -> ints =
  // Header canonicalization: "X-TEST: val\r\n" -> lookup "x-test"
  let s1 = put_get_v1_chat(s) in
  let s2 = w(w(w(w(w(w(w(w(w(w(w(w(w(s1,
    23,88),24,45),25,84),26,69),27,83),28,84),29,58),30,32),31,118),32,97),33,108),34,13),35,10) in
  let s3 = put_crlf(s2, 36) in
  let s4 = http_parse_message(s3, 38) in
  let s5 = w(w(w(w(w(w(s4, 4352, 120), 4353, 45), 4354, 116), 4355, 101), 4356, 115), 4357, 116) in
  let s6 = hdr_lookup_into(s5, 4352, 6) in
  let ok = (r(s6, 4096) == 0 && r(s6, 4117) == 0 && r(s6, 3075) == 3) ? 1 : 0 in
  rec(s6, 4, ok);

fn chk_05(s:ints) -> ints =
  // Request serialization roundtrip
  let s1 = w(w(w(w(w(s, 4360, 47), 4361, 112), 4362, 105), 4363, 110), 4364, 103) in // "/ping"
  let s2 = w(w(w(w(w(s1, 4370, 97), 4371, 46), 4372, 99), 4373, 111), 4374, 109) in // "a.com"
  let s3 = http_ser_get(s2, 4360, 5, 4370, 5) in
  let slen = r(s3, 4114) in
  let s4 = copy_range(s3, 1024, 0, slen) in
  let s5 = http_parse_message(s4, slen) in
  let ok = (r(s5, 4096) == 0 && r(s5, 4099) == 3 && r(s5, 4101) == 5 && r(s5, 4106) == 1) ? 1 : 0 in
  rec(s5, 5, ok);

fn chk_06(s:ints) -> ints =
  // Chunked decode: "4\r\nWiki\r\n5\r\npedia\r\n0\r\n\r\n" -> "Wikipedia" (9 bytes)
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    0,52),1,13),2,10),3,87),4,105),5,107),6,105),7,13),8,10),
    9,53),10,13),11,10),12,112),13,101),14,100),15,105),16,97),17,13),18,10),
    19,48),20,13),21,10),22,13),23,10) in
  let s2 = http_chunked_decode(s1, 0, 24) in
  let ok = (r(s2, 4096) == 0 && r(s2, 4114) == 9 && r(s2, 1024) == 87 && r(s2, 1032) == 97) ? 1 : 0 in
  rec(s2, 6, ok);

fn chk_07(s:ints) -> ints =
  // Chunked encode -> decode roundtrip ("abcde" + "12345")
  let s1 = w(w(w(w(w(w(w(w(w(w(s,
    4380,97),4381,98),4382,99),4383,100),4384,101),
    4385,49),4386,50),4387,51),4388,52),4389,53) in
  let s2 = http_chunk_emit(s1, 4380, 5, 1024) in
  let d1 = 1024 + r(s2, 4114) in
  let s3 = http_chunk_emit(s2, 4385, 5, d1) in
  let d2 = 1024 + r(s3, 4114) in
  let s4 = http_chunk_emit_end(s3, d2) in
  let total = (d2 + 5) - 1024 in
  let s5 = copy_range(s4, 1024, 0, total) in
  let s6 = http_chunked_decode(s5, 0, total) in
  let ok0 = (r(s6, 4096) == 0 && r(s6, 4114) == 10) ? 1 : 0 in
  let s7 = eq_exact_into(s6, 4380, 1024, 10) in
  let ok = (ok0 == 1 && r(s7, 4116) == 1) ? 1 : 0 in
  rec(s7, 7, ok);

fn chk_08(s:ints) -> ints =
  // Chunked hex uppercase + extension: "A;e=1\r\n0123456789\r\n0\r\n\r\n"
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    0,65),1,59),2,101),3,61),4,49),5,13),6,10),
    7,48),8,49),9,50),10,51),11,52),12,53),13,54),14,55),15,56),16,57),
    17,13),18,10),19,48),20,13),21,10),22,13),23,10) in
  let s2 = http_chunked_decode(s1, 0, 24) in
  let ok = (r(s2, 4096) == 0 && r(s2, 4114) == 10 && r(s2, 1024) == 48 && r(s2, 1033) == 57) ? 1 : 0 in
  rec(s2, 8, ok);

fn chk_09(s:ints) -> ints =
  // 204 No Content response
  let s1 = w(put_http_200(s), 11, 52) in // "204"
  let s2 = put_crlf(s1, 17) in
  let s3 = http_parse_message(s2, 19) in
  let ok = (r(s3, 4096) == 0 && r(s3, 4102) == 204 && r(s3, 4113) == 0) ? 1 : 0 in
  rec(s3, 9, ok);

fn chk_10(s:ints) -> ints =
  // Duplicate non-CL header allowed
  let s1 = put_get_v1_chat(s) in
  let s2 = w(w(w(w(w(w(s1, 23, 88), 24, 58), 25, 32), 26, 97), 27, 13), 28, 10) in
  let s3 = w(w(w(w(w(w(s2, 29, 88), 30, 58), 31, 32), 32, 98), 33, 13), 34, 10) in
  let s4 = put_crlf(s3, 35) in
  let s5 = http_parse_message(s4, 37) in
  let ok = (r(s5, 4096) == 0 && r(s5, 4106) == 2) ? 1 : 0 in
  rec(s5, 10, ok);

fn chk_11(s:ints) -> ints =
  // NEG: CL + TE request smuggling -> err 11
  let s1 = put_crlf(w(put_cl_prefix(put_get_v1_chat(s), 23), 39, 53), 40) in // 42
  let s2 = put_crlf(put_te_chunked(s1, 42), 70) in
  let s3 = http_parse_message(s2, 72) in
  rec(s3, 11, (r(s3, 4096) == 11) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // NEG: Duplicate Content-Length (same value) -> err 12
  let s1 = put_crlf(w(put_cl_prefix(put_get_v1_chat(s), 23), 39, 53), 40) in // 42
  let s2 = put_crlf(w(put_cl_prefix(s1, 42), 58, 53), 59) in // 61
  let s3 = put_crlf(s2, 61) in
  let s4 = http_parse_message(s3, 63) in
  rec(s4, 12, (r(s4, 4096) == 12) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // NEG: Duplicate Content-Length (different values) -> err 12
  let s1 = put_crlf(w(put_cl_prefix(put_get_v1_chat(s), 23), 39, 53), 40) in // 42
  let s2 = put_crlf(w(put_cl_prefix(s1, 42), 58, 57), 59) in // 61
  let s3 = put_crlf(s2, 61) in
  let s4 = http_parse_message(s3, 63) in
  rec(s4, 13, (r(s4, 4096) == 12) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // NEG: Bare LF CRLF injection -> err 8
  let s1 = put_get_v1_chat(s) in
  let s2 = w(w(w(w(w(s1, 23, 88), 24, 58), 25, 32), 26, 97), 27, 10) in // bare LF
  let s3 = put_crlf(s2, 28) in
  let s4 = http_parse_message(s3, 30) in
  rec(s4, 14, (r(s4, 4096) == 8) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  // NEG: NUL byte injection in header value -> err 9
  let s1 = put_get_v1_chat(s) in
  let s2 = w(w(w(w(w(w(w(s1, 23, 88), 24, 58), 25, 32), 26, 97), 27, 0), 28, 13), 29, 10) in
  let s3 = put_crlf(s2, 30) in
  let s4 = http_parse_message(s3, 32) in
  rec(s4, 15, (r(s4, 4096) == 9) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // NEG: obs-fold header continuation -> err 10
  let s1 = put_host_api(put_get_v1_chat(s), 23) in // 40
  let s2 = w(w(w(w(w(s1, 40, 32), 41, 102), 42, 111), 43, 13), 44, 10) in
  let s3 = put_crlf(s2, 45) in
  let s4 = http_parse_message(s3, 47) in
  rec(s4, 16, (r(s4, 4096) == 10) ? 1 : 0);

fn fill_a_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 97);

fn chk_17(s:ints) -> ints =
  // NEG: Oversized header (> 512 bytes) -> err 14
  let s1 = put_get_v1_chat(s) in
  let s2 = w(w(w(s1, 23, 88), 24, 58), 25, 32) in
  let s3 = iterate(fill_a_step, 500, s2, 26) in
  let s4 = put_crlf(put_crlf(s3, 526), 528) in
  let s5 = http_parse_message(s4, 530) in
  rec(s5, 17, (r(s5, 4096) == 14) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  // NEG: Oversized body (Content-Length: 999 > 256) -> err 15
  let s1 = put_cl_prefix(put_get_v1_chat(s), 23) in // 39
  let s2 = put_crlf(put_crlf(w(w(w(s1, 39, 57), 40, 57), 41, 57), 42), 44) in
  let s3 = http_parse_message(s2, 46) in
  rec(s3, 18, (r(s3, 4096) == 15) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  // NEG: Bad chunk hex ("Z\r\n") and truncated chunk ("5\r\nabc")
  let s1 = w(w(w(w(s, 0, 90), 1, 13), 2, 10), 3, 97) in
  let e1 = r(http_chunked_decode(s1, 0, 4), 4096) in
  let s2 = w(w(w(w(w(w(s1, 0, 53), 1, 13), 2, 10), 3, 97), 4, 98), 5, 99) in
  let e2 = r(http_chunked_decode(s2, 0, 6), 4096) in
  rec(s2, 19, (e1 == 16 && e2 == 17) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  // NEG: Unsupported HTTP/2.0 version -> err 5, missing CRLFCRLF -> err 1
  let s1 = put_crlf(w(put_get_v1_chat(s), 20, 48), 23) in // HTTP/1.0
  let e1 = r(http_parse_message(s1, 25), 4096) in
  let s2 = put_host_api(put_get_v1_chat(s1), 23) in // no final CRLF
  let e2 = r(http_parse_message(s2, 40), 4096) in
  rec(s2, 20, (e1 == 5 && e2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// SSE Checks (21..32)
// ---------------------------------------------------------------------------
fn put_data_pfx(s:ints, o:int) -> ints =
  // "data: " (6 bytes)
  w(w(w(w(w(w(s, o,100),o+1,97),o+2,116),o+3,97),o+4,58),o+5,32);

fn chk_21(s:ints) -> ints =
  // Simple "data: hello\n\n"
  let s1 = w(w(w(w(w(w(w(put_data_pfx(s, 2048),
    2054,104),2055,101),2056,108),2057,108),2058,111),2059,10),2060,10) in
  let s2 = sse_parse_stream(s1, 13) in
  let ok = (r(s2, 4224) == 0 && r(s2, 4225) == 1 && r(s2, 4235) == 5 && r(s2, 2560) == 104 && r(s2, 2564) == 111) ? 1 : 0 in
  rec(s2, 21, ok);

fn chk_22(s:ints) -> ints =
  // Multiline "data: ab\ndata: cd\n\n" -> "ab\ncd" (len=5, lines=2)
  let s1 = w(w(w(put_data_pfx(s, 2048), 2054, 97), 2055, 98), 2056, 10) in
  let s2 = w(w(w(w(put_data_pfx(s1, 2057), 2063, 99), 2064, 100), 2065, 10), 2066, 10) in
  let s3 = sse_parse_stream(s2, 19) in
  let ok = (r(s3, 4224) == 0 && r(s3, 4225) == 1 && r(s3, 4235) == 5 && r(s3, 4239) == 2 && r(s3, 2562) == 10) ? 1 : 0 in
  rec(s3, 22, ok);

fn chk_23(s:ints) -> ints =
  // event: msg\nid: 42\nretry: 3000\ndata: ok\n\n
  let s1 = w(w(w(w(w(w(w(w(w(w(w(s,
    2048,101),2049,118),2050,101),2051,110),2052,116),2053,58),2054,32),
    2055,109),2056,115),2057,103),2058,10) in
  let s2 = w(w(w(w(w(w(w(s1,
    2059,105),2060,100),2061,58),2062,32),2063,52),2064,50),2065,10) in
  let s3 = w(w(w(w(w(w(w(w(w(w(w(w(s2,
    2066,114),2067,101),2068,116),2069,114),2070,121),2071,58),2072,32),
    2073,51),2074,48),2075,48),2076,48),2077,10) in
  let s4 = w(w(w(w(put_data_pfx(s3, 2078), 2084, 111), 2085, 107), 2086, 10), 2087, 10) in
  let s5 = sse_parse_stream(s4, 40) in
  let ok = (r(s5, 4224) == 0 && r(s5, 4225) == 1 && r(s5, 4236) == 3 &&
            r(s5, 4237) == 2 && r(s5, 4238) == 3000 && r(s5, 4235) == 2) ? 1 : 0 in
  rec(s5, 23, ok);

fn chk_24(s:ints) -> ints =
  // Comments ignored: ": hi\n: ping\ndata: x\n\n"
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(s,
    2048,58),2049,32),2050,104),2051,105),2052,10),
    2053,58),2054,32),2055,112),2056,105),2057,110),2058,103),2059,10) in
  let s2 = w(w(w(put_data_pfx(s1, 2060), 2066, 120), 2067, 10), 2068, 10) in
  let s3 = sse_parse_stream(s2, 21) in
  let ok = (r(s3, 4224) == 0 && r(s3, 4230) == 2 && r(s3, 4225) == 1 && r(s3, 2560) == 120) ? 1 : 0 in
  rec(s3, 24, ok);

fn chk_25(s:ints) -> ints =
  // CRLF line endings: "data: cr\r\n\r\n"
  let s1 = w(w(w(w(w(w(put_data_pfx(s, 2048), 2054, 99), 2055, 114), 2056, 13), 2057, 10), 2058, 13), 2059, 10) in
  let s2 = sse_parse_stream(s1, 12) in
  let ok = (r(s2, 4224) == 0 && r(s2, 4225) == 1 && r(s2, 4235) == 2 && r(s2, 2560) == 99 && r(s2, 2561) == 114) ? 1 : 0 in
  rec(s2, 25, ok);

fn chk_26(s:ints) -> ints =
  // Multiple events back-to-back: "data: a\n\ndata: b\n\n"
  let s1 = w(w(w(put_data_pfx(s, 2048), 2054, 97), 2055, 10), 2056, 10) in
  let s2 = w(w(w(put_data_pfx(s1, 2057), 2063, 98), 2064, 10), 2065, 10) in
  let s3 = sse_parse_stream(s2, 18) in
  let ok = (r(s3, 4224) == 0 && r(s3, 4225) == 2 && r(s3, 2560) == 98) ? 1 : 0 in
  rec(s3, 26, ok);

fn chk_27(s:ints) -> ints =
  // Valid UTF-8 multibyte: 2-byte é (C3 A9), 3-byte € (E2 82 AC), 4-byte 😀 (F0 9F 98 80)
  let s1 = w(w(w(w(w(w(w(w(w(w(w(put_data_pfx(s, 2048),
    2054, 195), 2055, 169), 2056, 226), 2057, 130), 2058, 172),
    2059, 240), 2060, 159), 2061, 152), 2062, 128), 2063, 10), 2064, 10) in
  let s2 = sse_parse_stream(s1, 17) in
  let ok = (r(s2, 4224) == 0 && r(s2, 4225) == 1 && r(s2, 4235) == 9) ? 1 : 0 in
  rec(s2, 27, ok);

fn chk_28(s:ints) -> ints =
  // Empty data: field and double-space strip ("data:  x\n\n" -> " x")
  let s1 = w(w(w(w(w(w(w(s, 2048,100),2049,97),2050,116),2051,97),2052,58),2053,10),2054,10) in
  let e1 = sse_parse_stream(s1, 7) in
  let ok1 = (r(e1, 4224) == 0 && r(e1, 4225) == 1 && r(e1, 4235) == 0) ? 1 : 0 in
  let s2 = w(w(w(w(put_data_pfx(e1, 2048), 2054, 32), 2055, 120), 2056, 10), 2057, 10) in
  let s3 = sse_parse_stream(s2, 10) in
  let ok2 = (r(s3, 4224) == 0 && r(s3, 4235) == 2 && r(s3, 2560) == 32 && r(s3, 2561) == 120) ? 1 : 0 in
  rec(s3, 28, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  // NEG: Truncated UTF-8 (lead 0xE2 + 0x82 at EOF) -> err 2
  let s1 = w(w(put_data_pfx(s, 2048), 2054, 226), 2055, 130) in
  let s2 = sse_parse_stream(s1, 8) in
  rec(s2, 29, (r(s2, 4224) == 2) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // NEG: Invalid UTF-8 (overlong C0 AF, surrogate ED A0 80, lone continuation 80) -> err 2
  let s1 = w(w(put_data_pfx(s, 2048), 2054, 192), 2055, 175) in
  let e1 = r(sse_parse_stream(s1, 8), 4224) in
  let s2 = w(w(w(put_data_pfx(s1, 2048), 2054, 237), 2055, 160), 2056, 128) in
  let e2 = r(sse_parse_stream(s2, 9), 4224) in
  let s3 = w(put_data_pfx(s2, 2048), 2054, 128) in
  let e3 = r(sse_parse_stream(s3, 7), 4224) in
  rec(s3, 30, (e1 == 2 && e2 == 2 && e3 == 2) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  // NEG: Bare CR inside SSE line ("data: x\ry\n\n") -> err 3
  let s1 = w(w(w(w(w(put_data_pfx(s, 2048), 2054, 120), 2055, 13), 2056, 121), 2057, 10), 2058, 10) in
  let s2 = sse_parse_stream(s1, 11) in
  rec(s2, 31, (r(s2, 4224) == 3) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // NEG: NUL byte in SSE -> err 4, non-digit retry: -> err 5
  let s1 = w(w(w(put_data_pfx(s, 2048), 2054, 0), 2055, 10), 2056, 10) in
  let e1 = r(sse_parse_stream(s1, 9), 4224) in
  let s2 = w(w(w(w(w(w(w(w(w(w(w(s1,
    2048,114),2049,101),2050,116),2051,114),2052,121),2053,58),2054,32),
    2055,49),2056,50),2057,120),2058,10) in
  let e2 = r(sse_parse_stream(s2, 11), 4224) in
  rec(s2, 32, (e1 == 4 && e2 == 5) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_http(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))))))))));

fn run_sse(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 20, w(s, 4399, 0), 7944, 4399) in
  let s2 = iterate(sum_range_step, 12, w(s1, 4398, 0), 7964, 4398) in
  let h_ok = r(s2, 4399) == 20 ? 1 : 0 in
  let s_ok = r(s2, 4398) == 12 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 32 && total == 32 && h_ok == 1 && s_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, h_ok), 7941, s_ok), 7942, 9112), 7943, 1213486131);

fn main(s:ints) -> ints =
  finish(run_sse(run_http(zero_range(s, 7936, 48))));
