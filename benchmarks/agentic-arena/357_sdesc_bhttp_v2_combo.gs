import std/service_descriptor
import std/bindgen_http_json

// Pillar 5 Zero-MD: GSD4 service descriptor + HTTP/JSON binding contract.
fn solve(max_bytes:int, req_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && bhttp_method_ok(1) == 1 && bhttp_content_len_ok(1024) == 1 in
  let neg = bhttp_method_ok(9) == 0 && bhttp_content_len_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg && wb > 0) ? (max_bytes + bhttp_status_code(0)) : -1;
