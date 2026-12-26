// Pure-GS zero-libc .dockerignore pattern syntax validator gate.
// Strictly synthetic test vectors; flat iterate; linear s:ints.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4449474E ("DIGN"), pass_count, total_tests=44, ok_flag, err_flag]
//   16..59     : per-test actual error code (0=valid, 1..14=error)
//   1024..1279 : scratch .dockerignore input buffer (max 256 bytes)
//   2048..2062 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// State slots:
// 2048: len, 2051: err, 2052: pat_count, 2053: st,
// 2054: star_run, 2055: dot_run, 2056: comp_start, 2057: prev_b, 2058: cls_len
// 2059: pass_count, 2060: total_count
//
// States (st):
//   0 = SOL (skip leading whitespace)
//   1 = COMMENT (skip until EOL)
//   2 = AFTER_NEG (saw '!' at SOL)
//   3 = BODY (normal pattern body)
//   4 = IN_CLS (inside '[...]')
//   5 = ESC (after '\' in BODY)
//   6 = ESC_CLS (after '\' in IN_CLS)
//   7 = AFTER_ROOT_SLASH (saw leading '/' or '!/')
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_PATTERN, 5=EMPTY_NEG, 6=DOUBLE_NEG,
//   7=BAD_GLOB, 8=UNCLOSED_CLASS, 9=EMPTY_CLASS, 10=UNMATCHED_CLOSE,
//   11=TRAILING_ESC, 12=TRAVERSAL, 13=DOUBLE_SLASH, 14=BAD_ROOT

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :
  let st = rd(s, 2053) in
  let star = rd(s, 2054) in
  let dot = rd(s, 2055) in
  let cstart = rd(s, 2056) in
  let prev = rd(s, 2057) in
  let clen = rd(s, 2058) in
  let pc = rd(s, 2052) in

  // Compute err, new_st, new_star, new_dot, new_cstart, new_clen, inc_pc purely as ints
  let e =
    (st == 2 && b == 33) ? 6 :
    (st == 2 && (is_ws(b) == 1 || is_eol(b) == 1)) ? 5 :
    (st == 7 && is_eol(b) == 1) ? 14 :
    (st == 7 && b == 47) ? 13 :
    (st == 3 && b == 42 && star >= 2) ? 7 :
    (st == 3 && b == 93) ? 10 :
    (st == 3 && b == 47 && prev == 47) ? 13 :
    (st == 3 && dot == 2 && (b == 47 || is_eol(b) == 1)) ? 12 :
    (st == 4 && is_eol(b) == 1) ? 8 :
    (st == 4 && b == 93 && clen == 0) ? 9 :
    (st == 5 && is_eol(b) == 1) ? 11 :
    (st == 6 && is_eol(b) == 1) ? 8 :
    0 in

  let nst =
    (st == 0) ?
      ((is_ws(b) == 1 || is_eol(b) == 1) ? 0 :
       (b == 35) ? 1 :
       (b == 33) ? 2 :
       (b == 47) ? 7 :
       (b == 91) ? 4 :
       (b == 92) ? 5 : 3) :
    (st == 1) ? (is_eol(b) == 1 ? 0 : 1) :
    (st == 2) ?
      ((b == 47) ? 7 :
       (b == 91) ? 4 :
       (b == 92) ? 5 : 3) :
    (st == 7) ?
      ((b == 91) ? 4 :
       (b == 92) ? 5 : 3) :
    (st == 3) ?
      (is_eol(b) == 1 ? 0 :
       (b == 91) ? 4 :
       (b == 92) ? 5 : 3) :
    (st == 4) ?
      ((b == 93) ? 3 :
       (b == 92) ? 6 : 4) :
    (st == 5) ? 3 :
    (st == 6) ? 4 : 0 in

  let inc_pc = ((st == 3 || st == 7) && is_eol(b) == 1 && e == 0) ? 1 : 0 in

  let nstar =
    (is_eol(b) == 1) ? 0 :
    ((st == 0 || st == 2 || st == 7 || st == 3) && b == 42) ? (star + 1) :
    0 in

  let ndot =
    (is_eol(b) == 1) ? 0 :
    ((st == 0 || st == 2 || st == 7) && b == 46) ? 1 :
    (st == 3 && cstart == 1 && b == 46) ? 1 :
    (st == 3 && dot == 1 && b == 46) ? 2 :
    (st == 3 && dot == 2 && b == 46) ? 3 :
    0 in

  let ncstart =
    (is_eol(b) == 1) ? 1 :
    (b == 47) ? 1 : 0 in

  let nclen =
    (nst == 4 && st != 4 && st != 6) ? 0 :
    (st == 4 && b != 93 && b != 92) ? (clen + 1) :
    (st == 6) ? (clen + 1) : 0 in

  let s1 = (e != 0) ? wr(s, 2051, e) : s in
  let s2 = wr(s1, 2053, nst) in
  let s3 = wr(s2, 2054, nstar) in
  let s4 = wr(s3, 2055, ndot) in
  let s5 = wr(s4, 2056, ncstart) in
  let s6 = wr(s5, 2057, b) in
  let s7 = wr(s6, 2058, nclen) in
  (inc_pc == 1) ? wr(s7, 2052, pc + 1) : s7;

