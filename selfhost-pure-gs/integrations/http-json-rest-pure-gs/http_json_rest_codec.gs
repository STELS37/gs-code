// Pure-GS HTTP/1.1 + Chunked Transfer-Encoding + Strict Header/Status + JSON REST Codec (ABI v1)
// Reuses std/binary, std/url, std/json (ZERO duplicated std modules).
// Zero heap, zero libc, strict bounds checking, fail-closed.
// All `ints`-returning `let` bindings are strictly single-use (parameter-passing
// after mutation) to stay O(1) linear under gs_driver_p3.elf.
//
// Region layout (8192 i32 words, 1 byte 0..255 per word for byte buffers):
//   s[0..1023]    : scratch for std/url (0..127) & std/json stream validator (0..1023)
//   s[1024..2047] : decoded HTTP body / JSON validation buffer (in_off=1024)
//   s[2048..3071] : caller raw request / response buffer
//   s[3072..6143] : caller inputs (url/host/path/token/body/headers)
//   s[7040..7071] : internal parser scratch
//   meta[0..7]    : caller metadata slots (e.g. meta=7168):
//     meta[0] = ok (1=ok, 0=error)
//     meta[1] = err_code:
//       0=OK, 1=E_BOUNDS, 2=E_METHOD, 3=E_CRLF_INJECT, 4=E_BAD_HEADER,
//       5=E_BAD_STATUS, 6=E_BAD_CL, 7=E_BAD_CHUNK, 8=E_TRUNCATED,
//       9=E_TRAILING, 10=E_BAD_JSON, 11=E_BAD_URL, 12=E_CONFLICT_FRAMING
//     meta[2] = out_len / body_len
//     meta[3] = status_code / method_id
//     meta[4] = body_off
//     meta[5] = conn_close (1/0)
//     meta[6] = is_chunked (1/0)
//     meta[7] = json_ok (1/0)
import std/binary
import std/url
import std/json

fn hj_u8(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn hj_w(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);

fn hj_fail(s:ints, meta:int, err:int) -> ints =
  ints_set(ints_set(ints_set(s, meta, 0), meta + 1, err), meta + 2, 0);

fn hj_ok(s:ints, meta:int, len:int, v3:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, meta, 1), meta + 1, 0), meta + 2, len), meta + 3, v3);

fn hj_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);

fn hj_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(hj_copy_step, n, s, src, dst);

fn hj_to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

fn hj_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn hj_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));

fn hj_is_ctl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;

fn hj_is_crlf_or_nul(c:int) -> int = (c == 0 || c == 10 || c == 13) ? 1 : 0;

