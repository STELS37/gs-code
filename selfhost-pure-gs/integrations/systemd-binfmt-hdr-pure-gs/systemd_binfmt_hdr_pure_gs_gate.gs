// Pure-GS zero-libc Linux /etc/binfmt.d/*.conf binfmt_misc validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x42494E46 ("BINF"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..12=error)
//   1024..1279 : scratch /etc/binfmt.d/*.conf input buffer (max 256 bytes)
//   2048..2069 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_hex(b:int) -> int =
  let c = ((b >= 48 && b <= 57) ? 1 : 0) + ((b >= 65 && b <= 70) ? 1 : 0) + ((b >= 97 && b <= 102) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_name_ch(b:int) -> int =
  let c = ((b >= 65 && b <= 90) ? 1 : 0) + ((b >= 97 && b <= 122) ? 1 : 0) + ((b >= 48 && b <= 57) ? 1 : 0) + ((b == 46 || b == 95 || b == 45) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_flag_ch(b:int) -> int =
  (b == 80 || b == 79 || b == 67 || b == 70) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// State slots:
//   2048: len, 2051: err, 2052: rule_cnt, 2053: st
//   2054: delim, 2055: flen, 2056: rtype (77='M', 69='E'), 2057: magic_len
//   2058: mask_len, 2059: pass_count, 2060: total_count
//   2061: esc_st (0=norm, 1=saw_bs, 2=saw_bsx, 3=saw_bsxh)
//
// States (st):
//   0=SOL, 1=COMMENT, 2=NAME, 3=TYPE, 4=OFFSET, 5=MAGIC,
//   6=MASK, 7=INTERP, 8=FLAGS, 9=AFTER_FLAGS
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_ENTRY, 5=MISSING_FIELDS,
//   6=BAD_NAME, 7=BAD_TYPE, 8=BAD_OFFSET, 9=BAD_MAGIC, 10=BAD_INTERP,
//   11=BAD_FLAG, 12=MASK_MISMATCH

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :

  let rc = rd(s, 2052) in
  let st = rd(s, 2053) in
  let dl = rd(s, 2054) in
  let fl = rd(s, 2055) in
  let rt = rd(s, 2056) in
  let ml = rd(s, 2057) in
  let kl = rd(s, 2058) in
  let es = rd(s, 2061) in

  let ws = is_ws(b) in
  let eol = is_eol(b) in

  (st == 0) ?
    ((ws == 1 || eol == 1) ? s :
     (b == 35 || b == 59) ? wr(s, 2053, 1) :
     wr(wr(wr(wr(wr(wr(wr(wr(s, 2053, 2), 2054, b), 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2061, 0), 2052, rc + 1)) :

  (st == 1) ?
    ((eol == 1) ? wr(s, 2053, 0) : s) :

  // st == 2: NAME
  (st == 2) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (b == dl) ? ((fl == 0) ? wr(s, 2051, 6) : wr(wr(s, 2053, 3), 2055, 0)) :
     (fl >= 32 || is_name_ch(b) == 0) ? wr(s, 2051, 6) :
     wr(s, 2055, fl + 1)) :

  // st == 3: TYPE
  (st == 3) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (b == dl) ? ((fl != 1) ? wr(s, 2051, 7) : wr(wr(s, 2053, 4), 2055, 0)) :
     (fl == 0 && (b == 77 || b == 69)) ? wr(wr(s, 2056, b), 2055, 1) :
     wr(s, 2051, 7)) :

  // st == 4: OFFSET
  (st == 4) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (b == dl) ? wr(wr(wr(s, 2053, 5), 2055, 0), 2061, 0) :
     (rt == 69) ? wr(s, 2051, 8) :
     (is_dig(b) == 1 && fl < 10) ? wr(s, 2055, fl + 1) :
     wr(s, 2051, 8)) :

  // st == 5: MAGIC
  (st == 5) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (es == 0 && b == dl) ?
       ((ml == 0) ? wr(s, 2051, 9) : wr(wr(wr(s, 2053, 6), 2055, 0), 2061, 0)) :
     (es == 1) ?
       ((b == 120) ? wr(s, 2061, 2) : wr(wr(s, 2061, 0), 2057, ml + 1)) :
     (es == 2) ?
       ((is_hex(b) == 1) ? wr(s, 2061, 3) : wr(s, 2051, 9)) :
     (es == 3) ?
       ((is_hex(b) == 1) ? wr(wr(s, 2061, 0), 2057, ml + 1) : wr(s, 2051, 9)) :
     (b == 92) ? wr(s, 2061, 1) :
     (ml >= 64) ? wr(s, 2051, 9) :
     wr(s, 2057, ml + 1)) :

  // st == 6: MASK
  (st == 6) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (es == 0 && b == dl) ?
       ((kl > 0 && (rt == 69 || kl != ml)) ? wr(s, 2051, 12) :
        wr(wr(wr(s, 2053, 7), 2055, 0), 2061, 0)) :
     (es == 1) ?
       ((b == 120) ? wr(s, 2061, 2) : wr(wr(s, 2061, 0), 2058, kl + 1)) :
     (es == 2) ?
       ((is_hex(b) == 1) ? wr(s, 2061, 3) : wr(s, 2051, 12)) :
     (es == 3) ?
       ((is_hex(b) == 1) ? wr(wr(s, 2061, 0), 2058, kl + 1) : wr(s, 2051, 12)) :
     (b == 92) ? wr(s, 2061, 1) :
     (kl >= 64) ? wr(s, 2051, 12) :
     wr(s, 2058, kl + 1)) :

  // st == 7: INTERP
  (st == 7) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (b == dl) ? ((fl < 2) ? wr(s, 2051, 10) : wr(wr(s, 2053, 8), 2055, 0)) :
     (fl == 0 && b != 47) ? wr(s, 2051, 10) :
     (ws == 1 || fl >= 96) ? wr(s, 2051, 10) :
     wr(s, 2055, fl + 1)) :

  // st == 8: FLAGS
  (st == 8) ?
    ((eol == 1) ? wr(s, 2053, 0) :
     (ws == 1) ? wr(s, 2053, 9) :
     (b == dl) ? wr(s, 2051, 5) :
     (is_flag_ch(b) == 1 && fl < 8) ? wr(s, 2055, fl + 1) :
     wr(s, 2051, 11)) :

  // st == 9: AFTER_FLAGS
  ((ws == 1) ? s :
   (eol == 1) ? wr(s, 2053, 0) :
   wr(s, 2051, 5));

