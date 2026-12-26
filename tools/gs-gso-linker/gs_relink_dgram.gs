// tools/gs-gso-linker/gs_chunk_cache.gs — Pure-GS zero-libc .o32 Chunk Cache & Incremental ELF64 Relinker
// Contour 2: <cache_dir>/obj/<ast_sha256>.o32 + <cache_dir>/obj/index.o32 sub-10 ms fast-path index.
// Full SHA-256 verification on cache miss, index/mtime/size mismatch, or `verify` mode (fail-closed).
// Zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc, static ELF64 output.

import "std/sha256.gs"
import "std/slice.gs"

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

// Memory layout in 1 MB mmap arena (b):
//   0..255      : scalar scratch & loop params
//     48=mlen, 56=obj_len, 64=manifest_pos, 96=hits, 104=misses, 112=total,
//     120=err, 128=code_cursor, 136=force_verify, 144=mfv, 152=fast_ok, 160=t0
//   256..319    : sha256 h[0..7]
//   320..383    : sha256 working a..h
//   384..511    : sha256 params
//   512..1023   : sha256 w[0..63]
//   1024..1055  : sha256 raw digest (32 B)
//   1056..1119  : sha256 hex digest (64 B)
//   1120..1215  : ast digest (32 B raw @1120, 64 B hex @1152)
//   2048..2239  : stat/fstat buf (192 B; st_size@+48, mtime_sec@+88, mtime_nsec@+96)
//   2240..2255  : clock_gettime timespec (16 B)
//   2272..2335  : decimal scratch
//   2336..2431  : .o32 chunk write scratch (96 B)
//   2432..2527  : .o32 chunk readback scratch (96 B)
//   4096..4607  : cache_dir string
//   4608..5119  : obj_dir string (<cache_dir>/obj)
//   5120..5631  : manifest_path string
//   5632..6143  : out_elf string
//   6144..7167  : chunk_path scratch (<cache_dir>/obj/<64hex>.o32)
//   7168..7423  : canonical sym hash input scratch
//   7424..7935  : index_path scratch (<cache_dir>/obj/index.o32)
//   8192..73727 : manifest file buffer (64 KB)
//   2228224..139263 : linked ELF64 output buffer (64 KB)
//   139264..262143: sha256 padded copy scratch
//   262144..294911: index.o32 buffer (96 B header + 128 B * count, max 128 entries)

effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);


effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  let src = bslice_get_u64_le(b, 8) in
  let _w = sb(b, dst + i, gb(b, src + i)) in
  _w != 999999999 ? b : b;

effect(mmap)
fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  let _p = bslice_put_u64_le_ret(b, 0, dst) + bslice_put_u64_le_ret(b, 8, src) in
  _p != 999999999 ? iterate(memcpy_step, n, b) : b;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  sb(b, dst + i, 0) != 999999999 ? b : b;

effect(mmap)
fn zero_buf(b:int, dst:int, n:int) -> int =
  let _p = bslice_put_u64_le_ret(b, 0, dst) in
  _p != 999999999 ? iterate(zero_step, n, b) : b;

effect(mmap)
fn xor_eq_step(acc:int, i:int, b:int) -> int =
  let a = bslice_get_u64_le(b, 0) in
  let c = bslice_get_u64_le(b, 8) in
  acc | (gb(b, a + i) ^ gb(b, c + i));

effect(mmap)
fn ct_eq(b:int, a:int, c:int, n:int) -> int =
  let _p = bslice_put_u64_le_ret(b, 0, a) + bslice_put_u64_le_ret(b, 8, c) in
  let diff = _p != 999999999 ? iterate(xor_eq_step, n, 0, b) : 1 in
  diff == 0 ? 1 : 0;

// Fast 64-bit FNV-1a over manifest bytes for O(1) index lookup
effect(mmap)
fn fnv_step(b:int, i:int) -> int =
  let off = bslice_get_u64_le(b, 0) in
  let h = bslice_get_u64_le(b, 16) in
  let h2 = (h ^ gb(b, off + i)) * 1099511628211 in
  bslice_put_u64_le_ret(b, 16, h2) != 999999999 ? b : b;

effect(mmap)
fn fnv64_buf(b:int, off:int, len:int) -> int =
  let _p = bslice_put_u64_le_ret(b, 0, off) + bslice_put_u64_le_ret(b, 16, -3750763034362895579) in
  let b1 = _p != 999999999 ? iterate(fnv_step, len, b) : b in
  bslice_get_u64_le(b1, 16);

