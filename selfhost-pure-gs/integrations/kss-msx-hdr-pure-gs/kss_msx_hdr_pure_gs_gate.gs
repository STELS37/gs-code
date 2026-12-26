// kss_msx_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc MSX .kss (KSCC & KSSX) header verifier.
// Task: kss-msx-hdr-pure-gs (BL-051)

// --- Memory layout in s:ints (8192 words) ---
// 0..255: byte buffer (one byte 0..255 per word)
// 7936..7943: [magic, overall_ok, pc, tc, kscc_ok, kssx_ok, sec_ok, reserved=1]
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

fn set_le32_small(s: ints, off: int, val: int) -> ints =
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

fn init_kscc(s: ints, buf_len: int, load: int, dsz: int, init_a: int, play_a: int) -> ints =
  let s1 = iterate(clear_byte, 64, s) in
  let s2 = ints_set(s1, 0, 75) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 67) in
  let s5 = ints_set(s4, 3, 67) in
  let s6 = set_le16(s5, 4, load) in
  let s7 = set_le16(s6, 6, dsz) in
  let s8 = set_le16(s7, 8, init_a) in
  let s9 = set_le16(s8, 10, play_a) in
  let s10 = ints_set(s9, 12, 0) in
  let s11 = ints_set(s10, 13, 0) in
  let s12 = ints_set(s11, 14, 0) in
  let s13 = ints_set(s12, 15, 0) in
  ints_set(s13, 7990, buf_len);

fn init_kssx(s: ints, buf_len: int, load: int, dsz: int, init_a: int, play_a: int, ext_sz: int) -> ints =
  let s1 = iterate(clear_byte, 64, s) in
  let s2 = ints_set(s1, 0, 75) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 83) in
  let s5 = ints_set(s4, 3, 88) in
  let s6 = set_le16(s5, 4, load) in
  let s7 = set_le16(s6, 6, dsz) in
  let s8 = set_le16(s7, 8, init_a) in
  let s9 = set_le16(s8, 10, play_a) in
  let s10 = ints_set(s9, 12, 0) in
  let s11 = ints_set(s10, 13, 0) in
  let s12 = ints_set(s11, 14, ext_sz) in
  let s13 = ints_set(s12, 15, 1) in
  let s14 = set_le32_small(s13, 16, dsz) in
  let s15 = set_le16(s14, 24, 0) in
  let s16 = set_le16(s15, 26, 7) in
  let s17 = ints_set(s16, 28, 8) in
  let s18 = ints_set(s17, 29, 8) in
  let s19 = ints_set(s18, 30, 8) in
  let s20 = ints_set(s19, 31, 8) in
  ints_set(s20, 7990, buf_len);

fn check_magic_kind(s: ints) -> int =
  let m0 = ints_get(s, 0, 0) in
  let m1 = ints_get(s, 1, 0) in
  let m2 = ints_get(s, 2, 0) in
  let m3 = ints_get(s, 3, 0) in
  let is_cc = (m0 == 75 ? (m1 == 83 ? (m2 == 67 ? (m3 == 67 ? 1 : 0) : 0) : 0) : 0) in
  let is_sx = (m0 == 75 ? (m1 == 83 ? (m2 == 83 ? (m3 == 88 ? 1 : 0) : 0) : 0) : 0) in
  is_cc == 1 ? 1 : (is_sx == 1 ? 2 : 0);

fn check_kss_ext(s: ints, buf_len: int, kind: int, ext_sz: int) -> int =
  let ds_lo = le16(s, 16) in
  let ds_hi = le32_hi16(s, 16) in
  let r0 = ints_get(s, 20, 0) in
  let r1 = ints_get(s, 21, 0) in
  let r2 = ints_get(s, 22, 0) in
  let r3 = ints_get(s, 23, 0) in
  let t_start = le16(s, 24) in
  let t_end = le16(s, 26) in
  let v0 = ints_get(s, 28, 0) in
  let v1 = ints_get(s, 29, 0) in
  let v2 = ints_get(s, 30, 0) in
  let v3 = ints_get(s, 31, 0) in
  let ok_ds = (ds_hi == 0 ? (ds_lo > 0 ? (buf_len >= 32 + ds_lo ? 1 : 0) : 0) : 0) in
  let ok_res = (r0 + r1 + r2 + r3) == 0 ? 1 : 0 in
  let ok_trk = (t_start <= 255 ? (t_end <= 255 ? (t_end >= t_start ? 1 : 0) : 0) : 0) in
  let ok_vol = ((v0 <= 15 ? 1 : 0) + (v1 <= 15 ? 1 : 0) + (v2 <= 15 ? 1 : 0) + (v3 <= 15 ? 1 : 0)) == 4 ? 1 : 0 in
  let ext_ok = (ok_ds + ok_res + ok_trk + ok_vol) == 4 ? 1 : 0 in
  (kind == 2 ? (ext_sz == 16 ? ext_ok : (ext_sz == 0 ? 1 : 0)) : (ext_sz == 0 ? 1 : 0));