fn reset_state(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2061, 0);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  let rc = rd(r1, 2052) in
  (rc == 0) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2059) in
  let t = rd(v, 2060) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2059, np), 2060, t + 1);

fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 113) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 45) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 92) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 55) in
  let s16 = wr(s15, 1040, 102) in
  let s17 = wr(s16, 1041, 69) in
  let s18 = wr(s17, 1042, 76) in
  let s19 = wr(s18, 1043, 70) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 58) in
  let s22 = wr(s21, 1046, 47) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 98) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 47) in
  let s31 = wr(s30, 1055, 113) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 117) in
  let s35 = wr(s34, 1059, 45) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 109) in
  let s39 = wr(s38, 1063, 58) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 113) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 45) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 92) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 55) in
  let s16 = wr(s15, 1040, 102) in
  let s17 = wr(s16, 1041, 69) in
  let s18 = wr(s17, 1042, 76) in
  let s19 = wr(s18, 1043, 70) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 92) in
  let s22 = wr(s21, 1046, 120) in
  let s23 = wr(s22, 1047, 102) in
  let s24 = wr(s23, 1048, 102) in
  let s25 = wr(s24, 1049, 92) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 102) in
  let s28 = wr(s27, 1052, 102) in
  let s29 = wr(s28, 1053, 92) in
  let s30 = wr(s29, 1054, 120) in
  let s31 = wr(s30, 1055, 102) in
  let s32 = wr(s31, 1056, 102) in
  let s33 = wr(s32, 1057, 92) in
  let s34 = wr(s33, 1058, 120) in
  let s35 = wr(s34, 1059, 102) in
  let s36 = wr(s35, 1060, 102) in
  let s37 = wr(s36, 1061, 58) in
  let s38 = wr(s37, 1062, 47) in
  let s39 = wr(s38, 1063, 117) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 47) in
  let s43 = wr(s42, 1067, 98) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 110) in
  let s46 = wr(s45, 1070, 47) in
  let s47 = wr(s46, 1071, 113) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 109) in
  let s50 = wr(s49, 1074, 117) in
  let s51 = wr(s50, 1075, 45) in
  let s52 = wr(s51, 1076, 97) in
  let s53 = wr(s52, 1077, 114) in
  let s54 = wr(s53, 1078, 109) in
  let s55 = wr(s54, 1079, 58) in
  let s56 = wr(s55, 1080, 79) in
  let s57 = wr(s56, 1081, 67) in
  let s58 = wr(s57, 1082, 70) in
  let s59 = wr(s58, 1083, 10) in
  wr(s59, 2048, 60);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 121) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 52) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 67) in
  let s14 = wr(s13, 1038, 68) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 117) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 121) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 117) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 121) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 48) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 67) in
  let s14 = wr(s13, 1038, 68) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 117) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 121) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 117) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 80) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 102) in
  let s2 = wr(s1, 1026, 49) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 77) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 90) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 117) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 98) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 80) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 102) in
  let s2 = wr(s1, 1026, 50) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 77) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 90) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 117) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 98) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 79) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 102) in
  let s2 = wr(s1, 1026, 51) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 77) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 90) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 117) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 98) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 67) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 102) in
  let s2 = wr(s1, 1026, 52) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 77) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 90) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 117) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 98) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 70) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 102) in
  let s2 = wr(s1, 1026, 53) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 77) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 77) in
  let s8 = wr(s7, 1032, 90) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 117) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 98) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 80) in
  let s26 = wr(s25, 1050, 79) in
  let s27 = wr(s26, 1051, 67) in
  let s28 = wr(s27, 1052, 70) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 119) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 66) in
  let s10 = wr(s9, 1034, 67) in
  let s11 = wr(s10, 1035, 68) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 88) in
  let s14 = wr(s13, 1038, 88) in
  let s15 = wr(s14, 1039, 88) in
  let s16 = wr(s15, 1040, 88) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 117) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 47) in
  let s23 = wr(s22, 1047, 98) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 110) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 104) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 108) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 114) in
  let s34 = wr(s33, 1058, 58) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 112) in
  let s2 = wr(s1, 1026, 121) in
  let s3 = wr(s2, 1027, 51) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 69) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 112) in
  let s9 = wr(s8, 1033, 121) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 112) in
  let s22 = wr(s21, 1046, 121) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 104) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 51) in
  let s28 = wr(s27, 1052, 58) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 106) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 69) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 106) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 98) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 106) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 118) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 58) in
  let s27 = wr(s26, 1051, 79) in
  let s28 = wr(s27, 1052, 67) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 119) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 119) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 95) in
  let s14 = wr(s13, 1038, 49) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 117) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 108) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 119) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 109) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 105) in
  let s38 = wr(s37, 1062, 109) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 58) in
  let s41 = wr(s40, 1065, 70) in
  let s42 = wr(s41, 1066, 10) in
  wr(s42, 2048, 43);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  let s1 = wr(s0, 1025, 113) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 33) in
  let s6 = wr(s5, 1030, 77) in
  let s7 = wr(s6, 1031, 33) in
  let s8 = wr(s7, 1032, 33) in
  let s9 = wr(s8, 1033, 92) in
  let s10 = wr(s9, 1034, 120) in
  let s11 = wr(s10, 1035, 55) in
  let s12 = wr(s11, 1036, 102) in
  let s13 = wr(s12, 1037, 69) in
  let s14 = wr(s13, 1038, 76) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 33) in
  let s17 = wr(s16, 1041, 33) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 117) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 47) in
  let s23 = wr(s22, 1047, 98) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 110) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 113) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 109) in
  let s30 = wr(s29, 1054, 117) in
  let s31 = wr(s30, 1055, 33) in
  let s32 = wr(s31, 1056, 70) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 124) in
  let s1 = wr(s0, 1025, 116) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 124) in
  let s6 = wr(s5, 1030, 77) in
  let s7 = wr(s6, 1031, 124) in
  let s8 = wr(s7, 1032, 50) in
  let s9 = wr(s8, 1033, 124) in
  let s10 = wr(s9, 1034, 88) in
  let s11 = wr(s10, 1035, 89) in
  let s12 = wr(s11, 1036, 124) in
  let s13 = wr(s12, 1037, 90) in
  let s14 = wr(s13, 1038, 90) in
  let s15 = wr(s14, 1039, 124) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 104) in
  let s23 = wr(s22, 1047, 124) in
  let s24 = wr(s23, 1048, 80) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 104) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 59) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 99) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 99) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 109) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 58) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 112) in
  let s29 = wr(s28, 1053, 112) in
  let s30 = wr(s29, 1054, 58) in
  let s31 = wr(s30, 1055, 69) in
  let s32 = wr(s31, 1056, 58) in
  let s33 = wr(s32, 1057, 58) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 112) in
  let s36 = wr(s35, 1060, 112) in
  let s37 = wr(s36, 1061, 58) in
  let s38 = wr(s37, 1062, 58) in
  let s39 = wr(s38, 1063, 47) in
  let s40 = wr(s39, 1064, 117) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 114) in
  let s43 = wr(s42, 1067, 47) in
  let s44 = wr(s43, 1068, 98) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 110) in
  let s47 = wr(s46, 1071, 47) in
  let s48 = wr(s47, 1072, 97) in
  let s49 = wr(s48, 1073, 112) in
  let s50 = wr(s49, 1074, 112) in
  let s51 = wr(s50, 1075, 58) in
  let s52 = wr(s51, 1076, 10) in
  wr(s52, 2048, 53);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 77) in
  let s9 = wr(s8, 1033, 90) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 119) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 80) in
  let s27 = wr(s26, 1051, 13) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 10) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 9) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 10) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 77) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 77) in
  let s15 = wr(s14, 1039, 90) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 117) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 47) in
  let s23 = wr(s22, 1047, 98) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 110) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 119) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 10) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 69) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 120) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 98) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 58) in
  wr(s26, 2048, 27);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 121) in
  let s3 = wr(s2, 1027, 46) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 105) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 102) in
  let s9 = wr(s8, 1033, 109) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 45) in
  let s12 = wr(s11, 1036, 50) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 77) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 84) in
  let s18 = wr(s17, 1042, 69) in
  let s19 = wr(s18, 1043, 83) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 58) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 58) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 49) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 69) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 58) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 50) in
  let s29 = wr(s28, 1053, 58) in
  let s30 = wr(s29, 1054, 77) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 58) in
  let s33 = wr(s32, 1057, 66) in
  let s34 = wr(s33, 1058, 65) in
  let s35 = wr(s34, 1059, 82) in
  let s36 = wr(s35, 1060, 58) in
  let s37 = wr(s36, 1061, 58) in
  let s38 = wr(s37, 1062, 47) in
  let s39 = wr(s38, 1063, 117) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 47) in
  let s43 = wr(s42, 1067, 98) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 110) in
  let s46 = wr(s45, 1070, 47) in
  let s47 = wr(s46, 1071, 98) in
  let s48 = wr(s47, 1072, 97) in
  let s49 = wr(s48, 1073, 114) in
  let s50 = wr(s49, 1074, 58) in
  let s51 = wr(s50, 1075, 70) in
  let s52 = wr(s51, 1076, 10) in
  wr(s52, 2048, 53);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 69) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 112) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 58) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 117) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 98) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 112) in
  let s26 = wr(s25, 1050, 112) in
  let s27 = wr(s26, 1051, 58) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 0) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 27) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 127) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 10) in
  let s3 = wr(s2, 1027, 9) in
  let s4 = wr(s3, 1028, 10) in
  wr(s4, 2048, 5);
