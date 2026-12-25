import std/poly1305
import std/hmac

// Crypto: RFC 8439 Poly1305 tag guard + HMAC-SHA256 RFC 2104 constants.
fn solve(klen:int, bs:int) -> int =
  let pos = std_poly1305_params_ok(klen, 16) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (klen + 16 + bs + std_hmac_sha256_digest_size()) : -1;
