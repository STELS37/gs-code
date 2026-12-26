// Pure-GS zero-libc replacement for tools/gs-symbol-store/gs_symstore_cas.c
// Implements: init, put, get, index, objects, snapshot, gc, export, import, stress-1000
// Flat 12 MiB mmap arena, FIPS 180-4 SHA-256 (hex + raw32), zero libc.

// Arena layout (12 MiB = 12582912 B):
//   0..2047:         scalar slots & SHA-256 working state
//   2048..4095:      extra scalar slots
//   4096..8191:      CLI arg0..arg7 (512 B each)
//   8192..16383:     path/name/scratch buffers
//   16384..32767:    string pool (PB=16384)
//   32768..49151:    G_DIR1 (16 KiB)
//   49152..65535:    G_DIR2 (16 KiB)
//   65536..196607:   G_OUT (128 KiB)
//   196608..262143:  stress-1000 fork pids + status + child buffers
//   262144..1310719: G_BODY (1 MiB)
//   1310720..2359295: G_SNAP (1 MiB)
//   2359296..6553599: G_BUNDLE (4 MiB)
//   6553600..7864319: G_REFS (4096 * 320 B)
//   7864320..8454143: G_LIVE_SHAS (8192 * 72 B)

// Core helper functions
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

fn ror32(x:int, n:int) -> int =
  ((x >> n) | (x << (32 - n))) & 4294967295;

// String & memory helpers (scalar slots: 72=stop, 80=len, 88=src, 96=dst, 104=cmp, 112=slen)
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (buf_byte(b, rd64(b, 88) + i) == 0 ? wr64(b, 72, 1) : wr64(b, 112, i + 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, off) + wr64(b, 112, 0) in
  let b1 = z != 999999999 ? iterate(slen_step, cap, b) : b in
  rd64(b1, 112);

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 96) + i, buf_byte(b, rd64(b, 88) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  let z = wr64(b, 96, dst) + wr64(b, 88, src) in
  (n > 0 && z != 999999999) ? iterate(copy_bytes_step, n, b) : b;

effect(mmap)
fn scopy_step(b:int, i:int) -> int =
  let src = rd64(b, 88) in
  let dst = rd64(b, 96) in
  let z = rd64(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + wr64(b, 80, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 80, 0) + wr64(b, 88, src) + wr64(b, 96, dst) in
  let b1 = z != 999999999 ? iterate(scopy_step, cap - 1, b) : b in
  let len = rd64(b1, 80) in
  buf_set_byte(b1, dst + len, 0) != 999999999 ? b1 : b1;

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, rd64(b, 88) + i) in
     let cb = buf_byte(b, rd64(b, 96) + i) in
     ca != cb ? (wr64(b, 104, 0) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 1) + wr64(b, 72, 1)) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
  let b1 = z != 999999999 ? iterate(seq_step, cap, b) : b in
  rd64(b1, 104);

effect(mmap)
fn memeq_step(b:int, i:int) -> int =
  let z = rd64(b, 104) == 0 ? 0 :
    (buf_byte(b, rd64(b, 88) + i) != buf_byte(b, rd64(b, 96) + i) ? wr64(b, 104, 0) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let z = wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 1) in
  let b1 = (n > 0 && z != 999999999) ? iterate(memeq_step, n, b) : b in
  rd64(b1, 104);

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, rd64(b, 88) + i) in
     let cb = buf_byte(b, rd64(b, 96) + i) in
     ca != cb ? (wr64(b, 104, ca - cb) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 0) + wr64(b, 72, 1)) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
  let b1 = z != 999999999 ? iterate(scmp_step, cap, b) : b in
  rd64(b1, 104);

fn is_hex_ch(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn is_hex64_step(b:int, i:int) -> int =
  let z = rd64(b, 104) == 0 ? 0 :
    (is_hex_ch(buf_byte(b, rd64(b, 88) + i)) == 0 ? wr64(b, 104, 0) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn is_hex64_at(b:int, off:int, len:int) -> int =
  len != 64 ? 0 :
  (let z = wr64(b, 88, off) + wr64(b, 104, 1) in
   let b1 = z != 999999999 ? iterate(is_hex64_step, 64, b) : b in
   rd64(b1, 104));

effect(mmap)
fn ends_with_at(b:int, s_off:int, suf_off:int) -> int =
  let ls = slen_at(b, s_off, 512) in
  let lf = slen_at(b, suf_off, 64) in
  lf > ls ? 0 : memeq_at(b, s_off + ls - lf, suf_off, lf);

// Zero-fill n bytes
effect(mmap)
fn zero_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 96) + i, 0) != 999999999 ? b : b;

effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  let z = wr64(b, 96, dst) in
  (n > 0 && z != 999999999) ? iterate(zero_step, n, b) : b;

// ---- CLI argv helper ----
effect(mmap)
fn copy_argv_step(b:int, j:int) -> int =
  let c = cli_argv_byte(rd64(b, 2024), j) in
  let dst = rd64(b, 96) in
  let z = rd64(b, 72) != 0 ? 0 :
    (c < 0 || c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + j, 0)) :
                        buf_set_byte(b, dst + j, c)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 2024, idx) + wr64(b, 96, dst) + wr64(b, 72, 0) + buf_set_byte(b, dst + 511, 0) in
  z != 999999999 ? iterate(copy_argv_step, 510, b) : b;

// ---- Output buffer helpers (G_OUT at 65536, cap=131072, pos at slot 0) ----
effect(mmap)
fn out_reset(b:int) -> int =
  wr64(b, 0, 0) != 999999999 ? b : b;

effect(mmap)
fn out_byte(b:int, ch:int) -> int =
  let p = rd64(b, 0) in
  p < 131070 ?
    (let z = buf_set_byte(b, 65536 + p, ch & 255) + wr64(b, 0, p + 1) in z != 999999999 ? b : b) : b;

effect(mmap)
fn out_bytes(b:int, src:int, len:int) -> int =
  let p = rd64(b, 0) in
  let n = p + len > 131070 ? (131070 - p) : len in
  n <= 0 ? b :
  (let b1 = copy_bytes(b, 65536 + p, src, n) in
   wr64(b1, 0, p + n) != 999999999 ? b1 : b1);

effect(mmap)
fn out_cstr(b:int, src:int) -> int =
  let len = slen_at(b, src, 2048) in
  out_bytes(b, src, len);