fn load_c28(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 110) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 121) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 109) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 59) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 97) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 104) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 70) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 120) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 58) in
  let s2 = wr(s1, 1026, 77) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 66) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 47) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 66) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 98) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 120) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 88) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 58) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 66) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 69) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 65) in
  let s8 = wr(s7, 1032, 66) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 98) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 120) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 98) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 65) in
  let s10 = wr(s9, 1034, 66) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 98) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 120) in
  let s19 = wr(s18, 1043, 58) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 69) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 52) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 112) in
  let s8 = wr(s7, 1032, 121) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 98) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 120) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 98) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 58) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 92) in
  let s7 = wr(s6, 1031, 120) in
  let s8 = wr(s7, 1032, 90) in
  let s9 = wr(s8, 1033, 90) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 58) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 98) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 120) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 10) in
  wr(s11, 2048, 12);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 90) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 66) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 58) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 58) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 58) in
  let s5 = wr(s4, 1029, 58) in
  let s6 = wr(s5, 1030, 92) in
  let s7 = wr(s6, 1031, 120) in
  let s8 = wr(s7, 1032, 55) in
  let s9 = wr(s8, 1033, 102) in
  let s10 = wr(s9, 1034, 69) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 70) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 92) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 102) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 92) in
  let s19 = wr(s18, 1043, 120) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 120) in
  let s29 = wr(s28, 1053, 58) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1112100422), 1, p), 2, t), 3, ok), 4, e);

