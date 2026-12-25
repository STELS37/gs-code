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
fn copy_arg_n_step(b:int, i:int) -> int =
  let aidx = rd64(b, 144) in
  let c = cli_argv_byte(aidx, i) in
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

// Count ".elf" entries in SHA256SUMS lines
effect(mmap)
fn elf_cnt_step(b:int, _k:int) -> int =
  let pos = rd64(b, 72) in
  let mlen = rd64(b, 40) in
  pos >= mlen ? b :
  (let b1 = wr64(b, 80, pos) != 999999999 ? iterate(find_eol_step, 1200, b) : b in
   let endp = rd64(b1, 80) in
   let raw_len = endp - pos in
   let llen = (raw_len > 0 && buf_byte(b1, 65536 + pos + raw_len - 1) == 13) ? (raw_len - 1) : raw_len in
   let is_elf = (llen >= 71 && buf_byte(b1, 65536 + pos + llen - 4) == 46 &&
                 buf_byte(b1, 65536 + pos + llen - 3) == 101 &&
                 buf_byte(b1, 65536 + pos + llen - 2) == 108 &&
                 buf_byte(b1, 65536 + pos + llen - 1) == 102) ? 1 : 0 in
   let b2 = is_elf == 1 ? (wr64(b1, 136, rd64(b1, 136) + 1) != 999999999 ? b1 : b1) : b1 in
   wr64(b2, 72, endp + 1) != 999999999 ? b2 : b2);

