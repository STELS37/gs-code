// ---------------------------------------------------------------------------
// W3C WOFF 1.0 Font Format Header & Directory Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..2047     WOFF 1.0 binary buffer (1 byte per i32 slot; max buf_len = 2048 B)
//   7000..7008  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = num_tables
//     7003 = dir_end (44 + num_tables * 20)
//     7004 = flavor_kind (1=0x00010000, 2="OTTO", 3="true")
//     7005 = total_sfnt_size
//     7006 = max_tbl_end
//     7007 = meta_end
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = dir_sec_ok (1)
//     7942 = opt_e2e_ok (1)
//     7943 = magic 0x574F4646 ("WOFF" = 1464813126)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated / oversized buffer (buf_len < 44 or buf_len > 2048)
//   2  = invalid signature (!= "wOFF")
//   3  = invalid SFNT flavor (not 0x00010000, "OTTO", or "true")
//   4  = reserved != 0
//   5  = length != buf_len (truncation / trailing garbage / overflow)
//   6  = invalid numTables (< 1 or > 32) or truncated directory
//   7  = totalSfntSize out of bounds (< 12 + numTables*16 or > 64 MiB)
//   8  = non-printable ASCII tag or unsorted/duplicate tag order
//   9  = invalid table record (offset/alignment/compLength/origLength bounds)
//  10  = overlapping table ranges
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

fn align4(n:int) -> int =
  let rem = n & 3 in
  (rem == 0) ? n : (n + (4 - rem));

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
// Tag & signature helpers
// ---------------------------------------------------------------------------
fn is_printable(b:int) -> int =
  let u = b & 255 in
  (u >= 32 && u <= 126) ? 1 : 0;

fn tag_printable(s:ints, p:int) -> int =
  (is_printable(r(s, p)) == 1 && is_printable(r(s, p + 1)) == 1 &&
   is_printable(r(s, p + 2)) == 1 && is_printable(r(s, p + 3)) == 1) ? 1 : 0;

fn tag_gt(s:ints, p_cur:int, p_prev:int) -> int =
  let c0 = r(s, p_cur) & 255 in let q0 = r(s, p_prev) & 255 in
  (c0 != q0) ? (c0 > q0 ? 1 : 0) :
  let c1 = r(s, p_cur + 1) & 255 in let q1 = r(s, p_prev + 1) & 255 in
  (c1 != q1) ? (c1 > q1 ? 1 : 0) :
  let c2 = r(s, p_cur + 2) & 255 in let q2 = r(s, p_prev + 2) & 255 in
  (c2 != q2) ? (c2 > q2 ? 1 : 0) :
  ((r(s, p_cur + 3) & 255) > (r(s, p_prev + 3) & 255) ? 1 : 0);

fn is_woff_sig(s:ints) -> int =
  ((r(s, 0) & 255) == 119 && (r(s, 1) & 255) == 79 &&
   (r(s, 2) & 255) == 70 && (r(s, 3) & 255) == 70) ? 1 : 0;

fn flavor_kind(s:ints) -> int =
  let b0 = r(s, 4) & 255 in
  let b1 = r(s, 5) & 255 in
  let b2 = r(s, 6) & 255 in
  let b3 = r(s, 7) & 255 in
  (b0 == 0 && b1 == 1 && b2 == 0 && b3 == 0) ? 1 :
  (b0 == 79 && b1 == 84 && b2 == 84 && b3 == 79) ? 2 :
  (b0 == 116 && b1 == 114 && b2 == 117 && b3 == 101) ? 3 : 0;

// ---------------------------------------------------------------------------
// Directory & optional block validation (zero nested iterate)
// ---------------------------------------------------------------------------
fn __l_rec_bounds(s:ints, p:int, dir_end:int, buf_len:int) -> ints =
  let off = rd_u32be_safe(s, p + 4) in
  let clen = rd_u32be_safe(s, p + 8) in
  let olen = rd_u32be_safe(s, p + 12) in
  (off < dir_end || (off & 3) != 0 || clen <= 0 || olen <= 0 ||
   clen > olen || off > buf_len || clen > buf_len - off) ? w(s, 7000, 9) :
  let tend = off + align4(clen) in
  let prev_max = r(s, 7006) in
  w(s, 7006, (tend > prev_max) ? tend : prev_max);

