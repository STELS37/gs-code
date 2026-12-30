// tools/slteshka-mail/slteshka_mail_core.gs
// DE2-SLTESHA-MAIL-PURE-GS-CORE-V1 (salts=133881..133900)
// Pure-GS zero-libc core of de2 slteshka-ms-mail-service-1 (1.473GiB / 2.5GiB RAM).
// Mirrors real Spring Boot contracts from /srv/projects/slteshka-microservices/microservices/mail-service:
//
// MailStatusController (/api/mail, /api/v1/mail):
//   1  = GET    /status                                                  (public)
//
// MailboxController (/api/mail, /api/v1/mail):
//   2  = GET    /mailboxes                                               (public)
//   3  = GET    /my-mailboxes | /me/mailboxes                            (public)
//   4  = GET    /me/mailbox-creation-policy                              (public)
//   5  = POST   /mailboxes                                               (public)
//   6  = POST   /me/corporate-mailboxes                                  (public)
//   7  = POST   /internal/manager-onboarding/corporate-mailboxes         (internal)
//   8  = POST   /internal/manager-onboarding/static-role-mailboxes       (internal)
//   9  = GET    /internal/manager-onboarding/external-mailboxes          (internal)
//   10 = POST   /internal/manager-onboarding/external-mailboxes          (internal)
//   11 = GET    /admin/staff | /admin/managers                           (admin)
//   12 = GET    /admin/mailbox-access-requests                           (admin)
//   13 = POST   /admin/mailbox-access-requests/{id}/approve              (admin)
//   14 = POST   /admin/mailbox-access-requests/{id}/reject               (admin)
//   15 = POST   /admin/mailboxes                                         (admin)
//   16 = PUT    /admin/mailboxes/{id}/outbound-purpose                   (admin)
//   17 = POST   /admin/mailboxes/credential-encryption/rekey             (admin)
//   18 = GET    /admin/storage                                           (admin)
//   19 = POST   /admin/mailboxes/{id}/storage-cleanup/run                (admin)
//   20 = POST   /admin/mailboxes/{id}/local-data/purge                   (admin)
//   21 = GET    /messages/page                                           (public, default size=25, max=100)
//   22 = GET    /mailboxes/{id}/messages/page                            (public, default size=25, max=100)
//   23 = GET    /mailboxes/{id}/messages/cursor                          (public, default limit=25, max=100)
//   24 = POST   /mailboxes/{id}/messages/send                            (public, max 20 att, 15MiB/file, 50MiB req)
//   25 = POST   /mailboxes/{id}/messages/{mid}/reply                     (public)
//   26 = PATCH  /mailboxes/{id}/messages/{mid}/read                      (public)
//   27 = DELETE /mailboxes/{id}/messages/{mid}                           (public)
//   28 = GET    /mailboxes/{id}/messages/{mid}/attachments/{aid}         (public)
//   29 = GET    /mailboxes/{id}/outbound                                 (public)
//   30 = POST   /mailboxes/{id}/outbound                                 (public)
//   31 = GET    /events                                                  (public SSE)
//
// MailboxCredentialAuthorityController (/api/mail/admin/credential-authority):
//   32 = POST   /mailboxes/{id}/adopt                                    (admin)
//
// MailContextController (/api/mail/context):
//   33 = GET    /dashboard | /inbox                                      (public)
//   34 = POST   /admin/reconcile                                         (admin)
//
// MailDeliverabilityController (/api/mail/deliverability):
//   35 = POST   /feedback | /provider-snapshots                          (internal/webhook)
//
// MailProvisioningController (/api/mail/admin/provisioning):
//   36 = POST   /personal | /shared | /mailboxes/{id}/lifecycle          (admin)
//
// Method bitmask: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH
// Visibility:     1=public, 2=admin-only, 0=internal-only

/// Returns the total number of registered mail API routes.
fn mail_route_count() -> int = 36;
/// Returns the base salt constant used for mail hashing.
fn mail_salt_base() -> int = 133881;

// Real limits from MailMessageService.java, MailSendService.java, application.yml
/// Returns the default pagination size for mail listings.
fn mail_default_page_size() -> int = 25;
/// Returns the maximum allowed pagination size for mail listings.
fn mail_max_page_size() -> int = 100;
/// Returns the upper limit on message IDs per thread request.
fn mail_max_thread_message_ids() -> int = 100;

/// Returns the maximum permitted character count for a mail body.
fn mail_max_body_chars() -> int = 200000;
/// Returns the maximum number of attachments allowed per message.
fn mail_max_attachments() -> int = 20;
/// Returns the maximum byte size of a single attachment.
fn mail_max_attachment_bytes() -> int = 15728640;     // 15 MiB
/// Returns the maximum byte size of an incoming mail API request.
fn mail_max_request_bytes() -> int = 52428800;        // 50 MiB

