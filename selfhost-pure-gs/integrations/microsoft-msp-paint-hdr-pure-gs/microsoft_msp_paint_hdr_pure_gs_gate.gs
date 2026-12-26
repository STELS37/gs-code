// Microsoft Paint v1/v2 .MSP 32-Byte Header, Aspect Ratio & XOR Checksum Validator (Pure-GS zero-libc ELF64)
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Scratch slots 16..27 inside 32768-byte Region 0 window (geo=8192).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_byte(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;
fn read_le16(s:ints, idx:int) -> int = r(s, idx) | (r(s, idx + 1) << 8);

fn parse_msp_ver(s:ints) -> int =
  let b0 = r(s, 64) in
  let b1 = r(s, 65) in
  let b2 = r(s, 66) in
  let b3 = r(s, 67) in
  (b0 == 68 && b1 == 97 && b2 == 110 && b3 == 77) ? 1 :
  ((b0 == 76 && b1 == 105 && b2 == 110 && b3 == 83) ? 2 : 0);

fn chk_bytes_step(s:ints, i:int) -> ints =
  w(s, 24, r(s, 24) & is_byte(r(s, 64 + i)));

fn xor_words_step(s:ints, i:int) -> ints =
  let cur = r(s, 23) in
  let wd = read_le16(s, 64 + (i * 2)) in
  w(s, 23, cur ^ wd);

fn compute_xor(s:ints) -> ints =
  let s1 = w(s, 23, 0) in
  iterate(xor_words_step, 13, s1);

fn stamp_xor(s:ints) -> ints =
  let s1 = compute_xor(s) in
  let ck = r(s1, 23) in
  let s2 = w(s1, 90, ck & 255) in
  w(s2, 91, (ck >> 8) & 255);

fn validate_msp(s:ints) -> ints =
  let buf_len = r(s, 1) in
  let s1 = w(s, 24, 1) in
  let s2 = iterate(chk_bytes_step, 32, s1) in
  let s3 = compute_xor(s2) in
  let len_ok = (buf_len >= 32 && buf_len <= 1073741824) ? 1 : 0 in
  let okb = r(s3, 24) in
  let ver = parse_msp_ver(s3) in
  let ver_ok = ver != 0 ? 1 : 0 in
  let width = read_le16(s3, 68) in
  let height = read_le16(s3, 70) in
  let dim_ok = (width >= 1 && width <= 16384 && height >= 1 && height <= 16384) ? 1 : 0 in
  let xa = read_le16(s3, 72) in
  let ya = read_le16(s3, 74) in
  let xap = read_le16(s3, 76) in
  let yap = read_le16(s3, 78) in
  let pw = read_le16(s3, 80) in
  let ph = read_le16(s3, 82) in
  let asp_ok = (xa >= 1 && ya >= 1 && xap >= 1 && yap >= 1 && pw >= 1 && ph >= 1) ? 1 : 0 in
  let res_ok = (r(s3, 84) == 0 && r(s3, 85) == 0 && r(s3, 86) == 0 && r(s3, 87) == 0) ? 1 : 0 in
  let calc_ck = r(s3, 23) in
  let stor_ck = read_le16(s3, 90) in
  let ck_ok = calc_ck == stor_ck ? 1 : 0 in
  let v2_ok = ver == 2 ? ((32 + (height * 2)) <= buf_len ? 1 : 0) : 1 in
  let err = len_ok == 0 ? 1 : (okb == 0 ? 8 : (ver_ok == 0 ? 2 : (dim_ok == 0 ? 3 : (asp_ok == 0 ? 4 : (res_ok == 0 ? 5 : (ck_ok == 0 ? 6 : (v2_ok == 0 ? 7 : 0))))))) in
  let ok = err == 0 ? 1 : 0 in
  let s4 = w(s3, 16, ok) in
  let s5 = w(s4, 17, err) in
  let s6 = w(s5, 18, ver) in
  w(s6, 19, calc_ck);

fn log_test(s:ints, exp_ok:int, exp_err:int) -> ints =
  let s1 = validate_msp(s) in
  let got_ok = r(s1, 16) in
  let got_err = r(s1, 17) in
  let pf = (got_ok == exp_ok && got_err == exp_err) ? 1 : 0 in
  let pc = r(s1, 21) + pf in
  let tc = r(s1, 22) + 1 in
  let s2 = w(s1, 21, pc) in
  w(s2, 22, tc);

fn clr_hdr_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn set_le16(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 64 + off, v & 255) in
  w(s1, 65 + off, (v >> 8) & 255);

fn base_v1(s:ints, buf_len:int) -> ints =
  let s0 = iterate(clr_hdr_step, 32, s) in
  let s1 = w(s0, 1, buf_len) in
  let s2 = w(s1, 64, 68) in
  let s3 = w(s2, 65, 97) in
  let s4 = w(s3, 66, 110) in
  let s5 = w(s4, 67, 77) in
  let s6 = set_le16(s5, 4, 8) in
  let s7 = set_le16(s6, 6, 4) in
  let s8 = set_le16(s7, 8, 1) in
  let s9 = set_le16(s8, 10, 1) in
  let sa = set_le16(s9, 12, 1) in
  let sb = set_le16(sa, 14, 1) in
  let sc = set_le16(sb, 16, 8) in
  set_le16(sc, 18, 4);

fn base_v2(s:ints, buf_len:int) -> ints =
  let s0 = base_v1(s, buf_len) in
  let s1 = w(s0, 64, 76) in
  let s2 = w(s1, 65, 105) in
  let s3 = w(s2, 66, 110) in
  w(s3, 67, 83);

fn test_00_pos_v1_min32(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let fc = stamp_xor(b0) in
  log_test(fc, 1, 0);

fn test_01_pos_v1_1x1(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 4, 1) in
  let u1 = set_le16(u0, 6, 1) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_02_pos_v1_maxdim(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 4, 16384) in
  let u1 = set_le16(u0, 6, 16384) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_03_pos_v1_640x480(s:ints) -> ints =
  let b0 = base_v1(s, 1024) in
  let u0 = set_le16(b0, 4, 640) in
  let u1 = set_le16(u0, 6, 480) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_04_pos_v1_word12(s:ints) -> ints =
  let b0 = base_v1(s, 64) in
  let u0 = set_le16(b0, 24, 4660) in
  let fc = stamp_xor(u0) in
  log_test(fc, 1, 0);

fn test_05_pos_v1_pad_nonzero(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = w(b0, 92, 255) in
  let u1 = w(u0, 95, 170) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_06_pos_v1_aspect_max(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 8, 65535) in
  let u1 = set_le16(u0, 10, 65535) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_07_pos_v1_prn_max(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 16, 65535) in
  let u1 = set_le16(u0, 18, 65535) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_08_pos_v2_exact(s:ints) -> ints =
  let b0 = base_v2(s, 40) in
  let fc = stamp_xor(b0) in
  log_test(fc, 1, 0);

fn test_09_pos_v2_1x1(s:ints) -> ints =
  let b0 = base_v2(s, 34) in
  let u0 = set_le16(b0, 4, 1) in
  let u1 = set_le16(u0, 6, 1) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_10_pos_v2_maxdim(s:ints) -> ints =
  let b0 = base_v2(s, 32800) in
  let u0 = set_le16(b0, 4, 16384) in
  let u1 = set_le16(u0, 6, 16384) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_11_pos_v2_trailing(s:ints) -> ints =
  let b0 = base_v2(s, 1024) in
  let fc = stamp_xor(b0) in
  log_test(fc, 1, 0);

fn test_12_pos_v2_word12(s:ints) -> ints =
  let b0 = base_v2(s, 64) in
  let u0 = set_le16(b0, 24, 43981) in
  let fc = stamp_xor(u0) in
  log_test(fc, 1, 0);

fn test_13_pos_v2_aspect_diff(s:ints) -> ints =
  let b0 = base_v2(s, 64) in
  let u0 = set_le16(b0, 8, 4) in
  let u1 = set_le16(u0, 10, 3) in
  let u2 = set_le16(u1, 12, 300) in
  let u3 = set_le16(u2, 14, 300) in
  let fc = stamp_xor(u3) in
  log_test(fc, 1, 0);

fn test_14_pos_v1_1024x768(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 4, 1024) in
  let u1 = set_le16(u0, 6, 768) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_15_pos_v2_100x200(s:ints) -> ints =
  let b0 = base_v2(s, 432) in
  let u0 = set_le16(b0, 4, 100) in
  let u1 = set_le16(u0, 6, 200) in
  let fc = stamp_xor(u1) in
  log_test(fc, 1, 0);

fn test_16_neg_len0(s:ints) -> ints =
  let b0 = base_v1(s, 0) in
  let fc = stamp_xor(b0) in
  log_test(fc, 0, 1);

fn test_17_neg_len16(s:ints) -> ints =
  let b0 = base_v1(s, 16) in
  let fc = stamp_xor(b0) in
  log_test(fc, 0, 1);

fn test_18_neg_len31(s:ints) -> ints =
  let b0 = base_v1(s, 31) in
  let fc = stamp_xor(b0) in
  log_test(fc, 0, 1);

fn test_19_neg_len_huge(s:ints) -> ints =
  let b0 = base_v1(s, 1073741825) in
  let fc = stamp_xor(b0) in
  log_test(fc, 0, 1);

fn test_20_neg_mag_b0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = w(b0, 64, 69) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 2);

fn test_21_neg_mag_b3(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = w(b0, 67, 78) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 2);

fn test_22_neg_mag_lins_case(s:ints) -> ints =
  let b0 = base_v2(s, 64) in
  let u0 = w(b0, 67, 115) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 2);

fn test_23_neg_mag_zero(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = w(b0, 64, 0) in
  let u1 = w(u0, 65, 0) in
  let u2 = w(u1, 66, 0) in
  let u3 = w(u2, 67, 0) in
  let fc = stamp_xor(u3) in
  log_test(fc, 0, 2);

fn test_24_neg_w0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 4, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 3);

fn test_25_neg_h0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 6, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 3);

