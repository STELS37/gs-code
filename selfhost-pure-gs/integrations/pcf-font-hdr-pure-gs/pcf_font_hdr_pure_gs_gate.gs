// pcf_font_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc X11 PCF font header & TOC security verifier
// Strict single-use linear s:ints, zero recursion, zero nested iterate, zero bit-31 shifts

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, cnt:int) -> ints = iterate(clr_step, cnt, s, base);

fn u32_le_safe(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256) + (r(s, off + 2) * 65536) + (r(s, off + 3) * 16777216);
fn u32_hi_ok(s:ints, off:int) -> int = (r(s, off + 3) < 128) ? 1 : 0;

fn fail_e(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);

fn is_valid_type(t:int) -> int = (t >= 1 && t <= 256 && ((t & (t - 1)) == 0)) ? 1 : 0;

fn ovl_pair(s:ints, a_off:int, a_sz:int, b_off:int, b_sz:int) -> ints =
  (((a_off < (b_off + b_sz)) && (b_off < (a_off + a_sz))) ? fail_e(s, 7) : s);

fn ovl_step(s:ints, idx:int, tc:int) -> ints =
  (r(s, 1024) == 0 || (idx / tc) >= (idx % tc)) ? s :
  ovl_pair(s,
    u32_le_safe(s, 8 + ((idx / tc) * 16) + 12), u32_le_safe(s, 8 + ((idx / tc) * 16) + 8),
    u32_le_safe(s, 8 + ((idx % tc) * 16) + 12), u32_le_safe(s, 8 + ((idx % tc) * 16) + 8));

fn check_overlaps(s:ints, tc:int) -> ints =
  (r(s, 1024) == 0) ? s : iterate(ovl_step, tc * tc, s, tc);

fn chk_entry_bounds(s:ints, sz:int, off:int, sz_ok:int, off_ok:int, hdr_end:int, buf_len:int) -> ints =
  (sz_ok == 0 || off_ok == 0 || sz < 1 || off < hdr_end || off > buf_len || sz > (buf_len - off)) ? fail_e(s, 6) : s;

fn chk_entry_type(s:ints, base:int, ttype:int, t_ok:int, hdr_end:int, buf_len:int) -> ints =
  (t_ok == 0 || is_valid_type(ttype) == 0) ? fail_e(s, 4) :
  (((r(s, 1027) & ttype) != 0) ? fail_e(s, 5) :
  chk_entry_bounds(w(s, 1027, r(s, 1027) | ttype), u32_le_safe(s, base + 8), u32_le_safe(s, base + 12), u32_hi_ok(s, base + 8), u32_hi_ok(s, base + 12), hdr_end, buf_len));

fn toc_step(s:ints, i:int, hdr_end:int) -> ints =
  (r(s, 1024) == 0) ? s :
  chk_entry_type(s, 8 + (i * 16), u32_le_safe(s, 8 + (i * 16)), u32_hi_ok(s, 8 + (i * 16)), hdr_end, r(s, 1026));

fn check_tc(s:ints, tc:int, buf_len:int) -> ints =
  (u32_hi_ok(s, 4) == 0 || tc < 1 || tc > 16) ? fail_e(s, 3) :
  (((8 + (tc * 16)) > buf_len) ? fail_e(s, 1) :
  check_overlaps(iterate(toc_step, tc, s, 8 + (tc * 16)), tc));

fn check_magic(s:ints, buf_len:int) -> ints =
  (r(s, 0) != 1 || r(s, 1) != 102 || r(s, 2) != 99 || r(s, 3) != 112) ? fail_e(s, 2) :
  check_tc(s, u32_le_safe(s, 4), buf_len);

fn init_state(s:ints, buf_len:int) -> ints =
  w(w(w(clr_range(s, 1024, 16), 1024, 1), 1025, 0), 1026, buf_len);

fn parse_pcf(s:ints, buf_len:int) -> ints =
  (buf_len < 8) ? fail_e(init_state(s, buf_len), 1) :
  check_magic(init_state(s, buf_len), buf_len);

fn count_step(s:ints, i:int, dummy:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7939, 42 - r(s, 7938)), 7940, 1), 7941, 1), 7942, (r(s, 7938) == 42) ? 1 : 0), 7943, 1346586161);
fn finalize(s:ints) -> ints = finalize_after(iterate(count_step, 42, w(s, 7938, 0), 0));

