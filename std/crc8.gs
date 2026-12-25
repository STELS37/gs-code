import std/math
// std/crc8.gs — CRC-8/SMBUS checksum contract
// Pure GS module contract: poly=0x07, init=0x00, refin=false, refout=false, xorout=0x00.
// Constants: CRC8_SMBUS_KAT_1_9=0xF4, CRC8_MAX_LEN=16777216

fn crc8_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
