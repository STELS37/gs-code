// Autonomous deterministic Pure-GS zero-libc DSMI/DMP AMF header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..999]     : active input byte buffer (0..255 per cell)
//   s[1000..1007] : parser state (1000:err, 1001:len, 1002:nc, 1003:no, 1004:nt, 1005:ord_off)
//   s[2000..2068] : valid 69-byte AMF v14 template (43B hdr + 4B remap + 4B orders + 2B trk_sz + 16B data)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x414D4631)
//
// Error codes:
//   0=OK, 1=trunc<43, 2=bad magic!="AMF", 3=bad version not 10..14,
//   4=non-printable song title, 5=num_samples not 1..64, 6=num_orders not 1..128,
//   7=num_tracks not 1..256, 8=num_channels not 1..32, 9=v>=13 bpm<32,
//   10=v>=13 speed not 1..31, 11=table trunc, 12=bad channel_remap,
//   13=order track_idx>num_tracks, 14=bad track_size (0 or OOB)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16le(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;

fn __l_title_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let b = r(s, 4 + i) in
  let bad = (b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  w(s, 1000, (err0 == 0 && bad == 1) ? 4 : err0);

fn __l_remap_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let nc = r(s, 1002) in
  let b = r(s, 43 + i) in
  let active = (err0 == 0 && i < nc) ? 1 : 0 in
  let bad = (b > 31 && b != 255) ? 1 : 0 in
  w(s, 1000, (active == 1 && bad == 1) ? 12 : err0);

fn __l_ord_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let no = r(s, 1003) in
  let nt = r(s, 1004) in
  let oo = r(s, 1005) in
  let active = (err0 == 0 && i < no) ? 1 : 0 in
  let idx = active == 1 ? r_u16le(s, oo + i * 2) : 0 in
  w(s, 1000, (active == 1 && idx > nt) ? 13 : err0);

fn __l_hdr_err(s:ints, n:int) -> int =
  n < 43 ? 1 :
  (r(s, 0) != 65 || r(s, 1) != 77 || r(s, 2) != 70) ? 2 :
  (r(s, 3) < 10 || r(s, 3) > 14) ? 3 :
  (r(s, 36) < 1 || r(s, 36) > 64) ? 5 :
  (r(s, 37) < 1 || r(s, 37) > 128) ? 6 :
  (r_u16le(s, 38) < 1 || r_u16le(s, 38) > 256) ? 7 :
  (r(s, 40) < 1 || r(s, 40) > 32) ? 8 :
  (r(s, 3) >= 13 && r(s, 41) < 32) ? 9 :
  (r(s, 3) >= 13 && (r(s, 42) < 1 || r(s, 42) > 31)) ? 10 :
  (43 + r(s, 40) + r(s, 37) * 2 + 2 > n) ? 11 : 0;

fn __l_ts_err(s:ints, n:int, oo:int, no:int) -> int =
  let ts_off = oo + no * 2 in
  let ts = r_u16le(s, ts_off) in
  (ts == 0 || ts_off + 2 + ts > n) ? 14 : 0;

fn __l_save_state(s:ints, he:int, n:int) -> ints =
  let nc = he == 0 ? r(s, 40) : 0 in
  let no = he == 0 ? r(s, 37) : 0 in
  let nt = he == 0 ? r_u16le(s, 38) : 0 in
  w(w(w(w(w(w(s, 1000, he), 1001, n), 1002, nc), 1003, no), 1004, nt), 1005, 43 + nc);

fn __l_run_checks(s:ints, n:int) -> ints =
  let s1 = iterate(__l_title_step, 32, s) in
  let s2 = iterate(__l_remap_step, 32, s1) in
  let s3 = iterate(__l_ord_step, 128, s2) in
  let e0 = r(s3, 1000) in
  let oo = r(s3, 1005) in
  let no = r(s3, 1003) in
  let te = e0 == 0 ? __l_ts_err(s3, n, oo, no) : e0 in
  w(s3, 1000, te);

fn verify_amf(s:ints, n:int) -> ints =
  let he = __l_hdr_err(s, n) in
  let s1 = __l_save_state(s, he, n) in
  __l_run_checks(s1, n);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn __l_init_tpl_a(s:ints) -> ints =
  // magic "AMF", version 14, title "Test Song" (rest NUL)
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2000, 65), 2001, 77), 2002, 70), 2003, 14),
    2004, 84), 2005, 101), 2006, 115), 2007, 116),
    2008, 32), 2009, 83), 2010, 111), 2011, 110), 2012, 103);

