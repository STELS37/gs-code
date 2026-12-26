// Apple Macintosh MacBinary I/II/III 128-Byte Header & CRC-16-XMODEM Validator (Pure-GS zero-libc ELF64)
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Scratch slots 16..27 inside 396-byte op=99 --region-result window.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_byte(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn pad128(n:int) -> int = n == 0 ? 0 : (((n + 127) / 128) * 128);

fn crc_bit(c:int) -> int = ((c & 32768) != 0) ? (((c << 1) ^ 4129) & 65535) : ((c << 1) & 65535);
fn crc_byte(c:int, b:int) -> int =
  let c0 = c ^ (b << 8) in
  let c1 = crc_bit(c0) in
  let c2 = crc_bit(c1) in
  let c3 = crc_bit(c2) in
  let c4 = crc_bit(c3) in
  let c5 = crc_bit(c4) in
  let c6 = crc_bit(c5) in
  let c7 = crc_bit(c6) in
  crc_bit(c7);

fn crc_step(s:ints, i:int) -> ints =
  let c = r(s, 23) in
  let b = r(s, 64 + i) in
  w(s, 23, crc_byte(c, b));

fn compute_crc(s:ints) -> ints =
  let s1 = w(s, 23, 0) in
  iterate(crc_step, 124, s1);

fn stamp_crc(s:ints) -> ints =
  let s1 = compute_crc(s) in
  let c = r(s1, 23) in
  let s2 = w(s1, 188, (c >> 8) & 255) in
  w(s2, 189, c & 255);

fn chk_bytes_step(s:ints, i:int) -> ints =
  w(s, 24, r(s, 24) & is_byte(r(s, 64 + i)));

fn chk_name_step(s:ints, i:int) -> ints =
  let nl = r(s, 65) in
  let ok = i < nl ? is_print(r(s, 66 + i)) : 1 in
  w(s, 25, r(s, 25) & ok);

fn read_be32_safe(s:ints, off:int) -> int =
  let b0 = r(s, 64 + off) in
  let b1 = r(s, 65 + off) in
  let b2 = r(s, 66 + off) in
  let b3 = r(s, 67 + off) in
  b0 >= 128 ? -1 : ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3);

fn validate_macbin(s:ints) -> ints =
  let buf_len = r(s, 1) in
  let s1 = w(s, 24, 1) in
  let s2 = iterate(chk_bytes_step, 128, s1) in
  let s3 = w(s2, 25, 1) in
  let s4 = iterate(chk_name_step, 63, s3) in
  let s5 = compute_crc(s4) in
  let len_ok = (buf_len >= 128 && buf_len <= 1073741824) ? 1 : 0 in
  let okb = r(s5, 24) in
  let ver_ok = r(s5, 64) == 0 ? 1 : 0 in
  let zero_ok = (r(s5, 138) == 0 && r(s5, 146) == 0) ? 1 : 0 in
  let nlen = r(s5, 65) in
  let name_ok = (nlen >= 1 && nlen <= 63 && r(s5, 25) == 1) ? 1 : 0 in
  let tc_ok = (is_print(r(s5, 129)) & is_print(r(s5, 130)) & is_print(r(s5, 131)) & is_print(r(s5, 132)) & is_print(r(s5, 133)) & is_print(r(s5, 134)) & is_print(r(s5, 135)) & is_print(r(s5, 136))) in
  let df = read_be32_safe(s5, 83) in
  let rf = read_be32_safe(s5, 87) in
  let df_pad = df >= 0 && df <= 536870784 ? pad128(df) : -1 in
  let rf_pad = rf >= 0 && rf <= 536870784 ? pad128(rf) : -1 in
  let fork_ok = (df >= 0 && rf >= 0 && df_pad >= 0 && rf_pad >= 0 && (128 + df_pad + rf_pad) <= buf_len) ? 1 : 0 in
  let calc_crc = r(s5, 23) in
  let stor_crc = (r(s5, 188) << 8) | r(s5, 189) in
  let crc_ok = calc_crc == stor_crc ? 1 : 0 in
  let err = len_ok == 0 ? 1 : (okb == 0 ? 8 : (ver_ok == 0 ? 2 : (zero_ok == 0 ? 3 : (name_ok == 0 ? 4 : (tc_ok == 0 ? 5 : (fork_ok == 0 ? 6 : (crc_ok == 0 ? 7 : 0))))))) in
  let ok = err == 0 ? 1 : 0 in
  let s6 = w(s5, 16, ok) in
  let s7 = w(s6, 17, err) in
  let s8 = w(s7, 18, calc_crc) in
  w(s8, 19, df_pad);

