import std/bindgen_http_json
import std/chacha20_poly1305

// Pillar 5 ABI v2 (774_bhttp_aead_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bhttp_content_len_ok(a) == 1 && std_aead_key_len() == b && std_aead_nonce_len() == 12 in
  let neg = bhttp_content_len_ok(70000) == 0 && std_aead_tag_len() != 12 in
  (pos && neg) ? (a + b + std_aead_tag_len() + bhttp_content_type_code()) : -1;
