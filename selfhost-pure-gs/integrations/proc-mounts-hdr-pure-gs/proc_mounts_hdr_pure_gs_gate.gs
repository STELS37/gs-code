// Pure-GS zero-libc Linux /proc/mounts / mtab 6-column mount table validator gate.
// Flat iterate; linear s:ints.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x504D4E54 ("PMNT"), pass_count, total_tests=44, ok_flag, err_flag]
//   16..59     : per-test actual error code (0=valid, 1..12=error)
//   1024..1279 : scratch /proc/mounts input buffer (max 256 bytes)
//   2048..2065 : FSM state slots
//   2100..2107 : seen mountpoint hashes (max 8 entries)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_oct(b:int) -> int = (b >= 48 && b <= 55) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// State slots:
//   2048: len, 2051: err, 2052: row_count, 2053: st, 2054: field_idx (0..6)
//   2055: esc_rem (0..3), 2056: dot_run, 2057: comp_start, 2058: prev_b
//   2059: pass_count, 2060: total_count
//   2061: cur_num (dump/pass), 2062: mp_hash, 2063: seen_count
//
// States (st):
//   0 = SOL (skip leading whitespace)
//   1 = COMMENT (skip until EOL)
//   2 = IN_FIELD (reading token of field_idx 1..6)
//   3 = BETWEEN (whitespace between fields)
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_ENTRY, 5=FIELD_COUNT,
//   6=REL_MOUNT, 7=TRAVERSAL, 8=BAD_ESC, 9=DUP_MOUNT, 10=BAD_OPTS,
//   11=BAD_DUMP, 12=BAD_PASS

fn hash_seen(s:ints, h:int, sc:int) -> int =
  ((sc > 0 && rd(s, 2100) == h) ||
   (sc > 1 && rd(s, 2101) == h) ||
   (sc > 2 && rd(s, 2102) == h) ||
   (sc > 3 && rd(s, 2103) == h) ||
   (sc > 4 && rd(s, 2104) == h) ||
   (sc > 5 && rd(s, 2105) == h) ||
   (sc > 6 && rd(s, 2106) == h) ||
   (sc > 7 && rd(s, 2107) == h)) ? 1 : 0;