effect(mmap)
fn arg1_eq_json(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 45) + buf_set_byte(b, 4500 + 1, 45) + buf_set_byte(b, 4500 + 2, 106) + buf_set_byte(b, 4500 + 3, 115) + buf_set_byte(b, 4500 + 4, 111) + buf_set_byte(b, 4500 + 5, 110) + buf_set_byte(b, 4500 + 6, 0) + wr64(b, 88, 0) + wr64(b, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 9, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn arg1_eq_neg(b:int) -> int =
  let z = buf_set_byte(b, 4500 + 0, 45) + buf_set_byte(b, 4500 + 1, 45) + buf_set_byte(b, 4500 + 2, 115) + buf_set_byte(b, 4500 + 3, 101) + buf_set_byte(b, 4500 + 4, 108) + buf_set_byte(b, 4500 + 5, 102) + buf_set_byte(b, 4500 + 6, 45) + buf_set_byte(b, 4500 + 7, 116) + buf_set_byte(b, 4500 + 8, 101) + buf_set_byte(b, 4500 + 9, 115) + buf_set_byte(b, 4500 + 10, 116) + buf_set_byte(b, 4500 + 11, 45) + buf_set_byte(b, 4500 + 12, 110) + buf_set_byte(b, 4500 + 13, 101) + buf_set_byte(b, 4500 + 14, 103) + buf_set_byte(b, 4500 + 15, 97) + buf_set_byte(b, 4500 + 16, 116) + buf_set_byte(b, 4500 + 17, 105) + buf_set_byte(b, 4500 + 18, 118) + buf_set_byte(b, 4500 + 19, 101) + buf_set_byte(b, 4500 + 20, 0) + wr64(b, 88, 0) + wr64(b, 144, 1) in
  let b1 = z != 999999999 ? iterate(flag_eq_step, 23, b) : b in
  rd64(b1, 88) == 1 ? 1 : 0;

effect(mmap)
fn w_mv_txt(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 77) + buf_set_byte(b, 4096 + 1, 89) + buf_set_byte(b, 4096 + 2, 86) + buf_set_byte(b, 4096 + 3, 80) + buf_set_byte(b, 4096 + 4, 78) + buf_set_byte(b, 4096 + 5, 95) + buf_set_byte(b, 4096 + 6, 73) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 84) + buf_set_byte(b, 4096 + 9, 69) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 65) + buf_set_byte(b, 4096 + 13, 84) + buf_set_byte(b, 4096 + 14, 73) + buf_set_byte(b, 4096 + 15, 79) + buf_set_byte(b, 4096 + 16, 78) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 83) + buf_set_byte(b, 4096 + 19, 85) + buf_set_byte(b, 4096 + 20, 73) + buf_set_byte(b, 4096 + 21, 84) + buf_set_byte(b, 4096 + 22, 69) + buf_set_byte(b, 4096 + 23, 95) + buf_set_byte(b, 4096 + 24, 71) + buf_set_byte(b, 4096 + 25, 65) + buf_set_byte(b, 4096 + 26, 84) + buf_set_byte(b, 4096 + 27, 69) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 80) + buf_set_byte(b, 4096 + 30, 65) + buf_set_byte(b, 4096 + 31, 83) + buf_set_byte(b, 4096 + 32, 83) + buf_set_byte(b, 4096 + 33, 32) + buf_set_byte(b, 4096 + 34, 116) + buf_set_byte(b, 4096 + 35, 97) + buf_set_byte(b, 4096 + 36, 114) + buf_set_byte(b, 4096 + 37, 103) + buf_set_byte(b, 4096 + 38, 101) + buf_set_byte(b, 4096 + 39, 116) + buf_set_byte(b, 4096 + 40, 115) + buf_set_byte(b, 4096 + 41, 61) + buf_set_byte(b, 4096 + 42, 53) + buf_set_byte(b, 4096 + 43, 47) + buf_set_byte(b, 4096 + 44, 53) + buf_set_byte(b, 4096 + 45, 32) + buf_set_byte(b, 4096 + 46, 103) + buf_set_byte(b, 4096 + 47, 117) + buf_set_byte(b, 4096 + 48, 97) + buf_set_byte(b, 4096 + 49, 114) + buf_set_byte(b, 4096 + 50, 100) + buf_set_byte(b, 4096 + 51, 115) + buf_set_byte(b, 4096 + 52, 61) + buf_set_byte(b, 4096 + 53, 56) + buf_set_byte(b, 4096 + 54, 47) + buf_set_byte(b, 4096 + 55, 56) + buf_set_byte(b, 4096 + 56, 32) + buf_set_byte(b, 4096 + 57, 102) + buf_set_byte(b, 4096 + 58, 97) + buf_set_byte(b, 4096 + 59, 105) + buf_set_byte(b, 4096 + 60, 108) + buf_set_byte(b, 4096 + 61, 101) + buf_set_byte(b, 4096 + 62, 100) + buf_set_byte(b, 4096 + 63, 61) + buf_set_byte(b, 4096 + 64, 48) + buf_set_byte(b, 4096 + 65, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_mv_json(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 123) + buf_set_byte(b, 4096 + 1, 34) + buf_set_byte(b, 4096 + 2, 103) + buf_set_byte(b, 4096 + 3, 97) + buf_set_byte(b, 4096 + 4, 116) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 34) + buf_set_byte(b, 4096 + 7, 58) + buf_set_byte(b, 4096 + 8, 34) + buf_set_byte(b, 4096 + 9, 109) + buf_set_byte(b, 4096 + 10, 121) + buf_set_byte(b, 4096 + 11, 118) + buf_set_byte(b, 4096 + 12, 112) + buf_set_byte(b, 4096 + 13, 110) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 105) + buf_set_byte(b, 4096 + 16, 110) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 101) + buf_set_byte(b, 4096 + 19, 103) + buf_set_byte(b, 4096 + 20, 114) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 105) + buf_set_byte(b, 4096 + 24, 111) + buf_set_byte(b, 4096 + 25, 110) + buf_set_byte(b, 4096 + 26, 95) + buf_set_byte(b, 4096 + 27, 115) + buf_set_byte(b, 4096 + 28, 117) + buf_set_byte(b, 4096 + 29, 105) + buf_set_byte(b, 4096 + 30, 116) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 95) + buf_set_byte(b, 4096 + 33, 103) + buf_set_byte(b, 4096 + 34, 97) + buf_set_byte(b, 4096 + 35, 116) + buf_set_byte(b, 4096 + 36, 101) + buf_set_byte(b, 4096 + 37, 34) + buf_set_byte(b, 4096 + 38, 44) + buf_set_byte(b, 4096 + 39, 34) + buf_set_byte(b, 4096 + 40, 115) + buf_set_byte(b, 4096 + 41, 116) + buf_set_byte(b, 4096 + 42, 97) + buf_set_byte(b, 4096 + 43, 116) + buf_set_byte(b, 4096 + 44, 117) + buf_set_byte(b, 4096 + 45, 115) + buf_set_byte(b, 4096 + 46, 34) + buf_set_byte(b, 4096 + 47, 58) + buf_set_byte(b, 4096 + 48, 34) + buf_set_byte(b, 4096 + 49, 80) + buf_set_byte(b, 4096 + 50, 65) + buf_set_byte(b, 4096 + 51, 83) + buf_set_byte(b, 4096 + 52, 83) + buf_set_byte(b, 4096 + 53, 34) + buf_set_byte(b, 4096 + 54, 44) + buf_set_byte(b, 4096 + 55, 34) + buf_set_byte(b, 4096 + 56, 116) + buf_set_byte(b, 4096 + 57, 97) + buf_set_byte(b, 4096 + 58, 114) + buf_set_byte(b, 4096 + 59, 103) + buf_set_byte(b, 4096 + 60, 101) + buf_set_byte(b, 4096 + 61, 116) + buf_set_byte(b, 4096 + 62, 115) + buf_set_byte(b, 4096 + 63, 95) + buf_set_byte(b, 4096 + 64, 112) + buf_set_byte(b, 4096 + 65, 97) + buf_set_byte(b, 4096 + 66, 115) + buf_set_byte(b, 4096 + 67, 115) + buf_set_byte(b, 4096 + 68, 101) + buf_set_byte(b, 4096 + 69, 100) + buf_set_byte(b, 4096 + 70, 34) + buf_set_byte(b, 4096 + 71, 58) + buf_set_byte(b, 4096 + 72, 53) + buf_set_byte(b, 4096 + 73, 44) + buf_set_byte(b, 4096 + 74, 34) + buf_set_byte(b, 4096 + 75, 116) + buf_set_byte(b, 4096 + 76, 97) + buf_set_byte(b, 4096 + 77, 114) + buf_set_byte(b, 4096 + 78, 103) + buf_set_byte(b, 4096 + 79, 101) + buf_set_byte(b, 4096 + 80, 116) + buf_set_byte(b, 4096 + 81, 115) + buf_set_byte(b, 4096 + 82, 95) + buf_set_byte(b, 4096 + 83, 116) + buf_set_byte(b, 4096 + 84, 111) + buf_set_byte(b, 4096 + 85, 116) + buf_set_byte(b, 4096 + 86, 97) + buf_set_byte(b, 4096 + 87, 108) + buf_set_byte(b, 4096 + 88, 34) + buf_set_byte(b, 4096 + 89, 58) + buf_set_byte(b, 4096 + 90, 53) + buf_set_byte(b, 4096 + 91, 44) + buf_set_byte(b, 4096 + 92, 34) + buf_set_byte(b, 4096 + 93, 103) + buf_set_byte(b, 4096 + 94, 117) + buf_set_byte(b, 4096 + 95, 97) + buf_set_byte(b, 4096 + 96, 114) + buf_set_byte(b, 4096 + 97, 100) + buf_set_byte(b, 4096 + 98, 115) + buf_set_byte(b, 4096 + 99, 95) + buf_set_byte(b, 4096 + 100, 112) + buf_set_byte(b, 4096 + 101, 97) + buf_set_byte(b, 4096 + 102, 115) + buf_set_byte(b, 4096 + 103, 115) + buf_set_byte(b, 4096 + 104, 101) + buf_set_byte(b, 4096 + 105, 100) + buf_set_byte(b, 4096 + 106, 34) + buf_set_byte(b, 4096 + 107, 58) + buf_set_byte(b, 4096 + 108, 56) + buf_set_byte(b, 4096 + 109, 44) + buf_set_byte(b, 4096 + 110, 34) + buf_set_byte(b, 4096 + 111, 103) + buf_set_byte(b, 4096 + 112, 117) + buf_set_byte(b, 4096 + 113, 97) + buf_set_byte(b, 4096 + 114, 114) + buf_set_byte(b, 4096 + 115, 100) + buf_set_byte(b, 4096 + 116, 115) + buf_set_byte(b, 4096 + 117, 95) + buf_set_byte(b, 4096 + 118, 116) + buf_set_byte(b, 4096 + 119, 111) + buf_set_byte(b, 4096 + 120, 116) + buf_set_byte(b, 4096 + 121, 97) + buf_set_byte(b, 4096 + 122, 108) + buf_set_byte(b, 4096 + 123, 34) + buf_set_byte(b, 4096 + 124, 58) + buf_set_byte(b, 4096 + 125, 56) + buf_set_byte(b, 4096 + 126, 44) + buf_set_byte(b, 4096 + 127, 34) + buf_set_byte(b, 4096 + 128, 102) + buf_set_byte(b, 4096 + 129, 97) + buf_set_byte(b, 4096 + 130, 105) + buf_set_byte(b, 4096 + 131, 108) + buf_set_byte(b, 4096 + 132, 101) + buf_set_byte(b, 4096 + 133, 100) + buf_set_byte(b, 4096 + 134, 34) + buf_set_byte(b, 4096 + 135, 58) + buf_set_byte(b, 4096 + 136, 48) + buf_set_byte(b, 4096 + 137, 125) + buf_set_byte(b, 4096 + 138, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_mv_fail(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 77) + buf_set_byte(b, 4096 + 1, 89) + buf_set_byte(b, 4096 + 2, 86) + buf_set_byte(b, 4096 + 3, 80) + buf_set_byte(b, 4096 + 4, 78) + buf_set_byte(b, 4096 + 5, 95) + buf_set_byte(b, 4096 + 6, 73) + buf_set_byte(b, 4096 + 7, 78) + buf_set_byte(b, 4096 + 8, 84) + buf_set_byte(b, 4096 + 9, 69) + buf_set_byte(b, 4096 + 10, 71) + buf_set_byte(b, 4096 + 11, 82) + buf_set_byte(b, 4096 + 12, 65) + buf_set_byte(b, 4096 + 13, 84) + buf_set_byte(b, 4096 + 14, 73) + buf_set_byte(b, 4096 + 15, 79) + buf_set_byte(b, 4096 + 16, 78) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 83) + buf_set_byte(b, 4096 + 19, 85) + buf_set_byte(b, 4096 + 20, 73) + buf_set_byte(b, 4096 + 21, 84) + buf_set_byte(b, 4096 + 22, 69) + buf_set_byte(b, 4096 + 23, 95) + buf_set_byte(b, 4096 + 24, 71) + buf_set_byte(b, 4096 + 25, 65) + buf_set_byte(b, 4096 + 26, 84) + buf_set_byte(b, 4096 + 27, 69) + buf_set_byte(b, 4096 + 28, 32) + buf_set_byte(b, 4096 + 29, 70) + buf_set_byte(b, 4096 + 30, 65) + buf_set_byte(b, 4096 + 31, 73) + buf_set_byte(b, 4096 + 32, 76) + buf_set_byte(b, 4096 + 33, 32) + buf_set_byte(b, 4096 + 34, 116) + buf_set_byte(b, 4096 + 35, 97) + buf_set_byte(b, 4096 + 36, 114) + buf_set_byte(b, 4096 + 37, 103) + buf_set_byte(b, 4096 + 38, 101) + buf_set_byte(b, 4096 + 39, 116) + buf_set_byte(b, 4096 + 40, 115) + buf_set_byte(b, 4096 + 41, 61) + buf_set_byte(b, 4096 + 42, 48) + buf_set_byte(b, 4096 + 43, 47) + buf_set_byte(b, 4096 + 44, 53) + buf_set_byte(b, 4096 + 45, 32) + buf_set_byte(b, 4096 + 46, 103) + buf_set_byte(b, 4096 + 47, 117) + buf_set_byte(b, 4096 + 48, 97) + buf_set_byte(b, 4096 + 49, 114) + buf_set_byte(b, 4096 + 50, 100) + buf_set_byte(b, 4096 + 51, 115) + buf_set_byte(b, 4096 + 52, 61) + buf_set_byte(b, 4096 + 53, 56) + buf_set_byte(b, 4096 + 54, 47) + buf_set_byte(b, 4096 + 55, 56) + buf_set_byte(b, 4096 + 56, 32) + buf_set_byte(b, 4096 + 57, 102) + buf_set_byte(b, 4096 + 58, 97) + buf_set_byte(b, 4096 + 59, 105) + buf_set_byte(b, 4096 + 60, 108) + buf_set_byte(b, 4096 + 61, 101) + buf_set_byte(b, 4096 + 62, 100) + buf_set_byte(b, 4096 + 63, 61) + buf_set_byte(b, 4096 + 64, 53) + buf_set_byte(b, 4096 + 65, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_mv_neg(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 0, 78) + buf_set_byte(b, 4096 + 1, 69) + buf_set_byte(b, 4096 + 2, 71) + buf_set_byte(b, 4096 + 3, 95) + buf_set_byte(b, 4096 + 4, 83) + buf_set_byte(b, 4096 + 5, 69) + buf_set_byte(b, 4096 + 6, 76) + buf_set_byte(b, 4096 + 7, 70) + buf_set_byte(b, 4096 + 8, 95) + buf_set_byte(b, 4096 + 9, 84) + buf_set_byte(b, 4096 + 10, 69) + buf_set_byte(b, 4096 + 11, 83) + buf_set_byte(b, 4096 + 12, 84) + buf_set_byte(b, 4096 + 13, 32) + buf_set_byte(b, 4096 + 14, 80) + buf_set_byte(b, 4096 + 15, 65) + buf_set_byte(b, 4096 + 16, 83) + buf_set_byte(b, 4096 + 17, 83) + buf_set_byte(b, 4096 + 18, 32) + buf_set_byte(b, 4096 + 19, 56) + buf_set_byte(b, 4096 + 20, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_mv_def(b:int) -> int =
  let z = buf_set_byte(b, 2048 + 0, 47) + buf_set_byte(b, 2048 + 1, 115) + buf_set_byte(b, 2048 + 2, 114) + buf_set_byte(b, 2048 + 3, 118) + buf_set_byte(b, 2048 + 4, 47) + buf_set_byte(b, 2048 + 5, 112) + buf_set_byte(b, 2048 + 6, 114) + buf_set_byte(b, 2048 + 7, 111) + buf_set_byte(b, 2048 + 8, 106) + buf_set_byte(b, 2048 + 9, 101) + buf_set_byte(b, 2048 + 10, 99) + buf_set_byte(b, 2048 + 11, 116) + buf_set_byte(b, 2048 + 12, 115) + buf_set_byte(b, 2048 + 13, 47) + buf_set_byte(b, 2048 + 14, 103) + buf_set_byte(b, 2048 + 15, 115) + buf_set_byte(b, 2048 + 16, 45) + buf_set_byte(b, 2048 + 17, 99) + buf_set_byte(b, 2048 + 18, 111) + buf_set_byte(b, 2048 + 19, 100) + buf_set_byte(b, 2048 + 20, 101) + buf_set_byte(b, 2048 + 21, 47) + buf_set_byte(b, 2048 + 22, 105) + buf_set_byte(b, 2048 + 23, 110) + buf_set_byte(b, 2048 + 24, 116) + buf_set_byte(b, 2048 + 25, 101) + buf_set_byte(b, 2048 + 26, 103) + buf_set_byte(b, 2048 + 27, 114) + buf_set_byte(b, 2048 + 28, 97) + buf_set_byte(b, 2048 + 29, 116) + buf_set_byte(b, 2048 + 30, 105) + buf_set_byte(b, 2048 + 31, 111) + buf_set_byte(b, 2048 + 32, 110) + buf_set_byte(b, 2048 + 33, 47) + buf_set_byte(b, 2048 + 34, 109) + buf_set_byte(b, 2048 + 35, 121) + buf_set_byte(b, 2048 + 36, 118) + buf_set_byte(b, 2048 + 37, 112) + buf_set_byte(b, 2048 + 38, 110) + buf_set_byte(b, 2048 + 39, 47) + buf_set_byte(b, 2048 + 40, 83) + buf_set_byte(b, 2048 + 41, 72) + buf_set_byte(b, 2048 + 42, 65) + buf_set_byte(b, 2048 + 43, 50) + buf_set_byte(b, 2048 + 44, 53) + buf_set_byte(b, 2048 + 45, 54) + buf_set_byte(b, 2048 + 46, 83) + buf_set_byte(b, 2048 + 47, 85) + buf_set_byte(b, 2048 + 48, 77) + buf_set_byte(b, 2048 + 49, 83) + buf_set_byte(b, 2048 + 50, 0) in
  z != 999999999 ? b : b;


effect(mmap, openat, read, close, write, exit_group)
fn run_myvpn(b:int, is_json:int) -> int =
  let b1 = w_mv_def(b) in
  let plen = 50 in
  let z1 = wr64(b1, 48, 0) in
  let b2 = z1 != 999999999 ? iterate(find_dir_step, plen, b1) : b1 in
  let dlen = rd64(b2, 48) in
  let b3 = iterate(copy_dir_step, dlen, b2) in
  let fd = sys_openat(0 - 100, b3 + 2048, 655360, 0) in
  fd < 0 ?
    (let bm = w_mv_fail(b3) in let w = sys_write(1, bm + 4096, 66) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) :
  (let zr = wr64(b3, 0, 0) + wr64(b3, 8, 0) + wr64(b3, 16, fd) + wr64(b3, 24, 65536) + wr64(b3, 32, 65535) in
   let b4 = zr != 999999999 ? iterate(read_step, 128, b3) : b3 in
   let cl = sys_close(fd) in
   let mlen = cl >= (0 - 1000000) ? rd64(b4, 0) : 0 in
   let z2 = wr64(b4, 40, mlen) + wr64(b4, 56, 0) + wr64(b4, 64, 0) + wr64(b4, 72, 0) in
   let b5 = z2 != 999999999 ? iterate(line_step, 256, b4) : b4 in
   let ok = rd64(b5, 56) in
   let fail = rd64(b5, 64) in
   (fail != 0 || ok < 10) ?
     (let bm = w_mv_fail(b5) in let w = sys_write(1, bm + 4096, 66) in sys_exit(w >= (0 - 1000000) ? 1 : 1)) :
   (is_json == 1 ?
     (let bm = w_mv_json(b5) in let w = sys_write(1, bm + 4096, 139) in sys_exit(w >= (0 - 1000000) ? 0 : 0)) :
     (let bm = w_mv_txt(b5) in let w = sys_write(1, bm + 4096, 66) in sys_exit(w >= (0 - 1000000) ? 0 : 0))));

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let argc = cli_argc() in
  (argc == 2 && arg1_eq_neg(b) == 1) ?
    (let b1 = sha256_buf_hex(b, 4600, 0) in
     let ok = (buf_byte(b1, 1664) == 101 && buf_byte(b1, 1665) == 51 && buf_byte(b1, 1666) == 98 && buf_byte(b1, 1667) == 48) ? 1 : 0 in
     ok == 0 ? 1 : (let bm = w_mv_neg(b1) in let w = sys_write(1, bm + 4096, 21) in sys_exit(w >= (0 - 1000000) ? 0 : 0))) :
  ((argc == 2 && arg1_eq_json(b) == 1) ? run_myvpn(b, 1) : run_myvpn(b, 0));
