// ===========================================================================
// TIFF 6.0 / Exif IFD Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[0..1023]    : TIFF/Exif input buffer (1 byte per slot)
//   s[1024..1037] : parser state (err, cur_ifd, depth, ec, idx, prev_tag, is_be, done, ebase, ve, ifd_seen, phase, blen, strict)
//   s[7936..7943] : summary (1, passed, 44, 44-passed, 1, 1, 1, 1414091590)
//   s[7944..7987] : 44 per-check pass flags (1 = PASS)
//
// Error codes:
//   0  OK
//   1  ERR_TRUNC_HDR (len < 8)
//   2  ERR_BAD_MAGIC (not II*\0 LE or MM\0* BE)
//   3  ERR_BAD_FIRST_IFD (first_ifd_offset < 8, odd, >= len, or hi16 != 0)
//   4  ERR_IFD_DEPTH (IFD chain depth > 4)
//   5  ERR_IFD_CYCLE (next_ifd_offset <= cur_ifd_offset)
//   6  ERR_IFD_TRUNC (IFD header/entries/next_ifd_offset truncated)
//   7  ERR_ENTRY_COUNT (entry_count == 0 or > 32)
//   8  ERR_BAD_TYPE (tag type not in 1..12)
//   9  ERR_TAG_ORDER (non-ascending tag ID when strict == 1)
//   10 ERR_VALUE_BOUNDS (count == 0, count > 4096, hi16 != 0, or out-of-line offset OOB)
//   11 ERR_ANTI_BOMB_DIM (ImageWidth/ImageLength == 0 or > 16384 or bad type/count)
//   12 ERR_NEXT_IFD_ODD (next_ifd_offset != 0 and < 8, odd, >= len, or hi16 != 0)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn type_size(t:int) -> int =
  t == 1 ? 1 :
  t == 2 ? 1 :
  t == 3 ? 2 :
  t == 4 ? 4 :
  t == 5 ? 8 :
  t == 6 ? 1 :
  t == 7 ? 1 :
  t == 8 ? 2 :
  t == 9 ? 4 :
  t == 10 ? 8 :
  t == 11 ? 4 :
  t == 12 ? 8 : 0;

fn rd16(b0:int, b1:int, is_be:int) -> int =
  is_be == 1 ? (b0 * 256 + b1) : (b1 * 256 + b0);

fn u32_hi(b0:int, b1:int, b2:int, b3:int, is_be:int) -> int =
  is_be == 1 ? (b0 * 256 + b1) : (b3 * 256 + b2);

fn u32_lo(b0:int, b1:int, b2:int, b3:int, is_be:int) -> int =
  is_be == 1 ? (b2 * 256 + b3) : (b1 * 256 + b0);

fn check_magic(b0:int, b1:int, b2:int, b3:int) -> int =
  let is_le = (b0 == 73 && b1 == 73 && b2 == 42 && b3 == 0) ? 1 : 0 in
  let is_be = (b0 == 77 && b1 == 77 && b2 == 0 && b3 == 42) ? 1 : 0 in
  is_le == 1 ? 1 : (is_be == 1 ? 2 : 0);

fn check_hdr_off(hi:int, lo:int, blen:int) -> int =
  (hi != 0 || lo < 8 || (lo % 2) != 0 || lo >= blen) ? 3 : 0;

fn check_entry_hdr(s:ints, tag:int, typ:int, c_hi:int, c_lo:int) -> int =
  let ts = type_size(typ) in
  let idx = r(s, 1028) in
  let prev = r(s, 1029) in
  let strict = r(s, 1037) in
  let bad_order = (strict == 1 && idx > 0 && tag <= prev) ? 1 : 0 in
  let bad_cnt = (c_hi != 0 || c_lo == 0 || c_lo > 4096) ? 1 : 0 in
  ts == 0 ? 8 : (bad_order == 1 ? 9 : (bad_cnt == 1 ? 10 : 0));

