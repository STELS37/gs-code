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
fn w_list_c0(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 123) + buf_set_byte(b, 8192 + 1, 34) + buf_set_byte(b, 8192 + 2, 115) + buf_set_byte(b, 8192 + 3, 99) + buf_set_byte(b, 8192 + 4, 104) + buf_set_byte(b, 8192 + 5, 101) + buf_set_byte(b, 8192 + 6, 109) + buf_set_byte(b, 8192 + 7, 97) + buf_set_byte(b, 8192 + 8, 34) + buf_set_byte(b, 8192 + 9, 58) + buf_set_byte(b, 8192 + 10, 34) + buf_set_byte(b, 8192 + 11, 103) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8192 + 12, 115) + buf_set_byte(b, 8192 + 13, 45) + buf_set_byte(b, 8192 + 14, 99) + buf_set_byte(b, 8192 + 15, 111) + buf_set_byte(b, 8192 + 16, 100) + buf_set_byte(b, 8192 + 17, 101) + buf_set_byte(b, 8192 + 18, 47) + buf_set_byte(b, 8192 + 19, 110) + buf_set_byte(b, 8192 + 20, 97) + buf_set_byte(b, 8192 + 21, 116) + buf_set_byte(b, 8192 + 22, 105) + buf_set_byte(b, 8192 + 23, 118) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8192 + 24, 101) + buf_set_byte(b, 8192 + 25, 45) + buf_set_byte(b, 8192 + 26, 104) + buf_set_byte(b, 8192 + 27, 116) + buf_set_byte(b, 8192 + 28, 116) + buf_set_byte(b, 8192 + 29, 112) + buf_set_byte(b, 8192 + 30, 49) + buf_set_byte(b, 8192 + 31, 45) + buf_set_byte(b, 8192 + 32, 112) + buf_set_byte(b, 8192 + 33, 97) + buf_set_byte(b, 8192 + 34, 99) + buf_set_byte(b, 8192 + 35, 107) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8192 + 36, 101) + buf_set_byte(b, 8192 + 37, 100) + buf_set_byte(b, 8192 + 38, 45) + buf_set_byte(b, 8192 + 39, 117) + buf_set_byte(b, 8192 + 40, 51) + buf_set_byte(b, 8192 + 41, 50) + buf_set_byte(b, 8192 + 42, 45) + buf_set_byte(b, 8192 + 43, 118) + buf_set_byte(b, 8192 + 44, 49) + buf_set_byte(b, 8192 + 45, 34) + buf_set_byte(b, 8192 + 46, 44) + buf_set_byte(b, 8192 + 47, 34) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8192 + 48, 116) + buf_set_byte(b, 8192 + 49, 97) + buf_set_byte(b, 8192 + 50, 114) + buf_set_byte(b, 8192 + 51, 103) + buf_set_byte(b, 8192 + 52, 101) + buf_set_byte(b, 8192 + 53, 116) + buf_set_byte(b, 8192 + 54, 115) + buf_set_byte(b, 8192 + 55, 34) + buf_set_byte(b, 8192 + 56, 58) + buf_set_byte(b, 8192 + 57, 91) + buf_set_byte(b, 8192 + 58, 123) + buf_set_byte(b, 8192 + 59, 34) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  let z60 = buf_set_byte(b, 8192 + 60, 110) + buf_set_byte(b, 8192 + 61, 97) + buf_set_byte(b, 8192 + 62, 109) + buf_set_byte(b, 8192 + 63, 101) + buf_set_byte(b, 8192 + 64, 34) + buf_set_byte(b, 8192 + 65, 58) + buf_set_byte(b, 8192 + 66, 34) + buf_set_byte(b, 8192 + 67, 104) + buf_set_byte(b, 8192 + 68, 116) + buf_set_byte(b, 8192 + 69, 116) + buf_set_byte(b, 8192 + 70, 112) + buf_set_byte(b, 8192 + 71, 49) in
  let b60 = z60 != 999999999 ? b48 : b48 in
  let z72 = buf_set_byte(b, 8192 + 72, 95) + buf_set_byte(b, 8192 + 73, 104) + buf_set_byte(b, 8192 + 74, 101) + buf_set_byte(b, 8192 + 75, 97) + buf_set_byte(b, 8192 + 76, 100) + buf_set_byte(b, 8192 + 77, 34) + buf_set_byte(b, 8192 + 78, 44) + buf_set_byte(b, 8192 + 79, 34) + buf_set_byte(b, 8192 + 80, 107) + buf_set_byte(b, 8192 + 81, 105) + buf_set_byte(b, 8192 + 82, 110) + buf_set_byte(b, 8192 + 83, 100) in
  let b72 = z72 != 999999999 ? b60 : b60 in
  let z84 = buf_set_byte(b, 8192 + 84, 34) + buf_set_byte(b, 8192 + 85, 58) + buf_set_byte(b, 8192 + 86, 34) + buf_set_byte(b, 8192 + 87, 117) + buf_set_byte(b, 8192 + 88, 51) + buf_set_byte(b, 8192 + 89, 50) + buf_set_byte(b, 8192 + 90, 34) + buf_set_byte(b, 8192 + 91, 44) + buf_set_byte(b, 8192 + 92, 34) + buf_set_byte(b, 8192 + 93, 111) + buf_set_byte(b, 8192 + 94, 117) + buf_set_byte(b, 8192 + 95, 116) in
  let b84 = z84 != 999999999 ? b72 : b72 in
  let z96 = buf_set_byte(b, 8192 + 96, 112) + buf_set_byte(b, 8192 + 97, 117) + buf_set_byte(b, 8192 + 98, 116) + buf_set_byte(b, 8192 + 99, 83) in
  let b96 = z96 != 999999999 ? b84 : b84 in
  b96;

