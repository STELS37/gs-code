// Deterministic compact diagnostic record codec, validator & formatter (dfm1_*).
// Pure-GS zero-libc strict W^X implementation using iterate() (zero recursion, zero heap).
//
// 24-byte DFM1 record layout (little-endian):
//   [0..3]   magic "DFM1" (0x44, 0x46, 0x4D, 0x31)
//   [4]      severity u8 (1=NOTE, 2=WARN, 3=ERROR, 4=FATAL)
//   [5]      reserved u8 (must be 0)
//   [6..7]   err_code u16 LE
//   [8..11]  file_id u32 LE
//   [12..15] line u32 LE (>= 1)
//   [16..17] col u16 LE (>= 1)
//   [18..19] span_len u16 LE
//   [20..21] hint_id u16 LE
//   [22..23] chk16 u16 LE (rolling checksum over bytes 0..21)
// Scratch offsets in caller buffer b:
//   [0..7] chk_acc, [8..15] chk_base, [16..23] fmt_pos, [24..31] fmt_val, [32..39] fmt_div

/// Sequences an effect expression before returning v.
fn dfm1_sq(v:int, e:int) -> int = e >= 0 ? v : v;

/// Returns the fixed DFM1 wire record size in bytes (24).
fn dfm1_rec_size() -> int = 24;

/// Returns the ASCII severity prefix byte for severity 1..4 (N/W/E/F), else '?'.
fn dfm1_sev_char(sev:int) -> int =
  sev == 1 ? 78 : (sev == 2 ? 87 : (sev == 3 ? 69 : (sev == 4 ? 70 : 63)));

/// Reads an unsigned 16-bit little-endian integer from b at byte offset off.
effect(mmap) fn dfm1_get_u16(b:int, off:int) -> int =
  buf_byte(b, off) + (buf_byte(b, off + 1) << 8);

/// Writes an unsigned 16-bit little-endian integer v into b at byte offset off.
effect(mmap) fn dfm1_set_u16(b:int, off:int, v:int) -> int =
  dfm1_sq(buf_set_byte(b, off, v & 255), buf_set_byte(b, off + 1, (v >> 8) & 255));

/// Reads an unsigned 32-bit little-endian integer from b at byte offset off.
effect(mmap) fn dfm1_get_u32(b:int, off:int) -> int =
  buf_byte(b, off)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24);

