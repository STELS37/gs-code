import std/frame_envelope_schema
// std/service_descriptor.gs — Canonical GSE4 Service Descriptor Validator (Pure-GS, Zero-Libc)
// Validates a complete service contract: service_id, ops table bounds, capability mask,
// max req/resp bytes, timeout_ms, error code mask, and deterministic descriptor fingerprint.

fn sdesc_magic() -> int = 1196639044; // "GSD4"
fn sdesc_version() -> int = 1;
fn sdesc_max_ops() -> int = 64;
fn sdesc_max_req_words() -> int = 64;
fn sdesc_max_resp_words() -> int = 64;
fn sdesc_max_timeout_ms() -> int = 60000;
fn sdesc_err_mask_all() -> int = 255; // bits 0..7 matching GSE4 status 0..7

fn sdesc_ok() -> int = 0;
fn sdesc_err_service_id() -> int = 1;
fn sdesc_err_ops_count() -> int = 2;
fn sdesc_err_cap_mask() -> int = 3;
fn sdesc_err_req_resp() -> int = 4;
fn sdesc_err_timeout() -> int = 5;
fn sdesc_err_err_mask() -> int = 6;
fn sdesc_err_dup_op() -> int = 7;

// Validate top-level service descriptor invariants (fail-closed)
fn sdesc_validate(service_id: int, ops_count: int, cap_mask: int,
                  max_req: int, max_resp: int, timeout_ms: int, err_mask: int) -> int =
  service_id <= 0 ? sdesc_err_service_id() :
  (ops_count < 1 || ops_count > sdesc_max_ops() ? sdesc_err_ops_count() :
  (fschema_cap_mask_ok(cap_mask) == 0 ? sdesc_err_cap_mask() :
  (max_req < 0 || max_req > sdesc_max_req_words() ||
   max_resp < 0 || max_resp > sdesc_max_resp_words() ? sdesc_err_req_resp() :
  (timeout_ms < 1 || timeout_ms > sdesc_max_timeout_ms() ? sdesc_err_timeout() :
  (err_mask < 0 || (err_mask & sdesc_err_mask_all()) != err_mask ? sdesc_err_err_mask() :
  sdesc_ok())))));

// Deterministic descriptor fingerprint (collision-sensitive mixing over all contract fields)
fn sdesc_fingerprint(service_id: int, ops_count: int, cap_mask: int,
                     max_req: int, max_resp: int, timeout_ms: int, err_mask: int) -> int =
  sdesc_magic() ^ (sdesc_version() * 31) ^ (service_id * 131) ^ (ops_count * 17) ^
  (cap_mask * 29) ^ (max_req * 37) ^ (max_resp * 41) ^ (timeout_ms * 43) ^ (err_mask * 47);

// Validate a single operation entry (op_id > 0, req_cap subset of svc cap_mask, bounded sizes)
fn sdesc_op_ok(op_id: int, req_cap: int, svc_cap: int, op_req: int, max_req: int,
               op_resp: int, max_resp: int, op_timeout_ms: int, svc_timeout_ms: int) -> int =
  op_id > 0 && req_cap >= 0 && (svc_cap & req_cap) == req_cap &&
  op_req >= 0 && op_req <= max_req &&
  op_resp >= 0 && op_resp <= max_resp &&
  op_timeout_ms >= 1 && op_timeout_ms <= svc_timeout_ms ? 1 : 0;
