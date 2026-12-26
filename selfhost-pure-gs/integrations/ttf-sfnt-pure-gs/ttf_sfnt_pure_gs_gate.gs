// ---------------------------------------------------------------------------
// OpenType / TrueType SFNT Table Directory & Security Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..2047     SFNT binary buffer (1 byte per i32 slot; max buf_len = 2048 B)
//   7000..7012  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = num_tables
//     7003 = dir_end (12 + num_tables * 16)
//     7004 = has_head (0/1)
//     7005 = head_off
//     7006 = head_len
//     7007 = units_per_em
//     7008 = ver_kind (1=0x00010000, 2="OTTO", 3="true")
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = offset_tbl_ok (1)
//     7941 = dir_sec_ok (1)
//     7942 = head_e2e_ok (1)
//     7943 = magic 0x53464E54 ("SFNT" = 1397116500)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated / oversized buffer (buf_len < 12 or buf_len > 2048)
//   2  = invalid sfntVersion (not 0x00010000, "OTTO", or "true")
//   3  = invalid numTables (< 1 or > 32)
//   4  = invalid searchRange / entrySelector / rangeShift
//   5  = truncated table directory (12 + numTables * 16 > buf_len)
//   6  = non-printable ASCII byte in table tag (< 0x20 or > 0x7E)
//   7  = non-ascending or duplicate table tag order
//   8  = invalid table offset/length bounds (before dir_end, len==0, or > buf_len)
//   9  = overlapping table ranges
//   10 = missing head table
//   11 = invalid head table (len < 54, magic != 0x5F0F3CF5, unitsPerEm out of 16..16384)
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

fn chk_err_ver(s:ints, id:int, expected:int, exp_ver:int) -> ints =
  rec(s, id, (r(s, 7000) == expected && r(s, 7008) == exp_ver) ? 1 : 0);

// ---------------------------------------------------------------------------
// Tag & header helpers (byte-by-byte unsigned comparison, no bit-31 shifts)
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

fn is_head_tag(s:ints, p:int) -> int =
  ((r(s, p) & 255) == 104 && (r(s, p + 1) & 255) == 101 &&
   (r(s, p + 2) & 255) == 97 && (r(s, p + 3) & 255) == 100) ? 1 : 0;

fn sfnt_ver_kind(s:ints) -> int =
  let b0 = r(s, 0) & 255 in
  let b1 = r(s, 1) & 255 in
  let b2 = r(s, 2) & 255 in
  let b3 = r(s, 3) & 255 in
  (b0 == 0 && b1 == 1 && b2 == 0 && b3 == 0) ? 1 :
  (b0 == 79 && b1 == 84 && b2 == 84 && b3 == 79) ? 2 :
  (b0 == 116 && b1 == 114 && b2 == 117 && b3 == 101) ? 3 : 0;

fn max_pow2(n:int) -> int =
  (n >= 32) ? 32 : (n >= 16) ? 16 : (n >= 8) ? 8 : (n >= 4) ? 4 : (n >= 2) ? 2 : 1;

fn log2_pow2(p:int) -> int =
  (p == 32) ? 5 : (p == 16) ? 4 : (p == 8) ? 3 : (p == 4) ? 2 : (p == 2) ? 1 : 0;

// ---------------------------------------------------------------------------
// Table directory validation (single-pass iterate steps, no nested iterate)
// ---------------------------------------------------------------------------
fn __l_rec_bounds(s:ints, p:int, dir_end:int, buf_len:int) -> ints =
  let off = rd_u32be_safe(s, p + 8) in
  let len = rd_u32be_safe(s, p + 12) in
  (off < dir_end || len <= 0 || off > buf_len || len > buf_len - off) ? w(s, 7000, 8) :
  (is_head_tag(s, p) == 1) ? w(w(w(s, 7004, 1), 7005, off), 7006, len) : s;

