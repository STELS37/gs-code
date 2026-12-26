// swf_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc Adobe SWF header & RECT security verifier
// Strict single-use linear s:ints, zero recursion, zero nested iterate, zero bit-31 shifts

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, cnt:int) -> ints = iterate(clr_step, cnt, s, base);

fn u16_le(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256);
fn u32_le_safe(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256) + (r(s, off + 2) * 65536) + (r(s, off + 3) * 16777216);
fn u32_hi_ok(s:ints, off:int) -> int = (r(s, off + 3) < 128) ? 1 : 0;

fn fail_e(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);

// Read MSB-first bit at global bit offset (starting from byte 8)
fn get_bit(s:ints, boff:int) -> int = (r(s, 8 + (boff / 8)) >> (7 - (boff % 8))) & 1;

fn rect_bit_upd(s:ints, fld:int, pos:int, bit:int) -> ints =
  ((fld == 0 || fld == 2) && bit == 1) ? fail_e(s, 7) :
  (((fld == 1 || fld == 3) && pos == 0 && bit == 1) ? fail_e(s, 7) :
  ((fld == 1) ? ((r(s, 1028) > 327680) ? fail_e(s, 7) : w(s, 1028, (r(s, 1028) * 2) + bit)) :
  ((fld == 3) ? ((r(s, 1029) > 327680) ? fail_e(s, 7) : w(s, 1029, (r(s, 1029) * 2) + bit)) : s)));

fn rect_step(s:ints, i:int, nbits:int) -> ints =
  (r(s, 1024) == 0) ? s : rect_bit_upd(s, i / nbits, i % nbits, get_bit(s, 5 + i));

fn check_post_rect(s:ints, rect_end:int) -> ints =
  (r(s, 1024) == 0) ? s :
  ((r(s, 1028) < 1 || r(s, 1028) > 327680 || r(s, 1029) < 1 || r(s, 1029) > 327680) ? fail_e(s, 7) :
  ((r(s, rect_end + 1) > 240) ? fail_e(s, 8) :
  ((u16_le(s, rect_end + 2) < 1) ? fail_e(s, 9) : s)));

fn check_fws_rect(s:ints, nbits:int, rect_bytes:int, buf_len:int) -> ints =
  (nbits < 1 || nbits > 31 || (8 + rect_bytes + 4) > buf_len) ? fail_e(s, 6) :
  check_post_rect(iterate(rect_step, 4 * nbits, w(w(s, 1028, 0), 1029, 0), nbits), 8 + rect_bytes);

fn check_len_and_body(s:ints, kind:int, ver:int, fl:int, buf_len:int) -> ints =
  (u32_hi_ok(s, 4) == 0 || fl < 17 || fl > 67108864) ? fail_e(s, 4) :
  ((kind == 1) ? ((fl != buf_len) ? fail_e(s, 5) : check_fws_rect(s, (r(s, 8) >> 3) & 31, (5 + (4 * ((r(s, 8) >> 3) & 31)) + 7) / 8, buf_len)) :
  ((buf_len <= 8 || fl < buf_len) ? fail_e(s, 5) : s));

fn check_ver(s:ints, kind:int, ver:int, buf_len:int) -> ints =
  (ver < 1 || ver > 50 || (kind == 2 && ver < 6) || (kind == 3 && ver < 13)) ? fail_e(s, 3) :
  check_len_and_body(w(s, 1027, ver), kind, ver, u32_le_safe(s, 4), buf_len);

fn check_sig(s:ints, buf_len:int) -> ints =
  (r(s, 1) != 87 || r(s, 2) != 83) ? fail_e(s, 2) :
  ((r(s, 0) == 70) ? check_ver(w(s, 1026, 1), 1, r(s, 3), buf_len) :
  ((r(s, 0) == 67) ? check_ver(w(s, 1026, 2), 2, r(s, 3), buf_len) :
  ((r(s, 0) == 90) ? check_ver(w(s, 1026, 3), 3, r(s, 3), buf_len) :
  fail_e(s, 2))));

fn init_state(s:ints) -> ints = w(w(clr_range(s, 1024, 16), 1024, 1), 1025, 0);

fn parse_swf(s:ints, buf_len:int) -> ints =
  (buf_len < 8) ? fail_e(init_state(s), 1) : check_sig(init_state(s), buf_len);

fn count_step(s:ints, i:int, dummy:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7939, 42 - r(s, 7938)), 7940, 1), 7941, 1), 7942, (r(s, 7938) == 42) ? 1 : 0), 7943, 1398228529);
fn finalize(s:ints) -> ints = finalize_after(iterate(count_step, 42, w(s, 7938, 0), 0));

