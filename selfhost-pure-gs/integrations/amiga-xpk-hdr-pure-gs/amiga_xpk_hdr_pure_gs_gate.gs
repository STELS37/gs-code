// amiga_xpk_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Amiga XPK ("XPKF") 36-byte header & chunk table validator
// Output: [0]=MAGIC(1481657158="XPKF"), [1]=OK, [2]=ERR, [3]=VAL(chunks/pass), [4]=TOTAL

fn g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_res(s:ints, ok:int, err:int, val:int, tot:int) -> ints =
  w(w(w(w(w(s, 0, 1481657158), 1, ok), 2, err), 3, val), 4, tot);
fn rd_b(s:ints, bw:int, off:int) -> int =
  let wi = bw + (off >> 2) in let sh = (off & 3) << 3 in (g(s, wi) >> sh) & 255;
fn rd_be16(s:ints, bw:int, off:int) -> int =
  (rd_b(s, bw, off) << 8) | rd_b(s, bw, off + 1);
fn rd_be32(s:ints, bw:int, off:int) -> int =
  (rd_b(s, bw, off) << 24) | (rd_b(s, bw, off + 1) << 16) | (rd_b(s, bw, off + 2) << 8) | rd_b(s, bw, off + 3);
fn bad_ascii(b:int) -> int = (b < 32 || b > 126) ? 1 : 0;
fn hchk_xor(s:ints, bw:int, off:int) -> int =
  rd_b(s, bw, off) ^ rd_b(s, bw, off + 1) ^ rd_b(s, bw, off + 2) ^ rd_b(s, bw, off + 3) ^
  rd_b(s, bw, off + 4) ^ rd_b(s, bw, off + 5) ^ rd_b(s, bw, off + 6) ^ rd_b(s, bw, off + 7);

// State slots: 16=off, 17=end, 18=chunks, 19=done, 20=err
fn chunk_step(s:ints, i:int, bw:int) -> ints =
  let done = g(s, 19) in let err = g(s, 20) in
  (done != 0 || err != 0) ? s :
  let off = g(s, 16) in let endp = g(s, 17) in
  off == endp ? w(s, 20, 9) :
  off + 8 > endp ? w(s, 20, 9) :
  let ctype = rd_b(s, bw, off) in
  (ctype != 0 && ctype != 1 && ctype != 15) ? w(s, 20, 10) :
  hchk_xor(s, bw, off) != 0 ? w(s, 20, 11) :
  ctype == 15 ? w(s, 19, 1) :
  let cclen = rd_be16(s, bw, off + 4) in
  let nxt = off + 8 + cclen in
  nxt > endp ? w(s, 20, 12) :
  w(w(s, 16, nxt), 18, g(s, 18) + 1);

fn xpk_chunks(s:ints, bw:int, off:int, endp:int) -> ints =
  let s1 = iterate(chunk_step, 16, w(w(w(w(w(s, 16, off), 17, endp), 18, 0), 19, 0), 20, 0), bw) in
  let err = g(s1, 20) in let done = g(s1, 19) in let ch = g(s1, 18) in
  err != 0 ? set_res(s1, 0, err, 0, 0) :
  done == 0 ? set_res(s1, 0, 9, 0, 0) :
  set_res(s1, 1, 0, ch, 0);

fn xpk_after_hdr(s:ints, bw:int, endp:int, flags:int) -> ints =
  (flags & 2) == 0 ? xpk_chunks(s, bw, 36, endp) :
  38 > endp ? set_res(s, 0, 8, 0, 0) :
  let xlen = rd_be16(s, bw, 36) in
  (38 + xlen) > endp ? set_res(s, 0, 8, 0, 0) :
  xpk_chunks(s, bw, 38 + xlen, endp);

fn xpk_val(s:ints, bw:int, n:int) -> ints =
  n < 36 ? set_res(s, 0, 1, 0, 0) :
  (rd_b(s, bw, 0) != 88 || rd_b(s, bw, 1) != 80 || rd_b(s, bw, 2) != 75 || rd_b(s, bw, 3) != 70) ? set_res(s, 0, 2, 0, 0) :
  rd_b(s, bw, 4) >= 128 ? set_res(s, 0, 3, 0, 0) :
  let clen = rd_be32(s, bw, 4) in
  (clen < 28 || clen > n - 8) ? set_res(s, 0, 3, 0, 0) :
  (bad_ascii(rd_b(s, bw, 8)) == 1 || bad_ascii(rd_b(s, bw, 9)) == 1 || bad_ascii(rd_b(s, bw, 10)) == 1 || bad_ascii(rd_b(s, bw, 11)) == 1) ? set_res(s, 0, 4, 0, 0) :
  rd_b(s, bw, 12) >= 128 ? set_res(s, 0, 5, 0, 0) :
  let hver = rd_b(s, bw, 32) in
  let flags = rd_b(s, bw, 34) in
  hver > 1 ? set_res(s, 0, 6, 0, 0) :
  flags > 15 ? set_res(s, 0, 7, 0, 0) :
  xpk_after_hdr(s, bw, clen + 8, flags);

