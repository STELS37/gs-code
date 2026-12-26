// tools/gs-gso-linker/gs_chunk_cache.gs — Pure-GS zero-libc .o32 Chunk Cache & Incremental ELF64 Relinker
// Contour 2: <cache_dir>/obj/<ast_sha256>.o32 with fail-closed SHA-256 tamper verification.
// Zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc, static ELF64 output.

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

// Memory layout in 16 MB mmap arena (b):
//   0..255      : scalar scratch & loop params
//   256..319    : sha256 h[0..7] (u64 each)
//   320..383    : sha256 working a..h (u64 each)
//   384..511    : sha256 params (off, len, nblocks)
//   512..1023   : sha256 w[0..63] (u64 each)
//   1024..1055  : sha256 raw digest (32 bytes)
//   1056..1119  : sha256 hex digest (64 bytes)
//   1120..1183  : temp digest / ast digest (32 bytes @1120, 64 hex @1152)
//   2048..2239  : fstat buf (192 bytes)
//   2240..2255  : clock_gettime timespec (16 bytes)
//   2272..2335  : decimal scratch
//   2336..2431  : .o32 chunk scratch (96 bytes)
//   2432..2527  : .o32 readback scratch (96 bytes)
//   4096..4607  : cache_dir string (null-term)
//   4608..5119  : obj_dir string (<cache_dir>/obj)
//   5120..5631  : manifest_path string
//   5632..6143  : out_elf string
//   6144..7167  : chunk_path scratch (<cache_dir>/obj/<64hex>.o32)
//   7168..7423  : canonical sym hash input scratch
//   8192..73727 : manifest file buffer (64 KB)
//   73728..139263 : linked ELF64 output buffer (64 KB)

effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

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

effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  let src = rd64(b, 8) in
  let _w = sb(b, dst + i, gb(b, src + i)) in
  _w != 999999999 ? b : b;

effect(mmap)
fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  let _p = wr64(b, 0, dst) + wr64(b, 8, src) in
  _p != 999999999 ? iterate(memcpy_step, n, b) : b;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  sb(b, dst + i, 0) != 999999999 ? b : b;

effect(mmap)
fn zero_buf(b:int, dst:int, n:int) -> int =
  let _p = wr64(b, 0, dst) in
  _p != 999999999 ? iterate(zero_step, n, b) : b;

effect(mmap)
fn xor_eq_step(acc:int, i:int, b:int) -> int =
  let a = rd64(b, 0) in
  let c = rd64(b, 8) in
  acc | (gb(b, a + i) ^ gb(b, c + i));

effect(mmap)
fn ct_eq(b:int, a:int, c:int, n:int) -> int =
  let _p = wr64(b, 0, a) + wr64(b, 8, c) in
  let diff = _p != 999999999 ? iterate(xor_eq_step, n, 0, b) : 1 in
  diff == 0 ? 1 : 0;

// SHA-256 (block buffer at 139264+, up to 128 KB padded copy)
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

// Path builder: <obj_dir>/<64hex>.o32 -> written at 6144
effect(mmap)
fn build_chunk_path(b:int, obj_len:int) -> int =
  let b1 = memcpy_buf(b, 6144, 4608, obj_len) in
  let _sl = sb(b1, 6144 + obj_len, 47) in
  let b2 = _sl != 999999999 ? memcpy_buf(b1, 6144 + obj_len + 1, 1152, 64) : b1 in
  let o = obj_len + 65 in
  let _ext =
    sb(b2, 6144 + o + 0, 46) + sb(b2, 6144 + o + 1, 111) +
    sb(b2, 6144 + o + 2, 51) + sb(b2, 6144 + o + 3, 50) +
    sb(b2, 6144 + o + 4, 0) in
  _ext != 999999999 ? b2 : b2;

// Read whole file with O_RDONLY | O_NOFOLLOW (131072) into dst_off, returning bytes or <0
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

