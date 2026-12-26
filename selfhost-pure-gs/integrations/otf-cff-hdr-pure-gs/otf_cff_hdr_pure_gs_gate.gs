// ---------------------------------------------------------------------------
// Adobe OpenType CFF 1.0 Header & INDEX Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..2047     CFF 1.0 binary buffer (1 byte per i32 slot; max buf_len = 2048 B)
//   7000..7008  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = hdr_size
//     7003 = pos (current INDEX cursor / final end_pos)
//     7004 = prev_off (offset check scratch)
//     7005 = last_off (offset check scratch)
//     7006 = idx_kind (0=Name, 1=TopDICT, 2=String, 3=GlobalSubr)
//     7007 = strict_exact (1=reject trailing bytes after GlobalSubr INDEX)
//     7008 = total_entries (sum of counts across 4 INDEXes)
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = idx_sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x43464631 ("CFF1" = 1128678961)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated / oversized buffer (buf_len < 4 or buf_len > 2048)
//   2  = invalid CFF version (major != 1 or minor != 0)
//   3  = invalid hdrSize (< 4 or > 32 or > buf_len)
//   4  = invalid header offSize (< 1 or > 4)
//   5  = truncated INDEX header (missing count or offSize)
//   6  = INDEX count > 64 (anti-DoS cap)
//   7  = invalid INDEX offSize (< 1 or > 4)
//   8  = truncated INDEX offset array
//   9  = invalid INDEX offset (first!=1, decreasing, overflow, or out of bounds)
//  10  = non-printable ASCII byte in Name INDEX entry
//  11  = trailing garbage after 4th INDEX (when strict_exact == 1)
// ---------------------------------------------------------------------------

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u16be(s:ints, p:int) -> int =
  ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);

fn wr_u16be(s:ints, p:int, v:int) -> ints =
  w(w(s, p, (v >> 8) & 255), p + 1, v & 255);

fn rd_off_safe(s:ints, p:int, osz:int) -> int =
  (osz == 1) ? (r(s, p) & 255) :
  (osz == 2) ? (((r(s, p) & 255) << 8) | (r(s, p + 1) & 255)) :
  (osz == 3) ? (((r(s, p) & 255) << 16) | ((r(s, p + 1) & 255) << 8) | (r(s, p + 2) & 255)) :
  let b0 = r(s, p) & 255 in
  (b0 >= 128) ? -1 : ((b0 << 24) | ((r(s, p + 1) & 255) << 16) | ((r(s, p + 2) & 255) << 8) | (r(s, p + 3) & 255));

fn is_printable(b:int) -> int =
  let u = b & 255 in
  (u >= 32 && u <= 126) ? 1 : 0;

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

fn chk_err_cnt(s:ints, id:int, expected:int, exp_cnt:int) -> ints =
  rec(s, id, (r(s, 7000) == expected && r(s, 7008) == exp_cnt) ? 1 : 0);

