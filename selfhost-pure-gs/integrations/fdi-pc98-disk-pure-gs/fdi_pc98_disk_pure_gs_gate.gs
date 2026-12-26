// fdi_pc98_disk_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc PC-98 Anex86 .fdi 4096-byte floppy image header validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x46444901 = 1178880257)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rlu32_hi(s:ints, i:int) -> int = u8(s, i + 3);
fn rlu32_pos(s:ints, i:int) -> int =
  u8(s, i) + u8(s, i + 1) * 256 + u8(s, i + 2) * 65536 + (u8(s, i + 3) & 127) * 16777216;
fn rlu32_zero(s:ints, i:int) -> int =
  (u8(s, i) == 0 && u8(s, i + 1) == 0 && u8(s, i + 2) == 0 && u8(s, i + 3) == 0) ? 1 : 0;

fn wlu32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, v & 255, (v / 256) & 255, (v / 65536) & 255, (v / 16777216) & 127);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_fdd_type_ok(t:int) -> int =
  (t == 16 || t == 48 || t == 80 || t == 112 || t == 144 || t == 176) ? 1 : 0;

fn is_secsz_ok(sz:int) -> int =
  (sz == 128 || sz == 256 || sz == 512 || sz == 1024 || sz == 2048) ? 1 : 0;

fn __l_commit(s:ints, ft:int, hs:int, fs:int, ss:int, sc:int, sf:int, cy:int, in_len:int) -> ints =
  let s1 = w(w(w(w(s, 1025, ft), 1026, hs), 1027, fs), 1028, ss) in
  w(w(w(w(s1, 1029, sc), 1030, sf), 1031, cy), 1032, in_len);

fn __l_p4(s:ints, ft:int, hs:int, fs:int, ss:int, sc:int, sf:int, cy:int, in_len:int) -> ints =
  let expect = sc * sf * cy * ss in
  expect != fs ? __l_fail(s, 11) :
  (hs > in_len || fs > in_len - hs) ? __l_fail(s, 12) :
  __l_commit(s, ft, hs, fs, ss, sc, sf, cy, in_len);

fn __l_p3(s:ints, ft:int, hs:int, fs:int, in_len:int) -> ints =
  rlu32_hi(s, 16) >= 128 ? __l_fail(s, 7) :
  let ss = rlu32_pos(s, 16) in
  is_secsz_ok(ss) == 0 ? __l_fail(s, 7) :
  rlu32_hi(s, 20) >= 128 ? __l_fail(s, 8) :
  let sc = rlu32_pos(s, 20) in
  (sc < 1 || sc > 36) ? __l_fail(s, 8) :
  rlu32_hi(s, 24) >= 128 ? __l_fail(s, 9) :
  let sf = rlu32_pos(s, 24) in
  (sf < 1 || sf > 2) ? __l_fail(s, 9) :
  rlu32_hi(s, 28) >= 128 ? __l_fail(s, 10) :
  let cy = rlu32_pos(s, 28) in
  (cy < 1 || cy > 90) ? __l_fail(s, 10) :
  __l_p4(s, ft, hs, fs, ss, sc, sf, cy, in_len);

fn __l_p2(s:ints, ft:int, hs:int, in_len:int) -> ints =
  rlu32_hi(s, 12) >= 128 ? __l_fail(s, 6) :
  let fs = rlu32_pos(s, 12) in
  fs == 0 ? __l_fail(s, 6) :
  __l_p3(s, ft, hs, fs, in_len);

fn __l_p1(s:ints, in_len:int) -> ints =
  rlu32_zero(s, 0) == 0 ? __l_fail(s, 2) :
  rlu32_hi(s, 4) >= 128 ? __l_fail(s, 3) :
  let ft = rlu32_pos(s, 4) in
  is_fdd_type_ok(ft) == 0 ? __l_fail(s, 3) :
  rlu32_hi(s, 8) >= 128 ? __l_fail(s, 4) :
  let hs = rlu32_pos(s, 8) in
  (hs < 4096 || (hs & 511) != 0) ? __l_fail(s, 5) :
  __l_p2(s, ft, hs, in_len);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 4096 ? __l_fail(s, 1) :
  __l_p1(s, in_len);