fn validate_buf(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len == 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let s1 = wr(wr(wr(wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 1), 2057, 0), 2058, 0) in
  let s2 = iterate(step_byte, 257, s1, len) in
  let e = rd(s2, 2051) in
  let pc = rd(s2, 2052) in
  (e != 0) ? s2 :
  (pc == 0) ? wr(s2, 2051, 4) : s2;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let sv = validate_buf(s) in
  let got = rd(sv, 2051) in
  let ok = (got == exp) ? 1 : 0 in
  let p = rd(sv, 2059) in
  let t = rd(sv, 2060) in
  wr(wr(wr(sv, 2059, p + ok), 2060, t + 1), 16 + idx, got);

fn load_c0(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 110) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 100) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 117) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 115) in
  wr(s11, 2048, 12);

fn load_c1(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 110) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 100) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 117) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 47) in
  wr(s12, 2048, 13);

fn load_c2(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 46) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 103) in
  wr(s4, 2048, 5);

fn load_c3(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 42) in
  let s2 = wr(s1, 1026, 47) in
  let s3 = wr(s2, 1027, 42) in
  let s4 = wr(s3, 1028, 46) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 109) in
  let s7 = wr(s6, 1031, 112) in
  wr(s7, 2048, 8);

fn load_c4(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 42) in
  let s2 = wr(s1, 1026, 47) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 99) in
  let s6 = wr(s5, 1030, 104) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 47) in
  wr(s8, 2048, 9);

fn load_c5(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 116) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 63) in
  let s5 = wr(s4, 1029, 46) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 120) in
  let s8 = wr(s7, 1032, 116) in
  wr(s8, 2048, 9);

fn load_c6(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 98) in
  let s1 = wr(s0, 1025, 117) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 108) in
  let s4 = wr(s3, 1028, 100) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 91) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 45) in
  let s9 = wr(s8, 1033, 122) in
  let s10 = wr(s9, 1034, 93) in
  let s11 = wr(s10, 1035, 42) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 111) in
  wr(s13, 2048, 14);

fn load_c7(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 108) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 103) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 91) in
  let s6 = wr(s5, 1030, 33) in
  let s7 = wr(s6, 1031, 48) in
  let s8 = wr(s7, 1032, 45) in
  let s9 = wr(s8, 1033, 57) in
  let s10 = wr(s9, 1034, 93) in
  let s11 = wr(s10, 1035, 42) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 108) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 103) in
  wr(s15, 2048, 16);

fn load_c8(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  let s1 = wr(s0, 1025, 82) in
  let s2 = wr(s1, 1026, 69) in
  let s3 = wr(s2, 1027, 65) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 46) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 100) in
  wr(s9, 2048, 10);

