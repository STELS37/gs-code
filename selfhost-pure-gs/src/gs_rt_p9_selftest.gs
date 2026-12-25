// Pure-GS Zero-Libc Phase 9 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p9.c)
// Covers JSON escape overflow guard and HTTP request CRLF-injection / empty-field / arena bounds.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = empty field or CRLF/control injection in HTTP method/host/path
//   5 = HTTP request arena overflow
//   6 = JSON escape arena overflow
//  10..11 = internal selftest invariant failure

fn gs_p9_json_esc_ok(needed_bytes:int, cap:int) -> int
  = (needed_bytes < 0 || needed_bytes > cap) ? 6 : 0;

fn gs_p9_http_req_ok(method_len:int, host_len:int, path_len:int, has_crlf:int, content_len:int, cap:int) -> int
  = (method_len <= 0 || host_len <= 0 || path_len <= 0 || has_crlf != 0) ? 1 :
    ((content_len < -1) ? 1 : ((method_len + host_len + path_len + 64 > cap) ? 5 : 0));

fn gs_rt_p9_selftest_eval(
  esc_needed:int,
  esc_cap:int,
  method_len:int,
  host_len:int,
  path_len:int,
  has_crlf:int,
  content_len:int,
  req_cap:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 6 || result == 10 || result == 11
  = (gs_p9_json_esc_ok(6, 512) != 0 || gs_p9_json_esc_ok(6, 3) != 6) ? 10 :
    ((gs_p9_http_req_ok(3, 11, 8, 0, -1, 512) != 0 || gs_p9_http_req_ok(3, 1, 2, 1, -1, 512) != 1 || gs_p9_http_req_ok(0, 1, 2, 0, -1, 512) != 1 || gs_p9_http_req_ok(3, 11, 5, 0, -1, 16) != 5) ? 11 :
    (gs_p9_json_esc_ok(esc_needed, esc_cap) != 0 ? 6 :
    gs_p9_http_req_ok(method_len, host_len, path_len, has_crlf, content_len, req_cap)));
