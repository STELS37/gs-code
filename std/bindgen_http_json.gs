import std/frame_envelope_schema
// std/bindgen_http_json.gs — Pure-GS HTTP/JSON thin binding generator contract for GSE4 envelopes
// Deterministic status mapping, Content-Length bounds, and zero-heap request validation.

fn bhttp_target_id() -> int = 1;
fn bhttp_max_body_bytes() -> int = 65536;
fn bhttp_content_type_code() -> int = 1; // 1 = application/json

// Map GSE4 fail-closed status code (0..7) to canonical HTTP status code
fn bhttp_status_code(env_status: int) -> int =
  env_status == 0 ? 200 :
  (env_status == 1 ? 400 :
  (env_status == 2 ? 400 :
  (env_status == 3 ? 413 :
  (env_status == 4 ? 400 :
  (env_status == 5 ? 403 :
  (env_status == 6 ? 408 :
  (env_status == 7 ? 401 : 500)))))));

// Validate Content-Length header fits within bounded JSON envelope limit
fn bhttp_content_len_ok(content_len: int) -> int =
  content_len >= 0 && content_len <= bhttp_max_body_bytes() ? 1 : 0;

// Validate HTTP method code (1=POST for RPC dispatch, 2=GET for schema introspection)
fn bhttp_method_ok(method_code: int) -> int =
  method_code == 1 || method_code == 2 ? 1 : 0;

// Compute conservative JSON envelope upper bound in bytes for a GSE4 frame
fn bhttp_json_budget_bytes(req_len: int, auth_len: int) -> int =
  let wb = fschema_wire_bytes(req_len, auth_len) in
  wb < 0 ? -1 : 128 + wb * 4;
