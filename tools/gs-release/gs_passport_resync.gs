import "std/slice.gs";
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs";

// Pure-GS zero-libc in-place passport resync prototype (Goal #4 Wave 1 #4).
// Rewrites /usr/local/bin/gs-passport-resync (181L Python 3).
// Preserves exact line spacing, key order, and never modifies evolve_contract.
// Zero direct recursion: all loops use iterate(...).
// Strict canonical invariants: fn params <= 6, iterate() nargs <= 6, zero-libc.
//
// Buffer layout inside sys_mmap_rw(5242880) (~5 MiB):
//   b +       0 ..    4095 : SHA-256 ctx (hex digest at b + 240 .. b + 303)
//   b +    4096 ..    4351 : stat buf (256 B)
//   b +    4352 ..    4863 : rel_path C-string (512 B)
//   b +    4864 ..    5375 : tmp_path C-string (512 B)
//   b +    5376 ..    5887 : passport_path C-string (512 B)
//   b +    5888 ..    5951 : expected 64-hex digest (64 B)
//   b +    5952 ..    6143 : state & scratch slots (u32/u64)
//   b +    6144 ..    6399 : literal string slots
//   b +    8192 ..   73727 : file read chunk buffer (65536 B)
//   b +   73728 .. 2170879 : input passport jsonl buffer (max 2 MiB)
//   b + 2170880 .. 4268031 : output passport jsonl buffer (max 2 MiB)

/// Read a 32-bit unsigned state slot.
effect(mmap) fn pr_get(b:int, off:int) -> int = s256_get_u32(b, off);

/// Write a 32-bit unsigned state slot.
effect(mmap) fn pr_set(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);

/// Increment a 32-bit unsigned state slot.
effect(mmap) fn pr_inc(b:int, off:int) -> int = s256_set_u32(b, off, s256_get_u32(b, off) + 1);

/// Check whether byte c is a lowercase/uppercase ASCII hex digit.
fn pr_is_hex(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70) ? 1 : 0;

/// Lowercase an ASCII hex byte.
fn pr_low_hex(c:int) -> int = (c >= 65 && c <= 70) ? (c + 32) : c;

/// Copy a NUL-terminated literal string into buffer offset dst, returning length.
effect(mmap) fn pr_copy_cstr_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let src = rd_u64_le(b, 6032) in
  let dst = pr_get(b, 6040) in
  let ch = buf_byte(src, i) in
  ch == 0 ? (let _z = buf_set_byte(b, dst + i, 0) in i + (_z & 0)) :
  (let _w = buf_set_byte(b, dst + i, ch) in (0 - 1) + (_w & 0));

/// Copy C-string src to b+dst (max 510 bytes), returning byte length.
effect(mmap) fn pr_copy_cstr(b:int, dst:int, src:int) -> int =
  let _s = wr_u64_le(b, 6032, src) in
  let _d = pr_set(b, 6040, dst) in
  let n = iterate(pr_copy_cstr_step, 510, 0 - 1, b) in
  n < 0 ? (let _z = buf_set_byte(b, dst, 0) in 0 + ((_s + _d + _z) & 0)) :
  n + ((_s + _d) & 0);

/// Copy byte range from input/scratch into b+dst step.
effect(mmap) fn pr_memcpy_step(acc:int, i:int, b:int) -> int =
  let src = rd_u64_le(b, 6032) in
  let dst = rd_u64_le(b, 6024) in
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

/// Copy n bytes from absolute address src to dst.
effect(mmap) fn pr_memcpy(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _s = wr_u64_le(b, 6032, src) in
  let _d = wr_u64_le(b, 6024, dst) in
  iterate(pr_memcpy_step, n, 0, b) + ((_s + _d) & 0);

/// Compare literal bytes step.
effect(mmap) fn pr_match_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let pos = pr_get(b, 6040) in
  let s = rd_u64_le(b, 6032) in
  buf_byte(b, pos + i) == buf_byte(s, i) ? 1 : 0;

/// Match literal s of length slen at b+pos within limit lim.
effect(mmap) fn pr_match_lit(b:int, pos:int, lim:int, s:int, slen:int) -> int =
  pos + slen > lim ? 0 :
  let _p = pr_set(b, 6040, pos) in
  let _s = wr_u64_le(b, 6032, s) in
  iterate(pr_match_step, slen, 1, b) + ((_p + _s) & 0);

/// Search for literal s in [start, end) step.
effect(mmap) fn pr_find_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = pr_get(b, 6048) in
  let end = pr_get(b, 6052) in
  let slen = pr_get(b, 6044) in
  let s = rd_u64_le(b, 6032) in
  let pos = start + i in
  pos + slen > end ? (0 - 1) :
  buf_byte(b, pos) != buf_byte(s, 0) ? (0 - 1) :
  pr_match_lit(b, pos, end, s, slen) == 1 ? pos : (0 - 1);

/// Search for literal s of length slen inside b[start..end).
effect(mmap) fn pr_find_lit(b:int, start:int, end:int, s:int, slen:int) -> int =
  let span = end - start - slen + 1 in
  span <= 0 ? (0 - 1) :
  let _a = pr_set(b, 6048, start) in
  let _e = pr_set(b, 6052, end) in
  let _l = pr_set(b, 6044, slen) in
  let _s = wr_u64_le(b, 6032, s) in
  iterate(pr_find_step, span, 0 - 1, b) + ((_a + _e + _l + _s) & 0);

/// Find newline byte in b[start..end) step.
effect(mmap) fn pr_nl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = pr_get(b, 6048) in
  buf_byte(b, start + i) == 10 ? (start + i) : (0 - 1);

/// Find next newline byte in b[start..end), returning -1 if none.
effect(mmap) fn pr_find_nl(b:int, start:int, end:int) -> int =
  let span = end - start in
  span <= 0 ? (0 - 1) :
  let _a = pr_set(b, 6048, start) in
  let fast = span < 4096 ? span : 4096 in
  let r = iterate(pr_nl_step, fast, 0 - 1, b) in
  (r >= 0 || fast == span) ? (r + (_a & 0)) :
  let _a2 = pr_set(b, 6048, start + fast) in
  iterate(pr_nl_step, span - fast, 0 - 1, b) + ((_a + _a2) & 0);

/// Skip ASCII spaces and tabs step.
effect(mmap) fn pr_skip_ws_step(pos:int, i:int, b:int) -> int =
  let lim = pr_get(b, 6052) in
  pos >= lim ? pos :
  let c = buf_byte(b, pos) in
  (c == 32 || c == 9) ? (pos + 1) : pos;

/// Skip spaces/tabs starting at b+pos up to b+lim.
effect(mmap) fn pr_skip_ws(b:int, pos:int, lim:int) -> int =
  let _e = pr_set(b, 6052, lim) in
  iterate(pr_skip_ws_step, 32, pos, b) + (_e & 0);

/// Compare 64-byte hex digest at b+240 with expected digest at b+5888.
effect(mmap) fn pr_eq_hex64_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 240 + i) == pr_low_hex(buf_byte(b, 5888 + i))) ? 1 : 0;

