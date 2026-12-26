// Pure-GS zero-libc Linux/POSIX /etc/sudoers policy syntax validator gate.
// Strictly synthetic test vectors; flat iterate; linear s:ints.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x5355444F ("SUDO"), pass_count, total_tests=44, ok_flag, err_flag]
//   16..59     : per-test actual error code (0=valid, 1..13=error)
//   1024..1279 : scratch sudoers input buffer (max 256 bytes)
//   2048..2060 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alpha(b:int) -> int = (is_upper(b) == 1 || is_lower(b) == 1) ? 1 : 0;
fn is_alnum_u(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 95) ? 1 : 0;
fn is_upper_u(b:int) -> int = (is_upper(b) == 1 || is_digit(b) == 1 || b == 95) ? 1 : 0;
fn is_host_ch(b:int) -> int =
  (is_alnum_u(b) == 1 || b == 46 || b == 33 || b == 58 || b == 45) ? 1 : 0;
fn is_runas_ch(b:int) -> int =
  (is_alnum_u(b) == 1 || b == 58 || b == 44 || b == 33 || b == 32 || b == 9 || b == 45) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn kw_defaults(s:ints, ts:int, tlen:int) -> int =
  (tlen == 8
   && rdi(s, ts) == 68 && rdi(s, ts + 1) == 101 && rdi(s, ts + 2) == 102 && rdi(s, ts + 3) == 97
   && rdi(s, ts + 4) == 117 && rdi(s, ts + 5) == 108 && rdi(s, ts + 6) == 116 && rdi(s, ts + 7) == 115) ? 1 : 0;

fn kw_user_alias(s:ints, ts:int, tlen:int) -> int =
  (tlen == 10
   && rdi(s, ts) == 85 && rdi(s, ts + 1) == 115 && rdi(s, ts + 2) == 101 && rdi(s, ts + 3) == 114
   && rdi(s, ts + 4) == 95 && rdi(s, ts + 5) == 65 && rdi(s, ts + 6) == 108 && rdi(s, ts + 7) == 105
   && rdi(s, ts + 8) == 97 && rdi(s, ts + 9) == 115) ? 1 : 0;

fn kw_runas_alias(s:ints, ts:int, tlen:int) -> int =
  (tlen == 11
   && rdi(s, ts) == 82 && rdi(s, ts + 1) == 117 && rdi(s, ts + 2) == 110 && rdi(s, ts + 3) == 97
   && rdi(s, ts + 4) == 115 && rdi(s, ts + 5) == 95 && rdi(s, ts + 6) == 65 && rdi(s, ts + 7) == 108
   && rdi(s, ts + 8) == 105 && rdi(s, ts + 9) == 97 && rdi(s, ts + 10) == 115) ? 1 : 0;

fn kw_host_alias(s:ints, ts:int, tlen:int) -> int =
  (tlen == 10
   && rdi(s, ts) == 72 && rdi(s, ts + 1) == 111 && rdi(s, ts + 2) == 115 && rdi(s, ts + 3) == 116
   && rdi(s, ts + 4) == 95 && rdi(s, ts + 5) == 65 && rdi(s, ts + 6) == 108 && rdi(s, ts + 7) == 105
   && rdi(s, ts + 8) == 97 && rdi(s, ts + 9) == 115) ? 1 : 0;

fn kw_cmnd_alias(s:ints, ts:int, tlen:int) -> int =
  (tlen == 10
   && rdi(s, ts) == 67 && rdi(s, ts + 1) == 109 && rdi(s, ts + 2) == 110 && rdi(s, ts + 3) == 100
   && rdi(s, ts + 4) == 95 && rdi(s, ts + 5) == 65 && rdi(s, ts + 6) == 108 && rdi(s, ts + 7) == 105
   && rdi(s, ts + 8) == 97 && rdi(s, ts + 9) == 115) ? 1 : 0;

fn kw_is_alias(s:ints, ts:int, tlen:int) -> int =
  (kw_user_alias(s, ts, tlen) == 1 || kw_runas_alias(s, ts, tlen) == 1
   || kw_host_alias(s, ts, tlen) == 1 || kw_cmnd_alias(s, ts, tlen) == 1) ? 1 : 0;

fn kw_nopasswd(s:ints, ts:int, tlen:int) -> int =
  (tlen == 8
   && rdi(s, ts) == 78 && rdi(s, ts + 1) == 79 && rdi(s, ts + 2) == 80 && rdi(s, ts + 3) == 65
   && rdi(s, ts + 4) == 83 && rdi(s, ts + 5) == 83 && rdi(s, ts + 6) == 87 && rdi(s, ts + 7) == 68) ? 1 : 0;

