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
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  buf_u64(b, off);

fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_u64(b, off, v) & 0;

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_u64(b, off) & 4294967295;

fn wr32(b:int, off:int, v:int) -> int =
  buf_set_u64(b, off, (buf_u64(b, off) & -4294967296) | (v & 4294967295)) & 0;

fn ror32(x:int, n:int) -> int =
  ((x >> n) | (x << (32 - n))) & 4294967295;

// String & memory helpers (scalar slots: 72=stop, 80=len, 88=src, 96=dst, 104=cmp, 112=slen)
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (buf_byte(b, rd64(b, 88) + i) == 0 ? wr64(b, 72, 1) : wr64(b, 112, i + 1)) in
  b + (z & 0);

effect(mmap)
fn slen_q_step(b:int, i:int) -> int =
  rd64(b, 72) != 0 ? b :
  (let w = buf_u64(b, rd64(b, 88) + (i << 3)) in
   let m = (w - 72340172838076673) & (w ^ -1) & -9187201950435737472 in
   m != 0 ? (b + ((wr64(b, 72, 1) + wr64(b, 112, i << 3)) & 0)) :
            (b + (wr64(b, 112, (i + 1) << 3) & 0)));

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let nq = cap >> 3 in
  nq > 0 ?
    (let z0 = wr64(b, 72, 0) + wr64(b, 88, off) + wr64(b, 112, 0) in
     let b1 = iterate(slen_q_step, nq, b) + (z0 & 0) in
     let base = rd64(b1, 112) in
     let rem = cap - base in
     rem <= 0 ? base :
     (let t = rem < 8 ? rem : 8 in
      let z1 = wr64(b1, 72, 0) + wr64(b1, 88, off + base) + wr64(b1, 112, 0) in
      let b2 = iterate(slen_step, t, b1) + (z1 & 0) in
      base + rd64(b2, 112))) :
    (let z1 = wr64(b, 72, 0) + wr64(b, 88, off) + wr64(b, 112, 0) in
     let b1 = (cap > 0 ? iterate(slen_step, cap, b) : b) + (z1 & 0) in
     rd64(b1, 112));

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 96) + i, buf_byte(b, rd64(b, 88) + i)) in
  b + (z & 0);

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b :
  (dst > src && dst < src + n) ?
    (let z = wr64(b, 96, dst) + wr64(b, 88, src) in
     (z & 0) + iterate(copy_bytes_step, n, b)) :
    (buf_copy(b + dst, b + src, n) != 0 ? b : b);

effect(mmap)
fn scopy_step(b:int, i:int) -> int =
  let src = rd64(b, 88) in
  let dst = rd64(b, 96) in
  let z = rd64(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + wr64(b, 80, i + 1))) in
  b + (z & 0);

effect(mmap)
fn scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 80, 0) + wr64(b, 88, src) + wr64(b, 96, dst) in
  let b1 = iterate(scopy_step, cap - 1, b) + (z & 0) in
  let len = rd64(b1, 80) in
  (buf_set_byte(b1, dst + len, 0) & 0) + (b1);

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, rd64(b, 88) + i) in
     let cb = buf_byte(b, rd64(b, 96) + i) in
     ca != cb ? (wr64(b, 104, 0) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 1) + wr64(b, 72, 1)) : 0)) in
  b + (z & 0);

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
  let b1 = iterate(seq_step, cap, b) + (z & 0) in
  rd64(b1, 104);

effect(mmap)
fn memeq_step(b:int, i:int) -> int =
  let z = rd64(b, 104) == 0 ? 0 :
    (buf_byte(b, rd64(b, 88) + i) != buf_byte(b, rd64(b, 96) + i) ? wr64(b, 104, 0) : 0) in
  b + (z & 0);

effect(mmap)
fn memeq_q_step(b:int, q:int) -> int =
  rd64(b, 104) == 0 ? b :
  (buf_u64(b, rd64(b, 88) + (q << 3)) != buf_u64(b, rd64(b, 96) + (q << 3)) ?
    ((wr64(b, 104, 0) & 0) + b) : b);

effect(mmap)
fn memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let q = n >> 3 in
  let rem = n & 7 in
  let z = wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 1) in
  let b1 = (z & 0) + (q > 0 ? iterate(memeq_q_step, q, b) : b) in
  let ok = rd64(b1, 104) in
  (ok == 0 || rem <= 0) ? ok :
  (let z2 = wr64(b1, 88, a + (q << 3)) + wr64(b1, 96, bb + (q << 3)) in
   let b2 = iterate(memeq_step, rem, b1) + (z2 & 0) in
   rd64(b2, 104));

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let z = rd64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, rd64(b, 88) + i) in
     let cb = buf_byte(b, rd64(b, 96) + i) in
     ca != cb ? (wr64(b, 104, ca - cb) + wr64(b, 72, 1)) :
                (ca == 0 ? (wr64(b, 104, 0) + wr64(b, 72, 1)) : 0)) in
  b + (z & 0);

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
  let b1 = iterate(scmp_step, cap, b) + (z & 0) in
  rd64(b1, 104);

