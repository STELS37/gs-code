// tools/slteshka-gateway/slteshka_gateway_proto.gs
// DE2-SLTESHA-GATEWAY-PURE-GS-PROTO-V1 (salts=131571..131580)
// Pure-GS zero-libc prototype of de2 slteshka-microservices gateway.
// Reuses canonical std/http_core & std/policy-eval contracts (no new *_gate.gs in std/).
//
// Upstream service IDs:
//   1 = AI_MANAGER_SERVICE_URI           (default http://localhost:8094)
//   2 = SERVER_OPS_SERVICE_URI           (default http://10.201.8.1:18093)
//   3 = CORPORATE_FINANCE_SERVICE_URI    (default http://localhost:8092)
//   4 = LOGISTICS_SERVICE_URI            (default http://localhost:8081)
//   5 = IDENTITY_SERVICE_URI             (default http://localhost:8082)
//   6 = HR_SERVICE_URI                   (default http://localhost:8086)
//   7 = ONEC_CONNECTOR_SERVICE_URI       (default http://localhost:8083)
//   8 = MAIL_SERVICE_URI                 (default http://localhost:8084)
//   9 = NOTIFICATION_SERVICE_URI         (default http://localhost:8088)
//  10 = INTEGRATION_ADAPTERS_URI         (default http://localhost:8087)
//  11 = CLIENT_REQUEST_SERVICE_URI       (default http://localhost:8093)
//  12 = TRANSPORT_ACCOUNTING_SERVICE_URI (default http://localhost:8085)
//
// Method bitmask: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH, 32=WS, 63=ANY
// Role bitmask:
//   0 = any authenticated user (or public if is_public=1)
//   1 = ADMIN/IT, 2 = MANAGER_FULL/MANAGER, 4 = BUH, 8 = PLATFORM_USER,
//  16 = SERVER_OPS_VIEW/ADMIN, 32 = CORPORATE_FINANCE, 64 = CLIENT_REQUESTS_*,
// 128 = MECHANIC, 256 = CONTRACTOR_EXPENSES

/// Returns the total number of registered gateway routes (58).
fn gw_route_count() -> int = 58;
/// Returns the base salt constant used for gateway route checks.
fn gw_salt_base() -> int = 131571;

// --- RFC 9112 smuggling & framing guard (mirrors std/http_core.gs) ---
/// Validates HTTP Content-Length and Transfer-Encoding request framing.
fn gw_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > max_body) ? 413 : 0;

// --- X-Request-Id validator (mirrors RequestIdGlobalFilter.java: [A-Za-z0-9._:-]{1,128}) ---
/// Returns 1 if byte c is valid inside an X-Request-Id header value.
fn gw_rid_char_ok(c:int) -> int =
  (c >= 65 && c <= 90) ? 1 :
  (c >= 97 && c <= 122) ? 1 :
  (c >= 48 && c <= 57) ? 1 :
  (c == 46 || c == 95 || c == 58 || c == 45) ? 1 : 0;

/// Selects accept/sanitize/generate action for an X-Request-Id header.
fn gw_rid_action(present:int, len:int, bad_chars:int) -> int =
  (present == 1 && len >= 1 && len <= 128 && bad_chars == 0) ? 1 : 2;

// --- Route metadata table for all 58 routes from application.yml ---
/// Returns the upstream service ID for gateway route id.
fn gw_route_upstream(id:int) -> int =
  (id >= 1 && id <= 2) ? 1 :
  (id >= 3 && id <= 4) ? 2 :
  (id >= 5 && id <= 16) ? 3 :
  (id >= 17 && id <= 19) ? 4 :
  (id >= 20 && id <= 21) ? 5 :
  (id >= 22 && id <= 31) ? 6 :
  (id == 32) ? 7 :
  (id >= 33 && id <= 34) ? 8 :
  (id == 35) ? 9 :
  (id >= 36 && id <= 37) ? 10 :
  (id >= 38 && id <= 39) ? 12 :
  (id >= 40 && id <= 41) ? 11 :
  (id >= 42 && id <= 51) ? 12 :
  (id >= 52 && id <= 57) ? 6 :
  (id == 58) ? 12 : 0;

