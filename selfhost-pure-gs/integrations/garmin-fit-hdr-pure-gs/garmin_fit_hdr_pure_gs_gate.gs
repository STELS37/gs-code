// Garmin ANT+ .FIT 12/14-Byte Header, .FIT Signature & Nibble-Table CRC-16 Validator (Pure-GS zero-libc ELF64)
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Scratch slots 16..27 inside 32768-byte Region 0 window (geo=8192).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_byte(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;
fn read_le16(s:ints, idx:int) -> int = r(s, idx) | (r(s, idx + 1) << 8);

fn read_le32_safe(s:ints, idx:int) -> int =
  let b0 = r(s, idx) in
  let b1 = r(s, idx + 1) in
  let b2 = r(s, idx + 2) in
  let b3 = r(s, idx + 3) in
  b3 >= 128 ? -1 : (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24));

fn fit_tbl(i:int) -> int = (i == 0 ? 0 : (i == 1 ? 52225 : (i == 2 ? 55297 : (i == 3 ? 5120 : (i == 4 ? 61441 : (i == 5 ? 15360 : (i == 6 ? 10240 : (i == 7 ? 58369 : (i == 8 ? 40961 : (i == 9 ? 27648 : (i == 10 ? 30720 : (i == 11 ? 46081 : (i == 12 ? 20480 : (i == 13 ? 39937 : (i == 14 ? 34817 : (i == 15 ? 17408 : 0))))))))))))))));

fn fit_crc_byte(crc:int, b:int) -> int =
  let t0 = fit_tbl(crc & 15) in
  let c1 = ((crc >> 4) & 4095) ^ t0 ^ fit_tbl(b & 15) in
  let t1 = fit_tbl(c1 & 15) in
  ((c1 >> 4) & 4095) ^ t1 ^ fit_tbl((b >> 4) & 15);

fn hdr_crc_step(s:ints, i:int) -> ints =
  w(s, 23, fit_crc_byte(r(s, 23), r(s, 64 + i)));

fn file_crc_step(s:ints, i:int) -> ints =
  let endi = r(s, 26) in
  let c = r(s, 27) in
  let nc = i < endi ? fit_crc_byte(c, r(s, 64 + i)) : c in
  w(s, 27, nc);

fn chk_bytes_step(s:ints, i:int) -> ints =
  let bl = r(s, 25) in
  let ok = i < bl ? is_byte(r(s, 64 + i)) : 1 in
  w(s, 24, r(s, 24) & ok);

fn stamp_hdr_crc(s:ints) -> ints =
  let s1 = w(s, 23, 0) in
  let s2 = iterate(hdr_crc_step, 12, s1) in
  let c = r(s2, 23) in
  let s3 = w(s2, 76, c & 255) in
  w(s3, 77, (c >> 8) & 255);

fn stamp_file_crc(s:ints) -> ints =
  let bl = r(s, 1) in
  let endi = (bl >= 2 && bl <= 258) ? (bl - 2) : 0 in
  let s1 = w(s, 26, endi) in
  let s2 = w(s1, 27, 0) in
  let s3 = iterate(file_crc_step, 256, s2) in
  let c = r(s3, 27) in
  let s4 = w(s3, 64 + endi, c & 255) in
  w(s4, 65 + endi, (c >> 8) & 255);