fn hj_is_tchar(c:int) -> int =
  (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
  c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 || c == 42 ||
  c == 43 || c == 45 || c == 46 || c == 94 || c == 95 || c == 96 || c == 124 || c == 126
  ? 1 : 0;

fn hj_has_ctl_step(acc:int, i:int, s:ints, off:int) -> int =
  acc != 0 ? 1 : hj_is_ctl(hj_u8(s, off + i));

fn hj_has_ctl(s:ints, off:int, len:int) -> int =
  len <= 0 ? 0 : iterate(hj_has_ctl_step, len, 0, s, off);

fn hj_has_bad_tchar_step(acc:int, i:int, s:ints, off:int) -> int =
  acc != 0 ? 1 : (hj_is_tchar(hj_u8(s, off + i)) == 1 ? 0 : 1);

fn hj_valid_hdr_name(s:ints, off:int, len:int) -> int =
  len <= 0 ? 0 : (iterate(hj_has_bad_tchar_step, len, 0, s, off) == 0 ? 1 : 0);

fn hj_has_space_or_ctl_step(acc:int, i:int, s:ints, off:int) -> int =
  let c = hj_u8(s, off + i) in
  acc != 0 ? 1 : ((hj_is_ctl(c) == 1 || c == 32) ? 1 : 0);

fn hj_valid_host(s:ints, off:int, len:int) -> int =
  len <= 0 ? 0 : (iterate(hj_has_space_or_ctl_step, len, 0, s, off) == 0 ? 1 : 0);

fn hj_eq_ci_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : (hj_to_lower(hj_u8(s, a + i)) == hj_to_lower(hj_u8(s, b + i)) ? 1 : 0);

fn hj_eq_ci(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : iterate(hj_eq_ci_step, n, 1, s, a, b);

fn hj_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : (hj_u8(s, a + i) == hj_u8(s, b + i) ? 1 : 0);

fn hj_eq(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : iterate(hj_eq_step, n, 1, s, a, b);

// ---- URL & JSON std reuse ----
fn hj_url_fin(sr:ints, url_len:int, meta:int) -> ints =
  ints_get(sr, 0, 0) == 1 ? hj_ok(sr, meta, url_len, ints_get(sr, 6, 0)) : hj_fail(sr, meta, 11);

fn hj_validate_url(s:ints, url_off:int, url_len:int, meta:int) -> ints =
  (url_len <= 0 || url_off < 128 || url_off + url_len > ints_len(s)) ? hj_fail(s, meta, 11) :
  hj_has_ctl(s, url_off, url_len) == 1 ? hj_fail(s, meta, 3) :
  hj_url_fin(std_url_parse_run(s, url_off, url_len, 0), url_len, meta);

fn hj_json_fin(sj:ints, body_len:int, meta:int) -> ints =
  std_json_status(sj) == std_json_status_ok() ?
    ints_set(hj_ok(sj, meta, body_len, ints_get(sj, meta + 3, 0)), meta + 7, 1) :
    ints_set(hj_fail(sj, meta, 10), meta + 7, 0);

fn hj_validate_json_body(s:ints, body_off:int, body_len:int, meta:int) -> ints =
  (body_len <= 0 || body_off < 1024 || body_off + body_len > ints_len(s)) ?
    ints_set(hj_fail(s, meta, 10), meta + 7, 0) :
  hj_json_fin(std_json_stream_validate_run(s, body_off, body_len), body_len, meta);

// ---- Decimal encoder (for Content-Length) ----
fn hj_dec_digits(v:int) -> int =
  v < 10 ? 1 : (v < 100 ? 2 : (v < 1000 ? 3 : (v < 10000 ? 4 : (v < 100000 ? 5 : 6))));

fn hj_write_dec_step(s:ints, i:int, dst:int, digits:int, v:int) -> ints =
  let p = (digits - 1) - i in
  let dv = p == 0 ? 1 : (p == 1 ? 10 : (p == 2 ? 100 : (p == 3 ? 1000 : (p == 4 ? 10000 : 100000)))) in
  hj_w(s, dst + i, 48 + ((v / dv) % 10));

fn hj_write_dec(s:ints, dst:int, v:int) -> ints =
  let d = hj_dec_digits(v) in
  iterate(hj_write_dec_step, d, s, dst, d, v);

// ---- Constant byte emitters ----
fn hj_emit_crlf(s:ints, o:int) -> ints = hj_w(hj_w(s, o, 13), o + 1, 10);

fn hj_emit_method(s:ints, o:int, method:int) -> ints =
  method == 1 ? hj_w(hj_w(hj_w(hj_w(s, o, 71), o + 1, 69), o + 2, 84), o + 3, 32) :
  method == 2 ? hj_w(hj_w(hj_w(hj_w(hj_w(s, o, 80), o + 1, 79), o + 2, 83), o + 3, 84), o + 4, 32) :
  hj_w(hj_w(hj_w(hj_w(s, o, 80), o + 1, 85), o + 2, 84), o + 3, 32);

fn hj_method_len(method:int) -> int = method == 2 ? 5 : 4;

fn hj_emit_http11_crlf(s:ints, o:int) -> ints =
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s,
    o, 32), o + 1, 72), o + 2, 84), o + 3, 84), o + 4, 80),
    o + 5, 47), o + 6, 49), o + 7, 46), o + 8, 49), o + 9, 13), o + 10, 10);

fn hj_emit_host_pfx(s:ints, o:int) -> ints =
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s, o, 72), o + 1, 111), o + 2, 115), o + 3, 116), o + 4, 58), o + 5, 32);

fn hj_emit_accept_json(s:ints, o:int) -> ints =
  // "Accept: application/json\r\n" (26 bytes)
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s,
    o, 65), o + 1, 99), o + 2, 99), o + 3, 101), o + 4, 112), o + 5, 116),
    o + 6, 58), o + 7, 32), o + 8, 97), o + 9, 112), o + 10, 112), o + 11, 108), o + 12, 105),
    o + 13, 99), o + 14, 97), o + 15, 116), o + 16, 105), o + 17, 111), o + 18, 110),
    o + 19, 47), o + 20, 106), o + 21, 115), o + 22, 111), o + 23, 110), o + 24, 13), o + 25, 10);

