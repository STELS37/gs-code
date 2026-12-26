// Autonomous deterministic Pure-GS zero-libc Sega Genesis YM2612 GYMX header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : active input byte buffer (0..255 per cell)
//   s[1000..1001] : parser state (1000: err)
//   s[2000..2427] : valid 428-byte GYMX header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x47594D58)
//
// Error codes:
//   0=OK, 1=trunc<428, 2=bad magic!="GYMX",
//   3=bad song_title, 4=bad game_title, 5=bad publisher,
//   6=bad emulator, 7=bad dumper, 8=bad comment,
//   9=loop_point bit-31, 10=packed_size bit-31, 11=packed_size overflow

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn __l_txt_err_code(pos:int) -> int =
  pos < 36 ? 3 :
  pos < 68 ? 4 :
  pos < 100 ? 5 :
  pos < 132 ? 6 :
  pos < 164 ? 7 : 8;

fn __l_txt_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let pos = 4 + i in
  let b = r(s, pos) in
  let bad = (b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  let e = (err0 == 0 && bad == 1) ? __l_txt_err_code(pos) : err0 in
  w(s, 1000, e);

fn __l_hdr_err(s:ints, n:int) -> int =
  n < 428 ? 1 :
  (r(s, 0) != 71 || r(s, 1) != 89 || r(s, 2) != 77 || r(s, 3) != 88) ? 2 : 0;

fn __l_tail_err(s:ints, n:int) -> int =
  r(s, 423) >= 128 ? 9 :
  r(s, 427) >= 128 ? 10 :
  let ps = r_u32le(s, 424) in
  (ps > 0 && ps > n - 428) ? 11 : 0;

fn verify_gym(s:ints, n:int) -> ints =
  let he = __l_hdr_err(s, n) in
  let s1 = w(s, 1000, he) in
  let s2 = iterate(__l_txt_step, 416, s1) in
  let e0 = r(s2, 1000) in
  let te = e0 == 0 ? __l_tail_err(s2, n) : e0 in
  w(s2, 1000, te);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn __l_init_tpl_a(s:ints) -> ints =
  // "GYMX", song="Sonic", game="MD"
  let s1 = wr4(s, 2000, 71, 89, 77, 88) in
  let s2 = wr4(s1, 2004, 83, 111, 110, 105) in
  w(s2, 2008, 99);

fn __l_init_tpl_b(s:ints) -> ints =
  // game="STH", pub="SEGA", emu="Gen", dmp="GS", cmt="OK"
  let s1 = wr4(s, 2036, 83, 84, 72, 0) in
  let s2 = wr4(s1, 2068, 83, 69, 71, 65) in
  let s3 = wr4(s2, 2100, 71, 101, 110, 0) in
  let s4 = wr4(s3, 2132, 71, 83, 0, 0) in
  wr4(s4, 2164, 79, 75, 0, 0);

fn init_tpl(s:ints) -> ints = __l_init_tpl_b(__l_init_tpl_a(s));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 432, s) in
  iterate(__l_copy_tpl_step, 428, s1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 2 ? wr_u32le(s, 424, 64) :
  tid == 3 ? wr_u32le(s, 424, 32) :
  tid == 6 ? w(s, 0, 88) :
  tid == 7 ? w(s, 1, 88) :
  tid == 8 ? w(s, 2, 88) :
  tid == 9 ? w(s, 3, 48) :
  tid == 10 ? w(s, 4, 1) :
  tid == 11 ? w(s, 20, 127) :
  tid == 12 ? w(s, 35, 128) :
  tid == 13 ? w(s, 36, 9) :
  tid == 14 ? w(s, 50, 127) :
  tid == 15 ? w(s, 67, 255) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 68, 10) :
  tid == 17 ? w(s, 99, 127) :
  tid == 18 ? w(s, 80, 128) :
  tid == 19 ? w(s, 100, 13) :
  tid == 20 ? w(s, 131, 127) :
  tid == 21 ? w(s, 115, 144) :
  tid == 22 ? w(s, 132, 31) :
  tid == 23 ? w(s, 163, 127) :
  tid == 24 ? w(s, 140, 192) :
  tid == 25 ? w(s, 164, 7) :
  tid == 26 ? w(s, 250, 27) :
  tid == 27 ? w(s, 300, 127) :
  tid == 28 ? w(s, 419, 128) :
  tid == 29 ? w(w(s, 164, 32), 419, 126) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr_u32le(s, 420, 1) :
  tid == 31 ? wr_u32le(s, 420, 100000) :
  tid == 32 ? wr4(s, 420, 255, 255, 255, 127) :
  tid == 33 ? w(s, 423, 128) :
  tid == 34 ? wr4(s, 420, 255, 255, 255, 255) :
  tid == 35 ? w(s, 427, 128) :
  tid == 36 ? wr4(s, 424, 255, 255, 255, 255) :
  tid == 37 ? wr_u32le(s, 424, 1) :
  tid == 38 ? wr_u32le(s, 424, 100) :
  tid == 39 ? wr_u32le(s, 424, 100) :
  tid == 40 ? wr4(s, 424, 255, 255, 255, 127) :
  tid == 41 ? wr4(w(s, 2004, 0), 4, 0, 0, 0, 0) :
  tid == 42 ? w(w(s, 4, 32), 163, 126) : s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 512 :
  tid == 2 ? 492 :
  tid == 3 ? 512 :
  tid == 4 ? 0 :
  tid == 5 ? 427 :
  tid == 38 ? 527 :
  tid == 39 ? 528 :
  tid == 40 ? 1000 :
  tid == 43 ? 420 : 428;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 43 ? 1 :
  tid == 6 ? 2 : tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 :
  tid == 10 ? 3 : tid == 11 ? 3 : tid == 12 ? 3 :
  tid == 13 ? 4 : tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 : tid == 17 ? 5 : tid == 18 ? 5 :
  tid == 19 ? 6 : tid == 20 ? 6 : tid == 21 ? 6 :
  tid == 22 ? 7 : tid == 23 ? 7 : tid == 24 ? 7 :
  tid == 25 ? 8 : tid == 26 ? 8 : tid == 27 ? 8 : tid == 28 ? 8 :
  tid == 33 ? 9 : tid == 34 ? 9 :
  tid == 35 ? 10 : tid == 36 ? 10 :
  tid == 37 ? 11 : tid == 38 ? 11 : tid == 40 ? 11 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_gym(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1197034840);
