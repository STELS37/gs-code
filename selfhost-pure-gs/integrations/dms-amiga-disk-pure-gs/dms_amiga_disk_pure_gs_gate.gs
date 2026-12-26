// Autonomous deterministic Pure-GS zero-libc Amiga DMS 56-byte header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..199]     : active input byte buffer (0..255 per cell)
//   s[1000..1001] : parser state (1000: err)
//   s[2000..2055] : valid 56-byte DMS header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x444D5331)
//
// Error codes:
//   0=OK, 1=trunc<56, 2=bad magic!="DMS!", 3=extra!=0, 4=bit-31 set on BE32 field,
//   5=track_low>79, 6=track_high invalid, 7=packed_size>buf_len-56,
//   8=unpacked_size>1802240, 9=disk_type not 1..7, 10=comp_mode not 0..6,
//   11=ver_created not 1..999, 12=ver_needed invalid or >ver_created

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16be(s:ints, o:int) -> int = r(s, o) * 256 + r(s, o + 1);
fn r_u32be(s:ints, o:int) -> int =
  r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u16be(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);
fn wr_u32be(s:ints, o:int, v:int) -> ints =
  wr4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn __l_extra_bad(s:ints) -> int =
  (r(s, 4) != 0 || r(s, 5) != 0 || r(s, 6) != 0 || r(s, 7) != 0) ? 1 : 0;

fn __l_bit31_bad(s:ints) -> int =
  (r(s, 8) >= 128 || r(s, 12) >= 128 || r(s, 20) >= 128 || r(s, 24) >= 128) ? 1 : 0;

fn __l_dms_err_b(s:ints, n:int) -> int =
  let tlo = r_u16be(s, 16) in
  let thi = r_u16be(s, 18) in
  let psz = r_u32be(s, 20) in
  let usz = r_u32be(s, 24) in
  tlo > 79 ? 5 :
  (thi > 79 || thi < tlo) ? 6 :
  psz > n - 56 ? 7 :
  usz > 1802240 ? 8 : 0;

fn __l_dms_err_c(s:ints) -> int =
  let dt = r_u16be(s, 36) in
  let cm = r_u16be(s, 38) in
  let vc = r_u16be(s, 40) in
  let vn = r_u16be(s, 42) in
  (dt < 1 || dt > 7) ? 9 :
  cm > 6 ? 10 :
  (vc < 1 || vc > 999) ? 11 :
  (vn < 1 || vn > 999 || vn > vc) ? 12 : 0;

fn __l_dms_err(s:ints, n:int) -> int =
  n < 56 ? 1 :
  (r(s, 0) != 68 || r(s, 1) != 77 || r(s, 2) != 83 || r(s, 3) != 33) ? 2 :
  __l_extra_bad(s) == 1 ? 3 :
  __l_bit31_bad(s) == 1 ? 4 :
  let eb = __l_dms_err_b(s, n) in
  eb != 0 ? eb : __l_dms_err_c(s);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn __l_init_tpl_a(s:ints) -> ints =
  // "DMS!", extra=0, general=0x11, timestamp=1000000, tlo=0, thi=79
  let s1 = wr4(s, 2000, 68, 77, 83, 33) in
  let s2 = wr_u32be(s1, 2008, 17) in
  let s3 = wr_u32be(s2, 2012, 1000000) in
  wr_u16be(wr_u16be(s3, 2016, 0), 2018, 79);

fn __l_init_tpl_b(s:ints) -> ints =
  // packed=100, unpacked=901120, disk_type=1, comp_mode=4, ver_created=111, ver_needed=100
  let s1 = wr_u32be(s, 2020, 100) in
  let s2 = wr_u32be(s1, 2024, 901120) in
  let s3 = wr_u16be(wr_u16be(s2, 2036, 1), 2038, 4) in
  wr_u16be(wr_u16be(s3, 2040, 111), 2042, 100);

