// ---------------------------------------------------------------------------
// W3C WOFF 2.0 Font Format Header & Directory Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..2047     WOFF 2.0 binary buffer (1 byte per i32 slot; max buf_len = 2048 B)
//   7000..7010  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = num_tables
//     7003 = pos (current directory cursor)
//     7004 = flavor_kind (1=0x00010000, 2="OTTO", 3="true")
//     7005 = total_sfnt_size
//     7006 = total_comp_size
//     7007 = sum_tbl_len (accumulated effective orig/transform length)
//     7008 = tmp_val (decoded UIntBase128 value)
//     7009 = tmp_next (cursor after UIntBase128)
//     7010 = meta_end
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = dir_varint_ok (1)
//     7942 = opt_e2e_ok (1)
//     7943 = magic 0x574F4632 ("WOF2" = 1464813106)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated / oversized buffer (buf_len < 48 or buf_len > 2048)
//   2  = invalid signature (!= "wOF2")
//   3  = invalid SFNT flavor (not 0x00010000, "OTTO", or "true")
//   4  = reserved != 0
//   5  = length != buf_len (truncation / trailing garbage / overflow)
//   6  = invalid numTables (< 1 or > 32)
//   7  = totalSfntSize out of bounds (< 12 + numTables*16 or > 64 MiB)
//   8  = invalid UIntBase128 (leading 0x80, >5 bytes, overflow, or truncated)
//   9  = invalid explicit 4-byte ASCII tag or transformVersion
//  10  = invalid totalCompressedSize (<=0 or dir_end + totalCompressedSize > buf_len)
//  11  = invalid optional meta/priv block bounds
// ---------------------------------------------------------------------------

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u16be(s:ints, p:int) -> int =
  ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);

fn rd_u32be_safe(s:ints, p:int) -> int =
  let b0 = r(s, p) & 255 in
  let b1 = r(s, p + 1) & 255 in
  let b2 = r(s, p + 2) & 255 in
  let b3 = r(s, p + 3) & 255 in
  (b0 >= 128) ? -1 : ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3);

fn wr_u16be(s:ints, p:int, v:int) -> ints =
  w(w(s, p, (v >> 8) & 255), p + 1, v & 255);

fn wr_u32be(s:ints, p:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, p, b0 & 255), p + 1, b1 & 255), p + 2, b2 & 255), p + 3, b3 & 255);

