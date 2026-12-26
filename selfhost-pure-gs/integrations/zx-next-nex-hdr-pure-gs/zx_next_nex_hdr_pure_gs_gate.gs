// zx_next_nex_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 ZX Spectrum Next (.nex) 512-byte header validator
// Output: [0]=MAGIC(1313167412="NXT4"), [1]=OK, [2]=ERR, [3]=VAL(nbanks/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1313167412), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in
  let sh = (off & 3) << 3 in
  (g(s, wi) >> sh) & 255;
fn clear_step(s:ints, i:int, bw:int) -> ints = w(s, bw + i, 0);
fn clear_hdr(s:ints, bw:int) -> ints = iterate(clear_step, 128, s, bw);
fn bank_step(s:ints, i:int, bw:int) -> ints =
  let b = rd_b(s, bw, 18 + i) in
  let err = g(s, 16) in
  let cnt = g(s, 17) in
  err != 0 ? s :
  (b != 0 && b != 1) ? w(s, 16, 7) :
  w(s, 17, cnt + b);
fn nex_fin(s:ints, bw:int, nb:int, n:int) -> ints =
  let err = g(s, 16) in
  let pop = g(s, 17) in
  let eb = rd_b(s, bw, 130) in
  let need = 512 + (nb << 14) in
  err != 0 ? set_res(s, 0, err, 0, 0) :
  pop != nb ? set_res(s, 0, 8, 0, 0) :
  eb > 111 ? set_res(s, 0, 9, 0, 0) :
  need > n ? set_res(s, 0, 10, 0, 0) :
  set_res(s, 1, 0, nb, 0);
fn nex_val(s:ints, bw:int, n:int) -> ints =
  let m0 = rd_b(s, bw, 0) in let m1 = rd_b(s, bw, 1) in
  let m2 = rd_b(s, bw, 2) in let m3 = rd_b(s, bw, 3) in
  let v0 = rd_b(s, bw, 4) in let v1 = rd_b(s, bw, 5) in
  let v2 = rd_b(s, bw, 6) in let v3 = rd_b(s, bw, 7) in
  let ram = rd_b(s, bw, 8) in
  let nb = rd_b(s, bw, 9) in
  let brd = rd_b(s, bw, 11) in
  n < 512 ? set_res(s, 0, 1, 0, 0) :
  (m0 != 78 || m1 != 101 || m2 != 120 || m3 != 116) ? set_res(s, 0, 2, 0, 0) :
  (v0 != 86 || v1 != 49 || v2 != 46 || v3 < 49 || v3 > 51) ? set_res(s, 0, 3, 0, 0) :
  ram > 1 ? set_res(s, 0, 4, 0, 0) :
  (nb < 1 || nb > 112) ? set_res(s, 0, 5, 0, 0) :
  brd > 7 ? set_res(s, 0, 6, 0, 0) :
  nex_fin(iterate(bank_step, 112, w(w(s, 16, 0), 17, 0), bw), bw, nb, n);

