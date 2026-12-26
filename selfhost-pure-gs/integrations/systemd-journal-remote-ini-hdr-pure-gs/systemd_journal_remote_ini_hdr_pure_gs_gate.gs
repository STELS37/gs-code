// Pure-GS zero-libc systemd journal-remote.conf(5) INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4A524D54 ("JRMT"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..14=error)
//   1024..1279 : scratch journal-remote.conf input buffer (max 256 bytes)
//   2048..2069 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_size_suf(b:int) -> int =
  (b == 75 || b == 77 || b == 71 || b == 84) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_key(len:int, h:int) -> int =
  ((len == 4 && h == 2572829)) ? 0 :
  ((len == 9 && h == 11054083)) ? 1 :
  ((len == 13 && h == 13894044)) ? 2 :
  ((len == 21 && h == 5800337)) ? 3 :
  ((len == 22 && h == 24311718)) ? 4 :
  ((len == 6 && h == 15987711)) ? 5 :
  ((len == 8 && h == 10030257)) ? 6 :
  ((len == 11 && h == 30831731)) ? 7 :
  ((len == 8 && h == 15691918)) ? 8 :
  -1;

fn is_bool(len:int, h:int) -> int =
  let c = ((len == 3 && h == 119527) ? 1 : 0) + ((len == 2 && h == 3521) ? 1 : 0) + ((len == 4 && h == 3569038) ? 1 : 0) + ((len == 5 && h == 30087537) ? 1 : 0) + ((len == 1 && h == 48) ? 1 : 0) + ((len == 1 && h == 49) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn is_split(len:int, h:int) -> int =
  let c = ((len == 4 && h == 3208616) ? 1 : 0) + ((len == 4 && h == 3387192) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn empty_val_err(kid:int) -> int =
  (kid == 0) ? 10 :
  (kid == 1) ? 11 :
  (kid >= 2 && kid <= 4) ? 12 :
  (kid >= 5 && kid <= 7) ? 13 :
  14;

// State slots:
//   2048: len, 2051: err, 2052: sec_seen, 2053: st
//   2054: th, 2055: tl, 2056: cur_kid, 2057: suf_seen
//   2058: num_val, 2059: pass_count, 2060: total_count, 2061: digs
//
// States (st):
//   0=SOL, 1=COMMENT, 2=SEC_NAME, 3=SEC_AFTER,
//   4=KEY, 5=WAIT_EQ, 6=WAIT_VAL, 7=VAL, 8=AFTER_VAL
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_REMOTE_SEC, 5=BAD_SECTION,
//   6=DUP_SECTION, 7=KEY_OUTSIDE, 8=MISSING_EQ, 9=UNKNOWN_KEY,
//   10=BAD_BOOL, 11=BAD_SPLIT_MODE, 12=BAD_PATH, 13=BAD_SIZE, 14=BAD_MAX_FILES

fn commit_key(s:ints, kid:int, next_st:int) -> ints =
  (kid < 0) ? wr(s, 2051, 9) :
  wr(wr(s, 2056, kid), 2053, next_st);

fn finish_val(s:ints, kid:int, tl:int, th:int, fl:int, nv:int, digs:int, next_st:int) -> ints =
  (kid == 0) ?
    ((is_bool(tl, th) == 1) ? wr(s, 2053, next_st) : wr(s, 2051, 10)) :
  (kid == 1) ?
    ((is_split(tl, th) == 1) ? wr(s, 2053, next_st) : wr(s, 2051, 11)) :
  (kid >= 2 && kid <= 4) ?
    ((tl >= 2) ? wr(s, 2053, next_st) : wr(s, 2051, 12)) :
  (kid >= 5 && kid <= 7) ?
    ((digs > 0) ? wr(s, 2053, next_st) : wr(s, 2051, 13)) :
  ((digs > 0 && nv >= 1 && nv <= 1000000) ? wr(s, 2053, next_st) : wr(s, 2051, 14));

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
  let nv = rd(s, 2058) in
  let digs = rd(s, 2061) in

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
       ((tl == 6 && th == 28307294) ?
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
     (kid >= 2 && kid <= 4 && b != 47) ? wr(s, 2051, 12) :
     (kid >= 5 && kid <= 7 && dig == 0) ? wr(s, 2051, 13) :
     (kid == 8 && dig == 0) ? wr(s, 2051, 14) :
     let init_nv = (dig == 1) ? (b - 48) : 0 in
     wr(wr(wr(wr(wr(wr(s, 2053, 7), 2054, hstep(0, b)), 2055, 1), 2057, 0), 2058, init_nv), 2061, dig)) :

  (st == 7) ?
    ((eol == 1) ? finish_val(s, kid, tl, th, fl, nv, digs, 0) :
     (ws == 1) ? finish_val(s, kid, tl, th, fl, nv, digs, 8) :
     (kid == 0 || kid == 1) ?
       wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1) :
     (kid >= 2 && kid <= 4) ?
       ((tl >= 96) ? wr(s, 2051, 12) : wr(s, 2055, tl + 1)) :
     (kid >= 5 && kid <= 7) ?
       ((fl == 0 && dig == 1) ? wr(wr(s, 2061, digs + 1), 2055, tl + 1) :
        (fl == 0 && is_size_suf(b) == 1) ? wr(wr(s, 2057, 1), 2055, tl + 1) :
        wr(s, 2051, 13)) :
     // kid == 8 (MaxFiles)
     ((dig == 1 && digs < 8) ? wr(wr(s, 2058, (nv * 10) + (b - 48)), 2061, digs + 1) :
      wr(s, 2051, 14))) :

  // st == 8 (AFTER_VAL)
  ((ws == 1) ? s :
   (eol == 1) ? wr(s, 2053, 0) :
   wr(s, 2051, empty_val_err(kid)));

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
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  wr(s8, 2048, 9);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 121) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 117) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 102) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 108) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 49) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 77) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 104) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 77) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 46) in
  let s43 = wr(s42, 1067, 107) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 121) in
  let s46 = wr(s45, 1070, 10) in
  wr(s46, 2048, 47);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
  let s47 = wr(s46, 1071, 114) in
  let s48 = wr(s47, 1072, 46) in
  let s49 = wr(s48, 1073, 112) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 109) in
  let s52 = wr(s51, 1076, 10) in
  wr(s52, 2048, 53);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 53) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 50) in
  let s19 = wr(s18, 1043, 75) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 50) in
  let s17 = wr(s16, 1041, 53) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 112) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 52) in
  let s19 = wr(s18, 1043, 71) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 70) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 83) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 122) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 52) in
  let s19 = wr(s18, 1043, 56) in
  let s20 = wr(s19, 1044, 53) in
  let s21 = wr(s20, 1045, 55) in
  let s22 = wr(s21, 1046, 54) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 70) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 70) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 48) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c18(s:ints, _u:int) -> ints =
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
  let s16 = wr(s15, 1040, 82) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 93) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 83) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 61) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 10) in
  let s33 = wr(s32, 1057, 35) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 105) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 13) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 77) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 104) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 13) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 77) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 120) in
  let s29 = wr(s28, 1053, 70) in
  let s30 = wr(s29, 1054, 105) in
  let s31 = wr(s30, 1055, 108) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 53) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 13) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 91) in
  let s3 = wr(s2, 1027, 82) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 93) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 10) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 77) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 120) in
  let s18 = wr(s17, 1042, 85) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 50) in
  let s26 = wr(s25, 1050, 56) in
  let s27 = wr(s26, 1051, 77) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 83) in
  let s18 = wr(s17, 1042, 112) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 77) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 100) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 104) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 10) in
  let s32 = wr(s31, 1056, 83) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 118) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 75) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 121) in
  let s41 = wr(s40, 1065, 70) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 108) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 61) in
  let s46 = wr(s45, 1070, 47) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 116) in
  let s49 = wr(s48, 1073, 99) in
  let s50 = wr(s49, 1074, 47) in
  let s51 = wr(s50, 1075, 106) in
  let s52 = wr(s51, 1076, 114) in
  let s53 = wr(s52, 1077, 46) in
  let s54 = wr(s53, 1078, 107) in
  let s55 = wr(s54, 1079, 101) in
  let s56 = wr(s55, 1080, 121) in
  let s57 = wr(s56, 1081, 10) in
  let s58 = wr(s57, 1082, 83) in
  let s59 = wr(s58, 1083, 101) in
  let s60 = wr(s59, 1084, 114) in
  let s61 = wr(s60, 1085, 118) in
  let s62 = wr(s61, 1086, 101) in
  let s63 = wr(s62, 1087, 114) in
  let s64 = wr(s63, 1088, 67) in
  let s65 = wr(s64, 1089, 101) in
  let s66 = wr(s65, 1090, 114) in
  let s67 = wr(s66, 1091, 116) in
  let s68 = wr(s67, 1092, 105) in
  let s69 = wr(s68, 1093, 102) in
  let s70 = wr(s69, 1094, 105) in
  let s71 = wr(s70, 1095, 99) in
  let s72 = wr(s71, 1096, 97) in
  let s73 = wr(s72, 1097, 116) in
  let s74 = wr(s73, 1098, 101) in
  let s75 = wr(s74, 1099, 70) in
  let s76 = wr(s75, 1100, 105) in
  let s77 = wr(s76, 1101, 108) in
  let s78 = wr(s77, 1102, 101) in
  let s79 = wr(s78, 1103, 61) in
  let s80 = wr(s79, 1104, 47) in
  let s81 = wr(s80, 1105, 101) in
  let s82 = wr(s81, 1106, 116) in
  let s83 = wr(s82, 1107, 99) in
  let s84 = wr(s83, 1108, 47) in
  let s85 = wr(s84, 1109, 106) in
  let s86 = wr(s85, 1110, 114) in
  let s87 = wr(s86, 1111, 46) in
  let s88 = wr(s87, 1112, 112) in
  let s89 = wr(s88, 1113, 101) in
  let s90 = wr(s89, 1114, 109) in
  let s91 = wr(s90, 1115, 10) in
  let s92 = wr(s91, 1116, 84) in
  let s93 = wr(s92, 1117, 114) in
  let s94 = wr(s93, 1118, 117) in
  let s95 = wr(s94, 1119, 115) in
  let s96 = wr(s95, 1120, 116) in
  let s97 = wr(s96, 1121, 101) in
  let s98 = wr(s97, 1122, 100) in
  let s99 = wr(s98, 1123, 67) in
  let s100 = wr(s99, 1124, 101) in
  let s101 = wr(s100, 1125, 114) in
  let s102 = wr(s101, 1126, 116) in
  let s103 = wr(s102, 1127, 105) in
  let s104 = wr(s103, 1128, 102) in
  let s105 = wr(s104, 1129, 105) in
  let s106 = wr(s105, 1130, 99) in
  let s107 = wr(s106, 1131, 97) in
  let s108 = wr(s107, 1132, 116) in
  let s109 = wr(s108, 1133, 101) in
  let s110 = wr(s109, 1134, 70) in
  let s111 = wr(s110, 1135, 105) in
  let s112 = wr(s111, 1136, 108) in
  let s113 = wr(s112, 1137, 101) in
  let s114 = wr(s113, 1138, 61) in
  let s115 = wr(s114, 1139, 47) in
  let s116 = wr(s115, 1140, 101) in
  let s117 = wr(s116, 1141, 116) in
  let s118 = wr(s117, 1142, 99) in
  let s119 = wr(s118, 1143, 47) in
  let s120 = wr(s119, 1144, 99) in
  let s121 = wr(s120, 1145, 97) in
  let s122 = wr(s121, 1146, 46) in
  let s123 = wr(s122, 1147, 112) in
  let s124 = wr(s123, 1148, 101) in
  let s125 = wr(s124, 1149, 109) in
  let s126 = wr(s125, 1150, 10) in
  let s127 = wr(s126, 1151, 77) in
  let s128 = wr(s127, 1152, 97) in
  let s129 = wr(s128, 1153, 120) in
  let s130 = wr(s129, 1154, 85) in
  let s131 = wr(s130, 1155, 115) in
  let s132 = wr(s131, 1156, 101) in
  let s133 = wr(s132, 1157, 61) in
  let s134 = wr(s133, 1158, 50) in
  let s135 = wr(s134, 1159, 71) in
  let s136 = wr(s135, 1160, 10) in
  let s137 = wr(s136, 1161, 75) in
  let s138 = wr(s137, 1162, 101) in
  let s139 = wr(s138, 1163, 101) in
  let s140 = wr(s139, 1164, 112) in
  let s141 = wr(s140, 1165, 70) in
  let s142 = wr(s141, 1166, 114) in
  let s143 = wr(s142, 1167, 101) in
  let s144 = wr(s143, 1168, 101) in
  let s145 = wr(s144, 1169, 61) in
  let s146 = wr(s145, 1170, 53) in
  let s147 = wr(s146, 1171, 48) in
  let s148 = wr(s147, 1172, 48) in
  let s149 = wr(s148, 1173, 77) in
  let s150 = wr(s149, 1174, 10) in
  let s151 = wr(s150, 1175, 77) in
  let s152 = wr(s151, 1176, 97) in
  let s153 = wr(s152, 1177, 120) in
  let s154 = wr(s153, 1178, 70) in
  let s155 = wr(s154, 1179, 105) in
  let s156 = wr(s155, 1180, 108) in
  let s157 = wr(s156, 1181, 101) in
  let s158 = wr(s157, 1182, 83) in
  let s159 = wr(s158, 1183, 105) in
  let s160 = wr(s159, 1184, 122) in
  let s161 = wr(s160, 1185, 101) in
  let s162 = wr(s161, 1186, 61) in
  let s163 = wr(s162, 1187, 49) in
  let s164 = wr(s163, 1188, 48) in
  let s165 = wr(s164, 1189, 48) in
  let s166 = wr(s165, 1190, 77) in
  let s167 = wr(s166, 1191, 10) in
  let s168 = wr(s167, 1192, 77) in
  let s169 = wr(s168, 1193, 97) in
  let s170 = wr(s169, 1194, 120) in
  let s171 = wr(s170, 1195, 70) in
  let s172 = wr(s171, 1196, 105) in
  let s173 = wr(s172, 1197, 108) in
  let s174 = wr(s173, 1198, 101) in
  let s175 = wr(s174, 1199, 115) in
  let s176 = wr(s175, 1200, 61) in
  let s177 = wr(s176, 1201, 49) in
  let s178 = wr(s177, 1202, 48) in
  let s179 = wr(s178, 1203, 48) in
  let s180 = wr(s179, 1204, 10) in
  wr(s180, 2048, 181);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 0) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 108) in
  let s14 = wr(s13, 1038, 61) in
  let s15 = wr(s14, 1039, 121) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 121) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 27) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 121) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 127) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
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
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 121) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 83) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 121) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 82) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 93) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 83) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 121) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 91) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 93) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 121) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 121) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 77) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 117) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 77) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 46) in
  let s30 = wr(s29, 1054, 107) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 121) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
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
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 90) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 112) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 70) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 70) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 48) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 48) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1246907732), 1, p), 2, t), 3, ok), 4, e);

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
  let t37 = run_case(load_c37(t36, 0), 37, 10) in
  let t38 = run_case(load_c38(t37, 0), 38, 11) in
  let t39 = run_case(load_c39(t38, 0), 39, 11) in
  let t40 = run_case(load_c40(t39, 0), 40, 12) in
  let t41 = run_case(load_c41(t40, 0), 41, 12) in
  let t42 = run_case(load_c42(t41, 0), 42, 13) in
  let t43 = run_case(load_c43(t42, 0), 43, 13) in
  let t44 = run_case(load_c44(t43, 0), 44, 14) in
  let t45 = run_case(load_c45(t44, 0), 45, 14) in
  finalize(t45);
