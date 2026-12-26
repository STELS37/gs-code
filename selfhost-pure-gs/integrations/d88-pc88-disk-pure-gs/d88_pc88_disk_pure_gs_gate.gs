// Autonomous deterministic Pure-GS zero-libc NEC PC-88/PC-98 .d88 header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..703]     : active input header byte buffer (0..255 per cell)
//   s[1000..1002] : parser state (1000:err, 1001:disk_size, 1002:prev_nonzero_off)
//   s[2000..2687] : valid 688-byte .d88 header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x44383831)
//
// Error codes:
//   0=OK, 1=trunc<688, 2=bad disk_name, 3=nonzero reserved (0x11..0x19),
//   4=bad write_protect, 5=bad media_flag, 6=disk_size bit-31,
//   7=disk_size<688 or !=buf_len, 8=track offset bit-31,
//   9=track offset OOB (<688 or >=disk_size), 10=track offset not increasing

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn __l_name_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let b = r(s, i) in
  let bad = (b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  w(s, 1000, (err0 == 0 && bad == 1) ? 2 : err0);

fn __l_rsv_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let bad = r(s, 17 + i) != 0 ? 1 : 0 in
  w(s, 1000, (err0 == 0 && bad == 1) ? 3 : err0);

fn __l_trk_err(s:ints, o:int, dsz:int, prev:int) -> int =
  r(s, o + 3) >= 128 ? 8 :
  let off = r_u32le(s, o) in
  off == 0 ? 0 :
  (off < 688 || off >= dsz) ? 9 :
  (prev > 0 && off <= prev) ? 10 : 0;

fn __l_trk_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let dsz = r(s, 1001) in
  let prev = r(s, 1002) in
  let o = 32 + i * 4 in
  let e = err0 == 0 ? __l_trk_err(s, o, dsz, prev) : err0 in
  let off = (err0 == 0 && e == 0) ? r_u32le(s, o) : 0 in
  let prev2 = (err0 == 0 && e == 0 && off > 0) ? off : prev in
  w(w(s, 1000, e), 1002, prev2);

fn __l_hdr_flags_err(s:ints, n:int) -> int =
  let wp = r(s, 26) in
  let mf = r(s, 27) in
  (wp != 0 && wp != 16) ? 4 :
  (mf != 0 && mf != 16 && mf != 32 && mf != 48 && mf != 64) ? 5 :
  r(s, 31) >= 128 ? 6 :
  let dsz = r_u32le(s, 28) in
  (dsz < 688 || dsz != n) ? 7 : 0;

fn verify_d88(s:ints, n:int) -> ints =
  let he = n < 688 ? 1 : 0 in
  let s1 = iterate(__l_name_step, 17, w(s, 1000, he)) in
  let s2 = iterate(__l_rsv_step, 9, s1) in
  let e0 = r(s2, 1000) in
  let e1 = e0 == 0 ? __l_hdr_flags_err(s2, n) : e0 in
  let dsz = e1 == 0 ? r_u32le(s2, 28) : 0 in
  let s3 = w(w(w(s2, 1000, e1), 1001, dsz), 1002, 0) in
  iterate(__l_trk_step, 164, s3);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn init_tpl(s:ints) -> ints =
  // "PC88DISK", disk_size=1024, tracks [688, 800, 900]
  let s1 = wr4(s, 2000, 80, 67, 56, 56) in
  let s2 = wr4(s1, 2004, 68, 73, 83, 75) in
  let s3 = wr_u32le(s2, 2028, 1024) in
  let s4 = wr_u32le(s3, 2032, 688) in
  let s5 = wr_u32le(s4, 2036, 800) in
  wr_u32le(s5, 2040, 900);

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 696, s) in
  iterate(__l_copy_tpl_step, 688, s1);

fn __l_clear_t012(s:ints) -> ints =
  wr_u32le(wr_u32le(wr_u32le(s, 32, 0), 36, 0), 40, 0);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(s, 26, 16) :
  tid == 2 ? w(s, 27, 16) :
  tid == 3 ? w(s, 27, 32) :
  tid == 4 ? w(s, 27, 48) :
  tid == 5 ? w(s, 27, 64) :
  tid == 6 ? wr_u32le(__l_clear_t012(s), 28, 688) :
  tid == 9 ? w(s, 0, 7) :
  tid == 10 ? w(s, 8, 127) :
  tid == 11 ? w(s, 16, 128) :
  tid == 12 ? wr4(wr4(s, 0, 0, 0, 0, 0), 4, 0, 0, 0, 0) :
  tid == 13 ? w(s, 17, 1) :
  tid == 14 ? w(s, 21, 255) :
  tid == 15 ? w(s, 25, 1) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 26, 1) :
  tid == 17 ? w(s, 26, 32) :
  tid == 18 ? w(s, 26, 255) :
  tid == 19 ? w(s, 27, 1) :
  tid == 20 ? w(s, 27, 80) :
  tid == 21 ? w(s, 27, 255) :
  tid == 22 ? w(s, 31, 128) :
  tid == 23 ? wr4(s, 28, 255, 255, 255, 255) :
  tid == 24 ? wr_u32le(s, 28, 687) :
  tid == 25 ? wr_u32le(s, 28, 0) :
  tid == 26 ? wr_u32le(s, 28, 1025) :
  tid == 27 ? wr_u32le(s, 28, 1023) :
  tid == 28 ? w(s, 35, 128) :
  tid == 29 ? w(s, 687, 128) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr_u32le(s, 32, 687) :
  tid == 31 ? wr_u32le(s, 32, 1) :
  tid == 32 ? wr_u32le(s, 32, 1024) :
  tid == 33 ? wr_u32le(s, 36, 1025) :
  tid == 34 ? wr_u32le(s, 684, 1024) :
  tid == 35 ? wr_u32le(s, 36, 688) :
  tid == 36 ? wr_u32le(s, 40, 799) :
  tid == 37 ? wr_u32le(s, 36, 0) :
  tid == 38 ? wr_u32le(wr_u32le(s, 36, 0), 40, 688) :
  tid == 39 ? wr_u32le(s, 684, 1023) :
  tid == 40 ? wr_u32le(__l_clear_t012(s), 684, 688) :
  tid == 41 ? w(w(s, 0, 32), 16, 126) :
  tid == 43 ? wr_u32le(wr_u32le(s, 28, 2048), 684, 2047) : s;

fn __l_len(tid:int) -> int =
  tid == 6 ? 688 :
  tid == 7 ? 0 :
  tid == 8 ? 687 :
  tid == 42 ? 32 :
  tid == 43 ? 2048 : 1024;

fn __l_exp(tid:int) -> int =
  tid == 7 ? 1 : tid == 8 ? 1 : tid == 42 ? 1 :
  tid == 9 ? 2 : tid == 10 ? 2 : tid == 11 ? 2 :
  tid == 13 ? 3 : tid == 14 ? 3 : tid == 15 ? 3 :
  tid == 16 ? 4 : tid == 17 ? 4 : tid == 18 ? 4 :
  tid == 19 ? 5 : tid == 20 ? 5 : tid == 21 ? 5 :
  tid == 22 ? 6 : tid == 23 ? 6 :
  tid == 24 ? 7 : tid == 25 ? 7 : tid == 26 ? 7 : tid == 27 ? 7 :
  tid == 28 ? 8 : tid == 29 ? 8 :
  tid == 30 ? 9 : tid == 31 ? 9 : tid == 32 ? 9 : tid == 33 ? 9 : tid == 34 ? 9 :
  tid == 35 ? 10 : tid == 36 ? 10 : tid == 38 ? 10 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_d88(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1144535089);
