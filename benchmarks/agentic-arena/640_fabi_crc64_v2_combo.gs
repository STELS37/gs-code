import std/frame-abi
import std/crc64

// Pillar 5 ABI v2: Frame ABI v1 header + CRC-64 width/len guard.
fn solve(hdr_words:int, msg_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + 64 + msg_len) : -1;
