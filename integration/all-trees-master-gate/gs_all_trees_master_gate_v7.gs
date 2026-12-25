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
fn copy_arg1_step_v7(b:int, i:int) -> int =
  let c = cli_argv_byte(1, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg_n_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn flag_eq_step(b:int, i:int) -> int =
  let st = rd64(b, 88) in
  let aidx = rd64(b, 144) in
  let c1 = st == 0 ? cli_argv_byte(aidx, i) : 0 in
  let c2 = st == 0 ? buf_byte(b, 4500 + i) : 0 in
  let z = st != 0 ? 0 : (c1 != c2 ? wr64(b, 88, 2) : (c1 == 0 ? wr64(b, 88, 1) : 0)) in
  z != 999999999 ? b : b;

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
fn arg1_eq_vp(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 118) + buf_set_byte(b, 4500 + 1, 101) + buf_set_byte(b, 4500 + 2, 114) + buf_set_byte(b, 4500 + 3, 105) + buf_set_byte(b, 4500 + 4, 102) + buf_set_byte(b, 4500 + 5, 121) + buf_set_byte(b, 4500 + 6, 45) + buf_set_byte(b, 4500 + 7, 112) + buf_set_byte(b, 4500 + 8, 105) + buf_set_byte(b, 4500 + 9, 110) + buf_set_byte(b, 4500 + 10, 110) + buf_set_byte(b, 4500 + 11, 101) + buf_set_byte(b, 4500 + 12, 100) + buf_set_byte(b, 4500 + 13, 0) + wr64(b, 88, 0) + wr64(b, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 16, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn w_v7_usage(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 85) + buf_set_byte(b, 4096 + 5, 83) + buf_set_byte(b, 4096 + 6, 65) + buf_set_byte(b, 4096 + 7, 71) + buf_set_byte(b, 4096 + 8, 69) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 65) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 71) + buf_set_byte(b, 4096 + 13, 67) + buf_set_byte(b, 4096 + 14, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_v7_unk(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 85) + buf_set_byte(b, 4096 + 5, 78) + buf_set_byte(b, 4096 + 6, 75) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 79) + buf_set_byte(b, 4096 + 9, 87) + buf_set_byte(b, 4096 + 10, 78) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 77) + buf_set_byte(b, 4096 + 13, 79) + buf_set_byte(b, 4096 + 14, 68) + buf_set_byte(b, 4096 + 15, 69) + buf_set_byte(b, 4096 + 16, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_v7_open(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 69) + buf_set_byte(b, 4096 + 1, 82) + buf_set_byte(b, 4096 + 2, 82) + buf_set_byte(b, 4096 + 3, 32) + buf_set_byte(b, 4096 + 4, 79) + buf_set_byte(b, 4096 + 5, 80) + buf_set_byte(b, 4096 + 6, 69) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 95) + buf_set_byte(b, 4096 + 9, 79) + buf_set_byte(b, 4096 + 10, 82) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 89) + buf_set_byte(b, 4096 + 14, 77) + buf_set_byte(b, 4096 + 15, 76) + buf_set_byte(b, 4096 + 16, 73) + buf_set_byte(b, 4096 + 17, 78) + buf_set_byte(b, 4096 + 18, 75) + buf_set_byte(b, 4096 + 19, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_v7_footer(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 65) + buf_set_byte(b, 4096 + 1, 76) + buf_set_byte(b, 4096 + 2, 76) + buf_set_byte(b, 4096 + 3, 95) + buf_set_byte(b, 4096 + 4, 84) + buf_set_byte(b, 4096 + 5, 82) + buf_set_byte(b, 4096 + 6, 69) + buf_set_byte(b, 4096 + 7, 69) + buf_set_byte(b, 4096 + 8, 83) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 77) + buf_set_byte(b, 4096 + 11, 65) + buf_set_byte(b, 4096 + 12, 83) + buf_set_byte(b, 4096 + 13, 84) + buf_set_byte(b, 4096 + 14, 69) + buf_set_byte(b, 4096 + 15, 82) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 71) + buf_set_byte(b, 4096 + 18, 65) + buf_set_byte(b, 4096 + 19, 84) + buf_set_byte(b, 4096 + 20, 69) + buf_set_byte(b, 4096 + 21, 95) + buf_set_byte(b, 4096 + 22, 86) + buf_set_byte(b, 4096 + 23, 55) + buf_set_byte(b, 4096 + 24, 61) + buf_set_byte(b, 4096 + 25, 80) + buf_set_byte(b, 4096 + 26, 65) + buf_set_byte(b, 4096 + 27, 83) + buf_set_byte(b, 4096 + 28, 83) + buf_set_byte(b, 4096 + 29, 32) + buf_set_byte(b, 4096 + 30, 112) + buf_set_byte(b, 4096 + 31, 105) + buf_set_byte(b, 4096 + 32, 110) + buf_set_byte(b, 4096 + 33, 110) + buf_set_byte(b, 4096 + 34, 101) + buf_set_byte(b, 4096 + 35, 100) + buf_set_byte(b, 4096 + 36, 61) + buf_set_byte(b, 4096 + 37, 57) + buf_set_byte(b, 4096 + 38, 47) + buf_set_byte(b, 4096 + 39, 57) + buf_set_byte(b, 4096 + 40, 32) + buf_set_byte(b, 4096 + 41, 118) + buf_set_byte(b, 4096 + 42, 54) + buf_set_byte(b, 4096 + 43, 95) + buf_set_byte(b, 4096 + 44, 103) + buf_set_byte(b, 4096 + 45, 97) + buf_set_byte(b, 4096 + 46, 116) + buf_set_byte(b, 4096 + 47, 101) + buf_set_byte(b, 4096 + 48, 115) + buf_set_byte(b, 4096 + 49, 61) + buf_set_byte(b, 4096 + 50, 56) + buf_set_byte(b, 4096 + 51, 47) + buf_set_byte(b, 4096 + 52, 56) + buf_set_byte(b, 4096 + 53, 32) + buf_set_byte(b, 4096 + 54, 118) + buf_set_byte(b, 4096 + 55, 54) + buf_set_byte(b, 4096 + 56, 95) + buf_set_byte(b, 4096 + 57, 101) + buf_set_byte(b, 4096 + 58, 108) + buf_set_byte(b, 4096 + 59, 102) + buf_set_byte(b, 4096 + 60, 115) + buf_set_byte(b, 4096 + 61, 61) + buf_set_byte(b, 4096 + 62, 54) + buf_set_byte(b, 4096 + 63, 54) + buf_set_byte(b, 4096 + 64, 53) + buf_set_byte(b, 4096 + 65, 32) + buf_set_byte(b, 4096 + 66, 118) + buf_set_byte(b, 4096 + 67, 54) + buf_set_byte(b, 4096 + 68, 95) + buf_set_byte(b, 4096 + 69, 100) + buf_set_byte(b, 4096 + 70, 105) + buf_set_byte(b, 4096 + 71, 103) + buf_set_byte(b, 4096 + 72, 101) + buf_set_byte(b, 4096 + 73, 115) + buf_set_byte(b, 4096 + 74, 116) + buf_set_byte(b, 4096 + 75, 115) + buf_set_byte(b, 4096 + 76, 61) + buf_set_byte(b, 4096 + 77, 49) + buf_set_byte(b, 4096 + 78, 55) + buf_set_byte(b, 4096 + 79, 54) + buf_set_byte(b, 4096 + 80, 51) + buf_set_byte(b, 4096 + 81, 32) + buf_set_byte(b, 4096 + 82, 110) + buf_set_byte(b, 4096 + 83, 101) + buf_set_byte(b, 4096 + 84, 119) + buf_set_byte(b, 4096 + 85, 95) + buf_set_byte(b, 4096 + 86, 101) + buf_set_byte(b, 4096 + 87, 112) + buf_set_byte(b, 4096 + 88, 105) + buf_set_byte(b, 4096 + 89, 99) + buf_set_byte(b, 4096 + 90, 95) + buf_set_byte(b, 4096 + 91, 101) + buf_set_byte(b, 4096 + 92, 108) + buf_set_byte(b, 4096 + 93, 102) + buf_set_byte(b, 4096 + 94, 115) + buf_set_byte(b, 4096 + 95, 61) + buf_set_byte(b, 4096 + 96, 56) + buf_set_byte(b, 4096 + 97, 32) + buf_set_byte(b, 4096 + 98, 122) + buf_set_byte(b, 4096 + 99, 101) + buf_set_byte(b, 4096 + 100, 114) + buf_set_byte(b, 4096 + 101, 111) + buf_set_byte(b, 4096 + 102, 95) + buf_set_byte(b, 4096 + 103, 108) + buf_set_byte(b, 4096 + 104, 105) + buf_set_byte(b, 4096 + 105, 98) + buf_set_byte(b, 4096 + 106, 99) + buf_set_byte(b, 4096 + 107, 61) + buf_set_byte(b, 4096 + 108, 80) + buf_set_byte(b, 4096 + 109, 65) + buf_set_byte(b, 4096 + 110, 83) + buf_set_byte(b, 4096 + 111, 83) + buf_set_byte(b, 4096 + 112, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_v7_d0(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 97) + buf_set_byte(b, 2560 + 25, 108) + buf_set_byte(b, 2560 + 26, 108) + buf_set_byte(b, 2560 + 27, 45) + buf_set_byte(b, 2560 + 28, 116) + buf_set_byte(b, 2560 + 29, 114) + buf_set_byte(b, 2560 + 30, 101) + buf_set_byte(b, 2560 + 31, 101) + buf_set_byte(b, 2560 + 32, 115) + buf_set_byte(b, 2560 + 33, 47) + buf_set_byte(b, 2560 + 34, 83) + buf_set_byte(b, 2560 + 35, 72) + buf_set_byte(b, 2560 + 36, 65) + buf_set_byte(b, 2560 + 37, 50) + buf_set_byte(b, 2560 + 38, 53) + buf_set_byte(b, 2560 + 39, 54) + buf_set_byte(b, 2560 + 40, 83) + buf_set_byte(b, 2560 + 41, 85) + buf_set_byte(b, 2560 + 42, 77) + buf_set_byte(b, 2560 + 43, 83) + buf_set_byte(b, 2560 + 44, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_d1(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 105) + buf_set_byte(b, 2560 + 2, 110) + buf_set_byte(b, 2560 + 3, 116) + buf_set_byte(b, 2560 + 4, 101) + buf_set_byte(b, 2560 + 5, 103) + buf_set_byte(b, 2560 + 6, 114) + buf_set_byte(b, 2560 + 7, 97) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 105) + buf_set_byte(b, 2560 + 10, 111) + buf_set_byte(b, 2560 + 11, 110) + buf_set_byte(b, 2560 + 12, 47) + buf_set_byte(b, 2560 + 13, 103) + buf_set_byte(b, 2560 + 14, 115) + buf_set_byte(b, 2560 + 15, 111) + buf_set_byte(b, 2560 + 16, 45) + buf_set_byte(b, 2560 + 17, 99) + buf_set_byte(b, 2560 + 18, 97) + buf_set_byte(b, 2560 + 19, 99) + buf_set_byte(b, 2560 + 20, 104) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 45) + buf_set_byte(b, 2560 + 23, 122) + buf_set_byte(b, 2560 + 24, 101) + buf_set_byte(b, 2560 + 25, 114) + buf_set_byte(b, 2560 + 26, 111) + buf_set_byte(b, 2560 + 27, 45) + buf_set_byte(b, 2560 + 28, 108) + buf_set_byte(b, 2560 + 29, 105) + buf_set_byte(b, 2560 + 30, 98) + buf_set_byte(b, 2560 + 31, 99) + buf_set_byte(b, 2560 + 32, 47) + buf_set_byte(b, 2560 + 33, 83) + buf_set_byte(b, 2560 + 34, 72) + buf_set_byte(b, 2560 + 35, 65) + buf_set_byte(b, 2560 + 36, 50) + buf_set_byte(b, 2560 + 37, 53) + buf_set_byte(b, 2560 + 38, 54) + buf_set_byte(b, 2560 + 39, 83) + buf_set_byte(b, 2560 + 40, 85) + buf_set_byte(b, 2560 + 41, 77) + buf_set_byte(b, 2560 + 42, 83) + buf_set_byte(b, 2560 + 43, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_d2(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 115) + buf_set_byte(b, 2560 + 25, 121) + buf_set_byte(b, 2560 + 26, 109) + buf_set_byte(b, 2560 + 27, 98) + buf_set_byte(b, 2560 + 28, 111) + buf_set_byte(b, 2560 + 29, 108) + buf_set_byte(b, 2560 + 30, 45) + buf_set_byte(b, 2560 + 31, 115) + buf_set_byte(b, 2560 + 32, 116) + buf_set_byte(b, 2560 + 33, 111) + buf_set_byte(b, 2560 + 34, 114) + buf_set_byte(b, 2560 + 35, 101) + buf_set_byte(b, 2560 + 36, 47) + buf_set_byte(b, 2560 + 37, 83) + buf_set_byte(b, 2560 + 38, 72) + buf_set_byte(b, 2560 + 39, 65) + buf_set_byte(b, 2560 + 40, 50) + buf_set_byte(b, 2560 + 41, 53) + buf_set_byte(b, 2560 + 42, 54) + buf_set_byte(b, 2560 + 43, 83) + buf_set_byte(b, 2560 + 44, 85) + buf_set_byte(b, 2560 + 45, 77) + buf_set_byte(b, 2560 + 46, 83) + buf_set_byte(b, 2560 + 47, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_d3(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 99) + buf_set_byte(b, 2560 + 25, 97) + buf_set_byte(b, 2560 + 26, 112) + buf_set_byte(b, 2560 + 27, 97) + buf_set_byte(b, 2560 + 28, 98) + buf_set_byte(b, 2560 + 29, 105) + buf_set_byte(b, 2560 + 30, 108) + buf_set_byte(b, 2560 + 31, 105) + buf_set_byte(b, 2560 + 32, 116) + buf_set_byte(b, 2560 + 33, 121) + buf_set_byte(b, 2560 + 34, 45) + buf_set_byte(b, 2560 + 35, 114) + buf_set_byte(b, 2560 + 36, 117) + buf_set_byte(b, 2560 + 37, 110) + buf_set_byte(b, 2560 + 38, 116) + buf_set_byte(b, 2560 + 39, 105) + buf_set_byte(b, 2560 + 40, 109) + buf_set_byte(b, 2560 + 41, 101) + buf_set_byte(b, 2560 + 42, 47) + buf_set_byte(b, 2560 + 43, 83) + buf_set_byte(b, 2560 + 44, 72) + buf_set_byte(b, 2560 + 45, 65) + buf_set_byte(b, 2560 + 46, 50) + buf_set_byte(b, 2560 + 47, 53) + buf_set_byte(b, 2560 + 48, 54) + buf_set_byte(b, 2560 + 49, 83) + buf_set_byte(b, 2560 + 50, 85) + buf_set_byte(b, 2560 + 51, 77) + buf_set_byte(b, 2560 + 52, 83) + buf_set_byte(b, 2560 + 53, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_d4(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 110) + buf_set_byte(b, 2560 + 25, 97) + buf_set_byte(b, 2560 + 26, 116) + buf_set_byte(b, 2560 + 27, 105) + buf_set_byte(b, 2560 + 28, 118) + buf_set_byte(b, 2560 + 29, 101) + buf_set_byte(b, 2560 + 30, 45) + buf_set_byte(b, 2560 + 31, 97) + buf_set_byte(b, 2560 + 32, 117) + buf_set_byte(b, 2560 + 33, 116) + buf_set_byte(b, 2560 + 34, 104) + buf_set_byte(b, 2560 + 35, 111) + buf_set_byte(b, 2560 + 36, 114) + buf_set_byte(b, 2560 + 37, 105) + buf_set_byte(b, 2560 + 38, 110) + buf_set_byte(b, 2560 + 39, 103) + buf_set_byte(b, 2560 + 40, 45) + buf_set_byte(b, 2560 + 41, 107) + buf_set_byte(b, 2560 + 42, 101) + buf_set_byte(b, 2560 + 43, 114) + buf_set_byte(b, 2560 + 44, 110) + buf_set_byte(b, 2560 + 45, 101) + buf_set_byte(b, 2560 + 46, 108) + buf_set_byte(b, 2560 + 47, 45) + buf_set_byte(b, 2560 + 48, 118) + buf_set_byte(b, 2560 + 49, 50) + buf_set_byte(b, 2560 + 50, 47) + buf_set_byte(b, 2560 + 51, 83) + buf_set_byte(b, 2560 + 52, 72) + buf_set_byte(b, 2560 + 53, 65) + buf_set_byte(b, 2560 + 54, 50) + buf_set_byte(b, 2560 + 55, 53) + buf_set_byte(b, 2560 + 56, 54) + buf_set_byte(b, 2560 + 57, 83) + buf_set_byte(b, 2560 + 58, 85) + buf_set_byte(b, 2560 + 59, 77) + buf_set_byte(b, 2560 + 60, 83) + buf_set_byte(b, 2560 + 61, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_v7_g0(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 97) + buf_set_byte(b, 2560 + 25, 108) + buf_set_byte(b, 2560 + 26, 108) + buf_set_byte(b, 2560 + 27, 45) + buf_set_byte(b, 2560 + 28, 116) + buf_set_byte(b, 2560 + 29, 114) + buf_set_byte(b, 2560 + 30, 101) + buf_set_byte(b, 2560 + 31, 101) + buf_set_byte(b, 2560 + 32, 115) + buf_set_byte(b, 2560 + 33, 47) + buf_set_byte(b, 2560 + 34, 103) + buf_set_byte(b, 2560 + 35, 115) + buf_set_byte(b, 2560 + 36, 95) + buf_set_byte(b, 2560 + 37, 97) + buf_set_byte(b, 2560 + 38, 108) + buf_set_byte(b, 2560 + 39, 108) + buf_set_byte(b, 2560 + 40, 95) + buf_set_byte(b, 2560 + 41, 116) + buf_set_byte(b, 2560 + 42, 114) + buf_set_byte(b, 2560 + 43, 101) + buf_set_byte(b, 2560 + 44, 101) + buf_set_byte(b, 2560 + 45, 115) + buf_set_byte(b, 2560 + 46, 95) + buf_set_byte(b, 2560 + 47, 109) + buf_set_byte(b, 2560 + 48, 97) + buf_set_byte(b, 2560 + 49, 115) + buf_set_byte(b, 2560 + 50, 116) + buf_set_byte(b, 2560 + 51, 101) + buf_set_byte(b, 2560 + 52, 114) + buf_set_byte(b, 2560 + 53, 95) + buf_set_byte(b, 2560 + 54, 103) + buf_set_byte(b, 2560 + 55, 97) + buf_set_byte(b, 2560 + 56, 116) + buf_set_byte(b, 2560 + 57, 101) + buf_set_byte(b, 2560 + 58, 46) + buf_set_byte(b, 2560 + 59, 101) + buf_set_byte(b, 2560 + 60, 108) + buf_set_byte(b, 2560 + 61, 102) + buf_set_byte(b, 2560 + 62, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l0(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 118) + buf_set_byte(b, 4096 + 8, 54) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 97) + buf_set_byte(b, 4096 + 11, 108) + buf_set_byte(b, 4096 + 12, 108) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 116) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 109) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 115) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 114) + buf_set_byte(b, 4096 + 26, 32) + buf_set_byte(b, 4096 + 27, 98) + buf_set_byte(b, 4096 + 28, 121) + buf_set_byte(b, 4096 + 29, 116) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 115) + buf_set_byte(b, 4096 + 32, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g1(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 105) + buf_set_byte(b, 2560 + 2, 110) + buf_set_byte(b, 2560 + 3, 116) + buf_set_byte(b, 2560 + 4, 101) + buf_set_byte(b, 2560 + 5, 103) + buf_set_byte(b, 2560 + 6, 114) + buf_set_byte(b, 2560 + 7, 97) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 105) + buf_set_byte(b, 2560 + 10, 111) + buf_set_byte(b, 2560 + 11, 110) + buf_set_byte(b, 2560 + 12, 47) + buf_set_byte(b, 2560 + 13, 103) + buf_set_byte(b, 2560 + 14, 115) + buf_set_byte(b, 2560 + 15, 111) + buf_set_byte(b, 2560 + 16, 45) + buf_set_byte(b, 2560 + 17, 99) + buf_set_byte(b, 2560 + 18, 97) + buf_set_byte(b, 2560 + 19, 99) + buf_set_byte(b, 2560 + 20, 104) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 45) + buf_set_byte(b, 2560 + 23, 122) + buf_set_byte(b, 2560 + 24, 101) + buf_set_byte(b, 2560 + 25, 114) + buf_set_byte(b, 2560 + 26, 111) + buf_set_byte(b, 2560 + 27, 45) + buf_set_byte(b, 2560 + 28, 108) + buf_set_byte(b, 2560 + 29, 105) + buf_set_byte(b, 2560 + 30, 98) + buf_set_byte(b, 2560 + 31, 99) + buf_set_byte(b, 2560 + 32, 47) + buf_set_byte(b, 2560 + 33, 103) + buf_set_byte(b, 2560 + 34, 115) + buf_set_byte(b, 2560 + 35, 111) + buf_set_byte(b, 2560 + 36, 95) + buf_set_byte(b, 2560 + 37, 105) + buf_set_byte(b, 2560 + 38, 110) + buf_set_byte(b, 2560 + 39, 99) + buf_set_byte(b, 2560 + 40, 114) + buf_set_byte(b, 2560 + 41, 101) + buf_set_byte(b, 2560 + 42, 109) + buf_set_byte(b, 2560 + 43, 101) + buf_set_byte(b, 2560 + 44, 110) + buf_set_byte(b, 2560 + 45, 116) + buf_set_byte(b, 2560 + 46, 97) + buf_set_byte(b, 2560 + 47, 108) + buf_set_byte(b, 2560 + 48, 95) + buf_set_byte(b, 2560 + 49, 115) + buf_set_byte(b, 2560 + 50, 117) + buf_set_byte(b, 2560 + 51, 105) + buf_set_byte(b, 2560 + 52, 116) + buf_set_byte(b, 2560 + 53, 101) + buf_set_byte(b, 2560 + 54, 95) + buf_set_byte(b, 2560 + 55, 103) + buf_set_byte(b, 2560 + 56, 97) + buf_set_byte(b, 2560 + 57, 116) + buf_set_byte(b, 2560 + 58, 101) + buf_set_byte(b, 2560 + 59, 46) + buf_set_byte(b, 2560 + 60, 101) + buf_set_byte(b, 2560 + 61, 108) + buf_set_byte(b, 2560 + 62, 102) + buf_set_byte(b, 2560 + 63, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l1(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 115) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 105) + buf_set_byte(b, 4096 + 12, 110) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 101) + buf_set_byte(b, 4096 + 16, 109) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 110) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 97) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 95) + buf_set_byte(b, 4096 + 23, 115) + buf_set_byte(b, 4096 + 24, 117) + buf_set_byte(b, 4096 + 25, 105) + buf_set_byte(b, 4096 + 26, 116) + buf_set_byte(b, 4096 + 27, 101) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 98) + buf_set_byte(b, 4096 + 30, 121) + buf_set_byte(b, 4096 + 31, 116) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 115) + buf_set_byte(b, 4096 + 34, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g2(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 105) + buf_set_byte(b, 2560 + 2, 110) + buf_set_byte(b, 2560 + 3, 116) + buf_set_byte(b, 2560 + 4, 101) + buf_set_byte(b, 2560 + 5, 103) + buf_set_byte(b, 2560 + 6, 114) + buf_set_byte(b, 2560 + 7, 97) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 105) + buf_set_byte(b, 2560 + 10, 111) + buf_set_byte(b, 2560 + 11, 110) + buf_set_byte(b, 2560 + 12, 47) + buf_set_byte(b, 2560 + 13, 103) + buf_set_byte(b, 2560 + 14, 115) + buf_set_byte(b, 2560 + 15, 111) + buf_set_byte(b, 2560 + 16, 45) + buf_set_byte(b, 2560 + 17, 99) + buf_set_byte(b, 2560 + 18, 97) + buf_set_byte(b, 2560 + 19, 99) + buf_set_byte(b, 2560 + 20, 104) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 45) + buf_set_byte(b, 2560 + 23, 122) + buf_set_byte(b, 2560 + 24, 101) + buf_set_byte(b, 2560 + 25, 114) + buf_set_byte(b, 2560 + 26, 111) + buf_set_byte(b, 2560 + 27, 45) + buf_set_byte(b, 2560 + 28, 108) + buf_set_byte(b, 2560 + 29, 105) + buf_set_byte(b, 2560 + 30, 98) + buf_set_byte(b, 2560 + 31, 99) + buf_set_byte(b, 2560 + 32, 47) + buf_set_byte(b, 2560 + 33, 103) + buf_set_byte(b, 2560 + 34, 115) + buf_set_byte(b, 2560 + 35, 95) + buf_set_byte(b, 2560 + 36, 103) + buf_set_byte(b, 2560 + 37, 115) + buf_set_byte(b, 2560 + 38, 111) + buf_set_byte(b, 2560 + 39, 95) + buf_set_byte(b, 2560 + 40, 99) + buf_set_byte(b, 2560 + 41, 97) + buf_set_byte(b, 2560 + 42, 99) + buf_set_byte(b, 2560 + 43, 104) + buf_set_byte(b, 2560 + 44, 101) + buf_set_byte(b, 2560 + 45, 95) + buf_set_byte(b, 2560 + 46, 103) + buf_set_byte(b, 2560 + 47, 97) + buf_set_byte(b, 2560 + 48, 116) + buf_set_byte(b, 2560 + 49, 101) + buf_set_byte(b, 2560 + 50, 46) + buf_set_byte(b, 2560 + 51, 101) + buf_set_byte(b, 2560 + 52, 108) + buf_set_byte(b, 2560 + 53, 102) + buf_set_byte(b, 2560 + 54, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l2(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 115) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 99) + buf_set_byte(b, 4096 + 12, 97) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 104) + buf_set_byte(b, 4096 + 15, 101) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 103) + buf_set_byte(b, 4096 + 18, 97) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 32) + buf_set_byte(b, 4096 + 22, 98) + buf_set_byte(b, 4096 + 23, 121) + buf_set_byte(b, 4096 + 24, 116) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 115) + buf_set_byte(b, 4096 + 27, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g3(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 105) + buf_set_byte(b, 2560 + 2, 110) + buf_set_byte(b, 2560 + 3, 116) + buf_set_byte(b, 2560 + 4, 101) + buf_set_byte(b, 2560 + 5, 103) + buf_set_byte(b, 2560 + 6, 114) + buf_set_byte(b, 2560 + 7, 97) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 105) + buf_set_byte(b, 2560 + 10, 111) + buf_set_byte(b, 2560 + 11, 110) + buf_set_byte(b, 2560 + 12, 47) + buf_set_byte(b, 2560 + 13, 103) + buf_set_byte(b, 2560 + 14, 115) + buf_set_byte(b, 2560 + 15, 111) + buf_set_byte(b, 2560 + 16, 45) + buf_set_byte(b, 2560 + 17, 99) + buf_set_byte(b, 2560 + 18, 97) + buf_set_byte(b, 2560 + 19, 99) + buf_set_byte(b, 2560 + 20, 104) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 45) + buf_set_byte(b, 2560 + 23, 122) + buf_set_byte(b, 2560 + 24, 101) + buf_set_byte(b, 2560 + 25, 114) + buf_set_byte(b, 2560 + 26, 111) + buf_set_byte(b, 2560 + 27, 45) + buf_set_byte(b, 2560 + 28, 108) + buf_set_byte(b, 2560 + 29, 105) + buf_set_byte(b, 2560 + 30, 98) + buf_set_byte(b, 2560 + 31, 99) + buf_set_byte(b, 2560 + 32, 47) + buf_set_byte(b, 2560 + 33, 103) + buf_set_byte(b, 2560 + 34, 115) + buf_set_byte(b, 2560 + 35, 95) + buf_set_byte(b, 2560 + 36, 103) + buf_set_byte(b, 2560 + 37, 115) + buf_set_byte(b, 2560 + 38, 111) + buf_set_byte(b, 2560 + 39, 95) + buf_set_byte(b, 2560 + 40, 108) + buf_set_byte(b, 2560 + 41, 105) + buf_set_byte(b, 2560 + 42, 110) + buf_set_byte(b, 2560 + 43, 107) + buf_set_byte(b, 2560 + 44, 101) + buf_set_byte(b, 2560 + 45, 114) + buf_set_byte(b, 2560 + 46, 95) + buf_set_byte(b, 2560 + 47, 99) + buf_set_byte(b, 2560 + 48, 111) + buf_set_byte(b, 2560 + 49, 114) + buf_set_byte(b, 2560 + 50, 101) + buf_set_byte(b, 2560 + 51, 46) + buf_set_byte(b, 2560 + 52, 101) + buf_set_byte(b, 2560 + 53, 108) + buf_set_byte(b, 2560 + 54, 102) + buf_set_byte(b, 2560 + 55, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l3(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 115) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 108) + buf_set_byte(b, 4096 + 12, 105) + buf_set_byte(b, 4096 + 13, 110) + buf_set_byte(b, 4096 + 14, 107) + buf_set_byte(b, 4096 + 15, 101) + buf_set_byte(b, 4096 + 16, 114) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 99) + buf_set_byte(b, 4096 + 19, 111) + buf_set_byte(b, 4096 + 20, 114) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 32) + buf_set_byte(b, 4096 + 23, 98) + buf_set_byte(b, 4096 + 24, 121) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 115) + buf_set_byte(b, 4096 + 28, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g4(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 115) + buf_set_byte(b, 2560 + 25, 121) + buf_set_byte(b, 2560 + 26, 109) + buf_set_byte(b, 2560 + 27, 98) + buf_set_byte(b, 2560 + 28, 111) + buf_set_byte(b, 2560 + 29, 108) + buf_set_byte(b, 2560 + 30, 45) + buf_set_byte(b, 2560 + 31, 115) + buf_set_byte(b, 2560 + 32, 116) + buf_set_byte(b, 2560 + 33, 111) + buf_set_byte(b, 2560 + 34, 114) + buf_set_byte(b, 2560 + 35, 101) + buf_set_byte(b, 2560 + 36, 47) + buf_set_byte(b, 2560 + 37, 103) + buf_set_byte(b, 2560 + 38, 115) + buf_set_byte(b, 2560 + 39, 95) + buf_set_byte(b, 2560 + 40, 115) + buf_set_byte(b, 2560 + 41, 121) + buf_set_byte(b, 2560 + 42, 109) + buf_set_byte(b, 2560 + 43, 98) + buf_set_byte(b, 2560 + 44, 111) + buf_set_byte(b, 2560 + 45, 108) + buf_set_byte(b, 2560 + 46, 95) + buf_set_byte(b, 2560 + 47, 113) + buf_set_byte(b, 2560 + 48, 117) + buf_set_byte(b, 2560 + 49, 101) + buf_set_byte(b, 2560 + 50, 114) + buf_set_byte(b, 2560 + 51, 121) + buf_set_byte(b, 2560 + 52, 95) + buf_set_byte(b, 2560 + 53, 99) + buf_set_byte(b, 2560 + 54, 111) + buf_set_byte(b, 2560 + 55, 114) + buf_set_byte(b, 2560 + 56, 101) + buf_set_byte(b, 2560 + 57, 46) + buf_set_byte(b, 2560 + 58, 101) + buf_set_byte(b, 2560 + 59, 108) + buf_set_byte(b, 2560 + 60, 102) + buf_set_byte(b, 2560 + 61, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l4(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 115) + buf_set_byte(b, 4096 + 8, 121) + buf_set_byte(b, 4096 + 9, 109) + buf_set_byte(b, 4096 + 10, 98) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 108) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 113) + buf_set_byte(b, 4096 + 15, 117) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 121) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 99) + buf_set_byte(b, 4096 + 21, 111) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 32) + buf_set_byte(b, 4096 + 25, 98) + buf_set_byte(b, 4096 + 26, 121) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 115) + buf_set_byte(b, 4096 + 30, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g5(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 115) + buf_set_byte(b, 2560 + 25, 121) + buf_set_byte(b, 2560 + 26, 109) + buf_set_byte(b, 2560 + 27, 98) + buf_set_byte(b, 2560 + 28, 111) + buf_set_byte(b, 2560 + 29, 108) + buf_set_byte(b, 2560 + 30, 45) + buf_set_byte(b, 2560 + 31, 115) + buf_set_byte(b, 2560 + 32, 116) + buf_set_byte(b, 2560 + 33, 111) + buf_set_byte(b, 2560 + 34, 114) + buf_set_byte(b, 2560 + 35, 101) + buf_set_byte(b, 2560 + 36, 47) + buf_set_byte(b, 2560 + 37, 103) + buf_set_byte(b, 2560 + 38, 115) + buf_set_byte(b, 2560 + 39, 95) + buf_set_byte(b, 2560 + 40, 115) + buf_set_byte(b, 2560 + 41, 121) + buf_set_byte(b, 2560 + 42, 109) + buf_set_byte(b, 2560 + 43, 98) + buf_set_byte(b, 2560 + 44, 111) + buf_set_byte(b, 2560 + 45, 108) + buf_set_byte(b, 2560 + 46, 95) + buf_set_byte(b, 2560 + 47, 112) + buf_set_byte(b, 2560 + 48, 97) + buf_set_byte(b, 2560 + 49, 116) + buf_set_byte(b, 2560 + 50, 99) + buf_set_byte(b, 2560 + 51, 104) + buf_set_byte(b, 2560 + 52, 95) + buf_set_byte(b, 2560 + 53, 99) + buf_set_byte(b, 2560 + 54, 111) + buf_set_byte(b, 2560 + 55, 114) + buf_set_byte(b, 2560 + 56, 101) + buf_set_byte(b, 2560 + 57, 46) + buf_set_byte(b, 2560 + 58, 101) + buf_set_byte(b, 2560 + 59, 108) + buf_set_byte(b, 2560 + 60, 102) + buf_set_byte(b, 2560 + 61, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l5(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 115) + buf_set_byte(b, 4096 + 8, 121) + buf_set_byte(b, 4096 + 9, 109) + buf_set_byte(b, 4096 + 10, 98) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 108) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 112) + buf_set_byte(b, 4096 + 15, 97) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 99) + buf_set_byte(b, 4096 + 18, 104) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 99) + buf_set_byte(b, 4096 + 21, 111) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 32) + buf_set_byte(b, 4096 + 25, 98) + buf_set_byte(b, 4096 + 26, 121) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 115) + buf_set_byte(b, 4096 + 30, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g6(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 99) + buf_set_byte(b, 2560 + 25, 97) + buf_set_byte(b, 2560 + 26, 112) + buf_set_byte(b, 2560 + 27, 97) + buf_set_byte(b, 2560 + 28, 98) + buf_set_byte(b, 2560 + 29, 105) + buf_set_byte(b, 2560 + 30, 108) + buf_set_byte(b, 2560 + 31, 105) + buf_set_byte(b, 2560 + 32, 116) + buf_set_byte(b, 2560 + 33, 121) + buf_set_byte(b, 2560 + 34, 45) + buf_set_byte(b, 2560 + 35, 114) + buf_set_byte(b, 2560 + 36, 117) + buf_set_byte(b, 2560 + 37, 110) + buf_set_byte(b, 2560 + 38, 116) + buf_set_byte(b, 2560 + 39, 105) + buf_set_byte(b, 2560 + 40, 109) + buf_set_byte(b, 2560 + 41, 101) + buf_set_byte(b, 2560 + 42, 47) + buf_set_byte(b, 2560 + 43, 103) + buf_set_byte(b, 2560 + 44, 115) + buf_set_byte(b, 2560 + 45, 95) + buf_set_byte(b, 2560 + 46, 99) + buf_set_byte(b, 2560 + 47, 97) + buf_set_byte(b, 2560 + 48, 112) + buf_set_byte(b, 2560 + 49, 95) + buf_set_byte(b, 2560 + 50, 101) + buf_set_byte(b, 2560 + 51, 102) + buf_set_byte(b, 2560 + 52, 102) + buf_set_byte(b, 2560 + 53, 101) + buf_set_byte(b, 2560 + 54, 99) + buf_set_byte(b, 2560 + 55, 116) + buf_set_byte(b, 2560 + 56, 95) + buf_set_byte(b, 2560 + 57, 103) + buf_set_byte(b, 2560 + 58, 97) + buf_set_byte(b, 2560 + 59, 116) + buf_set_byte(b, 2560 + 60, 101) + buf_set_byte(b, 2560 + 61, 46) + buf_set_byte(b, 2560 + 62, 101) + buf_set_byte(b, 2560 + 63, 108) + buf_set_byte(b, 2560 + 64, 102) + buf_set_byte(b, 2560 + 65, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l6(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 97) + buf_set_byte(b, 4096 + 9, 112) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 102) + buf_set_byte(b, 4096 + 13, 102) + buf_set_byte(b, 4096 + 14, 101) + buf_set_byte(b, 4096 + 15, 99) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 103) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 116) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 32) + buf_set_byte(b, 4096 + 23, 98) + buf_set_byte(b, 4096 + 24, 121) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 115) + buf_set_byte(b, 4096 + 28, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g7(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 110) + buf_set_byte(b, 2560 + 25, 97) + buf_set_byte(b, 2560 + 26, 116) + buf_set_byte(b, 2560 + 27, 105) + buf_set_byte(b, 2560 + 28, 118) + buf_set_byte(b, 2560 + 29, 101) + buf_set_byte(b, 2560 + 30, 45) + buf_set_byte(b, 2560 + 31, 97) + buf_set_byte(b, 2560 + 32, 117) + buf_set_byte(b, 2560 + 33, 116) + buf_set_byte(b, 2560 + 34, 104) + buf_set_byte(b, 2560 + 35, 111) + buf_set_byte(b, 2560 + 36, 114) + buf_set_byte(b, 2560 + 37, 105) + buf_set_byte(b, 2560 + 38, 110) + buf_set_byte(b, 2560 + 39, 103) + buf_set_byte(b, 2560 + 40, 45) + buf_set_byte(b, 2560 + 41, 107) + buf_set_byte(b, 2560 + 42, 101) + buf_set_byte(b, 2560 + 43, 114) + buf_set_byte(b, 2560 + 44, 110) + buf_set_byte(b, 2560 + 45, 101) + buf_set_byte(b, 2560 + 46, 108) + buf_set_byte(b, 2560 + 47, 45) + buf_set_byte(b, 2560 + 48, 118) + buf_set_byte(b, 2560 + 49, 50) + buf_set_byte(b, 2560 + 50, 47) + buf_set_byte(b, 2560 + 51, 103) + buf_set_byte(b, 2560 + 52, 115) + buf_set_byte(b, 2560 + 53, 95) + buf_set_byte(b, 2560 + 54, 110) + buf_set_byte(b, 2560 + 55, 97) + buf_set_byte(b, 2560 + 56, 116) + buf_set_byte(b, 2560 + 57, 105) + buf_set_byte(b, 2560 + 58, 118) + buf_set_byte(b, 2560 + 59, 101) + buf_set_byte(b, 2560 + 60, 95) + buf_set_byte(b, 2560 + 61, 97) + buf_set_byte(b, 2560 + 62, 117) + buf_set_byte(b, 2560 + 63, 116) + buf_set_byte(b, 2560 + 64, 104) + buf_set_byte(b, 2560 + 65, 111) + buf_set_byte(b, 2560 + 66, 114) + buf_set_byte(b, 2560 + 67, 105) + buf_set_byte(b, 2560 + 68, 110) + buf_set_byte(b, 2560 + 69, 103) + buf_set_byte(b, 2560 + 70, 95) + buf_set_byte(b, 2560 + 71, 99) + buf_set_byte(b, 2560 + 72, 111) + buf_set_byte(b, 2560 + 73, 114) + buf_set_byte(b, 2560 + 74, 101) + buf_set_byte(b, 2560 + 75, 46) + buf_set_byte(b, 2560 + 76, 101) + buf_set_byte(b, 2560 + 77, 108) + buf_set_byte(b, 2560 + 78, 102) + buf_set_byte(b, 2560 + 79, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l7(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 110) + buf_set_byte(b, 4096 + 8, 97) + buf_set_byte(b, 4096 + 9, 116) + buf_set_byte(b, 4096 + 10, 105) + buf_set_byte(b, 4096 + 11, 118) + buf_set_byte(b, 4096 + 12, 101) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 97) + buf_set_byte(b, 4096 + 15, 117) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 104) + buf_set_byte(b, 4096 + 18, 111) + buf_set_byte(b, 4096 + 19, 114) + buf_set_byte(b, 4096 + 20, 105) + buf_set_byte(b, 4096 + 21, 110) + buf_set_byte(b, 4096 + 22, 103) + buf_set_byte(b, 4096 + 23, 95) + buf_set_byte(b, 4096 + 24, 99) + buf_set_byte(b, 4096 + 25, 111) + buf_set_byte(b, 4096 + 26, 114) + buf_set_byte(b, 4096 + 27, 101) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 98) + buf_set_byte(b, 4096 + 30, 121) + buf_set_byte(b, 4096 + 31, 116) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 115) + buf_set_byte(b, 4096 + 34, 61) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_g8(b:int) -> int =
  let z = buf_set_byte(b, 2560 + 0, 47) + buf_set_byte(b, 2560 + 1, 115) + buf_set_byte(b, 2560 + 2, 101) + buf_set_byte(b, 2560 + 3, 108) + buf_set_byte(b, 2560 + 4, 102) + buf_set_byte(b, 2560 + 5, 104) + buf_set_byte(b, 2560 + 6, 111) + buf_set_byte(b, 2560 + 7, 115) + buf_set_byte(b, 2560 + 8, 116) + buf_set_byte(b, 2560 + 9, 45) + buf_set_byte(b, 2560 + 10, 112) + buf_set_byte(b, 2560 + 11, 117) + buf_set_byte(b, 2560 + 12, 114) + buf_set_byte(b, 2560 + 13, 101) + buf_set_byte(b, 2560 + 14, 45) + buf_set_byte(b, 2560 + 15, 103) + buf_set_byte(b, 2560 + 16, 115) + buf_set_byte(b, 2560 + 17, 47) + buf_set_byte(b, 2560 + 18, 103) + buf_set_byte(b, 2560 + 19, 97) + buf_set_byte(b, 2560 + 20, 116) + buf_set_byte(b, 2560 + 21, 101) + buf_set_byte(b, 2560 + 22, 115) + buf_set_byte(b, 2560 + 23, 47) + buf_set_byte(b, 2560 + 24, 110) + buf_set_byte(b, 2560 + 25, 97) + buf_set_byte(b, 2560 + 26, 116) + buf_set_byte(b, 2560 + 27, 105) + buf_set_byte(b, 2560 + 28, 118) + buf_set_byte(b, 2560 + 29, 101) + buf_set_byte(b, 2560 + 30, 45) + buf_set_byte(b, 2560 + 31, 97) + buf_set_byte(b, 2560 + 32, 117) + buf_set_byte(b, 2560 + 33, 116) + buf_set_byte(b, 2560 + 34, 104) + buf_set_byte(b, 2560 + 35, 111) + buf_set_byte(b, 2560 + 36, 114) + buf_set_byte(b, 2560 + 37, 105) + buf_set_byte(b, 2560 + 38, 110) + buf_set_byte(b, 2560 + 39, 103) + buf_set_byte(b, 2560 + 40, 45) + buf_set_byte(b, 2560 + 41, 107) + buf_set_byte(b, 2560 + 42, 101) + buf_set_byte(b, 2560 + 43, 114) + buf_set_byte(b, 2560 + 44, 110) + buf_set_byte(b, 2560 + 45, 101) + buf_set_byte(b, 2560 + 46, 108) + buf_set_byte(b, 2560 + 47, 45) + buf_set_byte(b, 2560 + 48, 118) + buf_set_byte(b, 2560 + 49, 50) + buf_set_byte(b, 2560 + 50, 47) + buf_set_byte(b, 2560 + 51, 103) + buf_set_byte(b, 2560 + 52, 115) + buf_set_byte(b, 2560 + 53, 95) + buf_set_byte(b, 2560 + 54, 110) + buf_set_byte(b, 2560 + 55, 97) + buf_set_byte(b, 2560 + 56, 116) + buf_set_byte(b, 2560 + 57, 105) + buf_set_byte(b, 2560 + 58, 118) + buf_set_byte(b, 2560 + 59, 101) + buf_set_byte(b, 2560 + 60, 95) + buf_set_byte(b, 2560 + 61, 119) + buf_set_byte(b, 2560 + 62, 112) + buf_set_byte(b, 2560 + 63, 95) + buf_set_byte(b, 2560 + 64, 114) + buf_set_byte(b, 2560 + 65, 101) + buf_set_byte(b, 2560 + 66, 112) + buf_set_byte(b, 2560 + 67, 97) + buf_set_byte(b, 2560 + 68, 105) + buf_set_byte(b, 2560 + 69, 114) + buf_set_byte(b, 2560 + 70, 95) + buf_set_byte(b, 2560 + 71, 99) + buf_set_byte(b, 2560 + 72, 111) + buf_set_byte(b, 2560 + 73, 114) + buf_set_byte(b, 2560 + 74, 101) + buf_set_byte(b, 2560 + 75, 46) + buf_set_byte(b, 2560 + 76, 101) + buf_set_byte(b, 2560 + 77, 108) + buf_set_byte(b, 2560 + 78, 102) + buf_set_byte(b, 2560 + 79, 0) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_v7_l8(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 91) + buf_set_byte(b, 4096 + 1, 80) + buf_set_byte(b, 4096 + 2, 65) + buf_set_byte(b, 4096 + 3, 83) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 93) + buf_set_byte(b, 4096 + 6, 32) + buf_set_byte(b, 4096 + 7, 110) + buf_set_byte(b, 4096 + 8, 97) + buf_set_byte(b, 4096 + 9, 116) + buf_set_byte(b, 4096 + 10, 105) + buf_set_byte(b, 4096 + 11, 118) + buf_set_byte(b, 4096 + 12, 101) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 119) + buf_set_byte(b, 4096 + 15, 112) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 101) + buf_set_byte(b, 4096 + 19, 112) + buf_set_byte(b, 4096 + 20, 97) + buf_set_byte(b, 4096 + 21, 105) + buf_set_byte(b, 4096 + 22, 114) + buf_set_byte(b, 4096 + 23, 95) + buf_set_byte(b, 4096 + 24, 99) + buf_set_byte(b, 4096 + 25, 111) + buf_set_byte(b, 4096 + 26, 114) + buf_set_byte(b, 4096 + 27, 101) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 98) + buf_set_byte(b, 4096 + 30, 121) + buf_set_byte(b, 4096 + 31, 116) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 115) + buf_set_byte(b, 4096 + 34, 61) in
  z != 999999999 ? b : b;