fn is_hex_ch(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn is_hex64_step(b:int, i:int) -> int =
  let z = rd64(b, 104) == 0 ? 0 :
    (is_hex_ch(buf_byte(b, rd64(b, 88) + i)) == 0 ? wr64(b, 104, 0) : 0) in
  b + (z & 0);

effect(mmap)
fn is_hex8_ok(w:int) -> int =
  (is_hex_ch(w & 255) & is_hex_ch((w >> 8) & 255) &
   is_hex_ch((w >> 16) & 255) & is_hex_ch((w >> 24) & 255) &
   is_hex_ch((w >> 32) & 255) & is_hex_ch((w >> 40) & 255) &
   is_hex_ch((w >> 48) & 255) & is_hex_ch((w >> 56) & 255));

effect(mmap)
fn is_hex64_at(b:int, off:int, len:int) -> int =
  len != 64 ? 0 :
  (is_hex8_ok(buf_u64(b, off)) & is_hex8_ok(buf_u64(b, off + 8)) &
   is_hex8_ok(buf_u64(b, off + 16)) & is_hex8_ok(buf_u64(b, off + 24)) &
   is_hex8_ok(buf_u64(b, off + 32)) & is_hex8_ok(buf_u64(b, off + 40)) &
   is_hex8_ok(buf_u64(b, off + 48)) & is_hex8_ok(buf_u64(b, off + 56)));

effect(mmap)
fn ends_with_at(b:int, s_off:int, suf_off:int) -> int =
  let ls = slen_at(b, s_off, 512) in
  let lf = slen_at(b, suf_off, 64) in
  lf > ls ? 0 : memeq_at(b, s_off + ls - lf, suf_off, lf);

// Zero-fill n bytes
effect(mmap)
fn zero_step(b:int, i:int) -> int =
  (buf_set_byte(b, rd64(b, 96) + i, 0) & 0) + (b);

effect(mmap)
fn zero_q_step(b:int, i:int) -> int =
  (buf_set_u64(b, rd64(b, 96) + (i << 3), 0) & 0) + b;

effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b :
  (let nq = n >> 3 in
   let rem = n & 7 in
   let z = wr64(b, 96, dst) in
   let b1 = (z & 0) + (nq > 0 ? iterate(zero_q_step, nq, b) : b) in
   rem > 0 ?
     (let z2 = wr64(b1, 96, dst + (nq << 3)) in
      (z2 & 0) + iterate(zero_step, rem, b1)) : b1);

// ---- CLI argv helper ----
effect(mmap)
fn copy_argv_step(b:int, j:int) -> int =
  rd64(b, 72) != 0 ? b :
  (let c = cli_argv_byte(rd64(b, 2024), j) in
   let dst = rd64(b, 96) in
   let z = (c < 0 || c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + j, 0)) :
                               buf_set_byte(b, dst + j, c)) in
   b + (z & 0));

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 2024, idx) + wr64(b, 96, dst) + wr64(b, 72, 0) + buf_set_byte(b, dst + 511, 0) in
  iterate(copy_argv_step, 510, b) + (z & 0);

// ---- Output buffer helpers (G_OUT at 65536, cap=131072, pos at slot 0) ----
effect(mmap)
fn out_reset(b:int) -> int =
  (wr64(b, 0, 0) & 0) + (b);

effect(mmap)
fn out_byte(b:int, ch:int) -> int =
  let p = rd64(b, 0) in
  p < 131070 ?
    (let z = buf_set_byte(b, 65536 + p, ch & 255) + wr64(b, 0, p + 1) in b + (z & 0)) : b;

effect(mmap)
fn out_bytes(b:int, src:int, len:int) -> int =
  let p = rd64(b, 0) in
  let n = p + len > 131070 ? (131070 - p) : len in
  n <= 0 ? b :
  (let b1 = copy_bytes(b, 65536 + p, src, n) in
   ((wr64(b1, 0, p + n) & 0) + b1));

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
  b + (z & 0);

effect(mmap)
fn out_u64_emit(b:int, i:int) -> int =
  let cnt = rd64(b, 488) in
  i < cnt ? out_byte(b, buf_byte(b, 15888 + cnt - 1 - i)) : b;

effect(mmap)
fn out_i64(b:int, val:int) -> int =
  let b0 = val < 0 ? out_byte(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b0, 480, av) + wr64(b0, 488, 0) in
  let b1 = iterate(out_u64_rev, 22, b0) + (z & 0) in
  let cnt = rd64(b1, 488) in
  iterate(out_u64_emit, cnt, b1);

// Append decimal i64 into arbitrary buffer at dst (NUL-terminated), returns new pos
effect(mmap)
fn buf_i64_emit(b:int, i:int) -> int =
  let cnt = rd64(b, 488) in
  let dst = rd64(b, 496) in
  i < cnt ?
    (let z = buf_set_byte(b, dst + i, buf_byte(b, 15888 + cnt - 1 - i)) in b + (z & 0)) : b;

effect(mmap)
fn buf_append_i64(b:int, dst:int, pos:int, val:int) -> int =
  let p0 = val < 0 ? (let _b = buf_set_byte(b, dst + pos, 45) in pos + 1) : pos in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b, 480, av) + wr64(b, 488, 0) + wr64(b, 496, dst + p0) in
  let b1 = iterate(out_u64_rev, 22, b) + (z & 0) in
  let cnt = rd64(b1, 488) in
  let b2 = iterate(buf_i64_emit, cnt, b1) in
  let z1 = buf_set_byte(b2, dst + p0 + cnt, 0) in
  (z1 & 0) + ((p0 + cnt));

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
  b + (z & 0);

