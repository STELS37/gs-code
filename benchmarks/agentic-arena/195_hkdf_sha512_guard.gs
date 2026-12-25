import std/hkdf_sha512

// HKDF-SHA512 OKM bounds + block count invariant.
fn solve(okm:int, hlen:int) -> int =
  let pos = std_hkdf_sha512_hash_len() == hlen && std_hkdf_sha512_okm_len_ok(okm) == 1 in
  let neg = std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos && neg) ? (okm + std_hkdf_sha512_blocks_needed(okm)) : -1;
