// Autonomous deterministic Pure-GS zero-libc Pinnacle InstantCopy .pdi header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..303]     : active input header byte buffer (0..255 per cell)
//   s[1000]       : parser error code (0=OK)
//   s[2000..2039] : valid 40-byte .pdi header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x50444931)
//
// Error codes:
//   0=OK, 1=trunc<40, 2=bad magic/padding, 3=bad version (not 1..3),
//   4=bad num_sessions (not 1..9), 5=bad num_tracks (not 1..99 or <sessions),
//   6=bad sector_size (not in {2048,2336,2352,2448}), 7=total_sectors<1,
//   8=data_offset<16 or >buf_len, 9=bit-31 overflow

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_magic_byte(i:int) -> int =
  i == 0 ? 80 : i == 1 ? 68 : i == 2 ? 73 : i == 3 ? 45 :
  i == 4 ? 73 : i == 5 ? 77 : i == 6 ? 65 : i == 7 ? 71 :
  i == 8 ? 69 : i == 9 ? 45 : i == 10 ? 72 : i == 11 ? 68 :
  i == 12 ? 82 : 0;

fn __l_magic_step(s:ints, i:int) -> ints =
  let bad = r(s, i) != __l_magic_byte(i) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 2 : 0);

fn __l_b31_step(s:ints, i:int) -> ints =
  let hi = r(s, 16 + i * 4 + 3) in
  let bad = (hi < 0 || hi >= 128) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 9 : 0);

fn __l_chk_ver(s:ints) -> ints =
  let v = r_u32le(s, 16) in
  __l_set_err(s, (v < 1 || v > 3) ? 3 : 0);

fn __l_chk_ses(s:ints) -> ints =
  let v = r_u32le(s, 20) in
  __l_set_err(s, (v < 1 || v > 9) ? 4 : 0);

fn __l_chk_trk(s:ints) -> ints =
  let ses = r_u32le(s, 20) in
  let trk = r_u32le(s, 24) in
  __l_set_err(s, (trk < 1 || trk > 99 || trk < ses) ? 5 : 0);

fn __l_chk_sec(s:ints) -> ints =
  let sz = r_u32le(s, 28) in
  let ok = (sz == 2048 || sz == 2336 || sz == 2352 || sz == 2448) ? 1 : 0 in
  __l_set_err(s, ok == 0 ? 6 : 0);

fn __l_chk_tot(s:ints) -> ints =
  let tot = r_u32le(s, 32) in
  __l_set_err(s, tot < 1 ? 7 : 0);

fn __l_chk_dof(s:ints, buf_len:int) -> ints =
  let dof = r_u32le(s, 36) in
  __l_set_err(s, (dof < 16 || dof > buf_len) ? 8 : 0);

fn verify_pdi(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 40 ? 1 : 0) in
  let s1 = iterate(__l_magic_step, 16, s0) in
  let s2 = iterate(__l_b31_step, 6, s1) in
  let s3 = __l_chk_ver(s2) in
  let s4 = __l_chk_ses(s3) in
  let s5 = __l_chk_trk(s4) in
  let s6 = __l_chk_sec(s5) in
  let s7 = __l_chk_tot(s6) in
  __l_chk_dof(s7, buf_len);

fn __l_init_magic_step(s:ints, i:int) -> ints =
  w(s, 2000 + i, __l_magic_byte(i));

fn init_tpl(s:ints) -> ints =
  let s1 = iterate(__l_init_magic_step, 16, s) in
  let s2 = wr4(s1, 2016, 1, 0, 0, 0) in
  let s3 = wr4(s2, 2020, 1, 0, 0, 0) in
  let s4 = wr4(s3, 2024, 1, 0, 0, 0) in
  let s5 = wr4(s4, 2028, 0, 8, 0, 0) in
  let s6 = wr4(s5, 2032, 0, 4, 0, 0) in
  wr4(s6, 2036, 40, 0, 0, 0);

fn __l_copy_step(s:ints, i:int) -> ints =
  w(s, i, r(s, 2000 + i));

fn __l_load_tpl(s:ints) -> ints =
  iterate(__l_copy_step, 40, s);

fn __l_mut_1_fn(s:ints) -> ints =
  let s1 = wr4(s, 16, 2, 0, 0, 0) in
  let s2 = wr4(s1, 20, 2, 0, 0, 0) in
  let s3 = wr4(s2, 24, 5, 0, 0, 0) in
  let s4 = wr4(s3, 28, 32, 9, 0, 0) in
  wr4(s4, 36, 64, 0, 0, 0);