fn store_hash(s:ints, h:int, sc:int) -> ints =
  (sc < 8) ? wr(wr(s, 2100 + sc, h), 2063, sc + 1) : s;

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :

  let st = rd(s, 2053) in
  let fidx = rd(s, 2054) in
  let esc = rd(s, 2055) in
  let dot = rd(s, 2056) in
  let cstart = rd(s, 2057) in
  let prev = rd(s, 2058) in
  let num = rd(s, 2061) in
  let mph = rd(s, 2062) in
  let sc = rd(s, 2063) in
  let rc = rd(s, 2052) in

  // Check if inside an octal escape \OOO (esc > 0)
  let esc_bad = (esc > 0 && is_oct(b) == 0) ? 1 : 0 in
  let next_esc =
    (esc > 0) ? (esc - 1) :
    (st == 2 && (fidx == 1 || fidx == 2) && b == 92) ? 3 : 0 in

  // Transition logic
  let is_sep = (is_ws(b) == 1 || is_eol(b) == 1) ? 1 : 0 in
  let starting_field = ((st == 0 || st == 3) && is_sep == 0 && b != 35) ? 1 : 0 in
  let ending_field = (st == 2 && is_sep == 1) ? 1 : 0 in
  let nfidx_start = (st == 0) ? 1 : (fidx + 1) in

  // Errors calculated purely as int
  let e_esc = (esc_bad == 1) ? 8 : 0 in
  let e_cnt_start = (starting_field == 1 && nfidx_start > 6) ? 5 : 0 in
  let e_rel = (starting_field == 1 && nfidx_start == 2 && b != 47) ? 6 : 0 in
  let e_trav = (st == 2 && fidx == 2 && esc == 0 && dot == 2 && (b == 47 || is_sep == 1)) ? 7 : 0 in
  let e_dup = (ending_field == 1 && fidx == 2 && hash_seen(s, mph, sc) == 1) ? 9 : 0 in
  let e_opts_s = (starting_field == 1 && nfidx_start == 4 && b == 44) ? 10 : 0 in
  let e_opts_d = (st == 2 && fidx == 4 && b == 44 && prev == 44) ? 10 : 0 in
  let e_opts_e = (ending_field == 1 && fidx == 4 && prev == 44) ? 10 : 0 in
  let e_dump_c = ((starting_field == 1 && nfidx_start == 5 && is_dig(b) == 0) ||
                  (st == 2 && fidx == 5 && is_sep == 0 && is_dig(b) == 0)) ? 11 : 0 in
  let e_pass_c = ((starting_field == 1 && nfidx_start == 6 && is_dig(b) == 0) ||
                  (st == 2 && fidx == 6 && is_sep == 0 && is_dig(b) == 0)) ? 12 : 0 in
  let nnum_val =
    (starting_field == 1 && (nfidx_start == 5 || nfidx_start == 6) && is_dig(b) == 1) ? (b - 48) :
    (st == 2 && (fidx == 5 || fidx == 6) && is_dig(b) == 1) ? (num * 10 + (b - 48)) : num in
  let e_dump_r = (st == 2 && fidx == 5 && is_dig(b) == 1 && nnum_val > 99) ? 11 : 0 in
  let e_pass_r = (st == 2 && fidx == 6 && is_dig(b) == 1 && nnum_val > 99) ? 12 : 0 in
  let e_eol_cnt = (is_eol(b) == 1 && ((st == 3 && fidx != 6) || (st == 2 && fidx != 6))) ? 5 : 0 in

  let e =
    (e_esc != 0) ? e_esc :
    (e_cnt_start != 0) ? e_cnt_start :
    (e_rel != 0) ? e_rel :
    (e_trav != 0) ? e_trav :
    (e_dup != 0) ? e_dup :
    (e_opts_s != 0) ? e_opts_s :
    (e_opts_d != 0) ? e_opts_d :
    (e_opts_e != 0) ? e_opts_e :
    (e_dump_c != 0) ? e_dump_c :
    (e_pass_c != 0) ? e_pass_c :
    (e_dump_r != 0) ? e_dump_r :
    (e_pass_r != 0) ? e_pass_r :
    e_eol_cnt in

  let nst =
    (is_eol(b) == 1) ? 0 :
    (st == 0 && b == 35) ? 1 :
    (st == 1) ? 1 :
    (starting_field == 1) ? 2 :
    (ending_field == 1) ? 3 :
    st in

  let nfidx =
    (is_eol(b) == 1) ? 0 :
    (starting_field == 1) ? nfidx_start :
    fidx in

  let ndot =
    (is_eol(b) == 1 || is_sep == 1 || esc > 0) ? 0 :
    ((starting_field == 1 && nfidx_start == 2 && b == 46) ||
     (st == 2 && fidx == 2 && cstart == 1 && b == 46)) ? 1 :
    (st == 2 && fidx == 2 && dot == 1 && b == 46) ? 2 :
    (st == 2 && fidx == 2 && dot == 2 && b == 46) ? 3 : 0 in

  let ncstart =
    (is_eol(b) == 1 || is_sep == 1 || b == 47) ? 1 : 0 in

  let nmph =
    (starting_field == 1 && nfidx_start == 2) ? ((b + 1) % 1073741824) :
    (st == 2 && fidx == 2 && is_sep == 0) ? ((mph * 131 + b) % 1073741824) : mph in

  let nrc =
    (is_eol(b) == 1 && (st == 2 || st == 3) && fidx == 6 && e == 0) ? (rc + 1) : rc in

  let do_store_hash = (ending_field == 1 && fidx == 2 && e == 0) ? 1 : 0 in

  let s1 = (e != 0) ? wr(s, 2051, e) : s in
  let s2 = wr(s1, 2053, nst) in
  let s3 = wr(s2, 2054, nfidx) in
  let s4 = wr(s3, 2055, next_esc) in
  let s5 = wr(s4, 2056, ndot) in
  let s6 = wr(s5, 2057, ncstart) in
  let s7 = wr(s6, 2058, b) in
  let s8 = wr(s7, 2061, nnum_val) in
  let s9 = wr(s8, 2062, nmph) in
  let s10 = wr(s9, 2052, nrc) in
  (do_store_hash == 1) ? store_hash(s10, mph, sc) : s10;

