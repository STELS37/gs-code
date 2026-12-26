// GS-CODE-PURE-GS-NDS-ROM-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Nintendo DS (.nds) 512-byte ROM header with ARM9/ARM7/FNT/FAT bounds & CRC16-Modbus.
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// Region 0 (4096 i32 words):
//   Input:  [0]=op (1=verify, 99=selftest), [1]=buf_len, [64..]=byte buffer (1 byte/word)
//   Output: [0]=MAGIC(1313092420="NDSD"), [1]=OK, [2]=ERR, [3]=VAL(crc16), [4]=PASS, [5]=TOTAL

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 64 + off) & 255;

fn rd_u16le(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256);

fn rd_u31le(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn xor16(a:int, b:int) -> int =
  (a | b) - (a & b);

fn c16_bit(c:int) -> int =
  (c & 1) == 1 ? xor16(c / 2, 40961) : (c / 2);

fn __crc_step(s:ints, i:int) -> ints =
  let c0 = xor16(g(s, 10), rd_b(s, i)) in
  let c1 = c16_bit(c0) in
  let c2 = c16_bit(c1) in
  let c3 = c16_bit(c2) in
  let c4 = c16_bit(c3) in
  let c5 = c16_bit(c4) in
  let c6 = c16_bit(c5) in
  let c7 = c16_bit(c6) in
  let c8 = c16_bit(c7) in
  ints_set(s, 10, c8);

fn set_res(s:ints, ok:int, err:int, val:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 0, 1313092420), 1, ok), 2, err), 3, val);

fn __clr_buf(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn is_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;

fn is_bad_ascii(b:int) -> int =
  (b != 0 && (b < 32 || b > 126)) ? 1 : 0;

fn __chk_title_step(s:ints, i:int) -> ints =
  is_bad_ascii(rd_b(s, i)) == 1 ? ints_set(s, 11, g(s, 11) + 1) : s;

fn __nds_crc_fin(s:ints) -> ints =
  let exp_crc = g(s, 10) in
  let got_crc = rd_u16le(s, 350) in
  exp_crc != got_crc ? set_res(s, 0, 13, 0) : set_res(s, 1, 0, exp_crc);

fn __nds_fin(s:ints, pre_err:int) -> ints =
  let title_bad = g(s, 11) in
  let err = pre_err == 1 ? 1 : (title_bad > 0 ? 2 : pre_err) in
  err != 0 ? set_res(s, 0, err, 0) : __nds_crc_fin(iterate(__crc_step, 350, ints_set(s, 10, 65535)));

fn verify_nds(s:ints) -> ints =
  let blen = g(s, 1) in
  let gc_ok = (is_alnum(rd_b(s, 12)) == 1 && is_alnum(rd_b(s, 13)) == 1 && is_alnum(rd_b(s, 14)) == 1 && is_alnum(rd_b(s, 15)) == 1) ? 1 : 0 in
  let mc_ok = (is_alnum(rd_b(s, 16)) == 1 && is_alnum(rd_b(s, 17)) == 1) ? 1 : 0 in
  let unit = rd_b(s, 18) in
  let unit_ok = (unit == 0 || unit == 2 || unit == 3) ? 1 : 0 in
  let cap = rd_b(s, 20) in
  let rom_hi = has_hi_bit(s, 128) in
  let rom_sz = rd_u31le(s, 128) in
  let hdr_hi = has_hi_bit(s, 132) in
  let hdr_sz = rd_u31le(s, 132) in
  let a9o_hi = has_hi_bit(s, 32) in
  let a9o = rd_u31le(s, 32) in
  let a9s_hi = has_hi_bit(s, 44) in
  let a9s = rd_u31le(s, 44) in
  let a7o_hi = has_hi_bit(s, 48) in
  let a7o = rd_u31le(s, 48) in
  let a7s_hi = has_hi_bit(s, 60) in
  let a7s = rd_u31le(s, 60) in
  let fnto_hi = has_hi_bit(s, 64) in
  let fnto = rd_u31le(s, 64) in
  let fnts_hi = has_hi_bit(s, 68) in
  let fnts = rd_u31le(s, 68) in
  let fato_hi = has_hi_bit(s, 72) in
  let fato = rd_u31le(s, 72) in
  let fats_hi = has_hi_bit(s, 76) in
  let fats = rd_u31le(s, 76) in
  let a9_ok = (a9o_hi == 0 && a9s_hi == 0 && a9o >= 512 && a9s > 0 && a9o <= rom_sz && a9s <= rom_sz - a9o) ? 1 : 0 in
  let a7_ok = (a7o_hi == 0 && a7s_hi == 0 && a7o >= 512 && a7s > 0 && a7o <= rom_sz && a7s <= rom_sz - a7o) ? 1 : 0 in
  let fnt_ok = (fnto_hi == 0 && fnts_hi == 0 && fnto >= 512 && fnto <= rom_sz && fnts <= rom_sz - fnto) ? 1 : 0 in
  let fat_ok = (fato_hi == 0 && fats_hi == 0 && fato >= 512 && fato <= rom_sz && fats <= rom_sz - fato) ? 1 : 0 in
  let pre_err = blen < 512 ? 1 :
                gc_ok == 0 ? 3 :
                mc_ok == 0 ? 4 :
                unit_ok == 0 ? 5 :
                cap > 12 ? 6 :
                (rom_hi != 0 || rom_sz < 512) ? 7 :
                (hdr_hi != 0 || hdr_sz < 512 || hdr_sz > 16384) ? 8 :
                a9_ok == 0 ? 9 :
                a7_ok == 0 ? 10 :
                fnt_ok == 0 ? 11 :
                fat_ok == 0 ? 12 : 0 in
  __nds_fin(iterate(__chk_title_step, 12, ints_set(s, 11, 0)), pre_err);

fn __t_fin_0(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 49086) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_0(s:ints) -> ints =
  __t_fin_0(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 190), 415, 191), 1, 512)));

