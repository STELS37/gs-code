import std/bindgen_http_json
import std/x509_tbs_layout

// Pillar 5 ABI v2: HTTP/JSON binding contract + X.509 validity window.
fn solve(req_len:int, serial_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = bhttp_method_ok(9) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + 2 + serial_len) : -1;
