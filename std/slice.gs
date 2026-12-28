// std/slice.gs — Canonical Contour 4 Byte-Slice {ptr, len} & Byte-Buffer helpers.
// Pure-GS zero-libc; zero symbol collisions with std/arena.gs (all prefixed bslice_*).
// Typed effects: effect(mmap) for byte-buffer memory access, pure arithmetic for bounds checks.
//
// Layout of a ByteSlice header (16 bytes):
//   off+0: u64 ptr (base pointer)
//   off+8: u64 len (byte length)
//
// Fail-closed error codes for checked APIs (raw byte helpers have separate result
// contracts and require caller-provided valid regions):
//   0   = OK
//   401 = negative offset or length
//   402 = out-of-bounds access (off + len > cap)
//   403 = invalid alignment or capacity

// ---- Pure bounds & view math (no effects) ----
/// Return byte size of slice header descriptor.
effect(pure) fn bslice_hdr_size() -> int = 16;

/// Return 1 if [off, off+len) fits within buffer capacity.
effect(pure) fn bslice_in_bounds(off:int, len:int, cap:int) -> int =
  (off < 0 || len < 0 || cap < 0) ? 0 :
  (off > cap) ? 0 :
  (len > (cap - off)) ? 0 : 1;

/// Clamp requested slice length to remaining buffer capacity.
effect(pure) fn bslice_clamp_len(off:int, want:int, cap:int) -> int =
  (off < 0 || want <= 0 || cap <= off) ? 0 :
  let rem = cap - off in
  (want <= rem) ? want : rem;

/// Validate slice offset and length against buffer capacity.
effect(pure) fn bslice_check_range(off:int, len:int, cap:int) -> int =
  (off < 0 || len < 0) ? 401 :
  (off > cap || len > (cap - off)) ? 402 : 0;

// ---- Typed-effect byte access ----
/// Read unsigned byte from slice buffer at offset.
effect(mmap) fn bslice_u8(buf:int, off:int) -> int = buf_byte(buf, off) & 255;
/// Write unsigned byte into slice buffer at offset.
effect(mmap) fn bslice_set_u8(buf:int, off:int, v:int) -> int = buf_set_byte(buf, off, v & 255);

effect(mmap)
/// [slice] bslice get u16 le. Params: (buf, off). Returns: int (negative/non-zero signals contract error).
fn bslice_get_u16_le(buf:int, off:int) -> int =
  (buf_byte(buf, off) & 255) | ((buf_byte(buf, off + 1) & 255) << 8);