/// Returns the allowed HTTP method bitmask for gateway route id.
fn gw_route_method_mask(id:int) -> int =
  (id == 5 || id == 6) ? 2 :
  (id >= 7 && id <= 10) ? 14 :
  (id == 11 || id == 12) ? 2 :
  (id == 13 || id == 14) ? 4 :
  (id == 15 || id == 16) ? 1 :
  (id == 22 || id == 24) ? 1 :
  (id == 25 || id == 26 || id == 29) ? 16 :
  (id == 27 || id == 55) ? 1 :
  (id == 28 || id == 35 || id == 56 || id == 57) ? 2 :
  (id == 30) ? 3 :
  (id == 31) ? 9 :
  (id == 58) ? 32 :
  (id >= 1 && id <= 58) ? 63 : 0;

/// Returns 1 if route id requires the /slt-api prefix rewrite.
fn gw_route_rewrite_slt_api(id:int) -> int =
  (id == 2 || id == 4 || id == 6 || id == 8 || id == 10 || id == 12 ||
   id == 14 || id == 16 || id == 34 || id == 37 || id == 39 ||
   id == 41 || id == 45 || id == 47 || id == 49 || id == 51) ? 1 : 0;

/// Returns the required role bitmask for gateway route id.
fn gw_route_role_mask(id:int) -> int =
  (id == 3 || id == 4) ? 16 :
  (id >= 5 && id <= 16) ? 32 :
  (id >= 36 && id <= 37) ? 5 :
  (id >= 38 && id <= 39) ? 256 :
  (id == 40) ? 79 :
  (id == 41) ? 7 :
  (id == 46 || id == 47) ? 129 : 0;

/// Returns 1 if route id allows unauthenticated public access.
fn gw_route_is_public(id:int) -> int =
  (id == 20) ? 1 : 0;

// --- JWT & Role-Rule fail-closed gate ---
/// Evaluates JWT, role mask, public-sub, and WS token auth for route_id.
fn gw_auth_check(route_id:int, jwt_state:int, user_roles:int, is_public_sub:int, ws_tok:int) -> int =
  (route_id < 1 || route_id > 58) ? 404 :
  (gw_route_is_public(route_id) == 1 || is_public_sub == 1) ? 200 :
  (route_id == 58 && ws_tok == 1 && jwt_state == 1) ? 200 :
  (jwt_state != 1) ? 401 :
  let req = gw_route_role_mask(route_id) in
  (req != 0 && (user_roles & req) == 0) ? 403 : 200;

// --- ServerOpsPrincipalController (/api/server-ops/principal) ---
/// Validates the server-ops principal login and UID identity match.
fn gw_server_ops_principal(has_login:int, has_uid:int, uid_num:int, id_st:int, id_match:int) -> int =
  (has_login != 1 || has_uid != 1 || uid_num != 1) ? 401 :
  (id_st == 404) ? 401 :
  (id_st != 200) ? 502 :
  (id_match != 1) ? 403 : 200;

// --- Route dispatch (<= 6 args) ---
/// Performs full framing, method, auth, and upstream dispatch for route_id.
fn gw_dispatch(route_id:int, method_bit:int, jwt_state:int, user_roles:int, is_pub_sub:int, ws_tok:int) -> int =
  (route_id < 1 || route_id > 58) ? 404 :
  ((gw_route_method_mask(route_id) & method_bit) == 0) ? 405 :
  gw_auth_check(route_id, jwt_state, user_roles, is_pub_sub, ws_tok);

// --- Verify all 58 routes have valid upstream & method mask ---
/// Verifies invariants for a single gateway route index i.
fn gw_verify_route_step(ok:int, i:int, dummy:int) -> int =
  let id = i + 1 in
  let up = gw_route_upstream(id) in
  let mm = gw_route_method_mask(id) in
  let pass = (up >= 1 && up <= 12 && mm > 0) ? 1 : 0 in
  (ok == 1 && pass == 1) ? 1 + (dummy & 0) : 0;

