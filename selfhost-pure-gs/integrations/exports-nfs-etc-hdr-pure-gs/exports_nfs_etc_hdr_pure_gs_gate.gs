// Pure-GS zero-libc Linux NFS /etc/exports export table validator gate.
// Flat iterate; linear s:ints.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x45585054 ("EXPT"), pass_count, total_tests=44, ok_flag, err_flag]
//   16..59     : per-test actual error code (0=valid, 1..13=error)
//   1024..1279 : scratch /etc/exports input buffer (max 256 bytes)
//   2048..2068 : FSM state slots
//   2100..2107 : seen export path hashes (max 8 entries)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn is_flag_opt(len:int, h:int) -> int =
  let fc = ((len == 2 && h == 15045) ? 1 : 0) + ((len == 2 && h == 15053) ? 1 : 0) + ((len == 4 && h == 260621455) ? 1 : 0) + ((len == 5 && h == 909826368) ? 1 : 0) + ((len == 6 && h == 327115304) ? 1 : 0) + ((len == 9 && h == 743532450) ? 1 : 0) + ((len == 4 && h == 235616570) ? 1 : 0) + ((len == 6 && h == 1029026243) ? 1 : 0) + ((len == 13 && h == 862994503) ? 1 : 0) + ((len == 16 && h == 666107013) ? 1 : 0) + ((len == 11 && h == 928850540) ? 1 : 0) + ((len == 14 && h == 372790842) ? 1 : 0) + ((len == 10 && h == 278124677) ? 1 : 0) + ((len == 13 && h == 421416991) ? 1 : 0) + ((len == 8 && h == 338980648) ? 1 : 0) + ((len == 6 && h == 918139751) ? 1 : 0) + ((len == 8 && h == 611182679) ? 1 : 0) + ((len == 6 && h == 1008656012) ? 1 : 0) in
  (fc > 0) ? 1 : 0;

fn is_kv_opt(len:int, h:int) -> int =
  let kc = ((len == 7 && h == 903067544) ? 1 : 0) + ((len == 7 && h == 902827290) ? 1 : 0) + ((len == 4 && h == 231292652) ? 1 : 0) in
  (kc > 0) ? 1 : 0;

fn hash_seen(s:ints, h:int, sc:int) -> int =
  let c0 = (sc > 0 && rd(s, 2100) == h) ? 1 : 0 in
  let c1 = (sc > 1 && rd(s, 2101) == h) ? 1 : 0 in
  let c2 = (sc > 2 && rd(s, 2102) == h) ? 1 : 0 in
  let c3 = (sc > 3 && rd(s, 2103) == h) ? 1 : 0 in
  let c4 = (sc > 4 && rd(s, 2104) == h) ? 1 : 0 in
  let c5 = (sc > 5 && rd(s, 2105) == h) ? 1 : 0 in
  let c6 = (sc > 6 && rd(s, 2106) == h) ? 1 : 0 in
  let c7 = (sc > 7 && rd(s, 2107) == h) ? 1 : 0 in
  ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) > 0) ? 1 : 0;

fn store_hash(s:ints, h:int, sc:int) -> ints =
  (sc < 8) ? wr(wr(s, 2100 + sc, h), 2063, sc + 1) : s;

