import std/frame-abi
import std/bindgen_http_json

// Pillar 5 ABI v2: Frame ABI v1 constants + HTTP/JSON binding contract.
fn solve(hdr_words:int, req_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && bhttp_method_ok(1) == 1 && bhttp_content_len_ok(1024) == 1 in
  let neg = bhttp_method_ok(9) == 0 && bhttp_content_len_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg && wb > 0) ? (hdr_words * 10 + 1 + bhttp_status_code(0)) : -1;
