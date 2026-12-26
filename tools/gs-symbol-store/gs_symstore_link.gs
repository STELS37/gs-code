// Pure-GS zero-libc deterministic multi-part symstore linker
// Migrated rd64/wr64/rd32/wr32/copy_bytes onto std/slice.gs (--dep std/slice.gs).
// Commands:
//   link-list <manifest_txt> <out_src.gs>
//   link-dir  <parts_dir>    <out_src.gs>
//   --selftest

effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);

fn ror32(x:int, n:int) -> int =
  let v = x & 4294967295 in
  ((v >> n) | (v << (32 - n))) & 4294967295;

// ---- byte / string helpers ----
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 1904) + i) == 0 ? bslice_put_u64_le(b, 1920, 1) : bslice_put_u64_le(b, 1912, i + 1)) in
  b + (z & 0);

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1904, off) + bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(slen_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 1928) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 1936) + i) in
     ca != cb ? (bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 1)) :
     (ca == 0 ? bslice_put_u64_le(b, 1920, 1) : 0)) in
  b + (z & 0);

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1928, a) + bslice_put_u64_le(b, 1936, bb) + bslice_put_u64_le(b, 1912, 1) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(seq_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let a = bslice_get_u64_le(b, 1944) in
  let bb = bslice_get_u64_le(b, 1952) in
  let done = bslice_get_u64_le(b, 1960) in
  done != 0 ? b :
  (let ca = buf_byte(b, a + i) & 255 in
   let cb = buf_byte(b, bb + i) & 255 in
   ca != cb ? (let z = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 1968, ca < cb ? -1 : 1) in b + (z & 0)) :
   (ca == 0 ? (let z = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 1968, 0) in b + (z & 0)) : b));

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1944, a) + bslice_put_u64_le(b, 1952, bb) + bslice_put_u64_le(b, 1960, 0) + bslice_put_u64_le(b, 1968, 0) in
  let b1 = iterate(scmp_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1968);

effect(mmap)
fn memeq_step(b:int, i:int) -> int =
  let a = bslice_get_u64_le(b, 1944) in
  let bb = bslice_get_u64_le(b, 1952) in
  (buf_byte(b, a + i) & 255) != (buf_byte(b, bb + i) & 255) ?
    (let z = bslice_put_u64_le(b, 1968, 0) in b + (z & 0)) : b;

effect(mmap)
fn memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let z = bslice_put_u64_le(b, 1944, a) + bslice_put_u64_le(b, 1952, bb) + bslice_put_u64_le(b, 1968, 1) in
  let b1 = iterate(memeq_step, n, b + (z & 0)) in
  bslice_get_u64_le(b1, 1968);

effect(mmap)
fn buf_app_bytes(b:int, dst:int, pos:int, src:int, len:int, cap:int) -> int =
  let avail = cap - pos in
  let n = len < avail ? len : avail in
  let b1 = n > 0 ? (b + (bslice_copy_n(b, dst + pos, b, src, n) & 0)) : b in
  let np = pos + n in
  let z = buf_set_byte(b1, dst + np, 0) in
  np + (z & 0);

effect(mmap)
fn buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  buf_app_bytes(b, dst, pos, src, slen_at(b, src, cap), cap);

effect(mmap)
fn buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos :
  (let z = buf_set_byte(b, dst + pos, ch & 255) + buf_set_byte(b, dst + pos + 1, 0) in
   pos + 1 + (z & 0));

effect(mmap)
fn buf_i64_rev(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 1976) in
  v == 0 ? b :
  (let d = v % 10 in
   let nv = v / 10 in
   let z = buf_set_byte(b, 1992 + i, 48 + d) + bslice_put_u64_le(b, 1976, nv) + bslice_put_u64_le(b, 1984, i + 1) in
   b + (z & 0));

effect(mmap)
fn buf_i64_emit(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 1944) in
  let pos = bslice_get_u64_le(b, 1952) in
  let cnt = bslice_get_u64_le(b, 1984) in
  let z = buf_set_byte(b, dst + pos + i, buf_byte(b, 1992 + (cnt - 1 - i)) & 255) in
  b + (z & 0);

effect(mmap)
fn buf_app_i64(b:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? buf_app_u8(b, dst, pos, 48, 65000) :
  (let p0 = val < 0 ? buf_app_u8(b, dst, pos, 45, 65000) : pos in
   let av = val < 0 ? (0 - val) : val in
   let z = bslice_put_u64_le(b, 1944, dst) + bslice_put_u64_le(b, 1952, p0) + bslice_put_u64_le(b, 1976, av) + bslice_put_u64_le(b, 1984, 0) in
   let b1 = iterate(buf_i64_rev, 20, b + (z & 0)) in
   let cnt = bslice_get_u64_le(b1, 1984) in
   let b2 = iterate(buf_i64_emit, cnt, b1) in
   let z2 = buf_set_byte(b2, dst + p0 + cnt, 0) in
   p0 + cnt + (z2 & 0));

// ---- argv ----
effect(mmap)
fn cp_argv_step(b:int, j:int) -> int =
  let done = bslice_get_u64_le(b, 1960) in
  let c = done != 0 ? 0 : cli_argv_byte(bslice_get_u64_le(b, 1944), j) in
  let z = done != 0 ? 0 :
    (c <= 0 ? (buf_set_byte(b, bslice_get_u64_le(b, 1952) + j, 0) + bslice_put_u64_le(b, 1960, 1)) :
              buf_set_byte(b, bslice_get_u64_le(b, 1952) + j, c)) in
  b + (z & 0);

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = bslice_put_u64_le(b, 1944, idx) + bslice_put_u64_le(b, 1952, dst) + bslice_put_u64_le(b, 1960, 0) in
  let b1 = iterate(cp_argv_step, 500, b + (z & 0)) in
  let z2 = buf_set_byte(b1, dst + 500, 0) in
  b1 + (z2 & 0);

// ---- low-level I/O ----
effect(mmap, fs_rw)
fn wr_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 1928) in
  let len = bslice_get_u64_le(b, 1920) in
  let z = pos >= len ? 0 :
    (let n = sys_write(bslice_get_u64_le(b, 1904), b + bslice_get_u64_le(b, 1912) + pos, len - pos) in
     n <= 0 ? bslice_put_u64_le(b, 1928, len + 1) : bslice_put_u64_le(b, 1928, pos + n)) in
  b + (z & 0);

