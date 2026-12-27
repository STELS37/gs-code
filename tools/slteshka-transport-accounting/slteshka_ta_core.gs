// tools/slteshka-transport-accounting/slteshka_ta_core.gs
// DE2-SLTESHA-TOP4-RAM-SERVICE-AND-FOREIGN-BATCH-PURE-GS-V1 (salts=133721..133740)
// Pure-GS zero-libc core of de2 slteshka-ms-transport-accounting-service-1 (1.27GiB / 4.5GiB RAM).
// Mirrors real Spring Boot contracts from /srv/projects/slteshka-microservices/microservices/transport-accounting-service:
//   1  = GET    /api/workTable/transportAccounting/listMonths           (WorkTableController)
//   2  = GET    /api/workTable/transportAccounting/page                 (WorkTableController, default page=0, size=50)
//   3  = GET    /api/workTable/transportAccounting/{id}/{cell}          (WorkTableController)
//   4  = POST   /api/workTable/transportAccounting/{id}/{cell}          (WorkTableController, 401 missing userId, 404 missing row)
//   5  = POST   /api/workTable/transportAccounting                      (WorkTableController)
//   6  = PATCH  /api/workTable/transportAccounting                      (WorkTableController, 401 missing userId, 409 protected)
//   7  = DELETE /api/workTable/transportAccounting                      (WorkTableController)
//   8  = POST   /api/workTable/transportAccounting/withoutOldTuSync     (WorkTableController, internal import only -> 403)
//   9  = GET    /api/transport-edm/trips/{id}/status                    (TripStatusController)
//   10 = POST   /api/transport-edm/trips/{id}/status                    (TripStatusController)
//   11 = GET    /api/workTable/transportAccounting/google-sync/summary  (GoogleSheetSyncAdminController, admin only -> 403)
//   12 = GET    /internal/transport-accounting/payroll/users/{id}/rows  (InternalTransportAccountingPayrollController, internal only)
//
// Method bitmask: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH

/// Returns the total number of transport accounting API routes (12).
fn ta_route_count() -> int = 12;
/// Returns the domain salt base constant for transport accounting hashes.
fn ta_salt_base() -> int = 133721;

/// Returns the default pagination page size (50).
fn ta_default_page_size() -> int = 50;
/// Returns the maximum allowed pagination page size (500).
fn ta_max_page_size() -> int = 500;
/// Returns the maximum allowed HTTP request body size (1 MiB).
fn ta_max_body_bytes() -> int = 1048576;

// --- Route method bitmask ---
/// Returns the allowed HTTP method bitmask for route_id.
fn ta_route_methods(route_id:int) -> int =
  (route_id == 1 || route_id == 2 || route_id == 3 || route_id == 9 || route_id == 11 || route_id == 12) ? 1 :
  (route_id == 4 || route_id == 5 || route_id == 8 || route_id == 10) ? 2 :
  (route_id == 6) ? 16 :
  (route_id == 7) ? 8 : 0;

// --- Route visibility: 1=public gateway-routed, 2=admin-only, 0=internal-only ---
/// Returns visibility level (0 internal, non-zero public/user) for route_id.
fn ta_route_visibility(route_id:int) -> int =
  (route_id == 8 || route_id == 12) ? 0 :
  (route_id == 11) ? 2 :
  (route_id >= 1 && route_id <= 10) ? 1 : 0;

// --- RFC 9112 framing check ---
/// Validates HTTP Content-Length vs Transfer-Encoding framing invariants.
fn ta_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > max_body) ? 413 : 0;

// --- Dispatch route ID + method -> HTTP status (404 unknown, 405 wrong method, 200 ok) ---
/// Checks whether method_bit is allowed on route_id and returns HTTP status.
fn ta_route_dispatch(route_id:int, method_bit:int) -> int =
  let allowed = ta_route_methods(route_id) in
  allowed == 0 ? 404 :
  ((allowed & method_bit) == 0 ? 405 : 200);

