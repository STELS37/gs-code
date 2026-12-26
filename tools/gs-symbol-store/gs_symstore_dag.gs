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
  let z = buf_u64(b, 72) != 0 ? 0 :
    (buf_byte(b, buf_u64(b, 88) + i) == 0 ? (buf_set_u64(b, 72, 1) & 0) : (buf_set_u64(b, 112, i + 1) & 0)) in
  b + (z & 0);

effect(mmap)
fn slen_q_step(b:int, i:int) -> int =
  buf_u64(b, 72) != 0 ? b :
  (let w = buf_u64(b, buf_u64(b, 88) + (i << 3)) in
   let m = (w - 72340172838076673) & (w ^ -1) & -9187201950435737472 in
   m != 0 ? (b + ((buf_set_u64(b, 72, 1) + buf_set_u64(b, 112, i << 3)) & 0)) :
            (b + (buf_set_u64(b, 112, (i + 1) << 3) & 0)));

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let nq = cap >> 3 in
  nq > 0 ?
    (let z0 = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, off) + buf_set_u64(b, 112, 0) in
     let b1 = iterate(slen_q_step, nq, b) + (z0 & 0) in
     let base = buf_u64(b1, 112) in
     let rem = cap - base in
     rem <= 0 ? base :
     (let t = rem < 8 ? rem : 8 in
      let z1 = buf_set_u64(b1, 72, 0) + buf_set_u64(b1, 88, off + base) + buf_set_u64(b1, 112, 0) in
      let b2 = iterate(slen_step, t, b1) + (z1 & 0) in
      base + buf_u64(b2, 112))) :
    (let z1 = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, off) + buf_set_u64(b, 112, 0) in
     let b1 = (cap > 0 ? iterate(slen_step, cap, b) : b) + (z1 & 0) in
     buf_u64(b1, 112));

effect(mmap)
fn copy_bytes_4(b:int, i:int) -> int =
  let o = i << 2 in
  let d = buf_u64(b, 96) + o in
  let s = buf_u64(b, 88) + o in
  let z = buf_set_byte(b, d, buf_byte(b, s)) +
          buf_set_byte(b, d + 1, buf_byte(b, s + 1)) +
          buf_set_byte(b, d + 2, buf_byte(b, s + 2)) +
          buf_set_byte(b, d + 3, buf_byte(b, s + 3)) in
  b + (z & 0);

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, buf_u64(b, 96) + i, buf_byte(b, buf_u64(b, 88) + i)) in
  b + (z & 0);

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b :
  (dst > src && dst < src + n) ?
    (let z = (buf_set_u64(b, 96, dst) & 0) + (buf_set_u64(b, 88, src) & 0) in
     (z & 0) + iterate(copy_bytes_step, n, b)) :
    (buf_copy(b + dst, b + src, n) != 0 ? b : b);

effect(mmap)
fn scopy_step(b:int, i:int) -> int =
  let src = buf_u64(b, 88) in
  let dst = buf_u64(b, 96) in
  let z = buf_u64(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? ((buf_set_u64(b, 72, 1) & 0) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + (buf_set_u64(b, 80, i + 1) & 0))) in
  b + (z & 0);

effect(mmap)
fn scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = buf_set_u64(b, 72, 0) + buf_set_u64(b, 80, 0) + buf_set_u64(b, 88, src) + buf_set_u64(b, 96, dst) in
  let b1 = iterate(scopy_step, cap - 1, b) + (z & 0) in
  let len = buf_u64(b1, 80) in
  (buf_set_byte(b1, dst + len, 0) & 0) + (b1);

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let z = buf_u64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, buf_u64(b, 88) + i) in
     let cb = buf_byte(b, buf_u64(b, 96) + i) in
     ca != cb ? (buf_set_u64(b, 104, 0) + buf_set_u64(b, 72, 1)) :
                (ca == 0 ? (buf_set_u64(b, 104, 1) + buf_set_u64(b, 72, 1)) : 0)) in
  b + (z & 0);

effect(mmap)
fn seq_q_step(b:int, i:int) -> int =
  buf_u64(b, 72) != 0 ? b :
  (let o = i << 3 in
   let wa = buf_u64(b, buf_u64(b, 88) + o) in
   let wb = buf_u64(b, buf_u64(b, 96) + o) in
   let m = (wa - 72340172838076673) & (wa ^ -1) & -9187201950435737472 in
   wa != wb ?
     (m != 0 ? (b + ((buf_set_u64(b, 72, 1) + buf_set_u64(b, 104, 2) + buf_set_u64(b, 112, o)) & 0)) :
               (b + ((buf_set_u64(b, 72, 1) + buf_set_u64(b, 104, 0)) & 0))) :
     (m != 0 ? (b + ((buf_set_u64(b, 72, 1) + buf_set_u64(b, 104, 1)) & 0)) :
               (b + (buf_set_u64(b, 112, o + 8) & 0))));

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let nq = cap >> 3 in
  nq > 0 ?
    (let z0 = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, a) + buf_set_u64(b, 96, bb) + buf_set_u64(b, 104, 0) + buf_set_u64(b, 112, 0) in
     let b1 = iterate(seq_q_step, nq, b) + (z0 & 0) in
     let st = buf_u64(b1, 104) in
     (st == 1) ? 1 :
     (buf_u64(b1, 72) != 0 && st == 0) ? 0 :
     (let base = buf_u64(b1, 112) in
      let rem = cap - base in
      rem <= 0 ? 0 :
      (let z1 = buf_set_u64(b1, 72, 0) + buf_set_u64(b1, 88, a + base) + buf_set_u64(b1, 96, bb + base) + buf_set_u64(b1, 104, 0) in
       let b2 = iterate(seq_step, rem < 8 ? rem : 8, b1) + (z1 & 0) in
       buf_u64(b2, 104)))) :
    (let z1 = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, a) + buf_set_u64(b, 96, bb) + buf_set_u64(b, 104, 0) in
     let b1 = (cap > 0 ? iterate(seq_step, cap, b) : b) + (z1 & 0) in
     buf_u64(b1, 104));

effect(mmap)
fn memeq_step(b:int, i:int) -> int =
  let z = buf_u64(b, 104) == 0 ? 0 :
    (buf_byte(b, buf_u64(b, 88) + i) != buf_byte(b, buf_u64(b, 96) + i) ? buf_set_u64(b, 104, 0) : 0) in
  b + (z & 0);

effect(mmap)
fn memeq_q_step(b:int, q:int) -> int =
  buf_u64(b, 104) == 0 ? b :
  (buf_u64(b, buf_u64(b, 88) + (q << 3)) != buf_u64(b, buf_u64(b, 96) + (q << 3)) ?
    (((buf_set_u64(b, 104, 0) & 0) & 0) + b) : b);

effect(mmap)
fn memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let q = n >> 3 in
  let rem = n & 7 in
  let z = buf_set_u64(b, 88, a) + buf_set_u64(b, 96, bb) + buf_set_u64(b, 104, 1) in
  let b1 = (z & 0) + (q > 0 ? iterate(memeq_q_step, q, b) : b) in
  let ok = buf_u64(b1, 104) in
  (ok == 0 || rem <= 0) ? ok :
  (let z2 = buf_set_u64(b1, 88, a + (q << 3)) + buf_set_u64(b1, 96, bb + (q << 3)) in
   let b2 = iterate(memeq_step, rem, b1) + (z2 & 0) in
   buf_u64(b2, 104));

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let z = buf_u64(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, buf_u64(b, 88) + i) in
     let cb = buf_byte(b, buf_u64(b, 96) + i) in
     ca != cb ? (buf_set_u64(b, 104, ca - cb) + buf_set_u64(b, 72, 1)) :
                (ca == 0 ? (buf_set_u64(b, 104, 0) + buf_set_u64(b, 72, 1)) : 0)) in
  b + (z & 0);

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = buf_set_u64(b, 72, 0) + buf_set_u64(b, 88, a) + buf_set_u64(b, 96, bb) + buf_set_u64(b, 104, 0) in
  let b1 = iterate(scmp_step, cap, b) + (z & 0) in
  buf_u64(b1, 104);

fn is_hex_ch(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn is_hex64_step(b:int, i:int) -> int =
  let z = buf_u64(b, 104) == 0 ? 0 :
    (is_hex_ch(buf_byte(b, buf_u64(b, 88) + i)) == 0 ? (buf_set_u64(b, 104, 0) & 0) : 0) in
  b + (z & 0);

effect(mmap)
fn is_hex64_at(b:int, off:int, len:int) -> int =
  len != 64 ? 0 :
  (let z = (buf_set_u64(b, 88, off) & 0) + (buf_set_u64(b, 104, 1) & 0) in
   let b1 = iterate(is_hex64_step, 64, b) + (z & 0) in
   buf_u64(b1, 104));

effect(mmap)
fn ends_with_at(b:int, s_off:int, suf_off:int) -> int =
  let ls = slen_at(b, s_off, 512) in
  let lf = slen_at(b, suf_off, 64) in
  lf > ls ? 0 : memeq_at(b, s_off + ls - lf, suf_off, lf);

// Zero-fill n bytes
effect(mmap)
fn zero_q_step(b:int, i:int) -> int =
  (buf_set_u64(b, buf_u64(b, 96) + (i << 3), 0) & 0) + b;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  (buf_set_byte(b, buf_u64(b, 96) + i, 0) & 0) + b;

effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b :
  (let nq = n >> 3 in
   let rem = n & 7 in
   let z = (buf_set_u64(b, 96, dst) & 0) in
   let b1 = (z & 0) + (nq > 0 ? iterate(zero_q_step, nq, b) : b) in
   rem > 0 ?
     (let z2 = (buf_set_u64(b1, 96, dst + (nq << 3)) & 0) in
      (z2 & 0) + iterate(zero_step, rem, b1)) : b1);

// ---- CLI argv helper ----
effect(mmap)
fn copy_argv_step_at(b:int, j:int, base:int) -> int =
  buf_u64(b, 72) != 0 ? b :
  (let k = base + j in
   let c = cli_argv_byte(buf_u64(b, 2024), k) in
   let dst = buf_u64(b, 96) in
   let z = (c < 0 || c == 0 ? ((buf_set_u64(b, 72, 1) & 0) + buf_set_byte(b, dst + k, 0)) :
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
  let z = (buf_set_u64(b, 2024, idx) & 0) + (buf_set_u64(b, 96, dst) & 0) + (buf_set_u64(b, 72, 0) & 0) + buf_set_byte(b, dst + 511, 0) in
  let b1 = iterate(copy_argv_t1, 32, b) + (z & 0) in
  buf_u64(b1, 72) != 0 ? b1 :
  (let b2 = iterate(copy_argv_t2, 96, b1) in
   buf_u64(b2, 72) != 0 ? b2 :
   iterate(copy_argv_t3, 382, b2));

// ---- Output buffer helpers (G_OUT at 65536, cap=131072, pos at slot 0) ----
effect(mmap)
fn out_reset(b:int) -> int =
  ((buf_set_u64(b, 0, 0) & 0) & 0) + (b);

effect(mmap)
fn out_byte(b:int, ch:int) -> int =
  let p = buf_u64(b, 0) in
  p < 131070 ?
    (let z = buf_set_byte(b, 65536 + p, ch & 255) + (buf_set_u64(b, 0, p + 1) & 0) in b + (z & 0)) : b;

effect(mmap)
fn out_bytes(b:int, src:int, len:int) -> int =
  let p = buf_u64(b, 0) in
  let n = p + len > 131070 ? (131070 - p) : len in
  n <= 0 ? b :
  (let b1 = copy_bytes(b, 65536 + p, src, n) in
   (((buf_set_u64(b1, 0, p + n) & 0) & 0) + b1));

effect(mmap)
fn out_cstr(b:int, src:int) -> int =
  let len = slen_at(b, src, 2048) in
  out_bytes(b, src, len);

effect(mmap)
fn out_u64_rev(b:int, i:int) -> int =
  let v = buf_u64(b, 480) in
  let z = (v == 0 && i > 0) ? 0 :
    (let d = v - (v / 10) * 10 in
     let nv = v / 10 in
     buf_set_byte(b, 15888 + i, 48 + d) + (buf_set_u64(b, 480, nv) & 0) + (buf_set_u64(b, 488, i + 1) & 0)) in
  b + (z & 0);

effect(mmap)
fn out_u64_emit(b:int, i:int) -> int =
  let cnt = buf_u64(b, 488) in
  i < cnt ? out_byte(b, buf_byte(b, 15888 + cnt - 1 - i)) : b;

effect(mmap)
fn out_i64(b:int, val:int) -> int =
  let b0 = val < 0 ? out_byte(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = (buf_set_u64(b0, 480, av) & 0) + (buf_set_u64(b0, 488, 0) & 0) in
  let b1 = iterate(out_u64_rev, 22, b0) + (z & 0) in
  let cnt = buf_u64(b1, 488) in
  iterate(out_u64_emit, cnt, b1);

// Append decimal i64 into arbitrary buffer at dst (NUL-terminated), returns new pos
effect(mmap)
fn buf_i64_emit(b:int, i:int) -> int =
  let cnt = buf_u64(b, 488) in
  let dst = buf_u64(b, 496) in
  i < cnt ?
    (let z = buf_set_byte(b, dst + i, buf_byte(b, 15888 + cnt - 1 - i)) in b + (z & 0)) : b;

effect(mmap)
fn buf_append_i64(b:int, dst:int, pos:int, val:int) -> int =
  let p0 = val < 0 ? (let _b = buf_set_byte(b, dst + pos, 45) in pos + 1) : pos in
  let av = val < 0 ? (0 - val) : val in
  let z = (buf_set_u64(b, 480, av) & 0) + (buf_set_u64(b, 488, 0) & 0) + (buf_set_u64(b, 496, dst + p0) & 0) in
  let b1 = iterate(out_u64_rev, 22, b) + (z & 0) in
  let cnt = buf_u64(b1, 488) in
  let b2 = iterate(buf_i64_emit, cnt, b1) in
  let z1 = buf_set_byte(b2, dst + p0 + cnt, 0) in
  (z1 & 0) + ((p0 + cnt));

// ---- Write-all syscall helper ----
effect(mmap, write)
fn wr_all_step(b:int, _k:int) -> int =
  let stop = buf_u64(b, 1800) in
  let rem = buf_u64(b, 1792) in
  let z = (stop != 0 || rem <= 0) ? 0 :
    (let fd = buf_u64(b, 1776) in
     let off = buf_u64(b, 1784) in
     let n = sys_write(fd, b + off, rem) in
     n <= 0 ? (buf_set_u64(b, 1800, 1) + buf_set_u64(b, 1808, -1)) :
              (buf_set_u64(b, 1784, off + n) + buf_set_u64(b, 1792, rem - n))) in
  b + (z & 0);

effect(mmap, write)
fn write_all(b:int, fd:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  (let z = buf_set_u64(b, 1776, fd) + buf_set_u64(b, 1784, src) + buf_set_u64(b, 1792, len) + buf_set_u64(b, 1800, 0) + buf_set_u64(b, 1808, 0) in
   let niter = (len / 4096) + 64 in
   let b1 = iterate(wr_all_step, niter, b) + (z & 0) in
   buf_u64(b1, 1808));

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  let p = buf_u64(b, 0) in
  let rc = p > 0 ? write_all(b, fd, 65536, p) : 0 in
  let z = (buf_set_u64(b, 0, 0) & 0) in
  b;

// ---- Read-all syscall helper ----
effect(mmap, read)
fn rd_all_step(b:int, _k:int) -> int =
  let stop = buf_u64(b, 40) in
  let tot = buf_u64(b, 32) in
  let cap = buf_u64(b, 64) in
  let z = (stop != 0 || tot >= cap) ? 0 :
    (let fd = buf_u64(b, 48) in
     let dst = buf_u64(b, 56) in
     let rem = cap - tot in
     let n = sys_read(fd, b + dst + tot, rem) in
     n < 0 ? (buf_set_u64(b, 40, 2) + buf_set_u64(b, 32, -1)) :
     (n == 0 ? buf_set_u64(b, 40, 1) : buf_set_u64(b, 32, tot + n))) in
  b + (z & 0);

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  cap <= 0 ? 0 :
  (let z = buf_set_u64(b, 32, 0) + buf_set_u64(b, 40, 0) + buf_set_u64(b, 48, fd) + buf_set_u64(b, 56, dst) + buf_set_u64(b, 64, cap) in
   let niter = (cap / 4096) + 64 in
   let b1 = iterate(rd_all_step, niter, b) + (z & 0) in
   buf_u64(b1, 32));

// ---- FIPS 180-4 SHA-256 (hex + raw32) ----
effect(mmap)
fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_k_init_step(b:int, i:int) -> int =
  (buf_set_u64(b, 19000 + i * 8, sha256_k(i)) & 0) + (b);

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
  buf_u64(b, 2976) == 0 ? b :
  (buf_u64(b, buf_u64(b, 2960) + q * 8) != buf_u64(b, buf_u64(b, 2968) + q * 8) ?
    (((buf_set_u64(b, 2976, 0) & 0) & 0) + b) : b);

effect(mmap)
fn memeq8_t_step(b:int, i:int) -> int =
  buf_u64(b, 2976) == 0 ? b :
  (buf_byte(b, buf_u64(b, 2960) + i) != buf_byte(b, buf_u64(b, 2968) + i) ?
    ((buf_set_u64(b, 2976, 0) & 0) + b) : b);

effect(mmap)
fn memeq_fast(b:int, a:int, c:int, len:int) -> int =
  let q = len / 8 in
  let rem = len - q * 8 in
  let z = buf_set_u64(b, 2960, a) + buf_set_u64(b, 2968, c) + buf_set_u64(b, 2976, 1) in
  let b1 = (z & 0) + ((q > 0) ? (iterate(memeq8_q_step, q, b)) : (b)) in
  let ok = buf_u64(b1, 2976) in
  (ok == 0 || rem <= 0) ? ok :
  (let z2 = buf_set_u64(b1, 2960, a + q * 8) + buf_set_u64(b1, 2968, c + q * 8) in
   let b2 = iterate(memeq8_t_step, rem, b1) + (z2 & 0) in
   buf_u64(b2, 2976));

// Phase 3.7: 2-lane 32-bit integrity tag (16 lowercase hex chars) over tree_root(64) + ":" + sums_sha(64)
// Uses scalars 2984 (h1), 2992 (h2), 3000 (src_off). Completely safe in signed 64-bit GS ints.
effect(mmap)
fn tag_byte(b:int, c:int) -> int =
  let h1 = ((buf_u64(b, 2984) ^ c) * 16777619) & 4294967295 in
  let h2 = (((buf_u64(b, 2992) + c) * 2246822519) ^ (h1 >> 13)) & 4294967295 in
  let z = (buf_set_u64(b, 2984, h1) & 0) + (buf_set_u64(b, 2992, h2) & 0) in
  b + (z & 0);

effect(mmap)
fn tag_step64(b:int, i:int) -> int =
  tag_byte(b, buf_byte(b, buf_u64(b, 3000) + i));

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
  let z0 = buf_set_u64(b, 2984, 2166136261) + buf_set_u64(b, 2992, 3266489917) + buf_set_u64(b, 3000, tree_off) in
  let b1 = iterate(tag_step64, 64, b) + (z0 & 0) in
  let b2 = tag_byte(b1, 58) in
  let z1 = buf_set_u64(b2, 3000, sums_off) in
  let b3 = iterate(tag_step64, 64, b2) + (z1 & 0) in
  let h1 = buf_u64(b3, 2984) in
  let h2 = buf_u64(b3, 2992) in
  tag_emit_hex8(tag_emit_hex8(b3, h1, dst_off), h2, dst_off + 8);

effect(mmap)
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

// 4x unrolled SHA-256 message schedule extension (12 iterations instead of 48)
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

// 8x unrolled register-resident SHA-256 round (8 iterations instead of 16; cuts a..h memory traffic by 87.5%)
effect(mmap)
fn sha_round8(b:int, g:int) -> int =
  let i0 = g * 8 in
  let ko = 19000 + i0 * 8 in
  let wo = 512 + i0 * 8 in
  let a0 = buf_u64(b, 320) in let b0 = buf_u64(b, 328) in let c0 = buf_u64(b, 336) in let d0 = buf_u64(b, 344) in
  let e0 = buf_u64(b, 352) in let f0 = buf_u64(b, 360) in let g0 = buf_u64(b, 368) in let h0 = buf_u64(b, 376) in
  // Round 0
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (g0 ^ (e0 & (f0 ^ g0))) + buf_u64(b, ko) + buf_u64(b, wo)) in
  let a1 = (t1_0 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + (((a0 | b0) & c0) | (a0 & b0))) & 4294967295 in
  let e1 = (d0 + t1_0) & 4294967295 in
  // Round 1
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (f0 ^ (e1 & (e0 ^ f0))) + buf_u64(b, ko + 8) + buf_u64(b, wo + 8)) in
  let a2 = (t1_1 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + (((a1 | a0) & b0) | (a1 & a0))) & 4294967295 in
  let e2 = (c0 + t1_1) & 4294967295 in
  // Round 2
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + buf_u64(b, ko + 16) + buf_u64(b, wo + 16)) in
  let a3 = (t1_2 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + (((a2 | a1) & a0) | (a2 & a1))) & 4294967295 in
  let e3 = (b0 + t1_2) & 4294967295 in
  // Round 3
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + buf_u64(b, ko + 24) + buf_u64(b, wo + 24)) in
  let a4 = (t1_3 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + (((a3 | a2) & a1) | (a3 & a2))) & 4294967295 in
  let e4 = (a0 + t1_3) & 4294967295 in
  // Round 4 (state: a4, a3, a2, a1, e4, e3, e2, e1)
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + buf_u64(b, ko + 32) + buf_u64(b, wo + 32)) in
  let a5 = (t1_4 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + (((a4 | a3) & a2) | (a4 & a3))) & 4294967295 in
  let e5 = (a1 + t1_4) & 4294967295 in
  // Round 5 (state: a5, a4, a3, a2, e5, e4, e3, e2)
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + buf_u64(b, ko + 40) + buf_u64(b, wo + 40)) in
  let a6 = (t1_5 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + (((a5 | a4) & a3) | (a5 & a4))) & 4294967295 in
  let e6 = (a2 + t1_5) & 4294967295 in
  // Round 6 (state: a6, a5, a4, a3, e6, e5, e4, e3)
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + buf_u64(b, ko + 48) + buf_u64(b, wo + 48)) in
  let a7 = (t1_6 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + (((a6 | a5) & a4) | (a6 & a5))) & 4294967295 in
  let e7 = (a3 + t1_6) & 4294967295 in
  // Round 7 (state: a7, a6, a5, a4, e7, e6, e5, e4)
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + buf_u64(b, ko + 56) + buf_u64(b, wo + 56)) in
  let a8 = (t1_7 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + (((a7 | a6) & a5) | (a7 & a6))) & 4294967295 in
  let e8 = (a4 + t1_7) & 4294967295 in
  let z = buf_set_u64(b, 376, e5) + buf_set_u64(b, 368, e6) + buf_set_u64(b, 360, e7) + buf_set_u64(b, 352, e8) +
          buf_set_u64(b, 344, a5) + buf_set_u64(b, 336, a6) + buf_set_u64(b, 328, a7) + buf_set_u64(b, 320, a8) in
  b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let l0 = sha_load_w4(b, blk_off, 0) in
  let l1 = sha_load_w4(l0, blk_off, 1) in
  let l2 = sha_load_w4(l1, blk_off, 2) in
  let b1 = sha_load_w4(l2, blk_off, 3) in
  let e0 = sha_ext_w4(b1, 0) in let e1 = sha_ext_w4(e0, 1) in let e2 = sha_ext_w4(e1, 2) in let e3 = sha_ext_w4(e2, 3) in
  let e4 = sha_ext_w4(e3, 4) in let e5 = sha_ext_w4(e4, 5) in let e6 = sha_ext_w4(e5, 6) in let e7 = sha_ext_w4(e6, 7) in
  let e8 = sha_ext_w4(e7, 8) in let e9 = sha_ext_w4(e8, 9) in let e10 = sha_ext_w4(e9, 10) in let b2 = sha_ext_w4(e10, 11) in
  let h0 = buf_u64(b2, 256) in let h1 = buf_u64(b2, 264) in let h2 = buf_u64(b2, 272) in let h3 = buf_u64(b2, 280) in
  let h4 = buf_u64(b2, 288) in let h5 = buf_u64(b2, 296) in let h6 = buf_u64(b2, 304) in let h7 = buf_u64(b2, 312) in
  let zc = buf_set_u64(b2, 320, h0) + buf_set_u64(b2, 328, h1) + buf_set_u64(b2, 336, h2) + buf_set_u64(b2, 344, h3) +
           buf_set_u64(b2, 352, h4) + buf_set_u64(b2, 360, h5) + buf_set_u64(b2, 368, h6) + buf_set_u64(b2, 376, h7) in
  let r0 = sha_round8(b2 + (zc & 0), 0) in let r1 = sha_round8(r0, 1) in
  let r2 = sha_round8(r1, 2) in let r3 = sha_round8(r2, 3) in
  let r4 = sha_round8(r3, 4) in let r5 = sha_round8(r4, 5) in
  let r6 = sha_round8(r5, 6) in let b4 = sha_round8(r6, 7) in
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
  let z = buf_set_byte(b, buf_u64(b, 168) + i, 0) in
  b + (z & 0);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, buf_u64(b, 176) + (i << 6));

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let z = buf_set_byte(b, 1024 + i, buf_byte(b, buf_u64(b, 176) + i)) in
  b + (z & 0);

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = buf_u64(b, 256 + (i << 3)) in
  let p = buf_u64(b, 160) + (i << 3) in
  let c0 = hex_ch((w >> 28) & 15) in let c1 = hex_ch((w >> 24) & 15) in
  let c2 = hex_ch((w >> 20) & 15) in let c3 = hex_ch((w >> 16) & 15) in
  let c4 = hex_ch((w >> 12) & 15) in let c5 = hex_ch((w >> 8) & 15) in
  let c6 = hex_ch((w >> 4) & 15) in let c7 = hex_ch(w & 15) in
  let hw = c0 | (c1 << 8) | (c2 << 16) | (c3 << 24) | (c4 << 32) | (c5 << 40) | (c6 << 48) | (c7 << 56) in
  b + (buf_set_u64(b, p, hw) & 0);

effect(mmap)
fn sha_emit_raw(b:int, i:int) -> int =
  let w = buf_u64(b, 256 + i * 8) in
  let p = 1728 + i * 4 in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) +
    buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) +
    buf_set_byte(b, p + 3, w & 255) in
  b + (z & 0);

effect(mmap)
fn sha256_core_at(b:int, src:int, slen:int) -> int =
  let z0 = buf_set_u64(b, 256, 1779033703) + buf_set_u64(b, 264, 3144134277) +
           buf_set_u64(b, 272, 1013904242) + buf_set_u64(b, 280, 2773480762) +
           buf_set_u64(b, 288, 1359893119) + buf_set_u64(b, 296, 2600822924) +
           buf_set_u64(b, 304, 528734635) + buf_set_u64(b, 312, 1541459225) +
           buf_set_u64(b, 176, src) + buf_set_u64(b, 184, slen) in
  let nblk = slen >> 6 in
  let rem = slen & 63 in
  let b1 = (z0 & 0) + (nblk > 0 ? iterate(sha_full_blk_step, nblk, b) : b) in
  let zt = buf_set_u64(b1, 176, src + (nblk << 6)) in
  let z0b = buf_set_u64(b1, 1024, 0) + buf_set_u64(b1, 1032, 0) + buf_set_u64(b1, 1040, 0) + buf_set_u64(b1, 1048, 0) +
            buf_set_u64(b1, 1056, 0) + buf_set_u64(b1, 1064, 0) + buf_set_u64(b1, 1072, 0) + buf_set_u64(b1, 1080, 0) in
  let b2 = (rem > 0 ? copy_bytes(b1 + ((zt + z0b) & 0), 1024, src + (nblk << 6), rem) : (b1 + ((zt + z0b) & 0))) in
  let bp = rem + 1 in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) in
  let b3 = b2 + (z1 & 0) in
  let b4 = bp > 56 ?
    (let bc = sha_compress(b3, 1024) in
     let zc = buf_set_u64(bc, 1024, 0) + buf_set_u64(bc, 1032, 0) + buf_set_u64(bc, 1040, 0) + buf_set_u64(bc, 1048, 0) +
              buf_set_u64(bc, 1056, 0) + buf_set_u64(bc, 1064, 0) + buf_set_u64(bc, 1072, 0) in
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
  let z0 = buf_set_u64(b1, 160, dst_hex) in
  let b2 = iterate(sha_emit_hex, 8, b1) + (z0 & 0) in
  (buf_set_byte(b2, dst_hex + 64, 0) & 0) + (b2);

effect(mmap)
fn sha256_raw_at(b:int, src:int, slen:int, dst_raw:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let b2 = iterate(sha_emit_raw, 8, b1) in
  copy_bytes(b2, dst_raw, 1728, 32);

effect(mmap)
fn hex_encode32_step(b:int, i:int) -> int =
  let src = buf_u64(b, 88) in
  let dst = buf_u64(b, 96) in
  let v = buf_byte(b, src + i) in
  let z = buf_set_byte(b, dst + i * 2, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 2 + 1, hex_ch(v & 15)) in
  b + (z & 0);

effect(mmap)
fn hex_encode32(b:int, src_raw:int, dst_hex:int) -> int =
  let z = (buf_set_u64(b, 88, src_raw) & 0) + (buf_set_u64(b, 96, dst_hex) & 0) in
  let b1 = iterate(hex_encode32_step, 32, b) + (z & 0) in
  (buf_set_byte(b1, dst_hex + 64, 0) & 0) + (b1);

// ---- Time & sleep helpers (P_TS at 13968) ----
effect(mmap, clock_gettime, nanosleep)
fn now_ms(b:int) -> int =
  let z0 = (buf_set_u64(b, 13968, 0) & 0) + (buf_set_u64(b, 13976, 0) & 0) in
  let rc = sys_clock_gettime(1, b + 13968) in
  rc < 0 ? 0 : (buf_u64(b, 13968) * 1000 + buf_u64(b, 13976) / 1000000);

effect(mmap, clock_gettime, nanosleep)
fn nanosleep_us(b:int, usec:int) -> int =
  let sec = usec / 1000000 in
  let nsec = (usec - sec * 1000000) * 1000 in
  let z0 = (buf_set_u64(b, 13968, sec) & 0) + (buf_set_u64(b, 13976, nsec) & 0) in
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
  let sl = buf_u64(b, 3592) in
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
  let sl = buf_u64(b, 3592) in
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
  rc < 0 ? -1 : buf_u64(b, 13712 + 48);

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
  let cpid = buf_u64(b, 3600) in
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
   let z = (buf_set_u64(b, 3056, nr) & 0) in
   let c0 = sys_close(fd) in
   (let r = buf_u64(b, 3056) in r < 0 ? -1 : r));

// read_ref_fast(b, path_off, dst_off, cap) -> single openat+read+close (no fstat syscall, zero FD leak)
effect(mmap, openat, read, close)
fn read_ref_fast(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = openat_ro_nf(b, path_off) in
  fd < 0 ? -1 :
  (let nr = sys_read(fd, b + dst_off, cap) in
   let z = (buf_set_u64(b, 3056, nr) & 0) in
   let c0 = sys_close(fd) in
   (let r = buf_u64(b, 3056) in r <= 0 ? -1 : r));

// Parse non-negative decimal i64 from b[base+pos..end); returns -1 if empty/non-digit
// Scalar slots: 3008=base, 3016=pos, 3024=end, 3032=acc, 3040=out_sz, 3048=digits
effect(mmap)
fn parse_dec_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 3016) in
  let end = buf_u64(b, 3024) in
  pos >= end ? b :
  (let c = buf_byte(b, buf_u64(b, 3008) + pos) in
   (c >= 48 && c <= 57) ?
     (let acc = buf_u64(b, 3032) * 10 + (c - 48) in
      let z = buf_set_u64(b, 3032, acc) + buf_set_u64(b, 3016, pos + 1) + buf_set_u64(b, 3048, buf_u64(b, 3048) + 1) in
      (z & 0) + b) :
     ((buf_set_u64(b, 3016, end) & 0) + b));

effect(mmap)
fn parse_dec_at(b:int, base:int, pos:int, end:int) -> int =
  let z = buf_set_u64(b, 3008, base) + buf_set_u64(b, 3016, pos) + buf_set_u64(b, 3024, end) + buf_set_u64(b, 3032, 0) + buf_set_u64(b, 3048, 0) in
  let b1 = iterate(parse_dec_step, 20, b) + (z & 0) in
  buf_u64(b1, 3048) > 0 ? buf_u64(b1, 3032) : -1;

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
    let z5 = (buf_set_u64(b3, 3040, csz) & 0) in
    0));

// Find index >= pos and < end where b[base+i] is '\t' (9) or '\n' (10)
// Scalar slots: 2048=base, 2056=end, 2064=stop, 2072=res
effect(mmap)
fn find_tn_step(b:int, i:int) -> int =
  let stop = buf_u64(b, 2064) in
  let pos = buf_u64(b, 2072) in
  let base = buf_u64(b, 2048) in
  let z = (stop != 0 || pos + i >= buf_u64(b, 2056)) ? (buf_set_u64(b, 2064, 1) & 0) :
    (let c = buf_byte(b, base + pos + i) in
     (c == 9 || c == 10) ? ((buf_set_u64(b, 2072, pos + i) & 0) + (buf_set_u64(b, 2064, 1) & 0)) : 0) in
  b + (z & 0);

effect(mmap)
fn find_tab_or_nl(b:int, base:int, pos:int, end:int) -> int =
  pos >= end ? end :
  (let z = buf_set_u64(b, 2048, base) + buf_set_u64(b, 2056, end) + buf_set_u64(b, 2064, 0) + buf_set_u64(b, 2072, pos) in
   let b1 = iterate(find_tn_step, end - pos, b) + (z & 0) in
   let st = buf_u64(b1, 2064) in
   let r = buf_u64(b1, 2072) in
   (st != 0 && r == pos && pos < end && (buf_byte(b1, base + pos) != 9 && buf_byte(b1, base + pos) != 10)) ? end : r);

// Find byte ch in b[base + pos .. base + end)
effect(mmap)
fn find_ch_step(b:int, i:int) -> int =
  let stop = buf_u64(b, 2064) in
  let pos = buf_u64(b, 2072) in
  let ch = buf_u64(b, 2080) in
  let base = buf_u64(b, 2048) in
  let z = (stop != 0) ? 0 :
    (buf_byte(b, base + pos + i) == ch ? ((buf_set_u64(b, 2072, pos + i) & 0) + (buf_set_u64(b, 2064, 1) & 0)) : 0) in
  b + (z & 0);

effect(mmap)
fn find_ch(b:int, base:int, pos:int, end:int, ch:int) -> int =
  pos >= end ? end :
  (let z = buf_set_u64(b, 2048, base) + buf_set_u64(b, 2056, end) + buf_set_u64(b, 2064, 0) + buf_set_u64(b, 2072, pos) + buf_set_u64(b, 2080, ch) in
   let b1 = iterate(find_ch_step, end - pos, b) + (z & 0) in
   let r = buf_u64(b1, 2072) in
   (r == pos && buf_byte(b1, base + pos) != ch) ? end : r);

// Chunked scan for newline (fast even on 1 MiB buffers)
effect(mmap)
fn find_nl_chunk(b:int, k:int) -> int =
  let stop = buf_u64(b, 2064) in
  let cur = buf_u64(b, 2072) in
  let end = buf_u64(b, 2056) in
  let base = buf_u64(b, 2048) in
  let z = (stop != 0 || cur >= end) ? (buf_set_u64(b, 2064, 1) & 0) :
    (let c = buf_byte(b, base + cur) in
     c == 10 ? (buf_set_u64(b, 2064, 1) & 0) : (buf_set_u64(b, 2072, cur + 1) & 0)) in
  b + (z & 0);

effect(mmap)
fn find_nl(b:int, base:int, pos:int, end:int) -> int =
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
  let res = buf_u64(b, 2096) in
  let z = res != 0 ? 0 :
    (let fd = sys_openat(-100, b + buf_u64(b, 2088), 655553, 384) in
     fd >= 0 ?
       (let w = write_all(b, fd, 15888, buf_u64(b, 2104)) in
        let c = sys_close(fd) in
        (buf_set_u64(b, 2096, 1) & 0)) :
     (fd != -17 ? (buf_set_u64(b, 2096, -1) & 0) :
       (let b1 = nanosleep_us(b, 200 + attempt * 50) in (b1 >= 0 ? 0 : 0)))) in
  b + (z & 0);

effect(mmap, openat, write, close, clock_gettime, nanosleep, getpid)
fn acquire_lease(b:int, lease_path:int) -> int =
  let cpid = buf_u64(b, 3600) in
  let pid = cpid > 0 ? cpid : sys_getpid() in
  let pl0 = buf_append_i64(b, 15888, 0, pid) in
  let pl1 = buf_app_u8(b, 15888, pl0, 10, 60) in
  let fd0 = sys_openat(-100, b + lease_path, 655553, 384) in
  fd0 >= 0 ?
    (let w = write_all(b, fd0, 15888, pl1) in
     let c = sys_close(fd0) in 0) :
  (fd0 != -17 ? -1 :
   (let z = (buf_set_u64(b, 2088, lease_path) & 0) + (buf_set_u64(b, 2096, 0) & 0) + (buf_set_u64(b, 2104, pl1) & 0) in
    let b1 = iterate(lease_step, 128, b) + (z & 0) in
    buf_u64(b1, 2096) == 1 ? 0 : -1));

// compute_sig_sha(b, body_off, body_len, sig_out)
// Finds first non-empty non-//-comment line (trimmed of space/tab/cr)
// Scalar slots: 2112=pos, 2120=found, 2128=body_off, 2136=body_len, 2144=sig_out
effect(mmap)
fn trim_l_step(b:int, i:int) -> int =
  let stop = buf_u64(b, 2064) in
  let ls = buf_u64(b, 2152) in
  let le = buf_u64(b, 2160) in
  let base = buf_u64(b, 2128) in
  let z = (stop != 0 || ls >= le) ? (buf_set_u64(b, 2064, 1) & 0) :
    (let c = buf_byte(b, base + ls) in
     (c == 32 || c == 9) ? (buf_set_u64(b, 2152, ls + 1) & 0) : (buf_set_u64(b, 2064, 1) & 0)) in
  b + (z & 0);

effect(mmap)
fn trim_r_step(b:int, i:int) -> int =
  let stop = buf_u64(b, 2064) in
  let ls = buf_u64(b, 2152) in
  let le = buf_u64(b, 2160) in
  let base = buf_u64(b, 2128) in
  let z = (stop != 0 || le <= ls) ? (buf_set_u64(b, 2064, 1) & 0) :
    (let c = buf_byte(b, base + le - 1) in
     (c == 32 || c == 9 || c == 13) ? (buf_set_u64(b, 2160, le - 1) & 0) : (buf_set_u64(b, 2064, 1) & 0)) in
  b + (z & 0);