effect(mmap, write)
fn write_all(b:int, fd:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  (let z = wr64(b, 1776, fd) + wr64(b, 1784, src) + wr64(b, 1792, len) + wr64(b, 1800, 0) + wr64(b, 1808, 0) in
   let niter = (len / 4096) + 64 in
   let b1 = iterate(wr_all_step, niter, b) + (z & 0) in
   rd64(b1, 1808));

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  let p = rd64(b, 0) in
  let rc = p > 0 ? write_all(b, fd, 65536, p) : 0 in
  let z = wr64(b, 0, 0) in
  b;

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
  b + (z & 0);

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  cap <= 0 ? 0 :
  (let z = wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 48, fd) + wr64(b, 56, dst) + wr64(b, 64, cap) in
   let niter = (cap / 4096) + 64 in
   let b1 = iterate(rd_all_step, niter, b) + (z & 0) in
   rd64(b1, 32));

// ---- FIPS 180-4 SHA-256 (hex + raw32) ----
effect(mmap)
fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_k_init_step(b:int, i:int) -> int =
  (wr64(b, 8519680 + (i << 3), sha256_k(i)) & 0) + b;

effect(mmap)
fn sha_ensure_k(b:int) -> int =
  buf_u64(b, 8520192) != 0 ? b :
  (let b1 = iterate(sha_k_init_step, 64, b) in
   (wr64(b1, 8520192, 1) & 0) + b1);

effect(mmap)
fn sha_load_w4(b:int, g:int) -> int =
  let base = buf_u64(b, 400) + (g << 4) in
  let q0 = buf_u64(b, base) in
  let q1 = buf_u64(b, base + 8) in
  let w0 = (((q0 & 255) << 24) | (((q0 >> 8) & 255) << 16) | (((q0 >> 16) & 255) << 8) | ((q0 >> 24) & 255)) & 4294967295 in
  let w1 = ((((q0 >> 32) & 255) << 24) | (((q0 >> 40) & 255) << 16) | (((q0 >> 48) & 255) << 8) | ((q0 >> 56) & 255)) & 4294967295 in
  let w2 = (((q1 & 255) << 24) | (((q1 >> 8) & 255) << 16) | (((q1 >> 16) & 255) << 8) | ((q1 >> 24) & 255)) & 4294967295 in
  let w3 = ((((q1 >> 32) & 255) << 24) | (((q1 >> 40) & 255) << 16) | (((q1 >> 48) & 255) << 8) | ((q1 >> 56) & 255)) & 4294967295 in
  let wo = 512 + (g << 5) in
  let z = buf_set_u64(b, wo, w0) + buf_set_u64(b, wo + 8, w1) + buf_set_u64(b, wo + 16, w2) + buf_set_u64(b, wo + 24, w3) in
  b + (z & 0);

effect(mmap)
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
  let r1 = (buf_u64(b, wo - 120) + s0_1 + buf_u64(b, wo - 48) + s1_1) & 4294967295 in
  let w15_2 = buf_u64(b, wo - 104) in
  let s0_2 = (((w15_2 >> 7) | (w15_2 << 25)) ^ ((w15_2 >> 18) | (w15_2 << 14)) ^ (w15_2 >> 3)) in
  let s1_2 = (((r0 >> 17) | (r0 << 15)) ^ ((r0 >> 19) | (r0 << 13)) ^ (r0 >> 10)) in
  let r2 = (buf_u64(b, wo - 112) + s0_2 + buf_u64(b, wo - 40) + s1_2) & 4294967295 in
  let w15_3 = buf_u64(b, wo - 96) in
  let s0_3 = (((w15_3 >> 7) | (w15_3 << 25)) ^ ((w15_3 >> 18) | (w15_3 << 14)) ^ (w15_3 >> 3)) in
  let s1_3 = (((r1 >> 17) | (r1 << 15)) ^ ((r1 >> 19) | (r1 << 13)) ^ (r1 >> 10)) in
  let r3 = (buf_u64(b, wo - 104) + s0_3 + buf_u64(b, wo - 32) + s1_3) & 4294967295 in
  let z = buf_set_u64(b, wo, r0) + buf_set_u64(b, wo + 8, r1) + buf_set_u64(b, wo + 16, r2) + buf_set_u64(b, wo + 24, r3) in
  b + (z & 0);

