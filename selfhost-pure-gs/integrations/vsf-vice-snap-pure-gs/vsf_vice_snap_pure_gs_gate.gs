// GS-CODE-PURE-GS-VSF-VICE-SNAP-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for VICE Snapshot File (.vsf) 37-byte header & flat module-block directory.
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=raw bytes (1 byte/word)
//   Output: [0]=MAGIC(1448300081="VSF1"), [1]=OK, [2]=ERR, [3]=VAL(mod_cnt/pass), [4]=POS/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_pn(b:int) -> int = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;
fn rd_le32_u31(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + (rd_b(s, off + 3) * 16777216);

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1448300081), 1, ok), 2, err), 3, val), 4, e0);

fn clear_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_step, 440, s, 64);

fn bad_sig(s:ints) -> int =
  (rd_b(s, 0) != 86 || rd_b(s, 1) != 73 || rd_b(s, 2) != 67 || rd_b(s, 3) != 69 ||
   rd_b(s, 4) != 32 || rd_b(s, 5) != 83 || rd_b(s, 6) != 110 || rd_b(s, 7) != 97 ||
   rd_b(s, 8) != 112 || rd_b(s, 9) != 115 || rd_b(s, 10) != 104 || rd_b(s, 11) != 111 ||
   rd_b(s, 12) != 116 || rd_b(s, 13) != 32 || rd_b(s, 14) != 70 || rd_b(s, 15) != 105 ||
   rd_b(s, 16) != 108 || rd_b(s, 17) != 101 || rd_b(s, 18) != 26) ? 1 : 0;

fn mach_step(s:ints, i:int, _z:int) -> ints =
  let b = rd_b(s, 21 + i) in
  let saw_nul = g(s, 18) in
  g(s, 16) != 0 ? s :
  (i == 0 && is_print(b) == 0) ? w(s, 16, 6) :
  b == 0 ? w(s, 18, 1) :
  (saw_nul == 1 || is_print(b) == 0) ? w(s, 16, 6) : s;

fn bad_mod_name(s:ints, pos:int) -> int =
  (is_pn(rd_b(s, pos)) == 0 || is_pn(rd_b(s, pos + 1)) == 0 ||
   is_pn(rd_b(s, pos + 2)) == 0 || is_pn(rd_b(s, pos + 3)) == 0 ||
   is_pn(rd_b(s, pos + 4)) == 0 || is_pn(rd_b(s, pos + 5)) == 0 ||
   is_pn(rd_b(s, pos + 6)) == 0 || is_pn(rd_b(s, pos + 7)) == 0 ||
   is_pn(rd_b(s, pos + 8)) == 0 || is_pn(rd_b(s, pos + 9)) == 0 ||
   is_pn(rd_b(s, pos + 10)) == 0 || is_pn(rd_b(s, pos + 11)) == 0 ||
   is_pn(rd_b(s, pos + 12)) == 0 || is_pn(rd_b(s, pos + 13)) == 0 ||
   is_pn(rd_b(s, pos + 14)) == 0 || is_pn(rd_b(s, pos + 15)) == 0) ? 1 : 0;

fn mod_step(s:ints, _i:int, blen:int) -> ints =
  let err = g(s, 16) in
  let pos = g(s, 17) in
  let mcnt = g(s, 19) in
  let b3 = (err == 0 && (pos + 22) <= blen) ? rd_b(s, pos + 21) : 0 in
  let b31 = b3 >= 128 ? 1 : 0 in
  let msz = (err == 0 && (pos + 22) <= blen && b31 == 0) ? rd_le32_u31(s, pos + 18) : 0 in
  (err != 0 || pos == blen) ? s :
  (pos + 22) > blen ? w(s, 16, 7) :
  bad_mod_name(s, pos) == 1 ? w(s, 16, 8) :
  b31 == 1 ? w(s, 16, 9) :
  msz < 22 ? w(s, 16, 10) :
  msz > (blen - pos) ? w(s, 16, 11) :
  w(w(s, 17, pos + msz), 19, mcnt + 1);

fn vsf_fin(s:ints, blen:int) -> ints =
  let err = g(s, 16) in
  let pos = g(s, 17) in
  let mcnt = g(s, 19) in
  err != 0 ? set_res(s, 0, err, 0, pos) :
  pos != blen ? set_res(s, 0, 12, 0, pos) :
  set_res(s, 1, 0, mcnt, pos);

fn verify_mods(s:ints, blen:int) -> ints =
  g(s, 16) != 0 ? set_res(s, 0, g(s, 16), 0, 0) :
  vsf_fin(iterate(mod_step, 16, w(w(s, 17, 37), 19, 0), blen), blen);

