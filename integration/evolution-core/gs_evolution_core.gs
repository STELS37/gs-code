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


// Buffer layout inside mmap arena b (size 2MB = 2097152 B):
//   0..1727: SHA-256 scratch (digest hex at 1664..1727)
//   1800..2200: scalar slots (u64)
//   4096..6143: literal/emit scratch
//   8192..9215: argv1 (cmd)
//   9216..10239: argv2
//   10240..11263: argv3
//   11264..12287: argv4
//   12288..13311: prev string scratch (for order checks)
//   13312..14335: cur string scratch
//   14336..15359: temp filename / path scratch
//   16384..32767: g_buf (16384 B canonical JSON hash buffer)
//   32768..98303: g_sums (65536 B SHA256SUMS read buffer)
//   98304..1146879: g_filebuf (1048576 B target file read buffer)

effect(mmap)
fn put_u56(buf:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, v & 255) in
  let _c1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(buf, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(buf, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(buf, off + 6, (v >> 48) & 255) in
  let s = _c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 in
  s != 999999999 ? buf : buf;

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24)
  + (buf_byte(b, off + 4) << 32)
  + (buf_byte(b, off + 5) << 40)
  + (buf_byte(b, off + 6) << 48)
  + (buf_byte(b, off + 7) << 56);

// Copy argv[idx] into b+dst, length into slot 1808, NUL-terminated.
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 1800) in
  done != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c <= 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) + buf_set_byte(b, rd64(b, 1824) + i, 0) in z != 999999999 ? b : b) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap)
fn is_lhex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn check_lhex_step(b:int, i:int) -> int =
  let z = is_lhex(buf_byte(b, rd64(b, 1848) + i)) == 0 ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn is_hex64(b:int, off:int, n:int) -> int =
  n != 64 ? 0 : (
    let z = wr64(b, 1840, 1) + wr64(b, 1848, off) in
    let b1 = z != 999999999 ? iterate(check_lhex_step, 64, b) : b in
    rd64(b1, 1840)
  );

effect(mmap)
fn is_valid_prefix(b:int, off:int, n:int) -> int =
  n > 64 ? 0 : (
    let z = wr64(b, 1840, 1) + wr64(b, 1848, off) in
    let b1 = z != 999999999 ? iterate(check_lhex_step, n, b) : b in
    rd64(b1, 1840)
  );

// Compare two buffers of equal length n at a_off and b_off.
effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1856) + i) ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_buf_eq(b:int, a_off:int, b_off:int, n:int) -> int =
  let z = wr64(b, 1840, 1) + wr64(b, 1848, a_off) + wr64(b, 1856, b_off) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, n, b) : b in
  rd64(b1, 1840);

effect(mmap)
fn cmp_buf_lit(b:int, off:int, alen:int, lit_len:int) -> int =
  alen != lit_len ? 0 : cmp_buf_eq(b, off, 4096, lit_len);

effect(mmap)
fn cmp_range_eq(b:int, a_off:int, a_len:int, b_off:int, b_len:int) -> int =
  a_len != b_len ? 0 : cmp_buf_eq(b, a_off, b_off, a_len);

