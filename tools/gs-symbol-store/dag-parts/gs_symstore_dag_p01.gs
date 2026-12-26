// Pure-GS zero-libc Phase 3.1 Symbol-Native Concurrency tool
// Merkle-DAG commits, structured CAS conflict diffs, deterministic manifest materialization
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
fn copy_bytes_4(b:int, i:int) -> int =
  let o = i << 2 in
  let d = rd64(b, 96) + o in
  let s = rd64(b, 88) + o in
  let z = buf_set_byte(b, d, buf_byte(b, s)) +
          buf_set_byte(b, d + 1, buf_byte(b, s + 1)) +
          buf_set_byte(b, d + 2, buf_byte(b, s + 2)) +
          buf_set_byte(b, d + 3, buf_byte(b, s + 3)) in
  b + (z & 0);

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
fn seq_q_step(b:int, i:int) -> int =
  rd64(b, 72) != 0 ? b :
  (let o = i << 3 in
   let wa = buf_u64(b, rd64(b, 88) + o) in
   let wb = buf_u64(b, rd64(b, 96) + o) in
   let m = (wa - 72340172838076673) & (wa ^ -1) & -9187201950435737472 in
   wa != wb ?
     (m != 0 ? (b + ((wr64(b, 72, 1) + wr64(b, 104, 2) + wr64(b, 112, o)) & 0)) :
               (b + ((wr64(b, 72, 1) + wr64(b, 104, 0)) & 0))) :
     (m != 0 ? (b + ((wr64(b, 72, 1) + wr64(b, 104, 1)) & 0)) :
               (b + (wr64(b, 112, o + 8) & 0))));

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let nq = cap >> 3 in
  nq > 0 ?
    (let z0 = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) + wr64(b, 112, 0) in
     let b1 = iterate(seq_q_step, nq, b) + (z0 & 0) in
     let st = rd64(b1, 104) in
     (st == 1) ? 1 :
     (rd64(b1, 72) != 0 && st == 0) ? 0 :
     (let base = rd64(b1, 112) in
      let rem = cap - base in
      rem <= 0 ? 0 :
      (let z1 = wr64(b1, 72, 0) + wr64(b1, 88, a + base) + wr64(b1, 96, bb + base) + wr64(b1, 104, 0) in
       let b2 = iterate(seq_step, rem < 8 ? rem : 8, b1) + (z1 & 0) in
       rd64(b2, 104)))) :
    (let z1 = wr64(b, 72, 0) + wr64(b, 88, a) + wr64(b, 96, bb) + wr64(b, 104, 0) in
     let b1 = (cap > 0 ? iterate(seq_step, cap, b) : b) + (z1 & 0) in
     rd64(b1, 104));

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
fn is_hex64_at(b:int, off:int, len:int) -> int =
  len != 64 ? 0 :
  (let z = wr64(b, 88, off) + wr64(b, 104, 1) in
   let b1 = iterate(is_hex64_step, 64, b) + (z & 0) in
   rd64(b1, 104));

effect(mmap)
fn ends_with_at(b:int, s_off:int, suf_off:int) -> int =
  let ls = slen_at(b, s_off, 512) in
  let lf = slen_at(b, suf_off, 64) in
  lf > ls ? 0 : memeq_at(b, s_off + ls - lf, suf_off, lf);

// Zero-fill n bytes
effect(mmap)
fn zero_q_step(b:int, i:int) -> int =
  (buf_set_u64(b, rd64(b, 96) + (i << 3), 0) & 0) + b;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  (buf_set_byte(b, rd64(b, 96) + i, 0) & 0) + b;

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
fn copy_argv_step_at(b:int, j:int, base:int) -> int =
  rd64(b, 72) != 0 ? b :
  (let k = base + j in
   let c = cli_argv_byte(rd64(b, 2024), k) in
   let dst = rd64(b, 96) in
   let z = (c < 0 || c == 0 ? (wr64(b, 72, 1) + buf_set_byte(b, dst + k, 0)) :
                               buf_set_byte(b, dst + k, c)) in
   b + (z & 0));

effect(mmap)
fn copy_argv_t1(b:int, j:int) -> int = copy_argv_step_at(b, j, 0);
effect(mmap)
fn copy_argv_t2(b:int, j:int) -> int = copy_argv_step_at(b, j, 32);
effect(mmap)
fn copy_argv_t3(b:int, j:int) -> int = copy_argv_step_at(b, j, 128);

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 2024, idx) + wr64(b, 96, dst) + wr64(b, 72, 0) + buf_set_byte(b, dst + 511, 0) in
  let b1 = iterate(copy_argv_t1, 32, b) + (z & 0) in
  rd64(b1, 72) != 0 ? b1 :
  (let b2 = iterate(copy_argv_t2, 96, b1) in
   rd64(b2, 72) != 0 ? b2 :
   iterate(copy_argv_t3, 382, b2));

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
  (wr64(b, 19000 + i * 8, sha256_k(i)) & 0) + (b);

// Phase 3.5/3.6/3.11: "TREE_HEAD\0" at 19550, ".mcache\0" at 19564, ".scache\0" at 19576, "REFS_INDEX\0" at 19584
effect(mmap)
fn p35_put_strs(b:int) -> int =
  let z =
    buf_set_byte(b, 19550, 84) + buf_set_byte(b, 19551, 82) + buf_set_byte(b, 19552, 69) +
    buf_set_byte(b, 19553, 69) + buf_set_byte(b, 19554, 95) + buf_set_byte(b, 19555, 72) +
    buf_set_byte(b, 19556, 69) + buf_set_byte(b, 19557, 65) + buf_set_byte(b, 19558, 68) +
    buf_set_byte(b, 19559, 0) +
    buf_set_byte(b, 19564, 46) + buf_set_byte(b, 19565, 109) + buf_set_byte(b, 19566, 99) +
    buf_set_byte(b, 19567, 97) + buf_set_byte(b, 19568, 99) + buf_set_byte(b, 19569, 104) +
    buf_set_byte(b, 19570, 101) + buf_set_byte(b, 19571, 0) +
    buf_set_byte(b, 19576, 46) + buf_set_byte(b, 19577, 115) + buf_set_byte(b, 19578, 99) +
    buf_set_byte(b, 19579, 97) + buf_set_byte(b, 19580, 99) + buf_set_byte(b, 19581, 104) +
    buf_set_byte(b, 19582, 101) + buf_set_byte(b, 19583, 0) +
    buf_set_byte(b, 19584, 82) + buf_set_byte(b, 19585, 69) + buf_set_byte(b, 19586, 70) +
    buf_set_byte(b, 19587, 83) + buf_set_byte(b, 19588, 95) + buf_set_byte(b, 19589, 73) +
    buf_set_byte(b, 19590, 78) + buf_set_byte(b, 19591, 68) + buf_set_byte(b, 19592, 69) +
    buf_set_byte(b, 19593, 88) + buf_set_byte(b, 19594, 0) in
  b + (z & 0);

