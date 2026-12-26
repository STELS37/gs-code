// ---------------------------------------------------------------------------
// Windows ICO / CUR Container Header Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts, no `record` identifier. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..4095     ICO/CUR binary buffer (1 byte per slot)
//   7000..7015  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = id_type (1=ICO, 2=CUR)
//     7003 = id_count (1..16)
//     7004 = table_end (6 + id_count * 16)
//     7005 = max_end (max offset + bytes_in_res)
//     7006 = strict_exact (1=reject trailing bytes past max_end)
//     7007 = total_bytes (sum of dwBytesInRes)
//   7100..7115  entry_start[0..15]
//   7120..7135  entry_end[0..15]
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x49434F31 ("ICO1" = 1229147953)
//     7944..7985 = checks 1..42
//
// Error codes:
//   0  = OK
//   1  = buf_len < 6
//   2  = idReserved != 0
//   3  = invalid idType (not 1 or 2)
//   4  = idCount out of range (1..16)
//   5  = entry table truncated (6 + idCount*16 > buf_len)
//   6  = entry bReserved != 0
//   7  = ICO invalid wPlanes (not 0 or 1)
//   8  = ICO invalid wBitCount (not in {0,1,4,8,16,24,32})
//   9  = CUR hotspot out of bounds (x > eff_w or y > eff_h)
//   10 = dwBytesInRes == 0 or high-word overflow
//   11 = dwImageOffset < table_end or high-word overflow
//   12 = payload truncated / offset+size > buf_len
//   13 = pairwise overlapping image payloads
//   14 = trailing bytes (max_end != buf_len when strict_exact == 1)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

// Safe LE32 reader that returns -1 if high byte >= 128 or upper 16 bits != 0
// (avoids signed i32 bit-31 shifts and overflow on addition)
fn le32_safe(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  (b3 != 0 || b2 != 0) ? -1 : (b0 + b1 * 256);

fn is_valid_bitcount(bc:int) -> int =
  (bc == 0 || bc == 1 || bc == 4 || bc == 8 || bc == 16 || bc == 24 || bc == 32) ? 1 : 0;

fn __l_store_entry(s:ints, i:int, ioff:int, sz:int) -> ints =
  let endp = ioff + sz in
  let me = (endp > r(s, 7005)) ? endp : r(s, 7005) in
  let tb = r(s, 7007) + sz in
  w(w(w(w(s, 7100 + i, ioff), 7120 + i, endp), 7005, me), 7007, tb);

fn __l_chk_bounds(s:ints, i:int, off:int) -> ints =
  let sz = le32_safe(s, off + 8) in
  let ioff = le32_safe(s, off + 12) in
  let tend = r(s, 7004) in
  let blen = r(s, 7001) in
  (sz <= 0) ? w(s, 7000, 10) :
  (ioff < tend) ? w(s, 7000, 11) :
  (sz > blen - ioff) ? w(s, 7000, 12) :
  __l_store_entry(s, i, ioff, sz);

fn __l_chk_ico(s:ints, i:int, off:int) -> ints =
  let planes = le16(s, off + 4) in
  let bc = le16(s, off + 6) in
  (planes != 0 && planes != 1) ? w(s, 7000, 7) :
  (is_valid_bitcount(bc) == 0) ? w(s, 7000, 8) :
  __l_chk_bounds(s, i, off);

fn __l_chk_cur(s:ints, i:int, off:int) -> ints =
  let bw = r(s, off) in
  let bh = r(s, off + 1) in
  let ew = (bw == 0) ? 256 : bw in
  let eh = (bh == 0) ? 256 : bh in
  let hx = le16(s, off + 4) in
  let hy = le16(s, off + 6) in
  (hx > ew || hy > eh) ? w(s, 7000, 9) :
  __l_chk_bounds(s, i, off);

fn entry_step(s:ints, i:int, dummy:int) -> ints =
  let off = 6 + i * 16 in
  (r(s, 7000) != 0 || i >= r(s, 7003)) ? s :
  (r(s, off + 3) != 0) ? w(s, 7000, 6) :
  (r(s, 7002) == 1) ? __l_chk_ico(s, i, off) :
  __l_chk_cur(s, i, off);

// Flat pairwise anti-overlap check (16*16 = 256 steps, zero nested iterate)
fn overlap_step(s:ints, idx:int, dummy:int) -> ints =
  let i = idx / 16 in
  let j = idx % 16 in
  let cnt = r(s, 7003) in
  (r(s, 7000) != 0 || i >= cnt || j >= cnt || j <= i) ? s :
  let s1 = r(s, 7100 + i) in
  let e1 = r(s, 7120 + i) in
  let s2 = r(s, 7100 + j) in
  let e2 = r(s, 7120 + j) in
  (s1 < e2 && s2 < e1) ? w(s, 7000, 13) : s;

fn __l_after_overlap(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7006) == 1 && r(s, 7005) != r(s, 7001)) ? w(s, 7000, 14) :
  s;