// Lexicographic compare of b[a_off..a_off+n] vs b[b_off..b_off+n] -> -1, 0, 1
effect(mmap)
fn lex_step(b:int, i:int) -> int =
  rd64(b, 1840) != 0 ? b : (
    let ca = buf_byte(b, rd64(b, 1848) + i) in
    let cb = buf_byte(b, rd64(b, 1856) + i) in
    ca < cb ? (let z = wr64(b, 1840, 0 - 1) in z != 999999999 ? b : b) :
    ca > cb ? (let z = wr64(b, 1840, 1) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn lex_cmp_eqlen(b:int, a_off:int, b_off:int, n:int) -> int =
  let z = wr64(b, 1840, 0) + wr64(b, 1848, a_off) + wr64(b, 1856, b_off) in
  let b1 = z != 999999999 ? iterate(lex_step, n, b) : b in
  rd64(b1, 1840);

// Copy n bytes from src to dst
effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1856) + i, buf_byte(b, rd64(b, 1848) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z = wr64(b, 1848, src) + wr64(b, 1856, dst) in
  z != 999999999 ? iterate(copy_bytes_step, n, b) : b;

// Append n bytes from src to g_buf (at 16384 + slot 1900)
effect(mmap)
fn gbuf_append_bytes(b:int, src:int, n:int) -> int =
  let off = rd64(b, 1900) in
  let rem = 16384 - off in
  let take = n < rem ? n : rem in
  let b1 = take > 0 ? copy_bytes(b, src, 16384 + off, take) : b in
  let z = wr64(b1, 1900, off + take) in
  z != 999999999 ? b1 : b1;

effect(mmap)
fn gbuf_append_byte(b:int, c:int) -> int =
  let off = rd64(b, 1900) in
  off >= 16384 ? b : (
    let z = buf_set_byte(b, 16384 + off, c) + wr64(b, 1900, off + 1) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn gbuf_append_lit(b:int, n:int) -> int =
  gbuf_append_bytes(b, 4096, n);

// Decimal parse u64 at b[off..off+n]. Slot 1872=ok, slot 1880=val.
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 1872) == 0 ? b : (
    let c = buf_byte(b, rd64(b, 1848) + i) in
    (c < 48 || c > 57) ? (let z = wr64(b, 1872, 0) in z != 999999999 ? b : b) : (
      let v = rd64(b, 1880) in
      let d = c - 48 in
      v > 1844674407370955161 ? (let z = wr64(b, 1872, 0) in z != 999999999 ? b : b) : (
        let z = wr64(b, 1880, v * 10 + d) in
        z != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn parse_u64(b:int, off:int, n:int) -> int =
  n == 0 ? (let z = wr64(b, 1872, 0) + wr64(b, 1880, 0) in z != 999999999 ? b : b) : (
    let z = wr64(b, 1872, 1) + wr64(b, 1880, 0) + wr64(b, 1848, off) in
    z != 999999999 ? iterate(parse_u64_step, n, b) : b
  );

// Format u64 decimal into b+dst, length in slot 1896 (handles full unsigned 64-bit).
effect(mmap)
fn udiv10(v:int) -> int =
  v >= 0 ? (v / 10) : (
    let hi = (v >> 1) & 9223372036854775807 in
    hi / 5
  );

effect(mmap)
fn umod10(v:int) -> int =
  v >= 0 ? (v % 10) : (
    let q = udiv10(v) in
    v - (q * 10)
  );

effect(mmap)
fn fmt_u64_rev_step(b:int, i:int) -> int =
  let v = rd64(b, 1888) in
  (v == 0 && i > 0) ? b : (
    let z = buf_set_byte(b, 4800 + i, 48 + umod10(v)) + wr64(b, 1888, udiv10(v)) + wr64(b, 1896, i + 1) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn fmt_u64_fwd_step(b:int, i:int) -> int =
  let len = rd64(b, 1896) in
  let z = buf_set_byte(b, rd64(b, 1856) + i, buf_byte(b, 4800 + (len - 1 - i))) in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64(b:int, dst:int, v:int) -> int =
  let z = wr64(b, 1888, v) + wr64(b, 1896, 0) + wr64(b, 1856, dst) in
  let b1 = z != 999999999 ? iterate(fmt_u64_rev_step, 24, b) : b in
  iterate(fmt_u64_fwd_step, rd64(b1, 1896), b1);

effect(mmap, write)
fn emit_u64(b:int, fd:int, v:int) -> int =
  let b1 = fmt_u64(b, 4864, v) in
  let w = sys_write(fd, b1 + 4864, rd64(b1, 1896)) in
  w >= (0 - 1000000) ? b1 : b1;

effect(mmap)
fn fmt_u64_pad9(b:int, dst:int, v:int) -> int =
  let _c0 = buf_set_byte(b, dst + 8, 48 + (v % 10)) in
  let v1 = v / 10 in
  let _c1 = buf_set_byte(b, dst + 7, 48 + (v1 % 10)) in
  let v2 = v1 / 10 in
  let _c2 = buf_set_byte(b, dst + 6, 48 + (v2 % 10)) in
  let v3 = v2 / 10 in
  let _c3 = buf_set_byte(b, dst + 5, 48 + (v3 % 10)) in
  let v4 = v3 / 10 in
  let _c4 = buf_set_byte(b, dst + 4, 48 + (v4 % 10)) in
  let v5 = v4 / 10 in
  let _c5 = buf_set_byte(b, dst + 3, 48 + (v5 % 10)) in
  let v6 = v5 / 10 in
  let _c6 = buf_set_byte(b, dst + 2, 48 + (v6 % 10)) in
  let v7 = v6 / 10 in
  let _c7 = buf_set_byte(b, dst + 1, 48 + (v7 % 10)) in
  let v8 = v7 / 10 in
  let _c8 = buf_set_byte(b, dst + 0, 48 + (v8 % 10)) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8) != 999999999 ? b : b;

effect(mmap, write)
fn emit_u64_pad9(b:int, v:int) -> int =
  let b1 = fmt_u64_pad9(b, 4864, v) in
  let w = sys_write(1, b1 + 4864, 9) in
  w >= (0 - 1000000) ? b1 : b1;

effect(mmap, write)
fn emit_gbuf_sha256(b:int) -> int =
  let len = rd64(b, 1900) in
  let bh = sha256_buf_hex(b, 16384, len) in
  let w = sys_write(1, bh + 1664, 64) in
  w >= (0 - 1000000) ? bh : bh;

effect(mmap)
fn put_usage(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27430019631567429) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 103) + buf_set_byte(b0, off + 8, 101) + buf_set_byte(b0, off + 9, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_usage(b:int) -> int =
  let bm = put_usage(b, 4096) in
  let w = sys_write(2, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_unknown(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30239271840535109) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31352713358307182) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 109) + buf_set_byte(b1, off + 15, 109) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 100) + buf_set_byte(b1, off + 19, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_unknown(b:int) -> int =
  let bm = put_unknown(b, 4096) in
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
  let _c3 = put_u56(b2, off + 21, 32210619938533225) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 17296848748486757) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = buf_set_byte(b4, off + 35, 49) + buf_set_byte(b4, off + 36, 53) + buf_set_byte(b4, off + 37, 10) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  b5;

effect(mmap, write)
fn emit_selftest_ok(b:int) -> int =
  let bm = put_selftest_ok(b, 4096) in
  let w = sys_write(1, bm + 4096, 38) in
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
fn put_rej_nl(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 2907397669143890) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_rej_nl(b:int) -> int =
  let bm = put_rej_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 7) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_prefix(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 2947143851930224) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_prefix(b:int) -> int =
  let bm = put_rej_prefix(b, 4096) in
  let w = sys_write(1, bm + 4096, 14) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_id(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 100) + buf_set_byte(b0, off + 9, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_id(b:int) -> int =
  let bm = put_rej_id(b, 4096) in
  let w = sys_write(1, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_hex(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 104) + buf_set_byte(b0, off + 8, 101) + buf_set_byte(b0, off + 9, 120) + buf_set_byte(b0, off + 10, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_hex(b:int) -> int =
  let bm = put_rej_hex(b, 4096) in
  let w = sys_write(1, bm + 4096, 11) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_pmis(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 26872516872335984) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 27993984491284845) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 104) + buf_set_byte(b2, off + 22, 10) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap, write)
fn emit_rej_pmis(b:int) -> int =
  let bm = put_rej_pmis(b, 4096) in
  let w = sys_write(1, bm + 4096, 23) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_order(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 111) + buf_set_byte(b0, off + 8, 114) + buf_set_byte(b0, off + 9, 100) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 114) + buf_set_byte(b0, off + 12, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_order(b:int) -> int =
  let bm = put_rej_order(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_spec(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 115) + buf_set_byte(b0, off + 8, 112) + buf_set_byte(b0, off + 9, 101) + buf_set_byte(b0, off + 10, 99) + buf_set_byte(b0, off + 11, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_spec(b:int) -> int =
  let bm = put_rej_spec(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_cprefix(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31630082311809123) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 102) + buf_set_byte(b1, off + 17, 105) + buf_set_byte(b1, off + 18, 120) + buf_set_byte(b1, off + 19, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_rej_cprefix(b:int) -> int =
  let bm = put_rej_cprefix(b, 4096) in
  let w = sys_write(1, bm + 4096, 20) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_count(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 111) + buf_set_byte(b0, off + 9, 117) + buf_set_byte(b0, off + 10, 110) + buf_set_byte(b0, off + 11, 116) + buf_set_byte(b0, off + 12, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_count(b:int) -> int =
  let bm = put_rej_count(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_hash(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 104) + buf_set_byte(b0, off + 8, 97) + buf_set_byte(b0, off + 9, 115) + buf_set_byte(b0, off + 10, 104) + buf_set_byte(b0, off + 11, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_hash(b:int) -> int =
  let bm = put_rej_hash(b, 4096) in
  let w = sys_write(1, bm + 4096, 12) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_rej_total(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9099847156778322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 111) + buf_set_byte(b0, off + 9, 116) + buf_set_byte(b0, off + 10, 97) + buf_set_byte(b0, off + 11, 108) + buf_set_byte(b0, off + 12, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_rej_total(b:int) -> int =
  let bm = put_rej_total(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_err_spec(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28552612413592133) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_err_spec(b:int) -> int =
  let bm = put_err_spec(b, 4096) in
  let w = sys_write(2, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_err_hex64(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33888495098548805) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 54) + buf_set_byte(b0, off + 8, 52) + buf_set_byte(b0, off + 9, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_err_hex64(b:int) -> int =
  let bm = put_err_hex64(b, 4096) in
  let w = sys_write(2, bm + 4096, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_true_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 117) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_true_nl(b:int) -> int =
  let bm = put_true_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 5) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_false_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 102) + buf_set_byte(buf, off + 1, 97) + buf_set_byte(buf, off + 2, 108) + buf_set_byte(buf, off + 3, 115) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_false_nl(b:int) -> int =
  let bm = put_false_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 6) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_inc_nl(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32476710660435561) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_inc_nl(b:int) -> int =
  let bm = put_inc_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_dec_nl(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32476710660433252) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_dec_nl(b:int) -> int =
  let bm = put_dec_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_eq_nl(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 101) + buf_set_byte(buf, off + 1, 113) + buf_set_byte(buf, off + 2, 117) + buf_set_byte(buf, off + 3, 97) + buf_set_byte(buf, off + 4, 108) + buf_set_byte(buf, off + 5, 10) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_eq_nl(b:int) -> int =
  let bm = put_eq_nl(b, 4096) in
  let w = sys_write(1, bm + 4096, 6) in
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
fn put_fail_too_large(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31371404482527558) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28542713606185071) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_fail_too_large(b:int) -> int =
  let bm = put_fail_too_large(b, 4096) in
  let w = sys_write(2, bm + 4096, 15) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_fail_read_tgt(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554455692165446) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29117685486871649) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_fail_read_tgt(b:int) -> int =
  let bm = put_fail_read_tgt(b, 4096) in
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
fn put_space(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 32) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_space(b:int) -> int =
  let bm = put_space(b, 4096) in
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
fn put_st_conflict(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27981936990252899) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_st_conflict(b:int) -> int =
  let bm = put_st_conflict(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_st_positive(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33329995958153072) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_st_positive(b:int) -> int =
  let bm = put_st_positive(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_st_negative(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33329995823146350) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_st_negative(b:int) -> int =
  let bm = put_st_negative(b, 4096) in
  let w = sys_write(1, bm + 4096, 9) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_st_inconc(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30508623451090537) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 105) + buf_set_byte(b0, off + 10, 118) + buf_set_byte(b0, off + 11, 101) + buf_set_byte(b0, off + 12, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_st_inconc(b:int) -> int =
  let bm = put_st_inconc(b, 4096) in
  let w = sys_write(1, bm + 4096, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_st_missing(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29113321788762477) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 32) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_st_missing(b:int) -> int =
  let bm = put_st_missing(b, 4096) in
  let w = sys_write(1, bm + 4096, 8) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_six_zeros(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 48) + buf_set_byte(buf, off + 1, 48) + buf_set_byte(buf, off + 2, 48) + buf_set_byte(buf, off + 3, 48) + buf_set_byte(buf, off + 4, 48) + buf_set_byte(buf, off + 5, 48) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_six_zeros(b:int) -> int =
  let bm = put_six_zeros(b, 4096) in
  let w = sys_write(1, bm + 4096, 6) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_zero_nl_sp(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 48) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap, write)
fn emit_zero_nl_sp(b:int) -> int =
  let bm = put_zero_nl_sp(b, 4096) in
  let w = sys_write(1, bm + 4096, 1) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_lit_selftest(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32763713042984237) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_verify(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28826387673918765) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_inv_id_check(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12776776849059433) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 104) + buf_set_byte(b0, off + 9, 101) + buf_set_byte(b0, off + 10, 99) + buf_set_byte(b0, off + 11, 107) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_inv_prefix_check(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554798772416105) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28543747821693286) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 99) + buf_set_byte(b1, off + 15, 107) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_inv_verify_summary(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32199705588297321) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30809910006081129) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 109) + buf_set_byte(b1, off + 15, 97) + buf_set_byte(b1, off + 16, 114) + buf_set_byte(b1, off + 17, 121) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_inv_leaf_hash(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27414588034543209) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 102) + buf_set_byte(b0, off + 8, 45) + buf_set_byte(b0, off + 9, 104) + buf_set_byte(b0, off + 10, 97) + buf_set_byte(b0, off + 11, 115) + buf_set_byte(b0, off + 12, 104) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_inv_branch_hash(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27428838736031337) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32476722388034414) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 104) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_quality_verdict(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 34186468320703857) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27981902831253037) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_quality_kind_check(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 34186468320703857) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27915932066736941) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 104) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 99) + buf_set_byte(b1, off + 17, 107) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_quality_direction(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 34186468320703857) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32760384660792365) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 105) + buf_set_byte(b1, off + 15, 111) + buf_set_byte(b1, off + 16, 110) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_quality_finding_id(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 34186468320703857) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31078127508219437) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 103) + buf_set_byte(b1, off + 15, 45) + buf_set_byte(b1, off + 16, 105) + buf_set_byte(b1, off + 17, 100) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_quality_is_det(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 34186468320703857) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32762578232109357) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 32485545257824869) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 116) + buf_set_byte(b2, off + 22, 105) + buf_set_byte(b2, off + 23, 99) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn put_lit_econ_cost_key(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31352769192354661) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 115) + buf_set_byte(b0, off + 8, 116) + buf_set_byte(b0, off + 9, 45) + buf_set_byte(b0, off + 10, 107) + buf_set_byte(b0, off + 11, 101) + buf_set_byte(b0, off + 12, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_econ_budget_ns(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33040519540990821) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32490763827111780) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_eval_id_v2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28263141483837029) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 45) + buf_set_byte(b0, off + 8, 118) + buf_set_byte(b0, off + 9, 50) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_cli_check(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28543747820711011) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 107) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_cli_port_check(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32210674933918819) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30227109702217076) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_inv_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31352769275699803) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30521851779179876) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 29604824893453429) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32210693204047470) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 9618674578500985) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap)
