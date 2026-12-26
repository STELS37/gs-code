// Autonomous deterministic Pure-GS zero-libc Nintendo Wii .wad 32-byte header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..31]      : active 32-byte Wii .wad installer header (big-endian)
//   s[1000]       : parser error code (0=OK)
//   s[2000..2031] : valid 32-byte "Is" .wad header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x57414431)
//
// Error codes:
//   0=OK, 1=trunc<32, 2=bad header_size (!=0x20), 3=bad wad_type (not Is/ib/Bk),
//   4=bad wad_version (!=0), 5=cert_chain_size<1, 6=nonzero reserved,
//   7=bad tik_size (<676, or non-0 in Bk), 8=tmd_size<484, 9=data_size<1,
//   10=bit-31 overflow, 11=64B-aligned section sum exceeds buf_len

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16be(s:ints, o:int) -> int = r(s, o) * 256 + r(s, o + 1);
fn r_u32be(s:ints, o:int) -> int =
  r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_b31_bad(s:ints, off:int) -> int =
  let hi = r(s, off) in
  (hi < 0 || hi >= 128) ? 1 : 0;

fn __l_chk_b31(s:ints) -> ints =
  let bad = (__l_b31_bad(s, 0) == 1 || __l_b31_bad(s, 8) == 1 || __l_b31_bad(s, 12) == 1 ||
             __l_b31_bad(s, 16) == 1 || __l_b31_bad(s, 20) == 1 || __l_b31_bad(s, 24) == 1 ||
             __l_b31_bad(s, 28) == 1) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 10 : 0);

fn __l_align64(x:int) -> int =
  x == 0 ? 0 : ((x + 63) / 64) * 64;

fn __l_sub_sec(rem:int, sz:int) -> int =
  (rem < 0 || sz < 0 || sz >= 1073741824) ? -1 :
  let a = __l_align64(sz) in
  rem < a ? -1 : rem - a;

fn __l_chk_hdr(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 32 ? 1 : 0) in
  let s1 = __l_chk_b31(s0) in
  let hsz = r_u32be(s1, 0) in
  let wt = r_u16be(s1, 4) in
  let wv = r_u16be(s1, 6) in
  let wt_ok = (wt == 18803 || wt == 26978 || wt == 17003) ? 1 : 0 in
  let s2 = __l_set_err(s1, hsz != 32 ? 2 : 0) in
  let s3 = __l_set_err(s2, wt_ok == 0 ? 3 : 0) in
  __l_set_err(s3, wv != 0 ? 4 : 0);

fn __l_chk_sizes(s:ints, buf_len:int, cs:int) -> ints =
  let wt = r_u16be(s, 4) in
  let cert = r_u32be(s, 8) in
  let rsv = r_u32be(s, 12) in
  let tik = r_u32be(s, 16) in
  let tmd = r_u32be(s, 20) in
  let data = r_u32be(s, 24) in
  let ftr = r_u32be(s, 28) in
  let tik_bad = (wt == 17003 ? (tik != 0 && tik < 676) : tik < 676) ? 1 : 0 in
  let s1 = __l_set_err(s, cert < 1 ? 5 : 0) in
  let s2 = __l_set_err(s1, rsv != 0 ? 6 : 0) in
  let s3 = __l_set_err(s2, tik_bad == 1 ? 7 : 0) in
  let s4 = __l_set_err(s3, tmd < 484 ? 8 : 0) in
  let s5 = __l_set_err(s4, data < 1 ? 9 : 0) in
  let rem0 = buf_len - 64 in
  let rem1 = __l_sub_sec(rem0, cert) in
  let rem2 = __l_sub_sec(rem1, tik) in
  let rem3 = __l_sub_sec(rem2, tmd) in
  let rem4 = __l_sub_sec(rem3, data) in
  let rem5 = __l_sub_sec(rem4, ftr) in
  __l_set_err(s5, (cs == 1 && rem5 < 0) ? 11 : 0);

fn verify_wad(s:ints, buf_len:int, cs:int) -> ints =
  let s0 = __l_chk_hdr(s, buf_len) in
  __l_chk_sizes(s0, buf_len, cs);

fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 32, s);