effect(mmap)
fn init_sha256_k(b:int) -> int =
  p35_put_strs(iterate(sha_k_init_step, 64, b));

// Fast 8-byte equality check (scalars: 2960=a, 2968=b, 2976=ok)
effect(mmap)
fn memeq8_q_step(b:int, q:int) -> int =
  rd64(b, 2976) == 0 ? b :
  (rd64(b, rd64(b, 2960) + q * 8) != rd64(b, rd64(b, 2968) + q * 8) ?
    ((wr64(b, 2976, 0) & 0) + b) : b);

effect(mmap)
fn memeq8_t_step(b:int, i:int) -> int =
  rd64(b, 2976) == 0 ? b :
  (buf_byte(b, rd64(b, 2960) + i) != buf_byte(b, rd64(b, 2968) + i) ?
    ((wr64(b, 2976, 0) & 0) + b) : b);

effect(mmap)
fn memeq_fast(b:int, a:int, c:int, len:int) -> int =
  let q = len / 8 in
  let rem = len - q * 8 in
  let z = wr64(b, 2960, a) + wr64(b, 2968, c) + wr64(b, 2976, 1) in
  let b1 = (z & 0) + ((q > 0) ? (iterate(memeq8_q_step, q, b)) : (b)) in
  let ok = rd64(b1, 2976) in
  (ok == 0 || rem <= 0) ? ok :
  (let z2 = wr64(b1, 2960, a + q * 8) + wr64(b1, 2968, c + q * 8) in
   let b2 = iterate(memeq8_t_step, rem, b1) + (z2 & 0) in
   rd64(b2, 2976));

// Phase 3.7: 2-lane 32-bit integrity tag (16 lowercase hex chars) over tree_root(64) + ":" + sums_sha(64)
// Uses scalars 2984 (h1), 2992 (h2), 3000 (src_off). Completely safe in signed 64-bit GS ints.
effect(mmap)
fn tag_byte(b:int, c:int) -> int =
  let h1 = ((rd64(b, 2984) ^ c) * 16777619) & 4294967295 in
  let h2 = (((rd64(b, 2992) + c) * 2246822519) ^ (h1 >> 13)) & 4294967295 in
  let z = wr64(b, 2984, h1) + wr64(b, 2992, h2) in
  b + (z & 0);

effect(mmap)
fn tag_step64(b:int, i:int) -> int =
  tag_byte(b, buf_byte(b, rd64(b, 3000) + i));

fn tag_nibble_hex(n:int) -> int =
  n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn tag_emit_hex8(b:int, v:int, dst:int) -> int =
  let z =
    buf_set_byte(b, dst,     tag_nibble_hex((v >> 28) & 15)) +
    buf_set_byte(b, dst + 1, tag_nibble_hex((v >> 24) & 15)) +
    buf_set_byte(b, dst + 2, tag_nibble_hex((v >> 20) & 15)) +
    buf_set_byte(b, dst + 3, tag_nibble_hex((v >> 16) & 15)) +
    buf_set_byte(b, dst + 4, tag_nibble_hex((v >> 12) & 15)) +
    buf_set_byte(b, dst + 5, tag_nibble_hex((v >> 8) & 15)) +
    buf_set_byte(b, dst + 6, tag_nibble_hex((v >> 4) & 15)) +
    buf_set_byte(b, dst + 7, tag_nibble_hex(v & 15)) in
  b + (z & 0);

effect(mmap)
fn scache_compute_tag(b:int, tree_off:int, sums_off:int, dst_off:int) -> int =
  let z0 = wr64(b, 2984, 2166136261) + wr64(b, 2992, 3266489917) + wr64(b, 3000, tree_off) in
  let b1 = iterate(tag_step64, 64, b) + (z0 & 0) in
  let b2 = tag_byte(b1, 58) in
  let z1 = wr64(b2, 3000, sums_off) in
  let b3 = iterate(tag_step64, 64, b2) + (z1 & 0) in
  let h1 = rd64(b3, 2984) in
  let h2 = rd64(b3, 2992) in
  tag_emit_hex8(tag_emit_hex8(b3, h1, dst_off), h2, dst_off + 8);

effect(mmap)
fn sha_load_w4(b:int, g:int) -> int =
  let base = rd64(b, 400) + (g << 4) in
  let q0 = buf_u64(b, base) in
  let q1 = buf_u64(b, base + 8) in
  let w0 = (((q0 & 255) << 24) | (((q0 >> 8) & 255) << 16) | (((q0 >> 16) & 255) << 8) | ((q0 >> 24) & 255)) & 4294967295 in
  let w1 = ((((q0 >> 32) & 255) << 24) | (((q0 >> 40) & 255) << 16) | (((q0 >> 48) & 255) << 8) | ((q0 >> 56) & 255)) & 4294967295 in
  let w2 = (((q1 & 255) << 24) | (((q1 >> 8) & 255) << 16) | (((q1 >> 16) & 255) << 8) | ((q1 >> 24) & 255)) & 4294967295 in
  let w3 = ((((q1 >> 32) & 255) << 24) | (((q1 >> 40) & 255) << 16) | (((q1 >> 48) & 255) << 8) | ((q1 >> 56) & 255)) & 4294967295 in
  let wo = 512 + (g << 5) in
  let z = wr64(b, wo, w0) + wr64(b, wo + 8, w1) + wr64(b, wo + 16, w2) + wr64(b, wo + 24, w3) in
  b + (z & 0);

