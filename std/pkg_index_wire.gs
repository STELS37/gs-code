// Deterministic zero-libc local package/bundle index wire codec and lookup (PKI1).
// Strict W^X pure-GS module using iterate() (zero recursion, zero heap/brk).
//
// Buffer layout inside caller mmap buffer b (minimum 8192 bytes):
//   [0..7]    crc_acc (u64 scratch)
//   [8..15]   crc_off (u64 scratch)
//   [16..23]  val_err (u64 scratch)
//   [24..31]  val_count (u64 scratch)
//   [32..39]  lk_hash (u64 scratch)
//   [40..47]  lk_min_v (u64 scratch)
//   [48..55]  lk_max_v (u64 scratch)
//   [56..63]  lk_found (u64 scratch, -1 if none)
//   [64..71]  lk_count (u64 scratch)
//   [256..279] PKI1 24-byte header:
//     [0..3]   magic "PKI1" (0x50, 0x4B, 0x49, 0x31)
//     [4..5]   version u16 LE (1)
//     [6..7]   flags u16 LE (must be 0)
//     [8..11]  entry_count u32 LE (0..4096)
//     [12..15] reserved u32 LE (must be 0)
//     [16..19] table_crc32 u32 LE (IEEE CRC-32 over entry records)
//     [20..23] header_crc32 u32 LE (IEEE CRC-32 over header bytes [0..20))
//   [280..]   PKI1 entry records (32 bytes each):
//     [0..7]   name_hash u64 LE
//     [8..9]   ver_major u16 LE
//     [10..11] ver_minor u16 LE
//     [12..13] ver_patch u16 LE
//     [14..15] entry_flags u16 LE (low 2 bits allowed)
//     [16..19] bundle_off u32 LE
//     [20..23] bundle_len u32 LE
//     [24..27] reserved u32 LE (must be 0)
//     [28..31] entry_crc32 u32 LE (IEEE CRC-32 over entry bytes [0..28))

/// Sequences an effect expression before returning v.
fn pki1_sq(v:int, e:int) -> int = e >= 0 ? v : v;

/// Returns the wire base offset inside the caller buffer (256).
fn pki1_base() -> int = 256;

/// Returns the fixed header size in bytes (24).
fn pki1_hdr_size() -> int = 24;

/// Returns the fixed entry record size in bytes (32).
fn pki1_entry_size() -> int = 32;

/// Reads an unsigned 16-bit little-endian integer from b at byte offset off.
effect(mmap) fn pki1_get_u16_le(b:int, off:int) -> int =
  buf_byte(b, off) + (buf_byte(b, off + 1) << 8);

/// Writes an unsigned 16-bit little-endian integer v into b at byte offset off.
effect(mmap) fn pki1_set_u16_le(b:int, off:int, v:int) -> int =
  pki1_sq(buf_set_byte(b, off, v & 255), buf_set_byte(b, off + 1, (v >> 8) & 255));

/// Reads an unsigned 32-bit little-endian integer from b at byte offset off.
effect(mmap) fn pki1_get_u32_le(b:int, off:int) -> int =
  buf_byte(b, off)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24);

/// Writes an unsigned 32-bit little-endian integer v into b at byte offset off.
effect(mmap) fn pki1_set_u32_le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  buf_set_byte(b, off + 3, (v >> 24) & 255);

/// Reads an unsigned 64-bit little-endian integer from b at byte offset off.
effect(mmap) fn pki1_get_u64_le(b:int, off:int) -> int =
  pki1_get_u32_le(b, off) + (pki1_get_u32_le(b, off + 4) << 32);

/// Writes an unsigned 64-bit little-endian integer v into b at byte offset off.
effect(mmap) fn pki1_set_u64_le(b:int, off:int, v:int) -> int =
  let _0 = pki1_set_u32_le(b, off, v & 4294967295) in
  pki1_set_u32_le(b, off + 4, (v >> 32) & 4294967295);

/// Performs one reflected IEEE CRC-32 bit transition.
fn pki1_crc_bit(crc:int) -> int =
  (crc & 1) != 0 ? ((crc >> 1) ^ 3988292384) : (crc >> 1);

