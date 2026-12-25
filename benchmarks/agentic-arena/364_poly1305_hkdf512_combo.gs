import std/poly1305
import std/hkdf_sha512

// Crypto: RFC 8439 Poly1305 tag guard + HKDF-SHA512 OKM bound check.
fn solve(klen:int, okm:int) -> int =
  let pos = std_poly1305_params_ok(klen, 16) == 1 && std_hkdf_sha512_okm_len_ok(okm) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 && std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos && neg) ? (klen + 16 + okm + std_hkdf_sha512_blocks_needed(okm)) : -1;
