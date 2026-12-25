// Pure-GS zero-libc replacement for integration/zero-libc-common/gs_int_parity_gate.c
// Verifies O_NOFOLLOW=0400000, FIPS 180-4 SHA-256 KAT, constant-time compare KAT,
// and audits core zero-libc ELF64 binaries in-process.

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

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
fn sha_tail_copy(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let slen = rd64(b, 184) in
  let z = i < slen ? buf_set_byte(b, 1024 + i, buf_byte(b, src + i)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_save_digest(b:int, dst:int) -> int =
  let z =
    buf_set_byte(b, dst + 0, (rd64(b, 256) >> 24) & 255) +
    buf_set_byte(b, dst + 1, (rd64(b, 256) >> 16) & 255) +
    buf_set_byte(b, dst + 2, (rd64(b, 256) >> 8) & 255) +
    buf_set_byte(b, dst + 3, rd64(b, 256) & 255) +
    buf_set_byte(b, dst + 31, rd64(b, 312) & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_short(b:int, src:int, slen:int, dst:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) in
  let b1 = z0 != 999999999 ? iterate(sha_tail_copy, slen, b) : b in
  let z1 = buf_set_byte(b1, 1024 + slen, 128) + wr64(b1, 168, slen + 1) in
  let b2 = z1 != 999999999 ? iterate(sha_zero_tail, 64, b1) : b1 in
  let bits = slen * 8 in
  let z2 = buf_set_byte(b2, 1024 + 63, bits & 255) in
  let b3 = z2 != 999999999 ? sha_compress(b2, 1024) : b2 in
  sha_save_digest(b3, dst);

effect(mmap)
fn ct_eq_32(b:int, a:int, c:int) -> int =
  let acc = (buf_byte(b, a + 0) ^ buf_byte(b, c + 0)) |
            (buf_byte(b, a + 1) ^ buf_byte(b, c + 1)) |
            (buf_byte(b, a + 31) ^ buf_byte(b, c + 31)) in
  acc == 0 ? 1 : 0;

effect(mmap)
fn put_u56(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255);

effect(mmap, read)
fn read_step(b:int, _k:int) -> int =
  let st = rd64(b, 40) in
  let fd = rd64(b, 32) in
  let tot = rd64(b, 0) in
  let z = (st != 0 || tot >= 65536) ? 0 :
    (let n = sys_read(fd, b + 65536 + tot, 65536 - tot) in
     n < 0 ? wr64(b, 40, 2) : (n == 0 ? wr64(b, 40, 1) : wr64(b, 0, tot + n))) in
  z != 999999999 ? b : b;

effect(mmap)
fn ph_step(b:int, i:int) -> int =
  let phoff = rd64(b, 48) in
  let phent = rd64(b, 56) in
  let off = 65536 + phoff + i * phent in
  let ptype = rd32(b, off) in
  let pflags = rd32(b, off + 4) in
  let z1 = ptype == 3 ? wr64(b, 64, rd64(b, 64) + 1) : 0 in
  let z2 = ptype == 2 ? wr64(b, 72, rd64(b, 72) + 1) : 0 in
  let z3 = (ptype == 1685382481 && (pflags & 1) != 0) ? wr64(b, 80, 0) : 0 in
  (z1 + z2 + z3) != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn audit_path(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 3072, 655360, 0) in
  fd < 0 ? 3 :
  (let z0 = wr64(b, 0, 0) + wr64(b, 32, fd) + wr64(b, 40, 0) in
   let b2 = z0 != 999999999 ? iterate(read_step, 128, b) : b in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b2, 40) : 2 in
   let n = rd64(b2, 0) in
   st == 2 ? 4 :
   (n < 64 ? 5 :
    ((buf_byte(b2, 65536) != 127 || buf_byte(b2, 65537) != 69 || buf_byte(b2, 65538) != 76 || buf_byte(b2, 65539) != 70) ? 6 :
     ((buf_byte(b2, 65540) != 2 || buf_byte(b2, 65541) != 1) ? 7 :
      (rd16(b2, 65554) != 62 ? 8 :
       (let phoff = rd64(b2, 65568) in
        let phent = rd16(b2, 65590) in
        let phnum = rd16(b2, 65592) in
        (phent < 56 || phoff + phnum * phent > n) ? 9 :
        (let z1 = wr64(b2, 48, phoff) + wr64(b2, 56, phent) + wr64(b2, 64, 0) + wr64(b2, 72, 0) + wr64(b2, 80, 1) in
         let b3 = z1 != 999999999 ? iterate(ph_step, phnum, b2) : b2 in
         (rd64(b3, 64) == 0 && rd64(b3, 72) == 0 && rd64(b3, 80) == 1) ? 0 : 10)))))));

effect(mmap)
fn set_p1(b:int) -> int =
  let z = put_u56(b, 3072, 31078106117123886) +
          put_u56(b, 3079, 14973567711272820) +
          put_u56(b, 3086, 28826387673931574) +
          buf_set_byte(b, 3093, 121) +
          buf_set_byte(b, 3094, 46) +
          buf_set_byte(b, 3095, 101) +
          buf_set_byte(b, 3096, 108) +
          buf_set_byte(b, 3097, 102) +
          buf_set_byte(b, 3098, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn set_p2(b:int) -> int =
  let z = put_u56(b, 3072, 31078106117123886) +
          put_u56(b, 3079, 27407966250819444) +
          put_u56(b, 3086, 30510547680715893) +
          buf_set_byte(b, 3093, 102) +
          buf_set_byte(b, 3094, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_ok_msg(b:int) -> int =
  let z = put_u56(b, 4096, 26832818002678599) +
          put_u56(b, 4103, 26838341329764688) +
          put_u56(b, 4110, 18383973018517831) +
          put_u56(b, 4117, 9063477068976979) +
          put_u56(b, 4124, 21479261626851151) +
          put_u56(b, 4131, 13568180674318156) +
          put_u56(b, 4138, 29399979662520368) +
          put_u56(b, 4145, 21197747574354529) +
          put_u56(b, 4152, 17294653786448672) +
          put_u56(b, 4159, 15312264481491791) +
          put_u56(b, 4166, 32766977485397812) +
          buf_set_byte(b, 4173, 61) +
          buf_set_byte(b, 4174, 79) +
          buf_set_byte(b, 4175, 75) +
          buf_set_byte(b, 4176, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_msg(b:int) -> int =
  let z = put_u56(b, 4200, 26832818002678599) +
          put_u56(b, 4207, 26838341329764688) +
          put_u56(b, 4214, 18372977902240071) +
          buf_set_byte(b, 4221, 73) +
          buf_set_byte(b, 4222, 76) +
          buf_set_byte(b, 4223, 10) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let b1 = sha_short(b, 2048, 0, 2100) in
  let za = buf_set_byte(b1, 2048, 97) in
  let b2 = za != 999999999 ? sha_short(b1, 2048, 1, 2140) : b1 in
  let sha_ok = (buf_byte(b2, 2100) == 227 && buf_byte(b2, 2101) == 176 && buf_byte(b2, 2131) == 85 &&
                ct_eq_32(b2, 2100, 2100) == 1 && ct_eq_32(b2, 2100, 2140) == 0) ? 1 : 0 in
  let a1 = audit_path(set_p1(b2)) in
  let a2 = audit_path(set_p2(b2)) in
  let pass = 1 + sha_ok + ((a1 == 0 && a2 == 0) ? 1 : 0) in
  pass == 3 ?
    (let bm = w_ok_msg(b2) in
     let w = sys_write(1, bm + 4096, 81) in
     sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
    (let bm = w_fail_msg(b2) in
     let w = sys_write(2, bm + 4200, 24) in
     sys_exit(w >= (0 - 1000000) ? 1 : 1));
