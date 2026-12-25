import std/bindgen_http_json
import std/hmac

// Pillar 5 ABI v2: HTTP/JSON binding contract + HMAC-SHA256 constants.
fn solve(req_len:int, bs:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + bs + std_hmac_sha256_digest_size()) : -1;
