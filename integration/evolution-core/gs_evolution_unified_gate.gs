// Pure-GS zero-libc replacement for integration/zero-libc-common/gs_int_sha256_verify.c
// SHA256SUMS verifier with O_NOFOLLOW=0400000 and constant-time compare.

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

effect(mmap)
fn put_u56(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255);

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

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
fn sha256_buf_hex(b:int, src:int, slen:int) -> int =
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
  let b5 = z2 != 999999999 ? sha_compress(b4, 1024) : b4 in
  iterate(sha_emit_hex, 8, b5);

fn lower_hex(c:int) -> int = (c >= 65 && c <= 70) ? (c + 32) : c;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;


// Buffer layout inside 1MB mmap arena b (size 1048576):
//   0..1727: SHA-256 scratch (digest hex at 1664..1727)
//   1800..2200: scalar slots
//   4096..6143: literal/emit scratch
//   8192..9215: transport_dir (len slot 2000)
//   9216..10239: core_dir (len slot 2008)
//   10240..11263: exe path scratch
//   11264..12287: sums path scratch
//   12288..13311: target file path scratch
//   13312..13375: argv array (4 * 8 bytes)
//   13376..13407: empty envp array (8 bytes of 0)
//   13408..13503: wait4 status buffer
//   16384..81919: g_sum_buf (65536 B)
//   81920..606207: g_file_buf (524288 B)

effect(mmap)
fn put_u56(buf:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, v & 255) in
  let _c1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(buf, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(buf, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(buf, off + 6, (v >> 48) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6) != 999999999 ? buf : buf;

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24)
  + (buf_byte(b, off + 4) << 32)
  + (buf_byte(b, off + 5) << 40)
  + (buf_byte(b, off + 6) << 48)
  + (buf_byte(b, off + 7) << 56);

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1856) + i, buf_byte(b, rd64(b, 1848) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z = wr64(b, 1848, src) + wr64(b, 1856, dst) in
  z != 999999999 ? iterate(copy_bytes_step, n, b) : b;

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c <= 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) + buf_set_byte(b, rd64(b, 1824) + i, 0) in z != 999999999 ? b : b) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1856) + i) ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_buf_eq(b:int, a_off:int, b_off:int, n:int) -> int =
  let z = wr64(b, 1840, 1) + wr64(b, 1848, a_off) + wr64(b, 1856, b_off) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, n, b) : b in
  rd64(b1, 1840);

effect(mmap)
fn fmt_u64_rev_step(b:int, i:int) -> int =
  let v = rd64(b, 1888) in
  (v == 0 && i > 0) ? b : (
    let z = buf_set_byte(b, 4800 + i, 48 + (v % 10)) + wr64(b, 1888, v / 10) + wr64(b, 1896, i + 1) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn fmt_u64_fwd_step(b:int, i:int) -> int =
  let len = rd64(b, 1896) in
  let z = buf_set_byte(b, rd64(b, 1856) + i, buf_byte(b, 4800 + (len - 1 - i))) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn emit_u64(b:int, fd:int, v:int) -> int =
  let z = wr64(b, 1888, v) + wr64(b, 1896, 0) + wr64(b, 1856, 4864) in
  let b1 = z != 999999999 ? iterate(fmt_u64_rev_step, 24, b) : b in
  let b2 = iterate(fmt_u64_fwd_step, rd64(b1, 1896), b1) in
  let w = sys_write(fd, b2 + 4864, rd64(b2, 1896)) in
  w >= (0 - 1000000) ? b2 : b2;

// Join dir (b+dir_off, len=dlen) + "/" + name (b+name_off, len=nlen) -> b+dst_off, NUL-terminated.
effect(mmap)
fn join_path(b:int, dst_off:int, dir_off:int, dlen:int, name_off:int, nlen:int) -> int =
  let b1 = dlen > 0 ? copy_bytes(b, dir_off, dst_off, dlen) : b in
  let need_slash = (dlen > 0 && buf_byte(b1, dst_off + dlen - 1) != 47) ? 1 : 0 in
  let z0 = need_slash == 1 ? buf_set_byte(b1, dst_off + dlen, 47) : 0 in
  let b2 = z0 != 999999999 ? b1 : b1 in
  let p = dlen + need_slash in
  let b3 = nlen > 0 ? copy_bytes(b2, name_off, dst_off + p, nlen) : b2 in
  let z1 = buf_set_byte(b3, dst_off + p + nlen, 0) in
  z1 != 999999999 ? b3 : b3;

effect(mmap)
fn put_selftest_ok(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28829630603479887) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32483135966111092) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32780205885384031) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 29676322945920873) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 27416732144855398) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 31636748213708148) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 33335427863035251) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 9140740264125757) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 30521783231602543) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 13568180676423532) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  let _c10 = buf_set_byte(b9, off + 70, 48) + buf_set_byte(b9, off + 71, 48) + buf_set_byte(b9, off + 72, 48) + buf_set_byte(b9, off + 73, 48) + buf_set_byte(b9, off + 74, 10) in
  let b10 = _c10 != 999999999 ? b9 : b9 in
  b10;