fn hj_emit_auth_bearer_pfx(s:ints, o:int) -> ints =
  // "Authorization: Bearer " (22 bytes)
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s,
    o, 65), o + 1, 117), o + 2, 116), o + 3, 104), o + 4, 111), o + 5, 114),
    o + 6, 105), o + 7, 122), o + 8, 97), o + 9, 116), o + 10, 105),
    o + 11, 111), o + 12, 110), o + 13, 58), o + 14, 32), o + 15, 66),
    o + 16, 101), o + 17, 97), o + 18, 114), o + 19, 101), o + 20, 114), o + 21, 32);

fn hj_emit_ct_json(s:ints, o:int) -> ints =
  // "Content-Type: application/json\r\n" (32 bytes)
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s,
    o, 67), o + 1, 111), o + 2, 110), o + 3, 116), o + 4, 101), o + 5, 110), o + 6, 116), o + 7, 45),
    o + 8, 84), o + 9, 121), o + 10, 112), o + 11, 101), o + 12, 58), o + 13, 32), o + 14, 97), o + 15, 112),
    o + 16, 112), o + 17, 108), o + 18, 105), o + 19, 99), o + 20, 97), o + 21, 116), o + 22, 105), o + 23, 111),
    o + 24, 110), o + 25, 47), o + 26, 106), o + 27, 115), o + 28, 111), o + 29, 110), o + 30, 13), o + 31, 10);

fn hj_emit_cl_pfx(s:ints, o:int) -> ints =
  // "Content-Length: " (16 bytes)
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s,
    o, 67), o + 1, 111), o + 2, 110), o + 3, 116), o + 4, 101), o + 5, 110), o + 6, 116), o + 7, 45),
    o + 8, 76), o + 9, 101), o + 10, 110), o + 11, 103), o + 12, 116), o + 13, 104), o + 14, 58), o + 15, 32);

fn hj_emit_conn_close(s:ints, o:int) -> ints =
  // "Connection: close\r\n" (19 bytes)
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(
  hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(hj_w(s,
    o, 67), o + 1, 111), o + 2, 110), o + 3, 110), o + 4, 101), o + 5, 99), o + 6, 116), o + 7, 105), o + 8, 111), o + 9, 110),
    o + 10, 58), o + 11, 32), o + 12, 99), o + 13, 108), o + 14, 111), o + 15, 115), o + 16, 101), o + 17, 13), o + 18, 10);

// ---- HTTP/1.1 Request Encoder ----
// Request descriptor in s[7080..7090] (keeps function arity small & ABI-stable):
//   7080=method (1=GET,2=POST,3=PUT), 7081=host_off, 7082=host_len,
//   7083=path_off, 7084=path_len, 7085=auth_off, 7086=auth_len,
//   7087=body_off, 7088=body_len, 7089=out_off, 7090=out_max
fn hj_set_req_host_path(s:ints, method:int, host_off:int, host_len:int, path_off:int, path_len:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s,
    7080, method), 7081, host_off), 7082, host_len), 7083, path_off), 7084, path_len);

fn hj_set_req_auth_body(s:ints, auth_off:int, auth_len:int, body_off:int, body_len:int, out_off:int, out_max:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    7085, auth_off), 7086, auth_len), 7087, body_off), 7088, body_len), 7089, out_off), 7090, out_max);

fn hj_emit_req_line_and_host(s:ints) -> ints =
  let method = ints_get(s, 7080, 0) in
  let out_off = ints_get(s, 7089, 0) in
  let path_off = ints_get(s, 7083, 0) in
  let path_len = ints_get(s, 7084, 0) in
  let host_off = ints_get(s, 7081, 0) in
  let host_len = ints_get(s, 7082, 0) in
  let p1 = out_off + hj_method_len(method) in
  let p2 = p1 + path_len in
  let p3 = p2 + 11 in
  let p4 = p3 + 6 + host_len + 2 in
  ints_set(
    hj_emit_accept_json(
      hj_emit_crlf(
        hj_copy(
          hj_emit_host_pfx(
            hj_emit_http11_crlf(
              hj_copy(hj_emit_method(s, out_off, method), path_off, p1, path_len),
              p2),
            p3),
          host_off, p3 + 6, host_len),
        p3 + 6 + host_len),
      p4),
    7091, p4 + 26);

