// ---------------------------------------------------------------------------
// RFC 3533 Ogg Page Framing & Stream Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts, no `record` identifier. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..4095     Ogg binary stream buffer (1 byte per slot)
//   7000..7023  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = pos (current byte offset)
//     7003 = page_cnt (pages parsed)
//     7004 = eos_seen (1/0)
//     7005..7008 = serial_b0..b3 (from page 0)
//     7009 = expected_seq (incremented by 1 per page)
//     7010 = lace_sum (scratch for current page)
//     7011 = page_seg_cnt (scratch for current page)
//     7012 = seg_base (scratch offset for lacing table)
//     7013 = done (1 when pos == buf_len)
//     7014 = gran_b0 (lo byte of last granule)
//     7015 = gran_b1
//     7016 = last_ht (header_type of last page)
//     7017 = total_segs (cumulative segments across stream)
//     7018 = require_eos (1 = reject stream without EOS at end, 0 = allow partial)
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x4F474753 ("OGGS" = 1330071379)
//     7944..7985 = checks 1..42
//
// Error codes:
//   0  = OK
//   1  = empty stream or buf_len < 27
//   2  = truncated page header (< 27 bytes remaining)
//   3  = bad capture pattern (not "OggS")
//   4  = unsupported version (!= 0)
//   5  = reserved header_type bits set (ht & 0xF8 != 0)
//   6  = first page missing BOS flag (0x02)
//   7  = continuation flag (0x01) set on first page
//   8  = first page sequence number != 0
//   9  = BOS flag (0x02) set after page 0
//   10 = page found after EOS (0x04)
//   11 = bitstream serial number mismatch
//   12 = page sequence number non-monotonic (!= expected)
//   13 = page_segments out of bounds (> 255 or negative)
//   14 = lacing table truncated past buf_len
//   15 = page payload truncated past buf_len
//   16 = page count cap exceeded (> 16 pages)
//   17 = trailing bytes / incomplete consumption
//   18 = missing EOS when require_eos == 1

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Safe 4-byte LE check against expected small u32 value (for seqnum, avoids bit-31 shifts)
fn le32_eq_small(s:ints, off:int, exp:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  (b3 == 0 && b2 == 0 && b1 == (exp / 256) && b0 == (exp % 256)) ? 1 : 0;

fn check_capture(s:ints, off:int) -> int =
  (r(s, off) == 79 && r(s, off + 1) == 103 && r(s, off + 2) == 103 && r(s, off + 3) == 83) ? 1 : 0;

fn serial_matches(s:ints, off:int) -> int =
  (r(s, off) == r(s, 7005) && r(s, off + 1) == r(s, 7006) &&
   r(s, off + 2) == r(s, 7007) && r(s, off + 3) == r(s, 7008)) ? 1 : 0;

fn lace_step(s:ints, i:int, seg_base:int) -> ints =
  let acc = r(s, 7010) + r(s, seg_base + i) in
  w(s, 7010, acc);

fn __l_set_serial(s:ints, off:int) -> ints =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  w(w(w(w(s, 7005, b0), 7006, b1), 7007, b2), 7008, b3);

fn __l_advance_page(s:ints, total_page:int, ht:int, nseg:int, off:int) -> ints =
  let np = r(s, 7002) + total_page in
  let pc = r(s, 7003) + 1 in
  let es = ((ht & 4) != 0) ? 1 : r(s, 7004) in
  let ns = r(s, 7009) + 1 in
  let dn = (np == r(s, 7001)) ? 1 : 0 in
  let g0 = r(s, off + 6) in
  let g1 = r(s, off + 7) in
  let ts = r(s, 7017) + nseg in
  w(w(w(w(w(w(w(w(w(s, 7002, np), 7003, pc), 7004, es), 7009, ns), 7013, dn), 7014, g0), 7015, g1), 7016, ht), 7017, ts);

fn __l_after_lace(s:ints, off:int, ht:int, nseg:int) -> ints =
  let lsum = r(s, 7010) in
  let total_page = 27 + nseg + lsum in
  let rem = r(s, 7001) - off in
  (total_page > rem) ? w(s, 7000, 15) :
  __l_advance_page(s, total_page, ht, nseg, off);

fn __l_check_segs(s:ints, off:int, ht:int) -> ints =
  let nseg = r(s, off + 26) in
  let rem = r(s, 7001) - off in
  (nseg < 0 || nseg > 255) ? w(s, 7000, 13) :
  (27 + nseg > rem) ? w(s, 7000, 14) :
  __l_after_lace(iterate(lace_step, nseg, w(s, 7010, 0), off + 27), off, ht, nseg);

fn __l_check_seq_next(s:ints, off:int, ht:int) -> ints =
  ((ht & 2) != 0) ? w(s, 7000, 9) :
  (serial_matches(s, off + 14) == 0) ? w(s, 7000, 11) :
  (le32_eq_small(s, off + 18, r(s, 7009)) == 0) ? w(s, 7000, 12) :
  __l_check_segs(s, off, ht);

fn __l_check_seq_first(s:ints, off:int, ht:int) -> ints =
  ((ht & 2) == 0) ? w(s, 7000, 6) :
  ((ht & 1) != 0) ? w(s, 7000, 7) :
  (le32_eq_small(s, off + 18, 0) == 0) ? w(s, 7000, 8) :
  __l_check_segs(__l_set_serial(s, off + 14), off, ht);

fn __l_check_hdr(s:ints, off:int, rem:int) -> ints =
  let ht = r(s, off + 5) in
  let ver = r(s, off + 4) in
  let pc = r(s, 7003) in
  (rem < 27) ? w(s, 7000, 2) :
  (check_capture(s, off) == 0) ? w(s, 7000, 3) :
  (ver != 0) ? w(s, 7000, 4) :
  ((ht & 248) != 0) ? w(s, 7000, 5) :
  (r(s, 7004) == 1) ? w(s, 7000, 10) :
  (pc >= 16) ? w(s, 7000, 16) :
  (pc == 0) ? __l_check_seq_first(s, off, ht) :
  __l_check_seq_next(s, off, ht);

// Iterate up to 17 steps so a 17th page triggers err=16
fn page_step(s:ints, i:int, dummy:int) -> ints =
  let off = r(s, 7002) in
  let blen = r(s, 7001) in
  (r(s, 7000) != 0 || r(s, 7013) == 1) ? s :
  __l_check_hdr(s, off, blen - off);

fn __l_after_pages(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7002) != r(s, 7001)) ? w(s, 7000, 17) :
  (r(s, 7018) == 1 && r(s, 7004) == 0) ? w(s, 7000, 18) :
  s;