// SHA-256
effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = bslice_get_u64_le(b, 400) + i * 4 in
  let w = (gb(b, off) << 24) | (gb(b, off + 1) << 16) | (gb(b, off + 2) << 8) | gb(b, off + 3) in
  bslice_put_u64_le_ret(b, 512 + i * 8, w & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = bslice_get_u64_le(b, 512 + (i - 15) * 8) in
  let w2 = bslice_get_u64_le(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (bslice_get_u64_le(b, 512 + (i - 16) * 8) + s0 + bslice_get_u64_le(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  bslice_put_u64_le_ret(b, 512 + i * 8, w) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = bslice_get_u64_le(b, 320) in let bb = bslice_get_u64_le(b, 328) in let c = bslice_get_u64_le(b, 336) in let d = bslice_get_u64_le(b, 344) in
  let e = bslice_get_u64_le(b, 352) in let f = bslice_get_u64_le(b, 360) in let g = bslice_get_u64_le(b, 368) in let h = bslice_get_u64_le(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + std_sha256_k(i) + bslice_get_u64_le(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = bslice_put_u64_le_ret(b, 376, g) + bslice_put_u64_le_ret(b, 368, f) + bslice_put_u64_le_ret(b, 360, e) + bslice_put_u64_le_ret(b, 352, (d + t1) & 4294967295) +
          bslice_put_u64_le_ret(b, 344, c) + bslice_put_u64_le_ret(b, 336, bb) + bslice_put_u64_le_ret(b, 328, a) + bslice_put_u64_le_ret(b, 320, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 256 + i * 8, (bslice_get_u64_le(b, 256 + i * 8) + bslice_get_u64_le(b, 320 + i * 8)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h_to_w(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 320 + i * 8, bslice_get_u64_le(b, 256 + i * 8)) != 999999999 ? b : b;

effect(mmap)
fn sha_block_step(b:int, blk:int) -> int =
  let off = 139264 + blk * 64 in
  let _o = bslice_put_u64_le_ret(b, 400, off) in
  let b1 = _o != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h_to_w, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn hex_char(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_step(b:int, i:int) -> int =
  let w = bslice_get_u64_le(b, 256 + i * 8) in
  let b0 = (w >> 24) & 255 in
  let b1 = (w >> 16) & 255 in
  let b2 = (w >> 8) & 255 in
  let b3 = w & 255 in
  let _r =
    sb(b, 1024 + i * 4 + 0, b0) + sb(b, 1024 + i * 4 + 1, b1) +
    sb(b, 1024 + i * 4 + 2, b2) + sb(b, 1024 + i * 4 + 3, b3) +
    sb(b, 1056 + i * 8 + 0, hex_char(b0 >> 4)) + sb(b, 1056 + i * 8 + 1, hex_char(b0 & 15)) +
    sb(b, 1056 + i * 8 + 2, hex_char(b1 >> 4)) + sb(b, 1056 + i * 8 + 3, hex_char(b1 & 15)) +
    sb(b, 1056 + i * 8 + 4, hex_char(b2 >> 4)) + sb(b, 1056 + i * 8 + 5, hex_char(b2 & 15)) +
    sb(b, 1056 + i * 8 + 6, hex_char(b3 >> 4)) + sb(b, 1056 + i * 8 + 7, hex_char(b3 & 15)) in
  _r != 999999999 ? b : b;

effect(mmap)
fn sha256_raw_hex(b:int, src_off:int, len:int) -> int =
  let padded = ((len + 9 + 63) / 64) * 64 in
  let nblk = padded / 64 in
  let b1 = zero_buf(b, 139264, padded) in
  let b2 = memcpy_buf(b1, 139264, src_off, len) in
  let _p = sb(b2, 139264 + len, 128) in
  let bits = len * 8 in
  let _l =
    sb(b2, 139264 + padded - 8, (bits >> 56) & 255) +
    sb(b2, 139264 + padded - 7, (bits >> 48) & 255) +
    sb(b2, 139264 + padded - 6, (bits >> 40) & 255) +
    sb(b2, 139264 + padded - 5, (bits >> 32) & 255) +
    sb(b2, 139264 + padded - 4, (bits >> 24) & 255) +
    sb(b2, 139264 + padded - 3, (bits >> 16) & 255) +
    sb(b2, 139264 + padded - 2, (bits >> 8) & 255) +
    sb(b2, 139264 + padded - 1, bits & 255) in
  let _iv =
    bslice_put_u64_le_ret(b2, 256, 1779033703) + bslice_put_u64_le_ret(b2, 264, 3144134277) +
    bslice_put_u64_le_ret(b2, 272, 1013904242) + bslice_put_u64_le_ret(b2, 280, 2773480762) +
    bslice_put_u64_le_ret(b2, 288, 1359893119) + bslice_put_u64_le_ret(b2, 296, 2600822924) +
    bslice_put_u64_le_ret(b2, 304, 528734635) + bslice_put_u64_le_ret(b2, 312, 1541459225) in
  let b3 = (_p + _l + _iv) != 999999999 ? iterate(sha_block_step, nblk, b2) : b2 in
  iterate(sha_emit_step, 8, b3);

// CLI & string helpers
effect(mmap)
fn cstrlen_step(b:int, i:int) -> int =
  let base = bslice_get_u64_le(b, 0) in
  let done = bslice_get_u64_le(b, 16) in
  done != 0 ? b : (
    gb(b, base + i) == 0 ? (bslice_put_u64_le_ret(b, 24, i) + bslice_put_u64_le_ret(b, 16, 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn cstrlen(b:int, off:int, maxn:int) -> int =
  let _p = bslice_put_u64_le_ret(b, 0, off) + bslice_put_u64_le_ret(b, 16, 0) + bslice_put_u64_le_ret(b, 24, maxn) in
  let b1 = _p != 999999999 ? iterate(cstrlen_step, maxn, b) : b in
  bslice_get_u64_le(b1, 24);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 16) in
  done != 0 ? b : (
    let idx = bslice_get_u64_le(b, 8) in
    let dst = bslice_get_u64_le(b, 0) in
    let ch = cli_argv_byte(idx, i) in
    ch <= 0 ? (sb(b, dst + i, 0) + bslice_put_u64_le_ret(b, 24, i) + bslice_put_u64_le_ret(b, 16, 1) != 999999999 ? b : b) :
              (sb(b, dst + i, ch) != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let _p = bslice_put_u64_le_ret(b, 0, dst) + bslice_put_u64_le_ret(b, 8, idx) + bslice_put_u64_le_ret(b, 16, 0) + bslice_put_u64_le_ret(b, 24, 0) in
  let b1 = _p != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  let _z = sb(b1, dst + maxn, 0) in
  _z != 999999999 ? b1 : b1;

effect(mmap)
fn dec_digit_step(b:int, _i:int) -> int =
  let v = bslice_get_u64_le(b, 32) in
  let n = bslice_get_u64_le(b, 40) in
  v == 0 ? b : (
    let d = v % 10 in
    let _w = sb(b, 2272 + n, 48 + d) + bslice_put_u64_le_ret(b, 32, v / 10) + bslice_put_u64_le_ret(b, 40, n + 1) in
    _w != 999999999 ? b : b
  );

effect(mmap)
fn dec_rev_step(b:int, i:int) -> int =
  let n = bslice_get_u64_le(b, 40) in
  sb(b, 2304 + i, gb(b, 2272 + (n - 1 - i))) != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_dec(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let _p = bslice_put_u64_le_ret(b, 32, v) + bslice_put_u64_le_ret(b, 40, 0) in
    let b1 = _p != 999999999 ? iterate(dec_digit_step, 20, b) : b in
    let n = bslice_get_u64_le(b1, 40) in
    let b2 = iterate(dec_rev_step, n, b1) in
    sys_write(1, b2 + 2304, n)
  );

effect(mmap, clock_gettime)
fn now_us(b:int) -> int =
  let _rc = sys_clock_gettime(1, b + 2240) in
  let sec = bslice_get_u64_le(b, 2240 + (_rc & 0)) in
  let nsec = bslice_get_u64_le(b, 2248) in
  sec * 1000000 + nsec / 1000;

// Path builders
effect(mmap)
fn build_chunk_path_from(b:int, obj_len:int, hex_off:int) -> int =
  let b1 = memcpy_buf(b, 6144, 4608, obj_len) in
  let _sl = sb(b1, 6144 + obj_len, 47) in
  let b2 = _sl != 999999999 ? memcpy_buf(b1, 6144 + obj_len + 1, hex_off, 64) : b1 in
  let o = obj_len + 65 in
  let _ext =
    sb(b2, 6144 + o + 0, 46) + sb(b2, 6144 + o + 1, 111) +
    sb(b2, 6144 + o + 2, 51) + sb(b2, 6144 + o + 3, 50) +
    sb(b2, 6144 + o + 4, 0) in
  _ext != 999999999 ? b2 : b2;

effect(mmap)
fn build_index_path(b:int, obj_len:int) -> int =
  let b1 = memcpy_buf(b, 7424, 4608, obj_len) in
  let _nm =
    sb(b1, 7424 + obj_len + 0, 47) + sb(b1, 7424 + obj_len + 1, 105) +
    sb(b1, 7424 + obj_len + 2, 110) + sb(b1, 7424 + obj_len + 3, 100) +
    sb(b1, 7424 + obj_len + 4, 101) + sb(b1, 7424 + obj_len + 5, 120) +
    sb(b1, 7424 + obj_len + 6, 46) + sb(b1, 7424 + obj_len + 7, 111) +
    sb(b1, 7424 + obj_len + 8, 51) + sb(b1, 7424 + obj_len + 9, 50) +
    sb(b1, 7424 + obj_len + 10, 0) in
  _nm != 999999999 ? b1 : b1;

// Strict ordering on openat -> fstat -> read -> close
effect(mmap, openat, fstat, read, close)
fn read_nofollow(b:int, path_off:int, dst_off:int, max_b:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let fs = sys_fstat(fd, b + 2048) in
    fs < 0 ? (let _c = sys_close(fd) in _c != 999999999 ? -2 : -2) : (
      let sz = bslice_get_u64_le(b, 2048 + 48) in
      (sz < 0 || sz > max_b) ? (let _c = sys_close(fd) in _c != 999999999 ? -3 : -3) : (
        let n = sys_read(fd, b + dst_off, sz) in
        let _c = n != 999999999 ? sys_close(fd) : 0 in
        (_c != 999999999 && n == sz) ? sz : -4
      )
    )
  );

effect(mmap, openat, write, close)
fn write_nofollow(b:int, path_off:int, src_off:int, len:int, mode:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131649, mode) in
  fd < 0 ? -1 : (
    let n = sys_write(fd, b + src_off, len) in
    let _c = n != 999999999 ? sys_close(fd) : 0 in
    (_c != 999999999 && n == len) ? 0 : -2
  );

// Build 96-byte .o32 chunk at offset 2336
effect(mmap)
fn emit_o32_chunk(b:int, sym_id:int, val:int) -> int =
  let _h =
    sb(b, 2336 + 0, 71) + sb(b, 2336 + 1, 79) + sb(b, 2336 + 2, 51) + sb(b, 2336 + 3, 50) +
    bslice_put_u32_le_ret(b, 2336 + 4, 1) +
    bslice_put_u32_le_ret(b, 2336 + 8, sym_id) +
    bslice_put_u32_le_ret(b, 2336 + 12, 16) in
  let b1 = _h != 999999999 ? memcpy_buf(b, 2336 + 16, 1120, 32) : b in
  let _code =
    sb(b1, 2336 + 48, 72) + sb(b1, 2336 + 49, 184) +
    bslice_put_u64_le_ret(b1, 2336 + 50, val) +
    sb(b1, 2336 + 58, 72) + sb(b1, 2336 + 59, 1) + sb(b1, 2336 + 60, 195) +
    sb(b1, 2336 + 61, 144) + sb(b1, 2336 + 62, 144) + sb(b1, 2336 + 63, 144) in
  let b2 = _code != 999999999 ? sha256_raw_hex(b1, 2336, 64) : b1 in
  memcpy_buf(b2, 2336 + 64, 1024, 32);

effect(mmap)
fn verify_o32_chunk(b:int, sym_id:int) -> int =
  let mg = gb(b, 2432) == 71 && gb(b, 2433) == 79 && gb(b, 2434) == 51 && gb(b, 2435) == 50 in
  let ver = bslice_get_u32_le(b, 2436) == 1 in
  let sid = bslice_get_u32_le(b, 2440) == sym_id in
  let clen = bslice_get_u32_le(b, 2444) == 16 in
  (mg && ver && sid && clen) ? (
    let ast_ok = ct_eq(b, 2448, 1120, 32) in
    ast_ok == 0 ? 0 : (
      let b1 = sha256_raw_hex(b, 2432, 64) in
      ct_eq(b1, 2496, 1024, 32)
    )
  ) : 0;

effect(mmap)
fn compute_sym_ast_sha(b:int, sym_id:int, val:int) -> int =
  let _p =
    sb(b, 7168 + 0, 71) + sb(b, 7168 + 1, 83) + sb(b, 7168 + 2, 45) +
    sb(b, 7168 + 3, 79) + sb(b, 7168 + 4, 51) + sb(b, 7168 + 5, 50) +
    sb(b, 7168 + 6, 45) + sb(b, 7168 + 7, 86) + sb(b, 7168 + 8, 49) +
    sb(b, 7168 + 9, 58) +
    bslice_put_u64_le_ret(b, 7168 + 10, sym_id) +
    bslice_put_u64_le_ret(b, 7168 + 18, val) in
  let b1 = _p != 999999999 ? sha256_raw_hex(b, 7168, 26) : b in
  let b2 = memcpy_buf(b1, 1120, 1024, 32) in
  memcpy_buf(b2, 1152, 1056, 64);

effect(mmap)
fn parse_num_step(b:int, _i:int) -> int =
  let stop = bslice_get_u64_le(b, 88) in
  stop != 0 ? b : (
    let pos = bslice_get_u64_le(b, 64) in
    let mlen = bslice_get_u64_le(b, 48) in
    pos >= mlen ? (bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b) : (
      let ch = gb(b, 8192 + pos) in
      (ch >= 48 && ch <= 57) ? (
        let v = bslice_get_u64_le(b, 72) * 10 + (ch - 48) in
        let _u = bslice_put_u64_le_ret(b, 72, v) + bslice_put_u64_le_ret(b, 64, pos + 1) + bslice_put_u64_le_ret(b, 80, bslice_get_u64_le(b, 80) + 1) in
        _u != 999999999 ? b : b
      ) : (bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn skip_ws_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let mlen = bslice_get_u64_le(b, 48) in
  pos >= mlen ? b : (
    let ch = gb(b, 8192 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (bslice_put_u64_le_ret(b, 64, pos + 1) != 999999999 ? b : b) : b
  );

// Write one 128-byte index entry at 262144 + 96 + tot * 128
effect(mmap, openat, fstat, close)
fn stat_nofollow(b:int, path_off:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? fd : (
    let fs = sys_fstat(fd, b + 2048) in
    let _c = fs != 999999999 ? sys_close(fd) : 0 in
    _c != 999999999 ? fs : fs
  );

effect(mmap, openat, fstat, close)
fn record_idx_entry(b:int, tot:int, code_src:int) -> int =
  let eoff = 262144 + 96 + tot * 128 in
  let sr = stat_nofollow(b, 6144) in
  let m_sec = sr == 0 ? bslice_get_u64_le(b, 2048 + 88) : 0 in
  let m_nsec = sr == 0 ? bslice_get_u64_le(b, 2048 + 96) : 0 in
  let b1 = memcpy_buf(b, eoff, 1152, 64) in
  let _m = bslice_put_u64_le_ret(b1, eoff + 64, m_sec) + bslice_put_u64_le_ret(b1, eoff + 72, m_nsec) + bslice_put_u64_le_ret(b1, eoff + 80, 96) in
  _m != 999999999 ? memcpy_buf(b1, eoff + 88, code_src, 16) : b1;

effect(mmap, openat, fstat, read, write, close)
fn process_sym(b:int, sym_id:int, val:int) -> int =
  let b5 = compute_sym_ast_sha(b, sym_id, val) in
  let obj_len = bslice_get_u64_le(b5, 56) in
  let b6 = build_chunk_path_from(b5, obj_len, 1152) in
  let rsz = read_nofollow(b6, 6144, 2432, 96) in
  let cur = bslice_get_u64_le(b6, 128) in
  let tot = bslice_get_u64_le(b6, 112) in
  rsz >= 0 ? (
    (rsz != 96 || verify_o32_chunk(b6, sym_id) == 0) ? (
      bslice_put_u64_le_ret(b6, 120, 42) != 999999999 ? b6 : b6
    ) : (
      let b7 = memcpy_buf(b6, 2228224 + cur, 2432 + 48, 16) in
      let b8 = record_idx_entry(b7, tot, 2432 + 48) in
      let _u = bslice_put_u64_le_ret(b8, 96, bslice_get_u64_le(b8, 96) + 1) + bslice_put_u64_le_ret(b8, 112, tot + 1) + bslice_put_u64_le_ret(b8, 128, cur + 16) in
      _u != 999999999 ? b8 : b8
    )
  ) : (
    let b7 = emit_o32_chunk(b6, sym_id, val) in
    let wrc = write_nofollow(b7, 6144, 2336, 96, 420) in
    wrc < 0 ? (bslice_put_u64_le_ret(b7, 120, 43) != 999999999 ? b7 : b7) : (
      let b8 = memcpy_buf(b7, 2228224 + cur, 2336 + 48, 16) in
      let b9 = record_idx_entry(b8, tot, 2336 + 48) in
      let _u = bslice_put_u64_le_ret(b9, 104, bslice_get_u64_le(b9, 104) + 1) + bslice_put_u64_le_ret(b9, 112, tot + 1) + bslice_put_u64_le_ret(b9, 128, cur + 16) in
      _u != 999999999 ? b9 : b9
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn sym_line_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let sym_id = bslice_get_u64_le(b2, 72) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = iterate(skip_ws_step, 16, b2) in
        let _p2 = bslice_put_u64_le_ret(b3, 72, 0) + bslice_put_u64_le_ret(b3, 80, 0) + bslice_put_u64_le_ret(b3, 88, 0) in
        let b4 = _p2 != 999999999 ? iterate(parse_num_step, 24, b3) : b3 in
        let val = bslice_get_u64_le(b4, 72) in
        let d2 = bslice_get_u64_le(b4, 80) in
        d2 == 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : process_sym(b4, sym_id, val)
      )
    )
  );

// Fast-path: validate each indexed .o32 chunk by openat+fstat (size + mtime_sec + mtime_nsec) and copy 16 B code
effect(mmap, openat, fstat, close)
fn fast_entry_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 152) == 0 ? b : (
    let obj_len = bslice_get_u64_le(b, 56) in
    let eoff = 262144 + 96 + i * 128 in
    let b1 = build_chunk_path_from(b, obj_len, eoff) in
    let sr = stat_nofollow(b1, 6144) in
    let sz = sr == 0 ? bslice_get_u64_le(b1, 2048 + 48) : -1 in
    let m_sec = sr == 0 ? bslice_get_u64_le(b1, 2048 + 88) : -1 in
    let m_nsec = sr == 0 ? bslice_get_u64_le(b1, 2048 + 96) : -1 in
    (sr == 0 && sz == 96 && m_sec == bslice_get_u64_le(b1, eoff + 64) && m_nsec == bslice_get_u64_le(b1, eoff + 72)) ? (
      memcpy_buf(b1, 2228224 + 127 + i * 16, eoff + 88, 16)
    ) : (
      bslice_put_u64_le_ret(b1, 152, 0) != 999999999 ? b1 : b1
    )
  );

effect(mmap)
fn emit_elf64_header(b:int, total_sz:int) -> int =
  let b1 = zero_buf(b, 2228224, 120) in
  let _e =
    sb(b1, 2228224 + 0, 127) + sb(b1, 2228224 + 1, 69) + sb(b1, 2228224 + 2, 76) + sb(b1, 2228224 + 3, 70) +
    sb(b1, 2228224 + 4, 2) + sb(b1, 2228224 + 5, 1) + sb(b1, 2228224 + 6, 1) +
    bslice_put_u16_le(b1, 2228224 + 16, 2) + bslice_put_u16_le(b1, 2228224 + 18, 62) + bslice_put_u32_le_ret(b1, 2228224 + 20, 1) +
    bslice_put_u64_le_ret(b1, 2228224 + 24, 4194424) + bslice_put_u64_le_ret(b1, 2228224 + 32, 64) +
    bslice_put_u16_le(b1, 2228224 + 52, 64) + bslice_put_u16_le(b1, 2228224 + 54, 56) + bslice_put_u16_le(b1, 2228224 + 56, 1) +
    bslice_put_u32_le_ret(b1, 2228224 + 64, 1) + bslice_put_u32_le_ret(b1, 2228224 + 68, 7) +
    bslice_put_u64_le_ret(b1, 2228224 + 72, 0) + bslice_put_u64_le_ret(b1, 2228224 + 80, 4194304) + bslice_put_u64_le_ret(b1, 2228224 + 88, 4194304) +
    bslice_put_u64_le_ret(b1, 2228224 + 96, total_sz) + bslice_put_u64_le_ret(b1, 2228224 + 104, 131072) + bslice_put_u64_le_ret(b1, 2228224 + 112, 4096) in
  _e != 999999999 ? b1 : b1;

effect(mmap)
fn emit_pro_epi(b:int, cur:int) -> int =
  let _pro =
    sb(b, 2228224 + 120, 72) + sb(b, 2228224 + 121, 49) + sb(b, 2228224 + 122, 219) +
    sb(b, 2228224 + 123, 144) + sb(b, 2228224 + 124, 144) + sb(b, 2228224 + 125, 144) +
    sb(b, 2228224 + 126, 144) in
  let _epi =
    sb(b, 2228224 + cur + 0, 72) + sb(b, 2228224 + cur + 1, 137) + sb(b, 2228224 + cur + 2, 223) +
    sb(b, 2228224 + cur + 3, 64) + sb(b, 2228224 + cur + 4, 15) + sb(b, 2228224 + cur + 5, 182) +
    sb(b, 2228224 + cur + 6, 255) +
    sb(b, 2228224 + cur + 7, 184) + sb(b, 2228224 + cur + 8, 231) + sb(b, 2228224 + cur + 9, 0) +
    sb(b, 2228224 + cur + 10, 0) + sb(b, 2228224 + cur + 11, 0) +
    sb(b, 2228224 + cur + 12, 15) + sb(b, 2228224 + cur + 13, 5) in
  (_pro + _epi) != 999999999 ? emit_elf64_header(b, cur + 14) : b;

effect(mmap, write, clock_gettime)
fn print_summary(b:int, hits:int, misses:int, tot:int, fast:int, sha_off:int, t0:int) -> int =
  let t1 = now_us(b) in
  let dt = t1 > t0 ? (t1 - t0) : 0 in
  let _w0 = sys_write(1, "O32_CACHE_BUILD hits=", 21) in
  let _w1 = _w0 != 999999999 ? write_u64_dec(b, hits) : 0 in
  let _w2 = _w1 != 999999999 ? sys_write(1, " misses=", 8) : 0 in
  let _w3 = _w2 != 999999999 ? write_u64_dec(b, misses) : 0 in
  let _w4 = _w3 != 999999999 ? sys_write(1, " total=", 7) : 0 in
  let _w5 = _w4 != 999999999 ? write_u64_dec(b, tot) : 0 in
  let _w6 = _w5 != 999999999 ? sys_write(1, " fast=", 6) : 0 in
  let _w7 = _w6 != 999999999 ? write_u64_dec(b, fast) : 0 in
  let _w8 = _w7 != 999999999 ? sys_write(1, " out_sha=", 9) : 0 in
  let _w9 = _w8 != 999999999 ? sys_write(1, b + sha_off, 64) : 0 in
  let _w10 = _w9 != 999999999 ? sys_write(1, " relink_us=", 11) : 0 in
  let _w11 = _w10 != 999999999 ? write_u64_dec(b, dt) : 0 in
  let _w12 = _w11 != 999999999 ? sys_write(1, "\n", 1) : 0 in
  _w12 != 999999999 ? 0 : 0;

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit)
fn cmd_full(b:int, mlen:int, obj_len:int, mfv:int, t0:int) -> int =
  let _init =
    bslice_put_u64_le_ret(b, 48, mlen) + bslice_put_u64_le_ret(b, 56, obj_len) + bslice_put_u64_le_ret(b, 64, 0) +
    bslice_put_u64_le_ret(b, 96, 0) + bslice_put_u64_le_ret(b, 104, 0) + bslice_put_u64_le_ret(b, 112, 0) +
    bslice_put_u64_le_ret(b, 120, 0) + bslice_put_u64_le_ret(b, 128, 127) in
  let b2 = _init != 999999999 ? iterate(sym_line_step, 128, b) : b in
  let err = bslice_get_u64_le(b2, 120) in
  err != 0 ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : (err == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                         sys_write(1, "O32_CACHE_ERR=BUILD_FAIL\n", 25)) in
    _w != 999999999 ? err : err
  ) : (
    let cur = bslice_get_u64_le(b2, 128) in
    let tot = bslice_get_u64_le(b2, 112) in
    let total_sz = cur + 14 in
    let b3 = emit_pro_epi(b2, cur) in
    let b4 = sha256_raw_hex(b3, 2228224, total_sz) in
    let wrc = write_nofollow(b4, 5632, 2228224, total_sz, 493) in
    wrc < 0 ? (
      let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
      _w != 999999999 ? 3 : 3
    ) : (
      // Persist fast-path index.o32
      let _ih =
        sb(b4, 262144 + 0, 71) + sb(b4, 262144 + 1, 73) +
        sb(b4, 262144 + 2, 51) + sb(b4, 262144 + 3, 50) +
        bslice_put_u32_le_ret(b4, 262144 + 4, 1) +
        bslice_put_u32_le_ret(b4, 262144 + 8, tot) +
        bslice_put_u32_le_ret(b4, 262144 + 12, mlen) +
        bslice_put_u64_le_ret(b4, 262144 + 16, mfv) +
        bslice_put_u64_le_ret(b4, 262144 + 24, total_sz) in
      let b5 = _ih != 999999999 ? memcpy_buf(b4, 262144 + 32, 1056, 64) : b4 in
      let _iw = write_nofollow(b5, 7424, 262144, 96 + tot * 128, 420) in
      _iw != 999999999 ? print_summary(b5, bslice_get_u64_le(b5, 96), bslice_get_u64_le(b5, 104), tot, 0, 1056, t0) : 0
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit)
fn cmd_build(b:int, force_verify:int) -> int =
  let t0 = now_us(b) in
  let bt = t0 != 999999999 ? b : b in
  let _st0 = bslice_put_u64_le_ret(bt, 160, t0) + bslice_put_u64_le_ret(bt, 136, force_verify) in
  let b0 = _st0 != 999999999 ? bt : bt in
  let cdir_len = cstrlen(b0, 4096, 480) in
  let _mk1 = sys_mkdir(b0 + 4096, 493) in
  let b1 = memcpy_buf(b0, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _ob != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let obj_len = cdir_len + 4 in
  let b1d = (_mk1 + _mk2) != 999999999 ? b1 : b1 in
  let b2 = build_index_path(b1d, obj_len) in
  let mlen = read_nofollow(b2, 5120, 8192, 65000) in
  (_mk1 < -17 || _mk2 < -17 || mlen <= 0) ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let mfv = fnv64_buf(b2, 8192, mlen) in
    let _ms = bslice_put_u64_le_ret(b2, 48, mlen) + bslice_put_u64_le_ret(b2, 56, obj_len) + bslice_put_u64_le_ret(b2, 144, mfv) in
    let b3 = _ms != 999999999 ? b2 : b2 in
    let isz = force_verify != 0 ? -1 : read_nofollow(b3, 7424, 262144, 32768) in
    (isz >= 96 &&
     gb(b3, 262144) == 71 && gb(b3, 262144 + 1) == 73 &&
     gb(b3, 262144 + 2) == 51 && gb(b3, 262144 + 3) == 50 &&
     bslice_get_u32_le(b3, 262144 + 4) == 1 &&
     bslice_get_u32_le(b3, 262144 + 12) == mlen &&
     bslice_get_u64_le(b3, 262144 + 16) == mfv) ? (
      let tot = bslice_get_u32_le(b3, 262144 + 8) in
      (tot >= 0 && tot <= 128 && isz == 96 + tot * 128) ? (
        let _fo = bslice_put_u64_le_ret(b3, 152, 1) in
        let b4 = _fo != 999999999 ? iterate(fast_entry_step, tot, b3) : b3 in
        bslice_get_u64_le(b4, 152) == 1 ? (
          let cur = 127 + tot * 16 in
          let b5 = emit_pro_epi(b4, cur) in
          let wrc = write_nofollow(b5, 5632, 2228224, cur + 14, 493) in
          wrc < 0 ? (
            let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            _w != 999999999 ? 3 : 3
          ) : print_summary(b5, tot, 0, tot, 1, 262144 + 32, bslice_get_u64_le(b5, 160))
        ) : cmd_full(b4, mlen, obj_len, mfv, bslice_get_u64_le(b4, 160))
      ) : cmd_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
    ) : cmd_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
  );


// =====================================================================
// Contour 1/2 v2: Variable-length real compiled x86-64 function sections
// with deterministic symbol table + CALL/JMP rel32 relocation patcher.
// Commands: link | link-verify <cache_dir> <manifest> <out_elf>
// Arena layout above 294912 (2 MB mmap):
//   294912..299007  : sec_path scratch
//   299008..315391  : sec_raw / .o32 v2 build buffer (max 16 KB)
//   315392..331775  : .o32 v2 readback buffer (max 16 KB)
//   2097152..339967  : sym_off[0..1023] (u64)
//   2109440..348159  : sym_present[0..1023] (u64)
//   2129920..364543  : reloc_table (max 1024 * 16 B: abs_patch_off:u64, target_sym:u64)
//   2752512..495615  : index.o32r fast-path buffer (96 B hdr + 88 B*tot + linked ELF64)
//   495616..496127  : indexr_path scratch (<cache_dir>/obj/index.o32r)
// =====================================================================

effect(mmap)
fn build_indexr_path(b:int, obj_len:int) -> int =
  let b1 = memcpy_buf(b, 495616, 4608, obj_len) in
  let _nm =
    sb(b1, 495616 + obj_len + 0, 47) + sb(b1, 495616 + obj_len + 1, 105) +
    sb(b1, 495616 + obj_len + 2, 110) + sb(b1, 495616 + obj_len + 3, 100) +
    sb(b1, 495616 + obj_len + 4, 101) + sb(b1, 495616 + obj_len + 5, 120) +
    sb(b1, 495616 + obj_len + 6, 46) + sb(b1, 495616 + obj_len + 7, 111) +
    sb(b1, 495616 + obj_len + 8, 51) + sb(b1, 495616 + obj_len + 9, 50) +
    sb(b1, 495616 + obj_len + 10, 114) + sb(b1, 495616 + obj_len + 11, 0) in
  _nm != 999999999 ? b1 : b1;

effect(mmap)
fn copy_tok_step(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let mlen = bslice_get_u64_le(b, 48) in
  let done = bslice_get_u64_le(b, 88) in
  (done != 0 || pos >= mlen) ? b : (
    let ch = gb(b, 8192 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (
      bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b
    ) : (
      let _w = sb(b, 294912 + i, ch) + bslice_put_u64_le_ret(b, 64, pos + 1) + bslice_put_u64_le_ret(b, 80, i + 1) in
      _w != 999999999 ? b : b
    )
  );

effect(mmap)
fn read_sec_path(b:int) -> int =
  let _z = bslice_put_u64_le_ret(b, 80, 0) + bslice_put_u64_le_ret(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(copy_tok_step, 480, b) : b in
  let plen = bslice_get_u64_le(b1, 80) in
  let _n = sb(b1, 294912 + plen, 0) + bslice_put_u64_le_ret(b1, 184, plen) in
  _n != 999999999 ? b1 : b1;

effect(mmap)
fn parse_reloc_pair_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let rem = bslice_get_u64_le(b, 192) in
    rem <= 0 ? b : (
      let b1 = iterate(skip_ws_step, 16, b) in
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _sv = bslice_put_u64_le_ret(b2, 248, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      let b3 = _sv != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
      let _p2 = bslice_put_u64_le_ret(b3, 72, 0) + bslice_put_u64_le_ret(b3, 80, 0) + bslice_put_u64_le_ret(b3, 88, 0) in
      let b4 = _p2 != 999999999 ? iterate(parse_num_step, 20, b3) : b3 in
      let tsym = bslice_get_u64_le(b4, 72) in
      let d2 = bslice_get_u64_le(b4, 80) in
      (d1 == 0 || d2 == 0) ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
        let cur_r = bslice_get_u64_le(b4, 200) in
        let ro = bslice_get_u64_le(b4, 208) + cur_r * 8 in
        let _w = bslice_put_u32_le_ret(b4, ro, bslice_get_u64_le(b4, 248)) + bslice_put_u32_le_ret(b4, ro + 4, tsym) +
                 bslice_put_u64_le_ret(b4, 200, cur_r + 1) + bslice_put_u64_le_ret(b4, 192, rem - 1) in
        _w != 999999999 ? b4 : b4
      )
    )
  );

// Build .o32 v2 chunk at 299008 (hdr 48 B + code + relocs), seal with SHA-256
effect(mmap)
fn seal_o32v2_chunk(b:int, sym_id:int, code_len:int, n_relocs:int) -> int =
  let _h =
    sb(b, 299008 + 0, 79) + sb(b, 299008 + 1, 51) +
    sb(b, 299008 + 2, 50) + sb(b, 299008 + 3, 86) +
    bslice_put_u32_le_ret(b, 299008 + 4, sym_id) +
    bslice_put_u32_le_ret(b, 299008 + 8, code_len) +
    bslice_put_u32_le_ret(b, 299008 + 12, n_relocs) in
  let b1 = _h != 999999999 ? zero_buf(b, 299008 + 16, 32) : b in
  // Build contiguous payload for SHA-256 at 139264: hdr[0..16] || code || relocs
  let b2 = memcpy_buf(b1, 500000, 299008, 16) in
  let b3 = memcpy_buf(b2, 500000 + 16, 299008 + 48, code_len + n_relocs * 8) in
  let b4 = sha256_raw_hex(b3, 500000, 16 + code_len + n_relocs * 8) in
  memcpy_buf(b4, 299008 + 16, 1024, 32);

// Verify .o32 v2 chunk at 315392 (size = rsz). Returns 1 if intact, 0 if tampered.
effect(mmap)
fn verify_o32v2_chunk(b:int, rsz:int, sym_id:int, code_len:int, n_relocs:int) -> int =
  let exp_sz = 48 + code_len + n_relocs * 8 in
  (rsz != exp_sz ||
   gb(b, 315392 + 0) != 79 || gb(b, 315392 + 1) != 51 ||
   gb(b, 315392 + 2) != 50 || gb(b, 315392 + 3) != 86 ||
   bslice_get_u32_le(b, 315392 + 4) != sym_id ||
   bslice_get_u32_le(b, 315392 + 8) != code_len ||
   bslice_get_u32_le(b, 315392 + 12) != n_relocs) ? 0 : (
    let b1 = memcpy_buf(b, 500000, 315392, 16) in
    let b2 = memcpy_buf(b1, 500000 + 16, 315392 + 48, code_len + n_relocs * 8) in
    let b3 = sha256_raw_hex(b2, 500000, 16 + code_len + n_relocs * 8) in
    ct_eq(b3, 315392 + 16, 1024, 32)
  );

effect(mmap, openat, fstat, close)
fn record_idxr_entry(b:int, tot:int, chunk_sz:int) -> int =
  let eoff = 2752512 + 96 + tot * 88 in
  let sr = stat_nofollow(b, 6144) in
  let m_sec = sr == 0 ? bslice_get_u64_le(b, 2048 + 88) : 0 in
  let m_nsec = sr == 0 ? bslice_get_u64_le(b, 2048 + 96) : 0 in
  let b1 = memcpy_buf(b, eoff, 1152, 64) in
  let b2 = tot < 1040 ? memcpy_buf(b1, 3276800 + tot * 64, 1152, 64) : b1 in
  let _m = bslice_put_u64_le_ret(b2, eoff + 64, m_sec) + bslice_put_u64_le_ret(b2, eoff + 72, m_nsec) + bslice_put_u64_le_ret(b2, eoff + 80, chunk_sz) in
  _m != 999999999 ? b2 : b2;

effect(mmap)
fn record_reloc_step(b:int, i:int) -> int =
  let src = 299008 + 48 + bslice_get_u64_le(b, 216) + i * 8 in
  let roff = bslice_get_u32_le(b, src) in
  let tsym = bslice_get_u32_le(b, src + 4) in
  let cur = bslice_get_u64_le(b, 128) in
  let rt = bslice_get_u64_le(b, 168) in
  let dst = 2129920 + (rt + i) * 16 in
  let _w = bslice_put_u64_le_ret(b, dst, cur + roff) + bslice_put_u64_le_ret(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

effect(mmap)
fn copy_reloc_rb_step(b:int, i:int) -> int =
  let src = 315392 + 48 + bslice_get_u64_le(b, 216) + i * 8 in
  let roff = bslice_get_u32_le(b, src) in
  let tsym = bslice_get_u32_le(b, src + 4) in
  let cur = bslice_get_u64_le(b, 128) in
  let rt = bslice_get_u64_le(b, 168) in
  let dst = 2129920 + (rt + i) * 16 in
  let _w = bslice_put_u64_le_ret(b, dst, cur + roff) + bslice_put_u64_le_ret(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

effect(mmap, openat, fstat, read, write, close)
fn link_one_sym(b:int, sym_id:int, code_len:int, n_relocs:int) -> int =
  (sym_id < 0 || sym_id >= 1040 || code_len <= 0 || code_len > 4096 || n_relocs < 0 || n_relocs > 16) ? (
    bslice_put_u64_le_ret(b, 120, 44) != 999999999 ? b : b
  ) : (
    // Compute content-addressed AST key = sha256(sym_id:u32 || code_len:u32 || n_relocs:u32 || code || relocs)
    let _k = bslice_put_u32_le_ret(b, 7168, sym_id) + bslice_put_u32_le_ret(b, 7172, code_len) + bslice_put_u32_le_ret(b, 7176, n_relocs) in
    let b1 = _k != 999999999 ? b : b in
    let b2 = memcpy_buf(b1, 500000, 7168, 12) in
    let b3 = memcpy_buf(b2, 500000 + 12, 299008 + 48, code_len + n_relocs * 8) in
    let b4 = sha256_raw_hex(b3, 500000, 12 + code_len + n_relocs * 8) in
    let b5 = memcpy_buf(b4, 1152, 1056, 64) in
    let obj_len = bslice_get_u64_le(b5, 56) in
    let b6 = build_chunk_path_from(b5, obj_len, 1152) in
    let chunk_sz = 48 + code_len + n_relocs * 8 in
    let rsz = read_nofollow(b6, 6144, 315392, 16384) in
    let cur = bslice_get_u64_le(b6, 128) in
    let tot = bslice_get_u64_le(b6, 112) in
    let rt = bslice_get_u64_le(b6, 168) in
    rsz >= 0 ? (
      verify_o32v2_chunk(b6, rsz, sym_id, code_len, n_relocs) == 0 ? (
        bslice_put_u64_le_ret(b6, 120, 42) != 999999999 ? b6 : b6
      ) : (
        let b7 = memcpy_buf(b6, 2228224 + cur, 315392 + 48, code_len) in
        let _s = bslice_put_u64_le_ret(b7, 2097152 + sym_id * 8, cur) + bslice_put_u64_le_ret(b7, 2109440 + sym_id * 8, 1) + bslice_put_u64_le_ret(b7, 216, code_len) in
        let b8 = _s != 999999999 ? iterate(copy_reloc_rb_step, n_relocs, b7) : b7 in
        let b9 = record_idxr_entry(b8, tot, chunk_sz) in
        let _u = bslice_put_u64_le_ret(b9, 96, bslice_get_u64_le(b9, 96) + 1) + bslice_put_u64_le_ret(b9, 112, tot + 1) +
                 bslice_put_u64_le_ret(b9, 128, cur + code_len) + bslice_put_u64_le_ret(b9, 168, rt + n_relocs) in
        _u != 999999999 ? b9 : b9
      )
    ) : (
      let b7 = seal_o32v2_chunk(b6, sym_id, code_len, n_relocs) in
      let wrc = write_nofollow(b7, 6144, 299008, chunk_sz, 420) in
      wrc < 0 ? (bslice_put_u64_le_ret(b7, 120, 43) != 999999999 ? b7 : b7) : (
        let b8 = memcpy_buf(b7, 2228224 + cur, 299008 + 48, code_len) in
        let _s = bslice_put_u64_le_ret(b8, 2097152 + sym_id * 8, cur) + bslice_put_u64_le_ret(b8, 2109440 + sym_id * 8, 1) + bslice_put_u64_le_ret(b8, 216, code_len) in
        let b9 = _s != 999999999 ? iterate(record_reloc_step, n_relocs, b8) : b8 in
        let b10 = record_idxr_entry(b9, tot, chunk_sz) in
        let _u = bslice_put_u64_le_ret(b10, 104, bslice_get_u64_le(b10, 104) + 1) + bslice_put_u64_le_ret(b10, 112, tot + 1) +
                 bslice_put_u64_le_ret(b10, 128, cur + code_len) + bslice_put_u64_le_ret(b10, 168, rt + n_relocs) in
        _u != 999999999 ? b10 : b10
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn link_line_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _svs = bslice_put_u64_le_ret(b2, 224, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
        let b4 = read_sec_path(b3) in
        let plen = bslice_get_u64_le(b4, 184) in
        plen <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let hfd = sys_openat(0 - 100, b4 + 294912, 131072, 0) in
          let code_len = hfd >= 0 ? sys_read(hfd, b4 + 299008 + 48, 4096) : -1 in
          let _hcl = hfd >= 0 ? sys_close(hfd) : 0 in
          (_hcl != 999999999 && code_len <= 0) ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let _svc = bslice_put_u64_le_ret(b4, 240, code_len) in
            let b5 = _svc != 999999999 ? iterate(skip_ws_step, 16, b4) : b4 in
            let _p2 = bslice_put_u64_le_ret(b5, 72, 0) + bslice_put_u64_le_ret(b5, 80, 0) + bslice_put_u64_le_ret(b5, 88, 0) in
            let b6 = _p2 != 999999999 ? iterate(parse_num_step, 20, b5) : b5 in
            let _svn = bslice_put_u64_le_ret(b6, 232, bslice_get_u64_le(b6, 72)) in
            let n_relocs = bslice_get_u64_le(b6, 72) in
            let d2 = bslice_get_u64_le(b6, 80) in
            d2 == 0 ? (bslice_put_u64_le_ret(b6, 120, 44) != 999999999 ? b6 : b6) : (
              let _rp = _svn + bslice_put_u64_le_ret(b6, 192, n_relocs) + bslice_put_u64_le_ret(b6, 200, 0) + bslice_put_u64_le_ret(b6, 208, 299008 + 48 + code_len) in
              let b7 = _rp != 999999999 ? iterate(parse_reloc_pair_step, 16, b6) : b6 in
              bslice_get_u64_le(b7, 120) != 0 ? b7 : link_one_sym(b7, bslice_get_u64_le(b7, 224), bslice_get_u64_le(b7, 240), bslice_get_u64_le(b7, 232))
            )
          )
        )
      )
    )
  );

// Pass 2: patch every CALL/JMP rel32 relocation
effect(mmap)
fn patch_reloc_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let ro = 2129920 + i * 16 in
    let poff = bslice_get_u64_le(b, ro) in
    let tsym = bslice_get_u64_le(b, ro + 8) in
    (tsym < 0 || tsym >= 1040 || bslice_get_u64_le(b, 2109440 + tsym * 8) == 0) ? (
      bslice_put_u64_le_ret(b, 120, 45) != 999999999 ? b : b
    ) : (
      let tgt_off = bslice_get_u64_le(b, 2097152 + tsym * 8) in
      let rel32 = tgt_off - (poff + 4) in
      bslice_put_u32_le_ret(b, 2228224 + poff, rel32) != 999999999 ? b : b
    )
  );

effect(mmap, openat, fstat, close)
fn fast_link_entry_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 152) == 0 ? b : (
    let obj_len = bslice_get_u64_le(b, 56) in
    let eoff = 2752512 + 96 + i * 88 in
    let b1 = build_chunk_path_from(b, obj_len, eoff) in
    let sr = stat_nofollow(b1, 6144) in
    let sz = sr == 0 ? bslice_get_u64_le(b1, 2048 + 48) : -1 in
    let m_sec = sr == 0 ? bslice_get_u64_le(b1, 2048 + 88) : -1 in
    let m_nsec = sr == 0 ? bslice_get_u64_le(b1, 2048 + 96) : -1 in
    (sr == 0 && sz == bslice_get_u64_le(b1, eoff + 80) && m_sec == bslice_get_u64_le(b1, eoff + 64) && m_nsec == bslice_get_u64_le(b1, eoff + 72)) ? b1 : (
      bslice_put_u64_le_ret(b1, 152, 0) != 999999999 ? b1 : b1
    )
  );

effect(mmap, write, clock_gettime)
fn print_link_summary(b:int, hits:int, misses:int, tot:int, relocs:int, fast:int, sha_off:int, t0:int) -> int =
  bslice_get_u64_le(b, 3400192) != 0 ? 0 :
  let t1 = now_us(b) in
  let dt = t1 - t0 in
  let _w0 = sys_write(1, "O32_LINK hits=", 14) in
  let _w1 = _w0 != 999999999 ? write_u64_dec(b, hits) : 0 in
  let _w2 = _w1 != 999999999 ? sys_write(1, " misses=", 8) : 0 in
  let _w3 = _w2 != 999999999 ? write_u64_dec(b, misses) : 0 in
  let _w4 = _w3 != 999999999 ? sys_write(1, " total=", 7) : 0 in
  let _w5 = _w4 != 999999999 ? write_u64_dec(b, tot) : 0 in
  let _w6 = _w5 != 999999999 ? sys_write(1, " relocs=", 8) : 0 in
  let _w7 = _w6 != 999999999 ? write_u64_dec(b, relocs) : 0 in
  let _w8 = _w7 != 999999999 ? sys_write(1, " fast=", 6) : 0 in
  let _w9 = _w8 != 999999999 ? write_u64_dec(b, fast) : 0 in
  let _w10 = _w9 != 999999999 ? sys_write(1, " out_sha=", 9) : 0 in
  let _w11 = _w10 != 999999999 ? sys_write(1, b + sha_off, 64) : 0 in
  let _w12 = _w11 != 999999999 ? sys_write(1, " relink_us=", 11) : 0 in
  let _w13 = _w12 != 999999999 ? write_u64_dec(b, dt) : 0 in
  let gc_rm_p = bslice_get_u64_le(b, 520016) in
  let _wg = (_w13 != 999999999 && gc_rm_p > 0) ? (sys_write(1, " gc_rm=", 7) + write_u64_dec(b, gc_rm_p)) : 0 in
  let _w14 = (_w13 + _wg) != 999999999 ? sys_write(1, "\n", 1) : 0 in
  _w14 != 999999999 ? 0 : 0;

// Arena above 3276800:
//   3276800..540671 : active 64-byte hex SHA-256 keys (max 256 * 64 B)
//   589824..655359 : getdents64 buffer (64 KB)
// Scalar scratch reused:
//   264=gc_active_cnt, 272=gc_kept, 280=gc_removed, 288=gc_fd, 296=gc_pos, 304=gc_nread, 312=gc_match
// =====================================================================

effect(mmap)
fn gc_cmp64_step(b:int, k:int) -> int =
  let nm = bslice_get_u64_le(b, 520056) in
  bslice_get_u64_le(b, 520048) != 0 ? b : (
    ct_eq(b, nm, 3276800 + k * 64, 64) == 1 ? (
      bslice_put_u64_le_ret(b, 520048, 1) != 999999999 ? b : b
    ) : b
  );

effect(mmap, unlinkat)
fn gc_dirent_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 520032) in
  let nread = bslice_get_u64_le(b, 520040) in
  pos >= nread ? b : (
    let base_e = 589824 + pos in
    let reclen = gb(b, base_e + 16) | (gb(b, base_e + 17) << 8) in
    reclen <= 0 ? (bslice_put_u64_le_ret(b, 520032, nread) != 999999999 ? b : b) : (
      let nm = base_e + 19 in
      let nlen = cstrlen(b, nm, 255) in
      let _np = bslice_put_u64_le_ret(b, 520032, pos + reclen) in
      let b1 = _np != 999999999 ? b : b in
      (nlen == 68 &&
       gb(b1, nm + 64) == 46 && gb(b1, nm + 65) == 111 &&
       gb(b1, nm + 66) == 51 && gb(b1, nm + 67) == 50) ? (
        let _sm = bslice_put_u64_le_ret(b1, 520048, 0) + bslice_put_u64_le_ret(b1, 520056, nm) in
        let b2 = _sm != 999999999 ? iterate(gc_cmp64_step, bslice_get_u64_le(b1, 520000), b1) : b1 in
        bslice_get_u64_le(b2, 520048) != 0 ? (
          bslice_put_u64_le_ret(b2, 520008, bslice_get_u64_le(b2, 520008) + 1) != 999999999 ? b2 : b2
        ) : (
          let u = sys_unlinkat(bslice_get_u64_le(b2, 520024), b2 + nm, 0) in
          u == 0 ? (bslice_put_u64_le_ret(b2, 520016, bslice_get_u64_le(b2, 520016) + 1) != 999999999 ? b2 : b2) :
                   (bslice_put_u64_le_ret(b2, 120, 43) != 999999999 ? b2 : b2)
        )
      ) : b1
    )
  );

effect(mmap, getdents64, unlinkat)
fn gc_dents_batch(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let n = sys_getdents64(bslice_get_u64_le(b, 520024), b + 589824, 65536) in
    n <= 0 ? b : (
      let _s = bslice_put_u64_le_ret(b, 520032, 0) + bslice_put_u64_le_ret(b, 520040, n) in
      _s != 999999999 ? iterate(gc_dirent_step, 512, b) : b
    )
  );


effect(mmap)
fn gc_count_dirent_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 520032) in
  let nread = bslice_get_u64_le(b, 520040) in
  pos >= nread ? b : (
    let base_e = 589824 + pos in
    let reclen = gb(b, base_e + 16) | (gb(b, base_e + 17) << 8) in
    reclen <= 0 ? (bslice_put_u64_le_ret(b, 520032, nread) != 999999999 ? b : b) : (
      let nm = base_e + 19 in
      let nlen = cstrlen(b, nm, 255) in
      let _np = bslice_put_u64_le_ret(b, 520032, pos + reclen) in
      let b1 = _np != 999999999 ? b : b in
      (nlen == 68 &&
       gb(b1, nm + 64) == 46 && gb(b1, nm + 65) == 111 &&
       gb(b1, nm + 66) == 51 && gb(b1, nm + 67) == 50) ? (
        bslice_put_u64_le_ret(b1, 520016, bslice_get_u64_le(b1, 520016) + 1) != 999999999 ? b1 : b1
      ) : b1
    )
  );

effect(mmap, getdents64)
fn gc_count_batch(b:int, _i:int) -> int =
  let n = sys_getdents64(bslice_get_u64_le(b, 520024), b + 589824, 65536) in
  n <= 0 ? b : (
    let _s = bslice_put_u64_le_ret(b, 520032, 0) + bslice_put_u64_le_ret(b, 520040, n) in
    _s != 999999999 ? iterate(gc_count_dirent_step, 512, b) : b
  );

// Threshold auto-GC inside cmd_link_full when misses > 0 and orphan .o32 count >= 5
effect(mmap, openat, close, getdents64, unlinkat)
fn auto_gc_if_needed(b:int, tot:int) -> int =
  let _z = bslice_put_u64_le_ret(b, 520016, 0) in
  let dfd = _z != 999999999 ? sys_openat(0 - 100, b + 4608, 65536 | 131072, 0) : -1 in
  dfd < 0 ? b : (
    let _sd = bslice_put_u64_le_ret(b, 520024, dfd) in
    let b1 = _sd != 999999999 ? iterate(gc_count_batch, 16, b) : b in
    let _cl1 = sys_close(dfd) in
    let cnt = bslice_get_u64_le(b1, 520016) in
    cnt < (tot + 5) ? (
      let _zr = bslice_put_u64_le_ret(b1, 520016, 0) in
      (_cl1 + _zr) != 999999999 ? b1 : b1
    ) : (
      let _init = bslice_put_u64_le_ret(b1, 520000, tot) + bslice_put_u64_le_ret(b1, 520008, 0) + bslice_put_u64_le_ret(b1, 520016, 0) in
      let dfd2 = _init != 999999999 ? sys_openat(0 - 100, b1 + 4608, 65536 | 131072, 0) : -1 in
      dfd2 < 0 ? b1 : (
        let _sd2 = bslice_put_u64_le_ret(b1, 520024, dfd2) in
        let b2 = _sd2 != 999999999 ? iterate(gc_dents_batch, 16, b1) : b1 in
        let _cl2 = sys_close(dfd2) in
        let _rz = bslice_put_u64_le_ret(b2, 120, 0) in
        (_cl2 + _rz) != 999999999 ? b2 : b2
      )
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime, exit)
fn cmd_link_full(b:int, mlen:int, obj_len:int, mfv:int, t0:int) -> int =
  let bz = zero_buf(b, 2109440, 8448) in
  let _init =
    bslice_put_u64_le_ret(bz, 48, mlen) + bslice_put_u64_le_ret(bz, 56, obj_len) + bslice_put_u64_le_ret(bz, 64, 0) +
    bslice_put_u64_le_ret(bz, 96, 0) + bslice_put_u64_le_ret(bz, 104, 0) + bslice_put_u64_le_ret(bz, 112, 0) +
    bslice_put_u64_le_ret(bz, 120, 0) + bslice_put_u64_le_ret(bz, 128, 148) + bslice_put_u64_le_ret(bz, 168, 1) in
  // _start: mov rdi,[rsp]; lea rsi,[rsp+8]; call main; movzx rdi,dil; exit
  let _stub =
    sb(bz, 2228224 + 120, 72) + sb(bz, 2228224 + 121, 139) + sb(bz, 2228224 + 122, 60) + sb(bz, 2228224 + 123, 36) +
    sb(bz, 2228224 + 124, 72) + sb(bz, 2228224 + 125, 141) + sb(bz, 2228224 + 126, 116) + sb(bz, 2228224 + 127, 36) + sb(bz, 2228224 + 128, 8) +
    sb(bz, 2228224 + 129, 232) +
    bslice_put_u32_le_ret(bz, 2228224 + 130, 0) +
    sb(bz, 2228224 + 134, 72) + sb(bz, 2228224 + 135, 137) + sb(bz, 2228224 + 136, 199) +
    sb(bz, 2228224 + 137, 64) + sb(bz, 2228224 + 138, 15) + sb(bz, 2228224 + 139, 182) +
    sb(bz, 2228224 + 140, 255) +
    sb(bz, 2228224 + 141, 184) + sb(bz, 2228224 + 142, 231) + sb(bz, 2228224 + 143, 0) +
    sb(bz, 2228224 + 144, 0) + sb(bz, 2228224 + 145, 0) +
    sb(bz, 2228224 + 146, 15) + sb(bz, 2228224 + 147, 5) +
    bslice_put_u64_le_ret(bz, 2129920, 130) + bslice_put_u64_le_ret(bz, 2129928, 0) in
  let b2 = (_init + _stub) != 999999999 ? iterate(link_line_step, 1040, bz) : bz in
  let err1 = bslice_get_u64_le(b2, 120) in
  err1 != 0 ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : (err1 == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                          sys_write(1, "O32_CACHE_ERR=LINK_FAIL\n", 24)) in
    _w != 999999999 ? err1 : err1
  ) : (
    let reloc_cnt = bslice_get_u64_le(b2, 168) in
    let b3 = iterate(patch_reloc_step, reloc_cnt, b2) in
    let err2 = bslice_get_u64_le(b3, 120) in
    err2 != 0 ? (
      let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=UNRESOLVED_SYM\n", 29) in
      _w != 999999999 ? err2 : err2
    ) : (
      let total_sz = bslice_get_u64_le(b3, 128) in
      let tot = bslice_get_u64_le(b3, 112) in
      let b4 = emit_elf64_header(b3, total_sz) in
      let b5 = sha256_raw_hex(b4, 2228224, total_sz) in
      let wrc = write_nofollow(b5, 5632, 2228224, total_sz, 493) in
      wrc < 0 ? (
        let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
        _w != 999999999 ? 3 : 3
      ) : (
        let _ih =
          sb(b5, 2752512 + 0, 71) + sb(b5, 2752512 + 1, 82) +
          sb(b5, 2752512 + 2, 51) + sb(b5, 2752512 + 3, 50) +
          bslice_put_u32_le_ret(b5, 2752512 + 4, 3) +
          bslice_put_u32_le_ret(b5, 2752512 + 8, tot) +
          bslice_put_u32_le_ret(b5, 2752512 + 12, mlen) +
          bslice_put_u64_le_ret(b5, 2752512 + 16, mfv) +
          bslice_put_u32_le_ret(b5, 2752512 + 24, total_sz) +
          bslice_put_u32_le_ret(b5, 2752512 + 28, reloc_cnt) in
        let b6 = _ih != 999999999 ? memcpy_buf(b5, 2752512 + 32, 1056, 64) : b5 in
        let b7 = memcpy_buf(b6, 2752512 + 96 + tot * 88, 2228224, total_sz) in
        let _iw = write_nofollow(b7, 495616, 2752512, 96 + tot * 88 + total_sz, 420) in
        let b8 = (_iw != 999999999 && bslice_get_u64_le(b7, 104) > 0 && tot <= 1040) ? auto_gc_if_needed(b7, tot) : (bslice_put_u64_le_ret(b7, 520016, 0) != 999999999 ? b7 : b7) in
        let gc_rm = bslice_get_u64_le(b8, 520016) in
        let _ps = print_link_summary(b8, bslice_get_u64_le(b8, 96), bslice_get_u64_le(b8, 104), tot, reloc_cnt, 0, 1056, t0) in
        (_ps + gc_rm) != 999999999 ? 0 : 0
      )
    )
  );


effect(mmap)
fn fnv_w8_acc(h:int, i:int, b:int) -> int =
  let o = bslice_get_u64_le(b, 0) + i * 8 in
  let w = bslice_get_u32_le(b, o) | (bslice_get_u32_le(b, o + 4) << 32) in
  (h ^ w) * 1099511628211;

effect(mmap)
fn fnv_w64_acc(h:int, i:int, b:int) -> int =
  let o = bslice_get_u64_le(b, 0) + i * 64 in
  let x0 = (buf_byte(b, o + 0) & 255) | ((buf_byte(b, o + 1) & 255) << 8) | ((buf_byte(b, o + 2) & 255) << 16) | ((buf_byte(b, o + 3) & 255) << 24) |
           ((buf_byte(b, o + 4) & 255) << 32) | ((buf_byte(b, o + 5) & 255) << 40) | ((buf_byte(b, o + 6) & 255) << 48) | ((buf_byte(b, o + 7) & 255) << 56) in
  let x1 = (buf_byte(b, o + 8) & 255) | ((buf_byte(b, o + 9) & 255) << 8) | ((buf_byte(b, o + 10) & 255) << 16) | ((buf_byte(b, o + 11) & 255) << 24) |
           ((buf_byte(b, o + 12) & 255) << 32) | ((buf_byte(b, o + 13) & 255) << 40) | ((buf_byte(b, o + 14) & 255) << 48) | ((buf_byte(b, o + 15) & 255) << 56) in
  let x2 = (buf_byte(b, o + 16) & 255) | ((buf_byte(b, o + 17) & 255) << 8) | ((buf_byte(b, o + 18) & 255) << 16) | ((buf_byte(b, o + 19) & 255) << 24) |
           ((buf_byte(b, o + 20) & 255) << 32) | ((buf_byte(b, o + 21) & 255) << 40) | ((buf_byte(b, o + 22) & 255) << 48) | ((buf_byte(b, o + 23) & 255) << 56) in
  let x3 = (buf_byte(b, o + 24) & 255) | ((buf_byte(b, o + 25) & 255) << 8) | ((buf_byte(b, o + 26) & 255) << 16) | ((buf_byte(b, o + 27) & 255) << 24) |
           ((buf_byte(b, o + 28) & 255) << 32) | ((buf_byte(b, o + 29) & 255) << 40) | ((buf_byte(b, o + 30) & 255) << 48) | ((buf_byte(b, o + 31) & 255) << 56) in
  let x4 = (buf_byte(b, o + 32) & 255) | ((buf_byte(b, o + 33) & 255) << 8) | ((buf_byte(b, o + 34) & 255) << 16) | ((buf_byte(b, o + 35) & 255) << 24) |
           ((buf_byte(b, o + 36) & 255) << 32) | ((buf_byte(b, o + 37) & 255) << 40) | ((buf_byte(b, o + 38) & 255) << 48) | ((buf_byte(b, o + 39) & 255) << 56) in
  let x5 = (buf_byte(b, o + 40) & 255) | ((buf_byte(b, o + 41) & 255) << 8) | ((buf_byte(b, o + 42) & 255) << 16) | ((buf_byte(b, o + 43) & 255) << 24) |
           ((buf_byte(b, o + 44) & 255) << 32) | ((buf_byte(b, o + 45) & 255) << 40) | ((buf_byte(b, o + 46) & 255) << 48) | ((buf_byte(b, o + 47) & 255) << 56) in
  let x6 = (buf_byte(b, o + 48) & 255) | ((buf_byte(b, o + 49) & 255) << 8) | ((buf_byte(b, o + 50) & 255) << 16) | ((buf_byte(b, o + 51) & 255) << 24) |
           ((buf_byte(b, o + 52) & 255) << 32) | ((buf_byte(b, o + 53) & 255) << 40) | ((buf_byte(b, o + 54) & 255) << 48) | ((buf_byte(b, o + 55) & 255) << 56) in
  let x7 = (buf_byte(b, o + 56) & 255) | ((buf_byte(b, o + 57) & 255) << 8) | ((buf_byte(b, o + 58) & 255) << 16) | ((buf_byte(b, o + 59) & 255) << 24) |
           ((buf_byte(b, o + 60) & 255) << 32) | ((buf_byte(b, o + 61) & 255) << 40) | ((buf_byte(b, o + 62) & 255) << 48) | ((buf_byte(b, o + 63) & 255) << 56) in
  let h0 = (h  ^ x0) * 1099511628211 in
  let h1 = (h0 ^ x1) * 1099511628211 in
  let h2 = (h1 ^ x2) * 1099511628211 in
  let h3 = (h2 ^ x3) * 1099511628211 in
  let h4 = (h3 ^ x4) * 1099511628211 in
  let h5 = (h4 ^ x5) * 1099511628211 in
  let h6 = (h5 ^ x6) * 1099511628211 in
  (h6 ^ x7) * 1099511628211;

effect(mmap)
fn fnv64_fast_buf(b:int, off:int, len:int) -> int =
  let nb = len >> 6 in
  let rem_b = len & 63 in
  let nw = rem_b >> 3 in
  let rem = rem_b & 7 in
  let _p = bslice_put_u64_le_ret(b, 0, off) in
  let h1 = (_p != 999999999 && nb > 0) ? iterate(fnv_w64_acc, nb, -3750763034362895579, b) : -3750763034362895579 in
  let _pw = bslice_put_u64_le_ret(b, 0, off + (nb << 6)) in
  let h2 = (_pw != 999999999 && nw > 0) ? iterate(fnv_w8_acc, nw, h1, b) : h1 in
  rem == 0 ? h2 : (
    let _pt = bslice_put_u64_le_ret(b, 0, off + (nb << 6) + (nw << 3)) + bslice_put_u64_le_ret(b, 16, h2) in
    let b2 = _pt != 999999999 ? iterate(fnv_step, rem, b) : b in
    bslice_get_u64_le(b2, 16)
  );

effect(mmap)
fn skip_to_nl_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let mlen = bslice_get_u64_le(b, 48) in
  pos >= mlen ? b : (
    gb(b, 8192 + pos) == 10 ? (bslice_put_u64_le_ret(b, 64, pos + 1) != 999999999 ? b : b) : (
      let _u = bslice_put_u64_le_ret(b, 64, pos + 1) in
      _u != 999999999 ? b : b
    )
  );

effect(mmap)
fn skip_to_nl(b:int) -> int =
  let _z = bslice_put_u64_le_ret(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(skip_to_nl_step2, 64, b) : b in
  b1;

effect(mmap)
fn skip_to_nl_step2(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 88) != 0 ? b : (
    let pos = bslice_get_u64_le(b, 64) in
    let mlen = bslice_get_u64_le(b, 48) in
    pos >= mlen ? (bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b) : (
      let ch = gb(b, 8192 + pos) in
      let _u = bslice_put_u64_le_ret(b, 64, pos + 1) + (ch == 10 ? bslice_put_u64_le_ret(b, 88, 1) : 0) in
      _u != 999999999 ? b : b
    )
  );

effect(mmap)
fn read_sec_path_fast(b:int) -> int =
  let _z = bslice_put_u64_le_ret(b, 80, 0) + bslice_put_u64_le_ret(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(copy_tok_step, 64, b) : b in
  let plen = bslice_get_u64_le(b1, 80) in
  let _n = sb(b1, 294912 + plen, 0) + bslice_put_u64_le_ret(b1, 184, plen) in
  _n != 999999999 ? b1 : b1;

effect(mmap, openat, fstat, read, close)
fn hash_sec_line_step(b:int, _i:int) -> int =
  (bslice_get_u64_le(b, 120) != 0 || bslice_get_u64_le(b, 64) >= bslice_get_u64_le(b, 48)) ? b : (
    let b1 = iterate(skip_ws_step, 8, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 8, b1) : b1 in
      let _svs = bslice_put_u64_le_ret(b2, 224, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 4, b2) : b2 in
        let b4 = read_sec_path_fast(b3) in
        let plen = bslice_get_u64_le(b4, 184) in
        plen <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let code_len = read_nofollow(b4, 294912, 299008 + 48, 4096) in
          code_len <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let sfv = fnv64_fast_buf(b4, 299008 + 48, code_len) in
            let acc0 = bslice_get_u64_le(b4, 256) in
            let acc1 = (acc0 ^ bslice_get_u64_le(b4, 224)) * 1099511628211 in
            let acc2 = (acc1 ^ code_len) * 1099511628211 in
            let acc3 = (acc2 ^ sfv) * 1099511628211 in
            let _sa = bslice_put_u64_le_ret(b4, 256, acc3) in
            _sa != 999999999 ? skip_to_nl(b4) : b4
          )
        )
      )
    )
  );


// Fast-index v3 slab path helpers (arena >= 920000):
//   920000..920511  : slabs_man_path scratch
//   920512..986047  : slabs.o32 manifest contents (64 KB)
//   986048..986559  : current slab file path scratch
//   986560..1183167 : slab read buffer (192 KB)
effect(mmap)
fn derive_slabs_path(b:int) -> int =
  let mlen = cstrlen(b, 5120, 480) in
  mlen < 12 ? 0 : (
    let p = 5120 + mlen - 12 in
    (gb(b, p + 0) == 109 && gb(b, p + 1) == 97 && gb(b, p + 2) == 110 &&
     gb(b, p + 3) == 105 && gb(b, p + 4) == 102 && gb(b, p + 5) == 101 &&
     gb(b, p + 6) == 115 && gb(b, p + 7) == 116 && gb(b, p + 8) == 46 &&
     gb(b, p + 9) == 111 && gb(b, p + 10) == 51 && gb(b, p + 11) == 50) ? (
      let b1 = memcpy_buf(b, 920000, 5120, mlen - 12) in
      let q = 920000 + mlen - 12 in
      let _s =
        sb(b1, q + 0, 115) + sb(b1, q + 1, 108) + sb(b1, q + 2, 97) +
        sb(b1, q + 3, 98) + sb(b1, q + 4, 115) + sb(b1, q + 5, 46) +
        sb(b1, q + 6, 111) + sb(b1, q + 7, 51) + sb(b1, q + 8, 50) +
        sb(b1, q + 9, 0) in
      _s != 999999999 ? 1 : 0
    ) : 0
  );

effect(mmap)
fn copy_slab_line_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let slen = bslice_get_u64_le(b, 48) in
  let lp = bslice_get_u64_le(b, 184) in
  pos >= slen ? b : (
    let c = gb(b, 920512 + pos) in
    (c == 10 || c == 13) ? b : (
      let _w = sb(b, 986048 + lp, c) + bslice_put_u64_le_ret(b, 64, pos + 1) + bslice_put_u64_le_ret(b, 184, lp + 1) in
      _w != 999999999 ? b : b
    )
  );

effect(mmap, openat, read, close)
fn hash_slab_line_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let pos = bslice_get_u64_le(b, 64) in
    let slen = bslice_get_u64_le(b, 48) in
    pos >= slen ? b : (
      let _z = bslice_put_u64_le_ret(b, 184, 0) in
      let b1 = _z != 999999999 ? iterate(copy_slab_line_step, 128, b) : b in
      let plen = bslice_get_u64_le(b1, 184) in
      let _p0 = sb(b1, 986048 + plen, 0) in
      let p2 = bslice_get_u64_le(b1, 64) in
      let _sk = (p2 < slen && gb(b1, 920512 + p2) == 10) ? bslice_put_u64_le_ret(b1, 64, p2 + 1) : 0 in
      plen <= 0 ? ((_p0 + _sk) != 999999999 ? b1 : b1) : (
        let fd = (_p0 + _sk) != 999999999 ? sys_openat(0 - 100, b1 + 986048, 131072, 0) : -1 in
        fd < 0 ? (bslice_put_u64_le_ret(b1, 120, 44) != 999999999 ? b1 : b1) : (
          let n = sys_read(fd, b1 + 986560, 196000) in
          let _cl = sys_close(fd) in
          n <= 0 ? (bslice_put_u64_le_ret(b1, 120, 44) != 999999999 ? b1 : b1) : (
            let hprev = bslice_get_u64_le(b1, 256) in
            let sfv = fnv64_fast_buf(b1, 986560, n) in
            let h1 = (hprev ^ n) * 1099511628211 in
            let h2 = (h1 ^ sfv) * 1099511628211 in
            let _hs = bslice_put_u64_le_ret(b1, 256, h2) in
            (_cl + _hs) != 999999999 ? b1 : b1
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit)
fn cmd_link(b:int, force_verify:int) -> int =
  let t0 = now_us(b) in
  let bt = t0 != 999999999 ? b : b in
  let _st0 = bslice_put_u64_le_ret(bt, 160, t0) + bslice_put_u64_le_ret(bt, 136, force_verify) in
  let b0 = _st0 != 999999999 ? bt : bt in
  let cdir_len = cstrlen(b0, 4096, 480) in
  let _mk1 = sys_mkdir(b0 + 4096, 493) in
  let b1 = memcpy_buf(b0, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _ob != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let obj_len = cdir_len + 4 in
  let b1d = (_mk1 + _mk2) != 999999999 ? b1 : b1 in
  let b2 = build_indexr_path(b1d, obj_len) in
  let mlen = read_nofollow(b2, 5120, 8192, 65000) in
  (_mk1 < -17 || _mk2 < -17 || mlen <= 0) ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let mfv0 = fnv64_fast_buf(b2, 8192, mlen) in
    let has_slabs = derive_slabs_path(b2) in
    let smlen = has_slabs == 1 ? read_nofollow(b2, 920000, 920512, 65000) : -1 in
    let b2s = smlen > 0 ? (
      let _hs0 = bslice_put_u64_le_ret(b2, 48, smlen) + bslice_put_u64_le_ret(b2, 56, obj_len) + bslice_put_u64_le_ret(b2, 64, 0) + bslice_put_u64_le_ret(b2, 120, 0) + bslice_put_u64_le_ret(b2, 256, (mfv0 ^ smlen) * 1099511628211) in
      _hs0 != 999999999 ? iterate(hash_slab_line_step, 128, b2) : b2
    ) : (
      let _hs0 = bslice_put_u64_le_ret(b2, 48, mlen) + bslice_put_u64_le_ret(b2, 56, obj_len) + bslice_put_u64_le_ret(b2, 64, 0) + bslice_put_u64_le_ret(b2, 120, 0) + bslice_put_u64_le_ret(b2, 256, mfv0) in
      _hs0 != 999999999 ? iterate(hash_sec_line_step, 1040, b2) : b2
    ) in
    let mfv = bslice_get_u64_le(b2s, 256) in
    let _ms = bslice_put_u64_le_ret(b2s, 144, mfv) in
    let b3 = _ms != 999999999 ? b2s : b2s in
    let isz = (force_verify != 0 || bslice_get_u64_le(b3, 120) != 0) ? -1 : read_nofollow(b3, 495616, 2752512, 520000) in
    (isz >= 96 &&
     gb(b3, 2752512) == 71 && gb(b3, 2752512 + 1) == 82 &&
     gb(b3, 2752512 + 2) == 51 && gb(b3, 2752512 + 3) == 50 &&
     bslice_get_u32_le(b3, 2752512 + 4) == 3 &&
     bslice_get_u32_le(b3, 2752512 + 12) == mlen &&
     bslice_get_u64_le(b3, 2752512 + 16) == mfv) ? (
      let tot = bslice_get_u32_le(b3, 2752512 + 8) in
      let total_sz = bslice_get_u32_le(b3, 2752512 + 24) in
      let reloc_cnt = bslice_get_u32_le(b3, 2752512 + 28) in
      (tot >= 0 && tot <= 1040 && total_sz > 0 && isz == 96 + tot * 88 + total_sz) ? (
        let _fo = bslice_put_u64_le_ret(b3, 152, 1) in
        let b4 = (_fo != 999999999 && smlen <= 0) ? iterate(fast_link_entry_step, tot, b3) : b3 in
        bslice_get_u64_le(b4, 152) == 1 ? (
          let elf_off = 2752512 + 96 + tot * 88 in
          let wrc = write_nofollow(b4, 5632, elf_off, total_sz, 493) in
          wrc < 0 ? (
            let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            _w != 999999999 ? 3 : 3
          ) : print_link_summary(bslice_put_u64_le_ret(b4, 520016, 0) != 999999999 ? b4 : b4, tot, 0, tot, reloc_cnt, 1, 2752512 + 32, bslice_get_u64_le(b4, 160))
        ) : cmd_link_full(b4, mlen, obj_len, mfv, bslice_get_u64_le(b4, 160))
      ) : cmd_link_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
    ) : cmd_link_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
  );


// =====================================================================
// Orphaned .o32 Chunk Garbage Collector (gc <cache_dir> <manifest>)
effect(mmap, openat, fstat, read, close)
fn gc_mark_line_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _svs = bslice_put_u64_le_ret(b2, 224, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
        let b4 = read_sec_path(b3) in
        let plen = bslice_get_u64_le(b4, 184) in
        plen <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let code_len = read_nofollow(b4, 294912, 299008 + 48, 4096) in
          code_len <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let _svc = bslice_put_u64_le_ret(b4, 240, code_len) in
            let b5 = _svc != 999999999 ? iterate(skip_ws_step, 16, b4) : b4 in
            let _p2 = bslice_put_u64_le_ret(b5, 72, 0) + bslice_put_u64_le_ret(b5, 80, 0) + bslice_put_u64_le_ret(b5, 88, 0) in
            let b6 = _p2 != 999999999 ? iterate(parse_num_step, 20, b5) : b5 in
            let _svn = bslice_put_u64_le_ret(b6, 232, bslice_get_u64_le(b6, 72)) in
            let n_relocs = bslice_get_u64_le(b6, 72) in
            let d2 = bslice_get_u64_le(b6, 80) in
            d2 == 0 ? (bslice_put_u64_le_ret(b6, 120, 44) != 999999999 ? b6 : b6) : (
              let _rp = _svn + bslice_put_u64_le_ret(b6, 192, n_relocs) + bslice_put_u64_le_ret(b6, 200, 0) + bslice_put_u64_le_ret(b6, 208, 299008 + 48 + code_len) in
              let b7 = _rp != 999999999 ? iterate(parse_reloc_pair_step, 16, b6) : b6 in
              bslice_get_u64_le(b7, 120) != 0 ? b7 : (
                let sym_id = bslice_get_u64_le(b7, 224) in
                let cl = bslice_get_u64_le(b7, 240) in
                let nr = bslice_get_u64_le(b7, 232) in
                let _k = bslice_put_u32_le_ret(b7, 7168, sym_id) + bslice_put_u32_le_ret(b7, 7172, cl) + bslice_put_u32_le_ret(b7, 7176, nr) in
                let b8 = _k != 999999999 ? memcpy_buf(b7, 500000, 7168, 12) : b7 in
                let b9 = memcpy_buf(b8, 500000 + 12, 299008 + 48, cl + nr * 8) in
                let b10 = sha256_raw_hex(b9, 500000, 12 + cl + nr * 8) in
                let cnt = bslice_get_u64_le(b10, 520000) in
                cnt >= 1040 ? (bslice_put_u64_le_ret(b10, 120, 44) != 999999999 ? b10 : b10) : (
                  let b11 = memcpy_buf(b10, 3276800 + cnt * 64, 1056, 64) in
                  bslice_put_u64_le_ret(b11, 520000, cnt + 1) != 999999999 ? b11 : b11
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close, getdents64, unlinkat, exit)
fn cmd_gc(b:int) -> int =
  let cdir_len = cstrlen(b, 4096, 480) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let mlen = _ob != 999999999 ? read_nofollow(b1, 5120, 8192, 65000) : -1 in
  mlen <= 0 ? (
    let _w = sys_write(1, "O32_GC_ERR=MANIFEST_IO\n", 23) in
    _w != 999999999 ? 2 : 2
  ) : (
    let _init = bslice_put_u64_le_ret(b1, 48, mlen) + bslice_put_u64_le_ret(b1, 64, 0) + bslice_put_u64_le_ret(b1, 120, 0) +
                bslice_put_u64_le_ret(b1, 520000, 0) + bslice_put_u64_le_ret(b1, 520008, 0) + bslice_put_u64_le_ret(b1, 520016, 0) in
    let b2 = _init != 999999999 ? iterate(gc_mark_line_step, 1040, b1) : b1 in
    bslice_get_u64_le(b2, 120) != 0 ? (
      let _w = sys_write(1, "O32_GC_ERR=BAD_MANIFEST\n", 24) in
      _w != 999999999 ? 44 : 44
    ) : (
      let dfd = sys_openat(0 - 100, b2 + 4608, 65536 | 131072, 0) in
      dfd < 0 ? (
        let _w = sys_write(1, "O32_GC_ERR=OBJ_DIR\n", 19) in
        _w != 999999999 ? 3 : 3
      ) : (
        let _sd = bslice_put_u64_le_ret(b2, 520024, dfd) in
        let b3 = _sd != 999999999 ? iterate(gc_dents_batch, 16, b2) : b2 in
        let _cl = sys_close(dfd) in
        let _w0 = sys_write(1, "O32_GC active=", 14) in
        let _w1 = _w0 != 999999999 ? write_u64_dec(b3, bslice_get_u64_le(b3, 520000)) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(1, " kept=", 6) : 0 in
        let _w3 = _w2 != 999999999 ? write_u64_dec(b3, bslice_get_u64_le(b3, 520008)) : 0 in
        let _w4 = _w3 != 999999999 ? sys_write(1, " removed=", 9) : 0 in
        let _w5 = _w4 != 999999999 ? write_u64_dec(b3, bslice_get_u64_le(b3, 520016)) : 0 in
        let _w6 = _w5 != 999999999 ? sys_write(1, "\n", 1) : 0 in
        (_cl + _w6) != 999999999 ? bslice_get_u64_le(b3, 120) : 0
      )
    )
  );


// =====================================================================
// Persistent RAM-cache link server: link-serve <cache_dir> <manifest> <out_elf>
// Keeps index.o32r + (mfv, mlen, tot, total_sz, reloc_cnt) hot in RAM across requests.
// Protocol: read line from stdin ("LINK\n" -> link & reply 1 line, "QUIT\n" or EOF -> exit 0).
// Arena:
//   3400000: cached mfv (u64)
//   3400008: cached mlen (u64)
//   3400016: cached tot (u64)
//   3400024: cached total_sz (u64)
//   3400032: cached reloc_cnt (u64)
//   3400040: cached valid (u64)
//   3400048: stop flag (u64)
//   3400056: last rc (u64)
//   3400064..3400191: stdin req buffer
effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn serve_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 3400048) != 0 ? b : (
    let nr = sys_read(0, b + 3400064, 64) in
    (nr <= 0 || gb(b, 3400064) == 81 || gb(b, 3400064) == 113) ? (
      bslice_put_u64_le_ret(b, 3400048, 1) != 999999999 ? b : b
    ) : (
      let t0 = now_us(b) in
      let _st0 = bslice_put_u64_le_ret(b, 160, t0) + bslice_put_u64_le_ret(b, 136, 0) in
      let b0 = _st0 != 999999999 ? b : b in
      let cdir_len = cstrlen(b0, 4096, 480) in
      let obj_len = cdir_len + 4 in
      let mlen = read_nofollow(b0, 5120, 8192, 65000) in
      mlen <= 0 ? (
        let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
        let _rc = bslice_put_u64_le_ret(b0, 3400056, 2) in
        (_w + _rc) != 999999999 ? b0 : b0
      ) : (
        let mfv0 = fnv64_fast_buf(b0, 8192, mlen) in
        let has_slabs = derive_slabs_path(b0) in
        let smlen = has_slabs == 1 ? read_nofollow(b0, 920000, 920512, 65000) : -1 in
        let b2s = smlen > 0 ? (
          let _hs0 = bslice_put_u64_le_ret(b0, 48, smlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, (mfv0 ^ smlen) * 1099511628211) in
          _hs0 != 999999999 ? iterate(hash_slab_line_step, 128, b0) : b0
        ) : (
          let _hs0 = bslice_put_u64_le_ret(b0, 48, mlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, mfv0) in
          _hs0 != 999999999 ? iterate(hash_sec_line_step, 1040, b0) : b0
        ) in
        let mfv = bslice_get_u64_le(b2s, 256) in
        (bslice_get_u64_le(b2s, 3400040) == 1 && bslice_get_u64_le(b2s, 120) == 0 && bslice_get_u64_le(b2s, 3400008) == mlen && bslice_get_u64_le(b2s, 3400000) == mfv) ? (
          let tot = bslice_get_u64_le(b2s, 3400016) in
          let total_sz = bslice_get_u64_le(b2s, 3400024) in
          let reloc_cnt = bslice_get_u64_le(b2s, 3400032) in
          let elf_off = 2752512 + 96 + tot * 88 in
          let osz = stat_nofollow(b2s, 5632) in
          let wrc = osz == total_sz ? total_sz : write_nofollow(b2s, 5632, elf_off, total_sz, 493) in
          wrc < 0 ? (
            let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            let _rc = bslice_put_u64_le_ret(b2s, 3400056, 3) in
            (_w + _rc) != 999999999 ? b2s : b2s
          ) : (
            let _ps = print_link_summary(bslice_put_u64_le_ret(b2s, 520016, 0) != 999999999 ? b2s : b2s, tot, 0, tot, reloc_cnt, 1, 2752512 + 32, bslice_get_u64_le(b2s, 160)) in
            (_ps + bslice_put_u64_le_ret(b2s, 3400056, 0)) != 999999999 ? b2s : b2s
          )
        ) : (
          let rc = cmd_link(b2s, 0) in
          let ok = (rc == 0 &&
                    gb(b2s, 2752512) == 71 && gb(b2s, 2752512 + 1) == 82 &&
                    gb(b2s, 2752512 + 2) == 51 && gb(b2s, 2752512 + 3) == 50 &&
                    bslice_get_u32_le(b2s, 2752512 + 4) == 3) ? 1 : 0 in
          let _sv = ok == 1 ? (
            bslice_put_u64_le_ret(b2s, 3400000, bslice_get_u64_le(b2s, 2752512 + 16)) +
            bslice_put_u64_le_ret(b2s, 3400008, bslice_get_u32_le(b2s, 2752512 + 12)) +
            bslice_put_u64_le_ret(b2s, 3400016, bslice_get_u32_le(b2s, 2752512 + 8)) +
            bslice_put_u64_le_ret(b2s, 3400024, bslice_get_u32_le(b2s, 2752512 + 24)) +
            bslice_put_u64_le_ret(b2s, 3400032, bslice_get_u32_le(b2s, 2752512 + 28)) +
            bslice_put_u64_le_ret(b2s, 3400040, 1) +
            bslice_put_u64_le_ret(b2s, 3400056, 0)
          ) : (
            bslice_put_u64_le_ret(b2s, 3400040, 0) + bslice_put_u64_le_ret(b2s, 3400056, rc)
          ) in
          _sv != 999999999 ? b2s : b2s
        )
      )
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn cmd_link_serve(b:int) -> int =
  let cdir_len = cstrlen(b, 4096, 480) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _init = _ob + bslice_put_u64_le_ret(b1, 3400040, 0) + bslice_put_u64_le_ret(b1, 3400048, 0) + bslice_put_u64_le_ret(b1, 3400056, 0) in
  let b2 = _init != 999999999 ? build_indexr_path(b1, cdir_len + 4) : b1 in
  let b3 = iterate(serve_step, 4096, b2) in
  bslice_get_u64_le(b3, 3400056);


// =====================================================================
// Framed Zero-Libc IPC Relink Bridge (link-ipc <cache_dir> <manifest> <out_elf>)
// Request  (16 B): 'G','3','I','R', version:u32=1, opcode:u32 (1=fast,2=verify,3=quit,4=ping), seq:u32
// Response (32 B): 'G','3','I','A', status:u32, seq:u32, flags:u32, total:u32, relocs:u32, relink_us:u64
// Zero dynamic allocations, fail-closed status=90 on malformed frame, status=42 on tamper.
effect(mmap, write)
fn emit_ipc_ack(b:int, status:int, seq:int, flags:int, tot:int, relocs:int, elapsed_us:int) -> int =
  let _h =
    sb(b, 3400128 + 0, 71) + sb(b, 3400128 + 1, 51) +
    sb(b, 3400128 + 2, 73) + sb(b, 3400128 + 3, 65) +
    bslice_put_u32_le_ret(b, 3400128 + 4, status) +
    bslice_put_u32_le_ret(b, 3400128 + 8, seq) +
    bslice_put_u32_le_ret(b, 3400128 + 12, flags) +
    bslice_put_u32_le_ret(b, 3400128 + 16, tot) +
    bslice_put_u32_le_ret(b, 3400128 + 20, relocs) +
    bslice_put_u64_le_ret(b, 3400128 + 24, elapsed_us) in
  let wfd = bslice_get_u64_le(b, 3400208) in
  _h != 999999999 ? sys_write(wfd, b + 3400128, 32) : -1;

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn ipc_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 3400048) != 0 ? b : (
    let rfd = bslice_get_u64_le(b, 3400200) in
    let nr = sys_read(rfd, b + 3400064, 16) in
    nr == 0 ? (
      bslice_put_u64_le_ret(b, 3400048, 1) != 999999999 ? b : b
    ) : (
      let magic_ok = (nr == 16 &&
                      gb(b, 3400064 + 0) == 71 &&
                      gb(b, 3400064 + 1) == 51 &&
                      gb(b, 3400064 + 2) == 73 &&
                      gb(b, 3400064 + 3) == 82 &&
                      bslice_get_u32_le(b, 3400064 + 4) == 1) ? 1 : 0 in
      let op = magic_ok == 1 ? bslice_get_u32_le(b, 3400064 + 8) : 0 in
      let seq = magic_ok == 1 ? bslice_get_u32_le(b, 3400064 + 12) : 0 in
      let _rq = bslice_put_u64_le_ret(b, 3400256, bslice_get_u64_le(b, 3400256) + 1) in
      (magic_ok == 0 || op < 1 || op > 5) ? (
        let _rj = bslice_put_u64_le_ret(b, 3400272, bslice_get_u64_le(b, 3400272) + 1) in
        let _a = emit_ipc_ack(b, 90, seq, 2, 0, 0, 0) in
        let _rc = bslice_put_u64_le_ret(b, 3400056, 90) in
        (_rq + _rj + _a + _rc) != 999999999 ? b : b
      ) : (
        op == 5 ? (
          let _a = emit_ipc_ack(b, 0, seq, bslice_get_u64_le(b, 3400040), bslice_get_u64_le(b, 3400256), bslice_get_u64_le(b, 3400264), bslice_get_u64_le(b, 3400272)) in
          let _rc = bslice_put_u64_le_ret(b, 3400056, 0) in
          (_rq + _a + _rc) != 999999999 ? b : b
        ) : (
        op == 3 ? (
          let _a = emit_ipc_ack(b, 0, seq, 0, bslice_get_u64_le(b, 3400016), bslice_get_u64_le(b, 3400032), 0) in
          let _q = bslice_put_u64_le_ret(b, 3400048, 1) + bslice_put_u64_le_ret(b, 3400056, 0) in
          (_rq + _a + _q) != 999999999 ? b : b
        ) : (
          op == 4 ? (
            let _a = emit_ipc_ack(b, 0, seq, 1, bslice_get_u64_le(b, 3400016), bslice_get_u64_le(b, 3400032), 0) in
            let _rc = bslice_put_u64_le_ret(b, 3400056, 0) in
            (_rq + _a + _rc) != 999999999 ? b : b
          ) : (
            let t0 = now_us(b) in
            let _st0 = bslice_put_u64_le_ret(b, 160, t0) + bslice_put_u64_le_ret(b, 136, op == 2 ? 1 : 0) in
            let b0 = _st0 != 999999999 ? b : b in
            let cdir_len = cstrlen(b0, 4096, 480) in
            let obj_len = cdir_len + 4 in
            let mlen = read_nofollow(b0, 5120, 8192, 65000) in
            mlen <= 0 ? (
              let _a = emit_ipc_ack(b0, 2, seq, 0, 0, 0, now_us(b0) - t0) in
              let _rc = bslice_put_u64_le_ret(b0, 3400056, 2) in
              (_a + _rc) != 999999999 ? b0 : b0
            ) : (
              let mfv0 = fnv64_fast_buf(b0, 8192, mlen) in
              let has_slabs = derive_slabs_path(b0) in
              let smlen = has_slabs == 1 ? read_nofollow(b0, 920000, 920512, 65000) : -1 in
              let b2s = smlen > 0 ? (
                let _hs0 = bslice_put_u64_le_ret(b0, 48, smlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, (mfv0 ^ smlen) * 1099511628211) in
                _hs0 != 999999999 ? iterate(hash_slab_line_step, 128, b0) : b0
              ) : (
                let _hs0 = bslice_put_u64_le_ret(b0, 48, mlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, mfv0) in
                _hs0 != 999999999 ? iterate(hash_sec_line_step, 1040, b0) : b0
              ) in
              let mfv = bslice_get_u64_le(b2s, 256) in
              (op == 1 && bslice_get_u64_le(b2s, 3400040) == 1 && bslice_get_u64_le(b2s, 120) == 0 && bslice_get_u64_le(b2s, 3400008) == mlen && bslice_get_u64_le(b2s, 3400000) == mfv) ? (
                let tot = bslice_get_u64_le(b2s, 3400016) in
                let total_sz = bslice_get_u64_le(b2s, 3400024) in
                let reloc_cnt = bslice_get_u64_le(b2s, 3400032) in
                let elf_off = 2752512 + 96 + tot * 88 in
                let osz = stat_nofollow(b2s, 5632) in
                let wrc = osz == total_sz ? total_sz : write_nofollow(b2s, 5632, elf_off, total_sz, 493) in
                let dt = now_us(b2s) - t0 in
                wrc < 0 ? (
                  let _a = emit_ipc_ack(b2s, 3, seq, 0, tot, reloc_cnt, dt) in
                  let _rc = bslice_put_u64_le_ret(b2s, 3400056, 3) in
                  (_a + _rc) != 999999999 ? b2s : b2s
                ) : (
                  let _fh = bslice_put_u64_le_ret(b2s, 3400264, bslice_get_u64_le(b2s, 3400264) + 1) in
                  let _a = emit_ipc_ack(b2s, 0, seq, 1, tot, reloc_cnt, dt) in
                  let _rc = bslice_put_u64_le_ret(b2s, 3400056, 0) in
                  (_fh + _a + _rc) != 999999999 ? b2s : b2s
                )
              ) : (
                // Redirect stdout summary away from IPC channel by temporarily closing/ignoring?
                // Instead, use cmd_link with quiet flag at b+3400192!
                let _qm = bslice_put_u64_le_ret(b2s, 3400192, 1) in
                let rc = _qm != 999999999 ? cmd_link(b2s, op == 2 ? 1 : 0) : 2 in
                let _qc = bslice_put_u64_le_ret(b2s, 3400192, 0) in
                let dt = now_us(b2s) - t0 in
                let ok = (rc == 0 &&
                          gb(b2s, 2752512) == 71 && gb(b2s, 2752512 + 1) == 82 &&
                          gb(b2s, 2752512 + 2) == 51 && gb(b2s, 2752512 + 3) == 50 &&
                          bslice_get_u32_le(b2s, 2752512 + 4) == 3) ? 1 : 0 in
                let _sv = ok == 1 ? (
                  bslice_put_u64_le_ret(b2s, 3400000, bslice_get_u64_le(b2s, 2752512 + 16)) +
                  bslice_put_u64_le_ret(b2s, 3400008, bslice_get_u32_le(b2s, 2752512 + 12)) +
                  bslice_put_u64_le_ret(b2s, 3400016, bslice_get_u32_le(b2s, 2752512 + 8)) +
                  bslice_put_u64_le_ret(b2s, 3400024, bslice_get_u32_le(b2s, 2752512 + 24)) +
                  bslice_put_u64_le_ret(b2s, 3400032, bslice_get_u32_le(b2s, 2752512 + 28)) +
                  bslice_put_u64_le_ret(b2s, 3400040, 1) +
                  bslice_put_u64_le_ret(b2s, 3400056, 0)
                ) : (
                  bslice_put_u64_le_ret(b2s, 3400040, 0) + bslice_put_u64_le_ret(b2s, 3400056, rc)
                ) in
                let fl = rc == 42 ? 2 : 0 in
                let _rj = rc == 42 ? bslice_put_u64_le_ret(b2s, 3400272, bslice_get_u64_le(b2s, 3400272) + 1) : 0 in
                let _a = (_qc + _sv + _rj) != 999999999 ? emit_ipc_ack(b2s, rc, seq, fl, bslice_get_u64_le(b2s, 3400016), bslice_get_u64_le(b2s, 3400032), dt) : -1 in
                _a != 999999999 ? b2s : b2s
              )
            )
          )
        )
        )
      )
    )
  );

// Ready-to-flip stream-accept interface hook: binds any connected (in_fd, out_fd)
// pair (stdin/stdout, socketpair, or future sys_accept4 fd) into the resident loop.
effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn cmd_link_stream_fd(b:int, in_fd:int, out_fd:int) -> int =
  let cdir_len = cstrlen(b, 4096, 480) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _init = _ob +
    bslice_put_u64_le_ret(b1, 3400040, 0) + bslice_put_u64_le_ret(b1, 3400048, 0) + bslice_put_u64_le_ret(b1, 3400056, 0) +
    bslice_put_u64_le_ret(b1, 3400192, 0) + bslice_put_u64_le_ret(b1, 3400200, in_fd) + bslice_put_u64_le_ret(b1, 3400208, out_fd) +
    bslice_put_u64_le_ret(b1, 3400256, 0) + bslice_put_u64_le_ret(b1, 3400264, 0) + bslice_put_u64_le_ret(b1, 3400272, 0) in
  let b2 = _init != 999999999 ? build_indexr_path(b1, cdir_len + 4) : b1 in
  let b3 = iterate(ipc_step, 4096, b2) in
  bslice_get_u64_le(b3, 3400056);

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn cmd_link_ipc(b:int) -> int =
  cmd_link_stream_fd(b, 0, 1);

// Connected Abstract-Datagram Save-to-Exec Incremental Relink Loop (link-dgram)
// CLI: link-dgram <srv_name> <cli_name> <cache_dir> <manifest> <out_elf>
// Bypasses frozen-compiler sys_accept4 E_S1_PARSE; reuses exact ipc_step framed protocol
// via abstracted in_fd (b+3400200) / out_fd (b+3400208) ready-to-flip for stream-accept.
effect(mmap)
fn zero_dg_step(b:int, i:int) -> int =
  sb(b, 3401000 + i, 0) != 999999999 ? b : b;

effect(mmap, net_unix, socket, connect)
fn dg_connect_retry_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 3400240) == 1 ? b : (
    let fd = bslice_get_u64_le(b, 3400200) in
    let clen = bslice_get_u64_le(b, 3400248) in
    let caddr = b + 3401120 in
    let cr = sys_connect(fd, caddr, 3 + clen) in
    cr == 0 ? (bslice_put_u64_le_ret(b, 3400240, 1) != 999999999 ? b : b) : b
  );

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime, net_unix, socket, connect, bind)
fn cmd_link_dgram(b:int) -> int =
  let slen = cstrlen(b, 3401240, 104) in
  let clen = cstrlen(b, 3401360, 104) in
  (slen < 1 || slen > 103 || clen < 1 || clen > 103) ? 2 : (
    let bz = iterate(zero_dg_step, 232, b) in
    let _sf = sb(bz, 3401000, 1) + sb(bz, 3401001, 0) + sb(bz, 3401002, 0) in
    let bs = _sf != 999999999 ? memcpy_buf(bz, 3401003, 3401240, slen) : bz in
    let _cf = sb(bs, 3401120, 1) + sb(bs, 3401121, 0) + sb(bs, 3401122, 0) in
    let bc = _cf != 999999999 ? memcpy_buf(bs, 3401123, 3401360, clen) : bs in
    let fd = sys_socket(1, 2, 0) in
    fd < 0 ? 11 : (
      let saddr = bc + 3401000 in
      let br = sys_bind(fd, saddr, 3 + slen) in
      br < 0 ? (
        let _c = sys_close(fd) in
        _c != 999999999 ? 12 : 12
      ) : (
        let _cf0 = bslice_put_u64_le_ret(bc, 3400200, fd) + bslice_put_u64_le_ret(bc, 3400208, fd) + bslice_put_u64_le_ret(bc, 3400240, 0) + bslice_put_u64_le_ret(bc, 3400248, clen) in
        let bcon = _cf0 != 999999999 ? iterate(dg_connect_retry_step, 4096, bc) : bc in
        bslice_get_u64_le(bcon, 3400240) != 1 ? (
          let _c = sys_close(fd) in
          _c != 999999999 ? 13 : 13
        ) : (
          let rc = cmd_link_stream_fd(bcon, fd, fd) in
          let _cl = sys_close(fd) in
          _cl != 999999999 ? rc : rc
        )
      )
    )
  );


// Unified Pre-Production Acceptance Gate (selftest)
// CLI: selftest <cache_dir> <manifest> <out_elf>
// Exercises cmd_link_stream_fd + ipc_step across 7 deterministic domains
// (multi-version/malformed framing, boundary fuzz frames, cold+64x warm burst,
//  hot-reload force-verify + post-reload warm hit, OP_STATS telemetry, OP_QUIT, cleanup).
effect(mmap)
fn st_pack_frame(b:int, idx:int, m0:int, m1:int, m2:int, m3:int, ver:int, op:int, seq:int) -> int =
  let o = 3403000 + idx * 16 in
  let _h =
    sb(b, o + 0, m0) + sb(b, o + 1, m1) + sb(b, o + 2, m2) + sb(b, o + 3, m3) +
    bslice_put_u32_le_ret(b, o + 4, ver) + bslice_put_u32_le_ret(b, o + 8, op) + bslice_put_u32_le_ret(b, o + 12, seq) in
  _h != 999999999 ? b : b;

effect(mmap)
fn st_pack_warm_step(b:int, i:int) -> int =
  st_pack_frame(b, 12 + i, 71, 51, 73, 82, 1, 1, 20 + i);

effect(mmap)
fn st_chk_magic(b:int, idx:int) -> int =
  let o = 3405000 + idx * 32 in
  (gb(b, o) == 71 && gb(b, o + 1) == 51 && gb(b, o + 2) == 73 && gb(b, o + 3) == 65) ? 1 : 0;

effect(mmap)
fn st_chk_warm_step(b:int, i:int) -> int =
  let o = 3405000 + (12 + i) * 32 in
  let ok = (st_chk_magic(b, 12 + i) == 1 && bslice_get_u32_le(b, o + 4) == 0 && bslice_get_u32_le(b, o + 8) == (20 + i) && bslice_get_u32_le(b, o + 12) == 1) ? 1 : 0 in
  let _a = ok == 1 ? bslice_put_u64_le_ret(b, 3408000, bslice_get_u64_le(b, 3408000) + 1) : 0 in
  _a != 999999999 ? b : b;

effect(mmap)
fn st_build_tmp_name(b:int, dst:int, cdir_len:int, tag:int) -> int =
  let b1 = memcpy_buf(b, dst, 4096, cdir_len) in
  let o = dst + cdir_len in
  let _s =
    sb(b1, o + 0, 47) + sb(b1, o + 1, 95) + sb(b1, o + 2, 95) +
    sb(b1, o + 3, 103) + sb(b1, o + 4, 51) + sb(b1, o + 5, 95) +
    sb(b1, o + 6, tag) + sb(b1, o + 7, 0) in
  _s != 999999999 ? b1 : b1;

effect(mmap, write)
fn st_verify_all(b:int, rc:int, nr:int, u0:int, u1:int) -> int =
  let d1 = (st_chk_magic(b, 0) == 1 && bslice_get_u32_le(b, 3405000 + 4) == 90 && bslice_get_u32_le(b, 3405000 + 12) == 2 &&
            st_chk_magic(b, 1) == 1 && bslice_get_u32_le(b, 3405032 + 4) == 90 && bslice_get_u32_le(b, 3405032 + 12) == 2 &&
            st_chk_magic(b, 2) == 1 && bslice_get_u32_le(b, 3405064 + 4) == 90 && bslice_get_u32_le(b, 3405064 + 12) == 2 &&
            st_chk_magic(b, 3) == 1 && bslice_get_u32_le(b, 3405096 + 4) == 90 && bslice_get_u32_le(b, 3405096 + 12) == 2 &&
            st_chk_magic(b, 4) == 1 && bslice_get_u32_le(b, 3405128 + 4) == 90 && bslice_get_u32_le(b, 3405128 + 12) == 2 &&
            st_chk_magic(b, 5) == 1 && bslice_get_u32_le(b, 3405160 + 4) == 90 && bslice_get_u32_le(b, 3405160 + 12) == 2) ? 1 : 0 in
  let d7 = (st_chk_magic(b, 6) == 1 && bslice_get_u32_le(b, 3405192 + 4) == 90 && bslice_get_u32_le(b, 3405192 + 12) == 2 &&
            st_chk_magic(b, 7) == 1 && bslice_get_u32_le(b, 3405224 + 4) == 90 && bslice_get_u32_le(b, 3405224 + 12) == 2 &&
            st_chk_magic(b, 8) == 1 && bslice_get_u32_le(b, 3405256 + 4) == 90 && bslice_get_u32_le(b, 3405256 + 12) == 2 &&
            st_chk_magic(b, 9) == 1 && bslice_get_u32_le(b, 3405288 + 4) == 90 && bslice_get_u32_le(b, 3405288 + 12) == 2) ? 1 : 0 in
  let _z = bslice_put_u64_le_ret(b, 3408000, 0) in
  let bck = _z != 999999999 ? iterate(st_chk_warm_step, 64, b) : b in
  let d2 = (st_chk_magic(bck, 10) == 1 && bslice_get_u32_le(bck, 3405320 + 4) == 0 && bslice_get_u32_le(bck, 3405320 + 8) == 10 &&
            st_chk_magic(bck, 11) == 1 && bslice_get_u32_le(bck, 3405352 + 4) == 0 && bslice_get_u32_le(bck, 3405352 + 8) == 11 &&
            bslice_get_u64_le(bck, 3408000) == 64) ? 1 : 0 in
  let ho0 = 3405000 + 76 * 32 in
  let ho1 = 3405000 + 77 * 32 in
  let d6 = (st_chk_magic(bck, 76) == 1 && bslice_get_u32_le(bck, ho0 + 4) == 0 && bslice_get_u32_le(bck, ho0 + 8) == 84 &&
            st_chk_magic(bck, 77) == 1 && bslice_get_u32_le(bck, ho1 + 4) == 0 && bslice_get_u32_le(bck, ho1 + 8) == 85 &&
            bslice_get_u32_le(bck, ho1 + 12) == 1) ? 1 : 0 in
  let so = 3405000 + 78 * 32 in
  let d3 = (st_chk_magic(bck, 78) == 1 && bslice_get_u32_le(bck, so + 4) == 0 && bslice_get_u32_le(bck, so + 8) == 99 &&
            bslice_get_u32_le(bck, so + 12) == 1 && bslice_get_u32_le(bck, so + 16) == 79 && bslice_get_u32_le(bck, so + 20) == 65 &&
            bslice_get_u64_le(bck, so + 24) == 10) ? 1 : 0 in
  let qo = 3405000 + 79 * 32 in
  let d4 = (rc == 0 && st_chk_magic(bck, 79) == 1 && bslice_get_u32_le(bck, qo + 4) == 0 && bslice_get_u32_le(bck, qo + 8) == 100) ? 1 : 0 in
  let d5 = (nr == 2560 && u0 == 0 && u1 == 0) ? 1 : 0 in
  (d1 == 1 && d2 == 1 && d3 == 1 && d4 == 1 && d5 == 1 && d6 == 1 && d7 == 1) ? (
    let _w = sys_write(1, "O32_GATE_PASS checks=7/7 reqs=79 fast_hits=65 rejects=10\n", 57) in
    _w != 999999999 ? 0 : 0
  ) : (
    let _w = sys_write(1, "O32_GATE_FAIL code=3\n", 21) in
    _w != 999999999 ? 42 : 42
  );

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn st_run_stream(b:int, in_fd:int, out_fd:int) -> int =
  let rc = cmd_link_stream_fd(b, in_fd, out_fd) in
  let ci = sys_close(in_fd) in
  let co = sys_close(out_fd) in
  let nr = (rc + ci + co) != 999999999 ? read_nofollow(b, 3402512, 3405000, 2800) : -1 in
  let u0 = sys_unlinkat(0 - 100, b + 3402000, 0) in
  let u1 = sys_unlinkat(0 - 100, b + 3402512, 0) in
  st_verify_all(b, rc, nr, u0, u1);

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
fn cmd_selftest(b:int) -> int =
  let cdir_len = cstrlen(b, 4096, 480) in
  let br0 = st_build_tmp_name(b, 3402000, cdir_len, 113) in
  let br1 = st_build_tmp_name(br0, 3402512, cdir_len, 114) in
  let bf0 = st_pack_frame(br1, 0, 88, 88, 88, 88, 1, 4, 1) in
  let bf1 = st_pack_frame(bf0, 1, 71, 51, 73, 82, 0, 4, 2) in
  let bf2 = st_pack_frame(bf1, 2, 71, 51, 73, 82, 2, 4, 3) in
  let bf3 = st_pack_frame(bf2, 3, 71, 51, 73, 82, 9, 4, 4) in
  let bf4 = st_pack_frame(bf3, 4, 71, 51, 73, 82, 1, 99, 5) in
  let bf5 = st_pack_frame(bf4, 5, 71, 51, 73, 82, 1, 0, 6) in
  let bfz0 = st_pack_frame(bf5, 6, 0, 0, 0, 0, 0, 0, 0) in
  let bfz1 = st_pack_frame(bfz0, 7, 255, 255, 255, 255, 255, 255, 255) in
  let bfz2 = st_pack_frame(bfz1, 8, 71, 51, 73, 82, 1, 4294967295, 7) in
  let bfz3 = st_pack_frame(bfz2, 9, 71, 51, 73, 82, 4294967295, 1, 8) in
  let bf6 = st_pack_frame(bfz3, 10, 71, 51, 73, 82, 1, 4, 10) in
  let bf7 = st_pack_frame(bf6, 11, 71, 51, 73, 82, 1, 1, 11) in
  let bfw = iterate(st_pack_warm_step, 64, bf7) in
  let bfh0 = st_pack_frame(bfw, 76, 71, 51, 73, 82, 1, 2, 84) in
  let bfh1 = st_pack_frame(bfh0, 77, 71, 51, 73, 82, 1, 1, 85) in
  let bfs = st_pack_frame(bfh1, 78, 71, 51, 73, 82, 1, 5, 99) in
  let bfq = st_pack_frame(bfs, 79, 71, 51, 73, 82, 1, 3, 100) in
  let wrc = write_nofollow(bfq, 3402000, 3403000, 1280, 384) in
  wrc < 0 ? (
    let _w = sys_write(1, "O32_GATE_FAIL code=1\n", 21) in
    _w != 999999999 ? 42 : 42
  ) : (
    let in_fd = sys_openat(0 - 100, bfq + 3402000, 131072, 0) in
    let out_fd = sys_openat(0 - 100, bfq + 3402512, 131649, 384) in
    (in_fd < 0 || out_fd < 0) ? (
      let _w = sys_write(1, "O32_GATE_FAIL code=2\n", 21) in
      _w != 999999999 ? 42 : 42
    ) : st_run_stream(bfq, in_fd, out_fd)
  );

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime, net_unix, socket, connect, bind, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc == 4 ? (
    let b1 = copy_argv_z(b0, 1, 2560, 32) in
    (gb(b1, 2560) == 103 && gb(b1, 2561) == 99 && gb(b1, 2562) == 0) ? (
      let b2 = copy_argv_z(b1, 2, 4096, 480) in
      let b3 = copy_argv_z(b2, 3, 5120, 480) in
      sys_exit(cmd_gc(b3))
    ) : (
      let _w = sys_write(1, "O32_CACHE_USAGE build|verify|link|link-verify <cache_dir> <manifest> <out_elf> | gc <cache_dir> <manifest>\n", 107) in
      sys_exit(_w != 999999999 ? 2 : 2)
    )
  ) : (
    argc == 7 ? (
      let b1 = copy_argv_z(b0, 1, 2560, 32) in
      let is_dg = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 100 &&
                   gb(b1, 2566) == 103 && gb(b1, 2567) == 114 && gb(b1, 2568) == 97 &&
                   gb(b1, 2569) == 109 && gb(b1, 2570) == 0) ? 1 : 0 in
      is_dg == 1 ? (
        let b2 = copy_argv_z(b1, 2, 3401240, 104) in
        let b3 = copy_argv_z(b2, 3, 3401360, 104) in
        let b4 = copy_argv_z(b3, 4, 4096, 480) in
        let b5 = copy_argv_z(b4, 5, 5120, 480) in
        let b6 = copy_argv_z(b5, 6, 5632, 480) in
        sys_exit(cmd_link_dgram(b6))
      ) : (
        let _w = sys_write(1, "O32_CACHE_ERR=BAD_CMD\n", 22) in
        sys_exit(_w != 999999999 ? 2 : 2)
      )
    ) : (
    argc != 5 ? (
      let _w = sys_write(1, "O32_CACHE_USAGE build|verify|link|link-verify|link-ipc <cache_dir> <manifest> <out_elf> | link-dgram <srv> <cli> <cache_dir> <manifest> <out_elf> | gc <cache_dir> <manifest>\n", 174) in
      sys_exit(_w != 999999999 ? 2 : 2)
    ) : (
      let b1 = copy_argv_z(b0, 1, 2560, 32) in
      let is_b = (gb(b1, 2560) == 98 && gb(b1, 2561) == 117 && gb(b1, 2562) == 105 &&
                  gb(b1, 2563) == 108 && gb(b1, 2564) == 100 && gb(b1, 2565) == 0) ? 1 : 0 in
      let is_v = (gb(b1, 2560) == 118 && gb(b1, 2561) == 101 && gb(b1, 2562) == 114 &&
                  gb(b1, 2563) == 105 && gb(b1, 2564) == 102 && gb(b1, 2565) == 121 && gb(b1, 2566) == 0) ? 1 : 0 in
      let is_l = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                  gb(b1, 2563) == 107 && gb(b1, 2564) == 0) ? 1 : 0 in
      let is_lv = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 118 &&
                   gb(b1, 2566) == 101 && gb(b1, 2567) == 114 && gb(b1, 2568) == 105 &&
                   gb(b1, 2569) == 102 && gb(b1, 2570) == 121 && gb(b1, 2571) == 0) ? 1 : 0 in
      let is_ls = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 115 &&
                   gb(b1, 2566) == 101 && gb(b1, 2567) == 114 && gb(b1, 2568) == 118 &&
                   gb(b1, 2569) == 101 && gb(b1, 2570) == 0) ? 1 : 0 in
      let is_li = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 105 &&
                   gb(b1, 2566) == 112 && gb(b1, 2567) == 99 && gb(b1, 2568) == 0) ? 1 : 0 in
      let is_st = (gb(b1, 2560) == 115 && gb(b1, 2561) == 101 && gb(b1, 2562) == 108 &&
                   gb(b1, 2563) == 102 && gb(b1, 2564) == 116 && gb(b1, 2565) == 101 &&
                   gb(b1, 2566) == 115 && gb(b1, 2567) == 116 && gb(b1, 2568) == 0) ? 1 : 0 in
      (is_b == 1 || is_v == 1 || is_l == 1 || is_lv == 1 || is_ls == 1 || is_li == 1 || is_st == 1) ? (
        let b2 = copy_argv_z(b1, 2, 4096, 480) in
        let b3 = copy_argv_z(b2, 3, 5120, 480) in
        let b4 = copy_argv_z(b3, 4, 5632, 480) in
        is_st == 1 ? sys_exit(cmd_selftest(b4)) : (is_li == 1 ? sys_exit(cmd_link_ipc(b4)) : (is_ls == 1 ? sys_exit(cmd_link_serve(b4)) : ((is_l == 1 || is_lv == 1) ? sys_exit(cmd_link(b4, is_lv)) : sys_exit(cmd_build(b4, is_v)))))
      ) : (
        let _w = sys_write(1, "O32_CACHE_ERR=BAD_CMD\n", 22) in
        sys_exit(_w != 999999999 ? 2 : 2)
      )
    )
    )
  );
