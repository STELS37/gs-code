// Deterministic 32-byte little-endian release bundle header wire codec and validator (RBH1).
// Pure-GS zero-libc strict W^X implementation for de3<->de2 parity sync verification.
//
// Wire header layout (32 bytes at offset 0 of caller buffer b):
//   [0..3]    magic "RBH1" (0x52, 0x42, 0x48, 0x31)
//   [4..5]    version u16 LE (1)
//   [6..7]    flags u16 LE (low 2 bits allowed: flags & 0xFFFC == 0)
//   [8..11]   file_count u32 LE (1..65536)
//   [12..19]  payload_len u64 LE (0..1073741824)
//   [20..23]  payload_crc32 u32 LE (IEEE CRC-32)
//   [24..27]  reserved u32 LE (must be 0)
//   [28..31]  header_crc32 u32 LE (IEEE CRC-32 over bytes 0..27)

/// Sequences an effect expression before returning the value v.
fn rbh1_sq(v:int, e:int) -> int = e >= 0 ? v : v;

/// Returns the fixed wire header size in bytes (32).
fn rbh1_hdr_size() -> int = 32;

/// Returns the supported protocol version number (1).
fn rbh1_version() -> int = 1;

/// Reads an unsigned 16-bit little-endian integer from buf at byte offset off.
effect(mmap) fn rbh1_get_u16_le(b:int, off:int) -> int =
  buf_byte(b, off) + (buf_byte(b, off + 1) << 8);

/// Writes an unsigned 16-bit little-endian integer v into buf at byte offset off.
effect(mmap) fn rbh1_set_u16_le(b:int, off:int, v:int) -> int =
  rbh1_sq(buf_set_byte(b, off, v & 255), buf_set_byte(b, off + 1, (v >> 8) & 255));

/// Reads an unsigned 32-bit little-endian integer from buf at byte offset off.
effect(mmap) fn rbh1_get_u32_le(b:int, off:int) -> int =
  buf_byte(b, off)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24);

/// Writes an unsigned 32-bit little-endian integer v into buf at byte offset off.
effect(mmap) fn rbh1_set_u32_le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  buf_set_byte(b, off + 3, (v >> 24) & 255);

/// Reads an unsigned 64-bit little-endian integer from buf at byte offset off.
effect(mmap) fn rbh1_get_u64_le(b:int, off:int) -> int =
  rbh1_get_u32_le(b, off) + (rbh1_get_u32_le(b, off + 4) << 32);

/// Writes an unsigned 64-bit little-endian integer v into buf at byte offset off.
effect(mmap) fn rbh1_set_u64_le(b:int, off:int, v:int) -> int =
  let _0 = rbh1_set_u32_le(b, off, v & 4294967295) in
  rbh1_set_u32_le(b, off + 4, (v >> 32) & 4294967295);

/// Performs one reflected IEEE CRC-32 bit transition on crc.
fn rbh1_crc_bit(crc:int) -> int =
  (crc & 1) != 0 ? ((crc >> 1) ^ 3988292384) : (crc >> 1);

/// Mixes a single byte val into a reflected IEEE CRC-32 accumulator crc.
fn rbh1_crc_byte(crc:int, val:int) -> int =
  let x = (crc ^ (val & 255)) & 4294967295 in
  let c1 = rbh1_crc_bit(x) in
  let c2 = rbh1_crc_bit(c1) in
  let c3 = rbh1_crc_bit(c2) in
  let c4 = rbh1_crc_bit(c3) in
  let c5 = rbh1_crc_bit(c4) in
  let c6 = rbh1_crc_bit(c5) in
  let c7 = rbh1_crc_bit(c6) in
  rbh1_crc_bit(c7) & 4294967295;

/// Performs one CRC-32 byte step across b[off..off+n).
effect(mmap) fn rbh1_crc_step(crc:int, idx:int, b:int, off:int) -> int =
  rbh1_crc_byte(crc, buf_byte(b, off + idx));

