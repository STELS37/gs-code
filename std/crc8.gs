// std/crc8.gs — CRC-8/SMBUS checksum contract & byte-step kernel (S1-native pure GS)
// poly=0x07, init=0x00, refin=false, refout=false, xorout=0x00, KAT("123456789")=0xF4 (244).

fn crc8_poly() -> int = 7;
fn crc8_init() -> int = 0;
fn crc8_kat_1_9() -> int = 244;
fn crc8_max_len() -> int = 16777216;

fn crc8_len_ok(n: int) -> int =
  (n >= 0 && n <= crc8_max_len()) ? 1 : 0;

fn crc8_bit(c: int) -> int =
  ((c & 128) != 0) ? (((c << 1) ^ 7) & 255) : ((c << 1) & 255);

fn crc8_step(crc: int, byte_val: int) -> int =
  let c0 = (crc ^ (byte_val & 255)) & 255 in
  crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(c0))))))));