// State slots:
//   2048: len, 2051: err, 2052: row_count, 2053: st
//   2054: dot_run, 2055: comp_start, 2056: path_h, 2057: clients_cnt
//   2058: opt_h, 2059: pass_count, 2060: total_count
//   2061: opt_len, 2062: opt_val_len, 2063: seen_count
//
// States (st):
//   0 = SOL (skip leading ws/blank lines)
//   1 = COMMENT (skip until EOL)
//   2 = PATH (reading export path)
//   3 = WS_AFTER_PATH (waiting for client or EOL)
//   4 = CLIENT (reading client hostname/CIDR/*)
//   5 = OPT_KEY (inside '(' reading option key)
//   6 = OPT_VAL (after '=' reading decimal integer option value)
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_ENTRY, 5=REL_PATH,
//   6=TRAVERSAL, 7=DUP_PATH, 8=NO_CLIENT, 9=MISSING_OPTS,
//   10=UNCLOSED_PAREN, 11=EMPTY_OPTS, 12=UNKNOWN_OPT, 13=BAD_OPT_VAL

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :

  let st = rd(s, 2053) in
  let dot = rd(s, 2054) in
  let cstart = rd(s, 2055) in
  let ph = rd(s, 2056) in
  let cc = rd(s, 2057) in
  let oh = rd(s, 2058) in
  let ol = rd(s, 2061) in
  let ovl = rd(s, 2062) in
  let sc = rd(s, 2063) in
  let rc = rd(s, 2052) in

  let is_sep = (is_ws(b) == 1 || is_eol(b) == 1) ? 1 : 0 in

  // Errors calculated purely as ints
  let e =
    (st == 0 && is_sep == 0 && b != 35 && b != 47) ? 5 :
    (st == 2 && dot == 2 && (b == 47 || is_sep == 1)) ? 6 :
    (st == 2 && is_sep == 1 && hash_seen(s, ph, sc) == 1) ? 7 :
    (st == 2 && is_eol(b) == 1) ? 8 :
    (st == 3 && is_eol(b) == 1 && cc == 0) ? 8 :
    (st == 4 && is_sep == 1) ? 9 :
    (st == 5 && is_eol(b) == 1) ? 10 :
    (st == 6 && is_eol(b) == 1) ? 10 :
    (st == 5 && b == 41 && ol == 0 && cc >= 0 && ovl == 0 && oh == 0 && (rdi(s, i - 1) == 40)) ? 11 :
    (st == 5 && (b == 44 || b == 41) && is_flag_opt(ol, oh) == 0) ? 12 :
    (st == 5 && b == 61 && is_kv_opt(ol, oh) == 0) ? 12 :
    (st == 6 && (b == 44 || b == 41) && ovl == 0) ? 13 :
    (st == 6 && b != 44 && b != 41 && is_dig(b) == 0) ? 13 :
    0 in

  let nst =
    (st == 0) ?
      ((is_ws(b) == 1 || is_eol(b) == 1) ? 0 :
       (b == 35) ? 1 : 2) :
    (st == 1) ? ((is_eol(b) == 1) ? 0 : 1) :
    (st == 2) ? ((is_ws(b) == 1) ? 3 : 2) :
    (st == 3) ?
      ((is_ws(b) == 1) ? 3 :
       (is_eol(b) == 1) ? 0 : 4) :
    (st == 4) ? ((b == 40) ? 5 : 4) :
    (st == 5) ?
      ((b == 61) ? 6 :
       (b == 44) ? 5 :
       (b == 41) ? 3 : 5) :
    (st == 6) ?
      ((b == 44) ? 5 :
       (b == 41) ? 3 : 6) : 0 in

  let ndot =
    (is_eol(b) == 1 || is_sep == 1) ? 0 :
    (st == 2 && cstart == 1 && b == 46) ? 1 :
    (st == 2 && dot == 1 && b == 46) ? 2 :
    (st == 2 && dot == 2 && b == 46) ? 3 : 0 in

  let ncstart = (is_eol(b) == 1 || is_sep == 1 || b == 47) ? 1 : 0 in

  let nph =
    (st == 0 && b == 47) ? 47 :
    (st == 2 && is_sep == 0) ? ((ph * 131 + b) % 1073741824) : ph in

  let ncc =
    (is_eol(b) == 1) ? 0 :
    ((st == 5 || st == 6) && b == 41) ? (cc + 1) : cc in

  let noh =
    (st == 4 && b == 40) ? 0 :
    ((st == 5 || st == 6) && (b == 44 || b == 41)) ? 0 :
    (st == 5 && b != 61) ? ((oh * 131 + b) % 1073741824) : oh in

  let nol =
    (st == 4 && b == 40) ? 0 :
    ((st == 5 || st == 6) && (b == 44 || b == 41)) ? 0 :
    (st == 5 && b != 61) ? (ol + 1) : ol in

  let novl =
    (st == 5 && b == 61) ? 0 :
    (st == 6 && b != 44 && b != 41) ? (ovl + 1) :
    ((st == 5 || st == 6) && (b == 44 || b == 41)) ? 0 : ovl in

  let nrc =
    (st == 3 && is_eol(b) == 1 && cc > 0 && e == 0) ? (rc + 1) : rc in

  let do_store_hash = (st == 2 && is_sep == 1 && e == 0) ? 1 : 0 in

  let s1 = (e != 0) ? wr(s, 2051, e) : s in
  let s2 = wr(s1, 2053, nst) in
  let s3 = wr(s2, 2054, ndot) in
  let s4 = wr(s3, 2055, ncstart) in
  let s5 = wr(s4, 2056, nph) in
  let s6 = wr(s5, 2057, ncc) in
  let s7 = wr(s6, 2058, noh) in
  let s8 = wr(s7, 2061, nol) in
  let s9 = wr(s8, 2062, novl) in
  let s10 = wr(s9, 2052, nrc) in
  (do_store_hash == 1) ? store_hash(s10, ph, sc) : s10;

