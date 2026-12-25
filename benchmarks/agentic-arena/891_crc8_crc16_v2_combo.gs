import std/crc8
import std/crc16_ccitt

// Arena v2 expansion (891_crc8_crc16_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  crc8_len_ok(a) + crc8_kat_1_9() + crc16_ccitt_len_ok(b) + crc16_ccitt_poly();