fn load_c9(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  let s1 = wr(s0, 1025, 47) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 112) in
  let s5 = wr(s4, 1029, 111) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 110) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 102) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 120) in
  let s19 = wr(s18, 1043, 116) in
  wr(s19, 2048, 20);

fn load_c10(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 42) in
  let s2 = wr(s1, 1026, 47) in
  let s3 = wr(s2, 1027, 110) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 10) in
  let s16 = wr(s15, 1040, 33) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 100) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 95) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 111) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 117) in
  let s30 = wr(s29, 1054, 108) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);

fn load_c11(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 103) in
  let s4 = wr(s3, 1028, 110) in
  let s5 = wr(s4, 1029, 111) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 98) in
  let s10 = wr(s9, 1034, 117) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 102) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 99) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 115) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 47) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

fn load_c12(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 13) in
  let s1 = wr(s0, 1025, 10) in
  let s2 = wr(s1, 1026, 46) in
  let s3 = wr(s2, 1027, 103) in
  let s4 = wr(s3, 1028, 105) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 13) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 46) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 13) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);

fn load_c13(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 102) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 47) in
  let s4 = wr(s3, 1028, 98) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 98) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 122) in
  wr(s10, 2048, 11);

fn load_c14(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 45) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 108) in
  let s9 = wr(s8, 1033, 121) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 120) in
  let s13 = wr(s12, 1037, 116) in
  wr(s13, 2048, 14);

fn load_c15(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 47) in
  let s4 = wr(s3, 1028, 42) in
  let s5 = wr(s4, 1029, 42) in
  let s6 = wr(s5, 1030, 47) in
  let s7 = wr(s6, 1031, 42) in
  let s8 = wr(s7, 1032, 46) in
  let s9 = wr(s8, 1033, 103) in
  let s10 = wr(s9, 1034, 111) in
  wr(s10, 2048, 11);

fn load_c16(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 102) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 92) in
  let s5 = wr(s4, 1029, 42) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 120) in
  let s13 = wr(s12, 1037, 116) in
  wr(s13, 2048, 14);

fn load_c17(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 92) in
  let s4 = wr(s3, 1028, 91) in
  let s5 = wr(s4, 1029, 49) in
  let s6 = wr(s5, 1030, 92) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 46) in
  let s9 = wr(s8, 1033, 109) in
  let s10 = wr(s9, 1034, 100) in
  wr(s10, 2048, 11);

fn load_c18(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 46) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 114) in
  let s5 = wr(s4, 1029, 46) in
  let s6 = wr(s5, 1030, 103) in
  let s7 = wr(s6, 1031, 122) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 33) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 46) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 46) in
  let s22 = wr(s21, 1046, 103) in
  let s23 = wr(s22, 1047, 122) in
  wr(s23, 2048, 24);

fn load_c19(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 63) in
  let s2 = wr(s1, 1026, 98) in
  let s3 = wr(s2, 1027, 63) in
  let s4 = wr(s3, 1028, 99) in
  wr(s4, 2048, 5);

fn load_c20(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 10) in
  let s4 = wr(s3, 1028, 35) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 99) in
  let s7 = wr(s6, 1031, 111) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 109) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 10) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 42) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

fn load_c21(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 99) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 118) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 114) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 103) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 68) in
  let s12 = wr(s11, 1036, 83) in
  let s13 = wr(s12, 1037, 95) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 10) in
  let s20 = wr(s19, 1044, 42) in
  let s21 = wr(s20, 1045, 46) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 119) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);

fn load_c22(s:ints, _d:int) -> ints =
  wr(s, 2048, 0);

fn load_c23(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 46) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 103) in
  let s5 = wr(s4, 1029, 0) in
  wr(s5, 2048, 6);

fn load_c24(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 7) in
  let s1 = wr(s0, 1025, 116) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 47) in
  wr(s4, 2048, 5);

fn load_c25(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 127) in
  wr(s5, 2048, 6);

