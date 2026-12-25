import std/bindgen_http_json
import std/frame_envelope_schema

// Pillar 5 ABI v2: HTTP/JSON binding contract + GSE4 wire envelope budget.
fn solve(req_len:int, payload:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = bhttp_method_ok(9) == 0 && fschema_cap_mask_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + fschema_wire_bytes(payload, 8)) : -1;
