// Microsoft Downloadable Sounds (.dls RIFF) header parser & security verifier (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// State layout: s[0..511] raw bytes; s[1024]=ok, s[1025]=err
// s[1026]=off, s[1027]=chunks, s[1028]=colh_seen, s[1029]=ptbl_seen, s[1030]=done, s[1031]=blen
// s[1032]=cInstruments, s[1033]=cCues, s[1034]=has_lins, s[1035]=has_wvpl
// Error codes: 0=OK 1=TRUNC 2=MAGIC 3=RIFF_SIZE 4=CHUNK_ID 5=CHUNK_SIZE 6=CHUNK_CAP 7=COLH 8=PTBL 9=MISSING 10=LIST

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);
fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;
fn is_prn(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_4cc_prn(s:ints, off:int) -> int = (is_prn(r(s, off)) == 1 && is_prn(r(s, off + 1)) == 1 && is_prn(r(s, off + 2)) == 1 && is_prn(r(s, off + 3)) == 1) ? 1 : 0;
fn eq_4cc(s:ints, off:int, a:int, b:int, c:int, d:int) -> int = (r(s, off) == a && r(s, off + 1) == b && r(s, off + 2) == c && r(s, off + 3) == d) ? 1 : 0;

fn fail_stop(s:ints, code:int) -> ints = w(w(w(s, 1024, 0), 1025, code), 1030, 1);
fn adv(s:ints, next_off:int) -> ints = w(w(s, 1026, next_off), 1027, r(s, 1027) + 1);

fn do_colh(s:ints, off:int, sz:int, next_off:int) -> ints = (r(s, 1028) != 0 || sz != 4 || r(s, off + 10) != 0 || r(s, off + 11) != 0 || u16le(s, off + 8) < 1 || u16le(s, off + 8) > 256) ? fail_stop(s, 7) : adv(w(w(s, 1028, 1), 1032, u16le(s, off + 8)), next_off);
fn do_ptbl_ok(s:ints, off:int, next_off:int) -> ints = adv(w(w(s, 1029, 1), 1033, u16le(s, off + 12)), next_off);
fn do_ptbl(s:ints, off:int, sz:int, next_off:int) -> ints = (r(s, 1029) != 0 || sz < 8 || r(s, off + 10) != 0 || r(s, off + 11) != 0 || u16le(s, off + 8) != 8 || r(s, off + 14) != 0 || r(s, off + 15) != 0 || u16le(s, off + 12) < 1 || u16le(s, off + 12) > 256 || sz != 8 + u16le(s, off + 12) * 4) ? fail_stop(s, 8) : do_ptbl_ok(s, off, next_off);
fn do_list_mark(s:ints, off:int, next_off:int) -> ints = (eq_4cc(s, off + 8, 108, 105, 110, 115) == 1) ? adv(w(s, 1034, 1), next_off) : ((eq_4cc(s, off + 8, 119, 118, 112, 108) == 1) ? adv(w(s, 1035, 1), next_off) : adv(s, next_off));
fn do_list(s:ints, off:int, sz:int, next_off:int) -> ints = (sz < 4 || is_4cc_prn(s, off + 8) == 0) ? fail_stop(s, 10) : do_list_mark(s, off, next_off);

fn disp_chunk(s:ints, off:int, sz:int, next_off:int) -> ints = (eq_4cc(s, off, 99, 111, 108, 104) == 1) ? do_colh(s, off, sz, next_off) : ((eq_4cc(s, off, 112, 116, 98, 108) == 1) ? do_ptbl(s, off, sz, next_off) : ((eq_4cc(s, off, 76, 73, 83, 84) == 1) ? do_list(s, off, sz, next_off) : adv(s, next_off)));
fn step_sz(s:ints, off:int, blen:int, sz:int, sz_hi:int) -> ints = (sz_hi != 0 || off + 8 + sz > blen) ? fail_stop(s, 5) : ((off + 8 + sz + (sz % 2) > blen) ? fail_stop(s, 1) : disp_chunk(s, off, sz, off + 8 + sz + (sz % 2)));
fn step_id(s:ints, off:int, blen:int) -> ints = (is_4cc_prn(s, off) == 0) ? fail_stop(s, 4) : step_sz(s, off, blen, u16le(s, off + 4), r(s, off + 6) + r(s, off + 7));
fn step_active(s:ints, off:int, blen:int) -> ints = (off == blen) ? w(s, 1030, 1) : ((r(s, 1027) >= 16) ? fail_stop(s, 6) : ((off + 8 > blen) ? fail_stop(s, 1) : step_id(s, off, blen)));
fn step_chunk(s:ints, i:int) -> ints = (r(s, 1030) == 1) ? s : step_active(s, r(s, 1026), r(s, 1031));

fn finish_walk(s:ints) -> ints = (r(s, 1024) == 0) ? s : ((r(s, 1028) != 1 || r(s, 1029) != 1) ? fail_stop(s, 9) : s);
fn init_walk(s:ints, blen:int) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, 12), 1027, 0), 1028, 0), 1029, 0), 1030, 0), 1031, blen), 1032, 0), 1033, 0), 1034, 0), 1035, 0);
fn run_walk(s:ints, blen:int) -> ints = finish_walk(iterate(step_chunk, 17, init_walk(s, blen)));
fn chk_rsz(s:ints, blen:int) -> ints = (r(s, 6) != 0 || r(s, 7) != 0 || 8 + u16le(s, 4) != blen) ? fail_stop(s, 3) : run_walk(s, blen);
fn chk_magic(s:ints, blen:int) -> ints = (eq_4cc(s, 0, 82, 73, 70, 70) == 0 || eq_4cc(s, 8, 68, 76, 83, 32) == 0) ? fail_stop(s, 2) : chk_rsz(s, blen);
fn parse_dls(s:ints, blen:int) -> ints = (blen < 12) ? fail_stop(s, 1) : chk_magic(s, blen);

