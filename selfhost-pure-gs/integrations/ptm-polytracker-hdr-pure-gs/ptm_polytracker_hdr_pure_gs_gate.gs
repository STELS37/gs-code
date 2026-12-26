// ptm_polytracker_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc PolyTracker (.ptm) 608-byte header verifier.
// Task: GS-CODE-PURE-GS-PTM-POLYTRACKER-HDR-GUARD-CLOSURE (BL-051)

// --- Memory layout in s:ints (8192 words) ---
// 0..2047: byte buffer (one byte 0..255 per word)
// 7936..7943: [magic, overall_ok, pc, tc, hdr_ok, tbl_ok, sec_ok, reserved=1]
// 7944..7987: 44 per-test pass flags (1=PASS, 0=FAIL)
// 7990: scratch test buf_len
// 7991: scratch validation ok flag
// 7992: scratch n_patterns
// 7993: scratch n_channels
// 7994: scratch song_len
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

fn set_title_byte(s: ints, idx: int) -> ints =
  ints_set(s, idx, 65 + (idx % 26));

fn set_def_pan(s: ints, idx: int) -> ints =
  ints_set(s, 64 + idx, idx % 16);

fn set_def_order(s: ints, idx: int) -> ints =
  ints_set(s, 96 + idx, idx < 4 ? idx : 255);

fn set_def_pat(s: ints, idx: int) -> ints =
  let off = idx < 4 ? 608 + idx * 64 : 0 in
  set_le16(s, 352 + idx * 2, off);

fn init_valid_ptm(s: ints, buf_len: int, song_len: int, n_smp: int, n_pat: int, n_ch: int) -> ints =
  let s1 = iterate(clear_byte, 608, s) in
  let s2 = iterate(set_title_byte, 12, s1) in
  let s3 = ints_set(s2, 28, 26) in
  let s4 = ints_set(s3, 29, 3) in
  let s5 = ints_set(s4, 30, 2) in
  let s6 = ints_set(s5, 31, 0) in
  let s7 = set_le16(s6, 32, song_len) in
  let s8 = set_le16(s7, 34, n_smp) in
  let s9 = set_le16(s8, 36, n_pat) in
  let s10 = set_le16(s9, 38, n_ch) in
  let s11 = set_le16(s10, 40, 0) in
  let s12 = set_le16(s11, 42, 0) in
  let s13 = ints_set(s12, 44, 80) in
  let s14 = ints_set(s13, 45, 84) in
  let s15 = ints_set(s14, 46, 77) in
  let s16 = ints_set(s15, 47, 70) in
  let s17 = iterate(set_def_pan, 32, s16) in
  let s18 = iterate(set_def_order, 256, s17) in
  let s19 = iterate(set_def_pat, 128, s18) in
  ints_set(s19, 7990, buf_len);

fn check_hdr_core(s: ints, buf_len: int) -> int =
  let b28 = ints_get(s, 28, 0) in
  let b29 = ints_get(s, 29, 0) in
  let b30 = ints_get(s, 30, 0) in
  let b31 = ints_get(s, 31, 0) in
  let song_len = le16(s, 32) in
  let n_smp = le16(s, 34) in
  let n_pat = le16(s, 36) in
  let n_ch = le16(s, 38) in
  let flags = le16(s, 40) in
  let res42 = le16(s, 42) in
  let m0 = ints_get(s, 44, 0) in
  let m1 = ints_get(s, 45, 0) in
  let m2 = ints_get(s, 46, 0) in
  let m3 = ints_get(s, 47, 0) in
  let ok_len = buf_len >= 608 ? 1 : 0 in
  let ok_eof = b28 == 26 ? 1 : 0 in
  let ok_ver = (b29 == 3 ? (b30 == 2 ? (b31 == 0 ? 1 : 0) : 0) : 0) in
  let ok_sl = (song_len >= 1 ? (song_len <= 256 ? 1 : 0) : 0) in
  let ok_ns = (n_smp >= 1 ? (n_smp <= 255 ? 1 : 0) : 0) in
  let ok_np = (n_pat >= 1 ? (n_pat <= 128 ? 1 : 0) : 0) in
  let ok_nc = (n_ch >= 1 ? (n_ch <= 32 ? 1 : 0) : 0) in
  let ok_fl = (flags == 0 ? (res42 == 0 ? 1 : 0) : 0) in
  let ok_m0 = (m0 == 80 ? (m1 == 84 ? 1 : 0) : 0) in
  let ok_m1 = (m2 == 77 ? (m3 == 70 ? 1 : 0) : 0) in
  (ok_len + ok_eof + ok_ver + ok_sl + ok_ns + ok_np + ok_nc + ok_fl + ok_m0 + ok_m1) == 10 ? 1 : 0;