fn dir_step(s:ints, i:int, buf_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let p = 12 + i * 16 in
  let dir_end = r(s, 7003) in
  (tag_printable(s, p) == 0) ? w(s, 7000, 6) :
  (i > 0 && tag_gt(s, p, p - 16) == 0) ? w(s, 7000, 7) :
  __l_rec_bounds(s, p, dir_end, buf_len);

fn overlap_step(s:ints, k:int, nt:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let i = k / nt in
  let j = k - i * nt in
  (j <= i) ? s :
  let pi = 12 + i * 16 in
  let pj = 12 + j * 16 in
  let oi = rd_u32be_safe(s, pi + 8) in
  let li = rd_u32be_safe(s, pi + 12) in
  let oj = rd_u32be_safe(s, pj + 8) in
  let lj = rd_u32be_safe(s, pj + 12) in
  (oi < oj + lj && oj < oi + li) ? w(s, 7000, 9) : s;

fn __l_check_head(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7004) == 0) ? w(s, 7000, 10) :
  let hoff = r(s, 7005) in
  let hlen = r(s, 7006) in
  (hlen < 54) ? w(s, 7000, 11) :
  let m0 = r(s, hoff + 12) & 255 in
  let m1 = r(s, hoff + 13) & 255 in
  let m2 = r(s, hoff + 14) & 255 in
  let m3 = r(s, hoff + 15) & 255 in
  let upem = rd_u16be(s, hoff + 18) in
  let s1 = w(s, 7007, upem) in
  (m0 != 95 || m1 != 15 || m2 != 60 || m3 != 245 || upem < 16 || upem > 16384) ? w(s1, 7000, 11) : s1;

fn __l_check_tables(s:ints, buf_len:int, nt:int) -> ints =
  let s1 = iterate(dir_step, nt, s, buf_len) in
  let s2 = (r(s1, 7000) != 0) ? s1 : iterate(overlap_step, nt * nt, s1, nt) in
  __l_check_head(s2);

fn __l_check_search(s:ints, buf_len:int, nt:int) -> ints =
  let mp = max_pow2(nt) in
  let exp_sr = mp * 16 in
  let exp_es = log2_pow2(mp) in
  let exp_rs = nt * 16 - exp_sr in
  let sr = rd_u16be(s, 6) in
  let es = rd_u16be(s, 8) in
  let rs = rd_u16be(s, 10) in
  let dir_end = 12 + nt * 16 in
  let s1 = w(w(s, 7002, nt), 7003, dir_end) in
  (sr != exp_sr || es != exp_es || rs != exp_rs) ? w(s1, 7000, 4) :
  (dir_end > buf_len) ? w(s1, 7000, 5) :
  __l_check_tables(s1, buf_len, nt);

fn __l_parse_ver(s:ints, buf_len:int) -> ints =
  let vk = sfnt_ver_kind(s) in
  let s1 = w(s, 7008, vk) in
  (vk == 0) ? w(s1, 7000, 2) :
  let nt = rd_u16be(s1, 4) in
  (nt < 1 || nt > 32) ? w(s1, 7000, 3) :
  __l_check_search(s1, buf_len, nt);

fn parse_sfnt(s:ints, buf_len:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 7000, 0), 7001, buf_len), 7002, 0), 7003, 0), 7004, 0), 7005, 0), 7006, 0), 7007, 0) in
  let s1 = w(s0, 7008, 0) in
  (buf_len < 12 || buf_len > 2048) ? w(s1, 7000, 1) :
  __l_parse_ver(s1, buf_len);

// ---------------------------------------------------------------------------
// Test SFNT builders (single-use linear CPS)
// ---------------------------------------------------------------------------
fn wr_sfnt_hdr(s:ints, vk:int, nt:int) -> ints =
  let s1 = (vk == 1) ? wr_u32be(s, 0, 0, 1, 0, 0) :
           (vk == 2) ? wr_u32be(s, 0, 79, 84, 84, 79) :
           (vk == 3) ? wr_u32be(s, 0, 116, 114, 117, 101) :
           wr_u32be(s, 0, 18, 52, 86, 120) in
  let mp = max_pow2(nt) in
  let sr = mp * 16 in
  let es = log2_pow2(mp) in
  let rs = nt * 16 - sr in
  wr_u16be(wr_u16be(wr_u16be(wr_u16be(s1, 4, nt), 6, sr), 8, es), 10, rs);