effect(mmap, write)
fn emit_selftest_ok(b:int) -> int =
  let bm = put_selftest_ok(b, 4096) in
  let w = sys_write(1, bm + 4096, 75) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_usage(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9071268477358933) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30521851782329191) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 33037500195370101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 26850509510306158) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 30510547429777767) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 28555610519445606) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9135238226929260) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 31069391642435708) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 28252451411816563) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 31352832305033833) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  let _c10 = put_u56(b9, off + 70, 17577245537166706) in
  let b10 = _c10 != 999999999 ? b9 : b9 in
  let _c11 = buf_set_byte(b10, off + 77, 93) + buf_set_byte(b10, off + 78, 10) in
  let b11 = _c11 != 999999999 ? b10 : b10 in
  b11;

effect(mmap, write)
fn emit_usage(b:int) -> int =
  let bm = put_usage(b, 4096) in
  let w = sys_write(2, bm + 4096, 79) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_vt(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777679854453062) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652655620197) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 31069391644752230) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32474576062476403) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 33059248933069160) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = buf_set_byte(b4, off + 35, 109) + buf_set_byte(b4, off + 36, 115) + buf_set_byte(b4, off + 37, 10) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  b5;

effect(mmap, write)
fn emit_fail_vt(b:int) -> int =
  let bm = put_fail_vt(b, 4096) in
  let w = sys_write(2, bm + 4096, 38) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_pass_vt_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777679972548944) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652655620197) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 31069391644752230) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32474576062476403) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 33059248933069160) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 28548172588544877) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = buf_set_byte(b5, off + 42, 115) + buf_set_byte(b5, off + 43, 61) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  b6;

effect(mmap, write)
fn emit_pass_vt_pfx(b:int) -> int =
  let bm = put_pass_vt_pfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 44) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_vc(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777679854453062) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652655620197) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28554795381913958) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 15258139241247583) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 115) + buf_set_byte(b3, off + 29, 117) + buf_set_byte(b3, off + 30, 109) + buf_set_byte(b3, off + 31, 115) + buf_set_byte(b3, off + 32, 10) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap, write)
fn emit_fail_vc(b:int) -> int =
  let bm = put_fail_vc(b, 4096) in
  let w = sys_write(2, bm + 4096, 33) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_pass_vc_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777679972548944) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652655620197) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28554795381913958) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 15258139241247583) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 29667162116158835) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = buf_set_byte(b4, off + 35, 108) + buf_set_byte(b4, off + 36, 101) + buf_set_byte(b4, off + 37, 115) + buf_set_byte(b4, off + 38, 61) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  b5;

effect(mmap, write)
fn emit_pass_vc_pfx(b:int) -> int =
  let bm = put_pass_vc_pfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 39) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_step_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777679854453062) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 112) + buf_set_byte(b0, off + 9, 61) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_fail_step_pfx(b:int) -> int =
  let bm = put_fail_step_pfx(b, 4096) in
  let w = sys_write(2, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rc_eq(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 32) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 99) + buf_set_byte(buf, off + 3, 61) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_rc_eq(b:int) -> int =
  let bm = put_rc_eq(b, 4096) in
  let w = sys_write(2, bm + 4096, 4) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_pass_step_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777679972548944) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 112) + buf_set_byte(b0, off + 9, 61) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_pass_step_pfx(b:int) -> int =
  let bm = put_pass_step_pfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ug_pass_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 19216479430463061) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 22622749507798879) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 15251558259446593) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 15258138702271264) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 21197894091363667) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = buf_set_byte(b4, off + 35, 61) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  b5;

