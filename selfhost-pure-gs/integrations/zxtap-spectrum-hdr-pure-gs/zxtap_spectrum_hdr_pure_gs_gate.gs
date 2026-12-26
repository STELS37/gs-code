// GS-CODE-PURE-GS-ZXTAP-SPECTRUM-HDR-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for ZX Spectrum .tap cassette block framing, 17-byte header blocks & XOR checksum.
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1515738192="ZXTP"), [1]=OK, [2]=ERR, [3]=VAL(blocks/pass), [4]=HDR_CNT/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn bxor(a:int, b:int) -> int = (a | b) - (a & b);

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1515738192), 1, ok), 2, err), 3, val), 4, e0);

fn tap_st0(s:ints, b:int) -> ints =
  w(w(s, 18, b), 17, 1);

fn tap_st1(s:ints, i:int, b:int, blen:int) -> ints =
  let blk_len = g(s, 18) + (b * 256) in
  let blocks = g(s, 24) in
  blk_len < 2 ? w(s, 16, 3) :
  blocks >= 16 ? w(s, 16, 5) :
  (i + blk_len) >= blen ? w(s, 16, 4) :
  w(w(w(s, 19, blk_len), 20, blk_len), 17, 2);

fn tap_st2(s:ints, b:int) -> ints =
  let blk_len = g(s, 19) in
  let nrem = g(s, 20) - 1 in
  let nst = nrem == 1 ? 4 : 3 in
  (b != 0 && b != 255) ? w(s, 16, 6) :
  (b == 0 && blk_len != 19) ? w(s, 16, 7) :
  w(w(w(w(w(s, 21, b), 22, b == 0 ? 1 : 0), 23, 0), 20, nrem), 17, nst);

fn tap_st3(s:ints, b:int) -> ints =
  let rem = g(s, 20) in
  let is_hdr = g(s, 22) in
  let pidx = g(s, 23) in
  let xacc = bxor(g(s, 21), b) in
  let hbad_t = (is_hdr == 1 && pidx == 0 && b > 3) ? 1 : 0 in
  let hbad_n = (is_hdr == 1 && pidx >= 1 && pidx <= 10 && (b < 32 || b > 126)) ? 1 : 0 in
  let nrem = rem - 1 in
  let nst = nrem == 1 ? 4 : 3 in
  hbad_t == 1 ? w(s, 16, 8) :
  hbad_n == 1 ? w(s, 16, 9) :
  w(w(w(w(s, 21, xacc), 23, pidx + 1), 20, nrem), 17, nst);

fn tap_st4(s:ints, b:int) -> ints =
  let xacc = g(s, 21) in
  let blocks = g(s, 24) in
  let hdr_cnt = g(s, 25) in
  let is_hdr = g(s, 22) in
  b != xacc ? w(s, 16, 10) :
  w(w(w(s, 24, blocks + 1), 25, hdr_cnt + is_hdr), 17, 0);

fn tap_step(s:ints, i:int, blen:int) -> ints =
  let err = g(s, 16) in
  let st = g(s, 17) in
  let b = rd_b(s, i) in
  err != 0 ? s :
  st == 0 ? tap_st0(s, b) :
  st == 1 ? tap_st1(s, i, b, blen) :
  st == 2 ? tap_st2(s, b) :
  st == 3 ? tap_st3(s, b) : tap_st4(s, b);

fn tap_fin(s:ints) -> ints =
  let err = g(s, 16) in
  let st = g(s, 17) in
  let blocks = g(s, 24) in
  let hdr_cnt = g(s, 25) in
  err != 0 ? set_res(s, 0, err, 0, 0) :
  (st != 0 || blocks == 0) ? set_res(s, 0, 11, 0, 0) :
  set_res(s, 1, 0, blocks, hdr_cnt);

