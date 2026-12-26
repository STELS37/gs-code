// Pure-GS zero-libc validator for OS/2 1.x BMP header (14-byte BM file header + 12-byte BITMAPCOREHEADER).
// Strict linear s:ints, flat iterate loops, no nested iterate, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len.
// Buffer base: 256 (26 bytes -> slots 256..281).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn rle16(s:ints, off:int) -> int = rb(s, off) | (rb(s, off + 1) << 8);
fn wle16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v >> 8) & 255);

// Safe LE32 reader: only called after verifying byte 3 <= 127 (no signed bit-31 shift).
fn rle32_pos(s:ints, off:int) -> int =
  rb(s, off) | (rb(s, off + 1) << 8) | (rb(s, off + 2) << 16) | (rb(s, off + 3) << 24);

fn wle32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v >> 8) & 255) in
  let s3 = wb(s2, off + 2, (v >> 16) & 255) in
  wb(s3, off + 3, (v >> 24) & 127);

// Base valid OS/2 1.x BMP: 24-bpp, 4x4, bfOffBits=26, row_bytes=12, pixels=48, bfSize=74, buf_len=74.
fn build_base(s:ints) -> ints =
  let s0 = wb(wb(s, 0, 66), 1, 77) in          // "BM"
  let s1 = wle32(s0, 2, 74) in                  // bfSize = 74
  let s2 = wle16(s1, 6, 0) in                   // bfReserved1 = 0
  let s3 = wle16(s2, 8, 0) in                   // bfReserved2 = 0
  let s4 = wle32(s3, 10, 26) in                 // bfOffBits = 26
  let s5 = wle32(s4, 14, 12) in                 // bcSize = 12
  let s6 = wle16(s5, 18, 4) in                  // bcWidth = 4
  let s7 = wle16(s6, 20, 4) in                  // bcHeight = 4
  let s8 = wle16(s7, 22, 1) in                  // bcPlanes = 1
  let s9 = wle16(s8, 24, 24) in                 // bcBitCount = 24
  w(s9, 65, 74);

fn pal_bytes_for(bpp:int) -> int =
  bpp == 1 ? 6 : (bpp == 4 ? 48 : (bpp == 8 ? 768 : 0));

fn validate_dims(bf_size:int, bf_off:int, bc_w:int, bc_h:int, bc_pl:int, bc_bpp:int) -> int =
  let bad_w = (bc_w < 1 || bc_w > 16384) ? 1 : 0 in
  let bad_h = (bc_h < 1 || bc_h > 16384) ? 1 : 0 in
  let bad_p = bc_pl != 1 ? 1 : 0 in
  let bad_b = (bc_bpp != 1 && bc_bpp != 4 && bc_bpp != 8 && bc_bpp != 24) ? 1 : 0 in
  let pal_bytes = pal_bytes_for(bc_bpp) in
  let bad_pal = (26 + pal_bytes > bf_off) ? 1 : 0 in
  let row_bits = bc_w * bc_bpp in
  let row_bytes = ((row_bits + 31) / 32) * 4 in
  let pix_bytes = row_bytes * bc_h in
  let avail = bf_size - bf_off in
  let bad_pix = pix_bytes > avail ? 1 : 0 in
  (bad_w == 0 && bad_h == 0 && bad_p == 0 && bad_b == 0 && bad_pal == 0 && bad_pix == 0) ? 1 : 0;

fn validate(s:ints) -> int =
  let blen = r(s, 65) in
  let ok_hdr = (blen >= 26 && rb(s, 0) == 66 && rb(s, 1) == 77 && rb(s, 5) <= 127 && rb(s, 13) <= 127) ? 1 : 0 in
  let bf_size = rle32_pos(s, 2) in
  let bf_res1 = rle16(s, 6) in
  let bf_res2 = rle16(s, 8) in
  let bf_off  = rle32_pos(s, 10) in
  let ok_bc   = (rb(s, 14) == 12 && rb(s, 15) == 0 && rb(s, 16) == 0 && rb(s, 17) == 0) ? 1 : 0 in
  let bc_w    = rle16(s, 18) in
  let bc_h    = rle16(s, 20) in
  let bc_pl   = rle16(s, 22) in
  let bc_bpp  = rle16(s, 24) in
  let ok_file = (ok_hdr == 1 && ok_bc == 1 && bf_size >= 26 && bf_size <= blen && bf_res1 == 0 && bf_res2 == 0 && bf_off >= 26 && bf_off < bf_size) ? 1 : 0 in
  ok_file == 1 ? validate_dims(bf_size, bf_off, bc_w, bc_h, bc_pl, bc_bpp) : 0;

fn rec_test(s:ints, tid:int, expect:int) -> ints =
  let got = validate(s) in
  w(s, tid, got == expect ? 1 : 0);