effect(mmap, write)
fn write_all(b:int, fd:int, src:int, len:int) -> int =
  let z = bslice_put_u64_le(b, 1904, fd) + bslice_put_u64_le(b, 1912, src) + bslice_put_u64_le(b, 1920, len) + bslice_put_u64_le(b, 1928, 0) in
  let b1 = iterate(wr_step, 512, b + (z & 0)) in
  bslice_get_u64_le(b1, 1928) == len ? 0 : -1;

effect(mmap, fs_rw)
fn rd_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 1928) in
  let cap = bslice_get_u64_le(b, 1920) in
  let stop = bslice_get_u64_le(b, 1936) in
  let z = (stop != 0 || pos >= cap) ? 0 :
    (let n = sys_read(bslice_get_u64_le(b, 1904), b + bslice_get_u64_le(b, 1912) + pos, cap - pos) in
     n <= 0 ? bslice_put_u64_le(b, 1936, 1) : bslice_put_u64_le(b, 1928, pos + n)) in
  b + (z & 0);

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1904, fd) + bslice_put_u64_le(b, 1912, dst) + bslice_put_u64_le(b, 1920, cap) + bslice_put_u64_le(b, 1928, 0) + bslice_put_u64_le(b, 1936, 0) in
  let b1 = iterate(rd_step, 512, b + (z & 0)) in
  bslice_get_u64_le(b1, 1928);

effect(mmap, openat, read, close)
fn read_file_into(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(-100, b + path_off, 524288, 0) in
  fd < 0 ? -1 :
  (let n = read_all(b, fd, dst, cap) in
   let c = sys_close(fd) in
   n);

effect(mmap, openat, write, close, getpid, rename, unlink)
fn write_file_atomic(b:int, path_off:int, src_off:int, len:int) -> int =
  let plen = slen_at(b, path_off, 480) in
  let p0 = buf_app_bytes(b, 12160, 0, path_off, plen, 500) in
  let p1 = buf_app_u8(b, 12160, p0, 46, 500) in
  let p2 = buf_app_i64(b, 12160, p1, sys_getpid()) in
  let p3 = buf_app_cstr(b, 12160, p2, 16384, 508) in
  let bp = b + (p3 & 0) in
  let fd = sys_openat(-100, bp + 12160, 524865, 384) in
  fd < 0 ? -1 :
  (let w = write_all(b, fd, src_off, len) in
   let c = sys_close(fd) in
   (w != 0 || c < 0) ?
     (let u = sys_unlink(b + 12160) in -1) :
     (let r = sys_rename(b + 12160, b + path_off) in
      r == 0 ? 0 : (let u = sys_unlink(b + 12160) in -1)));

// ---- stdout builder (65536, pos at 2048) ----
effect(mmap)
fn out_reset(b:int) -> int =
  let z = bslice_put_u64_le(b, 2048, 0) + buf_set_byte(b, 65536, 0) in
  b + (z & 0);

effect(mmap)
fn out_cstr(b:int, s:int) -> int =
  let pos = buf_app_cstr(b, 65536, bslice_get_u64_le(b, 2048), s, 65000) in
  let z = bslice_put_u64_le(b, 2048, pos) in
  b + (z & 0);

effect(mmap)
fn out_bytes(b:int, s:int, n:int) -> int =
  let pos = buf_app_bytes(b, 65536, bslice_get_u64_le(b, 2048), s, n, 65000) in
  let z = bslice_put_u64_le(b, 2048, pos) in
  b + (z & 0);

effect(mmap)
fn out_i64(b:int, v:int) -> int =
  let pos = buf_app_i64(b, 65536, bslice_get_u64_le(b, 2048), v) in
  let z = bslice_put_u64_le(b, 2048, pos) in
  b + (z & 0);

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  write_all(b, fd, 65536, bslice_get_u64_le(b, 2048));

effect(mmap, write)
fn emit_err_json(b:int, msg_off:int, code:int) -> int =
  let b1 = out_reset(b) in
  let b2 = out_cstr(b1, 16560) in
  let b3 = out_cstr(b2, msg_off) in
  let b4 = out_cstr(b3, 16584) in
  let fl = out_flush(b4, 2) in
  code;

effect(mmap, write)
fn emit_ok_json(b:int, cmd_off:int, parts:int, bytes:int, sha_off:int) -> int =
  let b1 = out_reset(b) in
  let b2 = out_cstr(b1, 16448) in
  let b3 = out_cstr(b2, cmd_off) in
  let b4 = out_cstr(b3, 16472) in
  let b5 = out_i64(b4, parts) in
  let b6 = out_cstr(b5, 16488) in
  let b7 = out_i64(b6, bytes) in
  let b8 = out_cstr(b7, 16504) in
  let b9 = out_bytes(b8, sha_off, 64) in
  let b10 = out_cstr(b9, 16520) in
  let fl = out_flush(b10, 1) in
  0;

// ---- SHA-256 ----
effect(pure) fn sha_k(i:int) -> int =
  i < 8 ? (i < 4 ? (i < 2 ? (i == 0 ? 1116352408 : 1899447441) : (i == 2 ? 3049323471 : 3921009573)) :
                   (i < 6 ? (i == 4 ? 961987163 : 1508970993) : (i == 6 ? 2453635748 : 2870763221))) :
  i < 16 ? (i < 12 ? (i < 10 ? (i == 8 ? 3624381080 : 310598401) : (i == 10 ? 607225278 : 1426881987)) :
                     (i < 14 ? (i == 12 ? 1925078388 : 2162078206) : (i == 14 ? 2614888103 : 3248222580))) :
  i < 24 ? (i < 20 ? (i < 18 ? (i == 16 ? 3835390401 : 4022224774) : (i == 18 ? 264347078 : 604807628)) :
                     (i < 22 ? (i == 20 ? 770255983 : 1249150122) : (i == 22 ? 1555081692 : 1996064986))) :
  i < 32 ? (i < 28 ? (i < 26 ? (i == 24 ? 2554220882 : 2821834349) : (i == 26 ? 2952996808 : 3210313671)) :
                     (i < 30 ? (i == 28 ? 3336571891 : 3584528711) : (i == 30 ? 113926993 : 338241895))) :
  i < 40 ? (i < 36 ? (i < 34 ? (i == 32 ? 666307205 : 773529912) : (i == 34 ? 1294757372 : 1396182291)) :
                     (i < 38 ? (i == 36 ? 1695183700 : 1986661051) : (i == 38 ? 2177026350 : 2456956037))) :
  i < 48 ? (i < 44 ? (i < 42 ? (i == 40 ? 2730485921 : 2820302411) : (i == 42 ? 3259730800 : 3345764771)) :
                     (i < 46 ? (i == 44 ? 3516065817 : 3600352804) : (i == 46 ? 4094571909 : 275423344))) :
  i < 56 ? (i < 52 ? (i < 50 ? (i == 48 ? 430227734 : 506948616) : (i == 50 ? 659060556 : 883997877)) :
                     (i < 54 ? (i == 52 ? 958139571 : 1322822218) : (i == 54 ? 1537002063 : 1747873779))) :
           (i < 60 ? (i < 58 ? (i == 56 ? 1955562222 : 2024104815) : (i == 58 ? 2227730452 : 2361852424)) :
                     (i < 62 ? (i == 60 ? 2428436474 : 2756734187) : (i == 62 ? 3204031479 : 3329325298)));

effect(mmap)
fn sha_k_init(b:int, i:int) -> int =
  let z = bslice_put_u32_le(b, i * 4, sha_k(i)) in
  b + (z & 0);

effect(mmap)
fn init_sha(b:int) -> int =
  iterate(sha_k_init, 64, b);

effect(mmap)
fn sha_w_load(b:int, i:int) -> int =
  let blk = bslice_get_u64_le(b, 896) in
  let o = blk + i * 4 in
  let w = ((buf_byte(b, o) & 255) << 24) |
          ((buf_byte(b, o + 1) & 255) << 16) |
          ((buf_byte(b, o + 2) & 255) << 8) |
          (buf_byte(b, o + 3) & 255) in
  let z = bslice_put_u32_le(b, 576 + i * 4, w) in
  b + (z & 0);

effect(mmap)
fn sha_w_ext(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = bslice_get_u32_le(b, 576 + (i - 15) * 4) in
  let w2  = bslice_get_u32_le(b, 576 + (i - 2) * 4) in
  let s0 = ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3) in
  let s1 = ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10) in
  let w = (bslice_get_u32_le(b, 576 + (i - 16) * 4) + s0 + bslice_get_u32_le(b, 576 + (i - 7) * 4) + s1) & 4294967295 in
  let z = bslice_put_u32_le(b, 576 + i * 4, w) in
  b + (z & 0);