effect(mmap)
fn append_rel_step(b:int, i:int) -> int =
  let base = rd64(b, 144) in
  let c = buf_byte(b, 2560 + i) in
  buf_set_byte(b, 2048 + base + i, c) != 999999999 ? b : b;

effect(mmap)
fn build_full_path(b:int, rel_len:int) -> int =
  let rlen = rd64(b, 136) in
  let z0 = wr64(b, 144, rlen) in
  let b1 = z0 != 999999999 ? iterate(append_rel_step, rel_len, b) : b in
  let z1 = buf_set_byte(b1, 2048 + rlen + rel_len, 0) + wr64(b1, 104, rlen + rel_len) in
  z1 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close)
fn check_manifest_rel(b:int, bx:int, rel_len:int) -> int =
  let b1 = build_full_path(bx, rel_len) in
  let plen = rd64(b1, 104) in
  let z1 = wr64(b1, 48, 0) in
  let b2 = z1 != 999999999 ? iterate(find_dir_step, plen, b1) : b1 in
  let dlen = rd64(b2, 48) in
  let b3 = iterate(copy_dir_step, dlen, b2) in
  let fd = sys_openat(0 - 100, b3 + 2048, 655360, 0) in
  fd < 0 ? 10 :
  (let zr = wr64(b3, 0, 0) + wr64(b3, 8, 0) + wr64(b3, 16, fd) + wr64(b3, 24, 65536) + wr64(b3, 32, 65535) in
   let b4 = zr != 999999999 ? iterate(read_step, 128, b3) : b3 in
   let cl = sys_close(fd) in
   let mlen = cl >= (0 - 1000000) ? rd64(b4, 0) : 0 in
   let z2 = wr64(b4, 40, mlen) + wr64(b4, 56, 0) + wr64(b4, 64, 0) + wr64(b4, 72, 0) in
   let b5 = z2 != 999999999 ? iterate(line_step, 256, b4) : b4 in
   (rd64(b5, 64) != 0 || rd64(b5, 56) == 0) ? 20 : 0);