fn run_pos(b:ints, tid:int) -> ints =
  tid == 0 ? rec_test(b, tid, 1)
  : tid == 1 ? rec_test(w(wle32(wle16(wle16(b, 18, 1), 20, 1), 2, 30), 65, 30), tid, 1)
  : tid == 2 ? rec_test(wle16(wle16(b, 18, 5), 20, 3), tid, 1)
  : tid == 3 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 4), 20, 2), 24, 8), 10, 794), 2, 802), 65, 802), tid, 1)
  : tid == 4 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 8), 20, 2), 24, 4), 10, 74), 2, 82), 65, 82), tid, 1)
  : tid == 5 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 8), 20, 4), 24, 1), 10, 32), 2, 48), 65, 48), tid, 1)
  : tid == 6 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 1), 20, 1), 24, 1), 10, 32), 2, 36), 65, 36), tid, 1)
  : tid == 7 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 1), 20, 1), 24, 4), 10, 74), 2, 78), 65, 78), tid, 1)
  : tid == 8 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 16384), 20, 1), 24, 8), 10, 794), 2, 17178), 65, 17178), tid, 1)
  : tid == 9 ? rec_test(w(wle32(wle16(wle16(b, 18, 1), 20, 16384), 2, 65562), 65, 65562), tid, 1)
  : tid == 10 ? rec_test(w(wle32(wle16(wle16(b, 18, 2), 20, 2), 2, 100), 65, 200), tid, 1)
  : rec_test(w(wle32(wle16(wle16(b, 18, 16384), 20, 16384), 2, 805306394), 65, 805306394), tid, 1);

fn run_neg_a(b:ints, tid:int) -> ints =
  tid == 12 ? rec_test(w(b, 65, 25), tid, 0)
  : tid == 13 ? rec_test(w(b, 65, 0), tid, 0)
  : tid == 14 ? rec_test(w(b, 65, 14), tid, 0)
  : tid == 15 ? rec_test(wb(b, 0, 65), tid, 0)
  : tid == 16 ? rec_test(wb(b, 1, 65), tid, 0)
  : tid == 17 ? rec_test(wb(wb(b, 0, 66), 1, 65), tid, 0)
  : tid == 18 ? rec_test(wle32(b, 2, 25), tid, 0)
  : tid == 19 ? rec_test(w(b, 65, 73), tid, 0)
  : tid == 20 ? rec_test(wb(b, 5, 128), tid, 0)
  : tid == 21 ? rec_test(wb(b, 5, 255), tid, 0)
  : tid == 22 ? rec_test(wle16(b, 6, 1), tid, 0)
  : tid == 23 ? rec_test(wle16(b, 6, 256), tid, 0)
  : tid == 24 ? rec_test(wle16(b, 8, 1), tid, 0)
  : tid == 25 ? rec_test(wle16(b, 8, 256), tid, 0)
  : tid == 26 ? rec_test(wle32(b, 10, 25), tid, 0)
  : rec_test(wle32(b, 10, 74), tid, 0);

fn run_neg_b(b:ints, tid:int) -> ints =
  tid == 28 ? rec_test(wle32(b, 10, 75), tid, 0)
  : tid == 29 ? rec_test(wb(b, 13, 128), tid, 0)
  : tid == 30 ? rec_test(wle32(b, 14, 40), tid, 0)
  : tid == 31 ? rec_test(wle32(b, 14, 11), tid, 0)
  : tid == 32 ? rec_test(wle32(b, 14, 13), tid, 0)
  : tid == 33 ? rec_test(wb(b, 17, 1), tid, 0)
  : tid == 34 ? rec_test(wle16(b, 18, 0), tid, 0)
  : tid == 35 ? rec_test(wle16(b, 18, 16385), tid, 0)
  : tid == 36 ? rec_test(wle16(b, 20, 0), tid, 0)
  : tid == 37 ? rec_test(wle16(b, 20, 16385), tid, 0)
  : tid == 38 ? rec_test(wle16(b, 22, 0), tid, 0)
  : tid == 39 ? rec_test(wle16(b, 22, 2), tid, 0)
  : tid == 40 ? rec_test(wle16(b, 24, 16), tid, 0)
  : tid == 41 ? rec_test(wle16(b, 24, 32), tid, 0)
  : tid == 42 ? rec_test(w(wle32(wle32(wle16(wle16(wle16(b, 18, 4), 20, 2), 24, 8), 10, 793), 2, 802), 65, 802), tid, 0)
  : rec_test(w(wle32(b, 2, 73), 65, 73), tid, 0);

fn test_step(s:ints, i:int) -> ints =
  let b = build_base(s) in
  i < 12 ? run_pos(b, i) : (i < 28 ? run_neg_a(b, i) : run_neg_b(b, i));

fn sum_step(s:ints, i:int) -> ints =
  w(s, 60, r(s, 60) + r(s, i));

fn main(s:ints) -> ints =
  let s1 = iterate(test_step, 44, s) in
  let s2 = w(s1, 60, 0) in
  let s3 = iterate(sum_step, 44, s2) in
  w(s3, 61, 44);
