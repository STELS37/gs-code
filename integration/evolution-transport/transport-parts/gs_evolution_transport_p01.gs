// Pure-GS zero-libc replacement for integration/evolution-transport/gs_evolution_transport.c
// Built with: gs_driver_p3.elf --det-compile gs_evolution_transport.gs gs_evolution_transport.elf --cli --no-isolate
// Pure-GS zero-libc replacement for integration/zero-libc-common/gs_int_sha256_verify.c
// SHA256SUMS verifier with O_NOFOLLOW=0400000 and constant-time compare.

fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v);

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
  (wr64(b, 512 + i * 8, w & 4294967295) & 0) + (b);

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  (wr64(b, 512 + i * 8, w) & 0) + (b);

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
  b + (z & 0);

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  (wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) & 0) + (b);

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  (wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) & 0) + (b);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = iterate(sha_load_w, 16, b) + (z0 & 0) in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b + (z & 0);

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
  b + (z & 0);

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
  b + (z & 0);

effect(mmap)
fn sha256_buf_hex(b:int, src:int, slen:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = iterate(sha_full_blk_step, nblk, b) + (z0 & 0) in
  let b2 = iterate(sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + wr64(b2, 168, rem + 1) in
  let b3 = iterate(sha_zero_tail, 64, b2) + (z1 & 0) in
  let b4 = (rem + 1) > 56 ?
    (let bc = sha_compress(b3, 1024) in
     wr64(bc, 168, 0) != 999999999 ? iterate(sha_zero_tail, 64, bc) : bc) : b3 in
  let bits = slen * 8 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  let b5 = (z2 & 0) + (sha_compress(b4, 1024)) in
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
  b + (z & 0);

effect(mmap)
fn copy_argv_z(b:int, aidx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, aidx) + wr64(b, 1824, dst) + wr64(b, 1832, cap - 1) in
  let b1 = iterate(copy_argv_step, cap, b) + (z & 0) in
  let n = rd64(b1, 1808) in
  let z2 = buf_set_byte(b1, dst + n, 0) in
  b1 + (z2 & 0);

effect(mmap)
fn copy_buf_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1872) + i, buf_byte(b, rd64(b, 1864) + i)) in
  b + (z & 0);

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1856) + i) ? wr64(b, 1840, 0) : 0 in
  b + (z & 0);

effect(mmap)
fn cmp_buf_eq(b:int, off1:int, off2:int, len:int) -> int =
  let z = wr64(b, 1840, 1) + wr64(b, 1848, off1) + wr64(b, 1856, off2) in
  let b1 = iterate(cmp_eq_step, len, b) + (z & 0) in
  rd64(b1, 1840);

effect(mmap)
fn cmp_buf_lit(b:int, off:int, alen:int, lit_len:int) -> int =
  alen != lit_len ? 0 : cmp_buf_eq(b, off, 4096, lit_len);

effect(mmap)
fn check_lhex_step(b:int, i:int) -> int =
  let z = is_lhex(buf_byte(b, rd64(b, 1848) + i)) == 0 ? wr64(b, 1840, 0) : 0 in
  b + (z & 0);

effect(mmap)
fn is_hex64(b:int, off:int, len:int) -> int =
  len != 64 ? 0 : (
    let z = wr64(b, 1840, 1) + wr64(b, 1848, off) in
    let b1 = iterate(check_lhex_step, 64, b) + (z & 0) in
    rd64(b1, 1840)
  );

effect(mmap)
fn is_hex_pref(b:int, off:int, len:int) -> int =
  len > 64 ? 0 : (
    let z = wr64(b, 1840, 1) + wr64(b, 1848, off) in
    let b1 = (z & 0) + ((len > 0 ? iterate(check_lhex_step, len, b) : b)) in
    rd64(b1, 1840)
  );

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1848) + i) in
  let ok = rd64(b, 1976) in
  let z = ok == 0 ? 0 :
    ((c >= 48 && c <= 57) ? wr64(b, 1968, rd64(b, 1968) * 10 + (c - 48)) : wr64(b, 1976, 0)) in
  b + (z & 0);