fn check_entry_val(s:ints, tag:int, typ:int, c_lo:int, v_hi:int, v_lo:int, b0:int, b1:int) -> int =
  let ts = type_size(typ) in
  let tot = c_lo * ts in
  let blen = r(s, 1036) in
  let is_be = r(s, 1030) in
  let ool_bad = (tot > 4 && (v_hi != 0 || v_lo < 8 || v_lo + tot > blen)) ? 1 : 0 in
  let is_dim = (tag == 256 || tag == 257) ? 1 : 0 in
  let dim_short = typ == 3 ? rd16(b0, b1, is_be) : v_lo in
  let dim_bad = (is_dim == 1 && (c_lo != 1 || (typ != 3 && typ != 4) || (typ == 4 && v_hi != 0) || dim_short == 0 || dim_short > 16384)) ? 1 : 0 in
  ool_bad == 1 ? 10 : (dim_bad == 1 ? 11 : 0);

fn check_next_ifd(n_hi:int, n_lo:int, cur_ifd:int, blen:int) -> int =
  let is_zero = (n_hi == 0 && n_lo == 0) ? 1 : 0 in
  let odd_bad = (n_hi != 0 || n_lo < 8 || (n_lo % 2) != 0 || n_lo >= blen) ? 1 : 0 in
  let cyc_bad = n_lo <= cur_ifd ? 1 : 0 in
  is_zero == 1 ? 0 : (odd_bad == 1 ? 12 : (cyc_bad == 1 ? 5 : 0));

fn w_if(s:ints, act:int, i:int, v:int) -> ints =
  let old = r(s, i) in
  w(s, i, act == 1 ? v : old);

fn step_ifd_hdr_tail(s:ints, act:int, err:int, next_depth:int, ec:int, cur:int, next_seen:int, next_done:int) -> ints =
  let s1 = w_if(s, act, 1024, err) in
  let s2 = w_if(s1, act, 1026, next_depth) in
  let s3 = w_if(s2, act, 1027, ec) in
  let s4 = w_if(s3, act, 1028, 0) in
  let s5 = w_if(s4, act, 1029, -1) in
  let s6 = w_if(s5, act, 1032, cur + 2) in
  let s7 = w_if(s6, act, 1034, next_seen) in
  let s8 = w_if(s7, act, 1035, 1) in
  w_if(s8, act, 1031, next_done);

fn step_ifd_hdr(s:ints, act:int) -> ints =
  let cur = r(s, 1025) in
  let depth = r(s, 1026) in
  let is_be = r(s, 1030) in
  let blen = r(s, 1036) in
  let ifd_seen = r(s, 1034) in
  let c0 = r(s, cur) in
  let c1 = r(s, cur + 1) in
  let ec = rd16(c0, c1, is_be) in
  let trunc = (cur + 2 + ec * 12 + 4 > blen) ? 1 : 0 in
  let bad_depth = depth >= 4 ? 1 : 0 in
  let bad_ec = (ec == 0 || ec > 32) ? 1 : 0 in
  let err = bad_depth == 1 ? 4 : (cur + 2 > blen ? 6 : (bad_ec == 1 ? 7 : (trunc == 1 ? 6 : 0))) in
  let next_depth = err == 0 ? (depth + 1) : depth in
  let next_seen = err == 0 ? (ifd_seen + 1) : ifd_seen in
  let next_done = err != 0 ? 1 : 0 in
  step_ifd_hdr_tail(s, act, err, next_depth, ec, cur, next_seen, next_done);

fn step_ifd_entry_tail(s:ints, act:int, ne:int, idx:int, tag:int, ve:int, next_cur:int, next_phase:int, done:int) -> ints =
  let s1 = w_if(s, act, 1024, ne) in
  let s2 = w_if(s1, act, 1028, idx + 1) in
  let s3 = w_if(s2, act, 1029, tag) in
  let s4 = w_if(s3, act, 1033, ve) in
  let s5 = w_if(s4, act, 1025, next_cur) in
  let s6 = w_if(s5, act, 1035, next_phase) in
  w_if(s6, act, 1031, done);

