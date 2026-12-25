import std/hmac_sha512
import std/poly1305

// Crypto: HMAC-SHA512 RFC 4868 constants + RFC 8439 Poly1305 tag guard.
fn solve(bs:int, klen:int) -> int =
  let pos = std_hmac_sha512_block_len() == bs && std_hmac_sha512_ipad() == 54 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (bs + std_hmac_sha512_digest_len() + klen + 16) : -1;
