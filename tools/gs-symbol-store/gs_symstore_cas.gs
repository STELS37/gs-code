// gs_symstore_cas.gs — unified pure-GS zero-libc content-addressed symbol store.

// === 01_mem_io_sha_paths.gs ===
// Pure-GS zero-libc replacement for tools/gs-symbol-store/gs_symstore_cas.c
// Implements: init, put, get, index, objects, snapshot, gc, export, import, stress-1000
// Flat 12 MiB mmap arena, FIPS 180-4 SHA-256 (hex + raw32), zero libc.

// Arena layout (14 MiB = 14680064 B):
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
//   11534336..13172735: G_REFS (4096 * 400 B)
//   7864320..8454143: G_LIVE_SHAS (8192 * 72 B)

// Core helper functions
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));


fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);


fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);



fn ror32(x:int, n:int) -> int =
  ((x >> n) | (x << (32 - n))) & 4294967295;

// String & memory helpers (scalar slots: 72=stop, 80=len, 88=src, 96=dst, 104=cmp, 112=slen)
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 88) + i) == 0 ? bslice_put_u64_le_ret(b, 72, 1) : bslice_put_u64_le_ret(b, 112, i + 1)) in
  b + (z & 0);

effect(mmap)
fn slen_q_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 72) != 0 ? b :
  (let w = buf_u64(b, bslice_get_u64_le(b, 88) + (i << 3)) in
   let m = (w - 72340172838076673) & (w ^ -1) & -9187201950435737472 in
   m != 0 ? (b + ((bslice_put_u64_le_ret(b, 72, 1) + bslice_put_u64_le_ret(b, 112, i << 3)) & 0)) :
            (b + (bslice_put_u64_le_ret(b, 112, (i + 1) << 3) & 0)));

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let nq = cap >> 3 in
  nq > 0 ?
    (let z0 = bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 88, off) + bslice_put_u64_le_ret(b, 112, 0) in
     let b1 = iterate(slen_q_step, nq, b) + (z0 & 0) in
     let base = bslice_get_u64_le(b1, 112) in
     let rem = cap - base in
     rem <= 0 ? base :
     (let t = rem < 8 ? rem : 8 in
      let z1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 88, off + base) + bslice_put_u64_le_ret(b1, 112, 0) in
      let b2 = iterate(slen_step, t, b1) + (z1 & 0) in
      base + bslice_get_u64_le(b2, 112))) :
    (let z1 = bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 88, off) + bslice_put_u64_le_ret(b, 112, 0) in
     let b1 = (cap > 0 ? iterate(slen_step, cap, b) : b) + (z1 & 0) in
     bslice_get_u64_le(b1, 112));

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, bslice_get_u64_le(b, 96) + i, buf_byte(b, bslice_get_u64_le(b, 88) + i)) in
  b + (z & 0);

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b :
  (dst > src && dst < src + n) ?
    (let z = bslice_put_u64_le_ret(b, 96, dst) + bslice_put_u64_le_ret(b, 88, src) in
     (z & 0) + iterate(copy_bytes_step, n, b)) :
    (buf_copy(b + dst, b + src, n) != 0 ? b : b);

effect(mmap)
fn scopy_step(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 88) in
  let dst = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (bslice_put_u64_le_ret(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + bslice_put_u64_le_ret(b, 80, i + 1))) in
  b + (z & 0);

effect(mmap)
fn scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 80, 0) + bslice_put_u64_le_ret(b, 88, src) + bslice_put_u64_le_ret(b, 96, dst) in
  let b1 = iterate(scopy_step, cap - 1, b) + (z & 0) in
  let len = bslice_get_u64_le(b1, 80) in
  (buf_set_byte(b1, dst + len, 0) & 0) + (b1);

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 96) + i) in
     ca != cb ? (bslice_put_u64_le_ret(b, 104, 0) + bslice_put_u64_le_ret(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le_ret(b, 104, 1) + bslice_put_u64_le_ret(b, 72, 1)) : 0)) in
  b + (z & 0);

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 88, a) + bslice_put_u64_le_ret(b, 96, bb) + bslice_put_u64_le_ret(b, 104, 0) in
  let b1 = iterate(seq_step, cap, b) + (z & 0) in
  bslice_get_u64_le(b1, 104);

effect(mmap)
fn memeq_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 104) == 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 88) + i) != buf_byte(b, bslice_get_u64_le(b, 96) + i) ? bslice_put_u64_le_ret(b, 104, 0) : 0) in
  b + (z & 0);

effect(mmap)
fn memeq_q_step(b:int, q:int) -> int =
  bslice_get_u64_le(b, 104) == 0 ? b :
  (buf_u64(b, bslice_get_u64_le(b, 88) + (q << 3)) != buf_u64(b, bslice_get_u64_le(b, 96) + (q << 3)) ?
    ((bslice_put_u64_le_ret(b, 104, 0) & 0) + b) : b);

effect(mmap)
fn memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let q = n >> 3 in
  let rem = n & 7 in
  let z = bslice_put_u64_le_ret(b, 88, a) + bslice_put_u64_le_ret(b, 96, bb) + bslice_put_u64_le_ret(b, 104, 1) in
  let b1 = (z & 0) + (q > 0 ? iterate(memeq_q_step, q, b) : b) in
  let ok = bslice_get_u64_le(b1, 104) in
  (ok == 0 || rem <= 0) ? ok :
  (let z2 = bslice_put_u64_le_ret(b1, 88, a + (q << 3)) + bslice_put_u64_le_ret(b1, 96, bb + (q << 3)) in
   let b2 = iterate(memeq_step, rem, b1) + (z2 & 0) in
   bslice_get_u64_le(b2, 104));

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 96) + i) in
     ca != cb ? (bslice_put_u64_le_ret(b, 104, ca - cb) + bslice_put_u64_le_ret(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le_ret(b, 104, 0) + bslice_put_u64_le_ret(b, 72, 1)) : 0)) in
  b + (z & 0);

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le_ret(b, 72, 0) + bslice_put_u64_le_ret(b, 88, a) + bslice_put_u64_le_ret(b, 96, bb) + bslice_put_u64_le_ret(b, 104, 0) in
  let b1 = iterate(scmp_step, cap, b) + (z & 0) in
  bslice_get_u64_le(b1, 104);

fn is_hex_ch(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn is_hex64_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 104) == 0 ? 0 :
    (is_hex_ch(buf_byte(b, bslice_get_u64_le(b, 88) + i)) == 0 ? bslice_put_u64_le_ret(b, 104, 0) : 0) in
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
  (buf_set_byte(b, bslice_get_u64_le(b, 96) + i, 0) & 0) + (b);

effect(mmap)
fn zero_q_step(b:int, i:int) -> int =
  (buf_set_u64(b, bslice_get_u64_le(b, 96) + (i << 3), 0) & 0) + b;

effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b :
  (let nq = n >> 3 in
   let rem = n & 7 in
   let z = bslice_put_u64_le_ret(b, 96, dst) in
   let b1 = (z & 0) + (nq > 0 ? iterate(zero_q_step, nq, b) : b) in
   rem > 0 ?
     (let z2 = bslice_put_u64_le_ret(b1, 96, dst + (nq << 3)) in
      (z2 & 0) + iterate(zero_step, rem, b1)) : b1);

// ---- CLI argv helper ----
effect(mmap)
fn copy_argv_step(b:int, j:int) -> int =
  bslice_get_u64_le(b, 72) != 0 ? b :
  (let c = cli_argv_byte(bslice_get_u64_le(b, 2024), j) in
   let dst = bslice_get_u64_le(b, 96) in
   let z = (c < 0 || c == 0 ? (bslice_put_u64_le_ret(b, 72, 1) + buf_set_byte(b, dst + j, 0)) :
                               buf_set_byte(b, dst + j, c)) in
   b + (z & 0));

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = bslice_put_u64_le_ret(b, 2024, idx) + bslice_put_u64_le_ret(b, 96, dst) + bslice_put_u64_le_ret(b, 72, 0) + buf_set_byte(b, dst + 511, 0) in
  iterate(copy_argv_step, 510, b) + (z & 0);

// ---- Output buffer helpers (G_OUT at 65536, cap=131072, pos at slot 0) ----
effect(mmap)
fn out_reset(b:int) -> int =
  (bslice_put_u64_le_ret(b, 0, 0) & 0) + (b);

effect(mmap)
fn out_byte(b:int, ch:int) -> int =
  let p = bslice_get_u64_le(b, 0) in
  p < 131070 ?
    (let z = buf_set_byte(b, 65536 + p, ch & 255) + bslice_put_u64_le_ret(b, 0, p + 1) in b + (z & 0)) : b;

effect(mmap)
fn out_bytes(b:int, src:int, len:int) -> int =
  let p = bslice_get_u64_le(b, 0) in
  let n = p + len > 131070 ? (131070 - p) : len in
  n <= 0 ? b :
  (let b1 = copy_bytes(b, 65536 + p, src, n) in
   ((bslice_put_u64_le_ret(b1, 0, p + n) & 0) + b1));

effect(mmap)
fn out_cstr(b:int, src:int) -> int =
  let len = slen_at(b, src, 2048) in
  out_bytes(b, src, len);

effect(mmap)
fn out_u64_rev(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 480) in
  let z = (v == 0 && i > 0) ? 0 :
    (let d = v - (v / 10) * 10 in
     let nv = v / 10 in
     buf_set_byte(b, 15888 + i, 48 + d) + bslice_put_u64_le_ret(b, 480, nv) + bslice_put_u64_le_ret(b, 488, i + 1)) in
  b + (z & 0);

effect(mmap)
fn out_u64_emit(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 488) in
  i < cnt ? out_byte(b, buf_byte(b, 15888 + cnt - 1 - i)) : b;

effect(mmap)
fn out_i64(b:int, val:int) -> int =
  let b0 = val < 0 ? out_byte(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = bslice_put_u64_le_ret(b0, 480, av) + bslice_put_u64_le_ret(b0, 488, 0) in
  let b1 = iterate(out_u64_rev, 22, b0) + (z & 0) in
  let cnt = bslice_get_u64_le(b1, 488) in
  iterate(out_u64_emit, cnt, b1);

// Append decimal i64 into arbitrary buffer at dst (NUL-terminated), returns new pos
effect(mmap)
fn buf_i64_emit(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 488) in
  let dst = bslice_get_u64_le(b, 496) in
  i < cnt ?
    (let z = buf_set_byte(b, dst + i, buf_byte(b, 15888 + cnt - 1 - i)) in b + (z & 0)) : b;

effect(mmap)
fn buf_append_i64(b:int, dst:int, pos:int, val:int) -> int =
  let p0 = val < 0 ? (let _b = buf_set_byte(b, dst + pos, 45) in pos + 1) : pos in
  let av = val < 0 ? (0 - val) : val in
  let z = bslice_put_u64_le_ret(b, 480, av) + bslice_put_u64_le_ret(b, 488, 0) + bslice_put_u64_le_ret(b, 496, dst + p0) in
  let b1 = iterate(out_u64_rev, 22, b) + (z & 0) in
  let cnt = bslice_get_u64_le(b1, 488) in
  let b2 = iterate(buf_i64_emit, cnt, b1) in
  let z1 = buf_set_byte(b2, dst + p0 + cnt, 0) in
  (z1 & 0) + ((p0 + cnt));

// ---- Write-all syscall helper ----
effect(mmap, write)
fn wr_all_step(b:int, _k:int) -> int =
  let stop = bslice_get_u64_le(b, 1800) in
  let rem = bslice_get_u64_le(b, 1792) in
  let z = (stop != 0 || rem <= 0) ? 0 :
    (let fd = bslice_get_u64_le(b, 1776) in
     let off = bslice_get_u64_le(b, 1784) in
     let n = sys_write(fd, b + off, rem) in
     n <= 0 ? (bslice_put_u64_le_ret(b, 1800, 1) + bslice_put_u64_le_ret(b, 1808, -1)) :
              (bslice_put_u64_le_ret(b, 1784, off + n) + bslice_put_u64_le_ret(b, 1792, rem - n))) in
  b + (z & 0);

effect(mmap, write)
fn write_all(b:int, fd:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  (let z = bslice_put_u64_le_ret(b, 1776, fd) + bslice_put_u64_le_ret(b, 1784, src) + bslice_put_u64_le_ret(b, 1792, len) + bslice_put_u64_le_ret(b, 1800, 0) + bslice_put_u64_le_ret(b, 1808, 0) in
   let niter = (len / 4096) + 64 in
   let b1 = iterate(wr_all_step, niter, b) + (z & 0) in
   bslice_get_u64_le(b1, 1808));

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  let p = bslice_get_u64_le(b, 0) in
  let rc = p > 0 ? write_all(b, fd, 65536, p) : 0 in
  let z = bslice_put_u64_le_ret(b, 0, 0) in
  b;

// ---- Read-all syscall helper ----
effect(mmap, read)
fn rd_all_step(b:int, _k:int) -> int =
  let stop = bslice_get_u64_le(b, 40) in
  let tot = bslice_get_u64_le(b, 32) in
  let cap = bslice_get_u64_le(b, 64) in
  let z = (stop != 0 || tot >= cap) ? 0 :
    (let fd = bslice_get_u64_le(b, 48) in
     let dst = bslice_get_u64_le(b, 56) in
     let rem = cap - tot in
     let n = sys_read(fd, b + dst + tot, rem) in
     n < 0 ? (bslice_put_u64_le_ret(b, 40, 2) + bslice_put_u64_le_ret(b, 32, -1)) :
     (n == 0 ? bslice_put_u64_le_ret(b, 40, 1) : bslice_put_u64_le_ret(b, 32, tot + n))) in
  b + (z & 0);

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  cap <= 0 ? 0 :
  (let z = bslice_put_u64_le_ret(b, 32, 0) + bslice_put_u64_le_ret(b, 40, 0) + bslice_put_u64_le_ret(b, 48, fd) + bslice_put_u64_le_ret(b, 56, dst) + bslice_put_u64_le_ret(b, 64, cap) in
   let niter = (cap / 4096) + 64 in
   let b1 = iterate(rd_all_step, niter, b) + (z & 0) in
   bslice_get_u64_le(b1, 32));

// ---- FIPS 180-4 SHA-256 (hex + raw32) ----
effect(mmap)
fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_k_init_step(b:int, i:int) -> int =
  (bslice_put_u64_le_ret(b, 8519680 + (i << 3), sha256_k(i)) & 0) + b;

effect(mmap)
fn sha_ensure_k(b:int) -> int = b;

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



effect(mmap)
fn sha_r16_0(b:int) -> int =
  let va = buf_u64(b, 320) in let vb = buf_u64(b, 328) in let vc = buf_u64(b, 336) in let vd = buf_u64(b, 344) in
  let ve = buf_u64(b, 352) in let vf = buf_u64(b, 360) in let vg = buf_u64(b, 368) in let vh = buf_u64(b, 376) in
  let t0 = vh + (((ve >> 6) | (ve << 26)) ^ ((ve >> 11) | (ve << 21)) ^ ((ve >> 25) | (ve << 7))) + (vg ^ (ve & (vf ^ vg))) + 1116352408 + buf_u64(b, 512) in
  let a0 = (t0 + (((va >> 2) | (va << 30)) ^ ((va >> 13) | (va << 19)) ^ ((va >> 22) | (va << 10))) + ((va & (vb | vc)) | (vb & vc))) & 4294967295 in
  let e0 = (vd + t0) & 4294967295 in
  let t1 = vg + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (vf ^ (e0 & (ve ^ vf))) + 1899447441 + buf_u64(b, 520) in
  let a1 = (t1 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & (va | vb)) | (va & vb))) & 4294967295 in
  let e1 = (vc + t1) & 4294967295 in
  let t2 = vf + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (ve ^ (e1 & (e0 ^ ve))) + 3049323471 + buf_u64(b, 528) in
  let a2 = (t2 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & (a0 | va)) | (a0 & va))) & 4294967295 in
  let e2 = (vb + t2) & 4294967295 in
  let t3 = ve + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + 3921009573 + buf_u64(b, 536) in
  let a3 = (t3 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & (a1 | a0)) | (a1 & a0))) & 4294967295 in
  let e3 = (va + t3) & 4294967295 in
  let t4 = e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + 961987163 + buf_u64(b, 544) in
  let a4 = (t4 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & (a2 | a1)) | (a2 & a1))) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let t5 = e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + 1508970993 + buf_u64(b, 552) in
  let a5 = (t5 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & (a3 | a2)) | (a3 & a2))) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let t6 = e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + 2453635748 + buf_u64(b, 560) in
  let a6 = (t6 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & (a4 | a3)) | (a4 & a3))) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let t7 = e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + 2870763221 + buf_u64(b, 568) in
  let a7 = (t7 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & (a5 | a4)) | (a5 & a4))) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let t8 = e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + 3624381080 + buf_u64(b, 576) in
  let a8 = (t8 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & (a6 | a5)) | (a6 & a5))) & 4294967295 in
  let e8 = (a4 + t8) & 4294967295 in
  let t9 = e5 + (((e8 >> 6) | (e8 << 26)) ^ ((e8 >> 11) | (e8 << 21)) ^ ((e8 >> 25) | (e8 << 7))) + (e6 ^ (e8 & (e7 ^ e6))) + 310598401 + buf_u64(b, 584) in
  let a9 = (t9 + (((a8 >> 2) | (a8 << 30)) ^ ((a8 >> 13) | (a8 << 19)) ^ ((a8 >> 22) | (a8 << 10))) + ((a8 & (a7 | a6)) | (a7 & a6))) & 4294967295 in
  let e9 = (a5 + t9) & 4294967295 in
  let t10 = e6 + (((e9 >> 6) | (e9 << 26)) ^ ((e9 >> 11) | (e9 << 21)) ^ ((e9 >> 25) | (e9 << 7))) + (e7 ^ (e9 & (e8 ^ e7))) + 607225278 + buf_u64(b, 592) in
  let a10 = (t10 + (((a9 >> 2) | (a9 << 30)) ^ ((a9 >> 13) | (a9 << 19)) ^ ((a9 >> 22) | (a9 << 10))) + ((a9 & (a8 | a7)) | (a8 & a7))) & 4294967295 in
  let e10 = (a6 + t10) & 4294967295 in
  let t11 = e7 + (((e10 >> 6) | (e10 << 26)) ^ ((e10 >> 11) | (e10 << 21)) ^ ((e10 >> 25) | (e10 << 7))) + (e8 ^ (e10 & (e9 ^ e8))) + 1426881987 + buf_u64(b, 600) in
  let a11 = (t11 + (((a10 >> 2) | (a10 << 30)) ^ ((a10 >> 13) | (a10 << 19)) ^ ((a10 >> 22) | (a10 << 10))) + ((a10 & (a9 | a8)) | (a9 & a8))) & 4294967295 in
  let e11 = (a7 + t11) & 4294967295 in
  let t12 = e8 + (((e11 >> 6) | (e11 << 26)) ^ ((e11 >> 11) | (e11 << 21)) ^ ((e11 >> 25) | (e11 << 7))) + (e9 ^ (e11 & (e10 ^ e9))) + 1925078388 + buf_u64(b, 608) in
  let a12 = (t12 + (((a11 >> 2) | (a11 << 30)) ^ ((a11 >> 13) | (a11 << 19)) ^ ((a11 >> 22) | (a11 << 10))) + ((a11 & (a10 | a9)) | (a10 & a9))) & 4294967295 in
  let e12 = (a8 + t12) & 4294967295 in
  let t13 = e9 + (((e12 >> 6) | (e12 << 26)) ^ ((e12 >> 11) | (e12 << 21)) ^ ((e12 >> 25) | (e12 << 7))) + (e10 ^ (e12 & (e11 ^ e10))) + 2162078206 + buf_u64(b, 616) in
  let a13 = (t13 + (((a12 >> 2) | (a12 << 30)) ^ ((a12 >> 13) | (a12 << 19)) ^ ((a12 >> 22) | (a12 << 10))) + ((a12 & (a11 | a10)) | (a11 & a10))) & 4294967295 in
  let e13 = (a9 + t13) & 4294967295 in
  let t14 = e10 + (((e13 >> 6) | (e13 << 26)) ^ ((e13 >> 11) | (e13 << 21)) ^ ((e13 >> 25) | (e13 << 7))) + (e11 ^ (e13 & (e12 ^ e11))) + 2614888103 + buf_u64(b, 624) in
  let a14 = (t14 + (((a13 >> 2) | (a13 << 30)) ^ ((a13 >> 13) | (a13 << 19)) ^ ((a13 >> 22) | (a13 << 10))) + ((a13 & (a12 | a11)) | (a12 & a11))) & 4294967295 in
  let e14 = (a10 + t14) & 4294967295 in
  let t15 = e11 + (((e14 >> 6) | (e14 << 26)) ^ ((e14 >> 11) | (e14 << 21)) ^ ((e14 >> 25) | (e14 << 7))) + (e12 ^ (e14 & (e13 ^ e12))) + 3248222580 + buf_u64(b, 632) in
  let a15 = (t15 + (((a14 >> 2) | (a14 << 30)) ^ ((a14 >> 13) | (a14 << 19)) ^ ((a14 >> 22) | (a14 << 10))) + ((a14 & (a13 | a12)) | (a13 & a12))) & 4294967295 in
  let e15 = (a11 + t15) & 4294967295 in
  let z = buf_set_u64(b, 320, a15) + buf_set_u64(b, 328, a14) + buf_set_u64(b, 336, a13) + buf_set_u64(b, 344, a12) +
          buf_set_u64(b, 352, e15) + buf_set_u64(b, 360, e14) + buf_set_u64(b, 368, e13) + buf_set_u64(b, 376, e12) in
  b + (z & 0);

effect(mmap)
fn sha_r16_1(b:int) -> int =
  let va = buf_u64(b, 320) in let vb = buf_u64(b, 328) in let vc = buf_u64(b, 336) in let vd = buf_u64(b, 344) in
  let ve = buf_u64(b, 352) in let vf = buf_u64(b, 360) in let vg = buf_u64(b, 368) in let vh = buf_u64(b, 376) in
  let t0 = vh + (((ve >> 6) | (ve << 26)) ^ ((ve >> 11) | (ve << 21)) ^ ((ve >> 25) | (ve << 7))) + (vg ^ (ve & (vf ^ vg))) + 3835390401 + buf_u64(b, 640) in
  let a0 = (t0 + (((va >> 2) | (va << 30)) ^ ((va >> 13) | (va << 19)) ^ ((va >> 22) | (va << 10))) + ((va & (vb | vc)) | (vb & vc))) & 4294967295 in
  let e0 = (vd + t0) & 4294967295 in
  let t1 = vg + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (vf ^ (e0 & (ve ^ vf))) + 4022224774 + buf_u64(b, 648) in
  let a1 = (t1 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & (va | vb)) | (va & vb))) & 4294967295 in
  let e1 = (vc + t1) & 4294967295 in
  let t2 = vf + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (ve ^ (e1 & (e0 ^ ve))) + 264347078 + buf_u64(b, 656) in
  let a2 = (t2 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & (a0 | va)) | (a0 & va))) & 4294967295 in
  let e2 = (vb + t2) & 4294967295 in
  let t3 = ve + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + 604807628 + buf_u64(b, 664) in
  let a3 = (t3 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & (a1 | a0)) | (a1 & a0))) & 4294967295 in
  let e3 = (va + t3) & 4294967295 in
  let t4 = e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + 770255983 + buf_u64(b, 672) in
  let a4 = (t4 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & (a2 | a1)) | (a2 & a1))) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let t5 = e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + 1249150122 + buf_u64(b, 680) in
  let a5 = (t5 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & (a3 | a2)) | (a3 & a2))) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let t6 = e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + 1555081692 + buf_u64(b, 688) in
  let a6 = (t6 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & (a4 | a3)) | (a4 & a3))) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let t7 = e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + 1996064986 + buf_u64(b, 696) in
  let a7 = (t7 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & (a5 | a4)) | (a5 & a4))) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let t8 = e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + 2554220882 + buf_u64(b, 704) in
  let a8 = (t8 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & (a6 | a5)) | (a6 & a5))) & 4294967295 in
  let e8 = (a4 + t8) & 4294967295 in
  let t9 = e5 + (((e8 >> 6) | (e8 << 26)) ^ ((e8 >> 11) | (e8 << 21)) ^ ((e8 >> 25) | (e8 << 7))) + (e6 ^ (e8 & (e7 ^ e6))) + 2821834349 + buf_u64(b, 712) in
  let a9 = (t9 + (((a8 >> 2) | (a8 << 30)) ^ ((a8 >> 13) | (a8 << 19)) ^ ((a8 >> 22) | (a8 << 10))) + ((a8 & (a7 | a6)) | (a7 & a6))) & 4294967295 in
  let e9 = (a5 + t9) & 4294967295 in
  let t10 = e6 + (((e9 >> 6) | (e9 << 26)) ^ ((e9 >> 11) | (e9 << 21)) ^ ((e9 >> 25) | (e9 << 7))) + (e7 ^ (e9 & (e8 ^ e7))) + 2952996808 + buf_u64(b, 720) in
  let a10 = (t10 + (((a9 >> 2) | (a9 << 30)) ^ ((a9 >> 13) | (a9 << 19)) ^ ((a9 >> 22) | (a9 << 10))) + ((a9 & (a8 | a7)) | (a8 & a7))) & 4294967295 in
  let e10 = (a6 + t10) & 4294967295 in
  let t11 = e7 + (((e10 >> 6) | (e10 << 26)) ^ ((e10 >> 11) | (e10 << 21)) ^ ((e10 >> 25) | (e10 << 7))) + (e8 ^ (e10 & (e9 ^ e8))) + 3210313671 + buf_u64(b, 728) in
  let a11 = (t11 + (((a10 >> 2) | (a10 << 30)) ^ ((a10 >> 13) | (a10 << 19)) ^ ((a10 >> 22) | (a10 << 10))) + ((a10 & (a9 | a8)) | (a9 & a8))) & 4294967295 in
  let e11 = (a7 + t11) & 4294967295 in
  let t12 = e8 + (((e11 >> 6) | (e11 << 26)) ^ ((e11 >> 11) | (e11 << 21)) ^ ((e11 >> 25) | (e11 << 7))) + (e9 ^ (e11 & (e10 ^ e9))) + 3336571891 + buf_u64(b, 736) in
  let a12 = (t12 + (((a11 >> 2) | (a11 << 30)) ^ ((a11 >> 13) | (a11 << 19)) ^ ((a11 >> 22) | (a11 << 10))) + ((a11 & (a10 | a9)) | (a10 & a9))) & 4294967295 in
  let e12 = (a8 + t12) & 4294967295 in
  let t13 = e9 + (((e12 >> 6) | (e12 << 26)) ^ ((e12 >> 11) | (e12 << 21)) ^ ((e12 >> 25) | (e12 << 7))) + (e10 ^ (e12 & (e11 ^ e10))) + 3584528711 + buf_u64(b, 744) in
  let a13 = (t13 + (((a12 >> 2) | (a12 << 30)) ^ ((a12 >> 13) | (a12 << 19)) ^ ((a12 >> 22) | (a12 << 10))) + ((a12 & (a11 | a10)) | (a11 & a10))) & 4294967295 in
  let e13 = (a9 + t13) & 4294967295 in
  let t14 = e10 + (((e13 >> 6) | (e13 << 26)) ^ ((e13 >> 11) | (e13 << 21)) ^ ((e13 >> 25) | (e13 << 7))) + (e11 ^ (e13 & (e12 ^ e11))) + 113926993 + buf_u64(b, 752) in
  let a14 = (t14 + (((a13 >> 2) | (a13 << 30)) ^ ((a13 >> 13) | (a13 << 19)) ^ ((a13 >> 22) | (a13 << 10))) + ((a13 & (a12 | a11)) | (a12 & a11))) & 4294967295 in
  let e14 = (a10 + t14) & 4294967295 in
  let t15 = e11 + (((e14 >> 6) | (e14 << 26)) ^ ((e14 >> 11) | (e14 << 21)) ^ ((e14 >> 25) | (e14 << 7))) + (e12 ^ (e14 & (e13 ^ e12))) + 338241895 + buf_u64(b, 760) in
  let a15 = (t15 + (((a14 >> 2) | (a14 << 30)) ^ ((a14 >> 13) | (a14 << 19)) ^ ((a14 >> 22) | (a14 << 10))) + ((a14 & (a13 | a12)) | (a13 & a12))) & 4294967295 in
  let e15 = (a11 + t15) & 4294967295 in
  let z = buf_set_u64(b, 320, a15) + buf_set_u64(b, 328, a14) + buf_set_u64(b, 336, a13) + buf_set_u64(b, 344, a12) +
          buf_set_u64(b, 352, e15) + buf_set_u64(b, 360, e14) + buf_set_u64(b, 368, e13) + buf_set_u64(b, 376, e12) in
  b + (z & 0);

