// HP-48 / HP-49 HPHP48-/HPHP49- Binary Object Header & Prologue Validator (Pure-GS zero-libc ELF64)
// Strict linear s:ints, flat helpers, no nested iterate, no bit-31 shifts, no libc.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_valid_prologue(p:int) -> int =
  p == 10513 ? 1 :
  p == 10547 ? 1 :
  p == 10615 ? 1 :
  p == 10796 ? 1 :
  p == 10868 ? 1 :
  p == 10902 ? 1 :
  p == 11072 ? 1 :
  p == 11677 ? 1 : 0;

fn is_valid_byte(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;

fn check_hdr_bytes(s:ints) -> ints =
  let b0 = r(s, 64) in
  let b1 = r(s, 65) in
  let b2 = r(s, 66) in
  let b3 = r(s, 67) in
  let b4 = r(s, 68) in
  let b5 = r(s, 69) in
  let b6 = r(s, 70) in
  let b7 = r(s, 71) in
  let b8 = r(s, 72) in
  let b9 = r(s, 73) in
  let b10 = r(s, 74) in
  let okb = is_valid_byte(b0) & is_valid_byte(b1) & is_valid_byte(b2) & is_valid_byte(b3) & is_valid_byte(b4) & is_valid_byte(b5) & is_valid_byte(b6) & is_valid_byte(b7) & is_valid_byte(b8) & is_valid_byte(b9) & is_valid_byte(b10) in
  w(s, 270, okb);

fn validate_hp48(s:ints) -> ints =
  let buf_len = r(s, 1) in
  let decl_len = r(s, 2) in
  let s1 = check_hdr_bytes(s) in
  let okb = r(s1, 270) in
  let b0 = r(s1, 64) in
  let b1 = r(s1, 65) in
  let b2 = r(s1, 66) in
  let b3 = r(s1, 67) in
  let b4 = r(s1, 68) in
  let b5 = r(s1, 69) in
  let b6 = r(s1, 70) in
  let b7 = r(s1, 71) in
  let b8 = r(s1, 72) in
  let b9 = r(s1, 73) in
  let b10 = r(s1, 74) in
  let len_ok = (buf_len >= 11 && buf_len <= 65544) ? 1 : 0 in
  let mag_base = (b0 == 72 && b1 == 80 && b2 == 72 && b3 == 80 && b4 == 52 && b6 == 45) ? 1 : 0 in
  let hp_ver = b5 == 56 ? 48 : (b5 == 57 ? 49 : 0) in
  let mag_ok = (mag_base == 1 && hp_ver > 0) ? 1 : 0 in
  let rev_ok = ((b7 >= 65 && b7 <= 82) || b7 == 88) ? 1 : 0 in
  let prol = b8 | (b9 << 8) | ((b10 & 15) << 16) in
  let prol_ok = is_valid_prologue(prol) in
  let decl_ok = decl_len == 0 ? 1 : ((decl_len >= 3 && decl_len <= 65536 && (8 + decl_len) <= buf_len) ? 1 : 0) in
  let err = len_ok == 0 ? 1 : (okb == 0 ? 6 : (mag_ok == 0 ? 2 : (rev_ok == 0 ? 3 : (prol_ok == 0 ? 4 : (decl_ok == 0 ? 5 : 0))))) in
  let ok = err == 0 ? 1 : 0 in
  let s2 = w(s1, 256, ok) in
  let s3 = w(s2, 257, err) in
  let s4 = w(s3, 258, prol) in
  let s5 = w(s4, 259, hp_ver) in
  w(s5, 260, b7);

fn log_test(s:ints, exp_ok:int, exp_err:int) -> ints =
  let s1 = validate_hp48(s) in
  let got_ok = r(s1, 256) in
  let got_err = r(s1, 257) in
  let pass_flag = (got_ok == exp_ok && got_err == exp_err) ? 1 : 0 in
  let pc = r(s1, 261) + pass_flag in
  let tc = r(s1, 262) + 1 in
  let s2 = w(s1, 261, pc) in
  w(s2, 262, tc);

fn test_00_pos_48A_sysbin(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_01_pos_48B_real(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 66) in
  let sb8 = w(sb7, 72, 51) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_02_pos_48C_complex(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 67) in
  let sb8 = w(sb7, 72, 119) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_03_pos_48D_string(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 68) in
  let sb8 = w(sb7, 72, 44) in
  let sb9 = w(sb8, 73, 42) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_04_pos_48E_list(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 69) in
  let sb8 = w(sb7, 72, 116) in
  let sb9 = w(sb8, 73, 42) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_05_pos_48F_binint(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 70) in
  let sb8 = w(sb7, 72, 150) in
  let sb9 = w(sb8, 73, 42) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_06_pos_48J_lib(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 74) in
  let sb8 = w(sb7, 72, 64) in
  let sb9 = w(sb8, 73, 43) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_07_pos_48M_prog(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 77) in
  let sb8 = w(sb7, 72, 157) in
  let sb9 = w(sb8, 73, 45) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_08_pos_48R_upper(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 82) in
  let sb8 = w(sb7, 72, 157) in
  let sb9 = w(sb8, 73, 45) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_09_pos_48X_revX(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 88) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_10_pos_49A_prog(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 57) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 157) in
  let sb9 = w(sb8, 73, 45) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_11_pos_49C_lib(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 57) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 67) in
  let sb8 = w(sb7, 72, 64) in
  let sb9 = w(sb8, 73, 43) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_12_pos_49R_real(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 57) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 82) in
  let sb8 = w(sb7, 72, 51) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_13_pos_49X_string(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 57) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 88) in
  let sb8 = w(sb7, 72, 44) in
  let sb9 = w(sb8, 73, 42) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_14_pos_48A_min11(s:ints) -> ints =
  let s_l = w(s, 1, 11) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_15_pos_48G_decl8(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 8) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 71) in
  let sb8 = w(sb7, 72, 51) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 1, 0);