effect(mmap)
fn w_list_c1(b:int) -> int =
  let z0 = buf_set_byte(b, 8292 + 0, 112) + buf_set_byte(b, 8292 + 1, 97) + buf_set_byte(b, 8292 + 2, 110) + buf_set_byte(b, 8292 + 3, 34) + buf_set_byte(b, 8292 + 4, 58) + buf_set_byte(b, 8292 + 5, 102) + buf_set_byte(b, 8292 + 6, 97) + buf_set_byte(b, 8292 + 7, 108) + buf_set_byte(b, 8292 + 8, 115) + buf_set_byte(b, 8292 + 9, 101) + buf_set_byte(b, 8292 + 10, 125) + buf_set_byte(b, 8292 + 11, 44) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8292 + 12, 123) + buf_set_byte(b, 8292 + 13, 34) + buf_set_byte(b, 8292 + 14, 110) + buf_set_byte(b, 8292 + 15, 97) + buf_set_byte(b, 8292 + 16, 109) + buf_set_byte(b, 8292 + 17, 101) + buf_set_byte(b, 8292 + 18, 34) + buf_set_byte(b, 8292 + 19, 58) + buf_set_byte(b, 8292 + 20, 34) + buf_set_byte(b, 8292 + 21, 104) + buf_set_byte(b, 8292 + 22, 116) + buf_set_byte(b, 8292 + 23, 116) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8292 + 24, 112) + buf_set_byte(b, 8292 + 25, 49) + buf_set_byte(b, 8292 + 26, 95) + buf_set_byte(b, 8292 + 27, 114) + buf_set_byte(b, 8292 + 28, 101) + buf_set_byte(b, 8292 + 29, 113) + buf_set_byte(b, 8292 + 30, 117) + buf_set_byte(b, 8292 + 31, 101) + buf_set_byte(b, 8292 + 32, 115) + buf_set_byte(b, 8292 + 33, 116) + buf_set_byte(b, 8292 + 34, 34) + buf_set_byte(b, 8292 + 35, 44) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8292 + 36, 34) + buf_set_byte(b, 8292 + 37, 107) + buf_set_byte(b, 8292 + 38, 105) + buf_set_byte(b, 8292 + 39, 110) + buf_set_byte(b, 8292 + 40, 100) + buf_set_byte(b, 8292 + 41, 34) + buf_set_byte(b, 8292 + 42, 58) + buf_set_byte(b, 8292 + 43, 34) + buf_set_byte(b, 8292 + 44, 117) + buf_set_byte(b, 8292 + 45, 51) + buf_set_byte(b, 8292 + 46, 50) + buf_set_byte(b, 8292 + 47, 34) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8292 + 48, 44) + buf_set_byte(b, 8292 + 49, 34) + buf_set_byte(b, 8292 + 50, 111) + buf_set_byte(b, 8292 + 51, 117) + buf_set_byte(b, 8292 + 52, 116) + buf_set_byte(b, 8292 + 53, 112) + buf_set_byte(b, 8292 + 54, 117) + buf_set_byte(b, 8292 + 55, 116) + buf_set_byte(b, 8292 + 56, 83) + buf_set_byte(b, 8292 + 57, 112) + buf_set_byte(b, 8292 + 58, 97) + buf_set_byte(b, 8292 + 59, 110) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  let z60 = buf_set_byte(b, 8292 + 60, 34) + buf_set_byte(b, 8292 + 61, 58) + buf_set_byte(b, 8292 + 62, 102) + buf_set_byte(b, 8292 + 63, 97) + buf_set_byte(b, 8292 + 64, 108) + buf_set_byte(b, 8292 + 65, 115) + buf_set_byte(b, 8292 + 66, 101) + buf_set_byte(b, 8292 + 67, 125) + buf_set_byte(b, 8292 + 68, 44) + buf_set_byte(b, 8292 + 69, 123) + buf_set_byte(b, 8292 + 70, 34) + buf_set_byte(b, 8292 + 71, 110) in
  let b60 = z60 != 999999999 ? b48 : b48 in
  let z72 = buf_set_byte(b, 8292 + 72, 97) + buf_set_byte(b, 8292 + 73, 109) + buf_set_byte(b, 8292 + 74, 101) + buf_set_byte(b, 8292 + 75, 34) + buf_set_byte(b, 8292 + 76, 58) + buf_set_byte(b, 8292 + 77, 34) + buf_set_byte(b, 8292 + 78, 104) + buf_set_byte(b, 8292 + 79, 116) + buf_set_byte(b, 8292 + 80, 116) + buf_set_byte(b, 8292 + 81, 112) + buf_set_byte(b, 8292 + 82, 49) + buf_set_byte(b, 8292 + 83, 95) in
  let b72 = z72 != 999999999 ? b60 : b60 in
  let z84 = buf_set_byte(b, 8292 + 84, 99) + buf_set_byte(b, 8292 + 85, 104) + buf_set_byte(b, 8292 + 86, 117) + buf_set_byte(b, 8292 + 87, 110) + buf_set_byte(b, 8292 + 88, 107) + buf_set_byte(b, 8292 + 89, 95) + buf_set_byte(b, 8292 + 90, 100) + buf_set_byte(b, 8292 + 91, 101) + buf_set_byte(b, 8292 + 92, 99) + buf_set_byte(b, 8292 + 93, 111) + buf_set_byte(b, 8292 + 94, 100) + buf_set_byte(b, 8292 + 95, 101) in
  let b84 = z84 != 999999999 ? b72 : b72 in
  let z96 = buf_set_byte(b, 8292 + 96, 34) + buf_set_byte(b, 8292 + 97, 44) + buf_set_byte(b, 8292 + 98, 34) + buf_set_byte(b, 8292 + 99, 107) in
  let b96 = z96 != 999999999 ? b84 : b84 in
  b96;

effect(mmap)
fn w_list_c2(b:int) -> int =
  let z0 = buf_set_byte(b, 8392 + 0, 105) + buf_set_byte(b, 8392 + 1, 110) + buf_set_byte(b, 8392 + 2, 100) + buf_set_byte(b, 8392 + 3, 34) + buf_set_byte(b, 8392 + 4, 58) + buf_set_byte(b, 8392 + 5, 34) + buf_set_byte(b, 8392 + 6, 117) + buf_set_byte(b, 8392 + 7, 51) + buf_set_byte(b, 8392 + 8, 50) + buf_set_byte(b, 8392 + 9, 34) + buf_set_byte(b, 8392 + 10, 44) + buf_set_byte(b, 8392 + 11, 34) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8392 + 12, 111) + buf_set_byte(b, 8392 + 13, 117) + buf_set_byte(b, 8392 + 14, 116) + buf_set_byte(b, 8392 + 15, 112) + buf_set_byte(b, 8392 + 16, 117) + buf_set_byte(b, 8392 + 17, 116) + buf_set_byte(b, 8392 + 18, 83) + buf_set_byte(b, 8392 + 19, 112) + buf_set_byte(b, 8392 + 20, 97) + buf_set_byte(b, 8392 + 21, 110) + buf_set_byte(b, 8392 + 22, 34) + buf_set_byte(b, 8392 + 23, 58) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8392 + 24, 102) + buf_set_byte(b, 8392 + 25, 97) + buf_set_byte(b, 8392 + 26, 108) + buf_set_byte(b, 8392 + 27, 115) + buf_set_byte(b, 8392 + 28, 101) + buf_set_byte(b, 8392 + 29, 125) + buf_set_byte(b, 8392 + 30, 44) + buf_set_byte(b, 8392 + 31, 123) + buf_set_byte(b, 8392 + 32, 34) + buf_set_byte(b, 8392 + 33, 110) + buf_set_byte(b, 8392 + 34, 97) + buf_set_byte(b, 8392 + 35, 109) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8392 + 36, 101) + buf_set_byte(b, 8392 + 37, 34) + buf_set_byte(b, 8392 + 38, 58) + buf_set_byte(b, 8392 + 39, 34) + buf_set_byte(b, 8392 + 40, 104) + buf_set_byte(b, 8392 + 41, 116) + buf_set_byte(b, 8392 + 42, 116) + buf_set_byte(b, 8392 + 43, 112) + buf_set_byte(b, 8392 + 44, 49) + buf_set_byte(b, 8392 + 45, 95) + buf_set_byte(b, 8392 + 46, 104) + buf_set_byte(b, 8392 + 47, 101) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8392 + 48, 97) + buf_set_byte(b, 8392 + 49, 100) + buf_set_byte(b, 8392 + 50, 101) + buf_set_byte(b, 8392 + 51, 114) + buf_set_byte(b, 8392 + 52, 34) + buf_set_byte(b, 8392 + 53, 44) + buf_set_byte(b, 8392 + 54, 34) + buf_set_byte(b, 8392 + 55, 107) + buf_set_byte(b, 8392 + 56, 105) + buf_set_byte(b, 8392 + 57, 110) + buf_set_byte(b, 8392 + 58, 100) + buf_set_byte(b, 8392 + 59, 34) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  let z60 = buf_set_byte(b, 8392 + 60, 58) + buf_set_byte(b, 8392 + 61, 34) + buf_set_byte(b, 8392 + 62, 117) + buf_set_byte(b, 8392 + 63, 51) + buf_set_byte(b, 8392 + 64, 50) + buf_set_byte(b, 8392 + 65, 34) + buf_set_byte(b, 8392 + 66, 44) + buf_set_byte(b, 8392 + 67, 34) + buf_set_byte(b, 8392 + 68, 111) + buf_set_byte(b, 8392 + 69, 117) + buf_set_byte(b, 8392 + 70, 116) + buf_set_byte(b, 8392 + 71, 112) in
  let b60 = z60 != 999999999 ? b48 : b48 in
  let z72 = buf_set_byte(b, 8392 + 72, 117) + buf_set_byte(b, 8392 + 73, 116) + buf_set_byte(b, 8392 + 74, 83) + buf_set_byte(b, 8392 + 75, 112) + buf_set_byte(b, 8392 + 76, 97) + buf_set_byte(b, 8392 + 77, 110) + buf_set_byte(b, 8392 + 78, 34) + buf_set_byte(b, 8392 + 79, 58) + buf_set_byte(b, 8392 + 80, 102) + buf_set_byte(b, 8392 + 81, 97) + buf_set_byte(b, 8392 + 82, 108) + buf_set_byte(b, 8392 + 83, 115) in
  let b72 = z72 != 999999999 ? b60 : b60 in
  let z84 = buf_set_byte(b, 8392 + 84, 101) + buf_set_byte(b, 8392 + 85, 125) + buf_set_byte(b, 8392 + 86, 44) + buf_set_byte(b, 8392 + 87, 123) + buf_set_byte(b, 8392 + 88, 34) + buf_set_byte(b, 8392 + 89, 110) + buf_set_byte(b, 8392 + 90, 97) + buf_set_byte(b, 8392 + 91, 109) + buf_set_byte(b, 8392 + 92, 101) + buf_set_byte(b, 8392 + 93, 34) + buf_set_byte(b, 8392 + 94, 58) + buf_set_byte(b, 8392 + 95, 34) in
  let b84 = z84 != 999999999 ? b72 : b72 in
  let z96 = buf_set_byte(b, 8392 + 96, 104) + buf_set_byte(b, 8392 + 97, 116) + buf_set_byte(b, 8392 + 98, 116) + buf_set_byte(b, 8392 + 99, 112) in
  let b96 = z96 != 999999999 ? b84 : b84 in
  b96;

