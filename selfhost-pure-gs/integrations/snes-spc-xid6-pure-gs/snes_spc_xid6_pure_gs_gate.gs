// snes_spc_xid6_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 SNES SPC700 Extended ID666 xid6 chunk validator
// Header 0x00..0x07: 'xid6' magic, LE32 chunk_size (exact: 8+chunk_size==buf_len)
// Sub-chunks: id(0x01..0x36), type({0,1,4}), LE16 val_or_len, 4-byte aligned walk
// Output: [0]=MAGIC(1481196598="XID6"), [1]=OK, [2]=ERR, [3]=VAL(count/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1481196598), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in
  let sh = (off & 3) << 3 in
  (g(s, wi) >> sh) & 255;
fn le16(s:ints, bw:int, off:int) -> int =
  rd_b(s, bw, off) + (rd_b(s, bw, off + 1) << 8);
fn le32_lo24(s:ints, bw:int, off:int) -> int =
  rd_b(s, bw, off) + (rd_b(s, bw, off + 1) << 8) + (rd_b(s, bw, off + 2) << 16);
fn le32_b3(s:ints, bw:int, off:int) -> int = rd_b(s, bw, off + 3);

fn adv_str(s:ints, pos:int, end_p:int, vl:int, cnt:int) -> ints =
  let padded = (vl + 3) & 65532 in
  let nxt = pos + 4 + padded in
  vl == 0 ? w(w(s, 16, 6), 19, 1) :
  nxt > end_p ? w(w(s, 16, 7), 19, 1) :
  w(w(s, 17, nxt), 18, cnt + 1);

fn adv_int(s:ints, pos:int, end_p:int, vl:int, cnt:int) -> ints =
  let nxt = pos + 8 in
  vl != 4 ? w(w(s, 16, 6), 19, 1) :
  nxt > end_p ? w(w(s, 16, 7), 19, 1) :
  w(w(s, 17, nxt), 18, cnt + 1);

fn sc_step(s:ints, i:int, bw:int) -> ints =
  let done = g(s, 19) in
  let pos = g(s, 17) in
  let end_p = g(s, 20) in
  let cnt = g(s, 18) in
  let tid = rd_b(s, bw, pos) in
  let stype = rd_b(s, bw, pos + 1) in
  let vl = le16(s, bw, pos + 2) in
  done != 0 ? s :
  pos == end_p ? w(s, 19, 1) :
  (pos + 4) > end_p ? w(w(s, 16, 7), 19, 1) :
  (tid < 1 || tid > 54) ? w(w(s, 16, 4), 19, 1) :
  (stype != 0 && stype != 1 && stype != 4) ? w(w(s, 16, 5), 19, 1) :
  stype == 0 ? w(w(s, 17, pos + 4), 18, cnt + 1) :
  stype == 1 ? adv_str(s, pos, end_p, vl, cnt) :
  adv_int(s, pos, end_p, vl, cnt);

fn xid6_fin(s:ints) -> ints =
  let err = g(s, 16) in
  let pos = g(s, 17) in
  let end_p = g(s, 20) in
  let cnt = g(s, 18) in
  err != 0 ? set_res(s, 0, err, 0, 0) :
  pos != end_p ? set_res(s, 0, 8, 0, 0) :
  set_res(s, 1, 0, cnt, 0);

fn xid6_walk(s:ints, bw:int, end_p:int) -> ints =
  xid6_fin(iterate(sc_step, 64, w(w(w(w(w(s, 16, 0), 17, 8), 18, 0), 19, 0), 20, end_p), bw));

fn xid6_val(s:ints, bw:int, n:int) -> ints =
  let m0 = rd_b(s, bw, 0) in
  let m1 = rd_b(s, bw, 1) in
  let m2 = rd_b(s, bw, 2) in
  let m3 = rd_b(s, bw, 3) in
  let cs_b3 = le32_b3(s, bw, 4) in
  let cs = le32_lo24(s, bw, 4) in
  (n < 12 || n > 1024) ? set_res(s, 0, 1, 0, 0) :
  (m0 != 120 || m1 != 105 || m2 != 100 || m3 != 54) ? set_res(s, 0, 2, 0, 0) :
  (cs_b3 != 0 || cs < 4 || (8 + cs) != n) ? set_res(s, 0, 3, 0, 0) :
  xid6_walk(s, bw, 8 + cs);

