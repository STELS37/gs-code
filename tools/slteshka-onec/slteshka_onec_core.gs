// tools/slteshka-onec/slteshka_onec_core.gs
// DE2-SLTESHA-ONEC-CONNECTOR-PURE-GS-CORE-V1 (salts=133941..133960)
// Pure-GS zero-libc core mirroring de2 slteshka-ms-onec-connector-service-1 (769.1MiB / 1.75GiB RAM).
// Source: /srv/projects/slteshka-microservices/microservices/onec-connector-service
// Method bitmask: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH
// Access tier: 0=internal, 1=public/user(/api/onec,/api/v1/onec), 2=v2(/api/v2/onec), 3=integration(/api/integration/v1)

/// Returns the base build salt for slteshka_onec_core.
fn onec_salt_base() -> int = 133941;
/// Returns the total count of registered 1C route families.
fn onec_route_family_count() -> int = 12;

// Exact limits from application.yml
/// Returns the maximum allowed request text length.
fn onec_max_request_text() -> int = 255;
/// Returns the maximum allowed conversation history message count.
fn onec_max_history_msgs() -> int = 10;
/// Returns the per-minute request rate limit threshold.
fn onec_rate_limit_per_min() -> int = 20;
/// Returns the daily report quota for managers.
fn onec_manager_daily_report_limit() -> int = 5;
/// Returns the timeout budget in ms for assistant routes.
fn onec_assistant_timeout_ms() -> int = 8000;
/// Returns the timeout budget in ms for structured routes.
fn onec_structured_timeout_ms() -> int = 180000;
/// Returns the timeout budget in ms for research routes.
fn onec_research_timeout_ms() -> int = 300000;
/// Returns the maximum readable workspace file size in bytes.
fn onec_workspace_max_file_bytes() -> int = 52428800;
/// Returns the cap on workspace search result entries.
fn onec_workspace_max_search_results() -> int = 30;
/// Returns the cap on extracted text characters per file.
fn onec_workspace_max_extracted_chars() -> int = 120000;
/// Returns the maximum fetched web page size in bytes.
fn onec_web_max_page_bytes() -> int = 2097152;
/// Returns the maximum allowed HTTP redirect hops.
fn onec_web_max_redirects() -> int = 4;

// Route family method bitmasks
//  1: /api/onec/status (+/api/v1)                      -> GET
//  2: /api/onec/connections*                           -> GET|POST
//  3: /api/onec/connections/{id}/assistant/*           -> GET|POST
//  4: /api/onec/connections/{id}/assistant/v2/conv*    -> GET|POST|DELETE|PATCH (27)
//  5: /api/onec/credit-obligations/*                   -> GET|POST
//  6: /api/onec/technical-issues*                      -> GET|POST|PATCH (19)
//  7: /api/onec/workspace/*                            -> GET|POST
//  8: /api/v2/onec/connections/{id}/*                  -> GET|POST
//  9: /api/v2/onec/operation-profiles*                 -> GET|POST
// 10: /api/integration/v1/(connections/*/jobs|jobs/*)  -> GET|POST
// 11: /api/integration/v1/(print/*|artifacts/*)        -> GET|POST
// 12: /internal/(onec/document-search|v1/corporate-finance)/* -> GET
/// Returns the allowed HTTP methods bitmask for a route.
fn onec_route_methods(rid:int) -> int =
  rid == 1 ? 1 :
  rid == 2 ? 3 :
  rid == 3 ? 3 :
  rid == 4 ? 27 :
  rid == 5 ? 3 :
  rid == 6 ? 19 :
  rid == 7 ? 3 :
  rid == 8 ? 3 :
  rid == 9 ? 3 :
  rid == 10 ? 3 :
  rid == 11 ? 3 :
  rid == 12 ? 1 : 0;

// Route family access tier: 0=internal, 1=user, 2=v2, 3=integration, -1=unknown
/// Returns the timeout/priority tier ID for a route.
fn onec_route_tier(rid:int) -> int =
  (rid >= 1 && rid <= 7) ? 1 :
  (rid == 8 || rid == 9) ? 2 :
  (rid == 10 || rid == 11) ? 3 :
  rid == 12 ? 0 : (0 - 1);

// Route dispatch: 404 unknown, 403 internal accessed by external caller, 405 bad method, 200 ok
/// Validates and dispatches a 1C route request descriptor.
fn onec_route_dispatch(rid:int, method_bit:int, caller_is_internal:int) -> int =
  let allowed = onec_route_methods(rid) in
  allowed == 0 ? 404 :
  (onec_route_tier(rid) == 0 && caller_is_internal == 0) ? 403 :
  ((allowed & method_bit) == 0 ? 405 : 200);

