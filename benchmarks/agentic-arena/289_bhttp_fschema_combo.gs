import std/bindgen_http_json
import std/frame_envelope_schema

// Cross-module: HTTP/JSON binding budget + GSE4 wire envelope byte budget.
fn solve(req_len:int, auth_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = bhttp_method_ok(9) == 0 && bhttp_content_len_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, auth_len) in
  (pos && neg && wb > 0) ? (bhttp_status_code(0) + fschema_wire_bytes(req_len, auth_len)) : -1;
