// Sega Master System / Game Gear (.sms/.gg) 16-byte TMR SEGA ROM header validator (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// State layout: s[0..63] raw bytes; s[1024]=ok, s[1025]=err
// s[1026]=csum, s[1027]=version, s[1028]=region, s[1029]=sz_code
// Error codes: 0=OK 1=TRUNC 2=OFFSET 3=MAGIC 4=BCD 5=REGION 6=SIZE_CODE

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);
fn fail(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);
fn is_std_off(off:int) -> int = (off == 0 || off == 8176 || off == 16368 || off == 32752) ? 1 : 0;
fn is_sz_ok(z:int) -> int = (z <= 2 || (z >= 10 && z <= 15)) ? 1 : 0;
fn bcd_bad(b:int) -> int = ((b % 16) > 9 || (b / 16) > 9) ? 1 : 0;

fn chk_sz(s:ints, o:int, reg:int, sz:int) -> ints = (is_sz_ok(sz) == 0) ? fail(s, 6) : w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, r(s, o + 10) + r(s, o + 11) * 256), 1027, r(s, o + 14) % 16), 1028, reg), 1029, sz);
fn chk_reg(s:ints, o:int, b15:int) -> ints = ((b15 / 16) < 3 || (b15 / 16) > 7) ? fail(s, 5) : chk_sz(s, o, b15 / 16, b15 % 16);
fn chk_bcd(s:ints, o:int) -> ints = (bcd_bad(r(s, o + 12)) == 1 || bcd_bad(r(s, o + 13)) == 1 || (r(s, o + 14) / 16) > 9) ? fail(s, 4) : chk_reg(s, o, r(s, o + 15));
fn chk_magic(s:ints, o:int) -> ints = (r(s, o) != 84 || r(s, o + 1) != 77 || r(s, o + 2) != 82 || r(s, o + 3) != 32 || r(s, o + 4) != 83 || r(s, o + 5) != 69 || r(s, o + 6) != 71 || r(s, o + 7) != 65) ? fail(s, 3) : chk_bcd(s, o);
fn chk_bounds(s:ints, blen:int, o:int) -> ints = (o + 16 > blen) ? fail(s, 1) : chk_magic(s, o);
fn parse_tmr(s:ints, blen:int, o:int) -> ints = (is_std_off(o) == 0) ? fail(s, 2) : chk_bounds(s, blen, o);

// Test 1: pos_sms_export_128k (blen=16, off=0)
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 2: pos_sms_japan_256k (blen=16, off=0)
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 63), 16, 0));
// Test 3: pos_gg_japan_512k (blen=16, off=0)
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 80), 16, 0));
// Test 4: pos_gg_export_1m (blen=16, off=0)
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 97), 16, 0));
// Test 5: pos_gg_intl_2m (blen=16, off=0)
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 114), 16, 0));
// Test 6: pos_sz_0x0a_8k (blen=16, off=0)
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 74), 16, 0));
// Test 7: pos_sz_0x0b_16k (blen=16, off=0)
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 75), 16, 0));
// Test 8: pos_sz_0x0d_48k (blen=16, off=0)
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 77), 16, 0));
// Test 9: pos_sz_0x0e_64k (blen=16, off=0)
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 78), 16, 0));
// Test 10: pos_bcd_all_zeros (blen=16, off=0)
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 15, 76), 16, 0));
// Test 11: pos_bcd_all_nines (blen=16, off=0)
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 153), 13, 153), 14, 159), 15, 76), 16, 0));
// Test 12: pos_rsv_spaces (blen=16, off=0)
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 8, 32), 9, 32), 10, 255), 11, 255), 12, 18), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 13: pos_slice_larger_than_16 (blen=32, off=0)
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 32, 0));
// Test 14: pos_ver_nibble_15 (blen=16, off=0)
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 15), 15, 76), 16, 0));
// Test 15: neg_trunc_0 (blen=0, off=0)
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_tmr(clr_range(s, 1), 0, 0));
// Test 16: neg_trunc_15 (blen=15, off=0)
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 15), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 0));
// Test 17: neg_off_1fff_oob (blen=16, off=8176)
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 8176));
// Test 18: neg_off_3fff_oob (blen=16, off=16368)
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 16368));
// Test 19: neg_off_7fff_oob (blen=16, off=32752)
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 32752));
// Test 20: neg_off_bad_1 (blen=32, off=1)
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 32, 1));
// Test 21: neg_off_bad_16 (blen=32, off=16)
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 32, 16));
// Test 22: neg_off_bad_neg (blen=32, off=-1)
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 32, -1));
// Test 23: neg_magic_0 (blen=16, off=0)
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 83), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 24: neg_magic_lower (blen=16, off=0)
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 116), 1, 109), 2, 114), 3, 32), 4, 115), 5, 101), 6, 103), 7, 97), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 25: neg_magic_no_sp (blen=16, off=0)
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 95), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 26: neg_magic_7 (blen=16, off=0)
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 66), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 27: neg_bcd_p0_lo_a (blen=16, off=0)
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 10), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 28: neg_bcd_p0_hi_a (blen=16, off=0)
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 160), 13, 52), 14, 80), 15, 76), 16, 0));
// Test 29: neg_bcd_p1_lo_f (blen=16, off=0)
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 15), 14, 80), 15, 76), 16, 0));
// Test 30: neg_bcd_p1_hi_b (blen=16, off=0)
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 176), 14, 80), 15, 76), 16, 0));
// Test 31: neg_bcd_p2_hi_a (blen=16, off=0)
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 160), 15, 76), 16, 0));
// Test 32: neg_bcd_p2_hi_f (blen=16, off=0)
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 255), 15, 76), 16, 0));
// Test 33: neg_region_0 (blen=16, off=0)
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 12), 16, 0));
// Test 34: neg_region_2 (blen=16, off=0)
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 44), 16, 0));
// Test 35: neg_region_8 (blen=16, off=0)
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 140), 16, 0));
// Test 36: neg_region_15 (blen=16, off=0)
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 252), 16, 0));
// Test 37: neg_sz_3 (blen=16, off=0)
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 67), 16, 0));
// Test 38: neg_sz_4 (blen=16, off=0)
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 68), 16, 0));
// Test 39: neg_sz_5 (blen=16, off=0)
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 69), 16, 0));
// Test 40: neg_sz_6 (blen=16, off=0)
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 70), 16, 0));
// Test 41: neg_sz_7 (blen=16, off=0)
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 71), 16, 0));
// Test 42: neg_sz_8 (blen=16, off=0)
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 72), 16, 0));
// Test 43: neg_sz_9 (blen=16, off=0)
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 18), 13, 52), 14, 80), 15, 73), 16, 0));
// Test 44: neg_bcd_p0_ff (blen=16, off=0)
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_tmr(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 84), 1, 77), 2, 82), 3, 32), 4, 83), 5, 69), 6, 71), 7, 65), 10, 52), 11, 18), 12, 255), 13, 52), 14, 80), 15, 76), 16, 0));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1414353457);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