fn put_lit_inv_leaf_mid(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28817535858256930) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 34) + buf_set_byte(b0, off + 8, 44) + buf_set_byte(b0, off + 9, 91) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_inv_branch_mid(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31069391338744866) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 104) + buf_set_byte(b0, off + 9, 34) + buf_set_byte(b0, off + 10, 44) + buf_set_byte(b0, off + 11, 91) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_find_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31352769275699803) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 33618042263922020) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 31856585917883756) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 12799914843857269) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 118) + buf_set_byte(b3, off + 29, 49) + buf_set_byte(b3, off + 30, 34) + buf_set_byte(b3, off + 31, 44) + buf_set_byte(b3, off + 32, 34) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap)
fn put_lit_cost_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31352769275699803) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680652654699876) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 31359670985910630) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 31078166079745390) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 9618674578500967) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap)
fn put_lit_eval_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31352769275699803) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30521851779179876) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28478924986610805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 31371684345569654) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 9618674595278194) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap)
fn put_lit_pos(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33329995958153072) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_neg(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33329995823146350) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_inconc(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30508623451090537) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 105) + buf_set_byte(b0, off + 10, 118) + buf_set_byte(b0, off + 11, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_null_s(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 110) + buf_set_byte(buf, off + 1, 117) + buf_set_byte(buf, off + 2, 108) + buf_set_byte(buf, off + 3, 108) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_ejs_size(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259048514743653) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 34455890563394093) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_bytes_s(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 98) + buf_set_byte(buf, off + 1, 121) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 115) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_k0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29682889984402803) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30511921985957219) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 105) + buf_set_byte(b1, off + 15, 99) + buf_set_byte(b1, off + 16, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_k1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32758254255830629) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27429969230393967) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 31073767965160039) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 116) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn put_lit_k2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29680695575275880) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29685049480470883) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 100) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 110) + buf_set_byte(b1, off + 17, 99) + buf_set_byte(b1, off + 18, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_k3(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554821420279149) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29665018944316781) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 30792258846941555) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 101) + buf_set_byte(b2, off + 22, 110) + buf_set_byte(b2, off + 23, 116) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn put_lit_k4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 12775678494926189) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28554760989927780) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = buf_set_byte(b2, off + 21, 101) + buf_set_byte(b2, off + 22, 109) + buf_set_byte(b2, off + 23, 101) + buf_set_byte(b2, off + 24, 110) + buf_set_byte(b2, off + 25, 116) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  b3;