fn __t_fin_1(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 32158) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_1(s:ints) -> ints =
  __t_fin_1(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 2), 414, 158), 415, 125), 1, 512)));

fn __t_fin_2(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 28805) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_2(s:ints) -> ints =
  __t_fin_2(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 66), 78, 67), 79, 68), 80, 90), 81, 90), 82, 2), 84, 12), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 133), 415, 112), 1, 1024)));

fn __t_fin_3(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 23229) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_3(s:ints) -> ints =
  __t_fin_3(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 48), 77, 49), 78, 50), 79, 51), 80, 97), 81, 98), 82, 3), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 189), 415, 90), 1, 512)));

fn __t_fin_4(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 41389) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_4(s:ints) -> ints =
  __t_fin_4(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 80), 65, 79), 66, 75), 67, 69), 68, 77), 69, 79), 70, 78), 71, 32), 72, 66), 73, 50), 76, 73), 77, 82), 78, 69), 79, 79), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 173), 415, 161), 1, 512)));

fn __t_fin_5(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 57583) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_5(s:ints) -> ints =
  __t_fin_5(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 2), 108, 1), 113, 2), 124, 1), 129, 2), 137, 2), 192, 1), 193, 2), 197, 2), 414, 239), 415, 224), 1, 512)));

fn __t_fin_6(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 4484) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_6(s:ints) -> ints =
  __t_fin_6(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 64), 113, 64), 125, 64), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 132), 415, 17), 1, 512)));

fn __t_fin_7(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 24139) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_7(s:ints) -> ints =
  __t_fin_7(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 84), 65, 69), 66, 83), 67, 84), 68, 32), 69, 49), 70, 50), 71, 51), 72, 52), 73, 53), 74, 54), 75, 55), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 10), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 75), 415, 94), 1, 512)));

fn __t_fin_8(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 64857) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_8(s:ints) -> ints =
  __t_fin_8(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 71), 65, 65), 66, 77), 67, 69), 69, 74), 70, 85), 71, 78), 72, 75), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 89), 415, 253), 1, 512)));

