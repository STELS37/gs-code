import std/bindgen_http_json
import std/crc32c

// Pillar 5 ABI v2: HTTP/JSON binding contract + CRC-32C Castagnoli KAT.
fn solve(req_len:int, crc:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + std_crc32c_step_bit(crc) + 1) : -1;
