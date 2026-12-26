// Pure-GS zero-libc systemd journal-upload.conf(5) INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4A55504C ("JUPL"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..13=error)
//   1024..1279 : scratch /etc/systemd/journal-upload.conf input buffer (max 256 bytes)
//   2048..2069 : FSM state slots
//   2100..2104 : seen key flags (5 allowlisted [Upload] keys)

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
  ((len == 3 && h == 84303)) ? 0 :
  ((len == 13 && h == 13894044)) ? 1 :
  ((len == 21 && h == 5800337)) ? 2 :
  ((len == 22 && h == 24311718)) ? 3 :
  ((len == 17 && h == 23190285)) ? 4 :
  -1;

fn is_dunit(len:int, h:int) -> int =
  let c = ((len == 1 && h == 115) ? 1 : 0) + ((len == 3 && h == 113745) ? 1 : 0) + ((len == 1 && h == 109) ? 1 : 0) + ((len == 3 && h == 108114) ? 1 : 0) + ((len == 1 && h == 104) ? 1 : 0) + ((len == 2 && h == 3338) ? 1 : 0) + ((len == 1 && h == 100) ? 1 : 0) + ((len == 2 && h == 3494) ? 1 : 0) + ((len == 2 && h == 3742) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn empty_val_err(kid:int) -> int =
  (kid == 0) ? 11 :
  (kid <= 3) ? 12 : 13;

// State slots:
//   2048: len, 2051: err, 2052: sec_seen, 2053: st
//   2054: th, 2055: tl, 2056: cur_kid, 2057: flag (url_phase / unit_phase / path_kind)
//   2058: digs, 2059: pass_count, 2060: total_count, 2061: host_seen
//   2062: unit_h, 2063: unit_l
//
// States (st):
//   0=SOL, 1=COMMENT, 2=SEC_NAME, 3=SEC_AFTER,
//   4=KEY, 5=WAIT_EQ, 6=WAIT_VAL, 7=VAL, 8=AFTER_VAL
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_UPLOAD_SEC, 5=BAD_SECTION,
//   6=DUP_SECTION, 7=KEY_OUTSIDE, 8=MISSING_EQ, 9=UNKNOWN_KEY,
//   10=DUP_KEY, 11=BAD_URL, 12=BAD_PATH, 13=BAD_DURATION

fn commit_key(s:ints, kid:int, next_st:int) -> ints =
  (kid < 0) ? wr(s, 2051, 9) :
  let already = rd(s, 2100 + kid) in
  (already != 0) ? wr(s, 2051, 10) :
  wr(wr(wr(s, 2100 + kid, 1), 2056, kid), 2053, next_st);

fn finish_val(s:ints, kid:int, tl:int, th:int, fl:int, digs:int, hs:int, uh:int, ul:int, next_st:int) -> ints =
  (kid == 0) ?
    ((hs == 1) ? wr(s, 2053, next_st) : wr(s, 2051, 11)) :
  (kid == 1 || kid == 2) ?
    ((fl == 1 && tl == 1) ? wr(s, 2053, next_st) :
     (fl == 2 && tl >= 2) ? wr(s, 2053, next_st) :
     wr(s, 2051, 12)) :
  (kid == 3) ?
    ((fl == 1 && tl == 1) ? wr(s, 2053, next_st) :
     (fl == 2 && tl >= 2) ? wr(s, 2053, next_st) :
     (tl == 3 && th == 96673) ? wr(s, 2053, next_st) :
     wr(s, 2051, 12)) :
  ((digs > 0 && (ul == 0 || is_dunit(ul, uh) == 1)) ? wr(s, 2053, next_st) : wr(s, 2051, 13));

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
  let fl = rd(s, 2057) in
  let digs = rd(s, 2058) in
  let hs = rd(s, 2061) in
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
       ((tl == 6 && th == 23659918) ?
         ((sec == 1) ? wr(s, 2051, 6) : wr(wr(s, 2052, 1), 2053, 3)) :
        wr(s, 2051, 5)) :
     (tl >= 24) ? wr(s, 2051, 5) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 3) ?
    ((eol == 1) ? wr(s, 2053, 0) :
     (ws == 1) ? s : wr(s, 2051, 5)) :

  (st == 4) ?
    ((eol == 1) ? wr(s, 2051, 8) :
     (ws == 1) ? commit_key(s, lookup_key(tl, th), 5) :
     (b == 61) ? commit_key(s, lookup_key(tl, th), 6) :
     (tl >= 32) ? wr(s, 2051, 9) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 5) ?
    ((ws == 1) ? s :
     (b == 61) ? wr(s, 2053, 6) :
     wr(s, 2051, 8)) :

  (st == 6) ?
    ((ws == 1) ? s :
     (eol == 1) ? wr(s, 2051, empty_val_err(kid)) :
     (kid == 0) ?
       ((b == 104) ? wr(wr(wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 0), 2061, 0), 2054, 0) :
        wr(s, 2051, 11)) :
     (kid == 1 || kid == 2) ?
       ((b == 45) ? wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 1) :
        (b == 47) ? wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 2) :
        wr(s, 2051, 12)) :
     (kid == 3) ?
       ((b == 45) ? wr(wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 1), 2054, hstep(0, b)) :
        (b == 47) ? wr(wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 2), 2054, hstep(0, b)) :
        (b == 97) ? wr(wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 3), 2054, hstep(0, b)) :
        wr(s, 2051, 12)) :
     // kid == 4 (NetworkTimeoutSec)
     ((dig == 1) ? wr(wr(wr(wr(wr(wr(s, 2053, 7), 2055, 1), 2057, 0), 2058, 1), 2062, 0), 2063, 0) :
      wr(s, 2051, 13))) :

  (st == 7) ?
    ((eol == 1) ? finish_val(s, kid, tl, th, fl, digs, hs, uh, ul, 0) :
     (ws == 1) ? finish_val(s, kid, tl, th, fl, digs, hs, uh, ul, 8) :
     (kid == 0) ?
       ((tl == 1 && b == 116) ? wr(s, 2055, 2) :
        (tl == 2 && b == 116) ? wr(s, 2055, 3) :
        (tl == 3 && b == 112) ? wr(s, 2055, 4) :
        (tl == 4 && b == 58) ? wr(wr(s, 2057, 1), 2055, 5) :
        (tl == 4 && b == 115) ? wr(wr(s, 2057, 2), 2055, 5) :
        (fl == 1 && tl == 5 && b == 47) ? wr(s, 2055, 6) :
        (fl == 1 && tl == 6 && b == 47) ? wr(s, 2055, 7) :
        (fl == 1 && tl >= 7 && tl < 96) ? wr(wr(s, 2055, tl + 1), 2061, 1) :
        (fl == 2 && tl == 5 && b == 58) ? wr(s, 2055, 6) :
        (fl == 2 && tl == 6 && b == 47) ? wr(s, 2055, 7) :
        (fl == 2 && tl == 7 && b == 47) ? wr(s, 2055, 8) :
        (fl == 2 && tl >= 8 && tl < 96) ? wr(wr(s, 2055, tl + 1), 2061, 1) :
        wr(s, 2051, 11)) :
     (kid >= 1 && kid <= 3) ?
       ((fl == 2 && tl < 96) ? wr(s, 2055, tl + 1) :
        (fl == 3 && tl < 8) ? wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1) :
        wr(s, 2051, 12)) :
     // kid == 4 (duration)
     ((fl == 0 && dig == 1) ? wr(s, 2058, digs + 1) :
      (fl == 0 && dig == 0) ? wr(wr(wr(s, 2057, 1), 2062, hstep(0, b)), 2063, 1) :
      (fl == 1 && dig == 0 && ul < 6) ? wr(wr(s, 2062, hstep(uh, b)), 2063, ul + 1) :
      wr(s, 2051, 13))) :

  // st == 8 (AFTER_VAL)
  ((ws == 1) ? s :
   (eol == 1) ? wr(s, 2053, 0) :
   wr(s, 2051, empty_val_err(kid)));

