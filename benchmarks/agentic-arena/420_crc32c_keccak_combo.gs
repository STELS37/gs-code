import std/crc32c
import std/keccak

// Crypto/Checksum: CRC-32C Castagnoli KAT + Keccak-f[1600] state topology.
fn solve(crc:int, words:int) -> int =
  let pos = std_crc32c_kat_123456789() == 3808858755 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_keccak_row_start(7) == 5 in
  (pos && neg) ? (std_crc32c_step_bit(crc) + 1 + words + std_keccak_rounds()) : -1;
