import std/service_descriptor
import std/crc64

// Pillar 5 Zero-MD: GSD4 service descriptor + CRC-64 width/len guard.
fn solve(max_bytes:int, msg_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (max_bytes + 64 + msg_len) : -1;
