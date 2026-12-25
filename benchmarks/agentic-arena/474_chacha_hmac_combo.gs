import std/chacha20
import std/hmac

// Crypto: RFC 8439 ChaCha20 param guard + HMAC-SHA256 RFC 2104 constants.
fn solve(klen:int, bs:int) -> int =
  let pos = std_chacha20_params_ok(klen, 12, 0) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (klen + std_chacha20_rounds() + bs + std_hmac_sha256_digest_size()) : -1;
