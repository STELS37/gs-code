// std/tar_ustar_wire.gs — Pure-GS zero-libc POSIX ustar header codec, checksum validator, and bounded scanner.

/// Zeroes one byte at b[off + idx] during block clearing.
effect(mmap)
fn tuw1_zero_step(acc:int, idx:int, b:int, off:int) -> int =
  let _w = buf_set_byte(b, off + idx, 0) in
  acc;

/// Zeroes a 512-byte POSIX ustar block at b[off..off+512).
effect(mmap)
fn tuw1_zero_block(b:int, off:int) -> int =
  iterate(tuw1_zero_step, 512, 0, b, off);

/// Writes one octal digit right-to-left into b[off + width - 2 - idx].
effect(mmap)
fn tuw1_oct_write_step(val:int, idx:int, b:int, off:int, width:int) -> int =
  let pos = off + width - 2 - idx in
  let _w = buf_set_byte(b, pos, 48 + (val & 7)) in
  val >> 3;

/// Encodes non-negative val as NUL-terminated octal ASCII of width bytes.
effect(mmap)
fn tuw1_oct_write(b:int, off:int, width:int, val:int) -> int =
  width < 2 ? (0 - 1) :
  val < 0 ? (0 - 1) :
  let rem = iterate(tuw1_oct_write_step, width - 1, val, b, off, width) in
  let _z = buf_set_byte(b, off + width - 1, 0) in
  rem != 0 ? (0 - 1) : 0;

/// Parses one byte of a POSIX octal field (bits 60..61: 0=active, 1=done, 2=err).
effect(mmap)
fn tuw1_oct_parse_step(st:int, idx:int, b:int, off:int) -> int =
  let flg = (st >> 60) & 3 in
  flg != 0 ? st :
  let acc = st & 1152921504606846975 in
  let ch = buf_byte(b, off + idx) & 255 in
  ch == 0 ? ((1 << 60) | acc) :
  ch == 32 ? (acc == 0 ? 0 : ((1 << 60) | acc)) :
  (ch >= 48 && ch <= 55) ? ((acc << 3) | (ch - 48)) :
  (2 << 60);

/// Parses a POSIX octal integer field at b[off..off+width); returns -1 on error.
effect(mmap)
fn tuw1_oct_parse(b:int, off:int, width:int) -> int =
  width <= 0 ? (0 - 1) :
  let st = iterate(tuw1_oct_parse_step, width, 0, b, off) in
  ((st >> 60) & 3) == 2 ? (0 - 1) : (st & 1152921504606846975);

/// Accumulates one byte of the 512-byte ustar checksum (treating [148..155] as spaces).
effect(mmap)
fn tuw1_chksum_step(sum:int, idx:int, b:int, off:int) -> int =
  let v = (idx >= 148 && idx < 156) ? 32 : (buf_byte(b, off + idx) & 255) in
  sum + v;

/// Computes the unsigned POSIX ustar header checksum for b[off..off+512).
effect(mmap)
fn tuw1_chksum_calc(b:int, off:int) -> int =
  iterate(tuw1_chksum_step, 512, 0, b, off);

/// Writes the POSIX ustar checksum at b[off+148..off+156) as 6 octal digits, NUL, space.
effect(mmap)
fn tuw1_chksum_write(b:int, off:int) -> int =
  let sum = tuw1_chksum_calc(b, off) in
  let rc = tuw1_oct_write(b, off + 148, 7, sum) in
  let _s = buf_set_byte(b, off + 155, 32) in
  rc;

/// Validates the stored checksum at b[off+148..off+156) against computed sum.
effect(mmap)
fn tuw1_chksum_valid(b:int, off:int) -> int =
  let stored = tuw1_oct_parse(b, off + 148, 8) in
  stored < 0 ? 0 :
  stored == tuw1_chksum_calc(b, off) ? 1 : 0;

/// Writes POSIX ustar magic ("ustar\0") at 257 and version ("00") at 263.
effect(mmap)
fn tuw1_write_magic(b:int, off:int) -> int =
  let _0 = buf_set_byte(b, off + 257, 117) in
  let _1 = buf_set_byte(b, off + 258, 115) in
  let _2 = buf_set_byte(b, off + 259, 116) in
  let _3 = buf_set_byte(b, off + 260, 97) in
  let _4 = buf_set_byte(b, off + 261, 114) in
  let _5 = buf_set_byte(b, off + 262, 0) in
  let _6 = buf_set_byte(b, off + 263, 48) in
  let _7 = buf_set_byte(b, off + 264, 48) in
  0;

