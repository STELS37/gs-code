// Autonomous deterministic Pure-GS zero-libc 3DO Opera 132-byte Disc Label verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..199]     : active input byte buffer (0..255 per cell)
//   s[1000..1001] : parser state (1000: err)
//   s[2000..2131] : valid 132-byte Opera disc label template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x33444F31)
//
// Error codes:
//   0=OK, 1=trunc<132, 2=bad rec_type!=1, 3=bad sync!=0x5A*5, 4=bad rec_version!=1,
//   5=bad volume_comment, 6=bad volume_label, 7=bit-31 set on BE32 field,
//   8=volume_block_size!=2048, 9=volume_block_count<1,
//   10=root_dir_blocks invalid or >volume_block_count,
//   11=root_dir_block_size!=2048 or last_root_dir_copy>7

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32be(s:ints, o:int) -> int =
  r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u32be(s:ints, o:int, v:int) -> ints =
  wr4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn __l_sync_bad(s:ints) -> int =
  (r(s, 1) != 90 || r(s, 2) != 90 || r(s, 3) != 90 || r(s, 4) != 90 || r(s, 5) != 90) ? 1 : 0;

fn __l_txt_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let pos = 8 + i in
  let b = r(s, pos) in
  let bad = (b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  let code = pos < 40 ? 5 : 6 in
  w(s, 1000, (err0 == 0 && bad == 1) ? code : err0);

fn __l_bit31_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let hi = r(s, 72 + i * 4) in
  w(s, 1000, (err0 == 0 && hi >= 128) ? 7 : err0);

fn __l_be_err(s:ints) -> int =
  let vbs = r_u32be(s, 76) in
  let vbc = r_u32be(s, 80) in
  let rdb = r_u32be(s, 88) in
  let rdbs = r_u32be(s, 92) in
  let lrdc = r_u32be(s, 96) in
  vbs != 2048 ? 8 :
  vbc < 1 ? 9 :
  (rdb < 1 || rdb > vbc) ? 10 :
  (rdbs != 2048 || lrdc > 7) ? 11 : 0;

fn verify_opera(s:ints, n:int) -> ints =
  let he =
    n < 132 ? 1 :
    r(s, 0) != 1 ? 2 :
    __l_sync_bad(s) == 1 ? 3 :
    r(s, 6) != 1 ? 4 : 0 in
  let s1 = iterate(__l_txt_step, 64, w(s, 1000, he)) in
  let s2 = iterate(__l_bit31_step, 7, s1) in
  let e0 = r(s2, 1000) in
  let e1 = e0 == 0 ? __l_be_err(s2) : e0 in
  w(s2, 1000, e1);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn __l_init_tpl_a(s:ints) -> ints =
  let s1 = wr4(s, 2000, 1, 90, 90, 90) in
  let s2 = wr4(s1, 2004, 90, 90, 1, 0) in
  let s3 = wr4(s2, 2008, 51, 68, 79, 32) in
  wr4(s3, 2040, 79, 80, 69, 82);

fn __l_init_tpl_b(s:ints) -> ints =
  let s1 = wr_u32be(s, 2072, 1001) in
  let s2 = wr_u32be(s1, 2076, 2048) in
  let s3 = wr_u32be(s2, 2080, 10000) in
  let s4 = wr_u32be(s3, 2084, 1) in
  let s5 = wr_u32be(s4, 2088, 4) in
  let s6 = wr_u32be(s5, 2092, 2048) in
  wr_u32be(s6, 2096, 1);

fn init_tpl(s:ints) -> ints = __l_init_tpl_b(__l_init_tpl_a(s));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 140, s) in
  iterate(__l_copy_tpl_step, 132, s1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 2 ? w(s, 7, 3) :
  tid == 3 ? wr_u32be(s, 96, 7) :
  tid == 7 ? w(s, 0, 0) :
  tid == 8 ? w(s, 0, 2) :
  tid == 9 ? w(s, 0, 255) :
  tid == 10 ? w(s, 1, 91) :
  tid == 11 ? w(s, 3, 0) :
  tid == 12 ? w(s, 5, 165) :
  tid == 13 ? w(s, 6, 0) :
  tid == 14 ? w(s, 6, 2) :
  tid == 15 ? w(s, 6, 255) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 8, 7) :
  tid == 17 ? w(s, 20, 127) :
  tid == 18 ? w(s, 39, 128) :
  tid == 19 ? wr4(s, 8, 0, 0, 0, 0) :
  tid == 20 ? w(w(s, 8, 32), 39, 126) :
  tid == 21 ? w(s, 40, 10) :
  tid == 22 ? w(s, 55, 127) :
  tid == 23 ? w(s, 71, 255) :
  tid == 24 ? wr4(s, 40, 0, 0, 0, 0) :
  tid == 25 ? w(s, 72, 128) :
  tid == 26 ? w(s, 76, 128) :
  tid == 27 ? w(s, 80, 128) :
  tid == 28 ? w(s, 84, 128) :
  tid == 29 ? w(s, 88, 128) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 92, 128) :
  tid == 31 ? w(s, 96, 128) :
  tid == 32 ? wr_u32be(s, 76, 512) :
  tid == 33 ? wr_u32be(s, 76, 4096) :
  tid == 34 ? wr_u32be(s, 76, 0) :
  tid == 35 ? wr_u32be(s, 80, 0) :
  tid == 36 ? wr_u32be(wr_u32be(s, 80, 1), 88, 1) :
  tid == 37 ? wr4(s, 80, 127, 255, 255, 255) :
  tid == 38 ? wr_u32be(s, 88, 0) :
  tid == 39 ? wr_u32be(s, 88, 10001) :
  tid == 40 ? wr_u32be(s, 88, 10000) :
  tid == 41 ? wr_u32be(s, 92, 1024) :
  tid == 42 ? wr_u32be(s, 96, 8) :
  tid == 43 ? wr_u32be(s, 96, 255) : s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 2048 :
  tid == 4 ? 0 :
  tid == 5 ? 131 :
  tid == 6 ? 64 : 132;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 6 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 :
  tid == 10 ? 3 : tid == 11 ? 3 : tid == 12 ? 3 :
  tid == 13 ? 4 : tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 : tid == 17 ? 5 : tid == 18 ? 5 :
  tid == 21 ? 6 : tid == 22 ? 6 : tid == 23 ? 6 :
  tid == 25 ? 7 : tid == 26 ? 7 : tid == 27 ? 7 : tid == 28 ? 7 :
  tid == 29 ? 7 : tid == 30 ? 7 : tid == 31 ? 7 :
  tid == 32 ? 8 : tid == 33 ? 8 : tid == 34 ? 8 :
  tid == 35 ? 9 :
  tid == 38 ? 10 : tid == 39 ? 10 :
  tid == 41 ? 11 : tid == 42 ? 11 : tid == 43 ? 11 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_opera(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 860114737);
