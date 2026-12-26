// Composer 669 / UNIS 669 (.669) 497-byte module header parser & security verifier (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// State layout: s[0..2559] raw bytes; s[4096]=ok, s[4097]=err, s[4098]=nsamp, s[4099]=npat
// Error codes: 0=OK 1=TRUNC 2=MAGIC 3=COUNTS 4=ORDER 5=TEMPO 6=BREAK 7=SAMPLE_TBL 8=SAMPLE_LEN

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_step, 2200, s);
fn fill_ord_step(s:ints, i:int) -> ints = w(s, 113 + i, 255);
fn fill_tmp_step(s:ints, i:int) -> ints = w(s, 241 + i, 4);
fn init_hdr(s:ints, m0:int, m1:int, ns:int, np:int, lo:int) -> ints = w(w(w(w(w(iterate(fill_tmp_step, 128, iterate(fill_ord_step, 128, clr_buf(s))), 0, m0), 1, m1), 110, ns), 111, np), 112, lo);

fn u24le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536;
fn fail(s:ints, code:int) -> ints = w(w(s, 4096, 0), 4097, code);

fn step_ord(s:ints, i:int) -> ints = (r(s, 4096) == 0) ? s : ((r(s, 113 + i) >= r(s, 4099) && r(s, 113 + i) != 254 && r(s, 113 + i) != 255) ? fail(s, 4) : s);
fn step_tmp(s:ints, i:int) -> ints = (r(s, 4096) == 0) ? s : ((r(s, 241 + i) < 1 || r(s, 241 + i) > 15) ? fail(s, 5) : s);
fn step_brk(s:ints, i:int) -> ints = (r(s, 4096) == 0) ? s : ((r(s, 369 + i) > 63) ? fail(s, 6) : s);

fn chk_samp_loop(s:ints, off:int) -> ints = (r(s, off + 24) == 0 && r(s, off + 23) <= 15 && r(s, off + 16) == 0 && u24le(s, off + 21) > u24le(s, off + 13)) ? fail(s, 8) : s;
fn chk_samp_one(s:ints, off:int) -> ints = (r(s, off + 16) >= 128 || r(s, off + 20) >= 128 || r(s, off + 24) >= 128) ? fail(s, 8) : chk_samp_loop(s, off);
fn step_samp(s:ints, i:int) -> ints = (r(s, 4096) == 0 || i >= r(s, 4098)) ? s : chk_samp_one(s, 497 + i * 25);

fn chk_samps(s:ints, blen:int) -> ints = (r(s, 4096) == 0) ? s : ((497 + r(s, 4098) * 25 > blen) ? fail(s, 7) : iterate(step_samp, 64, s));
fn chk_tables(s:ints, blen:int) -> ints = chk_samps(iterate(step_brk, 128, iterate(step_tmp, 128, iterate(step_ord, 128, s))), blen);
fn chk_counts(s:ints, blen:int) -> ints = (r(s, 110) < 1 || r(s, 110) > 64 || r(s, 111) < 1 || r(s, 111) > 128 || r(s, 112) >= 128) ? fail(s, 3) : chk_tables(w(w(w(w(s, 4096, 1), 4097, 0), 4098, r(s, 110)), 4099, r(s, 111)), blen);
fn chk_magic(s:ints, blen:int) -> ints = ((r(s, 0) == 105 && r(s, 1) == 102) || (r(s, 0) == 74 && r(s, 1) == 78)) ? chk_counts(s, blen) : fail(s, 2);
fn parse_669(s:ints, blen:int) -> ints = (blen < 497) ? fail(s, 1) : chk_magic(s, blen);