fn hj_emit_req_auth(s:ints) -> ints =
  let auth_len = ints_get(s, 7086, 0) in
  let p = ints_get(s, 7091, 0) in
  auth_len <= 0 ? s :
  ints_set(
    hj_emit_crlf(
      hj_copy(hj_emit_auth_bearer_pfx(s, p), ints_get(s, 7085, 0), p + 22, auth_len),
      p + 22 + auth_len),
    7091, p + 22 + auth_len + 2);

fn hj_emit_req_body_hdrs_step2(s:ints, p:int, dlen:int) -> ints =
  ints_set(hj_emit_crlf(s, p + 48 + dlen), 7091, p + 50 + dlen);

fn hj_emit_req_body_hdrs_do(s:ints, p:int, body_len:int, dlen:int) -> ints =
  hj_emit_req_body_hdrs_step2(
    hj_write_dec(hj_emit_cl_pfx(hj_emit_ct_json(s, p), p + 32), p + 48, body_len),
    p, dlen);

fn hj_emit_req_body_hdrs(s:ints) -> ints =
  let method = ints_get(s, 7080, 0) in
  let body_len = ints_get(s, 7088, 0) in
  (body_len > 0 || method == 2 || method == 3) ?
    hj_emit_req_body_hdrs_do(s, ints_get(s, 7091, 0), body_len, hj_dec_digits(body_len)) :
    s;

fn hj_emit_req_tail(s:ints, meta:int) -> ints =
  let p = ints_get(s, 7091, 0) in
  let body_len = ints_get(s, 7088, 0) in
  let total = (p + 21 + body_len) - ints_get(s, 7089, 0) in
  let method = ints_get(s, 7080, 0) in
  hj_ok(
    hj_copy(hj_emit_crlf(hj_emit_conn_close(s, p), p + 19), ints_get(s, 7087, 0), p + 21, body_len),
    meta, total, method);

fn hj_encode_request_len(s:ints) -> int =
  let method = ints_get(s, 7080, 0) in
  let host_len = ints_get(s, 7082, 0) in
  let path_len = ints_get(s, 7084, 0) in
  let auth_len = ints_get(s, 7086, 0) in
  let body_len = ints_get(s, 7088, 0) in
  let want = (body_len > 0 || method == 2 || method == 3) ? 1 : 0 in
  hj_method_len(method) + path_len + 11 + 6 + host_len + 2 + 26 +
  (auth_len > 0 ? (22 + auth_len + 2) : 0) +
  (want == 1 ? (32 + 16 + hj_dec_digits(body_len) + 2) : 0) +
  19 + 2 + body_len;

fn hj_encode_request_impl(s:ints, meta:int) -> ints =
  let method = ints_get(s, 7080, 0) in
  let host_off = ints_get(s, 7081, 0) in
  let host_len = ints_get(s, 7082, 0) in
  let path_off = ints_get(s, 7083, 0) in
  let path_len = ints_get(s, 7084, 0) in
  let auth_off = ints_get(s, 7085, 0) in
  let auth_len = ints_get(s, 7086, 0) in
  let body_len = ints_get(s, 7088, 0) in
  (method < 1 || method > 3) ? hj_fail(s, meta, 2) :
  (host_len <= 0 || path_len <= 0 || auth_len < 0 || body_len < 0 || body_len > std_binary_block_bytes()) ?
    hj_fail(s, meta, 1) :
  hj_valid_host(s, host_off, host_len) == 0 ? hj_fail(s, meta, 3) :
  hj_has_ctl(s, path_off, path_len) == 1 ? hj_fail(s, meta, 3) :
  hj_u8(s, path_off) != 47 ? hj_fail(s, meta, 4) :
  (auth_len > 0 && hj_has_ctl(s, auth_off, auth_len) == 1) ? hj_fail(s, meta, 3) :
  hj_encode_request_len(s) > ints_get(s, 7090, 0) ? hj_fail(s, meta, 1) :
  hj_emit_req_tail(hj_emit_req_body_hdrs(hj_emit_req_auth(hj_emit_req_line_and_host(s))), meta);

