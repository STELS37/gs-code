// Module: std/http_core.gs
// Role: Consolidated pure-GS HTTP domain module (server, http, contract, engine, service).
// Returns: Integer HTTP parse/contract/service status codes (negative/non-zero signals error).
// Effects: Pure in-memory buffer handling via std/slice, std/hdr_status, std/codec_bin_wire, std/binary.
// Safety: Shared header-status framing and bounded slice checks across merged HTTP submodules.
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"
import "std/hdr_status.gs"
import "std/codec_bin_wire.gs"
import "std/binary.gs"

// --- merged from std/http_core.gs ---
// Consolidated domain module: std/http_core.gs
// Members: std/http-server.gs, std/http.gs, std/http_contract.gs, std/http_engine.gs, std/http_service.gs

// === begin std/http-server.gs ===
// Canonical GS Standard Library: std/http-server (ABI v1)
// Scalar contract facade matching src/stdlib/http_bundle.gs (no duplicated engine).

/// [HTTP core] std http srv valid route id. Params: (id). Returns: int (negative/non-zero signals contract error).
fn std_http_srv_valid_route_id(id:int) -> int =
  (id >= 0 && id < gs_c_64()) ? 1 : 0;
// === end std/http-server.gs ===

// === begin std/http.gs ===
// Canonical GS Standard Library: std/http (ABI v1 — Mission 4.2)
// Zero-copy HTTP/1.1 framing & RFC 9112 request-smuggling checks built on std/slice.

/// [HTTP core] std http lower. Params: (c). Returns: int (negative/non-zero signals contract error).
/// [HTTP core] std http value char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_http_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 255 && c != 127)) ? 1 : 0;

/// [HTTP core] std http descriptor capacity. Params: (words). Returns: int (negative/non-zero signals contract error).
fn std_http_descriptor_capacity(words:int) -> int =
  words < 32 ? 0 : (words - 32);

/// [HTTP core] std http max hdr bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_max_hdr_bytes() -> int = 16384;
/// [HTTP core] std http max body bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_max_body_bytes() -> int = 16777216;


// Strict RFC 9112 smuggling & framing check:
//   Rejects CL+TE together (-400), duplicate Content-Length (-400),
//   negative or oversized Content-Length (-413). Returns 0 when valid.
/// [HTTP core] std http check framing. Params: (has_cl, has_te, cl_count, cl_val, max_body). Returns: int (negative/non-zero signals contract error).
fn std_http_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? (0 - 400) :
  (cl_count > 1) ? (0 - 400) :
  (has_cl != 0 && cl_val < 0) ? (0 - 400) :
  (has_cl != 0 && cl_val > max_body) ? (0 - 413) : 0;

// === end std/http.gs ===

// === begin std/http_contract.gs ===
// Canonical GS Standard Library: std/http_contract (ABI v1)
// Pure zero-libc contract for HTTP/1.1 start-line, headers, Content-Length /
// Transfer-Encoding framing, request smuggling / header injection defense,
// status codes, and body size limits.
//
// Error codes (fail-closed):
//   0   = OK
//   401 = invalid method_id (1=GET, 2=HEAD, 3=POST, 4=PUT, 5=DELETE, 6=OPTIONS, 7=PATCH)
//   402 = invalid HTTP version (10=HTTP/1.0, 11=HTTP/1.1)
//   403 = invalid request target length or target flags
//   404 = header count or total header bytes out of bounds
//   405 = header injection / CRLF / NUL / invalid header syntax flag
//   406 = request smuggling violation (CL+TE, duplicate CL, invalid TE)
//   407 = body size limit or method-body mismatch violation
//   408 = invalid HTTP status code or forbidden response body
//   499 = unknown op

// ---- Limits ----
/// [HTTP core] httpc max hdr count. Params: (none). Returns: int (negative/non-zero signals contract error).
fn httpc_max_hdr_count() -> int = 100;
/// [HTTP core] httpc valid method. Params: (method_id). Returns: int (negative/non-zero signals contract error).
fn httpc_valid_method(method_id: int) -> int =
  ((method_id >= 1) && (method_id <= 7)) ? 1 : 0;

/// [HTTP core] httpc valid version. Params: (ver). Returns: int (negative/non-zero signals contract error).
fn httpc_valid_version(ver: int) -> int =
  ((ver == 10) || (ver == 11)) ? 1 : 0;

/// [HTTP core] httpc method allows body. Params: (method_id). Returns: int (negative/non-zero signals contract error).
fn httpc_method_allows_body(method_id: int) -> int =
  ((method_id == 3) || (method_id == 4) || (method_id == 7)) ? 1 : 0;

// ---- Start-line validator ----
/// [HTTP core] httpc check request line. Params: (method_id, ver, target_len, target_flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_request_line(method_id: int, ver: int, target_len: int, target_flags: int) -> int =
  (httpc_valid_method(method_id) == 0) ? 401 :
  (httpc_valid_version(ver) == 0) ? 402 :
  ((target_len <= 0) || (target_len > 8192) || (target_flags != 0)) ? 403 : 0;

// ---- Header envelope & injection protection ----
// hdr_flags != 0 indicates CRLF, NUL, bare CR/LF, invalid name token, or obs-fold.
/// [HTTP core] httpc check headers. Params: (hdr_count, hdr_bytes, hdr_flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_headers(hdr_count: int, hdr_bytes: int, hdr_flags: int) -> int =
  (hdr_flags != 0) ? 405 :
  ((hdr_count < 0) || (hdr_count > httpc_max_hdr_count())) ? 404 :
  ((hdr_bytes < 0) || (hdr_bytes > 32768)) ? 404 : 0;

// ---- Framing & request smuggling defense ----
// has_cl: 0 or 1; cl_count: number of Content-Length headers; cl_val: parsed CL >= 0
// has_te: 0 or 1; te_mode: 0=none, 1=chunked, other=unsupported/ambiguous
/// [HTTP core] httpc check framing. Params: (has_cl, cl_count, cl_val, has_te, te_mode). Returns: int (negative/non-zero signals contract error).
fn httpc_check_framing(has_cl: int, cl_count: int, cl_val: int, has_te: int, te_mode: int) -> int =
  (((has_cl != 0) && (has_cl != 1)) || ((has_te != 0) && (has_te != 1))) ? 406 :
  ((has_cl == 1) && (has_te == 1)) ? 406 :
  ((has_cl == 1) && ((cl_count != 1) || (cl_val < 0))) ? 406 :
  ((has_cl == 0) && (cl_count != 0)) ? 406 :
  ((has_te == 1) && (te_mode != 1)) ? 406 :
  ((has_te == 0) && (te_mode != 0)) ? 406 : 0;

// ---- Body size limit check ----
/// [HTTP core] httpc check body. Params: (method_id, content_len, max_body, flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_body(method_id: int, content_len: int, max_body: int, flags: int) -> int =
  (flags != 0) ? 405 :
  (httpc_valid_method(method_id) == 0) ? 401 :
  ((max_body < 0) || (max_body > 16777216)) ? 407 :
  ((content_len < 0) || (content_len > max_body)) ? 407 :
  ((content_len > 0) && (httpc_method_allows_body(method_id) == 0)) ? 407 : 0;

// ---- Response status code validator ----
/// [HTTP core] httpc status forbids body. Params: (code). Returns: int (negative/non-zero signals contract error).
fn httpc_status_forbids_body(code: int) -> int =
  (((code >= 100) && (code <= 199)) || (code == 204) || (code == 304)) ? 1 : 0;

/// [HTTP core] httpc check status. Params: (code, has_body, is_head). Returns: int (negative/non-zero signals contract error).
fn httpc_check_status(code: int, has_body: int, is_head: int) -> int =
  ((code < 100) || (code > 599)) ? 408 :
  (((has_body != 0) && (has_body != 1)) || ((is_head != 0) && (is_head != 1))) ? 408 :
  ((has_body == 1) && ((is_head == 1) || (httpc_status_forbids_body(code) == 1))) ? 408 : 0;

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// [HTTP core] httpc selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn httpc_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (httpc_check_request_line(1, 11, 12, z) == 0 && httpc_check_request_line(3, 10, 24, 0) == 0) ? 0 : 1 in
  let e2 = (httpc_check_request_line(9, 11, 12, 0) == 401 && httpc_check_request_line(1, 20, 12, 0) == 402 && httpc_check_request_line(1, 11, 0, 0) == 403) ? 0 : 2 in
  let e3 = (httpc_check_headers(10, 512, 0) == 0 && httpc_check_headers(10, 512, 1) == 405 && httpc_check_headers(101, 512, 0) == 404) ? 0 : 4 in
  let e4 = (httpc_check_framing(1, 1, 256, 0, 0) == 0 && httpc_check_framing(0, 0, 0, 1, 1) == 0 && httpc_check_framing(0, 0, 0, 0, 0) == 0) ? 0 : 8 in
  let e5 = (httpc_check_framing(1, 1, 10, 1, 1) == 406 && httpc_check_framing(1, 2, 10, 0, 0) == 406 && httpc_check_framing(0, 0, 0, 1, 2) == 406) ? 0 : 16 in
  let e6 = (httpc_check_body(3, 1024, 4096, 0) == 0 && httpc_check_body(1, 10, 4096, 0) == 407 && httpc_check_body(3, 8192, 4096, 0) == 407) ? 0 : 32 in
  let e7 = (httpc_check_status(200, 1, 0) == 0 && httpc_check_status(204, 0, 0) == 0 && httpc_check_status(204, 1, 0) == 408 && httpc_check_status(200, 1, 1) == 408) ? 0 : 64 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7;