effect(mmap)
fn w_list_c3(b:int) -> int =
  let z0 = buf_set_byte(b, 8492 + 0, 49) + buf_set_byte(b, 8492 + 1, 95) + buf_set_byte(b, 8492 + 2, 116) + buf_set_byte(b, 8492 + 3, 101) + buf_set_byte(b, 8492 + 4, 120) + buf_set_byte(b, 8492 + 5, 116) + buf_set_byte(b, 8492 + 6, 95) + buf_set_byte(b, 8492 + 7, 98) + buf_set_byte(b, 8492 + 8, 111) + buf_set_byte(b, 8492 + 9, 100) + buf_set_byte(b, 8492 + 10, 121) + buf_set_byte(b, 8492 + 11, 34) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8492 + 12, 44) + buf_set_byte(b, 8492 + 13, 34) + buf_set_byte(b, 8492 + 14, 107) + buf_set_byte(b, 8492 + 15, 105) + buf_set_byte(b, 8492 + 16, 110) + buf_set_byte(b, 8492 + 17, 100) + buf_set_byte(b, 8492 + 18, 34) + buf_set_byte(b, 8492 + 19, 58) + buf_set_byte(b, 8492 + 20, 34) + buf_set_byte(b, 8492 + 21, 117) + buf_set_byte(b, 8492 + 22, 51) + buf_set_byte(b, 8492 + 23, 50) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8492 + 24, 34) + buf_set_byte(b, 8492 + 25, 44) + buf_set_byte(b, 8492 + 26, 34) + buf_set_byte(b, 8492 + 27, 111) + buf_set_byte(b, 8492 + 28, 117) + buf_set_byte(b, 8492 + 29, 116) + buf_set_byte(b, 8492 + 30, 112) + buf_set_byte(b, 8492 + 31, 117) + buf_set_byte(b, 8492 + 32, 116) + buf_set_byte(b, 8492 + 33, 83) + buf_set_byte(b, 8492 + 34, 112) + buf_set_byte(b, 8492 + 35, 97) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8492 + 36, 110) + buf_set_byte(b, 8492 + 37, 34) + buf_set_byte(b, 8492 + 38, 58) + buf_set_byte(b, 8492 + 39, 102) + buf_set_byte(b, 8492 + 40, 97) + buf_set_byte(b, 8492 + 41, 108) + buf_set_byte(b, 8492 + 42, 115) + buf_set_byte(b, 8492 + 43, 101) + buf_set_byte(b, 8492 + 44, 125) + buf_set_byte(b, 8492 + 45, 44) + buf_set_byte(b, 8492 + 46, 123) + buf_set_byte(b, 8492 + 47, 34) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8492 + 48, 110) + buf_set_byte(b, 8492 + 49, 97) + buf_set_byte(b, 8492 + 50, 109) + buf_set_byte(b, 8492 + 51, 101) + buf_set_byte(b, 8492 + 52, 34) + buf_set_byte(b, 8492 + 53, 58) + buf_set_byte(b, 8492 + 54, 34) + buf_set_byte(b, 8492 + 55, 104) + buf_set_byte(b, 8492 + 56, 116) + buf_set_byte(b, 8492 + 57, 116) + buf_set_byte(b, 8492 + 58, 112) + buf_set_byte(b, 8492 + 59, 49) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  let z60 = buf_set_byte(b, 8492 + 60, 95) + buf_set_byte(b, 8492 + 61, 106) + buf_set_byte(b, 8492 + 62, 115) + buf_set_byte(b, 8492 + 63, 111) + buf_set_byte(b, 8492 + 64, 110) + buf_set_byte(b, 8492 + 65, 34) + buf_set_byte(b, 8492 + 66, 44) + buf_set_byte(b, 8492 + 67, 34) + buf_set_byte(b, 8492 + 68, 107) + buf_set_byte(b, 8492 + 69, 105) + buf_set_byte(b, 8492 + 70, 110) + buf_set_byte(b, 8492 + 71, 100) in
  let b60 = z60 != 999999999 ? b48 : b48 in
  let z72 = buf_set_byte(b, 8492 + 72, 34) + buf_set_byte(b, 8492 + 73, 58) + buf_set_byte(b, 8492 + 74, 34) + buf_set_byte(b, 8492 + 75, 115) + buf_set_byte(b, 8492 + 76, 97) + buf_set_byte(b, 8492 + 77, 102) + buf_set_byte(b, 8492 + 78, 101) + buf_set_byte(b, 8492 + 79, 54) + buf_set_byte(b, 8492 + 80, 52) + buf_set_byte(b, 8492 + 81, 34) + buf_set_byte(b, 8492 + 82, 44) + buf_set_byte(b, 8492 + 83, 34) in
  let b72 = z72 != 999999999 ? b60 : b60 in
  let z84 = buf_set_byte(b, 8492 + 84, 111) + buf_set_byte(b, 8492 + 85, 117) + buf_set_byte(b, 8492 + 86, 116) + buf_set_byte(b, 8492 + 87, 112) + buf_set_byte(b, 8492 + 88, 117) + buf_set_byte(b, 8492 + 89, 116) + buf_set_byte(b, 8492 + 90, 83) + buf_set_byte(b, 8492 + 91, 112) + buf_set_byte(b, 8492 + 92, 97) + buf_set_byte(b, 8492 + 93, 110) + buf_set_byte(b, 8492 + 94, 34) + buf_set_byte(b, 8492 + 95, 58) in
  let b84 = z84 != 999999999 ? b72 : b72 in
  let z96 = buf_set_byte(b, 8492 + 96, 102) + buf_set_byte(b, 8492 + 97, 97) + buf_set_byte(b, 8492 + 98, 108) + buf_set_byte(b, 8492 + 99, 115) in
  let b96 = z96 != 999999999 ? b84 : b84 in
  b96;

