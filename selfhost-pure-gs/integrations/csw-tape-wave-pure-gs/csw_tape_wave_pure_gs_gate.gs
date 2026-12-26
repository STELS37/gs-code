// Autonomous deterministic Pure-GS zero-libc CSW v1/v2 Compressed Square Wave header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..51]      : active CSW header buffer (32B v1 / 52B v2)
//   s[1000]       : parser error code (0=OK)
//   s[2000..2031] : valid 32-byte CSW v1 template
//   s[2100..2151] : valid 52-byte CSW v2 template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x43535731)
//
// Error codes:
//   0=OK, 1=trunc, 2=bad signature, 3=bad terminator (!=0x1A), 4=bad version,
//   5=bad sample_rate (<1000 or bit-31), 6=bad total_pulses (<1 or bit-31),
//   7=bad compression, 8=bad flags (>1), 9=nonzero v1 reserved,
//   10=OOB v2 hdr_ext_len, 11=non-printable v2 encoding app string

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16le(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;
fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_sig_b(i:int) -> int =
  i == 0 ? 67 : i == 1 ? 111 : i == 2 ? 109 : i == 3 ? 112 : i == 4 ? 114 :
  i == 5 ? 101 : i == 6 ? 115 : i == 7 ? 115 : i == 8 ? 101 : i == 9 ? 100 :
  i == 10 ? 32 : i == 11 ? 83 : i == 12 ? 113 : i == 13 ? 117 : i == 14 ? 97 :
  i == 15 ? 114 : i == 16 ? 101 : i == 17 ? 32 : i == 18 ? 87 : i == 19 ? 97 :
  i == 20 ? 118 : 101;

fn __l_sig_step(s:ints, i:int) -> ints =
  let bad = r(s, i) != __l_sig_b(i) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 2 : 0);

fn __l_chk_v1(s:ints) -> ints =
  let sr = r_u16le(s, 25) in
  let comp = r(s, 27) in
  let fl = r(s, 28) in
  let rsv = (r(s, 29) != 0 || r(s, 30) != 0 || r(s, 31) != 0) ? 1 : 0 in
  let s1 = __l_set_err(s, sr < 1000 ? 5 : 0) in
  let s2 = __l_set_err(s1, comp != 1 ? 7 : 0) in
  let s3 = __l_set_err(s2, fl > 1 ? 8 : 0) in
  __l_set_err(s3, rsv == 1 ? 9 : 0);

fn __l_app_step(s:ints, i:int) -> ints =
  let b = r(s, 36 + i) in
  let bad = (b < 32 || b > 126) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 11 : 0);

fn __l_chk_v2_fields(s:ints, buf_len:int) -> ints =
  let sr_hi = r(s, 28) in
  let sr_bad = (sr_hi < 0 || sr_hi >= 128 || r_u32le(s, 25) < 1000) ? 1 : 0 in
  let pl_hi = r(s, 32) in
  let pl_bad = (pl_hi < 0 || pl_hi >= 128 || r_u32le(s, 29) < 1) ? 1 : 0 in
  let comp = r(s, 33) in
  let fl = r(s, 34) in
  let ext = r(s, 35) in
  let s1 = __l_set_err(s, buf_len < 52 ? 1 : 0) in
  let s2 = __l_set_err(s1, sr_bad == 1 ? 5 : 0) in
  let s3 = __l_set_err(s2, pl_bad == 1 ? 6 : 0) in
  let s4 = __l_set_err(s3, (comp != 1 && comp != 2) ? 7 : 0) in
  let s5 = __l_set_err(s4, fl > 1 ? 8 : 0) in
  __l_set_err(s5, buf_len < 52 + ext ? 10 : 0);

fn __l_chk_v2(s:ints, buf_len:int) -> ints =
  let s1 = __l_chk_v2_fields(s, buf_len) in
  iterate(__l_app_step, 16, s1);

fn verify_csw(s:ints, buf_len:int) -> ints =
  let maj = r(s, 23) in
  let minv = r(s, 24) in
  let s0 = w(s, 1000, buf_len < 32 ? 1 : 0) in
  let s1 = iterate(__l_sig_step, 22, s0) in
  let s2 = __l_set_err(s1, r(s1, 22) != 26 ? 3 : 0) in
  let s3 = __l_set_err(s2, ((maj != 1 && maj != 2) || minv > 9) ? 4 : 0) in
  maj == 1 ? __l_chk_v1(s3) : maj == 2 ? __l_chk_v2(s3, buf_len) : s3;