fn log_test(s:ints, exp_ok:int, exp_err:int) -> ints =
  let s1 = validate_macbin(s) in
  let got_ok = r(s1, 16) in
  let got_err = r(s1, 17) in
  let pf = (got_ok == exp_ok && got_err == exp_err) ? 1 : 0 in
  let pc = r(s1, 21) + pf in
  let tc = r(s1, 22) + 1 in
  let s2 = w(s1, 21, pc) in
  w(s2, 22, tc);

fn clr_hdr_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn fill_a_step(s:ints, i:int) -> ints = w(s, 66 + i, 65);

fn set_be32(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 64 + off, (v >> 24) & 255) in
  let s2 = w(s1, 65 + off, (v >> 16) & 255) in
  let s3 = w(s2, 66 + off, (v >> 8) & 255) in
  w(s3, 67 + off, v & 255);

fn base_hdr(s:ints, buf_len:int) -> ints =
  let s0 = iterate(clr_hdr_step, 128, s) in
  let s1 = w(s0, 1, buf_len) in
  let s2 = w(s1, 65, 4) in
  let s3 = w(s2, 66, 84) in
  let s4 = w(s3, 67, 69) in
  let s5 = w(s4, 68, 83) in
  let s6 = w(s5, 69, 84) in
  let s7 = w(s6, 129, 84) in
  let s8 = w(s7, 130, 69) in
  let s9 = w(s8, 131, 88) in
  let sa = w(s9, 132, 84) in
  let sb = w(sa, 133, 116) in
  let sc = w(sb, 134, 116) in
  let sd = w(sc, 135, 120) in
  w(sd, 136, 116);

fn test_00_pos_min128(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let fc = stamp_crc(b0) in
  log_test(fc, 1, 0);

fn test_01_pos_name1(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 65, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 1, 0);

fn test_02_pos_name63(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 65, 63) in
  let u1 = iterate(fill_a_step, 63, u0) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_03_pos_df1_256(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 256) in
  let u1 = set_be32(u0, 83, 1) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_04_pos_df128_256(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 256) in
  let u1 = set_be32(u0, 83, 128) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_05_pos_df129_384(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 384) in
  let u1 = set_be32(u0, 83, 129) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_06_pos_rf1_256(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 256) in
  let u1 = set_be32(u0, 87, 1) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_07_pos_both_768(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 768) in
  let u1 = set_be32(u0, 83, 200) in
  let u2 = set_be32(u1, 87, 300) in
  let fc = stamp_crc(u2) in
  log_test(fc, 1, 0);

fn test_08_pos_mb2_ver(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 186, 129) in
  let fc = stamp_crc(u0) in
  log_test(fc, 1, 0);

fn test_09_pos_mb3_ver(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 186, 130) in
  let fc = stamp_crc(u0) in
  log_test(fc, 1, 0);

fn test_10_pos_appl_macs(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 129, 65) in
  let u1 = w(u0, 130, 80) in
  let u2 = w(u1, 131, 80) in
  let u3 = w(u2, 132, 76) in
  let u4 = w(u3, 133, 77) in
  let u5 = w(u4, 134, 65) in
  let u6 = w(u5, 135, 67) in
  let u7 = w(u6, 136, 83) in
  let fc = stamp_crc(u7) in
  log_test(fc, 1, 0);

fn test_11_pos_sitd_bang(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 129, 83) in
  let u1 = w(u0, 130, 73) in
  let u2 = w(u1, 131, 84) in
  let u3 = w(u2, 132, 68) in
  let u4 = w(u3, 133, 83) in
  let u5 = w(u4, 134, 73) in
  let u6 = w(u5, 135, 84) in
  let u7 = w(u6, 136, 33) in
  let fc = stamp_crc(u7) in
  log_test(fc, 1, 0);

fn test_12_pos_pict_8bim(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 129, 80) in
  let u1 = w(u0, 130, 73) in
  let u2 = w(u1, 131, 67) in
  let u3 = w(u2, 132, 84) in
  let u4 = w(u3, 133, 56) in
  let u5 = w(u4, 134, 66) in
  let u6 = w(u5, 135, 73) in
  let u7 = w(u6, 136, 77) in
  let fc = stamp_crc(u7) in
  log_test(fc, 1, 0);

fn test_13_pos_trailing(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 1024) in
  let u1 = set_be32(u0, 83, 128) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_14_pos_rf128_256(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 256) in
  let u1 = set_be32(u0, 87, 128) in
  let fc = stamp_crc(u1) in
  log_test(fc, 1, 0);

fn test_15_pos_spc_name(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 67, 32) in
  let fc = stamp_crc(u0) in
  log_test(fc, 1, 0);

fn test_16_neg_len0(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 0) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 1);