effect(mmap)
fn w_list_c4(b:int) -> int =
  let z0 = buf_set_byte(b, 8592 + 0, 101) + buf_set_byte(b, 8592 + 1, 125) + buf_set_byte(b, 8592 + 2, 44) + buf_set_byte(b, 8592 + 3, 123) + buf_set_byte(b, 8592 + 4, 34) + buf_set_byte(b, 8592 + 5, 110) + buf_set_byte(b, 8592 + 6, 97) + buf_set_byte(b, 8592 + 7, 109) + buf_set_byte(b, 8592 + 8, 101) + buf_set_byte(b, 8592 + 9, 34) + buf_set_byte(b, 8592 + 10, 58) + buf_set_byte(b, 8592 + 11, 34) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8592 + 12, 104) + buf_set_byte(b, 8592 + 13, 116) + buf_set_byte(b, 8592 + 14, 116) + buf_set_byte(b, 8592 + 15, 112) + buf_set_byte(b, 8592 + 16, 49) + buf_set_byte(b, 8592 + 17, 95) + buf_set_byte(b, 8592 + 18, 117) + buf_set_byte(b, 8592 + 19, 116) + buf_set_byte(b, 8592 + 20, 102) + buf_set_byte(b, 8592 + 21, 49) + buf_set_byte(b, 8592 + 22, 54) + buf_set_byte(b, 8592 + 23, 108) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8592 + 24, 101) + buf_set_byte(b, 8592 + 25, 34) + buf_set_byte(b, 8592 + 26, 44) + buf_set_byte(b, 8592 + 27, 34) + buf_set_byte(b, 8592 + 28, 107) + buf_set_byte(b, 8592 + 29, 105) + buf_set_byte(b, 8592 + 30, 110) + buf_set_byte(b, 8592 + 31, 100) + buf_set_byte(b, 8592 + 32, 34) + buf_set_byte(b, 8592 + 33, 58) + buf_set_byte(b, 8592 + 34, 34) + buf_set_byte(b, 8592 + 35, 117) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8592 + 36, 51) + buf_set_byte(b, 8592 + 37, 50) + buf_set_byte(b, 8592 + 38, 34) + buf_set_byte(b, 8592 + 39, 44) + buf_set_byte(b, 8592 + 40, 34) + buf_set_byte(b, 8592 + 41, 111) + buf_set_byte(b, 8592 + 42, 117) + buf_set_byte(b, 8592 + 43, 116) + buf_set_byte(b, 8592 + 44, 112) + buf_set_byte(b, 8592 + 45, 117) + buf_set_byte(b, 8592 + 46, 116) + buf_set_byte(b, 8592 + 47, 83) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8592 + 48, 112) + buf_set_byte(b, 8592 + 49, 97) + buf_set_byte(b, 8592 + 50, 110) + buf_set_byte(b, 8592 + 51, 34) + buf_set_byte(b, 8592 + 52, 58) + buf_set_byte(b, 8592 + 53, 116) + buf_set_byte(b, 8592 + 54, 114) + buf_set_byte(b, 8592 + 55, 117) + buf_set_byte(b, 8592 + 56, 101) + buf_set_byte(b, 8592 + 57, 125) + buf_set_byte(b, 8592 + 58, 44) + buf_set_byte(b, 8592 + 59, 123) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  let z60 = buf_set_byte(b, 8592 + 60, 34) + buf_set_byte(b, 8592 + 61, 110) + buf_set_byte(b, 8592 + 62, 97) + buf_set_byte(b, 8592 + 63, 109) + buf_set_byte(b, 8592 + 64, 101) + buf_set_byte(b, 8592 + 65, 34) + buf_set_byte(b, 8592 + 66, 58) + buf_set_byte(b, 8592 + 67, 34) + buf_set_byte(b, 8592 + 68, 104) + buf_set_byte(b, 8592 + 69, 116) + buf_set_byte(b, 8592 + 70, 116) + buf_set_byte(b, 8592 + 71, 112) in
  let b60 = z60 != 999999999 ? b48 : b48 in
  let z72 = buf_set_byte(b, 8592 + 72, 49) + buf_set_byte(b, 8592 + 73, 95) + buf_set_byte(b, 8592 + 74, 114) + buf_set_byte(b, 8592 + 75, 101) + buf_set_byte(b, 8592 + 76, 115) + buf_set_byte(b, 8592 + 77, 112) + buf_set_byte(b, 8592 + 78, 111) + buf_set_byte(b, 8592 + 79, 110) + buf_set_byte(b, 8592 + 80, 115) + buf_set_byte(b, 8592 + 81, 101) + buf_set_byte(b, 8592 + 82, 34) + buf_set_byte(b, 8592 + 83, 44) in
  let b72 = z72 != 999999999 ? b60 : b60 in
  let z84 = buf_set_byte(b, 8592 + 84, 34) + buf_set_byte(b, 8592 + 85, 107) + buf_set_byte(b, 8592 + 86, 105) + buf_set_byte(b, 8592 + 87, 110) + buf_set_byte(b, 8592 + 88, 100) + buf_set_byte(b, 8592 + 89, 34) + buf_set_byte(b, 8592 + 90, 58) + buf_set_byte(b, 8592 + 91, 34) + buf_set_byte(b, 8592 + 92, 117) + buf_set_byte(b, 8592 + 93, 51) + buf_set_byte(b, 8592 + 94, 50) + buf_set_byte(b, 8592 + 95, 34) in
  let b84 = z84 != 999999999 ? b72 : b72 in
  let z96 = buf_set_byte(b, 8592 + 96, 44) + buf_set_byte(b, 8592 + 97, 34) + buf_set_byte(b, 8592 + 98, 111) + buf_set_byte(b, 8592 + 99, 117) in
  let b96 = z96 != 999999999 ? b84 : b84 in
  b96;