fn verify_tap(s:ints) -> ints =
  let blen = g(s, 1) in
  (blen < 4 || blen > 4000) ? set_res(s, 0, 2, 0, 0) :
  tap_fin(iterate(tap_step, blen, w(w(w(w(w(s, 16, 0), 17, 0), 24, 0), 25, 0), 21, 0), blen));

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 72), 69, 69), 70, 76), 71, 76), 72, 79), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 10), 79, 0), 80, 10), 81, 0), 82, 10), 83, 0), 84, 104)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 1), 68, 78), 69, 85), 70, 77), 71, 65), 72, 82), 73, 82), 74, 65), 75, 89), 76, 32), 77, 32), 78, 20), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 26)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 2), 68, 67), 69, 72), 70, 65), 71, 82), 72, 65), 73, 82), 74, 82), 75, 32), 76, 32), 77, 32), 78, 5), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 126)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 3), 68, 83), 69, 67), 70, 82), 71, 69), 72, 69), 73, 78), 74, 36), 75, 32), 76, 32), 77, 32), 78, 0), 79, 27), 80, 0), 81, 64), 82, 0), 83, 128), 84, 208)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 32), 69, 32), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 3), 68, 126), 69, 126), 70, 126), 71, 126), 72, 126), 73, 126), 74, 126), 75, 126), 76, 126), 77, 126), 78, 255), 79, 255), 80, 255), 81, 255), 82, 255), 83, 255), 84, 3)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_tap(w(w(w(w(w(s, 1, 4), 64, 2), 65, 0), 66, 255), 67, 255)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_tap(w(w(w(w(w(w(w(w(w(s, 1, 8), 64, 6), 65, 0), 66, 255), 67, 222), 68, 173), 69, 190), 70, 239), 71, 221)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 28), 64, 19), 65, 0), 66, 0), 67, 0), 68, 80), 69, 82), 70, 79), 71, 71), 72, 49), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 3), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 24), 85, 5), 86, 0), 87, 255), 88, 1), 89, 2), 90, 3), 91, 255)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 32), 64, 19), 65, 0), 66, 0), 67, 3), 68, 67), 69, 79), 70, 68), 71, 69), 72, 49), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 2), 79, 0), 80, 0), 81, 64), 82, 0), 83, 0), 84, 93), 85, 4), 86, 0), 87, 255), 88, 170), 89, 85), 90, 0), 91, 3), 92, 0), 93, 255), 94, 0), 95, 255)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 20), 64, 3), 65, 0), 66, 255), 67, 65), 68, 190), 69, 3), 70, 0), 71, 255), 72, 65), 73, 190), 74, 3), 75, 0), 76, 255), 77, 65), 78, 190), 79, 3), 80, 0), 81, 255), 82, 65), 83, 190)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 64), 64, 2), 65, 0), 66, 255), 67, 255), 68, 2), 69, 0), 70, 255), 71, 255), 72, 2), 73, 0), 74, 255), 75, 255), 76, 2), 77, 0), 78, 255), 79, 255), 80, 2), 81, 0), 82, 255), 83, 255), 84, 2), 85, 0), 86, 255), 87, 255), 88, 2), 89, 0), 90, 255), 91, 255), 92, 2), 93, 0), 94, 255), 95, 255), 96, 2), 97, 0), 98, 255), 99, 255), 100, 2), 101, 0), 102, 255), 103, 255), 104, 2), 105, 0), 106, 255), 107, 255), 108, 2), 109, 0), 110, 255), 111, 255), 112, 2), 113, 0), 114, 255), 115, 255), 116, 2), 117, 0), 118, 255), 119, 255), 120, 2), 121, 0), 122, 255), 123, 255), 124, 2), 125, 0), 126, 255), 127, 255)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_tap(w(s, 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_tap(w(w(s, 1, 1), 64, 2)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_tap(w(w(w(s, 1, 2), 64, 2), 65, 0)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_tap(w(w(w(w(s, 1, 3), 64, 2), 65, 0), 66, 255)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_tap(w(w(w(w(w(s, 1, 4001), 64, 2), 65, 0), 66, 255), 67, 255)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_tap(w(w(w(w(w(s, 1, 4), 64, 0), 65, 0), 66, 255), 67, 255)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_tap(w(w(w(w(w(s, 1, 4), 64, 1), 65, 0), 66, 255), 67, 255)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_tap(w(w(w(w(w(w(s, 1, 5), 64, 5), 65, 0), 66, 255), 67, 1), 68, 2)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_tap(w(w(w(w(w(w(w(w(w(s, 1, 8), 64, 3), 65, 0), 66, 255), 67, 1), 68, 254), 69, 2), 70, 0), 71, 255)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 68), 64, 2), 65, 0), 66, 255), 67, 255), 68, 2), 69, 0), 70, 255), 71, 255), 72, 2), 73, 0), 74, 255), 75, 255), 76, 2), 77, 0), 78, 255), 79, 255), 80, 2), 81, 0), 82, 255), 83, 255), 84, 2), 85, 0), 86, 255), 87, 255), 88, 2), 89, 0), 90, 255), 91, 255), 92, 2), 93, 0), 94, 255), 95, 255), 96, 2), 97, 0), 98, 255), 99, 255), 100, 2), 101, 0), 102, 255), 103, 255), 104, 2), 105, 0), 106, 255), 107, 255), 108, 2), 109, 0), 110, 255), 111, 255), 112, 2), 113, 0), 114, 255), 115, 255), 116, 2), 117, 0), 118, 255), 119, 255), 120, 2), 121, 0), 122, 255), 123, 255), 124, 2), 125, 0), 126, 255), 127, 255), 128, 2), 129, 0), 130, 255), 131, 255)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_tap(w(w(w(w(w(w(s, 1, 5), 64, 3), 65, 0), 66, 1), 67, 0), 68, 1)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_tap(w(w(w(w(w(w(w(s, 1, 6), 64, 4), 65, 0), 66, 85), 67, 0), 68, 1), 69, 84)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_tap(w(w(w(w(w(s, 1, 4), 64, 2), 65, 0), 66, 254), 67, 254)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_tap(w(w(w(w(w(s, 1, 4), 64, 2), 65, 0), 66, 0), 67, 0)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 20), 64, 18), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 22), 64, 20), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 20), 64, 19), 65, 0), 66, 0), 67, 0), 68, 83), 69, 72), 70, 79), 71, 82), 72, 84), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 4), 68, 66), 69, 65), 70, 68), 71, 84), 72, 89), 73, 80), 74, 69), 75, 32), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 122)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 10), 68, 66), 69, 65), 70, 68), 71, 84), 72, 89), 73, 80), 74, 69), 75, 32), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 116)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 255), 68, 66), 69, 65), 70, 68), 71, 84), 72, 89), 73, 80), 74, 69), 75, 32), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 129)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 0), 69, 66), 70, 65), 71, 68), 72, 78), 73, 65), 74, 77), 75, 69), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 65)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 31), 69, 66), 70, 65), 71, 68), 72, 78), 73, 65), 74, 77), 75, 69), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 94)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 66), 69, 65), 70, 68), 71, 127), 72, 78), 73, 65), 74, 77), 75, 69), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 62)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 66), 69, 65), 70, 68), 71, 128), 72, 78), 73, 65), 74, 77), 75, 69), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 193)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 66), 69, 65), 70, 68), 71, 78), 72, 65), 73, 77), 74, 69), 75, 32), 76, 32), 77, 10), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 75)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 66), 69, 65), 70, 68), 71, 78), 72, 65), 73, 77), 74, 69), 75, 32), 76, 32), 77, 255), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 190)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 21), 64, 19), 65, 0), 66, 0), 67, 0), 68, 66), 69, 65), 70, 68), 71, 67), 72, 72), 73, 75), 74, 32), 75, 32), 76, 32), 77, 32), 78, 10), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 12)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_tap(w(w(w(w(w(w(w(w(s, 1, 7), 64, 5), 65, 0), 66, 255), 67, 1), 68, 2), 69, 3), 70, 254)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 26), 64, 19), 65, 0), 66, 0), 67, 0), 68, 79), 69, 75), 70, 72), 71, 68), 72, 82), 73, 32), 74, 32), 75, 32), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 123), 85, 3), 86, 0), 87, 255), 88, 9), 89, 247)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_tap(w(w(w(w(w(w(w(s, 1, 6), 64, 3), 65, 0), 66, 255), 67, 1), 68, 254), 69, 0)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_tap(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 22), 64, 19), 65, 0), 66, 0), 67, 0), 68, 71), 69, 65), 70, 82), 71, 66), 72, 65), 73, 71), 74, 69), 75, 32), 76, 32), 77, 32), 78, 1), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 116), 85, 2)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_tap(w(w(w(w(w(w(s, 1, 5), 64, 4), 65, 0), 66, 255), 67, 1), 68, 2)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_tap(s);