effect(mmap)
fn sha_round8(b:int, wo:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int) -> int =
  let a0 = buf_u64(b, 320) in let b0 = buf_u64(b, 328) in let c0 = buf_u64(b, 336) in let d0 = buf_u64(b, 344) in
  let e0 = buf_u64(b, 352) in let f0 = buf_u64(b, 360) in let g0 = buf_u64(b, 368) in let h0 = buf_u64(b, 376) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (g0 ^ (e0 & (f0 ^ g0))) + k0 + buf_u64(b, wo)) & 4294967295 in
  let a1 = (t1_0 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & (b0 | c0)) | (b0 & c0))) & 4294967295 in
  let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (f0 ^ (e1 & (e0 ^ f0))) + k1 + buf_u64(b, wo + 8)) & 4294967295 in
  let a2 = (t1_1 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & (a0 | b0)) | (a0 & b0))) & 4294967295 in
  let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + k2 + buf_u64(b, wo + 16)) & 4294967295 in
  let a3 = (t1_2 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & (a1 | a0)) | (a1 & a0))) & 4294967295 in
  let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + k3 + buf_u64(b, wo + 24)) & 4294967295 in
  let a4 = (t1_3 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & (a2 | a1)) | (a2 & a1))) & 4294967295 in
  let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + k4 + buf_u64(b, wo + 32)) & 4294967295 in
  let a5 = (t1_4 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & (a3 | a2)) | (a3 & a2))) & 4294967295 in
  let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + k5 + buf_u64(b, wo + 40)) & 4294967295 in
  let a6 = (t1_5 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & (a4 | a3)) | (a4 & a3))) & 4294967295 in
  let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + k6 + buf_u64(b, wo + 48)) & 4294967295 in
  let a7 = (t1_6 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & (a5 | a4)) | (a5 & a4))) & 4294967295 in
  let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + k7 + buf_u64(b, wo + 56)) & 4294967295 in
  let a8 = (t1_7 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & (a6 | a5)) | (a6 & a5))) & 4294967295 in
  let e8 = (a4 + t1_7) & 4294967295 in
  let z = buf_set_u64(b, 376, e5) + buf_set_u64(b, 368, e6) + buf_set_u64(b, 360, e7) + buf_set_u64(b, 352, e8) +
          buf_set_u64(b, 344, a5) + buf_set_u64(b, 336, a6) + buf_set_u64(b, 328, a7) + buf_set_u64(b, 320, a8) in
  b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = buf_set_u64(b, 400, blk_off) in
  let l0 = sha_load_w4(b + (z0 & 0), 0) in
  let l1 = sha_load_w4(l0, 1) in
  let l2 = sha_load_w4(l1, 2) in
  let b1 = sha_load_w4(l2, 3) in
  let e0 = sha_ext_w4(b1, 0) in
  let e1 = sha_ext_w4(e0, 1) in
  let e2 = sha_ext_w4(e1, 2) in
  let e3 = sha_ext_w4(e2, 3) in
  let e4 = sha_ext_w4(e3, 4) in
  let e5 = sha_ext_w4(e4, 5) in
  let e6 = sha_ext_w4(e5, 6) in
  let e7 = sha_ext_w4(e6, 7) in
  let e8 = sha_ext_w4(e7, 8) in
  let e9 = sha_ext_w4(e8, 9) in
  let e10 = sha_ext_w4(e9, 10) in
  let b2 = sha_ext_w4(e10, 11) in
  let h0 = buf_u64(b2, 256) in let h1 = buf_u64(b2, 264) in let h2 = buf_u64(b2, 272) in let h3 = buf_u64(b2, 280) in
  let h4 = buf_u64(b2, 288) in let h5 = buf_u64(b2, 296) in let h6 = buf_u64(b2, 304) in let h7 = buf_u64(b2, 312) in
  let zc = buf_set_u64(b2, 320, h0) + buf_set_u64(b2, 328, h1) + buf_set_u64(b2, 336, h2) + buf_set_u64(b2, 344, h3) +
           buf_set_u64(b2, 352, h4) + buf_set_u64(b2, 360, h5) + buf_set_u64(b2, 368, h6) + buf_set_u64(b2, 376, h7) in
  let r0 = sha_round8(b2 + (zc & 0), 512, 1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221) in
  let r1 = sha_round8(r0, 576, 3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580) in
  let r2 = sha_round8(r1, 640, 3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986) in
  let r3 = sha_round8(r2, 704, 2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895) in
  let r4 = sha_round8(r3, 768, 666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037) in
  let r5 = sha_round8(r4, 832, 2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344) in
  let r6 = sha_round8(r5, 896, 430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779) in
  let b4 = sha_round8(r6, 960, 1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298) in
  let za = buf_set_u64(b4, 256, (h0 + buf_u64(b4, 320)) & 4294967295) +
           buf_set_u64(b4, 264, (h1 + buf_u64(b4, 328)) & 4294967295) +
           buf_set_u64(b4, 272, (h2 + buf_u64(b4, 336)) & 4294967295) +
           buf_set_u64(b4, 280, (h3 + buf_u64(b4, 344)) & 4294967295) +
           buf_set_u64(b4, 288, (h4 + buf_u64(b4, 352)) & 4294967295) +
           buf_set_u64(b4, 296, (h5 + buf_u64(b4, 360)) & 4294967295) +
           buf_set_u64(b4, 304, (h6 + buf_u64(b4, 368)) & 4294967295) +
           buf_set_u64(b4, 312, (h7 + buf_u64(b4, 376)) & 4294967295) in
  b4 + (za & 0);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b + (z & 0);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, buf_u64(b, 176) + (i << 6));

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let slen = rd64(b, 184) in
  let base = (slen / 64) * 64 in
  let rem = slen - base in
  let z = i < rem ? buf_set_byte(b, 1024 + i, buf_byte(b, src + base + i)) : 0 in
  b + (z & 0);

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn hex_u64_w32(w:int) -> int =
  hex_ch((w >> 28) & 15) |
  (hex_ch((w >> 24) & 15) << 8) |
  (hex_ch((w >> 20) & 15) << 16) |
  (hex_ch((w >> 16) & 15) << 24) |
  (hex_ch((w >> 12) & 15) << 32) |
  (hex_ch((w >> 8) & 15) << 40) |
  (hex_ch((w >> 4) & 15) << 48) |
  (hex_ch(w & 15) << 56);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = buf_u64(b, 256 + (i << 3)) in
  (buf_set_u64(b, 1664 + (i << 3), hex_u64_w32(w)) & 0) + b;

