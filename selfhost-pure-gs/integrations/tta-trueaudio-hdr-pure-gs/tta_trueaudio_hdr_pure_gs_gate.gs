// GS-CODE-PURE-GS-TTA-TRUEAUDIO-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for True Audio (.tta TTA1) 22-byte header, IEEE CRC32, and seek-table bounds.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1414807857="TTA1"), [1]=OK, [2]=ERR, [3]=VAL, [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u16le(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256);

fn rd_u31(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn xor16(a:int, b:int) -> int =
  (a | b) - (a & b);

// IEEE 802.3 CRC-32 (reflected poly 0xEDB88320 = hi:60856, lo:33568)
// Dual unsigned 16-bit halves [0..65535] to avoid signed i32 bit-31 shifts.
fn c1_lo(hi:int, lo:int) -> int =
  let sh = (lo / 2) + ((hi & 1) * 32768) in
  (lo & 1) == 1 ? xor16(sh, 33568) : sh;

fn c1_hi(hi:int, lo:int) -> int =
  let sh = hi / 2 in
  (lo & 1) == 1 ? xor16(sh, 60856) : sh;

fn crc_step_byte(s:ints, i:int) -> ints =
  let b = rd_b(s, i) in
  let h0 = g(s, 10) in
  let l0 = xor16(g(s, 11), b) in
  let h1 = c1_hi(h0, l0) in
  let l1 = c1_lo(h0, l0) in
  let h2 = c1_hi(h1, l1) in
  let l2 = c1_lo(h1, l1) in
  let h3 = c1_hi(h2, l2) in
  let l3 = c1_lo(h2, l2) in
  let h4 = c1_hi(h3, l3) in
  let l4 = c1_lo(h3, l3) in
  let h5 = c1_hi(h4, l4) in
  let l5 = c1_lo(h4, l4) in
  let h6 = c1_hi(h5, l5) in
  let l6 = c1_lo(h5, l5) in
  let h7 = c1_hi(h6, l6) in
  let l7 = c1_lo(h6, l6) in
  let h8 = c1_hi(h7, l7) in
  let l8 = c1_lo(h7, l7) in
  ints_set(ints_set(s, 10, h8), 11, l8);

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1414807857), 1, ok), 2, err), 3, val);

fn __l_crc_fin(s:ints, nframes:int, blen:int) -> ints =
  let exp_hi = 65535 - g(s, 10) in
  let exp_lo = 65535 - g(s, 11) in
  let got_lo = rd_u16le(s, 18) in
  let got_hi = rd_u16le(s, 20) in
  let crc_ok = (exp_hi == got_hi && exp_lo == got_lo) ? 1 : 0 in
  let seek_end = 22 + ((nframes + 1) * 4) in
  let err = crc_ok == 0 ? 8 : ((nframes < 1 || nframes > 64) ? 9 : (seek_end > blen ? 10 : 0)) in
  err == 0 ? set_res(s, 1, 0, nframes) : set_res(s, 0, err, 0);

fn verify_tta_crc(s:ints, nframes:int, blen:int) -> ints =
  __l_crc_fin(iterate(crc_step_byte, 18, ints_set(ints_set(s, 10, 65535), 11, 65535)), nframes, blen);