effect(mmap)
fn sig_scan_step(b:int, _k:int) -> int =
  let found = buf_u64(b, 2120) in
  let pos = buf_u64(b, 2112) in
  let blen = buf_u64(b, 2136) in
  let boff = buf_u64(b, 2128) in
  let active = (found == 0 && pos < blen) ? 1 : 0 in
  let le0 = active == 0 ? pos : find_nl(b, boff, pos, blen) in
  let npos = (le0 < blen && buf_byte(b, boff + le0) == 10) ? (le0 + 1) : le0 in
  let need_tl = (active != 0 && pos < le0 && (buf_byte(b, boff + pos) == 32 || buf_byte(b, boff + pos) == 9)) ? 1 : 0 in
  let z0 = active == 0 ? 0 : (buf_set_u64(b, 2152, pos) + buf_set_u64(b, 2160, le0) + buf_set_u64(b, 2064, 0)) in
  let b1 = (need_tl != 0 ? iterate(trim_l_step, le0 - pos + 1, b) : b) + (z0 & 0) in
  let ls0 = buf_u64(b1, 2152) in
  let le1 = buf_u64(b1, 2160) in
  let need_tr = (active != 0 && le1 > ls0 && (let rc0 = buf_byte(b1, boff + le1 - 1) in rc0 == 32 || rc0 == 9 || rc0 == 13)) ? 1 : 0 in
  let z1 = need_tr == 0 ? 0 : buf_set_u64(b1, 2064, 0) in
  let b2 = (z1 & 0) + (need_tr != 0 ? iterate(trim_r_step, le1 - ls0 + 1, b1) : b1) in
  let ls = buf_u64(b2, 2152) in
  let le = buf_u64(b2, 2160) in
  let is_ok = (active != 0 && ls < le && (le - ls < 2 || buf_byte(b2, boff + ls) != 47 || buf_byte(b2, boff + ls + 1) != 47)) ? 1 : 0 in
  let reuse = buf_u64(b2, 2168) in
  let b3 = is_ok != 0 ?
    ((reuse != 0 && ls == 0 && le == blen) ? copy_bytes(b2, buf_u64(b2, 2144), reuse, 65) :
     sha256_hex_at(b2, boff + ls, le - ls, buf_u64(b2, 2144))) : b2 in
  let z2 = is_ok != 0 ? (buf_set_u64(b3, 2120, 1) + buf_set_u64(b3, 2112, npos)) : (active != 0 ? buf_set_u64(b3, 2112, npos) : 0) in
  b3 + (z2 & 0);

effect(mmap)
fn compute_sig_sha(b:int, body_off:int, body_len:int, sig_out:int) -> int =
  let z0 = buf_set_u64(b, 2112, 0) + buf_set_u64(b, 2120, 0) + buf_set_u64(b, 2128, body_off) + buf_set_u64(b, 2136, body_len) + buf_set_u64(b, 2144, sig_out) + buf_set_u64(b, 2168, 0) in
  let b1 = sig_scan_step(b + (z0 & 0), 0) in
  (buf_u64(b1, 2120) != 0 || buf_u64(b1, 2112) >= body_len) ?
    (buf_u64(b1, 2120) != 0 ? b1 : sha256_hex_at(b1, body_off, body_len, sig_out)) :
    (let b2 = iterate(sig_scan_step, 7, b1) in
     (buf_u64(b2, 2120) != 0 || buf_u64(b2, 2112) >= body_len) ?
       (buf_u64(b2, 2120) != 0 ? b2 : sha256_hex_at(b2, body_off, body_len, sig_out)) :
       (let b3 = iterate(sig_scan_step, 4088, b2) in
        buf_u64(b3, 2120) != 0 ? b3 : sha256_hex_at(b3, body_off, body_len, sig_out)));

effect(mmap)
fn compute_sig_sha_reuse(b:int, body_off:int, body_len:int, body_sha_off:int, sig_out:int) -> int =
  let z0 = buf_set_u64(b, 2112, 0) + buf_set_u64(b, 2120, 0) + buf_set_u64(b, 2128, body_off) + buf_set_u64(b, 2136, body_len) + buf_set_u64(b, 2144, sig_out) + buf_set_u64(b, 2168, body_sha_off) in
  let b1 = sig_scan_step(b + (z0 & 0), 0) in
  (buf_u64(b1, 2120) != 0 || buf_u64(b1, 2112) >= body_len) ?
    (buf_u64(b1, 2120) != 0 ? b1 : copy_bytes(b1, sig_out, body_sha_off, 65)) :
    (let b1b = sig_scan_step(b1, 1) in
     (buf_u64(b1b, 2120) != 0 || buf_u64(b1b, 2112) >= body_len) ?
       (buf_u64(b1b, 2120) != 0 ? b1b : copy_bytes(b1b, sig_out, body_sha_off, 65)) :
       (let b2 = iterate(sig_scan_step, 6, b1b) in
        (buf_u64(b2, 2120) != 0 || buf_u64(b2, 2112) >= body_len) ?
          (buf_u64(b2, 2120) != 0 ? b2 : copy_bytes(b2, sig_out, body_sha_off, 65)) :
          (let b3 = iterate(sig_scan_step, 4088, b2) in
           buf_u64(b3, 2120) != 0 ? b3 : copy_bytes(b3, sig_out, body_sha_off, 65))));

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
  let found = buf_u64(b, 2200) in
  let z = found != 0 ? 0 :
    (let t = buf_u64(b, 2192) in
     let e = 7864320 + i * 72 in
     (buf_byte(b, e) == buf_byte(b, t) && memeq_at(b, e, t, 64) != 0) ? (buf_set_u64(b, 2200, 1) & 0) : 0) in
  b + (z & 0);

effect(mmap)
fn live_sha_contains(b:int, sha_off:int) -> int =
  let cnt = buf_u64(b, 2184) in
  cnt <= 0 ? 0 :
  (let z = (buf_set_u64(b, 2192, sha_off) & 0) + (buf_set_u64(b, 2200, 0) & 0) in
   let b1 = iterate(lsha_find_step, cnt, b) + (z & 0) in
   buf_u64(b1, 2200));

// live_sha_add(b, sha_off) -> 1 added, 0 dup/invalid, -1 overflow
effect(mmap)
fn live_sha_add(b:int, sha_off:int) -> int =
  is_hex64_at(b, sha_off, 64) == 0 ? 0 :
  (live_sha_contains(b, sha_off) != 0 ? 0 :
   (let cnt = buf_u64(b, 2184) in
    cnt >= 8192 ? -1 :
    (let dst = 7864320 + cnt * 72 in
     let b1 = copy_bytes(b, dst, sha_off, 64) in
     let z = buf_set_byte(b1, dst + 64, 0) + (buf_set_u64(b1, 2184, cnt + 1) & 0) in
     1)));

// ---- Directory walker helpers (G_DIR1 at 32768, G_DIR2 at 49152, 16 KiB each) ----
// Dirent64: d_ino(8), d_off(8), d_reclen(2), d_type(1), d_name(var) -> name at +19

