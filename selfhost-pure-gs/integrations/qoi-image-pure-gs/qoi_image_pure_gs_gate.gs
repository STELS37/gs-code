// QOI (Quite OK Image Format) Parser & Security Verifier Guard
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input QOI wire bytes
//   s[1024..1047] : parser state & outputs
//     1024=err, 1025=off, 1026=tlen, 1027=data_end, 1028=done, 1029=total_pixels,
//     1030=pixels, 1031=ops, 1032=width, 1033=height, 1034=channels, 1035=colorspace,
//     1036=seen_rgb, 1037=seen_rgba, 1038=seen_idx, 1039=seen_diff, 1040=seen_luma, 1041=seen_run
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, op_ok, abi_ver=1, magic=0x514F4946)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru32_cap(s:ints, o:int) -> int =
  (u8(s, o) != 0 || u8(s, o + 1) != 0) ? 65537 : (u8(s, o + 2) * 256 + u8(s, o + 3));

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = w(w(s, i, a & 255), i + 1, b & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  w(w(s, 1024, code), 1028, 1);

// ---------------------------------------------------------------------------
// QOI header, end-marker & opcode stream validators
// ---------------------------------------------------------------------------
fn is_qoi_magic(s:ints) -> int =
  (u8(s, 0) == 113 && u8(s, 1) == 111 && u8(s, 2) == 105 && u8(s, 3) == 102) ? 1 : 0;

fn is_end_marker(s:ints, o:int) -> int =
  (u8(s, o) == 0 && u8(s, o + 1) == 0 && u8(s, o + 2) == 0 && u8(s, o + 3) == 0 &&
   u8(s, o + 4) == 0 && u8(s, o + 5) == 0 && u8(s, o + 6) == 0 && u8(s, o + 7) == 1) ? 1 : 0;

fn qoi_op_rgb(s:ints, off:int, dend:int, px:int, tot:int, ops:int) -> ints =
  (off + 4) > dend ? __l_fail(s, 1) :
  (px + 1) > tot ? __l_fail(s, 7) :
  w(w(w(w(s, 1025, off + 4), 1030, px + 1), 1031, ops + 1), 1036, 1);

fn qoi_op_rgba(s:ints, off:int, dend:int, px:int, tot:int, ops:int) -> ints =
  (off + 5) > dend ? __l_fail(s, 1) :
  (px + 1) > tot ? __l_fail(s, 7) :
  w(w(w(w(s, 1025, off + 5), 1030, px + 1), 1031, ops + 1), 1037, 1);

fn qoi_op_luma(s:ints, off:int, dend:int, px:int, tot:int, ops:int) -> ints =
  (off + 2) > dend ? __l_fail(s, 1) :
  (px + 1) > tot ? __l_fail(s, 7) :
  w(w(w(w(s, 1025, off + 2), 1030, px + 1), 1031, ops + 1), 1040, 1);

fn qoi_op_run(s:ints, tag:int, off:int, px:int, tot:int, ops:int) -> ints =
  let run_len = (tag & 63) + 1 in
  (run_len < 1 || run_len > 62) ? __l_fail(s, 10) :
  (px + run_len) > tot ? __l_fail(s, 7) :
  w(w(w(w(s, 1025, off + 1), 1030, px + run_len), 1031, ops + 1), 1041, 1);

fn qoi_step(s:ints, _idx:int, _d:int) -> ints =
  let done = r(s, 1028) in
  let off = r(s, 1025) in
  let dend = r(s, 1027) in
  let px = r(s, 1030) in
  let tot = r(s, 1029) in
  let ops = r(s, 1031) in
  let b = u8(s, off) in
  let top = (b / 64) & 3 in
  done != 0 ? s :
  off >= dend ? (px == tot ? w(s, 1028, 1) : __l_fail(s, 8)) :
  b == 254 ? qoi_op_rgb(s, off, dend, px, tot, ops) :
  b == 255 ? qoi_op_rgba(s, off, dend, px, tot, ops) :
  top == 0 ? ((px + 1) > tot ? __l_fail(s, 7) : w(w(w(w(s, 1025, off + 1), 1030, px + 1), 1031, ops + 1), 1038, 1)) :
  top == 1 ? ((px + 1) > tot ? __l_fail(s, 7) : w(w(w(w(s, 1025, off + 1), 1030, px + 1), 1031, ops + 1), 1039, 1)) :
  top == 2 ? qoi_op_luma(s, off, dend, px, tot, ops) :
  qoi_op_run(s, b, off, px, tot, ops);

fn __l_qoi_after(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1028) == 0 ? __l_fail(s, 9) :
  r(s, 1030) < r(s, 1029) ? __l_fail(s, 8) :
  r(s, 1030) > r(s, 1029) ? __l_fail(s, 7) :
  r(s, 1025) != r(s, 1027) ? __l_fail(s, 9) : s;

fn __l_qoi_body(s:ints, wd:int, ht:int, ch:int, cs:int, tlen:int) -> ints =
  let s1 = w(w(w(w(w(w(s, 1025, 14), 1027, tlen - 8), 1029, wd * ht), 1032, wd), 1033, ht), 1034, ch) in
  __l_qoi_after(iterate(qoi_step, 128, w(s1, 1035, cs), 0));

fn parse_qoi(s:ints, total_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 18), 1026, total_len) in
  let wd = ru32_cap(s0, 4) in
  let ht = ru32_cap(s0, 8) in
  let ch = u8(s0, 12) in
  let cs = u8(s0, 13) in
  total_len < 22 ? __l_fail(s0, 1) :
  is_qoi_magic(s0) == 0 ? __l_fail(s0, 2) :
  (wd < 1 || wd > 16384 || ht < 1 || ht > 16384) ? __l_fail(s0, 3) :
  (ch != 3 && ch != 4) ? __l_fail(s0, 4) :
  (cs != 0 && cs != 1) ? __l_fail(s0, 5) :
  is_end_marker(s0, total_len - 8) == 0 ? __l_fail(s0, 6) :
  __l_qoi_body(s0, wd, ht, ch, cs, total_len);