fn dir_step(s:ints, i:int, buf_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let p = 44 + i * 20 in
  let dir_end = r(s, 7003) in
  (tag_printable(s, p) == 0) ? w(s, 7000, 8) :
  (i > 0 && tag_gt(s, p, p - 20) == 0) ? w(s, 7000, 8) :
  __l_rec_bounds(s, p, dir_end, buf_len);

fn overlap_step(s:ints, k:int, nt:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let i = k / nt in
  let j = k - i * nt in
  (j <= i) ? s :
  let pi = 44 + i * 20 in
  let pj = 44 + j * 20 in
  let oi = rd_u32be_safe(s, pi + 4) in
  let ci = rd_u32be_safe(s, pi + 8) in
  let oj = rd_u32be_safe(s, pj + 4) in
  let cj = rd_u32be_safe(s, pj + 8) in
  let ei = oi + ci in
  let ej = oj + cj in
  (oi < ej && oj < ei) ? w(s, 7000, 10) : s;

fn __l_check_priv(s:ints, buf_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let poff = rd_u32be_safe(s, 36) in
  let plen = rd_u32be_safe(s, 40) in
  let min_off = (r(s, 7007) > r(s, 7006)) ? r(s, 7007) : r(s, 7006) in
  (poff == 0 && plen == 0) ? s :
  (poff < min_off || plen <= 0 || poff > buf_len || plen > buf_len - poff) ? w(s, 7000, 11) : s;

fn __l_check_meta(s:ints, buf_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let moff = rd_u32be_safe(s, 24) in
  let mlen = rd_u32be_safe(s, 28) in
  let molen = rd_u32be_safe(s, 32) in
  let min_off = r(s, 7006) in
  (moff == 0 && mlen == 0 && molen == 0) ? __l_check_priv(s, buf_len) :
  (moff < min_off || mlen <= 0 || molen < mlen || moff > buf_len || mlen > buf_len - moff) ? w(s, 7000, 11) :
  __l_check_priv(w(s, 7007, moff + align4(mlen)), buf_len);

fn __l_check_tables(s:ints, buf_len:int, nt:int) -> ints =
  let s1 = iterate(dir_step, nt, s, buf_len) in
  let s2 = (r(s1, 7000) != 0) ? s1 : iterate(overlap_step, nt * nt, s1, nt) in
  __l_check_meta(s2, buf_len);

fn __l_check_sfnt_sz(s:ints, buf_len:int, nt:int) -> ints =
  let tsz = rd_u32be_safe(s, 16) in
  let min_sfnt = 12 + nt * 16 in
  let s1 = w(s, 7005, tsz) in
  // 64 MiB = 67108864
  (tsz < min_sfnt || tsz > 67108864) ? w(s1, 7000, 7) :
  __l_check_tables(s1, buf_len, nt);

fn __l_check_hdr(s:ints, buf_len:int) -> ints =
  let fk = flavor_kind(s) in
  let s1 = w(s, 7004, fk) in
  (is_woff_sig(s1) == 0) ? w(s1, 7000, 2) :
  (fk == 0) ? w(s1, 7000, 3) :
  (rd_u16be(s1, 14) != 0) ? w(s1, 7000, 4) :
  let wlen = rd_u32be_safe(s1, 8) in
  (wlen != buf_len) ? w(s1, 7000, 5) :
  let nt = rd_u16be(s1, 12) in
  let dir_end = 44 + nt * 20 in
  let s2 = w(w(w(s1, 7002, nt), 7003, dir_end), 7006, dir_end) in
  (nt < 1 || nt > 32 || dir_end > buf_len) ? w(s2, 7000, 6) :
  __l_check_sfnt_sz(s2, buf_len, nt);

fn parse_woff(s:ints, buf_len:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 7000, 0), 7001, buf_len), 7002, 0), 7003, 0), 7004, 0), 7005, 0), 7006, 0), 7007, 0) in
  (buf_len < 44 || buf_len > 2048) ? w(s0, 7000, 1) :
  __l_check_hdr(s0, buf_len);

