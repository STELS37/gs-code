import std/bindgen_http_json
import std/poly1305

// Pillar 5 ABI v2: HTTP/JSON binding contract + Poly1305 tag guard.
fn solve(req_len:int, klen:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = bhttp_method_ok(9) == 0 && std_poly1305_params_ok(klen, 8) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + klen + 16) : -1;