effect(mmap)
fn parse_u64(b:int, off:int, len:int) -> int =
  len <= 0 ? wr64(b, 1976, 0) : (
    let z = wr64(b, 1848, off) + wr64(b, 1968, 0) + wr64(b, 1976, 1) in
    iterate(parse_u64_step, len, b) + (z & 0)
  );

effect(mmap)
fn parse_i64(b:int, off:int, len:int) -> int =
  len <= 0 ? wr64(b, 1976, 0) : (
    let neg = buf_byte(b, off) == 45 ? 1 : 0 in
    let z0 = wr64(b, 1984, neg) in
    let b1 = (z0 & 0) + (parse_u64(b, off + neg, len - neg)) in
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
  b + (z & 0);

effect(mmap, write)
fn emit_u64(b:int, fd:int, v:int) -> int =
  let z = wr64(b, 1968, v) + wr64(b, 1976, 0) + wr64(b, 1984, 0) in
  let b1 = iterate(emit_u64_step, 24, b) + (z & 0) in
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
  b + (z & 0);

effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (let z = wr64(b, 1896, 3) in b + (z & 0)) : (
    let z = wr64(b, 1880, fd) + wr64(b, 1888, 0) + wr64(b, 1896, 0) + wr64(b, 1904, dst) + wr64(b, 1912, cap) in
    let b1 = iterate(read_all_step, 1024, b) + (z & 0) in
    let cl = rd64(b1, 1888) >= 0 ? sys_close(fd) : (0 - 1) in
    b1 + (cl & 0)
  );

effect(mmap)
fn find_last_slash_step(b:int, i:int) -> int =
  let c = buf_byte(b, 9216 + i) in
  let z = c == 47 ? wr64(b, 1960, i + 1) : 0 in
  b + (z & 0);

effect(mmap, openat, read, close, write)
fn verify_one_line(b:int, line_start:int, line_end:int) -> int =
  let llen = line_end - line_start in
  llen == 0 ? b : (
    let bad_fmt = (llen < 67 || buf_byte(b, 65536 + line_start + 64) != 32 ||
                   (buf_byte(b, 65536 + line_start + 65) != 32 && buf_byte(b, 65536 + line_start + 65) != 42)) ? 1 : 0 in
    bad_fmt == 1 ? (let z = wr64(b, 1952, 1) in b + (z & 0)) : (
      let dlen = rd64(b, 1960) in
      let flen = llen - 66 in
      let is_abs = buf_byte(b, 65536 + line_start + 66) == 47 ? 1 : 0 in
      let pfx = is_abs == 1 ? 0 : dlen in
      let z0 = wr64(b, 1864, 9216) + wr64(b, 1872, 14336) in
      let b1 = (z0 & 0) + ((pfx > 0) ? (iterate(copy_buf_step, pfx, b)) : (b)) in
      let z1 = wr64(b1, 1864, 65536 + line_start + 66) + wr64(b1, 1872, 14336 + pfx) in
      let b2 = iterate(copy_buf_step, flen, b1) + (z1 & 0) in
      let z2 = buf_set_byte(b2, 14336 + pfx + flen, 0) in
      let b3 = (z2 & 0) + (read_file_nofollow(b2, 14336, 131072, 1048576)) in
      rd64(b3, 1896) != 1 ? (let z = wr64(b3, 1952, 2) in b3 + (z & 0)) : (
        let ftot = rd64(b3, 1888) in
        let b4 = sha256_buf_hex(b3, 131072, ftot) in
        let ok = cmp_buf_eq(b4, 1664, 65536 + line_start, 64) in
        let z3 = wr64(b4, 1944, rd64(b4, 1944) + 1) + (ok == 1 ? wr64(b4, 1936, rd64(b4, 1936) + 1) : wr64(b4, 1952, 3)) in
        b4 + (z3 & 0)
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
  b + (z & 0);

effect(mmap, openat, read, close, write)
fn verify_line_iter(b:int, _k:int) -> int =
  let pos = rd64(b, 1920) in
  let tot = rd64(b, 1928) in
  let fail = rd64(b, 1952) in
  (fail != 0 || pos >= tot) ? b : (
    let z0 = wr64(b, 1840, 0) + wr64(b, 1848, tot) in
    let b1 = iterate(find_nl_step, tot - pos, b) + (z0 & 0) in
    let eol = rd64(b1, 1848) in
    let next_pos = eol < tot ? eol + 1 : tot in
    let b2 = verify_one_line(b1, pos, eol) in
    let z1 = wr64(b2, 1920, next_pos) in
    b2 + (z1 & 0)
  );

effect(mmap)
fn put_err_usage(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27430019631567429) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 103) + buf_set_byte(b0, off + 8, 101) + buf_set_byte(b0, off + 9, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_err_usage(b:int) -> int =
  let bm = put_err_usage(b, 4096) in
  let w = sys_write(2, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_err_unknown(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30239271840535109) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31352713358307182) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 109) + buf_set_byte(b1, off + 15, 109) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 100) + buf_set_byte(b1, off + 19, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_err_unknown(b:int) -> int =
  let bm = put_err_unknown(b, 4096) in
  let w = sys_write(2, bm + 4096, 20) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_selftest_ok(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28829630603479887) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32483135966111092) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32780205885384031) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 27428916883779433) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 9135234099475310) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 14141314785308532) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = buf_set_byte(b5, off + 42, 50) + buf_set_byte(b5, off + 43, 10) in
  let b6 = (_c6 & 0) + (b5) in
  b6;
