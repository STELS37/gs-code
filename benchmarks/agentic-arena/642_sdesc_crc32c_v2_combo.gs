import std/service_descriptor
import std/crc32c

// Pillar 5 Zero-MD: GSD4 service descriptor + CRC-32C Castagnoli KAT.
fn solve(max_bytes:int, crc:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_crc32c_kat_123456789() == 3808858755 in
  pos ? (max_bytes + std_crc32c_step_bit(crc) + 1) : -1;
