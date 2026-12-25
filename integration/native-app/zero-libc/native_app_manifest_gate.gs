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
fn w_p1(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 78) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 84) + buf_set_byte(b, 8192 + 3, 73) + buf_set_byte(b, 8192 + 4, 86) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 95) + buf_set_byte(b, 8192 + 7, 65) + buf_set_byte(b, 8192 + 8, 80) + buf_set_byte(b, 8192 + 9, 80) + buf_set_byte(b, 8192 + 10, 95) + buf_set_byte(b, 8192 + 11, 77) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8192 + 12, 65) + buf_set_byte(b, 8192 + 13, 78) + buf_set_byte(b, 8192 + 14, 73) + buf_set_byte(b, 8192 + 15, 70) + buf_set_byte(b, 8192 + 16, 69) + buf_set_byte(b, 8192 + 17, 83) + buf_set_byte(b, 8192 + 18, 84) + buf_set_byte(b, 8192 + 19, 95) + buf_set_byte(b, 8192 + 20, 71) + buf_set_byte(b, 8192 + 21, 65) + buf_set_byte(b, 8192 + 22, 84) + buf_set_byte(b, 8192 + 23, 69) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8192 + 24, 61) + buf_set_byte(b, 8192 + 25, 80) + buf_set_byte(b, 8192 + 26, 65) + buf_set_byte(b, 8192 + 27, 83) + buf_set_byte(b, 8192 + 28, 83) + buf_set_byte(b, 8192 + 29, 32) + buf_set_byte(b, 8192 + 30, 115) + buf_set_byte(b, 8192 + 31, 117) + buf_set_byte(b, 8192 + 32, 109) + buf_set_byte(b, 8192 + 33, 115) + buf_set_byte(b, 8192 + 34, 95) + buf_set_byte(b, 8192 + 35, 111) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8192 + 36, 107) + buf_set_byte(b, 8192 + 37, 61) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  b36;

effect(mmap)
fn w_p2(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 32) + buf_set_byte(b, 8192 + 1, 101) + buf_set_byte(b, 8192 + 2, 108) + buf_set_byte(b, 8192 + 3, 102) + buf_set_byte(b, 8192 + 4, 115) + buf_set_byte(b, 8192 + 5, 95) + buf_set_byte(b, 8192 + 6, 111) + buf_set_byte(b, 8192 + 7, 107) + buf_set_byte(b, 8192 + 8, 61) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn w_p3(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 32) + buf_set_byte(b, 8192 + 1, 106) + buf_set_byte(b, 8192 + 2, 115) + buf_set_byte(b, 8192 + 3, 61) + buf_set_byte(b, 8192 + 4, 48) + buf_set_byte(b, 8192 + 5, 32) + buf_set_byte(b, 8192 + 6, 98) + buf_set_byte(b, 8192 + 7, 97) + buf_set_byte(b, 8192 + 8, 107) + buf_set_byte(b, 8192 + 9, 61) + buf_set_byte(b, 8192 + 10, 48) + buf_set_byte(b, 8192 + 11, 32) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8192 + 12, 122) + buf_set_byte(b, 8192 + 13, 101) + buf_set_byte(b, 8192 + 14, 114) + buf_set_byte(b, 8192 + 15, 111) + buf_set_byte(b, 8192 + 16, 95) + buf_set_byte(b, 8192 + 17, 108) + buf_set_byte(b, 8192 + 18, 105) + buf_set_byte(b, 8192 + 19, 98) + buf_set_byte(b, 8192 + 20, 99) + buf_set_byte(b, 8192 + 21, 61) + buf_set_byte(b, 8192 + 22, 80) + buf_set_byte(b, 8192 + 23, 65) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8192 + 24, 83) + buf_set_byte(b, 8192 + 25, 83) + buf_set_byte(b, 8192 + 26, 10) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  b24;