// Test 1: pos_std_2_tables
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 80));
// Test 2: pos_1_table_props
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 16, 12), 20, 24), 36));
// Test 3: pos_1_table_accel
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 2), 16, 12), 20, 24), 36));
// Test 4: pos_1_table_metrics
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 4), 16, 12), 20, 24), 36));
// Test 5: pos_1_table_bitmaps
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 8), 16, 12), 20, 24), 36));
// Test 6: pos_1_table_ink
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 16), 16, 12), 20, 24), 36));
// Test 7: pos_1_table_bdf_enc
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 32), 16, 12), 20, 24), 36));
// Test 8: pos_1_table_swidths
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 64), 16, 12), 20, 24), 36));
// Test 9: pos_1_table_glyph_names
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 128), 16, 12), 20, 24), 36));
// Test 10: pos_1_table_bdf_accel
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 9, 1), 16, 12), 20, 24), 36));
// Test 11: pos_all_9_tables
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 224), 0, 1), 1, 102), 2, 99), 3, 112), 4, 9), 8, 1), 16, 8), 20, 152), 24, 2), 28, 1), 32, 8), 36, 160), 40, 4), 44, 2), 48, 8), 52, 168), 56, 8), 60, 3), 64, 8), 68, 176), 72, 16), 76, 4), 80, 8), 84, 184), 88, 32), 92, 5), 96, 8), 100, 192), 104, 64), 108, 6), 112, 8), 116, 200), 120, 128), 124, 7), 128, 8), 132, 208), 137, 1), 140, 8), 144, 8), 148, 216), 224));
// Test 12: pos_exact_gap_touching
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 72), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 2), 32, 16), 36, 56), 72));
// Test 13: neg_short_7
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_pcf(w(w(w(w(w(clr_range(s, 0, 16), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 7));
// Test 14: neg_bad_magic_0
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 2), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 80));
// Test 15: neg_bad_magic_1
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 70), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 80));
// Test 16: neg_bad_magic_3
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 102), 2, 99), 3, 113), 4, 2), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 80));
// Test 17: neg_tc_0
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_pcf(w(w(w(w(clr_range(s, 0, 16), 0, 1), 1, 102), 2, 99), 3, 112), 8));
// Test 18: neg_tc_17
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 102), 2, 99), 3, 112), 4, 17), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 80));
// Test 19: neg_tc_hibyte
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 7, 128), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 80));
// Test 20: neg_toc_truncated
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 8), 32, 24), 36, 56), 39));
// Test 21: neg_type_0
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_pcf(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 16, 12), 20, 24), 36));
// Test 22: neg_type_multi_bit_3
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 3), 16, 12), 20, 24), 36));
// Test 23: neg_type_multi_bit_5
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 5), 16, 12), 20, 24), 36));
// Test 24: neg_type_0x0200
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 9, 2), 16, 12), 20, 24), 36));
// Test 25: neg_type_0x1000
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 9, 16), 16, 12), 20, 24), 36));
// Test 26: neg_type_hibyte
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_pcf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 11, 128), 16, 12), 20, 24), 36));
// Test 27: neg_dup_type_0001
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 72), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 1), 32, 16), 36, 56), 72));
// Test 28: neg_dup_type_0100
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 72), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 9, 1), 16, 16), 20, 40), 25, 1), 32, 16), 36, 56), 72));
// Test 29: neg_size_0
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_pcf(w(w(w(w(w(w(w(clr_range(s, 0, 24), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 20, 24), 24));
// Test 30: neg_size_hibyte
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_pcf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 24), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 16, 16), 19, 128), 20, 24), 24));
// Test 31: neg_off_hibyte
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_pcf(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 24), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 16, 16), 20, 40), 23, 128), 24));
// Test 32: neg_off_before_hdr_end
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 36), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 16, 16), 20, 20), 36));
// Test 33: neg_off_inside_toc
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 72), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 39), 24, 2), 32, 16), 36, 56), 72));
// Test 34: neg_table_oob
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 56), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 16, 32), 20, 24), 55));
// Test 35: neg_table_off_gt_buflen
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_pcf(w(w(w(w(w(w(w(w(clr_range(s, 0, 116), 0, 1), 1, 102), 2, 99), 3, 112), 4, 1), 8, 1), 16, 16), 20, 100), 64));
// Test 36: neg_table2_oob
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 88), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 2), 32, 32), 36, 56), 80));
// Test 37: neg_overlap_exact
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 56), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 2), 32, 16), 36, 40), 56));
// Test 38: neg_overlap_partial_1b
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 71), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 40), 24, 2), 32, 16), 36, 55), 71));
// Test 39: neg_overlap_contained
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 72), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 32), 20, 40), 24, 2), 32, 8), 36, 48), 72));
// Test 40: neg_overlap_reversed_order
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 71), 0, 1), 1, 102), 2, 99), 3, 112), 4, 2), 8, 1), 16, 16), 20, 55), 24, 2), 32, 16), 36, 40), 71));
// Test 41: neg_overlap_3rd_table
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 88), 0, 1), 1, 102), 2, 99), 3, 112), 4, 3), 8, 1), 16, 16), 20, 56), 24, 2), 32, 16), 36, 72), 40, 4), 48, 16), 52, 60), 88));
// Test 42: neg_dup_in_3_tables
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_pcf(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 80), 0, 1), 1, 102), 2, 99), 3, 112), 4, 3), 8, 1), 16, 8), 20, 56), 24, 4), 32, 8), 36, 64), 40, 1), 48, 8), 52, 72), 80));

fn rb1(s:ints) -> ints = t06(t05(t04(t03(t02(t01(t00(s)))))));
fn rb2(s:ints) -> ints = t13(t12(t11(t10(t09(t08(t07(s)))))));
fn rb3(s:ints) -> ints = t20(t19(t18(t17(t16(t15(t14(s)))))));
fn rb4(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(s)))))));
fn rb5(s:ints) -> ints = t34(t33(t32(t31(t30(t29(t28(s)))))));
fn rb6(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(s)))))));
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
