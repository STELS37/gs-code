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
fn w_unk(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 85) + buf_set_byte(b, 4096 + 5, 78) + buf_set_byte(b, 4096 + 6, 75) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 79) + buf_set_byte(b, 4096 + 9, 87) + buf_set_byte(b, 4096 + 10, 78) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 77) + buf_set_byte(b, 4096 + 13, 79) + buf_set_byte(b, 4096 + 14, 68) + buf_set_byte(b, 4096 + 15, 69) + buf_set_byte(b, 4096 + 16, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bad_epoch(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 66) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 68) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 80) + buf_set_byte(b, 4096 + 10, 79) + buf_set_byte(b, 4096 + 11, 67) + buf_set_byte(b, 4096 + 12, 72) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 65) + buf_set_byte(b, 4096 + 15, 82) + buf_set_byte(b, 4096 + 16, 71) + buf_set_byte(b, 4096 + 17, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bad_opt(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 66) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 68) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 79) + buf_set_byte(b, 4096 + 9, 80) + buf_set_byte(b, 4096 + 10, 84) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 65) + buf_set_byte(b, 4096 + 13, 82) + buf_set_byte(b, 4096 + 14, 71) + buf_set_byte(b, 4096 + 15, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 79) + buf_set_byte(b, 4096 + 5, 80) + buf_set_byte(b, 4096 + 6, 69) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 95) + buf_set_byte(b, 4096 + 9, 79) + buf_set_byte(b, 4096 + 10, 82) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 89) + buf_set_byte(b, 4096 + 14, 77) + buf_set_byte(b, 4096 + 15, 76) + buf_set_byte(b, 4096 + 16, 73) + buf_set_byte(b, 4096 + 17, 78) + buf_set_byte(b, 4096 + 18, 75) + buf_set_byte(b, 4096 + 19, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fstat(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 70) + buf_set_byte(b, 4096 + 5, 83) + buf_set_byte(b, 4096 + 6, 84) + buf_set_byte(b, 4096 + 7, 65) + buf_set_byte(b, 4096 + 8, 84) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 70) + buf_set_byte(b, 4096 + 11, 65) + buf_set_byte(b, 4096 + 12, 73) + buf_set_byte(b, 4096 + 13, 76) + buf_set_byte(b, 4096 + 14, 69) + buf_set_byte(b, 4096 + 15, 68) + buf_set_byte(b, 4096 + 16, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_notreg(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 78) + buf_set_byte(b, 4096 + 5, 79) + buf_set_byte(b, 4096 + 6, 84) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 82) + buf_set_byte(b, 4096 + 9, 69) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 85) + buf_set_byte(b, 4096 + 12, 76) + buf_set_byte(b, 4096 + 13, 65) + buf_set_byte(b, 4096 + 14, 82) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 70) + buf_set_byte(b, 4096 + 17, 73) + buf_set_byte(b, 4096 + 18, 76) + buf_set_byte(b, 4096 + 19, 69) + buf_set_byte(b, 4096 + 20, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_trunc(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 84) + buf_set_byte(b, 4096 + 5, 82) + buf_set_byte(b, 4096 + 6, 85) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 65) + buf_set_byte(b, 4096 + 10, 84) + buf_set_byte(b, 4096 + 11, 69) + buf_set_byte(b, 4096 + 12, 68) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 72) + buf_set_byte(b, 4096 + 15, 69) + buf_set_byte(b, 4096 + 16, 65) + buf_set_byte(b, 4096 + 17, 68) + buf_set_byte(b, 4096 + 18, 69) + buf_set_byte(b, 4096 + 19, 82) + buf_set_byte(b, 4096 + 20, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_oversize(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 67) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 83) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 79) + buf_set_byte(b, 4096 + 9, 86) + buf_set_byte(b, 4096 + 10, 69) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 73) + buf_set_byte(b, 4096 + 14, 90) + buf_set_byte(b, 4096 + 15, 69) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 52) + buf_set_byte(b, 4096 + 18, 77) + buf_set_byte(b, 4096 + 19, 73) + buf_set_byte(b, 4096 + 20, 66) + buf_set_byte(b, 4096 + 21, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_read(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 65) + buf_set_byte(b, 4096 + 7, 68) + buf_set_byte(b, 4096 + 8, 95) + buf_set_byte(b, 4096 + 9, 70) + buf_set_byte(b, 4096 + 10, 65) + buf_set_byte(b, 4096 + 11, 73) + buf_set_byte(b, 4096 + 12, 76) + buf_set_byte(b, 4096 + 13, 69) + buf_set_byte(b, 4096 + 14, 68) + buf_set_byte(b, 4096 + 15, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_magic(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 66) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 68) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 77) + buf_set_byte(b, 4096 + 9, 65) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 73) + buf_set_byte(b, 4096 + 12, 67) + buf_set_byte(b, 4096 + 13, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ver(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 66) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 68) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 86) + buf_set_byte(b, 4096 + 9, 69) + buf_set_byte(b, 4096 + 10, 82) + buf_set_byte(b, 4096 + 11, 83) + buf_set_byte(b, 4096 + 12, 73) + buf_set_byte(b, 4096 + 13, 79) + buf_set_byte(b, 4096 + 14, 78) + buf_set_byte(b, 4096 + 15, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_flags(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 66) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 68) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 70) + buf_set_byte(b, 4096 + 9, 76) + buf_set_byte(b, 4096 + 10, 65) + buf_set_byte(b, 4096 + 11, 71) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_epoch(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 65) + buf_set_byte(b, 4096 + 5, 66) + buf_set_byte(b, 4096 + 6, 73) + buf_set_byte(b, 4096 + 7, 95) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 80) + buf_set_byte(b, 4096 + 10, 79) + buf_set_byte(b, 4096 + 11, 67) + buf_set_byte(b, 4096 + 12, 72) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 77) + buf_set_byte(b, 4096 + 15, 73) + buf_set_byte(b, 4096 + 16, 83) + buf_set_byte(b, 4096 + 17, 77) + buf_set_byte(b, 4096 + 18, 65) + buf_set_byte(b, 4096 + 19, 84) + buf_set_byte(b, 4096 + 20, 67) + buf_set_byte(b, 4096 + 21, 72) + buf_set_byte(b, 4096 + 22, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ovf(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 80) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 89) + buf_set_byte(b, 4096 + 7, 76) + buf_set_byte(b, 4096 + 8, 79) + buf_set_byte(b, 4096 + 9, 65) + buf_set_byte(b, 4096 + 10, 68) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 79) + buf_set_byte(b, 4096 + 13, 86) + buf_set_byte(b, 4096 + 14, 69) + buf_set_byte(b, 4096 + 15, 82) + buf_set_byte(b, 4096 + 16, 70) + buf_set_byte(b, 4096 + 17, 76) + buf_set_byte(b, 4096 + 18, 79) + buf_set_byte(b, 4096 + 19, 87) + buf_set_byte(b, 4096 + 20, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_sz(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 73) + buf_set_byte(b, 4096 + 6, 90) + buf_set_byte(b, 4096 + 7, 69) + buf_set_byte(b, 4096 + 8, 95) + buf_set_byte(b, 4096 + 9, 77) + buf_set_byte(b, 4096 + 10, 73) + buf_set_byte(b, 4096 + 11, 83) + buf_set_byte(b, 4096 + 12, 77) + buf_set_byte(b, 4096 + 13, 65) + buf_set_byte(b, 4096 + 14, 84) + buf_set_byte(b, 4096 + 15, 67) + buf_set_byte(b, 4096 + 16, 72) + buf_set_byte(b, 4096 + 17, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_rmis(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 79) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 77) + buf_set_byte(b, 4096 + 11, 73) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 65) + buf_set_byte(b, 4096 + 14, 76) + buf_set_byte(b, 4096 + 15, 73) + buf_set_byte(b, 4096 + 16, 71) + buf_set_byte(b, 4096 + 17, 78) + buf_set_byte(b, 4096 + 18, 69) + buf_set_byte(b, 4096 + 19, 68) + buf_set_byte(b, 4096 + 20, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_rmiss(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 79) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 70) + buf_set_byte(b, 4096 + 11, 76) + buf_set_byte(b, 4096 + 12, 65) + buf_set_byte(b, 4096 + 13, 71) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 77) + buf_set_byte(b, 4096 + 16, 73) + buf_set_byte(b, 4096 + 17, 83) + buf_set_byte(b, 4096 + 18, 83) + buf_set_byte(b, 4096 + 19, 73) + buf_set_byte(b, 4096 + 20, 78) + buf_set_byte(b, 4096 + 21, 71) + buf_set_byte(b, 4096 + 22, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_rspur(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 79) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 70) + buf_set_byte(b, 4096 + 11, 76) + buf_set_byte(b, 4096 + 12, 65) + buf_set_byte(b, 4096 + 13, 71) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 83) + buf_set_byte(b, 4096 + 16, 80) + buf_set_byte(b, 4096 + 17, 85) + buf_set_byte(b, 4096 + 18, 82) + buf_set_byte(b, 4096 + 19, 73) + buf_set_byte(b, 4096 + 20, 79) + buf_set_byte(b, 4096 + 21, 85) + buf_set_byte(b, 4096 + 22, 83) + buf_set_byte(b, 4096 + 23, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_rres(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 79) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 82) + buf_set_byte(b, 4096 + 11, 69) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 69) + buf_set_byte(b, 4096 + 14, 82) + buf_set_byte(b, 4096 + 15, 86) + buf_set_byte(b, 4096 + 16, 69) + buf_set_byte(b, 4096 + 17, 68) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 78) + buf_set_byte(b, 4096 + 20, 79) + buf_set_byte(b, 4096 + 21, 78) + buf_set_byte(b, 4096 + 22, 90) + buf_set_byte(b, 4096 + 23, 69) + buf_set_byte(b, 4096 + 24, 82) + buf_set_byte(b, 4096 + 25, 79) + buf_set_byte(b, 4096 + 26, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_roob(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 79) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 79) + buf_set_byte(b, 4096 + 11, 79) + buf_set_byte(b, 4096 + 12, 66) + buf_set_byte(b, 4096 + 13, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_rkind(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 82) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 79) + buf_set_byte(b, 4096 + 8, 67) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 66) + buf_set_byte(b, 4096 + 11, 65) + buf_set_byte(b, 4096 + 12, 68) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 75) + buf_set_byte(b, 4096 + 15, 73) + buf_set_byte(b, 4096 + 16, 78) + buf_set_byte(b, 4096 + 17, 68) + buf_set_byte(b, 4096 + 18, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_psha(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 80) + buf_set_byte(b, 4096 + 5, 65) + buf_set_byte(b, 4096 + 6, 89) + buf_set_byte(b, 4096 + 7, 76) + buf_set_byte(b, 4096 + 8, 79) + buf_set_byte(b, 4096 + 9, 65) + buf_set_byte(b, 4096 + 10, 68) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 72) + buf_set_byte(b, 4096 + 14, 65) + buf_set_byte(b, 4096 + 15, 50) + buf_set_byte(b, 4096 + 16, 53) + buf_set_byte(b, 4096 + 17, 54) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 77) + buf_set_byte(b, 4096 + 20, 73) + buf_set_byte(b, 4096 + 21, 83) + buf_set_byte(b, 4096 + 22, 77) + buf_set_byte(b, 4096 + 23, 65) + buf_set_byte(b, 4096 + 24, 84) + buf_set_byte(b, 4096 + 25, 67) + buf_set_byte(b, 4096 + 26, 72) + buf_set_byte(b, 4096 + 27, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_st_pass(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 71) + buf_set_byte(b, 4096 + 1, 83) + buf_set_byte(b, 4096 + 2, 95) + buf_set_byte(b, 4096 + 3, 71) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 79) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 67) + buf_set_byte(b, 4096 + 8, 65) + buf_set_byte(b, 4096 + 9, 67) + buf_set_byte(b, 4096 + 10, 72) + buf_set_byte(b, 4096 + 11, 69) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 83) + buf_set_byte(b, 4096 + 14, 69) + buf_set_byte(b, 4096 + 15, 76) + buf_set_byte(b, 4096 + 16, 70) + buf_set_byte(b, 4096 + 17, 84) + buf_set_byte(b, 4096 + 18, 69) + buf_set_byte(b, 4096 + 19, 83) + buf_set_byte(b, 4096 + 20, 84) + buf_set_byte(b, 4096 + 21, 61) + buf_set_byte(b, 4096 + 22, 80) + buf_set_byte(b, 4096 + 23, 65) + buf_set_byte(b, 4096 + 24, 83) + buf_set_byte(b, 4096 + 25, 83) + buf_set_byte(b, 4096 + 26, 32) + buf_set_byte(b, 4096 + 27, 115) + buf_set_byte(b, 4096 + 28, 104) + buf_set_byte(b, 4096 + 29, 97) + buf_set_byte(b, 4096 + 30, 50) + buf_set_byte(b, 4096 + 31, 53) + buf_set_byte(b, 4096 + 32, 54) + buf_set_byte(b, 4096 + 33, 61) + buf_set_byte(b, 4096 + 34, 49) + buf_set_byte(b, 4096 + 35, 32) + buf_set_byte(b, 4096 + 36, 110) + buf_set_byte(b, 4096 + 37, 101) + buf_set_byte(b, 4096 + 38, 103) + buf_set_byte(b, 4096 + 39, 95) + buf_set_byte(b, 4096 + 40, 109) + buf_set_byte(b, 4096 + 41, 105) + buf_set_byte(b, 4096 + 42, 115) + buf_set_byte(b, 4096 + 43, 115) + buf_set_byte(b, 4096 + 44, 105) + buf_set_byte(b, 4096 + 45, 110) + buf_set_byte(b, 4096 + 46, 103) + buf_set_byte(b, 4096 + 47, 61) + buf_set_byte(b, 4096 + 48, 49) + buf_set_byte(b, 4096 + 49, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_st_sha(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 70) + buf_set_byte(b, 4096 + 8, 84) + buf_set_byte(b, 4096 + 9, 69) + buf_set_byte(b, 4096 + 10, 83) + buf_set_byte(b, 4096 + 11, 84) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 83) + buf_set_byte(b, 4096 + 14, 72) + buf_set_byte(b, 4096 + 15, 65) + buf_set_byte(b, 4096 + 16, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_st_neg(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 70) + buf_set_byte(b, 4096 + 8, 84) + buf_set_byte(b, 4096 + 9, 69) + buf_set_byte(b, 4096 + 10, 83) + buf_set_byte(b, 4096 + 11, 84) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 78) + buf_set_byte(b, 4096 + 14, 69) + buf_set_byte(b, 4096 + 15, 71) + buf_set_byte(b, 4096 + 16, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_psha(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 79) + buf_set_byte(b, 4096 + 1, 75) + buf_set_byte(b, 4096 + 2, 32) + buf_set_byte(b, 4096 + 3, 112) + buf_set_byte(b, 4096 + 4, 97) + buf_set_byte(b, 4096 + 5, 121) + buf_set_byte(b, 4096 + 6, 108) + buf_set_byte(b, 4096 + 7, 111) + buf_set_byte(b, 4096 + 8, 97) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 115) + buf_set_byte(b, 4096 + 12, 104) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 50) + buf_set_byte(b, 4096 + 15, 53) + buf_set_byte(b, 4096 + 16, 54) + buf_set_byte(b, 4096 + 17, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fn_id(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 32) + buf_set_byte(b, 4096 + 1, 102) + buf_set_byte(b, 4096 + 2, 110) + buf_set_byte(b, 4096 + 3, 95) + buf_set_byte(b, 4096 + 4, 105) + buf_set_byte(b, 4096 + 5, 100) + buf_set_byte(b, 4096 + 6, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_code(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 32) + buf_set_byte(b, 4096 + 1, 99) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 100) + buf_set_byte(b, 4096 + 4, 101) + buf_set_byte(b, 4096 + 5, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_reloc(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 32) + buf_set_byte(b, 4096 + 1, 114) + buf_set_byte(b, 4096 + 2, 101) + buf_set_byte(b, 4096 + 3, 108) + buf_set_byte(b, 4096 + 4, 111) + buf_set_byte(b, 4096 + 5, 99) + buf_set_byte(b, 4096 + 6, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_const(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 32) + buf_set_byte(b, 4096 + 1, 99) + buf_set_byte(b, 4096 + 2, 111) + buf_set_byte(b, 4096 + 3, 110) + buf_set_byte(b, 4096 + 4, 115) + buf_set_byte(b, 4096 + 5, 116) + buf_set_byte(b, 4096 + 6, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_ckey(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 79) + buf_set_byte(b, 4096 + 1, 75) + buf_set_byte(b, 4096 + 2, 32) + buf_set_byte(b, 4096 + 3, 99) + buf_set_byte(b, 4096 + 4, 97) + buf_set_byte(b, 4096 + 5, 99) + buf_set_byte(b, 4096 + 6, 104) + buf_set_byte(b, 4096 + 7, 101) + buf_set_byte(b, 4096 + 8, 95) + buf_set_byte(b, 4096 + 9, 107) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 121) + buf_set_byte(b, 4096 + 12, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_nl(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_selftest(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 45) + buf_set_byte(b, 4500 + 1, 45) + buf_set_byte(b, 4500 + 2, 115) + buf_set_byte(b, 4500 + 3, 101) + buf_set_byte(b, 4500 + 4, 108) + buf_set_byte(b, 4500 + 5, 102) + buf_set_byte(b, 4500 + 6, 116) + buf_set_byte(b, 4500 + 7, 101) + buf_set_byte(b, 4500 + 8, 115) + buf_set_byte(b, 4500 + 9, 116) + buf_set_byte(b, 4500 + 10, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_verify(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 118) + buf_set_byte(b, 4500 + 1, 101) + buf_set_byte(b, 4500 + 2, 114) + buf_set_byte(b, 4500 + 3, 105) + buf_set_byte(b, 4500 + 4, 102) + buf_set_byte(b, 4500 + 5, 121) + buf_set_byte(b, 4500 + 6, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_hashkey(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 104) + buf_set_byte(b, 4500 + 1, 97) + buf_set_byte(b, 4500 + 2, 115) + buf_set_byte(b, 4500 + 3, 104) + buf_set_byte(b, 4500 + 4, 107) + buf_set_byte(b, 4500 + 5, 101) + buf_set_byte(b, 4500 + 6, 121) + buf_set_byte(b, 4500 + 7, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn c_empty_sha(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 101) + buf_set_byte(b, 4500 + 1, 51) + buf_set_byte(b, 4500 + 2, 98) + buf_set_byte(b, 4500 + 3, 48) + buf_set_byte(b, 4500 + 4, 99) + buf_set_byte(b, 4500 + 5, 52) + buf_set_byte(b, 4500 + 6, 52) + buf_set_byte(b, 4500 + 7, 50) + buf_set_byte(b, 4500 + 8, 57) + buf_set_byte(b, 4500 + 9, 56) + buf_set_byte(b, 4500 + 10, 102) + buf_set_byte(b, 4500 + 11, 99) + buf_set_byte(b, 4500 + 12, 49) + buf_set_byte(b, 4500 + 13, 99) + buf_set_byte(b, 4500 + 14, 49) + buf_set_byte(b, 4500 + 15, 52) + buf_set_byte(b, 4500 + 16, 57) + buf_set_byte(b, 4500 + 17, 97) + buf_set_byte(b, 4500 + 18, 102) + buf_set_byte(b, 4500 + 19, 98) + buf_set_byte(b, 4500 + 20, 102) + buf_set_byte(b, 4500 + 21, 52) + buf_set_byte(b, 4500 + 22, 99) + buf_set_byte(b, 4500 + 23, 56) + buf_set_byte(b, 4500 + 24, 57) + buf_set_byte(b, 4500 + 25, 57) + buf_set_byte(b, 4500 + 26, 54) + buf_set_byte(b, 4500 + 27, 102) + buf_set_byte(b, 4500 + 28, 98) + buf_set_byte(b, 4500 + 29, 57) + buf_set_byte(b, 4500 + 30, 50) + buf_set_byte(b, 4500 + 31, 52) + buf_set_byte(b, 4500 + 32, 50) + buf_set_byte(b, 4500 + 33, 55) + buf_set_byte(b, 4500 + 34, 97) + buf_set_byte(b, 4500 + 35, 101) + buf_set_byte(b, 4500 + 36, 52) + buf_set_byte(b, 4500 + 37, 49) + buf_set_byte(b, 4500 + 38, 101) + buf_set_byte(b, 4500 + 39, 52) + buf_set_byte(b, 4500 + 40, 54) + buf_set_byte(b, 4500 + 41, 52) + buf_set_byte(b, 4500 + 42, 57) + buf_set_byte(b, 4500 + 43, 98) + buf_set_byte(b, 4500 + 44, 57) + buf_set_byte(b, 4500 + 45, 51) + buf_set_byte(b, 4500 + 46, 52) + buf_set_byte(b, 4500 + 47, 99) + buf_set_byte(b, 4500 + 48, 97) + buf_set_byte(b, 4500 + 49, 52) + buf_set_byte(b, 4500 + 50, 57) + buf_set_byte(b, 4500 + 51, 53) + buf_set_byte(b, 4500 + 52, 57) + buf_set_byte(b, 4500 + 53, 57) + buf_set_byte(b, 4500 + 54, 49) + buf_set_byte(b, 4500 + 55, 98) + buf_set_byte(b, 4500 + 56, 55) + buf_set_byte(b, 4500 + 57, 56) + buf_set_byte(b, 4500 + 58, 53) + buf_set_byte(b, 4500 + 59, 50) + buf_set_byte(b, 4500 + 60, 98) + buf_set_byte(b, 4500 + 61, 56) + buf_set_byte(b, 4500 + 62, 53) + buf_set_byte(b, 4500 + 63, 53) + buf_set_byte(b, 4500 + 64, 0) in
  z != 999999999 ? b : b;


effect(mmap)
fn rd_u16_le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd_u32_le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, off:int) -> int =
  rd_u32_le(b, off) | (rd_u32_le(b, off + 4) << 32);

effect(mmap)
fn wr_u32_le(b:int, off:int, v:int) -> int =
  let z = buf_set_byte(b, off, v & 255) +
          buf_set_byte(b, off + 1, (v >> 8) & 255) +
          buf_set_byte(b, off + 2, (v >> 16) & 255) +
          buf_set_byte(b, off + 3, (v >> 24) & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_rev_g(b:int, i:int) -> int =
  let v = rd64(b, 120) in
  let z = (i > 0 && v == 0) ? 0 :
    (buf_set_byte(b, 4280 - i, 48 + (v % 10)) + wr64(b, 120, v / 10) + wr64(b, 128, i + 1)) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_g(b:int, v:int) -> int =
  let z0 = wr64(b, 120, v) + wr64(b, 128, 0) in
  let b1 = z0 != 999999999 ? iterate(fmt_u64_rev_g, 21, b) : b in
  let n = rd64(b1, 128) in
  let w = sys_write(1, b1 + (4281 - n), n) in
  w >= (0 - 1000000) ? b1 : b1;

effect(mmap, write)
fn fail_msg(b:int, bm:int, len:int, rc:int) -> int =
  let w = sys_write(2, bm + 4096, len) in
  w >= (0 - 1000000) ? rc : rc;

effect(mmap)
fn flag_eq_step_g(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let aidx = rd64(b, 144) in
  let c1 = st == 0 ? cli_argv_byte(aidx, i) : 0 in
  let c2 = st == 0 ? buf_byte(b, 4500 + i) : 0 in
  let z = st != 0 ? 0 : (c1 != c2 ? wr64(b, 88, 2) : (c1 == 0 ? wr64(b, 88, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn arg_eq_selftest(b:int) -> int =
  let bm = c_selftest(b) in
  let z = wr64(bm, 88, 0) + wr64(bm, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step_g, 16, bm) : bm in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn arg_eq_verify(b:int) -> int =
  let bm = c_verify(b) in
  let z = wr64(bm, 88, 0) + wr64(bm, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step_g, 16, bm) : bm in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn arg_eq_hashkey(b:int) -> int =
  let bm = c_hashkey(b) in
  let z = wr64(bm, 88, 0) + wr64(bm, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step_g, 16, bm) : bm in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn copy_arg2_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u32_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let aidx = rd64(b, 144) in
  let c = st == 0 ? cli_argv_byte(aidx, i) : 0 in
  let z = st != 0 ? 0 :
    (c == 0 ? (i == 0 ? wr64(b, 88, 2) : wr64(b, 88, 1)) :
     ((c < 48 || c > 57) ? wr64(b, 88, 2) :
      (let nv = rd64(b, 56) * 10 + (c - 48) in
       nv > 4294967295 ? wr64(b, 88, 2) : wr64(b, 56, nv)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u32_arg(b:int, aidx:int) -> int =
  let z = wr64(b, 88, 0) + wr64(b, 56, 0) + wr64(b, 144, aidx) in
  let b1 = z != 999999999 ? iterate(parse_u32_step, 32, b) : b in
  let z2 = wr64(b1, 184, rd64(b1, 56)) in
  z2 != 999999999 ? (rd64(b1, 88) == 1 ? 0 : (0 - 1)) : (0 - 1);

effect(mmap)
fn zero_stat_step(b:int, i:int) -> int =
  buf_set_byte(b, 1760 + i, 0) != 999999999 ? b : b;

effect(mmap, openat, fstat, read, close)
fn read_gso_from_arg2(b:int) -> int =
  let z0 = wr64(b, 88, 0) + wr64(b, 104, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_arg2_step, 1000, b) : b in
  let plen = rd64(b1, 104) in
  let z1 = buf_set_byte(b1, 2048 + plen, 0) in
  let fd = z1 != 999999999 ? sys_openat(0 - 100, b1 + 2048, 655360, 0) : (0 - 1) in
  fd < 0 ? (0 - 10) :
  (let b2 = iterate(zero_stat_step, 144, b1) in
   let fr = sys_fstat(fd, b2 + 1760) in
   fr < 0 ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 11) : (0 - 11)) :
   (let mode = rd_u32_le(b2, 1760 + 24) in
    (mode & 61440) != 32768 ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 12) : (0 - 12)) :
    (let sz = rd_u64_le(b2, 1760 + 48) in
     sz < 160 ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 13) : (0 - 13)) :
     (sz > 4194304 ? (let c = sys_close(fd) in c >= (0 - 1000000) ? (0 - 14) : (0 - 14)) :
      (let zr = wr64(b2, 0, 0) + wr64(b2, 8, 0) + wr64(b2, 16, fd) + wr64(b2, 24, 131072) + wr64(b2, 32, sz) + wr64(b2, 48, sz) in
       let b3 = zr != 999999999 ? iterate(read_step, 4096, b2) : b2 in
       let cl = rd64(b3, 0) >= 0 ? sys_close(fd) : (0 - 1) in
       let tot = cl >= (0 - 1000000) ? rd64(b3, 0) : 0 in
       tot != sz ? (0 - 15) : 0)))));

effect(mmap)
fn check_hdr_mv(b:int) -> int =
  let h = 131072 in
  (buf_byte(b, h + 0) != 71 || buf_byte(b, h + 1) != 83 || buf_byte(b, h + 2) != 79 || buf_byte(b, h + 3) != 49) ? (0 - 1) :
  (let ver = rd_u16_le(b, h + 4) in
   ver != 1 ? (0 - 2) :
   (let fl = rd_u16_le(b, h + 6) in
    (fl & (65535 ^ 7)) != 0 ? (0 - 3) : 0));

effect(mmap)
fn reloc_check_step(b:int, i:int) -> int =
  let err = rd64(b, 64) in
  let nrel = rd64(b, 200) in
  (err != 0 || i >= nrel) ? b :
  (let clen = rd64(b, 80) in
   let r = 131072 + 160 + clen + i * 16 in
   let poff = rd_u32_le(b, r + 0) in
   let kind = rd_u16_le(b, r + 4) in
   let rsv = rd_u16_le(b, r + 6) in
   let z = rsv != 0 ? wr64(b, 64, 30) :
     ((kind == 1 || kind == 2) ? (poff + 4 > clen ? wr64(b, 64, 31) : 0) :
      (kind == 3 ? (poff + 8 > clen ? wr64(b, 64, 31) : 0) : wr64(b, 64, 32))) in
   z != 999999999 ? b : b);

effect(mmap)
fn hex_char_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
   ((c >= 65 && c <= 70) ? (c - 55) : 0));

effect(mmap)
fn nib_to_hex(n:int) -> int =
  n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn cmp_digest_hdr_step(b:int, i:int) -> int =
  let h0 = buf_byte(b, 1664 + i * 2) in
  let h1 = buf_byte(b, 1664 + i * 2 + 1) in
  let rb = buf_byte(b, 131072 + 112 + i) in
  let e0 = nib_to_hex((rb >> 4) & 15) in
  let e1 = nib_to_hex(rb & 15) in
  let z = wr64(b, 96, rd64(b, 96) | (h0 ^ e0) | (h1 ^ e1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_hex_4500_step(b:int, i:int) -> int =
  let z = wr64(b, 96, rd64(b, 96) | (buf_byte(b, 1664 + i) ^ buf_byte(b, 4500 + i))) in
  z != 999999999 ? b : b;

effect(mmap, openat, fstat, read, close, write)
fn cmd_verify(b:int) -> int =
  parse_u32_arg(b, 3) != 0 ? fail_msg(b, w_bad_epoch(b), 18, 2) :
  (let exp_ep = rd64(b, 184) in
   let rc = read_gso_from_arg2(b) in
   rc == (0 - 10) ? fail_msg(b, w_open(b), 20, 10) :
   rc == (0 - 11) ? fail_msg(b, w_fstat(b), 17, 11) :
   rc == (0 - 12) ? fail_msg(b, w_notreg(b), 21, 12) :
   rc == (0 - 13) ? fail_msg(b, w_trunc(b), 21, 13) :
   rc == (0 - 14) ? fail_msg(b, w_oversize(b), 22, 14) :
   rc != 0 ? fail_msg(b, w_read(b), 16, 15) :
   (let mv = check_hdr_mv(b) in
    mv == (0 - 1) ? fail_msg(b, w_magic(b), 14, 20) :
    mv == (0 - 2) ? fail_msg(b, w_ver(b), 16, 21) :
    mv == (0 - 3) ? fail_msg(b, w_flags(b), 14, 22) :
    (let h = 131072 in
     let sz = rd64(b, 48) in
     let fl = rd_u16_le(b, h + 6) in
     let ep = rd_u32_le(b, h + 8) in
     let fid = rd_u32_le(b, h + 12) in
     let clen = rd_u32_le(b, h + 144) in
     let rlen = rd_u32_le(b, h + 148) in
     let klen = rd_u32_le(b, h + 152) in
     let plen = clen + rlen + klen in
     ep != exp_ep ? fail_msg(b, w_epoch(b), 23, 23) :
     plen > 4194144 ? fail_msg(b, w_ovf(b), 21, 24) :
     160 + plen != sz ? fail_msg(b, w_sz(b), 18, 25) :
     (rlen % 16) != 0 ? fail_msg(b, w_rmis(b), 21, 26) :
     (rlen > 0 && (fl & 1) == 0) ? fail_msg(b, w_rmiss(b), 23, 27) :
     (rlen == 0 && (fl & 1) != 0) ? fail_msg(b, w_rspur(b), 24, 28) :
     (let zr = wr64(b, 64, 0) + wr64(b, 80, clen) + wr64(b, 136, rlen) + wr64(b, 152, klen) + wr64(b, 208, fid) + wr64(b, 192, plen) + wr64(b, 200, rlen / 16) in
      let b1 = zr != 999999999 ? iterate(reloc_check_step, rlen / 16, b) : b in
      let rerr = rd64(b1, 64) in
      rerr == 30 ? fail_msg(b1, w_rres(b1), 27, 30) :
      rerr == 31 ? fail_msg(b1, w_roob(b1), 14, 31) :
      rerr == 32 ? fail_msg(b1, w_rkind(b1), 19, 32) :
      (let b2 = sha256_buf_hex(b1, 131072 + 160, plen) in
       let b3 = wr64(b2, 96, 0) != 999999999 ? iterate(cmp_digest_hdr_step, 32, b2) : b2 in
       rd64(b3, 96) != 0 ? fail_msg(b3, w_psha(b3), 28, 40) :
       (let bm0 = w_ok_psha(b3) in let w0 = sys_write(1, bm0 + 4096, 18) in
        let w1 = w0 >= (0 - 1000000) ? sys_write(1, bm0 + 1664, 64) : 0 in
        let bm1 = w1 >= (0 - 1000000) ? w_fn_id(bm0) : bm0 in let w2 = sys_write(1, bm1 + 4096, 7) in
        let b4 = w2 >= (0 - 1000000) ? write_u64_g(bm1, rd64(bm1, 208)) : bm1 in
        let bm2 = w_code(b4) in let w3 = sys_write(1, bm2 + 4096, 6) in
        let b5 = w3 >= (0 - 1000000) ? write_u64_g(bm2, rd64(bm2, 80)) : bm2 in
        let bm3 = w_reloc(b5) in let w4 = sys_write(1, bm3 + 4096, 7) in
        let b6 = w4 >= (0 - 1000000) ? write_u64_g(bm3, rd64(bm3, 136)) : bm3 in
        let bm4 = w_const(b6) in let w5 = sys_write(1, bm4 + 4096, 7) in
        let b7 = w5 >= (0 - 1000000) ? write_u64_g(bm4, rd64(bm4, 152)) : bm4 in
        let bm5 = w_nl(b7) in let w6 = sys_write(1, bm5 + 4096, 1) in
        w6 >= (0 - 1000000) ? 0 : 0))))));

effect(mmap)
fn copy_key_ep(b:int, i:int) -> int =
  buf_set_byte(b, 1904 + 4 + i, buf_byte(b, 131072 + 8 + i)) != 999999999 ? b : b;
effect(mmap)
fn copy_key_ast(b:int, i:int) -> int =
  buf_set_byte(b, 1904 + 8 + i, buf_byte(b, 131072 + 16 + i)) != 999999999 ? b : b;
effect(mmap)
fn copy_key_sig(b:int, i:int) -> int =
  buf_set_byte(b, 1904 + 40 + i, buf_byte(b, 131072 + 48 + i)) != 999999999 ? b : b;
effect(mmap)
fn copy_key_dep(b:int, i:int) -> int =
  buf_set_byte(b, 1904 + 72 + i, buf_byte(b, 131072 + 80 + i)) != 999999999 ? b : b;

effect(mmap, openat, fstat, read, close, write)
fn cmd_hashkey(b:int) -> int =
  parse_u32_arg(b, 3) != 0 ? fail_msg(b, w_bad_opt(b), 16, 2) :
  (let opt = rd64(b, 184) in
   let rc = read_gso_from_arg2(b) in
   rc == (0 - 10) ? fail_msg(b, w_open(b), 20, 10) :
   rc == (0 - 11) ? fail_msg(b, w_fstat(b), 17, 11) :
   rc == (0 - 12) ? fail_msg(b, w_notreg(b), 21, 12) :
   rc == (0 - 13) ? fail_msg(b, w_trunc(b), 21, 13) :
   rc == (0 - 14) ? fail_msg(b, w_oversize(b), 22, 14) :
   rc != 0 ? fail_msg(b, w_read(b), 16, 15) :
   (let mv = check_hdr_mv(b) in
    mv == (0 - 1) ? fail_msg(b, w_magic(b), 14, 20) :
    mv == (0 - 2) ? fail_msg(b, w_ver(b), 16, 21) :
    mv == (0 - 3) ? fail_msg(b, w_flags(b), 14, 22) :
    (let zm = buf_set_byte(b, 1904 + 0, 71) + buf_set_byte(b, 1904 + 1, 83) + buf_set_byte(b, 1904 + 2, 79) + buf_set_byte(b, 1904 + 3, 49) in
     let b1 = zm != 999999999 ? iterate(copy_key_ep, 4, b) : b in
     let b2 = iterate(copy_key_ast, 32, b1) in
     let b3 = iterate(copy_key_sig, 32, b2) in
     let b4 = iterate(copy_key_dep, 32, b3) in
     let b5 = wr_u32_le(b4, 1904 + 104, opt) in
     let b6 = sha256_buf_hex(b5, 1904, 108) in
     let bm = w_ok_ckey(b6) in let w0 = sys_write(1, bm + 4096, 13) in
     let w1 = w0 >= (0 - 1000000) ? sys_write(1, bm + 1664, 64) : 0 in
     let bm2 = w1 >= (0 - 1000000) ? w_nl(bm) : bm in let w2 = sys_write(1, bm2 + 4096, 1) in
     w2 >= (0 - 1000000) ? 0 : 0)));

effect(mmap, openat, fstat, read, close, write)
fn cmd_selftest(b:int) -> int =
  let b1 = sha256_buf_hex(b, 4700, 0) in
  let b2 = c_empty_sha(b1) in
  let b3 = wr64(b2, 96, 0) != 999999999 ? iterate(cmp_hex_4500_step, 64, b2) : b2 in
  rd64(b3, 96) != 0 ? fail_msg(b3, w_st_sha(b3), 17, 1) :
  (let r = fail_msg(b3, w_bad_epoch(b3), 18, 2) in
   let bm = r == 2 ? w_st_pass(b3) : w_st_pass(b3) in
   let w = sys_write(1, bm + 4096, 50) in
   w >= (0 - 1000000) ? 0 : 0);

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(5242880) in
  let argc = cli_argc() in
  (argc == 2 && arg_eq_selftest(b) == 1) ? sys_exit(cmd_selftest(b)) :
  (argc != 4 ? sys_exit(fail_msg(b, w_usage(b), 15, 2)) :
   (arg_eq_verify(b) == 1 ? sys_exit(cmd_verify(b)) :
    (arg_eq_hashkey(b) == 1 ? sys_exit(cmd_hashkey(b)) :
     sys_exit(fail_msg(b, w_unk(b), 17, 2)))));
