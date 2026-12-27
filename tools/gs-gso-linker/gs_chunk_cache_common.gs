/// 32-bit rotate right (x, n) -> int.
fn w24_chc_ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

/// Zero step (b, i) -> int.
/// Sb (b, o, v) -> int.
/// Gb (b, o) -> int.
/// Gb (b, o) -> int.
effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// gs_chunk_cache_common: gb [effect(mmap)] (b, o) -> int.
effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// gs_chunk_cache_common: sb [effect(mmap)] (b, o, v) -> int.
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
/// gs_chunk_cache_common: zero step (b, i) -> int.
fn zero_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 0) in
  sb(b, dst + i, 0) != 999999999 ? b : b;

/// Xor equality step (acc, i, b) -> int.
effect(mmap)
/// gs_chunk_cache_common: xor eq step (acc, i, b) -> int.
fn xor_eq_step(acc:int, i:int, b:int) -> int =
  let a = buf_u64(b, 0) in
  let c = buf_u64(b, 8) in
  acc | (gb(b, a + i) ^ gb(b, c + i));

/// Ct equality (b, a, c, n) -> int.
effect(mmap)
/// gs_chunk_cache_common: ct eq (b, a, c, n) -> int.
fn ct_eq(b:int, a:int, c:int, n:int) -> int =
  let _p = buf_set_u64(b, 0, a) + buf_set_u64(b, 8, c) in
  let diff = _p != 999999999 ? iterate(xor_eq_step, n, 0, b) : 1 in
  diff == 0 ? 1 : 0;

/// FNV hash step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: w24 chc fnv step (b, i) -> int.
fn w24_chc_fnv_step(b:int, i:int) -> int =
  let off = buf_u64(b, 0) in
  let h = buf_u64(b, 16) in
  let h2 = (h ^ gb(b, off + i)) * 1099511628211 in
  bslice_put_u64_le_ret(b, 16, h2) != 999999999 ? b : b;

/// Fnv64 buffer (b, off, len) -> int.
effect(mmap)
/// gs_chunk_cache_common: fnv64 buf (b, off, len) -> int.
fn fnv64_buf(b:int, off:int, len:int) -> int =
  let _p = buf_set_u64(b, 0, off) + buf_set_u64(b, 16, -3750763034362895579) in
  let b1 = _p != 999999999 ? iterate(w24_chc_fnv_step, len, b) : b in
  buf_u64(b1, 16);

/// Gccm SHA load w (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: gccm sha load w (b, i) -> int.
fn gccm_sha_load_w(b:int, i:int) -> int =
  let off = buf_u64(b, 400) + i * 4 in
  let w = (gb(b, off) << 24) | (gb(b, off + 1) << 16) | (gb(b, off + 2) << 8) | gb(b, off + 3) in
  bslice_put_u64_le_ret(b, 512 + i * 8, w & 4294967295) != 999999999 ? b : b;

