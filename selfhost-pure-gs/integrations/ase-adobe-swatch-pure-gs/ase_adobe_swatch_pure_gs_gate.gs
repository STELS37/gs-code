// GS-CODE-PURE-GS-ASE-ADOBE-SWATCH-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Adobe Swatch Exchange (.ase "ASEF") binary palette header & block stream.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1095976262="ASEF"), [1]=OK, [2]=ERR, [3]=VAL(num_blocks), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u16be(s:ints, off:int) -> int =
  (rd_b(s, off) * 256) + rd_b(s, off + 1);

fn rd_u31be(s:ints, off:int) -> int =
  ((rd_b(s, off) & 127) * 16777216) + (rd_b(s, off + 1) * 65536) + (rd_b(s, off + 2) * 256) + rd_b(s, off + 3);

fn has_hi_bit_be(s:ints, off:int) -> int =
  (rd_b(s, off) & 128) != 0 ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1095976262), 1, ok), 2, err), 3, val);

// Scratch slots during walk:
//   [10] = pos
//   [11] = group_depth
//   [14] = walk_err
//   [15] = blen
fn __ase_step(s:ints, i:int) -> ints =
  let cur_err = g(s, 14) in
  cur_err != 0 ? s :
  let pos = g(s, 10) in
  let depth = g(s, 11) in
  let blen = g(s, 15) in
  (pos + 6 > blen) ? ints_set(s, 14, 5) :
  let btype = rd_u16be(s, pos) in
  let len_hi = has_hi_bit_be(s, pos + 2) in
  let bsz = rd_u31be(s, pos + 2) in
  let type_ok = (btype == 1 || btype == 49153 || btype == 49154) ? 1 : 0 in
  let rem = blen - (pos + 6) in
  type_ok == 0 ? ints_set(s, 14, 6) :
  len_hi != 0 ? ints_set(s, 14, 7) :
  bsz > rem ? ints_set(s, 14, 8) :
  (btype == 49153 && depth + 1 > 4) ? ints_set(s, 14, 9) :
  (btype == 49154 && depth == 0) ? ints_set(s, 14, 10) :
  (btype == 49154 && bsz != 0) ? ints_set(s, 14, 11) :
  let ndepth = btype == 49153 ? (depth + 1) : (btype == 49154 ? (depth - 1) : depth) in
  ints_set(ints_set(s, 10, pos + 6 + bsz), 11, ndepth);

fn __ase_fin(s:ints, nblk:int) -> ints =
  let werr = g(s, 14) in
  let pos = g(s, 10) in
  let depth = g(s, 11) in
  let blen = g(s, 15) in
  let err = werr != 0 ? werr :
            depth != 0 ? 12 :
            pos != blen ? 13 : 0 in
  err != 0 ? set_res(s, 0, err, 0) : set_res(s, 1, 0, nblk);

fn verify_ase_walk(s:ints, nblk:int, blen:int) -> ints =
  __ase_fin(iterate(__ase_step, nblk, ints_set(ints_set(ints_set(ints_set(s, 10, 12), 11, 0), 14, 0), 15, blen)), nblk);