fn main(s:ints) -> ints =
  let s0 = wr(wr(s, 2059, 0), 2060, 0) in
  let t0 = run_case(load_c0(s0, 0), 0, 0) in
  let t1 = run_case(load_c1(t0, 0), 1, 0) in
  let t2 = run_case(load_c2(t1, 0), 2, 0) in
  let t3 = run_case(load_c3(t2, 0), 3, 0) in
  let t4 = run_case(load_c4(t3, 0), 4, 0) in
  let t5 = run_case(load_c5(t4, 0), 5, 0) in
  let t6 = run_case(load_c6(t5, 0), 6, 0) in
  let t7 = run_case(load_c7(t6, 0), 7, 0) in
  let t8 = run_case(load_c8(t7, 0), 8, 0) in
  let t9 = run_case(load_c9(t8, 0), 9, 0) in
  let t10 = run_case(load_c10(t9, 0), 10, 0) in
  let t11 = run_case(load_c11(t10, 0), 11, 0) in
  let t12 = run_case(load_c12(t11, 0), 12, 0) in
  let t13 = run_case(load_c13(t12, 0), 13, 0) in
  let t14 = run_case(load_c14(t13, 0), 14, 0) in
  let t15 = run_case(load_c15(t14, 0), 15, 0) in
  let t16 = run_case(load_c16(t15, 0), 16, 0) in
  let t17 = run_case(load_c17(t16, 0), 17, 0) in
  let t18 = run_case(load_c18(t17, 0), 18, 0) in
  let t19 = run_case(load_c19(t18, 0), 19, 0) in
  let t20 = run_case(load_c20(t19, 0), 20, 0) in
  let t21 = run_case(load_c21(t20, 0), 21, 0) in
  let t22 = run_case(load_c22(t21, 0), 22, 1) in
  let t23 = run_case(load_c23(t22, 0), 23, 2) in
  let t24 = run_case(load_c24(t23, 0), 24, 3) in
  let t25 = run_case(load_c25(t24, 0), 25, 3) in
  let t26 = run_case(load_c26(t25, 0), 26, 3) in
  let t27 = run_case(load_c27(t26, 0), 27, 4) in
  let t28 = run_case(load_c28(t27, 0), 28, 4) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 5) in
  let t31 = run_case(load_c31(t30, 0), 31, 5) in
  let t32 = run_case(load_c32(t31, 0), 32, 6) in
  let t33 = run_case(load_c33(t32, 0), 33, 6) in
  let t34 = run_case(load_c34(t33, 0), 34, 7) in
  let t35 = run_case(load_c35(t34, 0), 35, 7) in
  let t36 = run_case(load_c36(t35, 0), 36, 7) in
  let t37 = run_case(load_c37(t36, 0), 37, 8) in
  let t38 = run_case(load_c38(t37, 0), 38, 8) in
  let t39 = run_case(load_c39(t38, 0), 39, 9) in
  let t40 = run_case(load_c40(t39, 0), 40, 9) in
  let t41 = run_case(load_c41(t40, 0), 41, 10) in
  let t42 = run_case(load_c42(t41, 0), 42, 10) in
  let t43 = run_case(load_c43(t42, 0), 43, 11) in
  let t44 = run_case(load_c44(t43, 0), 44, 11) in
  let t45 = run_case(load_c45(t44, 0), 45, 12) in
  finalize(t45);