fn validate_buf(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len == 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let s1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 1),
    2056, 0), 2057, 0), 2058, 0), 2061, 0), 2062, 0), 2063, 0) in
  let s2 = iterate(step_byte, 257, s1, len) in
  let e = rd(s2, 2051) in
  let rc = rd(s2, 2052) in
  (e != 0) ? s2 :
  (rc == 0) ? wr(s2, 2051, 4) : s2;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let sv = validate_buf(s) in
  let got = rd(sv, 2051) in
  let ok = (got == exp) ? 1 : 0 in
  let p = rd(sv, 2059) in
  let t = rd(sv, 2060) in
  wr(wr(wr(sv, 2059, p + ok), 2060, t + 1), 16 + idx, got);

fn load_c0(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 44) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 121) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 44) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 95) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 95) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 104) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 107) in
  let s35 = wr(s34, 1059, 41) in
  wr(s35, 2048, 36);

fn load_c1(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 49) in
  let s11 = wr(s10, 1035, 48) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 48) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 50) in
  let s20 = wr(s19, 1044, 52) in
  let s21 = wr(s20, 1045, 40) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 119) in
  let s24 = wr(s23, 1048, 44) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 121) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 99) in
  let s29 = wr(s28, 1053, 44) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 95) in
  let s33 = wr(s32, 1057, 114) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 95) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 113) in
  let s40 = wr(s39, 1064, 117) in
  let s41 = wr(s40, 1065, 97) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 104) in
  let s44 = wr(s43, 1068, 41) in
  wr(s44, 2048, 45);

fn load_c2(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 120) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 104) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 49) in
  let s14 = wr(s13, 1038, 57) in
  let s15 = wr(s14, 1039, 50) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 56) in
  let s20 = wr(s19, 1044, 46) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 46) in
  let s23 = wr(s22, 1047, 49) in
  let s24 = wr(s23, 1048, 48) in
  let s25 = wr(s24, 1049, 40) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 119) in
  let s28 = wr(s27, 1052, 44) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 95) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 113) in
  let s36 = wr(s35, 1060, 117) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 104) in
  let s40 = wr(s39, 1064, 44) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 117) in
  let s43 = wr(s42, 1067, 98) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 114) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 95) in
  let s49 = wr(s48, 1073, 99) in
  let s50 = wr(s49, 1074, 104) in
  let s51 = wr(s50, 1075, 101) in
  let s52 = wr(s51, 1076, 99) in
  let s53 = wr(s52, 1077, 107) in
  let s54 = wr(s53, 1078, 41) in
  wr(s54, 2048, 55);