effect(mmap)
fn sha_rnd(b:int, i:int) -> int =
  let a = bslice_get_u32_le(b, 544) in
  let bb = bslice_get_u32_le(b, 548) in
  let c = bslice_get_u32_le(b, 552) in
  let d = bslice_get_u32_le(b, 556) in
  let e = bslice_get_u32_le(b, 560) in
  let f = bslice_get_u32_le(b, 564) in
  let g = bslice_get_u32_le(b, 568) in
  let h = bslice_get_u32_le(b, 572) in
  let s1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + bslice_get_u32_le(b, i * 4) + bslice_get_u32_le(b, 576 + i * 4)) & 4294967295 in
  let s0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22) in
  let mj = (a & bb) ^ (a & c) ^ (bb & c) in
  let t2 = (s0 + mj) & 4294967295 in
  let z = bslice_put_u32_le(b, 544, (t1 + t2) & 4294967295) + bslice_put_u32_le(b, 548, a) + bslice_put_u32_le(b, 552, bb) + bslice_put_u32_le(b, 556, c) +
          bslice_put_u32_le(b, 560, (d + t1) & 4294967295) + bslice_put_u32_le(b, 564, e) + bslice_put_u32_le(b, 568, f) + bslice_put_u32_le(b, 572, g) in
  b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = bslice_put_u64_le(b, 896, blk_off) in
  let b1 = iterate(sha_w_load, 16, b + (z0 & 0)) in
  let b2 = iterate(sha_w_ext, 48, b1) in
  let z1 = bslice_put_u32_le(b2, 544, bslice_get_u32_le(b2, 512)) + bslice_put_u32_le(b2, 548, bslice_get_u32_le(b2, 516)) +
           bslice_put_u32_le(b2, 552, bslice_get_u32_le(b2, 520)) + bslice_put_u32_le(b2, 556, bslice_get_u32_le(b2, 524)) +
           bslice_put_u32_le(b2, 560, bslice_get_u32_le(b2, 528)) + bslice_put_u32_le(b2, 564, bslice_get_u32_le(b2, 532)) +
           bslice_put_u32_le(b2, 568, bslice_get_u32_le(b2, 536)) + bslice_put_u32_le(b2, 572, bslice_get_u32_le(b2, 540)) in
  let b3 = iterate(sha_rnd, 64, b2 + (z1 & 0)) in
  let z2 = bslice_put_u32_le(b3, 512, (bslice_get_u32_le(b3, 512) + bslice_get_u32_le(b3, 544)) & 4294967295) +
           bslice_put_u32_le(b3, 516, (bslice_get_u32_le(b3, 516) + bslice_get_u32_le(b3, 548)) & 4294967295) +
           bslice_put_u32_le(b3, 520, (bslice_get_u32_le(b3, 520) + bslice_get_u32_le(b3, 552)) & 4294967295) +
           bslice_put_u32_le(b3, 524, (bslice_get_u32_le(b3, 524) + bslice_get_u32_le(b3, 556)) & 4294967295) +
           bslice_put_u32_le(b3, 528, (bslice_get_u32_le(b3, 528) + bslice_get_u32_le(b3, 560)) & 4294967295) +
           bslice_put_u32_le(b3, 532, (bslice_get_u32_le(b3, 532) + bslice_get_u32_le(b3, 564)) & 4294967295) +
           bslice_put_u32_le(b3, 536, (bslice_get_u32_le(b3, 536) + bslice_get_u32_le(b3, 568)) & 4294967295) +
           bslice_put_u32_le(b3, 540, (bslice_get_u32_le(b3, 540) + bslice_get_u32_le(b3, 572)) & 4294967295) in
  b3 + (z2 & 0);