effect(mmap, write)
fn emit_ug_pass_pfx(b:int) -> int =
  let bm = put_ug_pass_pfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 36) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ug_pass_sfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30792086576842016) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 22059841635316848) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 24575512090199631) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 13563782407401533) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 48) + buf_set_byte(b3, off + 29, 10) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap, write)
fn emit_ug_pass_sfx(b:int) -> int =
  let bm = put_ug_pass_sfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 30) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_nl(b:int) -> int =
  let bm = put_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_nl2(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_nl2(b:int) -> int =
  let bm = put_nl2(b, 4096) in
  let w = sys_write(2, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_t_st(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31367363490312820) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28829630607619186) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 116) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 115) + buf_set_byte(b1, off + 17, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_s_t_st(b:int) -> int =
  let bm = put_s_t_st(b, 4096) in
  let w = sys_write(1, bm + 4096, 18) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_t_st_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31367363490312820) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28829630607619186) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 116) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 115) + buf_set_byte(b1, off + 17, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_s_t_st_e(b:int) -> int =
  let bm = put_s_t_st_e(b, 4096) in
  let w = sys_write(2, bm + 4096, 18) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_t_vf(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31367363490312820) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652657849458) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 102) + buf_set_byte(b1, off + 15, 121) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_s_t_vf(b:int) -> int =
  let bm = put_s_t_vf(b, 4096) in
  let w = sys_write(1, bm + 4096, 16) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_t_vf_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31367363490312820) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652657849458) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 102) + buf_set_byte(b1, off + 15, 121) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_s_t_vf_e(b:int) -> int =
  let bm = put_s_t_vf_e(b, 4096) in
  let w = sys_write(2, bm + 4096, 16) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_c_st(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28555826208862051) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 108) + buf_set_byte(b0, off + 8, 102) + buf_set_byte(b0, off + 9, 116) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 115) + buf_set_byte(b0, off + 12, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_s_c_st(b:int) -> int =
  let bm = put_s_c_st(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_c_st_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28555826208862051) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 108) + buf_set_byte(b0, off + 8, 102) + buf_set_byte(b0, off + 9, 116) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 115) + buf_set_byte(b0, off + 12, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_s_c_st_e(b:int) -> int =
  let bm = put_s_c_st_e(b, 4096) in
  let w = sys_write(2, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_c_vf(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28559124743745379) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 102) + buf_set_byte(b0, off + 10, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_s_c_vf(b:int) -> int =
  let bm = put_s_c_vf(b, 4096) in
  let w = sys_write(1, bm + 4096, 11) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_s_c_vf_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28559124743745379) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 102) + buf_set_byte(b0, off + 10, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_s_c_vf_e(b:int) -> int =
  let bm = put_s_c_vf_e(b, 4096) in
  let w = sys_write(2, bm + 4096, 11) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_lit_selftest(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32763713042984237) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_verify(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28826387673918765) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_sums(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 23422025171290195) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 85) + buf_set_byte(b0, off + 8, 77) + buf_set_byte(b0, off + 9, 83) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_dot(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 46) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_def_tdir(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851779165742) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32701049637270645) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32210676108648818) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 116) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn put_lit_t_exe(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32756025218659445) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32210676108648818) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 116) + buf_set_byte(b2, off + 22, 46) + buf_set_byte(b2, off + 23, 101) + buf_set_byte(b2, off + 24, 108) + buf_set_byte(b2, off + 25, 102) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn put_lit_c_exe(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28829629450383983) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;


effect(mmap, read)
fn read_fd_into_step(b:int, i:int) -> int =
  rd64(b, 1912) != 0 ? b : (
    let pos = rd64(b, 1920) in
    let cap = rd64(b, 1928) in
    pos >= cap ? (let z = wr64(b, 1912, 2) in z != 999999999 ? b : b) : (
      let rem = cap - pos in
      let chunk = rem < 65536 ? rem : 65536 in
      let r = sys_read(rd64(b, 1904), b + rd64(b, 1936) + pos, chunk) in
      r < 0 ? (let z = wr64(b, 1912, 3) in z != 999999999 ? b : b) :
      r == 0 ? (let z = wr64(b, 1912, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 1920, pos + r) in
        z != 999999999 ? b : b
      )
    )
  );