// collect_refs(b, store_off) -> 0 ok, -1 open err, -2 overflow
// Scalar slots: 2208=rfd, 2216=n1, 2224=pos1, 2232=sfd, 2240=n2, 2248=pos2, 2256=stop1, 2264=stop2, 2272=err
effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_entry(b:int, _k:int) -> int =
  let stop2 = buf_u64(b, 2264) in
  let pos2 = buf_u64(b, 2248) in
  let n2 = buf_u64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((buf_set_u64(b, 2264, 1) & 0) + b) :
  (let reclen = (buf_byte(b, 49152 + pos2 + 16) | (buf_byte(b, 49152 + pos2 + 16 + 1) << 8)) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = buf_set_u64(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0) ?
     (let cnt = buf_u64(b, 2176) in
      cnt >= 4096 ? (buf_set_u64(b, 2272, -2) + ((buf_set_u64(b, 2264, 1) & 0) + b)) :
      (let b1 = build_path4(b, 10112, 11136, name_off, 0, 0) in
       let ent = 6553600 + cnt * 320 in
       let rc = read_ref_record(b1, 10112, ent, ent + 144, ent + 72) in
       let z_sz = rc == 0 ? buf_set_u64(b1, ent + 304, buf_u64(b1, 3040)) : 0 in
       let z1 = rc == 0 ? buf_set_u64(b1, 2176, cnt + 1) : 0 in
       b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_loop(b:int, _k:int) -> int =
  (buf_u64(b, 2272) != 0 || buf_u64(b, 2264) != 0) ? b :
  (let n2 = sys_getdents64(buf_u64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((buf_set_u64(b, 2264, 1) & 0) + b) :
   (let z0 = buf_set_u64(b, 2240, n2) in
    let z1 = buf_set_u64(b, 2248, 0) in
    let z2 = buf_set_u64(b, 2264, 0) in
    let b1 = (z0 >= 0 && z1 >= 0 && z2 >= 0) ? iterate(cref_inner_entry, 512, b) : b in
    b1));

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_entry(b:int, _k:int) -> int =
  let stop1 = buf_u64(b, 2256) in
  let pos1 = buf_u64(b, 2224) in
  let n1 = buf_u64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || buf_u64(b, 2272) != 0) ? ((buf_set_u64(b, 2256, 1) & 0) + b) :
  (let reclen = (buf_byte(b, 32768 + pos1 + 16) | (buf_byte(b, 32768 + pos1 + 16 + 1) << 8)) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = buf_set_u64(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = buf_set_u64(b1, 2232, sfd) + buf_set_u64(b1, 2264, 0) in
       let b2 = iterate(cref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_loop(b:int, _k:int) -> int =
  (buf_u64(b, 2272) != 0) ? b :
  (let n1 = sys_getdents64(buf_u64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z0 = (buf_set_u64(b, 2216, n1) & 0) in
    let z1 = (buf_set_u64(b, 2224, 0) & 0) in
    let z2 = (buf_set_u64(b, 2256, 0) & 0) in
    let b1 = (z0 >= 0 && z1 >= 0 && z2 >= 0) ? iterate(cref_outer_entry, 512, b) : b in
    b1));

effect(mmap, openat, fstat, getdents64, read, close)
fn collect_refs(b:int, store:int) -> int =
  let z0 = (buf_set_u64(b, 2176, 0) & 0) + (buf_set_u64(b, 2272, 0) & 0) in
  let b1 = (z0 & 0) + (build_path4(b, 10624, store, 16406, 0, 0)) in
  let rfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  rfd < 0 ? -1 :
  (let z1 = (buf_set_u64(b1, 2208, rfd) & 0) in
   let b2 = iterate(cref_outer_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(rfd) in
   buf_u64(b2, 2272));

// Fast Comb Sort on 8-byte indices (swap-only permutation, zero duplicates, O(N log N) typical)
// Array: IDX_A=4718592 (32 KiB), REFS_TMP=4784128 (1.3 MiB, in G_BUNDLE)
// Slots: 2280=gap, 2288=swapped, 2296=done
effect(mmap)
fn cs_init_step(b:int, k:int) -> int =
  let z = (buf_set_u64(b, 4718592 + k * 8, k) & 0) in
  b;

fn name_prefix7(b:int, a:int) -> int =
  (buf_byte(b, a) << 48) | (buf_byte(b, a + 1) << 40) | (buf_byte(b, a + 2) << 32) |
  (buf_byte(b, a + 3) << 24) | (buf_byte(b, a + 4) << 16) | (buf_byte(b, a + 5) << 8) |
  buf_byte(b, a + 6);

effect(mmap)
fn cs_pair_step(b:int, k:int) -> int =
  let gap = buf_u64(b, 2280) in
  let ia = buf_u64(b, 4718592 + k * 8) in
  let ib = buf_u64(b, 4718592 + (k + gap) * 8) in
  let sa = 6553600 + ia * 320 + 144 in
  let sb = 6553600 + ib * 320 + 144 in
  let pa = name_prefix7(b, sa) in
  let pb = name_prefix7(b, sb) in
  let pa2 = pa == pb ? name_prefix7(b, sa + 7) : 0 in
  let pb2 = pa == pb ? name_prefix7(b, sb + 7) : 0 in
  let cmp = pa != pb ? (pa - pb) : (pa2 != pb2 ? (pa2 - pb2) : scmp_at(b, sa + 14, sb + 14, 146)) in
  cmp > 0 ?
    (let z1 = (buf_set_u64(b, 4718592 + k * 8, ib) & 0) in
     let z2 = (buf_set_u64(b, 4718592 + (k + gap) * 8, ia) & 0) in
     let z3 = (buf_set_u64(b, 2288, 1) & 0) in
     b) : b;

effect(mmap)
fn cs_pass_step(b:int, _p:int) -> int =
  let done = buf_u64(b, 2296) in
  done != 0 ? b :
  (let g0 = buf_u64(b, 2280) in
   let g1 = (g0 * 10) / 13 in
   let gap = g1 < 1 ? 1 : g1 in
   let cnt = buf_u64(b, 2176) in
   let z1 = (buf_set_u64(b, 2280, gap) & 0) in
   let z2 = (buf_set_u64(b, 2288, 0) & 0) in
   let n = cnt - gap in
   let b1 = n > 0 ? iterate(cs_pair_step, n, b) : b in
   (gap == 1 && buf_u64(b1, 2288) == 0) ?
     (let z3 = (buf_set_u64(b1, 2296, 1) & 0) in b1) : b1);

effect(mmap)
fn copy320_q_step(b:int, q:int) -> int =
  let v = buf_u64(b, buf_u64(b, 88) + q * 8) in
  let z = (buf_set_u64(b, buf_u64(b, 96) + q * 8, v) & 0) in
  b;

effect(mmap)
fn copy320_fast(b:int, dst:int, src:int) -> int =
  let z1 = (buf_set_u64(b, 96, dst) & 0) in
  let z2 = (buf_set_u64(b, 88, src) & 0) in
  iterate(copy320_q_step, 40, b);

effect(mmap)
fn cs_gather_step(b:int, k:int) -> int =
  let orig = buf_u64(b, 4718592 + k * 8) in
  copy320_fast(b, 4784128 + k * 320, 6553600 + orig * 320);

effect(mmap)
fn cs_copy_back(b:int, k:int) -> int =
  copy320_fast(b, 6553600 + k * 320, 4784128 + k * 320);

effect(mmap)
fn sort_refs_by_name(b:int) -> int =
  let cnt = buf_u64(b, 2176) in
  cnt <= 1 ? b :
  (let b0 = iterate(cs_init_step, cnt, b) in
   let z1 = (buf_set_u64(b0, 2280, cnt) & 0) in
   let z2 = (buf_set_u64(b0, 2288, 1) & 0) in
   let z3 = (buf_set_u64(b0, 2296, 0) & 0) in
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

  let z = buf_set_byte(b, 16625, 109) + buf_set_byte(b, 16626, 105) + buf_set_byte(b, 16627, 116) + (buf_set_u64(b, 16629, 7809639168886464877) & 0) + buf_set_byte(b, 16637, 105) + buf_set_byte(b, 16638, 122) + buf_set_byte(b, 16639, 101) + buf_set_byte(b, 16641, 45) + buf_set_byte(b, 16642, 45) + buf_set_byte(b, 16643, 104) + buf_set_byte(b, 16644, 101) + buf_set_byte(b, 16645, 108) + buf_set_byte(b, 16646, 112) + buf_set_byte(b, 16648, 45) + buf_set_byte(b, 16649, 104) + buf_set_byte(b, 16651, 45) + buf_set_byte(b, 16652, 45) + buf_set_byte(b, 16653, 106) + buf_set_byte(b, 16654, 115) + buf_set_byte(b, 16655, 111) + buf_set_byte(b, 16656, 110) + (buf_set_u64(b, 16658, 8386658464824634669) & 0) + buf_set_byte(b, 16666, 45) + buf_set_byte(b, 16667, 115) + buf_set_byte(b, 16668, 104) + buf_set_byte(b, 16669, 97) + buf_set_byte(b, 16670, 50) + buf_set_byte(b, 16671, 53) + buf_set_byte(b, 16672, 54) + (buf_set_u64(b, 16674, 8389754697773231405) & 0) + buf_set_byte(b, 16683, 78) + buf_set_byte(b, 16684, 79) + buf_set_byte(b, 16685, 78) + buf_set_byte(b, 16686, 69) + buf_set_byte(b, 16688, 72) + buf_set_byte(b, 16689, 69) + buf_set_byte(b, 16690, 65) + buf_set_byte(b, 16691, 68) + buf_set_byte(b, 16693, 100) + buf_set_byte(b, 16694, 97) + buf_set_byte(b, 16695, 103) + buf_set_byte(b, 16697, 46) + buf_set_byte(b, 16698, 115) in
  b + (z & 0);

effect(mmap)
fn init_pool_2(b:int) -> int =
  let z = buf_set_byte(b, 16699, 121) + buf_set_byte(b, 16700, 109) + buf_set_byte(b, 16702, 46) + buf_set_byte(b, 16703, 108) + buf_set_byte(b, 16704, 101) + buf_set_byte(b, 16705, 97) + buf_set_byte(b, 16706, 115) + buf_set_byte(b, 16707, 101) + buf_set_byte(b, 16709, 46) + buf_set_byte(b, 16710, 115) + buf_set_byte(b, 16711, 110) + buf_set_byte(b, 16712, 97) + buf_set_byte(b, 16713, 112) + buf_set_byte(b, 16715, 46) + buf_set_byte(b, 16716, 100) + buf_set_byte(b, 16717, 97) + buf_set_byte(b, 16718, 103) + (buf_set_u64(b, 16720, 6148317518395164755) & 0) + buf_set_byte(b, 16728, 77) + buf_set_byte(b, 16729, 83) + (buf_set_u64(b, 16731, 7163384699739268467) & 0) + (buf_set_u64(b, 16739, 8371761134200318303) & 0) + buf_set_byte(b, 16747, 115) + buf_set_byte(b, 16748, 118) + (buf_set_u64(b, 16750, 5935539027881117005) & 0) + buf_set_byte(b, 16758, 79) + buf_set_byte(b, 16759, 79) + buf_set_byte(b, 16760, 84) + buf_set_byte(b, 16762, 69) + buf_set_byte(b, 16763, 95) + buf_set_byte(b, 16764, 77) + buf_set_byte(b, 16765, 75) + buf_set_byte(b, 16766, 68) + buf_set_byte(b, 16767, 73) + buf_set_byte(b, 16768, 82) + buf_set_byte(b, 16770, 69) in
  b + (z & 0);

effect(mmap)
fn init_pool_3(b:int) -> int =
  let z = (buf_set_u64(b, 16771, 4782617553170418783) & 0) + buf_set_byte(b, 16779, 85) + buf_set_byte(b, 16780, 83) + buf_set_byte(b, 16781, 89) + buf_set_byte(b, 16783, 69) + buf_set_byte(b, 16784, 95) + buf_set_byte(b, 16785, 73) + buf_set_byte(b, 16786, 79) + buf_set_byte(b, 16788, 69) + buf_set_byte(b, 16789, 95) + buf_set_byte(b, 16790, 65) + buf_set_byte(b, 16791, 82) + buf_set_byte(b, 16792, 71) + (buf_set_u64(b, 16794, 5712357993078480709) & 0) + buf_set_byte(b, 16802, 85) + buf_set_byte(b, 16803, 78) + buf_set_byte(b, 16804, 68) + (buf_set_u64(b, 16806, 6291333289803603781) & 0) + buf_set_byte(b, 16814, 78) + buf_set_byte(b, 16815, 95) + buf_set_byte(b, 16816, 67) + buf_set_byte(b, 16817, 77) + buf_set_byte(b, 16818, 68) + (buf_set_u64(b, 16820, 8391155445555095651) & 0) + (buf_set_u64(b, 16828, 7886477430790386287) & 0) + buf_set_byte(b, 16836, 105) + buf_set_byte(b, 16837, 115) + buf_set_byte(b, 16838, 115) + buf_set_byte(b, 16839, 105) in
  b + (z & 0);

effect(mmap)
fn init_pool_4(b:int) -> int =
  let z = buf_set_byte(b, 16840, 111) + buf_set_byte(b, 16841, 110) + buf_set_byte(b, 16842, 115) + (buf_set_u64(b, 16844, 7017557619589277042) & 0) + buf_set_byte(b, 16852, 115) + (buf_set_u64(b, 16854, 7526756838666040690) & 0) + buf_set_byte(b, 16862, 95) + buf_set_byte(b, 16863, 45) + buf_set_byte(b, 16864, 45) + buf_set_byte(b, 16865, 104) + buf_set_byte(b, 16866, 101) + buf_set_byte(b, 16867, 108) + buf_set_byte(b, 16868, 112) + (buf_set_u64(b, 16870, 8313473806793205106) & 0) + (buf_set_u64(b, 16878, 7953743336242834809) & 0) + buf_set_byte(b, 16886, 100) + buf_set_byte(b, 16887, 95) + buf_set_byte(b, 16888, 109) + buf_set_byte(b, 16889, 101) + buf_set_byte(b, 16890, 114) + buf_set_byte(b, 16891, 103) + buf_set_byte(b, 16892, 101) + (buf_set_u64(b, 16894, 7431003592361866069) & 0) + buf_set_byte(b, 16902, 115) + buf_set_byte(b, 16903, 95) + buf_set_byte(b, 16904, 115) + buf_set_byte(b, 16905, 121) + buf_set_byte(b, 16906, 109) + buf_set_byte(b, 16907, 115) in
  b + (z & 0);

effect(mmap)
fn init_pool_5(b:int) -> int =
  let z = (buf_set_u64(b, 16908, 7449345619534180212) & 0) + (buf_set_u64(b, 16916, 8026325070759355694) & 0) + (buf_set_u64(b, 16924, 6566316857775713645) & 0) + (buf_set_u64(b, 16932, 6714354871495520865) & 0) + (buf_set_u64(b, 16940, 2338610029443162122) & 0) + (buf_set_u64(b, 16948, 7232611068750885692) & 0) + (buf_set_u64(b, 16956, 7017487966356271721) & 0) + (buf_set_u64(b, 16964, 8303547497522933107) & 0) in
  b + (z & 0);

effect(mmap)
fn init_pool_6(b:int) -> int =
  let z = (buf_set_u64(b, 16972, 8244230953765072756) & 0) + (buf_set_u64(b, 16980, 8026097854319435838) & 0) + (buf_set_u64(b, 16988, 7308332183131799148) & 0) + (buf_set_u64(b, 16996, 7309474571167277118) & 0) + (buf_set_u64(b, 17004, 3833233334082565219) & 0) + (buf_set_u64(b, 17012, 5655527609006301238) & 0) + (buf_set_u64(b, 17020, 3255358299700547151) & 0) + (buf_set_u64(b, 17028, 2314861604869469034) & 0) in
  b + (z & 0);

effect(mmap)
fn init_pool_7(b:int) -> int =
  let z = (buf_set_u64(b, 17036, 8391116640575973732) & 0) + (buf_set_u64(b, 17044, 4499774857514676847) & 0) + (buf_set_u64(b, 17052, 7813572100839652384) & 0) + (buf_set_u64(b, 17060, 8030040672901537854) & 0) + (buf_set_u64(b, 17068, 7308332183723468147) & 0) + (buf_set_u64(b, 17076, 8030879302798745662) & 0) + (buf_set_u64(b, 17084, 7449345347786792302) & 0) + (buf_set_u64(b, 17092, 2338610025220498221) & 0) in
  b + (z & 0);

effect(mmap)
fn init_pool_8(b:int) -> int =
  let z = (buf_set_u64(b, 17100, 7232611068750885692) & 0) + (buf_set_u64(b, 17108, 8083166775606145641) & 0) + (buf_set_u64(b, 17116, 8303547497404789345) & 0) + (buf_set_u64(b, 17124, 8954353724944048488) & 0) + (buf_set_u64(b, 17132, 6566350778738298702) & 0) + (buf_set_u64(b, 17140, 746874538170133805) & 0) + (buf_set_u64(b, 17148, 7598247071852601376) & 0) + (buf_set_u64(b, 17156, 8303547433181867105) & 0) in
  b + (z & 0);

effect(mmap)
fn init_pool_9(b:int) -> int =
  let z = (buf_set_u64(b, 17164, 8244230953765072756) & 0) + (buf_set_u64(b, 17172, 7232627574306512958) & 0) + (buf_set_u64(b, 17180, 7650821211378578025) & 0) + buf_set_byte(b, 17188, 115) + buf_set_byte(b, 17189, 111) + buf_set_byte(b, 17190, 110) + buf_set_byte(b, 17191, 93) + buf_set_byte(b, 17192, 10) + (buf_set_u64(b, 17194, 6076285368299115335) & 0) + (buf_set_u64(b, 17202, 6865527918861570639) & 0) + (buf_set_u64(b, 17210, 741773688458268233) & 0) + (buf_set_u64(b, 17219, 8319683848551211643) & 0) + buf_set_byte(b, 17227, 34) + buf_set_byte(b, 17228, 58) + buf_set_byte(b, 17229, 34) in
  b + (z & 0);

effect(mmap)
fn init_pool_10(b:int) -> int =
  let z = (buf_set_u64(b, 17230, 3180196960683249475) & 0) + (buf_set_u64(b, 17238, 2480479963308454690) & 0) + buf_set_byte(b, 17246, 58) + buf_set_byte(b, 17247, 34) + (buf_set_u64(b, 17249, 2483283786723372066) & 0) + buf_set_byte(b, 17257, 58) + buf_set_byte(b, 17258, 34) + (buf_set_u64(b, 17260, 3833233334081825826) & 0) + buf_set_byte(b, 17268, 54) + buf_set_byte(b, 17269, 34) + buf_set_byte(b, 17270, 58) + buf_set_byte(b, 17271, 34) + (buf_set_u64(b, 17273, 8313477139750071330) & 0) + (buf_set_u64(b, 17281, 2466321362154840424) & 0) + (buf_set_u64(b, 17290, 7453001534312426530) & 0) in
  b + (z & 0);

effect(mmap)
fn init_pool_11(b:int) -> int =
  let z = buf_set_byte(b, 17298, 101) + buf_set_byte(b, 17299, 100) + buf_set_byte(b, 17300, 34) + buf_set_byte(b, 17301, 58) + (buf_set_u64(b, 17303, 7521960708865597996) & 0) + buf_set_byte(b, 17311, 97) + buf_set_byte(b, 17312, 110) + buf_set_byte(b, 17313, 103) + buf_set_byte(b, 17314, 101) + buf_set_byte(b, 17315, 100) + buf_set_byte(b, 17316, 34) + buf_set_byte(b, 17317, 58) + (buf_set_u64(b, 17319, 7160557803799718946) & 0) + (buf_set_u64(b, 17327, 4189020990097744232) & 0) + buf_set_byte(b, 17336, 125) + buf_set_byte(b, 17337, 10) + (buf_set_u64(b, 17339, 8319683848551211643) & 0) + (buf_set_u64(b, 17347, 5999150255095036450) & 0) + (buf_set_u64(b, 17355, 4848490338686288735) & 0) + buf_set_byte(b, 17363, 84) + buf_set_byte(b, 17364, 34) + buf_set_byte(b, 17365, 44) in
  b + (z & 0);

effect(mmap)
fn init_pool_12(b:int) -> int =
  let z = (buf_set_u64(b, 17366, 2480479963308454690) & 0) + buf_set_byte(b, 17374, 58) + buf_set_byte(b, 17375, 34) + (buf_set_u64(b, 17377, 7162254444797766690) & 0) + (buf_set_u64(b, 17385, 3630297619368273268) & 0) + buf_set_byte(b, 17393, 53) + buf_set_byte(b, 17394, 54) + buf_set_byte(b, 17395, 34) + buf_set_byte(b, 17396, 58) + buf_set_byte(b, 17397, 34) + (buf_set_u64(b, 17399, 7022647164134370338) & 0) + (buf_set_u64(b, 17407, 3906083645759381356) & 0) + buf_set_byte(b, 17415, 34) + buf_set_byte(b, 17416, 58) + buf_set_byte(b, 17417, 34) + (buf_set_u64(b, 17419, 8030040672899836962) & 0) + buf_set_byte(b, 17427, 115) + buf_set_byte(b, 17428, 101) + buf_set_byte(b, 17429, 100) + buf_set_byte(b, 17430, 95) + buf_set_byte(b, 17431, 115) + buf_set_byte(b, 17432, 104) in
  b + (z & 0);

effect(mmap)
fn init_pool_13(b:int) -> int =
  let z = buf_set_byte(b, 17433, 97) + buf_set_byte(b, 17434, 50) + buf_set_byte(b, 17435, 53) + buf_set_byte(b, 17436, 54) + buf_set_byte(b, 17437, 34) + buf_set_byte(b, 17438, 58) + buf_set_byte(b, 17439, 34) + (buf_set_u64(b, 17441, 7022647164134370338) & 0) + (buf_set_u64(b, 17449, 7526464300021669740) & 0) + buf_set_byte(b, 17457, 97) + buf_set_byte(b, 17458, 50) + buf_set_byte(b, 17459, 53) + buf_set_byte(b, 17460, 54) + buf_set_byte(b, 17461, 34) + buf_set_byte(b, 17462, 58) + buf_set_byte(b, 17463, 34) + (buf_set_u64(b, 17465, 8030040672899836962) & 0) + (buf_set_u64(b, 17473, 6874579300446922099) & 0) + (buf_set_u64(b, 17481, 4188970205514393715) & 0) + buf_set_byte(b, 17489, 34) + (buf_set_u64(b, 17491, 2482445941771608620) & 0) + buf_set_byte(b, 17499, 58) in
  b + (z & 0);

effect(mmap)
fn init_pool_14(b:int) -> int =
  let z = buf_set_byte(b, 17500, 91) + buf_set_byte(b, 17502, 93) + buf_set_byte(b, 17503, 125) + buf_set_byte(b, 17504, 10) + (buf_set_u64(b, 17506, 8319683848551211643) & 0) + (buf_set_u64(b, 17514, 2469738726148946466) & 0) + (buf_set_u64(b, 17522, 7813572100839645740) & 0) + buf_set_byte(b, 17530, 34) + buf_set_byte(b, 17531, 58) + buf_set_byte(b, 17532, 34) + (buf_set_u64(b, 17534, 4189022128297484923) & 0) + (buf_set_u64(b, 17543, 7863911818931937836) & 0) + (buf_set_u64(b, 17551, 8386653730491229295) & 0) + buf_set_byte(b, 17559, 117) + buf_set_byte(b, 17560, 97) + buf_set_byte(b, 17561, 108) + buf_set_byte(b, 17562, 34) + buf_set_byte(b, 17563, 58) + buf_set_byte(b, 17564, 34) + buf_set_byte(b, 17566, 44) + buf_set_byte(b, 17567, 34) + buf_set_byte(b, 17568, 111) in
  b + (z & 0);

effect(mmap)
fn init_pool_15(b:int) -> int =
  let z = (buf_set_u64(b, 17569, 2478216063309455984) & 0) + (buf_set_u64(b, 17577, 7809652371581116972) & 0) + buf_set_byte(b, 17585, 34) + buf_set_byte(b, 17586, 58) + buf_set_byte(b, 17587, 34) + (buf_set_u64(b, 17589, 7215393472590586412) & 0) + (buf_set_u64(b, 17597, 8386653730491231333) & 0) + buf_set_byte(b, 17605, 117) + buf_set_byte(b, 17606, 97) + buf_set_byte(b, 17607, 108) + buf_set_byte(b, 17608, 34) + buf_set_byte(b, 17609, 58) + buf_set_byte(b, 17610, 34) + (buf_set_u64(b, 17612, 8030040672899836962) & 0) + buf_set_byte(b, 17620, 115) + buf_set_byte(b, 17621, 101) + buf_set_byte(b, 17622, 100) + buf_set_byte(b, 17623, 34) + buf_set_byte(b, 17624, 58) + buf_set_byte(b, 17625, 34) + buf_set_byte(b, 17627, 34) + buf_set_byte(b, 17628, 125) + buf_set_byte(b, 17630, 123) + buf_set_byte(b, 17631, 34) + buf_set_byte(b, 17632, 115) + buf_set_byte(b, 17633, 116) + buf_set_byte(b, 17634, 97) + buf_set_byte(b, 17635, 116) + buf_set_byte(b, 17636, 117) in
  b + (z & 0);

effect(mmap)
fn init_pool_16(b:int) -> int =
  let z = (buf_set_u64(b, 17637, 6865527917837427315) & 0) + (buf_set_u64(b, 17645, 3180196960683249475) & 0) + (buf_set_u64(b, 17653, 2482725213296354082) & 0) + buf_set_byte(b, 17661, 58) + buf_set_byte(b, 17662, 34) + (buf_set_u64(b, 17664, 7954890079638531106) & 0) + buf_set_byte(b, 17672, 116) + buf_set_byte(b, 17673, 34) + buf_set_byte(b, 17674, 58) + buf_set_byte(b, 17675, 34) + (buf_set_u64(b, 17677, 6874011948500003874) & 0) + buf_set_byte(b, 17685, 114) + buf_set_byte(b, 17686, 111) + buf_set_byte(b, 17687, 111) + buf_set_byte(b, 17688, 116) + buf_set_byte(b, 17689, 34) + buf_set_byte(b, 17690, 58) + buf_set_byte(b, 17691, 34) + (buf_set_u64(b, 17693, 8026097854317734946) & 0) + buf_set_byte(b, 17701, 108) + buf_set_byte(b, 17702, 115) + buf_set_byte(b, 17703, 34) in
  b + (z & 0);

effect(mmap)
fn init_pool_17(b:int) -> int =
  let z = buf_set_byte(b, 17704, 58) + (buf_set_u64(b, 17706, 8319683848551211643) & 0) + (buf_set_u64(b, 17714, 5928237123946822178) & 0) + (buf_set_u64(b, 17722, 2469174749784981833) & 0) + (buf_set_u64(b, 17730, 7813572100839645740) & 0) + buf_set_byte(b, 17738, 115) + buf_set_byte(b, 17739, 34) + buf_set_byte(b, 17740, 58) + (buf_set_u64(b, 17742, 8241417329497612844) & 0) + buf_set_byte(b, 17750, 111) + buf_set_byte(b, 17751, 111) + buf_set_byte(b, 17752, 116) + buf_set_byte(b, 17753, 34) + buf_set_byte(b, 17754, 58) + buf_set_byte(b, 17755, 34) + (buf_set_u64(b, 17757, 3833233334081825826) & 0) + buf_set_byte(b, 17765, 54) + buf_set_byte(b, 17766, 115) + buf_set_byte(b, 17767, 117) + buf_set_byte(b, 17768, 109) + buf_set_byte(b, 17769, 115) + buf_set_byte(b, 17770, 95) in
  b + (z & 0);

effect(mmap)
fn init_pool_18(b:int) -> int =
  let z = (buf_set_u64(b, 17771, 4188970205514393715) & 0) + buf_set_byte(b, 17779, 34) + (buf_set_u64(b, 17781, 7953758699403750434) & 0) + (buf_set_u64(b, 17789, 7306085894352759156) & 0) + (buf_set_u64(b, 17797, 3906083645759381368) & 0) + buf_set_byte(b, 17805, 34) + buf_set_byte(b, 17806, 58) + buf_set_byte(b, 17807, 34) + buf_set_byte(b, 17809, 34) + buf_set_byte(b, 17810, 125) + buf_set_byte(b, 17811, 10) + buf_set_byte(b, 17813, 112) + buf_set_byte(b, 17814, 97) + buf_set_byte(b, 17815, 114) + buf_set_byte(b, 17816, 101) + buf_set_byte(b, 17817, 110) + buf_set_byte(b, 17818, 116) + buf_set_byte(b, 17819, 58) + buf_set_byte(b, 17821, 10) + buf_set_byte(b, 17822, 116) + buf_set_byte(b, 17823, 114) + buf_set_byte(b, 17824, 101) + buf_set_byte(b, 17825, 101) + buf_set_byte(b, 17826, 58) + (buf_set_u64(b, 17828, 8317145080380617482) & 0) + buf_set_byte(b, 17836, 58) + buf_set_byte(b, 17838, 10) + buf_set_byte(b, 17840, 115) + buf_set_byte(b, 17841, 121) in
  b + (z & 0);

effect(mmap)
fn init_pool_19(b:int) -> int =
  let z = (buf_set_u64(b, 17842, 7237123013449048685) & 0) + (buf_set_u64(b, 17850, 3630297617925500021) & 0) + (buf_set_u64(b, 17858, 8313477139748435509) & 0) + (buf_set_u64(b, 17866, 8746563554732302696) & 0) + buf_set_byte(b, 17874, 116) + buf_set_byte(b, 17875, 101) + buf_set_byte(b, 17876, 115) + buf_set_byte(b, 17877, 10) + buf_set_byte(b, 17879, 32) + buf_set_byte(b, 17880, 32) + buf_set_byte(b, 17882, 114) + buf_set_byte(b, 17883, 111) + buf_set_byte(b, 17884, 111) + buf_set_byte(b, 17885, 116) in
  b + (z & 0);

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
  p19;


// ---- Phase 3.1: Merkle-DAG, Structured Conflict Diff, Manifest Materialization ----

effect(mmap)
fn out_json_esc_step(b:int, i:int) -> int =
  let ch = buf_byte(b, buf_u64(b, 2600) + i) in
  ch == 34 ? (let x = out_byte(b, 92) in out_byte(x, 34)) :
  ch == 92 ? (let x = out_byte(b, 92) in out_byte(x, 92)) :
  ch == 9  ? (let x = out_byte(b, 92) in out_byte(x, 116)) :
  ch == 13 ? (let x = out_byte(b, 92) in out_byte(x, 114)) :
  ch < 32  ? out_byte(b, 32) :
  out_byte(b, ch);

effect(mmap)
fn out_json_esc_bytes(b:int, src:int, len:int) -> int =
  let z = (buf_set_u64(b, 2600, src) & 0) + (buf_set_u64(b, 2608, len) & 0) in
  (z & 0) + ((len > 0) ? (iterate(out_json_esc_step, len, b)) : (b));

// Scalar slots for diff:
//   2624=act_pos, 2632=act_len, 2640=prop_pos, 2648=prop_len
//   2656=line_no, 2664=hunk_cnt, 2672=done
effect(mmap)
fn diff_emit_step(b:int, _k:int) -> int =
  let done = buf_u64(b, 2672) in
  let ap = buf_u64(b, 2624) in
  let al = buf_u64(b, 2632) in
  let pp = buf_u64(b, 2640) in
  let pl = buf_u64(b, 2648) in
  (done != 0 || (ap >= al && pp >= pl)) ?
    ((buf_set_u64(b, 2672, 1) & 0) + b) :
  (let a_nl = ap < al ? find_nl(b, 2359296, ap, al) : al in
   let p_nl = pp < pl ? find_nl(b, 262144, pp, pl) : pl in
   let a_end = a_nl < al ? a_nl : al in
   let p_end = p_nl < pl ? p_nl : pl in
   let a_llen = ap < al ? (a_end - ap) : 0 in
   let p_llen = pp < pl ? (p_end - pp) : 0 in
   let a_next = ap < al ? (a_nl < al ? a_nl + 1 : al) : al in
   let p_next = pp < pl ? (p_nl < pl ? p_nl + 1 : pl) : pl in
   let has_a = ap < al ? 1 : 0 in
   let has_p = pp < pl ? 1 : 0 in
   let eq = (has_a != 0 && has_p != 0 && a_llen == p_llen &&
             memeq_at(b, 2359296 + ap, 262144 + pp, a_llen) != 0) ? 1 : 0 in
   let lno = buf_u64(b, 2656) + 1 in
   let hc = buf_u64(b, 2664) in
   let z = buf_set_u64(b, 2624, a_next) + buf_set_u64(b, 2640, p_next) + buf_set_u64(b, 2656, lno) in
   (eq != 0 || hc >= 64) ? b :
   (let b0 = hc > 0 ? out_byte(b, 44) : b in
    let b1 = out_cstr(b0, 17534) in
    let b2 = out_i64(b1, lno) in
    let op_str = (has_a != 0 && has_p != 0) ? 17543 :
                 (has_p != 0 ? 17566 : 17589) in
    let b3 = out_cstr(b2, op_str) in
    let b4 = has_a != 0 ? out_json_esc_bytes(b3, 2359296 + ap, a_llen > 200 ? 200 : a_llen) : b3 in
    let b5 = out_cstr(b4, 17612) in
    let b6 = has_p != 0 ? out_json_esc_bytes(b5, 262144 + pp, p_llen > 200 ? 200 : p_llen) : b5 in
    let b7 = out_cstr(b6, 17627) in
    let z2 = buf_set_u64(b7, 2664, hc + 1) in
    b7));

effect(mmap)
fn emit_conflict_hunks(b:int, act_len:int, prop_len:int) -> int =
  let z = buf_set_u64(b, 2624, 0) + buf_set_u64(b, 2632, act_len) +
          buf_set_u64(b, 2640, 0) + buf_set_u64(b, 2648, prop_len) +
          buf_set_u64(b, 2656, 0) + buf_set_u64(b, 2664, 0) + buf_set_u64(b, 2672, 0) in
  iterate(diff_emit_step, 4096, b) + (z & 0);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn ensure_dag_dirs(b:int, store:int) -> int =
  ensure_store_dirs(b, store) != 0 ? -1 :
  (let b1 = build_path4(b, 11648, store, 16693, 0, 0) in
   mkdir_ok(b1, 11648));

effect(mmap, openat, fstat, read, close)
fn read_file_into(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = openat_ro_nf(b, path_off) in
  fd < 0 ? -1 :
  (let sz = fstat_size(b, fd) in
   (sz < 0 || sz > cap) ? (let c0 = sys_close(fd) in -1) :
   (let nr = sz > 0 ? read_all(b, fd, dst_off, sz) : 0 in
    let c0 = sys_close(fd) in
    nr >= 0 ? nr : -1));

// Read current object bytes into G_ACT (2359296) given act_sha_hex at 13184
effect(mmap, openat, fstat, read, close)
fn load_actual_obj(b:int, store:int) -> int =
  let b1 = make_shard2(b, 13704, 13184) in
  let b2 = make_sha_file(b1, 12672, 13184, 16697) in
  let b3 = build_path4(b2, 8704, store, 16398, 13704, 12672) in
  read_file_into(b3, 8704, 2359296, 1048576);

// cas-put <store> <symbol> <file> --expect-sha256 <hex|NONE> [--json]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_cas_put(b:int) -> int =
  let argc = cli_argc() in
  argc < 7 ? (let e = emit_err(b, 16788, 16605, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let b3 = copy_argv(b2, 4, 14480) in
   let b4 = copy_argv(b3, 5, 12672) in
   seq_at(b4, 12672, 16658, 32) == 0 ?
     (let e = emit_err(b4, 16788, 12672, 16854) in (e >= 0 ? 2 : 2)) :
   (let b5 = copy_argv(b4, 6, 15104) in
    let prop_len = read_file_into(b5, 14480, 262144, 1048576) in
    prop_len < 0 ?
      (let e = emit_err(b5, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) :
    (ensure_dag_dirs(b5, 8192) != 0 ?
      (let e = emit_err(b5, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let symlen = slen_at(b5, 8500000, 256) in
     let b6 = sha256_hex_at(b5, 8500000, symlen, 12800) in
     let b7 = sha256_hex_at(b6, 262144, prop_len, 12928) in
     let b8 = compute_sig_sha(b7, 262144, prop_len, 13056) in
     let b9 = make_shard2(b8, 13696, 12800) in
     let b10 = make_shard2(b9, 13704, 12928) in
     let b11 = build_path4(b10, 10624, 8192, 16398, 13704, 0) in
     let b12 = build_path4(b11, 11136, 8192, 16406, 13696, 0) in
     let b13 = build_path4(b12, 11648, 8192, 16411, 13696, 0) in
     (mkdir_ok(b13, 10624) != 0 || mkdir_ok(b13, 11136) != 0 || mkdir_ok(b13, 11648) != 0) ?
       (let e = emit_err(b13, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
     (let b14 = make_sha_file(b13, 12672, 12800, 16702) in
      let b15 = build_path4(b14, 9600, 8192, 16411, 13696, 12672) in
      acquire_lease(b15, 9600) != 0 ?
        (let e = emit_err(b15, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) :
      (let b16 = make_sha_file(b15, 12672, 12800, 16551) in
       let b17 = build_path4(b16, 10112, 8192, 16406, 13696, 12672) in
       let has_prev = read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
       let prev_str = has_prev != 0 ? 13184 : 16683 in
       seq_at(b17, 15104, prev_str, 128) == 0 ?
         // SAME-SYMBOL COLLISION -> emit deterministic structured conflict diff JSON!
         (let ul = sys_unlink(b17 + 9600) in
          let act_len = has_prev != 0 ? load_actual_obj(b17, 8192) : 0 in
          let al_ok = act_len >= 0 ? act_len : 0 in
          let abi_ch = (has_prev == 0 || seq_at(b17, 13312, 13056, 65) == 0) ? 1 : 0 in
          let bo = out_reset(b17) in
          let bo1 = out_cstr(bo, 17339) in
          let bo2 = out_cstr(bo1, 8500000) in
          let bo3 = out_cstr(bo2, 17377) in
          let bo4 = out_cstr(bo3, 15104) in
          let bo5 = out_cstr(bo4, 17399) in
          let bo6 = out_cstr(bo5, prev_str) in
          let bo7 = out_cstr(bo6, 17419) in
          let bo8 = out_bytes(bo7, 12928, 64) in
          let bo9 = out_cstr(bo8, 17441) in
          let bo10 = has_prev != 0 ? out_bytes(bo9, 13312, 64) : out_cstr(bo9, 16683) in
          let bo11 = out_cstr(bo10, 17465) in
          let bo12 = out_bytes(bo11, 13056, 64) in
          let bo13 = out_cstr(bo12, 17319) in
          let bo14 = out_i64(bo13, abi_ch) in
          let bo15 = out_cstr(bo14, 17491) in
          let bo16 = emit_conflict_hunks(bo15, al_ok, prop_len) in
          let bo17 = out_cstr(bo16, 17502) in
          let fl = out_flush(bo17, 1) in
          3) :
       // CAS MATCH -> atomic object & ref commit!
       (let b18 = make_sha_file(b17, 12672, 12928, 16697) in
        let b19 = build_path4(b18, 8704, 8192, 16398, 13704, 12672) in
        let ow_rc = write_file_atomic(b19, 10624, 8704, 262144, prop_len, 1) in
        ow_rc != 0 ?
          (let ul = sys_unlink(b19 + 9600) in
           let e = emit_err(b19, 16783, 8704, 16820) in
           1) :
        (let p0 = buf_app_bytes(b19, 15376, 0, 12928, 64, 508) in
         let p1 = buf_app_u8(b19, 15376, p0, 9, 508) in
         let p2 = buf_app_cstr(b19, 15376, p1, 8500000, 508) in
         let p3 = buf_app_u8(b19, 15376, p2, 9, 508) in
         let p4 = buf_app_bytes(b19, 15376, p3, 13056, 64, 508) in
         let p4t = buf_app_u8(b19, 15376, p4, 9, 508) in
         let p4s = buf_append_i64(b19, 15376, p4t, prop_len) in
         let p5 = buf_app_u8(b19, 15376, p4s, 10, 510) in
         let rw_rc = write_file_atomic(b19, 11136, 10112, 15376, p5, 1) in
         let ul = sys_unlink(b19 + 9600) in
         let b_ri = rw_rc == 0 ? build_path4(b19, 12160, 8192, 16693, 19584, 0) : b19 in
         let ul_ri = rw_rc == 0 ? sys_unlink(b_ri + 12160) : 0 in
         rw_rc != 0 ?
           (let e = emit_err(b19, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
         (let changed = (has_prev == 0 || seq_at(b19, 13184, 12928, 65) == 0) ? 1 : 0 in
          let abi_ch = (has_prev == 0 || seq_at(b19, 13312, 13056, 65) == 0) ? 1 : 0 in
          let bo = out_reset(b19) in
          let bo1 = out_cstr(bo, 17219) in
          let bo2 = out_cstr(bo1, 8500000) in
          let bo3 = out_cstr(bo2, 17249) in
          let bo4 = out_cstr(bo3, prev_str) in
          let bo5 = out_cstr(bo4, 17260) in
          let bo6 = out_bytes(bo5, 12928, 64) in
          let bo7 = out_cstr(bo6, 17273) in
          let bo8 = out_bytes(bo7, 13056, 64) in
          let bo9 = out_cstr(bo8, 17290) in
          let bo10 = out_i64(bo9, changed) in
          let bo11 = out_cstr(bo10, 17303) in
          let bo12 = out_i64(bo11, abi_ch) in
          let bo13 = out_cstr(bo12, 17336) in
          let fl = out_flush(bo13, 1) in
          0)))))))));

// diff <store> <symbol> <proposed_file> [--json]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_diff(b:int) -> int =
  let argc = cli_argc() in
  argc < 5 ? (let e = emit_err(b, 16788, 16613, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let b3 = copy_argv(b2, 4, 14480) in
   let prop_len = read_file_into(b3, 14480, 262144, 1048576) in
   prop_len < 0 ? (let e = emit_err(b3, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) :
   (let symlen = slen_at(b3, 8500000, 256) in
    let b4 = sha256_hex_at(b3, 8500000, symlen, 12800) in
    let b5 = sha256_hex_at(b4, 262144, prop_len, 12928) in
    let b6 = compute_sig_sha(b5, 262144, prop_len, 13056) in
    let b7 = make_shard2(b6, 13696, 12800) in
    let b8 = make_sha_file(b7, 12672, 12800, 16551) in
    let b9 = build_path4(b8, 10112, 8192, 16406, 13696, 12672) in
    let has_prev = read_ref_record(b9, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
    let act_len = has_prev != 0 ? load_actual_obj(b9, 8192) : 0 in
    let al_ok = act_len >= 0 ? act_len : 0 in
    let abi_ch = (has_prev == 0 || seq_at(b9, 13312, 13056, 65) == 0) ? 1 : 0 in
    let bo = out_reset(b9) in
    let bo1 = out_cstr(bo, 17506) in
    let bo2 = out_cstr(bo1, 8500000) in
    let bo3 = out_cstr(bo2, 17399) in
    let bo4 = has_prev != 0 ? out_bytes(bo3, 13184, 64) : out_cstr(bo3, 16683) in
    let bo5 = out_cstr(bo4, 17419) in
    let bo6 = out_bytes(bo5, 12928, 64) in
    let bo7 = out_cstr(bo6, 17441) in
    let bo8 = has_prev != 0 ? out_bytes(bo7, 13312, 64) : out_cstr(bo7, 16683) in
    let bo9 = out_cstr(bo8, 17465) in
    let bo10 = out_bytes(bo9, 13056, 64) in
    let bo11 = out_cstr(bo10, 17319) in
    let bo12 = out_i64(bo11, abi_ch) in
    let bo13 = out_cstr(bo12, 17491) in
    let bo14 = emit_conflict_hunks(bo13, al_ok, prop_len) in
    let bo15 = out_cstr(bo14, 17502) in
    let fl = out_flush(bo15, 1) in
    0));

// Emit sorted G_REFS into G_SNAP (1310720)
// Scalar 2504 = snap_pos
// Phase 3.4: fast 8-byte SHA64 append + adaptive short-cap cstr append
effect(mmap)
fn buf_app_sha64_fast(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  pos + 64 > cap ? buf_app_bytes(b, dst, pos, src, 64, cap) :
  (let d = dst + pos in
   let z0 = buf_set_u64(b, d, buf_u64(b, src)) in
   let z1 = buf_set_u64(b, d + 8, buf_u64(b, src + 8)) + (z0 & 0) in
   let z2 = buf_set_u64(b, d + 16, buf_u64(b, src + 16)) + (z1 & 0) in
   let z3 = buf_set_u64(b, d + 24, buf_u64(b, src + 24)) + (z2 & 0) in
   let z4 = buf_set_u64(b, d + 32, buf_u64(b, src + 32)) + (z3 & 0) in
   let z5 = buf_set_u64(b, d + 40, buf_u64(b, src + 40)) + (z4 & 0) in
   let z6 = buf_set_u64(b, d + 48, buf_u64(b, src + 48)) + (z5 & 0) in
   let z7 = buf_set_u64(b, d + 56, buf_u64(b, src + 56)) + (z6 & 0) in
   let z8 = buf_set_byte(b, d + 64, 0) + (z7 & 0) in
   (pos + 64));

effect(mmap)
fn slen_fast(b:int, src:int) -> int =
  let b15 = buf_byte(b, src + 15) in
  b15 == 0 ? slen_at(b, src, 16) :
  (buf_byte(b, src + 31) == 0 ? slen_at(b, src, 32) :
   (buf_byte(b, src + 63) == 0 ? slen_at(b, src, 64) : slen_at(b, src, 512)));

effect(mmap)
fn buf_app_cstr_fast(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  let len = slen_fast(b, src) in
  buf_app_bytes(b, dst, pos, src, len, cap);

effect(mmap)
fn snap_emit_row(b:int, i:int) -> int =
  let pos = buf_u64(b, 2504) in
  let ent = 6553600 + i * 320 in
  let p1 = buf_app_cstr_fast(b, 1310720, pos, ent + 144, 1048000) in
  let p2 = buf_app_u8(b, 1310720, p1, 9, 1048000) in
  let p3 = buf_app_sha64_fast(b, 1310720, p2, ent, 1048000) in
  let p4 = buf_app_u8(b, 1310720, p3, 9, 1048000) in
  let p5 = buf_app_sha64_fast(b, 1310720, p4, ent + 72, 1048000) in
  let p6 = buf_app_u8(b, 1310720, p5, 10, 1048570) in
  ((buf_set_u64(b, 2504, p6) & 0) & 0) + (b);

// Emit SHA256SUMS into G_SNAP (1310720)
// Scalar 2504 = sums_pos
effect(mmap)
fn sums_emit_row(b:int, i:int) -> int =
  let pos = buf_u64(b, 2504) in
  let ent = 6553600 + i * 320 in
  let p1 = buf_app_sha64_fast(b, 1310720, pos, ent, 1048000) in
  let p2a = buf_app_u8(b, 1310720, p1, 32, 1048000) in
  let p2 = buf_app_u8(b, 1310720, p2a, 32, 1048000) in
  let p3 = buf_app_cstr_fast(b, 1310720, p2, ent + 144, 1048000) in
  let p4 = buf_app_u8(b, 1310720, p3, 10, 1048570) in
  ((buf_set_u64(b, 2504, p4) & 0) & 0) + (b);

// Find last '.' or '/' in symbol name for module extraction
effect(mmap)
fn mod_split_step(b:int, i:int) -> int =
  let ch = buf_byte(b, buf_u64(b, 2680) + i) in
  (ch == 46 || ch == 47) ? (((buf_set_u64(b, 2688, i) & 0) & 0) + b) : b;

// Emit semantic_index.tsv into G_IDX (3407872)
// Scalar 2512 = idx_pos
effect(mmap, openat, fstat, close)
fn idx_emit_row(b:int, i:int) -> int =
  let pos = buf_u64(b, 2512) in
  let ent = 6553600 + i * 320 in
  let sym_off = ent + 144 in
  let symlen = slen_fast(b, sym_off) in
  let z0 = (buf_set_u64(b, 2680, sym_off) & 0) + (buf_set_u64(b, 2688, -1) & 0) in
  let b1 = (z0 & 0) + ((symlen > 0) ? (iterate(mod_split_step, symlen, b)) : (b)) in
  let dot = buf_u64(b1, 2688) in
  // Phase 3.9: use cached object size from ref record (ent+304); fallback to openat+fstat+close for legacy 3-col refs
  let c_sz = buf_u64(b1, ent + 304) in
  let b4 = c_sz >= 0 ? b1 :
    (let b2 = make_shard2(b1, 13704, ent) in
     let b3 = make_sha_file(b2, 12672, ent, 16697) in
     build_path4(b3, 8704, 8192, 16398, 13704, 12672)) in
  let sz = c_sz >= 0 ? c_sz :
    (let fd = openat_ro_nf(b4, 8704) in
     fd >= 0 ? (let s = fstat_size(b4, fd) in let c0 = sys_close(fd) in s) : 0) in
  let sz_ok = sz >= 0 ? sz : 0 in
  let p1 = buf_app_bytes(b4, 3407872, pos, sym_off, symlen, 1048000) in
  let p2 = buf_app_u8(b4, 3407872, p1, 9, 1048000) in
  let p3 = dot > 0 ? buf_app_bytes(b4, 3407872, p2, sym_off, dot, 1048000) :
                     buf_app_cstr_fast(b4, 3407872, p2, 17882, 1048000) in
  let p4 = buf_app_u8(b4, 3407872, p3, 9, 1048000) in
  let p5 = buf_app_sha64_fast(b4, 3407872, p4, ent, 1048000) in
  let p6 = buf_app_u8(b4, 3407872, p5, 9, 1048000) in
  let p7 = buf_app_sha64_fast(b4, 3407872, p6, ent + 72, 1048000) in
  let p8 = buf_app_u8(b4, 3407872, p7, 9, 1048000) in
  let p9 = buf_append_i64(b4, 3407872, p8, sz_ok) in
  let p10 = buf_app_u8(b4, 3407872, p9, 10, 1048570) in
  ((buf_set_u64(b4, 2512, p10) & 0) & 0) + (b4);

// dag-commit <store> [--parent <sha|HEAD|NONE>] [--json]
// Phase 3.11: Sorted flat Ref Bundle Cache (<store>/dag/REFS_INDEX)
// Format: <sha64>\t<name>\t<sig64>\t<obj_size_or_empty>\n
// Scalar slots: 3064=pos, 3072=len, 3080=cnt, 3088=ok, 3096=ridx_verified
effect(mmap)
fn ridx_emit_row(b:int, i:int) -> int =
  let pos = buf_u64(b, 2504) in
  let ent = 6553600 + i * 320 in
  let p1 = buf_app_sha64_fast(b, 1310720, pos, ent, 1048000) in
  let p2 = buf_app_u8(b, 1310720, p1, 9, 1048000) in
  let p3 = buf_app_cstr_fast(b, 1310720, p2, ent + 144, 1048000) in
  let p4 = buf_app_u8(b, 1310720, p3, 9, 1048000) in
  let p5 = buf_app_sha64_fast(b, 1310720, p4, ent + 72, 1048000) in
  let p6 = buf_app_u8(b, 1310720, p5, 9, 1048000) in
  let csz = buf_u64(b, ent + 304) in
  let p7 = csz >= 0 ? buf_append_i64(b, 1310720, p6, csz) : p6 in
  let p8 = buf_app_u8(b, 1310720, p7, 10, 1048570) in
  ((buf_set_u64(b, 2504, p8) & 0) & 0) + (b);

effect(mmap)
fn ridx_parse_step(b:int, iter_i:int) -> int =
  let ok = buf_u64(b, 3088) in
  let pos = buf_u64(b, 3064) in
  let len = buf_u64(b, 3072) in
  (ok == 0 || pos >= len) ? b :
  ((pos + 132 >= len || buf_byte(b, 1310720 + pos + 64) != 9) ?
     ((buf_set_u64(b, 3088, 0) & 0) + b) :
   (let q1 = pos + 65 in
    let lim2 = (q1 + 161) < len ? (q1 + 161) : len in
    let p2 = find_tab_or_nl(b, 1310720, q1, lim2) in
    let l1 = p2 - q1 in
    (l1 <= 0 || l1 >= 160 || p2 >= len || buf_byte(b, 1310720 + p2) != 9) ?
      ((buf_set_u64(b, 3088, 0) & 0) + b) :
    (let q2 = p2 + 1 in
     let p3 = q2 + 64 in
     (p3 >= len) ?
       ((buf_set_u64(b, 3088, 0) & 0) + b) :
     (let t3 = buf_byte(b, 1310720 + p3) in
      (t3 != 9 && t3 != 10) ?
        ((buf_set_u64(b, 3088, 0) & 0) + b) :
      (let q3 = t3 == 9 ? (p3 + 1) : -1 in
       let lim4 = q3 >= 0 ? (((q3 + 22) < len) ? (q3 + 22) : len) : p3 in
       let p4 = q3 >= 0 ? find_tab_or_nl(b, 1310720, q3, lim4) : p3 in
       (p4 >= len || buf_byte(b, 1310720 + p4) != 10) ?
         ((buf_set_u64(b, 3088, 0) & 0) + b) :
       (let cnt = buf_u64(b, 3080) in
        cnt >= 5000 ? ((buf_set_u64(b, 3088, 0) & 0) + b) :
        (let csz = q3 >= 0 ? parse_dec_at(b, 1310720, q3, p4) : -1 in
         let ent = 6553600 + cnt * 320 in
         let b1 = copy_bytes(b, ent, 1310720 + pos, 64) in
         let z1 = buf_set_byte(b1, ent + 64, 0) in
         let b2 = (z1 & 0) + (copy_bytes(b1, ent + 144, 1310720 + q1, l1)) in
         let z2 = buf_set_byte(b2, ent + 144 + l1, 0) in
         let b3 = (z2 & 0) + (copy_bytes(b2, ent + 72, 1310720 + q2, 64)) in
         let z3 = buf_set_byte(b3, ent + 136, 0) + buf_set_u64(b3, ent + 304, csz) + buf_set_u64(b3, 3080, cnt + 1) + buf_set_u64(b3, 3064, p4 + 1) in
         (z3 & 0) + b3)))))));

effect(mmap, openat, read, close)

fn load_refs_index(b:int, store:int) -> int =
  let b1 = build_path4(b, 10112, store, 16693, 19584, 0) in
  let sz = read_ref_fast(b1, 10112, 1310720, 1048000) in
  (sz <= 0 || sz >= 1048000 || buf_byte(b1, 1310720 + sz - 1) != 10) ? -1 :
  (let z0 = buf_set_byte(b1, 1310720 + sz, 0) + buf_set_u64(b1, 3064, 0) + buf_set_u64(b1, 3072, sz) + buf_set_u64(b1, 3080, 0) + buf_set_u64(b1, 3088, 1) in
   let b2 = iterate(ridx_parse_step, 5000, b1) + (z0 & 0) in
   let ok = buf_u64(b2, 3088) in
   let pos = buf_u64(b2, 3064) in
   let cnt = buf_u64(b2, 3080) in
   (ok == 1 && pos == sz && cnt > 0) ? (let _w = buf_set_u64(b2, 2176, cnt) in 0) : -1);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_dag_commit(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 16618, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   ensure_dag_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   // Resolve parent (default: read HEAD if exists else NONE)
   (let b_hd = build_path4(b1, 10112, 8192, 16688, 0, 0) in
    let hlen = read_small_file(b_hd, 10112, 13840, 80) in
    let b_p0 = (hlen >= 64) ?
      (let z = buf_set_byte(b_hd, 13840 + 64, 0) in b_hd + (z & 0)) :
      (let p0 = buf_app_cstr(b_hd, 13840, 0, 16683, 64) in
       let z = buf_set_byte(b_hd, 13840 + p0, 0) in b_hd + (z & 0)) in
    let b_p = (argc >= 5 && (let bx = copy_argv(b_p0, 3, 12672) in seq_at(bx, 12672, 16674, 16) != 0)) ?
      copy_argv(b_p0, 4, 13840) : b_p0 in
    collect_refs(b_p, 8192) != 0 ?
      (let e = emit_err(b_p, 16783, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b2 = sort_refs_by_name(b_p) in
     let cnt = buf_u64(b2, 2176) in
     let z0 = (buf_set_u64(b2, 2504, 0) & 0) in
     let b3 = (z0 & 0) + ((cnt > 0) ? (iterate(snap_emit_row, cnt, b2)) : (b2)) in
     let slen = buf_u64(b3, 2504) in
     let b4 = sha256_hex_at(b3, 1310720, slen, 13968) in
     // Write immutable snapshot compatible with gs_symstore_cas.elf
     let b5 = build_path4(b4, 11648, 8192, 16418, 0, 0) in
     let b6 = make_sha_file(b5, 12672, 13968, 16709) in
     let b7 = build_path4(b6, 10112, 8192, 16418, 12672, 0) in
     let ex = openat_ro_nf(b7, 10112) in
     let sw_rc = ex >= 0 ? (let c0 = sys_close(ex) in 0) :
                 write_file_atomic(b7, 11648, 10112, 1310720, slen, 1) in
     sw_rc != 0 ? (let e = emit_err(b7, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
     // Build DAG commit node
     (let d0 = buf_app_cstr(b7, 8500000, 0, 17813, 480) in
      let d1 = buf_app_cstr(b7, 8500000, d0, 13840, 480) in
      let d2 = buf_app_cstr(b7, 8500000, d1, 17821, 480) in
      let d3 = buf_app_bytes(b7, 8500000, d2, 13968, 64, 480) in
      let d4 = buf_app_cstr(b7, 8500000, d3, 17828, 480) in
      let d5 = buf_append_i64(b7, 8500000, d4, cnt) in
      let d6 = buf_app_cstr(b7, 8500000, d5, 17838, 490) in
      let b8 = sha256_hex_at(b7, 8500000, d6, 14096) in
      let b9 = build_path4(b8, 11648, 8192, 16693, 0, 0) in
      let b10 = make_sha_file(b9, 12672, 14096, 16715) in
      let b11 = build_path4(b10, 10112, 8192, 16693, 12672, 0) in
      let dw_rc = write_file_atomic(b11, 11648, 10112, 8500000, d6, 1) in
      dw_rc != 0 ? (let e = emit_err(b11, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
      // Update HEAD and TREE_HEAD atomically + pre-compute SHA256SUMS digest (.scache)
      (let z1 = buf_set_byte(b11, 14096 + 64, 10) + buf_set_byte(b11, 13968 + 64, 10) in
       let b12 = (z1 & 0) + (build_path4(b11, 10112, 8192, 16688, 0, 0)) in
       let hw_rc = write_file_atomic(b12, 8192, 10112, 14096, 65, 1) in
       let b12t = (hw_rc & 0) + (build_path4(b12, 10112, 8192, 19550, 0, 0)) in
       let tw_rc = write_file_atomic(b12t, 8192, 10112, 13968, 65, 1) in
       (hw_rc != 0 || tw_rc != 0) ? (let e = emit_err(b12t, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
       (let z_sc = buf_set_byte(b12t, 13968 + 64, 0) + (buf_set_u64(b12t, 2504, 0) & 0) in
        let b_s1 = (z_sc & 0) + ((cnt > 0) ? (iterate(sums_emit_row, cnt, b12t)) : (b12t)) in
        let s_len = buf_u64(b_s1, 2504) in
        let b_s2 = sha256_hex_at(b_s1, 1310720, s_len, 14224) in
        let b_st = scache_compute_tag(b_s2, 13968, 14224, 14224 + 65) in
        let z_sn = buf_set_byte(b_st, 14224 + 64, 10) + buf_set_byte(b_st, 14224 + 81, 10) in
        let b_s3 = (z_sn & 0) + (make_sha_file(b_st, 12672, 13968, 19576)) in
        let b_s4 = build_path4(b_s3, 11648, 8192, 16693, 0, 0) in
        let b_s5 = build_path4(b_s4, 10112, 8192, 16693, 12672, 0) in
        let sc_rc = write_file_atomic(b_s5, 11648, 10112, 14224, 82, 0) in
        sc_rc != 0 ? (let e = emit_err(b_s5, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
        (let z_ri = (buf_set_u64(b_s5, 2504, 0) & 0) in
         let b_ri1 = (z_ri & 0) + ((cnt > 0) ? (iterate(ridx_emit_row, cnt, b_s5)) : (b_s5)) in
         let ri_len = buf_u64(b_ri1, 2504) in
         let b_ri2 = build_path4(b_ri1, 10112, 8192, 16693, 19584, 0) in
         let ri_rc = ri_len > 0 ? write_file_atomic(b_ri2, 11648, 10112, 1310720, ri_len, 0) : 0 in
        (let bo = out_reset(b_s5) in
         let bo1 = out_cstr(bo, 17630) in
         let bo2 = out_bytes(bo1, 14096, 64) in
         let bo3 = out_cstr(bo2, 17664) in
         let bo4 = out_cstr(bo3, 13840) in
         let bo5 = out_cstr(bo4, 17677) in
         let bo6 = out_bytes(bo5, 13968, 64) in
         let bo7 = out_cstr(bo6, 17693) in
         let bo8 = out_i64(bo7, cnt) in
         let bo9 = out_cstr(bo8, 17336) in
         let fl = out_flush(bo9, 1) in
         0))))))));

// materialize <store> <out_dir> [--json]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_materialize(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 16629, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8501000) in
   mkdir_ok(b2, 8501000) != 0 ?
     (let e = emit_err(b2, 16762, 8501000, 16820) in (e >= 0 ? 1 : 1)) :
   (let ridx_rc = load_refs_index(b2, 8192) in
    let b_ri = ridx_rc == 0 ?
      (let z_r0 = buf_set_u64(b2, 2504, 0) in
       let rcnt = buf_u64(b2, 2176) in
       let b_rs = (z_r0 & 0) + ((rcnt > 0) ? (iterate(snap_emit_row, rcnt, b2)) : (b2)) in
       let rsl = buf_u64(b_rs, 2504) in
       let b_rt = build_path4(b_rs, 10112, 8192, 19550, 0, 0) in
       let rthl = read_ref_fast(b_rt, 10112, 13968, 80) in
       let rhit = (rthl >= 64) ?
         (let zrt = buf_set_byte(b_rt, 13968 + 64, 0) in
          let b_rsf = (zrt & 0) + (make_sha_file(b_rt, 12672, 13968, 16709)) in
          let b_rsp = build_path4(b_rsf, 10112, 8192, 16418, 12672, 0) in
          let rcl = read_file_into(b_rsp, 10112, 2359296, 1048576) in
          (rcl == rsl && memeq_fast(b_rsp, 1310720, 2359296, rsl) == 1) ? 1 : 0) : 0 in
       ((buf_set_u64(b_rt, 3096, rhit) & 0) + b_rt)) :
      ((buf_set_u64(b2, 3096, 0) & 0) + b2) in
    let fast_ok = buf_u64(b_ri, 3096) in
    let fb_err = fast_ok == 1 ? 0 : collect_refs(b_ri, 8192) in
    fb_err != 0 ?
      (let e = emit_err(b_ri, 16783, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b3 = fast_ok == 1 ? b_ri : sort_refs_by_name(b_ri) in
     let cnt = buf_u64(b3, 2176) in
     // 1. Canonical snapshot merkle root (skip redundant SHA-256 when byte-identical to TREE_HEAD snapshot)
     let z0 = fast_ok == 1 ? 0 : buf_set_u64(b3, 2504, 0) in
     let b4 = fast_ok == 1 ? b3 : (cnt > 0 ? iterate(snap_emit_row, cnt, b3) : b3) in
     let snap_len = buf_u64(b4, 2504) in
     let b_th = fast_ok == 1 ? b4 : build_path4(b4, 10112, 8192, 19550, 0, 0) in
     let th_len = fast_ok == 1 ? 64 : read_ref_fast(b_th, 10112, 13968, 80) in
     let snap_hit = fast_ok == 1 ? 1 : ((th_len >= 64) ?
       (let zt = buf_set_byte(b_th, 13968 + 64, 0) in
        let b_sf = (zt & 0) + (make_sha_file(b_th, 12672, 13968, 16709)) in
        let b_sp = build_path4(b_sf, 10112, 8192, 16418, 12672, 0) in
        let clen = read_file_into(b_sp, 10112, 2359296, 1048576) in
        (clen == snap_len && memeq_fast(b_sp, 1310720, 2359296, snap_len) == 1) ? 1 : 0) : 0) in
     let b5 = snap_hit == 1 ? b_th : sha256_hex_at(b_th, 1310720, snap_len, 13968) in
    let z1 = buf_set_byte(b5, 13968 + 64, 10) in
    let b6 = (z1 & 0) + (build_path4(b5, 10112, 8501000, 16750, 0, 0)) in
    let mr_rc = write_file_atomic(b6, 8501000, 10112, 13968, 65, 1) in
    mr_rc != 0 ? (let e = emit_err(b6, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
    // Check content-addressed digest cache for SHA256SUMS + semantic_index.tsv when snap matched
    (let z_nul = buf_set_byte(b6, 13968 + 64, 0) in
     let b_mc = (z_nul & 0) + (make_sha_file(b6, 12672, 13968, 19564)) in
     let b_mp = build_path4(b_mc, 11648, 8192, 16693, 12672, 0) in
     let mc_len = snap_hit == 1 ? read_small_file(b_mp, 11648, 14480, 160) : -1 in
     let mc_hit = mc_len == 130 ? 1 : 0 in
     let b_c1 = mc_hit == 1 ? copy_bytes(b_mp, 14224, 14480, 64) : b_mp in
     let b_c2 = mc_hit == 1 ? copy_bytes(b_c1, 14352, 14480 + 65, 64) : b_c1 in
     let z_c = mc_hit == 1 ? (buf_set_byte(b_c2, 14224 + 64, 0) + buf_set_byte(b_c2, 14352 + 64, 0)) : 0 in
     // Check pre-computed SHA256SUMS digest (.scache, 82 B with integrity tag) from dag-commit when cold
     let b_sc = (z_c & 0) + ((snap_hit == 1 && mc_hit == 0) ? (make_sha_file(b_c2, 12672, 13968, 19576)) : (b_c2)) in
     let b_sp2 = (snap_hit == 1 && mc_hit == 0) ? build_path4(b_sc, 10624, 8192, 16693, 12672, 0) : b_sc in
     let sc_len = (snap_hit == 1 && mc_hit == 0) ? read_small_file(b_sp2, 10624, 14480, 100) : -1 in
     let sc_fmt = (sc_len == 82 && buf_byte(b_sp2, 14480 + 64) == 10 && buf_byte(b_sp2, 14480 + 81) == 10) ? 1 : 0 in
     let b_stg = sc_fmt == 1 ? scache_compute_tag(b_sp2, 13968, 14480, 14600) : b_sp2 in
     let sc_ok = (sc_fmt == 1 && memeq_fast(b_stg, 14480 + 65, 14600, 16) == 1) ? 1 : 0 in
     let b_sc_cp = sc_ok == 1 ? copy_bytes(b_stg, 14224, 14480, 64) : b_stg in
     let sc_hit = (mc_hit == 1 || sc_ok == 1) ? 1 : 0 in
     let z_sc0 = sc_ok == 1 ? buf_set_byte(b_sc_cp, 14224 + 64, 0) : 0 in
     // 2. SHA256SUMS
     let z2 = buf_set_u64(b_sc_cp, 2504, 0) + (z_sc0 & 0) in
     let b7 = (z2 & 0) + ((cnt > 0) ? (iterate(sums_emit_row, cnt, b_sc_cp)) : (b_sc_cp)) in
     let sums_len = buf_u64(b7, 2504) in
     let b8 = sc_hit == 1 ? b7 : sha256_hex_at(b7, 1310720, sums_len, 14224) in
     let b9 = build_path4(b8, 10112, 8501000, 16720, 0, 0) in
     let sm_rc = write_file_atomic(b9, 8501000, 10112, 1310720, sums_len, 1) in
     sm_rc != 0 ? (let e = emit_err(b9, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
     // 3. semantic_index.tsv
     (let ih = buf_app_cstr(b9, 3407872, 0, 17840, 1048000) in
      let z3 = buf_set_u64(b9, 2512, ih) in
      let b10 = (z3 & 0) + ((cnt > 0) ? (iterate(idx_emit_row, cnt, b9)) : (b9)) in
      let idx_len = buf_u64(b10, 2512) in
      let b11 = mc_hit == 1 ? b10 : sha256_hex_at(b10, 3407872, idx_len, 14352) in
      let b11c = (snap_hit == 1 && mc_hit == 0) ?
        (let bw0 = copy_bytes(b11, 14480, 14224, 64) in
         let bw1 = copy_bytes(bw0, 14480 + 65, 14352, 64) in
         let zw = buf_set_byte(bw1, 14480 + 64, 10) + buf_set_byte(bw1, 14480 + 129, 10) in
         let b_dp = (zw & 0) + (build_path4(bw1, 10624, 8192, 16693, 0, 0)) in
         let cw = write_file_atomic(b_dp, 10624, 11648, 14480, 130, 0) in
         b_dp) : b11 in
      let b12 = build_path4(b11c, 10112, 8501000, 16731, 0, 0) in
      let ix_rc = write_file_atomic(b12, 8501000, 10112, 3407872, idx_len, 1) in
      ix_rc != 0 ? (let e = emit_err(b12, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
      (let bo = out_reset(b12) in
       let bo1 = out_cstr(bo, 17706) in
       let bo2 = out_i64(bo1, cnt) in
       let bo3 = out_cstr(bo2, 17742) in
       let bo4 = out_bytes(bo3, 13968, 64) in
       let bo5 = out_cstr(bo4, 17757) in
       let bo6 = out_bytes(bo5, 14224, 64) in
       let bo7 = out_cstr(bo6, 17781) in
       let bo8 = out_bytes(bo7, 14352, 64) in
       let bo9 = out_cstr(bo8, 17809) in
       let fl = out_flush(bo9, 1) in
       0))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)

// Persistent batch/serve helpers (pure-GS, zero-libc)
// Pool extras: 17900="serve\0", 17910="--no-fsync\0", 17924="QUIT\0", 17932="CAS_PUT\0"
effect(mmap)
fn init_serve_strs(b:int) -> int =
  let z =
    buf_set_byte(b, 17900, 115) + buf_set_byte(b, 17901, 101) + buf_set_byte(b, 17902, 114) +
    buf_set_byte(b, 17903, 118) + buf_set_byte(b, 17904, 101) + buf_set_byte(b, 17905, 0) +
    buf_set_byte(b, 17910, 45)  + buf_set_byte(b, 17911, 45)  + buf_set_byte(b, 17912, 110) +
    buf_set_byte(b, 17913, 111) + buf_set_byte(b, 17914, 45)  + buf_set_byte(b, 17915, 102) +
    buf_set_byte(b, 17916, 115) + buf_set_byte(b, 17917, 121) + buf_set_byte(b, 17918, 110) +
    buf_set_byte(b, 17919, 99)  + buf_set_byte(b, 17920, 0)   +
    buf_set_byte(b, 17924, 81)  + buf_set_byte(b, 17925, 85)  + buf_set_byte(b, 17926, 73) +
    buf_set_byte(b, 17927, 84)  + buf_set_byte(b, 17928, 0)   +
    buf_set_byte(b, 17932, 67)  + buf_set_byte(b, 17933, 65)  + buf_set_byte(b, 17934, 83) +
    buf_set_byte(b, 17935, 95)  + buf_set_byte(b, 17936, 80)  + buf_set_byte(b, 17937, 85) +
    buf_set_byte(b, 17938, 84)  + buf_set_byte(b, 17939, 0) in
  b + (z & 0);

// Phase 3.3: Shared business invariant conflict detection & QUERY/IMPACT/PATCH routing
// Pool extras:
//   18000="tax_mode\0", 18012="rate_unit\0", 18024="0.01\0", 18032="TENDER_OFFER_\0"
//   18048="tolerance\0", 18060="QUERY\0", 18068="IMPACT\0", 18076="PATCH\0"
//   18084="impact\0", 18096="office-math-membership-gate\0", 18128="office-managers-os\0"
//   18152="stdlib\0", 18164="symstore\0", 18176="general\0"
//   18188="{\"status\":\"E_INVARIANT_CONFLICT\",\"symbol\":\"\0"
//   18236="\",\"invariant\":\"\0"
//   18256="\",\"reason\":\"shared_business_invariant_changed\",\"actual_sha256\":\"\0"
//   18328="\",\"proposed_sha256\":\"\0"
//   18356="\"}\n\0"
//   18364="{\"status\":\"QUERY_OK\",\"symbol\":\"\0"
//   18404="\",\"sha256\":\"\0"
//   18420="\",\"sig_sha256\":\"\0"
//   18440="{\"status\":\"IMPACT_OK\",\"symbol\":\"\0"
//   18480="\",\"domain\":\"\0"
//   18496="\",\"shared_invariants\":[\"tax_mode\",\"rate_unit\",\"tolerance\",\"tender_offer_authority_15\"],\"fail_closed\":1}\n\0"
//   18616="\",\"shared_invariants\":[],\"fail_closed\":0}\n\0"
//   18668="tender_offer_authority_codes\0"
//   18704="toa_\0"
//   18712="std/\0"
//   18720="office\0"
//   18732="dag\0"

effect(mmap)
fn p33_put_str(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let z0 = buf_set_byte(b, off, c0) in
  let z1 = buf_set_byte(b, off + 1, c1) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, c2) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, c3) + (z2 & 0) in
  b + (z3 & 0);

effect(mmap)
fn p33_put_s_tax(b:int) -> int =
  let b1 = p33_put_str(b, 18000, 116, 97, 120, 95) in
  let b2 = p33_put_str(b1, 18004, 109, 111, 100, 101) in
  (buf_set_byte(b2, 18008, 0) & 0) + (b2);

effect(mmap)
fn p33_put_s_rate(b:int) -> int =
  let b1 = p33_put_str(b, 18012, 114, 97, 116, 101) in
  let b2 = p33_put_str(b1, 18016, 95, 117, 110, 105) in
  let z = buf_set_byte(b2, 18020, 116) in
  let _b0 = buf_set_byte(b2, 18021, 0) in b2;

effect(mmap)
fn p33_put_s_tol(b:int) -> int =
  let b1 = p33_put_str(b, 18024, 48, 46, 48, 49) in
  let b2 = (buf_set_byte(b1, 18028, 0) & 0) + (b1) in
  let b3 = p33_put_str(b2, 18048, 116, 111, 108, 101) in
  let b4 = p33_put_str(b3, 18052, 114, 97, 110, 99) in
  let z = buf_set_byte(b4, 18056, 101) in
  let _b0 = buf_set_byte(b4, 18057, 0) in b4;

effect(mmap)
fn p33_put_s_toa(b:int) -> int =
  let b1 = p33_put_str(b, 18032, 84, 69, 78, 68) in
  let b2 = p33_put_str(b1, 18036, 69, 82, 95, 79) in
  let b3 = p33_put_str(b2, 18040, 70, 70, 69, 82) in
  let z = buf_set_byte(b3, 18044, 95) in
  let _b0 = buf_set_byte(b3, 18045, 0) in b3;

effect(mmap)
fn p33_put_s_cmds(b:int) -> int =
  let b1 = p33_put_str(b, 18060, 81, 85, 69, 82) in
  let z1 = buf_set_byte(b1, 18064, 89) in
  let _b0 = buf_set_byte(b1, 18065, 0) in let b2 = b1 in
  let b3 = p33_put_str(b2, 18068, 73, 77, 80, 65) in
  let z2 = buf_set_byte(b3, 18072, 67) in
  let z3 = buf_set_byte(b3, 18073, 84) + (z2 & 0) in
  let _b1 = buf_set_byte(b3, 18074, 0) in let b4 = b3 in
  let b5 = p33_put_str(b4, 18076, 80, 65, 84, 67) in
  let z4 = buf_set_byte(b5, 18080, 72) in
  let _b2 = buf_set_byte(b5, 18081, 0) in let b6 = b5 in
  let b7 = p33_put_str(b6, 18084, 105, 109, 112, 97) in
  let z5 = buf_set_byte(b7, 18088, 99) in
  let z6 = buf_set_byte(b7, 18089, 116) + (z5 & 0) in
  let _b3 = buf_set_byte(b7, 18090, 0) in b7;

effect(mmap)
fn p34_put_401a(b:int) -> int =
  let z0 = buf_set_byte(b, 18800, 116) in
  let z1 = buf_set_byte(b, 18801, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18802, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18803, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18804, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18805, 120) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18806, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18807, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18808, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18809, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18810, 107) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18811, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, 18812, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 18813, 107) + (z12 & 0) in
  let z14 = buf_set_byte(b, 18814, 0) + (z13 & 0) in
  b + (z14 & 0);

effect(mmap)
fn p34_put_401b(b:int) -> int =
  let z0 = buf_set_byte(b, 18824, 108) in
  let z1 = buf_set_byte(b, 18825, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18826, 99) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18827, 107) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18828, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18829, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18830, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18831, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18832, 99) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18833, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18834, 0) + (z9 & 0) in
  b + (z10 & 0);

effect(mmap)
fn p34_put_501a(b:int) -> int =
  let z0 = buf_set_byte(b, 18840, 116) in
  let z1 = buf_set_byte(b, 18841, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18842, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18843, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18844, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18845, 100) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18846, 102) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18847, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18848, 98) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18849, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18850, 110) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18851, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, 18852, 105) + (z11 & 0) in
  let z13 = buf_set_byte(b, 18853, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, 18854, 103) + (z13 & 0) in
  let z15 = buf_set_byte(b, 18855, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, 18856, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, 18857, 107) + (z16 & 0) in
  let z18 = buf_set_byte(b, 18858, 0) + (z17 & 0) in
  b + (z18 & 0);

effect(mmap)
fn p34_put_501b(b:int) -> int =
  let z0 = buf_set_byte(b, 18864, 120) in
  let z1 = buf_set_byte(b, 18865, 114) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18866, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18867, 102) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18868, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18869, 104) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18870, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18871, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18872, 104) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18873, 0) + (z8 & 0) in
  b + (z9 & 0);

effect(mmap)
fn p34_put_601a(b:int) -> int =
  let z0 = buf_set_byte(b, 18880, 116) in
  let z1 = buf_set_byte(b, 18881, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18882, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18883, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18884, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18885, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18886, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18887, 112) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18888, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18889, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18890, 109) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18891, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 18892, 112) + (z11 & 0) in
  let z13 = buf_set_byte(b, 18893, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, 18894, 111) + (z13 & 0) in
  let z15 = buf_set_byte(b, 18895, 107) + (z14 & 0) in
  let z16 = buf_set_byte(b, 18896, 0) + (z15 & 0) in
  b + (z16 & 0);

effect(mmap)
fn p34_put_601b(b:int) -> int =
  let z0 = buf_set_byte(b, 18904, 73) in
  let z1 = buf_set_byte(b, 18905, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18906, 45) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18907, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18908, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18909, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18910, 108) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18911, 121) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18912, 45) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18913, 84) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18914, 111) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18915, 0) + (z10 & 0) in
  b + (z11 & 0);

effect(mmap)
fn p34_put_all(b:int) -> int =
  let b1 = p34_put_401a(b) in
  let b2 = p34_put_401b(b1) in
  let b3 = p34_put_501a(b2) in
  let b4 = p34_put_501b(b3) in
  let b5 = p34_put_601a(b4) in
  p34_put_601b(b5);

effect(mmap)
fn p34_lit_inv_tx(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 120) in
  let o2 = p33_out_u8(o1, 95) in
  let o3 = p33_out_u8(o2, 119) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 108) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 108) in
  let o8 = p33_out_u8(o7, 111) in
  let o9 = p33_out_u8(o8, 99) in
  let o10 = p33_out_u8(o9, 107) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 52) in
  let o13 = p33_out_u8(o12, 48) in
  let o14 = p33_out_u8(o13, 49) in
  let o15 = p33_out_u8(o14, 95) in
  let o16 = p33_out_u8(o15, 52) in
  let o17 = p33_out_u8(o16, 48) in
  let o18 = p33_out_u8(o17, 51) in
  o18;

effect(mmap)
fn p34_lit_inv_pdf(b:int) -> int =
  let o0 = p33_out_u8(b, 112) in
  let o1 = p33_out_u8(o0, 100) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 95) in
  let o4 = p33_out_u8(o3, 49) in
  let o5 = p33_out_u8(o4, 52) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 98) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 110) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 105) in
  let o12 = p33_out_u8(o11, 110) in
  let o13 = p33_out_u8(o12, 103) in
  let o14 = p33_out_u8(o13, 95) in
  let o15 = p33_out_u8(o14, 53) in
  let o16 = p33_out_u8(o15, 48) in
  let o17 = p33_out_u8(o16, 49) in
  let o18 = p33_out_u8(o17, 95) in
  let o19 = p33_out_u8(o18, 53) in
  let o20 = p33_out_u8(o19, 48) in
  let o21 = p33_out_u8(o20, 52) in
  o21;

effect(mmap)
fn p34_lit_inv_smtp(b:int) -> int =
  let o0 = p33_out_u8(b, 115) in
  let o1 = p33_out_u8(o0, 109) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 112) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 105) in
  let o6 = p33_out_u8(o5, 109) in
  let o7 = p33_out_u8(o6, 97) in
  let o8 = p33_out_u8(o7, 112) in
  let o9 = p33_out_u8(o8, 95) in
  let o10 = p33_out_u8(o9, 54) in
  let o11 = p33_out_u8(o10, 48) in
  let o12 = p33_out_u8(o11, 49) in
  let o13 = p33_out_u8(o12, 95) in
  let o14 = p33_out_u8(o13, 54) in
  let o15 = p33_out_u8(o14, 48) in
  let o16 = p33_out_u8(o15, 52) in
  o16;

effect(mmap)
fn p33_put_s_tags(b:int) -> int =
  let b1 = p33_put_str(b, 18704, 116, 111, 97, 95) in
  let b2 = (buf_set_byte(b1, 18708, 0) & 0) + (b1) in
  let b3 = p33_put_str(b2, 18712, 115, 116, 100, 47) in
  let b4 = (buf_set_byte(b3, 18716, 0) & 0) + (b3) in
  let b5 = p33_put_str(b4, 18720, 111, 102, 102, 105) in
  let z1 = buf_set_byte(b5, 18724, 99) in
  let z2 = buf_set_byte(b5, 18725, 101) + (z1 & 0) in
  let _b0 = buf_set_byte(b5, 18726, 0) in let b6 = b5 in
  let b7 = p33_put_str(b6, 18732, 100, 97, 103, 0) in
  let b8 = p33_put_str(b7, 18152, 115, 116, 100, 108) in
  let z3 = buf_set_byte(b8, 18156, 105) in
  let z4 = buf_set_byte(b8, 18157, 98) + (z3 & 0) in
  let _b1 = buf_set_byte(b8, 18158, 0) in let b9 = b8 in
  let b10 = p33_put_str(b9, 18164, 115, 121, 109, 115) in
  let b11 = p33_put_str(b10, 18168, 116, 111, 114, 101) in
  let b12 = (buf_set_byte(b11, 18172, 0) & 0) + (b11) in
  let b13 = p33_put_str(b12, 18176, 103, 101, 110, 101) in
  let z5 = buf_set_byte(b13, 18180, 114) in
  let z6 = buf_set_byte(b13, 18181, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b13, 18182, 108) + (z6 & 0) in
  let _b2 = buf_set_byte(b13, 18183, 0) in b13;

effect(mmap)
fn p33_write_cstr_step(b:int, _k:int) -> int = b;

effect(mmap)
fn init_p33_strs(b:int) -> int =
  let b1 = p33_put_s_tax(b) in
  let b2 = p33_put_s_rate(b1) in
  let b3 = p33_put_s_tol(b2) in
  let b4 = p33_put_s_toa(b3) in
  let b5 = p33_put_s_cmds(b4) in
  let b6a = p33_put_s_tags(b5) in
  let b6 = p34_put_all(b6a) in
  b6;

// Substring match at exact offset: does buf[off .. off+plen) == buf[pat .. pat+plen)?
effect(mmap)
fn p33_eq_step(b:int, k:int) -> int =
  let ok = buf_u64(b, 2768) in
  ok == 0 ? b :
  (let off = buf_u64(b, 2776) in
   let pat = buf_u64(b, 2784) in
   buf_byte(b, off + k) != buf_byte(b, pat + k) ?
     (((buf_set_u64(b, 2768, 0) & 0) & 0) + b) : b);

effect(mmap)
fn p33_eq_at(b:int, off:int, pat:int, plen:int) -> int =
  let z1 = (buf_set_u64(b, 2768, 1) & 0) in
  let z2 = (buf_set_u64(b, 2776, off) & 0) + (z1 & 0) in
  let z3 = (buf_set_u64(b, 2784, pat) & 0) + (z2 & 0) in
  let b1 = iterate(p33_eq_step, plen, b) + (z3 & 0) in
  buf_u64(b1, 2768);

// Compute FNV-1a 64-bit hash of a line [lo..hi) and mix into slots (hash=2800, cnt=2808)
effect(mmap)
fn p33_mix_byte_step(b:int, k:int) -> int =
  let lo = buf_u64(b, 2816) in
  let hi = buf_u64(b, 2824) in
  let idx = lo + k in
  idx >= hi ? b :
  (let h = buf_u64(b, 2800) in
   let c = buf_byte(b, idx) in
   let h1 = (h ^ c) * 1099511628211 in
   (((buf_set_u64(b, 2800, h1) & 0) & 0) + b));

// Check if buf[lo..hi) contains needle[0..nlen)
effect(mmap)
fn p33_find_step(b:int, k:int) -> int =
  buf_u64(b, 2832) != 0 ? b :
  (let lo = buf_u64(b, 2816) in
   let hi = buf_u64(b, 2824) in
   let nlen = buf_u64(b, 2840) in
   (lo + k + nlen > hi) ? b :
   (let pat = buf_u64(b, 2848) in
    p33_eq_at(b, lo + k, pat, nlen) != 0 ?
      (((buf_set_u64(b, 2832, 1) & 0) & 0) + b) : b));

effect(mmap)
fn p33_line_has(b:int, lo:int, hi:int, pat:int, nlen:int) -> int =
  (hi - lo < nlen) ? 0 :
  (let z1 = buf_set_u64(b, 2832, 0) in
   let z2 = buf_set_u64(b, 2816, lo) + (z1 & 0) in
   let z3 = buf_set_u64(b, 2824, hi) + (z2 & 0) in
   let z4 = buf_set_u64(b, 2840, nlen) + (z3 & 0) in
   let z5 = buf_set_u64(b, 2848, pat) + (z4 & 0) in
   let cap = hi - lo - nlen + 1 in
   let lim = cap < 160 ? cap : 160 in
   let b1 = iterate(p33_find_step, lim, b) + (z5 & 0) in
   buf_u64(b1, 2832));

// Scan buffer [base..base+len) line-by-line, hashing lines matching needle (pat, nlen)
// Writes count to slot 2808, hash to slot 2800
// Uses 2856=cur_pos, 2864=buf_end, 2872=line_end_found, 2880=line_end
effect(mmap)
fn p33_lend_step(b:int, k:int) -> int =
  buf_u64(b, 2872) != 0 ? b :
  (let cur = buf_u64(b, 2856) in
   let end = buf_u64(b, 2864) in
   let pos = cur + k in
   (pos >= end || buf_byte(b, pos) == 10) ?
     (let z1 = (buf_set_u64(b, 2872, 1) & 0) in
      let z2 = (buf_set_u64(b, 2880, pos) & 0) + (z1 & 0) in
      b) : b);

effect(mmap)
fn p33_scan_line_step(b:int, _li:int) -> int =
  let cur = buf_u64(b, 2856) in
  let end = buf_u64(b, 2864) in
  cur >= end ? b :
  (let z0 = buf_set_u64(b, 2872, 0) in
   let z1 = buf_set_u64(b, 2880, end) + (z0 & 0) in
   let b0 = iterate(p33_lend_step, 200, b) + (z1 & 0) in
   let le = buf_u64(b0, 2880) in
   let pat = buf_u64(b0, 2896) in
   let nlen = buf_u64(b0, 2904) in
   let hit = le >= cur ? p33_line_has(b0, cur, le, pat, nlen) : 0 in
   let b1 = hit != 0 ?
     (let c0 = buf_u64(b0, 2808) in
      let zc = buf_set_u64(b0, 2808, c0 + 1) in
      let zl = buf_set_u64(b0, 2816, cur) + (zc & 0) in
      let zh = buf_set_u64(b0, 2824, le) + (zl & 0) in
      let ll = le - cur in
      let lim = ll < 200 ? ll : 200 in
      iterate(p33_mix_byte_step, lim, b0)) : b0 in
   let next = le < end ? le + 1 : end in
   ((buf_set_u64(b1, 2856, next) & 0) + b1));

effect(mmap)
fn p33_inv_digest(b:int, base:int, len:int, pat:int, nlen:int) -> int =
  let z1 = buf_set_u64(b, 2800, 14695981039346656037) in
  let z2 = buf_set_u64(b, 2808, 0) + (z1 & 0) in
  let z3 = buf_set_u64(b, 2856, base) + (z2 & 0) in
  let z4 = buf_set_u64(b, 2864, base + len) + (z3 & 0) in
  let z5 = buf_set_u64(b, 2896, pat) + (z4 & 0) in
  let z6 = buf_set_u64(b, 2904, nlen) + (z5 & 0) in
  let b1 = (z6 & 0) + ((len > 0) ? (iterate(p33_scan_line_step, 128, b)) : (b)) in
  buf_u64(b1, 2808);

// Returns 0=clean, 1=tax_mode, 2=rate_unit, 3=tolerance, 4=tender_offer_authority_codes
effect(mmap)
fn p33_check_one_inv(b:int, act_len:int, prop_len:int, pat:int, nlen:int) -> int =
  let ac = p33_inv_digest(b, 2359296, act_len, pat, nlen) in
  let ah = ac >= 0 ? buf_u64(b, 2800) : 0 in
  let pc = p33_inv_digest(b, 262144, prop_len, pat, nlen) in
  let ph = pc >= 0 ? buf_u64(b, 2800) : 0 in
  (ac != pc || ah != ph) ? 1 : 0;

effect(mmap)
fn check_business_invariants(b:int, act_len:int, prop_len:int) -> int =
  act_len <= 0 ? 0 :
  (p33_check_one_inv(b, act_len, prop_len, 18000, 8) != 0 ? 1 :
   (p33_check_one_inv(b, act_len, prop_len, 18012, 9) != 0 ? 2 :
    (p33_check_one_inv(b, act_len, prop_len, 18024, 4) != 0 ? 3 :
     (p33_check_one_inv(b, act_len, prop_len, 18048, 9) != 0 ? 3 :
      (p33_check_one_inv(b, act_len, prop_len, 18032, 13) != 0 ? 4 :
       (p33_check_one_inv(b, act_len, prop_len, 18800, 14) != 0 ? 5 :
        (p33_check_one_inv(b, act_len, prop_len, 18824, 10) != 0 ? 5 :
         (p33_check_one_inv(b, act_len, prop_len, 18840, 18) != 0 ? 6 :
          (p33_check_one_inv(b, act_len, prop_len, 18864, 9) != 0 ? 6 :
           (p33_check_one_inv(b, act_len, prop_len, 18880, 16) != 0 ? 7 :
            (p33_check_one_inv(b, act_len, prop_len, 18904, 11) != 0 ? 7 : 0)))))))))));



effect(mmap)
fn p33_out_u8(b:int, ch:int) -> int =
  out_byte(b, ch);

effect(mmap)
fn p33_lit_inv_h(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 69) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 73) in
  let o14 = p33_out_u8(o13, 78) in
  let o15 = p33_out_u8(o14, 86) in
  let o16 = p33_out_u8(o15, 65) in
  let o17 = p33_out_u8(o16, 82) in
  let o18 = p33_out_u8(o17, 73) in
  let o19 = p33_out_u8(o18, 65) in
  let o20 = p33_out_u8(o19, 78) in
  let o21 = p33_out_u8(o20, 84) in
  let o22 = p33_out_u8(o21, 95) in
  let o23 = p33_out_u8(o22, 67) in
  let o24 = p33_out_u8(o23, 79) in
  let o25 = p33_out_u8(o24, 78) in
  let o26 = p33_out_u8(o25, 70) in
  let o27 = p33_out_u8(o26, 76) in
  let o28 = p33_out_u8(o27, 73) in
  let o29 = p33_out_u8(o28, 67) in
  let o30 = p33_out_u8(o29, 84) in
  let o31 = p33_out_u8(o30, 34) in
  let o32 = p33_out_u8(o31, 44) in
  let o33 = p33_out_u8(o32, 34) in
  let o34 = p33_out_u8(o33, 115) in
  let o35 = p33_out_u8(o34, 121) in
  let o36 = p33_out_u8(o35, 109) in
  let o37 = p33_out_u8(o36, 98) in
  let o38 = p33_out_u8(o37, 111) in
  let o39 = p33_out_u8(o38, 108) in
  let o40 = p33_out_u8(o39, 34) in
  let o41 = p33_out_u8(o40, 58) in
  let o42 = p33_out_u8(o41, 34) in
  o42;

effect(mmap)
fn p33_lit_inv_m1(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 110) in
  let o5 = p33_out_u8(o4, 118) in
  let o6 = p33_out_u8(o5, 97) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 110) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 34) in
  let o13 = p33_out_u8(o12, 58) in
  let o14 = p33_out_u8(o13, 34) in
  o14;

effect(mmap)
fn p33_lit_inv_tax(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 97) in
  let o2 = p33_out_u8(o1, 120) in
  let o3 = p33_out_u8(o2, 95) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 111) in
  let o6 = p33_out_u8(o5, 100) in
  let o7 = p33_out_u8(o6, 101) in
  o7;

effect(mmap)
fn p33_lit_inv_rate(b:int) -> int =
  let o0 = p33_out_u8(b, 114) in
  let o1 = p33_out_u8(o0, 97) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 117) in
  let o6 = p33_out_u8(o5, 110) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 116) in
  o8;

effect(mmap)
fn p33_lit_inv_tol(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 111) in
  let o2 = p33_out_u8(o1, 108) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 110) in
  let o7 = p33_out_u8(o6, 99) in
  let o8 = p33_out_u8(o7, 101) in
  o8;

effect(mmap)
fn p33_lit_inv_toa(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 101) in
  let o2 = p33_out_u8(o1, 110) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 114) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 102) in
  let o9 = p33_out_u8(o8, 102) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 114) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 117) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 104) in
  let o17 = p33_out_u8(o16, 111) in
  let o18 = p33_out_u8(o17, 114) in
  let o19 = p33_out_u8(o18, 105) in
  let o20 = p33_out_u8(o19, 116) in
  let o21 = p33_out_u8(o20, 121) in
  let o22 = p33_out_u8(o21, 95) in
  let o23 = p33_out_u8(o22, 99) in
  let o24 = p33_out_u8(o23, 111) in
  let o25 = p33_out_u8(o24, 100) in
  let o26 = p33_out_u8(o25, 101) in
  let o27 = p33_out_u8(o26, 115) in
  o27;