effect(mmap)
fn sha_r16_2(b:int) -> int =
  let va = buf_u64(b, 320) in let vb = buf_u64(b, 328) in let vc = buf_u64(b, 336) in let vd = buf_u64(b, 344) in
  let ve = buf_u64(b, 352) in let vf = buf_u64(b, 360) in let vg = buf_u64(b, 368) in let vh = buf_u64(b, 376) in
  let t0 = vh + (((ve >> 6) | (ve << 26)) ^ ((ve >> 11) | (ve << 21)) ^ ((ve >> 25) | (ve << 7))) + (vg ^ (ve & (vf ^ vg))) + 666307205 + buf_u64(b, 768) in
  let a0 = (t0 + (((va >> 2) | (va << 30)) ^ ((va >> 13) | (va << 19)) ^ ((va >> 22) | (va << 10))) + ((va & (vb | vc)) | (vb & vc))) & 4294967295 in
  let e0 = (vd + t0) & 4294967295 in
  let t1 = vg + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (vf ^ (e0 & (ve ^ vf))) + 773529912 + buf_u64(b, 776) in
  let a1 = (t1 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & (va | vb)) | (va & vb))) & 4294967295 in
  let e1 = (vc + t1) & 4294967295 in
  let t2 = vf + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (ve ^ (e1 & (e0 ^ ve))) + 1294757372 + buf_u64(b, 784) in
  let a2 = (t2 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & (a0 | va)) | (a0 & va))) & 4294967295 in
  let e2 = (vb + t2) & 4294967295 in
  let t3 = ve + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + 1396182291 + buf_u64(b, 792) in
  let a3 = (t3 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & (a1 | a0)) | (a1 & a0))) & 4294967295 in
  let e3 = (va + t3) & 4294967295 in
  let t4 = e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + 1695183700 + buf_u64(b, 800) in
  let a4 = (t4 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & (a2 | a1)) | (a2 & a1))) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let t5 = e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + 1986661051 + buf_u64(b, 808) in
  let a5 = (t5 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & (a3 | a2)) | (a3 & a2))) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let t6 = e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + 2177026350 + buf_u64(b, 816) in
  let a6 = (t6 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & (a4 | a3)) | (a4 & a3))) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let t7 = e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + 2456956037 + buf_u64(b, 824) in
  let a7 = (t7 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & (a5 | a4)) | (a5 & a4))) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let t8 = e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + 2730485921 + buf_u64(b, 832) in
  let a8 = (t8 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & (a6 | a5)) | (a6 & a5))) & 4294967295 in
  let e8 = (a4 + t8) & 4294967295 in
  let t9 = e5 + (((e8 >> 6) | (e8 << 26)) ^ ((e8 >> 11) | (e8 << 21)) ^ ((e8 >> 25) | (e8 << 7))) + (e6 ^ (e8 & (e7 ^ e6))) + 2820302411 + buf_u64(b, 840) in
  let a9 = (t9 + (((a8 >> 2) | (a8 << 30)) ^ ((a8 >> 13) | (a8 << 19)) ^ ((a8 >> 22) | (a8 << 10))) + ((a8 & (a7 | a6)) | (a7 & a6))) & 4294967295 in
  let e9 = (a5 + t9) & 4294967295 in
  let t10 = e6 + (((e9 >> 6) | (e9 << 26)) ^ ((e9 >> 11) | (e9 << 21)) ^ ((e9 >> 25) | (e9 << 7))) + (e7 ^ (e9 & (e8 ^ e7))) + 3259730800 + buf_u64(b, 848) in
  let a10 = (t10 + (((a9 >> 2) | (a9 << 30)) ^ ((a9 >> 13) | (a9 << 19)) ^ ((a9 >> 22) | (a9 << 10))) + ((a9 & (a8 | a7)) | (a8 & a7))) & 4294967295 in
  let e10 = (a6 + t10) & 4294967295 in
  let t11 = e7 + (((e10 >> 6) | (e10 << 26)) ^ ((e10 >> 11) | (e10 << 21)) ^ ((e10 >> 25) | (e10 << 7))) + (e8 ^ (e10 & (e9 ^ e8))) + 3345764771 + buf_u64(b, 856) in
  let a11 = (t11 + (((a10 >> 2) | (a10 << 30)) ^ ((a10 >> 13) | (a10 << 19)) ^ ((a10 >> 22) | (a10 << 10))) + ((a10 & (a9 | a8)) | (a9 & a8))) & 4294967295 in
  let e11 = (a7 + t11) & 4294967295 in
  let t12 = e8 + (((e11 >> 6) | (e11 << 26)) ^ ((e11 >> 11) | (e11 << 21)) ^ ((e11 >> 25) | (e11 << 7))) + (e9 ^ (e11 & (e10 ^ e9))) + 3516065817 + buf_u64(b, 864) in
  let a12 = (t12 + (((a11 >> 2) | (a11 << 30)) ^ ((a11 >> 13) | (a11 << 19)) ^ ((a11 >> 22) | (a11 << 10))) + ((a11 & (a10 | a9)) | (a10 & a9))) & 4294967295 in
  let e12 = (a8 + t12) & 4294967295 in
  let t13 = e9 + (((e12 >> 6) | (e12 << 26)) ^ ((e12 >> 11) | (e12 << 21)) ^ ((e12 >> 25) | (e12 << 7))) + (e10 ^ (e12 & (e11 ^ e10))) + 3600352804 + buf_u64(b, 872) in
  let a13 = (t13 + (((a12 >> 2) | (a12 << 30)) ^ ((a12 >> 13) | (a12 << 19)) ^ ((a12 >> 22) | (a12 << 10))) + ((a12 & (a11 | a10)) | (a11 & a10))) & 4294967295 in
  let e13 = (a9 + t13) & 4294967295 in
  let t14 = e10 + (((e13 >> 6) | (e13 << 26)) ^ ((e13 >> 11) | (e13 << 21)) ^ ((e13 >> 25) | (e13 << 7))) + (e11 ^ (e13 & (e12 ^ e11))) + 4094571909 + buf_u64(b, 880) in
  let a14 = (t14 + (((a13 >> 2) | (a13 << 30)) ^ ((a13 >> 13) | (a13 << 19)) ^ ((a13 >> 22) | (a13 << 10))) + ((a13 & (a12 | a11)) | (a12 & a11))) & 4294967295 in
  let e14 = (a10 + t14) & 4294967295 in
  let t15 = e11 + (((e14 >> 6) | (e14 << 26)) ^ ((e14 >> 11) | (e14 << 21)) ^ ((e14 >> 25) | (e14 << 7))) + (e12 ^ (e14 & (e13 ^ e12))) + 275423344 + buf_u64(b, 888) in
  let a15 = (t15 + (((a14 >> 2) | (a14 << 30)) ^ ((a14 >> 13) | (a14 << 19)) ^ ((a14 >> 22) | (a14 << 10))) + ((a14 & (a13 | a12)) | (a13 & a12))) & 4294967295 in
  let e15 = (a11 + t15) & 4294967295 in
  let z = buf_set_u64(b, 320, a15) + buf_set_u64(b, 328, a14) + buf_set_u64(b, 336, a13) + buf_set_u64(b, 344, a12) +
          buf_set_u64(b, 352, e15) + buf_set_u64(b, 360, e14) + buf_set_u64(b, 368, e13) + buf_set_u64(b, 376, e12) in
  b + (z & 0);

effect(mmap)
fn sha_r16_3(b:int) -> int =
  let va = buf_u64(b, 320) in let vb = buf_u64(b, 328) in let vc = buf_u64(b, 336) in let vd = buf_u64(b, 344) in
  let ve = buf_u64(b, 352) in let vf = buf_u64(b, 360) in let vg = buf_u64(b, 368) in let vh = buf_u64(b, 376) in
  let t0 = vh + (((ve >> 6) | (ve << 26)) ^ ((ve >> 11) | (ve << 21)) ^ ((ve >> 25) | (ve << 7))) + (vg ^ (ve & (vf ^ vg))) + 430227734 + buf_u64(b, 896) in
  let a0 = (t0 + (((va >> 2) | (va << 30)) ^ ((va >> 13) | (va << 19)) ^ ((va >> 22) | (va << 10))) + ((va & (vb | vc)) | (vb & vc))) & 4294967295 in
  let e0 = (vd + t0) & 4294967295 in
  let t1 = vg + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (vf ^ (e0 & (ve ^ vf))) + 506948616 + buf_u64(b, 904) in
  let a1 = (t1 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & (va | vb)) | (va & vb))) & 4294967295 in
  let e1 = (vc + t1) & 4294967295 in
  let t2 = vf + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (ve ^ (e1 & (e0 ^ ve))) + 659060556 + buf_u64(b, 912) in
  let a2 = (t2 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & (a0 | va)) | (a0 & va))) & 4294967295 in
  let e2 = (vb + t2) & 4294967295 in
  let t3 = ve + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + 883997877 + buf_u64(b, 920) in
  let a3 = (t3 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & (a1 | a0)) | (a1 & a0))) & 4294967295 in
  let e3 = (va + t3) & 4294967295 in
  let t4 = e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + 958139571 + buf_u64(b, 928) in
  let a4 = (t4 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & (a2 | a1)) | (a2 & a1))) & 4294967295 in
  let e4 = (a0 + t4) & 4294967295 in
  let t5 = e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + 1322822218 + buf_u64(b, 936) in
  let a5 = (t5 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & (a3 | a2)) | (a3 & a2))) & 4294967295 in
  let e5 = (a1 + t5) & 4294967295 in
  let t6 = e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + 1537002063 + buf_u64(b, 944) in
  let a6 = (t6 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & (a4 | a3)) | (a4 & a3))) & 4294967295 in
  let e6 = (a2 + t6) & 4294967295 in
  let t7 = e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + 1747873779 + buf_u64(b, 952) in
  let a7 = (t7 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & (a5 | a4)) | (a5 & a4))) & 4294967295 in
  let e7 = (a3 + t7) & 4294967295 in
  let t8 = e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + 1955562222 + buf_u64(b, 960) in
  let a8 = (t8 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & (a6 | a5)) | (a6 & a5))) & 4294967295 in
  let e8 = (a4 + t8) & 4294967295 in
  let t9 = e5 + (((e8 >> 6) | (e8 << 26)) ^ ((e8 >> 11) | (e8 << 21)) ^ ((e8 >> 25) | (e8 << 7))) + (e6 ^ (e8 & (e7 ^ e6))) + 2024104815 + buf_u64(b, 968) in
  let a9 = (t9 + (((a8 >> 2) | (a8 << 30)) ^ ((a8 >> 13) | (a8 << 19)) ^ ((a8 >> 22) | (a8 << 10))) + ((a8 & (a7 | a6)) | (a7 & a6))) & 4294967295 in
  let e9 = (a5 + t9) & 4294967295 in
  let t10 = e6 + (((e9 >> 6) | (e9 << 26)) ^ ((e9 >> 11) | (e9 << 21)) ^ ((e9 >> 25) | (e9 << 7))) + (e7 ^ (e9 & (e8 ^ e7))) + 2227730452 + buf_u64(b, 976) in
  let a10 = (t10 + (((a9 >> 2) | (a9 << 30)) ^ ((a9 >> 13) | (a9 << 19)) ^ ((a9 >> 22) | (a9 << 10))) + ((a9 & (a8 | a7)) | (a8 & a7))) & 4294967295 in
  let e10 = (a6 + t10) & 4294967295 in
  let t11 = e7 + (((e10 >> 6) | (e10 << 26)) ^ ((e10 >> 11) | (e10 << 21)) ^ ((e10 >> 25) | (e10 << 7))) + (e8 ^ (e10 & (e9 ^ e8))) + 2361852424 + buf_u64(b, 984) in
  let a11 = (t11 + (((a10 >> 2) | (a10 << 30)) ^ ((a10 >> 13) | (a10 << 19)) ^ ((a10 >> 22) | (a10 << 10))) + ((a10 & (a9 | a8)) | (a9 & a8))) & 4294967295 in
  let e11 = (a7 + t11) & 4294967295 in
  let t12 = e8 + (((e11 >> 6) | (e11 << 26)) ^ ((e11 >> 11) | (e11 << 21)) ^ ((e11 >> 25) | (e11 << 7))) + (e9 ^ (e11 & (e10 ^ e9))) + 2428436474 + buf_u64(b, 992) in
  let a12 = (t12 + (((a11 >> 2) | (a11 << 30)) ^ ((a11 >> 13) | (a11 << 19)) ^ ((a11 >> 22) | (a11 << 10))) + ((a11 & (a10 | a9)) | (a10 & a9))) & 4294967295 in
  let e12 = (a8 + t12) & 4294967295 in
  let t13 = e9 + (((e12 >> 6) | (e12 << 26)) ^ ((e12 >> 11) | (e12 << 21)) ^ ((e12 >> 25) | (e12 << 7))) + (e10 ^ (e12 & (e11 ^ e10))) + 2756734187 + buf_u64(b, 1000) in
  let a13 = (t13 + (((a12 >> 2) | (a12 << 30)) ^ ((a12 >> 13) | (a12 << 19)) ^ ((a12 >> 22) | (a12 << 10))) + ((a12 & (a11 | a10)) | (a11 & a10))) & 4294967295 in
  let e13 = (a9 + t13) & 4294967295 in
  let t14 = e10 + (((e13 >> 6) | (e13 << 26)) ^ ((e13 >> 11) | (e13 << 21)) ^ ((e13 >> 25) | (e13 << 7))) + (e11 ^ (e13 & (e12 ^ e11))) + 3204031479 + buf_u64(b, 1008) in
  let a14 = (t14 + (((a13 >> 2) | (a13 << 30)) ^ ((a13 >> 13) | (a13 << 19)) ^ ((a13 >> 22) | (a13 << 10))) + ((a13 & (a12 | a11)) | (a12 & a11))) & 4294967295 in
  let e14 = (a10 + t14) & 4294967295 in
  let t15 = e11 + (((e14 >> 6) | (e14 << 26)) ^ ((e14 >> 11) | (e14 << 21)) ^ ((e14 >> 25) | (e14 << 7))) + (e12 ^ (e14 & (e13 ^ e12))) + 3329325298 + buf_u64(b, 1016) in
  let a15 = (t15 + (((a14 >> 2) | (a14 << 30)) ^ ((a14 >> 13) | (a14 << 19)) ^ ((a14 >> 22) | (a14 << 10))) + ((a14 & (a13 | a12)) | (a13 & a12))) & 4294967295 in
  let e15 = (a11 + t15) & 4294967295 in
  let z = buf_set_u64(b, 320, a15) + buf_set_u64(b, 328, a14) + buf_set_u64(b, 336, a13) + buf_set_u64(b, 344, a12) +
          buf_set_u64(b, 352, e15) + buf_set_u64(b, 360, e14) + buf_set_u64(b, 368, e13) + buf_set_u64(b, 376, e12) in
  b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let l0 = sha_load_w4(b, blk_off, 0) in
  let l1 = sha_load_w4(l0, blk_off, 1) in
  let l2 = sha_load_w4(l1, blk_off, 2) in
  let b1 = sha_load_w4(l2, blk_off, 3) in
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
  let r0 = sha_r16_0(b2 + (zc & 0)) in
  let r1 = sha_r16_1(r0) in
  let r2 = sha_r16_2(r1) in
  let b4 = sha_r16_3(r2) in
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
  let bp = bslice_get_u64_le(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b + (z & 0);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, buf_u64(b, 176) + (i << 6));

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 176) in
  let slen = bslice_get_u64_le(b, 184) in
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
  let src = bslice_get_u64_le(b, 88) in
  let dst = bslice_get_u64_le(b, 96) in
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
  let z0 = bslice_put_u64_le_ret(b, 13968, 0) + bslice_put_u64_le_ret(b, 13976, 0) in
  let rc = sys_clock_gettime(1, b + 13968) in
  rc < 0 ? 0 : (bslice_get_u64_le(b, 13968) * 1000 + bslice_get_u64_le(b, 13976) / 1000000);

effect(mmap, clock_gettime, nanosleep)
fn nanosleep_us(b:int, usec:int) -> int =
  let sec = usec / 1000000 in
  let nsec = (usec - sec * 1000000) * 1000 in
  let z0 = bslice_put_u64_le_ret(b, 13968, sec) + bslice_put_u64_le_ret(b, 13976, nsec) in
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
  bslice_get_u64_le(b, slot) != 0 ? 0 :
  (let rc = mkdir_ok(b, path_off) in
   rc == 0 ? (bslice_put_u64_le_ret(b, slot, 1) & 0) : -1);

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
  rc < 0 ? -1 : bslice_get_u64_le(b, 13712 + 48);

// write_file_tmp(b, final_off, data_off, len, do_fsync_dir, dir_off) -> 0 on ok, -1 on err
// Uses P_TMP at 12160
effect(mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close)
fn write_file_atomic(b:int, dir_off:int, final_off:int, data_off:int, len:int, do_dir:int) -> int =
  let p0 = buf_app_cstr(b, 12160, 0, final_off, 500) in
  let p1 = buf_app_cstr(b, 12160, p0, 16392, 500) in
  let cpid = bslice_get_u64_le(b, 8524296) in
  let pid = cpid != 0 ? cpid : (let np = sys_getpid() in (bslice_put_u64_le_ret(b, 8524296, np) & 0) + np) in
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
  let cpid = bslice_get_u64_le(b, 8524296) in
  let pid = cpid != 0 ? cpid : (let np = sys_getpid() in (bslice_put_u64_le_ret(b, 8524296, np) & 0) + np) in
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
    let l1 = l1raw >= 256 ? 255 : l1raw in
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
  let stop = bslice_get_u64_le(b, 2064) in
  let pos = bslice_get_u64_le(b, 2072) in
  let base = bslice_get_u64_le(b, 2048) in
  let z = (stop != 0 || pos + i >= bslice_get_u64_le(b, 2056)) ? bslice_put_u64_le_ret(b, 2064, 1) :
    (let c = buf_byte(b, base + pos + i) in
     (c == 9 || c == 10) ? (bslice_put_u64_le_ret(b, 2072, pos + i) + bslice_put_u64_le_ret(b, 2064, 1)) : 0) in
  b + (z & 0);

effect(mmap)
fn find_tab_or_nl(b:int, base:int, pos:int, end:int) -> int =
  pos >= end ? end :
  (let z = bslice_put_u64_le_ret(b, 2048, base) + bslice_put_u64_le_ret(b, 2056, end) + bslice_put_u64_le_ret(b, 2064, 0) + bslice_put_u64_le_ret(b, 2072, pos) in
   let b1 = iterate(find_tn_step, end - pos, b) + (z & 0) in
   let st = bslice_get_u64_le(b1, 2064) in
   let r = bslice_get_u64_le(b1, 2072) in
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
  let stop = bslice_get_u64_le(b, 2064) in
  let cur = bslice_get_u64_le(b, 2072) in
  let end = bslice_get_u64_le(b, 2056) in
  let base = bslice_get_u64_le(b, 2048) in
  let z = (stop != 0 || cur >= end) ? bslice_put_u64_le_ret(b, 2064, 1) :
    (let c = buf_byte(b, base + cur) in
     c == 10 ? bslice_put_u64_le_ret(b, 2064, 1) : bslice_put_u64_le_ret(b, 2072, cur + 1)) in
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
  let res = bslice_get_u64_le(b, 2096) in
  let z = res != 0 ? 0 :
    (let fd = sys_openat(-100, b + bslice_get_u64_le(b, 2088), 655553, 384) in
     fd >= 0 ?
       (let w = write_all(b, fd, 15888, bslice_get_u64_le(b, 2104)) in
        let c = sys_close(fd) in
        bslice_put_u64_le_ret(b, 2096, 1)) :
     (fd != -17 ? bslice_put_u64_le_ret(b, 2096, -1) :
       (let b1 = nanosleep_us(b, 200 + attempt * 50) in (b1 >= 0 ? 0 : 0)))) in
  b + (z & 0);

effect(mmap, openat, write, close, clock_gettime, nanosleep, getpid)
fn acquire_lease(b:int, lease_path:int) -> int =
  let pid = sys_getpid() in
  let pl0 = buf_append_i64(b, 15888, 0, pid) in
  let pl1 = buf_app_u8(b, 15888, pl0, 10, 60) in
  let z = bslice_put_u64_le_ret(b, 2088, lease_path) + bslice_put_u64_le_ret(b, 2096, 0) + bslice_put_u64_le_ret(b, 2104, pl1) in
  let b1 = iterate(lease_step, 128, b) + (z & 0) in
  bslice_get_u64_le(b1, 2096) == 1 ? 0 : -1;

// compute_sig_sha(b, body_off, body_len, sig_out)
// Finds first non-empty non-//-comment line (trimmed of space/tab/cr)
// Scalar slots: 2112=pos, 2120=found, 2128=body_off, 2136=body_len, 2144=sig_out
effect(mmap)
fn trim_l_step(b:int, i:int) -> int =
  let stop = bslice_get_u64_le(b, 2064) in
  let ls = bslice_get_u64_le(b, 2152) in
  let le = bslice_get_u64_le(b, 2160) in
  let base = bslice_get_u64_le(b, 2128) in
  let z = (stop != 0 || ls >= le) ? bslice_put_u64_le_ret(b, 2064, 1) :
    (let c = buf_byte(b, base + ls) in
     (c == 32 || c == 9) ? bslice_put_u64_le_ret(b, 2152, ls + 1) : bslice_put_u64_le_ret(b, 2064, 1)) in
  b + (z & 0);

effect(mmap)
fn trim_r_step(b:int, i:int) -> int =
  let stop = bslice_get_u64_le(b, 2064) in
  let ls = bslice_get_u64_le(b, 2152) in
  let le = bslice_get_u64_le(b, 2160) in
  let base = bslice_get_u64_le(b, 2128) in
  let z = (stop != 0 || le <= ls) ? bslice_put_u64_le_ret(b, 2064, 1) :
    (let c = buf_byte(b, base + le - 1) in
     (c == 32 || c == 9 || c == 13) ? bslice_put_u64_le_ret(b, 2160, le - 1) : bslice_put_u64_le_ret(b, 2064, 1)) in
  b + (z & 0);

effect(mmap)
fn sig_scan_step(b:int, _k:int) -> int =
  let found = bslice_get_u64_le(b, 2120) in
  let pos = bslice_get_u64_le(b, 2112) in
  let blen = bslice_get_u64_le(b, 2136) in
  let boff = bslice_get_u64_le(b, 2128) in
  (found != 0 || pos >= blen) ? b :
  (let le0 = find_nl(b, boff, pos, blen) in
   let npos = (le0 < blen && buf_byte(b, boff + le0) == 10) ? (le0 + 1) : le0 in
   let z0 = bslice_put_u64_le_ret(b, 2152, pos) + bslice_put_u64_le_ret(b, 2160, le0) + bslice_put_u64_le_ret(b, 2064, 0) in
   let b1 = iterate(trim_l_step, le0 - pos + 1, b) + (z0 & 0) in
   let z1 = bslice_put_u64_le_ret(b1, 2064, 0) in
   let b2 = (z1 & 0) + (iterate(trim_r_step, bslice_get_u64_le(b1, 2160) - bslice_get_u64_le(b1, 2152) + 1, b1)) in
   let ls = bslice_get_u64_le(b2, 2152) in
   let le = bslice_get_u64_le(b2, 2160) in
   let is_ok = (ls < le && (le - ls < 2 || buf_byte(b2, boff + ls) != 47 || buf_byte(b2, boff + ls + 1) != 47)) ? 1 : 0 in
   is_ok != 0 ?
     (let b3 = sha256_hex_at(b2, boff + ls, le - ls, bslice_get_u64_le(b2, 2144)) in
      let z2 = bslice_put_u64_le_ret(b3, 2120, 1) + bslice_put_u64_le_ret(b3, 2112, npos) in
      b3) :
     (let z3 = bslice_put_u64_le_ret(b2, 2112, npos) in
      b2));

effect(mmap)
fn compute_sig_sha(b:int, body_off:int, body_len:int, sig_out:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 2112, 0) + bslice_put_u64_le_ret(b, 2120, 0) + bslice_put_u64_le_ret(b, 2128, body_off) + bslice_put_u64_le_ret(b, 2136, body_len) + bslice_put_u64_le_ret(b, 2144, sig_out) in
  let b1 = iterate(sig_scan_step, 4096, b) + (z0 & 0) in
  bslice_get_u64_le(b1, 2120) != 0 ? b1 : sha256_hex_at(b1, body_off, body_len, sig_out);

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


// === 02_refs_dir_put_get.gs ===
// ---- LiveRef array (G_REFS at 11534336, stride 400, max 4096) ----
// +0: sha[65], +72: sig[65], +144: name[160]
// ---- LiveSha array (G_LIVE_SHAS at 7864320, stride 72, max 8192) ----
// ---- LiveSha hash table (G_LIVE_SHAS_HT at 8527872, 16384 * 8 B, slot = idx + 1, 0 = empty) ----
// Scalar slots: 2176=g_ref_count, 2184=g_live_sha_count, 2192=target_sha, 2200=found, 3000=probe_slot, 3008=probe_done

effect(mmap)
fn lsha_hash(b:int, sha_off:int) -> int =
  let a = buf_u64(b, sha_off) in
  let c = buf_u64(b, sha_off + 8) in
  ((a ^ (c >> 3)) + (a >> 17) + (c >> 29)) & 16383;

effect(mmap)
fn lsha_check_slot(b:int, t:int, slot:int) -> int =
  let v = buf_u64(b, 8527872 + (slot << 3)) in
  v == 0 ? ((bslice_put_u64_le_ret(b, 3000, slot) & 0) + 2) :
  (let e = 7864320 + (v - 1) * 72 in
   (buf_u64(b, e) == buf_u64(b, t) && memeq_at(b, e, t, 64) != 0) ? 1 : 0);

effect(mmap)
fn lsha_find_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 3008) != 0 ? b :
  (let slot = bslice_get_u64_le(b, 3000) in
   let r = lsha_check_slot(b, bslice_get_u64_le(b, 2192), slot) in
   r == 2 ? ((bslice_put_u64_le_ret(b, 3008, 1) & 0) + b) :
   r == 1 ? (((bslice_put_u64_le_ret(b, 2200, 1) + bslice_put_u64_le_ret(b, 3008, 1)) & 0) + b) :
   ((bslice_put_u64_le_ret(b, 3000, (slot + 1) & 16383) & 0) + b));

effect(mmap)
fn live_sha_contains(b:int, sha_off:int) -> int =
  let cnt = bslice_get_u64_le(b, 2184) in
  cnt <= 0 ? 0 :
  (let h = lsha_hash(b, sha_off) in
   let r0 = lsha_check_slot(b, sha_off, h) in
   r0 == 1 ? 1 : r0 == 2 ? 0 :
   (let r1 = lsha_check_slot(b, sha_off, (h + 1) & 16383) in
    r1 == 1 ? 1 : r1 == 2 ? 0 :
    (let r2 = lsha_check_slot(b, sha_off, (h + 2) & 16383) in
     r2 == 1 ? 1 : r2 == 2 ? 0 :
     (let r3 = lsha_check_slot(b, sha_off, (h + 3) & 16383) in
      r3 == 1 ? 1 : r3 == 2 ? 0 :
      (let z = bslice_put_u64_le_ret(b, 2192, sha_off) + bslice_put_u64_le_ret(b, 2200, 0) + bslice_put_u64_le_ret(b, 3000, (h + 4) & 16383) + bslice_put_u64_le_ret(b, 3008, 0) in
       let b1 = iterate(lsha_find_step, 16384, b) + (z & 0) in
       bslice_get_u64_le(b1, 2200))))));

effect(mmap)
fn live_sha_add(b:int, sha_off:int) -> int =
  is_hex64_at(b, sha_off, 64) == 0 ? 0 :
  (let cnt = bslice_get_u64_le(b, 2184) in
   let b0 = cnt == 0 ? zero_bytes(b, 8527872, 131072) : b in
   (cnt > 0 && live_sha_contains(b0, sha_off) != 0) ? 0 :
   (cnt >= 8192 ? -1 :
    (let dst = 7864320 + cnt * 72 in
     let b1 = copy_bytes(b0, dst, sha_off, 64) in
     let slot = cnt == 0 ? lsha_hash(b1, sha_off) : bslice_get_u64_le(b1, 3000) in
     let z = buf_set_byte(b1, dst + 64, 0) +
             bslice_put_u64_le_ret(b1, 8527872 + (slot << 3), cnt + 1) +
             bslice_put_u64_le_ret(b1, 2184, cnt + 1) in
     1)));

// ---- Directory walker helpers (G_DIR1 at 32768, G_DIR2 at 49152, 16 KiB each) ----
// Dirent64: d_ino(8), d_off(8), d_reclen(2), d_type(1), d_name(var) -> name at +19

