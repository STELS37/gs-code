// PlayStation Sound Format (.psf / .minipsf) 16-byte header & [TAG] verifier (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// State layout: s[0..511] raw bytes; s[1024]=ok, s[1025]=err
// s[1026]=ver, s[1027]=rsv, s[1028]=exe, s[1029]=tag_off, s[1030]=blen
// s[1031]=pos, s[1032]=mode, s[1033]=lines, s[1034]=done
// Error codes: 0=OK 1=TRUNC 2=MAGIC 3=VERSION 4=OVERFLOW 5=BOUNDS 6=TAG_MAGIC 7=TAG_SYNTAX

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);
fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;
fn hi16(s:ints, off:int) -> int = r(s, off + 2) + r(s, off + 3);
fn is_prn(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_ver_ok(v:int) -> int = (v == 1 || v == 2 || v == 17 || v == 18 || v == 33 || v == 34 || v == 35 || v == 65) ? 1 : 0;

fn fail(s:ints, code:int) -> ints = w(w(w(s, 1024, 0), 1025, code), 1034, 1);
fn tag_adv(s:ints, next_mode:int, add_line:int) -> ints = w(w(w(s, 1031, r(s, 1031) + 1), 1032, next_mode), 1033, r(s, 1033) + add_line);
fn tag_byte_m2(s:ints, b:int) -> ints = (b == 10) ? tag_adv(s, 0, 1) : ((is_prn(b) == 1) ? tag_adv(s, 2, 0) : fail(s, 7));
fn tag_byte_m1(s:ints, b:int) -> ints = (b == 61) ? tag_adv(s, 2, 0) : ((is_prn(b) == 1) ? tag_adv(s, 1, 0) : fail(s, 7));
fn tag_byte_m0(s:ints, b:int) -> ints = (b != 61 && is_prn(b) == 1) ? tag_adv(s, 1, 0) : fail(s, 7);
fn tag_byte(s:ints, m:int, b:int) -> ints = (m == 0) ? tag_byte_m0(s, b) : ((m == 1) ? tag_byte_m1(s, b) : tag_byte_m2(s, b));
fn tag_eof(s:ints) -> ints = (r(s, 1032) == 0 && r(s, 1033) >= 1) ? w(s, 1034, 1) : fail(s, 7);
fn step_tag(s:ints, i:int) -> ints = (r(s, 1034) == 1) ? s : ((r(s, 1031) >= r(s, 1030)) ? tag_eof(s) : tag_byte(s, r(s, 1032), r(s, r(s, 1031))));
fn tag_finish(s:ints) -> ints = (r(s, 1024) == 0) ? s : ((r(s, 1034) == 1) ? s : fail(s, 7));
fn parse_tag_body(s:ints, toff:int, blen:int) -> ints = tag_finish(iterate(step_tag, 256, w(w(w(w(s, 1031, toff + 5), 1032, 0), 1033, 0), 1034, 0)));
fn chk_tag_magic(s:ints, toff:int, blen:int) -> ints = (toff + 5 > blen || r(s, toff) != 91 || r(s, toff + 1) != 84 || r(s, toff + 2) != 65 || r(s, toff + 3) != 71 || r(s, toff + 4) != 93) ? fail(s, 6) : parse_tag_body(s, toff, blen);
fn chk_tag(s:ints, toff:int, blen:int) -> ints = (toff == blen) ? s : chk_tag_magic(s, toff, blen);

fn chk_bounds(s:ints, rsv:int, exe:int, blen:int) -> ints = (16 + rsv + exe > blen) ? fail(s, 5) : chk_tag(w(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, r(s, 3)), 1027, rsv), 1028, exe), 1029, 16 + rsv + exe), 1030, blen), 16 + rsv + exe, blen);
fn chk_overflow(s:ints, blen:int) -> ints = (hi16(s, 4) != 0 || hi16(s, 8) != 0) ? fail(s, 4) : chk_bounds(s, u16le(s, 4), u16le(s, 8), blen);
fn chk_ver(s:ints, blen:int) -> ints = (is_ver_ok(r(s, 3)) == 0) ? fail(s, 3) : chk_overflow(s, blen);
fn chk_magic(s:ints, blen:int) -> ints = (r(s, 0) != 80 || r(s, 1) != 83 || r(s, 2) != 70) ? fail(s, 2) : chk_ver(s, blen);
fn parse_psf(s:ints, blen:int) -> ints = (blen < 16) ? fail(s, 1) : chk_magic(s, blen);