fn eval_entry_err(s:ints, off:int, is_be:int) -> int =
  let tag = rd16(r(s, off), r(s, off + 1), is_be) in
  let typ = rd16(r(s, off + 2), r(s, off + 3), is_be) in
  let c_hi = u32_hi(r(s, off + 4), r(s, off + 5), r(s, off + 6), r(s, off + 7), is_be) in
  let c_lo = u32_lo(r(s, off + 4), r(s, off + 5), r(s, off + 6), r(s, off + 7), is_be) in
  let v0 = r(s, off + 8) in
  let v1 = r(s, off + 9) in
  let v_hi = u32_hi(v0, v1, r(s, off + 10), r(s, off + 11), is_be) in
  let v_lo = u32_lo(v0, v1, r(s, off + 10), r(s, off + 11), is_be) in
  let eh = check_entry_hdr(s, tag, typ, c_hi, c_lo) in
  eh == 0 ? check_entry_val(s, tag, typ, c_lo, v_hi, v_lo, v0, v1) : eh;

fn step_ifd_entry_eval(s:ints, act:int, off:int, n_off:int, is_be:int, blen:int, idx:int, ec:int) -> ints =
  let tag = rd16(r(s, off), r(s, off + 1), is_be) in
  let n_hi = u32_hi(r(s, n_off), r(s, n_off + 1), r(s, n_off + 2), r(s, n_off + 3), is_be) in
  let n_lo = u32_lo(r(s, n_off), r(s, n_off + 1), r(s, n_off + 2), r(s, n_off + 3), is_be) in
  let ev = eval_entry_err(s, off, is_be) in
  let is_last = (idx + 1 >= ec) ? 1 : 0 in
  let cur_ifd = r(s, 1025) in
  let cur_ve = r(s, 1033) in
  let ne = (ev == 0 && is_last == 1) ? check_next_ifd(n_hi, n_lo, cur_ifd, blen) : ev in
  let next_zero = (n_hi == 0 && n_lo == 0) ? 1 : 0 in
  let done = (ne != 0 || (is_last == 1 && next_zero == 1)) ? 1 : 0 in
  let next_ve = ev == 0 ? (cur_ve + 1) : cur_ve in
  let next_cur = (is_last == 1 && next_zero == 0) ? n_lo : cur_ifd in
  let next_phase = is_last == 1 ? 0 : 1 in
  step_ifd_entry_tail(s, act, ne, idx, tag, next_ve, next_cur, next_phase, done);

fn step_ifd_entry(s:ints, act:int) -> ints =
  let ebase = r(s, 1032) in
  let idx = r(s, 1028) in
  let ec = r(s, 1027) in
  let is_be = r(s, 1030) in
  let blen = r(s, 1036) in
  step_ifd_entry_eval(s, act, ebase + idx * 12, ebase + ec * 12, is_be, blen, idx, ec);

fn step_parse(s:ints, i:int, p:int) -> ints =
  let d0 = r(s, 1031) in
  let ph0 = r(s, 1035) in
  let a0 = (d0 == 0 && ph0 == 0) ? 1 : 0 in
  let s1 = step_ifd_hdr(s, a0) in
  let d1 = r(s1, 1031) in
  let ph1 = r(s1, 1035) in
  let a1 = (d1 == 0 && ph1 == 1) ? 1 : 0 in
  step_ifd_entry(s1, a1);

fn init_parse(s:ints, herr:int, h_lo:int, is_be:int, blen:int, strict:int) -> ints =
  let s1 = w(s, 1024, herr) in
  let s2 = w(s1, 1025, h_lo) in
  let s3 = w(s2, 1026, 0) in
  let s4 = w(s3, 1027, 0) in
  let s5 = w(s4, 1028, 0) in
  let s6 = w(s5, 1029, -1) in
  let s7 = w(s6, 1030, is_be) in
  let s8 = w(s7, 1031, herr != 0 ? 1 : 0) in
  let s9 = w(s8, 1033, 0) in
  let s10 = w(s9, 1034, 0) in
  let s11 = w(s10, 1035, 0) in
  let s12 = w(s11, 1036, blen) in
  w(s12, 1037, strict);

