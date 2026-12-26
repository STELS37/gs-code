// GS-CODE-PURE-GS-DC42-MAC-DISKCOPY-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Apple DiskCopy 4.2 (.dc42) 84-byte floppy disk image header.
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=84-byte header (1 byte/word)
//   Output: [0]=MAGIC(1145254962="DC42"), [1]=OK, [2]=ERR, [3]=VAL(encoding/pass), [4]=DATA_SIZE/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn rd_be32_u31(s:ints, off:int) -> int =
  (rd_b(s, off) * 16777216) + (rd_b(s, off + 1) * 65536) + (rd_b(s, off + 2) * 256) + rd_b(s, off + 3);
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_ok_fmt(f:int) -> int = (f == 2 || f == 18 || f == 34 || f == 36) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1145254962), 1, ok), 2, err), 3, val), 4, e0);

fn clear_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_hdr(s:ints) -> ints = iterate(clear_step, 84, s, 64);

fn name_step(s:ints, i:int, _z:int) -> ints =
  let bad = is_print(rd_b(s, 1 + i)) == 0 ? 1 : 0 in
  (g(s, 16) != 0 || bad == 0) ? s : w(s, 16, 4);

fn verify_after_name(s:ints, blen:int) -> ints =
  let nerr = g(s, 16) in
  let db0 = rd_b(s, 64) in
  let tb0 = rd_b(s, 68) in
  let b31 = (db0 >= 128 || tb0 >= 128) ? 1 : 0 in
  let dsz = b31 == 1 ? 0 : rd_be32_u31(s, 64) in
  let tsz = b31 == 1 ? 0 : rd_be32_u31(s, 68) in
  let exp_tsz = (dsz / 512) * 12 in
  let enc = rd_b(s, 80) in
  let fmt = rd_b(s, 81) in
  let mg0 = rd_b(s, 82) in
  let mg1 = rd_b(s, 83) in
  let sz_ok = (b31 == 0 && dsz <= (blen - 84) && (blen - 84 - dsz) == tsz) ? 1 : 0 in
  let err = nerr != 0 ? nerr :
            b31 == 1 ? 5 :
            (dsz < 512 || (dsz & 511) != 0) ? 6 :
            (tsz != 0 && tsz != exp_tsz) ? 7 :
            enc > 3 ? 8 :
            is_ok_fmt(fmt) == 0 ? 9 :
            (mg0 != 1 || mg1 != 0) ? 10 :
            sz_ok == 0 ? 11 : 0 in
  err != 0 ? set_res(s, 0, err, 0, 0) : set_res(s, 1, 0, enc, dsz);