fn wr_tbl_rec(s:ints, idx:int, t0:int, t1:int, t2:int, t3:int, off:int, len:int) -> ints =
  let p = 12 + idx * 16 in
  wr_u32be_int(wr_u32be_int(wr_u32be(wr_u32be(s, p, t0, t1, t2, t3), p + 4, 0, 0, 0, 0), p + 8, off), p + 12, len);

fn wr_head_body(s:ints, off:int, upem:int) -> ints =
  wr_u16be(wr_u32be(zero_range(s, off, 54), off + 12, 95, 15, 60, 245), off + 18, upem);

fn mk_valid_1tbl(s:ints, vk:int, upem:int) -> ints =
  // 1 table: 'head' (104,101,97,100) at offset 28, len 54 -> buf_len = 82
  wr_head_body(wr_tbl_rec(wr_sfnt_hdr(s, vk, 1), 0, 104, 101, 97, 100, 28, 54), 28, upem);

fn mk_valid_2tbl(s:ints, vk:int) -> ints =
  // 2 tables: 'cmap'(99,109,97,112) at 44..60, 'head' at 60..114 -> buf_len = 114
  let s1 = wr_sfnt_hdr(s, vk, 2) in
  let s2 = wr_tbl_rec(s1, 0, 99, 109, 97, 112, 44, 16) in
  let s3 = wr_tbl_rec(s2, 1, 104, 101, 97, 100, 60, 54) in
  wr_head_body(s3, 60, 1000);

fn mk_valid_3tbl(s:ints) -> ints =
  // 3 tables: 'OS/2', 'head', 'name' -> dir_end=60, OS/2=60..80, head=80..134, name=134..150 -> buf_len=150
  let s1 = wr_sfnt_hdr(s, 1, 3) in
  let s2 = wr_tbl_rec(s1, 0, 79, 83, 47, 50, 60, 20) in
  let s3 = wr_tbl_rec(s2, 1, 104, 101, 97, 100, 80, 54) in
  let s4 = wr_tbl_rec(s3, 2, 110, 97, 109, 101, 134, 16) in
  wr_head_body(s4, 80, 2048);

fn mk_tbl_step(s:ints, i:int, nt:int) -> ints =
  // tag = 'A' + (i/26), 'a' + (i%26), '0', '0' (strictly ascending printable ASCII)
  let b0 = (i == 31) ? 104 : 65 + (i / 26) in
  let b1 = (i == 31) ? 101 : 97 + (i - (i / 26) * 26) in
  let b2 = (i == 31) ? 97 : 48 in
  let b3 = (i == 31) ? 100 : 48 in
  let off = 12 + nt * 16 + i * 4 in
  let len = (i == 31) ? 54 : 4 in
  wr_tbl_rec(s, i, b0, b1, b2, b3, off, len);

fn mk_valid_32tbl(s:ints) -> ints =
  // dir_end = 12 + 32*16 = 524; tables 0..30 = 4B each (524..648); table 31='head' = 54B (648..702)
  wr_head_body(iterate(mk_tbl_step, 32, wr_sfnt_hdr(s, 1, 32), 32), 648, 1000);

