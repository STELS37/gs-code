import std/sha512
import std/hkdf_sha512

// Cross-module: SHA-512 block/digest geometry + HKDF-SHA512 OKM bound guard.
fn solve(okm:int, hlen:int) -> int =
  let pos = std_sha512_block_len() == 128 && std_sha512_digest_len() == hlen && std_hkdf_sha512_hash_len() == hlen && std_hkdf_sha512_okm_len_ok(okm) == 1 in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 && std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos && neg) ? (128 + hlen + okm + std_hkdf_sha512_blocks_needed(okm)) : -1;