fn parse_ogg(s:ints, buf_len:int, req_eos:int) -> ints =
  let s0 = w(w(zero_range(s, 7000, 24), 7001, buf_len), 7018, req_eos) in
  (buf_len < 27) ? w(s0, 7000, 1) :
  __l_after_pages(iterate(page_step, 17, s0, 0));

// ---- Stream builders ----
fn wr_page_hdr(s:ints, off:int, ht:int, g0:int, s0:int, s1:int, seq:int, nseg:int) -> ints =
  let a = w(w(w(w(w(w(s, off, 79), off+1, 103), off+2, 103), off+3, 83), off+4, 0), off+5, ht) in
  let b = w(w(zero_range(a, off+6, 8), off+6, g0), off+14, s0) in
  let c = w(w(w(b, off+15, s1), off+16, 0), off+17, 0) in
  let d = w(w(w(w(c, off+18, seq % 256), off+19, seq / 256), off+20, 0), off+21, 0) in
  let e = w(w(w(w(d, off+22, 1), off+23, 2), off+24, 3), off+25, 4) in
  w(e, off+26, nseg);

// Build a 1-segment page of payload length `plen` at `off`; returns updated s
fn wr_page_1seg(s:ints, off:int, ht:int, g0:int, s0:int, s1:int, seq:int, plen:int) -> ints =
  let a = wr_page_hdr(s, off, ht, g0, s0, s1, seq, 1) in
  let b = w(a, off + 27, plen) in
  zero_range(b, off + 28, plen);

// Build a 0-segment empty page (27 bytes) at `off`
fn wr_page_0seg(s:ints, off:int, ht:int, g0:int, s0:int, s1:int, seq:int) -> ints =
  wr_page_hdr(s, off, ht, g0, s0, s1, seq, 0);

// Build N minimal 0-segment pages (page 0 BOS, middle 0, last EOS)
fn build_n_step(s:ints, i:int, n:int) -> ints =
  let ht = (i == 0 && n == 1) ? 6 : (i == 0) ? 2 : (i == n - 1) ? 4 : 0 in
  wr_page_0seg(s, i * 27, ht, i, 17, 34, i);