effect(mmap)
fn put_lit_k5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 33329995856309865) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31367350724013413) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_k6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29680695575275880) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31654334935359843) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 112) + buf_set_byte(b1, off + 15, 111) + buf_set_byte(b1, off + 16, 114) + buf_set_byte(b1, off + 17, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_k7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28557020394383716) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 31367350724013412) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 116) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_k8(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31367350724030069) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28539118768452722) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 99) + buf_set_byte(b1, off + 15, 105) + buf_set_byte(b1, off + 16, 115) + buf_set_byte(b1, off + 17, 105) + buf_set_byte(b1, off + 18, 111) + buf_set_byte(b1, off + 19, 110) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_k9(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28548185394930032) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32488788058385772) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_catalog_check(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29114433883365731) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 45) + buf_set_byte(b0, off + 8, 99) + buf_set_byte(b0, off + 9, 104) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 99) + buf_set_byte(b0, off + 12, 107) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_contribute(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27700488018227043) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 117) + buf_set_byte(b0, off + 8, 116) + buf_set_byte(b0, off + 9, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_trial(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 105) + buf_set_byte(buf, off + 3, 97) + buf_set_byte(buf, off + 4, 108) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_propose(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28555895112692336) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_experiment(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30796712510519397) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_observe(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28559206348186223) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_intent(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 105) + buf_set_byte(buf, off + 1, 110) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 110) + buf_set_byte(buf, off + 5, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_review(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 114) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 118) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 119) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_context(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32783474438860643) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_related(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259048196171122) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_compare(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28554735471390563) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_get(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 103) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_export(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 101) + buf_set_byte(buf, off + 1, 120) + buf_set_byte(buf, off + 2, 112) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 114) + buf_set_byte(buf, off + 5, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_catalog_import(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29114433883365731) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32776920251590957) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_kp(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259014205730411) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 30507554017469799) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 105) + buf_set_byte(b1, off + 15, 115) + buf_set_byte(b1, off + 16, 104) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn put_lit_c_catalog_export(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29114433883365731) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32776920252310829) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_retain(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 114) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 97) + buf_set_byte(buf, off + 4, 105) + buf_set_byte(buf, off + 5, 110) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_verify(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 118) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 114) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 102) + buf_set_byte(buf, off + 5, 121) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_find(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 102) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 100) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_research(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27991785333810546) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 104) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn put_lit_c_agenda(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 97) + buf_set_byte(buf, off + 1, 103) + buf_set_byte(buf, off + 2, 101) + buf_set_byte(buf, off + 3, 110) + buf_set_byte(buf, off + 4, 100) + buf_set_byte(buf, off + 5, 97) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_quality(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 34186468320703857) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_advance(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28538298380477537) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_import(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 105) + buf_set_byte(buf, off + 1, 109) + buf_set_byte(buf, off + 2, 112) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 114) + buf_set_byte(buf, off + 5, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_sync(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 115) + buf_set_byte(buf, off + 1, 121) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 99) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn put_lit_c_peer_serve(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28555611677746544) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 114) + buf_set_byte(b0, off + 8, 118) + buf_set_byte(b0, off + 9, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;


effect(mmap, read)
fn read_fd_into_step(b:int, i:int) -> int =
  let done = rd64(b, 1912) in
  done != 0 ? b : (
    let pos = rd64(b, 1920) in
    let cap = rd64(b, 1928) in
    pos >= cap ? (let z = wr64(b, 1912, 2) in z != 999999999 ? b : b) : (
      let rem = cap - pos in
      let chunk = rem < 65536 ? rem : 65536 in
      let r = sys_read(rd64(b, 1904), b + rd64(b, 1936) + pos, chunk) in
      r < 0 ? (let z = wr64(b, 1912, 3) in z != 999999999 ? b : b) :
      r == 0 ? (let z = wr64(b, 1912, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 1920, pos + r) in
        z != 999999999 ? b : b
      )
    )
  );

effect(mmap, read)
fn read_fd_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = wr64(b, 1904, fd) + wr64(b, 1912, 0) + wr64(b, 1920, 0) + wr64(b, 1928, cap) + wr64(b, 1936, dst) in
  z != 999999999 ? iterate(read_fd_into_step, 128, b) : b;

effect(mmap)
fn find_last_slash_step(b:int, i:int) -> int =
  let z = buf_byte(b, 9216 + i) == 47 ? wr64(b, 1944, i + 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn find_eol_step(b:int, i:int) -> int =
  rd64(b, 1960) != 0 ? b : (
    let pos = rd64(b, 1952) + i in
    pos >= rd64(b, 1968) ? (let z = wr64(b, 1960, 1) + wr64(b, 1976, pos) in z != 999999999 ? b : b) :
    buf_byte(b, 32768 + pos) == 10 ? (let z = wr64(b, 1960, 1) + wr64(b, 1976, pos) in z != 999999999 ? b : b) : b
  );

effect(mmap, openat, read, close)
fn verify_one_line(b:int, p:int, eol:int) -> int =
  let llen = eol - p in
  llen == 0 ? b : (
    (llen < 67 || buf_byte(b, 32768 + p + 64) != 32 || (buf_byte(b, 32768 + p + 65) != 32 && buf_byte(b, 32768 + p + 65) != 42)) ? (
      let z = wr64(b, 1984, 1) in z != 999999999 ? b : b
    ) : (
      let fn_off = 32768 + p + 66 in
      let fn_len = llen - 66 in
      let dir_len = rd64(b, 1944) in
      let is_abs = buf_byte(b, fn_off) == 47 ? 1 : 0 in
      let b1 = is_abs == 1 ? copy_bytes(b, fn_off, 14336, fn_len) : (
        let ba = dir_len > 0 ? copy_bytes(b, 9216, 14336, dir_len) : b in
        copy_bytes(ba, fn_off, 14336 + dir_len, fn_len)
      ) in
      let plen = is_abs == 1 ? fn_len : (dir_len + fn_len) in
      let z0 = buf_set_byte(b1, 14336 + plen, 0) in
      let b2 = z0 != 999999999 ? b1 : b1 in
      // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 0 | 0x20000 | 0x80000 = 655360
      let ffd = sys_openat(0 - 100, b2 + 14336, 655360, 0) in
      ffd < 0 ? (let z = wr64(b2, 1984, 2) in z != 999999999 ? b2 : b2) : (
        let b3 = read_fd_all(b2, ffd, 98304, 1048576) in
        let _cl = sys_close(ffd) in
        let st = rd64(b3, 1912) in
        let fsz = rd64(b3, 1920) in
        st == 2 ? (let z = wr64(b3, 1984, 4) in z != 999999999 ? b3 : b3) :
        st == 3 ? (let z = wr64(b3, 1984, 5) in z != 999999999 ? b3 : b3) : (
          let bh = sha256_buf_hex(b3, 98304, fsz) in
          let eq = cmp_buf_eq(bh, 32768 + p, 1664, 64) in
          let tot = rd64(bh, 1992) + 1 in
          let z = wr64(bh, 1992, tot) + (eq == 1 ? wr64(bh, 2000, rd64(bh, 2000) + 1) : wr64(bh, 1984, 3)) in
          z != 999999999 ? bh : bh
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn verify_sums_step(b:int, i:int) -> int =
  (rd64(b, 1984) != 0 || rd64(b, 1952) >= rd64(b, 1968)) ? b : (
    let p = rd64(b, 1952) in
    let z = wr64(b, 1960, 0) + wr64(b, 1976, p) in
    let b1 = z != 999999999 ? iterate(find_eol_step, rd64(b, 1968) - p, b) : b in
    let eol = rd64(b1, 1976) in
    let b2 = verify_one_line(b1, p, eol) in
    let nextp = eol < rd64(b2, 1968) ? eol + 1 : eol in
    let z2 = wr64(b2, 1952, nextp) in
    z2 != 999999999 ? b2 : b2
  );

effect(mmap, openat, read, close, write)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1023) in
  let slen = rd64(b1, 1808) in
  let z0 = wr64(b1, 1944, 0) in
  let b2 = z0 != 999999999 ? iterate(find_last_slash_step, slen, b1) : b1 in
  let fd = sys_openat(0 - 100, b2 + 9216, 655360, 0) in
  fd < 0 ? (let _w = emit_fail_open_sums(b2) in (_w != 0 ? 1 : 1)) : (
    let b3 = read_fd_all(b2, fd, 32768, 65535) in
    let _cl = sys_close(fd) in
    let n = rd64(b3, 1920) in
    n <= 0 ? (let _w = emit_fail_read_sums(b3) in (_w != 0 ? 1 : 1)) : (
      let z1 = buf_set_byte(b3, 32768 + n, 0) + wr64(b3, 1952, 0) + wr64(b3, 1968, n) + wr64(b3, 1984, 0) + wr64(b3, 1992, 0) + wr64(b3, 2000, 0) in
      let b4 = z1 != 999999999 ? iterate(verify_sums_step, 128, b3) : b3 in
      let fail = rd64(b4, 1984) in
      let tot = rd64(b4, 1992) in
      let ok = rd64(b4, 2000) in
      fail == 1 ? (let _w = emit_fail_malformed(b4) in (_w != 0 ? 1 : 1)) :
      fail == 2 ? (let _w = emit_fail_open_tgt(b4) in (_w != 0 ? 1 : 1)) :
      fail == 3 ? (let _w = emit_fail_hash(b4) in (_w != 0 ? 1 : 1)) :
      fail == 4 ? (let _w = emit_fail_too_large(b4) in (_w != 0 ? 1 : 1)) :
      fail == 5 ? (let _w = emit_fail_read_tgt(b4) in (_w != 0 ? 1 : 1)) :
      tot == 0 ? (let _w = emit_fail_empty(b4) in (_w != 0 ? 1 : 1)) : (
        let b5 = emit_gate_pass_pfx(b4) in
        let b6 = emit_u64(b5, 1, ok) in
        let b7 = emit_slash(b6) in
        let b8 = emit_u64(b7, 1, tot) in
        let _w = emit_nl(b8) in
        (_w != 0 ? 0 : 0)
      )
    )
  );


effect(mmap)
fn find_comma_step(b:int, i:int) -> int =
  rd64(b, 2016) != 0 ? b : (
    let pos = rd64(b, 2008) + i in
    pos >= rd64(b, 2024) ? (let z = wr64(b, 2016, 1) + wr64(b, 2032, pos) in z != 999999999 ? b : b) :
    buf_byte(b, rd64(b, 2040) + pos) == 44 ? (let z = wr64(b, 2016, 1) + wr64(b, 2032, pos) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn leaf_step(b:int, i:int) -> int =
  let p = rd64(b, 2008) in
  let clen = rd64(b, 2024) in
  (rd64(b, 2048) != 0 || p >= clen) ? b : (
    let z = wr64(b, 2016, 0) + wr64(b, 2032, clen) in
    let b1 = z != 999999999 ? iterate(find_comma_step, clen - p, b) : b in
    let c = rd64(b1, 2032) in
    let idlen = c - p in
    let cnt = rd64(b1, 2056) in
    let plen = rd64(b1, 2064) in
    (idlen != 64 || cnt >= 32) ? (let ze = wr64(b1, 2048, 1) in ze != 999999999 ? b1 : b1) : (
      let okh = is_hex64(b1, 10240 + p, 64) in
      okh == 0 ? (let ze = wr64(b1, 2048, 2) in ze != 999999999 ? b1 : b1) : (
        let pmatch = plen == 0 ? 1 : cmp_buf_eq(b1, 10240 + p, 9216, plen) in
        pmatch == 0 ? (let ze = wr64(b1, 2048, 3) in ze != 999999999 ? b1 : b1) : (
          let bad_ord = (cnt > 0 && lex_cmp_eqlen(b1, 10240 + p, 12288, 64) <= 0) ? 1 : 0 in
          bad_ord == 1 ? (let ze = wr64(b1, 2048, 4) in ze != 999999999 ? b1 : b1) : (
            let b2 = copy_bytes(b1, 10240 + p, 12288, 64) in
            let b3 = cnt > 0 ? gbuf_append_byte(b2, 44) : b2 in
            let b4 = gbuf_append_byte(b3, 34) in
            let b5 = gbuf_append_bytes(b4, 10240 + p, 64) in
            let b6 = gbuf_append_byte(b5, 34) in
            let nextp = c < clen ? c + 1 : c in
            let z2 = wr64(b6, 2056, cnt + 1) + wr64(b6, 2008, nextp) in
            z2 != 999999999 ? b6 : b6
          )
        )
      )
    )
  );

effect(mmap, write)
fn cmd_inv_leaf_hash(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1023) in
  let plen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 4095) in
  let clen = rd64(b2, 1808) in
  is_valid_prefix(b2, 9216, plen) == 0 ? (let _w = emit_rej_prefix(b2) in (_w != 0 ? 1 : 1)) : (
    let z0 = wr64(b2, 1900, 0) in
    let b3 = z0 != 999999999 ? put_lit_inv_pfx(b2, 4096) : b2 in
    let b4 = gbuf_append_lit(b3, 35) in
    let b5 = gbuf_append_bytes(b4, 9216, plen) in
    let b6 = put_lit_inv_leaf_mid(b5, 4096) in
    let b7 = gbuf_append_lit(b6, 10) in
    let z1 = wr64(b7, 2008, 0) + wr64(b7, 2024, clen) + wr64(b7, 2040, 10240) + wr64(b7, 2048, 0) + wr64(b7, 2056, 0) + wr64(b7, 2064, plen) in
    let b8 = z1 != 999999999 ? iterate(leaf_step, 64, b7) : b7 in
    let err = rd64(b8, 2048) in
    err == 1 ? (let _w = emit_rej_id(b8) in (_w != 0 ? 1 : 1)) :
    err == 2 ? (let _w = emit_rej_hex(b8) in (_w != 0 ? 1 : 1)) :
    err == 3 ? (let _w = emit_rej_pmis(b8) in (_w != 0 ? 1 : 1)) :
    err == 4 ? (let _w = emit_rej_order(b8) in (_w != 0 ? 1 : 1)) : (
      let b9 = gbuf_append_byte(b8, 93) in
      let b10 = gbuf_append_byte(b9, 93) in
      let b11 = emit_gbuf_sha256(b10) in
      let b12 = emit_space(b11) in
      let b13 = emit_u64(b12, 1, rd64(b12, 2056)) in
      let _w = emit_nl(b13) in
      (_w != 0 ? 0 : 0)
    )
  );


effect(mmap)
fn find_colon_step(b:int, i:int) -> int =
  rd64(b, 2016) != 0 ? b : (
    let pos = rd64(b, 2072) + i in
    pos >= rd64(b, 2032) ? (let z = wr64(b, 2016, 1) + wr64(b, 2080, pos) in z != 999999999 ? b : b) :
    buf_byte(b, rd64(b, 2040) + pos) == 58 ? (let z = wr64(b, 2016, 1) + wr64(b, 2080, pos) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn branch_step(b:int, i:int) -> int =
  let p = rd64(b, 2008) in
  let slen = rd64(b, 2024) in
  (rd64(b, 2048) != 0 || p >= slen) ? b : (
    let z = wr64(b, 2016, 0) + wr64(b, 2032, slen) in
    let b1 = z != 999999999 ? iterate(find_comma_step, slen - p, b) : b in
    let c = rd64(b1, 2032) in
    let z1 = wr64(b1, 2016, 0) + wr64(b1, 2072, p) + wr64(b1, 2080, c) in
    let b2 = z1 != 999999999 ? iterate(find_colon_step, c - p, b1) : b1 in
    let col1 = rd64(b2, 2080) in
    col1 == c ? (let ze = wr64(b2, 2048, 1) in ze != 999999999 ? b2 : b2) : (
      let z2 = wr64(b2, 2016, 0) + wr64(b2, 2072, col1 + 1) + wr64(b2, 2080, c) in
      let b3 = z2 != 999999999 ? iterate(find_colon_step, c - (col1 + 1), b2) : b2 in
      let col2 = rd64(b3, 2080) in
      col2 == c ? (let ze = wr64(b3, 2048, 1) in ze != 999999999 ? b3 : b3) : (
        let cplen = col1 - p in
        let plen = rd64(b3, 2064) in
        let ch_cnt = rd64(b3, 2056) in
        (cplen != plen + 1 || ch_cnt >= 16) ? (let ze = wr64(b3, 2048, 2) in ze != 999999999 ? b3 : b3) : (
          is_valid_prefix(b3, 10240 + p, cplen) == 0 ? (let ze = wr64(b3, 2048, 3) in ze != 999999999 ? b3 : b3) : (
            (plen > 0 && cmp_buf_eq(b3, 10240 + p, 9216, plen) == 0) ? (let ze = wr64(b3, 2048, 4) in ze != 999999999 ? b3 : b3) : (
              (ch_cnt > 0 && lex_cmp_eqlen(b3, 10240 + p, 12288, cplen) <= 0) ? (let ze = wr64(b3, 2048, 5) in ze != 999999999 ? b3 : b3) : (
                let b4 = copy_bytes(b3, 10240 + p, 12288, cplen) in
                let cntlen = col2 - (col1 + 1) in
                let b5 = parse_u64(b4, 10240 + col1 + 1, cntlen) in
                let okc = rd64(b5, 1872) in
                let ccnt = rd64(b5, 1880) in
                (cntlen == 0 || okc == 0 || ccnt < 1) ? (let ze = wr64(b5, 2048, 6) in ze != 999999999 ? b5 : b5) : (
                  let hlen = c - (col2 + 1) in
                  (hlen != 64 || is_hex64(b5, 10240 + col2 + 1, 64) == 0) ? (let ze = wr64(b5, 2048, 7) in ze != 999999999 ? b5 : b5) : (
                    let b6 = ch_cnt > 0 ? gbuf_append_byte(b5, 44) : b5 in
                    let b7 = gbuf_append_byte(b6, 91) in
                    let b8 = gbuf_append_byte(b7, 34) in
                    let b9 = gbuf_append_bytes(b8, 10240 + p, cplen) in
                    let b10 = gbuf_append_byte(b9, 34) in
                    let b11 = gbuf_append_byte(b10, 44) in
                    let b12 = gbuf_append_bytes(b11, 10240 + col1 + 1, cntlen) in
                    let b13 = gbuf_append_byte(b12, 44) in
                    let b14 = gbuf_append_byte(b13, 34) in
                    let b15 = gbuf_append_bytes(b14, 10240 + col2 + 1, 64) in
                    let b16 = gbuf_append_byte(b15, 34) in
                    let b17 = gbuf_append_byte(b16, 93) in
                    let nextp = c < slen ? c + 1 : c in
                    let z3 = wr64(b17, 2056, ch_cnt + 1) + wr64(b17, 2088, rd64(b17, 2088) + ccnt) + wr64(b17, 2008, nextp) in
                    z3 != 999999999 ? b17 : b17
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn cmd_inv_branch_hash(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1023) in
  let plen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 4095) in
  let slen = rd64(b2, 1808) in
  (is_valid_prefix(b2, 9216, plen) == 0 || plen >= 64) ? (let _w = emit_rej_prefix(b2) in (_w != 0 ? 1 : 1)) : (
    let z0 = wr64(b2, 1900, 0) in
    let b3 = z0 != 999999999 ? put_lit_inv_pfx(b2, 4096) : b2 in
    let b4 = gbuf_append_lit(b3, 35) in
    let b5 = gbuf_append_bytes(b4, 9216, plen) in
    let b6 = put_lit_inv_branch_mid(b5, 4096) in
    let b7 = gbuf_append_lit(b6, 12) in
    let z1 = wr64(b7, 2008, 0) + wr64(b7, 2024, slen) + wr64(b7, 2040, 10240) + wr64(b7, 2048, 0) + wr64(b7, 2056, 0) + wr64(b7, 2064, plen) + wr64(b7, 2088, 0) in
    let b8 = z1 != 999999999 ? iterate(branch_step, 32, b7) : b7 in
    let err = rd64(b8, 2048) in
    let ch_cnt = rd64(b8, 2056) in
    let total = rd64(b8, 2088) in
    err == 1 ? (let _w = emit_rej_spec(b8) in (_w != 0 ? 1 : 1)) :
    err == 2 ? (let _w = emit_rej_cprefix(b8) in (_w != 0 ? 1 : 1)) :
    err == 3 ? (let _w = emit_rej_hex(b8) in (_w != 0 ? 1 : 1)) :
    err == 4 ? (let _w = emit_rej_pmis(b8) in (_w != 0 ? 1 : 1)) :
    err == 5 ? (let _w = emit_rej_order(b8) in (_w != 0 ? 1 : 1)) :
    err == 6 ? (let _w = emit_rej_count(b8) in (_w != 0 ? 1 : 1)) :
    err == 7 ? (let _w = emit_rej_hash(b8) in (_w != 0 ? 1 : 1)) :
    (ch_cnt < 1 || total <= 32) ? (let _w = emit_rej_total(b8) in (_w != 0 ? 1 : 1)) : (
      let b9 = gbuf_append_byte(b8, 93) in
      let b10 = gbuf_append_byte(b9, 93) in
      let b11 = emit_gbuf_sha256(b10) in
      let b12 = emit_space(b11) in
      let b13 = emit_u64(b12, 1, total) in
      let _w = emit_nl(b13) in
      (_w != 0 ? 0 : 0)
    )
  );


effect(mmap)
fn qv_pass1_step(b:int, i:int) -> int =
  let p = rd64(b, 2008) in
  let slen = rd64(b, 2024) in
  (rd64(b, 2048) != 0 || p >= slen) ? b : (
    let z = wr64(b, 2016, 0) + wr64(b, 2032, slen) in
    let b1 = z != 999999999 ? iterate(find_comma_step, slen - p, b) : b in
    let c = rd64(b1, 2032) in
    let z1 = wr64(b1, 2016, 0) + wr64(b1, 2072, p) + wr64(b1, 2080, c) in
    let b2 = z1 != 999999999 ? iterate(find_colon_step, c - p, b1) : b1 in
    let col = rd64(b2, 2080) in
    col == c ? (let ze = wr64(b2, 2048, 1) in ze != 999999999 ? b2 : b2) : (
      let el = col - p in
      let vl = c - (col + 1) in
      let ev_eq = cmp_range_eq(b2, 10240 + p, el, 9216, rd64(b2, 2064)) in
      let b3 = ev_eq == 1 ? (
        let bp = put_lit_pos(b2, 4096) in
        let is_pos = cmp_buf_lit(bp, 10240 + col + 1, vl, 8) in
        let bn = put_lit_neg(bp, 4096) in
        let is_neg = cmp_buf_lit(bn, 10240 + col + 1, vl, 8) in
        let z2 = wr64(bn, 2096, rd64(bn, 2096) + 1)
                 + (is_pos == 1 ? wr64(bn, 2104, rd64(bn, 2104) + 1) : 0)
                 + (is_neg == 1 ? wr64(bn, 2112, rd64(bn, 2112) + 1) : 0) in
        z2 != 999999999 ? bn : bn
      ) : b2 in
      let nextp = c < slen ? c + 1 : c in
      let z3 = wr64(b3, 2008, nextp) in
      z3 != 999999999 ? b3 : b3
    )
  );

effect(mmap)
fn qv_pass2_step(b:int, i:int) -> int =
  let p = rd64(b, 2008) in
  let slen = rd64(b, 2024) in
  p >= slen ? b : (
    let z = wr64(b, 2016, 0) + wr64(b, 2032, slen) in
    let b1 = z != 999999999 ? iterate(find_comma_step, slen - p, b) : b in
    let c = rd64(b1, 2032) in
    let z1 = wr64(b1, 2016, 0) + wr64(b1, 2072, p) + wr64(b1, 2080, c) in
    let b2 = z1 != 999999999 ? iterate(find_colon_step, c - p, b1) : b1 in
    let col = rd64(b2, 2080) in
    let el = col - p in
    let vl = c - (col + 1) in
    let ev_eq = cmp_range_eq(b2, 10240 + p, el, 9216, rd64(b2, 2064)) in
    let is_inc = cmp_buf_lit(put_lit_inconc(b2, 4096), 10240 + col + 1, vl, 12) in
    let z_i = wr64(b2, 2136, is_inc) in
    let b2a = z_i != 999999999 ? b2 : b2 in
    let is_pos = cmp_buf_lit(put_lit_pos(b2a, 4096), 10240 + col + 1, vl, 8) in
    let z_p = wr64(b2a, 2144, is_pos) in
    let b2b = z_p != 999999999 ? b2a : b2a in
    let is_neg = cmp_buf_lit(put_lit_neg(b2b, 4096), 10240 + col + 1, vl, 8) in
    let st_code = rd64(b2b, 2120) in
    let same_st = (st_code == 1 && rd64(b2b, 2144) == 1) || (st_code == 2 && is_neg == 1) ? 1 : 0 in
    let add = (ev_eq == 0 && rd64(b2b, 2136) == 0 && same_st == 0) ? 1 : 0 in
    let nextp = c < slen ? c + 1 : c in
    let z2 = wr64(b2b, 2128, rd64(b2b, 2128) + add) + wr64(b2b, 2008, nextp) in
    z2 != 999999999 ? b2b : b2b
  );

effect(mmap, write)
fn cmd_quality_verdict(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1023) in
  let elen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 4095) in
  let slen = rd64(b2, 1808) in
  let z0 = wr64(b2, 2008, 0) + wr64(b2, 2024, slen) + wr64(b2, 2040, 10240) + wr64(b2, 2048, 0) + wr64(b2, 2064, elen) + wr64(b2, 2096, 0) + wr64(b2, 2104, 0) + wr64(b2, 2112, 0) in
  let b3 = z0 != 999999999 ? iterate(qv_pass1_step, 128, b2) : b2 in
  rd64(b3, 2048) != 0 ? (let _w = emit_err_spec(b3) in (_w != 0 ? 1 : 1)) : (
    let tot = rd64(b3, 2096) in
    let pos = rd64(b3, 2104) in
    let neg = rd64(b3, 2112) in
    let st = (pos > 0 && neg > 0) ? 0 : pos > 0 ? 1 : neg > 0 ? 2 : tot > 0 ? 3 : 4 in
    let z1 = wr64(b3, 2120, st) + wr64(b3, 2128, 0) + wr64(b3, 2008, 0) in
    let b4 = (st == 1 || st == 2) ? (z1 != 999999999 ? iterate(qv_pass2_step, 128, b3) : b3) : (z1 != 999999999 ? b3 : b3) in
    let div = rd64(b4, 2128) in
    let b5 = st == 0 ? emit_st_conflict(b4) : st == 1 ? emit_st_positive(b4) : st == 2 ? emit_st_negative(b4) : st == 3 ? emit_st_inconc(b4) : emit_st_missing(b4) in
    let b6 = emit_u64(b5, 1, div) in
    let _w = emit_nl(b6) in
    (_w != 0 ? 0 : 0)
  );


effect(mmap)
fn match_kind(b:int, n:int) -> int =
  cmp_buf_lit(put_lit_k0(b, 4096), 9216, n, 17) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k1(b, 4096), 9216, n, 22) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k2(b, 4096), 9216, n, 19) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k3(b, 4096), 9216, n, 24) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k4(b, 4096), 9216, n, 26) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k5(b, 4096), 9216, n, 16) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k6(b, 4096), 9216, n, 18) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k7(b, 4096), 9216, n, 16) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k8(b, 4096), 9216, n, 20) == 1 ? 1 : (
    cmp_buf_lit(put_lit_k9(b, 4096), 9216, n, 14) == 1 ? 1 : 0)))))))));

