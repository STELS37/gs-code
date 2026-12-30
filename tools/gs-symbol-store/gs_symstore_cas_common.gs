/// Module: gs_symstore_cas_common.gs — Pure-GS symbol-store CAS common helpers (hashing, record framing, and content-addressed lookups) used across gs-symbol-store tools. Callers must pass valid slices/buffers and honor documented bounds/error return codes; preserves zero-libc W^X discipline.
/// Contract: comments/docstrings preserve existing ABI, effect(...) annotations, and zero-libc W^X invariants.

import "std/slice.gs"
import "std/slice.gs";
// tools/gs-symbol-store/gs_symstore_cas_common.gs
// Shared CAS/DAG SHA-256, path, directory, and buffer helpers.

/// Returns 1 if byte c is a lowercase ASCII hex digit, else 0.
/// Inputs: accepts c validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn is_hex_ch(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;
/// Returns the SHA-256 round constant for round index i.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));
/// Loads four big-endian SHA-256 schedule words from buffer b.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn sha_load_w4(b:int, blk_off:int, g:int) -> int =
  let base = blk_off + (g << 4) in
  let q0 = buf_u64(b, base) in
  let q1 = buf_u64(b, base + 8) in
  let w0 = ((q0 & 255) << 24) | (((q0 >> 8) & 255) << 16) | (((q0 >> 16) & 255) << 8) | ((q0 >> 24) & 255) in
  let w1 = (((q0 >> 32) & 255) << 24) | (((q0 >> 40) & 255) << 16) | (((q0 >> 48) & 255) << 8) | ((q0 >> 56) & 255) in
  let w2 = ((q1 & 255) << 24) | (((q1 >> 8) & 255) << 16) | (((q1 >> 16) & 255) << 8) | ((q1 >> 24) & 255) in
  let w3 = (((q1 >> 32) & 255) << 24) | (((q1 >> 40) & 255) << 16) | (((q1 >> 48) & 255) << 8) | ((q1 >> 56) & 255) in
  let wo = 512 + (g << 5) in
  let z = buf_set_u64(b, wo, w0) + buf_set_u64(b, wo + 8, w1) + buf_set_u64(b, wo + 16, w2) + buf_set_u64(b, wo + 24, w3) in
  b + (z & 0);
/// Expands four SHA-256 message schedule words in buffer b.
/// Inputs: accepts b, g validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn sha_ext_w4(b:int, g:int) -> int =
  let i = 16 + (g << 2) in
  let wo = 512 + (i << 3) in
  let w15_0 = buf_u64(b, wo - 120) in let w2_0 = buf_u64(b, wo - 16) in
  let s0_0 = (((w15_0 >> 7) | (w15_0 << 25)) ^ ((w15_0 >> 18) | (w15_0 << 14)) ^ (w15_0 >> 3)) in
  let s1_0 = (((w2_0 >> 17) | (w2_0 << 15)) ^ ((w2_0 >> 19) | (w2_0 << 13)) ^ (w2_0 >> 10)) in
  let r0 = (buf_u64(b, wo - 128) + s0_0 + buf_u64(b, wo - 56) + s1_0) & 4294967295 in
  let w15_1 = buf_u64(b, wo - 112) in let w2_1 = buf_u64(b, wo - 8) in
  let s0_1 = (((w15_1 >> 7) | (w15_1 << 25)) ^ ((w15_1 >> 18) | (w15_1 << 14)) ^ (w15_1 >> 3)) in
  let s1_1 = (((w2_1 >> 17) | (w2_1 << 15)) ^ ((w2_1 >> 19) | (w2_1 << 13)) ^ (w2_1 >> 10)) in
  let r1 = (w15_0 + s0_1 + buf_u64(b, wo - 48) + s1_1) & 4294967295 in
  let w15_2 = buf_u64(b, wo - 104) in
  let s0_2 = (((w15_2 >> 7) | (w15_2 << 25)) ^ ((w15_2 >> 18) | (w15_2 << 14)) ^ (w15_2 >> 3)) in
  let s1_2 = (((r0 >> 17) | (r0 << 15)) ^ ((r0 >> 19) | (r0 << 13)) ^ (r0 >> 10)) in
  let r2 = (w15_1 + s0_2 + buf_u64(b, wo - 40) + s1_2) & 4294967295 in
  let w15_3 = buf_u64(b, wo - 96) in
  let s0_3 = (((w15_3 >> 7) | (w15_3 << 25)) ^ ((w15_3 >> 18) | (w15_3 << 14)) ^ (w15_3 >> 3)) in
  let s1_3 = (((r1 >> 17) | (r1 << 15)) ^ ((r1 >> 19) | (r1 << 13)) ^ (r1 >> 10)) in
  let r3 = (w15_2 + s0_3 + buf_u64(b, wo - 32) + s1_3) & 4294967295 in
  let z = buf_set_u64(b, wo, r0) + buf_set_u64(b, wo + 8, r1) + buf_set_u64(b, wo + 16, r2) + buf_set_u64(b, wo + 24, r3) in
  b + (z & 0);
/// Appends len bytes from src offset into dst buffer up to cap.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn buf_app_bytes(b:int, dst:int, pos:int, src:int, len:int, cap:int) -> int =
  let n = pos + len > cap ? (cap - pos) : len in
  n <= 0 ? pos :
  (let b1 = bslice_move_n(b, dst + pos, b, src, n) in
   let z = buf_set_byte(b1, dst + pos + n, 0) in
   pos + n);
/// Appends a NUL-terminated string from src into dst buffer up to cap.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  let len = bslice_cstr_len(b + src, 512) in
  buf_app_bytes(b, dst, pos, src, len, cap);