// === end std/http_contract.gs ===

// === begin std/http_engine.gs ===
// Canonical GS Standard Library: std/http_engine (ABI v1)
// Composable Pure-GS zero-libc byte-stream engines for:
//   - RFC 9112 HTTP/1.1 request/response framing parser
//   - RFC 6455 WebSocket frame header decoder, unmasker & encoder
//   - RFC 9113 HTTP/2 9-byte frame header decoder & encoder
// Reuses std/http, std/http1, std/websocket_frame, std/http2_frame.
// Strict single-use linear `s:ints`, zero recursion, flat `iterate(...)`.

/// [HTTP core] he rd. Params: (s, i). Returns: int (negative/non-zero signals contract error).
fn he_rd(s:ints, i:int) -> int = ints_get(s, i, 0);
/// [HTTP core] he wr. Params: (s, i, v). Returns: ints (fail-closed on invalid input).
fn he_wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
/// [HTTP core] he rb. Params: (s, i). Returns: int (negative/non-zero signals contract error).
fn he_rb(s:ints, i:int) -> int = he_rd(s, i) & 255;

/// [HTTP core] he zero step. Params: (s, i, base). Returns: ints (fail-closed on invalid input).
fn he_zero_step(s:ints, i:int, base:int) -> ints = he_wr(s, base + i, 0);
/// [HTTP core] he zero range. Params: (s, base, n). Returns: ints (fail-closed on invalid input).
fn he_zero_range(s:ints, base:int, n:int) -> ints = iterate(he_zero_step, n, s, base);

/// [HTTP core] he get u16 be. Params: (s, off). Returns: int (negative/non-zero signals contract error).
fn he_get_u16_be(s:ints, off:int) -> int =
  (he_rb(s, off) << 8) | he_rb(s, off + 1);

/// [HTTP core] he get u24 be. Params: (s, off). Returns: int (negative/non-zero signals contract error).
fn he_get_u24_be(s:ints, off:int) -> int =
  std_bin_pack_u32_be(0, he_rb(s, off), he_rb(s, off + 1), he_rb(s, off + 2));

/// [HTTP core] he get u32 be masked. Params: (s, off). Returns: int (negative/non-zero signals contract error).
fn he_get_u32_be_masked(s:ints, off:int) -> int =
  std_bin_pack_u32_be(he_rb(s, off) & 127, he_rb(s, off + 1), he_rb(s, off + 2), he_rb(s, off + 3));

/// [HTTP core] he put u24 be. Params: (s, dst, v). Returns: ints (fail-closed on invalid input).
fn he_put_u24_be(s:ints, dst:int, v:int) -> ints =
  he_wr(he_wr(he_wr(s, dst, (v >> 16) & 255), dst + 1, (v >> 8) & 255), dst + 2, v & 255);

/// [HTTP core] he put u32 be. Params: (s, dst, v). Returns: ints (fail-closed on invalid input).
fn he_put_u32_be(s:ints, dst:int, v:int) -> ints =
  let s1 = he_wr(he_wr(s, dst, (v >> 24) & 127), dst + 1, (v >> 16) & 255) in
  he_wr(he_wr(s1, dst + 2, (v >> 8) & 255), dst + 3, v & 255);

// ---------------------------------------------------------------------------
// 1. RFC 9112 HTTP/1.1 Framing Parser (state at s[1024..1047])
//   1024 ok, 1025 err (-1 syntax, -2 bad ver, -3 framing conflict, -4 bad hdr,
//                     -5 too many hdrs, -6 bad CL, -7 bad status, -8 incomplete)
//   1026 is_resp, 1027 ver_minor, 1028 status, 1029 has_host,
//   1030 has_cl, 1031 has_te_chunked, 1032 cl_val, 1033 hdr_count,
//   1034 keepalive, 1035 is_ws_upgrade, 1036 done, 1037 body_off,
//   1038 pos (cursor), 1039 line_end, 1040 colon_pos, 1041 name_kind
// ---------------------------------------------------------------------------
/// [HTTP core] h1 fail. Params: (s, code). Returns: ints (fail-closed on invalid input).
fn h1_fail(s:ints, code:int) -> ints =
  he_wr(he_wr(he_wr(s, 1024, 0), 1025, code), 1036, 1);

