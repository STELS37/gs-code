// pic_drhalo_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc Dr. Halo (.cut) 6-byte header & scanline RLE validator.
// Task: pic-drhalo-hdr-pure-gs (BL-051)

// --- Memory layout in s:ints (8192 words) ---
// 0..1023: byte buffer (one byte 0..255 per word)
// 7936..7943: [magic, overall_ok, pc, tc, hdr_ok, walk_ok, sec_ok, reserved=1]
// 7944..7987: 44 per-test pass flags (1=PASS, 0=FAIL)
// 7990: scratch test buf_len
// 7991: scratch validation ok flag
// 7992: scratch walk pos
// 7993: scratch height
// 7994: scratch walk_count = min(height, 32)
// 7995: scratch pass counter

fn le16(s: ints, off: int) -> int =
  let lo = ints_get(s, off, 0) in
  let hi = ints_get(s, off + 1, 0) in
  lo + hi * 256;

fn set_le16(s: ints, off: int, val: int) -> ints =
  let lo = val % 256 in
  let hi = (val / 256) % 256 in
  let s1 = ints_set(s, off, lo) in
  ints_set(s1, off + 1, hi);

fn clear_byte(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

// Write one minimal valid scanline of length 3 (len=3, [0x01, 0x2A, 0x00]) at offset idx*5+6
fn write_def_line(s: ints, idx: int) -> ints =
  let base = 6 + idx * 5 in
  let s1 = set_le16(s, base, 3) in
  let s2 = ints_set(s1, base + 2, 1) in
  let s3 = ints_set(s2, base + 3, 42) in
  ints_set(s3, base + 4, 0);

fn init_cut(s: ints, width: int, height: int, res: int, n_lines: int) -> ints =
  let s1 = iterate(clear_byte, 256, s) in
  let s2 = set_le16(s1, 0, width) in
  let s3 = set_le16(s2, 2, height) in
  let s4 = set_le16(s3, 4, res) in
  let s5 = iterate(write_def_line, n_lines, s4) in
  ints_set(s5, 7990, 6 + n_lines * 5);

fn check_hdr_core(s: ints, buf_len: int) -> int =
  let width = le16(s, 0) in
  let height = le16(s, 2) in
  let res = le16(s, 4) in
  let ok_len = buf_len >= 6 ? 1 : 0 in
  let ok_w = (width >= 1 ? (width <= 4096 ? 1 : 0) : 0) in
  let ok_h = (height >= 1 ? (height <= 4096 ? 1 : 0) : 0) in
  let ok_r = res == 0 ? 1 : 0 in
  (ok_len + ok_w + ok_h + ok_r) == 4 ? 1 : 0;

fn walk_line_step(s: ints, idx: int) -> ints =
  let ok = ints_get(s, 7991, 0) in
  let pos = ints_get(s, 7992, 0) in
  let buf_len = ints_get(s, 7990, 0) in
  let wcnt = ints_get(s, 7994, 0) in
  let active = (idx < wcnt ? (ok == 1 ? 1 : 0) : 0) in
  let has_pfx = (pos + 2 <= buf_len ? 1 : 0) in
  let lb = (active == 1 ? (has_pfx == 1 ? le16(s, pos) : 0) : 0) in
  let end_pos = pos + 2 + lb in
  let ok_lb = (lb >= 1 ? (end_pos <= buf_len ? 1 : 0) : 0) in
  let term = (active == 1 ? (ok_lb == 1 ? ints_get(s, end_pos - 1, 1) : 1) : 0) in
  let step_ok = (active == 1 ? (has_pfx == 1 ? (ok_lb == 1 ? (term == 0 ? 1 : 0) : 0) : 0) : ok) in
  let next_pos = (active == 1 ? (step_ok == 1 ? end_pos : pos) : pos) in
  let s1 = ints_set(s, 7991, step_ok) in
  ints_set(s1, 7992, next_pos);

fn validate_cut(s: ints, buf_len: int) -> ints =
  let core_ok = check_hdr_core(s, buf_len) in
  let height = le16(s, 2) in
  let wcnt = height <= 32 ? height : 32 in
  let s1 = ints_set(s, 7990, buf_len) in
  let s2 = ints_set(s1, 7991, core_ok) in
  let s3 = ints_set(s2, 7992, 6) in
  let s4 = ints_set(s3, 7993, height) in
  let s5 = ints_set(s4, 7994, wcnt) in
  let s6 = iterate(walk_line_step, 32, s5) in
  let ok_walk = ints_get(s6, 7991, 0) in
  let final_pos = ints_get(s6, 7992, 0) in
  let exact_ok = (height <= 32 ? (final_pos == buf_len ? 1 : 0) : 1) in
  ints_set(s6, 7991, (ok_walk == 1 ? (exact_ok == 1 ? 1 : 0) : 0));

fn mark_case(s: ints, test_id: int, expected: int) -> ints =
  let got = ints_get(s, 7991, 0) in
  let pass = (got == expected) ? 1 : 0 in
  ints_set(s, 7944 + test_id, pass);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7995, 0) in
  let fl = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7995, acc + fl);