effect(mmap)
fn sha_blk_step(b:int, i:int) -> int =
  sha_compress(b, bslice_get_u64_le(b, 904) + i * 64);

fn hex_ch(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn sha_hex_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 912) in
  let v = bslice_get_u32_le(b, 512 + i * 4) in
  let z = buf_set_byte(b, dst + i * 8,     hex_ch((v >> 28) & 15)) +
          buf_set_byte(b, dst + i * 8 + 1, hex_ch((v >> 24) & 15)) +
          buf_set_byte(b, dst + i * 8 + 2, hex_ch((v >> 20) & 15)) +
          buf_set_byte(b, dst + i * 8 + 3, hex_ch((v >> 16) & 15)) +
          buf_set_byte(b, dst + i * 8 + 4, hex_ch((v >> 12) & 15)) +
          buf_set_byte(b, dst + i * 8 + 5, hex_ch((v >> 8) & 15)) +
          buf_set_byte(b, dst + i * 8 + 6, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 8 + 7, hex_ch(v & 15)) in
  b + (z & 0);

effect(mmap)
fn sha_zero_pad(b:int, i:int) -> int =
  let z = buf_set_byte(b, 928 + i, 0) in
  b + (z & 0);

effect(mmap)
fn sha256_hex_at(b:int, src:int, len:int, dst:int) -> int =
  let z0 = bslice_put_u32_le(b, 512, 1779033703) + bslice_put_u32_le(b, 516, 3144134277) +
           bslice_put_u32_le(b, 520, 1013904242) + bslice_put_u32_le(b, 524, 2773480762) +
           bslice_put_u32_le(b, 528, 1359893119) + bslice_put_u32_le(b, 532, 2600822924) +
           bslice_put_u32_le(b, 536, 528734635)  + bslice_put_u32_le(b, 540, 1541459225) +
           bslice_put_u64_le(b, 904, src) + bslice_put_u64_le(b, 912, dst) in
  let full = len / 64 in
  let rem = len % 64 in
  let b1 = full > 0 ? iterate(sha_blk_step, full, b + (z0 & 0)) : b + (z0 & 0) in
  let b2 = iterate(sha_zero_pad, 128, b1) in
  let b3 = rem > 0 ? (b2 + (bslice_copy_n(b2, 928, b2, src + full * 64, rem) & 0)) : b2 in
  let z1 = buf_set_byte(b3, 928 + rem, 128) in
  let total_tail = rem < 56 ? 64 : 128 in
  let bits = len * 8 in
  let lo = total_tail - 8 in
  let z2 = buf_set_byte(b3 + (z1 & 0), 928 + lo,     (bits >> 56) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 1, (bits >> 48) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 2, (bits >> 40) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 3, (bits >> 32) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 4, (bits >> 24) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 5, (bits >> 16) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 6, (bits >> 8) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 7, bits & 255) in
  let b4 = sha_compress(b3 + (z2 & 0), 928) in
  let b5 = total_tail == 128 ? sha_compress(b4, 992) : b4 in
  let b6 = iterate(sha_hex_step, 8, b5) in
  let z3 = buf_set_byte(b6, dst + 64, 0) in
  b6 + (z3 & 0);