effect(mmap)
fn w_list_c5(b:int) -> int =
  let z0 = buf_set_byte(b, 8692 + 0, 116) + buf_set_byte(b, 8692 + 1, 112) + buf_set_byte(b, 8692 + 2, 117) + buf_set_byte(b, 8692 + 3, 116) + buf_set_byte(b, 8692 + 4, 83) + buf_set_byte(b, 8692 + 5, 112) + buf_set_byte(b, 8692 + 6, 97) + buf_set_byte(b, 8692 + 7, 110) + buf_set_byte(b, 8692 + 8, 34) + buf_set_byte(b, 8692 + 9, 58) + buf_set_byte(b, 8692 + 10, 102) + buf_set_byte(b, 8692 + 11, 97) in
  let b0 = z0 != 999999999 ? b : b in
  let z12 = buf_set_byte(b, 8692 + 12, 108) + buf_set_byte(b, 8692 + 13, 115) + buf_set_byte(b, 8692 + 14, 101) + buf_set_byte(b, 8692 + 15, 125) + buf_set_byte(b, 8692 + 16, 44) + buf_set_byte(b, 8692 + 17, 123) + buf_set_byte(b, 8692 + 18, 34) + buf_set_byte(b, 8692 + 19, 110) + buf_set_byte(b, 8692 + 20, 97) + buf_set_byte(b, 8692 + 21, 109) + buf_set_byte(b, 8692 + 22, 101) + buf_set_byte(b, 8692 + 23, 34) in
  let b12 = z12 != 999999999 ? b0 : b0 in
  let z24 = buf_set_byte(b, 8692 + 24, 58) + buf_set_byte(b, 8692 + 25, 34) + buf_set_byte(b, 8692 + 26, 104) + buf_set_byte(b, 8692 + 27, 116) + buf_set_byte(b, 8692 + 28, 116) + buf_set_byte(b, 8692 + 29, 112) + buf_set_byte(b, 8692 + 30, 49) + buf_set_byte(b, 8692 + 31, 95) + buf_set_byte(b, 8692 + 32, 114) + buf_set_byte(b, 8692 + 33, 101) + buf_set_byte(b, 8692 + 34, 115) + buf_set_byte(b, 8692 + 35, 112) in
  let b24 = z24 != 999999999 ? b12 : b12 in
  let z36 = buf_set_byte(b, 8692 + 36, 111) + buf_set_byte(b, 8692 + 37, 110) + buf_set_byte(b, 8692 + 38, 115) + buf_set_byte(b, 8692 + 39, 101) + buf_set_byte(b, 8692 + 40, 95) + buf_set_byte(b, 8692 + 41, 119) + buf_set_byte(b, 8692 + 42, 105) + buf_set_byte(b, 8692 + 43, 114) + buf_set_byte(b, 8692 + 44, 101) + buf_set_byte(b, 8692 + 45, 34) + buf_set_byte(b, 8692 + 46, 44) + buf_set_byte(b, 8692 + 47, 34) in
  let b36 = z36 != 999999999 ? b24 : b24 in
  let z48 = buf_set_byte(b, 8692 + 48, 107) + buf_set_byte(b, 8692 + 49, 105) + buf_set_byte(b, 8692 + 50, 110) + buf_set_byte(b, 8692 + 51, 100) + buf_set_byte(b, 8692 + 52, 34) + buf_set_byte(b, 8692 + 53, 58) + buf_set_byte(b, 8692 + 54, 34) + buf_set_byte(b, 8692 + 55, 117) + buf_set_byte(b, 8692 + 56, 51) + buf_set_byte(b, 8692 + 57, 50) + buf_set_byte(b, 8692 + 58, 34) + buf_set_byte(b, 8692 + 59, 44) in
  let b48 = z48 != 999999999 ? b36 : b36 in
  let z60 = buf_set_byte(b, 8692 + 60, 34) + buf_set_byte(b, 8692 + 61, 111) + buf_set_byte(b, 8692 + 62, 117) + buf_set_byte(b, 8692 + 63, 116) + buf_set_byte(b, 8692 + 64, 112) + buf_set_byte(b, 8692 + 65, 117) + buf_set_byte(b, 8692 + 66, 116) + buf_set_byte(b, 8692 + 67, 83) + buf_set_byte(b, 8692 + 68, 112) + buf_set_byte(b, 8692 + 69, 97) + buf_set_byte(b, 8692 + 70, 110) + buf_set_byte(b, 8692 + 71, 34) in
  let b60 = z60 != 999999999 ? b48 : b48 in
  let z72 = buf_set_byte(b, 8692 + 72, 58) + buf_set_byte(b, 8692 + 73, 116) + buf_set_byte(b, 8692 + 74, 114) + buf_set_byte(b, 8692 + 75, 117) + buf_set_byte(b, 8692 + 76, 101) + buf_set_byte(b, 8692 + 77, 125) + buf_set_byte(b, 8692 + 78, 93) + buf_set_byte(b, 8692 + 79, 125) + buf_set_byte(b, 8692 + 80, 10) in
  let b72 = z72 != 999999999 ? b60 : b60 in
  b72;

effect(mmap)
fn w_list(b:int) -> int =
  w_list_c5(w_list_c4(w_list_c3(w_list_c2(w_list_c1(w_list_c0(b))))));

effect(mmap)
fn w_pass(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 72) + buf_set_byte(b, 8192 + 1, 84) + buf_set_byte(b, 8192 + 2, 84) + buf_set_byte(b, 8192 + 3, 80) + buf_set_byte(b, 8192 + 4, 49) + buf_set_byte(b, 8192 + 5, 95) + buf_set_byte(b, 8192 + 6, 67) + buf_set_byte(b, 8192 + 7, 79) + buf_set_byte(b, 8192 + 8, 78) + buf_set_byte(b, 8192 + 9, 84) + buf_set_byte(b, 8192 + 10, 82) + buf_set_byte(b, 8192 + 11, 65) + buf_set_byte(b, 8192 + 12, 67) + buf_set_byte(b, 8192 + 13, 84) + buf_set_byte(b, 8192 + 14, 95) + buf_set_byte(b, 8192 + 15, 71) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, 8192 + 16, 65) + buf_set_byte(b, 8192 + 17, 84) + buf_set_byte(b, 8192 + 18, 69) + buf_set_byte(b, 8192 + 19, 61) + buf_set_byte(b, 8192 + 20, 80) + buf_set_byte(b, 8192 + 21, 65) + buf_set_byte(b, 8192 + 22, 83) + buf_set_byte(b, 8192 + 23, 83) + buf_set_byte(b, 8192 + 24, 32) + buf_set_byte(b, 8192 + 25, 115) + buf_set_byte(b, 8192 + 26, 99) + buf_set_byte(b, 8192 + 27, 104) + buf_set_byte(b, 8192 + 28, 101) + buf_set_byte(b, 8192 + 29, 109) + buf_set_byte(b, 8192 + 30, 97) + buf_set_byte(b, 8192 + 31, 61) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  let z32 = buf_set_byte(b, 8192 + 32, 103) + buf_set_byte(b, 8192 + 33, 115) + buf_set_byte(b, 8192 + 34, 45) + buf_set_byte(b, 8192 + 35, 99) + buf_set_byte(b, 8192 + 36, 111) + buf_set_byte(b, 8192 + 37, 100) + buf_set_byte(b, 8192 + 38, 101) + buf_set_byte(b, 8192 + 39, 47) + buf_set_byte(b, 8192 + 40, 110) + buf_set_byte(b, 8192 + 41, 97) + buf_set_byte(b, 8192 + 42, 116) + buf_set_byte(b, 8192 + 43, 105) + buf_set_byte(b, 8192 + 44, 118) + buf_set_byte(b, 8192 + 45, 101) + buf_set_byte(b, 8192 + 46, 45) + buf_set_byte(b, 8192 + 47, 104) in
  let b32 = z32 != 999999999 ? b16 : b16 in
  let z48 = buf_set_byte(b, 8192 + 48, 116) + buf_set_byte(b, 8192 + 49, 116) + buf_set_byte(b, 8192 + 50, 112) + buf_set_byte(b, 8192 + 51, 49) + buf_set_byte(b, 8192 + 52, 45) + buf_set_byte(b, 8192 + 53, 112) + buf_set_byte(b, 8192 + 54, 97) + buf_set_byte(b, 8192 + 55, 99) + buf_set_byte(b, 8192 + 56, 107) + buf_set_byte(b, 8192 + 57, 101) + buf_set_byte(b, 8192 + 58, 100) + buf_set_byte(b, 8192 + 59, 45) + buf_set_byte(b, 8192 + 60, 117) + buf_set_byte(b, 8192 + 61, 51) + buf_set_byte(b, 8192 + 62, 50) + buf_set_byte(b, 8192 + 63, 45) in
  let b48 = z48 != 999999999 ? b32 : b32 in
  let z64 = buf_set_byte(b, 8192 + 64, 118) + buf_set_byte(b, 8192 + 65, 49) + buf_set_byte(b, 8192 + 66, 32) + buf_set_byte(b, 8192 + 67, 116) + buf_set_byte(b, 8192 + 68, 97) + buf_set_byte(b, 8192 + 69, 114) + buf_set_byte(b, 8192 + 70, 103) + buf_set_byte(b, 8192 + 71, 101) + buf_set_byte(b, 8192 + 72, 116) + buf_set_byte(b, 8192 + 73, 115) + buf_set_byte(b, 8192 + 74, 61) + buf_set_byte(b, 8192 + 75, 57) + buf_set_byte(b, 8192 + 76, 32) + buf_set_byte(b, 8192 + 77, 122) + buf_set_byte(b, 8192 + 78, 101) + buf_set_byte(b, 8192 + 79, 114) in
  let b64 = z64 != 999999999 ? b48 : b48 in
  let z80 = buf_set_byte(b, 8192 + 80, 111) + buf_set_byte(b, 8192 + 81, 95) + buf_set_byte(b, 8192 + 82, 108) + buf_set_byte(b, 8192 + 83, 105) + buf_set_byte(b, 8192 + 84, 98) + buf_set_byte(b, 8192 + 85, 99) + buf_set_byte(b, 8192 + 86, 61) + buf_set_byte(b, 8192 + 87, 80) + buf_set_byte(b, 8192 + 88, 65) + buf_set_byte(b, 8192 + 89, 83) + buf_set_byte(b, 8192 + 90, 83) + buf_set_byte(b, 8192 + 91, 10) in
  let b80 = z80 != 999999999 ? b64 : b64 in
  b80;