fn kw_passwd(s:ints, ts:int, tlen:int) -> int =
  (tlen == 6
   && rdi(s, ts) == 80 && rdi(s, ts + 1) == 65 && rdi(s, ts + 2) == 83
   && rdi(s, ts + 3) == 83 && rdi(s, ts + 4) == 87 && rdi(s, ts + 5) == 68) ? 1 : 0;

fn kw_include_hdr(s:ints, ts:int, tlen:int) -> int =
  (tlen == 7
   && rdi(s, ts) == 105 && rdi(s, ts + 1) == 110 && rdi(s, ts + 2) == 99 && rdi(s, ts + 3) == 108
   && rdi(s, ts + 4) == 117 && rdi(s, ts + 5) == 100 && rdi(s, ts + 6) == 101) ? 1 : 0;

fn kw_includedir_hdr(s:ints, ts:int, tlen:int) -> int =
  (tlen == 10
   && rdi(s, ts) == 105 && rdi(s, ts + 1) == 110 && rdi(s, ts + 2) == 99 && rdi(s, ts + 3) == 108
   && rdi(s, ts + 4) == 117 && rdi(s, ts + 5) == 100 && rdi(s, ts + 6) == 101
   && rdi(s, ts + 7) == 100 && rdi(s, ts + 8) == 105 && rdi(s, ts + 9) == 114) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = rd(s, 2051) in
  (cur == 0) ? wr(s, 2051, code) : s;

fn inc_rules(s:ints) -> ints =
  let rc = rd(s, 2052) in
  wr(wr(s, 2052, rc + 1), 2053, 0);

fn next_st_first_tok(s:ints, i:int, b:int, ts:int) -> int =
  let tlen = i - ts in
  (b == 10 || b == 13) ? ((kw_defaults(s, ts, tlen) == 1) ? 700 : 600) :
  (is_ws(b) == 1) ?
    ((kw_defaults(s, ts, tlen) == 1) ? 10 :
     (kw_is_alias(s, ts, tlen) == 1) ? 20 : 30) :
  (b == 61) ? 600 :
  2;

fn next_st_comment_hdr(s:ints, i:int, b:int, ts:int) -> int =
  let tlen = i - ts in
  (b == 10 || b == 13) ?
    ((kw_include_hdr(s, ts, tlen) == 1 || kw_includedir_hdr(s, ts, tlen) == 1) ? 400 : 0) :
  (is_ws(b) == 1) ?
    ((kw_include_hdr(s, ts, tlen) == 1 || kw_includedir_hdr(s, ts, tlen) == 1) ? 3 : 1) :
  4;

fn next_st_cmd_upper(s:ints, i:int, b:int, ts:int) -> int =
  let tlen = i - ts in
  (is_upper_u(b) == 1) ? 39 :
  (b == 58) ?
    ((kw_nopasswd(s, ts, tlen) == 1 || kw_passwd(s, ts, tlen) == 1) ? 36 : 1300) :
  (b == 44) ? 36 :
  (is_ws(b) == 1) ? 40 :
  (b == 10 || b == 13) ? 900 :
  1300;