fn test_16_neg_len0(s:ints) -> ints =
  let s_l = w(s, 1, 0) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 1);

fn test_17_neg_len7(s:ints) -> ints =
  let s_l = w(s, 1, 7) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 1);

fn test_18_neg_len8(s:ints) -> ints =
  let s_l = w(s, 1, 8) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 1);

fn test_19_neg_len10(s:ints) -> ints =
  let s_l = w(s, 1, 10) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 1);

fn test_20_neg_len_huge(s:ints) -> ints =
  let s_l = w(s, 1, 65545) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 1);

fn test_21_neg_mag0(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 88) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_22_neg_mag1(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 88) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_23_neg_mag2(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 88) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_24_neg_mag3(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 88) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_25_neg_mag4(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 53) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_26_neg_mag5_7(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 55) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_27_neg_mag5_0(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 48) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_28_neg_mag6(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 95) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 2);

fn test_29_neg_rev_at(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 64) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 3);

fn test_30_neg_rev_S(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 83) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 3);

fn test_31_neg_rev_W(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 87) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 3);

fn test_32_neg_rev_Y(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 89) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 3);

fn test_33_neg_rev_low_a(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 97) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 3);

fn test_34_neg_rev_0(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 48) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 3);

fn test_35_neg_prol_zero(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 0) in
  let sb9 = w(sb8, 73, 0) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 4);

fn test_36_neg_prol_fffff(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 255) in
  let sb9 = w(sb8, 73, 255) in
  let sb10 = w(sb9, 74, 15) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 4);

fn test_37_neg_prol_2912(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 18) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 4);

fn test_38_neg_prol_2934(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 52) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 4);

fn test_39_neg_prol_2a2d(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 45) in
  let sb9 = w(sb8, 73, 42) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 4);

fn test_40_neg_prol_hi(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 0) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 1) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 4);

fn test_41_neg_decl_2(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 2) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 5);

fn test_42_neg_decl_oob(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, 20) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 5);

fn test_43_neg_decl_neg(s:ints) -> ints =
  let s_l = w(s, 1, 16) in
  let s_d = w(s_l, 2, -1) in
  let sb0 = w(s_d, 64, 72) in
  let sb1 = w(sb0, 65, 80) in
  let sb2 = w(sb1, 66, 72) in
  let sb3 = w(sb2, 67, 80) in
  let sb4 = w(sb3, 68, 52) in
  let sb5 = w(sb4, 69, 56) in
  let sb6 = w(sb5, 70, 45) in
  let sb7 = w(sb6, 71, 65) in
  let sb8 = w(sb7, 72, 17) in
  let sb9 = w(sb8, 73, 41) in
  let sb10 = w(sb9, 74, 0) in
  let sb11 = w(sb10, 75, 0) in
  log_test(sb11, 0, 5);

