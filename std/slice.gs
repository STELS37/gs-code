// std/slice.gs — Canonical Contour 4 Byte-Slice {ptr, len} & Byte-Buffer helpers.
// Pure-GS zero-libc; zero symbol collisions with std/arena.gs (all prefixed bslice_*).
// Typed effects: effect(mmap) for byte-buffer memory access, pure arithmetic for bounds checks.
//
// Layout of a ByteSlice header (16 bytes):
//   off+0: u64 ptr (base pointer)
//   off+8: u64 len (byte length)
//
// Fail-closed error codes:
//   0   = OK
//   401 = negative offset or length
//   402 = out-of-bounds access (off + len > cap)
//   403 = invalid alignment or capacity

// ---- Pure bounds & view math (no effects) ----
fn bslice_hdr_size() -> int = 16;

fn bslice_in_bounds(off:int, len:int, cap:int) -> int =
  (off < 0 || len < 0 || cap < 0) ? 0 :
  (off > cap) ? 0 :
  (len > (cap - off)) ? 0 : 1;

fn bslice_clamp_len(off:int, want:int, cap:int) -> int =
  (off < 0 || want <= 0 || cap <= off) ? 0 :
  let rem = cap - off in
  (want <= rem) ? want : rem;

fn bslice_check_range(off:int, len:int, cap:int) -> int =
  (off < 0 || len < 0) ? 401 :
  (off > cap || len > (cap - off)) ? 402 : 0;

// ---- Typed-effect byte access ----
effect(mmap) fn bslice_u8(buf:int, off:int) -> int = buf_byte(buf, off) & 255;
effect(mmap) fn bslice_set_u8(buf:int, off:int, v:int) -> int = buf_set_byte(buf, off, v & 255);

effect(mmap)
fn bslice_get_u16_le(buf:int, off:int) -> int =
  bslice_u8(buf, off) | (bslice_u8(buf, off + 1) << 8);