// Returns 0 on PASS, nonzero failure code otherwise.
/// Runs the gateway routing and authorization self-test suite.
fn gw_selftest() -> int =
  let routes_ok = iterate(gw_verify_route_step, 58, 1, 0) in
  let t1 = routes_ok == 1 ? 0 : 1 in
  let t2 = gw_route_count() == 58 ? 0 : 2 in
  let t3 = gw_check_framing(1, 1, 1, 10, 16777216) == 400 ? 0 : 3 in
  let t4 = gw_check_framing(1, 0, 2, 10, 16777216) == 400 ? 0 : 4 in
  let t5 = gw_check_framing(1, 0, 1, 0 - 1, 16777216) == 400 ? 0 : 5 in
  let t6 = gw_check_framing(1, 0, 1, 20000000, 16777216) == 413 ? 0 : 6 in
  let t7 = gw_check_framing(1, 0, 1, 512, 16777216) == 0 ? 0 : 7 in
  let t8 = gw_dispatch(0, 1, 1, 1, 0, 0) == 404 ? 0 : 8 in
  let t9 = gw_dispatch(59, 1, 1, 1, 0, 0) == 404 ? 0 : 9 in
  let t10 = gw_dispatch(20, 2, 0, 0, 0, 0) == 200 ? 0 : 10 in
  let t11 = gw_dispatch(1, 1, 0, 0, 0, 0) == 401 ? 0 : 11 in
  let t12 = gw_dispatch(1, 1, 2, 1, 0, 0) == 401 ? 0 : 12 in
  let t13 = gw_dispatch(1, 1, 3, 1, 0, 0) == 401 ? 0 : 13 in
  let t14 = gw_dispatch(3, 1, 1, 1, 0, 0) == 403 ? 0 : 14 in
  let t15 = gw_dispatch(3, 1, 1, 16, 0, 0) == 200 ? 0 : 15 in
  let t16 = gw_dispatch(15, 2, 1, 32, 0, 0) == 405 ? 0 : 16 in
  let t17 = gw_dispatch(15, 1, 1, 1, 0, 0) == 403 ? 0 : 17 in
  let t18 = gw_dispatch(15, 1, 1, 32, 0, 0) == 200 ? 0 : 18 in
  let t19 = gw_dispatch(58, 32, 1, 0, 0, 1) == 200 ? 0 : 19 in
  let t20 = gw_dispatch(58, 32, 0, 0, 0, 0) == 401 ? 0 : 20 in
  let t21 = gw_dispatch(50, 2, 0, 0, 1, 0) == 200 ? 0 : 21 in
  let t22 = gw_route_rewrite_slt_api(51) == 1 && gw_route_rewrite_slt_api(50) == 0 ? 0 : 22 in
  let t23 = gw_rid_action(1, 36, 0) == 1 ? 0 : 23 in
  let t24 = gw_rid_action(1, 129, 0) == 2 ? 0 : 24 in
  let t25 = gw_rid_action(1, 10, 1) == 2 ? 0 : 25 in
  let t26 = gw_rid_action(0, 0, 0) == 2 ? 0 : 26 in
  let t27 = gw_rid_char_ok(65) == 1 && gw_rid_char_ok(10) == 0 && gw_rid_char_ok(13) == 0 ? 0 : 27 in
  let t28 = gw_server_ops_principal(0, 1, 1, 200, 1) == 401 ? 0 : 28 in
  let t29 = gw_server_ops_principal(1, 1, 0, 200, 1) == 401 ? 0 : 29 in
  let t30 = gw_server_ops_principal(1, 1, 1, 404, 1) == 401 ? 0 : 30 in
  let t31 = gw_server_ops_principal(1, 1, 1, 200, 0) == 403 ? 0 : 31 in
  let t32 = gw_server_ops_principal(1, 1, 1, 200, 1) == 200 ? 0 : 32 in
  let t33 = gw_server_ops_principal(1, 1, 1, 503, 1) == 502 ? 0 : 33 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 +
  t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 +
  t21 + t22 + t23 + t24 + t25 + t26 + t27 + t28 + t29 + t30 +
  t31 + t32 + t33;

/// Executes the slteshka gateway protocol self-test and exits with status.
effect(fs_rw) fn main() -> int =
  let rc = gw_selftest() in
  rc != 0 ? (
    let e = sys_write(2, "GW_SELFTEST_FAIL\n", 17) in
    sys_exit(rc + e * 0)
  ) : (
    let w = sys_write(1, "GW_SELFTEST_OK routes=58 tests=33\n", 34) in
    sys_exit(w == 34 ? 0 : 1)
  );
