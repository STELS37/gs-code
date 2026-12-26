// dmg_udif_trailer_pure_gs_gate.gs
// Pure-GS zero-libc Apple macOS .dmg UDIF 512-byte 'koly' trailer validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn put_be32(s: ints, off: int, v: int) -> ints =
  let b3 = v % 256 in
  let v1 = v / 256 in
  let b2 = v1 % 256 in
  let v2 = v1 / 256 in
  let b1 = v2 % 256 in
  let b0 = (v2 / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_be32_raw(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_be64(s: ints, off: int, lo: int) -> ints =
  let s1 = put_be32(s, off, 0) in
  put_be32(s1, off + 4, lo);

fn zero_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

// Canonical valid 512-byte UDIF koly trailer for a 16384-byte dmg file:
// data fork: [0, 8192), rsrc fork: [8192, 8192) (empty), xml: [8192, 4096)
fn init_valid_dmg(s: ints) -> ints =
  let s0 = iterate(zero_step, 520, s) in
  // Magic 'koly' (0..3)
  let s1 = ints_set(s0, 0, 107) in
  let s2 = ints_set(s1, 1, 111) in
  let s3 = ints_set(s2, 2, 108) in
  let s4 = ints_set(s3, 3, 121) in
  // version (4..7) = 4
  let s5 = put_be32(s4, 4, 4) in
  // header_size (8..11) = 512
  let s6 = put_be32(s5, 8, 512) in
  // flags (12..15) = 1
  let s7 = put_be32(s6, 12, 1) in
  // data_fork_offset (24..31) = 0, data_fork_length (32..39) = 8192
  let s8 = put_be64(s7, 24, 0) in
  let s9 = put_be64(s8, 32, 8192) in
  // rsrc_fork_offset (40..47) = 0, rsrc_fork_length (48..55) = 0
  let s10 = put_be64(s9, 40, 0) in
  let s11 = put_be64(s10, 48, 0) in
  // segment_number (56..59) = 1, segment_count (60..63) = 1
  let s12 = put_be32(s11, 56, 1) in
  let s13 = put_be32(s12, 60, 1) in
  // xml_offset (216..223) = 8192, xml_length (224..231) = 4096
  let s14 = put_be64(s13, 216, 8192) in
  let s15 = put_be64(s14, 224, 4096) in
  // sector_count (492..499) = 16
  put_be64(s15, 492, 16);

fn validate_dmg(s: ints, tid: int, buf_len: int, file_size: int, exp: int) -> ints =
  let ok_len = (buf_len >= 512) ? 1 : 0 in
  let ok_m0 = (ints_get(s, 0, 0) == 107) ? 1 : 0 in
  let ok_m1 = (ints_get(s, 1, 0) == 111) ? 1 : 0 in
  let ok_m2 = (ints_get(s, 2, 0) == 108) ? 1 : 0 in
  let ok_m3 = (ints_get(s, 3, 0) == 121) ? 1 : 0 in
  // version == 4 (BE32 at 4)
  let v0 = ints_get(s, 4, 0) in
  let v1 = ints_get(s, 5, 0) in
  let v2 = ints_get(s, 6, 0) in
  let v3 = ints_get(s, 7, 0) in
  let ok_ver = (((v0 == 0 ? 1 : 0) + (v1 == 0 ? 1 : 0) + (v2 == 0 ? 1 : 0) + (v3 == 4 ? 1 : 0)) == 4) ? 1 : 0 in
  // header_size == 512 (BE32 at 8: 0,0,2,0)
  let h0 = ints_get(s, 8, 0) in
  let h1 = ints_get(s, 9, 0) in
  let h2 = ints_get(s, 10, 0) in
  let h3 = ints_get(s, 11, 0) in
  let ok_hsz = (((h0 == 0 ? 1 : 0) + (h1 == 0 ? 1 : 0) + (h2 == 2 ? 1 : 0) + (h3 == 0 ? 1 : 0)) == 4) ? 1 : 0 in
  // segment_number (56..59)
  let sn0 = ints_get(s, 56, 0) in
  let sn1 = ints_get(s, 57, 0) in
  let sn2 = ints_get(s, 58, 0) in
  let sn3 = ints_get(s, 59, 0) in
  let sn_hi = (sn0 >= 128) ? 1 : 0 in
  let sn0m = (sn0 >= 128) ? (sn0 - 128) : sn0 in
  let sn_lo = sn0m * 16777216 + sn1 * 65536 + sn2 * 256 + sn3 in
  // segment_count (60..63)
  let sc0 = ints_get(s, 60, 0) in
  let sc1 = ints_get(s, 61, 0) in
  let sc2 = ints_get(s, 62, 0) in
  let sc3 = ints_get(s, 63, 0) in
  let sc_hi = (sc0 >= 128) ? 1 : 0 in
  let sc0m = (sc0 >= 128) ? (sc0 - 128) : sc0 in
  let sc_lo = sc0m * 16777216 + sc1 * 65536 + sc2 * 256 + sc3 in
  let ok_seg = (((sn_hi == 0 ? 1 : 0) + (sc_hi == 0 ? 1 : 0) + (sn_lo >= 1 ? 1 : 0) + (sc_lo >= sn_lo ? 1 : 0)) == 4) ? 1 : 0 in
  // data_fork_offset (24..31), length (32..39)
  let do_u = ints_get(s, 24, 0) + ints_get(s, 25, 0) + ints_get(s, 26, 0) + ints_get(s, 27, 0) in
  let do0 = ints_get(s, 28, 0) in
  let do_hi = (do0 >= 128) ? 1 : 0 in
  let do_lo = (do_hi == 1 ? (do0 - 128) : do0) * 16777216 + ints_get(s, 29, 0) * 65536 + ints_get(s, 30, 0) * 256 + ints_get(s, 31, 0) in
  let dl_u = ints_get(s, 32, 0) + ints_get(s, 33, 0) + ints_get(s, 34, 0) + ints_get(s, 35, 0) in
  let dl0 = ints_get(s, 36, 0) in
  let dl_hi = (dl0 >= 128) ? 1 : 0 in
  let dl_lo = (dl_hi == 1 ? (dl0 - 128) : dl0) * 16777216 + ints_get(s, 37, 0) * 65536 + ints_get(s, 38, 0) * 256 + ints_get(s, 39, 0) in
  // rsrc_fork_offset (40..47), length (48..55)
  let ro_u = ints_get(s, 40, 0) + ints_get(s, 41, 0) + ints_get(s, 42, 0) + ints_get(s, 43, 0) in
  let ro0 = ints_get(s, 44, 0) in
  let ro_hi = (ro0 >= 128) ? 1 : 0 in
  let ro_lo = (ro_hi == 1 ? (ro0 - 128) : ro0) * 16777216 + ints_get(s, 45, 0) * 65536 + ints_get(s, 46, 0) * 256 + ints_get(s, 47, 0) in
  let rl_u = ints_get(s, 48, 0) + ints_get(s, 49, 0) + ints_get(s, 50, 0) + ints_get(s, 51, 0) in
  let rl0 = ints_get(s, 52, 0) in
  let rl_hi = (rl0 >= 128) ? 1 : 0 in
  let rl_lo = (rl_hi == 1 ? (rl0 - 128) : rl0) * 16777216 + ints_get(s, 53, 0) * 65536 + ints_get(s, 54, 0) * 256 + ints_get(s, 55, 0) in
  // xml_offset (216..223), length (224..231)
  let xo_u = ints_get(s, 216, 0) + ints_get(s, 217, 0) + ints_get(s, 218, 0) + ints_get(s, 219, 0) in
  let xo0 = ints_get(s, 220, 0) in
  let xo_hi = (xo0 >= 128) ? 1 : 0 in
  let xo_lo = (xo_hi == 1 ? (xo0 - 128) : xo0) * 16777216 + ints_get(s, 221, 0) * 65536 + ints_get(s, 222, 0) * 256 + ints_get(s, 223, 0) in
  let xl_u = ints_get(s, 224, 0) + ints_get(s, 225, 0) + ints_get(s, 226, 0) + ints_get(s, 227, 0) in
  let xl0 = ints_get(s, 228, 0) in
  let xl_hi = (xl0 >= 128) ? 1 : 0 in
  let xl_lo = (xl_hi == 1 ? (xl0 - 128) : xl0) * 16777216 + ints_get(s, 229, 0) * 65536 + ints_get(s, 230, 0) * 256 + ints_get(s, 231, 0) in
  // sector_count (492..499)
  let sec_u = ints_get(s, 492, 0) + ints_get(s, 493, 0) + ints_get(s, 494, 0) + ints_get(s, 495, 0) in
  let sec0 = ints_get(s, 496, 0) in
  let sec_hi = (sec0 >= 128) ? 1 : 0 in
  let sec_lo = (sec_hi == 1 ? (sec0 - 128) : sec0) * 16777216 + ints_get(s, 497, 0) * 65536 + ints_get(s, 498, 0) * 256 + ints_get(s, 499, 0) in
  let ok_u32 = ((do_u + dl_u + ro_u + rl_u + xo_u + xl_u + sec_u) == 0) ? 1 : 0 in
  let ok_hi = ((do_hi + dl_hi + ro_hi + rl_hi + xo_hi + xl_hi + sec_hi) == 0) ? 1 : 0 in
  let ok_sec = (sec_lo >= 1) ? 1 : 0 in
  let ok_df = (dl_lo == 0) ? 1 : ((dl_lo <= file_size) ? ((do_lo <= (file_size - dl_lo)) ? 1 : 0) : 0) in
  let ok_rf = (rl_lo == 0) ? 1 : ((rl_lo <= file_size) ? ((ro_lo <= (file_size - rl_lo)) ? 1 : 0) : 0) in
  let ok_xf = (xl_lo == 0) ? 1 : ((xl_lo <= file_size) ? ((xo_lo <= (file_size - xl_lo)) ? 1 : 0) : 0) in
  let d_end = (ok_df == 1) ? (do_lo + dl_lo) : 0 in
  let r_end = (ok_rf == 1) ? (ro_lo + rl_lo) : 0 in
  let x_end = (ok_xf == 1) ? (xo_lo + xl_lo) : 0 in
  let dr_act = ((dl_lo > 0 ? 1 : 0) + (rl_lo > 0 ? 1 : 0)) == 2 ? 1 : 0 in
  let dx_act = ((dl_lo > 0 ? 1 : 0) + (xl_lo > 0 ? 1 : 0)) == 2 ? 1 : 0 in
  let rx_act = ((rl_lo > 0 ? 1 : 0) + (xl_lo > 0 ? 1 : 0)) == 2 ? 1 : 0 in
  let ok_dr = (dr_act == 0) ? 1 : (((d_end <= ro_lo ? 1 : 0) + (r_end <= do_lo ? 1 : 0)) >= 1 ? 1 : 0) in
  let ok_dx = (dx_act == 0) ? 1 : (((d_end <= xo_lo ? 1 : 0) + (x_end <= do_lo ? 1 : 0)) >= 1 ? 1 : 0) in
  let ok_rx = (rx_act == 0) ? 1 : (((r_end <= xo_lo ? 1 : 0) + (x_end <= ro_lo ? 1 : 0)) >= 1 ? 1 : 0) in
  let ok_a = ok_len + ok_m0 + ok_m1 + ok_m2 + ok_m3 + ok_ver + ok_hsz + ok_seg in
  let ok_b = ok_u32 + ok_hi + ok_sec + ok_df + ok_rf + ok_xf in
  let ok_c = ok_dr + ok_dx + ok_rx in
  let got = ((ok_a + ok_b + ok_c) == 17) ? 1 : 0 in
  ints_set(s, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  validate_dmg(s0, 0, 512, 16384, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  validate_dmg(s0, 1, 1024, 16384, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 56, 2) in
  let s2 = put_be32(s1, 60, 4) in
  validate_dmg(s2, 2, 512, 16384, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 56, 5) in
  let s2 = put_be32(s1, 60, 5) in
  validate_dmg(s2, 3, 512, 16384, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 40, 12288) in
  let s2 = put_be64(s1, 48, 2048) in
  validate_dmg(s2, 4, 512, 16384, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 32, 0) in
  let s2 = put_be64(s1, 224, 0) in
  validate_dmg(s2, 5, 512, 16384, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 24, 8192) in
  let s2 = put_be64(s1, 32, 4096) in
  let s3 = put_be64(s2, 216, 0) in
  let s4 = put_be64(s3, 224, 4096) in
  validate_dmg(s4, 6, 512, 16384, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 24, 0) in
  let s2 = put_be64(s1, 32, 16384) in
  let s3 = put_be64(s2, 224, 0) in
  validate_dmg(s3, 7, 512, 16384, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 492, 1) in
  validate_dmg(s1, 8, 512, 16384, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 492, 1000000) in
  validate_dmg(s1, 9, 512, 16384, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 12, 0) in
  validate_dmg(s1, 10, 512, 16384, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32_raw(s0, 12, 255, 255, 255, 255) in
  validate_dmg(s1, 11, 512, 16384, 1);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 32, 512) in
  let s2 = put_be64(s1, 224, 0) in
  validate_dmg(s2, 12, 512, 512, 1);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  validate_dmg(s0, 13, 0, 16384, 0);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  validate_dmg(s0, 14, 4, 16384, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  validate_dmg(s0, 15, 256, 16384, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  validate_dmg(s0, 16, 511, 16384, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = ints_set(s0, 0, 75) in
  validate_dmg(s1, 17, 512, 16384, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = ints_set(s0, 1, 112) in
  validate_dmg(s1, 18, 512, 16384, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = ints_set(s0, 2, 109) in
  validate_dmg(s1, 19, 512, 16384, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = ints_set(s0, 3, 122) in
  validate_dmg(s1, 20, 512, 16384, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = ints_set(s0, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  validate_dmg(s4, 21, 512, 16384, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 4, 0) in
  validate_dmg(s1, 22, 512, 16384, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 4, 3) in
  validate_dmg(s1, 23, 512, 16384, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 4, 5) in
  validate_dmg(s1, 24, 512, 16384, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 8, 511) in
  validate_dmg(s1, 25, 512, 16384, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 8, 1024) in
  validate_dmg(s1, 26, 512, 16384, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 56, 0) in
  validate_dmg(s1, 27, 512, 16384, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 56, 3) in
  let s2 = put_be32(s1, 60, 2) in
  validate_dmg(s2, 28, 512, 16384, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 60, 0) in
  validate_dmg(s1, 29, 512, 16384, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32_raw(s0, 56, 128, 0, 0, 1) in
  validate_dmg(s1, 30, 512, 16384, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 24, 1) in
  validate_dmg(s1, 31, 512, 16384, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32(s0, 224, 1) in
  validate_dmg(s1, 32, 512, 16384, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32_raw(s0, 28, 128, 0, 0, 0) in
  validate_dmg(s1, 33, 512, 16384, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32_raw(s0, 228, 128, 0, 0, 0) in
  validate_dmg(s1, 34, 512, 16384, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 492, 0) in
  validate_dmg(s1, 35, 512, 16384, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be32_raw(s0, 496, 128, 0, 0, 1) in
  validate_dmg(s1, 36, 512, 16384, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 32, 16385) in
  validate_dmg(s1, 37, 512, 16384, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 24, 10000) in
  let s2 = put_be64(s1, 32, 8192) in
  validate_dmg(s2, 38, 512, 16384, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 216, 14000) in
  let s2 = put_be64(s1, 224, 4096) in
  validate_dmg(s2, 39, 512, 16384, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 40, 15000) in
  let s2 = put_be64(s1, 48, 2000) in
  validate_dmg(s2, 40, 512, 16384, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 216, 8191) in
  validate_dmg(s1, 41, 512, 16384, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 40, 4096) in
  let s2 = put_be64(s1, 48, 1024) in
  validate_dmg(s2, 42, 512, 16384, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_dmg(s) in
  let s1 = put_be64(s0, 40, 10000) in
  let s2 = put_be64(s1, 48, 1024) in
  validate_dmg(s2, 43, 512, 16384, 0);

fn sum_pass_step(s: ints, i: int) -> ints =
  let acc = ints_get(s, 7938, 0) in
  let p = ints_get(s, 7944 + i, 0) in
  ints_set(s, 7938, acc + p);

fn run_grp0(s: ints) -> ints =
  let a1 = run_t00(s) in
  let a2 = run_t01(a1) in
  let a3 = run_t02(a2) in
  let a4 = run_t03(a3) in
  let a5 = run_t04(a4) in
  let a6 = run_t05(a5) in
  let a7 = run_t06(a6) in
  let a8 = run_t07(a7) in
  let a9 = run_t08(a8) in
  let a10 = run_t09(a9) in
  let a11 = run_t10(a10) in
  a11;

fn run_grp1(s: ints) -> ints =
  let b1 = run_t11(s) in
  let b2 = run_t12(b1) in
  let b3 = run_t13(b2) in
  let b4 = run_t14(b3) in
  let b5 = run_t15(b4) in
  let b6 = run_t16(b5) in
  let b7 = run_t17(b6) in
  let b8 = run_t18(b7) in
  let b9 = run_t19(b8) in
  let b10 = run_t20(b9) in
  let b11 = run_t21(b10) in
  b11;

fn run_grp2(s: ints) -> ints =
  let c1 = run_t22(s) in
  let c2 = run_t23(c1) in
  let c3 = run_t24(c2) in
  let c4 = run_t25(c3) in
  let c5 = run_t26(c4) in
  let c6 = run_t27(c5) in
  let c7 = run_t28(c6) in
  let c8 = run_t29(c7) in
  let c9 = run_t30(c8) in
  let c10 = run_t31(c9) in
  let c11 = run_t32(c10) in
  c11;

fn run_grp3(s: ints) -> ints =
  let d1 = run_t33(s) in
  let d2 = run_t34(d1) in
  let d3 = run_t35(d2) in
  let d4 = run_t36(d3) in
  let d5 = run_t37(d4) in
  let d6 = run_t38(d5) in
  let d7 = run_t39(d6) in
  let d8 = run_t40(d7) in
  let d9 = run_t41(d8) in
  let d10 = run_t42(d9) in
  let d11 = run_t43(d10) in
  d11;

fn main(s: ints) -> ints =
  let g0 = run_grp0(s) in
  let g1 = run_grp1(g0) in
  let g2 = run_grp2(g1) in
  let g3 = run_grp3(g2) in
  let z0 = ints_set(g3, 7938, 0) in
  let z1 = iterate(sum_pass_step, 44, z0) in
  let pc = ints_get(z1, 7938, 0) in
  let overall = (pc == 44) ? 1 : 0 in
  let w0 = ints_set(z1, 7936, 1265593396) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