// ---- string table ----
effect(mmap)
fn init_strs_a(b:int) -> int =
  let z0 = buf_set_byte(b, 16384, 46) + buf_set_byte(b, 16385, 116) + buf_set_byte(b, 16386, 109) + buf_set_byte(b, 16387, 112) + buf_set_byte(b, 16392, 108) + buf_set_byte(b, 16393, 105) + buf_set_byte(b, 16394, 110) + buf_set_byte(b, 16395, 107) + buf_set_byte(b, 16396, 45) + buf_set_byte(b, 16397, 108) + buf_set_byte(b, 16398, 105) + buf_set_byte(b, 16399, 115) + buf_set_byte(b, 16400, 116) + buf_set_byte(b, 16408, 108) + buf_set_byte(b, 16409, 105) + buf_set_byte(b, 16410, 110) + buf_set_byte(b, 16411, 107) + buf_set_byte(b, 16412, 45) + buf_set_byte(b, 16413, 100) + buf_set_byte(b, 16414, 105) + buf_set_byte(b, 16415, 114) + buf_set_byte(b, 16424, 45) + buf_set_byte(b, 16425, 45) + buf_set_byte(b, 16426, 115) in
  let z1 = buf_set_byte(b, 16427, 101) + buf_set_byte(b, 16428, 108) + buf_set_byte(b, 16429, 102) + buf_set_byte(b, 16430, 116) + buf_set_byte(b, 16431, 101) + buf_set_byte(b, 16432, 115) + buf_set_byte(b, 16433, 116) + buf_set_byte(b, 16440, 46) + buf_set_byte(b, 16441, 103) + buf_set_byte(b, 16442, 115) + buf_set_byte(b, 16448, 123) + buf_set_byte(b, 16449, 34) + buf_set_byte(b, 16450, 111) + buf_set_byte(b, 16451, 107) + buf_set_byte(b, 16452, 34) + buf_set_byte(b, 16453, 58) + buf_set_byte(b, 16454, 116) + buf_set_byte(b, 16455, 114) + buf_set_byte(b, 16456, 117) + buf_set_byte(b, 16457, 101) + buf_set_byte(b, 16458, 44) + buf_set_byte(b, 16459, 34) + buf_set_byte(b, 16460, 99) + buf_set_byte(b, 16461, 109) in
  let z2 = buf_set_byte(b, 16462, 100) + buf_set_byte(b, 16463, 34) + buf_set_byte(b, 16464, 58) + buf_set_byte(b, 16465, 34) + buf_set_byte(b, 16472, 34) + buf_set_byte(b, 16473, 44) + buf_set_byte(b, 16474, 34) + buf_set_byte(b, 16475, 112) + buf_set_byte(b, 16476, 97) + buf_set_byte(b, 16477, 114) + buf_set_byte(b, 16478, 116) + buf_set_byte(b, 16479, 115) + buf_set_byte(b, 16480, 34) + buf_set_byte(b, 16481, 58) + buf_set_byte(b, 16488, 44) + buf_set_byte(b, 16489, 34) + buf_set_byte(b, 16490, 98) + buf_set_byte(b, 16491, 121) + buf_set_byte(b, 16492, 116) + buf_set_byte(b, 16493, 101) + buf_set_byte(b, 16494, 115) + buf_set_byte(b, 16495, 34) + buf_set_byte(b, 16496, 58) + buf_set_byte(b, 16504, 44) in
  let z3 = buf_set_byte(b, 16505, 34) + buf_set_byte(b, 16506, 115) + buf_set_byte(b, 16507, 104) + buf_set_byte(b, 16508, 97) + buf_set_byte(b, 16509, 34) + buf_set_byte(b, 16510, 58) + buf_set_byte(b, 16511, 34) + buf_set_byte(b, 16520, 34) + buf_set_byte(b, 16521, 125) + buf_set_byte(b, 16522, 10) + buf_set_byte(b, 16528, 123) + buf_set_byte(b, 16529, 34) + buf_set_byte(b, 16530, 111) + buf_set_byte(b, 16531, 107) + buf_set_byte(b, 16532, 34) + buf_set_byte(b, 16533, 58) + buf_set_byte(b, 16534, 116) + buf_set_byte(b, 16535, 114) + buf_set_byte(b, 16536, 117) + buf_set_byte(b, 16537, 101) + buf_set_byte(b, 16538, 44) + buf_set_byte(b, 16539, 34) + buf_set_byte(b, 16540, 99) + buf_set_byte(b, 16541, 109) in
  let z4 = buf_set_byte(b, 16542, 100) + buf_set_byte(b, 16543, 34) + buf_set_byte(b, 16544, 58) + buf_set_byte(b, 16545, 34) + buf_set_byte(b, 16546, 115) + buf_set_byte(b, 16547, 101) + buf_set_byte(b, 16548, 108) + buf_set_byte(b, 16549, 102) + buf_set_byte(b, 16550, 116) + buf_set_byte(b, 16551, 101) + buf_set_byte(b, 16552, 115) + buf_set_byte(b, 16553, 116) + buf_set_byte(b, 16554, 34) + buf_set_byte(b, 16555, 125) + buf_set_byte(b, 16556, 10) + buf_set_byte(b, 16560, 123) + buf_set_byte(b, 16561, 34) + buf_set_byte(b, 16562, 111) + buf_set_byte(b, 16563, 107) + buf_set_byte(b, 16564, 34) + buf_set_byte(b, 16565, 58) + buf_set_byte(b, 16566, 102) + buf_set_byte(b, 16567, 97) + buf_set_byte(b, 16568, 108) in
  let z5 = buf_set_byte(b, 16569, 115) + buf_set_byte(b, 16570, 101) + buf_set_byte(b, 16571, 44) + buf_set_byte(b, 16572, 34) + buf_set_byte(b, 16573, 101) + buf_set_byte(b, 16574, 114) + buf_set_byte(b, 16575, 114) + buf_set_byte(b, 16576, 34) + buf_set_byte(b, 16577, 58) + buf_set_byte(b, 16578, 34) + buf_set_byte(b, 16584, 34) + buf_set_byte(b, 16585, 125) + buf_set_byte(b, 16586, 10) + buf_set_byte(b, 16592, 98) + buf_set_byte(b, 16593, 97) + buf_set_byte(b, 16594, 100) + buf_set_byte(b, 16595, 95) + buf_set_byte(b, 16596, 97) + buf_set_byte(b, 16597, 114) + buf_set_byte(b, 16598, 103) + buf_set_byte(b, 16599, 115) + buf_set_byte(b, 16608, 111) + buf_set_byte(b, 16609, 112) + buf_set_byte(b, 16610, 101) in
  b + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