fn clear_seen(s:ints, i:int, _u:int) -> ints = wr(s, 2100 + i, 0);

fn reset_state(s:ints) -> ints =
  let c = iterate(clear_seen, 5, s, 0) in
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2061, 0), 2062, 0), 2063, 0);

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
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  wr(s8, 2048, 9);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 103) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 46) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 109) in
  let s29 = wr(s28, 1053, 112) in
  let s30 = wr(s29, 1054, 108) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 46) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 109) in
  let s36 = wr(s35, 1060, 58) in
  let s37 = wr(s36, 1061, 49) in
  let s38 = wr(s37, 1062, 57) in
  let s39 = wr(s38, 1063, 53) in
  let s40 = wr(s39, 1064, 51) in
  let s41 = wr(s40, 1065, 50) in
  let s42 = wr(s41, 1066, 10) in
  wr(s42, 2048, 43);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 103) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 120) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 109) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 108) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 46) in
  let s34 = wr(s33, 1058, 99) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 109) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 57) in
  let s23 = wr(s22, 1047, 50) in
  let s24 = wr(s23, 1048, 46) in
  let s25 = wr(s24, 1049, 48) in
  let s26 = wr(s25, 1050, 46) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 46) in
  let s29 = wr(s28, 1053, 49) in
  let s30 = wr(s29, 1054, 48) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 49) in
  let s33 = wr(s32, 1057, 57) in
  let s34 = wr(s33, 1058, 53) in
  let s35 = wr(s34, 1059, 51) in
  let s36 = wr(s35, 1060, 50) in
  let s37 = wr(s36, 1061, 47) in
  let s38 = wr(s37, 1062, 117) in
  let s39 = wr(s38, 1063, 112) in
  let s40 = wr(s39, 1064, 108) in
  let s41 = wr(s40, 1065, 111) in
  let s42 = wr(s41, 1066, 97) in
  let s43 = wr(s42, 1067, 100) in
  let s44 = wr(s43, 1068, 10) in
  wr(s44, 2048, 45);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 75) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 121) in
  let s18 = wr(s17, 1042, 70) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 99) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 108) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 112) in
  let s33 = wr(s32, 1057, 114) in
  let s34 = wr(s33, 1058, 105) in
  let s35 = wr(s34, 1059, 118) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 47) in
  let s40 = wr(s39, 1064, 106) in
  let s41 = wr(s40, 1065, 117) in
  let s42 = wr(s41, 1066, 46) in
  let s43 = wr(s42, 1067, 107) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 121) in
  let s46 = wr(s45, 1070, 10) in
  wr(s46, 2048, 47);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 75) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 121) in
  let s18 = wr(s17, 1042, 70) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 45) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 67) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 70) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 99) in
  let s35 = wr(s34, 1059, 47) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 47) in
  let s40 = wr(s39, 1064, 99) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 114) in
  let s43 = wr(s42, 1067, 116) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 47) in
  let s46 = wr(s45, 1070, 106) in
  let s47 = wr(s46, 1071, 117) in
  let s48 = wr(s47, 1072, 46) in
  let s49 = wr(s48, 1073, 112) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 109) in
  let s52 = wr(s51, 1076, 10) in
  wr(s52, 2048, 53);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 67) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 70) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 45) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 84) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 67) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 70) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 47) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 99) in
  let s36 = wr(s35, 1060, 47) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 47) in
  let s41 = wr(s40, 1065, 99) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 114) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 115) in
  let s46 = wr(s45, 1070, 47) in
  let s47 = wr(s46, 1071, 99) in
  let s48 = wr(s47, 1072, 97) in
  let s49 = wr(s48, 1073, 46) in
  let s50 = wr(s49, 1074, 112) in
  let s51 = wr(s50, 1075, 101) in
  let s52 = wr(s51, 1076, 109) in
  let s53 = wr(s52, 1077, 10) in
  wr(s53, 2048, 54);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 84) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 67) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 70) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 45) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 84) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 67) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 70) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 97) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 108) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 54) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 51) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 52) in
  let s28 = wr(s27, 1052, 53) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 109) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 53) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 48) in
  let s30 = wr(s29, 1054, 109) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 49) in
  let s28 = wr(s27, 1052, 104) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c17(s:ints, _u:int) -> ints =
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
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 91) in
  let s16 = wr(s15, 1040, 85) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 93) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 85) in
  let s25 = wr(s24, 1049, 82) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 61) in
  let s28 = wr(s27, 1052, 104) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 112) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 58) in
  let s34 = wr(s33, 1058, 47) in
  let s35 = wr(s34, 1059, 47) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 120) in
  let s40 = wr(s39, 1064, 97) in
  let s41 = wr(s40, 1065, 109) in
  let s42 = wr(s41, 1066, 112) in
  let s43 = wr(s42, 1067, 108) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 10) in
  let s46 = wr(s45, 1070, 35) in
  let s47 = wr(s46, 1071, 32) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 110) in
  let s50 = wr(s49, 1074, 100) in
  let s51 = wr(s50, 1075, 10) in
  wr(s51, 2048, 52);
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 13) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 85) in
  let s11 = wr(s10, 1035, 82) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 46) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 120) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 112) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 13) in
  let s31 = wr(s30, 1055, 10) in
  let s32 = wr(s31, 1056, 78) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 119) in
  let s36 = wr(s35, 1060, 111) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 107) in
  let s39 = wr(s38, 1063, 84) in
  let s40 = wr(s39, 1064, 105) in
  let s41 = wr(s40, 1065, 109) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 111) in
  let s44 = wr(s43, 1068, 117) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 83) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 99) in
  let s49 = wr(s48, 1073, 61) in
  let s50 = wr(s49, 1074, 49) in
  let s51 = wr(s50, 1075, 48) in
  let s52 = wr(s51, 1076, 115) in
  let s53 = wr(s52, 1077, 13) in
  let s54 = wr(s53, 1078, 10) in
  wr(s54, 2048, 55);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 91) in
  let s3 = wr(s2, 1027, 85) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 93) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 10) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 85) in
  let s16 = wr(s15, 1040, 82) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 104) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 58) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 47) in
  let s29 = wr(s28, 1053, 97) in
  let s30 = wr(s29, 1054, 46) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 120) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 112) in
  let s36 = wr(s35, 1060, 108) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 32) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 53) in
  let s28 = wr(s27, 1052, 109) in
  wr(s28, 2048, 29);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 103) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 120) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 109) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 108) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 58) in
  let s34 = wr(s33, 1058, 49) in
  let s35 = wr(s34, 1059, 57) in
  let s36 = wr(s35, 1060, 53) in
  let s37 = wr(s36, 1061, 51) in
  let s38 = wr(s37, 1062, 50) in
  let s39 = wr(s38, 1063, 10) in
  let s40 = wr(s39, 1064, 83) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 114) in
  let s43 = wr(s42, 1067, 118) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 114) in
  let s46 = wr(s45, 1070, 75) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 121) in
  let s49 = wr(s48, 1073, 70) in
  let s50 = wr(s49, 1074, 105) in
  let s51 = wr(s50, 1075, 108) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 61) in
  let s54 = wr(s53, 1078, 47) in
  let s55 = wr(s54, 1079, 101) in
  let s56 = wr(s55, 1080, 116) in
  let s57 = wr(s56, 1081, 99) in
  let s58 = wr(s57, 1082, 47) in
  let s59 = wr(s58, 1083, 106) in
  let s60 = wr(s59, 1084, 117) in
  let s61 = wr(s60, 1085, 46) in
  let s62 = wr(s61, 1086, 107) in
  let s63 = wr(s62, 1087, 101) in
  let s64 = wr(s63, 1088, 121) in
  let s65 = wr(s64, 1089, 10) in
  let s66 = wr(s65, 1090, 83) in
  let s67 = wr(s66, 1091, 101) in
  let s68 = wr(s67, 1092, 114) in
  let s69 = wr(s68, 1093, 118) in
  let s70 = wr(s69, 1094, 101) in
  let s71 = wr(s70, 1095, 114) in
  let s72 = wr(s71, 1096, 67) in
  let s73 = wr(s72, 1097, 101) in
  let s74 = wr(s73, 1098, 114) in
  let s75 = wr(s74, 1099, 116) in
  let s76 = wr(s75, 1100, 105) in
  let s77 = wr(s76, 1101, 102) in
  let s78 = wr(s77, 1102, 105) in
  let s79 = wr(s78, 1103, 99) in
  let s80 = wr(s79, 1104, 97) in
  let s81 = wr(s80, 1105, 116) in
  let s82 = wr(s81, 1106, 101) in
  let s83 = wr(s82, 1107, 70) in
  let s84 = wr(s83, 1108, 105) in
  let s85 = wr(s84, 1109, 108) in
  let s86 = wr(s85, 1110, 101) in
  let s87 = wr(s86, 1111, 61) in
  let s88 = wr(s87, 1112, 47) in
  let s89 = wr(s88, 1113, 101) in
  let s90 = wr(s89, 1114, 116) in
  let s91 = wr(s90, 1115, 99) in
  let s92 = wr(s91, 1116, 47) in
  let s93 = wr(s92, 1117, 106) in
  let s94 = wr(s93, 1118, 117) in
  let s95 = wr(s94, 1119, 46) in
  let s96 = wr(s95, 1120, 112) in
  let s97 = wr(s96, 1121, 101) in
  let s98 = wr(s97, 1122, 109) in
  let s99 = wr(s98, 1123, 10) in
  let s100 = wr(s99, 1124, 84) in
  let s101 = wr(s100, 1125, 114) in
  let s102 = wr(s101, 1126, 117) in
  let s103 = wr(s102, 1127, 115) in
  let s104 = wr(s103, 1128, 116) in
  let s105 = wr(s104, 1129, 101) in
  let s106 = wr(s105, 1130, 100) in
  let s107 = wr(s106, 1131, 67) in
  let s108 = wr(s107, 1132, 101) in
  let s109 = wr(s108, 1133, 114) in
  let s110 = wr(s109, 1134, 116) in
  let s111 = wr(s110, 1135, 105) in
  let s112 = wr(s111, 1136, 102) in
  let s113 = wr(s112, 1137, 105) in
  let s114 = wr(s113, 1138, 99) in
  let s115 = wr(s114, 1139, 97) in
  let s116 = wr(s115, 1140, 116) in
  let s117 = wr(s116, 1141, 101) in
  let s118 = wr(s117, 1142, 70) in
  let s119 = wr(s118, 1143, 105) in
  let s120 = wr(s119, 1144, 108) in
  let s121 = wr(s120, 1145, 101) in
  let s122 = wr(s121, 1146, 61) in
  let s123 = wr(s122, 1147, 47) in
  let s124 = wr(s123, 1148, 101) in
  let s125 = wr(s124, 1149, 116) in
  let s126 = wr(s125, 1150, 99) in
  let s127 = wr(s126, 1151, 47) in
  let s128 = wr(s127, 1152, 99) in
  let s129 = wr(s128, 1153, 97) in
  let s130 = wr(s129, 1154, 46) in
  let s131 = wr(s130, 1155, 112) in
  let s132 = wr(s131, 1156, 101) in
  let s133 = wr(s132, 1157, 109) in
  let s134 = wr(s133, 1158, 10) in
  let s135 = wr(s134, 1159, 78) in
  let s136 = wr(s135, 1160, 101) in
  let s137 = wr(s136, 1161, 116) in
  let s138 = wr(s137, 1162, 119) in
  let s139 = wr(s138, 1163, 111) in
  let s140 = wr(s139, 1164, 114) in
  let s141 = wr(s140, 1165, 107) in
  let s142 = wr(s141, 1166, 84) in
  let s143 = wr(s142, 1167, 105) in
  let s144 = wr(s143, 1168, 109) in
  let s145 = wr(s144, 1169, 101) in
  let s146 = wr(s145, 1170, 111) in
  let s147 = wr(s146, 1171, 117) in
  let s148 = wr(s147, 1172, 116) in
  let s149 = wr(s148, 1173, 83) in
  let s150 = wr(s149, 1174, 101) in
  let s151 = wr(s150, 1175, 99) in
  let s152 = wr(s151, 1176, 61) in
  let s153 = wr(s152, 1177, 51) in
  let s154 = wr(s153, 1178, 48) in
  let s155 = wr(s154, 1179, 115) in
  let s156 = wr(s155, 1180, 10) in
  wr(s156, 2048, 157);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 0) in
  let s10 = wr(s9, 1034, 85) in
  let s11 = wr(s10, 1035, 82) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 27) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 127) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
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
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 82) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 104) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 120) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 97) in
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 91) in
  let s23 = wr(s22, 1047, 85) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 93) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 85) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 76) in
  let s3 = wr(s2, 1027, 61) in
  let s4 = wr(s3, 1028, 104) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 112) in
  let s8 = wr(s7, 1032, 58) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 10) in
  let s13 = wr(s12, 1037, 91) in
  let s14 = wr(s13, 1038, 85) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 108) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 93) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 70) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 107) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 75) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 121) in
  let s16 = wr(s15, 1040, 61) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 85) in
  let s23 = wr(s22, 1047, 82) in
  let s24 = wr(s23, 1048, 76) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 104) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 112) in
  let s30 = wr(s29, 1054, 58) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 47) in
  let s33 = wr(s32, 1057, 98) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 102) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 58) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 103) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 46) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 120) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 109) in
  let s28 = wr(s27, 1052, 112) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 75) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 121) in
  let s18 = wr(s17, 1042, 70) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 106) in
  let s28 = wr(s27, 1052, 117) in
  let s29 = wr(s28, 1053, 46) in
  let s30 = wr(s29, 1054, 107) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 121) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 67) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 70) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 84) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 67) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 70) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 111) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 99) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 119) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 107) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 49) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 107) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1247105100), 1, p), 2, t), 3, ok), 4, e);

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
  let t35 = run_case(load_c35(t34, 0), 35, 9) in
  let t36 = run_case(load_c36(t35, 0), 36, 10) in
  let t37 = run_case(load_c37(t36, 0), 37, 11) in
  let t38 = run_case(load_c38(t37, 0), 38, 11) in
  let t39 = run_case(load_c39(t38, 0), 39, 11) in
  let t40 = run_case(load_c40(t39, 0), 40, 12) in
  let t41 = run_case(load_c41(t40, 0), 41, 12) in
  let t42 = run_case(load_c42(t41, 0), 42, 12) in
  let t43 = run_case(load_c43(t42, 0), 43, 13) in
  let t44 = run_case(load_c44(t43, 0), 44, 13) in
  let t45 = run_case(load_c45(t44, 0), 45, 13) in
  finalize(t45);