fn parse_fdi(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 16), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & 44 checks (0..43)
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

fn put_hdr(s:ints, ft:int, hs:int, fs:int, ss:int, sc:int, sf:int, cy:int) -> ints =
  let s0 = zero_range(s, 0, 36) in
  let s1 = wlu32(wlu32(wlu32(s0, 4, ft), 8, hs), 12, fs) in
  wlu32(wlu32(wlu32(wlu32(s1, 16, ss), 20, sc), 24, sf), 28, cy);

// Standard PC-98 2HD 1.25 MB: type=0x90(144), hdr=4096, size=1261568 (1024*8*2*77), total=1265664
fn put_ok(s:ints) -> ints =
  put_hdr(s, 144, 4096, 1261568, 1024, 8, 2, 77);

fn run_h0(s:ints) -> ints =
  // 0..8: valid 2HD header & all summary fields
  let s0 = chk_eq(parse_fdi(put_ok(s), 1265664), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 144) in
  let s2 = chk_eq(s1, 2, 1026, 4096) in
  let s3 = chk_eq(s2, 3, 1027, 1261568) in
  let s4 = chk_eq(s3, 4, 1028, 1024) in
  let s5 = chk_eq(s4, 5, 1029, 8) in
  let s6 = chk_eq(s5, 6, 1030, 2) in
  let s7 = chk_eq(s6, 7, 1031, 77) in
  let s8 = chk_eq(s7, 8, 1032, 1265664) in
  // 9..13: all remaining valid fdd_type values (0x10, 0x30, 0x50, 0x70, 0xB0)
  let s9 = chk_eq(parse_fdi(wlu32(put_ok(s8), 4, 16), 1265664), 9, 1024, 0) in
  let s10 = chk_eq(parse_fdi(wlu32(put_ok(s9), 4, 48), 1265664), 10, 1024, 0) in
  let s11 = chk_eq(parse_fdi(wlu32(put_ok(s10), 4, 80), 1265664), 11, 1024, 0) in
  let s12 = chk_eq(parse_fdi(wlu32(put_ok(s11), 4, 112), 1265664), 12, 1024, 0) in
  chk_eq(parse_fdi(wlu32(put_ok(s12), 4, 176), 1265664), 13, 1024, 0);

fn run_h1(s:ints) -> ints =
  // 14..17: all other valid sector_sizes (128, 256, 512, 2048) + header_size=4608
  let s14 = chk_eq(parse_fdi(put_hdr(s, 144, 4096, 128, 128, 1, 1, 1), 4224), 14, 1024, 0) in
  let s15 = chk_eq(parse_fdi(put_hdr(s14, 144, 4096, 256, 256, 1, 1, 1), 4352), 15, 1024, 0) in
  let s16 = chk_eq(parse_fdi(put_hdr(s15, 144, 4096, 1474560, 512, 18, 2, 80), 1478656), 16, 1024, 0) in
  let s17 = chk_eq(parse_fdi(put_hdr(s16, 144, 4608, 2048, 2048, 1, 1, 1), 6656), 17, 1024, 0) in
  // 18..19: boundary max sectors=36, surfaces=2, cylinders=90
  let s18 = chk_eq(parse_fdi(put_hdr(s17, 144, 4096, 829440, 128, 36, 2, 90), 833536), 18, 1024, 0) in
  // 19..20: truncated buffer (0 B, 4095 B)
  let s19 = chk_eq(parse_fdi(put_ok(s18), 0), 19, 1024, 1) in
  let s20 = chk_eq(parse_fdi(put_ok(s19), 4095), 20, 1024, 1) in
  // 21..22: non-zero reserved (byte 0, byte 3)
  let s21 = chk_eq(parse_fdi(wb1(put_ok(s20), 0, 1), 1265664), 21, 1024, 2) in
  chk_eq(parse_fdi(wb1(put_ok(s21), 3, 128), 1265664), 22, 1024, 2);

