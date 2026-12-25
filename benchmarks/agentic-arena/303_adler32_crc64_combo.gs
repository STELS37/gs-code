import std/adler32
import std/crc64

// Cross-module: RFC 1950 Adler-32 modulus/init + CRC-64 width & negative-len guard.
fn solve(mod_val:int, msg_len:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (mod_val + std_adler32_init() + 64 + msg_len) : -1;