fn __l_after_entries(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  __l_after_overlap(iterate(overlap_step, 256, s, 0));

fn __l_check_table(s:ints, id_type:int, cnt:int, blen:int) -> ints =
  let tend = 6 + cnt * 16 in
  (tend > blen) ? w(s, 7000, 5) :
  __l_after_entries(iterate(entry_step, 16, w(w(w(s, 7002, id_type), 7003, cnt), 7004, tend), 0));

fn parse_ico(s:ints, buf_len:int, strict_exact:int) -> ints =
  let s0 = w(w(zero_range(zero_range(s, 7000, 16), 7100, 40), 7001, buf_len), 7006, strict_exact) in
  (buf_len < 6) ? w(s0, 7000, 1) :
  (le16(s0, 0) != 0) ? w(s0, 7000, 2) :
  (le16(s0, 2) != 1 && le16(s0, 2) != 2) ? w(s0, 7000, 3) :
  (le16(s0, 4) < 1 || le16(s0, 4) > 16) ? w(s0, 7000, 4) :
  __l_check_table(s0, le16(s0, 2), le16(s0, 4), buf_len);

// ---- Builders ----
fn wr_u16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, v / 256);

fn wr_u32(s:ints, off:int, v:int) -> ints =
  w(w(wr_u16(s, off, v), off + 2, 0), off + 3, 0);

fn wr_hdr(s:ints, res:int, typ:int, cnt:int) -> ints =
  wr_u16(wr_u16(wr_u16(s, 0, res), 2, typ), 4, cnt);

fn wr_entry(s:ints, idx:int, bw:int, bh:int, bcc:int, bres:int, p_hx:int, bc_hy:int, sz:int, ioff:int) -> ints =
  let off = 6 + idx * 16 in
  let a = w(w(w(w(s, off, bw), off + 1, bh), off + 2, bcc), off + 3, bres) in
  let b = wr_u16(wr_u16(a, off + 4, p_hx), off + 6, bc_hy) in
  wr_u32(wr_u32(b, off + 8, sz), off + 12, ioff);

fn build_1ico(s:ints, planes:int, bc:int, sz:int, ioff:int) -> ints =
  wr_entry(wr_hdr(zero_range(s, 0, 256), 0, 1, 1), 0, 16, 16, 0, 0, planes, bc, sz, ioff);

fn build_1cur(s:ints, bw:int, bh:int, hx:int, hy:int, sz:int, ioff:int) -> ints =
  wr_entry(wr_hdr(zero_range(s, 0, 256), 0, 2, 1), 0, bw, bh, 0, 0, hx, hy, sz, ioff);

fn build_2ico(s:ints, off1:int, sz1:int, off2:int, sz2:int) -> ints =
  wr_entry(wr_entry(wr_hdr(zero_range(s, 0, 256), 0, 1, 2), 0, 16, 16, 0, 0, 1, 32, sz1, off1), 1, 32, 32, 0, 0, 1, 32, sz2, off2);

fn build_16_step(s:ints, i:int, dummy:int) -> ints =
  wr_entry(s, i, 16, 16, 0, 0, 1, 32, 4, 6 + 16 * 16 + i * 4);

fn build_16ico(s:ints) -> ints =
  iterate(build_16_step, 16, wr_hdr(zero_range(s, 0, 512), 0, 1, 16), 0);

// Check helpers
fn chk(s:ints, cid:int, exp:int) -> ints =
  let ok = (r(s, 7000) == exp) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn chk_tb(s:ints, cid:int, exp:int, tb:int) -> ints =
  let ok = (r(s, 7000) == exp && r(s, 7007) == tb) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn tests_1_14(s:ints) -> ints =
  let s1  = chk_tb(parse_ico(build_1ico(s, 1, 32, 40, 22), 62, 1), 1, 0, 40) in
  let s2  = chk(parse_ico(build_1ico(s1, 0, 0, 20, 22), 42, 1), 2, 0) in
  let s3  = chk(parse_ico(build_1ico(s2, 1, 1, 16, 22), 38, 1), 3, 0) in
  let s4  = chk(parse_ico(build_1ico(s3, 1, 4, 16, 22), 38, 1), 4, 0) in
  let s5  = chk(parse_ico(build_1ico(s4, 1, 8, 16, 22), 38, 1), 5, 0) in
  let s6  = chk(parse_ico(build_1ico(s5, 1, 16, 16, 22), 38, 1), 6, 0) in
  let s7  = chk(parse_ico(build_1ico(s6, 1, 24, 16, 22), 38, 1), 7, 0) in
  let s8  = chk(parse_ico(build_1cur(s7, 32, 32, 0, 0, 20, 22), 42, 1), 8, 0) in
  let s9  = chk(parse_ico(build_1cur(s8, 32, 32, 32, 32, 20, 22), 42, 1), 9, 0) in
  let s10 = chk(parse_ico(build_1cur(s9, 0, 0, 256, 256, 20, 22), 42, 1), 10, 0) in
  let s11 = chk_tb(parse_ico(build_2ico(s10, 38, 16, 54, 24), 78, 1), 11, 0, 40) in
  let s12 = chk_tb(parse_ico(build_2ico(s11, 60, 10, 38, 12), 70, 1), 12, 0, 22) in
  let s13 = chk_tb(parse_ico(build_16ico(s12), 6 + 16 * 16 + 16 * 4, 1), 13, 0, 64) in
  chk(parse_ico(build_1ico(s13, 1, 32, 10, 22), 40, 0), 14, 0);

