// Pure-GS zero-libc Linux logrotate.conf block & directive validator gate
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4C524F54 ("LROT"), pass_count, err_count, ok_flag, total_tests=44]
//   16..59     : per-test result flags (1=PASS, 0=FAIL)
//   1024..1183 : scratch logrotate.conf input buffer (max 160 bytes)
//   2048..2095 : FSM state slots

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_nl(c:int) -> int = ((c == 10) || (c == 13)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_oct(c:int) -> int = ((c >= 48) && (c <= 55)) ? 1 : 0;
fn is_id_ch(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122)) || ((c >= 48) && (c <= 57)) || (c == 95) || (c == 46) || (c == 45)) ? 1 : 0;
fn is_size_suf(c:int) -> int = ((c == 107) || (c == 77) || (c == 71)) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = (((c < 32) && (c != 9) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;
fn hash_step(h:int, c:int) -> int = (h * 131 + c) % 1073741824;

// Directive IDs:
//   0=unknown, 1=daily, 2=weekly, 3=monthly, 4=yearly
//   5=flag(compress/delaycompress/missingok/notifempty/copytruncate/dateext/sharedscripts)
//   6=rotate, 7=size, 8=create, 9=su, 10=path
fn dir_id(len:int, h:int) -> int =
  ((len == 5) && (h == 678843853)) ? 1 :
  ((len == 6) && (h == 621599505)) ? 2 :
  ((len == 7) && (h == 418645681)) ? 3 :
  ((len == 6) && (h == 462295242)) ? 4 :
  ((len == 8) && (h == 444594078)) ? 5 :
  ((len == 13) && (h == 1058035249)) ? 5 :
  ((len == 9) && (h == 263758558)) ? 5 :
  ((len == 10) && (h == 241898209)) ? 5 :
  ((len == 12) && (h == 573315671)) ? 5 :
  ((len == 7) && (h == 616522395)) ? 5 :
  ((len == 13) && (h == 784408963)) ? 5 :
  ((len == 6) && (h == 755004091)) ? 6 :
  ((len == 4) && (h == 260348453)) ? 7 :
  ((len == 6) && (h == 585539036)) ? 8 :
  ((len == 2) && (h == 15182)) ? 9 : 0;

fn sched_bit(d:int) -> int = (d == 1) ? 1 : (d == 2) ? 2 : (d == 3) ? 4 : (d == 4) ? 8 : 0;
fn req_args(d:int) -> int = ((d >= 1) && (d <= 5)) ? 0 : ((d == 6) || (d == 7)) ? 1 : (d == 9) ? 2 : (d == 8) ? 3 : 0;

// State slots:
//   2050=mode (0=idle, 1=in_tok, 2=in_comment)
//   2051=err, 2052=in_blk, 2053=blk_cnt, 2054=sched_mask
//   2055=line_dir (0=none, 1..9=dir, 10=path), 2056=tok_idx (0=first on line, 1..=args)
//   2057=tok_len, 2058=tok_h, 2059=tok_c0, 2060=tok_prev_c, 2061=tok_has_dotdot
//   2062=tok_dig_cnt, 2063=tok_bad_dig, 2064=tok_bad_oct, 2065=tok_bad_id, 2066=tok_num, 2067=tok_suf_cnt
//   2068=pending_path (1 if saw path token on current line, awaiting '{')
//   2069=tok_bad_size

fn reset_tok(s:ints, c:int) -> ints =
  let isd = is_dig(c) in
  let iso = is_oct(c) in
  let isi = is_id_ch(c) in
  let s1 = wg(wg(wg(wg(s, 2050, 1), 2057, 1), 2058, hash_step(0, c)), 2059, c) in
  let s2 = wg(wg(wg(wg(s1, 2060, c), 2061, 0), 2062, isd), 2063, (isd != 0) ? 0 : 1) in
  let s3 = wg(wg(wg(wg(s2, 2064, (iso != 0) ? 0 : 1), 2065, (isi != 0) ? 0 : 1), 2066, (isd != 0) ? (c - 48) : 0), 2067, 0) in
  wg(s3, 2069, (isd != 0) ? 0 : 1);

fn adv_tok(s:ints, c:int) -> ints =
  let len = rg(s, 2057) in
  let h = rg(s, 2058) in
  let prev = rg(s, 2060) in
  let dd = rg(s, 2061) in
  let dc = rg(s, 2062) in
  let bd = rg(s, 2063) in
  let bo = rg(s, 2064) in
  let bi = rg(s, 2065) in
  let num = rg(s, 2066) in
  let sc = rg(s, 2067) in
  let bs = rg(s, 2069) in
  let isd = is_dig(c) in
  let iss = is_size_suf(c) in
  let dd2 = ((dd != 0) || ((prev == 46) && (c == 46))) ? 1 : 0 in
  let bs2 = (bs != 0) ? 1 : (isd != 0) ? ((sc != 0) ? 1 : 0) : ((iss != 0) && (dc > 0) && (sc == 0)) ? 0 : 1 in
  let n2 = ((isd != 0) && (sc == 0) && (num < 10000000)) ? (num * 10 + (c - 48)) : num in
  let s1 = wg(wg(wg(wg(s, 2057, len + 1), 2058, hash_step(h, c)), 2060, c), 2061, dd2) in
  let s2 = wg(wg(wg(wg(s1, 2062, dc + isd), 2063, ((bd != 0) || (isd == 0)) ? 1 : 0), 2064, ((bo != 0) || (is_oct(c) == 0)) ? 1 : 0), 2065, ((bi != 0) || (is_id_ch(c) == 0)) ? 1 : 0) in
  wg(wg(wg(s2, 2066, n2), 2067, sc + iss), 2069, bs2);

fn handle_first_tok(s:ints) -> ints =
  let c0 = rg(s, 2059) in
  let len = rg(s, 2057) in
  let h = rg(s, 2058) in
  let dd = rg(s, 2061) in
  let ib = rg(s, 2052) in
  let sm = rg(s, 2054) in
  let d = dir_id(len, h) in
  let sb = sched_bit(d) in
  (c0 == 47) ? ((ib != 0) ? wg(s, 2051, 10) : (dd != 0) ? wg(s, 2051, 11) : wg(wg(wg(s, 2055, 10), 2068, 1), 2056, 1)) :
  (d == 0) ? wg(s, 2051, 12) :
  ((sb != 0) && (sm != 0) && (sm != sb)) ? wg(s, 2051, 13) :
  wg(wg(wg(s, 2055, d), 2054, (sb != 0) ? sb : sm), 2056, 1);

fn arg_err(d:int, idx:int, len:int, bd:int, bo:int, bi:int, num:int, dc:int, bs:int) -> int =
  (d == 6) ? (((idx != 1) || (bd != 0) || (num > 999)) ? 20 : 0) :
  (d == 7) ? (((idx != 1) || (bs != 0) || (dc == 0) || (num < 1) || (num > 999999)) ? 21 : 0) :
  (d == 8) ? ((idx == 1) ? (((bo != 0) || ((len != 3) && (len != 4))) ? 22 : 0) : ((idx == 2) || (idx == 3)) ? ((bi != 0) ? 23 : 0) : 24) :
  (d == 9) ? (((idx == 1) || (idx == 2)) ? ((bi != 0) ? 25 : 0) : 26) : 27;

fn handle_arg_tok(s:ints) -> ints =
  let d = rg(s, 2055) in
  let idx = rg(s, 2056) in
  let len = rg(s, 2057) in
  let bd = rg(s, 2063) in
  let bo = rg(s, 2064) in
  let bi = rg(s, 2065) in
  let num = rg(s, 2066) in
  let dc = rg(s, 2062) in
  let bs = rg(s, 2069) in
  let e = arg_err(d, idx, len, bd, bo, bi, num, dc, bs) in
  (e != 0) ? wg(s, 2051, e) : wg(s, 2056, idx + 1);

fn flush_tok(s:ints) -> ints =
  let m = rg(s, 2050) in
  let tidx = rg(s, 2056) in
  (m != 1) ? s :
  let s1 = (tidx == 0) ? handle_first_tok(s) : handle_arg_tok(s) in
  wg(s1, 2050, 0);

fn check_line_done(s:ints) -> ints =
  let err = rg(s, 2051) in
  let d = rg(s, 2055) in
  let tidx = rg(s, 2056) in
  let pp = rg(s, 2068) in
  (err != 0) ? s :
  (d == 0) ? wg(s, 2056, 0) :
  ((d == 10) && (pp != 0)) ? wg(s, 2051, 30) :
  ((d >= 1) && (d <= 9) && ((tidx - 1) != req_args(d))) ? wg(s, 2051, 31) :
  wg(wg(s, 2055, 0), 2056, 0);

fn on_nl(s:ints) -> ints =
  let s1 = flush_tok(s) in
  check_line_done(s1);

fn on_lbrace(s:ints) -> ints =
  let s1 = flush_tok(s) in
  let err = rg(s1, 2051) in
  let ib = rg(s1, 2052) in
  let pp = rg(s1, 2068) in
  let bc = rg(s1, 2053) in
  (err != 0) ? s1 :
  ((ib != 0) || (pp == 0)) ? wg(s1, 2051, 40) :
  wg(wg(wg(wg(wg(wg(s1, 2052, 1), 2053, bc + 1), 2068, 0), 2055, 0), 2056, 0), 2054, 0);

fn on_rbrace(s:ints) -> ints =
  let s1 = flush_tok(s) in
  let s2 = check_line_done(s1) in
  let err = rg(s2, 2051) in
  let ib = rg(s2, 2052) in
  (err != 0) ? s2 :
  (ib == 0) ? wg(s2, 2051, 41) : wg(wg(s2, 2052, 0), 2054, 0);

fn fsm_ch(s:ints, c:int) -> ints =
  let m = rg(s, 2050) in
  (m == 2) ? ((is_nl(c) != 0) ? wg(wg(s, 2050, 0), 2056, 0) : s) :
  (is_nl(c) != 0) ? on_nl(s) :
  (c == 35) ? wg(flush_tok(s), 2050, 2) :
  (c == 123) ? on_lbrace(s) :
  (c == 125) ? on_rbrace(s) :
  (is_sp(c) != 0) ? flush_tok(s) :
  (m == 1) ? adv_tok(s, c) : reset_tok(s, c);

fn fsm_step(s:ints, i:int, n:int) -> ints =
  let err = rg(s, 2051) in
  let c = rg(s, 1024 + i) in
  ((i >= n) || (err != 0)) ? s :
  (is_ctrl_bad(c) != 0) ? wg(s, 2051, 1) : fsm_ch(s, c);

fn init_state(s:ints) -> ints =
  let s1 = wg(wg(wg(wg(s, 2050, 0), 2051, 0), 2052, 0), 2053, 0) in
  let s2 = wg(wg(wg(wg(s1, 2054, 0), 2055, 0), 2056, 0), 2057, 0) in
  wg(wg(wg(wg(s2, 2058, 0), 2068, 0), 2061, 0), 2069, 0);

fn check_lr(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(fsm_step, 160, s0, n) in
  let sf = on_nl(s1) in
  let err = rg(sf, 2051) in
  let ib = rg(sf, 2052) in
  let bc = rg(sf, 2053) in
  let res = ((err == 0) && (ib == 0) && (bc >= 1)) ? 1 : 0 in
  wg(sf, 2090, res);

// v00_min_daily (len=40, exp=1)
fn lv0_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv0_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 112), 1035, 112), 1036, 46), 1037, 108), 1038, 111), 1039, 103);
fn lv0_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 32), 1041, 123), 1042, 10), 1043, 32), 1044, 32), 1045, 100), 1046, 97), 1047, 105);
fn lv0_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 108), 1049, 121), 1050, 10), 1051, 32), 1052, 32), 1053, 114), 1054, 111), 1055, 116);
fn lv0_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 97), 1057, 116), 1058, 101), 1059, 32), 1060, 55), 1061, 10), 1062, 125), 1063, 10);
fn load_v0(s:ints) -> ints = lv0_4(lv0_3(lv0_2(lv0_1(lv0_0(s)))));
// v01_weekly_comp (len=67, exp=1)
fn lv1_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv1_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 115), 1034, 121), 1035, 115), 1036, 108), 1037, 111), 1038, 103), 1039, 32);
fn lv1_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 123), 1041, 10), 1042, 32), 1043, 32), 1044, 119), 1045, 101), 1046, 101), 1047, 107);
fn lv1_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 108), 1049, 121), 1050, 10), 1051, 32), 1052, 32), 1053, 114), 1054, 111), 1055, 116);
fn lv1_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 97), 1057, 116), 1058, 101), 1059, 32), 1060, 52), 1061, 10), 1062, 32), 1063, 32);
fn lv1_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 99), 1065, 111), 1066, 109), 1067, 112), 1068, 114), 1069, 101), 1070, 115), 1071, 115);
fn lv1_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 10), 1073, 32), 1074, 32), 1075, 100), 1076, 101), 1077, 108), 1078, 97), 1079, 121);
fn lv1_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 99), 1081, 111), 1082, 109), 1083, 112), 1084, 114), 1085, 101), 1086, 115), 1087, 115);
fn lv1_8(s:ints) -> ints = wg(wg(wg(s, 1088, 10), 1089, 125), 1090, 10);
fn load_v1(s:ints) -> ints = lv1_8(lv1_7(lv1_6(lv1_5(lv1_4(lv1_3(lv1_2(lv1_1(lv1_0(s)))))))));
// v02_monthly_flags (len=68, exp=1)
fn lv2_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv2_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 117), 1035, 100), 1036, 105), 1037, 116), 1038, 46), 1039, 108);
fn lv2_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 103), 1042, 32), 1043, 123), 1044, 10), 1045, 32), 1046, 32), 1047, 109);
fn lv2_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 111), 1049, 110), 1050, 116), 1051, 104), 1052, 108), 1053, 121), 1054, 10), 1055, 32);
fn lv2_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 32), 1057, 109), 1058, 105), 1059, 115), 1060, 115), 1061, 105), 1062, 110), 1063, 103);
fn lv2_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 111), 1065, 107), 1066, 10), 1067, 32), 1068, 32), 1069, 110), 1070, 111), 1071, 116);
fn lv2_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 105), 1073, 102), 1074, 101), 1075, 109), 1076, 112), 1077, 116), 1078, 121), 1079, 10);
fn lv2_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 32), 1081, 32), 1082, 100), 1083, 97), 1084, 116), 1085, 101), 1086, 101), 1087, 120);
fn lv2_8(s:ints) -> ints = wg(wg(wg(wg(s, 1088, 116), 1089, 10), 1090, 125), 1091, 10);
fn load_v2(s:ints) -> ints = lv2_8(lv2_7(lv2_6(lv2_5(lv2_4(lv2_3(lv2_2(lv2_1(lv2_0(s)))))))));
// v03_yearly_copy (len=59, exp=1)
fn lv3_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv3_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 121), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv3_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 121), 1044, 101), 1045, 97), 1046, 114), 1047, 108);
fn lv3_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 121), 1049, 10), 1050, 32), 1051, 32), 1052, 99), 1053, 111), 1054, 112), 1055, 121);
fn lv3_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 116), 1057, 114), 1058, 117), 1059, 110), 1060, 99), 1061, 97), 1062, 116), 1063, 101);
fn lv3_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 10), 1065, 32), 1066, 32), 1067, 115), 1068, 104), 1069, 97), 1070, 114), 1071, 101);
fn lv3_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 100), 1073, 115), 1074, 99), 1075, 114), 1076, 105), 1077, 112), 1078, 116), 1079, 115);
fn lv3_7(s:ints) -> ints = wg(wg(wg(s, 1080, 10), 1081, 125), 1082, 10);
fn load_v3(s:ints) -> ints = lv3_7(lv3_6(lv3_5(lv3_4(lv3_3(lv3_2(lv3_1(lv3_0(s))))))));
// v04_size_plain (len=41, exp=1)
fn lv4_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv4_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv4_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv4_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 49), 1049, 48), 1050, 48), 1051, 10), 1052, 32), 1053, 32), 1054, 114), 1055, 111);
fn lv4_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 116), 1057, 97), 1058, 116), 1059, 101), 1060, 32), 1061, 49), 1062, 10), 1063, 125);
fn lv4_5(s:ints) -> ints = wg(s, 1064, 10);
fn load_v4(s:ints) -> ints = lv4_5(lv4_4(lv4_3(lv4_2(lv4_1(lv4_0(s))))));
// v05_size_k (len=42, exp=1)
fn lv5_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv5_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv5_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv5_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 53), 1049, 49), 1050, 50), 1051, 107), 1052, 10), 1053, 32), 1054, 32), 1055, 114);
fn lv5_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 111), 1057, 116), 1058, 97), 1059, 116), 1060, 101), 1061, 32), 1062, 48), 1063, 10);
fn lv5_5(s:ints) -> ints = wg(wg(s, 1064, 125), 1065, 10);
fn load_v5(s:ints) -> ints = lv5_5(lv5_4(lv5_3(lv5_2(lv5_1(lv5_0(s))))));
// v06_size_M (len=43, exp=1)
fn lv6_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv6_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv6_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv6_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 49), 1049, 48), 1050, 77), 1051, 10), 1052, 32), 1053, 32), 1054, 114), 1055, 111);
fn lv6_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 116), 1057, 97), 1058, 116), 1059, 101), 1060, 32), 1061, 57), 1062, 57), 1063, 57);
fn lv6_5(s:ints) -> ints = wg(wg(wg(s, 1064, 10), 1065, 125), 1066, 10);
fn load_v6(s:ints) -> ints = lv6_5(lv6_4(lv6_3(lv6_2(lv6_1(lv6_0(s))))));
// v07_size_G (len=40, exp=1)
fn lv7_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv7_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv7_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv7_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 49), 1049, 71), 1050, 10), 1051, 32), 1052, 32), 1053, 114), 1054, 111), 1055, 116);
fn lv7_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 97), 1057, 116), 1058, 101), 1059, 32), 1060, 50), 1061, 10), 1062, 125), 1063, 10);
fn load_v7(s:ints) -> ints = lv7_4(lv7_3(lv7_2(lv7_1(lv7_0(s)))));
// v08_create_4 (len=42, exp=1)
fn lv8_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv8_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv8_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 114), 1045, 101), 1046, 97), 1047, 116);
fn lv8_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 48), 1051, 54), 1052, 52), 1053, 48), 1054, 32), 1055, 114);
fn lv8_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 111), 1057, 111), 1058, 116), 1059, 32), 1060, 97), 1061, 100), 1062, 109), 1063, 10);
fn lv8_5(s:ints) -> ints = wg(wg(s, 1064, 125), 1065, 10);
fn load_v8(s:ints) -> ints = lv8_5(lv8_4(lv8_3(lv8_2(lv8_1(lv8_0(s))))));
// v09_create_3 (len=44, exp=1)
fn lv9_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv9_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv9_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 114), 1045, 101), 1046, 97), 1047, 116);
fn lv9_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 54), 1051, 52), 1052, 52), 1053, 32), 1054, 110), 1055, 103);
fn lv9_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 105), 1057, 110), 1058, 120), 1059, 32), 1060, 110), 1061, 103), 1062, 105), 1063, 110);
fn lv9_5(s:ints) -> ints = wg(wg(wg(wg(s, 1064, 120), 1065, 10), 1066, 125), 1067, 10);
fn load_v9(s:ints) -> ints = lv9_5(lv9_4(lv9_3(lv9_2(lv9_1(lv9_0(s))))));
// v10_su (len=45, exp=1)
fn lv10_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv10_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv10_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 117), 1045, 32), 1046, 119), 1047, 119);
fn lv10_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 119), 1049, 45), 1050, 100), 1051, 97), 1052, 116), 1053, 97), 1054, 32), 1055, 97);
fn lv10_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 100), 1057, 109), 1058, 10), 1059, 32), 1060, 32), 1061, 100), 1062, 97), 1063, 105);
fn lv10_5(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1064, 108), 1065, 121), 1066, 10), 1067, 125), 1068, 10);
fn load_v10(s:ints) -> ints = lv10_5(lv10_4(lv10_3(lv10_2(lv10_1(lv10_0(s))))));
// v11_crlf_comments (len=64, exp=1)
fn lv11_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 104), 1027, 101), 1028, 97), 1029, 100), 1030, 101), 1031, 114);
fn lv11_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 13), 1033, 10), 1034, 47), 1035, 118), 1036, 97), 1037, 114), 1038, 47), 1039, 108);
fn lv11_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 103), 1042, 47), 1043, 120), 1044, 46), 1045, 108), 1046, 111), 1047, 103);
fn lv11_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 32), 1049, 123), 1050, 13), 1051, 10), 1052, 32), 1053, 32), 1054, 35), 1055, 32);
fn lv11_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 105), 1057, 110), 1058, 115), 1059, 105), 1060, 100), 1061, 101), 1062, 13), 1063, 10);
fn lv11_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 32), 1065, 32), 1066, 100), 1067, 97), 1068, 105), 1069, 108), 1070, 121), 1071, 13);
fn lv11_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 10), 1073, 32), 1074, 32), 1075, 114), 1076, 111), 1077, 116), 1078, 97), 1079, 116);
fn lv11_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 101), 1081, 32), 1082, 53), 1083, 13), 1084, 10), 1085, 125), 1086, 13), 1087, 10);
fn load_v11(s:ints) -> ints = lv11_7(lv11_6(lv11_5(lv11_4(lv11_3(lv11_2(lv11_1(lv11_0(s))))))));
// v12_global_plus_blk (len=56, exp=1)
fn lv12_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 119), 1025, 101), 1026, 101), 1027, 107), 1028, 108), 1029, 121), 1030, 10), 1031, 114);
fn lv12_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 111), 1033, 116), 1034, 97), 1035, 116), 1036, 101), 1037, 32), 1038, 52), 1039, 10);
fn lv12_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 99), 1041, 111), 1042, 109), 1043, 112), 1044, 114), 1045, 101), 1046, 115), 1047, 115);
fn lv12_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 10), 1049, 47), 1050, 118), 1051, 97), 1052, 114), 1053, 47), 1054, 108), 1055, 111);
fn lv12_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 103), 1057, 47), 1058, 103), 1059, 46), 1060, 108), 1061, 111), 1062, 103), 1063, 32);
fn lv12_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 123), 1065, 10), 1066, 32), 1067, 32), 1068, 109), 1069, 105), 1070, 115), 1071, 115);
fn lv12_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 105), 1073, 110), 1074, 103), 1075, 111), 1076, 107), 1077, 10), 1078, 125), 1079, 10);
fn load_v12(s:ints) -> ints = lv12_6(lv12_5(lv12_4(lv12_3(lv12_2(lv12_1(lv12_0(s)))))));
// v13_two_blocks (len=55, exp=1)
fn lv13_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv13_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv13_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv13_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 10), 1049, 125), 1050, 10), 1051, 47), 1052, 118), 1053, 97), 1054, 114), 1055, 47);
fn lv13_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 108), 1057, 111), 1058, 103), 1059, 47), 1060, 98), 1061, 46), 1062, 108), 1063, 111);
fn lv13_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 103), 1065, 32), 1066, 123), 1067, 10), 1068, 32), 1069, 32), 1070, 119), 1071, 101);
fn lv13_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1072, 101), 1073, 107), 1074, 108), 1075, 121), 1076, 10), 1077, 125), 1078, 10);
fn load_v13(s:ints) -> ints = lv13_6(lv13_5(lv13_4(lv13_3(lv13_2(lv13_1(lv13_0(s)))))));
// v14_no_trail_nl (len=26, exp=1)
fn lv14_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv14_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv14_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv14_3(s:ints) -> ints = wg(wg(s, 1048, 10), 1049, 125);
fn load_v14(s:ints) -> ints = lv14_3(lv14_2(lv14_1(lv14_0(s))));
// v15_size_max (len=58, exp=1)
fn lv15_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv15_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv15_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv15_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 57), 1049, 57), 1050, 57), 1051, 57), 1052, 57), 1053, 57), 1054, 107), 1055, 10);
fn lv15_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 32), 1057, 32), 1058, 99), 1059, 114), 1060, 101), 1061, 97), 1062, 116), 1063, 101);
fn lv15_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 32), 1065, 48), 1066, 54), 1067, 48), 1068, 48), 1069, 32), 1070, 114), 1071, 111);
fn lv15_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 111), 1073, 116), 1074, 32), 1075, 114), 1076, 111), 1077, 111), 1078, 116), 1079, 10);
fn lv15_7(s:ints) -> ints = wg(wg(s, 1080, 125), 1081, 10);
fn load_v15(s:ints) -> ints = lv15_7(lv15_6(lv15_5(lv15_4(lv15_3(lv15_2(lv15_1(lv15_0(s))))))));
// v16_empty (len=0, exp=0)
fn load_v16(s:ints) -> ints = s;
// v17_comment_only (len=15, exp=0)
fn lv17_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 110), 1027, 111), 1028, 116), 1029, 104), 1030, 105), 1031, 110);
fn lv17_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1032, 103), 1033, 32), 1034, 104), 1035, 101), 1036, 114), 1037, 101), 1038, 10);
fn load_v17(s:ints) -> ints = lv17_1(lv17_0(s));
// v18_no_block (len=24, exp=0)
fn lv18_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 97), 1026, 105), 1027, 108), 1028, 121), 1029, 10), 1030, 114), 1031, 111);
fn lv18_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 116), 1033, 97), 1034, 116), 1035, 101), 1036, 32), 1037, 52), 1038, 10), 1039, 99);
fn lv18_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 109), 1042, 112), 1043, 114), 1044, 101), 1045, 115), 1046, 115), 1047, 10);
fn load_v18(s:ints) -> ints = lv18_2(lv18_1(lv18_0(s)));
// v19_unclosed_blk (len=25, exp=0)
fn lv19_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv19_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv19_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv19_3(s:ints) -> ints = wg(s, 1048, 10);
fn load_v19(s:ints) -> ints = lv19_3(lv19_2(lv19_1(lv19_0(s))));
// v20_stray_rbrace (len=29, exp=0)
fn lv20_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv20_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv20_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv20_3(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1048, 10), 1049, 125), 1050, 10), 1051, 125), 1052, 10);
fn load_v20(s:ints) -> ints = lv20_3(lv20_2(lv20_1(lv20_0(s))));
// v21_nested_blk (len=42, exp=0)
fn lv21_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv21_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv21_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 47), 1044, 118), 1045, 97), 1046, 114), 1047, 47);
fn lv21_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 108), 1049, 111), 1050, 103), 1051, 47), 1052, 98), 1053, 46), 1054, 108), 1055, 111);
fn lv21_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 103), 1057, 32), 1058, 123), 1059, 10), 1060, 32), 1061, 32), 1062, 125), 1063, 10);
fn lv21_5(s:ints) -> ints = wg(wg(s, 1064, 125), 1065, 10);
fn load_v21(s:ints) -> ints = lv21_5(lv21_4(lv21_3(lv21_2(lv21_1(lv21_0(s))))));
// v22_rel_path (len=26, exp=0)
fn lv22_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 118), 1025, 97), 1026, 114), 1027, 47), 1028, 108), 1029, 111), 1030, 103), 1031, 47);
fn lv22_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 46), 1034, 108), 1035, 111), 1036, 103), 1037, 32), 1038, 123), 1039, 10);
fn lv22_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 32), 1041, 32), 1042, 100), 1043, 97), 1044, 105), 1045, 108), 1046, 121), 1047, 10);
fn lv22_3(s:ints) -> ints = wg(wg(s, 1048, 125), 1049, 10);
fn load_v22(s:ints) -> ints = lv22_3(lv22_2(lv22_1(lv22_0(s))));
// v23_dotdot_path (len=35, exp=0)
fn lv23_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv23_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 46), 1034, 46), 1035, 47), 1036, 101), 1037, 116), 1038, 99), 1039, 47);
fn lv23_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 112), 1041, 97), 1042, 115), 1043, 115), 1044, 119), 1045, 100), 1046, 32), 1047, 123);
fn lv23_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 10), 1049, 32), 1050, 32), 1051, 100), 1052, 97), 1053, 105), 1054, 108), 1055, 121);
fn lv23_4(s:ints) -> ints = wg(wg(wg(s, 1056, 10), 1057, 125), 1058, 10);
fn load_v23(s:ints) -> ints = lv23_4(lv23_3(lv23_2(lv23_1(lv23_0(s)))));
// v24_unknown_dir (len=27, exp=0)
fn lv24_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv24_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv24_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 98), 1044, 111), 1045, 103), 1046, 117), 1047, 115);
fn lv24_3(s:ints) -> ints = wg(wg(wg(s, 1048, 10), 1049, 125), 1050, 10);
fn load_v24(s:ints) -> ints = lv24_3(lv24_2(lv24_1(lv24_0(s))));
// v25_conflict_dw (len=36, exp=0)
fn lv25_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv25_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv25_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv25_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 10), 1049, 32), 1050, 32), 1051, 119), 1052, 101), 1053, 101), 1054, 107), 1055, 108);
fn lv25_4(s:ints) -> ints = wg(wg(wg(wg(s, 1056, 121), 1057, 10), 1058, 125), 1059, 10);
fn load_v25(s:ints) -> ints = lv25_4(lv25_3(lv25_2(lv25_1(lv25_0(s)))));
// v26_conflict_my (len=38, exp=0)
fn lv26_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv26_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv26_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 109), 1044, 111), 1045, 110), 1046, 116), 1047, 104);
fn lv26_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 108), 1049, 121), 1050, 10), 1051, 32), 1052, 32), 1053, 121), 1054, 101), 1055, 97);
fn lv26_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1056, 114), 1057, 108), 1058, 121), 1059, 10), 1060, 125), 1061, 10);
fn load_v26(s:ints) -> ints = lv26_4(lv26_3(lv26_2(lv26_1(lv26_0(s)))));
// v27_flag_extra_arg (len=34, exp=0)
fn lv27_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv27_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv27_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 111), 1045, 109), 1046, 112), 1047, 114);
fn lv27_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 115), 1050, 115), 1051, 32), 1052, 121), 1053, 101), 1054, 115), 1055, 10);
fn lv27_4(s:ints) -> ints = wg(wg(s, 1056, 125), 1057, 10);
fn load_v27(s:ints) -> ints = lv27_4(lv27_3(lv27_2(lv27_1(lv27_0(s)))));
// v28_rot_no_arg (len=28, exp=0)
fn lv28_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv28_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv28_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 114), 1044, 111), 1045, 116), 1046, 97), 1047, 116);
fn lv28_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 101), 1049, 10), 1050, 125), 1051, 10);
fn load_v28(s:ints) -> ints = lv28_3(lv28_2(lv28_1(lv28_0(s))));
// v29_rot_1000 (len=33, exp=0)
fn lv29_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv29_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv29_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 114), 1044, 111), 1045, 116), 1046, 97), 1047, 116);
fn lv29_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 49), 1051, 48), 1052, 48), 1053, 48), 1054, 10), 1055, 125);
fn lv29_4(s:ints) -> ints = wg(s, 1056, 10);
fn load_v29(s:ints) -> ints = lv29_4(lv29_3(lv29_2(lv29_1(lv29_0(s)))));
// v30_rot_neg (len=31, exp=0)
fn lv30_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv30_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv30_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 114), 1044, 111), 1045, 116), 1046, 97), 1047, 116);
fn lv30_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 45), 1051, 49), 1052, 10), 1053, 125), 1054, 10);
fn load_v30(s:ints) -> ints = lv30_3(lv30_2(lv30_1(lv30_0(s))));
// v31_rot_alpha (len=32, exp=0)
fn lv31_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv31_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv31_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 114), 1044, 111), 1045, 116), 1046, 97), 1047, 116);
fn lv31_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 97), 1051, 98), 1052, 99), 1053, 10), 1054, 125), 1055, 10);
fn load_v31(s:ints) -> ints = lv31_3(lv31_2(lv31_1(lv31_0(s))));
// v32_size_0 (len=28, exp=0)
fn lv32_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv32_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv32_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv32_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 48), 1049, 10), 1050, 125), 1051, 10);
fn load_v32(s:ints) -> ints = lv32_3(lv32_2(lv32_1(lv32_0(s))));
// v33_size_bad_suf (len=30, exp=0)
fn lv33_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv33_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv33_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv33_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1048, 49), 1049, 48), 1050, 88), 1051, 10), 1052, 125), 1053, 10);
fn load_v33(s:ints) -> ints = lv33_3(lv33_2(lv33_1(lv33_0(s))));
// v34_size_over (len=34, exp=0)
fn lv34_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv34_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv34_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 32);
fn lv34_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 49), 1049, 48), 1050, 48), 1051, 48), 1052, 48), 1053, 48), 1054, 48), 1055, 10);
fn lv34_4(s:ints) -> ints = wg(wg(s, 1056, 125), 1057, 10);
fn load_v34(s:ints) -> ints = lv34_4(lv34_3(lv34_2(lv34_1(lv34_0(s)))));
// v35_size_no_arg (len=26, exp=0)
fn lv35_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv35_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv35_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 105), 1045, 122), 1046, 101), 1047, 10);
fn lv35_3(s:ints) -> ints = wg(wg(s, 1048, 125), 1049, 10);
fn load_v35(s:ints) -> ints = lv35_3(lv35_2(lv35_1(lv35_0(s))));
// v36_create_mode_len2 (len=41, exp=0)
fn lv36_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv36_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv36_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 114), 1045, 101), 1046, 97), 1047, 116);
fn lv36_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 54), 1051, 52), 1052, 32), 1053, 114), 1054, 111), 1055, 111);
fn lv36_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 116), 1057, 32), 1058, 114), 1059, 111), 1060, 111), 1061, 116), 1062, 10), 1063, 125);
fn lv36_5(s:ints) -> ints = wg(s, 1064, 10);
fn load_v36(s:ints) -> ints = lv36_5(lv36_4(lv36_3(lv36_2(lv36_1(lv36_0(s))))));
// v37_create_mode_len5 (len=44, exp=0)
fn lv37_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv37_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv37_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 114), 1045, 101), 1046, 97), 1047, 116);
fn lv37_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 48), 1051, 48), 1052, 54), 1053, 52), 1054, 52), 1055, 32);
fn lv37_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 114), 1057, 111), 1058, 111), 1059, 116), 1060, 32), 1061, 114), 1062, 111), 1063, 111);
fn lv37_5(s:ints) -> ints = wg(wg(wg(wg(s, 1064, 116), 1065, 10), 1066, 125), 1067, 10);
fn load_v37(s:ints) -> ints = lv37_5(lv37_4(lv37_3(lv37_2(lv37_1(lv37_0(s))))));
// v38_create_mode_8 (len=43, exp=0)
fn lv38_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv38_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv38_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 114), 1045, 101), 1046, 97), 1047, 116);
fn lv38_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 48), 1051, 56), 1052, 52), 1053, 52), 1054, 32), 1055, 114);
fn lv38_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 111), 1057, 111), 1058, 116), 1059, 32), 1060, 114), 1061, 111), 1062, 111), 1063, 116);
fn lv38_5(s:ints) -> ints = wg(wg(wg(s, 1064, 10), 1065, 125), 1066, 10);
fn load_v38(s:ints) -> ints = lv38_5(lv38_4(lv38_3(lv38_2(lv38_1(lv38_0(s))))));
// v39_create_miss_grp (len=38, exp=0)
fn lv39_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv39_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv39_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 99), 1044, 114), 1045, 101), 1046, 97), 1047, 116);
fn lv39_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 32), 1050, 48), 1051, 54), 1052, 52), 1053, 52), 1054, 32), 1055, 114);
fn lv39_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1056, 111), 1057, 111), 1058, 116), 1059, 10), 1060, 125), 1061, 10);
fn load_v39(s:ints) -> ints = lv39_4(lv39_3(lv39_2(lv39_1(lv39_0(s)))));
// v40_su_miss_grp (len=29, exp=0)
fn lv40_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv40_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv40_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 115), 1044, 117), 1045, 32), 1046, 114), 1047, 111);
fn lv40_3(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1048, 111), 1049, 116), 1050, 10), 1051, 125), 1052, 10);
fn load_v40(s:ints) -> ints = lv40_3(lv40_2(lv40_1(lv40_0(s))));
// v41_ctrl_nul (len=28, exp=0)
fn lv41_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv41_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv41_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv41_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 0), 1049, 10), 1050, 125), 1051, 10);
fn load_v41(s:ints) -> ints = lv41_3(lv41_2(lv41_1(lv41_0(s))));
// v42_ctrl_bel (len=28, exp=0)
fn lv42_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv42_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv42_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv42_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 7), 1049, 10), 1050, 125), 1051, 10);
fn load_v42(s:ints) -> ints = lv42_3(lv42_2(lv42_1(lv42_0(s))));
// v43_ctrl_del (len=28, exp=0)
fn lv43_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103);
fn lv43_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 47), 1033, 97), 1034, 46), 1035, 108), 1036, 111), 1037, 103), 1038, 32), 1039, 123);
fn lv43_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 10), 1041, 32), 1042, 32), 1043, 100), 1044, 97), 1045, 105), 1046, 108), 1047, 121);
fn lv43_3(s:ints) -> ints = wg(wg(wg(wg(s, 1048, 127), 1049, 10), 1050, 125), 1051, 10);
fn load_v43(s:ints) -> ints = lv43_3(lv43_2(lv43_1(lv43_0(s))));

