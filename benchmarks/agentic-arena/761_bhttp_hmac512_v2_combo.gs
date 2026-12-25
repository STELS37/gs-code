import std/bindgen_http_json
import std/hmac_sha512

// Pillar 5 ABI v2 (761_bhttp_hmac512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bhttp_content_len_ok(a) == 1 && std_hmac_sha512_block_len() == b && bhttp_target_id() == 1 in
  let neg = bhttp_content_len_ok(65537) == 0 && std_hmac_sha512_ipad() != 0 in
  (pos && neg) ? (a + b + std_hmac_sha512_digest_len() + bhttp_content_type_code()) : -1;
