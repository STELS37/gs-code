// GS-CODE-PURE-GS-USF-N64-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Nintendo 64 Ultra64 Sound Format (.usf/.miniusf "PSF\x21") container header,
// SR64/ROM/RAM section directory, and optional [TAG] block.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1347634721="PSF\x21"), [1]=OK, [2]=ERR,
//           [3]=VAL(num_sections, or 100+num_sections if valid [TAG] present), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u31le(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn is_sec_id(s:ints, pos:int) -> int =
  let b0 = rd_b(s, pos) in
  let b1 = rd_b(s, pos + 1) in
  let b2 = rd_b(s, pos + 2) in
  let b3 = rd_b(s, pos + 3) in
  let sr64 = (b0 == 83 && b1 == 82 && b2 == 54 && b3 == 52) ? 1 : 0 in
  let rom = (b0 == 82 && b1 == 79 && b2 == 77 && b3 == 0) ? 1 : 0 in
  let ram = (b0 == 82 && b1 == 65 && b2 == 77 && b3 == 0) ? 1 : 0 in
  (sr64 == 1 || rom == 1 || ram == 1) ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1347634721), 1, ok), 2, err), 3, val);

// Scratch slots:
//   [10]=pos, [11]=end_pos, [14]=walk_err, [15]=sec_cnt
//   [16]=tag_bad, [17]=tag_eq, [18]=tag_start
fn __usf_sec_step(s:ints, i:int) -> ints =
  let cur_err = g(s, 14) in
  let pos = g(s, 10) in
  let endp = g(s, 11) in
  (cur_err != 0 || pos == endp) ? s :
  (i >= 16) ? ints_set(s, 14, 11) :
  (pos + 8 > endp) ? ints_set(s, 14, 7) :
  is_sec_id(s, pos) == 0 ? ints_set(s, 14, 8) :
  has_hi_bit(s, pos + 4) != 0 ? ints_set(s, 14, 9) :
  let sz = rd_u31le(s, pos + 4) in
  let rem = endp - (pos + 8) in
  sz > rem ? ints_set(s, 14, 10) :
  ints_set(ints_set(s, 10, pos + 8 + sz), 15, g(s, 15) + 1);

fn __tag_step(s:ints, i:int) -> ints =
  let b = rd_b(s, g(s, 18) + i) in
  let ok_ch = ((b >= 32 && b <= 126) || b == 10 || b == 13) ? 1 : 0 in
  let s1 = ok_ch == 0 ? ints_set(s, 16, g(s, 16) + 1) : s in
  b == 61 ? ints_set(s1, 17, g(s1, 17) + 1) : s1;

fn __tag_fin(s:ints, scnt:int) -> ints =
  g(s, 16) > 0 ? set_res(s, 0, 13, 0) :
  g(s, 17) == 0 ? set_res(s, 0, 14, 0) :
  set_res(s, 1, 0, 100 + scnt);

fn verify_tag(s:ints, endp:int, blen:int, scnt:int) -> ints =
  let marker_ok = (blen >= endp + 5 &&
                   rd_b(s, endp) == 91 && rd_b(s, endp + 1) == 84 &&
                   rd_b(s, endp + 2) == 65 && rd_b(s, endp + 3) == 71 &&
                   rd_b(s, endp + 4) == 93) ? 1 : 0 in
  marker_ok == 0 ? set_res(s, 0, 12, 0) :
  let tlen = blen - (endp + 5) in
  __tag_fin(iterate(__tag_step, tlen, ints_set(ints_set(ints_set(s, 16, 0), 17, 0), 18, endp + 5)), scnt);

fn __usf_sec_fin(s:ints, endp:int, blen:int) -> ints =
  let werr = g(s, 14) in
  let pos = g(s, 10) in
  let scnt = g(s, 15) in
  werr != 0 ? set_res(s, 0, werr, 0) :
  (pos != endp || scnt < 1) ? set_res(s, 0, 7, 0) :
  blen > endp ? verify_tag(s, endp, blen, scnt) :
  set_res(s, 1, 0, scnt);

fn verify_usf_walk(s:ints, rsz:int, blen:int) -> ints =
  let endp = 16 + rsz in
  __usf_sec_fin(iterate(__usf_sec_step, 17, ints_set(ints_set(ints_set(ints_set(s, 10, 16), 11, endp), 14, 0), 15, 0)), endp, blen);