fn load_c3(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 105) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 42) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 46) in
  let s21 = wr(s20, 1045, 99) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 109) in
  let s24 = wr(s23, 1048, 40) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 44) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 121) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 99) in
  let s33 = wr(s32, 1057, 44) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 108) in
  let s36 = wr(s35, 1060, 108) in
  let s37 = wr(s36, 1061, 95) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 113) in
  let s40 = wr(s39, 1064, 117) in
  let s41 = wr(s40, 1065, 97) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 104) in
  let s44 = wr(s43, 1068, 41) in
  wr(s44, 2048, 45);

fn load_c4(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 104) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 114) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 99) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 40) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 44) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 121) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 41) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 99) in
  let s29 = wr(s28, 1053, 108) in
  let s30 = wr(s29, 1054, 105) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 50) in
  let s35 = wr(s34, 1059, 40) in
  let s36 = wr(s35, 1060, 114) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 44) in
  let s39 = wr(s38, 1063, 115) in
  let s40 = wr(s39, 1064, 121) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 41) in
  wr(s43, 2048, 44);

fn load_c5(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 107) in
  let s6 = wr(s5, 1030, 56) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 48) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 49) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 54) in
  let s20 = wr(s19, 1044, 40) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 44) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 121) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 99) in
  let s28 = wr(s27, 1052, 44) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 95) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 117) in
  let s34 = wr(s33, 1058, 98) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 114) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 95) in
  let s40 = wr(s39, 1064, 99) in
  let s41 = wr(s40, 1065, 104) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 99) in
  let s44 = wr(s43, 1068, 107) in
  let s45 = wr(s44, 1069, 44) in
  let s46 = wr(s45, 1070, 102) in
  let s47 = wr(s46, 1071, 115) in
  let s48 = wr(s47, 1072, 105) in
  let s49 = wr(s48, 1073, 100) in
  let s50 = wr(s49, 1074, 61) in
  let s51 = wr(s50, 1075, 48) in
  let s52 = wr(s51, 1076, 41) in
  wr(s52, 2048, 53);

fn load_c6(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 111) in
  let s8 = wr(s7, 1032, 110) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 42) in
  let s11 = wr(s10, 1035, 40) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 44) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 108) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 95) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 113) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 104) in
  let s25 = wr(s24, 1049, 44) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 117) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 61) in
  let s34 = wr(s33, 1058, 54) in
  let s35 = wr(s34, 1059, 53) in
  let s36 = wr(s35, 1060, 53) in
  let s37 = wr(s36, 1061, 51) in
  let s38 = wr(s37, 1062, 52) in
  let s39 = wr(s38, 1063, 44) in
  let s40 = wr(s39, 1064, 97) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 111) in
  let s43 = wr(s42, 1067, 110) in
  let s44 = wr(s43, 1068, 103) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 100) in
  let s47 = wr(s46, 1071, 61) in
  let s48 = wr(s47, 1072, 54) in
  let s49 = wr(s48, 1073, 53) in
  let s50 = wr(s49, 1074, 53) in
  let s51 = wr(s50, 1075, 51) in
  let s52 = wr(s51, 1076, 52) in
  let s53 = wr(s52, 1077, 41) in
  wr(s53, 2048, 54);

