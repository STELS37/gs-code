import std/math
// std/crc16_ccitt.gs — CRC-16/CCITT-FALSE checksum contract
// Pure GS module contract: poly=0x1021, init=0xFFFF, refin=false, refout=false, xorout=0x0000.
// Constants: CRC16_CCITT_KAT_1_9=0x29B1, CRC16_MAX_LEN=16777216

fn crc16_ccitt_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