fn test_0_valid_1x1(s: ints) -> ints =
  let sb = init_cut(s, 1, 1, 0, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 0, 1);

fn test_1_valid_16x4(s: ints) -> ints =
  let sb = init_cut(s, 16, 4, 0, 4) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 1, 1);

fn test_2_valid_320x8(s: ints) -> ints =
  let sb = init_cut(s, 320, 8, 0, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 2, 1);

fn test_3_valid_4096x1(s: ints) -> ints =
  let sb = init_cut(s, 4096, 1, 0, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 3, 1);

fn test_4_valid_1x32_cap(s: ints) -> ints =
  let sb = init_cut(s, 1, 32, 0, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 4, 1);

fn test_5_valid_640x33_capped(s: ints) -> ints =
  let sb = init_cut(s, 640, 33, 0, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 5, 1);

fn test_6_valid_4096x4096_capped(s: ints) -> ints =
  let sb = init_cut(s, 4096, 4096, 0, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 6, 1);

fn test_7_valid_line_len_1_eol(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 1, 0, 0) in
    let s2 = set_le16(s1, 6, 1) in
    let s3 = ints_set(s2, 8, 0) in
    ints_set(s3, 7990, 9)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 7, 1);

fn test_8_valid_two_mixed_lines(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 2, 0, 0) in
    let s2 = set_le16(s1, 6, 1) in
    let s3 = ints_set(s2, 8, 0) in
    let s4 = set_le16(s3, 9, 4) in
    let s5 = ints_set(s4, 11, 2) in
    let s6 = ints_set(s5, 12, 99) in
    let s7 = ints_set(s6, 13, 99) in
    let s8 = ints_set(s7, 14, 0) in
    ints_set(s8, 7990, 15)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 8, 1);

fn test_9_valid_width_256(s: ints) -> ints =
  let sb = init_cut(s, 256, 2, 0, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 9, 1);

fn test_10_valid_width_255(s: ints) -> ints =
  let sb = init_cut(s, 255, 2, 0, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 10, 1);

fn test_11_valid_width_1024(s: ints) -> ints =
  let sb = init_cut(s, 1024, 3, 0, 3) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 11, 1);

fn test_12_valid_3_lines(s: ints) -> ints =
  let sb = init_cut(s, 3, 3, 0, 3) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 12, 1);

fn test_13_valid_16_lines(s: ints) -> ints =
  let sb = init_cut(s, 16, 16, 0, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 13, 1);

fn test_14_reject_len_0(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 14, 0);

fn test_15_reject_len_5(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 5) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 15, 0);

fn test_16_reject_len_6_no_line(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 6) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 16, 0);

fn test_17_reject_len_7_half_pfx(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 7) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 17, 0);

fn test_18_reject_w_0(s: ints) -> ints =
  let sb = init_cut(s, 0, 1, 0, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 18, 0);

fn test_19_reject_h_0(s: ints) -> ints =
  let sb = init_cut(s, 8, 0, 0, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 19, 0);

fn test_20_reject_wh_0(s: ints) -> ints =
  let sb = init_cut(s, 0, 0, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 20, 0);

fn test_21_reject_w_4097(s: ints) -> ints =
  let sb = init_cut(s, 4097, 1, 0, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 21, 0);

fn test_22_reject_h_4097(s: ints) -> ints =
  let sb = init_cut(s, 8, 4097, 0, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 22, 0);

fn test_23_reject_w_65535(s: ints) -> ints =
  let sb = init_cut(s, 65535, 1, 0, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 23, 0);

fn test_24_reject_h_65535(s: ints) -> ints =
  let sb = init_cut(s, 8, 65535, 0, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 24, 0);

fn test_25_reject_res_1(s: ints) -> ints =
  let sb = init_cut(s, 8, 1, 1, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 25, 0);

fn test_26_reject_res_256(s: ints) -> ints =
  let sb = init_cut(s, 8, 1, 256, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 26, 0);

fn test_27_reject_res_65535(s: ints) -> ints =
  let sb = init_cut(s, 8, 1, 65535, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 27, 0);

fn test_28_reject_line_len_0(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 1, 0, 1) in
    set_le16(s1, 6, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 28, 0);

fn test_29_reject_line_trunc_1(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 10) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 29, 0);

fn test_30_reject_line_overflow_len(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 1, 0, 1) in
    set_le16(s1, 6, 100)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 30, 0);

fn test_31_reject_line_len_65535(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 1, 0, 1) in
    set_le16(s1, 6, 65535)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 31, 0);

fn test_32_reject_missing_eol_1(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 1, 0, 1) in
    ints_set(s1, 10, 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 32, 0);

fn test_33_reject_missing_eol_255(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 1, 0, 1) in
    ints_set(s1, 10, 255)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 33, 0);

fn test_34_reject_trailing_1byte(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 12) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 34, 0);