effect(mmap)
fn sha_emit_raw(b:int, i:int) -> int =
  let w0 = buf_u64(b, 256 + (i << 4)) in
  let w1 = buf_u64(b, 264 + (i << 4)) in
  let q =
    (((w0 >> 24) & 255)) |
    (((w0 >> 16) & 255) << 8) |
    (((w0 >> 8) & 255) << 16) |
    ((w0 & 255) << 24) |
    (((w1 >> 24) & 255) << 32) |
    (((w1 >> 16) & 255) << 40) |
    (((w1 >> 8) & 255) << 48) |
    ((w1 & 255) << 56) in
  (buf_set_u64(b, 1728 + (i << 3), q) & 0) + b;

effect(mmap)
fn sha256_core_at(b:int, src:int, slen:int) -> int =
  let b = sha_ensure_k(b) in
  let z0 = buf_set_u64(b, 256, 1779033703) + buf_set_u64(b, 264, 3144134277) +
           buf_set_u64(b, 272, 1013904242) + buf_set_u64(b, 280, 2773480762) +
           buf_set_u64(b, 288, 1359893119) + buf_set_u64(b, 296, 2600822924) +
           buf_set_u64(b, 304, 528734635) + buf_set_u64(b, 312, 1541459225) +
           buf_set_u64(b, 176, src) + buf_set_u64(b, 184, slen) in
  let nblk = slen >> 6 in
  let rem = slen & 63 in
  let b1 = (nblk > 0 ? iterate(sha_full_blk_step, nblk, b) : b) + (z0 & 0) in
  let b2 = rem > 0 ? copy_bytes(b1, 1024, src + (nblk << 6), rem) : b1 in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) in
  let b3 = (rem < 63 ? zero_bytes(b2, 1024 + rem + 1, 63 - rem) : b2) + (z1 & 0) in
  let b4 = rem >= 56 ?
    (let bc = sha_compress(b3, 1024) in
     zero_bytes(bc, 1024, 56)) : b3 in
  let bits = slen << 3 in
  let be_bits =
    (((bits >> 56) & 255)) |
    (((bits >> 48) & 255) << 8) |
    (((bits >> 40) & 255) << 16) |
    (((bits >> 32) & 255) << 24) |
    (((bits >> 24) & 255) << 32) |
    (((bits >> 16) & 255) << 40) |
    (((bits >> 8) & 255) << 48) |
    ((bits & 255) << 56) in
  let z2 = buf_set_u64(b4, 1024 + 56, be_bits) in
  sha_compress(b4 + (z2 & 0), 1024);

effect(mmap)
fn sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let b2 = iterate(sha_emit_hex, 8, b1) in
  let b3 = copy_bytes(b2, dst_hex, 1664, 64) in
  (buf_set_byte(b3, dst_hex + 64, 0) & 0) + (b3);

effect(mmap)
fn sha_st_blk(b:int,src:int,slen:int)->int=
let nb=slen>>6 in let tl=slen&63 in
let b1=nb>0?iterate(sha_full_blk_step,nb,b+(buf_set_u64(b,176,src)&0)):b in
tl>0?copy_bytes(b1,1024,src+(nb<<6),tl)+(buf_set_u64(b1,192,tl)&0):b1;