// collect_refs(b, store_off) -> 0 ok, -1 open err, -2 overflow
// Scalar slots: 2208=rfd, 2216=n1, 2224=pos1, 2232=sfd, 2240=n2, 2248=pos2, 2256=stop1, 2264=stop2, 2272=err
effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_entry(b:int, _k:int) -> int =
  let stop2 = bslice_get_u64_le(b, 2264) in
  let pos2 = bslice_get_u64_le(b, 2248) in
  let n2 = bslice_get_u64_le(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0) ?
     (let cnt = bslice_get_u64_le(b, 2176) in
      cnt >= 4096 ? ((bslice_put_u64_le_ret(b, 2272, -2) & 0) + ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b)) :
      (let b1 = build_path4(b, 10112, 11136, name_off, 0, 0) in
       let ent = 11534336 + cnt * 400 in
       let rc = read_ref_record(b1, 10112, ent, ent + 144, ent + 72) in
       let z1 = rc == 0 ? bslice_put_u64_le_ret(b1, 2176, cnt + 1) : 0 in
       b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_loop(b:int, _k:int) -> int =
  let err = bslice_get_u64_le(b, 2272) in
  err != 0 ? b :
  (let n2 = sys_getdents64(bslice_get_u64_le(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
   (let z = bslice_put_u64_le_ret(b, 2240, n2) + bslice_put_u64_le_ret(b, 2248, 0) + bslice_put_u64_le_ret(b, 2264, 0) in
    iterate(cref_inner_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_entry(b:int, _k:int) -> int =
  let stop1 = bslice_get_u64_le(b, 2256) in
  let pos1 = bslice_get_u64_le(b, 2224) in
  let n1 = bslice_get_u64_le(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || bslice_get_u64_le(b, 2272) != 0) ? ((bslice_put_u64_le_ret(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = bslice_put_u64_le_ret(b1, 2232, sfd) + bslice_put_u64_le_ret(b1, 2264, 0) in
       let b2 = iterate(cref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_loop(b:int, _k:int) -> int =
  (bslice_get_u64_le(b, 2272) != 0) ? b :
  (let n1 = sys_getdents64(bslice_get_u64_le(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = bslice_put_u64_le_ret(b, 2216, n1) + bslice_put_u64_le_ret(b, 2224, 0) + bslice_put_u64_le_ret(b, 2256, 0) in
    iterate(cref_outer_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, close)
fn collect_refs(b:int, store:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 2176, 0) + bslice_put_u64_le_ret(b, 2272, 0) in
  let b1 = (z0 & 0) + (build_path4(b, 10624, store, 16406, 0, 0)) in
  let rfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  rfd < 0 ? -1 :
  (let z1 = bslice_put_u64_le_ret(b1, 2208, rfd) in
   let b2 = iterate(cref_outer_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(rfd) in
   bslice_get_u64_le(b2, 2272));

// Shell sort G_REFS[0..g_ref_count) by name (+144)
// Uses P_REF_OUT(15376) as 400-byte tmp slot!
// Scalar slots: 2280=gap, 2288=i, 2296=j, 2304=stop
effect(mmap)
fn sort_inner_step(b:int, _k:int) -> int =
  let j = bslice_get_u64_le(b, 2296) in
  let gap = bslice_get_u64_le(b, 2280) in
  let stop = bslice_get_u64_le(b, 2304) in
  (stop != 0 || j < gap) ? ((bslice_put_u64_le_ret(b, 2304, 1) & 0) + b) :
  (let prev = 11534336 + (j - gap) * 400 in
   scmp_at(b, prev + 144, 15376 + 144, 256) > 0 ?
     (let b1 = copy_bytes(b, 11534336 + j * 400, prev, 400) in
      ((bslice_put_u64_le_ret(b1, 2296, j - gap) & 0) + b1)) :
     ((bslice_put_u64_le_ret(b, 2304, 1) & 0) + b));

effect(mmap)
fn sort_i_step(b:int, k:int) -> int =
  let gap = bslice_get_u64_le(b, 2280) in
  let cnt = bslice_get_u64_le(b, 2176) in
  let i = gap + k in
  i >= cnt ? b :
  (let b1 = copy_bytes(b, 15376, 11534336 + i * 400, 400) in
   let z = bslice_put_u64_le_ret(b1, 2296, i) + bslice_put_u64_le_ret(b1, 2304, 0) in
   let b2 = iterate(sort_inner_step, cnt, b1) + (z & 0) in
   let j = bslice_get_u64_le(b2, 2296) in
   copy_bytes(b2, 11534336 + j * 400, 15376, 400));

effect(mmap)
fn sort_gap_step(b:int, _k:int) -> int =
  let gap = bslice_get_u64_le(b, 2280) in
  gap <= 0 ? b :
  (let cnt = bslice_get_u64_le(b, 2176) in
   let b1 = iterate(sort_i_step, cnt - gap, b) in
   ((bslice_put_u64_le_ret(b1, 2280, gap / 2) & 0) + b1));

effect(mmap)
fn sort_refs_by_name(b:int) -> int =
  let cnt = bslice_get_u64_le(b, 2176) in
  cnt <= 1 ? b :
  (let z = bslice_put_u64_le_ret(b, 2280, cnt / 2) in
   iterate(sort_gap_step, 16, b));

// count_suffix_files(b, root_sub, suf_off, emit_refs, json_mode) -> total count
// Scalar slots: 2312=total, 2320=suf_off, 2328=emit_refs, 2336=json_mode
effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_inner_entry(b:int, _k:int) -> int =
  let stop2 = bslice_get_u64_le(b, 2264) in
  let pos2 = bslice_get_u64_le(b, 2248) in
  let n2 = bslice_get_u64_le(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, bslice_get_u64_le(b, 2320)) != 0) ?
     (let tot = bslice_get_u64_le(b, 2312) in
      let b1 = bslice_get_u64_le(b, 2328) != 0 ?
        (let bp = build_path4(b, 10112, 11136, name_off, 0, 0) in
         let rc = read_ref_record(bp, 10112, 13184, 13440, 13312) in
         rc != 0 ? bp :
         (let bf = bslice_get_u64_le(bp, 0) + 512 > 131070 ? out_flush(bp, 1) : bp in
          bslice_get_u64_le(bf, 2336) != 0 ?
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
      ((bslice_put_u64_le_ret(b1, 2312, tot + 1) & 0) + b1)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(bslice_get_u64_le(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2240, n2) + bslice_put_u64_le_ret(b, 2248, 0) + bslice_put_u64_le_ret(b, 2264, 0) in
   iterate(csf_inner_entry, 512, b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_outer_entry(b:int, _k:int) -> int =
  let stop1 = bslice_get_u64_le(b, 2256) in
  let pos1 = bslice_get_u64_le(b, 2224) in
  let n1 = bslice_get_u64_le(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? ((bslice_put_u64_le_ret(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2224, pos1 + reclen) in
   buf_byte(b, name_off) != 46 ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = bslice_put_u64_le_ret(b1, 2232, sfd) in
       let b2 = iterate(csf_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(bslice_get_u64_le(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2216, n1) + bslice_put_u64_le_ret(b, 2224, 0) + bslice_put_u64_le_ret(b, 2256, 0) in
   iterate(csf_outer_entry, 512, b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn count_suffix_files(b:int, root_sub:int, suf_off:int, emit_refs:int, json_mode:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 2312, 0) + bslice_put_u64_le_ret(b, 2320, suf_off) + bslice_put_u64_le_ret(b, 2328, emit_refs) + bslice_put_u64_le_ret(b, 2336, json_mode) in
  let b0 = (z0 & 0) + (scopy_at(b, 10624, root_sub, 512)) in
  let rfd = sys_openat(-100, b0 + 10624, 720896, 0) in
  rfd < 0 ? 0 :
  (let b1 = emit_refs != 0 ?
     (let x0 = out_reset(b0) in json_mode != 0 ? out_cstr(x0, 16821) : x0) : b0 in
   let z1 = bslice_put_u64_le_ret(b1, 2208, rfd) in
   let b2 = iterate(csf_outer_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(rfd) in
   let tot = bslice_get_u64_le(b2, 2312) in
   let b3 = emit_refs != 0 ?
     (let x1 = json_mode != 0 ?
        (let y1 = out_cstr(b2, 16834) in
         let y2 = out_i64(y1, tot) in
         out_cstr(y2, 16845)) : b2 in
      let fl = out_flush(x1, 1) in x1) : b2 in
   b3 >= 0 ? tot : tot);

// pin_snapshot_file(b, snap_path, verify_objects, store_off) -> 0 ok, <0 err
// Sets slot 2344 = syms count
// G_SNAP is at 1310720 (cap 1048576)
// Scalar slots: 2344=syms, 2352=p, 2360=sz, 2368=verify, 2376=store, 2384=err
effect(mmap, openat, fstat, getdents64, read, close)
fn psnap_line_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 2352) in
  let sz = bslice_get_u64_le(b, 2360) in
  let err = bslice_get_u64_le(b, 2384) in
  (err != 0 || p >= sz) ? b :
  (let le = find_nl(b, 1310720, p, sz) in
   let np = (le < sz && buf_byte(b, 1310720 + le) == 10) ? (le + 1) : le in
   let z0 = bslice_put_u64_le_ret(b, 2352, np) in
   le == p ? b :
   (let t1 = find_ch(b, 1310720, p, le, 9) in
    t1 >= le ? ((bslice_put_u64_le_ret(b, 2384, -2) & 0) + b) :
    (let s2 = t1 + 1 in
     let t2 = find_ch(b, 1310720, s2, le, 9) in
     is_hex64_at(b, 1310720 + s2, t2 - s2) == 0 ? ((bslice_put_u64_le_ret(b, 2384, -2) & 0) + b) :
     (let b1 = copy_bytes(b, 14096, 1310720 + s2, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      bslice_get_u64_le(b1, 2368) != 0 ?
        (let b2 = make_shard2(b1, 13704, 14096) in
         let b3 = make_sha_file(b2, 12672, 14096, 16600) in
         let b4 = build_path4(b3, 10112, bslice_get_u64_le(b3, 2376), 16398, 13704, 12672) in
         let ofd = openat_ro_nf(b4, 10112) in
         ofd < 0 ? ((bslice_put_u64_le_ret(b4, 2384, -3) & 0) + b4) :
         (let c0 = sys_close(ofd) in
          let z2 = bslice_put_u64_le_ret(b4, 2344, bslice_get_u64_le(b4, 2344) + 1) in
          b4)) :
        (let ar = live_sha_add(b1, 14096) in
         ar < 0 ? ((bslice_put_u64_le_ret(b1, 2384, -4) & 0) + b1) :
         ((bslice_put_u64_le_ret(b1, 2344, bslice_get_u64_le(b1, 2344) + 1) & 0) + b1))))));

effect(mmap, openat, fstat, getdents64, read, close)
fn pin_snapshot_file(b:int, snap_path:int, verify_objects:int, store_off:int) -> int =
  let sz = read_small_file(b, snap_path, 1310720, 1048575) in
  sz < 0 ? -1 :
  (let z0 = bslice_put_u64_le_ret(b, 2344, 0) + bslice_put_u64_le_ret(b, 2352, 0) + bslice_put_u64_le_ret(b, 2360, sz) + bslice_put_u64_le_ret(b, 2368, verify_objects) + bslice_put_u64_le_ret(b, 2376, store_off) + bslice_put_u64_le_ret(b, 2384, 0) in
   let b1 = iterate(psnap_line_step, 8192, b) + (z0 & 0) in
   bslice_get_u64_le(b1, 2384));

// pin_all_snapshots(b, store_off) -> 0 ok, -1 err; sets slot 2392 = snap_count
// Scalar slots: 2392=snap_count, 2400=dfd, 2408=n, 2416=pos, 2424=stop, 2432=err
effect(mmap, openat, fstat, getdents64, read, close)
fn palls_entry(b:int, _k:int) -> int =
  let stop = bslice_get_u64_le(b, 2424) in
  let pos = bslice_get_u64_le(b, 2416) in
  let n = bslice_get_u64_le(b, 2408) in
  (stop != 0 || pos >= n || bslice_get_u64_le(b, 2432) != 0) ? ((bslice_put_u64_le_ret(b, 2424, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2416, pos + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0) ?
     (let b1 = build_path4(b, 10112, 10624, name_off, 0, 0) in
      let rc = pin_snapshot_file(b1, 10112, 0, bslice_get_u64_le(b1, 2376)) in
      rc < 0 ? ((bslice_put_u64_le_ret(b1, 2432, -1) & 0) + b1) :
      ((bslice_put_u64_le_ret(b1, 2392, bslice_get_u64_le(b1, 2392) + 1) & 0) + b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn palls_loop(b:int, _k:int) -> int =
  bslice_get_u64_le(b, 2432) != 0 ? b :
  (let n = sys_getdents64(bslice_get_u64_le(b, 2400), b + 32768, 16384) in
   n <= 0 ? b :
   (let z = bslice_put_u64_le_ret(b, 2408, n) + bslice_put_u64_le_ret(b, 2416, 0) + bslice_put_u64_le_ret(b, 2424, 0) in
    iterate(palls_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, close)
fn pin_all_snapshots(b:int, store_off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 2392, 0) + bslice_put_u64_le_ret(b, 2432, 0) + bslice_put_u64_le_ret(b, 2376, store_off) in
  let b1 = (z0 & 0) + (build_path4(b, 10624, store_off, 16418, 0, 0)) in
  let dfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  dfd < 0 ? 0 :
  (let z1 = bslice_put_u64_le_ret(b1, 2400, dfd) in
   let b2 = iterate(palls_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(dfd) in
   bslice_get_u64_le(b2, 2432));

// load_have_file(b, path_off) -> 0 ok, -1 read err, -2 overflow
effect(mmap, openat, fstat, getdents64, read, close)
fn lhave_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 2352) in
  let sz = bslice_get_u64_le(b, 2360) in
  let err = bslice_get_u64_le(b, 2384) in
  (err != 0 || p >= sz) ? b :
  (let le = (p + 64 < sz && buf_byte(b, 1310720 + p + 64) == 10) ? (p + 64) : find_nl(b, 1310720, p, sz) in
   let le_clean = (le > p && buf_byte(b, 1310720 + le - 1) == 13) ? (le - 1) : le in
   let np = (le < sz && buf_byte(b, 1310720 + le) == 10) ? (le + 1) : le in
   let z0 = bslice_put_u64_le_ret(b, 2352, np) in
   (le_clean - p == 64) ?
     (let b1 = copy_bytes(b, 14096, 1310720 + p, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let ar = live_sha_add(b1, 14096) in
      ar < 0 ? ((bslice_put_u64_le_ret(b1, 2384, -2) & 0) + b1) : b1) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn load_have_file(b:int, path_off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 2184, 0) in
  (path_off == 0 || buf_byte(b, path_off) == 0) ? 0 :
  (let sz = read_small_file(b, path_off, 1310720, 1048575) in
   sz < 0 ? -1 :
   (let z1 = bslice_put_u64_le_ret(b, 2352, 0) + bslice_put_u64_le_ret(b, 2360, sz) + bslice_put_u64_le_ret(b, 2384, 0) in
    let b1 = iterate(lhave_step, 16384, b) + (z1 & 0) in
    bslice_get_u64_le(b1, 2384)));

// bundle_append_rec(b, bpos_slot, bcap, rtype, id_off, id_len, data_off, data_len) -> 0 ok, -1 full
// G_BUNDLE is at 2359296 (cap 4194304 - 32 = 4194272)
// P_RAW32 is at 14032
effect(mmap, openat, write, close)
fn bundle_spill_v2(b:int, pos:int) -> int =
  bslice_get_u64_le(b, 2656) == 0 ?
    (let p0 = buf_app_cstr(b, 12160, 0, 8704, 490) in
     let zb = buf_set_u64(b, 12160 + p0, 123615402943022) in
     let fd = sys_openat(-100, b + (zb & 0) + 12160, 577, 420) in
     fd < 0 ? -1 :
     (let wlen = pos > 16 ? pos - 16 : 0 in
      let wrc = wlen > 0 ? write_all(b, fd, 2359296 + 16, wlen) : 0 in
      wrc != 0 ? (let c = sys_close(fd) in -1) :
      ((bslice_put_u64_le_ret(b, 2656, 1) + bslice_put_u64_le_ret(b, 2664, fd) + bslice_put_u64_le_ret(b, 2672, wlen) + bslice_put_u64_le_ret(b, 2440, 0)) & 0))) :
    (let wrc = pos > 0 ? write_all(b, bslice_get_u64_le(b, 2664), 2359296, pos) : 0 in
     wrc != 0 ? -1 :
     ((bslice_put_u64_le_ret(b, 2672, bslice_get_u64_le(b, 2672) + pos) + bslice_put_u64_le_ret(b, 2440, 0)) & 0));

effect(mmap, openat, write, close)
fn bundle_append_rec(b:int, rtype:int, id_off:int, id_len:int, data_off:int, data_len:int) -> int =
  let pos0 = bslice_get_u64_le(b, 2440) in
  let need = 12 + id_len + data_len + 32 in
  let sp = pos0 + need > 4194272 ? ((bslice_put_u64_le_ret(b, 2576, 1) & 0) + bundle_spill_v2(b, pos0)) : 0 in
  sp != 0 ? -1 :
  (let pos = bslice_get_u64_le(b, 2440) in
   let dst = 2359296 + pos in
   let z0 = buf_set_byte(b, dst, rtype & 255) +
            buf_set_byte(b, dst + 1, 0) +
            buf_set_byte(b, dst + 2, 0) +
            buf_set_byte(b, dst + 3, 0) +
            bslice_put_u32_le_ret(b, dst + 4, id_len) +
            bslice_put_u32_le_ret(b, dst + 8, data_len) in
   let b2 = (z0 & 0) + (copy_bytes(b, dst + 12, id_off, id_len)) in
   let b3 = data_len > 0 ? copy_bytes(b2, dst + 12 + id_len, data_off, data_len) : b2 in
   let b4 = (buf_set_u64(b3, dst + 12 + id_len + data_len, 0) & 0) +
            (buf_set_u64(b3, dst + 12 + id_len + data_len + 8, 0) & 0) +
            (buf_set_u64(b3, dst + 12 + id_len + data_len + 16, 0) & 0) +
            (buf_set_u64(b3, dst + 12 + id_len + data_len + 24, 0) & 0) + b3 in
   let z1 = bslice_put_u64_le_ret(b4, 2440, pos + need) in
   0);


effect(mmap, write)
fn emit_sym_len_err(b:int) -> int =
  let o = out_reset(b) in
  let o = out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(o, 71), 83), 95), 69), 82), 82), 124) in
  let o = out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(o, 69), 95), 83), 89), 77), 95), 76), 69), 78), 124) in
  let o = out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(out_byte(o, 109), 97), 120), 61), 50), 53), 53), 10) in
  out_flush(o, 2);

// ---- cmd_put: put <store> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json] ----
// Uses arg0=2048.. -> actually CLI args are copied into 4096 + idx*512
// Scalar slots: 2448=json_mode, 2456=expect_off, 2464=parse_err, 2472=skip_next
effect(mmap, write)
fn put_flag_step(b:int, i:int) -> int =
  let idx = 5 + i in
  let argc = cli_argc() in
  (bslice_get_u64_le(b, 2464) != 0 || idx >= argc) ? b :
  (bslice_get_u64_le(b, 2472) != 0 ? ((bslice_put_u64_le_ret(b, 2472, 0) & 0) + b) :
   (let b1 = copy_argv(b, idx, 12672) in
    seq_at(b1, 12672, 16871, 32) != 0 && idx + 1 < argc ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       let z = bslice_put_u64_le_ret(b2, 2456, 9472) + bslice_put_u64_le_ret(b2, 2472, 1) in
       b2) :
    (seq_at(b1, 12672, 16887, 16) != 0 ?
      ((bslice_put_u64_le_ret(b1, 2448, 1) & 0) + b1) :
      (let e = emit_err(b1, 16894, 12672, 16904) in
       ((bslice_put_u64_le_ret(e, 2464, 2) & 0) + e)))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep)
fn cmd_put(b:int) -> int =
  cli_argc() < 5 ?
    (let rc = write_all(b, 2, 16916, 95) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let b3 = copy_argv(b2, 4, 4096) in
   let z0 = bslice_put_u64_le_ret(b3, 2448, 0) + bslice_put_u64_le_ret(b3, 2456, 0) + bslice_put_u64_le_ret(b3, 2464, 0) + bslice_put_u64_le_ret(b3, 2472, 0) in
   let nflags = cli_argc() - 5 in
   let b4 = (z0 & 0) + ((nflags > 0) ? (iterate(put_flag_step, nflags, b3)) : (b3)) in
   let psl = slen_at(b4, 8704, 256) in
   bslice_get_u64_le(b4, 2464) != 0 ? bslice_get_u64_le(b4, 2464) :
   ((psl == 0 || psl >= 256) ? (let e = emit_sym_len_err(b4) in (e >= 0 ? 2 : 2)) :
   (seq_at(b4, 4096, 17012, 8) != 0 ?
     (let blen = read_all(b4, 0, 262144, 1048576) in
      blen < 0 ? (let e = emit_err(b4, 17014, 17012, 17024) in (e >= 0 ? 1 : 1)) :
      do_cas_put(b4, 8192, 8704, 262144, blen, bslice_get_u64_le(b4, 2456), bslice_get_u64_le(b4, 2448), 0)) :
     (let fd = openat_ro_nf(b4, 4096) in
      fd < 0 ? (let e = emit_err(b4, 17041, 4096, 17056) in (e >= 0 ? 1 : 1)) :
      (let sz = fstat_size(b4, fd) in
       sz < 0 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17014, 4096, 17077) in 1) :
       (sz > 1048576 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17090, 4096, 17103) in 1) :
        (let got = sz > 0 ? read_all(b4, fd, 262144, sz) : 0 in
         let c0 = sys_close(fd) in
         got < 0 ?
           (let e = emit_err(b4, 17014, 4096, 17118) in (e >= 0 ? 1 : 1)) :
           do_cas_put(b4, 8192, 8704, 262144, sz, bslice_get_u64_le(b4, 2456), bslice_get_u64_le(b4, 2448), 0))))))));

// ---- cmd_get: get <store> <symbol> [--sha-only|--json] ----
effect(mmap)
fn get_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  let argc = cli_argc() in
  idx >= argc ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17130, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2456, 1) & 0) + b1) :
   (seq_at(b1, 12672, 16887, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2448, 1) & 0) + b1) : b1));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn cmd_get(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 17141, 68) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = bslice_put_u64_le_ret(b2, 2448, 0) + bslice_put_u64_le_ret(b2, 2456, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(get_flag_step, nflags, b2)) : (b2)) in
   let symlen = slen_at(b3, 8704, 256) in
   (symlen == 0 || symlen >= 256) ? (let e = emit_sym_len_err(b3) in (e >= 0 ? 2 : 2)) :
   (let b4 = sha256_hex_at(b3, 8704, symlen, 12800) in
   let b5 = make_shard2(b4, 13696, 12800) in
   let b6 = make_sha_file(b5, 12672, 12800, 16551) in
   let b7 = build_path4(b6, 10112, 8192, 16406, 13696, 12672) in
   read_ref_record(b7, 10112, 13184, 13440, 13312) != 0 ?
     (let e = emit_err(b7, 17210, 8704, 17222) in (e >= 0 ? 1 : 1)) :
   (bslice_get_u64_le(b7, 2456) != 0 ?
     (let bo = out_reset(b7) in
      let bo1 = out_bytes(bo, 13184, 64) in
      let bo2 = out_byte(bo1, 10) in
      let fl = out_flush(bo2, 1) in 0) :
    (bslice_get_u64_le(b7, 2448) != 0 ?
      (let bo = out_reset(b7) in
       let x1 = out_cstr(bo, 16796) in
       let x2 = out_cstr(x1, 13440) in
       let x3 = out_cstr(x2, 16669) in
       let x4 = out_bytes(x3, 13184, 64) in
       let x5 = out_cstr(x4, 16682) in
       let x6 = out_bytes(x5, 13312, 64) in
       let x7 = out_cstr(x6, 17242) in
       let fl = out_flush(x7, 1) in 0) :
      (let b8 = make_shard2(b7, 13704, 13184) in
       let b9 = make_sha_file(b8, 12672, 13184, 16600) in
       let b10 = build_path4(b9, 9600, 8192, 16398, 13704, 12672) in
       let sz = read_small_file(b10, 9600, 262144, 1048576) in
       sz < 0 ?
         (let e = emit_err(b10, 17246, 9600, 17262) in (e >= 0 ? 1 : 1)) :
         (let wr = sz > 0 ? write_all(b10, 1, 262144, sz) : 0 in 0))))));