// RFC 9112 framing check
/// Validates HTTP request framing constraints for 1C routes.
fn onec_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > max_body) ? 413 : 0;

// Request text / quota / rate-limit validation
/// Validates payload bounds for assistant requests.
fn onec_validate_assistant_req(text_len:int, history_len:int, reqs_this_min:int) -> int =
  (text_len <= 0 || text_len > onec_max_request_text()) ? 400 :
  history_len < 0 || history_len > onec_max_history_msgs() ? 400 :
  reqs_this_min >= onec_rate_limit_per_min() ? 429 : 200;

/// Checks whether the daily report quota permits execution.
fn onec_check_daily_report_quota(used_today:int, quota_avail:int) -> int =
  quota_avail == 0 ? 503 :
  used_today >= onec_manager_daily_report_limit() ? 429 : 200;

/// Validates workspace file size and safety policy.
fn onec_check_workspace_file(size_bytes:int, extracted_chars:int, search_results:int) -> int =
  (size_bytes < 0 || size_bytes > onec_workspace_max_file_bytes()) ? 413 :
  (extracted_chars < 0 || extracted_chars > onec_workspace_max_extracted_chars()) ? 413 :
  (search_results < 0 || search_results > onec_workspace_max_search_results()) ? 400 : 200;

// IntegrationJobStatus (0..11) from IntegrationJobStatus.java
// 7=COMPLETED, 8=COMPLETED_WITH_WARNINGS, 9=FAILED_FINAL, 11=CANCELLED
/// Returns 1 if a job status represents a terminal state.
fn onec_job_is_terminal(st:int) -> int =
  (st == 7 || st == 8 || st == 9 || st == 11) ? 1 : 0;

// IntegrationJobCancelMode: 0=COOPERATIVE, 1=NOT_STARTED_ONLY, 2=UNSUPPORTED
/// Returns 1 if a job status allows cancellation.
fn onec_job_can_cancel(st:int, cancel_mode:int) -> int =
  (st < 0 || st > 11) ? 400 :
  onec_job_is_terminal(st) == 1 ? 409 :
  cancel_mode == 2 ? 409 :
  (cancel_mode == 1 && st >= 2) ? 409 : 202;

// OperationProfile.IdempotencyMode: 0=NONE, 1=IDEMPOTENT, 2=COALESCING
/// Validates idempotency key state for deduplication.
fn onec_check_idempotency(mode:int, has_key:int, key_exists:int, same_hash:int) -> int =
  mode == 0 ? 200 :
  (mode != 1 && mode != 2) ? 400 :
  has_key == 0 ? 400 :
  (key_exists == 1 && same_hash == 1) ? 200 :
  (key_exists == 1 && same_hash == 0) ? 409 : 202;

// OneCConnectorExceptionHandler error code -> HTTP status mapping
// 1=CONN_NOT_FOUND, 2=ASSISTANT_DISABLED, 3=CONN_DISABLED, 4=REMOTE_TIMEOUT,
// 5=REMOTE_BAD_REQ, 6=REMOTE_BAD_GW, 7=PRINT_API_BUSY, 8=PRINT_RATE_LIMIT,
// 9=ACCESS_DENIED, 10=DAILY_LIMIT, 11=OPTIMISTIC_LOCK, 12=SBIS_IN_PROGRESS
/// Maps an internal 1C error code to its HTTP status code.
fn onec_error_http(err_code:int) -> int =
  (err_code == 1 || err_code == 2) ? 404 :
  (err_code == 3 || err_code == 11 || err_code == 12) ? 409 :
  err_code == 4 ? 504 :
  err_code == 5 ? 400 :
  err_code == 6 ? 502 :
  err_code == 7 ? 503 :
  (err_code == 8 || err_code == 10) ? 429 :
  err_code == 9 ? 403 : 500;

