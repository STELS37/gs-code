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
fn copy_dir_full(b:int, i:int) -> int =
  buf_set_byte(b, 5120 + i, buf_byte(b, 3072 + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_name_full(b:int, i:int) -> int =
  let pos = rd64(b, 72) in
  let dlen = rd64(b, 48) in
  buf_set_byte(b, 5120 + dlen + i, buf_byte(b, 65536 + pos + 66 + i)) != 999999999 ? b : b;

effect(mmap)
fn find_eol_step(b:int, _k:int) -> int =
  let e = rd64(b, 80) in
  let mlen = rd64(b, 40) in
  let z = (e < mlen && buf_byte(b, 65536 + e) != 10) ? wr64(b, 80, e + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn chk_hex_step(b:int, i:int) -> int =
  let pos = rd64(b, 72) in
  let c = buf_byte(b, 65536 + pos + i) in
  let z = is_hex(c) == 0 ? wr64(b, 112, 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_hex_step(b:int, i:int) -> int =
  let pos = rd64(b, 72) in
  let e = lower_hex(buf_byte(b, 65536 + pos + i)) in
  let g = buf_byte(b, 1664 + i) in
  let z = wr64(b, 96, rd64(b, 96) | (e ^ g)) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn verify_entry(b:int, pos:int, llen:int) -> int =
  let b1 = wr64(b, 112, 0) != 999999999 ? iterate(chk_hex_step, 64, b) : b in
  rd64(b1, 112) != 0 ? 0 :
  (let dlen = rd64(b1, 48) in
   let nlen = llen - 66 in
   (dlen + nlen + 1 >= 1024) ? 0 :
   (let b2 = iterate(copy_dir_full, dlen, b1) in
    let b3 = iterate(copy_name_full, nlen, b2) in
    let zn = buf_set_byte(b3, 5120 + dlen + nlen, 0) in
    let fd = zn != 999999999 ? sys_openat(0 - 100, b3 + 5120, 655360, 0) : (0 - 1) in
    fd < 0 ? 0 :
    (let zr = wr64(b3, 0, 0) + wr64(b3, 8, 0) + wr64(b3, 16, fd) + wr64(b3, 24, 131072) + wr64(b3, 32, 262144) in
     let b4 = zr != 999999999 ? iterate(read_step, 512, b3) : b3 in
     let cl = sys_close(fd) in
     let tot = cl >= (0 - 1000000) ? rd64(b4, 0) : 262144 in
     let st = rd64(b4, 8) in
     (st == 2 || tot >= 262144) ? 0 :
     (let b5 = sha256_buf_hex(b4, 131072, tot) in
      let b6 = wr64(b5, 96, 0) != 999999999 ? iterate(cmp_hex_step, 64, b5) : b5 in
      rd64(b6, 96) == 0 ? 1 : 0))));

effect(mmap, openat, read, close)
fn line_step(b:int, _k:int) -> int =
  let pos = rd64(b, 72) in
  let mlen = rd64(b, 40) in
  pos >= mlen ? b :
  (let b1 = wr64(b, 80, pos) != 999999999 ? iterate(find_eol_step, 1200, b) : b in
   let endp = rd64(b1, 80) in
   let raw_len = endp - pos in
   let llen = (raw_len > 0 && buf_byte(b1, 65536 + pos + raw_len - 1) == 13) ? (raw_len - 1) : raw_len in
   let is_sum = (llen >= 67 && buf_byte(b1, 65536 + pos + 64) == 32 &&
                 (buf_byte(b1, 65536 + pos + 65) == 32 || buf_byte(b1, 65536 + pos + 65) == 42)) ? 1 : 0 in
   let b2 = is_sum == 1 ?
     (verify_entry(b1, pos, llen) == 1 ?
       (wr64(b1, 56, rd64(b1, 56) + 1) != 999999999 ? b1 : b1) :
       (wr64(b1, 64, rd64(b1, 64) + 1) != 999999999 ? b1 : b1)) :
     (llen > 0 ? (wr64(b1, 64, rd64(b1, 64) + 1) != 999999999 ? b1 : b1) : b1) in
   wr64(b2, 72, endp + 1) != 999999999 ? b2 : b2);


effect(mmap)
fn w_st_ok(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 79) + buf_set_byte(b, 4096 + 1, 75) + buf_set_byte(b, 4096 + 2, 32) + buf_set_byte(b, 4096 + 3, 115) + buf_set_byte(b, 4096 + 4, 101) + buf_set_byte(b, 4096 + 5, 108) + buf_set_byte(b, 4096 + 6, 102) + buf_set_byte(b, 4096 + 7, 116) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 116) + buf_set_byte(b, 4096 + 11, 61) + buf_set_byte(b, 4096 + 12, 103) + buf_set_byte(b, 4096 + 13, 114) + buf_set_byte(b, 4096 + 14, 101) + buf_set_byte(b, 4096 + 15, 101) + buf_set_byte(b, 4096 + 16, 110) + buf_set_byte(b, 4096 + 17, 99) + buf_set_byte(b, 4096 + 18, 104) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 116) + buf_set_byte(b, 4096 + 21, 95) + buf_set_byte(b, 4096 + 22, 105) + buf_set_byte(b, 4096 + 23, 111) + buf_set_byte(b, 4096 + 24, 95) + buf_set_byte(b, 4096 + 25, 119) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 118) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 50) + buf_set_byte(b, 4096 + 30, 95) + buf_set_byte(b, 4096 + 31, 115) + buf_set_byte(b, 4096 + 32, 117) + buf_set_byte(b, 4096 + 33, 105) + buf_set_byte(b, 4096 + 34, 116) + buf_set_byte(b, 4096 + 35, 101) + buf_set_byte(b, 4096 + 36, 95) + buf_set_byte(b, 4096 + 37, 103) + buf_set_byte(b, 4096 + 38, 97) + buf_set_byte(b, 4096 + 39, 116) + buf_set_byte(b, 4096 + 40, 101) + buf_set_byte(b, 4096 + 41, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_g_pass(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 71) + buf_set_byte(b, 4096 + 1, 65) + buf_set_byte(b, 4096 + 2, 84) + buf_set_byte(b, 4096 + 3, 69) + buf_set_byte(b, 4096 + 4, 95) + buf_set_byte(b, 4096 + 5, 80) + buf_set_byte(b, 4096 + 6, 65) + buf_set_byte(b, 4096 + 7, 83) + buf_set_byte(b, 4096 + 8, 83) + buf_set_byte(b, 4096 + 9, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_g_fail(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 71) + buf_set_byte(b, 4096 + 1, 65) + buf_set_byte(b, 4096 + 2, 84) + buf_set_byte(b, 4096 + 3, 69) + buf_set_byte(b, 4096 + 4, 95) + buf_set_byte(b, 4096 + 5, 70) + buf_set_byte(b, 4096 + 6, 65) + buf_set_byte(b, 4096 + 7, 73) + buf_set_byte(b, 4096 + 8, 76) + buf_set_byte(b, 4096 + 9, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_g_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 71) + buf_set_byte(b, 4096 + 1, 65) + buf_set_byte(b, 4096 + 2, 84) + buf_set_byte(b, 4096 + 3, 69) + buf_set_byte(b, 4096 + 4, 95) + buf_set_byte(b, 4096 + 5, 70) + buf_set_byte(b, 4096 + 6, 65) + buf_set_byte(b, 4096 + 7, 73) + buf_set_byte(b, 4096 + 8, 76) + buf_set_byte(b, 4096 + 9, 32) + buf_set_byte(b, 4096 + 10, 111) + buf_set_byte(b, 4096 + 11, 112) + buf_set_byte(b, 4096 + 12, 101) + buf_set_byte(b, 4096 + 13, 110) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 117) + buf_set_byte(b, 4096 + 17, 109) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_g_usage(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 85) + buf_set_byte(b, 4096 + 1, 83) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 71) + buf_set_byte(b, 4096 + 4, 69) + buf_set_byte(b, 4096 + 5, 58) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 45) + buf_set_byte(b, 4096 + 8, 45) + buf_set_byte(b, 4096 + 9, 115) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 108) + buf_set_byte(b, 4096 + 12, 102) + buf_set_byte(b, 4096 + 13, 116) + buf_set_byte(b, 4096 + 14, 101) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 32) + buf_set_byte(b, 4096 + 18, 124) + buf_set_byte(b, 4096 + 19, 32) + buf_set_byte(b, 4096 + 20, 45) + buf_set_byte(b, 4096 + 21, 45) + buf_set_byte(b, 4096 + 22, 118) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 114) + buf_set_byte(b, 4096 + 25, 105) + buf_set_byte(b, 4096 + 26, 102) + buf_set_byte(b, 4096 + 27, 121) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 60) + buf_set_byte(b, 4096 + 30, 83) + buf_set_byte(b, 4096 + 31, 72) + buf_set_byte(b, 4096 + 32, 65) + buf_set_byte(b, 4096 + 33, 50) + buf_set_byte(b, 4096 + 34, 53) + buf_set_byte(b, 4096 + 35, 54) + buf_set_byte(b, 4096 + 36, 83) + buf_set_byte(b, 4096 + 37, 85) + buf_set_byte(b, 4096 + 38, 77) + buf_set_byte(b, 4096 + 39, 83) + buf_set_byte(b, 4096 + 40, 62) + buf_set_byte(b, 4096 + 41, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg_n_step(b:int, i:int) -> int =
  let aidx = rd64(b, 144) in
  let c = cli_argv_byte(aidx, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn flag_eq_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let c1 = st == 0 ? cli_argv_byte(1, i) : 0 in
  let c2 = st == 0 ? buf_byte(b, 4500 + i) : 0 in
  let z = st != 0 ? 0 : (c1 != c2 ? wr64(b, 88, 2) : (c1 == 0 ? wr64(b, 88, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn arg1_eq_selftest(b:int) -> int =
  let z = buf_set_byte(b, 4500, 45) + buf_set_byte(b, 4501, 45) + buf_set_byte(b, 4502, 115) +
          buf_set_byte(b, 4503, 101) + buf_set_byte(b, 4504, 108) + buf_set_byte(b, 4505, 102) +
          buf_set_byte(b, 4506, 116) + buf_set_byte(b, 4507, 101) + buf_set_byte(b, 4508, 115) +
          buf_set_byte(b, 4509, 116) + buf_set_byte(b, 4510, 0) + wr64(b, 88, 0) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 16, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn arg1_eq_verify(b:int) -> int =
  let z = buf_set_byte(b, 4500, 45) + buf_set_byte(b, 4501, 45) + buf_set_byte(b, 4502, 118) +
          buf_set_byte(b, 4503, 101) + buf_set_byte(b, 4504, 114) + buf_set_byte(b, 4505, 105) +
          buf_set_byte(b, 4506, 102) + buf_set_byte(b, 4507, 121) + buf_set_byte(b, 4508, 0) + wr64(b, 88, 0) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 16, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn fmt_u64_rev(b:int, i:int) -> int =
  let v = rd64(b, 120) in
  let p = rd64(b, 128) in
  let d = v - (v / 10) * 10 in
  let z = v > 0 ? (buf_set_byte(b, 4200 + p, 48 + d) + wr64(b, 120, v / 10) + wr64(b, 128, p + 1)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_out(b:int, i:int) -> int =
  let n = rd64(b, 128) in
  let c = buf_byte(b, 4200 + n - 1 - i) in
  buf_set_byte(b, 4250 + i, c) != 999999999 ? b : b;

effect(mmap, write)
fn write_u64(b:int, val:int) -> int =
  let z0 = val == 0 ? (buf_set_byte(b, 4250, 48) + wr64(b, 128, 1)) :
    (let z1 = wr64(b, 120, val) + wr64(b, 128, 0) in
     let br = z1 != 999999999 ? iterate(fmt_u64_rev, 20, b) : b in
     let bo = iterate(fmt_u64_out, rd64(br, 128), br) in
     wr64(bo, 128, rd64(br, 128))) in
  let n = rd64(b, 128) in
  let w = z0 != 999999999 ? sys_write(1, b + 4250, n) : 0 in
  w >= (0 - 1000000) ? b : b;

effect(mmap)
fn w_bm_pfx_c0(b:int) -> int =
  let z = buf_set_byte(b, 4096, 103) + buf_set_byte(b, 4097, 115) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 98) + buf_set_byte(b, 4100, 101) + buf_set_byte(b, 4101, 104) + buf_set_byte(b, 4102, 97) + buf_set_byte(b, 4103, 118) + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 109) + buf_set_byte(b, 4106, 97) + buf_set_byte(b, 4107, 115) + buf_set_byte(b, 4108, 116) + buf_set_byte(b, 4109, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bm_pfx_c1(b:int) -> int =
  let z = buf_set_byte(b, 4110, 114) + buf_set_byte(b, 4111, 95) + buf_set_byte(b, 4112, 103) + buf_set_byte(b, 4113, 97) + buf_set_byte(b, 4114, 116) + buf_set_byte(b, 4115, 101) + buf_set_byte(b, 4116, 32) + buf_set_byte(b, 4117, 118) + buf_set_byte(b, 4118, 101) + buf_set_byte(b, 4119, 114) + buf_set_byte(b, 4120, 105) + buf_set_byte(b, 4121, 102) + buf_set_byte(b, 4122, 105) + buf_set_byte(b, 4123, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bm_pfx_c2(b:int) -> int =
  let z = buf_set_byte(b, 4124, 100) + buf_set_byte(b, 4125, 61) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bm_pfx(b:int) -> int = w_bm_pfx_c2(w_bm_pfx_c1(w_bm_pfx_c0(b)));
effect(mmap)
fn w_bm_mid(b:int) -> int =
  let z = buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105) + buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 101) + buf_set_byte(b, 4146, 100) + buf_set_byte(b, 4147, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_bm_miss_c0(b:int) -> int =
  let z = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 65) + buf_set_byte(b, 4098, 84) + buf_set_byte(b, 4099, 69) + buf_set_byte(b, 4100, 95) + buf_set_byte(b, 4101, 70) + buf_set_byte(b, 4102, 65) + buf_set_byte(b, 4103, 73) + buf_set_byte(b, 4104, 76) + buf_set_byte(b, 4105, 32) + buf_set_byte(b, 4106, 109) + buf_set_byte(b, 4107, 105) + buf_set_byte(b, 4108, 115) + buf_set_byte(b, 4109, 115) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bm_miss_c1(b:int) -> int =
  let z = buf_set_byte(b, 4110, 105) + buf_set_byte(b, 4111, 110) + buf_set_byte(b, 4112, 103) + buf_set_byte(b, 4113, 32) + buf_set_byte(b, 4114, 83) + buf_set_byte(b, 4115, 72) + buf_set_byte(b, 4116, 65) + buf_set_byte(b, 4117, 50) + buf_set_byte(b, 4118, 53) + buf_set_byte(b, 4119, 54) + buf_set_byte(b, 4120, 83) + buf_set_byte(b, 4121, 85) + buf_set_byte(b, 4122, 77) + buf_set_byte(b, 4123, 83) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bm_miss_c2(b:int) -> int =
  let z = buf_set_byte(b, 4124, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_bm_miss(b:int) -> int = w_bm_miss_c2(w_bm_miss_c1(w_bm_miss_c0(b)));

effect(mmap)
fn copy_arg1_step(b:int, i:int) -> int =
  let done = rd64(b, 88) in
  done == 1 ? b :
  (let ch = cli_argv_byte(1, i) in
   ch == 0 ?
     (let z = wr64(b, 88, 1) + wr64(b, 104, i) in z != 999999999 ? b : b) :
     (let z = buf_set_byte(b, 2048 + i, ch) in z != 999999999 ? b : b));

effect(mmap)
fn copy_dir_arg(b:int, i:int) -> int =
  let z = buf_set_byte(b, 3072 + i, buf_byte(b, 2048 + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn append_sums(b:int, dlen:int) -> int =
  let need_slash = (dlen > 0 && buf_byte(b, 2048 + dlen - 1) != 47) ? 1 : 0 in
  let z0 = need_slash == 1 ? (buf_set_byte(b, 2048 + dlen, 47) + wr64(b, 48, dlen + 1)) : wr64(b, 48, dlen) in
  let p = z0 != 999999999 ? rd64(b, 48) : dlen in
  let z1 = buf_set_byte(b, 2048 + p + 0, 83) + buf_set_byte(b, 2048 + p + 1, 72) +
           buf_set_byte(b, 2048 + p + 2, 65) + buf_set_byte(b, 2048 + p + 3, 50) +
           buf_set_byte(b, 2048 + p + 4, 53) + buf_set_byte(b, 2048 + p + 5, 54) +
           buf_set_byte(b, 2048 + p + 6, 83) + buf_set_byte(b, 2048 + p + 7, 85) +
           buf_set_byte(b, 2048 + p + 8, 77) + buf_set_byte(b, 2048 + p + 9, 83) +
           buf_set_byte(b, 2048 + p + 10, 0) in
  z1 != 999999999 ? b : b;

effect(mmap, write, exit_group)
fn emit_behav_res(b:int, ok:int, fail:int) -> int =
  let bm = w_bm_pfx(b) in
  let w1 = sys_write(1, bm + 4096, 30) in
  let b1 = w1 >= (0 - 1000000) ? write_u64(bm, ok) : bm in
  let b2 = w_bm_mid(b1) in
  let w2 = sys_write(1, b2 + 4140, 8) in
  let b3 = w2 >= (0 - 1000000) ? write_u64(b2, fail) : b2 in
  let z2 = buf_set_byte(b3, 4290, 10) in
  let w3 = z2 != 999999999 ? sys_write(1, b3 + 4290, 1) : 0 in
  let rc = (fail == 0 && ok > 0) ? 0 : 1 in
  sys_exit(w3 >= (0 - 1000000) ? rc : 1);

effect(mmap, openat, read, close, write, exit_group)
fn run_behav(b1:int) -> int =
  let dlen = rd64(b1, 104) in
  let b2 = iterate(copy_dir_arg, dlen, b1) in
  let has_sl = (dlen > 0 && buf_byte(b2, 2048 + dlen - 1) != 47) ? 1 : 0 in
  let z3 = has_sl == 1 ? (buf_set_byte(b2, 3072 + dlen, 47) + wr64(b2, 48, dlen + 1)) : wr64(b2, 48, dlen) in
  let b4 = z3 != 999999999 ? append_sums(b2, dlen) : b2 in
  let fd = sys_openat(0 - 100, b4 + 2048, 655360, 0) in
  fd < 0 ?
    (let bm = w_bm_miss(b4) in let w = sys_write(1, bm + 4096, 29) in sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
  (let zr = wr64(b4, 0, 0) + wr64(b4, 8, 0) + wr64(b4, 16, fd) + wr64(b4, 24, 65536) + wr64(b4, 32, 65535) in
   let b5 = zr != 999999999 ? iterate(read_step, 128, b4) : b4 in
   let cl = sys_close(fd) in
   let mlen = cl >= (0 - 1000000) ? rd64(b5, 0) : 0 in
   let z2 = wr64(b5, 40, mlen) + wr64(b5, 56, 0) + wr64(b5, 64, 0) + wr64(b5, 72, 0) in
   let b6 = z2 != 999999999 ? iterate(line_step, 1024, b5) : b5 in
   emit_behav_res(b6, rd64(b6, 56), rd64(b6, 64)));

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let argc = cli_argc() in
  let z0 = argc >= 2 ? (wr64(b, 88, 0) + wr64(b, 104, 0)) : (buf_set_byte(b, 2048, 46) + wr64(b, 104, 1)) in
  let b1 = (argc >= 2 && z0 != 999999999) ? iterate(copy_arg1_step, 490, b) : b in
  run_behav(b1);