effect(mmap)
fn init_strs_b(b:int) -> int =
  let z6 = buf_set_byte(b, 16611, 110) + buf_set_byte(b, 16612, 95) + buf_set_byte(b, 16613, 102) + buf_set_byte(b, 16614, 97) + buf_set_byte(b, 16615, 105) + buf_set_byte(b, 16616, 108) + buf_set_byte(b, 16617, 101) + buf_set_byte(b, 16618, 100) + buf_set_byte(b, 16624, 114) + buf_set_byte(b, 16625, 101) + buf_set_byte(b, 16626, 97) + buf_set_byte(b, 16627, 100) + buf_set_byte(b, 16628, 95) + buf_set_byte(b, 16629, 102) + buf_set_byte(b, 16630, 97) + buf_set_byte(b, 16631, 105) + buf_set_byte(b, 16632, 108) + buf_set_byte(b, 16633, 101) + buf_set_byte(b, 16634, 100) + buf_set_byte(b, 16640, 119) + buf_set_byte(b, 16641, 114) + buf_set_byte(b, 16642, 105) + buf_set_byte(b, 16643, 116) + buf_set_byte(b, 16644, 101) in
  let z7 = buf_set_byte(b, 16645, 95) + buf_set_byte(b, 16646, 102) + buf_set_byte(b, 16647, 97) + buf_set_byte(b, 16648, 105) + buf_set_byte(b, 16649, 108) + buf_set_byte(b, 16650, 101) + buf_set_byte(b, 16651, 100) + buf_set_byte(b, 16656, 110) + buf_set_byte(b, 16657, 111) + buf_set_byte(b, 16658, 95) + buf_set_byte(b, 16659, 112) + buf_set_byte(b, 16660, 97) + buf_set_byte(b, 16661, 114) + buf_set_byte(b, 16662, 116) + buf_set_byte(b, 16663, 115) + buf_set_byte(b, 16672, 98) + buf_set_byte(b, 16673, 117) + buf_set_byte(b, 16674, 102) + buf_set_byte(b, 16675, 95) + buf_set_byte(b, 16676, 111) + buf_set_byte(b, 16677, 118) + buf_set_byte(b, 16678, 101) + buf_set_byte(b, 16679, 114) + buf_set_byte(b, 16680, 102) in
  let z8 = buf_set_byte(b, 16681, 108) + buf_set_byte(b, 16682, 111) + buf_set_byte(b, 16683, 119) + buf_set_byte(b, 16688, 115) + buf_set_byte(b, 16689, 101) + buf_set_byte(b, 16690, 108) + buf_set_byte(b, 16691, 102) + buf_set_byte(b, 16692, 116) + buf_set_byte(b, 16693, 101) + buf_set_byte(b, 16694, 115) + buf_set_byte(b, 16695, 116) + buf_set_byte(b, 16696, 95) + buf_set_byte(b, 16697, 102) + buf_set_byte(b, 16698, 97) + buf_set_byte(b, 16699, 105) + buf_set_byte(b, 16700, 108) + buf_set_byte(b, 16704, 97) + buf_set_byte(b, 16705, 98) + buf_set_byte(b, 16706, 99) + buf_set_byte(b, 16712, 98) + buf_set_byte(b, 16713, 97) + buf_set_byte(b, 16714, 55) + buf_set_byte(b, 16715, 56) + buf_set_byte(b, 16716, 49) in
  let z9 = buf_set_byte(b, 16717, 54) + buf_set_byte(b, 16718, 98) + buf_set_byte(b, 16719, 102) + buf_set_byte(b, 16720, 56) + buf_set_byte(b, 16721, 102) + buf_set_byte(b, 16722, 48) + buf_set_byte(b, 16723, 49) + buf_set_byte(b, 16724, 99) + buf_set_byte(b, 16725, 102) + buf_set_byte(b, 16726, 101) + buf_set_byte(b, 16727, 97) + buf_set_byte(b, 16728, 52) + buf_set_byte(b, 16729, 49) + buf_set_byte(b, 16730, 52) + buf_set_byte(b, 16731, 49) + buf_set_byte(b, 16732, 52) + buf_set_byte(b, 16733, 48) + buf_set_byte(b, 16734, 100) + buf_set_byte(b, 16735, 101) + buf_set_byte(b, 16736, 53) + buf_set_byte(b, 16737, 100) + buf_set_byte(b, 16738, 97) + buf_set_byte(b, 16739, 101) + buf_set_byte(b, 16740, 50) in
  let z10 = buf_set_byte(b, 16741, 50) + buf_set_byte(b, 16742, 50) + buf_set_byte(b, 16743, 51) + buf_set_byte(b, 16744, 98) + buf_set_byte(b, 16745, 48) + buf_set_byte(b, 16746, 48) + buf_set_byte(b, 16747, 51) + buf_set_byte(b, 16748, 54) + buf_set_byte(b, 16749, 49) + buf_set_byte(b, 16750, 97) + buf_set_byte(b, 16751, 51) + buf_set_byte(b, 16752, 57) + buf_set_byte(b, 16753, 54) + buf_set_byte(b, 16754, 49) + buf_set_byte(b, 16755, 55) + buf_set_byte(b, 16756, 55) + buf_set_byte(b, 16757, 97) + buf_set_byte(b, 16758, 57) + buf_set_byte(b, 16759, 99) + buf_set_byte(b, 16760, 98) + buf_set_byte(b, 16761, 52) + buf_set_byte(b, 16762, 49) + buf_set_byte(b, 16763, 48) + buf_set_byte(b, 16764, 102) in
  let z11 = buf_set_byte(b, 16765, 102) + buf_set_byte(b, 16766, 54) + buf_set_byte(b, 16767, 49) + buf_set_byte(b, 16768, 102) + buf_set_byte(b, 16769, 50) + buf_set_byte(b, 16770, 48) + buf_set_byte(b, 16771, 48) + buf_set_byte(b, 16772, 49) + buf_set_byte(b, 16773, 53) + buf_set_byte(b, 16774, 97) + buf_set_byte(b, 16775, 100) + buf_set_byte(b, 16784, 112) + buf_set_byte(b, 16785, 48) + buf_set_byte(b, 16786, 49) + buf_set_byte(b, 16787, 46) + buf_set_byte(b, 16788, 103) + buf_set_byte(b, 16789, 115) + buf_set_byte(b, 16792, 112) + buf_set_byte(b, 16793, 48) + buf_set_byte(b, 16794, 50) + buf_set_byte(b, 16795, 46) + buf_set_byte(b, 16796, 103) + buf_set_byte(b, 16797, 115) in
  b + ((z6 + z7 + z8 + z9 + z10 + z11) & 0);