// Test 1: pos_v01_min_16 (len=16)
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 2: pos_v02_ps2 (len=20)
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 20), 0, 80), 1, 83), 2, 70), 3, 2), 8, 4), 12, 120), 13, 86), 14, 52), 15, 18), 20));
// Test 3: pos_v11_saturn (len=20)
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_psf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 20), 0, 80), 1, 83), 2, 70), 3, 17), 4, 2), 8, 2), 12, 120), 13, 86), 14, 52), 15, 18), 20));
// Test 4: pos_v12_dc (len=28)
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_psf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 28), 0, 80), 1, 83), 2, 70), 3, 18), 4, 4), 8, 8), 12, 120), 13, 86), 14, 52), 15, 18), 28));
// Test 5: pos_v21_ps2_iop (len=17)
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 17), 0, 80), 1, 83), 2, 70), 3, 33), 8, 1), 12, 120), 13, 86), 14, 52), 15, 18), 17));
// Test 6: pos_v22_gsf (len=24)
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 24), 0, 80), 1, 83), 2, 70), 3, 34), 4, 8), 12, 120), 13, 86), 14, 52), 15, 18), 24));
// Test 7: pos_v23_ssf (len=24)
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_psf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 24), 0, 80), 1, 83), 2, 70), 3, 35), 4, 4), 8, 4), 12, 120), 13, 86), 14, 52), 15, 18), 24));
// Test 8: pos_v41_qsf (len=32)
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 32), 0, 80), 1, 83), 2, 70), 3, 65), 8, 16), 12, 120), 13, 86), 14, 52), 15, 18), 32));
// Test 9: pos_tag_single (len=37)
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 37), 0, 80), 1, 83), 2, 70), 3, 1), 8, 4), 12, 120), 13, 86), 14, 52), 15, 18), 20, 91), 21, 84), 22, 65), 23, 71), 24, 93), 25, 116), 26, 105), 27, 116), 28, 108), 29, 101), 30, 61), 31, 84), 32, 104), 33, 101), 34, 109), 35, 101), 36, 10), 37));
// Test 10: pos_tag_multi (len=49)
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 49), 0, 80), 1, 83), 2, 70), 3, 1), 4, 2), 8, 2), 12, 120), 13, 86), 14, 52), 15, 18), 20, 91), 21, 84), 22, 65), 23, 71), 24, 93), 25, 116), 26, 105), 27, 116), 28, 108), 29, 101), 30, 61), 31, 77), 32, 97), 33, 105), 34, 110), 35, 10), 36, 97), 37, 114), 38, 116), 39, 105), 40, 115), 41, 116), 42, 61), 43, 78), 44, 111), 45, 98), 46, 117), 47, 111), 48, 10), 49));
// Test 11: pos_tag_eq_in_val (len=29)
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 29), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 117), 22, 114), 23, 108), 24, 61), 25, 97), 26, 61), 27, 98), 28, 10), 29));
// Test 12: pos_tag_empty_val (len=27)
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 27), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 110), 22, 111), 23, 116), 24, 101), 25, 61), 26, 10), 27));
// Test 13: neg_trunc_0 (len=0)
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_psf(clr_range(s, 1), 0));
// Test 14: neg_trunc_15 (len=15)
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_psf(w(w(w(w(clr_range(s, 15), 0, 80), 1, 83), 2, 70), 3, 1), 15));
// Test 15: neg_magic_0 (len=16)
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 81), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 16: neg_magic_1 (len=16)
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 84), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 17: neg_magic_2 (len=16)
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 71), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 18: neg_magic_lower (len=16)
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 112), 1, 115), 2, 102), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 19: neg_ver_0x00 (len=16)
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_psf(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 20: neg_ver_0x03 (len=16)
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 3), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 21: neg_ver_0x10 (len=16)
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 16), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 22: neg_ver_0x20 (len=16)
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 32), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 23: neg_ver_0x40 (len=16)
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 64), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 24: neg_ver_0xff (len=16)
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_psf(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 255), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 25: neg_rsv_hibyte (len=16)
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 1), 6, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 26: neg_rsv_bit31 (len=16)
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 1), 7, 128), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 27: neg_exe_hibyte (len=16)
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 1), 10, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 28: neg_exe_bit31 (len=16)
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_psf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 16), 0, 80), 1, 83), 2, 70), 3, 1), 8, 4), 11, 128), 12, 120), 13, 86), 14, 52), 15, 18), 16));
// Test 29: neg_bounds_rsv_oob (len=25)
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 25), 0, 80), 1, 83), 2, 70), 3, 1), 4, 10), 12, 120), 13, 86), 14, 52), 15, 18), 25));
// Test 30: neg_bounds_exe_oob (len=25)
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 25), 0, 80), 1, 83), 2, 70), 3, 1), 8, 10), 12, 120), 13, 86), 14, 52), 15, 18), 25));
// Test 31: neg_bounds_sum_oob (len=25)
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_psf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 25), 0, 80), 1, 83), 2, 70), 3, 1), 4, 5), 8, 5), 12, 120), 13, 86), 14, 52), 15, 18), 25));
// Test 32: neg_tag_short_1 (len=17)
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_psf(w(w(w(w(w(w(w(w(w(clr_range(s, 17), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17));
// Test 33: neg_tag_short_4 (len=20)
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 20), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20));
// Test 34: neg_tag_bad_magic (len=25)
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 25), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 66), 18, 65), 19, 68), 20, 93), 21, 107), 22, 61), 23, 118), 24, 10), 25));
// Test 35: neg_tag_trailing_garbage (len=20)
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 20), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 74), 17, 85), 18, 78), 19, 75), 20));
// Test 36: neg_tag_empty (len=21)
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 21), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21));
// Test 37: neg_tag_no_eq (len=27)
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 27), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 116), 22, 105), 23, 116), 24, 108), 25, 101), 26, 10), 27));
// Test 38: neg_tag_empty_key (len=26)
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 26), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 61), 22, 118), 23, 97), 24, 108), 25, 10), 26));
// Test 39: neg_tag_no_nl (len=24)
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 24), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 107), 22, 61), 23, 118), 24));
// Test 40: neg_tag_ctrl_in_key (len=27)
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 27), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 97), 22, 1), 23, 98), 24, 61), 25, 118), 26, 10), 27));
// Test 41: neg_tag_ctrl_in_val (len=27)
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 27), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 107), 22, 61), 23, 97), 24, 2), 25, 98), 26, 10), 27));
// Test 42: neg_tag_hi_in_val (len=25)
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 25), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 107), 22, 61), 23, 128), 24, 10), 25));
// Test 43: neg_tag_blank_line (len=22)
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 22), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 10), 22));
// Test 44: neg_tag_second_line_bad (len=29)
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_psf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 29), 0, 80), 1, 83), 2, 70), 3, 1), 12, 120), 13, 86), 14, 52), 15, 18), 16, 91), 17, 84), 18, 65), 19, 71), 20, 93), 21, 97), 22, 61), 23, 49), 24, 10), 25, 98), 26, 97), 27, 100), 28, 10), 29));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1347634737);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