fn build_n_pages(s:ints, n:int) -> ints =
  iterate(build_n_step, n, s, n);

// Check helpers
fn chk(s:ints, cid:int, exp:int) -> ints =
  let ok = (r(s, 7000) == exp) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn chk_cnt(s:ints, cid:int, exp:int, pcnt:int) -> ints =
  let ok = (r(s, 7000) == exp && r(s, 7003) == pcnt) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn chk_segs(s:ints, cid:int, exp:int, segs:int) -> ints =
  let ok = (r(s, 7000) == exp && r(s, 7017) == segs) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn fill_lace_255(s:ints, i:int, off:int) -> ints = w(s, off + i, 1);

fn build_255_seg(s:ints) -> ints =
  let a = wr_page_hdr(s, 0, 6, 42, 1, 2, 0, 255) in
  let b = iterate(fill_lace_255, 255, a, 27) in
  zero_range(b, 27 + 255, 255);

fn build_3page(s:ints) -> ints =
  wr_page_1seg(wr_page_1seg(wr_page_1seg(s, 0, 2, 0, 10, 20, 0, 5), 33, 0, 100, 10, 20, 1, 8), 69, 4, 200, 10, 20, 2, 3);

fn tests_1_14(s:ints) -> ints =
  let s1  = chk_cnt(parse_ogg(wr_page_0seg(s, 0, 6, 0, 1, 2, 0), 27, 1), 1, 0, 1) in
  let s2  = chk_cnt(parse_ogg(wr_page_1seg(s1, 0, 6, 10, 1, 2, 0, 12), 40, 1), 2, 0, 1) in
  let s3  = chk_cnt(parse_ogg(build_3page(s2), 100, 1), 3, 0, 3) in
  let s4  = chk_cnt(parse_ogg(wr_page_1seg(wr_page_1seg(s3, 0, 2, 0, 5, 6, 0, 4), 32, 5, 99, 5, 6, 1, 6), 66, 0), 4, 0, 2) in
  let s5  = chk_segs(parse_ogg(build_255_seg(s4), 27 + 255 + 255, 1), 5, 0, 255) in
  let s6  = chk_cnt(parse_ogg(build_n_pages(s5, 16), 16 * 27, 1), 6, 0, 16) in
  let s7  = chk(parse_ogg(build_n_pages(s6, 17), 17 * 27, 1), 7, 16) in
  let s8  = chk(parse_ogg(wr_page_0seg(s7, 0, 2, 0, 1, 2, 0), 27, 0), 8, 0) in
  let s9  = chk(parse_ogg(wr_page_0seg(s8, 0, 2, 0, 1, 2, 0), 27, 1), 9, 18) in
  let s10 = chk(parse_ogg(s9, 0, 1), 10, 1) in
  let s11 = chk(parse_ogg(s10, 26, 1), 11, 1) in
  let s12 = chk(parse_ogg(wr_page_1seg(s11, 0, 6, 0, 1, 2, 0, 10), 20, 1), 12, 1) in
  let s13 = chk(parse_ogg(w(wr_page_0seg(s12, 0, 6, 0, 1, 2, 0), 0, 88), 27, 1), 13, 3) in
  chk(parse_ogg(w(wr_page_0seg(s13, 0, 6, 0, 1, 2, 0), 3, 115), 27, 1), 14, 3);

