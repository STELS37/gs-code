// psx_tim_tex_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc PlayStation 1 .tim texture header validator.
// Task: psx-tim-tex-pure-gs (BL-051)

// --- Memory layout in s:ints (8192 words) ---
// 0..511: byte buffer (one byte 0..255 per word)
// 7936..7943: [magic, overall_ok, pc, tc, hdr_ok, clut_ok, pix_ok, reserved=1]
// 7944..7987: 44 per-test pass flags (1=PASS, 0=FAIL)
// 7990: scratch test buf_len
// 7991: scratch validation ok flag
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

fn set_le32_pos(s: ints, off: int, val: int) -> ints =
  let b0 = val % 256 in
  let b1 = (val / 256) % 256 in
  let b2 = (val / 65536) % 256 in
  let b3 = (val / 16777216) % 128 in
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn le32_hi16(s: ints, off: int) -> int =
  let b2 = ints_get(s, off + 2, 0) in
  let b3 = ints_get(s, off + 3, 0) in
  b2 + b3 * 256;

fn clear_byte(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn write_block(s: ints, off: int, bnum: int, dx: int, dy: int, bw: int, bh: int) -> ints =
  let s1 = set_le32_pos(s, off, bnum) in
  let s2 = set_le16(s1, off + 4, dx) in
  let s3 = set_le16(s2, off + 6, dy) in
  let s4 = set_le16(s3, off + 8, bw) in
  set_le16(s4, off + 10, bh);

fn init_tim_noclut(s: ints, bpp: int, pw: int, ph: int, extra_len: int) -> ints =
  let bnum = 12 + pw * ph * 2 in
  let bl = 8 + bnum + extra_len in
  let s1 = iterate(clear_byte, 128, s) in
  let s2 = ints_set(s1, 0, 16) in
  let s3 = ints_set(s2, 4, bpp) in
  let s4 = write_block(s3, 8, bnum, 0, 0, pw, ph) in
  ints_set(s4, 7990, bl);

fn init_tim_clut(s: ints, bpp: int, cw: int, ch: int, pw: int, ph: int, extra_len: int) -> ints =
  let cnum = 12 + cw * ch * 2 in
  let pnum = 12 + pw * ph * 2 in
  let bl = 8 + cnum + pnum + extra_len in
  let s1 = iterate(clear_byte, 128, s) in
  let s2 = ints_set(s1, 0, 16) in
  let s3 = ints_set(s2, 4, bpp + 8) in
  let s4 = write_block(s3, 8, cnum, 0, 480, cw, ch) in
  let s5 = write_block(s4, 8 + cnum, pnum, 320, 0, pw, ph) in
  ints_set(s5, 7990, bl);

fn check_tim_block(s: ints, pos: int, buf_len: int) -> int =
  let has_hdr = (pos + 12 <= buf_len ? 1 : 0) in
  let b3 = (has_hdr == 1 ? ints_get(s, pos + 3, 255) : 255) in
  let bnum_hi = (has_hdr == 1 ? le32_hi16(s, pos) : 1) in
  let bnum_lo = (has_hdr == 1 ? le16(s, pos) : 0) in
  let dx = (has_hdr == 1 ? le16(s, pos + 4) : 9999) in
  let dy = (has_hdr == 1 ? le16(s, pos + 6) : 9999) in
  let bw = (has_hdr == 1 ? le16(s, pos + 8) : 0) in
  let bh = (has_hdr == 1 ? le16(s, pos + 10) : 0) in
  let ok_b3 = b3 < 128 ? 1 : 0 in
  let ok_hi = bnum_hi == 0 ? 1 : 0 in
  let ok_d = (dx <= 1023 ? (dy <= 511 ? 1 : 0) : 0) in
  let ok_wh = (bw >= 1 ? (bw <= 1024 ? (bh >= 1 ? (bh <= 512 ? 1 : 0) : 0) : 0) : 0) in
  let expect = (ok_wh == 1 ? 12 + bw * bh * 2 : 0) in
  let ok_bnum = (bnum_lo >= 12 ? (bnum_lo == expect ? 1 : 0) : 0) in
  let ok_fit = (pos + bnum_lo <= buf_len ? 1 : 0) in
  (has_hdr + ok_b3 + ok_hi + ok_d + ok_wh + ok_bnum + ok_fit) == 7 ? 1 : 0;

fn validate_tim(s: ints, buf_len: int) -> ints =
  let m0 = ints_get(s, 0, 0) in
  let m1 = ints_get(s, 1, 0) in
  let m2 = ints_get(s, 2, 0) in
  let m3 = ints_get(s, 3, 0) in
  let f0 = ints_get(s, 4, 0) in
  let f1 = ints_get(s, 5, 0) in
  let f2 = ints_get(s, 6, 0) in
  let f3 = ints_get(s, 7, 0) in
  let ok_len = buf_len >= 20 ? 1 : 0 in
  let ok_magic = (m0 == 16 ? (m1 == 0 ? (m2 == 0 ? (m3 == 0 ? 1 : 0) : 0) : 0) : 0) in
  let ok_f_hi = (f1 + f2 + f3) == 0 ? 1 : 0 in
  let bit2 = (f0 / 4) % 2 in
  let clp = (f0 / 8) % 2 in
  let ok_f_lo = (f0 <= 15 ? (bit2 == 0 ? 1 : 0) : 0) in
  let clut_ok = (clp == 1 ? check_tim_block(s, 8, buf_len) : 1) in
  let cnum = (clp == 1 ? (clut_ok == 1 ? le16(s, 8) : 0) : 0) in
  let pix_pos = (clp == 1 ? 8 + cnum : 8) in
  let pix_ok = check_tim_block(s, pix_pos, buf_len) in
  let pnum = (pix_ok == 1 ? le16(s, pix_pos) : 0) in
  let exact_ok = (pix_pos + pnum == buf_len ? 1 : 0) in
  let total = ok_len + ok_magic + ok_f_hi + ok_f_lo + clut_ok + pix_ok + exact_ok in
  ints_set(s, 7991, total == 7 ? 1 : 0);

fn mark_case(s: ints, test_id: int, expected: int) -> ints =
  let got = ints_get(s, 7991, 0) in
  let pass = (got == expected) ? 1 : 0 in
  ints_set(s, 7944 + test_id, pass);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7995, 0) in
  let fl = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7995, acc + fl);