/// [HTTP core] h1 find byte step. Params: (s, i, base, end_p, needle, dst). Returns: ints (fail-closed on invalid input).
fn h1_find_byte_step(s:ints, i:int, base:int, end_p:int, needle:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s :
  (base + i >= end_p) ? s :
  (he_rb(s, base + i) == needle) ? he_wr(s, dst, base + i) : s;

/// [HTTP core] h1 find byte r8. Params: (s, base, end_p, needle, dst). Returns: ints (8-step unrolled early-exit).
fn h1_find_byte_r8(s:ints, base:int, end_p:int, needle:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s :
  base + 8 <= end_p ? (
    he_rb(s, base) == needle ? he_wr(s, dst, base) :
    he_rb(s, base + 1) == needle ? he_wr(s, dst, base + 1) :
    he_rb(s, base + 2) == needle ? he_wr(s, dst, base + 2) :
    he_rb(s, base + 3) == needle ? he_wr(s, dst, base + 3) :
    he_rb(s, base + 4) == needle ? he_wr(s, dst, base + 4) :
    he_rb(s, base + 5) == needle ? he_wr(s, dst, base + 5) :
    he_rb(s, base + 6) == needle ? he_wr(s, dst, base + 6) :
    he_rb(s, base + 7) == needle ? he_wr(s, dst, base + 7) : s
  ) :
  let s1 = h1_find_byte_step(s, 0, base, end_p, needle, dst) in he_rd(s1, dst) >= 0 ? s1 :
  let s2 = h1_find_byte_step(s1, 1, base, end_p, needle, dst) in he_rd(s2, dst) >= 0 ? s2 :
  let s3 = h1_find_byte_step(s2, 2, base, end_p, needle, dst) in he_rd(s3, dst) >= 0 ? s3 :
  let s4 = h1_find_byte_step(s3, 3, base, end_p, needle, dst) in he_rd(s4, dst) >= 0 ? s4 :
  let s5 = h1_find_byte_step(s4, 4, base, end_p, needle, dst) in he_rd(s5, dst) >= 0 ? s5 :
  let s6 = h1_find_byte_step(s5, 5, base, end_p, needle, dst) in he_rd(s6, dst) >= 0 ? s6 :
  let s7 = h1_find_byte_step(s6, 6, base, end_p, needle, dst) in he_rd(s7, dst) >= 0 ? s7 :
  h1_find_byte_step(s7, 7, base, end_p, needle, dst);

/// [HTTP core] h1 find byte c8. Params: (s, i, from, end_p, nd=(needle<<32)|dst). Returns: ints.
fn h1_find_byte_c8(s:ints, i:int, from:int, end_p:int, nd:int) -> ints =
  let needle = (nd >> 32) & 4294967295 in
  let dst = nd & 4294967295 in
  he_rd(s, dst) >= 0 ? s : h1_find_byte_r8(s, from + (i << 3), end_p, needle, dst);

/// [HTTP core] h1 find byte. Params: (s, from, end_p, needle, dst). Returns: ints (fail-closed on invalid input).
fn h1_find_byte(s:ints, from:int, end_p:int, needle:int, dst:int) -> ints =
  (end_p <= from) ? he_wr(s, dst, -1) :
  iterate(h1_find_byte_c8, ((end_p - from) + 7) >> 3, he_wr(s, dst, -1), from, end_p, (needle << 32) | (dst & 4294967295));

/// [HTTP core] h1 find crlf step. Params: (s, i, from, end_p, dst). Returns: ints (fail-closed on invalid input).
fn h1_find_crlf_step(s:ints, i:int, from:int, end_p:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s :
  (from + i + 1 >= end_p) ? s :
  (he_rb(s, from + i) == 13 && he_rb(s, from + i + 1) == 10) ? he_wr(s, dst, from + i) : s;

/// [HTTP core] h1 find crlf r8. Params: (s, base, end_p, dst). Returns: ints (8-step unrolled early-exit).
fn h1_find_crlf_r8(s:ints, base:int, end_p:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s :
  base + 8 < end_p ? (
    (he_rb(s, base) == 13 && he_rb(s, base + 1) == 10) ? he_wr(s, dst, base) :
    (he_rb(s, base + 1) == 13 && he_rb(s, base + 2) == 10) ? he_wr(s, dst, base + 1) :
    (he_rb(s, base + 2) == 13 && he_rb(s, base + 3) == 10) ? he_wr(s, dst, base + 2) :
    (he_rb(s, base + 3) == 13 && he_rb(s, base + 4) == 10) ? he_wr(s, dst, base + 3) :
    (he_rb(s, base + 4) == 13 && he_rb(s, base + 5) == 10) ? he_wr(s, dst, base + 4) :
    (he_rb(s, base + 5) == 13 && he_rb(s, base + 6) == 10) ? he_wr(s, dst, base + 5) :
    (he_rb(s, base + 6) == 13 && he_rb(s, base + 7) == 10) ? he_wr(s, dst, base + 6) :
    (he_rb(s, base + 7) == 13 && he_rb(s, base + 8) == 10) ? he_wr(s, dst, base + 7) : s
  ) :
  let s1 = h1_find_crlf_step(s, 0, base, end_p, dst) in he_rd(s1, dst) >= 0 ? s1 :
  let s2 = h1_find_crlf_step(s1, 1, base, end_p, dst) in he_rd(s2, dst) >= 0 ? s2 :
  let s3 = h1_find_crlf_step(s2, 2, base, end_p, dst) in he_rd(s3, dst) >= 0 ? s3 :
  let s4 = h1_find_crlf_step(s3, 3, base, end_p, dst) in he_rd(s4, dst) >= 0 ? s4 :
  let s5 = h1_find_crlf_step(s4, 4, base, end_p, dst) in he_rd(s5, dst) >= 0 ? s5 :
  let s6 = h1_find_crlf_step(s5, 5, base, end_p, dst) in he_rd(s6, dst) >= 0 ? s6 :
  let s7 = h1_find_crlf_step(s6, 6, base, end_p, dst) in he_rd(s7, dst) >= 0 ? s7 :
  h1_find_crlf_step(s7, 7, base, end_p, dst);

/// [HTTP core] h1 find crlf c8. Params: (s, i, from, end_p, dst). Returns: ints.
fn h1_find_crlf_c8(s:ints, i:int, from:int, end_p:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s : h1_find_crlf_r8(s, from + (i << 3), end_p, dst);

/// [HTTP core] h1 find crlf. Params: (s, from, end_p, dst). Returns: ints (fail-closed on invalid input).
fn h1_find_crlf(s:ints, from:int, end_p:int, dst:int) -> ints =
  (end_p - from < 2) ? he_wr(s, dst, -1) :
  iterate(h1_find_crlf_c8, ((end_p - from - 1) + 7) >> 3, he_wr(s, dst, -1), from, end_p, dst);

/// [HTTP core] h1 match lit http. Params: (s, off). Returns: int (negative/non-zero signals contract error).
fn h1_match_lit_http(s:ints, off:int) -> int =
  (he_rb(s, off) == 72 && he_rb(s, off + 1) == 84 && he_rb(s, off + 2) == 84 &&
   he_rb(s, off + 3) == 80 && he_rb(s, off + 4) == 47 && he_rb(s, off + 5) == 49 &&
   he_rb(s, off + 6) == 46) ? 1 : 0;

/// [HTTP core] h1 parse ver. Params: (s, off). Returns: int (negative/non-zero signals contract error).
fn h1_parse_ver(s:ints, off:int) -> int =
  (h1_match_lit_http(s, off) == 0) ? -1 :
  (he_rb(s, off + 7) == 48) ? 0 :
  (he_rb(s, off + 7) == 49) ? 1 : -1;


/// [HTTP core] h1 parse u32 step. Params: (s, i, from, len, dst). Returns: ints (fail-closed on invalid input).
fn h1_parse_u32_step(s:ints, i:int, from:int, len:int, dst:int) -> ints =
  he_rd(s, dst) < 0 ? s :
  let b = he_rb(s, from + i) in
  bslice_is_digit(b) == 0 ? he_wr(s, dst, -1) :
  let cur = he_rd(s, dst) in
  (cur > 200000000) ? he_wr(s, dst, -1) :
  he_wr(s, dst, cur * 10 + (b - 48));

/// [HTTP core] h1 parse u32. Params: (s, from, to, dst). Returns: ints (fail-closed on invalid input).
fn h1_parse_u32(s:ints, from:int, to:int, dst:int) -> ints =
  (to <= from) ? he_wr(s, dst, -1) :
  iterate(h1_parse_u32_step, to - from, he_wr(s, dst, 0), from, to - from, dst);

/// [HTTP core] h1 eq ci 4. Params: (s, off, a, b, c, d). Returns: int (negative/non-zero signals contract error).
fn h1_eq_ci_4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (bslice_to_lower(he_rb(s, off)) == a && bslice_to_lower(he_rb(s, off + 1)) == b &&
   bslice_to_lower(he_rb(s, off + 2)) == c && bslice_to_lower(he_rb(s, off + 3)) == d) ? 1 : 0;

/// [HTTP core] h1 eq ci chunked. Params: (s, off, len). Returns: int (negative/non-zero signals contract error).
fn h1_eq_ci_chunked(s:ints, off:int, len:int) -> int =
  (len != 7) ? 0 :
  (h1_eq_ci_4(s, off, 99, 104, 117, 110) == 1 &&
   bslice_to_lower(he_rb(s, off + 4)) == 107 &&
   bslice_to_lower(he_rb(s, off + 5)) == 101 &&
   bslice_to_lower(he_rb(s, off + 6)) == 100) ? 1 : 0;

/// [HTTP core] h1 eq ci close. Params: (s, off, len). Returns: int (negative/non-zero signals contract error).
fn h1_eq_ci_close(s:ints, off:int, len:int) -> int =
  (len != 5) ? 0 :
  (h1_eq_ci_4(s, off, 99, 108, 111, 115) == 1 && bslice_to_lower(he_rb(s, off + 4)) == 101) ? 1 : 0;

/// [HTTP core] h1 eq ci keepalive. Params: (s, off, len). Returns: int (negative/non-zero signals contract error).
fn h1_eq_ci_keepalive(s:ints, off:int, len:int) -> int =
  (len != 10) ? 0 :
  (h1_eq_ci_4(s, off, 107, 101, 101, 112) == 1 &&
   he_rb(s, off + 4) == 45 &&
   h1_eq_ci_4(s, off + 5, 97, 108, 105, 118) == 1 &&
   bslice_to_lower(he_rb(s, off + 9)) == 101) ? 1 : 0;

/// [HTTP core] h1 eq ci ws. Params: (s, off, len). Returns: int (negative/non-zero signals contract error).
fn h1_eq_ci_ws(s:ints, off:int, len:int) -> int =
  (len != 9) ? 0 :
  (h1_eq_ci_4(s, off, 119, 101, 98, 115) == 1 &&
   h1_eq_ci_4(s, off + 4, 111, 99, 107, 101) == 1 &&
   bslice_to_lower(he_rb(s, off + 8)) == 116) ? 1 : 0;

// Classify header name: 1=Host, 2=Content-Length, 3=Transfer-Encoding, 4=Connection, 5=Upgrade, 0=other
/// [HTTP core] h1 name kind. Params: (s, from, len). Returns: int (negative/non-zero signals contract error).
fn h1_name_kind(s:ints, from:int, len:int) -> int =
  (len == 4 && h1_eq_ci_4(s, from, 104, 111, 115, 116) == 1) ? 1 :
  (len == 14 && h1_eq_ci_4(s, from, 99, 111, 110, 116) == 1 &&
   h1_eq_ci_4(s, from + 4, 101, 110, 116, 45) == 1 &&
   h1_eq_ci_4(s, from + 8, 108, 101, 110, 103) == 1 &&
   bslice_to_lower(he_rb(s, from + 12)) == 116 &&
   bslice_to_lower(he_rb(s, from + 13)) == 104) ? 2 :
  (len == 17 && h1_eq_ci_4(s, from, 116, 114, 97, 110) == 1 &&
   h1_eq_ci_4(s, from + 4, 115, 102, 101, 114) == 1 &&
   he_rb(s, from + 8) == 45 &&
   h1_eq_ci_4(s, from + 9, 101, 110, 99, 111) == 1 &&
   h1_eq_ci_4(s, from + 13, 100, 105, 110, 103) == 1) ? 3 :
  (len == 10 && h1_eq_ci_4(s, from, 99, 111, 110, 110) == 1 &&
   h1_eq_ci_4(s, from + 4, 101, 99, 116, 105) == 1 &&
   bslice_to_lower(he_rb(s, from + 8)) == 111 &&
   bslice_to_lower(he_rb(s, from + 9)) == 110) ? 4 :
  (len == 7 && h1_eq_ci_4(s, from, 117, 112, 103, 114) == 1 &&
   bslice_to_lower(he_rb(s, from + 4)) == 97 &&
   bslice_to_lower(he_rb(s, from + 5)) == 100 &&
   bslice_to_lower(he_rb(s, from + 6)) == 101) ? 5 : 0;

/// [HTTP core] h1 chk tchar step. Params: (s, i, from, dst). Returns: ints (fail-closed on invalid input).
fn h1_chk_tchar_step(s:ints, i:int, from:int, dst:int) -> ints =
  std_http1_is_tchar(he_rb(s, from + i)) == 0 ? he_wr(s, dst, 0) : s;

/// [HTTP core] h1 chk vchar step. Params: (s, i, from, dst). Returns: ints (fail-closed on invalid input).
fn h1_chk_vchar_step(s:ints, i:int, from:int, dst:int) -> ints =
  std_http1_is_header_value_char(he_rb(s, from + i)) == 0 ? he_wr(s, dst, 0) : s;

/// [HTTP core] h1 trim l step. Params: (s, i, end_p, dst). Returns: ints (fail-closed on invalid input).
fn h1_trim_l_step(s:ints, i:int, end_p:int, dst:int) -> ints =
  let p = he_rd(s, dst) in
  (p >= end_p) ? s :
  (he_rb(s, p) == 32 || he_rb(s, p) == 9) ? he_wr(s, dst, p + 1) : s;

/// [HTTP core] h1 trim r step. Params: (s, i, start_p, dst). Returns: ints (fail-closed on invalid input).
fn h1_trim_r_step(s:ints, i:int, start_p:int, dst:int) -> ints =
  let p = he_rd(s, dst) in
  (p <= start_p) ? s :
  (he_rb(s, p - 1) == 32 || he_rb(s, p - 1) == 9) ? he_wr(s, dst, p - 1) : s;

/// [HTTP core] h1 apply cl done. Params: (s, end_p). Returns: ints (fail-closed on invalid input).
fn h1_apply_cl_done(s:ints, end_p:int) -> ints =
  let v = he_rd(s, 1042) in
  v < 0 ? h1_fail(s, -6) :
  let dup = he_rd(s, 1030) in
  (dup == 1 && he_rd(s, 1032) != v) ? h1_fail(s, -6) :
  (std_http1_framing_conflict(1, 1, he_rd(s, 1031), he_rd(s, 1031)) == 1) ? h1_fail(s, -3) :
  he_wr(he_wr(he_wr(s, 1030, 1), 1032, v), 1038, end_p + 2);

/// [HTTP core] h1 apply hdr. Params: (s, kind, vs, ve, le). Returns: ints (fail-closed on invalid input).
fn h1_apply_hdr(s:ints, kind:int, vs:int, ve:int, le:int) -> ints =
  let vlen = ve - vs in
  (kind == 1) ?
    (vlen == 0 ? h1_fail(s, -4) : he_wr(he_wr(s, 1029, 1), 1038, le + 2)) :
  (kind == 2) ?
    h1_apply_cl_done(h1_parse_u32(s, vs, ve, 1042), le) :
  (kind == 3) ?
    (h1_eq_ci_chunked(s, vs, vlen) == 0 ? h1_fail(s, -4) :
     std_http1_framing_conflict(he_rd(s, 1030), he_rd(s, 1030), 1, 1) == 1 ? h1_fail(s, -3) :
     he_wr(he_wr(s, 1031, 1), 1038, le + 2)) :
  (kind == 4) ?
    (h1_eq_ci_close(s, vs, vlen) == 1 ? he_wr(he_wr(s, 1034, 0), 1038, le + 2) :
     h1_eq_ci_keepalive(s, vs, vlen) == 1 ? he_wr(he_wr(s, 1034, 1), 1038, le + 2) :
     he_wr(s, 1038, le + 2)) :
  (kind == 5) ?
    (h1_eq_ci_ws(s, vs, vlen) == 1 ? he_wr(he_wr(s, 1035, 1), 1038, le + 2) :
     he_wr(s, 1038, le + 2)) :
  he_wr(s, 1038, le + 2);

/// [HTTP core] h1 hdr after val. Params: (s, kind, vs, ve, le). Returns: ints (fail-closed on invalid input).
fn h1_hdr_after_val(s:ints, kind:int, vs:int, ve:int, le:int) -> ints =
  he_rd(s, 1043) == 0 ? h1_fail(s, -4) :
  h1_apply_hdr(s, kind, vs, ve, le);

/// [HTTP core] h1 hdr after trim. Params: (s, kind, le). Returns: ints (fail-closed on invalid input).
fn h1_hdr_after_trim(s:ints, kind:int, le:int) -> ints =
  let vs = he_rd(s, 1044) in
  let ve = he_rd(s, 1045) in
  let vlen = ve - vs in
  let s1 = (vlen > 0) ? iterate(h1_chk_vchar_step, vlen, he_wr(s, 1043, 1), vs, 1043) : he_wr(s, 1043, 1) in
  h1_hdr_after_val(s1, kind, vs, ve, le);

/// [HTTP core] h1 hdr after name. Params: (s, ls, col, le, nlen). Returns: ints (fail-closed on invalid input).
fn h1_hdr_after_name(s:ints, ls:int, col:int, le:int, nlen:int) -> ints =
  he_rd(s, 1043) == 0 ? h1_fail(s, -4) :
  let kind = h1_name_kind(s, ls, nlen) in
  let s1 = iterate(h1_trim_l_step, le - (col + 1), he_wr(s, 1044, col + 1), le, 1044) in
  let vs = he_rd(s1, 1044) in
  let s2 = iterate(h1_trim_r_step, le - vs, he_wr(s1, 1045, le), vs, 1045) in
  h1_hdr_after_trim(s2, kind, le);

/// [HTTP core] h1 hdr after col. Params: (s, ls, le). Returns: ints (fail-closed on invalid input).
fn h1_hdr_after_col(s:ints, ls:int, le:int) -> ints =
  let col = he_rd(s, 1040) in
  (col <= ls) ? h1_fail(s, -4) :
  let nlen = col - ls in
  let s1 = iterate(h1_chk_tchar_step, nlen, he_wr(s, 1043, 1), ls, 1043) in
  h1_hdr_after_name(s1, ls, col, le, nlen);

/// [HTTP core] h1 hdr after crlf. Params: (s, ls). Returns: ints (fail-closed on invalid input).
fn h1_hdr_after_crlf(s:ints, ls:int) -> ints =
  let le = he_rd(s, 1039) in
  (le < 0) ? h1_fail(s, -8) :
  (le == ls) ?
    he_wr(he_wr(he_wr(s, 1024, 1), 1036, 1), 1037, le + 2) :
  (he_rd(s, 1033) >= 128) ? h1_fail(s, -5) :
  let s1 = he_wr(s, 1033, he_rd(s, 1033) + 1) in
  h1_hdr_after_col(h1_find_byte(s1, ls, le, 58, 1040), ls, le);

/// [HTTP core] h1 hdr step. Params: (s, i, end_p). Returns: ints (fail-closed on invalid input).
fn h1_hdr_step(s:ints, i:int, end_p:int) -> ints =
  he_rd(s, 1036) != 0 ? s :
  let ls = he_rd(s, 1038) in
  h1_hdr_after_crlf(h1_find_crlf(s, ls, end_p, 1039), ls);

/// [HTTP core] h1 parse resp start. Params: (s, ls, le, end_p). Returns: ints (fail-closed on invalid input).
fn h1_parse_resp_start(s:ints, ls:int, le:int, end_p:int) -> ints =
  let l_len = le - ls in
  (l_len < 12) ? h1_fail(s, -1) :
  let vm = h1_parse_ver(s, ls) in
  (vm < 0) ? h1_fail(s, -2) :
  (he_rb(s, ls + 8) != 32) ? h1_fail(s, -1) :
  let d1 = he_rb(s, ls + 9) in
  let d2 = he_rb(s, ls + 10) in
  let d3 = he_rb(s, ls + 11) in
  (bslice_is_digit(d1) == 0 || bslice_is_digit(d2) == 0 || bslice_is_digit(d3) == 0) ? h1_fail(s, -7) :
  let st = (d1 - 48) * 100 + (d2 - 48) * 10 + (d3 - 48) in
  (std_http1_status_valid(st) == 0) ? h1_fail(s, -7) :
  let s1 = he_wr(he_wr(he_wr(he_wr(he_wr(s, 1026, 1), 1027, vm), 1028, st), 1034, std_http1_is_keepalive(vm, 0)), 1038, le + 2) in
  iterate(h1_hdr_step, 128 + 2, s1, end_p);

/// [HTTP core] h1 req after sp2. Params: (s, ls, sp1, le, end_p). Returns: ints (fail-closed on invalid input).
fn h1_req_after_sp2(s:ints, ls:int, sp1:int, le:int, end_p:int) -> ints =
  let sp2 = he_rd(s, 1041) in
  (sp2 <= sp1 + 1 || le - (sp2 + 1) != 8) ? h1_fail(s, -1) :
  let vm = h1_parse_ver(s, sp2 + 1) in
  (vm < 0) ? h1_fail(s, -2) :
  let s1 = he_wr(he_wr(he_wr(he_wr(s, 1026, 0), 1027, vm), 1034, std_http1_is_keepalive(vm, 0)), 1038, le + 2) in
  iterate(h1_hdr_step, 128 + 2, s1, end_p);

/// [HTTP core] h1 req after meth. Params: (s, ls, sp1, le, end_p). Returns: ints (fail-closed on invalid input).
fn h1_req_after_meth(s:ints, ls:int, sp1:int, le:int, end_p:int) -> ints =
  he_rd(s, 1043) == 0 ? h1_fail(s, -1) :
  h1_req_after_sp2(h1_find_byte(s, sp1 + 1, le, 32, 1041), ls, sp1, le, end_p);

/// [HTTP core] h1 req after sp1. Params: (s, ls, le, end_p). Returns: ints (fail-closed on invalid input).
fn h1_req_after_sp1(s:ints, ls:int, le:int, end_p:int) -> ints =
  let sp1 = he_rd(s, 1040) in
  (sp1 <= ls) ? h1_fail(s, -1) :
  let s1 = iterate(h1_chk_tchar_step, sp1 - ls, he_wr(s, 1043, 1), ls, 1043) in
  h1_req_after_meth(s1, ls, sp1, le, end_p);

/// [HTTP core] h1 after start crlf. Params: (s, base, end_p). Returns: ints (fail-closed on invalid input).
fn h1_after_start_crlf(s:ints, base:int, end_p:int) -> ints =
  let le = he_rd(s, 1039) in
  (le < 0) ? h1_fail(s, -8) :
  (le - base >= 5 && h1_match_lit_http(s, base) == 1) ?
    h1_parse_resp_start(s, base, le, end_p) :
  h1_req_after_sp1(h1_find_byte(s, base, le, 32, 1040), base, le, end_p);

/// [HTTP core] http1 parse. Params: (s, base, len). Returns: ints (fail-closed on invalid input).
fn http1_parse(s:ints, base:int, len:int) -> ints =
  let s0 = he_zero_range(s, 1024, 24) in
  (len <= 0) ? h1_fail(s0, -8) :
  h1_after_start_crlf(h1_find_crlf(s0, base, base + len, 1039), base, base + len);

// ---------------------------------------------------------------------------
// 2. RFC 6455 WebSocket Frame Codec (state at s[1056..1071])
//   1056 ok, 1057 err (-1 trunc, -2 bad rsv/op, -3 ctrl len>125/frag, -4 bad 64b)
//   1058 fin, 1059 rsv, 1060 opcode, 1061 masked, 1062 payload_len,
//   1063 hdr_len, 1064 total_len, 1065..1068 mask key bytes
// ---------------------------------------------------------------------------
/// [HTTP core] ws fail. Params: (s, code). Returns: ints (fail-closed on invalid input).
fn ws_fail(s:ints, code:int) -> ints =
  he_wr(he_wr(s, 1056, 0), 1057, code);

/// [HTTP core] ws unmask step. Params: (s, i, src, dst). Returns: ints (fail-closed on invalid input).
fn ws_unmask_step(s:ints, i:int, src:int, dst:int) -> ints =
  let k = he_rb(s, 1065 + (i & 3)) in
  he_wr(s, dst + i, he_rb(s, src + i) ^ k);

/// [HTTP core] ws finish dec. Params: (s, bl=(base<<32)|len, hdr=fin|(rsv<<8)|(op<<16)|(masked<<24), plen, po_dst=(plen_off<<32)|out_dst). Returns: ints (fail-closed on invalid input).
fn ws_finish_dec(s:ints, bl:int, hdr:int, plen:int, po_dst:int) -> ints =
  let base = bl >> 32 in
  let len = bl & 4294967295 in
  let fin = hdr & 255 in
  let rsv = (hdr >> 8) & 255 in
  let op = (hdr >> 16) & 255 in
  let masked = (hdr >> 24) & 255 in
  let plen_off = po_dst >> 32 in
  let od_u = po_dst & 4294967295 in
  let out_dst = (od_u >= 2147483648) ? (od_u - 4294967296) : od_u in
  let hdr_len = plen_off + (masked == 1 ? 4 : 0) in
  let total = hdr_len + plen in
  let v = wsf_validate_header((fin << 32) | (rsv & 4294967295), op, masked, plen, masked == 1, 65535) in
  (v != 0) ? ws_fail(s, v) :
  (len < total) ? ws_fail(s, -1) :
  let m0 = masked == 1 ? he_rb(s, base + plen_off) : 0 in
  let m1 = masked == 1 ? he_rb(s, base + plen_off + 1) : 0 in
  let m2 = masked == 1 ? he_rb(s, base + plen_off + 2) : 0 in
  let m3 = masked == 1 ? he_rb(s, base + plen_off + 3) : 0 in
  let s1 = he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s,
    1056, 1), 1057, 0), 1058, fin), 1059, rsv), 1060, op),
    1061, masked), 1062, plen), 1063, hdr_len), 1064, total) in
  let s2 = he_wr(he_wr(he_wr(he_wr(s1, 1065, m0), 1066, m1), 1067, m2), 1068, m3) in
  (plen > 0 && out_dst >= 0) ?
    iterate(ws_unmask_step, plen, s2, base + hdr_len, out_dst) : s2;