// ---------------------------------------------------------------------------
// Tests 1..12: Offset table framing, sfntVersion, numTables, searchRange
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  // 1: Valid TrueType 0x00010000, 1 table ('head')
  let s1 = chk_err_ver(parse_sfnt(mk_valid_1tbl(s, 1, 1000), 82), 1, 0, 1) in
  // 2: Valid OpenType "OTTO", 1 table
  let s2 = chk_err_ver(parse_sfnt(mk_valid_1tbl(s1, 2, 1000), 82), 2, 0, 2) in
  // 3: Valid Apple "true", 1 table
  let s3 = chk_err_ver(parse_sfnt(mk_valid_1tbl(s2, 3, 2048), 82), 3, 0, 3) in
  // 4: Truncated buffer len=11 -> err 1
  let s4 = chk_err(parse_sfnt(s3, 11), 4, 1) in
  // 5: Empty buffer len=0 -> err 1
  let s5 = chk_err(parse_sfnt(s4, 0), 5, 1) in
  // 6: Oversized buffer len=2049 -> err 1
  let s6 = chk_err(parse_sfnt(s5, 2049), 6, 1) in
  // 7: Invalid sfntVersion -> err 2
  let s7 = chk_err(parse_sfnt(mk_valid_1tbl(s6, 0, 1000), 82), 7, 2) in
  // 8: numTables == 0 -> err 3
  let s8 = chk_err(parse_sfnt(wr_sfnt_hdr(s7, 1, 0), 12), 8, 3) in
  // 9: numTables == 33 (> 32) -> err 3
  let s9 = chk_err(parse_sfnt(wr_sfnt_hdr(s8, 1, 33), 600), 9, 3) in
  // 10: Bad searchRange -> err 4
  let s10 = chk_err(parse_sfnt(wr_u16be(mk_valid_1tbl(s9, 1, 1000), 6, 32), 82), 10, 4) in
  // 11: Bad entrySelector -> err 4
  let s11 = chk_err(parse_sfnt(wr_u16be(mk_valid_1tbl(s10, 1, 1000), 8, 2), 82), 11, 4) in
  // 12: Bad rangeShift -> err 4
  chk_err(parse_sfnt(wr_u16be(mk_valid_1tbl(s11, 1, 1000), 10, 16), 82), 12, 4);

// ---------------------------------------------------------------------------
// Tests 13..22: Multi-table searchRange, dir truncation, tag ASCII/order
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  // 13: Valid 2-table SFNT ('cmap', 'head')
  let s13 = chk_err(parse_sfnt(mk_valid_2tbl(s, 1), 114), 13, 0) in
  // 14: Valid 3-table SFNT ('OS/2', 'head', 'name')
  let s14 = chk_err(parse_sfnt(mk_valid_3tbl(s13), 150), 14, 0) in
  // 15: Truncated table directory (nt=2 needs 44 B, buf_len=43) -> err 5
  let s15 = chk_err(parse_sfnt(mk_valid_2tbl(s14, 1), 43), 15, 5) in
  // 16: Truncated table directory (nt=1 needs 28 B, buf_len=27) -> err 5
  let s16 = chk_err(parse_sfnt(mk_valid_1tbl(s15, 1, 1000), 27), 16, 5) in
  // 17: Non-printable tag byte 0x1F -> err 6
  let s17 = chk_err(parse_sfnt(w(mk_valid_1tbl(s16, 1, 1000), 12, 31), 82), 17, 6) in
  // 18: Non-printable tag byte 0x7F -> err 6
  let s18 = chk_err(parse_sfnt(w(mk_valid_1tbl(s17, 1, 1000), 15, 127), 82), 18, 6) in
  // 19: Non-printable tag byte 0x80 -> err 6
  let s19 = chk_err(parse_sfnt(w(mk_valid_1tbl(s18, 1, 1000), 13, 128), 82), 19, 6) in
  // 20: Printable space 0x20 allowed in tag ('    ' < 'head') -> OK
  let s20 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_2tbl(s19, 1), 0, 32, 32, 32, 32, 44, 16), 114), 20, 0) in
  // 21: Duplicate tags ('head', 'head') -> err 7
  let s21 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_2tbl(s20, 1), 0, 104, 101, 97, 100, 44, 16), 114), 21, 7) in
  // 22: Unsorted tags ('name', 'head') -> err 7
  chk_err(parse_sfnt(wr_tbl_rec(mk_valid_2tbl(s21, 1), 0, 110, 97, 109, 101, 44, 16), 114), 22, 7);