effect(mmap, openat, read, close, write)
fn print_gate_line(b:int, bx:int, rel_len:int, bl:int, lbl_len:int) -> int =
  let b1 = build_full_path(bx, rel_len) in
  let fd = sys_openat(0 - 100, b1 + 2048, 655360, 0) in
  fd < 0 ? (0 - 1) :
  (let zr = wr64(b1, 0, 0) + wr64(b1, 8, 0) + wr64(b1, 16, fd) + wr64(b1, 24, 131072) + wr64(b1, 32, 262144) in
   let b2 = zr != 999999999 ? iterate(read_step, 256, b1) : b1 in
   let cl = sys_close(fd) in
   let fsz = cl >= (0 - 1000000) ? rd64(b2, 0) : 0 in
   let w0 = sys_write(1, b2 + 4096, lbl_len) in
   let b3 = w0 >= (0 - 1000000) ? write_u64(b2, fsz) : b2 in
   let z1 = buf_set_byte(b3, 4290, 10) in
   let w1 = z1 != 999999999 ? sys_write(1, b3 + 4290, 1) : 0 in
   w1 >= (0 - 1000000) ? 0 : (0 - 1));

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let argc = cli_argc() in
  argc != 3 ?
    (let bm = w_v7_usage(b) in let w = sys_write(2, bm + 4096, 15) in sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
  (arg1_eq_vp(b) != 1 ?
    (let bm = w_v7_unk(b) in let w0 = sys_write(2, bm + 4096, 16) in
     let zc = w0 >= (0 - 1000000) ? (wr64(bm, 88, 0) + wr64(bm, 104, 0) + wr64(bm, 144, 1)) : 0 in
     let ba = zc != 999999999 ? iterate(copy_arg1_step_v7, 128, bm) : bm in
     let alen = rd64(ba, 104) in
     let zsp = buf_set_byte(ba, 4291, 32) + buf_set_byte(ba, 4290, 10) in
     let w1 = zsp != 999999999 ? sys_write(2, ba + 4291, 1) : 0 in
     let w2 = w1 >= (0 - 1000000) ? sys_write(2, ba + 2048, alen) : 0 in
     let w3 = w2 >= (0 - 1000000) ? sys_write(2, ba + 4290, 1) : 0 in
     sys_exit(w3 >= (0 - 1000000) ? 2 : 2)) :
   (let z0 = wr64(b, 88, 0) + wr64(b, 104, 0) + wr64(b, 144, 2) in
    let b1 = z0 != 999999999 ? iterate(copy_arg_n_step, 500, b) : b in
    let rlen = rd64(b1, 104) in
    let b2 = wr64(b1, 136, rlen) != 999999999 ? b1 : b1 in
    let rc0 = check_manifest_rel(b2, w_v7_d0(b2), 44) in
    let rc1 = rc0 != 0 ? rc0 : check_manifest_rel(b2, w_v7_d1(b2), 43) in
    let rc2 = rc1 != 0 ? rc1 : check_manifest_rel(b2, w_v7_d2(b2), 47) in
    let rc3 = rc2 != 0 ? rc2 : check_manifest_rel(b2, w_v7_d3(b2), 53) in
    let rc  = rc3 != 0 ? rc3 : check_manifest_rel(b2, w_v7_d4(b2), 61) in
    rc != 0 ?
      (rc == 10 ?
        (let bm = w_v7_open(b2) in let w0 = sys_write(2, bm + 4096, 19) in
         let bl = w_v7_l0(b2) in let w1 = w0 >= (0 - 1000000) ? sys_write(2, bl + 4096 + 6, 20) : 0 in
         let zn = buf_set_byte(bl, 4290, 10) in let w2 = (w1 >= (0 - 1000000) && zn != 999999999) ? sys_write(2, bl + 4290, 1) : 0 in
         sys_exit(w2 >= (0 - 1000000) ? 10 : 10)) :
        (let bm = w_v7_open(b2) in let w = sys_write(2, bm + 4096, 20) in sys_exit(w >= (0 - 1000000) ? rc : rc))) :
      ((let bs = print_gate_line(b2, w_v7_g0(b), 62, w_v7_l0(b), 33) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g1(b), 63, w_v7_l1(b), 35) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g2(b), 54, w_v7_l2(b), 28) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g3(b), 55, w_v7_l3(b), 29) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g4(b), 61, w_v7_l4(b), 31) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g5(b), 61, w_v7_l5(b), 31) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g6(b), 65, w_v7_l6(b), 29) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g7(b), 79, w_v7_l7(b), 35) in bs >= 0 ? ((let bs = print_gate_line(b2, w_v7_g8(b), 79, w_v7_l8(b), 35) in bs >= 0 ? (let bm = w_v7_footer(b2) in let w = sys_write(1, bm + 4096, 113) in sys_exit(w >= (0 - 1000000) ? 0 : 0)) : 10)) : 10)) : 10)) : 10)) : 10)) : 10)) : 10)) : 10)) : 10))));