fn test_17_neg_len64(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 64) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 1);

fn test_18_neg_len127(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 127) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 1);

fn test_19_neg_len_huge(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 1073741825) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 1);

fn test_20_neg_ver1(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 64, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 2);

fn test_21_neg_ver255(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 64, 255) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 2);

fn test_22_neg_z74(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 138, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 3);

fn test_23_neg_z82(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 146, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 3);

fn test_24_neg_zboth(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 138, 2) in
  let u1 = w(u0, 146, 3) in
  let fc = stamp_crc(u1) in
  log_test(fc, 0, 3);

fn test_25_neg_nlen0(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 65, 0) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 4);

fn test_26_neg_nlen64(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 65, 64) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 4);

fn test_27_neg_name_ctl(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 67, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 4);

fn test_28_neg_name_del(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 67, 127) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 4);

fn test_29_neg_name_hi(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 67, 128) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 4);

fn test_30_neg_type_ctl(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 129, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 5);

fn test_31_neg_type_del(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 132, 127) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 5);

fn test_32_neg_cre_nul(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 133, 0) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 5);

fn test_33_neg_cre_hi(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 136, 128) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 5);

fn test_34_neg_df_b31(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 147, 128) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 6);

fn test_35_neg_rf_b31(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 151, 128) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 6);

