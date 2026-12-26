// Autonomous deterministic Pure-GS zero-libc Oric .dsk (MFM_DISK/ORICDISK) 256-byte header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active 256-byte header buffer (0..255 per cell)
//   s[1000]       : parser error code (0=OK)
//   s[2000..2255] : valid 256-byte MFM_DISK header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x4F524931)
//
// Error codes:
//   0=OK, 1=trunc<256, 2=bad magic, 3=bit-31 overflow,
//   4=bad num_sides (not 1..2), 5=bad num_tracks (not 1..84),
//   6=bad geometry_type (not 0..2), 7=nonzero reserved (0x14..0xFF),
//   8=MFM_DISK full-file size exceeds buf_len

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_is_mfm(s:ints) -> int =
  r(s, 0) == 77 && r(s, 1) == 70 && r(s, 2) == 77 && r(s, 3) == 95 &&
  r(s, 4) == 68 && r(s, 5) == 73 && r(s, 6) == 83 && r(s, 7) == 75 ? 1 : 0;

fn __l_is_oric(s:ints) -> int =
  r(s, 0) == 79 && r(s, 1) == 82 && r(s, 2) == 73 && r(s, 3) == 67 &&
  r(s, 4) == 68 && r(s, 5) == 73 && r(s, 6) == 83 && r(s, 7) == 75 ? 1 : 0;

fn __l_chk_magic(s:ints) -> ints =
  let ok = (__l_is_mfm(s) == 1 || __l_is_oric(s) == 1) ? 1 : 0 in
  __l_set_err(s, ok == 0 ? 2 : 0);

fn __l_b31_step(s:ints, i:int) -> ints =
  let hi = r(s, 8 + i * 4 + 3) in
  let bad = (hi < 0 || hi >= 128) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 3 : 0);

fn __l_chk_sides(s:ints) -> ints =
  let v = r_u32le(s, 8) in
  __l_set_err(s, (v != 1 && v != 2) ? 4 : 0);

fn __l_chk_tracks(s:ints) -> ints =
  let v = r_u32le(s, 12) in
  __l_set_err(s, (v < 1 || v > 84) ? 5 : 0);

fn __l_chk_geom(s:ints) -> ints =
  let v = r_u32le(s, 16) in
  __l_set_err(s, (v < 0 || v > 2) ? 6 : 0);

fn __l_rsv_step(s:ints, i:int) -> ints =
  let bad = r(s, 20 + i) != 0 ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 7 : 0);

fn __l_chk_size(s:ints, buf_len:int, check_size:int) -> ints =
  let is_mfm = __l_is_mfm(s) in
  let sides = r_u32le(s, 8) in
  let tracks = r_u32le(s, 12) in
  let need = 256 + sides * tracks * 6400 in
  let bad = (is_mfm == 1 && check_size == 1 && need > buf_len) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 8 : 0);

fn verify_oric(s:ints, buf_len:int, check_size:int) -> ints =
  let s0 = w(s, 1000, buf_len < 256 ? 1 : 0) in
  let s1 = __l_chk_magic(s0) in
  let s2 = iterate(__l_b31_step, 3, s1) in
  let s3 = __l_chk_sides(s2) in
  let s4 = __l_chk_tracks(s3) in
  let s5 = __l_chk_geom(s4) in
  let s6 = iterate(__l_rsv_step, 236, s5) in
  __l_chk_size(s6, buf_len, check_size);

fn __l_set_oric_magic(s:ints) -> ints =
  let s1 = wr4(s, 0, 79, 82, 73, 67) in
  wr4(s1, 4, 68, 73, 83, 75);

fn __l_zero_tpl(s:ints, i:int) -> ints =
  w(s, 2000 + i, 0);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_tpl, 256, s) in
  let s1 = wr4(s0, 2000, 77, 70, 77, 95) in
  let s2 = wr4(s1, 2004, 68, 73, 83, 75) in
  let s3 = wr4(s2, 2008, 1, 0, 0, 0) in
  let s4 = wr4(s3, 2012, 40, 0, 0, 0) in
  wr4(s4, 2016, 0, 0, 0, 0);

fn __l_copy_step(s:ints, i:int) -> ints =
  w(s, i, r(s, 2000 + i));

fn __l_load_tpl(s:ints) -> ints =
  iterate(__l_copy_step, 256, s);

fn __l_mut_1_fn(s:ints) -> ints =
  let s1 = w(s, 8, 2) in
  let s2 = w(s1, 12, 80) in
  w(s2, 16, 1);

