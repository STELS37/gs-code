import std/crc64
import std/keccak

// Crypto/Checksum: CRC-64 width/len guard + Keccak-f[1600] state topology.
fn solve(msg_len:int, words:int) -> int =
  let pos = std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_crc64_len_ok(0 - 1) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (64 + msg_len + words + std_keccak_rounds()) : -1;
