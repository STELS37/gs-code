// philips_cdi_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Philips CD-i Green Book sector & label validator
// Output: [0]=MAGIC(1128548681="CDI1"), [1]=OK, [2]=ERR, [3]=VAL(form/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1128548681), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in let sh = (off & 3) << 3 in (g(s, wi) >> sh) & 255;
fn sync_step(s:ints, i:int, bw:int) -> ints =
  let b = rd_b(s, bw, i) in
  let exp = (i == 0 || i == 11) ? 0 : 255 in
  let err = g(s, 16) in
  err != 0 ? s : b != exp ? w(s, 16, 2) : s;
fn bad_bcd(b:int, max_v:int) -> int =
  let hi = b >> 4 in let lo = b & 15 in
  let val = hi * 10 + lo in
  (hi > 9 || lo > 9 || val > max_v) ? 1 : 0;
fn cdi_check_body(s:ints, bw:int) -> ints =
  let m = rd_b(s, bw, 12) in let sc = rd_b(s, bw, 13) in let fc = rd_b(s, bw, 14) in
  let mode = rd_b(s, bw, 15) in
  let s0 = rd_b(s, bw, 16) in let s1 = rd_b(s, bw, 17) in
  let s2 = rd_b(s, bw, 18) in let s3 = rd_b(s, bw, 19) in
  let t0 = rd_b(s, bw, 20) in let t1 = rd_b(s, bw, 21) in
  let t2 = rd_b(s, bw, 22) in let t3 = rd_b(s, bw, 23) in
  let vid = (s2 & 2) != 0 ? 1 : 0 in
  let aud = (s2 & 4) != 0 ? 1 : 0 in
  let dat = (s2 & 8) != 0 ? 1 : 0 in
  let id0 = rd_b(s, bw, 24) in let id1 = rd_b(s, bw, 25) in
  let id2 = rd_b(s, bw, 26) in let id3 = rd_b(s, bw, 27) in
  let form = (s2 & 32) != 0 ? 2 : 1 in
  g(s, 16) != 0 ? set_res(s, 0, g(s, 16), 0, 0) :
  (bad_bcd(m, 99) == 1 || bad_bcd(sc, 59) == 1 || bad_bcd(fc, 74) == 1) ? set_res(s, 0, 3, 0, 0) :
  mode != 2 ? set_res(s, 0, 4, 0, 0) :
  (s0 != t0 || s1 != t1 || s2 != t2 || s3 != t3) ? set_res(s, 0, 5, 0, 0) :
  (vid + aud + dat) > 1 ? set_res(s, 0, 6, 0, 0) :
  (id0 != 67 || id1 != 68 || id2 != 45 || id3 != 73) ? set_res(s, 0, 7, 0, 0) :
  set_res(s, 1, 0, form, 0);
fn cdi_val(s:ints, bw:int, n:int) -> ints =
  (n < 32 || n > 2352) ? set_res(s, 0, 1, 0, 0) :
  cdi_check_body(iterate(sync_step, 12, w(s, 16, 0), bw), bw);