effect(mmap)
/// [slice] bslice put u16 le. Params: (buf, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_put_u16_le(buf:int, off:int, v:int) -> int =
  let _0 = bslice_set_u8(buf, off, v & 255) in
  let _1 = bslice_set_u8(buf, off + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
/// [slice] bslice get u32 le. Params: (buf, off). Returns: int (negative/non-zero signals contract error).
fn bslice_get_u32_le(buf:int, off:int) -> int =
  buf_byte(buf, off) |
  (buf_byte(buf, off + 1) << 8) |
  (buf_byte(buf, off + 2) << 16) |
  (buf_byte(buf, off + 3) << 24);

effect(mmap)
/// [slice] bslice put u32 le. Params: (buf, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_put_u32_le(buf:int, off:int, v:int) -> int =
  let _0 = bslice_put_u16_le(buf, off, v & 65535) in
  let _1 = bslice_put_u16_le(buf, off + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
/// [slice] bslice get u64 le. Params: (buf, off). Returns: int (negative/non-zero signals contract error).
fn bslice_get_u64_le(buf:int, off:int) -> int =
  bslice_get_u32_le(buf, off) | (bslice_get_u32_le(buf, off + 4) << 32);

effect(mmap)
/// [slice] bslice put u64 le. Params: (buf, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_put_u64_le(buf:int, off:int, v:int) -> int =
  let _0 = bslice_put_u32_le(buf, off, v & 4294967295) in
  let _1 = bslice_put_u32_le(buf, off + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
/// [slice] bslice put u16 be. Params: (buf, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_put_u16_be(buf:int, off:int, v:int) -> int =
  let _0 = bslice_set_u8(buf, off, (v >> 8) & 255) in
  let _1 = bslice_set_u8(buf, off + 1, v & 255) in
  (_0 + _1) & 0;

effect(mmap)
/// [slice] bslice put u32 be. Params: (buf, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_put_u32_be(buf:int, off:int, v:int) -> int =
  let _0 = bslice_put_u16_be(buf, off, (v >> 16) & 65535) in
  let _1 = bslice_put_u16_be(buf, off + 2, v & 65535) in
  (_0 + _1) & 0;

// ---- ByteSlice header pack/unpack & zero-copy subslice ----
effect(mmap)
/// [slice] bslice pack. Params: (hdr, ptr, len). Returns: int (negative/non-zero signals contract error).
fn bslice_pack(hdr:int, ptr:int, len:int) -> int =
  let _0 = bslice_put_u64_le(hdr, 0, ptr) in
  let _1 = bslice_put_u64_le(hdr, 8, len) in
  hdr + ((_0 + _1) & 0);

/// Return backing buffer pointer from slice header.
effect(mmap) fn bslice_ptr(hdr:int) -> int = bslice_get_u64_le(hdr, 0);
/// Return byte length from slice header.
effect(mmap) fn bslice_len(hdr:int) -> int = bslice_get_u64_le(hdr, 8);

effect(mmap)
/// [slice] bslice sub. Params: (out_hdr, ptr, total_len, off, sub_len). Returns: int (negative/non-zero signals contract error).
fn bslice_sub(out_hdr:int, ptr:int, total_len:int, off:int, sub_len:int) -> int =
  let rc = bslice_check_range(off, sub_len, total_len) in
  rc != 0 ? rc :
  let _w = bslice_pack(out_hdr, ptr + off, sub_len) in
  (_w & 0);

// ---- Zero-libc bulk copy, fill, equality & FNV-1a parity hash ----
effect(mmap)
/// [slice] bslice fill s. Params: (dst, i, val). Returns: int (negative/non-zero signals contract error).
fn bslice_fill_s(dst:int, i:int, val:int) -> int =
  let _w = bslice_set_u8(dst, i, val) in dst + (_w & 0);

effect(mmap)
/// [slice] bslice fill. Params: (dst, off, n, val). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// [slice] bslice fill u64 s. Params: (dst, i, w). Returns: int (dst pointer for chaining).
fn bslice_fill_u64_s(dst:int, i:int, w:int) -> int =
  let _w = buf_set_u64(dst, i << 3, w) in dst + (_w & 0);

effect(mmap)
/// [slice] bslice fill. Params: (dst, off, n, val). Returns: int (0 on OK).
fn bslice_fill(dst:int, off:int, n:int, val:int) -> int =
  n <= 0 ? 0 :
  let dp = dst + off in
  let b8 = val & 255 in
  let nw = n >> 3 in
  let rem = n & 7 in
  let _w = nw > 0 ? iterate(bslice_fill_u64_s, nw, dp, b8 * 72340172838076673) : 0 in
  let base = nw << 3 in
  let _t = rem > 0 ? iterate(bslice_fill_s, rem, dp + base, b8) : 0 in
  (_w + _t) & 0;

effect(mmap)
/// [slice] bslice fill n. Params: (dst, off, n, val). Returns: int (0 on OK).
fn bslice_fill_n(dst:int, off:int, n:int, val:int) -> int =
  bslice_fill(dst, off, n, val);

effect(mmap)
/// [slice] bslice copy s. Params: (dst, i, src). Returns: int (negative/non-zero signals contract error).
fn bslice_copy_s(dst:int, i:int, src:int) -> int =
  let _w = bslice_set_u8(dst, i, bslice_u8(src, i)) in dst + (_w & 0);

effect(mmap)
/// [slice] bslice copy u64 s. Params: (dst, i, src). Returns: int (dst pointer for chaining).
fn bslice_copy_u64_s(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let _w = buf_set_u64(dst, o, buf_u64(src, o)) in dst + (_w & 0);

effect(mmap)
/// [slice] bslice copy n. Params: (dst, doff, src, soff, n). Returns: int (negative/non-zero signals contract error).
fn bslice_copy_n(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 :
  let dp = dst + doff in
  let sp = src + soff in
  let nw = n >> 3 in
  let rem = n & 7 in
  let _w = nw > 0 ? iterate(bslice_copy_u64_s, nw, dp, sp) : 0 in
  let base = nw << 3 in
  let _t = rem > 0 ? iterate(bslice_copy_s, rem, dp + base, sp + base) : 0 in
  (_w + _t) & 0;

/// Return 1 when the first n bytes at a+aoff and b+boff are equal, or n <= 0; otherwise return 0.
/// Equality is raw byte equality, not a status code or Unicode equivalence. scr is an unused legacy argument.
/// For n > 0 callers supply valid readable ranges; this helper does not validate offsets or capacity.
effect(mmap) fn bslice_eq_n(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _sc = scr & 0 in
  n <= 0 ? 1 :
  ((bslice_cmp_n(a, aoff, b, boff, n) == 0 ? 1 : 0) + _sc);

// FNV-1a 32-bit hash folded into unsigned u32 (offset=2166136261, prime=16777619)
effect(mmap)
/// [slice] bslice fnv1a s. Params: (h, i, ptr). Returns: int (negative/non-zero signals contract error).
fn bslice_fnv1a_s(h:int, i:int, ptr:int) -> int =
  ((h ^ bslice_u8(ptr, i)) * 16777619) & 4294967295;

effect(mmap)
/// [slice] bslice fnv1a. Params: (buf, off, n). Returns: int (negative/non-zero signals contract error).
fn bslice_fnv1a(buf:int, off:int, n:int) -> int =
  n <= 0 ? 2166136261 : iterate(bslice_fnv1a_s, n, 2166136261, buf + off);

// ---- Self-test (returns 0 on PASS, distinct fail-closed code on failure) ----
effect(mmap)
/// [slice] bslice selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn bslice_selftest(seed:int) -> int =
  let _sd = seed & 0 in
  let mem = sys_mmap_rw(4096) in
  (mem <= 0) ? 499 :
  let _z = bslice_fill(mem, 0, 256, 0) in
  let _p1 = bslice_put_u16_le(mem + (_z & 0), 0, 4660) in
  let _p2 = bslice_put_u32_le(mem + (_p1 & 0), 4, 305419896) in
  let _p3 = bslice_put_u64_le(mem + (_p2 & 0), 16, 1311768467463790320) in
  let _p4 = bslice_put_u16_be(mem + (_p3 & 0), 24, 4660) in
  let _p5 = bslice_put_u32_be(mem + (_p4 & 0), 28, 305419896) in
  let _c0 = (bslice_get_u16_le(mem + (_p5 & 0), 0) == 4660) ? 0 : 1 in
  let _c1 = (bslice_get_u32_le(mem, 4) == 305419896) ? 0 : 2 in
  let _c2 = (bslice_get_u64_le(mem, 16) == 1311768467463790320) ? 0 : 3 in
  let _c3 = (bslice_u8(mem, 24) == 18 && bslice_u8(mem, 25) == 52) ? 0 : 4 in
  let _c4 = (bslice_u8(mem, 28) == 18 && bslice_u8(mem, 29) == 52 &&
             bslice_u8(mem, 30) == 86 && bslice_u8(mem, 31) == 120) ? 0 : 5 in
  let _cp = bslice_copy_n(mem, 64, mem, 0, 32) in
  let eq = bslice_eq_n(mem + (_cp & 0), 0, mem, 64, 32, mem + 128) in
  let _c5 = (eq == 1) ? 0 : 6 in
  let h1 = bslice_fnv1a(mem, 0, 32) in
  let h2 = bslice_fnv1a(mem, 64, 32) in
  let _c6 = (h1 == h2 && h1 != 0) ? 0 : 7 in
  let rc_ok = bslice_sub(mem + 160, mem, 64, 16, 16) in
  let rc_oob = bslice_sub(mem + 160, mem, 64, 48, 32) in
  let rc_neg = bslice_check_range(0 - 1, 4, 64) in
  let _c7 = (rc_ok == 0 && bslice_ptr(mem + 160) == (mem + 16) && bslice_len(mem + 160) == 16) ? 0 : 8 in
  let _c8 = (rc_oob == 402 && rc_neg == 401 && bslice_clamp_len(50, 30, 64) == 14) ? 0 : 9 in
  let _c9 = (bslice_in_bounds(0, 64, 64) == 1 && bslice_in_bounds(1, 64, 64) == 0) ? 0 : 10 in
  (_c0 != 0) ? _c0 : (_c1 != 0) ? _c1 : (_c2 != 0) ? _c2 :
  (_c3 != 0) ? _c3 : (_c4 != 0) ? _c4 : (_c5 != 0) ? _c5 :
  (_c6 != 0) ? _c6 : (_c7 != 0) ? _c7 : (_c8 != 0) ? _c8 : _c9;

// --- Contour 4: BE symmetry + zero-copy find / split / trim ---
effect(mmap)
/// [slice] bslice get u16 be. Params: (buf, off). Returns: int (negative/non-zero signals contract error).
fn bslice_get_u16_be(buf:int, off:int) -> int =
  ((buf_byte(buf, off) & 255) << 8) | (buf_byte(buf, off + 1) & 255);

effect(mmap)
/// [slice] bslice get u32 be. Params: (buf, off). Returns: int (negative/non-zero signals contract error).
fn bslice_get_u32_be(buf:int, off:int) -> int =
  (buf_byte(buf, off) << 24) | (buf_byte(buf, off + 1) << 16) |
  (buf_byte(buf, off + 2) << 8) | buf_byte(buf, off + 3);

effect(mmap)
/// [slice] bslice get u64 be. Params: (buf, off). Returns: int (negative/non-zero signals contract error).
fn bslice_get_u64_be(buf:int, off:int) -> int =
  (bslice_get_u32_be(buf, off) << 32) | (bslice_get_u32_be(buf, off + 4) & 4294967295);

effect(mmap)
/// [slice] bslice put u64 be. Params: (buf, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_put_u64_be(buf:int, off:int, v:int) -> int =
  let _h = bslice_put_u32_be(buf, off, (v >> 32) & 4294967295) in
  bslice_put_u32_be(buf + (_h & 0), off + 4, v & 4294967295);

// Returns relative index [0, n-1] of first byte == needle, or -1 if absent.
// Packs found index in bits [0..31] and found_flag in bit 32 (no recursion).
effect(mmap)
/// [slice] bslice find u8 s. Params: (acc, i, buf, off_needle). Returns: int (negative/non-zero signals contract error).
fn bslice_find_u8_s(acc:int, i:int, buf:int, off_needle:int) -> int =
  let found = (acc >> 32) & 1 in
  found != 0 ? acc : (
    let off = off_needle & 4294967295 in
    let needle = (off_needle >> 32) & 255 in
    bslice_u8(buf, off + i) == needle ? ((1 << 32) | i) : 0
  );

effect(mmap)
/// [slice] bslice find u8. Params: (buf, off, n, needle). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// [slice] bslice find u8 u64 s. Params: (acc, i, ptr, mask). Returns: int (word offset with found bit 32 or 0).
fn bslice_find_u8_u64_s(acc:int, i:int, ptr:int, mask:int) -> int =
  ((acc >> 32) & 1) != 0 ? acc :
  let o = i << 3 in
  let x = buf_u64(ptr, o) ^ mask in
  let lo = 72340172838076673 in
  let hi = lo << 7 in
  ((x - lo) & (x ^ (0 - 1)) & hi) != 0 ? ((1 << 32) | o) : 0;

effect(mmap)
/// [slice] bslice find u8 r8. Params: (acc, base, end_w, ptr, mask). Returns: int (word offset with bit 32 or 0).
fn bslice_find_u8_r8(acc:int, base:int, end_w:int, ptr:int, mask:int) -> int =
  ((acc >> 32) & 1) != 0 ? acc :
  let a1 = base < end_w ? bslice_find_u8_u64_s(acc, base, ptr, mask) : acc in ((a1 >> 32) & 1) != 0 ? a1 :
  let a2 = base + 1 < end_w ? bslice_find_u8_u64_s(a1, base + 1, ptr, mask) : a1 in ((a2 >> 32) & 1) != 0 ? a2 :
  let a3 = base + 2 < end_w ? bslice_find_u8_u64_s(a2, base + 2, ptr, mask) : a2 in ((a3 >> 32) & 1) != 0 ? a3 :
  let a4 = base + 3 < end_w ? bslice_find_u8_u64_s(a3, base + 3, ptr, mask) : a3 in ((a4 >> 32) & 1) != 0 ? a4 :
  let a5 = base + 4 < end_w ? bslice_find_u8_u64_s(a4, base + 4, ptr, mask) : a4 in ((a5 >> 32) & 1) != 0 ? a5 :
  let a6 = base + 5 < end_w ? bslice_find_u8_u64_s(a5, base + 5, ptr, mask) : a5 in ((a6 >> 32) & 1) != 0 ? a6 :
  let a7 = base + 6 < end_w ? bslice_find_u8_u64_s(a6, base + 6, ptr, mask) : a6 in ((a7 >> 32) & 1) != 0 ? a7 :
  base + 7 < end_w ? bslice_find_u8_u64_s(a7, base + 7, ptr, mask) : a7;

effect(mmap)
/// [slice] bslice find u8 r64. Params: (acc, base, end_w, ptr, mask). Returns: int.
fn bslice_find_u8_r64(acc:int, base:int, end_w:int, ptr:int, mask:int) -> int =
  ((acc >> 32) & 1) != 0 ? acc :
  let a1 = base < end_w ? bslice_find_u8_r8(acc, base, end_w, ptr, mask) : acc in ((a1 >> 32) & 1) != 0 ? a1 :
  let a2 = base + 8 < end_w ? bslice_find_u8_r8(a1, base + 8, end_w, ptr, mask) : a1 in ((a2 >> 32) & 1) != 0 ? a2 :
  let a3 = base + 16 < end_w ? bslice_find_u8_r8(a2, base + 16, end_w, ptr, mask) : a2 in ((a3 >> 32) & 1) != 0 ? a3 :
  let a4 = base + 24 < end_w ? bslice_find_u8_r8(a3, base + 24, end_w, ptr, mask) : a3 in ((a4 >> 32) & 1) != 0 ? a4 :
  let a5 = base + 32 < end_w ? bslice_find_u8_r8(a4, base + 32, end_w, ptr, mask) : a4 in ((a5 >> 32) & 1) != 0 ? a5 :
  let a6 = base + 40 < end_w ? bslice_find_u8_r8(a5, base + 40, end_w, ptr, mask) : a5 in ((a6 >> 32) & 1) != 0 ? a6 :
  let a7 = base + 48 < end_w ? bslice_find_u8_r8(a6, base + 48, end_w, ptr, mask) : a6 in ((a7 >> 32) & 1) != 0 ? a7 :
  base + 56 < end_w ? bslice_find_u8_r8(a7, base + 56, end_w, ptr, mask) : a7;

effect(mmap)
/// [slice] bslice find u8 chunk64. Params: (acc, ci, nw, ptr, mask). Returns: int.
fn bslice_find_u8_chunk64(acc:int, ci:int, nw:int, ptr:int, mask:int) -> int =
  ((acc >> 32) & 1) != 0 ? acc : bslice_find_u8_r64(acc, ci << 6, nw, ptr, mask);

/// Return the zero-based relative index of the FIRST byte equal to (needle & 255) in buf+off, n bytes; -1 if absent.
/// Return -1 without a byte read for off < 0 or n <= 0. NUL and non-ASCII bytes are ordinary byte data.
/// For positive n callers supply a valid readable range; no capacity/pointer validation is performed.
/// Internal match offsets are packed into 32 bits; this is not an arbitrary i64-length search contract.
effect(mmap) fn bslice_find_u8(buf:int, off:int, n:int, needle:int) -> int =
  (off < 0 || n <= 0) ? (0 - 1) :
  let ptr = buf + off in
  let nd = needle & 255 in
  let nw = n >> 3 in
  let rem = n & 7 in
  let wr = nw > 0 ? iterate(bslice_find_u8_chunk64, (nw + 63) >> 6, 0, nw, ptr, nd * 72340172838076673) : 0 in
  ((wr >> 32) & 1) != 0 ? (
    let wo = wr & 4294967295 in
    let br = iterate(bslice_find_u8_s, 8, 0, ptr, (wo & 4294967295) | (nd << 32)) in
    ((br >> 32) & 1) != 0 ? (wo + (br & 4294967295)) : (0 - 1)
  ) : (
    let base = nw << 3 in
    rem > 0 ? (
      let br = iterate(bslice_find_u8_s, rem, 0, ptr, (base & 4294967295) | (nd << 32)) in
      ((br >> 32) & 1) != 0 ? (base + (br & 4294967295)) : (0 - 1)
    ) : (0 - 1)
  );

/// Alias of bslice_find_u8: relative FIRST byte index for (needle & 255), or -1 on miss, negative off, or nonpositive n.
/// Same caller-readable-range and packed 32-bit offset constraints; not a Unicode character search.
effect(mmap) fn bslice_find_byte(buf:int, off:int, n:int, needle:int) -> int =
  bslice_find_u8(buf, off, n, needle);

// Zero-copy byte split on first occurrence of (delim & 255).
// On hit at relative idx, writes left {buf+off, idx} and
// right {buf+off+idx+1, len-idx-1}; the delimiter is excluded from both.
// On miss or rejected shape, neither output header is written.
/// Return 1 on first-byte split, including empty left/right slices; return 0 on miss (including len=0), 401 for off<0 or len<0.
/// Delimiter is masked to eight bits. Only rc1 writes both 16-byte ByteSlice headers, excluding the delimiter.
/// Non-1 results leave both output headers unchanged. Caller supplies valid readable input and disjoint writable headers.
/// Follow bslice_find_u8 packed-offset range and caller source lifetime constraints; this is not a Unicode character split.
effect(mmap) fn bslice_split_first_u8(out_left:int, out_right:int, buf:int, off:int, len:int, delim:int) -> int =
  (off < 0 || len < 0) ? 401 : (
    let idx = bslice_find_u8(buf, off, len, delim) in
    idx < 0 ? 0 : (
      let _l = bslice_pack(out_left, buf + off, idx) in
      let _r = bslice_pack(out_right + (_l & 0), buf + off + idx + 1, len - idx - 1) in
      (_r & 0) + 1
    )
  );

// Zero-copy trim of leading bytes equal to ch.
effect(mmap)
/// [slice] bslice trim s. Params: (acc, i, buf, off_ch). Returns: int (negative/non-zero signals contract error).
fn bslice_trim_s(acc:int, i:int, buf:int, off_ch:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc : (
    let off = off_ch & 4294967295 in
    let ch = (off_ch >> 32) & 255 in
    bslice_u8(buf, off + i) == ch ? (i + 1) : ((1 << 32) | i)
  );

effect(mmap)
/// [slice] bslice trim prefix u8. Params: (out_hdr, buf, off, len, ch). Returns: int (negative/non-zero signals contract error).
fn bslice_trim_prefix_u8(out_hdr:int, buf:int, off:int, len:int, ch:int) -> int =
  (off < 0 || len < 0) ? 401 : (
    let skip = (len == 0 ? 0 : (iterate(bslice_trim_s, len, 0, buf, (off & 4294967295) | ((ch & 255) << 32)) & 4294967295)) in
    let _p = bslice_pack(out_hdr, buf + off + skip, len - skip) in
    (_p & 0)
  );

effect(mmap)
/// [slice] bslice selftest ext. Params: (mem). Returns: int (negative/non-zero signals contract error).
fn bslice_selftest_ext(mem:int) -> int =
  let _p0 = bslice_put_u16_be(mem, 0, 4660) in
  let _p1 = bslice_put_u32_be(mem + (_p0 & 0), 4, 305419896) in
  let _p2 = bslice_put_u64_be(mem + (_p1 & 0), 8, 1311768467463790320) in
  let c0 = bslice_get_u16_be(mem + (_p2 & 0), 0) == 4660 ? 0 : 11 in
  let c1 = bslice_get_u32_be(mem, 4) == 305419896 ? 0 : 12 in
  let c2 = bslice_get_u64_be(mem, 8) == 1311768467463790320 ? 0 : 13 in
  let _s0 = bslice_set_u8(mem, 32, 32) in
  let _s1 = bslice_set_u8(mem + (_s0 & 0), 33, 32) in
  let _s2 = bslice_set_u8(mem + (_s1 & 0), 34, 97) in
  let _s3 = bslice_set_u8(mem + (_s2 & 0), 35, 58) in
  let _s4 = bslice_set_u8(mem + (_s3 & 0), 36, 98) in
  let _s5 = bslice_set_u8(mem + (_s4 & 0), 37, 99) in
  let idx_hit = bslice_find_u8(mem + (_s5 & 0), 32, 6, 58) in
  let idx_miss = bslice_find_u8(mem, 32, 6, 122) in
  let c3 = (idx_hit == 3 && idx_miss == (0 - 1)) ? 0 : 14 in
  let sp_ok = bslice_split_first_u8(mem + 64, mem + 80, mem, 32, 6, 58) in
  let sp_miss = bslice_split_first_u8(mem + 64, mem + 80, mem, 32, 6, 122) in
  let c4 = (sp_ok == 1 && sp_miss == 0 && bslice_ptr(mem + 64) == (mem + 32) && bslice_len(mem + 64) == 3 && bslice_ptr(mem + 80) == (mem + 36) && bslice_len(mem + 80) == 2) ? 0 : 15 in
  let tr_rc = bslice_trim_prefix_u8(mem + 96, mem, 32, 6, 32) in
  let c5 = (tr_rc == 0 && bslice_ptr(mem + 96) == (mem + 34) && bslice_len(mem + 96) == 4) ? 0 : 16 in
  c0 != 0 ? c0 : c1 != 0 ? c1 : c2 != 0 ? c2 : c3 != 0 ? c3 : c4 != 0 ? c4 : c5;

// --- Mission 4.1: bounds-checked ByteSlice read/write/compare wrappers ---
// Returns byte 0..255 on OK, or -401/-402 on negative/OOB offset.
effect(mmap)
/// [slice] bslice read u8. Params: (buf, cap, off). Returns: int (negative/non-zero signals contract error).
fn bslice_read_u8(buf:int, cap:int, off:int) -> int =
  let rc = bslice_check_range(off, 1, cap) in
  (buf <= 0) ? (0 - 401) :
  rc != 0 ? (0 - rc) : bslice_u8(buf, off);

// Returns 0 on OK, or 401/402 on invalid buffer/negative/OOB offset.
effect(mmap)
/// [slice] bslice write u8. Params: (buf, cap, off, v). Returns: int (negative/non-zero signals contract error).
fn bslice_write_u8(buf:int, cap:int, off:int, v:int) -> int =
  let rc = bslice_check_range(off, 1, cap) in
  (buf <= 0) ? 401 :
  rc != 0 ? rc : (bslice_set_u8(buf, off, v & 255) & 0);

// Compares two 16-byte ByteSlice headers {ptr, len}; returns 1 equal, 0 unequal, -401 invalid.
/// Compare two ByteSlice headers for equality, not ordering: return 1 for equal lengths and bytes, 0 otherwise.
/// Return -401 if either header address or scr is nonpositive, or either header length is negative.
/// Positive scr is a legacy requirement; its memory is not accessed. Equal empty headers match.
/// Callers supply valid readable headers and backing byte ranges; this does not validate Unicode.
effect(mmap) fn bslice_cmp_hdr(a_hdr:int, b_hdr:int, scr:int) -> int =
  (a_hdr <= 0 || b_hdr <= 0 || scr <= 0) ? (0 - 401) :
  let alen = bslice_len(a_hdr) in
  let blen = bslice_len(b_hdr) in
  (alen < 0 || blen < 0) ? (0 - 401) :
  alen != blen ? 0 :
  bslice_eq_n(bslice_ptr(a_hdr), 0, bslice_ptr(b_hdr), 0, alen, scr);

// ---- Zero-copy bounded C-string length ----
effect(mmap)
/// [slice] bslice cstr len step. Params: (acc, i, ptr). Returns: int (first NUL index or -1).
fn bslice_cstr_len_step(acc:int, i:int, ptr:int) -> int =
  acc >= 0 ? acc : (buf_byte(ptr, i) == 0 ? i : (0 - 1));

effect(mmap)
/// [slice] bslice cstr len u64 step. Params: (st, _i, ptr, nw). Returns: int (packed found<<32 | widx).
fn bslice_cstr_len_u64_s(st:int, _i:int, ptr:int, nw:int) -> int =
  let stop = st >> 32 in
  let wi = st & 4294967295 in
  (stop != 0 || wi >= nw) ? (wi | (1 << 32)) :
  let w = buf_u64(ptr, wi << 3) in
  let lo = 72340172838076673 in
  let hi = lo << 7 in
  ((w - lo) & (w ^ (0 - 1)) & hi) != 0 ? (wi | (2 << 32)) : (wi + 1);

effect(mmap)
/// [slice] bslice cstr len u64 r8. Params: (st, ptr, nw). Returns: int (packed stop<<32 | widx).
fn bslice_cstr_len_u64_r8(st:int, ptr:int, nw:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = bslice_cstr_len_u64_s(st, 0, ptr, nw) in (s1 >> 32) != 0 ? s1 :
  let s2 = bslice_cstr_len_u64_s(s1, 0, ptr, nw) in (s2 >> 32) != 0 ? s2 :
  let s3 = bslice_cstr_len_u64_s(s2, 0, ptr, nw) in (s3 >> 32) != 0 ? s3 :
  let s4 = bslice_cstr_len_u64_s(s3, 0, ptr, nw) in (s4 >> 32) != 0 ? s4 :
  let s5 = bslice_cstr_len_u64_s(s4, 0, ptr, nw) in (s5 >> 32) != 0 ? s5 :
  let s6 = bslice_cstr_len_u64_s(s5, 0, ptr, nw) in (s6 >> 32) != 0 ? s6 :
  let s7 = bslice_cstr_len_u64_s(s6, 0, ptr, nw) in (s7 >> 32) != 0 ? s7 :
  bslice_cstr_len_u64_s(s7, 0, ptr, nw);

effect(mmap)
/// [slice] bslice cstr len u64 r64. Params: (st, ptr, nw). Returns: int (packed stop<<32 | widx).
fn bslice_cstr_len_u64_r64(st:int, ptr:int, nw:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = bslice_cstr_len_u64_r8(st, ptr, nw) in (s1 >> 32) != 0 ? s1 :
  let s2 = bslice_cstr_len_u64_r8(s1, ptr, nw) in (s2 >> 32) != 0 ? s2 :
  let s3 = bslice_cstr_len_u64_r8(s2, ptr, nw) in (s3 >> 32) != 0 ? s3 :
  let s4 = bslice_cstr_len_u64_r8(s3, ptr, nw) in (s4 >> 32) != 0 ? s4 :
  let s5 = bslice_cstr_len_u64_r8(s4, ptr, nw) in (s5 >> 32) != 0 ? s5 :
  let s6 = bslice_cstr_len_u64_r8(s5, ptr, nw) in (s6 >> 32) != 0 ? s6 :
  let s7 = bslice_cstr_len_u64_r8(s6, ptr, nw) in (s7 >> 32) != 0 ? s7 :
  bslice_cstr_len_u64_r8(s7, ptr, nw);

effect(mmap)
/// [slice] bslice cstr len u64 chunk64. Params: (st, _i, ptr, nw). Returns: int (packed stop<<32 | widx).
fn bslice_cstr_len_u64_chunk64(st:int, _i:int, ptr:int, nw:int) -> int =
  (st >> 32) != 0 ? st : bslice_cstr_len_u64_r64(st, ptr, nw);

effect(mmap)
/// [slice] bslice cstr len. Params: (ptr, max_len). Returns: int (length up to max_len, or 0 for invalid).
fn bslice_cstr_len(ptr:int, max_len:int) -> int =
  (ptr <= 0 || max_len <= 0) ? 0 :
  let nw = max_len >> 3 in
  let rem = max_len & 7 in
  let c64 = (nw + 63) >> 6 in
  let st1 = c64 > 0 ? iterate(bslice_cstr_len_u64_chunk64, c64, 0, ptr, nw) : 0 in
  let found = (st1 >> 32) == 2 ? ((st1 & 4294967295) << 3) : (0 - 1) in
  found >= 0 ?
    (let br = iterate(bslice_cstr_len_step, 8, 0 - 1, ptr + found) in found + (br < 0 ? 8 : br)) :
    (let base = nw << 3 in
     rem > 0 ?
       (let br = iterate(bslice_cstr_len_step, rem, 0 - 1, ptr + base) in br < 0 ? max_len : base + br) :
       max_len);

// ---- Zero-copy LE writers returning buf pointer for accumulator chaining ----
effect(mmap)
/// [slice] bslice put u32 le ret. Params: (buf, off, v). Returns: int (buf pointer for chaining).
/// [slice] bslice put u16 le ret. Params: (buf, off, v). Returns: int (buf pointer for chaining).
fn bslice_put_u16_le_ret(buf:int, off:int, v:int) -> int =
  let _r = bslice_put_u16_le(buf, off, v) in
  _r == 0 ? buf : buf;

effect(mmap)
/// [slice] bslice put u16 le cur. Params: (buf, off, v). Returns: int (off + 2 cursor).
fn bslice_put_u16_le_cur(buf:int, off:int, v:int) -> int =
  let _r = bslice_put_u16_le(buf, off, v) in
  _r == 0 ? off + 2 : off + 2;

effect(mmap)
/// [slice] bslice put u32 le ret. Params: (buf, off, v). Returns: int (buf pointer for chaining).
fn bslice_put_u32_le_ret(buf:int, off:int, v:int) -> int =
  let _r = bslice_put_u32_le(buf, off, v) in
  _r == 0 ? buf : buf;

effect(mmap)
/// [slice] bslice put u64 le ret. Params: (buf, off, v). Returns: int (buf pointer for chaining).
fn bslice_put_u64_le_ret(buf:int, off:int, v:int) -> int =
  let _r = bslice_put_u64_le(buf, off, v) in
  _r == 0 ? buf : buf;

// ---- Zero-copy 64-bit fast-path lexicographical byte compare ----
effect(mmap)
/// [slice] bslice cmp wdiff s. Params: (acc, i, wa, wb). Returns: int (ua - ub on first differing byte).
fn bslice_cmp_wdiff_s(acc:int, i:int, wa:int, wb:int) -> int =
  acc != 0 ? acc :
  (((wa >> (i << 3)) & 255) - ((wb >> (i << 3)) & 255));

effect(mmap)
/// [slice] bslice cmp u64 s. Params: (acc, i, aptr, bptr). Returns: int (mismatch_off + 1 or 0).
fn bslice_cmp_u64_s(acc:int, i:int, aptr:int, bptr:int) -> int =
  acc != 0 ? acc :
  (let o = i << 3 in
   buf_u64(aptr, o) == buf_u64(bptr, o) ? 0 : o + 1);

effect(mmap)
/// [slice] bslice cmp s. Params: (acc, i, aptr, bptr). Returns: int (ua - ub on first differing byte).
fn bslice_cmp_s(acc:int, i:int, aptr:int, bptr:int) -> int =
  acc != 0 ? acc :
  (bslice_u8(aptr, i) - bslice_u8(bptr, i));

effect(mmap)
/// [slice] bslice cmp r8. Params: (acc, base, end_q, aptr, bptr). Returns: int (mismatch_off + 1 or 0).
fn bslice_cmp_r8(acc:int, base:int, end_q:int, aptr:int, bptr:int) -> int =
  acc != 0 ? acc :
  let a1 = base < end_q ? bslice_cmp_u64_s(acc, base, aptr, bptr) : acc in a1 != 0 ? a1 :
  let a2 = base + 1 < end_q ? bslice_cmp_u64_s(a1, base + 1, aptr, bptr) : a1 in a2 != 0 ? a2 :
  let a3 = base + 2 < end_q ? bslice_cmp_u64_s(a2, base + 2, aptr, bptr) : a2 in a3 != 0 ? a3 :
  let a4 = base + 3 < end_q ? bslice_cmp_u64_s(a3, base + 3, aptr, bptr) : a3 in a4 != 0 ? a4 :
  let a5 = base + 4 < end_q ? bslice_cmp_u64_s(a4, base + 4, aptr, bptr) : a4 in a5 != 0 ? a5 :
  let a6 = base + 5 < end_q ? bslice_cmp_u64_s(a5, base + 5, aptr, bptr) : a5 in a6 != 0 ? a6 :
  let a7 = base + 6 < end_q ? bslice_cmp_u64_s(a6, base + 6, aptr, bptr) : a6 in a7 != 0 ? a7 :
  base + 7 < end_q ? bslice_cmp_u64_s(a7, base + 7, aptr, bptr) : a7;

effect(mmap)
/// [slice] bslice cmp r64. Params: (acc, base, end_q, aptr, bptr). Returns: int.
fn bslice_cmp_r64(acc:int, base:int, end_q:int, aptr:int, bptr:int) -> int =
  acc != 0 ? acc :
  let a1 = base < end_q ? bslice_cmp_r8(acc, base, end_q, aptr, bptr) : acc in a1 != 0 ? a1 :
  let a2 = base + 8 < end_q ? bslice_cmp_r8(a1, base + 8, end_q, aptr, bptr) : a1 in a2 != 0 ? a2 :
  let a3 = base + 16 < end_q ? bslice_cmp_r8(a2, base + 16, end_q, aptr, bptr) : a2 in a3 != 0 ? a3 :
  let a4 = base + 24 < end_q ? bslice_cmp_r8(a3, base + 24, end_q, aptr, bptr) : a3 in a4 != 0 ? a4 :
  let a5 = base + 32 < end_q ? bslice_cmp_r8(a4, base + 32, end_q, aptr, bptr) : a4 in a5 != 0 ? a5 :
  let a6 = base + 40 < end_q ? bslice_cmp_r8(a5, base + 40, end_q, aptr, bptr) : a5 in a6 != 0 ? a6 :
  let a7 = base + 48 < end_q ? bslice_cmp_r8(a6, base + 48, end_q, aptr, bptr) : a6 in a7 != 0 ? a7 :
  base + 56 < end_q ? bslice_cmp_r8(a7, base + 56, end_q, aptr, bptr) : a7;

effect(mmap)
/// [slice] bslice cmp chunk64. Params: (acc, ci, nq, aptr, bptr). Returns: int.
fn bslice_cmp_chunk64(acc:int, ci:int, nq:int, aptr:int, bptr:int) -> int =
  acc != 0 ? acc : bslice_cmp_r64(acc, ci << 6, nq, aptr, bptr);

/// Compare the first n raw bytes at a+aoff and b+boff lexicographically, never Unicode collation.
/// Return 0 for equal bytes or n <= 0 (no byte read); otherwise the exact unsigned first-byte difference a-b (-255..255).
/// This result is ordering data, not a normalized -1/0/1 or status. For n > 0 callers provide valid readable ranges.
effect(mmap) fn bslice_cmp_n(a:int, aoff:int, b:int, boff:int, n:int) -> int =
  n <= 0 ? 0 :
  (let aptr = a + aoff in
   let bptr = b + boff in
   let nq = n >> 3 in
   let q = nq > 0 ? iterate(bslice_cmp_chunk64, (nq + 63) >> 6, 0, nq, aptr, bptr) : 0 in
   q != 0 ?
     (let o = q - 1 in
      iterate(bslice_cmp_wdiff_s, 8, 0, buf_u64(aptr, o), buf_u64(bptr, o))) :
     (let done = nq << 3 in
      let rem = n - done in
      rem > 0 ? iterate(bslice_cmp_s, rem, 0, aptr + done, bptr + done) : 0));

// ---- Zero-copy overlap-safe byte move (memmove semantics) ----
effect(mmap)
/// [slice] bslice copy rev s. Params: (dst, i, src). Returns: int (dst pointer for chaining).
fn bslice_copy_rev_s(dst:int, i:int, src:int) -> int =
  let j = 0 - 1 - i in
  let _w = bslice_set_u8(dst, j, bslice_u8(src, j)) in dst + (_w & 0);

/// Move n raw bytes between valid caller-owned ranges with memmove semantics, including aliased unequal base pointers.
/// Return the original dst base pointer; n <= 0 returns dst without touching memory.
effect(mmap) fn bslice_move_n(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? dst :
  let dp = dst + doff in let sp = src + soff in
  (dp > sp && dp - sp < n) ?
    (let _z = iterate(bslice_copy_rev_s, n, dp + n, sp + n) in dst + (_z & 0)) :
    (let _z = bslice_copy_n(dst, doff, src, soff, n) in dst + (_z & 0));

// ---- Zero-copy 64-bit fast-path bounded C-string equality ----
effect(mmap)
/// [slice] bslice cstr eq bstep. Params: (acc, i, aptr, bptr). Returns: int (-1 keep going, 0 mismatch, 1 match at NUL).
fn bslice_cstr_eq_bstep(acc:int, i:int, aptr:int, bptr:int) -> int =
  acc >= 0 ? acc :
  let ca = bslice_u8(aptr, i) in
  let cb = bslice_u8(bptr, i) in
  ca != cb ? 0 : ca == 0 ? 1 : (0 - 1);

effect(mmap)
/// [slice] bslice cstr eq u64 step. Params: (st, _i, aptr, bptr, nw). Returns: int (packed stop<<32 | wi: 0=go, 1=done, 2=nul, 3=mismatch).
fn bslice_cstr_eq_u64_s(st:int, _i:int, aptr:int, bptr:int, nw:int) -> int =
  let stop = st >> 32 in
  let wi = st & 4294967295 in
  (stop != 0 || wi >= nw) ? (stop != 0 ? st : (wi | (1 << 32))) :
  let o = wi << 3 in
  let wa = buf_u64(aptr, o) in
  let wb = buf_u64(bptr, o) in
  let lo = 72340172838076673 in
  let hi = lo << 7 in
  ((wa - lo) & (wa ^ (0 - 1)) & hi) != 0 ? (wi | (2 << 32)) :
  wa != wb ? (wi | (3 << 32)) : (wi + 1);

effect(mmap)
/// [slice] bslice cstr eq u64 r8. Params: (st, aptr, bptr, nw). Returns: int (packed stop<<32 | wi).
fn bslice_cstr_eq_u64_r8(st:int, aptr:int, bptr:int, nw:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = bslice_cstr_eq_u64_s(st, 0, aptr, bptr, nw) in (s1 >> 32) != 0 ? s1 :
  let s2 = bslice_cstr_eq_u64_s(s1, 0, aptr, bptr, nw) in (s2 >> 32) != 0 ? s2 :
  let s3 = bslice_cstr_eq_u64_s(s2, 0, aptr, bptr, nw) in (s3 >> 32) != 0 ? s3 :
  let s4 = bslice_cstr_eq_u64_s(s3, 0, aptr, bptr, nw) in (s4 >> 32) != 0 ? s4 :
  let s5 = bslice_cstr_eq_u64_s(s4, 0, aptr, bptr, nw) in (s5 >> 32) != 0 ? s5 :
  let s6 = bslice_cstr_eq_u64_s(s5, 0, aptr, bptr, nw) in (s6 >> 32) != 0 ? s6 :
  let s7 = bslice_cstr_eq_u64_s(s6, 0, aptr, bptr, nw) in (s7 >> 32) != 0 ? s7 :
  bslice_cstr_eq_u64_s(s7, 0, aptr, bptr, nw);

effect(mmap)
/// [slice] bslice cstr eq u64 r64. Params: (st, aptr, bptr, nw). Returns: int (packed stop<<32 | wi).
fn bslice_cstr_eq_u64_r64(st:int, aptr:int, bptr:int, nw:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = bslice_cstr_eq_u64_r8(st, aptr, bptr, nw) in (s1 >> 32) != 0 ? s1 :
  let s2 = bslice_cstr_eq_u64_r8(s1, aptr, bptr, nw) in (s2 >> 32) != 0 ? s2 :
  let s3 = bslice_cstr_eq_u64_r8(s2, aptr, bptr, nw) in (s3 >> 32) != 0 ? s3 :
  let s4 = bslice_cstr_eq_u64_r8(s3, aptr, bptr, nw) in (s4 >> 32) != 0 ? s4 :
  let s5 = bslice_cstr_eq_u64_r8(s4, aptr, bptr, nw) in (s5 >> 32) != 0 ? s5 :
  let s6 = bslice_cstr_eq_u64_r8(s5, aptr, bptr, nw) in (s6 >> 32) != 0 ? s6 :
  let s7 = bslice_cstr_eq_u64_r8(s6, aptr, bptr, nw) in (s7 >> 32) != 0 ? s7 :
  bslice_cstr_eq_u64_r8(s7, aptr, bptr, nw);

effect(mmap)
/// [slice] bslice cstr eq u64 chunk64. Params: (st, _i, aptr, bptr, nw). Returns: int (packed stop<<32 | wi).
fn bslice_cstr_eq_u64_chunk64(st:int, _i:int, aptr:int, bptr:int, nw:int) -> int =
  (st >> 32) != 0 ? st : bslice_cstr_eq_u64_r64(st, aptr, bptr, nw);

effect(mmap)
/// [slice] bslice cstr eq. Params: (aptr, bptr, max_len). Returns: int (1 if equal up to NUL or max_len, 0 otherwise).
fn bslice_cstr_eq(aptr:int, bptr:int, max_len:int) -> int =
  (aptr <= 0 || bptr <= 0) ? 0 :
  max_len <= 0 ? 1 :
  let nw = max_len >> 3 in
  let rem = max_len & 7 in
  let c64 = (nw + 63) >> 6 in
  let st1 = c64 > 0 ? iterate(bslice_cstr_eq_u64_chunk64, c64, 0, aptr, bptr, nw) : 0 in
  let stop = st1 >> 32 in
  stop == 3 ? 0 :
  stop == 2 ?
    (let wr = (st1 & 4294967295) << 3 in
     let br = iterate(bslice_cstr_eq_bstep, 8, 0 - 1, aptr + wr, bptr + wr) in br == 0 ? 0 : 1) :
    (let base = nw << 3 in
     rem > 0 ?
       (let br = iterate(bslice_cstr_eq_bstep, rem, 0 - 1, aptr + base, bptr + base) in br == 0 ? 0 : 1) :
       1);

// ---- Zero-copy 64-bit fast-path in-place byte reversal ----
/// [slice] bslice bswap64. Params: (x). Returns: int (byte-reversed 64-bit word).
fn bslice_bswap64(x:int) -> int =
  let m8 = 71777214294589695 in
  let m16 = 281470681808895 in
  let x1 = ((x & m8) << 8) | ((x >> 8) & m8) in
  let x2 = ((x1 & m16) << 16) | ((x1 >> 16) & m16) in
  (x2 << 32) | ((x2 >> 32) & 4294967295);

effect(mmap)
/// [slice] bslice rev u64 s. Params: (acc, i, ptr, n). Returns: int (acc).
fn bslice_rev_u64_s(acc:int, i:int, ptr:int, n:int) -> int =
  let lo = i << 3 in
  let hi = n - 8 - lo in
  let a = buf_u64(ptr, lo) in
  let b = buf_u64(ptr, hi) in
  let _w = buf_set_u64(ptr, lo, bslice_bswap64(b)) + buf_set_u64(ptr, hi, bslice_bswap64(a)) in
  acc + (_w & 0);

effect(mmap)
/// [slice] bslice rev u8 s. Params: (acc, i, ptr, mlen). Returns: int (acc).
fn bslice_rev_u8_s(acc:int, i:int, ptr:int, mlen:int) -> int =
  let j = mlen - 1 - i in
  let a = bslice_u8(ptr, i) in
  let b = bslice_u8(ptr, j) in
  let _w = bslice_set_u8(ptr, i, b) + bslice_set_u8(ptr, j, a) in
  acc + (_w & 0);

effect(mmap)
/// [slice] bslice reverse n. In-place byte reversal with 64-bit word-swap fast-path.
/// Params: (buf, off, n). Returns: int (buf pointer for chaining).
fn bslice_reverse_n(buf:int, off:int, n:int) -> int =
  n <= 1 ? buf :
  let ptr = buf + off in
  let pairs = n >> 4 in
  let _w = pairs > 0 ? iterate(bslice_rev_u64_s, pairs, 0, ptr, n) : 0 in
  let mid_off = pairs << 3 in
  let mlen = n - (pairs << 4) in
  let mpairs = mlen >> 1 in
  let _b = mpairs > 0 ? iterate(bslice_rev_u8_s, mpairs, 0, ptr + mid_off, mlen) : 0 in
  buf + ((_w & _b) & 0);

effect(mmap)
/// [slice] bslice cli step parse nn. Params: (b, i). Returns: int (state buffer pointer).
fn bslice_cli_step_parse_nn(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    c == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = bslice_get_u64_le(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = bslice_put_u64_le_ret(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

effect(mmap)
/// [slice] bslice cli parse nn. Parses non-negative decimal integer from argv[arg_idx]. Returns -1 on error.
fn bslice_cli_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(bslice_cli_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

effect(mmap)
/// [slice] bslice cli step cmp str. Params: (b, i). Returns: int (state buffer pointer).
fn bslice_cli_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

effect(mmap)
/// [slice] bslice cli eq arg. Matches argv[arg_idx] against NUL-terminated string at b+soff. Returns 1 if equal, 0 otherwise.
fn bslice_cli_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(bslice_cli_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0) ? 1 : 0;

effect(mmap)
/// [slice] bslice eq flag root. Matches NUL-terminated "--root". Returns 1 if equal, 0 otherwise.
fn bslice_eq_flag_root(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

effect(mmap)
/// [slice] bslice eq flag sha256. Matches NUL-terminated "--sha256". Returns 1 if equal, 0 otherwise.
fn bslice_eq_flag_sha256(a:int) -> int =
  (buf_u64(a, 0) == 3906083645759368493 && buf_byte(a, 8) == 0) ? 1 : 0;

effect(mmap)
/// [slice] bslice eq flag check elf64. Matches NUL-terminated "--check-elf64". Returns 1 if equal, 0 otherwise.
fn bslice_eq_flag_check_elf64(a:int) -> int =
  (buf_u64(a, 0) == 3272818841408974125 && buf_u64(a, 6) == 14696512322088299) ? 1 : 0;

effect(mmap)
/// [slice] bslice path join trim. Joins dir and name with a single slash (trimming trailing slash on dir) into dst (max 511 bytes). Returns length or -1 on overflow.
fn bslice_path_join_trim(dst:int, dir:int, name:int) -> int =
  let dl = bslice_cstr_len(dir, 512) in
  let nl = bslice_cstr_len(name, 512) in
  let dl1 = (dl > 1 && buf_byte(dir, dl - 1) == 47) ? (dl - 1) : dl in
  let need = (dl1 > 0 && buf_byte(dir, dl1 - 1) != 47) ? 1 : 0 in
  let total = dl1 + need + nl in
  total >= 511 ? (0 - 1) :
  let _c0 = bslice_copy_n(dst, 0, dir, 0, dl1) in
  let _sl = need == 1 ? buf_set_byte(dst, dl1, 47) : 0 in
  let _c1 = bslice_copy_n(dst + dl1 + need, 0, name, 0, nl) in
  let _z = buf_set_byte(dst, total, 0) in
  (_c0 + _sl + _c1 + _z) >= 0 ? total : (0 - 1);

effect(mmap)
/// [slice] bslice path join raw. Joins a and b with '/' into dst (max 511 bytes). Returns length or -1 on overflow.
fn bslice_path_join_raw(dst:int, a:int, b:int) -> int =
  let la = bslice_cstr_len(a, 512) in
  let lb = bslice_cstr_len(b, 512) in
  (la + lb + 2 > 511) ? (0 - 1) :
  let _0 = bslice_copy_n(dst, 0, a, 0, la) in
  let _1 = buf_set_byte(dst, la, 47) in
  let _2 = bslice_copy_n(dst + la + 1, 0, b, 0, lb) in
  let _3 = buf_set_byte(dst + la + 1 + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + lb + 1) : (0 - 1);

effect(mmap)
/// [slice] Check one whole substring candidate; state [hay, hlen, ndl, nlen, reserved, pos].
/// Returns first match offset, or -1 while scanning. The legacy 48-byte state layout is retained.
fn bslice_find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = bslice_get_u64_le(st, 0) in
  let hlen = bslice_get_u64_le(st, 8) in
  let ndl = bslice_get_u64_le(st, 16) in
  let nlen = bslice_get_u64_le(st, 24) in
  let pos = bslice_get_u64_le(st, 40) in
  (nlen <= 0 || pos < 0 || nlen > hlen || pos > hlen - nlen) ? (0 - 1) :
  // Check the final byte before the bounded word comparison (cheap repeated-prefix rejection).
  let last = nlen - 1 in
  bslice_u8(hay, pos + last) == bslice_u8(ndl, last) &&
      bslice_cmp_n(hay, pos, ndl, 0, last) == 0 ? pos :
  let u = bslice_put_u64_le(st, 40, pos + 1) in
  acc + u * 0;

effect(mmap)
/// [slice] bslice elf64 ph count step. Counts ELF64 PT_LOAD (bits 0..15), PT_INTERP (bits 16..31), and PT_DYNAMIC (bits 32..47) program headers starting at buffer offset 4352.
fn bslice_elf64_ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = bslice_get_u64_le(b, 4352 + 32) in
  let phent = bslice_get_u16_le(b, 4352 + 54) in
  let pt = bslice_get_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(read, mmap)
/// [slice] bslice read all step. Reads up to 8192 bytes per iteration from state [done, fd, dst, cap] into dst + acc until EOF or capacity; returns updated byte count.
fn bslice_read_all_step(acc:int, i:int, st:int) -> int =
  let done = bslice_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = bslice_get_u64_le(st, 8) in
  let dst = bslice_get_u64_le(st, 16) in
  let cap = bslice_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = bslice_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = bslice_put_u64_le(st, 0, 1) in acc + u * 0) :
  n > chunk ? (let u = bslice_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

effect(fs_rw)
/// [slice] bslice write file. Creates or truncates path (O_WRONLY|O_CREAT|O_TRUNC|O_CLOEXEC, 0644) and writes len bytes from src. Returns bytes written or -1 on open error.
fn bslice_write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

effect(read, mmap)
/// [slice] bslice read pipe 4095 step. Reads from fd at buffer offset 72 into b + 4096 until EOF or 4095 bytes; packs done flag at 65536.
fn bslice_read_pipe_4095_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let total = acc % 65536 in
  done == 1 || total >= 4095 ? (65536 + total) : (
    let fd = bslice_get_u32_le(b, 72) in
    let n = sys_read(fd, b + 4096 + total, 4095 - total) in
    n <= 0 ? (65536 + total) : (total + n)
  );

effect(mmap)
/// [slice] bslice elf64 zero dep ph step. Accumulates bitmask (PT_LOAD=1, PT_INTERP=2, PT_DYNAMIC=4) over ELF64 program headers at buffer offset 4352.
fn bslice_elf64_zero_dep_ph_step(acc:int, i:int, b:int) -> int =
  let phoff = bslice_get_u64_le(b, 4352 + 32) in
  let phent = (buf_byte(b, 4352 + 54) & 255) | ((buf_byte(b, 4352 + 55) & 255) << 8) in
  let pt = bslice_get_u32_le(b, 4352 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

effect(mmap)
/// [slice] bslice elf64 zero dep check hdr. Validates ELF64 x86_64 header at b+4352 (got bytes) has PT_LOAD only (no PT_INTERP/PT_DYNAMIC). Returns 1 if valid, 0 otherwise.
fn bslice_elf64_zero_dep_check_hdr(b:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? 0 :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? 0 :
  (((buf_byte(b, 4352 + 18) & 255) | ((buf_byte(b, 4352 + 19) & 255) << 8)) != 62) ? 0 :
  let phoff = bslice_get_u64_le(b, 4352 + 32) in
  let phent = (buf_byte(b, 4352 + 54) & 255) | ((buf_byte(b, 4352 + 55) & 255) << 8) in
  let phnum = (buf_byte(b, 4352 + 56) & 255) | ((buf_byte(b, 4352 + 57) & 255) << 8) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  iterate(bslice_elf64_zero_dep_ph_step, phnum, 0, b) == 1 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
/// [slice] bslice elf64 zero dep do check. Opens path, verifies regular ELF64 x86_64 zero-dep binary using b+4096/b+4352 scratch, writes JSON status, and exits 0/1.
fn bslice_elf64_zero_dep_do_check(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? bslice_get_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? bslice_get_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  let zok = (is_reg == 1 && got == want && cl == 0 && bslice_elf64_zero_dep_check_hdr(b, got) == 1) ? 1 : 0 in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

/// [slice] bslice eq flag check elf. Matches NUL-terminated "--check-elf". Returns 1 if equal, 0 otherwise.
fn bslice_eq_flag_check_elf(p:int) -> int =
  (buf_u64(p, 0) == 3272818841408974125 && buf_u64(p, 4) == 28829629433996133) ? 1 : 0;

/// [slice] bslice is hex lower. Returns 1 if ASCII byte c is in [0-9a-f], 0 otherwise.
fn bslice_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(write, exit_group)
/// [slice] bslice exit bad args json. Writes standard bad-args JSON error to stderr and exits with code 2.
fn bslice_exit_bad_args_json(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

effect(fs_rw, mmap)
/// [slice] write NUL-terminated C string (capped at 65536 bytes) to fd. Params: (fd, s). Returns: bytes written or negative errno.
fn bslice_emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 65536) in
  sys_write(fd, s, n);

effect(mmap)
/// [slice] write NUL-terminated '.' at buffer offset 1024. Params: (b). Returns: 1.
fn bslice_set_dot_1024(b:int) -> int =
  let w0 = buf_set_byte(b, 1024, 46) in
  let w1 = buf_set_byte(b, 1025, 0) in
  1 + (w0 + w1) * 0;

/// Find substring needle in haystack using caller-provided 48-byte scratch state `st`. Returns byte offset or -1 if not found.
fn bslice_find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = bslice_put_u64_le(st, 0, hay) + bslice_put_u64_le(st, 8, hlen) + bslice_put_u64_le(st, 16, ndl) + bslice_put_u64_le(st, 24, nlen) + bslice_put_u64_le(st, 32, 0) + bslice_put_u64_le(st, 40, 0) in
  // Each iteration now checks one complete candidate; include the final legal start.
  let candidates = hlen - nlen + 1 in
  iterate(bslice_find_sub_step, candidates + u * 0, 0 - 1, st);

/// [slice] bslice ctx has tok. Searches haystack at ctx[48] (len ctx[96]) for token using scratch ctx[8]+64.
fn bslice_ctx_has_tok(ctx:int, tok:int, tlen:int) -> int =
  bslice_find_sub(buf_u64(ctx, 48), buf_u64(ctx, 96), tok, tlen, buf_u64(ctx, 8) + 64);

/// Read all bytes from `fd` into `dst[0..cap)` using caller-provided 32-byte scratch state `st`. Returns total bytes read.
fn bslice_read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = bslice_put_u64_le(st, 0, 0) + bslice_put_u64_le(st, 8, fd) + bslice_put_u64_le(st, 16, dst) + bslice_put_u64_le(st, 24, cap) in
  iterate(bslice_read_all_step, 256 + u * 0, 0, st);

/// Extract next decimal digit from `u64` at `st+16` into `st+32+(acc&31)` (reverse order). Returns updated digit count.
fn bslice_fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = bslice_get_u64_le(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = bslice_put_u64_le(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

/// Reverse `cnt` (`u64` at `st+24`) decimal digits from `st+32` into `st+64`. Returns updated write count.
fn bslice_rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = bslice_get_u64_le(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

/// Write NUL-terminated `msg` to stderr (fd=2) and exit with status `rc`.
effect(write, exit_group, mmap) fn bslice_fail_msg(msg:int, rc:int) -> int =
  let w = bslice_emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

/// Return 1 if byte `c` is ASCII whitespace (`' '`, `\t`, `\r`, `\n`), else 0.
fn bslice_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

/// Return 1 if byte c is ASCII horizontal whitespace (space, tab, or CR), else 0.
effect(pure) fn bslice_is_hws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Return 1 if byte `c` is ASCII letter (`A-Z`, `a-z`) or underscore (`_`), else 0.
fn bslice_is_alpha_us(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Fork/exec a command described by ctx (pipe stdout+stderr into out_b), storing bytes and exit code at ctx[96]/ctx[104].
effect(pipe2, fork, close, dup2, execve, read, wait4, exit_group, mmap) fn bslice_run_ctx_simple(ctx:int) -> int =
  let st = bslice_get_u64_le(ctx, 8) in
  let pfd = bslice_get_u64_le(ctx, 16) in
  let wstat = bslice_get_u64_le(ctx, 24) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let envp = bslice_get_u64_le(ctx, 40) in
  let out_b = bslice_get_u64_le(ctx, 48) in
  let out_cap = bslice_get_u64_le(ctx, 56) in
  let argv0 = bslice_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = bslice_get_u32_le(pfd + r0 * 0, 0) in
  let pw = bslice_get_u32_le(pfd + r0 * 0, 4) in
  let pid = sys_fork() + (pr + pw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + c0 * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let ex = sys_execve(argv0 + c1 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let n = bslice_read_all_fd(pr + c1 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = bslice_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = bslice_put_u64_le(ctx, 96, n) + bslice_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

/// Fork/exec a command described by ctx (optional stdin pipe, chdir, envp override), storing stdout+stderr bytes and exit code at ctx[96]/ctx[104].
effect(proc, mem, fs_ro, fs_rw)
/// Runs command context with full stdin/stdout/stderr capture.
fn bslice_run_ctx_full(ctx:int) -> int =
  let st = bslice_get_u64_le(ctx, 8) in
  let pfd = bslice_get_u64_le(ctx, 16) in
  let wstat = bslice_get_u64_le(ctx, 24) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let envp0 = bslice_get_u64_le(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : bslice_get_u64_le(ctx, 40) in
  let out_b = bslice_get_u64_le(ctx, 48) in
  let out_cap = bslice_get_u64_le(ctx, 56) in
  let in_b = bslice_get_u64_le(ctx, 64) in
  let in_len = bslice_get_u64_le(ctx, 72) in
  let cwd_opt = bslice_get_u64_le(ctx, 80) in
  let argv0 = bslice_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = bslice_get_u32_le(pfd + (r0 + r1) * 0, 0) in
  let pw = bslice_get_u32_le(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? bslice_get_u32_le(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? bslice_get_u32_le(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
  let pid = sys_fork() + (pr + pw + ir + iw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let ch = cwd_opt != 0 ? sys_chdir(cwd_opt + c0 * 0) : (0 + c0 * 0) in
    let d1 = sys_dup2(pw + ch * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let c2 = in_len > 0 ? sys_close(iw + c1 * 0) : (0 + c1 * 0) in
    let d0 = in_len > 0 ? sys_dup2(ir + c2 * 0, 0) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(ir + d0 * 0) : (0 + d0 * 0) in
    let ex = sys_execve(argv0 + c3 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let c2 = in_len > 0 ? sys_close(ir + c1 * 0) : (0 + c1 * 0) in
    let w_in = in_len > 0 ? sys_write(iw + c2 * 0, in_b, in_len) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(iw + w_in * 0) : (0 + w_in * 0) in
    let n = bslice_read_all_fd(pr + c3 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = bslice_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = bslice_put_u64_le(ctx, 96, n) + bslice_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

/// Prepares argv=[/bin/sh, -c, cmd, NULL] inside execution context ctx and runs bslice_run_ctx_simple.
fn bslice_run_sh_simple(ctx:int, cmd:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let ua = bslice_put_u64_le(argv, 0, pool + 0) + bslice_put_u64_le(argv, 8, pool + 10) + bslice_put_u64_le(argv, 16, cmd) + bslice_put_u64_le(argv, 24, 0) in
  bslice_run_ctx_simple(ctx + ua * 0);

/// Read up to cap bytes from path into dst using bslice_read_all_fd scratch st.
effect(openat, read, close, mmap) fn bslice_read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = bslice_read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

/// Return 1 if path can be opened read-only with O_CLOEXEC, else 0.
effect(openat, close) fn bslice_file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let c = sys_close(fd) in
  1 + c * 0;

/// Execute /bin/sh -c cmd using pre-populated bslice_run_ctx_full context.
fn bslice_run_sh(ctx:int, cmd:int) -> int =
  let pool = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 32) in
  let ui = bslice_put_u64_le(ctx, 64, 0) + bslice_put_u64_le(ctx, 72, 0) in
  let ua = bslice_put_u64_le(argv, 0, pool + 0) + bslice_put_u64_le(argv, 8, pool + 8) + bslice_put_u64_le(argv, 16, cmd) + bslice_put_u64_le(argv, 24, 0) in
  bslice_run_ctx_full(ctx + (ui + ua) * 0);

/// Copy one byte from src (st+0) to dst (st+8) at offset i.
fn bslice_cpy_step(acc:int, i:int, st:int) -> int =
  let src = bslice_get_u64_le(st, 0) in
  let dst = bslice_get_u64_le(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

/// Compare one byte of a (st+0) and b (st+8) at offset i; short-circuit on mismatch.
fn bslice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u64_le(st, 0) in
  let b = bslice_get_u64_le(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

/// Write null-terminated "scripts/zero-libc-generators" into buffer at `p`.
fn bslice_wr_s_zlg(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3419204568258601843) in let _1 = buf_set_u64(p, 8, 7091318030670652794) in
  let _2 = buf_set_u64(p, 16, 7021786293846093155) in let _3 = buf_set_u64(p, 21, 32495445341205093) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

/// Check that ELF64 binary at `path` is zero-libc (ET_EXEC, x86_64, PT_LOAD>=1, PT_INTERP=0, PT_DYNAMIC=0) and exit 0/1.
effect(openat, fstat, read, close, write, exit_group, mmap) fn bslice_elf64_do_check_elf(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? bslice_get_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? bslice_get_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got < 64 || cl != 0) ? sys_exit(1) :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? sys_exit(1) :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? sys_exit(1) :
  let etype = bslice_get_u16_le(b, 4352 + 16) in
  let emach = bslice_get_u16_le(b, 4352 + 18) in
  let phoff = bslice_get_u64_le(b, 4352 + 32) in
  let phent = bslice_get_u16_le(b, 4352 + 54) in
  let phnum = bslice_get_u16_le(b, 4352 + 56) in
  (etype != 2 || emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? sys_exit(1) :
  let ph = iterate(bslice_elf64_ph_count_step, phnum, 0, b) in
  let pl = ph & 65535 in
  let pi = (ph >> 16) & 65535 in
  let pd = (ph >> 32) & 65535 in
  (pl >= 1 && pi == 0 && pd == 0) ?
    (let _0 = sys_write(1, "ELF64_ZERO_LIBC=PASS bytes=", 27) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0 + _1 + _2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "ELF64_ZERO_LIBC=FAIL bytes=", 27) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0 + _1 + _2) >= 0 ? 1 : 1));

/// Validate HTTP Content-Length / Transfer-Encoding framing; returns 0 (OK), 400 (bad request), or 413 (too large).
fn bslice_http_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > max_body) ? 413 : 0;

/// Return 1 if null-terminated string at `p` is "." or "..", else 0.
fn bslice_is_dot_or_dotdot(p:int) -> int =
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

/// Verify rt_sigaction SIGPIPE ignore/readback and EINVAL rejection using scratch buffer `mem`.
effect(proc, mmap) fn bslice_check_sig_pipe(mem:int) -> int =
  let w1 = buf_set_byte(mem, 0, 1) in
  let r1 = sys_rt_sigaction(13, w1 >= 0 ? mem : mem, 0, 8) in
  r1 != 0 ? 11 :
  let w2 = buf_set_byte(mem + 128, 0, 99) in
  let r2 = sys_rt_sigaction(13, 0, w2 >= 0 ? (mem + 128) : (mem + 128), 8) in
  r2 != 0 ? 12 :
  (buf_byte(mem + 128, 0) & 255) != 1 ? 13 :
  sys_rt_sigaction(13, 0, 0, 4) != (0 - 22) ? 14 :
  sys_rt_sigaction(9, mem, 0, 8) != (0 - 22) ? 15 : 0;

/// Return 1 if ASCII byte `c` is valid in a request ID ([A-Za-z0-9._:-]), else 0.
fn bslice_rid_char_ok(c:int) -> int =
  (c >= 65 && c <= 90) ? 1 :
  (c >= 97 && c <= 122) ? 1 :
  (c >= 48 && c <= 57) ? 1 :
  (c == 46 || c == 95 || c == 58 || c == 45) ? 1 : 0;

/// Iterate step comparing byte k at u32 offsets b+296 and b+300 within buffer `b`.
fn bslice_eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u32_le(b, 296) in
  let c = bslice_get_u32_le(b, 300) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

/// Write 11-byte "--selftest" flag (with trailing NUL) at `b + o` and return 11.
fn bslice_a_st_flag(b:int, o:int) -> int =
  let w0 = bslice_put_u32_le(b, o + 0, 1702047021) in
  let w1 = bslice_put_u32_le(b, o + 4, 1949132396) in
  let w2 = bslice_put_u32_le(b, o + 8, 7631717) in
  11 + (w0 + w1 + w2) * 0;

/// Write 64-bit little-endian integer `v` as two u32 words at `b + o`, returning 0 on success.
fn bslice_wr_u64_le_z(b:int, o:int, v:int) -> int =
  let _0 = bslice_put_u32_le(b, o, v & 4294967295) in
  let _1 = bslice_put_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) >= 0 ? 0 : 1;

/// Copy `n` bytes from `src` to `dst` using 16-byte scratch slot `tmp` via `bslice_cpy_step`.
fn bslice_mem_cpy_tmp(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = bslice_put_u64_le(tmp, 0, src) + bslice_put_u64_le(tmp, 8, dst) in
  iterate(bslice_cpy_step, n + u * 0, 0, tmp);

/// Iterate step comparing CLI argv[u64(b+32)] byte i against buffer string at b + u64(b+40); sets done(b+8)/mismatch(b+16).
fn bslice_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Iterate step parsing non-negative decimal integer from CLI argv[u64(b+32)] into u64(b+0); sets done(b+8)=1/2.
fn bslice_step_parse_nn(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    c == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = bslice_get_u64_le(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = bslice_put_u64_le_ret(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

/// Compare two byte slices inside buffer b for exact equality.
fn bslice_eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = bslice_put_u32_le(b, 296, a) in
  let u1 = bslice_put_u32_le(b, 300, c) in
  iterate(bslice_eq_bb_step, alen + (u0 + u1) * 0, 1, b);

effect(mmap)
/// Copy one byte within buffer b using dst/src offsets at 296/300.
fn bslice_copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u32_le(b, 296) in
  let src = bslice_get_u32_le(b, 300) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

/// Decode an ASCII hex character to 0..15 nibble value or -1.
fn bslice_hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

/// Reads up to cap - off bytes from fd into buf+off, returning updated offset.
effect(read) fn bslice_rd_all_step(off:int, k:int, fd:int, buf:int, cap:int) -> int =
  off >= cap ? off :
  let r = sys_read(fd, buf + off, cap - off) in
  r <= 0 ? off : (r > cap - off ? off : off + r);

/// Classifies an openat return code: 2 for ELOOP (-40), 1 for other errors, 0 for success.
fn bslice_check_open_rc(fd:int) -> int =
  fd == (0 - 40) ? 2 :
  fd < 0 ? 1 :
  0;

/// Computes deterministic 31-bit WAL chain hash step from prev, seq, and tag.
fn bslice_wal_chain_hash(prev:int, seq:int, tag:int) -> int =
  let h1 = ((prev * 1103515) + 12345) & 2147483647 in
  let h2 = (h1 ^ ((seq * 265443) & 2147483647)) & 2147483647 in
  (h2 + ((tag * 40503) & 2147483647)) & 2147483647;

/// Step helper for NUL-terminated C-string equality (up to 64 bytes).
effect(mmap) fn bslice_streq_c_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = buf_byte(a, i) & 255 in
   let cb = buf_byte(b, i) & 255 in
   ca != cb ? (let _z = bslice_put_u64_le(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = bslice_put_u64_le(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Compares two NUL-terminated C-strings (max 64 bytes); returns 1 if equal.
effect(mmap) fn bslice_streq_c(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = sys_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, b) in
   let _2 = bslice_put_u64_le(ctx, 16, 1) in
   let c1 = iterate(bslice_streq_c_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Decimal digit emission step for bslice_emit_u64_dec.
effect(mmap, write) fn bslice_emit_u64_dec_step(ctx:int, i:int) -> int =
  let v = buf_u64(ctx, 0) in
  let started = buf_u64(ctx, 8) in
  let div = buf_u64(ctx, 16) in
  let fd = buf_u64(ctx, 24) in
  let tmp = buf_u64(ctx, 32) in
  let d = (v / div) % 10 in
  let next_div = div > 1 ? (div / 10) : 1 in
  let _0 = bslice_put_u64_le(ctx, 16, next_div) in
  (started == 1 || d > 0 || div == 1) ?
    (let _1 = bslice_put_u64_le(ctx, 8, 1) in
     let _2 = buf_set_byte(tmp, 0, (48 + d) & 255) in
     let _w = sys_write(fd, tmp, 1) in
     ctx + ((_0 + _1 + _2 + _w) & 0)) :
    ctx + (_0 & 0);

/// Writes unsigned decimal integer v to fd using scratch buffers ctx and tmp.
effect(mmap, write) fn bslice_emit_u64_dec(fd:int, ctx:int, tmp:int, v:int) -> int =
  let _0 = bslice_put_u64_le(ctx, 0, v) in
  let _1 = bslice_put_u64_le(ctx, 8, 0) in
  let _2 = bslice_put_u64_le(ctx, 16, 1000000000000000000) in
  let _3 = bslice_put_u64_le(ctx, 24, fd) in
  let _4 = bslice_put_u64_le(ctx, 32, tmp) in
  let _c = iterate(bslice_emit_u64_dec_step, 19, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  (_c & 0);

/// Substring search step using bslice_eq_n and scratch state st.
effect(mem) fn bslice_test_find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = bslice_get_u64_le(st, 0) in
  let hlen = bslice_get_u64_le(st, 8) in
  let ndl = bslice_get_u64_le(st, 16) in
  let nlen = bslice_get_u64_le(st, 24) in
  let pos = bslice_get_u64_le(st, 32) in
  pos + nlen > hlen ? (0 - 1) :
  let eq = bslice_eq_n(hay, pos, ndl, 0, nlen, st + 64) in
  eq == 1 ? pos :
  let u = bslice_put_u64_le(st, 32, pos + 1) in
  acc + u * 0;

/// Buffered read-all step (4096-byte chunks, EINTR retry).
effect(fs_rw, fs_ro, mem) fn bslice_test_read_all_step(acc:int, i:int, st:int) -> int =
  let done = bslice_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = bslice_get_u64_le(st, 8) in
  let dst = bslice_get_u64_le(st, 16) in
  let cap = bslice_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = bslice_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 4096 ? 4096 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n == (0 - 4) ? acc :
  n <= 0 ? (let u = bslice_put_u64_le(st, 0, 1) in acc + u * 0) :
  n > chunk ? (let u = bslice_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

/// Closes pw, reads n bytes from pr into dst+off, NUL-terminates, and closes pr.
effect(fs_rw, mem) fn bslice_rd_pipe_str(pr:int, pw:int, dst:int, off:int, n:int) -> int =
  let c0 = sys_close(pw) in
  let r = sys_read(pr + c0 * 0, dst + off, n) in
  let z = buf_set_byte(dst, off + n + r * 0, 0) in
  let c1 = sys_close(pr + z * 0) in
  n + c1 * 0;

/// Writes the NUL-terminated '--selftest' literal (10 bytes) into buffer p.
effect(mmap) fn bslice_put_selftest(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7310580710873705773) in
  let _1 = buf_set_u64(p, 3, 32777976880196709) in
  10 + ((_0 + _1) & 0);

/// Returns 1 when buffer p starts with NUL-terminated '--selftest' (11 bytes), else 0.
effect(mmap) fn bslice_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && buf_u64(p, 3) == 32777976880196709) ? 1 : 0;

/// Opens path read-only with O_NOFOLLOW (131072) relative to AT_FDCWD (-100).
effect(openat) fn bslice_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);

/// Writes WireGuard mesh interface literal 'wg0' (3 bytes + NUL) into buffer p.
effect(mmap) fn bslice_rw_s_if2(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 119) in
  let _1 = buf_set_byte(p, 1, 103) in
  let _2 = buf_set_byte(p, 2, 48) in
  let _3 = buf_set_byte(p, 3, 0) in
  3 + ((_0 + _1 + _2 + _3) & 0);

/// Writes WireGuard mesh interface literal 'cfw' (3 bytes + NUL) into buffer p.
effect(mmap) fn bslice_rw_s_if3(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 99) in
  let _1 = buf_set_byte(p, 1, 102) in
  let _2 = buf_set_byte(p, 2, 119) in
  let _3 = buf_set_byte(p, 3, 0) in
  3 + ((_0 + _1 + _2 + _3) & 0);

/// Formats and writes the structured ru1/ru2 mesh preflight summary status line to stdout.
effect(mmap, write) fn bslice_rw_emit_status(ob:int, ictx:int, tmp:int, hlen:int, iok:int, ifail:int, mok:int, mfail:int, mrc:int) -> int =
  let _w0 = bslice_rw_emit_b(1, ob, hlen) in
  let _w1 = bslice_emit_u64_dec(1, ictx, tmp, iok) in
  let _w2 = bslice_rw_emit_b(1, ob, bslice_rw_s_out_ifail(ob)) in
  let _w3 = bslice_emit_u64_dec(1, ictx, tmp, ifail) in
  let _w4 = bslice_rw_emit_b(1, ob, bslice_rw_s_out_mok(ob)) in
  let _w5 = bslice_emit_u64_dec(1, ictx, tmp, mok) in
  let _w6 = bslice_rw_emit_b(1, ob, bslice_rw_s_out_mfail(ob)) in
  let _w7 = bslice_emit_u64_dec(1, ictx, tmp, mfail) in
  let _w8 = bslice_rw_emit_b(1, ob, bslice_rw_s_out_mrc(ob)) in
  let _w9 = bslice_emit_u64_dec(1, ictx, tmp, mrc) in
  let _wa = bslice_rw_emit_b(1, ob, bslice_rw_out_tail(ob)) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _wa) & 0;

/// Creates/truncates path (O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW, mode 0755), writes n bytes, fsyncs, and closes.
effect(mmap,openat,write,fsync,close) fn bslice_write_file_mode493(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, 493) in
  (fd < 0) ? (0 - 1) :
  let wr = sys_write(fd, buf, n) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (wr == n && _fs == 0 && _cl == 0) ? 0 : (0 - 2);

/// Creates an anonymous pipe into pfd, returning -1 on syscall error.
effect(fs_rw, proc, mem) fn bslice_open_str_pipe(pfd:int) -> int =
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) : r0;

/// Writes total bytes from b to fd in a single sys_write, returning -1 on short write or error.
effect(write) fn bslice_write_all_exact(fd:int, b:int, total:int) -> int =
  let w = sys_write(fd, b, total) in
  w == total ? total : (0 - 1);

/// Reads a signed 32-bit little-endian integer from buffer p at byte offset o.
effect(mmap) fn bslice_get_i32_le(p:int, o:int) -> int =
  let b0 = buf_byte(p, o + 0) & 255 in
  let b1 = buf_byte(p, o + 1) & 255 in
  let b2 = buf_byte(p, o + 2) & 255 in
  let b3 = buf_byte(p, o + 3) & 255 in
  let u = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) in
  u >= 2147483648 ? (u - 4294967296) : u;

/// Returns 1 when buffer b of length n>=16 starts with the SQLite 3 header magic.
effect(mmap) fn bslice_is_sqlite3_magic(b:int, n:int) -> int =
  (n >= 16 && buf_u64(b, 0) == 7358993341780611411 && buf_u64(b, 8) == 14390908035101295) ? 1 : 0;

/// Shared ru1/ru2 mesh preflight helper (lifted from s_def_cfg).
effect(mmap) fn bslice_rw_def_cfg(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7595160446394721583) in
  let _1 = bslice_put_u64_le(p, 8, 3343481198053652590) in
  let _2 = bslice_put_u64_le(p, 16, 8098436597038067556) in
  let _3 = bslice_put_u64_le(p, 24, 7308547696945881389) in
  let _4 = (buf_set_byte(p, 32, (115) & 255) & 0) in
  let _5 = (buf_set_byte(p, 33, (104) & 255) & 0) in
  let _6 = (buf_set_byte(p, 34, (46) & 255) & 0) in
  let _7 = (buf_set_byte(p, 35, (99) & 255) & 0) in
  let _8 = (buf_set_byte(p, 36, (111) & 255) & 0) in
  let _9 = (buf_set_byte(p, 37, (110) & 255) & 0) in
  let _10 = (buf_set_byte(p, 38, (102) & 255) & 0) in
  let _11 = (buf_set_byte(p, 39, (0) & 255) & 0) in
  39 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_sys_net).
effect(mmap) fn bslice_rw_sys_net(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7020094974615712559) in
  let _1 = (buf_set_byte(p, 8, (115) & 255) & 0) in
  let _2 = (buf_set_byte(p, 9, (115) & 255) & 0) in
  let _3 = (buf_set_byte(p, 10, (47) & 255) & 0) in
  let _4 = (buf_set_byte(p, 11, (110) & 255) & 0) in
  let _5 = (buf_set_byte(p, 12, (101) & 255) & 0) in
  let _6 = (buf_set_byte(p, 13, (116) & 255) & 0) in
  let _7 = (buf_set_byte(p, 14, (47) & 255) & 0) in
  let _8 = (buf_set_byte(p, 15, (0) & 255) & 0) in
  15 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_out_tail).
effect(mmap) fn bslice_rw_out_tail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7813576507290251040) in
  let _1 = bslice_put_u64_le(p, 8, 3472332694496964460) in
  let _2 = bslice_put_u64_le(p, 16, 4428848664176242736) in
  let _3 = (buf_set_byte(p, 24, (101) & 255) & 0) in
  let _4 = (buf_set_byte(p, 25, (109) & 255) & 0) in
  let _5 = (buf_set_byte(p, 26, (112) & 255) & 0) in
  let _6 = (buf_set_byte(p, 27, (116) & 255) & 0) in
  let _7 = (buf_set_byte(p, 28, (121) & 255) & 0) in
  let _8 = (buf_set_byte(p, 29, (10) & 255) & 0) in
  let _9 = (buf_set_byte(p, 30, (0) & 255) & 0) in
  30 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_copy_step).
effect(mmap) fn bslice_rw_copy_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 24) in
  done != 0 ? ctx :
  (let dst = buf_u64(ctx, 0) in
   let di = buf_u64(ctx, 8) in
   let src = buf_u64(ctx, 16) in
   let c = (buf_byte(src, i) & 255) in
   c == 0 ? (let _d = bslice_put_u64_le(ctx, 24, 1) in ctx + (_d & 0)) :
   (let _w = (buf_set_byte(dst, di + i, (c) & 255) & 0) in
    let _l = bslice_put_u64_le(ctx, 32, di + i + 1) in
    ctx + ((_w + _l) & 0)));

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_match_step).
effect(mmap) fn bslice_rw_match_step(ctx:int, j:int) -> int =
  let ok = buf_u64(ctx, 24) in
  ok != 1 ? ctx :
  (let buf = buf_u64(ctx, 0) in
   let pos = buf_u64(ctx, 8) in
   let pat = buf_u64(ctx, 16) in
   let plen = buf_u64(ctx, 32) in
   j >= plen ? ctx :
   ((buf_byte(buf, pos + j) & 255) != (buf_byte(pat, j) & 255) ?
     (let _z = bslice_put_u64_le(ctx, 24, 0) in ctx + (_z & 0)) : ctx));

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_contains_step).
effect(mmap) fn bslice_rw_contains_step(ctx:int, pos:int) -> int =
  let found = buf_u64(ctx, 40) in
  found != 0 ? ctx :
  (let blen = buf_u64(ctx, 48) in
   let plen = buf_u64(ctx, 32) in
   pos + plen > blen ? ctx :
   (let _0 = bslice_put_u64_le(ctx, 8, pos) in
    let _1 = bslice_put_u64_le(ctx, 24, 1) in
    let c1 = iterate(bslice_rw_match_step, plen, ctx + ((_0 + _1) & 0)) in
    buf_u64(c1, 24) == 1 ?
      (let _f = bslice_put_u64_le(c1, 40, 1) in c1 + (_f & 0)) : c1));

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_bad_if_step).
effect(mmap) fn bslice_rw_bad_if_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 8) in
  done != 0 ? ctx :
  (let s = buf_u64(ctx, 0) in
   let c = (buf_byte(s, i) & 255) in
   c == 0 ?
     (let _d = bslice_put_u64_le(ctx, 8, i == 0 ? 2 : 1) in ctx + (_d & 0)) :
   ((c == 47 || c == 46 || i >= 62) ?
     (let _d = bslice_put_u64_le(ctx, 8, 2) in ctx + (_d & 0)) :
    ctx));

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_bad_if).
effect(mmap) fn bslice_rw_bad_if(s:int) -> int =
  s == 0 ? 1 :
  (let ctx = sys_mmap_rw(32) in
   let _0 = bslice_put_u64_le(ctx, 0, s) in
   let _1 = bslice_put_u64_le(ctx, 8, 0) in
   let c1 = iterate(bslice_rw_bad_if_step, 64, ctx + ((_0 + _1) & 0)) in
   buf_u64(c1, 8) == 1 ? 0 : 1);

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_copy_at).
effect(mmap) fn bslice_rw_copy_at(dst:int, di:int, src:int) -> int =
  let ctx = sys_mmap_rw(64) in
  let _0 = bslice_put_u64_le(ctx, 0, dst) in
  let _1 = bslice_put_u64_le(ctx, 8, di) in
  let _2 = bslice_put_u64_le(ctx, 16, src) in
  let _3 = bslice_put_u64_le(ctx, 24, 0) in
  let _4 = bslice_put_u64_le(ctx, 32, di) in
  let c1 = iterate(bslice_rw_copy_step, 63, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  buf_u64(c1, 32);

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_contains).
effect(mmap) fn bslice_rw_contains(buf:int, blen:int, pat:int, plen:int) -> int =
  (plen <= 0 || blen < plen) ? 0 :
  (let ctx = sys_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, buf) in
   let _1 = bslice_put_u64_le(ctx, 16, pat) in
   let _2 = bslice_put_u64_le(ctx, 32, plen) in
   let _3 = bslice_put_u64_le(ctx, 40, 0) in
   let _4 = bslice_put_u64_le(ctx, 48, blen) in
   let c1 = iterate(bslice_rw_contains_step, blen - plen + 1, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
   buf_u64(c1, 40));

/// Shared ru1/ru2 mesh preflight helper (lifted from s_iface).
effect(mmap) fn bslice_rw_s_iface(p:int) -> int =
  let _0 = (buf_set_byte(p, 0, (45) & 255) & 0) in
  let _1 = (buf_set_byte(p, 1, (45) & 255) & 0) in
  let _2 = (buf_set_byte(p, 2, (105) & 255) & 0) in
  let _3 = (buf_set_byte(p, 3, (102) & 255) & 0) in
  let _4 = (buf_set_byte(p, 4, (97) & 255) & 0) in
  let _5 = (buf_set_byte(p, 5, (99) & 255) & 0) in
  let _6 = (buf_set_byte(p, 6, (101) & 255) & 0) in
  let _7 = (buf_set_byte(p, 7, (0) & 255) & 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_if4).
effect(mmap) fn bslice_rw_s_if4(p:int) -> int =
  let _0 = (buf_set_byte(p, 0, (119) & 255) & 0) in
  let _1 = (buf_set_byte(p, 1, (103) & 255) & 0) in
  let _2 = (buf_set_byte(p, 2, (45) & 255) & 0) in
  let _3 = (buf_set_byte(p, 3, (102) & 255) & 0) in
  let _4 = (buf_set_byte(p, 4, (105) & 255) & 0) in
  let _5 = (buf_set_byte(p, 5, (49) & 255) & 0) in
  let _6 = (buf_set_byte(p, 6, (0) & 255) & 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_out_ifail).
effect(mmap) fn bslice_rw_s_out_ifail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7376726192166431008) in
  let _1 = (buf_set_byte(p, 8, (97) & 255) & 0) in
  let _2 = (buf_set_byte(p, 9, (105) & 255) & 0) in
  let _3 = (buf_set_byte(p, 10, (108) & 255) & 0) in
  let _4 = (buf_set_byte(p, 11, (61) & 255) & 0) in
  let _5 = (buf_set_byte(p, 12, (0) & 255) & 0) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_out_mfail).
effect(mmap) fn bslice_rw_s_out_mfail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7018401971520761120) in
  let _1 = (buf_set_byte(p, 8, (105) & 255) & 0) in
  let _2 = (buf_set_byte(p, 9, (108) & 255) & 0) in
  let _3 = (buf_set_byte(p, 10, (61) & 255) & 0) in
  let _4 = (buf_set_byte(p, 11, (0) & 255) & 0) in
  11 + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_out_mrc).
effect(mmap) fn bslice_rw_s_out_mrc(p:int) -> int =
  let _0 = (buf_set_byte(p, 0, (32) & 255) & 0) in
  let _1 = (buf_set_byte(p, 1, (109) & 255) & 0) in
  let _2 = (buf_set_byte(p, 2, (114) & 255) & 0) in
  let _3 = (buf_set_byte(p, 3, (99) & 255) & 0) in
  let _4 = (buf_set_byte(p, 4, (61) & 255) & 0) in
  let _5 = (buf_set_byte(p, 5, (0) & 255) & 0) in
  5 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

/// Shared helper lifted from bot_emit_u64_step/gu_emit_u64_step.
effect(fs_rw, mmap) fn bslice_emit_u64_rev_step(acc:int, i:int, b:int) -> int =
  let v = bslice_get_u64_le(b, 16) in
  let pos = bslice_get_u64_le(b, 24) in
  v == 0 && pos > 0 ? acc :
  let d = v % 10 in
  let _w = buf_set_byte(b, 64 + pos, 48 + d) in
  let _u = bslice_put_u64_le(b, 16, v / 10) + bslice_put_u64_le(b, 24, pos + 1) in
  acc + ((_w + _u) & 0);

/// Shared helper lifted from bot_read_file_small/gu_read_file_small.
effect(fs_ro, mmap) fn bslice_read_file_small(path_ptr:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, cap) in
  let _cl = sys_close(fd) in
  n < 0 ? (0 - 1) :
  let _z = buf_set_byte(dst, n, 0) in
  n + ((_cl + _z) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_config).
effect(mmap) fn bslice_rw_s_config(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7451599682962402605) in
  let _1 = (buf_set_byte(p, 8, (0) & 255) & 0) in
  8 + ((_0 + _1) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_operstate).
effect(mmap) fn bslice_rw_s_operstate(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7022364654142779183) in
  let _1 = (buf_set_byte(p, 8, (116) & 255) & 0) in
  let _2 = (buf_set_byte(p, 9, (101) & 255) & 0) in
  let _3 = (buf_set_byte(p, 10, (0) & 255) & 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from s_out_mok).
effect(mmap) fn bslice_rw_s_out_mok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7741511186690436384) in
  let _1 = (buf_set_byte(p, 8, (61) & 255) & 0) in
  let _2 = (buf_set_byte(p, 9, (0) & 255) & 0) in
  9 + ((_0 + _1 + _2) & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_emit_b).
effect(mmap, write) fn bslice_rw_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? sys_write(fd, p, n) : 0 in (_w & 0);

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_parse_step).
effect(mmap) fn bslice_rw_parse_step(ctx:int, step:int) -> int =
  let err = buf_u64(ctx, 40) in
  let idx = buf_u64(ctx, 32) in
  let argc = buf_u64(ctx, 48) in
  (err != 0 || idx >= argc) ? ctx :
  (let lit = buf_u64(ctx, 56) in
   let a = cli_argv_ptr(idx) in
   let _l1 = bslice_rw_s_config(lit) in
   (bslice_streq_c(a, lit) == 1 && idx + 1 < argc) ?
     (let _s1 = bslice_put_u64_le(ctx, 16, cli_argv_ptr(idx + 1)) in
      let _s2 = bslice_put_u64_le(ctx, 32, idx + 2) in
      ctx + ((_l1 + _s1 + _s2) & 0)) :
   (let _l2 = bslice_rw_s_iface(lit) in
    (bslice_streq_c(a, lit) == 1 && idx + 1 < argc) ?
      (let _s1 = bslice_put_u64_le(ctx, 24, cli_argv_ptr(idx + 1)) in
       let _s2 = bslice_put_u64_le(ctx, 32, idx + 2) in
       ctx + ((_l1 + _l2 + _s1 + _s2) & 0)) :
    (let _e = bslice_put_u64_le(ctx, 40, 1) in ctx + ((_l1 + _l2 + _e) & 0))));

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_read_cfg).
effect(openat, read, close, mmap) fn bslice_rw_read_cfg(ctx:int, path:int, fbuf:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd == (0 - 40) ? 2 :
  (fd < 0 ? 1 :
   (let rc = sys_mmap_rw(64) in
    let _0 = bslice_put_u64_le(rc, 0, fd) in
    let _1 = bslice_put_u64_le(rc, 8, fbuf) in
    let _2 = bslice_put_u64_le(rc, 16, 0) in
    let _3 = bslice_put_u64_le(rc, 24, 0) in
    let c1 = iterate(rw_read_step, 16, rc + ((_0 + _1 + _2 + _3) & 0)) in
    let tot = buf_u64(c1, 16) in
    let _c = sys_close(fd) in
    let _s = bslice_put_u64_le(ctx, 8, tot) in
    0 + ((_c + _s) & 0)));

/// Shared ru1/ru2 mesh preflight helper (lifted from rw_chk_iface_raw).
effect(openat, read, close, mmap) fn bslice_rw_chk_iface_raw(pbuf:int, tbuf:int, ifname:int) -> int =
  bslice_rw_bad_if(ifname) == 1 ? 0 :
  (let l1 = bslice_rw_sys_net(pbuf) in
   let l2 = bslice_rw_copy_at(pbuf, l1, ifname) in
   let _l3 = bslice_rw_s_operstate(pbuf + l2) in
   let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
   fd == (0 - 40) ? (0 - 2) :
   (fd < 0 ? 0 :
    (let n = sys_read(fd, tbuf, 64) in
     let _c = sys_close(fd) in
     n > 0 ? 1 : (0 + (_c & 0)))));

/// Fork/execve argv directly and return exit code (or 128+sig on signal).
effect(mmap, fork, execve, wait4, exit_group) fn bslice_run_argv(bin:int, argv:int, envp:int, wstat:int) -> int =
  let z = buf_set_u64(wstat, 0, 0) in let pid = sys_fork() in
  pid < 0 ? (1 + (z & 0)) : (
    pid == 0 ? (
      let er = sys_execve(bin, argv, envp) in
      sys_exit(er < 0 ? 127 : 126)
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      wr < 0 ? (1 + (z & 0)) : (
        let st = buf_u64(wstat, 0) & 65535 in let sig = st & 127 in let ec = (st >> 8) & 255 in
        (sig != 0 ? 128 + sig : ec) + (z & 0))));

/// Copies one byte from source pointer at buf_u64(b,24)+i into b at bslice_get_u32_le(b,0)+i.
fn bslice_copy_ptr_u32_step(acc:int, i:int, b:int) -> int =
  buf_set_byte(b, bslice_get_u32_le(b, 0) + i, buf_byte(buf_u64(b, 24), i)) + acc * 0;

/// Compares one byte pair across offsets stored at u32[0] and u32[4] in b.
fn bslice_eq_u32_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  buf_byte(b, bslice_get_u32_le(b, 0) + i) == buf_byte(b, bslice_get_u32_le(b, 4) + i) ? 1 : 0;

/// Writes a 64-bit word at index idx in scratch table at offset 256.
fn bslice_set_i64_w256(b:int, idx:int, v:int) -> int =
  buf_set_u64(b, 256 + idx * 8, v);

effect(read)
/// Drains child stdout pipe into b via bslice_read_pipe_4095_step and returns bytes read mod 65536.
fn bslice_read_all_pipe_4095(b:int) -> int =
  (iterate(bslice_read_pipe_4095_step, 4096, 0, b)) % 65536;

/// Sets child argv[0] at offset 160 to b+exe_off with NULL terminator.
fn bslice_set_argv0_160(b:int, exe_off:int) -> int =
  buf_set_u64(b, 160, b + exe_off) + buf_set_u64(b, 168, 0);

/// Sets child argv[0..1] at offset 160 to b+exe_off and b+a1_off with NULL terminator.
fn bslice_set_argv1_160(b:int, exe_off:int, a1_off:int) -> int =
  buf_set_u64(b, 160, b + exe_off) + buf_set_u64(b, 168, b + a1_off) + buf_set_u64(b, 176, 0);

effect(mmap)
/// Copies repo root prefix of length rlen from offset 1024 to dst_off and appends '/'.
fn bslice_prep_root_1024(b:int, rlen:int, dst_off:int) -> int =
  bslice_copy_n(b, dst_off, b, 1024, rlen) + buf_set_byte(b, dst_off + rlen, 47) * 0;

/// Reads an unsigned byte at p+i.
fn bslice_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Writes a byte at b+off and returns b.
fn bslice_wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

/// Returns 1 if c is ASCII digit '0'..'9'.
fn bslice_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Lowercases ASCII uppercase byte 'A'..'Z'.
fn bslice_to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

/// Return 1 for raw equality of the first n bytes at a and b, including n <= 0; otherwise 0.
/// scr is an unused legacy argument. For n > 0 the caller supplies valid readable ranges.
fn bslice_mem_eq_n(a:int, b:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 : (bslice_cmp_n(a, 0, b, 0, n) == 0 ? 1 : 0);

/// 32-bit unsigned right rotate of x by n bits.
fn bslice_rotr32(x:int, n:int) -> int =
  let ux = x & 4294967295 in
  ((ux >> n) | (ux << (32 - n))) & 4294967295;

/// Returns lowercase ASCII hex digit for nibble v (0..15).
fn bslice_hex_dig_lc(v:int) -> int = (v < 10) ? (48 + v) : (87 + v);

/// Copies one digest byte from b+i to b+acc+i preserving acc.
fn bslice_copy_dig_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, acc + i, buf_byte(b, i)) in acc + (_w & 0);

/// Copies one ELF header byte from b+acc+i to b+4352+i preserving acc.
fn bslice_copy_elf_hdr_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, acc + i)) in acc + (_w & 0);

/// Compares one byte of two 32-byte digests at b+8448 and b+8480.
fn bslice_eq_dig32_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 8448 + i) == buf_byte(b, 8480 + i)) ? 1 : 0;

/// Copies a NUL-terminated string from src_ptr into buffer b at dst_off up to max_len (65536 cap).
effect(mmap) fn bslice_copy_ptr_to_65k(b:int, dst_off:int, src_ptr:int, max_len:int) -> int =
  let n = bslice_cstr_len(src_ptr, 65536) in
  let cn = n > max_len ? max_len : n in
  let u0 = bslice_put_u32_le(b, 0, dst_off) in
  let u1 = buf_set_u64(b, 24, src_ptr) in
  let r = iterate(bslice_copy_ptr_u32_step, cn + (u0 + u1) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

/// Returns 1 if two len-byte slices in buffer b at o1 and o2 are equal.
effect(mmap) fn bslice_eq_u32_at(b:int, o1:int, o2:int, len:int) -> int =
  len <= 0 ? 1 :
  let u0 = bslice_put_u32_le(b, 0, o1) in
  let u1 = bslice_put_u32_le(b, 4, o2) in
  iterate(bslice_eq_u32_step, len + (u0 + u1) * 0, 1, b);

/// Opens resource_registry.sqlite3 under rfd and returns 0 iff SQLite3 magic matches.
effect(openat, read, close, mmap) fn bslice_check_res_reg_sqlite3(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "resource_registry.sqlite3\0", 655360, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 16 ? 1 : (bslice_is_sqlite3_magic(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Writes canonical 26-byte infra/live-services finv token into p.
effect(mmap) fn bslice_s_finv(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4428012001347007264) in
  let _1 = buf_set_u64(p, 8, 6218988809095823686) in
  let _2 = buf_set_u64(p, 16, 4423504741918133313) in
  let _3 = buf_set_u64(p, 19, 2868889498296388) in
  26 + ((_0 + _1 + _2 + _3) & 0);

/// Writes canonical 26-byte infra/live-services fsym token into p.
effect(mmap) fn bslice_s_fsym(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4428012001347007264) in
  let _1 = buf_set_u64(p, 8, 5573577682614567238) in
  let _2 = buf_set_u64(p, 16, 4423504742035900748) in
  let _3 = buf_set_u64(p, 19, 2869989009924171) in
  26 + ((_0 + _1 + _2 + _3) & 0);

/// Writes low 8 bits of b at p+i and returns 0.
effect(mmap) fn bslice_put_b_z(p:int, i:int, b:int) -> int =
  let _w = buf_set_byte(p, i, b & 255) in (_w & 0);

/// Writes the low `n` (1..8) little-endian bytes of `w` to `b[off..off+n-1]`.
effect(mmap) fn bslice_pack8(b:int, off:int, w:int, n:int) -> int =
  let z0 = buf_set_byte(b, off, w & 255) in
  let z1 = n > 1 ? buf_set_byte(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? buf_set_byte(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? buf_set_byte(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? buf_set_byte(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? buf_set_byte(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? buf_set_byte(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? buf_set_byte(b, off + 7, (w >> 56) & 255) : z6;

/// [slice] Shared SIGPIPE ignore helper using sigaction(13, SIG_IGN).
effect(mmap, proc) fn bslice_ignore_sigpipe(act:int) -> int =
  let a = (buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) + buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

/// [slice] Shared SO_RCVTIMEO/SO_SNDTIMEO helper; sets both timeouts on fd using tv.
effect(net_tcp, mmap) fn bslice_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u = buf_set_u64(tv, 0, secs) + buf_set_u64(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + (u & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + (u & 0), 16) in
  (r1 + r2) & 0;

/// [slice] Shared write-all iterate step (wctx: fd@0, buf@8, total@16, done@24).
effect(net_tcp, write, mmap) fn bslice_write_all_step(acc:int, i:int, wctx:int) -> int =
  let done = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (done != 0 || acc >= total) ? acc : (
    let cfd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(cfd, buf + acc, total - acc) in
    (nw == (0 - 4) || nw == (0 - 11)) ? (acc + (i & 0)) :
    (nw <= 0 || nw > total - acc) ? (let _d = buf_set_u64(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

/// [slice] Shared write-all loop using bslice_write_all_step (wctx: fd@0, buf@8, total@16, done@24).
effect(net_tcp, write, mmap) fn bslice_write_all(cfd:int, buf:int, total:int, wctx:int) -> int =
  let _w = buf_set_u64(wctx, 0, cfd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, total) + buf_set_u64(wctx, 24, 0) in
  let sent = iterate(bslice_write_all_step, 64, 0 + (_w & 0), wctx) in
  sent == total ? 0 : 1;

/// [slice] Shared offset-tracked write-all iterate step (wctx: fd@0, buf@8, total@16, off@24, err@32).
effect(mmap, write) fn bslice_write_all_step_off(acc:int, i:int, wctx:int) -> int =
  let err = buf_u64(wctx, 32) in
  let off = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    (nw > 0 && nw <= total - off) ? (let _o = buf_set_u64(wctx, 24, off + nw) in acc + nw + (_o & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let _e = buf_set_u64(wctx, 32, 1) in acc + (_e & 0))
  );

/// [slice] Shared SHA-256 32-bit word to 8 lowercase hex bytes step (ctx@160=dst, 256=H).
effect(mmap) fn bslice_sha_emit_hex(b:int, i:int) -> int =
  let w = buf_u64(b, 256 + (i << 3)) in
  let p = buf_u64(b, 160) + (i << 3) in
  let c0 = bslice_hex_dig_lc((w >> 28) & 15) in let c1 = bslice_hex_dig_lc((w >> 24) & 15) in
  let c2 = bslice_hex_dig_lc((w >> 20) & 15) in let c3 = bslice_hex_dig_lc((w >> 16) & 15) in
  let c4 = bslice_hex_dig_lc((w >> 12) & 15) in let c5 = bslice_hex_dig_lc((w >> 8) & 15) in
  let c6 = bslice_hex_dig_lc((w >> 4) & 15) in let c7 = bslice_hex_dig_lc(w & 15) in
  let hw = c0 | (c1 << 8) | (c2 << 16) | (c3 << 24) | (c4 << 32) | (c5 << 40) | (c6 << 48) | (c7 << 56) in
  b + (buf_set_u64(b, p, hw) & 0);

/// [slice] Shared O_CLOEXEC single-read file loader (up to 262140 bytes) into m.
effect(openat, read, close, mmap) fn bslice_read_file_262k(m:int, path_p:int) -> int =
  let fd = sys_openat(0 - 100, path_p, 655360, 0) in
  (fd < 0) ? (0 - 1) : (
    let n = sys_read(fd, m, 262140) in
    let _c = sys_close(fd) in
    (n < 0) ? (0 - 1) : (n + (_c & 0))
  );

/// [slice] Shared ASCII hex-digit predicate (0-9, a-f, A-F).
fn bslice_is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

/// [slice] Shared ASCII identifier-character predicate (A-Z, a-z, _, 0-9).
fn bslice_is_ident_char(c:int) -> int = (bslice_is_alpha_us(c) == 1 || bslice_is_digit(c) == 1) ? 1 : 0;

/// [slice] Shared masked low-nibble lowercase hex digit helper.
effect(mmap) fn bslice_hex_ch(n:int) -> int = let d = n & 15 in d < 10 ? (48 + d) : (87 + d);

/// [slice] Scans NUL-terminated C string p advancing length accumulator.
fn bslice_cstr_len_idx_step(acc:int, i:int, p:int) -> int =
  acc < i ? acc : (buf_byte(p, i) == 0 ? i : i + 1);

/// [slice] Writes 4 raw bytes at off..off+3 and returns off + 4.
fn bslice_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = buf_set_byte(buf, off, a) in
  let p1 = buf_set_byte(buf + (p0 & 0), off + 1, b) in
  let p2 = buf_set_byte(buf + (p1 & 0), off + 2, c) in
  let p3 = buf_set_byte(buf + (p2 & 0), off + 3, d) in off + 4 + (p3 & 0);

/// Return 1 if ASCII byte c is a valid identifier start ([a-zA-Z_]), else 0.
fn bslice_is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