fn tests_15_28(s:ints) -> ints =
  let s15 = chk(parse_ico(s, 0, 1), 15, 1) in
  let s16 = chk(parse_ico(s15, 5, 1), 16, 1) in
  let s17 = chk(parse_ico(wr_hdr(zero_range(s16, 0, 64), 1, 1, 1), 64, 1), 17, 2) in
  let s18 = chk(parse_ico(wr_hdr(zero_range(s17, 0, 64), 256, 1, 1), 64, 1), 18, 2) in
  let s19 = chk(parse_ico(wr_hdr(zero_range(s18, 0, 64), 0, 0, 1), 64, 1), 19, 3) in
  let s20 = chk(parse_ico(wr_hdr(zero_range(s19, 0, 64), 0, 3, 1), 64, 1), 20, 3) in
  let s21 = chk(parse_ico(wr_hdr(zero_range(s20, 0, 64), 0, 1, 0), 64, 1), 21, 4) in
  let s22 = chk(parse_ico(wr_hdr(zero_range(s21, 0, 512), 0, 1, 17), 512, 1), 22, 4) in
  let s23 = chk(parse_ico(wr_hdr(zero_range(s22, 0, 64), 0, 1, 1), 21, 1), 23, 5) in
  let s24 = chk(parse_ico(wr_hdr(zero_range(s23, 0, 64), 0, 1, 2), 37, 1), 24, 5) in
  let s25 = chk(parse_ico(w(build_1ico(s24, 1, 32, 10, 22), 6 + 3, 1), 32, 1), 25, 6) in
  let s26 = chk(parse_ico(w(build_1ico(s25, 1, 32, 10, 22), 6 + 3, 255), 32, 1), 26, 6) in
  let s27 = chk(parse_ico(build_1ico(s26, 2, 32, 10, 22), 32, 1), 27, 7) in
  chk(parse_ico(build_1ico(s27, 1, 15, 10, 22), 32, 1), 28, 8);

fn tests_29_42(s:ints) -> ints =
  let s29 = chk(parse_ico(build_1ico(s, 1, 64, 10, 22), 32, 1), 29, 8) in
  let s30 = chk(parse_ico(build_1cur(s29, 32, 32, 33, 10, 10, 22), 32, 1), 30, 9) in
  let s31 = chk(parse_ico(build_1cur(s30, 32, 32, 10, 33, 10, 22), 32, 1), 31, 9) in
  let s32 = chk(parse_ico(build_1cur(s31, 0, 0, 257, 0, 10, 22), 32, 1), 32, 9) in
  let s33 = chk(parse_ico(build_1ico(s32, 1, 32, 0, 22), 32, 1), 33, 10) in
  let s34 = chk(parse_ico(w(build_1ico(s33, 1, 32, 10, 22), 6 + 11, 128), 32, 1), 34, 10) in
  let s35 = chk(parse_ico(build_1ico(s34, 1, 32, 10, 21), 32, 1), 35, 11) in
  let s36 = chk(parse_ico(w(build_1ico(s35, 1, 32, 10, 22), 6 + 15, 128), 32, 1), 36, 11) in
  let s37 = chk(parse_ico(build_1ico(s36, 1, 32, 20, 22), 41, 1), 37, 12) in
  let s38 = chk(parse_ico(build_2ico(s37, 38, 16, 53, 10), 63, 1), 38, 13) in
  let s39 = chk(parse_ico(build_2ico(s38, 38, 16, 38, 16), 54, 1), 39, 13) in
  let s40 = chk(parse_ico(build_2ico(s39, 50, 10, 38, 13), 60, 1), 40, 13) in
  let s41 = chk(parse_ico(build_1ico(s40, 1, 32, 10, 22), 40, 1), 41, 14) in
  chk(parse_ico(build_1cur(s41, 1, 1, 1, 1, 1, 22), 23, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x49434F31 = "ICO1" = 1229147953
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1229147953);

fn main(s:ints) -> ints =
  finalize(tests_29_42(tests_15_28(tests_1_14(zero_range(s, 7936, 64)))));