fn verify_usf(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 80 && rd_b(s, 1) == 83 && rd_b(s, 2) == 70 && rd_b(s, 3) == 33) ? 1 : 0 in
  let rsz_hi = has_hi_bit(s, 4) in
  let rsz = rd_u31le(s, 4) in
  let csz_hi = has_hi_bit(s, 8) in
  let csz = rd_u31le(s, 8) in
  let pre_err = blen < 16 ? 1 :
                magic_ok == 0 ? 2 :
                rsz_hi != 0 ? 3 :
                rsz < 8 ? 4 :
                (16 + rsz > blen) ? 5 :
                (csz_hi != 0 || csz != 0) ? 6 : 0 in
  pre_err != 0 ? set_res(s, 0, pre_err, 0) : verify_usf_walk(s, rsz, blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 10), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 82), 81, 79), 82, 77), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 170), 89, 187), 1, 26)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 10), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 82), 81, 65), 82, 77), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 204), 89, 221), 1, 26)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 8), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 0), 85, 0), 86, 0), 87, 0), 1, 24)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 32), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 82), 93, 79), 94, 77), 95, 0), 96, 2), 97, 0), 98, 0), 99, 0), 100, 170), 101, 187), 102, 82), 103, 65), 104, 77), 105, 0), 106, 2), 107, 0), 108, 0), 109, 0), 110, 204), 111, 221), 1, 48)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 128), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 0), 85, 0), 86, 0), 87, 0), 88, 83), 89, 82), 90, 54), 91, 52), 92, 0), 93, 0), 94, 0), 95, 0), 96, 83), 97, 82), 98, 54), 99, 52), 100, 0), 101, 0), 102, 0), 103, 0), 104, 83), 105, 82), 106, 54), 107, 52), 108, 0), 109, 0), 110, 0), 111, 0), 112, 83), 113, 82), 114, 54), 115, 52), 116, 0), 117, 0), 118, 0), 119, 0), 120, 83), 121, 82), 122, 54), 123, 52), 124, 0), 125, 0), 126, 0), 127, 0), 128, 83), 129, 82), 130, 54), 131, 52), 132, 0), 133, 0), 134, 0), 135, 0), 136, 83), 137, 82), 138, 54), 139, 52), 140, 0), 141, 0), 142, 0), 143, 0), 144, 83), 145, 82), 146, 54), 147, 52), 148, 0), 149, 0), 150, 0), 151, 0), 152, 83), 153, 82), 154, 54), 155, 52), 156, 0), 157, 0), 158, 0), 159, 0), 160, 83), 161, 82), 162, 54), 163, 52), 164, 0), 165, 0), 166, 0), 167, 0), 168, 83), 169, 82), 170, 54), 171, 52), 172, 0), 173, 0), 174, 0), 175, 0), 176, 83), 177, 82), 178, 54), 179, 52), 180, 0), 181, 0), 182, 0), 183, 0), 184, 83), 185, 82), 186, 54), 187, 52), 188, 0), 189, 0), 190, 0), 191, 0), 192, 83), 193, 82), 194, 54), 195, 52), 196, 0), 197, 0), 198, 0), 199, 0), 200, 83), 201, 82), 202, 54), 203, 52), 204, 0), 205, 0), 206, 0), 207, 0), 1, 144)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 101) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 84), 94, 65), 95, 71), 96, 93), 97, 116), 98, 105), 99, 116), 100, 108), 101, 101), 102, 61), 103, 68), 104, 101), 105, 109), 106, 111), 107, 10), 1, 44)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 101) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 10), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 82), 81, 79), 82, 77), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 170), 89, 187), 90, 91), 91, 84), 92, 65), 93, 71), 94, 93), 95, 97), 96, 61), 97, 49), 98, 10), 99, 98), 100, 61), 101, 50), 102, 13), 103, 10), 1, 40)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 102) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 22), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 82), 93, 65), 94, 77), 95, 0), 96, 2), 97, 0), 98, 0), 99, 0), 100, 204), 101, 221), 102, 91), 103, 84), 104, 65), 105, 71), 106, 93), 107, 103), 108, 97), 109, 109), 110, 101), 111, 61), 112, 90), 113, 101), 114, 108), 115, 100), 116, 97), 117, 10), 1, 54)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 101) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 8), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 0), 85, 0), 86, 0), 87, 0), 88, 91), 89, 84), 90, 65), 91, 71), 92, 93), 93, 107), 94, 61), 95, 118), 1, 32)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 101) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 120), 77, 86), 78, 52), 79, 18), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 84), 94, 65), 95, 71), 96, 93), 97, 120), 98, 61), 99, 121), 100, 10), 1, 37)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 102) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 20), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 82), 81, 79), 82, 77), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 170), 89, 187), 90, 82), 91, 65), 92, 77), 93, 0), 94, 2), 95, 0), 96, 0), 97, 0), 98, 204), 99, 221), 100, 91), 101, 84), 102, 65), 103, 71), 104, 93), 105, 97), 106, 114), 107, 116), 108, 105), 109, 115), 110, 116), 111, 61), 112, 75), 113, 111), 114, 106), 115, 105), 116, 10), 1, 53)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 4)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 12)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 15)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 1), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 2), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 112), 65, 115), 66, 102), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 66, 0), 67, 0), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 0), 69, 0), 70, 0), 71, 128), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 128), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 1, 16)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 4), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 65), 81, 66), 82, 67), 83, 68), 1, 20)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 7), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 65), 81, 66), 82, 67), 83, 68), 84, 69), 85, 70), 86, 71), 1, 23)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 13), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 27)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 1), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 100), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 128), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 1, 28)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 16), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 83), 93, 82), 94, 54), 95, 52), 1, 32)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 19), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 82), 93, 79), 94, 77), 95, 0), 96, 1), 97, 2), 98, 3), 1, 35)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 8), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 66), 81, 65), 82, 68), 83, 33), 84, 0), 85, 0), 86, 0), 87, 0), 1, 24)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 8), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 115), 81, 114), 82, 54), 83, 52), 84, 0), 85, 0), 86, 0), 87, 0), 1, 24)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 20), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 74), 93, 85), 94, 78), 95, 75), 96, 0), 97, 0), 98, 0), 99, 0), 1, 36)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 8), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 0), 85, 0), 86, 0), 87, 128), 1, 24)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 10), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 3), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 1, 26)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 19), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 82), 81, 79), 82, 77), 83, 0), 84, 2), 85, 0), 86, 0), 87, 0), 88, 170), 89, 187), 90, 82), 91, 65), 92, 77), 93, 0), 94, 4), 95, 0), 96, 0), 97, 0), 98, 0), 1, 35)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 136), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 0), 85, 0), 86, 0), 87, 0), 88, 83), 89, 82), 90, 54), 91, 52), 92, 0), 93, 0), 94, 0), 95, 0), 96, 83), 97, 82), 98, 54), 99, 52), 100, 0), 101, 0), 102, 0), 103, 0), 104, 83), 105, 82), 106, 54), 107, 52), 108, 0), 109, 0), 110, 0), 111, 0), 112, 83), 113, 82), 114, 54), 115, 52), 116, 0), 117, 0), 118, 0), 119, 0), 120, 83), 121, 82), 122, 54), 123, 52), 124, 0), 125, 0), 126, 0), 127, 0), 128, 83), 129, 82), 130, 54), 131, 52), 132, 0), 133, 0), 134, 0), 135, 0), 136, 83), 137, 82), 138, 54), 139, 52), 140, 0), 141, 0), 142, 0), 143, 0), 144, 83), 145, 82), 146, 54), 147, 52), 148, 0), 149, 0), 150, 0), 151, 0), 152, 83), 153, 82), 154, 54), 155, 52), 156, 0), 157, 0), 158, 0), 159, 0), 160, 83), 161, 82), 162, 54), 163, 52), 164, 0), 165, 0), 166, 0), 167, 0), 168, 83), 169, 82), 170, 54), 171, 52), 172, 0), 173, 0), 174, 0), 175, 0), 176, 83), 177, 82), 178, 54), 179, 52), 180, 0), 181, 0), 182, 0), 183, 0), 184, 83), 185, 82), 186, 54), 187, 52), 188, 0), 189, 0), 190, 0), 191, 0), 192, 83), 193, 82), 194, 54), 195, 52), 196, 0), 197, 0), 198, 0), 199, 0), 200, 83), 201, 82), 202, 54), 203, 52), 204, 0), 205, 0), 206, 0), 207, 0), 208, 83), 209, 82), 210, 54), 211, 52), 212, 0), 213, 0), 214, 0), 215, 0), 1, 152)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 84), 94, 65), 1, 31)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 66), 94, 65), 95, 71), 96, 93), 97, 97), 98, 61), 99, 49), 100, 10), 1, 37)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 84), 94, 65), 95, 71), 96, 93), 97, 97), 98, 61), 99, 7), 100, 10), 1, 37)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 84), 94, 65), 95, 71), 96, 93), 97, 97), 98, 61), 99, 127), 100, 10), 1, 37)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 14 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_usf(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 80), 65, 83), 66, 70), 67, 33), 68, 12), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 83), 81, 82), 82, 54), 83, 52), 84, 4), 85, 0), 86, 0), 87, 0), 88, 1), 89, 2), 90, 3), 91, 4), 92, 91), 93, 84), 94, 65), 95, 71), 96, 93), 97, 110), 98, 111), 99, 101), 100, 113), 101, 10), 1, 38)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1347634721), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_usf(s);