effect(mmap)
fn match_cli_arity1(b:int, clen:int) -> int =
  cmp_buf_lit(put_lit_c_catalog_check(b, 4096), 9216, clen, 13) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_contribute(b, 4096), 9216, clen, 10) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_trial(b, 4096), 9216, clen, 5) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_propose(b, 4096), 9216, clen, 7) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_experiment(b, 4096), 9216, clen, 10) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_observe(b, 4096), 9216, clen, 7) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_intent(b, 4096), 9216, clen, 6) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_review(b, 4096), 9216, clen, 6) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_context(b, 4096), 9216, clen, 7) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_related(b, 4096), 9216, clen, 7) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_compare(b, 4096), 9216, clen, 7) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_get(b, 4096), 9216, clen, 3) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_export(b, 4096), 9216, clen, 6) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_catalog_import(b, 4096), 9216, clen, 14) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_kp(b, 4096), 9216, clen, 17) == 1 ? 1 : 0))))))))))))));

effect(mmap)
fn match_cli_le1(b:int, clen:int) -> int =
  cmp_buf_lit(put_lit_c_find(b, 4096), 9216, clen, 4) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_research(b, 4096), 9216, clen, 8) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_agenda(b, 4096), 9216, clen, 6) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_quality(b, 4096), 9216, clen, 7) == 1 ? 1 : (
    cmp_buf_lit(put_lit_c_advance(b, 4096), 9216, clen, 7) == 1 ? 1 : 0))));