fn parse_tiff(s:ints, blen:int, strict:int) -> ints =
  let b0 = r(s, 0) in
  let b1 = r(s, 1) in
  let b2 = r(s, 2) in
  let b3 = r(s, 3) in
  let b4 = r(s, 4) in
  let b5 = r(s, 5) in
  let b6 = r(s, 6) in
  let b7 = r(s, 7) in
  let m = blen >= 8 ? check_magic(b0, b1, b2, b3) : 0 in
  let is_be = m == 2 ? 1 : 0 in
  let h_hi = blen >= 8 ? u32_hi(b4, b5, b6, b7, is_be) : 0 in
  let h_lo = blen >= 8 ? u32_lo(b4, b5, b6, b7, is_be) : 0 in
  let herr = blen < 8 ? 1 : (m == 0 ? 2 : check_hdr_off(h_hi, h_lo, blen)) in
  let s0 = init_parse(s, herr, h_lo, is_be, blen, strict) in
  iterate(step_parse, 140, s0, 0);

// Builders
fn wr16(s:ints, o:int, v:int, be:int) -> ints =
  let hi = (v / 256) % 256 in
  let lo = v % 256 in
  w(w(s, o, be == 1 ? hi : lo), o + 1, be == 1 ? lo : hi);

fn wr32(s:ints, o:int, hi16:int, lo16:int, be:int) -> ints =
  wr16(wr16(s, o, be == 1 ? hi16 : lo16, be), o + 2, be == 1 ? lo16 : hi16, be);

fn wr_hdr(s:ints, be:int, off:int) -> ints =
  wr32(w(w(w(w(s, 0, be == 1 ? 77 : 73), 1, be == 1 ? 77 : 73), 2, be == 1 ? 0 : 42), 3, be == 1 ? 42 : 0), 4, 0, off, be);

fn wr_entry(s:ints, o:int, tag:int, typ:int, cnt:int, v_hi:int, v_lo:int, be:int) -> ints =
  wr32(wr32(wr16(wr16(s, o, tag, be), o + 2, typ, be), o + 4, 0, cnt, be), o + 8, v_hi, v_lo, be);

fn wr_short_inline(s:ints, o:int, tag:int, val:int, be:int) -> ints =
  wr16(wr16(wr32(wr16(wr16(s, o, tag, be), o + 2, 3, be), o + 4, 0, 1, be), o + 8, val, be), o + 10, 0, be);

fn mk_simple_ifd(s:ints, be:int, tag:int, typ:int, cnt:int, v_hi:int, v_lo:int) -> ints =
  wr32(wr_entry(wr16(wr_hdr(s, be, 8), 8, 1, be), 10, tag, typ, cnt, v_hi, v_lo, be), 22, 0, 0, be);

fn mk_dim_ifd(s:ints, be:int, wv:int, hv:int) -> ints =
  wr32(wr_short_inline(wr_short_inline(wr16(wr_hdr(s, be, 8), 8, 2, be), 10, 256, wv, be), 22, 257, hv, be), 34, 0, 0, be);

fn mk_dim_long(s:ints, be:int, tag:int, hi:int, lo:int) -> ints =
  wr32(wr_entry(wr16(wr_hdr(s, be, 8), 8, 1, be), 10, tag, 4, 1, hi, lo, be), 22, 0, 0, be);

fn mk_two_ifd(s:ints, be:int, next_off:int) -> ints =
  let s1 = wr32(wr_short_inline(wr16(wr_hdr(s, be, 8), 8, 1, be), 10, 256, 64, be), 22, 0, next_off, be) in
  wr32(wr_short_inline(wr16(s1, 26, 1, be), 28, 257, 32, be), 40, 0, 0, be);