// Write whole buffer with O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW (131649)
effect(mmap, openat, write, close)
fn write_nofollow(b:int, path_off:int, src_off:int, len:int, mode:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131649, mode) in
  fd < 0 ? -1 : (
    let n = sys_write(fd, b + src_off, len) in
    let _c = n != 999999999 ? sys_close(fd) : 0 in
    (_c != 999999999 && n == len) ? 0 : -2
  );

// Build 96-byte .o32 chunk at offset 2336 for (sym_id, val_u64) with ast_sha256 already at 1120
effect(mmap)
fn emit_o32_chunk(b:int, sym_id:int, val:int) -> int =
  let _h =
    sb(b, 2336 + 0, 71) + sb(b, 2336 + 1, 79) + sb(b, 2336 + 2, 51) + sb(b, 2336 + 3, 50) +
    wr32(b, 2336 + 4, 1) +
    wr32(b, 2336 + 8, sym_id) +
    wr32(b, 2336 + 12, 16) in
  let b1 = _h != 999999999 ? memcpy_buf(b, 2336 + 16, 1120, 32) : b in
  // x86-64 payload (16 bytes): movabs rax, imm64; add rbx, rax; nop; nop; nop
  let _code =
    sb(b1, 2336 + 48, 72) + sb(b1, 2336 + 49, 184) +
    wr64(b1, 2336 + 50, val) +
    sb(b1, 2336 + 58, 72) + sb(b1, 2336 + 59, 1) + sb(b1, 2336 + 60, 195) +
    sb(b1, 2336 + 61, 144) + sb(b1, 2336 + 62, 144) + sb(b1, 2336 + 63, 144) in
  let b2 = _code != 999999999 ? sha256_raw_hex(b1, 2336, 64) : b1 in
  memcpy_buf(b2, 2336 + 64, 1024, 32);

// Verify 96-byte .o32 chunk at offset 2432 against sym_id and ast_sha256 at 1120
// Returns 1 if valid, 0 if tampered/corrupt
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

// Emit canonical symbol hash input: "GS-O32-V1:" (10 bytes) + sym_id (8 LE) + val (8 LE) = 26 bytes @ 7168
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

// Parse unsigned decimal integer starting at 8192 + pos, stopping at non-digit
// Stores new pos in rd64(b, 64), parsed value in rd64(b, 72), digit count in rd64(b, 80)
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
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (wr64(b, 64, pos + 1) != 999999999 ? b : b) : b
  );

