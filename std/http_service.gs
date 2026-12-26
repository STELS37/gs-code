// std/http_service.gs — Pure-GS zero-libc HTTP/1.1 keep-alive framing & bounded service state machine.
// Reuses std/http_contract.gs (zero duplication) with fail-closed typed error responses.

import std/hdr_status;
import std/http_contract;

// Connection lifecycle states
fn std_http_svc_st_idle() -> int = 0;
fn std_http_svc_st_recv_line() -> int = 1;
fn std_http_svc_st_recv_hdrs() -> int = 2;
fn std_http_svc_st_recv_body() -> int = 3;
fn std_http_svc_st_dispatch() -> int = 4;
fn std_http_svc_st_send_resp() -> int = 5;
fn std_http_svc_st_keepalive() -> int = 6;
fn std_http_svc_st_close() -> int = 7;
fn std_http_svc_st_error() -> int = 8;

// Service policy bounds
fn std_http_svc_max_keepalive_reqs() -> int = 1000;
fn std_http_svc_max_pipeline_depth() -> int = 16;
fn std_http_svc_idle_timeout_ms() -> int = 30000;

fn std_http_svc_valid_state(st:int) -> int =
  (st >= 0 && st <= 8) ? 1 : 0;

// Fail-closed HTTP/1.1 connection state transition validator.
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
fn std_http_svc_keepalive_allowed(ver:int, conn_close_hdr:int, resp_status:int, framing_ok:int, req_count:int, max_reqs:int) -> int =
  framing_ok != 1 ? 0 :
  conn_close_hdr != 0 ? 0 :
  (resp_status == 400 || resp_status == 408 || resp_status == 413 || resp_status == 431 || resp_status == 505) ? 0 :
  (max_reqs <= 0 || req_count < 0 || req_count >= max_reqs) ? 0 :
  ver == 11 ? 1 : 0;

// Map contract error code (from std/http_contract.gs) to typed HTTP status code.
// 0 => 0 (OK), non-zero => 4xx/5xx error status.
fn std_http_svc_error_status(err:int) -> int =
  err == 0 ? 0 :
  err == 202 ? 505 :
  err == 203 ? 414 :
  err == 204 ? 431 :
  err == 205 ? 400 :
  err == 206 ? 413 : 400;

// Full fail-closed request validation composing std/http_contract.gs helpers.
// Returns 0 on valid request, otherwise typed HTTP status code (400/413/414/431/505).
fn std_http_svc_check_request(method_id:int, ver:int, target_len:int, hdr_count:int, hdr_bytes:int, has_cl:int, cl_count:int, cl_val:int, has_te:int, te_mode:int, max_body:int) -> int =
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
fn std_http_svc_next_after_body(bytes_read:int, content_len:int, max_body:int) -> int =
  (max_body < 0 || content_len < 0 || content_len > max_body || bytes_read < 0) ? (0 - 1) :
  bytes_read > content_len ? (0 - 1) :
  bytes_read == content_len ? 1 : 0;

// Validate response status/body pair reusing httpc_check_status().
fn std_http_svc_resp_ok(status_code:int, body_len:int, is_head:int) -> int =
  body_len < 0 ? 0 :
  let has_body = body_len > 0 ? 1 : 0 in
  httpc_check_status(status_code, has_body, is_head) == 0 ? 1 : 0;