// ---- cmd_objects: objects <store_dir> ----
effect(mmap, openat, fstat, getdents64, read, write, close)
fn obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = bslice_get_u64_le(b, 2264) in
  let pos2 = bslice_get_u64_le(b, 2248) in
  let n2 = bslice_get_u64_le(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let bf = bslice_get_u64_le(b, 0) + 65 > 131070 ? out_flush(b, 1) : b in
      let b1 = out_bytes(bf, name_off, 64) in
      out_byte(b1, 10)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(bslice_get_u64_le(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2240, n2) + bslice_put_u64_le_ret(b, 2248, 0) + bslice_put_u64_le_ret(b, 2264, 0) in
   iterate(obj_inner_entry, 512, b));

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_entry(b:int, _k:int) -> int =
  let stop1 = bslice_get_u64_le(b, 2256) in
  let pos1 = bslice_get_u64_le(b, 2224) in
  let n1 = bslice_get_u64_le(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? ((bslice_put_u64_le_ret(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
  let name_off = 32768 + pos1 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = bslice_put_u64_le_ret(b1, 2232, sfd) in
       let b2 = iterate(obj_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(bslice_get_u64_le(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2216, n1) + bslice_put_u64_le_ret(b, 2224, 0) + bslice_put_u64_le_ret(b, 2256, 0) in
   iterate(obj_outer_entry, 512, b));

effect(mmap, read)
fn pack_skip_step(b:int, _k:int) -> int =
  let rem = buf_u64(b, 2648) in
  (rem <= 0 || buf_u64(b, 2656) != 0) ? b :
  (let chunk = rem > 262144 ? 262144 : rem in
   let got = sys_read(buf_u64(b, 2640), b + 2359296, chunk) in
   got <= 0 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
   ((buf_set_u64(b, 2648, rem - got) & 0) + b));

effect(mmap, read, write)
fn pack_obj_stream_step(b:int, _i:int) -> int =
  buf_u64(b, 2656) != 0 ? b :
  (let pfd = buf_u64(b, 2640) in
   let h = read_all(b, pfd, 2359296, 12) in
   h < 12 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
   (let rtype = buf_byte(b, 2359296) in
    let id_len = bslice_get_u32_le(b, 2359296 + 4) in
    let data_len = bslice_get_u32_le(b, 2359296 + 8) in
    id_len != 64 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
    (let ig = read_all(b, pfd, 2359296 + 16, 64) in
     ig < 64 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
     (let b1 = rtype == 79 ?
        (let bf = bslice_get_u64_le(b, 0) + 65 > 131070 ? out_flush(b, 1) : b in
         let x1 = out_bytes(bf, 2359296 + 16, 64) in
         out_byte(x1, 10)) : b in
      let z0 = buf_set_u64(b1, 2648, data_len + 32) in
      iterate(pack_skip_step, 1024, b1 + (z0 & 0))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_objects(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17282, 47) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   ensure_store_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let b2 = build_path4(b1, 10624, 8192, 16398, 0, 0) in
    let rfd = sys_openat(-100, b2 + 10624, 720896, 0) in
    rfd < 0 ? 0 :
    (let b3 = out_reset(b2) in
     let z1 = bslice_put_u64_le_ret(b3, 2208, rfd) in
     let b4 = iterate(obj_outer_loop, 64, b3) + (z1 & 0) in
     let cl = sys_close(rfd) in
     let pp0 = buf_app_cstr(b4, 10112, 0, 8192, 480) in
     let pp1 = buf_app_u8(b4, 10112, pp0, 47, 480) in
     let zw0 = buf_set_u64(b4, 10112 + pp1, 8319106385751269744) in
     let zw1 = buf_set_u64(b4, 10112 + pp1 + 8, 112) in
     let pfd = openat_ro_nf(b4 + ((zw0 + zw1) & 0), 10112) in
     let b5 = pfd < 0 ? b4 :
       (let hsz = read_all(b4, pfd, 2359296, 16) in
        let bx = (hsz == 16 && memeq_at(b4, 2359296, 18657, 7) != 0 && buf_byte(b4, 2359296 + 7) == 50) ?
          (let rcnt = bslice_get_u32_le(b4, 2359296 + 8) in
           let zp = bslice_put_u64_le_ret(b4, 2640, pfd) + bslice_put_u64_le_ret(b4, 2656, 0) in
           (rcnt > 0) ? (iterate(pack_obj_stream_step, rcnt, b4 + (zp & 0))) : b4) : b4 in
        let pcl = sys_close(pfd) in bx) in
     let fl = out_flush(b5, 1) in
     0)));


// === 03_snapshot_gc.gs ===
// ---- cmd_snapshot: snapshot [create|list|verify] <store> [snap_sha] [--json] ----
// Scalar slots: 2448=json_mode, 2480=has_vsha, 2488=snap_list_count, 2496=first, 2504=snap_pos
effect(mmap)
fn snap_arg_step(b:int, i:int) -> int =
  let idx = bslice_get_u64_le(b, 2512) + i in
  idx >= cli_argc() ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 16887, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2448, 1) & 0) + b1) :
   (bslice_get_u64_le(b1, 2480) == 0 ?
     (let b2 = scopy_at(b1, 14224, 12672, 128) in
      ((bslice_put_u64_le_ret(b2, 2480, 1) & 0) + b2)) : b1));

effect(mmap, openat, fstat, getdents64, read, close, write)
fn snap_list_entry(b:int, _k:int) -> int =
  let stop = bslice_get_u64_le(b, 2424) in
  let pos = bslice_get_u64_le(b, 2416) in
  let n = bslice_get_u64_le(b, 2408) in
  (stop != 0 || pos >= n) ? ((bslice_put_u64_le_ret(b, 2424, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2416, pos + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
    slen_at(b, name_off, 80) == 69 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = bslice_get_u64_le(b, 2448) != 0 ?
        (let x0 = bslice_get_u64_le(b, 2496) == 0 ? out_byte(b, 44) : b in
         let z1 = bslice_put_u64_le_ret(x0, 2496, 0) in
         let x1 = (z1 & 0) + (out_byte(x0, 34)) in
         let x2 = out_bytes(x1, name_off, 64) in
         out_byte(x2, 34)) :
        (let x1 = out_bytes(b, name_off, 64) in
         out_byte(x1, 10)) in
      ((bslice_put_u64_le_ret(b1, 2488, bslice_get_u64_le(b1, 2488) + 1) & 0) + b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn snap_list_loop(b:int, _k:int) -> int =
  let n = sys_getdents64(bslice_get_u64_le(b, 2400), b + 32768, 16384) in
  n <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2408, n) + bslice_put_u64_le_ret(b, 2416, 0) + bslice_put_u64_le_ret(b, 2424, 0) in
   iterate(snap_list_entry, 512, b));

effect(mmap)
fn snap_emit_step(b:int, i:int) -> int =
  let err = bslice_get_u64_le(b, 2384) in
  err != 0 ? b :
  (let ent = 11534336 + i * 400 in
   let p = bslice_get_u64_le(b, 2504) in
   let nlen = slen_at(b, ent + 144, 256) in
   let need = nlen + 1 + 64 + 1 + 64 + 1 in
   p + need > 1048575 ? ((bslice_put_u64_le_ret(b, 2384, -1) & 0) + b) :
   (let p0 = buf_app_bytes(b, 1310720, p, ent + 144, nlen, 1048575) in
    let p1 = buf_app_u8(b, 1310720, p0, 9, 1048575) in
    let p2 = buf_app_bytes(b, 1310720, p1, ent, 64, 1048575) in
    let p3 = buf_app_u8(b, 1310720, p2, 9, 1048575) in
    let p4 = buf_app_bytes(b, 1310720, p3, ent + 72, 64, 1048575) in
    let p5 = buf_app_u8(b, 1310720, p4, 10, 1048575) in
    ((bslice_put_u64_le_ret(b, 2504, p5) & 0) + b)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_list(b:int) -> int =
  let dfd = sys_openat(-100, b + 11648, 720896, 0) in
  dfd < 0 ? (let e = emit_err(b, 17330, 11648, 17341) in (e >= 0 ? 1 : 1)) :
  (let bo = out_reset(b) in
   let b1 = bslice_get_u64_le(bo, 2448) != 0 ? out_cstr(bo, 17358) : bo in
   let z0 = bslice_put_u64_le_ret(b1, 2400, dfd) + bslice_put_u64_le_ret(b1, 2488, 0) + bslice_put_u64_le_ret(b1, 2496, 1) in
   let b2 = iterate(snap_list_loop, 64, b1) + (z0 & 0) in
   let cl = sys_close(dfd) in
   let b3 = bslice_get_u64_le(b2, 2448) != 0 ?
     (let x1 = out_cstr(b2, 16834) in
      let x2 = out_i64(x1, bslice_get_u64_le(b2, 2488)) in
      out_cstr(x2, 16845)) : b2 in
   let fl = out_flush(b3, 1) in 0);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_verify(b:int) -> int =
  let has_v = bslice_get_u64_le(b, 2480) in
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
     (let syms = bslice_get_u64_le(b3, 2344) in
      let bo = out_reset(b3) in
      let bo1 = bslice_get_u64_le(bo, 2448) != 0 ?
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
      let fl = out_flush(bo1, 1) in 0))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_create(b:int) -> int =
  collect_refs(b, 8192) != 0 ?
    (let e = emit_err(b, 17623, 8192, 17635) in (e >= 0 ? 1 : 1)) :
  (let b1 = sort_refs_by_name(b) in
   let cnt = bslice_get_u64_le(b1, 2176) in
   let z0 = bslice_put_u64_le_ret(b1, 2504, 0) + bslice_put_u64_le_ret(b1, 2384, 0) in
   let b2 = (z0 & 0) + ((cnt > 0) ? (iterate(snap_emit_step, cnt, b1)) : (b1)) in
   bslice_get_u64_le(b2, 2384) != 0 ?
     (let e = emit_err(b2, 17663, 8192, 17679) in (e >= 0 ? 1 : 1)) :
   (let slen = bslice_get_u64_le(b2, 2504) in
    let b3 = sha256_hex_at(b2, 1310720, slen, 14096) in
    let b4 = make_sha_file(b3, 12672, 14096, 16865) in
    let b5 = build_path4(b4, 10112, 8192, 16418, 12672, 0) in
    let ex = openat_ro_nf(b5, 10112) in
    let wr_rc = ex >= 0 ?
      (let c0 = sys_close(ex) in 0) :
      write_file_atomic(b5, 11648, 10112, 1310720, slen, 1) in
    wr_rc != 0 ?
      (let e = emit_err(b5, 17701, 10112, 16479) in (e >= 0 ? 1 : 1)) :
    (let bo = out_reset(b5) in
     let bo1 = bslice_get_u64_le(bo, 2448) != 0 ?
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
     let fl = out_flush(bo1, 1) in 0)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17764, 85) in
     2) :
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
    let z0 = bslice_put_u64_le_ret(b3, 2448, 0) + bslice_put_u64_le_ret(b3, 2480, 0) + bslice_put_u64_le_ret(b3, 2512, idx + 1) in
    let nrem = cli_argc() - (idx + 1) in
    let b4 = (z0 & 0) + ((nrem > 0) ? (iterate(snap_arg_step, nrem, b3)) : (b3)) in
    ensure_store_dirs(b4, 8192) != 0 ?
      (let e = emit_err(b4, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    (let b5 = build_path4(b4, 11648, 8192, 16418, 0, 0) in
     seq_at(b5, 8704, 17857, 16) != 0 ? cmd_snapshot_list(b5) :
     (seq_at(b5, 8704, 17862, 16) != 0 ? cmd_snapshot_verify(b5) : cmd_snapshot_create(b5)))));

// ---- cmd_gc: gc <store> [--dry-run] [--ignore-snapshots] [--json] ----
// Scalar slots: 2448=json, 2520=dry_run, 2528=ignore_snaps, 2536=parse_err
//               2544=scanned, 2552=live_found, 2560=deleted, 2568=freed_bytes, 2576=shard_dirty
effect(mmap, write)
fn gc_flag_step(b:int, i:int) -> int =
  let idx = 3 + i in
  (bslice_get_u64_le(b, 2536) != 0 || idx >= cli_argc()) ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17907, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2520, 1) & 0) + b1) :
   (seq_at(b1, 12672, 17917, 32) != 0 ? ((bslice_put_u64_le_ret(b1, 2528, 1) & 0) + b1) :
    (seq_at(b1, 12672, 16887, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2448, 1) & 0) + b1) :
     (let e = emit_err(b1, 17936, 12672, 17947) in
      ((bslice_put_u64_le_ret(e, 2536, 2) & 0) + e)))));

effect(mmap)
fn gc_pin_refs_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 2536) != 0 ? b :
  (let ent = 11534336 + i * 400 in
   live_sha_add(b, ent) < 0 ? ((bslice_put_u64_le_ret(b, 2536, 1) & 0) + b) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_inner_entry(b:int, _k:int) -> int =
  let stop2 = bslice_get_u64_le(b, 2264) in
  let pos2 = bslice_get_u64_le(b, 2248) in
  let n2 = bslice_get_u64_le(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let z1 = bslice_put_u64_le_ret(b, 2544, bslice_get_u64_le(b, 2544) + 1) in
      let b1 = (z1 & 0) + (copy_bytes(b, 14096, name_off, 64)) in
      let z2 = buf_set_byte(b1, 14096 + 64, 0) in
      live_sha_contains(b1, 14096) != 0 ?
        ((bslice_put_u64_le_ret(b1, 2552, bslice_get_u64_le(b1, 2552) + 1) & 0) + b1) :
        (let b2 = build_path4(b1, 10112, 11136, name_off, 0, 0) in
         let ofd = openat_ro_nf(b2, 10112) in
         let sz = ofd >= 0 ?
           (let s = fstat_size(b2, ofd) in let c0 = sys_close(ofd) in (s >= 0 ? s : 0)) : 0 in
         bslice_get_u64_le(b2, 2520) != 0 ?
           (let z3 = bslice_put_u64_le_ret(b2, 2560, bslice_get_u64_le(b2, 2560) + 1) + bslice_put_u64_le_ret(b2, 2568, bslice_get_u64_le(b2, 2568) + sz) in
            b2) :
           (sys_unlink(b2 + 10112) == 0 ?
             (let z4 = bslice_put_u64_le_ret(b2, 2560, bslice_get_u64_le(b2, 2560) + 1) + bslice_put_u64_le_ret(b2, 2568, bslice_get_u64_le(b2, 2568) + sz) + bslice_put_u64_le_ret(b2, 2576, 1) in
              b2) : b2))) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(bslice_get_u64_le(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2240, n2) + bslice_put_u64_le_ret(b, 2248, 0) + bslice_put_u64_le_ret(b, 2264, 0) in
   iterate(gc_inner_entry, 512, b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_outer_entry(b:int, _k:int) -> int =
  let stop1 = bslice_get_u64_le(b, 2256) in
  let pos1 = bslice_get_u64_le(b, 2224) in
  let n1 = bslice_get_u64_le(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? ((bslice_put_u64_le_ret(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = bslice_put_u64_le_ret(b1, 2232, sfd) + bslice_put_u64_le_ret(b1, 2576, 0) in
       let b2 = iterate(gc_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       bslice_get_u64_le(b2, 2576) != 0 ? fsync_dir(b2, 11136) : b2)) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(bslice_get_u64_le(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = bslice_put_u64_le_ret(b, 2216, n1) + bslice_put_u64_le_ret(b, 2224, 0) + bslice_put_u64_le_ret(b, 2256, 0) in
   iterate(gc_outer_entry, 512, b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_gc(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17987, 80) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let z0 = bslice_put_u64_le_ret(b1, 2448, 0) + bslice_put_u64_le_ret(b1, 2520, 0) + bslice_put_u64_le_ret(b1, 2528, 0) + bslice_put_u64_le_ret(b1, 2536, 0) +
            bslice_put_u64_le_ret(b1, 2184, 0) + bslice_put_u64_le_ret(b1, 2392, 0) +
            bslice_put_u64_le_ret(b1, 2544, 0) + bslice_put_u64_le_ret(b1, 2552, 0) + bslice_put_u64_le_ret(b1, 2560, 0) + bslice_put_u64_le_ret(b1, 2568, 0) in
   let nflags = cli_argc() - 3 in
   let b2 = (z0 & 0) + ((nflags > 0) ? (iterate(gc_flag_step, nflags, b1)) : (b1)) in
   bslice_get_u64_le(b2, 2536) != 0 ? bslice_get_u64_le(b2, 2536) :
   (ensure_store_dirs(b2, 8192) != 0 ?
     (let e = emit_err(b2, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    (collect_refs(b2, 8192) != 0 ?
      (let e = emit_err(b2, 17623, 8192, 17635) in (e >= 0 ? 1 : 1)) :
     (let rcnt = bslice_get_u64_le(b2, 2176) in
      let b3 = rcnt > 0 ? iterate(gc_pin_refs_step, rcnt, b2) : b2 in
      bslice_get_u64_le(b3, 2536) != 0 ?
        (let e = emit_err(b3, 18068, 8192, 18079) in (e >= 0 ? 1 : 1)) :
      ((bslice_get_u64_le(b3, 2528) == 0 && pin_all_snapshots(b3, 8192) != 0) ?
        (let e = emit_err(b3, 18100, 8192, 18111) in (e >= 0 ? 1 : 1)) :
       (let b4 = build_path4(b3, 10624, 8192, 16398, 0, 0) in
        let rfd = sys_openat(-100, b4 + 10624, 720896, 0) in
        rfd < 0 ? (let e = emit_err(b4, 18137, 10624, 17341) in (e >= 0 ? 1 : 1)) :
        (let z1 = bslice_put_u64_le_ret(b4, 2208, rfd) in
         let b5 = iterate(gc_outer_loop, 64, b4) + (z1 & 0) in
         let cl = sys_close(rfd) in
         let bo = out_reset(b5) in
         let bo1 = bslice_get_u64_le(bo, 2448) != 0 ?
           (let x1 = out_cstr(bo, 18147) in
            let x2 = out_i64(x1, bslice_get_u64_le(bo, 2552)) in
            let x3 = out_cstr(x2, 18170) in
            let x4 = out_i64(x3, bslice_get_u64_le(bo, 2184)) in
            let x5 = out_cstr(x4, 18181) in
            let x6 = out_i64(x5, bslice_get_u64_le(bo, 2392)) in
            let x7 = out_cstr(x6, 18195) in
            let x8 = out_i64(x7, bslice_get_u64_le(bo, 2544)) in
            let x9 = out_cstr(x8, 18207) in
            let x10 = out_i64(x9, bslice_get_u64_le(bo, 2560)) in
            let x11 = out_cstr(x10, 18219) in
            let x12 = out_i64(x11, bslice_get_u64_le(bo, 2568)) in
            let x13 = out_cstr(x12, 18235) in
            let x14 = out_cstr(x13, bslice_get_u64_le(bo, 2520) != 0 ? 18247 : 18252) in
            out_cstr(x14, 16845)) :
           (let x1 = out_cstr(bo, 18258) in
            let x2 = out_i64(x1, bslice_get_u64_le(bo, 2552)) in
            let x3 = out_cstr(x2, 18282) in
            let x4 = out_i64(x3, bslice_get_u64_le(bo, 2184)) in
            let x5 = out_cstr(x4, 18291) in
            let x6 = out_i64(x5, bslice_get_u64_le(bo, 2392)) in
            let x7 = out_cstr(x6, 18303) in
            let x8 = out_i64(x7, bslice_get_u64_le(bo, 2544)) in
            let x9 = out_cstr(x8, 18313) in
            let x10 = out_i64(x9, bslice_get_u64_le(bo, 2560)) in
            let x11 = out_cstr(x10, 18323) in
            let x12 = out_i64(x11, bslice_get_u64_le(bo, 2568)) in
            let x13 = out_cstr(x12, 18337) in
            let x14 = out_i64(x13, bslice_get_u64_le(bo, 2520)) in
            out_cstr(x14, 18347)) in
         let fl = out_flush(bo1, 1) in 0)))))));


// === 04_export_import.gs ===
// ---- cmd_export: export <store_dir> <bundle_file> [--have-file <path>] [--snapshot <sha>] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2472=skip_next, 2584=has_have, 2592=has_snap,
//               2600=rec_count, 2608=obj_count, 2616=obj_skipped, 2624=ref_count, 2632=snap_count, 2640=err
// Paths: 8192=store, 8704=bundle_path, 8960=have_path, 9472=snap_only
effect(mmap, write)
fn exp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (bslice_get_u64_le(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (bslice_get_u64_le(b, 2472) != 0 ? ((bslice_put_u64_le_ret(b, 2472, 0) & 0) + b) :
   (let b1 = copy_argv(b, idx, 12672) in
    (seq_at(b1, 12672, 18361, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 8960) in
       (bslice_put_u64_le_ret(b2, 2584, 1) & 0) + ((bslice_put_u64_le_ret(b2, 2472, 1) & 0) + b2)) :
    ((seq_at(b1, 12672, 18373, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       (bslice_put_u64_le_ret(b2, 2592, 1) & 0) + ((bslice_put_u64_le_ret(b2, 2472, 1) & 0) + b2)) :
     (buf_u64(b1, 12672) == 14199589018479917 ?
       ((bslice_put_u64_le_ret(b1, 2576, 1) & 0) + b1) :
     (seq_at(b1, 12672, 16887, 16) != 0 ?
       ((bslice_put_u64_le_ret(b1, 2448, 1) & 0) + b1) :
       (let e = emit_err(b1, 17936, 12672, 18384) in
        ((bslice_put_u64_le_ret(e, 2464, 2) & 0) + e)))))));


// ---- cmd_export canonical deterministic collector/sorter/emitter (GSSR0001 + GSSR0002) ----
// Arena: G_CANON_TMP=8666880 (80 B), G_CANON_PREV=8667008 (64 B), G_CANON_OBJS=8667136 (32768 * 80 B = 2621440 B, end 11288576 < 12582912)
// Entry (80 B): +0..63=sha64, +64=meta ((src<<62)|(rk<<56)|data_len), +72=pack_payload_off
//   rk: 0='O'(79), 1='R'(82), 2='S'(83)   src: 0=loose, 1=pack.gssp
// Scalar slots: 2800=canon_cnt, 2808=canon_has_prev, 2816=canon_pack_cur, 2824=canon_pack_scan_off,
//               2832=canon_gap, 2840=canon_i, 2848=canon_j, 2856=canon_stop, 2872=canon_prev_rk

effect(mmap)
fn canon_push(b:int, sha_off:int, rk:int, src:int, dlen:int, poff:int) -> int =
  let cnt = bslice_get_u64_le(b, 2800) in
  cnt >= 32768 ? ((bslice_put_u64_le_ret(b, 2640, 1) & 0) + b) :
  (let off = 8667136 + (cnt * 80) in
   let b1 = copy_bytes(b, off, sha_off, 64) in
   let meta = ((src & 1) << 62) | ((rk & 3) << 56) | (dlen & 4294967295) in
   let z = bslice_put_u64_le_ret(b1, off + 64, meta) + bslice_put_u64_le_ret(b1, off + 72, poff) + bslice_put_u64_le_ret(b1, 2800, cnt + 1) in
   b1 + (z & 0));

effect(mmap)
fn canon_be64(b:int, off:int) -> int =
  let w = buf_u64(b, off) in
  ((w & 255) << 56) | (((w >> 8) & 255) << 48) |
  (((w >> 16) & 255) << 40) | (((w >> 24) & 255) << 32) |
  (((w >> 32) & 255) << 24) | (((w >> 40) & 255) << 16) |
  (((w >> 48) & 255) << 8) | ((w >> 56) & 255);

// Returns 1 if a < b in canonical order: (rk asc, sha64 asc, src asc)
effect(mmap)
fn canon_sha_cmp(b:int, oa:int, ob:int) -> int =
  let a0 = canon_be64(b, oa) in let b0 = canon_be64(b, ob) in
  a0 != b0 ? (a0 < b0 ? -1 : 1) :
  (let a1 = canon_be64(b, oa + 8) in let b1 = canon_be64(b, ob + 8) in
   a1 != b1 ? (a1 < b1 ? -1 : 1) :
   (let a2 = canon_be64(b, oa + 16) in let b2 = canon_be64(b, ob + 16) in
    a2 != b2 ? (a2 < b2 ? -1 : 1) :
    (let a3 = canon_be64(b, oa + 24) in let b3 = canon_be64(b, ob + 24) in
     a3 != b3 ? (a3 < b3 ? -1 : 1) :
     (let a4 = canon_be64(b, oa + 32) in let b4 = canon_be64(b, ob + 32) in
      a4 != b4 ? (a4 < b4 ? -1 : 1) :
      (let a5 = canon_be64(b, oa + 40) in let b5 = canon_be64(b, ob + 40) in
       a5 != b5 ? (a5 < b5 ? -1 : 1) :
       (let a6 = canon_be64(b, oa + 48) in let b6 = canon_be64(b, ob + 48) in
        a6 != b6 ? (a6 < b6 ? -1 : 1) :
        (let a7 = canon_be64(b, oa + 56) in let b7 = canon_be64(b, ob + 56) in
         a7 != b7 ? (a7 < b7 ? -1 : 1) : 0)))))));

effect(mmap)
fn canon_less(b:int, oa:int, ob:int) -> int =
  let ma = bslice_get_u64_le(b, oa + 64) in
  let mb = bslice_get_u64_le(b, ob + 64) in
  let rka = (ma >> 56) & 3 in
  let rkb = (mb >> 56) & 3 in
  rka != rkb ? (rka < rkb ? 1 : 0) :
  (let c = canon_sha_cmp(b, oa, ob) in
   c != 0 ? (c < 0 ? 1 : 0) :
   (((ma >> 62) & 1) < ((mb >> 62) & 1) ? 1 : 0));

effect(mmap)
fn canon_inner_step(b:int, _k:int) -> int =
  bslice_get_u64_le(b, 2856) != 0 ? b :
  (let gap = bslice_get_u64_le(b, 2832) in
   let j = bslice_get_u64_le(b, 2848) in
   j < gap ? ((bslice_put_u64_le_ret(b, 2856, 1) & 0) + b) :
   (let oj = 8667136 + (j * 80) in
    let op = 8667136 + ((j - gap) * 80) in
    canon_less(b, 8666880, op) != 0 ?
      (let b1 = copy_bytes(b, oj, op, 80) in
       (bslice_put_u64_le_ret(b1, 2848, j - gap) & 0) + b1) :
      ((bslice_put_u64_le_ret(b, 2856, 1) & 0) + b)));

// Tiered tight-bound Shell sort (avoids 32768x32768 dead iterate() spins on small/medium stores)
effect(mmap)
fn canon_i_step(b:int, _k:int) -> int =
  let cnt = bslice_get_u64_le(b, 2800) in
  let i = bslice_get_u64_le(b, 2840) in
  i >= cnt ? b :
  (let gap = bslice_get_u64_le(b, 2832) in
   let oi = 8667136 + (i * 80) in
   let b1 = copy_bytes(b, 8666880, oi, 80) in
   let z = bslice_put_u64_le_ret(b1, 2848, i) + bslice_put_u64_le_ret(b1, 2856, 0) in
   let bx = b1 + (z & 0) in
   let b2 = i < (gap << 3) ? iterate(canon_inner_step, 8, bx) :
            (i < (gap << 5) ? iterate(canon_inner_step, 32, bx) :
            (i < (gap << 7) ? iterate(canon_inner_step, 128, bx) :
            (i < (gap << 9) ? iterate(canon_inner_step, 512, bx) :
             iterate(canon_inner_step, 32768, bx)))) in
   let jend = bslice_get_u64_le(b2, 2848) in
   let b3 = copy_bytes(b2, 8667136 + (jend * 80), 8666880, 80) in
   (bslice_put_u64_le_ret(b3, 2840, i + 1) & 0) + b3);

effect(mmap)
fn canon_gap_step(b:int, _k:int) -> int =
  let gap = bslice_get_u64_le(b, 2832) in
  gap <= 0 ? b :
  (let cnt = bslice_get_u64_le(b, 2800) in
   let z = bslice_put_u64_le_ret(b, 2840, gap) in
   let bx = b + (z & 0) in
   let b1 = cnt <= 256 ? iterate(canon_i_step, 256, bx) :
            (cnt <= 1024 ? iterate(canon_i_step, 1024, bx) :
            (cnt <= 4096 ? iterate(canon_i_step, 4096, bx) :
             iterate(canon_i_step, 32768, bx))) in
   (bslice_put_u64_le_ret(b1, 2832, gap >> 1) & 0) + b1);

effect(mmap)
fn canon_sort(b:int) -> int =
  let cnt = bslice_get_u64_le(b, 2800) in
  cnt <= 1 ? b :
  (let z = bslice_put_u64_le_ret(b, 2832, cnt >> 1) in
   let bx = b + (z & 0) in
   cnt <= 256 ? iterate(canon_gap_step, 9, bx) :
   (cnt <= 4096 ? iterate(canon_gap_step, 13, bx) :
    iterate(canon_gap_step, 16, bx)));

effect(mmap, read)
fn exp_pack_skip_step(b:int, _k:int) -> int =
  let rem = bslice_get_u64_le(b, 2696) in
  (rem <= 0 || bslice_get_u64_le(b, 2688) != 0) ? b :
  (let chunk = rem > 1048576 ? 1048576 : rem in
   let got = sys_read(bslice_get_u64_le(b, 2680), b + 262144, chunk) in
   got <= 0 ? ((bslice_put_u64_le_ret(b, 2688, 1) & 0) + b) :
   ((bslice_put_u64_le_ret(b, 2696, rem - got) & 0) + b));

// Collect ALL valid 'O'(79), 'R'(82), 'S'(83) records from pack.gssp
effect(mmap, read)
fn exp_pack_obj_step(b:int, _i:int) -> int =
  (bslice_get_u64_le(b, 2688) != 0 || bslice_get_u64_le(b, 2640) != 0) ? b :
  (let pfd = bslice_get_u64_le(b, 2680) in
   let scan_off = bslice_get_u64_le(b, 2824) in
   let h = read_all(b, pfd, 14032, 12) in
   h < 12 ? ((bslice_put_u64_le_ret(b, 2688, 1) & 0) + b) :
   (let rtype = buf_byte(b, 14032) in
    let id_len = bslice_get_u32_le(b, 14032 + 4) in
    let data_len = bslice_get_u32_le(b, 14032 + 8) in
    id_len != 64 ? ((bslice_put_u64_le_ret(b, 2688, 1) & 0) + b) :
    (let ig = read_all(b, pfd, 14096, 64) in
     ig < 64 ? ((bslice_put_u64_le_ret(b, 2688, 1) & 0) + b) :
     (let z0 = buf_set_byte(b, 14096 + 64, 0) in
      let b0 = b + (z0 & 0) in
      let rk = rtype == 79 ? 0 : (rtype == 82 ? 1 : (rtype == 83 ? 2 : -1)) in
      let keep = (rk >= 0 && is_hex64_at(b0, 14096, 64) != 0 && data_len <= 1048576) ?
        ((rk == 2 && bslice_get_u64_le(b0, 2592) != 0) ?
          (memeq_at(b0, 14096, 9472, 64) != 0 ? 1 : 0) : 1) : 0 in
      let b1 = keep != 0 ? canon_push(b0, 14096, rk, 1, data_len, scan_off + 76) : b0 in
      let zs = bslice_put_u64_le_ret(b1, 2696, data_len + 32) + bslice_put_u64_le_ret(b1, 2824, scan_off + 76 + data_len + 32) in
      iterate(exp_pack_skip_step, 1024, b1 + (zs & 0))))));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = bslice_get_u64_le(b, 2264) in
  let pos2 = bslice_get_u64_le(b, 2248) in
  let n2 = bslice_get_u64_le(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || bslice_get_u64_le(b, 2640) != 0) ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     canon_push(b + (z0 & 0), name_off, 0, 0, 0, 0) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_loop(b:int, _k:int) -> int =
  (bslice_get_u64_le(b, 2640) != 0 || bslice_get_u64_le(b, 2720) != 0) ? b :
  (let n2 = sys_getdents64(bslice_get_u64_le(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((bslice_put_u64_le_ret(b, 2720, 1) & 0) + b) :
   (let z = bslice_put_u64_le_ret(b, 2240, n2) + bslice_put_u64_le_ret(b, 2248, 0) + bslice_put_u64_le_ret(b, 2264, 0) in
    iterate(exp_obj_inner_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_entry(b:int, _k:int) -> int =
  let stop1 = bslice_get_u64_le(b, 2256) in
  let pos1 = bslice_get_u64_le(b, 2224) in
  let n1 = bslice_get_u64_le(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || bslice_get_u64_le(b, 2640) != 0) ? ((bslice_put_u64_le_ret(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = bslice_put_u64_le_ret(b1, 2232, sfd) + bslice_put_u64_le_ret(b1, 2720, 0) in
       let b2 = iterate(exp_obj_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_loop(b:int, _k:int) -> int =
  (bslice_get_u64_le(b, 2640) != 0 || bslice_get_u64_le(b, 2728) != 0) ? b :
  (let n1 = sys_getdents64(bslice_get_u64_le(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? ((bslice_put_u64_le_ret(b, 2728, 1) & 0) + b) :
   (let z = bslice_put_u64_le_ret(b, 2216, n1) + bslice_put_u64_le_ret(b, 2224, 0) + bslice_put_u64_le_ret(b, 2256, 0) in
    iterate(exp_obj_outer_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_entry(b:int, _k:int) -> int =
  let stop2 = bslice_get_u64_le(b, 2264) in
  let pos2 = bslice_get_u64_le(b, 2248) in
  let n2 = bslice_get_u64_le(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || bslice_get_u64_le(b, 2640) != 0) ? ((bslice_put_u64_le_ret(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     canon_push(b + (z0 & 0), name_off, 1, 0, 0, 0) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_loop(b:int, _k:int) -> int =
  (bslice_get_u64_le(b, 2640) != 0 || bslice_get_u64_le(b, 2720) != 0) ? b :
  (let n2 = sys_getdents64(bslice_get_u64_le(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((bslice_put_u64_le_ret(b, 2720, 1) & 0) + b) :
   (let z = bslice_put_u64_le_ret(b, 2240, n2) + bslice_put_u64_le_ret(b, 2248, 0) + bslice_put_u64_le_ret(b, 2264, 0) in
    iterate(exp_ref_inner_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_entry(b:int, _k:int) -> int =
  let stop1 = bslice_get_u64_le(b, 2256) in
  let pos1 = bslice_get_u64_le(b, 2224) in
  let n1 = bslice_get_u64_le(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || bslice_get_u64_le(b, 2640) != 0) ? ((bslice_put_u64_le_ret(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = bslice_put_u64_le_ret(b1, 2232, sfd) + bslice_put_u64_le_ret(b1, 2720, 0) in
       let b2 = iterate(exp_ref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_loop(b:int, _k:int) -> int =
  (bslice_get_u64_le(b, 2640) != 0 || bslice_get_u64_le(b, 2728) != 0) ? b :
  (let n1 = sys_getdents64(bslice_get_u64_le(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? ((bslice_put_u64_le_ret(b, 2728, 1) & 0) + b) :
   (let z = bslice_put_u64_le_ret(b, 2216, n1) + bslice_put_u64_le_ret(b, 2224, 0) + bslice_put_u64_le_ret(b, 2256, 0) in
    iterate(exp_ref_outer_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_entry(b:int, _k:int) -> int =
  let stop = bslice_get_u64_le(b, 2424) in
  let pos = bslice_get_u64_le(b, 2416) in
  let n = bslice_get_u64_le(b, 2408) in
  (stop != 0 || pos >= n || bslice_get_u64_le(b, 2640) != 0) ? ((bslice_put_u64_le_ret(b, 2424, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = bslice_put_u64_le_ret(b, 2416, pos + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
    slen_at(b, name_off, 80) == 69 && is_hex64_at(b, name_off, 64) != 0) ?
     canon_push(b + (z0 & 0), name_off, 2, 0, 0, 0) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_loop(b:int, _k:int) -> int =
  (bslice_get_u64_le(b, 2640) != 0 || bslice_get_u64_le(b, 2736) != 0) ? b :
  (let n = sys_getdents64(bslice_get_u64_le(b, 2400), b + 32768, 16384) in
   n <= 0 ? ((bslice_put_u64_le_ret(b, 2736, 1) & 0) + b) :
   (let z = bslice_put_u64_le_ret(b, 2408, n) + bslice_put_u64_le_ret(b, 2416, 0) + bslice_put_u64_le_ret(b, 2424, 0) in
    iterate(exp_snap_entry, 512, b)));

// Helper: ensure pack.gssp fd (slot 2680) is positioned at poff
effect(mmap, openat, read, close)
fn canon_seek_pack(b:int, poff:int) -> int =
  let pfd0 = bslice_get_u64_le(b, 2680) in
  let cur0 = bslice_get_u64_le(b, 2816) in
  let b1 = (pfd0 >= 0 && poff < cur0) ?
    (let c = sys_close(pfd0) in (bslice_put_u64_le_ret(b, 2680, -1) & 0) + (c & 0) + b) : b in
  let pfd1 = bslice_get_u64_le(b1, 2680) in
  let b2 = pfd1 < 0 ?
    (let pp0 = buf_app_cstr(b1, 10112, 0, 8192, 480) in
     let pp1 = buf_app_u8(b1, 10112, pp0, 47, 480) in
     let zw0 = buf_set_u64(b1, 10112 + pp1, 8319106385751269744) in
     let zw1 = buf_set_u64(b1, 10112 + pp1 + 8, 112) in
     let nfd = openat_ro_nf(b1 + ((zw0 + zw1) & 0), 10112) in
     nfd < 0 ? ((bslice_put_u64_le_ret(b1, 2640, 1) & 0) + b1) :
     (let h = read_all(b1, nfd, 14032, 16) in
      h < 16 ? (let c = sys_close(nfd) in (bslice_put_u64_le_ret(b1, 2640, 1) & 0) + (c & 0) + b1) :
      ((bslice_put_u64_le_ret(b1, 2680, nfd) & 0) + (bslice_put_u64_le_ret(b1, 2816, 16) & 0) + b1))) : b1 in
  bslice_get_u64_le(b2, 2640) != 0 ? b2 :
  (let cur = bslice_get_u64_le(b2, 2816) in
   let diff = poff - cur in
   diff <= 0 ? b2 :
   (let zs = bslice_put_u64_le_ret(b2, 2696, diff) + bslice_put_u64_le_ret(b2, 2688, 0) in
    let b3 = iterate(exp_pack_skip_step, 4096, b2 + (zs & 0)) in
    (bslice_get_u64_le(b3, 2688) != 0 || bslice_get_u64_le(b3, 2696) != 0) ? ((bslice_put_u64_le_ret(b3, 2640, 1) & 0) + b3) :
    ((bslice_put_u64_le_ret(b3, 2816, poff) & 0) + b3)));

effect(mmap, openat, fstat, read, write, close)
fn canon_emit_step(b:int, i:int) -> int =
  (i >= bslice_get_u64_le(b, 2800) || bslice_get_u64_le(b, 2640) != 0) ? b :
  (let off = 8667136 + (i * 80) in
   let meta = bslice_get_u64_le(b, off + 64) in
   let src = (meta >> 62) & 1 in
   let rk = (meta >> 56) & 3 in
   let pdlen = meta & 4294967295 in
   let poff = bslice_get_u64_le(b, off + 72) in
   let b0 = copy_bytes(b, 14096, off, 64) in
   let z0 = buf_set_byte(b0, 14096 + 64, 0) in
   let b1 = b0 + (z0 & 0) in
   let is_dup = (bslice_get_u64_le(b1, 2808) != 0 && bslice_get_u64_le(b1, 2872) == rk && memeq_at(b1, 8667008, 14096, 64) != 0) ? 1 : 0 in
   is_dup != 0 ? b1 :
   (let b2 = copy_bytes(b1, 8667008, 14096, 64) in
    let zm = bslice_put_u64_le_ret(b2, 2808, 1) + bslice_put_u64_le_ret(b2, 2872, rk) in
    let b3 = b2 + (zm & 0) in
    (rk == 0 && live_sha_contains(b3, 14096) != 0) ?
      ((bslice_put_u64_le_ret(b3, 2616, bslice_get_u64_le(b3, 2616) + 1) & 0) + b3) :
    (let rtype = rk == 0 ? 79 : (rk == 1 ? 82 : 83) in
     let dst_off = rk == 1 ? 14352 : 262144 in
     let cap = rk == 1 ? 1024 : 1048576 in
     let bp = src == 1 ? canon_seek_pack(b3, poff) : b3 in
     bslice_get_u64_le(bp, 2640) != 0 ? bp :
     (let dlen = src == 1 ?
        (let pfd = bslice_get_u64_le(bp, 2680) in
         let dg = pdlen > 0 ? read_all(bp, pfd, dst_off, pdlen) : 0 in
         dg < pdlen ? -1 :
         (let zc = bslice_put_u64_le_ret(bp, 2816, poff + pdlen) in (zc & 0) + pdlen)) :
        (rk == 0 ?
           (let bx = make_shard2(bp, 13696, 14096) in
            let by = make_sha_file(bx, 12672, 14096, 16600) in
            let bz = build_path4(by, 10112, 8192, 16398, 13696, 12672) in
            read_small_file(bz, 10112, dst_off, cap)) :
         (rk == 1 ?
           (let bx = make_shard2(bp, 13696, 14096) in
            let by = make_sha_file(bx, 12672, 14096, 16551) in
            let bz = build_path4(by, 10112, 8192, 16406, 13696, 12672) in
            read_small_file(bz, 10112, dst_off, cap)) :
           (let by = make_sha_file(bp, 12672, 14096, 16865) in
            let bz = build_path4(by, 10112, 8192, 16418, 12672, 0) in
            read_small_file(bz, 10112, dst_off, cap)))) in
      dlen < 0 ?
        (let e = emit_err(bp, rk == 0 ? 18418 : (rk == 1 ? 18491 : 18502), 10112, 18429) in
         ((bslice_put_u64_le_ret(e, 2640, 1) & 0) + e)) :
      (bundle_append_rec(bp, rtype, 14096, 64, dst_off, dlen) != 0 ?
        (let e = emit_err(bp, 18451, 8704, 18465) in
         ((bslice_put_u64_le_ret(e, 2640, 1) & 0) + e)) :
        (let cslot = rk == 0 ? 2608 : (rk == 1 ? 2624 : 2632) in
         let zc = bslice_put_u64_le_ret(bp, cslot, bslice_get_u64_le(bp, cslot) + 1) + bslice_put_u64_le_ret(bp, 2600, bslice_get_u64_le(bp, 2600) + 1) in
         bp + (zc & 0)))))));

// Streaming GSSR0002 export finalizer (>4 MiB, no 4 MiB RAM cap)
effect(mmap, read, write)
fn exp_v2_fin_step(b:int, _k:int) -> int =
  let rem = buf_u64(b, 2648) in
  (rem <= 0 || buf_u64(b, 2640) != 0) ? b :
  (let ch = rem > 4194304 ? 4194304 : rem in
   let g = read_all(b, buf_u64(b, 2680), 2359296, ch) in
   g < ch ? ((buf_set_u64(b, 2640, 1) & 0) + b) :
   (let b1 = sha_st_blk(b, 2359296, g) in
    let wrc = write_all(b1, buf_u64(b1, 2688), 2359296, g) in
    wrc != 0 ? ((buf_set_u64(b1, 2640, 1) & 0) + b1) :
    ((buf_set_u64(b1, 2648, rem - g) & 0) + b1)));

effect(mmap, openat, read, write, unlink, rename, close)
fn exp_v2_stream_fin(b:int, rcnt:int, bpos:int) -> int =
  let bfd = bslice_get_u64_le(b, 2664) in
  let fw = bpos > 0 ? write_all(b, bfd, 2359296, bpos) : 0 in
  let cb = sys_close(bfd) in
  let blen = bslice_get_u64_le(b, 2672) + bpos in
  let p0 = buf_app_cstr(b, 12160, 0, 8704, 490) in
  let zb = buf_set_u64(b, 12160 + p0, 123615402943022) in
  let q0 = buf_app_cstr(b, 10112, 0, 8704, 490) in
  let zq = buf_set_u64(b, 10112 + q0, 1886221358) in
  (fw != 0 || blen < 48) ? (let u = sys_unlink(b + ((zb + zq) & 0) + 12160) in 1) :
  (let rfd = openat_ro_nf(b + ((zb + zq) & 0), 12160) in
   rfd < 0 ? (let u = sys_unlink(b + 12160) in 1) :
   (let wfd = sys_openat(-100, b + 10112, 577, 420) in
    wfd < 0 ? (let c = sys_close(rfd) in let u = sys_unlink(b + 12160) in 1) :
    (let bh = copy_bytes(b, 2359296, 18657, 8) in
     let zv = buf_set_byte(bh, 2359296 + 7, 50) + bslice_put_u32_le_ret(bh, 2359296 + 8, rcnt) + bslice_put_u32_le_ret(bh, 2359296 + 12, 0) in
     let g0 = read_all(bh + (zv & 0), rfd, 2359296 + 16, 48) in
     let w0 = g0 == 48 ? write_all(bh, wfd, 2359296, 64) : 1 in
     (g0 != 48 || w0 != 0) ?
       (let c1 = sys_close(rfd) in let c2 = sys_close(wfd) in
        let u1 = sys_unlink(bh + 12160) in let u2 = sys_unlink(bh + 10112) in 1) :
     (let bi = sha_ensure_k(bh) in
      let zi = buf_set_u64(bi, 256, 1779033703) + buf_set_u64(bi, 264, 3144134277) +
               buf_set_u64(bi, 272, 1013904242) + buf_set_u64(bi, 280, 2773480762) +
               buf_set_u64(bi, 288, 1359893119) + buf_set_u64(bi, 296, 2600822924) +
               buf_set_u64(bi, 304, 528734635) + buf_set_u64(bi, 312, 1541459225) +
               buf_set_u64(bi, 192, 0) in
      let b2 = sha_compress(bi + (zi & 0), 2359296) in
      let b3 = iterate(exp_v2_fin_step, 65536, b2 + ((buf_set_u64(b2, 2680, rfd) + buf_set_u64(b2, 2688, wfd) + buf_set_u64(b2, 2648, blen - 48) + buf_set_u64(b2, 2640, 0)) & 0)) in
      let c1 = sys_close(rfd) in
      buf_u64(b3, 2640) != 0 ?
        (let c2 = sys_close(wfd) in let u1 = sys_unlink(b3 + 12160) in let u2 = sys_unlink(b3 + 10112) in 1) :
      (let rem = buf_u64(b3, 192) in
       let slen = 16 + blen in
       let z1 = buf_set_byte(b3, 1024 + rem, 128) in
       let f3 = (rem < 63 ? zero_bytes(b3, 1024 + rem + 1, 63 - rem) : b3) + (z1 & 0) in
       let f4 = rem >= 56 ? zero_bytes(sha_compress(f3, 1024), 1024, 56) : f3 in
       let bits = slen << 3 in
       let be = (((bits >> 56) & 255)) | (((bits >> 48) & 255) << 8) |
                (((bits >> 40) & 255) << 16) | (((bits >> 32) & 255) << 24) |
                (((bits >> 24) & 255) << 32) | (((bits >> 16) & 255) << 40) |
                (((bits >> 8) & 255) << 48) | ((bits & 255) << 56) in
       let f5 = sha_compress(f4 + (buf_set_u64(f4, 1024 + 56, be) & 0), 1024) in
       let f6 = copy_bytes(sha_emit_raw(sha_emit_raw(sha_emit_raw(sha_emit_raw(f5, 0), 1), 2), 3), 14032, 1728, 32) in
       let f7 = hex_encode32(f6, 14032, 14096) in
       let wt = write_all(f7, wfd, 14032, 32) in
       let c2 = sys_close(wfd) in
       let u1 = sys_unlink(f7 + 12160) in
       wt != 0 ? (let u2 = sys_unlink(f7 + 10112) in 1) :
       (let rn = sys_rename(f7 + 10112, f7 + 8704) in
        rn < 0 ? (let u2 = sys_unlink(f7 + 10112) in 1) :
        ((bslice_put_u64_le_ret(f7, 2672, slen + 32) & 0) + 0)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_export(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18514, 109) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = bslice_put_u64_le_ret(b2, 2448, 0) + bslice_put_u64_le_ret(b2, 2464, 0) + bslice_put_u64_le_ret(b2, 2472, 0) +
            bslice_put_u64_le_ret(b2, 2576, 0) + bslice_put_u64_le_ret(b2, 2584, 0) + bslice_put_u64_le_ret(b2, 2592, 0) +
            bslice_put_u64_le_ret(b2, 2600, 0) + bslice_put_u64_le_ret(b2, 2608, 0) + bslice_put_u64_le_ret(b2, 2616, 0) +
            bslice_put_u64_le_ret(b2, 2624, 0) + bslice_put_u64_le_ret(b2, 2632, 0) + bslice_put_u64_le_ret(b2, 2640, 0) + bslice_put_u64_le_ret(b2, 2656, 0) + bslice_put_u64_le_ret(b2, 2664, -1) + bslice_put_u64_le_ret(b2, 2672, 0) +
            bslice_put_u64_le_ret(b2, 2184, 0) + bslice_put_u64_le_ret(b2, 2680, -1) + bslice_put_u64_le_ret(b2, 2800, 0) + bslice_put_u64_le_ret(b2, 2808, 0) + bslice_put_u64_le_ret(b2, 2816, 0) + bslice_put_u64_le_ret(b2, 2824, 16) + bslice_put_u64_le_ret(b2, 2872, -1) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(exp_flag_step, nflags, b2)) : (b2)) in
   bslice_get_u64_le(b3, 2464) != 0 ? bslice_get_u64_le(b3, 2464) :
   (ensure_store_dirs(b3, 8192) != 0 ?
     (let e = emit_err(b3, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    ((bslice_get_u64_le(b3, 2584) != 0 && load_have_file(b3, 8960) < 0) ?
      (let e = emit_err(b3, 18624, 8960, 18636) in (e >= 0 ? 1 : 1)) :
     // Init bundle header: "GSSR0001" or "GSSR0002" + 8 zero bytes at G_BUNDLE(2359296)
     (let bh = copy_bytes(b3, 2359296, 18657, 8) in
      let z_v2 = bslice_get_u64_le(bh, 2576) != 0 ? buf_set_byte(bh, 2359296 + 7, 50) : 0 in
      let bz = (z_v2 & 0) + bslice_put_u64_le_ret(bh, 2359296 + 8, 0) + bslice_put_u64_le_ret(bh, 2440, 16) in
      // Phase 1: collect ALL loose objects, refs, snapshots and pack.gssp O/R/S records
      let bo1 = (bz & 0) + (build_path4(bh, 10624, 8192, 16398, 0, 0)) in
      let rfd1 = sys_openat(-100, bo1 + 10624, 720896, 0) in
      let bo1b = rfd1 >= 0 ?
        (let zz = bslice_put_u64_le_ret(bo1, 2208, rfd1) + bslice_put_u64_le_ret(bo1, 2728, 0) in
         let bx = iterate(exp_obj_outer_loop, 64, bo1) + (zz & 0) in
         let c1 = sys_close(rfd1) in bx) : bo1 in
      let br1 = build_path4(bo1b, 10624, 8192, 16406, 0, 0) in
      let rfd2 = sys_openat(-100, br1 + 10624, 720896, 0) in
      let br2 = rfd2 >= 0 ?
        (let zz = bslice_put_u64_le_ret(br1, 2208, rfd2) + bslice_put_u64_le_ret(br1, 2728, 0) in
         let bx = iterate(exp_ref_outer_loop, 64, br1) + (zz & 0) in
         let c2 = sys_close(rfd2) in bx) : br1 in
      let bs1 = build_path4(br2, 11648, 8192, 16418, 0, 0) in
      let bs_loose = bslice_get_u64_le(bs1, 2592) != 0 ?
        (is_hex64_at(bs1, 9472, slen_at(bs1, 9472, 128)) == 0 ?
           (let e = emit_err(bs1, 17373, 9472, 17388) in
            ((bslice_put_u64_le_ret(e, 2640, 2) & 0) + e)) :
         (let bx = make_sha_file(bs1, 12672, 9472, 16865) in
          let by = build_path4(bx, 10112, 11648, 12672, 0, 0) in
          let sfd = openat_ro_nf(by, 10112) in
          sfd >= 0 ?
            (let sc = sys_close(sfd) in
             canon_push(by + (sc & 0), 9472, 2, 0, 0, 0)) : by)) :
        (let dfd = sys_openat(-100, bs1 + 11648, 720896, 0) in
         dfd >= 0 ?
           (let zz = bslice_put_u64_le_ret(bs1, 2400, dfd) + bslice_put_u64_le_ret(bs1, 2736, 0) in
            let bx = iterate(exp_snap_loop, 64, bs1) + (zz & 0) in
            let c3 = sys_close(dfd) in bx) : bs1) in
      bslice_get_u64_le(bs_loose, 2640) != 0 ? bslice_get_u64_le(bs_loose, 2640) :
      (let pp0 = buf_app_cstr(bs_loose, 10112, 0, 8192, 480) in
       let pp1 = buf_app_u8(bs_loose, 10112, pp0, 47, 480) in
       let zw0 = buf_set_u64(bs_loose, 10112 + pp1, 8319106385751269744) in
       let zw1 = buf_set_u64(bs_loose, 10112 + pp1 + 8, 112) in
       let pfd = openat_ro_nf(bs_loose + ((zw0 + zw1) & 0), 10112) in
       let b_col = pfd >= 0 ?
         (let hsz = read_all(bs_loose, pfd, 14032, 16) in
          let bx = (hsz == 16 && memeq_at(bs_loose, 14032, 18657, 7) != 0 && buf_byte(bs_loose, 14032 + 7) == 50) ?
            (let rcnt = bslice_get_u32_le(bs_loose, 14032 + 8) in
             let zp = bslice_put_u64_le_ret(bs_loose, 2680, pfd) + bslice_put_u64_le_ret(bs_loose, 2688, 0) + bslice_put_u64_le_ret(bs_loose, 2824, 16) in
             rcnt > 0 ? iterate(exp_pack_obj_step, rcnt, bs_loose + (zp & 0)) : bs_loose) : bs_loose in
          let cp = sys_close(pfd) in
          ((bslice_put_u64_le_ret(bx, 2680, -1) & 0) + (cp & 0) + bx)) : bs_loose in
       bslice_get_u64_le(b_col, 2640) != 0 ? bslice_get_u64_le(b_col, 2640) :
       // Phase 2: sort canonically (rk asc [O<R<S], sha64 asc, src asc [loose=0 < pack=1])
       (let b_srt = canon_sort(b_col) in
        // Phase 3: single-pass dedup & emit (loose wins on duplicate sha)
        let cnt = bslice_get_u64_le(b_srt, 2800) in
        let b_em = cnt > 0 ? iterate(canon_emit_step, cnt, b_srt) : b_srt in
        let epfd = bslice_get_u64_le(b_em, 2680) in
        let b_cl = epfd >= 0 ?
          (let cp = sys_close(epfd) in (bslice_put_u64_le_ret(b_em, 2680, -1) & 0) + (cp & 0) + b_em) : b_em in
        bslice_get_u64_le(b_cl, 2640) != 0 ? bslice_get_u64_le(b_cl, 2640) :
        ((bslice_get_u64_le(b_cl, 2592) != 0 && bslice_get_u64_le(b_cl, 2632) == 0) ?
          (let e = emit_err(b_cl, 17410, 9472, 17425) in (e >= 0 ? 1 : 1)) :
         (let rcnt = bslice_get_u64_le(b_cl, 2600) in
          let bpos = bslice_get_u64_le(b_cl, 2440) in
          let is_st = bslice_get_u64_le(b_cl, 2656) in
          let st_rc = is_st != 0 ? exp_v2_stream_fin(b_cl, rcnt, bpos) : 0 in
          let zw = is_st == 0 ? bslice_put_u32_le_ret(b_cl, 2359296 + 8, rcnt) : 0 in
          let bt = is_st == 0 ? ((zw & 0) + (sha256_raw_at(b_cl, 2359296, bpos, 14032))) : b_cl in
          let bt1 = is_st == 0 ? copy_bytes(bt, 2359296 + bpos, 14032, 32) : bt in
          let bt2 = is_st == 0 ? hex_encode32(bt1, 14032, 14096) : bt1 in
          let total_len = is_st == 0 ? (bpos + 32) : bslice_get_u64_le(bt2, 2672) in
          let wr_rc = is_st == 0 ? write_file_atomic(bt2, 0, 8704, 2359296, total_len, 0) : st_rc in
          wr_rc != 0 ?
            (let e = emit_err(bt2, 18666, 8704, 16479) in (e >= 0 ? 1 : 1)) :
          (let bo = out_reset(bt2) in
           let bo_f = bslice_get_u64_le(bo, 2448) != 0 ?
             (let x1 = out_cstr(bo, 18681) in
              let x2 = out_i64(x1, bslice_get_u64_le(bo, 2608)) in
              let x3 = out_cstr(x2, 18707) in
              let x4 = out_i64(x3, bslice_get_u64_le(bo, 2616)) in
              let x5 = out_cstr(x4, 18719) in
              let x6 = out_i64(x5, bslice_get_u64_le(bo, 2624)) in
              let x7 = out_cstr(x6, 18181) in
              let x8 = out_i64(x7, bslice_get_u64_le(bo, 2632)) in
              let x9 = out_cstr(x8, 17714) in
              let x10 = out_i64(x9, total_len) in
              let x11 = out_cstr(x10, 18728) in
              let x12 = out_bytes(x11, 14096, 64) in
              out_cstr(x12, 18747)) :
             (let x1 = out_cstr(bo, 18768) in
              let x2 = out_i64(x1, bslice_get_u64_le(bo, 2608)) in
              let x3 = out_cstr(x2, 18799) in
              let x4 = out_i64(x3, bslice_get_u64_le(bo, 2616)) in
              let x5 = out_cstr(x4, 18809) in
              let x6 = out_i64(x5, bslice_get_u64_le(bo, 2624)) in
              let x7 = out_cstr(x6, 18291) in
              let x8 = out_i64(x7, bslice_get_u64_le(bo, 2632)) in
              let x9 = out_cstr(x8, 17756) in
              let x10 = out_i64(x9, total_len) in
              let x11 = out_cstr(x10, 18816) in
              let x12 = out_bytes(x11, 14096, 64) in
              out_byte(x12, 10)) in
           let fl = out_flush(bo_f, 1) in 0)))))))));

// ---- cmd_import: import <store_dir> <bundle_file> [--dry-run] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2520=dry_run, 2648=payload_len, 2656=rec_count,
//               2664=bp, 2672=ierr, 2680=obj_new, 2688=obj_dup, 2696=snap_new, 2704=ref_swapped, 2712=phase
effect(mmap, write)
fn imp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (bslice_get_u64_le(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17907, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2520, 1) & 0) + b1) :
   (seq_at(b1, 12672, 16887, 16) != 0 ? ((bslice_put_u64_le_ret(b1, 2448, 1) & 0) + b1) :
    (let e = emit_err(b1, 17936, 12672, 18825) in
     ((bslice_put_u64_le_ret(e, 2464, 2) & 0) + e))));

effect(mmap, write)
fn imp_val_step(b:int, _i:int) -> int =
  buf_u64(b, 2672) != 0 ? b :
  (let p = buf_u64(b, 2664) in
   let plen = buf_u64(b, 2648) in
   p + 12 > plen ?
     (let e = emit_err(b, 18846, 8704, 18863) in
      ((buf_set_u64(e, 2672, 3) & 0) + e)) :
   (let base = 2359296 + p in
    let rtype = buf_byte(b, base) in
    let id_len = bslice_get_u32_le(b, base + 4) in
    let data_len = bslice_get_u32_le(b, base + 8) in
    let p2 = p + 12 in
    (id_len != 64 || p2 + id_len + data_len + 32 > plen) ?
      (let e = emit_err(b, 18846, 8704, 18884) in
       ((buf_set_u64(e, 2672, 3) & 0) + e)) :
    (let id_off = 2359296 + p2 in
     is_hex64_at(b, id_off, 64) == 0 ?
       (let e = emit_err(b, 18846, 8704, 18906) in
        ((buf_set_u64(e, 2672, 3) & 0) + e)) :
     ((rtype != 79 && rtype != 82 && rtype != 83) ?
       (let e = emit_err(b, 18846, 8704, 18967) in
        ((buf_set_u64(e, 2672, 3) & 0) + e)) :
       ((buf_set_u64(b, 2664, p2 + id_len + data_len + 32) & 0) + b)))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn imp_apply_step(b:int, _i:int) -> int =
  buf_u64(b, 2672) != 0 ? b :
  (let p = buf_u64(b, 2664) in
   let base = 2359296 + p in
   let rtype = buf_byte(b, base) in
   let id_len = bslice_get_u32_le(b, base + 4) in
   let data_len = bslice_get_u32_le(b, base + 8) in
   let p2 = p + 12 in
   let zadv = buf_set_u64(b, 2664, p2 + id_len + data_len + 32) in
   let b0 = b + (zadv & 0) in
   let phase = buf_u64(b0, 2712) in
   let dry = buf_u64(b0, 2520) in
   (phase == 0 && rtype == 79) ?
     (dry != 0 ? ((buf_set_u64(b0, 2680, buf_u64(b0, 2680) + 1) & 0) + b0) :
      (let id_off = 2359296 + p2 in
       let data_off = id_off + id_len in
       let blen = bslice_get_u64_le(b0, 8524304) in
       let s0 = buf_byte(b0, id_off) in
       let s1 = buf_byte(b0, id_off + 1) in
       let slot = 8520200 + (shard_idx(b0, id_off) << 3) in
       let zhdr = buf_set_byte(b0, 10112 + blen, s0) + buf_set_byte(b0, 10112 + blen + 1, s1) in
       let mkrc = bslice_get_u64_le(b0, slot) != 0 ? 0 :
         (let z0 = buf_set_byte(b0, 10112 + blen + 2, 0) + (zhdr & 0) in
          let m = mkdir_ok(b0 + (z0 & 0), 10112) in
          m == 0 ? (bslice_put_u64_le_ret(b0, slot, 1) & 0) : -1) in
       mkrc != 0 ?
         (let e = emit_err(b0, 16465, 10112, 18987) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
       (let z1 = buf_set_byte(b0, 10112 + blen + 2, 47) + (zhdr & 0) in
        let z2 = buf_copy(b0 + 10112 + blen + 3, b0 + id_off, 64) in
        let z3 = buf_app_cstr(b0, 10112, blen + 67, 16600, 510) in
        let wrc = write_obj_excl(b0 + ((z1 + z2 + z3) & 0), 10112, data_off, data_len) in
        wrc == 1 ? ((buf_set_u64(b0, 2688, buf_u64(b0, 2688) + 1) & 0) + b0) :
        (wrc < 0 ?
          (let e = emit_err(b0, 16605, 10112, 16479) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
          ((buf_set_u64(b0, 2680, buf_u64(b0, 2680) + 1) & 0) + b0))))) :
   ((phase == 0 && rtype == 83) ?
     (dry != 0 ? ((buf_set_u64(b0, 2696, buf_u64(b0, 2696) + 1) & 0) + b0) :
      (let id_off = 2359296 + p2 in
       let data_off = id_off + id_len in
       let b1 = build_path4(b0, 11648, 8192, 16418, 0, 0) in
       let b2 = make_sha_file(b1, 12672, id_off, 16865) in
       let b3 = build_path4(b2, 10624, 11648, 12672, 0, 0) in
       let wrc = write_obj_excl(b3, 10624, data_off, data_len) in
       wrc == 1 ? b3 :
       (wrc < 0 ?
         (let e = emit_err(b3, 17701, 10624, 16479) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
         ((buf_set_u64(b3, 2696, buf_u64(b3, 2696) + 1) & 0) + b3)))) :
   ((phase == 1 && rtype == 82) ?
     (dry != 0 ? ((buf_set_u64(b0, 2704, buf_u64(b0, 2704) + 1) & 0) + b0) :
      (let id_off = 2359296 + p2 in
       let data_off = id_off + id_len in
       let blen = bslice_get_u64_le(b0, 8524312) in
       let s0 = buf_byte(b0, id_off) in
       let s1 = buf_byte(b0, id_off + 1) in
       let slot = 8522248 + (shard_idx(b0, id_off) << 3) in
       let zhdr = buf_set_byte(b0, 11136 + blen, s0) + buf_set_byte(b0, 11136 + blen + 1, s1) in
       let mkrc = bslice_get_u64_le(b0, slot) != 0 ? 0 :
         (let z0 = buf_set_byte(b0, 11136 + blen + 2, 0) + (zhdr & 0) in
          let m = mkdir_ok(b0 + (z0 & 0), 11136) in
          m == 0 ? (bslice_put_u64_le_ret(b0, slot, 1) & 0) : -1) in
       mkrc != 0 ?
         (let e = emit_err(b0, 16465, 11136, 18987) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
       (let z1 = buf_set_byte(b0, 11136 + blen + 2, 47) + (zhdr & 0) in
        let z2 = buf_copy(b0 + 11136 + blen + 3, b0 + id_off, 64) in
        let flen = buf_app_cstr(b0, 11136, blen + 67, 16551, 510) in
        write_file_atomic_len(b0 + ((z1 + z2) & 0), 11136, flen, data_off, data_len) != 0 ?
         (let e = emit_err(b0, 16617, 11136, 16479) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
         ((buf_set_u64(b0, 2704, buf_u64(b0, 2704) + 1) & 0) + b0)))) : b0)));

effect(mmap)
fn imp_v2_count_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 2664) in
  let base = 2359296 + p in
  let rtype = buf_byte(b, base) in
  let id_len = bslice_get_u32_le(b, base + 4) in
  let data_len = bslice_get_u32_le(b, base + 8) in
  let z0 = buf_set_u64(b, 2664, p + 12 + id_len + data_len + 32) in
  let slot = rtype == 79 ? 2680 : (rtype == 83 ? 2696 : (rtype == 82 ? 2704 : 0)) in
  let z1 = slot != 0 ? buf_set_u64(b, slot, buf_u64(b, slot) + 1) : 0 in
  ((z0 + z1) & 0) + b;

effect(mmap,read,write)
fn imp_v2_st_step(b:int,_k:int)->int=
let rem=buf_u64(b,2648) in
(rem<=0||buf_u64(b,2656)!=0)?b:
(let ch=rem>4194304?4194304:rem in
let md=buf_u64(b,2672) in
let g=read_all(b,buf_u64(b,2640),2359296,ch) in
g<ch?((buf_set_u64(b,2656,3)&0)+b):
(md!=0?((buf_set_u64(b,2648,rem-g)&0)+b):
(let b1=sha_st_blk(b,2359296,g) in
let w=buf_u64(b1,2712)==0?write_all(b1,buf_u64(b1,2664),2359296,g):0 in
w!=0?((buf_set_u64(b1,2656,1)&0)+b1):((buf_set_u64(b1,2648,rem-g)&0)+b1))));
effect(mmap,read,write)
fn imp_v2_st_val(b:int,_i:int)->int=
buf_u64(b,2656)!=0?b:
(let fd=buf_u64(b,2640) in
read_all(b,fd,2359296,12)<12?((buf_set_u64(b,2656,3)&0)+b):
(let rt=buf_byte(b,2359296) in let dl=bslice_get_u32_le(b, 2359296+8) in
(bslice_get_u32_le(b, 2359296+4)!=64||(rt!=79&&rt!=82&&rt!=83))?((buf_set_u64(b,2656,3)&0)+b):
((read_all(b,fd,2359296+16,64)<64||is_hex64_at(b,2359296+16,64)==0)?((buf_set_u64(b,2656,3)&0)+b):
(let sl=rt==79?2680:(rt==83?2696:2704) in
iterate(imp_v2_st_step,1024,b+((buf_set_u64(b,sl,buf_u64(b,sl)+1)+buf_set_u64(b,2648,dl+32)+buf_set_u64(b,2672,1))&0))))));
effect(mmap,openat,fstat,getdents64,fsync,mkdir,unlink,rename,getpid,read,write,close)
fn imp_v2_stream(b:int,fsz:int)->int=
let fd=openat_ro_nf(b,8704) in
fd<0?1:
(let h=read_all(b,fd,2359296,64) in
(h<64||memeq_at(b,2359296,18657,7)==0||buf_byte(b,2359296+7)!=50)?(let c=sys_close(fd) in 3):
(let rc=bslice_get_u32_le(b, 2359296+8) in let dry=bslice_get_u64_le(b, 2520) in
(dry==0&&ensure_store_dirs(b,8192)!=0)?(let c=sys_close(fd) in 1):
(let p1=buf_app_u8(b,10112,buf_app_cstr(b,10112,0,8192,470),47,470) in
let q1=buf_app_u8(b,11136,buf_app_cstr(b,11136,0,8192,470),47,470) in
let z=buf_set_u64(b,10112+p1,8319106385751269744)+buf_set_u64(b,10112+p1+8,112)+buf_set_u64(b,11136+q1,8319106385751269744)+buf_set_u64(b,11136+q1+8,482872667760) in
let tfd=dry==0?sys_openat(-100,b+(z&0)+11136,577,420):0 in
(dry==0&&tfd<0)?(let c=sys_close(fd) in 1):
(let w0=dry==0?write_all(b,tfd,2359296,64):0 in
let bi=sha_ensure_k(b) in
let zi=buf_set_u64(bi,256,1779033703)+buf_set_u64(bi,264,3144134277)+buf_set_u64(bi,272,1013904242)+buf_set_u64(bi,280,2773480762)+buf_set_u64(bi,288,1359893119)+buf_set_u64(bi,296,2600822924)+buf_set_u64(bi,304,528734635)+buf_set_u64(bi,312,1541459225)+buf_set_u64(bi,192,0) in
let b2=sha_compress(bi+(zi&0),2359296) in
let b3=iterate(imp_v2_st_step,65536,b2+((buf_set_u64(b2,2640,fd)+buf_set_u64(b2,2664,tfd)+buf_set_u64(b2,2672,0)+buf_set_u64(b2,2712,dry)+buf_set_u64(b2,2648,fsz-96)+buf_set_u64(b2,2656,w0!=0?1:0))&0)) in
let trl=buf_u64(b3,2656)==0?read_all(b3,fd,14096,32):0 in
let c1=sys_close(fd) in let c2=dry==0?sys_close(tfd):0 in
let bad=(buf_u64(b3,2656)!=0||trl<32)?1:0 in
let b4=bad==0?(let rem=buf_u64(b3,192) in let slen=fsz-32 in let z1=buf_set_byte(b3,1024+rem,128) in let f3=(rem<63?zero_bytes(b3,1024+rem+1,63-rem):b3)+(z1&0) in let f4=rem>=56?zero_bytes(sha_compress(f3,1024),1024,56):f3 in let bits=slen<<3 in let be=(((bits>>56)&255))|(((bits>>48)&255)<<8)|(((bits>>40)&255)<<16)|(((bits>>32)&255)<<24)|(((bits>>24)&255)<<32)|(((bits>>16)&255)<<40)|(((bits>>8)&255)<<48)|((bits&255)<<56) in let f5=sha_compress(f4+(buf_set_u64(f4,1024+56,be)&0),1024) in copy_bytes(sha_emit_raw(sha_emit_raw(sha_emit_raw(sha_emit_raw(f5,0),1),2),3),14032,1728,32)):b3 in
(bad!=0||memeq_at(b4,14032,14096,32)==0)?(let u=dry==0?sys_unlink(b4+11136):0 in 3):
(let vfd=openat_ro_nf(b4,dry==0?11136:8704) in
vfd<0?(let u=dry==0?sys_unlink(b4+11136):0 in 1):
(let hv=read_all(b4,vfd,2359296,16) in
let b5=rc>0?iterate(imp_v2_st_val,rc,b4+((buf_set_u64(b4,2640,vfd)+buf_set_u64(b4,2656,hv<16?3:0))&0)):b4 in
let cv=sys_close(vfd) in
buf_u64(b5,2656)!=0?(let u=dry==0?sys_unlink(b5+11136):0 in 3):
(let rn=dry==0?sys_rename(b5+11136,b5+10112):0 in rn<0?(let u=sys_unlink(b5+11136) in 1):0)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_import(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18999, 81) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = bslice_put_u64_le_ret(b2, 2448, 0) + bslice_put_u64_le_ret(b2, 2464, 0) + bslice_put_u64_le_ret(b2, 2520, 0) +
            bslice_put_u64_le_ret(b2, 2672, 0) + bslice_put_u64_le_ret(b2, 2680, 0) + bslice_put_u64_le_ret(b2, 2688, 0) +
            bslice_put_u64_le_ret(b2, 2696, 0) + bslice_put_u64_le_ret(b2, 2704, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(imp_flag_step, nflags, b2)) : (b2)) in
   bslice_get_u64_le(b3, 2464) != 0 ? bslice_get_u64_le(b3, 2464) :
   (let total_len = read_small_file(b3, 8704, 2359296, 4194304) in
    total_len == -2 ? (let fd_sz=openat_ro_nf(b3,8704) in let fsz=fd_sz>=0?fstat_size(b3,fd_sz):-1 in let c_sz=fd_sz>=0?sys_close(fd_sz):0 in let sr=fsz<96?3:imp_v2_stream(b3+(c_sz&0),fsz) in sr!=0?(let e=emit_err(b3,18846,8704,19122) in (e>=0?sr:sr)):(let bo=out_reset(b3) in let bo1=bslice_get_u64_le(bo, 2448)!=0?out_cstr(out_cstr(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(bo,19185),bslice_get_u64_le(bo, 2680)),19215),bslice_get_u64_le(bo, 2688)),19231),bslice_get_u64_le(bo, 2704)),19248),bslice_get_u64_le(bo, 2696)),18235),bslice_get_u64_le(bo, 2520)!=0?18247:18252),16845):out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(bo,19266),bslice_get_u64_le(bo, 2680)),19301),bslice_get_u64_le(bo, 2688)),19315),bslice_get_u64_le(bo, 2704)),19330),bslice_get_u64_le(bo, 2696)),18337),bslice_get_u64_le(bo, 2520)),18347) in let fl=out_flush(bo1,1) in 0)) :
    total_len < 0 ? (let e = emit_err(b3, 19081, 8704, 19095) in (e >= 0 ? 1 : 1)) :
    ((total_len < 48 || memeq_at(b3, 2359296, 18657, 7) == 0 ||
      (buf_byte(b3, 2359296 + 7) != 49 && buf_byte(b3, 2359296 + 7) != 50)) ?
      (let e = emit_err(b3, 18846, 8704, 19122) in (e >= 0 ? 3 : 3)) :
     (let plen = total_len - 32 in
      let b4 = sha256_raw_at(b3, 2359296, plen, 14032) in
      memeq_at(b4, 14032, 2359296 + plen, 32) == 0 ?
        (let e = emit_err(b4, 18846, 8704, 19145) in (e >= 0 ? 3 : 3)) :
      (let rcnt = bslice_get_u32_le(b4, 2359296 + 8) in
       let z1 = bslice_put_u64_le_ret(b4, 2648, plen) + bslice_put_u64_le_ret(b4, 2656, rcnt) + bslice_put_u64_le_ret(b4, 2664, 16) + bslice_put_u64_le_ret(b4, 2672, 0) in
       let b5 = (z1 & 0) + ((rcnt > 0) ? (iterate(imp_val_step, rcnt, b4)) : (b4)) in
       bslice_get_u64_le(b5, 2672) != 0 ? bslice_get_u64_le(b5, 2672) :
       (bslice_get_u64_le(b5, 2664) != plen ?
         (let e = emit_err(b5, 18846, 8704, 19168) in (e >= 0 ? 3 : 3)) :
       ((bslice_get_u64_le(b5, 2520) == 0 && ensure_store_dirs(b5, 8192) != 0) ?
         (let e = emit_err(b5, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
        (buf_byte(b5, 2359296 + 7) == 50 ?
          (let zp0 = bslice_get_u64_le(b5, 2520) != 0 ? 0 :
             (let p0 = buf_app_cstr(b5, 10112, 0, 8192, 480) in
              let p1 = buf_app_u8(b5, 10112, p0, 47, 480) in
              let zw0 = buf_set_u64(b5, 10112 + p1, 8319106385751269744) in
              let zw1 = buf_set_u64(b5, 10112 + p1 + 8, 112) in
              (zw0 & 0) + (zw1 & 0) + write_file_atomic_len(b5, 10112, p1 + 9, 2359296, total_len)) in
           zp0 != 0 ?
             (let e = emit_err(b5, 16617, 10112, 16479) in (e >= 0 ? 1 : 1)) :
             (let zc = bslice_put_u64_le_ret(b5, 2664, 16) in
              let b2v = (zc & 0) + ((rcnt > 0) ? (iterate(imp_v2_count_step, rcnt, b5)) : (b5)) in
              let bo = out_reset(b2v) in
              let bo1 = bslice_get_u64_le(bo, 2448) != 0 ?
                (let x1 = out_cstr(bo, 19185) in
                 let x2 = out_i64(x1, bslice_get_u64_le(bo, 2680)) in
                 let x3 = out_cstr(x2, 19215) in
                 let x4 = out_i64(x3, bslice_get_u64_le(bo, 2688)) in
                 let x5 = out_cstr(x4, 19231) in
                 let x6 = out_i64(x5, bslice_get_u64_le(bo, 2704)) in
                 let x7 = out_cstr(x6, 19248) in
                 let x8 = out_i64(x7, bslice_get_u64_le(bo, 2696)) in
                 let x9 = out_cstr(x8, 18235) in
                 let x10 = out_cstr(x9, bslice_get_u64_le(bo, 2520) != 0 ? 18247 : 18252) in
                 out_cstr(x10, 16845)) :
                (let x1 = out_cstr(bo, 19266) in
                 let x2 = out_i64(x1, bslice_get_u64_le(bo, 2680)) in
                 let x3 = out_cstr(x2, 19301) in
                 let x4 = out_i64(x3, bslice_get_u64_le(bo, 2688)) in
                 let x5 = out_cstr(x4, 19315) in
                 let x6 = out_i64(x5, bslice_get_u64_le(bo, 2704)) in
                 let x7 = out_cstr(x6, 19330) in
                 let x8 = out_i64(x7, bslice_get_u64_le(bo, 2696)) in
                 let x9 = out_cstr(x8, 18337) in
                 let x10 = out_i64(x9, bslice_get_u64_le(bo, 2520)) in
                 out_cstr(x10, 18347)) in
              let fl = out_flush(bo1, 1) in 0)) :
        (let po0 = buf_app_cstr(b5, 10112, 0, 8192, 500) in
         let po1 = buf_app_u8(b5, 10112, po0, 47, 500) in
         let po2 = buf_app_cstr(b5, 10112, po1, 16398, 500) in
         let po3 = buf_app_u8(b5, 10112, po2, 47, 500) in
         let pr0 = buf_app_cstr(b5, 11136, 0, 8192, 500) in
         let pr1 = buf_app_u8(b5, 11136, pr0, 47, 500) in
         let pr2 = buf_app_cstr(b5, 11136, pr1, 16406, 500) in
         let pr3 = buf_app_u8(b5, 11136, pr2, 47, 500) in
         let z2 = bslice_put_u64_le_ret(b5, 8524304, po3) + bslice_put_u64_le_ret(b5, 8524312, pr3) + bslice_put_u64_le_ret(b5, 2712, 0) + bslice_put_u64_le_ret(b5, 2664, 16) in
         let b6 = (z2 & 0) + ((rcnt > 0) ? (iterate(imp_apply_step, rcnt, b5)) : (b5)) in
         bslice_get_u64_le(b6, 2672) != 0 ? bslice_get_u64_le(b6, 2672) :
         (let bs0 = bslice_get_u64_le(b6, 2520) == 0 ? fsync_dir(b6, 8192) : b6 in
          let z3 = bslice_put_u64_le_ret(bs0, 2712, 1) + bslice_put_u64_le_ret(bs0, 2664, 16) in
          let b7 = (z3 & 0) + ((rcnt > 0) ? (iterate(imp_apply_step, rcnt, bs0)) : (bs0)) in
          bslice_get_u64_le(b7, 2672) != 0 ? bslice_get_u64_le(b7, 2672) :
          (let bs1 = bslice_get_u64_le(b7, 2520) == 0 ? fsync_dir(b7, 8192) : b7 in
           let bo = out_reset(bs1) in
           let bo1 = bslice_get_u64_le(bo, 2448) != 0 ?
             (let x1 = out_cstr(bo, 19185) in
              let x2 = out_i64(x1, bslice_get_u64_le(bo, 2680)) in
              let x3 = out_cstr(x2, 19215) in
              let x4 = out_i64(x3, bslice_get_u64_le(bo, 2688)) in
              let x5 = out_cstr(x4, 19231) in
              let x6 = out_i64(x5, bslice_get_u64_le(bo, 2704)) in
              let x7 = out_cstr(x6, 19248) in
              let x8 = out_i64(x7, bslice_get_u64_le(bo, 2696)) in
              let x9 = out_cstr(x8, 18235) in
              let x10 = out_cstr(x9, bslice_get_u64_le(bo, 2520) != 0 ? 18247 : 18252) in
              out_cstr(x10, 16845)) :
             (let x1 = out_cstr(bo, 19266) in
              let x2 = out_i64(x1, bslice_get_u64_le(bo, 2680)) in
              let x3 = out_cstr(x2, 19301) in
              let x4 = out_i64(x3, bslice_get_u64_le(bo, 2688)) in
              let x5 = out_cstr(x4, 19315) in
              let x6 = out_i64(x5, bslice_get_u64_le(bo, 2704)) in
              let x7 = out_cstr(x6, 19330) in
              let x8 = out_i64(x7, bslice_get_u64_le(bo, 2696)) in
              let x9 = out_cstr(x8, 18337) in
              let x10 = out_i64(x9, bslice_get_u64_le(bo, 2520)) in
              out_cstr(x10, 18347)) in
           let fl = out_flush(bo1, 1) in 0)))))))))));


// === 05_stress_pool_a.gs ===
// ---- cmd_stress_1000: stress-1000 <store_dir> [--json] ----
// G_PIDS at 196608 (64 * 8), G_STATUS at 197120 (4 B), G_CHILD_SYM at 197184, G_CHILD_BODY at 197248
// Scalar slots: 2448=json, 2720=t0, 2728=tx_ok, 2736=base, 2744=n, 2752=race_ok, 2760=race_conflict
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_fork_step(b:int, k:int) -> int =
  let id = bslice_get_u64_le(b, 2736) + k in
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
     let ex = sys_exit(rc) in b) :
    ((bslice_put_u64_le_ret(b, 196608 + k * 8, pid) & 0) + b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_wait_step(b:int, k:int) -> int =
  let pid = bslice_get_u64_le(b, 196608 + k * 8) in
  let z0 = bslice_put_u32_le_ret(b, 197120, 1) in
  let wr = (z0 & 0) + ((pid > 0) ? (sys_wait4(pid, b + 197120, 0, 0)) : (-1)) in
  (wr > 0 && bslice_get_u32_le(b, 197120) == 0) ?
    ((bslice_put_u64_le_ret(b, 2728, bslice_get_u64_le(b, 2728) + 1) & 0) + b) : b;

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_batch_step(b:int, bi:int) -> int =
  let base = bi * 40 in
  let z0 = bslice_put_u64_le_ret(b, 2736, base) + bslice_put_u64_le_ret(b, 2744, 40) in
  let b1 = iterate(s1000_fork_step, 40, b) + (z0 & 0) in
  iterate(s1000_wait_step, 40, b1);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_race_fork_step(b:int, k:int) -> int =
  let pid = sys_fork() in
  pid == 0 ?
    (let q0 = buf_app_cstr(b, 197248, 0, 19386, 200) in
     let q1 = buf_append_i64(b, 197248, q0, k + 100) in
     let q2 = buf_app_cstr(b, 197248, q1, 19383, 250) in
     let rc = do_cas_put(b, 8192, 19426, 197248, q2, 16556, 0, 1) in
     let ex = sys_exit(rc) in b) :
    ((bslice_put_u64_le_ret(b, 196608 + k * 8, pid) & 0) + b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_race_wait_step(b:int, k:int) -> int =
  let pid = bslice_get_u64_le(b, 196608 + k * 8) in
  let z0 = bslice_put_u32_le_ret(b, 197120, -1) in
  let wr = (z0 & 0) + ((pid > 0) ? (sys_wait4(pid, b + 197120, 0, 0)) : (-1)) in
  wr <= 0 ? b :
  (let ec = (bslice_get_u32_le(b, 197120) >> 8) & 255 in
   ec == 0 ? ((bslice_put_u64_le_ret(b, 2752, bslice_get_u64_le(b, 2752) + 1) & 0) + b) :
   (ec == 3 ? ((bslice_put_u64_le_ret(b, 2760, bslice_get_u64_le(b, 2760) + 1) & 0) + b) : b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn cmd_stress_1000(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 19442, 60) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let json_m = (cli_argc() >= 4) ?
     (let bx = copy_argv(b1, 3, 12672) in seq_at(bx, 12672, 16887, 16) != 0 ? 1 : 0) : 0 in
   let z0 = bslice_put_u64_le_ret(b1, 2448, json_m) + bslice_put_u64_le_ret(b1, 2728, 0) + bslice_put_u64_le_ret(b1, 2752, 0) + bslice_put_u64_le_ret(b1, 2760, 0) in
   ensure_store_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let t0 = now_ms(b1) in
    let b2 = iterate(s1000_batch_step, 25, b1) in
    let b3 = iterate(s1000_race_fork_step, 4, b2) in
    let b4 = iterate(s1000_race_wait_step, 4, b3) in
    let elapsed = now_ms(b4) - t0 in
    let tx_ok = bslice_get_u64_le(b4, 2728) in
    let race_ok = bslice_get_u64_le(b4, 2752) in
    let race_conf = bslice_get_u64_le(b4, 2760) in
    let cas_race_pass = (race_ok == 1 && race_conf == 3) ? 1 : 0 in
    let br = build_path4(b4, 9600, 8192, 16406, 0, 0) in
    let indexed = count_suffix_files(br, 9600, 16551, 0, 0) in
    let bl = build_path4(br, 9600, 8192, 16411, 0, 0) in
    let leases_left = count_suffix_files(bl, 9600, 16506, 0, 0) in
    let pass = (tx_ok == 1000 && cas_race_pass != 0 && indexed == 1001 && leases_left == 0) ? 1 : 0 in
    let bo = out_reset(bl) in
    let bo1 = bslice_get_u64_le(bo, 2448) != 0 ?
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
    pass != 0 ? 0 : 1));

// ---- Pool initializer placeholder (injected by assemble.py) ----
effect(mmap)
fn init_pool_0(b:int)->int=let z=buf_set_byte(b,16384,71)+buf_set_byte(b,16385,83)+buf_set_byte(b,16386,95)+buf_set_byte(b,16387,69)+buf_set_byte(b,16388,82)+buf_set_byte(b,16389,82)+buf_set_byte(b,16390,124)+buf_set_byte(b,16392,46)+buf_set_byte(b,16393,116)+buf_set_byte(b,16394,109)+buf_set_byte(b,16395,112)+buf_set_byte(b,16396,46)+buf_set_byte(b,16398,111)+buf_set_byte(b,16399,98)+buf_set_byte(b,16400,106)+buf_set_byte(b,16401,101)+buf_set_byte(b,16402,99)+buf_set_byte(b,16403,116)+buf_set_byte(b,16404,115)+buf_set_byte(b,16406,114)+buf_set_byte(b,16407,101)+buf_set_byte(b,16408,102)+buf_set_byte(b,16409,115)+buf_set_byte(b,16411,108)+buf_set_byte(b,16412,101)+buf_set_byte(b,16413,97)+buf_set_byte(b,16414,115)+buf_set_byte(b,16415,101)+buf_set_byte(b,16416,115)+buf_set_u64(b,16418,8390039475830484595)+buf_set_byte(b,16426,115)+buf_set_u64(b,16428,6864983707666833221)+buf_set_byte(b,16436,73)+buf_set_byte(b,16437,78)+buf_set_byte(b,16438,73)+buf_set_byte(b,16439,84)+buf_set_u64(b,16441,8391155445555095651)+buf_set_u64(b,16449,7886477430790386287)+buf_set_byte(b,16457,105)+buf_set_byte(b,16458,115)+buf_set_byte(b,16459,115)+buf_set_byte(b,16460,105)+buf_set_byte(b,16461,111)+buf_set_byte(b,16462,110)+buf_set_byte(b,16463,115)+buf_set_byte(b,16465,69)+buf_set_byte(b,16466,95)+buf_set_byte(b,16467,83)+buf_set_byte(b,16468,72)+buf_set_byte(b,16469,65)+buf_set_byte(b,16470,82)+buf_set_byte(b,16471,68) in b+(z&0);

effect(mmap)
fn init_pool_1(b:int)->int=let z=buf_set_byte(b,16472,95)+buf_set_byte(b,16473,77)+buf_set_byte(b,16474,75)+buf_set_byte(b,16475,68)+buf_set_byte(b,16476,73)+buf_set_byte(b,16477,82)+buf_set_u64(b,16479,7594299786487228515)+buf_set_u64(b,16487,7305790156124941171)+buf_set_u64(b,16495,8243118247980720479)+buf_set_byte(b,16503,109)+buf_set_byte(b,16504,115)+buf_set_byte(b,16506,46)+buf_set_byte(b,16507,108)+buf_set_byte(b,16508,101)+buf_set_byte(b,16509,97)+buf_set_byte(b,16510,115)+buf_set_byte(b,16511,101)+buf_set_u64(b,16513,6864984746796801861)+buf_set_byte(b,16521,66)+buf_set_byte(b,16522,85)+buf_set_byte(b,16523,83)+buf_set_byte(b,16524,89)+buf_set_u64(b,16526,8751443476126918002)+buf_set_u64(b,16534,7021802722213978733)+buf_set_u64(b,16542,7957695015191409518)+buf_set_byte(b,16551,46)+buf_set_byte(b,16552,114)+buf_set_byte(b,16553,101)+buf_set_byte(b,16554,102)+buf_set_byte(b,16556,78)+buf_set_byte(b,16557,79) in b+(z&0);

effect(mmap)
fn init_pool_2(b:int)->int=let z=buf_set_byte(b,16558,78)+buf_set_byte(b,16559,69)+buf_set_u64(b,16561,5711513563617779525)+buf_set_byte(b,16569,78)+buf_set_byte(b,16570,70)+buf_set_byte(b,16571,76)+buf_set_byte(b,16572,73)+buf_set_byte(b,16573,67)+buf_set_byte(b,16574,84)+buf_set_u64(b,16576,8313473806793205106)+buf_set_u64(b,16584,7953743336242834809)+buf_set_byte(b,16592,100)+buf_set_byte(b,16593,95)+buf_set_byte(b,16594,114)+buf_set_byte(b,16595,101)+buf_set_byte(b,16596,116)+buf_set_byte(b,16597,114)+buf_set_byte(b,16598,121)+buf_set_byte(b,16600,46)+buf_set_byte(b,16601,115)+buf_set_byte(b,16602,121)+buf_set_byte(b,16603,109)+buf_set_u64(b,16605,5933315806628634437)+buf_set_byte(b,16613,73)+buf_set_byte(b,16614,84)+buf_set_byte(b,16615,69)+buf_set_u64(b,16617,6292477859782090565)+buf_set_byte(b,16625,65)+buf_set_byte(b,16626,80)+buf_set_u64(b,16628,8319683848551211643)+buf_set_u64(b,16636,5281962940799531554) in b+(z&0);

effect(mmap)
fn init_pool_3(b:int)->int=let z=buf_set_u64(b,16644,7092458523579916884)+buf_set_byte(b,16652,111)+buf_set_byte(b,16653,108)+buf_set_byte(b,16654,34)+buf_set_byte(b,16655,58)+buf_set_byte(b,16656,34)+buf_set_u64(b,16658,2483283786723372066)+buf_set_byte(b,16666,58)+buf_set_byte(b,16667,34)+buf_set_u64(b,16669,3833233334081825826)+buf_set_byte(b,16677,54)+buf_set_byte(b,16678,34)+buf_set_byte(b,16679,58)+buf_set_byte(b,16680,34)+buf_set_u64(b,16682,8313477139750071330)+buf_set_u64(b,16690,2466321362154840424)+buf_set_u64(b,16699,7453001534312426530)+buf_set_byte(b,16707,101)+buf_set_byte(b,16708,100)+buf_set_byte(b,16709,34)+buf_set_byte(b,16710,58)+buf_set_u64(b,16712,7521960708865597996)+buf_set_byte(b,16720,97)+buf_set_byte(b,16721,110)+buf_set_byte(b,16722,103)+buf_set_byte(b,16723,101)+buf_set_byte(b,16724,100)+buf_set_byte(b,16725,34)+buf_set_byte(b,16726,58)+buf_set_byte(b,16728,125)+buf_set_byte(b,16729,10) in b+(z&0);

effect(mmap)
fn init_pool_4(b:int)->int=let z=buf_set_u64(b,16731,4845120313888822087)+buf_set_u64(b,16739,8751374047290150223)+buf_set_byte(b,16747,109)+buf_set_byte(b,16748,98)+buf_set_byte(b,16749,111)+buf_set_byte(b,16750,108)+buf_set_byte(b,16751,61)+buf_set_byte(b,16753,32)+buf_set_byte(b,16754,112)+buf_set_byte(b,16755,114)+buf_set_byte(b,16756,101)+buf_set_byte(b,16757,118)+buf_set_byte(b,16758,61)+buf_set_byte(b,16760,32)+buf_set_byte(b,16761,115)+buf_set_byte(b,16762,104)+buf_set_byte(b,16763,97)+buf_set_byte(b,16764,61)+buf_set_byte(b,16766,32)+buf_set_byte(b,16767,115)+buf_set_byte(b,16768,105)+buf_set_byte(b,16769,103)+buf_set_byte(b,16770,61)+buf_set_u64(b,16772,7234302100218864416)+buf_set_byte(b,16780,61)+buf_set_u64(b,16782,7018969280698016032)+buf_set_byte(b,16790,110)+buf_set_byte(b,16791,103)+buf_set_byte(b,16792,101)+buf_set_byte(b,16793,100)+buf_set_byte(b,16794,61)+buf_set_u64(b,16796,7813572100839645819)+buf_set_byte(b,16804,34)+buf_set_byte(b,16805,58)+buf_set_byte(b,16806,34)+buf_set_u64(b,16808,4189024306008828962)+buf_set_byte(b,16816,34)+buf_set_byte(b,16818,34) in b+(z&0);

effect(mmap)
fn init_pool_5(b:int)->int=let z=buf_set_byte(b,16819,125)+buf_set_u64(b,16821,7813572100839645819)+buf_set_byte(b,16829,115)+buf_set_byte(b,16830,34)+buf_set_byte(b,16831,58)+buf_set_byte(b,16832,91)+buf_set_u64(b,16834,8389772277102816349)+buf_set_byte(b,16842,34)+buf_set_byte(b,16843,58)+buf_set_u64(b,16845,7809082816003187244)+buf_set_u64(b,16853,8462954442816447081)+buf_set_byte(b,16861,101)+buf_set_byte(b,16862,125)+buf_set_byte(b,16863,10)+buf_set_byte(b,16865,46)+buf_set_byte(b,16866,115)+buf_set_byte(b,16867,110)+buf_set_byte(b,16868,97)+buf_set_byte(b,16869,112)+buf_set_u64(b,16871,8386658464824634669)+buf_set_byte(b,16879,45)+buf_set_byte(b,16880,115)+buf_set_byte(b,16881,104)+buf_set_byte(b,16882,97)+buf_set_byte(b,16883,50)+buf_set_byte(b,16884,53)+buf_set_byte(b,16885,54)+buf_set_byte(b,16887,45)+buf_set_byte(b,16888,45)+buf_set_byte(b,16889,106)+buf_set_byte(b,16890,115)+buf_set_byte(b,16891,111)+buf_set_byte(b,16892,110)+buf_set_u64(b,16894,5927123331353567045)+buf_set_byte(b,16902,71)+buf_set_byte(b,16904,99)+buf_set_byte(b,16905,104)+buf_set_byte(b,16906,101) in b+(z&0);

effect(mmap)
fn init_pool_6(b:int)->int=let z=buf_set_u64(b,16907,7306916068950240099)+buf_set_u64(b,16916,7431003592361866069)+buf_set_u64(b,16924,8031170949534670707)+buf_set_u64(b,16932,7290891708875629938)+buf_set_u64(b,16940,4332590889271584364)+buf_set_u64(b,16948,4332531446962943091)+buf_set_u64(b,16956,2323413683418265971)+buf_set_u64(b,16964,4480373979355899452)+buf_set_u64(b,16972,7309474571167292192)+buf_set_u64(b,16980,3833233334082565219) in b+(z&0);

effect(mmap)
fn init_pool_7(b:int)->int=let z=buf_set_u64(b,16988,5655527609006301238)+buf_set_u64(b,16996,3268241539436203599)+buf_set_byte(b,17004,45)+buf_set_byte(b,17005,106)+buf_set_byte(b,17006,115)+buf_set_byte(b,17007,111)+buf_set_byte(b,17008,110)+buf_set_byte(b,17009,93)+buf_set_byte(b,17010,10)+buf_set_byte(b,17012,45)+buf_set_u64(b,17014,4703255955163930437)+buf_set_byte(b,17022,68)+buf_set_u64(b,17024,7310010072994968691)+buf_set_u64(b,17032,8245935278391256161)+buf_set_u64(b,17041,5641131625435455301)+buf_set_byte(b,17049,71)+buf_set_byte(b,17050,95)+buf_set_byte(b,17051,70)+buf_set_byte(b,17052,73)+buf_set_byte(b,17053,76)+buf_set_byte(b,17054,69)+buf_set_u64(b,17056,8026082400761374819)+buf_set_u64(b,17064,6874019606195829092)+buf_set_byte(b,17072,112) in b+(z&0);

effect(mmap)
fn init_pool_8(b:int)->int=let z=buf_set_byte(b,17073,97)+buf_set_byte(b,17074,116)+buf_set_byte(b,17075,104)+buf_set_u64(b,17077,7018402022759363430)+buf_set_byte(b,17085,105)+buf_set_byte(b,17086,108)+buf_set_byte(b,17087,101)+buf_set_byte(b,17088,100)+buf_set_u64(b,17090,5503193523749609285)+buf_set_byte(b,17098,73)+buf_set_byte(b,17099,77)+buf_set_byte(b,17100,73)+buf_set_byte(b,17101,84)+buf_set_u64(b,17103,6873176040143348077)+buf_set_byte(b,17111,115)+buf_set_byte(b,17112,121)+buf_set_byte(b,17113,109)+buf_set_byte(b,17114,98)+buf_set_byte(b,17115,111)+buf_set_byte(b,17116,108)+buf_set_u64(b,17118,7593463006615397746)+buf_set_byte(b,17126,108)+buf_set_byte(b,17127,101)+buf_set_byte(b,17128,100)+buf_set_u64(b,17130,7957628962974412077)+buf_set_byte(b,17138,108)+buf_set_byte(b,17139,121)+buf_set_u64(b,17141,7431003592361866069)+buf_set_u64(b,17149,8031170949534670707)+buf_set_byte(b,17157,114)+buf_set_byte(b,17158,101) in b+(z&0);

effect(mmap)
fn init_pool_9(b:int)->int=let z=buf_set_u64(b,17159,7380385139532063583)+buf_set_u64(b,17167,8391116640810788640)+buf_set_u64(b,17175,8751404610094461551)+buf_set_u64(b,17183,3268241407066727021)+buf_set_u64(b,17191,7813304644232835885)+buf_set_u64(b,17199,7957705966448639097)+buf_set_byte(b,17207,93)+buf_set_byte(b,17208,10)+buf_set_u64(b,17210,5712357993078480709)+buf_set_byte(b,17218,85)+buf_set_byte(b,17219,78)+buf_set_byte(b,17220,68)+buf_set_u64(b,17222,7953194692608096627)+buf_set_u64(b,17230,8391155458540270703)+buf_set_byte(b,17238,111)+buf_set_byte(b,17239,114)+buf_set_byte(b,17240,101) in b+(z&0);

effect(mmap)
fn init_pool_10(b:int)->int=let z=buf_set_byte(b,17242,34)+buf_set_byte(b,17243,125)+buf_set_byte(b,17244,10)+buf_set_u64(b,17246,5788623409525251909)+buf_set_byte(b,17254,84)+buf_set_byte(b,17255,95)+buf_set_byte(b,17256,83)+buf_set_byte(b,17257,84)+buf_set_byte(b,17258,79)+buf_set_byte(b,17259,82)+buf_set_byte(b,17260,69)+buf_set_u64(b,17262,6874584755391916397)+buf_set_u64(b,17270,7088512308756505199)+buf_set_byte(b,17278,108)+buf_set_byte(b,17279,111)+buf_set_byte(b,17280,98)+buf_set_u64(b,17282,7431003592361866069)+buf_set_u64(b,17290,8031170949534670707)+buf_set_u64(b,17298,7290891708875629938)+buf_set_u64(b,17306,7162247753406375532)+buf_set_u64(b,17314,8245937481017488244)+buf_set_byte(b,17322,101)+buf_set_byte(b,17323,95)+buf_set_byte(b,17324,100) in b+(z&0);

effect(mmap)
fn init_pool_11(b:int)->int=let z=buf_set_byte(b,17325,105)+buf_set_byte(b,17326,114)+buf_set_byte(b,17327,62)+buf_set_byte(b,17328,10)+buf_set_u64(b,17330,4926744758783795013)+buf_set_byte(b,17338,73)+buf_set_byte(b,17339,82)+buf_set_u64(b,17341,8031170889320590953)+buf_set_u64(b,17349,8391176327736026482)+buf_set_u64(b,17358,7526482966033408635)+buf_set_byte(b,17366,111)+buf_set_byte(b,17367,116)+buf_set_byte(b,17368,115)+buf_set_byte(b,17369,34)+buf_set_byte(b,17370,58)+buf_set_byte(b,17371,91)+buf_set_u64(b,17373,5643959504782647109)+buf_set_byte(b,17381,65)+buf_set_byte(b,17382,80)+buf_set_byte(b,17383,95)+buf_set_byte(b,17384,73)+buf_set_byte(b,17385,68)+buf_set_u64(b,17388,6874010810372289136)+buf_set_u64(b,17396,8313495814087324726)+buf_set_byte(b,17404,104)+buf_set_byte(b,17405,97)+buf_set_byte(b,17406,50)+buf_set_byte(b,17407,53)+buf_set_byte(b,17408,54)+buf_set_byte(b,17410,69)+buf_set_byte(b,17411,95) in b+(z&0);

effect(mmap)
fn init_pool_12(b:int)->int=let z=buf_set_u64(b,17412,6001413050211585619)+buf_set_byte(b,17420,83)+buf_set_byte(b,17421,73)+buf_set_byte(b,17422,78)+buf_set_byte(b,17423,71)+buf_set_u64(b,17425,7958809881327528035)+buf_set_u64(b,17433,7592915518612533345)+buf_set_byte(b,17441,100)+buf_set_u64(b,17443,4854687164745867077)+buf_set_byte(b,17451,79)+buf_set_byte(b,17452,82)+buf_set_byte(b,17453,82)+buf_set_byte(b,17454,85)+buf_set_byte(b,17455,80)+buf_set_byte(b,17456,84)+buf_set_u64(b,17458,8390039475830484595)+buf_set_u64(b,17466,6860729572844401503)+buf_set_u64(b,17474,7521983764435790189)+buf_set_u64(b,17483,4926744758783795013)+buf_set_byte(b,17491,65)+buf_set_byte(b,17492,78)+buf_set_byte(b,17493,71)+buf_set_byte(b,17494,76)+buf_set_byte(b,17495,73) in b+(z&0);

effect(mmap)
fn init_pool_13(b:int)->int=let z=buf_set_byte(b,17496,78)+buf_set_byte(b,17497,71)+buf_set_byte(b,17498,95)+buf_set_byte(b,17499,79)+buf_set_byte(b,17500,66)+buf_set_byte(b,17501,74)+buf_set_u64(b,17503,6874584755391916397)+buf_set_u64(b,17511,7164775599194924402)+buf_set_u64(b,17519,8025253429391615077)+buf_set_byte(b,17527,98)+buf_set_byte(b,17528,106)+buf_set_byte(b,17529,101)+buf_set_byte(b,17530,99)+buf_set_byte(b,17531,116)+buf_set_u64(b,17533,8319683848551211643)+buf_set_u64(b,17541,2462380803110353442)+buf_set_u64(b,17549,8390039475830484595)+buf_set_byte(b,17557,34)+buf_set_byte(b,17558,58)+buf_set_byte(b,17559,34)+buf_set_u64(b,17561,8026097854317734946)+buf_set_byte(b,17569,108)+buf_set_byte(b,17570,115)+buf_set_byte(b,17571,34)+buf_set_byte(b,17572,58)+buf_set_byte(b,17574,71)+buf_set_byte(b,17575,83)+buf_set_byte(b,17576,95)+buf_set_byte(b,17577,83)+buf_set_byte(b,17578,89)+buf_set_byte(b,17579,77) in b+(z&0);

effect(mmap)
fn init_pool_14(b:int)->int=let z=buf_set_u64(b,17580,5643959509363676243)+buf_set_u64(b,17588,6223785909541883969)+buf_set_u64(b,17596,5426623529645331013)+buf_set_u64(b,17604,4410771375554851616)+buf_set_u64(b,17613,8317145080380617504)+buf_set_byte(b,17621,61)+buf_set_u64(b,17623,6007611989211373381)+buf_set_byte(b,17631,67)+buf_set_byte(b,17632,65)+buf_set_byte(b,17633,78)+buf_set_u64(b,17635,8391155445555095651)+buf_set_u64(b,17643,7596844060621763183)+buf_set_u64(b,17651,7309447140321751924)+buf_set_byte(b,17659,114)+buf_set_byte(b,17660,109)+buf_set_byte(b,17661,115)+buf_set_byte(b,17663,69) in b+(z&0);

effect(mmap)
fn init_pool_15(b:int)->int=let z=buf_set_u64(b,17664,6219294408719618911)+buf_set_byte(b,17672,69)+buf_set_byte(b,17673,82)+buf_set_byte(b,17674,70)+buf_set_byte(b,17675,76)+buf_set_byte(b,17676,79)+buf_set_byte(b,17677,87)+buf_set_u64(b,17679,7310293708491157097)+buf_set_u64(b,17687,7020675722995920223)+buf_set_byte(b,17695,112)+buf_set_byte(b,17696,95)+buf_set_byte(b,17697,98)+buf_set_byte(b,17698,117)+buf_set_byte(b,17699,102)+buf_set_u64(b,17701,6295839045504425797)+buf_set_byte(b,17709,82)+buf_set_byte(b,17710,73)+buf_set_byte(b,17711,84)+buf_set_byte(b,17712,69)+buf_set_u64(b,17714,2482439370538361388)+buf_set_byte(b,17722,58)+buf_set_u64(b,17724,6076285368299115335)+buf_set_u64(b,17732,5782989516508058191)+buf_set_u64(b,17740,2327040757293074515) in b+(z&0);

effect(mmap)
fn init_pool_16(b:int)->int=let z=buf_set_byte(b,17748,115)+buf_set_byte(b,17749,104)+buf_set_byte(b,17750,97)+buf_set_byte(b,17751,50)+buf_set_byte(b,17752,53)+buf_set_byte(b,17753,54)+buf_set_byte(b,17754,61)+buf_set_byte(b,17756,32)+buf_set_byte(b,17757,98)+buf_set_byte(b,17758,121)+buf_set_byte(b,17759,116)+buf_set_byte(b,17760,101)+buf_set_byte(b,17761,115)+buf_set_byte(b,17762,61)+buf_set_u64(b,17764,7431003592361866069)+buf_set_u64(b,17772,8031170949534670707)+buf_set_u64(b,17780,7290891708875629938)+buf_set_u64(b,17788,8318255638759106156)+buf_set_u64(b,17796,7310014388213411688)+buf_set_u64(b,17804,8391166445385774177)+buf_set_u64(b,17812,6735527320786138748)+buf_set_u64(b,17820,4496125626019953696)+buf_set_byte(b,17828,32)+buf_set_byte(b,17829,91) in b+(z&0);

effect(mmap)
fn init_pool_17(b:int)->int=let z=buf_set_u64(b,17830,7018986873001438835)+buf_set_u64(b,17838,8030879302798745693)+buf_set_byte(b,17846,110)+buf_set_byte(b,17847,93)+buf_set_byte(b,17848,10)+buf_set_byte(b,17850,99)+buf_set_byte(b,17851,114)+buf_set_byte(b,17852,101)+buf_set_byte(b,17853,97)+buf_set_byte(b,17854,116)+buf_set_byte(b,17855,101)+buf_set_byte(b,17857,108)+buf_set_byte(b,17858,105)+buf_set_byte(b,17859,115)+buf_set_byte(b,17860,116)+buf_set_byte(b,17862,118)+buf_set_byte(b,17863,101)+buf_set_byte(b,17864,114)+buf_set_byte(b,17865,105)+buf_set_byte(b,17866,102)+buf_set_byte(b,17867,121)+buf_set_u64(b,17869,5927123331353567045)+buf_set_byte(b,17877,71)+buf_set_byte(b,17878,83)+buf_set_u64(b,17880,8390039475830484595)+buf_set_u64(b,17889,6874010810372289136)+buf_set_u64(b,17897,7594299760969741427)+buf_set_byte(b,17905,114)+buf_set_u64(b,17907,8462876649416043821)+buf_set_byte(b,17915,110)+buf_set_byte(b,17917,45) in b+(z&0);

effect(mmap)
fn init_pool_18(b:int)->int=let z=buf_set_u64(b,17918,3271146527273740589)+buf_set_u64(b,17926,8390039475830484595)+buf_set_byte(b,17934,115)+buf_set_u64(b,17936,5496185142009552709)+buf_set_byte(b,17944,65)+buf_set_byte(b,17945,71)+buf_set_u64(b,17947,8242762890892112757)+buf_set_u64(b,17955,3255363033680194937)+buf_set_u64(b,17963,8299401230483875689)+buf_set_u64(b,17971,8319396906064175470)+buf_set_byte(b,17979,95)+buf_set_byte(b,17980,45)+buf_set_byte(b,17981,45)+buf_set_byte(b,17982,106)+buf_set_byte(b,17983,115)+buf_set_byte(b,17984,111)+buf_set_byte(b,17985,110)+buf_set_u64(b,17987,7431003592361866069)+buf_set_byte(b,17995,115)+buf_set_byte(b,17996,95)+buf_set_byte(b,17997,115)+buf_set_byte(b,17998,121)+buf_set_byte(b,17999,109)+buf_set_byte(b,18000,115) in b+(z&0);

effect(mmap)
fn init_pool_19(b:int) -> int =

// === 05_stress_pool_b.gs ===
  let z = buf_set_byte(b, 18001, 116) + buf_set_byte(b, 18002, 111) + buf_set_byte(b, 18003, 114) + buf_set_byte(b, 18004, 101) + buf_set_byte(b, 18005, 95) + buf_set_byte(b, 18006, 99) + buf_set_byte(b, 18007, 97) + buf_set_byte(b, 18008, 115) + buf_set_byte(b, 18009, 46) + buf_set_byte(b, 18010, 101) + buf_set_byte(b, 18011, 108) + buf_set_byte(b, 18012, 102) + buf_set_byte(b, 18013, 32) + buf_set_byte(b, 18014, 103) + buf_set_byte(b, 18015, 99) + buf_set_byte(b, 18016, 32) + buf_set_byte(b, 18017, 60) + buf_set_byte(b, 18018, 115) + buf_set_byte(b, 18019, 116) + buf_set_byte(b, 18020, 111) + buf_set_byte(b, 18021, 114) + buf_set_byte(b, 18022, 101) + buf_set_byte(b, 18023, 62) + buf_set_byte(b, 18024, 32) + buf_set_byte(b, 18025, 91) + buf_set_byte(b, 18026, 45) + buf_set_byte(b, 18027, 45) + buf_set_byte(b, 18028, 100) + buf_set_byte(b, 18029, 114) + buf_set_byte(b, 18030, 121) + buf_set_byte(b, 18031, 45) + buf_set_byte(b, 18032, 114) + buf_set_byte(b, 18033, 117) + buf_set_byte(b, 18034, 110) + buf_set_byte(b, 18035, 93) + buf_set_byte(b, 18036, 32) + buf_set_byte(b, 18037, 91) + buf_set_byte(b, 18038, 45) + buf_set_byte(b, 18039, 45) + buf_set_byte(b, 18040, 105) + buf_set_byte(b, 18041, 103) + buf_set_byte(b, 18042, 110) + buf_set_byte(b, 18043, 111) + buf_set_byte(b, 18044, 114) + buf_set_byte(b, 18045, 101) + buf_set_byte(b, 18046, 45) + buf_set_byte(b, 18047, 115) + buf_set_byte(b, 18048, 110) + buf_set_byte(b, 18049, 97) + buf_set_byte(b, 18050, 112) + buf_set_byte(b, 18051, 115) + buf_set_byte(b, 18052, 104) + buf_set_byte(b, 18053, 111) + buf_set_byte(b, 18054, 116) + buf_set_byte(b, 18055, 115) + buf_set_byte(b, 18056, 93) + buf_set_byte(b, 18057, 32) + buf_set_byte(b, 18058, 91) + buf_set_byte(b, 18059, 45) + buf_set_byte(b, 18060, 45) + buf_set_byte(b, 18061, 106) + buf_set_byte(b, 18062, 115) + buf_set_byte(b, 18063, 111) + buf_set_byte(b, 18064, 110) + buf_set_byte(b, 18065, 93) + buf_set_byte(b, 18066, 10) + buf_set_byte(b, 18068, 69) + buf_set_byte(b, 18069, 95) + buf_set_byte(b, 18070, 71) + buf_set_byte(b, 18071, 67) + buf_set_byte(b, 18072, 95) + buf_set_byte(b, 18073, 76) + buf_set_byte(b, 18074, 73) + buf_set_byte(b, 18075, 77) + buf_set_byte(b, 18076, 73) + buf_set_byte(b, 18077, 84) + buf_set_byte(b, 18079, 116) + buf_set_byte(b, 18080, 111) + buf_set_byte(b, 18081, 111) + buf_set_byte(b, 18082, 95) in
  b + (z & 0);

effect(mmap)
fn init_pool_20(b:int)->int=let z=buf_set_u64(b,18083,8532470126345085293)+buf_set_u64(b,18091,8315167131774246757)+buf_set_u64(b,18100,5791435887238930245)+buf_set_byte(b,18108,73)+buf_set_byte(b,18109,78)+buf_set_u64(b,18111,6878246180635176803)+buf_set_u64(b,18119,8390039475830484595)+buf_set_u64(b,18127,7596844060622614367)+buf_set_byte(b,18135,116)+buf_set_u64(b,18137,5279449435729780549)+buf_set_byte(b,18145,82)+buf_set_u64(b,18147,8319683848551211643)+buf_set_u64(b,18155,2462380803110353442)+buf_set_byte(b,18163,108)+buf_set_byte(b,18164,105)+buf_set_byte(b,18165,118)+buf_set_byte(b,18166,101) in b+(z&0);

effect(mmap)
fn init_pool_21(b:int)->int=let z=buf_set_byte(b,18167,34)+buf_set_byte(b,18168,58)+buf_set_u64(b,18170,7234309796934984236)+buf_set_byte(b,18178,34)+buf_set_byte(b,18179,58)+buf_set_u64(b,18181,7526482966033408556)+buf_set_byte(b,18189,111)+buf_set_byte(b,18190,116)+buf_set_byte(b,18191,115)+buf_set_byte(b,18192,34)+buf_set_byte(b,18193,58)+buf_set_u64(b,18195,7308900609828266540)+buf_set_byte(b,18203,100)+buf_set_byte(b,18204,34)+buf_set_byte(b,18205,58)+buf_set_u64(b,18207,7310579611361092140)+buf_set_byte(b,18215,100)+buf_set_byte(b,18216,34)+buf_set_byte(b,18217,58)+buf_set_u64(b,18219,6873730417659617836)+buf_set_byte(b,18227,98)+buf_set_byte(b,18228,121)+buf_set_byte(b,18229,116)+buf_set_byte(b,18230,101)+buf_set_byte(b,18231,115)+buf_set_byte(b,18232,34)+buf_set_byte(b,18233,58)+buf_set_u64(b,18235,8462931624997429804)+buf_set_byte(b,18243,110)+buf_set_byte(b,18244,34)+buf_set_byte(b,18245,58)+buf_set_byte(b,18247,116)+buf_set_byte(b,18248,114)+buf_set_byte(b,18249,117)+buf_set_byte(b,18250,101)+buf_set_byte(b,18252,102)+buf_set_byte(b,18253,97)+buf_set_byte(b,18254,108) in b+(z&0);

effect(mmap)
fn init_pool_22(b:int)->int=let z=buf_set_byte(b,18255,115)+buf_set_byte(b,18256,101)+buf_set_u64(b,18258,6076285368299115335)+buf_set_u64(b,18266,5709793876395774543)+buf_set_byte(b,18274,75)+buf_set_byte(b,18275,32)+buf_set_byte(b,18276,108)+buf_set_byte(b,18277,105)+buf_set_byte(b,18278,118)+buf_set_byte(b,18279,101)+buf_set_byte(b,18280,61)+buf_set_u64(b,18282,4423772258957881376)+buf_set_u64(b,18291,8027793262296068896)+buf_set_byte(b,18299,116)+buf_set_byte(b,18300,115)+buf_set_byte(b,18301,61)+buf_set_u64(b,18303,7234309796799935264)+buf_set_byte(b,18311,61)+buf_set_u64(b,18313,7234316355399672864)+buf_set_byte(b,18321,61)+buf_set_u64(b,18323,7088494725160920608)+buf_set_byte(b,18331,121)+buf_set_byte(b,18332,116)+buf_set_byte(b,18333,101)+buf_set_byte(b,18334,115)+buf_set_byte(b,18335,61)+buf_set_byte(b,18337,32)+buf_set_byte(b,18338,100)+buf_set_byte(b,18339,114)+buf_set_byte(b,18340,121)+buf_set_byte(b,18341,95) in b+(z&0);

effect(mmap)
fn init_pool_23(b:int)->int=let z=buf_set_byte(b,18342,114)+buf_set_byte(b,18343,117)+buf_set_byte(b,18344,110)+buf_set_byte(b,18345,61)+buf_set_u64(b,18347,7596551603732445728)+buf_set_byte(b,18355,98)+buf_set_byte(b,18356,99)+buf_set_byte(b,18357,61)+buf_set_byte(b,18358,49)+buf_set_byte(b,18359,10)+buf_set_u64(b,18361,7362652524935392557)+buf_set_byte(b,18369,105)+buf_set_byte(b,18370,108)+buf_set_byte(b,18371,101)+buf_set_u64(b,18373,7526482966033411373)+buf_set_byte(b,18381,111)+buf_set_byte(b,18382,116)+buf_set_u64(b,18384,7018909692154180469)+buf_set_u64(b,18392,6874019606192547190)+buf_set_u64(b,18400,7526482966033411373)+buf_set_u64(b,18408,8030879302799029359)+buf_set_byte(b,18416,110)+buf_set_u64(b,18418,4995159709252017989)+buf_set_byte(b,18426,65) in b+(z&0);

effect(mmap)
fn init_pool_24(b:int)->int=let z=buf_set_byte(b,18427,68)+buf_set_u64(b,18429,8391155445555095651)+buf_set_u64(b,18437,7310589493980263023)+buf_set_byte(b,18445,103)+buf_set_byte(b,18446,114)+buf_set_byte(b,18447,105)+buf_set_byte(b,18448,116)+buf_set_byte(b,18449,121)+buf_set_u64(b,18451,4993441190075588421)+buf_set_byte(b,18459,95)+buf_set_byte(b,18460,70)+buf_set_byte(b,18461,85)+buf_set_byte(b,18462,76)+buf_set_byte(b,18463,76)+buf_set_u64(b,18465,7310293708491157097)+buf_set_u64(b,18473,7959376078628285791)+buf_set_u64(b,18481,7310601558543395940)+buf_set_byte(b,18489,115)+buf_set_u64(b,18491,4995159692122677061)+buf_set_byte(b,18499,65)+buf_set_byte(b,18500,68)+buf_set_u64(b,18502,5935551075314786117)+buf_set_byte(b,18510,69)+buf_set_byte(b,18511,65) in b+(z&0);

effect(mmap)
fn init_pool_25(b:int)->int=let z=buf_set_byte(b,18512,68)+buf_set_u64(b,18514,7431003592361866069)+buf_set_u64(b,18522,8031170949534670707)+buf_set_u64(b,18530,7290891708875629938)+buf_set_u64(b,18538,8245933105133676140)+buf_set_u64(b,18546,7310027691115946100)+buf_set_u64(b,18554,7078568166899147871)+buf_set_u64(b,18562,7594862710821777013)+buf_set_u64(b,18570,7506706023302718828)+buf_set_u64(b,18578,7308332182884677217)+buf_set_byte(b,18586,32)+buf_set_byte(b,18587,60)+buf_set_byte(b,18588,112)+buf_set_byte(b,18589,97)+buf_set_byte(b,18590,116)+buf_set_byte(b,18591,104)+buf_set_byte(b,18592,62) in b+(z&0);

effect(mmap)
fn init_pool_26(b:int)->int=let z=buf_set_u64(b,18593,7020675506988851293)+buf_set_u64(b,18601,8303547497421763440)+buf_set_u64(b,18609,3255358300220186984)+buf_set_byte(b,18617,106)+buf_set_byte(b,18618,115)+buf_set_byte(b,18619,111)+buf_set_byte(b,18620,110)+buf_set_byte(b,18621,93)+buf_set_byte(b,18622,10)+buf_set_u64(b,18624,5070847942207233861)+buf_set_byte(b,18632,73)+buf_set_byte(b,18633,76)+buf_set_byte(b,18634,69)+buf_set_u64(b,18636,7018964934090647651)+buf_set_u64(b,18644,6874019606195823990)+buf_set_byte(b,18652,112)+buf_set_byte(b,18653,97)+buf_set_byte(b,18654,116)+buf_set_byte(b,18655,104)+buf_set_u64(b,18657,3544385890838336327)+buf_set_u64(b,18666,4993441190075588421)+buf_set_byte(b,18674,95)+buf_set_byte(b,18675,87)+buf_set_byte(b,18676,82) in b+(z&0);

effect(mmap)
fn init_pool_27(b:int)->int=let z=buf_set_byte(b,18677,73)+buf_set_byte(b,18678,84)+buf_set_byte(b,18679,69)+buf_set_u64(b,18681,8319683848551211643)+buf_set_u64(b,18689,2462380803110353442)+buf_set_u64(b,18697,2482455789863330415)+buf_set_byte(b,18705,58)+buf_set_u64(b,18707,7309465793298899500)+buf_set_byte(b,18715,100)+buf_set_byte(b,18716,34)+buf_set_byte(b,18717,58)+buf_set_u64(b,18719,4189037487033819692)+buf_set_u64(b,18728,7308326720894018092)+buf_set_u64(b,18736,2465216336530797407)+buf_set_byte(b,18744,58)+buf_set_byte(b,18745,34)+buf_set_u64(b,18747,6876840936184359970)+buf_set_byte(b,18755,108)+buf_set_byte(b,18756,105)+buf_set_byte(b,18757,98)+buf_set_byte(b,18758,99)+buf_set_byte(b,18759,34)+buf_set_byte(b,18760,58)+buf_set_byte(b,18761,116) in b+(z&0);

effect(mmap)
fn init_pool_28(b:int)->int=let z=buf_set_byte(b,18762,114)+buf_set_byte(b,18763,117)+buf_set_byte(b,18764,101)+buf_set_byte(b,18765,125)+buf_set_byte(b,18766,10)+buf_set_u64(b,18768,6076285368299115335)+buf_set_u64(b,18776,5715164982107525711)+buf_set_u64(b,18784,7092923445955875922)+buf_set_byte(b,18792,106)+buf_set_byte(b,18793,101)+buf_set_byte(b,18794,99)+buf_set_byte(b,18795,116)+buf_set_byte(b,18796,115)+buf_set_byte(b,18797,61)+buf_set_u64(b,18799,7234312004547867424)+buf_set_byte(b,18807,61)+buf_set_byte(b,18809,32)+buf_set_byte(b,18810,114)+buf_set_byte(b,18811,101)+buf_set_byte(b,18812,102)+buf_set_byte(b,18813,115)+buf_set_byte(b,18814,61)+buf_set_u64(b,18816,4410771375554851616)+buf_set_u64(b,18825,8242762890892112757)+buf_set_u64(b,18833,3255363033680194937)+buf_set_byte(b,18841,106)+buf_set_byte(b,18842,115)+buf_set_byte(b,18843,111)+buf_set_byte(b,18844,110)+buf_set_byte(b,18846,69)+buf_set_byte(b,18847,95) in b+(z&0);

effect(mmap)
fn init_pool_29(b:int)->int=let z=buf_set_u64(b,18848,4854675117194499394)+buf_set_byte(b,18856,79)+buf_set_byte(b,18857,82)+buf_set_byte(b,18858,82)+buf_set_byte(b,18859,85)+buf_set_byte(b,18860,80)+buf_set_byte(b,18861,84)+buf_set_u64(b,18863,7310575174812004980)+buf_set_u64(b,18871,7237970023832248164)+buf_set_byte(b,18879,95)+buf_set_byte(b,18880,104)+buf_set_byte(b,18881,100)+buf_set_byte(b,18882,114)+buf_set_u64(b,18884,6873734845486755433)+buf_set_u64(b,18892,7088494781162284402)+buf_set_byte(b,18900,111)+buf_set_byte(b,18901,117)+buf_set_byte(b,18902,110)+buf_set_byte(b,18903,100)+buf_set_byte(b,18904,115)+buf_set_u64(b,18906,6879359929760509806)+buf_set_u64(b,18914,7592897939427779954)+buf_set_byte(b,18922,100)+buf_set_u64(b,18924,8313473879807059314) in b+(z&0);

effect(mmap)
fn init_pool_30(b:int)->int=let z=buf_set_u64(b,18932,7596832832869261672)+buf_set_byte(b,18940,115)+buf_set_byte(b,18941,109)+buf_set_byte(b,18942,97)+buf_set_byte(b,18943,116)+buf_set_byte(b,18944,99)+buf_set_byte(b,18945,104)+buf_set_u64(b,18947,6878243912925736803)+buf_set_u64(b,18955,7020394290784199785)+buf_set_byte(b,18963,116)+buf_set_byte(b,18964,99)+buf_set_byte(b,18965,104)+buf_set_u64(b,18967,6876565001518935669)+buf_set_u64(b,18975,8385531473844987250)+buf_set_byte(b,18983,121)+buf_set_byte(b,18984,112)+buf_set_byte(b,18985,101)+buf_set_u64(b,18987,7309447110056044643)+buf_set_byte(b,18995,114)+buf_set_byte(b,18996,109)+buf_set_byte(b,18997,115)+buf_set_u64(b,18999,7431003592361866069)+buf_set_u64(b,19007,8031170949534670707)+buf_set_byte(b,19015,114) in b+(z&0);

effect(mmap)
fn init_pool_31(b:int)->int=let z=buf_set_u64(b,19016,7810700201834012517)+buf_set_u64(b,19024,8390891584407281766)+buf_set_u64(b,19032,6874026229271575584)+buf_set_u64(b,19040,8458389159339518308)+buf_set_u64(b,19048,7811887588560364654)+buf_set_u64(b,19056,8242762890820468325)+buf_set_u64(b,19064,6566350985704385913)+buf_set_u64(b,19072,746874538170133805)+buf_set_u64(b,19081,4993441190075588421)+buf_set_byte(b,19089,95)+buf_set_byte(b,19090,82)+buf_set_byte(b,19091,69)+buf_set_byte(b,19092,65)+buf_set_byte(b,19093,68)+buf_set_byte(b,19095,99)+buf_set_byte(b,19096,104)+buf_set_byte(b,19097,101) in b+(z&0);

effect(mmap)
fn init_pool_32(b:int)->int=let z=buf_set_u64(b,19098,7810489104207932259)+buf_set_u64(b,19106,7016441593526771557)+buf_set_byte(b,19114,110)+buf_set_byte(b,19115,100)+buf_set_byte(b,19116,95)+buf_set_byte(b,19117,115)+buf_set_byte(b,19118,105)+buf_set_byte(b,19119,122)+buf_set_byte(b,19120,101)+buf_set_u64(b,19122,7595146418963374434)+buf_set_u64(b,19130,8462954603073199971)+buf_set_byte(b,19138,110)+buf_set_byte(b,19139,99)+buf_set_byte(b,19140,97)+buf_set_byte(b,19141,116)+buf_set_byte(b,19142,101)+buf_set_byte(b,19143,100)+buf_set_u64(b,19145,8313474953365058914)+buf_set_u64(b,19153,7596832832869261672)+buf_set_byte(b,19161,115)+buf_set_byte(b,19162,109)+buf_set_byte(b,19163,97)+buf_set_byte(b,19164,116)+buf_set_byte(b,19165,99)+buf_set_byte(b,19166,104)+buf_set_u64(b,19168,7453010347690127988)+buf_set_byte(b,19176,95)+buf_set_byte(b,19177,103)+buf_set_byte(b,19178,97)+buf_set_byte(b,19179,114)+buf_set_byte(b,19180,98) in b+(z&0);

effect(mmap)
fn init_pool_33(b:int)->int=let z=buf_set_byte(b,19181,97)+buf_set_byte(b,19182,103)+buf_set_byte(b,19183,101)+buf_set_u64(b,19185,8319683848551211643)+buf_set_u64(b,19193,2462380803110353442)+buf_set_u64(b,19201,6877969026176934511)+buf_set_byte(b,19209,110)+buf_set_byte(b,19210,101)+buf_set_byte(b,19211,119)+buf_set_byte(b,19212,34)+buf_set_byte(b,19213,58)+buf_set_u64(b,19215,8386658438686384684)+buf_set_byte(b,19223,115)+buf_set_byte(b,19224,95)+buf_set_byte(b,19225,100)+buf_set_byte(b,19226,117)+buf_set_byte(b,19227,112)+buf_set_byte(b,19228,34)+buf_set_byte(b,19229,58)+buf_set_u64(b,19231,8313490320775062060)+buf_set_u64(b,19239,4189020990248870263)+buf_set_u64(b,19248,7526482966033408556)+buf_set_u64(b,19256,2483565244240327791)+buf_set_byte(b,19264,58) in b+(z&0);

effect(mmap)
fn init_pool_34(b:int)->int=let z=buf_set_u64(b,19266,6076285368299115335)+buf_set_u64(b,19274,5715152904659489359)+buf_set_u64(b,19282,7092923445955875922)+buf_set_u64(b,19290,7308884194747442538)+buf_set_byte(b,19298,119)+buf_set_byte(b,19299,61)+buf_set_u64(b,19301,8319383698887831328)+buf_set_byte(b,19309,95)+buf_set_byte(b,19310,100)+buf_set_byte(b,19311,117)+buf_set_byte(b,19312,112)+buf_set_byte(b,19313,61)+buf_set_u64(b,19315,8607328262078951968)+buf_set_byte(b,19323,97)+buf_set_byte(b,19324,112)+buf_set_byte(b,19325,112)+buf_set_byte(b,19326,101)+buf_set_byte(b,19327,100)+buf_set_byte(b,19328,61)+buf_set_u64(b,19330,8027793262296068896)+buf_set_byte(b,19338,116)+buf_set_byte(b,19339,115)+buf_set_byte(b,19340,95)+buf_set_byte(b,19341,110)+buf_set_byte(b,19342,101)+buf_set_byte(b,19343,119)+buf_set_byte(b,19344,61)+buf_set_byte(b,19346,97)+buf_set_byte(b,19347,103)+buf_set_byte(b,19348,101)+buf_set_byte(b,19349,110) in b+(z&0);

effect(mmap)
fn init_pool_35(b:int)->int=let z=buf_set_byte(b,19350,116)+buf_set_byte(b,19351,95)+buf_set_byte(b,19352,115)+buf_set_byte(b,19353,121)+buf_set_byte(b,19354,109)+buf_set_byte(b,19355,95)+buf_set_byte(b,19357,102)+buf_set_byte(b,19358,110)+buf_set_byte(b,19359,32)+buf_set_u64(b,19361,2317511500819494952)+buf_set_u64(b,19369,4404648453127290413)+buf_set_byte(b,19377,32)+buf_set_byte(b,19378,120)+buf_set_byte(b,19379,32)+buf_set_byte(b,19380,43)+buf_set_byte(b,19381,32)+buf_set_byte(b,19383,59)+buf_set_byte(b,19384,10)+buf_set_u64(b,19386,8241432705223388774)+buf_set_u64(b,19394,7454127485696172897)+buf_set_u64(b,19402,8389758855682749541)+buf_set_u64(b,19410,8389758743040827433)+buf_set_byte(b,19418,32)+buf_set_byte(b,19419,61)+buf_set_byte(b,19420,32)+buf_set_byte(b,19421,120)+buf_set_byte(b,19422,32)+buf_set_byte(b,19423,43)+buf_set_byte(b,19424,32)+buf_set_u64(b,19426,7305790164380639587)+buf_set_byte(b,19434,95) in b+(z&0);

effect(mmap)
fn init_pool_36(b:int)->int=let z=buf_set_byte(b,19435,116)+buf_set_byte(b,19436,97)+buf_set_byte(b,19437,114)+buf_set_byte(b,19438,103)+buf_set_byte(b,19439,101)+buf_set_byte(b,19440,116)+buf_set_u64(b,19442,7431003592361866069)+buf_set_u64(b,19450,8031170949534670707)+buf_set_u64(b,19458,7290891708875629938)+buf_set_u64(b,19466,8315178131482764908)+buf_set_u64(b,19474,4332515825055509875)+buf_set_u64(b,19482,7594299760969741427)+buf_set_u64(b,19490,8316509334718660210)+buf_set_byte(b,19498,111)+buf_set_byte(b,19499,110)+buf_set_byte(b,19500,93)+buf_set_byte(b,19501,10)+buf_set_u64(b,19503,8319683848551211643)+buf_set_byte(b,19511,34)+buf_set_byte(b,19512,58)+buf_set_byte(b,19513,34)+buf_set_byte(b,19515,80)+buf_set_byte(b,19516,65)+buf_set_byte(b,19517,83) in b+(z&0);

effect(mmap)
fn init_pool_37(b:int)->int=let z=buf_set_byte(b,19518,83)+buf_set_byte(b,19520,70)+buf_set_byte(b,19521,65)+buf_set_byte(b,19522,73)+buf_set_byte(b,19523,76)+buf_set_u64(b,19525,7741511255422282786)+buf_set_byte(b,19533,34)+buf_set_byte(b,19534,58)+buf_set_u64(b,19536,8390052584206115372)+buf_set_u64(b,19544,3472328300689517665)+buf_set_u64(b,19552,7021779718183789100)+buf_set_byte(b,19560,99)+buf_set_byte(b,19561,101)+buf_set_byte(b,19562,95)+buf_set_byte(b,19563,111)+buf_set_byte(b,19564,107)+buf_set_byte(b,19565,34)+buf_set_byte(b,19566,58)+buf_set_u64(b,19568,7021779718183789100)+buf_set_u64(b,19576,7811052028408325475)+buf_set_byte(b,19584,105)+buf_set_byte(b,19585,99)+buf_set_byte(b,19586,116)+buf_set_byte(b,19587,34)+buf_set_byte(b,19588,58)+buf_set_u64(b,19590,7311705477059519020)+buf_set_byte(b,19598,100)+buf_set_byte(b,19599,34)+buf_set_byte(b,19600,58)+buf_set_byte(b,19602,44)+buf_set_byte(b,19603,34) in b+(z&0);

effect(mmap)
fn init_pool_38(b:int)->int=let z=buf_set_u64(b,19604,7809087158448383340)+buf_set_byte(b,19612,101)+buf_set_byte(b,19613,102)+buf_set_byte(b,19614,116)+buf_set_byte(b,19615,34)+buf_set_byte(b,19616,58)+buf_set_u64(b,19618,7310310183885152812)+buf_set_byte(b,19626,100)+buf_set_byte(b,19627,95)+buf_set_byte(b,19628,109)+buf_set_byte(b,19629,115)+buf_set_byte(b,19630,34)+buf_set_byte(b,19631,58)+buf_set_u64(b,19633,6076285368299115335)+buf_set_u64(b,19641,6868905614287131215)+buf_set_u64(b,19649,5999164402365902897)+buf_set_byte(b,19657,83)+buf_set_u64(b,19659,6076285368299115335)+buf_set_u64(b,19667,6868905614287131215)+buf_set_u64(b,19675,5278577466870345777)+buf_set_byte(b,19683,76)+buf_set_byte(b,19685,32)+buf_set_byte(b,19686,116)+buf_set_byte(b,19687,120) in b+(z&0);

effect(mmap)
fn init_pool_39(b:int)->int=let z=buf_set_byte(b,19688,61)+buf_set_u64(b,19690,7017488035712348463)+buf_set_byte(b,19698,115)+buf_set_byte(b,19699,95)+buf_set_byte(b,19700,114)+buf_set_byte(b,19701,97)+buf_set_byte(b,19702,99)+buf_set_byte(b,19703,101)+buf_set_byte(b,19704,61)+buf_set_u64(b,19706,7234320753312557344)+buf_set_byte(b,19714,61)+buf_set_u64(b,19716,6877952602154560544)+buf_set_byte(b,19724,108)+buf_set_byte(b,19725,101)+buf_set_byte(b,19726,102)+buf_set_byte(b,19727,116)+buf_set_byte(b,19728,61)+buf_set_u64(b,19730,7234315302948594976)+buf_set_byte(b,19738,95)+buf_set_byte(b,19739,109)+buf_set_byte(b,19740,115)+buf_set_byte(b,19741,61)+buf_set_u64(b,19743,7431003592361866069)+buf_set_u64(b,19751,8031170949534670707)+buf_set_u64(b,19759,7290891708875629938)+buf_set_byte(b,19767,108)+buf_set_byte(b,19768,102)+buf_set_byte(b,19769,32)+buf_set_byte(b,19770,60)+buf_set_byte(b,19771,99)+buf_set_byte(b,19772,111) in b+(z&0);

effect(mmap)
fn init_pool_40(b:int) -> int =

// === 05_stress_pool_c.gs ===
  let z = buf_set_byte(b, 19773, 109) + buf_set_byte(b, 19774, 109) + buf_set_byte(b, 19775, 97) + buf_set_byte(b, 19776, 110) + buf_set_byte(b, 19777, 100) + buf_set_byte(b, 19778, 62) + buf_set_byte(b, 19779, 32) + buf_set_byte(b, 19780, 91) + buf_set_byte(b, 19781, 97) + buf_set_byte(b, 19782, 114) + buf_set_byte(b, 19783, 103) + buf_set_byte(b, 19784, 115) + buf_set_byte(b, 19785, 46) + buf_set_byte(b, 19786, 46) + buf_set_byte(b, 19787, 46) + buf_set_byte(b, 19788, 93) + buf_set_byte(b, 19789, 10) + buf_set_byte(b, 19790, 32) + buf_set_byte(b, 19791, 32) + buf_set_byte(b, 19792, 105) + buf_set_byte(b, 19793, 110) + buf_set_byte(b, 19794, 105) + buf_set_byte(b, 19795, 116) + buf_set_byte(b, 19796, 32) + buf_set_byte(b, 19797, 60) + buf_set_byte(b, 19798, 115) + buf_set_byte(b, 19799, 116) + buf_set_byte(b, 19800, 111) + buf_set_byte(b, 19801, 114) + buf_set_byte(b, 19802, 101) + buf_set_byte(b, 19803, 95) + buf_set_byte(b, 19804, 100) + buf_set_byte(b, 19805, 105) + buf_set_byte(b, 19806, 114) + buf_set_byte(b, 19807, 62) + buf_set_byte(b, 19808, 10) + buf_set_byte(b, 19809, 32) + buf_set_byte(b, 19810, 32) + buf_set_byte(b, 19811, 112) + buf_set_byte(b, 19812, 117) + buf_set_byte(b, 19813, 116) + buf_set_byte(b, 19814, 32) + buf_set_byte(b, 19815, 60) + buf_set_byte(b, 19816, 115) + buf_set_byte(b, 19817, 116) + buf_set_byte(b, 19818, 111) + buf_set_byte(b, 19819, 114) + buf_set_byte(b, 19820, 101) + buf_set_byte(b, 19821, 95) + buf_set_byte(b, 19822, 100) + buf_set_byte(b, 19823, 105) + buf_set_byte(b, 19824, 114) + buf_set_byte(b, 19825, 62) + buf_set_byte(b, 19826, 32) + buf_set_byte(b, 19827, 60) + buf_set_byte(b, 19828, 115) + buf_set_byte(b, 19829, 121) + buf_set_byte(b, 19830, 109) + buf_set_byte(b, 19831, 98) + buf_set_byte(b, 19832, 111) + buf_set_byte(b, 19833, 108) + buf_set_byte(b, 19834, 62) + buf_set_byte(b, 19835, 32) + buf_set_byte(b, 19836, 60) + buf_set_byte(b, 19837, 102) + buf_set_byte(b, 19838, 105) + buf_set_byte(b, 19839, 108) + buf_set_byte(b, 19840, 101) + buf_set_byte(b, 19841, 124) + buf_set_byte(b, 19842, 45) + buf_set_byte(b, 19843, 62) + buf_set_byte(b, 19844, 32) + buf_set_byte(b, 19845, 91) + buf_set_byte(b, 19846, 45) + buf_set_byte(b, 19847, 45) + buf_set_byte(b, 19848, 101) + buf_set_byte(b, 19849, 120) + buf_set_byte(b, 19850, 112) + buf_set_byte(b, 19851, 101) + buf_set_byte(b, 19852, 99) in
  b + (z & 0);

effect(mmap)
fn init_pool_41(b:int)->int=let z=buf_set_u64(b,19853,3906083645759368564)+buf_set_u64(b,19861,5714641833718987808)+buf_set_u64(b,19869,3255358300220179790)+buf_set_u64(b,19877,2314861604869469034)+buf_set_u64(b,19885,8031170737588168039)+buf_set_u64(b,19893,2323420254750860658)+buf_set_u64(b,19901,4498092596370436924)+buf_set_u64(b,19909,3270009648336165664)+buf_set_u64(b,19917,7650821354608684655)+buf_set_u64(b,19925,7575089802126454643) in b+(z&0);

effect(mmap)
fn init_pool_42(b:int)->int=let z=buf_set_u64(b,19933,8391116640877896814)+buf_set_u64(b,19941,4499774857514676847)+buf_set_u64(b,19949,7957705966448630560)+buf_set_u64(b,19957,7307761574781913693)+buf_set_u64(b,19965,8031170737588106339)+buf_set_u64(b,19973,738153185916446066)+buf_set_u64(b,19981,7526482966033408032)+buf_set_u64(b,19989,7018141365382968431)+buf_set_u64(b,19997,8967919654630352244)+buf_set_u64(b,20005,2332153662810514806) in b+(z&0);

effect(mmap)
fn init_pool_43(b:int)->int=let z=buf_set_u64(b,20013,7232611068750885692)+buf_set_u64(b,20021,7020675704337363561)+buf_set_u64(b,20029,6566350929651785584)+buf_set_u64(b,20037,746874538170133805)+buf_set_u64(b,20045,8391116640525688864)+buf_set_u64(b,20053,4499774857514676847)+buf_set_u64(b,20061,3276775978468989728)+buf_set_u64(b,20069,3255358300223337842)+buf_set_u64(b,20077,8299401230483875689)+buf_set_u64(b,20085,8319396906064175470) in b+(z&0);

effect(mmap)
fn init_pool_44(b:int)->int=let z=buf_set_u64(b,20093,8030879302798745693)+buf_set_u64(b,20101,8104338718104116590)+buf_set_u64(b,20109,8031170737588171375)+buf_set_u64(b,20117,2323420254750860658)+buf_set_u64(b,20125,6874019584856646204)+buf_set_u64(b,20133,3268241406949091686)+buf_set_u64(b,20141,7594807735407962157)+buf_set_u64(b,20149,7526748011915928940)+buf_set_u64(b,20157,7958754639319424318)+buf_set_u64(b,20165,4332590863373004897) in b+(z&0);

effect(mmap)
fn init_pool_45(b:int)->int=let z=buf_set_u64(b,20173,3268241539438045299)+buf_set_u64(b,20181,2308760487878421037)+buf_set_u64(b,20189,2338619929465284896)+buf_set_u64(b,20197,7232611068750885692)+buf_set_u64(b,20205,7959375926825742953)+buf_set_u64(b,20213,7308332183723535460)+buf_set_u64(b,20221,8751167171131547710)+buf_set_u64(b,20229,3268241540244664877)+buf_set_u64(b,20237,2308760487878421037)+buf_set_u64(b,20245,3275088233577607968) in b+(z&0);

effect(mmap)
fn init_pool_46(b:int)->int=let z=buf_set_u64(b,20253,8391116639666450481)+buf_set_u64(b,20261,4499774857514676847)+buf_set_u64(b,20269,7957705966448630560)+buf_set_byte(b,20277,93)+buf_set_byte(b,20278,10)+buf_set_byte(b,20280,45)+buf_set_byte(b,20281,45)+buf_set_byte(b,20282,104)+buf_set_byte(b,20283,101)+buf_set_byte(b,20284,108)+buf_set_byte(b,20285,112)+buf_set_byte(b,20287,45)+buf_set_byte(b,20288,104)+buf_set_byte(b,20290,104)+buf_set_byte(b,20291,101)+buf_set_byte(b,20292,108)+buf_set_byte(b,20293,112)+buf_set_byte(b,20295,105)+buf_set_byte(b,20296,110)+buf_set_byte(b,20297,105)+buf_set_byte(b,20298,116)+buf_set_u64(b,20300,6076285368299115335)+buf_set_u64(b,20308,6868905614287131215)+buf_set_u64(b,20316,741773688458268233)+buf_set_byte(b,20325,112)+buf_set_byte(b,20326,117)+buf_set_byte(b,20327,116)+buf_set_byte(b,20329,103)+buf_set_byte(b,20330,101)+buf_set_byte(b,20331,116)+buf_set_byte(b,20333,105)+buf_set_byte(b,20334,110)+buf_set_byte(b,20335,100)+buf_set_byte(b,20336,101)+buf_set_byte(b,20337,120)+buf_set_byte(b,20339,103)+buf_set_byte(b,20340,99)+buf_set_byte(b,20342,101) in b+(z&0);

effect(mmap)
fn init_pool_47(b:int)->int=let z=buf_set_byte(b,20343,120)+buf_set_byte(b,20344,112)+buf_set_byte(b,20345,111)+buf_set_byte(b,20346,114)+buf_set_byte(b,20347,116)+buf_set_byte(b,20349,105)+buf_set_byte(b,20350,109)+buf_set_byte(b,20351,112)+buf_set_byte(b,20352,111)+buf_set_byte(b,20353,114)+buf_set_byte(b,20354,116)+buf_set_u64(b,20356,3543615421270881395)+buf_set_byte(b,20364,48)+buf_set_byte(b,20365,48)+buf_set_byte(b,20366,48)+buf_set_u64(b,20368,6291333289803603781)+buf_set_byte(b,20376,78)+buf_set_byte(b,20377,95)+buf_set_byte(b,20378,67)+buf_set_byte(b,20379,77)+buf_set_byte(b,20380,68)+buf_set_u64(b,20382,7526756838666040690)+buf_set_byte(b,20390,95)+buf_set_byte(b,20391,45)+buf_set_byte(b,20392,45)+buf_set_byte(b,20393,104)+buf_set_byte(b,20394,101)+buf_set_byte(b,20395,108)+buf_set_byte(b,20396,112) in b+(z&0);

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
    (let rc = write_all(b0, 1, 19743, 536) in 0) :
  (let b1 = copy_argv(b0, 1, 12672) in
   (seq_at(b1, 12672, 20280, 16) != 0 ||
    seq_at(b1, 12672, 20287, 16) != 0 ||
    seq_at(b1, 12672, 20290, 16) != 0) ?
     (let rc = write_all(b1, 1, 19743, 536) in 0) :
   (seq_at(b1, 12672, 20295, 16) != 0 ?
     (argc < 3 ? 2 :
      (let b2 = copy_argv(b1, 2, 8192) in
       ensure_store_dirs(b2, 8192) != 0 ?
         (let e = emit_err(b2, 16428, 8192, 18987) in (e >= 0 ? 1 : 1)) :
         (let rc = write_all(b2, 1, 20300, 24) in 0))) :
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
  let b = sys_mmap_rw(14680064) in
  dispatch_main(b);