effect(mmap)
fn sha256_raw_at(b:int, src:int, slen:int, dst_raw:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let r0 = sha_emit_raw(b1, 0) in
  let r1 = sha_emit_raw(r0, 1) in
  let r2 = sha_emit_raw(r1, 2) in
  let b2 = sha_emit_raw(r2, 3) in
  copy_bytes(b2, dst_raw, 1728, 32);

effect(mmap)
fn hex_encode32_step(b:int, i:int) -> int =
  let src = rd64(b, 88) in
  let dst = rd64(b, 96) in
  let v = buf_byte(b, src + i) in
  let z = buf_set_byte(b, dst + i * 2, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 2 + 1, hex_ch(v & 15)) in
  b + (z & 0);

effect(mmap)
fn hex_u64_be4(q:int) -> int =
  hex_ch((q >> 4) & 15) |
  (hex_ch(q & 15) << 8) |
  (hex_ch((q >> 12) & 15) << 16) |
  (hex_ch((q >> 8) & 15) << 24) |
  (hex_ch((q >> 20) & 15) << 32) |
  (hex_ch((q >> 16) & 15) << 40) |
  (hex_ch((q >> 28) & 15) << 48) |
  (hex_ch((q >> 24) & 15) << 56);

effect(mmap)
fn hex_encode32(b:int, src_raw:int, dst_hex:int) -> int =
  let q0 = buf_u64(b, src_raw) in
  let q1 = buf_u64(b, src_raw + 8) in
  let q2 = buf_u64(b, src_raw + 16) in
  let q3 = buf_u64(b, src_raw + 24) in
  let z =
    buf_set_u64(b, dst_hex, hex_u64_be4(q0)) +
    buf_set_u64(b, dst_hex + 8, hex_u64_be4(q0 >> 32)) +
    buf_set_u64(b, dst_hex + 16, hex_u64_be4(q1)) +
    buf_set_u64(b, dst_hex + 24, hex_u64_be4(q1 >> 32)) +
    buf_set_u64(b, dst_hex + 32, hex_u64_be4(q2)) +
    buf_set_u64(b, dst_hex + 40, hex_u64_be4(q2 >> 32)) +
    buf_set_u64(b, dst_hex + 48, hex_u64_be4(q3)) +
    buf_set_u64(b, dst_hex + 56, hex_u64_be4(q3 >> 32)) +
    buf_set_byte(b, dst_hex + 64, 0) in
  (z & 0) + b;

// ---- Time & sleep helpers (P_TS at 13968) ----
effect(mmap, clock_gettime, nanosleep)
fn now_ms(b:int) -> int =
  let z0 = wr64(b, 13968, 0) + wr64(b, 13976, 0) in
  let rc = sys_clock_gettime(1, b + 13968) in
  rc < 0 ? 0 : (rd64(b, 13968) * 1000 + rd64(b, 13976) / 1000000);

effect(mmap, clock_gettime, nanosleep)
fn nanosleep_us(b:int, usec:int) -> int =
  let sec = usec / 1000000 in
  let nsec = (usec - sec * 1000000) * 1000 in
  let z0 = wr64(b, 13968, sec) + wr64(b, 13976, nsec) in
  let rc = sys_nanosleep(b + 13968, 0) in
  (rc >= 0 || rc < 0) ? b : b;


// ---- Buffer append helpers for path/record construction ----
// Uses scalar slot 2048 for pos
effect(mmap)
fn buf_app_bytes(b:int, dst:int, pos:int, src:int, len:int, cap:int) -> int =
  let n = pos + len > cap ? (cap - pos) : len in
  n <= 0 ? pos :
  (let b1 = copy_bytes(b, dst + pos, src, n) in
   let z = buf_set_byte(b1, dst + pos + n, 0) in
   pos + n);

effect(mmap)
fn buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  let len = slen_at(b, src, 512) in
  buf_app_bytes(b, dst, pos, src, len, cap);

effect(mmap)
fn buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos :
  (let z = buf_set_byte(b, dst + pos, ch & 255) + buf_set_byte(b, dst + pos + 1, 0) in
   pos + 1);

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
  b;

// mkdir_ok: 0 on success or -EEXIST (-17), -1 otherwise
effect(mmap, fsync, mkdir, unlink, rename, getpid)
fn mkdir_ok(b:int, path_off:int) -> int =
  let rc = sys_mkdir(b + path_off, 448) in
  (rc == 0 || rc == -17) ? 0 : -1;

effect(mmap)
fn hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : (c >= 97 && c <= 102 ? (c - 87) : 0);

effect(mmap)
fn shard_idx(b:int, hex_off:int) -> int =
  (hex_nib(buf_byte(b, hex_off)) << 4) | hex_nib(buf_byte(b, hex_off + 1));

effect(mmap, fsync, mkdir, unlink, rename, getpid)
fn mkdir_shard_cached(b:int, cache_base:int, hex_off:int, path_off:int) -> int =
  let slot = cache_base + (shard_idx(b, hex_off) << 3) in
  rd64(b, slot) != 0 ? 0 :
  (let rc = mkdir_ok(b, path_off) in
   rc == 0 ? (wr64(b, slot, 1) & 0) : -1);

effect(mmap, openat, write, unlink, close)
fn write_obj_excl(b:int, final_off:int, data_off:int, len:int) -> int =
  let fd = sys_openat(-100, b + final_off, 655553, 384) in
  fd == -17 ? 1 :
  (fd < 0 ? -1 :
   (let wr = write_all(b, fd, data_off, len) in
    let c0 = sys_close(fd) in
    wr < 0 ? (let u0 = sys_unlink(b + final_off) in -1) : 0));

// build_path4(b, dst, a, bb, c, d) — 0 means empty/skip
effect(mmap)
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

// fsync_dir(b, dir_off)
effect(mmap, openat, fsync, mkdir, unlink, rename, getpid, close)
fn fsync_dir(b:int, dir_off:int) -> int =
  let fd = sys_openat(-100, b + dir_off, 720896, 0) in
  let z = fd >= 0 ? (let r1 = sys_fsync(fd) in let r2 = sys_close(fd) in r1 + r2) : 0 in
  b + (z & 0);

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
  let cpid = rd64(b, 8524296) in
  let pid = cpid != 0 ? cpid : (let np = sys_getpid() in (wr64(b, 8524296, np) & 0) + np) in
  let p2 = buf_append_i64(b, 12160, p1, pid) in
  let fd0 = p2 >= 0 ? sys_openat(-100, b + 12160, 655553, 384) : -1 in
  let fd = fd0 == -17 ? (let u0 = sys_unlink(b + 12160) in sys_openat(-100, b + 12160, 655553, 384)) : fd0 in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   wr < 0 ?
     (let c1 = sys_close(fd) in let u1 = sys_unlink(b + 12160) in -1) :
     (let fs = do_dir >= 0 ? sys_fsync(fd) : 0 in
      let c2 = sys_close(fd) in
      let rn = sys_rename(b + 12160, b + final_off) in
      rn < 0 ?
        (let u2 = sys_unlink(b + 12160) in -1) :
        (do_dir > 0 ? (let b1 = fsync_dir(b, dir_off) in (b1 >= 0 ? 0 : 0)) : 0)));

