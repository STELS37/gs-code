// Standalone Pure-GS Zero-Libc ISO/IEC 14496-12 ISOBMFF / MP4 Box Tree Guard
// Subsystem: selfhost-pure-gs/integrations/isobmff-mp4-box-pure-gs/isobmff_mp4_box_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing, zero recursion, zero nested iterate(...)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. Zero bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

// Signed-safe BE32 (returns -1 if bit 31 set, else non-negative int)
fn read_be32_pos(s:ints, o:int) -> int =
  let b0 = r(s, o) & 255 in
  (b0 >= 128) ? (0 - 1) :
  ((b0 << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255));

fn write_be32_pos(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 127, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_pkt(s:ints) -> ints = iterate(clr_step, 320, s, 0);

fn put_box(s:ints, o:int, sz:int, a:int, b:int, c:int, d:int) -> ints =
  put4(write_be32_pos(s, o, sz), o + 4, a, b, c, d);

fn put_lbox(s:ints, o:int, a:int, b:int, c:int, d:int, hi:int, lo:int) -> ints =
  write_be32_pos(write_be32_pos(put_box(s, o, 1, a, b, c, d), o + 8, hi), o + 12, lo);

fn is_ftyp(a:int, b:int, c:int, d:int) -> int =
  (a == 102 && b == 116 && c == 121 && d == 112) ? 1 : 0;

fn is_moov(a:int, b:int, c:int, d:int) -> int =
  (a == 109 && b == 111 && c == 111 && d == 118) ? 1 : 0;

fn is_container(a:int, b:int, c:int, d:int) -> int =
  (is_moov(a, b, c, d) == 1) ? 1 :
  (a == 116 && b == 114 && c == 97 && d == 107) ? 1 :
  (a == 109 && b == 100 && c == 105 && d == 97) ? 1 :
  (a == 109 && b == 105 && c == 110 && d == 102) ? 1 :
  (a == 115 && b == 116 && c == 98 && d == 108) ? 1 : 0;

fn printable_4cc(a:int, b:int, c:int, d:int) -> int =
  (a >= 32 && a <= 126 && b >= 32 && b <= 126 && c >= 32 && c <= 126 && d >= 32 && d <= 126) ? 1 : 0;

// Parser state:
// 4100=off, 4101=buf_len, 4102=depth, 4103=box_cnt
// 4104=ok, 4105=err, 4106=seen_ftyp, 4107=seen_moov, 4108=strict
// 4200..4207 = iterative parent-end stack (max depth 8)
fn __l_commit(s:ints, off:int, depth:int, bcnt:int, ok:int, err:int, sf:int, sm:int, push_end:int, do_push:int) -> ints =
  let s1 = (do_push == 1) ? w(s, 4200 + depth - 1, push_end) : s in
  w(w(w(w(w(w(w(s1, 4100, off), 4102, depth), 4103, bcnt), 4104, ok), 4105, err), 4106, sf), 4107, sm);

// Validate one box header at off within pend; writes scratch 4110=err, 4111=bsz, 4112=hlen, 4113=is_c, 4114=ftyp, 4115=moov
fn __l_chk_box(s:ints, off:int, pend:int, depth:int, bcnt:int, sf:int, sm:int, strict:int) -> ints =
  let sz32 = read_be32_pos(s, off) in
  let t0 = r(s, off + 4) & 255 in
  let t1 = r(s, off + 5) & 255 in
  let t2 = r(s, off + 6) & 255 in
  let t3 = r(s, off + 7) & 255 in
  let is_lsz = (sz32 == 1) ? 1 : 0 in
  let lsz_trunc = (is_lsz == 1 && off + 16 > pend) ? 1 : 0 in
  let lsz_hi_nz = (is_lsz == 1 && lsz_trunc == 0 && (r(s, off + 8) | r(s, off + 9) | r(s, off + 10) | r(s, off + 11)) != 0) ? 1 : 0 in
  let lsz_lo = (is_lsz == 1 && lsz_trunc == 0) ? read_be32_pos(s, off + 12) : 0 in
  let hlen = (is_lsz == 1) ? 16 : 8 in
  let bsz = (sz32 == 0) ? (pend - off) : (is_lsz == 1) ? lsz_lo : sz32 in
  let fh = is_ftyp(t0, t1, t2, t3) in
  let mh = is_moov(t0, t1, t2, t3) in
  let ic = is_container(t0, t1, t2, t3) in
  let err =
    (sz32 < 0 || (sz32 >= 2 && sz32 <= 7)) ? 2 :
    (lsz_trunc == 1) ? 3 :
    (is_lsz == 1 && (lsz_hi_nz == 1 || lsz_lo < 16)) ? 4 :
    (sz32 == 0 && depth > 0) ? 5 :
    (off + bsz > pend) ? 6 :
    (printable_4cc(t0, t1, t2, t3) == 0) ? 7 :
    (bcnt + 1 > 32) ? 8 :
    (strict == 1 && bcnt == 0 && fh == 0) ? 9 :
    (fh == 1 && sf == 1) ? 10 :
    (mh == 1 && sm == 1) ? 11 :
    (fh == 1 && (bsz - hlen < 8 || ((bsz - hlen - 8) & 3) != 0)) ? 12 :
    (ic == 1 && depth >= 8) ? 13 : 0 in
  w(w(put4(s, 4110, err, bsz, hlen, ic), 4114, fh), 4115, mh);

fn __l_step_active(s:ints, off:int, pend:int, depth:int, bcnt:int, sf:int, sm:int, strict:int) -> ints =
  let s1 = __l_chk_box(s, off, pend, depth, bcnt, sf, sm, strict) in
  let err = r(s1, 4110) in
  let bsz = r(s1, 4111) in
  let hlen = r(s1, 4112) in
  let ic = r(s1, 4113) in
  let fh = r(s1, 4114) in
  let mh = r(s1, 4115) in
  let fail = (err != 0) ? 1 : 0 in
  let do_push = (fail == 0 && ic == 1) ? 1 : 0 in
  let ndepth = (do_push == 1) ? (depth + 1) : depth in
  let noff = (fail == 0) ? ((ic == 1) ? (off + hlen) : (off + bsz)) : off in
  __l_commit(s1, noff, ndepth, (fail == 0) ? (bcnt + 1) : bcnt, (fail == 0) ? 1 : 0, err,
    (fail == 0 && fh == 1) ? 1 : sf, (fail == 0 && mh == 1) ? 1 : sm, off + bsz, do_push);

fn box_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4104) in
  let off = r(s, 4100) in
  let blen = r(s, 4101) in
  let depth = r(s, 4102) in
  let bcnt = r(s, 4103) in
  let sf = r(s, 4106) in
  let sm = r(s, 4107) in
  let strict = r(s, 4108) in
  let pend = (depth > 0) ? r(s, 4200 + depth - 1) : blen in
  (ok == 0 || (depth == 0 && off == blen)) ? s :
  (depth > 0 && off == pend) ? w(s, 4102, depth - 1) :
  (off + 8 > pend) ? w(w(s, 4104, 0), 4105, 1) :
  __l_step_active(s, off, pend, depth, bcnt, sf, sm, strict);