effect(mmap)
fn udiv_b(v:int) -> int =
  v >= 0 ? (v / 1000000000) : (
    let q0 = ((v >> 1) & 9223372036854775807) / 500000000 in
    q0
  );

effect(mmap)
fn umod_b(v:int) -> int =
  v - (udiv_b(v) * 1000000000);

effect(mmap, write)
fn cmd_econ_budget_ns(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1023) in
  let l1 = rd64(b1, 1808) in
  let b2 = parse_u64(b1, 9216, l1) in
  let z1 = wr64(b2, 2144, rd64(b2, 1872)) + wr64(b2, 2152, rd64(b2, 1880)) in
  let b2s = z1 != 999999999 ? b2 : b2 in
  let b3 = copy_argv_z(b2s, 3, 10240, 1023) in
  let l2 = rd64(b3, 1808) in
  let b4 = parse_u64(b3, 10240, l2) in
  let z2 = wr64(b4, 2160, rd64(b4, 1872)) + wr64(b4, 2168, rd64(b4, 1880)) in
  let b4s = z2 != 999999999 ? b4 : b4 in
  let b5 = copy_argv_z(b4s, 4, 11264, 1023) in
  let l3 = rd64(b5, 1808) in
  let b6 = parse_u64(b5, 11264, l3) in
  let ok1 = rd64(b6, 2144) in
  let bms = rd64(b6, 2152) in
  let ok2 = rd64(b6, 2160) in
  let vms = rd64(b6, 2168) in
  let ok3 = rd64(b6, 1872) in
  let cases_raw = rd64(b6, 1880) in
  (ok1 == 0 || ok2 == 0 || ok3 == 0) ? 1 : (
    let cases = cases_raw == 0 ? 1 : cases_raw in
    let b7 = bms == 0 ? emit_zero_nl_sp(b6) : (let bx = emit_u64(b6, 1, bms) in emit_six_zeros(bx)) in
    let b8 = emit_space(b7) in
    let B = 1000000000 in
    let v0 = umod_b(vms) in
    let v_t = udiv_b(vms) in
    let v1 = v_t % B in
    let v2 = v_t / B in
    let c0 = umod_b(cases) in
    let c_t = udiv_b(cases) in
    let c1 = c_t % B in
    let c2 = c_t / B in
    let t0 = v0 * c0 in
    let p0 = t0 % B in
    let k0 = t0 / B in
    let t1 = v0 * c1 + v1 * c0 + k0 in
    let p1 = t1 % B in
    let k1 = t1 / B in
    let t2 = v0 * c2 + v1 * c1 + v2 * c0 + k1 in
    let p2 = t2 % B in
    let k2 = t2 / B in
    let t3 = v1 * c2 + v2 * c1 + k2 in
    let p3 = t3 % B in
    let p4 = t3 / B + v2 * c2 in
    let is_zero = (p4 == 0 && p3 == 0 && p2 == 0 && p1 == 0 && p0 == 0) ? 1 : 0 in
    let b9 = is_zero == 1 ? emit_zero_nl_sp(b8) : (
      let ba = p4 > 0 ? (let x1 = emit_u64(b8, 1, p4) in let x2 = emit_u64_pad9(x1, p3) in let x3 = emit_u64_pad9(x2, p2) in let x4 = emit_u64_pad9(x3, p1) in emit_u64_pad9(x4, p0)) :
               p3 > 0 ? (let x1 = emit_u64(b8, 1, p3) in let x2 = emit_u64_pad9(x1, p2) in let x3 = emit_u64_pad9(x2, p1) in emit_u64_pad9(x3, p0)) :
               p2 > 0 ? (let x1 = emit_u64(b8, 1, p2) in let x2 = emit_u64_pad9(x1, p1) in emit_u64_pad9(x2, p0)) :
               p1 > 0 ? (let x1 = emit_u64(b8, 1, p1) in emit_u64_pad9(x1, p0)) :
               emit_u64(b8, 1, p0) in
      emit_six_zeros(ba)
    ) in
    let _w = emit_nl(b9) in
    (_w != 0 ? 0 : 0)
  );