effect(mmap)
fn out_u64_rev(b:int, i:int) -> int =
  let v = rd64(b, 480) in
  let z = (v == 0 && i > 0) ? 0 :
    (let d = v - (v / 10) * 10 in
     let nv = v / 10 in
     buf_set_byte(b, 15888 + i, 48 + d) + wr64(b, 480, nv) + wr64(b, 488, i + 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_u64_emit(b:int, i:int) -> int =
  let cnt = rd64(b, 488) in
  i < cnt ? out_byte(b, buf_byte(b, 15888 + cnt - 1 - i)) : b;

effect(mmap)
fn out_i64(b:int, val:int) -> int =
  let b0 = val < 0 ? out_byte(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b0, 480, av) + wr64(b0, 488, 0) in
  let b1 = z != 999999999 ? iterate(out_u64_rev, 22, b0) : b0 in
  let cnt = rd64(b1, 488) in
  iterate(out_u64_emit, cnt, b1);

// Append decimal i64 into arbitrary buffer at dst (NUL-terminated), returns new pos
effect(mmap)
fn buf_i64_emit(b:int, i:int) -> int =
  let cnt = rd64(b, 488) in
  let dst = rd64(b, 496) in
  i < cnt ?
    (let z = buf_set_byte(b, dst + i, buf_byte(b, 15888 + cnt - 1 - i)) in z != 999999999 ? b : b) : b;

effect(mmap)
fn buf_append_i64(b:int, dst:int, pos:int, val:int) -> int =
  let p0 = val < 0 ? (buf_set_byte(b, dst + pos, 45) != 999999999 ? (pos + 1) : (pos + 1)) : pos in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b, 480, av) + wr64(b, 488, 0) + wr64(b, 496, dst + p0) in
  let b1 = z != 999999999 ? iterate(out_u64_rev, 22, b) : b in
  let cnt = rd64(b1, 488) in
  let b2 = iterate(buf_i64_emit, cnt, b1) in
  let z1 = buf_set_byte(b2, dst + p0 + cnt, 0) in
  z1 != 999999999 ? (p0 + cnt) : (p0 + cnt);

// ---- Write-all syscall helper ----
effect(mmap, write)
fn wr_all_step(b:int, _k:int) -> int =
  let stop = rd64(b, 1800) in
  let rem = rd64(b, 1792) in
  let z = (stop != 0 || rem <= 0) ? 0 :
    (let fd = rd64(b, 1776) in
     let off = rd64(b, 1784) in
     let n = sys_write(fd, b + off, rem) in
     n <= 0 ? (wr64(b, 1800, 1) + wr64(b, 1808, -1)) :
              (wr64(b, 1784, off + n) + wr64(b, 1792, rem - n))) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn write_all(b:int, fd:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  (let z = wr64(b, 1776, fd) + wr64(b, 1784, src) + wr64(b, 1792, len) + wr64(b, 1800, 0) + wr64(b, 1808, 0) in
   let niter = (len / 4096) + 64 in
   let b1 = z != 999999999 ? iterate(wr_all_step, niter, b) : b in
   rd64(b1, 1808));

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  let p = rd64(b, 0) in
  let rc = p > 0 ? write_all(b, fd, 65536, p) : 0 in
  let z = wr64(b, 0, 0) in
  (rc >= -999999999 && z != 999999999) ? b : b;

// ---- Read-all syscall helper ----
effect(mmap, read)
fn rd_all_step(b:int, _k:int) -> int =
  let stop = rd64(b, 40) in
  let tot = rd64(b, 32) in
  let cap = rd64(b, 64) in
  let z = (stop != 0 || tot >= cap) ? 0 :
    (let fd = rd64(b, 48) in
     let dst = rd64(b, 56) in
     let rem = cap - tot in
     let n = sys_read(fd, b + dst + tot, rem) in
     n < 0 ? (wr64(b, 40, 2) + wr64(b, 32, -1)) :
     (n == 0 ? wr64(b, 40, 1) : wr64(b, 32, tot + n))) in
  z != 999999999 ? b : b;

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  cap <= 0 ? 0 :
  (let z = wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 48, fd) + wr64(b, 56, dst) + wr64(b, 64, cap) in
   let niter = (cap / 4096) + 64 in
   let b1 = z != 999999999 ? iterate(rd_all_step, niter, b) : b in
   rd64(b1, 32));

// ---- FIPS 180-4 SHA-256 (hex + raw32) ----
fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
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
fn sha_copy_h(b:int, i:int) -> int =
  wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = z0 != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let nblk = rd64(b, 184) / 64 in
  i < nblk ? sha_compress(b, src + i * 64) : b;

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let slen = rd64(b, 184) in
  let base = (slen / 64) * 64 in
  let rem = slen - base in
  let z = i < rem ? buf_set_byte(b, 1024 + i, buf_byte(b, src + base + i)) : 0 in
  z != 999999999 ? b : b;

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_emit_raw(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1728 + i * 4 in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) +
    buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) +
    buf_set_byte(b, p + 3, w & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_core_at(b:int, src:int, slen:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = z0 != 999999999 ? iterate(sha_full_blk_step, nblk, b) : b in
  let b2 = iterate(sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + wr64(b2, 168, rem + 1) in
  let b3 = z1 != 999999999 ? iterate(sha_zero_tail, 64, b2) : b2 in
  let b4 = (rem + 1) > 56 ?
    (let bc = sha_compress(b3, 1024) in
     wr64(bc, 168, 0) != 999999999 ? iterate(sha_zero_tail, 64, bc) : bc) : b3 in
  let bits = slen * 8 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  z2 != 999999999 ? sha_compress(b4, 1024) : b4;

effect(mmap)
fn sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let b2 = iterate(sha_emit_hex, 8, b1) in
  let b3 = copy_bytes(b2, dst_hex, 1664, 64) in
  buf_set_byte(b3, dst_hex + 64, 0) != 999999999 ? b3 : b3;

effect(mmap)
fn sha256_raw_at(b:int, src:int, slen:int, dst_raw:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let b2 = iterate(sha_emit_raw, 8, b1) in
  copy_bytes(b2, dst_raw, 1728, 32);

effect(mmap)
fn hex_encode32_step(b:int, i:int) -> int =
  let src = rd64(b, 88) in
  let dst = rd64(b, 96) in
  let v = buf_byte(b, src + i) in
  let z = buf_set_byte(b, dst + i * 2, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 2 + 1, hex_ch(v & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn hex_encode32(b:int, src_raw:int, dst_hex:int) -> int =
  let z = wr64(b, 88, src_raw) + wr64(b, 96, dst_hex) in
  let b1 = z != 999999999 ? iterate(hex_encode32_step, 32, b) : b in
  buf_set_byte(b1, dst_hex + 64, 0) != 999999999 ? b1 : b1;

// ---- Time & sleep helpers (P_TS at 13968) ----
effect(mmap, clock_gettime, nanosleep)
fn now_ms(b:int) -> int =
  let z0 = wr64(b, 13968, 0) + wr64(b, 13976, 0) in
  let rc = z0 != 999999999 ? sys_clock_gettime(1, b + 13968) : -1 in
  rc < 0 ? 0 : (rd64(b, 13968) * 1000 + rd64(b, 13976) / 1000000);

effect(mmap, clock_gettime, nanosleep)
fn nanosleep_us(b:int, usec:int) -> int =
  let sec = usec / 1000000 in
  let nsec = (usec - sec * 1000000) * 1000 in
  let z0 = wr64(b, 13968, sec) + wr64(b, 13976, nsec) in
  let rc = z0 != 999999999 ? sys_nanosleep(b + 13968, 0) : -1 in
  (rc >= 0 || rc < 0) ? b : b;


// ---- Buffer append helpers for path/record construction ----
// Uses scalar slot 2048 for pos
effect(mmap)
fn buf_app_bytes(b:int, dst:int, pos:int, src:int, len:int, cap:int) -> int =
  let n = pos + len > cap ? (cap - pos) : len in
  n <= 0 ? pos :
  (let b1 = copy_bytes(b, dst + pos, src, n) in
   let z = buf_set_byte(b1, dst + pos + n, 0) in
   z != 999999999 ? (pos + n) : (pos + n));

effect(mmap)
fn buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  let len = slen_at(b, src, 512) in
  buf_app_bytes(b, dst, pos, src, len, cap);

effect(mmap)
fn buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos :
  (let z = buf_set_byte(b, dst + pos, ch & 255) + buf_set_byte(b, dst + pos + 1, 0) in
   z != 999999999 ? (pos + 1) : (pos + 1));

// emit_err(b, code_off, target_off, hint_off) -> writes "GS_ERR|code|target|hint\n" to fd 2
// Uses P_EBUF at 15952 (cap 510)
effect(mmap, write)
fn emit_err(b:int, code:int, target:int, hint:int) -> int =
  let p0 = buf_app_cstr(b, 15952, 0, 16384, 508) in
  let p1 = buf_app_cstr(b, 15952, p0, code, 508) in
  let p2 = buf_app_u8(b, 15952, p1, 124, 508) in
  let p3 = buf_app_cstr(b, 15952, p2, target, 508) in
  let p4 = buf_app_u8(b, 15952, p3, 124, 508) in
  let p5 = buf_app_cstr(b, 15952, p4, hint, 508) in
  let p6 = buf_app_u8(b, 15952, p5, 10, 509) in
  let rc = write_all(b, 2, 15952, p6) in
  rc >= -999999999 ? b : b;

// mkdir_ok: 0 on success or -EEXIST (-17), -1 otherwise
effect(mmap, fsync, mkdir, unlink, rename, getpid)
fn mkdir_ok(b:int, path_off:int) -> int =
  let rc = sys_mkdir(b + path_off, 448) in
  (rc == 0 || rc == -17) ? 0 : -1;

// build_path4(b, dst, a, bb, c, d) — 0 means empty/skip
effect(mmap)
fn build_path4(b:int, dst:int, a:int, bb:int, c:int, d:int) -> int =
  let z0 = buf_set_byte(b, dst, 0) in
  let p0 = (z0 != 999999999 && a != 0 && buf_byte(b, a) != 0) ? buf_app_cstr(b, dst, 0, a, 510) : 0 in
  let p1 = (bb != 0 && buf_byte(b, bb) != 0) ?
    (let pt = buf_app_u8(b, dst, p0, 47, 510) in buf_app_cstr(b, dst, pt, bb, 510)) : p0 in
  let p2 = (c != 0 && buf_byte(b, c) != 0) ?
    (let pt = buf_app_u8(b, dst, p1, 47, 510) in buf_app_cstr(b, dst, pt, c, 510)) : p1 in
  let p3 = (d != 0 && buf_byte(b, d) != 0) ?
    (let pt = buf_app_u8(b, dst, p2, 47, 510) in buf_app_cstr(b, dst, pt, d, 510)) : p2 in
  p3 >= 0 ? b : b;

// fsync_dir(b, dir_off)
effect(mmap, openat, fsync, mkdir, unlink, rename, getpid, close)
fn fsync_dir(b:int, dir_off:int) -> int =
  let fd = sys_openat(-100, b + dir_off, 720896, 0) in
  let z = fd >= 0 ? (let r1 = sys_fsync(fd) in let r2 = sys_close(fd) in r1 + r2) : 0 in
  z != 999999999 ? b : b;

// openat_ro_nofollow(b, path_off)
effect(mmap, openat)
fn openat_ro_nf(b:int, path_off:int) -> int =
  sys_openat(-100, b + path_off, 655360, 0);

// fstat_size(b, fd) -> size >= 0 or -1 on error (uses P_STAT at 13712)
effect(mmap, fstat, getdents64)
fn fstat_size(b:int, fd:int) -> int =
  let rc = sys_fstat(fd, b + 13712) in
  rc < 0 ? -1 : rd64(b, 13712 + 48);

// write_file_tmp(b, final_off, data_off, len, do_fsync_dir, dir_off) -> 0 on ok, -1 on err
// Uses P_TMP at 12160
effect(mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close)
fn write_file_atomic(b:int, dir_off:int, final_off:int, data_off:int, len:int, do_dir:int) -> int =
  let p0 = buf_app_cstr(b, 12160, 0, final_off, 500) in
  let p1 = buf_app_cstr(b, 12160, p0, 16392, 500) in
  let pid = sys_getpid() in
  let p2 = buf_append_i64(b, 12160, p1, pid) in
  let u0 = p2 >= 0 ? sys_unlink(b + 12160) : -1 in
  let fd = (u0 >= -999999999) ? sys_openat(-100, b + 12160, 655553, 384) : -1 in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   wr < 0 ?
     (let c1 = sys_close(fd) in let u1 = sys_unlink(b + 12160) in (c1 + u1 != 999999999 ? -1 : -1)) :
     (let fs = sys_fsync(fd) in
      let c2 = sys_close(fd) in
      let rn = (fs >= -999999999 && c2 >= -999999999) ? sys_rename(b + 12160, b + final_off) : -1 in
      rn < 0 ?
        (let u2 = sys_unlink(b + 12160) in (u2 != 999999999 ? -1 : -1)) :
        (do_dir != 0 ? (let b1 = fsync_dir(b, dir_off) in (b1 >= 0 ? 0 : 0)) : 0)));

// read_small_file(b, path_off, dst_off, cap) -> returns size >= 0 on success, -1 IO/missing, -2 too large
effect(mmap, openat, fstat, getdents64, read, close)
fn read_small_file(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = openat_ro_nf(b, path_off) in
  fd < 0 ? -1 :
  (let sz = fstat_size(b, fd) in
   sz < 0 ? (let c1 = sys_close(fd) in (c1 != 999999999 ? -1 : -1)) :
   (sz > cap ? (let c2 = sys_close(fd) in (c2 != 999999999 ? -2 : -2)) :
    (sz == 0 ? (let c3 = sys_close(fd) in (c3 != 999999999 ? 0 : 0)) :
     (let got = read_all(b, fd, dst_off, sz) in
      let c4 = sys_close(fd) in
      (got < 0 && c4 >= -999999999) ? -1 : sz))));

// read_ref_record(b, ref_path_off, sha_out, name_out, sig_out) -> 0 ok, -1 err
// Uses P_REF_IN at 14352 (cap 1023)
effect(mmap, openat, fstat, getdents64, read, close)
fn read_ref_record(b:int, ref_path:int, sha_out:int, name_out:int, sig_out:int) -> int =
  let z0 = buf_set_byte(b, sha_out, 0) + buf_set_byte(b, name_out, 0) + buf_set_byte(b, sig_out, 0) in
  let sz = z0 != 999999999 ? read_small_file(b, ref_path, 14352, 1022) : -1 in
  (sz <= 0) ? -1 :
  (let z1 = buf_set_byte(b, 14352 + sz, 0) in
   let s0 = 0 in
   let p1 = z1 != 999999999 ? find_tab_or_nl(b, 14352, s0, sz) : 0 in
   let l0 = p1 - s0 in
   l0 != 64 ? -1 :
   (let b1 = copy_bytes(b, sha_out, 14352 + s0, 64) in
    let z2 = buf_set_byte(b1, sha_out + 64, 0) in
    let q1 = (z2 != 999999999 && p1 < sz && buf_byte(b1, 14352 + p1) == 9) ? (p1 + 1) : p1 in
    let p2 = find_tab_or_nl(b1, 14352, q1, sz) in
    let l1raw = p2 - q1 in
    let l1 = l1raw >= 160 ? 159 : l1raw in
    let b2 = copy_bytes(b1, name_out, 14352 + q1, l1) in
    let z3 = buf_set_byte(b2, name_out + l1, 0) in
    let q2 = (z3 != 999999999 && p2 < sz && buf_byte(b2, 14352 + p2) == 9) ? (p2 + 1) : p2 in
    let p3 = find_tab_or_nl(b2, 14352, q2, sz) in
    let l2 = p3 - q2 in
    let b3 = l2 == 64 ?
      copy_bytes(b2, sig_out, 14352 + q2, 64) :
      copy_bytes(b2, sig_out, sha_out, 64) in
    let z4 = buf_set_byte(b3, sig_out + 64, 0) in
    z4 != 999999999 ? 0 : 0));

// Find index >= pos and < end where b[base+i] is '\t' (9) or '\n' (10)
// Scalar slots: 2048=base, 2056=end, 2064=stop, 2072=res
effect(mmap)
fn find_tn_step(b:int, i:int) -> int =
  let stop = rd64(b, 2064) in
  let pos = rd64(b, 2072) in
  let base = rd64(b, 2048) in
  let z = (stop != 0 || pos + i >= rd64(b, 2056)) ? wr64(b, 2064, 1) :
    (let c = buf_byte(b, base + pos + i) in
     (c == 9 || c == 10) ? (wr64(b, 2072, pos + i) + wr64(b, 2064, 1)) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn find_tab_or_nl(b:int, base:int, pos:int, end:int) -> int =
  pos >= end ? end :
  (let z = wr64(b, 2048, base) + wr64(b, 2056, end) + wr64(b, 2064, 0) + wr64(b, 2072, pos) in
   let b1 = z != 999999999 ? iterate(find_tn_step, end - pos, b) : b in
   let st = rd64(b1, 2064) in
   let r = rd64(b1, 2072) in
   (st != 0 && r == pos && pos < end && (buf_byte(b1, base + pos) != 9 && buf_byte(b1, base + pos) != 10)) ? end : r);

// Find byte ch in b[base + pos .. base + end)
effect(mmap)
fn find_ch_step(b:int, i:int) -> int =
  let stop = rd64(b, 2064) in
  let pos = rd64(b, 2072) in
  let ch = rd64(b, 2080) in
  let base = rd64(b, 2048) in
  let z = (stop != 0) ? 0 :
    (buf_byte(b, base + pos + i) == ch ? (wr64(b, 2072, pos + i) + wr64(b, 2064, 1)) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn find_ch(b:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let z = wr64(b, 2048, base) + wr64(b, 2056, end) + wr64(b, 2064, 0) + wr64(b, 2072, pos) + wr64(b, 2080, ch) in
   let b1 = z != 999999999 ? iterate(find_ch_step, end - pos, b) : b in
   let r = rd64(b1, 2072) in
   (r == pos && buf_byte(b1, base + pos) != ch) ? end : r);

// Chunked scan for newline (fast even on 1 MiB buffers)
effect(mmap)
fn find_nl_chunk(b:int, k:int) -> int =
  let stop = rd64(b, 2064) in
  let cur = rd64(b, 2072) in
  let end = rd64(b, 2056) in
  let base = rd64(b, 2048) in
  let z = (stop != 0 || cur >= end) ? wr64(b, 2064, 1) :
    (let c = buf_byte(b, base + cur) in
     c == 10 ? wr64(b, 2064, 1) : wr64(b, 2072, cur + 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn find_nl(b:int, base:int, pos:int, end:int) -> int =
  find_ch(b, base, pos, end, 10);

// ensure_store_dirs(b, store_off) -> 0 ok, -1 err (uses P_PATH_A at 9600)
effect(mmap, fsync, mkdir, unlink, rename, getpid)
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

// acquire_lease(b, lease_path) -> 0 ok, -1 busy/err (128 retries)
// Scalar slots: 2088=lease_path, 2096=lease_res (0=pending, 1=ok, -1=err), 2104=pidlen
effect(mmap, openat, write, close, clock_gettime, nanosleep)
fn lease_step(b:int, attempt:int) -> int =
  let res = rd64(b, 2096) in
  let z = res != 0 ? 0 :
    (let fd = sys_openat(-100, b + rd64(b, 2088), 655553, 384) in
     fd >= 0 ?
       (let w = write_all(b, fd, 15888, rd64(b, 2104)) in
        let c = sys_close(fd) in
        (w >= -999999999 && c >= -999999999) ? wr64(b, 2096, 1) : wr64(b, 2096, 1)) :
     (fd != -17 ? wr64(b, 2096, -1) :
       (let b1 = nanosleep_us(b, 200 + attempt * 50) in (b1 >= 0 ? 0 : 0)))) in
  z != 999999999 ? b : b;

effect(mmap, openat, write, close, clock_gettime, nanosleep, getpid)
fn acquire_lease(b:int, lease_path:int) -> int =
  let pid = sys_getpid() in
  let pl0 = buf_append_i64(b, 15888, 0, pid) in
  let pl1 = buf_app_u8(b, 15888, pl0, 10, 60) in
  let z = wr64(b, 2088, lease_path) + wr64(b, 2096, 0) + wr64(b, 2104, pl1) in
  let b1 = z != 999999999 ? iterate(lease_step, 128, b) : b in
  rd64(b1, 2096) == 1 ? 0 : -1;

// compute_sig_sha(b, body_off, body_len, sig_out)
// Finds first non-empty non-//-comment line (trimmed of space/tab/cr)
// Scalar slots: 2112=pos, 2120=found, 2128=body_off, 2136=body_len, 2144=sig_out
effect(mmap)
fn trim_l_step(b:int, i:int) -> int =
  let stop = rd64(b, 2064) in
  let ls = rd64(b, 2152) in
  let le = rd64(b, 2160) in
  let base = rd64(b, 2128) in
  let z = (stop != 0 || ls >= le) ? wr64(b, 2064, 1) :
    (let c = buf_byte(b, base + ls) in
     (c == 32 || c == 9) ? wr64(b, 2152, ls + 1) : wr64(b, 2064, 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn trim_r_step(b:int, i:int) -> int =
  let stop = rd64(b, 2064) in
  let ls = rd64(b, 2152) in
  let le = rd64(b, 2160) in
  let base = rd64(b, 2128) in
  let z = (stop != 0 || le <= ls) ? wr64(b, 2064, 1) :
    (let c = buf_byte(b, base + le - 1) in
     (c == 32 || c == 9 || c == 13) ? wr64(b, 2160, le - 1) : wr64(b, 2064, 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sig_scan_step(b:int, _k:int) -> int =
  let found = rd64(b, 2120) in
  let pos = rd64(b, 2112) in
  let blen = rd64(b, 2136) in
  let boff = rd64(b, 2128) in
  (found != 0 || pos >= blen) ? b :
  (let le0 = find_nl(b, boff, pos, blen) in
   let npos = (le0 < blen && buf_byte(b, boff + le0) == 10) ? (le0 + 1) : le0 in
   let z0 = wr64(b, 2152, pos) + wr64(b, 2160, le0) + wr64(b, 2064, 0) in
   let b1 = z0 != 999999999 ? iterate(trim_l_step, le0 - pos + 1, b) : b in
   let z1 = wr64(b1, 2064, 0) in
   let b2 = z1 != 999999999 ? iterate(trim_r_step, rd64(b1, 2160) - rd64(b1, 2152) + 1, b1) : b1 in
   let ls = rd64(b2, 2152) in
   let le = rd64(b2, 2160) in
   let is_ok = (ls < le && (le - ls < 2 || buf_byte(b2, boff + ls) != 47 || buf_byte(b2, boff + ls + 1) != 47)) ? 1 : 0 in
   is_ok != 0 ?
     (let b3 = sha256_hex_at(b2, boff + ls, le - ls, rd64(b2, 2144)) in
      let z2 = wr64(b3, 2120, 1) + wr64(b3, 2112, npos) in
      z2 != 999999999 ? b3 : b3) :
     (let z3 = wr64(b2, 2112, npos) in
      z3 != 999999999 ? b2 : b2));

effect(mmap)
fn compute_sig_sha(b:int, body_off:int, body_len:int, sig_out:int) -> int =
  let z0 = wr64(b, 2112, 0) + wr64(b, 2120, 0) + wr64(b, 2128, body_off) + wr64(b, 2136, body_len) + wr64(b, 2144, sig_out) in
  let b1 = z0 != 999999999 ? iterate(sig_scan_step, 4096, b) : b in
  rd64(b1, 2120) != 0 ? b1 : sha256_hex_at(b1, body_off, body_len, sig_out);

// make_shard2(b, dst, sha_off) -> writes sha[0..1], 0
effect(mmap)
fn make_shard2(b:int, dst:int, sha_off:int) -> int =
  let z = buf_set_byte(b, dst, buf_byte(b, sha_off)) +
          buf_set_byte(b, dst + 1, buf_byte(b, sha_off + 1)) +
          buf_set_byte(b, dst + 2, 0) in
  z != 999999999 ? b : b;

// make_sha_file(b, dst, sha_off, suf_off) -> writes <64hex><suf>\0
effect(mmap)
fn make_sha_file(b:int, dst:int, sha_off:int, suf_off:int) -> int =
  let b1 = copy_bytes(b, dst, sha_off, 64) in
  let p = buf_app_cstr(b1, dst, 64, suf_off, 120) in
  p >= 0 ? b1 : b1;

// do_cas_put(b, store, sym, body_off, body_len, expect_off, json_mode, quiet)
// Returns: 0=OK, 1=ERR, 3=CAS_CONFLICT
// Uses: P_NAME_SHA(12800), P_BODY_SHA(12928), P_SIG_SHA(13056),
//       P_PREV_SHA(13184), P_PREV_SIG(13312), P_PREV_NAME(13440),
//       P_SHARD_A(13696), P_SHARD_B(13704),
//       P_DIR_A(10624)=obj_dir, P_DIR_B(11136)=ref_dir, P_DIR_C(11648)=lease_dir,
//       P_PATH_A(9600)=lease_path, P_PATH_B(10112)=ref_path/obj_path
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep)
fn do_cas_put(b:int, store:int, sym:int, body_off:int, body_len:int, expect_off:int, json_mode:int, quiet:int) -> int =
  ensure_store_dirs(b, store) != 0 ?
    (let e = quiet == 0 ? emit_err(b, 16428, store, 16441) : b in (e >= 0 ? 1 : 1)) :
  (let symlen = slen_at(b, sym, 256) in
   let b1 = sha256_hex_at(b, sym, symlen, 12800) in
   let b2 = sha256_hex_at(b1, body_off, body_len, 12928) in
   let b3 = compute_sig_sha(b2, body_off, body_len, 13056) in
   let b4 = make_shard2(b3, 13696, 12800) in
   let b5 = make_shard2(b4, 13704, 12928) in
   let b6 = build_path4(b5, 10624, store, 16398, 13704, 0) in
   let b7 = build_path4(b6, 11136, store, 16406, 13696, 0) in
   let b8 = build_path4(b7, 11648, store, 16411, 13696, 0) in
   (mkdir_ok(b8, 10624) != 0 || mkdir_ok(b8, 11136) != 0 || mkdir_ok(b8, 11648) != 0) ?
     (let e = quiet == 0 ? emit_err(b8, 16465, store, 16479) : b8 in (e >= 0 ? 1 : 1)) :
   (let b9 = make_sha_file(b8, 12672, 12800, 16506) in
    let b10 = build_path4(b9, 9600, store, 16411, 13696, 12672) in
    acquire_lease(b10, 9600) != 0 ?
      (let e = quiet == 0 ? emit_err(b10, 16513, sym, 16526) : b10 in (e >= 0 ? 3 : 3)) :
    (let b11 = make_sha_file(b10, 12672, 12800, 16551) in
     let b12 = build_path4(b11, 10112, store, 16406, 13696, 12672) in
     let has_prev = read_ref_record(b12, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
     let prev_str = has_prev != 0 ? 13184 : 16556 in
     (expect_off != 0 && buf_byte(b12, expect_off) != 0 && seq_at(b12, expect_off, prev_str, 128) == 0) ?
       (let ul = sys_unlink(b12 + 9600) in
        let e = quiet == 0 ? emit_err(b12, 16561, sym, 16576) : b12 in
        (ul >= -999999999 && e >= 0) ? 3 : 3) :
     (let b13 = make_sha_file(b12, 12672, 12928, 16600) in
      // build obj_path into P_TMP? No, write_file_atomic uses P_TMP. Use P_SRC(8960) for obj_path!
      let b14 = build_path4(b13, 8960, store, 16398, 13704, 12672) in
      let ex = openat_ro_nf(b14, 8960) in
      let ow_rc = ex >= 0 ?
        (let c0 = sys_close(ex) in (c0 >= -999999999 ? 0 : 0)) :
        write_file_atomic(b14, 10624, 8960, body_off, body_len, 1) in
      ow_rc != 0 ?
        (let ul = sys_unlink(b14 + 9600) in
         let e = quiet == 0 ? emit_err(b14, 16605, 8960, 16479) : b14 in
         (ul >= -999999999 && e >= 0) ? 1 : 1) :
      (let p0 = buf_app_bytes(b14, 15376, 0, 12928, 64, 508) in
       let p1 = buf_app_u8(b14, 15376, p0, 9, 508) in
       let p2 = buf_app_cstr(b14, 15376, p1, sym, 508) in
       let p3 = buf_app_u8(b14, 15376, p2, 9, 508) in
       let p4 = buf_app_bytes(b14, 15376, p3, 13056, 64, 508) in
       let p5 = buf_app_u8(b14, 15376, p4, 10, 510) in
       let rw_rc = write_file_atomic(b14, 11136, 10112, 15376, p5, 1) in
       let ul = rw_rc >= -999999999 ? sys_unlink(b14 + 9600) : -1 in
       (ul >= -999999999 && rw_rc != 0) ?
         (let e = quiet == 0 ? emit_err(b14, 16617, 10112, 16479) : b14 in (e >= 0 ? 1 : 1)) :
       (quiet != 0 ? 0 :
        (let changed = (has_prev == 0 || seq_at(b14, 13184, 12928, 65) == 0) ? 1 : 0 in
         let abi_changed = (has_prev == 0 || seq_at(b14, 13312, 13056, 65) == 0) ? 1 : 0 in
         let bo = out_reset(b14) in
         let bo1 = json_mode != 0 ?
           (let x1 = out_cstr(bo, 16628) in
            let x2 = out_cstr(x1, sym) in
            let x3 = out_cstr(x2, 16658) in
            let x4 = out_cstr(x3, prev_str) in
            let x5 = out_cstr(x4, 16669) in
            let x6 = out_cstr(x5, 12928) in
            let x7 = out_cstr(x6, 16682) in
            let x8 = out_cstr(x7, 13056) in
            let x9 = out_cstr(x8, 16699) in
            let x10 = out_i64(x9, changed) in
            let x11 = out_cstr(x10, 16712) in
            let x12 = out_i64(x11, abi_changed) in
            out_cstr(x12, 16728)) :
           (let x1 = out_cstr(bo, 16731) in
            let x2 = out_cstr(x1, sym) in
            let x3 = out_cstr(x2, 16753) in
            let x4 = out_bytes(x3, prev_str, has_prev != 0 ? 12 : 4) in
            let x5 = out_cstr(x4, 16760) in
            let x6 = out_bytes(x5, 12928, 12) in
            let x7 = out_cstr(x6, 16766) in
            let x8 = out_bytes(x7, 13056, 12) in
            let x9 = out_cstr(x8, 16772) in
            let x10 = out_i64(x9, changed) in
            let x11 = out_cstr(x10, 16782) in
            let x12 = out_i64(x11, abi_changed) in
            out_byte(x12, 10)) in
         let fl = out_flush(bo1, 1) in
         fl >= -999999999 ? 0 : 0)))))));

// ---- LiveRef array (G_REFS at 6553600, stride 320, max 4096) ----
// +0: sha[65], +72: sig[65], +144: name[160]
// ---- LiveSha array (G_LIVE_SHAS at 7864320, stride 72, max 8192) ----
// Scalar slots: 2176=g_ref_count, 2184=g_live_sha_count

// live_sha_contains(b, sha_off) -> 1 if present, 0 if not
// Scalar slots: 2192=target_sha, 2200=found
effect(mmap)
fn lsha_find_step(b:int, i:int) -> int =
  let found = rd64(b, 2200) in
  let z = found != 0 ? 0 :
    (let t = rd64(b, 2192) in
     let e = 7864320 + i * 72 in
     (buf_byte(b, e) == buf_byte(b, t) && memeq_at(b, e, t, 64) != 0) ? wr64(b, 2200, 1) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn live_sha_contains(b:int, sha_off:int) -> int =
  let cnt = rd64(b, 2184) in
  cnt <= 0 ? 0 :
  (let z = wr64(b, 2192, sha_off) + wr64(b, 2200, 0) in
   let b1 = z != 999999999 ? iterate(lsha_find_step, cnt, b) : b in
   rd64(b1, 2200));

// live_sha_add(b, sha_off) -> 1 added, 0 dup/invalid, -1 overflow
effect(mmap)
fn live_sha_add(b:int, sha_off:int) -> int =
  is_hex64_at(b, sha_off, 64) == 0 ? 0 :
  (live_sha_contains(b, sha_off) != 0 ? 0 :
   (let cnt = rd64(b, 2184) in
    cnt >= 8192 ? -1 :
    (let dst = 7864320 + cnt * 72 in
     let b1 = copy_bytes(b, dst, sha_off, 64) in
     let z = buf_set_byte(b1, dst + 64, 0) + wr64(b1, 2184, cnt + 1) in
     z != 999999999 ? 1 : 1)));

// ---- Directory walker helpers (G_DIR1 at 32768, G_DIR2 at 49152, 16 KiB each) ----
// Dirent64: d_ino(8), d_off(8), d_reclen(2), d_type(1), d_name(var) -> name at +19

// collect_refs(b, store_off) -> 0 ok, -1 open err, -2 overflow
// Scalar slots: 2208=rfd, 2216=n1, 2224=pos1, 2232=sfd, 2240=n2, 2248=pos2, 2256=stop1, 2264=stop2, 2272=err
effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0) ?
     (let cnt = rd64(b, 2176) in
      cnt >= 4096 ? (wr64(b, 2272, -2) + wr64(b, 2264, 1) != 999999999 ? b : b) :
      (let b1 = build_path4(b, 10112, 11136, name_off, 0, 0) in
       let ent = 6553600 + cnt * 320 in
       let rc = read_ref_record(b1, 10112, ent, ent + 144, ent + 72) in
       let z1 = rc == 0 ? wr64(b1, 2176, cnt + 1) : 0 in
       z1 != 999999999 ? b1 : b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_loop(b:int, _k:int) -> int =
  let err = rd64(b, 2272) in
  err != 0 ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
   (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
    z != 999999999 ? iterate(cref_inner_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2272) != 0) ? (wr64(b, 2256, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2264, 0) in
       let b2 = z1 != 999999999 ? iterate(cref_inner_loop, 64, b1) : b1 in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_loop(b:int, _k:int) -> int =
  (rd64(b, 2272) != 0) ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
    z != 999999999 ? iterate(cref_outer_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, close)
fn collect_refs(b:int, store:int) -> int =
  let z0 = wr64(b, 2176, 0) + wr64(b, 2272, 0) in
  let b1 = z0 != 999999999 ? build_path4(b, 10624, store, 16406, 0, 0) : b in
  let rfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  rfd < 0 ? -1 :
  (let z1 = wr64(b1, 2208, rfd) in
   let b2 = z1 != 999999999 ? iterate(cref_outer_loop, 64, b1) : b1 in
   let cl = sys_close(rfd) in
   (cl >= -999999999) ? rd64(b2, 2272) : rd64(b2, 2272));

// Shell sort G_REFS[0..g_ref_count) by name (+144)
// Uses P_REF_OUT(15376) as 320-byte tmp slot!
// Scalar slots: 2280=gap, 2288=i, 2296=j, 2304=stop
effect(mmap)
fn sort_inner_step(b:int, _k:int) -> int =
  let j = rd64(b, 2296) in
  let gap = rd64(b, 2280) in
  let stop = rd64(b, 2304) in
  (stop != 0 || j < gap) ? (wr64(b, 2304, 1) != 999999999 ? b : b) :
  (let prev = 6553600 + (j - gap) * 320 in
   scmp_at(b, prev + 144, 15376 + 144, 160) > 0 ?
     (let b1 = copy_bytes(b, 6553600 + j * 320, prev, 320) in
      wr64(b1, 2296, j - gap) != 999999999 ? b1 : b1) :
     (wr64(b, 2304, 1) != 999999999 ? b : b));

effect(mmap)
fn sort_i_step(b:int, k:int) -> int =
  let gap = rd64(b, 2280) in
  let cnt = rd64(b, 2176) in
  let i = gap + k in
  i >= cnt ? b :
  (let b1 = copy_bytes(b, 15376, 6553600 + i * 320, 320) in
   let z = wr64(b1, 2296, i) + wr64(b1, 2304, 0) in
   let b2 = z != 999999999 ? iterate(sort_inner_step, cnt, b1) : b1 in
   let j = rd64(b2, 2296) in
   copy_bytes(b2, 6553600 + j * 320, 15376, 320));

effect(mmap)
fn sort_gap_step(b:int, _k:int) -> int =
  let gap = rd64(b, 2280) in
  gap <= 0 ? b :
  (let cnt = rd64(b, 2176) in
   let b1 = iterate(sort_i_step, cnt - gap, b) in
   wr64(b1, 2280, gap / 2) != 999999999 ? b1 : b1);

effect(mmap)
fn sort_refs_by_name(b:int) -> int =
  let cnt = rd64(b, 2176) in
  cnt <= 1 ? b :
  (let z = wr64(b, 2280, cnt / 2) in
   z != 999999999 ? iterate(sort_gap_step, 16, b) : b);

// count_suffix_files(b, root_sub, suf_off, emit_refs, json_mode) -> total count
// Scalar slots: 2312=total, 2320=suf_off, 2328=emit_refs, 2336=json_mode
effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, rd64(b, 2320)) != 0) ?
     (let tot = rd64(b, 2312) in
      let b1 = rd64(b, 2328) != 0 ?
        (let bp = build_path4(b, 10112, 11136, name_off, 0, 0) in
         let rc = read_ref_record(bp, 10112, 13184, 13440, 13312) in
         rc != 0 ? bp :
         (let bf = rd64(bp, 0) + 512 > 131070 ? out_flush(bp, 1) : bp in
          rd64(bf, 2336) != 0 ?
            (let x0 = tot > 0 ? out_byte(bf, 44) : bf in
             let x1 = out_cstr(x0, 16796) in
             let x2 = out_cstr(x1, 13440) in
             let x3 = out_cstr(x2, 16669) in
             let x4 = out_bytes(x3, 13184, 64) in
             let x5 = out_cstr(x4, 16808) in
             let x6 = out_bytes(x5, 13312, 12) in
             out_cstr(x6, 16818)) :
            (let x1 = out_cstr(bf, 13440) in
             let x2 = out_byte(x1, 9) in
             let x3 = out_bytes(x2, 13184, 64) in
             let x4 = out_byte(x3, 9) in
             let x5 = out_bytes(x4, 13312, 12) in
             out_byte(x5, 10)))) : b in
      wr64(b1, 2312, tot + 1) != 999999999 ? b1 : b1) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
   z != 999999999 ? iterate(csf_inner_entry, 512, b) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? (wr64(b, 2256, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = z1 != 999999999 ? iterate(csf_inner_loop, 64, b1) : b1 in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   z != 999999999 ? iterate(csf_outer_entry, 512, b) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn count_suffix_files(b:int, root_sub:int, suf_off:int, emit_refs:int, json_mode:int) -> int =
  let z0 = wr64(b, 2312, 0) + wr64(b, 2320, suf_off) + wr64(b, 2328, emit_refs) + wr64(b, 2336, json_mode) in
  let b0 = z0 != 999999999 ? scopy_at(b, 10624, root_sub, 512) : b in
  let rfd = sys_openat(-100, b0 + 10624, 720896, 0) in
  rfd < 0 ? 0 :
  (let b1 = emit_refs != 0 ?
     (let x0 = out_reset(b0) in json_mode != 0 ? out_cstr(x0, 16821) : x0) : b0 in
   let z1 = wr64(b1, 2208, rfd) in
   let b2 = z1 != 999999999 ? iterate(csf_outer_loop, 64, b1) : b1 in
   let cl = sys_close(rfd) in
   let tot = rd64(b2, 2312) in
   let b3 = (cl >= -999999999 && emit_refs != 0) ?
     (let x1 = json_mode != 0 ?
        (let y1 = out_cstr(b2, 16834) in
         let y2 = out_i64(y1, tot) in
         out_cstr(y2, 16845)) : b2 in
      let fl = out_flush(x1, 1) in fl >= -999999999 ? x1 : x1) : b2 in
   b3 >= 0 ? tot : tot);

// pin_snapshot_file(b, snap_path, verify_objects, store_off) -> 0 ok, <0 err
// Sets slot 2344 = syms count
// G_SNAP is at 1310720 (cap 1048576)
// Scalar slots: 2344=syms, 2352=p, 2360=sz, 2368=verify, 2376=store, 2384=err
effect(mmap, openat, fstat, getdents64, read, close)
fn psnap_line_step(b:int, _k:int) -> int =
  let p = rd64(b, 2352) in
  let sz = rd64(b, 2360) in
  let err = rd64(b, 2384) in
  (err != 0 || p >= sz) ? b :
  (let le = find_nl(b, 1310720, p, sz) in
   let np = (le < sz && buf_byte(b, 1310720 + le) == 10) ? (le + 1) : le in
   let z0 = wr64(b, 2352, np) in
   (z0 != 999999999 && le == p) ? b :
   (let t1 = find_ch(b, 1310720, p, le, 9) in
    t1 >= le ? (wr64(b, 2384, -2) != 999999999 ? b : b) :
    (let s2 = t1 + 1 in
     let t2 = find_ch(b, 1310720, s2, le, 9) in
     is_hex64_at(b, 1310720 + s2, t2 - s2) == 0 ? (wr64(b, 2384, -2) != 999999999 ? b : b) :
     (let b1 = copy_bytes(b, 14096, 1310720 + s2, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      rd64(b1, 2368) != 0 ?
        (let b2 = z1 != 999999999 ? make_shard2(b1, 13704, 14096) : b1 in
         let b3 = make_sha_file(b2, 12672, 14096, 16600) in
         let b4 = build_path4(b3, 10112, rd64(b3, 2376), 16398, 13704, 12672) in
         let ofd = openat_ro_nf(b4, 10112) in
         ofd < 0 ? (wr64(b4, 2384, -3) != 999999999 ? b4 : b4) :
         (let c0 = sys_close(ofd) in
          let z2 = wr64(b4, 2344, rd64(b4, 2344) + 1) in
          (c0 >= -999999999 && z2 != 999999999) ? b4 : b4)) :
        (let ar = z1 != 999999999 ? live_sha_add(b1, 14096) : -4 in
         ar < 0 ? (wr64(b1, 2384, -4) != 999999999 ? b1 : b1) :
         (wr64(b1, 2344, rd64(b1, 2344) + 1) != 999999999 ? b1 : b1))))));

effect(mmap, openat, fstat, getdents64, read, close)
fn pin_snapshot_file(b:int, snap_path:int, verify_objects:int, store_off:int) -> int =
  let sz = read_small_file(b, snap_path, 1310720, 1048575) in
  sz < 0 ? -1 :
  (let z0 = wr64(b, 2344, 0) + wr64(b, 2352, 0) + wr64(b, 2360, sz) + wr64(b, 2368, verify_objects) + wr64(b, 2376, store_off) + wr64(b, 2384, 0) in
   let b1 = z0 != 999999999 ? iterate(psnap_line_step, 8192, b) : b in
   rd64(b1, 2384));

// pin_all_snapshots(b, store_off) -> 0 ok, -1 err; sets slot 2392 = snap_count
// Scalar slots: 2392=snap_count, 2400=dfd, 2408=n, 2416=pos, 2424=stop, 2432=err
effect(mmap, openat, fstat, getdents64, read, close)
fn palls_entry(b:int, _k:int) -> int =
  let stop = rd64(b, 2424) in
  let pos = rd64(b, 2416) in
  let n = rd64(b, 2408) in
  (stop != 0 || pos >= n || rd64(b, 2432) != 0) ? (wr64(b, 2424, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = wr64(b, 2416, pos + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0) ?
     (let b1 = build_path4(b, 10112, 10624, name_off, 0, 0) in
      let rc = pin_snapshot_file(b1, 10112, 0, rd64(b1, 2376)) in
      rc < 0 ? (wr64(b1, 2432, -1) != 999999999 ? b1 : b1) :
      (wr64(b1, 2392, rd64(b1, 2392) + 1) != 999999999 ? b1 : b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn palls_loop(b:int, _k:int) -> int =
  rd64(b, 2432) != 0 ? b :
  (let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
   n <= 0 ? b :
   (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
    z != 999999999 ? iterate(palls_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, close)
fn pin_all_snapshots(b:int, store_off:int) -> int =
  let z0 = wr64(b, 2392, 0) + wr64(b, 2432, 0) + wr64(b, 2376, store_off) in
  let b1 = z0 != 999999999 ? build_path4(b, 10624, store_off, 16418, 0, 0) : b in
  let dfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  dfd < 0 ? 0 :
  (let z1 = wr64(b1, 2400, dfd) in
   let b2 = z1 != 999999999 ? iterate(palls_loop, 64, b1) : b1 in
   let cl = sys_close(dfd) in
   cl >= -999999999 ? rd64(b2, 2432) : rd64(b2, 2432));

// load_have_file(b, path_off) -> 0 ok, -1 read err, -2 overflow
effect(mmap, openat, fstat, getdents64, read, close)
fn lhave_step(b:int, _k:int) -> int =
  let p = rd64(b, 2352) in
  let sz = rd64(b, 2360) in
  let err = rd64(b, 2384) in
  (err != 0 || p >= sz) ? b :
  (let le = find_nl(b, 1310720, p, sz) in
   let le_clean = (le > p && buf_byte(b, 1310720 + le - 1) == 13) ? (le - 1) : le in
   let np = (le < sz && buf_byte(b, 1310720 + le) == 10) ? (le + 1) : le in
   let z0 = wr64(b, 2352, np) in
   (z0 != 999999999 && le_clean - p == 64 && is_hex64_at(b, 1310720 + p, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, 1310720 + p, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let ar = z1 != 999999999 ? live_sha_add(b1, 14096) : -2 in
      ar < 0 ? (wr64(b1, 2384, -2) != 999999999 ? b1 : b1) : b1) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn load_have_file(b:int, path_off:int) -> int =
  let z0 = wr64(b, 2184, 0) in
  (z0 != 999999999 && (path_off == 0 || buf_byte(b, path_off) == 0)) ? 0 :
  (let sz = read_small_file(b, path_off, 1310720, 1048575) in
   sz < 0 ? -1 :
   (let z1 = wr64(b, 2352, 0) + wr64(b, 2360, sz) + wr64(b, 2384, 0) in
    let b1 = z1 != 999999999 ? iterate(lhave_step, 16384, b) : b in
    rd64(b1, 2384)));

// bundle_append_rec(b, bpos_slot, bcap, rtype, id_off, id_len, data_off, data_len) -> 0 ok, -1 full
// G_BUNDLE is at 2359296 (cap 4194304 - 32 = 4194272)
// P_RAW32 is at 14032
effect(mmap)
fn bundle_append_rec(b:int, rtype:int, id_off:int, id_len:int, data_off:int, data_len:int) -> int =
  let pos = rd64(b, 2440) in
  let need = 12 + id_len + data_len + 32 in
  pos + need > 4194272 ? -1 :
  (let b1 = sha256_raw_at(b, data_off, data_len, 14032) in
   let dst = 2359296 + pos in
   let z0 = buf_set_byte(b1, dst, rtype & 255) +
            buf_set_byte(b1, dst + 1, 0) +
            buf_set_byte(b1, dst + 2, 0) +
            buf_set_byte(b1, dst + 3, 0) +
            wr32(b1, dst + 4, id_len) +
            wr32(b1, dst + 8, data_len) in
   let b2 = z0 != 999999999 ? copy_bytes(b1, dst + 12, id_off, id_len) : b1 in
   let b3 = data_len > 0 ? copy_bytes(b2, dst + 12 + id_len, data_off, data_len) : b2 in
   let b4 = copy_bytes(b3, dst + 12 + id_len + data_len, 14032, 32) in
   let z1 = wr64(b4, 2440, pos + need) in
   z1 != 999999999 ? 0 : 0);


// ---- cmd_put: put <store> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json] ----
// Uses arg0=2048.. -> actually CLI args are copied into 4096 + idx*512
// Scalar slots: 2448=json_mode, 2456=expect_off, 2464=parse_err, 2472=skip_next
effect(mmap)
fn put_flag_step(b:int, i:int) -> int =
  let idx = 5 + i in
  let argc = cli_argc() in
  (rd64(b, 2464) != 0 || idx >= argc) ? b :
  (rd64(b, 2472) != 0 ? (wr64(b, 2472, 0) != 999999999 ? b : b) :
   (let b1 = copy_argv(b, idx, 12672) in
    seq_at(b1, 12672, 16871, 32) != 0 && idx + 1 < argc ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       let z = wr64(b2, 2456, 9472) + wr64(b2, 2472, 1) in
       z != 999999999 ? b2 : b2) :
    (seq_at(b1, 12672, 16887, 16) != 0 ?
      (wr64(b1, 2448, 1) != 999999999 ? b1 : b1) :
      (let e = emit_err(b1, 16894, 12672, 16904) in
       wr64(e, 2464, 2) != 999999999 ? e : e))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep)
fn cmd_put(b:int) -> int =
  cli_argc() < 5 ?
    (let rc = write_all(b, 2, 16916, 95) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let b3 = copy_argv(b2, 4, 8960) in
   let z0 = wr64(b3, 2448, 0) + wr64(b3, 2456, 0) + wr64(b3, 2464, 0) + wr64(b3, 2472, 0) in
   let nflags = cli_argc() - 5 in
   let b4 = (z0 != 999999999 && nflags > 0) ? iterate(put_flag_step, nflags, b3) : b3 in
   rd64(b4, 2464) != 0 ? rd64(b4, 2464) :
   (seq_at(b4, 8960, 17012, 8) != 0 ?
     (let blen = read_all(b4, 0, 262144, 1048576) in
      blen < 0 ? (let e = emit_err(b4, 17014, 17012, 17024) in (e >= 0 ? 1 : 1)) :
      do_cas_put(b4, 8192, 8704, 262144, blen, rd64(b4, 2456), rd64(b4, 2448), 0)) :
     (let fd = openat_ro_nf(b4, 8960) in
      fd < 0 ? (let e = emit_err(b4, 17041, 8960, 17056) in (e >= 0 ? 1 : 1)) :
      (let sz = fstat_size(b4, fd) in
       sz < 0 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17014, 8960, 17077) in (c0 >= -999999999 && e >= 0 ? 1 : 1)) :
       (sz > 1048576 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17090, 8960, 17103) in (c0 >= -999999999 && e >= 0 ? 1 : 1)) :
        (let got = sz > 0 ? read_all(b4, fd, 262144, sz) : 0 in
         let c0 = sys_close(fd) in
         (got < 0 && c0 >= -999999999) ?
           (let e = emit_err(b4, 17014, 8960, 17118) in (e >= 0 ? 1 : 1)) :
           do_cas_put(b4, 8192, 8704, 262144, sz, rd64(b4, 2456), rd64(b4, 2448), 0)))))));

// ---- cmd_get: get <store> <symbol> [--sha-only|--json] ----
effect(mmap)
fn get_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  let argc = cli_argc() in
  idx >= argc ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17130, 16) != 0 ? (wr64(b1, 2456, 1) != 999999999 ? b1 : b1) :
   (seq_at(b1, 12672, 16887, 16) != 0 ? (wr64(b1, 2448, 1) != 999999999 ? b1 : b1) : b1));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn cmd_get(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 17141, 68) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2456, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 != 999999999 && nflags > 0) ? iterate(get_flag_step, nflags, b2) : b2 in
   let symlen = slen_at(b3, 8704, 256) in
   let b4 = sha256_hex_at(b3, 8704, symlen, 12800) in
   let b5 = make_shard2(b4, 13696, 12800) in
   let b6 = make_sha_file(b5, 12672, 12800, 16551) in
   let b7 = build_path4(b6, 10112, 8192, 16406, 13696, 12672) in
   read_ref_record(b7, 10112, 13184, 13440, 13312) != 0 ?
     (let e = emit_err(b7, 17210, 8704, 17222) in (e >= 0 ? 1 : 1)) :
   (rd64(b7, 2456) != 0 ?
     (let bo = out_reset(b7) in
      let bo1 = out_bytes(bo, 13184, 64) in
      let bo2 = out_byte(bo1, 10) in
      let fl = out_flush(bo2, 1) in fl >= -999999999 ? 0 : 0) :
    (rd64(b7, 2448) != 0 ?
      (let bo = out_reset(b7) in
       let x1 = out_cstr(bo, 16796) in
       let x2 = out_cstr(x1, 13440) in
       let x3 = out_cstr(x2, 16669) in
       let x4 = out_bytes(x3, 13184, 64) in
       let x5 = out_cstr(x4, 16682) in
       let x6 = out_bytes(x5, 13312, 64) in
       let x7 = out_cstr(x6, 17242) in
       let fl = out_flush(x7, 1) in fl >= -999999999 ? 0 : 0) :
      (let b8 = make_shard2(b7, 13704, 13184) in
       let b9 = make_sha_file(b8, 12672, 13184, 16600) in
       let b10 = build_path4(b9, 9600, 8192, 16398, 13704, 12672) in
       let sz = read_small_file(b10, 9600, 262144, 1048576) in
       sz < 0 ?
         (let e = emit_err(b10, 17246, 9600, 17262) in (e >= 0 ? 1 : 1)) :
         (let wr = sz > 0 ? write_all(b10, 1, 262144, sz) : 0 in wr >= -999999999 ? 0 : 0)))));

// ---- cmd_objects: objects <store_dir> ----
effect(mmap, openat, fstat, getdents64, read, write, close)
fn obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let bf = rd64(b, 0) + 65 > 131070 ? out_flush(b, 1) : b in
      let b1 = out_bytes(bf, name_off, 64) in
      out_byte(b1, 10)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
   z != 999999999 ? iterate(obj_inner_entry, 512, b) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? (wr64(b, 2256, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
  let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = z1 != 999999999 ? iterate(obj_inner_loop, 64, b1) : b1 in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   z != 999999999 ? iterate(obj_outer_entry, 512, b) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_objects(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17282, 47) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   ensure_store_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let b2 = build_path4(b1, 10624, 8192, 16398, 0, 0) in
    let rfd = sys_openat(-100, b2 + 10624, 720896, 0) in
    rfd < 0 ? 0 :
    (let b3 = out_reset(b2) in
     let z1 = wr64(b3, 2208, rfd) in
     let b4 = z1 != 999999999 ? iterate(obj_outer_loop, 64, b3) : b3 in
     let cl = sys_close(rfd) in
     let fl = (cl >= -999999999) ? out_flush(b4, 1) : b4 in
     fl >= -999999999 ? 0 : 0)));

// ---- cmd_snapshot: snapshot [create|list|verify] <store> [snap_sha] [--json] ----
// Scalar slots: 2448=json_mode, 2480=has_vsha, 2488=snap_list_count, 2496=first, 2504=snap_pos
effect(mmap)
fn snap_arg_step(b:int, i:int) -> int =
  let idx = rd64(b, 2512) + i in
  idx >= cli_argc() ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 16887, 16) != 0 ? (wr64(b1, 2448, 1) != 999999999 ? b1 : b1) :
   (rd64(b1, 2480) == 0 ?
     (let b2 = scopy_at(b1, 14224, 12672, 128) in
      wr64(b2, 2480, 1) != 999999999 ? b2 : b2) : b1));

effect(mmap, openat, fstat, getdents64, read, close, write)
fn snap_list_entry(b:int, _k:int) -> int =
  let stop = rd64(b, 2424) in
  let pos = rd64(b, 2416) in
  let n = rd64(b, 2408) in
  (stop != 0 || pos >= n) ? (wr64(b, 2424, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = wr64(b, 2416, pos + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
    slen_at(b, name_off, 80) == 69 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = rd64(b, 2448) != 0 ?
        (let x0 = rd64(b, 2496) == 0 ? out_byte(b, 44) : b in
         let z1 = wr64(x0, 2496, 0) in
         let x1 = z1 != 999999999 ? out_byte(x0, 34) : x0 in
         let x2 = out_bytes(x1, name_off, 64) in
         out_byte(x2, 34)) :
        (let x1 = out_bytes(b, name_off, 64) in
         out_byte(x1, 10)) in
      wr64(b1, 2488, rd64(b1, 2488) + 1) != 999999999 ? b1 : b1) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn snap_list_loop(b:int, _k:int) -> int =
  let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
  n <= 0 ? b :
  (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
   z != 999999999 ? iterate(snap_list_entry, 512, b) : b);

effect(mmap)
fn snap_emit_step(b:int, i:int) -> int =
  let err = rd64(b, 2384) in
  err != 0 ? b :
  (let ent = 6553600 + i * 320 in
   let p = rd64(b, 2504) in
   let nlen = slen_at(b, ent + 144, 160) in
   let need = nlen + 1 + 64 + 1 + 64 + 1 in
   p + need > 1048575 ? (wr64(b, 2384, -1) != 999999999 ? b : b) :
   (let p0 = buf_app_bytes(b, 1310720, p, ent + 144, nlen, 1048575) in
    let p1 = buf_app_u8(b, 1310720, p0, 9, 1048575) in
    let p2 = buf_app_bytes(b, 1310720, p1, ent, 64, 1048575) in
    let p3 = buf_app_u8(b, 1310720, p2, 9, 1048575) in
    let p4 = buf_app_bytes(b, 1310720, p3, ent + 72, 64, 1048575) in
    let p5 = buf_app_u8(b, 1310720, p4, 10, 1048575) in
    wr64(b, 2504, p5) != 999999999 ? b : b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_list(b:int) -> int =
  let dfd = sys_openat(-100, b + 11648, 720896, 0) in
  dfd < 0 ? (let e = emit_err(b, 17330, 11648, 17341) in (e >= 0 ? 1 : 1)) :
  (let bo = out_reset(b) in
   let b1 = rd64(bo, 2448) != 0 ? out_cstr(bo, 17358) : bo in
   let z0 = wr64(b1, 2400, dfd) + wr64(b1, 2488, 0) + wr64(b1, 2496, 1) in
   let b2 = z0 != 999999999 ? iterate(snap_list_loop, 64, b1) : b1 in
   let cl = sys_close(dfd) in
   let b3 = (cl >= -999999999 && rd64(b2, 2448) != 0) ?
     (let x1 = out_cstr(b2, 16834) in
      let x2 = out_i64(x1, rd64(b2, 2488)) in
      out_cstr(x2, 16845)) : b2 in
   let fl = out_flush(b3, 1) in fl >= -999999999 ? 0 : 0);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_verify(b:int) -> int =
  let has_v = rd64(b, 2480) in
  (has_v == 0 || is_hex64_at(b, 14224, slen_at(b, 14224, 128)) == 0) ?
    (let e = emit_err(b, 17373, has_v != 0 ? 14224 : 17387, 17388) in (e >= 0 ? 2 : 2)) :
  (let b1 = make_sha_file(b, 12672, 14224, 16865) in
   let b2 = build_path4(b1, 10112, 8192, 16418, 12672, 0) in
   let sz = read_small_file(b2, 10112, 1310720, 1048575) in
   sz < 0 ? (let e = emit_err(b2, 17410, 14224, 17425) in (e >= 0 ? 1 : 1)) :
   (let b3 = sha256_hex_at(b2, 1310720, sz, 14096) in
    memeq_at(b3, 14096, 14224, 64) == 0 ?
      (let e = emit_err(b3, 17443, 14224, 17458) in (e >= 0 ? 1 : 1)) :
    (pin_snapshot_file(b3, 10112, 1, 8192) != 0 ?
      (let e = emit_err(b3, 17483, 14224, 17503) in (e >= 0 ? 1 : 1)) :
     (let syms = rd64(b3, 2344) in
      let bo = out_reset(b3) in
      let bo1 = rd64(bo, 2448) != 0 ?
        (let x1 = out_cstr(bo, 17533) in
         let x2 = out_bytes(x1, 14224, 64) in
         let x3 = out_cstr(x2, 17561) in
         let x4 = out_i64(x3, syms) in
         out_cstr(x4, 16845)) :
        (let x1 = out_cstr(bo, 17574) in
         let x2 = out_bytes(x1, 14224, 64) in
         let x3 = out_cstr(x2, 17613) in
         let x4 = out_i64(x3, syms) in
         out_byte(x4, 10)) in
      let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_create(b:int) -> int =
  collect_refs(b, 8192) != 0 ?
    (let e = emit_err(b, 17623, 8192, 17635) in (e >= 0 ? 1 : 1)) :
  (let b1 = sort_refs_by_name(b) in
   let cnt = rd64(b1, 2176) in
   let z0 = wr64(b1, 2504, 0) + wr64(b1, 2384, 0) in
   let b2 = (z0 != 999999999 && cnt > 0) ? iterate(snap_emit_step, cnt, b1) : b1 in
   rd64(b2, 2384) != 0 ?
     (let e = emit_err(b2, 17663, 8192, 17679) in (e >= 0 ? 1 : 1)) :
   (let slen = rd64(b2, 2504) in
    let b3 = sha256_hex_at(b2, 1310720, slen, 14096) in
    let b4 = make_sha_file(b3, 12672, 14096, 16865) in
    let b5 = build_path4(b4, 10112, 8192, 16418, 12672, 0) in
    let ex = openat_ro_nf(b5, 10112) in
    let wr_rc = ex >= 0 ?
      (let c0 = sys_close(ex) in (c0 >= -999999999 ? 0 : 0)) :
      write_file_atomic(b5, 11648, 10112, 1310720, slen, 1) in
    wr_rc != 0 ?
      (let e = emit_err(b5, 17701, 10112, 16479) in (e >= 0 ? 1 : 1)) :
    (let bo = out_reset(b5) in
     let bo1 = rd64(bo, 2448) != 0 ?
       (let x1 = out_cstr(bo, 17533) in
        let x2 = out_bytes(x1, 14096, 64) in
        let x3 = out_cstr(x2, 17561) in
        let x4 = out_i64(x3, cnt) in
        let x5 = out_cstr(x4, 17714) in
        let x6 = out_i64(x5, slen) in
        out_cstr(x6, 16845)) :
       (let x1 = out_cstr(bo, 17724) in
        let x2 = out_bytes(x1, 14096, 64) in
        let x3 = out_cstr(x2, 17613) in
        let x4 = out_i64(x3, cnt) in
        let x5 = out_cstr(x4, 17756) in
        let x6 = out_i64(x5, slen) in
        out_byte(x6, 10)) in
     let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17764, 85) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 12672) in
   let is_mode = (seq_at(b1, 12672, 17850, 16) != 0 ||
                  seq_at(b1, 12672, 17857, 16) != 0 ||
                  seq_at(b1, 12672, 17862, 16) != 0) ? 1 : 0 in
   let mode_off = is_mode != 0 ? 12672 : 17850 in
   let b2 = scopy_at(b1, 8704, mode_off, 32) in
   let idx = is_mode != 0 ? 3 : 2 in
   idx >= cli_argc() ?
     (let e = emit_err(b2, 17869, 17880, 17889) in (e >= 0 ? 2 : 2)) :
   (let b3 = copy_argv(b2, idx, 8192) in
    let z0 = wr64(b3, 2448, 0) + wr64(b3, 2480, 0) + wr64(b3, 2512, idx + 1) in
    let nrem = cli_argc() - (idx + 1) in
    let b4 = (z0 != 999999999 && nrem > 0) ? iterate(snap_arg_step, nrem, b3) : b3 in
    ensure_store_dirs(b4, 8192) != 0 ?
      (let e = emit_err(b4, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    (let b5 = build_path4(b4, 11648, 8192, 16418, 0, 0) in
     seq_at(b5, 8704, 17857, 16) != 0 ? cmd_snapshot_list(b5) :
     (seq_at(b5, 8704, 17862, 16) != 0 ? cmd_snapshot_verify(b5) : cmd_snapshot_create(b5)))));

// ---- cmd_gc: gc <store> [--dry-run] [--ignore-snapshots] [--json] ----
// Scalar slots: 2448=json, 2520=dry_run, 2528=ignore_snaps, 2536=parse_err
//               2544=scanned, 2552=live_found, 2560=deleted, 2568=freed_bytes, 2576=shard_dirty
effect(mmap)
fn gc_flag_step(b:int, i:int) -> int =
  let idx = 3 + i in
  (rd64(b, 2536) != 0 || idx >= cli_argc()) ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17907, 16) != 0 ? (wr64(b1, 2520, 1) != 999999999 ? b1 : b1) :
   (seq_at(b1, 12672, 17917, 32) != 0 ? (wr64(b1, 2528, 1) != 999999999 ? b1 : b1) :
    (seq_at(b1, 12672, 16887, 16) != 0 ? (wr64(b1, 2448, 1) != 999999999 ? b1 : b1) :
     (let e = emit_err(b1, 17936, 12672, 17947) in
      wr64(e, 2536, 2) != 999999999 ? e : e))));

effect(mmap)
fn gc_pin_refs_step(b:int, i:int) -> int =
  rd64(b, 2536) != 0 ? b :
  (let ent = 6553600 + i * 320 in
   live_sha_add(b, ent) < 0 ? (wr64(b, 2536, 1) != 999999999 ? b : b) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let z1 = wr64(b, 2544, rd64(b, 2544) + 1) in
      let b1 = z1 != 999999999 ? copy_bytes(b, 14096, name_off, 64) : b in
      let z2 = buf_set_byte(b1, 14096 + 64, 0) in
      (z2 != 999999999 && live_sha_contains(b1, 14096) != 0) ?
        (wr64(b1, 2552, rd64(b1, 2552) + 1) != 999999999 ? b1 : b1) :
        (let b2 = build_path4(b1, 10112, 11136, name_off, 0, 0) in
         let ofd = openat_ro_nf(b2, 10112) in
         let sz = ofd >= 0 ?
           (let s = fstat_size(b2, ofd) in let c0 = sys_close(ofd) in (c0 >= -999999999 && s >= 0 ? s : 0)) : 0 in
         rd64(b2, 2520) != 0 ?
           (let z3 = wr64(b2, 2560, rd64(b2, 2560) + 1) + wr64(b2, 2568, rd64(b2, 2568) + sz) in
            z3 != 999999999 ? b2 : b2) :
           (sys_unlink(b2 + 10112) == 0 ?
             (let z4 = wr64(b2, 2560, rd64(b2, 2560) + 1) + wr64(b2, 2568, rd64(b2, 2568) + sz) + wr64(b2, 2576, 1) in
              z4 != 999999999 ? b2 : b2) : b2))) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
   z != 999999999 ? iterate(gc_inner_entry, 512, b) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? (wr64(b, 2256, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2576, 0) in
       let b2 = z1 != 999999999 ? iterate(gc_inner_loop, 64, b1) : b1 in
       let cl = sys_close(sfd) in
       (cl >= -999999999 && rd64(b2, 2576) != 0) ? fsync_dir(b2, 11136) : b2)) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   z != 999999999 ? iterate(gc_outer_entry, 512, b) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_gc(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17987, 80) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let z0 = wr64(b1, 2448, 0) + wr64(b1, 2520, 0) + wr64(b1, 2528, 0) + wr64(b1, 2536, 0) +
            wr64(b1, 2184, 0) + wr64(b1, 2392, 0) +
            wr64(b1, 2544, 0) + wr64(b1, 2552, 0) + wr64(b1, 2560, 0) + wr64(b1, 2568, 0) in
   let nflags = cli_argc() - 3 in
   let b2 = (z0 != 999999999 && nflags > 0) ? iterate(gc_flag_step, nflags, b1) : b1 in
   rd64(b2, 2536) != 0 ? rd64(b2, 2536) :
   (ensure_store_dirs(b2, 8192) != 0 ?
     (let e = emit_err(b2, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    (collect_refs(b2, 8192) != 0 ?
      (let e = emit_err(b2, 17623, 8192, 17635) in (e >= 0 ? 1 : 1)) :
     (let rcnt = rd64(b2, 2176) in
      let b3 = rcnt > 0 ? iterate(gc_pin_refs_step, rcnt, b2) : b2 in
      rd64(b3, 2536) != 0 ?
        (let e = emit_err(b3, 18068, 8192, 18079) in (e >= 0 ? 1 : 1)) :
      ((rd64(b3, 2528) == 0 && pin_all_snapshots(b3, 8192) != 0) ?
        (let e = emit_err(b3, 18100, 8192, 18111) in (e >= 0 ? 1 : 1)) :
       (let b4 = build_path4(b3, 10624, 8192, 16398, 0, 0) in
        let rfd = sys_openat(-100, b4 + 10624, 720896, 0) in
        rfd < 0 ? (let e = emit_err(b4, 18137, 10624, 17341) in (e >= 0 ? 1 : 1)) :
        (let z1 = wr64(b4, 2208, rfd) in
         let b5 = z1 != 999999999 ? iterate(gc_outer_loop, 64, b4) : b4 in
         let cl = sys_close(rfd) in
         let bo = cl >= -999999999 ? out_reset(b5) : out_reset(b5) in
         let bo1 = rd64(bo, 2448) != 0 ?
           (let x1 = out_cstr(bo, 18147) in
            let x2 = out_i64(x1, rd64(bo, 2552)) in
            let x3 = out_cstr(x2, 18170) in
            let x4 = out_i64(x3, rd64(bo, 2184)) in
            let x5 = out_cstr(x4, 18181) in
            let x6 = out_i64(x5, rd64(bo, 2392)) in
            let x7 = out_cstr(x6, 18195) in
            let x8 = out_i64(x7, rd64(bo, 2544)) in
            let x9 = out_cstr(x8, 18207) in
            let x10 = out_i64(x9, rd64(bo, 2560)) in
            let x11 = out_cstr(x10, 18219) in
            let x12 = out_i64(x11, rd64(bo, 2568)) in
            let x13 = out_cstr(x12, 18235) in
            let x14 = out_cstr(x13, rd64(bo, 2520) != 0 ? 18247 : 18252) in
            out_cstr(x14, 16845)) :
           (let x1 = out_cstr(bo, 18258) in
            let x2 = out_i64(x1, rd64(bo, 2552)) in
            let x3 = out_cstr(x2, 18282) in
            let x4 = out_i64(x3, rd64(bo, 2184)) in
            let x5 = out_cstr(x4, 18291) in
            let x6 = out_i64(x5, rd64(bo, 2392)) in
            let x7 = out_cstr(x6, 18303) in
            let x8 = out_i64(x7, rd64(bo, 2544)) in
            let x9 = out_cstr(x8, 18313) in
            let x10 = out_i64(x9, rd64(bo, 2560)) in
            let x11 = out_cstr(x10, 18323) in
            let x12 = out_i64(x11, rd64(bo, 2568)) in
            let x13 = out_cstr(x12, 18337) in
            let x14 = out_i64(x13, rd64(bo, 2520)) in
            out_cstr(x14, 18347)) in
         let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0)))))));

// ---- cmd_export: export <store_dir> <bundle_file> [--have-file <path>] [--snapshot <sha>] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2472=skip_next, 2584=has_have, 2592=has_snap,
//               2600=rec_count, 2608=obj_count, 2616=obj_skipped, 2624=ref_count, 2632=snap_count, 2640=err
// Paths: 8192=store, 8704=bundle_path, 8960=have_path, 9472=snap_only
effect(mmap)
fn exp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (rd64(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (rd64(b, 2472) != 0 ? (wr64(b, 2472, 0) != 999999999 ? b : b) :
   (let b1 = copy_argv(b, idx, 12672) in
    (seq_at(b1, 12672, 18361, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 8960) in
       wr64(b2, 2584, 1) + wr64(b2, 2472, 1) != 999999999 ? b2 : b2) :
    ((seq_at(b1, 12672, 18373, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       wr64(b2, 2592, 1) + wr64(b2, 2472, 1) != 999999999 ? b2 : b2) :
     (seq_at(b1, 12672, 16887, 16) != 0 ?
       (wr64(b1, 2448, 1) != 999999999 ? b1 : b1) :
       (let e = emit_err(b1, 17936, 12672, 18384) in
        wr64(e, 2464, 2) != 999999999 ? e : e)))));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || rd64(b, 2640) != 0) ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      (z1 != 999999999 && live_sha_contains(b1, 14096) != 0) ?
        (wr64(b1, 2616, rd64(b1, 2616) + 1) != 999999999 ? b1 : b1) :
        (let b2 = build_path4(b1, 10112, 11136, name_off, 0, 0) in
         let bsz = read_small_file(b2, 10112, 262144, 1048576) in
         bsz < 0 ?
           (let e = emit_err(b2, 18418, 10112, 18429) in
            wr64(e, 2640, 1) != 999999999 ? e : e) :
         (bundle_append_rec(b2, 79, 14096, 64, 262144, bsz) != 0 ?
           (let e = emit_err(b2, 18451, 8704, 18465) in
            wr64(e, 2640, 1) != 999999999 ? e : e) :
           (wr64(b2, 2608, rd64(b2, 2608) + 1) + wr64(b2, 2600, rd64(b2, 2600) + 1) != 999999999 ? b2 : b2)))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? b :
   (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
    z != 999999999 ? iterate(exp_obj_inner_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2640) != 0) ? (wr64(b, 2256, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = z1 != 999999999 ? iterate(exp_obj_inner_loop, 64, b1) : b1 in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
    z != 999999999 ? iterate(exp_obj_outer_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || rd64(b, 2640) != 0) ? (wr64(b, 2264, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let b2 = z1 != 999999999 ? build_path4(b1, 10112, 11136, name_off, 0, 0) : b1 in
      let rsz = read_small_file(b2, 10112, 14352, 1024) in
      rsz < 0 ?
        (let e = emit_err(b2, 18491, 10112, 18429) in
         wr64(e, 2640, 1) != 999999999 ? e : e) :
      (bundle_append_rec(b2, 82, 14096, 64, 14352, rsz) != 0 ?
        (let e = emit_err(b2, 18451, 8704, 18465) in
         wr64(e, 2640, 1) != 999999999 ? e : e) :
        (wr64(b2, 2624, rd64(b2, 2624) + 1) + wr64(b2, 2600, rd64(b2, 2600) + 1) != 999999999 ? b2 : b2))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? b :
   (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
    z != 999999999 ? iterate(exp_ref_inner_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2640) != 0) ? (wr64(b, 2256, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = z1 != 999999999 ? iterate(exp_ref_inner_loop, 64, b1) : b1 in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
    z != 999999999 ? iterate(exp_ref_outer_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_entry(b:int, _k:int) -> int =
  let stop = rd64(b, 2424) in
  let pos = rd64(b, 2416) in
  let n = rd64(b, 2408) in
  (stop != 0 || pos >= n || rd64(b, 2640) != 0) ? (wr64(b, 2424, 1) != 999999999 ? b : b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = wr64(b, 2416, pos + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
    slen_at(b, name_off, 80) == 69 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let b2 = z1 != 999999999 ? build_path4(b1, 10112, 11648, name_off, 0, 0) : b1 in
      let ssz = read_small_file(b2, 10112, 1310720, 1048576) in
      ssz < 0 ?
        (let e = emit_err(b2, 18502, 10112, 18429) in
         wr64(e, 2640, 1) != 999999999 ? e : e) :
      (bundle_append_rec(b2, 83, 14096, 64, 1310720, ssz) != 0 ?
        (let e = emit_err(b2, 18451, 8704, 18465) in
         wr64(e, 2640, 1) != 999999999 ? e : e) :
        (wr64(b2, 2632, rd64(b2, 2632) + 1) + wr64(b2, 2600, rd64(b2, 2600) + 1) != 999999999 ? b2 : b2))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
   n <= 0 ? b :
   (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
    z != 999999999 ? iterate(exp_snap_entry, 512, b) : b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_export(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18514, 109) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2464, 0) + wr64(b2, 2472, 0) +
            wr64(b2, 2584, 0) + wr64(b2, 2592, 0) +
            wr64(b2, 2600, 0) + wr64(b2, 2608, 0) + wr64(b2, 2616, 0) +
            wr64(b2, 2624, 0) + wr64(b2, 2632, 0) + wr64(b2, 2640, 0) +
            wr64(b2, 2184, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 != 999999999 && nflags > 0) ? iterate(exp_flag_step, nflags, b2) : b2 in
   rd64(b3, 2464) != 0 ? rd64(b3, 2464) :
   (ensure_store_dirs(b3, 8192) != 0 ?
     (let e = emit_err(b3, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    ((rd64(b3, 2584) != 0 && load_have_file(b3, 8960) < 0) ?
      (let e = emit_err(b3, 18624, 8960, 18636) in (e >= 0 ? 1 : 1)) :
     // Init bundle header: "GSSR0001" + 8 zero bytes at G_BUNDLE(2359296)
     (let bh = copy_bytes(b3, 2359296, 18657, 8) in
      let bz = wr64(bh, 2359296 + 8, 0) + wr64(bh, 2440, 16) in
      // 1. objects
      let bo1 = bz != 999999999 ? build_path4(bh, 10624, 8192, 16398, 0, 0) : bh in
      let rfd1 = sys_openat(-100, bo1 + 10624, 720896, 0) in
      let bo2 = rfd1 >= 0 ?
        (let zz = wr64(bo1, 2208, rfd1) in
         let bx = zz != 999999999 ? iterate(exp_obj_outer_loop, 64, bo1) : bo1 in
         let c1 = sys_close(rfd1) in c1 >= -999999999 ? bx : bx) : bo1 in
      rd64(bo2, 2640) != 0 ? 1 :
      // 2. refs
      (let br1 = build_path4(bo2, 10624, 8192, 16406, 0, 0) in
       let rfd2 = sys_openat(-100, br1 + 10624, 720896, 0) in
       let br2 = rfd2 >= 0 ?
         (let zz = wr64(br1, 2208, rfd2) in
          let bx = zz != 999999999 ? iterate(exp_ref_outer_loop, 64, br1) : br1 in
          let c2 = sys_close(rfd2) in c2 >= -999999999 ? bx : bx) : br1 in
       rd64(br2, 2640) != 0 ? 1 :
       // 3. snapshots
       (let bs1 = build_path4(br2, 11648, 8192, 16418, 0, 0) in
        let bs2 = rd64(bs1, 2592) != 0 ?
          (is_hex64_at(bs1, 9472, slen_at(bs1, 9472, 128)) == 0 ?
             (let e = emit_err(bs1, 17373, 9472, 17388) in
              wr64(e, 2640, 2) != 999999999 ? e : e) :
           (let bx = make_sha_file(bs1, 12672, 9472, 16865) in
            let by = build_path4(bx, 10112, 11648, 12672, 0, 0) in
            let ssz = read_small_file(by, 10112, 1310720, 1048576) in
            ssz < 0 ?
              (let e = emit_err(by, 17410, 9472, 17425) in
               wr64(e, 2640, 1) != 999999999 ? e : e) :
            (bundle_append_rec(by, 83, 9472, 64, 1310720, ssz) != 0 ?
              (let e = emit_err(by, 18451, 8704, 18465) in
               wr64(e, 2640, 1) != 999999999 ? e : e) :
              (wr64(by, 2632, rd64(by, 2632) + 1) + wr64(by, 2600, rd64(by, 2600) + 1) != 999999999 ? by : by)))) :
          (let dfd = sys_openat(-100, bs1 + 11648, 720896, 0) in
           dfd >= 0 ?
             (let zz = wr64(bs1, 2400, dfd) in
              let bx = zz != 999999999 ? iterate(exp_snap_loop, 64, bs1) : bs1 in
              let c3 = sys_close(dfd) in c3 >= -999999999 ? bx : bx) : bs1) in
        rd64(bs2, 2640) != 0 ? rd64(bs2, 2640) :
        (let rcnt = rd64(bs2, 2600) in
         let bpos = rd64(bs2, 2440) in
         let zw = wr32(bs2, 2359296 + 8, rcnt) in
         let bt = zw != 999999999 ? sha256_raw_at(bs2, 2359296, bpos, 14032) : bs2 in
         let bt1 = copy_bytes(bt, 2359296 + bpos, 14032, 32) in
         let bt2 = hex_encode32(bt1, 14032, 14096) in
         let total_len = bpos + 32 in
         write_file_atomic(bt2, 0, 8704, 2359296, total_len, 0) != 0 ?
           (let e = emit_err(bt2, 18666, 8704, 16479) in (e >= 0 ? 1 : 1)) :
         (let bo = out_reset(bt2) in
          let bo_f = rd64(bo, 2448) != 0 ?
            (let x1 = out_cstr(bo, 18681) in
             let x2 = out_i64(x1, rd64(bo, 2608)) in
             let x3 = out_cstr(x2, 18707) in
             let x4 = out_i64(x3, rd64(bo, 2616)) in
             let x5 = out_cstr(x4, 18719) in
             let x6 = out_i64(x5, rd64(bo, 2624)) in
             let x7 = out_cstr(x6, 18181) in
             let x8 = out_i64(x7, rd64(bo, 2632)) in
             let x9 = out_cstr(x8, 17714) in
             let x10 = out_i64(x9, total_len) in
             let x11 = out_cstr(x10, 18728) in
             let x12 = out_bytes(x11, 14096, 64) in
             out_cstr(x12, 18747)) :
            (let x1 = out_cstr(bo, 18768) in
             let x2 = out_i64(x1, rd64(bo, 2608)) in
             let x3 = out_cstr(x2, 18799) in
             let x4 = out_i64(x3, rd64(bo, 2616)) in
             let x5 = out_cstr(x4, 18809) in
             let x6 = out_i64(x5, rd64(bo, 2624)) in
             let x7 = out_cstr(x6, 18291) in
             let x8 = out_i64(x7, rd64(bo, 2632)) in
             let x9 = out_cstr(x8, 17756) in
             let x10 = out_i64(x9, total_len) in
             let x11 = out_cstr(x10, 18816) in
             let x12 = out_bytes(x11, 14096, 64) in
             out_byte(x12, 10)) in
          let fl = out_flush(bo_f, 1) in fl >= -999999999 ? 0 : 0))))))));

// ---- cmd_import: import <store_dir> <bundle_file> [--dry-run] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2520=dry_run, 2648=payload_len, 2656=rec_count,
//               2664=bp, 2672=ierr, 2680=obj_new, 2688=obj_dup, 2696=snap_new, 2704=ref_swapped, 2712=phase
effect(mmap)
fn imp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (rd64(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17907, 16) != 0 ? (wr64(b1, 2520, 1) != 999999999 ? b1 : b1) :
   (seq_at(b1, 12672, 16887, 16) != 0 ? (wr64(b1, 2448, 1) != 999999999 ? b1 : b1) :
    (let e = emit_err(b1, 17936, 12672, 18825) in
     wr64(e, 2464, 2) != 999999999 ? e : e)));

effect(mmap, write)
fn imp_val_step(b:int, _i:int) -> int =
  rd64(b, 2672) != 0 ? b :
  (let p = rd64(b, 2664) in
   let plen = rd64(b, 2648) in
   p + 12 > plen ?
     (let e = emit_err(b, 18846, 8704, 18863) in
      wr64(e, 2672, 3) != 999999999 ? e : e) :
   (let base = 2359296 + p in
    let rtype = buf_byte(b, base) in
    let id_len = rd32(b, base + 4) in
    let data_len = rd32(b, base + 8) in
    let p2 = p + 12 in
    (id_len != 64 || p2 + id_len + data_len + 32 > plen) ?
      (let e = emit_err(b, 18846, 8704, 18884) in
       wr64(e, 2672, 3) != 999999999 ? e : e) :
    (let id_off = 2359296 + p2 in
     is_hex64_at(b, id_off, 64) == 0 ?
       (let e = emit_err(b, 18846, 8704, 18906) in
        wr64(e, 2672, 3) != 999999999 ? e : e) :
     (let data_off = id_off + id_len in
      let dig_off = data_off + data_len in
      let b1 = sha256_raw_at(b, data_off, data_len, 14032) in
      memeq_at(b1, 14032, dig_off, 32) == 0 ?
        (let e = emit_err(b1, 18846, 8704, 18924) in
         wr64(e, 2672, 3) != 999999999 ? e : e) :
      ((rtype == 79 || rtype == 83) ?
        (let b2 = hex_encode32(b1, 14032, 14096) in
         memeq_at(b2, 14096, id_off, 64) == 0 ?
           (let e = emit_err(b2, 18846, 8704, 18947) in
            wr64(e, 2672, 3) != 999999999 ? e : e) :
           (wr64(b2, 2664, p2 + id_len + data_len + 32) != 999999999 ? b2 : b2)) :
       (rtype != 82 ?
         (let e = emit_err(b1, 18846, 8704, 18967) in
          wr64(e, 2672, 3) != 999999999 ? e : e) :
         (wr64(b1, 2664, p2 + id_len + data_len + 32) != 999999999 ? b1 : b1)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn imp_apply_step(b:int, _i:int) -> int =
  rd64(b, 2672) != 0 ? b :
  (let p = rd64(b, 2664) in
   let base = 2359296 + p in
   let rtype = buf_byte(b, base) in
   let id_len = rd32(b, base + 4) in
   let data_len = rd32(b, base + 8) in
   let p2 = p + 12 in
   let b0 = copy_bytes(b, 14096, 2359296 + p2, 64) in
   let z0 = buf_set_byte(b0, 14096 + 64, 0) + wr64(b0, 2664, p2 + id_len + data_len + 32) in
   let data_off = 2359296 + p2 + id_len in
   let phase = rd64(b0, 2712) in
   let dry = rd64(b0, 2520) in
   (z0 != 999999999 && phase == 0 && rtype == 79) ?
     (dry != 0 ? (wr64(b0, 2680, rd64(b0, 2680) + 1) != 999999999 ? b0 : b0) :
      (let b1 = make_shard2(b0, 13704, 14096) in
       let b2 = build_path4(b1, 10624, 8192, 16398, 13704, 0) in
       let b3 = make_sha_file(b2, 12672, 14096, 16600) in
       let b4 = build_path4(b3, 10112, 10624, 12672, 0, 0) in
       mkdir_ok(b4, 10624) != 0 ?
         (let e = emit_err(b4, 16465, 10624, 18987) in wr64(e, 2672, 1) != 999999999 ? e : e) :
       (let ex = openat_ro_nf(b4, 10112) in
        ex >= 0 ?
          (let c0 = sys_close(ex) in (c0 >= -999999999 && wr64(b4, 2688, rd64(b4, 2688) + 1) != 999999999) ? b4 : b4) :
          (write_file_atomic(b4, 10624, 10112, data_off, data_len, 1) != 0 ?
            (let e = emit_err(b4, 16605, 10112, 16479) in wr64(e, 2672, 1) != 999999999 ? e : e) :
            (wr64(b4, 2680, rd64(b4, 2680) + 1) != 999999999 ? b4 : b4))))) :
   ((phase == 0 && rtype == 83) ?
     (dry != 0 ? (wr64(b0, 2696, rd64(b0, 2696) + 1) != 999999999 ? b0 : b0) :
      (let b1 = build_path4(b0, 11648, 8192, 16418, 0, 0) in
       let b2 = make_sha_file(b1, 12672, 14096, 16865) in
       let b3 = build_path4(b2, 10112, 11648, 12672, 0, 0) in
       let ex = openat_ro_nf(b3, 10112) in
       ex >= 0 ?
         (let c0 = sys_close(ex) in c0 >= -999999999 ? b3 : b3) :
         (write_file_atomic(b3, 11648, 10112, data_off, data_len, 1) != 0 ?
           (let e = emit_err(b3, 17701, 10112, 16479) in wr64(e, 2672, 1) != 999999999 ? e : e) :
           (wr64(b3, 2696, rd64(b3, 2696) + 1) != 999999999 ? b3 : b3)))) :
   ((phase == 1 && rtype == 82) ?
     (dry != 0 ? (wr64(b0, 2704, rd64(b0, 2704) + 1) != 999999999 ? b0 : b0) :
      (let b1 = make_shard2(b0, 13696, 14096) in
       let b2 = build_path4(b1, 11136, 8192, 16406, 13696, 0) in
       let b3 = make_sha_file(b2, 12672, 14096, 16551) in
       let b4 = build_path4(b3, 10112, 11136, 12672, 0, 0) in
       mkdir_ok(b4, 11136) != 0 ?
         (let e = emit_err(b4, 16465, 11136, 18987) in wr64(e, 2672, 1) != 999999999 ? e : e) :
       (write_file_atomic(b4, 11136, 10112, data_off, data_len, 1) != 0 ?
         (let e = emit_err(b4, 16617, 10112, 16479) in wr64(e, 2672, 1) != 999999999 ? e : e) :
         (wr64(b4, 2704, rd64(b4, 2704) + 1) != 999999999 ? b4 : b4)))) : b0)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_import(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18999, 81) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2464, 0) + wr64(b2, 2520, 0) +
            wr64(b2, 2672, 0) + wr64(b2, 2680, 0) + wr64(b2, 2688, 0) +
            wr64(b2, 2696, 0) + wr64(b2, 2704, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 != 999999999 && nflags > 0) ? iterate(imp_flag_step, nflags, b2) : b2 in
   rd64(b3, 2464) != 0 ? rd64(b3, 2464) :
   (let total_len = read_small_file(b3, 8704, 2359296, 4194304) in
    total_len < 0 ? (let e = emit_err(b3, 19081, 8704, 19095) in (e >= 0 ? 1 : 1)) :
    ((total_len < 48 || memeq_at(b3, 2359296, 18657, 8) == 0) ?
      (let e = emit_err(b3, 18846, 8704, 19122) in (e >= 0 ? 3 : 3)) :
     (let plen = total_len - 32 in
      let b4 = sha256_raw_at(b3, 2359296, plen, 14032) in
      memeq_at(b4, 14032, 2359296 + plen, 32) == 0 ?
        (let e = emit_err(b4, 18846, 8704, 19145) in (e >= 0 ? 3 : 3)) :
      (let rcnt = rd32(b4, 2359296 + 8) in
       let z1 = wr64(b4, 2648, plen) + wr64(b4, 2656, rcnt) + wr64(b4, 2664, 16) + wr64(b4, 2672, 0) in
       let b5 = (z1 != 999999999 && rcnt > 0) ? iterate(imp_val_step, rcnt, b4) : b4 in
       rd64(b5, 2672) != 0 ? rd64(b5, 2672) :
       (rd64(b5, 2664) != plen ?
         (let e = emit_err(b5, 18846, 8704, 19168) in (e >= 0 ? 3 : 3)) :
       ((rd64(b5, 2520) == 0 && ensure_store_dirs(b5, 8192) != 0) ?
         (let e = emit_err(b5, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
        (let z2 = wr64(b5, 2712, 0) + wr64(b5, 2664, 16) in
         let b6 = (z2 != 999999999 && rcnt > 0) ? iterate(imp_apply_step, rcnt, b5) : b5 in
         rd64(b6, 2672) != 0 ? rd64(b6, 2672) :
         (let z3 = wr64(b6, 2712, 1) + wr64(b6, 2664, 16) in
          let b7 = (z3 != 999999999 && rcnt > 0) ? iterate(imp_apply_step, rcnt, b6) : b6 in
          rd64(b7, 2672) != 0 ? rd64(b7, 2672) :
          (let bo = out_reset(b7) in
           let bo1 = rd64(bo, 2448) != 0 ?
             (let x1 = out_cstr(bo, 19185) in
              let x2 = out_i64(x1, rd64(bo, 2680)) in
              let x3 = out_cstr(x2, 19215) in
              let x4 = out_i64(x3, rd64(bo, 2688)) in
              let x5 = out_cstr(x4, 19231) in
              let x6 = out_i64(x5, rd64(bo, 2704)) in
              let x7 = out_cstr(x6, 19248) in
              let x8 = out_i64(x7, rd64(bo, 2696)) in
              let x9 = out_cstr(x8, 18235) in
              let x10 = out_cstr(x9, rd64(bo, 2520) != 0 ? 18247 : 18252) in
              out_cstr(x10, 16845)) :
             (let x1 = out_cstr(bo, 19266) in
              let x2 = out_i64(x1, rd64(bo, 2680)) in
              let x3 = out_cstr(x2, 19301) in
              let x4 = out_i64(x3, rd64(bo, 2688)) in
              let x5 = out_cstr(x4, 19315) in
              let x6 = out_i64(x5, rd64(bo, 2704)) in
              let x7 = out_cstr(x6, 19330) in
              let x8 = out_i64(x7, rd64(bo, 2696)) in
              let x9 = out_cstr(x8, 18337) in
              let x10 = out_i64(x9, rd64(bo, 2520)) in
              out_cstr(x10, 18347)) in
           let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0))))))))));

// ---- cmd_stress_1000: stress-1000 <store_dir> [--json] ----
// G_PIDS at 196608 (64 * 8), G_STATUS at 197120 (4 B), G_CHILD_SYM at 197184, G_CHILD_BODY at 197248
// Scalar slots: 2448=json, 2720=t0, 2728=tx_ok, 2736=base, 2744=n, 2752=race_ok, 2760=race_conflict
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_fork_step(b:int, k:int) -> int =
  let id = rd64(b, 2736) + k in
  let pid = sys_fork() in
  pid == 0 ?
    (let p0 = buf_app_cstr(b, 197184, 0, 19346, 60) in
     let p1 = buf_append_i64(b, 197184, p0, id) in
     let q0 = p1 >= 0 ? buf_app_cstr(b, 197248, 0, 19357, 200) : 0 in
     let q1 = buf_app_cstr(b, 197248, q0, 197184, 200) in
     let q2 = buf_app_cstr(b, 197248, q1, 19361, 200) in
     let q3 = buf_append_i64(b, 197248, q2, id) in
     let q4 = buf_app_cstr(b, 197248, q3, 19383, 250) in
     let rc = do_cas_put(b, 8192, 197184, 197248, q4, 16556, 0, 1) in
     let ex = sys_exit(rc) in ex >= -999999999 ? b : b) :
    (wr64(b, 196608 + k * 8, pid) != 999999999 ? b : b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_wait_step(b:int, k:int) -> int =
  let pid = rd64(b, 196608 + k * 8) in
  let z0 = wr32(b, 197120, 1) in
  let wr = (z0 != 999999999 && pid > 0) ? sys_wait4(pid, b + 197120, 0, 0) : -1 in
  (wr > 0 && rd32(b, 197120) == 0) ?
    (wr64(b, 2728, rd64(b, 2728) + 1) != 999999999 ? b : b) : b;

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_batch_step(b:int, bi:int) -> int =
  let base = bi * 40 in
  let z0 = wr64(b, 2736, base) + wr64(b, 2744, 40) in
  let b1 = z0 != 999999999 ? iterate(s1000_fork_step, 40, b) : b in
  iterate(s1000_wait_step, 40, b1);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_race_fork_step(b:int, k:int) -> int =
  let pid = sys_fork() in
  pid == 0 ?
    (let q0 = buf_app_cstr(b, 197248, 0, 19386, 200) in
     let q1 = buf_append_i64(b, 197248, q0, k + 100) in
     let q2 = buf_app_cstr(b, 197248, q1, 19383, 250) in
     let rc = do_cas_put(b, 8192, 19426, 197248, q2, 16556, 0, 1) in
     let ex = sys_exit(rc) in ex >= -999999999 ? b : b) :
    (wr64(b, 196608 + k * 8, pid) != 999999999 ? b : b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_race_wait_step(b:int, k:int) -> int =
  let pid = rd64(b, 196608 + k * 8) in
  let z0 = wr32(b, 197120, -1) in
  let wr = (z0 != 999999999 && pid > 0) ? sys_wait4(pid, b + 197120, 0, 0) : -1 in
  wr <= 0 ? b :
  (let ec = (rd32(b, 197120) >> 8) & 255 in
   ec == 0 ? (wr64(b, 2752, rd64(b, 2752) + 1) != 999999999 ? b : b) :
   (ec == 3 ? (wr64(b, 2760, rd64(b, 2760) + 1) != 999999999 ? b : b) : b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn cmd_stress_1000(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 19442, 60) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let json_m = (cli_argc() >= 4) ?
     (let bx = copy_argv(b1, 3, 12672) in seq_at(bx, 12672, 16887, 16) != 0 ? 1 : 0) : 0 in
   let z0 = wr64(b1, 2448, json_m) + wr64(b1, 2728, 0) + wr64(b1, 2752, 0) + wr64(b1, 2760, 0) in
   (z0 != 999999999 && ensure_store_dirs(b1, 8192) != 0) ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let t0 = now_ms(b1) in
    let b2 = iterate(s1000_batch_step, 25, b1) in
    let b3 = iterate(s1000_race_fork_step, 4, b2) in
    let b4 = iterate(s1000_race_wait_step, 4, b3) in
    let elapsed = now_ms(b4) - t0 in
    let tx_ok = rd64(b4, 2728) in
    let race_ok = rd64(b4, 2752) in
    let race_conf = rd64(b4, 2760) in
    let cas_race_pass = (race_ok == 1 && race_conf == 3) ? 1 : 0 in
    let br = build_path4(b4, 9600, 8192, 16406, 0, 0) in
    let indexed = count_suffix_files(br, 9600, 16551, 0, 0) in
    let bl = build_path4(br, 9600, 8192, 16411, 0, 0) in
    let leases_left = count_suffix_files(bl, 9600, 16506, 0, 0) in
    let pass = (tx_ok == 1000 && cas_race_pass != 0 && indexed == 1001 && leases_left == 0) ? 1 : 0 in
    let bo = out_reset(bl) in
    let bo1 = rd64(bo, 2448) != 0 ?
      (let x1 = out_cstr(bo, 19503) in
       let x2 = out_cstr(x1, pass != 0 ? 19515 : 19520) in
       let x3 = out_cstr(x2, 19525) in
       let x4 = out_i64(x3, tx_ok) in
       let x5 = out_cstr(x4, 19536) in
       let x6 = out_i64(x5, race_ok) in
       let x7 = out_cstr(x6, 19568) in
       let x8 = out_i64(x7, race_conf) in
       let x9 = out_cstr(x8, 19590) in
       let x10 = out_i64(x9, indexed) in
       let x11 = out_cstr(x10, 19602) in
       let x12 = out_i64(x11, leases_left) in
       let x13 = out_cstr(x12, 19618) in
       let x14 = out_i64(x13, elapsed) in
       out_cstr(x14, 16845)) :
      (let x1 = out_cstr(bo, pass != 0 ? 19633 : 19659) in
       let x2 = out_cstr(x1, 19685) in
       let x3 = out_i64(x2, tx_ok) in
       let x4 = out_cstr(x3, 19690) in
       let x5 = out_i64(x4, race_ok) in
       let x6 = out_byte(x5, 47) in
       let x7 = out_i64(x6, race_conf) in
       let x8 = out_cstr(x7, 19706) in
       let x9 = out_i64(x8, indexed) in
       let x10 = out_cstr(x9, 19716) in
       let x11 = out_i64(x10, leases_left) in
       let x12 = out_cstr(x11, 19730) in
       let x13 = out_i64(x12, elapsed) in
       out_byte(x13, 10)) in
    let fl = out_flush(bo1, 1) in
    (fl >= -999999999 && pass != 0) ? 0 : 1));

// ---- Pool initializer placeholder (injected by assemble.py) ----
effect(mmap)
fn init_pool_0(b:int) -> int =
  let z = buf_set_byte(b, 16384, 71) + buf_set_byte(b, 16385, 83) + buf_set_byte(b, 16386, 95) + buf_set_byte(b, 16387, 69) + buf_set_byte(b, 16388, 82) + buf_set_byte(b, 16389, 82) + buf_set_byte(b, 16390, 124) + buf_set_byte(b, 16392, 46) + buf_set_byte(b, 16393, 116) + buf_set_byte(b, 16394, 109) + buf_set_byte(b, 16395, 112) + buf_set_byte(b, 16396, 46) + buf_set_byte(b, 16398, 111) + buf_set_byte(b, 16399, 98) + buf_set_byte(b, 16400, 106) + buf_set_byte(b, 16401, 101) + buf_set_byte(b, 16402, 99) + buf_set_byte(b, 16403, 116) + buf_set_byte(b, 16404, 115) + buf_set_byte(b, 16406, 114) + buf_set_byte(b, 16407, 101) + buf_set_byte(b, 16408, 102) + buf_set_byte(b, 16409, 115) + buf_set_byte(b, 16411, 108) + buf_set_byte(b, 16412, 101) + buf_set_byte(b, 16413, 97) + buf_set_byte(b, 16414, 115) + buf_set_byte(b, 16415, 101) + buf_set_byte(b, 16416, 115) + buf_set_byte(b, 16418, 115) + buf_set_byte(b, 16419, 110) + buf_set_byte(b, 16420, 97) + buf_set_byte(b, 16421, 112) + buf_set_byte(b, 16422, 115) + buf_set_byte(b, 16423, 104) + buf_set_byte(b, 16424, 111) + buf_set_byte(b, 16425, 116) + buf_set_byte(b, 16426, 115) + buf_set_byte(b, 16428, 69) + buf_set_byte(b, 16429, 95) + buf_set_byte(b, 16430, 83) + buf_set_byte(b, 16431, 84) + buf_set_byte(b, 16432, 79) + buf_set_byte(b, 16433, 82) + buf_set_byte(b, 16434, 69) + buf_set_byte(b, 16435, 95) + buf_set_byte(b, 16436, 73) + buf_set_byte(b, 16437, 78) + buf_set_byte(b, 16438, 73) + buf_set_byte(b, 16439, 84) + buf_set_byte(b, 16441, 99) + buf_set_byte(b, 16442, 104) + buf_set_byte(b, 16443, 101) + buf_set_byte(b, 16444, 99) + buf_set_byte(b, 16445, 107) + buf_set_byte(b, 16446, 95) + buf_set_byte(b, 16447, 115) + buf_set_byte(b, 16448, 116) + buf_set_byte(b, 16449, 111) + buf_set_byte(b, 16450, 114) + buf_set_byte(b, 16451, 101) + buf_set_byte(b, 16452, 95) + buf_set_byte(b, 16453, 112) + buf_set_byte(b, 16454, 101) + buf_set_byte(b, 16455, 114) + buf_set_byte(b, 16456, 109) + buf_set_byte(b, 16457, 105) + buf_set_byte(b, 16458, 115) + buf_set_byte(b, 16459, 115) + buf_set_byte(b, 16460, 105) + buf_set_byte(b, 16461, 111) + buf_set_byte(b, 16462, 110) + buf_set_byte(b, 16463, 115) + buf_set_byte(b, 16465, 69) + buf_set_byte(b, 16466, 95) + buf_set_byte(b, 16467, 83) + buf_set_byte(b, 16468, 72) + buf_set_byte(b, 16469, 65) + buf_set_byte(b, 16470, 82) + buf_set_byte(b, 16471, 68) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  let z = buf_set_byte(b, 16472, 95) + buf_set_byte(b, 16473, 77) + buf_set_byte(b, 16474, 75) + buf_set_byte(b, 16475, 68) + buf_set_byte(b, 16476, 73) + buf_set_byte(b, 16477, 82) + buf_set_byte(b, 16479, 99) + buf_set_byte(b, 16480, 104) + buf_set_byte(b, 16481, 101) + buf_set_byte(b, 16482, 99) + buf_set_byte(b, 16483, 107) + buf_set_byte(b, 16484, 95) + buf_set_byte(b, 16485, 100) + buf_set_byte(b, 16486, 105) + buf_set_byte(b, 16487, 115) + buf_set_byte(b, 16488, 107) + buf_set_byte(b, 16489, 95) + buf_set_byte(b, 16490, 115) + buf_set_byte(b, 16491, 112) + buf_set_byte(b, 16492, 97) + buf_set_byte(b, 16493, 99) + buf_set_byte(b, 16494, 101) + buf_set_byte(b, 16495, 95) + buf_set_byte(b, 16496, 97) + buf_set_byte(b, 16497, 110) + buf_set_byte(b, 16498, 100) + buf_set_byte(b, 16499, 95) + buf_set_byte(b, 16500, 112) + buf_set_byte(b, 16501, 101) + buf_set_byte(b, 16502, 114) + buf_set_byte(b, 16503, 109) + buf_set_byte(b, 16504, 115) + buf_set_byte(b, 16506, 46) + buf_set_byte(b, 16507, 108) + buf_set_byte(b, 16508, 101) + buf_set_byte(b, 16509, 97) + buf_set_byte(b, 16510, 115) + buf_set_byte(b, 16511, 101) + buf_set_byte(b, 16513, 69) + buf_set_byte(b, 16514, 95) + buf_set_byte(b, 16515, 76) + buf_set_byte(b, 16516, 69) + buf_set_byte(b, 16517, 65) + buf_set_byte(b, 16518, 83) + buf_set_byte(b, 16519, 69) + buf_set_byte(b, 16520, 95) + buf_set_byte(b, 16521, 66) + buf_set_byte(b, 16522, 85) + buf_set_byte(b, 16523, 83) + buf_set_byte(b, 16524, 89) + buf_set_byte(b, 16526, 114) + buf_set_byte(b, 16527, 101) + buf_set_byte(b, 16528, 116) + buf_set_byte(b, 16529, 114) + buf_set_byte(b, 16530, 121) + buf_set_byte(b, 16531, 95) + buf_set_byte(b, 16532, 115) + buf_set_byte(b, 16533, 121) + buf_set_byte(b, 16534, 109) + buf_set_byte(b, 16535, 98) + buf_set_byte(b, 16536, 111) + buf_set_byte(b, 16537, 108) + buf_set_byte(b, 16538, 95) + buf_set_byte(b, 16539, 116) + buf_set_byte(b, 16540, 114) + buf_set_byte(b, 16541, 97) + buf_set_byte(b, 16542, 110) + buf_set_byte(b, 16543, 115) + buf_set_byte(b, 16544, 97) + buf_set_byte(b, 16545, 99) + buf_set_byte(b, 16546, 116) + buf_set_byte(b, 16547, 105) + buf_set_byte(b, 16548, 111) + buf_set_byte(b, 16549, 110) + buf_set_byte(b, 16551, 46) + buf_set_byte(b, 16552, 114) + buf_set_byte(b, 16553, 101) + buf_set_byte(b, 16554, 102) + buf_set_byte(b, 16556, 78) + buf_set_byte(b, 16557, 79) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  let z = buf_set_byte(b, 16558, 78) + buf_set_byte(b, 16559, 69) + buf_set_byte(b, 16561, 69) + buf_set_byte(b, 16562, 95) + buf_set_byte(b, 16563, 67) + buf_set_byte(b, 16564, 65) + buf_set_byte(b, 16565, 83) + buf_set_byte(b, 16566, 95) + buf_set_byte(b, 16567, 67) + buf_set_byte(b, 16568, 79) + buf_set_byte(b, 16569, 78) + buf_set_byte(b, 16570, 70) + buf_set_byte(b, 16571, 76) + buf_set_byte(b, 16572, 73) + buf_set_byte(b, 16573, 67) + buf_set_byte(b, 16574, 84) + buf_set_byte(b, 16576, 114) + buf_set_byte(b, 16577, 101) + buf_set_byte(b, 16578, 108) + buf_set_byte(b, 16579, 111) + buf_set_byte(b, 16580, 97) + buf_set_byte(b, 16581, 100) + buf_set_byte(b, 16582, 95) + buf_set_byte(b, 16583, 115) + buf_set_byte(b, 16584, 121) + buf_set_byte(b, 16585, 109) + buf_set_byte(b, 16586, 98) + buf_set_byte(b, 16587, 111) + buf_set_byte(b, 16588, 108) + buf_set_byte(b, 16589, 95) + buf_set_byte(b, 16590, 97) + buf_set_byte(b, 16591, 110) + buf_set_byte(b, 16592, 100) + buf_set_byte(b, 16593, 95) + buf_set_byte(b, 16594, 114) + buf_set_byte(b, 16595, 101) + buf_set_byte(b, 16596, 116) + buf_set_byte(b, 16597, 114) + buf_set_byte(b, 16598, 121) + buf_set_byte(b, 16600, 46) + buf_set_byte(b, 16601, 115) + buf_set_byte(b, 16602, 121) + buf_set_byte(b, 16603, 109) + buf_set_byte(b, 16605, 69) + buf_set_byte(b, 16606, 95) + buf_set_byte(b, 16607, 79) + buf_set_byte(b, 16608, 66) + buf_set_byte(b, 16609, 74) + buf_set_byte(b, 16610, 95) + buf_set_byte(b, 16611, 87) + buf_set_byte(b, 16612, 82) + buf_set_byte(b, 16613, 73) + buf_set_byte(b, 16614, 84) + buf_set_byte(b, 16615, 69) + buf_set_byte(b, 16617, 69) + buf_set_byte(b, 16618, 95) + buf_set_byte(b, 16619, 82) + buf_set_byte(b, 16620, 69) + buf_set_byte(b, 16621, 70) + buf_set_byte(b, 16622, 95) + buf_set_byte(b, 16623, 83) + buf_set_byte(b, 16624, 87) + buf_set_byte(b, 16625, 65) + buf_set_byte(b, 16626, 80) + buf_set_byte(b, 16628, 123) + buf_set_byte(b, 16629, 34) + buf_set_byte(b, 16630, 115) + buf_set_byte(b, 16631, 116) + buf_set_byte(b, 16632, 97) + buf_set_byte(b, 16633, 116) + buf_set_byte(b, 16634, 117) + buf_set_byte(b, 16635, 115) + buf_set_byte(b, 16636, 34) + buf_set_byte(b, 16637, 58) + buf_set_byte(b, 16638, 34) + buf_set_byte(b, 16639, 67) + buf_set_byte(b, 16640, 79) + buf_set_byte(b, 16641, 77) + buf_set_byte(b, 16642, 77) + buf_set_byte(b, 16643, 73) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_3(b:int) -> int =
  let z = buf_set_byte(b, 16644, 84) + buf_set_byte(b, 16645, 34) + buf_set_byte(b, 16646, 44) + buf_set_byte(b, 16647, 34) + buf_set_byte(b, 16648, 115) + buf_set_byte(b, 16649, 121) + buf_set_byte(b, 16650, 109) + buf_set_byte(b, 16651, 98) + buf_set_byte(b, 16652, 111) + buf_set_byte(b, 16653, 108) + buf_set_byte(b, 16654, 34) + buf_set_byte(b, 16655, 58) + buf_set_byte(b, 16656, 34) + buf_set_byte(b, 16658, 34) + buf_set_byte(b, 16659, 44) + buf_set_byte(b, 16660, 34) + buf_set_byte(b, 16661, 112) + buf_set_byte(b, 16662, 114) + buf_set_byte(b, 16663, 101) + buf_set_byte(b, 16664, 118) + buf_set_byte(b, 16665, 34) + buf_set_byte(b, 16666, 58) + buf_set_byte(b, 16667, 34) + buf_set_byte(b, 16669, 34) + buf_set_byte(b, 16670, 44) + buf_set_byte(b, 16671, 34) + buf_set_byte(b, 16672, 115) + buf_set_byte(b, 16673, 104) + buf_set_byte(b, 16674, 97) + buf_set_byte(b, 16675, 50) + buf_set_byte(b, 16676, 53) + buf_set_byte(b, 16677, 54) + buf_set_byte(b, 16678, 34) + buf_set_byte(b, 16679, 58) + buf_set_byte(b, 16680, 34) + buf_set_byte(b, 16682, 34) + buf_set_byte(b, 16683, 44) + buf_set_byte(b, 16684, 34) + buf_set_byte(b, 16685, 115) + buf_set_byte(b, 16686, 105) + buf_set_byte(b, 16687, 103) + buf_set_byte(b, 16688, 95) + buf_set_byte(b, 16689, 115) + buf_set_byte(b, 16690, 104) + buf_set_byte(b, 16691, 97) + buf_set_byte(b, 16692, 50) + buf_set_byte(b, 16693, 53) + buf_set_byte(b, 16694, 54) + buf_set_byte(b, 16695, 34) + buf_set_byte(b, 16696, 58) + buf_set_byte(b, 16697, 34) + buf_set_byte(b, 16699, 34) + buf_set_byte(b, 16700, 44) + buf_set_byte(b, 16701, 34) + buf_set_byte(b, 16702, 99) + buf_set_byte(b, 16703, 104) + buf_set_byte(b, 16704, 97) + buf_set_byte(b, 16705, 110) + buf_set_byte(b, 16706, 103) + buf_set_byte(b, 16707, 101) + buf_set_byte(b, 16708, 100) + buf_set_byte(b, 16709, 34) + buf_set_byte(b, 16710, 58) + buf_set_byte(b, 16712, 44) + buf_set_byte(b, 16713, 34) + buf_set_byte(b, 16714, 97) + buf_set_byte(b, 16715, 98) + buf_set_byte(b, 16716, 105) + buf_set_byte(b, 16717, 95) + buf_set_byte(b, 16718, 99) + buf_set_byte(b, 16719, 104) + buf_set_byte(b, 16720, 97) + buf_set_byte(b, 16721, 110) + buf_set_byte(b, 16722, 103) + buf_set_byte(b, 16723, 101) + buf_set_byte(b, 16724, 100) + buf_set_byte(b, 16725, 34) + buf_set_byte(b, 16726, 58) + buf_set_byte(b, 16728, 125) + buf_set_byte(b, 16729, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_4(b:int) -> int =
  let z = buf_set_byte(b, 16731, 71) + buf_set_byte(b, 16732, 83) + buf_set_byte(b, 16733, 95) + buf_set_byte(b, 16734, 67) + buf_set_byte(b, 16735, 65) + buf_set_byte(b, 16736, 83) + buf_set_byte(b, 16737, 61) + buf_set_byte(b, 16738, 67) + buf_set_byte(b, 16739, 79) + buf_set_byte(b, 16740, 77) + buf_set_byte(b, 16741, 77) + buf_set_byte(b, 16742, 73) + buf_set_byte(b, 16743, 84) + buf_set_byte(b, 16744, 32) + buf_set_byte(b, 16745, 115) + buf_set_byte(b, 16746, 121) + buf_set_byte(b, 16747, 109) + buf_set_byte(b, 16748, 98) + buf_set_byte(b, 16749, 111) + buf_set_byte(b, 16750, 108) + buf_set_byte(b, 16751, 61) + buf_set_byte(b, 16753, 32) + buf_set_byte(b, 16754, 112) + buf_set_byte(b, 16755, 114) + buf_set_byte(b, 16756, 101) + buf_set_byte(b, 16757, 118) + buf_set_byte(b, 16758, 61) + buf_set_byte(b, 16760, 32) + buf_set_byte(b, 16761, 115) + buf_set_byte(b, 16762, 104) + buf_set_byte(b, 16763, 97) + buf_set_byte(b, 16764, 61) + buf_set_byte(b, 16766, 32) + buf_set_byte(b, 16767, 115) + buf_set_byte(b, 16768, 105) + buf_set_byte(b, 16769, 103) + buf_set_byte(b, 16770, 61) + buf_set_byte(b, 16772, 32) + buf_set_byte(b, 16773, 99) + buf_set_byte(b, 16774, 104) + buf_set_byte(b, 16775, 97) + buf_set_byte(b, 16776, 110) + buf_set_byte(b, 16777, 103) + buf_set_byte(b, 16778, 101) + buf_set_byte(b, 16779, 100) + buf_set_byte(b, 16780, 61) + buf_set_byte(b, 16782, 32) + buf_set_byte(b, 16783, 97) + buf_set_byte(b, 16784, 98) + buf_set_byte(b, 16785, 105) + buf_set_byte(b, 16786, 95) + buf_set_byte(b, 16787, 99) + buf_set_byte(b, 16788, 104) + buf_set_byte(b, 16789, 97) + buf_set_byte(b, 16790, 110) + buf_set_byte(b, 16791, 103) + buf_set_byte(b, 16792, 101) + buf_set_byte(b, 16793, 100) + buf_set_byte(b, 16794, 61) + buf_set_byte(b, 16796, 123) + buf_set_byte(b, 16797, 34) + buf_set_byte(b, 16798, 115) + buf_set_byte(b, 16799, 121) + buf_set_byte(b, 16800, 109) + buf_set_byte(b, 16801, 98) + buf_set_byte(b, 16802, 111) + buf_set_byte(b, 16803, 108) + buf_set_byte(b, 16804, 34) + buf_set_byte(b, 16805, 58) + buf_set_byte(b, 16806, 34) + buf_set_byte(b, 16808, 34) + buf_set_byte(b, 16809, 44) + buf_set_byte(b, 16810, 34) + buf_set_byte(b, 16811, 115) + buf_set_byte(b, 16812, 105) + buf_set_byte(b, 16813, 103) + buf_set_byte(b, 16814, 34) + buf_set_byte(b, 16815, 58) + buf_set_byte(b, 16816, 34) + buf_set_byte(b, 16818, 34) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_5(b:int) -> int =
  let z = buf_set_byte(b, 16819, 125) + buf_set_byte(b, 16821, 123) + buf_set_byte(b, 16822, 34) + buf_set_byte(b, 16823, 115) + buf_set_byte(b, 16824, 121) + buf_set_byte(b, 16825, 109) + buf_set_byte(b, 16826, 98) + buf_set_byte(b, 16827, 111) + buf_set_byte(b, 16828, 108) + buf_set_byte(b, 16829, 115) + buf_set_byte(b, 16830, 34) + buf_set_byte(b, 16831, 58) + buf_set_byte(b, 16832, 91) + buf_set_byte(b, 16834, 93) + buf_set_byte(b, 16835, 44) + buf_set_byte(b, 16836, 34) + buf_set_byte(b, 16837, 99) + buf_set_byte(b, 16838, 111) + buf_set_byte(b, 16839, 117) + buf_set_byte(b, 16840, 110) + buf_set_byte(b, 16841, 116) + buf_set_byte(b, 16842, 34) + buf_set_byte(b, 16843, 58) + buf_set_byte(b, 16845, 44) + buf_set_byte(b, 16846, 34) + buf_set_byte(b, 16847, 122) + buf_set_byte(b, 16848, 101) + buf_set_byte(b, 16849, 114) + buf_set_byte(b, 16850, 111) + buf_set_byte(b, 16851, 95) + buf_set_byte(b, 16852, 108) + buf_set_byte(b, 16853, 105) + buf_set_byte(b, 16854, 98) + buf_set_byte(b, 16855, 99) + buf_set_byte(b, 16856, 34) + buf_set_byte(b, 16857, 58) + buf_set_byte(b, 16858, 116) + buf_set_byte(b, 16859, 114) + buf_set_byte(b, 16860, 117) + buf_set_byte(b, 16861, 101) + buf_set_byte(b, 16862, 125) + buf_set_byte(b, 16863, 10) + buf_set_byte(b, 16865, 46) + buf_set_byte(b, 16866, 115) + buf_set_byte(b, 16867, 110) + buf_set_byte(b, 16868, 97) + buf_set_byte(b, 16869, 112) + buf_set_byte(b, 16871, 45) + buf_set_byte(b, 16872, 45) + buf_set_byte(b, 16873, 101) + buf_set_byte(b, 16874, 120) + buf_set_byte(b, 16875, 112) + buf_set_byte(b, 16876, 101) + buf_set_byte(b, 16877, 99) + buf_set_byte(b, 16878, 116) + buf_set_byte(b, 16879, 45) + buf_set_byte(b, 16880, 115) + buf_set_byte(b, 16881, 104) + buf_set_byte(b, 16882, 97) + buf_set_byte(b, 16883, 50) + buf_set_byte(b, 16884, 53) + buf_set_byte(b, 16885, 54) + buf_set_byte(b, 16887, 45) + buf_set_byte(b, 16888, 45) + buf_set_byte(b, 16889, 106) + buf_set_byte(b, 16890, 115) + buf_set_byte(b, 16891, 111) + buf_set_byte(b, 16892, 110) + buf_set_byte(b, 16894, 69) + buf_set_byte(b, 16895, 95) + buf_set_byte(b, 16896, 66) + buf_set_byte(b, 16897, 65) + buf_set_byte(b, 16898, 68) + buf_set_byte(b, 16899, 95) + buf_set_byte(b, 16900, 65) + buf_set_byte(b, 16901, 82) + buf_set_byte(b, 16902, 71) + buf_set_byte(b, 16904, 99) + buf_set_byte(b, 16905, 104) + buf_set_byte(b, 16906, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_6(b:int) -> int =
  let z = buf_set_byte(b, 16907, 99) + buf_set_byte(b, 16908, 107) + buf_set_byte(b, 16909, 95) + buf_set_byte(b, 16910, 117) + buf_set_byte(b, 16911, 115) + buf_set_byte(b, 16912, 97) + buf_set_byte(b, 16913, 103) + buf_set_byte(b, 16914, 101) + buf_set_byte(b, 16916, 85) + buf_set_byte(b, 16917, 115) + buf_set_byte(b, 16918, 97) + buf_set_byte(b, 16919, 103) + buf_set_byte(b, 16920, 101) + buf_set_byte(b, 16921, 58) + buf_set_byte(b, 16922, 32) + buf_set_byte(b, 16923, 103) + buf_set_byte(b, 16924, 115) + buf_set_byte(b, 16925, 95) + buf_set_byte(b, 16926, 115) + buf_set_byte(b, 16927, 121) + buf_set_byte(b, 16928, 109) + buf_set_byte(b, 16929, 115) + buf_set_byte(b, 16930, 116) + buf_set_byte(b, 16931, 111) + buf_set_byte(b, 16932, 114) + buf_set_byte(b, 16933, 101) + buf_set_byte(b, 16934, 95) + buf_set_byte(b, 16935, 99) + buf_set_byte(b, 16936, 97) + buf_set_byte(b, 16937, 115) + buf_set_byte(b, 16938, 46) + buf_set_byte(b, 16939, 101) + buf_set_byte(b, 16940, 108) + buf_set_byte(b, 16941, 102) + buf_set_byte(b, 16942, 32) + buf_set_byte(b, 16943, 112) + buf_set_byte(b, 16944, 117) + buf_set_byte(b, 16945, 116) + buf_set_byte(b, 16946, 32) + buf_set_byte(b, 16947, 60) + buf_set_byte(b, 16948, 115) + buf_set_byte(b, 16949, 116) + buf_set_byte(b, 16950, 111) + buf_set_byte(b, 16951, 114) + buf_set_byte(b, 16952, 101) + buf_set_byte(b, 16953, 62) + buf_set_byte(b, 16954, 32) + buf_set_byte(b, 16955, 60) + buf_set_byte(b, 16956, 115) + buf_set_byte(b, 16957, 121) + buf_set_byte(b, 16958, 109) + buf_set_byte(b, 16959, 98) + buf_set_byte(b, 16960, 111) + buf_set_byte(b, 16961, 108) + buf_set_byte(b, 16962, 62) + buf_set_byte(b, 16963, 32) + buf_set_byte(b, 16964, 60) + buf_set_byte(b, 16965, 102) + buf_set_byte(b, 16966, 105) + buf_set_byte(b, 16967, 108) + buf_set_byte(b, 16968, 101) + buf_set_byte(b, 16969, 124) + buf_set_byte(b, 16970, 45) + buf_set_byte(b, 16971, 62) + buf_set_byte(b, 16972, 32) + buf_set_byte(b, 16973, 91) + buf_set_byte(b, 16974, 45) + buf_set_byte(b, 16975, 45) + buf_set_byte(b, 16976, 101) + buf_set_byte(b, 16977, 120) + buf_set_byte(b, 16978, 112) + buf_set_byte(b, 16979, 101) + buf_set_byte(b, 16980, 99) + buf_set_byte(b, 16981, 116) + buf_set_byte(b, 16982, 45) + buf_set_byte(b, 16983, 115) + buf_set_byte(b, 16984, 104) + buf_set_byte(b, 16985, 97) + buf_set_byte(b, 16986, 50) + buf_set_byte(b, 16987, 53) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_7(b:int) -> int =
  let z = buf_set_byte(b, 16988, 54) + buf_set_byte(b, 16989, 32) + buf_set_byte(b, 16990, 60) + buf_set_byte(b, 16991, 104) + buf_set_byte(b, 16992, 101) + buf_set_byte(b, 16993, 120) + buf_set_byte(b, 16994, 124) + buf_set_byte(b, 16995, 78) + buf_set_byte(b, 16996, 79) + buf_set_byte(b, 16997, 78) + buf_set_byte(b, 16998, 69) + buf_set_byte(b, 16999, 62) + buf_set_byte(b, 17000, 93) + buf_set_byte(b, 17001, 32) + buf_set_byte(b, 17002, 91) + buf_set_byte(b, 17003, 45) + buf_set_byte(b, 17004, 45) + buf_set_byte(b, 17005, 106) + buf_set_byte(b, 17006, 115) + buf_set_byte(b, 17007, 111) + buf_set_byte(b, 17008, 110) + buf_set_byte(b, 17009, 93) + buf_set_byte(b, 17010, 10) + buf_set_byte(b, 17012, 45) + buf_set_byte(b, 17014, 69) + buf_set_byte(b, 17015, 95) + buf_set_byte(b, 17016, 73) + buf_set_byte(b, 17017, 79) + buf_set_byte(b, 17018, 95) + buf_set_byte(b, 17019, 82) + buf_set_byte(b, 17020, 69) + buf_set_byte(b, 17021, 65) + buf_set_byte(b, 17022, 68) + buf_set_byte(b, 17024, 115) + buf_set_byte(b, 17025, 116) + buf_set_byte(b, 17026, 100) + buf_set_byte(b, 17027, 105) + buf_set_byte(b, 17028, 110) + buf_set_byte(b, 17029, 95) + buf_set_byte(b, 17030, 114) + buf_set_byte(b, 17031, 101) + buf_set_byte(b, 17032, 97) + buf_set_byte(b, 17033, 100) + buf_set_byte(b, 17034, 95) + buf_set_byte(b, 17035, 101) + buf_set_byte(b, 17036, 114) + buf_set_byte(b, 17037, 114) + buf_set_byte(b, 17038, 111) + buf_set_byte(b, 17039, 114) + buf_set_byte(b, 17041, 69) + buf_set_byte(b, 17042, 95) + buf_set_byte(b, 17043, 77) + buf_set_byte(b, 17044, 73) + buf_set_byte(b, 17045, 83) + buf_set_byte(b, 17046, 83) + buf_set_byte(b, 17047, 73) + buf_set_byte(b, 17048, 78) + buf_set_byte(b, 17049, 71) + buf_set_byte(b, 17050, 95) + buf_set_byte(b, 17051, 70) + buf_set_byte(b, 17052, 73) + buf_set_byte(b, 17053, 76) + buf_set_byte(b, 17054, 69) + buf_set_byte(b, 17056, 99) + buf_set_byte(b, 17057, 104) + buf_set_byte(b, 17058, 101) + buf_set_byte(b, 17059, 99) + buf_set_byte(b, 17060, 107) + buf_set_byte(b, 17061, 95) + buf_set_byte(b, 17062, 98) + buf_set_byte(b, 17063, 111) + buf_set_byte(b, 17064, 100) + buf_set_byte(b, 17065, 121) + buf_set_byte(b, 17066, 95) + buf_set_byte(b, 17067, 102) + buf_set_byte(b, 17068, 105) + buf_set_byte(b, 17069, 108) + buf_set_byte(b, 17070, 101) + buf_set_byte(b, 17071, 95) + buf_set_byte(b, 17072, 112) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_8(b:int) -> int =
  let z = buf_set_byte(b, 17073, 97) + buf_set_byte(b, 17074, 116) + buf_set_byte(b, 17075, 104) + buf_set_byte(b, 17077, 102) + buf_set_byte(b, 17078, 115) + buf_set_byte(b, 17079, 116) + buf_set_byte(b, 17080, 97) + buf_set_byte(b, 17081, 116) + buf_set_byte(b, 17082, 95) + buf_set_byte(b, 17083, 102) + buf_set_byte(b, 17084, 97) + buf_set_byte(b, 17085, 105) + buf_set_byte(b, 17086, 108) + buf_set_byte(b, 17087, 101) + buf_set_byte(b, 17088, 100) + buf_set_byte(b, 17090, 69) + buf_set_byte(b, 17091, 95) + buf_set_byte(b, 17092, 83) + buf_set_byte(b, 17093, 73) + buf_set_byte(b, 17094, 90) + buf_set_byte(b, 17095, 69) + buf_set_byte(b, 17096, 95) + buf_set_byte(b, 17097, 76) + buf_set_byte(b, 17098, 73) + buf_set_byte(b, 17099, 77) + buf_set_byte(b, 17100, 73) + buf_set_byte(b, 17101, 84) + buf_set_byte(b, 17103, 109) + buf_set_byte(b, 17104, 97) + buf_set_byte(b, 17105, 120) + buf_set_byte(b, 17106, 95) + buf_set_byte(b, 17107, 49) + buf_set_byte(b, 17108, 109) + buf_set_byte(b, 17109, 98) + buf_set_byte(b, 17110, 95) + buf_set_byte(b, 17111, 115) + buf_set_byte(b, 17112, 121) + buf_set_byte(b, 17113, 109) + buf_set_byte(b, 17114, 98) + buf_set_byte(b, 17115, 111) + buf_set_byte(b, 17116, 108) + buf_set_byte(b, 17118, 114) + buf_set_byte(b, 17119, 101) + buf_set_byte(b, 17120, 97) + buf_set_byte(b, 17121, 100) + buf_set_byte(b, 17122, 95) + buf_set_byte(b, 17123, 102) + buf_set_byte(b, 17124, 97) + buf_set_byte(b, 17125, 105) + buf_set_byte(b, 17126, 108) + buf_set_byte(b, 17127, 101) + buf_set_byte(b, 17128, 100) + buf_set_byte(b, 17130, 45) + buf_set_byte(b, 17131, 45) + buf_set_byte(b, 17132, 115) + buf_set_byte(b, 17133, 104) + buf_set_byte(b, 17134, 97) + buf_set_byte(b, 17135, 45) + buf_set_byte(b, 17136, 111) + buf_set_byte(b, 17137, 110) + buf_set_byte(b, 17138, 108) + buf_set_byte(b, 17139, 121) + buf_set_byte(b, 17141, 85) + buf_set_byte(b, 17142, 115) + buf_set_byte(b, 17143, 97) + buf_set_byte(b, 17144, 103) + buf_set_byte(b, 17145, 101) + buf_set_byte(b, 17146, 58) + buf_set_byte(b, 17147, 32) + buf_set_byte(b, 17148, 103) + buf_set_byte(b, 17149, 115) + buf_set_byte(b, 17150, 95) + buf_set_byte(b, 17151, 115) + buf_set_byte(b, 17152, 121) + buf_set_byte(b, 17153, 109) + buf_set_byte(b, 17154, 115) + buf_set_byte(b, 17155, 116) + buf_set_byte(b, 17156, 111) + buf_set_byte(b, 17157, 114) + buf_set_byte(b, 17158, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_9(b:int) -> int =
  let z = buf_set_byte(b, 17159, 95) + buf_set_byte(b, 17160, 99) + buf_set_byte(b, 17161, 97) + buf_set_byte(b, 17162, 115) + buf_set_byte(b, 17163, 46) + buf_set_byte(b, 17164, 101) + buf_set_byte(b, 17165, 108) + buf_set_byte(b, 17166, 102) + buf_set_byte(b, 17167, 32) + buf_set_byte(b, 17168, 103) + buf_set_byte(b, 17169, 101) + buf_set_byte(b, 17170, 116) + buf_set_byte(b, 17171, 32) + buf_set_byte(b, 17172, 60) + buf_set_byte(b, 17173, 115) + buf_set_byte(b, 17174, 116) + buf_set_byte(b, 17175, 111) + buf_set_byte(b, 17176, 114) + buf_set_byte(b, 17177, 101) + buf_set_byte(b, 17178, 62) + buf_set_byte(b, 17179, 32) + buf_set_byte(b, 17180, 60) + buf_set_byte(b, 17181, 115) + buf_set_byte(b, 17182, 121) + buf_set_byte(b, 17183, 109) + buf_set_byte(b, 17184, 98) + buf_set_byte(b, 17185, 111) + buf_set_byte(b, 17186, 108) + buf_set_byte(b, 17187, 62) + buf_set_byte(b, 17188, 32) + buf_set_byte(b, 17189, 91) + buf_set_byte(b, 17190, 45) + buf_set_byte(b, 17191, 45) + buf_set_byte(b, 17192, 115) + buf_set_byte(b, 17193, 104) + buf_set_byte(b, 17194, 97) + buf_set_byte(b, 17195, 45) + buf_set_byte(b, 17196, 111) + buf_set_byte(b, 17197, 110) + buf_set_byte(b, 17198, 108) + buf_set_byte(b, 17199, 121) + buf_set_byte(b, 17200, 124) + buf_set_byte(b, 17201, 45) + buf_set_byte(b, 17202, 45) + buf_set_byte(b, 17203, 106) + buf_set_byte(b, 17204, 115) + buf_set_byte(b, 17205, 111) + buf_set_byte(b, 17206, 110) + buf_set_byte(b, 17207, 93) + buf_set_byte(b, 17208, 10) + buf_set_byte(b, 17210, 69) + buf_set_byte(b, 17211, 95) + buf_set_byte(b, 17212, 78) + buf_set_byte(b, 17213, 79) + buf_set_byte(b, 17214, 84) + buf_set_byte(b, 17215, 95) + buf_set_byte(b, 17216, 70) + buf_set_byte(b, 17217, 79) + buf_set_byte(b, 17218, 85) + buf_set_byte(b, 17219, 78) + buf_set_byte(b, 17220, 68) + buf_set_byte(b, 17222, 115) + buf_set_byte(b, 17223, 121) + buf_set_byte(b, 17224, 109) + buf_set_byte(b, 17225, 98) + buf_set_byte(b, 17226, 111) + buf_set_byte(b, 17227, 108) + buf_set_byte(b, 17228, 95) + buf_set_byte(b, 17229, 110) + buf_set_byte(b, 17230, 111) + buf_set_byte(b, 17231, 116) + buf_set_byte(b, 17232, 95) + buf_set_byte(b, 17233, 105) + buf_set_byte(b, 17234, 110) + buf_set_byte(b, 17235, 95) + buf_set_byte(b, 17236, 115) + buf_set_byte(b, 17237, 116) + buf_set_byte(b, 17238, 111) + buf_set_byte(b, 17239, 114) + buf_set_byte(b, 17240, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_10(b:int) -> int =
  let z = buf_set_byte(b, 17242, 34) + buf_set_byte(b, 17243, 125) + buf_set_byte(b, 17244, 10) + buf_set_byte(b, 17246, 69) + buf_set_byte(b, 17247, 95) + buf_set_byte(b, 17248, 67) + buf_set_byte(b, 17249, 79) + buf_set_byte(b, 17250, 82) + buf_set_byte(b, 17251, 82) + buf_set_byte(b, 17252, 85) + buf_set_byte(b, 17253, 80) + buf_set_byte(b, 17254, 84) + buf_set_byte(b, 17255, 95) + buf_set_byte(b, 17256, 83) + buf_set_byte(b, 17257, 84) + buf_set_byte(b, 17258, 79) + buf_set_byte(b, 17259, 82) + buf_set_byte(b, 17260, 69) + buf_set_byte(b, 17262, 109) + buf_set_byte(b, 17263, 105) + buf_set_byte(b, 17264, 115) + buf_set_byte(b, 17265, 115) + buf_set_byte(b, 17266, 105) + buf_set_byte(b, 17267, 110) + buf_set_byte(b, 17268, 103) + buf_set_byte(b, 17269, 95) + buf_set_byte(b, 17270, 111) + buf_set_byte(b, 17271, 98) + buf_set_byte(b, 17272, 106) + buf_set_byte(b, 17273, 101) + buf_set_byte(b, 17274, 99) + buf_set_byte(b, 17275, 116) + buf_set_byte(b, 17276, 95) + buf_set_byte(b, 17277, 98) + buf_set_byte(b, 17278, 108) + buf_set_byte(b, 17279, 111) + buf_set_byte(b, 17280, 98) + buf_set_byte(b, 17282, 85) + buf_set_byte(b, 17283, 115) + buf_set_byte(b, 17284, 97) + buf_set_byte(b, 17285, 103) + buf_set_byte(b, 17286, 101) + buf_set_byte(b, 17287, 58) + buf_set_byte(b, 17288, 32) + buf_set_byte(b, 17289, 103) + buf_set_byte(b, 17290, 115) + buf_set_byte(b, 17291, 95) + buf_set_byte(b, 17292, 115) + buf_set_byte(b, 17293, 121) + buf_set_byte(b, 17294, 109) + buf_set_byte(b, 17295, 115) + buf_set_byte(b, 17296, 116) + buf_set_byte(b, 17297, 111) + buf_set_byte(b, 17298, 114) + buf_set_byte(b, 17299, 101) + buf_set_byte(b, 17300, 95) + buf_set_byte(b, 17301, 99) + buf_set_byte(b, 17302, 97) + buf_set_byte(b, 17303, 115) + buf_set_byte(b, 17304, 46) + buf_set_byte(b, 17305, 101) + buf_set_byte(b, 17306, 108) + buf_set_byte(b, 17307, 102) + buf_set_byte(b, 17308, 32) + buf_set_byte(b, 17309, 111) + buf_set_byte(b, 17310, 98) + buf_set_byte(b, 17311, 106) + buf_set_byte(b, 17312, 101) + buf_set_byte(b, 17313, 99) + buf_set_byte(b, 17314, 116) + buf_set_byte(b, 17315, 115) + buf_set_byte(b, 17316, 32) + buf_set_byte(b, 17317, 60) + buf_set_byte(b, 17318, 115) + buf_set_byte(b, 17319, 116) + buf_set_byte(b, 17320, 111) + buf_set_byte(b, 17321, 114) + buf_set_byte(b, 17322, 101) + buf_set_byte(b, 17323, 95) + buf_set_byte(b, 17324, 100) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_11(b:int) -> int =
  let z = buf_set_byte(b, 17325, 105) + buf_set_byte(b, 17326, 114) + buf_set_byte(b, 17327, 62) + buf_set_byte(b, 17328, 10) + buf_set_byte(b, 17330, 69) + buf_set_byte(b, 17331, 95) + buf_set_byte(b, 17332, 83) + buf_set_byte(b, 17333, 78) + buf_set_byte(b, 17334, 65) + buf_set_byte(b, 17335, 80) + buf_set_byte(b, 17336, 95) + buf_set_byte(b, 17337, 68) + buf_set_byte(b, 17338, 73) + buf_set_byte(b, 17339, 82) + buf_set_byte(b, 17341, 105) + buf_set_byte(b, 17342, 110) + buf_set_byte(b, 17343, 105) + buf_set_byte(b, 17344, 116) + buf_set_byte(b, 17345, 95) + buf_set_byte(b, 17346, 115) + buf_set_byte(b, 17347, 116) + buf_set_byte(b, 17348, 111) + buf_set_byte(b, 17349, 114) + buf_set_byte(b, 17350, 101) + buf_set_byte(b, 17351, 95) + buf_set_byte(b, 17352, 102) + buf_set_byte(b, 17353, 105) + buf_set_byte(b, 17354, 114) + buf_set_byte(b, 17355, 115) + buf_set_byte(b, 17356, 116) + buf_set_byte(b, 17358, 123) + buf_set_byte(b, 17359, 34) + buf_set_byte(b, 17360, 115) + buf_set_byte(b, 17361, 110) + buf_set_byte(b, 17362, 97) + buf_set_byte(b, 17363, 112) + buf_set_byte(b, 17364, 115) + buf_set_byte(b, 17365, 104) + buf_set_byte(b, 17366, 111) + buf_set_byte(b, 17367, 116) + buf_set_byte(b, 17368, 115) + buf_set_byte(b, 17369, 34) + buf_set_byte(b, 17370, 58) + buf_set_byte(b, 17371, 91) + buf_set_byte(b, 17373, 69) + buf_set_byte(b, 17374, 95) + buf_set_byte(b, 17375, 66) + buf_set_byte(b, 17376, 65) + buf_set_byte(b, 17377, 68) + buf_set_byte(b, 17378, 95) + buf_set_byte(b, 17379, 83) + buf_set_byte(b, 17380, 78) + buf_set_byte(b, 17381, 65) + buf_set_byte(b, 17382, 80) + buf_set_byte(b, 17383, 95) + buf_set_byte(b, 17384, 73) + buf_set_byte(b, 17385, 68) + buf_set_byte(b, 17388, 112) + buf_set_byte(b, 17389, 114) + buf_set_byte(b, 17390, 111) + buf_set_byte(b, 17391, 118) + buf_set_byte(b, 17392, 105) + buf_set_byte(b, 17393, 100) + buf_set_byte(b, 17394, 101) + buf_set_byte(b, 17395, 95) + buf_set_byte(b, 17396, 54) + buf_set_byte(b, 17397, 52) + buf_set_byte(b, 17398, 95) + buf_set_byte(b, 17399, 104) + buf_set_byte(b, 17400, 101) + buf_set_byte(b, 17401, 120) + buf_set_byte(b, 17402, 95) + buf_set_byte(b, 17403, 115) + buf_set_byte(b, 17404, 104) + buf_set_byte(b, 17405, 97) + buf_set_byte(b, 17406, 50) + buf_set_byte(b, 17407, 53) + buf_set_byte(b, 17408, 54) + buf_set_byte(b, 17410, 69) + buf_set_byte(b, 17411, 95) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_12(b:int) -> int =
  let z = buf_set_byte(b, 17412, 83) + buf_set_byte(b, 17413, 78) + buf_set_byte(b, 17414, 65) + buf_set_byte(b, 17415, 80) + buf_set_byte(b, 17416, 95) + buf_set_byte(b, 17417, 77) + buf_set_byte(b, 17418, 73) + buf_set_byte(b, 17419, 83) + buf_set_byte(b, 17420, 83) + buf_set_byte(b, 17421, 73) + buf_set_byte(b, 17422, 78) + buf_set_byte(b, 17423, 71) + buf_set_byte(b, 17425, 99) + buf_set_byte(b, 17426, 104) + buf_set_byte(b, 17427, 101) + buf_set_byte(b, 17428, 99) + buf_set_byte(b, 17429, 107) + buf_set_byte(b, 17430, 95) + buf_set_byte(b, 17431, 115) + buf_set_byte(b, 17432, 110) + buf_set_byte(b, 17433, 97) + buf_set_byte(b, 17434, 112) + buf_set_byte(b, 17435, 115) + buf_set_byte(b, 17436, 104) + buf_set_byte(b, 17437, 111) + buf_set_byte(b, 17438, 116) + buf_set_byte(b, 17439, 95) + buf_set_byte(b, 17440, 105) + buf_set_byte(b, 17441, 100) + buf_set_byte(b, 17443, 69) + buf_set_byte(b, 17444, 95) + buf_set_byte(b, 17445, 83) + buf_set_byte(b, 17446, 78) + buf_set_byte(b, 17447, 65) + buf_set_byte(b, 17448, 80) + buf_set_byte(b, 17449, 95) + buf_set_byte(b, 17450, 67) + buf_set_byte(b, 17451, 79) + buf_set_byte(b, 17452, 82) + buf_set_byte(b, 17453, 82) + buf_set_byte(b, 17454, 85) + buf_set_byte(b, 17455, 80) + buf_set_byte(b, 17456, 84) + buf_set_byte(b, 17458, 115) + buf_set_byte(b, 17459, 110) + buf_set_byte(b, 17460, 97) + buf_set_byte(b, 17461, 112) + buf_set_byte(b, 17462, 115) + buf_set_byte(b, 17463, 104) + buf_set_byte(b, 17464, 111) + buf_set_byte(b, 17465, 116) + buf_set_byte(b, 17466, 95) + buf_set_byte(b, 17467, 115) + buf_set_byte(b, 17468, 104) + buf_set_byte(b, 17469, 97) + buf_set_byte(b, 17470, 50) + buf_set_byte(b, 17471, 53) + buf_set_byte(b, 17472, 54) + buf_set_byte(b, 17473, 95) + buf_set_byte(b, 17474, 109) + buf_set_byte(b, 17475, 105) + buf_set_byte(b, 17476, 115) + buf_set_byte(b, 17477, 109) + buf_set_byte(b, 17478, 97) + buf_set_byte(b, 17479, 116) + buf_set_byte(b, 17480, 99) + buf_set_byte(b, 17481, 104) + buf_set_byte(b, 17483, 69) + buf_set_byte(b, 17484, 95) + buf_set_byte(b, 17485, 83) + buf_set_byte(b, 17486, 78) + buf_set_byte(b, 17487, 65) + buf_set_byte(b, 17488, 80) + buf_set_byte(b, 17489, 95) + buf_set_byte(b, 17490, 68) + buf_set_byte(b, 17491, 65) + buf_set_byte(b, 17492, 78) + buf_set_byte(b, 17493, 71) + buf_set_byte(b, 17494, 76) + buf_set_byte(b, 17495, 73) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_13(b:int) -> int =
  let z = buf_set_byte(b, 17496, 78) + buf_set_byte(b, 17497, 71) + buf_set_byte(b, 17498, 95) + buf_set_byte(b, 17499, 79) + buf_set_byte(b, 17500, 66) + buf_set_byte(b, 17501, 74) + buf_set_byte(b, 17503, 109) + buf_set_byte(b, 17504, 105) + buf_set_byte(b, 17505, 115) + buf_set_byte(b, 17506, 115) + buf_set_byte(b, 17507, 105) + buf_set_byte(b, 17508, 110) + buf_set_byte(b, 17509, 103) + buf_set_byte(b, 17510, 95) + buf_set_byte(b, 17511, 114) + buf_set_byte(b, 17512, 101) + buf_set_byte(b, 17513, 102) + buf_set_byte(b, 17514, 101) + buf_set_byte(b, 17515, 114) + buf_set_byte(b, 17516, 101) + buf_set_byte(b, 17517, 110) + buf_set_byte(b, 17518, 99) + buf_set_byte(b, 17519, 101) + buf_set_byte(b, 17520, 100) + buf_set_byte(b, 17521, 95) + buf_set_byte(b, 17522, 115) + buf_set_byte(b, 17523, 121) + buf_set_byte(b, 17524, 109) + buf_set_byte(b, 17525, 95) + buf_set_byte(b, 17526, 111) + buf_set_byte(b, 17527, 98) + buf_set_byte(b, 17528, 106) + buf_set_byte(b, 17529, 101) + buf_set_byte(b, 17530, 99) + buf_set_byte(b, 17531, 116) + buf_set_byte(b, 17533, 123) + buf_set_byte(b, 17534, 34) + buf_set_byte(b, 17535, 115) + buf_set_byte(b, 17536, 116) + buf_set_byte(b, 17537, 97) + buf_set_byte(b, 17538, 116) + buf_set_byte(b, 17539, 117) + buf_set_byte(b, 17540, 115) + buf_set_byte(b, 17541, 34) + buf_set_byte(b, 17542, 58) + buf_set_byte(b, 17543, 34) + buf_set_byte(b, 17544, 79) + buf_set_byte(b, 17545, 75) + buf_set_byte(b, 17546, 34) + buf_set_byte(b, 17547, 44) + buf_set_byte(b, 17548, 34) + buf_set_byte(b, 17549, 115) + buf_set_byte(b, 17550, 110) + buf_set_byte(b, 17551, 97) + buf_set_byte(b, 17552, 112) + buf_set_byte(b, 17553, 115) + buf_set_byte(b, 17554, 104) + buf_set_byte(b, 17555, 111) + buf_set_byte(b, 17556, 116) + buf_set_byte(b, 17557, 34) + buf_set_byte(b, 17558, 58) + buf_set_byte(b, 17559, 34) + buf_set_byte(b, 17561, 34) + buf_set_byte(b, 17562, 44) + buf_set_byte(b, 17563, 34) + buf_set_byte(b, 17564, 115) + buf_set_byte(b, 17565, 121) + buf_set_byte(b, 17566, 109) + buf_set_byte(b, 17567, 98) + buf_set_byte(b, 17568, 111) + buf_set_byte(b, 17569, 108) + buf_set_byte(b, 17570, 115) + buf_set_byte(b, 17571, 34) + buf_set_byte(b, 17572, 58) + buf_set_byte(b, 17574, 71) + buf_set_byte(b, 17575, 83) + buf_set_byte(b, 17576, 95) + buf_set_byte(b, 17577, 83) + buf_set_byte(b, 17578, 89) + buf_set_byte(b, 17579, 77) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_14(b:int) -> int =
  let z = buf_set_byte(b, 17580, 83) + buf_set_byte(b, 17581, 84) + buf_set_byte(b, 17582, 79) + buf_set_byte(b, 17583, 82) + buf_set_byte(b, 17584, 69) + buf_set_byte(b, 17585, 95) + buf_set_byte(b, 17586, 83) + buf_set_byte(b, 17587, 78) + buf_set_byte(b, 17588, 65) + buf_set_byte(b, 17589, 80) + buf_set_byte(b, 17590, 83) + buf_set_byte(b, 17591, 72) + buf_set_byte(b, 17592, 79) + buf_set_byte(b, 17593, 84) + buf_set_byte(b, 17594, 95) + buf_set_byte(b, 17595, 86) + buf_set_byte(b, 17596, 69) + buf_set_byte(b, 17597, 82) + buf_set_byte(b, 17598, 73) + buf_set_byte(b, 17599, 70) + buf_set_byte(b, 17600, 89) + buf_set_byte(b, 17601, 61) + buf_set_byte(b, 17602, 79) + buf_set_byte(b, 17603, 75) + buf_set_byte(b, 17604, 32) + buf_set_byte(b, 17605, 115) + buf_set_byte(b, 17606, 104) + buf_set_byte(b, 17607, 97) + buf_set_byte(b, 17608, 50) + buf_set_byte(b, 17609, 53) + buf_set_byte(b, 17610, 54) + buf_set_byte(b, 17611, 61) + buf_set_byte(b, 17613, 32) + buf_set_byte(b, 17614, 115) + buf_set_byte(b, 17615, 121) + buf_set_byte(b, 17616, 109) + buf_set_byte(b, 17617, 98) + buf_set_byte(b, 17618, 111) + buf_set_byte(b, 17619, 108) + buf_set_byte(b, 17620, 115) + buf_set_byte(b, 17621, 61) + buf_set_byte(b, 17623, 69) + buf_set_byte(b, 17624, 95) + buf_set_byte(b, 17625, 82) + buf_set_byte(b, 17626, 69) + buf_set_byte(b, 17627, 70) + buf_set_byte(b, 17628, 83) + buf_set_byte(b, 17629, 95) + buf_set_byte(b, 17630, 83) + buf_set_byte(b, 17631, 67) + buf_set_byte(b, 17632, 65) + buf_set_byte(b, 17633, 78) + buf_set_byte(b, 17635, 99) + buf_set_byte(b, 17636, 104) + buf_set_byte(b, 17637, 101) + buf_set_byte(b, 17638, 99) + buf_set_byte(b, 17639, 107) + buf_set_byte(b, 17640, 95) + buf_set_byte(b, 17641, 115) + buf_set_byte(b, 17642, 116) + buf_set_byte(b, 17643, 111) + buf_set_byte(b, 17644, 114) + buf_set_byte(b, 17645, 101) + buf_set_byte(b, 17646, 95) + buf_set_byte(b, 17647, 108) + buf_set_byte(b, 17648, 105) + buf_set_byte(b, 17649, 109) + buf_set_byte(b, 17650, 105) + buf_set_byte(b, 17651, 116) + buf_set_byte(b, 17652, 115) + buf_set_byte(b, 17653, 95) + buf_set_byte(b, 17654, 111) + buf_set_byte(b, 17655, 114) + buf_set_byte(b, 17656, 95) + buf_set_byte(b, 17657, 112) + buf_set_byte(b, 17658, 101) + buf_set_byte(b, 17659, 114) + buf_set_byte(b, 17660, 109) + buf_set_byte(b, 17661, 115) + buf_set_byte(b, 17663, 69) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_15(b:int) -> int =
  let z = buf_set_byte(b, 17664, 95) + buf_set_byte(b, 17665, 83) + buf_set_byte(b, 17666, 78) + buf_set_byte(b, 17667, 65) + buf_set_byte(b, 17668, 80) + buf_set_byte(b, 17669, 95) + buf_set_byte(b, 17670, 79) + buf_set_byte(b, 17671, 86) + buf_set_byte(b, 17672, 69) + buf_set_byte(b, 17673, 82) + buf_set_byte(b, 17674, 70) + buf_set_byte(b, 17675, 76) + buf_set_byte(b, 17676, 79) + buf_set_byte(b, 17677, 87) + buf_set_byte(b, 17679, 105) + buf_set_byte(b, 17680, 110) + buf_set_byte(b, 17681, 99) + buf_set_byte(b, 17682, 114) + buf_set_byte(b, 17683, 101) + buf_set_byte(b, 17684, 97) + buf_set_byte(b, 17685, 115) + buf_set_byte(b, 17686, 101) + buf_set_byte(b, 17687, 95) + buf_set_byte(b, 17688, 109) + buf_set_byte(b, 17689, 97) + buf_set_byte(b, 17690, 120) + buf_set_byte(b, 17691, 95) + buf_set_byte(b, 17692, 115) + buf_set_byte(b, 17693, 110) + buf_set_byte(b, 17694, 97) + buf_set_byte(b, 17695, 112) + buf_set_byte(b, 17696, 95) + buf_set_byte(b, 17697, 98) + buf_set_byte(b, 17698, 117) + buf_set_byte(b, 17699, 102) + buf_set_byte(b, 17701, 69) + buf_set_byte(b, 17702, 95) + buf_set_byte(b, 17703, 83) + buf_set_byte(b, 17704, 78) + buf_set_byte(b, 17705, 65) + buf_set_byte(b, 17706, 80) + buf_set_byte(b, 17707, 95) + buf_set_byte(b, 17708, 87) + buf_set_byte(b, 17709, 82) + buf_set_byte(b, 17710, 73) + buf_set_byte(b, 17711, 84) + buf_set_byte(b, 17712, 69) + buf_set_byte(b, 17714, 44) + buf_set_byte(b, 17715, 34) + buf_set_byte(b, 17716, 98) + buf_set_byte(b, 17717, 121) + buf_set_byte(b, 17718, 116) + buf_set_byte(b, 17719, 101) + buf_set_byte(b, 17720, 115) + buf_set_byte(b, 17721, 34) + buf_set_byte(b, 17722, 58) + buf_set_byte(b, 17724, 71) + buf_set_byte(b, 17725, 83) + buf_set_byte(b, 17726, 95) + buf_set_byte(b, 17727, 83) + buf_set_byte(b, 17728, 89) + buf_set_byte(b, 17729, 77) + buf_set_byte(b, 17730, 83) + buf_set_byte(b, 17731, 84) + buf_set_byte(b, 17732, 79) + buf_set_byte(b, 17733, 82) + buf_set_byte(b, 17734, 69) + buf_set_byte(b, 17735, 95) + buf_set_byte(b, 17736, 83) + buf_set_byte(b, 17737, 78) + buf_set_byte(b, 17738, 65) + buf_set_byte(b, 17739, 80) + buf_set_byte(b, 17740, 83) + buf_set_byte(b, 17741, 72) + buf_set_byte(b, 17742, 79) + buf_set_byte(b, 17743, 84) + buf_set_byte(b, 17744, 61) + buf_set_byte(b, 17745, 79) + buf_set_byte(b, 17746, 75) + buf_set_byte(b, 17747, 32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_16(b:int) -> int =
  let z = buf_set_byte(b, 17748, 115) + buf_set_byte(b, 17749, 104) + buf_set_byte(b, 17750, 97) + buf_set_byte(b, 17751, 50) + buf_set_byte(b, 17752, 53) + buf_set_byte(b, 17753, 54) + buf_set_byte(b, 17754, 61) + buf_set_byte(b, 17756, 32) + buf_set_byte(b, 17757, 98) + buf_set_byte(b, 17758, 121) + buf_set_byte(b, 17759, 116) + buf_set_byte(b, 17760, 101) + buf_set_byte(b, 17761, 115) + buf_set_byte(b, 17762, 61) + buf_set_byte(b, 17764, 85) + buf_set_byte(b, 17765, 115) + buf_set_byte(b, 17766, 97) + buf_set_byte(b, 17767, 103) + buf_set_byte(b, 17768, 101) + buf_set_byte(b, 17769, 58) + buf_set_byte(b, 17770, 32) + buf_set_byte(b, 17771, 103) + buf_set_byte(b, 17772, 115) + buf_set_byte(b, 17773, 95) + buf_set_byte(b, 17774, 115) + buf_set_byte(b, 17775, 121) + buf_set_byte(b, 17776, 109) + buf_set_byte(b, 17777, 115) + buf_set_byte(b, 17778, 116) + buf_set_byte(b, 17779, 111) + buf_set_byte(b, 17780, 114) + buf_set_byte(b, 17781, 101) + buf_set_byte(b, 17782, 95) + buf_set_byte(b, 17783, 99) + buf_set_byte(b, 17784, 97) + buf_set_byte(b, 17785, 115) + buf_set_byte(b, 17786, 46) + buf_set_byte(b, 17787, 101) + buf_set_byte(b, 17788, 108) + buf_set_byte(b, 17789, 102) + buf_set_byte(b, 17790, 32) + buf_set_byte(b, 17791, 115) + buf_set_byte(b, 17792, 110) + buf_set_byte(b, 17793, 97) + buf_set_byte(b, 17794, 112) + buf_set_byte(b, 17795, 115) + buf_set_byte(b, 17796, 104) + buf_set_byte(b, 17797, 111) + buf_set_byte(b, 17798, 116) + buf_set_byte(b, 17799, 32) + buf_set_byte(b, 17800, 91) + buf_set_byte(b, 17801, 99) + buf_set_byte(b, 17802, 114) + buf_set_byte(b, 17803, 101) + buf_set_byte(b, 17804, 97) + buf_set_byte(b, 17805, 116) + buf_set_byte(b, 17806, 101) + buf_set_byte(b, 17807, 124) + buf_set_byte(b, 17808, 108) + buf_set_byte(b, 17809, 105) + buf_set_byte(b, 17810, 115) + buf_set_byte(b, 17811, 116) + buf_set_byte(b, 17812, 124) + buf_set_byte(b, 17813, 118) + buf_set_byte(b, 17814, 101) + buf_set_byte(b, 17815, 114) + buf_set_byte(b, 17816, 105) + buf_set_byte(b, 17817, 102) + buf_set_byte(b, 17818, 121) + buf_set_byte(b, 17819, 93) + buf_set_byte(b, 17820, 32) + buf_set_byte(b, 17821, 60) + buf_set_byte(b, 17822, 115) + buf_set_byte(b, 17823, 116) + buf_set_byte(b, 17824, 111) + buf_set_byte(b, 17825, 114) + buf_set_byte(b, 17826, 101) + buf_set_byte(b, 17827, 62) + buf_set_byte(b, 17828, 32) + buf_set_byte(b, 17829, 91) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_17(b:int) -> int =
  let z = buf_set_byte(b, 17830, 115) + buf_set_byte(b, 17831, 110) + buf_set_byte(b, 17832, 97) + buf_set_byte(b, 17833, 112) + buf_set_byte(b, 17834, 95) + buf_set_byte(b, 17835, 115) + buf_set_byte(b, 17836, 104) + buf_set_byte(b, 17837, 97) + buf_set_byte(b, 17838, 93) + buf_set_byte(b, 17839, 32) + buf_set_byte(b, 17840, 91) + buf_set_byte(b, 17841, 45) + buf_set_byte(b, 17842, 45) + buf_set_byte(b, 17843, 106) + buf_set_byte(b, 17844, 115) + buf_set_byte(b, 17845, 111) + buf_set_byte(b, 17846, 110) + buf_set_byte(b, 17847, 93) + buf_set_byte(b, 17848, 10) + buf_set_byte(b, 17850, 99) + buf_set_byte(b, 17851, 114) + buf_set_byte(b, 17852, 101) + buf_set_byte(b, 17853, 97) + buf_set_byte(b, 17854, 116) + buf_set_byte(b, 17855, 101) + buf_set_byte(b, 17857, 108) + buf_set_byte(b, 17858, 105) + buf_set_byte(b, 17859, 115) + buf_set_byte(b, 17860, 116) + buf_set_byte(b, 17862, 118) + buf_set_byte(b, 17863, 101) + buf_set_byte(b, 17864, 114) + buf_set_byte(b, 17865, 105) + buf_set_byte(b, 17866, 102) + buf_set_byte(b, 17867, 121) + buf_set_byte(b, 17869, 69) + buf_set_byte(b, 17870, 95) + buf_set_byte(b, 17871, 66) + buf_set_byte(b, 17872, 65) + buf_set_byte(b, 17873, 68) + buf_set_byte(b, 17874, 95) + buf_set_byte(b, 17875, 65) + buf_set_byte(b, 17876, 82) + buf_set_byte(b, 17877, 71) + buf_set_byte(b, 17878, 83) + buf_set_byte(b, 17880, 115) + buf_set_byte(b, 17881, 110) + buf_set_byte(b, 17882, 97) + buf_set_byte(b, 17883, 112) + buf_set_byte(b, 17884, 115) + buf_set_byte(b, 17885, 104) + buf_set_byte(b, 17886, 111) + buf_set_byte(b, 17887, 116) + buf_set_byte(b, 17889, 112) + buf_set_byte(b, 17890, 114) + buf_set_byte(b, 17891, 111) + buf_set_byte(b, 17892, 118) + buf_set_byte(b, 17893, 105) + buf_set_byte(b, 17894, 100) + buf_set_byte(b, 17895, 101) + buf_set_byte(b, 17896, 95) + buf_set_byte(b, 17897, 115) + buf_set_byte(b, 17898, 116) + buf_set_byte(b, 17899, 111) + buf_set_byte(b, 17900, 114) + buf_set_byte(b, 17901, 101) + buf_set_byte(b, 17902, 95) + buf_set_byte(b, 17903, 100) + buf_set_byte(b, 17904, 105) + buf_set_byte(b, 17905, 114) + buf_set_byte(b, 17907, 45) + buf_set_byte(b, 17908, 45) + buf_set_byte(b, 17909, 100) + buf_set_byte(b, 17910, 114) + buf_set_byte(b, 17911, 121) + buf_set_byte(b, 17912, 45) + buf_set_byte(b, 17913, 114) + buf_set_byte(b, 17914, 117) + buf_set_byte(b, 17915, 110) + buf_set_byte(b, 17917, 45) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_18(b:int) -> int =
  let z = buf_set_byte(b, 17918, 45) + buf_set_byte(b, 17919, 105) + buf_set_byte(b, 17920, 103) + buf_set_byte(b, 17921, 110) + buf_set_byte(b, 17922, 111) + buf_set_byte(b, 17923, 114) + buf_set_byte(b, 17924, 101) + buf_set_byte(b, 17925, 45) + buf_set_byte(b, 17926, 115) + buf_set_byte(b, 17927, 110) + buf_set_byte(b, 17928, 97) + buf_set_byte(b, 17929, 112) + buf_set_byte(b, 17930, 115) + buf_set_byte(b, 17931, 104) + buf_set_byte(b, 17932, 111) + buf_set_byte(b, 17933, 116) + buf_set_byte(b, 17934, 115) + buf_set_byte(b, 17936, 69) + buf_set_byte(b, 17937, 95) + buf_set_byte(b, 17938, 66) + buf_set_byte(b, 17939, 65) + buf_set_byte(b, 17940, 68) + buf_set_byte(b, 17941, 95) + buf_set_byte(b, 17942, 70) + buf_set_byte(b, 17943, 76) + buf_set_byte(b, 17944, 65) + buf_set_byte(b, 17945, 71) + buf_set_byte(b, 17947, 117) + buf_set_byte(b, 17948, 115) + buf_set_byte(b, 17949, 101) + buf_set_byte(b, 17950, 95) + buf_set_byte(b, 17951, 45) + buf_set_byte(b, 17952, 45) + buf_set_byte(b, 17953, 100) + buf_set_byte(b, 17954, 114) + buf_set_byte(b, 17955, 121) + buf_set_byte(b, 17956, 45) + buf_set_byte(b, 17957, 114) + buf_set_byte(b, 17958, 117) + buf_set_byte(b, 17959, 110) + buf_set_byte(b, 17960, 95) + buf_set_byte(b, 17961, 45) + buf_set_byte(b, 17962, 45) + buf_set_byte(b, 17963, 105) + buf_set_byte(b, 17964, 103) + buf_set_byte(b, 17965, 110) + buf_set_byte(b, 17966, 111) + buf_set_byte(b, 17967, 114) + buf_set_byte(b, 17968, 101) + buf_set_byte(b, 17969, 45) + buf_set_byte(b, 17970, 115) + buf_set_byte(b, 17971, 110) + buf_set_byte(b, 17972, 97) + buf_set_byte(b, 17973, 112) + buf_set_byte(b, 17974, 115) + buf_set_byte(b, 17975, 104) + buf_set_byte(b, 17976, 111) + buf_set_byte(b, 17977, 116) + buf_set_byte(b, 17978, 115) + buf_set_byte(b, 17979, 95) + buf_set_byte(b, 17980, 45) + buf_set_byte(b, 17981, 45) + buf_set_byte(b, 17982, 106) + buf_set_byte(b, 17983, 115) + buf_set_byte(b, 17984, 111) + buf_set_byte(b, 17985, 110) + buf_set_byte(b, 17987, 85) + buf_set_byte(b, 17988, 115) + buf_set_byte(b, 17989, 97) + buf_set_byte(b, 17990, 103) + buf_set_byte(b, 17991, 101) + buf_set_byte(b, 17992, 58) + buf_set_byte(b, 17993, 32) + buf_set_byte(b, 17994, 103) + buf_set_byte(b, 17995, 115) + buf_set_byte(b, 17996, 95) + buf_set_byte(b, 17997, 115) + buf_set_byte(b, 17998, 121) + buf_set_byte(b, 17999, 109) + buf_set_byte(b, 18000, 115) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_19(b:int) -> int =
  let z = buf_set_byte(b, 18001, 116) + buf_set_byte(b, 18002, 111) + buf_set_byte(b, 18003, 114) + buf_set_byte(b, 18004, 101) + buf_set_byte(b, 18005, 95) + buf_set_byte(b, 18006, 99) + buf_set_byte(b, 18007, 97) + buf_set_byte(b, 18008, 115) + buf_set_byte(b, 18009, 46) + buf_set_byte(b, 18010, 101) + buf_set_byte(b, 18011, 108) + buf_set_byte(b, 18012, 102) + buf_set_byte(b, 18013, 32) + buf_set_byte(b, 18014, 103) + buf_set_byte(b, 18015, 99) + buf_set_byte(b, 18016, 32) + buf_set_byte(b, 18017, 60) + buf_set_byte(b, 18018, 115) + buf_set_byte(b, 18019, 116) + buf_set_byte(b, 18020, 111) + buf_set_byte(b, 18021, 114) + buf_set_byte(b, 18022, 101) + buf_set_byte(b, 18023, 62) + buf_set_byte(b, 18024, 32) + buf_set_byte(b, 18025, 91) + buf_set_byte(b, 18026, 45) + buf_set_byte(b, 18027, 45) + buf_set_byte(b, 18028, 100) + buf_set_byte(b, 18029, 114) + buf_set_byte(b, 18030, 121) + buf_set_byte(b, 18031, 45) + buf_set_byte(b, 18032, 114) + buf_set_byte(b, 18033, 117) + buf_set_byte(b, 18034, 110) + buf_set_byte(b, 18035, 93) + buf_set_byte(b, 18036, 32) + buf_set_byte(b, 18037, 91) + buf_set_byte(b, 18038, 45) + buf_set_byte(b, 18039, 45) + buf_set_byte(b, 18040, 105) + buf_set_byte(b, 18041, 103) + buf_set_byte(b, 18042, 110) + buf_set_byte(b, 18043, 111) + buf_set_byte(b, 18044, 114) + buf_set_byte(b, 18045, 101) + buf_set_byte(b, 18046, 45) + buf_set_byte(b, 18047, 115) + buf_set_byte(b, 18048, 110) + buf_set_byte(b, 18049, 97) + buf_set_byte(b, 18050, 112) + buf_set_byte(b, 18051, 115) + buf_set_byte(b, 18052, 104) + buf_set_byte(b, 18053, 111) + buf_set_byte(b, 18054, 116) + buf_set_byte(b, 18055, 115) + buf_set_byte(b, 18056, 93) + buf_set_byte(b, 18057, 32) + buf_set_byte(b, 18058, 91) + buf_set_byte(b, 18059, 45) + buf_set_byte(b, 18060, 45) + buf_set_byte(b, 18061, 106) + buf_set_byte(b, 18062, 115) + buf_set_byte(b, 18063, 111) + buf_set_byte(b, 18064, 110) + buf_set_byte(b, 18065, 93) + buf_set_byte(b, 18066, 10) + buf_set_byte(b, 18068, 69) + buf_set_byte(b, 18069, 95) + buf_set_byte(b, 18070, 71) + buf_set_byte(b, 18071, 67) + buf_set_byte(b, 18072, 95) + buf_set_byte(b, 18073, 76) + buf_set_byte(b, 18074, 73) + buf_set_byte(b, 18075, 77) + buf_set_byte(b, 18076, 73) + buf_set_byte(b, 18077, 84) + buf_set_byte(b, 18079, 116) + buf_set_byte(b, 18080, 111) + buf_set_byte(b, 18081, 111) + buf_set_byte(b, 18082, 95) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_20(b:int) -> int =
  let z = buf_set_byte(b, 18083, 109) + buf_set_byte(b, 18084, 97) + buf_set_byte(b, 18085, 110) + buf_set_byte(b, 18086, 121) + buf_set_byte(b, 18087, 95) + buf_set_byte(b, 18088, 108) + buf_set_byte(b, 18089, 105) + buf_set_byte(b, 18090, 118) + buf_set_byte(b, 18091, 101) + buf_set_byte(b, 18092, 95) + buf_set_byte(b, 18093, 104) + buf_set_byte(b, 18094, 97) + buf_set_byte(b, 18095, 115) + buf_set_byte(b, 18096, 104) + buf_set_byte(b, 18097, 101) + buf_set_byte(b, 18098, 115) + buf_set_byte(b, 18100, 69) + buf_set_byte(b, 18101, 95) + buf_set_byte(b, 18102, 83) + buf_set_byte(b, 18103, 78) + buf_set_byte(b, 18104, 65) + buf_set_byte(b, 18105, 80) + buf_set_byte(b, 18106, 95) + buf_set_byte(b, 18107, 80) + buf_set_byte(b, 18108, 73) + buf_set_byte(b, 18109, 78) + buf_set_byte(b, 18111, 99) + buf_set_byte(b, 18112, 111) + buf_set_byte(b, 18113, 114) + buf_set_byte(b, 18114, 114) + buf_set_byte(b, 18115, 117) + buf_set_byte(b, 18116, 112) + buf_set_byte(b, 18117, 116) + buf_set_byte(b, 18118, 95) + buf_set_byte(b, 18119, 115) + buf_set_byte(b, 18120, 110) + buf_set_byte(b, 18121, 97) + buf_set_byte(b, 18122, 112) + buf_set_byte(b, 18123, 115) + buf_set_byte(b, 18124, 104) + buf_set_byte(b, 18125, 111) + buf_set_byte(b, 18126, 116) + buf_set_byte(b, 18127, 95) + buf_set_byte(b, 18128, 111) + buf_set_byte(b, 18129, 114) + buf_set_byte(b, 18130, 95) + buf_set_byte(b, 18131, 108) + buf_set_byte(b, 18132, 105) + buf_set_byte(b, 18133, 109) + buf_set_byte(b, 18134, 105) + buf_set_byte(b, 18135, 116) + buf_set_byte(b, 18137, 69) + buf_set_byte(b, 18138, 95) + buf_set_byte(b, 18139, 79) + buf_set_byte(b, 18140, 66) + buf_set_byte(b, 18141, 74) + buf_set_byte(b, 18142, 95) + buf_set_byte(b, 18143, 68) + buf_set_byte(b, 18144, 73) + buf_set_byte(b, 18145, 82) + buf_set_byte(b, 18147, 123) + buf_set_byte(b, 18148, 34) + buf_set_byte(b, 18149, 115) + buf_set_byte(b, 18150, 116) + buf_set_byte(b, 18151, 97) + buf_set_byte(b, 18152, 116) + buf_set_byte(b, 18153, 117) + buf_set_byte(b, 18154, 115) + buf_set_byte(b, 18155, 34) + buf_set_byte(b, 18156, 58) + buf_set_byte(b, 18157, 34) + buf_set_byte(b, 18158, 79) + buf_set_byte(b, 18159, 75) + buf_set_byte(b, 18160, 34) + buf_set_byte(b, 18161, 44) + buf_set_byte(b, 18162, 34) + buf_set_byte(b, 18163, 108) + buf_set_byte(b, 18164, 105) + buf_set_byte(b, 18165, 118) + buf_set_byte(b, 18166, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_21(b:int) -> int =
  let z = buf_set_byte(b, 18167, 34) + buf_set_byte(b, 18168, 58) + buf_set_byte(b, 18170, 44) + buf_set_byte(b, 18171, 34) + buf_set_byte(b, 18172, 112) + buf_set_byte(b, 18173, 105) + buf_set_byte(b, 18174, 110) + buf_set_byte(b, 18175, 110) + buf_set_byte(b, 18176, 101) + buf_set_byte(b, 18177, 100) + buf_set_byte(b, 18178, 34) + buf_set_byte(b, 18179, 58) + buf_set_byte(b, 18181, 44) + buf_set_byte(b, 18182, 34) + buf_set_byte(b, 18183, 115) + buf_set_byte(b, 18184, 110) + buf_set_byte(b, 18185, 97) + buf_set_byte(b, 18186, 112) + buf_set_byte(b, 18187, 115) + buf_set_byte(b, 18188, 104) + buf_set_byte(b, 18189, 111) + buf_set_byte(b, 18190, 116) + buf_set_byte(b, 18191, 115) + buf_set_byte(b, 18192, 34) + buf_set_byte(b, 18193, 58) + buf_set_byte(b, 18195, 44) + buf_set_byte(b, 18196, 34) + buf_set_byte(b, 18197, 115) + buf_set_byte(b, 18198, 99) + buf_set_byte(b, 18199, 97) + buf_set_byte(b, 18200, 110) + buf_set_byte(b, 18201, 110) + buf_set_byte(b, 18202, 101) + buf_set_byte(b, 18203, 100) + buf_set_byte(b, 18204, 34) + buf_set_byte(b, 18205, 58) + buf_set_byte(b, 18207, 44) + buf_set_byte(b, 18208, 34) + buf_set_byte(b, 18209, 100) + buf_set_byte(b, 18210, 101) + buf_set_byte(b, 18211, 108) + buf_set_byte(b, 18212, 101) + buf_set_byte(b, 18213, 116) + buf_set_byte(b, 18214, 101) + buf_set_byte(b, 18215, 100) + buf_set_byte(b, 18216, 34) + buf_set_byte(b, 18217, 58) + buf_set_byte(b, 18219, 44) + buf_set_byte(b, 18220, 34) + buf_set_byte(b, 18221, 102) + buf_set_byte(b, 18222, 114) + buf_set_byte(b, 18223, 101) + buf_set_byte(b, 18224, 101) + buf_set_byte(b, 18225, 100) + buf_set_byte(b, 18226, 95) + buf_set_byte(b, 18227, 98) + buf_set_byte(b, 18228, 121) + buf_set_byte(b, 18229, 116) + buf_set_byte(b, 18230, 101) + buf_set_byte(b, 18231, 115) + buf_set_byte(b, 18232, 34) + buf_set_byte(b, 18233, 58) + buf_set_byte(b, 18235, 44) + buf_set_byte(b, 18236, 34) + buf_set_byte(b, 18237, 100) + buf_set_byte(b, 18238, 114) + buf_set_byte(b, 18239, 121) + buf_set_byte(b, 18240, 95) + buf_set_byte(b, 18241, 114) + buf_set_byte(b, 18242, 117) + buf_set_byte(b, 18243, 110) + buf_set_byte(b, 18244, 34) + buf_set_byte(b, 18245, 58) + buf_set_byte(b, 18247, 116) + buf_set_byte(b, 18248, 114) + buf_set_byte(b, 18249, 117) + buf_set_byte(b, 18250, 101) + buf_set_byte(b, 18252, 102) + buf_set_byte(b, 18253, 97) + buf_set_byte(b, 18254, 108) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_22(b:int) -> int =
  let z = buf_set_byte(b, 18255, 115) + buf_set_byte(b, 18256, 101) + buf_set_byte(b, 18258, 71) + buf_set_byte(b, 18259, 83) + buf_set_byte(b, 18260, 95) + buf_set_byte(b, 18261, 83) + buf_set_byte(b, 18262, 89) + buf_set_byte(b, 18263, 77) + buf_set_byte(b, 18264, 83) + buf_set_byte(b, 18265, 84) + buf_set_byte(b, 18266, 79) + buf_set_byte(b, 18267, 82) + buf_set_byte(b, 18268, 69) + buf_set_byte(b, 18269, 95) + buf_set_byte(b, 18270, 71) + buf_set_byte(b, 18271, 67) + buf_set_byte(b, 18272, 61) + buf_set_byte(b, 18273, 79) + buf_set_byte(b, 18274, 75) + buf_set_byte(b, 18275, 32) + buf_set_byte(b, 18276, 108) + buf_set_byte(b, 18277, 105) + buf_set_byte(b, 18278, 118) + buf_set_byte(b, 18279, 101) + buf_set_byte(b, 18280, 61) + buf_set_byte(b, 18282, 32) + buf_set_byte(b, 18283, 112) + buf_set_byte(b, 18284, 105) + buf_set_byte(b, 18285, 110) + buf_set_byte(b, 18286, 110) + buf_set_byte(b, 18287, 101) + buf_set_byte(b, 18288, 100) + buf_set_byte(b, 18289, 61) + buf_set_byte(b, 18291, 32) + buf_set_byte(b, 18292, 115) + buf_set_byte(b, 18293, 110) + buf_set_byte(b, 18294, 97) + buf_set_byte(b, 18295, 112) + buf_set_byte(b, 18296, 115) + buf_set_byte(b, 18297, 104) + buf_set_byte(b, 18298, 111) + buf_set_byte(b, 18299, 116) + buf_set_byte(b, 18300, 115) + buf_set_byte(b, 18301, 61) + buf_set_byte(b, 18303, 32) + buf_set_byte(b, 18304, 115) + buf_set_byte(b, 18305, 99) + buf_set_byte(b, 18306, 97) + buf_set_byte(b, 18307, 110) + buf_set_byte(b, 18308, 110) + buf_set_byte(b, 18309, 101) + buf_set_byte(b, 18310, 100) + buf_set_byte(b, 18311, 61) + buf_set_byte(b, 18313, 32) + buf_set_byte(b, 18314, 100) + buf_set_byte(b, 18315, 101) + buf_set_byte(b, 18316, 108) + buf_set_byte(b, 18317, 101) + buf_set_byte(b, 18318, 116) + buf_set_byte(b, 18319, 101) + buf_set_byte(b, 18320, 100) + buf_set_byte(b, 18321, 61) + buf_set_byte(b, 18323, 32) + buf_set_byte(b, 18324, 102) + buf_set_byte(b, 18325, 114) + buf_set_byte(b, 18326, 101) + buf_set_byte(b, 18327, 101) + buf_set_byte(b, 18328, 100) + buf_set_byte(b, 18329, 95) + buf_set_byte(b, 18330, 98) + buf_set_byte(b, 18331, 121) + buf_set_byte(b, 18332, 116) + buf_set_byte(b, 18333, 101) + buf_set_byte(b, 18334, 115) + buf_set_byte(b, 18335, 61) + buf_set_byte(b, 18337, 32) + buf_set_byte(b, 18338, 100) + buf_set_byte(b, 18339, 114) + buf_set_byte(b, 18340, 121) + buf_set_byte(b, 18341, 95) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_23(b:int) -> int =
  let z = buf_set_byte(b, 18342, 114) + buf_set_byte(b, 18343, 117) + buf_set_byte(b, 18344, 110) + buf_set_byte(b, 18345, 61) + buf_set_byte(b, 18347, 32) + buf_set_byte(b, 18348, 122) + buf_set_byte(b, 18349, 101) + buf_set_byte(b, 18350, 114) + buf_set_byte(b, 18351, 111) + buf_set_byte(b, 18352, 95) + buf_set_byte(b, 18353, 108) + buf_set_byte(b, 18354, 105) + buf_set_byte(b, 18355, 98) + buf_set_byte(b, 18356, 99) + buf_set_byte(b, 18357, 61) + buf_set_byte(b, 18358, 49) + buf_set_byte(b, 18359, 10) + buf_set_byte(b, 18361, 45) + buf_set_byte(b, 18362, 45) + buf_set_byte(b, 18363, 104) + buf_set_byte(b, 18364, 97) + buf_set_byte(b, 18365, 118) + buf_set_byte(b, 18366, 101) + buf_set_byte(b, 18367, 45) + buf_set_byte(b, 18368, 102) + buf_set_byte(b, 18369, 105) + buf_set_byte(b, 18370, 108) + buf_set_byte(b, 18371, 101) + buf_set_byte(b, 18373, 45) + buf_set_byte(b, 18374, 45) + buf_set_byte(b, 18375, 115) + buf_set_byte(b, 18376, 110) + buf_set_byte(b, 18377, 97) + buf_set_byte(b, 18378, 112) + buf_set_byte(b, 18379, 115) + buf_set_byte(b, 18380, 104) + buf_set_byte(b, 18381, 111) + buf_set_byte(b, 18382, 116) + buf_set_byte(b, 18384, 117) + buf_set_byte(b, 18385, 115) + buf_set_byte(b, 18386, 101) + buf_set_byte(b, 18387, 95) + buf_set_byte(b, 18388, 45) + buf_set_byte(b, 18389, 45) + buf_set_byte(b, 18390, 104) + buf_set_byte(b, 18391, 97) + buf_set_byte(b, 18392, 118) + buf_set_byte(b, 18393, 101) + buf_set_byte(b, 18394, 45) + buf_set_byte(b, 18395, 102) + buf_set_byte(b, 18396, 105) + buf_set_byte(b, 18397, 108) + buf_set_byte(b, 18398, 101) + buf_set_byte(b, 18399, 95) + buf_set_byte(b, 18400, 45) + buf_set_byte(b, 18401, 45) + buf_set_byte(b, 18402, 115) + buf_set_byte(b, 18403, 110) + buf_set_byte(b, 18404, 97) + buf_set_byte(b, 18405, 112) + buf_set_byte(b, 18406, 115) + buf_set_byte(b, 18407, 104) + buf_set_byte(b, 18408, 111) + buf_set_byte(b, 18409, 116) + buf_set_byte(b, 18410, 95) + buf_set_byte(b, 18411, 45) + buf_set_byte(b, 18412, 45) + buf_set_byte(b, 18413, 106) + buf_set_byte(b, 18414, 115) + buf_set_byte(b, 18415, 111) + buf_set_byte(b, 18416, 110) + buf_set_byte(b, 18418, 69) + buf_set_byte(b, 18419, 95) + buf_set_byte(b, 18420, 79) + buf_set_byte(b, 18421, 66) + buf_set_byte(b, 18422, 74) + buf_set_byte(b, 18423, 95) + buf_set_byte(b, 18424, 82) + buf_set_byte(b, 18425, 69) + buf_set_byte(b, 18426, 65) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_24(b:int) -> int =
  let z = buf_set_byte(b, 18427, 68) + buf_set_byte(b, 18429, 99) + buf_set_byte(b, 18430, 104) + buf_set_byte(b, 18431, 101) + buf_set_byte(b, 18432, 99) + buf_set_byte(b, 18433, 107) + buf_set_byte(b, 18434, 95) + buf_set_byte(b, 18435, 115) + buf_set_byte(b, 18436, 116) + buf_set_byte(b, 18437, 111) + buf_set_byte(b, 18438, 114) + buf_set_byte(b, 18439, 101) + buf_set_byte(b, 18440, 95) + buf_set_byte(b, 18441, 105) + buf_set_byte(b, 18442, 110) + buf_set_byte(b, 18443, 116) + buf_set_byte(b, 18444, 101) + buf_set_byte(b, 18445, 103) + buf_set_byte(b, 18446, 114) + buf_set_byte(b, 18447, 105) + buf_set_byte(b, 18448, 116) + buf_set_byte(b, 18449, 121) + buf_set_byte(b, 18451, 69) + buf_set_byte(b, 18452, 95) + buf_set_byte(b, 18453, 66) + buf_set_byte(b, 18454, 85) + buf_set_byte(b, 18455, 78) + buf_set_byte(b, 18456, 68) + buf_set_byte(b, 18457, 76) + buf_set_byte(b, 18458, 69) + buf_set_byte(b, 18459, 95) + buf_set_byte(b, 18460, 70) + buf_set_byte(b, 18461, 85) + buf_set_byte(b, 18462, 76) + buf_set_byte(b, 18463, 76) + buf_set_byte(b, 18465, 105) + buf_set_byte(b, 18466, 110) + buf_set_byte(b, 18467, 99) + buf_set_byte(b, 18468, 114) + buf_set_byte(b, 18469, 101) + buf_set_byte(b, 18470, 97) + buf_set_byte(b, 18471, 115) + buf_set_byte(b, 18472, 101) + buf_set_byte(b, 18473, 95) + buf_set_byte(b, 18474, 109) + buf_set_byte(b, 18475, 97) + buf_set_byte(b, 18476, 120) + buf_set_byte(b, 18477, 95) + buf_set_byte(b, 18478, 98) + buf_set_byte(b, 18479, 117) + buf_set_byte(b, 18480, 110) + buf_set_byte(b, 18481, 100) + buf_set_byte(b, 18482, 108) + buf_set_byte(b, 18483, 101) + buf_set_byte(b, 18484, 95) + buf_set_byte(b, 18485, 98) + buf_set_byte(b, 18486, 121) + buf_set_byte(b, 18487, 116) + buf_set_byte(b, 18488, 101) + buf_set_byte(b, 18489, 115) + buf_set_byte(b, 18491, 69) + buf_set_byte(b, 18492, 95) + buf_set_byte(b, 18493, 82) + buf_set_byte(b, 18494, 69) + buf_set_byte(b, 18495, 70) + buf_set_byte(b, 18496, 95) + buf_set_byte(b, 18497, 82) + buf_set_byte(b, 18498, 69) + buf_set_byte(b, 18499, 65) + buf_set_byte(b, 18500, 68) + buf_set_byte(b, 18502, 69) + buf_set_byte(b, 18503, 95) + buf_set_byte(b, 18504, 83) + buf_set_byte(b, 18505, 78) + buf_set_byte(b, 18506, 65) + buf_set_byte(b, 18507, 80) + buf_set_byte(b, 18508, 95) + buf_set_byte(b, 18509, 82) + buf_set_byte(b, 18510, 69) + buf_set_byte(b, 18511, 65) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_25(b:int) -> int =
  let z = buf_set_byte(b, 18512, 68) + buf_set_byte(b, 18514, 85) + buf_set_byte(b, 18515, 115) + buf_set_byte(b, 18516, 97) + buf_set_byte(b, 18517, 103) + buf_set_byte(b, 18518, 101) + buf_set_byte(b, 18519, 58) + buf_set_byte(b, 18520, 32) + buf_set_byte(b, 18521, 103) + buf_set_byte(b, 18522, 115) + buf_set_byte(b, 18523, 95) + buf_set_byte(b, 18524, 115) + buf_set_byte(b, 18525, 121) + buf_set_byte(b, 18526, 109) + buf_set_byte(b, 18527, 115) + buf_set_byte(b, 18528, 116) + buf_set_byte(b, 18529, 111) + buf_set_byte(b, 18530, 114) + buf_set_byte(b, 18531, 101) + buf_set_byte(b, 18532, 95) + buf_set_byte(b, 18533, 99) + buf_set_byte(b, 18534, 97) + buf_set_byte(b, 18535, 115) + buf_set_byte(b, 18536, 46) + buf_set_byte(b, 18537, 101) + buf_set_byte(b, 18538, 108) + buf_set_byte(b, 18539, 102) + buf_set_byte(b, 18540, 32) + buf_set_byte(b, 18541, 101) + buf_set_byte(b, 18542, 120) + buf_set_byte(b, 18543, 112) + buf_set_byte(b, 18544, 111) + buf_set_byte(b, 18545, 114) + buf_set_byte(b, 18546, 116) + buf_set_byte(b, 18547, 32) + buf_set_byte(b, 18548, 60) + buf_set_byte(b, 18549, 115) + buf_set_byte(b, 18550, 116) + buf_set_byte(b, 18551, 111) + buf_set_byte(b, 18552, 114) + buf_set_byte(b, 18553, 101) + buf_set_byte(b, 18554, 95) + buf_set_byte(b, 18555, 100) + buf_set_byte(b, 18556, 105) + buf_set_byte(b, 18557, 114) + buf_set_byte(b, 18558, 62) + buf_set_byte(b, 18559, 32) + buf_set_byte(b, 18560, 60) + buf_set_byte(b, 18561, 98) + buf_set_byte(b, 18562, 117) + buf_set_byte(b, 18563, 110) + buf_set_byte(b, 18564, 100) + buf_set_byte(b, 18565, 108) + buf_set_byte(b, 18566, 101) + buf_set_byte(b, 18567, 95) + buf_set_byte(b, 18568, 102) + buf_set_byte(b, 18569, 105) + buf_set_byte(b, 18570, 108) + buf_set_byte(b, 18571, 101) + buf_set_byte(b, 18572, 62) + buf_set_byte(b, 18573, 32) + buf_set_byte(b, 18574, 91) + buf_set_byte(b, 18575, 45) + buf_set_byte(b, 18576, 45) + buf_set_byte(b, 18577, 104) + buf_set_byte(b, 18578, 97) + buf_set_byte(b, 18579, 118) + buf_set_byte(b, 18580, 101) + buf_set_byte(b, 18581, 45) + buf_set_byte(b, 18582, 102) + buf_set_byte(b, 18583, 105) + buf_set_byte(b, 18584, 108) + buf_set_byte(b, 18585, 101) + buf_set_byte(b, 18586, 32) + buf_set_byte(b, 18587, 60) + buf_set_byte(b, 18588, 112) + buf_set_byte(b, 18589, 97) + buf_set_byte(b, 18590, 116) + buf_set_byte(b, 18591, 104) + buf_set_byte(b, 18592, 62) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_26(b:int) -> int =
  let z = buf_set_byte(b, 18593, 93) + buf_set_byte(b, 18594, 32) + buf_set_byte(b, 18595, 91) + buf_set_byte(b, 18596, 45) + buf_set_byte(b, 18597, 45) + buf_set_byte(b, 18598, 115) + buf_set_byte(b, 18599, 110) + buf_set_byte(b, 18600, 97) + buf_set_byte(b, 18601, 112) + buf_set_byte(b, 18602, 115) + buf_set_byte(b, 18603, 104) + buf_set_byte(b, 18604, 111) + buf_set_byte(b, 18605, 116) + buf_set_byte(b, 18606, 32) + buf_set_byte(b, 18607, 60) + buf_set_byte(b, 18608, 115) + buf_set_byte(b, 18609, 104) + buf_set_byte(b, 18610, 97) + buf_set_byte(b, 18611, 62) + buf_set_byte(b, 18612, 93) + buf_set_byte(b, 18613, 32) + buf_set_byte(b, 18614, 91) + buf_set_byte(b, 18615, 45) + buf_set_byte(b, 18616, 45) + buf_set_byte(b, 18617, 106) + buf_set_byte(b, 18618, 115) + buf_set_byte(b, 18619, 111) + buf_set_byte(b, 18620, 110) + buf_set_byte(b, 18621, 93) + buf_set_byte(b, 18622, 10) + buf_set_byte(b, 18624, 69) + buf_set_byte(b, 18625, 95) + buf_set_byte(b, 18626, 72) + buf_set_byte(b, 18627, 65) + buf_set_byte(b, 18628, 86) + buf_set_byte(b, 18629, 69) + buf_set_byte(b, 18630, 95) + buf_set_byte(b, 18631, 70) + buf_set_byte(b, 18632, 73) + buf_set_byte(b, 18633, 76) + buf_set_byte(b, 18634, 69) + buf_set_byte(b, 18636, 99) + buf_set_byte(b, 18637, 104) + buf_set_byte(b, 18638, 101) + buf_set_byte(b, 18639, 99) + buf_set_byte(b, 18640, 107) + buf_set_byte(b, 18641, 95) + buf_set_byte(b, 18642, 104) + buf_set_byte(b, 18643, 97) + buf_set_byte(b, 18644, 118) + buf_set_byte(b, 18645, 101) + buf_set_byte(b, 18646, 95) + buf_set_byte(b, 18647, 102) + buf_set_byte(b, 18648, 105) + buf_set_byte(b, 18649, 108) + buf_set_byte(b, 18650, 101) + buf_set_byte(b, 18651, 95) + buf_set_byte(b, 18652, 112) + buf_set_byte(b, 18653, 97) + buf_set_byte(b, 18654, 116) + buf_set_byte(b, 18655, 104) + buf_set_byte(b, 18657, 71) + buf_set_byte(b, 18658, 83) + buf_set_byte(b, 18659, 83) + buf_set_byte(b, 18660, 82) + buf_set_byte(b, 18661, 48) + buf_set_byte(b, 18662, 48) + buf_set_byte(b, 18663, 48) + buf_set_byte(b, 18664, 49) + buf_set_byte(b, 18666, 69) + buf_set_byte(b, 18667, 95) + buf_set_byte(b, 18668, 66) + buf_set_byte(b, 18669, 85) + buf_set_byte(b, 18670, 78) + buf_set_byte(b, 18671, 68) + buf_set_byte(b, 18672, 76) + buf_set_byte(b, 18673, 69) + buf_set_byte(b, 18674, 95) + buf_set_byte(b, 18675, 87) + buf_set_byte(b, 18676, 82) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_27(b:int) -> int =
  let z = buf_set_byte(b, 18677, 73) + buf_set_byte(b, 18678, 84) + buf_set_byte(b, 18679, 69) + buf_set_byte(b, 18681, 123) + buf_set_byte(b, 18682, 34) + buf_set_byte(b, 18683, 115) + buf_set_byte(b, 18684, 116) + buf_set_byte(b, 18685, 97) + buf_set_byte(b, 18686, 116) + buf_set_byte(b, 18687, 117) + buf_set_byte(b, 18688, 115) + buf_set_byte(b, 18689, 34) + buf_set_byte(b, 18690, 58) + buf_set_byte(b, 18691, 34) + buf_set_byte(b, 18692, 79) + buf_set_byte(b, 18693, 75) + buf_set_byte(b, 18694, 34) + buf_set_byte(b, 18695, 44) + buf_set_byte(b, 18696, 34) + buf_set_byte(b, 18697, 111) + buf_set_byte(b, 18698, 98) + buf_set_byte(b, 18699, 106) + buf_set_byte(b, 18700, 101) + buf_set_byte(b, 18701, 99) + buf_set_byte(b, 18702, 116) + buf_set_byte(b, 18703, 115) + buf_set_byte(b, 18704, 34) + buf_set_byte(b, 18705, 58) + buf_set_byte(b, 18707, 44) + buf_set_byte(b, 18708, 34) + buf_set_byte(b, 18709, 115) + buf_set_byte(b, 18710, 107) + buf_set_byte(b, 18711, 105) + buf_set_byte(b, 18712, 112) + buf_set_byte(b, 18713, 112) + buf_set_byte(b, 18714, 101) + buf_set_byte(b, 18715, 100) + buf_set_byte(b, 18716, 34) + buf_set_byte(b, 18717, 58) + buf_set_byte(b, 18719, 44) + buf_set_byte(b, 18720, 34) + buf_set_byte(b, 18721, 114) + buf_set_byte(b, 18722, 101) + buf_set_byte(b, 18723, 102) + buf_set_byte(b, 18724, 115) + buf_set_byte(b, 18725, 34) + buf_set_byte(b, 18726, 58) + buf_set_byte(b, 18728, 44) + buf_set_byte(b, 18729, 34) + buf_set_byte(b, 18730, 98) + buf_set_byte(b, 18731, 117) + buf_set_byte(b, 18732, 110) + buf_set_byte(b, 18733, 100) + buf_set_byte(b, 18734, 108) + buf_set_byte(b, 18735, 101) + buf_set_byte(b, 18736, 95) + buf_set_byte(b, 18737, 115) + buf_set_byte(b, 18738, 104) + buf_set_byte(b, 18739, 97) + buf_set_byte(b, 18740, 50) + buf_set_byte(b, 18741, 53) + buf_set_byte(b, 18742, 54) + buf_set_byte(b, 18743, 34) + buf_set_byte(b, 18744, 58) + buf_set_byte(b, 18745, 34) + buf_set_byte(b, 18747, 34) + buf_set_byte(b, 18748, 44) + buf_set_byte(b, 18749, 34) + buf_set_byte(b, 18750, 122) + buf_set_byte(b, 18751, 101) + buf_set_byte(b, 18752, 114) + buf_set_byte(b, 18753, 111) + buf_set_byte(b, 18754, 95) + buf_set_byte(b, 18755, 108) + buf_set_byte(b, 18756, 105) + buf_set_byte(b, 18757, 98) + buf_set_byte(b, 18758, 99) + buf_set_byte(b, 18759, 34) + buf_set_byte(b, 18760, 58) + buf_set_byte(b, 18761, 116) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_28(b:int) -> int =
  let z = buf_set_byte(b, 18762, 114) + buf_set_byte(b, 18763, 117) + buf_set_byte(b, 18764, 101) + buf_set_byte(b, 18765, 125) + buf_set_byte(b, 18766, 10) + buf_set_byte(b, 18768, 71) + buf_set_byte(b, 18769, 83) + buf_set_byte(b, 18770, 95) + buf_set_byte(b, 18771, 83) + buf_set_byte(b, 18772, 89) + buf_set_byte(b, 18773, 77) + buf_set_byte(b, 18774, 83) + buf_set_byte(b, 18775, 84) + buf_set_byte(b, 18776, 79) + buf_set_byte(b, 18777, 82) + buf_set_byte(b, 18778, 69) + buf_set_byte(b, 18779, 95) + buf_set_byte(b, 18780, 69) + buf_set_byte(b, 18781, 88) + buf_set_byte(b, 18782, 80) + buf_set_byte(b, 18783, 79) + buf_set_byte(b, 18784, 82) + buf_set_byte(b, 18785, 84) + buf_set_byte(b, 18786, 61) + buf_set_byte(b, 18787, 79) + buf_set_byte(b, 18788, 75) + buf_set_byte(b, 18789, 32) + buf_set_byte(b, 18790, 111) + buf_set_byte(b, 18791, 98) + buf_set_byte(b, 18792, 106) + buf_set_byte(b, 18793, 101) + buf_set_byte(b, 18794, 99) + buf_set_byte(b, 18795, 116) + buf_set_byte(b, 18796, 115) + buf_set_byte(b, 18797, 61) + buf_set_byte(b, 18799, 32) + buf_set_byte(b, 18800, 115) + buf_set_byte(b, 18801, 107) + buf_set_byte(b, 18802, 105) + buf_set_byte(b, 18803, 112) + buf_set_byte(b, 18804, 112) + buf_set_byte(b, 18805, 101) + buf_set_byte(b, 18806, 100) + buf_set_byte(b, 18807, 61) + buf_set_byte(b, 18809, 32) + buf_set_byte(b, 18810, 114) + buf_set_byte(b, 18811, 101) + buf_set_byte(b, 18812, 102) + buf_set_byte(b, 18813, 115) + buf_set_byte(b, 18814, 61) + buf_set_byte(b, 18816, 32) + buf_set_byte(b, 18817, 115) + buf_set_byte(b, 18818, 104) + buf_set_byte(b, 18819, 97) + buf_set_byte(b, 18820, 50) + buf_set_byte(b, 18821, 53) + buf_set_byte(b, 18822, 54) + buf_set_byte(b, 18823, 61) + buf_set_byte(b, 18825, 117) + buf_set_byte(b, 18826, 115) + buf_set_byte(b, 18827, 101) + buf_set_byte(b, 18828, 95) + buf_set_byte(b, 18829, 45) + buf_set_byte(b, 18830, 45) + buf_set_byte(b, 18831, 100) + buf_set_byte(b, 18832, 114) + buf_set_byte(b, 18833, 121) + buf_set_byte(b, 18834, 45) + buf_set_byte(b, 18835, 114) + buf_set_byte(b, 18836, 117) + buf_set_byte(b, 18837, 110) + buf_set_byte(b, 18838, 95) + buf_set_byte(b, 18839, 45) + buf_set_byte(b, 18840, 45) + buf_set_byte(b, 18841, 106) + buf_set_byte(b, 18842, 115) + buf_set_byte(b, 18843, 111) + buf_set_byte(b, 18844, 110) + buf_set_byte(b, 18846, 69) + buf_set_byte(b, 18847, 95) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_29(b:int) -> int =
  let z = buf_set_byte(b, 18848, 66) + buf_set_byte(b, 18849, 85) + buf_set_byte(b, 18850, 78) + buf_set_byte(b, 18851, 68) + buf_set_byte(b, 18852, 76) + buf_set_byte(b, 18853, 69) + buf_set_byte(b, 18854, 95) + buf_set_byte(b, 18855, 67) + buf_set_byte(b, 18856, 79) + buf_set_byte(b, 18857, 82) + buf_set_byte(b, 18858, 82) + buf_set_byte(b, 18859, 85) + buf_set_byte(b, 18860, 80) + buf_set_byte(b, 18861, 84) + buf_set_byte(b, 18863, 116) + buf_set_byte(b, 18864, 114) + buf_set_byte(b, 18865, 117) + buf_set_byte(b, 18866, 110) + buf_set_byte(b, 18867, 99) + buf_set_byte(b, 18868, 97) + buf_set_byte(b, 18869, 116) + buf_set_byte(b, 18870, 101) + buf_set_byte(b, 18871, 100) + buf_set_byte(b, 18872, 95) + buf_set_byte(b, 18873, 114) + buf_set_byte(b, 18874, 101) + buf_set_byte(b, 18875, 99) + buf_set_byte(b, 18876, 111) + buf_set_byte(b, 18877, 114) + buf_set_byte(b, 18878, 100) + buf_set_byte(b, 18879, 95) + buf_set_byte(b, 18880, 104) + buf_set_byte(b, 18881, 100) + buf_set_byte(b, 18882, 114) + buf_set_byte(b, 18884, 105) + buf_set_byte(b, 18885, 110) + buf_set_byte(b, 18886, 118) + buf_set_byte(b, 18887, 97) + buf_set_byte(b, 18888, 108) + buf_set_byte(b, 18889, 105) + buf_set_byte(b, 18890, 100) + buf_set_byte(b, 18891, 95) + buf_set_byte(b, 18892, 114) + buf_set_byte(b, 18893, 101) + buf_set_byte(b, 18894, 99) + buf_set_byte(b, 18895, 111) + buf_set_byte(b, 18896, 114) + buf_set_byte(b, 18897, 100) + buf_set_byte(b, 18898, 95) + buf_set_byte(b, 18899, 98) + buf_set_byte(b, 18900, 111) + buf_set_byte(b, 18901, 117) + buf_set_byte(b, 18902, 110) + buf_set_byte(b, 18903, 100) + buf_set_byte(b, 18904, 115) + buf_set_byte(b, 18906, 110) + buf_set_byte(b, 18907, 111) + buf_set_byte(b, 18908, 110) + buf_set_byte(b, 18909, 95) + buf_set_byte(b, 18910, 104) + buf_set_byte(b, 18911, 101) + buf_set_byte(b, 18912, 120) + buf_set_byte(b, 18913, 95) + buf_set_byte(b, 18914, 114) + buf_set_byte(b, 18915, 101) + buf_set_byte(b, 18916, 99) + buf_set_byte(b, 18917, 111) + buf_set_byte(b, 18918, 114) + buf_set_byte(b, 18919, 100) + buf_set_byte(b, 18920, 95) + buf_set_byte(b, 18921, 105) + buf_set_byte(b, 18922, 100) + buf_set_byte(b, 18924, 114) + buf_set_byte(b, 18925, 101) + buf_set_byte(b, 18926, 99) + buf_set_byte(b, 18927, 111) + buf_set_byte(b, 18928, 114) + buf_set_byte(b, 18929, 100) + buf_set_byte(b, 18930, 95) + buf_set_byte(b, 18931, 115) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_30(b:int) -> int =
  let z = buf_set_byte(b, 18932, 104) + buf_set_byte(b, 18933, 97) + buf_set_byte(b, 18934, 50) + buf_set_byte(b, 18935, 53) + buf_set_byte(b, 18936, 54) + buf_set_byte(b, 18937, 95) + buf_set_byte(b, 18938, 109) + buf_set_byte(b, 18939, 105) + buf_set_byte(b, 18940, 115) + buf_set_byte(b, 18941, 109) + buf_set_byte(b, 18942, 97) + buf_set_byte(b, 18943, 116) + buf_set_byte(b, 18944, 99) + buf_set_byte(b, 18945, 104) + buf_set_byte(b, 18947, 99) + buf_set_byte(b, 18948, 111) + buf_set_byte(b, 18949, 110) + buf_set_byte(b, 18950, 116) + buf_set_byte(b, 18951, 101) + buf_set_byte(b, 18952, 110) + buf_set_byte(b, 18953, 116) + buf_set_byte(b, 18954, 95) + buf_set_byte(b, 18955, 105) + buf_set_byte(b, 18956, 100) + buf_set_byte(b, 18957, 95) + buf_set_byte(b, 18958, 109) + buf_set_byte(b, 18959, 105) + buf_set_byte(b, 18960, 115) + buf_set_byte(b, 18961, 109) + buf_set_byte(b, 18962, 97) + buf_set_byte(b, 18963, 116) + buf_set_byte(b, 18964, 99) + buf_set_byte(b, 18965, 104) + buf_set_byte(b, 18967, 117) + buf_set_byte(b, 18968, 110) + buf_set_byte(b, 18969, 107) + buf_set_byte(b, 18970, 110) + buf_set_byte(b, 18971, 111) + buf_set_byte(b, 18972, 119) + buf_set_byte(b, 18973, 110) + buf_set_byte(b, 18974, 95) + buf_set_byte(b, 18975, 114) + buf_set_byte(b, 18976, 101) + buf_set_byte(b, 18977, 99) + buf_set_byte(b, 18978, 111) + buf_set_byte(b, 18979, 114) + buf_set_byte(b, 18980, 100) + buf_set_byte(b, 18981, 95) + buf_set_byte(b, 18982, 116) + buf_set_byte(b, 18983, 121) + buf_set_byte(b, 18984, 112) + buf_set_byte(b, 18985, 101) + buf_set_byte(b, 18987, 99) + buf_set_byte(b, 18988, 104) + buf_set_byte(b, 18989, 101) + buf_set_byte(b, 18990, 99) + buf_set_byte(b, 18991, 107) + buf_set_byte(b, 18992, 95) + buf_set_byte(b, 18993, 112) + buf_set_byte(b, 18994, 101) + buf_set_byte(b, 18995, 114) + buf_set_byte(b, 18996, 109) + buf_set_byte(b, 18997, 115) + buf_set_byte(b, 18999, 85) + buf_set_byte(b, 19000, 115) + buf_set_byte(b, 19001, 97) + buf_set_byte(b, 19002, 103) + buf_set_byte(b, 19003, 101) + buf_set_byte(b, 19004, 58) + buf_set_byte(b, 19005, 32) + buf_set_byte(b, 19006, 103) + buf_set_byte(b, 19007, 115) + buf_set_byte(b, 19008, 95) + buf_set_byte(b, 19009, 115) + buf_set_byte(b, 19010, 121) + buf_set_byte(b, 19011, 109) + buf_set_byte(b, 19012, 115) + buf_set_byte(b, 19013, 116) + buf_set_byte(b, 19014, 111) + buf_set_byte(b, 19015, 114) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_31(b:int) -> int =
  let z = buf_set_byte(b, 19016, 101) + buf_set_byte(b, 19017, 95) + buf_set_byte(b, 19018, 99) + buf_set_byte(b, 19019, 97) + buf_set_byte(b, 19020, 115) + buf_set_byte(b, 19021, 46) + buf_set_byte(b, 19022, 101) + buf_set_byte(b, 19023, 108) + buf_set_byte(b, 19024, 102) + buf_set_byte(b, 19025, 32) + buf_set_byte(b, 19026, 105) + buf_set_byte(b, 19027, 109) + buf_set_byte(b, 19028, 112) + buf_set_byte(b, 19029, 111) + buf_set_byte(b, 19030, 114) + buf_set_byte(b, 19031, 116) + buf_set_byte(b, 19032, 32) + buf_set_byte(b, 19033, 60) + buf_set_byte(b, 19034, 115) + buf_set_byte(b, 19035, 116) + buf_set_byte(b, 19036, 111) + buf_set_byte(b, 19037, 114) + buf_set_byte(b, 19038, 101) + buf_set_byte(b, 19039, 95) + buf_set_byte(b, 19040, 100) + buf_set_byte(b, 19041, 105) + buf_set_byte(b, 19042, 114) + buf_set_byte(b, 19043, 62) + buf_set_byte(b, 19044, 32) + buf_set_byte(b, 19045, 60) + buf_set_byte(b, 19046, 98) + buf_set_byte(b, 19047, 117) + buf_set_byte(b, 19048, 110) + buf_set_byte(b, 19049, 100) + buf_set_byte(b, 19050, 108) + buf_set_byte(b, 19051, 101) + buf_set_byte(b, 19052, 95) + buf_set_byte(b, 19053, 102) + buf_set_byte(b, 19054, 105) + buf_set_byte(b, 19055, 108) + buf_set_byte(b, 19056, 101) + buf_set_byte(b, 19057, 62) + buf_set_byte(b, 19058, 32) + buf_set_byte(b, 19059, 91) + buf_set_byte(b, 19060, 45) + buf_set_byte(b, 19061, 45) + buf_set_byte(b, 19062, 100) + buf_set_byte(b, 19063, 114) + buf_set_byte(b, 19064, 121) + buf_set_byte(b, 19065, 45) + buf_set_byte(b, 19066, 114) + buf_set_byte(b, 19067, 117) + buf_set_byte(b, 19068, 110) + buf_set_byte(b, 19069, 93) + buf_set_byte(b, 19070, 32) + buf_set_byte(b, 19071, 91) + buf_set_byte(b, 19072, 45) + buf_set_byte(b, 19073, 45) + buf_set_byte(b, 19074, 106) + buf_set_byte(b, 19075, 115) + buf_set_byte(b, 19076, 111) + buf_set_byte(b, 19077, 110) + buf_set_byte(b, 19078, 93) + buf_set_byte(b, 19079, 10) + buf_set_byte(b, 19081, 69) + buf_set_byte(b, 19082, 95) + buf_set_byte(b, 19083, 66) + buf_set_byte(b, 19084, 85) + buf_set_byte(b, 19085, 78) + buf_set_byte(b, 19086, 68) + buf_set_byte(b, 19087, 76) + buf_set_byte(b, 19088, 69) + buf_set_byte(b, 19089, 95) + buf_set_byte(b, 19090, 82) + buf_set_byte(b, 19091, 69) + buf_set_byte(b, 19092, 65) + buf_set_byte(b, 19093, 68) + buf_set_byte(b, 19095, 99) + buf_set_byte(b, 19096, 104) + buf_set_byte(b, 19097, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_32(b:int) -> int =
  let z = buf_set_byte(b, 19098, 99) + buf_set_byte(b, 19099, 107) + buf_set_byte(b, 19100, 95) + buf_set_byte(b, 19101, 98) + buf_set_byte(b, 19102, 117) + buf_set_byte(b, 19103, 110) + buf_set_byte(b, 19104, 100) + buf_set_byte(b, 19105, 108) + buf_set_byte(b, 19106, 101) + buf_set_byte(b, 19107, 95) + buf_set_byte(b, 19108, 112) + buf_set_byte(b, 19109, 97) + buf_set_byte(b, 19110, 116) + buf_set_byte(b, 19111, 104) + buf_set_byte(b, 19112, 95) + buf_set_byte(b, 19113, 97) + buf_set_byte(b, 19114, 110) + buf_set_byte(b, 19115, 100) + buf_set_byte(b, 19116, 95) + buf_set_byte(b, 19117, 115) + buf_set_byte(b, 19118, 105) + buf_set_byte(b, 19119, 122) + buf_set_byte(b, 19120, 101) + buf_set_byte(b, 19122, 98) + buf_set_byte(b, 19123, 97) + buf_set_byte(b, 19124, 100) + buf_set_byte(b, 19125, 95) + buf_set_byte(b, 19126, 109) + buf_set_byte(b, 19127, 97) + buf_set_byte(b, 19128, 103) + buf_set_byte(b, 19129, 105) + buf_set_byte(b, 19130, 99) + buf_set_byte(b, 19131, 95) + buf_set_byte(b, 19132, 111) + buf_set_byte(b, 19133, 114) + buf_set_byte(b, 19134, 95) + buf_set_byte(b, 19135, 116) + buf_set_byte(b, 19136, 114) + buf_set_byte(b, 19137, 117) + buf_set_byte(b, 19138, 110) + buf_set_byte(b, 19139, 99) + buf_set_byte(b, 19140, 97) + buf_set_byte(b, 19141, 116) + buf_set_byte(b, 19142, 101) + buf_set_byte(b, 19143, 100) + buf_set_byte(b, 19145, 98) + buf_set_byte(b, 19146, 117) + buf_set_byte(b, 19147, 110) + buf_set_byte(b, 19148, 100) + buf_set_byte(b, 19149, 108) + buf_set_byte(b, 19150, 101) + buf_set_byte(b, 19151, 95) + buf_set_byte(b, 19152, 115) + buf_set_byte(b, 19153, 104) + buf_set_byte(b, 19154, 97) + buf_set_byte(b, 19155, 50) + buf_set_byte(b, 19156, 53) + buf_set_byte(b, 19157, 54) + buf_set_byte(b, 19158, 95) + buf_set_byte(b, 19159, 109) + buf_set_byte(b, 19160, 105) + buf_set_byte(b, 19161, 115) + buf_set_byte(b, 19162, 109) + buf_set_byte(b, 19163, 97) + buf_set_byte(b, 19164, 116) + buf_set_byte(b, 19165, 99) + buf_set_byte(b, 19166, 104) + buf_set_byte(b, 19168, 116) + buf_set_byte(b, 19169, 114) + buf_set_byte(b, 19170, 97) + buf_set_byte(b, 19171, 105) + buf_set_byte(b, 19172, 108) + buf_set_byte(b, 19173, 105) + buf_set_byte(b, 19174, 110) + buf_set_byte(b, 19175, 103) + buf_set_byte(b, 19176, 95) + buf_set_byte(b, 19177, 103) + buf_set_byte(b, 19178, 97) + buf_set_byte(b, 19179, 114) + buf_set_byte(b, 19180, 98) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_33(b:int) -> int =
  let z = buf_set_byte(b, 19181, 97) + buf_set_byte(b, 19182, 103) + buf_set_byte(b, 19183, 101) + buf_set_byte(b, 19185, 123) + buf_set_byte(b, 19186, 34) + buf_set_byte(b, 19187, 115) + buf_set_byte(b, 19188, 116) + buf_set_byte(b, 19189, 97) + buf_set_byte(b, 19190, 116) + buf_set_byte(b, 19191, 117) + buf_set_byte(b, 19192, 115) + buf_set_byte(b, 19193, 34) + buf_set_byte(b, 19194, 58) + buf_set_byte(b, 19195, 34) + buf_set_byte(b, 19196, 79) + buf_set_byte(b, 19197, 75) + buf_set_byte(b, 19198, 34) + buf_set_byte(b, 19199, 44) + buf_set_byte(b, 19200, 34) + buf_set_byte(b, 19201, 111) + buf_set_byte(b, 19202, 98) + buf_set_byte(b, 19203, 106) + buf_set_byte(b, 19204, 101) + buf_set_byte(b, 19205, 99) + buf_set_byte(b, 19206, 116) + buf_set_byte(b, 19207, 115) + buf_set_byte(b, 19208, 95) + buf_set_byte(b, 19209, 110) + buf_set_byte(b, 19210, 101) + buf_set_byte(b, 19211, 119) + buf_set_byte(b, 19212, 34) + buf_set_byte(b, 19213, 58) + buf_set_byte(b, 19215, 44) + buf_set_byte(b, 19216, 34) + buf_set_byte(b, 19217, 111) + buf_set_byte(b, 19218, 98) + buf_set_byte(b, 19219, 106) + buf_set_byte(b, 19220, 101) + buf_set_byte(b, 19221, 99) + buf_set_byte(b, 19222, 116) + buf_set_byte(b, 19223, 115) + buf_set_byte(b, 19224, 95) + buf_set_byte(b, 19225, 100) + buf_set_byte(b, 19226, 117) + buf_set_byte(b, 19227, 112) + buf_set_byte(b, 19228, 34) + buf_set_byte(b, 19229, 58) + buf_set_byte(b, 19231, 44) + buf_set_byte(b, 19232, 34) + buf_set_byte(b, 19233, 114) + buf_set_byte(b, 19234, 101) + buf_set_byte(b, 19235, 102) + buf_set_byte(b, 19236, 115) + buf_set_byte(b, 19237, 95) + buf_set_byte(b, 19238, 115) + buf_set_byte(b, 19239, 119) + buf_set_byte(b, 19240, 97) + buf_set_byte(b, 19241, 112) + buf_set_byte(b, 19242, 112) + buf_set_byte(b, 19243, 101) + buf_set_byte(b, 19244, 100) + buf_set_byte(b, 19245, 34) + buf_set_byte(b, 19246, 58) + buf_set_byte(b, 19248, 44) + buf_set_byte(b, 19249, 34) + buf_set_byte(b, 19250, 115) + buf_set_byte(b, 19251, 110) + buf_set_byte(b, 19252, 97) + buf_set_byte(b, 19253, 112) + buf_set_byte(b, 19254, 115) + buf_set_byte(b, 19255, 104) + buf_set_byte(b, 19256, 111) + buf_set_byte(b, 19257, 116) + buf_set_byte(b, 19258, 115) + buf_set_byte(b, 19259, 95) + buf_set_byte(b, 19260, 110) + buf_set_byte(b, 19261, 101) + buf_set_byte(b, 19262, 119) + buf_set_byte(b, 19263, 34) + buf_set_byte(b, 19264, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_34(b:int) -> int =
  let z = buf_set_byte(b, 19266, 71) + buf_set_byte(b, 19267, 83) + buf_set_byte(b, 19268, 95) + buf_set_byte(b, 19269, 83) + buf_set_byte(b, 19270, 89) + buf_set_byte(b, 19271, 77) + buf_set_byte(b, 19272, 83) + buf_set_byte(b, 19273, 84) + buf_set_byte(b, 19274, 79) + buf_set_byte(b, 19275, 82) + buf_set_byte(b, 19276, 69) + buf_set_byte(b, 19277, 95) + buf_set_byte(b, 19278, 73) + buf_set_byte(b, 19279, 77) + buf_set_byte(b, 19280, 80) + buf_set_byte(b, 19281, 79) + buf_set_byte(b, 19282, 82) + buf_set_byte(b, 19283, 84) + buf_set_byte(b, 19284, 61) + buf_set_byte(b, 19285, 79) + buf_set_byte(b, 19286, 75) + buf_set_byte(b, 19287, 32) + buf_set_byte(b, 19288, 111) + buf_set_byte(b, 19289, 98) + buf_set_byte(b, 19290, 106) + buf_set_byte(b, 19291, 101) + buf_set_byte(b, 19292, 99) + buf_set_byte(b, 19293, 116) + buf_set_byte(b, 19294, 115) + buf_set_byte(b, 19295, 95) + buf_set_byte(b, 19296, 110) + buf_set_byte(b, 19297, 101) + buf_set_byte(b, 19298, 119) + buf_set_byte(b, 19299, 61) + buf_set_byte(b, 19301, 32) + buf_set_byte(b, 19302, 111) + buf_set_byte(b, 19303, 98) + buf_set_byte(b, 19304, 106) + buf_set_byte(b, 19305, 101) + buf_set_byte(b, 19306, 99) + buf_set_byte(b, 19307, 116) + buf_set_byte(b, 19308, 115) + buf_set_byte(b, 19309, 95) + buf_set_byte(b, 19310, 100) + buf_set_byte(b, 19311, 117) + buf_set_byte(b, 19312, 112) + buf_set_byte(b, 19313, 61) + buf_set_byte(b, 19315, 32) + buf_set_byte(b, 19316, 114) + buf_set_byte(b, 19317, 101) + buf_set_byte(b, 19318, 102) + buf_set_byte(b, 19319, 115) + buf_set_byte(b, 19320, 95) + buf_set_byte(b, 19321, 115) + buf_set_byte(b, 19322, 119) + buf_set_byte(b, 19323, 97) + buf_set_byte(b, 19324, 112) + buf_set_byte(b, 19325, 112) + buf_set_byte(b, 19326, 101) + buf_set_byte(b, 19327, 100) + buf_set_byte(b, 19328, 61) + buf_set_byte(b, 19330, 32) + buf_set_byte(b, 19331, 115) + buf_set_byte(b, 19332, 110) + buf_set_byte(b, 19333, 97) + buf_set_byte(b, 19334, 112) + buf_set_byte(b, 19335, 115) + buf_set_byte(b, 19336, 104) + buf_set_byte(b, 19337, 111) + buf_set_byte(b, 19338, 116) + buf_set_byte(b, 19339, 115) + buf_set_byte(b, 19340, 95) + buf_set_byte(b, 19341, 110) + buf_set_byte(b, 19342, 101) + buf_set_byte(b, 19343, 119) + buf_set_byte(b, 19344, 61) + buf_set_byte(b, 19346, 97) + buf_set_byte(b, 19347, 103) + buf_set_byte(b, 19348, 101) + buf_set_byte(b, 19349, 110) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_35(b:int) -> int =
  let z = buf_set_byte(b, 19350, 116) + buf_set_byte(b, 19351, 95) + buf_set_byte(b, 19352, 115) + buf_set_byte(b, 19353, 121) + buf_set_byte(b, 19354, 109) + buf_set_byte(b, 19355, 95) + buf_set_byte(b, 19357, 102) + buf_set_byte(b, 19358, 110) + buf_set_byte(b, 19359, 32) + buf_set_byte(b, 19361, 40) + buf_set_byte(b, 19362, 120) + buf_set_byte(b, 19363, 58) + buf_set_byte(b, 19364, 105) + buf_set_byte(b, 19365, 110) + buf_set_byte(b, 19366, 116) + buf_set_byte(b, 19367, 41) + buf_set_byte(b, 19368, 32) + buf_set_byte(b, 19369, 45) + buf_set_byte(b, 19370, 62) + buf_set_byte(b, 19371, 32) + buf_set_byte(b, 19372, 105) + buf_set_byte(b, 19373, 110) + buf_set_byte(b, 19374, 116) + buf_set_byte(b, 19375, 32) + buf_set_byte(b, 19376, 61) + buf_set_byte(b, 19377, 32) + buf_set_byte(b, 19378, 120) + buf_set_byte(b, 19379, 32) + buf_set_byte(b, 19380, 43) + buf_set_byte(b, 19381, 32) + buf_set_byte(b, 19383, 59) + buf_set_byte(b, 19384, 10) + buf_set_byte(b, 19386, 102) + buf_set_byte(b, 19387, 110) + buf_set_byte(b, 19388, 32) + buf_set_byte(b, 19389, 99) + buf_set_byte(b, 19390, 97) + buf_set_byte(b, 19391, 115) + buf_set_byte(b, 19392, 95) + buf_set_byte(b, 19393, 114) + buf_set_byte(b, 19394, 97) + buf_set_byte(b, 19395, 99) + buf_set_byte(b, 19396, 101) + buf_set_byte(b, 19397, 95) + buf_set_byte(b, 19398, 116) + buf_set_byte(b, 19399, 97) + buf_set_byte(b, 19400, 114) + buf_set_byte(b, 19401, 103) + buf_set_byte(b, 19402, 101) + buf_set_byte(b, 19403, 116) + buf_set_byte(b, 19404, 40) + buf_set_byte(b, 19405, 120) + buf_set_byte(b, 19406, 58) + buf_set_byte(b, 19407, 105) + buf_set_byte(b, 19408, 110) + buf_set_byte(b, 19409, 116) + buf_set_byte(b, 19410, 41) + buf_set_byte(b, 19411, 32) + buf_set_byte(b, 19412, 45) + buf_set_byte(b, 19413, 62) + buf_set_byte(b, 19414, 32) + buf_set_byte(b, 19415, 105) + buf_set_byte(b, 19416, 110) + buf_set_byte(b, 19417, 116) + buf_set_byte(b, 19418, 32) + buf_set_byte(b, 19419, 61) + buf_set_byte(b, 19420, 32) + buf_set_byte(b, 19421, 120) + buf_set_byte(b, 19422, 32) + buf_set_byte(b, 19423, 43) + buf_set_byte(b, 19424, 32) + buf_set_byte(b, 19426, 99) + buf_set_byte(b, 19427, 97) + buf_set_byte(b, 19428, 115) + buf_set_byte(b, 19429, 95) + buf_set_byte(b, 19430, 114) + buf_set_byte(b, 19431, 97) + buf_set_byte(b, 19432, 99) + buf_set_byte(b, 19433, 101) + buf_set_byte(b, 19434, 95) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_36(b:int) -> int =
  let z = buf_set_byte(b, 19435, 116) + buf_set_byte(b, 19436, 97) + buf_set_byte(b, 19437, 114) + buf_set_byte(b, 19438, 103) + buf_set_byte(b, 19439, 101) + buf_set_byte(b, 19440, 116) + buf_set_byte(b, 19442, 85) + buf_set_byte(b, 19443, 115) + buf_set_byte(b, 19444, 97) + buf_set_byte(b, 19445, 103) + buf_set_byte(b, 19446, 101) + buf_set_byte(b, 19447, 58) + buf_set_byte(b, 19448, 32) + buf_set_byte(b, 19449, 103) + buf_set_byte(b, 19450, 115) + buf_set_byte(b, 19451, 95) + buf_set_byte(b, 19452, 115) + buf_set_byte(b, 19453, 121) + buf_set_byte(b, 19454, 109) + buf_set_byte(b, 19455, 115) + buf_set_byte(b, 19456, 116) + buf_set_byte(b, 19457, 111) + buf_set_byte(b, 19458, 114) + buf_set_byte(b, 19459, 101) + buf_set_byte(b, 19460, 95) + buf_set_byte(b, 19461, 99) + buf_set_byte(b, 19462, 97) + buf_set_byte(b, 19463, 115) + buf_set_byte(b, 19464, 46) + buf_set_byte(b, 19465, 101) + buf_set_byte(b, 19466, 108) + buf_set_byte(b, 19467, 102) + buf_set_byte(b, 19468, 32) + buf_set_byte(b, 19469, 115) + buf_set_byte(b, 19470, 116) + buf_set_byte(b, 19471, 114) + buf_set_byte(b, 19472, 101) + buf_set_byte(b, 19473, 115) + buf_set_byte(b, 19474, 115) + buf_set_byte(b, 19475, 45) + buf_set_byte(b, 19476, 49) + buf_set_byte(b, 19477, 48) + buf_set_byte(b, 19478, 48) + buf_set_byte(b, 19479, 48) + buf_set_byte(b, 19480, 32) + buf_set_byte(b, 19481, 60) + buf_set_byte(b, 19482, 115) + buf_set_byte(b, 19483, 116) + buf_set_byte(b, 19484, 111) + buf_set_byte(b, 19485, 114) + buf_set_byte(b, 19486, 101) + buf_set_byte(b, 19487, 95) + buf_set_byte(b, 19488, 100) + buf_set_byte(b, 19489, 105) + buf_set_byte(b, 19490, 114) + buf_set_byte(b, 19491, 62) + buf_set_byte(b, 19492, 32) + buf_set_byte(b, 19493, 91) + buf_set_byte(b, 19494, 45) + buf_set_byte(b, 19495, 45) + buf_set_byte(b, 19496, 106) + buf_set_byte(b, 19497, 115) + buf_set_byte(b, 19498, 111) + buf_set_byte(b, 19499, 110) + buf_set_byte(b, 19500, 93) + buf_set_byte(b, 19501, 10) + buf_set_byte(b, 19503, 123) + buf_set_byte(b, 19504, 34) + buf_set_byte(b, 19505, 115) + buf_set_byte(b, 19506, 116) + buf_set_byte(b, 19507, 97) + buf_set_byte(b, 19508, 116) + buf_set_byte(b, 19509, 117) + buf_set_byte(b, 19510, 115) + buf_set_byte(b, 19511, 34) + buf_set_byte(b, 19512, 58) + buf_set_byte(b, 19513, 34) + buf_set_byte(b, 19515, 80) + buf_set_byte(b, 19516, 65) + buf_set_byte(b, 19517, 83) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_37(b:int) -> int =
  let z = buf_set_byte(b, 19518, 83) + buf_set_byte(b, 19520, 70) + buf_set_byte(b, 19521, 65) + buf_set_byte(b, 19522, 73) + buf_set_byte(b, 19523, 76) + buf_set_byte(b, 19525, 34) + buf_set_byte(b, 19526, 44) + buf_set_byte(b, 19527, 34) + buf_set_byte(b, 19528, 116) + buf_set_byte(b, 19529, 120) + buf_set_byte(b, 19530, 95) + buf_set_byte(b, 19531, 111) + buf_set_byte(b, 19532, 107) + buf_set_byte(b, 19533, 34) + buf_set_byte(b, 19534, 58) + buf_set_byte(b, 19536, 44) + buf_set_byte(b, 19537, 34) + buf_set_byte(b, 19538, 116) + buf_set_byte(b, 19539, 120) + buf_set_byte(b, 19540, 95) + buf_set_byte(b, 19541, 116) + buf_set_byte(b, 19542, 111) + buf_set_byte(b, 19543, 116) + buf_set_byte(b, 19544, 97) + buf_set_byte(b, 19545, 108) + buf_set_byte(b, 19546, 34) + buf_set_byte(b, 19547, 58) + buf_set_byte(b, 19548, 49) + buf_set_byte(b, 19549, 48) + buf_set_byte(b, 19550, 48) + buf_set_byte(b, 19551, 48) + buf_set_byte(b, 19552, 44) + buf_set_byte(b, 19553, 34) + buf_set_byte(b, 19554, 99) + buf_set_byte(b, 19555, 97) + buf_set_byte(b, 19556, 115) + buf_set_byte(b, 19557, 95) + buf_set_byte(b, 19558, 114) + buf_set_byte(b, 19559, 97) + buf_set_byte(b, 19560, 99) + buf_set_byte(b, 19561, 101) + buf_set_byte(b, 19562, 95) + buf_set_byte(b, 19563, 111) + buf_set_byte(b, 19564, 107) + buf_set_byte(b, 19565, 34) + buf_set_byte(b, 19566, 58) + buf_set_byte(b, 19568, 44) + buf_set_byte(b, 19569, 34) + buf_set_byte(b, 19570, 99) + buf_set_byte(b, 19571, 97) + buf_set_byte(b, 19572, 115) + buf_set_byte(b, 19573, 95) + buf_set_byte(b, 19574, 114) + buf_set_byte(b, 19575, 97) + buf_set_byte(b, 19576, 99) + buf_set_byte(b, 19577, 101) + buf_set_byte(b, 19578, 95) + buf_set_byte(b, 19579, 99) + buf_set_byte(b, 19580, 111) + buf_set_byte(b, 19581, 110) + buf_set_byte(b, 19582, 102) + buf_set_byte(b, 19583, 108) + buf_set_byte(b, 19584, 105) + buf_set_byte(b, 19585, 99) + buf_set_byte(b, 19586, 116) + buf_set_byte(b, 19587, 34) + buf_set_byte(b, 19588, 58) + buf_set_byte(b, 19590, 44) + buf_set_byte(b, 19591, 34) + buf_set_byte(b, 19592, 105) + buf_set_byte(b, 19593, 110) + buf_set_byte(b, 19594, 100) + buf_set_byte(b, 19595, 101) + buf_set_byte(b, 19596, 120) + buf_set_byte(b, 19597, 101) + buf_set_byte(b, 19598, 100) + buf_set_byte(b, 19599, 34) + buf_set_byte(b, 19600, 58) + buf_set_byte(b, 19602, 44) + buf_set_byte(b, 19603, 34) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_38(b:int) -> int =
  let z = buf_set_byte(b, 19604, 108) + buf_set_byte(b, 19605, 101) + buf_set_byte(b, 19606, 97) + buf_set_byte(b, 19607, 115) + buf_set_byte(b, 19608, 101) + buf_set_byte(b, 19609, 115) + buf_set_byte(b, 19610, 95) + buf_set_byte(b, 19611, 108) + buf_set_byte(b, 19612, 101) + buf_set_byte(b, 19613, 102) + buf_set_byte(b, 19614, 116) + buf_set_byte(b, 19615, 34) + buf_set_byte(b, 19616, 58) + buf_set_byte(b, 19618, 44) + buf_set_byte(b, 19619, 34) + buf_set_byte(b, 19620, 101) + buf_set_byte(b, 19621, 108) + buf_set_byte(b, 19622, 97) + buf_set_byte(b, 19623, 112) + buf_set_byte(b, 19624, 115) + buf_set_byte(b, 19625, 101) + buf_set_byte(b, 19626, 100) + buf_set_byte(b, 19627, 95) + buf_set_byte(b, 19628, 109) + buf_set_byte(b, 19629, 115) + buf_set_byte(b, 19630, 34) + buf_set_byte(b, 19631, 58) + buf_set_byte(b, 19633, 71) + buf_set_byte(b, 19634, 83) + buf_set_byte(b, 19635, 95) + buf_set_byte(b, 19636, 83) + buf_set_byte(b, 19637, 89) + buf_set_byte(b, 19638, 77) + buf_set_byte(b, 19639, 83) + buf_set_byte(b, 19640, 84) + buf_set_byte(b, 19641, 79) + buf_set_byte(b, 19642, 82) + buf_set_byte(b, 19643, 69) + buf_set_byte(b, 19644, 95) + buf_set_byte(b, 19645, 67) + buf_set_byte(b, 19646, 65) + buf_set_byte(b, 19647, 83) + buf_set_byte(b, 19648, 95) + buf_set_byte(b, 19649, 49) + buf_set_byte(b, 19650, 48) + buf_set_byte(b, 19651, 48) + buf_set_byte(b, 19652, 48) + buf_set_byte(b, 19653, 61) + buf_set_byte(b, 19654, 80) + buf_set_byte(b, 19655, 65) + buf_set_byte(b, 19656, 83) + buf_set_byte(b, 19657, 83) + buf_set_byte(b, 19659, 71) + buf_set_byte(b, 19660, 83) + buf_set_byte(b, 19661, 95) + buf_set_byte(b, 19662, 83) + buf_set_byte(b, 19663, 89) + buf_set_byte(b, 19664, 77) + buf_set_byte(b, 19665, 83) + buf_set_byte(b, 19666, 84) + buf_set_byte(b, 19667, 79) + buf_set_byte(b, 19668, 82) + buf_set_byte(b, 19669, 69) + buf_set_byte(b, 19670, 95) + buf_set_byte(b, 19671, 67) + buf_set_byte(b, 19672, 65) + buf_set_byte(b, 19673, 83) + buf_set_byte(b, 19674, 95) + buf_set_byte(b, 19675, 49) + buf_set_byte(b, 19676, 48) + buf_set_byte(b, 19677, 48) + buf_set_byte(b, 19678, 48) + buf_set_byte(b, 19679, 61) + buf_set_byte(b, 19680, 70) + buf_set_byte(b, 19681, 65) + buf_set_byte(b, 19682, 73) + buf_set_byte(b, 19683, 76) + buf_set_byte(b, 19685, 32) + buf_set_byte(b, 19686, 116) + buf_set_byte(b, 19687, 120) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_39(b:int) -> int =
  let z = buf_set_byte(b, 19688, 61) + buf_set_byte(b, 19690, 47) + buf_set_byte(b, 19691, 49) + buf_set_byte(b, 19692, 48) + buf_set_byte(b, 19693, 48) + buf_set_byte(b, 19694, 48) + buf_set_byte(b, 19695, 32) + buf_set_byte(b, 19696, 99) + buf_set_byte(b, 19697, 97) + buf_set_byte(b, 19698, 115) + buf_set_byte(b, 19699, 95) + buf_set_byte(b, 19700, 114) + buf_set_byte(b, 19701, 97) + buf_set_byte(b, 19702, 99) + buf_set_byte(b, 19703, 101) + buf_set_byte(b, 19704, 61) + buf_set_byte(b, 19706, 32) + buf_set_byte(b, 19707, 105) + buf_set_byte(b, 19708, 110) + buf_set_byte(b, 19709, 100) + buf_set_byte(b, 19710, 101) + buf_set_byte(b, 19711, 120) + buf_set_byte(b, 19712, 101) + buf_set_byte(b, 19713, 100) + buf_set_byte(b, 19714, 61) + buf_set_byte(b, 19716, 32) + buf_set_byte(b, 19717, 108) + buf_set_byte(b, 19718, 101) + buf_set_byte(b, 19719, 97) + buf_set_byte(b, 19720, 115) + buf_set_byte(b, 19721, 101) + buf_set_byte(b, 19722, 115) + buf_set_byte(b, 19723, 95) + buf_set_byte(b, 19724, 108) + buf_set_byte(b, 19725, 101) + buf_set_byte(b, 19726, 102) + buf_set_byte(b, 19727, 116) + buf_set_byte(b, 19728, 61) + buf_set_byte(b, 19730, 32) + buf_set_byte(b, 19731, 101) + buf_set_byte(b, 19732, 108) + buf_set_byte(b, 19733, 97) + buf_set_byte(b, 19734, 112) + buf_set_byte(b, 19735, 115) + buf_set_byte(b, 19736, 101) + buf_set_byte(b, 19737, 100) + buf_set_byte(b, 19738, 95) + buf_set_byte(b, 19739, 109) + buf_set_byte(b, 19740, 115) + buf_set_byte(b, 19741, 61) + buf_set_byte(b, 19743, 85) + buf_set_byte(b, 19744, 115) + buf_set_byte(b, 19745, 97) + buf_set_byte(b, 19746, 103) + buf_set_byte(b, 19747, 101) + buf_set_byte(b, 19748, 58) + buf_set_byte(b, 19749, 32) + buf_set_byte(b, 19750, 103) + buf_set_byte(b, 19751, 115) + buf_set_byte(b, 19752, 95) + buf_set_byte(b, 19753, 115) + buf_set_byte(b, 19754, 121) + buf_set_byte(b, 19755, 109) + buf_set_byte(b, 19756, 115) + buf_set_byte(b, 19757, 116) + buf_set_byte(b, 19758, 111) + buf_set_byte(b, 19759, 114) + buf_set_byte(b, 19760, 101) + buf_set_byte(b, 19761, 95) + buf_set_byte(b, 19762, 99) + buf_set_byte(b, 19763, 97) + buf_set_byte(b, 19764, 115) + buf_set_byte(b, 19765, 46) + buf_set_byte(b, 19766, 101) + buf_set_byte(b, 19767, 108) + buf_set_byte(b, 19768, 102) + buf_set_byte(b, 19769, 32) + buf_set_byte(b, 19770, 60) + buf_set_byte(b, 19771, 99) + buf_set_byte(b, 19772, 111) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_40(b:int) -> int =
  let z = buf_set_byte(b, 19773, 109) + buf_set_byte(b, 19774, 109) + buf_set_byte(b, 19775, 97) + buf_set_byte(b, 19776, 110) + buf_set_byte(b, 19777, 100) + buf_set_byte(b, 19778, 62) + buf_set_byte(b, 19779, 32) + buf_set_byte(b, 19780, 91) + buf_set_byte(b, 19781, 97) + buf_set_byte(b, 19782, 114) + buf_set_byte(b, 19783, 103) + buf_set_byte(b, 19784, 115) + buf_set_byte(b, 19785, 46) + buf_set_byte(b, 19786, 46) + buf_set_byte(b, 19787, 46) + buf_set_byte(b, 19788, 93) + buf_set_byte(b, 19789, 10) + buf_set_byte(b, 19790, 32) + buf_set_byte(b, 19791, 32) + buf_set_byte(b, 19792, 105) + buf_set_byte(b, 19793, 110) + buf_set_byte(b, 19794, 105) + buf_set_byte(b, 19795, 116) + buf_set_byte(b, 19796, 32) + buf_set_byte(b, 19797, 60) + buf_set_byte(b, 19798, 115) + buf_set_byte(b, 19799, 116) + buf_set_byte(b, 19800, 111) + buf_set_byte(b, 19801, 114) + buf_set_byte(b, 19802, 101) + buf_set_byte(b, 19803, 95) + buf_set_byte(b, 19804, 100) + buf_set_byte(b, 19805, 105) + buf_set_byte(b, 19806, 114) + buf_set_byte(b, 19807, 62) + buf_set_byte(b, 19808, 10) + buf_set_byte(b, 19809, 32) + buf_set_byte(b, 19810, 32) + buf_set_byte(b, 19811, 112) + buf_set_byte(b, 19812, 117) + buf_set_byte(b, 19813, 116) + buf_set_byte(b, 19814, 32) + buf_set_byte(b, 19815, 60) + buf_set_byte(b, 19816, 115) + buf_set_byte(b, 19817, 116) + buf_set_byte(b, 19818, 111) + buf_set_byte(b, 19819, 114) + buf_set_byte(b, 19820, 101) + buf_set_byte(b, 19821, 95) + buf_set_byte(b, 19822, 100) + buf_set_byte(b, 19823, 105) + buf_set_byte(b, 19824, 114) + buf_set_byte(b, 19825, 62) + buf_set_byte(b, 19826, 32) + buf_set_byte(b, 19827, 60) + buf_set_byte(b, 19828, 115) + buf_set_byte(b, 19829, 121) + buf_set_byte(b, 19830, 109) + buf_set_byte(b, 19831, 98) + buf_set_byte(b, 19832, 111) + buf_set_byte(b, 19833, 108) + buf_set_byte(b, 19834, 62) + buf_set_byte(b, 19835, 32) + buf_set_byte(b, 19836, 60) + buf_set_byte(b, 19837, 102) + buf_set_byte(b, 19838, 105) + buf_set_byte(b, 19839, 108) + buf_set_byte(b, 19840, 101) + buf_set_byte(b, 19841, 124) + buf_set_byte(b, 19842, 45) + buf_set_byte(b, 19843, 62) + buf_set_byte(b, 19844, 32) + buf_set_byte(b, 19845, 91) + buf_set_byte(b, 19846, 45) + buf_set_byte(b, 19847, 45) + buf_set_byte(b, 19848, 101) + buf_set_byte(b, 19849, 120) + buf_set_byte(b, 19850, 112) + buf_set_byte(b, 19851, 101) + buf_set_byte(b, 19852, 99) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_41(b:int) -> int =
  let z = buf_set_byte(b, 19853, 116) + buf_set_byte(b, 19854, 45) + buf_set_byte(b, 19855, 115) + buf_set_byte(b, 19856, 104) + buf_set_byte(b, 19857, 97) + buf_set_byte(b, 19858, 50) + buf_set_byte(b, 19859, 53) + buf_set_byte(b, 19860, 54) + buf_set_byte(b, 19861, 32) + buf_set_byte(b, 19862, 60) + buf_set_byte(b, 19863, 104) + buf_set_byte(b, 19864, 101) + buf_set_byte(b, 19865, 120) + buf_set_byte(b, 19866, 124) + buf_set_byte(b, 19867, 78) + buf_set_byte(b, 19868, 79) + buf_set_byte(b, 19869, 78) + buf_set_byte(b, 19870, 69) + buf_set_byte(b, 19871, 62) + buf_set_byte(b, 19872, 93) + buf_set_byte(b, 19873, 32) + buf_set_byte(b, 19874, 91) + buf_set_byte(b, 19875, 45) + buf_set_byte(b, 19876, 45) + buf_set_byte(b, 19877, 106) + buf_set_byte(b, 19878, 115) + buf_set_byte(b, 19879, 111) + buf_set_byte(b, 19880, 110) + buf_set_byte(b, 19881, 93) + buf_set_byte(b, 19882, 10) + buf_set_byte(b, 19883, 32) + buf_set_byte(b, 19884, 32) + buf_set_byte(b, 19885, 103) + buf_set_byte(b, 19886, 101) + buf_set_byte(b, 19887, 116) + buf_set_byte(b, 19888, 32) + buf_set_byte(b, 19889, 60) + buf_set_byte(b, 19890, 115) + buf_set_byte(b, 19891, 116) + buf_set_byte(b, 19892, 111) + buf_set_byte(b, 19893, 114) + buf_set_byte(b, 19894, 101) + buf_set_byte(b, 19895, 95) + buf_set_byte(b, 19896, 100) + buf_set_byte(b, 19897, 105) + buf_set_byte(b, 19898, 114) + buf_set_byte(b, 19899, 62) + buf_set_byte(b, 19900, 32) + buf_set_byte(b, 19901, 60) + buf_set_byte(b, 19902, 115) + buf_set_byte(b, 19903, 121) + buf_set_byte(b, 19904, 109) + buf_set_byte(b, 19905, 98) + buf_set_byte(b, 19906, 111) + buf_set_byte(b, 19907, 108) + buf_set_byte(b, 19908, 62) + buf_set_byte(b, 19909, 32) + buf_set_byte(b, 19910, 91) + buf_set_byte(b, 19911, 45) + buf_set_byte(b, 19912, 45) + buf_set_byte(b, 19913, 115) + buf_set_byte(b, 19914, 104) + buf_set_byte(b, 19915, 97) + buf_set_byte(b, 19916, 45) + buf_set_byte(b, 19917, 111) + buf_set_byte(b, 19918, 110) + buf_set_byte(b, 19919, 108) + buf_set_byte(b, 19920, 121) + buf_set_byte(b, 19921, 124) + buf_set_byte(b, 19922, 45) + buf_set_byte(b, 19923, 45) + buf_set_byte(b, 19924, 106) + buf_set_byte(b, 19925, 115) + buf_set_byte(b, 19926, 111) + buf_set_byte(b, 19927, 110) + buf_set_byte(b, 19928, 93) + buf_set_byte(b, 19929, 10) + buf_set_byte(b, 19930, 32) + buf_set_byte(b, 19931, 32) + buf_set_byte(b, 19932, 105) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_42(b:int) -> int =
  let z = buf_set_byte(b, 19933, 110) + buf_set_byte(b, 19934, 100) + buf_set_byte(b, 19935, 101) + buf_set_byte(b, 19936, 120) + buf_set_byte(b, 19937, 32) + buf_set_byte(b, 19938, 60) + buf_set_byte(b, 19939, 115) + buf_set_byte(b, 19940, 116) + buf_set_byte(b, 19941, 111) + buf_set_byte(b, 19942, 114) + buf_set_byte(b, 19943, 101) + buf_set_byte(b, 19944, 95) + buf_set_byte(b, 19945, 100) + buf_set_byte(b, 19946, 105) + buf_set_byte(b, 19947, 114) + buf_set_byte(b, 19948, 62) + buf_set_byte(b, 19949, 32) + buf_set_byte(b, 19950, 91) + buf_set_byte(b, 19951, 45) + buf_set_byte(b, 19952, 45) + buf_set_byte(b, 19953, 106) + buf_set_byte(b, 19954, 115) + buf_set_byte(b, 19955, 111) + buf_set_byte(b, 19956, 110) + buf_set_byte(b, 19957, 93) + buf_set_byte(b, 19958, 10) + buf_set_byte(b, 19959, 32) + buf_set_byte(b, 19960, 32) + buf_set_byte(b, 19961, 111) + buf_set_byte(b, 19962, 98) + buf_set_byte(b, 19963, 106) + buf_set_byte(b, 19964, 101) + buf_set_byte(b, 19965, 99) + buf_set_byte(b, 19966, 116) + buf_set_byte(b, 19967, 115) + buf_set_byte(b, 19968, 32) + buf_set_byte(b, 19969, 60) + buf_set_byte(b, 19970, 115) + buf_set_byte(b, 19971, 116) + buf_set_byte(b, 19972, 111) + buf_set_byte(b, 19973, 114) + buf_set_byte(b, 19974, 101) + buf_set_byte(b, 19975, 95) + buf_set_byte(b, 19976, 100) + buf_set_byte(b, 19977, 105) + buf_set_byte(b, 19978, 114) + buf_set_byte(b, 19979, 62) + buf_set_byte(b, 19980, 10) + buf_set_byte(b, 19981, 32) + buf_set_byte(b, 19982, 32) + buf_set_byte(b, 19983, 115) + buf_set_byte(b, 19984, 110) + buf_set_byte(b, 19985, 97) + buf_set_byte(b, 19986, 112) + buf_set_byte(b, 19987, 115) + buf_set_byte(b, 19988, 104) + buf_set_byte(b, 19989, 111) + buf_set_byte(b, 19990, 116) + buf_set_byte(b, 19991, 32) + buf_set_byte(b, 19992, 91) + buf_set_byte(b, 19993, 99) + buf_set_byte(b, 19994, 114) + buf_set_byte(b, 19995, 101) + buf_set_byte(b, 19996, 97) + buf_set_byte(b, 19997, 116) + buf_set_byte(b, 19998, 101) + buf_set_byte(b, 19999, 124) + buf_set_byte(b, 20000, 108) + buf_set_byte(b, 20001, 105) + buf_set_byte(b, 20002, 115) + buf_set_byte(b, 20003, 116) + buf_set_byte(b, 20004, 124) + buf_set_byte(b, 20005, 118) + buf_set_byte(b, 20006, 101) + buf_set_byte(b, 20007, 114) + buf_set_byte(b, 20008, 105) + buf_set_byte(b, 20009, 102) + buf_set_byte(b, 20010, 121) + buf_set_byte(b, 20011, 93) + buf_set_byte(b, 20012, 32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_43(b:int) -> int =
  let z = buf_set_byte(b, 20013, 60) + buf_set_byte(b, 20014, 115) + buf_set_byte(b, 20015, 116) + buf_set_byte(b, 20016, 111) + buf_set_byte(b, 20017, 114) + buf_set_byte(b, 20018, 101) + buf_set_byte(b, 20019, 95) + buf_set_byte(b, 20020, 100) + buf_set_byte(b, 20021, 105) + buf_set_byte(b, 20022, 114) + buf_set_byte(b, 20023, 62) + buf_set_byte(b, 20024, 32) + buf_set_byte(b, 20025, 91) + buf_set_byte(b, 20026, 115) + buf_set_byte(b, 20027, 110) + buf_set_byte(b, 20028, 97) + buf_set_byte(b, 20029, 112) + buf_set_byte(b, 20030, 95) + buf_set_byte(b, 20031, 115) + buf_set_byte(b, 20032, 104) + buf_set_byte(b, 20033, 97) + buf_set_byte(b, 20034, 93) + buf_set_byte(b, 20035, 32) + buf_set_byte(b, 20036, 91) + buf_set_byte(b, 20037, 45) + buf_set_byte(b, 20038, 45) + buf_set_byte(b, 20039, 106) + buf_set_byte(b, 20040, 115) + buf_set_byte(b, 20041, 111) + buf_set_byte(b, 20042, 110) + buf_set_byte(b, 20043, 93) + buf_set_byte(b, 20044, 10) + buf_set_byte(b, 20045, 32) + buf_set_byte(b, 20046, 32) + buf_set_byte(b, 20047, 103) + buf_set_byte(b, 20048, 99) + buf_set_byte(b, 20049, 32) + buf_set_byte(b, 20050, 60) + buf_set_byte(b, 20051, 115) + buf_set_byte(b, 20052, 116) + buf_set_byte(b, 20053, 111) + buf_set_byte(b, 20054, 114) + buf_set_byte(b, 20055, 101) + buf_set_byte(b, 20056, 95) + buf_set_byte(b, 20057, 100) + buf_set_byte(b, 20058, 105) + buf_set_byte(b, 20059, 114) + buf_set_byte(b, 20060, 62) + buf_set_byte(b, 20061, 32) + buf_set_byte(b, 20062, 91) + buf_set_byte(b, 20063, 45) + buf_set_byte(b, 20064, 45) + buf_set_byte(b, 20065, 100) + buf_set_byte(b, 20066, 114) + buf_set_byte(b, 20067, 121) + buf_set_byte(b, 20068, 45) + buf_set_byte(b, 20069, 114) + buf_set_byte(b, 20070, 117) + buf_set_byte(b, 20071, 110) + buf_set_byte(b, 20072, 93) + buf_set_byte(b, 20073, 32) + buf_set_byte(b, 20074, 91) + buf_set_byte(b, 20075, 45) + buf_set_byte(b, 20076, 45) + buf_set_byte(b, 20077, 105) + buf_set_byte(b, 20078, 103) + buf_set_byte(b, 20079, 110) + buf_set_byte(b, 20080, 111) + buf_set_byte(b, 20081, 114) + buf_set_byte(b, 20082, 101) + buf_set_byte(b, 20083, 45) + buf_set_byte(b, 20084, 115) + buf_set_byte(b, 20085, 110) + buf_set_byte(b, 20086, 97) + buf_set_byte(b, 20087, 112) + buf_set_byte(b, 20088, 115) + buf_set_byte(b, 20089, 104) + buf_set_byte(b, 20090, 111) + buf_set_byte(b, 20091, 116) + buf_set_byte(b, 20092, 115) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_44(b:int) -> int =
  let z = buf_set_byte(b, 20093, 93) + buf_set_byte(b, 20094, 32) + buf_set_byte(b, 20095, 91) + buf_set_byte(b, 20096, 45) + buf_set_byte(b, 20097, 45) + buf_set_byte(b, 20098, 106) + buf_set_byte(b, 20099, 115) + buf_set_byte(b, 20100, 111) + buf_set_byte(b, 20101, 110) + buf_set_byte(b, 20102, 93) + buf_set_byte(b, 20103, 10) + buf_set_byte(b, 20104, 32) + buf_set_byte(b, 20105, 32) + buf_set_byte(b, 20106, 101) + buf_set_byte(b, 20107, 120) + buf_set_byte(b, 20108, 112) + buf_set_byte(b, 20109, 111) + buf_set_byte(b, 20110, 114) + buf_set_byte(b, 20111, 116) + buf_set_byte(b, 20112, 32) + buf_set_byte(b, 20113, 60) + buf_set_byte(b, 20114, 115) + buf_set_byte(b, 20115, 116) + buf_set_byte(b, 20116, 111) + buf_set_byte(b, 20117, 114) + buf_set_byte(b, 20118, 101) + buf_set_byte(b, 20119, 95) + buf_set_byte(b, 20120, 100) + buf_set_byte(b, 20121, 105) + buf_set_byte(b, 20122, 114) + buf_set_byte(b, 20123, 62) + buf_set_byte(b, 20124, 32) + buf_set_byte(b, 20125, 60) + buf_set_byte(b, 20126, 98) + buf_set_byte(b, 20127, 117) + buf_set_byte(b, 20128, 110) + buf_set_byte(b, 20129, 100) + buf_set_byte(b, 20130, 108) + buf_set_byte(b, 20131, 101) + buf_set_byte(b, 20132, 95) + buf_set_byte(b, 20133, 102) + buf_set_byte(b, 20134, 105) + buf_set_byte(b, 20135, 108) + buf_set_byte(b, 20136, 101) + buf_set_byte(b, 20137, 62) + buf_set_byte(b, 20138, 32) + buf_set_byte(b, 20139, 91) + buf_set_byte(b, 20140, 45) + buf_set_byte(b, 20141, 45) + buf_set_byte(b, 20142, 104) + buf_set_byte(b, 20143, 97) + buf_set_byte(b, 20144, 118) + buf_set_byte(b, 20145, 101) + buf_set_byte(b, 20146, 45) + buf_set_byte(b, 20147, 102) + buf_set_byte(b, 20148, 105) + buf_set_byte(b, 20149, 108) + buf_set_byte(b, 20150, 101) + buf_set_byte(b, 20151, 32) + buf_set_byte(b, 20152, 60) + buf_set_byte(b, 20153, 112) + buf_set_byte(b, 20154, 97) + buf_set_byte(b, 20155, 116) + buf_set_byte(b, 20156, 104) + buf_set_byte(b, 20157, 62) + buf_set_byte(b, 20158, 93) + buf_set_byte(b, 20159, 32) + buf_set_byte(b, 20160, 91) + buf_set_byte(b, 20161, 45) + buf_set_byte(b, 20162, 45) + buf_set_byte(b, 20163, 115) + buf_set_byte(b, 20164, 110) + buf_set_byte(b, 20165, 97) + buf_set_byte(b, 20166, 112) + buf_set_byte(b, 20167, 115) + buf_set_byte(b, 20168, 104) + buf_set_byte(b, 20169, 111) + buf_set_byte(b, 20170, 116) + buf_set_byte(b, 20171, 32) + buf_set_byte(b, 20172, 60) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_45(b:int) -> int =
  let z = buf_set_byte(b, 20173, 115) + buf_set_byte(b, 20174, 104) + buf_set_byte(b, 20175, 97) + buf_set_byte(b, 20176, 62) + buf_set_byte(b, 20177, 93) + buf_set_byte(b, 20178, 32) + buf_set_byte(b, 20179, 91) + buf_set_byte(b, 20180, 45) + buf_set_byte(b, 20181, 45) + buf_set_byte(b, 20182, 106) + buf_set_byte(b, 20183, 115) + buf_set_byte(b, 20184, 111) + buf_set_byte(b, 20185, 110) + buf_set_byte(b, 20186, 93) + buf_set_byte(b, 20187, 10) + buf_set_byte(b, 20188, 32) + buf_set_byte(b, 20189, 32) + buf_set_byte(b, 20190, 105) + buf_set_byte(b, 20191, 109) + buf_set_byte(b, 20192, 112) + buf_set_byte(b, 20193, 111) + buf_set_byte(b, 20194, 114) + buf_set_byte(b, 20195, 116) + buf_set_byte(b, 20196, 32) + buf_set_byte(b, 20197, 60) + buf_set_byte(b, 20198, 115) + buf_set_byte(b, 20199, 116) + buf_set_byte(b, 20200, 111) + buf_set_byte(b, 20201, 114) + buf_set_byte(b, 20202, 101) + buf_set_byte(b, 20203, 95) + buf_set_byte(b, 20204, 100) + buf_set_byte(b, 20205, 105) + buf_set_byte(b, 20206, 114) + buf_set_byte(b, 20207, 62) + buf_set_byte(b, 20208, 32) + buf_set_byte(b, 20209, 60) + buf_set_byte(b, 20210, 98) + buf_set_byte(b, 20211, 117) + buf_set_byte(b, 20212, 110) + buf_set_byte(b, 20213, 100) + buf_set_byte(b, 20214, 108) + buf_set_byte(b, 20215, 101) + buf_set_byte(b, 20216, 95) + buf_set_byte(b, 20217, 102) + buf_set_byte(b, 20218, 105) + buf_set_byte(b, 20219, 108) + buf_set_byte(b, 20220, 101) + buf_set_byte(b, 20221, 62) + buf_set_byte(b, 20222, 32) + buf_set_byte(b, 20223, 91) + buf_set_byte(b, 20224, 45) + buf_set_byte(b, 20225, 45) + buf_set_byte(b, 20226, 100) + buf_set_byte(b, 20227, 114) + buf_set_byte(b, 20228, 121) + buf_set_byte(b, 20229, 45) + buf_set_byte(b, 20230, 114) + buf_set_byte(b, 20231, 117) + buf_set_byte(b, 20232, 110) + buf_set_byte(b, 20233, 93) + buf_set_byte(b, 20234, 32) + buf_set_byte(b, 20235, 91) + buf_set_byte(b, 20236, 45) + buf_set_byte(b, 20237, 45) + buf_set_byte(b, 20238, 106) + buf_set_byte(b, 20239, 115) + buf_set_byte(b, 20240, 111) + buf_set_byte(b, 20241, 110) + buf_set_byte(b, 20242, 93) + buf_set_byte(b, 20243, 10) + buf_set_byte(b, 20244, 32) + buf_set_byte(b, 20245, 32) + buf_set_byte(b, 20246, 115) + buf_set_byte(b, 20247, 116) + buf_set_byte(b, 20248, 114) + buf_set_byte(b, 20249, 101) + buf_set_byte(b, 20250, 115) + buf_set_byte(b, 20251, 115) + buf_set_byte(b, 20252, 45) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_46(b:int) -> int =
  let z = buf_set_byte(b, 20253, 49) + buf_set_byte(b, 20254, 48) + buf_set_byte(b, 20255, 48) + buf_set_byte(b, 20256, 48) + buf_set_byte(b, 20257, 32) + buf_set_byte(b, 20258, 60) + buf_set_byte(b, 20259, 115) + buf_set_byte(b, 20260, 116) + buf_set_byte(b, 20261, 111) + buf_set_byte(b, 20262, 114) + buf_set_byte(b, 20263, 101) + buf_set_byte(b, 20264, 95) + buf_set_byte(b, 20265, 100) + buf_set_byte(b, 20266, 105) + buf_set_byte(b, 20267, 114) + buf_set_byte(b, 20268, 62) + buf_set_byte(b, 20269, 32) + buf_set_byte(b, 20270, 91) + buf_set_byte(b, 20271, 45) + buf_set_byte(b, 20272, 45) + buf_set_byte(b, 20273, 106) + buf_set_byte(b, 20274, 115) + buf_set_byte(b, 20275, 111) + buf_set_byte(b, 20276, 110) + buf_set_byte(b, 20277, 93) + buf_set_byte(b, 20278, 10) + buf_set_byte(b, 20280, 45) + buf_set_byte(b, 20281, 45) + buf_set_byte(b, 20282, 104) + buf_set_byte(b, 20283, 101) + buf_set_byte(b, 20284, 108) + buf_set_byte(b, 20285, 112) + buf_set_byte(b, 20287, 45) + buf_set_byte(b, 20288, 104) + buf_set_byte(b, 20290, 104) + buf_set_byte(b, 20291, 101) + buf_set_byte(b, 20292, 108) + buf_set_byte(b, 20293, 112) + buf_set_byte(b, 20295, 105) + buf_set_byte(b, 20296, 110) + buf_set_byte(b, 20297, 105) + buf_set_byte(b, 20298, 116) + buf_set_byte(b, 20300, 71) + buf_set_byte(b, 20301, 83) + buf_set_byte(b, 20302, 95) + buf_set_byte(b, 20303, 83) + buf_set_byte(b, 20304, 89) + buf_set_byte(b, 20305, 77) + buf_set_byte(b, 20306, 83) + buf_set_byte(b, 20307, 84) + buf_set_byte(b, 20308, 79) + buf_set_byte(b, 20309, 82) + buf_set_byte(b, 20310, 69) + buf_set_byte(b, 20311, 95) + buf_set_byte(b, 20312, 67) + buf_set_byte(b, 20313, 65) + buf_set_byte(b, 20314, 83) + buf_set_byte(b, 20315, 95) + buf_set_byte(b, 20316, 73) + buf_set_byte(b, 20317, 78) + buf_set_byte(b, 20318, 73) + buf_set_byte(b, 20319, 84) + buf_set_byte(b, 20320, 61) + buf_set_byte(b, 20321, 79) + buf_set_byte(b, 20322, 75) + buf_set_byte(b, 20323, 10) + buf_set_byte(b, 20325, 112) + buf_set_byte(b, 20326, 117) + buf_set_byte(b, 20327, 116) + buf_set_byte(b, 20329, 103) + buf_set_byte(b, 20330, 101) + buf_set_byte(b, 20331, 116) + buf_set_byte(b, 20333, 105) + buf_set_byte(b, 20334, 110) + buf_set_byte(b, 20335, 100) + buf_set_byte(b, 20336, 101) + buf_set_byte(b, 20337, 120) + buf_set_byte(b, 20339, 103) + buf_set_byte(b, 20340, 99) + buf_set_byte(b, 20342, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_47(b:int) -> int =
  let z = buf_set_byte(b, 20343, 120) + buf_set_byte(b, 20344, 112) + buf_set_byte(b, 20345, 111) + buf_set_byte(b, 20346, 114) + buf_set_byte(b, 20347, 116) + buf_set_byte(b, 20349, 105) + buf_set_byte(b, 20350, 109) + buf_set_byte(b, 20351, 112) + buf_set_byte(b, 20352, 111) + buf_set_byte(b, 20353, 114) + buf_set_byte(b, 20354, 116) + buf_set_byte(b, 20356, 115) + buf_set_byte(b, 20357, 116) + buf_set_byte(b, 20358, 114) + buf_set_byte(b, 20359, 101) + buf_set_byte(b, 20360, 115) + buf_set_byte(b, 20361, 115) + buf_set_byte(b, 20362, 45) + buf_set_byte(b, 20363, 49) + buf_set_byte(b, 20364, 48) + buf_set_byte(b, 20365, 48) + buf_set_byte(b, 20366, 48) + buf_set_byte(b, 20368, 69) + buf_set_byte(b, 20369, 95) + buf_set_byte(b, 20370, 85) + buf_set_byte(b, 20371, 78) + buf_set_byte(b, 20372, 75) + buf_set_byte(b, 20373, 78) + buf_set_byte(b, 20374, 79) + buf_set_byte(b, 20375, 87) + buf_set_byte(b, 20376, 78) + buf_set_byte(b, 20377, 95) + buf_set_byte(b, 20378, 67) + buf_set_byte(b, 20379, 77) + buf_set_byte(b, 20380, 68) + buf_set_byte(b, 20382, 114) + buf_set_byte(b, 20383, 117) + buf_set_byte(b, 20384, 110) + buf_set_byte(b, 20385, 95) + buf_set_byte(b, 20386, 119) + buf_set_byte(b, 20387, 105) + buf_set_byte(b, 20388, 116) + buf_set_byte(b, 20389, 104) + buf_set_byte(b, 20390, 95) + buf_set_byte(b, 20391, 45) + buf_set_byte(b, 20392, 45) + buf_set_byte(b, 20393, 104) + buf_set_byte(b, 20394, 101) + buf_set_byte(b, 20395, 108) + buf_set_byte(b, 20396, 112) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool(b:int) -> int =
  let p0 = init_pool_0(b) in
  let p1 = init_pool_1(p0) in
  let p2 = init_pool_2(p1) in
  let p3 = init_pool_3(p2) in
  let p4 = init_pool_4(p3) in
  let p5 = init_pool_5(p4) in
  let p6 = init_pool_6(p5) in
  let p7 = init_pool_7(p6) in
  let p8 = init_pool_8(p7) in
  let p9 = init_pool_9(p8) in
  let p10 = init_pool_10(p9) in
  let p11 = init_pool_11(p10) in
  let p12 = init_pool_12(p11) in
  let p13 = init_pool_13(p12) in
  let p14 = init_pool_14(p13) in
  let p15 = init_pool_15(p14) in
  let p16 = init_pool_16(p15) in
  let p17 = init_pool_17(p16) in
  let p18 = init_pool_18(p17) in
  let p19 = init_pool_19(p18) in
  let p20 = init_pool_20(p19) in
  let p21 = init_pool_21(p20) in
  let p22 = init_pool_22(p21) in
  let p23 = init_pool_23(p22) in
  let p24 = init_pool_24(p23) in
  let p25 = init_pool_25(p24) in
  let p26 = init_pool_26(p25) in
  let p27 = init_pool_27(p26) in
  let p28 = init_pool_28(p27) in
  let p29 = init_pool_29(p28) in
  let p30 = init_pool_30(p29) in
  let p31 = init_pool_31(p30) in
  let p32 = init_pool_32(p31) in
  let p33 = init_pool_33(p32) in
  let p34 = init_pool_34(p33) in
  let p35 = init_pool_35(p34) in
  let p36 = init_pool_36(p35) in
  let p37 = init_pool_37(p36) in
  let p38 = init_pool_38(p37) in
  let p39 = init_pool_39(p38) in
  let p40 = init_pool_40(p39) in
  let p41 = init_pool_41(p40) in
  let p42 = init_pool_42(p41) in
  let p43 = init_pool_43(p42) in
  let p44 = init_pool_44(p43) in
  let p45 = init_pool_45(p44) in
  let p46 = init_pool_46(p45) in
  let p47 = init_pool_47(p46) in
  p47;


// ---- main ----
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn dispatch_main(b:int) -> int =
  let b0 = init_pool(b) in
  let argc = cli_argc() in
  argc < 2 ?
    (let rc = write_all(b0, 1, 19743, 536) in rc >= -999999999 ? 0 : 0) :
  (let b1 = copy_argv(b0, 1, 12672) in
   (seq_at(b1, 12672, 20280, 16) != 0 ||
    seq_at(b1, 12672, 20287, 16) != 0 ||
    seq_at(b1, 12672, 20290, 16) != 0) ?
     (let rc = write_all(b1, 1, 19743, 536) in rc >= -999999999 ? 0 : 0) :
   (seq_at(b1, 12672, 20295, 16) != 0 ?
     (argc < 3 ? 2 :
      (let b2 = copy_argv(b1, 2, 8192) in
       ensure_store_dirs(b2, 8192) != 0 ?
         (let e = emit_err(b2, 16428, 8192, 18987) in (e >= 0 ? 1 : 1)) :
         (let rc = write_all(b2, 1, 20300, 24) in rc >= -999999999 ? 0 : 0))) :
   (seq_at(b1, 12672, 20325, 16) != 0 ? cmd_put(b1) :
   (seq_at(b1, 12672, 20329, 16) != 0 ? cmd_get(b1) :
   (seq_at(b1, 12672, 20333, 16) != 0 ?
     (argc < 3 ? 2 :
      (let b2 = copy_argv(b1, 2, 8192) in
       let jm = argc >= 4 ? (let bx = copy_argv(b2, 3, 12672) in seq_at(bx, 12672, 16887, 16) != 0 ? 1 : 0) : 0 in
       let b3 = build_path4(b2, 9600, 8192, 16406, 0, 0) in
       let tot = count_suffix_files(b3, 9600, 16551, 1, jm) in
       tot >= 0 ? 0 : 0)) :
   (seq_at(b1, 12672, 16398, 16) != 0 ? cmd_objects(b1) :
   (seq_at(b1, 12672, 17880, 16) != 0 ? cmd_snapshot(b1) :
   (seq_at(b1, 12672, 20339, 16) != 0 ? cmd_gc(b1) :
   (seq_at(b1, 12672, 20342, 16) != 0 ? cmd_export(b1) :
   (seq_at(b1, 12672, 20349, 16) != 0 ? cmd_import(b1) :
   (seq_at(b1, 12672, 20356, 16) != 0 ? cmd_stress_1000(b1) :
    (let e = emit_err(b1, 20368, 12672, 20382) in (e >= 0 ? 2 : 2)))))))))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(12582912) in
  dispatch_main(b);