fn validate_fit(s:ints) -> ints =
  let buf_len = r(s, 1) in
  let len_ok = (buf_len >= 15 && buf_len <= 258) ? 1 : 0 in
  let bl_c = len_ok == 1 ? buf_len : 0 in
  let endi = len_ok == 1 ? (buf_len - 2) : 0 in
  let s0 = w(s, 24, 1) in
  let s1 = w(s0, 25, bl_c) in
  let s2 = iterate(chk_bytes_step, 258, s1) in
  let s3 = w(s2, 23, 0) in
  let s4 = iterate(hdr_crc_step, 12, s3) in
  let s5 = w(s4, 26, endi) in
  let s6 = w(s5, 27, 0) in
  let s7 = iterate(file_crc_step, 256, s6) in
  let okb = r(s7, 24) in
  let hsz = r(s7, 64) in
  let hsz_ok = (hsz == 12 || hsz == 14) ? 1 : 0 in
  let proto = r(s7, 65) in
  let pmaj = (proto >> 4) & 15 in
  let proto_ok = (pmaj >= 1 && pmaj <= 3) ? 1 : 0 in
  let prof = read_le16(s7, 66) in
  let prof_ok = prof >= 100 ? 1 : 0 in
  let dsz = read_le32_safe(s7, 68) in
  let dsz_ok = (hsz_ok == 1 && dsz >= 1 && (hsz + dsz + 2) == buf_len) ? 1 : 0 in
  let mag_ok = (r(s7, 72) == 46 && r(s7, 73) == 70 && r(s7, 74) == 73 && r(s7, 75) == 84) ? 1 : 0 in
  let calc_hc = r(s7, 23) in
  let stor_hc = read_le16(s7, 76) in
  let hcrc_ok = hsz == 14 ? ((stor_hc == 0 || stor_hc == calc_hc) ? 1 : 0) : 1 in
  let calc_fc = r(s7, 27) in
  let stor_fc = len_ok == 1 ? read_le16(s7, 64 + endi) : -1 in
  let fcrc_ok = (len_ok == 1 && calc_fc == stor_fc) ? 1 : 0 in
  let err = len_ok == 0 ? 1 : (okb == 0 ? 9 : (hsz_ok == 0 ? 2 : (proto_ok == 0 ? 3 : (prof_ok == 0 ? 4 : (dsz_ok == 0 ? 5 : (mag_ok == 0 ? 6 : (hcrc_ok == 0 ? 7 : (fcrc_ok == 0 ? 8 : 0)))))))) in
  let ok = err == 0 ? 1 : 0 in
  let s8 = w(s7, 16, ok) in
  let s9 = w(s8, 17, err) in
  let sa = w(s9, 18, calc_fc) in
  w(sa, 19, calc_hc);

fn log_test(s:ints, exp_ok:int, exp_err:int) -> ints =
  let s1 = validate_fit(s) in
  let got_ok = r(s1, 16) in
  let got_err = r(s1, 17) in
  let pf = (got_ok == exp_ok && got_err == exp_err) ? 1 : 0 in
  let pc = r(s1, 21) + pf in
  let tc = r(s1, 22) + 1 in
  let s2 = w(s1, 21, pc) in
  w(s2, 22, tc);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn set_le16(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 64 + off, v & 255) in
  w(s1, 65 + off, (v >> 8) & 255);
fn set_le32(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 64 + off, v & 255) in
  let s2 = w(s1, 65 + off, (v >> 8) & 255) in
  let s3 = w(s2, 66 + off, (v >> 16) & 255) in
  w(s3, 67 + off, (v >> 24) & 255);

fn base_fit14(s:ints, dsz:int) -> ints =
  let bl = 14 + dsz + 2 in
  let s0 = iterate(clr_buf_step, 260, s) in
  let s1 = w(s0, 1, bl) in
  let s2 = w(s1, 64, 14) in
  let s3 = w(s2, 65, 32) in
  let s4 = set_le16(s3, 2, 2116) in
  let s5 = set_le32(s4, 4, dsz) in
  let s6 = w(s5, 72, 46) in
  let s7 = w(s6, 73, 70) in
  let s8 = w(s7, 74, 73) in
  w(s8, 75, 84);

fn base_fit12(s:ints, dsz:int) -> ints =
  let bl = 12 + dsz + 2 in
  let s0 = base_fit14(s, dsz) in
  let s1 = w(s0, 1, bl) in
  w(s1, 64, 12);