// ---- HTTP/1.1 Response Parser & Strict Chunked Decoder ----
// Internal scratch slots at s[7040..7055]:
//   7040 = pos, 7041 = hdr_end, 7042 = err, 7043 = done,
//   7044 = has_cl, 7045 = cl_val, 7046 = is_chunked, 7047 = conn_close,
//   7048 = status_code, 7049 = out_pos, 7050 = chunk_phase (0=size, 1=data),
//   7051 = chunk_rem, 7052 = chunk_done

fn hj_status_allowed(code:int) -> int =
  code == 200 || code == 201 || code == 204 ||
  code == 400 || code == 401 || code == 404 || code == 429 ||
  (code >= 500 && code <= 599) ? 1 : 0;


fn hj_find_crlf_step(acc:int, i:int, s:ints, start:int, end:int) -> int =
  acc != -1 ? acc :
  let p = start + i in
  let c = hj_u8(s, p) in
  c == 10 ? -2 :
  (c == 13 ? ((p + 1 < end && hj_u8(s, p + 1) == 10) ? p : -2) : -1);

fn hj_find_crlf(s:ints, start:int, end:int) -> int =
  start >= end ? -1 : iterate(hj_find_crlf_step, end - start, -1, s, start, end);

fn hj_find_colon_step(acc:int, i:int, s:ints, start:int) -> int =
  acc != -1 ? acc : (hj_u8(s, start + i) == 58 ? (start + i) : -1);

fn hj_find_colon(s:ints, start:int, end:int) -> int =
  start >= end ? -1 : iterate(hj_find_colon_step, end - start, -1, s, start);

fn hj_parse_u32_step(acc:int, i:int, s:ints, start:int) -> int =
  acc < 0 ? -1 :
  let c = hj_u8(s, start + i) in
  hj_is_digit(c) == 0 ? -1 :
  (acc > 1000000 ? -1 : acc * 10 + (c - 48));

fn hj_parse_cl_val(s:ints, start:int, end:int) -> int =
  start >= end ? -1 : iterate(hj_parse_u32_step, end - start, 0, s, start);

fn hj_trim_left_step(acc:int, i:int, s:ints, start:int) -> int =
  acc != -1 ? acc :
  let c = hj_u8(s, start + i) in
  (c == 32 || c == 9) ? -1 : (start + i);

fn hj_trim_left(s:ints, start:int, end:int) -> int =
  start >= end ? end :
  let p = iterate(hj_trim_left_step, end - start, -1, s, start) in
  p < 0 ? end : p;

fn hj_trim_right_step(acc:int, i:int, s:ints, end:int) -> int =
  acc != -1 ? acc :
  let p = (end - 1) - i in
  let c = hj_u8(s, p) in
  (c == 32 || c == 9) ? -1 : (p + 1);

fn hj_trim_right(s:ints, start:int, end:int) -> int =
  start >= end ? start :
  let p = iterate(hj_trim_right_step, end - start, -1, s, end) in
  p < 0 ? start : p;

// Match header name against ASCII constants stored briefly in s[7060..7080]
fn hj_is_hdr_cl(s:ints, nstart:int, nlen:int) -> int =
  nlen != 14 ? 0 :
  hj_to_lower(hj_u8(s, nstart)) == 99 &&
  hj_to_lower(hj_u8(s, nstart + 1)) == 111 &&
  hj_to_lower(hj_u8(s, nstart + 2)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 3)) == 116 &&
  hj_to_lower(hj_u8(s, nstart + 4)) == 101 &&
  hj_to_lower(hj_u8(s, nstart + 5)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 6)) == 116 &&
  hj_u8(s, nstart + 7) == 45 &&
  hj_to_lower(hj_u8(s, nstart + 8)) == 108 &&
  hj_to_lower(hj_u8(s, nstart + 9)) == 101 &&
  hj_to_lower(hj_u8(s, nstart + 10)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 11)) == 103 &&
  hj_to_lower(hj_u8(s, nstart + 12)) == 116 &&
  hj_to_lower(hj_u8(s, nstart + 13)) == 104 ? 1 : 0;