fn load_c7(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 98) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 107) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 49) in
  let s13 = wr(s12, 1037, 57) in
  let s14 = wr(s13, 1038, 50) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 54) in
  let s18 = wr(s17, 1042, 56) in
  let s19 = wr(s18, 1043, 46) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 46) in
  let s22 = wr(s21, 1046, 53) in
  let s23 = wr(s22, 1047, 40) in
  let s24 = wr(s23, 1048, 114) in
  let s25 = wr(s24, 1049, 119) in
  let s26 = wr(s25, 1050, 44) in
  let s27 = wr(s26, 1051, 119) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 108) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 121) in
  let s33 = wr(s32, 1057, 44) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 111) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 95) in
  let s39 = wr(s38, 1063, 115) in
  let s40 = wr(s39, 1064, 113) in
  let s41 = wr(s40, 1065, 117) in
  let s42 = wr(s41, 1066, 97) in
  let s43 = wr(s42, 1067, 115) in
  let s44 = wr(s43, 1068, 104) in
  let s45 = wr(s44, 1069, 44) in
  let s46 = wr(s45, 1070, 110) in
  let s47 = wr(s46, 1071, 111) in
  let s48 = wr(s47, 1072, 104) in
  let s49 = wr(s48, 1073, 105) in
  let s50 = wr(s49, 1074, 100) in
  let s51 = wr(s50, 1075, 101) in
  let s52 = wr(s51, 1076, 41) in
  wr(s52, 2048, 53);

fn load_c8(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 102) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 49) in
  let s11 = wr(s10, 1035, 48) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 48) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 50) in
  let s18 = wr(s17, 1042, 40) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 44) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 121) in
  let s25 = wr(s24, 1049, 110) in
  let s26 = wr(s25, 1050, 99) in
  let s27 = wr(s26, 1051, 44) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 95) in
  let s31 = wr(s30, 1055, 119) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 108) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 121) in
  let s37 = wr(s36, 1061, 44) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 110) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 117) in
  let s44 = wr(s43, 1068, 114) in
  let s45 = wr(s44, 1069, 101) in
  let s46 = wr(s45, 1070, 41) in
  wr(s46, 2048, 47);

fn load_c9(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 48) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 51) in
  let s17 = wr(s16, 1041, 40) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 44) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 44) in
  let s28 = wr(s27, 1052, 104) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 44) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 95) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 108) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 95) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 113) in
  let s42 = wr(s41, 1066, 117) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 104) in
  let s46 = wr(s45, 1070, 41) in
  wr(s46, 2048, 47);

fn load_c10(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 120) in
  let s6 = wr(s5, 1030, 109) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 48) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 48) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 48) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 56) in
  let s18 = wr(s17, 1042, 40) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 44) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 111) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 109) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 44) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 95) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 99) in
  let s36 = wr(s35, 1060, 108) in
  let s37 = wr(s36, 1061, 41) in
  wr(s37, 2048, 38);

fn load_c11(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 70) in
  let s4 = wr(s3, 1028, 83) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 120) in
  let s8 = wr(s7, 1032, 112) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 10) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 118) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 102) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 42) in
  let s31 = wr(s30, 1055, 40) in
  let s32 = wr(s31, 1056, 114) in
  let s33 = wr(s32, 1057, 111) in
  let s34 = wr(s33, 1058, 44) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 121) in
  let s37 = wr(s36, 1061, 110) in
  let s38 = wr(s37, 1062, 99) in
  let s39 = wr(s38, 1063, 41) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);

fn load_c12(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 13) in
  let s1 = wr(s0, 1025, 10) in
  let s2 = wr(s1, 1026, 47) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 114) in
  let s5 = wr(s4, 1029, 118) in
  let s6 = wr(s5, 1030, 47) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 48) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 40) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 41) in
  let s21 = wr(s20, 1045, 13) in
  let s22 = wr(s21, 1046, 10) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 118) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 49) in
  let s31 = wr(s30, 1055, 48) in
  let s32 = wr(s31, 1056, 46) in
  let s33 = wr(s32, 1057, 48) in
  let s34 = wr(s33, 1058, 46) in
  let s35 = wr(s34, 1059, 48) in
  let s36 = wr(s35, 1060, 46) in
  let s37 = wr(s36, 1061, 50) in
  let s38 = wr(s37, 1062, 40) in
  let s39 = wr(s38, 1063, 114) in
  let s40 = wr(s39, 1064, 119) in
  let s41 = wr(s40, 1065, 41) in
  let s42 = wr(s41, 1066, 13) in
  let s43 = wr(s42, 1067, 10) in
  wr(s43, 2048, 44);