fn run_selftest(s:ints) -> ints =
  let sa = w(s, 261, 0) in
  let s0 = w(sa, 262, 0) in
  let t00 = test_00_pos_48A_sysbin(s0) in
  let t01 = test_01_pos_48B_real(t00) in
  let t02 = test_02_pos_48C_complex(t01) in
  let t03 = test_03_pos_48D_string(t02) in
  let t04 = test_04_pos_48E_list(t03) in
  let t05 = test_05_pos_48F_binint(t04) in
  let t06 = test_06_pos_48J_lib(t05) in
  let t07 = test_07_pos_48M_prog(t06) in
  let t08 = test_08_pos_48R_upper(t07) in
  let t09 = test_09_pos_48X_revX(t08) in
  let t10 = test_10_pos_49A_prog(t09) in
  let t11 = test_11_pos_49C_lib(t10) in
  let t12 = test_12_pos_49R_real(t11) in
  let t13 = test_13_pos_49X_string(t12) in
  let t14 = test_14_pos_48A_min11(t13) in
  let t15 = test_15_pos_48G_decl8(t14) in
  let t16 = test_16_neg_len0(t15) in
  let t17 = test_17_neg_len7(t16) in
  let t18 = test_18_neg_len8(t17) in
  let t19 = test_19_neg_len10(t18) in
  let t20 = test_20_neg_len_huge(t19) in
  let t21 = test_21_neg_mag0(t20) in
  let t22 = test_22_neg_mag1(t21) in
  let t23 = test_23_neg_mag2(t22) in
  let t24 = test_24_neg_mag3(t23) in
  let t25 = test_25_neg_mag4(t24) in
  let t26 = test_26_neg_mag5_7(t25) in
  let t27 = test_27_neg_mag5_0(t26) in
  let t28 = test_28_neg_mag6(t27) in
  let t29 = test_29_neg_rev_at(t28) in
  let t30 = test_30_neg_rev_S(t29) in
  let t31 = test_31_neg_rev_W(t30) in
  let t32 = test_32_neg_rev_Y(t31) in
  let t33 = test_33_neg_rev_low_a(t32) in
  let t34 = test_34_neg_rev_0(t33) in
  let t35 = test_35_neg_prol_zero(t34) in
  let t36 = test_36_neg_prol_fffff(t35) in
  let t37 = test_37_neg_prol_2912(t36) in
  let t38 = test_38_neg_prol_2934(t37) in
  let t39 = test_39_neg_prol_2a2d(t38) in
  let t40 = test_40_neg_prol_hi(t39) in
  let t41 = test_41_neg_decl_2(t40) in
  let t42 = test_42_neg_decl_oob(t41) in
  let t43 = test_43_neg_decl_neg(t42) in
  let pc = r(t43, 261) in
  let tc = r(t43, 262) in
  let all_ok = (pc == tc && tc == 44) ? 1 : 0 in
  let ecode = all_ok == 1 ? 0 : 9 in
  let r0 = w(t43, 0, 1213215800) in
  let r1 = w(r0, 1, all_ok) in
  let r2 = w(r1, 2, ecode) in
  let r3 = w(r2, 3, pc) in
  let r4 = w(r3, 4, pc) in
  let r5 = w(r4, 5, tc) in
  let r6 = w(r5, 6, 48) in
  let r7 = w(r6, 7, 88) in
  let m0 = w(r7, 7936, 1213215800) in
  let m1 = w(m0, 7937, all_ok) in
  let m2 = w(m1, 7938, ecode) in
  let m3 = w(m2, 7939, pc) in
  let m4 = w(m3, 7940, pc) in
  let m5 = w(m4, 7941, tc) in
  let m6 = w(m5, 7942, 48) in
  w(m6, 7943, 88);

fn run_verify(s:ints) -> ints =
  let s1 = validate_hp48(s) in
  let ok = r(s1, 256) in
  let err = r(s1, 257) in
  let prol = r(s1, 258) in
  let hv = r(s1, 259) in
  let rb = r(s1, 260) in
  let r0 = w(s1, 0, 1213215800) in
  let r1 = w(r0, 1, ok) in
  let r2 = w(r1, 2, err) in
  let r3 = w(r2, 3, prol) in
  let r4 = w(r3, 4, ok) in
  let r5 = w(r4, 5, 1) in
  let r6 = w(r5, 6, hv) in
  let r7 = w(r6, 7, rb) in
  let m0 = w(r7, 7936, 1213215800) in
  let m1 = w(m0, 7937, ok) in
  let m2 = w(m1, 7938, err) in
  let m3 = w(m2, 7939, prol) in
  let m4 = w(m3, 7940, ok) in
  let m5 = w(m4, 7941, 1) in
  let m6 = w(m5, 7942, hv) in
  w(m6, 7943, rb);

fn main(s:ints) -> ints =
  let op = r(s, 0) in
  op == 1 ? run_verify(s) : run_selftest(s);
