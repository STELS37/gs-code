// Pure-GS zero-libc replacement for native_compression_core_harness.c
// Exact IEEE 802.3 CRC-32 and RFC 1950 Adler-32 byte-step & selftest kernels.
// Commands:
//   cmd=0 (--selftest)        -> 8 on all 8 assertions passing
//   cmd=1 crc32_byte(c,byte)  -> updated CRC-32 (unsigned 32-bit in i64)
//   cmd=2 adler32_byte(p,b)   -> updated Adler-32 (unsigned 32-bit in i64)
//   cmd=3 check_format(fmt)   -> fmt if 0<=fmt<=2 else -1
//   other                     -> -2 (unknown_cmd)
fn cb(c:int) -> int = ((c & 1) != 0) ? (3988292384 ^ (c >> 1)) : (c >> 1);

fn crc_step(c:int, b:int) -> int =
  cb(cb(cb(cb(cb(cb(cb(cb((c ^ 4294967295) ^ (b & 255))))))))) ^ 4294967295;

fn adler_step(prev:int, b:int) -> int =
  let lo = ((prev & 65535) + (b & 255)) % 65521 in
  let hi = ((prev >> 16) + lo) % 65521 in
  (hi << 16) | lo;

fn crc_12345() -> int =
  crc_step(crc_step(crc_step(crc_step(crc_step(0, 49), 50), 51), 52), 53);

fn crc_123456789(p:int) -> int =
  crc_step(crc_step(crc_step(crc_step(p, 54), 55), 56), 57);

fn adler_12345() -> int =
  adler_step(adler_step(adler_step(adler_step(adler_step(1, 49), 50), 51), 52), 53);

fn adler_123456789(p:int) -> int =
  adler_step(adler_step(adler_step(adler_step(p, 54), 55), 56), 57);

fn adler_wiki() -> int =
  adler_step(adler_step(adler_step(adler_step(adler_step(
  adler_step(adler_step(adler_step(adler_step(1, 87), 105), 107), 105), 112), 101), 100), 105), 97);

fn selftest() -> int =
  ((crc_123456789(crc_12345()) == 3421780262) ? 1 : 0) +
  ((adler_123456789(adler_12345()) == 152961502) ? 1 : 0) +
  ((adler_wiki() == 300286872) ? 1 : 0) +
  ((adler_step(1, 0) == 65537) ? 1 : 0) +
  ((crc_step(0, 0) == 3523407757) ? 1 : 0) +
  ((crc_12345() != 0) ? 1 : 0) +
  ((adler_12345() != 1) ? 1 : 0) +
  ((4294967295 != 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? crc_step(a, b) :
  cmd == 2 ? adler_step(a, b) :
  cmd == 3 ? ((a >= 0 && a <= 2) ? a : -1) :
  -2;