fn tests_15_28(s:ints) -> ints =
  let s15 = chk(parse_ogg(w(wr_page_0seg(s, 0, 6, 0, 1, 2, 0), 4, 1), 27, 1), 15, 4) in
  let s16 = chk(parse_ogg(w(wr_page_0seg(s15, 0, 6, 0, 1, 2, 0), 4, 255), 27, 1), 16, 4) in
  let s17 = chk(parse_ogg(w(wr_page_0seg(s16, 0, 6, 0, 1, 2, 0), 5, 14), 27, 1), 17, 5) in
  let s18 = chk(parse_ogg(w(wr_page_0seg(s17, 0, 6, 0, 1, 2, 0), 5, 128), 27, 1), 18, 5) in
  let s19 = chk(parse_ogg(w(wr_page_0seg(s18, 0, 6, 0, 1, 2, 0), 5, 254), 27, 1), 19, 5) in
  let s20 = chk(parse_ogg(wr_page_0seg(s19, 0, 0, 0, 1, 2, 0), 27, 0), 20, 6) in
  let s21 = chk(parse_ogg(wr_page_0seg(s20, 0, 4, 0, 1, 2, 0), 27, 1), 21, 6) in
  let s22 = chk(parse_ogg(wr_page_0seg(s21, 0, 3, 0, 1, 2, 0), 27, 0), 22, 7) in
  let s23 = chk(parse_ogg(wr_page_0seg(s22, 0, 7, 0, 1, 2, 0), 27, 1), 23, 7) in
  let s24 = chk(parse_ogg(wr_page_0seg(s23, 0, 6, 0, 1, 2, 1), 27, 1), 24, 8) in
  let s25 = chk(parse_ogg(wr_page_0seg(s24, 0, 6, 0, 1, 2, 99), 27, 1), 25, 8) in
  let s26 = chk(parse_ogg(wr_page_0seg(wr_page_0seg(s25, 0, 2, 0, 1, 2, 0), 27, 2, 1, 1, 2, 1), 54, 0), 26, 9) in
  let s27 = chk(parse_ogg(wr_page_0seg(wr_page_0seg(s26, 0, 6, 0, 1, 2, 0), 27, 0, 1, 1, 2, 1), 54, 1), 27, 10) in
  chk(parse_ogg(wr_page_0seg(wr_page_0seg(s27, 0, 2, 0, 1, 2, 0), 27, 4, 1, 9, 2, 1), 54, 1), 28, 11);

fn tests_29_42(s:ints) -> ints =
  let s29 = chk(parse_ogg(wr_page_0seg(wr_page_0seg(s, 0, 2, 0, 1, 2, 0), 27, 4, 1, 1, 9, 1), 54, 1), 29, 11) in
  let s30 = chk(parse_ogg(wr_page_0seg(wr_page_0seg(s29, 0, 2, 0, 1, 2, 0), 27, 4, 1, 1, 2, 0), 54, 1), 30, 12) in
  let s31 = chk(parse_ogg(wr_page_0seg(wr_page_0seg(s30, 0, 2, 0, 1, 2, 0), 27, 4, 1, 1, 2, 2), 54, 1), 31, 12) in
  let s32 = chk(parse_ogg(w(wr_page_0seg(s31, 0, 6, 0, 1, 2, 0), 26, 256), 27, 1), 32, 13) in
  let s33 = chk(parse_ogg(w(wr_page_0seg(s32, 0, 6, 0, 1, 2, 0), 26, -1), 27, 1), 33, 13) in
  let s34 = chk(parse_ogg(w(wr_page_0seg(s33, 0, 6, 0, 1, 2, 0), 26, 5), 30, 1), 34, 14) in
  let s35 = chk(parse_ogg(wr_page_1seg(s34, 0, 6, 0, 1, 2, 0, 20), 40, 1), 35, 15) in
  let s36 = chk(parse_ogg(w(build_3page(s35), 100, 0), 110, 1), 36, 2) in
  let s37 = chk(parse_ogg(wr_page_0seg(wr_page_0seg(s36, 0, 2, 0, 1, 2, 0), 27, 4, 1, 1, 2, 1), 60, 1), 37, 2) in
  let s38 = chk(parse_ogg(w(wr_page_0seg(wr_page_0seg(s37, 0, 2, 0, 1, 2, 0), 27, 0, 1, 1, 2, 1), 54, 88), 54 + 30, 0), 38, 3) in
  let s39 = chk(parse_ogg(w(wr_page_1seg(s38, 0, 6, 0, 1, 2, 0, 0), 28, 0), 28, 1), 39, 0) in
  let s40 = chk(parse_ogg(wr_page_1seg(s39, 0, 6, 0, 1, 2, 0, 255), 28 + 255, 1), 40, 0) in
  let s41 = chk(parse_ogg(wr_page_1seg(s40, 0, 6, 0, 1, 2, 0, 255), 28 + 254, 1), 41, 15) in
  chk(parse_ogg(w(wr_page_0seg(s41, 0, 6, 0, 1, 2, 0), 20, 1), 27, 1), 42, 8);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4F474753 = "OGGS" = 1330071379
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1330071379);

fn main(s:ints) -> ints =
  finalize(tests_29_42(tests_15_28(tests_1_14(zero_range(s, 7936, 64)))));