/// SHA ext w (b, j) -> int.
effect(mmap)
/// gs_chunk_cache_common: sha ext w (b, j) -> int.
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = buf_u64(b, 512 + (i - 15) * 8) in
  let w2 = buf_u64(b, 512 + (i - 2) * 8) in
  let s0 = (w24_chc_ror32(w15, 7) ^ w24_chc_ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (w24_chc_ror32(w2, 17) ^ w24_chc_ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (buf_u64(b, 512 + (i - 16) * 8) + s0 + buf_u64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  bslice_put_u64_le_ret(b, 512 + i * 8, w) != 999999999 ? b : b;

/// SHA round (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: sha round (b, i) -> int.
fn sha_round(b:int, i:int) -> int =
  let a = buf_u64(b, 320) in let bb = buf_u64(b, 328) in let c = buf_u64(b, 336) in let d = buf_u64(b, 344) in
  let e = buf_u64(b, 352) in let f = buf_u64(b, 360) in let g = buf_u64(b, 368) in let h = buf_u64(b, 376) in
  let S1 = (w24_chc_ror32(e, 6) ^ w24_chc_ror32(e, 11) ^ w24_chc_ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + std_sha256_k(i) + buf_u64(b, 512 + i * 8)) & 4294967295 in
  let S0 = (w24_chc_ror32(a, 2) ^ w24_chc_ror32(a, 13) ^ w24_chc_ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = buf_set_u64(b, 376, g) + buf_set_u64(b, 368, f) + buf_set_u64(b, 360, e) + buf_set_u64(b, 352, (d + t1) & 4294967295) +
          buf_set_u64(b, 344, c) + buf_set_u64(b, 336, bb) + buf_set_u64(b, 328, a) + buf_set_u64(b, 320, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

/// Gccm SHA add h (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: gccm sha add h (b, i) -> int.
fn gccm_sha_add_h(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 256 + i * 8, (buf_u64(b, 256 + i * 8) + buf_u64(b, 320 + i * 8)) & 4294967295) != 999999999 ? b : b;

/// SHA copy h to w (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: sha copy h to w (b, i) -> int.
fn sha_copy_h_to_w(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 320 + i * 8, buf_u64(b, 256 + i * 8)) != 999999999 ? b : b;

/// SHA block step (b, blk) -> int.
effect(mmap)
/// gs_chunk_cache_common: sha block step (b, blk) -> int.
fn sha_block_step(b:int, blk:int) -> int =
  let off = 139264 + blk * 64 in
  let _o = buf_set_u64(b, 400, off) in
  let b1 = _o != 999999999 ? iterate(gccm_sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h_to_w, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(gccm_sha_add_h, 8, b4);

/// Hex char (v) -> int.
effect(mmap)
/// gs_chunk_cache_common: hex char (v) -> int.
fn hex_char(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

/// SHA emit step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: sha emit step (b, i) -> int.
fn sha_emit_step(b:int, i:int) -> int =
  let w = buf_u64(b, 256 + i * 8) in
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

/// Copy argv step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: copy argv step (b, i) -> int.
fn copy_argv_step(b:int, i:int) -> int =
  let done = buf_u64(b, 16) in
  done != 0 ? b : (
    let idx = buf_u64(b, 8) in
    let dst = buf_u64(b, 0) in
    let ch = cli_argv_byte(idx, i) in
    ch <= 0 ? (sb(b, dst + i, 0) + bslice_put_u64_le_ret(b, 24, i) + bslice_put_u64_le_ret(b, 16, 1) != 999999999 ? b : b) :
              (sb(b, dst + i, ch) != 999999999 ? b : b)
  );

/// Copy argv z (b, idx, dst, maxn) -> int.
effect(mmap)
/// gs_chunk_cache_common: copy argv z (b, idx, dst, maxn) -> int.
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let _p = buf_set_u64(b, 0, dst) + buf_set_u64(b, 8, idx) + buf_set_u64(b, 16, 0) + buf_set_u64(b, 24, 0) in
  let b1 = _p != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  let _z = sb(b1, dst + maxn, 0) in
  _z != 999999999 ? b1 : b1;

/// Decode digit step (b, _i) -> int.
effect(mmap)
/// gs_chunk_cache_common: dec digit step (b, _i) -> int.
fn dec_digit_step(b:int, _i:int) -> int =
  let v = buf_u64(b, 32) in
  let n = buf_u64(b, 40) in
  v == 0 ? b : (
    let d = v % 10 in
    let _w = sb(b, 2272 + n, 48 + d) + buf_set_u64(b, 32, v / 10) + buf_set_u64(b, 40, n + 1) in
    _w != 999999999 ? b : b
  );

/// Gccm decode rev step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: gccm dec rev step (b, i) -> int.
fn gccm_dec_rev_step(b:int, i:int) -> int =
  let n = buf_u64(b, 40) in
  sb(b, 2304 + i, gb(b, 2272 + (n - 1 - i))) != 999999999 ? b : b;

/// Write u64 decode (b, v) -> int.
effect(mmap, write)
/// gs_chunk_cache_common: write u64 dec (b, v) -> int.
fn write_u64_dec(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let _p = buf_set_u64(b, 32, v) + buf_set_u64(b, 40, 0) in
    let b1 = _p != 999999999 ? iterate(dec_digit_step, 20, b) : b in
    let n = buf_u64(b1, 40) in
    let b2 = iterate(gccm_dec_rev_step, n, b1) in
    sys_write(1, b2 + 2304, n)
  );

/// Now us (b) -> int.
effect(mmap, clock_gettime)
/// gs_chunk_cache_common: w24 chc now us (b) -> int.
fn w24_chc_now_us(b:int) -> int =
  let _rc = sys_clock_gettime(1, b + 2240) in
  let sec = buf_u64(b, 2240 + (_rc & 0)) in
  let nsec = buf_u64(b, 2248) in
  sec * 1000000 + nsec / 1000;

/// Read nofollow (b, path_off, dst_off, max_b) -> int.
effect(mmap, openat, fstat, read, close)
/// gs_chunk_cache_common: read nofollow (b, path_off, dst_off, max_b) -> int.
fn read_nofollow(b:int, path_off:int, dst_off:int, max_b:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let fs = sys_fstat(fd, b + 2048) in
    fs < 0 ? (let _c = sys_close(fd) in _c != 999999999 ? -2 : -2) : (
      let sz = buf_u64(b, 2048 + 48) in
      (sz < 0 || sz > max_b) ? (let _c = sys_close(fd) in _c != 999999999 ? -3 : -3) : (
        let n = sys_read(fd, b + dst_off, sz) in
        let _c = n != 999999999 ? sys_close(fd) : 0 in
        (_c != 999999999 && n == sz) ? sz : -4
      )
    )
  );

/// Write nofollow (b, path_off, src_off, ...) -> int.
effect(mmap, openat, write, close)
/// gs_chunk_cache_common: write nofollow (b, path_off, src_off, len, mode) -> int.
fn write_nofollow(b:int, path_off:int, src_off:int, len:int, mode:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131649, mode) in
  fd < 0 ? -1 : (
    let n = sys_write(fd, b + src_off, len) in
    let _c = n != 999999999 ? sys_close(fd) : 0 in
    (_c != 999999999 && n == len) ? 0 : -2
  );

/// Stat nofollow (b, path_off) -> int.
effect(mmap, openat, fstat, close)
/// gs_chunk_cache_common: stat nofollow (b, path_off) -> int.
fn stat_nofollow(b:int, path_off:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? fd : (
    let fs = sys_fstat(fd, b + 2048) in
    let _c = fs != 999999999 ? sys_close(fd) : 0 in
    _c != 999999999 ? fs : fs
  );

/// Print summary (b, hits, misses, ...) -> int.
effect(mmap, write, clock_gettime)
/// gs_chunk_cache_common: print summary (b, hits, misses, tot, fast, sha_off, t0) -> int.
fn print_summary(b:int, hits:int, misses:int, tot:int, fast:int, sha_off:int, t0:int) -> int =
  let t1 = w24_chc_now_us(b) in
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

/// Read second path (b) -> int.
effect(mmap)
/// gs_chunk_cache_common: read sec path (b) -> int.
fn read_sec_path(b:int) -> int =
  let _z = buf_set_u64(b, 80, 0) + buf_set_u64(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(copy_tok_step, 480, b) : b in
  let plen = buf_u64(b1, 80) in
  let _n = sb(b1, 294912 + plen, 0) + buf_set_u64(b1, 184, plen) in
  _n != 999999999 ? b1 : b1;

/// Parse reloc pair step (b, _i) -> int.
effect(mmap)
/// gs_chunk_cache_common: parse reloc pair step (b, _i) -> int.
fn parse_reloc_pair_step(b:int, _i:int) -> int =
  buf_u64(b, 120) != 0 ? b : (
    let rem = buf_u64(b, 192) in
    rem <= 0 ? b : (
      let b1 = iterate(skip_ws_step, 16, b) in
      let _p1 = buf_set_u64(b1, 72, 0) + buf_set_u64(b1, 80, 0) + buf_set_u64(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _sv = buf_set_u64(b2, 248, buf_u64(b2, 72)) in
      let d1 = buf_u64(b2, 80) in
      let b3 = _sv != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
      let _p2 = buf_set_u64(b3, 72, 0) + buf_set_u64(b3, 80, 0) + buf_set_u64(b3, 88, 0) in
      let b4 = _p2 != 999999999 ? iterate(parse_num_step, 20, b3) : b3 in
      let tsym = buf_u64(b4, 72) in
      let d2 = buf_u64(b4, 80) in
      (d1 == 0 || d2 == 0) ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
        let cur_r = buf_u64(b4, 200) in
        let ro = buf_u64(b4, 208) + cur_r * 8 in
        let _w = bslice_put_u32_le_ret(b4, ro, buf_u64(b4, 248)) + bslice_put_u32_le_ret(b4, ro + 4, tsym) +
                 buf_set_u64(b4, 200, cur_r + 1) + buf_set_u64(b4, 192, rem - 1) in
        _w != 999999999 ? b4 : b4
      )
    )
  );

/// Record reloc step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: record reloc step (b, i) -> int.
fn record_reloc_step(b:int, i:int) -> int =
  let src = 299008 + 48 + buf_u64(b, 216) + i * 8 in
  let roff = bslice_get_u32_le(b, src) in
  let tsym = bslice_get_u32_le(b, src + 4) in
  let cur = buf_u64(b, 128) in
  let rt = buf_u64(b, 168) in
  let dst = 2129920 + (rt + i) * 16 in
  let _w = buf_set_u64(b, dst, cur + roff) + buf_set_u64(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

/// Copy reloc rb step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: copy reloc rb step (b, i) -> int.
fn copy_reloc_rb_step(b:int, i:int) -> int =
  let src = 315392 + 48 + buf_u64(b, 216) + i * 8 in
  let roff = bslice_get_u32_le(b, src) in
  let tsym = bslice_get_u32_le(b, src + 4) in
  let cur = buf_u64(b, 128) in
  let rt = buf_u64(b, 168) in
  let dst = 2129920 + (rt + i) * 16 in
  let _w = buf_set_u64(b, dst, cur + roff) + buf_set_u64(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

/// Patch reloc step (b, i) -> int.
effect(mmap)
/// gs_chunk_cache_common: patch reloc step (b, i) -> int.
fn patch_reloc_step(b:int, i:int) -> int =
  buf_u64(b, 120) != 0 ? b : (
    let ro = 2129920 + i * 16 in
    let poff = buf_u64(b, ro) in
    let tsym = buf_u64(b, ro + 8) in
    (tsym < 0 || tsym >= 1040 || buf_u64(b, 2109440 + tsym * 8) == 0) ? (
      bslice_put_u64_le_ret(b, 120, 45) != 999999999 ? b : b
    ) : (
      let tgt_off = buf_u64(b, 2097152 + tsym * 8) in
      let rel32 = tgt_off - (poff + 4) in
      bslice_put_u32_le_ret(b, 2228224 + poff, rel32) != 999999999 ? b : b
    )
  );

/// Print link summary (b, hits, misses, ...) -> int.
effect(mmap, write, clock_gettime)
/// gs_chunk_cache_common: print link summary (b, hits, misses, tot, relocs, fast, sha_off, t0) -> int.
fn print_link_summary(b:int, hits:int, misses:int, tot:int, relocs:int, fast:int, sha_off:int, t0:int) -> int =
  buf_u64(b, 3400192) != 0 ? 0 :
  let t1 = w24_chc_now_us(b) in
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
  let gc_rm_p = buf_u64(b, 520016) in
  let _wg = (_w13 != 999999999 && gc_rm_p > 0) ? (sys_write(1, " gc_rm=", 7) + write_u64_dec(b, gc_rm_p)) : 0 in
  let _w14 = (_w13 + _wg) != 999999999 ? sys_write(1, "\n", 1) : 0 in
  _w14 != 999999999 ? 0 : 0;

/// Gc cmp64 step (b, k) -> int.
effect(mmap)
/// gs_chunk_cache_common: gc cmp64 step (b, k) -> int.
fn gc_cmp64_step(b:int, k:int) -> int =
  let nm = buf_u64(b, 520056) in
  buf_u64(b, 520048) != 0 ? b : (
    ct_eq(b, nm, 3276800 + k * 64, 64) == 1 ? (
      bslice_put_u64_le_ret(b, 520048, 1) != 999999999 ? b : b
    ) : b
  );

/// Gc dirent step (b, _i) -> int.
effect(mmap, unlinkat)
/// gs_chunk_cache_common: gc dirent step (b, _i) -> int.
fn gc_dirent_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 520032) in
  let nread = buf_u64(b, 520040) in
  pos >= nread ? b : (
    let base_e = 589824 + pos in
    let reclen = gb(b, base_e + 16) | (gb(b, base_e + 17) << 8) in
    reclen <= 0 ? (bslice_put_u64_le_ret(b, 520032, nread) != 999999999 ? b : b) : (
      let nm = base_e + 19 in
      let nlen = bslice_cstr_len(b + nm, 255) in
      let _np = buf_set_u64(b, 520032, pos + reclen) in
      let b1 = _np != 999999999 ? b : b in
      (nlen == 68 &&
       gb(b1, nm + 64) == 46 && gb(b1, nm + 65) == 111 &&
       gb(b1, nm + 66) == 51 && gb(b1, nm + 67) == 50) ? (
        let _sm = buf_set_u64(b1, 520048, 0) + buf_set_u64(b1, 520056, nm) in
        let b2 = _sm != 999999999 ? iterate(gc_cmp64_step, buf_u64(b1, 520000), b1) : b1 in
        buf_u64(b2, 520048) != 0 ? (
          bslice_put_u64_le_ret(b2, 520008, buf_u64(b2, 520008) + 1) != 999999999 ? b2 : b2
        ) : (
          let u = sys_unlinkat(buf_u64(b2, 520024), b2 + nm, 0) in
          u == 0 ? (bslice_put_u64_le_ret(b2, 520016, buf_u64(b2, 520016) + 1) != 999999999 ? b2 : b2) :
                   (bslice_put_u64_le_ret(b2, 120, 43) != 999999999 ? b2 : b2)
        )
      ) : b1
    )
  );

/// Gc dents batch (b, _i) -> int.
effect(mmap, getdents64, unlinkat)
/// gs_chunk_cache_common: gc dents batch (b, _i) -> int.
fn gc_dents_batch(b:int, _i:int) -> int =
  buf_u64(b, 120) != 0 ? b : (
    let n = sys_getdents64(buf_u64(b, 520024), b + 589824, 65536) in
    n <= 0 ? b : (
      let _s = buf_set_u64(b, 520032, 0) + buf_set_u64(b, 520040, n) in
      _s != 999999999 ? iterate(gc_dirent_step, 512, b) : b
    )
  );

/// Gc count dirent step (b, _i) -> int.
effect(mmap)
/// gs_chunk_cache_common: gc count dirent step (b, _i) -> int.
fn gc_count_dirent_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 520032) in
  let nread = buf_u64(b, 520040) in
  pos >= nread ? b : (
    let base_e = 589824 + pos in
    let reclen = gb(b, base_e + 16) | (gb(b, base_e + 17) << 8) in
    reclen <= 0 ? (bslice_put_u64_le_ret(b, 520032, nread) != 999999999 ? b : b) : (
      let nm = base_e + 19 in
      let nlen = bslice_cstr_len(b + nm, 255) in
      let _np = buf_set_u64(b, 520032, pos + reclen) in
      let b1 = _np != 999999999 ? b : b in
      (nlen == 68 &&
       gb(b1, nm + 64) == 46 && gb(b1, nm + 65) == 111 &&
       gb(b1, nm + 66) == 51 && gb(b1, nm + 67) == 50) ? (
        bslice_put_u64_le_ret(b1, 520016, buf_u64(b1, 520016) + 1) != 999999999 ? b1 : b1
      ) : b1
    )
  );

/// Gc count batch (b, _i) -> int.
effect(mmap, getdents64)
/// gs_chunk_cache_common: gc count batch (b, _i) -> int.
fn gc_count_batch(b:int, _i:int) -> int =
  let n = sys_getdents64(buf_u64(b, 520024), b + 589824, 65536) in
  n <= 0 ? b : (
    let _s = buf_set_u64(b, 520032, 0) + buf_set_u64(b, 520040, n) in
    _s != 999999999 ? iterate(gc_count_dirent_step, 512, b) : b
  );

/// Auto gc if needed (b, tot) -> int.
effect(mmap, openat, close, getdents64, unlinkat)
/// gs_chunk_cache_common: auto gc if needed (b, tot) -> int.
fn auto_gc_if_needed(b:int, tot:int) -> int =
  let _z = buf_set_u64(b, 520016, 0) in
  let dfd = _z != 999999999 ? sys_openat(0 - 100, b + 4608, 65536 | 131072, 0) : -1 in
  dfd < 0 ? b : (
    let _sd = buf_set_u64(b, 520024, dfd) in
    let b1 = _sd != 999999999 ? iterate(gc_count_batch, 16, b) : b in
    let _cl1 = sys_close(dfd) in
    let cnt = buf_u64(b1, 520016) in
    cnt < (tot + 5) ? (
      let _zr = buf_set_u64(b1, 520016, 0) in
      (_cl1 + _zr) != 999999999 ? b1 : b1
    ) : (
      let _init = buf_set_u64(b1, 520000, tot) + buf_set_u64(b1, 520008, 0) + buf_set_u64(b1, 520016, 0) in
      let dfd2 = _init != 999999999 ? sys_openat(0 - 100, b1 + 4608, 65536 | 131072, 0) : -1 in
      dfd2 < 0 ? b1 : (
        let _sd2 = buf_set_u64(b1, 520024, dfd2) in
        let b2 = _sd2 != 999999999 ? iterate(gc_dents_batch, 16, b1) : b1 in
        let _cl2 = sys_close(dfd2) in
        let _rz = buf_set_u64(b2, 120, 0) in
        (_cl2 + _rz) != 999999999 ? b2 : b2
      )
    )
  );

/// FNV hash w8 acc (h, i, b) -> int.
effect(mmap)
/// gs_chunk_cache_common: fnv w8 acc (h, i, b) -> int.
fn fnv_w8_acc(h:int, i:int, b:int) -> int =
  let o = buf_u64(b, 0) + i * 8 in
  let w = bslice_get_u32_le(b, o) | (bslice_get_u32_le(b, o + 4) << 32) in
  (h ^ w) * 1099511628211;

/// FNV hash w64 acc (h, i, b) -> int.
effect(mmap)
/// gs_chunk_cache_common: fnv w64 acc (h, i, b) -> int.
fn fnv_w64_acc(h:int, i:int, b:int) -> int =
  let o = buf_u64(b, 0) + i * 64 in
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

/// Fnv64 fast buffer (b, off, len) -> int.
effect(mmap)
/// gs_chunk_cache_common: fnv64 fast buf (b, off, len) -> int.
fn fnv64_fast_buf(b:int, off:int, len:int) -> int =
  let nb = len >> 6 in
  let rem_b = len & 63 in
  let nw = rem_b >> 3 in
  let rem = rem_b & 7 in
  let _p = buf_set_u64(b, 0, off) in
  let h1 = (_p != 999999999 && nb > 0) ? iterate(fnv_w64_acc, nb, -3750763034362895579, b) : -3750763034362895579 in
  let _pw = buf_set_u64(b, 0, off + (nb << 6)) in
  let h2 = (_pw != 999999999 && nw > 0) ? iterate(fnv_w8_acc, nw, h1, b) : h1 in
  rem == 0 ? h2 : (
    let _pt = buf_set_u64(b, 0, off + (nb << 6) + (nw << 3)) + buf_set_u64(b, 16, h2) in
    let b2 = _pt != 999999999 ? iterate(w24_chc_fnv_step, rem, b) : b in
    buf_u64(b2, 16)
  );

/// Skip to nl (b) -> int.
effect(mmap)
/// gs_chunk_cache_common: skip to nl (b) -> int.
fn skip_to_nl(b:int) -> int =
  let _z = buf_set_u64(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(skip_to_nl_step2, 64, b) : b in
  b1;

/// Read second path fast (b) -> int.
effect(mmap)
/// gs_chunk_cache_common: read sec path fast (b) -> int.
fn read_sec_path_fast(b:int) -> int =
  let _z = buf_set_u64(b, 80, 0) + buf_set_u64(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(copy_tok_step, 64, b) : b in
  let plen = buf_u64(b1, 80) in
  let _n = sb(b1, 294912 + plen, 0) + buf_set_u64(b1, 184, plen) in
  _n != 999999999 ? b1 : b1;

/// Copy slab line step (b, _i) -> int.
effect(mmap)
/// gs_chunk_cache_common: copy slab line step (b, _i) -> int.
fn copy_slab_line_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 64) in
  let slen = buf_u64(b, 48) in
  let lp = buf_u64(b, 184) in
  pos >= slen ? b : (
    let c = gb(b, 920512 + pos) in
    (c == 10 || c == 13) ? b : (
      let _w = sb(b, 986048 + lp, c) + buf_set_u64(b, 64, pos + 1) + buf_set_u64(b, 184, lp + 1) in
      _w != 999999999 ? b : b
    )
  );

/// Hash slab line step (b, _i) -> int.
effect(mmap, openat, read, close)
/// gs_chunk_cache_common: hash slab line step (b, _i) -> int.
fn hash_slab_line_step(b:int, _i:int) -> int =
  buf_u64(b, 120) != 0 ? b : (
    let pos = buf_u64(b, 64) in
    let slen = buf_u64(b, 48) in
    pos >= slen ? b : (
      let _z = buf_set_u64(b, 184, 0) in
      let b1 = _z != 999999999 ? iterate(copy_slab_line_step, 128, b) : b in
      let plen = buf_u64(b1, 184) in
      let _p0 = sb(b1, 986048 + plen, 0) in
      let p2 = buf_u64(b1, 64) in
      let _sk = (p2 < slen && gb(b1, 920512 + p2) == 10) ? bslice_put_u64_le_ret(b1, 64, p2 + 1) : 0 in
      plen <= 0 ? ((_p0 + _sk) != 999999999 ? b1 : b1) : (
        let fd = (_p0 + _sk) != 999999999 ? sys_openat(0 - 100, b1 + 986048, 131072, 0) : -1 in
        fd < 0 ? (bslice_put_u64_le_ret(b1, 120, 44) != 999999999 ? b1 : b1) : (
          let n = sys_read(fd, b1 + 986560, 196000) in
          let _cl = sys_close(fd) in
          n <= 0 ? (bslice_put_u64_le_ret(b1, 120, 44) != 999999999 ? b1 : b1) : (
            let hprev = buf_u64(b1, 256) in
            let sfv = fnv64_fast_buf(b1, 986560, n) in
            let h1 = (hprev ^ n) * 1099511628211 in
            let h2 = (h1 ^ sfv) * 1099511628211 in
            let _hs = buf_set_u64(b1, 256, h2) in
            (_cl + _hs) != 999999999 ? b1 : b1
          )
        )
      )
    )
  );

// Shared chunk-cache & relink helpers
/// SHA-256 raw hex (b, src_off, len) -> int.
effect(mmap)
/// gs_chunk_cache_common: sha256 raw hex (b, src_off, len) -> int.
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
    buf_set_u64(b2, 256, 1779033703) + buf_set_u64(b2, 264, 3144134277) +
    buf_set_u64(b2, 272, 1013904242) + buf_set_u64(b2, 280, 2773480762) +
    buf_set_u64(b2, 288, 1359893119) + buf_set_u64(b2, 296, 2600822924) +
    buf_set_u64(b2, 304, 528734635) + buf_set_u64(b2, 312, 1541459225) in
  let b3 = (_p + _l + _iv) != 999999999 ? iterate(sha_block_step, nblk, b2) : b2 in
  iterate(sha_emit_step, 8, b3);

/// Build chunk path from (b, obj_len, hex_off) -> int.
effect(mmap)
/// gs_chunk_cache_common: build chunk path from (b, obj_len, hex_off) -> int.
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

/// Build index path (b, obj_len) -> int.
effect(mmap)
/// gs_chunk_cache_common: build index path (b, obj_len) -> int.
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

/// Emit o32 chunk (b, sym_id, val) -> int.
effect(mmap)
/// gs_chunk_cache_common: emit o32 chunk (b, sym_id, val) -> int.
fn emit_o32_chunk(b:int, sym_id:int, val:int) -> int =
  let _h =
    sb(b, 2336 + 0, 71) + sb(b, 2336 + 1, 79) + sb(b, 2336 + 2, 51) + sb(b, 2336 + 3, 50) +
    bslice_put_u32_le_ret(b, 2336 + 4, 1) +
    bslice_put_u32_le_ret(b, 2336 + 8, sym_id) +
    bslice_put_u32_le_ret(b, 2336 + 12, 16) in
  let b1 = _h != 999999999 ? memcpy_buf(b, 2336 + 16, 1120, 32) : b in
  let _code =
    sb(b1, 2336 + 48, 72) + sb(b1, 2336 + 49, 184) +
    buf_set_u64(b1, 2336 + 50, val) +
    sb(b1, 2336 + 58, 72) + sb(b1, 2336 + 59, 1) + sb(b1, 2336 + 60, 195) +
    sb(b1, 2336 + 61, 144) + sb(b1, 2336 + 62, 144) + sb(b1, 2336 + 63, 144) in
  let b2 = _code != 999999999 ? sha256_raw_hex(b1, 2336, 64) : b1 in
  memcpy_buf(b2, 2336 + 64, 1024, 32);

/// Verify o32 chunk (b, sym_id) -> int.
effect(mmap)
/// gs_chunk_cache_common: verify o32 chunk (b, sym_id) -> int.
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

/// Compute sym ast SHA (b, sym_id, val) -> int.
effect(mmap)
/// gs_chunk_cache_common: compute sym ast sha (b, sym_id, val) -> int.
fn compute_sym_ast_sha(b:int, sym_id:int, val:int) -> int =
  let _p =
    sb(b, 7168 + 0, 71) + sb(b, 7168 + 1, 83) + sb(b, 7168 + 2, 45) +
    sb(b, 7168 + 3, 79) + sb(b, 7168 + 4, 51) + sb(b, 7168 + 5, 50) +
    sb(b, 7168 + 6, 45) + sb(b, 7168 + 7, 86) + sb(b, 7168 + 8, 49) +
    sb(b, 7168 + 9, 58) +
    buf_set_u64(b, 7168 + 10, sym_id) +
    buf_set_u64(b, 7168 + 18, val) in
  let b1 = _p != 999999999 ? sha256_raw_hex(b, 7168, 26) : b in
  let b2 = memcpy_buf(b1, 1120, 1024, 32) in
  memcpy_buf(b2, 1152, 1056, 64);

/// Record index entry (b, tot, code_src) -> int.
effect(mmap, openat, fstat, close)
/// gs_chunk_cache_common: record idx entry (b, tot, code_src) -> int.
fn record_idx_entry(b:int, tot:int, code_src:int) -> int =
  let eoff = 262144 + 96 + tot * 128 in
  let sr = stat_nofollow(b, 6144) in
  let m_sec = sr == 0 ? buf_u64(b, 2048 + 88) : 0 in
  let m_nsec = sr == 0 ? buf_u64(b, 2048 + 96) : 0 in
  let b1 = memcpy_buf(b, eoff, 1152, 64) in
  let _m = buf_set_u64(b1, eoff + 64, m_sec) + buf_set_u64(b1, eoff + 72, m_nsec) + buf_set_u64(b1, eoff + 80, 96) in
  _m != 999999999 ? memcpy_buf(b1, eoff + 88, code_src, 16) : b1;

/// Process sym (b, sym_id, val) -> int.
effect(mmap, openat, fstat, read, write, close)
/// gs_chunk_cache_common: process sym (b, sym_id, val) -> int.
fn process_sym(b:int, sym_id:int, val:int) -> int =
  let b5 = compute_sym_ast_sha(b, sym_id, val) in
  let obj_len = buf_u64(b5, 56) in
  let b6 = build_chunk_path_from(b5, obj_len, 1152) in
  let rsz = read_nofollow(b6, 6144, 2432, 96) in
  let cur = buf_u64(b6, 128) in
  let tot = buf_u64(b6, 112) in
  rsz >= 0 ? (
    (rsz != 96 || verify_o32_chunk(b6, sym_id) == 0) ? (
      bslice_put_u64_le_ret(b6, 120, 42) != 999999999 ? b6 : b6
    ) : (
      let b7 = memcpy_buf(b6, 2228224 + cur, 2432 + 48, 16) in
      let b8 = record_idx_entry(b7, tot, 2432 + 48) in
      let _u = buf_set_u64(b8, 96, buf_u64(b8, 96) + 1) + buf_set_u64(b8, 112, tot + 1) + buf_set_u64(b8, 128, cur + 16) in
      _u != 999999999 ? b8 : b8
    )
  ) : (
    let b7 = emit_o32_chunk(b6, sym_id, val) in
    let wrc = write_nofollow(b7, 6144, 2336, 96, 420) in
    wrc < 0 ? (bslice_put_u64_le_ret(b7, 120, 43) != 999999999 ? b7 : b7) : (
      let b8 = memcpy_buf(b7, 2228224 + cur, 2336 + 48, 16) in
      let b9 = record_idx_entry(b8, tot, 2336 + 48) in
      let _u = buf_set_u64(b9, 104, buf_u64(b9, 104) + 1) + buf_set_u64(b9, 112, tot + 1) + buf_set_u64(b9, 128, cur + 16) in
      _u != 999999999 ? b9 : b9
    )
  );

/// Line step (b, _i) -> int.
effect(mmap, openat, fstat, read, write, close)
/// gs_chunk_cache_common: sym line step (b, _i) -> int.
fn sym_line_step(b:int, _i:int) -> int =
  buf_u64(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = buf_u64(b1, 64) in
    let mlen = buf_u64(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = buf_set_u64(b1, 72, 0) + buf_set_u64(b1, 80, 0) + buf_set_u64(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let sym_id = buf_u64(b2, 72) in
      let d1 = buf_u64(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = iterate(skip_ws_step, 16, b2) in
        let _p2 = buf_set_u64(b3, 72, 0) + buf_set_u64(b3, 80, 0) + buf_set_u64(b3, 88, 0) in
        let b4 = _p2 != 999999999 ? iterate(parse_num_step, 24, b3) : b3 in
        let val = buf_u64(b4, 72) in
        let d2 = buf_u64(b4, 80) in
        d2 == 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : process_sym(b4, sym_id, val)
      )
    )
  );

/// Fast entry step (b, i) -> int.
effect(mmap, openat, fstat, close)
/// gs_chunk_cache_common: fast entry step (b, i) -> int.
fn fast_entry_step(b:int, i:int) -> int =
  buf_u64(b, 152) == 0 ? b : (
    let obj_len = buf_u64(b, 56) in
    let eoff = 262144 + 96 + i * 128 in
    let b1 = build_chunk_path_from(b, obj_len, eoff) in
    let sr = stat_nofollow(b1, 6144) in
    let sz = sr == 0 ? buf_u64(b1, 2048 + 48) : -1 in
    let m_sec = sr == 0 ? buf_u64(b1, 2048 + 88) : -1 in
    let m_nsec = sr == 0 ? buf_u64(b1, 2048 + 96) : -1 in
    (sr == 0 && sz == 96 && m_sec == buf_u64(b1, eoff + 64) && m_nsec == buf_u64(b1, eoff + 72)) ? (
      memcpy_buf(b1, 2228224 + 127 + i * 16, eoff + 88, 16)
    ) : (
      bslice_put_u64_le_ret(b1, 152, 0) != 999999999 ? b1 : b1
    )
  );

/// Emit pro epi (b, cur) -> int.
effect(mmap)
/// gs_chunk_cache_common: emit pro epi (b, cur) -> int.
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

/// Cmd full (b, mlen, obj_len, ...) -> int.
effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit)
/// gs_chunk_cache_common: cmd full (b, mlen, obj_len, mfv, t0) -> int.
fn cmd_full(b:int, mlen:int, obj_len:int, mfv:int, t0:int) -> int =
  let _init =
    buf_set_u64(b, 48, mlen) + buf_set_u64(b, 56, obj_len) + buf_set_u64(b, 64, 0) +
    buf_set_u64(b, 96, 0) + buf_set_u64(b, 104, 0) + buf_set_u64(b, 112, 0) +
    buf_set_u64(b, 120, 0) + buf_set_u64(b, 128, 127) in
  let b2 = _init != 999999999 ? iterate(sym_line_step, 128, b) : b in
  let err = buf_u64(b2, 120) in
  err != 0 ? (
    let _w = buf_u64(b, 3400192) != 0 ? 0 : (err == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                         sys_write(1, "O32_CACHE_ERR=BUILD_FAIL\n", 25)) in
    _w != 999999999 ? err : err
  ) : (
    let cur = buf_u64(b2, 128) in
    let tot = buf_u64(b2, 112) in
    let total_sz = cur + 14 in
    let b3 = emit_pro_epi(b2, cur) in
    let b4 = sha256_raw_hex(b3, 2228224, total_sz) in
    let wrc = write_nofollow(b4, 5632, 2228224, total_sz, 493) in
    wrc < 0 ? (
      let _w = buf_u64(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
      _w != 999999999 ? 3 : 3
    ) : (
      // Persist fast-path index.o32
      let _ih =
        sb(b4, 262144 + 0, 71) + sb(b4, 262144 + 1, 73) +
        sb(b4, 262144 + 2, 51) + sb(b4, 262144 + 3, 50) +
        bslice_put_u32_le_ret(b4, 262144 + 4, 1) +
        bslice_put_u32_le_ret(b4, 262144 + 8, tot) +
        bslice_put_u32_le_ret(b4, 262144 + 12, mlen) +
        buf_set_u64(b4, 262144 + 16, mfv) +
        buf_set_u64(b4, 262144 + 24, total_sz) in
      let b5 = _ih != 999999999 ? memcpy_buf(b4, 262144 + 32, 1056, 64) : b4 in
      let _iw = write_nofollow(b5, 7424, 262144, 96 + tot * 128, 420) in
      _iw != 999999999 ? print_summary(b5, buf_u64(b5, 96), buf_u64(b5, 104), tot, 0, 1056, t0) : 0
    )
  );

/// Build indexr path (b, obj_len) -> int.
effect(mmap)
/// gs_chunk_cache_common: build indexr path (b, obj_len) -> int.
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

/// Seal o32v2 chunk (b, sym_id, code_len, n_relocs) -> int.
effect(mmap)
/// gs_chunk_cache_common: seal o32v2 chunk (b, sym_id, code_len, n_relocs) -> int.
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

/// Verify o32v2 chunk (b, rsz, sym_id, ...) -> int.
effect(mmap)
/// gs_chunk_cache_common: verify o32v2 chunk (b, rsz, sym_id, code_len, n_relocs) -> int.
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

/// Record idxr entry (b, tot, chunk_sz) -> int.
effect(mmap, openat, fstat, close)
/// gs_chunk_cache_common: record idxr entry (b, tot, chunk_sz) -> int.
fn record_idxr_entry(b:int, tot:int, chunk_sz:int) -> int =
  let eoff = 2752512 + 96 + tot * 88 in
  let sr = stat_nofollow(b, 6144) in
  let m_sec = sr == 0 ? buf_u64(b, 2048 + 88) : 0 in
  let m_nsec = sr == 0 ? buf_u64(b, 2048 + 96) : 0 in
  let b1 = memcpy_buf(b, eoff, 1152, 64) in
  let b2 = tot < 1040 ? memcpy_buf(b1, 3276800 + tot * 64, 1152, 64) : b1 in
  let _m = buf_set_u64(b2, eoff + 64, m_sec) + buf_set_u64(b2, eoff + 72, m_nsec) + buf_set_u64(b2, eoff + 80, chunk_sz) in
  _m != 999999999 ? b2 : b2;

/// Fast link entry step (b, i) -> int.
effect(mmap, openat, fstat, close)
/// gs_chunk_cache_common: fast link entry step (b, i) -> int.
fn fast_link_entry_step(b:int, i:int) -> int =
  buf_u64(b, 152) == 0 ? b : (
    let obj_len = buf_u64(b, 56) in
    let eoff = 2752512 + 96 + i * 88 in
    let b1 = build_chunk_path_from(b, obj_len, eoff) in
    let sr = stat_nofollow(b1, 6144) in
    let sz = sr == 0 ? buf_u64(b1, 2048 + 48) : -1 in
    let m_sec = sr == 0 ? buf_u64(b1, 2048 + 88) : -1 in
    let m_nsec = sr == 0 ? buf_u64(b1, 2048 + 96) : -1 in
    (sr == 0 && sz == buf_u64(b1, eoff + 80) && m_sec == buf_u64(b1, eoff + 64) && m_nsec == buf_u64(b1, eoff + 72)) ? b1 : (
      bslice_put_u64_le_ret(b1, 152, 0) != 999999999 ? b1 : b1
    )
  );

/// Derive slabs path (b) -> int.
effect(mmap)
/// gs_chunk_cache_common: derive slabs path (b) -> int.
fn derive_slabs_path(b:int) -> int =
  let mlen = bslice_cstr_len(b + 5120, 480) in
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

/// Cmd link serve (b) -> int.
effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime)
/// gs_chunk_cache_common: cmd link serve (b) -> int.
fn cmd_link_serve(b:int) -> int =
  let cdir_len = bslice_cstr_len(b + 4096, 480) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _init = _ob + buf_set_u64(b1, 3400040, 0) + buf_set_u64(b1, 3400048, 0) + buf_set_u64(b1, 3400056, 0) in
  let b2 = _init != 999999999 ? build_indexr_path(b1, cdir_len + 4) : b1 in
  let b3 = iterate(serve_step, 4096, b2) in
  buf_u64(b3, 3400056);