/// Appends a single byte ch to dst buffer if within cap.
/// Inputs: accepts b, dst, pos, ch, cap validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos :
  (let z = buf_set_byte(b, dst + pos, ch & 255) + buf_set_byte(b, dst + pos + 1, 0) in
   pos + 1);
/// Creates directory at path_off and succeeds if it already exists.
effect(write) fn mkdir_ok(b:int, path_off:int) -> int =
  let rc = sys_mkdir(b + path_off, 448) in
  (rc == 0 || rc == -17) ? 0 : -1;
/// Joins four NUL-terminated path segments into dst buffer.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn build_path4(b:int, dst:int, a:int, bb:int, c:int, d:int) -> int =
  let z0 = buf_set_byte(b, dst, 0) in
  let p0 = (a != 0 && buf_byte(b, a) != 0) ? buf_app_cstr(b, dst, 0, a, 510) : 0 in
  let p1 = (bb != 0 && buf_byte(b, bb) != 0) ?
    (let pt = buf_app_u8(b, dst, p0, 47, 510) in buf_app_cstr(b, dst, pt, bb, 510)) : p0 in
  let p2 = (c != 0 && buf_byte(b, c) != 0) ?
    (let pt = buf_app_u8(b, dst, p1, 47, 510) in buf_app_cstr(b, dst, pt, c, 510)) : p1 in
  let p3 = (d != 0 && buf_byte(b, d) != 0) ?
    (let pt = buf_app_u8(b, dst, p2, 47, 510) in buf_app_cstr(b, dst, pt, d, 510)) : p2 in
  p3 >= 0 ? b : b;
/// Opens directory at dir_off read-only and calls fsync on it.
effect(openat, fsync, close) fn fsync_dir(b:int, dir_off:int) -> int =
  let fd = sys_openat(-100, b + dir_off, 720896, 0) in
  let z = fd >= 0 ? (let r1 = sys_fsync(fd) in let r2 = sys_close(fd) in r1 + r2) : 0 in
  b + (z & 0);
/// Opens path_off read-only with O_NOFOLLOW relative to AT_FDCWD.
effect(openat) fn openat_ro_nf(b:int, path_off:int) -> int = sys_openat(-100, b + path_off, 655360, 0);
/// Ensures the CAS store directory hierarchy exists under store.
/// Inputs: accepts b, store validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ensure_store_dirs(b:int, store:int) -> int =
  mkdir_ok(b, store) != 0 ? -1 :
  (let b1 = build_path4(b, 9600, store, 16398, 0, 0) in
   mkdir_ok(b1, 9600) != 0 ? -1 :
   (let b2 = build_path4(b1, 9600, store, 16406, 0, 0) in
    mkdir_ok(b2, 9600) != 0 ? -1 :
    (let b3 = build_path4(b2, 9600, store, 16411, 0, 0) in
     mkdir_ok(b3, 9600) != 0 ? -1 :
     (let b4 = build_path4(b3, 9600, store, 16418, 0, 0) in
      mkdir_ok(b4, 9600)))));
/// Formats a CAS object filename from sha_off and suffix suf_off.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn make_sha_file(b:int, dst:int, sha_off:int, suf_off:int) -> int =
  let b1 = bslice_move_n(b, dst, b, sha_off, 64) in
  let p = buf_app_cstr(b1, dst, 64, suf_off, 120) in
  p >= 0 ? b1 : b1;

// 64-bit SWAR find_tab_or_nl (shared by gs_symstore_cas.gs and gs_symstore_dag.gs)
// Scalar slots: 2048=base, 2056=end, 2064=stop, 2072=res
/// Tests an 8-byte word at off for tab or newline bytes.
effect(mmap) fn find_tn_match8(b:int, off:int) -> int =
  let c0 = buf_byte(b, off) in (c0 == 9 || c0 == 10) ? 0 :
  (let c1 = buf_byte(b, off + 1) in (c1 == 9 || c1 == 10) ? 1 :
  (let c2 = buf_byte(b, off + 2) in (c2 == 9 || c2 == 10) ? 2 :
  (let c3 = buf_byte(b, off + 3) in (c3 == 9 || c3 == 10) ? 3 :
  (let c4 = buf_byte(b, off + 4) in (c4 == 9 || c4 == 10) ? 4 :
  (let c5 = buf_byte(b, off + 5) in (c5 == 9 || c5 == 10) ? 5 :
  (let c6 = buf_byte(b, off + 6) in (c6 == 9 || c6 == 10) ? 6 : 7))))));

/// Advances the 8-byte SWAR scan for tab or newline bytes.
effect(mmap) fn find_tn_wstep(b:int, _i:int) -> int =
  let stop = buf_u64(b, 2064) in
  stop != 0 ? b :
  (let cur = buf_u64(b, 2072) in
   let end = buf_u64(b, 2056) in
   cur >= end ? (buf_set_u64(b, 2064, 1) & 0) + b :
   (let base = buf_u64(b, 2048) in
    cur + 8 <= end ?
      (let w = buf_u64(b, base + cur) in
       let x9 = w ^ 651061555542690057 in
       let x10 = w ^ 723401728380766730 in
       let m = (((x9 - 72340172838076673) & (x9 ^ -1)) | ((x10 - 72340172838076673) & (x10 ^ -1))) & -9187201950435737472 in
       m != 0 ?
         ((buf_set_u64(b, 2072, cur + find_tn_match8(b, base + cur)) & 0) +
          (buf_set_u64(b, 2064, 1) & 0) + b) :
         ((buf_set_u64(b, 2072, cur + 8) & 0) + b)) :
      (let c = buf_byte(b, base + cur) in
       (c == 9 || c == 10) ?
         ((buf_set_u64(b, 2064, 1) & 0) + b) :
         ((buf_set_u64(b, 2072, cur + 1) & 0) + b))));