// 4x unrolled SHA-256 message schedule extension (12 iterations instead of 48)
effect(mmap)
fn sha_ext_w4(b:int, g:int) -> int =
  let i = 16 + g * 4 in
  let wo = 512 + i * 8 in
  let w15_0 = rd64(b, wo - 120) in let w2_0 = rd64(b, wo - 16) in
  let s0_0 = (((w15_0 >> 7) | (w15_0 << 25)) ^ ((w15_0 >> 18) | (w15_0 << 14)) ^ (w15_0 >> 3)) & 4294967295 in
  let s1_0 = (((w2_0 >> 17) | (w2_0 << 15)) ^ ((w2_0 >> 19) | (w2_0 << 13)) ^ (w2_0 >> 10)) & 4294967295 in
  let r0 = (rd64(b, wo - 128) + s0_0 + rd64(b, wo - 56) + s1_0) & 4294967295 in
  let w15_1 = rd64(b, wo - 112) in let w2_1 = rd64(b, wo - 8) in
  let s0_1 = (((w15_1 >> 7) | (w15_1 << 25)) ^ ((w15_1 >> 18) | (w15_1 << 14)) ^ (w15_1 >> 3)) & 4294967295 in
  let s1_1 = (((w2_1 >> 17) | (w2_1 << 15)) ^ ((w2_1 >> 19) | (w2_1 << 13)) ^ (w2_1 >> 10)) & 4294967295 in
  let r1 = (rd64(b, wo - 120) + s0_1 + rd64(b, wo - 48) + s1_1) & 4294967295 in
  let w15_2 = rd64(b, wo - 104) in
  let s0_2 = (((w15_2 >> 7) | (w15_2 << 25)) ^ ((w15_2 >> 18) | (w15_2 << 14)) ^ (w15_2 >> 3)) & 4294967295 in
  let s1_2 = (((r0 >> 17) | (r0 << 15)) ^ ((r0 >> 19) | (r0 << 13)) ^ (r0 >> 10)) & 4294967295 in
  let r2 = (rd64(b, wo - 112) + s0_2 + rd64(b, wo - 40) + s1_2) & 4294967295 in
  let w15_3 = rd64(b, wo - 96) in
  let s0_3 = (((w15_3 >> 7) | (w15_3 << 25)) ^ ((w15_3 >> 18) | (w15_3 << 14)) ^ (w15_3 >> 3)) & 4294967295 in
  let s1_3 = (((r1 >> 17) | (r1 << 15)) ^ ((r1 >> 19) | (r1 << 13)) ^ (r1 >> 10)) & 4294967295 in
  let r3 = (rd64(b, wo - 104) + s0_3 + rd64(b, wo - 32) + s1_3) & 4294967295 in
  let z = wr64(b, wo, r0) + wr64(b, wo + 8, r1) + wr64(b, wo + 16, r2) + wr64(b, wo + 24, r3) in
  b + (z & 0);