/// [HTTP core] ws decode frame. Params: (s, base, len, out_dst). Returns: ints (fail-closed on invalid input).
fn ws_decode_frame(s:ints, base:int, len:int, out_dst:int) -> ints =
  let s0 = he_zero_range(s, 1056, 16) in
  (len < 2) ? ws_fail(s0, -1) :
  let b0 = he_rb(s0, base) in
  let b1 = he_rb(s0, base + 1) in
  let fin = (b0 >> 7) & 1 in
  let rsv = (b0 >> 4) & 7 in
  let op = b0 & 15 in
  let masked = (b1 >> 7) & 1 in
  let len7 = b1 & 127 in
  (len7 <= 125) ?
    ws_finish_dec(s0, (base << 32) | (len & 4294967295), fin | (rsv << 8) | (op << 16) | (masked << 24), len7, (2 << 32) | (out_dst & 4294967295)) :
  (len7 == 126) ?
    (len < 4 ? ws_fail(s0, -1) :
     ws_finish_dec(s0, (base << 32) | (len & 4294967295), fin | (rsv << 8) | (op << 16) | (masked << 24), he_get_u16_be(s0, base + 2), (4 << 32) | (out_dst & 4294967295))) :
  ws_fail(s0, -4);

/// [HTTP core] ws encode copy. Params: (s, i, src, dst). Returns: ints (fail-closed on invalid input).
fn ws_encode_copy(s:ints, i:int, src:int, dst:int) -> ints =
  he_wr(s, dst + i, he_rb(s, src + i));