fn test_0_valid_4bpp_noclut(s: ints) -> ints =
  let sb = init_tim_noclut(s, 0, 2, 2, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 0, 1);

fn test_1_valid_8bpp_noclut(s: ints) -> ints =
  let sb = init_tim_noclut(s, 1, 2, 2, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 1, 1);

fn test_2_valid_16bpp_noclut(s: ints) -> ints =
  let sb = init_tim_noclut(s, 2, 4, 4, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 2, 1);

fn test_3_valid_24bpp_noclut(s: ints) -> ints =
  let sb = init_tim_noclut(s, 3, 3, 2, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 3, 1);

fn test_4_valid_1x1_min(s: ints) -> ints =
  let sb = init_tim_noclut(s, 2, 1, 1, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 4, 1);

fn test_5_valid_max_dx_dy(s: ints) -> ints =
  let sb =
    let s1 = init_tim_noclut(s, 2, 2, 2, 0) in
    let s2 = set_le16(s1, 12, 1023) in
    set_le16(s2, 14, 511)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 5, 1);

fn test_6_valid_1x8(s: ints) -> ints =
  let sb = init_tim_noclut(s, 2, 1, 8, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 6, 1);

fn test_7_valid_8x1(s: ints) -> ints =
  let sb = init_tim_noclut(s, 2, 8, 1, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 7, 1);

fn test_8_valid_4bpp_clut(s: ints) -> ints =
  let sb = init_tim_clut(s, 0, 16, 1, 4, 4, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 8, 1);

fn test_9_valid_8bpp_clut(s: ints) -> ints =
  let sb = init_tim_clut(s, 1, 16, 1, 2, 2, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 9, 1);

fn test_10_valid_4bpp_clut_1x1(s: ints) -> ints =
  let sb = init_tim_clut(s, 0, 1, 1, 1, 1, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 10, 1);

