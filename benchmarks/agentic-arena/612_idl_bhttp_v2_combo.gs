import std/idl_emitter
import std/bindgen_http_json

// Pillar 5 Zero-MD: IDL target mask allowlist + HTTP/JSON binding contract.
fn solve(full_mask:int, req_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && bhttp_method_ok(1) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (full_mask + wb) : -1;
