// GS-CODE-PURE-GS-FD-THOMSON-DISK-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Thomson MO5/TO7/TO8 .fd floppy geometry & track 20 FAT/directory slice.
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [2]=mode (0=slice,1=full),
//           [3]=fat_len (1..160), [4]=dir_cnt (0..8), [64..]=FAT(0..255)+Dir(256..511)
//   Output: [0]=MAGIC(1178883121="FDT1"), [1]=OK, [2]=ERR, [3]=VAL(active_cnt/pass), [4]=DCNT/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_ok_full_sz(sz:int) -> int = (sz == 81920 || sz == 163840 || sz == 327680 || sz == 655360) ? 1 : 0;
fn is_ok_fat(b:int) -> int = (b <= 79 || b >= 192) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1178883121), 1, ok), 2, err), 3, val), 4, e0);

fn clear_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_slice(s:ints) -> ints = iterate(clear_step, 512, s, 64);

fn fat_step(s:ints, i:int, _z:int) -> ints =
  let b = rd_b(s, i) in
  g(s, 16) != 0 ? s :
  i == 0 ? (b != 255 ? w(s, 16, 6) : s) :
  is_ok_fat(b) == 0 ? w(s, 16, 7) : s;

fn bad_name11(s:ints, base:int) -> int =
  (is_print(rd_b(s, base)) == 0 || is_print(rd_b(s, base + 1)) == 0 ||
   is_print(rd_b(s, base + 2)) == 0 || is_print(rd_b(s, base + 3)) == 0 ||
   is_print(rd_b(s, base + 4)) == 0 || is_print(rd_b(s, base + 5)) == 0 ||
   is_print(rd_b(s, base + 6)) == 0 || is_print(rd_b(s, base + 7)) == 0 ||
   is_print(rd_b(s, base + 8)) == 0 || is_print(rd_b(s, base + 9)) == 0 ||
   is_print(rd_b(s, base + 10)) == 0) ? 1 : 0;

fn dir_step(s:ints, i:int, _z:int) -> ints =
  let base = 256 + (i * 32) in
  let b0 = rd_b(s, base) in
  let ftype = rd_b(s, base + 11) in
  let dflag = rd_b(s, base + 12) in
  let fblk = rd_b(s, base + 13) in
  let act = g(s, 17) in
  g(s, 16) != 0 ? s :
  (b0 == 0 || b0 == 255) ? s :
  bad_name11(s, base) == 1 ? w(s, 16, 8) :
  ftype > 3 ? w(s, 16, 9) :
  (dflag != 0 && dflag != 255) ? w(s, 16, 10) :
  fblk > 159 ? w(s, 16, 11) :
  w(s, 17, act + 1);

fn fd_fin(s:ints, dcnt:int) -> ints =
  let err = g(s, 16) in
  let act = g(s, 17) in
  err != 0 ? set_res(s, 0, err, 0, 0) : set_res(s, 1, 0, act, dcnt);

fn verify_dirs(s:ints, dcnt:int) -> ints =
  g(s, 16) != 0 ? set_res(s, 0, g(s, 16), 0, 0) :
  fd_fin(dcnt > 0 ? iterate(dir_step, dcnt, s, 0) : s, dcnt);

