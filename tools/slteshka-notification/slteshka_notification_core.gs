// tools/slteshka-notification/slteshka_notification_core.gs
// DE2-SLTESHA-NOTIFICATION-PURE-GS-CORE-V1 (salts=132861..132880)
// Pure-GS zero-libc core of de2 slteshka-ms-notification-service-1 (367.6MiB / 1.5GiB RAM).
// Mirrors real Spring Boot contracts from /srv/projects/slteshka-microservices/microservices/notification-service:
//   1 = GET  /api/notification/status            (NotificationStatusController)
//   2 = GET  /api/v1/notification/status         (NotificationStatusController alias)
//   3 = POST /api/main/sendNotification          (StaffNotificationController + StaffNotificationService)
//   4 = POST /internal/notifications/messages    (OutboundMessageController + SendMessageRequest)
//
// Method bitmask: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH

/// Returns the total number of notification API routes.
fn notif_route_count() -> int = 4;
/// Returns the base salt constant used for notification hashing.
fn notif_salt_base() -> int = 132861;

// Exact validation limits from StaffNotificationService.java
/// Returns the maximum permitted notification message length.
fn notif_max_message_len() -> int = 4000;
/// Returns the maximum allowed client name length.
fn notif_max_client_name() -> int = 160;
/// Returns the maximum allowed phone number string length.
fn notif_max_phone() -> int = 64;
/// Returns the maximum allowed email address string length.
fn notif_max_email() -> int = 320;
/// Returns the maximum allowed comment field length.
fn notif_max_comment() -> int = 1000;
/// Returns the maximum allowed scalar field length.
fn notif_max_scalar() -> int = 160;
/// Returns the maximum length of a primary waypoint field.
fn notif_max_waypoint() -> int = 512;
/// Returns the maximum count of additional waypoints allowed.
fn notif_max_extra_waypoints() -> int = 20;

// --- Route method bitmask ---
/// Returns the allowed HTTP method bitmask for a route ID.
fn notif_route_methods(route_id:int) -> int =
  (route_id == 1 || route_id == 2) ? 1 :
  (route_id == 3 || route_id == 4) ? 2 : 0;

// --- Route visibility: 1=public gateway-routed, 0=internal/not-routed ---
/// Reports whether a notification route accepts public access.
fn notif_route_is_public(route_id:int) -> int =
  (route_id == 3) ? 1 : 0;

// --- RFC 9112 framing check ---
/// Validates HTTP request framing constraints for notifications.
fn notif_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > max_body) ? 413 : 0;

// --- Dispatch route ID + method -> HTTP status (0=unknown 404, wrong method 405, ok 200) ---
/// Maps a route ID and HTTP method to a dispatch action code.
fn notif_route_dispatch(route_id:int, method_bit:int) -> int =
  let allowed = notif_route_methods(route_id) in
  allowed == 0 ? 404 :
  ((allowed & method_bit) == 0 ? 405 : 200);

// --- NotificationStatusResponse contract ---
/// Translates an internal notification status code to HTTP status.
fn notif_status_http(polling_enabled:int) -> int =
  (polling_enabled == 0 || polling_enabled == 1) ? 200 : 400;

// --- Public staff notification markdown security invariant ---
// StaffNotificationService.java: public lead-form input MUST never enable Telegram Markdown.
/// Selects effective markdown formatting for staff alerts.
fn notif_staff_effective_markdown(requested_markdown:int) -> int =
  requested_markdown * 0;

// --- StaffNotificationRequest validation (exact mirror of StaffNotificationService.validate) ---
/// Validates fields of an incoming callback notification payload.
fn notif_validate_callback(
  client_name_len:int, client_name_has_text:int,
  phone_len:int, phone_has_text:int,
  comment_len:int,
  rendered_len:int
) -> int =
  (client_name_has_text == 0 || phone_has_text == 0) ? 400 :
  (client_name_len < 1 || client_name_len > notif_max_client_name()) ? 400 :
  (phone_len < 1 || phone_len > notif_max_phone()) ? 400 :
  (comment_len < 0 || comment_len > notif_max_comment()) ? 400 :
  (rendered_len < 0 || rendered_len > notif_max_message_len()) ? 400 : 200;

/// Validates fields of an incoming bid notification payload.
fn notif_validate_bid(
  has_calc:int,
  transport_len:int, transport_has_text:int,
  has_empty_flag:int,
  has_waypoints:int, extra_waypoints:int,
  client_name_len:int, phone_len:int, email_len:int,
  comment_len:int, waypoint_max_len:int,
  rendered_len:int
) -> int =
  (has_calc != 1) ? 400 :
  (transport_has_text == 0 || transport_len < 1 || transport_len > notif_max_scalar()) ? 400 :
  (has_empty_flag != 1) ? 400 :
  (has_waypoints != 1) ? 400 :
  (extra_waypoints < 0 || extra_waypoints > notif_max_extra_waypoints()) ? 400 :
  (client_name_len < 0 || client_name_len > notif_max_client_name()) ? 400 :
  (phone_len < 0 || phone_len > notif_max_phone()) ? 400 :
  (email_len < 0 || email_len > notif_max_email()) ? 400 :
  (comment_len < 0 || comment_len > notif_max_comment()) ? 400 :
  (waypoint_max_len < 0 || waypoint_max_len > notif_max_waypoint()) ? 400 :
  (rendered_len < 0 || rendered_len > notif_max_message_len()) ? 400 : 200;

