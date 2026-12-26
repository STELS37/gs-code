// GS-CODE-PURE-GS-CDI-DISCJUGGLER-HDR-PURE-GS
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Padus DiscJuggler (.cdi) v2.0/v3.0/v3.5 8-byte footer descriptor & header block.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1128548657="CDI1"), [1]=OK, [2]=ERR, [3]=VAL(ver/pass), [4]=EXTRA0(hdr_pos/total), [5]=SESS, [6]=TRK, [7]=OFF

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;
fn rd_u16le(s:ints, off:int) -> int = rd_b(s, off) + (rd_b(s, off + 1) * 256);

fn set_res(s:ints, ok:int, err:int, val:int, e0:int, e1:int, e2:int, e3:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1128548657), 1, ok), 2, err), 3, val), 4, e0), 5, e1), 6, e2), 7, e3);

fn parse_ver(s:ints, blen:int) -> int =
  let f = blen - 8 in
  let b0 = rd_b(s, f) in
  let b1 = rd_b(s, f + 1) in
  let b2 = rd_b(s, f + 2) in
  let b3 = rd_b(s, f + 3) in
  (b1 != 0 || b2 != 0 || b3 != 128) ? 0 :
  b0 == 4 ? 20 :
  b0 == 5 ? 30 :
  b0 == 6 ? 35 : 0;