fn wr_u32be_int(s:ints, p:int, v:int) -> ints =
  wr_u32be(s, p, (v >> 24) & 127, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

fn chk_err_flav(s:ints, id:int, expected:int, exp_fk:int) -> ints =
  rec(s, id, (r(s, 7000) == expected && r(s, 7004) == exp_fk) ? 1 : 0);

// ---------------------------------------------------------------------------
// Tag, signature, & canonical UIntBase128 decoder (no bit-31 shifts)
// ---------------------------------------------------------------------------
fn is_printable(b:int) -> int =
  let u = b & 255 in
  (u >= 32 && u <= 126) ? 1 : 0;

fn tag_printable(s:ints, p:int) -> int =
  (is_printable(r(s, p)) == 1 && is_printable(r(s, p + 1)) == 1 &&
   is_printable(r(s, p + 2)) == 1 && is_printable(r(s, p + 3)) == 1) ? 1 : 0;

fn is_wof2_sig(s:ints) -> int =
  ((r(s, 0) & 255) == 119 && (r(s, 1) & 255) == 79 &&
   (r(s, 2) & 255) == 70 && (r(s, 3) & 255) == 50) ? 1 : 0;

fn flavor_kind(s:ints) -> int =
  let b0 = r(s, 4) & 255 in
  let b1 = r(s, 5) & 255 in
  let b2 = r(s, 6) & 255 in
  let b3 = r(s, 7) & 255 in
  (b0 == 0 && b1 == 1 && b2 == 0 && b3 == 0) ? 1 :
  (b0 == 79 && b1 == 84 && b2 == 84 && b3 == 79) ? 2 :
  (b0 == 116 && b1 == 114 && b2 == 117 && b3 == 101) ? 3 : 0;

fn decode_ub128(s:ints, pos:int, buf_len:int) -> ints =
  let b0 = (pos < buf_len) ? (r(s, pos) & 255) : -1 in
  (b0 < 0 || b0 == 128) ? w(s, 7000, 8) :
  let v0 = b0 & 127 in
  ((b0 & 128) == 0) ? w(w(s, 7008, v0), 7009, pos + 1) :
  (pos + 1 >= buf_len) ? w(s, 7000, 8) :
  let b1 = r(s, pos + 1) & 255 in
  let v1 = (v0 << 7) | (b1 & 127) in
  ((b1 & 128) == 0) ? w(w(s, 7008, v1), 7009, pos + 2) :
  (pos + 2 >= buf_len) ? w(s, 7000, 8) :
  let b2 = r(s, pos + 2) & 255 in
  let v2 = (v1 << 7) | (b2 & 127) in
  ((b2 & 128) == 0) ? w(w(s, 7008, v2), 7009, pos + 3) :
  (pos + 3 >= buf_len) ? w(s, 7000, 8) :
  let b3 = r(s, pos + 3) & 255 in
  let v3 = (v2 << 7) | (b3 & 127) in
  ((b3 & 128) == 0) ? w(w(s, 7008, v3), 7009, pos + 4) :
  (pos + 4 >= buf_len || v3 > 16777215) ? w(s, 7000, 8) :
  let b4 = r(s, pos + 4) & 255 in
  ((b4 & 128) != 0) ? w(s, 7000, 8) :
  let v4 = (v3 << 7) | (b4 & 127) in
  w(w(s, 7008, v4), 7009, pos + 5);

// ---------------------------------------------------------------------------
// Table directory walker (single iterate over numTables, zero nested iterate)
// ---------------------------------------------------------------------------
fn __l_after_xform(s:ints, orig_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let xlen = r(s, 7008) in
  let next_p = r(s, 7009) in
  let prev_sum = r(s, 7007) in
  (xlen < 0 || xlen > 67108864 || prev_sum > 67108864 - xlen) ? w(s, 7000, 8) :
  w(w(s, 7003, next_p), 7007, prev_sum + xlen);

fn __l_after_orig(s:ints, buf_len:int, tag_idx:int, xver:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let orig_len = r(s, 7008) in
  let next_p = r(s, 7009) in
  let is_gl = (tag_idx == 10 || tag_idx == 11) ? 1 : 0 in
  let has_xform = (is_gl == 1) ? ((xver == 0) ? 1 : 0) : ((xver != 0) ? 1 : 0) in
  (orig_len < 0 || orig_len > 67108864) ? w(s, 7000, 8) :
  (has_xform == 1) ? __l_after_xform(decode_ub128(s, next_p, buf_len), orig_len) :
  let prev_sum = r(s, 7007) in
  (prev_sum > 67108864 - orig_len) ? w(s, 7000, 8) :
  w(w(s, 7003, next_p), 7007, prev_sum + orig_len);

fn dir_step(s:ints, i:int, buf_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let pos = r(s, 7003) in
  (pos >= buf_len) ? w(s, 7000, 8) :
  let fl = r(s, pos) & 255 in
  let tag_idx = fl & 63 in
  let xver = (fl >> 6) & 3 in
  let is_gl = (tag_idx == 10 || tag_idx == 11) ? 1 : 0 in
  (is_gl == 1 && (xver == 1 || xver == 2)) ? w(s, 7000, 9) :
  let p_after_tag = (tag_idx == 63) ? pos + 5 : pos + 1 in
  (tag_idx == 63 && (pos + 5 > buf_len || tag_printable(s, pos + 1) == 0)) ? w(s, 7000, 9) :
  __l_after_orig(decode_ub128(s, p_after_tag, buf_len), buf_len, tag_idx, xver);

// ---------------------------------------------------------------------------
// Compressed data & optional meta/priv validation
// ---------------------------------------------------------------------------
fn __l_check_priv(s:ints, buf_len:int, comp_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let poff = rd_u32be_safe(s, 40) in
  let plen = rd_u32be_safe(s, 44) in
  let me = r(s, 7010) in
  let min_off = (me > comp_end) ? me : comp_end in
  (poff == 0 && plen == 0) ? s :
  (poff < min_off || plen <= 0 || poff > buf_len || plen > buf_len - poff) ? w(s, 7000, 11) : s;

fn __l_check_meta(s:ints, buf_len:int, comp_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let moff = rd_u32be_safe(s, 28) in
  let mlen = rd_u32be_safe(s, 32) in
  let molen = rd_u32be_safe(s, 36) in
  (moff == 0 && mlen == 0 && molen == 0) ? __l_check_priv(s, buf_len, comp_end) :
  (moff < comp_end || mlen <= 0 || molen < mlen || moff > buf_len || mlen > buf_len - moff) ? w(s, 7000, 11) :
  __l_check_priv(w(s, 7010, moff + mlen), buf_len, comp_end);

fn __l_check_comp(s:ints, buf_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let dir_end = r(s, 7003) in
  let csz = rd_u32be_safe(s, 20) in
  let s1 = w(s, 7006, csz) in
  (csz <= 0 || csz > 67108864 || dir_end > buf_len || csz > buf_len - dir_end) ? w(s1, 7000, 10) :
  __l_check_meta(s1, buf_len, dir_end + csz);

fn __l_check_sfnt_sz(s:ints, buf_len:int, nt:int) -> ints =
  let tsz = rd_u32be_safe(s, 16) in
  let min_sfnt = 12 + nt * 16 in
  let s1 = w(w(s, 7005, tsz), 7003, 48) in
  (tsz < min_sfnt || tsz > 67108864) ? w(s1, 7000, 7) :
  __l_check_comp(iterate(dir_step, nt, s1, buf_len), buf_len);

fn __l_check_hdr(s:ints, buf_len:int) -> ints =
  let fk = flavor_kind(s) in
  let s1 = w(s, 7004, fk) in
  (is_wof2_sig(s1) == 0) ? w(s1, 7000, 2) :
  (fk == 0) ? w(s1, 7000, 3) :
  (rd_u16be(s1, 14) != 0) ? w(s1, 7000, 4) :
  let wlen = rd_u32be_safe(s1, 8) in
  (wlen != buf_len) ? w(s1, 7000, 5) :
  let nt = rd_u16be(s1, 12) in
  let s2 = w(s1, 7002, nt) in
  (nt < 1 || nt > 32) ? w(s2, 7000, 6) :
  __l_check_sfnt_sz(s2, buf_len, nt);

fn parse_woff2(s:ints, buf_len:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 7000, 0), 7001, buf_len), 7002, 0), 7003, 0), 7004, 0), 7005, 0), 7006, 0), 7007, 0) in
  let s1 = w(w(w(s0, 7008, 0), 7009, 0), 7010, 0) in
  (buf_len < 48 || buf_len > 2048) ? w(s1, 7000, 1) :
  __l_check_hdr(s1, buf_len);