fn verify_vsf(s:ints) -> ints =
  let blen = g(s, 1) in
  let maj = rd_b(s, 19) in
  let minv = rd_b(s, 20) in
  (blen < 37 || blen > 4000) ? set_res(s, 0, 2, 0, 0) :
  bad_sig(s) == 1 ? set_res(s, 0, 3, 0, 0) :
  (maj < 1 || maj > 3) ? set_res(s, 0, 4, 0, 0) :
  minv > 9 ? set_res(s, 0, 5, 0, 0) :
  verify_mods(iterate(mach_step, 16, w(w(s, 16, 0), 18, 0), 0), blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 1), 85, 67), 86, 49), 87, 50), 88, 56)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 3), 84, 9), 85, 86), 86, 73), 87, 67), 88, 50), 89, 48)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 65), 86, 65), 87, 65), 88, 65), 89, 65), 90, 65), 91, 65), 92, 65), 93, 65), 94, 65), 95, 65), 96, 65), 97, 65), 98, 65), 99, 65), 100, 65)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 102, 65), 103, 73), 104, 78), 105, 67), 106, 80), 107, 85), 117, 1), 119, 22)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 75), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 67), 102, 54), 103, 52), 104, 77), 105, 69), 106, 77), 119, 38)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 93), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 102, 65), 103, 73), 104, 78), 105, 67), 106, 80), 107, 85), 117, 1), 118, 1), 119, 26), 127, 86), 128, 73), 129, 67), 130, 45), 131, 73), 132, 73), 143, 1), 145, 30)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 109), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 83), 102, 73), 103, 68), 117, 1), 119, 24), 125, 67), 126, 73), 127, 65), 128, 49), 141, 1), 143, 24), 149, 67), 150, 73), 151, 65), 152, 50), 165, 1), 167, 24)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 389), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 119, 22), 123, 77), 141, 22), 145, 77), 163, 22), 167, 77), 185, 22), 189, 77), 207, 22), 211, 77), 229, 22), 233, 77), 251, 22), 255, 77), 273, 22), 277, 77), 295, 22), 299, 77), 317, 22), 321, 77), 339, 22), 343, 77), 361, 22), 365, 77), 383, 22), 387, 77), 405, 22), 409, 77), 427, 22), 431, 77), 449, 22)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 60), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 126), 86, 67), 87, 54), 88, 52), 89, 126), 101, 77), 102, 79), 103, 68), 104, 95), 105, 48), 106, 49), 107, 50), 108, 51), 109, 52), 110, 53), 111, 54), 112, 55), 113, 56), 114, 57), 115, 65), 116, 66), 117, 2), 118, 5), 119, 23)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_vsf(w(clear_buf(s), 1, 0)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 19), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 36), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 4001), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 88), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 27), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 88), 79, 88), 80, 88), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 85, 67), 86, 54), 87, 52)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 4), 85, 67), 86, 54), 87, 52)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 255), 85, 67), 86, 54), 87, 52)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 84, 10), 85, 67), 86, 54), 87, 52)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 84, 255), 85, 67), 86, 54), 87, 52)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 86, 67), 87, 54), 88, 52)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 31), 87, 54), 88, 52)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 88, 127)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 88, 128)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 37), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 89, 88)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 38), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 65)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 58), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 102, 65), 103, 73), 104, 78), 105, 67), 106, 80), 107, 85)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 64), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 79), 102, 75), 117, 1), 119, 22), 123, 83), 124, 72), 125, 79), 126, 82), 127, 84)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 1), 102, 77), 103, 79), 104, 68), 117, 1), 119, 22)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 102, 79), 103, 68), 104, 31), 117, 1), 119, 22)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 102, 79), 103, 68), 104, 127), 117, 1), 119, 22)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 102, 79), 103, 68), 104, 255), 117, 1), 119, 22)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 66), 102, 73), 103, 71), 117, 1), 119, 22), 122, 128)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 66), 102, 73), 103, 71), 117, 1), 119, 255), 120, 255), 121, 255), 122, 255)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 90), 102, 69), 103, 82), 104, 79), 117, 1)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 79), 102, 78), 103, 69), 117, 1), 119, 1)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 83), 102, 72), 103, 79), 104, 82), 105, 84), 117, 1), 119, 21)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 59), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 79), 102, 79), 103, 66), 117, 1), 119, 23)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 63), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 79), 102, 79), 103, 66), 104, 50), 117, 1), 119, 100)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_vsf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_buf(s), 1, 411), 64, 86), 65, 73), 66, 67), 67, 69), 68, 32), 69, 83), 70, 110), 71, 97), 72, 112), 73, 115), 74, 104), 75, 111), 76, 116), 77, 32), 78, 70), 79, 105), 80, 108), 81, 101), 82, 26), 83, 2), 85, 67), 86, 54), 87, 52), 101, 77), 119, 22), 123, 77), 141, 22), 145, 77), 163, 22), 167, 77), 185, 22), 189, 77), 207, 22), 211, 77), 229, 22), 233, 77), 251, 22), 255, 77), 273, 22), 277, 77), 295, 22), 299, 77), 317, 22), 321, 77), 339, 22), 343, 77), 361, 22), 365, 77), 383, 22), 387, 77), 405, 22), 409, 77), 427, 22), 431, 77), 449, 22), 453, 77), 471, 22)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_vsf(s);