fn validate_buf(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len == 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let s1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 0),
    2057, 1), 2058, 0), 2061, 0), 2062, 0), 2063, 0) in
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
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 44) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 108) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 48) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 49) in
  wr(s31, 2048, 32);

fn load_c1(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 109) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 48) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 49) in
  let s12 = wr(s11, 1036, 112) in
  let s13 = wr(s12, 1037, 50) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 98) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 120) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 52) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 119) in
  let s28 = wr(s27, 1052, 44) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 105) in
  let s34 = wr(s33, 1058, 100) in
  let s35 = wr(s34, 1059, 44) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 100) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 118) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 48) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 50) in
  wr(s44, 2048, 45);

fn load_c2(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 112) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 112) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 99) in
  let s15 = wr(s14, 1039, 32) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 119) in
  let s18 = wr(s17, 1042, 44) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 117) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 100) in
  let s25 = wr(s24, 1049, 44) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 111) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 118) in
  let s31 = wr(s30, 1055, 44) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 111) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 120) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 99) in
  let s38 = wr(s37, 1062, 44) in
  let s39 = wr(s38, 1063, 114) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 108) in
  let s42 = wr(s41, 1066, 97) in
  let s43 = wr(s42, 1067, 116) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 109) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 32) in
  let s48 = wr(s47, 1072, 48) in
  let s49 = wr(s48, 1073, 32) in
  let s50 = wr(s49, 1074, 48) in
  wr(s50, 2048, 51);

fn load_c3(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 121) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 47) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 121) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 121) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 102) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 44) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 44) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 118) in
  let s32 = wr(s31, 1056, 44) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 120) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 99) in
  let s39 = wr(s38, 1063, 44) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 108) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 109) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 32) in
  let s49 = wr(s48, 1073, 48) in
  let s50 = wr(s49, 1074, 32) in
  let s51 = wr(s50, 1075, 48) in
  wr(s51, 2048, 52);

fn load_c4(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 116) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 47) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 117) in
  let s9 = wr(s8, 1033, 110) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 112) in
  let s14 = wr(s13, 1038, 102) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 44) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 105) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 44) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 118) in
  let s32 = wr(s31, 1056, 44) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 100) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 61) in
  let s38 = wr(s37, 1062, 55) in
  let s39 = wr(s38, 1063, 53) in
  let s40 = wr(s39, 1064, 53) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 48) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 48) in
  wr(s44, 2048, 45);

fn load_c5(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 116) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 47) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 118) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 104) in
  let s13 = wr(s12, 1037, 109) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 102) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 44) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 44) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 100) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 118) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 48) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 48) in
  wr(s39, 2048, 40);

fn load_c6(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 111) in
  let s1 = wr(s0, 1025, 118) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 121) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 118) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 108) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 98) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 107) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 111) in
  let s25 = wr(s24, 1049, 118) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 97) in
  let s30 = wr(s29, 1054, 121) in
  let s31 = wr(s30, 1055, 50) in
  let s32 = wr(s31, 1056, 32) in
  let s33 = wr(s32, 1057, 111) in
  let s34 = wr(s33, 1058, 118) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 114) in
  let s37 = wr(s36, 1061, 108) in
  let s38 = wr(s37, 1062, 97) in
  let s39 = wr(s38, 1063, 121) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 119) in
  let s43 = wr(s42, 1067, 44) in
  let s44 = wr(s43, 1068, 108) in
  let s45 = wr(s44, 1069, 111) in
  let s46 = wr(s45, 1070, 119) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 114) in
  let s49 = wr(s48, 1073, 100) in
  let s50 = wr(s49, 1074, 105) in
  let s51 = wr(s50, 1075, 114) in
  let s52 = wr(s51, 1076, 61) in
  let s53 = wr(s52, 1077, 47) in
  let s54 = wr(s53, 1078, 97) in
  let s55 = wr(s54, 1079, 58) in
  let s56 = wr(s55, 1080, 47) in
  let s57 = wr(s56, 1081, 98) in
  let s58 = wr(s57, 1082, 32) in
  let s59 = wr(s58, 1083, 48) in
  let s60 = wr(s59, 1084, 32) in
  let s61 = wr(s60, 1085, 48) in
  wr(s61, 2048, 62);

