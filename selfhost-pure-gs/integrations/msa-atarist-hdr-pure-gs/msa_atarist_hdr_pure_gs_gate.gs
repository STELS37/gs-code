// GS-CODE-PURE-GS-MSA-ATARIST-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Atari ST Magic Shadow Archiver (.msa 0x0E0F) 10-byte BE header & track blocks.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(3599=0x0E0F), [1]=OK, [2]=ERR, [3]=VAL(nblocks), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u16be(s:ints, off:int) -> int =
  (rd_b(s, off) * 256) + rd_b(s, off + 1);

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 3599), 1, ok), 2, err), 3, val);

fn __clr_buf(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

// Scratch slots during walk:
//   [10]=pos, [11]=max_dlen, [14]=walk_err, [15]=blen
fn __msa_step(s:ints, i:int) -> ints =
  let cur_err = g(s, 14) in
  cur_err != 0 ? s :
  let pos = g(s, 10) in
  let max_d = g(s, 11) in
  let blen = g(s, 15) in
  (pos + 2 > blen) ? ints_set(s, 14, 8) :
  let dlen = rd_u16be(s, pos) in
  let rem = blen - (pos + 2) in
  (dlen < 1 || dlen > max_d) ? ints_set(s, 14, 9) :
  dlen > rem ? ints_set(s, 14, 10) :
  ints_set(s, 10, pos + 2 + dlen);

fn __msa_fin(s:ints, nblocks:int) -> ints =
  let werr = g(s, 14) in
  let pos = g(s, 10) in
  let blen = g(s, 15) in
  let err = werr != 0 ? werr :
            pos != blen ? 11 : 0 in
  err != 0 ? set_res(s, 0, err, 0) : set_res(s, 1, 0, nblocks);

fn verify_msa_walk(s:ints, nblocks:int, max_d:int, blen:int) -> ints =
  __msa_fin(iterate(__msa_step, nblocks, ints_set(ints_set(ints_set(ints_set(s, 10, 10), 11, max_d), 14, 0), 15, blen)), nblocks);

fn verify_msa(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic = rd_u16be(s, 0) in
  let spt = rd_u16be(s, 2) in
  let sides = rd_u16be(s, 4) in
  let st = rd_u16be(s, 6) in
  let et = rd_u16be(s, 8) in
  let nblocks = (et - st + 1) * (sides + 1) in
  let pre_err = blen < 10 ? 1 :
                magic != 3599 ? 2 :
                (spt < 1 || spt > 24) ? 3 :
                (sides != 0 && sides != 1) ? 4 :
                st > 85 ? 5 :
                (et < st || et > 85) ? 6 :
                nblocks > 32 ? 7 : 0 in
  pre_err != 0 ? set_res(s, 0, pre_err, 0) : verify_msa_walk(s, nblocks, spt * 512, blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 1), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 4), 76, 1), 77, 2), 78, 3), 79, 4), 1, 16)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 24), 68, 0), 69, 0), 70, 0), 71, 85), 72, 0), 73, 85), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 77, 0), 78, 4), 79, 1), 80, 2), 81, 3), 82, 4), 1, 19)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 10), 72, 0), 73, 11), 74, 0), 75, 1), 76, 170), 77, 0), 78, 4), 79, 1), 80, 2), 81, 3), 82, 4), 1, 19)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 10), 68, 0), 69, 1), 70, 0), 71, 5), 72, 0), 73, 6), 74, 0), 75, 1), 76, 170), 77, 0), 78, 4), 79, 1), 80, 2), 81, 3), 82, 4), 83, 0), 84, 1), 85, 170), 86, 0), 87, 4), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 8) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 11), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 3), 74, 0), 75, 1), 76, 170), 77, 0), 78, 1), 79, 170), 80, 0), 81, 1), 82, 170), 83, 0), 84, 1), 85, 170), 86, 0), 87, 1), 88, 170), 89, 0), 90, 1), 91, 170), 92, 0), 93, 1), 94, 170), 95, 0), 96, 1), 97, 170), 1, 34)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 18), 68, 0), 69, 1), 70, 0), 71, 70), 72, 0), 73, 77), 74, 0), 75, 1), 76, 170), 77, 0), 78, 1), 79, 170), 80, 0), 81, 1), 82, 170), 83, 0), 84, 1), 85, 170), 86, 0), 87, 1), 88, 170), 89, 0), 90, 1), 91, 170), 92, 0), 93, 1), 94, 170), 95, 0), 96, 1), 97, 170), 98, 0), 99, 1), 100, 170), 101, 0), 102, 1), 103, 170), 104, 0), 105, 1), 106, 170), 107, 0), 108, 1), 109, 170), 110, 0), 111, 1), 112, 170), 113, 0), 114, 1), 115, 170), 116, 0), 117, 1), 118, 170), 119, 0), 120, 1), 121, 170), 1, 58)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 15), 74, 0), 75, 1), 76, 170), 77, 0), 78, 1), 79, 170), 80, 0), 81, 1), 82, 170), 83, 0), 84, 1), 85, 170), 86, 0), 87, 1), 88, 170), 89, 0), 90, 1), 91, 170), 92, 0), 93, 1), 94, 170), 95, 0), 96, 1), 97, 170), 98, 0), 99, 1), 100, 170), 101, 0), 102, 1), 103, 170), 104, 0), 105, 1), 106, 170), 107, 0), 108, 1), 109, 170), 110, 0), 111, 1), 112, 170), 113, 0), 114, 1), 115, 170), 116, 0), 117, 1), 118, 170), 119, 0), 120, 1), 121, 170), 122, 0), 123, 1), 124, 170), 125, 0), 126, 1), 127, 170), 128, 0), 129, 1), 130, 170), 131, 0), 132, 1), 133, 170), 134, 0), 135, 1), 136, 170), 137, 0), 138, 1), 139, 170), 140, 0), 141, 1), 142, 170), 143, 0), 144, 1), 145, 170), 146, 0), 147, 1), 148, 170), 149, 0), 150, 1), 151, 170), 152, 0), 153, 1), 154, 170), 155, 0), 156, 1), 157, 170), 158, 0), 159, 1), 160, 170), 161, 0), 162, 1), 163, 170), 164, 0), 165, 1), 166, 170), 167, 0), 168, 1), 169, 170), 1, 106)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 54), 72, 0), 73, 85), 74, 0), 75, 1), 76, 170), 77, 0), 78, 1), 79, 170), 80, 0), 81, 1), 82, 170), 83, 0), 84, 1), 85, 170), 86, 0), 87, 1), 88, 170), 89, 0), 90, 1), 91, 170), 92, 0), 93, 1), 94, 170), 95, 0), 96, 1), 97, 170), 98, 0), 99, 1), 100, 170), 101, 0), 102, 1), 103, 170), 104, 0), 105, 1), 106, 170), 107, 0), 108, 1), 109, 170), 110, 0), 111, 1), 112, 170), 113, 0), 114, 1), 115, 170), 116, 0), 117, 1), 118, 170), 119, 0), 120, 1), 121, 170), 122, 0), 123, 1), 124, 170), 125, 0), 126, 1), 127, 170), 128, 0), 129, 1), 130, 170), 131, 0), 132, 1), 133, 170), 134, 0), 135, 1), 136, 170), 137, 0), 138, 1), 139, 170), 140, 0), 141, 1), 142, 170), 143, 0), 144, 1), 145, 170), 146, 0), 147, 1), 148, 170), 149, 0), 150, 1), 151, 170), 152, 0), 153, 1), 154, 170), 155, 0), 156, 1), 157, 170), 158, 0), 159, 1), 160, 170), 161, 0), 162, 1), 163, 170), 164, 0), 165, 1), 166, 170), 167, 0), 168, 1), 169, 170), 1, 106)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 600, s), 64, 14), 65, 15), 67, 1), 74, 2), 1, 524)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 24), 68, 0), 69, 0), 70, 0), 71, 40), 72, 0), 73, 40), 74, 0), 75, 3), 76, 85), 77, 102), 78, 119), 1, 15)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 2)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 8)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 9)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 14), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 15), 65, 14), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 255), 65, 255), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 25), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 255), 67, 255), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 2), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 255), 69, 255), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 86), 72, 0), 73, 86), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 100), 72, 0), 73, 100), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 5), 72, 0), 73, 4), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 86), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 85), 72, 0), 73, 86), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 32), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 16), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 1, 10)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 1, 11)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 1, 13)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 1, 12)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 1), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 2), 75, 1), 1, 12)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 24), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 48), 75, 1), 1, 12)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 2), 76, 1), 1, 13)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 77, 0), 78, 3), 79, 1), 80, 2), 1, 17)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 1, 12)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 77, 0), 1, 14)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 1), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 77, 0), 78, 4), 79, 1), 80, 2), 81, 3), 82, 4), 83, 88), 84, 89), 85, 90), 1, 22)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_msa(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 14), 65, 15), 66, 0), 67, 9), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 1), 76, 170), 77, 255), 1, 14)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 3599), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_msa(s);