fn load_c26(s:ints, _d:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);

fn load_c27(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 10) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 13) in
  let s4 = wr(s3, 1028, 10) in
  let s5 = wr(s4, 1029, 9) in
  let s6 = wr(s5, 1030, 10) in
  wr(s6, 2048, 7);

fn load_c28(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  wr(s0, 2048, 1);

fn load_c29(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 32) in
  let s4 = wr(s3, 1028, 10) in
  wr(s4, 2048, 5);

fn load_c30(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  let s1 = wr(s0, 1025, 33) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 111) in
  wr(s4, 2048, 5);

fn load_c31(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 42) in
  let s1 = wr(s0, 1025, 42) in
  let s2 = wr(s1, 1026, 42) in
  wr(s2, 2048, 3);

fn load_c32(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 47) in
  let s4 = wr(s3, 1028, 42) in
  let s5 = wr(s4, 1029, 42) in
  let s6 = wr(s5, 1030, 42) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 98) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 114) in
  wr(s10, 2048, 11);

fn load_c33(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 102) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 91) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 98) in
  let s7 = wr(s6, 1031, 99) in
  wr(s7, 2048, 8);

fn load_c34(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 45) in
  let s3 = wr(s2, 1027, 122) in
  wr(s3, 2048, 4);

fn load_c35(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 102) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 91) in
  let s5 = wr(s4, 1029, 93) in
  wr(s5, 2048, 6);

fn load_c36(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 102) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 93) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 109) in
  let s8 = wr(s7, 1032, 101) in
  wr(s8, 2048, 9);

fn load_c37(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 116) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 105) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 103) in
  let s8 = wr(s7, 1032, 92) in
  wr(s8, 2048, 9);

fn load_c38(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 46) in
  let s1 = wr(s0, 1025, 46) in
  let s2 = wr(s1, 1026, 47) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 99) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 116) in
  wr(s8, 2048, 9);

fn load_c39(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 47) in
  let s2 = wr(s1, 1026, 46) in
  let s3 = wr(s2, 1027, 46) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 98) in
  wr(s5, 2048, 6);

fn load_c40(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 46) in
  let s1 = wr(s0, 1025, 46) in
  wr(s1, 2048, 2);

fn load_c41(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 102) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 47) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 98) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 114) in
  wr(s7, 2048, 8);

fn load_c42(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  wr(s0, 2048, 1);

fn load_c43(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 33) in
  let s1 = wr(s0, 1025, 47) in
  wr(s1, 2048, 2);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1145653070), 1, p), 2, t), 3, ok), 4, e);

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
  let t23 = run_case(load_c23(t22, 0), 23, 3) in
  let t24 = run_case(load_c24(t23, 0), 24, 3) in
  let t25 = run_case(load_c25(t24, 0), 25, 3) in
  let t26 = run_case(load_c26(t25, 0), 26, 4) in
  let t27 = run_case(load_c27(t26, 0), 27, 4) in
  let t28 = run_case(load_c28(t27, 0), 28, 5) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 6) in
  let t31 = run_case(load_c31(t30, 0), 31, 7) in
  let t32 = run_case(load_c32(t31, 0), 32, 7) in
  let t33 = run_case(load_c33(t32, 0), 33, 8) in
  let t34 = run_case(load_c34(t33, 0), 34, 8) in
  let t35 = run_case(load_c35(t34, 0), 35, 9) in
  let t36 = run_case(load_c36(t35, 0), 36, 10) in
  let t37 = run_case(load_c37(t36, 0), 37, 11) in
  let t38 = run_case(load_c38(t37, 0), 38, 12) in
  let t39 = run_case(load_c39(t38, 0), 39, 12) in
  let t40 = run_case(load_c40(t39, 0), 40, 12) in
  let t41 = run_case(load_c41(t40, 0), 41, 13) in
  let t42 = run_case(load_c42(t41, 0), 42, 14) in
  let t43 = run_case(load_c43(t42, 0), 43, 14) in
  finalize(t43);