fn test_00_pos_f14_min(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let hc = stamp_hdr_crc(b0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_01_pos_f14_hc_zero(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let fc = stamp_file_crc(b0) in
  log_test(fc, 1, 0);

fn test_02_pos_f14_p1(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 65, 16) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_03_pos_f14_p1f(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 65, 31) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_04_pos_f14_p2f(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 65, 47) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_05_pos_f14_p3(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 65, 48) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_06_pos_f14_p3f(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 65, 63) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_07_pos_f14_prof100(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = set_le16(b0, 2, 100) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_08_pos_f14_profmax(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = set_le16(b0, 2, 65535) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_09_pos_f14_payload(s:ints) -> ints =
  let b0 = base_fit14(s, 8) in
  let u0 = w(b0, 78, 64) in
  let u1 = w(u0, 79, 0) in
  let u2 = w(u1, 85, 255) in
  let hc = stamp_hdr_crc(u2) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_10_pos_f14_max258(s:ints) -> ints =
  let b0 = base_fit14(s, 242) in
  let hc = stamp_hdr_crc(b0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 1, 0);

fn test_11_pos_f12_min(s:ints) -> ints =
  let b0 = base_fit12(s, 1) in
  let fc = stamp_file_crc(b0) in
  log_test(fc, 1, 0);

fn test_12_pos_f12_p1(s:ints) -> ints =
  let b0 = base_fit12(s, 8) in
  let u0 = w(b0, 65, 16) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 1, 0);

fn test_13_pos_f12_p3(s:ints) -> ints =
  let b0 = base_fit12(s, 8) in
  let u0 = w(b0, 65, 48) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 1, 0);

fn test_14_pos_f12_prof100(s:ints) -> ints =
  let b0 = base_fit12(s, 4) in
  let u0 = set_le16(b0, 2, 100) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 1, 0);

fn test_15_pos_f12_max258(s:ints) -> ints =
  let b0 = base_fit12(s, 244) in
  let fc = stamp_file_crc(b0) in
  log_test(fc, 1, 0);

fn test_16_neg_len0(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 1, 0) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 1);

fn test_17_neg_len14(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 1, 14) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 1);

fn test_18_neg_len259(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 1, 259) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 1);

fn test_19_neg_len12(s:ints) -> ints =
  let b0 = base_fit12(s, 1) in
  let u0 = w(b0, 1, 12) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 0, 1);

fn test_20_neg_hsz0(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 64, 0) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 2);

fn test_21_neg_hsz11(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 64, 11) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 2);

fn test_22_neg_hsz13(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 64, 13) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 2);

fn test_23_neg_hsz16(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 64, 16) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 2);

fn test_24_neg_proto0(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 65, 0) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 3);

fn test_25_neg_proto0f(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 65, 15) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 3);

fn test_26_neg_proto40(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 65, 64) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 3);

fn test_27_neg_prof0(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = set_le16(b0, 2, 0) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 4);

fn test_28_neg_prof99(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = set_le16(b0, 2, 99) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 4);

fn test_29_neg_prof1(s:ints) -> ints =
  let b0 = base_fit12(s, 4) in
  let u0 = set_le16(b0, 2, 1) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 0, 4);

fn test_30_neg_dsz0(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = set_le32(b0, 4, 0) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 5);

fn test_31_neg_dsz_mismatch(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = set_le32(b0, 4, 5) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 5);

fn test_32_neg_dsz_b31(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 71, 128) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 5);

fn test_33_neg_dsz_f12_mm(s:ints) -> ints =
  let b0 = base_fit12(s, 4) in
  let u0 = set_le32(b0, 4, 3) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 0, 5);

fn test_34_neg_mag_dot(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 72, 65) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 6);

fn test_35_neg_mag_f(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 73, 102) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 6);

fn test_36_neg_mag_i(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 74, 74) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 6);

fn test_37_neg_mag_t(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let u0 = w(b0, 75, 83) in
  let hc = stamp_hdr_crc(u0) in
  let fc = stamp_file_crc(hc) in
  log_test(fc, 0, 6);

fn test_38_neg_hc_xor1(s:ints) -> ints =
  let b0 = base_fit14(s, 1) in
  let hc0 = stamp_hdr_crc(b0) in
  let u0 = w(hc0, 76, r(hc0, 76) ^ 1) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 0, 7);

