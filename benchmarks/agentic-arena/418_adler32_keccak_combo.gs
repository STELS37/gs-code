import std/adler32
import std/keccak

// Crypto/Checksum: Adler-32 RFC 1950 modulus + Keccak-f[1600] state topology.
fn solve(mod_val:int, words:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_keccak_row_start(7) == 5 in
  (pos && neg) ? (mod_val + std_adler32_init() + words + std_keccak_rounds()) : -1;
