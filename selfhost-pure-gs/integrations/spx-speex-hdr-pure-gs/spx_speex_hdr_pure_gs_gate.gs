// Autonomous deterministic Pure-GS zero-libc Xiph Speex 80-byte header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..127]     : active input byte buffer (0..255 per cell)
//   s[1000..1001] : parser state (1000: err)
//   s[2000..2079] : valid 80-byte Speex header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x53505831)
//
// Error codes:
//   0=OK, 1=trunc<80, 2=bad magic!="Speex   ", 3=bad version string,
//   4=bit-31 set in LE32 field, 5=speex_version_id<1, 6=header_size!=80,
//   7=rate not 8000..48000, 8=mode not 0..2, 9=mode_bitstream_version<1,
//   10=nb_channels not 1..2, 11=bitrate>64000, 12=frame_size not 1..1024,
//   13=vbr not 0..1, 14=frames_per_packet not 1..16,
//   15=extra_headers>64 or reserved!=0

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn __l_ver_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let b = r(s, 8 + i) in
  let bad = (b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  w(s, 1000, (err0 == 0 && bad == 1) ? 3 : err0);

fn __l_bit31_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let hi = r(s, 31 + i * 4) in
  w(s, 1000, (err0 == 0 && hi >= 128) ? 4 : err0);

fn __l_magic_bad(s:ints) -> int =
  (r(s, 0) != 83 || r(s, 1) != 112 || r(s, 2) != 101 || r(s, 3) != 101 ||
   r(s, 4) != 120 || r(s, 5) != 32 || r(s, 6) != 32 || r(s, 7) != 32) ? 1 : 0;

fn __l_fields_a(s:ints) -> int =
  r_u32le(s, 28) < 1 ? 5 :
  r_u32le(s, 32) != 80 ? 6 :
  (r_u32le(s, 36) < 8000 || r_u32le(s, 36) > 48000) ? 7 :
  r_u32le(s, 40) > 2 ? 8 :
  r_u32le(s, 44) < 1 ? 9 :
  (r_u32le(s, 48) != 1 && r_u32le(s, 48) != 2) ? 10 : 0;

fn __l_fields_b(s:ints) -> int =
  r_u32le(s, 52) > 64000 ? 11 :
  (r_u32le(s, 56) < 1 || r_u32le(s, 56) > 1024) ? 12 :
  r_u32le(s, 60) > 1 ? 13 :
  (r_u32le(s, 64) < 1 || r_u32le(s, 64) > 16) ? 14 :
  (r_u32le(s, 68) > 64 || r_u32le(s, 72) != 0 || r_u32le(s, 76) != 0) ? 15 : 0;

fn verify_spx(s:ints, n:int) -> ints =
  let he = n < 80 ? 1 : (__l_magic_bad(s) == 1 ? 2 : 0) in
  let s1 = w(s, 1000, he) in
  let s2 = iterate(__l_ver_step, 20, s1) in
  let s3 = iterate(__l_bit31_step, 13, s2) in
  let e0 = r(s3, 1000) in
  let ea = e0 == 0 ? __l_fields_a(s3) : e0 in
  let eb = ea == 0 ? __l_fields_b(s3) : ea in
  w(s3, 1000, eb);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn __l_init_tpl_a(s:ints) -> ints =
  let s1 = wr4(s, 2000, 83, 112, 101, 101) in
  let s2 = wr4(s1, 2004, 120, 32, 32, 32) in
  wr4(s2, 2008, 49, 46, 50, 0);

fn __l_init_tpl_b(s:ints) -> ints =
  let s1 = wr_u32le(s, 2028, 1) in
  let s2 = wr_u32le(s1, 2032, 80) in
  let s3 = wr_u32le(s2, 2036, 8000) in
  let s4 = wr_u32le(s3, 2040, 0) in
  wr_u32le(s4, 2044, 4);

fn __l_init_tpl_c(s:ints) -> ints =
  let s1 = wr_u32le(s, 2048, 1) in
  let s2 = wr_u32le(s1, 2052, 15000) in
  let s3 = wr_u32le(s2, 2056, 160) in
  let s4 = wr_u32le(s3, 2060, 0) in
  wr_u32le(s4, 2064, 1);

fn init_tpl(s:ints) -> ints = __l_init_tpl_c(__l_init_tpl_b(__l_init_tpl_a(s)));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 96, s) in
  iterate(__l_copy_tpl_step, 80, s1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? wr_u32le(wr_u32le(wr_u32le(s, 36, 16000), 40, 1), 56, 320) :
  tid == 2 ? wr_u32le(wr_u32le(wr_u32le(wr_u32le(wr_u32le(s, 36, 32000), 40, 2), 48, 2), 56, 640), 60, 1) :
  tid == 3 ? wr_u32le(s, 36, 48000) :
  tid == 6 ? w(s, 0, 88) :
  tid == 7 ? w(s, 5, 88) :
  tid == 8 ? w(s, 7, 0) :
  tid == 9 ? w(s, 8, 7) :
  tid == 10 ? w(s, 15, 127) :
  tid == 11 ? w(s, 27, 128) :
  tid == 12 ? w(s, 31, 128) :
  tid == 13 ? w(s, 55, 128) :
  tid == 14 ? w(s, 71, 128) :
  tid == 15 ? w(s, 79, 128) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? wr_u32le(s, 28, 0) :
  tid == 17 ? wr_u32le(s, 32, 79) :
  tid == 18 ? wr_u32le(s, 32, 84) :
  tid == 19 ? wr_u32le(s, 36, 7999) :
  tid == 20 ? wr_u32le(s, 36, 48001) :
  tid == 21 ? wr_u32le(s, 36, 8000) :
  tid == 22 ? wr_u32le(s, 36, 48000) :
  tid == 23 ? wr_u32le(s, 40, 3) :
  tid == 24 ? wr_u32le(s, 40, 2) :
  tid == 25 ? wr_u32le(s, 44, 0) :
  tid == 26 ? wr_u32le(s, 44, 4) :
  tid == 27 ? wr_u32le(s, 48, 0) :
  tid == 28 ? wr_u32le(s, 48, 3) :
  tid == 29 ? wr_u32le(s, 48, 2) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr_u32le(s, 52, 64001) :
  tid == 31 ? wr_u32le(s, 52, 64000) :
  tid == 32 ? wr_u32le(s, 52, 0) :
  tid == 33 ? wr_u32le(s, 56, 0) :
  tid == 34 ? wr_u32le(s, 56, 1025) :
  tid == 35 ? wr_u32le(s, 56, 1024) :
  tid == 36 ? wr_u32le(s, 60, 2) :
  tid == 37 ? wr_u32le(s, 60, 1) :
  tid == 38 ? wr_u32le(s, 64, 0) :
  tid == 39 ? wr_u32le(s, 64, 17) :
  tid == 40 ? wr_u32le(s, 64, 16) :
  tid == 41 ? wr_u32le(s, 68, 65) :
  tid == 42 ? wr_u32le(s, 72, 1) :
  tid == 43 ? wr_u32le(s, 76, 1) : s;

fn __l_len(tid:int) -> int =
  tid == 3 ? 128 :
  tid == 4 ? 0 :
  tid == 5 ? 79 : 80;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 :
  tid == 6 ? 2 : tid == 7 ? 2 : tid == 8 ? 2 :
  tid == 9 ? 3 : tid == 10 ? 3 : tid == 11 ? 3 :
  tid == 12 ? 4 : tid == 13 ? 4 : tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 :
  tid == 17 ? 6 : tid == 18 ? 6 :
  tid == 19 ? 7 : tid == 20 ? 7 :
  tid == 23 ? 8 :
  tid == 25 ? 9 :
  tid == 27 ? 10 : tid == 28 ? 10 :
  tid == 30 ? 11 :
  tid == 33 ? 12 : tid == 34 ? 12 :
  tid == 36 ? 13 :
  tid == 38 ? 14 : tid == 39 ? 14 :
  tid == 41 ? 15 : tid == 42 ? 15 : tid == 43 ? 15 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_spx(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1397774385);
