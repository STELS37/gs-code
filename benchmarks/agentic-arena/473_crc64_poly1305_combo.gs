import std/crc64
import std/poly1305

// Crypto/Checksum: CRC-64 width/len guard + RFC 8439 Poly1305 tag guard.
fn solve(msg_len:int, klen:int) -> int =
  let pos = std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = std_crc64_len_ok(0 - 1) == 0 && std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (64 + msg_len + klen + 16) : -1;