fn load_c7(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 120) in
  let s10 = wr(s9, 1034, 112) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 102) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 102) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 44) in
  let s31 = wr(s30, 1055, 118) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 114) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 61) in
  let s36 = wr(s35, 1060, 51) in
  let s37 = wr(s36, 1061, 44) in
  let s38 = wr(s37, 1062, 104) in
  let s39 = wr(s38, 1063, 97) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 100) in
  let s42 = wr(s41, 1066, 32) in
  let s43 = wr(s42, 1067, 48) in
  let s44 = wr(s43, 1068, 32) in
  let s45 = wr(s44, 1069, 48) in
  wr(s45, 2048, 46);

fn load_c8(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 114) in
  let s6 = wr(s5, 1030, 58) in
  let s7 = wr(s6, 1031, 47) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 102) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 52) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 102) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 52) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 114) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 44) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 109) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 48) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 48) in
  wr(s41, 2048, 42);

fn load_c9(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 115) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 104) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 35) in
  let s6 = wr(s5, 1030, 117) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 114) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 104) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 58) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 109) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 47) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 109) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 102) in
  let s31 = wr(s30, 1055, 117) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 46) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 104) in
  let s38 = wr(s37, 1062, 102) in
  let s39 = wr(s38, 1063, 115) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 119) in
  let s43 = wr(s42, 1067, 44) in
  let s44 = wr(s43, 1068, 117) in
  let s45 = wr(s44, 1069, 115) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 114) in
  let s48 = wr(s47, 1072, 95) in
  let s49 = wr(s48, 1073, 105) in
  let s50 = wr(s49, 1074, 100) in
  let s51 = wr(s50, 1075, 61) in
  let s52 = wr(s51, 1076, 48) in
  let s53 = wr(s52, 1077, 32) in
  let s54 = wr(s53, 1078, 48) in
  let s55 = wr(s54, 1079, 32) in
  let s56 = wr(s55, 1080, 48) in
  wr(s56, 2048, 57);

fn load_c10(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 98) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 109) in
  let s16 = wr(s15, 1040, 121) in
  let s17 = wr(s16, 1041, 92) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 52) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 120) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 52) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 119) in
  let s33 = wr(s32, 1057, 44) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 109) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 48) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 50) in
  wr(s44, 2048, 45);

fn load_c11(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 98) in
  let s18 = wr(s17, 1042, 92) in
  let s19 = wr(s18, 1043, 48) in
  let s20 = wr(s19, 1044, 49) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 114) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 120) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 52) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 119) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 48) in
  wr(s36, 2048, 37);

fn load_c12(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 108) in
  let s17 = wr(s16, 1041, 92) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 49) in
  let s20 = wr(s19, 1044, 50) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 52) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 119) in
  let s32 = wr(s31, 1056, 32) in
  let s33 = wr(s32, 1057, 48) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 48) in
  wr(s35, 2048, 36);

fn load_c13(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 98) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 92) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 51) in
  let s20 = wr(s19, 1044, 52) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 52) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 119) in
  let s32 = wr(s31, 1056, 32) in
  let s33 = wr(s32, 1057, 48) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 48) in
  wr(s35, 2048, 36);

fn load_c14(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 100) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 118) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 102) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 112) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 119) in
  let s25 = wr(s24, 1049, 44) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 122) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 49) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 50) in
  let s34 = wr(s33, 1058, 52) in
  let s35 = wr(s34, 1059, 107) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 48) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 48) in
  wr(s39, 2048, 40);