/// [HTTP core] ws enc small. Params: (s, b0, src, plen, dst). Returns: ints (fail-closed on invalid input).
fn ws_enc_small(s:ints, b0:int, src:int, plen:int, dst:int) -> ints =
  let s1 = he_wr(he_wr(s, dst, b0), dst + 1, plen) in
  let s2 = (plen > 0) ? iterate(ws_encode_copy, plen, s1, src, dst + 2) : s1 in
  he_wr(he_wr(s2, 1056, 1), 1064, plen + 2);

/// [HTTP core] ws enc ext16. Params: (s, b0, src, plen, dst). Returns: ints (fail-closed on invalid input).
fn ws_enc_ext16(s:ints, b0:int, src:int, plen:int, dst:int) -> ints =
  let s1 = he_wr(he_wr(he_wr(he_wr(s, dst, b0), dst + 1, 126), dst + 2, (plen >> 8) & 255), dst + 3, plen & 255) in
  let s2 = iterate(ws_encode_copy, plen, s1, src, dst + 4) in
  he_wr(he_wr(s2, 1056, 1), 1064, plen + 4);

/// [HTTP core] ws encode frame. Params: (s, fin, op, src, plen, dst). Returns: ints (fail-closed on invalid input).
fn ws_encode_frame(s:ints, fin:int, op:int, src:int, plen:int, dst:int) -> ints =
  let b0 = ((fin & 1) << 7) | (op & 15) in
  (plen < 0 || plen > 65535) ? ws_fail(s, -3) :
  (wsf_validate_header(fin << 32, op, 0, plen, false, 65535) != 0) ? ws_fail(s, -2) :
  (plen <= 125) ? ws_enc_small(s, b0, src, plen, dst) :
  ws_enc_ext16(s, b0, src, plen, dst);

