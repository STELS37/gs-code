// Pure-GS zero-libc replacement for integration/evolution-transport/gs_evolution_transport.c
// Built with: gs_driver_p3.elf --det-compile gs_evolution_transport.gs gs_evolution_transport.elf --cli --no-isolate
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


fn is_lhex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;
fn to_low(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 1800) in
  let cap = rd64(b, 1832) in
  let c = done != 0 ? 0 : cli_argv_byte(rd64(b, 1816), i) in
  let z = done != 0 ? 0 :
    (c == 0 ? wr64(b, 1800, 1) :
      (i < cap ? (buf_set_byte(b, rd64(b, 1824) + i, c) + wr64(b, 1808, i + 1)) : wr64(b, 1800, 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv_z(b:int, aidx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, aidx) + wr64(b, 1824, dst) + wr64(b, 1832, cap - 1) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, cap, b) : b in
  let n = rd64(b1, 1808) in
  let z2 = buf_set_byte(b1, dst + n, 0) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn copy_buf_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1872) + i, buf_byte(b, rd64(b, 1864) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1856) + i) ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_buf_eq(b:int, off1:int, off2:int, len:int) -> int =
  let z = wr64(b, 1840, 1) + wr64(b, 1848, off1) + wr64(b, 1856, off2) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, len, b) : b in
  rd64(b1, 1840);

effect(mmap)
fn cmp_buf_lit(b:int, off:int, alen:int, lit_len:int) -> int =
  alen != lit_len ? 0 : cmp_buf_eq(b, off, 4096, lit_len);

effect(mmap)
fn check_lhex_step(b:int, i:int) -> int =
  let z = is_lhex(buf_byte(b, rd64(b, 1848) + i)) == 0 ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn is_hex64(b:int, off:int, len:int) -> int =
  len != 64 ? 0 : (
    let z = wr64(b, 1840, 1) + wr64(b, 1848, off) in
    let b1 = z != 999999999 ? iterate(check_lhex_step, 64, b) : b in
    rd64(b1, 1840)
  );