effect(mmap, openat, read, close, write)
fn dispatch(b:int, argc:int) -> int =
  let b0 = copy_argv_z(b, 1, 8192, 127) in
  let clen = rd64(b0, 1808) in
  cmp_buf_lit(put_lit_selftest(b0, 4096), 8192, clen, 10) == 1 ? (let _w = emit_selftest_ok(b0) in (_w != 0 ? 0 : 0)) : (
  (argc == 3 && cmp_buf_lit(put_lit_verify(b0, 4096), 8192, clen, 8) == 1) ? cmd_verify(b0) : (
  (argc == 3 && cmp_buf_lit(put_lit_inv_id_check(b0, 4096), 8192, clen, 12) == 1) ? (
    let ba = copy_argv_z(b0, 2, 9216, 1023) in
    is_hex64(ba, 9216, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_rej_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (
  (argc == 3 && cmp_buf_lit(put_lit_inv_prefix_check(b0, 4096), 8192, clen, 16) == 1) ? (
    let ba = copy_argv_z(b0, 2, 9216, 1023) in
    is_valid_prefix(ba, 9216, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_rej_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (
  (argc == 5 && cmp_buf_lit(put_lit_inv_verify_summary(b0, 4096), 8192, clen, 18) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let pl = rd64(b1, 1808) in
    let b2 = copy_argv_z(b1, 3, 10240, 1023) in
    let cl = rd64(b2, 1808) in
    let b3 = parse_u64(b2, 10240, cl) in
    let okc = rd64(b3, 1872) in
    let b4 = copy_argv_z(b3, 4, 11264, 1023) in
    let hl = rd64(b4, 1808) in
    (is_valid_prefix(b4, 9216, pl) == 1 && okc == 1 && is_hex64(b4, 11264, hl) == 1) ? (let _w = emit_ok_nl(b4) in (_w != 0 ? 0 : 0)) : (let _w = emit_rej_nl(b4) in (_w != 0 ? 1 : 1))
  ) : (
  (argc == 4 && cmp_buf_lit(put_lit_inv_leaf_hash(b0, 4096), 8192, clen, 13) == 1) ? cmd_inv_leaf_hash(b0) : (
  (argc == 4 && cmp_buf_lit(put_lit_inv_branch_hash(b0, 4096), 8192, clen, 15) == 1) ? cmd_inv_branch_hash(b0) : (
  (argc == 4 && cmp_buf_lit(put_lit_quality_verdict(b0, 4096), 8192, clen, 15) == 1) ? cmd_quality_verdict(b0) : (
  (argc == 3 && cmp_buf_lit(put_lit_quality_kind_check(b0, 4096), 8192, clen, 18) == 1) ? (
    let ba = copy_argv_z(b0, 2, 9216, 1023) in
    match_kind(ba, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_rej_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (
  (argc == 4 && cmp_buf_lit(put_lit_quality_direction(b0, 4096), 8192, clen, 17) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let b2 = parse_u64(b1, 9216, rd64(b1, 1808)) in
    let zq = wr64(b2, 2144, rd64(b2, 1872)) + wr64(b2, 2152, rd64(b2, 1880)) in
    let b2s = zq != 999999999 ? b2 : b2 in
    let b3 = copy_argv_z(b2s, 3, 10240, 1023) in
    let b4 = parse_u64(b3, 10240, rd64(b3, 1808)) in
    let ok1 = rd64(b4, 2144) in
    let bv = rd64(b4, 2152) in
    let ok2 = rd64(b4, 1872) in
    let cv = rd64(b4, 1880) in
    (ok1 == 0 || ok2 == 0) ? 1 : (
      cv > bv ? (let _w = emit_inc_nl(b4) in (_w != 0 ? 0 : 0)) :
      cv < bv ? (let _w = emit_dec_nl(b4) in (_w != 0 ? 0 : 0)) : (let _w = emit_eq_nl(b4) in (_w != 0 ? 0 : 0))
    )
  ) : (
  (argc == 5 && cmp_buf_lit(put_lit_quality_finding_id(b0, 4096), 8192, clen, 18) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let l1 = rd64(b1, 1808) in
    let b2 = copy_argv_z(b1, 3, 10240, 1023) in
    let l2 = rd64(b2, 1808) in
    let b3 = copy_argv_z(b2, 4, 11264, 1023) in
    let l3 = rd64(b3, 1808) in
    let z0 = wr64(b3, 1900, 0) in
    let b4 = z0 != 999999999 ? put_lit_find_pfx(b3, 4096) : b3 in
    let b5 = gbuf_append_lit(b4, 33) in
    let b6 = gbuf_append_bytes(b5, 9216, l1) in
    let b7 = gbuf_append_byte(b6, 34) in
    let b8 = gbuf_append_byte(b7, 44) in
    let b9 = gbuf_append_byte(b8, 34) in
    let b10 = gbuf_append_bytes(b9, 10240, l2) in
    let b11 = gbuf_append_byte(b10, 34) in
    let b12 = gbuf_append_byte(b11, 44) in
    let is_null = cmp_buf_lit(put_lit_null_s(b12, 4096), 11264, l3, 4) in
    let b13 = is_null == 1 ? (
      let x1 = gbuf_append_bytes(b12, 11264, 4) in gbuf_append_byte(x1, 93)
    ) : (
      let x1 = gbuf_append_byte(b12, 34) in let x2 = gbuf_append_bytes(x1, 11264, l3) in let x3 = gbuf_append_byte(x2, 34) in gbuf_append_byte(x3, 93)
    ) in
    let b14 = emit_gbuf_sha256(b13) in
    let _w = emit_nl(b14) in
    (_w != 0 ? 0 : 0)
  ) : (
  (argc == 4 && cmp_buf_lit(put_lit_quality_is_det(b0, 4096), 8192, clen, 24) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let l1 = rd64(b1, 1808) in
    let b2 = copy_argv_z(b1, 3, 10240, 1023) in
    let l2 = rd64(b2, 1808) in
    let m1 = cmp_buf_lit(put_lit_ejs_size(b2, 4096), 9216, l1, 15) in
    let m2 = cmp_buf_lit(put_lit_bytes_s(b2, 4096), 10240, l2, 5) in
    (m1 == 1 && m2 == 1) ? (let _w = emit_true_nl(b2) in (_w != 0 ? 0 : 0)) : (let _w = emit_false_nl(b2) in (_w != 0 ? 0 : 0))
  ) : (
  (argc == 4 && cmp_buf_lit(put_lit_econ_cost_key(b0, 4096), 8192, clen, 13) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let l1 = rd64(b1, 1808) in
    let b2 = copy_argv_z(b1, 3, 10240, 1023) in
    let l2 = rd64(b2, 1808) in
    (is_hex64(b2, 9216, l1) == 0 || is_hex64(b2, 10240, l2) == 0) ? (let _w = emit_err_hex64(b2) in (_w != 0 ? 1 : 1)) : (
      let z0 = wr64(b2, 1900, 0) in
      let b3 = z0 != 999999999 ? put_lit_cost_pfx(b2, 4096) : b2 in
      let b4 = gbuf_append_lit(b3, 35) in
      let b5 = gbuf_append_bytes(b4, 9216, 64) in
      let b6 = gbuf_append_byte(b5, 34) in
      let b7 = gbuf_append_byte(b6, 44) in
      let b8 = gbuf_append_byte(b7, 34) in
      let b9 = gbuf_append_bytes(b8, 10240, 64) in
      let b10 = gbuf_append_byte(b9, 34) in
      let b11 = gbuf_append_byte(b10, 93) in
      let b12 = emit_gbuf_sha256(b11) in
      let _w = emit_nl(b12) in
      (_w != 0 ? 0 : 0)
    )
  ) : (
  (argc == 5 && cmp_buf_lit(put_lit_econ_budget_ns(b0, 4096), 8192, clen, 14) == 1) ? cmd_econ_budget_ns(b0) : (
  (argc == 3 && cmp_buf_lit(put_lit_eval_id_v2(b0, 4096), 8192, clen, 10) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let l1 = rd64(b1, 1808) in
    is_hex64(b1, 9216, l1) == 0 ? (let _w = emit_err_hex64(b1) in (_w != 0 ? 1 : 1)) : (
      let z0 = wr64(b1, 1900, 0) in
      let b2 = z0 != 999999999 ? put_lit_eval_pfx(b1, 4096) : b1 in
      let b3 = gbuf_append_lit(b2, 35) in
      let b4 = gbuf_append_bytes(b3, 9216, 64) in
      let b5 = gbuf_append_byte(b4, 34) in
      let b6 = gbuf_append_byte(b5, 93) in
      let b7 = emit_gbuf_sha256(b6) in
      let _w = emit_nl(b7) in
      (_w != 0 ? 0 : 0)
    )
  ) : (
  (argc == 4 && cmp_buf_lit(put_lit_cli_check(b0, 4096), 8192, clen, 9) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let zc = wr64(b1, 2144, rd64(b1, 1808)) in
    let b1s = zc != 999999999 ? b1 : b1 in
    let b2 = copy_argv_z(b1s, 3, 10240, 1023) in
    let nl = rd64(b2, 2144) in
    let b3 = parse_u64(b2, 10240, rd64(b2, 1808)) in
    let okn = rd64(b3, 1872) in
    let nv = rd64(b3, 1880) in
    okn == 0 ? 1 : (
      let ok = match_cli_arity1(b3, nl) == 1 ? (nv == 1 ? 1 : 0) :
               cmp_buf_lit(put_lit_c_catalog_export(b3, 4096), 9216, nl, 14) == 1 ? (nv == 2 ? 1 : 0) :
               cmp_buf_lit(put_lit_c_retain(b3, 4096), 9216, nl, 6) == 1 ? (nv <= 1 ? 1 : 0) :
               cmp_buf_lit(put_lit_c_verify(b3, 4096), 9216, nl, 6) == 1 ? ((nv == 1 || nv == 2) ? 1 : 0) :
               match_cli_le1(b3, nl) == 1 ? (nv <= 1 ? 1 : 0) :
               cmp_buf_lit(put_lit_c_import(b3, 4096), 9216, nl, 6) == 1 ? ((nv == 1 || nv >= 3) ? 1 : 0) :
               cmp_buf_lit(put_lit_c_sync(b3, 4096), 9216, nl, 4) == 1 ? (nv >= 1 ? 1 : 0) :
               cmp_buf_lit(put_lit_c_peer_serve(b3, 4096), 9216, nl, 10) == 1 ? ((nv >= 1 && nv <= 3) ? 1 : 0) : 0 in
      ok == 1 ? (let _w = emit_ok_nl(b3) in (_w != 0 ? 0 : 0)) : (let _w = emit_rej_nl(b3) in (_w != 0 ? 1 : 1))
    )
  ) : (
  (argc == 3 && cmp_buf_lit(put_lit_cli_port_check(b0, 4096), 8192, clen, 14) == 1) ? (
    let b1 = copy_argv_z(b0, 2, 9216, 1023) in
    let b2 = parse_u64(b1, 9216, rd64(b1, 1808)) in
    (rd64(b2, 1872) == 1 && rd64(b2, 1880) <= 65535) ? (let _w = emit_ok_nl(b2) in (_w != 0 ? 0 : 0)) : (let _w = emit_rej_nl(b2) in (_w != 0 ? 1 : 1))
  ) : (let _w = emit_unknown(b0) in (_w != 0 ? 2 : 2))))))))))))))))));

effect(mmap, openat, read, close, write)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  argc < 2 ? (let _w = emit_usage(b) in (_w != 0 ? 2 : 2)) : dispatch(b, argc);