fn parse_mp4(s:ints, buf_len:int, strict:int) -> ints =
  let empty = (buf_len <= 0) ? 1 : 0 in
  let s0 = w(put4(put4(s, 4100, 0, buf_len, 0, 0), 4104, (empty == 1) ? 0 : 1, (empty == 1) ? 14 : 0, 0, 0), 4108, strict) in
  let s1 = (empty == 0) ? iterate(box_step, 44, s0, 0) : s0 in
  let ok = (r(s1, 4104) == 1 && r(s1, 4102) == 0 && r(s1, 4100) == buf_len) ? 1 : 0 in
  w(w(s1, 4096, ok), 4097, (ok == 1) ? 0 : ((r(s1, 4105) != 0) ? r(s1, 4105) : 15));

fn with_ftyp(s:ints) -> ints =
  put_box(clr_pkt(s), 0, 16, 102, 116, 121, 112);

fn add_free_step(s:ints, i:int, dummy:int) -> ints =
  put_box(s, 16 + (i * 8), 8, 102, 114, 101, 101);

// Record gate test result (1..42): 7936=overall, 7937=passed, 7938=total, 7939=first_fail
// 7940=g1, 7941=g2, 7942=g3, 7943=magic, 7944..7985=per-test ok
fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 14 && ok == 0) ? 0 : g1),
    7941, (idx >= 15 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx >= 29 && ok == 0) ? 0 : g3);

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  let ok = (r(s, 4096) == exp_ok) ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let g1 = r(s, 7940) in
  let g2 = r(s, 7941) in
  let g3 = r(s, 7942) in
  __l_rec_write(s, idx, ok, passed, total, prev_fail, g1, g2, g3);