fn mk_chain4(s:ints, be:int, last_next:int) -> ints =
  let s1 = wr32(wr_short_inline(wr16(wr_hdr(s, be, 8), 8, 1, be), 10, 256, 16, be), 22, 0, 26, be) in
  let s2 = wr32(wr_short_inline(wr16(s1, 26, 1, be), 28, 257, 16, be), 40, 0, 44, be) in
  let s3 = wr32(wr_short_inline(wr16(s2, 44, 1, be), 46, 258, 8, be), 58, 0, 62, be) in
  let s4 = wr32(wr_short_inline(wr16(s3, 62, 1, be), 64, 259, 1, be), 76, 0, last_next, be) in
  wr32(wr_short_inline(wr16(s4, 80, 1, be), 82, 262, 2, be), 94, 0, 0, be);

fn wr_32_entry(s:ints, i:int, p:int) -> ints =
  wr_short_inline(s, 10 + i * 12, 300 + i, i + 1, 0);

fn mk_32_entries(s:ints, ec:int) -> ints =
  wr32(iterate(wr_32_entry, 32, wr16(wr_hdr(s, 0, 8), 8, ec, 0), 0), 10 + ec * 12, 0, 0, 0);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let f = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, p + (ok == 1 ? 1 : 0)) in
  w(s2, 7939, f + (ok == 1 ? 0 : 1));

fn chk(s:ints, idx:int, blen:int, strict:int, exp_err:int) -> ints =
  let s1 = parse_tiff(s, blen, strict) in
  let got = r(s1, 1024) in
  rec(s1, idx, got == exp_err ? 1 : 0);

fn run_part1(s:ints) -> ints =
  let s0 = chk(mk_dim_ifd(s, 0, 800, 600), 0, 38, 1, 0) in
  let s1 = chk(mk_dim_ifd(s0, 1, 1920, 1080), 1, 38, 1, 0) in
  let s2 = chk(mk_dim_ifd(s1, 0, 16384, 16384), 2, 38, 1, 0) in
  let s3 = chk(mk_simple_ifd(s2, 0, 274, 1, 4, 0, 0), 3, 26, 1, 0) in
  let s4 = chk(mk_simple_ifd(s3, 1, 274, 2, 4, 0, 0), 4, 26, 1, 0) in
  let s5 = chk(mk_simple_ifd(s4, 0, 282, 5, 1, 0, 26), 5, 34, 1, 0) in
  let s6 = chk(mk_simple_ifd(s5, 1, 283, 10, 1, 0, 26), 6, 34, 1, 0) in
  let s7 = chk(mk_simple_ifd(s6, 0, 296, 12, 1, 0, 26), 7, 34, 1, 0) in
  let s8 = chk(mk_simple_ifd(s7, 0, 305, 7, 4, 0, 0), 8, 26, 1, 0) in
  chk(mk_simple_ifd(s8, 1, 306, 11, 1, 0, 0), 9, 26, 1, 0);

fn run_part2(s:ints) -> ints =
  let s0 = chk(mk_two_ifd(s, 0, 26), 10, 44, 1, 0) in
  let s1 = chk(mk_two_ifd(s0, 1, 26), 11, 44, 1, 0) in
  let s2 = chk(mk_chain4(s1, 0, 0), 12, 80, 1, 0) in
  let s3 = chk(mk_chain4(s2, 1, 0), 13, 80, 1, 0) in
  let s4 = chk(mk_32_entries(s3, 32), 14, 398, 1, 0) in
  let s5 = chk(mk_dim_long(s4, 0, 256, 0, 4096), 15, 26, 1, 0) in
  let s6 = chk(mk_dim_long(s5, 1, 257, 0, 16384), 16, 26, 1, 0) in
  let u0 = wr_short_inline(wr16(wr_hdr(s6, 0, 8), 8, 2, 0), 10, 257, 10, 0) in
  let u1 = wr32(wr_short_inline(u0, 22, 256, 10, 0), 34, 0, 0, 0) in
  chk(u1, 17, 38, 0, 0);