/// Returns the batch size for outbound mail dispatch.
fn mail_outbound_batch_size() -> int = 20;
/// Returns the maximum delivery retry attempts for outbound mail.
fn mail_outbound_max_attempts() -> int = 6;
/// Returns the worker lease duration in milliseconds for outbound mail.
fn mail_outbound_lease_ms() -> int = 120000;
/// Returns the initial retry backoff delay in milliseconds.
fn mail_outbound_retry_base_ms() -> int = 5000;
/// Returns the maximum retry backoff delay in milliseconds.
fn mail_outbound_retry_max_ms() -> int = 900000;
/// Returns the maximum queued message capacity for outbound mail.
fn mail_outbound_queue_capacity() -> int = 200;

/// Returns the consecutive failure count that trips the circuit breaker.
fn mail_circuit_failure_threshold() -> int = 3;
/// Returns how long the mail circuit breaker stays open in milliseconds.
fn mail_circuit_open_ms() -> int = 60000;

/// Returns the cap on messages synced per folder in one run.
fn mail_sync_max_messages_per_folder() -> int = 50;
/// Returns the batch size for folder synchronization.
fn mail_sync_batch_size() -> int = 25;
/// Returns the maximum batch size for Gmail sync calls.
fn mail_gmail_max_batch() -> int = 1000;
/// Returns the maximum batch size for bank credit mail processing.
fn mail_bank_credit_max_batch() -> int = 500;

// --- Route method bitmask ---
/// Returns the allowed HTTP method bitmask for a route ID.
fn mail_route_methods(route_id:int) -> int =
  (route_id == 1 || route_id == 2 || route_id == 3 || route_id == 4 ||
   route_id == 9 || route_id == 11 || route_id == 12 || route_id == 18 ||
   route_id == 21 || route_id == 22 || route_id == 23 || route_id == 28 ||
   route_id == 29 || route_id == 31 || route_id == 33) ? 1 :
  (route_id == 5 || route_id == 6 || route_id == 7 || route_id == 8 ||
   route_id == 10 || route_id == 13 || route_id == 14 || route_id == 15 ||
   route_id == 17 || route_id == 19 || route_id == 20 || route_id == 24 ||
   route_id == 25 || route_id == 30 || route_id == 32 || route_id == 34 ||
   route_id == 35 || route_id == 36) ? 2 :
  (route_id == 16) ? 4 :
  (route_id == 27) ? 8 :
  (route_id == 26) ? 16 : 0;

// --- Route visibility: 1=public, 2=admin-only, 0=internal-only ---
/// Returns the access visibility level for a given route ID.
fn mail_route_visibility(route_id:int) -> int =
  (route_id >= 7 && route_id <= 10) || route_id == 35 ? 0 :
  ((route_id >= 11 && route_id <= 20) || route_id == 32 || route_id == 34 || route_id == 36) ? 2 :
  (route_id >= 1 && route_id <= 36) ? 1 : 0;

// --- Route dispatch (404 / 405 / 200) ---
/// Maps a route ID and HTTP method to a dispatch action code.
fn mail_route_dispatch(route_id:int, method_bit:int) -> int =
  let mask = mail_route_methods(route_id) in
  mask == 0 ? 404 :
  (mask & method_bit) == 0 ? 405 : 200;

// --- Access enforcement (200 / 401 / 403 / 404) ---
/// Checks whether a caller role may access a given route visibility.
fn mail_check_access(route_id:int, is_auth:int, is_admin:int, is_internal:int) -> int =
  (route_id < 1 || route_id > 36) ? 404 :
  let vis = mail_route_visibility(route_id) in
  vis == 0 ? (is_internal == 1 ? 200 : 403) :
  route_id == 1 ? 200 :
  is_auth == 0 ? 401 :
  vis == 2 ? (is_admin == 1 ? 200 : 403) : 200;

// --- RFC 9112 framing check (0=ok, 400=bad request, 413=payload too large) ---
/// Validates HTTP request framing constraints for the mail API.
fn mail_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl == 1 && has_te == 1) ? 400 :
  cl_count > 1 ? 400 :
  cl_val < 0 ? 400 :
  (has_cl == 1 && cl_val > max_body) ? 413 : 0;