effect(mmap, write)
fn emit_selftest_ok(b:int) -> int =
  let bm = put_selftest_ok(b, 4096) in
  let w = sys_write(1, bm + 4096, 44) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_open_sums(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31647381901099334) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32489973531831909) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_fail_open_sums(b:int) -> int =
  let bm = put_fail_open_sums(b, 4096) in
  let w = sys_write(2, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_read_sums(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554455692165446) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32489973531829345) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_fail_read_sums(b:int) -> int =
  let bm = put_fail_read_sums(b, 4096) in
  let w = sys_write(2, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_malformed(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27423058227183942) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28259018416809580) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 32) + buf_set_byte(b1, off + 15, 115) + buf_set_byte(b1, off + 16, 117) + buf_set_byte(b1, off + 17, 109) + buf_set_byte(b1, off + 18, 115) + buf_set_byte(b1, off + 19, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_fail_malformed(b:int) -> int =
  let bm = put_fail_malformed(b, 4096) in
  let w = sys_write(2, bm + 4096, 20) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_open_tgt(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31647381901099334) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 29117685486874213) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_fail_open_tgt(b:int) -> int =
  let bm = put_fail_open_tgt(b, 4096) in
  let w = sys_write(2, bm + 4096, 17) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_hash(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27417560669045062) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 30807669101062259) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 97) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 99) + buf_set_byte(b1, off + 17, 104) + buf_set_byte(b1, off + 18, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_fail_hash(b:int) -> int =
  let bm = put_fail_hash(b, 4096) in
  let w = sys_write(2, bm + 4096, 19) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_empty(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30791961854689606) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 30809909787980912) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 115) + buf_set_byte(b1, off + 15, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_fail_empty(b:int) -> int =
  let bm = put_fail_empty(b, 4096) in
  let w = sys_write(2, bm + 4096, 16) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_gate_pass_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 18384243601457479) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 83) + buf_set_byte(b0, off + 8, 83) + buf_set_byte(b0, off + 9, 32) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_gate_pass_pfx(b:int) -> int =
  let bm = put_gate_pass_pfx(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_slash(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 47) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_slash(b:int) -> int =
  let bm = put_slash(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 10) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_nl(b:int) -> int =
  let bm = put_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 79) + buf_set_byte(buf, off + 1, 75) + buf_set_byte(buf, off + 2, 10) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_ok_nl(b:int) -> int =
  let bm = put_ok_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_sp(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 79) + buf_set_byte(buf, off + 1, 75) + buf_set_byte(buf, off + 2, 32) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_ok_sp(b:int) -> int =
  let bm = put_ok_sp(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_mut(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27431120431762255) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 110) + buf_set_byte(b0, off + 10, 103) + buf_set_byte(b0, off + 11, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_ok_mut(b:int) -> int =
  let bm = put_ok_mut(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_ok_ro(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28254586005375823) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 111) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 108) + buf_set_byte(b0, off + 10, 121) + buf_set_byte(b0, off + 11, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_ok_ro(b:int) -> int =
  let bm = put_ok_ro(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_nl(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2907397669143890) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_reject_nl(b:int) -> int =
  let bm = put_reject_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 111) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 116) + buf_set_byte(b0, off + 11, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reject_root(b:int) -> int =
  let bm = put_reject_root(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_empty(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 109) + buf_set_byte(b0, off + 9, 112) + buf_set_byte(b0, off + 10, 116) + buf_set_byte(b0, off + 11, 121) + buf_set_byte(b0, off + 12, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reject_empty(b:int) -> int =
  let bm = put_reject_empty(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_id(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 100) + buf_set_byte(b0, off + 9, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reject_id(b:int) -> int =
  let bm = put_reject_id(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reject_dup(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 100) + buf_set_byte(b0, off + 8, 117) + buf_set_byte(b0, off + 9, 112) + buf_set_byte(b0, off + 10, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reject_dup(b:int) -> int =
  let bm = put_reject_dup(b, 4096) in
  let w = sys_write(1, bm + 4096, 11) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_covered(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259039674003299) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_covered(b:int) -> int =
  let bm = put_covered(b, 4096) in
  let w = sys_write(1, bm + 4096, 8) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_scan(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 115) + buf_set_byte(buf, off + 1, 99) + buf_set_byte(buf, off + 2, 97) + buf_set_byte(buf, off + 3, 110) + buf_set_byte(buf, off + 4, 10) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_scan(b:int) -> int =
  let bm = put_scan(b, 4096) in
  let w = sys_write(1, bm + 4096, 5) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_merkle(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2926266100639085) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_merkle(b:int) -> int =
  let bm = put_merkle(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 23731100146681172) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_r200_root(b:int) -> int =
  let bm = put_r200_root(b, 4096) in
  let w = sys_write(1, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_rec(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 22310488173921620) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 82) + buf_set_byte(b1, off + 15, 68) + buf_set_byte(b1, off + 16, 83) + buf_set_byte(b1, off + 17, 10) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_r200_rec(b:int) -> int =
  let bm = put_r200_rec(b, 4096) in
  let w = sys_write(1, bm + 4096, 18) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_node(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 19496880801006932) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 32) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_r200_node(b:int) -> int =
  let bm = put_r200_node(b, 4096) in
  let w = sys_write(1, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r200_scan(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 24012587166347314) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 22026805600798036) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 32) in
  let b2 = (_c2 & 0) + (b1) in
  b2;
effect(mmap, write)
fn emit_r200_scan(b:int) -> int =
  let bm = put_r200_scan(b, 4096) in
  let w = sys_write(1, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r400_node(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33335445042507828) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31364807817522273) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 27428835559499108) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = buf_set_byte(b2, off + 21, 109) + buf_set_byte(b2, off + 22, 115) + buf_set_byte(b2, off + 23, 10) in
  let b3 = (_c3 & 0) + (b2) in
  b3;
effect(mmap, write)
fn emit_r400_node(b:int) -> int =
  let bm = put_r400_node(b, 4096) in
  let w = sys_write(1, bm + 4096, 24) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r400_scan(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33335445042507828) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27992605655133281) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 27428835559501409) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = buf_set_byte(b2, off + 21, 109) + buf_set_byte(b2, off + 22, 115) + buf_set_byte(b2, off + 23, 10) in
  let b3 = (_c3 & 0) + (b2) in
  b3;
effect(mmap, write)
fn emit_r400_scan(b:int) -> int =
  let bm = put_r400_scan(b, 4096) in
  let w = sys_write(1, bm + 4096, 24) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_r404(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30239134399606836) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 23440627684831086) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 31069348411499808) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 32199680920151399) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = buf_set_byte(b3, off + 28, 97) + buf_set_byte(b3, off + 29, 116) + buf_set_byte(b3, off + 30, 105) + buf_set_byte(b3, off + 31, 111) + buf_set_byte(b3, off + 32, 110) + buf_set_byte(b3, off + 33, 10) in
  let b4 = (_c4 & 0) + (b3) in
  b4;