fn init_tpl(s:ints) -> ints = __l_init_tpl_b(__l_init_tpl_a(s));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 64, s) in
  iterate(__l_copy_tpl_step, 56, s1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? wr_u32be(wr_u32be(s, 20, 0), 24, 0) :
  tid == 2 ? wr_u16be(wr_u16be(wr_u32be(s, 24, 1802240), 36, 7), 38, 6) :
  tid == 3 ? wr_u16be(wr_u16be(s, 16, 40), 18, 40) :
  tid == 6 ? w(s, 0, 88) :
  tid == 7 ? w(s, 1, 88) :
  tid == 8 ? w(s, 2, 88) :
  tid == 9 ? w(s, 3, 63) :
  tid == 10 ? w(s, 7, 1) :
  tid == 11 ? w(s, 4, 1) :
  tid == 12 ? w(s, 8, 128) :
  tid == 13 ? w(s, 12, 128) :
  tid == 14 ? w(s, 20, 128) :
  tid == 15 ? w(s, 24, 128) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? wr_u16be(s, 16, 80) :
  tid == 17 ? wr_u16be(wr_u16be(s, 16, 79), 18, 79) :
  tid == 18 ? wr_u16be(s, 18, 80) :
  tid == 19 ? wr_u16be(wr_u16be(s, 16, 10), 18, 9) :
  tid == 20 ? wr_u32be(s, 20, 101) :
  tid == 21 ? wr_u32be(s, 20, 100) :
  tid == 22 ? wr_u32be(s, 20, 1) :
  tid == 23 ? wr_u32be(s, 24, 1802241) :
  tid == 24 ? wr4(s, 24, 127, 255, 255, 255) :
  tid == 25 ? wr_u16be(s, 36, 0) :
  tid == 26 ? wr_u16be(s, 36, 8) :
  tid == 27 ? wr_u16be(s, 36, 1) :
  tid == 28 ? wr_u16be(s, 36, 7) :
  tid == 29 ? wr_u16be(s, 38, 7) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr_u16be(s, 38, 0) :
  tid == 31 ? wr_u16be(s, 38, 6) :
  tid == 32 ? wr_u16be(s, 38, 255) :
  tid == 33 ? wr_u16be(s, 40, 0) :
  tid == 34 ? wr_u16be(s, 40, 1000) :
  tid == 35 ? wr_u16be(s, 40, 999) :
  tid == 36 ? wr_u16be(wr_u16be(s, 40, 1), 42, 1) :
  tid == 37 ? wr_u16be(s, 42, 0) :
  tid == 38 ? wr_u16be(s, 42, 1000) :
  tid == 39 ? wr_u16be(s, 42, 112) :
  tid == 40 ? wr_u16be(s, 42, 111) :
  tid == 41 ? wr4(s, 12, 127, 255, 255, 255) :
  tid == 42 ? wr4(s, 8, 127, 255, 255, 255) : s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 56 :
  tid == 4 ? 0 :
  tid == 5 ? 55 :
  tid == 22 ? 56 :
  tid == 43 ? 52 : 156;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 43 ? 1 :
  tid == 6 ? 2 : tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 :
  tid == 10 ? 3 : tid == 11 ? 3 :
  tid == 12 ? 4 : tid == 13 ? 4 : tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 :
  tid == 18 ? 6 : tid == 19 ? 6 :
  tid == 20 ? 7 : tid == 22 ? 7 :
  tid == 23 ? 8 : tid == 24 ? 8 :
  tid == 25 ? 9 : tid == 26 ? 9 :
  tid == 29 ? 10 : tid == 32 ? 10 :
  tid == 33 ? 11 : tid == 34 ? 11 :
  tid == 37 ? 12 : tid == 38 ? 12 : tid == 39 ? 12 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let got = __l_dms_err(s4, __l_len(tid)) in
  let exp = __l_exp(tid) in
  let ok = got == exp ? 1 : 0 in
  w(w(s4, 7000 + tid, ok), 7100 + tid, got);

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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1145918257);