fn load_c15(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 99) in
  let s1 = wr(s0, 1025, 103) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 50) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 47) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 121) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 102) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 47) in
  let s16 = wr(s15, 1040, 99) in
  let s17 = wr(s16, 1041, 103) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 117) in
  let s21 = wr(s20, 1045, 112) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 103) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 111) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 112) in
  let s29 = wr(s28, 1053, 50) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 119) in
  let s33 = wr(s32, 1057, 44) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 103) in
  let s41 = wr(s40, 1065, 97) in
  let s42 = wr(s41, 1066, 116) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 32) in
  let s45 = wr(s44, 1069, 48) in
  let s46 = wr(s45, 1070, 32) in
  let s47 = wr(s46, 1071, 48) in
  wr(s47, 2048, 48);

fn load_c16(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 13) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 112) in
  let s28 = wr(s27, 1052, 102) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 112) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 109) in
  let s38 = wr(s37, 1062, 112) in
  let s39 = wr(s38, 1063, 102) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 114) in
  let s43 = wr(s42, 1067, 119) in
  let s44 = wr(s43, 1068, 32) in
  let s45 = wr(s44, 1069, 48) in
  let s46 = wr(s45, 1070, 32) in
  let s47 = wr(s46, 1071, 48) in
  let s48 = wr(s47, 1072, 13) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

fn load_c17(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 121) in
  let s4 = wr(s3, 1028, 110) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 104) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 99) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 98) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 118) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 100) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 120) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 52) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 119) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 48) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 49) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);

fn load_c18(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 10) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 13) in
  let s4 = wr(s3, 1028, 10) in
  let s5 = wr(s4, 1029, 112) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 111) in
  let s8 = wr(s7, 1032, 99) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 112) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 99) in
  let s15 = wr(s14, 1039, 32) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 99) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 48) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 48) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);

fn load_c19(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 118) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 121) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 102) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 47) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 121) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 121) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 102) in
  let s39 = wr(s38, 1063, 115) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 111) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 48) in
  let s45 = wr(s44, 1069, 32) in
  let s46 = wr(s45, 1070, 48) in
  let s47 = wr(s46, 1071, 10) in
  let s48 = wr(s47, 1072, 116) in
  let s49 = wr(s48, 1073, 109) in
  let s50 = wr(s49, 1074, 112) in
  let s51 = wr(s50, 1075, 102) in
  let s52 = wr(s51, 1076, 115) in
  let s53 = wr(s52, 1077, 32) in
  let s54 = wr(s53, 1078, 47) in
  let s55 = wr(s54, 1079, 114) in
  let s56 = wr(s55, 1080, 117) in
  let s57 = wr(s56, 1081, 110) in
  let s58 = wr(s57, 1082, 32) in
  let s59 = wr(s58, 1083, 116) in
  let s60 = wr(s59, 1084, 109) in
  let s61 = wr(s60, 1085, 112) in
  let s62 = wr(s61, 1086, 102) in
  let s63 = wr(s62, 1087, 115) in
  let s64 = wr(s63, 1088, 32) in
  let s65 = wr(s64, 1089, 114) in
  let s66 = wr(s65, 1090, 119) in
  let s67 = wr(s66, 1091, 32) in
  let s68 = wr(s67, 1092, 48) in
  let s69 = wr(s68, 1093, 32) in
  let s70 = wr(s69, 1094, 48) in
  wr(s70, 2048, 71);

fn load_c20(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 110) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 109) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 98) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 102) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 119) in
  let s23 = wr(s22, 1047, 44) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 100) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 49) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 50) in
  wr(s31, 2048, 32);

fn load_c21(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 111) in
  let s8 = wr(s7, 1032, 112) in
  let s9 = wr(s8, 1033, 48) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 99) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 113) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 104) in
  let s28 = wr(s27, 1052, 102) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 44) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 118) in
  let s39 = wr(s38, 1063, 44) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 108) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 109) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 32) in
  let s49 = wr(s48, 1073, 48) in
  let s50 = wr(s49, 1074, 32) in
  let s51 = wr(s50, 1075, 48) in
  wr(s51, 2048, 52);

fn load_c22(s:ints, _d:int) -> ints =
  wr(s, 2048, 0);

fn load_c23(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 0) in
  wr(s23, 2048, 24);

