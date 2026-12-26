// Pure-GS zero-libc POSIX /etc/group 4-field entry validator gate
// Strictly synthetic test vectors (BL-051).
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x47525034 ("GRP4"), pass_count, err_count, ok_flag, total_tests=44]
//   16..59     : per-test result flags (1=PASS, 0=FAIL)
//   1024..1183 : scratch group input buffer (max 160 bytes)
//   2048..2095 : FSM state slots
//   2120..2135 : seen group name hash table (max 16 entries)

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_nl(c:int) -> int = ((c == 10) || (c == 13)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_name_first(c:int) -> int = (((c >= 97) && (c <= 122)) || (c == 95)) ? 1 : 0;
fn is_name_rest(c:int) -> int = (((c >= 97) && (c <= 122)) || ((c >= 48) && (c <= 57)) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_pw_ch(c:int) -> int = ((c == 120) || (c == 42) || (c == 33)) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = (((c < 32) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;
fn hash_step(h:int, c:int) -> int = (h * 131 + c) % 1073741824;

fn gdup_a(s:ints, cnt:int, sig:int) -> int =
  (((cnt > 0) && (rg(s, 2120) == sig)) || ((cnt > 1) && (rg(s, 2121) == sig)) || ((cnt > 2) && (rg(s, 2122) == sig)) || ((cnt > 3) && (rg(s, 2123) == sig)) || ((cnt > 4) && (rg(s, 2124) == sig)) || ((cnt > 5) && (rg(s, 2125) == sig)) || ((cnt > 6) && (rg(s, 2126) == sig)) || ((cnt > 7) && (rg(s, 2127) == sig))) ? 1 : 0;
fn gdup_b(s:ints, cnt:int, sig:int) -> int =
  (((cnt > 8) && (rg(s, 2128) == sig)) || ((cnt > 9) && (rg(s, 2129) == sig)) || ((cnt > 10) && (rg(s, 2130) == sig)) || ((cnt > 11) && (rg(s, 2131) == sig)) || ((cnt > 12) && (rg(s, 2132) == sig)) || ((cnt > 13) && (rg(s, 2133) == sig)) || ((cnt > 14) && (rg(s, 2134) == sig)) || ((cnt > 15) && (rg(s, 2135) == sig))) ? 1 : 0;
fn has_gdup(s:ints, cnt:int, sig:int) -> int =
  ((gdup_a(s, cnt, sig) != 0) || (gdup_b(s, cnt, sig) != 0)) ? 1 : 0;

// State slots:
//   2050=mode (0=line_start, 1=in_entry, 2=in_comment)
//   2051=err, 2052=field_idx (0..3), 2053=entry_cnt, 2054=grp_cnt
//   2055=flen, 2056=fh, 2057=fc0, 2058=f_bad, 2059=f_num, 2060=mem_seen_comma

fn reset_field(s:ints) -> ints =
  wg(wg(wg(wg(wg(s, 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2059, 0);

fn check_grp_err(fl:int, bad:int, dup:int, cnt:int) -> int =
  ((fl == 0) || (fl > 32) || (bad != 0)) ? 10 : (dup != 0) ? 11 : (cnt >= 16) ? 12 : 0;

fn field_err_other(fidx:int, fl:int, c0:int, bad:int, num:int, msc:int) -> int =
  (fidx == 1) ? (((fl != 1) || (is_pw_ch(c0) == 0)) ? 13 : 0) :
  (fidx == 2) ? (((fl == 0) || (bad != 0) || (num > 65535)) ? 14 : 0) :
  (fidx == 3) ? ((fl == 0) ? ((msc != 0) ? 15 : 0) : (((fl > 32) || (bad != 0)) ? 16 : 0)) : 17;

fn add_field_ch(s:ints, c:int) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let fh = rg(s, 2056) in
  let fc0 = rg(s, 2057) in
  let bad = rg(s, 2058) in
  let num = rg(s, 2059) in
  let is_name_f = ((fidx == 0) || (fidx == 3)) ? 1 : 0 in
  let bad_name = (is_name_f != 0) ? ((fl == 0) ? ((is_name_first(c) == 0) ? 1 : 0) : ((is_name_rest(c) == 0) ? 1 : 0)) : 0 in
  let bad_n = (fidx == 2) ? ((is_dig(c) == 0) ? 1 : 0) : 0 in
  let bad2 = ((bad != 0) || (bad_name != 0) || (bad_n != 0)) ? 1 : 0 in
  let n2 = ((fidx == 2) && (bad2 == 0) && (num < 1000000)) ? (num * 10 + (c - 48)) : num in
  let c0_2 = (fl == 0) ? c : fc0 in
  wg(wg(wg(wg(wg(s, 2055, fl + 1), 2056, hash_step(fh, c)), 2057, c0_2), 2058, bad2), 2059, n2);

fn commit_colon(s:ints, fidx:int, e:int, sig:int, cnt:int) -> ints =
  (e != 0) ? wg(s, 2051, e) :
  (fidx == 0) ? reset_field(wg(wg(wg(s, 2120 + cnt, sig), 2054, cnt + 1), 2052, 1)) :
  (fidx == 2) ? reset_field(wg(wg(s, 2052, 3), 2060, 0)) :
  reset_field(wg(s, 2052, fidx + 1));

fn on_colon(s:ints) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let fh = rg(s, 2056) in
  let c0 = rg(s, 2057) in
  let bad = rg(s, 2058) in
  let num = rg(s, 2059) in
  let cnt = rg(s, 2054) in
  let sig = (fh + fl * 65537) % 1073741824 in
  let dup = (fidx == 0) ? has_gdup(s, cnt, sig) : 0 in
  let e = (fidx >= 3) ? 20 : (fidx == 0) ? check_grp_err(fl, bad, dup, cnt) : field_err_other(fidx, fl, c0, bad, num, 0) in
  commit_colon(s, fidx, e, sig, cnt);

fn on_comma(s:ints) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let bad = rg(s, 2058) in
  (fidx != 3) ? add_field_ch(s, 44) :
  ((fl == 0) || (fl > 32) || (bad != 0)) ? wg(s, 2051, 22) :
  reset_field(wg(s, 2060, 1));

fn on_nl_entry(s:ints) -> ints =
  let fidx = rg(s, 2052) in
  let fl = rg(s, 2055) in
  let c0 = rg(s, 2057) in
  let bad = rg(s, 2058) in
  let num = rg(s, 2059) in
  let msc = rg(s, 2060) in
  let ec = rg(s, 2053) in
  let e = (fidx != 3) ? 21 : field_err_other(3, fl, c0, bad, num, msc) in
  (e != 0) ? wg(s, 2051, e) : reset_field(wg(wg(wg(wg(s, 2050, 0), 2052, 0), 2053, ec + 1), 2060, 0));

fn start_entry(s:ints, c:int) -> ints =
  let s0 = reset_field(wg(wg(wg(s, 2050, 1), 2052, 0), 2060, 0)) in
  (c == 58) ? on_colon(s0) : add_field_ch(s0, c);

fn fsm_ch(s:ints, c:int) -> ints =
  let m = rg(s, 2050) in
  (m == 2) ? ((is_nl(c) != 0) ? wg(s, 2050, 0) : s) :
  (m == 0) ? ((is_nl(c) != 0) ? s : (c == 35) ? wg(s, 2050, 2) : start_entry(s, c)) :
  (is_nl(c) != 0) ? on_nl_entry(s) :
  (c == 58) ? on_colon(s) :
  (c == 44) ? on_comma(s) : add_field_ch(s, c);

fn fsm_step(s:ints, i:int, n:int) -> ints =
  let err = rg(s, 2051) in
  let c = rg(s, 1024 + i) in
  ((i >= n) || (err != 0)) ? s :
  (is_ctrl_bad(c) != 0) ? wg(s, 2051, 1) : fsm_ch(s, c);

fn init_state(s:ints) -> ints =
  let s1 = wg(wg(wg(wg(s, 2050, 0), 2051, 0), 2052, 0), 2053, 0) in
  reset_field(wg(wg(s1, 2054, 0), 2060, 0));

fn finalize_eof(s:ints) -> ints =
  let err = rg(s, 2051) in
  let m = rg(s, 2050) in
  (err != 0) ? s : (m == 1) ? on_nl_entry(s) : s;

fn check_grp(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(fsm_step, 160, s0, n) in
  let sf = finalize_eof(s1) in
  let err = rg(sf, 2051) in
  let ec = rg(sf, 2053) in
  let res = ((err == 0) && (ec >= 1)) ? 1 : 0 in
  wg(sf, 2090, res);

// v00_min_root (len=10, exp=1)
fn lv0_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 114), 1025, 111), 1026, 111), 1027, 116), 1028, 58), 1029, 120), 1030, 58), 1031, 48);
fn lv0_1(s:ints) -> ints = wg(wg(s, 1032, 58), 1033, 10);
fn load_v0(s:ints) -> ints = lv0_1(lv0_0(s));
// v01_one_member (len=17, exp=1)
fn lv1_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 119), 1025, 104), 1026, 101), 1027, 101), 1028, 108), 1029, 58), 1030, 120), 1031, 58);
fn lv1_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 58), 1035, 97), 1036, 108), 1037, 105), 1038, 99), 1039, 101);
fn lv1_2(s:ints) -> ints = wg(s, 1040, 10);
fn load_v1(s:ints) -> ints = lv1_2(lv1_1(lv1_0(s)));
// v02_multi_members (len=24, exp=1)
fn lv2_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 100), 1026, 109), 1027, 58), 1028, 120), 1029, 58), 1030, 52), 1031, 58);
fn lv2_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 108), 1034, 105), 1035, 99), 1036, 101), 1037, 44), 1038, 98), 1039, 111);
fn lv2_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 98), 1041, 44), 1042, 99), 1043, 97), 1044, 114), 1045, 111), 1046, 108), 1047, 10);
fn load_v2(s:ints) -> ints = lv2_2(lv2_1(lv2_0(s)));
// v03_no_trail_nl (len=17, exp=1)
fn lv3_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 101), 1026, 118), 1027, 115), 1028, 58), 1029, 120), 1030, 58), 1031, 49);
fn lv3_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 48), 1035, 58), 1036, 117), 1037, 49), 1038, 44), 1039, 117);
fn lv3_2(s:ints) -> ints = wg(s, 1040, 50);
fn load_v3(s:ints) -> ints = lv3_2(lv3_1(lv3_0(s)));
// v04_crlf (len=21, exp=1)
fn lv4_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 111), 1025, 112), 1026, 115), 1027, 58), 1028, 120), 1029, 58), 1030, 50), 1031, 48);
fn lv4_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 48), 1033, 58), 1034, 111), 1035, 112), 1036, 115), 1037, 49), 1038, 44), 1039, 111);
fn lv4_2(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1040, 112), 1041, 115), 1042, 50), 1043, 13), 1044, 10);
fn load_v4(s:ints) -> ints = lv4_2(lv4_1(lv4_0(s)));
// v05_pw_star (len=17, exp=1)
fn lv5_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 111), 1026, 103), 1027, 114), 1028, 111), 1029, 117), 1030, 112), 1031, 58);
fn lv5_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 42), 1033, 58), 1034, 54), 1035, 53), 1036, 53), 1037, 51), 1038, 52), 1039, 58);
fn lv5_2(s:ints) -> ints = wg(s, 1040, 10);
fn load_v5(s:ints) -> ints = lv5_2(lv5_1(lv5_0(s)));
// v06_pw_bang (len=22, exp=1)
fn lv6_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 118), 1026, 99), 1027, 58), 1028, 33), 1029, 58), 1030, 57), 1031, 57);
fn lv6_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 57), 1033, 58), 1034, 115), 1035, 118), 1036, 99), 1037, 95), 1038, 97), 1039, 44);
fn lv6_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1040, 115), 1041, 118), 1042, 99), 1043, 45), 1044, 98), 1045, 10);
fn load_v6(s:ints) -> ints = lv6_2(lv6_1(lv6_0(s)));
// v07_underscore_grp (len=26, exp=1)
fn lv7_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 95), 1025, 100), 1026, 111), 1027, 99), 1028, 107), 1029, 101), 1030, 114), 1031, 58);
fn lv7_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 120), 1033, 58), 1034, 49), 1035, 50), 1036, 48), 1037, 58), 1038, 95), 1039, 97);
fn lv7_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 112), 1041, 112), 1042, 44), 1043, 117), 1044, 115), 1045, 101), 1046, 114), 1047, 45);
fn lv7_3(s:ints) -> ints = wg(wg(s, 1048, 49), 1049, 10);
fn load_v7(s:ints) -> ints = lv7_3(lv7_2(lv7_1(lv7_0(s))));
// v08_grp_dash_num (len=25, exp=1)
fn lv8_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 97), 1025, 112), 1026, 112), 1027, 45), 1028, 48), 1029, 49), 1030, 95), 1031, 103);
fn lv8_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 114), 1033, 112), 1034, 58), 1035, 120), 1036, 58), 1037, 53), 1038, 48), 1039, 48);
fn lv8_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 58), 1041, 109), 1042, 49), 1043, 44), 1044, 109), 1045, 50), 1046, 95), 1047, 97);
fn lv8_3(s:ints) -> ints = wg(s, 1048, 10);
fn load_v8(s:ints) -> ints = lv8_3(lv8_2(lv8_1(lv8_0(s))));
// v09_grp_len32 (len=41, exp=1)
fn lv9_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 103), 1026, 103), 1027, 103), 1028, 103), 1029, 103), 1030, 103), 1031, 103);
fn lv9_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 103), 1033, 103), 1034, 103), 1035, 103), 1036, 103), 1037, 103), 1038, 103), 1039, 103);
fn lv9_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 103), 1041, 103), 1042, 103), 1043, 103), 1044, 103), 1045, 103), 1046, 103), 1047, 103);
fn lv9_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 103), 1049, 103), 1050, 103), 1051, 103), 1052, 103), 1053, 103), 1054, 103), 1055, 103);
fn lv9_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 58), 1057, 120), 1058, 58), 1059, 50), 1060, 48), 1061, 48), 1062, 48), 1063, 58);
fn lv9_5(s:ints) -> ints = wg(s, 1064, 10);
fn load_v9(s:ints) -> ints = lv9_5(lv9_4(lv9_3(lv9_2(lv9_1(lv9_0(s))))));
// v10_mem_len32 (len=42, exp=1)
fn lv10_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 49), 1026, 58), 1027, 120), 1028, 58), 1029, 49), 1030, 48), 1031, 48);
fn lv10_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 109), 1034, 109), 1035, 109), 1036, 109), 1037, 109), 1038, 109), 1039, 109);
fn lv10_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 109), 1042, 109), 1043, 109), 1044, 109), 1045, 109), 1046, 109), 1047, 109);
fn lv10_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 109), 1049, 109), 1050, 109), 1051, 109), 1052, 109), 1053, 109), 1054, 109), 1055, 109);
fn lv10_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 109), 1057, 109), 1058, 109), 1059, 109), 1060, 109), 1061, 109), 1062, 109), 1063, 109);
fn lv10_5(s:ints) -> ints = wg(wg(s, 1064, 109), 1065, 10);
fn load_v10(s:ints) -> ints = lv10_5(lv10_4(lv10_3(lv10_2(lv10_1(lv10_0(s))))));
// v11_gid_max (len=16, exp=1)
fn lv11_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 109), 1025, 97), 1026, 120), 1027, 103), 1028, 58), 1029, 120), 1030, 58), 1031, 54);
fn lv11_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 53), 1033, 53), 1034, 51), 1035, 53), 1036, 58), 1037, 117), 1038, 49), 1039, 10);
fn load_v11(s:ints) -> ints = lv11_1(lv11_0(s));
// v12_comments_blank (len=37, exp=1)
fn lv12_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 115), 1027, 121), 1028, 110), 1029, 116), 1030, 104), 1031, 101);
fn lv12_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 116), 1033, 105), 1034, 99), 1035, 32), 1036, 103), 1037, 114), 1038, 111), 1039, 117);
fn lv12_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 112), 1041, 10), 1042, 10), 1043, 115), 1044, 116), 1045, 97), 1046, 102), 1047, 102);
fn lv12_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 58), 1049, 120), 1050, 58), 1051, 53), 1052, 48), 1053, 58), 1054, 97), 1055, 108);
fn lv12_4(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1056, 105), 1057, 99), 1058, 101), 1059, 10), 1060, 10);
fn load_v12(s:ints) -> ints = lv12_4(lv12_3(lv12_2(lv12_1(lv12_0(s)))));
// v13_multi_entries (len=42, exp=1)
fn lv13_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 114), 1025, 111), 1026, 111), 1027, 116), 1028, 58), 1029, 120), 1030, 58), 1031, 48);
fn lv13_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 10), 1034, 119), 1035, 104), 1036, 101), 1037, 101), 1038, 108), 1039, 58);
fn lv13_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 120), 1041, 58), 1042, 49), 1043, 48), 1044, 58), 1045, 117), 1046, 49), 1047, 10);
fn lv13_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 117), 1049, 115), 1050, 101), 1051, 114), 1052, 115), 1053, 58), 1054, 42), 1055, 58);
fn lv13_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 49), 1057, 48), 1058, 48), 1059, 58), 1060, 117), 1061, 49), 1062, 44), 1063, 117);
fn lv13_5(s:ints) -> ints = wg(wg(s, 1064, 50), 1065, 10);
fn load_v13(s:ints) -> ints = lv13_5(lv13_4(lv13_3(lv13_2(lv13_1(lv13_0(s))))));
// v14_single_char (len=8, exp=1)
fn lv14_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 48), 1029, 58), 1030, 117), 1031, 10);
fn load_v14(s:ints) -> ints = lv14_0(s);
// v15_gid_leading_zero (len=9, exp=1)
fn lv15_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 122), 1025, 58), 1026, 120), 1027, 58), 1028, 48), 1029, 48), 1030, 58), 1031, 117);
fn lv15_1(s:ints) -> ints = wg(s, 1032, 10);
fn load_v15(s:ints) -> ints = lv15_1(lv15_0(s));
// v16_empty (len=0, exp=0)
fn load_v16(s:ints) -> ints = s;
// v17_comment_only (len=15, exp=0)
fn lv17_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111), 1028, 109), 1029, 109), 1030, 101), 1031, 110);
fn lv17_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1032, 116), 1033, 32), 1034, 111), 1035, 110), 1036, 108), 1037, 121), 1038, 10);
fn load_v17(s:ints) -> ints = lv17_1(lv17_0(s));
// v18_too_few_colons (len=8, exp=0)
fn lv18_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 10);
fn load_v18(s:ints) -> ints = lv18_0(s);
// v19_too_many_colons (len=17, exp=0)
fn lv19_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv19_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 117), 1033, 49), 1034, 58), 1035, 101), 1036, 120), 1037, 116), 1038, 114), 1039, 97);
fn lv19_2(s:ints) -> ints = wg(s, 1040, 10);
fn load_v19(s:ints) -> ints = lv19_2(lv19_1(lv19_0(s)));
// v20_empty_grp (len=10, exp=0)
fn lv20_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 58), 1025, 120), 1026, 58), 1027, 49), 1028, 48), 1029, 48), 1030, 58), 1031, 117);
fn lv20_1(s:ints) -> ints = wg(wg(s, 1032, 49), 1033, 10);
fn load_v20(s:ints) -> ints = lv20_1(lv20_0(s));
// v21_grp_start_dig (len=12, exp=0)
fn lv21_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 49), 1025, 103), 1026, 114), 1027, 112), 1028, 58), 1029, 120), 1030, 58), 1031, 49);
fn lv21_1(s:ints) -> ints = wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 10);
fn load_v21(s:ints) -> ints = lv21_1(lv21_0(s));
// v22_grp_start_dash (len=12, exp=0)
fn lv22_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 45), 1025, 103), 1026, 114), 1027, 112), 1028, 58), 1029, 120), 1030, 58), 1031, 49);
fn lv22_1(s:ints) -> ints = wg(wg(wg(wg(s, 1032, 48), 1033, 48), 1034, 58), 1035, 10);
fn load_v22(s:ints) -> ints = lv22_1(lv22_0(s));
// v23_grp_upper (len=12, exp=0)
fn lv23_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 87), 1025, 104), 1026, 101), 1027, 101), 1028, 108), 1029, 58), 1030, 120), 1031, 58);
fn lv23_1(s:ints) -> ints = wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 58), 1035, 10);
fn load_v23(s:ints) -> ints = lv23_1(lv23_0(s));
// v24_grp_bad_char (len=11, exp=0)
fn lv24_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 46), 1026, 49), 1027, 58), 1028, 120), 1029, 58), 1030, 49), 1031, 48);
fn lv24_1(s:ints) -> ints = wg(wg(wg(s, 1032, 48), 1033, 58), 1034, 10);
fn load_v24(s:ints) -> ints = lv24_1(lv24_0(s));
// v25_grp_len33 (len=41, exp=0)
fn lv25_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 103), 1026, 103), 1027, 103), 1028, 103), 1029, 103), 1030, 103), 1031, 103);
fn lv25_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 103), 1033, 103), 1034, 103), 1035, 103), 1036, 103), 1037, 103), 1038, 103), 1039, 103);
fn lv25_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 103), 1041, 103), 1042, 103), 1043, 103), 1044, 103), 1045, 103), 1046, 103), 1047, 103);
fn lv25_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 103), 1049, 103), 1050, 103), 1051, 103), 1052, 103), 1053, 103), 1054, 103), 1055, 103);
fn lv25_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 103), 1057, 58), 1058, 120), 1059, 58), 1060, 49), 1061, 48), 1062, 48), 1063, 58);
fn lv25_5(s:ints) -> ints = wg(s, 1064, 10);
fn load_v25(s:ints) -> ints = lv25_5(lv25_4(lv25_3(lv25_2(lv25_1(lv25_0(s))))));
// v26_dup_grp (len=28, exp=0)
fn lv26_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 119), 1025, 104), 1026, 101), 1027, 101), 1028, 108), 1029, 58), 1030, 120), 1031, 58);
fn lv26_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 49), 1033, 48), 1034, 58), 1035, 117), 1036, 49), 1037, 10), 1038, 119), 1039, 104);
fn lv26_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 101), 1041, 101), 1042, 108), 1043, 58), 1044, 120), 1045, 58), 1046, 49), 1047, 49);
fn lv26_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 58), 1049, 117), 1050, 50), 1051, 10);
fn load_v26(s:ints) -> ints = lv26_3(lv26_2(lv26_1(lv26_0(s))));
// v27_pw_empty (len=8, exp=0)
fn lv27_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 58), 1027, 49), 1028, 48), 1029, 48), 1030, 58), 1031, 10);
fn load_v27(s:ints) -> ints = lv27_0(s);
// v28_pw_bad (len=14, exp=0)
fn lv28_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 115), 1027, 101), 1028, 99), 1029, 114), 1030, 101), 1031, 116);
fn lv28_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1032, 58), 1033, 49), 1034, 48), 1035, 48), 1036, 58), 1037, 10);
fn load_v28(s:ints) -> ints = lv28_1(lv28_0(s));
// v29_gid_empty (len=6, exp=0)
fn lv29_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 58), 1029, 10);
fn load_v29(s:ints) -> ints = lv29_0(s);
// v30_gid_neg (len=8, exp=0)
fn lv30_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 45), 1029, 49), 1030, 58), 1031, 10);
fn load_v30(s:ints) -> ints = lv30_0(s);
// v31_gid_alpha (len=9, exp=0)
fn lv31_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 97), 1031, 58);
fn lv31_1(s:ints) -> ints = wg(s, 1032, 10);
fn load_v31(s:ints) -> ints = lv31_1(lv31_0(s));
// v32_gid_over (len=11, exp=0)
fn lv32_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 54), 1029, 53), 1030, 53), 1031, 51);
fn lv32_1(s:ints) -> ints = wg(wg(wg(s, 1032, 54), 1033, 58), 1034, 10);
fn load_v32(s:ints) -> ints = lv32_1(lv32_0(s));
// v33_mem_double_comma (len=13, exp=0)
fn lv33_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv33_1(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1032, 97), 1033, 44), 1034, 44), 1035, 98), 1036, 10);
fn load_v33(s:ints) -> ints = lv33_1(lv33_0(s));
// v34_mem_lead_comma (len=11, exp=0)
fn lv34_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv34_1(s:ints) -> ints = wg(wg(wg(s, 1032, 44), 1033, 97), 1034, 10);
fn load_v34(s:ints) -> ints = lv34_1(lv34_0(s));
// v35_mem_trail_comma (len=11, exp=0)
fn lv35_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv35_1(s:ints) -> ints = wg(wg(wg(s, 1032, 97), 1033, 44), 1034, 10);
fn load_v35(s:ints) -> ints = lv35_1(lv35_0(s));
// v36_mem_only_comma (len=10, exp=0)
fn lv36_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv36_1(s:ints) -> ints = wg(wg(s, 1032, 44), 1033, 10);
fn load_v36(s:ints) -> ints = lv36_1(lv36_0(s));
// v37_mem_start_dig (len=13, exp=0)
fn lv37_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv37_1(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1032, 49), 1033, 97), 1034, 98), 1035, 99), 1036, 10);
fn load_v37(s:ints) -> ints = lv37_1(lv37_0(s));
// v38_mem_start_dash (len=13, exp=0)
fn lv38_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv38_1(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1032, 45), 1033, 97), 1034, 98), 1035, 99), 1036, 10);
fn load_v38(s:ints) -> ints = lv38_1(lv38_0(s));
// v39_mem_upper (len=14, exp=0)
fn lv39_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv39_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1032, 65), 1033, 108), 1034, 105), 1035, 99), 1036, 101), 1037, 10);
fn load_v39(s:ints) -> ints = lv39_1(lv39_0(s));
// v40_mem_bad_char (len=12, exp=0)
fn lv40_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv40_1(s:ints) -> ints = wg(wg(wg(wg(s, 1032, 97), 1033, 46), 1034, 98), 1035, 10);
fn load_v40(s:ints) -> ints = lv40_1(lv40_0(s));
// v41_mem_len33 (len=42, exp=0)
fn lv41_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv41_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 109), 1033, 109), 1034, 109), 1035, 109), 1036, 109), 1037, 109), 1038, 109), 1039, 109);
fn lv41_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 109), 1042, 109), 1043, 109), 1044, 109), 1045, 109), 1046, 109), 1047, 109);
fn lv41_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 109), 1049, 109), 1050, 109), 1051, 109), 1052, 109), 1053, 109), 1054, 109), 1055, 109);
fn lv41_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 109), 1057, 109), 1058, 109), 1059, 109), 1060, 109), 1061, 109), 1062, 109), 1063, 109);
fn lv41_5(s:ints) -> ints = wg(wg(s, 1064, 109), 1065, 10);
fn load_v41(s:ints) -> ints = lv41_5(lv41_4(lv41_3(lv41_2(lv41_1(lv41_0(s))))));
// v42_ctrl_nul (len=12, exp=0)
fn lv42_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv42_1(s:ints) -> ints = wg(wg(wg(wg(s, 1032, 97), 1033, 0), 1034, 98), 1035, 10);
fn load_v42(s:ints) -> ints = lv42_1(lv42_0(s));
// v43_ctrl_del (len=12, exp=0)
fn lv43_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 103), 1025, 58), 1026, 120), 1027, 58), 1028, 49), 1029, 48), 1030, 48), 1031, 58);
fn lv43_1(s:ints) -> ints = wg(wg(wg(wg(s, 1032, 97), 1033, 127), 1034, 98), 1035, 10);
fn load_v43(s:ints) -> ints = lv43_1(lv43_0(s));