effect(mmap)
fn p33_lit_inv_m2(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 115) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 104) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 114) in
  let o16 = p33_out_u8(o15, 101) in
  let o17 = p33_out_u8(o16, 100) in
  let o18 = p33_out_u8(o17, 95) in
  let o19 = p33_out_u8(o18, 98) in
  let o20 = p33_out_u8(o19, 117) in
  let o21 = p33_out_u8(o20, 115) in
  let o22 = p33_out_u8(o21, 105) in
  let o23 = p33_out_u8(o22, 110) in
  let o24 = p33_out_u8(o23, 101) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 115) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 105) in
  let o29 = p33_out_u8(o28, 110) in
  let o30 = p33_out_u8(o29, 118) in
  let o31 = p33_out_u8(o30, 97) in
  let o32 = p33_out_u8(o31, 114) in
  let o33 = p33_out_u8(o32, 105) in
  let o34 = p33_out_u8(o33, 97) in
  let o35 = p33_out_u8(o34, 110) in
  let o36 = p33_out_u8(o35, 116) in
  let o37 = p33_out_u8(o36, 95) in
  let o38 = p33_out_u8(o37, 99) in
  let o39 = p33_out_u8(o38, 104) in
  let o40 = p33_out_u8(o39, 97) in
  let o41 = p33_out_u8(o40, 110) in
  let o42 = p33_out_u8(o41, 103) in
  let o43 = p33_out_u8(o42, 101) in
  let o44 = p33_out_u8(o43, 100) in
  let o45 = p33_out_u8(o44, 34) in
  let o46 = p33_out_u8(o45, 44) in
  let o47 = p33_out_u8(o46, 34) in
  let o48 = p33_out_u8(o47, 97) in
  let o49 = p33_out_u8(o48, 99) in
  let o50 = p33_out_u8(o49, 116) in
  let o51 = p33_out_u8(o50, 117) in
  let o52 = p33_out_u8(o51, 97) in
  let o53 = p33_out_u8(o52, 108) in
  let o54 = p33_out_u8(o53, 95) in
  let o55 = p33_out_u8(o54, 115) in
  let o56 = p33_out_u8(o55, 104) in
  let o57 = p33_out_u8(o56, 97) in
  let o58 = p33_out_u8(o57, 50) in
  let o59 = p33_out_u8(o58, 53) in
  let o60 = p33_out_u8(o59, 54) in
  let o61 = p33_out_u8(o60, 34) in
  let o62 = p33_out_u8(o61, 58) in
  let o63 = p33_out_u8(o62, 34) in
  o63;

effect(mmap)
fn p33_lit_inv_m3(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 112) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 111) in
  let o6 = p33_out_u8(o5, 112) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 101) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 104) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 50) in
  let o16 = p33_out_u8(o15, 53) in
  let o17 = p33_out_u8(o16, 54) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 58) in
  let o20 = p33_out_u8(o19, 34) in
  o20;

effect(mmap)
fn p33_lit_end(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 125) in
  let o2 = p33_out_u8(o1, 10) in
  o2;

effect(mmap)
fn p33_lit_q_h(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 81) in
  let o12 = p33_out_u8(o11, 85) in
  let o13 = p33_out_u8(o12, 69) in
  let o14 = p33_out_u8(o13, 82) in
  let o15 = p33_out_u8(o14, 89) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 79) in
  let o18 = p33_out_u8(o17, 75) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 44) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 115) in
  let o23 = p33_out_u8(o22, 121) in
  let o24 = p33_out_u8(o23, 109) in
  let o25 = p33_out_u8(o24, 98) in
  let o26 = p33_out_u8(o25, 111) in
  let o27 = p33_out_u8(o26, 108) in
  let o28 = p33_out_u8(o27, 34) in
  let o29 = p33_out_u8(o28, 58) in
  let o30 = p33_out_u8(o29, 34) in
  o30;

effect(mmap)
fn p33_lit_q_m1(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 50) in
  let o7 = p33_out_u8(o6, 53) in
  let o8 = p33_out_u8(o7, 54) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  o11;

effect(mmap)
fn p33_lit_q_m2(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 103) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 104) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 50) in
  let o11 = p33_out_u8(o10, 53) in
  let o12 = p33_out_u8(o11, 54) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 58) in
  let o15 = p33_out_u8(o14, 34) in
  o15;

effect(mmap)
fn p33_lit_q_miss(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 69) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 78) in
  let o14 = p33_out_u8(o13, 79) in
  let o15 = p33_out_u8(o14, 84) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 70) in
  let o18 = p33_out_u8(o17, 79) in
  let o19 = p33_out_u8(o18, 85) in
  let o20 = p33_out_u8(o19, 78) in
  let o21 = p33_out_u8(o20, 68) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 44) in
  let o24 = p33_out_u8(o23, 34) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 121) in
  let o27 = p33_out_u8(o26, 109) in
  let o28 = p33_out_u8(o27, 98) in
  let o29 = p33_out_u8(o28, 111) in
  let o30 = p33_out_u8(o29, 108) in
  let o31 = p33_out_u8(o30, 34) in
  let o32 = p33_out_u8(o31, 58) in
  let o33 = p33_out_u8(o32, 34) in
  o33;

effect(mmap)
fn p33_lit_imp_h(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 73) in
  let o12 = p33_out_u8(o11, 77) in
  let o13 = p33_out_u8(o12, 80) in
  let o14 = p33_out_u8(o13, 65) in
  let o15 = p33_out_u8(o14, 67) in
  let o16 = p33_out_u8(o15, 84) in
  let o17 = p33_out_u8(o16, 95) in
  let o18 = p33_out_u8(o17, 79) in
  let o19 = p33_out_u8(o18, 75) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 44) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 115) in
  let o24 = p33_out_u8(o23, 121) in
  let o25 = p33_out_u8(o24, 109) in
  let o26 = p33_out_u8(o25, 98) in
  let o27 = p33_out_u8(o26, 111) in
  let o28 = p33_out_u8(o27, 108) in
  let o29 = p33_out_u8(o28, 34) in
  let o30 = p33_out_u8(o29, 58) in
  let o31 = p33_out_u8(o30, 34) in
  o31;

effect(mmap)
fn p33_lit_imp_dom(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 111) in
  let o5 = p33_out_u8(o4, 109) in
  let o6 = p33_out_u8(o5, 97) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  o11;

effect(mmap)
fn p33_lit_imp_om(b:int) -> int =
  let o0 = p33_out_u8(b, 111) in
  let o1 = p33_out_u8(o0, 102) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 99) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 45) in
  let o7 = p33_out_u8(o6, 109) in
  let o8 = p33_out_u8(o7, 97) in
  let o9 = p33_out_u8(o8, 116) in
  let o10 = p33_out_u8(o9, 104) in
  let o11 = p33_out_u8(o10, 45) in
  let o12 = p33_out_u8(o11, 109) in
  let o13 = p33_out_u8(o12, 101) in
  let o14 = p33_out_u8(o13, 109) in
  let o15 = p33_out_u8(o14, 98) in
  let o16 = p33_out_u8(o15, 101) in
  let o17 = p33_out_u8(o16, 114) in
  let o18 = p33_out_u8(o17, 115) in
  let o19 = p33_out_u8(o18, 104) in
  let o20 = p33_out_u8(o19, 105) in
  let o21 = p33_out_u8(o20, 112) in
  let o22 = p33_out_u8(o21, 45) in
  let o23 = p33_out_u8(o22, 103) in
  let o24 = p33_out_u8(o23, 97) in
  let o25 = p33_out_u8(o24, 116) in
  let o26 = p33_out_u8(o25, 101) in
  o26;

effect(mmap)
fn p33_lit_imp_os(b:int) -> int =
  let o0 = p33_out_u8(b, 111) in
  let o1 = p33_out_u8(o0, 102) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 99) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 45) in
  let o7 = p33_out_u8(o6, 109) in
  let o8 = p33_out_u8(o7, 97) in
  let o9 = p33_out_u8(o8, 110) in
  let o10 = p33_out_u8(o9, 97) in
  let o11 = p33_out_u8(o10, 103) in
  let o12 = p33_out_u8(o11, 101) in
  let o13 = p33_out_u8(o12, 114) in
  let o14 = p33_out_u8(o13, 115) in
  let o15 = p33_out_u8(o14, 45) in
  let o16 = p33_out_u8(o15, 111) in
  let o17 = p33_out_u8(o16, 115) in
  o17;

effect(mmap)
fn p33_lit_imp_std(b:int) -> int =
  let o0 = p33_out_u8(b, 115) in
  let o1 = p33_out_u8(o0, 116) in
  let o2 = p33_out_u8(o1, 100) in
  let o3 = p33_out_u8(o2, 108) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 98) in
  o5;

effect(mmap)
fn p33_lit_imp_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 115) in
  let o1 = p33_out_u8(o0, 121) in
  let o2 = p33_out_u8(o1, 109) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 116) in
  let o5 = p33_out_u8(o4, 111) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 101) in
  o7;

effect(mmap)
fn p33_lit_imp_gen(b:int) -> int =
  let o0 = p33_out_u8(b, 103) in
  let o1 = p33_out_u8(o0, 101) in
  let o2 = p33_out_u8(o1, 110) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  o6;

effect(mmap)
fn p33_lit_imp_invs_on(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 101) in
  let o8 = p33_out_u8(o7, 100) in
  let o9 = p33_out_u8(o8, 95) in
  let o10 = p33_out_u8(o9, 105) in
  let o11 = p33_out_u8(o10, 110) in
  let o12 = p33_out_u8(o11, 118) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 97) in
  let o17 = p33_out_u8(o16, 110) in
  let o18 = p33_out_u8(o17, 116) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 58) in
  let o22 = p33_out_u8(o21, 91) in
  let o23 = p33_out_u8(o22, 34) in
  let o24 = p33_out_u8(o23, 116) in
  let o25 = p33_out_u8(o24, 97) in
  let o26 = p33_out_u8(o25, 120) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 109) in
  let o29 = p33_out_u8(o28, 111) in
  let o30 = p33_out_u8(o29, 100) in
  let o31 = p33_out_u8(o30, 101) in
  let o32 = p33_out_u8(o31, 34) in
  let o33 = p33_out_u8(o32, 44) in
  let o34 = p33_out_u8(o33, 34) in
  let o35 = p33_out_u8(o34, 114) in
  let o36 = p33_out_u8(o35, 97) in
  let o37 = p33_out_u8(o36, 116) in
  let o38 = p33_out_u8(o37, 101) in
  let o39 = p33_out_u8(o38, 95) in
  let o40 = p33_out_u8(o39, 117) in
  let o41 = p33_out_u8(o40, 110) in
  let o42 = p33_out_u8(o41, 105) in
  let o43 = p33_out_u8(o42, 116) in
  let o44 = p33_out_u8(o43, 34) in
  let o45 = p33_out_u8(o44, 44) in
  let o46 = p33_out_u8(o45, 34) in
  let o47 = p33_out_u8(o46, 116) in
  let o48 = p33_out_u8(o47, 111) in
  let o49 = p33_out_u8(o48, 108) in
  let o50 = p33_out_u8(o49, 101) in
  let o51 = p33_out_u8(o50, 114) in
  let o52 = p33_out_u8(o51, 97) in
  let o53 = p33_out_u8(o52, 110) in
  let o54 = p33_out_u8(o53, 99) in
  let o55 = p33_out_u8(o54, 101) in
  let o56 = p33_out_u8(o55, 34) in
  let o57 = p33_out_u8(o56, 44) in
  let o58 = p33_out_u8(o57, 34) in
  let o59 = p33_out_u8(o58, 116) in
  let o60 = p33_out_u8(o59, 101) in
  let o61 = p33_out_u8(o60, 110) in
  let o62 = p33_out_u8(o61, 100) in
  let o63 = p33_out_u8(o62, 101) in
  let o64 = p33_out_u8(o63, 114) in
  let o65 = p33_out_u8(o64, 95) in
  let o66 = p33_out_u8(o65, 111) in
  let o67 = p33_out_u8(o66, 102) in
  let o68 = p33_out_u8(o67, 102) in
  let o69 = p33_out_u8(o68, 101) in
  let o70 = p33_out_u8(o69, 114) in
  let o71 = p33_out_u8(o70, 95) in
  let o72 = p33_out_u8(o71, 97) in
  let o73 = p33_out_u8(o72, 117) in
  let o74 = p33_out_u8(o73, 116) in
  let o75 = p33_out_u8(o74, 104) in
  let o76 = p33_out_u8(o75, 111) in
  let o77 = p33_out_u8(o76, 114) in
  let o78 = p33_out_u8(o77, 105) in
  let o79 = p33_out_u8(o78, 116) in
  let o80 = p33_out_u8(o79, 121) in
  let o81 = p33_out_u8(o80, 95) in
  let o82 = p33_out_u8(o81, 49) in
  let o83 = p33_out_u8(o82, 53) in
  let o84 = p33_out_u8(o83, 34) in
  let o85 = p33_out_u8(o84, 44) in
  let o86 = p33_out_u8(o85, 34) in
  let o87 = p33_out_u8(o86, 116) in
  let o88 = p33_out_u8(o87, 120) in
  let o89 = p33_out_u8(o88, 95) in
  let o90 = p33_out_u8(o89, 119) in
  let o91 = p33_out_u8(o90, 97) in
  let o92 = p33_out_u8(o91, 108) in
  let o93 = p33_out_u8(o92, 95) in
  let o94 = p33_out_u8(o93, 108) in
  let o95 = p33_out_u8(o94, 111) in
  let o96 = p33_out_u8(o95, 99) in
  let o97 = p33_out_u8(o96, 107) in
  let o98 = p33_out_u8(o97, 95) in
  let o99 = p33_out_u8(o98, 52) in
  let o100 = p33_out_u8(o99, 48) in
  let o101 = p33_out_u8(o100, 49) in
  let o102 = p33_out_u8(o101, 95) in
  let o103 = p33_out_u8(o102, 52) in
  let o104 = p33_out_u8(o103, 48) in
  let o105 = p33_out_u8(o104, 51) in
  let o106 = p33_out_u8(o105, 34) in
  let o107 = p33_out_u8(o106, 44) in
  let o108 = p33_out_u8(o107, 34) in
  let o109 = p33_out_u8(o108, 112) in
  let o110 = p33_out_u8(o109, 100) in
  let o111 = p33_out_u8(o110, 102) in
  let o112 = p33_out_u8(o111, 95) in
  let o113 = p33_out_u8(o112, 49) in
  let o114 = p33_out_u8(o113, 52) in
  let o115 = p33_out_u8(o114, 95) in
  let o116 = p33_out_u8(o115, 98) in
  let o117 = p33_out_u8(o116, 105) in
  let o118 = p33_out_u8(o117, 110) in
  let o119 = p33_out_u8(o118, 100) in
  let o120 = p33_out_u8(o119, 105) in
  let o121 = p33_out_u8(o120, 110) in
  let o122 = p33_out_u8(o121, 103) in
  let o123 = p33_out_u8(o122, 95) in
  let o124 = p33_out_u8(o123, 53) in
  let o125 = p33_out_u8(o124, 48) in
  let o126 = p33_out_u8(o125, 49) in
  let o127 = p33_out_u8(o126, 95) in
  let o128 = p33_out_u8(o127, 53) in
  let o129 = p33_out_u8(o128, 48) in
  let o130 = p33_out_u8(o129, 52) in
  let o131 = p33_out_u8(o130, 34) in
  let o132 = p33_out_u8(o131, 44) in
  let o133 = p33_out_u8(o132, 34) in
  let o134 = p33_out_u8(o133, 115) in
  let o135 = p33_out_u8(o134, 109) in
  let o136 = p33_out_u8(o135, 116) in
  let o137 = p33_out_u8(o136, 112) in
  let o138 = p33_out_u8(o137, 95) in
  let o139 = p33_out_u8(o138, 105) in
  let o140 = p33_out_u8(o139, 109) in
  let o141 = p33_out_u8(o140, 97) in
  let o142 = p33_out_u8(o141, 112) in
  let o143 = p33_out_u8(o142, 95) in
  let o144 = p33_out_u8(o143, 54) in
  let o145 = p33_out_u8(o144, 48) in
  let o146 = p33_out_u8(o145, 49) in
  let o147 = p33_out_u8(o146, 95) in
  let o148 = p33_out_u8(o147, 54) in
  let o149 = p33_out_u8(o148, 48) in
  let o150 = p33_out_u8(o149, 52) in
  let o151 = p33_out_u8(o150, 34) in
  let o152 = p33_out_u8(o151, 93) in
  let o153 = p33_out_u8(o152, 44) in
  let o154 = p33_out_u8(o153, 34) in
  let o155 = p33_out_u8(o154, 102) in
  let o156 = p33_out_u8(o155, 97) in
  let o157 = p33_out_u8(o156, 105) in
  let o158 = p33_out_u8(o157, 108) in
  let o159 = p33_out_u8(o158, 95) in
  let o160 = p33_out_u8(o159, 99) in
  let o161 = p33_out_u8(o160, 108) in
  let o162 = p33_out_u8(o161, 111) in
  let o163 = p33_out_u8(o162, 115) in
  let o164 = p33_out_u8(o163, 101) in
  let o165 = p33_out_u8(o164, 100) in
  let o166 = p33_out_u8(o165, 34) in
  let o167 = p33_out_u8(o166, 58) in
  let o168 = p33_out_u8(o167, 49) in
  let o169 = p33_out_u8(o168, 125) in
  let o170 = p33_out_u8(o169, 10) in
  o170;

