import std/bindgen_http_json
import std/storage-rotate

// Pillar 5 ABI v2: HTTP/JSON binding contract + ring rotation wraparound.
fn solve(req_len:int, cur:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = bhttp_method_ok(9) == 0 && std_srot_next_segment(cur, 0) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + std_srot_header_bytes()) : -1;