fn verify_ase(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 65 && rd_b(s, 1) == 83 && rd_b(s, 2) == 69 && rd_b(s, 3) == 70) ? 1 : 0 in
  let maj = rd_u16be(s, 4) in
  let minv = rd_u16be(s, 6) in
  let nb_hi = has_hi_bit_be(s, 8) in
  let nblk = rd_u31be(s, 8) in
  let pre_err = blen < 12 ? 1 :
                magic_ok == 0 ? 2 :
                (maj != 1 || minv != 0) ? 3 :
                (nb_hi != 0 || nblk < 1 || nblk > 32) ? 4 : 0 in
  pre_err != 0 ? set_res(s, 0, pre_err, 0) : verify_ase_walk(s, nblk, blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 4), 82, 82), 83, 71), 84, 66), 85, 32), 86, 0), 87, 1), 88, 0), 89, 0), 90, 0), 91, 4), 92, 82), 93, 71), 94, 66), 95, 32), 1, 32)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 2), 86, 0), 87, 0), 88, 0), 89, 0), 1, 26)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 3), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 0), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 192), 93, 2), 94, 0), 95, 0), 96, 0), 97, 0), 1, 34)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 5), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 0), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 0), 93, 1), 94, 0), 95, 0), 96, 0), 97, 4), 98, 82), 99, 71), 100, 66), 101, 32), 102, 192), 103, 2), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 1), 110, 0), 111, 0), 112, 0), 113, 2), 114, 0), 115, 0), 1, 52)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 5), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 0), 93, 1), 94, 0), 95, 0), 96, 0), 97, 2), 98, 0), 99, 0), 100, 192), 101, 2), 102, 0), 103, 0), 104, 0), 105, 0), 106, 192), 107, 2), 108, 0), 109, 0), 110, 0), 111, 0), 1, 48)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 9) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 9), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 192), 93, 1), 94, 0), 95, 0), 96, 0), 97, 2), 98, 0), 99, 0), 100, 192), 101, 1), 102, 0), 103, 0), 104, 0), 105, 2), 106, 0), 107, 0), 108, 0), 109, 1), 110, 0), 111, 0), 112, 0), 113, 2), 114, 0), 115, 0), 116, 192), 117, 2), 118, 0), 119, 0), 120, 0), 121, 0), 122, 192), 123, 2), 124, 0), 125, 0), 126, 0), 127, 0), 128, 192), 129, 2), 130, 0), 131, 0), 132, 0), 133, 0), 134, 192), 135, 2), 136, 0), 137, 0), 138, 0), 139, 0), 1, 76)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 0), 1, 18)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 0), 82, 192), 83, 2), 84, 0), 85, 0), 86, 0), 87, 0), 1, 24)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 6), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 0), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 192), 93, 2), 94, 0), 95, 0), 96, 0), 97, 0), 98, 192), 99, 1), 100, 0), 101, 0), 102, 0), 103, 2), 104, 0), 105, 0), 106, 0), 107, 1), 108, 0), 109, 0), 110, 0), 111, 4), 112, 82), 113, 71), 114, 66), 115, 32), 116, 192), 117, 2), 118, 0), 119, 0), 120, 0), 121, 0), 1, 58)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 16), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 1), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 1), 90, 0), 91, 0), 92, 0), 93, 0), 94, 0), 95, 1), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 101, 1), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 1), 108, 0), 109, 0), 110, 0), 111, 0), 112, 0), 113, 1), 114, 0), 115, 0), 116, 0), 117, 0), 118, 0), 119, 1), 120, 0), 121, 0), 122, 0), 123, 0), 124, 0), 125, 1), 126, 0), 127, 0), 128, 0), 129, 0), 130, 0), 131, 1), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 1), 138, 0), 139, 0), 140, 0), 141, 0), 142, 0), 143, 1), 144, 0), 145, 0), 146, 0), 147, 0), 148, 0), 149, 1), 150, 0), 151, 0), 152, 0), 153, 0), 154, 0), 155, 1), 156, 0), 157, 0), 158, 0), 159, 0), 160, 0), 161, 1), 162, 0), 163, 0), 164, 0), 165, 0), 166, 0), 167, 1), 168, 0), 169, 0), 170, 0), 171, 0), 1, 108)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 32), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 1), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 1), 90, 0), 91, 0), 92, 0), 93, 0), 94, 0), 95, 1), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 101, 1), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 1), 108, 0), 109, 0), 110, 0), 111, 0), 112, 0), 113, 1), 114, 0), 115, 0), 116, 0), 117, 0), 118, 0), 119, 1), 120, 0), 121, 0), 122, 0), 123, 0), 124, 0), 125, 1), 126, 0), 127, 0), 128, 0), 129, 0), 130, 0), 131, 1), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 1), 138, 0), 139, 0), 140, 0), 141, 0), 142, 0), 143, 1), 144, 0), 145, 0), 146, 0), 147, 0), 148, 0), 149, 1), 150, 0), 151, 0), 152, 0), 153, 0), 154, 0), 155, 1), 156, 0), 157, 0), 158, 0), 159, 0), 160, 0), 161, 1), 162, 0), 163, 0), 164, 0), 165, 0), 166, 0), 167, 1), 168, 0), 169, 0), 170, 0), 171, 0), 172, 0), 173, 1), 174, 0), 175, 0), 176, 0), 177, 0), 178, 0), 179, 1), 180, 0), 181, 0), 182, 0), 183, 0), 184, 0), 185, 1), 186, 0), 187, 0), 188, 0), 189, 0), 190, 0), 191, 1), 192, 0), 193, 0), 194, 0), 195, 0), 196, 0), 197, 1), 198, 0), 199, 0), 200, 0), 201, 0), 202, 0), 203, 1), 204, 0), 205, 0), 206, 0), 207, 0), 208, 0), 209, 1), 210, 0), 211, 0), 212, 0), 213, 0), 214, 0), 215, 1), 216, 0), 217, 0), 218, 0), 219, 0), 220, 0), 221, 1), 222, 0), 223, 0), 224, 0), 225, 0), 226, 0), 227, 1), 228, 0), 229, 0), 230, 0), 231, 0), 232, 0), 233, 1), 234, 0), 235, 0), 236, 0), 237, 0), 238, 0), 239, 1), 240, 0), 241, 0), 242, 0), 243, 0), 244, 0), 245, 1), 246, 0), 247, 0), 248, 0), 249, 0), 250, 0), 251, 1), 252, 0), 253, 0), 254, 0), 255, 0), 256, 0), 257, 1), 258, 0), 259, 0), 260, 0), 261, 0), 262, 0), 263, 1), 264, 0), 265, 0), 266, 0), 267, 0), 1, 204)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 4)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 8)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 11)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 71), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 97), 65, 115), 66, 101), 67, 102), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 66, 0), 67, 0), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 2), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 1), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 1, 12)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 33), 1, 12)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 128), 73, 0), 74, 0), 75, 1), 1, 12)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 1, 15)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 1, 18)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 2), 78, 0), 79, 0), 80, 0), 81, 0), 1, 18)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 192), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 1, 18)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 128), 79, 0), 80, 0), 81, 0), 1, 18)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 192), 77, 1), 78, 128), 79, 0), 80, 0), 81, 4), 1, 18)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 3), 82, 0), 83, 0), 1, 20)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 0), 85, 1), 86, 0), 87, 0), 88, 0), 89, 4), 90, 82), 91, 71), 92, 66), 1, 29)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 10), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 192), 93, 1), 94, 0), 95, 0), 96, 0), 97, 2), 98, 0), 99, 0), 100, 192), 101, 1), 102, 0), 103, 0), 104, 0), 105, 2), 106, 0), 107, 0), 108, 192), 109, 1), 110, 0), 111, 0), 112, 0), 113, 2), 114, 0), 115, 0), 116, 192), 117, 2), 118, 0), 119, 0), 120, 0), 121, 0), 122, 192), 123, 2), 124, 0), 125, 0), 126, 0), 127, 0), 128, 192), 129, 2), 130, 0), 131, 0), 132, 0), 133, 0), 134, 192), 135, 2), 136, 0), 137, 0), 138, 0), 139, 0), 140, 192), 141, 2), 142, 0), 143, 0), 144, 0), 145, 0), 1, 82)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 5), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 192), 93, 1), 94, 0), 95, 0), 96, 0), 97, 2), 98, 0), 99, 0), 100, 192), 101, 1), 102, 0), 103, 0), 104, 0), 105, 2), 106, 0), 107, 0), 108, 192), 109, 1), 110, 0), 111, 0), 112, 0), 113, 2), 114, 0), 115, 0), 1, 52)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 192), 77, 2), 78, 0), 79, 0), 80, 0), 81, 0), 1, 18)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 3), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 2), 86, 0), 87, 0), 88, 0), 89, 0), 90, 192), 91, 2), 92, 0), 93, 0), 94, 0), 95, 0), 1, 32)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 2), 86, 0), 87, 0), 88, 0), 89, 1), 90, 0), 1, 27)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 2), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 1, 28)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 1, 20)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 4), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 0), 85, 1), 86, 0), 87, 0), 88, 0), 89, 2), 90, 0), 91, 0), 92, 192), 93, 1), 94, 0), 95, 0), 96, 0), 97, 2), 98, 0), 99, 0), 100, 192), 101, 2), 102, 0), 103, 0), 104, 0), 105, 0), 1, 42)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 0), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 0), 1, 21)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_ase(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 65), 65, 83), 66, 69), 67, 70), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 192), 77, 1), 78, 0), 79, 0), 80, 0), 81, 2), 82, 0), 83, 0), 84, 192), 85, 2), 86, 0), 87, 0), 88, 0), 89, 0), 90, 65), 91, 66), 92, 67), 93, 68), 1, 30)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1095976262), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_ase(s);