fn check_title_step(s: ints, idx: int) -> ints =
  let prev = ints_get(s, 7991, 0) in
  let ch = ints_get(s, idx, 0) in
  let ok = (ch == 0 || (ch >= 32 && ch <= 126)) ? 1 : 0 in
  ints_set(s, 7991, prev == 1 && ok == 1 ? 1 : 0);

fn check_pan_step(s: ints, idx: int) -> ints =
  let prev = ints_get(s, 7991, 0) in
  let n_ch = ints_get(s, 7993, 0) in
  let pv = ints_get(s, 64 + idx, 0) in
  let ok = (idx < n_ch) ? (pv >= 0 && pv <= 15 ? 1 : 0) : 1 in
  ints_set(s, 7991, prev == 1 && ok == 1 ? 1 : 0);

fn check_order_step(s: ints, idx: int) -> ints =
  let prev = ints_get(s, 7991, 0) in
  let song_len = ints_get(s, 7994, 0) in
  let n_pat = ints_get(s, 7992, 0) in
  let ov = ints_get(s, 96 + idx, 0) in
  let active = (idx < song_len) ? 1 : 0 in
  let ok = (active == 1) ? ((ov < n_pat || ov == 255) ? 1 : 0) : 1 in
  ints_set(s, 7991, prev == 1 && ok == 1 ? 1 : 0);

fn check_pat_step(s: ints, idx: int) -> ints =
  let prev = ints_get(s, 7991, 0) in
  let buf_len = ints_get(s, 7990, 0) in
  let n_pat = ints_get(s, 7992, 0) in
  let off = le16(s, 352 + idx * 2) in
  let active = (idx < n_pat) ? 1 : 0 in
  let ok = (active == 1)
    ? ((off == 0) ? 1 : ((off >= 608 && off < buf_len && off <= 65535) ? 1 : 0))
    : ((off == 0) ? 1 : ((off >= 608 && off < buf_len) ? 1 : 0)) in
  ints_set(s, 7991, prev == 1 && ok == 1 ? 1 : 0);

fn validate_ptm(s: ints, buf_len: int) -> ints =
  let core_ok = check_hdr_core(s, buf_len) in
  let song_len = le16(s, 32) in
  let n_pat = le16(s, 36) in
  let n_ch = le16(s, 38) in
  let s1 = ints_set(s, 7990, buf_len) in
  let s2 = ints_set(s1, 7991, core_ok) in
  let s3 = ints_set(s2, 7992, n_pat) in
  let s4 = ints_set(s3, 7993, n_ch) in
  let s5 = ints_set(s4, 7994, song_len) in
  let s6 = iterate(check_title_step, 28, s5) in
  let s7 = iterate(check_pan_step, 32, s6) in
  let s8 = iterate(check_order_step, 256, s7) in
  iterate(check_pat_step, 128, s8);

fn mark_case(s: ints, test_id: int, expected: int) -> ints =
  let got = ints_get(s, 7991, 0) in
  let pass = (got == expected) ? 1 : 0 in
  ints_set(s, 7944 + test_id, pass);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7995, 0) in
  let fl = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7995, acc + fl);

fn mut_set_order_zero(s: ints, idx: int) -> ints =
  ints_set(s, 96 + idx, 0);

fn mut_set_pan_15(s: ints, idx: int) -> ints =
  ints_set(s, 64 + idx, 15);

fn mut_set_pat_seq(s: ints, idx: int) -> ints =
  set_le16(s, 352 + idx * 2, 608 + idx * 8);