fn init_tpl(s:ints) -> ints =
  let s0 = wr4(s, 2000, 0, 0, 0, 32) in
  let s1 = wr4(s0, 2004, 73, 115, 0, 0) in
  let s2 = wr4(s1, 2008, 0, 0, 10, 0) in
  let s3 = wr4(s2, 2012, 0, 0, 0, 0) in
  let s4 = wr4(s3, 2016, 0, 0, 2, 164) in
  let s5 = wr4(s4, 2020, 0, 0, 2, 8) in
  let s6 = wr4(s5, 2024, 0, 0, 16, 0) in
  wr4(s6, 2028, 0, 0, 0, 0);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(w(w(s, 4, 105), 5, 98), 31, 64) :
  tid == 2 ? wr4(w(w(s, 4, 66), 5, 107), 16, 0, 0, 0, 0) :
  tid == 3 ? w(w(s, 4, 66), 5, 107) :
  tid == 7 ? w(s, 3, 31) :
  tid == 8 ? w(s, 3, 64) :
  tid == 9 ? w(s, 3, 0) :
  tid == 10 ? w(w(s, 4, 88), 5, 88) :
  tid == 11 ? w(w(s, 4, 105), 5, 83) :
  tid == 12 ? w(s, 7, 1) :
  tid == 13 ? w(s, 6, 1) :
  tid == 14 ? w(s, 15, 1) :
  tid == 15 ? w(s, 13, 1) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? wr4(s, 8, 0, 0, 0, 0) :
  tid == 17 ? wr4(s, 8, 0, 0, 0, 1) :
  tid == 18 ? w(s, 8, 128) :
  tid == 19 ? wr4(s, 16, 0, 0, 0, 0) :
  tid == 20 ? wr4(s, 16, 0, 0, 2, 163) :
  tid == 21 ? wr4(s, 16, 0, 0, 2, 164) :
  tid == 22 ? wr4(w(w(s, 4, 66), 5, 107), 16, 0, 0, 2, 163) :
  tid == 23 ? w(s, 16, 128) :
  tid == 24 ? wr4(s, 20, 0, 0, 0, 0) :
  tid == 25 ? wr4(s, 20, 0, 0, 1, 227) :
  tid == 26 ? wr4(s, 20, 0, 0, 1, 228) :
  tid == 27 ? w(s, 20, 128) :
  tid == 28 ? wr4(s, 24, 0, 0, 0, 0) :
  tid == 29 ? w(s, 24, 128) :
  s;

fn __l_min_wad(s:ints) -> ints =
  let s1 = wr4(s, 8, 0, 0, 0, 1) in
  let s2 = wr4(s1, 20, 0, 0, 1, 228) in
  wr4(s2, 24, 0, 0, 0, 1);

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 28, 128) :
  tid == 31 ? w(s, 0, 128) :
  tid == 32 ? w(s, 12, 128) :
  tid == 36 ? w(s, 31, 1) :
  tid == 37 ? w(s, 31, 1) :
  tid == 38 ? wr4(w(w(s, 4, 66), 5, 107), 16, 0, 0, 0, 0) :
  tid == 39 ? wr4(w(w(s, 4, 66), 5, 107), 16, 0, 0, 0, 0) :
  tid == 40 ? wr4(s, 24, 64, 0, 0, 0) :
  tid == 41 ? __l_min_wad(s) :
  tid == 42 ? __l_min_wad(s) :
  s;

fn __l_len(tid:int) -> int =
  tid == 4 ? 31 :
  tid == 5 ? 16 :
  tid == 6 ? 0 :
  tid == 33 ? 8000 :
  tid == 34 ? 7999 :
  tid == 35 ? 8001 :
  tid == 36 ? 8064 :
  tid == 37 ? 8063 :
  tid == 38 ? 7296 :
  tid == 39 ? 7295 :
  tid == 40 ? 100000 :
  tid == 41 ? 1408 :
  tid == 42 ? 1407 :
  32;

fn __l_cs(tid:int) -> int = tid >= 33 ? 1 : 0;

fn __l_exp(tid:int) -> int =
  tid >= 4 && tid <= 6 ? 1 :
  tid >= 7 && tid <= 9 ? 2 :
  tid == 10 || tid == 11 ? 3 :
  tid == 12 || tid == 13 ? 4 :
  tid == 14 || tid == 15 ? 6 :
  tid == 16 ? 5 :
  tid == 18 || tid == 23 || tid == 27 || tid == 29 || tid == 30 || tid == 31 || tid == 32 ? 10 :
  tid == 19 || tid == 20 || tid == 22 ? 7 :
  tid == 24 || tid == 25 ? 8 :
  tid == 28 ? 9 :
  tid == 34 || tid == 37 || tid == 39 || tid == 40 || tid == 42 || tid == 43 ? 11 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_wad(s4, __l_len(tid), __l_cs(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1463895089);