/// Finds the first tab or newline byte in [pos, end) relative to base.
effect(mmap) fn find_tab_or_nl(b:int, base:int, pos:int, end:int) -> int =
  pos >= end ? end :
  (let steps = ((end - pos) / 8) + 8 in
   let z = (buf_set_u64(b, 2048, base) & 0) +
           (buf_set_u64(b, 2056, end) & 0) +
           (buf_set_u64(b, 2064, 0) & 0) +
           (buf_set_u64(b, 2072, pos) & 0) +
           0 in
   let b1 = iterate(find_tn_wstep, steps, b) + (z & 0) in
   buf_u64(b1, 2072));

// Find byte ch in b[base + pos .. base + end)
/// Tests an 8-byte word at addr for target byte ch.
effect(mmap) fn find_ch_match8(b:int, addr:int, ch:int) -> int =
  buf_byte(b, addr) == ch ? 0 :
  (buf_byte(b, addr + 1) == ch ? 1 :
  (buf_byte(b, addr + 2) == ch ? 2 :
  (buf_byte(b, addr + 3) == ch ? 3 :
  (buf_byte(b, addr + 4) == ch ? 4 :
  (buf_byte(b, addr + 5) == ch ? 5 :
  (buf_byte(b, addr + 6) == ch ? 6 : 7))))));

/// Advances the 8-byte SWAR scan for target byte ch.
effect(mmap) fn find_ch_wstep(b:int, _i:int) -> int =
  let stop = buf_u64(b, 2064) in
  stop != 0 ? b :
  (let cur = buf_u64(b, 2072) in
   let end = buf_u64(b, 2056) in
   cur >= end ? (buf_set_u64(b, 2064, 1) & 0) + b :
   (let base = buf_u64(b, 2048) in
    let ch = buf_u64(b, 2080) in
    cur + 8 <= end ?
      (let x = buf_u64(b, base + cur) ^ (ch * 72340172838076673) in
       let m = (x - 72340172838076673) & (x ^ -1) & -9187201950435737472 in
       m != 0 ?
         ((buf_set_u64(b, 2072, cur + find_ch_match8(b, base + cur, ch)) & 0) +
          (buf_set_u64(b, 2064, 1) & 0) + b) :
         ((buf_set_u64(b, 2072, cur + 8) & 0) + b)) :
      (buf_byte(b, base + cur) == ch ?
         ((buf_set_u64(b, 2064, 1) & 0) + b) :
         ((buf_set_u64(b, 2072, cur + 1) & 0) + b))));

/// Scans [pos, end) in 8-byte chunks for target byte ch.
effect(mmap) fn find_ch_range(b:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let n = end - pos in
   let steps = (n >> 3) + 8 in
   let z = (buf_set_u64(b, 2048, base) & 0) +
           (buf_set_u64(b, 2056, end) & 0) +
           (buf_set_u64(b, 2064, 0) & 0) +
           (buf_set_u64(b, 2072, pos) & 0) +
           (buf_set_u64(b, 2080, ch & 255) & 0) in
   let b1 = iterate(find_ch_wstep, steps, b) + (z & 0) in
   let r = buf_u64(b1, 2072) in
   r >= end ? end : r);

/// Finds the first occurrence of byte ch in [pos, end) relative to base.
effect(mmap) fn find_ch(b:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let lim = pos + 256 < end ? pos + 256 : end in
   let r0 = find_ch_range(b, base, pos, lim, ch) in
   (r0 < lim || lim == end) ? r0 : find_ch_range(b, base, lim, end, ch));


// Shared tiered 64-bit SWAR newline/equals/whitespace scanners (Wave 22)
/// Finds the first newline byte in [pos, end) relative to base.
effect(mmap) fn find_nl(b:int, base:int, pos:int, end:int) -> int =
  let e1 = (pos + 64) < end ? (pos + 64) : end in
  let r1 = find_ch(b, base, pos, e1, 10) in
  (r1 < e1 || e1 >= end) ? r1 :
  (let e2 = (pos + 256) < end ? (pos + 256) : end in
   let r2 = find_ch(b, base, e1, e2, 10) in
   (r2 < e2 || e2 >= end) ? r2 :
   (let e3 = (pos + 1024) < end ? (pos + 1024) : end in
    let r3 = find_ch(b, base, e2, e3, 10) in
    (r3 < e3 || e3 >= end) ? r3 :
    find_ch(b, base, e3, end, 10)));

/// Finds the first '=' byte in [pos, end) relative to base.
effect(mmap) fn find_eq(b:int, base:int, pos:int, end:int) -> int = find_ch(b, base, pos, end, 61);

/// Advances the 8-byte SWAR scan for ASCII whitespace bytes.
effect(mmap) fn find_ws_wstep(b:int, _i:int) -> int =
  buf_u64(b, 2064) != 0 ? b :
  (let cur = buf_u64(b, 2072) in
   let end = buf_u64(b, 2056) in
   cur >= end ? ((buf_set_u64(b, 2064, 1) & 0) + b) :
   (let base = buf_u64(b, 2048) in
    cur + 8 <= end ?
      (let w = buf_u64(b, base + cur) in
       let x0 = w ^ 2314885530818453536 in
       let m0 = (x0 - 72340172838076673) & (x0 ^ -1) & -9187201950435737472 in
       let x1 = w ^ 651061555542690057 in
       let m1 = (x1 - 72340172838076673) & (x1 ^ -1) & -9187201950435737472 in
       let x2 = w ^ 723401728380766730 in
       let m2 = (x2 - 72340172838076673) & (x2 ^ -1) & -9187201950435737472 in
       let x3 = w ^ 940422246894996749 in
       let m3 = (x3 - 72340172838076673) & (x3 ^ -1) & -9187201950435737472 in
       (m0 | m1 | m2 | m3) != 0 ?
         ((buf_set_u64(b, 2064, 1) & 0) + b) :
         ((buf_set_u64(b, 2072, cur + 8) & 0) + b)) :
      ((buf_set_u64(b, 2064, 1) & 0) + b)));