// Process one symbol line from manifest.
// State slots:
//   48  = mlen
//   56  = obj_len
//   64  = manifest pos
//   96  = hits
//   104 = misses
//   112 = total symbols emitted
//   120 = error code (0=ok, 42=TAMPER, 43=IO)
//   128 = code_cursor inside ELF64 buffer (starts at 120 + 7 = 127)
effect(mmap, openat, fstat, read, write, close)
fn process_sym(b:int, sym_id:int, val:int) -> int =
  let b5 = compute_sym_ast_sha(b, sym_id, val) in
  let obj_len = rd64(b5, 56) in
  let b6 = build_chunk_path(b5, obj_len) in
  let rsz = read_nofollow(b6, 6144, 2432, 96) in
  let cur = rd64(b6, 128) in
  let tot = rd64(b6, 112) in
  rsz >= 0 ? (
    (rsz != 96 || verify_o32_chunk(b6, sym_id) == 0) ? (
      wr64(b6, 120, 42) != 999999999 ? b6 : b6
    ) : (
      let b7 = memcpy_buf(b6, 73728 + cur, 2432 + 48, 16) in
      let _u = wr64(b7, 96, rd64(b7, 96) + 1) + wr64(b7, 112, tot + 1) + wr64(b7, 128, cur + 16) in
      _u != 999999999 ? b7 : b7
    )
  ) : (
    let b7 = emit_o32_chunk(b6, sym_id, val) in
    let wrc = write_nofollow(b7, 6144, 2336, 96, 420) in
    wrc < 0 ? (wr64(b7, 120, 43) != 999999999 ? b7 : b7) : (
      let b8 = memcpy_buf(b7, 73728 + cur, 2336 + 48, 16) in
      let _u = wr64(b8, 104, rd64(b8, 104) + 1) + wr64(b8, 112, tot + 1) + wr64(b8, 128, cur + 16) in
      _u != 999999999 ? b8 : b8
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

// Write minimal static x86-64 ELF64 header (64 bytes) + 1 PT_LOAD (56 bytes) = 120 bytes @ 73728
effect(mmap)
fn emit_elf64_header(b:int, total_sz:int) -> int =
  let b1 = zero_buf(b, 73728, 120) in
  let _e =
    sb(b1, 73728 + 0, 127) + sb(b1, 73728 + 1, 69) + sb(b1, 73728 + 2, 76) + sb(b1, 73728 + 3, 70) +
    sb(b1, 73728 + 4, 2) + sb(b1, 73728 + 5, 1) + sb(b1, 73728 + 6, 1) +
    wr16(b1, 73728 + 16, 2) +        // ET_EXEC
    wr16(b1, 73728 + 18, 62) +       // EM_X86_64
    wr32(b1, 73728 + 20, 1) +        // EV_CURRENT
    wr64(b1, 73728 + 24, 4194424) +  // e_entry = 0x400078 (0x400000 + 120)
    wr64(b1, 73728 + 32, 64) +       // e_phoff = 64
    wr16(b1, 73728 + 52, 64) +       // e_ehsize = 64
    wr16(b1, 73728 + 54, 56) +       // e_phentsize = 56
    wr16(b1, 73728 + 56, 1) +        // e_phnum = 1
    // Program header PT_LOAD (R E)
    wr32(b1, 73728 + 64, 1) +        // p_type = PT_LOAD
    wr32(b1, 73728 + 68, 5) +        // p_flags = PF_R | PF_X
    wr64(b1, 73728 + 72, 0) +        // p_offset = 0
    wr64(b1, 73728 + 80, 4194304) +  // p_vaddr = 0x400000
    wr64(b1, 73728 + 88, 4194304) +  // p_paddr = 0x400000
    wr64(b1, 73728 + 96, total_sz) + // p_filesz
    wr64(b1, 73728 + 104, total_sz) +// p_memsz
    wr64(b1, 73728 + 112, 4096) in   // p_align
  _e != 999999999 ? b1 : b1;

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit)
fn cmd_build(b:int) -> int =
  let t0 = now_us(b) in
  let cdir_len = cstrlen(b, 4096, 480) in
  let _mk1 = sys_mkdir(b + 4096, 493) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _ob != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let obj_len = cdir_len + 4 in
  let mlen = read_nofollow(b1, 5120, 8192, 65000) in
  (_mk1 < -17 || _mk2 < -17 || mlen <= 0) ? (
    let _w = sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let _init =
      wr64(b1, 48, mlen) + wr64(b1, 56, obj_len) + wr64(b1, 64, 0) +
      wr64(b1, 96, 0) + wr64(b1, 104, 0) + wr64(b1, 112, 0) +
      wr64(b1, 120, 0) + wr64(b1, 128, 127) in
    // Prologue at 73728 + 120 (7 bytes): xor rbx, rbx; nop*4
    let _pro =
      sb(b1, 73728 + 120, 72) + sb(b1, 73728 + 121, 49) + sb(b1, 73728 + 122, 219) +
      sb(b1, 73728 + 123, 144) + sb(b1, 73728 + 124, 144) + sb(b1, 73728 + 125, 144) +
      sb(b1, 73728 + 126, 144) in
    let b2 = (_init + _pro) != 999999999 ? iterate(sym_line_step, 128, b1) : b1 in
    let err = rd64(b2, 120) in
    err != 0 ? (
      let _w = err == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                           sys_write(1, "O32_CACHE_ERR=BUILD_FAIL\n", 25) in
      _w != 999999999 ? err : err
    ) : (
      let cur = rd64(b2, 128) in
      // Epilogue (14 bytes): mov rdi, rbx; and rdi, 0x7f; mov eax, 231; syscall
      let _epi =
        sb(b2, 73728 + cur + 0, 72) + sb(b2, 73728 + cur + 1, 137) + sb(b2, 73728 + cur + 2, 223) +
        sb(b2, 73728 + cur + 3, 72) + sb(b2, 73728 + cur + 4, 131) + sb(b2, 73728 + cur + 5, 231) +
        sb(b2, 73728 + cur + 6, 127) +
        sb(b2, 73728 + cur + 7, 184) + sb(b2, 73728 + cur + 8, 231) + sb(b2, 73728 + cur + 9, 0) +
        sb(b2, 73728 + cur + 10, 0) + sb(b2, 73728 + cur + 11, 0) +
        sb(b2, 73728 + cur + 12, 15) + sb(b2, 73728 + cur + 13, 5) in
      let total_sz = cur + 14 in
      let b3 = _epi != 999999999 ? emit_elf64_header(b2, total_sz) : b2 in
      let b4 = sha256_raw_hex(b3, 73728, total_sz) in
      let wrc = write_nofollow(b4, 5632, 73728, total_sz, 493) in
      wrc < 0 ? (
        let _w = sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
        _w != 999999999 ? 3 : 3
      ) : (
        let t1 = now_us(b4) in
        let dt = t1 - t0 in
        let hits = rd64(b4, 96) in
        let misses = rd64(b4, 104) in
        let tot = rd64(b4, 112) in
        let _w0 = sys_write(1, "O32_CACHE_BUILD hits=", 21) in
        let _w1 = _w0 != 999999999 ? write_u64_dec(b4, hits) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(1, " misses=", 8) : 0 in
        let _w3 = _w2 != 999999999 ? write_u64_dec(b4, misses) : 0 in
        let _w4 = _w3 != 999999999 ? sys_write(1, " total=", 7) : 0 in
        let _w5 = _w4 != 999999999 ? write_u64_dec(b4, tot) : 0 in
        let _w6 = _w5 != 999999999 ? sys_write(1, " out_sha=", 9) : 0 in
        let _w7 = _w6 != 999999999 ? sys_write(1, b4 + 1056, 64) : 0 in
        let _w8 = _w7 != 999999999 ? sys_write(1, " relink_us=", 11) : 0 in
        let _w9 = _w8 != 999999999 ? write_u64_dec(b4, dt) : 0 in
        let _w10 = _w9 != 999999999 ? sys_write(1, "\n", 1) : 0 in
        _w10 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(1048576) in
  let argc = cli_argc() in
  argc != 5 ? (
    let _w = sys_write(1, "O32_CACHE_USAGE build <cache_dir> <manifest> <out_elf>\n", 55) in
    sys_exit(_w != 999999999 ? 2 : 2)
  ) : (
    let b1 = copy_argv_z(b0, 1, 2560, 32) in
    (gb(b1, 2560) == 98 && gb(b1, 2561) == 117 && gb(b1, 2562) == 105 &&
     gb(b1, 2563) == 108 && gb(b1, 2564) == 100 && gb(b1, 2565) == 0) ? (
      let b2 = copy_argv_z(b1, 2, 4096, 480) in
      let b3 = copy_argv_z(b2, 3, 5120, 480) in
      let b4 = copy_argv_z(b3, 4, 5632, 480) in
      sys_exit(cmd_build(b4))
    ) : (
      let _w = sys_write(1, "O32_CACHE_ERR=BAD_CMD\n", 22) in
      sys_exit(_w != 999999999 ? 2 : 2)
    )
  );