effect(mmap)
fn init_strs(b:int) -> int =
  init_strs_b(init_strs_a(b));

// ---- path join ----
effect(mmap)
fn join2(b:int, dst:int, a:int, bb:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, a, 508) in
  let p1 = buf_app_u8(b, dst, p0, 47, 508) in
  let p2 = buf_app_cstr(b, dst, p1, bb, 508) in
  p2 >= 0 ? b : b;

// ---- check .gs suffix ----
effect(mmap)
fn ends_with_gs(b:int, off:int) -> int =
  let n = slen_at(b, off, 120) in
  n < 4 ? 0 :
  ((buf_byte(b, off + n - 3) & 255) == 46 &&
   (buf_byte(b, off + n - 2) & 255) == 103 &&
   (buf_byte(b, off + n - 1) & 255) == 115) ? 1 : 0;

// ---- link-dir: getdents64 -> sort -> concatenate ----
effect(mmap)
fn dir_entry_step(b:int, _k:int) -> int =
  let off = bslice_get_u64_le(b, 2132) in
  let dlen = bslice_get_u64_le(b, 2140) in
  off >= dlen ? b :
  (let rec = 24576 + off in
   let reclen = rd16(b, rec + 16) in
   let name_off = rec + 19 in
   let cnt = bslice_get_u64_le(b, 2100) in
   let ok_gs = ends_with_gs(b, name_off) in
   let b1 = (ok_gs == 1 && cnt < 128) ?
     (let dst = 40960 + cnt * 128 in
      let nlen = slen_at(b, name_off, 126) in
      let bb = (b + (bslice_copy_n(b, dst, b, name_off, nlen) & 0)) in
      let z0 = buf_set_byte(bb, dst + nlen, 0) + bslice_put_u64_le(bb, 2100, cnt + 1) in
      bb + (z0 & 0)) : b in
   let z1 = bslice_put_u64_le(b1, 2132, off + (reclen > 0 ? reclen : dlen)) in
   b1 + (z1 & 0));

effect(mmap, fs_ro)
fn dir_read_loop(b:int, _k:int) -> int =
  let fd = bslice_get_u64_le(b, 2124) in
  let n = sys_getdents64(fd, b + 24576, 16384) in
  n <= 0 ? b :
  (let z = bslice_put_u64_le(b, 2132, 0) + bslice_put_u64_le(b, 2140, n) in
   iterate(dir_entry_step, 512, b + (z & 0)));

effect(mmap)
fn sort_inner_step(b:int, _k:int) -> int =
  let j = bslice_get_u64_le(b, 2180) in
  let i = bslice_get_u64_le(b, 2172) in
  let cnt = bslice_get_u64_le(b, 2100) in
  j >= cnt ? b :
  (let ai = 40960 + i * 128 in
   let aj = 40960 + j * 128 in
   let c = scmp_at(b, ai, aj, 128) in
   let b1 = c > 0 ?
     (let bs = (b + (bslice_copy_n(b, 57344, b, ai, 128) & 0)) in
      let bs2 = (bs + (bslice_copy_n(bs, ai, bs, aj, 128) & 0)) in
      (bs2 + (bslice_copy_n(bs2, aj, bs2, 57344, 128) & 0))) : b in
   let z = bslice_put_u64_le(b1, 2180, j + 1) in
   b1 + (z & 0));

effect(mmap)
fn sort_outer_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2172) in
  let cnt = bslice_get_u64_le(b, 2100) in
  i >= cnt ? b :
  (let z = bslice_put_u64_le(b, 2180, i + 1) in
   let b1 = iterate(sort_inner_step, 128, b + (z & 0)) in
   let z2 = bslice_put_u64_le(b1, 2172, i + 1) in
   b1 + (z2 & 0));

effect(mmap, openat, read, close)
fn append_part_file(b:int, path_off:int) -> int =
  let err = bslice_get_u64_le(b, 2164) in
  err != 0 ? b :
  (let out_len = bslice_get_u64_le(b, 2108) in
   let out_cap = bslice_get_u64_le(b, 2116) in
   let avail = out_cap - out_len in
   avail <= 0 ? (let z = bslice_put_u64_le(b, 2164, 5) in b + (z & 0)) :
   (let n = read_file_into(b, path_off, 262144 + out_len, avail) in
    n < 0 ? (let z = bslice_put_u64_le(b, 2164, 2) in b + (z & 0)) :
    (n == avail ? (let z = bslice_put_u64_le(b, 2164, 5) in b + (z & 0)) :
     (let z = bslice_put_u64_le(b, 2108, out_len + n) in b + (z & 0)))));

effect(mmap, openat, read, close)
fn link_dir_step(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 2100) in
  i >= cnt ? b :
  (let b1 = join2(b, 9216, 8192, 40960 + i * 128) in
   append_part_file(b1, 9216));

