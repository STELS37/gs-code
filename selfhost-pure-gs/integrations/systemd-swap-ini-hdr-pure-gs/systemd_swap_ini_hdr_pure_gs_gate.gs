// Pure-GS zero-libc systemd .swap unit INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x53575055 ("SWPU"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..14=error)
//   1024..1279 : scratch .swap unit input buffer (max 256 bytes)
//   2048..2069 : FSM state slots
//   2100..2102 : seen section flags (0=Unit, 1=Swap, 2=Install)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(len:int, h:int) -> int =
  ((len == 4 && h == 2641316)) ? 0 :
  ((len == 4 && h == 2590131)) ? 1 :
  ((len == 7 && h == 31978056)) ? 2 :
  -1;

fn lookup_key(len:int, h:int) -> int =
  ((len == 11 && h == 30245172)) ? 0 :
  ((len == 5 && h == 29627875)) ? 1 :
  ((len == 8 && h == 9779400)) ? 2 :
  ((len == 6 && h == 6239388)) ? 3 :
  ((len == 4 && h == 2694884)) ? 4 :
  ((len == 8 && h == 9158717)) ? 5 :
  ((len == 7 && h == 12610514)) ? 6 :
  ((len == 10 && h == 3696845)) ? 7 :
  ((len == 7 && h == 14205075)) ? 8 :
  ((len == 8 && h == 20308097)) ? 9 :
  ((len == 10 && h == 2761112)) ? 10 :
  -1;

fn key_ok_for_sec(sec:int, kid:int) -> int =
  (sec == 0 && kid >= 0 && kid <= 3) ? 1 :
  (sec == 1 && kid >= 4 && kid <= 8) ? 1 :
  (sec == 2 && kid >= 9 && kid <= 10) ? 1 :
  0;