fn run_one(s:ints, vid:int, n:int, exp:int) -> ints =
  let s1 = check_grp(s, n) in
  let got = rg(s1, 2090) in
  let ok = (got == exp) ? 1 : 0 in
  let pass = rg(s1, 1) + ok in
  let errs = rg(s1, 2) + (1 - ok) in
  wg(wg(wg(s1, 1, pass), 2, errs), 16 + vid, ok);

fn tv0(s:ints) -> ints = run_one(load_v0(s), 0, 10, 1);
fn tv1(s:ints) -> ints = run_one(load_v1(s), 1, 17, 1);
fn tv2(s:ints) -> ints = run_one(load_v2(s), 2, 24, 1);
fn tv3(s:ints) -> ints = run_one(load_v3(s), 3, 17, 1);
fn tv4(s:ints) -> ints = run_one(load_v4(s), 4, 21, 1);
fn tv5(s:ints) -> ints = run_one(load_v5(s), 5, 17, 1);
fn tv6(s:ints) -> ints = run_one(load_v6(s), 6, 22, 1);
fn tv7(s:ints) -> ints = run_one(load_v7(s), 7, 26, 1);
fn tv8(s:ints) -> ints = run_one(load_v8(s), 8, 25, 1);
fn tv9(s:ints) -> ints = run_one(load_v9(s), 9, 41, 1);
fn tv10(s:ints) -> ints = run_one(load_v10(s), 10, 42, 1);
fn tv11(s:ints) -> ints = run_one(load_v11(s), 11, 16, 1);
fn tv12(s:ints) -> ints = run_one(load_v12(s), 12, 37, 1);
fn tv13(s:ints) -> ints = run_one(load_v13(s), 13, 42, 1);
fn tv14(s:ints) -> ints = run_one(load_v14(s), 14, 8, 1);
fn tv15(s:ints) -> ints = run_one(load_v15(s), 15, 9, 1);
fn tv16(s:ints) -> ints = run_one(load_v16(s), 16, 0, 0);
fn tv17(s:ints) -> ints = run_one(load_v17(s), 17, 15, 0);
fn tv18(s:ints) -> ints = run_one(load_v18(s), 18, 8, 0);
fn tv19(s:ints) -> ints = run_one(load_v19(s), 19, 17, 0);
fn tv20(s:ints) -> ints = run_one(load_v20(s), 20, 10, 0);
fn tv21(s:ints) -> ints = run_one(load_v21(s), 21, 12, 0);
fn tv22(s:ints) -> ints = run_one(load_v22(s), 22, 12, 0);
fn tv23(s:ints) -> ints = run_one(load_v23(s), 23, 12, 0);
fn tv24(s:ints) -> ints = run_one(load_v24(s), 24, 11, 0);
fn tv25(s:ints) -> ints = run_one(load_v25(s), 25, 41, 0);
fn tv26(s:ints) -> ints = run_one(load_v26(s), 26, 28, 0);
fn tv27(s:ints) -> ints = run_one(load_v27(s), 27, 8, 0);
fn tv28(s:ints) -> ints = run_one(load_v28(s), 28, 14, 0);
fn tv29(s:ints) -> ints = run_one(load_v29(s), 29, 6, 0);
fn tv30(s:ints) -> ints = run_one(load_v30(s), 30, 8, 0);
fn tv31(s:ints) -> ints = run_one(load_v31(s), 31, 9, 0);
fn tv32(s:ints) -> ints = run_one(load_v32(s), 32, 11, 0);
fn tv33(s:ints) -> ints = run_one(load_v33(s), 33, 13, 0);
fn tv34(s:ints) -> ints = run_one(load_v34(s), 34, 11, 0);
fn tv35(s:ints) -> ints = run_one(load_v35(s), 35, 11, 0);
fn tv36(s:ints) -> ints = run_one(load_v36(s), 36, 10, 0);
fn tv37(s:ints) -> ints = run_one(load_v37(s), 37, 13, 0);
fn tv38(s:ints) -> ints = run_one(load_v38(s), 38, 13, 0);
fn tv39(s:ints) -> ints = run_one(load_v39(s), 39, 14, 0);
fn tv40(s:ints) -> ints = run_one(load_v40(s), 40, 12, 0);
fn tv41(s:ints) -> ints = run_one(load_v41(s), 41, 42, 0);
fn tv42(s:ints) -> ints = run_one(load_v42(s), 42, 12, 0);
fn tv43(s:ints) -> ints = run_one(load_v43(s), 43, 12, 0);
fn run_b0(s:ints) -> ints = tv10(tv9(tv8(tv7(tv6(tv5(tv4(tv3(tv2(tv1(tv0(s)))))))))));
fn run_b1(s:ints) -> ints = tv21(tv20(tv19(tv18(tv17(tv16(tv15(tv14(tv13(tv12(tv11(s)))))))))));
fn run_b2(s:ints) -> ints = tv32(tv31(tv30(tv29(tv28(tv27(tv26(tv25(tv24(tv23(tv22(s)))))))))));
fn run_b3(s:ints) -> ints = tv43(tv42(tv41(tv40(tv39(tv38(tv37(tv36(tv35(tv34(tv33(s)))))))))));

fn main(s:ints) -> ints =
  let s0 = wg(wg(wg(wg(wg(s, 0, 1196576820), 1, 0), 2, 0), 3, 0), 4, 44) in
  let s1 = run_b0(s0) in
  let s2 = run_b1(s1) in
  let s3 = run_b2(s2) in
  let s4 = run_b3(s3) in
  let ok = rg(s4, 1) in
  let err = rg(s4, 2) in
  wg(s4, 3, ((ok == 44) && (err == 0)) ? 1 : 0);