fn test_36_neg_df1_128(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = set_be32(b0, 83, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 6);

fn test_37_neg_df1_255(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 255) in
  let u1 = set_be32(u0, 83, 1) in
  let fc = stamp_crc(u1) in
  log_test(fc, 0, 6);

fn test_38_neg_rf1_128(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = set_be32(b0, 87, 1) in
  let fc = stamp_crc(u0) in
  log_test(fc, 0, 6);

fn test_39_neg_both_oob(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let u0 = w(b0, 1, 512) in
  let u1 = set_be32(u0, 83, 200) in
  let u2 = set_be32(u1, 87, 200) in
  let fc = stamp_crc(u2) in
  log_test(fc, 0, 6);

fn test_40_neg_crc_xor1(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let bc = stamp_crc(b0) in
  let u0 = w(bc, 189, r(bc, 189) ^ 1) in
  log_test(u0, 0, 7);

fn test_41_neg_crc_xormsb(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let bc = stamp_crc(b0) in
  let u0 = w(bc, 188, r(bc, 188) ^ 128) in
  log_test(u0, 0, 7);

fn test_42_neg_crc_zero(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let bc = stamp_crc(b0) in
  let u0 = w(bc, 188, 0) in
  let u1 = w(u0, 189, 0) in
  log_test(u1, 0, 7);

fn test_43_neg_crc_flipbyte(s:ints) -> ints =
  let b0 = base_hdr(s, 128) in
  let bc = stamp_crc(b0) in
  let u0 = w(bc, 69, 85) in
  log_test(u0, 0, 7);

fn run_selftest(s:ints) -> ints =
  let sa = w(s, 21, 0) in
  let s0 = w(sa, 22, 0) in
  let t00 = test_00_pos_min128(s0) in
  let t01 = test_01_pos_name1(t00) in
  let t02 = test_02_pos_name63(t01) in
  let t03 = test_03_pos_df1_256(t02) in
  let t04 = test_04_pos_df128_256(t03) in
  let t05 = test_05_pos_df129_384(t04) in
  let t06 = test_06_pos_rf1_256(t05) in
  let t07 = test_07_pos_both_768(t06) in
  let t08 = test_08_pos_mb2_ver(t07) in
  let t09 = test_09_pos_mb3_ver(t08) in
  let t10 = test_10_pos_appl_macs(t09) in
  let t11 = test_11_pos_sitd_bang(t10) in
  let t12 = test_12_pos_pict_8bim(t11) in
  let t13 = test_13_pos_trailing(t12) in
  let t14 = test_14_pos_rf128_256(t13) in
  let t15 = test_15_pos_spc_name(t14) in
  let t16 = test_16_neg_len0(t15) in
  let t17 = test_17_neg_len64(t16) in
  let t18 = test_18_neg_len127(t17) in
  let t19 = test_19_neg_len_huge(t18) in
  let t20 = test_20_neg_ver1(t19) in
  let t21 = test_21_neg_ver255(t20) in
  let t22 = test_22_neg_z74(t21) in
  let t23 = test_23_neg_z82(t22) in
  let t24 = test_24_neg_zboth(t23) in
  let t25 = test_25_neg_nlen0(t24) in
  let t26 = test_26_neg_nlen64(t25) in
  let t27 = test_27_neg_name_ctl(t26) in
  let t28 = test_28_neg_name_del(t27) in
  let t29 = test_29_neg_name_hi(t28) in
  let t30 = test_30_neg_type_ctl(t29) in
  let t31 = test_31_neg_type_del(t30) in
  let t32 = test_32_neg_cre_nul(t31) in
  let t33 = test_33_neg_cre_hi(t32) in
  let t34 = test_34_neg_df_b31(t33) in
  let t35 = test_35_neg_rf_b31(t34) in
  let t36 = test_36_neg_df1_128(t35) in
  let t37 = test_37_neg_df1_255(t36) in
  let t38 = test_38_neg_rf1_128(t37) in
  let t39 = test_39_neg_both_oob(t38) in
  let t40 = test_40_neg_crc_xor1(t39) in
  let t41 = test_41_neg_crc_xormsb(t40) in
  let t42 = test_42_neg_crc_zero(t41) in
  let t43 = test_43_neg_crc_flipbyte(t42) in
  let pc = r(t43, 21) in
  let tc = r(t43, 22) in
  let all_ok = (pc == tc && tc == 44) ? 1 : 0 in
  let ec = all_ok == 1 ? 0 : 9 in
  let r0 = w(t43, 0, 1296188238) in
  let r1 = w(r0, 1, all_ok) in
  let r2 = w(r1, 2, ec) in
  let r3 = w(r2, 3, pc) in
  let r4 = w(r3, 4, pc) in
  let r5 = w(r4, 5, tc) in
  let r6 = w(r5, 6, 128) in
  w(r6, 7, 16);

fn run_verify(s:ints) -> ints =
  let s1 = validate_macbin(s) in
  let ok = r(s1, 16) in
  let err = r(s1, 17) in
  let crc = r(s1, 18) in
  let dfp = r(s1, 19) in
  let r0 = w(s1, 0, 1296188238) in
  let r1 = w(r0, 1, ok) in
  let r2 = w(r1, 2, err) in
  let r3 = w(r2, 3, crc) in
  let r4 = w(r3, 4, ok) in
  let r5 = w(r4, 5, 1) in
  let r6 = w(r5, 6, dfp) in
  w(r6, 7, 16);

fn main(s:ints) -> ints =
  let op = r(s, 0) in
  op == 1 ? run_verify(s) : run_selftest(s);