effect(mmap)
fn p33_lit_imp_invs_off(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 101) in
  let o8 = p33_out_u8(o7, 100) in
  let o9 = p33_out_u8(o8, 95) in
  let o10 = p33_out_u8(o9, 105) in
  let o11 = p33_out_u8(o10, 110) in
  let o12 = p33_out_u8(o11, 118) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 97) in
  let o17 = p33_out_u8(o16, 110) in
  let o18 = p33_out_u8(o17, 116) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 58) in
  let o22 = p33_out_u8(o21, 91) in
  let o23 = p33_out_u8(o22, 93) in
  let o24 = p33_out_u8(o23, 44) in
  let o25 = p33_out_u8(o24, 34) in
  let o26 = p33_out_u8(o25, 102) in
  let o27 = p33_out_u8(o26, 97) in
  let o28 = p33_out_u8(o27, 105) in
  let o29 = p33_out_u8(o28, 108) in
  let o30 = p33_out_u8(o29, 95) in
  let o31 = p33_out_u8(o30, 99) in
  let o32 = p33_out_u8(o31, 108) in
  let o33 = p33_out_u8(o32, 111) in
  let o34 = p33_out_u8(o33, 115) in
  let o35 = p33_out_u8(o34, 101) in
  let o36 = p33_out_u8(o35, 100) in
  let o37 = p33_out_u8(o36, 34) in
  let o38 = p33_out_u8(o37, 58) in
  let o39 = p33_out_u8(o38, 48) in
  let o40 = p33_out_u8(o39, 125) in
  let o41 = p33_out_u8(o40, 10) in
  o41;

effect(mmap, write)
fn emit_invariant_conflict(b:int, inv_id:int) -> int =
  let bo = out_reset(b) in
  let bo1 = p33_lit_inv_h(bo) in
  let bo2 = out_cstr(bo1, 8500000) in
  let bo3 = p33_lit_inv_m1(bo2) in
  let bo4 = inv_id == 1 ? p33_lit_inv_tax(bo3) :
            (inv_id == 2 ? p33_lit_inv_rate(bo3) :
             (inv_id == 3 ? p33_lit_inv_tol(bo3) :
              (inv_id == 4 ? p33_lit_inv_toa(bo3) :
               (inv_id == 5 ? p34_lit_inv_tx(bo3) :
                (inv_id == 6 ? p34_lit_inv_pdf(bo3) : p34_lit_inv_smtp(bo3)))))) in
  let bo5 = p33_lit_inv_m2(bo4) in
  let bo6 = out_cstr(bo5, 13184) in
  let bo7 = p33_lit_inv_m3(bo6) in
  let bo8 = out_bytes(bo7, 12928, 64) in
  let bo9 = p33_lit_end(bo8) in
  out_flush(bo9, 1);

// Domain classification for symbol at 8500000:
// 1=office-math-membership-gate, 2=office-managers-os, 3=stdlib, 4=symstore, 0=general
effect(mmap)
fn p33_classify_domain(b:int) -> int =
  let sl = slen_at(b, 8500000, 256) in
  p33_line_has(b, 8500000, 8500000 + sl, 18704, 4) != 0 ? 1 :
  (p33_line_has(b, 8500000, 8500000 + sl, 18720, 6) != 0 ? 2 :
   (p33_line_has(b, 8500000, 8500000 + sl, 18712, 4) != 0 ? 3 :
    (p33_line_has(b, 8500000, 8500000 + sl, 18732, 3) != 0 ? 4 : 0)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn serve_query_sym(b:int) -> int =
  let symlen = slen_at(b, 8500000, 256) in
  let b6 = sha256_hex_at(b, 8500000, symlen, 12800) in
  let b9 = make_shard2(b6, 13696, 12800) in
  let b16 = make_sha_file(b9, 12672, 12800, 16551) in
  let b17 = build_path4(b16, 10112, 8192, 16406, 13696, 12672) in
  let has = read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
  let bo = out_reset(b17) in
  has == 0 ?
    (let bo1 = p33_lit_q_miss(bo) in
     let bo2 = out_cstr(bo1, 8500000) in
     let bo3 = p33_lit_end(bo2) in
     let fl = out_flush(bo3, 1) in
     1) :
    (let bo1 = p33_lit_q_h(bo) in
     let bo2 = out_cstr(bo1, 8500000) in
     let bo3 = p33_lit_q_m1(bo2) in
     let bo4 = out_cstr(bo3, 13184) in
     let bo5 = p33_lit_q_m2(bo4) in
     let bo6 = out_bytes(bo5, 13312, 64) in
     let bo7 = p33_lit_end(bo6) in
     let fl = out_flush(bo7, 1) in
     0);

effect(mmap, write)
fn serve_impact_sym(b:int) -> int =
  let dom = p33_classify_domain(b) in

  let bo = out_reset(b) in
  let bo1 = p33_lit_imp_h(bo) in
  let bo2 = out_cstr(bo1, 8500000) in
  let bo3 = p33_lit_imp_dom(bo2) in
  let bo4 = dom == 1 ? p33_lit_imp_om(bo3) :
            (dom == 2 ? p33_lit_imp_os(bo3) :
             (dom == 3 ? p33_lit_imp_std(bo3) :
              (dom == 4 ? p33_lit_imp_sym(bo3) : p33_lit_imp_gen(bo3)))) in
  let bo5 = (dom == 1 || dom == 2) ? p33_lit_imp_invs_on(bo4) : p33_lit_imp_invs_off(bo4) in
  let fl = out_flush(bo5, 1) in
  0;

effect(mmap, write)
fn cmd_impact(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 18084, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   serve_impact_sym(b2));

// Read one '\n'-terminated line from stdin (fd=0) into 8502000 (cap 1023)
// Returns length >= 0 on success, -1 on EOF with 0 bytes
effect(mmap, read)
fn serve_rl_step(b:int, i:int) -> int =
  let done = buf_u64(b, 2700) in
  done != 0 ? b :
  (let r = sys_read(0, b + 8502000 + i, 1) in
   r <= 0 ?
     (let z = buf_set_u64(b, 2700, 1) in
      let z2 = buf_set_u64(b, 2708, i == 0 ? -1 : i) in
      b) :
   (let ch = buf_byte(b, 8502000 + i) in
    ch == 10 ?
      (let z = buf_set_u64(b, 2700, 1) + buf_set_u64(b, 2708, i) + buf_set_byte(b, 8502000 + i, 0) in
       b) :
    (let z = buf_set_u64(b, 2708, i + 1) in
     b)));

effect(mmap, read)
fn serve_read_line(b:int) -> int =
  let z0 = (buf_set_u64(b, 2700, 0) & 0) + (buf_set_u64(b, 2708, 0) & 0) in
  let b1 = iterate(serve_rl_step, 1020, b) + (z0 & 0) in
  let n = buf_u64(b1, 2708) in
  n >= 0 ? (let z1 = buf_set_byte(b1, 8502000 + n, 0) in n + (z1 & 0)) : -1;

// Extract token starting at pos into dst (space/tab/NUL terminated), returns next pos
effect(mmap)
fn serve_tok_step(b:int, k:int) -> int =
  let done = buf_u64(b, 2724) in
  done != 0 ? b :
  (let pos = buf_u64(b, 2716) in
   let dst = buf_u64(b, 2732) in
   let ch = buf_byte(b, 8502000 + pos + k) in
   (ch == 0 || ch == 32 || ch == 9) ?
     (let z = buf_set_byte(b, dst + k, 0) + (buf_set_u64(b, 2724, 1) & 0) + (buf_set_u64(b, 2740, pos + k) & 0) in
      b) :
     (let z = buf_set_byte(b, dst + k, ch) + (buf_set_u64(b, 2740, pos + k + 1) & 0) in
      b));

effect(mmap)
fn serve_skip_ws_step(b:int, k:int) -> int =
  let p0 = buf_u64(b, 2716) in
  let ch = buf_byte(b, 8502000 + p0) in
  (ch == 32 || ch == 9) ? (let z = (buf_set_u64(b, 2716, p0 + 1) & 0) in b + (z & 0)) : b;

effect(mmap)
fn serve_next_tok(b:int, pos:int, dst:int) -> int =
  let z0 = buf_set_u64(b, 2716, pos) in
  let bs = iterate(serve_skip_ws_step, 32, b) + (z0 & 0) in
  let p0 = buf_u64(bs, 2716) in
  let z1 = buf_set_u64(bs, 2716, p0) in
  let z2 = buf_set_u64(bs, 2724, 0) + (z1 & 0) in
  let z3 = buf_set_u64(bs, 2732, dst) + (z2 & 0) in
  let z4 = buf_set_u64(bs, 2740, p0) + (z3 & 0) in
  let b1 = iterate(serve_tok_step, 500, bs) + (z4 & 0) in
  buf_u64(b1, 2740);

// Execute one CAS_PUT inside persistent serve worker using pre-initialized store dir at 8192
// Inputs: 8500000=symbol, 14480=file, 15104=expect_sha256, do_sync=buf_u64(b, 2748)
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn serve_cas_put(b:int) -> int =
  let do_sync = buf_u64(b, 2748) in
  let prop_len = read_file_into(b, 14480, 262144, 1048576) in
  prop_len < 0 ?
    (let e = emit_err(b, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) :
  (let symlen = slen_at(b, 8500000, 256) in
   let b6 = sha256_hex_at(b, 8500000, symlen, 12800) in
   let b7 = sha256_hex_at(b6, 262144, prop_len, 12928) in
   let b8 = compute_sig_sha(b7, 262144, prop_len, 13056) in
   let b9 = make_shard2(b8, 13696, 12800) in
   let b10 = make_shard2(b9, 13704, 12928) in
   let b11 = build_path4(b10, 10624, 8192, 16398, 13704, 0) in
   let b12 = build_path4(b11, 11136, 8192, 16406, 13696, 0) in
   let b13 = build_path4(b12, 11648, 8192, 16411, 13696, 0) in
   (mkdir_ok(b13, 10624) != 0 || mkdir_ok(b13, 11136) != 0 || mkdir_ok(b13, 11648) != 0) ?
     (let e = emit_err(b13, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let b14 = make_sha_file(b13, 12672, 12800, 16702) in
    let b15 = build_path4(b14, 9600, 8192, 16411, 13696, 12672) in
    acquire_lease(b15, 9600) != 0 ?
      (let e = emit_err(b15, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) :
    (let b16 = make_sha_file(b15, 12672, 12800, 16551) in
     let b17 = build_path4(b16, 10112, 8192, 16406, 13696, 12672) in
     let has_prev = read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
     let prev_str = has_prev != 0 ? 13184 : 16683 in
     seq_at(b17, 15104, prev_str, 128) == 0 ?
       (let ul = sys_unlink(b17 + 9600) in
        let act_len = has_prev != 0 ? load_actual_obj(b17, 8192) : 0 in
        let al_ok = act_len >= 0 ? act_len : 0 in
        let abi_ch = (has_prev == 0 || seq_at(b17, 13312, 13056, 65) == 0) ? 1 : 0 in
        let bo = out_reset(b17) in
        let bo1 = out_cstr(bo, 17339) in
        let bo2 = out_cstr(bo1, 8500000) in
        let bo3 = out_cstr(bo2, 17377) in
        let bo4 = out_cstr(bo3, 15104) in
        let bo5 = out_cstr(bo4, 17399) in
        let bo6 = out_cstr(bo5, prev_str) in
        let bo7 = out_cstr(bo6, 17419) in
        let bo8 = out_bytes(bo7, 12928, 64) in
        let bo9 = out_cstr(bo8, 17441) in
        let bo10 = has_prev != 0 ? out_bytes(bo9, 13312, 64) : out_cstr(bo9, 16683) in
        let bo11 = out_cstr(bo10, 17465) in
        let bo12 = out_bytes(bo11, 13056, 64) in
        let bo13 = out_cstr(bo12, 17319) in
        let bo14 = out_i64(bo13, abi_ch) in
        let bo15 = out_cstr(bo14, 17491) in
        let bo16 = emit_conflict_hunks(bo15, al_ok, prop_len) in
        let bo17 = out_cstr(bo16, 17502) in
        let fl = out_flush(bo17, 1) in
        3) :
    (let act_len_i = has_prev != 0 ? load_actual_obj(b17, 8192) : 0 in
     let inv_rc = act_len_i > 0 ? check_business_invariants(b17, act_len_i, prop_len) : 0 in
     inv_rc != 0 ?
       (let ul = sys_unlink(b17 + 9600) in
        let fl = emit_invariant_conflict(b17, inv_rc) in
        4) :
      (let b18 = make_sha_file(b17, 12672, 12928, 16697) in
      let b19 = build_path4(b18, 8704, 8192, 16398, 13704, 12672) in
      let ex = openat_ro_nf(b19, 8704) in
      let ow_rc = ex >= 0 ?
        (let c0 = sys_close(ex) in 0) :
        write_file_atomic_fast(b19, 10624, 8704, 262144, prop_len, do_sync) in
      ow_rc != 0 ?
        (let ul = sys_unlink(b19 + 9600) in
         let e = emit_err(b19, 16783, 8704, 16820) in
         1) :
      (let p0 = buf_app_bytes(b19, 15376, 0, 12928, 64, 508) in
       let p1 = buf_app_u8(b19, 15376, p0, 9, 508) in
       let p2 = buf_app_cstr(b19, 15376, p1, 8500000, 508) in
       let p3 = buf_app_u8(b19, 15376, p2, 9, 508) in
       let p4 = buf_app_bytes(b19, 15376, p3, 13056, 64, 508) in
       let p4t = buf_app_u8(b19, 15376, p4, 9, 508) in
       let p4s = buf_append_i64(b19, 15376, p4t, prop_len) in
       let p5 = buf_app_u8(b19, 15376, p4s, 10, 510) in
       let rw_rc = write_file_atomic_fast(b19, 11136, 10112, 15376, p5, do_sync) in
       let ul = sys_unlink(b19 + 9600) in
       let b_ri = rw_rc == 0 ? build_path4(b19, 12160, 8192, 16693, 19584, 0) : b19 in
       let ul_ri = rw_rc == 0 ? sys_unlink(b_ri + 12160) : 0 in
       rw_rc != 0 ?
         (let e = emit_err(b19, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
       (let changed = (has_prev == 0 || seq_at(b19, 13184, 12928, 65) == 0) ? 1 : 0 in
        let abi_ch = (has_prev == 0 || seq_at(b19, 13312, 13056, 65) == 0) ? 1 : 0 in
        let bo = out_reset(b19) in
        let bo1 = out_cstr(bo, 17219) in
        let bo2 = out_cstr(bo1, 8500000) in
        let bo3 = out_cstr(bo2, 17249) in
        let bo4 = out_cstr(bo3, prev_str) in
        let bo5 = out_cstr(bo4, 17260) in
        let bo6 = out_bytes(bo5, 12928, 64) in
        let bo7 = out_cstr(bo6, 17273) in
        let bo8 = out_bytes(bo7, 13056, 64) in
        let bo9 = out_cstr(bo8, 17290) in
        let bo10 = out_i64(bo9, changed) in
        let bo11 = out_cstr(bo10, 17303) in
        let bo12 = out_i64(bo11, abi_ch) in
        let bo13 = out_cstr(bo12, 17336) in
        let fl = out_flush(bo13, 1) in
        0)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn serve_one_step(b:int, iter_i:int) -> int =
  buf_u64(b, 2756) != 0 ? b :
  (let n = serve_read_line(b) in
   n < 0 ? (let z = (buf_set_u64(b, 2756, 1) & 0) in b + (z & 0)) :
   (n == 0 ? b :
    (let p1 = serve_next_tok(b, 0, 12672) in
     p1 < 0 ? b :
     (seq_at(b, 12672, 17924, 8) != 0 ?
        (let z = (buf_set_u64(b, 2756, 1) & 0) in b + (z & 0)) :
     ((seq_at(b, 12672, 17932, 12) != 0 || seq_at(b, 12672, 18076, 12) != 0) ?
       (let p2 = serve_next_tok(b, p1, 8500000) in
        let p3 = p2 >= 0 ? serve_next_tok(b, p2, 14480) : -1 in
        let p4 = p3 >= 0 ? serve_next_tok(b, p3, 15104) : -1 in
        let rc = p4 >= 0 ? serve_cas_put(b) : 2 in
        b) :
      (seq_at(b, 12672, 18060, 12) != 0 ?
       (let p2 = serve_next_tok(b, p1, 8500000) in
        let rc = p2 >= 0 ? serve_query_sym(b) : 2 in
        b) :
      (seq_at(b, 12672, 18068, 12) != 0 ?
       (let p2 = serve_next_tok(b, p1, 8500000) in
        let rc = p2 >= 0 ? serve_impact_sym(b) : 2 in
        b) :
       (let e = emit_err(b, 16806, 12672, 16854) in
        b))))))));


// ===== ARCH-3: Semantic Impact & Graph Engine (REFS_INDEX + fail-closed) =====
effect(mmap)
fn a3_s_query(b:int) -> int =
  let z0 = buf_set_byte(b, 20500, 113) in
  let z1 = buf_set_byte(b, 20501, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20502, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20503, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20504, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20505, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_graph(b:int) -> int =
  let z0 = buf_set_byte(b, 20512, 103) in
  let z1 = buf_set_byte(b, 20513, 114) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20514, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20515, 112) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20516, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20517, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_tsv(b:int) -> int =
  let z0 = buf_set_byte(b, 20524, 45) in
  let z1 = buf_set_byte(b, 20525, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20526, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20527, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20528, 118) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20529, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_sum(b:int) -> int =
  let z0 = buf_set_byte(b, 20536, 45) in
  let z1 = buf_set_byte(b, 20537, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20538, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20539, 117) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20540, 109) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20541, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20542, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20543, 114) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20544, 121) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20545, 0) + (z8 & 0) in
  b + (z9 & 0);
effect(mmap)
fn a3_s_json(b:int) -> int =
  let z0 = buf_set_byte(b, 20552, 45) in
  let z1 = buf_set_byte(b, 20553, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20554, 106) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20555, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20556, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20557, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20558, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_ns_off(b:int) -> int =
  let z0 = buf_set_byte(b, 20564, 111) in
  let z1 = buf_set_byte(b, 20565, 102) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20566, 102) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20567, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20568, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20569, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20570, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20571, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20572, 0) + (z7 & 0) in
  b + (z8 & 0);
effect(mmap)
fn a3_s_ns_gam(b:int) -> int =
  let z0 = buf_set_byte(b, 20576, 103) in
  let z1 = buf_set_byte(b, 20577, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20578, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20579, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20580, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20581, 58) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20582, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_ns_srv(b:int) -> int =
  let z0 = buf_set_byte(b, 20588, 115) in
  let z1 = buf_set_byte(b, 20589, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20590, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20591, 118) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20592, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20593, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20594, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20595, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20596, 0) + (z7 & 0) in
  b + (z8 & 0);
effect(mmap)
fn a3_s_ns_std(b:int) -> int =
  let z0 = buf_set_byte(b, 20600, 115) in
  let z1 = buf_set_byte(b, 20601, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20602, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20603, 58) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20604, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20605, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_ns_sym(b:int) -> int =
  let z0 = buf_set_byte(b, 20612, 115) in
  let z1 = buf_set_byte(b, 20613, 121) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20614, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20615, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20616, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20617, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20618, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20619, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20620, 58) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20621, 58) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20622, 0) + (z9 & 0) in
  b + (z10 & 0);
effect(mmap)
fn a3_s_d_off(b:int) -> int =
  let z0 = buf_set_byte(b, 20628, 111) in
  let z1 = buf_set_byte(b, 20629, 102) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20630, 102) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20631, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20632, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20633, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20634, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_d_gam(b:int) -> int =
  let z0 = buf_set_byte(b, 20640, 103) in
  let z1 = buf_set_byte(b, 20641, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20642, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20643, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20644, 0) + (z3 & 0) in
  b + (z4 & 0);
effect(mmap)
fn a3_s_d_srv(b:int) -> int =
  let z0 = buf_set_byte(b, 20652, 115) in
  let z1 = buf_set_byte(b, 20653, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20654, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20655, 118) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20656, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20657, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20658, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_d_std(b:int) -> int =
  let z0 = buf_set_byte(b, 20664, 115) in
  let z1 = buf_set_byte(b, 20665, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20666, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20667, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20668, 105) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20669, 98) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20670, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_d_sym(b:int) -> int =
  let z0 = buf_set_byte(b, 20676, 115) in
  let z1 = buf_set_byte(b, 20677, 121) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20678, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20679, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20680, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20681, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20682, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20683, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20684, 0) + (z7 & 0) in
  b + (z8 & 0);
effect(mmap)
fn a3_s_d_oth(b:int) -> int =
  let z0 = buf_set_byte(b, 20692, 111) in
  let z1 = buf_set_byte(b, 20693, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20694, 104) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20695, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20696, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20697, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_none(b:int) -> int =
  let z0 = buf_set_byte(b, 20704, 78) in
  let z1 = buf_set_byte(b, 20705, 79) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20706, 78) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20707, 69) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20708, 0) + (z3 & 0) in
  b + (z4 & 0);
effect(mmap)
fn init_arch3_strs(b:int) -> int =
  let a0 = a3_s_query(b) in
  let a1 = a3_s_graph(a0) in
  let a2 = a3_s_tsv(a1) in
  let a3 = a3_s_sum(a2) in
  let a4 = a3_s_json(a3) in
  let a5 = a3_s_ns_off(a4) in
  let a6 = a3_s_ns_gam(a5) in
  let a7 = a3_s_ns_srv(a6) in
  let a8 = a3_s_ns_std(a7) in
  let a9 = a3_s_ns_sym(a8) in
  let a10 = a3_s_d_off(a9) in
  let a11 = a3_s_d_gam(a10) in
  let a12 = a3_s_d_srv(a11) in
  let a13 = a3_s_d_std(a12) in
  let a14 = a3_s_d_sym(a13) in
  let a15 = a3_s_d_oth(a14) in
  let a16 = a3_s_none(a15) in
  a16;

effect(mmap)
fn a3_l_err_nf_j(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 69) in
  let o12 = p33_out_u8(o11, 82) in
  let o13 = p33_out_u8(o12, 82) in
  let o14 = p33_out_u8(o13, 79) in
  let o15 = p33_out_u8(o14, 82) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 44) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 99) in
  let o20 = p33_out_u8(o19, 111) in
  let o21 = p33_out_u8(o20, 100) in
  let o22 = p33_out_u8(o21, 101) in
  let o23 = p33_out_u8(o22, 34) in
  let o24 = p33_out_u8(o23, 58) in
  let o25 = p33_out_u8(o24, 34) in
  let o26 = p33_out_u8(o25, 69) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 83) in
  let o29 = p33_out_u8(o28, 89) in
  let o30 = p33_out_u8(o29, 77) in
  let o31 = p33_out_u8(o30, 66) in
  let o32 = p33_out_u8(o31, 79) in
  let o33 = p33_out_u8(o32, 76) in
  let o34 = p33_out_u8(o33, 95) in
  let o35 = p33_out_u8(o34, 78) in
  let o36 = p33_out_u8(o35, 79) in
  let o37 = p33_out_u8(o36, 84) in
  let o38 = p33_out_u8(o37, 95) in
  let o39 = p33_out_u8(o38, 70) in
  let o40 = p33_out_u8(o39, 79) in
  let o41 = p33_out_u8(o40, 85) in
  let o42 = p33_out_u8(o41, 78) in
  let o43 = p33_out_u8(o42, 68) in
  let o44 = p33_out_u8(o43, 34) in
  let o45 = p33_out_u8(o44, 44) in
  let o46 = p33_out_u8(o45, 34) in
  let o47 = p33_out_u8(o46, 113) in
  let o48 = p33_out_u8(o47, 117) in
  let o49 = p33_out_u8(o48, 101) in
  let o50 = p33_out_u8(o49, 114) in
  let o51 = p33_out_u8(o50, 121) in
  let o52 = p33_out_u8(o51, 34) in
  let o53 = p33_out_u8(o52, 58) in
  let o54 = p33_out_u8(o53, 34) in
  o54;
effect(mmap)
fn a3_l_err_nf_t(b:int) -> int =
  let o0 = p33_out_u8(b, 69) in
  let o1 = p33_out_u8(o0, 82) in
  let o2 = p33_out_u8(o1, 82) in
  let o3 = p33_out_u8(o2, 79) in
  let o4 = p33_out_u8(o3, 82) in
  let o5 = p33_out_u8(o4, 9) in
  let o6 = p33_out_u8(o5, 69) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 83) in
  let o9 = p33_out_u8(o8, 89) in
  let o10 = p33_out_u8(o9, 77) in
  let o11 = p33_out_u8(o10, 66) in
  let o12 = p33_out_u8(o11, 79) in
  let o13 = p33_out_u8(o12, 76) in
  let o14 = p33_out_u8(o13, 95) in
  let o15 = p33_out_u8(o14, 78) in
  let o16 = p33_out_u8(o15, 79) in
  let o17 = p33_out_u8(o16, 84) in
  let o18 = p33_out_u8(o17, 95) in
  let o19 = p33_out_u8(o18, 70) in
  let o20 = p33_out_u8(o19, 79) in
  let o21 = p33_out_u8(o20, 85) in
  let o22 = p33_out_u8(o21, 78) in
  let o23 = p33_out_u8(o22, 68) in
  let o24 = p33_out_u8(o23, 9) in
  o24;
effect(mmap)
fn a3_l_q_ex_j1(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 81) in
  let o12 = p33_out_u8(o11, 85) in
  let o13 = p33_out_u8(o12, 69) in
  let o14 = p33_out_u8(o13, 82) in
  let o15 = p33_out_u8(o14, 89) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 79) in
  let o18 = p33_out_u8(o17, 75) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 44) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 111) in
  let o24 = p33_out_u8(o23, 100) in
  let o25 = p33_out_u8(o24, 101) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 58) in
  let o28 = p33_out_u8(o27, 34) in
  let o29 = p33_out_u8(o28, 101) in
  let o30 = p33_out_u8(o29, 120) in
  let o31 = p33_out_u8(o30, 97) in
  let o32 = p33_out_u8(o31, 99) in
  let o33 = p33_out_u8(o32, 116) in
  let o34 = p33_out_u8(o33, 34) in
  let o35 = p33_out_u8(o34, 44) in
  let o36 = p33_out_u8(o35, 34) in
  let o37 = p33_out_u8(o36, 115) in
  let o38 = p33_out_u8(o37, 121) in
  let o39 = p33_out_u8(o38, 109) in
  let o40 = p33_out_u8(o39, 98) in
  let o41 = p33_out_u8(o40, 111) in
  let o42 = p33_out_u8(o41, 108) in
  let o43 = p33_out_u8(o42, 34) in
  let o44 = p33_out_u8(o43, 58) in
  let o45 = p33_out_u8(o44, 34) in
  o45;
effect(mmap)
fn a3_l_q_dom(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 111) in
  let o5 = p33_out_u8(o4, 109) in
  let o6 = p33_out_u8(o5, 97) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  o11;
effect(mmap)
fn a3_l_q_sha(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 50) in
  let o7 = p33_out_u8(o6, 53) in
  let o8 = p33_out_u8(o7, 54) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  o11;
effect(mmap)
fn a3_l_q_sig(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 103) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 104) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 50) in
  let o11 = p33_out_u8(o10, 53) in
  let o12 = p33_out_u8(o11, 54) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 58) in
  let o15 = p33_out_u8(o14, 34) in
  o15;
effect(mmap)
fn a3_l_q_sz(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 122) in
  let o6 = p33_out_u8(o5, 101) in
  let o7 = p33_out_u8(o6, 34) in
  let o8 = p33_out_u8(o7, 58) in
  o8;
effect(mmap)
fn a3_l_q_hit(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 114) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 102) in
  let o5 = p33_out_u8(o4, 115) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 120) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 104) in
  let o14 = p33_out_u8(o13, 105) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 58) in
  o17;
effect(mmap)
fn a3_l_q_px_j1(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 81) in
  let o12 = p33_out_u8(o11, 85) in
  let o13 = p33_out_u8(o12, 69) in
  let o14 = p33_out_u8(o13, 82) in
  let o15 = p33_out_u8(o14, 89) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 79) in
  let o18 = p33_out_u8(o17, 75) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 44) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 111) in
  let o24 = p33_out_u8(o23, 100) in
  let o25 = p33_out_u8(o24, 101) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 58) in
  let o28 = p33_out_u8(o27, 34) in
  let o29 = p33_out_u8(o28, 112) in
  let o30 = p33_out_u8(o29, 114) in
  let o31 = p33_out_u8(o30, 101) in
  let o32 = p33_out_u8(o31, 102) in
  let o33 = p33_out_u8(o32, 105) in
  let o34 = p33_out_u8(o33, 120) in
  let o35 = p33_out_u8(o34, 34) in
  let o36 = p33_out_u8(o35, 44) in
  let o37 = p33_out_u8(o36, 34) in
  let o38 = p33_out_u8(o37, 113) in
  let o39 = p33_out_u8(o38, 117) in
  let o40 = p33_out_u8(o39, 101) in
  let o41 = p33_out_u8(o40, 114) in
  let o42 = p33_out_u8(o41, 121) in
  let o43 = p33_out_u8(o42, 34) in
  let o44 = p33_out_u8(o43, 58) in
  let o45 = p33_out_u8(o44, 34) in
  o45;
effect(mmap)
fn a3_l_q_mat(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 99) in
  let o7 = p33_out_u8(o6, 104) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 58) in
  o11;
effect(mmap)
fn a3_l_q_syms(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 121) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 98) in
  let o6 = p33_out_u8(o5, 111) in
  let o7 = p33_out_u8(o6, 108) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 91) in
  o11;
effect(mmap)
fn a3_l_imp_j1(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 73) in
  let o12 = p33_out_u8(o11, 77) in
  let o13 = p33_out_u8(o12, 80) in
  let o14 = p33_out_u8(o13, 65) in
  let o15 = p33_out_u8(o14, 67) in
  let o16 = p33_out_u8(o15, 84) in
  let o17 = p33_out_u8(o16, 34) in
  let o18 = p33_out_u8(o17, 44) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 115) in
  let o21 = p33_out_u8(o20, 121) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 98) in
  let o24 = p33_out_u8(o23, 111) in
  let o25 = p33_out_u8(o24, 108) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 58) in
  let o28 = p33_out_u8(o27, 34) in
  o28;
effect(mmap)
fn a3_l_imp_dep(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 100) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 99) in
  let o7 = p33_out_u8(o6, 116) in
  let o8 = p33_out_u8(o7, 95) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 112) in
  let o12 = p33_out_u8(o11, 101) in
  let o13 = p33_out_u8(o12, 110) in
  let o14 = p33_out_u8(o13, 100) in
  let o15 = p33_out_u8(o14, 101) in
  let o16 = p33_out_u8(o15, 110) in
  let o17 = p33_out_u8(o16, 116) in
  let o18 = p33_out_u8(o17, 115) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 58) in
  o20;
effect(mmap)
fn a3_l_imp_ns(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 110) in
  let o3 = p33_out_u8(o2, 97) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 115) in
  let o7 = p33_out_u8(o6, 112) in
  let o8 = p33_out_u8(o7, 97) in
  let o9 = p33_out_u8(o8, 99) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 121) in
  let o14 = p33_out_u8(o13, 109) in
  let o15 = p33_out_u8(o14, 98) in
  let o16 = p33_out_u8(o15, 111) in
  let o17 = p33_out_u8(o16, 108) in
  let o18 = p33_out_u8(o17, 115) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 58) in
  o20;
effect(mmap)
fn a3_l_imp_tot(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 111) in
  let o4 = p33_out_u8(o3, 116) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 121) in
  let o10 = p33_out_u8(o9, 109) in
  let o11 = p33_out_u8(o10, 98) in
  let o12 = p33_out_u8(o11, 111) in
  let o13 = p33_out_u8(o12, 108) in
  let o14 = p33_out_u8(o13, 115) in
  let o15 = p33_out_u8(o14, 34) in
  let o16 = p33_out_u8(o15, 58) in
  o16;
effect(mmap)
fn a3_l_imp_bps(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 98) in
  let o3 = p33_out_u8(o2, 108) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 115) in
  let o6 = p33_out_u8(o5, 116) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 114) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 105) in
  let o12 = p33_out_u8(o11, 117) in
  let o13 = p33_out_u8(o12, 115) in
  let o14 = p33_out_u8(o13, 95) in
  let o15 = p33_out_u8(o14, 98) in
  let o16 = p33_out_u8(o15, 112) in
  let o17 = p33_out_u8(o16, 115) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 58) in
  o19;
effect(mmap)
fn a3_l_imp_gates(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 102) in
  let o4 = p33_out_u8(o3, 102) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 99) in
  let o7 = p33_out_u8(o6, 116) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 95) in
  let o11 = p33_out_u8(o10, 103) in
  let o12 = p33_out_u8(o11, 97) in
  let o13 = p33_out_u8(o12, 116) in
  let o14 = p33_out_u8(o13, 101) in
  let o15 = p33_out_u8(o14, 115) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 58) in
  let o18 = p33_out_u8(o17, 91) in
  o18;
effect(mmap)
fn a3_l_imp_invs(b:int) -> int =
  let o0 = p33_out_u8(b, 93) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 110) in
  let o5 = p33_out_u8(o4, 118) in
  let o6 = p33_out_u8(o5, 97) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 110) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 95) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 114) in
  let o18 = p33_out_u8(o17, 105) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 107) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 58) in
  let o23 = p33_out_u8(o22, 91) in
  o23;
effect(mmap)
fn a3_l_g_j1(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 71) in
  let o12 = p33_out_u8(o11, 82) in
  let o13 = p33_out_u8(o12, 65) in
  let o14 = p33_out_u8(o13, 80) in
  let o15 = p33_out_u8(o14, 72) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 83) in
  let o18 = p33_out_u8(o17, 85) in
  let o19 = p33_out_u8(o18, 77) in
  let o20 = p33_out_u8(o19, 77) in
  let o21 = p33_out_u8(o20, 65) in
  let o22 = p33_out_u8(o21, 82) in
  let o23 = p33_out_u8(o22, 89) in
  let o24 = p33_out_u8(o23, 34) in
  let o25 = p33_out_u8(o24, 44) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 116) in
  let o28 = p33_out_u8(o27, 111) in
  let o29 = p33_out_u8(o28, 116) in
  let o30 = p33_out_u8(o29, 97) in
  let o31 = p33_out_u8(o30, 108) in
  let o32 = p33_out_u8(o31, 95) in
  let o33 = p33_out_u8(o32, 115) in
  let o34 = p33_out_u8(o33, 121) in
  let o35 = p33_out_u8(o34, 109) in
  let o36 = p33_out_u8(o35, 98) in
  let o37 = p33_out_u8(o36, 111) in
  let o38 = p33_out_u8(o37, 108) in
  let o39 = p33_out_u8(o38, 115) in
  let o40 = p33_out_u8(o39, 34) in
  let o41 = p33_out_u8(o40, 58) in
  o41;
effect(mmap)
fn a3_l_g_bytes(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 111) in
  let o4 = p33_out_u8(o3, 116) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 98) in
  let o9 = p33_out_u8(o8, 121) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 101) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 58) in
  o14;
effect(mmap)
fn a3_l_g_root(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 111) in
  let o9 = p33_out_u8(o8, 111) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 34) in
  let o12 = p33_out_u8(o11, 58) in
  let o13 = p33_out_u8(o12, 34) in
  o13;
effect(mmap)
fn a3_l_g_hit(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 102) in
  let o6 = p33_out_u8(o5, 115) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 110) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 101) in
  let o12 = p33_out_u8(o11, 120) in
  let o13 = p33_out_u8(o12, 95) in
  let o14 = p33_out_u8(o13, 104) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 116) in
  let o17 = p33_out_u8(o16, 34) in
  let o18 = p33_out_u8(o17, 58) in
  o18;
