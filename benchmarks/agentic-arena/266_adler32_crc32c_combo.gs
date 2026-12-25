import std/adler32
import std/crc32c

// Cross-module: RFC 1950 Adler-32 modulus + CRC-32C Castagnoli KAT & bit-step.
fn solve(mod_val:int, crc:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_crc32c_init() == 4294967295 && std_crc32c_kat_123456789() == 3808858755 in
  pos ? (mod_val + std_adler32_init() + std_crc32c_step_bit(crc) + 1) : -1;