// Test 1: pos_fws_std_v10
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 2: pos_fws_v1_min
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 21), 0, 70), 1, 87), 2, 83), 3, 1), 4, 21), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 21));
// Test 3: pos_fws_v50_max
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 21), 0, 70), 1, 87), 2, 83), 3, 50), 4, 21), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 21));
// Test 4: pos_fws_nbits_2_tiny
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_swf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 18), 0, 70), 1, 87), 2, 83), 3, 10), 4, 18), 8, 16), 9, 136), 11, 24), 12, 10), 18));
// Test 5: pos_fws_max_twips
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_swf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 25), 0, 70), 1, 87), 2, 83), 3, 10), 4, 25), 8, 160), 11, 40), 16, 40), 20, 24), 21, 10), 25));
// Test 6: pos_fws_nbits_31_valid
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 31), 0, 70), 1, 87), 2, 83), 3, 10), 4, 31), 8, 248), 14, 5), 15, 95), 22, 15), 23, 160), 26, 24), 27, 10), 31));
// Test 7: pos_fws_fr_hi_240
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 240), 19, 10), 23));
// Test 8: pos_fws_fr_hi_0_frac
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 17, 128), 19, 10), 23));
// Test 9: pos_fws_fc_1
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 1), 23));
// Test 10: pos_cws_v6_min
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_swf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 67), 1, 87), 2, 83), 3, 6), 4, 128), 8, 120), 9, 156), 10, 3), 15, 1), 16));
// Test 11: pos_cws_exact_len
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 17), 0, 67), 1, 87), 2, 83), 3, 10), 4, 17), 8, 120), 9, 156), 10, 1), 11, 2), 12, 3), 13, 4), 14, 5), 15, 6), 16, 7), 17));
// Test 12: pos_zws_v13_min
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_swf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 90), 1, 87), 2, 83), 3, 13), 7, 4), 8, 120), 9, 156), 10, 3), 15, 1), 16));
// Test 13: neg_short_7
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_swf(w(w(w(w(w(clr_range(s, 0, 16), 0, 70), 1, 87), 2, 83), 3, 10), 4, 16), 7));
// Test 14: neg_bad_sig_XWS
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 88), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 15: neg_bad_sig_fws_lower
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 102), 1, 119), 2, 115), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 16: neg_bad_sig_FWX
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 88), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 17: neg_ver_0
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_swf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 18: neg_ver_51
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 51), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 19: neg_cws_ver_5
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_swf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 67), 1, 87), 2, 83), 3, 5), 4, 100), 8, 120), 9, 156), 10, 3), 15, 1), 16));
// Test 20: neg_zws_ver_12
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_swf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 90), 1, 87), 2, 83), 3, 12), 4, 100), 8, 120), 9, 156), 10, 3), 15, 1), 16));
// Test 21: neg_fl_16
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_swf(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 67), 1, 87), 2, 83), 3, 10), 4, 16), 8, 1), 9));
// Test 22: neg_fl_gt_64m
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_swf(w(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 67), 1, 87), 2, 83), 3, 10), 4, 1), 7, 4), 8, 1), 9));
// Test 23: neg_fl_hibyte_set
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_swf(w(w(w(w(w(w(w(clr_range(s, 0, 16), 0, 67), 1, 87), 2, 83), 3, 10), 5, 1), 7, 128), 8, 1), 9));
// Test 24: neg_fws_fl_mismatch_small
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 17), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 25: neg_fws_fl_mismatch_big
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 200), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 26: neg_cws_no_payload
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_swf(w(w(w(w(w(clr_range(s, 0, 16), 0, 67), 1, 87), 2, 83), 3, 10), 4, 100), 8));
// Test 27: neg_zws_no_payload
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_swf(w(w(w(w(w(clr_range(s, 0, 16), 0, 90), 1, 87), 2, 83), 3, 13), 4, 100), 8));
// Test 28: neg_cws_fl_lt_buflen
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_swf(w(w(w(w(w(clr_range(s, 0, 20), 0, 67), 1, 87), 2, 83), 3, 10), 4, 17), 20));
// Test 29: neg_fws_nbits_0
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_swf(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 18, 24), 19, 10), 23));
// Test 30: neg_fws_rect_truncated
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_swf(w(w(w(w(w(w(clr_range(s, 0, 17), 0, 70), 1, 87), 2, 83), 3, 10), 4, 17), 8, 120), 17));
// Test 31: neg_fws_missing_fr_fc
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_swf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 18), 0, 70), 1, 87), 2, 83), 3, 10), 4, 18), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18));
// Test 32: neg_fws_xmin_nonzero
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 21), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 33: neg_fws_xmin_neg
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 127), 9, 255), 10, 245), 11, 95), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 34: neg_fws_ymin_nonzero
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 79), 15, 160), 18, 24), 19, 10), 23));
// Test 35: neg_fws_ymin_neg
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 12, 31), 13, 253), 14, 143), 15, 160), 18, 24), 19, 10), 23));
// Test 36: neg_fws_xmax_zero
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_swf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 37: neg_fws_xmax_neg
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 15), 11, 255), 12, 224), 14, 15), 15, 160), 18, 24), 19, 10), 23));
// Test 38: neg_fws_xmax_bomb
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_swf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 25), 0, 70), 1, 87), 2, 83), 3, 10), 4, 25), 8, 160), 11, 40), 13, 8), 17, 250), 20, 24), 21, 10), 25));
// Test 39: neg_fws_ymax_zero
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_swf(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 18, 24), 19, 10), 23));
// Test 40: neg_fws_ymax_bomb
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 25), 0, 70), 1, 87), 2, 83), 3, 10), 4, 25), 8, 160), 11, 1), 12, 87), 13, 192), 16, 40), 18, 8), 20, 24), 21, 10), 25));
// Test 41: neg_fws_fr_hi_241
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_swf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 241), 19, 10), 23));
// Test 42: neg_fws_fc_0
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_swf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 23), 0, 70), 1, 87), 2, 83), 3, 10), 4, 23), 8, 120), 10, 5), 11, 95), 14, 15), 15, 160), 18, 24), 23));

fn rb1(s:ints) -> ints = t06(t05(t04(t03(t02(t01(t00(s)))))));
fn rb2(s:ints) -> ints = t13(t12(t11(t10(t09(t08(t07(s)))))));
fn rb3(s:ints) -> ints = t20(t19(t18(t17(t16(t15(t14(s)))))));
fn rb4(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(s)))))));
fn rb5(s:ints) -> ints = t34(t33(t32(t31(t30(t29(t28(s)))))));
fn rb6(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(s)))))));
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
