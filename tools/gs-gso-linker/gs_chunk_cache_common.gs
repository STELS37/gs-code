fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  let src = bslice_get_u64_le(b, 8) in
  let _w = sb(b, dst + i, gb(b, src + i)) in
  _w != 999999999 ? b : b;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  sb(b, dst + i, 0) != 999999999 ? b : b;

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

effect(mmap)
fn gccm_sha_load_w(b:int, i:int) -> int =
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
fn gccm_sha_add_h(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 256 + i * 8, (bslice_get_u64_le(b, 256 + i * 8) + bslice_get_u64_le(b, 320 + i * 8)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h_to_w(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 320 + i * 8, bslice_get_u64_le(b, 256 + i * 8)) != 999999999 ? b : b;

effect(mmap)
fn sha_block_step(b:int, blk:int) -> int =
  let off = 139264 + blk * 64 in
  let _o = bslice_put_u64_le_ret(b, 400, off) in
  let b1 = _o != 999999999 ? iterate(gccm_sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h_to_w, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(gccm_sha_add_h, 8, b4);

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
fn gccm_dec_rev_step(b:int, i:int) -> int =
  let n = bslice_get_u64_le(b, 40) in
  sb(b, 2304 + i, gb(b, 2272 + (n - 1 - i))) != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_dec(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let _p = bslice_put_u64_le_ret(b, 32, v) + bslice_put_u64_le_ret(b, 40, 0) in
    let b1 = _p != 999999999 ? iterate(dec_digit_step, 20, b) : b in
    let n = bslice_get_u64_le(b1, 40) in
    let b2 = iterate(gccm_dec_rev_step, n, b1) in
    sys_write(1, b2 + 2304, n)
  );

effect(mmap, clock_gettime)
fn now_us(b:int) -> int =
  let _rc = sys_clock_gettime(1, b + 2240) in
  let sec = bslice_get_u64_le(b, 2240 + (_rc & 0)) in
  let nsec = bslice_get_u64_le(b, 2248) in
  sec * 1000000 + nsec / 1000;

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

effect(mmap, openat, fstat, close)
fn stat_nofollow(b:int, path_off:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? fd : (
    let fs = sys_fstat(fd, b + 2048) in
    let _c = fs != 999999999 ? sys_close(fd) : 0 in
    _c != 999999999 ? fs : fs
  );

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
fn skip_to_nl(b:int) -> int =
  let _z = bslice_put_u64_le_ret(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(skip_to_nl_step2, 64, b) : b in
  b1;

effect(mmap)
fn read_sec_path_fast(b:int) -> int =
  let _z = bslice_put_u64_le_ret(b, 80, 0) + bslice_put_u64_le_ret(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(copy_tok_step, 64, b) : b in
  let plen = bslice_get_u64_le(b1, 80) in
  let _n = sb(b1, 294912 + plen, 0) + bslice_put_u64_le_ret(b1, 184, plen) in
  _n != 999999999 ? b1 : b1;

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
