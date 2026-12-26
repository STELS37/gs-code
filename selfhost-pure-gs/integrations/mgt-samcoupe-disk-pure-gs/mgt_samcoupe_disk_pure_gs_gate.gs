// GS-CODE-PURE-GS-MGT-SAMCOUPE-DISK-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for SAM Coupe / ZX Spectrum +D .mgt 800KB floppy geometry & 256B directory entries.
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [2]=mode (0=slice,1=full800K),
//           [3]=entry_count (1..16), [64..]=256-byte directory entries (1 byte/word)
//   Output: [0]=MAGIC(1296519473="MGT1"), [1]=OK, [2]=ERR, [3]=VAL(active_cnt/pass), [4]=ECNT/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1296519473), 1, ok), 2, err), 3, val), 4, e0);

fn clear_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_dir(s:ints) -> ints = iterate(clear_step, 768, s, 64);

fn bad_name10(s:ints, base:int) -> int =
  (is_print(rd_b(s, base + 1)) == 0 || is_print(rd_b(s, base + 2)) == 0 ||
   is_print(rd_b(s, base + 3)) == 0 || is_print(rd_b(s, base + 4)) == 0 ||
   is_print(rd_b(s, base + 5)) == 0 || is_print(rd_b(s, base + 6)) == 0 ||
   is_print(rd_b(s, base + 7)) == 0 || is_print(rd_b(s, base + 8)) == 0 ||
   is_print(rd_b(s, base + 9)) == 0 || is_print(rd_b(s, base + 10)) == 0) ? 1 : 0;

fn entry_step(s:ints, i:int, _z:int) -> ints =
  let base = i * 256 in
  let st = rd_b(s, base) in
  let scnt = (rd_b(s, base + 11) * 256) + rd_b(s, base + 12) in
  let trk = rd_b(s, base + 13) & 127 in
  let sec = rd_b(s, base + 14) in
  let act = g(s, 17) in
  g(s, 16) != 0 ? s :
  st == 0 ? s :
  st > 15 ? w(s, 16, 5) :
  bad_name10(s, base) == 1 ? w(s, 16, 6) :
  scnt > 1560 ? w(s, 16, 7) :
  trk > 79 ? w(s, 16, 8) :
  (sec < 1 || sec > 10) ? w(s, 16, 9) :
  w(s, 17, act + 1);

fn mgt_fin(s:ints, ecnt:int) -> ints =
  let err = g(s, 16) in
  let act = g(s, 17) in
  err != 0 ? set_res(s, 0, err, 0, 0) : set_res(s, 1, 0, act, ecnt);