fn __l_mut_3_fn(s:ints) -> ints =
  let s1 = __l_set_oric_magic(s) in
  let s2 = w(s1, 8, 2) in
  let s3 = w(s2, 12, 84) in
  w(s3, 16, 2);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? __l_mut_1_fn(s) :
  tid == 2 ? w(__l_set_oric_magic(s), 12, 42) :
  tid == 3 ? __l_mut_3_fn(s) :
  tid == 7 ? w(s, 0, 88) :
  tid == 8 ? w(s, 3, 45) :
  tid == 9 ? w(s, 7, 88) :
  tid == 10 ? w(__l_set_oric_magic(s), 1, 88) :
  tid == 11 ? w(__l_set_oric_magic(s), 4, 88) :
  tid == 12 ? wr4(s, 4, 79, 82, 73, 67) :
  tid == 13 ? wr4(s, 0, 109, 102, 109, 95) :
  tid == 14 ? wr4(wr4(s, 0, 0, 0, 0, 0), 4, 0, 0, 0, 0) :
  tid == 15 ? w(s, 12, 1) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 8, 0) :
  tid == 17 ? w(s, 8, 3) :
  tid == 18 ? w(s, 9, 1) :
  tid == 19 ? w(s, 11, 128) :
  tid == 20 ? w(s, 12, 0) :
  tid == 21 ? w(s, 12, 85) :
  tid == 22 ? w(s, 12, 255) :
  tid == 23 ? w(s, 12, 1) :
  tid == 24 ? w(s, 12, 84) :
  tid == 25 ? w(s, 15, 128) :
  tid == 26 ? w(s, 16, 0) :
  tid == 27 ? w(s, 16, 2) :
  tid == 28 ? w(s, 16, 3) :
  tid == 29 ? w(s, 19, 128) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 20, 1) :
  tid == 31 ? w(s, 64, 255) :
  tid == 32 ? w(s, 128, 42) :
  tid == 33 ? w(s, 255, 1) :
  tid == 36 ? w(w(s, 8, 2), 12, 80) :
  tid == 37 ? w(w(s, 8, 2), 12, 80) :
  tid == 38 ? w(w(s, 8, 2), 12, 84) :
  tid == 39 ? w(w(s, 8, 2), 12, 84) :
  tid == 40 ? w(w(s, 8, 2), 12, 84) :
  tid == 41 ? __l_set_oric_magic(s) :
  tid == 42 ? w(s, 11, 255) :
  tid == 43 ? w(s, 17, 1) :
  s;

fn __l_len(tid:int) -> int =
  tid == 4 ? 255 :
  tid == 5 ? 16 :
  tid == 6 ? 0 :
  tid == 15 ? 6656 :
  tid == 34 ? 256256 :
  tid == 35 ? 256255 :
  tid == 36 ? 1024256 :
  tid == 37 ? 1024255 :
  tid == 38 ? 1075456 :
  tid == 40 ? 2000000 :
  256;

fn __l_cs(tid:int) -> int =
  tid == 15 || (tid >= 34 && tid <= 41) ? 1 : 0;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 6 ? 1 :
  tid >= 7 && tid <= 14 ? 2 :
  tid == 16 ? 4 : tid == 17 ? 4 : tid == 18 ? 4 : tid == 19 ? 3 :
  tid == 20 ? 5 : tid == 21 ? 5 : tid == 22 ? 5 : tid == 25 ? 3 :
  tid == 28 ? 6 : tid == 29 ? 3 :
  tid >= 30 && tid <= 33 ? 7 :
  tid == 35 ? 8 : tid == 37 ? 8 : tid == 39 ? 8 :
  tid == 42 ? 3 : tid == 43 ? 6 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_oric(s4, __l_len(tid), __l_cs(tid)) in
  let got = r(s5, 1000) in
  let exp = __l_exp(tid) in
  let ok = got == exp ? 1 : 0 in
  w(w(s5, 7000 + tid, ok), 7100 + tid, got);

fn __l_sum_step(s:ints, tid:int) -> ints =
  let ok = r(s, 7000 + tid) in
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let ff2 = (ok == 0 && ff == 0) ? tid + 1 : ff in
  w(w(s, 7937, passed + ok), 7939, ff2);

fn main(s:ints) -> ints =
  let s0 = init_tpl(s) in
  let s1 = iterate(__l_test_step, 44, s0) in
  let s2 = w(w(s1, 7937, 0), 7939, 0) in
  let s3 = iterate(__l_sum_step, 44, s2) in
  let passed = r(s3, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1330792753);