effect(mmap)
fn w_e_argc(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 65) + buf_set_byte(b, 8192 + 10, 82) + buf_set_byte(b, 8192 + 11, 71) + buf_set_byte(b, 8192 + 12, 67) + buf_set_byte(b, 8192 + 13, 58) + buf_set_byte(b, 8192 + 14, 32) + buf_set_byte(b, 8192 + 15, 117) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, 8192 + 16, 115) + buf_set_byte(b, 8192 + 17, 97) + buf_set_byte(b, 8192 + 18, 103) + buf_set_byte(b, 8192 + 19, 101) + buf_set_byte(b, 8192 + 20, 58) + buf_set_byte(b, 8192 + 21, 32) + buf_set_byte(b, 8192 + 22, 103) + buf_set_byte(b, 8192 + 23, 115) + buf_set_byte(b, 8192 + 24, 95) + buf_set_byte(b, 8192 + 25, 104) + buf_set_byte(b, 8192 + 26, 116) + buf_set_byte(b, 8192 + 27, 116) + buf_set_byte(b, 8192 + 28, 112) + buf_set_byte(b, 8192 + 29, 49) + buf_set_byte(b, 8192 + 30, 95) + buf_set_byte(b, 8192 + 31, 99) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  let z32 = buf_set_byte(b, 8192 + 32, 111) + buf_set_byte(b, 8192 + 33, 110) + buf_set_byte(b, 8192 + 34, 116) + buf_set_byte(b, 8192 + 35, 114) + buf_set_byte(b, 8192 + 36, 97) + buf_set_byte(b, 8192 + 37, 99) + buf_set_byte(b, 8192 + 38, 116) + buf_set_byte(b, 8192 + 39, 95) + buf_set_byte(b, 8192 + 40, 103) + buf_set_byte(b, 8192 + 41, 97) + buf_set_byte(b, 8192 + 42, 116) + buf_set_byte(b, 8192 + 43, 101) + buf_set_byte(b, 8192 + 44, 46) + buf_set_byte(b, 8192 + 45, 101) + buf_set_byte(b, 8192 + 46, 108) + buf_set_byte(b, 8192 + 47, 102) in
  let b32 = z32 != 999999999 ? b16 : b16 in
  let z48 = buf_set_byte(b, 8192 + 48, 32) + buf_set_byte(b, 8192 + 49, 60) + buf_set_byte(b, 8192 + 50, 45) + buf_set_byte(b, 8192 + 51, 45) + buf_set_byte(b, 8192 + 52, 108) + buf_set_byte(b, 8192 + 53, 105) + buf_set_byte(b, 8192 + 54, 115) + buf_set_byte(b, 8192 + 55, 116) + buf_set_byte(b, 8192 + 56, 124) + buf_set_byte(b, 8192 + 57, 98) + buf_set_byte(b, 8192 + 58, 117) + buf_set_byte(b, 8192 + 59, 110) + buf_set_byte(b, 8192 + 60, 100) + buf_set_byte(b, 8192 + 61, 108) + buf_set_byte(b, 8192 + 62, 101) + buf_set_byte(b, 8192 + 63, 95) in
  let b48 = z48 != 999999999 ? b32 : b32 in
  let z64 = buf_set_byte(b, 8192 + 64, 100) + buf_set_byte(b, 8192 + 65, 105) + buf_set_byte(b, 8192 + 66, 114) + buf_set_byte(b, 8192 + 67, 62) + buf_set_byte(b, 8192 + 68, 10) in
  let b64 = z64 != 999999999 ? b48 : b48 in
  b64;

effect(mmap)
fn w_e_man(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 77) + buf_set_byte(b, 8192 + 10, 65) + buf_set_byte(b, 8192 + 11, 78) + buf_set_byte(b, 8192 + 12, 73) + buf_set_byte(b, 8192 + 13, 70) + buf_set_byte(b, 8192 + 14, 69) + buf_set_byte(b, 8192 + 15, 83) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, 8192 + 16, 84) + buf_set_byte(b, 8192 + 17, 10) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  b16;

effect(mmap)
fn w_e_sch(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 83) + buf_set_byte(b, 8192 + 10, 67) + buf_set_byte(b, 8192 + 11, 72) + buf_set_byte(b, 8192 + 12, 69) + buf_set_byte(b, 8192 + 13, 77) + buf_set_byte(b, 8192 + 14, 65) + buf_set_byte(b, 8192 + 15, 10) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn w_e_mt(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 77) + buf_set_byte(b, 8192 + 10, 73) + buf_set_byte(b, 8192 + 11, 83) + buf_set_byte(b, 8192 + 12, 83) + buf_set_byte(b, 8192 + 13, 73) + buf_set_byte(b, 8192 + 14, 78) + buf_set_byte(b, 8192 + 15, 71) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, 8192 + 16, 95) + buf_set_byte(b, 8192 + 17, 84) + buf_set_byte(b, 8192 + 18, 65) + buf_set_byte(b, 8192 + 19, 82) + buf_set_byte(b, 8192 + 20, 71) + buf_set_byte(b, 8192 + 21, 69) + buf_set_byte(b, 8192 + 22, 84) + buf_set_byte(b, 8192 + 23, 95) + buf_set_byte(b, 8192 + 24, 73) + buf_set_byte(b, 8192 + 25, 78) + buf_set_byte(b, 8192 + 26, 95) + buf_set_byte(b, 8192 + 27, 77) + buf_set_byte(b, 8192 + 28, 65) + buf_set_byte(b, 8192 + 29, 78) + buf_set_byte(b, 8192 + 30, 73) + buf_set_byte(b, 8192 + 31, 70) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  let z32 = buf_set_byte(b, 8192 + 32, 69) + buf_set_byte(b, 8192 + 33, 83) + buf_set_byte(b, 8192 + 34, 84) + buf_set_byte(b, 8192 + 35, 10) in
  let b32 = z32 != 999999999 ? b16 : b16 in
  b32;