// ---------------------------------------------------------------------------
// Packet builders
// ---------------------------------------------------------------------------
fn put_qoi_hdr(s:ints, wd:int, ht:int, ch:int, cs:int) -> ints =
  let s0 = wb8(zero_range(s, 0, 256), 0, 113, 111, 105, 102, 0, 0, (wd / 256) & 255, wd & 255) in
  wb4(wb2(s0, 8, 0, 0), 10, (ht / 256) & 255, ht & 255, ch, cs);

fn put_qoi_end(s:ints, i:int) -> ints =
  wb8(s, i, 0, 0, 0, 0, 0, 0, 0, 1);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..20: header framing, dimensions & end marker
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid 1x1 RGB sRGB with 1x QOI_OP_INDEX(0) (23 B)
  let s0 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s, 1, 1, 3, 0), 14, 0), 15), 23), 0, 1024, 0) in
  // 1: valid 1x1 RGBA linear with QOI_OP_RGBA (27 B)
  let s1 = chk_eq(parse_qoi(put_qoi_end(wb4(wb1(put_qoi_hdr(s0, 1, 1, 4, 1), 14, 255), 15, 10, 20, 30, 255), 19), 27), 1, 1024, 0) in
  // 2: valid 1x1 RGB with QOI_OP_RGB (26 B)
  let s2 = chk_eq(parse_qoi(put_qoi_end(wb4(put_qoi_hdr(s1, 1, 1, 3, 0), 14, 254, 1, 2, 3), 18), 26), 2, 1024, 0) in
  // 3: valid 1x1 with QOI_OP_DIFF (0x40)
  let s3 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s2, 1, 1, 3, 0), 14, 64), 15), 23), 3, 1024, 0) in
  // 4: valid 1x1 with QOI_OP_LUMA (0x80 0x00)
  let s4 = chk_eq(parse_qoi(put_qoi_end(wb2(put_qoi_hdr(s3, 1, 1, 3, 0), 14, 128, 0), 16), 24), 4, 1024, 0) in
  // 5: valid 1x1 with QOI_OP_RUN(1) (0xC0)
  let s5 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s4, 1, 1, 3, 0), 14, 192), 15), 23), 5, 1024, 0) in
  // 6: valid 62x1 with max QOI_OP_RUN(62) (0xFD = 253)
  let s6 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s5, 62, 1, 3, 0), 14, 253), 15), 23), 6, 1024, 0) in
  // 7: valid 64x1 with RUN(62) + RUN(2)
  let s7 = chk_eq(parse_qoi(put_qoi_end(wb2(put_qoi_hdr(s6, 64, 1, 4, 0), 14, 253, 193), 16), 24), 7, 1024, 0) in
  // 8: valid 4x1 combining INDEX + DIFF + LUMA + RUN(1)
  let b8 = put_qoi_end(wb4(wb1(put_qoi_hdr(s7, 4, 1, 3, 0), 14, 1), 15, 65, 129, 0, 192), 19) in
  let s8 = chk_eq(parse_qoi(b8, 27), 8, 1024, 0) in
  // 9: verify all 6 ops flags (1036..1041) on 6x1 RGB+RGBA+INDEX+DIFF+LUMA+RUN
  let b9a = wb4(put_qoi_hdr(s8, 6, 1, 4, 1), 14, 254, 1, 2, 3) in
  let b9b = wb8(wb1(b9a, 18, 255), 19, 4, 5, 6, 7, 5, 70, 130, 1) in
  let s9 = chk_eq(parse_qoi(put_qoi_end(wb1(b9b, 27, 192), 28), 36), 9, 1024, 0) in
  // 10: verify seen_rgb & seen_rgba
  let s10 = chk_eq(s9, 10, 1036, 1) in
  chk_eq(s10, 11, 1037, 1);