/// Computes standard IEEE CRC-32 over b[off..off+n).
effect(mmap) fn rbh1_crc32(b:int, off:int, n:int) -> int =
  n <= 0 ? 0 : ((iterate(rbh1_crc_step, n, 4294967295, b, off) ^ 4294967295) & 4294967295);

/// Writes the 4-byte ASCII magic signature RBH1 at offset 0 of b.
effect(mmap) fn rbh1_write_magic(b:int) -> int =
  let _0 = buf_set_byte(b, 0, 82) in
  let _1 = buf_set_byte(b, 1, 66) in
  let _2 = buf_set_byte(b, 2, 72) in
  buf_set_byte(b, 3, 49);

/// Returns 1 if b starts with the 4-byte magic signature RBH1, else 0.
effect(mmap) fn rbh1_check_magic(b:int) -> int =
  buf_byte(b, 0) != 82 ? 0 :
  (buf_byte(b, 1) != 66 ? 0 :
  (buf_byte(b, 2) != 72 ? 0 :
  (buf_byte(b, 3) != 49 ? 0 : 1)));

/// Validates header field bounds before encoding; returns 0 or negative error code.
fn rbh1_check_encode_args(cap:int, fc:int, plen:int, flags:int) -> int =
  cap < 32 ? -1 :
  (fc < 1 || fc > 65536 ? -2 :
  (plen < 0 || plen > 1073741824 ? -3 :
  (flags < 0 || (flags & 65532) != 0 ? -4 : 0)));

/// Encodes a deterministic 32-byte RBH1 header into b; returns 0 on ok or negative error code.
effect(mmap) fn rbh1_encode(b:int, cap:int, fc:int, plen:int, pcrc:int, flags:int) -> int =
  let err = rbh1_check_encode_args(cap, fc, plen, flags) in
  err != 0 ? err :
  let _0 = rbh1_write_magic(b) in
  let _1 = rbh1_set_u16_le(b, 4, 1) in
  let _2 = rbh1_set_u16_le(b, 6, flags & 3) in
  let _3 = rbh1_set_u32_le(b, 8, fc) in
  let _4 = rbh1_set_u64_le(b, 12, plen) in
  let _5 = rbh1_set_u32_le(b, 20, pcrc & 4294967295) in
  let _6 = rbh1_set_u32_le(b, 24, 0) in
  let hcrc = rbh1_crc32(b, 0, 28) in
  let _7 = rbh1_set_u32_le(b, 28, hcrc) in
  0;

/// Validates a complete RBH1 bundle buffer (header + payload); returns 0 or error code 1..9.
effect(mmap) fn rbh1_validate(b:int, total_len:int) -> int =
  total_len < 32 ? 1 :
  (rbh1_check_magic(b) == 0 ? 2 :
  (rbh1_get_u16_le(b, 4) != 1 ? 3 :
  ((rbh1_get_u16_le(b, 6) & 65532) != 0 ? 4 :
  (rbh1_get_u32_le(b, 24) != 0 ? 5 :
  let fc = rbh1_get_u32_le(b, 8) in
  let plen = rbh1_get_u64_le(b, 12) in
  (fc < 1 || fc > 65536 ? 6 :
  (plen < 0 || plen > 1073741824 || (32 + plen) != total_len ? 7 :
  (rbh1_get_u32_le(b, 28) != rbh1_crc32(b, 0, 28) ? 8 :
  (rbh1_get_u32_le(b, 20) != rbh1_crc32(b, 32, plen) ? 9 : 0))))))));

/// Compares byte idx of two 32-byte RBH1 headers; latches 2 on first mismatch.
effect(mmap) fn rbh1_eq_step(acc:int, idx:int, a:int, b:int) -> int =
  acc != 0 ? acc : (buf_byte(a, idx) != buf_byte(b, idx) ? 2 : 0);

/// Checks exact parity between two encoded RBH1 headers; returns 0 match, 1 bounds, 2 diff.
effect(mmap) fn rbh1_check_parity(a:int, cap_a:int, b:int, cap_b:int) -> int =
  cap_a < 32 || cap_b < 32 ? 1 : iterate(rbh1_eq_step, 32, 0, a, b);
