// Pure-GS zero-libc Linux /etc/systemd/sleep.conf INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x534C5043 ("SLPC"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..13=error)
//   1024..1279 : scratch /etc/systemd/sleep.conf input buffer (max 256 bytes)
//   2048..2069 : FSM state slots
//   2100..2110 : seen key flags (11 allowlisted [Sleep] keys)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_key(len:int, h:int) -> int =
  ((len == 12 && h == 16506045)) ? 0 :
  ((len == 16 && h == 13068037)) ? 1 :
  ((len == 25 && h == 6600390)) ? 2 :
  ((len == 16 && h == 19988150)) ? 3 :
  ((len == 11 && h == 23540040)) ? 4 :
  ((len == 12 && h == 30786751)) ? 5 :
  ((len == 13 && h == 7607022)) ? 6 :
  ((len == 14 && h == 6624695)) ? 7 :
  ((len == 15 && h == 20335675)) ? 8 :
  ((len == 16 && h == 32114615)) ? 9 :
  ((len == 17 && h == 23773198)) ? 10 :
  -1;

fn is_bool(len:int, h:int) -> int =
  let c = ((len == 3 && h == 119527) ? 1 : 0) + ((len == 2 && h == 3521) ? 1 : 0) + ((len == 4 && h == 3569038) ? 1 : 0) + ((len == 5 && h == 30087537) ? 1 : 0) + ((len == 1 && h == 48) ? 1 : 0) + ((len == 1 && h == 49) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn is_mode(len:int, h:int) -> int =
  let c = ((len == 8 && h == 32886484) ? 1 : 0) + ((len == 8 && h == 2217491) ? 1 : 0) + ((len == 6 && h == 4589281) ? 1 : 0) + ((len == 7 && h == 27164468) ? 1 : 0) + ((len == 11 && h == 31501798) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn is_state(len:int, h:int) -> int =
  let c = ((len == 3 && h == 107989) ? 1 : 0) + ((len == 7 && h == 15405438) ? 1 : 0) + ((len == 6 && h == 8669261) ? 1 : 0) + ((len == 4 && h == 3083677) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn is_dunit(len:int, h:int) -> int =
  let c = ((len == 1 && h == 115) ? 1 : 0) + ((len == 3 && h == 113745) ? 1 : 0) + ((len == 1 && h == 109) ? 1 : 0) + ((len == 3 && h == 108114) ? 1 : 0) + ((len == 1 && h == 104) ? 1 : 0) + ((len == 2 && h == 3338) ? 1 : 0) + ((len == 1 && h == 100) ? 1 : 0) + ((len == 3 && h == 99228) ? 1 : 0) + ((len == 4 && h == 3076183) ? 1 : 0) + ((len == 2 && h == 3494) ? 1 : 0) + ((len == 2 && h == 3742) ? 1 : 0) + ((len == 1 && h == 119) ? 1 : 0) + ((len == 4 && h == 3645428) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn val_err_for_key(kid:int, th:int, tl:int, tc:int, dp:int, dd:int, uh:int, ul:int) -> int =
  (kid <= 3) ?
    ((tc == 0 && is_bool(tl, th) == 1) ? 0 : 11) :
  (kid == 4 || kid == 6 || kid == 8) ?
    ((is_mode(tl, th) == 1) ? 0 : 12) :
  (kid == 5 || kid == 7 || kid == 9) ?
    ((is_state(tl, th) == 1) ? 0 : 12) :
  ((tc == 0 && dd > 0 && (ul == 0 || is_dunit(ul, uh) == 1)) ? 0 : 13);

fn empty_val_err(kid:int) -> int =
  (kid <= 3) ? 11 :
  (kid <= 9) ? 12 : 13;

// State slots:
//   2048: len, 2051: err, 2052: sec_seen, 2053: st
//   2054: th, 2055: tl, 2056: cur_kid, 2057: tok_cnt
//   2058: dur_phase, 2059: pass_count, 2060: total_count
//   2061: dur_digs, 2062: unit_h, 2063: unit_l
//
// States (st):
//   0=SOL, 1=COMMENT, 2=SEC_NAME, 3=SEC_AFTER,
//   4=KEY, 5=WAIT_EQ, 6=WAIT_VAL, 7=VAL_TOK, 8=VAL_GAP
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_SECTION, 5=BAD_SECTION,
//   6=DUP_SECTION, 7=KEY_OUTSIDE, 8=MISSING_EQ, 9=UNKNOWN_KEY,
//   10=DUP_KEY, 11=BAD_BOOL, 12=BAD_MODE_STATE, 13=BAD_DURATION

fn commit_key(s:ints, kid:int, next_st:int) -> ints =
  (kid < 0) ? wr(s, 2051, 9) :
  let already = rd(s, 2100 + kid) in
  (already != 0) ? wr(s, 2051, 10) :
  wr(wr(wr(s, 2100 + kid, 1), 2056, kid), 2053, next_st);

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :

  let sec = rd(s, 2052) in
  let st = rd(s, 2053) in
  let th = rd(s, 2054) in
  let tl = rd(s, 2055) in
  let kid = rd(s, 2056) in
  let tc = rd(s, 2057) in
  let dp = rd(s, 2058) in
  let dd = rd(s, 2061) in
  let uh = rd(s, 2062) in
  let ul = rd(s, 2063) in

  let ws = is_ws(b) in
  let eol = is_eol(b) in
  let dig = is_dig(b) in

  (st == 0) ?
    ((ws == 1 || eol == 1) ? s :
     (b == 35 || b == 59) ? wr(s, 2053, 1) :
     (b == 91) ? wr(wr(wr(s, 2053, 2), 2054, 0), 2055, 0) :
     (sec == 0) ? wr(s, 2051, 7) :
     (b == 61) ? wr(s, 2051, 9) :
     wr(wr(wr(s, 2053, 4), 2054, hstep(0, b)), 2055, 1)) :

  (st == 1) ?
    ((eol == 1) ? wr(s, 2053, 0) : s) :

  (st == 2) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (b == 93) ?
       ((tl == 5 && th == 12861189) ?
         ((sec == 1) ? wr(s, 2051, 6) : wr(wr(s, 2052, 1), 2053, 3)) :
        wr(s, 2051, 5)) :
     (tl >= 32) ? wr(s, 2051, 5) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 3) ?
    ((eol == 1) ? wr(s, 2053, 0) :
     (ws == 1) ? s : wr(s, 2051, 5)) :

  (st == 4) ?
    ((eol == 1) ? wr(s, 2051, 8) :
     (ws == 1) ? commit_key(s, lookup_key(tl, th), 5) :
     (b == 61) ? commit_key(s, lookup_key(tl, th), 6) :
     (tl >= 40) ? wr(s, 2051, 9) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 5) ?
    ((ws == 1) ? s :
     (b == 61) ? wr(s, 2053, 6) :
     wr(s, 2051, 8)) :

  (st == 6) ?
    ((ws == 1) ? s :
     (eol == 1) ? wr(s, 2051, empty_val_err(kid)) :
     (kid == 10 && dig == 0) ? wr(s, 2051, 13) :
     wr(wr(wr(wr(wr(wr(wr(s, 2053, 7), 2054, hstep(0, b)), 2055, 1), 2057, 0), 2058, 0), 2061, dig), 2062, 0)) :

  (st == 7) ?
    ((ws == 1 || eol == 1) ?
       let ve = val_err_for_key(kid, th, tl, tc, dp, dd, uh, ul) in
       (ve != 0) ? wr(s, 2051, ve) :
       (eol == 1) ? wr(wr(s, 2053, 0), 2063, 0) :
       wr(wr(wr(s, 2053, 8), 2057, tc + 1), 2063, 0) :
     (kid == 10) ?
       ((dp == 0) ?
         ((dig == 1) ? wr(s, 2061, dd + 1) :
          wr(wr(wr(s, 2058, 1), 2062, hstep(0, b)), 2063, 1)) :
        ((dig == 1 || ul >= 8) ? wr(s, 2051, 13) :
         wr(wr(s, 2062, hstep(uh, b)), 2063, ul + 1))) :
     (tl >= 32) ? wr(s, 2051, empty_val_err(kid)) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  // st == 8 (VAL_GAP)
  ((ws == 1) ? s :
   (eol == 1) ? wr(s, 2053, 0) :
   (kid <= 3) ? wr(s, 2051, 11) :
   (kid == 10) ? wr(s, 2051, 13) :
   wr(wr(wr(s, 2053, 7), 2054, hstep(0, b)), 2055, 1));

fn clear_seen(s:ints, i:int, _u:int) -> ints = wr(s, 2100 + i, 0);

fn reset_state(s:ints) -> ints =
  let c = iterate(clear_seen, 11, s, 0) in
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2061, 0), 2062, 0), 2063, 0), 2064, 0);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  let sec = rd(r1, 2052) in
  (sec == 0) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2059) in
  let t = rd(v, 2060) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2059, np), 2060, t + 1);

fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 65) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 72) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 98) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 110) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 61) in
  let s42 = wr(s41, 1066, 110) in
  let s43 = wr(s42, 1067, 111) in
  let s44 = wr(s43, 1068, 10) in
  wr(s44, 2048, 45);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 65) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 119) in
  let s31 = wr(s30, 1055, 72) in
  let s32 = wr(s31, 1056, 121) in
  let s33 = wr(s32, 1057, 98) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 83) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 112) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 102) in
  let s44 = wr(s43, 1068, 97) in
  let s45 = wr(s44, 1069, 108) in
  let s46 = wr(s45, 1070, 115) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 10) in
  wr(s48, 2048, 49);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 72) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 98) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 65) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 119) in
  let s32 = wr(s31, 1056, 83) in
  let s33 = wr(s32, 1057, 117) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 112) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 110) in
  let s38 = wr(s37, 1062, 100) in
  let s39 = wr(s38, 1063, 84) in
  let s40 = wr(s39, 1064, 104) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 110) in
  let s43 = wr(s42, 1067, 72) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 98) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 114) in
  let s48 = wr(s47, 1072, 110) in
  let s49 = wr(s48, 1073, 97) in
  let s50 = wr(s49, 1074, 116) in
  let s51 = wr(s50, 1075, 101) in
  let s52 = wr(s51, 1076, 61) in
  let s53 = wr(s52, 1077, 48) in
  let s54 = wr(s53, 1078, 10) in
  wr(s54, 2048, 55);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 83) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 77) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 112) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 102) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 109) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 83) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 77) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 112) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 102) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 109) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 104) in
  let s31 = wr(s30, 1055, 117) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 100) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 119) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 32) in
  let s38 = wr(s37, 1062, 114) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 98) in
  let s41 = wr(s40, 1065, 111) in
  let s42 = wr(s41, 1066, 111) in
  let s43 = wr(s42, 1067, 116) in
  let s44 = wr(s43, 1068, 10) in
  wr(s44, 2048, 45);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 83) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 83) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 97) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 109) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 98) in
  let s31 = wr(s30, 1055, 121) in
  let s32 = wr(s31, 1056, 32) in
  let s33 = wr(s32, 1057, 102) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 122) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 77) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 104) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 100) in
  let s27 = wr(s26, 1051, 111) in
  let s28 = wr(s27, 1052, 119) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 95) in
  let s36 = wr(s35, 1060, 114) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 117) in
  let s40 = wr(s39, 1064, 109) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 10) in
  wr(s42, 2048, 43);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 83) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 100) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 107) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 121) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 108) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 112) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 61) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 117) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 112) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 32) in
  let s32 = wr(s31, 1056, 112) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 102) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 114) in
  let s39 = wr(s38, 1063, 109) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 104) in
  let s43 = wr(s42, 1067, 117) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 100) in
  let s46 = wr(s45, 1070, 111) in
  let s47 = wr(s46, 1071, 119) in
  let s48 = wr(s47, 1072, 110) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 121) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 108) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 112) in
  let s19 = wr(s18, 1043, 83) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 109) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 109) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 105) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 107) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 51) in
  let s27 = wr(s26, 1051, 54) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 48) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 49) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 51) in
  let s27 = wr(s26, 1051, 48) in
  let s28 = wr(s27, 1052, 109) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 50) in
  let s27 = wr(s26, 1051, 104) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 49) in
  let s27 = wr(s26, 1051, 100) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 104) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 59) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 111) in
  let s25 = wr(s24, 1049, 109) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 10) in
  let s31 = wr(s30, 1055, 91) in
  let s32 = wr(s31, 1056, 83) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 112) in
  let s37 = wr(s36, 1061, 93) in
  let s38 = wr(s37, 1062, 10) in
  let s39 = wr(s38, 1063, 35) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 109) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 100) in
  let s44 = wr(s43, 1068, 10) in
  let s45 = wr(s44, 1069, 65) in
  let s46 = wr(s45, 1070, 108) in
  let s47 = wr(s46, 1071, 108) in
  let s48 = wr(s47, 1072, 111) in
  let s49 = wr(s48, 1073, 119) in
  let s50 = wr(s49, 1074, 83) in
  let s51 = wr(s50, 1075, 117) in
  let s52 = wr(s51, 1076, 115) in
  let s53 = wr(s52, 1077, 112) in
  let s54 = wr(s53, 1078, 101) in
  let s55 = wr(s54, 1079, 110) in
  let s56 = wr(s55, 1080, 100) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 121) in
  let s59 = wr(s58, 1083, 101) in
  let s60 = wr(s59, 1084, 115) in
  let s61 = wr(s60, 1085, 10) in
  wr(s61, 2048, 62);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 13) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 65) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 119) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 100) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 121) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 13) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 72) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 98) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 68) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 97) in
  let s40 = wr(s39, 1064, 121) in
  let s41 = wr(s40, 1065, 83) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 99) in
  let s44 = wr(s43, 1068, 61) in
  let s45 = wr(s44, 1069, 52) in
  let s46 = wr(s45, 1070, 53) in
  let s47 = wr(s46, 1071, 109) in
  let s48 = wr(s47, 1072, 13) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 91) in
  let s3 = wr(s2, 1027, 83) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 112) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 10) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 65) in
  let s15 = wr(s14, 1039, 108) in
  let s16 = wr(s15, 1040, 108) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 83) in
  let s20 = wr(s19, 1044, 117) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 112) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 61) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 121) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 10) in
  let s37 = wr(s36, 1061, 32) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 83) in
  let s40 = wr(s39, 1064, 117) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 112) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 110) in
  let s45 = wr(s44, 1069, 100) in
  let s46 = wr(s45, 1070, 83) in
  let s47 = wr(s46, 1071, 116) in
  let s48 = wr(s47, 1072, 97) in
  let s49 = wr(s48, 1073, 116) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 9) in
  let s52 = wr(s51, 1076, 61) in
  let s53 = wr(s52, 1077, 9) in
  let s54 = wr(s53, 1078, 109) in
  let s55 = wr(s54, 1079, 101) in
  let s56 = wr(s55, 1080, 109) in
  let s57 = wr(s56, 1081, 9) in
  let s58 = wr(s57, 1082, 10) in
  wr(s58, 2048, 59);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 101) in
  wr(s24, 2048, 25);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 10) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 9) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 10) in
  let s6 = wr(s5, 1030, 91) in
  let s7 = wr(s6, 1031, 83) in
  let s8 = wr(s7, 1032, 108) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 93) in
  let s13 = wr(s12, 1037, 10) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 72) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 68) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 121) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 49) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 99) in
  let s38 = wr(s37, 1062, 10) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 65) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 72) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 98) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 110) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 61) in
  let s42 = wr(s41, 1066, 121) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 10) in
  let s46 = wr(s45, 1070, 65) in
  let s47 = wr(s46, 1071, 108) in
  let s48 = wr(s47, 1072, 108) in
  let s49 = wr(s48, 1073, 111) in
  let s50 = wr(s49, 1074, 119) in
  let s51 = wr(s50, 1075, 72) in
  let s52 = wr(s51, 1076, 121) in
  let s53 = wr(s52, 1077, 98) in
  let s54 = wr(s53, 1078, 114) in
  let s55 = wr(s54, 1079, 105) in
  let s56 = wr(s55, 1080, 100) in
  let s57 = wr(s56, 1081, 83) in
  let s58 = wr(s57, 1082, 108) in
  let s59 = wr(s58, 1083, 101) in
  let s60 = wr(s59, 1084, 101) in
  let s61 = wr(s60, 1085, 112) in
  let s62 = wr(s61, 1086, 61) in
  let s63 = wr(s62, 1087, 110) in
  let s64 = wr(s63, 1088, 111) in
  let s65 = wr(s64, 1089, 10) in
  let s66 = wr(s65, 1090, 83) in
  let s67 = wr(s66, 1091, 117) in
  let s68 = wr(s67, 1092, 115) in
  let s69 = wr(s68, 1093, 112) in
  let s70 = wr(s69, 1094, 101) in
  let s71 = wr(s70, 1095, 110) in
  let s72 = wr(s71, 1096, 100) in
  let s73 = wr(s72, 1097, 83) in
  let s74 = wr(s73, 1098, 116) in
  let s75 = wr(s74, 1099, 97) in
  let s76 = wr(s75, 1100, 116) in
  let s77 = wr(s76, 1101, 101) in
  let s78 = wr(s77, 1102, 61) in
  let s79 = wr(s78, 1103, 109) in
  let s80 = wr(s79, 1104, 101) in
  let s81 = wr(s80, 1105, 109) in
  let s82 = wr(s81, 1106, 10) in
  let s83 = wr(s82, 1107, 72) in
  let s84 = wr(s83, 1108, 105) in
  let s85 = wr(s84, 1109, 98) in
  let s86 = wr(s85, 1110, 101) in
  let s87 = wr(s86, 1111, 114) in
  let s88 = wr(s87, 1112, 110) in
  let s89 = wr(s88, 1113, 97) in
  let s90 = wr(s89, 1114, 116) in
  let s91 = wr(s90, 1115, 101) in
  let s92 = wr(s91, 1116, 77) in
  let s93 = wr(s92, 1117, 111) in
  let s94 = wr(s93, 1118, 100) in
  let s95 = wr(s94, 1119, 101) in
  let s96 = wr(s95, 1120, 61) in
  let s97 = wr(s96, 1121, 112) in
  let s98 = wr(s97, 1122, 108) in
  let s99 = wr(s98, 1123, 97) in
  let s100 = wr(s99, 1124, 116) in
  let s101 = wr(s100, 1125, 102) in
  let s102 = wr(s101, 1126, 111) in
  let s103 = wr(s102, 1127, 114) in
  let s104 = wr(s103, 1128, 109) in
  let s105 = wr(s104, 1129, 10) in
  let s106 = wr(s105, 1130, 72) in
  let s107 = wr(s106, 1131, 105) in
  let s108 = wr(s107, 1132, 98) in
  let s109 = wr(s108, 1133, 101) in
  let s110 = wr(s109, 1134, 114) in
  let s111 = wr(s110, 1135, 110) in
  let s112 = wr(s111, 1136, 97) in
  let s113 = wr(s112, 1137, 116) in
  let s114 = wr(s113, 1138, 101) in
  let s115 = wr(s114, 1139, 68) in
  let s116 = wr(s115, 1140, 101) in
  let s117 = wr(s116, 1141, 108) in
  let s118 = wr(s117, 1142, 97) in
  let s119 = wr(s118, 1143, 121) in
  let s120 = wr(s119, 1144, 83) in
  let s121 = wr(s120, 1145, 101) in
  let s122 = wr(s121, 1146, 99) in
  let s123 = wr(s122, 1147, 61) in
  let s124 = wr(s123, 1148, 49) in
  let s125 = wr(s124, 1149, 104) in
  let s126 = wr(s125, 1150, 10) in
  wr(s126, 2048, 127);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 0) in
  let s9 = wr(s8, 1033, 65) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 119) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 100) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 121) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 27) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 127) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 10) in
  let s4 = wr(s3, 1028, 9) in
  let s5 = wr(s4, 1029, 10) in
  wr(s5, 2048, 6);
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
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 65) in
  let s8 = wr(s7, 1032, 108) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 119) in
  let s12 = wr(s11, 1036, 83) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 121) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 65) in
  let s8 = wr(s7, 1032, 108) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 119) in
  let s12 = wr(s11, 1036, 83) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 121) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 120) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 91) in
  let s26 = wr(s25, 1050, 83) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 93) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 65) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 119) in
  let s5 = wr(s4, 1029, 83) in
  let s6 = wr(s5, 1030, 117) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 112) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 100) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 91) in
  let s18 = wr(s17, 1042, 83) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 112) in
  let s23 = wr(s22, 1047, 93) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 70) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 107) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 79) in
  let s13 = wr(s12, 1037, 112) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 121) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 65) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 117) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 112) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 110) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 61) in
  let s38 = wr(s37, 1062, 110) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 121) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 72) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 98) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 110) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 83) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 77) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 118) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 100) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 83) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 112) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 98) in
  let s28 = wr(s27, 1052, 99) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 49) in
  let s27 = wr(s26, 1051, 48) in
  let s28 = wr(s27, 1052, 102) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 105) in
  let s34 = wr(s33, 1058, 103) in
  let s35 = wr(s34, 1059, 104) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 72) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 68) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1397510211), 1, p), 2, t), 3, ok), 4, e);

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
  let t33 = run_case(load_c33(t32, 0), 33, 7) in
  let t34 = run_case(load_c34(t33, 0), 34, 8) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 9) in
  let t37 = run_case(load_c37(t36, 0), 37, 10) in
  let t38 = run_case(load_c38(t37, 0), 38, 11) in
  let t39 = run_case(load_c39(t38, 0), 39, 11) in
  let t40 = run_case(load_c40(t39, 0), 40, 11) in
  let t41 = run_case(load_c41(t40, 0), 41, 12) in
  let t42 = run_case(load_c42(t41, 0), 42, 12) in
  let t43 = run_case(load_c43(t42, 0), 43, 13) in
  let t44 = run_case(load_c44(t43, 0), 44, 13) in
  let t45 = run_case(load_c45(t44, 0), 45, 13) in
  finalize(t45);