effect(mmap, write)
fn emit_r404(b:int) -> int =
  let bm = put_r404(b, 4096) in
  let w = sys_write(1, bm + 4096, 34) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_sp(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 32) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_sp(b:int) -> int =
  let bm = put_sp(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_dash(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 45) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_dash(b:int) -> int =
  let bm = put_dash(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_http11(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 13001928209617992) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 49) + buf_set_byte(b0, off + 8, 32) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_http11(b:int) -> int =
  let bm = put_http11(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_ok(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 32) + buf_set_byte(buf, off + 1, 79) + buf_set_byte(buf, off + 2, 75) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_reason_ok(b:int) -> int =
  let bm = put_reason_ok(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_bad(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28519271724302880) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 113) + buf_set_byte(b0, off + 8, 117) + buf_set_byte(b0, off + 9, 101) + buf_set_byte(b0, off + 10, 115) + buf_set_byte(b0, off + 11, 116) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reason_bad(b:int) -> int =
  let bm = put_reason_bad(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_nf(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31320827621232160) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 100) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reason_nf(b:int) -> int =
  let bm = put_reason_nf(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_cf(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29674059749868320) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 116) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_reason_cf(b:int) -> int =
  let bm = put_reason_cf(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_reason_st(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32498765033394976) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_reason_st(b:int) -> int =
  let bm = put_reason_st(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_hdr_mid(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28556990311762445) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28552639590265966) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 29674102732169274) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 13350748695060835) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 27901462322312042) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 17297952656744808) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = put_u56(b5, off + 42, 2829284698125429) in
  let b6 = (_c6 & 0) + (b5) in
  let _c7 = put_u56(b6, off + 49, 32772479322582883) in
  let b7 = (_c7 & 0) + (b6) in
  let _c8 = put_u56(b7, off + 56, 29401385160502317) in
  let b8 = (_c8 & 0) + (b7) in
  let _c9 = buf_set_byte(b8, off + 63, 58) + buf_set_byte(b8, off + 64, 32) in
  let b9 = (_c9 & 0) + (b8) in
  b9;