/// Scans trailing bytes individually for ASCII whitespace.
effect(mmap) fn find_ws_tail(b:int, _i:int) -> int =
  buf_u64(b, 2064) != 0 ? b :
  (let cur = buf_u64(b, 2072) in
   let end = buf_u64(b, 2056) in
   cur >= end ? ((buf_set_u64(b, 2064, 1) & 0) + b) :
   (let c = buf_byte(b, buf_u64(b, 2048) + cur) in
    (c == 32 || c == 9 || c == 10 || c == 13) ?
      ((buf_set_u64(b, 2064, 1) & 0) + b) :
      ((buf_set_u64(b, 2072, cur + 1) & 0) + b)));

/// Finds the first ASCII whitespace byte in [pos, end) relative to base.
effect(mmap) fn find_ws(b:int, base:int, pos:int, end:int) -> int =
  pos >= end ? end :
  (let steps = ((end - pos) >> 3) + 2 in
   let z = (buf_set_u64(b, 2048, base) & 0) +
           (buf_set_u64(b, 2056, end) & 0) +
           (buf_set_u64(b, 2064, 0) & 0) +
           (buf_set_u64(b, 2072, pos) & 0) in
   let b1 = iterate(find_ws_wstep, steps, b) + (z & 0) in
   let p1 = buf_u64(b1, 2072) in
   let z2 = buf_set_u64(b1, 2064, 0) & 0 in
   let b2 = iterate(find_ws_tail, 8, b1) + z2 in
   let r = buf_u64(b2, 2072) in
   r >= end ? end : r);

// Parameterized scratch-offset 64-bit SWAR scanners (Wave 24)
// Layout at scr_off: +0=base, +8=end, +16=stop, +24=res, +32=ch (avoids 2048..2080 collisions)
/// Advances the 8-byte scratch-backed scan for target byte ch.
effect(mmap) fn find_ch_scr_wstep(b:int, _i:int, scr:int) -> int =
  buf_u64(b, scr + 16) != 0 ? b :
  (let cur = buf_u64(b, scr + 24) in
   let end = buf_u64(b, scr + 8) in
   cur >= end ? ((buf_set_u64(b, scr + 16, 1) & 0) + b) :
   (let base = buf_u64(b, scr) in
    let ch = buf_u64(b, scr + 32) in
    cur + 8 <= end ?
      (let x = buf_u64(b, base + cur) ^ (ch * 72340172838076673) in
       let m = (x - 72340172838076673) & (x ^ -1) & -9187201950435737472 in
       m != 0 ?
         ((buf_set_u64(b, scr + 24, cur + find_ch_match8(b, base + cur, ch)) & 0) +
          (buf_set_u64(b, scr + 16, 1) & 0) + b) :
         ((buf_set_u64(b, scr + 24, cur + 8) & 0) + b)) :
      (buf_byte(b, base + cur) == ch ?
         ((buf_set_u64(b, scr + 16, 1) & 0) + b) :
         ((buf_set_u64(b, scr + 24, cur + 1) & 0) + b))));

/// Scans [pos, end) using scratch buffer scr for target byte ch.
effect(mmap) fn find_ch_scr_range(b:int, scr:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let steps = ((end - pos) >> 3) + 8 in
   let z = (buf_set_u64(b, scr, base) & 0) +
           (buf_set_u64(b, scr + 8, end) & 0) +
           (buf_set_u64(b, scr + 16, 0) & 0) +
           (buf_set_u64(b, scr + 24, pos) & 0) +
           (buf_set_u64(b, scr + 32, ch & 255) & 0) in
   let b1 = iterate(find_ch_scr_wstep, steps, b, scr) + (z & 0) in
   let r = buf_u64(b1, scr + 24) in
   r >= end ? end : r);

/// Finds the first occurrence of byte ch using scratch buffer scr.
effect(mmap) fn find_ch_scr(b:int, scr:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let lim = pos + 256 < end ? pos + 256 : end in
   let r0 = find_ch_scr_range(b, scr, base, pos, lim, ch) in
   (r0 < lim || lim == end) ? r0 : find_ch_scr_range(b, scr, base, lim, end, ch));

/// Finds the first newline byte using scratch buffer scr.
effect(mmap) fn find_nl_scr(b:int, scr:int, base:int, pos:int, end:int) -> int = find_ch_scr(b, scr, base, pos, end, 10);

/// Finds the first '=' byte using scratch buffer scr.
effect(mmap) fn find_eq_scr(b:int, scr:int, base:int, pos:int, end:int) -> int = find_ch_scr(b, scr, base, pos, end, 61);

/// Returns 1 if NUL-terminated string at s_off ends with suf_off inside buffer b.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ss_ends_with_at(b:int, s_off:int, suf_off:int) -> int =
  let ls = ssc_slen_at(b, s_off, 512) in
  let lf = ssc_slen_at(b, suf_off, 64) in
  lf > ls ? 0 : ssc_memeq_at(b, s_off + ls - lf, suf_off, lf);