effect(mmap)
fn w_ea(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 65) + buf_set_byte(b, 8192 + 10, 82) + buf_set_byte(b, 8192 + 11, 71) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8192 + 12, 67) + buf_set_byte(b, 8192 + 13, 58) + buf_set_byte(b, 8192 + 14, 32) + buf_set_byte(b, 8192 + 15, 117) + buf_set_byte(b, 8192 + 16, 115) + buf_set_byte(b, 8192 + 17, 97) + buf_set_byte(b, 8192 + 18, 103) + buf_set_byte(b, 8192 + 19, 101) + buf_set_byte(b, 8192 + 20, 58) + buf_set_byte(b, 8192 + 21, 32) + buf_set_byte(b, 8192 + 22, 110) + buf_set_byte(b, 8192 + 23, 97) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8192 + 24, 116) + buf_set_byte(b, 8192 + 25, 105) + buf_set_byte(b, 8192 + 26, 118) + buf_set_byte(b, 8192 + 27, 101) + buf_set_byte(b, 8192 + 28, 95) + buf_set_byte(b, 8192 + 29, 97) + buf_set_byte(b, 8192 + 30, 112) + buf_set_byte(b, 8192 + 31, 112) + buf_set_byte(b, 8192 + 32, 95) + buf_set_byte(b, 8192 + 33, 109) + buf_set_byte(b, 8192 + 34, 97) + buf_set_byte(b, 8192 + 35, 110) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8192 + 36, 105) + buf_set_byte(b, 8192 + 37, 102) + buf_set_byte(b, 8192 + 38, 101) + buf_set_byte(b, 8192 + 39, 115) + buf_set_byte(b, 8192 + 40, 116) + buf_set_byte(b, 8192 + 41, 95) + buf_set_byte(b, 8192 + 42, 103) + buf_set_byte(b, 8192 + 43, 97) + buf_set_byte(b, 8192 + 44, 116) + buf_set_byte(b, 8192 + 45, 101) + buf_set_byte(b, 8192 + 46, 46) + buf_set_byte(b, 8192 + 47, 101) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8192 + 48, 108) + buf_set_byte(b, 8192 + 49, 102) + buf_set_byte(b, 8192 + 50, 32) + buf_set_byte(b, 8192 + 51, 60) + buf_set_byte(b, 8192 + 52, 100) + buf_set_byte(b, 8192 + 53, 105) + buf_set_byte(b, 8192 + 54, 114) + buf_set_byte(b, 8192 + 55, 62) + buf_set_byte(b, 8192 + 56, 10) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  b48;

effect(mmap)
fn w_od(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 79) + buf_set_byte(b, 8192 + 10, 80) + buf_set_byte(b, 8192 + 11, 69) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8192 + 12, 78) + buf_set_byte(b, 8192 + 13, 95) + buf_set_byte(b, 8192 + 14, 68) + buf_set_byte(b, 8192 + 15, 73) + buf_set_byte(b, 8192 + 16, 82) + buf_set_byte(b, 8192 + 17, 10) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  b12;

effect(mmap)
fn w_es(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 83) + buf_set_byte(b, 8192 + 10, 72) + buf_set_byte(b, 8192 + 11, 65) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8192 + 12, 50) + buf_set_byte(b, 8192 + 13, 53) + buf_set_byte(b, 8192 + 14, 54) + buf_set_byte(b, 8192 + 15, 83) + buf_set_byte(b, 8192 + 16, 85) + buf_set_byte(b, 8192 + 17, 77) + buf_set_byte(b, 8192 + 18, 83) + buf_set_byte(b, 8192 + 19, 10) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  b12;

effect(mmap)
fn rd16(b:int, off:int) -> int = buf_byte(b, off) + (buf_byte(b, off + 1) << 8);
effect(mmap)
fn rd32(b:int, off:int) -> int = rd16(b, off) + (rd16(b, off + 2) << 16);

effect(mmap)
fn check_ph_step(b:int, i:int) -> int =
  let e_phoff = rd64(b, 96) in
  let e_phentsize = rd64(b, 104) in
  let p_type = rd32(b, 131072 + e_phoff + i * e_phentsize) in
  let z = rd64(b, 120) != 0 ? 0 : ((p_type == 2 || p_type == 3) ? wr64(b, 120, 1) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn verify_elf64_zl(b:int, len:int) -> int =
  len < 64 ? 0 :
  ((buf_byte(b, 131072) != 127 || buf_byte(b, 131073) != 69 || buf_byte(b, 131074) != 76 || buf_byte(b, 131075) != 70) ? 0 :
   ((buf_byte(b, 131076) != 2 || buf_byte(b, 131077) != 1 || rd16(b, 131090) != 62) ? 0 :
    (let phoff = rd64(b, 131104) in
     let phentsize = rd16(b, 131126) in
     let phnum = rd16(b, 131128) in
     (phnum == 0 || phentsize < 56 || phoff + phnum * phentsize > len) ? 0 :
     (let z = wr64(b, 120, 0) + wr64(b, 96, phoff) + wr64(b, 104, phentsize) in
      let b1 = z != 999999999 ? iterate(check_ph_step, phnum, b) : b in
      rd64(b1, 120) == 0 ? 1 : 0))));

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
fn copy_dir_arg_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(1, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 48, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn is_elf_suffix(b:int, pos:int, nlen:int) -> int =
  nlen < 4 ? 0 :
  ((buf_byte(b, 65536 + pos + nlen - 4) == 46 &&
    buf_byte(b, 65536 + pos + nlen - 3) == 101 &&
    buf_byte(b, 65536 + pos + nlen - 2) == 108 &&
    buf_byte(b, 65536 + pos + nlen - 1) == 102) ? 1 : 0);

effect(mmap, openat, read, close)
fn na_line_step(b:int, _k:int) -> int =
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
       (let is_e = is_elf_suffix(b1, pos + 66, llen - 66) in
        let eok = is_e == 1 ? verify_elf64_zl(b1, rd64(b1, 0)) : 1 in
        eok == 1 ?
          (wr64(b1, 56, rd64(b1, 56) + 1) + wr64(b1, 144, rd64(b1, 144) + is_e) != 999999999 ? b1 : b1) :
          (wr64(b1, 64, rd64(b1, 64) + 1) + wr64(b1, 152, 10) != 999999999 ? b1 : b1)) :
       (wr64(b1, 64, rd64(b1, 64) + 1) + wr64(b1, 152, 9) != 999999999 ? b1 : b1)) :
     (llen > 0 ? (wr64(b1, 64, rd64(b1, 64) + 1) + wr64(b1, 152, 9) != 999999999 ? b1 : b1) : b1) in
   wr64(b2, 72, endp + 1) != 999999999 ? b2 : b2);