effect(mmap, write)
fn emit_hdr_mid(b:int) -> int =
  let bm = put_hdr_mid(b, 4096) in
  let w = sys_write(1, bm + 4096, 65) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_hdr_end(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28543748692707853) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31369566809449261) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32419578933951084) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 3670227350089588) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = buf_set_byte(b3, off + 28, 10) in
  let b4 = (_c4 & 0) + (b3) in
  b4;
effect(mmap, write)
fn emit_hdr_end(b:int) -> int =
  let bm = put_hdr_end(b, 4096) in
  let w = sys_write(1, bm + 4096, 29) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_slash_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 47) + buf_set_byte(buf, off + 1, 10) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_slash_nl(b:int) -> int =
  let bm = put_slash_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 2) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_inv(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 30718345643832882) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = (_c6 & 0) + (b5) in
  let _c7 = put_u56(b6, off + 49, 30506458769072698) in
  let b7 = (_c7 & 0) + (b6) in
  let _c8 = put_u56(b7, off + 56, 33057252258636905) in
  let b8 = (_c8 & 0) + (b7) in
  let _c9 = put_u56(b8, off + 63, 2952726169547621) in
  let b9 = (_c9 & 0) + (b8) in
  b9;
effect(mmap, write)
fn emit_rpc_inv(b:int) -> int =
  let bm = put_rpc_inv(b, 4096) in
  let w = sys_write(1, bm + 4096, 70) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_miss_m(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 30718345643832882) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = (_c6 & 0) + (b5) in
  let _c7 = put_u56(b6, off + 49, 29681812079714874) in
  let b7 = (_c7 & 0) + (b6) in
  let _c8 = put_u56(b7, off + 56, 29401376549267310) in
  let b8 = (_c8 & 0) + (b7) in
  let _c9 = buf_set_byte(b8, off + 63, 111) + buf_set_byte(b8, off + 64, 100) + buf_set_byte(b8, off + 65, 34) + buf_set_byte(b8, off + 66, 125) + buf_set_byte(b8, off + 67, 125) + buf_set_byte(b8, off + 68, 10) in
  let b9 = (_c9 & 0) + (b8) in
  b9;