fn test_26_neg_w16385(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 4, 16385) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 3);

fn test_27_neg_h16385(s:ints) -> ints =
  let b0 = base_v2(s, 65536) in
  let u0 = set_le16(b0, 6, 16385) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 3);

fn test_28_neg_xa0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 8, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 4);

fn test_29_neg_ya0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 10, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 4);

fn test_30_neg_xap0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 12, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 4);

fn test_31_neg_yap0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 14, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 4);

fn test_32_neg_pw0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 16, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 4);

fn test_33_neg_ph0(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = set_le16(b0, 18, 0) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 4);

fn test_34_neg_res14(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = w(b0, 84, 1) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 5);

fn test_35_neg_res16(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let u0 = w(b0, 86, 2) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 5);

fn test_36_neg_res17(s:ints) -> ints =
  let b0 = base_v2(s, 64) in
  let u0 = w(b0, 87, 255) in
  let fc = stamp_xor(u0) in
  log_test(fc, 0, 5);

fn test_37_neg_ck_xor1(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let bc = stamp_xor(b0) in
  let u0 = w(bc, 90, r(bc, 90) ^ 1) in
  log_test(u0, 0, 6);

fn test_38_neg_ck_xorms(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let bc = stamp_xor(b0) in
  let u0 = w(bc, 91, r(bc, 91) ^ 128) in
  log_test(u0, 0, 6);

fn test_39_neg_ck_zero(s:ints) -> ints =
  let b0 = base_v1(s, 32) in
  let bc = stamp_xor(b0) in
  let u0 = w(bc, 90, 0) in
  let u1 = w(u0, 91, 0) in
  log_test(u1, 0, 6);

fn test_40_neg_ck_flip_w12(s:ints) -> ints =
  let b0 = base_v2(s, 64) in
  let bc = stamp_xor(b0) in
  let u0 = w(bc, 88, 1) in
  log_test(u0, 0, 6);

fn test_41_neg_v2_oob32(s:ints) -> ints =
  let b0 = base_v2(s, 32) in
  let fc = stamp_xor(b0) in
  log_test(fc, 0, 7);

fn test_42_neg_v2_oob39(s:ints) -> ints =
  let b0 = base_v2(s, 39) in
  let fc = stamp_xor(b0) in
  log_test(fc, 0, 7);

fn test_43_neg_v2_oob_big(s:ints) -> ints =
  let b0 = base_v2(s, 431) in
  let u0 = set_le16(b0, 4, 100) in
  let u1 = set_le16(u0, 6, 200) in
  let fc = stamp_xor(u1) in
  log_test(fc, 0, 7);

fn run_selftest(s:ints) -> ints =
  let sa = w(s, 21, 0) in
  let s0 = w(sa, 22, 0) in
  let t00 = test_00_pos_v1_min32(s0) in
  let t01 = test_01_pos_v1_1x1(t00) in
  let t02 = test_02_pos_v1_maxdim(t01) in
  let t03 = test_03_pos_v1_640x480(t02) in
  let t04 = test_04_pos_v1_word12(t03) in
  let t05 = test_05_pos_v1_pad_nonzero(t04) in
  let t06 = test_06_pos_v1_aspect_max(t05) in
  let t07 = test_07_pos_v1_prn_max(t06) in
  let t08 = test_08_pos_v2_exact(t07) in
  let t09 = test_09_pos_v2_1x1(t08) in
  let t10 = test_10_pos_v2_maxdim(t09) in
  let t11 = test_11_pos_v2_trailing(t10) in
  let t12 = test_12_pos_v2_word12(t11) in
  let t13 = test_13_pos_v2_aspect_diff(t12) in
  let t14 = test_14_pos_v1_1024x768(t13) in
  let t15 = test_15_pos_v2_100x200(t14) in
  let t16 = test_16_neg_len0(t15) in
  let t17 = test_17_neg_len16(t16) in
  let t18 = test_18_neg_len31(t17) in
  let t19 = test_19_neg_len_huge(t18) in
  let t20 = test_20_neg_mag_b0(t19) in
  let t21 = test_21_neg_mag_b3(t20) in
  let t22 = test_22_neg_mag_lins_case(t21) in
  let t23 = test_23_neg_mag_zero(t22) in
  let t24 = test_24_neg_w0(t23) in
  let t25 = test_25_neg_h0(t24) in
  let t26 = test_26_neg_w16385(t25) in
  let t27 = test_27_neg_h16385(t26) in
  let t28 = test_28_neg_xa0(t27) in
  let t29 = test_29_neg_ya0(t28) in
  let t30 = test_30_neg_xap0(t29) in
  let t31 = test_31_neg_yap0(t30) in
  let t32 = test_32_neg_pw0(t31) in
  let t33 = test_33_neg_ph0(t32) in
  let t34 = test_34_neg_res14(t33) in
  let t35 = test_35_neg_res16(t34) in
  let t36 = test_36_neg_res17(t35) in
  let t37 = test_37_neg_ck_xor1(t36) in
  let t38 = test_38_neg_ck_xorms(t37) in
  let t39 = test_39_neg_ck_zero(t38) in
  let t40 = test_40_neg_ck_flip_w12(t39) in
  let t41 = test_41_neg_v2_oob32(t40) in
  let t42 = test_42_neg_v2_oob39(t41) in
  let t43 = test_43_neg_v2_oob_big(t42) in
  let pc = r(t43, 21) in
  let tc = r(t43, 22) in
  let all_ok = (pc == tc && tc == 44) ? 1 : 0 in
  let ec = all_ok == 1 ? 0 : 9 in
  let r0 = w(t43, 0, 1297305633) in
  let r1 = w(r0, 1, all_ok) in
  let r2 = w(r1, 2, ec) in
  let r3 = w(r2, 3, pc) in
  let r4 = w(r3, 4, pc) in
  let r5 = w(r4, 5, tc) in
  let r6 = w(r5, 6, 32) in
  w(r6, 7, 16);

fn run_verify(s:ints) -> ints =
  let s1 = validate_msp(s) in
  let ok = r(s1, 16) in
  let err = r(s1, 17) in
  let ver = r(s1, 18) in
  let ck = r(s1, 19) in
  let r0 = w(s1, 0, 1297305633) in
  let r1 = w(r0, 1, ok) in
  let r2 = w(r1, 2, err) in
  let r3 = w(r2, 3, ver) in
  let r4 = w(r3, 4, ok) in
  let r5 = w(r4, 5, 1) in
  let r6 = w(r5, 6, ck) in
  w(r6, 7, 16);

fn main(s:ints) -> ints =
  let op = r(s, 0) in
  op == 1 ? run_verify(s) : run_selftest(s);
