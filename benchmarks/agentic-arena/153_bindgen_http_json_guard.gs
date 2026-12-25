import std/bindgen_http_json

// Zero-MD Pillar 5: HTTP/JSON binding enum method/status + forbidden fallback guard.
fn solve(req_len:int, auth_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && bhttp_status_code(0) == 200 && bhttp_content_len_ok(1024) == 1 in
  let neg = bhttp_method_ok(9) == 0 && bhttp_content_len_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, auth_len) in
  (pos && neg && wb > 0) ? bhttp_status_code(0) : -1;