effect(mmap)
fn a3_l_g_doms(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 100) in
  let o3 = p33_out_u8(o2, 111) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 110) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 123) in
  let o12 = p33_out_u8(o11, 34) in
  let o13 = p33_out_u8(o12, 111) in
  let o14 = p33_out_u8(o13, 102) in
  let o15 = p33_out_u8(o14, 102) in
  let o16 = p33_out_u8(o15, 105) in
  let o17 = p33_out_u8(o16, 99) in
  let o18 = p33_out_u8(o17, 101) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 58) in
  o20;
effect(mmap)
fn a3_l_g_gam(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 103) in
  let o3 = p33_out_u8(o2, 97) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 34) in
  let o7 = p33_out_u8(o6, 58) in
  o7;
effect(mmap)
fn a3_l_g_srv(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 118) in
  let o6 = p33_out_u8(o5, 101) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  o9;
effect(mmap)
fn a3_l_g_std(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 100) in
  let o5 = p33_out_u8(o4, 108) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 98) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  o9;
effect(mmap)
fn a3_l_g_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 121) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 115) in
  let o6 = p33_out_u8(o5, 116) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 114) in
  let o9 = p33_out_u8(o8, 101) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 58) in
  o11;
effect(mmap)
fn a3_l_g_oth(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 111) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 34) in
  let o8 = p33_out_u8(o7, 58) in
  o8;
effect(mmap)
fn a3_l_gates_off(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 111) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 102) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 99) in
  let o6 = p33_out_u8(o5, 101) in
  let o7 = p33_out_u8(o6, 45) in
  let o8 = p33_out_u8(o7, 109) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 104) in
  let o12 = p33_out_u8(o11, 45) in
  let o13 = p33_out_u8(o12, 103) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 101) in
  let o17 = p33_out_u8(o16, 34) in
  let o18 = p33_out_u8(o17, 44) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 115) in
  let o21 = p33_out_u8(o20, 121) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 115) in
  let o24 = p33_out_u8(o23, 116) in
  let o25 = p33_out_u8(o24, 111) in
  let o26 = p33_out_u8(o25, 114) in
  let o27 = p33_out_u8(o26, 101) in
  let o28 = p33_out_u8(o27, 45) in
  let o29 = p33_out_u8(o28, 100) in
  let o30 = p33_out_u8(o29, 97) in
  let o31 = p33_out_u8(o30, 103) in
  let o32 = p33_out_u8(o31, 34) in
  o32;
effect(mmap)
fn a3_l_gates_gam(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 103) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 45) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 111) in
  let o9 = p33_out_u8(o8, 112) in
  let o10 = p33_out_u8(o9, 45) in
  let o11 = p33_out_u8(o10, 99) in
  let o12 = p33_out_u8(o11, 111) in
  let o13 = p33_out_u8(o12, 110) in
  let o14 = p33_out_u8(o13, 116) in
  let o15 = p33_out_u8(o14, 114) in
  let o16 = p33_out_u8(o15, 97) in
  let o17 = p33_out_u8(o16, 99) in
  let o18 = p33_out_u8(o17, 116) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 44) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 115) in
  let o23 = p33_out_u8(o22, 121) in
  let o24 = p33_out_u8(o23, 109) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 116) in
  let o27 = p33_out_u8(o26, 111) in
  let o28 = p33_out_u8(o27, 114) in
  let o29 = p33_out_u8(o28, 101) in
  let o30 = p33_out_u8(o29, 45) in
  let o31 = p33_out_u8(o30, 100) in
  let o32 = p33_out_u8(o31, 97) in
  let o33 = p33_out_u8(o32, 103) in
  let o34 = p33_out_u8(o33, 34) in
  o34;
effect(mmap)
fn a3_l_gates_srv(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 104) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 112) in
  let o5 = p33_out_u8(o4, 45) in
  let o6 = p33_out_u8(o5, 107) in
  let o7 = p33_out_u8(o6, 118) in
  let o8 = p33_out_u8(o7, 45) in
  let o9 = p33_out_u8(o8, 103) in
  let o10 = p33_out_u8(o9, 97) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 101) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 44) in
  let o15 = p33_out_u8(o14, 34) in
  let o16 = p33_out_u8(o15, 115) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 109) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 116) in
  let o21 = p33_out_u8(o20, 111) in
  let o22 = p33_out_u8(o21, 114) in
  let o23 = p33_out_u8(o22, 101) in
  let o24 = p33_out_u8(o23, 45) in
  let o25 = p33_out_u8(o24, 100) in
  let o26 = p33_out_u8(o25, 97) in
  let o27 = p33_out_u8(o26, 103) in
  let o28 = p33_out_u8(o27, 34) in
  o28;
effect(mmap)
fn a3_l_gates_std(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 115) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 108) in
  let o5 = p33_out_u8(o4, 105) in
  let o6 = p33_out_u8(o5, 98) in
  let o7 = p33_out_u8(o6, 45) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 101) in
  let o10 = p33_out_u8(o9, 109) in
  let o11 = p33_out_u8(o10, 97) in
  let o12 = p33_out_u8(o11, 110) in
  let o13 = p33_out_u8(o12, 116) in
  let o14 = p33_out_u8(o13, 105) in
  let o15 = p33_out_u8(o14, 99) in
  let o16 = p33_out_u8(o15, 45) in
  let o17 = p33_out_u8(o16, 105) in
  let o18 = p33_out_u8(o17, 110) in
  let o19 = p33_out_u8(o18, 100) in
  let o20 = p33_out_u8(o19, 101) in
  let o21 = p33_out_u8(o20, 120) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 44) in
  let o24 = p33_out_u8(o23, 34) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 121) in
  let o27 = p33_out_u8(o26, 109) in
  let o28 = p33_out_u8(o27, 115) in
  let o29 = p33_out_u8(o28, 116) in
  let o30 = p33_out_u8(o29, 111) in
  let o31 = p33_out_u8(o30, 114) in
  let o32 = p33_out_u8(o31, 101) in
  let o33 = p33_out_u8(o32, 45) in
  let o34 = p33_out_u8(o33, 100) in
  let o35 = p33_out_u8(o34, 97) in
  let o36 = p33_out_u8(o35, 103) in
  let o37 = p33_out_u8(o36, 34) in
  o37;
effect(mmap)
fn a3_l_gates_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 115) in
  let o2 = p33_out_u8(o1, 121) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 115) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 111) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 45) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 97) in
  let o12 = p33_out_u8(o11, 103) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 44) in
  let o15 = p33_out_u8(o14, 34) in
  let o16 = p33_out_u8(o15, 115) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 109) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 116) in
  let o21 = p33_out_u8(o20, 111) in
  let o22 = p33_out_u8(o21, 114) in
  let o23 = p33_out_u8(o22, 101) in
  let o24 = p33_out_u8(o23, 45) in
  let o25 = p33_out_u8(o24, 99) in
  let o26 = p33_out_u8(o25, 97) in
  let o27 = p33_out_u8(o26, 115) in
  let o28 = p33_out_u8(o27, 34) in
  o28;
effect(mmap)
fn a3_l_gates_oth(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 115) in
  let o2 = p33_out_u8(o1, 121) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 115) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 111) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 45) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 97) in
  let o12 = p33_out_u8(o11, 103) in
  let o13 = p33_out_u8(o12, 34) in
  o13;
effect(mmap)
fn a3_l_invs_off(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 116) in
  let o2 = p33_out_u8(o1, 120) in
  let o3 = p33_out_u8(o2, 95) in
  let o4 = p33_out_u8(o3, 119) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 108) in
  let o9 = p33_out_u8(o8, 111) in
  let o10 = p33_out_u8(o9, 99) in
  let o11 = p33_out_u8(o10, 107) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 52) in
  let o14 = p33_out_u8(o13, 48) in
  let o15 = p33_out_u8(o14, 49) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 52) in
  let o18 = p33_out_u8(o17, 48) in
  let o19 = p33_out_u8(o18, 51) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 44) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 112) in
  let o24 = p33_out_u8(o23, 100) in
  let o25 = p33_out_u8(o24, 102) in
  let o26 = p33_out_u8(o25, 95) in
  let o27 = p33_out_u8(o26, 49) in
  let o28 = p33_out_u8(o27, 52) in
  let o29 = p33_out_u8(o28, 95) in
  let o30 = p33_out_u8(o29, 98) in
  let o31 = p33_out_u8(o30, 105) in
  let o32 = p33_out_u8(o31, 110) in
  let o33 = p33_out_u8(o32, 100) in
  let o34 = p33_out_u8(o33, 105) in
  let o35 = p33_out_u8(o34, 110) in
  let o36 = p33_out_u8(o35, 103) in
  let o37 = p33_out_u8(o36, 95) in
  let o38 = p33_out_u8(o37, 53) in
  let o39 = p33_out_u8(o38, 48) in
  let o40 = p33_out_u8(o39, 49) in
  let o41 = p33_out_u8(o40, 95) in
  let o42 = p33_out_u8(o41, 53) in
  let o43 = p33_out_u8(o42, 48) in
  let o44 = p33_out_u8(o43, 52) in
  let o45 = p33_out_u8(o44, 34) in
  let o46 = p33_out_u8(o45, 44) in
  let o47 = p33_out_u8(o46, 34) in
  let o48 = p33_out_u8(o47, 115) in
  let o49 = p33_out_u8(o48, 109) in
  let o50 = p33_out_u8(o49, 116) in
  let o51 = p33_out_u8(o50, 112) in
  let o52 = p33_out_u8(o51, 95) in
  let o53 = p33_out_u8(o52, 105) in
  let o54 = p33_out_u8(o53, 109) in
  let o55 = p33_out_u8(o54, 97) in
  let o56 = p33_out_u8(o55, 112) in
  let o57 = p33_out_u8(o56, 95) in
  let o58 = p33_out_u8(o57, 54) in
  let o59 = p33_out_u8(o58, 48) in
  let o60 = p33_out_u8(o59, 49) in
  let o61 = p33_out_u8(o60, 95) in
  let o62 = p33_out_u8(o61, 54) in
  let o63 = p33_out_u8(o62, 48) in
  let o64 = p33_out_u8(o63, 52) in
  let o65 = p33_out_u8(o64, 34) in
  let o66 = p33_out_u8(o65, 44) in
  let o67 = p33_out_u8(o66, 34) in
  let o68 = p33_out_u8(o67, 109) in
  let o69 = p33_out_u8(o68, 101) in
  let o70 = p33_out_u8(o69, 109) in
  let o71 = p33_out_u8(o70, 98) in
  let o72 = p33_out_u8(o71, 101) in
  let o73 = p33_out_u8(o72, 114) in
  let o74 = p33_out_u8(o73, 115) in
  let o75 = p33_out_u8(o74, 104) in
  let o76 = p33_out_u8(o75, 105) in
  let o77 = p33_out_u8(o76, 112) in
  let o78 = p33_out_u8(o77, 95) in
  let o79 = p33_out_u8(o78, 116) in
  let o80 = p33_out_u8(o79, 97) in
  let o81 = p33_out_u8(o80, 120) in
  let o82 = p33_out_u8(o81, 95) in
  let o83 = p33_out_u8(o82, 114) in
  let o84 = p33_out_u8(o83, 97) in
  let o85 = p33_out_u8(o84, 116) in
  let o86 = p33_out_u8(o85, 101) in
  let o87 = p33_out_u8(o86, 95) in
  let o88 = p33_out_u8(o87, 116) in
  let o89 = p33_out_u8(o88, 111) in
  let o90 = p33_out_u8(o89, 108) in
  let o91 = p33_out_u8(o90, 95) in
  let o92 = p33_out_u8(o91, 116) in
  let o93 = p33_out_u8(o92, 111) in
  let o94 = p33_out_u8(o93, 97) in
  let o95 = p33_out_u8(o94, 34) in
  o95;
effect(mmap)
fn a3_l_invs_gam(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 116) in
  let o2 = p33_out_u8(o1, 105) in
  let o3 = p33_out_u8(o2, 99) in
  let o4 = p33_out_u8(o3, 107) in
  let o5 = p33_out_u8(o4, 95) in
  let o6 = p33_out_u8(o5, 98) in
  let o7 = p33_out_u8(o6, 117) in
  let o8 = p33_out_u8(o7, 100) in
  let o9 = p33_out_u8(o8, 103) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 112) in
  let o14 = p33_out_u8(o13, 57) in
  let o15 = p33_out_u8(o14, 53) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 44) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 100) in
  let o20 = p33_out_u8(o19, 101) in
  let o21 = p33_out_u8(o20, 116) in
  let o22 = p33_out_u8(o21, 101) in
  let o23 = p33_out_u8(o22, 114) in
  let o24 = p33_out_u8(o23, 109) in
  let o25 = p33_out_u8(o24, 105) in
  let o26 = p33_out_u8(o25, 110) in
  let o27 = p33_out_u8(o26, 105) in
  let o28 = p33_out_u8(o27, 115) in
  let o29 = p33_out_u8(o28, 109) in
  let o30 = p33_out_u8(o29, 95) in
  let o31 = p33_out_u8(o30, 50) in
  let o32 = p33_out_u8(o31, 114) in
  let o33 = p33_out_u8(o32, 117) in
  let o34 = p33_out_u8(o33, 110) in
  let o35 = p33_out_u8(o34, 34) in
  o35;
effect(mmap)
fn a3_l_invs_srv(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 114) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 99) in
  let o4 = p33_out_u8(o3, 57) in
  let o5 = p33_out_u8(o4, 49) in
  let o6 = p33_out_u8(o5, 49) in
  let o7 = p33_out_u8(o6, 50) in
  let o8 = p33_out_u8(o7, 95) in
  let o9 = p33_out_u8(o8, 115) in
  let o10 = p33_out_u8(o9, 109) in
  let o11 = p33_out_u8(o10, 117) in
  let o12 = p33_out_u8(o11, 103) in
  let o13 = p33_out_u8(o12, 103) in
  let o14 = p33_out_u8(o13, 108) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 110) in
  let o17 = p33_out_u8(o16, 103) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 44) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 119) in
  let o22 = p33_out_u8(o21, 97) in
  let o23 = p33_out_u8(o22, 108) in
  let o24 = p33_out_u8(o23, 95) in
  let o25 = p33_out_u8(o24, 101) in
  let o26 = p33_out_u8(o25, 112) in
  let o27 = p33_out_u8(o26, 111) in
  let o28 = p33_out_u8(o27, 99) in
  let o29 = p33_out_u8(o28, 104) in
  let o30 = p33_out_u8(o29, 95) in
  let o31 = p33_out_u8(o30, 102) in
  let o32 = p33_out_u8(o31, 101) in
  let o33 = p33_out_u8(o32, 110) in
  let o34 = p33_out_u8(o33, 99) in
  let o35 = p33_out_u8(o34, 101) in
  let o36 = p33_out_u8(o35, 34) in
  let o37 = p33_out_u8(o36, 44) in
  let o38 = p33_out_u8(o37, 34) in
  let o39 = p33_out_u8(o38, 122) in
  let o40 = p33_out_u8(o39, 101) in
  let o41 = p33_out_u8(o40, 114) in
  let o42 = p33_out_u8(o41, 111) in
  let o43 = p33_out_u8(o42, 95) in
  let o44 = p33_out_u8(o43, 108) in
  let o45 = p33_out_u8(o44, 105) in
  let o46 = p33_out_u8(o45, 98) in
  let o47 = p33_out_u8(o46, 99) in
  let o48 = p33_out_u8(o47, 95) in
  let o49 = p33_out_u8(o48, 101) in
  let o50 = p33_out_u8(o49, 108) in
  let o51 = p33_out_u8(o50, 102) in
  let o52 = p33_out_u8(o51, 34) in
  o52;
effect(mmap)
fn a3_l_invs_std(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 112) in
  let o2 = p33_out_u8(o1, 117) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 95) in
  let o6 = p33_out_u8(o5, 103) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 95) in
  let o9 = p33_out_u8(o8, 99) in
  let o10 = p33_out_u8(o9, 97) in
  let o11 = p33_out_u8(o10, 110) in
  let o12 = p33_out_u8(o11, 111) in
  let o13 = p33_out_u8(o12, 110) in
  let o14 = p33_out_u8(o13, 34) in
  let o15 = p33_out_u8(o14, 44) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 100) in
  let o18 = p33_out_u8(o17, 101) in
  let o19 = p33_out_u8(o18, 116) in
  let o20 = p33_out_u8(o19, 101) in
  let o21 = p33_out_u8(o20, 114) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 105) in
  let o24 = p33_out_u8(o23, 110) in
  let o25 = p33_out_u8(o24, 105) in
  let o26 = p33_out_u8(o25, 115) in
  let o27 = p33_out_u8(o26, 109) in
  let o28 = p33_out_u8(o27, 95) in
  let o29 = p33_out_u8(o28, 50) in
  let o30 = p33_out_u8(o29, 114) in
  let o31 = p33_out_u8(o30, 117) in
  let o32 = p33_out_u8(o31, 110) in
  let o33 = p33_out_u8(o32, 34) in
  o33;
effect(mmap)
fn a3_l_invs_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 99) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 100) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 103) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 115) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 112) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 116) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 44) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 115) in
  let o22 = p33_out_u8(o21, 99) in
  let o23 = p33_out_u8(o22, 97) in
  let o24 = p33_out_u8(o23, 99) in
  let o25 = p33_out_u8(o24, 104) in
  let o26 = p33_out_u8(o25, 101) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 116) in
  let o29 = p33_out_u8(o28, 97) in
  let o30 = p33_out_u8(o29, 103) in
  let o31 = p33_out_u8(o30, 95) in
  let o32 = p33_out_u8(o31, 56) in
  let o33 = p33_out_u8(o32, 50) in
  let o34 = p33_out_u8(o33, 98) in
  let o35 = p33_out_u8(o34, 34) in
  let o36 = p33_out_u8(o35, 44) in
  let o37 = p33_out_u8(o36, 34) in
  let o38 = p33_out_u8(o37, 114) in
  let o39 = p33_out_u8(o38, 101) in
  let o40 = p33_out_u8(o39, 102) in
  let o41 = p33_out_u8(o40, 115) in
  let o42 = p33_out_u8(o41, 95) in
  let o43 = p33_out_u8(o42, 105) in
  let o44 = p33_out_u8(o43, 110) in
  let o45 = p33_out_u8(o44, 100) in
  let o46 = p33_out_u8(o45, 101) in
  let o47 = p33_out_u8(o46, 120) in
  let o48 = p33_out_u8(o47, 95) in
  let o49 = p33_out_u8(o48, 99) in
  let o50 = p33_out_u8(o49, 111) in
  let o51 = p33_out_u8(o50, 110) in
  let o52 = p33_out_u8(o51, 115) in
  let o53 = p33_out_u8(o52, 105) in
  let o54 = p33_out_u8(o53, 115) in
  let o55 = p33_out_u8(o54, 116) in
  let o56 = p33_out_u8(o55, 101) in
  let o57 = p33_out_u8(o56, 110) in
  let o58 = p33_out_u8(o57, 99) in
  let o59 = p33_out_u8(o58, 121) in
  let o60 = p33_out_u8(o59, 34) in
  o60;
effect(mmap)
fn a3_l_invs_oth(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 99) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 100) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 103) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 115) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 112) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in

  let o16 = p33_out_u8(o15, 116) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 34) in
  o18;

// Classify symbol at off into: 1=office, 2=game, 3=server, 4=stdlib, 5=symstore, 0=other
effect(mmap)
fn a3_classify_ns(b:int, off:int) -> int =
  let sl = slen_at(b, off, 160) in
  (sl >= 8 && p33_eq_at(b, off, 20564, 8) != 0) ? 1 :
  ((sl >= 6 && p33_eq_at(b, off, 20576, 6) != 0) ? 2 :
   ((sl >= 8 && p33_eq_at(b, off, 20588, 8) != 0) ? 3 :
    ((sl >= 5 && p33_eq_at(b, off, 20600, 5) != 0) ? 4 :
     ((sl >= 10 && p33_eq_at(b, off, 20612, 10) != 0) ? 5 :
      (p33_line_has(b, off, off + sl, 18704, 4) != 0 ? 1 :
       (p33_line_has(b, off, off + sl, 18720, 6) != 0 ? 1 :
        (p33_line_has(b, off, off + sl, 18712, 4) != 0 ? 4 :
         (p33_line_has(b, off, off + sl, 18732, 3) != 0 ? 5 : 0))))))));

effect(mmap)
fn a3_out_dom_name(b:int, dom:int) -> int =
  dom == 1 ? out_cstr(b, 20628) :
  (dom == 2 ? out_cstr(b, 20640) :
   (dom == 3 ? out_cstr(b, 20652) :
    (dom == 4 ? out_cstr(b, 20664) :
     (dom == 5 ? out_cstr(b, 20676) : out_cstr(b, 20692)))));

effect(mmap)
fn a3_out_gates(b:int, dom:int) -> int =
  dom == 1 ? a3_l_gates_off(b) :
  (dom == 2 ? a3_l_gates_gam(b) :
   (dom == 3 ? a3_l_gates_srv(b) :
    (dom == 4 ? a3_l_gates_std(b) :
     (dom == 5 ? a3_l_gates_sym(b) : a3_l_gates_oth(b)))));

effect(mmap)
fn a3_out_invs(b:int, dom:int) -> int =
  dom == 1 ? a3_l_invs_off(b) :
  (dom == 2 ? a3_l_invs_gam(b) :
   (dom == 3 ? a3_l_invs_srv(b) :
    (dom == 4 ? a3_l_invs_std(b) :
     (dom == 5 ? a3_l_invs_sym(b) : a3_l_invs_oth(b)))));

// Rebuild sorted <store>/dag/REFS_INDEX atomically from G_REFS (cnt > 0)
effect(mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close)
fn a3_rebuild_refs_index(b:int, store:int, cnt:int) -> int =
  cnt <= 0 ? 0 :
  (let z0 = (buf_set_u64(b, 2504, 0) & 0) in
   let b1 = iterate(ridx_emit_row, cnt, b) + (z0 & 0) in
   let ri_len = buf_u64(b1, 2504) in
   let b_dir = build_path4(b1, 11648, store, 16693, 0, 0) in
   let b_p = build_path4(b_dir, 10112, store, 16693, 19584, 0) in
   ri_len > 0 ? write_file_atomic(b_p, 11648, 10112, 1310720, ri_len, 0) : 0);

// Load refs using fast REFS_INDEX first (1 openat+read+close), fallback to collect_refs+sort+auto-refresh
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn a3_load_store_refs(b:int, store:int) -> int =
  load_refs_index(b, store) == 0 ?
    (let _w = (buf_set_u64(b, 3200, 1) & 0) in buf_u64(b, 2176)) :
    (let z0 = (buf_set_u64(b, 3200, 0) & 0) in
     let cr = collect_refs(b, store) in
     cr != 0 ? -1 :
       (let b2 = sort_refs_by_name(b) in
        let cnt = buf_u64(b2, 2176) in
        let rb = cnt > 0 ? a3_rebuild_refs_index(b2, store, cnt) : 0 in
        cnt));

// Single pass over G_REFS to gather exact_idx, match_cnt, domain stats, total_bytes
effect(mmap)
fn a3_scan_step(b:int, i:int) -> int =
  let tot = buf_u64(b, 2176) in
  i >= tot ? b :
  (let ent = 6553600 + i * 320 in
   let sym = ent + 144 in
   let dom = a3_classify_ns(b, sym) in
   let sz = buf_u64(b, ent + 304) in
   let add_sz = sz > 0 ? sz : 0 in
   let dslot = dom == 1 ? 3232 : (dom == 2 ? 3240 : (dom == 3 ? 3248 : (dom == 4 ? 3256 : (dom == 5 ? 3264 : 3272)))) in
   let z1 = buf_set_u64(b, 3224, buf_u64(b, 3224) + add_sz) + buf_set_u64(b, dslot, buf_u64(b, dslot) + 1) in
   let ex_hit = seq_at(b, sym, 8500000, 160) != 0 ? 1 : 0 in
   let z2 = (z1 & 0) + ((ex_hit != 0) ? ((buf_set_u64(b, 3208, i) + buf_set_u64(b, 3288, dom))) : (0)) in
   let ql = buf_u64(b, 3296) in
   let px_hit = (ql > 0 && slen_at(b, sym, 160) >= ql && p33_eq_at(b, sym, 8500000, ql) != 0) ? 1 : 0 in
   let z3 = (z2 & 0) + ((px_hit != 0) ? (buf_set_u64(b, 3216, buf_u64(b, 3216) + 1)) : (0)) in
   (z3 & 0) + b);

effect(mmap)
fn a3_emit_px_step(b:int, i:int) -> int =
  let tot = buf_u64(b, 2176) in
  let em = buf_u64(b, 3312) in
  (i >= tot || em >= 20) ? b :
  (let ent = 6553600 + i * 320 in
   let sym = ent + 144 in
   let ql = buf_u64(b, 3296) in
   let px_hit = (ql > 0 && slen_at(b, sym, 160) >= ql && p33_eq_at(b, sym, 8500000, ql) != 0) ? 1 : 0 in
   px_hit == 0 ? b :
   (let tsv = buf_u64(b, 3304) in
    let b1 = em > 0 ? p33_out_u8(b, tsv != 0 ? 44 : 44) : b in
    let b2 = tsv != 0 ? out_cstr(b1, sym) :
      (let x1 = p33_out_u8(b1, 34) in
       let x2 = out_cstr(x1, sym) in
       p33_out_u8(x2, 34)) in
    (((buf_set_u64(b2, 3312, em + 1) & 0) & 0) + b2)));

effect(mmap, write)
fn a3_emit_not_found(b:int, tsv:int) -> int =
  let bo = out_reset(b) in
  let bo1 = tsv != 0 ? a3_l_err_nf_t(bo) : a3_l_err_nf_j(bo) in
  let bo2 = out_cstr(bo1, 8500000) in
  let bo3 = tsv != 0 ? p33_out_u8(bo2, 10) : p33_lit_end(bo2) in
  let fl = out_flush(bo3, 1) in
  1;

effect(mmap)
fn a3_check_tsv(b:int, argc:int, idx:int) -> int =
  argc <= idx ? 0 :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 20524, 16) != 0 ? 1 : 0);

// query <store> <symbol|prefix> [--json|--tsv]
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn cmd_query(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 20500, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let tsv = a3_check_tsv(b2, argc, 4) in
   let ql = slen_at(b2, 8500000, 160) in
   let tot = a3_load_store_refs(b2, 8192) in
   let z = buf_set_u64(b2, 3208, -1) + buf_set_u64(b2, 3216, 0) + buf_set_u64(b2, 3224, 0) +
           buf_set_u64(b2, 3232, 0) + buf_set_u64(b2, 3240, 0) + buf_set_u64(b2, 3248, 0) +
           buf_set_u64(b2, 3256, 0) + buf_set_u64(b2, 3264, 0) + buf_set_u64(b2, 3272, 0) +
           buf_set_u64(b2, 3296, ql) + buf_set_u64(b2, 3304, tsv) + buf_set_u64(b2, 3312, 0) in
   let b3 = (z & 0) + ((tot > 0) ? (iterate(a3_scan_step, tot, b2)) : (b2)) in
   let ex = buf_u64(b3, 3208) in
   let hit = buf_u64(b3, 3200) in
   ex >= 0 ?
     (let ent = 6553600 + ex * 320 in
      let dom = buf_u64(b3, 3288) in
      let sz = buf_u64(b3, ent + 304) in
      let bo = out_reset(b3) in
      tsv != 0 ?
        (let o1 = out_cstr(bo, 20628) in
         let o0 = out_reset(o1) in
         let a1 = p33_out_u8(o0, 81) in
         let a2 = p33_out_u8(a1, 85) in
         let a3 = p33_out_u8(a2, 69) in
         let a4 = p33_out_u8(a3, 82) in
         let a5 = p33_out_u8(a4, 89) in
         let a6 = p33_out_u8(a5, 95) in
         let a7 = p33_out_u8(a6, 79) in
         let a8 = p33_out_u8(a7, 75) in
         let a9 = p33_out_u8(a8, 9) in
         let a10 = out_cstr(a9, ent + 144) in
         let a11 = p33_out_u8(a10, 9) in
         let a12 = a3_out_dom_name(a11, dom) in
         let a13 = p33_out_u8(a12, 9) in
         let a14 = out_bytes(a13, ent, 64) in
         let a15 = p33_out_u8(a14, 9) in
         let a16 = out_bytes(a15, ent + 72, 64) in
         let a17 = p33_out_u8(a16, 9) in
         let a18 = out_i64(a17, sz) in
         let a19 = p33_out_u8(a18, 9) in
         let a20 = out_i64(a19, hit) in
         let a21 = p33_out_u8(a20, 10) in
         let fl = out_flush(a21, 1) in
         0) :
        (let a1 = a3_l_q_ex_j1(bo) in
         let a2 = out_cstr(a1, ent + 144) in
         let a3 = a3_l_q_dom(a2) in
         let a4 = a3_out_dom_name(a3, dom) in
         let a5 = a3_l_q_sha(a4) in
         let a6 = out_bytes(a5, ent, 64) in
         let a7 = a3_l_q_sig(a6) in
         let a8 = out_bytes(a7, ent + 72, 64) in
         let a9 = a3_l_q_sz(a8) in
         let a10 = out_i64(a9, sz) in
         let a11 = a3_l_q_hit(a10) in
         let a12 = out_i64(a11, hit) in
         let a13 = p33_out_u8(a12, 125) in
         let a14 = p33_out_u8(a13, 10) in
         let fl = out_flush(a14, 1) in
         0)) :
   (let mc = buf_u64(b3, 3216) in
    mc == 0 ? a3_emit_not_found(b3, tsv) :
    (let bo = out_reset(b3) in
     tsv != 0 ?
       (let a1 = p33_out_u8(bo, 81) in
        let a2 = p33_out_u8(a1, 85) in
        let a3 = p33_out_u8(a2, 69) in
        let a4 = p33_out_u8(a3, 82) in
        let a5 = p33_out_u8(a4, 89) in
        let a6 = p33_out_u8(a5, 95) in
        let a7 = p33_out_u8(a6, 80) in
        let a8 = p33_out_u8(a7, 88) in
        let a9 = p33_out_u8(a8, 9) in
        let a10 = out_cstr(a9, 8500000) in
        let a11 = p33_out_u8(a10, 9) in
        let a12 = out_i64(a11, mc) in
        let a13 = p33_out_u8(a12, 9) in
        let a14 = out_i64(a13, hit) in
        let a15 = p33_out_u8(a14, 9) in
        let a16 = iterate(a3_emit_px_step, tot, a15) in
        let a17 = p33_out_u8(a16, 10) in
        let fl = out_flush(a17, 1) in
        0) :
       (let a1 = a3_l_q_px_j1(bo) in
        let a2 = out_cstr(a1, 8500000) in
        let a3 = a3_l_q_mat(a2) in
        let a4 = out_i64(a3, mc) in
        let a5 = a3_l_q_hit(a4) in
        let a6 = out_i64(a5, hit) in
        let a7 = a3_l_q_syms(a6) in
        let a8 = iterate(a3_emit_px_step, tot, a7) in
        let a9 = p33_out_u8(a8, 93) in
        let a10 = p33_out_u8(a9, 125) in
        let a11 = p33_out_u8(a10, 10) in
        let fl = out_flush(a11, 1) in
        0))));

// impact <store> <symbol> [--json|--tsv] (fail-closed E_SYMBOL_NOT_FOUND)
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn cmd_impact_v2(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 18084, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let tsv = a3_check_tsv(b2, argc, 4) in
   let tot = a3_load_store_refs(b2, 8192) in
   let z = buf_set_u64(b2, 3208, -1) + buf_set_u64(b2, 3216, 0) + buf_set_u64(b2, 3224, 0) +
           buf_set_u64(b2, 3232, 0) + buf_set_u64(b2, 3240, 0) + buf_set_u64(b2, 3248, 0) +
           buf_set_u64(b2, 3256, 0) + buf_set_u64(b2, 3264, 0) + buf_set_u64(b2, 3272, 0) +
           buf_set_u64(b2, 3296, 0) + buf_set_u64(b2, 3304, tsv) in
   let b3 = (z & 0) + ((tot > 0) ? (iterate(a3_scan_step, tot, b2)) : (b2)) in
   let ex = buf_u64(b3, 3208) in
   ex < 0 ? a3_emit_not_found(b3, tsv) :
   (let ent = 6553600 + ex * 320 in
    let dom = buf_u64(b3, 3288) in
    let dslot = dom == 1 ? 3232 : (dom == 2 ? 3240 : (dom == 3 ? 3248 : (dom == 4 ? 3256 : (dom == 5 ? 3264 : 3272)))) in
    let ns_cnt = buf_u64(b3, dslot) in
    let dep = ns_cnt > 0 ? (ns_cnt - 1) : 0 in
    let bps = tot > 0 ? ((ns_cnt * 10000) / tot) : 0 in
    let sz = buf_u64(b3, ent + 304) in
    let hit = buf_u64(b3, 3200) in
    let bo = out_reset(b3) in
    tsv != 0 ?
      (let a1 = p33_out_u8(bo, 73) in
       let a2 = p33_out_u8(a1, 77) in
       let a3 = p33_out_u8(a2, 80) in
       let a4 = p33_out_u8(a3, 65) in
       let a5 = p33_out_u8(a4, 67) in
       let a6 = p33_out_u8(a5, 84) in
       let a7 = p33_out_u8(a6, 9) in
       let a8 = out_cstr(a7, ent + 144) in
       let a9 = p33_out_u8(a8, 9) in
       let a10 = a3_out_dom_name(a9, dom) in
       let a11 = p33_out_u8(a10, 9) in
       let a12 = out_bytes(a11, ent, 64) in
       let a13 = p33_out_u8(a12, 9) in
       let a14 = out_i64(a13, dep) in
       let a15 = p33_out_u8(a14, 9) in
       let a16 = out_i64(a15, tot) in
       let a17 = p33_out_u8(a16, 9) in
       let a18 = out_i64(a17, bps) in
       let a19 = p33_out_u8(a18, 9) in
       let a20 = out_i64(a19, hit) in
       let a21 = p33_out_u8(a20, 9) in
       let a22 = a3_out_gates(a21, dom) in
       let a23 = p33_out_u8(a22, 10) in
       let fl = out_flush(a23, 1) in
       0) :
      (let a1 = a3_l_imp_j1(bo) in
       let a2 = out_cstr(a1, ent + 144) in
       let a3 = a3_l_q_dom(a2) in
       let a4 = a3_out_dom_name(a3, dom) in
       let a5 = a3_l_q_sha(a4) in
       let a6 = out_bytes(a5, ent, 64) in
       let a7 = a3_l_q_sig(a6) in
       let a8 = out_bytes(a7, ent + 72, 64) in
       let a9 = a3_l_q_sz(a8) in
       let a10 = out_i64(a9, sz) in
       let a11 = a3_l_imp_dep(a10) in
       let a12 = out_i64(a11, dep) in
       let a13 = a3_l_imp_ns(a12) in
       let a14 = out_i64(a13, ns_cnt) in
       let a15 = a3_l_imp_tot(a14) in
       let a16 = out_i64(a15, tot) in
       let a17 = a3_l_imp_bps(a16) in
       let a18 = out_i64(a17, bps) in
       let a19 = a3_l_q_hit(a18) in
       let a20 = out_i64(a19, hit) in
       let a21 = a3_l_imp_gates(a20) in
       let a22 = a3_out_gates(a21, dom) in
       let a23 = a3_l_imp_invs(a22) in
       let a24 = a3_out_invs(a23, dom) in
       let a25 = p33_out_u8(a24, 93) in
       let a26 = p33_out_u8(a25, 125) in
       let a27 = p33_out_u8(a26, 10) in
       let fl = out_flush(a27, 1) in
       0)));

effect(fs_rw, mmap)
fn a3_emit_store_nf(b:int, tsv:int) -> int =
  let bo = out_reset(b) in
  tsv != 0 ?
  (
   let t1 = p33_out_u8(bo, 69) in
   let t2 = p33_out_u8(t1, 82) in
   let t3 = p33_out_u8(t2, 82) in
   let t4 = p33_out_u8(t3, 79) in
   let t5 = p33_out_u8(t4, 82) in
   let t6 = p33_out_u8(t5, 9) in
   let t7 = p33_out_u8(t6, 69) in
   let t8 = p33_out_u8(t7, 95) in
   let t9 = p33_out_u8(t8, 83) in
   let t10 = p33_out_u8(t9, 84) in
   let t11 = p33_out_u8(t10, 79) in
   let t12 = p33_out_u8(t11, 82) in
   let t13 = p33_out_u8(t12, 69) in
   let t14 = p33_out_u8(t13, 95) in
   let t15 = p33_out_u8(t14, 78) in
   let t16 = p33_out_u8(t15, 79) in
   let t17 = p33_out_u8(t16, 84) in
   let t18 = p33_out_u8(t17, 95) in
   let t19 = p33_out_u8(t18, 70) in
   let t20 = p33_out_u8(t19, 79) in
   let t21 = p33_out_u8(t20, 85) in
   let t22 = p33_out_u8(t21, 78) in
   let t23 = p33_out_u8(t22, 68) in
   let t24 = p33_out_u8(t23, 10) in
   let fl = out_flush(t24, 1) in
   1)
  :
  (
   let j1 = p33_out_u8(bo, 123) in
   let j2 = p33_out_u8(j1, 34) in
   let j3 = p33_out_u8(j2, 115) in
   let j4 = p33_out_u8(j3, 116) in
   let j5 = p33_out_u8(j4, 97) in
   let j6 = p33_out_u8(j5, 116) in
   let j7 = p33_out_u8(j6, 117) in
   let j8 = p33_out_u8(j7, 115) in
   let j9 = p33_out_u8(j8, 34) in
   let j10 = p33_out_u8(j9, 58) in
   let j11 = p33_out_u8(j10, 34) in
   let j12 = p33_out_u8(j11, 69) in
   let j13 = p33_out_u8(j12, 82) in
   let j14 = p33_out_u8(j13, 82) in
   let j15 = p33_out_u8(j14, 79) in
   let j16 = p33_out_u8(j15, 82) in
   let j17 = p33_out_u8(j16, 34) in
   let j18 = p33_out_u8(j17, 44) in
   let j19 = p33_out_u8(j18, 34) in
   let j20 = p33_out_u8(j19, 99) in
   let j21 = p33_out_u8(j20, 111) in
   let j22 = p33_out_u8(j21, 100) in
   let j23 = p33_out_u8(j22, 101) in
   let j24 = p33_out_u8(j23, 34) in
   let j25 = p33_out_u8(j24, 58) in
   let j26 = p33_out_u8(j25, 34) in
   let j27 = p33_out_u8(j26, 69) in
   let j28 = p33_out_u8(j27, 95) in
   let j29 = p33_out_u8(j28, 83) in
   let j30 = p33_out_u8(j29, 84) in
   let j31 = p33_out_u8(j30, 79) in
   let j32 = p33_out_u8(j31, 82) in
   let j33 = p33_out_u8(j32, 69) in
   let j34 = p33_out_u8(j33, 95) in
   let j35 = p33_out_u8(j34, 78) in
   let j36 = p33_out_u8(j35, 79) in
   let j37 = p33_out_u8(j36, 84) in
   let j38 = p33_out_u8(j37, 95) in
   let j39 = p33_out_u8(j38, 70) in
   let j40 = p33_out_u8(j39, 79) in
   let j41 = p33_out_u8(j40, 85) in
   let j42 = p33_out_u8(j41, 78) in
   let j43 = p33_out_u8(j42, 68) in
   let j44 = p33_out_u8(j43, 34) in
   let j45 = p33_out_u8(j44, 125) in
   let j46 = p33_out_u8(j45, 10) in
   let fl = out_flush(j46, 1) in
   1);

