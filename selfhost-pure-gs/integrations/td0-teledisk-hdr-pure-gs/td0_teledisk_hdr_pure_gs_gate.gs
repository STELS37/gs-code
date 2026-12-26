// GS-CODE-PURE-GS-TD0-TELEDISK-HDR-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Sydex TeleDisk .td0 12-byte header & CRC-16 (poly 0xA097).
// Strict linear s:ints, flat iterate(...), no recursion, no bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1413754928="TD00"), [1]=OK, [2]=ERR, [3]=VAL(mode/pass), [4]=CRC16/TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn bxor16(a:int, b:int) -> int = (a | b) - (a & b);

fn set_res(s:ints, ok:int, err:int, val:int, e0:int) -> ints =
  w(w(w(w(w(s, 0, 1413754928), 1, ok), 2, err), 3, val), 4, e0);

// Flat 80-step CRC-16 (MSB-first poly 0xA097=41111, init 0) over bytes 0..9.
fn crc_bit_step(s:ints, i:int, _z:int) -> ints =
  let bidx = i / 8 in
  let bit = i - (bidx * 8) in
  let c0 = g(s, 20) in
  let c1 = bit == 0 ? bxor16(c0, rd_b(s, bidx) * 256) : c0 in
  let shifted = (c1 * 2) & 65535 in
  let c2 = (c1 & 32768) != 0 ? bxor16(shifted, 41111) : shifted in
  w(s, 20, c2);

fn calc_crc16(s:ints) -> ints =
  iterate(crc_bit_step, 80, w(s, 20, 0), 0);

fn finish_td0(s:ints, mode:int, hcrc:int) -> ints =
  let ccrc = g(s, 20) in
  ccrc != hcrc ? set_res(s, 0, 11, 0, ccrc) : set_res(s, 1, 0, mode, ccrc);

fn verify_td0(s:ints) -> ints =
  let blen = g(s, 1) in
  let s0 = rd_b(s, 0) in
  let s1 = rd_b(s, 1) in
  let mode = (s0 == 84 && s1 == 68) ? 1 : (s0 == 116 && s1 == 100) ? 2 : 0 in
  let seq = rd_b(s, 2) in
  let ver = rd_b(s, 4) in
  let rate = rd_b(s, 5) & 127 in
  let dtype = rd_b(s, 6) in
  let step = rd_b(s, 7) & 127 in
  let alloc = rd_b(s, 8) in
  let sides = rd_b(s, 9) in
  let hcrc = rd_b(s, 10) + (rd_b(s, 11) * 256) in
  let err = (blen < 12 || blen > 4000) ? 2 :
            mode == 0 ? 3 :
            seq != 0 ? 4 :
            (ver < 10 || ver > 21) ? 5 :
            rate > 3 ? 6 :
            dtype > 4 ? 7 :
            step > 2 ? 8 :
            alloc > 1 ? 9 :
            (sides != 1 && sides != 2) ? 10 : 0 in
  err != 0 ? set_res(s, 0, err, 0, 0) : finish_td0(calc_crc16(s), mode, hcrc);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 0), 68, 10), 69, 0), 70, 0), 71, 0), 72, 0), 73, 1), 74, 127), 75, 247)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 184), 75, 153)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 116), 65, 100), 66, 0), 67, 171), 68, 21), 69, 0), 70, 4), 71, 0), 72, 1), 73, 2), 74, 58), 75, 102)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 116), 65, 100), 66, 0), 67, 255), 68, 15), 69, 1), 70, 1), 71, 1), 72, 0), 73, 1), 74, 28), 75, 184)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 18), 68, 20), 69, 2), 70, 2), 71, 2), 72, 1), 73, 2), 74, 247), 75, 11)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 52), 68, 18), 69, 3), 70, 3), 71, 0), 72, 0), 73, 2), 74, 233), 75, 95)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 86), 68, 21), 69, 128), 70, 4), 71, 128), 72, 1), 73, 2), 74, 52), 75, 126)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 116), 65, 100), 66, 0), 67, 120), 68, 21), 69, 131), 70, 4), 71, 130), 72, 0), 73, 1), 74, 38), 75, 170)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 16), 64, 84), 65, 68), 66, 0), 67, 154), 68, 11), 69, 0), 70, 0), 71, 1), 72, 1), 73, 2), 74, 61), 75, 153), 76, 1), 77, 0), 78, 0), 79, 0)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 13), 64, 116), 65, 100), 66, 0), 67, 188), 68, 10), 69, 3), 70, 4), 71, 2), 72, 1), 73, 1), 74, 227), 75, 134), 76, 255)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 222), 68, 19), 69, 1), 70, 3), 71, 2), 72, 0), 73, 2), 74, 0), 75, 213)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 116), 65, 100), 66, 0), 67, 1), 68, 21), 69, 2), 70, 1), 71, 0), 72, 1), 73, 2), 74, 104), 75, 120)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_td0(w(s, 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_td0(w(w(s, 1, 1), 64, 84)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 11), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 184)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 4001), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 184), 75, 153)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 100), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 5), 75, 121)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 116), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 61), 75, 30)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 88), 65, 88), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 132), 75, 44)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 0), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 62), 75, 104)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 1), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 0), 75, 107)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 2), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 95), 75, 220)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 255), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 72), 75, 108)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 0), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 69), 75, 126)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 9), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 23), 75, 230)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 22), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 28), 75, 7)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 255), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 24), 75, 35)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 4), 70, 4), 71, 0), 72, 0), 73, 2), 74, 234), 75, 29)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 7), 70, 4), 71, 0), 72, 0), 73, 2), 74, 156), 75, 174)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 132), 70, 4), 71, 0), 72, 0), 73, 2), 74, 169), 75, 184)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 255), 70, 4), 71, 0), 72, 0), 73, 2), 74, 130), 75, 144)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 5), 71, 0), 72, 0), 73, 2), 74, 228), 75, 143)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 10), 71, 0), 72, 0), 73, 2), 74, 144), 75, 94)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 255), 71, 0), 72, 0), 73, 2), 74, 68), 75, 2)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 3), 72, 0), 73, 2), 74, 4), 75, 146)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 131), 72, 0), 73, 2), 74, 42), 75, 153)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 255), 72, 0), 73, 2), 74, 141), 75, 9)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 2), 73, 2), 74, 170), 75, 186)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 255), 73, 2), 74, 62), 75, 11)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 0), 74, 1), 75, 120)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 3), 74, 47), 75, 57)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 255), 74, 134), 75, 136)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 84), 65, 68), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 185), 75, 153)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  w(w(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_td0(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 1, 12), 64, 116), 65, 100), 66, 0), 67, 90), 68, 21), 69, 0), 70, 4), 71, 0), 72, 0), 73, 2), 74, 128), 75, 126)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  set_res(s, all_ok, all_ok == 1 ? 0 : 99, pc, tc);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(w(w(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_td0(s);