/// Mixes one byte into a reflected IEEE CRC-32 accumulator.
fn pki1_crc_byte(crc:int, val:int) -> int =
  let x = (crc ^ (val & 255)) & 4294967295 in
  let c1 = pki1_crc_bit(x) in
  let c2 = pki1_crc_bit(c1) in
  let c3 = pki1_crc_bit(c2) in
  let c4 = pki1_crc_bit(c3) in
  let c5 = pki1_crc_bit(c4) in
  let c6 = pki1_crc_bit(c5) in
  let c7 = pki1_crc_bit(c6) in
  pki1_crc_bit(c7) & 4294967295;

/// Performs one iterate() CRC-32 byte step using scratch offsets 0 (crc) and 8 (off).
effect(mmap) fn pki1_crc_step(b:int, i:int) -> int =
  let off = buf_u64(b, 8) in
  let crc = buf_u64(b, 0) in
  let ncrc = pki1_crc_byte(crc, buf_byte(b, off + i)) in
  pki1_sq(b, buf_set_u64(b, 0, ncrc));

/// Computes standard IEEE CRC-32 over b[off..off+n) using iterate().
effect(mmap) fn pki1_crc32(b:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  let _0 = buf_set_u64(b, 0, 4294967295) in
  let _1 = buf_set_u64(b, 8, off) in
  let b1 = iterate(pki1_crc_step, n, b) in
  (buf_u64(b1, 0) ^ 4294967295) & 4294967295;

/// Packs (major, minor, patch) u16 semver fields into a single monotonic integer key.
fn pki1_pack_ver(maj:int, min:int, pat:int) -> int =
  ((maj & 65535) << 32) + ((min & 65535) << 16) + (pat & 65535);

/// Encodes a 32-byte PKI1 entry record at index idx; returns 0 on ok or negative error code.
effect(mmap) fn pki1_encode_entry(b:int, idx:int, name_hash:int, ver_pack:int, off_len:int, flags:int) -> int =
  idx < 0 || idx >= 4096 ? -1 :
  (flags < 0 || (flags & 65532) != 0 ? -2 :
  let base = 280 + idx * 32 in
  let maj = (ver_pack >> 32) & 65535 in
  let min = (ver_pack >> 16) & 65535 in
  let pat = ver_pack & 65535 in
  let boff = (off_len >> 32) & 4294967295 in
  let blen = off_len & 4294967295 in
  let _0 = pki1_set_u64_le(b, base, name_hash) in
  let _1 = pki1_set_u16_le(b, base + 8, maj) in
  let _2 = pki1_set_u16_le(b, base + 10, min) in
  let _3 = pki1_set_u16_le(b, base + 12, pat) in
  let _4 = pki1_set_u16_le(b, base + 14, flags & 3) in
  let _5 = pki1_set_u32_le(b, base + 16, boff) in
  let _6 = pki1_set_u32_le(b, base + 20, blen) in
  let _7 = pki1_set_u32_le(b, base + 24, 0) in
  let ecrc = pki1_crc32(b, base, 28) in
  let _8 = pki1_set_u32_le(b, base + 28, ecrc) in
  0);

/// Validates a single 32-byte entry record at index idx; returns 0 on ok or error code 1..4.
effect(mmap) fn pki1_validate_entry(b:int, idx:int, count:int) -> int =
  idx < 0 || idx >= count ? 1 :
  let base = 280 + idx * 32 in
  ((pki1_get_u16_le(b, base + 14) & 65532) != 0 ? 2 :
  (pki1_get_u32_le(b, base + 24) != 0 ? 3 :
  (pki1_get_u32_le(b, base + 28) != pki1_crc32(b, base, 28) ? 4 : 0)));

/// Reads the packed (major, minor, patch) version integer from entry idx.
effect(mmap) fn pki1_entry_ver_pack(b:int, idx:int) -> int =
  let base = 280 + idx * 32 in
  pki1_pack_ver(pki1_get_u16_le(b, base + 8), pki1_get_u16_le(b, base + 10), pki1_get_u16_le(b, base + 12));

/// Reads the 64-bit name hash from entry idx.
effect(mmap) fn pki1_entry_name_hash(b:int, idx:int) -> int =
  pki1_get_u64_le(b, 280 + idx * 32);

/// Writes the 4-byte ASCII magic signature PKI1 at wire offset 256.
effect(mmap) fn pki1_write_magic(b:int) -> int =
  let _0 = buf_set_byte(b, 256, 80) in
  let _1 = buf_set_byte(b, 257, 75) in
  let _2 = buf_set_byte(b, 258, 73) in
  buf_set_byte(b, 259, 49);

/// Returns 1 if the wire header at offset 256 starts with PKI1, else 0.
effect(mmap) fn pki1_check_magic(b:int) -> int =
  buf_byte(b, 256) != 80 ? 0 :
  (buf_byte(b, 257) != 75 ? 0 :
  (buf_byte(b, 258) != 73 ? 0 :
  (buf_byte(b, 259) != 49 ? 0 : 1)));

/// Finalizes the 24-byte PKI1 header over count encoded entries; returns 0 or negative error.
effect(mmap) fn pki1_encode_header(b:int, cap:int, count:int) -> int =
  count < 0 || count > 4096 ? -1 :
  (cap < (280 + count * 32) ? -2 :
  let _0 = pki1_write_magic(b) in
  let _1 = pki1_set_u16_le(b, 260, 1) in
  let _2 = pki1_set_u16_le(b, 262, 0) in
  let _3 = pki1_set_u32_le(b, 264, count) in
  let _4 = pki1_set_u32_le(b, 268, 0) in
  let tcrc = pki1_crc32(b, 280, count * 32) in
  let _5 = pki1_set_u32_le(b, 272, tcrc) in
  let hcrc = pki1_crc32(b, 256, 20) in
  let _6 = pki1_set_u32_le(b, 276, hcrc) in
  0);

/// Performs one iterate() validation step across entries using scratch offsets 16 and 24.
effect(mmap) fn pki1_val_step(b:int, idx:int) -> int =
  let cur = buf_u64(b, 16) in
  cur != 0 ? b :
  let rc = pki1_validate_entry(b, idx, buf_u64(b, 24)) in
  rc != 0 ? pki1_sq(b, buf_set_u64(b, 16, 10 + rc)) : b;

/// Validates a full PKI1 index buffer (header, table CRC, and every entry CRC); 0 on ok.
effect(mmap) fn pki1_validate(b:int, total_len:int) -> int =
  total_len < 24 ? 1 :
  (pki1_check_magic(b) == 0 ? 2 :
  (pki1_get_u16_le(b, 260) != 1 ? 3 :
  (pki1_get_u16_le(b, 262) != 0 ? 4 :
  (pki1_get_u32_le(b, 268) != 0 ? 5 :
  let count = pki1_get_u32_le(b, 264) in
  (count < 0 || count > 4096 ? 6 :
  ((24 + count * 32) != total_len ? 7 :
  (pki1_get_u32_le(b, 276) != pki1_crc32(b, 256, 20) ? 8 :
  (pki1_get_u32_le(b, 272) != pki1_crc32(b, 280, count * 32) ? 9 :
  let _0 = buf_set_u64(b, 16, 0) in
  let _1 = buf_set_u64(b, 24, count) in
  let b1 = iterate(pki1_val_step, count, b) in
  buf_u64(b1, 16)))))))));

/// Performs one iterate() lookup step using scratch offsets 32, 40, 48, 56.
effect(mmap) fn pki1_lookup_step(b:int, idx:int) -> int =
  buf_u64(b, 56) != 999999 ? b :
  let h = pki1_entry_name_hash(b, idx) in
  let v = pki1_entry_ver_pack(b, idx) in
  let want = buf_u64(b, 32) in
  let lo = buf_u64(b, 40) in
  let hi = buf_u64(b, 48) in
  (h == want && v >= lo && v <= hi) ? pki1_sq(b, buf_set_u64(b, 56, idx)) : b;

/// Looks up the first entry matching name_hash and packed semver range [min_v..max_v], or -1.
effect(mmap) fn pki1_lookup_range(b:int, count:int, name_hash:int, min_v:int, max_v:int) -> int =
  count <= 0 || min_v > max_v ? -1 :
  let _0 = buf_set_u64(b, 32, name_hash) in
  let _1 = buf_set_u64(b, 40, min_v) in
  let _2 = buf_set_u64(b, 48, max_v) in
  let _3 = buf_set_u64(b, 56, 999999) in
  let b1 = iterate(pki1_lookup_step, count, b) in
  let res = buf_u64(b1, 56) in
  res == 999999 ? -1 : res;