fn load_c13(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 10) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 13) in
  let s4 = wr(s3, 1028, 10) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 118) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 42) in
  let s13 = wr(s12, 1037, 40) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 119) in
  let s16 = wr(s15, 1040, 44) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 99) in
  let s21 = wr(s20, 1045, 41) in
  let s22 = wr(s21, 1046, 10) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

fn load_c14(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 49) in
  let s8 = wr(s7, 1032, 57) in
  let s9 = wr(s8, 1033, 50) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 49) in
  let s12 = wr(s11, 1036, 54) in
  let s13 = wr(s12, 1037, 56) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 49) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 50) in
  let s20 = wr(s19, 1044, 52) in
  let s21 = wr(s20, 1045, 40) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 44) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 121) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 99) in
  let s29 = wr(s28, 1053, 41) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 49) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 46) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 46) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 48) in
  let s39 = wr(s38, 1063, 47) in
  let s40 = wr(s39, 1064, 56) in
  let s41 = wr(s40, 1065, 40) in
  let s42 = wr(s41, 1066, 114) in
  let s43 = wr(s42, 1067, 119) in
  let s44 = wr(s43, 1068, 44) in
  let s45 = wr(s44, 1069, 97) in
  let s46 = wr(s45, 1070, 115) in
  let s47 = wr(s46, 1071, 121) in
  let s48 = wr(s47, 1072, 110) in
  let s49 = wr(s48, 1073, 99) in
  let s50 = wr(s49, 1074, 41) in
  wr(s50, 2048, 51);

fn load_c15(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 120) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 108) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 103) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 104) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 46) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 114) in
  let s25 = wr(s24, 1049, 110) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 40) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 119) in
  let s31 = wr(s30, 1055, 44) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 121) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 99) in
  let s36 = wr(s35, 1060, 44) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 110) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 117) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 100) in
  let s44 = wr(s43, 1068, 61) in
  let s45 = wr(s44, 1069, 49) in
  let s46 = wr(s45, 1070, 48) in
  let s47 = wr(s46, 1071, 48) in
  let s48 = wr(s47, 1072, 48) in
  let s49 = wr(s48, 1073, 41) in
  wr(s49, 2048, 50);

fn load_c16(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 120) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 114) in
  let s9 = wr(s8, 1033, 111) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 42) in
  let s12 = wr(s11, 1036, 40) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 41) in
  wr(s15, 2048, 16);

fn load_c17(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 120) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 114) in
  let s9 = wr(s8, 1033, 119) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 42) in
  let s12 = wr(s11, 1036, 40) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 41) in
  wr(s15, 2048, 16);

fn load_c18(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 120) in
  let s3 = wr(s2, 1027, 112) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 49) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 46) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 40) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 41) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 112) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 109) in
  let s33 = wr(s32, 1057, 50) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 49) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 48) in
  let s39 = wr(s38, 1063, 46) in
  let s40 = wr(s39, 1064, 48) in
  let s41 = wr(s40, 1065, 46) in
  let s42 = wr(s41, 1066, 50) in
  let s43 = wr(s42, 1067, 40) in
  let s44 = wr(s43, 1068, 114) in
  let s45 = wr(s44, 1069, 111) in
  let s46 = wr(s45, 1070, 41) in
  let s47 = wr(s46, 1071, 10) in
  let s48 = wr(s47, 1072, 47) in
  let s49 = wr(s48, 1073, 101) in
  let s50 = wr(s49, 1074, 120) in
  let s51 = wr(s50, 1075, 112) in
  let s52 = wr(s51, 1076, 111) in
  let s53 = wr(s52, 1077, 114) in
  let s54 = wr(s53, 1078, 116) in
  let s55 = wr(s54, 1079, 47) in
  let s56 = wr(s55, 1080, 109) in
  let s57 = wr(s56, 1081, 51) in
  let s58 = wr(s57, 1082, 32) in
  let s59 = wr(s58, 1083, 49) in
  let s60 = wr(s59, 1084, 48) in
  let s61 = wr(s60, 1085, 46) in
  let s62 = wr(s61, 1086, 48) in
  let s63 = wr(s62, 1087, 46) in
  let s64 = wr(s63, 1088, 48) in
  let s65 = wr(s64, 1089, 46) in
  let s66 = wr(s65, 1090, 51) in
  let s67 = wr(s66, 1091, 40) in
  let s68 = wr(s67, 1092, 114) in
  let s69 = wr(s68, 1093, 119) in
  let s70 = wr(s69, 1094, 41) in
  wr(s70, 2048, 71);