// Group 1: Box framing, size, largesize, size==0, 4CC ASCII (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_mp4(with_ftyp(s), 16, 1), 1, 1) in
  let s2 = rec_res(parse_mp4(put_box(put_box(clr_pkt(s1), 0, 24, 102, 116, 121, 112), 24, 16, 109, 100, 97, 116), 40, 1), 2, 1) in
  let s3 = rec_res(parse_mp4(put_box(with_ftyp(s2), 16, 8, 102, 114, 101, 101), 24, 1), 3, 1) in
  let s4 = rec_res(parse_mp4(put_box(with_ftyp(s3), 16, 12, 115, 107, 105, 112), 28, 1), 4, 1) in
  let s5 = rec_res(parse_mp4(put_lbox(with_ftyp(s4), 16, 109, 100, 97, 116, 0, 24), 40, 1), 5, 1) in
  let s6 = rec_res(parse_mp4(put_box(with_ftyp(s5), 16, 0, 109, 100, 97, 116), 32, 1), 6, 1) in
  rec_res(parse_mp4(put_box(with_ftyp(s6), 16, 12, 109, 101, 116, 97), 28, 1), 7, 1);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_mp4(with_ftyp(s), 7, 1), 8, 0) in
  let s2 = rec_res(parse_mp4(put_box(with_ftyp(s1), 16, 2, 102, 114, 101, 101), 24, 1), 9, 0) in
  let s3 = rec_res(parse_mp4(put_box(with_ftyp(s2), 16, 7, 102, 114, 101, 101), 24, 1), 10, 0) in
  let s4 = rec_res(parse_mp4(put_lbox(with_ftyp(s3), 16, 109, 100, 97, 116, 0, 24), 31, 1), 11, 0) in
  let s5 = rec_res(parse_mp4(put_lbox(with_ftyp(s4), 16, 109, 100, 97, 116, 0, 15), 32, 1), 12, 0) in
  let s6 = rec_res(parse_mp4(put_lbox(with_ftyp(s5), 16, 109, 100, 97, 116, 1, 24), 40, 1), 13, 0) in
  rec_res(parse_mp4(put_box(with_ftyp(s6), 16, 8, 1, 114, 101, 101), 24, 1), 14, 0);

// Group 2: ftyp rules, duplicate guards & container bounds (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_mp4(put_box(with_ftyp(s), 16, 8, 127, 114, 101, 101), 24, 1), 15, 0) in
  let s2 = rec_res(parse_mp4(put_box(with_ftyp(s1), 16, 20, 102, 114, 101, 101), 32, 1), 16, 0) in
  let s3 = rec_res(parse_mp4(put_box(clr_pkt(s2), 0, 16, 109, 100, 97, 116), 16, 1), 17, 0) in
  let s4 = rec_res(parse_mp4(put_box(clr_pkt(s3), 0, 16, 109, 100, 97, 116), 16, 0), 18, 1) in
  let s5 = rec_res(parse_mp4(put_box(clr_pkt(s4), 0, 12, 102, 116, 121, 112), 12, 1), 19, 0) in
  let s6 = rec_res(parse_mp4(put_box(clr_pkt(s5), 0, 18, 102, 116, 121, 112), 18, 1), 20, 0) in
  rec_res(parse_mp4(put_box(with_ftyp(s6), 16, 16, 102, 116, 121, 112), 32, 1), 21, 0);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_mp4(put_box(with_ftyp(s), 16, 8, 109, 111, 111, 118), 24, 1), 22, 1) in
  let t23 = put_box(put_box(put_box(put_box(put_box(with_ftyp(s1), 16, 40, 109, 111, 111, 118), 24, 32, 116, 114, 97, 107), 32, 24, 109, 100, 105, 97), 40, 16, 109, 105, 110, 102), 48, 8, 115, 116, 98, 108) in
  let s2 = rec_res(parse_mp4(t23, 56, 1), 23, 1) in
  let s3 = rec_res(parse_mp4(put_box(put_box(with_ftyp(s2), 16, 8, 109, 111, 111, 118), 24, 8, 109, 111, 111, 118), 32, 1), 24, 0) in
  let s4 = rec_res(parse_mp4(put_box(put_box(with_ftyp(s3), 16, 16, 109, 111, 111, 118), 24, 12, 102, 114, 101, 101), 36, 1), 25, 0) in
  let s5 = rec_res(parse_mp4(put_box(put_box(with_ftyp(s4), 16, 16, 109, 111, 111, 118), 24, 0, 102, 114, 101, 101), 32, 1), 26, 0) in
  let s6 = rec_res(parse_mp4(put_box(with_ftyp(s5), 16, 12, 109, 111, 111, 118), 28, 1), 27, 0) in
  rec_res(parse_mp4(put_box(put_box(put_box(with_ftyp(s6), 16, 8, 109, 111, 111, 118), 24, 12, 109, 100, 97, 116), 36, 8, 102, 114, 101, 101), 44, 1), 28, 1);