fn step_code(s:ints, i:int, b:int, st:int, ts:int, prev:int) -> int =
  (st == 0) ?
    ((is_ws(b) == 1 || b == 10 || b == 13) ? 0 :
     (b == 35) ? 4 : 2) :
  (st == 4) ? next_st_comment_hdr(s, i, b, ts) :
  (st == 1) ? ((b == 10 || b == 13) ? 0 : 1) :
  (st == 3) ?
    ((is_ws(b) == 1) ? 3 :
     (b == 10 || b == 13) ? 400 : 5) :
  (st == 5) ?
    ((b == 46 && prev == 46) ? 500 :
     (b == 10 || b == 13) ? 0 : 5) :
  (st == 2) ? next_st_first_tok(s, i, b, ts) :
  (st == 10) ?
    ((is_ws(b) == 1) ? 10 :
     (b == 33) ? 11 :
     (is_alnum_u(b) == 1) ? 12 : 700) :
  (st == 11) ? ((is_alnum_u(b) == 1) ? 12 : 700) :
  (st == 12) ?
    ((is_alnum_u(b) == 1) ? 12 :
     (b == 61) ? 13 :
     (b == 44) ? 10 :
     (is_ws(b) == 1) ? 14 :
     (b == 10 || b == 13) ? 900 : 700) :
  (st == 13) ?
    ((is_ws(b) == 1 || b == 10 || b == 13 || b == 44) ? 700 : 15) :
  (st == 15) ?
    ((b == 46 && prev == 46) ? 500 :
     (b == 44) ? 10 :
     (is_ws(b) == 1) ? 14 :
     (b == 10 || b == 13) ? 900 : 15) :
  (st == 14) ?
    ((is_ws(b) == 1) ? 14 :
     (b == 44) ? 10 :
     (b == 10 || b == 13) ? 900 : 700) :
  (st == 20) ?
    ((is_ws(b) == 1) ? 20 :
     (is_upper(b) == 1) ? 21 : 800) :
  (st == 21) ?
    ((is_upper_u(b) == 1) ? 21 :
     (is_ws(b) == 1) ? 22 :
     (b == 61) ? 23 : 800) :
  (st == 22) ?
    ((is_ws(b) == 1) ? 22 :
     (b == 61) ? 23 : 901) :
  (st == 23) ?
    ((is_ws(b) == 1) ? 23 :
     (b == 10 || b == 13 || b == 44) ? 1000 : 24) :
  (st == 24) ?
    ((b == 46 && prev == 46) ? 500 :
     (b == 44) ? 23 :
     (b == 10 || b == 13) ? 900 : 24) :
  (st == 30) ?
    ((is_ws(b) == 1) ? 30 :
     (is_host_ch(b) == 1) ? 31 :
     (b == 10 || b == 13 || b == 61) ? 901 : 600) :
  (st == 31) ?
    ((is_host_ch(b) == 1) ? 31 :
     (b == 61) ? 32 :
     (is_ws(b) == 1) ? 33 :
     (b == 10 || b == 13) ? 901 : 600) :
  (st == 33) ?
    ((is_ws(b) == 1) ? 33 :
     (b == 61) ? 32 : 901) :
  (st == 32) ?
    ((is_ws(b) == 1) ? 32 :
     (b == 40) ? 34 : 1100) :
  (st == 34) ?
    ((is_ws(b) == 1) ? 34 :
     (b == 41 || b == 10 || b == 13) ? 1100 :
     (is_runas_ch(b) == 1) ? 35 : 1100) :
  (st == 35) ?
    ((b == 41) ? 36 :
     (b == 10 || b == 13) ? 1100 :
     (is_runas_ch(b) == 1) ? 35 : 1100) :
  (st == 36) ?
    ((is_ws(b) == 1) ? 36 :
     (b == 10 || b == 13) ? 1200 :
     (b == 47) ? 38 :
     (is_upper(b) == 1) ? 39 : 1300) :
  (st == 38) ?
    ((b == 46 && prev == 46) ? 500 :
     (b == 44) ? 36 :
     (b == 10 || b == 13) ? 900 : 38) :
  (st == 39) ? next_st_cmd_upper(s, i, b, ts) :
  (st == 40) ?
    ((b == 46 && prev == 46) ? 500 :
     (b == 44) ? 36 :
     (b == 10 || b == 13) ? 900 : 40) :
  600;

fn code_to_err(c:int) -> int =
  (c == 400) ? 4 :
  (c == 500) ? 5 :
  (c == 600) ? 6 :
  (c == 700) ? 7 :
  (c == 800) ? 8 :
  (c == 901) ? 9 :
  (c == 1000) ? 10 :
  (c == 1100) ? 11 :
  (c == 1200) ? 12 :
  (c == 1300) ? 13 : 0;

fn apply_code(s:ints, i:int, b:int, st:int, c:int) -> ints =
  let e = code_to_err(c) in
  let new_ts = ((st == 0 && b != 35 && is_ws(b) == 0 && b != 10 && b != 13)
                || (st == 0 && b == 35)
                || (st == 36 && is_ws(b) == 0 && b != 10 && b != 13)) ? ((b == 35 && st == 0) ? i + 1 : i) : rd(s, 2054) in
  let s1 = wr(s, 2054, new_ts) in
  let s2 = wr(s1, 2056, b) in
  (e != 0) ? set_err(s2, e) :
  (c == 900) ? inc_rules(s2) :
  wr(s2, 2053, c);

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 2) :
  let st = rd(s, 2053) in
  let ts = rd(s, 2054) in
  let prev = rd(s, 2056) in
  let c = step_code(s, i, b, st, ts, prev) in
  apply_code(s, i, b, st, c);

fn validate_buf(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len == 0) ? wr(s, 2051, 1) :
  let s1 = wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2056, 0) in
  let s2 = iterate(step_byte, 256, s1, len) in
  let e = rd(s2, 2051) in
  let rc = rd(s2, 2052) in
  (e != 0) ? s2 :
  (rc == 0) ? wr(s2, 2051, 3) : s2;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let sv = validate_buf(s) in
  let got = rd(sv, 2051) in
  let ok = (got == exp) ? 1 : 0 in
  let p = rd(sv, 2059) in
  let t = rd(sv, 2060) in
  wr(wr(wr(sv, 2059, p + ok), 2060, t + 1), 16 + idx, got);

fn load_c0(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 95) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 116) in
  wr(s17, 2048, 18);

fn load_c1(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 33) in
  let s10 = wr(s9, 1034, 118) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 98) in
  let s15 = wr(s14, 1039, 108) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 119) in
  wr(s18, 2048, 19);