effect(mmap)
fn is_hex_pref(b:int, off:int, len:int) -> int =
  len > 64 ? 0 : (
    let z = wr64(b, 1840, 1) + wr64(b, 1848, off) in
    let b1 = z != 999999999 ? (len > 0 ? iterate(check_lhex_step, len, b) : b) : b in
    rd64(b1, 1840)
  );

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1848) + i) in
  let ok = rd64(b, 1976) in
  let z = ok == 0 ? 0 :
    ((c >= 48 && c <= 57) ? wr64(b, 1968, rd64(b, 1968) * 10 + (c - 48)) : wr64(b, 1976, 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u64(b:int, off:int, len:int) -> int =
  len <= 0 ? wr64(b, 1976, 0) : (
    let z = wr64(b, 1848, off) + wr64(b, 1968, 0) + wr64(b, 1976, 1) in
    z != 999999999 ? iterate(parse_u64_step, len, b) : b
  );

effect(mmap)
fn parse_i64(b:int, off:int, len:int) -> int =
  len <= 0 ? wr64(b, 1976, 0) : (
    let neg = buf_byte(b, off) == 45 ? 1 : 0 in
    let z0 = wr64(b, 1984, neg) in
    let b1 = z0 != 999999999 ? parse_u64(b, off + neg, len - neg) : b in
    b1
  );

effect(mmap, write)
fn emit_u64_step(b:int, _i:int) -> int =
  let v = rd64(b, 1968) in
  let p = rd64(b, 1976) in
  let done = rd64(b, 1984) in
  let d = v % 10 in
  let z = done != 0 ? 0 :
    (buf_set_byte(b, 4120 - p, 48 + d) + wr64(b, 1976, p + 1) + wr64(b, 1968, v / 10) +
     (v < 10 ? wr64(b, 1984, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn emit_u64(b:int, fd:int, v:int) -> int =
  let z = wr64(b, 1968, v) + wr64(b, 1976, 0) + wr64(b, 1984, 0) in
  let b1 = z != 999999999 ? iterate(emit_u64_step, 24, b) : b in
  let n = rd64(b1, 1976) in
  let w = sys_write(fd, b1 + (4121 - n), n) in
  w >= (0 - 1000000) ? b1 : b1;

effect(mmap, read)
fn read_all_step(b:int, _k:int) -> int =
  let st = rd64(b, 1896) in
  let fd = rd64(b, 1880) in
  let tot = rd64(b, 1888) in
  let cap = rd64(b, 1912) in
  let dst = rd64(b, 1904) in
  let z = st != 0 ? 0 :
    (tot >= cap ? wr64(b, 1896, 2) :
      (let n = sys_read(fd, b + dst + tot, cap - tot) in
       n < 0 ? wr64(b, 1896, 2) : (n == 0 ? wr64(b, 1896, 1) : wr64(b, 1888, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (let z = wr64(b, 1896, 3) in z != 999999999 ? b : b) : (
    let z = wr64(b, 1880, fd) + wr64(b, 1888, 0) + wr64(b, 1896, 0) + wr64(b, 1904, dst) + wr64(b, 1912, cap) in
    let b1 = z != 999999999 ? iterate(read_all_step, 1024, b) : b in
    let cl = rd64(b1, 1888) >= 0 ? sys_close(fd) : (0 - 1) in
    cl != 999999999 ? b1 : b1
  );

effect(mmap)
fn find_last_slash_step(b:int, i:int) -> int =
  let c = buf_byte(b, 9216 + i) in
  let z = c == 47 ? wr64(b, 1960, i + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close, write)
fn verify_one_line(b:int, line_start:int, line_end:int) -> int =
  let llen = line_end - line_start in
  llen == 0 ? b : (
    let bad_fmt = (llen < 67 || buf_byte(b, 65536 + line_start + 64) != 32 ||
                   (buf_byte(b, 65536 + line_start + 65) != 32 && buf_byte(b, 65536 + line_start + 65) != 42)) ? 1 : 0 in
    bad_fmt == 1 ? (let z = wr64(b, 1952, 1) in z != 999999999 ? b : b) : (
      let dlen = rd64(b, 1960) in
      let flen = llen - 66 in
      let is_abs = buf_byte(b, 65536 + line_start + 66) == 47 ? 1 : 0 in
      let pfx = is_abs == 1 ? 0 : dlen in
      let z0 = wr64(b, 1864, 9216) + wr64(b, 1872, 14336) in
      let b1 = (pfx > 0 && z0 != 999999999) ? iterate(copy_buf_step, pfx, b) : b in
      let z1 = wr64(b1, 1864, 65536 + line_start + 66) + wr64(b1, 1872, 14336 + pfx) in
      let b2 = z1 != 999999999 ? iterate(copy_buf_step, flen, b1) : b1 in
      let z2 = buf_set_byte(b2, 14336 + pfx + flen, 0) in
      let b3 = z2 != 999999999 ? read_file_nofollow(b2, 14336, 131072, 1048576) : b2 in
      rd64(b3, 1896) != 1 ? (let z = wr64(b3, 1952, 2) in z != 999999999 ? b3 : b3) : (
        let ftot = rd64(b3, 1888) in
        let b4 = sha256_buf_hex(b3, 131072, ftot) in
        let ok = cmp_buf_eq(b4, 1664, 65536 + line_start, 64) in
        let z3 = wr64(b4, 1944, rd64(b4, 1944) + 1) + (ok == 1 ? wr64(b4, 1936, rd64(b4, 1936) + 1) : wr64(b4, 1952, 3)) in
        z3 != 999999999 ? b4 : b4
      )
    )
  );

effect(mmap)
fn find_nl_step(b:int, i:int) -> int =
  let cur = rd64(b, 1920) in
  let tot = rd64(b, 1928) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || cur + i >= tot) ? 0 :
    (buf_byte(b, 65536 + cur + i) == 10 ? (wr64(b, 1848, cur + i) + wr64(b, 1840, 1)) : 0) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close, write)
fn verify_line_iter(b:int, _k:int) -> int =
  let pos = rd64(b, 1920) in
  let tot = rd64(b, 1928) in
  let fail = rd64(b, 1952) in
  (fail != 0 || pos >= tot) ? b : (
    let z0 = wr64(b, 1840, 0) + wr64(b, 1848, tot) in
    let b1 = z0 != 999999999 ? iterate(find_nl_step, tot - pos, b) : b in
    let eol = rd64(b1, 1848) in
    let next_pos = eol < tot ? eol + 1 : tot in
    let b2 = verify_one_line(b1, pos, eol) in
    let z1 = wr64(b2, 1920, next_pos) in
    z1 != 999999999 ? b2 : b2
  );

effect(mmap)
fn put_err_usage(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27430019631567429) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 103) + buf_set_byte(b0, off + 8, 101) + buf_set_byte(b0, off + 9, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_err_usage(b:int) -> int =
  let bm = put_err_usage(b, 4096) in
  let w = sys_write(2, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_err_unknown(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30239271840535109) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31352713358307182) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 109) + buf_set_byte(b1, off + 15, 109) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 100) + buf_set_byte(b1, off + 19, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_err_unknown(b:int) -> int =
  let bm = put_err_unknown(b, 4096) in
  let w = sys_write(2, bm + 4096, 20) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_selftest_ok(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28829630603479887) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32483135966111092) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32780205885384031) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 27428916883779433) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 9135234099475310) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 14141314785308532) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = buf_set_byte(b5, off + 42, 50) + buf_set_byte(b5, off + 43, 10) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  b6;
effect(mmap, write)
fn emit_selftest_ok(b:int) -> int =
  let bm = put_selftest_ok(b, 4096) in
  let w = sys_write(1, bm + 4096, 44) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_open_sums(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31647381901099334) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32489973531831909) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_fail_open_sums(b:int) -> int =
  let bm = put_fail_open_sums(b, 4096) in
  let w = sys_write(2, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_read_sums(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554455692165446) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32489973531829345) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_fail_read_sums(b:int) -> int =
  let bm = put_fail_read_sums(b, 4096) in
  let w = sys_write(2, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_malformed(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27423058227183942) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28259018416809580) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 32) + buf_set_byte(b1, off + 15, 115) + buf_set_byte(b1, off + 16, 117) + buf_set_byte(b1, off + 17, 109) + buf_set_byte(b1, off + 18, 115) + buf_set_byte(b1, off + 19, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_fail_malformed(b:int) -> int =
  let bm = put_fail_malformed(b, 4096) in
  let w = sys_write(2, bm + 4096, 20) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_open_tgt(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31647381901099334) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29117685486874213) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_fail_open_tgt(b:int) -> int =
  let bm = put_fail_open_tgt(b, 4096) in
  let w = sys_write(2, bm + 4096, 17) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_hash(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27417560669045062) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30807669101062259) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 97) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 99) + buf_set_byte(b1, off + 17, 104) + buf_set_byte(b1, off + 18, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_fail_hash(b:int) -> int =
  let bm = put_fail_hash(b, 4096) in
  let w = sys_write(2, bm + 4096, 19) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_empty(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30791961854689606) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30809909787980912) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 115) + buf_set_byte(b1, off + 15, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_fail_empty(b:int) -> int =
  let bm = put_fail_empty(b, 4096) in
  let w = sys_write(2, bm + 4096, 16) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_gate_pass_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 18384243601457479) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 83) + buf_set_byte(b0, off + 8, 83) + buf_set_byte(b0, off + 9, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_gate_pass_pfx(b:int) -> int =
  let bm = put_gate_pass_pfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_slash(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 47) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_slash(b:int) -> int =
  let bm = put_slash(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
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
fn put_ok_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 79) + buf_set_byte(buf, off + 1, 75) + buf_set_byte(buf, off + 2, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_ok_nl(b:int) -> int =
  let bm = put_ok_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_sp(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 79) + buf_set_byte(buf, off + 1, 75) + buf_set_byte(buf, off + 2, 32) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_ok_sp(b:int) -> int =
  let bm = put_ok_sp(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_mut(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27431120431762255) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 110) + buf_set_byte(b0, off + 10, 103) + buf_set_byte(b0, off + 11, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_ok_mut(b:int) -> int =
  let bm = put_ok_mut(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_ro(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28254586005375823) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 111) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 108) + buf_set_byte(b0, off + 10, 121) + buf_set_byte(b0, off + 11, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_ok_ro(b:int) -> int =
  let bm = put_ok_ro(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_nl(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2907397669143890) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_reject_nl(b:int) -> int =
  let bm = put_reject_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 111) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 116) + buf_set_byte(b0, off + 11, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reject_root(b:int) -> int =
  let bm = put_reject_root(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_empty(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 109) + buf_set_byte(b0, off + 9, 112) + buf_set_byte(b0, off + 10, 116) + buf_set_byte(b0, off + 11, 121) + buf_set_byte(b0, off + 12, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reject_empty(b:int) -> int =
  let bm = put_reject_empty(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_id(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 100) + buf_set_byte(b0, off + 9, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reject_id(b:int) -> int =
  let bm = put_reject_id(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_dup(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 100) + buf_set_byte(b0, off + 8, 117) + buf_set_byte(b0, off + 9, 112) + buf_set_byte(b0, off + 10, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reject_dup(b:int) -> int =
  let bm = put_reject_dup(b, 4096) in
  let w = sys_write(1, bm + 4096, 11) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_covered(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259039674003299) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_covered(b:int) -> int =
  let bm = put_covered(b, 4096) in
  let w = sys_write(1, bm + 4096, 8) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_scan(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 115) + buf_set_byte(buf, off + 1, 99) + buf_set_byte(buf, off + 2, 97) + buf_set_byte(buf, off + 3, 110) + buf_set_byte(buf, off + 4, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_scan(b:int) -> int =
  let bm = put_scan(b, 4096) in
  let w = sys_write(1, bm + 4096, 5) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_merkle(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2926266100639085) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_merkle(b:int) -> int =
  let bm = put_merkle(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 23731100146681172) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_r200_root(b:int) -> int =
  let bm = put_r200_root(b, 4096) in
  let w = sys_write(1, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_rec(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 22310488173921620) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 82) + buf_set_byte(b1, off + 15, 68) + buf_set_byte(b1, off + 16, 83) + buf_set_byte(b1, off + 17, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_r200_rec(b:int) -> int =
  let bm = put_r200_rec(b, 4096) in
  let w = sys_write(1, bm + 4096, 18) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_node(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 19496880801006932) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 32) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_r200_node(b:int) -> int =
  let bm = put_r200_node(b, 4096) in
  let w = sys_write(1, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_scan(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 22026805600798036) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 32) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;
effect(mmap, write)
fn emit_r200_scan(b:int) -> int =
  let bm = put_r200_scan(b, 4096) in
  let w = sys_write(1, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r400_node(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33335445042507828) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31364807817522273) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 27428835559499108) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 109) + buf_set_byte(b2, off + 22, 115) + buf_set_byte(b2, off + 23, 10) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;
effect(mmap, write)
fn emit_r400_node(b:int) -> int =
  let bm = put_r400_node(b, 4096) in
  let w = sys_write(1, bm + 4096, 24) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r400_scan(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33335445042507828) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27992605655133281) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 27428835559501409) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 109) + buf_set_byte(b2, off + 22, 115) + buf_set_byte(b2, off + 23, 10) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;
effect(mmap, write)
fn emit_r400_scan(b:int) -> int =
  let bm = put_r400_scan(b, 4096) in
  let w = sys_write(1, bm + 4096, 24) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r404(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30239134399606836) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 23440627684831086) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 31069348411499808) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199680920151399) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 97) + buf_set_byte(b3, off + 29, 116) + buf_set_byte(b3, off + 30, 105) + buf_set_byte(b3, off + 31, 111) + buf_set_byte(b3, off + 32, 110) + buf_set_byte(b3, off + 33, 10) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;
effect(mmap, write)
fn emit_r404(b:int) -> int =
  let bm = put_r404(b, 4096) in
  let w = sys_write(1, bm + 4096, 34) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_sp(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 32) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_sp(b:int) -> int =
  let bm = put_sp(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_dash(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 45) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_dash(b:int) -> int =
  let bm = put_dash(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_http11(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 13001928209617992) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 49) + buf_set_byte(b0, off + 8, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_http11(b:int) -> int =
  let bm = put_http11(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_ok(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 32) + buf_set_byte(buf, off + 1, 79) + buf_set_byte(buf, off + 2, 75) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_reason_ok(b:int) -> int =
  let bm = put_reason_ok(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_bad(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28519271724302880) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 113) + buf_set_byte(b0, off + 8, 117) + buf_set_byte(b0, off + 9, 101) + buf_set_byte(b0, off + 10, 115) + buf_set_byte(b0, off + 11, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reason_bad(b:int) -> int =
  let bm = put_reason_bad(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_nf(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31320827621232160) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 100) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reason_nf(b:int) -> int =
  let bm = put_reason_nf(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_cf(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29674059749868320) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_reason_cf(b:int) -> int =
  let bm = put_reason_cf(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_st(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32498765033394976) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_reason_st(b:int) -> int =
  let bm = put_reason_st(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_hdr_mid(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28556990311762445) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28552639590265966) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 29674102732169274) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 13350748695060835) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 27901462322312042) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 17297952656744808) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 2829284698125429) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 32772479322582883) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 29401385160502317) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 58) + buf_set_byte(b8, off + 64, 32) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;
effect(mmap, write)
fn emit_hdr_mid(b:int) -> int =
  let bm = put_hdr_mid(b, 4096) in
  let w = sys_write(1, bm + 4096, 65) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_hdr_end(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28543748692707853) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31369566809449261) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32419578933951084) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 3670227350089588) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 10) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;
