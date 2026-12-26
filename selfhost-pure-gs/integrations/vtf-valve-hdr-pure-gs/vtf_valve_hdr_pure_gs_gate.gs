// Valve Texture Format (VTF v7.0-v7.5) header parser & security verifier (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// Buffer layout: s[0..255] raw VTF header bytes; s[1024]=ok, s[1025]=err
// s[1026]=minor, s[1027]=header_size, s[1028]=width, s[1029]=height
// s[1030]=frames, s[1031]=first_frame, s[1032]=mipmap_count, s[1033]=depth, s[1034]=fmt_tag
// Error codes: 0=OK 1=TRUNC 2=MAGIC 3=VERSION 4=HEADER_SIZE 5=DIM 6=FRAMES 7=FORMAT 8=MIPMAP 9=DEPTH

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);
fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;
fn is_pow2_dim(v:int) -> int = (v == 1 || v == 2 || v == 4 || v == 8 || v == 16 || v == 32 || v == 64 || v == 128 || v == 256 || v == 512 || v == 1024 || v == 2048 || v == 4096) ? 1 : 0;

fn fail(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);
fn succeed(s:ints, minor:int, hsz:int, bw:int, bh:int, frames:int, ff:int, mip:int, depth:int, ftag:int) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, minor), 1027, hsz), 1028, bw), 1029, bh), 1030, frames), 1031, ff), 1032, mip), 1033, depth), 1034, ftag);

fn chk_depth(s:ints, minor:int, hsz:int, bw:int, bh:int, frames:int, ff:int, mip:int, ftag:int) -> ints = (minor >= 2) ? ((u16le(s, 63) < 1 || u16le(s, 63) > 64) ? fail(s, 9) : succeed(s, minor, hsz, bw, bh, frames, ff, mip, u16le(s, 63), ftag)) : succeed(s, minor, hsz, bw, bh, frames, ff, mip, 1, ftag);
fn chk_mip(s:ints, minor:int, hsz:int, bw:int, bh:int, frames:int, ff:int, ftag:int) -> ints = (r(s, 56) < 1 || r(s, 56) > 13) ? fail(s, 8) : chk_depth(s, minor, hsz, bw, bh, frames, ff, r(s, 56), ftag);
fn chk_fmt_val(s:ints, minor:int, hsz:int, bw:int, bh:int, frames:int, ff:int, is_none:int, is_enum:int) -> ints = (is_none == 1) ? chk_mip(s, minor, hsz, bw, bh, frames, ff, -1) : ((is_enum == 1) ? chk_mip(s, minor, hsz, bw, bh, frames, ff, r(s, 52)) : fail(s, 7));
fn chk_fmt(s:ints, minor:int, hsz:int, bw:int, bh:int, frames:int, ff:int) -> ints = chk_fmt_val(s, minor, hsz, bw, bh, frames, ff, (r(s, 52) == 255 && r(s, 53) == 255 && r(s, 54) == 255 && r(s, 55) == 255) ? 1 : 0, (r(s, 53) == 0 && r(s, 54) == 0 && r(s, 55) == 0 && r(s, 52) <= 27) ? 1 : 0);
fn chk_frames(s:ints, minor:int, hsz:int, bw:int, bh:int) -> ints = (u16le(s, 24) < 1 || u16le(s, 24) > 256 || u16le(s, 26) >= u16le(s, 24)) ? fail(s, 6) : chk_fmt(s, minor, hsz, bw, bh, u16le(s, 24), u16le(s, 26));
fn chk_dims(s:ints, minor:int, hsz:int) -> ints = (is_pow2_dim(u16le(s, 16)) == 0 || is_pow2_dim(u16le(s, 18)) == 0) ? fail(s, 5) : chk_frames(s, minor, hsz, u16le(s, 16), u16le(s, 18));
fn chk_hsz(s:ints, blen:int, minor:int, hsz_hi:int, hsz:int) -> ints = (hsz_hi != 0 || hsz < 64 || (minor >= 3 && hsz < 80) || (minor == 2 && hsz < 65) || (hsz % 16) != 0 || hsz > blen) ? fail(s, 4) : chk_dims(s, minor, hsz);
fn chk_ver_trunc(s:ints, blen:int, minor:int) -> ints = ((minor >= 2 && blen < 65) || (minor >= 3 && blen < 80)) ? fail(s, 1) : chk_hsz(s, blen, minor, r(s, 14) + r(s, 15), u16le(s, 12));
fn chk_ver(s:ints, blen:int) -> ints = (r(s, 4) != 7 || r(s, 5) != 0 || r(s, 6) != 0 || r(s, 7) != 0 || r(s, 9) != 0 || r(s, 10) != 0 || r(s, 11) != 0 || r(s, 8) > 5) ? fail(s, 3) : chk_ver_trunc(s, blen, r(s, 8));
fn chk_magic(s:ints, blen:int) -> ints = (r(s, 0) != 86 || r(s, 1) != 84 || r(s, 2) != 70 || r(s, 3) != 0) ? fail(s, 2) : chk_ver(s, blen);
fn parse_vtf(s:ints, blen:int) -> ints = (blen < 64) ? fail(s, 1) : chk_magic(s, blen);

