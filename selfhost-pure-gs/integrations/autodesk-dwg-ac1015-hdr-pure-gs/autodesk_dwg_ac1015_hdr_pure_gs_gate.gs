// AutoCAD Binary .DWG (AC1014..AC1032) Header, Codepage & Section-Locator Validator (Pure-GS zero-libc ELF64)
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Scratch slots 16..27 inside 32768-byte Region 0 window (geo=8192).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_byte(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;

fn read_le16(s:ints, idx:int) -> int =
  r(s, idx) | (r(s, idx + 1) << 8);

fn read_le32_safe(s:ints, idx:int) -> int =
  let b0 = r(s, idx) in
  let b1 = r(s, idx + 1) in
  let b2 = r(s, idx + 2) in
  let b3 = r(s, idx + 3) in
  b3 >= 128 ? -1 : (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24));

fn parse_dwg_ver(s:ints) -> int =
  let p0 = r(s, 64) == 65 ? 1 : 0 in
  let p1 = r(s, 65) == 67 ? 1 : 0 in
  let p2 = r(s, 66) == 49 ? 1 : 0 in
  let p3 = r(s, 67) == 48 ? 1 : 0 in
  let pfx = p0 & p1 & p2 & p3 in
  let b4 = r(s, 68) in
  let b5 = r(s, 69) in
  pfx == 0 ? 0 :
    ((b4 == 49 && b5 == 52) ? 14 :
    ((b4 == 49 && b5 == 53) ? 15 :
    ((b4 == 49 && b5 == 56) ? 18 :
    ((b4 == 50 && b5 == 49) ? 21 :
    ((b4 == 50 && b5 == 52) ? 24 :
    ((b4 == 50 && b5 == 55) ? 27 :
    ((b4 == 51 && b5 == 50) ? 32 : 0)))))));

fn chk_hdr_bytes_step(s:ints, i:int) -> ints =
  w(s, 24, r(s, 24) & is_byte(r(s, 64 + i)));

fn chk_sec_step(s:ints, i:int) -> ints =
  let sc = r(s, 26) in
  let bl = r(s, 1) in
  let base = 89 + (i * 9) in
  let b_ok = (is_byte(r(s, base)) & is_byte(r(s, base + 1)) & is_byte(r(s, base + 2)) & is_byte(r(s, base + 3)) & is_byte(r(s, base + 4)) & is_byte(r(s, base + 5)) & is_byte(r(s, base + 6)) & is_byte(r(s, base + 7)) & is_byte(r(s, base + 8))) in
  let off = read_le32_safe(s, base + 1) in
  let sz = read_le32_safe(s, base + 5) in
  let bounds_ok = (b_ok == 1 && off >= 0 && sz >= 0 && off <= bl && sz <= (bl - off)) ? 1 : 0 in
  let ok = i < sc ? bounds_ok : 1 in
  w(s, 25, r(s, 25) & ok);

fn validate_dwg(s:ints) -> ints =
  let buf_len = r(s, 1) in
  let s1 = w(s, 24, 1) in
  let s2 = iterate(chk_hdr_bytes_step, 25, s1) in
  let okb = r(s2, 24) in
  let ver = parse_dwg_ver(s2) in
  let min_len = ver >= 18 ? 128 : 25 in
  let len_ok = (buf_len >= 25 && buf_len <= 1073741824) ? 1 : 0 in
  let ver_ok = ver != 0 ? 1 : 0 in
  let ver_len_ok = (buf_len >= min_len && buf_len <= 1073741824) ? 1 : 0 in
  let z_ok = (r(s2, 70) == 0 && r(s2, 71) == 0 && r(s2, 72) == 0 && r(s2, 73) == 0 && r(s2, 74) == 0) ? 1 : 0 in
  let seeker = read_le32_safe(s2, 77) in
  let seeker_ok = (seeker >= 0 && seeker < buf_len) ? 1 : 0 in
  let cp = read_le16(s2, 81) in
  let cp_ok = (cp >= 1 && cp <= 65001) ? 1 : 0 in
  let is_sec_ver = (ver == 14 || ver == 15) ? 1 : 0 in
  let sc_raw = read_le32_safe(s2, 85) in
  let sc_ok = is_sec_ver == 1 ? ((sc_raw >= 1 && sc_raw <= 16) ? 1 : 0) : 1 in
  let sc_clamped = (is_sec_ver == 1 && sc_raw >= 1 && sc_raw <= 16) ? sc_raw : 0 in
  let tbl_end_ok = is_sec_ver == 1 ? ((25 + sc_clamped * 9) <= buf_len ? 1 : 0) : 1 in
  let s3 = w(s2, 26, (sc_ok == 1 && tbl_end_ok == 1) ? sc_clamped : 0) in
  let s4 = w(s3, 25, 1) in
  let s5 = iterate(chk_sec_step, 16, s4) in
  let sec_ok = (is_sec_ver == 1 && sc_ok == 1 && tbl_end_ok == 1) ? r(s5, 25) : 1 in
  let err = len_ok == 0 ? 1 : (okb == 0 ? 8 : (ver_ok == 0 ? 2 : (ver_len_ok == 0 ? 1 : (z_ok == 0 ? 3 : (seeker_ok == 0 ? 4 : (cp_ok == 0 ? 5 : (sc_ok == 0 ? 6 : (tbl_end_ok == 0 ? 7 : (sec_ok == 0 ? 7 : 0))))))))) in
  let ok = err == 0 ? 1 : 0 in
  let s6 = w(s5, 16, ok) in
  let s7 = w(s6, 17, err) in
  let s8 = w(s7, 18, ver) in
  w(s8, 19, cp);