/// Format unsigned integer digits backwards into b+6131.
effect(mmap) fn pr_fmt_u64_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  let _w = buf_set_byte(b, 6131 - i, 48 + (v % 10)) in
  (v / 10) + (_w & 0);

/// Measure formatted unsigned integer digit length at b+6131.
effect(mmap) fn pr_fmt_len_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 6131 - i) == 0 ? acc : (i + 1);

/// Clear b+6112..6131 and write formatted decimal integer v into b+6112..; returns len.
effect(mmap) fn pr_fmt_u64(b:int, v:int) -> int =
  let _z0 = wr_u64_le(b, 6112, 0) in
  let _z1 = wr_u64_le(b, 6120, 0) in
  let _z2 = pr_set(b, 6128, 0) in
  v == 0 ? (let _w = buf_set_byte(b, 6131, 48) in 1 + ((_z0 + _z1 + _z2 + _w) & 0)) :
  let _d = iterate(pr_fmt_u64_step, 20, v, b) in
  let n = iterate(pr_fmt_len_step, 20, 0, b) in
  n + ((_z0 + _z1 + _z2 + _d) & 0);

/// Write decimal representation of v to stdout.
effect(write, mmap) fn pr_write_u64(b:int, v:int) -> int =
  let n = pr_fmt_u64(b, v) in
  sys_write(1, b + 6132 - n, n);


/// Append byte c to output buffer at offset out_len stored in slot 6000.
effect(mmap) fn pr_out_byte(b:int, c:int) -> int =
  let o = pr_get(b, 6000) in
  o >= 2097150 ? 0 :
  let _w = buf_set_byte(b, 2170880 + o, c) in
  pr_set(b, 6000, o + 1) + (_w & 0);

/// Append n bytes from b+src to output buffer.
effect(mmap) fn pr_out_slice(b:int, src:int, n:int) -> int =
  let o = pr_get(b, 6000) in
  (n <= 0 || o + n >= 2097150) ? 0 :
  let _c = pr_memcpy(b, b + 2170880 + o, b + src, n) in
  pr_set(b, 6000, o + n) + (_c & 0);

/// Stream-read and SHA-256 hash a chunk from fd stored in slot 6104.
effect(read, mmap) fn pr_hash_chunk_step(tot:int, i:int, b:int) -> int =
  pr_get(b, 6108) == 1 ? tot :
  let fd = pr_get(b, 6104) in
  let nr = sys_read(fd, b + 8192, 65536) in
  nr <= 0 ? ((pr_set(b, 6108, 1) & 0) + tot) :
  let _u = s256_update(b, b + 8192, nr) in
  tot + nr + (_u & 0);


/// Compute FNV-1a-style 64-bit hash1 of rel_path b+4352 len plen step.
effect(mmap) fn pr_sc_h1_step(h:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4352 + i) in
  ((h ^ c) * 1099511628211) & 9223372036854775807;

/// Compute secondary djb2-style 64-bit hash2 of rel_path b+4352 len plen step.
effect(mmap) fn pr_sc_h2_step(h:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4352 + i) in
  ((h * 131 + c) + 1) & 9223372036854775807;

/// Copy 64-byte hex digest between b+src and b+dst step.
effect(mmap) fn pr_sc_cp64_step(acc:int, i:int, b:int) -> int =
  let src = pr_get(b, 6032) in
  let dst = pr_get(b, 6024) in
  let _w = buf_set_byte(b, dst + i, buf_byte(b, src + i)) in
  acc + (_w & 0);

/// Copy 64 bytes from b+src to b+dst.
effect(mmap) fn pr_sc_cp64(b:int, dst:int, src:int) -> int =
  let _s = pr_set(b, 6032, src) in
  let _d = pr_set(b, 6024, dst) in
  iterate(pr_sc_cp64_step, 64, 0, b) + ((_s + _d) & 0);

/// Compute and store (h1, h2) for rel_path b+4352 of length plen.
effect(mmap) fn pr_sc_hash_path(b:int, plen:int) -> int =
  let h1r = iterate(pr_sc_h1_step, plen, 1469598103934665603, b) in
  let h1 = h1r == 0 ? 1 : h1r in
  let h2 = iterate(pr_sc_h2_step, plen, 5381, b) in
  let _1 = wr_u64_le(b, 6160, h1) in
  let _2 = wr_u64_le(b, 6168, h2) in
  h1 + ((_1 + _2) & 0);