fn is_discard(len:int, h:int) -> int =
  let c = ((len == 4 && h == 3387192) ? 1 : 0) + ((len == 4 && h == 3415681) ? 1 : 0) + ((len == 5 && h == 5763129) ? 1 : 0) + ((len == 4 && h == 3029889) ? 1 : 0) + ((len == 3 && h == 119527) ? 1 : 0) + ((len == 2 && h == 3521) ? 1 : 0) + ((len == 4 && h == 3569038) ? 1 : 0) + ((len == 5 && h == 30087537) ? 1 : 0) + ((len == 1 && h == 48) ? 1 : 0) + ((len == 1 && h == 49) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn is_dunit(len:int, h:int) -> int =
  let c = ((len == 1 && h == 115) ? 1 : 0) + ((len == 3 && h == 113745) ? 1 : 0) + ((len == 1 && h == 109) ? 1 : 0) + ((len == 3 && h == 108114) ? 1 : 0) + ((len == 1 && h == 104) ? 1 : 0) + ((len == 2 && h == 3338) ? 1 : 0) + ((len == 1 && h == 100) ? 1 : 0) + ((len == 2 && h == 3494) ? 1 : 0) + ((len == 2 && h == 3742) ? 1 : 0) in
  (c > 0) ? 1 : 0;

fn empty_val_err(kid:int) -> int =
  (kid == 4) ? 10 :
  (kid == 5) ? 11 :
  (kid == 7) ? 12 :
  (kid == 8) ? 13 :
  14;

// State slots:
//   2048: len, 2051: err, 2052: cur_sec (-1=none, 0=Unit, 1=Swap, 2=Install), 2053: st
//   2054: th, 2055: tl, 2056: cur_kid, 2057: neg_or_phase
//   2058: num_val, 2059: pass_count, 2060: total_count
//   2061: digs, 2062: unit_h, 2063: unit_l
//
// States (st):
//   0=SOL, 1=COMMENT, 2=SEC_NAME, 3=SEC_AFTER,
//   4=KEY, 5=WAIT_EQ, 6=WAIT_VAL, 7=VAL, 8=AFTER_VAL
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_SWAP_SEC, 5=BAD_SECTION,
//   6=DUP_SECTION, 7=KEY_OUTSIDE, 8=MISSING_EQ, 9=UNKNOWN_KEY,
//   10=BAD_WHAT, 11=BAD_PRIORITY, 12=BAD_TIMEOUT, 13=BAD_DISCARD, 14=EMPTY_VAL

fn commit_sec(s:ints, sid:int) -> ints =
  (sid < 0) ? wr(s, 2051, 5) :
  let seen = rd(s, 2100 + sid) in
  (seen != 0) ? wr(s, 2051, 6) :
  wr(wr(wr(s, 2100 + sid, 1), 2052, sid), 2053, 3);

fn commit_key(s:ints, sec:int, kid:int, next_st:int) -> ints =
  (kid < 0 || key_ok_for_sec(sec, kid) == 0) ? wr(s, 2051, 9) :
  wr(wr(s, 2056, kid), 2053, next_st);

fn finish_val(s:ints, kid:int, tl:int, th:int, np:int, nv:int, digs:int, uh:int, ul:int, next_st:int) -> ints =
  (kid == 4) ? ((tl >= 2) ? wr(s, 2053, next_st) : wr(s, 2051, 10)) :
  (kid == 5) ?
    ((digs == 0) ? wr(s, 2051, 11) :
     let sv = (np == 1) ? (0 - nv) : nv in
     (sv >= -1 && sv <= 32767) ? wr(s, 2053, next_st) : wr(s, 2051, 11)) :
  (kid == 7) ?
    ((tl == 8 && th == 8875755) ? wr(s, 2053, next_st) :
     (digs > 0 && (ul == 0 || is_dunit(ul, uh) == 1)) ? wr(s, 2053, next_st) :
     wr(s, 2051, 12)) :
  (kid == 8) ?
    ((is_discard(tl, th) == 1) ? wr(s, 2053, next_st) : wr(s, 2051, 13)) :
  ((tl >= 1) ? wr(s, 2053, next_st) : wr(s, 2051, 14));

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
  let np = rd(s, 2057) in
  let nv = rd(s, 2058) in
  let digs = rd(s, 2061) in
  let uh = rd(s, 2062) in
  let ul = rd(s, 2063) in

  let ws = is_ws(b) in
  let eol = is_eol(b) in
  let dig = is_dig(b) in

  (st == 0) ?
    ((ws == 1 || eol == 1) ? s :
     (b == 35 || b == 59) ? wr(s, 2053, 1) :
     (b == 91) ? wr(wr(wr(s, 2053, 2), 2054, 0), 2055, 0) :
     (sec < 0) ? wr(s, 2051, 7) :
     (b == 61) ? wr(s, 2051, 9) :
     wr(wr(wr(s, 2053, 4), 2054, hstep(0, b)), 2055, 1)) :

  (st == 1) ?
    ((eol == 1) ? wr(s, 2053, 0) : s) :

  (st == 2) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (b == 93) ? commit_sec(s, lookup_sec(tl, th)) :
     (tl >= 24) ? wr(s, 2051, 5) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 3) ?
    ((eol == 1) ? wr(s, 2053, 0) :
     (ws == 1) ? s : wr(s, 2051, 5)) :

  (st == 4) ?
    ((eol == 1) ? wr(s, 2051, 8) :
     (ws == 1) ? commit_key(s, sec, lookup_key(tl, th), 5) :
     (b == 61) ? commit_key(s, sec, lookup_key(tl, th), 6) :
     (tl >= 32) ? wr(s, 2051, 9) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 5) ?
    ((ws == 1) ? s :
     (b == 61) ? wr(s, 2053, 6) :
     wr(s, 2051, 8)) :

  (st == 6) ?
    ((ws == 1) ? s :
     (eol == 1) ? wr(s, 2051, empty_val_err(kid)) :
     (kid == 4 && b != 47) ? wr(s, 2051, 10) :
     (kid == 5) ?
       ((b == 45) ? wr(wr(wr(wr(wr(s, 2053, 7), 2057, 1), 2058, 0), 2061, 0), 2055, 1) :
        (dig == 1) ? wr(wr(wr(wr(wr(s, 2053, 7), 2057, 0), 2058, b - 48), 2061, 1), 2055, 1) :
        wr(s, 2051, 11)) :
     wr(wr(wr(wr(wr(wr(wr(s, 2053, 7), 2054, hstep(0, b)), 2055, 1), 2057, 0), 2061, dig), 2062, 0), 2063, 0)) :

  (st == 7) ?
    ((eol == 1) ? finish_val(s, kid, tl, th, np, nv, digs, uh, ul, 0) :
     (kid == 4) ?
       ((ws == 1) ? finish_val(s, kid, tl, th, np, nv, digs, uh, ul, 8) :
        wr(s, 2055, tl + 1)) :
     (kid == 5) ?
       ((ws == 1) ? finish_val(s, kid, tl, th, np, nv, digs, uh, ul, 8) :
        (dig == 1 && digs < 6) ? wr(wr(s, 2058, (nv * 10) + (b - 48)), 2061, digs + 1) :
        wr(s, 2051, 11)) :
     (kid == 7) ?
       ((ws == 1) ? finish_val(s, kid, tl, th, np, nv, digs, uh, ul, 8) :
        (digs > 0 && ul == 0 && dig == 1) ?
          wr(wr(s, 2061, digs + 1), 2055, tl + 1) :
        (digs > 0 && dig == 0 && ul < 8) ?
          wr(wr(wr(s, 2062, hstep(uh, b)), 2063, ul + 1), 2055, tl + 1) :
        (digs == 0 && dig == 0 && tl < 16) ?
          wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1) :
        wr(s, 2051, 12)) :
     (kid == 8) ?
       ((ws == 1) ? finish_val(s, kid, tl, th, np, nv, digs, uh, ul, 8) :
        wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :
     // text keys (allow spaces inside Description etc.)
     wr(s, 2055, tl + 1)) :

  // st == 8 (AFTER_VAL)
  ((ws == 1) ? s :
   (eol == 1) ? wr(s, 2053, 0) :
   wr(s, 2051, empty_val_err(kid)));

