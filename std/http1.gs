// Canonical GS Standard Library: std/http1 (ABI v1)
// Scalar contract facade matching src/stdlib/http1.gs plus strict RFC 9112
// framing, header validation, request-smuggling conflict, and chunked-size primitives.
import std/http

fn std_http1_version_minor() -> int = 1;
fn std_http1_max_request_line() -> int = 4096;
fn std_http1_max_headers() -> int = 128;
fn std_http1_max_header_bytes() -> int = 32768;
fn std_http1_max_chunk_size() -> int = 67108864;

fn std_http1_is_keepalive(version_minor:int, conn_close:int) -> int =
  (version_minor >= 1 && conn_close == 0) ? 1 : 0;

fn std_http1_is_tchar(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
   c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 || c == 42 ||
   c == 43 || c == 45 || c == 46 || c == 94 || c == 95 || c == 96 || c == 124 || c == 126) ? 1 : 0;

fn std_http1_is_header_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 126) || c >= 128) ? 1 : 0;

fn std_http1_framing_conflict(has_cl:int, cl_count:int, has_te:int, te_chunked:int) -> int =
  ((has_cl == 1 && has_te == 1) || cl_count > 1 || (has_te == 1 && te_chunked == 0)) ? 1 : 0;

fn std_http1_chunk_size_ok(size:int) -> int =
  (size >= 0 && size <= std_http1_max_chunk_size()) ? 1 : 0;

fn std_http1_status_valid(code:int) -> int =
  (code >= 100 && code <= 599) ? 1 : 0;
