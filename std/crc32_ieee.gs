// std/crc32_ieee.gs — IEEE 802.3 CRC-32 checksum contract (Pure-GS, S1-native)
// Reflected polynomial 0xEDB88320, init/xorout 0xFFFFFFFF, KAT 0xCBF43926.
import std/math

fn crc32_ieee_poly() -> int = 3988292384;     // 0xEDB88320
fn crc32_ieee_init() -> int = 4294967295;     // 0xFFFFFFFF
fn crc32_ieee_xorout() -> int = 4294967295;   // 0xFFFFFFFF
fn crc32_ieee_kat_1_9() -> int = 3421780262;  // 0xCBF43926
fn crc32_ieee_max_len() -> int = 16777216;
fn crc32_ok() -> int = 0;
fn crc32_err_len() -> int = -1;

fn crc32_ieee_len_ok(n:int) -> int =
  (n >= 0 && n <= crc32_ieee_max_len()) ? 1 : 0;