fn log_test(s:ints, exp_ok:int, exp_err:int) -> ints =
  let s1 = validate_dwg(s) in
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

fn set_ver(s:ints, b4:int, b5:int) -> ints =
  let s1 = w(s, 64, 65) in
  let s2 = w(s1, 65, 67) in
  let s3 = w(s2, 66, 49) in
  let s4 = w(s3, 67, 48) in
  let s5 = w(s4, 68, b4) in
  w(s5, 69, b5);

fn set_sec(s:ints, idx:int, recn:int, off:int, sz:int) -> ints =
  let base = 25 + (idx * 9) in
  let s1 = w(s, 64 + base, recn) in
  let s2 = set_le32(s1, base + 1, off) in
  set_le32(s2, base + 5, sz);

fn base_r2000(s:ints, buf_len:int) -> ints =
  let s0 = iterate(clr_buf_step, 192, s) in
  let s1 = w(s0, 1, buf_len) in
  let s2 = set_ver(s1, 49, 53) in
  let s3 = set_le32(s2, 13, 34) in
  let s4 = set_le16(s3, 17, 30) in
  let s5 = set_le32(s4, 21, 1) in
  set_sec(s5, 0, 0, 100, 50);

fn base_r2004(s:ints, buf_len:int) -> ints =
  let s0 = iterate(clr_buf_step, 192, s) in
  let s1 = w(s0, 1, buf_len) in
  let s2 = set_ver(s1, 49, 56) in
  let s3 = set_le32(s2, 13, 64) in
  set_le16(s3, 17, 30);

