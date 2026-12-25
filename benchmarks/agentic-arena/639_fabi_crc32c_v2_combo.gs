import std/frame-abi
import std/crc32c

// Pillar 5 ABI v2: Frame ABI v1 header + CRC-32C Castagnoli KAT.
fn solve(hdr_words:int, crc:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = fabi_err_bad_version() == 2 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_crc32c_step_bit(crc) + 1) : -1;