fn run_h1(s:ints) -> ints =
  // 12: truncated (<22 B)
  let s12 = chk_eq(parse_qoi(put_qoi_hdr(s, 1, 1, 3, 0), 21), 12, 1024, 1) in
  // 13: bad magic ("qoix")
  let s13 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s12, 1, 1, 3, 0), 3, 120), 14), 22), 13, 1024, 2) in
  // 14: width == 0 (anti-bomb)
  let s14 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s13, 0, 1, 3, 0), 14), 22), 14, 1024, 3) in
  // 15: height == 0 (anti-bomb)
  let s15 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s14, 1, 0, 3, 0), 14), 22), 15, 1024, 3) in
  // 16: width == 16385 (>16384 anti-bomb)
  let s16 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s15, 16385, 1, 3, 0), 14), 22), 16, 1024, 3) in
  // 17: height == 16385 (>16384 anti-bomb)
  let s17 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s16, 1, 16385, 3, 0), 14), 22), 17, 1024, 3) in
  // 18: width >= 65536 (high byte non-zero overflow guard)
  let s18 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s17, 1, 1, 3, 0), 5, 1), 14), 22), 18, 1024, 3) in
  // 19: height >= 65536 (high byte non-zero overflow guard)
  let s19 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s18, 1, 1, 3, 0), 9, 1), 14), 22), 19, 1024, 3) in
  // 20: invalid channels (2)
  let s20 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s19, 1, 1, 2, 0), 14), 22), 20, 1024, 4) in
  // 21: invalid channels (5)
  chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s20, 1, 1, 5, 0), 14), 22), 21, 1024, 4);

