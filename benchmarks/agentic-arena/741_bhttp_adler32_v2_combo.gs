import std/bindgen_http_json
import std/adler32

// Pillar 5 ABI v2: HTTP/JSON binding contract + Adler-32 modulus.
fn solve(req_len:int, mod_val:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  let neg = bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + mod_val + std_adler32_init()) : -1;