effect(mmap, write)
fn emit_hdr_end(b:int) -> int =
  let bm = put_hdr_end(b, 4096) in
  let w = sys_write(1, bm + 4096, 29) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_slash_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 47) + buf_set_byte(buf, off + 1, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_slash_nl(b:int) -> int =
  let bm = put_slash_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 2) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_inv(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 30718345643832882) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 30506458769072698) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 33057252258636905) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 2952726169547621) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;
effect(mmap, write)
fn emit_rpc_inv(b:int) -> int =
  let bm = put_rpc_inv(b, 4096) in
  let w = sys_write(1, bm + 4096, 70) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_miss_m(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 30718345643832882) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 29681812079714874) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 29401376549267310) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 111) + buf_set_byte(b8, off + 64, 100) + buf_set_byte(b8, off + 65, 34) + buf_set_byte(b8, off + 66, 125) + buf_set_byte(b8, off + 67, 125) + buf_set_byte(b8, off + 68, 10) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;
effect(mmap, write)
fn emit_rpc_miss_m(b:int) -> int =
  let bm = put_rpc_miss_m(b, 4096) in
  let w = sys_write(1, bm + 4096, 69) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_init(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 9705638824537205) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 20673453404349811) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 9705638824207982) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9634068613128558) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 28539402215846759) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 32780205885383981) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 35322348490878825) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  let _c10 = buf_set_byte(b9, off + 70, 10) in
  let b10 = _c10 != 999999999 ? b9 : b9 in
  b10;
effect(mmap, write)
fn emit_rpc_init(b:int) -> int =
  let bm = put_rpc_init(b, 4096) in
  let w = sys_write(1, bm + 4096, 71) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_ping(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 35319861705206901) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 125) + buf_set_byte(b3, off + 29, 10) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;
effect(mmap, write)
fn emit_rpc_ping(b:int) -> int =
  let bm = put_rpc_ping(b, 4096) in
  let w = sys_write(1, bm + 4096, 30) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_tlist(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 9705638824537205) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 33054907647881076) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 35239563393922158) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = buf_set_byte(b5, off + 42, 125) + buf_set_byte(b5, off + 43, 10) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  b6;
effect(mmap, write)
fn emit_rpc_tlist(b:int) -> int =
  let bm = put_rpc_tlist(b, 4096) in
  let w = sys_write(1, bm + 4096, 44) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_unk_t(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 30718345677387314) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 31365130106511930) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 30521821965086327) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 34) + buf_set_byte(b8, off + 64, 125) + buf_set_byte(b8, off + 65, 125) + buf_set_byte(b8, off + 66, 10) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;
effect(mmap, write)
fn emit_rpc_unk_t(b:int) -> int =
  let bm = put_rpc_unk_t(b, 4096) in
  let w = sys_write(1, bm + 4096, 67) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_nometh(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 30718345660610098) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 31358571539931706) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 28746132082270308) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 35321958756152687) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  let _c10 = buf_set_byte(b9, off + 70, 10) in
  let b10 = _c10 != 999999999 ? b9 : b9 in
  b10;
effect(mmap, write)
fn emit_rpc_nometh(b:int) -> int =
  let bm = put_rpc_nometh(b, 4096) in
  let w = sys_write(1, bm + 4096, 71) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_call_p(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 9705638824537205) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 9634068730703732) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;
effect(mmap, write)
fn emit_rpc_call_p(b:int) -> int =
  let bm = put_rpc_call_p(b, 4096) in
  let w = sys_write(1, bm + 4096, 35) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_call_m(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27431120431885346) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 110) + buf_set_byte(b0, off + 10, 103) + buf_set_byte(b0, off + 11, 34) + buf_set_byte(b0, off + 12, 58) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_rpc_call_m(b:int) -> int =
  let bm = put_rpc_call_m(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_true_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2952727293686388) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_rpc_true_e(b:int) -> int =
  let bm = put_rpc_true_e(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_false_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 35322246770483558) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_rpc_false_e(b:int) -> int =
  let bm = put_rpc_false_e(b, 4096) in
  let w = sys_write(1, bm + 4096, 8) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_open(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32488848188777083) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 34) + buf_set_byte(b0, off + 8, 58) + buf_set_byte(b0, off + 9, 91) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_tl_open(b:int) -> int =
  let bm = put_tl_open(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_item_p(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9681669668610683) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 58) + buf_set_byte(b0, off + 8, 34) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_tl_item_p(b:int) -> int =
  let bm = put_tl_item_p(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_item_m(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27431120431885346) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 110) + buf_set_byte(b0, off + 10, 103) + buf_set_byte(b0, off + 11, 34) + buf_set_byte(b0, off + 12, 58) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;
effect(mmap, write)
fn emit_tl_item_m(b:int) -> int =
  let bm = put_tl_item_m(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_true(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 117) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 125) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_tl_true(b:int) -> int =
  let bm = put_tl_true(b, 4096) in
  let w = sys_write(1, bm + 4096, 5) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_false(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 102) + buf_set_byte(buf, off + 1, 97) + buf_set_byte(buf, off + 2, 108) + buf_set_byte(buf, off + 3, 115) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 125) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_tl_false(b:int) -> int =
  let bm = put_tl_false(b, 4096) in
  let w = sys_write(1, bm + 4096, 6) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_comma(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 44) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_tl_comma(b:int) -> int =
  let bm = put_tl_comma(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_close(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 93) + buf_set_byte(buf, off + 1, 125) + buf_set_byte(buf, off + 2, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;
effect(mmap, write)
fn emit_tl_close(b:int) -> int =
  let bm = put_tl_close(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn lit_selftest(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32763713042984237) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_verify(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28826387673918765) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_http_route(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31369261900657768) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 116) + buf_set_byte(b0, off + 9, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_http_resp(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554512133551208) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 115) + buf_set_byte(b0, off + 8, 112) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 110) + buf_set_byte(b0, off + 11, 115) + buf_set_byte(b0, off + 12, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_peer_url(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32216985398240624) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28263411883584876) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 97) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_cat_fn(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29114433883365731) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27424454630532653) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 27977521709278573) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 107) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn lit_pull_strat(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777736228205936) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 97) + buf_set_byte(b0, off + 9, 116) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 103) + buf_set_byte(b0, off + 12, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_batch_val(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33263973620277602) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28556934293056609) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_cl_chk(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32772479322582883) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29401385160502317) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 45) + buf_set_byte(b1, off + 15, 99) + buf_set_byte(b1, off + 16, 104) + buf_set_byte(b1, off + 17, 101) + buf_set_byte(b1, off + 18, 99) + buf_set_byte(b1, off + 19, 107) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_scope_chk(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27915936395649907) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 104) + buf_set_byte(b0, off + 8, 101) + buf_set_byte(b0, off + 9, 99) + buf_set_byte(b0, off + 10, 107) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_mcp_tlist(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31366267184112493) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32777993922114412) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_mcp_tchk(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31366267184112493) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30227109702217068) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_mcp_stdio(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28275535703466861) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31652093881053033) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 97) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 99) + buf_set_byte(b1, off + 17, 104) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_mcp_area(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554734347510637) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30227109702217057) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_mcp_kind(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31078156482929517) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30227109702217060) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_GET(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 71) + buf_set_byte(buf, off + 1, 69) + buf_set_byte(buf, off + 2, 84) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_POST(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 80) + buf_set_byte(buf, off + 1, 79) + buf_set_byte(buf, off + 2, 83) + buf_set_byte(buf, off + 3, 84) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_v1_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31366258623608367) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_v1_rec(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27977563786802735) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 111) + buf_set_byte(b0, off + 8, 114) + buf_set_byte(b0, off + 9, 100) + buf_set_byte(b0, off + 10, 115) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_v1_node(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28270016699921967) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_v1_scan(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27412419105093167) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 110) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_root(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 114) + buf_set_byte(buf, off + 1, 111) + buf_set_byte(buf, off + 2, 111) + buf_set_byte(buf, off + 3, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_prefix(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 112) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 101) + buf_set_byte(buf, off + 3, 102) + buf_set_byte(buf, off + 4, 105) + buf_set_byte(buf, off + 5, 120) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_after(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 97) + buf_set_byte(buf, off + 1, 102) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 114) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_dot_json(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 46) + buf_set_byte(buf, off + 1, 106) + buf_set_byte(buf, off + 2, 115) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 110) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_research(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27991785333810546) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 104) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_knowledge(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259014205730411) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 103) + buf_set_byte(b0, off + 8, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rpc20a(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31651016033397282) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13561591739589219) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 34) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_rpc20b(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31651016033397282) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13002971079647843) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 48) + buf_set_byte(b1, off + 15, 34) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_key_method(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28269992091151650) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 34) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_key_name(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 34) + buf_set_byte(buf, off + 1, 110) + buf_set_byte(buf, off + 2, 97) + buf_set_byte(buf, off + 3, 109) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 34) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_m_init(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30506403037277801) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 122) + buf_set_byte(b0, off + 9, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_m_ping(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 112) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 103) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_m_tlist(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30451470271737716) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_m_tcall(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27918195481341812) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 97) + buf_set_byte(b0, off + 8, 108) + buf_set_byte(b0, off + 9, 108) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_http_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 13281251946689640) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_https_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 13293591387731048) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 47) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_tool_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28815375544710261) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 105) + buf_set_byte(b1, off + 15, 110) + buf_set_byte(b1, off + 16, 100) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32474550241948789) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 121) + buf_set_byte(b1, off + 15, 110) + buf_set_byte(b1, off + 16, 99) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31630125311816821) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 26854967686750837) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 28259014205730411) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 103) + buf_set_byte(b3, off + 29, 101) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap)