fn run_one(s:ints, vid:int, n:int, exp:int) -> ints =
  let s1 = check_lr(s, n) in
  let got = rg(s1, 2090) in
  let ok = (got == exp) ? 1 : 0 in
  let pass = rg(s1, 1) + ok in
  let errs = rg(s1, 2) + (1 - ok) in
  wg(wg(wg(s1, 1, pass), 2, errs), 16 + vid, ok);

fn tv0(s:ints) -> ints = run_one(load_v0(s), 0, 40, 1);
fn tv1(s:ints) -> ints = run_one(load_v1(s), 1, 67, 1);
fn tv2(s:ints) -> ints = run_one(load_v2(s), 2, 68, 1);
fn tv3(s:ints) -> ints = run_one(load_v3(s), 3, 59, 1);
fn tv4(s:ints) -> ints = run_one(load_v4(s), 4, 41, 1);
fn tv5(s:ints) -> ints = run_one(load_v5(s), 5, 42, 1);
fn tv6(s:ints) -> ints = run_one(load_v6(s), 6, 43, 1);
fn tv7(s:ints) -> ints = run_one(load_v7(s), 7, 40, 1);
fn tv8(s:ints) -> ints = run_one(load_v8(s), 8, 42, 1);
fn tv9(s:ints) -> ints = run_one(load_v9(s), 9, 44, 1);
fn tv10(s:ints) -> ints = run_one(load_v10(s), 10, 45, 1);
fn tv11(s:ints) -> ints = run_one(load_v11(s), 11, 64, 1);
fn tv12(s:ints) -> ints = run_one(load_v12(s), 12, 56, 1);
fn tv13(s:ints) -> ints = run_one(load_v13(s), 13, 55, 1);
fn tv14(s:ints) -> ints = run_one(load_v14(s), 14, 26, 1);
fn tv15(s:ints) -> ints = run_one(load_v15(s), 15, 58, 1);
fn tv16(s:ints) -> ints = run_one(load_v16(s), 16, 0, 0);
fn tv17(s:ints) -> ints = run_one(load_v17(s), 17, 15, 0);
fn tv18(s:ints) -> ints = run_one(load_v18(s), 18, 24, 0);
fn tv19(s:ints) -> ints = run_one(load_v19(s), 19, 25, 0);
fn tv20(s:ints) -> ints = run_one(load_v20(s), 20, 29, 0);
fn tv21(s:ints) -> ints = run_one(load_v21(s), 21, 42, 0);
fn tv22(s:ints) -> ints = run_one(load_v22(s), 22, 26, 0);
fn tv23(s:ints) -> ints = run_one(load_v23(s), 23, 35, 0);
fn tv24(s:ints) -> ints = run_one(load_v24(s), 24, 27, 0);
fn tv25(s:ints) -> ints = run_one(load_v25(s), 25, 36, 0);
fn tv26(s:ints) -> ints = run_one(load_v26(s), 26, 38, 0);
fn tv27(s:ints) -> ints = run_one(load_v27(s), 27, 34, 0);
fn tv28(s:ints) -> ints = run_one(load_v28(s), 28, 28, 0);
fn tv29(s:ints) -> ints = run_one(load_v29(s), 29, 33, 0);
fn tv30(s:ints) -> ints = run_one(load_v30(s), 30, 31, 0);
fn tv31(s:ints) -> ints = run_one(load_v31(s), 31, 32, 0);
fn tv32(s:ints) -> ints = run_one(load_v32(s), 32, 28, 0);
fn tv33(s:ints) -> ints = run_one(load_v33(s), 33, 30, 0);
fn tv34(s:ints) -> ints = run_one(load_v34(s), 34, 34, 0);
fn tv35(s:ints) -> ints = run_one(load_v35(s), 35, 26, 0);
fn tv36(s:ints) -> ints = run_one(load_v36(s), 36, 41, 0);
fn tv37(s:ints) -> ints = run_one(load_v37(s), 37, 44, 0);
fn tv38(s:ints) -> ints = run_one(load_v38(s), 38, 43, 0);
fn tv39(s:ints) -> ints = run_one(load_v39(s), 39, 38, 0);
fn tv40(s:ints) -> ints = run_one(load_v40(s), 40, 29, 0);
fn tv41(s:ints) -> ints = run_one(load_v41(s), 41, 28, 0);
fn tv42(s:ints) -> ints = run_one(load_v42(s), 42, 28, 0);
fn tv43(s:ints) -> ints = run_one(load_v43(s), 43, 28, 0);
fn run_b0(s:ints) -> ints = tv10(tv9(tv8(tv7(tv6(tv5(tv4(tv3(tv2(tv1(tv0(s)))))))))));
fn run_b1(s:ints) -> ints = tv21(tv20(tv19(tv18(tv17(tv16(tv15(tv14(tv13(tv12(tv11(s)))))))))));
fn run_b2(s:ints) -> ints = tv32(tv31(tv30(tv29(tv28(tv27(tv26(tv25(tv24(tv23(tv22(s)))))))))));
fn run_b3(s:ints) -> ints = tv43(tv42(tv41(tv40(tv39(tv38(tv37(tv36(tv35(tv34(tv33(s)))))))))));

fn main(s:ints) -> ints =
  let s0 = wg(wg(wg(wg(wg(s, 0, 1280462676), 1, 0), 2, 0), 3, 0), 4, 44) in
  let s1 = run_b0(s0) in
  let s2 = run_b1(s1) in
  let s3 = run_b2(s2) in
  let s4 = run_b3(s3) in
  let ok = rg(s4, 1) in
  let err = rg(s4, 2) in
  wg(s4, 3, ((ok == 44) && (err == 0)) ? 1 : 0);