effect(mmap, write)
fn emit_rpc_miss_m(b:int) -> int =
  let bm = put_rpc_miss_m(b, 4096) in
  let w = sys_write(1, bm + 4096, 69) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_init(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 9705638824537205) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 20673453404349811) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 9705638824207982) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = put_u56(b5, off + 42, 9634068613128558) in
  let b6 = (_c6 & 0) + (b5) in
  let _c7 = put_u56(b6, off + 49, 28539402215846759) in
  let b7 = (_c7 & 0) + (b6) in
  let _c8 = put_u56(b7, off + 56, 32780205885383981) in
  let b8 = (_c8 & 0) + (b7) in
  let _c9 = put_u56(b8, off + 63, 35322348490878825) in
  let b9 = (_c9 & 0) + (b8) in
  let _c10 = buf_set_byte(b9, off + 70, 10) in
  let b10 = (_c10 & 0) + (b9) in
  b10;
effect(mmap, write)
fn emit_rpc_init(b:int) -> int =
  let bm = put_rpc_init(b, 4096) in
  let w = sys_write(1, bm + 4096, 71) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_ping(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 35319861705206901) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = buf_set_byte(b3, off + 28, 125) + buf_set_byte(b3, off + 29, 10) in
  let b4 = (_c4 & 0) + (b3) in
  b4;
effect(mmap, write)
fn emit_rpc_ping(b:int) -> int =
  let bm = put_rpc_ping(b, 4096) in
  let w = sys_write(1, bm + 4096, 30) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_tlist(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 9705638824537205) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 33054907647881076) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 35239563393922158) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = buf_set_byte(b5, off + 42, 125) + buf_set_byte(b5, off + 43, 10) in
  let b6 = (_c6 & 0) + (b5) in
  b6;
effect(mmap, write)
fn emit_rpc_tlist(b:int) -> int =
  let bm = put_rpc_tlist(b, 4096) in
  let w = sys_write(1, bm + 4096, 44) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_unk_t(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 30718345677387314) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = (_c6 & 0) + (b5) in
  let _c7 = put_u56(b6, off + 49, 31365130106511930) in
  let b7 = (_c7 & 0) + (b6) in
  let _c8 = put_u56(b7, off + 56, 30521821965086327) in
  let b8 = (_c8 & 0) + (b7) in
  let _c9 = buf_set_byte(b8, off + 63, 34) + buf_set_byte(b8, off + 64, 125) + buf_set_byte(b8, off + 65, 125) + buf_set_byte(b8, off + 66, 10) in
  let b9 = (_c9 & 0) + (b8) in
  b9;