fn run_s0(s:ints) -> ints =
  // 23..25: bad fdd_type (0, 0x20, bit-31 set)
  let s23 = chk_eq(parse_fdi(wlu32(put_ok(s), 4, 0), 1265664), 23, 1024, 3) in
  let s24 = chk_eq(parse_fdi(wlu32(put_ok(s23), 4, 32), 1265664), 24, 1024, 3) in
  let s25 = chk_eq(parse_fdi(wb4(put_ok(s24), 4, 144, 0, 0, 128), 1265664), 25, 1024, 3) in
  // 26..28: header_size bit-31, < 4096 (2048), non-512-multiple (4097)
  let s26 = chk_eq(parse_fdi(wb4(put_ok(s25), 8, 0, 16, 0, 128), 1265664), 26, 1024, 4) in
  let s27 = chk_eq(parse_fdi(wlu32(put_ok(s26), 8, 2048), 1265664), 27, 1024, 5) in
  let s28 = chk_eq(parse_fdi(wlu32(put_ok(s27), 8, 4097), 1265664), 28, 1024, 5) in
  // 29..30: fdd_size bit-31, == 0
  let s29 = chk_eq(parse_fdi(wb4(put_ok(s28), 12, 0, 0, 0, 128), 1265664), 29, 1024, 6) in
  let s30 = chk_eq(parse_fdi(wlu32(put_ok(s29), 12, 0), 1265664), 30, 1024, 6) in
  // 31..32: sector_size bit-31, invalid (4096, 300)
  let s31 = chk_eq(parse_fdi(wb4(put_ok(s30), 16, 0, 4, 0, 128), 1265664), 31, 1024, 7) in
  let s32 = chk_eq(parse_fdi(wlu32(put_ok(s31), 16, 4096), 1265664), 32, 1024, 7) in
  chk_eq(parse_fdi(wlu32(put_ok(s32), 16, 300), 1265664), 33, 1024, 7);

fn run_s1(s:ints) -> ints =
  // 34..36: sectors 0, 37, bit-31
  let s34 = chk_eq(parse_fdi(wlu32(put_ok(s), 20, 0), 1265664), 34, 1024, 8) in
  let s35 = chk_eq(parse_fdi(wlu32(put_ok(s34), 20, 37), 1265664), 35, 1024, 8) in
  let s36 = chk_eq(parse_fdi(wb4(put_ok(s35), 20, 8, 0, 0, 128), 1265664), 36, 1024, 8) in
  // 37..38: surfaces 0, 3
  let s37 = chk_eq(parse_fdi(wlu32(put_ok(s36), 24, 0), 1265664), 37, 1024, 9) in
  let s38 = chk_eq(parse_fdi(wlu32(put_ok(s37), 24, 3), 1265664), 38, 1024, 9) in
  // 39..40: cylinders 0, 91
  let s39 = chk_eq(parse_fdi(wlu32(put_ok(s38), 28, 0), 1265664), 39, 1024, 10) in
  let s40 = chk_eq(parse_fdi(wlu32(put_ok(s39), 28, 91), 1265664), 40, 1024, 10) in
  // 41: geometry mismatch (fdd_size = 1261569 != 1261568)
  let s41 = chk_eq(parse_fdi(wlu32(put_ok(s40), 12, 1261569), 1265665), 41, 1024, 11) in
  // 42..43: OOB buffer (in_len = 1265663 < hdr + fdd_size, and extra trailing byte allowed)
  let s42 = chk_eq(parse_fdi(put_ok(s41), 1265663), 42, 1024, 12) in
  chk_eq(parse_fdi(put_ok(s42), 1265665), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1178880257);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 52))))), 0));