fn __l_init_tpl_b(s:ints) -> ints =
  // ns=4, no=2, nt=4 (LE16), nc=4, bpm=125, speed=6
  w(w(w(w(w(w(w(w(s,
    2036, 4), 2037, 2), 2038, 4), 2039, 0),
    2040, 4), 2041, 125), 2042, 6), 2043, 0);

fn __l_init_tpl_c(s:ints) -> ints =
  // remap [0,1,2,3], orders [1,2], track_size=16 (LE16)
  w(w(w(w(w(w(w(w(w(s,
    2044, 1), 2045, 2), 2046, 3),
    2047, 1), 2048, 0), 2049, 2), 2050, 0),
    2051, 16), 2052, 0);

fn init_tpl(s:ints) -> ints = __l_init_tpl_c(__l_init_tpl_b(__l_init_tpl_a(s)));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 128, s) in
  iterate(__l_copy_tpl_step, 69, s1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(w(w(s, 3, 10), 41, 0), 42, 0) :
  tid == 2 ? w(s, 3, 11) :
  tid == 3 ? w(w(w(s, 3, 12), 41, 10), 42, 99) :
  tid == 4 ? w(s, 3, 13) :
  tid == 7 ? w(s, 0, 88) :
  tid == 8 ? w(s, 1, 90) :
  tid == 9 ? w(s, 2, 71) :
  tid == 10 ? w(s, 3, 9) :
  tid == 11 ? w(s, 3, 15) :
  tid == 12 ? w(s, 3, 0) :
  tid == 13 ? w(s, 3, 255) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 4, 7) :
  tid == 17 ? w(s, 10, 127) :
  tid == 18 ? w(s, 35, 128) :
  tid == 19 ? w(s, 35, 126) :
  tid == 20 ? w(s, 36, 0) :
  tid == 21 ? w(s, 36, 65) :
  tid == 22 ? w(s, 36, 64) :
  tid == 23 ? w(s, 37, 0) :
  tid == 24 ? w(s, 37, 129) :
  tid == 25 ? w(w(s, 38, 0), 39, 0) :
  tid == 26 ? w(w(s, 38, 1), 39, 1) :
  tid == 27 ? w(s, 40, 0) :
  tid == 28 ? w(s, 40, 33) :
  tid == 29 ? w(w(s, 3, 13), 41, 31) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 41, 32) :
  tid == 31 ? w(s, 41, 255) :
  tid == 32 ? w(s, 42, 0) :
  tid == 33 ? w(s, 42, 32) :
  tid == 34 ? w(s, 42, 1) :
  tid == 35 ? w(s, 42, 31) :
  tid == 36 ? w(s, 43, 32) :
  tid == 37 ? w(s, 44, 254) :
  tid == 38 ? w(s, 45, 255) :
  tid == 39 ? w(w(s, 47, 5), 48, 0) :
  tid == 40 ? w(w(s, 47, 4), 48, 0) :
  tid == 41 ? w(w(s, 51, 0), 52, 0) :
  tid == 42 ? w(w(s, 51, 17), 52, 0) :
  tid == 43 ? w(w(w(w(s, 38, 0), 39, 1), 47, 0), 48, 1) : s;

fn __l_len(tid:int) -> int =
  tid == 5 ? 0 :
  tid == 6 ? 42 :
  tid == 14 ? 43 :
  tid == 15 ? 52 : 69;

fn __l_exp(tid:int) -> int =
  tid == 5 ? 1 : tid == 6 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 :
  tid == 10 ? 3 : tid == 11 ? 3 : tid == 12 ? 3 : tid == 13 ? 3 :
  tid == 14 ? 11 : tid == 15 ? 11 :
  tid == 16 ? 4 : tid == 17 ? 4 : tid == 18 ? 4 :
  tid == 20 ? 5 : tid == 21 ? 5 :
  tid == 23 ? 6 : tid == 24 ? 6 :
  tid == 25 ? 7 : tid == 26 ? 7 :
  tid == 27 ? 8 : tid == 28 ? 8 :
  tid == 29 ? 9 :
  tid == 32 ? 10 : tid == 33 ? 10 :
  tid == 36 ? 12 : tid == 37 ? 12 :
  tid == 39 ? 13 :
  tid == 41 ? 14 : tid == 42 ? 14 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_amf(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1095583281);