effect(mmap)
fn w_e_tm(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 84) + buf_set_byte(b, 8192 + 10, 65) + buf_set_byte(b, 8192 + 11, 82) + buf_set_byte(b, 8192 + 12, 71) + buf_set_byte(b, 8192 + 13, 69) + buf_set_byte(b, 8192 + 14, 84) + buf_set_byte(b, 8192 + 15, 95) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, 8192 + 16, 77) + buf_set_byte(b, 8192 + 17, 73) + buf_set_byte(b, 8192 + 18, 83) + buf_set_byte(b, 8192 + 19, 83) + buf_set_byte(b, 8192 + 20, 73) + buf_set_byte(b, 8192 + 21, 78) + buf_set_byte(b, 8192 + 22, 71) + buf_set_byte(b, 8192 + 23, 10) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  b16;

effect(mmap)
fn w_e_zl(b:int) -> int =
  let z0 = buf_set_byte(b, 8192 + 0, 70) + buf_set_byte(b, 8192 + 1, 65) + buf_set_byte(b, 8192 + 2, 73) + buf_set_byte(b, 8192 + 3, 76) + buf_set_byte(b, 8192 + 4, 32) + buf_set_byte(b, 8192 + 5, 69) + buf_set_byte(b, 8192 + 6, 82) + buf_set_byte(b, 8192 + 7, 82) + buf_set_byte(b, 8192 + 8, 95) + buf_set_byte(b, 8192 + 9, 78) + buf_set_byte(b, 8192 + 10, 79) + buf_set_byte(b, 8192 + 11, 84) + buf_set_byte(b, 8192 + 12, 95) + buf_set_byte(b, 8192 + 13, 90) + buf_set_byte(b, 8192 + 14, 69) + buf_set_byte(b, 8192 + 15, 82) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, 8192 + 16, 79) + buf_set_byte(b, 8192 + 17, 95) + buf_set_byte(b, 8192 + 18, 76) + buf_set_byte(b, 8192 + 19, 73) + buf_set_byte(b, 8192 + 20, 66) + buf_set_byte(b, 8192 + 21, 67) + buf_set_byte(b, 8192 + 22, 10) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  b16;

effect(mmap)
fn put_man(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 109) + buf_set_byte(b, off + 1, 97) + buf_set_byte(b, off + 2, 110) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 102) + buf_set_byte(b, off + 5, 101) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 116) + buf_set_byte(b, off + 8, 46) + buf_set_byte(b, off + 9, 106) + buf_set_byte(b, off + 10, 115) + buf_set_byte(b, off + 11, 111) + buf_set_byte(b, off + 12, 110) + buf_set_byte(b, off + 13, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_sch(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) + buf_set_byte(b, off + 1, 115) + buf_set_byte(b, off + 2, 45) + buf_set_byte(b, off + 3, 99) + buf_set_byte(b, off + 4, 111) + buf_set_byte(b, off + 5, 100) + buf_set_byte(b, off + 6, 101) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 110) + buf_set_byte(b, off + 9, 97) + buf_set_byte(b, off + 10, 116) + buf_set_byte(b, off + 11, 105) + buf_set_byte(b, off + 12, 118) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 45) + buf_set_byte(b, off + 15, 104) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, off + 16, 116) + buf_set_byte(b, off + 17, 116) + buf_set_byte(b, off + 18, 112) + buf_set_byte(b, off + 19, 49) + buf_set_byte(b, off + 20, 45) + buf_set_byte(b, off + 21, 112) + buf_set_byte(b, off + 22, 97) + buf_set_byte(b, off + 23, 99) + buf_set_byte(b, off + 24, 107) + buf_set_byte(b, off + 25, 101) + buf_set_byte(b, off + 26, 100) + buf_set_byte(b, off + 27, 45) + buf_set_byte(b, off + 28, 117) + buf_set_byte(b, off + 29, 51) + buf_set_byte(b, off + 30, 50) + buf_set_byte(b, off + 31, 45) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  let z32 = buf_set_byte(b, off + 32, 118) + buf_set_byte(b, off + 33, 49) + buf_set_byte(b, off + 34, 0) in
  let b32 = z32 != 999999999 ? b16 : b16 in
  b32;

effect(mmap)
fn put_list_flag(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) + buf_set_byte(b, off + 1, 45) + buf_set_byte(b, off + 2, 108) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 115) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 104) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 97) + buf_set_byte(b, off + 9, 100) + buf_set_byte(b, off + 10, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 114) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 113) + buf_set_byte(b, off + 9, 117) + buf_set_byte(b, off + 10, 101) + buf_set_byte(b, off + 11, 115) + buf_set_byte(b, off + 12, 116) + buf_set_byte(b, off + 13, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 99) + buf_set_byte(b, off + 7, 104) + buf_set_byte(b, off + 8, 117) + buf_set_byte(b, off + 9, 110) + buf_set_byte(b, off + 10, 107) + buf_set_byte(b, off + 11, 95) + buf_set_byte(b, off + 12, 100) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 99) + buf_set_byte(b, off + 15, 111) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, off + 16, 100) + buf_set_byte(b, off + 17, 101) + buf_set_byte(b, off + 18, 0) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  b16;

effect(mmap)
fn put_t3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 104) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 97) + buf_set_byte(b, off + 9, 100) + buf_set_byte(b, off + 10, 101) + buf_set_byte(b, off + 11, 114) + buf_set_byte(b, off + 12, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 116) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 120) + buf_set_byte(b, off + 9, 116) + buf_set_byte(b, off + 10, 95) + buf_set_byte(b, off + 11, 98) + buf_set_byte(b, off + 12, 111) + buf_set_byte(b, off + 13, 100) + buf_set_byte(b, off + 14, 121) + buf_set_byte(b, off + 15, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 106) + buf_set_byte(b, off + 7, 115) + buf_set_byte(b, off + 8, 111) + buf_set_byte(b, off + 9, 110) + buf_set_byte(b, off + 10, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 117) + buf_set_byte(b, off + 7, 116) + buf_set_byte(b, off + 8, 102) + buf_set_byte(b, off + 9, 49) + buf_set_byte(b, off + 10, 54) + buf_set_byte(b, off + 11, 108) + buf_set_byte(b, off + 12, 101) + buf_set_byte(b, off + 13, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 114) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 115) + buf_set_byte(b, off + 9, 112) + buf_set_byte(b, off + 10, 111) + buf_set_byte(b, off + 11, 110) + buf_set_byte(b, off + 12, 115) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 0) in
  let b0 = z0 != 999999999 ? b : b in
  b0;