fn hj_is_hdr_te(s:ints, nstart:int, nlen:int) -> int =
  nlen != 17 ? 0 :
  hj_to_lower(hj_u8(s, nstart)) == 116 &&
  hj_to_lower(hj_u8(s, nstart + 1)) == 114 &&
  hj_to_lower(hj_u8(s, nstart + 2)) == 97 &&
  hj_to_lower(hj_u8(s, nstart + 3)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 4)) == 115 &&
  hj_to_lower(hj_u8(s, nstart + 5)) == 102 &&
  hj_to_lower(hj_u8(s, nstart + 6)) == 101 &&
  hj_to_lower(hj_u8(s, nstart + 7)) == 114 &&
  hj_u8(s, nstart + 8) == 45 &&
  hj_to_lower(hj_u8(s, nstart + 9)) == 101 &&
  hj_to_lower(hj_u8(s, nstart + 10)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 11)) == 99 &&
  hj_to_lower(hj_u8(s, nstart + 12)) == 111 &&
  hj_to_lower(hj_u8(s, nstart + 13)) == 100 &&
  hj_to_lower(hj_u8(s, nstart + 14)) == 105 &&
  hj_to_lower(hj_u8(s, nstart + 15)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 16)) == 103 ? 1 : 0;

fn hj_is_hdr_conn(s:ints, nstart:int, nlen:int) -> int =
  nlen != 10 ? 0 :
  hj_to_lower(hj_u8(s, nstart)) == 99 &&
  hj_to_lower(hj_u8(s, nstart + 1)) == 111 &&
  hj_to_lower(hj_u8(s, nstart + 2)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 3)) == 110 &&
  hj_to_lower(hj_u8(s, nstart + 4)) == 101 &&
  hj_to_lower(hj_u8(s, nstart + 5)) == 99 &&
  hj_to_lower(hj_u8(s, nstart + 6)) == 116 &&
  hj_to_lower(hj_u8(s, nstart + 7)) == 105 &&
  hj_to_lower(hj_u8(s, nstart + 8)) == 111 &&
  hj_to_lower(hj_u8(s, nstart + 9)) == 110 ? 1 : 0;

fn hj_is_val_chunked(s:ints, vstart:int, vlen:int) -> int =
  vlen != 7 ? 0 :
  hj_to_lower(hj_u8(s, vstart)) == 99 &&
  hj_to_lower(hj_u8(s, vstart + 1)) == 104 &&
  hj_to_lower(hj_u8(s, vstart + 2)) == 117 &&
  hj_to_lower(hj_u8(s, vstart + 3)) == 110 &&
  hj_to_lower(hj_u8(s, vstart + 4)) == 107 &&
  hj_to_lower(hj_u8(s, vstart + 5)) == 101 &&
  hj_to_lower(hj_u8(s, vstart + 6)) == 100 ? 1 : 0;

fn hj_is_val_close(s:ints, vstart:int, vlen:int) -> int =
  vlen != 5 ? 0 :
  hj_to_lower(hj_u8(s, vstart)) == 99 &&
  hj_to_lower(hj_u8(s, vstart + 1)) == 108 &&
  hj_to_lower(hj_u8(s, vstart + 2)) == 111 &&
  hj_to_lower(hj_u8(s, vstart + 3)) == 115 &&
  hj_to_lower(hj_u8(s, vstart + 4)) == 101 ? 1 : 0;

fn hj_hdr_apply(s:ints, line_s:int, line_e:int) -> ints =
  let col = hj_find_colon(s, line_s, line_e) in
  col < 0 ? ints_set(s, 7042, 4) :
  let nlen = col - line_s in
  hj_valid_hdr_name(s, line_s, nlen) == 0 ? ints_set(s, 7042, 4) :
  let vs = hj_trim_left(s, col + 1, line_e) in
  let ve = hj_trim_right(s, vs, line_e) in
  let vlen = ve - vs in
  hj_has_ctl(s, vs, vlen) == 1 ? ints_set(s, 7042, 3) :
  hj_is_hdr_cl(s, line_s, nlen) == 1 ? (
    let cl = hj_parse_cl_val(s, vs, ve) in
    cl < 0 ? ints_set(s, 7042, 6) :
    (ints_get(s, 7044, 0) == 1 && ints_get(s, 7045, 0) != cl) ? ints_set(s, 7042, 6) :
    ints_set(ints_set(s, 7044, 1), 7045, cl)
  ) :
  hj_is_hdr_te(s, line_s, nlen) == 1 ? (
    hj_is_val_chunked(s, vs, vlen) == 1 ? ints_set(s, 7046, 1) : ints_set(s, 7042, 7)
  ) :
  hj_is_hdr_conn(s, line_s, nlen) == 1 ? (
    hj_is_val_close(s, vs, vlen) == 1 ? ints_set(s, 7047, 1) : s
  ) : s;