// graph <store> [--summary] [--json|--tsv]
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn cmd_graph(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 20512, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let tsv = (a3_check_tsv(b1, argc, 3) != 0 || a3_check_tsv(b1, argc, 4) != 0) ? 1 : 0 in
   let tot = a3_load_store_refs(b1, 8192) in
   tot < 0 ? a3_emit_store_nf(b1, tsv) :
   (let z = buf_set_u64(b1, 3208, -1) + buf_set_u64(b1, 3216, 0) + buf_set_u64(b1, 3224, 0) +
           buf_set_u64(b1, 3232, 0) + buf_set_u64(b1, 3240, 0) + buf_set_u64(b1, 3248, 0) +
           buf_set_u64(b1, 3256, 0) + buf_set_u64(b1, 3264, 0) + buf_set_u64(b1, 3272, 0) +
           buf_set_u64(b1, 3296, 0) + buf_set_u64(b1, 3304, tsv) in
   let b2 = (z & 0) + ((tot > 0) ? (iterate(a3_scan_step, tot, b1)) : (b1)) in
   let b3 = build_path4(b2, 10112, 8192, 19550, 0, 0) in
   let th_sz = read_ref_fast(b3, 10112, 13840, 80) in
   let th_ok = th_sz >= 64 ? 1 : 0 in
   let hit = buf_u64(b3, 3200) in
   let tbytes = buf_u64(b3, 3224) in
   let co = buf_u64(b3, 3232) in
   let cg = buf_u64(b3, 3240) in
   let cs = buf_u64(b3, 3248) in
   let cst = buf_u64(b3, 3256) in
   let csy = buf_u64(b3, 3264) in
   let cot = buf_u64(b3, 3272) in
   let bo = out_reset(b3) in
   tsv != 0 ?
     (let a1 = p33_out_u8(bo, 71) in
      let a2 = p33_out_u8(a1, 82) in
      let a3 = p33_out_u8(a2, 65) in
      let a4 = p33_out_u8(a3, 80) in
      let a5 = p33_out_u8(a4, 72) in
      let a6 = p33_out_u8(a5, 9) in
      let a7 = out_i64(a6, tot) in
      let a8 = p33_out_u8(a7, 9) in
      let a9 = out_i64(a8, tbytes) in
      let a10 = p33_out_u8(a9, 9) in
      let a11 = th_ok != 0 ? out_bytes(a10, 13840, 64) : out_cstr(a10, 20704) in
      let a12 = p33_out_u8(a11, 9) in
      let a13 = out_i64(a12, hit) in
      let a14 = p33_out_u8(a13, 9) in
      let a15 = out_i64(a14, co) in
      let a16 = p33_out_u8(a15, 9) in
      let a17 = out_i64(a16, cg) in
      let a18 = p33_out_u8(a17, 9) in
      let a19 = out_i64(a18, cs) in
      let a20 = p33_out_u8(a19, 9) in
      let a21 = out_i64(a20, cst) in
      let a22 = p33_out_u8(a21, 9) in
      let a23 = out_i64(a22, csy) in
      let a24 = p33_out_u8(a23, 9) in
      let a25 = out_i64(a24, cot) in
      let a26 = p33_out_u8(a25, 10) in
      let fl = out_flush(a26, 1) in
      0) :
     (let a1 = a3_l_g_j1(bo) in
      let a2 = out_i64(a1, tot) in
      let a3 = a3_l_g_bytes(a2) in
      let a4 = out_i64(a3, tbytes) in
      let a5 = a3_l_g_root(a4) in
      let a6 = th_ok != 0 ? out_bytes(a5, 13840, 64) : out_cstr(a5, 20704) in
      let a7 = a3_l_g_hit(a6) in
      let a8 = out_i64(a7, hit) in
      let a9 = a3_l_g_doms(a8) in
      let a10 = out_i64(a9, co) in
      let a11 = a3_l_g_gam(a10) in
      let a12 = out_i64(a11, cg) in
      let a13 = a3_l_g_srv(a12) in
      let a14 = out_i64(a13, cs) in
      let a15 = a3_l_g_std(a14) in
      let a16 = out_i64(a15, cst) in
      let a17 = a3_l_g_sym(a16) in
      let a18 = out_i64(a17, csy) in
      let a19 = a3_l_g_oth(a18) in
      let a20 = out_i64(a19, cot) in
      let a21 = p33_out_u8(a20, 125) in
      let a22 = p33_out_u8(a21, 125) in
      let a23 = p33_out_u8(a22, 10) in
      let fl = out_flush(a23, 1) in
      0)));

// serve <store> [--no-fsync]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_serve(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 17900, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let do_sync = (argc >= 4 && seq_at(copy_argv(b1, 3, 12672), 12672, 17910, 16) != 0) ? 0 : 1 in
   let z = (buf_set_u64(b1, 2748, do_sync) & 0) + (buf_set_u64(b1, 2756, 0) & 0) in
   ensure_dag_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
     (let b2 = iterate(serve_one_step, 100000, b1) in b2 >= 0 ? 0 : 0));


// ===========================================================================
// CONTOUR 1: Transactional OCC Write Engine (lease|commit|batch-commit|gc)
// Strings stored at free pool offsets 20736..21240
// ===========================================================================
effect(mmap)
fn init_occ_strs_0(b:int) -> int =
  let z = buf_set_byte(b, 20736, 108) + buf_set_byte(b, 20737, 101) + buf_set_byte(b, 20738, 97) + buf_set_byte(b, 20739, 115) + buf_set_byte(b, 20740, 101) + buf_set_byte(b, 20741, 0) + buf_set_byte(b, 20744, 99) + buf_set_byte(b, 20745, 111) + buf_set_byte(b, 20746, 109) + buf_set_byte(b, 20747, 109) + buf_set_byte(b, 20748, 105) + buf_set_byte(b, 20749, 116) + buf_set_byte(b, 20750, 0) + buf_set_byte(b, 20752, 98) + buf_set_byte(b, 20753, 97) + buf_set_byte(b, 20754, 116) + buf_set_byte(b, 20755, 99) + buf_set_byte(b, 20756, 104) + buf_set_byte(b, 20757, 45) + buf_set_byte(b, 20758, 99) + buf_set_byte(b, 20759, 111) + buf_set_byte(b, 20760, 109) + buf_set_byte(b, 20761, 109) + buf_set_byte(b, 20762, 105) + buf_set_byte(b, 20763, 116) + buf_set_byte(b, 20764, 0) + buf_set_byte(b, 20768, 103) + buf_set_byte(b, 20769, 99) + buf_set_byte(b, 20770, 0) + buf_set_byte(b, 20776, 45) + buf_set_byte(b, 20777, 45) + buf_set_byte(b, 20778, 98) + buf_set_byte(b, 20779, 97) + buf_set_byte(b, 20780, 115) + buf_set_byte(b, 20781, 101) + buf_set_byte(b, 20782, 0) + buf_set_byte(b, 20784, 116) + buf_set_byte(b, 20785, 120) + buf_set_byte(b, 20786, 108) + buf_set_byte(b, 20787, 111) + buf_set_byte(b, 20788, 103) + buf_set_byte(b, 20789, 0) + buf_set_byte(b, 20792, 116) + buf_set_byte(b, 20793, 120) + buf_set_byte(b, 20794, 108) + buf_set_byte(b, 20795, 111) + buf_set_byte(b, 20796, 103) + buf_set_byte(b, 20797, 46) + buf_set_byte(b, 20798, 106) + buf_set_byte(b, 20799, 115) + buf_set_byte(b, 20800, 111) + buf_set_byte(b, 20801, 110) + buf_set_byte(b, 20802, 108) + buf_set_byte(b, 20803, 0) + buf_set_byte(b, 20808, 45) + buf_set_byte(b, 20809, 45) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_1(b:int) -> int =
  let z = buf_set_byte(b, 20810, 100) + buf_set_byte(b, 20811, 114) + buf_set_byte(b, 20812, 121) + buf_set_byte(b, 20813, 45) + buf_set_byte(b, 20814, 114) + buf_set_byte(b, 20815, 117) + buf_set_byte(b, 20816, 110) + buf_set_byte(b, 20817, 0) + buf_set_byte(b, 20824, 123) + buf_set_byte(b, 20825, 34) + buf_set_byte(b, 20826, 111) + buf_set_byte(b, 20827, 112) + buf_set_byte(b, 20828, 34) + buf_set_byte(b, 20829, 58) + buf_set_byte(b, 20830, 34) + buf_set_byte(b, 20831, 108) + buf_set_byte(b, 20832, 101) + buf_set_byte(b, 20833, 97) + buf_set_byte(b, 20834, 115) + buf_set_byte(b, 20835, 101) + buf_set_byte(b, 20836, 34) + buf_set_byte(b, 20837, 44) + buf_set_byte(b, 20838, 34) + buf_set_byte(b, 20839, 115) + buf_set_byte(b, 20840, 121) + buf_set_byte(b, 20841, 109) + buf_set_byte(b, 20842, 34) + buf_set_byte(b, 20843, 58) + buf_set_byte(b, 20844, 34) + buf_set_byte(b, 20845, 0) + buf_set_byte(b, 20852, 34) + buf_set_byte(b, 20853, 44) + buf_set_byte(b, 20854, 34) + buf_set_byte(b, 20855, 98) + buf_set_byte(b, 20856, 97) + buf_set_byte(b, 20857, 115) + buf_set_byte(b, 20858, 101) + buf_set_byte(b, 20859, 34) + buf_set_byte(b, 20860, 58) + buf_set_byte(b, 20861, 34) + buf_set_byte(b, 20862, 0) + buf_set_byte(b, 20868, 34) + buf_set_byte(b, 20869, 44) + buf_set_byte(b, 20870, 34) + buf_set_byte(b, 20871, 111) + buf_set_byte(b, 20872, 107) + buf_set_byte(b, 20873, 34) + buf_set_byte(b, 20874, 58) + buf_set_byte(b, 20875, 49) + buf_set_byte(b, 20876, 125) + buf_set_byte(b, 20877, 10) + buf_set_byte(b, 20878, 0) + buf_set_byte(b, 20884, 123) + buf_set_byte(b, 20885, 34) + buf_set_byte(b, 20886, 111) + buf_set_byte(b, 20887, 112) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_2(b:int) -> int =
  let z = buf_set_byte(b, 20888, 34) + buf_set_byte(b, 20889, 58) + buf_set_byte(b, 20890, 34) + buf_set_byte(b, 20891, 99) + buf_set_byte(b, 20892, 111) + buf_set_byte(b, 20893, 109) + buf_set_byte(b, 20894, 109) + buf_set_byte(b, 20895, 105) + buf_set_byte(b, 20896, 116) + buf_set_byte(b, 20897, 34) + buf_set_byte(b, 20898, 44) + buf_set_byte(b, 20899, 34) + buf_set_byte(b, 20900, 115) + buf_set_byte(b, 20901, 121) + buf_set_byte(b, 20902, 109) + buf_set_byte(b, 20903, 34) + buf_set_byte(b, 20904, 58) + buf_set_byte(b, 20905, 34) + buf_set_byte(b, 20906, 0) + buf_set_byte(b, 20912, 34) + buf_set_byte(b, 20913, 44) + buf_set_byte(b, 20914, 34) + buf_set_byte(b, 20915, 110) + buf_set_byte(b, 20916, 101) + buf_set_byte(b, 20917, 119) + buf_set_byte(b, 20918, 34) + buf_set_byte(b, 20919, 58) + buf_set_byte(b, 20920, 34) + buf_set_byte(b, 20921, 0) + buf_set_byte(b, 20928, 34) + buf_set_byte(b, 20929, 44) + buf_set_byte(b, 20930, 34) + buf_set_byte(b, 20931, 116) + buf_set_byte(b, 20932, 120) + buf_set_byte(b, 20933, 108) + buf_set_byte(b, 20934, 111) + buf_set_byte(b, 20935, 103) + buf_set_byte(b, 20936, 34) + buf_set_byte(b, 20937, 58) + buf_set_byte(b, 20938, 49) + buf_set_byte(b, 20939, 44) + buf_set_byte(b, 20940, 34) + buf_set_byte(b, 20941, 111) + buf_set_byte(b, 20942, 107) + buf_set_byte(b, 20943, 34) + buf_set_byte(b, 20944, 58) + buf_set_byte(b, 20945, 49) + buf_set_byte(b, 20946, 125) + buf_set_byte(b, 20947, 10) + buf_set_byte(b, 20948, 0) + buf_set_byte(b, 20956, 123) + buf_set_byte(b, 20957, 34) + buf_set_byte(b, 20958, 111) + buf_set_byte(b, 20959, 112) + buf_set_byte(b, 20960, 34) + buf_set_byte(b, 20961, 58) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_3(b:int) -> int =
  let z = buf_set_byte(b, 20962, 34) + buf_set_byte(b, 20963, 99) + buf_set_byte(b, 20964, 111) + buf_set_byte(b, 20965, 109) + buf_set_byte(b, 20966, 109) + buf_set_byte(b, 20967, 105) + buf_set_byte(b, 20968, 116) + buf_set_byte(b, 20969, 34) + buf_set_byte(b, 20970, 44) + buf_set_byte(b, 20971, 34) + buf_set_byte(b, 20972, 101) + buf_set_byte(b, 20973, 114) + buf_set_byte(b, 20974, 114) + buf_set_byte(b, 20975, 111) + buf_set_byte(b, 20976, 114) + buf_set_byte(b, 20977, 34) + buf_set_byte(b, 20978, 58) + buf_set_byte(b, 20979, 34) + buf_set_byte(b, 20980, 67) + buf_set_byte(b, 20981, 79) + buf_set_byte(b, 20982, 78) + buf_set_byte(b, 20983, 70) + buf_set_byte(b, 20984, 76) + buf_set_byte(b, 20985, 73) + buf_set_byte(b, 20986, 67) + buf_set_byte(b, 20987, 84) + buf_set_byte(b, 20988, 34) + buf_set_byte(b, 20989, 44) + buf_set_byte(b, 20990, 34) + buf_set_byte(b, 20991, 115) + buf_set_byte(b, 20992, 121) + buf_set_byte(b, 20993, 109) + buf_set_byte(b, 20994, 34) + buf_set_byte(b, 20995, 58) + buf_set_byte(b, 20996, 34) + buf_set_byte(b, 20997, 0) + buf_set_byte(b, 21004, 34) + buf_set_byte(b, 21005, 44) + buf_set_byte(b, 21006, 34) + buf_set_byte(b, 21007, 101) + buf_set_byte(b, 21008, 120) + buf_set_byte(b, 21009, 112) + buf_set_byte(b, 21010, 101) + buf_set_byte(b, 21011, 99) + buf_set_byte(b, 21012, 116) + buf_set_byte(b, 21013, 34) + buf_set_byte(b, 21014, 58) + buf_set_byte(b, 21015, 34) + buf_set_byte(b, 21016, 0) + buf_set_byte(b, 21024, 34) + buf_set_byte(b, 21025, 44) + buf_set_byte(b, 21026, 34) + buf_set_byte(b, 21027, 97) + buf_set_byte(b, 21028, 99) + buf_set_byte(b, 21029, 116) + buf_set_byte(b, 21030, 117) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_4(b:int) -> int =
  let z = buf_set_byte(b, 21031, 97) + buf_set_byte(b, 21032, 108) + buf_set_byte(b, 21033, 34) + buf_set_byte(b, 21034, 58) + buf_set_byte(b, 21035, 34) + buf_set_byte(b, 21036, 0) + buf_set_byte(b, 21044, 34) + buf_set_byte(b, 21045, 44) + buf_set_byte(b, 21046, 34) + buf_set_byte(b, 21047, 111) + buf_set_byte(b, 21048, 107) + buf_set_byte(b, 21049, 34) + buf_set_byte(b, 21050, 58) + buf_set_byte(b, 21051, 48) + buf_set_byte(b, 21052, 125) + buf_set_byte(b, 21053, 10) + buf_set_byte(b, 21054, 0) + buf_set_byte(b, 21060, 123) + buf_set_byte(b, 21061, 34) + buf_set_byte(b, 21062, 111) + buf_set_byte(b, 21063, 112) + buf_set_byte(b, 21064, 34) + buf_set_byte(b, 21065, 58) + buf_set_byte(b, 21066, 34) + buf_set_byte(b, 21067, 99) + buf_set_byte(b, 21068, 111) + buf_set_byte(b, 21069, 109) + buf_set_byte(b, 21070, 109) + buf_set_byte(b, 21071, 105) + buf_set_byte(b, 21072, 116) + buf_set_byte(b, 21073, 34) + buf_set_byte(b, 21074, 44) + buf_set_byte(b, 21075, 34) + buf_set_byte(b, 21076, 115) + buf_set_byte(b, 21077, 121) + buf_set_byte(b, 21078, 109) + buf_set_byte(b, 21079, 34) + buf_set_byte(b, 21080, 58) + buf_set_byte(b, 21081, 34) + buf_set_byte(b, 21082, 0) + buf_set_byte(b, 21088, 34) + buf_set_byte(b, 21089, 44) + buf_set_byte(b, 21090, 34) + buf_set_byte(b, 21091, 115) + buf_set_byte(b, 21092, 104) + buf_set_byte(b, 21093, 97) + buf_set_byte(b, 21094, 50) + buf_set_byte(b, 21095, 53) + buf_set_byte(b, 21096, 54) + buf_set_byte(b, 21097, 34) + buf_set_byte(b, 21098, 58) + buf_set_byte(b, 21099, 34) + buf_set_byte(b, 21100, 0) + buf_set_byte(b, 21108, 34) + buf_set_byte(b, 21109, 44) + buf_set_byte(b, 21110, 34) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_5(b:int) -> int =
  let z = buf_set_byte(b, 21111, 115) + buf_set_byte(b, 21112, 105) + buf_set_byte(b, 21113, 103) + buf_set_byte(b, 21114, 34) + buf_set_byte(b, 21115, 58) + buf_set_byte(b, 21116, 34) + buf_set_byte(b, 21117, 0) + buf_set_byte(b, 21124, 34) + buf_set_byte(b, 21125, 44) + buf_set_byte(b, 21126, 34) + buf_set_byte(b, 21127, 98) + buf_set_byte(b, 21128, 121) + buf_set_byte(b, 21129, 116) + buf_set_byte(b, 21130, 101) + buf_set_byte(b, 21131, 115) + buf_set_byte(b, 21132, 34) + buf_set_byte(b, 21133, 58) + buf_set_byte(b, 21134, 0) + buf_set_byte(b, 21140, 125) + buf_set_byte(b, 21141, 10) + buf_set_byte(b, 21142, 0) + buf_set_byte(b, 21148, 123) + buf_set_byte(b, 21149, 34) + buf_set_byte(b, 21150, 111) + buf_set_byte(b, 21151, 112) + buf_set_byte(b, 21152, 34) + buf_set_byte(b, 21153, 58) + buf_set_byte(b, 21154, 34) + buf_set_byte(b, 21155, 98) + buf_set_byte(b, 21156, 97) + buf_set_byte(b, 21157, 116) + buf_set_byte(b, 21158, 99) + buf_set_byte(b, 21159, 104) + buf_set_byte(b, 21160, 45) + buf_set_byte(b, 21161, 99) + buf_set_byte(b, 21162, 111) + buf_set_byte(b, 21163, 109) + buf_set_byte(b, 21164, 109) + buf_set_byte(b, 21165, 105) + buf_set_byte(b, 21166, 116) + buf_set_byte(b, 21167, 34) + buf_set_byte(b, 21168, 44) + buf_set_byte(b, 21169, 34) + buf_set_byte(b, 21170, 111) + buf_set_byte(b, 21171, 107) + buf_set_byte(b, 21172, 34) + buf_set_byte(b, 21173, 58) + buf_set_byte(b, 21174, 0) + buf_set_byte(b, 21180, 44) + buf_set_byte(b, 21181, 34) + buf_set_byte(b, 21182, 102) + buf_set_byte(b, 21183, 97) + buf_set_byte(b, 21184, 105) + buf_set_byte(b, 21185, 108) + buf_set_byte(b, 21186, 34) + buf_set_byte(b, 21187, 58) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_6(b:int) -> int =
  let z = buf_set_byte(b, 21188, 0) + buf_set_byte(b, 21192, 125) + buf_set_byte(b, 21193, 10) + buf_set_byte(b, 21194, 0) + buf_set_byte(b, 21200, 123) + buf_set_byte(b, 21201, 34) + buf_set_byte(b, 21202, 111) + buf_set_byte(b, 21203, 112) + buf_set_byte(b, 21204, 34) + buf_set_byte(b, 21205, 58) + buf_set_byte(b, 21206, 34) + buf_set_byte(b, 21207, 103) + buf_set_byte(b, 21208, 99) + buf_set_byte(b, 21209, 34) + buf_set_byte(b, 21210, 44) + buf_set_byte(b, 21211, 34) + buf_set_byte(b, 21212, 100) + buf_set_byte(b, 21213, 114) + buf_set_byte(b, 21214, 121) + buf_set_byte(b, 21215, 95) + buf_set_byte(b, 21216, 114) + buf_set_byte(b, 21217, 117) + buf_set_byte(b, 21218, 110) + buf_set_byte(b, 21219, 34) + buf_set_byte(b, 21220, 58) + buf_set_byte(b, 21221, 0) + buf_set_byte(b, 21228, 44) + buf_set_byte(b, 21229, 34) + buf_set_byte(b, 21230, 111) + buf_set_byte(b, 21231, 107) + buf_set_byte(b, 21232, 34) + buf_set_byte(b, 21233, 58) + buf_set_byte(b, 21234, 49) + buf_set_byte(b, 21235, 125) + buf_set_byte(b, 21236, 10) + buf_set_byte(b, 21237, 0) + buf_set_byte(b, 21240, 69) + buf_set_byte(b, 21241, 95) + buf_set_byte(b, 21242, 73) + buf_set_byte(b, 21243, 78) + buf_set_byte(b, 21244, 86) + buf_set_byte(b, 21245, 65) + buf_set_byte(b, 21246, 82) + buf_set_byte(b, 21247, 73) + buf_set_byte(b, 21248, 65) + buf_set_byte(b, 21249, 78) + buf_set_byte(b, 21250, 84) + buf_set_byte(b, 21251, 0) + buf_set_byte(b, 21260, 102) + buf_set_byte(b, 21261, 105) + buf_set_byte(b, 21262, 120) + buf_set_byte(b, 21263, 95) + buf_set_byte(b, 21264, 115) + buf_set_byte(b, 21265, 121) + buf_set_byte(b, 21266, 110) + buf_set_byte(b, 21267, 116) + buf_set_byte(b, 21268, 97) + buf_set_byte(b, 21269, 120) + buf_set_byte(b, 21270, 95) + buf_set_byte(b, 21271, 101) + buf_set_byte(b, 21272, 102) + buf_set_byte(b, 21273, 102) + buf_set_byte(b, 21274, 101) + buf_set_byte(b, 21275, 99) + buf_set_byte(b, 21276, 116) + buf_set_byte(b, 21277, 95) + buf_set_byte(b, 21278, 99) + buf_set_byte(b, 21279, 111) + buf_set_byte(b, 21280, 110) + buf_set_byte(b, 21281, 116) + buf_set_byte(b, 21282, 114) + buf_set_byte(b, 21283, 97) + buf_set_byte(b, 21284, 99) + buf_set_byte(b, 21285, 116) + buf_set_byte(b, 21286, 0) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs(b:int) -> int = init_occ_strs_6(init_occ_strs_5(init_occ_strs_4(init_occ_strs_3(init_occ_strs_2(init_occ_strs_1(init_occ_strs_0(b)))))));
effect(mmap, openat, write, fsync, close)
fn append_file_sync(b:int, path_off:int, data_off:int, len:int, do_sync:int) -> int =
  let fd = sys_openat(-100, b + path_off, 656449, 384) in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   let fs = wr >= 0 ? (do_sync != 0 ? sys_fsync(fd) : 0) : -1 in
   let c0 = sys_close(fd) in
   wr >= 0 ? 0 : -1);

