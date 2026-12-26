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

// Reuses selfhost-pure-gs/src-clusters/shared_sha256_pure.gs via --dep (zero-copy s256_compress_ptr).
effect(mmap)
fn s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd64(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(s256_blk_s, nblk, ptr, ctx) in
     let _wt = wr64(ctx + (_b & 0), 96, rd64(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn copy_hex_64_step(b:int, i:int) -> int =
  buf_set_byte(b, 1664 + i, buf_byte(b, 240 + i)) != 999999999 ? b : b;

effect(mmap)
fn sha256_buf_hex(b:int, src:int, slen:int) -> int =
  let _i = s256_init(b) in
  let _u = sha256_feed_fast(b + (_i & 0), b + src, slen) in
  let _f = s256_final_hex(b + (_u & 0)) in
  iterate(copy_hex_64_step, 64, b + (_f & 0));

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
