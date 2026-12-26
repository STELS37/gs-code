// ngp_flash_save_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Neo Geo Pocket (.ngf) flash save container validator
// Header 0x00..0x07: LE16 magic==0x0053, LE16 block_count(1..64), LE32 file_len
// Block table: block_count x 8-byte entries (LE32 flash_addr, LE32 data_len)
// Output: [0]=MAGIC(1313293873="NGF1"), [1]=OK, [2]=ERR, [3]=VAL(bc/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1313293873), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in
  let sh = (off & 3) << 3 in
  (g(s, wi) >> sh) & 255;
fn le16(s:ints, bw:int, off:int) -> int =
  rd_b(s, bw, off) + (rd_b(s, bw, off + 1) << 8);
fn le32_lo24(s:ints, bw:int, off:int) -> int =
  rd_b(s, bw, off) + (rd_b(s, bw, off + 1) << 8) + (rd_b(s, bw, off + 2) << 16);
fn le32_b3(s:ints, bw:int, off:int) -> int = rd_b(s, bw, off + 3);

fn blk_step(s:ints, i:int, bw:int) -> ints =
  let err = g(s, 16) in
  let off = 8 + (i << 3) in
  let ab3 = le32_b3(s, bw, off) in
  let alo = le32_lo24(s, bw, off) in
  let db3 = le32_b3(s, bw, off + 4) in
  let dlo = le32_lo24(s, bw, off + 4) in
  let rem = g(s, 17) in
  err != 0 ? s :
  (ab3 != 0 || alo > 4194303) ? w(s, 16, 6) :
  (db3 != 0 || dlo < 1) ? w(s, 16, 7) :
  dlo > rem ? w(s, 16, 8) :
  w(s, 17, rem - dlo);

fn ngf_fin(s:ints, bc:int) -> ints =
  let err = g(s, 16) in
  err != 0 ? set_res(s, 0, err, 0, 0) : set_res(s, 1, 0, bc, 0);

fn ngf_walk(s:ints, bw:int, bc:int, rem:int) -> ints =
  ngf_fin(iterate(blk_step, bc, w(w(s, 16, 0), 17, rem), bw), bc);

fn ngf_val(s:ints, bw:int, n:int) -> ints =
  let magic = le16(s, bw, 0) in
  let bc = le16(s, bw, 2) in
  let fl_b3 = le32_b3(s, bw, 4) in
  let fl = le32_lo24(s, bw, 4) in
  let min_sz = 8 + (bc << 3) in
  (n < 8 || n > 1024) ? set_res(s, 0, 1, 0, 0) :
  magic != 83 ? set_res(s, 0, 2, 0, 0) :
  (bc < 1 || bc > 64) ? set_res(s, 0, 3, 0, 0) :
  (fl_b3 != 0 || fl < min_sz || fl > n) ? set_res(s, 0, 4, 0, 0) :
  ngf_walk(s, bw, bc, fl - min_sz);