fn verify_mgt(s:ints) -> ints =
  let blen = g(s, 1) in
  let mode = g(s, 2) in
  let ecnt = g(s, 3) in
  let bad_mode = (mode != 0 && mode != 1) ? 1 : 0 in
  let bad_sz = mode == 1 ? (blen != 819200 ? 1 : 0) : ((blen < 256 || (blen & 255) != 0) ? 1 : 0) in
  let bad_ecnt = (ecnt < 1 || ecnt > 16 || (ecnt * 256) > blen) ? 1 : 0 in
  bad_mode == 1 ? set_res(s, 0, 4, 0, 0) :
  bad_sz == 1 ? set_res(s, 0, 2, 0, 0) :
  bad_ecnt == 1 ? set_res(s, 0, 3, 0, 0) :
  mgt_fin(iterate(entry_step, ecnt, w(w(s, 16, 0), 17, 0), 0), ecnt);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 83), 68, 73), 69, 67), 70, 80), 71, 82), 72, 79), 73, 71), 74, 32), 76, 4), 77, 4), 78, 1)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 15), 65, 77), 66, 65), 67, 88), 68, 84), 69, 89), 70, 80), 71, 69), 72, 32), 73, 32), 74, 32), 75, 6), 76, 24), 77, 207), 78, 10)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 5), 65, 32), 66, 32), 67, 32), 68, 32), 69, 32), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 78, 1)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 10), 65, 126), 66, 126), 67, 126), 68, 126), 69, 126), 70, 126), 71, 126), 72, 126), 73, 126), 74, 126), 76, 1), 77, 79), 78, 10)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 819200), 2, 1), 3, 1), 64, 2), 65, 70), 66, 85), 67, 76), 68, 76), 69, 56), 70, 48), 71, 48), 72, 75), 73, 32), 74, 32), 76, 20), 77, 132), 78, 5)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 819200), 2, 1), 3, 2), 64, 1), 65, 70), 66, 73), 67, 82), 68, 83), 69, 84), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 76, 5), 77, 4), 78, 1), 320, 3), 321, 83), 322, 69), 323, 67), 324, 79), 325, 78), 326, 68), 327, 32), 328, 32), 329, 32), 330, 32), 332, 8), 333, 133), 334, 10)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 512), 2, 0), 3, 2), 65, 255), 66, 255), 67, 255), 68, 255), 69, 255), 70, 255), 71, 255), 72, 255), 73, 255), 74, 255), 75, 39), 76, 15), 77, 255), 78, 99), 320, 4), 321, 86), 322, 65), 323, 76), 324, 73), 325, 68), 326, 50), 327, 32), 328, 32), 329, 32), 330, 32), 332, 12), 333, 10), 334, 3)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 768), 2, 0), 3, 3), 64, 1), 65, 65), 66, 32), 67, 32), 68, 32), 69, 32), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 78, 1), 320, 8), 321, 66), 322, 32), 323, 32), 324, 32), 325, 32), 326, 32), 327, 32), 328, 32), 329, 32), 330, 32), 332, 100), 333, 168), 334, 5), 576, 15), 577, 67), 578, 32), 579, 32), 580, 32), 581, 32), 582, 32), 583, 32), 584, 32), 585, 32), 586, 32), 587, 6), 588, 24), 589, 207), 590, 10)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 6), 65, 67), 66, 79), 67, 68), 68, 69), 69, 49), 70, 50), 71, 51), 72, 52), 73, 53), 74, 54), 76, 32), 77, 128), 78, 1)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 7), 65, 83), 66, 67), 67, 82), 68, 69), 69, 69), 70, 78), 71, 36), 72, 32), 73, 32), 74, 32), 76, 14), 77, 1), 78, 2)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 512), 2, 0), 3, 1), 64, 9), 65, 83), 66, 76), 67, 73), 68, 67), 69, 69), 70, 53), 71, 49), 72, 50), 73, 32), 74, 32), 76, 50), 77, 20), 78, 7)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_mgt(w(w(w(clear_dir(s), 1, 256), 2, 2), 3, 1)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_mgt(w(w(w(clear_dir(s), 1, 0), 2, 0), 3, 1)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_mgt(w(w(w(clear_dir(s), 1, 128), 2, 0), 3, 1)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_mgt(w(w(w(clear_dir(s), 1, 255), 2, 0), 3, 1)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_mgt(w(w(w(clear_dir(s), 1, 257), 2, 0), 3, 1)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_mgt(w(w(w(clear_dir(s), 1, 819199), 2, 1), 3, 1)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_mgt(w(w(w(clear_dir(s), 1, 819201), 2, 1), 3, 1)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_mgt(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 0)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_mgt(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 17)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_mgt(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 2)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_mgt(w(w(w(clear_dir(s), 1, 512), 2, 0), 3, 3)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 16), 65, 66), 66, 65), 67, 68), 68, 84), 69, 89), 70, 80), 71, 69), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4), 78, 1)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 32), 65, 66), 66, 65), 67, 68), 68, 84), 69, 89), 70, 80), 71, 69), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4), 78, 1)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 255), 65, 66), 66, 65), 67, 68), 68, 84), 69, 89), 70, 80), 71, 69), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4), 78, 1)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 0), 66, 66), 67, 65), 68, 68), 69, 78), 70, 65), 71, 77), 72, 69), 73, 32), 74, 32), 76, 1), 77, 4), 78, 1)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 31), 69, 78), 70, 65), 71, 77), 72, 69), 73, 32), 74, 32), 76, 1), 77, 4), 78, 1)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 78), 69, 65), 70, 77), 71, 69), 72, 32), 73, 32), 74, 127), 76, 1), 77, 4), 78, 1)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 128), 69, 78), 70, 65), 71, 77), 72, 69), 73, 32), 74, 32), 76, 1), 77, 4), 78, 1)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 78), 69, 65), 70, 77), 71, 69), 72, 32), 73, 32), 74, 255), 76, 1), 77, 4), 78, 1)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 84), 66, 79), 67, 79), 68, 66), 69, 73), 70, 71), 71, 32), 72, 32), 73, 32), 74, 32), 75, 6), 76, 25), 77, 4), 78, 1)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 84), 66, 79), 67, 79), 68, 66), 69, 73), 70, 71), 71, 32), 72, 32), 73, 32), 74, 32), 75, 7), 76, 208), 77, 4), 78, 1)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 84), 66, 79), 67, 79), 68, 66), 69, 73), 70, 71), 71, 32), 72, 32), 73, 32), 74, 32), 75, 255), 76, 255), 77, 4), 78, 1)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 84), 69, 82), 70, 75), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 80), 78, 1)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 84), 69, 82), 70, 75), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 208), 78, 1)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 84), 69, 82), 70, 75), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 127), 78, 1)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 84), 69, 82), 70, 75), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 255), 78, 1)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 83), 69, 69), 70, 67), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 83), 69, 69), 70, 67), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4), 78, 11)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 83), 69, 69), 70, 67), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4), 78, 128)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 256), 2, 0), 3, 1), 64, 1), 65, 66), 66, 65), 67, 68), 68, 83), 69, 69), 70, 67), 71, 32), 72, 32), 73, 32), 74, 32), 76, 1), 77, 4), 78, 255)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 512), 2, 0), 3, 2), 64, 1), 65, 71), 66, 79), 67, 79), 68, 68), 69, 32), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 76, 2), 77, 4), 78, 1), 320, 16), 321, 66), 322, 65), 323, 68), 324, 84), 325, 89), 326, 80), 327, 69), 328, 50), 329, 32), 330, 32), 332, 2), 333, 4), 334, 2)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_mgt(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_dir(s), 1, 512), 2, 0), 3, 2), 64, 1), 65, 71), 66, 79), 67, 79), 68, 68), 69, 32), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 76, 2), 77, 4), 78, 1), 320, 2), 321, 66), 322, 65), 323, 68), 324, 83), 325, 69), 326, 67), 327, 50), 328, 32), 329, 32), 330, 32), 332, 2), 333, 4), 334, 11)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_mgt(s);