// write_file_atomic_len: fast atomic temp+rename when final_len is already known
effect(mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close)
fn write_file_atomic_len(b:int, final_off:int, final_len:int, data_off:int, len:int) -> int =
  let zc = buf_copy(b + 12160, b + final_off, final_len) in
  let p0 = final_len + (zc & 0) in
  let p1 = buf_app_bytes(b, 12160, p0, 16392, 5, 500) in
  let cpid = rd64(b, 8524296) in
  let pid = cpid != 0 ? cpid : (let np = sys_getpid() in (wr64(b, 8524296, np) & 0) + np) in
  let p2 = buf_append_i64(b, 12160, p1, pid) in
  let fd0 = p2 >= 0 ? sys_openat(-100, b + 12160, 655553, 384) : -1 in
  let fd = fd0 == -17 ? (let u0 = sys_unlink(b + 12160) in sys_openat(-100, b + 12160, 655553, 384)) : fd0 in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   wr < 0 ?
     (let c1 = sys_close(fd) in let u1 = sys_unlink(b + 12160) in -1) :
     (let c2 = sys_close(fd) in
      let rn = sys_rename(b + 12160, b + final_off) in
      rn < 0 ? (let u2 = sys_unlink(b + 12160) in -1) : 0));

// read_small_file(b, path_off, dst_off, cap) -> returns size >= 0 on success, -1 IO/missing, -2 too large
effect(mmap, openat, fstat, getdents64, read, close)
fn read_small_file(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = openat_ro_nf(b, path_off) in
  fd < 0 ? -1 :
  (let sz = fstat_size(b, fd) in
   sz < 0 ? (let c1 = sys_close(fd) in -1) :
   (sz > cap ? (let c2 = sys_close(fd) in -2) :
    (sz == 0 ? (let c3 = sys_close(fd) in 0) :
     (let got = read_all(b, fd, dst_off, sz) in
      let c4 = sys_close(fd) in
      got < 0 ? -1 : sz))));

// read_ref_record(b, ref_path_off, sha_out, name_out, sig_out) -> 0 ok, -1 err
// Uses P_REF_IN at 14352 (cap 1023)
effect(mmap, openat, fstat, getdents64, read, close)
fn read_ref_record(b:int, ref_path:int, sha_out:int, name_out:int, sig_out:int) -> int =
  let z0 = buf_set_byte(b, sha_out, 0) + buf_set_byte(b, name_out, 0) + buf_set_byte(b, sig_out, 0) in
  let sz = read_small_file(b, ref_path, 14352, 1022) in
  (sz <= 0) ? -1 :
  (let z1 = buf_set_byte(b, 14352 + sz, 0) in
   let s0 = 0 in
   let p1 = find_tab_or_nl(b, 14352, s0, sz) + (z1 & 0) in
   let l0 = p1 - s0 in
   l0 != 64 ? -1 :
   (let b1 = copy_bytes(b, sha_out, 14352 + s0, 64) in
    let z2 = buf_set_byte(b1, sha_out + 64, 0) in
    let q1 = (p1 < sz && buf_byte(b1, 14352 + p1) == 9) ? (p1 + 1) : p1 in
    let p2 = find_tab_or_nl(b1, 14352, q1, sz) in
    let l1raw = p2 - q1 in
    let l1 = l1raw >= 160 ? 159 : l1raw in
    let b2 = copy_bytes(b1, name_out, 14352 + q1, l1) in
    let z3 = buf_set_byte(b2, name_out + l1, 0) in
    let q2 = (p2 < sz && buf_byte(b2, 14352 + p2) == 9) ? (p2 + 1) : p2 in
    let p3 = find_tab_or_nl(b2, 14352, q2, sz) in
    let l2 = p3 - q2 in
    let b3 = l2 == 64 ?
      copy_bytes(b2, sig_out, 14352 + q2, 64) :
      copy_bytes(b2, sig_out, sha_out, 64) in
    let z4 = buf_set_byte(b3, sig_out + 64, 0) in
    0));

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
  b + (z & 0);

effect(mmap)
fn find_tab_or_nl(b:int, base:int, pos:int, end:int) -> int =
  pos >= end ? end :
  (let z = wr64(b, 2048, base) + wr64(b, 2056, end) + wr64(b, 2064, 0) + wr64(b, 2072, pos) in
   let b1 = iterate(find_tn_step, end - pos, b) + (z & 0) in
   let st = rd64(b1, 2064) in
   let r = rd64(b1, 2072) in
   (st != 0 && r == pos && pos < end && (buf_byte(b1, base + pos) != 9 && buf_byte(b1, base + pos) != 10)) ? end : r);

// Find byte ch in b[base + pos .. base + end)
effect(mmap)
fn find_ch_match8(b:int, addr:int, ch:int) -> int =
  buf_byte(b, addr) == ch ? 0 :
  (buf_byte(b, addr + 1) == ch ? 1 :
  (buf_byte(b, addr + 2) == ch ? 2 :
  (buf_byte(b, addr + 3) == ch ? 3 :
  (buf_byte(b, addr + 4) == ch ? 4 :
  (buf_byte(b, addr + 5) == ch ? 5 :
  (buf_byte(b, addr + 6) == ch ? 6 : 7))))));

effect(mmap)
fn find_ch_wstep(b:int, _i:int) -> int =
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

effect(mmap)
fn find_ch_range(b:int, base:int, pos:int, end:int, ch:int) -> int =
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

effect(mmap)
fn find_ch(b:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let lim = pos + 256 < end ? pos + 256 : end in
   let r0 = find_ch_range(b, base, pos, lim, ch) in
   (r0 < lim || lim == end) ? r0 : find_ch_range(b, base, lim, end, ch));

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
  b + (z & 0);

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
        wr64(b, 2096, 1)) :
     (fd != -17 ? wr64(b, 2096, -1) :
       (let b1 = nanosleep_us(b, 200 + attempt * 50) in (b1 >= 0 ? 0 : 0)))) in
  b + (z & 0);

