import std/bindgen_http_json
import std/tls13_record_framing

// Pillar 5 ABI v2: HTTP/JSON binding contract + TLS 1.3 record framing.
fn solve(req_len:int, enc_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = bhttp_method_ok(9) == 0 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