fn __t_fin_9(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 44664) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_9(s:ints) -> ints =
  __t_fin_9(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 194, 1), 197, 16), 414, 120), 415, 174), 1, 512)));

fn __t_fin_10(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 15544) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_10(s:ints) -> ints =
  __t_fin_10(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 1), 137, 90), 141, 1), 193, 92), 197, 64), 414, 184), 415, 60), 1, 512)));

fn __t_fin_11(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 1 && er == 0 && vl == 40350) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_11(s:ints) -> ints =
  __t_fin_11(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 90), 77, 57), 78, 97), 79, 48), 80, 57), 81, 122), 84, 5), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 158), 415, 157), 1, 512)));

fn __t_fin_12(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_12(s:ints) -> ints =
  __t_fin_12(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 190), 415, 191), 1, 0)));

fn __t_fin_13(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_13(s:ints) -> ints =
  __t_fin_13(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 190), 415, 191), 1, 128)));

fn __t_fin_14(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_14(s:ints) -> ints =
  __t_fin_14(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 190), 415, 191), 1, 350)));

fn __t_fin_15(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 1 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_15(s:ints) -> ints =
  __t_fin_15(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 190), 415, 191), 1, 511)));

fn __t_fin_16(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_16(s:ints) -> ints =
  __t_fin_16(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 66), 65, 65), 66, 68), 67, 7), 68, 84), 69, 73), 70, 84), 71, 76), 72, 69), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 172), 415, 233), 1, 512)));

fn __t_fin_17(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_17(s:ints) -> ints =
  __t_fin_17(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 66), 65, 65), 66, 68), 67, 127), 68, 84), 69, 73), 70, 84), 71, 76), 72, 69), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 64), 415, 29), 1, 512)));

fn __t_fin_18(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 2 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_18(s:ints) -> ints =
  __t_fin_18(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 66), 65, 65), 66, 68), 67, 128), 68, 84), 69, 73), 70, 84), 71, 76), 72, 69), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 7), 415, 10), 1, 512)));

fn __t_fin_19(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_19(s:ints) -> ints =
  __t_fin_19(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 66), 78, 45), 79, 68), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 206), 415, 54), 1, 512)));

fn __t_fin_20(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_20(s:ints) -> ints =
  __t_fin_20(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 66), 78, 32), 79, 68), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 110), 415, 151), 1, 512)));

fn __t_fin_21(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 3 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_21(s:ints) -> ints =
  __t_fin_21(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 77, 66), 78, 67), 79, 68), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 187), 415, 54), 1, 512)));

fn __t_fin_22(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_22(s:ints) -> ints =
  __t_fin_22(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 33), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 236), 415, 179), 1, 512)));

fn __t_fin_23(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 4 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_23(s:ints) -> ints =
  __t_fin_23(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 32), 81, 32), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 165), 415, 150), 1, 512)));

fn __t_fin_24(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_24(s:ints) -> ints =
  __t_fin_24(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 82, 1), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 158), 415, 122), 1, 512)));

fn __t_fin_25(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 5 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_25(s:ints) -> ints =
  __t_fin_25(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 82, 255), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 164), 415, 99), 1, 512)));

fn __t_fin_26(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_26(s:ints) -> ints =
  __t_fin_26(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 13), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 78), 415, 142), 1, 512)));

fn __t_fin_27(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 6 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_27(s:ints) -> ints =
  __t_fin_27(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 255), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 249), 415, 191), 1, 512)));

fn __t_fin_28(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_28(s:ints) -> ints =
  __t_fin_28(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 192, 255), 193, 1), 197, 64), 414, 167), 415, 96), 1, 512)));

fn __t_fin_29(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 7 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_29(s:ints) -> ints =
  __t_fin_29(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 195, 128), 197, 64), 414, 183), 415, 66), 1, 512)));

fn __t_fin_30(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_30(s:ints) -> ints =
  __t_fin_30(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 196, 255), 197, 1), 414, 122), 415, 95), 1, 512)));