fn __ld_0(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3329), 522, 134218752), 523, 1684234849), 524, 3855), 525, 0);
fn __fin_0(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_0(s:ints) -> ints = __fin_0(xpk_val(__ld_0(s), 512, 56));
fn __ld_1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1213419859), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3329), 522, 134218752), 523, 1684234849), 524, 3855), 525, 0);
fn __fin_1(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_1(s:ints) -> ints = __fin_1(xpk_val(__ld_1(s), 512, 56));
fn __ld_2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1280331081), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3329), 522, 134218752), 523, 1684234849), 524, 3855), 525, 0);
fn __fin_2(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_2(s:ints) -> ints = __fin_2(xpk_val(__ld_2(s), 512, 56));
fn __ld_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1465535554), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3329), 522, 134218752), 523, 1684234849), 524, 3855), 525, 0);
fn __fin_3(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_3(s:ints) -> ints = __fin_3(xpk_val(__ld_3(s), 512, 56));
fn __ld_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1230129235), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3329), 522, 134218752), 523, 1684234849), 524, 3855), 525, 0);
fn __fin_4(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_4(s:ints) -> ints = __fin_4(xpk_val(__ld_4(s), 512, 56));
fn __ld_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1414742342), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3329), 522, 134218752), 523, 1684234849), 524, 3855), 525, 0);
fn __fin_5(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_5(s:ints) -> ints = __fin_5(xpk_val(__ld_5(s), 512, 56));
fn __ld_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_6(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_6(s:ints) -> ints = __fin_6(xpk_val(__ld_6(s), 512, 44));
fn __ld_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 0), 522, 67109888), 523, 875770417), 524, 3855), 525, 0);
fn __fin_7(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_7(s:ints) -> ints = __fin_7(xpk_val(__ld_7(s), 512, 56));
fn __ld_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 956301312), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 0), 522, 33554944), 523, 67199585), 524, 50331648), 525, 2037908992), 526, 987002), 527, 0), 528, 0);
fn __fin_8(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_8(s:ints) -> ints = __fin_8(xpk_val(__ld_8(s), 512, 65));
fn __ld_9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 1056964608), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 1025), 522, 67109120), 523, 262497), 524, 65536), 525, 67199492), 526, 16777216), 527, 258147328), 528, 15), 529, 0);
fn __fin_9(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_9(s:ints) -> ints = __fin_9(xpk_val(__ld_9(s), 512, 71));
fn __ld_10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 257), 521, 5377), 522, 268436480), 523, 1635017060), 524, 3855), 525, 0);
fn __fin_10(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_10(s:ints) -> ints = __fin_10(xpk_val(__ld_10(s), 512, 56));
fn __ld_11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 771751936), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 65280), 521, 0), 522, 33554944), 523, 252672376), 524, 0), 525, 0);
fn __fin_11(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_11(s:ints) -> ints = __fin_11(xpk_val(__ld_11(s), 512, 54));
fn __ld_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 771751936), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 65792), 521, 1793), 522, 67109376), 523, 252671856), 524, 0), 525, 0);
fn __fin_12(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_12(s:ints) -> ints = __fin_12(xpk_val(__ld_12(s), 512, 54));
fn __ld_13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 822083584), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 131328), 521, 1480917504), 522, 513), 523, 33554688), 524, 987002), 525, 0), 526, 0);
fn __fin_13(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_13(s:ints) -> ints = __fin_13(xpk_val(__ld_13(s), 512, 57));
fn __ld_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 872415232), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 196864), 521, 842073088), 522, 13363), 523, 33554432), 524, 1802437120), 525, 3855), 526, 0);
fn __fin_14(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_14(s:ints) -> ints = __fin_14(xpk_val(__ld_14(s), 512, 60));
fn __ld_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 805306368), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 983296), 521, 22544640), 522, 1), 523, 1828782081), 524, 3855), 525, 0);
fn __fin_15(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_15(s:ints) -> ints = __fin_15(xpk_val(__ld_15(s), 512, 56));
fn __ld_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 0), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_16(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_16(s:ints) -> ints = __fin_16(xpk_val(__ld_16(s), 512, 44));
fn __ld_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 754974720), 514, 1162564942), 515, -129), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 257), 522, 16777472), 523, 986993), 524, 0), 525, 0);
fn __fin_17(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_17(s:ints) -> ints = __fin_17(xpk_val(__ld_17(s), 512, 53));
fn __ld_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 889192448), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 0), 522, 0), 523, 513), 524, 33554688), 525, 986994), 526, 0), 527, 0);
fn __fin_18(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_18(s:ints) -> ints = __fin_18(xpk_val(__ld_18(s), 512, 61));
fn __ld_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 788529152), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 513), 522, 33554688), 523, 986996), 524, 0), 525, 0);
fn __fin_19(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_19(s:ints) -> ints = __fin_19(xpk_val(__ld_19(s), 512, 55));
fn __ld_20(s:ints) -> ints = s;
fn __fin_20(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_20(s:ints) -> ints = __fin_20(xpk_val(__ld_20(s), 512, 0));
fn __ld_21(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256);
fn __fin_21(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_21(s:ints) -> ints = __fin_21(xpk_val(__ld_21(s), 512, 35));
fn __ld_22(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1481330776), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_22(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_22(s:ints) -> ints = __fin_22(xpk_val(__ld_22(s), 512, 44));
fn __ld_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1297239878), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_23(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_23(s:ints) -> ints = __fin_23(xpk_val(__ld_23(s), 512, 44));
fn __ld_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1718317176), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_24(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_24(s:ints) -> ints = __fin_24(xpk_val(__ld_24(s), 512, 44));
fn __ld_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979904), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_25(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_25(s:ints) -> ints = __fin_25(xpk_val(__ld_25(s), 512, 44));
fn __ld_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 452984832), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_26(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_26(s:ints) -> ints = __fin_26(xpk_val(__ld_26(s), 512, 44));
fn __ld_27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 254214144), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_27(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_27(s:ints) -> ints = __fin_27(xpk_val(__ld_27(s), 512, 44));
fn __ld_28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1157649742), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_28(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_28(s:ints) -> ints = __fin_28(xpk_val(__ld_28(s), 512, 44));
fn __ld_29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1165972814), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_29(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_29(s:ints) -> ints = __fin_29(xpk_val(__ld_29(s), 512, 44));
fn __ld_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564895), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_30(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_30(s:ints) -> ints = __fin_30(xpk_val(__ld_30(s), 512, 44));
fn __ld_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 16777344), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_31(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_31(s:ints) -> ints = __fin_31(xpk_val(__ld_31(s), 512, 44));
fn __ld_32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, -1), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3855), 522, 0);
fn __fin_32(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_32(s:ints) -> ints = __fin_32(xpk_val(__ld_32(s), 512, 44));
fn __ld_33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 258), 521, 3855), 522, 0);
fn __fin_33(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_33(s:ints) -> ints = __fin_33(xpk_val(__ld_33(s), 512, 44));
fn __ld_34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 511), 521, 3855), 522, 0);
fn __fin_34(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_34(s:ints) -> ints = __fin_34(xpk_val(__ld_34(s), 512, 44));
fn __ld_35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 1048832), 521, 3855), 522, 0);
fn __fin_35(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_35(s:ints) -> ints = __fin_35(xpk_val(__ld_35(s), 512, 44));
fn __ld_36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 16711936), 521, 3855), 522, 0);
fn __fin_36(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_36(s:ints) -> ints = __fin_36(xpk_val(__ld_36(s), 512, 44));
fn __ld_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 469762048), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 131328);
fn __fin_37(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_37(s:ints) -> ints = __fin_37(xpk_val(__ld_37(s), 512, 36));
fn __ld_38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 637534208), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 1793), 522, 67109376), 523, 25185);
fn __fin_38(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_38(s:ints) -> ints = __fin_38(xpk_val(__ld_38(s), 512, 46));
fn __ld_39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 520093696), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 197121);
fn __fin_39(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_39(s:ints) -> ints = __fin_39(xpk_val(__ld_39(s), 512, 39));
fn __ld_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 771751936), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 1026), 522, 67109376), 523, 252666465), 524, 0), 525, 0);
fn __fin_40(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_40(s:ints) -> ints = __fin_40(xpk_val(__ld_40(s), 512, 54));
fn __ld_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 771751936), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 1537), 522, 67109376), 523, 252666465), 524, 0), 525, 0);
fn __fin_41(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_41(s:ints) -> ints = __fin_41(xpk_val(__ld_41(s), 512, 54));
fn __ld_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 603979776), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 3599), 522, 0);
fn __fin_42(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_42(s:ints) -> ints = __fin_42(xpk_val(__ld_42(s), 512, 44));
fn __ld_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 512, 1179340888), 513, 771751936), 514, 1162564942), 515, 268435456), 516, 0), 517, 0), 518, 0), 519, 0), 520, 256), 521, 52481), 522, 67160064), 523, 252666465), 524, 0), 525, 0);
fn __fin_43(s:ints) -> ints = let ok = g(s,1) in let er = g(s,2) in let vl = g(s,3) in let h = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in w(w(s,12,g(s,12)+h),13,g(s,13)+1);
fn t_case_43(s:ints) -> ints = __fin_43(xpk_val(__ld_43(s), 512, 54));

fn run_tests(s:ints) -> ints = let s1 = t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))) in set_res(s1, g(s1,12) == 44 ? 1 : 0, g(s1,12) == 44 ? 0 : 99, g(s1,12), g(s1,13));
fn main(s:ints) -> ints = g(s, 0) == 99 ? run_tests(s) : xpk_val(s, 2, g(s, 1));