// --- Pagination & cursor normalization (MailMessageService.java:47-50,162,610) ---
/// Clamps a requested page size into the valid mail API range.
fn mail_normalize_page_size(requested:int, is_present:int) -> int =
  is_present == 0 ? mail_default_page_size() :
  requested < 1 ? 1 :
  requested > mail_max_page_size() ? mail_max_page_size() : requested;

/// Validates the requested count of thread message identifiers.
fn mail_validate_thread_ids(count:int) -> int =
  (count < 0 || count > mail_max_thread_message_ids()) ? 400 : 200;

// --- Attachment & body validation (MailSendService.java:54-56 + application.yml) ---
/// Validates attachment count and total size limits for a message.
fn mail_validate_attachment_batch(att_count:int, max_single_bytes:int, total_req_bytes:int, body_chars:int) -> int =
  att_count < 0 ? 400 :
  att_count > mail_max_attachments() ? 400 :
  max_single_bytes < 0 ? 400 :
  max_single_bytes > mail_max_attachment_bytes() ? 413 :
  total_req_bytes < 0 ? 400 :
  total_req_bytes > mail_max_request_bytes() ? 413 :
  body_chars < 0 ? 400 :
  body_chars > mail_max_body_chars() ? 413 : 200;

// --- Outbound queue admission & exponential retry backoff ---
/// Checks whether outbound queue depth stays within capacity.
fn mail_validate_outbound_queue(pending_count:int, attempts:int, batch_req:int) -> int =
  attempts < 0 ? 400 :
  attempts >= mail_outbound_max_attempts() ? 409 :
  pending_count >= mail_outbound_queue_capacity() ? 429 :
  (batch_req < 1 || batch_req > mail_outbound_batch_size()) ? 400 : 200;

/// Returns a bounded power-of-two multiplier for exponential backoff.
fn mail_pow2_cap(n:int) -> int =
  n <= 0 ? 1 :
  n == 1 ? 2 :
  n == 2 ? 4 :
  n == 3 ? 8 :
  n == 4 ? 16 :
  n == 5 ? 32 :
  n == 6 ? 64 :
  n == 7 ? 128 : 256;

/// Computes the bounded exponential retry backoff delay in milliseconds.
fn mail_retry_backoff_ms(attempt:int) -> int =
  let a = attempt < 1 ? 1 : attempt in
  let raw = mail_outbound_retry_base_ms() * mail_pow2_cap(a - 1) in
  raw > mail_outbound_retry_max_ms() ? mail_outbound_retry_max_ms() : raw;

// --- Transport router circuit breaker ---
/// Reports whether the circuit breaker is currently open.
fn mail_circuit_is_open(consecutive_failures:int, elapsed_ms:int) -> int =
  (consecutive_failures >= mail_circuit_failure_threshold() && elapsed_ms < mail_circuit_open_ms()) ? 1 : 0;

// --- Deduplication & suppression (deliverability/reputation/blob GC) ---
// Returns: 0=insert, 1=skip_duplicate, 403=suppressed_recipient
/// Determines whether an incoming message should be processed or skipped as duplicate.
fn mail_dedup_action(has_existing_key:int, is_suppressed:int) -> int =
  is_suppressed == 1 ? 403 :
  has_existing_key == 1 ? 1 : 0;

// Blob payload GC invariant (MailStorageMaintenanceService.java:374):
// delete only when refcount == 0
/// Reports whether a mail blob has zero references and may be deleted.
fn mail_blob_can_delete(ref_count:int) -> int =
  ref_count == 0 ? 1 : 0;

// --- Batch clampers ---
/// Clamps a requested batch count to a safe upper bound.
fn mail_clamp_batch(requested:int, max_batch:int) -> int =
  requested < 1 ? 1 :
  requested > max_batch ? max_batch : requested;