fn __l_mut_2_fn(s:ints) -> ints =
  let s1 = wr4(s, 16, 3, 0, 0, 0) in
  let s2 = wr4(s1, 20, 3, 0, 0, 0) in
  let s3 = wr4(s2, 24, 12, 0, 0, 0) in
  let s4 = wr4(s3, 28, 48, 9, 0, 0) in
  wr4(s4, 36, 48, 1, 0, 0);

fn __l_mut_3_fn(s:ints) -> ints =
  let s1 = wr4(s, 24, 99, 0, 0, 0) in
  let s2 = wr4(s1, 28, 144, 9, 0, 0) in
  wr4(s2, 36, 16, 0, 0, 0);

fn __l_mut_42_fn(s:ints) -> ints =
  let s1 = wr4(s, 16, 3, 0, 0, 0) in
  let s2 = wr4(s1, 20, 9, 0, 0, 0) in
  let s3 = wr4(s2, 24, 99, 0, 0, 0) in
  let s4 = wr4(s3, 28, 144, 9, 0, 0) in
  let s5 = wr4(s4, 32, 200, 20, 5, 0) in
  wr4(s5, 36, 16, 0, 0, 0);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? __l_mut_1_fn(s) :
  tid == 2 ? __l_mut_2_fn(s) :
  tid == 3 ? __l_mut_3_fn(s) :
  tid == 7 ? w(s, 0, 88) :
  tid == 8 ? w(s, 1, 88) :
  tid == 9 ? w(s, 2, 88) :
  tid == 10 ? w(s, 3, 95) :
  tid == 11 ? w(s, 9, 88) :
  tid == 12 ? w(s, 12, 88) :
  tid == 13 ? w(s, 13, 1) :
  tid == 14 ? w(s, 14, 1) :
  tid == 15 ? w(s, 15, 1) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 16, 0) :
  tid == 17 ? w(s, 16, 4) :
  tid == 18 ? w(s, 19, 128) :
  tid == 19 ? w(s, 20, 0) :
  tid == 20 ? w(s, 20, 10) :
  tid == 21 ? w(s, 23, 128) :
  tid == 22 ? w(s, 24, 0) :
  tid == 23 ? w(s, 24, 100) :
  tid == 24 ? w(w(s, 20, 4), 24, 3) :
  tid == 25 ? w(s, 27, 128) :
  tid == 26 ? wr4(s, 28, 0, 0, 0, 0) :
  tid == 27 ? wr4(s, 28, 0, 2, 0, 0) :
  tid == 28 ? wr4(s, 28, 1, 8, 0, 0) :
  tid == 29 ? w(s, 31, 128) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr4(s, 32, 0, 0, 0, 0) :
  tid == 31 ? wr4(s, 32, 1, 0, 0, 0) :
  tid == 32 ? wr4(s, 32, 255, 255, 255, 127) :
  tid == 33 ? w(s, 35, 128) :
  tid == 34 ? w(s, 35, 255) :
  tid == 35 ? w(s, 36, 0) :
  tid == 36 ? w(s, 36, 15) :
  tid == 37 ? w(s, 36, 16) :
  tid == 38 ? w(s, 36, 40) :
  tid == 39 ? w(s, 36, 41) :
  tid == 40 ? wr4(s, 36, 48, 1, 0, 0) :
  tid == 41 ? w(s, 39, 128) :
  tid == 42 ? __l_mut_42_fn(s) :
  tid == 43 ? w(s, 17, 1) :
  s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 128 :
  tid == 2 ? 304 :
  tid == 4 ? 39 :
  tid == 5 ? 16 :
  tid == 6 ? 0 :
  tid == 40 ? 303 :
  tid == 42 ? 64 :
  40;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 6 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 : tid == 10 ? 2 : tid == 11 ? 2 :
  tid == 12 ? 2 : tid == 13 ? 2 : tid == 14 ? 2 : tid == 15 ? 2 :
  tid == 16 ? 3 : tid == 17 ? 3 : tid == 18 ? 9 :
  tid == 19 ? 4 : tid == 20 ? 4 : tid == 21 ? 9 :
  tid == 22 ? 5 : tid == 23 ? 5 : tid == 24 ? 5 : tid == 25 ? 9 :
  tid == 26 ? 6 : tid == 27 ? 6 : tid == 28 ? 6 : tid == 29 ? 9 :
  tid == 30 ? 7 : tid == 33 ? 9 : tid == 34 ? 9 :
  tid == 35 ? 8 : tid == 36 ? 8 : tid == 39 ? 8 : tid == 40 ? 8 :
  tid == 41 ? 9 : tid == 43 ? 3 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_pdi(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1346652465);