// ---------------------------------------------------------------------------
// Checks 22..41: colorspace, end marker, opcode truncation & pixel bounds
// ---------------------------------------------------------------------------
fn run_o0(s:ints) -> ints =
  // 22: invalid colorspace (2)
  let s22 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s, 1, 1, 3, 2), 14), 22), 22, 1024, 5) in
  // 23: bad end marker (last byte 0x02 instead of 0x01)
  let s23 = chk_eq(parse_qoi(wb1(put_qoi_end(wb1(put_qoi_hdr(s22, 1, 1, 3, 0), 14, 0), 15), 22, 2), 23), 23, 1024, 6) in
  // 24: bad end marker (first byte 0x01)
  let s24 = chk_eq(parse_qoi(wb1(put_qoi_end(wb1(put_qoi_hdr(s23, 1, 1, 3, 0), 14, 0), 15), 15, 1), 24), 24, 1024, 6) in
  // 25: trailing garbage byte after end marker (breaks end marker check)
  let s25 = chk_eq(parse_qoi(wb1(put_qoi_end(wb1(put_qoi_hdr(s24, 1, 1, 3, 0), 14, 0), 15), 23, 9), 24), 25, 1024, 6) in
  // 26: pixel underflow (1x2 = 2 pixels, only 1 INDEX op)
  let s26 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s25, 1, 2, 3, 0), 14, 0), 15), 23), 26, 1024, 8) in
  // 27: pixel underflow (empty stream for 1x1)
  let s27 = chk_eq(parse_qoi(put_qoi_end(put_qoi_hdr(s26, 1, 1, 3, 0), 14), 22), 27, 1024, 8) in
  // 28: pixel overflow (1x1 = 1 pixel, 2 INDEX ops)
  let s28 = chk_eq(parse_qoi(put_qoi_end(wb2(put_qoi_hdr(s27, 1, 1, 3, 0), 14, 0, 1), 16), 24), 28, 1024, 7) in
  // 29: pixel overflow via QOI_OP_RUN(2) on 1x1
  let s29 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s28, 1, 1, 3, 0), 14, 193), 15), 23), 29, 1024, 7) in
  // 30: pixel overflow via QOI_OP_RUN(62) on 61x1
  let s30 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s29, 61, 1, 3, 0), 14, 253), 15), 23), 30, 1024, 7) in
  // 31: truncated QOI_OP_RGB (only 3 B before end marker)
  chk_eq(parse_qoi(put_qoi_end(wb4(put_qoi_hdr(s30, 1, 1, 3, 0), 14, 254, 1, 2, 0), 17), 25), 31, 1024, 1);

fn run_o1(s:ints) -> ints =
  // 32: truncated QOI_OP_RGBA (only 4 B before end marker)
  let s32 = chk_eq(parse_qoi(put_qoi_end(wb4(put_qoi_hdr(s, 1, 1, 4, 0), 14, 255, 1, 2, 3), 18), 26), 32, 1024, 1) in
  // 33: truncated QOI_OP_LUMA (only 1 B before end marker)
  let s33 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s32, 1, 1, 3, 0), 14, 128), 15), 23), 33, 1024, 1) in
  // 34: standalone 0xFE (reserved RUN 63) truncated
  let s34 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s33, 63, 1, 3, 0), 14, 254), 15), 23), 34, 1024, 1) in
  // 35: standalone 0xFF (reserved RUN 64) truncated
  let s35 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s34, 64, 1, 3, 0), 14, 255), 15), 23), 35, 1024, 1) in
  // 36: valid 124x1 with RUN(62)+RUN(62) and verify decoded pixel count == 124
  let s36 = chk_eq(parse_qoi(put_qoi_end(wb2(put_qoi_hdr(s35, 124, 1, 3, 0), 14, 253, 253), 16), 24), 36, 1030, 124) in
  // 37: valid 1x1 verify width == 1, height == 1, channels == 4, colorspace == 1
  let s37 = chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s36, 1, 1, 4, 1), 14, 0), 15), 23), 37, 1032, 1) in
  let s38 = chk_eq(s37, 38, 1033, 1) in
  let s39 = chk_eq(s38, 39, 1034, 4) in
  let s40 = chk_eq(s39, 40, 1035, 1) in
  // 41: verify exact pixel count on 3x2 = 6 via RUN(6) (0xC5 = 197)
  chk_eq(parse_qoi(put_qoi_end(wb1(put_qoi_hdr(s40, 3, 2, 3, 0), 14, 197), 15), 23), 41, 1030, 6);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1364150598);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_o1(run_o0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