// --- Access guard (missing userId -> 401; internal route called externally -> 403; admin required -> 403) ---
/// Enforces route access control from user, internal, and admin flags.
fn ta_check_access(route_id:int, has_user_id:int, is_internal:int, is_admin:int) -> int =
  let vis = ta_route_visibility(route_id) in
  (vis == 0 && is_internal == 0) ? 403 :
  (vis == 2 && is_admin == 0) ? 403 :
  (is_internal == 0 && has_user_id == 0) ? 401 : 200;

// --- Bounded pagination validation (WorkTableController /transportAccounting/page) ---
/// Validates pagination page index and size bounds, returning HTTP status.
fn ta_validate_page(page:int, size:int) -> int =
  (page < 0) ? 400 :
  (size < 1 || size > ta_max_page_size()) ? 400 : 200;

// --- Row write / OCC guard (TransportAccountingWriteService) ---
// Error codes: 200=OK, 4001=ROW_ID_REQUIRED, 4002=DUPLICATE_ROW_ID, 404=missing, 4003=ROW_VERSION_REQUIRED, 4091=ROW_LOCKED, 4092=STALE_ROW_VERSION
/// Validates preconditions for writing a transport accounting row.
fn ta_check_row_write(
  has_row_id:int,
  is_dup_row_id:int,
  row_exists:int,
  row_locked:int,
  has_row_version:int,
  client_version:int,
  server_version:int
) -> int =
  (has_row_id == 0) ? 4001 :
  (is_dup_row_id != 0) ? 4002 :
  (row_exists == 0) ? 404 :
  (row_locked != 0) ? 4091 :
  (has_row_version == 0) ? 4003 :
  (client_version != server_version) ? 4092 : 200;

// --- Protected field mutation invariants (TransportAccountingWriteService lines 866..873) ---
// field_kind: 1=amount, 2=rate, 3=doc_delivery_date, 4=other
/// Validates whether mutation of field_kind is permitted.
fn ta_check_field_mutation(
  field_kind:int,
  invoice_issued:int,
  is_paid:int,
  docs_locked:int,
  protected_range:int
) -> int =
  (protected_range != 0) ? 409 :
  (field_kind == 1 && invoice_issued != 0) ? 409 :
  (field_kind == 2 && is_paid != 0) ? 409 :
  (field_kind == 3 && docs_locked != 0) ? 409 : 200;

// --- Exception -> HTTP status mapping (TransportAccountingWriteService) ---
/// Maps internal write error codes to HTTP status codes.
fn ta_map_write_error(err_kind:int) -> int =
  (err_kind == 0) ? 200 :
  (err_kind == 1) ? 400 :
  (err_kind == 2) ? 401 :
  (err_kind == 3) ? 403 :
  (err_kind == 4) ? 404 :
  (err_kind == 5) ? 409 :
  (err_kind == 6) ? 413 :
  (err_kind == 7) ? 429 :
  (err_kind == 8) ? 502 : 500;