fn __ld_0(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 65542);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(xid6_val(__ld_0(s), 512, 12));
fn __ld_1(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 1);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(xid6_val(__ld_1(s), 512, 12));
fn __ld_2(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, -65482);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(xid6_val(__ld_2(s), 512, 12));
fn __ld_3(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 65793), 515, 65);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(xid6_val(__ld_3(s), 512, 16));
fn __ld_4(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 131329), 515, 16961);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(xid6_val(__ld_4(s), 512, 16));
fn __ld_5(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 196865), 515, 4407873);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(xid6_val(__ld_5(s), 512, 16));
fn __ld_6(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 262401), 515, 1145258561);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(xid6_val(__ld_6(s), 512, 16));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(s, 512, 912550264), 513, 12), 514, 393474), 515, 1330792515), 516, 20302);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(xid6_val(__ld_7(s), 512, 20));
fn __ld_8(s:ints) -> ints = w(w(w(w(w(s, 512, 912550264), 513, 12), 514, 459011), 515, 1398032717), 516, 4277333);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(xid6_val(__ld_8(s), 512, 20));
fn __ld_9(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 263216), 515, 123456);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(xid6_val(__ld_9(s), 512, 16));
fn __ld_10(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 263217), 515, 0);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(xid6_val(__ld_10(s), 512, 16));
fn __ld_11(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 263218), 515, 305419896);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(xid6_val(__ld_11(s), 512, 16));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(w(s, 512, 912550264), 513, 16), 514, 262401), 515, 1196314451), 516, 263216), 517, 64000);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(xid6_val(__ld_12(s), 512, 24));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 24), 514, 65542), 515, 327938), 516, 1162690887), 517, 33), 518, 263219), 519, 5000);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(xid6_val(__ld_13(s), 512, 32));
fn __ld_14(s:ints) -> ints = w(w(w(w(w(w(s, 512, 912550264), 513, 16), 514, 131078), 515, 131078), 516, 131078), 517, 131078);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(xid6_val(__ld_14(s), 512, 24));
fn __ld_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 32), 514, 2752528), 515, 2752528), 516, 2752528), 517, 2752528), 518, 2752528), 519, 2752528), 520, 2752528), 521, 2752528);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 8) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(xid6_val(__ld_15(s), 512, 40));
fn __ld_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 64), 514, 458769), 515, 458769), 516, 458769), 517, 458769), 518, 458769), 519, 458769), 520, 458769), 521, 458769), 522, 458769), 523, 458769), 524, 458769), 525, 458769), 526, 458769), 527, 458769), 528, 458769), 529, 458769);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(xid6_val(__ld_16(s), 512, 72));
fn __ld_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 128), 514, 196626), 515, 196626), 516, 196626), 517, 196626), 518, 196626), 519, 196626), 520, 196626), 521, 196626), 522, 196626), 523, 196626), 524, 196626), 525, 196626), 526, 196626), 527, 196626), 528, 196626), 529, 196626), 530, 196626), 531, 196626), 532, 196626), 533, 196626), 534, 196626), 535, 196626), 536, 196626), 537, 196626), 538, 196626), 539, 196626), 540, 196626), 541, 196626), 542, 196626), 543, 196626), 544, 196626), 545, 196626);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(xid6_val(__ld_17(s), 512, 136));
fn __ld_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 256), 514, 65555), 515, 65555), 516, 65555), 517, 65555), 518, 65555), 519, 65555), 520, 65555), 521, 65555), 522, 65555), 523, 65555), 524, 65555), 525, 65555), 526, 65555), 527, 65555), 528, 65555), 529, 65555), 530, 65555), 531, 65555), 532, 65555), 533, 65555), 534, 65555), 535, 65555), 536, 65555), 537, 65555), 538, 65555), 539, 65555), 540, 65555), 541, 65555), 542, 65555), 543, 65555), 544, 65555), 545, 65555), 546, 65555), 547, 65555), 548, 65555), 549, 65555), 550, 65555), 551, 65555), 552, 65555), 553, 65555), 554, 65555), 555, 65555), 556, 65555), 557, 65555), 558, 65555), 559, 65555), 560, 65555), 561, 65555), 562, 65555), 563, 65555), 564, 65555), 565, 65555), 566, 65555), 567, 65555), 568, 65555), 569, 65555), 570, 65555), 571, 65555), 572, 65555), 573, 65555), 574, 65555), 575, 65555), 576, 65555), 577, 65555);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 64) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(xid6_val(__ld_18(s), 512, 264));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 32), 514, 393476), 515, 1347245380), 516, 21061), 517, 196871), 518, 5526351), 519, 263220), 520, 1000), 521, 196661);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(xid6_val(__ld_19(s), 512, 40));
fn __ld_20(s:ints) -> ints = s;
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(xid6_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(s, 512, 912550264), 513, 4);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(xid6_val(__ld_21(s), 512, 7));
fn __ld_22(s:ints) -> ints = w(w(s, 512, 912550264), 513, 0);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(xid6_val(__ld_22(s), 512, 8));
fn __ld_23(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 1);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(xid6_val(__ld_23(s), 512, 11));
fn __ld_24(s:ints) -> ints = w(w(w(s, 512, 895773048), 513, 4), 514, 1);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(xid6_val(__ld_24(s), 512, 12));
fn __ld_25(s:ints) -> ints = w(w(w(s, 512, 910444888), 513, 4), 514, 1);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(xid6_val(__ld_25(s), 512, 12));
fn __ld_26(s:ints) -> ints = w(w(w(s, 512, 0), 513, 4), 514, 1);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(xid6_val(__ld_26(s), 512, 12));
fn __ld_27(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, -2147483644), 514, 1);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(xid6_val(__ld_27(s), 512, 12));
fn __ld_28(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 0), 514, 1);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(xid6_val(__ld_28(s), 512, 12));
fn __ld_29(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 3), 514, 1);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(xid6_val(__ld_29(s), 512, 12));
fn __ld_30(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 8), 514, 1);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(xid6_val(__ld_30(s), 512, 12));
fn __ld_31(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 4), 514, 1), 515, 0);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(xid6_val(__ld_31(s), 512, 13));
fn __ld_32(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 0);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(xid6_val(__ld_32(s), 512, 12));
fn __ld_33(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 55);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(xid6_val(__ld_33(s), 512, 12));
fn __ld_34(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 255);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(xid6_val(__ld_34(s), 512, 12));
fn __ld_35(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 513);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(xid6_val(__ld_35(s), 512, 12));
fn __ld_36(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 769);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(xid6_val(__ld_36(s), 512, 12));
fn __ld_37(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 1281);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(xid6_val(__ld_37(s), 512, 12));
fn __ld_38(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 257);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(xid6_val(__ld_38(s), 512, 12));
fn __ld_39(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 132144), 515, 1);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(xid6_val(__ld_39(s), 512, 16));
fn __ld_40(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 6), 514, 131329), 515, 16961);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(xid6_val(__ld_40(s), 512, 14));
fn __ld_41(s:ints) -> ints = w(w(w(w(s, 512, 912550264), 513, 8), 514, 524545), 515, 1145258561);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(xid6_val(__ld_41(s), 512, 16));
fn __ld_42(s:ints) -> ints = w(w(w(s, 512, 912550264), 513, 4), 514, 263216);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(xid6_val(__ld_42(s), 512, 12));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 912550264), 513, 260), 514, 65555), 515, 65555), 516, 65555), 517, 65555), 518, 65555), 519, 65555), 520, 65555), 521, 65555), 522, 65555), 523, 65555), 524, 65555), 525, 65555), 526, 65555), 527, 65555), 528, 65555), 529, 65555), 530, 65555), 531, 65555), 532, 65555), 533, 65555), 534, 65555), 535, 65555), 536, 65555), 537, 65555), 538, 65555), 539, 65555), 540, 65555), 541, 65555), 542, 65555), 543, 65555), 544, 65555), 545, 65555), 546, 65555), 547, 65555), 548, 65555), 549, 65555), 550, 65555), 551, 65555), 552, 65555), 553, 65555), 554, 65555), 555, 65555), 556, 65555), 557, 65555), 558, 65555), 559, 65555), 560, 65555), 561, 65555), 562, 65555), 563, 65555), 564, 65555), 565, 65555), 566, 65555), 567, 65555), 568, 65555), 569, 65555), 570, 65555), 571, 65555), 572, 65555), 573, 65555), 574, 65555), 575, 65555), 576, 65555), 577, 65555), 578, 65555);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(xid6_val(__ld_43(s), 512, 268));
fn __st_fin(s:ints) -> ints = let pc = g(s,12) in let tc = g(s,13) in let ok = pc == tc ? 1 : 0 in set_res(s, ok, ok == 1 ? 0 : 99, pc, tc);
fn run_selftest(s:ints) -> ints = __st_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : xid6_val(s, 64, g(s, 1));
