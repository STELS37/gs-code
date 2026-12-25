import std/chacha20
import std/hkdf_sha512

// Crypto: RFC 8439 ChaCha20 param guard + HKDF-SHA512 OKM bound check.
fn solve(klen:int, okm:int) -> int =
  let pos = std_chacha20_params_ok(klen, 12, 0) == 1 && std_hkdf_sha512_okm_len_ok(okm) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 && std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos && neg) ? (klen + 12 + std_chacha20_rounds() + okm + std_hkdf_sha512_blocks_needed(okm)) : -1;