effect(mmap, write)
fn emit_rpc_unk_t(b:int) -> int =
  let bm = put_rpc_unk_t(b, 4096) in
  let w = sys_write(1, bm + 4096, 67) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_nometh(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32213926035595824) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 27903935346012783) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 14404951520666735) in
  let b4 = (_c4 & 0) + (b3) in
  let _c5 = put_u56(b4, off + 35, 30718345660610098) in
  let b5 = (_c5 & 0) + (b4) in
  let _c6 = put_u56(b5, off + 42, 9681643899155301) in
  let b6 = (_c6 & 0) + (b5) in
  let _c7 = put_u56(b6, off + 49, 31358571539931706) in
  let b7 = (_c7 & 0) + (b6) in
  let _c8 = put_u56(b7, off + 56, 28746132082270308) in
  let b8 = (_c8 & 0) + (b7) in
  let _c9 = put_u56(b8, off + 63, 35321958756152687) in
  let b9 = (_c9 & 0) + (b8) in
  let _c10 = buf_set_byte(b9, off + 70, 10) in
  let b10 = (_c10 & 0) + (b9) in
  b10;
effect(mmap, write)
fn emit_rpc_nometh(b:int) -> int =
  let bm = put_rpc_nometh(b, 4096) in
  let w = sys_write(1, bm + 4096, 71) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_call_p(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32209572301775483) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971514299248) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 32481163195720240) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 9705638824537205) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = put_u56(b3, off + 28, 9634068730703732) in
  let b4 = (_c4 & 0) + (b3) in
  b4;
effect(mmap, write)
fn emit_rpc_call_p(b:int) -> int =
  let bm = put_rpc_call_p(b, 4096) in
  let w = sys_write(1, bm + 4096, 35) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_call_m(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27431120431885346) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 110) + buf_set_byte(b0, off + 10, 103) + buf_set_byte(b0, off + 11, 34) + buf_set_byte(b0, off + 12, 58) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_rpc_call_m(b:int) -> int =
  let bm = put_rpc_call_m(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_true_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2952727293686388) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_rpc_true_e(b:int) -> int =
  let bm = put_rpc_true_e(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rpc_false_e(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 35322246770483558) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 10) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_rpc_false_e(b:int) -> int =
  let bm = put_rpc_false_e(b, 4096) in
  let w = sys_write(1, bm + 4096, 8) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_open(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32488848188777083) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 34) + buf_set_byte(b0, off + 8, 58) + buf_set_byte(b0, off + 9, 91) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_tl_open(b:int) -> int =
  let bm = put_tl_open(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_item_p(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9681669668610683) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 58) + buf_set_byte(b0, off + 8, 34) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_tl_item_p(b:int) -> int =
  let bm = put_tl_item_p(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_item_m(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27431120431885346) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 110) + buf_set_byte(b0, off + 10, 103) + buf_set_byte(b0, off + 11, 34) + buf_set_byte(b0, off + 12, 58) in
  let b1 = (_c1 & 0) + (b0) in
  b1;
effect(mmap, write)
fn emit_tl_item_m(b:int) -> int =
  let bm = put_tl_item_m(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_true(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 117) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 125) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_tl_true(b:int) -> int =
  let bm = put_tl_true(b, 4096) in
  let w = sys_write(1, bm + 4096, 5) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_false(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 102) + buf_set_byte(buf, off + 1, 97) + buf_set_byte(buf, off + 2, 108) + buf_set_byte(buf, off + 3, 115) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 125) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_tl_false(b:int) -> int =
  let bm = put_tl_false(b, 4096) in
  let w = sys_write(1, bm + 4096, 6) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_comma(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 44) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_tl_comma(b:int) -> int =
  let bm = put_tl_comma(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_tl_close(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 93) + buf_set_byte(buf, off + 1, 125) + buf_set_byte(buf, off + 2, 10) in
  let b0 = (_c0 & 0) + (buf) in
  b0;
effect(mmap, write)
fn emit_tl_close(b:int) -> int =
  let bm = put_tl_close(b, 4096) in
  let w = sys_write(1, bm + 4096, 3) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn lit_selftest(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32763713042984237) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_verify(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28826387673918765) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 121) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_http_route(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31369261900657768) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 116) + buf_set_byte(b0, off + 9, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_http_resp(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554512133551208) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 115) + buf_set_byte(b0, off + 8, 112) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 110) + buf_set_byte(b0, off + 11, 115) + buf_set_byte(b0, off + 12, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_peer_url(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32216985398240624) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28263411883584876) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 97) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 101) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_cat_fn(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29114433883365731) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27424454630532653) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 27977521709278573) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = buf_set_byte(b2, off + 21, 107) in
  let b3 = (_c3 & 0) + (b2) in
  b3;