fn test_39_neg_hc_xorms(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let hc0 = stamp_hdr_crc(b0) in
  let u0 = w(hc0, 77, r(hc0, 77) ^ 128) in
  let fc = stamp_file_crc(u0) in
  log_test(fc, 0, 7);

fn test_40_neg_hc_1(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let u0 = w(b0, 76, 1) in
  let u1 = w(u0, 77, 0) in
  let fc = stamp_file_crc(u1) in
  log_test(fc, 0, 7);

fn test_41_neg_fc_xor1(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let hc0 = stamp_hdr_crc(b0) in
  let fc0 = stamp_file_crc(hc0) in
  let u0 = w(fc0, 82, r(fc0, 82) ^ 1) in
  log_test(u0, 0, 8);

fn test_42_neg_fc_xorms(s:ints) -> ints =
  let b0 = base_fit14(s, 4) in
  let hc0 = stamp_hdr_crc(b0) in
  let fc0 = stamp_file_crc(hc0) in
  let u0 = w(fc0, 83, r(fc0, 83) ^ 128) in
  log_test(u0, 0, 8);

fn test_43_neg_fc_f12_bad(s:ints) -> ints =
  let b0 = base_fit12(s, 4) in
  let fc0 = stamp_file_crc(b0) in
  let u0 = w(fc0, 80, r(fc0, 80) ^ 1) in
  log_test(u0, 0, 8);

fn run_selftest(s:ints) -> ints =
  let sa = w(s, 21, 0) in
  let s0 = w(sa, 22, 0) in
  let t00 = test_00_pos_f14_min(s0) in
  let t01 = test_01_pos_f14_hc_zero(t00) in
  let t02 = test_02_pos_f14_p1(t01) in
  let t03 = test_03_pos_f14_p1f(t02) in
  let t04 = test_04_pos_f14_p2f(t03) in
  let t05 = test_05_pos_f14_p3(t04) in
  let t06 = test_06_pos_f14_p3f(t05) in
  let t07 = test_07_pos_f14_prof100(t06) in
  let t08 = test_08_pos_f14_profmax(t07) in
  let t09 = test_09_pos_f14_payload(t08) in
  let t10 = test_10_pos_f14_max258(t09) in
  let t11 = test_11_pos_f12_min(t10) in
  let t12 = test_12_pos_f12_p1(t11) in
  let t13 = test_13_pos_f12_p3(t12) in
  let t14 = test_14_pos_f12_prof100(t13) in
  let t15 = test_15_pos_f12_max258(t14) in
  let t16 = test_16_neg_len0(t15) in
  let t17 = test_17_neg_len14(t16) in
  let t18 = test_18_neg_len259(t17) in
  let t19 = test_19_neg_len12(t18) in
  let t20 = test_20_neg_hsz0(t19) in
  let t21 = test_21_neg_hsz11(t20) in
  let t22 = test_22_neg_hsz13(t21) in
  let t23 = test_23_neg_hsz16(t22) in
  let t24 = test_24_neg_proto0(t23) in
  let t25 = test_25_neg_proto0f(t24) in
  let t26 = test_26_neg_proto40(t25) in
  let t27 = test_27_neg_prof0(t26) in
  let t28 = test_28_neg_prof99(t27) in
  let t29 = test_29_neg_prof1(t28) in
  let t30 = test_30_neg_dsz0(t29) in
  let t31 = test_31_neg_dsz_mismatch(t30) in
  let t32 = test_32_neg_dsz_b31(t31) in
  let t33 = test_33_neg_dsz_f12_mm(t32) in
  let t34 = test_34_neg_mag_dot(t33) in
  let t35 = test_35_neg_mag_f(t34) in
  let t36 = test_36_neg_mag_i(t35) in
  let t37 = test_37_neg_mag_t(t36) in
  let t38 = test_38_neg_hc_xor1(t37) in
  let t39 = test_39_neg_hc_xorms(t38) in
  let t40 = test_40_neg_hc_1(t39) in
  let t41 = test_41_neg_fc_xor1(t40) in
  let t42 = test_42_neg_fc_xorms(t41) in
  let t43 = test_43_neg_fc_f12_bad(t42) in
  let pc = r(t43, 21) in
  let tc = r(t43, 22) in
  let all_ok = (pc == tc && tc == 44) ? 1 : 0 in
  let ec = all_ok == 1 ? 0 : 9 in
  let r0 = w(t43, 0, 1179210785) in
  let r1 = w(r0, 1, all_ok) in
  let r2 = w(r1, 2, ec) in
  let r3 = w(r2, 3, pc) in
  let r4 = w(r3, 4, pc) in
  let r5 = w(r4, 5, tc) in
  let r6 = w(r5, 6, 14) in
  w(r6, 7, 16);

fn run_verify(s:ints) -> ints =
  let s1 = validate_fit(s) in
  let ok = r(s1, 16) in
  let err = r(s1, 17) in
  let fc = r(s1, 18) in
  let hc = r(s1, 19) in
  let r0 = w(s1, 0, 1179210785) in
  let r1 = w(r0, 1, ok) in
  let r2 = w(r1, 2, err) in
  let r3 = w(r2, 3, fc) in
  let r4 = w(r3, 4, ok) in
  let r5 = w(r4, 5, 1) in
  let r6 = w(r5, 6, hc) in
  w(r6, 7, 16);

fn main(s:ints) -> ints =
  let op = r(s, 0) in
  op == 1 ? run_verify(s) : run_selftest(s);
