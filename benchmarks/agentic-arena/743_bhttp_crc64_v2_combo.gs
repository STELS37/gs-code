import std/bindgen_http_json
import std/crc64

// Pillar 5 ABI v2: HTTP/JSON binding contract + CRC-64 width/len guard.
fn solve(req_len:int, msg_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = bhttp_method_ok(9) == 0 && std_crc64_len_ok(0 - 1) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + 64 + msg_len) : -1;
