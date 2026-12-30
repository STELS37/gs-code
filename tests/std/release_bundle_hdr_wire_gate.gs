// Standalone deterministic gate for std/release_bundle_hdr_wire.gs (RBH1 codec & validator).
import "std/release_bundle_hdr_wire.gs"

/// Populates the 9-byte IEEE CRC-32 test vector "123456789" at offset 32 of b.
effect(mmap) fn rbh1g_fill_payload(b:int) -> int =
  let _0 = buf_set_byte(b, 32, 49) in
  let _1 = buf_set_byte(b, 33, 50) in
  let _2 = buf_set_byte(b, 34, 51) in
  let _3 = buf_set_byte(b, 35, 52) in
  let _4 = buf_set_byte(b, 36, 53) in
  let _5 = buf_set_byte(b, 37, 54) in
  let _6 = buf_set_byte(b, 38, 55) in
  let _7 = buf_set_byte(b, 39, 56) in
  buf_set_byte(b, 40, 57);

/// Runs all RBH1 codec, CRC-32 vector, corruption, and parity checks; returns 0 on pass.
effect(mmap) fn main() -> int =
  let b1 = sys_mmap_rw(16384) in
  let b2 = sys_mmap_rw(16384) in
  let _f1 = rbh1g_fill_payload(b1) in
  let _f2 = rbh1g_fill_payload(b2) in
  let pcrc = rbh1_crc32(b1, 32, 9) in
  pcrc != 3421780262 ? 11 :
  (rbh1_encode(b1, 16, 3, 9, pcrc, 1) != -1 ? 12 :
  (rbh1_encode(b1, 32, 0, 9, pcrc, 1) != -2 ? 13 :
  (rbh1_encode(b1, 32, 3, 9, pcrc, 4) != -4 ? 14 :
  (rbh1_encode(b1, 32, 3, 9, pcrc, 1) != 0 ? 15 :
  (rbh1_encode(b2, 32, 3, 9, pcrc, 1) != 0 ? 16 :
  (rbh1_validate(b1, 41) != 0 ? 17 :
  (rbh1_check_parity(b1, 32, b2, 32) != 0 ? 18 :
  (rbh1_validate(b1, 40) != 7 ? 19 :
  let _c1 = buf_set_byte(b1, 35, 90) in
  (rbh1_validate(b1, 41) != 9 ? 20 :
  let _c2 = buf_set_byte(b1, 35, 52) in
  let _c3 = buf_set_byte(b2, 8, 4) in
  (rbh1_check_parity(b1, 32, b2, 32) != 2 ? 21 :
  (rbh1_validate(b2, 41) != 8 ? 22 : 0)))))))))));