// ---------------------------------------------------------------------------
// INDEX validation (no nested iterate: flat step functions per INDEX)
// ---------------------------------------------------------------------------
fn off_step(s:ints, i:int, packed:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let osz = packed & 7 in
  let arr_pos = packed >> 3 in
  let cur = rd_off_safe(s, arr_pos + i * osz, osz) in
  let prev = r(s, 7004) in
  (cur < 1) ? w(s, 7000, 9) :
  (i == 0 && cur != 1) ? w(s, 7000, 9) :
  (i > 0 && cur < prev) ? w(s, 7000, 9) :
  w(w(s, 7004, cur), 7005, cur);

fn ascii_step(s:ints, i:int, data_base:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (is_printable(r(s, data_base + i)) == 0) ? w(s, 7000, 10) : s;

fn __l_after_offs(s:ints, data_base:int, buf_len:int, check_ascii:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let last_off = r(s, 7005) in
  let dlen = last_off - 1 in
  (dlen < 0 || dlen > buf_len - data_base) ? w(s, 7000, 9) :
  let s1 = (check_ascii == 1 && dlen > 0) ? iterate(ascii_step, dlen, s, data_base) : s in
  w(s1, 7003, data_base + dlen);

fn __l_parse_idx_body(s:ints, pos:int, buf_len:int, count:int, check_ascii:int) -> ints =
  (pos + 3 > buf_len) ? w(s, 7000, 5) :
  (count > 64) ? w(s, 7000, 6) :
  let osz = r(s, pos + 2) & 255 in
  (osz < 1 || osz > 4) ? w(s, 7000, 7) :
  let arr_bytes = (count + 1) * osz in
  let data_base = pos + 3 + arr_bytes in
  (data_base > buf_len) ? w(s, 7000, 8) :
  let packed = ((pos + 3) << 3) | osz in
  let s1 = w(w(w(s, 7004, 0), 7005, 0), 7008, r(s, 7008) + count) in
  __l_after_offs(iterate(off_step, count + 1, s1, packed), data_base, buf_len, check_ascii);

fn parse_one_idx(s:ints, buf_len:int, check_ascii:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let pos = r(s, 7003) in
  (pos + 2 > buf_len) ? w(s, 7000, 5) :
  let count = rd_u16be(s, pos) in
  (count == 0) ? w(s, 7003, pos + 2) :
  __l_parse_idx_body(s, pos, buf_len, count, check_ascii);

fn __l_check_trail(s:ints, buf_len:int, strict_exact:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (strict_exact != 0 && r(s, 7003) != buf_len) ? w(s, 7000, 11) : s;

fn __l_parse_4_idx(s:ints, buf_len:int, strict_exact:int) -> ints =
  let s0 = parse_one_idx(w(s, 7006, 0), buf_len, 1) in
  let s1 = parse_one_idx(w(s0, 7006, 1), buf_len, 0) in
  let s2 = parse_one_idx(w(s1, 7006, 2), buf_len, 0) in
  let s3 = parse_one_idx(w(s2, 7006, 3), buf_len, 0) in
  __l_check_trail(s3, buf_len, strict_exact);

fn __l_check_hdr(s:ints, buf_len:int, strict_exact:int) -> ints =
  let mj = r(s, 0) & 255 in
  let mn = r(s, 1) & 255 in
  let hsz = r(s, 2) & 255 in
  let osz = r(s, 3) & 255 in
  let s1 = w(w(s, 7002, hsz), 7003, hsz) in
  (mj != 1 || mn != 0) ? w(s1, 7000, 2) :
  (hsz < 4 || hsz > 32 || hsz > buf_len) ? w(s1, 7000, 3) :
  (osz < 1 || osz > 4) ? w(s1, 7000, 4) :
  __l_parse_4_idx(s1, buf_len, strict_exact);

fn parse_cff(s:ints, buf_len:int, strict_exact:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 7000, 0), 7001, buf_len), 7002, 0), 7003, 0), 7004, 0), 7005, 0), 7006, 0), 7007, strict_exact) in
  let s1 = w(s0, 7008, 0) in
  (buf_len < 4 || buf_len > 2048) ? w(s1, 7000, 1) :
  __l_check_hdr(s1, buf_len, strict_exact);

// ---------------------------------------------------------------------------
// Test CFF 1.0 builders (single-use linear CPS)
// ---------------------------------------------------------------------------
fn wr_hdr(s:ints, mj:int, mn:int, hsz:int, osz:int) -> ints =
  w(w(w(w(s, 0, mj), 1, mn), 2, hsz), 3, osz);

fn wr_empty_idx(s:ints, p:int) -> ints =
  wr_u16be(s, p, 0);

fn wr_idx1_b2(s:ints, p:int, first_off:int, b0:int, b1:int) -> ints =
  w(w(w(w(w(wr_u16be(s, p, 1), p + 2, 1), p + 3, first_off), p + 4, 3), p + 5, b0), p + 6, b1);

fn mk_min_4empty(s:ints) -> ints =
  wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_hdr(s, 1, 0, 4, 1), 4), 6), 8), 10);