fn hj_hdr_step(s:ints, i:int, raw_end:int) -> ints =
  (ints_get(s, 7042, 0) != 0 || ints_get(s, 7043, 0) != 0) ? s :
  let pos = ints_get(s, 7040, 0) in
  let cr = hj_find_crlf(s, pos, raw_end) in
  cr == -2 ? ints_set(s, 7042, 4) :
  cr == -1 ? ints_set(s, 7042, 8) :
  cr == pos ? ints_set(ints_set(s, 7041, pos + 2), 7043, 1) :
  ints_set(hj_hdr_apply(s, pos, cr), 7040, cr + 2);

// Parse hex chunk size (strictly [0-9a-fA-F]+)
fn hj_parse_hex_step(acc:int, i:int, s:ints, start:int) -> int =
  acc < 0 ? -1 :
  let hv = hj_hex_val(hj_u8(s, start + i)) in
  hv < 0 ? -1 :
  (acc > 65536 ? -1 : acc * 16 + hv);

fn hj_parse_hex(s:ints, start:int, end:int) -> int =
  start >= end ? -1 : iterate(hj_parse_hex_step, end - start, 0, s, start);

fn hj_chunk_step(s:ints, i:int, raw_end:int, dec_off:int, dec_max:int) -> ints =
  (ints_get(s, 7042, 0) != 0 || ints_get(s, 7052, 0) != 0) ? s :
  let pos = ints_get(s, 7040, 0) in
  let cr = hj_find_crlf(s, pos, raw_end) in
  cr == -2 ? ints_set(s, 7042, 7) :
  cr == -1 ? ints_set(s, 7042, 8) :
  let sz = hj_parse_hex(s, pos, cr) in
  sz < 0 ? ints_set(s, 7042, 7) :
  sz == 0 ? (
    let after = cr + 2 in
    after + 2 > raw_end ? ints_set(s, 7042, 8) :
    (hj_u8(s, after) != 13 || hj_u8(s, after + 1) != 10) ? ints_set(s, 7042, 7) :
    (after + 2 < raw_end ? ints_set(s, 7042, 9) : ints_set(ints_set(s, 7040, after + 2), 7052, 1))
  ) :
  let dstart = cr + 2 in
  let out_pos = ints_get(s, 7049, 0) in
  out_pos + sz > dec_max ? ints_set(s, 7042, 1) :
  dstart + sz + 2 > raw_end ? ints_set(s, 7042, 8) :
  (hj_u8(s, dstart + sz) != 13 || hj_u8(s, dstart + sz + 1) != 10) ? ints_set(s, 7042, 7) :
  let s1 = hj_copy(s, dstart, dec_off + out_pos, sz) in
  ints_set(ints_set(s1, 7049, out_pos + sz), 7040, dstart + sz + 2);

fn hj_parse_status_line(s:ints, raw_off:int, raw_end:int) -> ints =
  let cr = hj_find_crlf(s, raw_off, raw_end) in
  cr == -2 ? ints_set(s, 7042, 4) :
  cr == -1 ? ints_set(s, 7042, 8) :
  (cr - raw_off < 12) ? ints_set(s, 7042, 5) :
  (hj_u8(s, raw_off) != 72 || hj_u8(s, raw_off + 1) != 84 || hj_u8(s, raw_off + 2) != 84 ||
   hj_u8(s, raw_off + 3) != 80 || hj_u8(s, raw_off + 4) != 47 || hj_u8(s, raw_off + 5) != 49 ||
   hj_u8(s, raw_off + 6) != 46 || (hj_u8(s, raw_off + 7) != 49 && hj_u8(s, raw_off + 7) != 48) ||
   hj_u8(s, raw_off + 8) != 32) ? ints_set(s, 7042, 5) :
  let d0 = hj_u8(s, raw_off + 9) in
  let d1 = hj_u8(s, raw_off + 10) in
  let d2 = hj_u8(s, raw_off + 11) in
  (hj_is_digit(d0) == 0 || hj_is_digit(d1) == 0 || hj_is_digit(d2) == 0) ? ints_set(s, 7042, 5) :
  let code = (d0 - 48) * 100 + (d1 - 48) * 10 + (d2 - 48) in
  hj_status_allowed(code) == 0 ? ints_set(s, 7042, 5) :
  (cr - raw_off > 12 && hj_u8(s, raw_off + 12) != 32) ? ints_set(s, 7042, 5) :
  ints_set(ints_set(s, 7048, code), 7040, cr + 2);