/// Runs the built-in 1C route policy and quota self-tests.
fn onec_selftest() -> int =
  // Route dispatch & access tier (10 checks)
  let t1 = onec_route_dispatch(1, 1, 0) == 200 ? 0 : 1 in
  let t2 = onec_route_dispatch(1, 2, 0) == 405 ? 0 : 2 in
  let t3 = onec_route_dispatch(99, 1, 1) == 404 ? 0 : 3 in
  let t4 = onec_route_dispatch(4, 16, 0) == 200 ? 0 : 4 in
  let t5 = onec_route_dispatch(4, 4, 0) == 405 ? 0 : 5 in
  let t6 = onec_route_dispatch(6, 16, 0) == 200 ? 0 : 6 in
  let t7 = onec_route_dispatch(6, 8, 0) == 405 ? 0 : 7 in
  let t8 = onec_route_dispatch(12, 1, 0) == 403 ? 0 : 8 in
  let t9 = onec_route_dispatch(12, 1, 1) == 200 ? 0 : 9 in
  let t10 = onec_route_dispatch(12, 2, 1) == 405 ? 0 : 10 in
  // RFC 9112 framing (5 checks)
  let f1 = onec_check_framing(1, 1, 1, 10, 1024) == 400 ? 0 : 11 in
  let f2 = onec_check_framing(1, 0, 2, 10, 1024) == 400 ? 0 : 12 in
  let f3 = onec_check_framing(1, 0, 1, 0 - 1, 1024) == 400 ? 0 : 13 in
  let f4 = onec_check_framing(1, 0, 1, 2048, 1024) == 413 ? 0 : 14 in
  let f5 = onec_check_framing(1, 0, 1, 128, 1024) == 0 ? 0 : 15 in
  // Limits / quotas / workspace (7 checks)
  let l1 = onec_validate_assistant_req(100, 5, 19) == 200 ? 0 : 16 in
  let l2 = onec_validate_assistant_req(256, 5, 0) == 400 ? 0 : 17 in
  let l3 = onec_validate_assistant_req(10, 11, 0) == 400 ? 0 : 18 in
  let l4 = onec_validate_assistant_req(10, 0, 20) == 429 ? 0 : 19 in
  let l5 = onec_check_daily_report_quota(4, 1) == 200 && onec_check_daily_report_quota(5, 1) == 429 ? 0 : 20 in
  let l6 = onec_check_daily_report_quota(0, 0) == 503 ? 0 : 21 in
  let l7 = onec_check_workspace_file(52428800, 120000, 30) == 200 && onec_check_workspace_file(52428801, 0, 0) == 413 ? 0 : 22 in
  // Job terminal & cancel invariants (6 checks)
  let j1 = onec_job_is_terminal(7) == 1 && onec_job_is_terminal(8) == 1 && onec_job_is_terminal(9) == 1 && onec_job_is_terminal(11) == 1 ? 0 : 23 in
  let j2 = onec_job_is_terminal(0) == 0 && onec_job_is_terminal(3) == 0 && onec_job_is_terminal(10) == 0 ? 0 : 24 in
  let j3 = onec_job_can_cancel(7, 0) == 409 ? 0 : 25 in
  let j4 = onec_job_can_cancel(1, 2) == 409 ? 0 : 26 in
  let j5 = onec_job_can_cancel(2, 1) == 409 && onec_job_can_cancel(1, 1) == 202 ? 0 : 27 in
  let j6 = onec_job_can_cancel(3, 0) == 202 ? 0 : 28 in
  // Idempotency invariants (4 checks)
  let i1 = onec_check_idempotency(0, 0, 0, 0) == 200 ? 0 : 29 in
  let i2 = onec_check_idempotency(1, 0, 0, 0) == 400 ? 0 : 30 in
  let i3 = onec_check_idempotency(1, 1, 1, 1) == 200 && onec_check_idempotency(1, 1, 1, 0) == 409 ? 0 : 31 in
  let i4 = onec_check_idempotency(2, 1, 0, 0) == 202 ? 0 : 32 in
  // Error mapping (4 checks)
  let e1 = onec_error_http(1) == 404 && onec_error_http(2) == 404 && onec_error_http(3) == 409 ? 0 : 33 in
  let e2 = onec_error_http(4) == 504 && onec_error_http(5) == 400 && onec_error_http(6) == 502 ? 0 : 34 in
  let e3 = onec_error_http(7) == 503 && onec_error_http(8) == 429 && onec_error_http(9) == 403 ? 0 : 35 in
  let e4 = onec_error_http(10) == 429 && onec_error_http(11) == 409 && onec_error_http(12) == 409 ? 0 : 36 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 +
  f1 + f2 + f3 + f4 + f5 +
  l1 + l2 + l3 + l4 + l5 + l6 + l7 +
  j1 + j2 + j3 + j4 + j5 + j6 +
  i1 + i2 + i3 + i4 +
  e1 + e2 + e3 + e4;

effect(write, exit_group)
/// Entry point for slteshka_onec_core CLI.
fn main() -> int =
  let rc = onec_selftest() in
  rc == 0 ? (
    let _w = sys_write(1, "ONEC_SELFTEST_OK routes=12 tests=36\n", 36) in
    sys_exit(0 + (_w & 0))
  ) : sys_exit(rc);