/// Linear-probe lookup (16 probes) in GSPCRS01 table at b+4300032.
effect(mmap) fn pr_sc_lookup_step(hit:int, i:int, b:int) -> int =
  hit >= 0 ? hit :
  let h1 = rd_u64_le(b, 6160) in
  let h2 = rd_u64_le(b, 6168) in
  let slot = (h1 + i) & 2047 in
  let off = 4300032 + (slot * 128) in
  let sh1 = rd_u64_le(b, off) in
  sh1 == 0 ? (0 - 2) :
  (sh1 == h1 &&
   rd_u64_le(b, off + 8) == h2 &&
   rd_u64_le(b, off + 16) == rd_u64_le(b, 4096) &&
   rd_u64_le(b, off + 24) == rd_u64_le(b, 4096 + 48) &&
   rd_u64_le(b, off + 32) == rd_u64_le(b, 4096 + 88) &&
   rd_u64_le(b, off + 40) == rd_u64_le(b, 4096 + 96)) ? off : (0 - 1);

/// Linear-probe insert/update (16 probes) in GSPCRS01 table at b+4300032.
effect(mmap) fn pr_sc_store_step(done:int, i:int, b:int) -> int =
  done == 1 ? 1 :
  let h1 = rd_u64_le(b, 6160) in
  let h2 = rd_u64_le(b, 6168) in
  let slot = (h1 + i) & 2047 in
  let off = 4300032 + (slot * 128) in
  let sh1 = rd_u64_le(b, off) in
  let sh2 = rd_u64_le(b, off + 8) in
  (sh1 == 0 || (sh1 == h1 && sh2 == h2)) ? (
    let _1 = wr_u64_le(b, off, h1) in
    let _2 = wr_u64_le(b, off + 8, h2) in
    let _3 = wr_u64_le(b, off + 16, rd_u64_le(b, 4096)) in
    let _4 = wr_u64_le(b, off + 24, rd_u64_le(b, 4096 + 48)) in
    let _5 = wr_u64_le(b, off + 32, rd_u64_le(b, 4096 + 88)) in
    let _6 = wr_u64_le(b, off + 40, rd_u64_le(b, 4096 + 96)) in
    let _7 = pr_sc_cp64(b, off + 64, 240) in
    1 + ((_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
  ) : 0;

/// Load GSPCRS01 stat cache from b+6304; initializes empty header on miss/bad magic.
effect(openat, read, close, mmap) fn pr_sc_load(b:int) -> int =
  let _d0 = pr_set(b, 6148, 0) in
  let _h0 = pr_set(b, 6152, 0) in
  let _m0 = pr_set(b, 6156, 0) in
  let fd = sys_openat(0 - 100, b + 6304, 131072, 0) in
  fd < 0 ? (
    let _mg = wr_u64_le(b, 4300000, 3544425624171254599) in
    0 + ((_d0 + _h0 + _m0 + _mg) & 0)
  ) :
  let nr = sys_read(fd, b + 4300000, 262176) in
  let _cl = sys_close(fd) in
  (nr == 262176 && rd_u64_le(b, 4300000) == 3544425624171254599) ?
  (1 + ((_d0 + _h0 + _m0 + _cl) & 0)) :
  (let _mg = wr_u64_le(b, 4300000, 3544425624171254599) in
   let _z = pr_set(b, 6148, 1) in
   0 + ((_d0 + _h0 + _m0 + _cl + _mg + _z) & 0));

/// Atomically persist GSPCRS01 stat cache when enabled and dirty.
effect(openat, write, fsync, close, rename, unlink, mmap) fn pr_sc_save(b:int, clen:int) -> int =
  (pr_get(b, 6144) == 0 || pr_get(b, 6148) == 0 || clen <= 0) ? 0 :
  let _1 = pr_memcpy(b, b + 6816, b + 6304, clen) in
  let _2 = bslice_pack8(b, 6816 + clen, 1852399918, 4) in
  let _3 = buf_set_byte(b, 6816 + clen + 4, 0) in
  let fd = sys_openat(0 - 100, b + 6816, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let wr = sys_write(fd, b + 4300000, 262176) in
  let fs = wr == 262176 ? sys_fsync(fd) : (0 - 1) in
  let cl = sys_close(fd) in
  (wr != 262176 || fs != 0 || cl != 0) ?
    (let _u = sys_unlink(b + 6816) in (0 - 2) + ((_1 + _2 + _3 + _u) & 0)) :
  let rn = sys_rename(b + 6816, b + 6304) in
  rn != 0 ? (let _u = sys_unlink(b + 6816) in (0 - 3) + ((_1 + _2 + _3 + _u) & 0)) :
  0 + ((_1 + _2 + _3) & 0);

/// Open regular file at path, compute byte size and SHA-256 hex digest at b+240..303.
/// Returns byte size >= 0 on success, -1 on failure.
effect(openat, read, close, mmap) fn pr_hash_file(b:int, path:int, plen:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode & 61440) == 32768 && sz <= 268435456) ? 1 : 0 in
  let sc_on = (ok == 1 && pr_get(b, 6144) == 1) ? 1 : 0 in
  let _hp = sc_on == 1 ? pr_sc_hash_path(b, plen) : 0 in
  let hit = sc_on == 1 ? iterate(pr_sc_lookup_step, 16, 0 - 1, b) : (0 - 1) in
  hit >= 0 ? (
    let _cp = pr_sc_cp64(b, 240, hit + 64) in
    let _hi = pr_inc(b, 6152) in
    let _cl = sys_close(fd) in
    sz + ((_hp + _cp + _hi + _cl) & 0)
  ) : (
    let _in = ok == 1 ? s256_init(b) : 0 in
    let _fd = pr_set(b, 6104, fd) in
    let _dn = pr_set(b, 6108, ok == 1 ? 0 : 1) in
    let got = ok == 1 ? iterate(pr_hash_chunk_step, 256, 0, b) : (0 - 1) in
    let _cl = sys_close(fd) in
    (ok == 0 || got != sz) ? (0 - 1) :
    let _fn = s256_final_hex(b) in
    let _st = sc_on == 1 ? (
      let _su = iterate(pr_sc_store_step, 16, 0, b) in
      let _dr = pr_set(b, 6148, 1) in
      let _mi = pr_inc(b, 6156) in
      0 + ((_su + _dr + _mi) & 0)
    ) : 0 in
    sz + ((_hp + _in + _fd + _dn + _cl + _fn + _st) & 0)
  );

/// Copy quoted path string characters into b+4352 step.
effect(mmap) fn pr_copy_path_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let ps = pr_get(b, 6056) in
  let le = pr_get(b, 6060) in
  ps + i >= le ? (0 - 2) :
  let c = buf_byte(b, ps + i) in
  c == 34 ? (let _z = buf_set_byte(b, 4352 + i, 0) in i + (_z & 0)) :
  (let _w = buf_set_byte(b, 4352 + i, c) in (0 - 1) + (_w & 0));

/// Extract JSON string field after key literal in line b[ls..le) into b+4352.
/// Returns length > 0 on success, 0 if missing.
effect(mmap) fn pr_extract_path_key(b:int, ls:int, le:int, kptr:int, klen:int) -> int =
  let p = pr_find_lit(b, ls, le, kptr, klen) in
  p < 0 ? 0 :
  let q = pr_skip_ws(b, p + klen, le) in
  (q >= le || buf_byte(b, q) != 58) ? 0 :
  let r = pr_skip_ws(b, q + 1, le) in
  (r >= le || buf_byte(b, r) != 34) ? 0 :
  let _ps = pr_set(b, 6056, r + 1) in
  let _le = pr_set(b, 6060, le) in
  let plen = iterate(pr_copy_path_step, 510, 0 - 1, b) in
  plen > 0 ? (plen + ((_ps + _le) & 0)) : 0;

/// Parse decimal digits at b+pos into slot 6072 (value) and return digit count.
effect(mmap) fn pr_parse_u64_step(cnt:int, i:int, b:int) -> int =
  let ps = pr_get(b, 6056) in
  let le = pr_get(b, 6060) in
  cnt != i ? cnt :
  ps + i >= le ? cnt :
  let c = buf_byte(b, ps + i) in
  (c < 48 || c > 57) ? cnt :
  let cur = rd_u64_le(b, 6072) in
  let _w = wr_u64_le(b, 6072, cur * 10 + (c - 48)) in
  (cnt + 1) + (_w & 0);

/// Extract top-level "source_bytes" integer value, start offset (slot 6064), and length (slot 6068).
/// Returns 1 on success, 0 if missing.
effect(mmap) fn pr_extract_bytes(b:int, ls:int, le:int) -> int =
  let p = pr_find_lit(b, ls, le, b + 6224, 14) in
  p < 0 ? 0 :
  let q = pr_skip_ws(b, p + 14, le) in
  (q >= le || buf_byte(b, q) != 58) ? 0 :
  let r = pr_skip_ws(b, q + 1, le) in
  let _z = wr_u64_le(b, 6072, 0) in
  let _ps = pr_set(b, 6056, r) in
  let _le = pr_set(b, 6060, le) in
  let cnt = iterate(pr_parse_u64_step, 20, 0, b) in
  cnt <= 0 ? 0 :
  let _s = pr_set(b, 6064, r) in
  let _l = pr_set(b, 6068, cnt) in
  1 + ((_z + _ps + _le + _s + _l) & 0);

/// Copy 64 hex bytes into b+5888 step.
effect(mmap) fn pr_copy_hex_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(b, pr_get(b, 6056) + i) in
  pr_is_hex(c) == 1 ? (let _w = buf_set_byte(b, 5888 + i, c) in 1 + (_w & 0)) : 0;

/// Extract top-level "source_sha256" 64-hex offset (slot 6080) and copy into b+5888.
/// Returns 1 on success, 0 if missing.
effect(mmap) fn pr_extract_sha(b:int, ls:int, le:int) -> int =
  let p = pr_find_lit(b, ls, le, b + 6256, 15) in
  p < 0 ? 0 :
  let q = pr_skip_ws(b, p + 15, le) in
  (q >= le || buf_byte(b, q) != 58) ? 0 :
  let r = pr_skip_ws(b, q + 1, le) in
  (r + 65 > le || buf_byte(b, r) != 34) ? 0 :
  let hs = r + 1 in
  let _p = pr_set(b, 6056, hs) in
  let ok = iterate(pr_copy_hex_step, 64, 1, b) in
  (ok == 1 && buf_byte(b, hs + 64) == 34) ? (
    let _o = pr_set(b, 6080, hs) in
    1 + ((_p + _o) & 0)
  ) : 0;

/// Copy line with replaced source_bytes and source_sha256 into output buffer.
effect(mmap) fn pr_emit_updated_line(b:int, ls:int, le:int, sz:int) -> int =
  let bs = pr_get(b, 6064) in
  let bl = pr_get(b, 6068) in
  let be = bs + bl in
  let hs = pr_get(b, 6080) in
  let he = hs + 64 in
  let nlen = pr_fmt_u64(b, sz) in
  bs < hs ? (
    let _1 = pr_out_slice(b, ls, bs - ls) in
    let _2 = pr_out_slice(b, 6132 - nlen, nlen) in
    let _3 = pr_out_slice(b, be, hs - be) in
    let _4 = pr_out_slice(b, 240, 64) in
    pr_out_slice(b, he, le - he) + ((_1 + _2 + _3 + _4) & 0)
  ) : (
    let _1 = pr_out_slice(b, ls, hs - ls) in
    let _2 = pr_out_slice(b, 240, 64) in
    let _3 = pr_out_slice(b, he, bs - he) in
    let _4 = pr_out_slice(b, 6132 - nlen, nlen) in
    pr_out_slice(b, be, le - be) + ((_1 + _2 + _3 + _4) & 0)
  );

/// Append n bytes from src_ptr into deferred drift report buffer at b+4600000 (max 262144 B).
effect(mmap) fn pr_rep_bytes(b:int, src_ptr:int, n:int) -> int =
  let rl = pr_get(b, 8020) in
  (rl + n > 262144) ? rl :
  let _cp = pr_memcpy(b, b + 4600000 + rl, src_ptr, n) in
  let _st = pr_set(b, 8020, rl + n) in
  (rl + n) + ((_cp + _st) & 0);

/// Append decimal u64 v into deferred drift report buffer.
effect(mmap) fn pr_rep_u64(b:int, v:int) -> int =
  let n = pr_fmt_u64(b, v) in
  pr_rep_bytes(b, b + 6132 - n, n);

/// Append literal "  DRIFT L" (9 B) into deferred drift report buffer.
effect(mmap) fn pr_rep_drift_hdr(b:int) -> int =
  let rl = pr_get(b, 8020) in
  (rl + 9 > 262144) ? rl :
  let _1 = bslice_pack8(b, 4600000 + rl, 2329564187984142368, 8) in
  let _2 = buf_set_byte(b, 4600000 + rl + 8, 76) in
  let _st = pr_set(b, 8020, rl + 9) in
  (rl + 9) + ((_1 + _2 + _st) & 0);

/// Append literal " bytes=" (7 B) into deferred drift report buffer.
effect(mmap) fn pr_rep_bytes_lbl(b:int) -> int =
  let rl = pr_get(b, 8020) in
  (rl + 7 > 262144) ? rl :
  let _1 = bslice_pack8(b, 4600000 + rl, 17296853162353184, 7) in
  let _st = pr_set(b, 8020, rl + 7) in
  (rl + 7) + ((_1 + _st) & 0);

/// Append literal " sha=" (5 B) into deferred drift report buffer.
effect(mmap) fn pr_rep_sha_lbl(b:int) -> int =
  let rl = pr_get(b, 8020) in
  (rl + 5 > 262144) ? rl :
  let _1 = bslice_pack8(b, 4600000 + rl, 263627240224, 5) in
  let _st = pr_set(b, 8020, rl + 5) in
  (rl + 5) + ((_1 + _st) & 0);

/// Append short ASCII punct/space: ch1 (and optional ch2 if > 0) into deferred drift report buffer.
effect(mmap) fn pr_rep_ch(b:int, ch1:int, ch2:int) -> int =
  let rl = pr_get(b, 8020) in
  let n = ch2 > 0 ? 2 : 1 in
  (rl + n > 262144) ? rl :
  let _1 = buf_set_byte(b, 4600000 + rl, ch1) in
  let _2 = ch2 > 0 ? buf_set_byte(b, 4600000 + rl + 1, ch2) : 0 in
  let _st = pr_set(b, 8020, rl + n) in
  (rl + n) + ((_1 + _2 + _st) & 0);

/// Emit one drift/update report line (deferred in --check mode for summary-first output).
effect(write, mmap) fn pr_report_change(b:int, plen:int, lno:int, sz:int) -> int =
  let apply = pr_get(b, 6092) in
  apply == 1 ? (
    let _h = sys_write(1, "  UPDATED L", 11) in
    let _l = pr_write_u64(b, lno) in
    let _s1 = sys_write(1, " ", 1) in
    let _p = sys_write(1, b + 4352, plen) in
    let _s2 = sys_write(1, " bytes=", 7) in
    let _ob = pr_write_u64(b, rd_u64_le(b, 6072)) in
    let _ar = sys_write(1, "->", 2) in
    let _nb = pr_write_u64(b, sz) in
    let _s3 = sys_write(1, " sha=", 5) in
    let _os = sys_write(1, b + 5888, 12) in
    let _a2 = sys_write(1, "->", 2) in
    let _ns = sys_write(1, b + 240, 12) in
    let _nl = sys_write(1, "\n", 1) in
    0 + ((_h + _l + _s1 + _p + _s2 + _ob + _ar + _nb + _s3 + _os + _a2 + _ns + _nl) & 0)
  ) : (
    let _h = pr_rep_drift_hdr(b) in
    let _l = pr_rep_u64(b, lno) in
    let _s1 = pr_rep_ch(b, 32, 0) in
    let _p = pr_rep_bytes(b, b + 4352, plen) in
    let _s2 = pr_rep_bytes_lbl(b) in
    let _ob = pr_rep_u64(b, rd_u64_le(b, 6072)) in
    let _ar = pr_rep_ch(b, 45, 62) in
    let _nb = pr_rep_u64(b, sz) in
    let _s3 = pr_rep_sha_lbl(b) in
    let _os = pr_rep_bytes(b, b + 5888, 12) in
    let _a2 = pr_rep_ch(b, 45, 62) in
    let _ns = pr_rep_bytes(b, b + 240, 12) in
    let _nl = pr_rep_ch(b, 10, 0) in
    0 + ((_h + _l + _s1 + _p + _s2 + _ob + _ar + _nb + _s3 + _os + _a2 + _ns + _nl) & 0)
  );

/// Process a single passport JSONL line b[ls..le).
effect(openat, read, close, write, mmap) fn pr_process_line(b:int, ls:int, le:int, lno:int) -> int =
  le <= ls ? 0 :
  let p1 = pr_extract_path_key(b, ls, le, b + 6176, 6) in
  let plen = p1 > 0 ? p1 : pr_extract_path_key(b, ls, le, b + 6192, 13) in
  plen <= 0 ? pr_out_slice(b, ls, le - ls) :
  let has_b = pr_extract_bytes(b, ls, le) in
  let has_s = has_b == 1 ? pr_extract_sha(b, ls, le) : 0 in
  (has_b == 0 || has_s == 0) ? pr_out_slice(b, ls, le - ls) :
  let sz = pr_hash_file(b, b + 4352, plen) in
  sz < 0 ? pr_out_slice(b, ls, le - ls) :
  let _ck = pr_inc(b, 6084) in
  let old_b = rd_u64_le(b, 6072) in
  let sha_eq = iterate(pr_eq_hex64_step, 64, 1, b) in
  (old_b == sz && sha_eq == 1) ? (pr_out_slice(b, ls, le - ls) + (_ck & 0)) :
  let _dr = pr_inc(b, 6088) in
  let _rp = pr_report_change(b, plen, lno, sz) in
  pr_get(b, 6092) == 1 ? (pr_emit_updated_line(b, ls, le, sz) + ((_ck + _dr + _rp) & 0)) :
  (pr_out_slice(b, ls, le - ls) + ((_ck + _dr + _rp) & 0));

/// Loop over passport lines step.
effect(openat, read, close, write, mmap) fn pr_line_step(pos:int, i:int, b:int) -> int =
  let tot = pr_get(b, 6004) in
  pos >= tot ? pos :
  let nl = pr_find_nl(b, pos, tot) in
  let le = nl < 0 ? tot : (nl + 1) in
  let _pr = pr_process_line(b, pos, le, i + 1) in
  le + (_pr & 0);

/// Initialize literal JSON key strings in buffer scratch space b+6176..6287.
effect(mmap) fn pr_init_lits(b:int) -> int =
  let _l0_0 = bslice_pack8(b, 6176, 37832024485922, 6) in
  let _l1_0 = bslice_pack8(b, 6192, 6874009749498589986, 8) in
  let _l1_1 = bslice_pack8(b, 6200, 147781345648, 5) in
  let _l2_0 = bslice_pack8(b, 6224, 6874009749498589986, 8) in
  let _l2_1 = bslice_pack8(b, 6232, 37879018715490, 6) in
  let _l3_0 = bslice_pack8(b, 6256, 6874009749498589986, 8) in
  let _l3_1 = bslice_pack8(b, 6264, 9629751314573427, 7) in
  0 + ((_l0_0 + _l1_0 + _l1_1 + _l2_0 + _l2_1 + _l3_0 + _l3_1) & 0);

/// Write n bytes from b+2170880 to fd, returning total bytes written.
effect(write, mmap) fn pr_write_all(fd:int, b:int, n:int) -> int =
  sys_write(fd, b + 2170880, n);

/// Build "<passport_path>.tmp.gs" into b+4864.
effect(mmap) fn pr_build_tmp_path(b:int, plen:int) -> int =
  let _1 = pr_memcpy(b, b + 4864, b + 5376, plen) in
  let _2 = bslice_pack8(b, 4864 + plen, 32483071474103342, 8) in
  0 + ((_1 + _2) & 0);

/// Atomically write output buffer to passport path via tmp + fsync + rename.
effect(openat, write, fsync, close, rename, unlink, mmap) fn pr_atomic_write(b:int, plen:int) -> int =
  let out_len = pr_get(b, 6000) in
  let _tp = pr_build_tmp_path(b, plen) in
  let fd = sys_openat(0 - 100, b + 4864, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let wr = pr_write_all(fd, b, out_len) in
  let fs = wr == out_len ? sys_fsync(fd) : (0 - 1) in
  let cl = sys_close(fd) in
  (wr != out_len || fs != 0 || cl != 0) ? (let _u = sys_unlink(b + 4864) in (0 - 2) + ((_u + _tp) & 0)) :
  let rn = sys_rename(b + 4864, b + 5376) in
  rn != 0 ? (let _u = sys_unlink(b + 4864) in (0 - 3) + ((_u + _tp) & 0)) : 0;

/// Read passport file into b+73728 (max 2097151 B); returns bytes read or -1.
effect(openat, read, close, mmap) fn pr_read_passport(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 5376, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let nr = sys_read(fd, b + 73728, 2097151) in
  let _cl = sys_close(fd) in
  nr < 0 ? (0 - 1) : (nr + (_cl & 0));

/// Check whether C-string s equals "--apply".
fn pr_is_apply(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 97 &&
   buf_byte(s, 3) == 112 && buf_byte(s, 4) == 112 && buf_byte(s, 5) == 108 &&
   buf_byte(s, 6) == 121 && buf_byte(s, 7) == 0) ? 1 : 0;

/// Check whether C-string s equals "--check".
fn pr_is_check(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 99 &&
   buf_byte(s, 3) == 104 && buf_byte(s, 4) == 101 && buf_byte(s, 5) == 99 &&
   buf_byte(s, 6) == 107 && buf_byte(s, 7) == 0) ? 1 : 0;

/// Check whether C-string s equals "--cache".
fn pr_is_cache_flag(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 99 &&
   buf_byte(s, 3) == 97 && buf_byte(s, 4) == 99 && buf_byte(s, 5) == 104 &&
   buf_byte(s, 6) == 101 && buf_byte(s, 7) == 0) ? 1 : 0;

/// Check whether C-string s equals "--repo".
fn pr_is_repo_flag(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 114 &&
   buf_byte(s, 3) == 101 && buf_byte(s, 4) == 112 && buf_byte(s, 5) == 111 &&
   buf_byte(s, 6) == 0) ? 1 : 0;

/// Check whether C-string s equals "--passport".
fn pr_is_passport_flag(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 112 &&
   buf_byte(s, 3) == 97 && buf_byte(s, 4) == 115 && buf_byte(s, 5) == 115 &&
   buf_byte(s, 6) == 112 && buf_byte(s, 7) == 111 && buf_byte(s, 8) == 114 &&
   buf_byte(s, 9) == 116 && buf_byte(s, 10) == 0) ? 1 : 0;

/// Check whether C-string s equals "--lock".
fn pr_is_lock_flag(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 108 &&
   buf_byte(s, 3) == 111 && buf_byte(s, 4) == 99 && buf_byte(s, 5) == 107 &&
   buf_byte(s, 6) == 0) ? 1 : 0;

/// Check whether C-string s equals "--lock-held".
fn pr_is_lock_held(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 108 &&
   buf_byte(s, 3) == 111 && buf_byte(s, 4) == 99 && buf_byte(s, 5) == 107 &&
   buf_byte(s, 6) == 45 && buf_byte(s, 7) == 104 && buf_byte(s, 8) == 101 &&
   buf_byte(s, 9) == 108 && buf_byte(s, 10) == 100 && buf_byte(s, 11) == 0) ? 1 : 0;

/// Check whether C-string s equals "--no-cache".
fn pr_is_no_cache(s:int) -> int =
  (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 110 &&
   buf_byte(s, 3) == 111 && buf_byte(s, 4) == 45 && buf_byte(s, 5) == 99 &&
   buf_byte(s, 6) == 97 && buf_byte(s, 7) == 99 && buf_byte(s, 8) == 104 &&
   buf_byte(s, 9) == 101 && buf_byte(s, 10) == 0) ? 1 : 0;

/// Populate default repo-local GSPCRS01 stat-cache path in b+6304.
effect(mmap) fn pr_set_default_cache(b:int, rlen:int) -> int =
  let _dc_0 = bslice_pack8(b, 6304, 7521962881231054638, 8) in
  let _dc_1 = bslice_pack8(b, 6312, 8030045074994769765, 8) in
  let _dc_2 = bslice_pack8(b, 6320, 7960520695898535026, 8) in
  let _dc_3 = bslice_pack8(b, 6328, 7017580606287720035, 8) in
  let _dc_4 = bslice_pack8(b, 6336, 6645859, 4) in
  let plen = 35 in
  (rlen <= 0 || rlen + 1 + plen >= 510) ?
    (plen + ((_dc_0 + _dc_1 + _dc_2 + _dc_3 + _dc_4) & 0)) :
    let _m = pr_memcpy(b, b + 8600, b + 6304, plen) in
    let _r = pr_memcpy(b, b + 6304, b + 8048, rlen) in
    let _sl = buf_set_byte(b, 6304 + rlen, 47) in
    let _p = pr_memcpy(b, b + 6304 + rlen + 1, b + 8600, plen) in
    let _z = buf_set_byte(b, 6304 + rlen + 1 + plen, 0) in
    (rlen + 1 + plen) + (((_dc_0 + _dc_1 + _dc_2 + _dc_3 + _dc_4) + _m + _r + _sl + _p + _z) & 0);

/// Check whether C-string s equals "--help" or "-h".
fn pr_is_help(s:int) -> int =
  ((buf_byte(s, 0) == 45 && buf_byte(s, 1) == 104 && buf_byte(s, 2) == 0) ||
   (buf_byte(s, 0) == 45 && buf_byte(s, 1) == 45 && buf_byte(s, 2) == 104 &&
    buf_byte(s, 3) == 101 && buf_byte(s, 4) == 108 && buf_byte(s, 5) == 112 &&
    buf_byte(s, 6) == 0)) ? 1 : 0;

/// Join repo prefix b+8048 (rlen) and relative passport b+5376 (plen) into b+5376.
effect(mmap) fn pr_join_repo_passport(b:int, plen:int, rlen:int) -> int =
  (rlen <= 0 || buf_byte(b, 5376) == 47 || rlen + 1 + plen >= 510) ? plen :
  let _m = pr_memcpy(b, b + 8600, b + 5376, plen) in
  let _r = pr_memcpy(b, b + 5376, b + 8048, rlen) in
  let _sl = buf_set_byte(b, 5376 + rlen, 47) in
  let _p = pr_memcpy(b, b + 5376 + rlen + 1, b + 8600, plen) in
  let _z = buf_set_byte(b, 5376 + rlen + 1 + plen, 0) in
  (rlen + 1 + plen) + ((_m + _r + _sl + _p + _z) & 0);

/// Parse CLI args step: supports --check, --apply, --cache, --no-cache, --passport, --repo, --lock, --lock-held, --help/-h.
effect(mmap) fn pr_arg_step(plen:int, i:int, b:int) -> int =
  let idx = i + 1 in
  idx >= cli_argc() ? plen :
  let a = cli_argv_ptr(idx) in
  let pend = pr_get(b, 8000) in
  pend == 1 ? (
    let _c0 = pr_set(b, 8000, 0) in
    let _ce = pr_set(b, 6144, 1) in
    let cl = pr_copy_cstr(b, 6304, a) in
    let _cl = pr_set(b, 6136, cl) in
    plen + ((_c0 + _ce + _cl) & 0)
  ) :
  pend == 2 ? (
    let _c0 = pr_set(b, 8000, 0) in
    pr_copy_cstr(b, 5376, a) + (_c0 & 0)
  ) :
  pend == 3 ? (
    let _c0 = pr_set(b, 8000, 0) in
    let _hr = pr_set(b, 8012, 1) in
    let rl = pr_copy_cstr(b, 8048, a) in
    let _rl = pr_set(b, 8016, rl) in
    plen + ((_c0 + _hr + _rl) & 0)
  ) :
  pend == 4 ? (
    let _c0 = pr_set(b, 8000, 0) in
    plen + (_c0 & 0)
  ) :
  pr_is_apply(a) == 1 ? (let _s = pr_set(b, 6092, 1) in plen + (_s & 0)) :
  pr_is_check(a) == 1 ? (let _s = pr_set(b, 6092, 0) in plen + (_s & 0)) :
  pr_is_lock_held(a) == 1 ? (let _s = pr_set(b, 8024, 1) in plen + (_s & 0)) :
  pr_is_help(a) == 1 ? (let _s = pr_set(b, 8004, 1) in plen + (_s & 0)) :
  pr_is_cache_flag(a) == 1 ? (let _s = pr_set(b, 8000, 1) in plen + (_s & 0)) :
  pr_is_no_cache(a) == 1 ? (let _s = pr_set(b, 8028, 1) in let _c0 = pr_set(b, 6144, 0) in let _l0 = pr_set(b, 6136, 0) in plen + ((_s + _c0 + _l0) & 0)) :
  pr_is_passport_flag(a) == 1 ? (let _s = pr_set(b, 8000, 2) in plen + (_s & 0)) :
  pr_is_repo_flag(a) == 1 ? (let _s = pr_set(b, 8000, 3) in plen + (_s & 0)) :
  pr_is_lock_flag(a) == 1 ? (let _s = pr_set(b, 8000, 4) in plen + (_s & 0)) :
  buf_byte(a, 0) == 45 ? (let _s = pr_set(b, 8008, 1) in plen + (_s & 0)) :
  pr_copy_cstr(b, 5376, a);

/// Main entrypoint: --check (default) or --apply with full CLI compatibility.
effect(openat, read, close, write, fsync, rename, unlink, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(5242880) in
  b <= 0 ? (let _e = sys_exit(2) in 2) :
  let _lits = pr_init_lits(b) in
  let _ap0 = pr_set(b, 6092, 0) in
  let _cf0 = pr_set(b, 8000, 0) in
  let _hp0 = pr_set(b, 8004, 0) in
  let _bd0 = pr_set(b, 8008, 0) in
  let _hr0 = pr_set(b, 8012, 0) in
  let _rl0 = pr_set(b, 8016, 0) in
  let _rp0 = pr_set(b, 8020, 0) in
  let _lh0 = pr_set(b, 8024, 0) in
  let _ce0 = pr_set(b, 6144, 0) in
  let _nc0 = pr_set(b, 8028, 0) in
  let _cl0 = pr_set(b, 6136, 0) in
  let _dp_0 = bslice_pack8(b, 5376, 8247621641701453921, 8) in
  let _dp_1 = bslice_pack8(b, 5384, 3347132401563676005, 8) in
  let _dp_2 = bslice_pack8(b, 5392, 8319383698888684144, 8) in
  let _dp_3 = bslice_pack8(b, 5400, 119221572037166, 7) in
  let _dp = 30 + ((_dp_0 + _dp_1 + _dp_2 + _dp_3) & 0) in
  let plen0 = iterate(pr_arg_step, 16, _dp, b) in
  pr_get(b, 8004) == 1 ? (
    let _m = sys_write(1, "usage: gs-passport-resync [-h] (--check | --apply) [--repo REPO] [--passport PASSPORT] [--lock LOCK] [--lock-held] [--cache CACHE | --no-cache]\n", 144) in
    let _e = sys_exit(0) in 0 + ((_m + _e) & 0)
  ) :
  (pr_get(b, 8008) == 1 || pr_get(b, 8000) != 0) ? (
    let _m = sys_write(1, "GS_PASSPORT_RESYNC=ERR reason=bad_args\n", 39) in
    let _e = sys_exit(2) in 2 + ((_m + _e) & 0)
  ) :
  let plen = pr_get(b, 8012) == 1 ? pr_join_repo_passport(b, plen0, pr_get(b, 8016)) : plen0 in
  let _dcl = (pr_get(b, 6144) == 0 && pr_get(b, 8028) == 0) ? (
    let _dl = pr_set_default_cache(b, pr_get(b, 8016)) in
    let _l1 = pr_set(b, 6136, _dl) in
    let _e1 = pr_set(b, 6144, 1) in
    0 + ((_l1 + _e1) & 0)
  ) : 0 in
  let _scl = pr_get(b, 6144) == 1 ? pr_sc_load(b) : 0 in
  let nr = pr_read_passport(b) in
  nr < 0 ? (
    let _m = sys_write(1, "GS_PASSPORT_RESYNC=ERR reason=missing_passport\n", 47) in
    let _e = sys_exit(2) in 2 + ((_m + _e) & 0)
  ) :
  let _tot = pr_set(b, 6004, 73728 + nr) in
  let _out = pr_set(b, 6000, 0) in
  let _ck0 = pr_set(b, 6084, 0) in
  let _dr0 = pr_set(b, 6088, 0) in
  let _end = iterate(pr_line_step, 4096, 73728, b) in
  let _scs = pr_sc_save(b, pr_get(b, 6136)) in
  let checked = pr_get(b, 6084) in
  let drift = pr_get(b, 6088) in
  let apply = pr_get(b, 6092) in
  let rlen = pr_get(b, 8020) in
  apply == 0 ? (
    drift == 0 ? (
      let _1 = sys_write(1, "GS_PASSPORT_RESYNC=PASS mode=check checked=", 43) in
      let _2 = pr_write_u64(b, checked) in
      let _3 = sys_write(1, " drift=0\n", 9) in
      0 + ((_1 + _2 + _3 + _end + _lits + _ap0 + _cf0 + _hp0 + _bd0 + _hr0 + _rl0 + _rp0 + _lh0 + _ce0 + _nc0 + _cl0 + _dcl + _scl + _scs + _tot + _out + _ck0 + _dr0) & 0)
    ) : (
      let _1 = sys_write(1, "GS_PASSPORT_RESYNC=DRIFT mode=check checked=", 44) in
      let _2 = pr_write_u64(b, checked) in
      let _3 = sys_write(1, " drift=", 7) in
      let _4 = pr_write_u64(b, drift) in
      let _5 = sys_write(1, "\n", 1) in
      let _6 = rlen > 0 ? sys_write(1, b + 4600000, rlen) : 0 in
      let _e = sys_exit(1) in
      1 + ((_1 + _2 + _3 + _4 + _5 + _6 + _e) & 0)
    )
  ) : (
    let aw = drift > 0 ? pr_atomic_write(b, plen) : 0 in
    aw != 0 ? (
      let _m = sys_write(1, "GS_PASSPORT_RESYNC=ERR reason=atomic_write\n", 43) in
      let _e = sys_exit(2) in 2 + ((_m + _e) & 0)
    ) : (
      let _1 = sys_write(1, "GS_PASSPORT_RESYNC=PASS mode=apply checked=", 43) in
      let _2 = pr_write_u64(b, checked) in
      let _3 = sys_write(1, " updated=", 9) in
      let _4 = pr_write_u64(b, drift) in
      let _5 = sys_write(1, " drift=0\n", 9) in
      0 + ((_1 + _2 + _3 + _4 + _5) & 0)
    )
  );
