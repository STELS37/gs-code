// ktx2_texture_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc Khronos KTX 2.0 Texture Container security verifier
// Strict single-use linear s:ints, zero recursion, zero nested iterate, zero bit-31 shifts

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, cnt:int) -> ints = iterate(clr_step, cnt, s, base);

fn u32_le_safe(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256) + (r(s, off + 2) * 65536) + (r(s, off + 3) * 16777216);
fn u32_is_zero(s:ints, off:int) -> int = (r(s, off) == 0 && r(s, off + 1) == 0 && r(s, off + 2) == 0 && r(s, off + 3) == 0) ? 1 : 0;
fn u32_hi_ok(s:ints, off:int) -> int = (r(s, off + 3) < 128) ? 1 : 0;

fn fail_e(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);

// Store range k (0..total-1) at 1040 + k*2 (offset, length)
fn store_rng(s:ints, k:int, off:int, ln:int) -> ints = w(w(s, 1040 + (k * 2), off), 1041 + (k * 2), ln);

fn ovl_pair(s:ints, a_off:int, a_ln:int, b_off:int, b_ln:int) -> ints =
  (a_ln == 0 || b_ln == 0) ? s :
  (((a_off < (b_off + b_ln)) && (b_off < (a_off + a_ln))) ? fail_e(s, 10) : s);

fn ovl_step(s:ints, idx:int, n:int) -> ints =
  (r(s, 1024) == 0 || (idx / n) >= (idx % n)) ? s :
  ovl_pair(s,
    r(s, 1040 + ((idx / n) * 2)), r(s, 1041 + ((idx / n) * 2)),
    r(s, 1040 + ((idx % n) * 2)), r(s, 1041 + ((idx % n) * 2)));

fn check_overlaps(s:ints, total_rng:int) -> ints =
  (r(s, 1024) == 0) ? s : iterate(ovl_step, total_rng * total_rng, s, total_rng);

fn chk_lv_entry(s:ints, i:int, bo:int, bl:int, bo_hz:int, bl_hz:int, ul_hz:int, hdr_end:int, buf_len:int) -> ints =
  (bo_hz == 0 || bl_hz == 0 || ul_hz == 0) ? fail_e(s, 9) :
  ((bl > 0 && (bo < hdr_end || bo > buf_len || bl > (buf_len - bo))) ? fail_e(s, 9) :
  store_rng(s, i, bo, bl));

fn lv_step(s:ints, i:int, hdr_end:int) -> ints =
  (r(s, 1024) == 0) ? s :
  chk_lv_entry(s, i,
    u32_le_safe(s, 80 + (i * 24)), u32_le_safe(s, 88 + (i * 24)),
    u32_is_zero(s, 84 + (i * 24)), u32_is_zero(s, 92 + (i * 24)), u32_is_zero(s, 100 + (i * 24)),
    hdr_end, r(s, 1026));

fn check_levels(s:ints, lc:int, hdr_end:int) -> ints =
  (r(s, 1024) == 0) ? s : check_overlaps(iterate(lv_step, lc, s, hdr_end), lc + 3);

fn chk_sec_rng(s:ints, slot:int, off:int, ln:int, off_ok:int, ln_ok:int, hdr_end:int, buf_len:int) -> ints =
  (r(s, 1024) == 0) ? s :
  ((off_ok == 0 || ln_ok == 0) ? fail_e(s, 8) :
  ((ln > 0 && (off < hdr_end || off > buf_len || ln > (buf_len - off))) ? fail_e(s, 8) :
  store_rng(s, slot, off, ln)));

fn check_meta_ranges(s:ints, lc:int, hdr_end:int, buf_len:int) -> ints =
  check_levels(
    chk_sec_rng(
      chk_sec_rng(
        chk_sec_rng(s, lc, u32_le_safe(s, 48), u32_le_safe(s, 52), u32_hi_ok(s, 48), u32_hi_ok(s, 52), hdr_end, buf_len),
        lc + 1, u32_le_safe(s, 56), u32_le_safe(s, 60), u32_hi_ok(s, 56), u32_hi_ok(s, 60), hdr_end, buf_len),
      lc + 2, u32_le_safe(s, 64), u32_le_safe(s, 72), u32_is_zero(s, 68), u32_is_zero(s, 76), hdr_end, buf_len),
    lc, hdr_end);

fn check_hdr_fields(s:ints, ts:int, pw:int, ph:int, pd:int, fc:int, lc:int, sc:int, buf_len:int) -> ints =
  (u32_hi_ok(s, 16) == 0 || (ts != 1 && ts != 2 && ts != 4 && ts != 8)) ? fail_e(s, 3) :
  ((u32_hi_ok(s, 20) == 0 || u32_hi_ok(s, 24) == 0 || u32_hi_ok(s, 28) == 0 || pw < 1 || pw > 16384 || ph < 1 || ph > 16384 || pd > 1024) ? fail_e(s, 4) :
  ((u32_hi_ok(s, 36) == 0 || (fc != 1 && fc != 6)) ? fail_e(s, 5) :
  ((u32_hi_ok(s, 40) == 0 || lc < 1 || lc > 16) ? fail_e(s, 6) :
  ((u32_hi_ok(s, 44) == 0 || sc > 3) ? fail_e(s, 7) :
  ((80 + (lc * 24) > buf_len) ? fail_e(s, 1) :
  check_meta_ranges(s, lc, 80 + (lc * 24), buf_len))))));

