// tools/gs-gso-linker/gs_chunk_cache.gs — Pure-GS zero-libc .o32 Chunk Cache & Incremental ELF64 Relinker
// Contour 2: <cache_dir>/obj/<ast_sha256>.o32 + <cache_dir>/obj/index.o32 sub-10 ms fast-path index.
// Full SHA-256 verification on cache miss, index/mtime/size mismatch, or `verify` mode (fail-closed).
// Zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc, static ELF64 output.

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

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
//   73728..139263 : linked ELF64 output buffer (64 KB)
//   139264..262143: sha256 padded copy scratch
//   262144..294911: index.o32 buffer (96 B header + 128 B * count, max 128 entries)
//   524288..557055: previous index.o32 snapshot for incremental reuse
//   557056..559103: 256-slot open-addressing hash table (u64: idx+1, 0=empty)

effect(mmap)
fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap)
fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn wr16(b:int, o:int, v:int) -> int =
  let _0 = sb(b, o, v) in
  let _1 = sb(b, o + 1, v >> 8) in
  (_0 + _1) & 0;

effect(mmap)
fn wr32(b:int, o:int, v:int) -> int =
  let _0 = sb(b, o, v) in
  let _1 = sb(b, o + 1, v >> 8) in
  let _2 = sb(b, o + 2, v >> 16) in
  let _3 = sb(b, o + 3, v >> 24) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn wr64(b:int, o:int, v:int) -> int =
  let _0 = wr32(b, o, v) in
  let _1 = wr32(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn rd32(b:int, o:int) -> int =
  gb(b, o) | (gb(b, o + 1) << 8) | (gb(b, o + 2) << 16) | (gb(b, o + 3) << 24);

effect(mmap)
fn rd64(b:int, o:int) -> int =
  rd32(b, o) | (rd32(b, o + 4) << 32);

// 64-bit word-stride (8 bytes/iter + tail) buffer primitives
effect(mmap)
fn memcpy_step8(b:int, i:int) -> int =
  let o = i << 3 in
  let dst = rd64(b, 0) + o in
  let src = rd64(b, 8) + o in
  let _w =
    sb(b, dst, gb(b, src)) +
    sb(b, dst + 1, gb(b, src + 1)) +
    sb(b, dst + 2, gb(b, src + 2)) +
    sb(b, dst + 3, gb(b, src + 3)) +
    sb(b, dst + 4, gb(b, src + 4)) +
    sb(b, dst + 5, gb(b, src + 5)) +
    sb(b, dst + 6, gb(b, src + 6)) +
    sb(b, dst + 7, gb(b, src + 7)) in
  _w != 999999999 ? b : b;

effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  let src = rd64(b, 8) in
  let _w = sb(b, dst + i, gb(b, src + i)) in
  _w != 999999999 ? b : b;

effect(mmap)
fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b : (
    let n8 = n >> 3 in
    let rem = n & 7 in
    let done = n8 << 3 in
    let _p = wr64(b, 0, dst) + wr64(b, 8, src) in
    let b1 = (_p != 999999999 && n8 > 0) ? iterate(memcpy_step8, n8, b) : b in
    rem == 0 ? b1 : (
      let _pt = wr64(b1, 0, dst + done) + wr64(b1, 8, src + done) in
      _pt != 999999999 ? iterate(memcpy_step, rem, b1) : b1
    )
  );

effect(mmap)
fn zero_step8(b:int, i:int) -> int =
  let dst = rd64(b, 0) + (i << 3) in
  let _w =
    sb(b, dst, 0) + sb(b, dst + 1, 0) + sb(b, dst + 2, 0) + sb(b, dst + 3, 0) +
    sb(b, dst + 4, 0) + sb(b, dst + 5, 0) + sb(b, dst + 6, 0) + sb(b, dst + 7, 0) in
  _w != 999999999 ? b : b;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  sb(b, dst + i, 0) != 999999999 ? b : b;

effect(mmap)
fn zero_buf(b:int, dst:int, n:int) -> int =
  n <= 0 ? b : (
    let n8 = n >> 3 in
    let rem = n & 7 in
    let done = n8 << 3 in
    let _p = wr64(b, 0, dst) in
    let b1 = (_p != 999999999 && n8 > 0) ? iterate(zero_step8, n8, b) : b in
    rem == 0 ? b1 : (
      let _pt = wr64(b1, 0, dst + done) in
      _pt != 999999999 ? iterate(zero_step, rem, b1) : b1
    )
  );

effect(mmap)
fn xor_eq_step8(acc:int, i:int, b:int) -> int =
  let o = i << 3 in
  let a = rd64(b, 0) + o in
  let c = rd64(b, 8) + o in
  let d =
    (gb(b, a) ^ gb(b, c)) |
    (gb(b, a + 1) ^ gb(b, c + 1)) |
    (gb(b, a + 2) ^ gb(b, c + 2)) |
    (gb(b, a + 3) ^ gb(b, c + 3)) |
    (gb(b, a + 4) ^ gb(b, c + 4)) |
    (gb(b, a + 5) ^ gb(b, c + 5)) |
    (gb(b, a + 6) ^ gb(b, c + 6)) |
    (gb(b, a + 7) ^ gb(b, c + 7)) in
  acc | d;

effect(mmap)
fn xor_eq_step(acc:int, i:int, b:int) -> int =
  let a = rd64(b, 0) in
  let c = rd64(b, 8) in
  acc | (gb(b, a + i) ^ gb(b, c + i));

effect(mmap)
fn ct_eq(b:int, a:int, c:int, n:int) -> int =
  n <= 0 ? 1 : (
    let n8 = n >> 3 in
    let rem = n & 7 in
    let done = n8 << 3 in
    let _p = wr64(b, 0, a) + wr64(b, 8, c) in
    let d1 = (_p != 999999999 && n8 > 0) ? iterate(xor_eq_step8, n8, 0, b) : 0 in
    let d2 = rem == 0 ? 0 : (
      let _pt = wr64(b, 0, a + done) + wr64(b, 8, c + done) in
      _pt != 999999999 ? iterate(xor_eq_step, rem, 0, b) : 1
    ) in
    (d1 | d2) == 0 ? 1 : 0
  );

// Fast 64-bit FNV-1a unrolled 8 bytes/iteration (byte-exact with standard FNV-1a 64)
effect(mmap)
fn fnv_step8(b:int, i:int) -> int =
  let off = rd64(b, 0) + (i << 3) in
  let h0 = rd64(b, 16) in
  let h1 = (h0 ^ gb(b, off)) * 1099511628211 in
  let h2 = (h1 ^ gb(b, off + 1)) * 1099511628211 in
  let h3 = (h2 ^ gb(b, off + 2)) * 1099511628211 in
  let h4 = (h3 ^ gb(b, off + 3)) * 1099511628211 in
  let h5 = (h4 ^ gb(b, off + 4)) * 1099511628211 in
  let h6 = (h5 ^ gb(b, off + 5)) * 1099511628211 in
  let h7 = (h6 ^ gb(b, off + 6)) * 1099511628211 in
  let h8 = (h7 ^ gb(b, off + 7)) * 1099511628211 in
  wr64(b, 16, h8) != 999999999 ? b : b;

effect(mmap)
fn fnv_step(b:int, i:int) -> int =
  let off = rd64(b, 0) in
  let h = rd64(b, 16) in
  let h2 = (h ^ gb(b, off + i)) * 1099511628211 in
  wr64(b, 16, h2) != 999999999 ? b : b;

effect(mmap)
fn fnv64_buf(b:int, off:int, len:int) -> int =
  let n8 = len >> 3 in
  let rem = len & 7 in
  let done = n8 << 3 in
  let _p = wr64(b, 0, off) + wr64(b, 16, -3750763034362895579) in
  let b1 = (_p != 999999999 && n8 > 0) ? iterate(fnv_step8, n8, b) : b in
  let b2 = rem == 0 ? b1 : (
    let _pt = wr64(b1, 0, off + done) in
    _pt != 999999999 ? iterate(fnv_step, rem, b1) : b1
  ) in
  rd64(b2, 16);

// SHA-256
effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 400) + i * 4 in
  let w = (gb(b, off) << 24) | (gb(b, off + 1) << 16) | (gb(b, off + 2) << 8) | gb(b, off + 3) in
  wr64(b, 512 + i * 8, w & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  wr64(b, 512 + i * 8, w) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 320) in let bb = rd64(b, 328) in let c = rd64(b, 336) in let d = rd64(b, 344) in
  let e = rd64(b, 352) in let f = rd64(b, 360) in let g = rd64(b, 368) in let h = rd64(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + sha256_k(i) + rd64(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr64(b, 376, g) + wr64(b, 368, f) + wr64(b, 360, e) + wr64(b, 352, (d + t1) & 4294967295) +
          wr64(b, 344, c) + wr64(b, 336, bb) + wr64(b, 328, a) + wr64(b, 320, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h_to_w(b:int, i:int) -> int =
  wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) != 999999999 ? b : b;

effect(mmap)
fn sha_block_step(b:int, blk:int) -> int =
  let off = 139264 + blk * 64 in
  let _o = wr64(b, 400, off) in
  let b1 = _o != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h_to_w, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn hex_char(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_step(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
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
    wr64(b2, 256, 1779033703) + wr64(b2, 264, 3144134277) +
    wr64(b2, 272, 1013904242) + wr64(b2, 280, 2773480762) +
    wr64(b2, 288, 1359893119) + wr64(b2, 296, 2600822924) +
    wr64(b2, 304, 528734635) + wr64(b2, 312, 1541459225) in
  let b3 = (_p + _l + _iv) != 999999999 ? iterate(sha_block_step, nblk, b2) : b2 in
  iterate(sha_emit_step, 8, b3);

// CLI & string helpers
effect(mmap)
fn cstrlen_step(b:int, i:int) -> int =
  let base = rd64(b, 0) in
  let done = rd64(b, 16) in
  done != 0 ? b : (
    gb(b, base + i) == 0 ? (wr64(b, 24, i) + wr64(b, 16, 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn cstrlen(b:int, off:int, maxn:int) -> int =
  let _p = wr64(b, 0, off) + wr64(b, 16, 0) + wr64(b, 24, maxn) in
  let b1 = _p != 999999999 ? iterate(cstrlen_step, maxn, b) : b in
  rd64(b1, 24);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let idx = rd64(b, 8) in
    let dst = rd64(b, 0) in
    let ch = cli_argv_byte(idx, i) in
    ch <= 0 ? (sb(b, dst + i, 0) + wr64(b, 24, i) + wr64(b, 16, 1) != 999999999 ? b : b) :
              (sb(b, dst + i, ch) != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let _p = wr64(b, 0, dst) + wr64(b, 8, idx) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let b1 = _p != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  let _z = sb(b1, dst + maxn, 0) in
  _z != 999999999 ? b1 : b1;

effect(mmap)
fn dec_digit_step(b:int, _i:int) -> int =
  let v = rd64(b, 32) in
  let n = rd64(b, 40) in
  v == 0 ? b : (
    let d = v % 10 in
    let _w = sb(b, 2272 + n, 48 + d) + wr64(b, 32, v / 10) + wr64(b, 40, n + 1) in
    _w != 999999999 ? b : b
  );

effect(mmap)
fn dec_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 40) in
  sb(b, 2304 + i, gb(b, 2272 + (n - 1 - i))) != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_dec(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let _p = wr64(b, 32, v) + wr64(b, 40, 0) in
    let b1 = _p != 999999999 ? iterate(dec_digit_step, 20, b) : b in
    let n = rd64(b1, 40) in
    let b2 = iterate(dec_rev_step, n, b1) in
    sys_write(1, b2 + 2304, n)
  );

effect(mmap, clock_gettime)
fn now_us(b:int) -> int =
  let _rc = sys_clock_gettime(1, b + 2240) in
  let sec = rd64(b, 2240 + (_rc & 0)) in
  let nsec = rd64(b, 2248) in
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
      let sz = rd64(b, 2048 + 48) in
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
    wr32(b, 2336 + 4, 1) +
    wr32(b, 2336 + 8, sym_id) +
    wr32(b, 2336 + 12, 16) in
  let b1 = _h != 999999999 ? memcpy_buf(b, 2336 + 16, 1120, 32) : b in
  let _code =
    sb(b1, 2336 + 48, 72) + sb(b1, 2336 + 49, 184) +
    wr64(b1, 2336 + 50, val) +
    sb(b1, 2336 + 58, 72) + sb(b1, 2336 + 59, 1) + sb(b1, 2336 + 60, 195) +
    sb(b1, 2336 + 61, 144) + sb(b1, 2336 + 62, 144) + sb(b1, 2336 + 63, 144) in
  let b2 = _code != 999999999 ? sha256_raw_hex(b1, 2336, 64) : b1 in
  memcpy_buf(b2, 2336 + 64, 1024, 32);

effect(mmap)
fn verify_o32_chunk(b:int, sym_id:int) -> int =
  let mg = gb(b, 2432) == 71 && gb(b, 2433) == 79 && gb(b, 2434) == 51 && gb(b, 2435) == 50 in
  let ver = rd32(b, 2436) == 1 in
  let sid = rd32(b, 2440) == sym_id in
  let clen = rd32(b, 2444) == 16 in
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
    wr64(b, 7168 + 10, sym_id) +
    wr64(b, 7168 + 18, val) in
  let b1 = _p != 999999999 ? sha256_raw_hex(b, 7168, 26) : b in
  let b2 = memcpy_buf(b1, 1120, 1024, 32) in
  memcpy_buf(b2, 1152, 1056, 64);

effect(mmap)
fn parse_num_step(b:int, _i:int) -> int =
  let stop = rd64(b, 88) in
  stop != 0 ? b : (
    let pos = rd64(b, 64) in
    let mlen = rd64(b, 48) in
    pos >= mlen ? (wr64(b, 88, 1) != 999999999 ? b : b) : (
      let ch = gb(b, 8192 + pos) in
      (ch >= 48 && ch <= 57) ? (
        let v = rd64(b, 72) * 10 + (ch - 48) in
        let _u = wr64(b, 72, v) + wr64(b, 64, pos + 1) + wr64(b, 80, rd64(b, 80) + 1) in
        _u != 999999999 ? b : b
      ) : (wr64(b, 88, 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn skip_ws_step(b:int, _i:int) -> int =
  let pos = rd64(b, 64) in
  let mlen = rd64(b, 48) in
  pos >= mlen ? b : (
    let ch = gb(b, 8192 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 61 || ch == 58 || ch == 44) ? (wr64(b, 64, pos + 1) != 999999999 ? b : b) : b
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
  let m_sec = sr == 0 ? rd64(b, 2048 + 88) : 0 in
  let m_nsec = sr == 0 ? rd64(b, 2048 + 96) : 0 in
  let b1 = memcpy_buf(b, eoff, 1152, 64) in
  let _m = wr64(b1, eoff + 64, m_sec) + wr64(b1, eoff + 72, m_nsec) + wr64(b1, eoff + 80, 96) in
  _m != 999999999 ? memcpy_buf(b1, eoff + 88, code_src, 16) : b1;

effect(mmap)
fn ast_sha_bucket(b:int, off:int) -> int =
  ((gb(b, off) * 31) + (gb(b, off + 1) * 17) + (gb(b, off + 2) * 7) + gb(b, off + 3)) & 255;

effect(mmap)
fn hash_ins_probe(b:int, k:int) -> int =
  let done = rd64(b, 184) in
  done != 0 ? b : (
    let slot = (rd64(b, 176) + k) & 255 in
    let cur = rd64(b, 557056 + slot * 8) in
    cur == 0 ? (
      let _w = wr64(b, 557056 + slot * 8, rd64(b, 192) + 1) + wr64(b, 184, 1) in
      _w != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn hash_idx_insert_step(b:int, i:int) -> int =
  let eoff = 524288 + 96 + i * 128 in
  let h = ast_sha_bucket(b, eoff) in
  let _s = wr64(b, 176, h) + wr64(b, 184, 0) + wr64(b, 192, i) in
  _s != 999999999 ? iterate(hash_ins_probe, 256, b) : b;

effect(mmap)
fn hash_find_probe(b:int, k:int) -> int =
  let done = rd64(b, 184) in
  done != 0 ? b : (
    let slot = (rd64(b, 176) + k) & 255 in
    let ent = rd64(b, 557056 + slot * 8) in
    ent == 0 ? (wr64(b, 184, 1) != 999999999 ? b : b) : (
      let old_eoff = 524288 + 96 + (ent - 1) * 128 in
      ct_eq(b, 1152, old_eoff, 64) == 1 ? (
        let _w = wr64(b, 192, ent) + wr64(b, 184, 1) in
        _w != 999999999 ? b : b
      ) : b
    )
  );

// O(1) hash lookup by 64-hex AST SHA across previous index.o32 (supports insert/delete/reorder)
effect(mmap, openat, fstat, close)
fn try_old_idx_hit(b:int, tot:int, cur:int) -> int =
  let old_tot = rd64(b, 168) in
  old_tot <= 0 ? 0 : (
    let h = ast_sha_bucket(b, 1152) in
    let _s = wr64(b, 176, h) + wr64(b, 184, 0) + wr64(b, 192, 0) in
    let b0 = _s != 999999999 ? iterate(hash_find_probe, 256, b) : b in
    let ent = rd64(b0, 192) in
    ent == 0 ? 0 : (
      let old_eoff = 524288 + 96 + (ent - 1) * 128 in
      let sr = stat_nofollow(b0, 6144) in
      let sz = sr == 0 ? rd64(b0, 2048 + 48) : -1 in
      let m_sec = sr == 0 ? rd64(b0, 2048 + 88) : -1 in
      let m_nsec = sr == 0 ? rd64(b0, 2048 + 96) : -1 in
      (sr == 0 && sz == 96 && m_sec == rd64(b0, old_eoff + 64) && m_nsec == rd64(b0, old_eoff + 72)) ? (
        let b1 = memcpy_buf(b0, 73728 + cur, old_eoff + 88, 16) in
        let b2 = memcpy_buf(b1, 262144 + 96 + tot * 128, old_eoff, 128) in
        let _u = wr64(b2, 96, rd64(b2, 96) + 1) + wr64(b2, 112, tot + 1) + wr64(b2, 128, cur + 16) in
        _u != 999999999 ? 1 : 1
      ) : 0
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn process_sym(b:int, sym_id:int, val:int) -> int =
  let b5 = compute_sym_ast_sha(b, sym_id, val) in
  let obj_len = rd64(b5, 56) in
  let b6 = build_chunk_path_from(b5, obj_len, 1152) in
  let cur = rd64(b6, 128) in
  let tot = rd64(b6, 112) in
  try_old_idx_hit(b6, tot, cur) == 1 ? b6 : (
  let rsz = read_nofollow(b6, 6144, 2432, 96) in
  rsz >= 0 ? (
    (rsz != 96 || verify_o32_chunk(b6, sym_id) == 0) ? (
      wr64(b6, 120, 42) != 999999999 ? b6 : b6
    ) : (
      let b7 = memcpy_buf(b6, 73728 + cur, 2432 + 48, 16) in
      let b8 = record_idx_entry(b7, tot, 2432 + 48) in
      let _u = wr64(b8, 96, rd64(b8, 96) + 1) + wr64(b8, 112, tot + 1) + wr64(b8, 128, cur + 16) in
      _u != 999999999 ? b8 : b8
    )
  ) : (
    let b7 = emit_o32_chunk(b6, sym_id, val) in
    let wrc = write_nofollow(b7, 6144, 2336, 96, 420) in
    wrc < 0 ? (wr64(b7, 120, 43) != 999999999 ? b7 : b7) : (
      let b8 = memcpy_buf(b7, 73728 + cur, 2336 + 48, 16) in
      let b9 = record_idx_entry(b8, tot, 2336 + 48) in
      let _u = wr64(b9, 104, rd64(b9, 104) + 1) + wr64(b9, 112, tot + 1) + wr64(b9, 128, cur + 16) in
      _u != 999999999 ? b9 : b9
    )
  )
  );

effect(mmap, openat, fstat, read, write, close)
fn sym_line_step(b:int, _i:int) -> int =
  rd64(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = rd64(b1, 64) in
    let mlen = rd64(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = wr64(b1, 72, 0) + wr64(b1, 80, 0) + wr64(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let sym_id = rd64(b2, 72) in
      let d1 = rd64(b2, 80) in
      d1 == 0 ? (wr64(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = iterate(skip_ws_step, 16, b2) in
        let _p2 = wr64(b3, 72, 0) + wr64(b3, 80, 0) + wr64(b3, 88, 0) in
        let b4 = _p2 != 999999999 ? iterate(parse_num_step, 24, b3) : b3 in
        let val = rd64(b4, 72) in
        let d2 = rd64(b4, 80) in
        d2 == 0 ? (wr64(b4, 120, 44) != 999999999 ? b4 : b4) : process_sym(b4, sym_id, val)
      )
    )
  );

// Fast-path: validate each indexed .o32 chunk by openat+fstat (size + mtime_sec + mtime_nsec) and copy 16 B code
effect(mmap, openat, fstat, close)
fn fast_entry_step(b:int, i:int) -> int =
  rd64(b, 152) == 0 ? b : (
    let obj_len = rd64(b, 56) in
    let eoff = 262144 + 96 + i * 128 in
    let b1 = build_chunk_path_from(b, obj_len, eoff) in
    let sr = stat_nofollow(b1, 6144) in
    let sz = sr == 0 ? rd64(b1, 2048 + 48) : -1 in
    let m_sec = sr == 0 ? rd64(b1, 2048 + 88) : -1 in
    let m_nsec = sr == 0 ? rd64(b1, 2048 + 96) : -1 in
    (sr == 0 && sz == 96 && m_sec == rd64(b1, eoff + 64) && m_nsec == rd64(b1, eoff + 72)) ? (
      memcpy_buf(b1, 73728 + 127 + i * 16, eoff + 88, 16)
    ) : (
      wr64(b1, 152, 0) != 999999999 ? b1 : b1
    )
  );

effect(mmap)
fn emit_elf64_header(b:int, total_sz:int) -> int =
  let b1 = zero_buf(b, 73728, 120) in
  let _e =
    sb(b1, 73728 + 0, 127) + sb(b1, 73728 + 1, 69) + sb(b1, 73728 + 2, 76) + sb(b1, 73728 + 3, 70) +
    sb(b1, 73728 + 4, 2) + sb(b1, 73728 + 5, 1) + sb(b1, 73728 + 6, 1) +
    wr16(b1, 73728 + 16, 2) + wr16(b1, 73728 + 18, 62) + wr32(b1, 73728 + 20, 1) +
    wr64(b1, 73728 + 24, 4194424) + wr64(b1, 73728 + 32, 64) +
    wr16(b1, 73728 + 52, 64) + wr16(b1, 73728 + 54, 56) + wr16(b1, 73728 + 56, 1) +
    wr32(b1, 73728 + 64, 1) + wr32(b1, 73728 + 68, 5) +
    wr64(b1, 73728 + 72, 0) + wr64(b1, 73728 + 80, 4194304) + wr64(b1, 73728 + 88, 4194304) +
    wr64(b1, 73728 + 96, total_sz) + wr64(b1, 73728 + 104, total_sz) + wr64(b1, 73728 + 112, 4096) in
  _e != 999999999 ? b1 : b1;

effect(mmap)
fn emit_pro_epi(b:int, cur:int) -> int =
  let _pro =
    sb(b, 73728 + 120, 72) + sb(b, 73728 + 121, 49) + sb(b, 73728 + 122, 219) +
    sb(b, 73728 + 123, 144) + sb(b, 73728 + 124, 144) + sb(b, 73728 + 125, 144) +
    sb(b, 73728 + 126, 144) in
  let _epi =
    sb(b, 73728 + cur + 0, 72) + sb(b, 73728 + cur + 1, 137) + sb(b, 73728 + cur + 2, 223) +
    sb(b, 73728 + cur + 3, 72) + sb(b, 73728 + cur + 4, 131) + sb(b, 73728 + cur + 5, 231) +
    sb(b, 73728 + cur + 6, 127) +
    sb(b, 73728 + cur + 7, 184) + sb(b, 73728 + cur + 8, 231) + sb(b, 73728 + cur + 9, 0) +
    sb(b, 73728 + cur + 10, 0) + sb(b, 73728 + cur + 11, 0) +
    sb(b, 73728 + cur + 12, 15) + sb(b, 73728 + cur + 13, 5) in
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

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit_group)
fn cmd_full(b:int, mlen:int, obj_len:int, mfv:int, t0:int) -> int =
  let _init =
    wr64(b, 48, mlen) + wr64(b, 56, obj_len) + wr64(b, 64, 0) +
    wr64(b, 96, 0) + wr64(b, 104, 0) + wr64(b, 112, 0) +
    wr64(b, 120, 0) + wr64(b, 128, 127) in
  let b2 = _init != 999999999 ? iterate(sym_line_step, 128, b) : b in
  let err = rd64(b2, 120) in
  err != 0 ? (
    let _w = err == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                         sys_write(1, "O32_CACHE_ERR=BUILD_FAIL\n", 25) in
    _w != 999999999 ? err : err
  ) : (
    let cur = rd64(b2, 128) in
    let tot = rd64(b2, 112) in
    let total_sz = cur + 14 in
    let b3 = emit_pro_epi(b2, cur) in
    let b4 = sha256_raw_hex(b3, 73728, total_sz) in
    let wrc = write_nofollow(b4, 5632, 73728, total_sz, 493) in
    wrc < 0 ? (
      let _w = sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
      _w != 999999999 ? 3 : 3
    ) : (
      // Persist fast-path index.o32
      let _ih =
        sb(b4, 262144 + 0, 71) + sb(b4, 262144 + 1, 73) +
        sb(b4, 262144 + 2, 51) + sb(b4, 262144 + 3, 50) +
        wr32(b4, 262144 + 4, 1) +
        wr32(b4, 262144 + 8, tot) +
        wr32(b4, 262144 + 12, mlen) +
        wr64(b4, 262144 + 16, mfv) +
        wr64(b4, 262144 + 24, total_sz) in
      let b5 = _ih != 999999999 ? memcpy_buf(b4, 262144 + 32, 1056, 64) : b4 in
      let _iw = write_nofollow(b5, 7424, 262144, 96 + tot * 128, 420) in
      _iw != 999999999 ? print_summary(b5, rd64(b5, 96), rd64(b5, 104), tot, 0, 1056, t0) : 0
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit_group)
fn cmd_build(b:int, force_verify:int) -> int =
  let t0 = now_us(b) in
  let bt = t0 != 999999999 ? b : b in
  let _st0 = wr64(bt, 160, t0) + wr64(bt, 136, force_verify) in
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
    let _w = sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let mfv = fnv64_buf(b2, 8192, mlen) in
    let _ms = wr64(b2, 48, mlen) + wr64(b2, 56, obj_len) + wr64(b2, 144, mfv) in
    let b3 = _ms != 999999999 ? b2 : b2 in
    let _rst = wr64(b3, 168, 0) in
    let b3r = _rst != 999999999 ? b3 : b3 in
    let isz = force_verify != 0 ? -1 : read_nofollow(b3r, 7424, 262144, 32768) in
    let prev_ok = (isz >= 96 &&
      gb(b3r, 262144) == 71 && gb(b3r, 262144 + 1) == 73 &&
      gb(b3r, 262144 + 2) == 51 && gb(b3r, 262144 + 3) == 50 &&
      rd32(b3r, 262144 + 4) == 1 &&
      rd32(b3r, 262144 + 8) >= 0 && rd32(b3r, 262144 + 8) <= 128 &&
      isz == 96 + rd32(b3r, 262144 + 8) * 128) ? 1 : 0 in
    let b3s = prev_ok == 1 ? memcpy_buf(b3r, 524288, 262144, isz) : b3r in
    let old_cnt = prev_ok == 1 ? rd32(b3s, 262144 + 8) : 0 in
    let _ot = wr64(b3s, 168, old_cnt) in
    let b3z = (_ot != 999999999 && old_cnt > 0) ? zero_buf(b3s, 557056, 2048) : b3s in
    let b3 = old_cnt > 0 ? iterate(hash_idx_insert_step, old_cnt, b3z) : b3z in
    (prev_ok == 1 &&
     rd32(b3, 262144 + 12) == mlen &&
     rd64(b3, 262144 + 16) == mfv) ? (
      let tot = rd32(b3, 262144 + 8) in
      (tot >= 0 && tot <= 128 && isz == 96 + tot * 128) ? (
        let _fo = wr64(b3, 152, 1) in
        let b4 = _fo != 999999999 ? iterate(fast_entry_step, tot, b3) : b3 in
        rd64(b4, 152) == 1 ? (
          let cur = 127 + tot * 16 in
          let b5 = emit_pro_epi(b4, cur) in
          let wrc = write_nofollow(b5, 5632, 73728, cur + 14, 493) in
          wrc < 0 ? (
            let _w = sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            _w != 999999999 ? 3 : 3
          ) : print_summary(b5, tot, 0, tot, 1, 262144 + 32, rd64(b5, 160))
        ) : cmd_full(b4, mlen, obj_len, mfv, rd64(b4, 160))
      ) : cmd_full(b3, mlen, obj_len, mfv, rd64(b3, 160))
    ) : cmd_full(b3, mlen, obj_len, mfv, rd64(b3, 160))
  );


// =====================================================================
// Contour 1/2 v2: Variable-length real compiled x86-64 function sections
// with deterministic symbol table + CALL/JMP rel32 relocation patcher.
// Commands: link | link-verify <cache_dir> <manifest> <out_elf>
// Arena layout above 294912 (2 MB mmap):
//   294912..299007  : sec_path scratch
//   299008..315391  : sec_raw / .o32 v2 build buffer (max 16 KB)
//   315392..331775  : .o32 v2 readback buffer (max 16 KB)
//   331776..339967  : sym_off[0..1023] (u64)
//   339968..348159  : sym_present[0..1023] (u64)
//   348160..364543  : reloc_table (max 1024 * 16 B: abs_patch_off:u64, target_sym:u64)
//   786432..1114111 : index.o32r fast-path buffer (96 B hdr + 88 B*tot + linked ELF64, max 512 entries)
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
  let pos = rd64(b, 64) in
  let mlen = rd64(b, 48) in
  let done = rd64(b, 88) in
  (done != 0 || pos >= mlen) ? b : (
    let ch = gb(b, 8192 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (
      wr64(b, 88, 1) != 999999999 ? b : b
    ) : (
      let _w = sb(b, 294912 + i, ch) + wr64(b, 64, pos + 1) + wr64(b, 80, i + 1) in
      _w != 999999999 ? b : b
    )
  );

effect(mmap)
fn read_sec_path(b:int) -> int =
  let _z = wr64(b, 80, 0) + wr64(b, 88, 0) in
  let b1 = _z != 999999999 ? iterate(copy_tok_step, 480, b) : b in
  let plen = rd64(b1, 80) in
  let _n = sb(b1, 294912 + plen, 0) + wr64(b1, 184, plen) in
  _n != 999999999 ? b1 : b1;

effect(mmap)
fn parse_reloc_pair_step(b:int, _i:int) -> int =
  rd64(b, 120) != 0 ? b : (
    let rem = rd64(b, 192) in
    rem <= 0 ? b : (
      let b1 = iterate(skip_ws_step, 16, b) in
      let _p1 = wr64(b1, 72, 0) + wr64(b1, 80, 0) + wr64(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _sv = wr64(b2, 248, rd64(b2, 72)) in
      let d1 = rd64(b2, 80) in
      let b3 = _sv != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
      let _p2 = wr64(b3, 72, 0) + wr64(b3, 80, 0) + wr64(b3, 88, 0) in
      let b4 = _p2 != 999999999 ? iterate(parse_num_step, 20, b3) : b3 in
      let tsym = rd64(b4, 72) in
      let d2 = rd64(b4, 80) in
      (d1 == 0 || d2 == 0) ? (wr64(b4, 120, 44) != 999999999 ? b4 : b4) : (
        let cur_r = rd64(b4, 200) in
        let ro = rd64(b4, 208) + cur_r * 8 in
        let _w = wr32(b4, ro, rd64(b4, 248)) + wr32(b4, ro + 4, tsym) +
                 wr64(b4, 200, cur_r + 1) + wr64(b4, 192, rem - 1) in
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
    wr32(b, 299008 + 4, sym_id) +
    wr32(b, 299008 + 8, code_len) +
    wr32(b, 299008 + 12, n_relocs) in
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
   rd32(b, 315392 + 4) != sym_id ||
   rd32(b, 315392 + 8) != code_len ||
   rd32(b, 315392 + 12) != n_relocs) ? 0 : (
    let b1 = memcpy_buf(b, 500000, 315392, 16) in
    let b2 = memcpy_buf(b1, 500000 + 16, 315392 + 48, code_len + n_relocs * 8) in
    let b3 = sha256_raw_hex(b2, 500000, 16 + code_len + n_relocs * 8) in
    ct_eq(b3, 315392 + 16, 1024, 32)
  );

effect(mmap, openat, fstat, close)
fn record_idxr_entry(b:int, tot:int, chunk_sz:int) -> int =
  let eoff = 786432 + 96 + tot * 144 in
  let pay_len = chunk_sz - 48 in
  let poff = rd64(b, 1458248) in
  let sr = stat_nofollow(b, 6144) in
  let m_sec = sr == 0 ? rd64(b, 2048 + 88) : 0 in
  let m_nsec = sr == 0 ? rd64(b, 2048 + 96) : 0 in
  let b1 = memcpy_buf(b, eoff, 1152, 64) in
  let _m = wr64(b1, eoff + 64, m_sec) + wr64(b1, eoff + 72, m_nsec) + wr64(b1, eoff + 80, chunk_sz) +
           wr64(b1, eoff + 88, rd64(b1, 1458208)) + wr64(b1, eoff + 96, rd64(b1, 1458216)) +
           wr64(b1, eoff + 104, rd64(b1, 1458224)) + wr64(b1, eoff + 112, rd64(b1, 1458232)) +
           wr64(b1, eoff + 120, rd64(b1, 1458240)) + wr64(b1, eoff + 128, poff) +
           wr64(b1, eoff + 136, pay_len) + wr64(b1, 1458248, poff + pay_len) in
  _m != 999999999 ? memcpy_buf(b1, 1460000 + poff, 299008 + 48, pay_len) : b1;

effect(mmap)
fn record_reloc_step(b:int, i:int) -> int =
  let src = 299008 + 48 + rd64(b, 216) + i * 8 in
  let roff = rd32(b, src) in
  let tsym = rd32(b, src + 4) in
  let cur = rd64(b, 128) in
  let rt = rd64(b, 168) in
  let dst = 348160 + (rt + i) * 16 in
  let _w = wr64(b, dst, cur + roff) + wr64(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

effect(mmap)
fn copy_reloc_rb_step(b:int, i:int) -> int =
  let src = 315392 + 48 + rd64(b, 216) + i * 8 in
  let roff = rd32(b, src) in
  let tsym = rd32(b, src + 4) in
  let cur = rd64(b, 128) in
  let rt = rd64(b, 168) in
  let dst = 348160 + (rt + i) * 16 in
  let _w = wr64(b, dst, cur + roff) + wr64(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

// Scaled O(1) 1024-slot open-addressing AST-hash table for v2 variable-length index.o32r (up to 512 entries)
// Layout (well above v1 hash table):
//   786432..1114111  : active index.o32r buffer (327,680 B)
//   1114112..1441791 : previous index.o32r snapshot (327,680 B)
//   1441792..1449983 : 1024-slot hash table (u64: idx+1, 0=empty)
//   1449984          : link_old_tot
//   1449992          : link_h
//   1450000          : link_done
//   1450008          : link_ent
effect(mmap)
fn ast_sha_bucket1024(b:int, off:int) -> int =
  ((gb(b, off) * 131) + (gb(b, off + 1) * 31) + (gb(b, off + 2) * 17) + (gb(b, off + 3) * 7) +
   (gb(b, off + 4) * 3) + gb(b, off + 5)) & 1023;

effect(mmap)
fn hashr_ins_probe(b:int, k:int) -> int =
  let done = rd64(b, 1450000) in
  done != 0 ? b : (
    let slot = (rd64(b, 1449992) + k) & 1023 in
    let cur = rd64(b, 1441792 + slot * 8) in
    cur == 0 ? (
      let _w = wr64(b, 1441792 + slot * 8, rd64(b, 1450008) + 1) + wr64(b, 1450000, 1) in
      _w != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn hashr_idx_insert_step(b:int, i:int) -> int =
  let eoff = 1114112 + 96 + i * 144 in
  let sid = rd64(b, eoff + 120) in
  let _se = (sid >= 0 && sid < 1024) ? wr64(b, 1450016 + sid * 8, i + 1) : 0 in
  let h = ast_sha_bucket1024(b, eoff) in
  let _s = _se + wr64(b, 1449992, h) + wr64(b, 1450000, 0) + wr64(b, 1450008, i) in
  _s != 999999999 ? iterate(hashr_ins_probe, 1024, b) : b;

effect(mmap)
fn hashr_find_probe(b:int, k:int) -> int =
  let done = rd64(b, 1450000) in
  done != 0 ? b : (
    let slot = (rd64(b, 1449992) + k) & 1023 in
    let ent = rd64(b, 1441792 + slot * 8) in
    ent == 0 ? (wr64(b, 1450000, 1) != 999999999 ? b : b) : (
      let old_eoff = 1114112 + 96 + (ent - 1) * 144 in
      ct_eq(b, 1152, old_eoff, 64) == 1 ? (
        let _w = wr64(b, 1450008, ent) + wr64(b, 1450000, 1) in
        _w != 999999999 ? b : b
      ) : b
    )
  );

// Verify chunk matches previous index.o32r snapshot via O(1) AST-hash lookup + stat
effect(mmap, openat, fstat, close)
fn try_old_idxr_hit(b:int, chunk_sz:int) -> int =
  let old_tot = rd64(b, 1449984) in
  old_tot <= 0 ? 0 : (
    let h = ast_sha_bucket1024(b, 1152) in
    let _s = wr64(b, 1449992, h) + wr64(b, 1450000, 0) + wr64(b, 1450008, 0) in
    let b0 = _s != 999999999 ? iterate(hashr_find_probe, 1024, b) : b in
    let ent = rd64(b0, 1450008) in
    ent == 0 ? 0 : (
      let old_eoff = 1114112 + 96 + (ent - 1) * 144 in
      let sr = stat_nofollow(b0, 6144) in
      let sz = sr == 0 ? rd64(b0, 2048 + 48) : -1 in
      let m_sec = sr == 0 ? rd64(b0, 2048 + 88) : -1 in
      let m_nsec = sr == 0 ? rd64(b0, 2048 + 96) : -1 in
      (sr == 0 && sz == chunk_sz && sz == rd64(b0, old_eoff + 80) &&
       m_sec == rd64(b0, old_eoff + 64) && m_nsec == rd64(b0, old_eoff + 72)) ? 1 : 0
    )
  );

// Copy relocation entries directly from RAM pack at 315392 + 0 (no 48 B header)
effect(mmap)
fn copy_reloc_pack_step(b:int, i:int) -> int =
  let src = rd64(b, 1458256) + rd64(b, 1458272) + rd64(b, 216) + i * 8 in
  let roff = rd32(b, src) in
  let tsym = rd32(b, src + 4) in
  let cur = rd64(b, 128) in
  let rt = rd64(b, 168) in
  let dst = 348160 + (rt + i) * 16 in
  let _w = wr64(b, dst, cur + roff) + wr64(b, dst + 8, tsym) in
  _w != 999999999 ? b : b;

// Zero-chunk-syscall RAM-pack hit: if (sym_id, path_fv, size, m_sec, m_nsec) matches index.o32r v4
// copy code & relocs directly from in-memory pack (0 chunk openat/stat/read/close, 0 SHA-256).
effect(mmap)
fn try_src_meta_hit(b:int, sym_id:int, code_len:int, n_relocs:int) -> int =
  let old_tot = rd64(b, 1449984) in
  (old_tot <= 0 || sym_id < 0 || sym_id >= 1024) ? 0 : (
    let ent = rd64(b, 1450016 + sym_id * 8) in
    ent == 0 ? 0 : (
      let oe = 1114112 + 96 + (ent - 1) * 144 in
      let chunk_sz = 48 + code_len + n_relocs * 8 in
      let pay_len = code_len + n_relocs * 8 in
      ((rd64(b, 1873728) == 0 || dirty_has_key(b, rd64(b, 1458232)) == 0) &&
       rd64(b, oe + 80) == chunk_sz &&
       rd64(b, oe + 136) == pay_len &&
       rd64(b, oe + 88) == rd64(b, 1458208) &&
       rd64(b, oe + 96) == rd64(b, 1458216) &&
       rd64(b, oe + 104) == rd64(b, 1458224) &&
       rd64(b, oe + 112) == rd64(b, 1458232)) ? (
        let opoff = rd64(b, oe + 128) in
        let src_p = rd64(b, 1458256) + opoff in
        let cur = rd64(b, 128) in
        let tot = rd64(b, 112) in
        let rt = rd64(b, 168) in
        let npoff = rd64(b, 1458248) in
        let b1 = memcpy_buf(b, 73728 + cur, src_p, code_len) in
        let _s = wr64(b1, 331776 + sym_id * 8, cur) + wr64(b1, 339968 + sym_id * 8, 1) +
                 wr64(b1, 216, code_len) + wr64(b1, 1458272, opoff) in
        let b2 = _s != 999999999 ? iterate(copy_reloc_pack_step, n_relocs, b1) : b1 in
        let b3 = memcpy_buf(b2, 1460000 + npoff, src_p, pay_len) in
        let b4 = memcpy_buf(b3, 786432 + 96 + tot * 144, oe, 128) in
        let _u = wr64(b4, 786432 + 96 + tot * 144 + 128, npoff) +
                 wr64(b4, 786432 + 96 + tot * 144 + 136, pay_len) +
                 wr64(b4, 1458248, npoff + pay_len) +
                 wr64(b4, 96, rd64(b4, 96) + 1) + wr64(b4, 112, tot + 1) +
                 wr64(b4, 128, cur + code_len) + wr64(b4, 168, rt + n_relocs) in
        _u != 999999999 ? 1 : 1
      ) : 0
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn link_one_sym(b:int, sym_id:int, code_len:int, n_relocs:int) -> int =
  (sym_id < 0 || sym_id >= 1024 || code_len <= 0 || code_len > 4096 || n_relocs < 0 || n_relocs > 16) ? (
    wr64(b, 120, 44) != 999999999 ? b : b
  ) : try_src_meta_hit(b, sym_id, code_len, n_relocs) == 1 ? b : (
    // Compute content-addressed AST key = sha256(sym_id:u32 || code_len:u32 || n_relocs:u32 || code || relocs)
    let _k = wr32(b, 7168, sym_id) + wr32(b, 7172, code_len) + wr32(b, 7176, n_relocs) in
    let b1 = _k != 999999999 ? b : b in
    let b2 = memcpy_buf(b1, 500000, 7168, 12) in
    let b3 = memcpy_buf(b2, 500000 + 12, 299008 + 48, code_len + n_relocs * 8) in
    let b4 = sha256_raw_hex(b3, 500000, 12 + code_len + n_relocs * 8) in
    let b5 = memcpy_buf(b4, 1152, 1056, 64) in
    let obj_len = rd64(b5, 56) in
    let b6 = build_chunk_path_from(b5, obj_len, 1152) in
    let chunk_sz = 48 + code_len + n_relocs * 8 in
    let rsz = read_nofollow(b6, 6144, 315392, 16384) in
    let cur = rd64(b6, 128) in
    let tot = rd64(b6, 112) in
    let rt = rd64(b6, 168) in
    rsz >= 0 ? (
      let fast_chk = (rsz == chunk_sz && try_old_idxr_hit(b6, chunk_sz) == 1) ? 1 : 0 in
      (fast_chk == 0 && verify_o32v2_chunk(b6, rsz, sym_id, code_len, n_relocs) == 0) ? (
        wr64(b6, 120, 42) != 999999999 ? b6 : b6
      ) : (
        let b7 = memcpy_buf(b6, 73728 + cur, 315392 + 48, code_len) in
        let _s = wr64(b7, 331776 + sym_id * 8, cur) + wr64(b7, 339968 + sym_id * 8, 1) + wr64(b7, 216, code_len) in
        let b8 = _s != 999999999 ? iterate(copy_reloc_rb_step, n_relocs, b7) : b7 in
        let b8p = memcpy_buf(b8, 299008 + 48, 315392 + 48, chunk_sz - 48) in
        let b9 = record_idxr_entry(b8p, tot, chunk_sz) in
        let _u = wr64(b9, 96, rd64(b9, 96) + 1) + wr64(b9, 112, tot + 1) +
                 wr64(b9, 128, cur + code_len) + wr64(b9, 168, rt + n_relocs) in
        _u != 999999999 ? b9 : b9
      )
    ) : (
      let b7 = seal_o32v2_chunk(b6, sym_id, code_len, n_relocs) in
      let wrc = write_nofollow(b7, 6144, 299008, chunk_sz, 420) in
      wrc < 0 ? (wr64(b7, 120, 43) != 999999999 ? b7 : b7) : (
        let b8 = memcpy_buf(b7, 73728 + cur, 299008 + 48, code_len) in
        let _s = wr64(b8, 331776 + sym_id * 8, cur) + wr64(b8, 339968 + sym_id * 8, 1) + wr64(b8, 216, code_len) in
        let b9 = _s != 999999999 ? iterate(record_reloc_step, n_relocs, b8) : b8 in
        let b10 = record_idxr_entry(b9, tot, chunk_sz) in
        let _u = wr64(b10, 104, rd64(b10, 104) + 1) + wr64(b10, 112, tot + 1) +
                 wr64(b10, 128, cur + code_len) + wr64(b10, 168, rt + n_relocs) in
        _u != 999999999 ? b10 : b10
      )
    )
  );

// Fast 16-hex FNV-1a digest writer (used on warm link fast path; full SHA-256 stays in cold & link-verify)
effect(mmap)
fn fnv64_hex_step(b:int, i:int) -> int =
  let v = rd64(b, 1874304) in
  let sh = (15 - i) * 4 in
  let nib = (v >> sh) & 15 in
  sb(b, 1056 + i, hex_char(nib)) != 999999999 ? b : b;

effect(mmap)
fn fnv64_raw_hex(b:int, src_off:int, len:int) -> int =
  let h = fnv64_buf(b, src_off, len) in
  let _s = wr64(b, 1874304, h) +
    sb(b, 1056 + 16, 0) in
  let b1 = _s != 999999999 ? iterate(fnv64_hex_step, 16, b) : b in
  b1;

effect(mmap)
fn dirty_bucket(k:int) -> int =
  let h = (k ^ (k >> 32)) * 11400714819323198485 in
  (h >> 54) & 1023;

effect(mmap)
fn dirty_ins_step(b:int, step:int) -> int =
  rd64(b, 1874800) != 0 ? b : (
    let k = rd64(b, 1874808) in
    let slot = (dirty_bucket(k) + step) & 1023 in
    let cur = rd64(b, 1865536 + slot * 8) in
    (cur == 0 || cur == k) ? (
      let _w = wr64(b, 1865536 + slot * 8, k) +
               wr64(b, 1874800, 1) +
               (cur == 0 ? wr64(b, 1874280, rd64(b, 1874280) + 1) : 0) in
      _w != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn dirty_ins_probe(b:int, k:int, _step:int) -> int =
  let s0 = dirty_bucket(k) in
  let c0 = rd64(b, 1865536 + s0 * 8) in
  (c0 == 0 || c0 == k) ? (
    let _w = wr64(b, 1865536 + s0 * 8, k) +
             (c0 == 0 ? wr64(b, 1874280, rd64(b, 1874280) + 1) : 0) in
    _w != 999999999 ? b : b
  ) : (
    let _s = wr64(b, 1874800, 0) + wr64(b, 1874808, k) in
    _s != 999999999 ? iterate(dirty_ins_step, 32, b) : b
  );

effect(mmap)
fn dirty_has_step(b:int, step:int) -> int =
  rd64(b, 1874272) != 0 ? b : (
    let k = rd64(b, 1874808) in
    let slot = (dirty_bucket(k) + step) & 1023 in
    let cur = rd64(b, 1865536 + slot * 8) in
    cur == 0 ? (wr64(b, 1874272, 2) != 999999999 ? b : b) :
    (cur == k ? (wr64(b, 1874272, 1) != 999999999 ? b : b) : b)
  );

effect(mmap)
fn dirty_has_key(b:int, path_fv:int) -> int =
  rd64(b, 1874280) == 0 ? 0 : (
    let k = path_fv == 0 ? 1 : path_fv in
    let s0 = dirty_bucket(k) in
    let c0 = rd64(b, 1865536 + s0 * 8) in
    c0 == 0 ? 0 : (c0 == k ? 1 : (
      let _s = wr64(b, 1874272, 0) + wr64(b, 1874808, k) in
      let b1 = _s != 999999999 ? iterate(dirty_has_step, 16, b) : b in
      rd64(b1, 1874272) == 1 ? 1 : 0
    ))
  );

effect(mmap)
fn dirty_skip_ws(b:int, _i:int) -> int =
  let pos = rd64(b, 1873744) in
  let lim = rd64(b, 1873736) in
  pos >= lim ? b : (
    let ch = gb(b, 1800000 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (
      wr64(b, 1873744, pos + 1) != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn dirty_read_tok(b:int, _i:int) -> int =
  let pos = rd64(b, 1873744) in
  let lim = rd64(b, 1873736) in
  let tlen = rd64(b, 1873752) in
  (pos >= lim || tlen >= 480) ? b : (
    let ch = gb(b, 1800000 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? b : (
      let _w = sb(b, 1873760 + tlen, ch) +
               wr64(b, 1873752, tlen + 1) +
               wr64(b, 1873744, pos + 1) in
      _w != 999999999 ? b : b
    )
  );

effect(mmap)
fn dirty_line_step(b:int, _i:int) -> int =
  let b1 = iterate(dirty_skip_ws, 16, b) in
  let pos = rd64(b1, 1873744) in
  let lim = rd64(b1, 1873736) in
  pos >= lim ? b1 : (
    let _rst = wr64(b1, 1873752, 0) in
    let b2 = _rst != 999999999 ? iterate(dirty_read_tok, 480, b1) : b1 in
    let tlen = rd64(b2, 1873752) in
    tlen <= 0 ? b2 : (
      let fv = fnv64_buf(b2, 1873760, tlen) in
      let k = fv == 0 ? 1 : fv in
      dirty_ins_probe(b2, k, 0)
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn link_line_step(b:int, _i:int) -> int =
  rd64(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = rd64(b1, 64) in
    let mlen = rd64(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = wr64(b1, 72, 0) + wr64(b1, 80, 0) + wr64(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _svs = wr64(b2, 224, rd64(b2, 72)) in
      let d1 = rd64(b2, 80) in
      d1 == 0 ? (wr64(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
        let b4 = read_sec_path(b3) in
        let plen = rd64(b4, 184) in
        plen <= 0 ? (wr64(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let _pfv_q = fnv64_buf(b4, 294912, plen) in
          let _sid_q = rd64(b4, 224) in
          let _ent_q = (rd64(b4, 1449984) > 0 && _sid_q >= 0 && _sid_q < 1024) ? rd64(b4, 1450016 + _sid_q * 8) : 0 in
          let _oe_q = _ent_q > 0 ? (1114112 + 96 + (_ent_q - 1) * 144) : 0 in
          let _dirty_on = rd64(b4, 1873728) in
          let _is_dirty = _dirty_on == 1 ? dirty_has_key(b4, _pfv_q) : 1 in
          let _skip_stat = (_dirty_on == 1 && _is_dirty == 0 && _ent_q > 0 && rd64(b4, _oe_q + 112) == _pfv_q) ? 1 : 0 in
          let ssr = _skip_stat == 1 ? 0 : stat_nofollow(b4, 294912) in
          let _sm = _skip_stat == 1 ? (
            wr64(b4, 1458208, rd64(b4, _oe_q + 88)) +
            wr64(b4, 1458216, rd64(b4, _oe_q + 96)) +
            wr64(b4, 1458224, rd64(b4, _oe_q + 104)) +
            wr64(b4, 1458232, _pfv_q) +
            wr64(b4, 1458240, _sid_q)
          ) : ((ssr == 0 && (_dirty_on == 0 || _is_dirty == 0)) ? (
            wr64(b4, 1458208, rd64(b4, 2048 + 88)) +
            wr64(b4, 1458216, rd64(b4, 2048 + 96)) +
            wr64(b4, 1458224, rd64(b4, 2048 + 48)) +
            wr64(b4, 1458232, _pfv_q) +
            wr64(b4, 1458240, _sid_q)
          ) : (wr64(b4, 1458208, -1) + wr64(b4, 1458216, -1) + wr64(b4, 1458224, -1) +
               wr64(b4, 1458232, _pfv_q) + wr64(b4, 1458240, _sid_q))) in
          let _src_same = (_sm != 999999999 && ssr == 0 && _ent_q > 0 &&
            (_skip_stat == 1 || (
              (_dirty_on == 0 || _is_dirty == 0) &&
              rd64(b4, _oe_q + 88) == rd64(b4, 1458208) &&
              rd64(b4, _oe_q + 96) == rd64(b4, 1458216) &&
              rd64(b4, _oe_q + 104) == rd64(b4, 1458224) &&
              rd64(b4, _oe_q + 112) == _pfv_q))) ? 1 : 0 in
          let code_len = _src_same == 1 ? rd64(b4, 1458224) :
                         (_sm != 999999999 ? read_nofollow(b4, 294912, 299008 + 48, 4096) : -1) in
          let _upd_sm = (_src_same == 0 && ssr == 0 && code_len > 0) ? (
            wr64(b4, 1458208, rd64(b4, 2048 + 88)) +
            wr64(b4, 1458216, rd64(b4, 2048 + 96)) +
            wr64(b4, 1458224, code_len)
          ) : 0 in
          let code_len = _upd_sm != 999999999 ? code_len : -1 in
          code_len <= 0 ? (wr64(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let _svc = wr64(b4, 240, code_len) in
            let b5 = _svc != 999999999 ? iterate(skip_ws_step, 16, b4) : b4 in
            let _p2 = wr64(b5, 72, 0) + wr64(b5, 80, 0) + wr64(b5, 88, 0) in
            let b6 = _p2 != 999999999 ? iterate(parse_num_step, 20, b5) : b5 in
            let _svn = wr64(b6, 232, rd64(b6, 72)) in
            let n_relocs = rd64(b6, 72) in
            let d2 = rd64(b6, 80) in
            d2 == 0 ? (wr64(b6, 120, 44) != 999999999 ? b6 : b6) : (
              let _rp = _svn + wr64(b6, 192, n_relocs) + wr64(b6, 200, 0) + wr64(b6, 208, 299008 + 48 + code_len) in
              let b7 = _rp != 999999999 ? iterate(parse_reloc_pair_step, 16, b6) : b6 in
              rd64(b7, 120) != 0 ? b7 : link_one_sym(b7, rd64(b7, 224), rd64(b7, 240), rd64(b7, 232))
            )
          )
        )
      )
    )
  );

// Pass 2: patch every CALL/JMP rel32 relocation
effect(mmap)
fn patch_reloc_step(b:int, i:int) -> int =
  rd64(b, 120) != 0 ? b : (
    let ro = 348160 + i * 16 in
    let poff = rd64(b, ro) in
    let tsym = rd64(b, ro + 8) in
    (tsym < 0 || tsym >= 1024 || rd64(b, 339968 + tsym * 8) == 0) ? (
      wr64(b, 120, 45) != 999999999 ? b : b
    ) : (
      let tgt_off = rd64(b, 331776 + tsym * 8) in
      let rel32 = tgt_off - (poff + 4) in
      wr32(b, 73728 + poff, rel32) != 999999999 ? b : b
    )
  );

effect(mmap, openat, fstat, close)
fn fast_link_entry_step(b:int, i:int) -> int =
  rd64(b, 152) == 0 ? b : (
    let obj_len = rd64(b, 56) in
    let eoff = 786432 + 96 + i * 144 in
    let b1 = build_chunk_path_from(b, obj_len, eoff) in
    let sr = stat_nofollow(b1, 6144) in
    let sz = sr == 0 ? rd64(b1, 2048 + 48) : -1 in
    let m_sec = sr == 0 ? rd64(b1, 2048 + 88) : -1 in
    let m_nsec = sr == 0 ? rd64(b1, 2048 + 96) : -1 in
    (sr == 0 && sz == rd64(b1, eoff + 80) && m_sec == rd64(b1, eoff + 64) && m_nsec == rd64(b1, eoff + 72)) ? b1 : (
      wr64(b1, 152, 0) != 999999999 ? b1 : b1
    )
  );

effect(mmap, write, clock_gettime)
fn print_link_summary(b:int, hits:int, misses:int, tot:int, relocs:int, fast:int, sha_off:int, t0:int) -> int =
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
  let _sl = gb(b, sha_off + 16) == 0 ? 16 : 64 in
  let _w11 = _w10 != 999999999 ? sys_write(1, b + sha_off, _sl) : 0 in
  let _w12 = _w11 != 999999999 ? sys_write(1, " relink_us=", 11) : 0 in
  let _w13 = _w12 != 999999999 ? write_u64_dec(b, dt) : 0 in
  let _w14 = _w13 != 999999999 ? sys_write(1, "\n", 1) : 0 in
  _w14 != 999999999 ? 0 : 0;

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit_group)
fn cmd_link_full(b:int, mlen:int, obj_len:int, mfv:int, t0:int) -> int =
  let bz = zero_buf(b, 339968, 8192) in
  let _init =
    wr64(bz, 48, mlen) + wr64(bz, 56, obj_len) + wr64(bz, 64, 0) +
    wr64(bz, 96, 0) + wr64(bz, 104, 0) + wr64(bz, 112, 0) +
    wr64(bz, 120, 0) + wr64(bz, 128, 139) + wr64(bz, 168, 1) + wr64(bz, 1458248, 0) in
  // Reserve reloc 0 for _start call sym_off[0] at offset 121 (E8 at 120)
  let _stub =
    sb(bz, 73728 + 120, 232) +
    wr32(bz, 73728 + 121, 0) +
    sb(bz, 73728 + 125, 72) + sb(bz, 73728 + 126, 137) + sb(bz, 73728 + 127, 199) +
    sb(bz, 73728 + 128, 72) + sb(bz, 73728 + 129, 131) + sb(bz, 73728 + 130, 231) +
    sb(bz, 73728 + 131, 127) +
    sb(bz, 73728 + 132, 184) + sb(bz, 73728 + 133, 231) + sb(bz, 73728 + 134, 0) +
    sb(bz, 73728 + 135, 0) + sb(bz, 73728 + 136, 0) +
    sb(bz, 73728 + 137, 15) + sb(bz, 73728 + 138, 5) +
    wr64(bz, 348160, 121) + wr64(bz, 348168, 0) in
  let b2 = (_init + _stub) != 999999999 ? iterate(link_line_step, 512, bz) : bz in
  let err1 = rd64(b2, 120) in
  err1 != 0 ? (
    let _w = err1 == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                          sys_write(1, "O32_CACHE_ERR=LINK_FAIL\n", 24) in
    _w != 999999999 ? err1 : err1
  ) : (
    let reloc_cnt = rd64(b2, 168) in
    let b3 = iterate(patch_reloc_step, reloc_cnt, b2) in
    let err2 = rd64(b3, 120) in
    err2 != 0 ? (
      let _w = sys_write(1, "O32_CACHE_ERR=UNRESOLVED_SYM\n", 29) in
      _w != 999999999 ? err2 : err2
    ) : (
      let total_sz = rd64(b3, 128) in
      let tot = rd64(b3, 112) in
      let _use_fast = (rd64(b3, 136) == 0 && rd64(b3, 1874288) == 1) ? 1 : 0 in
      let _misses = rd64(b3, 104) in
      let _old_cnt = rd64(b3, 1449984) in
      let _skip_wr = (_use_fast == 1 && rd64(b3, 1873728) == 1 && _misses == 0 && tot == _old_cnt) ? 1 : 0 in
      let b4 = emit_elf64_header(b3, total_sz) in
      let b5 = _use_fast == 1 ? fnv64_raw_hex(b4, 73728, total_sz) : sha256_raw_hex(b4, 73728, total_sz) in
      let wrc = _skip_wr == 1 ? 0 : write_nofollow(b5, 5632, 73728, total_sz, 493) in
      wrc < 0 ? (
        let _w = sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
        _w != 999999999 ? 3 : 3
      ) : (
        let _iw = _skip_wr == 1 ? 0 : (
          let pack_sz = rd64(b5, 1458248) in
          let pack_fv = fnv64_buf(b5, 1460000, pack_sz) in
          let _ih =
            sb(b5, 786432 + 0, 71) + sb(b5, 786432 + 1, 82) +
            sb(b5, 786432 + 2, 51) + sb(b5, 786432 + 3, 50) +
            wr32(b5, 786432 + 4, 4) +
            wr32(b5, 786432 + 8, tot) +
            wr32(b5, 786432 + 12, mlen) +
            wr64(b5, 786432 + 16, pack_fv) +
            wr32(b5, 786432 + 24, pack_sz) +
            wr32(b5, 786432 + 28, reloc_cnt) in
          let b6 = _ih != 999999999 ? memcpy_buf(b5, 786432 + 32, 1056, 64) : b5 in
          let b7 = memcpy_buf(b6, 786432 + 96 + tot * 144, 1460000, pack_sz) in
          write_nofollow(b7, 495616, 786432, 96 + tot * 144 + pack_sz, 420)
        ) in
        _iw != 999999999 ? print_link_summary(b5, rd64(b5, 96), _misses, tot, reloc_cnt, _skip_wr, 1056, t0) : 0
      )
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit_group)
fn cmd_link(b:int, force_verify:int) -> int =
  let t0 = now_us(b) in
  let bt = t0 != 999999999 ? b : b in
  let _st0 = wr64(bt, 160, t0) + wr64(bt, 136, force_verify) in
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
    let _w = sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let mfv = fnv64_buf(b2, 8192, mlen) in
    let _ms = wr64(b2, 48, mlen) + wr64(b2, 56, obj_len) + wr64(b2, 144, mfv) in
    let b3 = _ms != 999999999 ? b2 : b2 in
    let _rst = wr64(b3, 1449984, 0) in
    let b3r = _rst != 999999999 ? b3 : b3 in
    let isz = force_verify != 0 ? -1 : read_nofollow(b3r, 495616, 786432, 320000) in
    let prev_ok = (isz >= 96 &&
      gb(b3r, 786432) == 71 && gb(b3r, 786432 + 1) == 82 &&
      gb(b3r, 786432 + 2) == 51 && gb(b3r, 786432 + 3) == 50 &&
      rd32(b3r, 786432 + 4) == 4 &&
      rd32(b3r, 786432 + 8) >= 0 && rd32(b3r, 786432 + 8) <= 512 &&
      rd32(b3r, 786432 + 24) >= 0 &&
      isz == 96 + rd32(b3r, 786432 + 8) * 144 + rd32(b3r, 786432 + 24) &&
      fnv64_buf(b3r, 786432 + 96 + rd32(b3r, 786432 + 8) * 144, rd32(b3r, 786432 + 24)) == rd64(b3r, 786432 + 16)) ? 1 : 0 in
    let b3s = prev_ok == 1 ? memcpy_buf(b3r, 1114112, 786432, isz) : b3r in
    let old_cnt = prev_ok == 1 ? rd32(b3s, 786432 + 8) : 0 in
    let _ot = wr64(b3s, 1449984, old_cnt) + wr64(b3s, 1458256, 1114112 + 96 + old_cnt * 144) + wr64(b3s, 1874288, prev_ok) in
    let b3z0 = (_ot != 999999999 && old_cnt > 0) ? zero_buf(b3s, 1441792, 8192) : b3s in
    let b3z = old_cnt > 0 ? zero_buf(b3z0, 1450016, 8192) : b3z0 in
    let b3 = old_cnt > 0 ? iterate(hashr_idx_insert_step, old_cnt, b3z) : b3z in
    (0 == 1) ? (
      let tot = rd32(b3, 786432 + 8) in
      let total_sz = rd32(b3, 786432 + 24) in
      let reloc_cnt = rd32(b3, 786432 + 28) in
      (tot >= 0 && tot <= 512 && total_sz > 0 && isz == 96 + tot * 144 + total_sz) ? (
        let _fo = wr64(b3, 152, 1) in
        let b4 = _fo != 999999999 ? iterate(fast_link_entry_step, tot, b3) : b3 in
        rd64(b4, 152) == 1 ? (
          let elf_off = 786432 + 96 + tot * 144 in
          let wrc = write_nofollow(b4, 5632, elf_off, total_sz, 493) in
          wrc < 0 ? (
            let _w = sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            _w != 999999999 ? 3 : 3
          ) : print_link_summary(b4, tot, 0, tot, reloc_cnt, 1, 786432 + 32, rd64(b4, 160))
        ) : cmd_link_full(b4, mlen, obj_len, mfv, rd64(b4, 160))
      ) : cmd_link_full(b3, mlen, obj_len, mfv, rd64(b3, 160))
    ) : cmd_link_full(b3, mlen, obj_len, mfv, rd64(b3, 160))
  );

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit_group)
fn main() -> int =
  let b0 = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  (argc != 5 && argc != 6) ? (
    let _w = sys_write(1, "O32_CACHE_USAGE build|verify|link|link-verify <cache_dir> <manifest> <out_elf> [changed_list]\n", 94) in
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
    (is_b == 1 || is_v == 1 || is_l == 1 || is_lv == 1) ? (
      let b2 = copy_argv_z(b1, 2, 4096, 480) in
      let b3 = copy_argv_z(b2, 3, 5120, 480) in
      let b4 = copy_argv_z(b3, 4, 5632, 480) in
      let b5 = (argc == 6 && is_l == 1) ? (
        let bt = copy_argv_z(b4, 5, 1874312, 480) in
        let dlen = read_nofollow(bt, 1874312, 1800000, 65000) in
        dlen < 0 ? (wr64(bt, 1873728, 0) != 999999999 ? bt : bt) : (
          let bz = dlen > 0 ? zero_buf(bt, 1865536, 8192) : bt in
          let _di = wr64(bz, 1873728, 1) + wr64(bz, 1873736, dlen) +
                    wr64(bz, 1873744, 0) + wr64(bz, 1874280, 0) in
          let bdl = (_di != 999999999 && dlen > 0) ? iterate(dirty_line_step, 512, bz) : bz in
          bdl
        )
      ) : (wr64(b4, 1873728, 0) != 999999999 ? b4 : b4) in
      (is_l == 1 || is_lv == 1) ? sys_exit(cmd_link(b5, is_lv)) : sys_exit(cmd_build(b5, is_v))
    ) : (
      let _w = sys_write(1, "O32_CACHE_ERR=BAD_CMD\n", 22) in
      sys_exit(_w != 999999999 ? 2 : 2)
    )
  );
