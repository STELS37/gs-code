import std/service_descriptor
import std/bindgen_http_json

// Pillar 5 Zero-MD: GSD4 service descriptor + HTTP/JSON binding contract.
fn solve(max_bytes:int, req_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && bhttp_method_ok(1) == 1 in
  let neg = bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (max_bytes + wb) : -1;
