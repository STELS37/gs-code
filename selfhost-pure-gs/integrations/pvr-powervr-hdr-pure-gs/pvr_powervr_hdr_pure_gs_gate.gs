// PowerVR PVR v3 texture container header parser & security verifier (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// State layout: s[0..255] raw bytes; s[1024]=ok, s[1025]=err
// s[1026]=flags, s[1027]=colour_space, s[1028]=channel_type, s[1029]=height, s[1030]=width
// s[1031]=depth, s[1032]=num_surfaces, s[1033]=num_faces, s[1034]=mip_map_count, s[1035]=meta_size
// Error codes: 0=OK 1=TRUNC 2=MAGIC 3=FLAGS 4=CSPACE 5=CTYPE 6=DIM 7=SURF 8=FACES 9=MIPS 10=META

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);
fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;
fn hi16(s:ints, off:int) -> int = r(s, off + 2) + r(s, off + 3);
fn hi24(s:ints, off:int) -> int = r(s, off + 1) + r(s, off + 2) + r(s, off + 3);

fn fail(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);
fn succeed(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, r(s, 4)), 1027, r(s, 16)), 1028, r(s, 20)), 1029, u16le(s, 24)), 1030, u16le(s, 28)), 1031, u16le(s, 32)), 1032, r(s, 36)), 1033, r(s, 40)), 1034, r(s, 44)), 1035, u16le(s, 48));

fn chk_meta(s:ints, blen:int) -> ints = (hi16(s, 48) != 0 || 52 + u16le(s, 48) > blen) ? fail(s, 10) : succeed(s);
fn chk_mips(s:ints, blen:int) -> ints = (hi24(s, 44) != 0 || r(s, 44) < 1 || r(s, 44) > 15) ? fail(s, 9) : chk_meta(s, blen);
fn chk_faces(s:ints, blen:int) -> ints = (hi24(s, 40) != 0 || (r(s, 40) != 1 && r(s, 40) != 6)) ? fail(s, 8) : chk_mips(s, blen);
fn chk_surf(s:ints, blen:int) -> ints = (hi24(s, 36) != 0 || r(s, 36) < 1 || r(s, 36) > 64) ? fail(s, 7) : chk_faces(s, blen);
fn chk_depth(s:ints, blen:int) -> ints = (hi16(s, 32) != 0 || u16le(s, 32) < 1 || u16le(s, 32) > 256) ? fail(s, 6) : chk_surf(s, blen);
fn chk_width(s:ints, blen:int) -> ints = (hi16(s, 28) != 0 || u16le(s, 28) < 1 || u16le(s, 28) > 16384) ? fail(s, 6) : chk_depth(s, blen);
fn chk_height(s:ints, blen:int) -> ints = (hi16(s, 24) != 0 || u16le(s, 24) < 1 || u16le(s, 24) > 16384) ? fail(s, 6) : chk_width(s, blen);
fn chk_ctype(s:ints, blen:int) -> ints = (hi24(s, 20) != 0 || r(s, 20) > 11) ? fail(s, 5) : chk_height(s, blen);
fn chk_cspace(s:ints, blen:int) -> ints = (hi24(s, 16) != 0 || (r(s, 16) != 0 && r(s, 16) != 1)) ? fail(s, 4) : chk_ctype(s, blen);
fn chk_flags(s:ints, blen:int) -> ints = (hi24(s, 4) != 0 || (r(s, 4) != 0 && r(s, 4) != 2)) ? fail(s, 3) : chk_cspace(s, blen);
fn chk_magic(s:ints, blen:int) -> ints = (r(s, 0) != 80 || r(s, 1) != 86 || r(s, 2) != 82 || r(s, 3) != 3) ? fail(s, 2) : chk_flags(s, blen);
fn parse_pvr(s:ints, blen:int) -> ints = (blen < 52) ? fail(s, 1) : chk_magic(s, blen);

// Test 1: pos_minimal_52 (len=52)
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 2: pos_flags_premult_2 (len=52)
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 4, 2), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 3: pos_cspace_srgb_1 (len=52)
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 16, 1), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 4: pos_ctype_11_max (len=52)
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 20, 11), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 5: pos_dims_min_1x1x1 (len=52)
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 1), 28, 1), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 6: pos_dims_max_16384 (len=52)
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 25, 64), 29, 64), 33, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 7: pos_surf_64_max (len=52)
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 64), 40, 1), 44, 1), 52));
// Test 8: pos_faces_6_cube (len=52)
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 6), 44, 1), 52));
// Test 9: pos_mips_15_max (len=52)
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 15), 52));
// Test 10: pos_meta_exact_16 (len=68)
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 68), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 48, 16), 68));
// Test 11: pos_meta_smaller_than_extra (len=76)
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 76), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 48, 8), 76));
// Test 12: neg_trunc_0 (len=0)
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_pvr(clr_range(s, 1), 0));
// Test 13: neg_trunc_51 (len=51)
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 51), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 51));
// Test 14: neg_magic_pvr2 (len=52)
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 2), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 15: neg_magic_bad_0 (len=52)
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 81), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 16: neg_magic_bit31 (len=52)
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 131), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 17: neg_flags_1 (len=52)
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 4, 1), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 18: neg_flags_3 (len=52)
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 4, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 19: neg_flags_4 (len=52)
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 4, 4), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 20: neg_flags_hibyte (len=52)
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 7, 1), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 21: neg_cspace_2 (len=52)
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 16, 2), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 22: neg_cspace_hibyte (len=52)
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 19, 128), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 23: neg_ctype_12 (len=52)
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 20, 12), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 24: neg_ctype_255 (len=52)
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 20, 255), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 25: neg_ctype_hibyte (len=52)
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 22, 1), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 26: neg_height_0 (len=52)
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_pvr(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 27: neg_height_16385 (len=52)
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 1), 25, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 28: neg_height_hibyte (len=52)
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 26, 1), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 29: neg_width_0 (len=52)
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_pvr(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 30: neg_width_16385 (len=52)
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 1), 29, 64), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 31: neg_width_bit31 (len=52)
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 31, 128), 32, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 32: neg_depth_0 (len=52)
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_pvr(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 36, 1), 40, 1), 44, 1), 52));
// Test 33: neg_depth_257 (len=52)
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 33, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 34: neg_depth_hibyte (len=52)
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 34, 1), 36, 1), 40, 1), 44, 1), 52));
// Test 35: neg_surf_0 (len=52)
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_pvr(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 40, 1), 44, 1), 52));
// Test 36: neg_surf_65 (len=52)
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 65), 40, 1), 44, 1), 52));
// Test 37: neg_surf_hibyte (len=52)
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 37, 1), 40, 1), 44, 1), 52));
// Test 38: neg_faces_0 (len=52)
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_pvr(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 44, 1), 52));
// Test 39: neg_faces_2 (len=52)
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 2), 44, 1), 52));
// Test 40: neg_faces_7 (len=52)
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 7), 44, 1), 52));
// Test 41: neg_mips_0 (len=52)
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_pvr(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 52));
// Test 42: neg_mips_16 (len=52)
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_pvr(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 16), 52));
// Test 43: neg_meta_gt_buf (len=67)
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 67), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 48, 16), 67));
// Test 44: neg_meta_bit31 (len=52)
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_pvr(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 80), 1, 86), 2, 82), 3, 3), 24, 64), 28, 64), 32, 1), 36, 1), 40, 1), 44, 1), 51, 128), 52));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1347834419);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
