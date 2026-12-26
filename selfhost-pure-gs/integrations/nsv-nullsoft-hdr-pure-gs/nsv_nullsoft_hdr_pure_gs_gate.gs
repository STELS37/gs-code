// GS-CODE-PURE-GS-NSV-NULLSOFT-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Nullsoft Streaming Video (.nsv) NSVf file header & NSVs sync header.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1314084454="NSVf"), [1]=OK, [2]=ERR, [3]=VAL(1=NSVf,2=NSVf+NSVs), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u16le(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256);

fn rd_u31(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn is_print(b:int) -> int =
  (b >= 32 && b <= 126) ? 1 : 0;

fn is_4cc(s:ints, off:int) -> int =
  (is_print(rd_b(s, off)) == 1 &&
   is_print(rd_b(s, off + 1)) == 1 &&
   is_print(rd_b(s, off + 2)) == 1 &&
   is_print(rd_b(s, off + 3)) == 1) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1314084454), 1, ok), 2, err), 3, val);

fn verify_nsvs(s:ints, off:int, blen:int) -> ints =
  let has_tag = (blen >= off + 4 &&
                 rd_b(s, off) == 78 && rd_b(s, off + 1) == 83 &&
                 rd_b(s, off + 2) == 86 && rd_b(s, off + 3) == 115) ? 1 : 0 in
  has_tag == 0 ? set_res(s, 1, 0, 1) :
  blen < off + 19 ? set_res(s, 0, 10, 0) :
  let vid_ok = is_4cc(s, off + 4) in
  let aud_ok = is_4cc(s, off + 8) in
  let w = rd_u16le(s, off + 12) in
  let h = rd_u16le(s, off + 14) in
  let err = vid_ok == 0 ? 11 :
            aud_ok == 0 ? 12 :
            (w < 1 || w > 8192) ? 13 :
            (h < 1 || h > 8192) ? 14 : 0 in
  err == 0 ? set_res(s, 1, 0, 2) : set_res(s, 0, err, 0);