fn build_nested_step(s:ints, i:int, depth:int) -> ints =
  let o = 16 + (i * 8) in
  let sz = (depth - i) * 8 in
  (i == 0) ? put_box(s, o, sz, 109, 111, 111, 118) : put_box(s, o, sz, 116, 114, 97, 107);

// Group 3: Depth cap <= 8, box count cap <= 32, edge cases (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let t29 = iterate(build_nested_step, 8, with_ftyp(s), 8) in
  let s1 = rec_res(parse_mp4(t29, 80, 1), 29, 1) in
  let t30 = iterate(build_nested_step, 9, with_ftyp(s1), 9) in
  let s2 = rec_res(parse_mp4(t30, 88, 1), 30, 0) in
  let t31 = iterate(add_free_step, 31, with_ftyp(s2), 0) in
  let s3 = rec_res(parse_mp4(t31, 264, 1), 31, 1) in
  let t32 = iterate(add_free_step, 32, with_ftyp(s3), 0) in
  let s4 = rec_res(parse_mp4(t32, 272, 1), 32, 0) in
  let t33 = put_box(put_box(put_box(with_ftyp(s4), 16, 24, 109, 111, 111, 118), 24, 8, 116, 114, 97, 107), 32, 8, 116, 114, 97, 107) in
  let s5 = rec_res(parse_mp4(t33, 40, 1), 33, 1) in
  let s6 = rec_res(parse_mp4(put_box(with_ftyp(s5), 16, 8, 128, 114, 101, 101), 24, 1), 34, 0) in
  rec_res(parse_mp4(put_box(with_ftyp(s6), 16, 8, 31, 114, 101, 101), 24, 1), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_mp4(put_lbox(with_ftyp(s), 16, 109, 100, 97, 116, 0, 16), 32, 1), 36, 1) in
  let t37 = put4(put_box(with_ftyp(s1), 16, 1, 109, 100, 97, 116), 28, 128, 0, 0, 0) in
  let s2 = rec_res(parse_mp4(t37, 32, 1), 37, 0) in
  let s3 = rec_res(parse_mp4(put_lbox(with_ftyp(s2), 16, 109, 100, 97, 116, 0, 32), 40, 1), 38, 0) in
  let t39 = put_box(put_box(put_box(with_ftyp(s3), 16, 16, 109, 111, 111, 118), 24, 8, 116, 114, 97, 107), 32, 8, 102, 114, 101, 101) in
  let s4 = rec_res(parse_mp4(t39, 40, 1), 39, 1) in
  let s5 = rec_res(parse_mp4(clr_pkt(s4), 0, 1), 40, 0) in
  let s6 = rec_res(parse_mp4(with_ftyp(s5), 19, 1), 41, 0) in
  let t42 = put_box(put_box(put_box(with_ftyp(s6), 16, 24, 109, 111, 111, 118), 24, 8, 102, 114, 101, 101), 32, 8, 115, 107, 105, 112) in
  rec_res(parse_mp4(t42, 40, 1), 42, 1);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1297101876); // 0x4D503434 ("MP44")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