fn test_35_reject_trailing_5bytes(s: ints) -> ints =
  let sb = let s1 = init_cut(s, 8, 1, 0, 1) in ints_set(s1, 7990, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 35, 0);

fn test_36_reject_missing_2nd_line(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 2, 0, 1) in
    ints_set(s1, 7990, 11)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 36, 0);

fn test_37_reject_2nd_line_trunc(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 2, 0, 2) in
    ints_set(s1, 7990, 15)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 37, 0);

fn test_38_reject_2nd_line_bad_eol(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 2, 0, 2) in
    ints_set(s1, 15, 7)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 38, 0);

fn test_39_reject_2nd_line_zero_len(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 2, 0, 2) in
    set_le16(s1, 11, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 39, 0);

fn test_40_reject_4th_line_oob(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 4, 0, 4) in
    set_le16(s1, 21, 10)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 40, 0);

fn test_41_reject_32nd_line_bad_eol(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 32, 0, 32) in
    ints_set(s1, 6 + 31 * 5 + 4, 5)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 41, 0);

fn test_42_reject_32nd_line_trailing(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 32, 0, 32) in
    ints_set(s1, 7990, 6 + 32 * 5 + 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 42, 0);

fn test_43_reject_33_height_trunc_32(s: ints) -> ints =
  let sb =
    let s1 = init_cut(s, 8, 33, 0, 31) in
    ints_set(s1, 7990, 6 + 31 * 5)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_cut(sb, bl) in
  mark_case(sv, 43, 0);

fn run_suite(s: ints) -> ints =
  let s1 = test_0_valid_1x1(s) in
  let s2 = test_1_valid_16x4(s1) in
  let s3 = test_2_valid_320x8(s2) in
  let s4 = test_3_valid_4096x1(s3) in
  let s5 = test_4_valid_1x32_cap(s4) in
  let s6 = test_5_valid_640x33_capped(s5) in
  let s7 = test_6_valid_4096x4096_capped(s6) in
  let s8 = test_7_valid_line_len_1_eol(s7) in
  let s9 = test_8_valid_two_mixed_lines(s8) in
  let s10 = test_9_valid_width_256(s9) in
  let s11 = test_10_valid_width_255(s10) in
  let s12 = test_11_valid_width_1024(s11) in
  let s13 = test_12_valid_3_lines(s12) in
  let s14 = test_13_valid_16_lines(s13) in
  let s15 = test_14_reject_len_0(s14) in
  let s16 = test_15_reject_len_5(s15) in
  let s17 = test_16_reject_len_6_no_line(s16) in
  let s18 = test_17_reject_len_7_half_pfx(s17) in
  let s19 = test_18_reject_w_0(s18) in
  let s20 = test_19_reject_h_0(s19) in
  let s21 = test_20_reject_wh_0(s20) in
  let s22 = test_21_reject_w_4097(s21) in
  let s23 = test_22_reject_h_4097(s22) in
  let s24 = test_23_reject_w_65535(s23) in
  let s25 = test_24_reject_h_65535(s24) in
  let s26 = test_25_reject_res_1(s25) in
  let s27 = test_26_reject_res_256(s26) in
  let s28 = test_27_reject_res_65535(s27) in
  let s29 = test_28_reject_line_len_0(s28) in
  let s30 = test_29_reject_line_trunc_1(s29) in
  let s31 = test_30_reject_line_overflow_len(s30) in
  let s32 = test_31_reject_line_len_65535(s31) in
  let s33 = test_32_reject_missing_eol_1(s32) in
  let s34 = test_33_reject_missing_eol_255(s33) in
  let s35 = test_34_reject_trailing_1byte(s34) in
  let s36 = test_35_reject_trailing_5bytes(s35) in
  let s37 = test_36_reject_missing_2nd_line(s36) in
  let s38 = test_37_reject_2nd_line_trunc(s37) in
  let s39 = test_38_reject_2nd_line_bad_eol(s38) in
  let s40 = test_39_reject_2nd_line_zero_len(s39) in
  let s41 = test_40_reject_4th_line_oob(s40) in
  let s42 = test_41_reject_32nd_line_bad_eol(s41) in
  let s43 = test_42_reject_32nd_line_trailing(s42) in
  let s44 = test_43_reject_33_height_trunc_32(s43) in
  let sz0 = ints_set(s44, 7995, 0) in
  let sz1 = iterate(sum_pass_step, 44, sz0) in
  let pc = ints_get(sz1, 7995, 0) in
  let tc = 44 in
  let overall = (pc == tc) ? 1 : 0 in
  let r0 = ints_set(sz1, 7936, 1129665588) in
  let r1 = ints_set(r0, 7937, overall) in
  let r2 = ints_set(r1, 7938, pc) in
  let r3 = ints_set(r2, 7939, tc) in
  let r4 = ints_set(r3, 7940, overall) in
  let r5 = ints_set(r4, 7941, overall) in
  let r6 = ints_set(r5, 7942, overall) in
  ints_set(r6, 7943, 1);

fn main(s: ints) -> ints = run_suite(s);