fn lit_tool_3(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27408000661156981) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 103) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 110) + buf_set_byte(b1, off + 17, 100) + buf_set_byte(b1, off + 18, 97) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31911600288527477) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 117) + buf_set_byte(b1, off + 15, 97) + buf_set_byte(b1, off + 16, 108) + buf_set_byte(b1, off + 17, 105) + buf_set_byte(b1, off + 18, 116) + buf_set_byte(b1, off + 19, 121) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27408000661156981) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 100) + buf_set_byte(b1, off + 15, 118) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 99) + buf_set_byte(b1, off + 19, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 29382740489368421) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 108) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 116) + buf_set_byte(b1, off + 18, 101) + buf_set_byte(b1, off + 19, 100) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_8(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 111) + buf_set_byte(b1, off + 15, 109) + buf_set_byte(b1, off + 16, 112) + buf_set_byte(b1, off + 17, 97) + buf_set_byte(b1, off + 18, 114) + buf_set_byte(b1, off + 19, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_9(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29659800474842229) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 110) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 101) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_10(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 111) + buf_set_byte(b1, off + 15, 110) + buf_set_byte(b1, off + 16, 116) + buf_set_byte(b1, off + 17, 101) + buf_set_byte(b1, off + 18, 120) + buf_set_byte(b1, off + 19, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_11(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 118) + buf_set_byte(b1, off + 16, 105) + buf_set_byte(b1, off + 17, 101) + buf_set_byte(b1, off + 18, 119) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_12(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 105) + buf_set_byte(b1, off + 18, 110) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_13(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29096850521420917) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_14(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31630125311816821) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 111) + buf_set_byte(b1, off + 16, 112) + buf_set_byte(b1, off + 17, 111) + buf_set_byte(b1, off + 18, 115) + buf_set_byte(b1, off + 19, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_15(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28533900567999605) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28549272306020472) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 110) + buf_set_byte(b2, off + 22, 116) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn lit_tool_16(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 33318975172080757) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 114) + buf_set_byte(b1, off + 16, 105) + buf_set_byte(b1, off + 17, 102) + buf_set_byte(b1, off + 18, 121) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_17(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31348650335106165) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 98) + buf_set_byte(b1, off + 15, 115) + buf_set_byte(b1, off + 16, 101) + buf_set_byte(b1, off + 17, 114) + buf_set_byte(b1, off + 18, 118) + buf_set_byte(b1, off + 19, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_18(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28533900567999605) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 120) + buf_set_byte(b1, off + 15, 112) + buf_set_byte(b1, off + 16, 111) + buf_set_byte(b1, off + 17, 114) + buf_set_byte(b1, off + 18, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_19(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29659800474842229) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 109) + buf_set_byte(b1, off + 15, 112) + buf_set_byte(b1, off + 16, 111) + buf_set_byte(b1, off + 17, 114) + buf_set_byte(b1, off + 18, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_20(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32756025218659445) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 105) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 108) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_tool_21(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 33040777306467951) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 116) + buf_set_byte(b2, off + 22, 101) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn lit_area_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29099079475552620) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_area_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28548172761362275) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 114) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_area_2(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 112) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 111) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 102) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_area_3(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28549272340166002) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_area_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28542640877171827) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_area_5(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 97) + buf_set_byte(buf, off + 1, 103) + buf_set_byte(buf, off + 2, 101) + buf_set_byte(buf, off + 3, 110) + buf_set_byte(buf, off + 4, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_area_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31647734510677609) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_area_7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32778062763352933) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 109) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_area_8(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 111) + buf_set_byte(buf, off + 1, 116) + buf_set_byte(buf, off + 2, 104) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 114) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_kind_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27429995205849712) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 108) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_kind_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30787916450984560) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_kind_2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30796712510519397) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_kind_3(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 108) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 107) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_kind_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27987404449740389) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_kind_5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27433306441343599) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 110) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_kind_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31359671019860582) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 110) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_kind_7(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 109) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 110) + buf_set_byte(buf, off + 5, 103) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_kind_8(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 105) + buf_set_byte(buf, off + 1, 110) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 110) + buf_set_byte(buf, off + 5, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_kind_9(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 114) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 118) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 119) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_kind_10(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259022710859116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn find_tool(b:int, off:int, alen:int) -> int =
  let b0 = lit_tool_0(b, 4096) in cmp_buf_lit(b0, off, alen, 17) == 1 ? 0 :
  let b1 = lit_tool_1(b, 4096) in cmp_buf_lit(b1, off, alen, 17) == 1 ? 1 :
  let b2 = lit_tool_2(b, 4096) in cmp_buf_lit(b2, off, alen, 30) == 1 ? 2 :
  let b3 = lit_tool_3(b, 4096) in cmp_buf_lit(b3, off, alen, 19) == 1 ? 3 :
  let b4 = lit_tool_4(b, 4096) in cmp_buf_lit(b4, off, alen, 20) == 1 ? 4 :
  let b5 = lit_tool_5(b, 4096) in cmp_buf_lit(b5, off, alen, 20) == 1 ? 5 :
  let b6 = lit_tool_6(b, 4096) in cmp_buf_lit(b6, off, alen, 21) == 1 ? 6 :
  let b7 = lit_tool_7(b, 4096) in cmp_buf_lit(b7, off, alen, 20) == 1 ? 7 :
  let b8 = lit_tool_8(b, 4096) in cmp_buf_lit(b8, off, alen, 20) == 1 ? 8 :
  let b9 = lit_tool_9(b, 4096) in cmp_buf_lit(b9, off, alen, 19) == 1 ? 9 :
  let b10 = lit_tool_10(b, 4096) in cmp_buf_lit(b10, off, alen, 20) == 1 ? 10 :
  let b11 = lit_tool_11(b, 4096) in cmp_buf_lit(b11, off, alen, 19) == 1 ? 11 :
  let b12 = lit_tool_12(b, 4096) in cmp_buf_lit(b12, off, alen, 19) == 1 ? 12 :
  let b13 = lit_tool_13(b, 4096) in cmp_buf_lit(b13, off, alen, 16) == 1 ? 13 :
  let b14 = lit_tool_14(b, 4096) in cmp_buf_lit(b14, off, alen, 20) == 1 ? 14 :
  let b15 = lit_tool_15(b, 4096) in cmp_buf_lit(b15, off, alen, 23) == 1 ? 15 :
  let b16 = lit_tool_16(b, 4096) in cmp_buf_lit(b16, off, alen, 19) == 1 ? 16 :
  let b17 = lit_tool_17(b, 4096) in cmp_buf_lit(b17, off, alen, 20) == 1 ? 17 :
  let b18 = lit_tool_18(b, 4096) in cmp_buf_lit(b18, off, alen, 19) == 1 ? 18 :
  let b19 = lit_tool_19(b, 4096) in cmp_buf_lit(b19, off, alen, 19) == 1 ? 19 :
  let b20 = lit_tool_20(b, 4096) in cmp_buf_lit(b20, off, alen, 18) == 1 ? 20 :
  let b21 = lit_tool_21(b, 4096) in cmp_buf_lit(b21, off, alen, 23) == 1 ? 21 :
  (0 - 1);

fn tool_mutating(id:int) -> int =
  id == 1 ? 1 :
  id == 2 ? 1 :
  id == 5 ? 1 :
  id == 9 ? 1 :
  id == 11 ? 1 :
  id == 12 ? 1 :
  id == 14 ? 1 :
  id == 15 ? 1 :
  id == 16 ? 1 :
  id == 17 ? 1 :
  id == 19 ? 1 :
  id == 20 ? 1 :
  id == 21 ? 1 :
  0;

effect(mmap)
fn find_area(b:int, off:int, alen:int) -> int =
  let b0 = lit_area_0(b, 4096) in cmp_buf_lit(b0, off, alen, 8) == 1 ? 1 :
  let b1 = lit_area_1(b, 4096) in cmp_buf_lit(b1, off, alen, 8) == 1 ? 1 :
  let b2 = lit_area_2(b, 4096) in cmp_buf_lit(b2, off, alen, 5) == 1 ? 1 :
  let b3 = lit_area_3(b, 4096) in cmp_buf_lit(b3, off, alen, 7) == 1 ? 1 :
  let b4 = lit_area_4(b, 4096) in cmp_buf_lit(b4, off, alen, 7) == 1 ? 1 :
  let b5 = lit_area_5(b, 4096) in cmp_buf_lit(b5, off, alen, 5) == 1 ? 1 :
  let b6 = lit_area_6(b, 4096) in cmp_buf_lit(b6, off, alen, 7) == 1 ? 1 :
  let b7 = lit_area_7(b, 4096) in cmp_buf_lit(b7, off, alen, 9) == 1 ? 1 :
  let b8 = lit_area_8(b, 4096) in cmp_buf_lit(b8, off, alen, 5) == 1 ? 1 :
  0;

effect(mmap)
fn find_kind(b:int, off:int, alen:int) -> int =
  let b0 = lit_kind_0(b, 4096) in cmp_buf_lit(b0, off, alen, 8) == 1 ? 1 :
  let b1 = lit_kind_1(b, 4096) in cmp_buf_lit(b1, off, alen, 7) == 1 ? 1 :
  let b2 = lit_kind_2(b, 4096) in cmp_buf_lit(b2, off, alen, 10) == 1 ? 1 :
  let b3 = lit_kind_3(b, 4096) in cmp_buf_lit(b3, off, alen, 4) == 1 ? 1 :
  let b4 = lit_kind_4(b, 4096) in cmp_buf_lit(b4, off, alen, 8) == 1 ? 1 :
  let b5 = lit_kind_5(b, 4096) in cmp_buf_lit(b5, off, alen, 11) == 1 ? 1 :
  let b6 = lit_kind_6(b, 4096) in cmp_buf_lit(b6, off, alen, 8) == 1 ? 1 :
  let b7 = lit_kind_7(b, 4096) in cmp_buf_lit(b7, off, alen, 6) == 1 ? 1 :
  let b8 = lit_kind_8(b, 4096) in cmp_buf_lit(b8, off, alen, 6) == 1 ? 1 :
  let b9 = lit_kind_9(b, 4096) in cmp_buf_lit(b9, off, alen, 6) == 1 ? 1 :
  let b10 = lit_kind_10(b, 4096) in cmp_buf_lit(b10, off, alen, 7) == 1 ? 1 :
  0;

effect(mmap)
fn put_tool_by_id(b:int, dst:int, id:int) -> int =
  id == 0 ? lit_tool_0(b, dst) :
  id == 1 ? lit_tool_1(b, dst) :
  id == 2 ? lit_tool_2(b, dst) :
  id == 3 ? lit_tool_3(b, dst) :
  id == 4 ? lit_tool_4(b, dst) :
  id == 5 ? lit_tool_5(b, dst) :
  id == 6 ? lit_tool_6(b, dst) :
  id == 7 ? lit_tool_7(b, dst) :
  id == 8 ? lit_tool_8(b, dst) :
  id == 9 ? lit_tool_9(b, dst) :
  id == 10 ? lit_tool_10(b, dst) :
  id == 11 ? lit_tool_11(b, dst) :
  id == 12 ? lit_tool_12(b, dst) :
  id == 13 ? lit_tool_13(b, dst) :
  id == 14 ? lit_tool_14(b, dst) :
  id == 15 ? lit_tool_15(b, dst) :
  id == 16 ? lit_tool_16(b, dst) :
  id == 17 ? lit_tool_17(b, dst) :
  id == 18 ? lit_tool_18(b, dst) :
  id == 19 ? lit_tool_19(b, dst) :
  id == 20 ? lit_tool_20(b, dst) :
  id == 21 ? lit_tool_21(b, dst) :
  b;

fn tool_len(id:int) -> int =
  id == 0 ? 17 :
  id == 1 ? 17 :
  id == 2 ? 30 :
  id == 3 ? 19 :
  id == 4 ? 20 :
  id == 5 ? 20 :
  id == 6 ? 21 :
  id == 7 ? 20 :
  id == 8 ? 20 :
  id == 9 ? 19 :
  id == 10 ? 20 :
  id == 11 ? 19 :
  id == 12 ? 19 :
  id == 13 ? 16 :
  id == 14 ? 20 :
  id == 15 ? 23 :
  id == 16 ? 19 :
  id == 17 ? 20 :
  id == 18 ? 19 :
  id == 19 ? 19 :
  id == 20 ? 18 :
  id == 21 ? 23 :
  0;


effect(mmap, write)
fn tools_list_step(b:int, i:int) -> int =
  let b0 = i > 0 ? emit_tl_comma(b) : b in
  let b1 = emit_tl_item_p(b0) in
  let b2 = put_tool_by_id(b1, 15360, i) in
  let w1 = sys_write(1, b2 + 15360, tool_len(i)) in
  let b3 = w1 >= (0 - 1000000) ? emit_tl_item_m(b2) : b2 in
  tool_mutating(i) == 1 ? emit_tl_true(b3) : emit_tl_false(b3);

effect(mmap, write)
fn cmd_tools_list(b:int) -> int =
  let b0 = emit_tl_open(b) in
  let b1 = iterate(tools_list_step, 22, b0) in
  let _w = emit_tl_close(b1) in
  (_w != 0 ? 0 : 0);


effect(mmap)
fn is_http_scheme(b:int, off:int, len:int) -> int =
  let m1 = len >= 7 ? (
    to_low(buf_byte(b, off)) == 104 && to_low(buf_byte(b, off + 1)) == 116 &&
    to_low(buf_byte(b, off + 2)) == 116 && to_low(buf_byte(b, off + 3)) == 112 &&
    buf_byte(b, off + 4) == 58 && buf_byte(b, off + 5) == 47 && buf_byte(b, off + 6) == 47 ? 1 : 0
  ) : 0 in
  let m2 = len >= 8 ? (
    to_low(buf_byte(b, off)) == 104 && to_low(buf_byte(b, off + 1)) == 116 &&
    to_low(buf_byte(b, off + 2)) == 116 && to_low(buf_byte(b, off + 3)) == 112 &&
    to_low(buf_byte(b, off + 4)) == 115 && buf_byte(b, off + 5) == 58 &&
    buf_byte(b, off + 6) == 47 && buf_byte(b, off + 7) == 47 ? 1 : 0
  ) : 0 in
  (m1 == 1 || m2 == 1) ? 1 : 0;

// Substring search: needle in 4096 (len ndl_len), hay at s_hay_off (len s_hay_len)
effect(mmap)
fn substr_step(b:int, i:int) -> int =
  let h_off = rd64(b, 2024) in
  let h_len = rd64(b, 2032) in
  let n_len = rd64(b, 2040) in
  (rd64(b, 2048) != 0 || i + n_len > h_len) ? b : (
    let ok = cmp_buf_eq(b, h_off + i, 4096, n_len) in
    let z = ok == 1 ? wr64(b, 2048, 1) : 0 in
    z != 999999999 ? b : b
  );

effect(mmap)
fn hay_contains(b:int, h_off:int, h_len:int, n_len:int) -> int =
  n_len > h_len ? 0 : (
    let z = wr64(b, 2024, h_off) + wr64(b, 2032, h_len) + wr64(b, 2040, n_len) + wr64(b, 2048, 0) in
    let b1 = z != 999999999 ? iterate(substr_step, h_len - n_len + 1, b) : b in
    rd64(b1, 2048)
  );

// Query param lookup: query at h_off (h_len), key in 4096 (klen)
// Sets 2016=present, 2000=voff, 2008=vlen
effect(mmap)
fn q_scan_end_step(b:int, i:int) -> int =
  let cur = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || cur + i >= end) ? 0 :
    (buf_byte(b, cur + i) == 38 ? (wr64(b, 1848, cur + i) + wr64(b, 1840, 1)) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn q_scan_eq_step(b:int, i:int) -> int =
  let cur = rd64(b, 2064) in
  let amp = rd64(b, 1848) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || cur + i >= amp) ? 0 :
    (buf_byte(b, cur + i) == 61 ? (wr64(b, 1856, cur + i) + wr64(b, 1840, 1)) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn q_iter_step(b:int, _k:int) -> int =
  let cur = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  (rd64(b, 2016) != 0 || cur >= end) ? b : (
    let z0 = wr64(b, 1840, 0) + wr64(b, 1848, end) in
    let b1 = z0 != 999999999 ? iterate(q_scan_end_step, end - cur, b) : b in
    let amp = rd64(b1, 1848) in
    let z1 = wr64(b1, 1840, 0) + wr64(b1, 1856, amp) in
    let b2 = z1 != 999999999 ? iterate(q_scan_eq_step, amp - cur, b1) : b1 in
    let eq = rd64(b2, 1856) in
    let klen = rd64(b2, 1992) in
    let hit = (eq - cur == klen) ? cmp_buf_eq(b2, cur, 4096, klen) : 0 in
    let vs = eq < amp ? eq + 1 : amp in
    let z2 = (hit == 1 ? (wr64(b2, 2016, 1) + wr64(b2, 2000, vs) + wr64(b2, 2008, amp - vs)) : 0) +
             wr64(b2, 2064, amp < end ? amp + 1 : end) in
    z2 != 999999999 ? b2 : b2
  );

effect(mmap)
fn get_qparam(b:int, q_off:int, q_len:int, k_len:int) -> int =
  let z = wr64(b, 2064, q_off) + wr64(b, 2032, q_off + q_len) + wr64(b, 1992, k_len) +
          wr64(b, 2016, 0) + wr64(b, 2000, 0) + wr64(b, 2008, 0) in
  z != 999999999 ? (q_len > 0 ? iterate(q_iter_step, 16, b) : b) : b;

// JSON string extract: json at h_off (h_len), key (quoted e.g. "method") at 4096 (k_len)
// Extracts value to dst=15360, sets 2016=found, 2008=len
effect(mmap)
fn j_skip_ws_step(b:int, _i:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  (p < end && is_ws(buf_byte(b, p)) == 1) ? (let z = wr64(b, 2064, p + 1) in z != 999999999 ? b : b) : b;

effect(mmap)
fn j_copy_val_step(b:int, _i:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let done = rd64(b, 2048) in
  let j = rd64(b, 2008) in
  (done != 0 || p >= end) ? b : (
    let c = buf_byte(b, p) in
    c == 34 ? (let z = wr64(b, 2048, 1) + wr64(b, 2016, 1) in z != 999999999 ? b : b) : (
      (c == 92 && p + 1 < end) ? (
        let z = buf_set_byte(b, 15360 + j, buf_byte(b, p + 1)) + wr64(b, 2008, j + 1) + wr64(b, 2064, p + 2) in
        z != 999999999 ? b : b
      ) : (
        let z = buf_set_byte(b, 15360 + j, c) + wr64(b, 2008, j + 1) + wr64(b, 2064, p + 1) in
        z != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn j_find_step(b:int, i:int) -> int =
  let h_off = rd64(b, 2024) in
  let h_end = rd64(b, 2032) in
  let k_len = rd64(b, 1992) in
  (rd64(b, 2016) != 0 || h_off + i + k_len > h_end) ? b : (
    cmp_buf_eq(b, h_off + i, 4096, k_len) == 0 ? b : (
      let z0 = wr64(b, 2064, h_off + i + k_len) in
      let b1 = z0 != 999999999 ? iterate(j_skip_ws_step, 32, b) : b in
      let p1 = rd64(b1, 2064) in
      (p1 < h_end && buf_byte(b1, p1) == 58) ? (
        let z1 = wr64(b1, 2064, p1 + 1) in
        let b2 = z1 != 999999999 ? iterate(j_skip_ws_step, 32, b1) : b1 in
        let p2 = rd64(b2, 2064) in
        (p2 < h_end && buf_byte(b2, p2) == 34) ? (
          let z2 = wr64(b2, 2064, p2 + 1) + wr64(b2, 2008, 0) + wr64(b2, 2048, 0) in
          z2 != 999999999 ? iterate(j_copy_val_step, 63, b2) : b2
        ) : b2
      ) : b1
    )
  );

effect(mmap)
fn json_extract_str(b:int, h_off:int, h_len:int, k_len:int) -> int =
  let z = wr64(b, 2024, h_off) + wr64(b, 2032, h_off + h_len) + wr64(b, 1992, k_len) + wr64(b, 2016, 0) + wr64(b, 2008, 0) in
  z != 999999999 ? (h_len >= k_len ? iterate(j_find_step, h_len - k_len + 1, b) : b) : b;

effect(mmap, openat, read, close, write)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let slen = rd64(b1, 1808) in
  let z0 = wr64(b1, 1960, 0) in
  let b2 = z0 != 999999999 ? iterate(find_last_slash_step, slen, b1) : b1 in
  let dlen = rd64(b2, 1960) in
  let z1 = wr64(b2, 1864, 9216) + wr64(b2, 1872, 13312) in
  let b3 = z1 != 999999999 ? (dlen > 0 ? iterate(copy_buf_step, dlen, b2) : b2) : b2 in
  let b4 = read_file_nofollow(b3, 9216, 65536, 65535) in
  let st = rd64(b4, 1896) in
  st == 3 ? (let _e = emit_fail_open_sums(b4) in (_e != 0 ? 1 : 1)) : (
    let tot = rd64(b4, 1888) in
    (st != 1 || tot <= 0) ? (let _e = emit_fail_read_sums(b4) in (_e != 0 ? 1 : 1)) : (
      let z2 = wr64(b4, 1920, 0) + wr64(b4, 1928, tot) + wr64(b4, 1936, 0) + wr64(b4, 1944, 0) + wr64(b4, 1952, 0) in
      let b5 = z2 != 999999999 ? iterate(verify_line_iter, 256, b4) : b4 in
      let fail = rd64(b5, 1952) in
      let ok = rd64(b5, 1936) in
      let total = rd64(b5, 1944) in
      fail == 1 ? (let _e = emit_fail_malformed(b5) in (_e != 0 ? 1 : 1)) :
      fail == 2 ? (let _e = emit_fail_open_tgt(b5) in (_e != 0 ? 1 : 1)) :
      fail == 3 ? (let _e = emit_fail_hash(b5) in (_e != 0 ? 1 : 1)) :
      total == 0 ? (let _e = emit_fail_empty(b5) in (_e != 0 ? 1 : 1)) : (
        let b6 = emit_gate_pass_pfx(b5) in
        let b7 = emit_u64(b6, 1, ok) in
        let b8 = emit_slash(b7) in
        let b9 = emit_u64(b8, 1, total) in
        let _w = emit_nl(b9) in
        (_w != 0 ? 0 : 0)
      )
    )
  );

effect(mmap)
fn find_qmark_step(b:int, i:int) -> int =
  let z = (rd64(b, 1840) == 0 && buf_byte(b, 10240 + i) == 63) ? (wr64(b, 1840, 1) + wr64(b, 1848, i)) : 0 in
  z != 999999999 ? b : b;

effect(mmap, write)
fn cmd_http_route(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let mlen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 1024) in
  let tlen = rd64(b2, 1808) in
  let z0 = wr64(b2, 1840, 0) + wr64(b2, 1848, tlen) in
  let b3 = z0 != 999999999 ? iterate(find_qmark_step, tlen, b2) : b2 in
  let plen = rd64(b3, 1848) in
  let has_q = rd64(b3, 1840) in
  let q_off = has_q == 1 ? 10240 + plen + 1 : 10240 + tlen in
  let q_len = has_q == 1 ? tlen - plen - 1 : 0 in
  let bg = lit_GET(b3, 4096) in
  let is_get = (mlen == 3 && buf_byte(bg, 9216) == 71 && buf_byte(bg, 9217) == 69 && buf_byte(bg, 9218) == 84) ? 1 : 0 in
  let bp = lit_POST(bg, 4096) in
  let is_post = (mlen == 4 && buf_byte(bp, 9216) == 80 && buf_byte(bp, 9217) == 79 && buf_byte(bp, 9218) == 83 && buf_byte(bp, 9219) == 84) ? 1 : 0 in
  let br = lit_v1_root(bp, 4096) in
  (is_get == 1 && cmp_buf_lit(br, 10240, plen, 8) == 1) ? (let _w = emit_r200_root(br) in (_w != 0 ? 0 : 0)) : (
    let bc = lit_v1_rec(br, 4096) in
    (is_post == 1 && cmp_buf_lit(bc, 10240, plen, 11) == 1) ? (let _w = emit_r200_rec(bc) in (_w != 0 ? 0 : 0)) : (
      let bn = lit_v1_node(bc, 4096) in
      (is_get == 1 && cmp_buf_lit(bn, 10240, plen, 8) == 1) ? (
        let bk1 = lit_root(bn, 4096) in
        let bq1 = get_qparam(bk1, q_off, q_len, 4) in
        let pr = rd64(bq1, 2016) in
        let r_off = rd64(bq1, 2000) in
        let r_len = rd64(bq1, 2008) in
        let r_ok = (pr == 1 && is_hex64(bq1, r_off, r_len) == 1) ? 1 : 0 in
        let bk2 = lit_prefix(bq1, 4096) in
        let bq2 = get_qparam(bk2, q_off, q_len, 6) in
        let pp = rd64(bq2, 2016) in
        let p_off = rd64(bq2, 2000) in
        let p_len = rd64(bq2, 2008) in
        let p_ok = (pp == 1 && is_hex_pref(bq2, p_off, p_len) == 1) ? 1 : 0 in
        (r_ok == 1 && p_ok == 1) ? (
          let be = emit_r200_node(bq2) in
          let w1 = sys_write(1, be + r_off, r_len) in
          let be2 = w1 >= (0 - 1000000) ? emit_sp(be) : be in
          let w2 = p_len > 0 ? sys_write(1, be2 + p_off, p_len) : 0 in
          let _w = w2 >= (0 - 1000000) ? emit_nl(be2) : be2 in
          (_w != 0 ? 0 : 0)
        ) : (let _w = emit_r400_node(bq2) in (_w != 0 ? 1 : 1))
      ) : (
        let bs = lit_v1_scan(bn, 4096) in
        (is_get == 1 && cmp_buf_lit(bs, 10240, plen, 8) == 1) ? (
          let bk1 = lit_root(bs, 4096) in
          let bq1 = get_qparam(bk1, q_off, q_len, 4) in
          let pr = rd64(bq1, 2016) in
          let r_off = rd64(bq1, 2000) in
          let r_len = rd64(bq1, 2008) in
          let r_ok = (pr == 1 && is_hex64(bq1, r_off, r_len) == 1) ? 1 : 0 in
          let bk2 = lit_after(bq1, 4096) in
          let bq2 = get_qparam(bk2, q_off, q_len, 5) in
          let pa = rd64(bq2, 2016) in
          let a_off = rd64(bq2, 2000) in
          let a_len = rd64(bq2, 2008) in
          let a_ok = (pa == 0 || is_hex64(bq2, a_off, a_len) == 1) ? 1 : 0 in
          (r_ok == 1 && a_ok == 1) ? (
            let be = emit_r200_scan(bq2) in
            let w1 = sys_write(1, be + r_off, r_len) in
            let be2 = w1 >= (0 - 1000000) ? emit_sp(be) : be in
            let be3 = pa == 1 ? (let w2 = sys_write(1, be2 + a_off, a_len) in w2 >= (0 - 1000000) ? be2 : be2) : emit_dash(be2) in
            let _w = emit_nl(be3) in
            (_w != 0 ? 0 : 0)
          ) : (let _w = emit_r400_scan(bq2) in (_w != 0 ? 1 : 1))
        ) : (let _w = emit_r404(bs) in (_w != 0 ? 1 : 1))
      )
    )
  );

effect(mmap, write)
fn cmd_http_resp(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let slen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 1024) in
  let blen = rd64(b2, 1808) in
  let b3 = parse_u64(b2, 9216, slen) in
  let status = rd64(b3, 1968) in
  let ok = rd64(b3, 1976) in
  (ok == 0 || status < 100 || status > 599) ? 1 : (
    let b4 = emit_http11(b3) in
    let b5 = emit_u64(b4, 1, status) in
    let b6 = status == 200 ? emit_reason_ok(b5) :
             status == 400 ? emit_reason_bad(b5) :
             status == 404 ? emit_reason_nf(b5) :
             status == 409 ? emit_reason_cf(b5) : emit_reason_st(b5) in
    let b7 = emit_hdr_mid(b6) in
    let b8 = emit_u64(b7, 1, blen) in
    let b9 = emit_hdr_end(b8) in
    let _w = blen > 0 ? sys_write(1, b9 + 10240, blen) : 0 in
    (_w != 0 ? 0 : 0)
  );

effect(mmap)
fn url_trim_step(b:int, _i:int) -> int =
  let l = rd64(b, 1856) in
  (l > 0 && buf_byte(b, 9216 + l - 1) == 47) ? (let z = wr64(b, 1856, l - 1) in z != 999999999 ? b : b) : b;

effect(mmap)
fn url_check2_step(b:int, i:int) -> int =
  let start = rd64(b, 1856) in
  let c = buf_byte(b, 9216 + start + i) in
  let in_auth = rd64(b, 1840) in
  let z = (c == 63 || c == 35) ? wr64(b, 1848, 1) :
    (in_auth == 1 ? (c == 47 ? wr64(b, 1840, 0) : (c == 64 ? wr64(b, 1848, 1) : 0)) : 0) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn cmd_peer_url2(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let ulen = rd64(b1, 1808) in
  is_http_scheme(b1, 9216, ulen) == 0 ? (let _w = emit_reject_nl(b1) in (_w != 0 ? 1 : 1)) : (
    let start = (buf_byte(b1, 9216 + 4) == 58) ? 7 : 8 in
    let z0 = wr64(b1, 1840, 1) + wr64(b1, 1848, 0) + wr64(b1, 1856, start) in
    let b2 = z0 != 999999999 ? iterate(url_check2_step, ulen - start, b1) : b1 in
    rd64(b2, 1848) == 1 ? (let _w = emit_reject_nl(b2) in (_w != 0 ? 1 : 1)) : (
      let z2 = wr64(b2, 1856, ulen) in
      let b4 = z2 != 999999999 ? iterate(url_trim_step, 16, b2) : b2 in
      let tlen = rd64(b4, 1856) in
      let be = emit_ok_sp(b4) in
      let w1 = tlen > 0 ? sys_write(1, be + 9216, tlen) : 0 in
      let _w = w1 >= (0 - 1000000) ? emit_slash_nl(be) : be in
      (_w != 0 ? 0 : 0)
    )
  );

effect(mmap, write)
fn cmd_cat_fn(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let nlen = rd64(b1, 1808) in
  let bj = lit_dot_json(b1, 4096) in
  (nlen != 69 || cmp_buf_eq(bj, 9216 + 64, 4096, 5) == 0 || is_hex64(bj, 9216, 64) == 0) ?
    (let _w = emit_reject_nl(bj) in (_w != 0 ? 1 : 1)) : (
      let be = emit_ok_sp(bj) in
      let w1 = sys_write(1, be + 9216, 64) in
      let _w = w1 >= (0 - 1000000) ? emit_nl(be) : be in
      (_w != 0 ? 0 : 0)
    );

effect(mmap, write)
fn cmd_pull_strat(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let b1p = parse_u64(b1, 9216, rd64(b1, 1808)) in
  let rcount = rd64(b1p, 1968) in
  let ok1 = rd64(b1p, 1976) in
  let b2 = copy_argv_z(b1p, 3, 9216, 1024) in
  let b2p = parse_u64(b2, 9216, rd64(b2, 1808)) in
  let ksize = rd64(b2p, 1968) in
  let ok2 = rd64(b2p, 1976) in
  let b3 = copy_argv_z(b2p, 4, 9216, 1024) in
  let b3p = parse_i64(b3, 9216, rd64(b3, 1808)) in
  let mraw = rd64(b3p, 1968) in
  let mneg = rd64(b3p, 1984) in
  let ok3 = rd64(b3p, 1976) in
  let b4 = copy_argv_z(b3p, 5, 9216, 1024) in
  let b4p = parse_u64(b4, 9216, rd64(b4, 1808)) in
  let cov = rd64(b4p, 1968) in
  let ok4 = rd64(b4p, 1976) in
  (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? 1 : (
    cov != 0 ? (let _w = emit_covered(b4p) in (_w != 0 ? 0 : 0)) : (
      let thr = rcount / 16 in
      (rcount >= 64 && rcount <= 2048 && ksize <= thr && (mneg == 1 || mraw <= thr)) ?
        (let _w = emit_scan(b4p) in (_w != 0 ? 0 : 0)) :
        (let _w = emit_merkle(b4p) in (_w != 0 ? 0 : 0))
    )
  );

effect(mmap)
fn batch_dup_step(b:int, j:int) -> int =
  let cur_off = rd64(b, 1848) in
  let z = cmp_buf_eq(b, 16384 + j * 64, cur_off, 64) == 1 ? wr64(b, 2072, 3) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn batch_comma_step(b:int, i:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || p + i >= end) ? 0 :
    (buf_byte(b, 10240 + p + i) == 44 ? (wr64(b, 1856, p + i) + wr64(b, 1840, 1)) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn batch_iter_step(b:int, _k:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let cnt = rd64(b, 2056) in
  (rd64(b, 2072) != 0 || p >= end) ? b : (
    let z0 = wr64(b, 1840, 0) + wr64(b, 1856, end) in
    let b1 = z0 != 999999999 ? iterate(batch_comma_step, end - p, b) : b in
    let c = rd64(b1, 1856) in
    (c - p != 64 || cnt >= 64) ? (let z = wr64(b1, 2072, 2) in z != 999999999 ? b1 : b1) : (
      is_hex64(b1, 10240 + p, 64) == 0 ? (let z = wr64(b1, 2072, 2) in z != 999999999 ? b1 : b1) : (
        let z1 = wr64(b1, 1848, 10240 + p) in
        let b2 = z1 != 999999999 ? (cnt > 0 ? iterate(batch_dup_step, cnt, b1) : b1) : b1 in
        rd64(b2, 2072) != 0 ? b2 : (
          let z2 = wr64(b2, 1864, 10240 + p) + wr64(b2, 1872, 16384 + cnt * 64) in
          let b3 = z2 != 999999999 ? iterate(copy_buf_step, 64, b2) : b2 in
          let z3 = wr64(b3, 2056, cnt + 1) + wr64(b3, 2064, c < end ? c + 1 : end) in
          z3 != 999999999 ? b3 : b3
        )
      )
    )
  );

effect(mmap, write)
fn cmd_batch_val(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let rlen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 8192) in
  let clen = rd64(b2, 1808) in
  is_hex64(b2, 9216, rlen) == 0 ? (let _w = emit_reject_root(b2) in (_w != 0 ? 1 : 1)) : (
    clen == 0 ? (let _w = emit_reject_empty(b2) in (_w != 0 ? 1 : 1)) : (
      let z0 = wr64(b2, 2064, 0) + wr64(b2, 2032, clen) + wr64(b2, 2056, 0) + wr64(b2, 2072, 0) in
      let b3 = z0 != 999999999 ? iterate(batch_iter_step, 65, b2) : b2 in
      let fail = rd64(b3, 2072) in
      fail == 2 ? (let _w = emit_reject_id(b3) in (_w != 0 ? 1 : 1)) :
      fail == 3 ? (let _w = emit_reject_dup(b3) in (_w != 0 ? 1 : 1)) : (
        let be = emit_ok_sp(b3) in
        let be2 = emit_u64(be, 1, rd64(b3, 2056)) in
        let _w = emit_nl(be2) in
        (_w != 0 ? 0 : 0)
      )
    )
  );

effect(mmap, write)
fn cmd_stdio(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let jlen = rd64(b1, 1808) in
  let ba = lit_rpc20a(b1, 4096) in
  let h1 = hay_contains(ba, 9216, jlen, 15) in
  let bb = lit_rpc20b(ba, 4096) in
  let h2 = hay_contains(bb, 9216, jlen, 16) in
  (h1 == 0 && h2 == 0) ? (let _w = emit_rpc_inv(bb) in (_w != 0 ? 1 : 1)) : (
    let bm = lit_key_method(bb, 4096) in
    let be = json_extract_str(bm, 9216, jlen, 8) in
    rd64(be, 2016) == 0 ? (let _w = emit_rpc_miss_m(be) in (_w != 0 ? 1 : 1)) : (
      let mlen = rd64(be, 2008) in
      let b_i = lit_m_init(be, 4096) in
      cmp_buf_lit(b_i, 15360, mlen, 10) == 1 ? (let _w = emit_rpc_init(b_i) in (_w != 0 ? 0 : 0)) : (
        let b_p = lit_m_ping(b_i, 4096) in
        cmp_buf_lit(b_p, 15360, mlen, 4) == 1 ? (let _w = emit_rpc_ping(b_p) in (_w != 0 ? 0 : 0)) : (
          let b_l = lit_m_tlist(b_p, 4096) in
          cmp_buf_lit(b_l, 15360, mlen, 10) == 1 ? (let _w = emit_rpc_tlist(b_l) in (_w != 0 ? 0 : 0)) : (
            let b_c = lit_m_tcall(b_l, 4096) in
            cmp_buf_lit(b_c, 15360, mlen, 10) == 1 ? (
              let bk = lit_key_name(b_c, 4096) in
              let bn = json_extract_str(bk, 9216, jlen, 6) in
              let nlen = rd64(bn, 2008) in
              let found = rd64(bn, 2016) in
              let tid = found == 1 ? find_tool(bn, 15360, nlen) : (0 - 1) in
              tid < 0 ? (let _w = emit_rpc_unk_t(bn) in (_w != 0 ? 1 : 1)) : (
                let o1 = emit_rpc_call_p(bn) in
                let w1 = sys_write(1, o1 + 15360, nlen) in
                let o2 = w1 >= (0 - 1000000) ? emit_rpc_call_m(o1) : o1 in
                let _w = tool_mutating(tid) == 1 ? emit_rpc_true_e(o2) : emit_rpc_false_e(o2) in
                (_w != 0 ? 0 : 0)
              )
            ) : (let _w = emit_rpc_nometh(b_c) in (_w != 0 ? 1 : 1))
          )
        )
      )
    )
  );

effect(mmap, openat, read, close, write)
fn dispatch_cmd(b:int, argc:int, clen:int) -> int =
  let b0 = lit_selftest(b, 4096) in
  cmp_buf_lit(b0, 8192, clen, 10) == 1 ? (let _w = emit_selftest_ok(b0) in (_w != 0 ? 0 : 0)) : (
  let b1 = lit_verify(b0, 4096) in
  (cmp_buf_lit(b1, 8192, clen, 8) == 1 && argc == 3) ? cmd_verify(b1) : (
  let b2 = lit_http_route(b1, 4096) in
  (cmp_buf_lit(b2, 8192, clen, 10) == 1 && argc == 4) ? cmd_http_route(b2) : (
  let b3 = lit_http_resp(b2, 4096) in
  (cmp_buf_lit(b3, 8192, clen, 13) == 1 && argc == 4) ? cmd_http_resp(b3) : (
  let b4 = lit_peer_url(b3, 4096) in
  (cmp_buf_lit(b4, 8192, clen, 17) == 1 && argc == 3) ? cmd_peer_url2(b4) : (
  let b5 = lit_cat_fn(b4, 4096) in
  (cmp_buf_lit(b5, 8192, clen, 22) == 1 && argc == 3) ? cmd_cat_fn(b5) : (
  let b6 = lit_pull_strat(b5, 4096) in
  (cmp_buf_lit(b6, 8192, clen, 13) == 1 && argc == 6) ? cmd_pull_strat(b6) : (
  let b7 = lit_batch_val(b6, 4096) in
  (cmp_buf_lit(b7, 8192, clen, 14) == 1 && argc == 4) ? cmd_batch_val(b7) : (
  let b8 = lit_cl_chk(b7, 4096) in
  (cmp_buf_lit(b8, 8192, clen, 20) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b8, 2, 9216, 1024) in
    let bp = parse_u64(ba, 9216, rd64(ba, 1808)) in
    (rd64(bp, 1976) == 1 && rd64(bp, 1968) <= 67108864) ? (let _w = emit_ok_nl(bp) in (_w != 0 ? 0 : 0)) : (let _w = emit_reject_nl(bp) in (_w != 0 ? 1 : 1))
  ) : (
  let b9 = lit_scope_chk(b8, 4096) in
  (cmp_buf_lit(b9, 8192, clen, 11) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b9, 2, 9216, 1024) in
    let sl = rd64(ba, 1808) in
    let br = lit_research(ba, 4096) in
    let m1 = cmp_buf_lit(br, 9216, sl, 8) in
    let bk = lit_knowledge(br, 4096) in
    let m2 = cmp_buf_lit(bk, 9216, sl, 9) in
    (m1 == 1 || m2 == 1) ? (
      let o1 = emit_ok_sp(bk) in
      let w1 = sys_write(1, o1 + 9216, sl) in
      let _w = w1 >= (0 - 1000000) ? emit_nl(o1) : o1 in (_w != 0 ? 0 : 0)
    ) : (let _w = emit_reject_nl(bk) in (_w != 0 ? 1 : 1))
  ) : (
  let b10 = lit_mcp_tlist(b9, 4096) in
  cmp_buf_lit(b10, 8192, clen, 14) == 1 ? cmd_tools_list(b10) : (
  let b11 = lit_mcp_tchk(b10, 4096) in
  (cmp_buf_lit(b11, 8192, clen, 14) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b11, 2, 9216, 1024) in
    let tid = find_tool(ba, 9216, rd64(ba, 1808)) in
    tid < 0 ? (let _w = emit_reject_nl(ba) in (_w != 0 ? 1 : 1)) :
      (tool_mutating(tid) == 1 ? (let _w = emit_ok_mut(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_ok_ro(ba) in (_w != 0 ? 0 : 0)))
  ) : (
  let b12 = lit_mcp_stdio(b11, 4096) in
  (cmp_buf_lit(b12, 8192, clen, 18) == 1 && argc == 3) ? cmd_stdio(b12) : (
  let b13 = lit_mcp_area(b12, 4096) in
  (cmp_buf_lit(b13, 8192, clen, 14) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b13, 2, 9216, 1024) in
    find_area(ba, 9216, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_reject_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (
  let b14 = lit_mcp_kind(b13, 4096) in
  (cmp_buf_lit(b14, 8192, clen, 14) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b14, 2, 9216, 1024) in
    find_kind(ba, 9216, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_reject_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (let _w = emit_err_unknown(b14) in (_w != 0 ? 2 : 2))))))))))))))));

effect(mmap, openat, read, close, write)
fn main() -> int =
  let argc = cli_argc() in
  let b = sys_mmap_rw(2097152) in
  argc < 2 ? (let _w = emit_err_usage(b) in (_w != 0 ? 2 : 2)) : (
    let b1 = copy_argv_z(b, 1, 8192, 1024) in
    dispatch_cmd(b1, argc, rd64(b1, 1808))
  );