fn validate_kss(s: ints, buf_len: int) -> ints =
  let kind = check_magic_kind(s) in
  let load = le16(s, 4) in
  let dsz = le16(s, 6) in
  let init_a = le16(s, 8) in
  let play_a = le16(s, 10) in
  let bank_mode = ints_get(s, 13, 0) in
  let ext_sz = ints_get(s, 14, 0) in
  let dev_flags = ints_get(s, 15, 0) in
  let hdr_len = 16 + ext_sz in
  let bank_cnt = bank_mode % 128 in
  let ok_kind = kind > 0 ? 1 : 0 in
  let ok_len = buf_len >= 16 ? (buf_len >= hdr_len ? 1 : 0) : 0 in
  let ok_ext_sz = (kind == 1 ? (ext_sz == 0 ? 1 : 0) : (ext_sz == 0 || ext_sz == 16 ? 1 : 0)) in
  let ok_dsz = (dsz > 0 ? (load + dsz <= 65536 ? 1 : 0) : 0) in
  let ok_payload = (buf_len >= hdr_len + dsz ? 1 : 0) in
  let ok_init = (init_a >= load ? (init_a < load + dsz ? 1 : 0) : 0) in
  let ok_play = (play_a == 0 ? 1 : (play_a >= load ? (play_a < load + dsz ? 1 : 0) : 0)) in
  let ok_dev = (dev_flags < 128 ? 1 : 0) in
  let ok_bank = (bank_cnt <= 127 ? 1 : 0) in
  let ok_ext = check_kss_ext(s, buf_len, kind, ext_sz) in
  let total = ok_kind + ok_len + ok_ext_sz + ok_dsz + ok_payload + ok_init + ok_play + ok_dev + ok_bank + ok_ext in
  ints_set(s, 7991, total == 10 ? 1 : 0);

fn mark_case(s: ints, test_id: int, expected: int) -> ints =
  let got = ints_get(s, 7991, 0) in
  let pass = (got == expected) ? 1 : 0 in
  ints_set(s, 7944 + test_id, pass);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7995, 0) in
  let fl = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7995, acc + fl);

fn test_0_kscc_valid_basic(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 256, 32768, 32800) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 0, 1);

fn test_1_kscc_valid_play_zero(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 256, 32768, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 1, 1);

fn test_2_kscc_valid_exact_len(s: ints) -> ints =
  let sb = init_kscc(s, 272, 32768, 256, 32768, 32768) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 2, 1);

fn test_3_kscc_valid_dev_fm(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 15, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 3, 1);

fn test_4_kscc_valid_dev_sn_scc(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 15, 10) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 4, 1);

fn test_5_kscc_valid_dev_127(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 15, 127) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 5, 1);

fn test_6_kscc_valid_bank_8k(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 13, 130) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 6, 1);

fn test_7_kscc_valid_addr_top(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 65280, 256, 65280, 65535) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 7, 1);

fn test_8_kscc_reject_len_15(s: ints) -> ints =
  let sb = init_kscc(s, 15, 32768, 256, 32768, 32800) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 8, 0);

fn test_9_kscc_reject_len_0(s: ints) -> ints =
  let sb = init_kscc(s, 0, 32768, 256, 32768, 32800) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 9, 0);

fn test_10_kscc_reject_trunc_payload(s: ints) -> ints =
  let sb = init_kscc(s, 271, 32768, 256, 32768, 32800) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 10, 0);

fn test_11_kscc_reject_ext_nonzero(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 14, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 11, 0);

fn test_12_kscc_reject_magic_b0(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 0, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 12, 0);