fn __l_init_sig_v1(s:ints, i:int) -> ints = w(s, 2000 + i, __l_sig_b(i));
fn __l_init_sig_v2(s:ints, i:int) -> ints = w(s, 2100 + i, __l_sig_b(i));
fn __l_init_app_v2(s:ints, i:int) -> ints = w(s, 2136 + i, i < 8 ? 71 + i : 32);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_init_sig_v1, 22, s) in
  let s1 = wr4(s0, 2022, 26, 1, 0, 68) in
  let s2 = wr4(s1, 2026, 172, 1, 0, 0) in
  let s3 = w(w(s2, 2030, 0), 2031, 0) in
  let s4 = iterate(__l_init_sig_v2, 22, s3) in
  let s5 = wr4(s4, 2122, 26, 2, 0, 68) in
  let s6 = wr4(s5, 2126, 172, 0, 0, 232) in
  let s7 = wr4(s6, 2130, 3, 0, 0, 1) in
  let s8 = wr4(s7, 2134, 0, 0, 32, 32) in
  iterate(__l_init_app_v2, 16, s8);

fn __l_cp_v1(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_cp_v2(s:ints, i:int) -> ints = w(s, i, r(s, 2100 + i));
fn __l_load(s:ints, tid:int) -> ints =
  (tid == 2 || tid == 3 || tid == 6 || tid == 15 || tid >= 30)
    ? iterate(__l_cp_v2, 52, s)
    : iterate(__l_cp_v1, 32, s);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(w(w(w(s, 24, 9), 25, 232), 26, 3), 28, 1) :
  tid == 3 ? w(w(w(s, 33, 2), 34, 1), 35, 16) :
  tid == 7 ? w(s, 0, 88) :
  tid == 8 ? w(s, 11, 88) :
  tid == 9 ? w(s, 21, 88) :
  tid == 10 ? w(s, 22, 0) :
  tid == 11 ? w(s, 22, 13) :
  tid == 12 ? w(s, 23, 0) :
  tid == 13 ? w(s, 23, 3) :
  tid == 14 ? w(s, 24, 10) :
  tid == 15 ? w(s, 24, 10) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(w(s, 25, 0), 26, 0) :
  tid == 17 ? w(w(s, 25, 231), 26, 3) :
  tid == 18 ? w(w(s, 25, 232), 26, 3) :
  tid == 19 ? w(w(s, 25, 255), 26, 255) :
  tid == 20 ? w(s, 27, 0) :
  tid == 21 ? w(s, 27, 2) :
  tid == 22 ? w(s, 27, 3) :
  tid == 24 ? w(s, 28, 1) :
  tid == 25 ? w(s, 28, 2) :
  tid == 26 ? w(s, 28, 255) :
  tid == 27 ? w(s, 29, 1) :
  tid == 28 ? w(s, 30, 1) :
  tid == 29 ? w(s, 31, 1) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr4(s, 25, 231, 3, 0, 0) :
  tid == 31 ? w(s, 28, 128) :
  tid == 32 ? wr4(s, 29, 0, 0, 0, 0) :
  tid == 33 ? wr4(s, 29, 1, 0, 0, 0) :
  tid == 34 ? w(s, 32, 128) :
  tid == 35 ? w(s, 33, 0) :
  tid == 36 ? w(s, 33, 3) :
  tid == 37 ? w(s, 34, 2) :
  tid == 38 ? w(s, 35, 16) :
  tid == 39 ? w(s, 35, 255) :
  tid == 40 ? w(s, 35, 255) :
  tid == 41 ? w(s, 36, 10) :
  tid == 42 ? w(s, 51, 127) :
  tid == 43 ? w(s, 40, 126) :
  s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 64 :
  tid == 2 ? 52 :
  tid == 3 ? 68 :
  tid == 4 ? 31 :
  tid == 5 ? 0 :
  tid == 6 ? 51 :
  tid == 38 ? 67 :
  tid == 39 ? 306 :
  tid == 40 ? 307 :
  tid == 15 || tid >= 30 ? 52 :
  32;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 6 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 :
  tid == 10 ? 3 : tid == 11 ? 3 :
  tid == 12 ? 4 : tid == 13 ? 4 : tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 : tid == 17 ? 5 :
  tid == 20 ? 7 : tid == 21 ? 7 : tid == 22 ? 7 :
  tid == 25 ? 8 : tid == 26 ? 8 :
  tid == 27 ? 9 : tid == 28 ? 9 : tid == 29 ? 9 :
  tid == 30 ? 5 : tid == 31 ? 5 :
  tid == 32 ? 6 : tid == 34 ? 6 :
  tid == 35 ? 7 : tid == 36 ? 7 :
  tid == 37 ? 8 :
  tid == 38 ? 10 : tid == 39 ? 10 :
  tid == 41 ? 11 : tid == 42 ? 11 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load(s, tid) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_csw(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1129535281);