// Test 1: pos_if_min_1_1
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_669(init_hdr(s, 105, 102, 1, 1, 0), 522));
// Test 2: pos_JN_min_1_1
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_669(init_hdr(s, 74, 78, 1, 1, 0), 522));
// Test 3: pos_order_254_255
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_669(w(w(w(init_hdr(s, 105, 102, 1, 1, 0), 113, 0), 114, 254), 115, 255), 522));
// Test 4: pos_max_patterns_128
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_669(w(init_hdr(s, 105, 102, 1, 128, 127), 113, 127), 522));
// Test 5: pos_tempo_1_min
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 241, 1), 522));
// Test 6: pos_tempo_15_max
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_669(w(w(init_hdr(s, 105, 102, 1, 1, 0), 241, 15), 368, 15), 522));
// Test 7: pos_break_63_max
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_669(w(w(init_hdr(s, 105, 102, 1, 1, 0), 369, 63), 496, 63), 522));
// Test 8: pos_max_samples_64
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_669(init_hdr(s, 105, 102, 64, 1, 0), 2097));
// Test 9: pos_sample_loop_eq_len
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_669(w(w(init_hdr(s, 105, 102, 1, 1, 0), 510, 100), 518, 100), 522));
// Test 10: pos_sample_loop_lt_len
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_669(w(w(init_hdr(s, 105, 102, 1, 1, 0), 510, 200), 518, 150), 522));
// Test 11: pos_sample_noloop_marker
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_669(w(w(w(w(init_hdr(s, 105, 102, 1, 1, 0), 510, 10), 518, 0), 519, 0), 520, 16), 522));
// Test 12: pos_sample_len_hi_valid
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_669(w(w(w(w(init_hdr(s, 105, 102, 1, 1, 0), 513, 1), 518, 255), 519, 255), 520, 15), 522));
// Test 13: neg_trunc_0
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 4096) == 0 && r(s, 4097) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_669(init_hdr(s, 105, 102, 1, 1, 0), 0));
// Test 14: neg_trunc_496
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 4096) == 0 && r(s, 4097) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_669(init_hdr(s, 105, 102, 1, 1, 0), 496));
// Test 15: neg_bad_magic_0
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 4096) == 0 && r(s, 4097) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_669(init_hdr(s, 106, 102, 1, 1, 0), 522));
// Test 16: neg_bad_magic_1
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 4096) == 0 && r(s, 4097) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_669(init_hdr(s, 105, 103, 1, 1, 0), 522));
// Test 17: neg_bad_magic_JN0
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 4096) == 0 && r(s, 4097) == 2) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_669(init_hdr(s, 75, 78, 1, 1, 0), 522));
// Test 18: neg_nsamp_0
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_669(init_hdr(s, 105, 102, 0, 1, 0), 497));
// Test 19: neg_nsamp_65
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_669(init_hdr(s, 105, 102, 65, 1, 0), 2122));
// Test 20: neg_npat_0
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_669(init_hdr(s, 105, 102, 1, 0, 0), 522));
// Test 21: neg_npat_129
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_669(init_hdr(s, 105, 102, 1, 129, 0), 522));
// Test 22: neg_loop_ord_128
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_669(init_hdr(s, 105, 102, 1, 1, 128), 522));
// Test 23: neg_loop_ord_255
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_669(init_hdr(s, 105, 102, 1, 1, 255), 522));
// Test 24: neg_order_eq_npat
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_669(w(init_hdr(s, 105, 102, 1, 2, 0), 113, 2), 522));
// Test 25: neg_order_253
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_669(w(init_hdr(s, 105, 102, 1, 4, 0), 240, 253), 522));
// Test 26: neg_tempo_0_first
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 241, 0), 522));
// Test 27: neg_tempo_16_first
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 241, 16), 522));
// Test 28: neg_tempo_0_last
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 368, 0), 522));
// Test 29: neg_tempo_255_mid
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 300, 255), 522));
// Test 30: neg_break_64_first
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 369, 64), 522));
// Test 31: neg_break_255_last
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 496, 255), 522));
// Test 32: neg_sample_tbl_short_1
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 4096) == 0 && r(s, 4097) == 7) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_669(init_hdr(s, 105, 102, 1, 1, 0), 521));
// Test 33: neg_sample_tbl_short_2s
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 4096) == 0 && r(s, 4097) == 7) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_669(init_hdr(s, 105, 102, 2, 1, 0), 546));
// Test 34: neg_sample_tbl_64_short
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 4096) == 0 && r(s, 4097) == 7) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_669(init_hdr(s, 105, 102, 64, 1, 0), 2096));
// Test 35: neg_sample_len_bit31
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 513, 128), 522));
// Test 36: neg_sample_lbeg_bit31
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 517, 128), 522));
// Test 37: neg_sample_lend_bit31
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 521, 128), 522));
// Test 38: neg_sample_lend_gt_len
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_669(w(w(init_hdr(s, 105, 102, 1, 1, 0), 510, 100), 518, 101), 522));
// Test 39: neg_sample_lend_0xfffff_gt
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_669(w(w(w(w(init_hdr(s, 105, 102, 1, 1, 0), 510, 50), 518, 255), 519, 255), 520, 15), 522));
// Test 40: neg_sample2_len_bit31
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_669(w(init_hdr(s, 105, 102, 2, 1, 0), 538, 255), 547));
// Test 41: neg_sample2_lend_gt_len
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_669(w(w(init_hdr(s, 105, 102, 2, 1, 0), 535, 10), 543, 20), 547));
// Test 42: neg_sample_len_hi_200
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 513, 200), 522));
// Test 43: neg_order_npat_plus1
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_669(w(init_hdr(s, 105, 102, 1, 10, 0), 150, 11), 522));
// Test 44: neg_break_100_mid
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_669(w(init_hdr(s, 105, 102, 1, 1, 0), 400, 100), 522));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 909523249);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