fn load_c24(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 7) in
  let s1 = wr(s0, 1025, 47) in
  let s2 = wr(s1, 1026, 100) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 47) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 100) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 49) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 120) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 52) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 119) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 49) in
  wr(s23, 2048, 24);

fn load_c25(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 127) in
  wr(s23, 2048, 24);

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
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  wr(s20, 2048, 21);

fn load_c29(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 120) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 97) in
  wr(s28, 2048, 29);

fn load_c30(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  wr(s15, 2048, 16);

fn load_c31(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 97) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 112) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 104) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 120) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 52) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 119) in
  let s31 = wr(s30, 1055, 32) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 49) in
  wr(s34, 2048, 35);

fn load_c32(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 52) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 119) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 49) in
  wr(s24, 2048, 25);

fn load_c33(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 99) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 120) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 52) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 119) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 48) in
  let s31 = wr(s30, 1055, 32) in
  let s32 = wr(s31, 1056, 49) in
  wr(s32, 2048, 33);

fn load_c34(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 92) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 57) in
  let s19 = wr(s18, 1043, 98) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 120) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 52) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 119) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 48) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 49) in
  wr(s31, 2048, 32);

fn load_c35(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 92) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 52) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 120) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 52) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 119) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 49) in
  wr(s30, 2048, 31);

fn load_c36(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 47) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 92) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 120) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 52) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 119) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 48) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 49) in
  wr(s28, 2048, 29);

fn load_c37(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 118) in
  let s28 = wr(s27, 1052, 47) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 98) in
  let s32 = wr(s31, 1056, 49) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 47) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 120) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 52) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 119) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 48) in
  let s45 = wr(s44, 1069, 32) in
  let s46 = wr(s45, 1070, 50) in
  wr(s46, 2048, 47);

fn load_c38(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 116) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 47) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 109) in
  let s9 = wr(s8, 1033, 112) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 112) in
  let s14 = wr(s13, 1038, 102) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 109) in
  let s26 = wr(s25, 1050, 112) in
  let s27 = wr(s26, 1051, 102) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 47) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 109) in
  let s33 = wr(s32, 1057, 112) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 109) in
  let s37 = wr(s36, 1061, 112) in
  let s38 = wr(s37, 1062, 102) in
  let s39 = wr(s38, 1063, 115) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 111) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 48) in
  let s45 = wr(s44, 1069, 32) in
  let s46 = wr(s45, 1070, 48) in
  wr(s46, 2048, 47);

fn load_c39(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 44) in
  let s20 = wr(s19, 1044, 44) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 48) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 49) in
  wr(s31, 2048, 32);

fn load_c40(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 44) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 119) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 49) in
  wr(s23, 2048, 24);

fn load_c41(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 49) in
  wr(s22, 2048, 23);

fn load_c42(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 49) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 49) in
  wr(s24, 2048, 25);

fn load_c43(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 47) in
  let s1 = wr(s0, 1025, 100) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 118) in
  let s4 = wr(s3, 1028, 47) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 47) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 120) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 52) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 119) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 120) in
  wr(s22, 2048, 23);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1347243604), 1, p), 2, t), 3, ok), 4, e);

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
  let t30 = run_case(load_c30(t29, 0), 30, 5) in
  let t31 = run_case(load_c31(t30, 0), 31, 6) in
  let t32 = run_case(load_c32(t31, 0), 32, 6) in
  let t33 = run_case(load_c33(t32, 0), 33, 7) in
  let t34 = run_case(load_c34(t33, 0), 34, 8) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 8) in
  let t37 = run_case(load_c37(t36, 0), 37, 9) in
  let t38 = run_case(load_c38(t37, 0), 38, 9) in
  let t39 = run_case(load_c39(t38, 0), 39, 10) in
  let t40 = run_case(load_c40(t39, 0), 40, 10) in
  let t41 = run_case(load_c41(t40, 0), 41, 11) in
  let t42 = run_case(load_c42(t41, 0), 42, 11) in
  let t43 = run_case(load_c43(t42, 0), 43, 12) in
  finalize(t43);
