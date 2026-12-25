import std/hmac_sha512
import std/chacha20

// Crypto: HMAC-SHA512 RFC 4868 constants + RFC 8439 ChaCha20 param guard.
fn solve(bs:int, klen:int) -> int =
  let pos = std_hmac_sha512_block_len() == bs && std_hmac_sha512_opad() == 92 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (bs + std_hmac_sha512_digest_len() + klen + 12 + std_chacha20_rounds()) : -1;
