// std/crc8.gs — CRC-8/SMBUS checksum contract (S1-native pure GS)
// poly=0x07, init=0x00, refin=false, refout=false, xorout=0x00, KAT("123456789")=0xF4.

fn crc8_len_ok(n: int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