fn test_11_valid_4bpp_clut_2row(s: ints) -> ints =
  let sb = init_tim_clut(s, 0, 4, 2, 2, 3, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 11, 1);

fn test_12_valid_16bpp_clut_flag(s: ints) -> ints =
  let sb = init_tim_clut(s, 2, 2, 1, 2, 2, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 12, 1);

fn test_13_valid_24bpp_clut_flag(s: ints) -> ints =
  let sb = init_tim_clut(s, 3, 2, 1, 2, 2, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 13, 1);

fn test_14_reject_magic_00(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 14, 0);

fn test_15_reject_magic_11(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 0, 17) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 15, 0);

fn test_16_reject_magic_b1(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 1, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 16, 0);

fn test_17_reject_magic_b2(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 2, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 17, 0);

fn test_18_reject_magic_b3(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 3, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 18, 0);

fn test_19_reject_flags_bit2(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 4, 4) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 19, 0);

fn test_20_reject_flags_bit2_clp(s: ints) -> ints =
  let sb = let s1 = init_tim_clut(s, 0, 2, 1, 2, 2, 0) in ints_set(s1, 4, 12) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 20, 0);

fn test_21_reject_flags_bit4(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 4, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 21, 0);

fn test_22_reject_flags_bit7(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 4, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 22, 0);

fn test_23_reject_flags_f1(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 5, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 23, 0);

fn test_24_reject_flags_f2(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 6, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 24, 0);

fn test_25_reject_flags_f3(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 7, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 25, 0);

fn test_26_reject_len_0(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 7990, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 26, 0);

fn test_27_reject_len_7(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 7990, 7) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 27, 0);

fn test_28_reject_len_19(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in ints_set(s1, 7990, 19) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 28, 0);

fn test_29_reject_pix_trunc_1(s: ints) -> ints =
  let sb = init_tim_noclut(s, 2, 2, 2, -1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 29, 0);

fn test_30_reject_clut_no_pix(s: ints) -> ints =
  let sb = let s1 = init_tim_clut(s, 0, 2, 1, 2, 2, 0) in ints_set(s1, 7990, 24) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 30, 0);

fn test_31_reject_clut_pix_trunc(s: ints) -> ints =
  let sb = init_tim_clut(s, 0, 2, 1, 2, 2, -1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 31, 0);

fn test_32_reject_trailing_1(s: ints) -> ints =
  let sb = init_tim_noclut(s, 2, 2, 2, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 32, 0);

fn test_33_reject_clut_trailing_2(s: ints) -> ints =
  let sb = init_tim_clut(s, 0, 2, 1, 2, 2, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 33, 0);

fn test_34_reject_pix_bnum_mismatch(s: ints) -> ints =
  let sb =
    let s1 = init_tim_noclut(s, 2, 2, 2, 0) in
    set_le32_pos(s1, 8, 22)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 34, 0);

fn test_35_reject_pix_bnum_bit31(s: ints) -> ints =
  let sb =
    let s1 = init_tim_noclut(s, 2, 2, 2, 0) in
    ints_set(s1, 11, 128)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 35, 0);

fn test_36_reject_pix_bnum_hi(s: ints) -> ints =
  let sb =
    let s1 = init_tim_noclut(s, 2, 2, 2, 0) in
    ints_set(s1, 10, 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 36, 0);

fn test_37_reject_pix_w_0(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in set_le16(s1, 16, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 37, 0);

fn test_38_reject_pix_h_0(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in set_le16(s1, 18, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 38, 0);

fn test_39_reject_pix_dx_1024(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in set_le16(s1, 12, 1024) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 39, 0);

fn test_40_reject_pix_dy_512(s: ints) -> ints =
  let sb = let s1 = init_tim_noclut(s, 2, 2, 2, 0) in set_le16(s1, 14, 512) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 40, 0);

fn test_41_reject_clut_bnum_mismatch(s: ints) -> ints =
  let sb =
    let s1 = init_tim_clut(s, 0, 2, 1, 2, 2, 0) in
    set_le32_pos(s1, 8, 18)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 41, 0);