fn load_c2(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 99) in
  let s12 = wr(s11, 1036, 117) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 95) in
  let s16 = wr(s15, 1040, 112) in
  let s17 = wr(s16, 1041, 97) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 104) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 117) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 114) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 98) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 58) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 47) in
  let s36 = wr(s35, 1060, 98) in
  let s37 = wr(s36, 1061, 105) in
  let s38 = wr(s37, 1062, 110) in
  let s39 = wr(s38, 1063, 58) in
  let s40 = wr(s39, 1064, 47) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 98) in
  let s43 = wr(s42, 1067, 105) in
  let s44 = wr(s43, 1068, 110) in
  let s45 = wr(s44, 1069, 58) in
  let s46 = wr(s45, 1070, 47) in
  let s47 = wr(s46, 1071, 98) in
  let s48 = wr(s47, 1072, 105) in
  let s49 = wr(s48, 1073, 110) in
  wr(s49, 2048, 50);

fn load_c3(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 95) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 44) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 109) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 108) in
  let s24 = wr(s23, 1048, 95) in
  let s25 = wr(s24, 1049, 98) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 100) in
  let s28 = wr(s27, 1052, 112) in
  let s29 = wr(s28, 1053, 97) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 115) in
  wr(s31, 2048, 32);

fn load_c4(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 85) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 68) in
  let s13 = wr(s12, 1037, 77) in
  let s14 = wr(s13, 1038, 73) in
  let s15 = wr(s14, 1039, 78) in
  let s16 = wr(s15, 1040, 83) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 44) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 98) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 98) in
  wr(s29, 2048, 30);

fn load_c5(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 82) in
  let s1 = wr(s0, 1025, 117) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 95) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 108) in
  let s8 = wr(s7, 1032, 105) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 79) in
  let s13 = wr(s12, 1037, 80) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 44) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 114) in
  wr(s30, 2048, 31);

fn load_c6(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 72) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 83) in
  let s12 = wr(s11, 1036, 69) in
  let s13 = wr(s12, 1037, 82) in
  let s14 = wr(s13, 1038, 86) in
  let s15 = wr(s14, 1039, 69) in
  let s16 = wr(s15, 1040, 82) in
  let s17 = wr(s16, 1041, 83) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 119) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 98) in
  let s24 = wr(s23, 1048, 48) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 44) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 98) in
  let s30 = wr(s29, 1054, 48) in
  let s31 = wr(s30, 1055, 49) in
  wr(s31, 2048, 32);

fn load_c7(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 67) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 100) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 78) in
  let s12 = wr(s11, 1036, 69) in
  let s13 = wr(s12, 1037, 84) in
  let s14 = wr(s13, 1038, 87) in
  let s15 = wr(s14, 1039, 79) in
  let s16 = wr(s15, 1040, 82) in
  let s17 = wr(s16, 1041, 75) in
  let s18 = wr(s17, 1042, 73) in
  let s19 = wr(s18, 1043, 78) in
  let s20 = wr(s19, 1044, 71) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 98) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 47) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 44) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 47) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 98) in
  let s40 = wr(s39, 1064, 105) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 47) in
  let s43 = wr(s42, 1067, 105) in
  let s44 = wr(s43, 1068, 102) in
  let s45 = wr(s44, 1069, 99) in
  let s46 = wr(s45, 1070, 111) in
  let s47 = wr(s46, 1071, 110) in
  let s48 = wr(s47, 1072, 102) in
  let s49 = wr(s48, 1073, 105) in
  let s50 = wr(s49, 1074, 103) in
  wr(s50, 2048, 51);

fn load_c8(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 114) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 76) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 61) in
  let s9 = wr(s8, 1033, 40) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 65) in
  let s15 = wr(s14, 1039, 76) in
  let s16 = wr(s15, 1040, 76) in
  let s17 = wr(s16, 1041, 41) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 65) in
  let s20 = wr(s19, 1044, 76) in
  let s21 = wr(s20, 1045, 76) in
  wr(s21, 2048, 22);

fn load_c9(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 41) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 78) in
  let s18 = wr(s17, 1042, 79) in
  let s19 = wr(s18, 1043, 80) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 83) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 87) in
  let s24 = wr(s23, 1048, 68) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 117) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 98) in
  let s33 = wr(s32, 1057, 105) in
  let s34 = wr(s33, 1058, 110) in
  let s35 = wr(s34, 1059, 47) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 121) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 109) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 116) in
  let s44 = wr(s43, 1068, 108) in
  let s45 = wr(s44, 1069, 32) in
  let s46 = wr(s45, 1070, 114) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 115) in
  let s49 = wr(s48, 1073, 116) in
  let s50 = wr(s49, 1074, 97) in
  let s51 = wr(s50, 1075, 114) in
  let s52 = wr(s51, 1076, 116) in
  let s53 = wr(s52, 1077, 32) in
  let s54 = wr(s53, 1078, 97) in
  let s55 = wr(s54, 1079, 112) in
  let s56 = wr(s55, 1080, 112) in
  wr(s56, 2048, 57);