fn test_13_kscc_reject_magic_b1(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 1, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 13, 0);

fn test_14_kscc_reject_magic_b2(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 2, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 14, 0);

fn test_15_kscc_reject_magic_b3(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 3, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 15, 0);

fn test_16_kscc_reject_magic_mixed(s: ints) -> ints =
  let sb =
    let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in
    ints_set(s1, 2, 83)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 16, 0);

fn test_17_kscc_reject_dsz_0(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 0, 32768, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 17, 0);

fn test_18_kscc_reject_addr_wrap(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 65280, 257, 65280, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 18, 0);

fn test_19_kscc_reject_init_below(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 256, 32767, 32800) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 19, 0);

fn test_20_kscc_reject_init_eq_end(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 256, 33024, 32800) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 20, 0);

fn test_21_kscc_reject_play_below(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 256, 32768, 32767) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 21, 0);

fn test_22_kscc_reject_play_eq_end(s: ints) -> ints =
  let sb = init_kscc(s, 1024, 32768, 256, 32768, 33024) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 22, 0);

fn test_23_kscc_reject_dev_bit7(s: ints) -> ints =
  let sb = let s1 = init_kscc(s, 1024, 32768, 256, 32768, 32800) in ints_set(s1, 15, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 23, 0);

fn test_24_kssx_valid_ext16(s: ints) -> ints =
  let sb = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 24, 1);

fn test_25_kssx_valid_ext0(s: ints) -> ints =
  let sb = init_kssx(s, 1024, 32768, 256, 32768, 32800, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 25, 1);

fn test_26_kssx_valid_exact_len(s: ints) -> ints =
  let sb = init_kssx(s, 288, 32768, 256, 32768, 32800, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 26, 1);

fn test_27_kssx_valid_vol_0(s: ints) -> ints =
  let sb =
    let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in
    let s2 = ints_set(s1, 28, 0) in
    let s3 = ints_set(s2, 29, 0) in
    let s4 = ints_set(s3, 30, 0) in
    ints_set(s4, 31, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 27, 1);

fn test_28_kssx_valid_vol_15(s: ints) -> ints =
  let sb =
    let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in
    let s2 = ints_set(s1, 28, 15) in
    let s3 = ints_set(s2, 29, 15) in
    let s4 = ints_set(s3, 30, 15) in
    ints_set(s4, 31, 15)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 28, 1);

fn test_29_kssx_valid_single_track(s: ints) -> ints =
  let sb =
    let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in
    let s2 = set_le16(s1, 24, 5) in
    set_le16(s2, 26, 5)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 29, 1);

fn test_30_kssx_valid_tracks_0_255(s: ints) -> ints =
  let sb =
    let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in
    set_le16(s1, 26, 255)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 30, 1);

fn test_31_kssx_reject_ext_sz_8(s: ints) -> ints =
  let sb = init_kssx(s, 1024, 32768, 256, 32768, 32800, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 31, 0);

fn test_32_kssx_reject_ext_sz_32(s: ints) -> ints =
  let sb = init_kssx(s, 1024, 32768, 256, 32768, 32800, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 32, 0);

fn test_33_kssx_reject_trunc_hdr(s: ints) -> ints =
  let sb = init_kssx(s, 31, 32768, 256, 32768, 32800, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 33, 0);

fn test_34_kssx_reject_trunc_payload(s: ints) -> ints =
  let sb = init_kssx(s, 287, 32768, 256, 32768, 32800, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 34, 0);