fn mk_name1_idx(s:ints, p:int, osz:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = w(wr_u16be(s, p, 1), p + 2, osz) in
  let s2 = (osz == 1) ? w(w(s1, p + 3, 1), p + 4, 5) :
           (osz == 2) ? wr_u16be(wr_u16be(s1, p + 3, 1), p + 5, 5) :
           (osz == 3) ? w(w(w(w(w(w(s1, p + 3, 0), p + 4, 0), p + 5, 1), p + 6, 0), p + 7, 0), p + 8, 5) :
           w(w(w(w(w(w(w(w(s1, p + 3, 0), p + 4, 0), p + 5, 0), p + 6, 1), p + 7, 0), p + 8, 0), p + 9, 0), p + 10, 5) in
  let d = p + 3 + 2 * osz in
  w(w(w(w(s2, d, c0), d + 1, c1), d + 2, c2), d + 3, c3);

fn mk_std_1font(s:ints) -> ints =
  wr_empty_idx(wr_empty_idx(wr_empty_idx(mk_name1_idx(wr_hdr(s, 1, 0, 4, 1), 4, 1, 84, 101, 115, 116), 13), 15), 17);

fn wr_64_step(s:ints, i:int, base:int) -> ints =
  w(s, base + i, 1 + i);

fn wr_64a_step(s:ints, i:int, base:int) -> ints =
  w(s, base + i, 65);

fn mk_64_name(s:ints) -> ints =
  let s1 = w(wr_u16be(wr_hdr(s, 1, 0, 4, 1), 4, 64), 6, 1) in
  let s2 = iterate(wr_64_step, 65, s1, 7) in
  let s3 = iterate(wr_64_step, 64, s2, 72) in
  wr_empty_idx(wr_empty_idx(wr_empty_idx(s3, 136), 138), 140);

fn mk_64_name_ascii(s:ints) -> ints =
  let s1 = w(wr_u16be(wr_hdr(s, 1, 0, 4, 1), 4, 64), 6, 1) in
  let s2 = iterate(wr_64_step, 65, s1, 7) in
  let s3 = iterate(wr_64a_step, 64, s2, 72) in
  wr_empty_idx(wr_empty_idx(wr_empty_idx(s3, 136), 138), 140);

// ---------------------------------------------------------------------------
// Tests 1..12: Header framing (version, hdrSize, offSize)
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  let s1 = chk_err(parse_cff(mk_min_4empty(s), 12, 1), 1, 0) in
  let s2 = chk_err(parse_cff(s1, 3, 1), 2, 1) in
  let s3 = chk_err(parse_cff(s2, 0, 1), 3, 1) in
  let s4 = chk_err(parse_cff(s3, 2049, 1), 4, 1) in
  let s5 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s4), 2, 0, 4, 1), 12, 1), 5, 2) in
  let s6 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s5), 1, 1, 4, 1), 12, 1), 6, 2) in
  let s7 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s6), 1, 0, 3, 1), 12, 1), 7, 3) in
  let s8 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s7), 1, 0, 33, 1), 48, 1), 8, 3) in
  let s9 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s8), 1, 0, 16, 1), 12, 1), 9, 3) in
  let s10 = chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_hdr(s9, 1, 0, 8, 1), 8), 10), 12), 14), 16, 1), 10, 0) in
  let s11 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s10), 1, 0, 4, 0), 12, 1), 11, 4) in
  chk_err(parse_cff(wr_hdr(mk_min_4empty(s11), 1, 0, 4, 5), 12, 1), 12, 4);

// ---------------------------------------------------------------------------
// Tests 13..22: Header offSize=4, INDEX framing, count cap, offSize 1..4
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  let s13 = chk_err(parse_cff(wr_hdr(mk_min_4empty(s), 1, 0, 4, 4), 12, 1), 13, 0) in
  let s14 = chk_err(parse_cff(wr_hdr(s13, 1, 0, 4, 1), 4, 1), 14, 5) in
  let s15 = chk_err(parse_cff(mk_min_4empty(s14), 10, 1), 15, 5) in
  let s16 = chk_err(parse_cff(wr_u16be(wr_hdr(s15, 1, 0, 4, 1), 4, 1), 6, 1), 16, 5) in
  let s17 = chk_err(parse_cff(w(wr_u16be(wr_hdr(s16, 1, 0, 4, 1), 4, 65), 6, 1), 120, 1), 17, 6) in
  let s18 = chk_err(parse_cff(w(wr_u16be(wr_hdr(s17, 1, 0, 4, 1), 4, 1), 6, 0), 20, 1), 18, 7) in
  let s19 = chk_err(parse_cff(w(wr_u16be(wr_hdr(s18, 1, 0, 4, 1), 4, 1), 6, 5), 20, 1), 19, 7) in
  let s20 = chk_err(parse_cff(w(wr_u16be(wr_hdr(s19, 1, 0, 4, 1), 4, 1), 6, 1), 8, 1), 20, 8) in
  let s21 = chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_empty_idx(mk_name1_idx(wr_hdr(s20, 1, 0, 4, 1), 4, 2, 84, 101, 115, 116), 15), 17), 19), 21, 1), 21, 0) in
  chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_empty_idx(mk_name1_idx(wr_hdr(s21, 1, 0, 4, 1), 4, 3, 84, 101, 115, 116), 17), 19), 21), 23, 1), 22, 0);