fn __ld_0(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 825110870), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(nex_val(__ld_0(s), 512, 16896));
fn __ld_1(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(nex_val(__ld_1(s), 512, 16896));
fn __ld_2(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 858665302), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(nex_val(__ld_2(s), 512, 16896));
fn __ld_3(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 257), 515, -2147418304), 516, 65536);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(nex_val(__ld_3(s), 512, 16896));
fn __ld_4(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(nex_val(__ld_4(s), 512, 16896));
fn __ld_5(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 117440768), 515, -2147418304), 516, 65536);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(nex_val(__ld_5(s), 512, 16896));
fn __ld_6(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 16711936), 515, -2147418304), 516, 65536);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(nex_val(__ld_6(s), 512, 16896));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 512), 515, -2147418304), 516, 16842752);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(nex_val(__ld_7(s), 512, 33280));
fn __ld_8(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 768), 515, -2147418304), 517, 16777217), 519, 256);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(nex_val(__ld_8(s), 512, 49664));
fn __ld_9(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 1024), 515, -2147418304), 516, 16842752), 517, 257);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(nex_val(__ld_9(s), 512, 66048));
fn __ld_10(s:ints) -> ints = w(w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 2048), 515, -2147418304), 516, 16842752), 517, 16843009), 518, 257);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 8) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(nex_val(__ld_10(s), 512, 131584));
fn __ld_11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 4096), 515, -2147418304), 516, 16842752), 517, 16843009), 518, 16843009), 519, 16843009), 520, 257);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(nex_val(__ld_11(s), 512, 262656));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 8192), 515, -2147418304), 516, 16842752), 517, 16843009), 518, 16843009), 519, 16843009), 520, 16843009), 521, 16843009), 522, 16843009), 523, 16843009), 524, 257);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(nex_val(__ld_12(s), 512, 524800));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 16384), 515, -2147418304), 516, 16842752), 517, 16843009), 518, 16843009), 519, 16843009), 520, 16843009), 521, 16843009), 522, 16843009), 523, 16843009), 524, 16843009), 525, 16843009), 526, 16843009), 527, 16843009), 528, 16843009), 529, 16843009), 530, 16843009), 531, 16843009), 532, 257);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 64) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(nex_val(__ld_13(s), 512, 1049088));
fn __ld_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 28672), 515, -2147418304), 516, 16842752), 517, 16843009), 518, 16843009), 519, 16843009), 520, 16843009), 521, 16843009), 522, 16843009), 523, 16843009), 524, 16843009), 525, 16843009), 526, 16843009), 527, 16843009), 528, 16843009), 529, 16843009), 530, 16843009), 531, 16843009), 532, 16843009), 533, 16843009), 534, 16843009), 535, 16843009), 536, 16843009), 537, 16843009), 538, 16843009), 539, 16843009), 540, 16843009), 541, 16843009), 542, 16843009), 543, 16843009), 544, 257);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 112) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(nex_val(__ld_14(s), 512, 1835520));
fn __ld_15(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 544, 7274752);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(nex_val(__ld_15(s), 512, 16896));
fn __ld_16(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 517, 16777216);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(nex_val(__ld_16(s), 512, 16896));
fn __ld_17(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536), 544, 3276800);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(nex_val(__ld_17(s), 512, 16896));
fn __ld_18(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 512), 515, -2147418304), 516, 65536), 519, 1);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(nex_val(__ld_18(s), 512, 34304));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 858665302), 514, 83887105), 515, -2147418304), 516, 65536), 517, 65537), 518, 1);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(nex_val(__ld_19(s), 512, 66048));
fn __ld_20(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(nex_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(nex_val(__ld_21(s), 512, 511));
fn __ld_22(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(nex_val(__ld_22(s), 512, -1));
fn __ld_23(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047342), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(nex_val(__ld_23(s), 512, 16896));
fn __ld_24(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1417176398), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(nex_val(__ld_24(s), 512, 16896));
fn __ld_25(s:ints) -> ints = w(w(w(w(clear_hdr(s, 512), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(nex_val(__ld_25(s), 512, 16896));
fn __ld_26(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 808333654), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(nex_val(__ld_26(s), 512, 16896));
fn __ld_27(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 875442518), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(nex_val(__ld_27(s), 512, 16896));
fn __ld_28(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888342), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(nex_val(__ld_28(s), 512, 16896));
fn __ld_29(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 258), 515, -2147418304), 516, 65536);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(nex_val(__ld_29(s), 512, 16896));
fn __ld_30(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 511), 515, -2147418304), 516, 65536);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(nex_val(__ld_30(s), 512, 16896));
fn __ld_31(s:ints) -> ints = w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 515, -2147418304);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(nex_val(__ld_31(s), 512, 512));
fn __ld_32(s:ints) -> ints = w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 28928), 515, -2147418304);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(nex_val(__ld_32(s), 512, 1851904));
fn __ld_33(s:ints) -> ints = w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 65280), 515, -2147418304);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(nex_val(__ld_33(s), 512, 4178432));
fn __ld_34(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 134217984), 515, -2147418304), 516, 65536);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(nex_val(__ld_34(s), 512, 16896));
fn __ld_35(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, -16776960), 515, -2147418304), 516, 65536);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(nex_val(__ld_35(s), 512, 16896));
fn __ld_36(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 131072);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(nex_val(__ld_36(s), 512, 16896));
fn __ld_37(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536), 544, 65280);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(nex_val(__ld_37(s), 512, 16896));
fn __ld_38(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 16842752);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(nex_val(__ld_38(s), 512, 16896));
fn __ld_39(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 512), 515, -2147418304), 516, 65536);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(nex_val(__ld_39(s), 512, 33280));
fn __ld_40(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536), 544, 7340032);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(nex_val(__ld_40(s), 512, 16896));
fn __ld_41(s:ints) -> ints = w(w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536), 544, 16711680);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(nex_val(__ld_41(s), 512, 16896));
fn __ld_42(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 256), 515, -2147418304), 516, 65536);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(nex_val(__ld_42(s), 512, 16895));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(clear_hdr(s, 512), 512, 1954047310), 513, 841888086), 514, 512), 515, -2147418304), 516, 16842752);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(nex_val(__ld_43(s), 512, 16896));
fn __st_fin(s:ints) -> ints = let pc = g(s,12) in let tc = g(s,13) in let ok = pc == tc ? 1 : 0 in set_res(s, ok, ok == 1 ? 0 : 99, pc, tc);
fn run_selftest(s:ints) -> ints = __st_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : nex_val(s, 64, g(s, 1));
