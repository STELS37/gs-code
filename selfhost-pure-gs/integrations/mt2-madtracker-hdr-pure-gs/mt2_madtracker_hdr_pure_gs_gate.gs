// GS-CODE-PURE-GS-MT2-MADTRACKER-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for MadTracker 2 (.mt2 "MT20") module header and order/section directory.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1297363504="MT20"), [1]=OK, [2]=ERR, [3]=VAL(num_patterns), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u16le(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256);

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1297363504), 1, ok), 2, err), 3, val);

fn __clr_buf(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn is_bad_ascii(b:int) -> int =
  (b != 0 && (b < 32 || b > 126)) ? 1 : 0;

fn __chk_trk_step(s:ints, i:int) -> ints =
  is_bad_ascii(rd_b(s, 10 + i)) == 1 ? ints_set(s, 10, g(s, 10) + 1) : s;

fn __chk_ttl_step(s:ints, i:int) -> ints =
  is_bad_ascii(rd_b(s, 42 + i)) == 1 ? ints_set(s, 11, g(s, 11) + 1) : s;

fn __mt2_fin(s:ints, pre_err:int, npat:int) -> ints =
  let trk_bad = g(s, 10) in
  let ttl_bad = g(s, 11) in
  let err = pre_err == 1 ? 1 :
            pre_err == 2 ? 2 :
            pre_err == 3 ? 3 :
            trk_bad > 0 ? 4 :
            ttl_bad > 0 ? 5 :
            pre_err in
  err != 0 ? set_res(s, 0, err, 0) : set_res(s, 1, 0, npat);

fn verify_mt2(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 77 && rd_b(s, 1) == 84 && rd_b(s, 2) == 50 && rd_b(s, 3) == 48) ? 1 : 0 in
  let ver = rd_u16le(s, 8) in
  let npos = rd_u16le(s, 106) in
  let rpos = rd_u16le(s, 108) in
  let npat = rd_u16le(s, 110) in
  let nch = rd_u16le(s, 112) in
  let spt = rd_u16le(s, 114) in
  let tpl = rd_u16le(s, 116) in
  let lpb = rd_b(s, 118) in
  let flags = rd_u16le(s, 119) in
  let ninstr = rd_u16le(s, 121) in
  let nsamp = rd_u16le(s, 123) in
  let pre_err = blen < 126 ? 1 :
                magic_ok == 0 ? 2 :
                (ver < 512 || ver > 767) ? 3 :
                (npos < 1 || npos > 256) ? 6 :
                rpos >= npos ? 7 :
                (npat < 1 || npat > 256) ? 8 :
                (nch < 1 || nch > 64) ? 9 :
                (spt < 1 || spt > 4096) ? 10 :
                (tpl < 1 || tpl > 64) ? 11 :
                (lpb < 1 || lpb > 64) ? 12 :
                ninstr > 255 ? 13 :
                nsamp > 256 ? 14 :
                (126 + npos > blen) ? 15 :
                (flags & 65280) != 0 ? 16 : 0 in
  __mt2_fin(iterate(__chk_ttl_step, 64, iterate(__chk_trk_step, 32, ints_set(ints_set(s, 10, 0), 11, 0))), pre_err, npat);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 8) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 1), 174, 1), 176, 1), 178, 1), 180, 1), 182, 1), 1, 127)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 256) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 255), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 171, 1), 172, 255), 175, 1), 176, 64), 179, 16), 180, 64), 182, 64), 183, 255), 185, 255), 188, 1), 1, 512)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 170, 2), 172, 1), 174, 3), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 128)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 12) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 65), 75, 65), 76, 65), 77, 65), 78, 65), 79, 65), 80, 65), 81, 65), 82, 65), 83, 65), 84, 65), 85, 65), 86, 65), 87, 65), 88, 65), 89, 65), 90, 65), 91, 65), 92, 65), 93, 65), 94, 65), 95, 65), 96, 65), 97, 65), 98, 65), 99, 65), 100, 65), 101, 65), 102, 65), 103, 65), 104, 65), 105, 65), 106, 66), 107, 66), 108, 66), 109, 66), 110, 66), 111, 66), 112, 66), 113, 66), 114, 66), 115, 66), 116, 66), 117, 66), 118, 66), 119, 66), 120, 66), 121, 66), 122, 66), 123, 66), 124, 66), 125, 66), 126, 66), 127, 66), 128, 66), 129, 66), 130, 66), 131, 66), 132, 66), 133, 66), 134, 66), 135, 66), 136, 66), 137, 66), 138, 66), 139, 66), 140, 66), 141, 66), 142, 66), 143, 66), 144, 66), 145, 66), 146, 66), 147, 66), 148, 66), 149, 66), 150, 66), 151, 66), 152, 66), 153, 66), 154, 66), 155, 66), 156, 66), 157, 66), 158, 66), 159, 66), 160, 66), 161, 66), 162, 66), 163, 66), 164, 66), 165, 66), 166, 66), 167, 66), 168, 66), 169, 66), 170, 1), 174, 12), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 200)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 68, 120), 69, 86), 70, 52), 71, 18), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 16), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 183, 1), 185, 4), 187, 8), 1, 140)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 20) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 20), 176, 32), 178, 232), 179, 3), 180, 8), 182, 8), 185, 4), 187, 8), 1, 140)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 6) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 6), 176, 4), 178, 244), 179, 1), 180, 4), 182, 16), 185, 4), 187, 8), 1, 140)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 80), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 32), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 128), 187, 128), 1, 140)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 10), 172, 9), 174, 5), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 183, 85), 185, 4), 187, 8), 1, 136)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 7) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 84), 76, 50), 77, 32), 78, 118), 79, 50), 80, 46), 81, 53), 106, 84), 107, 101), 108, 115), 109, 116), 111, 73), 112, 103), 113, 110), 114, 111), 115, 114), 116, 101), 117, 100), 170, 4), 174, 7), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 100) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 10), 172, 5), 174, 100), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 1024)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 4)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 125)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 49), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 109), 65, 116), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 255), 73, 1), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 73, 3), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 66), 75, 97), 76, 100), 77, 7), 78, 78), 79, 97), 80, 109), 81, 101), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 66), 75, 97), 76, 100), 77, 127), 78, 78), 79, 97), 80, 109), 81, 101), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 66), 107, 97), 108, 100), 109, 10), 110, 84), 111, 105), 112, 116), 113, 108), 114, 101), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 66), 107, 97), 108, 100), 109, 128), 110, 84), 111, 105), 112, 116), 113, 108), 114, 101), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 1), 171, 1), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 500)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 172, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 1), 172, 1), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 1), 175, 1), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 65), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 1), 179, 16), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 65), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 185, 4), 187, 8), 1, 130)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 65), 185, 4), 187, 8), 1, 130)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 186, 1), 187, 8), 1, 130)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 14 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 1), 188, 1), 1, 130)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 15 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 5), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 130)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 15 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 1), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 185, 4), 187, 8), 1, 126)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 16 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_mt2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 256, s), 64, 77), 65, 84), 66, 50), 67, 48), 72, 5), 73, 2), 74, 77), 75, 97), 76, 100), 77, 84), 78, 114), 79, 97), 80, 99), 81, 107), 82, 101), 83, 114), 84, 32), 85, 50), 86, 46), 87, 48), 106, 68), 107, 101), 108, 109), 109, 111), 110, 32), 111, 83), 112, 111), 113, 110), 114, 103), 170, 4), 174, 8), 176, 16), 178, 223), 179, 2), 180, 6), 182, 4), 184, 1), 185, 4), 187, 8), 1, 130)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1297363504), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_mt2(s);