fn test_0_valid_basic(s: ints) -> ints =
  let sb = init_valid_ptm(s, 1024, 4, 8, 4, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 0, 1);

fn test_1_valid_min_608_zero_pat(s: ints) -> ints =
  let sb =
    let s1 = init_valid_ptm(s, 608, 1, 1, 1, 1) in
    let s2 = set_le16(s1, 352, 0) in
    let s3 = set_le16(s2, 354, 0) in
    let s4 = set_le16(s3, 356, 0) in
    set_le16(s4, 358, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 1, 1);

fn test_2_reject_len_607(s: ints) -> ints =
  let sb = init_valid_ptm(s, 607, 4, 8, 4, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 2, 0);

fn test_3_reject_len_0(s: ints) -> ints =
  let sb = init_valid_ptm(s, 0, 4, 8, 4, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 3, 0);

fn test_4_reject_len_48(s: ints) -> ints =
  let sb = init_valid_ptm(s, 48, 4, 8, 4, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 4, 0);

fn test_5_reject_eof_1b(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 28, 27) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 5, 0);

fn test_6_reject_eof_00(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 28, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 6, 0);

fn test_7_reject_ver_0202(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 29, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 7, 0);

fn test_8_reject_ver_0103(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 30, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 8, 0);

fn test_9_reject_res31_nonzero(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 31, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 9, 0);

fn test_10_reject_magic_b0(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 44, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 10, 0);

fn test_11_reject_magic_b1(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 45, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 11, 0);

fn test_12_reject_magic_b2(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 46, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 12, 0);

fn test_13_reject_magic_b3(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 47, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 13, 0);

fn test_14_reject_magic_lower(s: ints) -> ints =
  let sb =
    let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in
    let s2 = ints_set(s1, 44, 112) in
    let s3 = ints_set(s2, 45, 116) in
    let s4 = ints_set(s3, 46, 109) in
    ints_set(s4, 47, 102)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 14, 0);

fn test_15_reject_songlen_0(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 32, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 15, 0);

fn test_16_reject_songlen_257(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 32, 257) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 16, 0);

fn test_17_valid_songlen_256(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 256, 8, 4, 8) in iterate(mut_set_order_zero, 256, s1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 17, 1);

fn test_18_reject_nsamples_0(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 34, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 18, 0);

fn test_19_reject_nsamples_256(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 34, 256) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 19, 0);

fn test_20_valid_nsamples_255(s: ints) -> ints =
  let sb = init_valid_ptm(s, 1024, 4, 255, 4, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 20, 1);

fn test_21_reject_npat_0(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 36, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 21, 0);

fn test_22_reject_npat_129(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 36, 129) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 22, 0);

fn test_23_valid_npat_128(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 2048, 4, 8, 128, 8) in iterate(mut_set_pat_seq, 128, s1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 23, 1);

fn test_24_reject_nch_0(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 38, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 24, 0);

fn test_25_reject_nch_33(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 38, 33) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 25, 0);

fn test_26_valid_nch_32_pan15(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 32) in iterate(mut_set_pan_15, 32, s1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 26, 1);

fn test_27_reject_flags_1(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 40, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 27, 0);

fn test_28_reject_res42_1(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 42, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 28, 0);

fn test_29_reject_order_eq_npat(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 98, 4) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 29, 0);

fn test_30_reject_order_254(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 99, 254) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 30, 0);

fn test_31_valid_order_255_end(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 99, 255) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 31, 1);

fn test_32_valid_inactive_order_200(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 100, 200) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 32, 1);

fn test_33_reject_pat_off_below_608(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 354, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 33, 0);

fn test_34_reject_pat_off_eq_len(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 354, 1024) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 34, 0);

fn test_35_reject_pat_off_gt_len(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 354, 2048) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 35, 0);

fn test_36_valid_pat_off_last_byte(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 354, 1023) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 36, 1);

fn test_37_valid_pat_off_zero(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 356, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 37, 1);

fn test_38_reject_inactive_pat_oob(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in set_le16(s1, 352 + 10 * 2, 4096) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 38, 0);

