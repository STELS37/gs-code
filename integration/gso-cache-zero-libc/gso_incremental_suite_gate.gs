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

// Memory map:
//   0: read total
//   8: read stop
//  16: fd
//  24: read dst
//  32: read cap
//  40: mlen
//  48: dlen
//  56: ok
//  64: fail
//  72: pos
//  80: end
//  88: copy stop
//  96: cmp diff
// 104: copy len
// 112: hex bad
// 2048..3071: mpath
// 3072..3583: dir
// 5120..6143: full path
// 4096..4351: msg buf
// 65536..131071: manifest (65536)
// 131072..393215: filebuf (262144)

effect(mmap, read)
fn read_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 16) in
  let dst = rd64(b, 24) in
  let cap = rd64(b, 32) in
  let tot = rd64(b, 0) in
  let z = (st != 0 || tot >= cap) ? 0 :
    (let n = sys_read(fd, b + dst + tot, cap - tot) in
     n < 0 ? wr64(b, 8, 2) : (n == 0 ? wr64(b, 8, 1) : wr64(b, 0, tot + n))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg1_step(b:int, i:int) -> int =
  let c = cli_argv_byte(1, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn find_dir_step(b:int, i:int) -> int =
  let z = buf_byte(b, 2048 + i) == 47 ? wr64(b, 48, i + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_dir_step(b:int, i:int) -> int =
  buf_set_byte(b, 3072 + i, buf_byte(b, 2048 + i)) != 999999999 ? b : b;


effect(mmap)
fn w_usage(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 85) + buf_set_byte(b, 4096 + 5, 83) + buf_set_byte(b, 4096 + 6, 65) + buf_set_byte(b, 4096 + 7, 71) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 65) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 71) + buf_set_byte(b, 4096 + 13, 67) + buf_set_byte(b, 4096 + 14, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_cg_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 67) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 67) + buf_set_byte(b, 4096 + 7, 72) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 65) + buf_set_byte(b, 4096 + 12, 84) + buf_set_byte(b, 4096 + 13, 69) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 79) + buf_set_byte(b, 4096 + 16, 80) + buf_set_byte(b, 4096 + 17, 69) + buf_set_byte(b, 4096 + 18, 78) + buf_set_byte(b, 4096 + 19, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_cg_sha(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 67) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 67) + buf_set_byte(b, 4096 + 7, 72) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 65) + buf_set_byte(b, 4096 + 12, 84) + buf_set_byte(b, 4096 + 13, 69) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 83) + buf_set_byte(b, 4096 + 16, 72) + buf_set_byte(b, 4096 + 17, 65) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 77) + buf_set_byte(b, 4096 + 20, 73) + buf_set_byte(b, 4096 + 21, 83) + buf_set_byte(b, 4096 + 22, 77) + buf_set_byte(b, 4096 + 23, 65) + buf_set_byte(b, 4096 + 24, 84) + buf_set_byte(b, 4096 + 25, 67) + buf_set_byte(b, 4096 + 26, 72) + buf_set_byte(b, 4096 + 27, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_lk_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 76) + buf_set_byte(b, 4096 + 5, 73) + buf_set_byte(b, 4096 + 6, 78) + buf_set_byte(b, 4096 + 7, 75) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 82) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 79) + buf_set_byte(b, 4096 + 12, 80) + buf_set_byte(b, 4096 + 13, 69) + buf_set_byte(b, 4096 + 14, 78) + buf_set_byte(b, 4096 + 15, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_lk_sha(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 76) + buf_set_byte(b, 4096 + 5, 73) + buf_set_byte(b, 4096 + 6, 78) + buf_set_byte(b, 4096 + 7, 75) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 82) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 83) + buf_set_byte(b, 4096 + 12, 72) + buf_set_byte(b, 4096 + 13, 65) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 77) + buf_set_byte(b, 4096 + 16, 73) + buf_set_byte(b, 4096 + 17, 83) + buf_set_byte(b, 4096 + 18, 77) + buf_set_byte(b, 4096 + 19, 65) + buf_set_byte(b, 4096 + 20, 84) + buf_set_byte(b, 4096 + 21, 67) + buf_set_byte(b, 4096 + 22, 72) + buf_set_byte(b, 4096 + 23, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_cg_fail(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 67) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 67) + buf_set_byte(b, 4096 + 7, 72) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 65) + buf_set_byte(b, 4096 + 12, 84) + buf_set_byte(b, 4096 + 13, 69) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 86) + buf_set_byte(b, 4096 + 16, 69) + buf_set_byte(b, 4096 + 17, 82) + buf_set_byte(b, 4096 + 18, 73) + buf_set_byte(b, 4096 + 19, 70) + buf_set_byte(b, 4096 + 20, 89) + buf_set_byte(b, 4096 + 21, 95) + buf_set_byte(b, 4096 + 22, 70) + buf_set_byte(b, 4096 + 23, 65) + buf_set_byte(b, 4096 + 24, 73) + buf_set_byte(b, 4096 + 25, 76) + buf_set_byte(b, 4096 + 26, 69) + buf_set_byte(b, 4096 + 27, 68) + buf_set_byte(b, 4096 + 28, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_lka_fail(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 76) + buf_set_byte(b, 4096 + 5, 73) + buf_set_byte(b, 4096 + 6, 78) + buf_set_byte(b, 4096 + 7, 75) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 82) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 85) + buf_set_byte(b, 4096 + 13, 78) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 65) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 70) + buf_set_byte(b, 4096 + 18, 65) + buf_set_byte(b, 4096 + 19, 73) + buf_set_byte(b, 4096 + 20, 76) + buf_set_byte(b, 4096 + 21, 69) + buf_set_byte(b, 4096 + 22, 68) + buf_set_byte(b, 4096 + 23, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_lkb_fail(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 76) + buf_set_byte(b, 4096 + 5, 73) + buf_set_byte(b, 4096 + 6, 78) + buf_set_byte(b, 4096 + 7, 75) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 82) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 85) + buf_set_byte(b, 4096 + 13, 78) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 66) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 70) + buf_set_byte(b, 4096 + 18, 65) + buf_set_byte(b, 4096 + 19, 73) + buf_set_byte(b, 4096 + 20, 76) + buf_set_byte(b, 4096 + 21, 69) + buf_set_byte(b, 4096 + 22, 68) + buf_set_byte(b, 4096 + 23, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_oa_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 79) + buf_set_byte(b, 4096 + 5, 85) + buf_set_byte(b, 4096 + 6, 84) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 65) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 79) + buf_set_byte(b, 4096 + 11, 80) + buf_set_byte(b, 4096 + 12, 69) + buf_set_byte(b, 4096 + 13, 78) + buf_set_byte(b, 4096 + 14, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ob_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 79) + buf_set_byte(b, 4096 + 5, 85) + buf_set_byte(b, 4096 + 6, 84) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 66) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 79) + buf_set_byte(b, 4096 + 11, 80) + buf_set_byte(b, 4096 + 12, 69) + buf_set_byte(b, 4096 + 13, 78) + buf_set_byte(b, 4096 + 14, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bad_gsl1(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 79) + buf_set_byte(b, 4096 + 5, 85) + buf_set_byte(b, 4096 + 6, 84) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 66) + buf_set_byte(b, 4096 + 9, 65) + buf_set_byte(b, 4096 + 10, 68) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 71) + buf_set_byte(b, 4096 + 13, 83) + buf_set_byte(b, 4096 + 14, 76) + buf_set_byte(b, 4096 + 15, 49) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 77) + buf_set_byte(b, 4096 + 18, 65) + buf_set_byte(b, 4096 + 19, 71) + buf_set_byte(b, 4096 + 20, 73) + buf_set_byte(b, 4096 + 21, 67) + buf_set_byte(b, 4096 + 22, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_nondet(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 79) + buf_set_byte(b, 4096 + 5, 85) + buf_set_byte(b, 4096 + 6, 84) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 78) + buf_set_byte(b, 4096 + 9, 79) + buf_set_byte(b, 4096 + 10, 78) + buf_set_byte(b, 4096 + 11, 68) + buf_set_byte(b, 4096 + 12, 69) + buf_set_byte(b, 4096 + 13, 84) + buf_set_byte(b, 4096 + 14, 69) + buf_set_byte(b, 4096 + 15, 82) + buf_set_byte(b, 4096 + 16, 77) + buf_set_byte(b, 4096 + 17, 73) + buf_set_byte(b, 4096 + 18, 78) + buf_set_byte(b, 4096 + 19, 73) + buf_set_byte(b, 4096 + 20, 83) + buf_set_byte(b, 4096 + 21, 84) + buf_set_byte(b, 4096 + 22, 73) + buf_set_byte(b, 4096 + 23, 67) + buf_set_byte(b, 4096 + 24, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_hdr(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 79) + buf_set_byte(b, 4096 + 1, 75) + buf_set_byte(b, 4096 + 2, 32) + buf_set_byte(b, 4096 + 3, 103) + buf_set_byte(b, 4096 + 4, 97) + buf_set_byte(b, 4096 + 5, 116) + buf_set_byte(b, 4096 + 6, 101) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 115) + buf_set_byte(b, 4096 + 9, 104) + buf_set_byte(b, 4096 + 10, 97) + buf_set_byte(b, 4096 + 11, 61) + buf_set_byte(b, 4096 + 12, 77) + buf_set_byte(b, 4096 + 13, 65) + buf_set_byte(b, 4096 + 14, 84) + buf_set_byte(b, 4096 + 15, 67) + buf_set_byte(b, 4096 + 16, 72) + buf_set_byte(b, 4096 + 17, 32) + buf_set_byte(b, 4096 + 18, 108) + buf_set_byte(b, 4096 + 19, 105) + buf_set_byte(b, 4096 + 20, 110) + buf_set_byte(b, 4096 + 21, 107) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 114) + buf_set_byte(b, 4096 + 24, 95) + buf_set_byte(b, 4096 + 25, 115) + buf_set_byte(b, 4096 + 26, 104) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 61) + buf_set_byte(b, 4096 + 29, 77) + buf_set_byte(b, 4096 + 30, 65) + buf_set_byte(b, 4096 + 31, 84) + buf_set_byte(b, 4096 + 32, 67) + buf_set_byte(b, 4096 + 33, 72) + buf_set_byte(b, 4096 + 34, 32) + buf_set_byte(b, 4096 + 35, 99) + buf_set_byte(b, 4096 + 36, 97) + buf_set_byte(b, 4096 + 37, 99) + buf_set_byte(b, 4096 + 38, 104) + buf_set_byte(b, 4096 + 39, 101) + buf_set_byte(b, 4096 + 40, 95) + buf_set_byte(b, 4096 + 41, 103) + buf_set_byte(b, 4096 + 42, 97) + buf_set_byte(b, 4096 + 43, 116) + buf_set_byte(b, 4096 + 44, 101) + buf_set_byte(b, 4096 + 45, 61) + buf_set_byte(b, 4096 + 46, 80) + buf_set_byte(b, 4096 + 47, 65) + buf_set_byte(b, 4096 + 48, 83) + buf_set_byte(b, 4096 + 49, 83) + buf_set_byte(b, 4096 + 50, 32) + buf_set_byte(b, 4096 + 51, 100) + buf_set_byte(b, 4096 + 52, 101) + buf_set_byte(b, 4096 + 53, 116) + buf_set_byte(b, 4096 + 54, 95) + buf_set_byte(b, 4096 + 55, 108) + buf_set_byte(b, 4096 + 56, 105) + buf_set_byte(b, 4096 + 57, 110) + buf_set_byte(b, 4096 + 58, 107) + buf_set_byte(b, 4096 + 59, 61) + buf_set_byte(b, 4096 + 60, 77) + buf_set_byte(b, 4096 + 61, 65) + buf_set_byte(b, 4096 + 62, 84) + buf_set_byte(b, 4096 + 63, 67) + buf_set_byte(b, 4096 + 64, 72) + buf_set_byte(b, 4096 + 65, 32) + buf_set_byte(b, 4096 + 66, 98) + buf_set_byte(b, 4096 + 67, 117) + buf_set_byte(b, 4096 + 68, 110) + buf_set_byte(b, 4096 + 69, 100) + buf_set_byte(b, 4096 + 70, 108) + buf_set_byte(b, 4096 + 71, 101) + buf_set_byte(b, 4096 + 72, 95) + buf_set_byte(b, 4096 + 73, 115) + buf_set_byte(b, 4096 + 74, 104) + buf_set_byte(b, 4096 + 75, 97) + buf_set_byte(b, 4096 + 76, 50) + buf_set_byte(b, 4096 + 77, 53) + buf_set_byte(b, 4096 + 78, 54) + buf_set_byte(b, 4096 + 79, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bytes(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 32) + buf_set_byte(b, 4096 + 1, 98) + buf_set_byte(b, 4096 + 2, 121) + buf_set_byte(b, 4096 + 3, 116) + buf_set_byte(b, 4096 + 4, 101) + buf_set_byte(b, 4096 + 5, 115) + buf_set_byte(b, 4096 + 6, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_nl(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_cache_path(b:int) -> int =
  let z = buf_set_byte(b, 2048 + 0, 47) + buf_set_byte(b, 2048 + 1, 115) + buf_set_byte(b, 2048 + 2, 114) + buf_set_byte(b, 2048 + 3, 118) + buf_set_byte(b, 2048 + 4, 47) + buf_set_byte(b, 2048 + 5, 112) + buf_set_byte(b, 2048 + 6, 114) + buf_set_byte(b, 2048 + 7, 111) + buf_set_byte(b, 2048 + 8, 106) + buf_set_byte(b, 2048 + 9, 101) + buf_set_byte(b, 2048 + 10, 99) + buf_set_byte(b, 2048 + 11, 116) + buf_set_byte(b, 2048 + 12, 115) + buf_set_byte(b, 2048 + 13, 47) + buf_set_byte(b, 2048 + 14, 103) + buf_set_byte(b, 2048 + 15, 115) + buf_set_byte(b, 2048 + 16, 45) + buf_set_byte(b, 2048 + 17, 99) + buf_set_byte(b, 2048 + 18, 111) + buf_set_byte(b, 2048 + 19, 100) + buf_set_byte(b, 2048 + 20, 101) + buf_set_byte(b, 2048 + 21, 47) + buf_set_byte(b, 2048 + 22, 105) + buf_set_byte(b, 2048 + 23, 110) + buf_set_byte(b, 2048 + 24, 116) + buf_set_byte(b, 2048 + 25, 101) + buf_set_byte(b, 2048 + 26, 103) + buf_set_byte(b, 2048 + 27, 114) + buf_set_byte(b, 2048 + 28, 97) + buf_set_byte(b, 2048 + 29, 116) + buf_set_byte(b, 2048 + 30, 105) + buf_set_byte(b, 2048 + 31, 111) + buf_set_byte(b, 2048 + 32, 110) + buf_set_byte(b, 2048 + 33, 47) + buf_set_byte(b, 2048 + 34, 103) + buf_set_byte(b, 2048 + 35, 115) + buf_set_byte(b, 2048 + 36, 111) + buf_set_byte(b, 2048 + 37, 45) + buf_set_byte(b, 2048 + 38, 99) + buf_set_byte(b, 2048 + 39, 97) + buf_set_byte(b, 2048 + 40, 99) + buf_set_byte(b, 2048 + 41, 104) + buf_set_byte(b, 2048 + 42, 101) + buf_set_byte(b, 2048 + 43, 45) + buf_set_byte(b, 2048 + 44, 122) + buf_set_byte(b, 2048 + 45, 101) + buf_set_byte(b, 2048 + 46, 114) + buf_set_byte(b, 2048 + 47, 111) + buf_set_byte(b, 2048 + 48, 45) + buf_set_byte(b, 2048 + 49, 108) + buf_set_byte(b, 2048 + 50, 105) + buf_set_byte(b, 2048 + 51, 98) + buf_set_byte(b, 2048 + 52, 99) + buf_set_byte(b, 2048 + 53, 47) + buf_set_byte(b, 2048 + 54, 103) + buf_set_byte(b, 2048 + 55, 115) + buf_set_byte(b, 2048 + 56, 95) + buf_set_byte(b, 2048 + 57, 103) + buf_set_byte(b, 2048 + 58, 115) + buf_set_byte(b, 2048 + 59, 111) + buf_set_byte(b, 2048 + 60, 95) + buf_set_byte(b, 2048 + 61, 99) + buf_set_byte(b, 2048 + 62, 97) + buf_set_byte(b, 2048 + 63, 99) + buf_set_byte(b, 2048 + 64, 104) + buf_set_byte(b, 2048 + 65, 101) + buf_set_byte(b, 2048 + 66, 95) + buf_set_byte(b, 2048 + 67, 103) + buf_set_byte(b, 2048 + 68, 97) + buf_set_byte(b, 2048 + 69, 116) + buf_set_byte(b, 2048 + 70, 101) + buf_set_byte(b, 2048 + 71, 46) + buf_set_byte(b, 2048 + 72, 101) + buf_set_byte(b, 2048 + 73, 108) + buf_set_byte(b, 2048 + 74, 102) + buf_set_byte(b, 2048 + 75, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_linker_path(b:int) -> int =
  let z = buf_set_byte(b, 2048 + 0, 47) + buf_set_byte(b, 2048 + 1, 115) + buf_set_byte(b, 2048 + 2, 114) + buf_set_byte(b, 2048 + 3, 118) + buf_set_byte(b, 2048 + 4, 47) + buf_set_byte(b, 2048 + 5, 112) + buf_set_byte(b, 2048 + 6, 114) + buf_set_byte(b, 2048 + 7, 111) + buf_set_byte(b, 2048 + 8, 106) + buf_set_byte(b, 2048 + 9, 101) + buf_set_byte(b, 2048 + 10, 99) + buf_set_byte(b, 2048 + 11, 116) + buf_set_byte(b, 2048 + 12, 115) + buf_set_byte(b, 2048 + 13, 47) + buf_set_byte(b, 2048 + 14, 103) + buf_set_byte(b, 2048 + 15, 115) + buf_set_byte(b, 2048 + 16, 45) + buf_set_byte(b, 2048 + 17, 99) + buf_set_byte(b, 2048 + 18, 111) + buf_set_byte(b, 2048 + 19, 100) + buf_set_byte(b, 2048 + 20, 101) + buf_set_byte(b, 2048 + 21, 47) + buf_set_byte(b, 2048 + 22, 105) + buf_set_byte(b, 2048 + 23, 110) + buf_set_byte(b, 2048 + 24, 116) + buf_set_byte(b, 2048 + 25, 101) + buf_set_byte(b, 2048 + 26, 103) + buf_set_byte(b, 2048 + 27, 114) + buf_set_byte(b, 2048 + 28, 97) + buf_set_byte(b, 2048 + 29, 116) + buf_set_byte(b, 2048 + 30, 105) + buf_set_byte(b, 2048 + 31, 111) + buf_set_byte(b, 2048 + 32, 110) + buf_set_byte(b, 2048 + 33, 47) + buf_set_byte(b, 2048 + 34, 103) + buf_set_byte(b, 2048 + 35, 115) + buf_set_byte(b, 2048 + 36, 111) + buf_set_byte(b, 2048 + 37, 45) + buf_set_byte(b, 2048 + 38, 99) + buf_set_byte(b, 2048 + 39, 97) + buf_set_byte(b, 2048 + 40, 99) + buf_set_byte(b, 2048 + 41, 104) + buf_set_byte(b, 2048 + 42, 101) + buf_set_byte(b, 2048 + 43, 45) + buf_set_byte(b, 2048 + 44, 122) + buf_set_byte(b, 2048 + 45, 101) + buf_set_byte(b, 2048 + 46, 114) + buf_set_byte(b, 2048 + 47, 111) + buf_set_byte(b, 2048 + 48, 45) + buf_set_byte(b, 2048 + 49, 108) + buf_set_byte(b, 2048 + 50, 105) + buf_set_byte(b, 2048 + 51, 98) + buf_set_byte(b, 2048 + 52, 99) + buf_set_byte(b, 2048 + 53, 47) + buf_set_byte(b, 2048 + 54, 103) + buf_set_byte(b, 2048 + 55, 115) + buf_set_byte(b, 2048 + 56, 95) + buf_set_byte(b, 2048 + 57, 103) + buf_set_byte(b, 2048 + 58, 115) + buf_set_byte(b, 2048 + 59, 111) + buf_set_byte(b, 2048 + 60, 95) + buf_set_byte(b, 2048 + 61, 108) + buf_set_byte(b, 2048 + 62, 105) + buf_set_byte(b, 2048 + 63, 110) + buf_set_byte(b, 2048 + 64, 107) + buf_set_byte(b, 2048 + 65, 101) + buf_set_byte(b, 2048 + 66, 114) + buf_set_byte(b, 2048 + 67, 95) + buf_set_byte(b, 2048 + 68, 99) + buf_set_byte(b, 2048 + 69, 111) + buf_set_byte(b, 2048 + 70, 114) + buf_set_byte(b, 2048 + 71, 101) + buf_set_byte(b, 2048 + 72, 46) + buf_set_byte(b, 2048 + 73, 101) + buf_set_byte(b, 2048 + 74, 108) + buf_set_byte(b, 2048 + 75, 102) + buf_set_byte(b, 2048 + 76, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_exp_cache_sha(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 102) + buf_set_byte(b, 4500 + 1, 55) + buf_set_byte(b, 4500 + 2, 49) + buf_set_byte(b, 4500 + 3, 48) + buf_set_byte(b, 4500 + 4, 56) + buf_set_byte(b, 4500 + 5, 102) + buf_set_byte(b, 4500 + 6, 54) + buf_set_byte(b, 4500 + 7, 56) + buf_set_byte(b, 4500 + 8, 52) + buf_set_byte(b, 4500 + 9, 50) + buf_set_byte(b, 4500 + 10, 49) + buf_set_byte(b, 4500 + 11, 100) + buf_set_byte(b, 4500 + 12, 53) + buf_set_byte(b, 4500 + 13, 100) + buf_set_byte(b, 4500 + 14, 98) + buf_set_byte(b, 4500 + 15, 48) + buf_set_byte(b, 4500 + 16, 57) + buf_set_byte(b, 4500 + 17, 56) + buf_set_byte(b, 4500 + 18, 56) + buf_set_byte(b, 4500 + 19, 55) + buf_set_byte(b, 4500 + 20, 51) + buf_set_byte(b, 4500 + 21, 97) + buf_set_byte(b, 4500 + 22, 97) + buf_set_byte(b, 4500 + 23, 53) + buf_set_byte(b, 4500 + 24, 55) + buf_set_byte(b, 4500 + 25, 98) + buf_set_byte(b, 4500 + 26, 55) + buf_set_byte(b, 4500 + 27, 57) + buf_set_byte(b, 4500 + 28, 49) + buf_set_byte(b, 4500 + 29, 52) + buf_set_byte(b, 4500 + 30, 100) + buf_set_byte(b, 4500 + 31, 54) + buf_set_byte(b, 4500 + 32, 99) + buf_set_byte(b, 4500 + 33, 101) + buf_set_byte(b, 4500 + 34, 49) + buf_set_byte(b, 4500 + 35, 49) + buf_set_byte(b, 4500 + 36, 102) + buf_set_byte(b, 4500 + 37, 100) + buf_set_byte(b, 4500 + 38, 98) + buf_set_byte(b, 4500 + 39, 97) + buf_set_byte(b, 4500 + 40, 97) + buf_set_byte(b, 4500 + 41, 52) + buf_set_byte(b, 4500 + 42, 52) + buf_set_byte(b, 4500 + 43, 56) + buf_set_byte(b, 4500 + 44, 97) + buf_set_byte(b, 4500 + 45, 102) + buf_set_byte(b, 4500 + 46, 54) + buf_set_byte(b, 4500 + 47, 56) + buf_set_byte(b, 4500 + 48, 97) + buf_set_byte(b, 4500 + 49, 55) + buf_set_byte(b, 4500 + 50, 56) + buf_set_byte(b, 4500 + 51, 101) + buf_set_byte(b, 4500 + 52, 99) + buf_set_byte(b, 4500 + 53, 55) + buf_set_byte(b, 4500 + 54, 100) + buf_set_byte(b, 4500 + 55, 57) + buf_set_byte(b, 4500 + 56, 57) + buf_set_byte(b, 4500 + 57, 97) + buf_set_byte(b, 4500 + 58, 99) + buf_set_byte(b, 4500 + 59, 97) + buf_set_byte(b, 4500 + 60, 97) + buf_set_byte(b, 4500 + 61, 52) + buf_set_byte(b, 4500 + 62, 50) + buf_set_byte(b, 4500 + 63, 98) + buf_set_byte(b, 4500 + 64, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_exp_linker_sha(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 50) + buf_set_byte(b, 4500 + 1, 100) + buf_set_byte(b, 4500 + 2, 101) + buf_set_byte(b, 4500 + 3, 99) + buf_set_byte(b, 4500 + 4, 52) + buf_set_byte(b, 4500 + 5, 100) + buf_set_byte(b, 4500 + 6, 56) + buf_set_byte(b, 4500 + 7, 52) + buf_set_byte(b, 4500 + 8, 51) + buf_set_byte(b, 4500 + 9, 102) + buf_set_byte(b, 4500 + 10, 55) + buf_set_byte(b, 4500 + 11, 97) + buf_set_byte(b, 4500 + 12, 99) + buf_set_byte(b, 4500 + 13, 50) + buf_set_byte(b, 4500 + 14, 52) + buf_set_byte(b, 4500 + 15, 49) + buf_set_byte(b, 4500 + 16, 97) + buf_set_byte(b, 4500 + 17, 102) + buf_set_byte(b, 4500 + 18, 101) + buf_set_byte(b, 4500 + 19, 57) + buf_set_byte(b, 4500 + 20, 48) + buf_set_byte(b, 4500 + 21, 50) + buf_set_byte(b, 4500 + 22, 52) + buf_set_byte(b, 4500 + 23, 51) + buf_set_byte(b, 4500 + 24, 48) + buf_set_byte(b, 4500 + 25, 52) + buf_set_byte(b, 4500 + 26, 52) + buf_set_byte(b, 4500 + 27, 49) + buf_set_byte(b, 4500 + 28, 51) + buf_set_byte(b, 4500 + 29, 97) + buf_set_byte(b, 4500 + 30, 55) + buf_set_byte(b, 4500 + 31, 97) + buf_set_byte(b, 4500 + 32, 49) + buf_set_byte(b, 4500 + 33, 101) + buf_set_byte(b, 4500 + 34, 57) + buf_set_byte(b, 4500 + 35, 101) + buf_set_byte(b, 4500 + 36, 101) + buf_set_byte(b, 4500 + 37, 57) + buf_set_byte(b, 4500 + 38, 57) + buf_set_byte(b, 4500 + 39, 51) + buf_set_byte(b, 4500 + 40, 52) + buf_set_byte(b, 4500 + 41, 102) + buf_set_byte(b, 4500 + 42, 51) + buf_set_byte(b, 4500 + 43, 53) + buf_set_byte(b, 4500 + 44, 57) + buf_set_byte(b, 4500 + 45, 101) + buf_set_byte(b, 4500 + 46, 98) + buf_set_byte(b, 4500 + 47, 97) + buf_set_byte(b, 4500 + 48, 52) + buf_set_byte(b, 4500 + 49, 57) + buf_set_byte(b, 4500 + 50, 53) + buf_set_byte(b, 4500 + 51, 57) + buf_set_byte(b, 4500 + 52, 48) + buf_set_byte(b, 4500 + 53, 52) + buf_set_byte(b, 4500 + 54, 53) + buf_set_byte(b, 4500 + 55, 55) + buf_set_byte(b, 4500 + 56, 50) + buf_set_byte(b, 4500 + 57, 98) + buf_set_byte(b, 4500 + 58, 53) + buf_set_byte(b, 4500 + 59, 52) + buf_set_byte(b, 4500 + 60, 48) + buf_set_byte(b, 4500 + 61, 49) + buf_set_byte(b, 4500 + 62, 102) + buf_set_byte(b, 4500 + 63, 98) + buf_set_byte(b, 4500 + 64, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_verify(b:int) -> int =
  let z = buf_set_byte(b, 5000 + 0, 118) + buf_set_byte(b, 5000 + 1, 101) + buf_set_byte(b, 5000 + 2, 114) + buf_set_byte(b, 5000 + 3, 105) + buf_set_byte(b, 5000 + 4, 102) + buf_set_byte(b, 5000 + 5, 121) + buf_set_byte(b, 5000 + 6, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_link(b:int) -> int =
  let z = buf_set_byte(b, 5000 + 0, 108) + buf_set_byte(b, 5000 + 1, 105) + buf_set_byte(b, 5000 + 2, 110) + buf_set_byte(b, 5000 + 3, 107) + buf_set_byte(b, 5000 + 4, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_max4m(b:int) -> int =
  let z = buf_set_byte(b, 5020 + 0, 52) + buf_set_byte(b, 5020 + 1, 49) + buf_set_byte(b, 5020 + 2, 57) + buf_set_byte(b, 5020 + 3, 52) + buf_set_byte(b, 5020 + 4, 51) + buf_set_byte(b, 5020 + 5, 48) + buf_set_byte(b, 5020 + 6, 52) + buf_set_byte(b, 5020 + 7, 0) in
  z != 999999999 ? b : b;


effect(mmap)
fn rd_u32_le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, off:int) -> int =
  rd_u32_le(b, off) | (rd_u32_le(b, off + 4) << 32);

effect(mmap)
fn fmt_u64_rev_s(b:int, i:int) -> int =
  let v = rd64(b, 120) in
  let z = (i > 0 && v == 0) ? 0 :
    (buf_set_byte(b, 4280 - i, 48 + (v % 10)) + wr64(b, 120, v / 10) + wr64(b, 128, i + 1)) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_s(b:int, v:int) -> int =
  let z0 = wr64(b, 120, v) + wr64(b, 128, 0) in
  let b1 = z0 != 999999999 ? iterate(fmt_u64_rev_s, 21, b) : b in
  let n = rd64(b1, 128) in
  let w = sys_write(1, b1 + (4281 - n), n) in
  w >= (0 - 1000000) ? b1 : b1;

effect(mmap, write)
fn fail_s(b:int, bm:int, len:int, rc:int) -> int =
  let w = sys_write(2, bm + 4096, len) in
  w >= (0 - 1000000) ? rc : rc;

effect(mmap)
fn zero_stat_s(b:int, i:int) -> int =
  buf_set_byte(b, 1760 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn copy_arg_to_step(b:int, i:int) -> int =
  let aidx = rd64(b, 144) in
  let dst = rd64(b, 152) in
  let c = cli_argv_byte(aidx, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? (wr64(b, 88, 1) + buf_set_byte(b, dst + i, 0)) : buf_set_byte(b, dst + i, c)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg_to(b:int, aidx:int, dst:int) -> int =
  let z = wr64(b, 88, 0) + wr64(b, 144, aidx) + wr64(b, 152, dst) in
  z != 999999999 ? iterate(copy_arg_to_step, 1000, b) : b;

effect(mmap)
fn cmp_hex_4500_s(b:int, i:int) -> int =
  let z = wr64(b, 96, rd64(b, 96) | (buf_byte(b, 1664 + i) ^ buf_byte(b, 4500 + i))) in
  z != 999999999 ? b : b;

effect(mmap)
fn save_sha_a_step(b:int, i:int) -> int =
  buf_set_byte(b, 3072 + i, buf_byte(b, 1664 + i)) != 999999999 ? b : b;

effect(mmap)
fn cmp_sha_ab_step(b:int, i:int) -> int =
  let z = wr64(b, 96, rd64(b, 96) | (buf_byte(b, 3072 + i) ^ buf_byte(b, 1664 + i))) in
  z != 999999999 ? b : b;

effect(mmap, openat, fstat, read, close)
fn read_and_sha_nofollow(b:int, path_off:int, buf_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (0 - 10) :
  (let b1 = iterate(zero_stat_s, 144, b) in
   let fr = sys_fstat(fd, b1 + 1760) in
   fr < 0 ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 11) : (0 - 11)) :
   (let mode = rd_u32_le(b1, 1760 + 24) in
    (mode & 61440) != 32768 ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 12) : (0 - 12)) :
    (let sz = rd_u64_le(b1, 1760 + 48) in
     (sz == 0 || sz > 4194304) ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 13) : (0 - 13)) :
     (let zr = wr64(b1, 0, 0) + wr64(b1, 8, 0) + wr64(b1, 16, fd) + wr64(b1, 24, buf_off) + wr64(b1, 32, sz) + wr64(b1, 48, sz) in
      let b2 = zr != 999999999 ? iterate(read_step, 4096, b1) : b1 in
      let cl = rd64(b2, 0) >= 0 ? sys_close(fd) : (0 - 1) in
      let tot = cl >= (0 - 1000000) ? rd64(b2, 0) : 0 in
      tot != sz ? (0 - 14) :
      (let b3 = sha256_buf_hex(b2, buf_off, tot) in
       wr64(b3, 216, tot) != 999999999 ? 0 : 0)))));

effect(mmap, fork, execve, wait4, exit_group)
fn run_child_argv(b:int) -> int =
  let zenv = wr64(b, 3264, 0) + wr64(b, 3280, 0) in
  let pid = zenv != 999999999 ? sys_fork() : (0 - 1) in
  pid < 0 ? (0 - 1) :
  (pid == 0 ?
    (let e = sys_execve(b + 2048, b + 3200, b + 3264) in sys_exit(e != 999999999 ? 127 : 127)) :
    (let wr = sys_wait4(pid, b + 3280, 0, 0) in
     wr < 0 ? (0 - 2) :
     (let st = rd_u32_le(b, 3280) in
      (st & 127) != 0 ? (0 - 3) : ((st >> 8) & 255))));

effect(mmap)
fn rd_u16_le_s(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn parse_u32_s5_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let c = st == 0 ? buf_byte(b, 9216 + i) : 0 in
  let z = st != 0 ? 0 :
    (c == 0 ? (i == 0 ? wr64(b, 88, 2) : wr64(b, 88, 1)) :
     ((c < 48 || c > 57) ? wr64(b, 88, 2) :
      (let nv = rd64(b, 56) * 10 + (c - 48) in
       nv > 4294967295 ? wr64(b, 88, 2) : wr64(b, 56, nv)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn nib_to_hex_s(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn cmp_digest_hdr_s(b:int, i:int) -> int =
  let h0 = buf_byte(b, 1664 + i * 2) in
  let h1 = buf_byte(b, 1664 + i * 2 + 1) in
  let rb = buf_byte(b, 131072 + 112 + i) in
  let z = wr64(b, 96, rd64(b, 96) | (h0 ^ nib_to_hex_s((rb >> 4) & 15)) | (h1 ^ nib_to_hex_s(rb & 15))) in
  z != 999999999 ? b : b;

effect(mmap)
fn reloc_check_s(b:int, i:int) -> int =
  let err = rd64(b, 64) in
  let nrel = rd64(b, 200) in
  (err != 0 || i >= nrel) ? b :
  (let clen = rd64(b, 80) in
   let r = 131072 + 160 + clen + i * 16 in
   let poff = rd_u32_le(b, r + 0) in
   let kind = rd_u16_le_s(b, r + 4) in
   let rsv = rd_u16_le_s(b, r + 6) in
   let z = rsv != 0 ? wr64(b, 64, 30) :
     ((kind == 1 || kind == 2) ? (poff + 4 > clen ? wr64(b, 64, 31) : 0) :
      (kind == 3 ? (poff + 8 > clen ? wr64(b, 64, 31) : 0) : wr64(b, 64, 32))) in
   z != 999999999 ? b : b);

effect(mmap, openat, fstat, read, close)
fn verify_chunk_inproc(b:int) -> int =
  let z0 = wr64(b, 88, 0) + wr64(b, 56, 0) in
  let b0 = z0 != 999999999 ? iterate(parse_u32_s5_step, 32, b) : b in
  rd64(b0, 88) != 1 ? 2 :
  (let exp_ep = rd64(b0, 56) in
   let r = read_and_sha_nofollow(b0, 6144, 131072) in
   r != 0 ? 10 :
   (let h = 131072 in
    let sz = rd64(b0, 216) in
    (sz < 160 || buf_byte(b0, h) != 71 || buf_byte(b0, h+1) != 83 || buf_byte(b0, h+2) != 79 || buf_byte(b0, h+3) != 49) ? 20 :
    (rd_u16_le_s(b0, h+4) != 1 ? 21 :
     ((rd_u16_le_s(b0, h+6) & (65535 ^ 7)) != 0 ? 22 :
      (let fl = rd_u16_le_s(b0, h+6) in
       let ep = rd_u32_le(b0, h+8) in
       let clen = rd_u32_le(b0, h+144) in
       let rlen = rd_u32_le(b0, h+148) in
       let klen = rd_u32_le(b0, h+152) in
       let plen = clen + rlen + klen in
       ep != exp_ep ? 23 :
       (plen > 4194144 || 160 + plen != sz || (rlen % 16) != 0) ? 25 :
       ((rlen > 0 && (fl & 1) == 0) || (rlen == 0 && (fl & 1) != 0)) ? 27 :
       (let zr = wr64(b0, 64, 0) + wr64(b0, 80, clen) + wr64(b0, 200, rlen / 16) in
        let b1 = zr != 999999999 ? iterate(reloc_check_s, rlen / 16, b0) : b0 in
        rd64(b1, 64) != 0 ? 30 :
        (let b2 = sha256_buf_hex(b1, h + 160, plen) in
         let b3 = wr64(b2, 96, 0) != 999999999 ? iterate(cmp_digest_hdr_s, 32, b2) : b2 in
         rd64(b3, 96) != 0 ? 40 : 0)))))));

effect(mmap, openat, fstat, read, close, fork, execve, wait4, write, exit_group)
fn run_suite(b:int) -> int =
  let b1 = copy_arg_to(b, 1, 5120) in
  let b2 = copy_arg_to(b1, 2, 6144) in
  let b3 = copy_arg_to(b2, 3, 7168) in
  let b4 = copy_arg_to(b3, 4, 8192) in
  let b5 = copy_arg_to(b4, 5, 9216) in
  let bc1 = c_cache_path(b5) in
  let r1 = read_and_sha_nofollow(bc1, 2048, 131072) in
  r1 != 0 ? fail_s(bc1, w_cg_open(bc1), 20, 10) :
  (let be1 = c_exp_cache_sha(bc1) in
   let bm1 = wr64(be1, 96, 0) != 999999999 ? iterate(cmp_hex_4500_s, 64, be1) : be1 in
   rd64(bm1, 96) != 0 ? fail_s(bm1, w_cg_sha(bm1), 28, 11) :
   (let bl1 = c_linker_path(bm1) in
    let r2 = read_and_sha_nofollow(bl1, 2048, 131072) in
    r2 != 0 ? fail_s(bl1, w_lk_open(bl1), 16, 10) :
    (let be2 = c_exp_linker_sha(bl1) in
     let bm2 = wr64(be2, 96, 0) != 999999999 ? iterate(cmp_hex_4500_s, 64, be2) : be2 in
     rd64(bm2, 96) != 0 ? fail_s(bm2, w_lk_sha(bm2), 24, 11) :
     (let g_rc = verify_chunk_inproc(bm2) in
      let bv1 = bm2 in
      g_rc != 0 ? fail_s(bv1, w_cg_fail(bv1), 29, 20) :
      (let bp2 = c_linker_path(bv1) in
       let bls = c_link(bp2) in
       let bm4 = c_max4m(bls) in
       let za2 = wr64(bm4, 3200, bm4 + 2048) + wr64(bm4, 3208, bm4 + 5000) + wr64(bm4, 3216, bm4 + 5120) + wr64(bm4, 3224, bm4 + 7168) + wr64(bm4, 3232, bm4 + 9216) + wr64(bm4, 3240, bm4 + 5020) + wr64(bm4, 3248, 0) in
       let la_rc = za2 != 999999999 ? run_child_argv(bm4) : (0 - 1) in
       la_rc != 0 ? fail_s(bm4, w_lka_fail(bm4), 24, 30) :
       (let za3 = wr64(bm4, 3224, bm4 + 8192) in
        let lb_rc = za3 != 999999999 ? run_child_argv(bm4) : (0 - 1) in
        lb_rc != 0 ? fail_s(bm4, w_lkb_fail(bm4), 24, 31) :
        (let ra = read_and_sha_nofollow(bm4, 7168, 131072) in
         ra != 0 ? fail_s(bm4, w_oa_open(bm4), 15, 40) :
         (let sza = rd64(bm4, 216) in
          let bs1 = iterate(save_sha_a_step, 64, bm4) in
          let rb = read_and_sha_nofollow(bs1, 8192, 4325376) in
          rb != 0 ? fail_s(bs1, w_ob_open(bs1), 15, 41) :
          (let szb = rd64(bs1, 216) in
           let bad_mag = (sza < 32 || buf_byte(bs1, 131072) != 71 || buf_byte(bs1, 131073) != 83 || buf_byte(bs1, 131074) != 76 || buf_byte(bs1, 131075) != 49) ? 1 : 0 in
           bad_mag != 0 ? fail_s(bs1, w_bad_gsl1(bs1), 23, 42) :
           (let bc_ab = wr64(bs1, 96, 0) != 999999999 ? iterate(cmp_sha_ab_step, 64, bs1) : bs1 in
            (sza != szb || rd64(bc_ab, 96) != 0) ? fail_s(bc_ab, w_nondet(bc_ab), 23, 43) :
            (let bm_ok = w_ok_hdr(bc_ab) in let w0 = sys_write(1, bm_ok + 4096, 80) in
             let w1 = w0 >= (0 - 1000000) ? sys_write(1, bm_ok + 3072, 64) : 0 in
             let bm_by = w1 >= (0 - 1000000) ? w_bytes(bm_ok) : bm_ok in let w2 = sys_write(1, bm_by + 4096, 7) in
             let bo = w2 >= (0 - 1000000) ? write_u64_s(bm_by, sza) : bm_by in
             let bm_nl = w_nl(bo) in let w3 = sys_write(1, bm_nl + 4096, 1) in
             w3 >= (0 - 1000000) ? 0 : 0)))))))))));

effect(mmap, openat, fstat, read, close, fork, execve, wait4, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(9437184) in
  let argc = cli_argc() in
  argc != 6 ? sys_exit(fail_s(b, w_usage(b), 15, 2)) :
  sys_exit(run_suite(b));
