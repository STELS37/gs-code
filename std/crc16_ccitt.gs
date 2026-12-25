// std/crc16_ccitt.gs — CRC-16/CCITT-FALSE checksum contract (S1-native pure GS)
// poly=0x1021, init=0xFFFF, refin=false, refout=false, xorout=0x0000, KAT("123456789")=0x29B1.

fn crc16_ccitt_poly() -> int = 4129;
fn crc16_ccitt_init() -> int = 65535;
fn crc16_ccitt_kat_1_9() -> int = 10673;
fn crc16_max_len() -> int = 16777216;

fn crc16_ccitt_len_ok(n: int) -> int =
  (n >= 0 && n <= crc16_max_len()) ? 1 : 0;
