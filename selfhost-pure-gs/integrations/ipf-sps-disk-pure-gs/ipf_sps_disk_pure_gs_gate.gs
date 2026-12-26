// Autonomous deterministic Pure-GS zero-libc SPS/CAPS .ipf chunk header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active input byte buffer (0..255 per cell)
//   s[1000..1003] : parser state (1000:err, 1001:pos, 1002:len, 1003:chunks)
//   s[2000..2047] : valid 48-byte CAPS+INFO template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x49504631)
//
// Error codes:
//   0=OK, 1=trunc/trailing, 2=first chunk!=CAPS, 3=len bit-31, 4=len<12,
//   5=len OOB, 6=unknown chunk type, 7=INFO len<36, 8=INFO media_type!=1,
//   9=INFO encoder_type not 1..2, 10=INFO track range invalid,
//   11=INFO side range invalid, 12=chunk count>16

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32be(s:ints, o:int) -> int =
  r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u32be(s:ints, o:int, v:int) -> ints =
  wr4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn __l_is_type(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, o) == a && r(s, o + 1) == b && r(s, o + 2) == c && r(s, o + 3) == d) ? 1 : 0;

fn __l_chunk_kind(s:ints, o:int) -> int =
  __l_is_type(s, o, 67, 65, 80, 83) == 1 ? 1 : // CAPS
  __l_is_type(s, o, 73, 78, 70, 79) == 1 ? 2 : // INFO
  __l_is_type(s, o, 73, 77, 71, 69) == 1 ? 3 : // IMGE
  __l_is_type(s, o, 68, 65, 84, 65) == 1 ? 4 : 0; // DATA

fn __l_info_b31(s:ints, o:int) -> int =
  (r(s, o + 12) >= 128) ? 8 :
  (r(s, o + 16) >= 128) ? 9 :
  (r(s, o + 20) >= 128 || r(s, o + 24) >= 128) ? 10 :
  (r(s, o + 28) >= 128 || r(s, o + 32) >= 128) ? 11 : 0;

fn __l_info_vals(s:ints, o:int) -> int =
  let mt = r_u32be(s, o + 12) in
  let et = r_u32be(s, o + 16) in
  let tmin = r_u32be(s, o + 20) in
  let tmax = r_u32be(s, o + 24) in
  let smin = r_u32be(s, o + 28) in
  let smax = r_u32be(s, o + 32) in
  mt != 1 ? 8 :
  (et != 1 && et != 2) ? 9 :
  (tmin > 83 || tmax > 83 || tmax < tmin) ? 10 :
  (smin > 1 || smax > 1 || smax < smin) ? 11 : 0;

fn __l_info_err(s:ints, o:int, clen:int) -> int =
  clen < 36 ? 7 :
  let b = __l_info_b31(s, o) in
  b != 0 ? b : __l_info_vals(s, o);

fn __l_chk_one(s:ints, pos:int, n:int, idx:int) -> int =
  pos + 12 > n ? 1 :
  let kind = __l_chunk_kind(s, pos) in
  (idx == 0 && kind != 1) ? 2 :
  r(s, pos + 4) >= 128 ? 3 :
  let clen = r_u32be(s, pos + 4) in
  clen < 12 ? 4 :
  clen > n - pos ? 5 :
  kind == 0 ? 6 :
  kind == 2 ? __l_info_err(s, pos, clen) : 0;

fn __l_walk_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let pos = r(s, 1001) in
  let n = r(s, 1002) in
  let active = (err0 == 0 && pos < n) ? 1 : 0 in
  let e = active == 1 ? __l_chk_one(s, pos, n, i) : 0 in
  let adv = (active == 1 && e == 0) ? r_u32be(s, pos + 4) : 0 in
  w(w(s, 1000, active == 1 ? e : err0), 1001, pos + adv);

fn verify_ipf(s:ints, n:int) -> ints =
  let he = n < 12 ? 1 : 0 in
  let s1 = w(w(w(s, 1000, he), 1001, 0), 1002, n) in
  let s2 = iterate(__l_walk_step, 16, s1) in
  let e0 = r(s2, 1000) in
  let pos = r(s2, 1001) in
  let ef = (e0 == 0 && pos != n) ? 12 : e0 in
  w(s2, 1000, ef);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_fill_imge_step(s:ints, i:int) -> ints =
  let o = 12 + i * 12 in
  wr_u32be(wr4(s, o, 73, 77, 71, 69), o + 4, 12);

fn __l_init_caps(s:ints) -> ints =
  let s1 = wr4(s, 2000, 67, 65, 80, 83) in
  let s2 = wr_u32be(s1, 2004, 12) in
  wr4(s2, 2008, 17, 34, 51, 68);