fn verify_fd(s:ints) -> ints =
  let blen = g(s, 1) in
  let mode = g(s, 2) in
  let flen = g(s, 3) in
  let dcnt = g(s, 4) in
  let bad_mode = (mode != 0 && mode != 1) ? 1 : 0 in
  let bad_sz = mode == 1 ? (is_ok_full_sz(blen) == 0 ? 1 : 0) : ((blen < 256 || blen > 4000) ? 1 : 0) in
  let bad_flen = (flen < 1 || flen > 160) ? 1 : 0 in
  let bad_dcnt = (dcnt < 0 || dcnt > 8 || (mode == 0 && (256 + (dcnt * 32)) > blen)) ? 1 : 0 in
  bad_mode == 1 ? set_res(s, 0, 2, 0, 0) :
  bad_sz == 1 ? set_res(s, 0, 3, 0, 0) :
  bad_flen == 1 ? set_res(s, 0, 4, 0, 0) :
  bad_dcnt == 1 ? set_res(s, 0, 5, 0, 0) :
  verify_dirs(iterate(fat_step, flen, w(w(s, 16, 0), 17, 0), 0), dcnt);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_fd(w(w(w(w(w(clear_slice(s), 1, 81920), 2, 1), 3, 80), 4, 0), 64, 255)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_fd(w(w(w(w(w(clear_slice(s), 1, 163840), 2, 1), 3, 80), 4, 0), 64, 255)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_fd(w(w(w(w(w(clear_slice(s), 1, 327680), 2, 1), 3, 160), 4, 0), 64, 255)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_fd(w(w(w(w(w(clear_slice(s), 1, 655360), 2, 1), 3, 160), 4, 0), 64, 255)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_fd(w(w(w(w(w(clear_slice(s), 1, 256), 2, 0), 3, 1), 4, 0), 64, 255)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 160), 4, 1), 64, 255), 65, 0), 66, 79), 67, 192), 68, 255), 320, 84), 321, 69), 322, 83), 323, 84), 324, 32), 325, 32), 326, 32), 327, 32), 328, 66), 329, 65), 330, 83), 332, 255), 334, 128)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 2), 64, 255), 320, 71), 321, 65), 322, 77), 323, 69), 324, 32), 325, 32), 326, 32), 327, 32), 328, 66), 329, 73), 330, 78), 331, 2), 333, 10), 334, 255), 352, 68), 353, 65), 354, 84), 355, 65), 356, 32), 357, 32), 358, 32), 359, 32), 360, 68), 361, 65), 362, 84), 363, 3), 364, 255), 365, 159)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 3), 64, 255), 352, 255), 384, 65), 385, 85), 386, 84), 387, 79), 388, 32), 389, 32), 390, 32), 391, 32), 392, 66), 393, 65), 394, 84), 395, 1), 396, 255), 397, 20), 398, 42)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 8), 64, 255), 320, 70), 321, 73), 322, 76), 323, 69), 324, 48), 325, 32), 326, 32), 327, 32), 328, 66), 329, 65), 330, 83), 332, 255), 334, 1), 352, 70), 353, 73), 354, 76), 355, 69), 356, 49), 357, 32), 358, 32), 359, 32), 360, 68), 361, 65), 362, 84), 363, 1), 365, 1), 366, 2), 384, 70), 385, 73), 386, 76), 387, 69), 388, 50), 389, 32), 390, 32), 391, 32), 392, 66), 393, 73), 394, 78), 395, 2), 396, 255), 397, 2), 398, 3), 416, 70), 417, 73), 418, 76), 419, 69), 420, 51), 421, 32), 422, 32), 423, 32), 424, 84), 425, 88), 426, 84), 427, 3), 429, 3), 430, 4), 448, 70), 449, 73), 450, 76), 451, 69), 452, 52), 453, 32), 454, 32), 455, 32), 456, 32), 457, 32), 458, 32), 460, 255), 461, 4), 462, 5), 480, 126), 481, 126), 482, 126), 483, 126), 484, 126), 485, 126), 486, 126), 487, 126), 488, 126), 489, 126), 490, 126), 491, 1), 493, 5), 494, 6), 512, 255)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_fd(w(w(w(w(w(w(clear_slice(s), 1, 4000), 2, 0), 3, 160), 4, 0), 64, 255), 223, 197)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 288), 2, 0), 3, 80), 4, 1), 64, 255), 320, 79), 321, 78), 322, 69), 323, 32), 324, 32), 325, 32), 326, 32), 327, 32), 328, 66), 329, 73), 330, 78), 331, 2), 333, 1), 334, 10)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 2), 3, 80), 4, 0), 64, 255)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_fd(w(w(w(w(w(clear_slice(s), 1, 0), 2, 0), 3, 80), 4, 0), 64, 255)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_fd(w(w(w(w(w(clear_slice(s), 1, 128), 2, 0), 3, 80), 4, 0), 64, 255)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_fd(w(w(w(w(w(clear_slice(s), 1, 255), 2, 0), 3, 80), 4, 0), 64, 255)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_fd(w(w(w(w(w(clear_slice(s), 1, 4001), 2, 0), 3, 80), 4, 0), 64, 255)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_fd(w(w(w(w(w(clear_slice(s), 1, 81921), 2, 1), 3, 80), 4, 0), 64, 255)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_fd(w(w(w(w(w(clear_slice(s), 1, 163839), 2, 1), 3, 80), 4, 0), 64, 255)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_fd(w(w(w(w(w(clear_slice(s), 1, 327681), 2, 1), 3, 80), 4, 0), 64, 255)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 0), 4, 0), 64, 255)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 161), 4, 0), 64, 255)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 255), 4, 0), 64, 255)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 9), 64, 255)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_fd(w(w(w(w(w(clear_slice(s), 1, 256), 2, 0), 3, 80), 4, 1), 64, 255)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_fd(w(w(w(w(w(clear_slice(s), 1, 287), 2, 0), 3, 80), 4, 1), 64, 255)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_fd(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 0)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 0), 64, 254)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_fd(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 0), 64, 127)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_fd(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 0), 64, 255), 65, 80)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_fd(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 0), 64, 255), 74, 128)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_fd(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 0), 64, 255), 143, 191)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_fd(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 160), 4, 0), 64, 255), 223, 153)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 65), 321, 0), 322, 66), 323, 67), 324, 68), 325, 69), 326, 70), 327, 71), 328, 66), 329, 65), 330, 83)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 65), 321, 66), 322, 67), 323, 31), 324, 68), 325, 69), 326, 70), 327, 71), 328, 66), 329, 65), 330, 83)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 65), 321, 66), 322, 67), 323, 68), 324, 69), 325, 70), 326, 71), 327, 127), 328, 66), 329, 65), 330, 83)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 71), 321, 79), 322, 79), 323, 68), 324, 32), 325, 32), 326, 32), 327, 32), 328, 66), 329, 0), 330, 83)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 71), 321, 79), 322, 79), 323, 68), 324, 32), 325, 32), 326, 32), 327, 32), 328, 66), 329, 65), 330, 255)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 84), 324, 89), 325, 80), 326, 69), 327, 32), 328, 66), 329, 65), 330, 83), 331, 4)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 84), 324, 89), 325, 80), 326, 69), 327, 32), 328, 66), 329, 65), 330, 83), 331, 255)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 70), 324, 76), 325, 65), 326, 71), 327, 32), 328, 66), 329, 65), 330, 83), 332, 1)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 70), 324, 76), 325, 65), 326, 71), 327, 32), 328, 66), 329, 65), 330, 83), 332, 85)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 70), 324, 76), 325, 65), 326, 71), 327, 32), 328, 66), 329, 65), 330, 83), 332, 254)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 66), 324, 76), 325, 75), 326, 32), 327, 32), 328, 66), 329, 65), 330, 83), 333, 160)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_fd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_slice(s), 1, 512), 2, 0), 3, 80), 4, 1), 64, 255), 320, 66), 321, 65), 322, 68), 323, 66), 324, 76), 325, 75), 326, 32), 327, 32), 328, 66), 329, 65), 330, 83), 333, 255)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_fd(s);
