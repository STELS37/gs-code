// GS-CODE-PURE-GS-MD3-QUAKE3-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for id Tech 3 Quake III MD3 108-byte model header ("IDP3").
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1229213747="IDP3"), [1]=OK, [2]=ERR, [3]=VAL(num_frames), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u31(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1229213747), 1, ok), 2, err), 3, val);

fn __clr_buf(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn is_bad_ascii(b:int) -> int =
  (b != 0 && (b < 32 || b > 126)) ? 1 : 0;

fn __chk_name_step(s:ints, i:int) -> ints =
  is_bad_ascii(rd_b(s, 8 + i)) == 1 ? ints_set(s, 10, g(s, 10) + 1) : s;

fn __md3_fin(s:ints, pre_err:int, nf:int) -> ints =
  let name_bad = g(s, 10) in
  let err = pre_err == 1 ? 1 :
            pre_err == 2 ? 2 :
            pre_err == 3 ? 3 :
            name_bad > 0 ? 4 :
            pre_err in
  err != 0 ? set_res(s, 0, err, 0) : set_res(s, 1, 0, nf);

fn verify_md3(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 73 && rd_b(s, 1) == 68 && rd_b(s, 2) == 80 && rd_b(s, 3) == 51) ? 1 : 0 in
  let ver_hi = has_hi_bit(s, 4) in
  let ver = rd_u31(s, 4) in
  let nf_hi = has_hi_bit(s, 76) in
  let nf = rd_u31(s, 76) in
  let nt_hi = has_hi_bit(s, 80) in
  let nt = rd_u31(s, 80) in
  let ns_hi = has_hi_bit(s, 84) in
  let ns = rd_u31(s, 84) in
  let nk_hi = has_hi_bit(s, 88) in
  let nk = rd_u31(s, 88) in
  let of_hi = has_hi_bit(s, 92) in
  let of = rd_u31(s, 92) in
  let ot_hi = has_hi_bit(s, 96) in
  let ot = rd_u31(s, 96) in
  let os_hi = has_hi_bit(s, 100) in
  let os = rd_u31(s, 100) in
  let oe_hi = has_hi_bit(s, 104) in
  let oe = rd_u31(s, 104) in
  let ofs_hi = (of_hi != 0 || ot_hi != 0 || os_hi != 0 || oe_hi != 0) ? 1 : 0 in
  let mono_ok = (of >= 108 && of <= ot && ot <= os && os <= oe && oe <= blen) ? 1 : 0 in
  let pre_err = blen < 108 ? 1 :
                magic_ok == 0 ? 2 :
                (ver_hi != 0 || ver != 15) ? 3 :
                (nf_hi != 0 || nf < 1 || nf > 1024) ? 5 :
                (nt_hi != 0 || nt > 16) ? 6 :
                (ns_hi != 0 || ns < 1 || ns > 32) ? 7 :
                (nk_hi != 0 || nk > 256) ? 8 :
                ofs_hi != 0 ? 9 :
                mono_ok == 0 ? 10 :
                (of + (nf * 56) > ot) ? 11 : 0 in
  __md3_fin(iterate(__chk_name_step, 64, ints_set(s, 10, 0)), pre_err, nf);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 148, 1), 156, 108), 160, 164), 164, 164), 168, 16), 169, 1), 1, 272)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 152, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 144), 169, 1), 1, 400)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 10) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 10), 144, 3), 148, 4), 152, 2), 156, 108), 160, 156), 161, 2), 164, 236), 165, 3), 168, 208), 169, 7), 1, 2048)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1024) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 141, 4), 144, 16), 148, 32), 153, 1), 156, 108), 160, 108), 161, 224), 164, 108), 165, 231), 170, 1), 1, 65536)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 140, 1), 148, 1), 156, 108), 160, 164), 164, 164), 168, 164), 1, 164)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 65), 73, 65), 74, 65), 75, 65), 76, 65), 77, 65), 78, 65), 79, 65), 80, 65), 81, 65), 82, 65), 83, 65), 84, 65), 85, 65), 86, 65), 87, 65), 88, 65), 89, 65), 90, 65), 91, 65), 92, 65), 93, 65), 94, 65), 95, 65), 96, 65), 97, 65), 98, 65), 99, 65), 100, 65), 101, 65), 102, 65), 103, 65), 104, 65), 105, 65), 106, 65), 107, 65), 108, 65), 109, 65), 110, 65), 111, 65), 112, 65), 113, 65), 114, 65), 115, 65), 116, 65), 117, 65), 118, 65), 119, 65), 120, 65), 121, 65), 122, 65), 123, 65), 124, 65), 125, 65), 126, 65), 127, 65), 128, 65), 129, 65), 130, 65), 131, 65), 132, 65), 133, 65), 134, 65), 135, 65), 140, 2), 148, 1), 156, 108), 160, 220), 164, 220), 168, 44), 169, 1), 1, 300)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 136, 1), 140, 5), 144, 2), 148, 2), 156, 108), 160, 132), 161, 1), 164, 100), 165, 2), 168, 32), 169, 3), 1, 800)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 148, 1), 156, 128), 160, 184), 164, 200), 169, 1), 1, 512)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 3), 144, 16), 148, 1), 156, 108), 160, 20), 161, 1), 164, 20), 165, 1), 168, 20), 169, 1), 1, 276)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 148, 32), 156, 108), 160, 164), 164, 164), 168, 164), 1, 164)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 148, 1), 153, 1), 156, 108), 160, 164), 164, 164), 168, 164), 1, 164)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 112), 73, 108), 74, 97), 75, 121), 76, 101), 77, 114), 78, 47), 79, 117), 80, 112), 81, 112), 82, 101), 83, 114), 84, 46), 85, 109), 86, 100), 87, 51), 89, 106), 90, 117), 91, 110), 92, 107), 140, 4), 144, 1), 148, 1), 156, 108), 160, 76), 161, 1), 164, 188), 165, 1), 168, 244), 169, 1), 1, 500)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 4)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 107)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 50), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 105), 65, 100), 66, 112), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 14), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 16), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 98), 73, 97), 74, 100), 75, 7), 76, 110), 77, 97), 78, 109), 79, 101), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 98), 73, 97), 74, 100), 75, 127), 76, 110), 77, 97), 78, 109), 79, 101), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 98), 73, 97), 74, 100), 75, 128), 76, 110), 77, 97), 78, 109), 79, 101), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 144, 1), 148, 1), 156, 108), 160, 108), 164, 108), 168, 108), 1, 500)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 141, 4), 144, 1), 148, 1), 156, 108), 160, 96), 161, 234), 164, 96), 165, 234), 168, 96), 169, 234), 1, 65000)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 143, 128), 144, 1), 148, 1), 156, 108), 160, 200), 164, 200), 168, 200), 1, 500)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 17), 148, 1), 156, 108), 160, 164), 164, 164), 168, 244), 169, 1), 1, 500)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 147, 128), 148, 1), 156, 108), 160, 164), 164, 164), 168, 244), 169, 1), 1, 500)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 33), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 151, 128), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 152, 1), 153, 1), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 152, 1), 155, 128), 156, 108), 160, 164), 164, 20), 165, 1), 168, 128), 169, 1), 1, 500)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 159, 128), 160, 200), 164, 200), 168, 200), 1, 500)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 163, 128), 164, 200), 168, 200), 1, 500)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 164), 167, 128), 168, 200), 1, 500)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 164), 168, 164), 171, 128), 1, 500)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 107), 160, 164), 164, 164), 168, 200), 1, 500)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 200), 160, 199), 164, 200), 168, 44), 169, 1), 1, 500)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 44), 165, 1), 168, 43), 169, 1), 1, 500)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 164), 164, 164), 168, 245), 169, 1), 1, 500)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 1), 144, 1), 148, 1), 156, 108), 160, 163), 164, 163), 168, 200), 1, 500)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_md3(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 128, s), 64, 73), 65, 68), 66, 80), 67, 51), 68, 15), 72, 109), 73, 111), 74, 100), 75, 101), 76, 108), 77, 115), 78, 47), 79, 112), 80, 108), 81, 97), 82, 121), 83, 101), 84, 114), 85, 115), 86, 47), 87, 115), 88, 97), 89, 114), 90, 103), 91, 101), 92, 47), 93, 104), 94, 101), 95, 97), 96, 100), 97, 46), 98, 109), 99, 100), 100, 51), 140, 2), 144, 1), 148, 1), 156, 108), 160, 219), 164, 219), 168, 44), 169, 1), 1, 500)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1229213747), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_md3(s);