fn verify_tta(s:ints) -> ints =
  let blen = g(s, 1) in
  let magic_ok = (rd_b(s, 0) == 84 && rd_b(s, 1) == 84 && rd_b(s, 2) == 65 && rd_b(s, 3) == 49) ? 1 : 0 in
  let fmt = rd_u16le(s, 4) in
  let ch = rd_u16le(s, 6) in
  let bps = rd_u16le(s, 8) in
  let sr_hi = has_hi_bit(s, 10) in
  let sr = rd_u31(s, 10) in
  let dl_hi = has_hi_bit(s, 14) in
  let dl = rd_u31(s, 14) in
  let bps_ok = (bps == 8 || bps == 16 || bps == 24) ? 1 : 0 in
  let sr_ok = (sr_hi == 0 && sr >= 8000 && sr <= 192000) ? 1 : 0 in
  let dl_ok = (dl_hi == 0 && dl > 0) ? 1 : 0 in
  let pre_err = blen < 22 ? 1 :
                magic_ok == 0 ? 2 :
                fmt != 1 ? 3 :
                (ch < 1 || ch > 8) ? 4 :
                bps_ok == 0 ? 5 :
                sr_ok == 0 ? 6 :
                dl_ok == 0 ? 7 : 0 in
  let safe_sr = sr_ok == 1 ? sr : 44100 in
  let flen = (safe_sr * 256) / 245 in
  let q = dl / flen in
  let r = dl - (q * flen) in
  let nframes = r > 0 ? (q + 1) : q in
  pre_err != 0 ? set_res(s, 0, pre_err, 0) : verify_tta_crc(s, nframes, blen);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 30)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 1), 71, 0), 72, 8), 73, 0), 74, 64), 75, 31), 76, 0), 77, 0), 78, 64), 79, 31), 80, 0), 81, 0), 82, 112), 83, 141), 84, 208), 85, 21), 1, 30)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 8), 71, 0), 72, 24), 73, 0), 74, 0), 75, 238), 76, 2), 77, 0), 78, 0), 79, 238), 80, 2), 81, 0), 82, 218), 83, 71), 84, 175), 85, 20), 1, 30)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 128), 75, 187), 76, 0), 77, 0), 78, 0), 79, 119), 80, 1), 81, 0), 82, 50), 83, 221), 84, 190), 85, 91), 1, 34)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 6), 71, 0), 72, 24), 73, 0), 74, 0), 75, 119), 76, 1), 77, 0), 78, 214), 79, 135), 80, 1), 81, 0), 82, 172), 83, 144), 84, 78), 85, 110), 1, 30)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 2) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 1), 71, 0), 72, 16), 73, 0), 74, 17), 75, 43), 76, 0), 77, 0), 78, 1), 79, 45), 80, 0), 81, 0), 82, 211), 83, 48), 84, 78), 85, 224), 1, 34)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 5) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 24), 73, 0), 74, 34), 75, 86), 76, 0), 77, 0), 78, 0), 79, 194), 80, 1), 81, 0), 82, 27), 83, 134), 84, 227), 85, 1), 1, 46)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 10) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 4), 71, 0), 72, 16), 73, 0), 74, 0), 75, 125), 76, 0), 77, 0), 78, 24), 79, 26), 80, 5), 81, 0), 82, 190), 83, 181), 84, 187), 85, 249), 1, 66)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 3) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 3), 71, 0), 72, 8), 73, 0), 74, 128), 75, 62), 76, 0), 77, 0), 78, 234), 79, 195), 80, 0), 81, 0), 82, 197), 83, 83), 84, 194), 85, 76), 1, 38)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 64) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 5), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 0), 79, 0), 80, 45), 81, 0), 82, 75), 83, 202), 84, 60), 85, 27), 1, 282)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 7), 71, 0), 72, 24), 73, 0), 74, 128), 75, 187), 76, 0), 77, 0), 78, 1), 79, 0), 80, 0), 81, 0), 82, 39), 83, 194), 84, 211), 85, 32), 1, 30)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 16) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 8), 73, 0), 74, 136), 75, 88), 76, 1), 77, 0), 78, 0), 79, 128), 80, 22), 81, 0), 82, 119), 83, 137), 84, 62), 85, 240), 1, 90)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 4) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 16), 75, 177), 76, 2), 77, 0), 78, 0), 79, 64), 80, 11), 81, 0), 82, 25), 83, 140), 84, 77), 85, 70), 1, 42)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 32) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 24), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 0), 79, 128), 80, 22), 81, 0), 82, 136), 83, 151), 84, 244), 85, 161), 1, 154)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 128)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 1) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 4000)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 0)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 4)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 18)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 21)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 50), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 60), 83, 120), 84, 231), 85, 154), 1, 30)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 116), 65, 116), 66, 97), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 242), 83, 227), 84, 64), 85, 239), 1, 30)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 82), 65, 73), 66, 70), 67, 70), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 108), 83, 185), 84, 173), 85, 224), 1, 30)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 66, 0), 67, 0), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 47), 83, 47), 84, 73), 85, 216), 1, 30)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 0), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 51), 83, 243), 84, 149), 85, 22), 1, 30)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 2), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 158), 83, 55), 84, 251), 85, 247), 1, 30)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 255), 69, 255), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 196), 83, 151), 84, 243), 85, 20), 1, 30)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 0), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 218), 83, 140), 84, 161), 85, 103), 1, 30)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 9), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 75), 83, 182), 84, 8), 85, 250), 1, 30)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 0), 71, 1), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 26), 83, 83), 84, 47), 85, 166), 1, 30)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 0), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 173), 83, 147), 84, 52), 85, 172), 1, 30)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 12), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 35), 83, 115), 84, 8), 85, 182), 1, 30)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 32), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 125), 83, 144), 84, 105), 85, 227), 1, 30)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 64), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 13), 83, 148), 84, 142), 85, 50), 1, 30)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 72), 83, 103), 84, 70), 85, 166), 1, 30)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 63), 75, 31), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 190), 83, 202), 84, 61), 85, 107), 1, 30)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 1), 75, 238), 76, 2), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 151), 83, 27), 84, 187), 85, 116), 1, 30)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 128), 78, 68), 79, 172), 80, 0), 81, 0), 82, 215), 83, 162), 84, 124), 85, 58), 1, 30)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 43), 83, 121), 84, 142), 85, 79), 1, 30)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 1), 79, 0), 80, 0), 81, 128), 82, 110), 83, 157), 84, 138), 85, 26), 1, 30)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 68), 83, 18), 84, 154), 85, 139), 1, 30)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 11), 1, 30)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 0), 79, 180), 80, 45), 81, 0), 82, 8), 83, 117), 84, 243), 85, 173), 1, 300)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_tta(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 64, 84), 65, 84), 66, 65), 67, 49), 68, 1), 69, 0), 70, 2), 71, 0), 72, 16), 73, 0), 74, 68), 75, 172), 76, 0), 77, 0), 78, 68), 79, 172), 80, 0), 81, 0), 82, 69), 83, 18), 84, 154), 85, 139), 1, 29)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1414807857), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_tta(s);