// ---------------------------------------------------------------------------
// 3. RFC 9113 HTTP/2 9-Byte Frame Header Codec (state at s[1080..1091])
//   1080 ok, 1081 err, 1082 length, 1083 ftype, 1084 flags,
//   1085 stream_id, 1086 rbit
// ---------------------------------------------------------------------------
/// [HTTP core] h2 decode header. Params: (s, base, len, max_frame). Returns: ints (fail-closed on invalid input).
fn h2_decode_header(s:ints, base:int, len:int, max_frame:int) -> ints =
  let s0 = he_zero_range(s, 1080, 12) in
  (len < 9) ?
    he_wr(he_wr(s0, 1080, 0), 1081, -1) :
  let flen = he_get_u24_be(s0, base) in
  let ftype = he_rb(s0, base + 3) in
  let flags = he_rb(s0, base + 4) in
  let rbit = (he_rb(s0, base + 5) >> 7) & 1 in
  let sid = he_get_u32_be_masked(s0, base + 5) in
  let v = h2f_validate_header(flen, ftype, flags, sid, max_frame) in
  (rbit != 0) ? he_wr(he_wr(s0, 1080, 0), 1081, -6) :
  (v != 0) ? he_wr(he_wr(s0, 1080, 0), 1081, v) :
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s0,
    1080, 1), 1081, 0), 1082, flen), 1083, ftype), 1084, flags), 1085, sid), 1086, rbit);

/// [HTTP core] h2 encode header. Params: (s, dst, flen, tf=(ftype&255)|((flags&255)<<8), sid, max_frame). Returns: ints (fail-closed on invalid input).
fn h2_encode_header(s:ints, dst:int, flen:int, tf:int, sid:int, max_frame:int) -> ints =
  let ftype = tf & 255 in
  let flags = (tf >> 8) & 255 in
  let v = h2f_validate_header(flen, ftype, flags, sid, max_frame) in
  (v != 0) ? he_wr(he_wr(s, 1080, 0), 1081, v) :
  let s1 = he_put_u24_be(s, dst, flen) in
  let s2 = he_wr(he_wr(s1, dst + 3, ftype & 255), dst + 4, flags & 255) in
  he_wr(he_wr(he_put_u32_be(s2, dst + 5, sid), 1080, 1), 1081, 0);
// === end std/http_engine.gs ===

// === begin std/http_service.gs ===
// std/http_service.gs — Pure-GS zero-libc HTTP/1.1 keep-alive framing & bounded service state machine.
// Reuses std/http_contract.gs (zero duplication) with fail-closed typed error responses.


// Connection lifecycle states
/// [HTTP core] std http svc max keepalive reqs. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_max_keepalive_reqs() -> int = 1000;
/// [HTTP core] std http svc idle timeout ms. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_idle_timeout_ms() -> int = 30000;

/// [HTTP core] std http svc valid state. Params: (st). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_valid_state(st:int) -> int =
  (st >= 0 && st <= 8) ? 1 : 0;