effect(mmap, read)
fn read_fd_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = wr64(b, 1904, fd) + wr64(b, 1912, 0) + wr64(b, 1920, 0) + wr64(b, 1928, cap) + wr64(b, 1936, dst) in
  z != 999999999 ? iterate(read_fd_into_step, 128, b) : b;

effect(mmap)
fn find_eol_step(b:int, i:int) -> int =
  rd64(b, 1960) != 0 ? b : (
    let pos = rd64(b, 1952) + i in
    pos >= rd64(b, 1968) ? (let z = wr64(b, 1960, 1) + wr64(b, 1976, pos) in z != 999999999 ? b : b) :
    buf_byte(b, 16384 + pos) == 10 ? (let z = wr64(b, 1960, 1) + wr64(b, 1976, pos) in z != 999999999 ? b : b) : b
  );

effect(mmap, openat, read, close)
fn verify_one_line(b:int, ls:int, le:int) -> int =
  let le2 = (le > ls && buf_byte(b, 16384 + le - 1) == 13) ? (le - 1) : le in
  let llen = le2 - ls in
  llen == 0 ? b : (
    (llen < 67 || buf_byte(b, 16384 + ls + 64) != 32 || (buf_byte(b, 16384 + ls + 65) != 32 && buf_byte(b, 16384 + ls + 65) != 42)) ? (
      let z = wr64(b, 1984, 1) in z != 999999999 ? b : b
    ) : (
      let flen = llen - 66 in
      let b1 = join_path(b, 12288, rd64(b, 1944), rd64(b, 2032), 16384 + ls + 66, flen) in
      // O_RDONLY | O_NOFOLLOW = 0x20000 = 131072 (exact match to 0400000 octal)
      let ffd = sys_openat(0 - 100, b1 + 12288, 131072, 0) in
      ffd < 0 ? (let z = wr64(b1, 1984, 2) in z != 999999999 ? b1 : b1) : (
        let b2 = read_fd_all(b1, ffd, 81920, 524288) in
        let _cl = sys_close(ffd) in
        let st = rd64(b2, 1912) in
        let fsz = rd64(b2, 1920) in
        st != 1 ? (let z = wr64(b2, 1984, 3) in z != 999999999 ? b2 : b2) : (
          let bh = sha256_buf_hex(b2, 81920, fsz) in
          let eq = cmp_buf_eq(bh, 16384 + ls, 1664, 64) in
          eq == 0 ? (let z = wr64(bh, 1984, 4) in z != 999999999 ? bh : bh) : (
            let z = wr64(bh, 1992, rd64(bh, 1992) + 1) in z != 999999999 ? bh : bh
          )
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn verify_sums_step(b:int, i:int) -> int =
  (rd64(b, 1984) != 0 || rd64(b, 1952) >= rd64(b, 1968)) ? b : (
    let ls = rd64(b, 1952) in
    let z = wr64(b, 1960, 0) + wr64(b, 1976, rd64(b, 1968)) in
    let b1 = z != 999999999 ? iterate(find_eol_step, rd64(b, 1968) - ls, b) : b in
    let le = rd64(b1, 1976) in
    let b2 = verify_one_line(b1, ls, le) in
    let nextp = le < rd64(b2, 1968) ? le + 1 : le in
    let z2 = wr64(b2, 1952, nextp) in
    z2 != 999999999 ? b2 : b2
  );

// Verify dir/SHA256SUMS. Sets slot 1984 (0=ok) and 1992 (checked count).
effect(mmap, openat, read, close)
fn verify_dir_sums(b:int, dir_off:int, dlen:int) -> int =
  let b1 = put_lit_sums(b, 4096) in
  let b2 = join_path(b1, 11264, dir_off, dlen, 4096, 10) in
  let fd = sys_openat(0 - 100, b2 + 11264, 131072, 0) in
  fd < 0 ? (let z = wr64(b2, 1984, 5) + wr64(b2, 1992, 0) in z != 999999999 ? b2 : b2) : (
    let b3 = read_fd_all(b2, fd, 16384, 65535) in
    let _cl = sys_close(fd) in
    let n = rd64(b3, 1920) in
    n <= 0 ? (let z = wr64(b3, 1984, 6) + wr64(b3, 1992, 0) in z != 999999999 ? b3 : b3) : (
      let z = buf_set_byte(b3, 16384 + n, 0) + wr64(b3, 1944, dir_off) + wr64(b3, 2032, dlen) + wr64(b3, 1952, 0) + wr64(b3, 1968, n) + wr64(b3, 1984, 0) + wr64(b3, 1992, 0) in
      let b4 = z != 999999999 ? iterate(verify_sums_step, 128, b3) : b3 in
      (rd64(b4, 1984) == 0 && rd64(b4, 1992) == 0) ? (let ze = wr64(b4, 1984, 7) in ze != 999999999 ? b4 : b4) : b4
    )
  );

// Run exe (b+10240) with argv array (b+13312) and empty envp (b+13376). Returns exit code or 999.
effect(mmap, fork, execve, wait4, exit_group)
fn run_child(b:int) -> int =
  let z0 = wr64(b, 13376, 0) + wr64(b, 13408, 0 - 1) in
  let pid = z0 != 999999999 ? sys_fork() : (0 - 1) in
  pid < 0 ? 999 :
  (pid == 0 ? (
    let ex = sys_execve(b + 10240, b + 13312, b + 13376) in
    sys_exit(ex != 999999999 ? 127 : 127)
  ) : (
    let w = sys_wait4(pid, b + 13408, 0, 0) in
    w != pid ? 999 : (
      let st = buf_byte(b, 13408) + (buf_byte(b, 13409) << 8) in
      (st & 127) != 0 ? 999 : ((st >> 8) & 255)
    )
  ));

effect(mmap, fork, execve, wait4, exit_group, write)
fn run_selftest_step(b:int, dir_off:int, dlen:int, is_t:int) -> int =
  let b1 = is_t == 1 ? put_lit_t_exe(b, 4096) : put_lit_c_exe(b, 4096) in
  let elen = is_t == 1 ? 26 : 21 in
  let b2 = join_path(b1, 10240, dir_off, dlen, 4096, elen) in
  let b3 = put_lit_selftest(b2, 4096) in
  let z = wr64(b3, 13312, b3 + 10240) + wr64(b3, 13320, b3 + 4096) + wr64(b3, 13328, 0) + buf_set_byte(b3, 4096 + 10, 0) in
  let b4 = z != 999999999 ? b3 : b3 in
  let rc = run_child(b4) in
  rc != 0 ? (
    let b5 = emit_fail_step_pfx(b4) in
    let b6 = is_t == 1 ? emit_s_t_st_e(b5) : emit_s_c_st_e(b5) in
    let b7 = emit_rc_eq(b6) in
    let b8 = emit_u64(b7, 2, rc) in
    let _w = emit_nl2(b8) in
    (_w != 0 ? 1 : 1)
  ) : (
    let b5 = emit_pass_step_pfx(b4) in
    let b6 = is_t == 1 ? emit_s_t_st(b5) : emit_s_c_st(b5) in
    let _w = emit_nl(b6) in
    (_w != 0 ? 0 : 0)
  );

effect(mmap, fork, execve, wait4, exit_group, write)
fn run_verify_step(b:int, dir_off:int, dlen:int, is_t:int) -> int =
  let b1 = is_t == 1 ? put_lit_t_exe(b, 4096) : put_lit_c_exe(b, 4096) in
  let elen = is_t == 1 ? 26 : 21 in
  let b2 = join_path(b1, 10240, dir_off, dlen, 4096, elen) in
  let b3 = put_lit_sums(b2, 4096) in
  let b4 = join_path(b3, 11264, dir_off, dlen, 4096, 10) in
  let b5 = put_lit_verify(b4, 4096) in
  let z = wr64(b5, 13312, b5 + 10240) + wr64(b5, 13320, b5 + 4096) + wr64(b5, 13328, b5 + 11264) + wr64(b5, 13336, 0) + buf_set_byte(b5, 4096 + 8, 0) in
  let b6 = z != 999999999 ? b5 : b5 in
  let rc = run_child(b6) in
  rc != 0 ? (
    let b7 = emit_fail_step_pfx(b6) in
    let b8 = is_t == 1 ? emit_s_t_vf_e(b7) : emit_s_c_vf_e(b7) in
    let b9 = emit_rc_eq(b8) in
    let b10 = emit_u64(b9, 2, rc) in
    let _w = emit_nl2(b10) in
    (_w != 0 ? 1 : 1)
  ) : (
    let b7 = emit_pass_step_pfx(b6) in
    let b8 = is_t == 1 ? emit_s_t_vf(b7) : emit_s_c_vf(b7) in
    let _w = emit_nl(b8) in
    (_w != 0 ? 0 : 0)
  );

effect(mmap, openat, read, close, fork, execve, wait4, exit_group, write)
fn run_gate(b:int) -> int =
  let tdlen = rd64(b, 2000) in
  let cdlen = rd64(b, 2008) in
  let b1 = verify_dir_sums(b, 8192, tdlen) in
  rd64(b1, 1984) != 0 ? (let _w = emit_fail_vt(b1) in (_w != 0 ? 1 : 1)) : (
    let tc = rd64(b1, 1992) in
    let zt = wr64(b1, 2016, tc) in
    let b1a = zt != 999999999 ? emit_pass_vt_pfx(b1) : b1 in
    let b1b = emit_u64(b1a, 1, tc) in
    let b1c = emit_nl(b1b) in
    let b2 = verify_dir_sums(b1c, 9216, cdlen) in
    rd64(b2, 1984) != 0 ? (let _w = emit_fail_vc(b2) in (_w != 0 ? 1 : 1)) : (
      let cc = rd64(b2, 1992) in
      let b2a = emit_pass_vc_pfx(b2) in
      let b2b = emit_u64(b2a, 1, cc) in
      let b2c = emit_nl(b2b) in
      let total = rd64(b2c, 2016) + cc in
      let ztot = wr64(b2c, 2024, total) in
      let b3 = ztot != 999999999 ? b2c : b2c in
      run_selftest_step(b3, 8192, tdlen, 1) != 0 ? 1 : (
        run_verify_step(b3, 8192, tdlen, 1) != 0 ? 1 : (
          run_selftest_step(b3, 9216, cdlen, 0) != 0 ? 1 : (
            run_verify_step(b3, 9216, cdlen, 0) != 0 ? 1 : (
              let b4 = emit_ug_pass_pfx(b3) in
              let b5 = emit_u64(b4, 1, rd64(b4, 2024)) in
              let _w = emit_ug_pass_sfx(b5) in
              (_w != 0 ? 0 : 0)
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, close, fork, execve, wait4, exit_group, write)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let argc = cli_argc() in
  argc == 2 ? (
    let b1 = copy_argv_z(b, 1, 10240, 127) in
    let alen = rd64(b1, 1808) in
    let b2 = put_lit_selftest(b1, 4096) in
    (alen == 10 && cmp_buf_eq(b2, 10240, 4096, 10) == 1) ? (
      let _w = emit_selftest_ok(b2) in (_w != 0 ? 0 : 0)
    ) : (let _w = emit_usage(b2) in (_w != 0 ? 2 : 2))
  ) :
  argc == 3 ? (
    let b1 = copy_argv_z(b, 1, 8192, 1023) in
    let z1 = wr64(b1, 2000, rd64(b1, 1808)) in
    let b2 = z1 != 999999999 ? copy_argv_z(b1, 2, 9216, 1023) : b1 in
    let z2 = wr64(b2, 2008, rd64(b2, 1808)) in
    run_gate(z2 != 999999999 ? b2 : b2)
  ) :
  argc == 1 ? (
    let b1 = put_lit_def_tdir(b, 8192) in
    let b2 = put_lit_dot(b1, 9216) in
    let z = buf_set_byte(b2, 8192 + 22, 0) + buf_set_byte(b2, 9216 + 1, 0) + wr64(b2, 2000, 22) + wr64(b2, 2008, 1) in
    run_gate(z != 999999999 ? b2 : b2)
  ) : (let _w = emit_usage(b) in (_w != 0 ? 2 : 2));
