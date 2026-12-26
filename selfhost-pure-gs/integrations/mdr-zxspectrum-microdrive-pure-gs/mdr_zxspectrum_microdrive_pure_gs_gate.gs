// Autonomous deterministic Pure-GS zero-libc ZX Spectrum Interface 1 Microdrive (.mdr)
// 543-byte sector record & header/descriptor/data mod-255 checksum validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..542]     : active 543-byte .mdr sector buffer (0..255 per cell)
//   s[1000]       : parser error code (0=OK)
//   s[1001]       : checksum accumulator
//   s[2000..2542] : valid 543-byte .mdr sector template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x4D445231)
//
// Error codes:
//   0=OK, 1=trunc<543, 2=bad size mod 543 or bad write_protect byte,
//   3=bad hdflag (bit0!=1), 4=bad hdnumb (not 1..254), 5=nonzero unused header bytes,
//   6=bad cartridge name (non-printable ASCII), 7=bad hdchk (mod 255),
//   8=bad reclen (>512), 9=bad filename (non-printable ASCII),
//   10=bad deschk (mod 255), 11=bad datachk (mod 255)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn mod255(x:int) -> int = x - (x / 255) * 255;

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_sum_hd_step(s:ints, i:int) -> ints =
  w(s, 1001, r(s, 1001) + r(s, i));

fn __l_sum_des_step(s:ints, i:int) -> ints =
  w(s, 1001, r(s, 1001) + r(s, 15 + i));

fn __l_sum_data_step(s:ints, i:int) -> ints =
  w(s, 1001, r(s, 1001) + r(s, 30 + i));

fn __l_recalc_hdchk(s:ints) -> ints =
  let s0 = w(s, 1001, 0) in
  let s1 = iterate(__l_sum_hd_step, 14, s0) in
  w(s1, 14, mod255(r(s1, 1001)));

fn __l_recalc_deschk(s:ints) -> ints =
  let s0 = w(s, 1001, 0) in
  let s1 = iterate(__l_sum_des_step, 14, s0) in
  w(s1, 29, mod255(r(s1, 1001)));

fn __l_recalc_datachk(s:ints) -> ints =
  let s0 = w(s, 1001, 0) in
  let s1 = iterate(__l_sum_data_step, 512, s0) in
  w(s1, 542, mod255(r(s1, 1001)));

fn __l_chk_len(s:ints, buf_len:int, wp:int) -> ints =
  let s0 = w(s, 1000, buf_len < 543 ? 1 : 0) in
  let rem = buf_len - (buf_len / 543) * 543 in
  let bad_mod = (rem != 0 && rem != 1) ? 1 : 0 in
  let bad_wp = (rem == 1 && (wp < 0 || wp > 1)) ? 1 : 0 in
  __l_set_err(s0, (bad_mod == 1 || bad_wp == 1) ? 2 : 0);

fn __l_chk_hd_fixed(s:ints) -> ints =
  let s1 = __l_set_err(s, (r(s, 0) & 1) != 1 ? 3 : 0) in
  let hn = r(s1, 1) in
  let s2 = __l_set_err(s1, (hn < 1 || hn > 254) ? 4 : 0) in
  __l_set_err(s2, (r(s2, 2) != 0 || r(s2, 3) != 0) ? 5 : 0);

fn __l_chk_cname_step(s:ints, i:int) -> ints =
  let b = r(s, 4 + i) in
  let bad = (b < 32 || b > 126) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 6 : 0);

fn __l_chk_hdchk(s:ints) -> ints =
  let s0 = w(s, 1001, 0) in
  let s1 = iterate(__l_sum_hd_step, 14, s0) in
  let exp = mod255(r(s1, 1001)) in
  __l_set_err(s1, r(s1, 14) != exp ? 7 : 0);

fn __l_chk_reclen(s:ints) -> ints =
  let rl = r(s, 17) + r(s, 18) * 256 in
  __l_set_err(s, rl > 512 ? 8 : 0);

fn __l_chk_fname_step(s:ints, i:int) -> ints =
  let b = r(s, 19 + i) in
  let bad = (b < 32 || b > 126) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 9 : 0);

fn __l_chk_deschk(s:ints) -> ints =
  let s0 = w(s, 1001, 0) in
  let s1 = iterate(__l_sum_des_step, 14, s0) in
  let exp = mod255(r(s1, 1001)) in
  __l_set_err(s1, r(s1, 29) != exp ? 10 : 0);

fn __l_chk_datachk(s:ints) -> ints =
  let s0 = w(s, 1001, 0) in
  let s1 = iterate(__l_sum_data_step, 512, s0) in
  let exp = mod255(r(s1, 1001)) in
  __l_set_err(s1, r(s1, 542) != exp ? 11 : 0);