// Fail-closed HTTP/1.1 connection state transition validator.
/// [HTTP core] std http svc transition ok. Params: (from_st, to_st). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_transition_ok(from_st:int, to_st:int) -> int =
  (std_http_svc_valid_state(from_st) == 0 || std_http_svc_valid_state(to_st) == 0) ? 0 :
  from_st == 0 ? ((to_st == 1 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 1 ? ((to_st == 2 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 2 ? ((to_st == 3 || to_st == 4 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 3 ? ((to_st == 4 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 4 ? ((to_st == 5 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 5 ? ((to_st == 6 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 6 ? ((to_st == 1 || to_st == 7) ? 1 : 0) :
  from_st == 8 ? (to_st == 7 ? 1 : 0) : 0;

// Determine whether HTTP connection can remain open for keep-alive after a response.
// ver: 11 = HTTP/1.1 (default keep-alive), 10 = HTTP/1.0 (default close unless keep-alive policy changes).
/// [HTTP core] std http svc keepalive allowed. Params: (ver, conn_close_hdr, resp_status, framing_ok, req_count, max_reqs). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_keepalive_allowed(ver:int, conn_close_hdr:int, resp_status:int, framing_ok:int, req_count:int, max_reqs:int) -> int =
  framing_ok != 1 ? 0 :
  conn_close_hdr != 0 ? 0 :
  (resp_status == 400 || resp_status == 408 || resp_status == 413 || resp_status == 431 || resp_status == 505) ? 0 :
  (max_reqs <= 0 || req_count < 0 || req_count >= max_reqs) ? 0 :
  ver == 11 ? 1 : 0;

// Map contract error code (from std/http_contract.gs) to typed HTTP status code.
// 0 => 0 (OK), non-zero => 4xx/5xx error status.
/// [HTTP core] std http svc error status. Params: (err). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_error_status(err:int) -> int =
  err == 0 ? 0 :
  err == 202 ? 505 :
  err == 203 ? 414 :
  err == 204 ? 431 :
  err == 205 ? 400 :
  (err == 206 || err == 407) ? 413 :
  err == 402 ? 505 :
  err == 403 ? 414 :
  err == 404 ? 431 : 400;

// Full fail-closed request validation composing std/http_contract.gs helpers.
// Returns 0 on valid request, otherwise typed HTTP status code (400/413/414/431/505).
/// [HTTP core] std http svc check request. Params: (mv, tl_hc, hb_cl, cl_val, te_p, max_body). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_check_request(mv:int, tl_hc:int, hb_cl:int, cl_val:int, te_p:int, max_body:int) -> int =
  let method_id = mv >> 32 in
  let ver = mv & 4294967295 in
  let target_len = tl_hc >> 32 in
  let hdr_count = tl_hc & 4294967295 in
  let hdr_bytes = hb_cl >> 32 in
  let has_cl = (hb_cl >> 16) & 65535 in
  let cl_count = hb_cl & 65535 in
  let has_te = te_p >> 32 in
  let te_mode = te_p & 4294967295 in
  let e1 = httpc_check_request_line(method_id, ver, target_len, 0) in
  e1 != 0 ? std_http_svc_error_status(e1) :
  let e2 = httpc_check_headers(hdr_count, hdr_bytes, 0) in
  e2 != 0 ? std_http_svc_error_status(e2) :
  let e3 = httpc_check_framing(has_cl, cl_count, cl_val, has_te, te_mode) in
  e3 != 0 ? std_http_svc_error_status(e3) :
  let body_len = has_cl == 1 ? cl_val : 0 in
  let e4 = httpc_check_body(method_id, body_len, max_body, 0) in
  e4 != 0 ? std_http_svc_error_status(e4) : 0;

// Bounded body progress tracker.
// Returns 0 if more bytes needed, 1 if exact body complete, -1 on overflow/invalid bounds.
/// [HTTP core] std http svc next after body. Params: (bytes_read, content_len, max_body). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_next_after_body(bytes_read:int, content_len:int, max_body:int) -> int =
  (max_body < 0 || content_len < 0 || content_len > max_body || bytes_read < 0) ? (0 - 1) :
  bytes_read > content_len ? (0 - 1) :
  bytes_read == content_len ? 1 : 0;

// Validate response status/body pair reusing httpc_check_status().
/// [HTTP core] std http svc resp ok. Params: (status_code, body_len, is_head). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_resp_ok(status_code:int, body_len:int, is_head:int) -> int =
  body_len < 0 ? 0 :
  let has_body = body_len > 0 ? 1 : 0 in
  httpc_check_status(status_code, has_body, is_head) == 0 ? 1 : 0;
// === end std/http_service.gs ===

// --- merged from std/http_proto_frames.gs ---
// Consolidated pure-GS domain module: std/http_proto_frames.gs
// Members: std/http-response.gs, std/http1.gs, std/http2_frame.gs, std/http2_hpack_static.gs, std/http3_frame.gs, std/hdr_status.gs

// === begin std/http-response.gs ===
// Canonical GS Standard Library: std/http-response (ABI v1)
// Scalar contract facade matching src/stdlib/http_bundle.gs (no duplicated engine).

/// [HTTP core] std http resp ok. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_resp_ok() -> int = 200;
/// [HTTP core] std http resp bad request. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_resp_bad_request() -> int = 400;
/// [HTTP core] std http resp not found. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http_resp_not_found() -> int = 404;

/// [HTTP core] std http resp is success. Params: (status). Returns: int (negative/non-zero signals contract error).
fn std_http_resp_is_success(status:int) -> int =
  (status >= 200 && status < 300) ? 1 : 0;
// === end std/http-response.gs ===

// === begin std/http1.gs ===
// Canonical GS Standard Library: std/http1 (ABI v1)
// Scalar contract facade matching src/stdlib/http_bundle.gs plus strict RFC 9112
// framing, header validation, request-smuggling conflict, and chunked-size primitives.

/// [HTTP core] std http1 max header bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http1_max_header_bytes() -> int = 32768;
/// [HTTP core] std http1 max chunk size. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_http1_max_chunk_size() -> int = 67108864;

/// [HTTP core] std http1 is keepalive. Params: (version_minor, conn_close). Returns: int (negative/non-zero signals contract error).
fn std_http1_is_keepalive(version_minor:int, conn_close:int) -> int =
  (version_minor >= 1 && conn_close == 0) ? 1 : 0;

/// [HTTP core] std http1 is tchar. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_http1_is_tchar(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
   c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 || c == 42 ||
   c == 43 || c == 45 || c == 46 || c == 94 || c == 95 || c == 96 || c == 124 || c == 126) ? 1 : 0;

/// [HTTP core] std http1 is header value char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_http1_is_header_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 126) || c >= 128) ? 1 : 0;

/// [HTTP core] std http1 framing conflict. Params: (has_cl, cl_count, has_te, te_chunked). Returns: int (negative/non-zero signals contract error).
fn std_http1_framing_conflict(has_cl:int, cl_count:int, has_te:int, te_chunked:int) -> int =
  ((has_cl == 1 && has_te == 1) || cl_count > 1 || (has_te == 1 && te_chunked == 0)) ? 1 : 0;

/// [HTTP core] std http1 chunk size ok. Params: (size). Returns: int (negative/non-zero signals contract error).
fn std_http1_chunk_size_ok(size:int) -> int =
  (size >= 0 && size <= std_http1_max_chunk_size()) ? 1 : 0;

/// [HTTP core] std http1 status valid. Params: (code). Returns: int (negative/non-zero signals contract error).
fn std_http1_status_valid(code:int) -> int =
  (code >= 100 && code <= 599) ? 1 : 0;
// === end std/http1.gs ===

// === begin std/http2_frame.gs ===
// std/http2_frame.gs — RFC 9113 HTTP/2 9-Byte Frame Header & Bounds Contract (Pure-GS)
// Validates frame length<=16384 (default SETTINGS_MAX_FRAME_SIZE), type 0..9, 31-bit stream ID rules.

/// [HTTP core] h2f default max len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn h2f_default_max_len() -> int = 16384;
/// [HTTP core] h2f abs max len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn h2f_abs_max_len() -> int = 16777215; // 2^24 - 1
/// [HTTP core] h2f max stream id. Params: (none). Returns: int (negative/non-zero signals contract error).
fn h2f_max_stream_id() -> int = 2147483647; // 2^31 - 1

/// [HTTP core] h2f validate header. Params: (len, ftype, flags, stream_id_raw, max_len). Returns: int (negative/non-zero signals contract error).
fn h2f_validate_header(len: int, ftype: int, flags: int, stream_id_raw: int, max_len: int) -> int =
  len < 0 || len > max_len || max_len > h2f_abs_max_len() ? gs_hdr_err1() :
  (ftype < 0 || ftype > 9 || flags < 0 || flags > 255 ? gs_hdr_err2() :
  ((stream_id_raw & 2147483648) != 0 ? gs_hdr_err4() :
  (((ftype == 4 || ftype == 6 || ftype == 7) && stream_id_raw != 0) ? gs_hdr_err3() :
  (((ftype == 0 || ftype == 1 || ftype == 2 || ftype == 3 || ftype == 5 || ftype == 9) && stream_id_raw == 0) ? gs_hdr_err3() :
  (ftype == 4 && (flags & 1) != 0 && len != 0 ? gs_hdr_err1() :
  (ftype == 6 && len != 8 ? gs_hdr_err1() :
  (ftype == 8 && len != 4 ? gs_hdr_err1() : gs_hdr_ok())))))));
// === end std/http2_frame.gs ===

// === begin std/http2_hpack_static.gs ===
// std/http2_hpack_static.gs — RFC 7541 HPACK Static Table Index & Prefix Contract (Pure-GS)
// Validates 1..61 static indices, Huffman/literal bounds, and dynamic-table max size guard.

/// [HTTP core] hpack static count. Params: (none). Returns: int (negative/non-zero signals contract error).
fn hpack_static_count() -> int = 61;
/// [HTTP core] hpack validate static index. Params: (idx). Returns: int (negative/non-zero signals contract error).
fn hpack_validate_static_index(idx: int) -> int =
  idx < 1 || idx > hpack_static_count() ? gs_hdr_err1() : gs_hdr_ok();

/// [HTTP core] hpack entry size. Params: (name_len, val_len, table_max). Returns: int (negative/non-zero signals contract error).
fn hpack_entry_size(name_len: int, val_len: int, table_max: int) -> int =
  name_len < 0 || val_len < 0 ? gs_hdr_err2() :
  (table_max < 0 || table_max > 65536 ? gs_hdr_err3() :
   name_len + val_len + gs_c_32());

/// [HTTP core] hpack fits table. Params: (name_len, val_len, table_max). Returns: bool (negative/non-zero signals contract error).
fn hpack_fits_table(name_len: int, val_len: int, table_max: int) -> bool =
  name_len >= 0 && val_len >= 0 && table_max >= 0 &&
  (name_len + val_len + gs_c_32()) <= table_max;

/// [HTTP core] hpack static method index. Params: (is_post). Returns: int (negative/non-zero signals contract error).
fn hpack_static_method_index(is_post: bool) -> int = is_post ? 3 : 2;
// === end std/http2_hpack_static.gs ===

// === begin std/http3_frame.gs ===
// std/http3_frame.gs — RFC 9114 HTTP/3 Frame Type & Bounds Contract (Pure-GS)
// Accepts DATA(0)/HEADERS(1)/CANCEL_PUSH(3)/SETTINGS(4)/PUSH_PROMISE(5)/GOAWAY(7)/MAX_PUSH_ID(13).
// Explicitly rejects forbidden HTTP/2 frame types PRIORITY(2)/PING(6)/WINDOW_UPDATE(8)/CONTINUATION(9).

/// [HTTP core] h3f is forbidden h2. Params: (ftype). Returns: bool (negative/non-zero signals contract error).
fn h3f_is_forbidden_h2(ftype: int) -> bool =
  ftype == 2 || ftype == 6 || ftype == 8 || ftype == 9;

/// [HTTP core] h3f validate frame. Params: (ftype, flen, is_control_stream, max_len). Returns: int (negative/non-zero signals contract error).
fn h3f_validate_frame(ftype: int, flen: int, is_control_stream: bool, max_len: int) -> int =
  h3f_is_forbidden_h2(ftype) ? gs_hdr_err1() :
  (flen < 0 || flen > max_len ? gs_hdr_err2() :
  ((ftype == 4 || ftype == 7 || ftype == 3 || ftype == 13) && !is_control_stream ? gs_hdr_err3() :
  ((ftype == 0 || ftype == 1 || ftype == 5) && is_control_stream ? gs_hdr_err3() : gs_hdr_ok())));
// === end std/http3_frame.gs ===

// --- merged from std/net_rpc_extra.gs ---
// Consolidated pure-GS domain module: std/net_rpc_extra.gs
// Members: std/postgres.gs, std/redis_resp2.gs, std/rtsp_status.gs, std/socks5_handshake.gs, std/websocket.gs, std/websocket_frame.gs

// === begin std/postgres.gs ===
// Canonical GS Standard Library: std/postgres (ABI v1)
// Scalar contract facade matching src/stdlib/postgres_bundle.gs (no duplicated engine).

/// [HTTP core] std pg arena words. Params: (desc_count). Returns: int (negative/non-zero signals contract error).
fn std_pg_arena_words(desc_count:int) -> int =
  gs_c_32() + std_max(0, desc_count) * gs_c_10();
// === end std/postgres.gs ===

// === begin std/redis_resp2.gs ===
// std/redis_resp2.gs — Redis RESP2 Wire Prefix & Bounded Length Contract (Pure-GS)
// Validates type prefix (+ - : $ *), bulk string len in [-1..536870912], array len in [-1..1048576].

/// [HTTP core] resp2 max bulk. Params: (none). Returns: int (negative/non-zero signals contract error).
fn resp2_max_bulk() -> int = 536870912; // 512 MiB

/// [HTTP core] resp2 valid prefix. Params: (ch). Returns: bool (negative/non-zero signals contract error).
fn resp2_valid_prefix(ch: int) -> bool =
  ch == 43 || ch == 45 || ch == 58 || ch == 36 || ch == 42;

/// [HTTP core] resp2 validate prefix. Params: (ch). Returns: int (negative/non-zero signals contract error).
fn resp2_validate_prefix(ch: int) -> int =
  resp2_valid_prefix(ch) ? gs_hdr_ok() : gs_hdr_err1();

/// [HTTP core] resp2 validate bulk len. Params: (len). Returns: int (negative/non-zero signals contract error).
fn resp2_validate_bulk_len(len: int) -> int =
  len < -1 || len > resp2_max_bulk() ? gs_hdr_err2() : gs_hdr_ok();

/// [HTTP core] resp2 validate array len. Params: (len). Returns: int (negative/non-zero signals contract error).
fn resp2_validate_array_len(len: int) -> int =
  len < -1 || len > 1048576 ? gs_hdr_err3() : gs_hdr_ok();
// === end std/redis_resp2.gs ===

// === begin std/rtsp_status.gs ===
// std/rtsp_status.gs — RFC 2326/7826 RTSP Status-Line Contract (Pure-GS)
// Validates version code in {10=1.0, 20=2.0}, status code in 100..599, cseq >= 0.

/// [HTTP core] rtsp status validate. Params: (ver_code, status_code, cseq). Returns: int (negative/non-zero signals contract error).
fn rtsp_status_validate(ver_code: int, status_code: int, cseq: int) -> int =
  (ver_code != 10 && ver_code != 20) ? gs_hdr_err1() :
  ((status_code < 100 || status_code > 599) ? gs_hdr_err2() :
  (cseq < 0 ? gs_hdr_err3() : gs_hdr_ok()));
// === end std/rtsp_status.gs ===

// === begin std/socks5_handshake.gs ===
// std/socks5_handshake.gs — RFC 1928 SOCKS5 Greeting & Request Framing Contract (Pure-GS)
// Validates version==5, nmethods 1..255, CMD (1=CONNECT,2=BIND,3=UDP), ATYP (1/3/4) addr length.

/// [HTTP core] socks5 validate greeting. Params: (ver, nmethods, avail). Returns: int (negative/non-zero signals contract error).
fn socks5_validate_greeting(ver: int, nmethods: int, avail: int) -> int =
  ver != gs_c_5() ? gs_hdr_err1() :
  (nmethods < 1 || nmethods > 255 ? gs_hdr_err5() :
  (avail < 2 + nmethods ? gs_hdr_err5() : gs_hdr_ok()));

/// [HTTP core] socks5 validate request. Params: (ver, cmd, rsv, atyp, addr_len). Returns: int (negative/non-zero signals contract error).
fn socks5_validate_request(ver: int, cmd: int, rsv: int, atyp: int, addr_len: int) -> int =
  ver != gs_c_5() ? gs_hdr_err1() :
  (cmd < 1 || cmd > 3 ? gs_hdr_err2() :
  (rsv != 0 ? gs_hdr_err3() :
  (atyp == 1 ? (addr_len == 4 ? gs_hdr_ok() : gs_hdr_err5()) :
  (atyp == 4 ? (addr_len == 16 ? gs_hdr_ok() : gs_hdr_err5()) :
  (atyp == 3 ? (addr_len >= 1 && addr_len <= 255 ? gs_hdr_ok() : gs_hdr_err5()) : gs_hdr_err4())))));
// === end std/socks5_handshake.gs ===

// === begin std/websocket.gs ===
// Canonical GS Standard Library: std/websocket (ABI v1)
// Scalar contract facade matching src/stdlib/ws_bundle.gs (no duplicated engine).

/// [HTTP core] std ws err protocol. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_ws_err_protocol() -> int = 1002;
/// [HTTP core] std ws err utf8. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_ws_err_utf8() -> int = 1007;
/// [HTTP core] std ws err capacity. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_ws_err_capacity() -> int = 1009;

/// [HTTP core] std ws arena words. Params: (max_msg_bytes). Returns: int (negative/non-zero signals contract error).
fn std_ws_arena_words(max_msg_bytes:int) -> int =
  gs_c_64() + ((std_max(0, max_msg_bytes) + 3) / 4);
// === end std/websocket.gs ===

// === begin std/websocket_frame.gs ===
// std/websocket_frame.gs — RFC 6455 WebSocket Frame Header & Masking Contract (Pure-GS)
// Enforces RSV==0, valid opcode, control frame payload<=125 & FIN==1, client->server MUST mask.

/// [HTTP core] wsf is control. Params: (opcode). Returns: bool (negative/non-zero signals contract error).
fn wsf_is_control(opcode: int) -> bool = opcode >= 8;
/// [HTTP core] wsf valid opcode. Params: (opcode). Returns: bool (negative/non-zero signals contract error).
fn wsf_valid_opcode(opcode: int) -> bool =
  opcode == 0 || opcode == 1 || opcode == 2 || opcode == 8 || opcode == 9 || opcode == 10;

/// [HTTP core] wsf validate header. Params: (fr=(fin<<32)|rsv, opcode, masked, payload_len, from_client, max_payload). Returns: int (negative/non-zero signals contract error).
fn wsf_validate_header(fr: int, opcode: int, masked: int, payload_len: int, from_client: bool, max_payload: int) -> int =
  let fin = fr >> 32 in
  let rsv = fr & 4294967295 in
  rsv != 0 ? -1 :
  (!wsf_valid_opcode(opcode) ? -2 :
  (wsf_is_control(opcode) && (fin == 0 || payload_len > 125) ? -3 :
  (from_client && masked == 0 ? -4 :
  (!from_client && masked != 0 ? -4 :
  (payload_len < 0 || payload_len > max_payload ? gs_hdr_err5() : 0)))));

/// [HTTP core] wsf wire header len. Params: (payload_len, masked). Returns: int (negative/non-zero signals contract error).
fn wsf_wire_header_len(payload_len: int, masked: int) -> int =
  payload_len < 0 ? gs_hdr_err5() :
  2 + (payload_len <= 125 ? 0 : (payload_len <= 65535 ? 2 : 8)) + (masked != 0 ? 4 : 0);
// === end std/websocket_frame.gs ===

/// Restore public zero-arg constant getter removed during Phase 0.4j dedup (for tasks-v2-corpus.gsbundle).
fn h2f_header_len() -> int = 9;

/// [http core] Restored public zero-arg const getter (Wave 2, from 4e6e0510).
fn std_http1_max_request_line() -> int = 4096;

/// [http core] Restored public zero-arg const getter (Wave 3, from 2907418e).
fn std_http1_max_headers() -> int = 128;

/// Restored Wave 6 (dfaee1897): WebSocket text event tag.
fn std_ws_event_text() -> int = 1;
/// Restored Wave 6 (4e6e0510e): HTTP/1.1 minor version constant.
fn std_http1_version_minor() -> int = 1;
/// Restored Wave 6 (dfaee1897): Postgres wire malformed status code.
fn std_pg_status_malformed() -> int = 2;

/// Restored Wave 7 (0165db759): ASCII uppercase to lowercase helper.
fn std_http_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Restored Wave 7 (dfaee1897): HTTP server listen backlog.
fn std_http_srv_backlog() -> int = 128;

/// Restored Wave 8 PQC-safe std helper `std_http_ows`.
fn std_http_ows(c:int) -> int =
  (c == 32 || c == 9) ? 1 : 0;
/// Restored Wave 8 PQC-safe std helper `std_ws_event_binary`.
fn std_ws_event_binary() -> int = 2;

/// Restored Wave 9 PQC-safe std helper `wsf_ok`.
fn wsf_ok() -> int = 0;

/// Restored Wave 10 helper `wsf_err_ctrl` verbatim from 6b270d137:std/websocket_frame.gs.
fn wsf_err_ctrl() -> int = -3;

/// Restored Wave 10 helper `wsf_err_mask` verbatim from 6b270d137:std/websocket_frame.gs.
fn wsf_err_mask() -> int = -4;

/// Restored Wave 10 helper `wsf_err_opcode` verbatim from 6b270d137:std/websocket_frame.gs.
fn wsf_err_opcode() -> int = -2;

/// Restored Wave 10 helper `wsf_err_rsv` verbatim from 6b270d137:std/websocket_frame.gs.
fn wsf_err_rsv() -> int = -1;