// ---------------------------------------------------------------------------
// Test WOFF 2.0 builders (single-use linear CPS)
// ---------------------------------------------------------------------------
fn wr_woff2_hdr(s:ints, fk:int, wlen:int, nt:int, tsz:int, csz:int) -> ints =
  let s0 = zero_range(s, 0, 48) in
  let s1 = wr_u32be(s0, 0, 119, 79, 70, 50) in
  let s2 = (fk == 1) ? wr_u32be(s1, 4, 0, 1, 0, 0) :
           (fk == 2) ? wr_u32be(s1, 4, 79, 84, 84, 79) :
           (fk == 3) ? wr_u32be(s1, 4, 116, 114, 117, 101) :
           wr_u32be(s1, 4, 18, 52, 86, 120) in
  wr_u32be_int(wr_u32be_int(wr_u16be(wr_u16be(wr_u32be_int(s2, 8, wlen), 12, nt), 14, 0), 16, tsz), 20, csz);

fn mk_1tbl(s:ints, fk:int) -> ints =
  w(w(wr_woff2_hdr(s, fk, 60, 1, 82, 10), 48, 6), 49, 54);

fn mk_32_step(s:ints, i:int, nt:int) -> ints =
  // For glyf(10) and loca(11), set xver=3 (null transform, no transformLength byte)
  let fl = (i == 10 || i == 11) ? (192 | i) : (i & 31) in
  w(w(s, 48 + i * 2, fl), 49 + i * 2, 16);