fn verify_mdr(s:ints, buf_len:int, wp:int) -> ints =
  let s0 = __l_chk_len(s, buf_len, wp) in
  let s1 = __l_chk_hd_fixed(s0) in
  let s2 = iterate(__l_chk_cname_step, 10, s1) in
  let s3 = __l_chk_hdchk(s2) in
  let s4 = __l_chk_reclen(s3) in
  let s5 = iterate(__l_chk_fname_step, 10, s4) in
  let s6 = __l_chk_deschk(s5) in
  __l_chk_datachk(s6);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_fill_cname(s:ints, i:int) -> ints = w(s, 4 + i, 65 + i);
fn __l_fill_fname(s:ints, i:int) -> ints = w(s, 19 + i, 70 + i);
fn __l_fill_data(s:ints, i:int) -> ints = w(s, 30 + i, i & 255);
fn __l_save_tpl(s:ints, i:int) -> ints = w(s, 2000 + i, r(s, i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 543, s);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 543, s) in
  let s1 = w(w(s0, 0, 1), 1, 1) in
  let s2 = iterate(__l_fill_cname, 10, s1) in
  let s3 = w(w(w(s2, 15, 4), 16, 0), 17, 128) in
  let s4 = iterate(__l_fill_fname, 10, s3) in
  let s5 = iterate(__l_fill_data, 512, s4) in
  let s6 = __l_recalc_hdchk(s5) in
  let s7 = __l_recalc_deschk(s6) in
  let s8 = __l_recalc_datachk(s7) in
  iterate(__l_save_tpl, 543, s8);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 10 ? w(s, 0, 0) :
  tid == 11 ? w(s, 0, 254) :
  tid == 12 ? w(s, 1, 0) :
  tid == 13 ? w(s, 1, 255) :
  tid == 14 ? w(s, 2, 1) :
  tid == 15 ? w(s, 3, 1) :
  tid == 16 ? w(s, 4, 31) :
  tid == 17 ? w(s, 13, 127) :
  tid == 18 ? w(s, 8, 0) :
  tid == 19 ? __l_recalc_hdchk(w(s, 4, 32)) :
  tid == 20 ? __l_recalc_hdchk(w(s, 13, 126)) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 21 ? w(s, 14, mod255(r(s, 14) + 1)) :
  tid == 22 ? w(s, 14, 255) :
  tid == 23 ? __l_recalc_deschk(w(w(s, 17, 0), 18, 0)) :
  tid == 24 ? __l_recalc_deschk(w(w(s, 17, 0), 18, 2)) :
  tid == 25 ? w(w(s, 17, 1), 18, 2) :
  tid == 26 ? w(w(s, 17, 0), 18, 4) :
  tid == 27 ? w(s, 19, 10) :
  tid == 28 ? w(s, 28, 128) :
  tid == 29 ? __l_recalc_deschk(w(s, 19, 32)) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 29, mod255(r(s, 29) + 1)) :
  tid == 31 ? w(s, 29, 255) :
  tid == 32 ? w(s, 542, mod255(r(s, 542) + 1)) :
  tid == 33 ? w(s, 542, 255) :
  tid == 34 ? w(s, 30, r(s, 30) ^ 1) :
  tid == 35 ? w(s, 541, r(s, 541) ^ 1) :
  tid == 36 ? __l_recalc_datachk(w(s, 256, r(s, 256) ^ 42)) :
  tid == 37 ? __l_recalc_hdchk(w(s, 0, 255)) :
  tid == 38 ? __l_recalc_hdchk(w(s, 1, 1)) :
  tid == 39 ? __l_recalc_hdchk(w(s, 1, 254)) :
  tid == 40 ? __l_recalc_deschk(w(w(s, 15, 6), 16, 3)) :
  tid == 41 ? __l_recalc_deschk(w(w(s, 17, 255), 18, 0)) :
  s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 544 :
  tid == 2 ? 544 :
  tid == 3 ? 1086 :
  tid == 4 ? 1087 :
  tid == 5 ? 542 :
  tid == 6 ? 0 :
  tid == 7 ? 545 :
  tid == 8 ? 1000 :
  tid == 9 ? 544 :
  tid == 42 ? 137922 :
  tid == 43 ? 1089 :
  543;

fn __l_wp(tid:int) -> int =
  tid == 2 ? 1 :
  tid == 4 ? 1 :
  tid == 9 ? 2 :
  0;

fn __l_exp(tid:int) -> int =
  tid == 5 ? 1 : tid == 6 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 : tid == 9 ? 2 :
  tid == 10 ? 3 : tid == 11 ? 3 :
  tid == 12 ? 4 : tid == 13 ? 4 :
  tid == 14 ? 5 : tid == 15 ? 5 :
  tid == 16 ? 6 : tid == 17 ? 6 : tid == 18 ? 6 :
  tid == 21 ? 7 : tid == 22 ? 7 :
  tid == 25 ? 8 : tid == 26 ? 8 :
  tid == 27 ? 9 : tid == 28 ? 9 :
  tid == 30 ? 10 : tid == 31 ? 10 :
  tid == 32 ? 11 : tid == 33 ? 11 : tid == 34 ? 11 : tid == 35 ? 11 :
  tid == 43 ? 2 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_mdr(s4, __l_len(tid), __l_wp(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1296323121);