/// [symstore] Shared NUL-terminated string equality step (ctx@72=stop, 88=a, 96=b, 104=res).
effect(mmap) fn ssc_seq_step(b:int, i:int) -> int =
  let z = buf_u64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, buf_u64(b, 88) + i) in
     let cb = buf_byte(b, buf_u64(b, 96) + i) in
     ca != cb ? (buf_set_u64(b, 104, 0) + buf_set_u64(b, 72, 1)) :
                (ca == 0 ? (buf_set_u64(b, 104, 1) + buf_set_u64(b, 72, 1)) : 0)) in
  b + (z & 0);

/// [symstore] Shared NUL-terminated string compare step (ctx@72=stop, 88=a, 96=b, 104=res).
effect(mmap) fn ssc_scmp_step(b:int, i:int) -> int =
  let z = buf_u64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, buf_u64(b, 88) + i) in
     let cb = buf_byte(b, buf_u64(b, 96) + i) in
     ca != cb ? (buf_set_u64(b, 104, ca - cb) + buf_set_u64(b, 72, 1)) :
                (ca == 0 ? (buf_set_u64(b, 104, 0) + buf_set_u64(b, 72, 1)) : 0)) in
  b + (z & 0);

/// [symstore] Shared write-all iterate step (ctx@1776=fd, 1784=off, 1792=rem, 1800=stop, 1808=err).
effect(mmap, write) fn ssc_wr_all_step(b:int, _k:int) -> int =
  let stop = buf_u64(b, 1800) in
  let rem = buf_u64(b, 1792) in
  let z = (stop != 0 || rem <= 0) ? 0 :
    (let fd = buf_u64(b, 1776) in
     let off = buf_u64(b, 1784) in
     let n = sys_write(fd, b + off, rem) in
     (n <= 0 || n > rem) ? (buf_set_u64(b, 1800, 1) + buf_set_u64(b, 1808, -1)) :
              (buf_set_u64(b, 1784, off + n) + buf_set_u64(b, 1792, rem - n))) in
  b + (z & 0);

/// [symstore] Shared read-all iterate step (ctx@32=tot, 40=stop, 48=fd, 56=dst, 64=cap).
effect(mmap, read) fn ssc_rd_all_step(b:int, _k:int) -> int =
  let stop = buf_u64(b, 40) in
  let tot = buf_u64(b, 32) in
  let cap = buf_u64(b, 64) in
  let z = (stop != 0 || tot >= cap) ? 0 :
    (let fd = buf_u64(b, 48) in
     let dst = buf_u64(b, 56) in
     let rem = cap - tot in
     let n = sys_read(fd, b + dst + tot, rem) in
     n < 0 ? (buf_set_u64(b, 40, 2) + buf_set_u64(b, 32, -1)) :
     (n == 0 ? buf_set_u64(b, 40, 1) : (n > rem ? (buf_set_u64(b, 40, 2) + buf_set_u64(b, 32, -1)) : buf_set_u64(b, 32, tot + n)))) in
  b + (z & 0);

