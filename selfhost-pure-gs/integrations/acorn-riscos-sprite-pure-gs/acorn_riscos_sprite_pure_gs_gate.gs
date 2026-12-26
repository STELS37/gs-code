// acorn_riscos_sprite_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Acorn RISC OS Sprite Area header & control block validator
// Output: [0]=MAGIC(1381191762="RSPR"), [1]=OK, [2]=ERR, [3]=VAL(num_sprites/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1381191762), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in let sh = (off & 3) << 3 in (g(s, wi) >> sh) & 255;
fn rd_le32(s:ints, bw:int, off:int) -> int =
  rd_b(s, bw, off) | (rd_b(s, bw, off + 1) << 8) | (rd_b(s, bw, off + 2) << 16) | (rd_b(s, bw, off + 3) << 24);
fn is_hi(s:ints, bw:int, off:int) -> int = rd_b(s, bw, off + 3) >= 128 ? 1 : 0;
fn ok_name_ch(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0;
fn nst(st:int, c:int, idx:int) -> int =
  st == 2 ? 2 :
  st == 1 ? (c != 0 ? 2 : 1) :
  c == 0 ? (idx == 0 ? 2 : 1) :
  ok_name_ch(c) == 0 ? 2 : 0;
fn check_name(s:ints, bw:int, off:int) -> int =
  let st0 = nst(0, rd_b(s, bw, off + 4), 0) in
  let st1 = nst(st0, rd_b(s, bw, off + 5), 1) in
  let st2 = nst(st1, rd_b(s, bw, off + 6), 2) in
  let st3 = nst(st2, rd_b(s, bw, off + 7), 3) in
  let st4 = nst(st3, rd_b(s, bw, off + 8), 4) in
  let st5 = nst(st4, rd_b(s, bw, off + 9), 5) in
  let st6 = nst(st5, rd_b(s, bw, off + 10), 6) in
  let st7 = nst(st6, rd_b(s, bw, off + 11), 7) in
  let st8 = nst(st7, rd_b(s, bw, off + 12), 8) in
  let st9 = nst(st8, rd_b(s, bw, off + 13), 9) in
  let st10 = nst(st9, rd_b(s, bw, off + 14), 10) in
  let st11 = nst(st10, rd_b(s, bw, off + 15), 11) in
  st11 == 2 ? 1 : 0;

// State slots: 16=off, 17=end, 18=rem, 19=done, 20=err
fn spr_step(s:ints, i:int, bw:int) -> ints =
  let done = g(s, 19) in let err = g(s, 20) in
  (done != 0 || err != 0) ? s :
  let rem = g(s, 18) in let off = g(s, 16) in let endp = g(s, 17) in
  rem == 0 ? (off == endp ? w(s, 19, 1) : w(s, 20, 13)) :
  off + 44 > endp ? w(s, 20, 5) :
  is_hi(s, bw, off) == 1 ? w(s, 20, 6) :
  let noff = rd_le32(s, bw, off) in
  (noff < 44 || off + noff > endp) ? w(s, 20, 6) :
  check_name(s, bw, off) != 0 ? w(s, 20, 7) :
  (is_hi(s, bw, off + 16) == 1 || is_hi(s, bw, off + 20) == 1) ? w(s, 20, 8) :
  (is_hi(s, bw, off + 24) == 1 || is_hi(s, bw, off + 28) == 1) ? w(s, 20, 9) :
  let fbit = rd_le32(s, bw, off + 24) in
  let lbit = rd_le32(s, bw, off + 28) in
  (fbit > 31 || lbit > 31 || lbit < fbit) ? w(s, 20, 9) :
  is_hi(s, bw, off + 32) == 1 ? w(s, 20, 10) :
  let ioff = rd_le32(s, bw, off + 32) in
  (ioff < 44 || ioff > noff) ? w(s, 20, 10) :
  is_hi(s, bw, off + 36) == 1 ? w(s, 20, 11) :
  let moff = rd_le32(s, bw, off + 36) in
  (moff < 44 || moff > noff) ? w(s, 20, 11) :
  rd_le32(s, bw, off + 40) == 0 ? w(s, 20, 12) :
  w(w(s, 16, off + noff), 18, rem - 1);

fn spr_walk(s:ints, bw:int, ns:int, endp:int) -> ints =
  let s1 = iterate(spr_step, 16, w(w(w(w(w(s, 16, 12), 17, endp), 18, ns), 19, 0), 20, 0), bw) in
  let err = g(s1, 20) in let done = g(s1, 19) in
  err != 0 ? set_res(s1, 0, err, 0, 0) :
  done == 0 ? set_res(s1, 0, 13, 0, 0) :
  set_res(s1, 1, 0, ns, 0);

fn spr_val(s:ints, bw:int, n:int) -> ints =
  n < 12 ? set_res(s, 0, 1, 0, 0) :
  is_hi(s, bw, 0) == 1 ? set_res(s, 0, 2, 0, 0) :
  let ns = rd_le32(s, bw, 0) in
  (ns < 1 || ns > 64) ? set_res(s, 0, 2, 0, 0) :
  rd_le32(s, bw, 4) != 16 ? set_res(s, 0, 3, 0, 0) :
  is_hi(s, bw, 8) == 1 ? set_res(s, 0, 4, 0, 0) :
  let foff = rd_le32(s, bw, 8) in
  (foff < 60 || foff > n + 4) ? set_res(s, 0, 4, 0, 0) :
  spr_walk(s, bw, ns, foff - 4);

fn __ld_0(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(spr_val(__ld_0(s), 512, 56));
fn __ld_1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 64), 515, 48), 516, 1852793705), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21), 526, 1144201745);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(spr_val(__ld_1(s), 512, 60));
fn __ld_2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 2), 513, 16), 514, 104), 515, 44), 516, 97), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21), 526, 44), 527, 98), 528, 0), 529, 0), 530, 0), 531, 0), 532, 0), 533, 31), 534, 44), 535, 44), 536, 21);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(spr_val(__ld_2(s), 512, 100));
fn __ld_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 3), 513, 16), 514, 148), 515, 44), 516, 12659), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21), 526, 44), 527, 12915), 528, 0), 529, 0), 530, 0), 531, 0), 532, 0), 533, 31), 534, 44), 535, 44), 536, 21), 537, 44), 538, 13171), 539, 0), 540, 0), 541, 0), 542, 0), 543, 0), 544, 31), 545, 44), 546, 44), 547, 21);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(spr_val(__ld_3(s), 512, 144));
fn __ld_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 858927408), 517, 926299444), 518, 1650538808), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(spr_val(__ld_4(s), 512, 56));
fn __ld_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 1935636845), 517, 825062000), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(spr_val(__ld_5(s), 512, 56));
fn __ld_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 3), 520, 7), 521, 0), 522, 15), 523, 44), 524, 44), 525, 21);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(spr_val(__ld_6(s), 512, 56));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 8), 522, 8), 523, 44), 524, 44), 525, 21);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(spr_val(__ld_7(s), 512, 56));
fn __ld_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 31), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(spr_val(__ld_8(s), 512, 56));
fn __ld_9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 268435457);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(spr_val(__ld_9(s), 512, 56));
fn __ld_10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 68), 515, 52), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 48), 525, 28), 526, 0), 527, 0);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(spr_val(__ld_10(s), 512, 64));
fn __ld_11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 76), 515, 60), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 60), 524, 60), 525, 21), 526, -1431655766), 527, -1431655766), 528, -1431655766), 529, -1431655766);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(spr_val(__ld_11(s), 512, 72));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 2), 513, 16), 514, 108), 515, 44), 516, 811561075), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21), 526, 48), 527, 828338291), 528, 0), 529, 0), 530, 0), 531, 0), 532, 0), 533, 31), 534, 44), 535, 44), 536, 21), 537, 67305985);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(spr_val(__ld_12(s), 512, 104));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 120), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21), 526, 0);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(spr_val(__ld_13(s), 512, 60));
fn __ld_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 112), 517, 0), 518, 0), 519, 2147483647), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(spr_val(__ld_14(s), 512, 56));
fn __ld_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 113), 517, 0), 518, 0), 519, 0), 520, 2147483647), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(spr_val(__ld_15(s), 512, 56));
fn __ld_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 114), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, -1);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(spr_val(__ld_16(s), 512, 56));
fn __ld_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 4), 513, 16), 514, 192), 515, 44), 516, 12641), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21), 526, 44), 527, 12897), 528, 0), 529, 0), 530, 0), 531, 0), 532, 0), 533, 31), 534, 44), 535, 44), 536, 21), 537, 44), 538, 13153), 539, 0), 540, 0), 541, 0), 542, 0), 543, 0), 544, 31), 545, 44), 546, 44), 547, 21), 548, 44), 549, 13409), 550, 0), 551, 0), 552, 0), 553, 0), 554, 0), 555, 31), 556, 44), 557, 44), 558, 21);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(spr_val(__ld_17(s), 512, 188));
fn __ld_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 24415), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(spr_val(__ld_18(s), 512, 56));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 2049784186), 517, 48), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(spr_val(__ld_19(s), 512, 56));
fn __ld_20(s:ints) -> ints = s;
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(spr_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(w(s, 512, 1), 513, 16), 514, 60);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(spr_val(__ld_21(s), 512, 11));
fn __ld_22(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 0), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(spr_val(__ld_22(s), 512, 56));
fn __ld_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 65), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(spr_val(__ld_23(s), 512, 56));
fn __ld_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, -2147483647), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(spr_val(__ld_24(s), 512, 56));
fn __ld_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 12), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(spr_val(__ld_25(s), 512, 56));
fn __ld_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 20), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(spr_val(__ld_26(s), 512, 56));
fn __ld_27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 59), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(spr_val(__ld_27(s), 512, 56));
fn __ld_28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 200), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(spr_val(__ld_28(s), 512, 56));
fn __ld_29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, -2147483584), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(spr_val(__ld_29(s), 512, 56));
fn __ld_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 43), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(spr_val(__ld_30(s), 512, 56));
fn __ld_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 100), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(spr_val(__ld_31(s), 512, 56));
fn __ld_32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, -2147483604), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(spr_val(__ld_32(s), 512, 56));
fn __ld_33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 0), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(spr_val(__ld_33(s), 512, 56));
fn __ld_34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 1313096002), 517, 4541761), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(spr_val(__ld_34(s), 512, 56));
fn __ld_35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 1660969569), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(spr_val(__ld_35(s), 512, 56));
fn __ld_36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, -2147483648), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(spr_val(__ld_36(s), 512, 56));
fn __ld_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, -2147483647), 521, 0), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(spr_val(__ld_37(s), 512, 56));
fn __ld_38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 32), 522, 31), 523, 44), 524, 44), 525, 21);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(spr_val(__ld_38(s), 512, 56));
fn __ld_39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 32), 523, 44), 524, 44), 525, 21);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(spr_val(__ld_39(s), 512, 56));
fn __ld_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 10), 522, 5), 523, 44), 524, 44), 525, 21);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(spr_val(__ld_40(s), 512, 56));
fn __ld_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 43), 524, 44), 525, 21);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(spr_val(__ld_41(s), 512, 56));
fn __ld_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 48), 525, 21);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(spr_val(__ld_42(s), 512, 56));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1), 513, 16), 514, 60), 515, 44), 516, 829583475), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 31), 523, 44), 524, 44), 525, 0);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(spr_val(__ld_43(s), 512, 56));

fn run_tests(s:ints) -> ints = let s1 = t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))) in set_res(s1, g(s1,12) == 44 ? 1 : 0, g(s1,12) == 44 ? 0 : 99, g(s1,12), g(s1,13));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_tests(s) : spr_val(s, 2, g(s, 1));