// --- Positive & negative self-test matrix (32 checks) ---
/// Runs built-in transport accounting policy checks and returns failure count.
fn ta_selftest() -> int =
  let t1  = ta_route_dispatch(1, 1) == 200 ? 0 : 1 in
  let t2  = ta_route_dispatch(2, 1) == 200 ? 0 : 2 in
  let t3  = ta_route_dispatch(3, 1) == 200 ? 0 : 3 in
  let t4  = ta_route_dispatch(4, 2) == 200 ? 0 : 4 in
  let t5  = ta_route_dispatch(5, 2) == 200 ? 0 : 5 in
  let t6  = ta_route_dispatch(6, 16) == 200 ? 0 : 6 in
  let t7  = ta_route_dispatch(7, 8) == 200 ? 0 : 7 in
  let t8  = ta_route_dispatch(8, 2) == 200 ? 0 : 8 in
  let t9  = ta_route_dispatch(9, 1) == 200 ? 0 : 9 in
  let t10 = ta_route_dispatch(10, 2) == 200 ? 0 : 10 in
  let t11 = ta_route_dispatch(11, 1) == 200 ? 0 : 11 in
  let t12 = ta_route_dispatch(12, 1) == 200 ? 0 : 12 in
  let t13 = ta_route_dispatch(1, 2) == 405 ? 0 : 13 in
  let t14 = ta_route_dispatch(6, 1) == 405 ? 0 : 14 in
  let t15 = ta_route_dispatch(99, 1) == 404 ? 0 : 15 in
  let t16 = ta_check_access(1, 0, 0, 0) == 401 ? 0 : 16 in
  let t17 = ta_check_access(8, 1, 0, 1) == 403 ? 0 : 17 in
  let t18 = ta_check_access(8, 0, 1, 0) == 200 ? 0 : 18 in
  let t19 = ta_check_access(11, 1, 0, 0) == 403 ? 0 : 19 in
  let t20 = ta_check_access(11, 1, 0, 1) == 200 ? 0 : 20 in
  let t21 = ta_check_access(12, 1, 0, 1) == 403 ? 0 : 21 in
  let t22 = ta_check_framing(1, 1, 1, 10, ta_max_body_bytes()) == 400 ? 0 : 22 in
  let t23 = ta_check_framing(1, 0, 2, 10, ta_max_body_bytes()) == 400 ? 0 : 23 in
  let t24 = ta_check_framing(1, 0, 1, ta_max_body_bytes() + 1, ta_max_body_bytes()) == 413 ? 0 : 24 in
  let t25 = (ta_validate_page(0, 50) == 200 && ta_validate_page(-1, 50) == 400 && ta_validate_page(0, 0) == 400 && ta_validate_page(0, 501) == 400) ? 0 : 25 in
  let t26 = ta_check_row_write(1, 0, 1, 0, 1, 7, 7) == 200 ? 0 : 26 in
  let t27 = ta_check_row_write(0, 0, 1, 0, 1, 7, 7) == 4001 ? 0 : 27 in
  let t28 = ta_check_row_write(1, 1, 1, 0, 1, 7, 7) == 4002 ? 0 : 28 in
  let t29 = (ta_check_row_write(1, 0, 0, 0, 1, 7, 7) == 404 && ta_check_row_write(1, 0, 1, 1, 1, 7, 7) == 4091) ? 0 : 29 in
  let t30 = (ta_check_row_write(1, 0, 1, 0, 0, 7, 7) == 4003 && ta_check_row_write(1, 0, 1, 0, 1, 6, 7) == 4092) ? 0 : 30 in
  let t31 = (ta_check_field_mutation(1, 1, 0, 0, 0) == 409 && ta_check_field_mutation(2, 0, 1, 0, 0) == 409 && ta_check_field_mutation(3, 0, 0, 1, 0) == 409 && ta_check_field_mutation(4, 0, 0, 0, 1) == 409 && ta_check_field_mutation(4, 0, 0, 0, 0) == 200) ? 0 : 31 in
  let t32 = (ta_map_write_error(0) == 200 && ta_map_write_error(5) == 409 && ta_map_write_error(6) == 413 && ta_map_write_error(7) == 429 && ta_map_write_error(8) == 502 && ta_map_write_error(99) == 500) ? 0 : 32 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 +
  t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 +
  t21 + t22 + t23 + t24 + t25 + t26 + t27 + t28 + t29 + t30 +
  t31 + t32;

effect(fs_rw) fn main() -> int =
  let rc = ta_selftest() in
  rc != 0 ? (
    let e = sys_write(2, "TA_SELFTEST_FAIL\n", 17) in
    sys_exit(rc + e * 0)
  ) : (
    let w = sys_write(1, "TA_SELFTEST_OK routes=12 tests=32\n", 34) in
    sys_exit(w == 34 ? 0 : 1)
  );
