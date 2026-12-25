import std/crc64
import std/chacha20

// Crypto/Checksum: CRC-64 width/len guard + RFC 8439 ChaCha20 param guard.
fn solve(msg_len:int, klen:int) -> int =
  let pos = std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = std_crc64_len_ok(0 - 1) == 0 && std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (64 + msg_len + klen + std_chacha20_rounds()) : -1;