// ---- Fail-closed parse/effect/signature invariant check for .gs source ----
// Scalar slots (free in gs_symstore_dag.gs):
//   3432=paren, 3440=brace, 3448=brack, 3456=in_str, 3464=in_cmt, 3472=esc,
//   3480=err, 3488=src_off, 3496=fn_cnt, 3504=arrow_cnt, 3512=in_eff, 3520=src_len, 3528=eff_chars
effect(mmap)
fn is_id_ch(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_eff_ch(c:int) -> int =
  (is_id_ch(c) != 0 || c == 44 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn ver_step(b:int, i:int) -> int =
  let err = buf_u64(b, 3480) in
  err != 0 ? b :
  (let off = buf_u64(b, 3488) in
   let c = buf_byte(b, off + i) in
   let md = buf_u64(b, 3536) in
   (md != 0 && buf_u64(b, 3464) != 0) ?
     (c == 10 ? (b + ((buf_set_u64(b, 3464, 0) + buf_set_u64(b, 3536, 0)) & 0)) : (c == 0 ? (b + (buf_set_u64(b, 3480, 1) & 0)) : b)) :
   (let is_sp = c < 64 ? ((179237575196673 >> c) & 1) : (c < 128 ? ((2882304174505066496 >> (c - 64)) & 1) : 0) in
   (is_sp == 0 && md == 0) ? b :
  (let slen = buf_u64(b, 3520) in
   let in_cmt = buf_u64(b, 3464) in
   let in_str = buf_u64(b, 3456) in
   let esc = buf_u64(b, 3472) in
   let in_eff = buf_u64(b, 3512) in
   let z_tok = (in_cmt != 0 || in_str != 0 || in_eff != 0) ? 0 :
    (let prev_ok = (i == 0 || is_id_ch(buf_byte(b, off + i - 1)) == 0) ? 1 : 0 in
     let z_fn = (prev_ok == 1 && i + 2 < slen && c == 102 &&
                 buf_byte(b, off + i + 1) == 110 &&
                 (buf_byte(b, off + i + 2) == 32 || buf_byte(b, off + i + 2) == 9)) ?
                buf_set_u64(b, 3496, buf_u64(b, 3496) + 1) : 0 in
     let z_ar = (i + 1 < slen && c == 45 && buf_byte(b, off + i + 1) == 62) ?
                buf_set_u64(b, 3504, buf_u64(b, 3504) + 1) : 0 in
     let z_ef = (prev_ok == 1 && i + 6 < slen && c == 101 &&
                 buf_byte(b, off + i + 1) == 102 && buf_byte(b, off + i + 2) == 102 &&
                 buf_byte(b, off + i + 3) == 101 && buf_byte(b, off + i + 4) == 99 &&
                 buf_byte(b, off + i + 5) == 116 && buf_byte(b, off + i + 6) == 40) ?
                buf_set_u64(b, 3512, 1) : 0 in
     z_fn + z_ar + z_ef) in
  let z = err != 0 ? 0 :
    (c == 0 ? buf_set_u64(b, 3480, 1) :
     (in_cmt != 0 ? (c == 10 ? buf_set_u64(b, 3464, 0) : 0) :
      (in_str != 0 ?
        (esc != 0 ? buf_set_u64(b, 3472, 0) :
         (c == 92 ? buf_set_u64(b, 3472, 1) : (c == 34 ? buf_set_u64(b, 3456, 0) : 0))) :
        (in_eff == 2 ?
          (c == 41 ?
            ((buf_u64(b, 3528) <= 0 ? buf_set_u64(b, 3480, 6) : 0) +
             buf_set_u64(b, 3512, 0) + buf_set_u64(b, 3528, 0) +
             (buf_u64(b, 3432) <= 0 ? buf_set_u64(b, 3480, 2) : buf_set_u64(b, 3432, buf_u64(b, 3432) - 1))) :
           (is_eff_ch(c) == 0 ? buf_set_u64(b, 3480, 5) :
            (is_id_ch(c) != 0 ? buf_set_u64(b, 3528, buf_u64(b, 3528) + 1) : 0))) :
         (in_eff == 1 && c == 40 ?
            (buf_set_u64(b, 3512, 2) + buf_set_u64(b, 3528, 0) + buf_set_u64(b, 3432, buf_u64(b, 3432) + 1)) :
          (c == 47 && i + 1 < slen && buf_byte(b, off + i + 1) == 47 ? buf_set_u64(b, 3464, 1) :
           (c == 34 ? buf_set_u64(b, 3456, 1) :
            (c == 40 ? buf_set_u64(b, 3432, buf_u64(b, 3432) + 1) :
             (c == 41 ? (buf_u64(b, 3432) <= 0 ? buf_set_u64(b, 3480, 2) : buf_set_u64(b, 3432, buf_u64(b, 3432) - 1)) :
              (c == 123 ? buf_set_u64(b, 3440, buf_u64(b, 3440) + 1) :
               (c == 125 ? (buf_u64(b, 3440) <= 0 ? buf_set_u64(b, 3480, 3) : buf_set_u64(b, 3440, buf_u64(b, 3440) - 1)) :
                (c == 91 ? buf_set_u64(b, 3448, buf_u64(b, 3448) + 1) :
                 (c == 93 ? (buf_u64(b, 3448) <= 0 ? buf_set_u64(b, 3480, 4) : buf_set_u64(b, 3448, buf_u64(b, 3448) - 1)) : 0))))))))))))) in
   let zm = buf_set_u64(b, 3536, buf_u64(b, 3464) | buf_u64(b, 3456) | buf_u64(b, 3512)) in
   b + ((z_tok + z + zm) & 0))));

fn ver_has_sp(q:int) -> int =
  let m = 9259542123273814144 in
  let o = 72340172838076673 in
  let x0 = q in
  let x1 = q ^ 2459565876494606882 in
  let x2 = q ^ 2893606913523066920 in
  let x3 = q ^ 2965947086361143593 in
  let x4 = q ^ 3255307777713450285 in
  let x5 = q ^ 3399988123389603631 in
  let x6 = q ^ 6582955728264977243 in
  let x7 = q ^ 6727636073941130589 in
  let x8 = q ^ 8897841259083430779 in
  let x9 = q ^ 9042521604759584125 in
  let pm = ((((x0 - o) & (x0 ^ -1)) | ((x1 - o) & (x1 ^ -1)) | ((x2 - o) & (x2 ^ -1)) | ((x3 - o) & (x3 ^ -1)) |
             ((x4 - o) & (x4 ^ -1)) | ((x5 - o) & (x5 ^ -1)) | ((x6 - o) & (x6 ^ -1)) | ((x7 - o) & (x7 ^ -1)) |
             ((x8 - o) & (x8 ^ -1)) | ((x9 - o) & (x9 ^ -1))) & m) in
  pm != 0 ? 1 :
  (let f0 = q ^ 7378697629483820646 in
   let n1 = (q >> 8) ^ 7957419012188434030 in
   let q2 = q >> 16 in
   let s2 = q2 ^ 2314885530818453536 in
   let t2 = q2 ^ 651061555542690057 in
   let has_fn = (((f0 - o) & (f0 ^ -1)) & ((n1 - o) & (n1 ^ -1)) &
                 (((s2 - o) & (s2 ^ -1)) | ((t2 - o) & (t2 ^ -1))) & 141289400074368) in
   has_fn != 0 ? 1 :
   ((((q >> 56) & 255) == 102 || ((q >> 48) & 65535) == 28262 ||
     ((q >> 56) & 255) == 101 || ((q >> 48) & 65535) == 26213 ||
     ((q >> 40) & 16777215) == 6710885 || ((q >> 32) & 4294967295) == 1701209701 ||
     ((q >> 24) & 1099511627775) == 426902972005 || ((q >> 16) & 281474976710655) == 127970251794021) ? 1 : 0));

effect(mmap)
fn ver_step8(b:int, g:int) -> int =
  let err = buf_u64(b, 3480) in
  err != 0 ? b :
  (let off = buf_u64(b, 3488) in
   let i = g << 3 in
   let md = buf_u64(b, 3536) in
   let q = buf_u64(b, off + i) in
   let sp = md == 0 ? ver_has_sp(q) :
     ((buf_u64(b, 3464) != 0 && buf_u64(b, 3456) == 0 && buf_u64(b, 3512) == 0) ?
       (let x1 = q ^ 723401728380766730 in
        ((((q - 72340172838076673) & (q ^ -1)) | ((x1 - 72340172838076673) & (x1 ^ -1))) & -9187201950435737472) != 0 ? 1 : 0) : 1) in
   sp == 0 ? b :
   ver_step(ver_step(ver_step(ver_step(ver_step(ver_step(ver_step(ver_step(b, i), i + 1), i + 2), i + 3), i + 4), i + 5), i + 6), i + 7));

effect(mmap)
fn verify_gs_source(b:int, src_off:int, len:int) -> int =
  len <= 0 ? -1 :
  (let z = buf_set_u64(b, 3432, 0) + buf_set_u64(b, 3440, 0) + buf_set_u64(b, 3448, 0) +
           buf_set_u64(b, 3456, 0) + buf_set_u64(b, 3464, 0) + buf_set_u64(b, 3472, 0) +
           buf_set_u64(b, 3480, 0) + buf_set_u64(b, 3488, src_off) +
           buf_set_u64(b, 3496, 0) + buf_set_u64(b, 3504, 0) + buf_set_u64(b, 3512, 0) +
           buf_set_u64(b, 3520, len) + buf_set_u64(b, 3528, 0) + buf_set_u64(b, 3536, 0) in
   let n8 = len >> 3 in
   let b0 = n8 > 0 ? iterate(ver_step8, n8, b + (z & 0)) : (b + (z & 0)) in
   let base = n8 << 3 in
   let rem = len & 7 in
   let b1 = rem > 0 ?
     (let b_a = ver_step(b0, base) in
      rem == 1 ? b_a :
      (let b_b = ver_step(b_a, base + 1) in
       rem == 2 ? b_b :
       (let b_c = ver_step(b_b, base + 2) in
        rem == 3 ? b_c :
        (let b_d = ver_step(b_c, base + 3) in
         rem == 4 ? b_d :
         (let b_e = ver_step(b_d, base + 4) in
          rem == 5 ? b_e :
          (let b_f = ver_step(b_e, base + 5) in
           rem == 6 ? b_f : ver_step(b_f, base + 6))))))) : b0 in
   (buf_u64(b1, 3480) == 0 && buf_u64(b1, 3456) == 0 && buf_u64(b1, 3512) == 0 &&
    buf_u64(b1, 3432) == 0 && buf_u64(b1, 3440) == 0 && buf_u64(b1, 3448) == 0 &&
    buf_u64(b1, 3504) >= buf_u64(b1, 3496)) ? 0 : -1);

effect(time, mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close, proc)
fn write_obj_excl_lazy(b:int, dir_off:int, final_off:int, data_off:int, len:int, do_sync:int, allow_exist:int, bm_off:int) -> int =
  let fd0 = sys_openat(-100, b + final_off, 655553, 384) in
  let fd = (fd0 == -2) ?
    (let m = mkdir_ok(b, dir_off) in
     let zm = m == 0 ? buf_set_byte(b, bm_off, 1) : 0 in
     (m == 0 ? sys_openat(-100, b + final_off, 655553, 384) : -1) + (zm & 0)) : fd0 in
  fd == -17 ? (allow_exist != 0 ? 0 : 3) :
  (fd < 0 ? -1 :
   (let wr = write_all(b, fd, data_off, len) in
    wr < 0 ?
      (let c1 = sys_close(fd) in let u1 = sys_unlink(b + final_off) in -1) :
      (let fs = do_sync != 0 ? sys_fsync(fd) : 0 in
       let c2 = sys_close(fd) in
       (fs + c2) >= -4096 ? 0 : 0)));

effect(time, mmap, fsync, mkdir, unlink, rename, getpid)
fn ensure_shard_dirs_fast(b:int, prechecked:int) -> int =
  let sc0 = buf_byte(b, 12800) in
  let sc1 = buf_byte(b, 12801) in
  let oc0 = buf_byte(b, 12928) in
  let oc1 = buf_byte(b, 12929) in
  let s_idx = (((sc0 < 58 ? (sc0 - 48) : (sc0 - 87)) & 15) << 4) | ((sc1 < 58 ? (sc1 - 48) : (sc1 - 87)) & 15) in
  let o_idx = (((oc0 < 58 ? (oc0 - 48) : (oc0 - 87)) & 15) << 4) | ((oc1 < 58 ? (oc1 - 48) : (oc1 - 87)) & 15) in
  let need_o = (prechecked == 0 || buf_byte(b, 8999256 + o_idx) == 0) ? 1 : 0 in
  let need_s = (prechecked == 0 || buf_byte(b, 8999000 + s_idx) == 0) ? 1 : 0 in
  let mk_o = need_o != 0 ? mkdir_ok(b, 10624) : 0 in
  let mk_s = need_s != 0 ? ((mkdir_ok(b, 11136) != 0 || (buf_u64(b, 3608) == 0 && mkdir_ok(b, 11648) != 0)) ? -1 : 0) : 0 in
  let z_mk = ((need_o != 0 && mk_o == 0 && prechecked != 0) ? buf_set_byte(b, 8999256 + o_idx, 1) : 0) +
             ((need_s != 0 && mk_s == 0 && prechecked != 0) ? buf_set_byte(b, 8999000 + s_idx, 1) : 0) in
  ((mk_o != 0 || mk_s != 0) ? -1 : 0) + (z_mk & 0);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn occ_commit_core(b:int, emit_json:int, do_sync:int, prechecked:int) -> int =
  let bi = prechecked != 0 ? buf_u64(b, 3576) : 512 in
  let meta = 9000000 + (bi << 8) in
  let is_c = (prechecked != 0 && bi < 512 && buf_u64(b, meta) == 1) ? 1 : 0 in
  let data_off = is_c != 0 ? buf_u64(b, meta + 8) : 262144 in
  let prop_len = is_c != 0 ? buf_u64(b, meta + 16) : read_file_into(b, 14480, 262144, 1048576) in
  prop_len <= 0 ?
    (emit_json != 0 ? (let e = emit_err(b, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) : 1) :
  ((prechecked == 0 && verify_gs_source(b, data_off, prop_len) != 0) ?
    (emit_json != 0 ? (let e = emit_err(b, 21240, 14480, 21260) in (e >= 0 ? 4 : 4)) : 4) :
  ((prechecked == 0 && ensure_dag_dirs(b, 8192) != 0) ?
    (emit_json != 0 ? (let e = emit_err(b, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) : 1) :
  (let b_txd = prechecked == 0 ? build_path4(b, 12160, 8192, 20784, 0, 0) : b in
   (prechecked == 0 && mkdir_ok(b_txd, 12160) != 0) ?
     (emit_json != 0 ? (let e = emit_err(b_txd, 16762, 12160, 16820) in (e >= 0 ? 1 : 1)) : 1) :
   (let b8 = is_c != 0 ?
      (let c1 = copy_bytes(b_txd, 12800, meta + 24, 65) in
       let c2 = copy_bytes(c1, 12928, meta + 88, 65) in
       copy_bytes(c2, 13056, meta + 152, 65)) :
      (let symlen = slen_at(b_txd, 8500000, 256) in
       let b6 = sha256_hex_at(b_txd, 8500000, symlen, 12800) in
       let b7 = sha256_hex_at(b6, data_off, prop_len, 12928) in
       compute_sig_sha(b7, data_off, prop_len, 13056)) in
    let b9 = make_shard2(b8, 13696, 12800) in
    let b10 = make_shard2(b9, 13704, 12928) in
    let b11 = build_store_dir(b10, 10624, 16398, 7, 13704) in
    let b12 = build_store_dir(b11, 11136, 16406, 4, 13696) in
    let b13 = buf_u64(b12, 3608) != 0 ? b12 : build_store_dir(b12, 11648, 16411, 6, 13696) in
    (prechecked == 0 && ensure_shard_dirs_fast(b13, 0) != 0) ?
      (emit_json != 0 ? (let e = emit_err(b13, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) : 1) :
    (let b15 = buf_u64(b13, 3608) != 0 ? b13 : build_store_file(b13, 9600, 16411, 6, 13696, 12800, 16702, 6) in
     (buf_u64(b13, 3608) == 0 && acquire_lease(b15, 9600) != 0) ?
       (emit_json != 0 ? (let e = emit_err(b15, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) : 3) :
     (let b17 = build_store_file(b15, 10112, 16406, 4, 13696, 12800, 16551, 4) in
      let exp_none = (prechecked != 0 && seq_at(b17, 15104, 16683, 8) != 0) ? 1 : 0 in
      let has_prev = exp_none != 0 ? 0 : (read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0) in
      let prev_str = has_prev != 0 ? 13184 : 16683 in
      seq_at(b17, 15104, prev_str, 128) == 0 ?
        (let ul = buf_u64(b17, 3608) != 0 ? 0 : sys_unlink(b17 + 9600) in
         emit_json != 0 ?
           (let bo = out_reset(b17) in
            let bo1 = out_cstr(bo, 20956) in let bo2 = out_cstr(bo1, 8500000) in
            let bo3 = out_cstr(bo2, 21004) in let bo4 = out_cstr(bo3, 15104) in
            let bo5 = out_cstr(bo4, 21024) in let bo6 = out_cstr(bo5, prev_str) in
            let bo7 = out_cstr(bo6, 21044) in let fl = out_flush(bo7, 1) in
            3) :
           3) :
      (let b19 = build_store_file(b17, 8704, 16398, 7, 13704, 12928, 16697, 3) in
       let ow_rc = prechecked != 0 ? write_obj_excl_lazy(b19, 10624, 8704, data_off, prop_len, do_sync, 1, 8999256) : write_file_atomic_fast(b19, 10624, 8704, data_off, prop_len, do_sync) in
       ow_rc != 0 ? (let ul = buf_u64(b19, 3608) != 0 ? 0 : sys_unlink(b19 + 9600) in 1) :
       (let z_ok = buf_set_u64(b19, 15376, 8247280737127965307) + buf_set_u64(b19, 15384, 2909557) in
        let t0 = buf_app_cstr(b19 + (z_ok & 0), 15376, 11, 21061, 500) in
        let t1 = buf_app_cstr(b19, 15376, t0, 8500000, 500) in
        let t2 = buf_app_cstr(b19, 15376, t1, 20852, 500) in
        let t3 = buf_app_cstr(b19, 15376, t2, prev_str, 500) in
        let z_s = buf_set_byte(b19, 15376 + t3, 34) + buf_set_u64(b19, 15377 + t3, 2466321547698315820) in
        let t_s8 = (z_s & 0) + t3 + 9 in
        let t_s9 = buf_app_bytes(b19, 15376, t_s8, 12928, 64, 500) in
        let t4 = buf_app_cstr(b19, 15376, t_s9, 21088, 500) in
        let t5 = buf_app_bytes(b19, 15376, t4, 12928, 64, 500) in
        let t6 = buf_app_cstr(b19, 15376, t5, 21108, 500) in
        let t7 = buf_app_bytes(b19, 15376, t6, 13056, 64, 500) in
        let t8 = buf_app_cstr(b19, 15376, t7, 21124, 500) in
        let t9 = buf_append_i64(b19, 15376, t8, prop_len) in
        let t10 = buf_app_cstr(b19, 15376, t9, 21140, 510) in
        let tx_prev = prechecked != 0 ? buf_u64(b19, 3584) : 0 in
        let tx_need_fl = (prechecked != 0 && (tx_prev + t10) > 260000) ? 1 : 0 in
        let b_txp = (prechecked == 0 || tx_need_fl != 0) ? build_path4(b19, 12160, 8192, 20784, 20792, 0) : b19 in
        let fl_rc = tx_need_fl != 0 ? append_file_sync(b_txp, 12160, 9131072, tx_prev, 0) : 0 in
        let tx_base = tx_need_fl != 0 ? 0 : tx_prev in
        let b_txw = (prechecked != 0 && fl_rc == 0) ?
          (let bc = copy_bytes(b_txp, 9131072 + tx_base, 15376, t10) in
           bc + (buf_set_u64(bc, 3584, tx_base + t10) & 0)) : b_txp in
        let tx_rc = prechecked == 0 ? append_file_sync(b_txw, 12160, 15376, t10, do_sync) : fl_rc in
        tx_rc != 0 ? (let ul = buf_u64(b_txw, 3608) != 0 ? 0 : sys_unlink(b_txw + 9600) in 1) :
        (let p0 = buf_app_bytes(b_txw, 15376, 0, 12928, 64, 508) in
         let p1 = buf_app_u8(b_txw, 15376, p0, 9, 508) in
         let p2 = buf_app_cstr(b_txw, 15376, p1, 8500000, 508) in
         let p3 = buf_app_u8(b_txw, 15376, p2, 9, 508) in
         let p4 = buf_app_bytes(b_txw, 15376, p3, 13056, 64, 508) in
         let p4t = buf_app_u8(b_txw, 15376, p4, 9, 508) in
         let p4s = buf_append_i64(b_txw, 15376, p4t, prop_len) in
         let p5 = buf_app_u8(b_txw, 15376, p4s, 10, 510) in
         let rw_rc = (prechecked != 0 && has_prev == 0) ? write_obj_excl_lazy(b_txw, 11136, 10112, 15376, p5, do_sync, 0, 8999000) : write_file_atomic_fast(b_txw, 11136, 10112, 15376, p5, do_sync) in
         let z_rb = (prechecked != 0 && rw_rc != 0) ? buf_set_u64(b_txw, 3584, tx_base) : 0 in
         let ul = buf_u64(b_txw, 3608) != 0 ? (z_rb & 0) : sys_unlink(b_txw + 9600 + (z_rb & 0)) in
         let b_ri = (prechecked == 0 && rw_rc == 0) ? build_path4(b_txw, 12160, 8192, 16693, 19584, 0) : b_txw in
         let ul_ri = (prechecked == 0 && rw_rc == 0) ? sys_unlink(b_ri + 12160) : 0 in
         rw_rc != 0 ? 1 :
         (emit_json != 0 ?
           (let bo = out_reset(b_txw) in
            let bo1 = out_cstr(bo, 20884) in let bo2 = out_cstr(bo1, 8500000) in
            let bo3 = out_cstr(bo2, 20852) in let bo4 = out_cstr(bo3, prev_str) in
            let bo5 = out_cstr(bo4, 20912) in let bo6 = out_bytes(bo5, 12928, 64) in
            let bo7 = out_cstr(bo6, 20928) in let fl = out_flush(bo7, 1) in
            0) : 0))))))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_lease(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 20736, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   ensure_dag_dirs(b2, 8192) != 0 ?
     (let e = emit_err(b2, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let symlen = slen_at(b2, 8500000, 256) in
    let b3 = sha256_hex_at(b2, 8500000, symlen, 12800) in
    let b4 = make_shard2(b3, 13696, 12800) in
    let b5 = build_path4(b4, 11136, 8192, 16406, 13696, 0) in
    let b6 = build_path4(b5, 11648, 8192, 16411, 13696, 0) in
    (mkdir_ok(b6, 11136) != 0 || mkdir_ok(b6, 11648) != 0) ?
      (let e = emit_err(b6, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b7 = make_sha_file(b6, 12672, 12800, 16702) in
     let b8 = build_path4(b7, 9600, 8192, 16411, 13696, 12672) in
     acquire_lease(b8, 9600) != 0 ?
       (let e = emit_err(b8, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) :
     (let b9 = make_sha_file(b8, 12672, 12800, 16551) in
      let b10 = build_path4(b9, 10112, 8192, 16406, 13696, 12672) in
      let has_prev = read_ref_record(b10, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
      let prev_str = has_prev != 0 ? 13184 : 16683 in
      let ul = sys_unlink(b10 + 9600) in
      let bo = out_reset(b10) in
      let bo1 = out_cstr(bo, 20824) in let bo2 = out_cstr(bo1, 8500000) in
      let bo3 = out_cstr(bo2, 20852) in let bo4 = out_cstr(bo3, prev_str) in
      let bo5 = out_cstr(bo4, 20868) in let fl = out_flush(bo5, 1) in
      0))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_occ_commit(b:int) -> int =
  let argc = cli_argc() in
  argc < 7 ? (let e = emit_err(b, 16788, 20744, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let b3 = copy_argv(b2, 4, 14480) in
   let b4 = copy_argv(b3, 5, 12672) in
   seq_at(b4, 12672, 20776, 16) == 0 ?
     (let e = emit_err(b4, 16788, 12672, 16854) in (e >= 0 ? 2 : 2)) :
   (let b5 = copy_argv(b4, 6, 15104) in
    occ_commit_core(b5, 1, 1, 0)));

// Pass 1: fail-closed validation of source parse/effect invariants + OCC base for ALL entries
effect(mmap, openat, fstat, read, close)
fn batch_val_step(b:int, i:int) -> int =
  let err = buf_u64(b, 3424) in
  let argc = buf_u64(b, 3400) in
  let idx = 3 + i * 3 in
  (err != 0 || (idx + 2) >= argc) ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b3 = copy_argv(b1, idx + 1, 14480) in
   let cur = buf_u64(b3, 3560) in
   let avail = 16700000 - cur in
   let use_c = (i < 512 && avail >= 1048576) ? 1 : 0 in
   let dst_off = use_c != 0 ? cur : 262144 in
   let cap = 1048576 in
   let pl0 = read_small_file(b3, 14480, dst_off, cap) in let prop_len = (pl0 >= 0 && pl0 < cap) ? pl0 : read_file_into(b3, 14480, dst_off, cap) in
   prop_len <= 0 ? (b3 + (buf_set_u64(b3, 3424, 1) & 0)) :
   (verify_gs_source(b3, dst_off, prop_len) != 0 ? (b3 + (buf_set_u64(b3, 3424, 4) & 0)) :
    (let symlen = slen_at(b3, 8500000, 256) in
     let b4 = sha256_hex_at(b3, 8500000, symlen, 12800) in
     (use_c == 0 ? b4 :
      (let b8 = sha256_hex_at(b4, dst_off, prop_len, 12928) in
       let b9 = compute_sig_sha_reuse(b8, dst_off, prop_len, 12928, 13056) in
       let meta = 9000000 + (i << 8) in
       let z = buf_set_u64(b9, meta, 1) + buf_set_u64(b9, meta + 8, dst_off) + buf_set_u64(b9, meta + 16, prop_len) + buf_set_u64(b9, 3560, cur + prop_len) in
       let c1 = copy_bytes(b9 + (z & 0), meta + 24, 12800, 65) in
       let c2 = copy_bytes(c1, meta + 88, 12928, 65) in
       copy_bytes(c2, meta + 152, 13056, 65))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn batch_commit_step(b:int, i:int) -> int =
  let argc = buf_u64(b, 3400) in
  let idx = 3 + i * 3 in
  (idx + 2) >= argc ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b2 = (i < 512 && buf_u64(b1, 9000000 + (i << 8)) != 0) ? b1 : copy_argv(b1, idx + 1, 14480) in
   let b3 = copy_argv(b2, idx + 2, 15104) in
   let z0 = (buf_set_u64(b3, 3576, i) & 0) in
   let rc = occ_commit_core(b3 + (z0 & 0), 0, 0, 1) in
   let z = rc == 0 ? (buf_set_u64(b3, 3416, buf_u64(b3, 3416) + 1) & 0) : (buf_set_u64(b3, 3424, buf_u64(b3, 3424) + 1) & 0) in
   b3 + (z & 0));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit(b:int) -> int =
  let argc = cli_argc() in
  (argc < 6 || (((argc - 3) / 3) * 3) != (argc - 3)) ? (let e = emit_err(b, 16788, 20752, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1_s = copy_argv(b, 2, 8192) in let z_sl = buf_set_u64(b1_s, 3592, slen_at(b1_s, 8192, 512)) + buf_set_u64(b1_s, 3600, sys_getpid()) in let b1 = b1_s + (z_sl & 0) in
   let n = (argc - 3) / 3 in
   let z = buf_set_u64(b1, 3400, argc) + buf_set_u64(b1, 3416, 0) + buf_set_u64(b1, 3424, 0) + buf_set_u64(b1, 3560, 9393216) + buf_set_u64(b1, 3584, 0) in
   let bv = (z & 0) + (n > 0 ? iterate(batch_val_step, n, b1) : b1) in
   let val_err = buf_u64(bv, 3424) in
   val_err != 0 ?
     (let bo = out_reset(bv) in
      let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, 0) in
      let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, n) in
      let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
      val_err) :
     ((ensure_dag_dirs(bv, 8192) != 0 || mkdir_ok(build_path4(bv, 12160, 8192, 20784, 0, 0), 12160) != 0) ?
        (let e = emit_err(bv, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
      (let b_lp = n > 0 ? build_path4(bv, 9600, 8192, 16411, 16702, 0) : bv in
       let bl_rc = n > 0 ? acquire_lease(b_lp, 9600) : 0 in
       bl_rc != 0 ?
         (let e = emit_err(b_lp, 16770, 8192, 16844) in (e >= 0 ? 3 : 3)) :
       (let z_bl = buf_set_u64(b_lp, 3608, 1) in
        let b2_raw = n > 0 ? iterate(batch_commit_step, n, b_lp + (z_bl & 0)) : b_lp in
        let z_bl0 = buf_set_u64(b2_raw, 3608, 0) in
        let b_lpu = n > 0 ? build_path4(b2_raw + (z_bl0 & 0), 9600, 8192, 16411, 16702, 0) : b2_raw in
        let ul_bl = n > 0 ? sys_unlink(b_lpu + 9600) : 0 in
        let b2 = b_lpu + (ul_bl & 0) in
      let ok_c = buf_u64(b2, 3416) in
      let fail_c = buf_u64(b2, 3424) in
      let b_ri = ok_c > 0 ? build_path4(b2, 12160, 8192, 16693, 19584, 0) : b2 in
      let ul_ri = ok_c > 0 ? sys_unlink(b_ri + 12160) : 0 in
      let tx_rem = buf_u64(b_ri, 3584) in
      let b_txd = ok_c > 0 ? build_path4(b_ri, 12160, 8192, 20784, 0, 0) : b_ri in
      let b_txp = ok_c > 0 ? build_path4(b_txd, 11648, 8192, 20784, 20792, 0) : b_txd in
      let tx_fl_rc = tx_rem > 0 ? append_file_sync(b_txp, 11648, 9131072, tx_rem, 0) : 0 in
      let fail_f = tx_fl_rc != 0 ? (fail_c + 1) : fail_c in
      let fd_tx = ok_c > 0 ? openat_ro_nf(b_txp, 11648) : -1 in
      let fs_tx = fd_tx >= 0 ? sys_fsync(fd_tx) : 0 in
      let cl_tx = fd_tx >= 0 ? sys_close(fd_tx) : 0 in
      let b_sd = ok_c > 0 ? fsync_dir(b_txp, 12160) : b_txp in
      let bo = out_reset(b_sd) in
      let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, ok_c) in
      let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, fail_f) in
      let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
      fail_f == 0 ? 0 : 3))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_gc(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 20768, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let dry = (argc >= 4 && seq_at(copy_argv(b1, 3, 12672), 12672, 20808, 16) != 0) ? 1 : 0 in
   ensure_dag_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let bo = out_reset(b1) in
    let bo1 = out_cstr(bo, 21200) in let bo2 = out_i64(bo1, dry) in
    let bo3 = out_cstr(bo2, 21228) in let fl = out_flush(bo3, 1) in
    0));


effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)

effect(mmap)
fn init_pack_strs(b:int) -> int =
  let z = (buf_set_u64(b, 21300, 7453294854947430768) & 0) + buf_set_byte(b, 21308, 0) +
          (buf_set_u64(b, 21316, 8026308887272776034) & 0) + (buf_set_u64(b, 21324, 7161128223024704877) & 0) + buf_set_byte(b, 21332, 107) + buf_set_byte(b, 21333, 0) +
          (buf_set_u64(b, 21340, 7809639168886464877) & 0) + (buf_set_u64(b, 21348, 7738135719178500713) & 0) + buf_set_byte(b, 21356, 0) +
          (buf_set_u64(b, 21364, 7863911818931937915) & 0) + (buf_set_u64(b, 21372, 7596553776985896033) & 0) + (buf_set_u64(b, 21380, 2480185289942590842) & 0) + (buf_set_u64(b, 21388, 63919505744428) & 0) +
          (buf_set_u64(b, 21400, 4189034201484567084) & 0) + buf_set_byte(b, 21408, 0) in
  b + (z & 0);

effect(mmap)
fn pack_ht_put_s(b:int, i:int) -> int =
  buf_u64(b, 3688) != 0 ? b :
  (let sl = 33554432 + (((buf_u64(b, 3664) + i) & 16383) << 7) in
   let so = buf_u64(b, 3672) in
   (buf_u64(b, sl) == 0 || memeq_at(b, sl, so, 64) != 0) ?
     (let c1 = copy_bytes(b, sl, so, 64) in
      let c2 = copy_bytes(c1, sl + 64, buf_u64(c1, 3680), 64) in
      c2 + ((buf_set_u64(c2, 3688, 1) & 0) & 0)) : b);

effect(mmap)
fn pack_ht_put(b:int, sym_off:int, body_off:int) -> int =
  let z = buf_set_u64(b, 3664, buf_u64(b, sym_off) & 16383) + buf_set_u64(b, 3672, sym_off) + buf_set_u64(b, 3680, body_off) + buf_set_u64(b, 3688, 0) in
  let b1 = pack_ht_put_s(b + (z & 0), 0) in
  buf_u64(b1, 3688) != 0 ? b1 : iterate(pack_ht_put_s, 255, b1);

effect(mmap)
fn pack_ht_get_s(b:int, i:int) -> int =
  buf_u64(b, 3688) != 0 ? b :
  (let sl = 33554432 + (((buf_u64(b, 3664) + i) & 16383) << 7) in
   buf_u64(b, sl) == 0 ? (b + ((buf_set_u64(b, 3688, 2) & 0) & 0)) :
   (memeq_at(b, sl, buf_u64(b, 3672), 64) != 0 ?
     (let oo = buf_u64(b, 3680) in
      let c1 = copy_bytes(b, oo, sl + 64, 64) in
      let z = buf_set_byte(c1, oo + 64, 0) + (buf_set_u64(c1, 3688, 1) & 0) in
      c1 + (z & 0)) : b));

effect(mmap)
fn pack_ht_get(b:int, sym_off:int, out_off:int) -> int =
  let z = buf_set_u64(b, 3664, buf_u64(b, sym_off) & 16383) + buf_set_u64(b, 3672, sym_off) + buf_set_u64(b, 3680, out_off) + buf_set_u64(b, 3688, 0) in
  let b0 = pack_ht_get_s(b + (z & 0), 0) in
  let b1 = buf_u64(b0, 3688) != 0 ? b0 : iterate(pack_ht_get_s, 255, b0) in
  buf_u64(b1, 3688) == 1 ? 1 : 0;

effect(mmap)
fn pack_load_s(b:int, _i:int) -> int =
  buf_u64(b, 3656) != 0 ? b :
  (let pos = buf_u64(b, 3632) in
   let end = buf_u64(b, 3640) in
   (pos + 216) > end ? (b + (buf_set_u64(b, 3656, 1) & 0)) :
   (buf_u64(b, pos) != 3544415658971255623 ? (b + (buf_set_u64(b, 3656, -1) & 0)) :
    (let bl = buf_u64(b, pos + 8) in
     let sl = buf_u64(b, pos + 16) in
     (bl < 0 || sl < 0 || sl > 256 || (pos + 216 + sl + bl) > end) ? (b + (buf_set_u64(b, 3656, -1) & 0)) :
     (let bp = pack_ht_put(b, pos + 24, pos + 88) in
      bp + (buf_set_u64(bp, 3632, pos + 216 + sl + bl) & 0)))));

effect(mmap)
fn pack_load_rec(b:int, pos:int, end:int) -> int =
  let z = (buf_set_u64(b, 3632, pos) & 0) + (buf_set_u64(b, 3640, end) & 0) + (buf_set_u64(b, 3656, 0) & 0) in
  let b1 = iterate(pack_load_s, 20000, b + (z & 0)) in
  buf_u64(b1, 3656) < 0 ? -1 : 0;

effect(mmap, openat, write, fsync, close)
fn pack_commit_emit(b:int, data_off:int, prop_len:int, prev_str:int) -> int =
  seq_at(b, 15104, prev_str, 128) == 0 ? (b + (buf_set_u64(b, 3424, buf_u64(b, 3424) + 1) & 0)) :
  (let symlen = slen_at(b, 8500000, 256) in
   let pb = buf_u64(b, 3616) in
   let need = 216 + symlen + prop_len in
   let pf_rc = (pb > 0 && (pb + need) > 7990000) ? append_file_sync(b, 11136, 17040000, pb, 0) : 0 in
   let pbase = (pb + need) > 7990000 ? 0 : pb in
   let is_huge = need > 7990000 ? 1 : 0 in
   pf_rc != 0 ? (b + (buf_set_u64(b, 3424, buf_u64(b, 3424) + 1) & 0)) :
   (let hdr = 17040000 + pbase in
    let zh = buf_set_u64(b, hdr, 3544415658971255623) + buf_set_u64(b, hdr + 8, prop_len) + buf_set_u64(b, hdr + 16, symlen) in
    let c1 = copy_bytes(b + (zh & 0), hdr + 24, 12800, 64) in
    let c2 = copy_bytes(c1, hdr + 88, 12928, 64) in
    let c3 = copy_bytes(c2, hdr + 152, 13056, 64) in
    let c4 = copy_bytes(c3, hdr + 216, 8500000, symlen) in
    let c5 = is_huge != 0 ?
      (let hf = append_file_sync(c4, 11136, 17040000, 216 + symlen, 0) in
       let bf = hf == 0 ? append_file_sync(c4, 11136, data_off, prop_len, 0) : -1 in
       c4 + ((hf | bf) & 0)) :
      copy_bytes(c4, hdr + 216 + symlen, data_off, prop_len) in
    let c6 = pack_ht_put(c5, 12800, 12928) in
    let z_pb = buf_set_u64(c6, 3616, is_huge != 0 ? 0 : (pbase + need)) in
    let z_ok = buf_set_u64(c6 + (z_pb & 0), 15376, 8247280737127965307) + buf_set_u64(c6, 15384, 2909557) in
    let t0 = buf_app_bytes(c6 + (z_ok & 0), 15376, 11, 21061, 21, 500) in
    let t1 = buf_app_bytes(c6, 15376, t0, 8500000, symlen, 500) in
    let t2 = buf_app_bytes(c6, 15376, t1, 20852, 10, 500) in
    let t3 = buf_app_bytes(c6, 15376, t2, prev_str, prev_str == 16683 ? 4 : 64, 500) in
    let z_s = buf_set_byte(c6, 15376 + t3, 34) + buf_set_u64(c6, 15377 + t3, 2466321547698315820) in
    let t_s9 = buf_app_bytes(c6, 15376, (z_s & 0) + t3 + 9, 12928, 64, 500) in
    let t4 = buf_app_bytes(c6, 15376, t_s9, 21088, 12, 500) in
    let t5 = buf_app_bytes(c6, 15376, t4, 12928, 64, 500) in
    let t6 = buf_app_bytes(c6, 15376, t5, 21108, 9, 500) in
    let t7 = buf_app_bytes(c6, 15376, t6, 13056, 64, 500) in
    let t8 = buf_app_bytes(c6, 15376, t7, 21124, 10, 500) in
    let t9 = buf_append_i64(c6, 15376, t8, prop_len) in
    let t10 = buf_app_bytes(c6, 15376, t9, 21140, 2, 510) in
    let txp = buf_u64(c6, 3584) in
    let tx_fl = (txp + t10) > 260000 ? append_file_sync(c6, 10624, 9131072, txp, 0) : 0 in
    let txb = (txp + t10) > 260000 ? 0 : txp in
    let bc = copy_bytes(c6, 9131072 + txb, 15376, t10) in
    let zf = buf_set_u64(bc, 3584, txb + t10) + buf_set_u64(bc, 3416, buf_u64(bc, 3416) + 1) in
    bc + ((zf | tx_fl) & 0)));
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn pack_commit_step(b:int, i:int) -> int =
  let argc = buf_u64(b, 3400) in
  let idx = 3 + i * 3 in
  (idx + 2) >= argc ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b3 = copy_argv(b1, idx + 2, 15104) in
   let meta = 9000000 + (i << 8) in
   let is_c = (i < 512 && buf_u64(b3, meta) == 1) ? 1 : 0 in
   is_c == 0 ?
     (let b4 = copy_argv(b3, idx + 1, 14480) in
      let pl0 = read_small_file(b4, 14480, 262144, 1048576) in
      let prop_len = (pl0 >= 0 && pl0 < 1048576) ? pl0 : read_file_into(b4, 14480, 262144, 1048576) in
      prop_len <= 0 ? (b4 + (buf_set_u64(b4, 3424, buf_u64(b4, 3424) + 1) & 0)) :
      (let symlen = slen_at(b4, 8500000, 256) in
       let b5 = sha256_hex_at(b4, 8500000, symlen, 12800) in
       let b6 = sha256_hex_at(b5, 262144, prop_len, 12928) in
       let b8 = compute_sig_sha_reuse(b6, 262144, prop_len, 12928, 13056) in
       let in_ht = pack_ht_get(b8, 12800, 13184) in
       let exp_none = seq_at(b8, 15104, 16683, 8) != 0 ? 1 : 0 in
       let has_prev = in_ht != 0 ? 1 : (exp_none != 0 ? 0 :
         (let bs = make_shard2(b8, 13696, 12800) in
          let br = build_store_file(bs, 10112, 16406, 4, 13696, 12800, 16551, 4) in
          read_ref_record(br, 10112, 13184, 13440, 13312) == 0 ? 1 : 0)) in
       let prev_str = has_prev != 0 ? 13184 : 16683 in
       pack_commit_emit(b8, 262144, prop_len, prev_str))) :
   (let data_off = buf_u64(b3, meta + 8) in
    let prop_len = buf_u64(b3, meta + 16) in
    let c1 = copy_bytes(b3, 12800, meta + 24, 65) in
    let c2 = copy_bytes(c1, 12928, meta + 88, 65) in
    let b8 = copy_bytes(c2, 13056, meta + 152, 65) in
    let in_ht = pack_ht_get(b8, 12800, 13184) in
    let exp_none = seq_at(b8, 15104, 16683, 8) != 0 ? 1 : 0 in
    let has_prev = in_ht != 0 ? 1 : (exp_none != 0 ? 0 :
      (let bs = make_shard2(b8, 13696, 12800) in
       let br = build_store_file(bs, 10112, 16406, 4, 13696, 12800, 16551, 4) in
       read_ref_record(br, 10112, 13184, 13440, 13312) == 0 ? 1 : 0)) in
    let prev_str = has_prev != 0 ? 13184 : 16683 in
    pack_commit_emit(b8, data_off, prop_len, prev_str)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit_pack_tail(b_lp:int, n:int) -> int =
  let z_bl = (buf_set_u64(b_lp, 3608, 1) & 0) in
  let b2_raw = n > 0 ? iterate(pack_commit_step, n, b_lp + (z_bl & 0)) : b_lp in
  let z_bl0 = (buf_set_u64(b2_raw, 3608, 0) & 0) in
  let b2_p = b2_raw + (z_bl0 & 0) in
  let b_txd = build_path4(b2_p, 12160, 8192, 20784, 0, 0) in
  let b_txp = build_path4(b_txd, 10624, 8192, 20784, 20792, 0) in
  let b2 = build_path4(b_txp, 11136, 8192, 20784, 21300, 0) in
  let ok_c = buf_u64(b2, 3416) in
  let fail_c = buf_u64(b2, 3424) in
  let pb = buf_u64(b2, 3616) in
  let pk_rc = pb > 0 ? append_file_sync(b2, 11136, 17040000, pb, 1) : 0 in
  let tx_rem = buf_u64(b2, 3584) in
  let tx_rc = tx_rem > 0 ? append_file_sync(b2, 10624, 9131072, tx_rem, 1) : 0 in
  let b_sd = ok_c > 0 ? fsync_dir(b2, 12160) : b2 in
  let ul_bl = n > 0 ? sys_unlink(b_sd + 9600) : 0 in
  let fail_f = (pk_rc != 0 || tx_rc != 0) ? (fail_c + 1) : fail_c in
  let bo = out_reset(b_sd + (ul_bl & 0)) in
  let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, ok_c) in
  let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, fail_f) in
  let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
  fail_f == 0 ? 0 : 3;

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit_pack(b:int) -> int =
  let argc = cli_argc() in
  (argc < 6 || (((argc - 3) / 3) * 3) != (argc - 3)) ? (let e = emit_err(b, 16788, 21316, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1_s = copy_argv(b, 2, 8192) in let z_sl = buf_set_u64(b1_s, 3592, slen_at(b1_s, 8192, 512)) + buf_set_u64(b1_s, 3600, sys_getpid()) in let b1 = b1_s + (z_sl & 0) in
   let n = (argc - 3) / 3 in
   let z = buf_set_u64(b1, 3400, argc) + buf_set_u64(b1, 3416, 0) + buf_set_u64(b1, 3424, 0) + buf_set_u64(b1, 3560, 9393216) + buf_set_u64(b1, 3584, 0) + buf_set_u64(b1, 3616, 0) in
   let bv = (z & 0) + (n > 0 ? iterate(batch_val_step, n, b1) : b1) in
   let val_err = buf_u64(bv, 3424) in
   val_err != 0 ?
     (let bo = out_reset(bv) in let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, 0) in
      let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, n) in
      let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in val_err) :
   (let b_txd = build_path4(bv, 12160, 8192, 20784, 0, 0) in
    let b_txp = build_path4(b_txd, 10624, 8192, 20784, 20792, 0) in
    let b_pkp = build_path4(b_txp, 11136, 8192, 20784, 21300, 0) in
    (ensure_dag_dirs(b_pkp, 8192) != 0 || mkdir_ok(b_pkp, 12160) != 0) ?
      (let e = emit_err(b_pkp, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b_lp = n > 0 ? build_path4(b_pkp, 9600, 8192, 16411, 16702, 0) : b_pkp in
     let bl_rc = n > 0 ? acquire_lease(b_lp, 9600) : 0 in
     bl_rc != 0 ? (let e = emit_err(b_lp, 16770, 8192, 16844) in (e >= 0 ? 3 : 3)) :
     (let plen = read_small_file(b_lp, 11136, 25040000, 8000000) in
      let lrc = plen > 0 ? pack_load_rec(b_lp, 25040000, 25040000 + plen) : 0 in
      lrc != 0 ? (let ul = sys_unlink(b_lp + 9600) in 1) :
      (cmd_batch_commit_pack_tail(b_lp, n))))));

effect(time, mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close, proc)
fn mat_pack_s(b:int, _i:int) -> int =
  buf_u64(b, 3696) != 0 ? b :
  (let pos = buf_u64(b, 3632) in
   let end = buf_u64(b, 3640) in
   (pos + 216) > end ? (b + (buf_set_u64(b, 3696, 1) & 0)) :
   (buf_u64(b, pos) != 3544415658971255623 ? (b + (buf_set_u64(b, 3696, -1) & 0)) :
    (let bl = buf_u64(b, pos + 8) in
     let sl = buf_u64(b, pos + 16) in
     (bl < 0 || sl < 0 || sl > 256 || (pos + 216 + sl + bl) > end) ? (b + (buf_set_u64(b, 3696, -1) & 0)) :
     (let c1 = copy_bytes(b, 12800, pos + 24, 64) in let z1 = buf_set_byte(c1, 12864, 0) in
      let c2 = copy_bytes(c1 + (z1 & 0), 12928, pos + 88, 64) in let z2 = buf_set_byte(c2, 12992, 0) in
      let c3 = copy_bytes(c2 + (z2 & 0), 13056, pos + 152, 64) in let z3 = buf_set_byte(c3, 13120, 0) in
      let c4 = copy_bytes(c3 + (z3 & 0), 8500000, pos + 216, sl) in let z4 = buf_set_byte(c4, 8500000 + sl, 0) in
      let b13 = build_store_file(build_store_dir(build_store_dir(make_shard2(make_shard2(c4 + (z4 & 0), 13696, 12800), 13704, 12928), 10624, 16398, 7, 13704), 11136, 16406, 4, 13696), 8704, 16398, 7, 13704, 12928, 16697, 3) in
      let ow = write_obj_excl_lazy(b13, 10624, 8704, pos + 216 + sl, bl, 0, 1, 8999256) in
      let b14 = build_store_file(b13, 10112, 16406, 4, 13696, 12800, 16551, 4) in
      let p5 = buf_app_u8(b14, 15376, buf_append_i64(b14, 15376, buf_app_u8(b14, 15376, buf_app_bytes(b14, 15376, buf_app_u8(b14, 15376, buf_app_cstr(b14, 15376, buf_app_u8(b14, 15376, buf_app_bytes(b14, 15376, 0, 12928, 64, 508), 9, 508), 8500000, 508), 9, 508), 13056, 64, 508), 9, 508), bl), 10, 510) in
      let mr = sys_mkdir(b14 + 11136, 448) in
      let rw = write_file_atomic_fast(b14 + (mr & 0), 11136, 10112, 15376, p5, 0) in
      let z = buf_set_u64(b14, 3632, pos + 216 + sl + bl) + ((ow == 0 && rw == 0) ? buf_set_u64(b14, 3648, buf_u64(b14, 3648) + 1) : buf_set_u64(b14, 3656, buf_u64(b14, 3656) + 1)) in
      b14 + (z & 0)))));

effect(time, mmap, openat, fstat, read, write, fsync, mkdir, unlink, rename, getpid, close, proc)
fn cmd_materialize_pack(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 21340, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let z_sl = buf_set_u64(b1, 3592, slen_at(b1, 8192, 512)) + buf_set_u64(b1, 3600, sys_getpid()) + buf_set_u64(b1, 3648, 0) + buf_set_u64(b1, 3656, 0) + buf_set_u64(b1, 3696, 0) in
   let bp = build_path4(b1 + (z_sl & 0), 12160, 8192, 20784, 21300, 0) in
   ensure_dag_dirs(bp, 8192) != 0 ? (let e = emit_err(bp, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let plen = read_small_file(bp, 12160, 25040000, 8000000) in
    let z2 = buf_set_u64(bp, 3632, 25040000) + buf_set_u64(bp, 3640, 25040000 + (plen > 0 ? plen : 0)) in
    let b2 = plen > 0 ? iterate(mat_pack_s, 20000, bp + (z2 & 0)) : bp in
    buf_u64(b2, 3696) < 0 ? 1 :
    (let bo = out_reset(b2) in
     let bo1 = out_cstr(bo, 21364) in let bo2 = out_i64(bo1, buf_u64(b2, 3648)) in
     let bo3 = out_cstr(bo2, 21400) in let bo4 = out_i64(bo3, buf_u64(b2, 3656)) in
     let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in 0)));

fn dispatch_main(b:int) -> int =
  let b0 = init_pack_strs(init_occ_strs(init_sha256_k(init_arch3_strs(init_p33_strs(init_serve_strs(init_pool(b))))))) in
  let argc = cli_argc() in
  argc < 2 ?
    (let rc = write_all(b0, 1, 16894, 299) in 0) :
  (let b1 = copy_argv(b0, 1, 12672) in
   (seq_at(b1, 12672, 16641, 16) != 0 ||
    seq_at(b1, 12672, 16648, 16) != 0) ?
     (let rc = write_all(b1, 1, 16894, 299) in 0) :
   (seq_at(b1, 12672, 16600, 16) != 0 ?
     (argc < 3 ? 2 :
      (let b2 = copy_argv(b1, 2, 8192) in
       ensure_dag_dirs(b2, 8192) != 0 ?
         (let e = emit_err(b2, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
         (let rc = write_all(b2, 1, 17194, 24) in 0))) :
   (seq_at(b1, 12672, 16605, 16) != 0 ? cmd_cas_put(b1) :
   (seq_at(b1, 12672, 16613, 16) != 0 ? cmd_diff(b1) :
   (seq_at(b1, 12672, 16618, 16) != 0 ? cmd_dag_commit(b1) :
   (seq_at(b1, 12672, 16629, 16) != 0 ? cmd_materialize(b1) :
  (seq_at(b1, 12672, 17900, 16) != 0 ? cmd_serve(b1) :
  (seq_at(b1, 12672, 18084, 16) != 0 ? cmd_impact_v2(b1) :
  (seq_at(b1, 12672, 20500, 16) != 0 ? cmd_query(b1) :
  (seq_at(b1, 12672, 20512, 16) != 0 ? cmd_graph(b1) :
  (seq_at(b1, 12672, 20736, 16) != 0 ? cmd_lease(b1) :
  (seq_at(b1, 12672, 20744, 16) != 0 ? cmd_occ_commit(b1) :
  (seq_at(b1, 12672, 20752, 16) != 0 ? cmd_batch_commit(b1) :
  (seq_at(b1, 12672, 20768, 16) != 0 ? cmd_gc(b1) :
  (seq_at(b1, 12672, 21316, 20) != 0 ? cmd_batch_commit_pack(b1) :
  (seq_at(b1, 12672, 21340, 20) != 0 ? cmd_materialize_pack(b1) :
   (let e = emit_err(b1, 16806, 12672, 16854) in (e >= 0 ? 2 : 2))))))))))))))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(37748736) in
  dispatch_main(b);