// ---------------------------------------------------------------------------
// Tests 23..32: Bounds, overflow safety, anti-overlap
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  // 23: Table offset before dir_end (off=27 < 28) -> err 8
  let s23 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_1tbl(s, 1, 1000), 0, 104, 101, 97, 100, 27, 54), 82), 23, 8) in
  // 24: Table length == 0 -> err 8
  let s24 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_1tbl(s23, 1, 1000), 0, 104, 101, 97, 100, 28, 0), 82), 24, 8) in
  // 25: Table offset + length > buf_len (off=28, len=55, buf=82) -> err 8
  let s25 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_1tbl(s24, 1, 1000), 0, 104, 101, 97, 100, 28, 55), 82), 25, 8) in
  // 26: Table offset >= buf_len -> err 8
  let s26 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_1tbl(s25, 1, 1000), 0, 104, 101, 97, 100, 100, 54), 82), 26, 8) in
  // 27: Table offset high-bit set (0x80000000) rejected safely -> err 8
  let s27 = chk_err(parse_sfnt(wr_u32be(mk_valid_1tbl(s26, 1, 1000), 20, 128, 0, 0, 0), 82), 27, 8) in
  // 28: Table length high-bit set (0x80000000) rejected safely -> err 8
  let s28 = chk_err(parse_sfnt(wr_u32be(mk_valid_1tbl(s27, 1, 1000), 24, 128, 0, 0, 0), 82), 28, 8) in
  // 29: Overlapping tables ('cmap' 44..61 overlaps 'head' 60..114) -> err 9
  let s29 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_2tbl(s28, 1), 0, 99, 109, 97, 112, 44, 17), 114), 29, 9) in
  // 30: Adjacent non-overlapping tables ('cmap' 44..60, 'head' 60..114) -> OK
  let s30 = chk_err(parse_sfnt(mk_valid_2tbl(s29, 2), 114), 30, 0) in
  // 31: Identical offset/length overlap ('cmap' 60..114 == 'head' 60..114) -> err 9
  let s31 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_2tbl(s30, 1), 0, 99, 109, 97, 112, 60, 54), 114), 31, 9) in
  // 32: Out-of-order non-overlapping offsets (valid if disjoint: 'cmap' 114..130, 'head' 60..114) -> OK
  chk_err(parse_sfnt(wr_tbl_rec(mk_valid_2tbl(s31, 1), 0, 99, 109, 97, 112, 114, 16), 130), 32, 0);

// ---------------------------------------------------------------------------
// Tests 33..42: head table presence, length, magic, unitsPerEm, max 32, E2E
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  // 33: Missing 'head' table -> err 10
  let s33 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_1tbl(s, 1, 1000), 0, 99, 109, 97, 112, 28, 54), 82), 33, 10) in
  // 34: 'head' table too short (len=53 < 54) -> err 11
  let s34 = chk_err(parse_sfnt(wr_tbl_rec(mk_valid_1tbl(s33, 1, 1000), 0, 104, 101, 97, 100, 28, 53), 81), 34, 11) in
  // 35: 'head' bad magicNumber (0x5F0F3CF4) -> err 11
  let s35 = chk_err(parse_sfnt(w(mk_valid_1tbl(s34, 1, 1000), 43, 244), 82), 35, 11) in
  // 36: 'head' zero magicNumber -> err 11
  let s36 = chk_err(parse_sfnt(wr_u32be(mk_valid_1tbl(s35, 1, 1000), 40, 0, 0, 0, 0), 82), 36, 11) in
  // 37: 'head' unitsPerEm too small (15 < 16) -> err 11
  let s37 = chk_err(parse_sfnt(mk_valid_1tbl(s36, 1, 15), 82), 37, 11) in
  // 38: 'head' unitsPerEm minimum valid (16) -> OK
  let s38 = chk_err(parse_sfnt(mk_valid_1tbl(s37, 1, 16), 82), 38, 0) in
  // 39: 'head' unitsPerEm maximum valid (16384) -> OK
  let s39 = chk_err(parse_sfnt(mk_valid_1tbl(s38, 1, 16384), 82), 39, 0) in
  // 40: 'head' unitsPerEm too large (16385 > 16384) -> err 11
  let s40 = chk_err(parse_sfnt(mk_valid_1tbl(s39, 1, 16385), 82), 40, 11) in
  // 41: Full 32-table cap valid SFNT (dir_end=524, head at 648..702) -> OK
  let s41 = chk_err(parse_sfnt(mk_valid_32tbl(s40), 702), 41, 0) in
  // 42: E2E valid "OTTO" 2-table with valid 'head' -> OK (ver_kind=2)
  chk_err_ver(parse_sfnt(mk_valid_2tbl(s41, 2), 114), 42, 0, 2);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x53464E54 = "SFNT" = 1397116500
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1397116500);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