fn __ld_0(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 2097152), 515, 4);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(ngf_val(__ld_0(s), 512, 20));
fn __ld_1(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 17), 514, 0), 515, 1);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(ngf_val(__ld_1(s), 512, 17));
fn __ld_2(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 32), 514, 2097151), 515, 16);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(ngf_val(__ld_2(s), 512, 32));
fn __ld_3(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 24), 514, 4194303), 515, 8);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(ngf_val(__ld_3(s), 512, 24));
fn __ld_4(s:ints) -> ints = w(w(w(w(w(w(s, 512, 131155), 513, 36), 514, 0), 515, 4), 516, 2097152), 517, 8);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(ngf_val(__ld_4(s), 512, 36));
fn __ld_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 512, 262227), 513, 60), 514, 256), 515, 2), 516, 4096), 517, 4), 518, 2097408), 519, 6), 520, 3145728), 521, 8);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(ngf_val(__ld_5(s), 512, 60));
fn __ld_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 524371), 513, 88), 514, 2097152), 515, 2), 516, 2097408), 517, 2), 518, 2097664), 519, 2), 520, 2097920), 521, 2), 522, 2098176), 523, 2), 524, 2098432), 525, 2), 526, 2098688), 527, 2), 528, 2098944), 529, 2);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 8) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(ngf_val(__ld_6(s), 512, 88));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1048659), 513, 152), 514, 2097152), 515, 1), 516, 2097408), 517, 1), 518, 2097664), 519, 1), 520, 2097920), 521, 1), 522, 2098176), 523, 1), 524, 2098432), 525, 1), 526, 2098688), 527, 1), 528, 2098944), 529, 1), 530, 2099200), 531, 1), 532, 2099456), 533, 1), 534, 2099712), 535, 1), 536, 2099968), 537, 1), 538, 2100224), 539, 1), 540, 2100480), 541, 1), 542, 2100736), 543, 1), 544, 2100992), 545, 1);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(ngf_val(__ld_7(s), 512, 152));
fn __ld_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 2097235), 513, 296), 514, 1048576), 515, 1), 516, 1048704), 517, 1), 518, 1048832), 519, 1), 520, 1048960), 521, 1), 522, 1049088), 523, 1), 524, 1049216), 525, 1), 526, 1049344), 527, 1), 528, 1049472), 529, 1), 530, 1049600), 531, 1), 532, 1049728), 533, 1), 534, 1049856), 535, 1), 536, 1049984), 537, 1), 538, 1050112), 539, 1), 540, 1050240), 541, 1), 542, 1050368), 543, 1), 544, 1050496), 545, 1), 546, 1050624), 547, 1), 548, 1050752), 549, 1), 550, 1050880), 551, 1), 552, 1051008), 553, 1), 554, 1051136), 555, 1), 556, 1051264), 557, 1), 558, 1051392), 559, 1), 560, 1051520), 561, 1), 562, 1051648), 563, 1), 564, 1051776), 565, 1), 566, 1051904), 567, 1), 568, 1052032), 569, 1), 570, 1052160), 571, 1), 572, 1052288), 573, 1), 574, 1052416), 575, 1), 576, 1052544), 577, 1);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(ngf_val(__ld_8(s), 512, 296));
fn __ld_9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 4194387), 513, 584), 514, 2097152), 515, 1), 516, 2097216), 517, 1), 518, 2097280), 519, 1), 520, 2097344), 521, 1), 522, 2097408), 523, 1), 524, 2097472), 525, 1), 526, 2097536), 527, 1), 528, 2097600), 529, 1), 530, 2097664), 531, 1), 532, 2097728), 533, 1), 534, 2097792), 535, 1), 536, 2097856), 537, 1), 538, 2097920), 539, 1), 540, 2097984), 541, 1), 542, 2098048), 543, 1), 544, 2098112), 545, 1), 546, 2098176), 547, 1), 548, 2098240), 549, 1), 550, 2098304), 551, 1), 552, 2098368), 553, 1), 554, 2098432), 555, 1), 556, 2098496), 557, 1), 558, 2098560), 559, 1), 560, 2098624), 561, 1), 562, 2098688), 563, 1), 564, 2098752), 565, 1), 566, 2098816), 567, 1), 568, 2098880), 569, 1), 570, 2098944), 571, 1), 572, 2099008), 573, 1), 574, 2099072), 575, 1), 576, 2099136), 577, 1), 578, 2099200), 579, 1), 580, 2099264), 581, 1), 582, 2099328), 583, 1), 584, 2099392), 585, 1), 586, 2099456), 587, 1), 588, 2099520), 589, 1), 590, 2099584), 591, 1), 592, 2099648), 593, 1), 594, 2099712), 595, 1), 596, 2099776), 597, 1), 598, 2099840), 599, 1), 600, 2099904), 601, 1), 602, 2099968), 603, 1), 604, 2100032), 605, 1), 606, 2100096), 607, 1), 608, 2100160), 609, 1), 610, 2100224), 611, 1), 612, 2100288), 613, 1), 614, 2100352), 615, 1), 616, 2100416), 617, 1), 618, 2100480), 619, 1), 620, 2100544), 621, 1), 622, 2100608), 623, 1), 624, 2100672), 625, 1), 626, 2100736), 627, 1), 628, 2100800), 629, 1), 630, 2100864), 631, 1), 632, 2100928), 633, 1), 634, 2100992), 635, 1), 636, 2101056), 637, 1), 638, 2101120), 639, 1), 640, 2101184), 641, 1);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 64) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(ngf_val(__ld_9(s), 512, 584));
fn __ld_10(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 2097152), 515, 4);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(ngf_val(__ld_10(s), 512, 128));
fn __ld_11(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 64), 514, 2097152), 515, 4);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(ngf_val(__ld_11(s), 512, 64));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(w(s, 512, 131155), 513, 324), 514, 65536), 515, 100), 516, 2162688), 517, 200);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(ngf_val(__ld_12(s), 512, 324));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 512, 196691), 513, 35), 514, 0), 515, 1), 516, 2097152), 517, 1), 518, 4194302), 519, 1);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(ngf_val(__ld_13(s), 512, 35));
fn __ld_14(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 48), 514, 2129920), 515, 32);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(ngf_val(__ld_14(s), 512, 48));
fn __ld_15(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 80), 514, 1048576), 515, 64);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(ngf_val(__ld_15(s), 512, 80));
fn __ld_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 327763), 513, 58), 514, 16), 515, 2), 516, 24), 517, 2), 518, 32), 519, 2), 520, 40), 521, 2), 522, 48), 523, 2);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(ngf_val(__ld_16(s), 512, 58));
fn __ld_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 393299), 513, 68), 514, 0), 515, 2), 516, 2097152), 517, 2), 518, 0), 519, 2), 520, 2097152), 521, 2), 522, 0), 523, 2), 524, 2097152), 525, 2);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(ngf_val(__ld_17(s), 512, 68));
fn __ld_18(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 144), 514, 2162688), 515, 128);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(ngf_val(__ld_18(s), 512, 144));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 655443), 513, 118), 514, 3145728), 515, 3), 516, 3145744), 517, 3), 518, 3145760), 519, 3), 520, 3145776), 521, 3), 522, 3145792), 523, 3), 524, 3145808), 525, 3), 526, 3145824), 527, 3), 528, 3145840), 529, 3), 530, 3145856), 531, 3), 532, 3145872), 533, 3);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 10) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(ngf_val(__ld_19(s), 512, 118));
fn __ld_20(s:ints) -> ints = s;
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(ngf_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(s, 512, 65619), 513, 16);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(ngf_val(__ld_21(s), 512, 7));
fn __ld_22(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 2097152), 515, 4);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(ngf_val(__ld_22(s), 512, 1025));
fn __ld_23(s:ints) -> ints = w(w(w(w(s, 512, 65618), 513, 20), 514, 2097152), 515, 4);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(ngf_val(__ld_23(s), 512, 20));
fn __ld_24(s:ints) -> ints = w(w(w(w(s, 512, 86784), 513, 20), 514, 2097152), 515, 4);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(ngf_val(__ld_24(s), 512, 20));
fn __ld_25(s:ints) -> ints = w(w(w(w(s, 512, 65536), 513, 20), 514, 2097152), 515, 4);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(ngf_val(__ld_25(s), 512, 20));
fn __ld_26(s:ints) -> ints = w(w(w(w(s, 512, 131071), 513, 20), 514, 2097152), 515, 4);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(ngf_val(__ld_26(s), 512, 20));
fn __ld_27(s:ints) -> ints = w(w(s, 512, 83), 513, 8);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(ngf_val(__ld_27(s), 512, 8));
fn __ld_28(s:ints) -> ints = w(w(s, 512, 4259923), 513, 528);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(ngf_val(__ld_28(s), 512, 528));
fn __ld_29(s:ints) -> ints = w(w(s, 512, 16711763), 513, 2048);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(ngf_val(__ld_29(s), 512, 1024));
fn __ld_30(s:ints) -> ints = w(w(s, 512, 268435539), 513, 16);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(ngf_val(__ld_30(s), 512, 16));
fn __ld_31(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, -2147483632), 514, 2097152), 515, 4);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(ngf_val(__ld_31(s), 512, 64));
fn __ld_32(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 15), 514, 2097152), 515, 4);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(ngf_val(__ld_32(s), 512, 64));
fn __ld_33(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 100), 514, 2097152), 515, 4);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(ngf_val(__ld_33(s), 512, 50));
fn __ld_34(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 0), 514, 2097152), 515, 4);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(ngf_val(__ld_34(s), 512, 64));
fn __ld_35(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 4194304), 515, 4);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(ngf_val(__ld_35(s), 512, 20));
fn __ld_36(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 16777215), 515, 4);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(ngf_val(__ld_36(s), 512, 20));
fn __ld_37(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 16777216), 515, 4);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(ngf_val(__ld_37(s), 512, 20));
fn __ld_38(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, -2145386496), 515, 4);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(ngf_val(__ld_38(s), 512, 20));
fn __ld_39(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 2097152), 515, 0);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(ngf_val(__ld_39(s), 512, 20));
fn __ld_40(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 2097152), 515, -2147483647);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(ngf_val(__ld_40(s), 512, 20));
fn __ld_41(s:ints) -> ints = w(w(w(w(s, 512, 65619), 513, 20), 514, 2097152), 515, 10);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(ngf_val(__ld_41(s), 512, 20));
fn __ld_42(s:ints) -> ints = w(w(w(w(w(w(s, 512, 131155), 513, 32), 514, 2097152), 515, 4), 516, 2097408), 517, 5);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(ngf_val(__ld_42(s), 512, 32));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(w(s, 512, 131155), 513, 32), 514, 2097152), 515, 4), 516, 4194305), 517, 4);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(ngf_val(__ld_43(s), 512, 32));
fn __st_fin(s:ints) -> ints = let pc = g(s,12) in let tc = g(s,13) in let ok = pc == tc ? 1 : 0 in set_res(s, ok, ok == 1 ? 0 : 99, pc, tc);
fn run_selftest(s:ints) -> ints = __st_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : ngf_val(s, 64, g(s, 1));