fn verify_cdi(s:ints) -> ints =
  let blen = g(s, 1) in
  let len_bad = (blen < 12 || blen > 4000) ? 1 : 0 in
  let ver = len_bad == 1 ? 0 : parse_ver(s, blen) in
  let b3 = len_bad == 1 ? 0 : rd_b(s, blen - 1) in
  let bit31 = b3 >= 128 ? 1 : 0 in
  let f = len_bad == 1 ? 0 : blen - 4 in
  let off = (len_bad == 1 || bit31 == 1) ? 0 : (rd_b(s, f) + (rd_b(s, f + 1) * 256) + (rd_b(s, f + 2) * 65536) + (b3 * 16777216)) in
  let is_v35 = ver == 35 ? 1 : 0 in
  let oob_v35 = (off > (blen - 8) || off < 12) ? 1 : 0 in
  let oob_v23 = (off >= blen || (off + 4) > (blen - 8)) ? 1 : 0 in
  let off_oob = is_v35 == 1 ? oob_v35 : oob_v23 in
  let hdr_pos = (len_bad == 1 || ver == 0 || bit31 == 1 || off <= 0 || off_oob == 1) ? 0 : (is_v35 == 1 ? (blen - off) : off) in
  let sess = (len_bad == 1 || ver == 0 || bit31 == 1 || off <= 0 || off_oob == 1) ? 0 : rd_u16le(s, hdr_pos) in
  let trk = (len_bad == 1 || ver == 0 || bit31 == 1 || off <= 0 || off_oob == 1) ? 0 : rd_u16le(s, hdr_pos + 2) in
  let err = len_bad == 1 ? 2 :
            ver == 0 ? 3 :
            bit31 == 1 ? 5 :
            off <= 0 ? 4 :
            off_oob == 1 ? 6 :
            (sess < 1 || sess > 99) ? 7 :
            (trk < 1 || trk > 99) ? 8 : 0 in
  err != 0 ? set_res(s, 0, err, ver, hdr_pos, sess, trk, off) : set_res(s, 1, 0, ver, hdr_pos, sess, trk, off);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints = __t_fin_0(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 24), 80, 4), 81, 0), 82, 0), 83, 128), 84, 1), 85, 0), 86, 0), 87, 0), 65, 1), 66, 0), 67, 1), 68, 0)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints = __t_fin_1(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 64), 120, 4), 121, 0), 122, 0), 123, 128), 124, 16), 125, 0), 126, 0), 127, 0), 80, 2), 81, 0), 82, 5), 83, 0)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints = __t_fin_2(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 24), 80, 5), 81, 0), 82, 0), 83, 128), 84, 1), 85, 0), 86, 0), 87, 0), 65, 1), 66, 0), 67, 1), 68, 0)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints = __t_fin_3(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 128), 184, 5), 185, 0), 186, 0), 187, 128), 188, 32), 189, 0), 190, 0), 191, 0), 96, 1), 97, 0), 98, 12), 99, 0)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints = __t_fin_4(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 24), 80, 6), 81, 0), 82, 0), 83, 128), 84, 12), 85, 0), 86, 0), 87, 0), 76, 1), 77, 0), 78, 1), 79, 0)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints = __t_fin_5(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 100), 156, 6), 157, 0), 158, 0), 159, 128), 160, 40), 161, 0), 162, 0), 163, 0), 124, 2), 125, 0), 126, 15), 127, 0)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints = __t_fin_6(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 40), 96, 4), 97, 0), 98, 0), 99, 128), 100, 8), 101, 0), 102, 0), 103, 0), 72, 99), 73, 0), 74, 99), 75, 0)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints = __t_fin_7(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 40), 96, 5), 97, 0), 98, 0), 99, 128), 100, 8), 101, 0), 102, 0), 103, 0), 72, 99), 73, 0), 74, 1), 75, 0)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints = __t_fin_8(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 40), 96, 6), 97, 0), 98, 0), 99, 128), 100, 32), 101, 0), 102, 0), 103, 0), 72, 1), 73, 0), 74, 99), 75, 0)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints = __t_fin_9(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 48), 104, 6), 105, 0), 106, 0), 107, 128), 108, 12), 109, 0), 110, 0), 111, 0), 100, 3), 101, 0), 102, 7), 103, 0)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints = __t_fin_10(verify_cdi(ints_set(s, 1, 0)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints = __t_fin_11(verify_cdi(ints_set(s, 1, 4)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints = __t_fin_12(verify_cdi(ints_set(s, 1, 7)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints = __t_fin_13(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 8), 64, 5), 65, 0), 66, 0), 67, 128), 68, 1), 69, 0), 70, 0), 71, 0)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints = __t_fin_14(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 11), 67, 5), 68, 0), 69, 0), 70, 128), 71, 1), 72, 0), 73, 0), 74, 0)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints = __t_fin_15(verify_cdi(ints_set(s, 1, 4001)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints = __t_fin_16(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 3), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints = __t_fin_17(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 7), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints = __t_fin_18(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 0), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints = __t_fin_19(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 1), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints = __t_fin_20(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 1), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints = __t_fin_21(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 0), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints = __t_fin_22(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 129), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints = __t_fin_23(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 255), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints = __t_fin_24(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 16), 93, 0), 94, 0), 95, 128), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints = __t_fin_25(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 128), 92, 255), 93, 255), 94, 255), 95, 255), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints = __t_fin_26(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 32), 93, 0), 94, 0), 95, 128), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints = __t_fin_27(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 0), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints = __t_fin_28(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 128), 92, 0), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints = __t_fin_29(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 0), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints = __t_fin_30(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 32), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints = __t_fin_31(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 64), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints = __t_fin_32(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 22), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints = __t_fin_33(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 128), 92, 24), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints = __t_fin_34(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 25), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints = __t_fin_35(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 32), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints = __t_fin_36(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints = __t_fin_37(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 11), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 1), 75, 0)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints = __t_fin_38(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 0), 73, 0), 74, 1), 75, 0)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints = __t_fin_39(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 4), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 100), 73, 0), 74, 1), 75, 0)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints = __t_fin_40(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 0), 75, 0)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 30) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints = __t_fin_41(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 5), 89, 0), 90, 0), 91, 128), 92, 8), 93, 0), 94, 0), 95, 0), 72, 1), 73, 0), 74, 100), 75, 0)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints = __t_fin_42(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 24), 93, 0), 94, 0), 95, 0), 72, 0), 73, 0), 74, 5), 75, 0)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 35) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints = __t_fin_43(verify_cdi(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1, 32), 88, 6), 89, 0), 90, 0), 91, 128), 92, 24), 93, 0), 94, 0), 95, 0), 72, 2), 73, 0), 74, 100), 75, 0)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  let er = all_ok == 1 ? 0 : 99 in
  set_res(s, all_ok, er, pc, tc, 0, 0, 0);

fn run_selftest(s:ints) -> ints = __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints = g(s, 0) == 99 ? run_selftest(s) : verify_cdi(s);