/// Runs built-in policy, validation, and backoff self-tests.
fn mail_selftest() -> int =
  let t1  = mail_route_count() == 36 ? 0 : 1 in
  let t2  = mail_route_dispatch(1, 1) == 200 ? 0 : 2 in
  let t3  = mail_route_dispatch(1, 2) == 405 ? 0 : 3 in
  let t4  = mail_route_dispatch(0, 1) == 404 ? 0 : 4 in
  let t5  = mail_route_dispatch(37, 1) == 404 ? 0 : 5 in
  let t6  = mail_route_dispatch(16, 4) == 200 ? 0 : 6 in
  let t7  = mail_route_dispatch(26, 16) == 200 ? 0 : 7 in
  let t8  = mail_route_dispatch(27, 8) == 200 ? 0 : 8 in
  let t9  = mail_route_dispatch(24, 2) == 200 ? 0 : 9 in
  let t10 = mail_route_dispatch(24, 1) == 405 ? 0 : 10 in
  let t11 = mail_check_access(1, 0, 0, 0) == 200 ? 0 : 11 in
  let t12 = mail_check_access(2, 0, 0, 0) == 401 ? 0 : 12 in
  let t13 = mail_check_access(2, 1, 0, 0) == 200 ? 0 : 13 in
  let t14 = mail_check_access(15, 1, 0, 0) == 403 ? 0 : 14 in
  let t15 = mail_check_access(15, 1, 1, 0) == 200 ? 0 : 15 in
  let t16 = mail_check_access(7, 1, 1, 0) == 403 ? 0 : 16 in
  let t17 = mail_check_access(7, 0, 0, 1) == 200 ? 0 : 17 in
  let t18 = mail_check_access(35, 0, 0, 0) == 403 ? 0 : 18 in
  let t19 = mail_check_access(35, 0, 0, 1) == 200 ? 0 : 19 in
  let t20 = mail_check_access(36, 1, 0, 0) == 403 ? 0 : 20 in
  let t21 = mail_check_framing(1, 1, 1, 10, mail_max_request_bytes()) == 400 ? 0 : 21 in
  let t22 = mail_check_framing(1, 0, 2, 10, mail_max_request_bytes()) == 400 ? 0 : 22 in
  let t23 = mail_check_framing(1, 0, 1, -1, mail_max_request_bytes()) == 400 ? 0 : 23 in
  let t24 = mail_check_framing(1, 0, 1, 52428801, mail_max_request_bytes()) == 413 ? 0 : 24 in
  let t25 = mail_check_framing(1, 0, 1, 1024, mail_max_request_bytes()) == 0 ? 0 : 25 in
  let t26 = (mail_normalize_page_size(0, 0) == 25 && mail_normalize_page_size(0, 1) == 1 && mail_normalize_page_size(999, 1) == 100) ? 0 : 26 in
  let t27 = (mail_validate_thread_ids(100) == 200 && mail_validate_thread_ids(101) == 400) ? 0 : 27 in
  let t28 = mail_validate_attachment_batch(20, 15728640, 52428800, 200000) == 200 ? 0 : 28 in
  let t29 = mail_validate_attachment_batch(21, 100, 1000, 100) == 400 ? 0 : 29 in
  let t30 = mail_validate_attachment_batch(1, 15728641, 20000000, 100) == 413 ? 0 : 30 in
  let t31 = mail_validate_attachment_batch(5, 1000, 52428801, 100) == 413 ? 0 : 31 in
  let t32 = mail_validate_attachment_batch(0, 0, 1000, 200001) == 413 ? 0 : 32 in
  let t33 = (mail_validate_outbound_queue(199, 5, 20) == 200 &&
             mail_validate_outbound_queue(200, 0, 1) == 429 &&
             mail_validate_outbound_queue(0, 6, 1) == 409 &&
             mail_validate_outbound_queue(0, 0, 21) == 400) ? 0 : 33 in
  let t34 = (mail_retry_backoff_ms(1) == 5000 && mail_retry_backoff_ms(2) == 10000 &&
             mail_retry_backoff_ms(4) == 40000 && mail_retry_backoff_ms(9) == 900000) ? 0 : 34 in
  let t35 = (mail_circuit_is_open(3, 59999) == 1 && mail_circuit_is_open(3, 60000) == 0 &&
             mail_circuit_is_open(2, 1000) == 0) ? 0 : 35 in
  let t36 = (mail_dedup_action(0, 0) == 0 && mail_dedup_action(1, 0) == 1 &&
             mail_dedup_action(0, 1) == 403 && mail_blob_can_delete(0) == 1 &&
             mail_blob_can_delete(1) == 0 &&
             mail_clamp_batch(1500, mail_gmail_max_batch()) == 1000 &&
             mail_clamp_batch(700, mail_bank_credit_max_batch()) == 500 &&
             mail_salt_base() == 133881) ? 0 : 36 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 +
  t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 +
  t21 + t22 + t23 + t24 + t25 + t26 + t27 + t28 + t29 + t30 +
  t31 + t32 + t33 + t34 + t35 + t36;

/// Entry point for the slteshka mail core policy module.
effect(fs_rw) fn main() -> int =
  let rc = mail_selftest() in
  rc != 0 ? (
    let e = sys_write(2, "ERR MAIL_SELFTEST_FAIL\n", 23) in
    sys_exit(rc + e * 0)
  ) : (
    let w = sys_write(1, "MAIL_SELFTEST_OK routes=36 tests=36\n", 36) in
    sys_exit(w == 36 ? 0 : 1)
  );