fn run_part3(s:ints) -> ints =
  let s0 = chk(mk_dim_ifd(s, 0, 10, 10), 18, 7, 1, 1) in
  let s1 = chk(mk_dim_ifd(s0, 0, 10, 10), 19, 0, 1, 1) in
  let s2 = chk(w(mk_dim_ifd(s1, 0, 10, 10), 0, 74), 20, 38, 1, 2) in
  let s3 = chk(w(mk_dim_ifd(s2, 0, 10, 10), 2, 43), 21, 38, 1, 2) in
  let s4 = chk(w(mk_dim_ifd(s3, 1, 10, 10), 3, 43), 22, 38, 1, 2) in
  let s5 = chk(wr16(mk_dim_ifd(s4, 0, 10, 10), 2, 42, 1), 23, 38, 1, 2) in
  let s6 = chk(wr16(mk_dim_ifd(s5, 1, 10, 10), 2, 42, 0), 24, 38, 1, 2) in
  let s7 = chk(wr32(mk_dim_ifd(s6, 0, 10, 10), 4, 0, 6, 0), 25, 38, 1, 3) in
  let s8 = chk(wr32(mk_dim_ifd(s7, 0, 10, 10), 4, 0, 9, 0), 26, 38, 1, 3) in
  let s9 = chk(wr32(mk_dim_ifd(s8, 0, 10, 10), 4, 0, 38, 0), 27, 38, 1, 3) in
  let s10 = chk(wr32(mk_dim_ifd(s9, 1, 10, 10), 4, 1, 8, 1), 28, 38, 1, 3) in
  chk(wr32(mk_dim_ifd(s10, 0, 10, 10), 4, 0, 0, 0), 29, 38, 1, 3);

fn run_part4(s:ints) -> ints =
  let s0 = chk(wr16(mk_dim_ifd(s, 0, 10, 10), 8, 0, 0), 30, 38, 1, 7) in
  let s1 = chk(mk_32_entries(s0, 33), 31, 410, 1, 7) in
  let s2 = chk(mk_dim_ifd(s1, 0, 10, 10), 32, 37, 1, 6) in
  let s3 = chk(mk_dim_ifd(s2, 0, 10, 10), 33, 9, 1, 6) in
  let s4 = chk(mk_simple_ifd(s3, 0, 274, 0, 1, 0, 0), 34, 26, 1, 8) in
  let s5 = chk(mk_simple_ifd(s4, 1, 274, 13, 1, 0, 0), 35, 26, 1, 8) in
  let d0 = wr_short_inline(wr16(wr_hdr(s5, 0, 8), 8, 2, 0), 10, 256, 10, 0) in
  let d1 = wr32(wr_short_inline(d0, 22, 256, 10, 0), 34, 0, 0, 0) in
  let s6 = chk(d1, 36, 38, 1, 9) in
  let s7 = chk(mk_simple_ifd(s6, 0, 282, 5, 1, 0, 33), 37, 34, 1, 10) in
  let s8 = chk(mk_simple_ifd(s7, 0, 282, 5, 0, 0, 26), 38, 34, 1, 10) in
  let s9 = chk(mk_dim_long(s8, 0, 256, 0, 16385), 39, 26, 1, 11) in
  let s10 = chk(mk_dim_long(s9, 1, 257, 0, 0), 40, 26, 1, 11) in
  let s11 = chk(mk_two_ifd(s10, 0, 8), 41, 44, 1, 5) in
  let s12 = chk(mk_chain4(s11, 0, 80), 42, 98, 1, 4) in
  chk(mk_two_ifd(s12, 0, 27), 43, 44, 1, 12);

fn finalize(s:ints) -> ints =
  let pass = r(s, 7937) in
  let fail = r(s, 7939) in
  let s1 = w(s, 7936, (pass == 44 && fail == 0) ? 1 : 0) in
  let s2 = w(s1, 7938, 44) in
  let s3 = w(s2, 7940, 1) in
  let s4 = w(s3, 7941, 1) in
  let s5 = w(s4, 7942, 1) in
  w(s5, 7943, 1414091590);

fn main(s:ints) -> ints =
  let s1 = run_part1(s) in
  let s2 = run_part2(s1) in
  let s3 = run_part3(s2) in
  let s4 = run_part4(s3) in
  finalize(s4);