// --- OutboundMessageController / SendMessageRequest validation ---
// Returns: 200=OK, 4001=blank chatId, 4002=blank text, 4003=text too long, 4004=bad markdown flag.
/// Validates fields of an outbound notification request.
fn notif_validate_outbound(
  chat_id_nonblank:int, chat_id_len:int,
  text_nonblank:int, text_len:int,
  markdown_flag:int
) -> int =
  (chat_id_nonblank != 1 || chat_id_len < 1 || chat_id_len > 64) ? 4001 :
  (text_nonblank != 1 || text_len < 1) ? 4002 :
  (text_len > notif_max_message_len()) ? 4003 :
  (markdown_flag != 0 && markdown_flag != 1) ? 4004 : 200;

// --- Exception -> HTTP status mapping (NotificationExceptionHandler + StaffNotificationController) ---
/// Maps a downstream dispatch error code to a policy status.
fn notif_map_dispatch_error(err_kind:int) -> int =
  (err_kind == 0) ? 200 :
  (err_kind == 1) ? 400 :
  (err_kind == 2) ? 502 :
  (err_kind == 3) ? 500 : 500;

// --- MessageDispatchResult never echoes text (privacy invariant for login codes) ---
/// Checks whether a dispatch result echoes the expected text.
fn notif_result_echoes_text(delivered:int) -> int =
  delivered * 0;

// --- Comprehensive positive & negative self-test matrix (30 checks) ---
/// Runs built-in validation, framing, and routing self-tests.
fn notif_selftest() -> int =
  let t1 = notif_route_dispatch(1, 1) == 200 ? 0 : 1 in
  let t2 = notif_route_dispatch(2, 1) == 200 ? 0 : 2 in
  let t3 = notif_route_dispatch(3, 2) == 200 ? 0 : 3 in
  let t4 = notif_route_dispatch(4, 2) == 200 ? 0 : 4 in
  let t5 = notif_route_dispatch(1, 2) == 405 ? 0 : 5 in
  let t6 = notif_route_dispatch(3, 1) == 405 ? 0 : 6 in
  let t7 = notif_route_dispatch(4, 1) == 405 ? 0 : 7 in
  let t8 = notif_route_dispatch(99, 1) == 404 ? 0 : 8 in
  let t9 = notif_route_is_public(3) == 1 && notif_route_is_public(4) == 0 ? 0 : 9 in
  let t10 = notif_status_http(0) == 200 && notif_status_http(1) == 200 && notif_status_http(2) == 400 ? 0 : 10 in
  let t11 = notif_check_framing(1, 1, 1, 10, 65536) == 400 ? 0 : 11 in
  let t12 = notif_check_framing(1, 0, 2, 10, 65536) == 400 ? 0 : 12 in
  let t13 = notif_check_framing(1, 0, 1, 70000, 65536) == 413 ? 0 : 13 in
  let t14 = notif_validate_callback(10, 1, 12, 1, 50, 200) == 200 ? 0 : 14 in
  let t15 = notif_validate_callback(0, 0, 12, 1, 0, 100) == 400 ? 0 : 15 in
  let t16 = notif_validate_callback(161, 1, 12, 1, 0, 200) == 400 ? 0 : 16 in
  let t17 = notif_validate_callback(10, 1, 12, 1, 1001, 1100) == 400 ? 0 : 17 in
  let t18 = notif_validate_bid(1, 12, 1, 1, 1, 2, 10, 12, 20, 40, 120, 450) == 200 ? 0 : 18 in
  let t19 = notif_validate_bid(0, 12, 1, 1, 1, 0, 10, 12, 20, 0, 100, 300) == 400 ? 0 : 19 in
  let t20 = notif_validate_bid(1, 12, 1, 1, 1, 21, 10, 12, 20, 0, 100, 300) == 400 ? 0 : 20 in
  let t21 = notif_validate_bid(1, 12, 1, 0, 1, 0, 10, 12, 20, 0, 100, 300) == 400 ? 0 : 21 in
  let t22 = notif_validate_bid(1, 12, 1, 1, 1, 0, 10, 12, 321, 0, 100, 300) == 400 ? 0 : 22 in
  let t23 = notif_validate_bid(1, 12, 1, 1, 1, 0, 10, 12, 20, 0, 513, 300) == 400 ? 0 : 23 in
  let t24 = notif_validate_bid(1, 12, 1, 1, 1, 0, 10, 12, 20, 0, 100, 4001) == 400 ? 0 : 24 in
  let t25 = notif_validate_outbound(1, 10, 1, 24, 0) == 200 ? 0 : 25 in
  let t26 = notif_validate_outbound(0, 0, 1, 24, 0) == 4001 ? 0 : 26 in
  let t27 = notif_validate_outbound(1, 10, 0, 0, 0) == 4002 ? 0 : 27 in
  let t28 = notif_validate_outbound(1, 10, 1, 4001, 1) == 4003 ? 0 : 28 in
  let t29 = notif_validate_outbound(1, 10, 1, 24, 2) == 4004 ? 0 : 29 in
  let t30 = (notif_staff_effective_markdown(1) == 0 && notif_result_echoes_text(1) == 0 &&
             notif_map_dispatch_error(0) == 200 && notif_map_dispatch_error(1) == 400 &&
             notif_map_dispatch_error(2) == 502 && notif_map_dispatch_error(3) == 500) ? 0 : 30 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 +
  t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 +
  t21 + t22 + t23 + t24 + t25 + t26 + t27 + t28 + t29 + t30;

/// Entry point for the slteshka notification core policy module.
effect(fs_rw) fn main() -> int =
  let rc = notif_selftest() in
  rc != 0 ? (
    let e = sys_write(2, "NOTIF_SELFTEST_FAIL\n", 20) in
    sys_exit(rc + e * 0)
  ) : (
    let w = sys_write(1, "NOTIF_SELFTEST_OK routes=4 tests=30\n", 36) in
    sys_exit(w == 36 ? 0 : 1)
  );
