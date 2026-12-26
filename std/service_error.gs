// Canonical GS Standard Library: std/service_error (ABI v1)
// Unified error taxonomy across system services:
//   domain 0 = OK (code 0)
//   domain 1 = IO      (std/io_contract.gs: 1..4)
//   domain 2 = SCHEMA  (std/schema.gs: 101..107, 201)
//   domain 3 = NET     (std/net_contract.gs: 301..308, 399)
//   domain 4 = HTTP    (std/http_contract.gs: 401..408, 499)
//   domain 5 = KV      (std/kv_contract.gs: 501..508, 599)
//   domain 6 = FRAME   (std/service_frame.gs: 601..608, 699)
//   domain 99 = UNKNOWN (fail-closed)
//
// Severity levels:
//   0 = OK
//   1 = TRANSIENT (retryable)
//   2 = CLIENT_OR_EOF (non-retryable, safe drop)
//   3 = SECURITY_OR_INTEGRITY (fail-closed hard reject)
//   4 = FATAL_INTERNAL (fail-closed abort)
//
// Fail-closed disposition:
//   0 = PROCEED (code == 0)
//   1 = RETRY_WITH_BACKOFF (transient retryable)
//   2 = REJECT_CLOSED (hard reject / drop / abort)

// ---- Domain lookup ----
fn serr_domain(code: int) -> int =
  (code == 0) ? 0 :
  ((code >= 1) && (code <= 4)) ? 1 :
  (((code >= 101) && (code <= 107)) || (code == 201)) ? 2 :
  (((code >= 301) && (code <= 308)) || (code == 399)) ? 3 :
  (((code >= 401) && (code <= 408)) || (code == 499)) ? 4 :
  (((code >= 501) && (code <= 508)) || (code == 599)) ? 5 :
  (((code >= 601) && (code <= 608)) || (code == 699)) ? 6 : 99;

// ---- Exact known-code predicate (1 = known, 0 = unknown/fail-closed) ----
fn serr_is_known(code: int) -> int =
  (serr_domain(code) != 99) ? 1 : 0;

// ---- Retryability (1 = retryable transient, 0 = non-retryable fail-closed) ----
fn serr_retryable(code: int) -> int =
  ((code == 1) || (code == 3) || (code == 306) || (code == 307) || (code == 606)) ? 1 : 0;

// ---- Severity classification ----
fn serr_severity(code: int) -> int =
  (code == 0) ? 0 :
  (serr_retryable(code) == 1) ? 1 :
  ((code == 405) || (code == 406) || (code == 501) || (code == 505) || (code == 508) ||
   (code == 601) || (code == 605) || (code == 608)) ? 3 :
  ((code == 4) || (code == 201) || (code == 302) || (code == 399) ||
   (code == 499) || (code == 507) || (code == 599) || (code == 699) ||
   (serr_is_known(code) == 0)) ? 4 : 2;

// ---- Fail-closed disposition ----
fn serr_fail_closed(code: int) -> int =
  (code == 0) ? 0 :
  (serr_retryable(code) == 1) ? 1 : 2;

// ---- Canonical HTTP status mapping ----
fn serr_http_status(code: int) -> int =
  (code == 0) ? 200 :
  (code == 1) ? 503 :
  (code == 2) ? 502 :
  (code == 3) ? 504 :
  (code == 4) ? 500 :
  ((code >= 101) && (code <= 107)) ? 400 :
  (code == 201) ? 501 :
  (code == 306) ? 429 :
  (code == 307) ? 504 :
  ((code >= 301) && (code <= 308)) ? 400 :
  (code == 399) ? 501 :
  (code == 407) ? 413 :
  ((code >= 401) && (code <= 408)) ? 400 :
  (code == 499) ? 501 :
  ((code == 505) || (code == 508)) ? 409 :
  (code == 507) ? 500 :
  ((code >= 501) && (code <= 506)) ? 400 :
  (code == 599) ? 501 :
  (code == 606) ? 429 :
  (code == 608) ? 409 :
  ((code >= 601) && (code <= 607)) ? 400 :
  (code == 699) ? 501 : 500;

// ---- Domain-code normalization (returns code if valid pair, else 999) ----
fn serr_normalize(domain: int, code: int) -> int =
  (code == 0) ? 0 :
  ((domain >= 1) && (domain <= 6) && (serr_domain(code) == domain)) ? code : 999;

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
fn serr_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (serr_domain(z) == 0 && serr_domain(1) == 1 && serr_domain(101) == 2 && serr_domain(301) == 3 && serr_domain(401) == 4 && serr_domain(501) == 5 && serr_domain(601) == 6 && serr_domain(777) == 99) ? 0 : 1 in
  let e2 = (serr_is_known(0) == 1 && serr_is_known(406) == 1 && serr_is_known(608) == 1 && serr_is_known(999) == 0 && serr_is_known(-1) == 0) ? 0 : 2 in
  let e3 = (serr_retryable(1) == 1 && serr_retryable(3) == 1 && serr_retryable(306) == 1 && serr_retryable(606) == 1 && serr_retryable(406) == 0 && serr_retryable(505) == 0) ? 0 : 4 in
  let e4 = (serr_severity(0) == 0 && serr_severity(306) == 1 && serr_severity(401) == 2 && serr_severity(406) == 3 && serr_severity(505) == 3 && serr_severity(507) == 4 && serr_severity(777) == 4) ? 0 : 8 in
  let e5 = (serr_fail_closed(0) == 0 && serr_fail_closed(307) == 1 && serr_fail_closed(405) == 2 && serr_fail_closed(777) == 2) ? 0 : 16 in
  let e6 = (serr_http_status(0) == 200 && serr_http_status(306) == 429 && serr_http_status(606) == 429 && serr_http_status(407) == 413 && serr_http_status(505) == 409 && serr_http_status(777) == 500) ? 0 : 32 in
  let e7 = (serr_normalize(4, 406) == 406 && serr_normalize(3, 406) == 999 && serr_normalize(5, 0) == 0) ? 0 : 64 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7;

fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  let u = (c | d | e) & 0 in
  (op == 1) ? (serr_domain(a) | u) :
  (op == 2) ? (serr_is_known(a) | u) :
  (op == 3) ? (serr_retryable(a) | u) :
  (op == 4) ? (serr_severity(a) | u) :
  (op == 5) ? (serr_fail_closed(a) | u) :
  (op == 6) ? (serr_http_status(a) | u) :
  (op == 7) ? (serr_normalize(a, b) | u) :
  (op == 8) ? (serr_selftest(a) | u) : 999;