// Test 1: pos_minimal_1_1 (len=44)
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 2: pos_ptbl_first (len=48)
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 48), 0, 82), 1, 73), 2, 70), 3, 70), 4, 40), 8, 68), 9, 76), 10, 83), 11, 32), 12, 112), 13, 116), 14, 98), 15, 108), 16, 16), 20, 8), 24, 2), 36, 99), 37, 111), 38, 108), 39, 104), 40, 4), 44, 2), 48));
// Test 3: pos_with_lins_wvpl (len=68)
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 68), 0, 82), 1, 73), 2, 70), 3, 70), 4, 60), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 76), 45, 73), 46, 83), 47, 84), 48, 4), 52, 108), 53, 105), 54, 110), 55, 115), 56, 76), 57, 73), 58, 83), 59, 84), 60, 4), 64, 119), 65, 118), 66, 112), 67, 108), 68));
// Test 4: pos_odd_chunk_padded (len=56)
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 56), 0, 82), 1, 73), 2, 70), 3, 70), 4, 48), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 118), 45, 101), 46, 114), 47, 115), 48, 3), 52, 1), 53, 2), 54, 3), 56));
// Test 5: pos_max_instr_256 (len=44)
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 21, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 6: pos_max_cues_64 (len=296)
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 296), 0, 82), 1, 73), 2, 70), 3, 70), 4, 32), 5, 1), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 4), 24, 112), 25, 116), 26, 98), 27, 108), 28, 8), 29, 1), 32, 8), 36, 64), 296));
// Test 7: pos_chunk_cap_16 (len=156)
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 156), 0, 82), 1, 73), 2, 70), 3, 70), 4, 148), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 78), 47, 75), 52, 74), 53, 85), 54, 78), 55, 75), 60, 74), 61, 85), 62, 78), 63, 75), 68, 74), 69, 85), 70, 78), 71, 75), 76, 74), 77, 85), 78, 78), 79, 75), 84, 74), 85, 85), 86, 78), 87, 75), 92, 74), 93, 85), 94, 78), 95, 75), 100, 74), 101, 85), 102, 78), 103, 75), 108, 74), 109, 85), 110, 78), 111, 75), 116, 74), 117, 85), 118, 78), 119, 75), 124, 74), 125, 85), 126, 78), 127, 75), 132, 74), 133, 85), 134, 78), 135, 75), 140, 74), 141, 85), 142, 78), 143, 75), 148, 74), 149, 85), 150, 78), 151, 75), 156));
// Test 8: pos_info_list_odd (len=60)
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 60), 0, 82), 1, 73), 2, 70), 3, 70), 4, 52), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 76), 45, 73), 46, 83), 47, 84), 48, 7), 52, 73), 53, 78), 54, 70), 55, 79), 56, 97), 57, 98), 58, 99), 60));
// Test 9: pos_extra_chunks (len=76)
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 76), 0, 82), 1, 73), 2, 70), 3, 70), 4, 68), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 3), 24, 100), 25, 108), 26, 105), 27, 100), 28, 16), 48, 112), 49, 116), 50, 98), 51, 108), 52, 20), 56, 8), 60, 3), 76));
// Test 10: pos_lins_body (len=60)
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 60), 0, 82), 1, 73), 2, 70), 3, 70), 4, 52), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 76), 45, 73), 46, 83), 47, 84), 48, 8), 52, 108), 53, 105), 54, 110), 55, 115), 60));
// Test 11: neg_trunc_0 (len=0)
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_dls(clr_range(s, 1), 0));
// Test 12: neg_trunc_11 (len=11)
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_dls(w(w(w(w(w(w(w(w(clr_range(s, 11), 0, 82), 1, 73), 2, 70), 3, 70), 4, 4), 8, 68), 9, 76), 10, 83), 11));
// Test 13: neg_bad_magic_riff (len=44)
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 88), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 14: neg_bad_form_wave (len=44)
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 87), 9, 65), 10, 86), 11, 69), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 15: neg_riff_size_small (len=44)
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 10), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 16: neg_riff_size_large (len=44)
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 200), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 17: neg_riff_size_bit31 (len=44)
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 32), 7, 128), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 18: neg_trailing_garbage_1 (len=45)
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 45), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 45));
// Test 19: neg_chunk_hdr_trunc (len=47)
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 47), 0, 82), 1, 73), 2, 70), 3, 70), 4, 39), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 78), 47));
// Test 20: neg_chunk_id_ctrl (len=52)
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 82), 1, 73), 2, 70), 3, 70), 4, 44), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 1), 47, 75), 52));
// Test 21: neg_chunk_id_hi (len=52)
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 82), 1, 73), 2, 70), 3, 70), 4, 44), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 128), 47, 75), 52));
// Test 22: neg_chunk_sz_bit31 (len=56)
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 56), 0, 82), 1, 73), 2, 70), 3, 70), 4, 48), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 78), 47, 75), 48, 4), 51, 128), 56));
// Test 23: neg_chunk_sz_oob (len=56)
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 56), 0, 82), 1, 73), 2, 70), 3, 70), 4, 48), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 78), 47, 75), 48, 99), 56));
// Test 24: neg_odd_chunk_no_pad (len=55)
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 55), 0, 82), 1, 73), 2, 70), 3, 70), 4, 47), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 118), 45, 101), 46, 114), 47, 115), 48, 3), 52, 97), 53, 98), 54, 99), 55));
// Test 25: neg_chunk_cap_17 (len=164)
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 164), 0, 82), 1, 73), 2, 70), 3, 70), 4, 156), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 74), 45, 85), 46, 78), 47, 75), 52, 74), 53, 85), 54, 78), 55, 75), 60, 74), 61, 85), 62, 78), 63, 75), 68, 74), 69, 85), 70, 78), 71, 75), 76, 74), 77, 85), 78, 78), 79, 75), 84, 74), 85, 85), 86, 78), 87, 75), 92, 74), 93, 85), 94, 78), 95, 75), 100, 74), 101, 85), 102, 78), 103, 75), 108, 74), 109, 85), 110, 78), 111, 75), 116, 74), 117, 85), 118, 78), 119, 75), 124, 74), 125, 85), 126, 78), 127, 75), 132, 74), 133, 85), 134, 78), 135, 75), 140, 74), 141, 85), 142, 78), 143, 75), 148, 74), 149, 85), 150, 78), 151, 75), 156, 74), 157, 85), 158, 78), 159, 75), 164));
// Test 26: neg_missing_both (len=24)
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 24), 0, 82), 1, 73), 2, 70), 3, 70), 4, 16), 8, 68), 9, 76), 10, 83), 11, 32), 12, 76), 13, 73), 14, 83), 15, 84), 16, 4), 20, 108), 21, 105), 22, 110), 23, 115), 24));
// Test 27: neg_missing_colh (len=32)
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 32), 0, 82), 1, 73), 2, 70), 3, 70), 4, 24), 8, 68), 9, 76), 10, 83), 11, 32), 12, 112), 13, 116), 14, 98), 15, 108), 16, 12), 20, 8), 24, 1), 32));
// Test 28: neg_missing_ptbl (len=24)
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 24), 0, 82), 1, 73), 2, 70), 3, 70), 4, 16), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24));
// Test 29: neg_dup_colh (len=56)
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 56), 0, 82), 1, 73), 2, 70), 3, 70), 4, 48), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 99), 25, 111), 26, 108), 27, 104), 28, 4), 32, 1), 36, 112), 37, 116), 38, 98), 39, 108), 40, 12), 44, 8), 48, 1), 56));
// Test 30: neg_colh_sz_2 (len=42)
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 42), 0, 82), 1, 73), 2, 70), 3, 70), 4, 34), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 2), 20, 1), 22, 112), 23, 116), 24, 98), 25, 108), 26, 12), 30, 8), 34, 1), 42));
// Test 31: neg_colh_sz_8 (len=48)
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 48), 0, 82), 1, 73), 2, 70), 3, 70), 4, 40), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 8), 20, 1), 28, 112), 29, 116), 30, 98), 31, 108), 32, 12), 36, 8), 40, 1), 48));
// Test 32: neg_colh_0 (len=44)
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 33: neg_colh_257 (len=44)
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 21, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 34: neg_colh_hi_byte (len=44)
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 22, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44));
// Test 35: neg_dup_ptbl (len=64)
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 64), 0, 82), 1, 73), 2, 70), 3, 70), 4, 56), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 112), 45, 116), 46, 98), 47, 108), 48, 12), 52, 8), 56, 1), 64));
// Test 36: neg_ptbl_sz_4 (len=36)
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 36), 0, 82), 1, 73), 2, 70), 3, 70), 4, 28), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 4), 32, 8), 36));
// Test 37: neg_ptbl_bad_cb (len=44)
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 12), 36, 1), 44));
// Test 38: neg_ptbl_0_cues (len=40)
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 40), 0, 82), 1, 73), 2, 70), 3, 70), 4, 32), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 8), 32, 8), 40));
// Test 39: neg_ptbl_257_cues (len=40)
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 40), 0, 82), 1, 73), 2, 70), 3, 70), 4, 32), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 8), 32, 8), 36, 1), 37, 1), 40));
// Test 40: neg_ptbl_size_mismatch (len=44)
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 2), 44));
// Test 41: neg_ptbl_cb_hibyte (len=44)
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 82), 1, 73), 2, 70), 3, 70), 4, 36), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 34, 1), 36, 1), 44));
// Test 42: neg_list_sz_2 (len=54)
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 54), 0, 82), 1, 73), 2, 70), 3, 70), 4, 46), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 76), 45, 73), 46, 83), 47, 84), 48, 2), 52, 108), 53, 105), 54));
// Test 43: neg_list_type_ctrl (len=56)
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 56), 0, 82), 1, 73), 2, 70), 3, 70), 4, 48), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 76), 45, 73), 46, 83), 47, 84), 48, 4), 52, 108), 53, 105), 54, 1), 55, 115), 56));
// Test 44: neg_list_type_hi (len=56)
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_dls(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 56), 0, 82), 1, 73), 2, 70), 3, 70), 4, 48), 8, 68), 9, 76), 10, 83), 11, 32), 12, 99), 13, 111), 14, 108), 15, 104), 16, 4), 20, 1), 24, 112), 25, 116), 26, 98), 27, 108), 28, 12), 32, 8), 36, 1), 44, 76), 45, 73), 46, 83), 47, 84), 48, 4), 52, 119), 53, 118), 54, 128), 55, 108), 56));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1145852721);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