fn __l_init_info(s:ints) -> ints =
  let s1 = wr4(s, 2012, 73, 78, 70, 79) in
  let s2 = wr_u32be(s1, 2016, 36) in
  let s3 = wr4(s2, 2020, 85, 102, 119, 136) in
  let s4 = wr_u32be(wr_u32be(s3, 2024, 1), 2028, 2) in
  let s5 = wr_u32be(wr_u32be(s4, 2032, 0), 2036, 79) in
  wr_u32be(wr_u32be(s5, 2040, 0), 2044, 1);

fn init_tpl(s:ints) -> ints = __l_init_info(__l_init_caps(s));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 224, s) in
  iterate(__l_copy_tpl_step, 48, s1);

fn __l_add_imge(s:ints, o:int) -> ints =
  wr_u32be(wr4(s, o, 73, 77, 71, 69), o + 4, 12);

fn __l_add_data(s:ints, o:int) -> ints =
  wr_u32be(wr4(s, o, 68, 65, 84, 65), o + 4, 12);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 2 ? __l_add_imge(s, 48) :
  tid == 3 ? __l_add_data(__l_add_imge(s, 48), 60) :
  tid == 4 ? wr4(s, 8, 128, 0, 0, 1) :
  tid == 9 ? wr4(s, 0, 73, 78, 70, 79) :
  tid == 10 ? w(s, 0, 88) :
  tid == 11 ? w(s, 3, 88) :
  tid == 12 ? w(s, 4, 128) :
  tid == 13 ? w(s, 16, 128) :
  tid == 14 ? wr_u32be(s, 4, 11) :
  tid == 15 ? wr_u32be(s, 16, 0) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? wr_u32be(s, 4, 49) :
  tid == 17 ? wr_u32be(s, 16, 37) :
  tid == 18 ? wr4(s, 12, 88, 88, 88, 88) :
  tid == 19 ? w(s, 15, 88) :
  tid == 20 ? wr4(s, 12, 67, 84, 69, 73) :
  tid == 21 ? wr_u32be(s, 16, 12) :
  tid == 22 ? wr_u32be(s, 16, 35) :
  tid == 23 ? wr_u32be(s, 24, 0) :
  tid == 24 ? wr_u32be(s, 24, 2) :
  tid == 25 ? w(s, 24, 128) :
  tid == 26 ? wr_u32be(s, 28, 0) :
  tid == 27 ? wr_u32be(s, 28, 3) :
  tid == 28 ? wr_u32be(s, 28, 1) :
  tid == 29 ? w(s, 28, 128) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr_u32be(s, 32, 84) :
  tid == 31 ? wr_u32be(s, 36, 84) :
  tid == 32 ? wr_u32be(wr_u32be(s, 32, 10), 36, 9) :
  tid == 33 ? wr_u32be(wr_u32be(s, 32, 83), 36, 83) :
  tid == 34 ? w(s, 32, 128) :
  tid == 35 ? wr_u32be(s, 40, 2) :
  tid == 36 ? wr_u32be(s, 44, 2) :
  tid == 37 ? wr_u32be(wr_u32be(s, 40, 1), 44, 0) :
  tid == 38 ? wr_u32be(wr_u32be(s, 40, 0), 44, 0) :
  tid == 39 ? wr_u32be(wr_u32be(s, 40, 1), 44, 1) :
  tid == 40 ? w(s, 44, 128) :
  tid == 41 ? iterate(__l_fill_imge_step, 15, s) :
  tid == 42 ? iterate(__l_fill_imge_step, 16, s) : s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 12 :
  tid == 2 ? 60 :
  tid == 3 ? 72 :
  tid == 5 ? 0 :
  tid == 6 ? 11 :
  tid == 7 ? 49 :
  tid == 8 ? 52 :
  tid == 21 ? 24 :
  tid == 22 ? 47 :
  tid == 41 ? 192 :
  tid == 42 ? 204 :
  tid == 43 ? 18 : 48;

fn __l_exp(tid:int) -> int =
  tid == 5 ? 1 : tid == 6 ? 1 : tid == 7 ? 1 : tid == 8 ? 1 : tid == 43 ? 1 :
  tid == 9 ? 2 : tid == 10 ? 2 : tid == 11 ? 2 :
  tid == 12 ? 3 : tid == 13 ? 3 :
  tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 : tid == 17 ? 5 :
  tid == 18 ? 6 : tid == 19 ? 6 : tid == 20 ? 6 :
  tid == 21 ? 7 : tid == 22 ? 7 :
  tid == 23 ? 8 : tid == 24 ? 8 : tid == 25 ? 8 :
  tid == 26 ? 9 : tid == 27 ? 9 : tid == 29 ? 9 :
  tid == 30 ? 10 : tid == 31 ? 10 : tid == 32 ? 10 : tid == 34 ? 10 :
  tid == 35 ? 11 : tid == 36 ? 11 : tid == 37 ? 11 : tid == 40 ? 11 :
  tid == 42 ? 12 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_ipf(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1229997617);