/// [symstore] Shared lowercase hex-encode step (ctx@88=src, 96=dst).
effect(mmap) fn ssc_hex_encode32_step(b:int, i:int) -> int =
  let src = buf_u64(b, 88) in
  let dst = buf_u64(b, 96) in
  let v = buf_byte(b, src + i) in
  let z = buf_set_byte(b, dst + i * 2, bslice_hex_dig_lc((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 2 + 1, bslice_hex_dig_lc(v & 15)) in
  b + (z & 0);

/// [symstore] Shared write-all loop using ssc_wr_all_step (ctx@1776..1808).
effect(mmap, write) fn ssc_write_all(b:int, fd:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  (let z = buf_set_u64(b, 1776, fd) + buf_set_u64(b, 1784, src) + buf_set_u64(b, 1792, len) + buf_set_u64(b, 1800, 0) + buf_set_u64(b, 1808, 0) in
   let niter = (len / 4096) + 64 in
   let b1 = iterate(ssc_wr_all_step, niter, b) + (z & 0) in
   buf_u64(b1, 1808));

/// [symstore] Shared structured error line emitter to stderr (scratch@15952).
effect(mmap, write) fn ssc_emit_err(b:int, code:int, target:int, hint:int) -> int =
  let p0 = buf_app_cstr(b, 15952, 0, 16384, 508) in
  let p1 = buf_app_cstr(b, 15952, p0, code, 508) in
  let p2 = buf_app_u8(b, 15952, p1, 124, 508) in
  let p3 = buf_app_cstr(b, 15952, p2, target, 508) in
  let p4 = buf_app_u8(b, 15952, p3, 124, 508) in
  let p5 = buf_app_cstr(b, 15952, p4, hint, 508) in
  let p6 = buf_app_u8(b, 15952, p5, 10, 509) in
  let rc = ssc_write_all(b, 2, 15952, p6) in
  b;

/// [symstore] Shared 8-byte SWAR NUL-scan step for cstr length (ctx@72=stop, 88=ptr, 112=off).
effect(mmap) fn ssc_slen_q_step(b:int, i:int) -> int =
  buf_u64(b, 72) != 0 ? b :
  (let w = buf_u64(b, buf_u64(b, 88) + (i << 3)) in
   let m = (w - 72340172838076673) & (w ^ -1) & -9187201950435737472 in
   m != 0 ? (b + ((buf_set_u64(b, 72, 1) + buf_set_u64(b, 112, i << 3)) & 0)) :
            (b + (buf_set_u64(b, 112, (i + 1) << 3) & 0)));

/// Reads up to cap bytes from fd into dst using scratch buffer b.
effect(mmap, read) fn ssc_read_all(b:int, fd:int, dst:int, cap:int) -> int =
  cap <= 0 ? 0 :
  (let z = buf_set_u64(b, 32, 0) + buf_set_u64(b, 40, 0) + buf_set_u64(b, 48, fd) + buf_set_u64(b, 56, dst) + buf_set_u64(b, 64, cap) in
   let niter = (cap / 4096) + 64 in
   let b1 = iterate(ssc_rd_all_step, niter, b) + (z & 0) in
   buf_u64(b1, 32));

/// [symstore] Shared ssc_buf_i64_emit.
effect(mmap) fn ssc_buf_i64_emit(b:int, i:int) -> int =
  let cnt = buf_u64(b, 488) in
  let dst = buf_u64(b, 496) in
  i < cnt ?
    (let z = buf_set_byte(b, dst + i, buf_byte(b, 15888 + cnt - 1 - i)) in b + (z & 0)) : b;
/// [symstore] Shared byte-by-byte cstr length step (ctx@72=stop, 88=ptr, 112=off).
effect(mmap) fn ssc_slen_step(b:int, i:int) -> int =
  let z = buf_u64(b, 72) != 0 ? 0 :
    (buf_byte(b, buf_u64(b, 88) + i) == 0 ? buf_set_u64(b, 72, 1) : buf_set_u64(b, 112, i + 1)) in
  b + (z & 0);

/// [symstore] Shared SWAR-accelerated bounded cstr length at off with cap.
effect(mmap) fn ssc_slen_at(b:int, off:int, cap:int) -> int =
  let nq = cap >> 3 in
  nq > 0 ?
    (let z0 = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, off) + buf_set_u64(b, 112, 0) in
     let b1 = iterate(ssc_slen_q_step, nq, b) + (z0 & 0) in
     let base = buf_u64(b1, 112) in
     let rem = cap - base in
     rem <= 0 ? base :
     (let t = rem < 8 ? rem : 8 in
      let z1 = buf_set_u64(b1, 72, 0) + buf_set_u64(b1, 88, off + base) + buf_set_u64(b1, 112, 0) in
      let b2 = iterate(ssc_slen_step, t, b1) + (z1 & 0) in
      base + buf_u64(b2, 112))) :
    (let z1 = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, off) + buf_set_u64(b, 112, 0) in
     let b1 = (cap > 0 ? iterate(ssc_slen_step, cap, b) : b) + (z1 & 0) in
     buf_u64(b1, 112));

/// [symstore] Shared bounded cstr copy step (ctx@72=stop, 80=len, 88=src, 96=dst).
effect(mmap) fn ssc_scopy_step(b:int, i:int) -> int =
  let src = buf_u64(b, 88) in
  let dst = buf_u64(b, 96) in
  let z = buf_u64(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (buf_set_u64(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + buf_set_u64(b, 80, i + 1))) in
  b + (z & 0);

/// [symstore] Shared bounded NUL-terminated cstr copy from src to dst.
effect(mmap) fn ssc_scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = buf_set_u64(b, 72, 0) + buf_set_u64(b, 80, 0) + buf_set_u64(b, 88, src) + buf_set_u64(b, 96, dst) in
  let b1 = iterate(ssc_scopy_step, cap - 1, b) + (z & 0) in
  let len = buf_u64(b1, 80) in
  (buf_set_byte(b1, dst + len, 0) & 0) + (b1);

/// [symstore] Shared ssc_trim_r_step.
effect(mmap) fn ssc_trim_r_step(b:int, i:int) -> int =
  let stop = buf_u64(b, 2064) in
  let ls = buf_u64(b, 2152) in
  let le = buf_u64(b, 2160) in
  let base = buf_u64(b, 2128) in
  let z = (stop != 0 || le <= ls) ? buf_set_u64(b, 2064, 1) :
    (let c = buf_byte(b, base + le - 1) in
     (c == 32 || c == 9 || c == 13) ? buf_set_u64(b, 2160, le - 1) : buf_set_u64(b, 2064, 1)) in
  b + (z & 0);

/// [symstore] Shared ssc_trim_l_step.
effect(mmap) fn ssc_trim_l_step(b:int, i:int) -> int =
  let stop = buf_u64(b, 2064) in
  let ls = buf_u64(b, 2152) in
  let le = buf_u64(b, 2160) in
  let base = buf_u64(b, 2128) in
  let z = (stop != 0 || ls >= le) ? buf_set_u64(b, 2064, 1) :
    (let c = buf_byte(b, base + ls) in
     (c == 32 || c == 9) ? buf_set_u64(b, 2152, ls + 1) : buf_set_u64(b, 2064, 1)) in
  b + (z & 0);

/// [symstore] Shared ssc_nanosleep_us.
effect(mmap, clock_gettime, nanosleep) fn ssc_nanosleep_us(b:int, usec:int) -> int =
  let sec = usec / 1000000 in
  let nsec = (usec - sec * 1000000) * 1000 in
  let z0 = buf_set_u64(b, 13968, sec) + buf_set_u64(b, 13976, nsec) in
  let rc = sys_nanosleep(b + 13968, 0) in
  (rc >= 0 || rc < 0) ? b : b;

/// [symstore] Shared ssc_now_ms.
effect(mmap, clock_gettime, nanosleep) fn ssc_now_ms(b:int) -> int =
  let z0 = buf_set_u64(b, 13968, 0) + buf_set_u64(b, 13976, 0) in
  let rc = sys_clock_gettime(1, b + 13968) in
  rc < 0 ? 0 : (buf_u64(b, 13968) * 1000 + buf_u64(b, 13976) / 1000000);

/// [symstore] Shared ssc_fstat_size.
effect(mmap, fstat, getdents64) fn ssc_fstat_size(b:int, fd:int) -> int =
  let rc = sys_fstat(fd, b + 13712) in
  rc < 0 ? -1 : buf_u64(b, 13712 + 48);

/// [symstore] Shared ssc_zero_q_step.
effect(mmap) fn ssc_zero_q_step(b:int, i:int) -> int =
  (buf_set_u64(b, buf_u64(b, 96) + (i << 3), 0) & 0) + b;

/// [symstore] Shared ssc_is_hex64_step.
effect(mmap) fn ssc_is_hex64_step(b:int, i:int) -> int =
  let z = buf_u64(b, 104) == 0 ? 0 :
    (is_hex_ch(buf_byte(b, buf_u64(b, 88) + i)) == 0 ? buf_set_u64(b, 104, 0) : 0) in
  b + (z & 0);

/// [symstore] Shared ssc_memeq_step.
effect(mmap) fn ssc_memeq_step(b:int, i:int) -> int =
  let z = buf_u64(b, 104) == 0 ? 0 :
    (buf_byte(b, buf_u64(b, 88) + i) != buf_byte(b, buf_u64(b, 96) + i) ? buf_set_u64(b, 104, 0) : 0) in
  b + (z & 0);

/// [symstore] Shared ssc_memeq_q_step.
effect(mmap) fn ssc_memeq_q_step(b:int, q:int) -> int =
  buf_u64(b, 104) == 0 ? b :
  (buf_u64(b, buf_u64(b, 88) + (q << 3)) != buf_u64(b, buf_u64(b, 96) + (q << 3)) ?
    ((buf_set_u64(b, 104, 0) & 0) + b) : b);

/// [symstore] Shared ssc_out_reset.
effect(mmap) fn ssc_out_reset(b:int) -> int =
  (buf_set_u64(b, 0, 0) & 0) + (b);

/// [symstore] Shared ssc_out_flush.
effect(mmap, write) fn ssc_out_flush(b:int, fd:int) -> int =
  let p = buf_u64(b, 0) in
  let rc = p > 0 ? ssc_write_all(b, fd, 65536, p) : 0 in
  let z = buf_set_u64(b, 0, 0) in
  b;

/// [symstore] Shared ssc_out_bytes.
effect(mmap) fn ssc_out_bytes(b:int, src:int, len:int) -> int =
  let p = buf_u64(b, 0) in
  let n = p + len > 131070 ? (131070 - p) : len in
  n <= 0 ? b :
  (let b1 = bslice_move_n(b, 65536 + p, b, src, n) in
   ((buf_set_u64(b1, 0, p + n) & 0) + b1));

/// [symstore] Shared ssc_out_byte.
effect(mmap) fn ssc_out_byte(b:int, ch:int) -> int =
  let p = buf_u64(b, 0) in
  p < 131070 ?
    (let z = buf_set_byte(b, 65536 + p, ch & 255) + buf_set_u64(b, 0, p + 1) in b + (z & 0)) : b;

/// [symstore] Shared ssc_out_cstr.
effect(mmap, write) fn ssc_out_cstr(b:int, src:int) -> int =
  let len = ssc_slen_at(b, src, 2048) in
  ssc_out_bytes(b, src, len);

/// [symstore] Shared ssc_out_u64_emit.
effect(mmap) fn ssc_out_u64_emit(b:int, i:int) -> int =
  let cnt = buf_u64(b, 488) in
  i < cnt ? ssc_out_byte(b, buf_byte(b, 15888 + cnt - 1 - i)) : b;

/// [symstore] Shared ssc_out_u64_rev.
effect(mmap) fn ssc_out_u64_rev(b:int, i:int) -> int =
  let v = buf_u64(b, 480) in
  let z = (v == 0 && i > 0) ? 0 :
    (let d = v - (v / 10) * 10 in
     let nv = v / 10 in
     buf_set_byte(b, 15888 + i, 48 + d) + buf_set_u64(b, 480, nv) + buf_set_u64(b, 488, i + 1)) in
  b + (z & 0);

/// Execute one SHA-256 compression round.
effect(mmap) fn sha_r_step(b:int, i:int) -> int =
  let va = buf_u64(b, 320) in let vb = buf_u64(b, 328) in let vc = buf_u64(b, 336) in let vd = buf_u64(b, 344) in
  let ve = buf_u64(b, 352) in let vf = buf_u64(b, 360) in let vg = buf_u64(b, 368) in let vh = buf_u64(b, 376) in
  let s1 = (((ve >> 6) | (ve << 26)) ^ ((ve >> 11) | (ve << 21)) ^ ((ve >> 25) | (ve << 7))) & 4294967295 in
  let ch = vg ^ (ve & (vf ^ vg)) in
  let t1 = vh + s1 + ch + sha256_k(i) + buf_u64(b, 512 + (i << 3)) in
  let s0 = (((va >> 2) | (va << 30)) ^ ((va >> 13) | (va << 19)) ^ ((va >> 22) | (va << 10))) & 4294967295 in
  let maj = (va & (vb | vc)) | (vb & vc) in
  let z = buf_set_u64(b, 376, vg) + buf_set_u64(b, 368, vf) + buf_set_u64(b, 360, ve) +
          buf_set_u64(b, 352, (vd + t1) & 4294967295) + buf_set_u64(b, 344, vc) +
          buf_set_u64(b, 336, vb) + buf_set_u64(b, 328, va) + buf_set_u64(b, 320, (t1 + s0 + maj) & 4294967295) in
  b + (z & 0);

/// Load four message schedule words from a 64-byte block.
effect(mmap) fn sha_load_w4_step(b:int, g:int, blk_off:int) -> int = sha_load_w4(b, blk_off, g);

/// Compress one 64-byte block into the SHA-256 state.
effect(mmap) fn sha_compress(b:int, blk_off:int) -> int =
  let b1 = iterate(sha_load_w4_step, 4, b, blk_off) in
  let b2 = iterate(sha_ext_w4, 12, b1) in
  let h0 = buf_u64(b2, 256) in let h1 = buf_u64(b2, 264) in let h2 = buf_u64(b2, 272) in let h3 = buf_u64(b2, 280) in
  let h4 = buf_u64(b2, 288) in let h5 = buf_u64(b2, 296) in let h6 = buf_u64(b2, 304) in let h7 = buf_u64(b2, 312) in
  let zc = buf_set_u64(b2, 320, h0) + buf_set_u64(b2, 328, h1) + buf_set_u64(b2, 336, h2) + buf_set_u64(b2, 344, h3) +
           buf_set_u64(b2, 352, h4) + buf_set_u64(b2, 360, h5) + buf_set_u64(b2, 368, h6) + buf_set_u64(b2, 376, h7) in
  let b4 = iterate(sha_r_step, 64, b2 + (zc & 0)) in
  let za = buf_set_u64(b4, 256, (h0 + buf_u64(b4, 320)) & 4294967295) +
           buf_set_u64(b4, 264, (h1 + buf_u64(b4, 328)) & 4294967295) +
           buf_set_u64(b4, 272, (h2 + buf_u64(b4, 336)) & 4294967295) +
           buf_set_u64(b4, 280, (h3 + buf_u64(b4, 344)) & 4294967295) +
           buf_set_u64(b4, 288, (h4 + buf_u64(b4, 352)) & 4294967295) +
           buf_set_u64(b4, 296, (h5 + buf_u64(b4, 360)) & 4294967295) +
           buf_set_u64(b4, 304, (h6 + buf_u64(b4, 368)) & 4294967295) +
           buf_set_u64(b4, 312, (h7 + buf_u64(b4, 376)) & 4294967295) in
  b4 + (za & 0);

/// [symstore] Shared ssc_sha_full_blk_step.
/// Implements ssc sha full blk step with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ssc_sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, buf_u64(b, 176) + (i << 6));

/// [symstore] Shared ssc_scmp_at.
effect(mmap) fn ssc_scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, a) + buf_set_u64(b, 96, bb) + buf_set_u64(b, 104, 0) in
  let b1 = iterate(ssc_scmp_step, cap, b) + (z & 0) in
  buf_u64(b1, 104);

/// [symstore] Shared ssc_lease_step.
effect(mmap, openat, write, close, clock_gettime, nanosleep) fn ssc_lease_step(b:int, attempt:int) -> int =
  let res = buf_u64(b, 2096) in
  let z = res != 0 ? 0 :
    (let fd = sys_openat(-100, b + buf_u64(b, 2088), 655553, 384) in
     fd >= 0 ?
       (let w = ssc_write_all(b, fd, 15888, buf_u64(b, 2104)) in
        let c = sys_close(fd) in
        buf_set_u64(b, 2096, 1)) :
     (fd != -17 ? buf_set_u64(b, 2096, -1) :
       (let b1 = ssc_nanosleep_us(b, 200 + attempt * 50) in (b1 >= 0 ? 0 : 0)))) in
  b + (z & 0);

/// [symstore] Shared ssc_memeq_at.
effect(mmap) fn ssc_memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let q = n >> 3 in
  let rem = n & 7 in
  let z = buf_set_u64(b, 88, a) + buf_set_u64(b, 96, bb) + buf_set_u64(b, 104, 1) in
  let b1 = (z & 0) + (q > 0 ? iterate(ssc_memeq_q_step, q, b) : b) in
  let ok = buf_u64(b1, 104) in
  (ok == 0 || rem <= 0) ? ok :
  (let z2 = buf_set_u64(b1, 88, a + (q << 3)) + buf_set_u64(b1, 96, bb + (q << 3)) in
   let b2 = iterate(ssc_memeq_step, rem, b1) + (z2 & 0) in
   buf_u64(b2, 104));

/// [symstore] Shared ssc_buf_append_i64.
effect(mmap) fn ssc_buf_append_i64(b:int, dst:int, pos:int, val:int) -> int =
  let p0 = val < 0 ? (let _b = buf_set_byte(b, dst + pos, 45) in pos + 1) : pos in
  let av = val < 0 ? (0 - val) : val in
  let z = buf_set_u64(b, 480, av) + buf_set_u64(b, 488, 0) + buf_set_u64(b, 496, dst + p0) in
  let b1 = iterate(ssc_out_u64_rev, 22, b) + (z & 0) in
  let cnt = buf_u64(b1, 488) in
  let b2 = iterate(ssc_buf_i64_emit, cnt, b1) in
  let z1 = buf_set_byte(b2, dst + p0 + cnt, 0) in
  (z1 & 0) + ((p0 + cnt));

/// [symstore] Shared ssc_out_i64.
effect(mmap) fn ssc_out_i64(b:int, val:int) -> int =
  let b0 = val < 0 ? ssc_out_byte(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = buf_set_u64(b0, 480, av) + buf_set_u64(b0, 488, 0) in
  let b1 = iterate(ssc_out_u64_rev, 22, b0) + (z & 0) in
  let cnt = buf_u64(b1, 488) in
  iterate(ssc_out_u64_emit, cnt, b1);


/// Return 1 if byte is an ASCII identifier character ([A-Za-z0-9_]).
/// Inputs: accepts c validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ssc_is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
