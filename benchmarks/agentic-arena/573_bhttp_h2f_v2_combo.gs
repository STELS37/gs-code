import std/bindgen_http_json
import std/http2_frame

// Pillar 5 ABI v2: HTTP/JSON binding contract + HTTP/2 9-byte frame header.
fn solve(req_len:int, h2_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = bhttp_method_ok(9) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + h2_len + h2f_header_len()) : -1;