fn hj_init_parser(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(s,
    7040, 0), 7041, 0), 7042, 0), 7043, 0),
    7044, 0), 7045, 0), 7046, 0), 7047, 0),
    7048, 0), 7049, 0), 7052, 0);

fn hj_chunk_fin(sc:ints, status:int, dec_off:int, cclose:int, meta:int) -> ints =
  ints_get(sc, 7042, 0) != 0 ? hj_fail(sc, meta, ints_get(sc, 7042, 0)) :
  ints_get(sc, 7052, 0) == 0 ? hj_fail(sc, meta, 8) :
  let blen = ints_get(sc, 7049, 0) in
  ints_set(ints_set(ints_set(hj_ok(sc, meta, blen, status), meta + 4, dec_off), meta + 5, cclose), meta + 6, 1);

fn hj_finalize_resp(s:ints, raw_end:int, dec_off:int, dec_max:int, meta:int) -> ints =
  let err = ints_get(s, 7042, 0) in
  err != 0 ? hj_fail(s, meta, err) :
  ints_get(s, 7043, 0) == 0 ? hj_fail(s, meta, 8) :
  let has_cl = ints_get(s, 7044, 0) in
  let cl = ints_get(s, 7045, 0) in
  let is_ch = ints_get(s, 7046, 0) in
  let cclose = ints_get(s, 7047, 0) in
  let status = ints_get(s, 7048, 0) in
  let bstart = ints_get(s, 7041, 0) in
  let avail = raw_end - bstart in
  (has_cl == 1 && is_ch == 1) ? hj_fail(s, meta, 12) :
  status == 204 ? (
    avail > 0 ? hj_fail(s, meta, 9) :
    ints_set(ints_set(ints_set(hj_ok(s, meta, 0, 204), meta + 4, dec_off), meta + 5, cclose), meta + 6, 0)
  ) :
  is_ch == 1 ?
    hj_chunk_fin(iterate(hj_chunk_step, 64, ints_set(s, 7040, bstart), raw_end, dec_off, dec_max), status, dec_off, cclose, meta) :
  has_cl == 1 ? (
    cl > dec_max ? hj_fail(s, meta, 1) :
    avail < cl ? hj_fail(s, meta, 8) :
    avail > cl ? hj_fail(s, meta, 9) :
    let sd = hj_copy(s, bstart, dec_off, cl) in
    ints_set(ints_set(ints_set(hj_ok(sd, meta, cl, status), meta + 4, dec_off), meta + 5, cclose), meta + 6, 0)
  ) : (
    avail > dec_max ? hj_fail(s, meta, 1) :
    let sd = hj_copy(s, bstart, dec_off, avail) in
    ints_set(ints_set(ints_set(hj_ok(sd, meta, avail, status), meta + 4, dec_off), meta + 5, cclose), meta + 6, 0)
  );

fn hj_parse_after_status(s0:ints, raw_end:int, dec_off:int, dec_max:int, meta:int) -> ints =
  ints_get(s0, 7042, 0) != 0 ? hj_fail(s0, meta, ints_get(s0, 7042, 0)) :
  hj_finalize_resp(iterate(hj_hdr_step, 32, s0, raw_end), raw_end, dec_off, dec_max, meta);

fn hj_parse_response(s:ints, raw_off:int, raw_len:int, dec_off:int, dec_max:int, meta:int) -> ints =
  (raw_len <= 0 || raw_off < 0 || raw_off + raw_len > ints_len(s) || dec_max < 0) ? hj_fail(s, meta, 1) :
  let raw_end = raw_off + raw_len in
  hj_parse_after_status(hj_parse_status_line(hj_init_parser(s), raw_off, raw_end), raw_end, dec_off, dec_max, meta);
