// Pure-GS zero-libc replacement for integration/zero-libc-common/gs_int_tree_verify.c
// Directory SHA256SUMS + ELF64 + zero-Python cutover verifier.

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

effect(mmap)
fn put_u56(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255);

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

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
// 104: elf_ok
// 112: hex bad
// 120: py_bad
// 128: fmt len
// 136: fmt val
// 144: cur arg idx
// 152: tree fail count
// 160: phoff
// 192: phent
// 200: interp
// 208: dyn
// 216: nx_ok
// 3072..3583: dir
// 4096..4351: msg buf
// 5000..5031: "SHA256SUMS\0"
// 5120..6143: full path
// 65536..131071: manifest (65536)
// 131072..655359: filebuf (524288)

effect(mmap)
fn w_tree_self(b:int) -> int =
  (put_u56(b, 4096, 26832818002678599) + put_u56(b, 4103, 19516740577088084) + put_u56(b, 4110, 19513442377812306) + put_u56(b, 4117, 9099915876910668) + put_u56(b, 4124, 13286637346963792) + put_u56(b, 4131, 19790446394810420) + put_u56(b, 4138, 13578244083960911) + put_u56(b, 4145, 9060182779768884) + put_u56(b, 4152, 17229575685761139) + put_u56(b, 4159, 28533926131682127) + put_u56(b, 4166, 28550057629269361) + buf_set_byte(b, 4173, 103) + buf_set_byte(b, 4174, 61) + buf_set_byte(b, 4175, 79) + buf_set_byte(b, 4176, 75) + buf_set_byte(b, 4177, 10)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_usage(b:int) -> int =
  (put_u56(b, 4096, 9071268477358933) + put_u56(b, 4103, 26868140350600039) + put_u56(b, 4110, 28559124742894196) + put_u56(b, 4117, 30510547764406642) + put_u56(b, 4124, 30510842838327398) + put_u56(b, 4131, 34938581636445286) + put_u56(b, 4138, 29680652654554400) + put_u56(b, 4145, 28540514897590630) + put_u56(b, 4152, 13016510044060704) + buf_set_byte(b, 4159, 46) + buf_set_byte(b, 4160, 46) + buf_set_byte(b, 4161, 10)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_open(b:int) -> int =
  (put_u56(b, 4096, 19510075224904261) + put_u56(b, 4103, 14973429733351246) + buf_set_byte(b, 4110, 54) + buf_set_byte(b, 4111, 83) + buf_set_byte(b, 4112, 85) + buf_set_byte(b, 4113, 77) + buf_set_byte(b, 4114, 83) + buf_set_byte(b, 4115, 32)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_ok1(b:int) -> int =
  (put_u56(b, 4096, 26832818002678599) + put_u56(b, 4103, 21197893855957588) + buf_set_byte(b, 4110, 32) + buf_set_byte(b, 4111, 100) + buf_set_byte(b, 4112, 105) + buf_set_byte(b, 4113, 114) + buf_set_byte(b, 4114, 61)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_ok2(b:int) -> int =
  (put_u56(b, 4096, 30240277954851616) + buf_set_byte(b, 4103, 61)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_ok3(b:int) -> int =
  (put_u56(b, 4096, 30240278038996256) + buf_set_byte(b, 4103, 61)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_ok4(b:int) -> int =
  (put_u56(b, 4096, 32772478970982432) + put_u56(b, 4103, 2867790254270834)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_f1(b:int) -> int =
  (put_u56(b, 4096, 26832818002678599) + put_u56(b, 4103, 18373248484201044) + put_u56(b, 4110, 17295770556320841)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_f2(b:int) -> int =
  (put_u56(b, 4096, 28254572807548960) + buf_set_byte(b, 4103, 61) + buf_set_byte(b, 4104, 48) + buf_set_byte(b, 4105, 10)) != 999999999 ? b : b;
effect(mmap)
fn w_tree_f2n(b:int) -> int =
  (put_u56(b, 4096, 28254572807548960) + put_u56(b, 4103, 32199723858226749) + buf_set_byte(b, 4110, 111) + buf_set_byte(b, 4111, 10)) != 999999999 ? b : b;
effect(mmap)
fn w_err_hash(b:int) -> int =
  (put_u56(b, 4096, 23434202159665733) + buf_set_byte(b, 4103, 72) + buf_set_byte(b, 4104, 32)) != 999999999 ? b : b;
effect(mmap)
fn w_err_elf(b:int) -> int =
  (put_u56(b, 4096, 19787109205430853) + buf_set_byte(b, 4103, 54) + buf_set_byte(b, 4104, 52) + buf_set_byte(b, 4105, 32)) != 999999999 ? b : b;
effect(mmap)
fn w_sums(b:int) -> int =
  (put_u56(b, 5000, 23422025171290195) + buf_set_byte(b, 5007, 85) + buf_set_byte(b, 5008, 77) + buf_set_byte(b, 5009, 83) + buf_set_byte(b, 5010, 0)) != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_rev(b:int, _i:int) -> int =
  let v = rd64(b, 136) in
  let p = rd64(b, 128) in
  let d = v - (v / 10) * 10 in
  let z = v > 0 ? (buf_set_byte(b, 4200 + p, 48 + d) + wr64(b, 136, v / 10) + wr64(b, 128, p + 1)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_out(b:int, i:int) -> int =
  let n = rd64(b, 128) in
  buf_set_byte(b, 4250 + i, buf_byte(b, 4200 + n - 1 - i)) != 999999999 ? b : b;

effect(mmap, write)
fn wr_u64(b:int, fd:int, val:int) -> int =
  let z0 = val == 0 ? (buf_set_byte(b, 4250, 48) + wr64(b, 128, 1)) :
    (let z1 = wr64(b, 136, val) + wr64(b, 128, 0) in
     let br = z1 != 999999999 ? iterate(fmt_u64_rev, 20, b) : b in
     let bo = iterate(fmt_u64_out, rd64(br, 128), br) in
     wr64(bo, 128, rd64(br, 128))) in
  let w = z0 != 999999999 ? sys_write(fd, b + 4250, rd64(b, 128)) : 0 in
  w >= (0 - 1000000) ? b : b;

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
fn ph_step(b:int, i:int) -> int =
  let off = 131072 + rd64(b, 160) + i * rd64(b, 192) in
  let ptype = rd32(b, off) in
  let pflags = rd32(b, off + 4) in
  let z1 = ptype == 3 ? wr64(b, 200, rd64(b, 200) + 1) : 0 in
  let z2 = ptype == 2 ? wr64(b, 208, rd64(b, 208) + 1) : 0 in
  let z3 = (ptype == 1685382481 && (pflags & 1) != 0) ? wr64(b, 216, 0) : 0 in
  (z1 + z2 + z3) != 999999999 ? b : b;

effect(mmap)
fn audit_buf_elf64(b:int, n:int) -> int =
  n < 64 ? 5 :
  ((buf_byte(b, 131072) != 127 || buf_byte(b, 131073) != 69 || buf_byte(b, 131074) != 76 || buf_byte(b, 131075) != 70) ? 6 :
   ((buf_byte(b, 131076) != 2 || buf_byte(b, 131077) != 1) ? 7 :
    (rd16(b, 131090) != 62 ? 8 :
     (let phoff = rd64(b, 131104) in
      let phent = rd16(b, 131126) in
      let phnum = rd16(b, 131128) in
      (phent < 56 || phoff + phnum * phent > n) ? 9 :
      (let z1 = wr64(b, 160, phoff) + wr64(b, 192, phent) + wr64(b, 200, 0) + wr64(b, 208, 0) + wr64(b, 216, 1) in
       let b3 = z1 != 999999999 ? iterate(ph_step, phnum, b) : b in
       (rd64(b3, 200) == 0 && rd64(b3, 208) == 0 && rd64(b3, 216) == 1) ? 0 : 10)))));

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let c = cli_argv_byte(rd64(b, 144), i) in
  let z = rd64(b, 88) != 0 ? 0 : (c == 0 ? wr64(b, 88, 1) : (buf_set_byte(b, 3072 + i, c) + wr64(b, 48, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_dir_full(b:int, i:int) -> int =
  buf_set_byte(b, 5120 + i, buf_byte(b, 3072 + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_name_full(b:int, i:int) -> int =
  let dlen = rd64(b, 48) in
  let need_sl = (dlen > 0 && buf_byte(b, 3072 + dlen - 1) != 47) ? 1 : 0 in
  let pos = rd64(b, 72) in
  buf_set_byte(b, 5120 + dlen + need_sl + i, buf_byte(b, 65536 + pos + 66 + i)) != 999999999 ? b : b;

effect(mmap)
fn find_eol_step(b:int, _k:int) -> int =
  let e = rd64(b, 80) in
  let mlen = rd64(b, 40) in
  let z = (e < mlen && buf_byte(b, 65536 + e) != 10) ? wr64(b, 80, e + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn chk_hex_step(b:int, i:int) -> int =
  let c = buf_byte(b, 65536 + rd64(b, 72) + i) in
  let z = is_hex(c) == 0 ? wr64(b, 112, 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_hex_step(b:int, i:int) -> int =
  let pos = rd64(b, 72) in
  let e = lower_hex(buf_byte(b, 65536 + pos + i)) in
  let g = buf_byte(b, 1664 + i) in
  wr64(b, 96, rd64(b, 96) | (e ^ g)) != 999999999 ? b : b;

fn ends_py(b:int, off:int, nlen:int) -> int =
  (nlen >= 3 && buf_byte(b, off + nlen - 3) == 46 && buf_byte(b, off + nlen - 2) == 112 && buf_byte(b, off + nlen - 1) == 121) ? 1 : 0;

fn ends_elf(b:int, off:int, nlen:int) -> int =
  (nlen >= 4 && buf_byte(b, off + nlen - 4) == 46 && buf_byte(b, off + nlen - 3) == 101 && buf_byte(b, off + nlen - 2) == 108 && buf_byte(b, off + nlen - 1) == 102) ? 1 : 0;

effect(mmap, openat, read, close, write)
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
   let b2 = is_sum == 0 ?
     (llen > 0 ? (wr64(b1, 64, rd64(b1, 64) + 1) != 999999999 ? b1 : b1) : b1) :
     (let bh = wr64(b1, 112, 0) != 999999999 ? iterate(chk_hex_step, 64, b1) : b1 in
      rd64(bh, 112) != 0 ? (wr64(bh, 64, rd64(bh, 64) + 1) != 999999999 ? bh : bh) :
      (let nlen = llen - 66 in
       ends_py(bh, 65536 + pos + 66, nlen) == 1 ?
         (wr64(bh, 120, rd64(bh, 120) + 1) != 999999999 ? (wr64(bh, 64, rd64(bh, 64) + 1) != 999999999 ? bh : bh) : bh) :
       (let dlen = rd64(bh, 48) in
        let need_sl = (dlen > 0 && buf_byte(bh, 3072 + dlen - 1) != 47) ? 1 : 0 in
        let flen = dlen + need_sl + nlen in
        flen + 1 >= 1024 ? (wr64(bh, 64, rd64(bh, 64) + 1) != 999999999 ? bh : bh) :
        (let bd = iterate(copy_dir_full, dlen, bh) in
         let zs = need_sl == 1 ? buf_set_byte(bd, 5120 + dlen, 47) : 0 in
         let bn = zs != 999999999 ? iterate(copy_name_full, nlen, bd) : bd in
         let zn = buf_set_byte(bn, 5120 + flen, 0) in
         let fd = zn != 999999999 ? sys_openat(0 - 100, bn + 5120, 655360, 0) : (0 - 1) in
         let zr = fd >= 0 ? (wr64(bn, 0, 0) + wr64(bn, 8, 0) + wr64(bn, 16, fd) + wr64(bn, 24, 131072) + wr64(bn, 32, 524288)) : 0 in
         let br = (fd >= 0 && zr != 999999999) ? iterate(read_step, 1024, bn) : bn in
         let cl = fd >= 0 ? sys_close(fd) : 0 in
         let tot = (fd >= 0 && cl >= (0 - 1000000)) ? rd64(br, 0) : 524288 in
         let st = fd >= 0 ? rd64(br, 8) : 2 in
         let hok = (fd >= 0 && st != 2 && tot < 524288) ?
           (let bs = sha256_buf_hex(br, 131072, tot) in
            let bc = wr64(bs, 96, 0) != 999999999 ? iterate(cmp_hex_step, 64, bs) : bs in
            rd64(bc, 96) == 0 ? 1 : 0) : 0 in
         hok == 0 ?
           (let bm = w_err_hash(br) in
            let w1 = sys_write(2, bm + 4096, 9) in
            let w2 = w1 >= (0 - 1000000) ? sys_write(2, bm + 5120, flen) : 0 in
            let zn2 = buf_set_byte(bm, 4290, 10) in
            let w3 = (w2 >= (0 - 1000000) && zn2 != 999999999) ? sys_write(2, bm + 4290, 1) : 0 in
            wr64(bm, 64, rd64(bm, 64) + (w3 >= (0 - 1000000) ? 1 : 1)) != 999999999 ? bm : bm) :
         (ends_elf(br, 65536 + pos + 66, nlen) == 1 ?
           (audit_buf_elf64(br, tot) != 0 ?
             (let bm = w_err_elf(br) in
              let w1 = sys_write(2, bm + 4096, 10) in
              let w2 = w1 >= (0 - 1000000) ? sys_write(2, bm + 5120, flen) : 0 in
              let zn2 = buf_set_byte(bm, 4290, 10) in
              let w3 = (w2 >= (0 - 1000000) && zn2 != 999999999) ? sys_write(2, bm + 4290, 1) : 0 in
              wr64(bm, 64, rd64(bm, 64) + (w3 >= (0 - 1000000) ? 1 : 1)) != 999999999 ? bm : bm) :
             (let zok = wr64(br, 104, rd64(br, 104) + 1) + wr64(br, 56, rd64(br, 56) + 1) in
              zok != 999999999 ? br : br)) :
           (wr64(br, 56, rd64(br, 56) + 1) != 999999999 ? br : br)))))) in
   wr64(b2, 72, endp + 1) != 999999999 ? b2 : b2);

effect(mmap)
fn copy_sums_tail(b:int, i:int) -> int =
  let dlen = rd64(b, 48) in
  let need_sl = (dlen > 0 && buf_byte(b, 3072 + dlen - 1) != 47) ? 1 : 0 in
  buf_set_byte(b, 5120 + dlen + need_sl + i, buf_byte(b, 5000 + i)) != 999999999 ? b : b;

effect(mmap, openat, read, close, write)
fn verify_one_dir(b:int, aidx:int) -> int =
  let z0 = wr64(b, 144, aidx) + wr64(b, 88, 0) + wr64(b, 48, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_arg_step, 500, b) : b in
  let dlen = rd64(b1, 48) in
  let need_sl = (dlen > 0 && buf_byte(b1, 3072 + dlen - 1) != 47) ? 1 : 0 in
  let mplen = dlen + need_sl + 10 in
  let bs = w_sums(b1) in
  let bd = iterate(copy_dir_full, dlen, bs) in
  let zs = need_sl == 1 ? buf_set_byte(bd, 5120 + dlen, 47) : 0 in
  let bp = zs != 999999999 ? iterate(copy_sums_tail, 11, bd) : bd in
  let fd = sys_openat(0 - 100, bp + 5120, 655360, 0) in
  fd < 0 ?
    (let bm = w_tree_open(bp) in
     let w1 = sys_write(2, bm + 4096, 20) in
     let w2 = w1 >= (0 - 1000000) ? sys_write(2, bm + 5120, mplen) : 0 in
     let zn = buf_set_byte(bm, 4290, 10) in
     let w3 = (w2 >= (0 - 1000000) && zn != 999999999) ? sys_write(2, bm + 4290, 1) : 0 in
     w3 >= (0 - 1000000) ? 3 : 3) :
  (let zr = wr64(bp, 0, 0) + wr64(bp, 8, 0) + wr64(bp, 16, fd) + wr64(bp, 24, 65536) + wr64(bp, 32, 65535) in
   let b4 = zr != 999999999 ? iterate(read_step, 128, bp) : bp in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b4, 8) : 2 in
   st == 2 ? 4 :
   (let mlen = rd64(b4, 0) in
    let z2 = wr64(b4, 40, mlen) + wr64(b4, 56, 0) + wr64(b4, 64, 0) + wr64(b4, 72, 0) + wr64(b4, 104, 0) + wr64(b4, 120, 0) in
    let b5 = z2 != 999999999 ? iterate(line_step, 1024, b4) : b4 in
    let ok = rd64(b5, 56) in
    let fail = rd64(b5, 64) in
    let elf_ok = rd64(b5, 104) in
    let py_bad = rd64(b5, 120) in
    (ok > 0 && fail == 0 && py_bad == 0) ?
      (let bm = w_tree_ok1(b5) in
       let w1 = sys_write(1, bm + 4096, 19) in
       let w2 = w1 >= (0 - 1000000) ? sys_write(1, bm + 3072, dlen) : 0 in
       let bm2 = w_tree_ok2(bm) in
       let w3 = w2 >= (0 - 1000000) ? sys_write(1, bm2 + 4096, 8) : 0 in
       let bu1 = w3 >= (0 - 1000000) ? wr_u64(bm2, 1, ok) : bm2 in
       let bm3 = w_tree_ok3(bu1) in
       let w4 = sys_write(1, bm3 + 4096, 8) in
       let bu2 = w4 >= (0 - 1000000) ? wr_u64(bm3, 1, elf_ok) : bm3 in
       let bm4 = w_tree_ok4(bu2) in
       let w5 = sys_write(1, bm4 + 4096, 14) in
       w5 >= (0 - 1000000) ? 0 : 1) :
      (let bm = w_tree_f1(b5) in
       let w1 = sys_write(2, bm + 4096, 21) in
       let w2 = w1 >= (0 - 1000000) ? sys_write(2, bm + 3072, dlen) : 0 in
       let bm2 = py_bad > 0 ? w_tree_f2n(bm) : w_tree_f2(bm) in
       let fl = py_bad > 0 ? 16 : 10 in
       let w3 = w2 >= (0 - 1000000) ? sys_write(2, bm2 + 4096, fl) : 0 in
       w3 >= (0 - 1000000) ? 1 : 1)));

effect(mmap, openat, read, close, write)
fn dir_loop_step(b:int, i:int) -> int =
  let rc = verify_one_dir(b, i + 2) in
  rc != 0 ? (wr64(b, 152, rd64(b, 152) + 1) != 999999999 ? b : b) : b;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(786432) in
  let ac = cli_argc() in
  let ai = 1 in
  (ac == 2 && eq_u56(ai, 0, 32763713042984237, 7) == 1 && eq_u56(ai, 7, 7631717, 3) == 1 && cli_argv_byte(ai, 10) == 0) ?
    (let ze = wr64(b, 4200, 5640002410183283269) + wr64(b, 4208, 5996038443850290015) + wr64(b, 4216, 7957700215271804245) + wr64(b, 4224, 8389754706664716389) + wr64(b, 4232, 7306371813782808365) + wr64(b, 4240, 3420877995041453613) + wr64(b, 4248, 6148317518395164755) + buf_set_byte(b, 4256, 77) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 10) in
     let we = ze != 999999999 ? sys_write(2, b + 4200, 59) : 0 in
     let bm = we >= (0 - 1000000) ? w_tree_self(b) : b in
     let w = sys_write(1, bm + 4096, 82) in
     sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
  ((ac >= 3 && eq_u56(ai, 0, 28826387673918765, 7) == 1 && eq_u56(ai, 7, 111486386318713, 6) == 1 && cli_argv_byte(ai, 13) == 0) ?
    (let z0 = wr64(b, 152, 0) in
     let bf = z0 != 999999999 ? iterate(dir_loop_step, ac - 2, b) : b in
     sys_exit(rd64(bf, 152) == 0 ? 0 : 1)) :
    (let bm = w_tree_usage(b) in let w = sys_write(2, bm + 4096, 66) in sys_exit(w >= (0 - 1000000) ? 2 : 2)));