effect(mmap, openat, write, close, clock_gettime, nanosleep, getpid)
fn acquire_lease(b:int, lease_path:int) -> int =
  let pid = sys_getpid() in
  let pl0 = buf_append_i64(b, 15888, 0, pid) in
  let pl1 = buf_app_u8(b, 15888, pl0, 10, 60) in
  let z = wr64(b, 2088, lease_path) + wr64(b, 2096, 0) + wr64(b, 2104, pl1) in
  let b1 = iterate(lease_step, 128, b) + (z & 0) in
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
  b + (z & 0);

effect(mmap)
fn trim_r_step(b:int, i:int) -> int =
  let stop = rd64(b, 2064) in
  let ls = rd64(b, 2152) in
  let le = rd64(b, 2160) in
  let base = rd64(b, 2128) in
  let z = (stop != 0 || le <= ls) ? wr64(b, 2064, 1) :
    (let c = buf_byte(b, base + le - 1) in
     (c == 32 || c == 9 || c == 13) ? wr64(b, 2160, le - 1) : wr64(b, 2064, 1)) in
  b + (z & 0);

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
   let b1 = iterate(trim_l_step, le0 - pos + 1, b) + (z0 & 0) in
   let z1 = wr64(b1, 2064, 0) in
   let b2 = (z1 & 0) + (iterate(trim_r_step, rd64(b1, 2160) - rd64(b1, 2152) + 1, b1)) in
   let ls = rd64(b2, 2152) in
   let le = rd64(b2, 2160) in
   let is_ok = (ls < le && (le - ls < 2 || buf_byte(b2, boff + ls) != 47 || buf_byte(b2, boff + ls + 1) != 47)) ? 1 : 0 in
   is_ok != 0 ?
     (let b3 = sha256_hex_at(b2, boff + ls, le - ls, rd64(b2, 2144)) in
      let z2 = wr64(b3, 2120, 1) + wr64(b3, 2112, npos) in
      b3) :
     (let z3 = wr64(b2, 2112, npos) in
      b2));

effect(mmap)
fn compute_sig_sha(b:int, body_off:int, body_len:int, sig_out:int) -> int =
  let z0 = wr64(b, 2112, 0) + wr64(b, 2120, 0) + wr64(b, 2128, body_off) + wr64(b, 2136, body_len) + wr64(b, 2144, sig_out) in
  let b1 = iterate(sig_scan_step, 4096, b) + (z0 & 0) in
  rd64(b1, 2120) != 0 ? b1 : sha256_hex_at(b1, body_off, body_len, sig_out);

// make_shard2(b, dst, sha_off) -> writes sha[0..1], 0
effect(mmap)
fn make_shard2(b:int, dst:int, sha_off:int) -> int =
  let z = buf_set_u64(b, dst, buf_u64(b, sha_off) & 65535) in
  b + (z & 0);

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
        3) :
     (let b13 = make_sha_file(b12, 12672, 12928, 16600) in
      // build obj_path into P_TMP? No, write_file_atomic uses P_TMP. Use P_SRC(8960) for obj_path!
      let b14 = build_path4(b13, 8960, store, 16398, 13704, 12672) in
      let ex = openat_ro_nf(b14, 8960) in
      let ow_rc = ex >= 0 ?
        (let c0 = sys_close(ex) in 0) :
        write_file_atomic(b14, 10624, 8960, body_off, body_len, 1) in
      ow_rc != 0 ?
        (let ul = sys_unlink(b14 + 9600) in
         let e = quiet == 0 ? emit_err(b14, 16605, 8960, 16479) : b14 in
         1) :
      (let p0 = buf_app_bytes(b14, 15376, 0, 12928, 64, 508) in
       let p1 = buf_app_u8(b14, 15376, p0, 9, 508) in
       let p2 = buf_app_cstr(b14, 15376, p1, sym, 508) in
       let p3 = buf_app_u8(b14, 15376, p2, 9, 508) in
       let p4 = buf_app_bytes(b14, 15376, p3, 13056, 64, 508) in
       let p5 = buf_app_u8(b14, 15376, p4, 10, 510) in
       let rw_rc = write_file_atomic(b14, 11136, 10112, 15376, p5, 1) in
       let ul = sys_unlink(b14 + 9600) in
       rw_rc != 0 ?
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
         0)))))));

