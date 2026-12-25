import std/crc32c

// CRC-32C Castagnoli KAT + single-bit step guard.
fn solve(crc:int, delta:int) -> int =
  let pos = std_crc32c_init() == 4294967295 && std_crc32c_kat_123456789() == 3808858755 in
  pos ? (std_crc32c_step_bit(crc) + delta) : -1;