fn reset_state(s:ints) -> ints =
  let z = wr(wr(wr(s, 2100, 0), 2101, 0), 2102, 0) in
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(z, 2051, 0), 2052, -1), 2053, 0), 2054, 0), 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2061, 0), 2062, 0), 2063, 0);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  let swap_seen = rd(r1, 2101) in
  (swap_seen == 0) ? wr(r1, 2051, 4) : r1;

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
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 50) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 48) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 45) in
  let s32 = wr(s31, 1056, 49) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 51) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 55) in
  let s34 = wr(s33, 1058, 54) in
  let s35 = wr(s34, 1059, 55) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 49) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 48) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 79) in
  let s23 = wr(s22, 1047, 112) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 61) in
  let s38 = wr(s37, 1062, 111) in
  let s39 = wr(s38, 1063, 110) in
  let s40 = wr(s39, 1064, 99) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 44) in
  let s43 = wr(s42, 1067, 110) in
  let s44 = wr(s43, 1068, 111) in
  let s45 = wr(s44, 1069, 102) in
  let s46 = wr(s45, 1070, 97) in
  let s47 = wr(s46, 1071, 105) in
  let s48 = wr(s47, 1072, 108) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 51) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 57) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 50) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 105) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 102) in
  let s36 = wr(s35, 1060, 105) in
  let s37 = wr(s36, 1061, 110) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 121) in
  let s41 = wr(s40, 1065, 10) in
  wr(s41, 2048, 42);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 99) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 103) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 98) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 104) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 121) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 68) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 112) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 83) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 112) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 70) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 10) in
  let s29 = wr(s28, 1053, 65) in
  let s30 = wr(s29, 1054, 102) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 114) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 108) in
  let s36 = wr(s35, 1060, 111) in
  let s37 = wr(s36, 1061, 99) in
  let s38 = wr(s37, 1062, 97) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 45) in
  let s41 = wr(s40, 1065, 102) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 46) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 97) in
  let s46 = wr(s45, 1070, 114) in
  let s47 = wr(s46, 1071, 103) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 116) in
  let s50 = wr(s49, 1074, 10) in
  let s51 = wr(s50, 1075, 91) in
  let s52 = wr(s51, 1076, 83) in
  let s53 = wr(s52, 1077, 119) in
  let s54 = wr(s53, 1078, 97) in
  let s55 = wr(s54, 1079, 112) in
  let s56 = wr(s55, 1080, 93) in
  let s57 = wr(s56, 1081, 10) in
  let s58 = wr(s57, 1082, 87) in
  let s59 = wr(s58, 1083, 104) in
  let s60 = wr(s59, 1084, 97) in
  let s61 = wr(s60, 1085, 116) in
  let s62 = wr(s61, 1086, 61) in
  let s63 = wr(s62, 1087, 47) in
  let s64 = wr(s63, 1088, 115) in
  let s65 = wr(s64, 1089, 119) in
  let s66 = wr(s65, 1090, 97) in
  let s67 = wr(s66, 1091, 112) in
  let s68 = wr(s67, 1092, 102) in
  let s69 = wr(s68, 1093, 105) in
  let s70 = wr(s69, 1094, 108) in
  let s71 = wr(s70, 1095, 101) in
  let s72 = wr(s71, 1096, 10) in
  let s73 = wr(s72, 1097, 80) in
  let s74 = wr(s73, 1098, 114) in
  let s75 = wr(s74, 1099, 105) in
  let s76 = wr(s75, 1100, 111) in
  let s77 = wr(s76, 1101, 114) in
  let s78 = wr(s77, 1102, 105) in
  let s79 = wr(s78, 1103, 116) in
  let s80 = wr(s79, 1104, 121) in
  let s81 = wr(s80, 1105, 61) in
  let s82 = wr(s81, 1106, 49) in
  let s83 = wr(s82, 1107, 48) in
  let s84 = wr(s83, 1108, 10) in
  let s85 = wr(s84, 1109, 91) in
  let s86 = wr(s85, 1110, 73) in
  let s87 = wr(s86, 1111, 110) in
  let s88 = wr(s87, 1112, 115) in
  let s89 = wr(s88, 1113, 116) in
  let s90 = wr(s89, 1114, 97) in
  let s91 = wr(s90, 1115, 108) in
  let s92 = wr(s91, 1116, 108) in
  let s93 = wr(s92, 1117, 93) in
  let s94 = wr(s93, 1118, 10) in
  let s95 = wr(s94, 1119, 87) in
  let s96 = wr(s95, 1120, 97) in
  let s97 = wr(s96, 1121, 110) in
  let s98 = wr(s97, 1122, 116) in
  let s99 = wr(s98, 1123, 101) in
  let s100 = wr(s99, 1124, 100) in
  let s101 = wr(s100, 1125, 66) in
  let s102 = wr(s101, 1126, 121) in
  let s103 = wr(s102, 1127, 61) in
  let s104 = wr(s103, 1128, 115) in
  let s105 = wr(s104, 1129, 119) in
  let s106 = wr(s105, 1130, 97) in
  let s107 = wr(s106, 1131, 112) in
  let s108 = wr(s107, 1132, 46) in
  let s109 = wr(s108, 1133, 116) in
  let s110 = wr(s109, 1134, 97) in
  let s111 = wr(s110, 1135, 114) in
  let s112 = wr(s111, 1136, 103) in
  let s113 = wr(s112, 1137, 101) in
  let s114 = wr(s113, 1138, 116) in
  let s115 = wr(s114, 1139, 10) in
  wr(s115, 2048, 116);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 82) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 113) in
  let s10 = wr(s9, 1034, 117) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 121) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 46) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 103) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 10) in
  let s31 = wr(s30, 1055, 66) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 102) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 61) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 119) in
  let s40 = wr(s39, 1064, 97) in
  let s41 = wr(s40, 1065, 112) in
  let s42 = wr(s41, 1066, 46) in
  let s43 = wr(s42, 1067, 116) in
  let s44 = wr(s43, 1068, 97) in
  let s45 = wr(s44, 1069, 114) in
  let s46 = wr(s45, 1070, 103) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 116) in
  let s49 = wr(s48, 1073, 10) in
  let s50 = wr(s49, 1074, 91) in
  let s51 = wr(s50, 1075, 83) in
  let s52 = wr(s51, 1076, 119) in
  let s53 = wr(s52, 1077, 97) in
  let s54 = wr(s53, 1078, 112) in
  let s55 = wr(s54, 1079, 93) in
  let s56 = wr(s55, 1080, 10) in
  let s57 = wr(s56, 1081, 87) in
  let s58 = wr(s57, 1082, 104) in
  let s59 = wr(s58, 1083, 97) in
  let s60 = wr(s59, 1084, 116) in
  let s61 = wr(s60, 1085, 61) in
  let s62 = wr(s61, 1086, 47) in
  let s63 = wr(s62, 1087, 100) in
  let s64 = wr(s63, 1088, 101) in
  let s65 = wr(s64, 1089, 118) in
  let s66 = wr(s65, 1090, 47) in
  let s67 = wr(s66, 1091, 122) in
  let s68 = wr(s67, 1092, 114) in
  let s69 = wr(s68, 1093, 97) in
  let s70 = wr(s69, 1094, 109) in
  let s71 = wr(s70, 1095, 48) in
  let s72 = wr(s71, 1096, 10) in
  wr(s72, 2048, 73);
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 91) in
  let s23 = wr(s22, 1047, 73) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 93) in
  let s31 = wr(s30, 1055, 10) in
  let s32 = wr(s31, 1056, 82) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 113) in
  let s35 = wr(s34, 1059, 117) in
  let s36 = wr(s35, 1060, 105) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 100) in
  let s40 = wr(s39, 1064, 66) in
  let s41 = wr(s40, 1065, 121) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 109) in
  let s44 = wr(s43, 1068, 117) in
  let s45 = wr(s44, 1069, 108) in
  let s46 = wr(s45, 1070, 116) in
  let s47 = wr(s46, 1071, 105) in
  let s48 = wr(s47, 1072, 45) in
  let s49 = wr(s48, 1073, 117) in
  let s50 = wr(s49, 1074, 115) in
  let s51 = wr(s50, 1075, 101) in
  let s52 = wr(s51, 1076, 114) in
  let s53 = wr(s52, 1077, 46) in
  let s54 = wr(s53, 1078, 116) in
  let s55 = wr(s54, 1079, 97) in
  let s56 = wr(s55, 1080, 114) in
  let s57 = wr(s56, 1081, 103) in
  let s58 = wr(s57, 1082, 101) in
  let s59 = wr(s58, 1083, 116) in
  let s60 = wr(s59, 1084, 10) in
  wr(s60, 2048, 61);