effect(mmap, openat, getdents64, read, write, close, getpid, rename, unlink)
fn cmd_link_dir(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 16592, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let fd = sys_openat(-100, b2 + 8192, 589824, 0) in
   fd < 0 ? emit_err_json(b2, 16608, 1) :
   (let z0 = bslice_put_u64_le(b2, 2100, 0) + bslice_put_u64_le(b2, 2108, 0) + bslice_put_u64_le(b2, 2116, 4194304) + bslice_put_u64_le(b2, 2124, fd) + bslice_put_u64_le(b2, 2164, 0) in
    let b3 = iterate(dir_read_loop, 64, b2 + (z0 & 0)) in
    let cl = sys_close(fd) in
    let cnt = bslice_get_u64_le(b3, 2100) in
    cnt <= 0 ? emit_err_json(b3, 16656, 3) :
    (let z1 = bslice_put_u64_le(b3, 2172, 0) in
     let b4 = iterate(sort_outer_step, 128, b3 + (z1 & 0)) in
     let b5 = iterate(link_dir_step, cnt, b4) in
     let err = bslice_get_u64_le(b5, 2164) in
     err != 0 ? emit_err_json(b5, err == 5 ? 16672 : 16624, 4) :
     (let out_len = bslice_get_u64_le(b5, 2108) in
      let b6 = sha256_hex_at(b5, 262144, out_len, 13184) in
      let wrc = write_file_atomic(b6, 8704, 262144, out_len) in
      wrc != 0 ? emit_err_json(b6, 16640, 5) :
      emit_ok_json(b6, 16408, cnt, out_len, 13184)))));

// ---- link-list: read manifest lines -> concatenate ----
effect(mmap)
fn skip_ws_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 2148) in
  let l = bslice_get_u64_le(b, 2156) in
  p >= l ? b :
  (let c = buf_byte(b, 131072 + p) & 255 in
   (c == 10 || c == 13 || c == 32 || c == 9) ? (let z = bslice_put_u64_le(b, 2148, p + 1) in b + (z & 0)) : b);

effect(mmap)
fn read_line_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 2148) in
  let l = bslice_get_u64_le(b, 2156) in
  let cl = bslice_get_u64_le(b, 2188) in
  p >= l ? b :
  (let c = buf_byte(b, 131072 + p) & 255 in
   (c == 10 || c == 13) ? b :
   (let z = (cl < 500 ? buf_set_byte(b, 9216 + cl, c) + bslice_put_u64_le(b, 2188, cl + 1) : 0) + bslice_put_u64_le(b, 2148, p + 1) in
    b + (z & 0)));

effect(mmap, openat, read, close)
fn link_list_step(b:int, _k:int) -> int =
  let err = bslice_get_u64_le(b, 2164) in
  let p = bslice_get_u64_le(b, 2148) in
  let l = bslice_get_u64_le(b, 2156) in
  (err != 0 || p >= l) ? b :
  (let b1 = iterate(skip_ws_step, 128, b) in
   let p1 = bslice_get_u64_le(b1, 2148) in
   p1 >= l ? b1 :
   (let z0 = bslice_put_u64_le(b1, 2188, 0) in
    let b2 = iterate(read_line_step, 512, b1 + (z0 & 0)) in
    let cl = bslice_get_u64_le(b2, 2188) in
    let z1 = buf_set_byte(b2, 9216 + cl, 0) in
    let b3 = b2 + (z1 & 0) in
    (cl == 0 || (buf_byte(b3, 9216) & 255) == 35) ? b3 :
    (let b4 = append_part_file(b3, 9216) in
     let z2 = bslice_put_u64_le(b4, 2100, bslice_get_u64_le(b4, 2100) + 1) in
     b4 + (z2 & 0))));

effect(mmap, openat, read, write, close, getpid, rename, unlink)
fn cmd_link_list(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 16592, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let mlen = read_file_into(b2, 8192, 131072, 65000) in
   mlen < 0 ? emit_err_json(b2, 16608, 1) :
   (let z0 = bslice_put_u64_le(b2, 2100, 0) + bslice_put_u64_le(b2, 2108, 0) + bslice_put_u64_le(b2, 2116, 4194304) + bslice_put_u64_le(b2, 2148, 0) + bslice_put_u64_le(b2, 2156, mlen) + bslice_put_u64_le(b2, 2164, 0) in
    let b3 = iterate(link_list_step, 512, b2 + (z0 & 0)) in
    let err = bslice_get_u64_le(b3, 2164) in
    err != 0 ? emit_err_json(b3, err == 5 ? 16672 : 16624, 4) :
    (let cnt = bslice_get_u64_le(b3, 2100) in
     let out_len = bslice_get_u64_le(b3, 2108) in
     cnt <= 0 ? emit_err_json(b3, 16656, 3) :
     (let b4 = sha256_hex_at(b3, 262144, out_len, 13184) in
      let wrc = write_file_atomic(b4, 8704, 262144, out_len) in
      wrc != 0 ? emit_err_json(b4, 16640, 5) :
      emit_ok_json(b4, 16392, cnt, out_len, 13184)))));

// ---- selftest ----
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  let b1 = sha256_hex_at(b, 16704, 3, 13184) in
  let h_ok = memeq_at(b1, 13184, 16712, 64) in
  let c_ok = scmp_at(b1, 16784, 16792, 16) < 0 ? 1 : 0 in
  let e_ok = ends_with_gs(b1, 16784) == 1 ? 1 : 0 in
  (h_ok == 1 && c_ok == 1 && e_ok == 1) ?
    (let bo = out_reset(b1) in
     let bo1 = out_cstr(bo, 16528) in
     let fl = out_flush(bo1, 1) in
     0) :
    emit_err_json(b1, 16688, 1);

effect(mmap, openat, getdents64, unlink, rename, getpid, read, write, close, exit_group)
fn dispatch_main(b:int) -> int =
  let b0 = init_strs(init_sha(b)) in
  cli_argc() < 2 ? emit_err_json(b0, 16592, 2) :
  (let b1 = copy_argv(b0, 1, 12672) in
   seq_at(b1, 12672, 16392, 32) != 0 ? cmd_link_list(b1) :
   seq_at(b1, 12672, 16408, 32) != 0 ? cmd_link_dir(b1) :
   seq_at(b1, 12672, 16424, 32) != 0 ? cmd_selftest(b1) :
   emit_err_json(b1, 16592, 2));

effect(mmap, openat, getdents64, unlink, rename, getpid, read, write, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(8388608) in
  dispatch_main(b);