fn verify_dc42(s:ints) -> ints =
  let blen = g(s, 1) in
  let nlen = rd_b(s, 0) in
  blen < 84 ? set_res(s, 0, 2, 0, 0) :
  (nlen < 1 || nlen > 63) ? set_res(s, 0, 3, 0, 0) :
  verify_after_name(iterate(name_step, nlen, w(s, 16, 0), 0), blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 409684), 64, 12), 65, 83), 66, 121), 67, 115), 68, 116), 69, 101), 70, 109), 71, 32), 72, 54), 73, 46), 74, 48), 75, 46), 76, 56), 129, 6), 130, 64), 145, 2), 146, 1)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 419284), 64, 12), 65, 83), 66, 121), 67, 115), 68, 116), 69, 101), 70, 109), 71, 32), 72, 54), 73, 46), 74, 48), 75, 46), 76, 56), 129, 6), 130, 64), 134, 37), 135, 128), 145, 2), 146, 1)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 12), 65, 83), 66, 121), 67, 115), 68, 116), 69, 101), 70, 109), 71, 32), 72, 55), 73, 46), 74, 53), 75, 46), 76, 51), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 838484), 64, 12), 65, 83), 66, 121), 67, 115), 68, 116), 69, 101), 70, 109), 71, 32), 72, 55), 73, 46), 74, 53), 75, 46), 76, 51), 129, 12), 130, 128), 134, 75), 144, 1), 145, 34), 146, 1)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 737364), 64, 7), 65, 80), 66, 67), 67, 32), 68, 55), 69, 50), 70, 48), 71, 75), 129, 11), 130, 64), 144, 2), 145, 18), 146, 1)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 1474644), 64, 9), 65, 77), 66, 97), 67, 99), 68, 32), 69, 49), 70, 46), 71, 52), 72, 52), 73, 77), 129, 22), 130, 128), 144, 3), 145, 36), 146, 1)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_dc42(w(w(w(w(w(w(clear_hdr(s), 1, 596), 64, 1), 65, 65), 130, 2), 145, 2), 146, 1)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_dc42(w(w(w(w(w(w(w(clear_hdr(s), 1, 608), 64, 1), 65, 66), 130, 2), 135, 12), 145, 2), 146, 1)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 596), 64, 63), 65, 126), 66, 126), 67, 126), 68, 126), 69, 126), 70, 126), 71, 126), 72, 126), 73, 126), 74, 126), 75, 126), 76, 126), 77, 126), 78, 126), 79, 126), 80, 126), 81, 126), 82, 126), 83, 126), 84, 126), 85, 126), 86, 126), 87, 126), 88, 126), 89, 126), 90, 126), 91, 126), 92, 126), 93, 126), 94, 126), 95, 126), 96, 126), 97, 126), 98, 126), 99, 126), 100, 126), 101, 126), 102, 126), 103, 126), 104, 126), 105, 126), 106, 126), 107, 126), 108, 126), 109, 126), 110, 126), 111, 126), 112, 126), 113, 126), 114, 126), 115, 126), 116, 126), 117, 126), 118, 126), 119, 126), 120, 126), 121, 126), 122, 126), 123, 126), 124, 126), 125, 126), 126, 126), 127, 126), 130, 2), 144, 1), 145, 34), 146, 1)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 1132), 64, 10), 65, 32), 66, 32), 67, 32), 68, 32), 69, 32), 70, 32), 71, 32), 72, 32), 73, 32), 74, 32), 130, 4), 135, 24), 136, 18), 137, 52), 138, 86), 139, 120), 141, 171), 142, 205), 143, 239), 144, 2), 145, 18), 146, 1)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 0), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 40), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 83), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_dc42(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 64), 65, 65), 66, 65), 67, 65), 68, 65), 69, 65), 70, 65), 71, 65), 72, 65), 73, 65), 74, 65), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 255), 65, 65), 66, 65), 67, 65), 68, 65), 69, 65), 70, 65), 71, 65), 72, 65), 73, 65), 74, 65), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 5), 66, 68), 67, 105), 68, 115), 69, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 5), 65, 68), 66, 105), 67, 31), 68, 115), 69, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 5), 65, 68), 66, 105), 67, 115), 68, 107), 69, 127), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 5), 65, 68), 66, 128), 67, 105), 68, 115), 69, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 5), 65, 68), 66, 105), 67, 115), 68, 107), 69, 255), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 100), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 128, 128), 130, 2), 144, 1), 145, 34), 146, 1)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 600), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 132, 128), 144, 1), 145, 34), 146, 1)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 84), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 144, 1), 145, 34), 146, 1)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 595), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 1), 131, 255), 144, 1), 145, 34), 146, 1)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 597), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 131, 1), 144, 1), 145, 34), 146, 1)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 409685), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 6), 130, 64), 131, 1), 144, 1), 145, 34), 146, 1)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 597), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 135, 1), 144, 1), 145, 34), 146, 1)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 607), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 135, 11), 144, 1), 145, 34), 146, 1)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 609), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 135, 13), 144, 1), 145, 34), 146, 1)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 410683), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 6), 130, 64), 134, 3), 135, 231), 144, 1), 145, 34), 146, 1)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 4), 145, 34), 146, 1)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 255), 145, 34), 146, 1)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 146, 1)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 1), 146, 1)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 3), 146, 1)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 35), 146, 1)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 255), 146, 1)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34), 147, 1)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 1), 147, 1)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 819284), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 129, 12), 130, 128), 144, 1), 145, 34), 146, 255), 147, 255)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 595), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 144, 1), 145, 34), 146, 1)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_dc42(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clear_hdr(s), 1, 609), 64, 14), 65, 77), 66, 97), 67, 99), 68, 105), 69, 110), 70, 116), 71, 111), 72, 115), 73, 104), 74, 32), 75, 68), 76, 105), 77, 115), 78, 107), 130, 2), 135, 12), 144, 1), 145, 34), 146, 1)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_dc42(s);
