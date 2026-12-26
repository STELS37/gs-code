// Pure-GS zero-libc systemd.preset(5) *.preset policy validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x50525354 ("PRST"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..9=error)
//   1024..1279 : scratch *.preset input buffer (max 256 bytes)
//   2048..2069 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_alnum(b:int) -> int =
  let c = ((b >= 65 && b <= 90) ? 1 : 0) + ((b >= 97 && b <= 122) ? 1 : 0) + ((b >= 48 && b <= 57) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_pat_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 46 || b == 95 || b == 45 || b == 64 || b == 42 || b == 63) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_inst_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 46 || b == 95 || b == 45 || b == 64) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

// State slots:
//   2048: len, 2051: err, 2052: entry_cnt, 2053: st
//   2054: th, 2055: tl, 2056: verb (1=enable, 2=disable), 2057: prev_dot
//   2059: pass_count, 2060: total_count
//
// States (st):
//   0=SOL, 1=COMMENT, 2=VERB, 3=WAIT_PAT, 4=PAT, 5=AFTER_PAT, 6=INST
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_ENTRY, 5=BAD_VERB,
//   6=MISSING_PATTERN, 7=BAD_PATTERN, 8=DISABLE_EXTRA, 9=BAD_INSTANCE

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :

  let ec = rd(s, 2052) in
  let st = rd(s, 2053) in
  let th = rd(s, 2054) in
  let tl = rd(s, 2055) in
  let vb = rd(s, 2056) in
  let pd = rd(s, 2057) in

  let ws = is_ws(b) in
  let eol = is_eol(b) in

  (st == 0) ?
    ((ws == 1 || eol == 1) ? s :
     (b == 35 || b == 59) ? wr(s, 2053, 1) :
     wr(wr(wr(s, 2053, 2), 2054, hstep(0, b)), 2055, 1)) :

  (st == 1) ?
    ((eol == 1) ? wr(s, 2053, 0) : s) :

  // st == 2: VERB
  (st == 2) ?
    ((ws == 1) ?
       ((tl == 6 && th == 9777938) ? wr(wr(s, 2056, 1), 2053, 3) :
        (tl == 7 && th == 27247583) ? wr(wr(s, 2056, 2), 2053, 3) :
        wr(s, 2051, 5)) :
     (eol == 1) ?
       ((tl == 6 && th == 9777938) ? wr(s, 2051, 6) :
        (tl == 7 && th == 27247583) ? wr(s, 2051, 6) :
        wr(s, 2051, 5)) :
     (tl >= 16) ? wr(s, 2051, 5) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  // st == 3: WAIT_PAT
  (st == 3) ?
    ((ws == 1) ? s :
     (eol == 1) ? wr(s, 2051, 6) :
     (is_pat_ch(b) == 0) ? wr(s, 2051, 7) :
     let is_dot = (b == 46) ? 1 : 0 in
     wr(wr(wr(wr(s, 2053, 4), 2055, 1), 2057, is_dot), 2052, ec + 1)) :

  // st == 4: PAT
  (st == 4) ?
    ((ws == 1) ? wr(s, 2053, 5) :
     (eol == 1) ? wr(s, 2053, 0) :
     (is_pat_ch(b) == 0 || tl >= 96) ? wr(s, 2051, 7) :
     (b == 46 && pd == 1) ? wr(s, 2051, 7) :
     let is_dot = (b == 46) ? 1 : 0 in
     wr(wr(s, 2055, tl + 1), 2057, is_dot)) :

  // st == 5: AFTER_PAT
  (st == 5) ?
    ((ws == 1) ? s :
     (eol == 1) ? wr(s, 2053, 0) :
     (vb == 2) ? wr(s, 2051, 8) :
     (is_inst_ch(b) == 0) ? wr(s, 2051, 9) :
     wr(wr(s, 2053, 6), 2055, 1)) :

  // st == 6: INST
  ((ws == 1) ? wr(s, 2053, 5) :
   (eol == 1) ? wr(s, 2053, 0) :
   (is_inst_ch(b) == 0 || tl >= 64) ? wr(s, 2051, 9) :
   wr(s, 2055, tl + 1));

fn reset_state(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 0), 2057, 0);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  let ec = rd(r1, 2052) in
  (ec == 0) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2059) in
  let t = rd(v, 2060) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2059, np), 2060, t + 1);

fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 118) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 99) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 42) in
  let s9 = wr(s8, 1033, 10) in
  wr(s9, 2048, 10);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 42) in
  let s8 = wr(s7, 1032, 10) in
  wr(s8, 2048, 9);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 42) in
  let s8 = wr(s7, 1032, 46) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 99) in
  let s12 = wr(s11, 1036, 107) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 121) in
  let s10 = wr(s9, 1034, 63) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 103) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 121) in
  let s12 = wr(s11, 1036, 64) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 118) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 103) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 121) in
  let s12 = wr(s11, 1036, 64) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 118) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 121) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 50) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 112) in
  let s9 = wr(s8, 1033, 112) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 45) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 112) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 98) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 99) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 46) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 118) in
  let s36 = wr(s35, 1060, 105) in
  let s37 = wr(s36, 1061, 99) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 10) in
  let s40 = wr(s39, 1064, 100) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 98) in
  let s45 = wr(s44, 1069, 108) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 32) in
  let s48 = wr(s47, 1072, 42) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 9) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 9) in
  let s8 = wr(s7, 1032, 99) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 99) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 100) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 102) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 117) in
  let s7 = wr(s6, 1031, 108) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 98) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 121) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 109) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 45) in
  let s32 = wr(s31, 1056, 106) in
  let s33 = wr(s32, 1057, 111) in
  let s34 = wr(s33, 1058, 117) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 100) in
  let s40 = wr(s39, 1064, 46) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 114) in
  let s44 = wr(s43, 1068, 118) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 99) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 10) in
  wr(s48, 2048, 49);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 59) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 105) in
  let s6 = wr(s5, 1030, 99) in
  let s7 = wr(s6, 1031, 111) in
  let s8 = wr(s7, 1032, 108) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 99) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 109) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 10) in
  let s20 = wr(s19, 1044, 100) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 42) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 13) in
  let s20 = wr(s19, 1044, 10) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 98) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 42) in
  let s30 = wr(s29, 1054, 13) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 10) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 9) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 10) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 98) in
  let s10 = wr(s9, 1034, 108) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 98) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 46) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 118) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 110) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 98) in
  let s7 = wr(s6, 1031, 108) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 104) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 118) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 99) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  wr(s18, 2048, 19);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 42) in
  wr(s8, 2048, 9);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 109) in
  let s8 = wr(s7, 1032, 121) in
  let s9 = wr(s8, 1033, 95) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 112) in
  let s13 = wr(s12, 1037, 45) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 46) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 103) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 46) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 97) in
  let s18 = wr(s17, 1042, 98) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 46) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 104) in
  let s28 = wr(s27, 1052, 10) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 98) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 99) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 105) in
  let s41 = wr(s40, 1065, 99) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 10) in
  let s44 = wr(s43, 1068, 100) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 115) in
  let s47 = wr(s46, 1071, 97) in
  let s48 = wr(s47, 1072, 98) in
  let s49 = wr(s48, 1073, 108) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 32) in
  let s52 = wr(s51, 1076, 100) in
  let s53 = wr(s52, 1077, 46) in
  let s54 = wr(s53, 1078, 109) in
  let s55 = wr(s54, 1079, 111) in
  let s56 = wr(s55, 1080, 117) in
  let s57 = wr(s56, 1081, 110) in
  let s58 = wr(s57, 1082, 116) in
  let s59 = wr(s58, 1083, 10) in
  wr(s59, 2048, 60);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 0) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 99) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 27) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 127) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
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
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 119) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 100) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 118) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 99) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 109) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 107) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 104) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 46) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 118) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 99) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 69) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 65) in
  let s3 = wr(s2, 1027, 66) in
  let s4 = wr(s3, 1028, 76) in
  let s5 = wr(s4, 1029, 69) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 10) in
  wr(s6, 2048, 7);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 10) in
  wr(s9, 2048, 10);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 9) in
  let s8 = wr(s7, 1032, 10) in
  wr(s8, 2048, 9);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 118) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 46) in
  let s8 = wr(s7, 1032, 46) in
  let s9 = wr(s8, 1033, 102) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 99) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 49) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 118) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 33) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 104) in
  let s11 = wr(s10, 1035, 100) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 99) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 103) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 121) in
  let s13 = wr(s12, 1037, 64) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 118) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 99) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 121) in
  let s26 = wr(s25, 1050, 49) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 42) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 42) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 98) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 33) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 101) in
  let s1 = wr(s0, 1025, 110) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 98) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 59) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1347572564), 1, p), 2, t), 3, ok), 4, e);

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
  let t34 = run_case(load_c34(t33, 0), 34, 6) in
  let t35 = run_case(load_c35(t34, 0), 35, 6) in
  let t36 = run_case(load_c36(t35, 0), 36, 7) in
  let t37 = run_case(load_c37(t36, 0), 37, 7) in
  let t38 = run_case(load_c38(t37, 0), 38, 7) in
  let t39 = run_case(load_c39(t38, 0), 39, 7) in
  let t40 = run_case(load_c40(t39, 0), 40, 8) in
  let t41 = run_case(load_c41(t40, 0), 41, 8) in
  let t42 = run_case(load_c42(t41, 0), 42, 9) in
  let t43 = run_case(load_c43(t42, 0), 43, 9) in
  let t44 = run_case(load_c44(t43, 0), 44, 9) in
  let t45 = run_case(load_c45(t44, 0), 45, 9) in
  finalize(t45);