/// Writes an unsigned 32-bit little-endian integer v into b at byte offset off.
effect(mmap) fn dfm1_set_u32(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  buf_set_byte(b, off + 3, (v >> 24) & 255);

/// Performs one rolling 16-bit checksum byte step using scratch offsets 0 and 8.
effect(mmap) fn dfm1_chk_step(b:int, i:int) -> int =
  let base = buf_u64(b, 8) in
  let acc = buf_u64(b, 0) in
  let nacc = (acc * 31 + buf_byte(b, base + i)) & 65535 in
  dfm1_sq(b, buf_set_u64(b, 0, nacc));

/// Computes the deterministic 16-bit rolling checksum over b[off..off+22).
effect(mmap) fn dfm1_chk16(b:int, off:int) -> int =
  let _0 = buf_set_u64(b, 0, 5381) in
  let _1 = buf_set_u64(b, 8, off) in
  let b1 = iterate(dfm1_chk_step, 22, b) in
  buf_u64(b1, 0) & 65535;

/// Writes the 4-byte ASCII magic signature DFM1 at byte offset off.
effect(mmap) fn dfm1_write_magic(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off, 68) in
  let _1 = buf_set_byte(b, off + 1, 70) in
  let _2 = buf_set_byte(b, off + 2, 77) in
  buf_set_byte(b, off + 3, 49);

/// Returns 1 if b[off..off+4) matches magic DFM1, else 0.
effect(mmap) fn dfm1_check_magic(b:int, off:int) -> int =
  buf_byte(b, off) != 68 ? 0 :
  (buf_byte(b, off + 1) != 70 ? 0 :
  (buf_byte(b, off + 2) != 77 ? 0 :
  (buf_byte(b, off + 3) != 49 ? 0 : 1)));

/// Packs (sev, err_code, file_id) into a single integer key for 6-arg encode.
fn dfm1_pack_meta(sev:int, err_code:int, file_id:int) -> int =
  ((sev & 255) << 48) + ((err_code & 65535) << 32) + (file_id & 4294967295);

/// Packs (col, span_len, hint_id) into a single integer key for 6-arg encode.
fn dfm1_pack_span(col:int, span_len:int, hint_id:int) -> int =
  ((col & 65535) << 32) + ((span_len & 65535) << 16) + (hint_id & 65535);

/// Encodes a 24-byte DFM1 diagnostic record at rec_off; returns 0 on ok or negative error.
effect(mmap) fn dfm1_encode(b:int, rec_off:int, meta:int, line:int, span:int, cap:int) -> int =
  let sev = (meta >> 48) & 255 in
  let code = (meta >> 32) & 65535 in
  let fid = meta & 4294967295 in
  let col = (span >> 32) & 65535 in
  let slen = (span >> 16) & 65535 in
  let hint = span & 65535 in
  cap < (rec_off + 24) ? -1 :
  (sev < 1 || sev > 4 ? -2 :
  (line < 1 || col < 1 ? -3 :
  let _0 = dfm1_write_magic(b, rec_off) in
  let _1 = buf_set_byte(b, rec_off + 4, sev) in
  let _2 = buf_set_byte(b, rec_off + 5, 0) in
  let _3 = dfm1_set_u16(b, rec_off + 6, code) in
  let _4 = dfm1_set_u32(b, rec_off + 8, fid) in
  let _5 = dfm1_set_u32(b, rec_off + 12, line) in
  let _6 = dfm1_set_u16(b, rec_off + 16, col) in
  let _7 = dfm1_set_u16(b, rec_off + 18, slen) in
  let _8 = dfm1_set_u16(b, rec_off + 20, hint) in
  let c = dfm1_chk16(b, rec_off) in
  let _9 = dfm1_set_u16(b, rec_off + 22, c) in
  0));

/// Validates a 24-byte DFM1 diagnostic record at rec_off; returns 0 on ok or error code 1..6.
effect(mmap) fn dfm1_validate(b:int, rec_off:int, total_len:int) -> int =
  total_len < (rec_off + 24) ? 1 :
  (dfm1_check_magic(b, rec_off) == 0 ? 2 :
  (buf_byte(b, rec_off + 5) != 0 ? 3 :
  let sev = buf_byte(b, rec_off + 4) in
  (sev < 1 || sev > 4 ? 4 :
  (dfm1_get_u32(b, rec_off + 12) < 1 || dfm1_get_u16(b, rec_off + 16) < 1 ? 5 :
  (dfm1_get_u16(b, rec_off + 22) != dfm1_chk16(b, rec_off) ? 6 : 0)))));

/// Emits one ASCII byte at scratch cursor fmt_pos (offset 16) and advances it.
effect(mmap) fn dfm1_emit_ch(b:int, ch:int) -> int =
  let p = buf_u64(b, 16) in
  let _0 = buf_set_byte(b, p, ch) in
  dfm1_sq(b, buf_set_u64(b, 16, p + 1));

/// Emits one decimal digit at fixed divisor fmt_div (offset 32) from fmt_val (offset 24).
effect(mmap) fn dfm1_emit_d4_step(b:int, i:int) -> int =
  let v = buf_u64(b, 24) in
  let d = buf_u64(b, 32) in
  let dig = (v / d) % 10 in
  let _0 = dfm1_emit_ch(b, 48 + dig) in
  dfm1_sq(b, buf_set_u64(b, 32, d / 10));

/// Emits a zero-padded 4-digit decimal number at the format cursor.
effect(mmap) fn dfm1_emit_u4(b:int, val:int) -> int =
  let _0 = buf_set_u64(b, 24, val % 10000) in
  let _1 = buf_set_u64(b, 32, 1000) in
  iterate(dfm1_emit_d4_step, 4, b);

/// Formats a validated DFM1 record into compact 33-byte ASCII at out_off; returns length or <0.
effect(mmap) fn dfm1_format(b:int, rec_off:int, out_off:int, cap:int) -> int =
  dfm1_validate(b, rec_off, cap) != 0 ? -1 :
  (cap < (out_off + 33) ? -2 :
  let _0 = buf_set_u64(b, 16, out_off) in
  let _1 = dfm1_emit_ch(b, dfm1_sev_char(buf_byte(b, rec_off + 4))) in
  let _2 = dfm1_emit_u4(b, dfm1_get_u16(b, rec_off + 6)) in
  let _3 = dfm1_emit_ch(b, 32) in
  let _4 = dfm1_emit_ch(b, 102) in
  let _5 = dfm1_emit_ch(b, 61) in
  let _6 = dfm1_emit_u4(b, dfm1_get_u32(b, rec_off + 8)) in
  let _7 = dfm1_emit_ch(b, 32) in
  let _8 = dfm1_emit_ch(b, 76) in
  let _9 = dfm1_emit_ch(b, 61) in
  let _10 = dfm1_emit_u4(b, dfm1_get_u32(b, rec_off + 12)) in
  let _11 = dfm1_emit_ch(b, 32) in
  let _12 = dfm1_emit_ch(b, 67) in
  let _13 = dfm1_emit_ch(b, 61) in
  let _14 = dfm1_emit_u4(b, dfm1_get_u16(b, rec_off + 16)) in
  let _15 = dfm1_emit_ch(b, 32) in
  let _16 = dfm1_emit_ch(b, 43) in
  let _17 = dfm1_emit_u4(b, dfm1_get_u16(b, rec_off + 18)) in
  let _18 = dfm1_emit_ch(b, 10) in
  buf_u64(b, 16) - out_off);