fn test_42_reject_clut_bnum_bit31(s: ints) -> ints =
  let sb =
    let s1 = init_tim_clut(s, 0, 2, 1, 2, 2, 0) in
    ints_set(s1, 11, 128)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 42, 0);

fn test_43_reject_clut_w_0(s: ints) -> ints =
  let sb =
    let s1 = init_tim_clut(s, 0, 2, 1, 2, 2, 0) in
    set_le16(s1, 16, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_tim(sb, bl) in
  mark_case(sv, 43, 0);

fn run_suite(s: ints) -> ints =
  let s1 = test_0_valid_4bpp_noclut(s) in
  let s2 = test_1_valid_8bpp_noclut(s1) in
  let s3 = test_2_valid_16bpp_noclut(s2) in
  let s4 = test_3_valid_24bpp_noclut(s3) in
  let s5 = test_4_valid_1x1_min(s4) in
  let s6 = test_5_valid_max_dx_dy(s5) in
  let s7 = test_6_valid_1x8(s6) in
  let s8 = test_7_valid_8x1(s7) in
  let s9 = test_8_valid_4bpp_clut(s8) in
  let s10 = test_9_valid_8bpp_clut(s9) in
  let s11 = test_10_valid_4bpp_clut_1x1(s10) in
  let s12 = test_11_valid_4bpp_clut_2row(s11) in
  let s13 = test_12_valid_16bpp_clut_flag(s12) in
  let s14 = test_13_valid_24bpp_clut_flag(s13) in
  let s15 = test_14_reject_magic_00(s14) in
  let s16 = test_15_reject_magic_11(s15) in
  let s17 = test_16_reject_magic_b1(s16) in
  let s18 = test_17_reject_magic_b2(s17) in
  let s19 = test_18_reject_magic_b3(s18) in
  let s20 = test_19_reject_flags_bit2(s19) in
  let s21 = test_20_reject_flags_bit2_clp(s20) in
  let s22 = test_21_reject_flags_bit4(s21) in
  let s23 = test_22_reject_flags_bit7(s22) in
  let s24 = test_23_reject_flags_f1(s23) in
  let s25 = test_24_reject_flags_f2(s24) in
  let s26 = test_25_reject_flags_f3(s25) in
  let s27 = test_26_reject_len_0(s26) in
  let s28 = test_27_reject_len_7(s27) in
  let s29 = test_28_reject_len_19(s28) in
  let s30 = test_29_reject_pix_trunc_1(s29) in
  let s31 = test_30_reject_clut_no_pix(s30) in
  let s32 = test_31_reject_clut_pix_trunc(s31) in
  let s33 = test_32_reject_trailing_1(s32) in
  let s34 = test_33_reject_clut_trailing_2(s33) in
  let s35 = test_34_reject_pix_bnum_mismatch(s34) in
  let s36 = test_35_reject_pix_bnum_bit31(s35) in
  let s37 = test_36_reject_pix_bnum_hi(s36) in
  let s38 = test_37_reject_pix_w_0(s37) in
  let s39 = test_38_reject_pix_h_0(s38) in
  let s40 = test_39_reject_pix_dx_1024(s39) in
  let s41 = test_40_reject_pix_dy_512(s40) in
  let s42 = test_41_reject_clut_bnum_mismatch(s41) in
  let s43 = test_42_reject_clut_bnum_bit31(s42) in
  let s44 = test_43_reject_clut_w_0(s43) in
  let sz0 = ints_set(s44, 7995, 0) in
  let sz1 = iterate(sum_pass_step, 44, sz0) in
  let pc = ints_get(sz1, 7995, 0) in
  let tc = 44 in
  let overall = (pc == tc) ? 1 : 0 in
  let r0 = ints_set(sz1, 7936, 1414090036) in
  let r1 = ints_set(r0, 7937, overall) in
  let r2 = ints_set(r1, 7938, pc) in
  let r3 = ints_set(r2, 7939, tc) in
  let r4 = ints_set(r3, 7940, overall) in
  let r5 = ints_set(r4, 7941, overall) in
  let r6 = ints_set(r5, 7942, overall) in
  ints_set(r6, 7943, 1);

fn main(s: ints) -> ints = run_suite(s);