fn load_c10(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 98) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 98) in
  let s3 = wr(s2, 1027, 32) in
  let s4 = wr(s3, 1028, 119) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 98) in
  let s7 = wr(s6, 1031, 48) in
  let s8 = wr(s7, 1032, 49) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 41) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 80) in
  let s18 = wr(s17, 1042, 65) in
  let s19 = wr(s18, 1043, 83) in
  let s20 = wr(s19, 1044, 83) in
  let s21 = wr(s20, 1045, 87) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 58) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 98) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 47) in
  let s30 = wr(s29, 1054, 108) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 44) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 47) in
  let s35 = wr(s34, 1059, 117) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 114) in
  let s38 = wr(s37, 1062, 47) in
  let s39 = wr(s38, 1063, 98) in
  let s40 = wr(s39, 1064, 105) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 47) in
  let s43 = wr(s42, 1067, 105) in
  let s44 = wr(s43, 1068, 100) in
  wr(s44, 2048, 45);

fn load_c11(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 37) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 117) in
  let s3 = wr(s2, 1027, 100) in
  let s4 = wr(s3, 1028, 111) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 76) in
  let s14 = wr(s13, 1038, 58) in
  let s15 = wr(s14, 1039, 65) in
  let s16 = wr(s15, 1040, 76) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 41) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 76) in
  let s22 = wr(s21, 1046, 76) in
  wr(s22, 2048, 23);

fn load_c12(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 65) in
  let s1 = wr(s0, 1025, 68) in
  let s2 = wr(s1, 1026, 77) in
  let s3 = wr(s2, 1027, 73) in
  let s4 = wr(s3, 1028, 78) in
  let s5 = wr(s4, 1029, 83) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 83) in
  let s8 = wr(s7, 1032, 69) in
  let s9 = wr(s8, 1033, 82) in
  let s10 = wr(s9, 1034, 86) in
  let s11 = wr(s10, 1035, 69) in
  let s12 = wr(s11, 1036, 82) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 61) in
  let s15 = wr(s14, 1039, 40) in
  let s16 = wr(s15, 1040, 79) in
  let s17 = wr(s16, 1041, 80) in
  let s18 = wr(s17, 1042, 41) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 78) in
  let s21 = wr(s20, 1045, 69) in
  let s22 = wr(s21, 1046, 84) in
  let s23 = wr(s22, 1047, 87) in
  let s24 = wr(s23, 1048, 79) in
  let s25 = wr(s24, 1049, 82) in
  let s26 = wr(s25, 1050, 75) in
  let s27 = wr(s26, 1051, 73) in
  let s28 = wr(s27, 1052, 78) in
  let s29 = wr(s28, 1053, 71) in
  wr(s29, 2048, 30);

fn load_c13(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 41) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 78) in
  let s18 = wr(s17, 1042, 79) in
  let s19 = wr(s18, 1043, 80) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 83) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 87) in
  let s24 = wr(s23, 1048, 68) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 47) in
  let s31 = wr(s30, 1055, 98) in
  let s32 = wr(s31, 1056, 105) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 47) in
  let s35 = wr(s34, 1059, 117) in
  let s36 = wr(s35, 1060, 112) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 109) in
  let s40 = wr(s39, 1064, 101) in
  wr(s40, 2048, 41);

fn load_c14(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 65) in
  let s16 = wr(s15, 1040, 76) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 40) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 76) in
  let s22 = wr(s21, 1046, 76) in
  let s23 = wr(s22, 1047, 41) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 65) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 76) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);

fn load_c15(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 13) in
  let s1 = wr(s0, 1025, 10) in
  let s2 = wr(s1, 1026, 68) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 102) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 117) in
  let s7 = wr(s6, 1031, 108) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 118) in
  let s14 = wr(s13, 1038, 95) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 13) in
  let s21 = wr(s20, 1045, 10) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 111) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 65) in
  let s28 = wr(s27, 1052, 76) in
  let s29 = wr(s28, 1053, 76) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 40) in
  let s32 = wr(s31, 1056, 65) in
  let s33 = wr(s32, 1057, 76) in
  let s34 = wr(s33, 1058, 76) in
  let s35 = wr(s34, 1059, 41) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 65) in
  let s38 = wr(s37, 1062, 76) in
  let s39 = wr(s38, 1063, 76) in
  let s40 = wr(s39, 1064, 13) in
  let s41 = wr(s40, 1065, 10) in
  wr(s41, 2048, 42);