// 8x unrolled register-resident SHA-256 round (8 iterations instead of 16; cuts a..h memory traffic by 87.5%)
effect(mmap)
fn sha_round8(b:int, g:int) -> int =
  let i0 = g * 8 in
  let ko = 19000 + i0 * 8 in
  let wo = 512 + i0 * 8 in
  let a0 = rd64(b, 320) in let b0 = rd64(b, 328) in let c0 = rd64(b, 336) in let d0 = rd64(b, 344) in
  let e0 = rd64(b, 352) in let f0 = rd64(b, 360) in let g0 = rd64(b, 368) in let h0 = rd64(b, 376) in
  // Round 0
  let t1_0 = (h0 + ((((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) & 4294967295) + (((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) & 4294967295) + rd64(b, ko) + rd64(b, wo)) & 4294967295 in
  let a1 = (t1_0 + ((((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) & 4294967295) + (((a0 & b0) ^ (a0 & c0) ^ (b0 & c0)) & 4294967295)) & 4294967295 in
  let e1 = (d0 + t1_0) & 4294967295 in
  // Round 1
  let t1_1 = (g0 + ((((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) & 4294967295) + (((e1 & e0) ^ ((e1 ^ 4294967295) & f0)) & 4294967295) + rd64(b, ko + 8) + rd64(b, wo + 8)) & 4294967295 in
  let a2 = (t1_1 + ((((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) & 4294967295) + (((a1 & a0) ^ (a1 & b0) ^ (a0 & b0)) & 4294967295)) & 4294967295 in
  let e2 = (c0 + t1_1) & 4294967295 in
  // Round 2
  let t1_2 = (f0 + ((((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) & 4294967295) + (((e2 & e1) ^ ((e2 ^ 4294967295) & e0)) & 4294967295) + rd64(b, ko + 16) + rd64(b, wo + 16)) & 4294967295 in
  let a3 = (t1_2 + ((((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) & 4294967295) + (((a2 & a1) ^ (a2 & a0) ^ (a1 & a0)) & 4294967295)) & 4294967295 in
  let e3 = (b0 + t1_2) & 4294967295 in
  // Round 3
  let t1_3 = (e0 + ((((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) & 4294967295) + (((e3 & e2) ^ ((e3 ^ 4294967295) & e1)) & 4294967295) + rd64(b, ko + 24) + rd64(b, wo + 24)) & 4294967295 in
  let a4 = (t1_3 + ((((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) & 4294967295) + (((a3 & a2) ^ (a3 & a1) ^ (a2 & a1)) & 4294967295)) & 4294967295 in
  let e4 = (a0 + t1_3) & 4294967295 in
  // Round 4 (state: a4, a3, a2, a1, e4, e3, e2, e1)
  let t1_4 = (e1 + ((((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) & 4294967295) + (((e4 & e3) ^ ((e4 ^ 4294967295) & e2)) & 4294967295) + rd64(b, ko + 32) + rd64(b, wo + 32)) & 4294967295 in
  let a5 = (t1_4 + ((((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) & 4294967295) + (((a4 & a3) ^ (a4 & a2) ^ (a3 & a2)) & 4294967295)) & 4294967295 in
  let e5 = (a1 + t1_4) & 4294967295 in
  // Round 5 (state: a5, a4, a3, a2, e5, e4, e3, e2)
  let t1_5 = (e2 + ((((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) & 4294967295) + (((e5 & e4) ^ ((e5 ^ 4294967295) & e3)) & 4294967295) + rd64(b, ko + 40) + rd64(b, wo + 40)) & 4294967295 in
  let a6 = (t1_5 + ((((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) & 4294967295) + (((a5 & a4) ^ (a5 & a3) ^ (a4 & a3)) & 4294967295)) & 4294967295 in
  let e6 = (a2 + t1_5) & 4294967295 in
  // Round 6 (state: a6, a5, a4, a3, e6, e5, e4, e3)
  let t1_6 = (e3 + ((((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) & 4294967295) + (((e6 & e5) ^ ((e6 ^ 4294967295) & e4)) & 4294967295) + rd64(b, ko + 48) + rd64(b, wo + 48)) & 4294967295 in
  let a7 = (t1_6 + ((((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) & 4294967295) + (((a6 & a5) ^ (a6 & a4) ^ (a5 & a4)) & 4294967295)) & 4294967295 in
  let e7 = (a3 + t1_6) & 4294967295 in
  // Round 7 (state: a7, a6, a5, a4, e7, e6, e5, e4)
  let t1_7 = (e4 + ((((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) & 4294967295) + (((e7 & e6) ^ ((e7 ^ 4294967295) & e5)) & 4294967295) + rd64(b, ko + 56) + rd64(b, wo + 56)) & 4294967295 in
  let a8 = (t1_7 + ((((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) & 4294967295) + (((a7 & a6) ^ (a7 & a5) ^ (a6 & a5)) & 4294967295)) & 4294967295 in
  let e8 = (a4 + t1_7) & 4294967295 in
  let z = wr64(b, 376, e5) + wr64(b, 368, e6) + wr64(b, 360, e7) + wr64(b, 352, e8) +
          wr64(b, 344, a5) + wr64(b, 336, a6) + wr64(b, 328, a7) + wr64(b, 320, a8) in
  b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = iterate(sha_load_w4, 4, b) + (z0 & 0) in
  let b2 = iterate(sha_ext_w4, 12, b1) in
  let h0 = rd64(b2, 256) in let h1 = rd64(b2, 264) in let h2 = rd64(b2, 272) in let h3 = rd64(b2, 280) in
  let h4 = rd64(b2, 288) in let h5 = rd64(b2, 296) in let h6 = rd64(b2, 304) in let h7 = rd64(b2, 312) in
  let zc = wr64(b2, 320, h0) + wr64(b2, 328, h1) + wr64(b2, 336, h2) + wr64(b2, 344, h3) +
           wr64(b2, 352, h4) + wr64(b2, 360, h5) + wr64(b2, 368, h6) + wr64(b2, 376, h7) in
  let b4 = iterate(sha_round8, 8, b2) + (zc & 0) in
  let za = wr64(b4, 256, (h0 + rd64(b4, 320)) & 4294967295) +
           wr64(b4, 264, (h1 + rd64(b4, 328)) & 4294967295) +
           wr64(b4, 272, (h2 + rd64(b4, 336)) & 4294967295) +
           wr64(b4, 280, (h3 + rd64(b4, 344)) & 4294967295) +
           wr64(b4, 288, (h4 + rd64(b4, 352)) & 4294967295) +
           wr64(b4, 296, (h5 + rd64(b4, 360)) & 4294967295) +
           wr64(b4, 304, (h6 + rd64(b4, 368)) & 4294967295) +
           wr64(b4, 312, (h7 + rd64(b4, 376)) & 4294967295) in
  b4 + (za & 0);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 168) + i, 0) in
  b + (z & 0);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, rd64(b, 176) + (i << 6));

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let z = buf_set_byte(b, 1024 + i, buf_byte(b, rd64(b, 176) + i)) in
  b + (z & 0);

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = rd64(b, 256 + (i << 3)) in
  let p = rd64(b, 160) + (i << 3) in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  b + (z & 0);

effect(mmap)
fn sha_emit_raw(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1728 + i * 4 in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) +
    buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) +
    buf_set_byte(b, p + 3, w & 255) in
  b + (z & 0);

effect(mmap)
fn sha256_core_at(b:int, src:int, slen:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) in
  let nblk = slen >> 6 in
  let rem = slen & 63 in
  let b1 = (z0 & 0) + (nblk > 0 ? iterate(sha_full_blk_step, nblk, b) : b) in
  let zt = wr64(b1, 176, src + (nblk << 6)) in
  let z0b = wr64(b1, 1024, 0) + wr64(b1, 1032, 0) + wr64(b1, 1040, 0) + wr64(b1, 1048, 0) +
            wr64(b1, 1056, 0) + wr64(b1, 1064, 0) + wr64(b1, 1072, 0) + wr64(b1, 1080, 0) in
  let b2 = (rem > 0 ? copy_bytes(b1 + ((zt + z0b) & 0), 1024, src + (nblk << 6), rem) : (b1 + ((zt + z0b) & 0))) in
  let bp = rem + 1 in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) in
  let b3 = b2 + (z1 & 0) in
  let b4 = bp > 56 ?
    (let bc = sha_compress(b3, 1024) in
     let zc = wr64(bc, 1024, 0) + wr64(bc, 1032, 0) + wr64(bc, 1040, 0) + wr64(bc, 1048, 0) +
              wr64(bc, 1056, 0) + wr64(bc, 1064, 0) + wr64(bc, 1072, 0) in
     bc + (zc & 0)) : b3 in
  let bits = slen << 3 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  (z2 & 0) + (sha_compress(b4, 1024));

effect(mmap)
fn sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let z0 = wr64(b1, 160, dst_hex) in
  let b2 = iterate(sha_emit_hex, 8, b1) + (z0 & 0) in
  (buf_set_byte(b2, dst_hex + 64, 0) & 0) + (b2);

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
  b + (z & 0);

effect(mmap)
fn hex_encode32(b:int, src_raw:int, dst_hex:int) -> int =
  let z = wr64(b, 88, src_raw) + wr64(b, 96, dst_hex) in
  let b1 = iterate(hex_encode32_step, 32, b) + (z & 0) in
  (buf_set_byte(b1, dst_hex + 64, 0) & 0) + (b1);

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

// Fast store-prefixed path builders using cached store len at slot 3592
effect(mmap)
fn build_store_dir(b:int, dst:int, sub_off:int, sub_len:int, shard_off:int) -> int =
  let sl = rd64(b, 3592) in
  let n = sl > 0 ? sl : slen_at(b, 8192, 512) in
  let b1 = copy_bytes(b, dst, 8192, n) in
  let z1 = buf_set_byte(b1, dst + n, 47) in
  let b2 = copy_bytes(b1 + (z1 & 0), dst + n + 1, sub_off, sub_len) in
  let p = n + 1 + sub_len in
  let z2 = buf_set_byte(b2, dst + p, 47) +
           buf_set_byte(b2, dst + p + 1, buf_byte(b2, shard_off)) +
           buf_set_byte(b2, dst + p + 2, buf_byte(b2, shard_off + 1)) +
           buf_set_byte(b2, dst + p + 3, 0) in
  b2 + (z2 & 0);

effect(mmap)
fn build_store_file(b:int, dst:int, sub_off:int, sub_len:int, shard_off:int, sha_off:int, suf_off:int, suf_len:int) -> int =
  let sl = rd64(b, 3592) in
  let n = sl > 0 ? sl : slen_at(b, 8192, 512) in
  let b1 = copy_bytes(b, dst, 8192, n) in
  let z1 = buf_set_byte(b1, dst + n, 47) in
  let b2 = copy_bytes(b1 + (z1 & 0), dst + n + 1, sub_off, sub_len) in
  let p = n + 1 + sub_len in
  let z2 = buf_set_byte(b2, dst + p, 47) +
           buf_set_byte(b2, dst + p + 1, buf_byte(b2, shard_off)) +
           buf_set_byte(b2, dst + p + 2, buf_byte(b2, shard_off + 1)) +
           buf_set_byte(b2, dst + p + 3, 47) in
  let b3 = copy_bytes(b2 + (z2 & 0), dst + p + 4, sha_off, 64) in
  let b4 = copy_bytes(b3, dst + p + 68, suf_off, suf_len) in
  let z3 = buf_set_byte(b4, dst + p + 68 + suf_len, 0) in
  b4 + (z3 & 0);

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
  let pid = sys_getpid() in
  let p2 = buf_append_i64(b, 12160, p1, pid) in
  let u0 = p2 >= 0 ? sys_unlink(b + 12160) : -1 in
  let fd = sys_openat(-100, b + 12160, 655553, 384) in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   wr < 0 ?
     (let c1 = sys_close(fd) in let u1 = sys_unlink(b + 12160) in -1) :
     (let fs = sys_fsync(fd) in
      let c2 = sys_close(fd) in
      let rn = sys_rename(b + 12160, b + final_off) in
      rn < 0 ?
        (let u2 = sys_unlink(b + 12160) in -1) :
        (do_dir != 0 ? (let b1 = fsync_dir(b, dir_off) in (b1 >= 0 ? 0 : 0)) : 0)));

// Fast atomic temp-file + rename for group-commit / persistent serve mode
// Uses P_TMP at 12160; when do_sync==0 skips per-tx fsync & dir fsync (fsync deferred to dag-commit)
effect(mmap, openat, write, fsync, unlink, close)
fn write_obj_excl(b:int, final_off:int, data_off:int, len:int, do_sync:int, allow_exist:int) -> int =
  let fd = sys_openat(-100, b + final_off, 655553, 384) in
  fd == -17 ? (allow_exist != 0 ? 0 : 3) :
  (fd < 0 ? -1 :
   (let wr = write_all(b, fd, data_off, len) in
    wr < 0 ?
      (let c1 = sys_close(fd) in let u1 = sys_unlink(b + final_off) in -1) :
      (let fs = do_sync != 0 ? sys_fsync(fd) : 0 in
       let c2 = sys_close(fd) in
       (fs + c2) >= -4096 ? 0 : 0)));

effect(mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close)
fn write_file_atomic_fast(b:int, dir_off:int, final_off:int, data_off:int, len:int, do_sync:int) -> int =
  let p0 = buf_app_cstr(b, 12160, 0, final_off, 500) in
  let p1 = buf_app_bytes(b, 12160, p0, 16392, 5, 500) in
  let cpid = rd64(b, 3600) in
  let pid = cpid > 0 ? cpid : sys_getpid() in
  let p2 = buf_append_i64(b, 12160, p1, pid) in
  let fd0 = p2 >= 0 ? sys_openat(-100, b + 12160, 655553, 384) : -1 in
  let fd = (fd0 >= 0 || p2 < 0) ? fd0 :
    (let u0 = sys_unlink(b + 12160) in
     u0 >= -4096 ? sys_openat(-100, b + 12160, 655553, 384) : -1) in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   wr < 0 ?
     (let c1 = sys_close(fd) in let u1 = sys_unlink(b + 12160) in -1) :
     (let fs = do_sync != 0 ? sys_fsync(fd) : 0 in
      let c2 = sys_close(fd) in
      let rn = sys_rename(b + 12160, b + final_off) in
      rn < 0 ?
        (let u2 = sys_unlink(b + 12160) in -1) :
        (do_sync != 0 ? (let b1 = fsync_dir(b, dir_off) in (b1 >= 0 ? 0 : 0)) : 0)));


// read_small_file(b, path_off, dst_off, cap) -> returns size >= 0 on success, -1 IO/missing
// Flat openat -> read -> stash -> close (no fstat, no nested ternary close before read_all)
effect(mmap, openat, read, close)
fn read_small_file(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = openat_ro_nf(b, path_off) in
  fd < 0 ? -1 :
  (let nr = sys_read(fd, b + dst_off, cap) in
   let z = wr64(b, 3056, nr) in
   let c0 = sys_close(fd) in
   (let r = rd64(b, 3056) in r < 0 ? -1 : r));

// read_ref_fast(b, path_off, dst_off, cap) -> single openat+read+close (no fstat syscall, zero FD leak)
effect(mmap, openat, read, close)
fn read_ref_fast(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = openat_ro_nf(b, path_off) in
  fd < 0 ? -1 :
  (let nr = sys_read(fd, b + dst_off, cap) in
   let z = wr64(b, 3056, nr) in
   let c0 = sys_close(fd) in
   (let r = rd64(b, 3056) in r <= 0 ? -1 : r));

// Parse non-negative decimal i64 from b[base+pos..end); returns -1 if empty/non-digit
// Scalar slots: 3008=base, 3016=pos, 3024=end, 3032=acc, 3040=out_sz, 3048=digits
effect(mmap)
fn parse_dec_step(b:int, _i:int) -> int =
  let pos = rd64(b, 3016) in
  let end = rd64(b, 3024) in
  pos >= end ? b :
  (let c = buf_byte(b, rd64(b, 3008) + pos) in
   (c >= 48 && c <= 57) ?
     (let acc = rd64(b, 3032) * 10 + (c - 48) in
      let z = wr64(b, 3032, acc) + wr64(b, 3016, pos + 1) + wr64(b, 3048, rd64(b, 3048) + 1) in
      (z & 0) + b) :
     ((wr64(b, 3016, end) & 0) + b));

effect(mmap)
fn parse_dec_at(b:int, base:int, pos:int, end:int) -> int =
  let z = wr64(b, 3008, base) + wr64(b, 3016, pos) + wr64(b, 3024, end) + wr64(b, 3032, 0) + wr64(b, 3048, 0) in
  let b1 = iterate(parse_dec_step, 20, b) + (z & 0) in
  rd64(b1, 3048) > 0 ? rd64(b1, 3032) : -1;

// read_ref_record(b, ref_path_off, sha_out, name_out, sig_out) -> 0 ok, -1 err
// Uses P_REF_IN at 14352 (cap 1023)
effect(mmap, openat, fstat, getdents64, read, close)
fn read_ref_record(b:int, ref_path:int, sha_out:int, name_out:int, sig_out:int) -> int =
  let z0 = buf_set_byte(b, sha_out, 0) + buf_set_byte(b, name_out, 0) + buf_set_byte(b, sig_out, 0) in
  let sz = read_ref_fast(b, ref_path, 14352, 1022) in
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
    let q3 = (p3 < sz && buf_byte(b3, 14352 + p3) == 9) ? (p3 + 1) : -1 in
    let csz = q3 >= 0 ? parse_dec_at(b3, 14352, q3, sz) : -1 in
    let z5 = wr64(b3, 3040, csz) in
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
fn find_ch_step(b:int, i:int) -> int =
  let stop = rd64(b, 2064) in
  let pos = rd64(b, 2072) in
  let ch = rd64(b, 2080) in
  let base = rd64(b, 2048) in
  let z = (stop != 0) ? 0 :
    (buf_byte(b, base + pos + i) == ch ? (wr64(b, 2072, pos + i) + wr64(b, 2064, 1)) : 0) in
  b + (z & 0);

effect(mmap)
fn find_ch(b:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let z = wr64(b, 2048, base) + wr64(b, 2056, end) + wr64(b, 2064, 0) + wr64(b, 2072, pos) + wr64(b, 2080, ch) in
   let b1 = iterate(find_ch_step, end - pos, b) + (z & 0) in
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
  let cpid = rd64(b, 3600) in
  let pid = cpid > 0 ? cpid : sys_getpid() in
  let pl0 = buf_append_i64(b, 15888, 0, pid) in
  let pl1 = buf_app_u8(b, 15888, pl0, 10, 60) in
  let fd0 = sys_openat(-100, b + lease_path, 655553, 384) in
  fd0 >= 0 ?
    (let w = write_all(b, fd0, 15888, pl1) in
     let c = sys_close(fd0) in 0) :
  (fd0 != -17 ? -1 :
   (let z = wr64(b, 2088, lease_path) + wr64(b, 2096, 0) + wr64(b, 2104, pl1) in
    let b1 = iterate(lease_step, 128, b) + (z & 0) in
    rd64(b1, 2096) == 1 ? 0 : -1));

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
  let active = (found == 0 && pos < blen) ? 1 : 0 in
  let le0 = active == 0 ? pos : find_nl(b, boff, pos, blen) in
  let npos = (le0 < blen && buf_byte(b, boff + le0) == 10) ? (le0 + 1) : le0 in
  let need_tl = (active != 0 && pos < le0 && (buf_byte(b, boff + pos) == 32 || buf_byte(b, boff + pos) == 9)) ? 1 : 0 in
  let z0 = active == 0 ? 0 : (wr64(b, 2152, pos) + wr64(b, 2160, le0) + wr64(b, 2064, 0)) in
  let b1 = (need_tl != 0 ? iterate(trim_l_step, le0 - pos + 1, b) : b) + (z0 & 0) in
  let ls0 = rd64(b1, 2152) in
  let le1 = rd64(b1, 2160) in
  let need_tr = (active != 0 && le1 > ls0 && (let rc0 = buf_byte(b1, boff + le1 - 1) in rc0 == 32 || rc0 == 9 || rc0 == 13)) ? 1 : 0 in
  let z1 = need_tr == 0 ? 0 : wr64(b1, 2064, 0) in
  let b2 = (z1 & 0) + (need_tr != 0 ? iterate(trim_r_step, le1 - ls0 + 1, b1) : b1) in
  let ls = rd64(b2, 2152) in
  let le = rd64(b2, 2160) in
  let is_ok = (active != 0 && ls < le && (le - ls < 2 || buf_byte(b2, boff + ls) != 47 || buf_byte(b2, boff + ls + 1) != 47)) ? 1 : 0 in
  let reuse = rd64(b2, 2168) in
  let b3 = is_ok != 0 ?
    ((reuse != 0 && ls == 0 && le == blen) ? copy_bytes(b2, rd64(b2, 2144), reuse, 65) :
     sha256_hex_at(b2, boff + ls, le - ls, rd64(b2, 2144))) : b2 in
  let z2 = is_ok != 0 ? (wr64(b3, 2120, 1) + wr64(b3, 2112, npos)) : (active != 0 ? wr64(b3, 2112, npos) : 0) in
  b3 + (z2 & 0);

effect(mmap)
fn compute_sig_sha(b:int, body_off:int, body_len:int, sig_out:int) -> int =
  let z0 = wr64(b, 2112, 0) + wr64(b, 2120, 0) + wr64(b, 2128, body_off) + wr64(b, 2136, body_len) + wr64(b, 2144, sig_out) + wr64(b, 2168, 0) in
  let b1 = sig_scan_step(b + (z0 & 0), 0) in
  (rd64(b1, 2120) != 0 || rd64(b1, 2112) >= body_len) ?
    (rd64(b1, 2120) != 0 ? b1 : sha256_hex_at(b1, body_off, body_len, sig_out)) :
    (let b2 = iterate(sig_scan_step, 7, b1) in
     (rd64(b2, 2120) != 0 || rd64(b2, 2112) >= body_len) ?
       (rd64(b2, 2120) != 0 ? b2 : sha256_hex_at(b2, body_off, body_len, sig_out)) :
       (let b3 = iterate(sig_scan_step, 4088, b2) in
        rd64(b3, 2120) != 0 ? b3 : sha256_hex_at(b3, body_off, body_len, sig_out)));

effect(mmap)
fn compute_sig_sha_reuse(b:int, body_off:int, body_len:int, body_sha_off:int, sig_out:int) -> int =
  let z0 = wr64(b, 2112, 0) + wr64(b, 2120, 0) + wr64(b, 2128, body_off) + wr64(b, 2136, body_len) + wr64(b, 2144, sig_out) + wr64(b, 2168, body_sha_off) in
  let b1 = sig_scan_step(b + (z0 & 0), 0) in
  (rd64(b1, 2120) != 0 || rd64(b1, 2112) >= body_len) ?
    (rd64(b1, 2120) != 0 ? b1 : copy_bytes(b1, sig_out, body_sha_off, 65)) :
    (let b2 = iterate(sig_scan_step, 7, b1) in
     (rd64(b2, 2120) != 0 || rd64(b2, 2112) >= body_len) ?
       (rd64(b2, 2120) != 0 ? b2 : copy_bytes(b2, sig_out, body_sha_off, 65)) :
       (let b3 = iterate(sig_scan_step, 4088, b2) in
        rd64(b3, 2120) != 0 ? b3 : copy_bytes(b3, sig_out, body_sha_off, 65)));

// make_shard2(b, dst, sha_off) -> writes sha[0..1], 0
effect(mmap)
fn make_shard2(b:int, dst:int, sha_off:int) -> int =
  let z = buf_set_byte(b, dst, buf_byte(b, sha_off)) +
          buf_set_byte(b, dst + 1, buf_byte(b, sha_off + 1)) +
          buf_set_byte(b, dst + 2, 0) in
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

fn lsha_find_step(b:int, i:int) -> int =
  let found = rd64(b, 2200) in
  let z = found != 0 ? 0 :
    (let t = rd64(b, 2192) in
     let e = 7864320 + i * 72 in
     (buf_byte(b, e) == buf_byte(b, t) && memeq_at(b, e, t, 64) != 0) ? wr64(b, 2200, 1) : 0) in
  b + (z & 0);

effect(mmap)
fn live_sha_contains(b:int, sha_off:int) -> int =
  let cnt = rd64(b, 2184) in
  cnt <= 0 ? 0 :
  (let z = wr64(b, 2192, sha_off) + wr64(b, 2200, 0) in
   let b1 = iterate(lsha_find_step, cnt, b) + (z & 0) in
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
     1)));

// ---- Directory walker helpers (G_DIR1 at 32768, G_DIR2 at 49152, 16 KiB each) ----
// Dirent64: d_ino(8), d_off(8), d_reclen(2), d_type(1), d_name(var) -> name at +19

// collect_refs(b, store_off) -> 0 ok, -1 open err, -2 overflow
// Scalar slots: 2208=rfd, 2216=n1, 2224=pos1, 2232=sfd, 2240=n2, 2248=pos2, 2256=stop1, 2264=stop2, 2272=err
effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0) ?
     (let cnt = rd64(b, 2176) in
      cnt >= 4096 ? (wr64(b, 2272, -2) + ((wr64(b, 2264, 1) & 0) + b)) :
      (let b1 = build_path4(b, 10112, 11136, name_off, 0, 0) in
       let ent = 6553600 + cnt * 320 in
       let rc = read_ref_record(b1, 10112, ent, ent + 144, ent + 72) in
       let z_sz = rc == 0 ? wr64(b1, ent + 304, rd64(b1, 3040)) : 0 in
       let z1 = rc == 0 ? wr64(b1, 2176, cnt + 1) : 0 in
       b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_loop(b:int, _k:int) -> int =
  (rd64(b, 2272) != 0 || rd64(b, 2264) != 0) ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((wr64(b, 2264, 1) & 0) + b) :
   (let z0 = wr64(b, 2240, n2) in
    let z1 = wr64(b, 2248, 0) in
    let z2 = wr64(b, 2264, 0) in
    let b1 = (z0 >= 0 && z1 >= 0 && z2 >= 0) ? iterate(cref_inner_entry, 512, b) : b in
    b1));

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2272) != 0) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2264, 0) in
       let b2 = iterate(cref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_loop(b:int, _k:int) -> int =
  (rd64(b, 2272) != 0) ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z0 = wr64(b, 2216, n1) in
    let z1 = wr64(b, 2224, 0) in
    let z2 = wr64(b, 2256, 0) in
    let b1 = (z0 >= 0 && z1 >= 0 && z2 >= 0) ? iterate(cref_outer_entry, 512, b) : b in
    b1));

effect(mmap, openat, fstat, getdents64, read, close)
fn collect_refs(b:int, store:int) -> int =
  let z0 = wr64(b, 2176, 0) + wr64(b, 2272, 0) in
  let b1 = (z0 & 0) + (build_path4(b, 10624, store, 16406, 0, 0)) in
  let rfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  rfd < 0 ? -1 :
  (let z1 = wr64(b1, 2208, rfd) in
   let b2 = iterate(cref_outer_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(rfd) in
   rd64(b2, 2272));

// Fast Comb Sort on 8-byte indices (swap-only permutation, zero duplicates, O(N log N) typical)
// Array: IDX_A=4718592 (32 KiB), REFS_TMP=4784128 (1.3 MiB, in G_BUNDLE)
// Slots: 2280=gap, 2288=swapped, 2296=done
effect(mmap)
fn cs_init_step(b:int, k:int) -> int =
  let z = wr64(b, 4718592 + k * 8, k) in
  b;

fn name_prefix7(b:int, a:int) -> int =
  (buf_byte(b, a) << 48) | (buf_byte(b, a + 1) << 40) | (buf_byte(b, a + 2) << 32) |
  (buf_byte(b, a + 3) << 24) | (buf_byte(b, a + 4) << 16) | (buf_byte(b, a + 5) << 8) |
  buf_byte(b, a + 6);

effect(mmap)
fn cs_pair_step(b:int, k:int) -> int =
  let gap = rd64(b, 2280) in
  let ia = rd64(b, 4718592 + k * 8) in
  let ib = rd64(b, 4718592 + (k + gap) * 8) in
  let sa = 6553600 + ia * 320 + 144 in
  let sb = 6553600 + ib * 320 + 144 in
  let pa = name_prefix7(b, sa) in
  let pb = name_prefix7(b, sb) in
  let pa2 = pa == pb ? name_prefix7(b, sa + 7) : 0 in
  let pb2 = pa == pb ? name_prefix7(b, sb + 7) : 0 in
  let cmp = pa != pb ? (pa - pb) : (pa2 != pb2 ? (pa2 - pb2) : scmp_at(b, sa + 14, sb + 14, 146)) in
  cmp > 0 ?
    (let z1 = wr64(b, 4718592 + k * 8, ib) in
     let z2 = wr64(b, 4718592 + (k + gap) * 8, ia) in
     let z3 = wr64(b, 2288, 1) in
     b) : b;

effect(mmap)
fn cs_pass_step(b:int, _p:int) -> int =
  let done = rd64(b, 2296) in
  done != 0 ? b :
  (let g0 = rd64(b, 2280) in
   let g1 = (g0 * 10) / 13 in
   let gap = g1 < 1 ? 1 : g1 in
   let cnt = rd64(b, 2176) in
   let z1 = wr64(b, 2280, gap) in
   let z2 = wr64(b, 2288, 0) in
   let n = cnt - gap in
   let b1 = n > 0 ? iterate(cs_pair_step, n, b) : b in
   (gap == 1 && rd64(b1, 2288) == 0) ?
     (let z3 = wr64(b1, 2296, 1) in b1) : b1);

effect(mmap)
fn copy320_q_step(b:int, q:int) -> int =
  let v = rd64(b, rd64(b, 88) + q * 8) in
  let z = wr64(b, rd64(b, 96) + q * 8, v) in
  b;

effect(mmap)
fn copy320_fast(b:int, dst:int, src:int) -> int =
  let z1 = wr64(b, 96, dst) in
  let z2 = wr64(b, 88, src) in
  iterate(copy320_q_step, 40, b);

effect(mmap)
fn cs_gather_step(b:int, k:int) -> int =
  let orig = rd64(b, 4718592 + k * 8) in
  copy320_fast(b, 4784128 + k * 320, 6553600 + orig * 320);

effect(mmap)
fn cs_copy_back(b:int, k:int) -> int =
  copy320_fast(b, 6553600 + k * 320, 4784128 + k * 320);

effect(mmap)
fn sort_refs_by_name(b:int) -> int =
  let cnt = rd64(b, 2176) in
  cnt <= 1 ? b :
  (let b0 = iterate(cs_init_step, cnt, b) in
   let z1 = wr64(b0, 2280, cnt) in
   let z2 = wr64(b0, 2288, 1) in
   let z3 = wr64(b0, 2296, 0) in
   let b1 = iterate(cs_pass_step, 48, b0) in
   let b2 = iterate(cs_gather_step, cnt, b1) in
   iterate(cs_copy_back, cnt, b2));

// count_suffix_files(b, root_sub, suf_off, emit_refs, json_mode) -> total count

effect(mmap)
fn init_pool_0(b:int) -> int =
  let z = buf_set_byte(b, 16384, 71) + buf_set_byte(b, 16385, 83) + buf_set_byte(b, 16386, 95) + buf_set_byte(b, 16387, 69) + buf_set_byte(b, 16388, 82) + buf_set_byte(b, 16389, 82) + buf_set_byte(b, 16390, 124) + buf_set_byte(b, 16392, 46) + buf_set_byte(b, 16393, 116) + buf_set_byte(b, 16394, 109) + buf_set_byte(b, 16395, 112) + buf_set_byte(b, 16396, 46) + buf_set_byte(b, 16398, 111) + buf_set_byte(b, 16399, 98) + buf_set_byte(b, 16400, 106) + buf_set_byte(b, 16401, 101) + buf_set_byte(b, 16402, 99) + buf_set_byte(b, 16403, 116) + buf_set_byte(b, 16404, 115) + buf_set_byte(b, 16406, 114) + buf_set_byte(b, 16407, 101) + buf_set_byte(b, 16408, 102) + buf_set_byte(b, 16409, 115) + buf_set_byte(b, 16411, 108) + buf_set_byte(b, 16412, 101) + buf_set_byte(b, 16413, 97) + buf_set_byte(b, 16414, 115) + buf_set_byte(b, 16415, 101) + buf_set_byte(b, 16416, 115) + buf_set_byte(b, 16418, 115) + buf_set_byte(b, 16419, 110) + buf_set_byte(b, 16420, 97) + buf_set_byte(b, 16421, 112) + buf_set_byte(b, 16422, 115) + buf_set_byte(b, 16423, 104) + buf_set_byte(b, 16424, 111) + buf_set_byte(b, 16425, 116) + buf_set_byte(b, 16426, 115) + buf_set_byte(b, 16551, 46) + buf_set_byte(b, 16552, 114) + buf_set_byte(b, 16553, 101) + buf_set_byte(b, 16554, 102) + buf_set_byte(b, 16600, 105) + buf_set_byte(b, 16601, 110) + buf_set_byte(b, 16602, 105) + buf_set_byte(b, 16603, 116) + buf_set_byte(b, 16605, 99) + buf_set_byte(b, 16606, 97) + buf_set_byte(b, 16607, 115) + buf_set_byte(b, 16608, 45) + buf_set_byte(b, 16609, 112) + buf_set_byte(b, 16610, 117) + buf_set_byte(b, 16611, 116) + buf_set_byte(b, 16613, 100) + buf_set_byte(b, 16614, 105) + buf_set_byte(b, 16615, 102) + buf_set_byte(b, 16616, 102) + buf_set_byte(b, 16618, 100) + buf_set_byte(b, 16619, 97) + buf_set_byte(b, 16620, 103) + buf_set_byte(b, 16621, 45) + buf_set_byte(b, 16622, 99) + buf_set_byte(b, 16623, 111) + buf_set_byte(b, 16624, 109) in
  b + (z & 0);

effect(mmap)
fn init_pool_1(b:int) -> int =