fn __ld_0(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(cdi_val(__ld_0(s), 512, 32));
fn __ld_1(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 2621441), 517, 2621441), 518, 1227703363), 519, 0);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(cdi_val(__ld_1(s), 512, 32));
fn __ld_2(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 131073), 517, 131073), 518, 1227703363), 519, 0);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(cdi_val(__ld_2(s), 512, 32));
fn __ld_3(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 2228225), 517, 2228225), 518, 1227703363), 519, 0);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(cdi_val(__ld_3(s), 512, 32));
fn __ld_4(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 262145), 517, 262145), 518, 1227703363), 519, 0);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(cdi_val(__ld_4(s), 512, 32));
fn __ld_5(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 2359297), 517, 2359297), 518, 1227703363), 519, 0);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(cdi_val(__ld_5(s), 512, 32));
fn __ld_6(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 1), 517, 1), 518, 1227703363), 519, 0);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(cdi_val(__ld_6(s), 512, 32));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 2097153), 517, 2097153), 518, 1227703363), 519, 0);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(cdi_val(__ld_7(s), 512, 32));
fn __ld_8(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 8978433), 517, 8978433), 518, 1227703363), 519, 0);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(cdi_val(__ld_8(s), 512, 32));
fn __ld_9(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 300417025), 517, 300417025), 518, 1227703363), 519, 0);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(cdi_val(__ld_9(s), 512, 32));
fn __ld_10(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554432), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(cdi_val(__ld_10(s), 512, 32));
fn __ld_11(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 41179545), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(cdi_val(__ld_11(s), 512, 32));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 39203858), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(cdi_val(__ld_12(s), 512, 32));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 41156724), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(cdi_val(__ld_13(s), 512, 32));
fn __ld_14(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33577217), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(cdi_val(__ld_14(s), 512, 32));
fn __ld_15(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, -16244737), 517, -16244737), 518, 1227703363), 519, 0);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(cdi_val(__ld_15(s), 512, 32));
fn __ld_16(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 254017536), 517, 254017536), 518, 1227703363), 519, 0);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(cdi_val(__ld_16(s), 512, 32));
fn __ld_17(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(cdi_val(__ld_17(s), 512, 2352));
fn __ld_18(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 2622210), 517, 2622210), 518, 1227703363), 519, 0);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(cdi_val(__ld_18(s), 512, 2352));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 36709712), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(cdi_val(__ld_19(s), 512, 64));
fn __ld_20(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(cdi_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(cdi_val(__ld_21(s), 512, 31));
fn __ld_22(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(cdi_val(__ld_22(s), 512, 2353));
fn __ld_23(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -255), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(cdi_val(__ld_23(s), 512, 32));
fn __ld_24(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16711679), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(cdi_val(__ld_24(s), 512, 32));
fn __ld_25(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 33554431), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(cdi_val(__ld_25(s), 512, 32));
fn __ld_26(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, 0), 513, 0), 514, 0), 515, 33554944), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(cdi_val(__ld_26(s), 512, 32));
fn __ld_27(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554954), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(cdi_val(__ld_27(s), 512, 32));
fn __ld_28(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33555104), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(cdi_val(__ld_28(s), 512, 32));
fn __ld_29(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33579008), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(cdi_val(__ld_29(s), 512, 32));
fn __ld_30(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33562368), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(cdi_val(__ld_30(s), 512, 32));
fn __ld_31(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 41222656), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(cdi_val(__ld_31(s), 512, 32));
fn __ld_32(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 41943552), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(cdi_val(__ld_32(s), 512, 32));
fn __ld_33(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 34275840), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(cdi_val(__ld_33(s), 512, 32));
fn __ld_34(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 512), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(cdi_val(__ld_34(s), 512, 32));
fn __ld_35(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 16777728), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(cdi_val(__ld_35(s), 512, 32));
fn __ld_36(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 50332160), 516, 524289), 517, 524289), 518, 1227703363), 519, 0);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(cdi_val(__ld_36(s), 512, 32));
fn __ld_37(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524290), 518, 1227703363), 519, 0);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(cdi_val(__ld_37(s), 512, 32));
fn __ld_38(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 2621441), 518, 1227703363), 519, 0);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(cdi_val(__ld_38(s), 512, 32));
fn __ld_39(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 17301505), 518, 1227703363), 519, 0);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(cdi_val(__ld_39(s), 512, 32));
fn __ld_40(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 393217), 517, 393217), 518, 1227703363), 519, 0);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(cdi_val(__ld_40(s), 512, 32));
fn __ld_41(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 917505), 517, 917505), 518, 1227703363), 519, 0);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(cdi_val(__ld_41(s), 512, 32));
fn __ld_42(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 1764582499), 519, 0);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(cdi_val(__ld_42(s), 512, 32));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, -256), 513, -1), 514, 16777215), 515, 33554944), 516, 524289), 517, 524289), 518, 825246787), 519, 0);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(cdi_val(__ld_43(s), 512, 32));
fn __st_fin(s:ints) -> ints = let pc = g(s,12) in let tc = g(s,13) in let ok = pc == tc ? 1 : 0 in set_res(s, ok, ok == 1 ? 0 : 99, pc, tc);
fn run_selftest(s:ints) -> ints = __st_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : cdi_val(s, 64, g(s, 1));