fn verify_nsv(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 78 && rd_b(s, 1) == 83 && rd_b(s, 2) == 86 && rd_b(s, 3) == 102) ? 1 : 0 in
  let hsz_hi = has_hi_bit(s, 4) in
  let hsz = rd_u31(s, 4) in
  let fsz_hi = has_hi_bit(s, 8) in
  let fsz = rd_u31(s, 8) in
  let dur_hi = has_hi_bit(s, 12) in
  let msz_hi = has_hi_bit(s, 16) in
  let msz = rd_u31(s, 16) in
  let ta_hi = has_hi_bit(s, 20) in
  let ta = rd_u31(s, 20) in
  let ts_hi = has_hi_bit(s, 24) in
  let ts = rd_u31(s, 24) in
  let hsz_ok = (hsz_hi == 0 && hsz >= 28 && hsz <= blen) ? 1 : 0 in
  let fsz_ok = (fsz_hi == 0 && fsz >= hsz) ? 1 : 0 in
  let safe_hsz = hsz_ok == 1 ? hsz : 28 in
  let avail = safe_hsz - 28 in
  let msz_ok = (msz_hi == 0 && msz <= avail) ? 1 : 0 in
  let ta_ok = (ta_hi == 0 && ta <= 1024) ? 1 : 0 in
  let ts_ok = (ts_hi == 0 && ts <= ta) ? 1 : 0 in
  let safe_msz = msz_ok == 1 ? msz : 0 in
  let safe_ta = ta_ok == 1 ? ta : 0 in
  let fit_ok = (safe_ta * 4 <= avail - safe_msz) ? 1 : 0 in
  let pre_err = blen < 28 ? 1 :
                magic_ok == 0 ? 2 :
                hsz_ok == 0 ? 3 :
                fsz_ok == 0 ? 4 :
                dur_hi != 0 ? 5 :
                msz_ok == 0 ? 6 :
                ta_ok == 0 ? 7 :
                ts_ok == 0 ? 8 :
                fit_ok == 0 ? 9 : 0 in
  pre_err != 0 ? set_res(s, 0, pre_err, 0) : verify_nsvs(s, safe_hsz, blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 160), 73, 134), 74, 1), 75, 0), 76, 96), 77, 234), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 44), 69, 0), 70, 0), 71, 0), 72, 200), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 8), 81, 0), 82, 0), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 2), 89, 0), 90, 0), 91, 0), 1, 44)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 60), 69, 0), 70, 0), 71, 0), 72, 60), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 12), 81, 0), 82, 0), 83, 0), 84, 5), 85, 0), 86, 0), 87, 0), 88, 3), 89, 0), 90, 0), 91, 0), 1, 60)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 16), 70, 0), 71, 0), 72, 0), 73, 32), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 4), 86, 0), 87, 0), 88, 0), 89, 4), 90, 0), 91, 0), 1, 4124)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 31)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 128), 105, 2), 106, 224), 107, 1), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 100), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 51), 99, 49), 100, 65), 101, 65), 102, 67), 103, 32), 104, 1), 105, 0), 106, 1), 107, 0), 108, 0), 109, 0), 110, 0), 1, 60)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 100), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 72), 97, 50), 98, 54), 99, 52), 100, 80), 101, 67), 102, 77), 103, 32), 104, 0), 105, 32), 106, 0), 107, 32), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 36), 69, 0), 70, 0), 71, 0), 72, 100), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 4), 81, 0), 82, 0), 83, 0), 84, 1), 85, 0), 86, 0), 87, 0), 88, 1), 89, 0), 90, 0), 91, 0), 92, 0), 93, 0), 94, 0), 95, 0), 96, 0), 97, 0), 98, 0), 99, 0), 100, 78), 101, 83), 102, 86), 103, 115), 104, 88), 105, 86), 106, 73), 107, 68), 108, 86), 109, 76), 110, 66), 111, 32), 112, 0), 113, 5), 114, 208), 115, 2), 116, 0), 117, 0), 118, 0), 1, 55)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 78), 97, 79), 98, 78), 99, 69), 100, 78), 101, 79), 102, 78), 103, 69), 104, 64), 105, 1), 106, 240), 107, 0), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 126), 97, 126), 98, 126), 99, 126), 100, 33), 101, 33), 102, 33), 103, 33), 104, 128), 105, 7), 106, 56), 107, 4), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 53), 99, 48), 100, 83), 101, 80), 102, 88), 103, 32), 104, 100), 105, 0), 106, 100), 107, 0), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 88), 93, 88), 94, 88), 95, 88), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 0)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 4)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 20)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 27)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 115), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 110), 65, 115), 66, 118), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 66, 0), 67, 0), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 27), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 29), 69, 0), 70, 0), 71, 0), 72, 29), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 128), 72, 28), 73, 0), 74, 0), 75, 128), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 27), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 32), 73, 0), 74, 0), 75, 128), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 1), 77, 0), 78, 0), 79, 128), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 1), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 128), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 136), 69, 19), 70, 0), 71, 0), 72, 136), 73, 19), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 1), 85, 4), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 5000)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 28), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 1), 85, 0), 86, 0), 87, 128), 88, 0), 89, 0), 90, 0), 91, 0), 1, 28)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 40), 69, 0), 70, 0), 71, 0), 72, 40), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 3), 89, 0), 90, 0), 91, 0), 1, 40)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 40), 69, 0), 70, 0), 71, 0), 72, 40), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 1), 89, 0), 90, 0), 91, 128), 1, 40)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 32), 69, 0), 70, 0), 71, 0), 72, 32), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 4), 81, 0), 82, 0), 83, 0), 84, 1), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 1, 32)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 31), 69, 0), 70, 0), 71, 0), 72, 31), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 1), 85, 0), 86, 0), 87, 0), 88, 1), 89, 0), 90, 0), 91, 0), 1, 31)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 1, 32)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 128), 105, 2), 106, 224), 107, 1), 108, 0), 109, 0), 1, 46)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 31), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 128), 105, 2), 106, 224), 107, 1), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 127), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 128), 105, 2), 106, 224), 107, 1), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 0), 103, 32), 104, 128), 105, 2), 106, 224), 107, 1), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 0), 105, 0), 106, 224), 107, 1), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 1), 105, 32), 106, 224), 107, 1), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 14 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 128), 105, 2), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 14 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_nsv(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 78), 65, 83), 66, 86), 67, 102), 68, 28), 69, 0), 70, 0), 71, 0), 72, 47), 73, 0), 74, 0), 75, 0), 76, 232), 77, 3), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 78), 93, 83), 94, 86), 95, 115), 96, 86), 97, 80), 98, 54), 99, 50), 100, 77), 101, 80), 102, 51), 103, 32), 104, 128), 105, 2), 106, 1), 107, 32), 108, 0), 109, 0), 110, 0), 1, 47)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1314084454), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_nsv(s);