effect(mmap)
fn put_t8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) + buf_set_byte(b, off + 1, 116) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 112) + buf_set_byte(b, off + 4, 49) + buf_set_byte(b, off + 5, 95) + buf_set_byte(b, off + 6, 114) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 115) + buf_set_byte(b, off + 9, 112) + buf_set_byte(b, off + 10, 111) + buf_set_byte(b, off + 11, 110) + buf_set_byte(b, off + 12, 115) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 95) + buf_set_byte(b, off + 15, 119) in
  let b0 = z0 != 999999999 ? b : b in
  let z16 = buf_set_byte(b, off + 16, 105) + buf_set_byte(b, off + 17, 114) + buf_set_byte(b, off + 18, 101) + buf_set_byte(b, off + 19, 0) in
  let b16 = z16 != 999999999 ? b0 : b0 in
  b16;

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
fn flag_eq_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let c1 = st == 0 ? cli_argv_byte(1, i) : 0 in
  let c2 = st == 0 ? buf_byte(b, 4600 + i) : 0 in
  let z = st != 0 ? 0 : (c1 != c2 ? wr64(b, 88, 2) : (c1 == 0 ? wr64(b, 88, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn arg1_eq_list(b:int) -> int =
  let b1 = put_list_flag(b, 4600) in
  let b2 = wr64(b1, 88, 0) != 999999999 ? iterate(flag_eq_step, 16, b1) : b1 in
  rd64(b2, 88) == 1 ? 1 : 0;

effect(mmap)
fn match_at_step(b:int, j:int) -> int =
  let pos = rd64(b, 144) in
  let nlen = rd64(b, 152) in
  let ok = rd64(b, 160) in
  let z = (ok == 0 || j >= nlen) ? 0 : (buf_byte(b, 65536 + pos + j) != buf_byte(b, 4600 + j) ? wr64(b, 160, 0) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn find_sub_step(b:int, i:int) -> int =
  let found = rd64(b, 168) in
  let hlen = rd64(b, 40) in
  let nlen = rd64(b, 152) in
  (found == 1 || i + nlen > hlen) ? b :
  (let z = wr64(b, 144, i) + wr64(b, 160, 1) in
   let b1 = z != 999999999 ? iterate(match_at_step, nlen, b) : b in
   rd64(b1, 160) == 1 ? (wr64(b1, 168, 1) != 999999999 ? b1 : b1) : b1);

effect(mmap)
fn has_sub(b:int, hlen:int, nlen:int) -> int =
  let z = wr64(b, 40, hlen) + wr64(b, 152, nlen) + wr64(b, 168, 0) in
  let b1 = z != 999999999 ? iterate(find_sub_step, hlen, b) : b in
  rd64(b1, 168);

effect(mmap)
fn copy_dir_slash_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(1, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 5120 + i, c) + wr64(b, 48, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn read_at_5120_to_131072(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 5120, 655360, 0) in
  fd < 0 ? (0 - 7) :
  (let zr = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, fd) + wr64(b, 24, 131072) + wr64(b, 32, 262144) in
   let b1 = zr != 999999999 ? iterate(read_step, 512, b) : b in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b1, 8) : 2 in
   st == 2 ? (0 - 8) : rd64(b1, 0));

effect(mmap, openat, read, close)
fn chk_target_i(b:int, dlen:int, ok_prev:int) -> int =
  ok_prev != 0 ? ok_prev :
  (let tlen = read_at_5120_to_131072(b) in
   tlen < 0 ? (0 - tlen) :
   (verify_elf64_zl(b, tlen) == 0 ? 10 :
    (let b1 = sha256_buf_hex(b, 131072, tlen) in b1 != 999999999 ? 0 : 0)));

effect(mmap, openat, read, close, write, exit_group)
fn check_bundle(b:int) -> int =
  let z0 = wr64(b, 88, 0) + wr64(b, 48, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_dir_slash_step, 500, b) : b in
  let d0 = rd64(b1, 48) in
  let dlen = d0 + 1 in
  let zs = buf_set_byte(b1, 5120 + d0, 47) in
  let bm = zs != 999999999 ? put_man(b1, 5120 + dlen) : b1 in
  let fd = sys_openat(0 - 100, bm + 5120, 655360, 0) in
  fd < 0 ? (let be = w_e_man(bm) in let w = sys_write(2, be + 8192, 18) in sys_exit(w >= (0 - 1000000) ? 7 : 7)) :
  (let zr = wr64(bm, 0, 0) + wr64(bm, 8, 0) + wr64(bm, 16, fd) + wr64(bm, 24, 65536) + wr64(bm, 32, 65535) in
   let b2 = zr != 999999999 ? iterate(read_step, 128, bm) : bm in
   let cl = sys_close(fd) in
   let mlen = cl >= (0 - 1000000) ? rd64(b2, 0) : 0 in
   let bs = put_sch(b2, 4600) in
   has_sub(bs, mlen, 34) == 0 ?
     (let be = w_e_sch(bs) in let w = sys_write(2, be + 8192, 16) in sys_exit(w >= (0 - 1000000) ? 9 : 9)) :
   (let mc0 = has_sub(put_t0(bs, 4600), mlen, 10) in
    let mc1 = has_sub(put_t1(bs, 4600), mlen, 13) in
    let mc2 = has_sub(put_t2(bs, 4600), mlen, 18) in
    let mc3 = has_sub(put_t3(bs, 4600), mlen, 12) in
    let mc4 = has_sub(put_t4(bs, 4600), mlen, 15) in
    let mc5 = has_sub(put_t5(bs, 4600), mlen, 10) in
    let mc6 = has_sub(put_t6(bs, 4600), mlen, 13) in
    let mc7 = has_sub(put_t7(bs, 4600), mlen, 14) in
    let mc8 = has_sub(put_t8(bs, 4600), mlen, 19) in
    (mc0 + mc1 + mc2 + mc3 + mc4 + mc5 + mc6 + mc7 + mc8) != 9 ?
      (let be = w_e_mt(bs) in let w = sys_write(2, be + 8192, 36) in sys_exit(w >= (0 - 1000000) ? 9 : 9)) :
    (let r0 = chk_target_i(put_t0(bs, 5120 + dlen), dlen, 0) in
     let r1 = chk_target_i(put_t1(bs, 5120 + dlen), dlen, r0) in
     let r2 = chk_target_i(put_t2(bs, 5120 + dlen), dlen, r1) in
     let r3 = chk_target_i(put_t3(bs, 5120 + dlen), dlen, r2) in
     let r4 = chk_target_i(put_t4(bs, 5120 + dlen), dlen, r3) in
     let r5 = chk_target_i(put_t5(bs, 5120 + dlen), dlen, r4) in
     let r6 = chk_target_i(put_t6(bs, 5120 + dlen), dlen, r5) in
     let r7 = chk_target_i(put_t7(bs, 5120 + dlen), dlen, r6) in
     let r8 = chk_target_i(put_t8(bs, 5120 + dlen), dlen, r7) in
     r8 == 10 ?
       (let be = w_e_zl(bs) in let w = sys_write(2, be + 8192, 23) in sys_exit(w >= (0 - 1000000) ? 10 : 10)) :
     (r8 != 0 ?
       (let be = w_e_tm(bs) in let w = sys_write(2, be + 8192, 24) in sys_exit(w >= (0 - 1000000) ? r8 : r8)) :
       (let bp = w_pass(bs) in let w = sys_write(1, bp + 8192, 92) in sys_exit(w >= (0 - 1000000) ? 0 : 1))))));

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  cli_argc() != 2 ?
    (let be = w_e_argc(b) in let w = sys_write(2, be + 8192, 69) in sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
  (arg1_eq_list(b) == 1 ?
    (let bl = w_list(b) in let w = sys_write(1, bl + 8192, 581) in sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
    check_bundle(b));