fn mk_32tbl(s:ints) -> ints =
  iterate(mk_32_step, 32, wr_woff2_hdr(s, 1, 132, 32, 600, 20), 32);

// ---------------------------------------------------------------------------
// Tests 1..12: WOFF2 header framing, signature, flavor, reserved, length
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  let s1 = chk_err_flav(parse_woff2(mk_1tbl(s, 1), 60), 1, 0, 1) in
  let s2 = chk_err_flav(parse_woff2(mk_1tbl(s1, 2), 60), 2, 0, 2) in
  let s3 = chk_err_flav(parse_woff2(mk_1tbl(s2, 3), 60), 3, 0, 3) in
  let s4 = chk_err(parse_woff2(s3, 47), 4, 1) in
  let s5 = chk_err(parse_woff2(s4, 0), 5, 1) in
  let s6 = chk_err(parse_woff2(s5, 2049), 6, 1) in
  let s7 = chk_err(parse_woff2(w(mk_1tbl(s6, 1), 3, 70), 60), 7, 2) in
  let s8 = chk_err(parse_woff2(wr_u32be(mk_1tbl(s7, 1), 0, 0, 0, 0, 0), 60), 8, 2) in
  let s9 = chk_err(parse_woff2(mk_1tbl(s8, 0), 60), 9, 3) in
  let s10 = chk_err(parse_woff2(wr_u16be(mk_1tbl(s9, 1), 14, 1), 60), 10, 4) in
  let s11 = chk_err(parse_woff2(mk_1tbl(s10, 1), 61), 11, 5) in
  chk_err(parse_woff2(mk_1tbl(s11, 1), 59), 12, 5);

// ---------------------------------------------------------------------------
// Tests 13..22: numTables & totalSfntSize anti-bomb caps
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  let s13 = chk_err(parse_woff2(wr_u32be(mk_1tbl(s, 1), 8, 128, 0, 0, 60), 60), 13, 5) in
  let s14 = chk_err(parse_woff2(wr_woff2_hdr(s13, 1, 60, 0, 82, 10), 60), 14, 6) in
  let s15 = chk_err(parse_woff2(wr_woff2_hdr(s14, 1, 120, 33, 600, 10), 120), 15, 6) in
  let s16 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s15, 1, 60, 1, 27, 10), 48, 6), 49, 54), 60), 16, 7) in
  let s17 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s16, 1, 60, 1, 28, 10), 48, 6), 49, 54), 60), 17, 0) in
  let s18 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s17, 1, 60, 1, 67108864, 10), 48, 6), 49, 54), 60), 18, 0) in
  let s19 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s18, 1, 60, 1, 67108865, 10), 48, 6), 49, 54), 60), 19, 7) in
  let s20 = chk_err(parse_woff2(wr_u32be(mk_1tbl(s19, 1), 16, 128, 0, 0, 0), 60), 20, 7) in
  let s21 = chk_err(parse_woff2(w(w(w(wr_woff2_hdr(s20, 1, 61, 1, 140, 10), 48, 6), 49, 129), 50, 0), 61), 21, 0) in
  chk_err(parse_woff2(w(w(w(wr_woff2_hdr(s21, 1, 61, 1, 140, 10), 48, 6), 49, 128), 50, 1), 61), 22, 8);

