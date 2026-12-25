import std/bindgen_http_json
import std/chacha20

// Pillar 5 ABI v2: HTTP/JSON binding contract + ChaCha20 param guard.
fn solve(req_len:int, klen:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = bhttp_method_ok(9) == 0 && std_chacha20_params_ok(16, 12, 0) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + klen + std_chacha20_rounds()) : -1;
