// Pure-GS zero-libc POSIX /etc/passwd 7-field entry validator gate
// Strictly synthetic test vectors (BL-051).
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x50574437 ("PWD7"), pass_count, err_count, ok_flag, total_tests=44]
//   16..59     : per-test result flags (1=PASS, 0=FAIL)
//   1024..1183 : scratch passwd input buffer (max 160 bytes)
//   2048..2095 : FSM state slots
//   2120..2135 : seen username hash table (max 16 entries)

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_nl(c:int) -> int = ((c == 10) || (c == 13)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_user_first(c:int) -> int = (((c >= 97) && (c <= 122)) || (c == 95)) ? 1 : 0;
fn is_user_rest(c:int) -> int = (((c >= 97) && (c <= 122)) || ((c >= 48) && (c <= 57)) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_pw_ch(c:int) -> int = ((c == 120) || (c == 42) || (c == 33)) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = (((c < 32) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;
fn hash_step(h:int, c:int) -> int = (h * 131 + c) % 1073741824;

fn udup_a(s:ints, cnt:int, sig:int) -> int =
  (((cnt > 0) && (rg(s, 2120) == sig)) || ((cnt > 1) && (rg(s, 2121) == sig)) || ((cnt > 2) && (rg(s, 2122) == sig)) || ((cnt > 3) && (rg(s, 2123) == sig)) || ((cnt > 4) && (rg(s, 2124) == sig)) || ((cnt > 5) && (rg(s, 2125) == sig)) || ((cnt > 6) && (rg(s, 2126) == sig)) || ((cnt > 7) && (rg(s, 2127) == sig))) ? 1 : 0;
fn udup_b(s:ints, cnt:int, sig:int) -> int =
  (((cnt > 8) && (rg(s, 2128) == sig)) || ((cnt > 9) && (rg(s, 2129) == sig)) || ((cnt > 10) && (rg(s, 2130) == sig)) || ((cnt > 11) && (rg(s, 2131) == sig)) || ((cnt > 12) && (rg(s, 2132) == sig)) || ((cnt > 13) && (rg(s, 2133) == sig)) || ((cnt > 14) && (rg(s, 2134) == sig)) || ((cnt > 15) && (rg(s, 2135) == sig))) ? 1 : 0;
fn has_udup(s:ints, cnt:int, sig:int) -> int =
  ((udup_a(s, cnt, sig) != 0) || (udup_b(s, cnt, sig) != 0)) ? 1 : 0;

fn reset_field(s:ints) -> ints =
  wg(wg(wg(wg(wg(wg(wg(s, 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2059, 0), 2060, 0), 2061, 0);

fn check_field_user_err(fl:int, bad:int, dup:int, cnt:int) -> int =
  ((fl == 0) || (fl > 32) || (bad != 0)) ? 10 : (dup != 0) ? 11 : (cnt >= 16) ? 12 : 0;

fn field_err_nonuser(fidx:int, fl:int, c0:int, dd:int, bad:int, num:int) -> int =
  (fidx == 1) ? (((fl != 1) || (is_pw_ch(c0) == 0)) ? 13 : 0) :
  (fidx == 2) ? (((fl == 0) || (bad != 0) || (num > 65535)) ? 14 : 0) :
  (fidx == 3) ? (((fl == 0) || (bad != 0) || (num > 65535)) ? 15 : 0) :
  (fidx == 4) ? 0 :
  (fidx == 5) ? (((fl == 0) || (c0 != 47) || (dd != 0)) ? 16 : 0) :
  (fidx == 6) ? ((fl == 0) ? 0 : (((c0 != 47) || (dd != 0)) ? 17 : 0)) : 18;

fn add_field_ch(s:ints, c:int) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let fh = rg(s, 2056) in
  let fc0 = rg(s, 2057) in
  let prev = rg(s, 2058) in
  let dd = rg(s, 2059) in
  let bad = rg(s, 2060) in
  let num = rg(s, 2061) in
  let bad_u = (fidx == 0) ? ((fl == 0) ? ((is_user_first(c) == 0) ? 1 : 0) : ((is_user_rest(c) == 0) ? 1 : 0)) : 0 in
  let bad_n = ((fidx == 2) || (fidx == 3)) ? ((is_dig(c) == 0) ? 1 : 0) : 0 in
  let bad2 = ((bad != 0) || (bad_u != 0) || (bad_n != 0)) ? 1 : 0 in
  let dd2 = ((dd != 0) || ((prev == 46) && (c == 46))) ? 1 : 0 in
  let n2 = (((fidx == 2) || (fidx == 3)) && (bad2 == 0) && (num < 1000000)) ? (num * 10 + (c - 48)) : num in
  let c0_2 = (fl == 0) ? c : fc0 in
  let s1 = wg(wg(wg(wg(s, 2055, fl + 1), 2056, hash_step(fh, c)), 2057, c0_2), 2058, c) in
  wg(wg(wg(s1, 2059, dd2), 2060, bad2), 2061, n2);

fn commit_colon(s:ints, fidx:int, e:int, sig:int, cnt:int) -> ints =
  (e != 0) ? wg(s, 2051, e) :
  (fidx == 0) ? reset_field(wg(wg(wg(s, 2120 + cnt, sig), 2054, cnt + 1), 2052, 1)) :
  reset_field(wg(s, 2052, fidx + 1));

fn on_colon(s:ints) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let fh = rg(s, 2056) in
  let c0 = rg(s, 2057) in
  let dd = rg(s, 2059) in
  let bad = rg(s, 2060) in
  let num = rg(s, 2061) in
  let cnt = rg(s, 2054) in
  let sig = (fh + fl * 65537) % 1073741824 in
  let dup = (fidx == 0) ? has_udup(s, cnt, sig) : 0 in
  let e = (fidx >= 6) ? 20 : (fidx == 0) ? check_field_user_err(fl, bad, dup, cnt) : field_err_nonuser(fidx, fl, c0, dd, bad, num) in
  commit_colon(s, fidx, e, sig, cnt);

fn on_nl_entry(s:ints) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let c0 = rg(s, 2057) in
  let dd = rg(s, 2059) in
  let bad = rg(s, 2060) in
  let num = rg(s, 2061) in
  let ec = rg(s, 2053) in
  let e = (fidx != 6) ? 21 : field_err_nonuser(6, fl, c0, dd, bad, num) in
  (e != 0) ? wg(s, 2051, e) : reset_field(wg(wg(wg(s, 2050, 0), 2052, 0), 2053, ec + 1));

fn start_entry(s:ints, c:int) -> ints =
  let s0 = reset_field(wg(wg(s, 2050, 1), 2052, 0)) in
  (c == 58) ? on_colon(s0) : add_field_ch(s0, c);

fn fsm_ch(s:ints, c:int) -> ints =
  let m = rg(s, 2050) in
  (m == 2) ? ((is_nl(c) != 0) ? wg(s, 2050, 0) : s) :
  (m == 0) ? ((is_nl(c) != 0) ? s : (c == 35) ? wg(s, 2050, 2) : start_entry(s, c)) :
  (is_nl(c) != 0) ? on_nl_entry(s) :
  (c == 58) ? on_colon(s) : add_field_ch(s, c);

fn fsm_step(s:ints, i:int, n:int) -> ints =
  let err = rg(s, 2051) in
  let c = rg(s, 1024 + i) in
  ((i >= n) || (err != 0)) ? s :
  (is_ctrl_bad(c) != 0) ? wg(s, 2051, 1) : fsm_ch(s, c);

fn init_state(s:ints) -> ints =
  let s1 = wg(wg(wg(wg(s, 2050, 0), 2051, 0), 2052, 0), 2053, 0) in
  reset_field(wg(s1, 2054, 0));

fn finalize_eof(s:ints) -> ints =
  let err = rg(s, 2051) in
  let m = rg(s, 2050) in
  (err != 0) ? s : (m == 1) ? on_nl_entry(s) : s;

fn check_pw(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(fsm_step, 160, s0, n) in
  let sf = finalize_eof(s1) in
  let err = rg(sf, 2051) in
  let ec = rg(sf, 2053) in
  let res = ((err == 0) && (ec >= 1)) ? 1 : 0 in
  wg(sf, 2090, res);

// v00_min_root (len=30, exp=1)
fn lv0_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 114), 1025, 111), 1026, 111), 1027, 116), 1028, 58), 1029, 120), 1030, 58), 1031, 48);
fn lv0_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 48), 1034, 58), 1035, 114), 1036, 111), 1037, 111), 1038, 116), 1039, 58);
fn lv0_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 47), 1041, 114), 1042, 111), 1043, 111), 1044, 116), 1045, 58), 1046, 47), 1047, 98);
fn lv0_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1048, 105), 1049, 110), 1050, 47), 1051, 115), 1052, 104), 1053, 10);
fn load_v0(s:ints) -> ints = lv0_3(lv0_2(lv0_1(lv0_0(s))));
// v01_no_trail_nl (len=45, exp=1)
fn lv1_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 108), 1026, 105), 1027, 99), 1028, 101), 1029, 58), 1030, 120), 1031, 58);
fn lv1_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 48), 1036, 58), 1037, 49), 1038, 48), 1039, 48);
fn lv1_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 48), 1041, 58), 1042, 65), 1043, 108), 1044, 105), 1045, 99), 1046, 101), 1047, 58);
fn lv1_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 47), 1049, 104), 1050, 111), 1051, 109), 1052, 101), 1053, 47), 1054, 97), 1055, 108);
fn lv1_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 105), 1057, 99), 1058, 101), 1059, 58), 1060, 47), 1061, 98), 1062, 105), 1063, 110);
fn lv1_5(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1064, 47), 1065, 98), 1066, 97), 1067, 115), 1068, 104);
fn load_v1(s:ints) -> ints = lv1_5(lv1_4(lv1_3(lv1_2(lv1_1(lv1_0(s))))));
// v02_crlf (len=39, exp=1)
fn lv2_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 98), 1025, 111), 1026, 98), 1027, 58), 1028, 120), 1029, 58), 1030, 49), 1031, 48);
fn lv2_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 49), 1034, 58), 1035, 49), 1036, 48), 1037, 48), 1038, 49), 1039, 58);
fn lv2_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 66), 1041, 111), 1042, 98), 1043, 58), 1044, 47), 1045, 104), 1046, 111), 1047, 109);
fn lv2_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 47), 1050, 98), 1051, 111), 1052, 98), 1053, 58), 1054, 47), 1055, 98);
fn lv2_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1056, 105), 1057, 110), 1058, 47), 1059, 115), 1060, 104), 1061, 13), 1062, 10);
fn load_v2(s:ints) -> ints = lv2_4(lv2_3(lv2_2(lv2_1(lv2_0(s)))));
// v03_pw_star (len=59, exp=1)
fn lv3_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 111), 1026, 98), 1027, 111), 1028, 100), 1029, 121), 1030, 58), 1031, 42);
fn lv3_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 54), 1034, 53), 1035, 53), 1036, 51), 1037, 52), 1038, 58), 1039, 54);
fn lv3_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 53), 1041, 53), 1042, 51), 1043, 52), 1044, 58), 1045, 110), 1046, 111), 1047, 98);
fn lv3_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 111), 1049, 100), 1050, 121), 1051, 58), 1052, 47), 1053, 110), 1054, 111), 1055, 110);
fn lv3_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 101), 1057, 120), 1058, 105), 1059, 115), 1060, 116), 1061, 101), 1062, 110), 1063, 116);
fn lv3_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 58), 1065, 47), 1066, 117), 1067, 115), 1068, 114), 1069, 47), 1070, 115), 1071, 98);
fn lv3_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 105), 1073, 110), 1074, 47), 1075, 110), 1076, 111), 1077, 108), 1078, 111), 1079, 103);
fn lv3_7(s:ints) -> ints = wg(wg(wg(s, 1080, 105), 1081, 110), 1082, 10);
fn load_v3(s:ints) -> ints = lv3_7(lv3_6(lv3_5(lv3_4(lv3_3(lv3_2(lv3_1(lv3_0(s))))))));
// v04_pw_bang (len=54, exp=1)
fn lv4_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 118), 1026, 99), 1027, 58), 1028, 33), 1029, 58), 1030, 57), 1031, 57);
fn lv4_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 57), 1033, 58), 1034, 57), 1035, 57), 1036, 57), 1037, 58), 1038, 83), 1039, 101);
fn lv4_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 114), 1041, 118), 1042, 105), 1043, 99), 1044, 101), 1045, 32), 1046, 65), 1047, 99);
fn lv4_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 99), 1049, 111), 1050, 117), 1051, 110), 1052, 116), 1053, 58), 1054, 47), 1055, 118);
fn lv4_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 97), 1057, 114), 1058, 47), 1059, 108), 1060, 105), 1061, 98), 1062, 47), 1063, 115);
fn lv4_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 118), 1065, 99), 1066, 58), 1067, 47), 1068, 98), 1069, 105), 1070, 110), 1071, 47);
fn lv4_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1072, 102), 1073, 97), 1074, 108), 1075, 115), 1076, 101), 1077, 10);
fn load_v4(s:ints) -> ints = lv4_6(lv4_5(lv4_4(lv4_3(lv4_2(lv4_1(lv4_0(s)))))));
// v05_empty_gecos (len=42, exp=1)
fn lv5_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 97), 1026, 101), 1027, 109), 1028, 111), 1029, 110), 1030, 58), 1031, 120);
fn lv5_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 49), 1034, 58), 1035, 49), 1036, 58), 1037, 58), 1038, 47), 1039, 117);
fn lv5_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 115), 1041, 114), 1042, 47), 1043, 115), 1044, 98), 1045, 105), 1046, 110), 1047, 58);
fn lv5_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 47), 1049, 117), 1050, 115), 1051, 114), 1052, 47), 1053, 115), 1054, 98), 1055, 105);
fn lv5_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 110), 1057, 47), 1058, 110), 1059, 111), 1060, 108), 1061, 111), 1062, 103), 1063, 105);
fn lv5_5(s:ints) -> ints = wg(wg(s, 1064, 110), 1065, 10);
fn load_v5(s:ints) -> ints = lv5_5(lv5_4(lv5_3(lv5_2(lv5_1(lv5_0(s))))));
// v06_empty_shell (len=26, exp=1)
fn lv6_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 121), 1026, 110), 1027, 99), 1028, 58), 1029, 120), 1030, 58), 1031, 52);
fn lv6_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 54), 1034, 53), 1035, 53), 1036, 51), 1037, 52), 1038, 58), 1039, 115);
fn lv6_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 121), 1041, 110), 1042, 99), 1043, 58), 1044, 47), 1045, 98), 1046, 105), 1047, 110);
fn lv6_3(s:ints) -> ints = wg(wg(s, 1048, 58), 1049, 10);
fn load_v6(s:ints) -> ints = lv6_3(lv6_2(lv6_1(lv6_0(s))));
// v07_user_underscore (len=49, exp=1)
fn lv7_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 95), 1025, 97), 1026, 112), 1027, 116), 1028, 58), 1029, 120), 1030, 58), 1031, 49);
fn lv7_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 54), 1036, 53), 1037, 53), 1038, 51), 1039, 52);
fn lv7_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 58), 1042, 47), 1043, 110), 1044, 111), 1045, 110), 1046, 101), 1047, 120);
fn lv7_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 105), 1049, 115), 1050, 116), 1051, 101), 1052, 110), 1053, 116), 1054, 58), 1055, 47);
fn lv7_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 117), 1057, 115), 1058, 114), 1059, 47), 1060, 115), 1061, 98), 1062, 105), 1063, 110);
fn lv7_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 47), 1065, 110), 1066, 111), 1067, 108), 1068, 111), 1069, 103), 1070, 105), 1071, 110);
fn lv7_6(s:ints) -> ints = wg(s, 1072, 10);
fn load_v7(s:ints) -> ints = lv7_6(lv7_5(lv7_4(lv7_3(lv7_2(lv7_1(lv7_0(s)))))));
// v08_user_dash_num (len=47, exp=1)
fn lv8_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 112), 1026, 112), 1027, 45), 1028, 48), 1029, 49), 1030, 95), 1031, 115);
fn lv8_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 118), 1033, 99), 1034, 58), 1035, 120), 1036, 58), 1037, 53), 1038, 48), 1039, 48);
fn lv8_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 53), 1042, 48), 1043, 48), 1044, 58), 1045, 65), 1046, 112), 1047, 112);
fn lv8_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 32), 1049, 49), 1050, 58), 1051, 47), 1052, 111), 1053, 112), 1054, 116), 1055, 47);
fn lv8_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 97), 1057, 112), 1058, 112), 1059, 45), 1060, 48), 1061, 49), 1062, 58), 1063, 47);
fn lv8_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1064, 98), 1065, 105), 1066, 110), 1067, 47), 1068, 115), 1069, 104), 1070, 10);
fn load_v8(s:ints) -> ints = lv8_5(lv8_4(lv8_3(lv8_2(lv8_1(lv8_0(s))))));
// v09_user_len32 (len=62, exp=1)
fn lv9_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 97), 1026, 97), 1027, 97), 1028, 97), 1029, 97), 1030, 97), 1031, 97);
fn lv9_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 97), 1034, 97), 1035, 97), 1036, 97), 1037, 97), 1038, 97), 1039, 97);
fn lv9_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 97), 1041, 97), 1042, 97), 1043, 97), 1044, 97), 1045, 97), 1046, 97), 1047, 97);
fn lv9_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 97), 1049, 97), 1050, 97), 1051, 97), 1052, 97), 1053, 97), 1054, 97), 1055, 97);
fn lv9_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 58), 1057, 120), 1058, 58), 1059, 50), 1060, 48), 1061, 48), 1062, 48), 1063, 58);
fn lv9_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 50), 1065, 48), 1066, 48), 1067, 48), 1068, 58), 1069, 58), 1070, 47), 1071, 104);
fn lv9_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 111), 1073, 109), 1074, 101), 1075, 47), 1076, 97), 1077, 58), 1078, 47), 1079, 98);
fn lv9_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1080, 105), 1081, 110), 1082, 47), 1083, 115), 1084, 104), 1085, 10);
fn load_v9(s:ints) -> ints = lv9_7(lv9_6(lv9_5(lv9_4(lv9_3(lv9_2(lv9_1(lv9_0(s))))))));
// v10_uid_gid_max (len=42, exp=1)
fn lv10_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 109), 1025, 97), 1026, 120), 1027, 117), 1028, 58), 1029, 120), 1030, 58), 1031, 54);
fn lv10_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 53), 1033, 53), 1034, 51), 1035, 53), 1036, 58), 1037, 54), 1038, 53), 1039, 53);
fn lv10_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 51), 1041, 53), 1042, 58), 1043, 77), 1044, 97), 1045, 120), 1046, 58), 1047, 47);
fn lv10_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 104), 1049, 111), 1050, 109), 1051, 101), 1052, 47), 1053, 109), 1054, 97), 1055, 120);
fn lv10_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 117), 1057, 58), 1058, 47), 1059, 98), 1060, 105), 1061, 110), 1062, 47), 1063, 115);
fn lv10_5(s:ints) -> ints = wg(wg(s, 1064, 104), 1065, 10);
fn load_v10(s:ints) -> ints = lv10_5(lv10_4(lv10_3(lv10_2(lv10_1(lv10_0(s))))));
// v11_uid_0_gid_100 (len=37, exp=1)
fn lv11_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 111), 1025, 112), 1026, 115), 1027, 58), 1028, 120), 1029, 58), 1030, 48), 1031, 58);
fn lv11_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 79), 1037, 112), 1038, 115), 1039, 44);
fn lv11_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 82), 1041, 111), 1042, 111), 1043, 109), 1044, 32), 1045, 49), 1046, 58), 1047, 47);
fn lv11_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 114), 1049, 111), 1050, 111), 1051, 116), 1052, 58), 1053, 47), 1054, 98), 1055, 105);
fn lv11_4(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1056, 110), 1057, 47), 1058, 115), 1059, 104), 1060, 10);
fn load_v11(s:ints) -> ints = lv11_4(lv11_3(lv11_2(lv11_1(lv11_0(s)))));
// v12_comments_blank (len=57, exp=1)
fn lv12_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 115), 1027, 121), 1028, 110), 1029, 116), 1030, 104), 1031, 101);
fn lv12_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 116), 1033, 105), 1034, 99), 1035, 32), 1036, 112), 1037, 97), 1038, 115), 1039, 115);
fn lv12_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 119), 1041, 100), 1042, 10), 1043, 10), 1044, 117), 1045, 115), 1046, 101), 1047, 114);
fn lv12_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 49), 1049, 58), 1050, 120), 1051, 58), 1052, 49), 1053, 48), 1054, 48), 1055, 58);
fn lv12_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 49), 1057, 48), 1058, 48), 1059, 58), 1060, 85), 1061, 49), 1062, 58), 1063, 47);
fn lv12_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 104), 1065, 111), 1066, 109), 1067, 101), 1068, 47), 1069, 117), 1070, 49), 1071, 58);
fn lv12_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 47), 1073, 98), 1074, 105), 1075, 110), 1076, 47), 1077, 115), 1078, 104), 1079, 10);
fn lv12_7(s:ints) -> ints = wg(s, 1080, 10);
fn load_v12(s:ints) -> ints = lv12_7(lv12_6(lv12_5(lv12_4(lv12_3(lv12_2(lv12_1(lv12_0(s))))))));
// v13_multi_entries (len=95, exp=1)
fn lv13_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 114), 1025, 111), 1026, 111), 1027, 116), 1028, 58), 1029, 120), 1030, 58), 1031, 48);
fn lv13_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 48), 1034, 58), 1035, 58), 1036, 47), 1037, 114), 1038, 111), 1039, 111);
fn lv13_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 116), 1041, 58), 1042, 47), 1043, 98), 1044, 105), 1045, 110), 1046, 47), 1047, 115);
fn lv13_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 104), 1049, 10), 1050, 117), 1051, 49), 1052, 58), 1053, 120), 1054, 58), 1055, 49);
fn lv13_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 48), 1057, 48), 1058, 48), 1059, 58), 1060, 49), 1061, 48), 1062, 48), 1063, 48);
fn lv13_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 58), 1065, 58), 1066, 47), 1067, 104), 1068, 111), 1069, 109), 1070, 101), 1071, 47);
fn lv13_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 117), 1073, 49), 1074, 58), 1075, 47), 1076, 98), 1077, 105), 1078, 110), 1079, 47);
fn lv13_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 115), 1081, 104), 1082, 10), 1083, 117), 1084, 50), 1085, 58), 1086, 42), 1087, 58);
fn lv13_8(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1088, 49), 1089, 48), 1090, 48), 1091, 49), 1092, 58), 1093, 49), 1094, 48), 1095, 48);
fn lv13_9(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1096, 49), 1097, 58), 1098, 58), 1099, 47), 1100, 104), 1101, 111), 1102, 109), 1103, 101);
fn lv13_10(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1104, 47), 1105, 117), 1106, 50), 1107, 58), 1108, 47), 1109, 98), 1110, 105), 1111, 110);
fn lv13_11(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1112, 47), 1113, 102), 1114, 97), 1115, 108), 1116, 115), 1117, 101), 1118, 10);
fn load_v13(s:ints) -> ints = lv13_11(lv13_10(lv13_9(lv13_8(lv13_7(lv13_6(lv13_5(lv13_4(lv13_3(lv13_2(lv13_1(lv13_0(s))))))))))));
// v14_single_char_home (len=19, exp=1)
fn lv14_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 114), 1025, 58), 1026, 120), 1027, 58), 1028, 48), 1029, 58), 1030, 48), 1031, 58);
fn lv14_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 47), 1034, 58), 1035, 47), 1036, 98), 1037, 105), 1038, 110), 1039, 47);
fn lv14_2(s:ints) -> ints = wg(wg(wg(s, 1040, 115), 1041, 104), 1042, 10);
fn load_v14(s:ints) -> ints = lv14_2(lv14_1(lv14_0(s)));
// v15_dot_in_home (len=40, exp=1)
fn lv15_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 101), 1026, 118), 1027, 58), 1028, 120), 1029, 58), 1030, 49), 1031, 48);
fn lv15_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 50), 1034, 58), 1035, 49), 1036, 48), 1037, 48), 1038, 50), 1039, 58);
fn lv15_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 47), 1042, 104), 1043, 111), 1044, 109), 1045, 101), 1046, 47), 1047, 100);
fn lv15_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 118), 1050, 46), 1051, 117), 1052, 115), 1053, 101), 1054, 114), 1055, 58);
fn lv15_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 47), 1057, 98), 1058, 105), 1059, 110), 1060, 47), 1061, 115), 1062, 104), 1063, 10);
fn load_v15(s:ints) -> ints = lv15_4(lv15_3(lv15_2(lv15_1(lv15_0(s)))));
// v16_empty (len=0, exp=0)
fn load_v16(s:ints) -> ints = s;
// v17_comment_only (len=17, exp=0)
fn lv17_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 111), 1027, 110), 1028, 108), 1029, 121), 1030, 32), 1031, 97);
fn lv17_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 32), 1033, 99), 1034, 111), 1035, 109), 1036, 109), 1037, 101), 1038, 110), 1039, 116);
fn lv17_2(s:ints) -> ints = wg(s, 1040, 10);
fn load_v17(s:ints) -> ints = lv17_2(lv17_1(lv17_0(s)));
// v18_too_few_colons (len=22, exp=0)
fn lv18_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv18_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 103), 1037, 58), 1038, 47), 1039, 104);
fn lv18_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 109), 1042, 101), 1043, 47), 1044, 117), 1045, 10);
fn load_v18(s:ints) -> ints = lv18_2(lv18_1(lv18_0(s)));
// v19_too_many_colons (len=36, exp=0)
fn lv19_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv19_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 103), 1037, 58), 1038, 47), 1039, 104);
fn lv19_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 109), 1042, 101), 1043, 47), 1044, 117), 1045, 58), 1046, 47), 1047, 98);
fn lv19_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 105), 1049, 110), 1050, 47), 1051, 115), 1052, 104), 1053, 58), 1054, 101), 1055, 120);
fn lv19_4(s:ints) -> ints = wg(wg(wg(wg(s, 1056, 116), 1057, 114), 1058, 97), 1059, 10);
fn load_v19(s:ints) -> ints = lv19_4(lv19_3(lv19_2(lv19_1(lv19_0(s)))));
// v20_empty_user (len=28, exp=0)
fn lv20_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 58), 1025, 120), 1026, 58), 1027, 49), 1028, 48), 1029, 48), 1030, 58), 1031, 49);
fn lv20_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 58), 1036, 47), 1037, 104), 1038, 111), 1039, 109);
fn lv20_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 101), 1041, 47), 1042, 117), 1043, 58), 1044, 47), 1045, 98), 1046, 105), 1047, 110);
fn lv20_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 47), 1049, 115), 1050, 104), 1051, 10);
fn load_v20(s:ints) -> ints = lv20_3(lv20_2(lv20_1(lv20_0(s))));
// v21_user_start_dig (len=32, exp=0)
fn lv21_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 49), 1025, 97), 1026, 98), 1027, 99), 1028, 58), 1029, 120), 1030, 58), 1031, 49);
fn lv21_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 49), 1036, 48), 1037, 48), 1038, 58), 1039, 58);
fn lv21_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 47), 1041, 104), 1042, 111), 1043, 109), 1044, 101), 1045, 47), 1046, 117), 1047, 58);
fn lv21_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 47), 1049, 98), 1050, 105), 1051, 110), 1052, 47), 1053, 115), 1054, 104), 1055, 10);
fn load_v21(s:ints) -> ints = lv21_3(lv21_2(lv21_1(lv21_0(s))));
// v22_user_start_dash (len=32, exp=0)
fn lv22_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 45), 1025, 97), 1026, 98), 1027, 99), 1028, 58), 1029, 120), 1030, 58), 1031, 49);
fn lv22_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 49), 1036, 48), 1037, 48), 1038, 58), 1039, 58);
fn lv22_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 47), 1041, 104), 1042, 111), 1043, 109), 1044, 101), 1045, 47), 1046, 117), 1047, 58);
fn lv22_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 47), 1049, 98), 1050, 105), 1051, 110), 1052, 47), 1053, 115), 1054, 104), 1055, 10);
fn load_v22(s:ints) -> ints = lv22_3(lv22_2(lv22_1(lv22_0(s))));
// v23_user_upper (len=33, exp=0)
fn lv23_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 65), 1025, 108), 1026, 105), 1027, 99), 1028, 101), 1029, 58), 1030, 120), 1031, 58);
fn lv23_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 49), 1037, 48), 1038, 48), 1039, 58);
fn lv23_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 47), 1042, 104), 1043, 111), 1044, 109), 1045, 101), 1046, 47), 1047, 117);
fn lv23_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 58), 1049, 47), 1050, 98), 1051, 105), 1052, 110), 1053, 47), 1054, 115), 1055, 104);
fn lv23_4(s:ints) -> ints = wg(s, 1056, 10);
fn load_v23(s:ints) -> ints = lv23_4(lv23_3(lv23_2(lv23_1(lv23_0(s)))));
// v24_user_bad_char (len=31, exp=0)
fn lv24_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 46), 1026, 98), 1027, 58), 1028, 120), 1029, 58), 1030, 49), 1031, 48);
fn lv24_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 58), 1034, 49), 1035, 48), 1036, 48), 1037, 58), 1038, 58), 1039, 47);
fn lv24_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 104), 1041, 111), 1042, 109), 1043, 101), 1044, 47), 1045, 117), 1046, 58), 1047, 47);
fn lv24_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1048, 98), 1049, 105), 1050, 110), 1051, 47), 1052, 115), 1053, 104), 1054, 10);
fn load_v24(s:ints) -> ints = lv24_3(lv24_2(lv24_1(lv24_0(s))));
// v25_user_len33 (len=63, exp=0)
fn lv25_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 97), 1026, 97), 1027, 97), 1028, 97), 1029, 97), 1030, 97), 1031, 97);
fn lv25_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 97), 1034, 97), 1035, 97), 1036, 97), 1037, 97), 1038, 97), 1039, 97);
fn lv25_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 97), 1041, 97), 1042, 97), 1043, 97), 1044, 97), 1045, 97), 1046, 97), 1047, 97);
fn lv25_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 97), 1049, 97), 1050, 97), 1051, 97), 1052, 97), 1053, 97), 1054, 97), 1055, 97);
fn lv25_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 97), 1057, 58), 1058, 120), 1059, 58), 1060, 50), 1061, 48), 1062, 48), 1063, 48);
fn lv25_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 58), 1065, 50), 1066, 48), 1067, 48), 1068, 48), 1069, 58), 1070, 58), 1071, 47);
fn lv25_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 104), 1073, 111), 1074, 109), 1075, 101), 1076, 47), 1077, 97), 1078, 58), 1079, 47);
fn lv25_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1080, 98), 1081, 105), 1082, 110), 1083, 47), 1084, 115), 1085, 104), 1086, 10);
fn load_v25(s:ints) -> ints = lv25_7(lv25_6(lv25_5(lv25_4(lv25_3(lv25_2(lv25_1(lv25_0(s))))))));
// v26_dup_user (len=67, exp=0)
fn lv26_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 108), 1026, 105), 1027, 99), 1028, 101), 1029, 58), 1030, 120), 1031, 58);
fn lv26_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 49), 1037, 48), 1038, 48), 1039, 58);
fn lv26_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 47), 1042, 104), 1043, 111), 1044, 109), 1045, 101), 1046, 47), 1047, 97);
fn lv26_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 58), 1049, 47), 1050, 98), 1051, 105), 1052, 110), 1053, 47), 1054, 115), 1055, 104);
fn lv26_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 10), 1057, 97), 1058, 108), 1059, 105), 1060, 99), 1061, 101), 1062, 58), 1063, 120);
fn lv26_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 58), 1065, 49), 1066, 48), 1067, 49), 1068, 58), 1069, 49), 1070, 48), 1071, 49);
fn lv26_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 58), 1073, 58), 1074, 47), 1075, 104), 1076, 111), 1077, 109), 1078, 101), 1079, 47);
fn lv26_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 97), 1081, 50), 1082, 58), 1083, 47), 1084, 98), 1085, 105), 1086, 110), 1087, 47);
fn lv26_8(s:ints) -> ints = wg(wg(wg(s, 1088, 115), 1089, 104), 1090, 10);
fn load_v26(s:ints) -> ints = lv26_8(lv26_7(lv26_6(lv26_5(lv26_4(lv26_3(lv26_2(lv26_1(lv26_0(s)))))))));
// v27_pw_empty (len=28, exp=0)
fn lv27_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 58), 1027, 49), 1028, 48), 1029, 48), 1030, 58), 1031, 49);
fn lv27_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 58), 1036, 47), 1037, 104), 1038, 111), 1039, 109);
fn lv27_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 101), 1041, 47), 1042, 117), 1043, 58), 1044, 47), 1045, 98), 1046, 105), 1047, 110);
fn lv27_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 47), 1049, 115), 1050, 104), 1051, 10);
fn load_v27(s:ints) -> ints = lv27_3(lv27_2(lv27_1(lv27_0(s))));
// v28_pw_hash_bad (len=34, exp=0)
fn lv28_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 115), 1027, 101), 1028, 99), 1029, 114), 1030, 101), 1031, 116);
fn lv28_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 49), 1034, 48), 1035, 48), 1036, 58), 1037, 49), 1038, 48), 1039, 48);
fn lv28_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 58), 1042, 47), 1043, 104), 1044, 111), 1045, 109), 1046, 101), 1047, 47);
fn lv28_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 117), 1049, 58), 1050, 47), 1051, 98), 1052, 105), 1053, 110), 1054, 47), 1055, 115);
fn lv28_4(s:ints) -> ints = wg(wg(s, 1056, 104), 1057, 10);
fn load_v28(s:ints) -> ints = lv28_4(lv28_3(lv28_2(lv28_1(lv28_0(s)))));
// v29_uid_empty (len=26, exp=0)
fn lv29_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 58), 1029, 49), 1030, 48), 1031, 48);
fn lv29_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 58), 1034, 47), 1035, 104), 1036, 111), 1037, 109), 1038, 101), 1039, 47);
fn lv29_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 117), 1041, 58), 1042, 47), 1043, 98), 1044, 105), 1045, 110), 1046, 47), 1047, 115);
fn lv29_3(s:ints) -> ints = wg(wg(s, 1048, 104), 1049, 10);
fn load_v29(s:ints) -> ints = lv29_3(lv29_2(lv29_1(lv29_0(s))));
// v30_uid_neg (len=28, exp=0)
fn lv30_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 45), 1029, 49), 1030, 58), 1031, 49);
fn lv30_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 58), 1036, 47), 1037, 104), 1038, 111), 1039, 109);
fn lv30_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 101), 1041, 47), 1042, 117), 1043, 58), 1044, 47), 1045, 98), 1046, 105), 1047, 110);
fn lv30_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 47), 1049, 115), 1050, 104), 1051, 10);
fn load_v30(s:ints) -> ints = lv30_3(lv30_2(lv30_1(lv30_0(s))));
// v31_uid_alpha (len=29, exp=0)
fn lv31_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 97), 1031, 58);
fn lv31_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 58), 1037, 47), 1038, 104), 1039, 111);
fn lv31_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 47), 1043, 117), 1044, 58), 1045, 47), 1046, 98), 1047, 105);
fn lv31_3(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1048, 110), 1049, 47), 1050, 115), 1051, 104), 1052, 10);
fn load_v31(s:ints) -> ints = lv31_3(lv31_2(lv31_1(lv31_0(s))));
// v32_uid_over (len=31, exp=0)
fn lv32_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 54), 1029, 53), 1030, 53), 1031, 51);
fn lv32_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 54), 1033, 58), 1034, 49), 1035, 48), 1036, 48), 1037, 58), 1038, 58), 1039, 47);
fn lv32_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 104), 1041, 111), 1042, 109), 1043, 101), 1044, 47), 1045, 117), 1046, 58), 1047, 47);
fn lv32_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1048, 98), 1049, 105), 1050, 110), 1051, 47), 1052, 115), 1053, 104), 1054, 10);
fn load_v32(s:ints) -> ints = lv32_3(lv32_2(lv32_1(lv32_0(s))));
// v33_gid_empty (len=26, exp=0)
fn lv33_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv33_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 58), 1034, 47), 1035, 104), 1036, 111), 1037, 109), 1038, 101), 1039, 47);
fn lv33_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 117), 1041, 58), 1042, 47), 1043, 98), 1044, 105), 1045, 110), 1046, 47), 1047, 115);
fn lv33_3(s:ints) -> ints = wg(wg(s, 1048, 104), 1049, 10);
fn load_v33(s:ints) -> ints = lv33_3(lv33_2(lv33_1(lv33_0(s))));
// v34_gid_neg (len=28, exp=0)
fn lv34_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv34_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 45), 1033, 53), 1034, 58), 1035, 58), 1036, 47), 1037, 104), 1038, 111), 1039, 109);
fn lv34_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 101), 1041, 47), 1042, 117), 1043, 58), 1044, 47), 1045, 98), 1046, 105), 1047, 110);
fn lv34_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 47), 1049, 115), 1050, 104), 1051, 10);
fn load_v34(s:ints) -> ints = lv34_3(lv34_2(lv34_1(lv34_0(s))));
// v35_gid_alpha (len=29, exp=0)
fn lv35_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv35_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 98), 1034, 99), 1035, 58), 1036, 58), 1037, 47), 1038, 104), 1039, 111);
fn lv35_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 47), 1043, 117), 1044, 58), 1045, 47), 1046, 98), 1047, 105);
fn lv35_3(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1048, 110), 1049, 47), 1050, 115), 1051, 104), 1052, 10);
fn load_v35(s:ints) -> ints = lv35_3(lv35_2(lv35_1(lv35_0(s))));
// v36_gid_over (len=31, exp=0)
fn lv36_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv36_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 54), 1033, 53), 1034, 53), 1035, 51), 1036, 54), 1037, 58), 1038, 58), 1039, 47);
fn lv36_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 104), 1041, 111), 1042, 109), 1043, 101), 1044, 47), 1045, 117), 1046, 58), 1047, 47);
fn lv36_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1048, 98), 1049, 105), 1050, 110), 1051, 47), 1052, 115), 1053, 104), 1054, 10);
fn load_v36(s:ints) -> ints = lv36_3(lv36_2(lv36_1(lv36_0(s))));
// v37_home_empty (len=22, exp=0)
fn lv37_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv37_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 58), 1037, 58), 1038, 47), 1039, 98);
fn lv37_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1040, 105), 1041, 110), 1042, 47), 1043, 115), 1044, 104), 1045, 10);
fn load_v37(s:ints) -> ints = lv37_2(lv37_1(lv37_0(s)));
// v38_home_rel (len=28, exp=0)
fn lv38_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv38_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 58), 1037, 104), 1038, 111), 1039, 109);
fn lv38_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 101), 1041, 47), 1042, 117), 1043, 58), 1044, 47), 1045, 98), 1046, 105), 1047, 110);
fn lv38_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 47), 1049, 115), 1050, 104), 1051, 10);
fn load_v38(s:ints) -> ints = lv38_3(lv38_2(lv38_1(lv38_0(s))));
// v39_home_dotdot (len=34, exp=0)
fn lv39_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv39_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 58), 1037, 47), 1038, 104), 1039, 111);
fn lv39_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 47), 1043, 46), 1044, 46), 1045, 47), 1046, 101), 1047, 116);
fn lv39_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 99), 1049, 58), 1050, 47), 1051, 98), 1052, 105), 1053, 110), 1054, 47), 1055, 115);
fn lv39_4(s:ints) -> ints = wg(wg(s, 1056, 104), 1057, 10);
fn load_v39(s:ints) -> ints = lv39_4(lv39_3(lv39_2(lv39_1(lv39_0(s)))));
// v40_shell_rel (len=28, exp=0)
fn lv40_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv40_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 58), 1037, 47), 1038, 104), 1039, 111);
fn lv40_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 47), 1043, 117), 1044, 58), 1045, 98), 1046, 105), 1047, 110);
fn lv40_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 47), 1049, 115), 1050, 104), 1051, 10);
fn load_v40(s:ints) -> ints = lv40_3(lv40_2(lv40_1(lv40_0(s))));
// v41_shell_dotdot (len=32, exp=0)
fn lv41_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv41_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 58), 1037, 47), 1038, 104), 1039, 111);
fn lv41_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 47), 1043, 117), 1044, 58), 1045, 47), 1046, 98), 1047, 105);
fn lv41_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 47), 1050, 46), 1051, 46), 1052, 47), 1053, 115), 1054, 104), 1055, 10);
fn load_v41(s:ints) -> ints = lv41_3(lv41_2(lv41_1(lv41_0(s))));
// v42_ctrl_nul (len=32, exp=0)
fn lv42_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv42_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 97), 1037, 0), 1038, 98), 1039, 58);
fn lv42_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 47), 1041, 104), 1042, 111), 1043, 109), 1044, 101), 1045, 47), 1046, 117), 1047, 58);
fn lv42_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 47), 1049, 98), 1050, 105), 1051, 110), 1052, 47), 1053, 115), 1054, 104), 1055, 10);
fn load_v42(s:ints) -> ints = lv42_3(lv42_2(lv42_1(lv42_0(s))));
// v43_ctrl_del (len=32, exp=0)
fn lv43_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 117), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv43_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 48), 1035, 58), 1036, 97), 1037, 127), 1038, 98), 1039, 58);
fn lv43_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 47), 1041, 104), 1042, 111), 1043, 109), 1044, 101), 1045, 47), 1046, 117), 1047, 58);
fn lv43_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 47), 1049, 98), 1050, 105), 1051, 110), 1052, 47), 1053, 115), 1054, 104), 1055, 10);
fn load_v43(s:ints) -> ints = lv43_3(lv43_2(lv43_1(lv43_0(s))));