effect(mmap)
fn lit_pull_strat(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32777736228205936) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 97) + buf_set_byte(b0, off + 9, 116) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 103) + buf_set_byte(b0, off + 12, 121) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_batch_val(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33263973620277602) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28556934293056609) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_cl_chk(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32772479322582883) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 29401385160502317) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 45) + buf_set_byte(b1, off + 15, 99) + buf_set_byte(b1, off + 16, 104) + buf_set_byte(b1, off + 17, 101) + buf_set_byte(b1, off + 18, 99) + buf_set_byte(b1, off + 19, 107) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_scope_chk(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27915936395649907) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 104) + buf_set_byte(b0, off + 8, 101) + buf_set_byte(b0, off + 9, 99) + buf_set_byte(b0, off + 10, 107) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_mcp_tlist(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31366267184112493) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32777993922114412) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_mcp_tchk(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31366267184112493) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 30227109702217068) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_mcp_stdio(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28275535703466861) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31652093881053033) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 97) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 99) + buf_set_byte(b1, off + 17, 104) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_mcp_area(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554734347510637) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 30227109702217057) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_mcp_kind(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31078156482929517) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 30227109702217060) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_GET(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 71) + buf_set_byte(buf, off + 1, 69) + buf_set_byte(buf, off + 2, 84) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_POST(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 80) + buf_set_byte(buf, off + 1, 79) + buf_set_byte(buf, off + 2, 83) + buf_set_byte(buf, off + 3, 84) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_v1_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31366258623608367) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 116) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_v1_rec(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27977563786802735) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 111) + buf_set_byte(b0, off + 8, 114) + buf_set_byte(b0, off + 9, 100) + buf_set_byte(b0, off + 10, 115) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_v1_node(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28270016699921967) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_v1_scan(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27412419105093167) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 110) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_root(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 114) + buf_set_byte(buf, off + 1, 111) + buf_set_byte(buf, off + 2, 111) + buf_set_byte(buf, off + 3, 116) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_prefix(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 112) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 101) + buf_set_byte(buf, off + 3, 102) + buf_set_byte(buf, off + 4, 105) + buf_set_byte(buf, off + 5, 120) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_after(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 97) + buf_set_byte(buf, off + 1, 102) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 114) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_dot_json(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 46) + buf_set_byte(buf, off + 1, 106) + buf_set_byte(buf, off + 2, 115) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 110) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_research(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27991785333810546) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 104) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_knowledge(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259014205730411) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 103) + buf_set_byte(b0, off + 8, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_rpc20a(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31651016033397282) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13561591739589219) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 34) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_rpc20b(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31651016033397282) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 13002971079647843) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 48) + buf_set_byte(b1, off + 15, 34) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_key_method(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28269992091151650) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 34) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_key_name(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 34) + buf_set_byte(buf, off + 1, 110) + buf_set_byte(buf, off + 2, 97) + buf_set_byte(buf, off + 3, 109) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 34) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_m_init(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30506403037277801) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 122) + buf_set_byte(b0, off + 9, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_m_ping(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 112) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 103) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_m_tlist(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30451470271737716) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_m_tcall(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27918195481341812) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 97) + buf_set_byte(b0, off + 8, 108) + buf_set_byte(b0, off + 9, 108) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