fn load_c16(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 99) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 117) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 46) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 32) in
  let s32 = wr(s31, 1056, 65) in
  let s33 = wr(s32, 1057, 76) in
  let s34 = wr(s33, 1058, 76) in
  let s35 = wr(s34, 1059, 61) in
  let s36 = wr(s35, 1060, 40) in
  let s37 = wr(s36, 1061, 65) in
  let s38 = wr(s37, 1062, 76) in
  let s39 = wr(s38, 1063, 76) in
  let s40 = wr(s39, 1064, 41) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 65) in
  let s43 = wr(s42, 1067, 76) in
  let s44 = wr(s43, 1068, 76) in
  wr(s44, 2048, 45);

fn load_c17(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 47) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 99) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 46) in
  let s22 = wr(s21, 1046, 108) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 99) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 108) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 68) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 102) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 117) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 95) in
  let s41 = wr(s40, 1065, 112) in
  let s42 = wr(s41, 1066, 116) in
  let s43 = wr(s42, 1067, 121) in
  wr(s43, 2048, 44);

fn load_c18(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 95) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 49) in
  let s28 = wr(s27, 1052, 53) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);

fn load_c19(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 99) in
  let s1 = wr(s0, 1025, 104) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 105) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 98) in
  let s10 = wr(s9, 1034, 48) in
  let s11 = wr(s10, 1035, 49) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 40) in
  let s14 = wr(s13, 1038, 112) in
  let s15 = wr(s14, 1039, 111) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 103) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 41) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 117) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 47) in
  let s29 = wr(s28, 1053, 98) in
  let s30 = wr(s29, 1054, 105) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 47) in
  let s33 = wr(s32, 1057, 112) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 113) in
  let s36 = wr(s35, 1060, 108) in
  wr(s36, 2048, 37);

fn load_c20(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 85) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 68) in
  let s12 = wr(s11, 1036, 69) in
  let s13 = wr(s12, 1037, 86) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 32) in
  let s16 = wr(s15, 1040, 61) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 118) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 44) in
  let s23 = wr(s22, 1047, 100) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 118) in
  let s26 = wr(s25, 1050, 50) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 72) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 95) in
  let s33 = wr(s32, 1057, 65) in
  let s34 = wr(s33, 1058, 108) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 72) in
  let s40 = wr(s39, 1064, 49) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 104) in
  let s45 = wr(s44, 1069, 111) in
  let s46 = wr(s45, 1070, 115) in
  let s47 = wr(s46, 1071, 116) in
  let s48 = wr(s47, 1072, 45) in
  let s49 = wr(s48, 1073, 49) in
  let s50 = wr(s49, 1074, 10) in
  let s51 = wr(s50, 1075, 68) in
  let s52 = wr(s51, 1076, 69) in
  let s53 = wr(s52, 1077, 86) in
  let s54 = wr(s53, 1078, 83) in
  let s55 = wr(s54, 1079, 32) in
  let s56 = wr(s55, 1080, 72) in
  let s57 = wr(s56, 1081, 49) in
  let s58 = wr(s57, 1082, 61) in
  let s59 = wr(s58, 1083, 40) in
  let s60 = wr(s59, 1084, 114) in
  let s61 = wr(s60, 1085, 111) in
  let s62 = wr(s61, 1086, 111) in
  let s63 = wr(s62, 1087, 116) in
  let s64 = wr(s63, 1088, 41) in
  let s65 = wr(s64, 1089, 32) in
  let s66 = wr(s65, 1090, 78) in
  let s67 = wr(s66, 1091, 79) in
  let s68 = wr(s67, 1092, 80) in
  let s69 = wr(s68, 1093, 65) in
  let s70 = wr(s69, 1094, 83) in
  let s71 = wr(s70, 1095, 83) in
  let s72 = wr(s71, 1096, 87) in
  let s73 = wr(s72, 1097, 68) in
  let s74 = wr(s73, 1098, 58) in
  let s75 = wr(s74, 1099, 32) in
  let s76 = wr(s75, 1100, 47) in
  let s77 = wr(s76, 1101, 117) in
  let s78 = wr(s77, 1102, 115) in
  let s79 = wr(s78, 1103, 114) in
  let s80 = wr(s79, 1104, 47) in
  let s81 = wr(s80, 1105, 98) in
  let s82 = wr(s81, 1106, 105) in
  let s83 = wr(s82, 1107, 110) in
  let s84 = wr(s83, 1108, 47) in
  let s85 = wr(s84, 1109, 103) in
  let s86 = wr(s85, 1110, 105) in
  let s87 = wr(s86, 1111, 116) in
  let s88 = wr(s87, 1112, 44) in
  let s89 = wr(s88, 1113, 32) in
  let s90 = wr(s89, 1114, 47) in
  let s91 = wr(s90, 1115, 117) in
  let s92 = wr(s91, 1116, 115) in
  let s93 = wr(s92, 1117, 114) in
  let s94 = wr(s93, 1118, 47) in
  let s95 = wr(s94, 1119, 98) in
  let s96 = wr(s95, 1120, 105) in
  let s97 = wr(s96, 1121, 110) in
  let s98 = wr(s97, 1122, 47) in
  let s99 = wr(s98, 1123, 109) in
  let s100 = wr(s99, 1124, 97) in
  let s101 = wr(s100, 1125, 107) in
  let s102 = wr(s101, 1126, 101) in
  wr(s102, 2048, 103);

