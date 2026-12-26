// Consolidated pure-GS domain module: std/crypto_checksum.gs
// Members: std/adler32.gs, std/blake2b.gs, std/blake2s.gs, std/crc16_ccitt.gs, std/crc32_ieee.gs, std/crc32c.gs, std/crc64.gs, std/crc8.gs

// === begin std/adler32.gs ===
// Canonical GS Standard Library: std/adler32 (ABI v1)
// RFC 1950 Adler-32 checksum contract (mod 65521, KAT "Wikipedia" -> 0x11E60398).
import std/bits

fn std_adler32_mod() -> int = 65521;
fn std_adler32_init() -> int = 1;
// === end std/adler32.gs ===

// === begin std/blake2b.gs ===
// std/blake2b.gs — RFC 7693 BLAKE2b-512 cryptographic hash contract (S1-native pure GS)
// block=128 bytes, digest=64 bytes, key_max=64 bytes, 12 rounds, msg_max=1048576 bytes.

fn blake2b_block_bytes() -> int = 128;
fn blake2b_digest_bytes() -> int = 64;
fn blake2b_rounds() -> int = 12;
fn blake2b_max_msg() -> int = 1048576;

fn blake2b_out_len_ok(out_len: int) -> int =
  (out_len >= 1 && out_len <= blake2b_digest_bytes()) ? 1 : 0;

fn blake2b_key_len_ok(key_len: int) -> int =
  (key_len >= 0 && key_len <= 64) ? 1 : 0;

fn blake2b_contract_ok(out_len: int, key_len: int, msg_len: int) -> int =
  blake2b_out_len_ok(out_len) == 0 ? -3 :
  (blake2b_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > blake2b_max_msg()) ? -1 : 0));
// === end std/blake2b.gs ===

// === begin std/blake2s.gs ===
// std/blake2s.gs — RFC 7693 BLAKE2s-256 cryptographic hash contract (S1-native pure GS)
// block=64 bytes, digest=32 bytes, key_max=32 bytes, 10 rounds, msg_max=1048576 bytes.

fn blake2s_digest_bytes() -> int = 32;
fn blake2s_rounds() -> int = 10;

fn blake2s_out_len_ok(out_len: int) -> int =
  (out_len >= 1 && out_len <= blake2s_digest_bytes()) ? 1 : 0;

fn blake2s_key_len_ok(key_len: int) -> int =
  (key_len >= 0 && key_len <= 32) ? 1 : 0;

fn blake2s_contract_ok(out_len: int, key_len: int, msg_len: int) -> int =
  blake2s_out_len_ok(out_len) == 0 ? -3 :
  (blake2s_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > 1048576) ? -1 : 0));
// === end std/blake2s.gs ===

// === begin std/crc16_ccitt.gs ===
// std/crc16_ccitt.gs — CRC-16/CCITT-FALSE checksum contract (S1-native pure GS)
// poly=0x1021, init=0xFFFF, refin=false, refout=false, xorout=0x0000, KAT("123456789")=0x29B1.

fn crc16_ccitt_poly() -> int = 4129;
fn crc16_ccitt_init() -> int = 65535;
fn crc16_ccitt_kat_1_9() -> int = 10673;
fn crc16_max_len() -> int = 16777216;

fn crc16_ccitt_len_ok(n: int) -> int =
  (n >= 0 && n <= crc16_max_len()) ? 1 : 0;
// === end std/crc16_ccitt.gs ===

// === begin std/crc32_ieee.gs ===
// std/crc32_ieee.gs — IEEE 802.3 CRC-32 checksum contract (Pure-GS, S1-native)
// Reflected polynomial 0xEDB88320, init/xorout 0xFFFFFFFF, KAT 0xCBF43926.
import std/math

fn crc32_ieee_poly() -> int = 3988292384;     // 0xEDB88320
fn crc32_ieee_kat_1_9() -> int = 3421780262;  // 0xCBF43926
fn crc32_err_len() -> int = -1;

fn crc32_ieee_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
// === end std/crc32_ieee.gs ===

// === begin std/crc32c.gs ===
// Canonical GS Standard Library: std/crc32c (ABI v1)
// Castagnoli CRC-32C checksum contract (reflected poly 0x82F63B78, KAT "123456789" -> 0xE3069283).
import std/bits

fn std_crc32c_poly_reflected() -> int = 2197175160;
fn std_crc32c_init() -> int = 4294967295;
fn std_crc32c_kat_123456789() -> int = 3808858755;
fn std_crc32c_step_bit(crc:int) -> int =
  ((crc & 1) != 0) ? ((crc >> 1) ^ 2197175160) : (crc >> 1);
// === end std/crc32c.gs ===

// === begin std/crc64.gs ===
// Canonical GS Standard Library: std/crc64 (ABI v1)
// CRC-64/ECMA-182 XZ checksum contract (reflected poly 0xC96C5795D7870F42, KAT "123456789" -> 0x995DC9BBDF1939FA).
import std/bits

fn std_crc64_len_ok(msg_len:int) -> int = msg_len >= 0 ? 1 : 0;
// === end std/crc64.gs ===

// === begin std/crc8.gs ===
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
// === end std/crc8.gs ===
