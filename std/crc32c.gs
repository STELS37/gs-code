// Canonical GS Standard Library: std/crc32c (ABI v1)
// Castagnoli CRC-32C checksum contract (reflected poly 0x82F63B78, KAT "123456789" -> 0xE3069283).
import std/bits

fn std_crc32c_poly_reflected() -> int = 2197175160;
fn std_crc32c_init() -> int = 4294967295;
fn std_crc32c_kat_123456789() -> int = 3808858755;
fn std_crc32c_step_bit(crc:int) -> int =
  ((crc & 1) != 0) ? ((crc >> 1) ^ 2197175160) : (crc >> 1);