// ---------------------------------------------------------------------------
// Test WOFF 1.0 builders (single-use linear CPS)
// ---------------------------------------------------------------------------
fn wr_woff_hdr(s:ints, fk:int, wlen:int, nt:int, tsz:int) -> ints =
  let s0 = zero_range(s, 0, 44) in
  let s1 = wr_u32be(s0, 0, 119, 79, 70, 70) in
  let s2 = (fk == 1) ? wr_u32be(s1, 4, 0, 1, 0, 0) :
           (fk == 2) ? wr_u32be(s1, 4, 79, 84, 84, 79) :
           (fk == 3) ? wr_u32be(s1, 4, 116, 114, 117, 101) :
           wr_u32be(s1, 4, 18, 52, 86, 120) in
  wr_u32be_int(wr_u16be(wr_u16be(wr_u32be_int(s2, 8, wlen), 12, nt), 14, 0), 16, tsz);

fn wr_tbl(s:ints, i:int, t0:int, t1:int, t2:int, t3:int, off:int, clen:int, olen:int) -> ints =
  let p = 44 + i * 20 in
  wr_u32be(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_u32be(s, p, t0, t1, t2, t3), p + 4, off), p + 8, clen), p + 12, olen), p + 16, 0, 0, 0, 0);

fn mk_1tbl(s:ints, fk:int) -> ints =
  // dir_end=64, table 'head' at 64..80 (16 B comp, 54 B orig), buf_len=80, tsz=82
  wr_tbl(wr_woff_hdr(s, fk, 80, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54);

fn mk_2tbl(s:ints, fk:int) -> ints =
  // dir_end=84, 'cmap' at 84..96 (12 B), 'head' at 96..112 (16 B), buf_len=112, tsz=114
  wr_tbl(wr_tbl(wr_woff_hdr(s, fk, 112, 2, 114), 0, 99, 109, 97, 112, 84, 12, 24), 1, 104, 101, 97, 100, 96, 16, 54);

fn mk_32_step(s:ints, i:int, nt:int) -> ints =
  let b0 = 65 + (i / 26) in
  let b1 = 97 + (i - (i / 26) * 26) in
  let off = 44 + nt * 20 + i * 4 in
  wr_tbl(s, i, b0, b1, 48, 48, off, 4, 8);

fn mk_32tbl(s:ints) -> ints =
  // dir_end = 44 + 32*20 = 684; 32 * 4 = 128 => buf_len = 812; min_sfnt = 524
  iterate(mk_32_step, 32, wr_woff_hdr(s, 1, 812, 32, 780), 32);

// ---------------------------------------------------------------------------
// Tests 1..12: WOFF header framing, signature, flavor, reserved, length
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  // 1: Valid TrueType 0x00010000 1-table
  let s1 = chk_err_flav(parse_woff(mk_1tbl(s, 1), 80), 1, 0, 1) in
  // 2: Valid OpenType "OTTO" 1-table
  let s2 = chk_err_flav(parse_woff(mk_1tbl(s1, 2), 80), 2, 0, 2) in
  // 3: Valid Apple "true" 1-table
  let s3 = chk_err_flav(parse_woff(mk_1tbl(s2, 3), 80), 3, 0, 3) in
  // 4: Truncated buffer len=43 -> err 1
  let s4 = chk_err(parse_woff(s3, 43), 4, 1) in
  // 5: Empty buffer len=0 -> err 1
  let s5 = chk_err(parse_woff(s4, 0), 5, 1) in
  // 6: Oversized buffer len=2049 -> err 1
  let s6 = chk_err(parse_woff(s5, 2049), 6, 1) in
  // 7: Bad signature "wOF2" -> err 2
  let s7 = chk_err(parse_woff(w(mk_1tbl(s6, 1), 3, 50), 80), 7, 2) in
  // 8: Zero signature -> err 2
  let s8 = chk_err(parse_woff(wr_u32be(mk_1tbl(s7, 1), 0, 0, 0, 0, 0), 80), 8, 2) in
  // 9: Invalid flavor -> err 3
  let s9 = chk_err(parse_woff(mk_1tbl(s8, 0), 80), 9, 3) in
  // 10: Non-zero reserved -> err 4
  let s10 = chk_err(parse_woff(wr_u16be(mk_1tbl(s9, 1), 14, 1), 80), 10, 4) in
  // 11: length mismatch (trailing garbage: hdr=80, buf=81) -> err 5
  let s11 = chk_err(parse_woff(mk_1tbl(s10, 1), 81), 11, 5) in
  // 12: length mismatch (truncation: hdr=80, buf=79) -> err 5
  chk_err(parse_woff(mk_1tbl(s11, 1), 79), 12, 5);

// ---------------------------------------------------------------------------
// Tests 13..22: numTables, dir truncation, totalSfntSize anti-bomb
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  // 13: length high-bit set -> err 5
  let s13 = chk_err(parse_woff(wr_u32be(mk_1tbl(s, 1), 8, 128, 0, 0, 80), 80), 13, 5) in
  // 14: numTables == 0 -> err 6
  let s14 = chk_err(parse_woff(wr_woff_hdr(s13, 1, 80, 0, 82), 80), 14, 6) in
  // 15: numTables == 33 (> 32) -> err 6
  let s15 = chk_err(parse_woff(wr_woff_hdr(s14, 1, 800, 33, 900), 800), 15, 6) in
  // 16: Truncated directory (nt=2 needs 84 B, len=83) -> err 6
  let s16 = chk_err(parse_woff(wr_woff_hdr(s15, 1, 83, 2, 100), 83), 16, 6) in
  // 17: totalSfntSize too small (nt=1 min=28, got=27) -> err 7
  let s17 = chk_err(parse_woff(wr_tbl(wr_woff_hdr(s16, 1, 80, 1, 27), 0, 104, 101, 97, 100, 64, 16, 54), 80), 17, 7) in
  // 18: totalSfntSize exact min (28) -> OK
  let s18 = chk_err(parse_woff(wr_tbl(wr_woff_hdr(s17, 1, 80, 1, 28), 0, 104, 101, 97, 100, 64, 16, 54), 80), 18, 0) in
  // 19: totalSfntSize exact cap (64 MiB = 67108864) -> OK
  let s19 = chk_err(parse_woff(wr_tbl(wr_woff_hdr(s18, 1, 80, 1, 67108864), 0, 104, 101, 97, 100, 64, 16, 54), 80), 19, 0) in
  // 20: totalSfntSize over cap (64 MiB + 1 = 67108865) -> err 7
  let s20 = chk_err(parse_woff(wr_tbl(wr_woff_hdr(s19, 1, 80, 1, 67108865), 0, 104, 101, 97, 100, 64, 16, 54), 80), 20, 7) in
  // 21: totalSfntSize high-bit set -> err 7
  let s21 = chk_err(parse_woff(wr_u32be(mk_1tbl(s20, 1), 16, 128, 0, 0, 0), 80), 21, 7) in
  // 22: Valid 2-table WOFF
  chk_err(parse_woff(mk_2tbl(s21, 1), 112), 22, 0);

// ---------------------------------------------------------------------------
// Tests 23..32: Tags, alignment, compLength <= origLength, bounds, overlap
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  // 23: Non-printable tag byte 0x1F -> err 8
  let s23 = chk_err(parse_woff(w(mk_1tbl(s, 1), 44, 31), 80), 23, 8) in
  // 24: Non-printable tag byte 0x7F -> err 8
  let s24 = chk_err(parse_woff(w(mk_1tbl(s23, 1), 47, 127), 80), 24, 8) in
  // 25: Duplicate tags ('head', 'head') -> err 8
  let s25 = chk_err(parse_woff(wr_tbl(mk_2tbl(s24, 1), 0, 104, 101, 97, 100, 84, 12, 24), 112), 25, 8) in
  // 26: Unsorted tags ('name', 'head') -> err 8
  let s26 = chk_err(parse_woff(wr_tbl(mk_2tbl(s25, 1), 0, 110, 97, 109, 101, 84, 12, 24), 112), 26, 8) in
  // 27: Table offset before dir_end (60 < 64) -> err 9
  let s27 = chk_err(parse_woff(wr_tbl(mk_1tbl(s26, 1), 0, 104, 101, 97, 100, 60, 16, 54), 80), 27, 9) in
  // 28: Unaligned table offset (65 & 3 != 0) -> err 9
  let s28 = chk_err(parse_woff(wr_tbl(mk_1tbl(s27, 1), 0, 104, 101, 97, 100, 65, 15, 54), 80), 28, 9) in
  // 29: compLength == 0 -> err 9
  let s29 = chk_err(parse_woff(wr_tbl(mk_1tbl(s28, 1), 0, 104, 101, 97, 100, 64, 0, 54), 80), 29, 9) in
  // 30: compLength > origLength (20 > 16) -> err 9
  let s30 = chk_err(parse_woff(wr_tbl(mk_1tbl(s29, 1), 0, 104, 101, 97, 100, 64, 20, 16), 80), 30, 9) in
  // 31: Table offset + compLength > buf_len -> err 9
  let s31 = chk_err(parse_woff(wr_tbl(mk_1tbl(s30, 1), 0, 104, 101, 97, 100, 64, 17, 54), 80), 31, 9) in
  // 32: Overlapping tables ('cmap' 84..100 overlaps 'head' 96..112) -> err 10
  chk_err(parse_woff(wr_tbl(mk_2tbl(s31, 1), 0, 99, 109, 97, 112, 84, 16, 24), 112), 32, 10);

// ---------------------------------------------------------------------------
// Tests 33..42: Uncompressed equal len, meta/priv bounds, max 32, E2E
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  // 33: compLength == origLength (uncompressed table) -> OK
  let s33 = chk_err(parse_woff(wr_tbl(mk_1tbl(s, 1), 0, 104, 101, 97, 100, 64, 16, 16), 80), 33, 0) in
  // 34: Valid metadata block at offset 80 (len=10, orig=20, buf=90) -> OK
  let s34 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s33, 1, 90, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 24, 80), 28, 10), 32, 20), 90), 34, 0) in
  // 35: Metadata block overlaps table (off=76 < 80) -> err 11
  let s35 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s34, 1, 90, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 24, 76), 28, 10), 32, 20), 90), 35, 11) in
  // 36: Metadata block out of bounds (off=80, len=11, buf=90) -> err 11
  let s36 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s35, 1, 90, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 24, 80), 28, 11), 32, 20), 90), 36, 11) in
  // 37: Metadata origLength < metaLength -> err 11
  let s37 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s36, 1, 90, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 24, 80), 28, 10), 32, 9), 90), 37, 11) in
  // 38: Valid private block after tables (off=80, len=8, buf=88) -> OK
  let s38 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s37, 1, 88, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 36, 80), 40, 8), 88), 38, 0) in
  // 39: Private block with zero length & non-zero offset -> err 11
  let s39 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s38, 1, 88, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 36, 80), 40, 0), 88), 39, 11) in
  // 40: Private block overlaps padded meta block (meta 80..90 padded to 92, priv at 90) -> err 11
  let s40 = chk_err(parse_woff(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_u32be_int(wr_tbl(wr_woff_hdr(s39, 1, 100, 1, 82), 0, 104, 101, 97, 100, 64, 16, 54), 24, 80), 28, 10), 32, 20), 36, 90), 40, 8), 100), 40, 11) in
  // 41: Full 32-table cap valid WOFF (buf_len=812) -> OK
  let s41 = chk_err(parse_woff(mk_32tbl(s40), 812), 41, 0) in
  // 42: E2E valid "OTTO" 2-table WOFF -> OK (flavor_kind=2)
  chk_err_flav(parse_woff(mk_2tbl(s41, 2), 112), 42, 0, 2);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x574F4646 = "WOFF" = 1464813126
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1464813126);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