effect(mmap)
fn bslice_put_u16_le(buf:int, off:int, v:int) -> int =
  let _0 = bslice_set_u8(buf, off, v & 255) in
  let _1 = bslice_set_u8(buf, off + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn bslice_get_u32_le(buf:int, off:int) -> int =
  bslice_u8(buf, off) |
  (bslice_u8(buf, off + 1) << 8) |
  (bslice_u8(buf, off + 2) << 16) |
  (bslice_u8(buf, off + 3) << 24);

effect(mmap)
fn bslice_put_u32_le(buf:int, off:int, v:int) -> int =
  let _0 = bslice_put_u16_le(buf, off, v & 65535) in
  let _1 = bslice_put_u16_le(buf, off + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
fn bslice_get_u64_le(buf:int, off:int) -> int =
  bslice_get_u32_le(buf, off) | (bslice_get_u32_le(buf, off + 4) << 32);

effect(mmap)
fn bslice_put_u64_le(buf:int, off:int, v:int) -> int =
  let _0 = bslice_put_u32_le(buf, off, v & 4294967295) in
  let _1 = bslice_put_u32_le(buf, off + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn bslice_put_u16_be(buf:int, off:int, v:int) -> int =
  let _0 = bslice_set_u8(buf, off, (v >> 8) & 255) in
  let _1 = bslice_set_u8(buf, off + 1, v & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn bslice_put_u32_be(buf:int, off:int, v:int) -> int =
  let _0 = bslice_put_u16_be(buf, off, (v >> 16) & 65535) in
  let _1 = bslice_put_u16_be(buf, off + 2, v & 65535) in
  (_0 + _1) & 0;

// ---- ByteSlice header pack/unpack & zero-copy subslice ----
effect(mmap)
fn bslice_pack(hdr:int, ptr:int, len:int) -> int =
  let _0 = bslice_put_u64_le(hdr, 0, ptr) in
  let _1 = bslice_put_u64_le(hdr, 8, len) in
  hdr + ((_0 + _1) & 0);

effect(mmap) fn bslice_ptr(hdr:int) -> int = bslice_get_u64_le(hdr, 0);
effect(mmap) fn bslice_len(hdr:int) -> int = bslice_get_u64_le(hdr, 8);

effect(mmap)
fn bslice_sub(out_hdr:int, ptr:int, total_len:int, off:int, sub_len:int) -> int =
  let rc = bslice_check_range(off, sub_len, total_len) in
  rc != 0 ? rc :
  let _w = bslice_pack(out_hdr, ptr + off, sub_len) in
  (_w & 0);

// ---- Zero-libc bulk copy, fill, equality & FNV-1a parity hash ----
effect(mmap)
fn bslice_fill_s(dst:int, i:int, val:int) -> int =
  let _w = bslice_set_u8(dst, i, val) in dst + (_w & 0);

effect(mmap)
fn bslice_fill(dst:int, off:int, n:int, val:int) -> int =
  n <= 0 ? 0 : (iterate(bslice_fill_s, n, dst + off, val & 255) & 0);

effect(mmap)
fn bslice_copy_s(dst:int, i:int, src:int) -> int =
  let _w = bslice_set_u8(dst, i, bslice_u8(src, i)) in dst + (_w & 0);

effect(mmap)
fn bslice_copy_n(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(bslice_copy_s, n, dst + doff, src + soff) & 0);

effect(mmap)
fn bslice_eq_s(a:int, i:int, scr:int) -> int =
  let b = bslice_get_u64_le(scr, 8) in
  let _u = bslice_u8(a, i) != bslice_u8(b, i) ? bslice_put_u32_le(scr, 0, 0) : 0 in
  a + (_u & 0);

effect(mmap)
fn bslice_eq_n(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _0 = bslice_put_u32_le(scr, 0, 1) in
  let _1 = bslice_put_u64_le(scr, 8, b + boff) in
  let _it = n > 0 ? iterate(bslice_eq_s, n, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  bslice_get_u32_le(scr, 0 + (_it & 0));

// FNV-1a 32-bit hash folded into unsigned u32 (offset=2166136261, prime=16777619)
effect(mmap)
fn bslice_fnv1a_s(h:int, i:int, ptr:int) -> int =
  ((h ^ bslice_u8(ptr, i)) * 16777619) & 4294967295;

effect(mmap)
fn bslice_fnv1a(buf:int, off:int, n:int) -> int =
  n <= 0 ? 2166136261 : iterate(bslice_fnv1a_s, n, 2166136261, buf + off);

// ---- Self-test (returns 0 on PASS, distinct fail-closed code on failure) ----
effect(mmap)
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
fn bslice_get_u16_be(buf:int, off:int) -> int =
  (bslice_u8(buf, off) << 8) | bslice_u8(buf, off + 1);

effect(mmap)
fn bslice_get_u32_be(buf:int, off:int) -> int =
  (bslice_u8(buf, off) << 24) | (bslice_u8(buf, off + 1) << 16) |
  (bslice_u8(buf, off + 2) << 8) | bslice_u8(buf, off + 3);

effect(mmap)
fn bslice_get_u64_be(buf:int, off:int) -> int =
  (bslice_get_u32_be(buf, off) << 32) | (bslice_get_u32_be(buf, off + 4) & 4294967295);

effect(mmap)
fn bslice_put_u64_be(buf:int, off:int, v:int) -> int =
  let _h = bslice_put_u32_be(buf, off, (v >> 32) & 4294967295) in
  bslice_put_u32_be(buf + (_h & 0), off + 4, v & 4294967295);

// Returns relative index [0, n-1] of first byte == needle, or -1 if absent.
// Packs found index in bits [0..31] and found_flag in bit 32 (no recursion).
effect(mmap)
fn bslice_find_u8_s(acc:int, i:int, buf:int, off_needle:int) -> int =
  let found = (acc >> 32) & 1 in
  found != 0 ? acc : (
    let off = off_needle & 4294967295 in
    let needle = (off_needle >> 32) & 255 in
    bslice_u8(buf, off + i) == needle ? ((1 << 32) | i) : 0
  );

effect(mmap)
fn bslice_find_u8(buf:int, off:int, n:int, needle:int) -> int =
  (off < 0 || n <= 0) ? (0 - 1) : (
    let res = iterate(bslice_find_u8_s, n, 0, buf, (off & 4294967295) | ((needle & 255) << 32)) in
    ((res >> 32) & 1) != 0 ? (res & 4294967295) : (0 - 1)
  );

// Zero-copy split on first occurrence of delim.
// Writes [ptr+off, idx) to out_left and [ptr+off+idx+1, len-idx-1) to out_right.
// Returns 1 if split, 0 if delim not found, 401 on invalid args.
effect(mmap)
fn bslice_split_first_u8(out_left:int, out_right:int, buf:int, off:int, len:int, delim:int) -> int =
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
fn bslice_trim_s(acc:int, i:int, buf:int, off_ch:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc : (
    let off = off_ch & 4294967295 in
    let ch = (off_ch >> 32) & 255 in
    bslice_u8(buf, off + i) == ch ? (i + 1) : ((1 << 32) | i)
  );

effect(mmap)
fn bslice_trim_prefix_u8(out_hdr:int, buf:int, off:int, len:int, ch:int) -> int =
  (off < 0 || len < 0) ? 401 : (
    let skip = (len == 0 ? 0 : (iterate(bslice_trim_s, len, 0, buf, (off & 4294967295) | ((ch & 255) << 32)) & 4294967295)) in
    let _p = bslice_pack(out_hdr, buf + off + skip, len - skip) in
    (_p & 0)
  );

// Zero-copy prefix/suffix match & trailing-byte trim helpers.
effect(mmap)
fn bslice_starts_with(buf:int, off:int, len:int, pfx:int, pfx_off:int, pfx_len:int, scr:int) -> int =
  (off < 0 || len < 0 || pfx_off < 0 || pfx_len < 0) ? 0 :
  pfx_len > len ? 0 :
  pfx_len == 0 ? 1 :
  bslice_eq_n(buf, off, pfx, pfx_off, pfx_len, scr);

effect(mmap)
fn bslice_ends_with(buf:int, off:int, len:int, sfx:int, sfx_off:int, sfx_len:int, scr:int) -> int =
  (off < 0 || len < 0 || sfx_off < 0 || sfx_len < 0) ? 0 :
  sfx_len > len ? 0 :
  sfx_len == 0 ? 1 :
  bslice_eq_n(buf, off + (len - sfx_len), sfx, sfx_off, sfx_len, scr);

effect(mmap)
fn bslice_trim_suf_s(acc:int, i:int, buf:int, end_ch:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc : (
    let endp = end_ch & 4294967295 in
    let ch = (end_ch >> 32) & 255 in
    bslice_u8(buf, endp - 1 - i) == ch ? (i + 1) : ((1 << 32) | i)
  );

effect(mmap)
fn bslice_trim_suffix_u8(out_hdr:int, buf:int, off:int, len:int, ch:int) -> int =
  (off < 0 || len < 0) ? 401 : (
    let drop = (len == 0 ? 0 : (iterate(bslice_trim_suf_s, len, 0, buf, ((off + len) & 4294967295) | ((ch & 255) << 32)) & 4294967295)) in
    let _p = bslice_pack(out_hdr, buf + off, len - drop) in
    (_p & 0)
  );

effect(mmap)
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
  let sw_hit = bslice_starts_with(mem, 34, 4, mem, 34, 2, mem + 128) in
  let sw_miss = bslice_starts_with(mem, 34, 4, mem, 35, 2, mem + 128) in
  let c6 = (sw_hit == 1 && sw_miss == 0) ? 0 : 17 in
  let ew_hit = bslice_ends_with(mem, 34, 4, mem, 36, 2, mem + 128) in
  let ew_miss = bslice_ends_with(mem, 34, 4, mem, 34, 2, mem + 128) in
  let c7 = (ew_hit == 1 && ew_miss == 0) ? 0 : 18 in
  let ts_rc = bslice_trim_suffix_u8(mem + 112, mem, 34, 4, 99) in
  let c8 = (ts_rc == 0 && bslice_ptr(mem + 112) == (mem + 34) && bslice_len(mem + 112) == 3) ? 0 : 19 in
  c0 != 0 ? c0 : c1 != 0 ? c1 : c2 != 0 ? c2 : c3 != 0 ? c3 : c4 != 0 ? c4 : c5 != 0 ? c5 : c6 != 0 ? c6 : c7 != 0 ? c7 : c8;