fn load_c21(s:ints, _d:int) -> ints =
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
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 68) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 102) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 117) in
  let s23 = wr(s22, 1047, 108) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 118) in
  let s30 = wr(s29, 1054, 95) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 10) in
  let s37 = wr(s36, 1061, 10) in
  let s38 = wr(s37, 1062, 85) in
  let s39 = wr(s38, 1063, 115) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 114) in
  let s42 = wr(s41, 1066, 95) in
  let s43 = wr(s42, 1067, 65) in
  let s44 = wr(s43, 1068, 108) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 97) in
  let s47 = wr(s46, 1071, 115) in
  let s48 = wr(s47, 1072, 32) in
  let s49 = wr(s48, 1073, 79) in
  let s50 = wr(s49, 1074, 80) in
  let s51 = wr(s50, 1075, 83) in
  let s52 = wr(s51, 1076, 32) in
  let s53 = wr(s52, 1077, 61) in
  let s54 = wr(s53, 1078, 32) in
  let s55 = wr(s54, 1079, 111) in
  let s56 = wr(s55, 1080, 112) in
  let s57 = wr(s56, 1081, 115) in
  let s58 = wr(s57, 1082, 49) in
  let s59 = wr(s58, 1083, 10) in
  let s60 = wr(s59, 1084, 79) in
  let s61 = wr(s60, 1085, 80) in
  let s62 = wr(s61, 1086, 83) in
  let s63 = wr(s62, 1087, 32) in
  let s64 = wr(s63, 1088, 65) in
  let s65 = wr(s64, 1089, 76) in
  let s66 = wr(s65, 1090, 76) in
  let s67 = wr(s66, 1091, 61) in
  let s68 = wr(s67, 1092, 40) in
  let s69 = wr(s68, 1093, 114) in
  let s70 = wr(s69, 1094, 111) in
  let s71 = wr(s70, 1095, 111) in
  let s72 = wr(s71, 1096, 116) in
  let s73 = wr(s72, 1097, 41) in
  let s74 = wr(s73, 1098, 32) in
  let s75 = wr(s74, 1099, 65) in
  let s76 = wr(s75, 1100, 76) in
  let s77 = wr(s76, 1101, 76) in
  let s78 = wr(s77, 1102, 10) in
  wr(s78, 2048, 79);

fn load_c22(s:ints, _d:int) -> ints =
  wr(s, 2048, 0);

fn load_c23(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 114) in
  let s1 = wr(s0, 1025, 111) in
  let s2 = wr(s1, 1026, 111) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 76) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 61) in
  let s9 = wr(s8, 1033, 40) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 41) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 65) in
  let s16 = wr(s15, 1040, 76) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 0) in
  wr(s18, 2048, 19);

fn load_c24(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 7) in
  let s1 = wr(s0, 1025, 68) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 102) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 115) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 95) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 116) in
  wr(s18, 2048, 19);

fn load_c25(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 95) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 127) in
  wr(s18, 2048, 19);

fn load_c26(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 106) in
  let s3 = wr(s2, 1027, 117) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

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
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 114) in
  wr(s10, 2048, 11);

fn load_c29(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 100) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 47) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 99) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 117) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 46) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 47) in
  let s27 = wr(s26, 1051, 46) in
  let s28 = wr(s27, 1052, 46) in
  let s29 = wr(s28, 1053, 47) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 118) in
  let s32 = wr(s31, 1056, 105) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 10) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 111) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 32) in
  let s40 = wr(s39, 1064, 65) in
  let s41 = wr(s40, 1065, 76) in
  let s42 = wr(s41, 1066, 76) in
  let s43 = wr(s42, 1067, 61) in
  let s44 = wr(s43, 1068, 40) in
  let s45 = wr(s44, 1069, 65) in
  let s46 = wr(s45, 1070, 76) in
  let s47 = wr(s46, 1071, 76) in
  let s48 = wr(s47, 1072, 41) in
  let s49 = wr(s48, 1073, 32) in
  let s50 = wr(s49, 1074, 65) in
  let s51 = wr(s50, 1075, 76) in
  let s52 = wr(s51, 1076, 76) in
  wr(s52, 2048, 53);