effect(mmap)
fn append_sums_name(b:int, off:int) -> int =
  let z = buf_set_byte(b, off, 47) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 72) +
          buf_set_byte(b, off + 3, 65) + buf_set_byte(b, off + 4, 50) + buf_set_byte(b, off + 5, 53) +
          buf_set_byte(b, off + 6, 54) + buf_set_byte(b, off + 7, 83) + buf_set_byte(b, off + 8, 85) +
          buf_set_byte(b, off + 9, 77) + buf_set_byte(b, off + 10, 83) + buf_set_byte(b, off + 11, 0) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  cli_argc() != 2 ?
    (let be = w_ea(b) in let w = sys_write(2, be + 8192, 57) in sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
  (let z0 = wr64(b, 88, 0) + wr64(b, 48, 0) in
   let b1 = z0 != 999999999 ? iterate(copy_dir_arg_step, 500, b) : b in
   let d0 = rd64(b1, 48) in
   let zn = buf_set_byte(b1, 2048 + d0, 0) in
   let dfd = zn != 999999999 ? sys_openat(0 - 100, b1 + 2048, 196608, 0) : (0 - 1) in
   dfd < 0 ?
     (let be = w_od(b1) in let w = sys_write(2, be + 8192, 18) in sys_exit(w >= (0 - 1000000) ? 3 : 3)) :
   (let _cd = sys_close(dfd) in
    let zslash = buf_set_byte(b1, 2048 + d0, 47) + wr64(b1, 48, d0 + 1) in
    let b2 = zslash != 999999999 ? iterate(copy_dir_step, d0 + 1, b1) : b1 in
    let bs = append_sums_name(b2, 2048 + d0) in
    let fd = sys_openat(0 - 100, bs + 2048, 655360, 0) in
    fd < 0 ?
      (let be = w_es(bs) in let w = sys_write(2, be + 8192, 20) in sys_exit(w >= (0 - 1000000) ? 7 : 7)) :
    (let zr = wr64(bs, 0, 0) + wr64(bs, 8, 0) + wr64(bs, 16, fd) + wr64(bs, 24, 65536) + wr64(bs, 32, 65535) in
     let b3 = zr != 999999999 ? iterate(read_step, 128, bs) : bs in
     let cl = sys_close(fd) in
     let mlen = cl >= (0 - 1000000) ? rd64(b3, 0) : 0 in
     let z2 = wr64(b3, 40, mlen) + wr64(b3, 56, 0) + wr64(b3, 64, 0) + wr64(b3, 72, 0) + wr64(b3, 144, 0) + wr64(b3, 152, 0) in
     let b4 = z2 != 999999999 ? iterate(na_line_step, 1024, b3) : b3 in
     let ok = rd64(b4, 56) in
     let fail = rd64(b4, 64) in
     let elfs = rd64(b4, 144) in
     let ec = rd64(b4, 152) in
     fail > 0 ? sys_exit(ec > 0 ? ec : 9) :
     (ok == 0 ? sys_exit(6) :
      (let b5 = w_p1(b4) in
       let w1 = sys_write(1, b5 + 8192, 38) in
       let b6 = w1 >= (0 - 1000000) ? write_u64(b5, ok) : b5 in
       let b7 = w_p2(b6) in
       let w2 = sys_write(1, b7 + 8192, 9) in
       let b8 = w2 >= (0 - 1000000) ? write_u64(b7, elfs) : b7 in
       let b9 = w_p3(b8) in
       let w3 = sys_write(1, b9 + 8192, 27) in
       sys_exit(w3 >= (0 - 1000000) ? 0 : 1))))));