fn __t_fin_31(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_31(s:ints) -> ints =
  __t_fin_31(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 196, 1), 197, 64), 414, 175), 415, 5), 1, 512)));

fn __t_fin_32(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 8 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_32(s:ints) -> ints =
  __t_fin_32(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 199, 128), 414, 192), 415, 250), 1, 512)));

fn __t_fin_33(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_33(s:ints) -> ints =
  __t_fin_33(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 96, 255), 97, 1), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 159), 415, 97), 1, 512)));

fn __t_fin_34(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_34(s:ints) -> ints =
  __t_fin_34(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 245), 415, 120), 1, 512)));

fn __t_fin_35(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 9 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_35(s:ints) -> ints =
  __t_fin_35(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 112), 108, 1), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 194), 415, 173), 1, 512)));

fn __t_fin_36(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_36(s:ints) -> ints =
  __t_fin_36(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 1), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 162), 415, 74), 1, 512)));

fn __t_fin_37(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_37(s:ints) -> ints =
  __t_fin_37(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 82), 415, 87), 1, 512)));

fn __t_fin_38(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 10 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_38(s:ints) -> ints =
  __t_fin_38(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 115, 128), 125, 1), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 71), 415, 136), 1, 512)));

fn __t_fin_39(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_39(s:ints) -> ints =
  __t_fin_39(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 1), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 17), 415, 241), 1, 512)));

fn __t_fin_40(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 11 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_40(s:ints) -> ints =
  __t_fin_40(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 127), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 6), 415, 67), 1, 512)));

fn __t_fin_41(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 12 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_41(s:ints) -> ints =
  __t_fin_41(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 127), 141, 2), 193, 128), 197, 64), 414, 162), 415, 236), 1, 512)));

fn __t_fin_42(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_42(s:ints) -> ints =
  __t_fin_42(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 191), 415, 191), 1, 512)));

fn __t_fin_43(s:ints) -> ints =
  let ok = g(s, 1) in
  let er = g(s, 2) in
  let vl = g(s, 3) in
  let hit = (ok == 0 && er == 13 && vl == 0) ? 1 : 0 in
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  ints_set(ints_set(s, 12, pc + hit), 13, tc + 1);

fn t_case_43(s:ints) -> ints =
  __t_fin_43(verify_nds(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(__clr_buf, 512, s), 64, 78), 65, 69), 66, 87), 67, 32), 68, 77), 69, 65), 70, 82), 71, 73), 72, 79), 76, 65), 77, 50), 78, 68), 79, 69), 80, 48), 81, 49), 84, 9), 97, 64), 109, 16), 113, 80), 125, 8), 129, 88), 133, 2), 137, 90), 141, 2), 193, 128), 197, 64), 414, 190), 415, 63), 1, 512)));

fn __selftest_fin(s:ints) -> ints =
  let pc = g(s, 12) in
  let tc = g(s, 13) in
  let all_ok = pc == tc ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1313092420), 1, all_ok), 2, 0), 3, pc), 4, pc), 5, tc);

fn run_selftest(s:ints) -> ints =
  __selftest_fin(t_case_43(t_case_42(t_case_41(t_case_40(t_case_39(t_case_38(t_case_37(t_case_36(t_case_35(t_case_34(t_case_33(t_case_32(t_case_31(t_case_30(t_case_29(t_case_28(t_case_27(t_case_26(t_case_25(t_case_24(t_case_23(t_case_22(t_case_21(t_case_20(t_case_19(t_case_18(t_case_17(t_case_16(t_case_15(t_case_14(t_case_13(t_case_12(t_case_11(t_case_10(t_case_9(t_case_8(t_case_7(t_case_6(t_case_5(t_case_4(t_case_3(t_case_2(t_case_1(t_case_0(ints_set(ints_set(s, 12, 0), 13, 0))))))))))))))))))))))))))))))))))))))))))))));

fn main(s:ints) -> ints =
  g(s, 0) == 99 ? run_selftest(s) : verify_nds(s);