// Test 1: pos_v70_min_64
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_vtf(w(w(w(w(w(w(w(w(w(clr_range(s, 64), 0, 86), 1, 84), 2, 70), 4, 7), 12, 64), 16, 1), 18, 1), 24, 1), 56, 1), 64));
// Test 2: pos_v70_typical
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_vtf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 64), 0, 86), 1, 84), 2, 70), 4, 7), 12, 64), 17, 1), 19, 1), 24, 1), 52, 13), 56, 9), 64));
// Test 3: pos_v71_typical
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 1), 12, 64), 17, 2), 19, 1), 24, 4), 52, 15), 56, 10), 80));
// Test 4: pos_v72_depth_1
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 12), 56, 7), 63, 1), 80));
// Test 5: pos_v72_depth_64
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 128), 18, 128), 24, 1), 56, 8), 63, 64), 80));
// Test 6: pos_v73_hsz_80
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 96), 0, 86), 1, 84), 2, 70), 4, 7), 8, 3), 12, 80), 17, 4), 19, 4), 24, 2), 26, 1), 52, 13), 56, 11), 63, 1), 96));
// Test 7: pos_v74_hsz_96
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 96), 0, 86), 1, 84), 2, 70), 4, 7), 8, 4), 12, 96), 17, 8), 19, 2), 24, 16), 52, 27), 56, 12), 63, 4), 96));
// Test 8: pos_v75_max_dims
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 128), 0, 86), 1, 84), 2, 70), 4, 7), 8, 5), 12, 80), 17, 16), 19, 16), 25, 1), 26, 255), 56, 13), 63, 64), 128));
// Test 9: pos_fmt_none_neg1
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 3), 12, 80), 16, 16), 18, 16), 24, 1), 52, 255), 53, 255), 54, 255), 55, 255), 56, 5), 63, 1), 80));
// Test 10: pos_fmt_0_rgba
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 32), 18, 32), 24, 1), 56, 6), 63, 1), 80));
// Test 11: pos_fmt_27_max
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 5), 12, 80), 16, 2), 18, 4), 24, 1), 52, 27), 56, 3), 63, 2), 80));
// Test 12: pos_v75_hsz_112
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 120), 0, 86), 1, 84), 2, 70), 4, 7), 8, 5), 12, 112), 16, 8), 18, 16), 24, 1), 52, 14), 56, 4), 63, 8), 120));
// Test 13: neg_trunc_0
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_vtf(clr_range(s, 1), 0));
// Test 14: neg_trunc_63
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_vtf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 63), 0, 86), 1, 84), 2, 70), 4, 7), 12, 64), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63));
// Test 15: neg_v72_trunc_64
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 64), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 64));
// Test 16: neg_v73_trunc_79
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 79), 0, 86), 1, 84), 2, 70), 4, 7), 8, 3), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 79));
// Test 17: neg_bad_magic_0
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 87), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 18: neg_bad_magic_1
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 85), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 19: neg_bad_magic_3
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 3, 49), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 20: neg_ver_major_6
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_vtf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 6), 12, 64), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 80));
// Test 21: neg_ver_major_8
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_vtf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 8), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 80));
// Test 22: neg_ver_major_hibyte
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 7, 128), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 23: neg_ver_minor_6
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 6), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 24: neg_ver_minor_255
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 255), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 25: neg_hsz_0
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 26: neg_hsz_48
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 48), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 27: neg_hsz_72_unaligned
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 72), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 28: neg_hsz_v73_64
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 3), 12, 64), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 29: neg_hsz_gt_buflen
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 96), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 30: neg_hsz_overflow_hi
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 15, 128), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 31: neg_width_0
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 32: neg_height_0
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 33: neg_width_non_pot
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 44), 17, 1), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 34: neg_height_non_pot
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 192), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 35: neg_width_8192
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 17, 32), 18, 64), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 36: neg_height_8192
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 19, 32), 24, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 37: neg_frames_0
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 52, 13), 56, 7), 63, 1), 80));
// Test 38: neg_frames_257
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 25, 1), 52, 13), 56, 7), 63, 1), 80));
// Test 39: neg_first_frame_ge_frames
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 2), 26, 2), 52, 13), 56, 7), 63, 1), 80));
// Test 40: neg_fmt_28
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 28), 56, 7), 63, 1), 80));
// Test 41: neg_fmt_neg2
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 254), 53, 255), 54, 255), 55, 255), 56, 7), 63, 1), 80));
// Test 42: neg_mipmap_0
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 63, 1), 80));
// Test 43: neg_mipmap_14
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 14), 63, 1), 80));
// Test 44: neg_depth_0_v72
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 80));
// Test 45: neg_depth_65_v72
fn rec44(s:ints) -> ints = w(s, 7988, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t44(s:ints) -> ints = rec44(parse_vtf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 80), 0, 86), 1, 84), 2, 70), 4, 7), 8, 2), 12, 80), 16, 64), 18, 64), 24, 1), 52, 13), 56, 7), 63, 65), 80));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t44(t43(t42(t41(t40(s)))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 45), 7939, 45 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 45, w(s, 7938, 0))), 7943, 1448363575);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
