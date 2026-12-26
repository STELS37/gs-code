// sega_gg_sms_tmr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Sega Master System / Game Gear TMR SEGA header validator
// Output: [0]=MAGIC(1414353491="TMRS"), [1]=OK, [2]=ERR, [3]=VAL(region/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1414353491), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in
  let sh = (off & 3) << 3 in
  (g(s, wi) >> sh) & 255;
fn bad_magic(s:ints, bw:int) -> int =
  (rd_b(s, bw, 0) != 84 || rd_b(s, bw, 1) != 77 || rd_b(s, bw, 2) != 82 || rd_b(s, bw, 3) != 32 ||
   rd_b(s, bw, 4) != 83 || rd_b(s, bw, 5) != 69 || rd_b(s, bw, 6) != 71 || rd_b(s, bw, 7) != 65) ? 1 : 0;
fn bad_bcd(s:ints, bw:int) -> int =
  let b12 = rd_b(s, bw, 12) in let b13 = rd_b(s, bw, 13) in let b14 = rd_b(s, bw, 14) in
  ((b12 & 15) > 9 || (b12 >> 4) > 9 || (b13 & 15) > 9 || (b13 >> 4) > 9 || (b14 >> 4) > 9) ? 1 : 0;
fn tmr_val(s:ints, bw:int, n:int) -> ints =
  let b15 = rd_b(s, bw, 15) in
  let reg = b15 >> 4 in
  let szc = b15 & 15 in
  (n < 16 || n > 1024) ? set_res(s, 0, 1, 0, 0) :
  bad_magic(s, bw) == 1 ? set_res(s, 0, 2, 0, 0) :
  (rd_b(s, bw, 8) != 0 || rd_b(s, bw, 9) != 0) ? set_res(s, 0, 3, 0, 0) :
  bad_bcd(s, bw) == 1 ? set_res(s, 0, 4, 0, 0) :
  (reg < 3 || reg > 7) ? set_res(s, 0, 5, 0, 0) :
  (szc > 2 && szc < 10) ? set_res(s, 0, 6, 0, 0) :
  set_res(s, 1, 0, reg, 0);

fn __ld_0(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1011889170);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(tmr_val(__ld_0(s), 512, 16));
fn __ld_1(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280324626);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(tmr_val(__ld_1(s), 512, 16));
fn __ld_2(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1548760082);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(tmr_val(__ld_2(s), 512, 16));
fn __ld_3(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1817195538);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(tmr_val(__ld_3(s), 512, 16));
fn __ld_4(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 2085630994);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 7) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(tmr_val(__ld_4(s), 512, 16));
fn __ld_5(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1246770194);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(tmr_val(__ld_5(s), 512, 16));
fn __ld_6(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1263547410);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(tmr_val(__ld_6(s), 512, 16));
fn __ld_7(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280324626);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(tmr_val(__ld_7(s), 512, 16));
fn __ld_8(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1297101842);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(tmr_val(__ld_8(s), 512, 16));
fn __ld_9(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1313879058);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(tmr_val(__ld_9(s), 512, 16));
fn __ld_10(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1330656274);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(tmr_val(__ld_10(s), 512, 16));
fn __ld_11(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1078998034);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(tmr_val(__ld_11(s), 512, 16));
fn __ld_12(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1095775250);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(tmr_val(__ld_12(s), 512, 16));
fn __ld_13(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1112552466);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(tmr_val(__ld_13(s), 512, 16));
fn __ld_14(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 0), 515, 973078528);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(tmr_val(__ld_14(s), 512, 16));
fn __ld_15(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, -65536), 515, 1923062169);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 7) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(tmr_val(__ld_15(s), 512, 16));
fn __ld_16(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1536850006);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(tmr_val(__ld_16(s), 512, 16));
fn __ld_17(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1615799041);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(tmr_val(__ld_17(s), 512, 16));
fn __ld_18(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1313879058);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(tmr_val(__ld_18(s), 512, 32));
fn __ld_19(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 2135962642);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 7) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(tmr_val(__ld_19(s), 512, 64));
fn __ld_20(s:ints) -> ints = s;
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(tmr_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 5256210);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(tmr_val(__ld_21(s), 512, 15));
fn __ld_22(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280324626);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(tmr_val(__ld_22(s), 512, 1025));
fn __ld_23(s:ints) -> ints = w(w(w(w(s, 512, 544370036), 513, 1634166131), 514, 305397760), 515, 1280324626);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(tmr_val(__ld_23(s), 512, 16));
fn __ld_24(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1481065811), 514, 305397760), 515, 1280324626);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(tmr_val(__ld_24(s), 512, 16));
fn __ld_25(s:ints) -> ints = w(w(w(w(s, 512, 542264664), 513, 1095189843), 514, 305397760), 515, 1280324626);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(tmr_val(__ld_25(s), 512, 16));
fn __ld_26(s:ints) -> ints = w(w(w(w(s, 512, 0), 513, 0), 514, 305397760), 515, 1280324626);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(tmr_val(__ld_26(s), 512, 16));
fn __ld_27(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397761), 515, 1280324626);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(tmr_val(__ld_27(s), 512, 16));
fn __ld_28(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305398016), 515, 1280324626);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(tmr_val(__ld_28(s), 512, 16));
fn __ld_29(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305463295), 515, 1280324626);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(tmr_val(__ld_29(s), 512, 16));
fn __ld_30(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280324618);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(tmr_val(__ld_30(s), 512, 16));
fn __ld_31(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280324768);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(tmr_val(__ld_31(s), 512, 16));
fn __ld_32(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280315154);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(tmr_val(__ld_32(s), 512, 16));
fn __ld_33(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1280356370);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(tmr_val(__ld_33(s), 512, 16));
fn __ld_34(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1285567506);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(tmr_val(__ld_34(s), 512, 16));
fn __ld_35(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 206582802);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(tmr_val(__ld_35(s), 512, 16));
fn __ld_36(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 743453714);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(tmr_val(__ld_36(s), 512, 16));
fn __ld_37(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, -1940900846);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(tmr_val(__ld_37(s), 512, 16));
fn __ld_38(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, -61852654);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(tmr_val(__ld_38(s), 512, 16));
fn __ld_39(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1129329682);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(tmr_val(__ld_39(s), 512, 16));
fn __ld_40(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1146106898);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(tmr_val(__ld_40(s), 512, 16));
fn __ld_41(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1179661330);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(tmr_val(__ld_41(s), 512, 16));
fn __ld_42(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1213215762);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(tmr_val(__ld_42(s), 512, 16));
fn __ld_43(s:ints) -> ints = w(w(w(w(s, 512, 542264660), 513, 1095189843), 514, 305397760), 515, 1229992978);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(tmr_val(__ld_43(s), 512, 16));
fn __st_fin(s:ints) -> ints = let pc = g(s,12) in let tc = g(s,13) in let ok = pc == tc ? 1 : 0 in set_res(s, ok, ok == 1 ? 0 : 99, pc, tc);
fn run_selftest(s:ints) -> ints = __st_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : tmr_val(s, 64, g(s, 1));
