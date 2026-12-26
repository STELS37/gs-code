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
fn httpc_max_target_len() -> int = 8192;
fn httpc_max_hdr_count() -> int = 100;
fn httpc_max_hdr_bytes() -> int = 32768;
fn httpc_default_max_body() -> int = 16777216;

// ---- Method & version predicates ----
fn httpc_valid_method(method_id: int) -> int =
  ((method_id >= 1) && (method_id <= 7)) ? 1 : 0;

fn httpc_valid_version(ver: int) -> int =
  ((ver == 10) || (ver == 11)) ? 1 : 0;

fn httpc_method_allows_body(method_id: int) -> int =
  ((method_id == 3) || (method_id == 4) || (method_id == 7)) ? 1 : 0;

// ---- Start-line validator ----
fn httpc_check_request_line(method_id: int, ver: int, target_len: int, target_flags: int) -> int =
  (httpc_valid_method(method_id) == 0) ? 401 :
  (httpc_valid_version(ver) == 0) ? 402 :
  ((target_len <= 0) || (target_len > httpc_max_target_len()) || (target_flags != 0)) ? 403 : 0;

// ---- Header envelope & injection protection ----
// hdr_flags != 0 indicates CRLF, NUL, bare CR/LF, invalid name token, or obs-fold.
fn httpc_check_headers(hdr_count: int, hdr_bytes: int, hdr_flags: int) -> int =
  (hdr_flags != 0) ? 405 :
  ((hdr_count < 0) || (hdr_count > httpc_max_hdr_count())) ? 404 :
  ((hdr_bytes < 0) || (hdr_bytes > httpc_max_hdr_bytes())) ? 404 : 0;

// ---- Framing & request smuggling defense ----
// has_cl: 0 or 1; cl_count: number of Content-Length headers; cl_val: parsed CL >= 0
// has_te: 0 or 1; te_mode: 0=none, 1=chunked, other=unsupported/ambiguous
fn httpc_check_framing(has_cl: int, cl_count: int, cl_val: int, has_te: int, te_mode: int) -> int =
  (((has_cl != 0) && (has_cl != 1)) || ((has_te != 0) && (has_te != 1))) ? 406 :
  ((has_cl == 1) && (has_te == 1)) ? 406 :
  ((has_cl == 1) && ((cl_count != 1) || (cl_val < 0))) ? 406 :
  ((has_cl == 0) && (cl_count != 0)) ? 406 :
  ((has_te == 1) && (te_mode != 1)) ? 406 :
  ((has_te == 0) && (te_mode != 0)) ? 406 : 0;

// ---- Body size limit check ----
fn httpc_check_body(method_id: int, content_len: int, max_body: int, flags: int) -> int =
  (flags != 0) ? 405 :
  (httpc_valid_method(method_id) == 0) ? 401 :
  ((max_body < 0) || (max_body > httpc_default_max_body())) ? 407 :
  ((content_len < 0) || (content_len > max_body)) ? 407 :
  ((content_len > 0) && (httpc_method_allows_body(method_id) == 0)) ? 407 : 0;

// ---- Response status code validator ----
fn httpc_status_forbids_body(code: int) -> int =
  (((code >= 100) && (code <= 199)) || (code == 204) || (code == 304)) ? 1 : 0;

fn httpc_check_status(code: int, has_body: int, is_head: int) -> int =
  ((code < 100) || (code > 599)) ? 408 :
  (((has_body != 0) && (has_body != 1)) || ((is_head != 0) && (is_head != 1))) ? 408 :
  ((has_body == 1) && ((is_head == 1) || (httpc_status_forbids_body(code) == 1))) ? 408 : 0;

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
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

fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 1) ? httpc_check_request_line(a, b, c, d) :
  (op == 2) ? httpc_check_headers(a, b, c) :
  (op == 3) ? httpc_check_framing(a, b, c, d, e) :
  (op == 4) ? httpc_check_body(a, b, c, d) :
  (op == 5) ? httpc_check_status(a, b, c) :
  (op == 6) ? httpc_selftest(a) : 499;