fn load_c19(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 118) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 112) in
  let s10 = wr(s9, 1034, 117) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 49) in
  let s14 = wr(s13, 1038, 55) in
  let s15 = wr(s14, 1039, 50) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 46) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 46) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 50) in
  let s26 = wr(s25, 1050, 40) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 44) in
  let s30 = wr(s29, 1054, 97) in
  let s31 = wr(s30, 1055, 108) in
  let s32 = wr(s31, 1056, 108) in
  let s33 = wr(s32, 1057, 95) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 113) in
  let s36 = wr(s35, 1060, 117) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 104) in
  let s40 = wr(s39, 1064, 44) in
  let s41 = wr(s40, 1065, 97) in
  let s42 = wr(s41, 1066, 110) in
  let s43 = wr(s42, 1067, 111) in
  let s44 = wr(s43, 1068, 110) in
  let s45 = wr(s44, 1069, 117) in
  let s46 = wr(s45, 1070, 105) in
  let s47 = wr(s46, 1071, 100) in
  let s48 = wr(s47, 1072, 61) in
  let s49 = wr(s48, 1073, 48) in
  let s50 = wr(s49, 1074, 44) in
  let s51 = wr(s50, 1075, 97) in
  let s52 = wr(s51, 1076, 110) in
  let s53 = wr(s52, 1077, 111) in
  let s54 = wr(s53, 1078, 110) in
  let s55 = wr(s54, 1079, 103) in
  let s56 = wr(s55, 1080, 105) in
  let s57 = wr(s56, 1081, 100) in
  let s58 = wr(s57, 1082, 61) in
  let s59 = wr(s58, 1083, 48) in
  let s60 = wr(s59, 1084, 41) in
  wr(s60, 2048, 61);

fn load_c20(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 49) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 42) in
  let s9 = wr(s8, 1033, 40) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 119) in
  let s12 = wr(s11, 1036, 44) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 95) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 95) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 113) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 104) in
  let s27 = wr(s26, 1051, 44) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 95) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 98) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 95) in
  let s39 = wr(s38, 1063, 99) in
  let s40 = wr(s39, 1064, 104) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 107) in
  let s44 = wr(s43, 1068, 44) in
  let s45 = wr(s44, 1069, 115) in
  let s46 = wr(s45, 1070, 121) in
  let s47 = wr(s46, 1071, 110) in
  let s48 = wr(s47, 1072, 99) in
  let s49 = wr(s48, 1073, 41) in
  wr(s49, 2048, 50);

fn load_c21(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 50) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 50) in
  let s10 = wr(s9, 1034, 55) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 40) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 119) in
  let s20 = wr(s19, 1044, 44) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 121) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 44) in
  let s26 = wr(s25, 1050, 102) in
  let s27 = wr(s26, 1051, 115) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 52) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 41) in
  wr(s33, 2048, 34);

fn load_c22(s:ints, _d:int) -> ints =
  wr(s, 2048, 0);

fn load_c23(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 41) in
  let s14 = wr(s13, 1038, 0) in
  wr(s14, 2048, 15);