fn check_ident(s:ints, buf_len:int) -> ints =
  (r(s,0)!=171 || r(s,1)!=75 || r(s,2)!=84 || r(s,3)!=88 || r(s,4)!=32 || r(s,5)!=50 || r(s,6)!=48 || r(s,7)!=187 || r(s,8)!=13 || r(s,9)!=10 || r(s,10)!=26 || r(s,11)!=10) ? fail_e(s, 2) :
  check_hdr_fields(s, u32_le_safe(s, 16), u32_le_safe(s, 20), u32_le_safe(s, 24), u32_le_safe(s, 28), u32_le_safe(s, 36), u32_le_safe(s, 40), u32_le_safe(s, 44), buf_len);

fn init_state(s:ints, buf_len:int) -> ints =
  w(w(w(clr_range(s, 1024, 64), 1024, 1), 1025, 0), 1026, buf_len);

fn parse_ktx2(s:ints, buf_len:int) -> ints =
  (buf_len < 80) ? fail_e(init_state(s, buf_len), 1) :
  check_ident(init_state(s, buf_len), buf_len);

fn count_step(s:ints, i:int, dummy:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7939, 42 - r(s, 7938)), 7940, 1), 7941, 1), 7942, (r(s, 7938) == 42) ? 1 : 0), 7943, 1263818802);
fn finalize(s:ints) -> ints = finalize_after(iterate(count_step, 42, w(s, 7938, 0), 0));

// Test 1: pos_std_2d_level1
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 2: pos_typeSize_2
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 2), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 3: pos_typeSize_4
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 4), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 4: pos_typeSize_8
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 8), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 5: pos_max_dims_16384_1024
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 64), 25, 64), 29, 4), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 6: pos_cubemap_face6
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 6), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 7: pos_sc_basis_1
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 44, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 8: pos_sc_zstd_2
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 44, 2), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 9: pos_sc_zlib_3
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 44, 3), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 10: pos_3_levels_no_kvd_sgd
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 232), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 3), 48, 152), 52, 24), 80, 176), 88, 32), 96, 32), 104, 208), 112, 16), 120, 16), 128, 224), 136, 8), 144, 8), 232));
// Test 11: pos_zero_len_dfd_kvd_sgd
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 136), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 80, 104), 88, 32), 96, 32), 136));
// Test 12: pos_exact_buf_len
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 184), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 104), 52, 16), 56, 120), 60, 16), 64, 136), 72, 16), 80, 152), 88, 32), 96, 32), 184));
// Test 13: neg_short_79
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 79));
// Test 14: neg_bad_ident_0
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 170), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 15: neg_bad_ident_ver
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 49), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 16: neg_bad_ident_last
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 17: neg_typeSize_0
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 18: neg_typeSize_3
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 3), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 19: neg_typeSize_16
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 16), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 20: neg_pw_0
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 21: neg_pw_16385
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 20, 1), 21, 64), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 22: neg_ph_0
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 23: neg_ph_16385
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 24, 1), 25, 64), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 24: neg_pd_1025
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 28, 1), 29, 4), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 25: neg_face_0
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 26: neg_face_2
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 2), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 27: neg_face_4
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 4), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 28: neg_level_0
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 200), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 200));
// Test 29: neg_level_17
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 17), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 30: neg_sc_4
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 44, 4), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 31: neg_sc_255
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 44, 255), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 32: neg_index_table_oob
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 232), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 2), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 16), 96, 16), 104, 216), 112, 16), 120, 16), 127));
// Test 33: neg_dfd_before_hdr_end
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 96), 52, 16), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 34: neg_dfd_oob
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 304), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 240), 52, 64), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 35: neg_kvd_oob
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 304), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 240), 60, 64), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 36: neg_sgd_off_hi
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 68, 1), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 37: neg_sgd_len_hi
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 76, 1), 80, 200), 88, 64), 96, 64), 264));
// Test 38: neg_level_off_hi
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 200), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 84, 1), 88, 32), 96, 32), 200));
// Test 39: neg_level_len_hi
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 200), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 32), 92, 1), 96, 32), 200));
// Test 40: neg_level_oob
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 304), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 24), 80, 240), 88, 64), 96, 64), 264));
// Test 41: neg_overlap_dfd_kvd
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 40), 56, 160), 60, 16), 64, 176), 72, 24), 80, 200), 88, 64), 96, 64), 264));
// Test 42: neg_overlap_lv_sgd
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_ktx2(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 264), 0, 171), 1, 75), 2, 84), 3, 88), 4, 32), 5, 50), 6, 48), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10), 12, 37), 16, 1), 21, 1), 25, 1), 36, 1), 40, 1), 48, 128), 52, 32), 56, 160), 60, 16), 64, 176), 72, 40), 80, 200), 88, 64), 96, 64), 264));

fn rb1(s:ints) -> ints = t06(t05(t04(t03(t02(t01(t00(s)))))));
fn rb2(s:ints) -> ints = t13(t12(t11(t10(t09(t08(t07(s)))))));
fn rb3(s:ints) -> ints = t20(t19(t18(t17(t16(t15(t14(s)))))));
fn rb4(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(s)))))));
fn rb5(s:ints) -> ints = t34(t33(t32(t31(t30(t29(t28(s)))))));
fn rb6(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(s)))))));
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