fn load_c19(s:ints, _u:int) -> ints =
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
  let s16 = wr(s15, 1040, 83) in
  let s17 = wr(s16, 1041, 119) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 112) in
  let s20 = wr(s19, 1044, 93) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 87) in
  let s23 = wr(s22, 1047, 104) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 97) in
  let s31 = wr(s30, 1055, 112) in
  let s32 = wr(s31, 1056, 102) in
  let s33 = wr(s32, 1057, 105) in
  let s34 = wr(s33, 1058, 108) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 10) in
  let s37 = wr(s36, 1061, 35) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 97) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 108) in
  let s43 = wr(s42, 1067, 10) in
  wr(s43, 2048, 44);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 13) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 87) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 119) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 102) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 13) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 80) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 111) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 121) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 53) in
  let s34 = wr(s33, 1058, 13) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 91) in
  let s3 = wr(s2, 1027, 83) in
  let s4 = wr(s3, 1028, 119) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 112) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 10) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 87) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 102) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 32) in
  wr(s30, 2048, 31);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 0) in
  let s18 = wr(s17, 1042, 102) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 108) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 27) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 127) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 68) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 112) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 78) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 119) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 112) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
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
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 105) in
  let s6 = wr(s5, 1030, 99) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 87) in
  let s11 = wr(s10, 1035, 104) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 61) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 119) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 112) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 108) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 10) in
  let s6 = wr(s5, 1030, 87) in
  let s7 = wr(s6, 1031, 104) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 61) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 119) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 102) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 120) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 10) in
  let s13 = wr(s12, 1037, 87) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 112) in
  let s23 = wr(s22, 1047, 102) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 91) in
  let s23 = wr(s22, 1047, 83) in
  let s24 = wr(s23, 1048, 119) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 112) in
  let s27 = wr(s26, 1051, 93) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 87) in
  let s1 = wr(s0, 1025, 104) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 119) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 112) in
  let s10 = wr(s9, 1034, 102) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 91) in
  let s16 = wr(s15, 1040, 83) in
  let s17 = wr(s16, 1041, 119) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 112) in
  let s20 = wr(s19, 1044, 93) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 70) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 107) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 75) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 61) in
  let s15 = wr(s14, 1039, 49) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 119) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 102) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 10) in
  wr(s12, 2048, 13);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 45) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 51) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 55) in
  let s34 = wr(s33, 1058, 54) in
  let s35 = wr(s34, 1059, 56) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 104) in
  let s32 = wr(s31, 1056, 105) in
  let s33 = wr(s32, 1057, 103) in
  let s34 = wr(s33, 1058, 104) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 118) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 53) in
  let s34 = wr(s33, 1058, 121) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 83) in
  let s2 = wr(s1, 1026, 119) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 87) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 102) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 97) in
  let s31 = wr(s30, 1055, 108) in
  let s32 = wr(s31, 1056, 119) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 121) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 93) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 68) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 112) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 10) in
  let s20 = wr(s19, 1044, 91) in
  let s21 = wr(s20, 1045, 83) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 93) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 87) in
  let s28 = wr(s27, 1052, 104) in
  let s29 = wr(s28, 1053, 97) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 47) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 119) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 112) in
  let s37 = wr(s36, 1061, 102) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 10) in
  wr(s41, 2048, 42);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1398231125), 1, p), 2, t), 3, ok), 4, e);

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
  let t36 = run_case(load_c36(t35, 0), 36, 9) in
  let t37 = run_case(load_c37(t36, 0), 37, 10) in
  let t38 = run_case(load_c38(t37, 0), 38, 10) in
  let t39 = run_case(load_c39(t38, 0), 39, 11) in
  let t40 = run_case(load_c40(t39, 0), 40, 11) in
  let t41 = run_case(load_c41(t40, 0), 41, 11) in
  let t42 = run_case(load_c42(t41, 0), 42, 12) in
  let t43 = run_case(load_c43(t42, 0), 43, 12) in
  let t44 = run_case(load_c44(t43, 0), 44, 13) in
  let t45 = run_case(load_c45(t44, 0), 45, 14) in
  finalize(t45);