fn test_39_reject_pan_16_active(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 64 + 7, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 39, 0);

fn test_40_reject_pan_255_active(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 64, 255) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 40, 0);

fn test_41_valid_pan_16_inactive(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 64 + 8, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 41, 1);

fn test_42_reject_title_ctrl(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 5, 7) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 42, 0);

fn test_43_reject_title_high(s: ints) -> ints =
  let sb = let s1 = init_valid_ptm(s, 1024, 4, 8, 4, 8) in ints_set(s1, 5, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_ptm(sb, bl) in
  mark_case(sv, 43, 0);

fn run_suite(s: ints) -> ints =
  let s1 = test_0_valid_basic(s) in
  let s2 = test_1_valid_min_608_zero_pat(s1) in
  let s3 = test_2_reject_len_607(s2) in
  let s4 = test_3_reject_len_0(s3) in
  let s5 = test_4_reject_len_48(s4) in
  let s6 = test_5_reject_eof_1b(s5) in
  let s7 = test_6_reject_eof_00(s6) in
  let s8 = test_7_reject_ver_0202(s7) in
  let s9 = test_8_reject_ver_0103(s8) in
  let s10 = test_9_reject_res31_nonzero(s9) in
  let s11 = test_10_reject_magic_b0(s10) in
  let s12 = test_11_reject_magic_b1(s11) in
  let s13 = test_12_reject_magic_b2(s12) in
  let s14 = test_13_reject_magic_b3(s13) in
  let s15 = test_14_reject_magic_lower(s14) in
  let s16 = test_15_reject_songlen_0(s15) in
  let s17 = test_16_reject_songlen_257(s16) in
  let s18 = test_17_valid_songlen_256(s17) in
  let s19 = test_18_reject_nsamples_0(s18) in
  let s20 = test_19_reject_nsamples_256(s19) in
  let s21 = test_20_valid_nsamples_255(s20) in
  let s22 = test_21_reject_npat_0(s21) in
  let s23 = test_22_reject_npat_129(s22) in
  let s24 = test_23_valid_npat_128(s23) in
  let s25 = test_24_reject_nch_0(s24) in
  let s26 = test_25_reject_nch_33(s25) in
  let s27 = test_26_valid_nch_32_pan15(s26) in
  let s28 = test_27_reject_flags_1(s27) in
  let s29 = test_28_reject_res42_1(s28) in
  let s30 = test_29_reject_order_eq_npat(s29) in
  let s31 = test_30_reject_order_254(s30) in
  let s32 = test_31_valid_order_255_end(s31) in
  let s33 = test_32_valid_inactive_order_200(s32) in
  let s34 = test_33_reject_pat_off_below_608(s33) in
  let s35 = test_34_reject_pat_off_eq_len(s34) in
  let s36 = test_35_reject_pat_off_gt_len(s35) in
  let s37 = test_36_valid_pat_off_last_byte(s36) in
  let s38 = test_37_valid_pat_off_zero(s37) in
  let s39 = test_38_reject_inactive_pat_oob(s38) in
  let s40 = test_39_reject_pan_16_active(s39) in
  let s41 = test_40_reject_pan_255_active(s40) in
  let s42 = test_41_valid_pan_16_inactive(s41) in
  let s43 = test_42_reject_title_ctrl(s42) in
  let s44 = test_43_reject_title_high(s43) in
  let sz0 = ints_set(s44, 7995, 0) in
  let sz1 = iterate(sum_pass_step, 44, sz0) in
  let pc = ints_get(sz1, 7995, 0) in
  let tc = 44 in
  let overall = (pc == tc) ? 1 : 0 in
  let r0 = ints_set(sz1, 7936, 1347702068) in
  let r1 = ints_set(r0, 7937, overall) in
  let r2 = ints_set(r1, 7938, pc) in
  let r3 = ints_set(r2, 7939, tc) in
  let r4 = ints_set(r3, 7940, overall) in
  let r5 = ints_set(r4, 7941, overall) in
  let r6 = ints_set(r5, 7942, overall) in
  ints_set(r6, 7943, 1);

fn main(s: ints) -> ints = run_suite(s);