// ---------------------------------------------------------------------------
// Tests 23..32: offSize=4, 1-based/monotonic/bounds offsets, Name ASCII
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  let s23 = chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_empty_idx(mk_name1_idx(wr_hdr(s, 1, 0, 4, 1), 4, 4, 84, 101, 115, 116), 19), 21), 23), 25, 1), 23, 0) in
  let s24 = chk_err(parse_cff(w(mk_std_1font(s23), 7, 0), 19, 1), 24, 9) in
  let s25 = chk_err(parse_cff(w(mk_std_1font(s24), 7, 2), 19, 1), 25, 9) in
  let s26 = chk_err(parse_cff(w(mk_std_1font(s25), 8, 0), 19, 1), 26, 9) in
  let s27 = chk_err(parse_cff(w(mk_std_1font(s26), 8, 20), 19, 1), 27, 9) in
  let s28 = chk_err(parse_cff(w(wr_empty_idx(wr_empty_idx(wr_empty_idx(mk_name1_idx(wr_hdr(s27, 1, 0, 4, 1), 4, 4, 84, 101, 115, 116), 19), 21), 23), 11, 128), 25, 1), 28, 9) in
  let s29 = chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_empty_idx(w(w(w(wr_u16be(wr_hdr(s28, 1, 0, 4, 1), 4, 1), 6, 1), 7, 1), 8, 1), 9), 11), 13), 15, 1), 29, 0) in
  let s30 = chk_err(parse_cff(w(mk_std_1font(s29), 9, 31), 19, 1), 30, 10) in
  let s31 = chk_err(parse_cff(w(mk_std_1font(s30), 12, 127), 19, 1), 31, 10) in
  chk_err(parse_cff(w(mk_std_1font(s31), 9, 32), 19, 1), 32, 0);

// ---------------------------------------------------------------------------
// Tests 33..42: Trailing garbage, non-strict mode, max count 64, multi-INDEX E2E
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  let s33 = chk_err(parse_cff(mk_std_1font(s), 20, 1), 33, 11) in
  let s34 = chk_err(parse_cff(mk_std_1font(s33), 20, 0), 34, 0) in
  let s35 = chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_idx1_b2(wr_empty_idx(wr_hdr(s34, 1, 0, 4, 1), 4), 6, 1, 255, 0), 13), 15), 17, 1), 35, 0) in
  let s36 = chk_err(parse_cff(wr_empty_idx(wr_idx1_b2(wr_empty_idx(wr_empty_idx(wr_hdr(s35, 1, 0, 4, 1), 4), 6), 8, 1, 104, 105), 15), 17, 1), 36, 0) in
  let s37 = chk_err_cnt(parse_cff(wr_idx1_b2(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_hdr(s36, 1, 0, 4, 1), 4), 6), 8), 10, 1, 11, 12), 17, 1), 37, 0, 1) in
  let s38 = chk_err(parse_cff(wr_idx1_b2(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_hdr(s37, 1, 0, 4, 1), 4), 6), 8), 10, 0, 11, 12), 17, 1), 38, 9) in
  let s39 = chk_err_cnt(parse_cff(mk_64_name_ascii(s38), 142, 1), 39, 0, 64) in
  let s40 = chk_err(parse_cff(mk_64_name(s39), 142, 1), 40, 10) in
  let s41 = chk_err(parse_cff(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_empty_idx(wr_hdr(s40, 1, 0, 32, 1), 32), 34), 36), 38), 40, 1), 41, 0) in
  chk_err_cnt(parse_cff(mk_std_1font(s41), 19, 1), 42, 0, 1);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x43464631 = "CFF1" = 1128678961
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1128678961);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