/// Checks that b[off+257..off+265) equals POSIX "ustar\000".
effect(mmap)
fn tuw1_magic_valid(b:int, off:int) -> int =
  (buf_byte(b, off + 257) & 255) != 117 ? 0 :
  (buf_byte(b, off + 258) & 255) != 115 ? 0 :
  (buf_byte(b, off + 259) & 255) != 116 ? 0 :
  (buf_byte(b, off + 260) & 255) != 97 ? 0 :
  (buf_byte(b, off + 261) & 255) != 114 ? 0 :
  (buf_byte(b, off + 262) & 255) != 0 ? 0 :
  (buf_byte(b, off + 263) & 255) != 48 ? 0 :
  (buf_byte(b, off + 264) & 255) != 48 ? 0 : 1;

/// Finalizes a ustar header block after caller writes name bytes at b[off..).
effect(mmap)
fn tuw1_finalize_header(b:int, off:int, mode:int, size:int, typeflag:int) -> int =
  mode < 0 ? (0 - 1) :
  size < 0 ? (0 - 1) :
  let _m = tuw1_oct_write(b, off + 100, 8, mode) in
  let _u = tuw1_oct_write(b, off + 108, 8, 0) in
  let _g = tuw1_oct_write(b, off + 116, 8, 0) in
  let _s = tuw1_oct_write(b, off + 124, 12, size) in
  let _t = tuw1_oct_write(b, off + 136, 12, 0) in
  let _f = buf_set_byte(b, off + 156, typeflag) in
  let _x = tuw1_write_magic(b, off) in
  tuw1_chksum_write(b, off);

/// Tests one byte of a 512-byte block for non-zero value.
effect(mmap)
fn tuw1_nz_step(nz:int, idx:int, b:int, off:int) -> int =
  (buf_byte(b, off + idx) & 255) != 0 ? 1 : nz;

/// Returns 1 if the 512-byte block at b[off..off+512) is all zeroes (EOF marker).
effect(mmap)
fn tuw1_is_zero_block(b:int, off:int) -> int =
  iterate(tuw1_nz_step, 512, 0, b, off) == 0 ? 1 : 0;

/// Returns the number of 512-byte data blocks needed for size bytes.
fn tuw1_data_blocks(size:int) -> int =
  size <= 0 ? 0 : ((size + 511) >> 9);

/// Validates header at cur_off and returns next 512-aligned offset, negative on error, or total_len on EOF.
effect(mmap)
fn tuw1_next_entry_off(b:int, cur_off:int, total_len:int) -> int =
  cur_off < 0 ? (0 - 1) :
  (cur_off + 512) > total_len ? (0 - 1) :
  tuw1_is_zero_block(b, cur_off) == 1 ? total_len :
  tuw1_magic_valid(b, cur_off) == 0 ? (0 - 2) :
  tuw1_chksum_valid(b, cur_off) == 0 ? (0 - 3) :
  let sz = tuw1_oct_parse(b, cur_off + 124, 12) in
  sz < 0 ? (0 - 4) :
  let nxt = cur_off + 512 + (tuw1_data_blocks(sz) << 9) in
  nxt < (cur_off + 512) ? (0 - 5) :
  nxt > total_len ? (0 - 5) : nxt;

/// Advances one archive scan step using packed state (high32: count, low32: offset).
effect(mmap)
fn tuw1_scan_step(st:int, idx:int, b:int, total_len:int) -> int =
  st < 0 ? st :
  let off = st & 4294967295 in
  let cnt = st >> 32 in
  off >= total_len ? st :
  let nxt = tuw1_next_entry_off(b, off, total_len) in
  nxt < 0 ? nxt :
  (nxt == total_len && tuw1_is_zero_block(b, off) == 1) ? ((cnt << 32) | total_len) :
  (((cnt + 1) << 32) | nxt);

/// Scans a bounded ustar archive buffer and returns entry count (>=0) or negative error code.
effect(mmap)
fn tuw1_scan_entries(b:int, total_len:int, max_entries:int) -> int =
  total_len < 0 ? (0 - 1) :
  max_entries <= 0 ? (0 - 1) :
  let st = iterate(tuw1_scan_step, max_entries, 0, b, total_len) in
  st < 0 ? st : (st >> 32);
