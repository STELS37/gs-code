import std/hkdf_sha512
import std/keccak

// Crypto: HKDF-SHA512 OKM bound check + Keccak-f[1600] state topology.
fn solve(okm:int, words:int) -> int =
  let pos = std_hkdf_sha512_okm_len_ok(okm) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_hkdf_sha512_okm_len_ok(20000) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (okm + std_hkdf_sha512_blocks_needed(okm) + words + std_keccak_rounds()) : -1;