fn load_c24(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 7) in
  let s1 = wr(s0, 1025, 47) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 42) in
  let s11 = wr(s10, 1035, 40) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 41) in
  wr(s14, 2048, 15);

fn load_c25(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 41) in
  let s14 = wr(s13, 1038, 127) in
  wr(s14, 2048, 15);

fn load_c26(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);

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
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 118) in
  let s3 = wr(s2, 1027, 47) in
  let s4 = wr(s3, 1028, 110) in
  let s5 = wr(s4, 1029, 102) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 42) in
  let s9 = wr(s8, 1033, 40) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 41) in
  wr(s12, 2048, 13);

fn load_c29(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 114) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 105) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 100) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 49) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 46) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 46) in
  let s20 = wr(s19, 1044, 49) in
  let s21 = wr(s20, 1045, 40) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 119) in
  let s24 = wr(s23, 1048, 41) in
  wr(s24, 2048, 25);

fn load_c30(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 46) in
  let s6 = wr(s5, 1030, 46) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 42) in
  let s13 = wr(s12, 1037, 40) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 41) in
  wr(s16, 2048, 17);

fn load_c31(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 46) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 42) in
  let s13 = wr(s12, 1037, 40) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 41) in
  wr(s16, 2048, 17);

fn load_c32(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 48) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 40) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 41) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 47) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 114) in
  let s25 = wr(s24, 1049, 118) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 102) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 49) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 46) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 46) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 50) in
  let s39 = wr(s38, 1063, 40) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 119) in
  let s42 = wr(s41, 1066, 41) in
  wr(s42, 2048, 43);

fn load_c33(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 42) in
  let s4 = wr(s3, 1028, 40) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 41) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 42) in
  let s13 = wr(s12, 1037, 40) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 119) in
  let s16 = wr(s15, 1040, 41) in
  wr(s16, 2048, 17);

fn load_c34(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  wr(s7, 2048, 8);

fn load_c35(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 10) in
  wr(s11, 2048, 12);

fn load_c36(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 48) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 49) in
  wr(s16, 2048, 17);

fn load_c37(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 44) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 121) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 99) in
  wr(s17, 2048, 18);

fn load_c38(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 41) in
  wr(s11, 2048, 12);

fn load_c39(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 44) in
  let s14 = wr(s13, 1038, 44) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 121) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 99) in
  let s19 = wr(s18, 1043, 41) in
  wr(s19, 2048, 20);

fn load_c40(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 41) in
  wr(s17, 2048, 18);

fn load_c41(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 44) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 107) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 119) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 95) in
  let s22 = wr(s21, 1046, 102) in
  let s23 = wr(s22, 1047, 108) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 103) in
  let s26 = wr(s25, 1050, 41) in
  wr(s26, 2048, 27);

fn load_c42(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 98) in
  let s21 = wr(s20, 1045, 99) in
  let s22 = wr(s21, 1046, 41) in
  wr(s22, 2048, 23);

fn load_c43(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 42) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 102) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 41) in
  wr(s16, 2048, 17);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1163415636), 1, p), 2, t), 3, ok), 4, e);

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
  let t31 = run_case(load_c31(t30, 0), 31, 6) in
  let t32 = run_case(load_c32(t31, 0), 32, 7) in
  let t33 = run_case(load_c33(t32, 0), 33, 7) in
  let t34 = run_case(load_c34(t33, 0), 34, 8) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 9) in
  let t37 = run_case(load_c37(t36, 0), 37, 10) in
  let t38 = run_case(load_c38(t37, 0), 38, 11) in
  let t39 = run_case(load_c39(t38, 0), 39, 12) in
  let t40 = run_case(load_c40(t39, 0), 40, 12) in
  let t41 = run_case(load_c41(t40, 0), 41, 12) in
  let t42 = run_case(load_c42(t41, 0), 42, 13) in
  let t43 = run_case(load_c43(t42, 0), 43, 13) in
  finalize(t43);