fn run_one(s:ints, vid:int, n:int, exp:int) -> ints =
  let s1 = check_pw(s, n) in
  let got = rg(s1, 2090) in
  let ok = (got == exp) ? 1 : 0 in
  let pass = rg(s1, 1) + ok in
  let errs = rg(s1, 2) + (1 - ok) in
  wg(wg(wg(s1, 1, pass), 2, errs), 16 + vid, ok);

fn tv0(s:ints) -> ints = run_one(load_v0(s), 0, 30, 1);
fn tv1(s:ints) -> ints = run_one(load_v1(s), 1, 45, 1);
fn tv2(s:ints) -> ints = run_one(load_v2(s), 2, 39, 1);
fn tv3(s:ints) -> ints = run_one(load_v3(s), 3, 59, 1);
fn tv4(s:ints) -> ints = run_one(load_v4(s), 4, 54, 1);
fn tv5(s:ints) -> ints = run_one(load_v5(s), 5, 42, 1);
fn tv6(s:ints) -> ints = run_one(load_v6(s), 6, 26, 1);
fn tv7(s:ints) -> ints = run_one(load_v7(s), 7, 49, 1);
fn tv8(s:ints) -> ints = run_one(load_v8(s), 8, 47, 1);
fn tv9(s:ints) -> ints = run_one(load_v9(s), 9, 62, 1);
fn tv10(s:ints) -> ints = run_one(load_v10(s), 10, 42, 1);
fn tv11(s:ints) -> ints = run_one(load_v11(s), 11, 37, 1);
fn tv12(s:ints) -> ints = run_one(load_v12(s), 12, 57, 1);
fn tv13(s:ints) -> ints = run_one(load_v13(s), 13, 95, 1);
fn tv14(s:ints) -> ints = run_one(load_v14(s), 14, 19, 1);
fn tv15(s:ints) -> ints = run_one(load_v15(s), 15, 40, 1);
fn tv16(s:ints) -> ints = run_one(load_v16(s), 16, 0, 0);
fn tv17(s:ints) -> ints = run_one(load_v17(s), 17, 17, 0);
fn tv18(s:ints) -> ints = run_one(load_v18(s), 18, 22, 0);
fn tv19(s:ints) -> ints = run_one(load_v19(s), 19, 36, 0);
fn tv20(s:ints) -> ints = run_one(load_v20(s), 20, 28, 0);
fn tv21(s:ints) -> ints = run_one(load_v21(s), 21, 32, 0);
fn tv22(s:ints) -> ints = run_one(load_v22(s), 22, 32, 0);
fn tv23(s:ints) -> ints = run_one(load_v23(s), 23, 33, 0);
fn tv24(s:ints) -> ints = run_one(load_v24(s), 24, 31, 0);
fn tv25(s:ints) -> ints = run_one(load_v25(s), 25, 63, 0);
fn tv26(s:ints) -> ints = run_one(load_v26(s), 26, 67, 0);
fn tv27(s:ints) -> ints = run_one(load_v27(s), 27, 28, 0);
fn tv28(s:ints) -> ints = run_one(load_v28(s), 28, 34, 0);
fn tv29(s:ints) -> ints = run_one(load_v29(s), 29, 26, 0);
fn tv30(s:ints) -> ints = run_one(load_v30(s), 30, 28, 0);
fn tv31(s:ints) -> ints = run_one(load_v31(s), 31, 29, 0);
fn tv32(s:ints) -> ints = run_one(load_v32(s), 32, 31, 0);
fn tv33(s:ints) -> ints = run_one(load_v33(s), 33, 26, 0);
fn tv34(s:ints) -> ints = run_one(load_v34(s), 34, 28, 0);
fn tv35(s:ints) -> ints = run_one(load_v35(s), 35, 29, 0);
fn tv36(s:ints) -> ints = run_one(load_v36(s), 36, 31, 0);
fn tv37(s:ints) -> ints = run_one(load_v37(s), 37, 22, 0);
fn tv38(s:ints) -> ints = run_one(load_v38(s), 38, 28, 0);
fn tv39(s:ints) -> ints = run_one(load_v39(s), 39, 34, 0);
fn tv40(s:ints) -> ints = run_one(load_v40(s), 40, 28, 0);
fn tv41(s:ints) -> ints = run_one(load_v41(s), 41, 32, 0);
fn tv42(s:ints) -> ints = run_one(load_v42(s), 42, 32, 0);
fn tv43(s:ints) -> ints = run_one(load_v43(s), 43, 32, 0);
fn run_b0(s:ints) -> ints = tv10(tv9(tv8(tv7(tv6(tv5(tv4(tv3(tv2(tv1(tv0(s)))))))))));
fn run_b1(s:ints) -> ints = tv21(tv20(tv19(tv18(tv17(tv16(tv15(tv14(tv13(tv12(tv11(s)))))))))));
fn run_b2(s:ints) -> ints = tv32(tv31(tv30(tv29(tv28(tv27(tv26(tv25(tv24(tv23(tv22(s)))))))))));
fn run_b3(s:ints) -> ints = tv43(tv42(tv41(tv40(tv39(tv38(tv37(tv36(tv35(tv34(tv33(s)))))))))));

fn main(s:ints) -> ints =
  let s0 = wg(wg(wg(wg(wg(s, 0, 1347896375), 1, 0), 2, 0), 3, 0), 4, 44) in
  let s1 = run_b0(s0) in
  let s2 = run_b1(s1) in
  let s3 = run_b2(s2) in
  let s4 = run_b3(s3) in
  let ok = rg(s4, 1) in
  let err = rg(s4, 2) in
  wg(s4, 3, ((ok == 44) && (err == 0)) ? 1 : 0);