// ---------------------------------------------------------------------------
// Tests 23..32: UIntBase128 bounds, custom tags, transformVersion
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  let s23 = chk_err(parse_woff2(w(w(w(w(w(w(wr_woff2_hdr(s, 1, 64, 1, 140, 10), 48, 6), 49, 129), 50, 129), 51, 129), 52, 129), 53, 129), 64), 23, 8) in
  let s24 = chk_err(parse_woff2(w(w(w(w(w(w(wr_woff2_hdr(s23, 1, 64, 1, 140, 10), 48, 6), 49, 144), 50, 128), 51, 128), 52, 128), 53, 0), 64), 24, 8) in
  let s25 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s24, 1, 50, 1, 82, 10), 48, 6), 49, 129), 50), 25, 8) in
  let s26 = chk_err(parse_woff2(w(w(wr_u32be(wr_woff2_hdr(s25, 1, 64, 1, 82, 10), 49, 84, 69, 83, 84), 48, 63), 53, 20), 64), 26, 0) in
  let s27 = chk_err(parse_woff2(w(w(wr_u32be(wr_woff2_hdr(s26, 1, 64, 1, 82, 10), 49, 31, 69, 83, 84), 48, 63), 53, 20), 64), 27, 9) in
  let s28 = chk_err(parse_woff2(w(w(w(wr_woff2_hdr(s27, 1, 61, 1, 82, 10), 48, 10), 49, 54), 50, 12), 61), 28, 0) in
  let s29 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s28, 1, 60, 1, 82, 10), 48, 202), 49, 54), 60), 29, 0) in
  let s30 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s29, 1, 60, 1, 82, 10), 48, 74), 49, 54), 60), 30, 9) in
  let s31 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s30, 1, 60, 1, 82, 10), 48, 139), 49, 54), 60), 31, 9) in
  chk_err(parse_woff2(w(w(w(wr_woff2_hdr(s31, 1, 61, 1, 82, 10), 48, 70), 49, 54), 50, 20), 61), 32, 0);

// ---------------------------------------------------------------------------
// Tests 33..42: totalCompressedSize, meta/priv bounds, max 32, E2E
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  let s33 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s, 1, 60, 1, 82, 0), 48, 6), 49, 54), 60), 33, 10) in
  let s34 = chk_err(parse_woff2(w(w(wr_woff2_hdr(s33, 1, 60, 1, 82, 11), 48, 6), 49, 54), 60), 34, 10) in
  let s35 = chk_err(parse_woff2(wr_u32be(mk_1tbl(s34, 1), 20, 128, 0, 0, 10), 60), 35, 10) in
  let s36 = chk_err(parse_woff2(wr_u32be_int(wr_u32be_int(wr_u32be_int(w(w(wr_woff2_hdr(s35, 1, 70, 1, 82, 10), 48, 6), 49, 54), 28, 60), 32, 10), 36, 20), 70), 36, 0) in
  let s37 = chk_err(parse_woff2(wr_u32be_int(wr_u32be_int(wr_u32be_int(w(w(wr_woff2_hdr(s36, 1, 70, 1, 82, 10), 48, 6), 49, 54), 28, 59), 32, 10), 36, 20), 70), 37, 11) in
  let s38 = chk_err(parse_woff2(wr_u32be_int(wr_u32be_int(wr_u32be_int(w(w(wr_woff2_hdr(s37, 1, 70, 1, 82, 10), 48, 6), 49, 54), 28, 60), 32, 10), 36, 9), 70), 38, 11) in
  let s39 = chk_err(parse_woff2(wr_u32be_int(wr_u32be_int(w(w(wr_woff2_hdr(s38, 1, 68, 1, 82, 10), 48, 6), 49, 54), 40, 60), 44, 8), 68), 39, 0) in
  let s40 = chk_err(parse_woff2(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_u32be_int(w(w(wr_woff2_hdr(s39, 1, 80, 1, 82, 10), 48, 6), 49, 54), 28, 60), 32, 10), 36, 20), 40, 69), 44, 8), 80), 40, 11) in
  let s41 = chk_err(parse_woff2(mk_32tbl(s40), 132), 41, 0) in
  chk_err_flav(parse_woff2(mk_1tbl(s41, 2), 60), 42, 0, 2);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x574F4632 = "WOF2" = 1464813106
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1464813106);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