fn test_00_pos_ac1015_min(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  log_test(b0, 1, 0);

fn test_01_pos_ac1014(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_ver(b0, 49, 52) in
  log_test(u0, 1, 0);

fn test_02_pos_ac1018(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  log_test(b0, 1, 0);

fn test_03_pos_ac1021(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  let u0 = set_ver(b0, 50, 49) in
  log_test(u0, 1, 0);

fn test_04_pos_ac1024(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  let u0 = set_ver(b0, 50, 52) in
  log_test(u0, 1, 0);

fn test_05_pos_ac1027(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  let u0 = set_ver(b0, 50, 55) in
  log_test(u0, 1, 0);

fn test_06_pos_ac1032(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  let u0 = set_ver(b0, 51, 50) in
  log_test(u0, 1, 0);

fn test_07_pos_maint_res(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 75, 1) in
  let u1 = w(u0, 76, 2) in
  log_test(u1, 1, 0);

fn test_08_pos_seeker0(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le32(b0, 13, 0) in
  log_test(u0, 1, 0);

fn test_09_pos_seeker_max(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le32(b0, 13, 255) in
  log_test(u0, 1, 0);

fn test_10_pos_cp1(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le16(b0, 17, 1) in
  log_test(u0, 1, 0);

fn test_11_pos_cp65001(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le16(b0, 17, 65001) in
  log_test(u0, 1, 0);

fn test_12_pos_sec3(s:ints) -> ints =
  let b0 = base_r2000(s, 512) in
  let u0 = set_le32(b0, 21, 3) in
  let u1 = set_sec(u0, 0, 0, 64, 100) in
  let u2 = set_sec(u1, 1, 1, 164, 200) in
  let u3 = set_sec(u2, 2, 2, 364, 148) in
  log_test(u3, 1, 0);

fn test_13_pos_sec_sz0(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_sec(b0, 0, 0, 256, 0) in
  log_test(u0, 1, 0);

fn test_14_pos_sec_exact_end(s:ints) -> ints =
  let b0 = base_r2000(s, 150) in
  let u0 = set_sec(b0, 0, 0, 100, 50) in
  log_test(u0, 1, 0);

fn test_15_pos_sec16_fit(s:ints) -> ints =
  let b0 = base_r2000(s, 200) in
  let u0 = set_le32(b0, 21, 16) in
  let u1 = set_sec(u0, 0, 0, 170, 30) in
  log_test(u1, 1, 0);

fn test_16_neg_len0(s:ints) -> ints =
  let b0 = base_r2000(s, 0) in
  log_test(b0, 0, 1);

fn test_17_neg_len24(s:ints) -> ints =
  let b0 = base_r2000(s, 24) in
  log_test(b0, 0, 1);

fn test_18_neg_len_huge(s:ints) -> ints =
  let b0 = base_r2000(s, 1073741825) in
  log_test(b0, 0, 1);

fn test_19_neg_r2004_len127(s:ints) -> ints =
  let b0 = base_r2004(s, 127) in
  log_test(b0, 0, 1);

fn test_20_neg_r2004_len64(s:ints) -> ints =
  let b0 = base_r2004(s, 64) in
  log_test(b0, 0, 1);

fn test_21_neg_ver_pfx(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 64, 66) in
  log_test(u0, 0, 2);

fn test_22_neg_ver_ac1012(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_ver(b0, 49, 50) in
  log_test(u0, 0, 2);

fn test_23_neg_ver_ac1016(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_ver(b0, 49, 54) in
  log_test(u0, 0, 2);

fn test_24_neg_ver_ac1099(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  let u0 = set_ver(b0, 57, 57) in
  log_test(u0, 0, 2);

fn test_25_neg_res06(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 70, 1) in
  log_test(u0, 0, 3);

fn test_26_neg_res0a(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 74, 255) in
  log_test(u0, 0, 3);

fn test_27_neg_seeker_eq(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le32(b0, 13, 256) in
  log_test(u0, 0, 4);

fn test_28_neg_seeker_oob(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le32(b0, 13, 300) in
  log_test(u0, 0, 4);

fn test_29_neg_seeker_b31(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 80, 128) in
  log_test(u0, 0, 4);

fn test_30_neg_cp0(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le16(b0, 17, 0) in
  log_test(u0, 0, 5);

fn test_31_neg_cp65002(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le16(b0, 17, 65002) in
  log_test(u0, 0, 5);

fn test_32_neg_cp_max(s:ints) -> ints =
  let b0 = base_r2004(s, 128) in
  let u0 = set_le16(b0, 17, 65535) in
  log_test(u0, 0, 5);

fn test_33_neg_sc0(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le32(b0, 21, 0) in
  log_test(u0, 0, 6);

fn test_34_neg_sc17(s:ints) -> ints =
  let b0 = base_r2000(s, 512) in
  let u0 = set_le32(b0, 21, 17) in
  log_test(u0, 0, 6);

fn test_35_neg_sc_b31(s:ints) -> ints =
  let b0 = base_r2000(s, 512) in
  let u0 = w(b0, 88, 128) in
  log_test(u0, 0, 6);

fn test_36_neg_sc_huge(s:ints) -> ints =
  let b0 = base_r2000(s, 512) in
  let u0 = set_le32(b0, 21, 100) in
  log_test(u0, 0, 6);

fn test_37_neg_tbl_trunc(s:ints) -> ints =
  let b0 = base_r2000(s, 33) in
  let u0 = set_le32(b0, 13, 0) in
  log_test(u0, 0, 7);

fn test_38_neg_tbl_trunc2(s:ints) -> ints =
  let b0 = base_r2000(s, 42) in
  let u0 = set_le32(b0, 21, 2) in
  log_test(u0, 0, 7);

fn test_39_neg_sec_oob_off(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_sec(b0, 0, 0, 257, 1) in
  log_test(u0, 0, 7);

fn test_40_neg_sec_oob_sz(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_sec(b0, 0, 0, 100, 157) in
  log_test(u0, 0, 7);

fn test_41_neg_sec_b31_off(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 93, 128) in
  log_test(u0, 0, 7);

fn test_42_neg_sec_b31_sz(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = w(b0, 97, 128) in
  log_test(u0, 0, 7);

fn test_43_neg_sec2_oob(s:ints) -> ints =
  let b0 = base_r2000(s, 256) in
  let u0 = set_le32(b0, 21, 2) in
  let u1 = set_sec(u0, 0, 0, 64, 50) in
  let u2 = set_sec(u1, 1, 1, 200, 60) in
  log_test(u2, 0, 7);

fn run_selftest(s:ints) -> ints =
  let sa = w(s, 21, 0) in
  let s0 = w(sa, 22, 0) in
  let t00 = test_00_pos_ac1015_min(s0) in
  let t01 = test_01_pos_ac1014(t00) in
  let t02 = test_02_pos_ac1018(t01) in
  let t03 = test_03_pos_ac1021(t02) in
  let t04 = test_04_pos_ac1024(t03) in
  let t05 = test_05_pos_ac1027(t04) in
  let t06 = test_06_pos_ac1032(t05) in
  let t07 = test_07_pos_maint_res(t06) in
  let t08 = test_08_pos_seeker0(t07) in
  let t09 = test_09_pos_seeker_max(t08) in
  let t10 = test_10_pos_cp1(t09) in
  let t11 = test_11_pos_cp65001(t10) in
  let t12 = test_12_pos_sec3(t11) in
  let t13 = test_13_pos_sec_sz0(t12) in
  let t14 = test_14_pos_sec_exact_end(t13) in
  let t15 = test_15_pos_sec16_fit(t14) in
  let t16 = test_16_neg_len0(t15) in
  let t17 = test_17_neg_len24(t16) in
  let t18 = test_18_neg_len_huge(t17) in
  let t19 = test_19_neg_r2004_len127(t18) in
  let t20 = test_20_neg_r2004_len64(t19) in
  let t21 = test_21_neg_ver_pfx(t20) in
  let t22 = test_22_neg_ver_ac1012(t21) in
  let t23 = test_23_neg_ver_ac1016(t22) in
  let t24 = test_24_neg_ver_ac1099(t23) in
  let t25 = test_25_neg_res06(t24) in
  let t26 = test_26_neg_res0a(t25) in
  let t27 = test_27_neg_seeker_eq(t26) in
  let t28 = test_28_neg_seeker_oob(t27) in
  let t29 = test_29_neg_seeker_b31(t28) in
  let t30 = test_30_neg_cp0(t29) in
  let t31 = test_31_neg_cp65002(t30) in
  let t32 = test_32_neg_cp_max(t31) in
  let t33 = test_33_neg_sc0(t32) in
  let t34 = test_34_neg_sc17(t33) in
  let t35 = test_35_neg_sc_b31(t34) in
  let t36 = test_36_neg_sc_huge(t35) in
  let t37 = test_37_neg_tbl_trunc(t36) in
  let t38 = test_38_neg_tbl_trunc2(t37) in
  let t39 = test_39_neg_sec_oob_off(t38) in
  let t40 = test_40_neg_sec_oob_sz(t39) in
  let t41 = test_41_neg_sec_b31_off(t40) in
  let t42 = test_42_neg_sec_b31_sz(t41) in
  let t43 = test_43_neg_sec2_oob(t42) in
  let pc = r(t43, 21) in
  let tc = r(t43, 22) in
  let all_ok = (pc == tc && tc == 44) ? 1 : 0 in
  let ec = all_ok == 1 ? 0 : 9 in
  let r0 = w(t43, 0, 1146570529) in
  let r1 = w(r0, 1, all_ok) in
  let r2 = w(r1, 2, ec) in
  let r3 = w(r2, 3, pc) in
  let r4 = w(r3, 4, pc) in
  let r5 = w(r4, 5, tc) in
  let r6 = w(r5, 6, 25) in
  w(r6, 7, 16);

fn run_verify(s:ints) -> ints =
  let s1 = validate_dwg(s) in
  let ok = r(s1, 16) in
  let err = r(s1, 17) in
  let ver = r(s1, 18) in
  let cp = r(s1, 19) in
  let r0 = w(s1, 0, 1146570529) in
  let r1 = w(r0, 1, ok) in
  let r2 = w(r1, 2, err) in
  let r3 = w(r2, 3, ver) in
  let r4 = w(r3, 4, ok) in
  let r5 = w(r4, 5, 1) in
  let r6 = w(r5, 6, cp) in
  w(r6, 7, 16);

fn main(s:ints) -> ints =
  let op = r(s, 0) in
  op == 1 ? run_verify(s) : run_selftest(s);
