import std/sha1
import std/hmac_sha1
import std/coap_hdr

// Arena v2 expansion (855_sha1_hmac_coap_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let sk = std_sha1_block_bytes() == 64 && std_sha1_digest_bytes() == 20 && std_sha1_rounds() == 80 in
  let hk = std_hmac_sha1_block_size() == 64 && std_hmac_sha1_digest_size() == 20 in
  let ck = coap_validate(68, 1, 8) == 0 && coap_validate(128, 1, 8) == -2 in
  (sk && hk && ck) ? (a + b + std_sha1_rounds() + std_hmac_sha1_ipad_byte() + std_hmac_sha1_opad_byte() + coap_hdr_min_len()) : -1;