fn load_c30(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 46) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 47) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 99) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 76) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 61) in
  let s28 = wr(s27, 1052, 40) in
  let s29 = wr(s28, 1053, 65) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 76) in
  let s32 = wr(s31, 1056, 41) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 65) in
  let s35 = wr(s34, 1059, 76) in
  let s36 = wr(s35, 1060, 76) in
  wr(s36, 2048, 37);

fn load_c31(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 41) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 117) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 98) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 110) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 46) in
  let s27 = wr(s26, 1051, 46) in
  let s28 = wr(s27, 1052, 47) in
  let s29 = wr(s28, 1053, 98) in
  let s30 = wr(s29, 1054, 105) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 47) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 104) in
  wr(s34, 2048, 35);

fn load_c32(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  wr(s7, 2048, 8);

fn load_c33(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 33) in
  wr(s9, 2048, 10);

fn load_c34(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 68) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 102) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 117) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 107) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 121) in
  let s12 = wr(s11, 1036, 61) in
  wr(s12, 2048, 13);

fn load_c35(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 85) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 109) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 99) in
  let s24 = wr(s23, 1048, 101) in
  wr(s24, 2048, 25);

fn load_c36(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 67) in
  let s1 = wr(s0, 1025, 109) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 100) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 77) in
  let s12 = wr(s11, 1036, 121) in
  let s13 = wr(s12, 1037, 67) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 98) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 115) in
  wr(s25, 2048, 26);

fn load_c37(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 85) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 68) in
  let s13 = wr(s12, 1037, 77) in
  let s14 = wr(s13, 1038, 73) in
  let s15 = wr(s14, 1039, 78) in
  let s16 = wr(s15, 1040, 83) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 99) in
  let s22 = wr(s21, 1046, 101) in
  wr(s22, 2048, 23);

fn load_c38(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 85) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 95) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 105) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 68) in
  let s13 = wr(s12, 1037, 77) in
  let s14 = wr(s13, 1038, 73) in
  let s15 = wr(s14, 1039, 78) in
  let s16 = wr(s15, 1040, 83) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 61) in
  let s19 = wr(s18, 1043, 32) in
  wr(s19, 2048, 20);

fn load_c39(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 76) in
  let s14 = wr(s13, 1038, 41) in
  let s15 = wr(s14, 1039, 32) in
  let s16 = wr(s15, 1040, 65) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 76) in
  wr(s18, 2048, 19);

fn load_c40(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 76) in
  let s14 = wr(s13, 1038, 32) in
  let s15 = wr(s14, 1039, 65) in
  let s16 = wr(s15, 1040, 76) in
  let s17 = wr(s16, 1041, 76) in
  wr(s17, 2048, 18);

fn load_c41(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 41) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 47) in
  let s14 = wr(s13, 1038, 98) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 115) in
  wr(s19, 2048, 20);

fn load_c42(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 41) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 78) in
  let s18 = wr(s17, 1042, 79) in
  let s19 = wr(s18, 1043, 80) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 83) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 87) in
  let s24 = wr(s23, 1048, 68) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 32) in
  wr(s26, 2048, 27);

fn load_c43(s:ints, _d:int) -> ints =
  let s0 = wr(s, 1024, 97) in
  let s1 = wr(s0, 1025, 108) in
  let s2 = wr(s1, 1026, 105) in
  let s3 = wr(s2, 1027, 99) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 76) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 40) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 41) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 98) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 47) in
  let s22 = wr(s21, 1046, 108) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 44) in
  let s25 = wr(s24, 1049, 32) in
  wr(s25, 2048, 26);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1398096975), 1, p), 2, t), 3, ok), 4, e);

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
  let t24 = run_case(load_c24(t23, 0), 24, 2) in
  let t25 = run_case(load_c25(t24, 0), 25, 2) in
  let t26 = run_case(load_c26(t25, 0), 26, 3) in
  let t27 = run_case(load_c27(t26, 0), 27, 3) in
  let t28 = run_case(load_c28(t27, 0), 28, 4) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 5) in
  let t31 = run_case(load_c31(t30, 0), 31, 5) in
  let t32 = run_case(load_c32(t31, 0), 32, 7) in
  let t33 = run_case(load_c33(t32, 0), 33, 7) in
  let t34 = run_case(load_c34(t33, 0), 34, 7) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 8) in
  let t37 = run_case(load_c37(t36, 0), 37, 9) in
  let t38 = run_case(load_c38(t37, 0), 38, 10) in
  let t39 = run_case(load_c39(t38, 0), 39, 9) in
  let t40 = run_case(load_c40(t39, 0), 40, 11) in
  let t41 = run_case(load_c41(t40, 0), 41, 11) in
  let t42 = run_case(load_c42(t41, 0), 42, 12) in
  let t43 = run_case(load_c43(t42, 0), 43, 12) in
  finalize(t43);