fn test_35_kssx_reject_ds32_hi(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in ints_set(s1, 18, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 35, 0);

fn test_36_kssx_reject_ds32_zero(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in set_le32_small(s1, 16, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 36, 0);

fn test_37_kssx_reject_res20(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in ints_set(s1, 20, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 37, 0);

fn test_38_kssx_reject_res23(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in ints_set(s1, 23, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 38, 0);

fn test_39_kssx_reject_trk_inverted(s: ints) -> ints =
  let sb =
    let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in
    let s2 = set_le16(s1, 24, 10) in
    set_le16(s2, 26, 9)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 39, 0);

fn test_40_kssx_reject_trk_256(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in set_le16(s1, 26, 256) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 40, 0);

fn test_41_kssx_reject_psg_vol_16(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in ints_set(s1, 28, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 41, 0);

fn test_42_kssx_reject_scc_vol_16(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in ints_set(s1, 29, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 42, 0);

fn test_43_kssx_reject_opl_vol_16(s: ints) -> ints =
  let sb = let s1 = init_kssx(s, 1024, 32768, 256, 32768, 32800, 16) in ints_set(s1, 31, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_kss(sb, bl) in
  mark_case(sv, 43, 0);

fn run_suite(s: ints) -> ints =
  let s1 = test_0_kscc_valid_basic(s) in
  let s2 = test_1_kscc_valid_play_zero(s1) in
  let s3 = test_2_kscc_valid_exact_len(s2) in
  let s4 = test_3_kscc_valid_dev_fm(s3) in
  let s5 = test_4_kscc_valid_dev_sn_scc(s4) in
  let s6 = test_5_kscc_valid_dev_127(s5) in
  let s7 = test_6_kscc_valid_bank_8k(s6) in
  let s8 = test_7_kscc_valid_addr_top(s7) in
  let s9 = test_8_kscc_reject_len_15(s8) in
  let s10 = test_9_kscc_reject_len_0(s9) in
  let s11 = test_10_kscc_reject_trunc_payload(s10) in
  let s12 = test_11_kscc_reject_ext_nonzero(s11) in
  let s13 = test_12_kscc_reject_magic_b0(s12) in
  let s14 = test_13_kscc_reject_magic_b1(s13) in
  let s15 = test_14_kscc_reject_magic_b2(s14) in
  let s16 = test_15_kscc_reject_magic_b3(s15) in
  let s17 = test_16_kscc_reject_magic_mixed(s16) in
  let s18 = test_17_kscc_reject_dsz_0(s17) in
  let s19 = test_18_kscc_reject_addr_wrap(s18) in
  let s20 = test_19_kscc_reject_init_below(s19) in
  let s21 = test_20_kscc_reject_init_eq_end(s20) in
  let s22 = test_21_kscc_reject_play_below(s21) in
  let s23 = test_22_kscc_reject_play_eq_end(s22) in
  let s24 = test_23_kscc_reject_dev_bit7(s23) in
  let s25 = test_24_kssx_valid_ext16(s24) in
  let s26 = test_25_kssx_valid_ext0(s25) in
  let s27 = test_26_kssx_valid_exact_len(s26) in
  let s28 = test_27_kssx_valid_vol_0(s27) in
  let s29 = test_28_kssx_valid_vol_15(s28) in
  let s30 = test_29_kssx_valid_single_track(s29) in
  let s31 = test_30_kssx_valid_tracks_0_255(s30) in
  let s32 = test_31_kssx_reject_ext_sz_8(s31) in
  let s33 = test_32_kssx_reject_ext_sz_32(s32) in
  let s34 = test_33_kssx_reject_trunc_hdr(s33) in
  let s35 = test_34_kssx_reject_trunc_payload(s34) in
  let s36 = test_35_kssx_reject_ds32_hi(s35) in
  let s37 = test_36_kssx_reject_ds32_zero(s36) in
  let s38 = test_37_kssx_reject_res20(s37) in
  let s39 = test_38_kssx_reject_res23(s38) in
  let s40 = test_39_kssx_reject_trk_inverted(s39) in
  let s41 = test_40_kssx_reject_trk_256(s40) in
  let s42 = test_41_kssx_reject_psg_vol_16(s41) in
  let s43 = test_42_kssx_reject_scc_vol_16(s42) in
  let s44 = test_43_kssx_reject_opl_vol_16(s43) in
  let sz0 = ints_set(s44, 7995, 0) in
  let sz1 = iterate(sum_pass_step, 44, sz0) in
  let pc = ints_get(sz1, 7995, 0) in
  let tc = 44 in
  let overall = (pc == tc) ? 1 : 0 in
  let r0 = ints_set(sz1, 7936, 1263751988) in
  let r1 = ints_set(r0, 7937, overall) in
  let r2 = ints_set(r1, 7938, pc) in
  let r3 = ints_set(r2, 7939, tc) in
  let r4 = ints_set(r3, 7940, overall) in
  let r5 = ints_set(r4, 7941, overall) in
  let r6 = ints_set(r5, 7942, overall) in
  ints_set(r6, 7943, 1);

fn main(s: ints) -> ints = run_suite(s);
