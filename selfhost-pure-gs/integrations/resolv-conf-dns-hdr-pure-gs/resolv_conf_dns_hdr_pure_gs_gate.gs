// Pure-GS zero-libc Linux /etc/resolv.conf DNS resolver validator gate
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x52534C56 ("RSLV"), pass_count, err_count, ok_flag, total_tests=44]
//   16..59     : per-test result flags (1=PASS, 0=FAIL)
//   1024..1183 : scratch resolv.conf input buffer (max 160 bytes)
//   2048..2095 : FSM state slots

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_nl(c:int) -> int = ((c == 10) || (c == 13)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alnum(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122)) || ((c >= 48) && (c <= 57))) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = (((c < 32) && (c != 9) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;
fn hash_step(h:int, c:int) -> int = (h * 131 + c) % 1073741824;

// Directive IDs: 0=unknown, 1=nameserver, 2=domain, 3=search, 4=options
fn dir_id(len:int, h:int) -> int =
  ((len == 10) && (h == 525039554)) ? 1 :
  ((len == 6) && (h == 718548380)) ? 2 :
  ((len == 6) && (h == 913590124)) ? 3 :
  ((len == 7) && (h == 632836178)) ? 4 : 0;

// Option flag check (no colon)
fn is_opt_flag(len:int, h:int) -> int =
  (((len == 6) && (h == 755004091)) ||
   ((len == 5) && (h == 980174696)) ||
   ((len == 8) && (h == 928707176))) ? 1 : 0;

// Option key ID (before colon): 1=ndots, 2=timeout, 3=attempts
fn opt_key_id(len:int, h:int) -> int =
  ((len == 5) && (h == 409465872)) ? 1 :
  ((len == 7) && (h == 288234589)) ? 2 :
  ((len == 8) && (h == 303045454)) ? 3 : 0;

// State slots:
//   2050=mode (0=idle, 1=in_tok, 2=in_comment)
//   2051=err, 2052=ns_cnt, 2053=line_dir (0..4), 2054=arg_cnt
//   2055=tok_len, 2056=tok_h, 2057=tok_prev
//   IPv4 tracker: 2058=ip_bad, 2059=ip_dots, 2060=ip_olen, 2061=ip_oval, 2062=ip_lead0
//   DNS tracker:  2063=dns_bad, 2064=dns_llen
//   Opt tracker:  2065=opt_colon, 2066=opt_kid, 2067=opt_vlen, 2068=opt_vbad, 2069=opt_vnum

fn start_tok(s:ints, c:int) -> ints =
  let isd = is_dig(c) in
  let isan = is_alnum(c) in
  let s1 = wg(wg(wg(wg(s, 2050, 1), 2055, 1), 2056, hash_step(0, c)), 2057, c) in
  let s2 = wg(wg(wg(wg(wg(s1, 2058, (isd != 0) ? 0 : 1), 2059, 0), 2060, 1), 2061, (isd != 0) ? (c - 48) : 0), 2062, (c == 48) ? 1 : 0) in
  let s3 = wg(wg(s2, 2063, (isan != 0) ? 0 : 1), 2064, 1) in
  wg(wg(wg(wg(wg(s3, 2065, 0), 2066, 0), 2067, 0), 2068, 0), 2069, 0);

fn adv_ip(s:ints, c:int) -> ints =
  let bad = rg(s, 2058) in
  let dots = rg(s, 2059) in
  let olen = rg(s, 2060) in
  let oval = rg(s, 2061) in
  let l0 = rg(s, 2062) in
  (c == 46) ? (((bad != 0) || (olen == 0) || (oval > 255) || (dots >= 3)) ? wg(s, 2058, 1) : wg(wg(wg(wg(s, 2059, dots + 1), 2060, 0), 2061, 0), 2062, 0)) :
  (is_dig(c) == 0) ? wg(s, 2058, 1) :
  let bad2 = ((bad != 0) || (olen >= 3) || ((olen == 1) && (l0 != 0))) ? 1 : 0 in
  let oval2 = (bad2 == 0) ? (oval * 10 + (c - 48)) : oval in
  let l0_2 = (olen == 0) ? ((c == 48) ? 1 : 0) : l0 in
  wg(wg(wg(wg(s, 2058, bad2), 2060, olen + 1), 2061, oval2), 2062, l0_2);

fn adv_dns(s:ints, c:int, prev:int) -> ints =
  let bad = rg(s, 2063) in
  let llen = rg(s, 2064) in
  (c == 46) ? (((bad != 0) || (llen == 0) || (prev == 45)) ? wg(s, 2063, 1) : wg(s, 2064, 0)) :
  (c == 45) ? (((bad != 0) || (llen == 0)) ? wg(s, 2063, 1) : wg(s, 2064, llen + 1)) :
  (is_alnum(c) == 0) ? wg(s, 2063, 1) : wg(s, 2064, llen + 1);

fn adv_opt(s:ints, c:int, tlen:int, th:int) -> ints =
  let oc = rg(s, 2065) in
  let ovl = rg(s, 2067) in
  let ovb = rg(s, 2068) in
  let ovn = rg(s, 2069) in
  (oc == 0) ? ((c == 58) ? wg(wg(wg(wg(wg(s, 2065, 1), 2066, opt_key_id(tlen, th)), 2067, 0), 2068, 0), 2069, 0) : s) :
  let bad2 = ((ovb != 0) || (is_dig(c) == 0)) ? 1 : 0 in
  let num2 = ((bad2 == 0) && (ovn < 1000)) ? (ovn * 10 + (c - 48)) : ovn in
  wg(wg(wg(s, 2067, ovl + 1), 2068, bad2), 2069, num2);

fn adv_tok(s:ints, c:int) -> ints =
  let tlen = rg(s, 2055) in
  let th = rg(s, 2056) in
  let prev = rg(s, 2057) in
  let s1 = adv_ip(s, c) in
  let s2 = adv_dns(s1, c, prev) in
  let s3 = adv_opt(s2, c, tlen, th) in
  wg(wg(wg(s3, 2055, tlen + 1), 2056, hash_step(th, c)), 2057, c);

fn opt_err(tlen:int, th:int, oc:int, okid:int, ovl:int, ovb:int, ovn:int) -> int =
  (oc == 0) ? ((is_opt_flag(tlen, th) != 0) ? 0 : 30) :
  ((ovl == 0) || (ovb != 0)) ? 31 :
  (okid == 1) ? ((ovn <= 15) ? 0 : 32) :
  (okid == 2) ? (((ovn >= 1) && (ovn <= 30)) ? 0 : 33) :
  (okid == 3) ? (((ovn >= 1) && (ovn <= 5)) ? 0 : 34) : 35;

fn handle_first_tok(s:ints) -> ints =
  let d = dir_id(rg(s, 2055), rg(s, 2056)) in
  (d == 0) ? wg(s, 2051, 10) : wg(wg(s, 2053, d), 2054, 0);

fn arg_err(d:int, ac:int, ns:int, ipb:int, ipd:int, ipl:int, ipv:int, dnsb:int, dnsl:int, prev:int, tlen:int, th:int, oc:int, okid:int, ovl:int, ovb:int, ovn:int) -> int =
  (d == 1) ? (((ac != 0) || (ns >= 3) || (ipb != 0) || (ipd != 3) || (ipl == 0) || (ipv > 255)) ? 20 : 0) :
  (d == 2) ? (((ac != 0) || (dnsb != 0) || (dnsl == 0) || (prev == 45)) ? 21 : 0) :
  (d == 3) ? (((ac >= 6) || (dnsb != 0) || (dnsl == 0) || (prev == 45)) ? 22 : 0) :
  (d == 4) ? opt_err(tlen, th, oc, okid, ovl, ovb, ovn) : 23;

fn handle_arg_tok(s:ints) -> ints =
  let d = rg(s, 2053) in
  let ac = rg(s, 2054) in
  let ns = rg(s, 2052) in
  let e = arg_err(d, ac, ns, rg(s, 2058), rg(s, 2059), rg(s, 2060), rg(s, 2061), rg(s, 2063), rg(s, 2064), rg(s, 2057), rg(s, 2055), rg(s, 2056), rg(s, 2065), rg(s, 2066), rg(s, 2067), rg(s, 2068), rg(s, 2069)) in
  (e != 0) ? wg(s, 2051, e) :
  (d == 1) ? wg(wg(s, 2052, ns + 1), 2054, ac + 1) : wg(s, 2054, ac + 1);

fn flush_tok(s:ints) -> ints =
  let m = rg(s, 2050) in
  let d = rg(s, 2053) in
  (m != 1) ? s :
  let s1 = (d == 0) ? handle_first_tok(s) : handle_arg_tok(s) in
  wg(s1, 2050, 0);

fn on_nl(s:ints) -> ints =
  let s1 = flush_tok(s) in
  let err = rg(s1, 2051) in
  let d = rg(s1, 2053) in
  let ac = rg(s1, 2054) in
  (err != 0) ? s1 :
  ((d != 0) && (ac == 0)) ? wg(s1, 2051, 40) :
  wg(wg(s1, 2053, 0), 2054, 0);

fn fsm_ch(s:ints, c:int) -> ints =
  let m = rg(s, 2050) in
  (m == 2) ? ((is_nl(c) != 0) ? wg(wg(wg(s, 2050, 0), 2053, 0), 2054, 0) : s) :
  (is_nl(c) != 0) ? on_nl(s) :
  ((c == 35) || (c == 59)) ? ((m == 0) ? wg(s, 2050, 2) : wg(on_nl(s), 2050, 2)) :
  (is_sp(c) != 0) ? flush_tok(s) :
  (m == 1) ? adv_tok(s, c) : start_tok(s, c);

fn fsm_step(s:ints, i:int, n:int) -> ints =
  let err = rg(s, 2051) in
  let c = rg(s, 1024 + i) in
  ((i >= n) || (err != 0)) ? s :
  (is_ctrl_bad(c) != 0) ? wg(s, 2051, 1) : fsm_ch(s, c);

fn init_state(s:ints) -> ints =
  wg(wg(wg(wg(wg(s, 2050, 0), 2051, 0), 2052, 0), 2053, 0), 2054, 0);

fn check_rc(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(fsm_step, 160, s0, n) in
  let sf = on_nl(s1) in
  let err = rg(sf, 2051) in
  let ns = rg(sf, 2052) in
  let res = ((err == 0) && (ns >= 1) && (ns <= 3)) ? 1 : 0 in
  wg(sf, 2090, res);

// v00_min_ns (len=19, exp=1)
fn lv0_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv0_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv0_2(s:ints) -> ints = wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10);
fn load_v0(s:ints) -> ints = lv0_2(lv0_1(lv0_0(s)));
// v01_no_trail_nl (len=18, exp=1)
fn lv1_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv1_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 56), 1036, 46), 1037, 56), 1038, 46), 1039, 56);
fn lv1_2(s:ints) -> ints = wg(wg(s, 1040, 46), 1041, 56);
fn load_v1(s:ints) -> ints = lv1_2(lv1_1(lv1_0(s)));
// v02_crlf (len=20, exp=1)
fn lv2_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv2_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 57), 1036, 46), 1037, 57), 1038, 46), 1039, 57);
fn lv2_2(s:ints) -> ints = wg(wg(wg(wg(s, 1040, 46), 1041, 57), 1042, 13), 1043, 10);
fn load_v2(s:ints) -> ints = lv2_2(lv2_1(lv2_0(s)));
// v03_zero_octet (len=20, exp=1)
fn lv3_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv3_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 48), 1037, 46), 1038, 48), 1039, 46);
fn lv3_2(s:ints) -> ints = wg(wg(wg(wg(s, 1040, 48), 1041, 46), 1042, 49), 1043, 10);
fn load_v3(s:ints) -> ints = lv3_2(lv3_1(lv3_0(s)));
// v04_max_octet (len=27, exp=1)
fn lv4_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv4_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 50), 1036, 53), 1037, 53), 1038, 46), 1039, 50);
fn lv4_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 53), 1041, 53), 1042, 46), 1043, 50), 1044, 53), 1045, 53), 1046, 46), 1047, 50);
fn lv4_3(s:ints) -> ints = wg(wg(wg(s, 1048, 53), 1049, 53), 1050, 10);
fn load_v4(s:ints) -> ints = lv4_3(lv4_2(lv4_1(lv4_0(s))));
// v05_three_ns (len=57, exp=1)
fn lv5_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv5_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv5_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 110), 1044, 97), 1045, 109), 1046, 101), 1047, 115);
fn lv5_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 114), 1050, 118), 1051, 101), 1052, 114), 1053, 32), 1054, 56), 1055, 46);
fn lv5_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 56), 1057, 46), 1058, 56), 1059, 46), 1060, 56), 1061, 10), 1062, 110), 1063, 97);
fn lv5_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 109), 1065, 101), 1066, 115), 1067, 101), 1068, 114), 1069, 118), 1070, 101), 1071, 114);
fn lv5_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 32), 1073, 57), 1074, 46), 1075, 57), 1076, 46), 1077, 57), 1078, 46), 1079, 57);
fn lv5_7(s:ints) -> ints = wg(s, 1080, 10);
fn load_v5(s:ints) -> ints = lv5_7(lv5_6(lv5_5(lv5_4(lv5_3(lv5_2(lv5_1(lv5_0(s))))))));
// v06_hash_semi_cmt (len=49, exp=1)
fn lv6_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 104), 1027, 97), 1028, 115), 1029, 104), 1030, 32), 1031, 99);
fn lv6_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 111), 1033, 109), 1034, 109), 1035, 101), 1036, 110), 1037, 116), 1038, 10), 1039, 59);
fn lv6_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 32), 1041, 115), 1042, 101), 1043, 109), 1044, 105), 1045, 32), 1046, 99), 1047, 111);
fn lv6_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 109), 1049, 109), 1050, 101), 1051, 110), 1052, 116), 1053, 10), 1054, 110), 1055, 97);
fn lv6_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 109), 1057, 101), 1058, 115), 1059, 101), 1060, 114), 1061, 118), 1062, 101), 1063, 114);
fn lv6_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 32), 1065, 49), 1066, 46), 1067, 49), 1068, 46), 1069, 49), 1070, 46), 1071, 49);
fn lv6_6(s:ints) -> ints = wg(s, 1072, 10);
fn load_v6(s:ints) -> ints = lv6_6(lv6_5(lv6_4(lv6_3(lv6_2(lv6_1(lv6_0(s)))))));
// v07_domain (len=38, exp=1)
fn lv7_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 111), 1026, 109), 1027, 97), 1028, 105), 1029, 110), 1030, 32), 1031, 101);
fn lv7_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 120), 1033, 97), 1034, 109), 1035, 112), 1036, 108), 1037, 101), 1038, 46), 1039, 99);
fn lv7_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 109), 1042, 10), 1043, 110), 1044, 97), 1045, 109), 1046, 101), 1047, 115);
fn lv7_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 114), 1050, 118), 1051, 101), 1052, 114), 1053, 32), 1054, 49), 1055, 46);
fn lv7_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1056, 49), 1057, 46), 1058, 49), 1059, 46), 1060, 49), 1061, 10);
fn load_v7(s:ints) -> ints = lv7_4(lv7_3(lv7_2(lv7_1(lv7_0(s)))));
// v08_search_one (len=38, exp=1)
fn lv8_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 101), 1026, 97), 1027, 114), 1028, 99), 1029, 104), 1030, 32), 1031, 99);
fn lv8_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 111), 1033, 114), 1034, 112), 1035, 46), 1036, 108), 1037, 111), 1038, 99), 1039, 97);
fn lv8_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 108), 1041, 10), 1042, 110), 1043, 97), 1044, 109), 1045, 101), 1046, 115), 1047, 101);
fn lv8_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 114), 1049, 118), 1050, 101), 1051, 114), 1052, 32), 1053, 49), 1054, 48), 1055, 46);
fn lv8_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1056, 48), 1057, 46), 1058, 48), 1059, 46), 1060, 50), 1061, 10);
fn load_v8(s:ints) -> ints = lv8_4(lv8_3(lv8_2(lv8_1(lv8_0(s)))));
// v09_search_six (len=56, exp=1)
fn lv9_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 101), 1026, 97), 1027, 114), 1028, 99), 1029, 104), 1030, 32), 1031, 97);
fn lv9_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 46), 1033, 105), 1034, 111), 1035, 32), 1036, 98), 1037, 46), 1038, 105), 1039, 111);
fn lv9_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 32), 1041, 99), 1042, 46), 1043, 105), 1044, 111), 1045, 32), 1046, 100), 1047, 46);
fn lv9_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 105), 1049, 111), 1050, 32), 1051, 101), 1052, 46), 1053, 105), 1054, 111), 1055, 32);
fn lv9_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 102), 1057, 46), 1058, 105), 1059, 111), 1060, 10), 1061, 110), 1062, 97), 1063, 109);
fn lv9_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 101), 1065, 115), 1066, 101), 1067, 114), 1068, 118), 1069, 101), 1070, 114), 1071, 32);
fn lv9_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 49), 1073, 46), 1074, 49), 1075, 46), 1076, 49), 1077, 46), 1078, 49), 1079, 10);
fn load_v9(s:ints) -> ints = lv9_6(lv9_5(lv9_4(lv9_3(lv9_2(lv9_1(lv9_0(s)))))));
// v10_opt_flags (len=49, exp=1)
fn lv10_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv10_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv10_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv10_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 114), 1052, 111), 1053, 116), 1054, 97), 1055, 116);
fn lv10_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 101), 1057, 32), 1058, 101), 1059, 100), 1060, 110), 1061, 115), 1062, 48), 1063, 32);
fn lv10_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 116), 1065, 114), 1066, 117), 1067, 115), 1068, 116), 1069, 45), 1070, 97), 1071, 100);
fn lv10_6(s:ints) -> ints = wg(s, 1072, 10);
fn load_v10(s:ints) -> ints = lv10_6(lv10_5(lv10_4(lv10_3(lv10_2(lv10_1(lv10_0(s)))))));
// v11_opt_ndots_0 (len=35, exp=1)
fn lv11_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv11_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv11_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv11_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 110), 1052, 100), 1053, 111), 1054, 116), 1055, 115);
fn lv11_4(s:ints) -> ints = wg(wg(wg(s, 1056, 58), 1057, 48), 1058, 10);
fn load_v11(s:ints) -> ints = lv11_4(lv11_3(lv11_2(lv11_1(lv11_0(s)))));
// v12_opt_ndots_15 (len=36, exp=1)
fn lv12_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv12_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv12_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv12_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 110), 1052, 100), 1053, 111), 1054, 116), 1055, 115);
fn lv12_4(s:ints) -> ints = wg(wg(wg(wg(s, 1056, 58), 1057, 49), 1058, 53), 1059, 10);
fn load_v12(s:ints) -> ints = lv12_4(lv12_3(lv12_2(lv12_1(lv12_0(s)))));
// v13_opt_timeout_1_30 (len=48, exp=1)
fn lv13_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv13_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv13_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv13_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 116), 1052, 105), 1053, 109), 1054, 101), 1055, 111);
fn lv13_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 117), 1057, 116), 1058, 58), 1059, 49), 1060, 32), 1061, 116), 1062, 105), 1063, 109);
fn lv13_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 101), 1065, 111), 1066, 117), 1067, 116), 1068, 58), 1069, 51), 1070, 48), 1071, 10);
fn load_v13(s:ints) -> ints = lv13_5(lv13_4(lv13_3(lv13_2(lv13_1(lv13_0(s))))));
// v14_opt_attempts_1_5 (len=49, exp=1)
fn lv14_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv14_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv14_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv14_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 97), 1052, 116), 1053, 116), 1054, 101), 1055, 109);
fn lv14_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 112), 1057, 116), 1058, 115), 1059, 58), 1060, 49), 1061, 32), 1062, 97), 1063, 116);
fn lv14_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 116), 1065, 101), 1066, 109), 1067, 112), 1068, 116), 1069, 115), 1070, 58), 1071, 53);
fn lv14_6(s:ints) -> ints = wg(s, 1072, 10);
fn load_v14(s:ints) -> ints = lv14_6(lv14_5(lv14_4(lv14_3(lv14_2(lv14_1(lv14_0(s)))))));
// v15_full_combo (len=95, exp=1)
fn lv15_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 100), 1027, 110), 1028, 115), 1029, 10), 1030, 115), 1031, 101);
fn lv15_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 114), 1034, 99), 1035, 104), 1036, 32), 1037, 97), 1038, 45), 1039, 49);
fn lv15_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 101), 1042, 120), 1043, 97), 1044, 109), 1045, 112), 1046, 108), 1047, 101);
fn lv15_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 46), 1049, 111), 1050, 114), 1051, 103), 1052, 10), 1053, 110), 1054, 97), 1055, 109);
fn lv15_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 101), 1057, 115), 1058, 101), 1059, 114), 1060, 118), 1061, 101), 1062, 114), 1063, 32);
fn lv15_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 49), 1065, 57), 1066, 50), 1067, 46), 1068, 49), 1069, 54), 1070, 56), 1071, 46);
fn lv15_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 49), 1073, 46), 1074, 49), 1075, 10), 1076, 111), 1077, 112), 1078, 116), 1079, 105);
fn lv15_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 111), 1081, 110), 1082, 115), 1083, 32), 1084, 110), 1085, 100), 1086, 111), 1087, 116);
fn lv15_8(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1088, 115), 1089, 58), 1090, 50), 1091, 32), 1092, 116), 1093, 105), 1094, 109), 1095, 101);
fn lv15_9(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1096, 111), 1097, 117), 1098, 116), 1099, 58), 1100, 51), 1101, 32), 1102, 97), 1103, 116);
fn lv15_10(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1104, 116), 1105, 101), 1106, 109), 1107, 112), 1108, 116), 1109, 115), 1110, 58), 1111, 50);
fn lv15_11(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(s, 1112, 32), 1113, 101), 1114, 100), 1115, 110), 1116, 115), 1117, 48), 1118, 10);
fn load_v15(s:ints) -> ints = lv15_11(lv15_10(lv15_9(lv15_8(lv15_7(lv15_6(lv15_5(lv15_4(lv15_3(lv15_2(lv15_1(lv15_0(s))))))))))));
// v16_empty (len=0, exp=0)
fn load_v16(s:ints) -> ints = s;
// v17_comment_only (len=20, exp=0)
fn lv17_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111), 1028, 109), 1029, 109), 1030, 101), 1031, 110);
fn lv17_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 116), 1033, 10), 1034, 59), 1035, 32), 1036, 97), 1037, 110), 1038, 111), 1039, 116);
fn lv17_2(s:ints) -> ints = wg(wg(wg(wg(s, 1040, 104), 1041, 101), 1042, 114), 1043, 10);
fn load_v17(s:ints) -> ints = lv17_2(lv17_1(lv17_0(s)));
// v18_no_nameserver (len=34, exp=0)
fn lv18_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 101), 1026, 97), 1027, 114), 1028, 99), 1029, 104), 1030, 32), 1031, 101);
fn lv18_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 120), 1033, 97), 1034, 109), 1035, 112), 1036, 108), 1037, 101), 1038, 46), 1039, 99);
fn lv18_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 109), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv18_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 114), 1052, 111), 1053, 116), 1054, 97), 1055, 116);
fn lv18_4(s:ints) -> ints = wg(wg(s, 1056, 101), 1057, 10);
fn load_v18(s:ints) -> ints = lv18_4(lv18_3(lv18_2(lv18_1(lv18_0(s)))));
// v19_four_ns (len=76, exp=0)
fn lv19_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv19_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv19_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 110), 1044, 97), 1045, 109), 1046, 101), 1047, 115);
fn lv19_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 114), 1050, 118), 1051, 101), 1052, 114), 1053, 32), 1054, 50), 1055, 46);
fn lv19_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 50), 1057, 46), 1058, 50), 1059, 46), 1060, 50), 1061, 10), 1062, 110), 1063, 97);
fn lv19_5(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1064, 109), 1065, 101), 1066, 115), 1067, 101), 1068, 114), 1069, 118), 1070, 101), 1071, 114);
fn lv19_6(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1072, 32), 1073, 51), 1074, 46), 1075, 51), 1076, 46), 1077, 51), 1078, 46), 1079, 51);
fn lv19_7(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1080, 10), 1081, 110), 1082, 97), 1083, 109), 1084, 101), 1085, 115), 1086, 101), 1087, 114);
fn lv19_8(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1088, 118), 1089, 101), 1090, 114), 1091, 32), 1092, 52), 1093, 46), 1094, 52), 1095, 46);
fn lv19_9(s:ints) -> ints = wg(wg(wg(wg(s, 1096, 52), 1097, 46), 1098, 52), 1099, 10);
fn load_v19(s:ints) -> ints = lv19_9(lv19_8(lv19_7(lv19_6(lv19_5(lv19_4(lv19_3(lv19_2(lv19_1(lv19_0(s))))))))));
// v20_ns_no_arg (len=11, exp=0)
fn lv20_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv20_1(s:ints) -> ints = wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 10);
fn load_v20(s:ints) -> ints = lv20_1(lv20_0(s));
// v21_ns_two_args (len=27, exp=0)
fn lv21_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv21_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv21_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 32), 1043, 56), 1044, 46), 1045, 56), 1046, 46), 1047, 56);
fn lv21_3(s:ints) -> ints = wg(wg(wg(s, 1048, 46), 1049, 56), 1050, 10);
fn load_v21(s:ints) -> ints = lv21_3(lv21_2(lv21_1(lv21_0(s))));
// v22_ip_256 (len=21, exp=0)
fn lv22_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv22_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 50), 1036, 53), 1037, 54), 1038, 46), 1039, 49);
fn lv22_2(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 46), 1043, 49), 1044, 10);
fn load_v22(s:ints) -> ints = lv22_2(lv22_1(lv22_0(s)));
// v23_ip_lead_zero (len=20, exp=0)
fn lv23_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv23_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 48), 1036, 49), 1037, 46), 1038, 49), 1039, 46);
fn lv23_2(s:ints) -> ints = wg(wg(wg(wg(s, 1040, 49), 1041, 46), 1042, 49), 1043, 10);
fn load_v23(s:ints) -> ints = lv23_2(lv23_1(lv23_0(s)));
// v24_ip_00 (len=21, exp=0)
fn lv24_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv24_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 48), 1037, 46), 1038, 48), 1039, 48);
fn lv24_2(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1040, 46), 1041, 48), 1042, 46), 1043, 49), 1044, 10);
fn load_v24(s:ints) -> ints = lv24_2(lv24_1(lv24_0(s)));
// v25_ip_3_oct (len=17, exp=0)
fn lv25_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv25_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 50), 1038, 46), 1039, 51);
fn lv25_2(s:ints) -> ints = wg(s, 1040, 10);
fn load_v25(s:ints) -> ints = lv25_2(lv25_1(lv25_0(s)));
// v26_ip_5_oct (len=21, exp=0)
fn lv26_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv26_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 50), 1038, 46), 1039, 51);
fn lv26_2(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1040, 46), 1041, 52), 1042, 46), 1043, 53), 1044, 10);
fn load_v26(s:ints) -> ints = lv26_2(lv26_1(lv26_0(s)));
// v27_ip_empty_oct (len=18, exp=0)
fn lv27_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv27_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 46), 1038, 51), 1039, 46);
fn lv27_2(s:ints) -> ints = wg(wg(s, 1040, 52), 1041, 10);
fn load_v27(s:ints) -> ints = lv27_2(lv27_1(lv27_0(s)));
// v28_ip_alpha (len=19, exp=0)
fn lv28_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv28_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 50), 1038, 46), 1039, 97);
fn lv28_2(s:ints) -> ints = wg(wg(wg(s, 1040, 46), 1041, 52), 1042, 10);
fn load_v28(s:ints) -> ints = lv28_2(lv28_1(lv28_0(s)));
// v29_ip_trail_dot (len=20, exp=0)
fn lv29_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv29_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 50), 1038, 46), 1039, 51);
fn lv29_2(s:ints) -> ints = wg(wg(wg(wg(s, 1040, 46), 1041, 52), 1042, 46), 1043, 10);
fn load_v29(s:ints) -> ints = lv29_2(lv29_1(lv29_0(s)));
// v30_unknown_dir (len=29, exp=0)
fn lv30_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv30_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv30_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 98), 1044, 111), 1045, 103), 1046, 117), 1047, 115);
fn lv30_3(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1048, 32), 1049, 102), 1050, 111), 1051, 111), 1052, 10);
fn load_v30(s:ints) -> ints = lv30_3(lv30_2(lv30_1(lv30_0(s))));
// v31_domain_no_arg (len=26, exp=0)
fn lv31_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 111), 1026, 109), 1027, 97), 1028, 105), 1029, 110), 1030, 10), 1031, 110);
fn lv31_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 109), 1034, 101), 1035, 115), 1036, 101), 1037, 114), 1038, 118), 1039, 101);
fn lv31_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 114), 1041, 32), 1042, 49), 1043, 46), 1044, 49), 1045, 46), 1046, 49), 1047, 46);
fn lv31_3(s:ints) -> ints = wg(wg(s, 1048, 49), 1049, 10);
fn load_v31(s:ints) -> ints = lv31_3(lv31_2(lv31_1(lv31_0(s))));
// v32_domain_two_args (len=38, exp=0)
fn lv32_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 111), 1026, 109), 1027, 97), 1028, 105), 1029, 110), 1030, 32), 1031, 97);
fn lv32_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 46), 1033, 99), 1034, 111), 1035, 109), 1036, 32), 1037, 98), 1038, 46), 1039, 99);
fn lv32_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 111), 1041, 109), 1042, 10), 1043, 110), 1044, 97), 1045, 109), 1046, 101), 1047, 115);
fn lv32_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 114), 1050, 118), 1051, 101), 1052, 114), 1053, 32), 1054, 49), 1055, 46);
fn lv32_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1056, 49), 1057, 46), 1058, 49), 1059, 46), 1060, 49), 1061, 10);
fn load_v32(s:ints) -> ints = lv32_4(lv32_3(lv32_2(lv32_1(lv32_0(s)))));
// v33_domain_lead_dash (len=33, exp=0)
fn lv33_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 111), 1026, 109), 1027, 97), 1028, 105), 1029, 110), 1030, 32), 1031, 45);
fn lv33_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 46), 1034, 99), 1035, 111), 1036, 109), 1037, 10), 1038, 110), 1039, 97);
fn lv33_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 115), 1043, 101), 1044, 114), 1045, 118), 1046, 101), 1047, 114);
fn lv33_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 32), 1049, 49), 1050, 46), 1051, 49), 1052, 46), 1053, 49), 1054, 46), 1055, 49);
fn lv33_4(s:ints) -> ints = wg(s, 1056, 10);
fn load_v33(s:ints) -> ints = lv33_4(lv33_3(lv33_2(lv33_1(lv33_0(s)))));
// v34_domain_trail_dash (len=33, exp=0)
fn lv34_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 111), 1026, 109), 1027, 97), 1028, 105), 1029, 110), 1030, 32), 1031, 97);
fn lv34_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 45), 1033, 46), 1034, 99), 1035, 111), 1036, 109), 1037, 10), 1038, 110), 1039, 97);
fn lv34_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 109), 1041, 101), 1042, 115), 1043, 101), 1044, 114), 1045, 118), 1046, 101), 1047, 114);
fn lv34_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 32), 1049, 49), 1050, 46), 1051, 49), 1052, 46), 1053, 49), 1054, 46), 1055, 49);
fn lv34_4(s:ints) -> ints = wg(s, 1056, 10);
fn load_v34(s:ints) -> ints = lv34_4(lv34_3(lv34_2(lv34_1(lv34_0(s)))));
// v35_domain_bad_char (len=34, exp=0)
fn lv35_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 100), 1025, 111), 1026, 109), 1027, 97), 1028, 105), 1029, 110), 1030, 32), 1031, 97);
fn lv35_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 95), 1033, 98), 1034, 46), 1035, 99), 1036, 111), 1037, 109), 1038, 10), 1039, 110);
fn lv35_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 97), 1041, 109), 1042, 101), 1043, 115), 1044, 101), 1045, 114), 1046, 118), 1047, 101);
fn lv35_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 114), 1049, 32), 1050, 49), 1051, 46), 1052, 49), 1053, 46), 1054, 49), 1055, 46);
fn lv35_4(s:ints) -> ints = wg(wg(s, 1056, 49), 1057, 10);
fn load_v35(s:ints) -> ints = lv35_4(lv35_3(lv35_2(lv35_1(lv35_0(s)))));
// v36_search_no_arg (len=26, exp=0)
fn lv36_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 101), 1026, 97), 1027, 114), 1028, 99), 1029, 104), 1030, 10), 1031, 110);
fn lv36_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 97), 1033, 109), 1034, 101), 1035, 115), 1036, 101), 1037, 114), 1038, 118), 1039, 101);
fn lv36_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 114), 1041, 32), 1042, 49), 1043, 46), 1044, 49), 1045, 46), 1046, 49), 1047, 46);
fn lv36_3(s:ints) -> ints = wg(wg(s, 1048, 49), 1049, 10);
fn load_v36(s:ints) -> ints = lv36_3(lv36_2(lv36_1(lv36_0(s))));
// v37_search_seven (len=40, exp=0)
fn lv37_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 115), 1025, 101), 1026, 97), 1027, 114), 1028, 99), 1029, 104), 1030, 32), 1031, 97);
fn lv37_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 32), 1033, 98), 1034, 32), 1035, 99), 1036, 32), 1037, 100), 1038, 32), 1039, 101);
fn lv37_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 32), 1041, 102), 1042, 32), 1043, 103), 1044, 10), 1045, 110), 1046, 97), 1047, 109);
fn lv37_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 101), 1049, 115), 1050, 101), 1051, 114), 1052, 118), 1053, 101), 1054, 114), 1055, 32);
fn lv37_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1056, 49), 1057, 46), 1058, 49), 1059, 46), 1060, 49), 1061, 46), 1062, 49), 1063, 10);
fn load_v37(s:ints) -> ints = lv37_4(lv37_3(lv37_2(lv37_1(lv37_0(s)))));
// v38_opt_no_arg (len=27, exp=0)
fn lv38_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv38_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv38_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv38_3(s:ints) -> ints = wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 10);
fn load_v38(s:ints) -> ints = lv38_3(lv38_2(lv38_1(lv38_0(s))));
// v39_opt_unknown (len=36, exp=0)
fn lv39_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv39_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv39_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv39_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 98), 1052, 111), 1053, 103), 1054, 117), 1055, 115);
fn lv39_4(s:ints) -> ints = wg(wg(wg(wg(s, 1056, 111), 1057, 112), 1058, 116), 1059, 10);
fn load_v39(s:ints) -> ints = lv39_4(lv39_3(lv39_2(lv39_1(lv39_0(s)))));
// v40_opt_ndots_16 (len=36, exp=0)
fn lv40_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv40_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv40_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv40_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 110), 1052, 100), 1053, 111), 1054, 116), 1055, 115);
fn lv40_4(s:ints) -> ints = wg(wg(wg(wg(s, 1056, 58), 1057, 49), 1058, 54), 1059, 10);
fn load_v40(s:ints) -> ints = lv40_4(lv40_3(lv40_2(lv40_1(lv40_0(s)))));
// v41_opt_timeout_0 (len=37, exp=0)
fn lv41_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv41_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv41_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv41_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 116), 1052, 105), 1053, 109), 1054, 101), 1055, 111);
fn lv41_4(s:ints) -> ints = wg(wg(wg(wg(wg(s, 1056, 117), 1057, 116), 1058, 58), 1059, 48), 1060, 10);
fn load_v41(s:ints) -> ints = lv41_4(lv41_3(lv41_2(lv41_1(lv41_0(s)))));
// v42_opt_attempts_6 (len=38, exp=0)
fn lv42_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv42_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv42_2(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 10), 1043, 111), 1044, 112), 1045, 116), 1046, 105), 1047, 111);
fn lv42_3(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1048, 110), 1049, 115), 1050, 32), 1051, 97), 1052, 116), 1053, 116), 1054, 101), 1055, 109);
fn lv42_4(s:ints) -> ints = wg(wg(wg(wg(wg(wg(s, 1056, 112), 1057, 116), 1058, 115), 1059, 58), 1060, 54), 1061, 10);
fn load_v42(s:ints) -> ints = lv42_4(lv42_3(lv42_2(lv42_1(lv42_0(s)))));
// v43_ctrl_nul (len=20, exp=0)
fn lv43_0(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1024, 110), 1025, 97), 1026, 109), 1027, 101), 1028, 115), 1029, 101), 1030, 114), 1031, 118);
fn lv43_1(s:ints) -> ints = wg(wg(wg(wg(wg(wg(wg(wg(s, 1032, 101), 1033, 114), 1034, 32), 1035, 49), 1036, 46), 1037, 49), 1038, 46), 1039, 49);
fn lv43_2(s:ints) -> ints = wg(wg(wg(wg(s, 1040, 46), 1041, 49), 1042, 0), 1043, 10);
fn load_v43(s:ints) -> ints = lv43_2(lv43_1(lv43_0(s)));

fn run_one(s:ints, vid:int, n:int, exp:int) -> ints =
  let s1 = check_rc(s, n) in
  let got = rg(s1, 2090) in
  let ok = (got == exp) ? 1 : 0 in
  let pass = rg(s1, 1) + ok in
  let errs = rg(s1, 2) + (1 - ok) in
  wg(wg(wg(s1, 1, pass), 2, errs), 16 + vid, ok);

fn tv0(s:ints) -> ints = run_one(load_v0(s), 0, 19, 1);
fn tv1(s:ints) -> ints = run_one(load_v1(s), 1, 18, 1);
fn tv2(s:ints) -> ints = run_one(load_v2(s), 2, 20, 1);
fn tv3(s:ints) -> ints = run_one(load_v3(s), 3, 20, 1);
fn tv4(s:ints) -> ints = run_one(load_v4(s), 4, 27, 1);
fn tv5(s:ints) -> ints = run_one(load_v5(s), 5, 57, 1);
fn tv6(s:ints) -> ints = run_one(load_v6(s), 6, 49, 1);
fn tv7(s:ints) -> ints = run_one(load_v7(s), 7, 38, 1);
fn tv8(s:ints) -> ints = run_one(load_v8(s), 8, 38, 1);
fn tv9(s:ints) -> ints = run_one(load_v9(s), 9, 56, 1);
fn tv10(s:ints) -> ints = run_one(load_v10(s), 10, 49, 1);
fn tv11(s:ints) -> ints = run_one(load_v11(s), 11, 35, 1);
fn tv12(s:ints) -> ints = run_one(load_v12(s), 12, 36, 1);
fn tv13(s:ints) -> ints = run_one(load_v13(s), 13, 48, 1);
fn tv14(s:ints) -> ints = run_one(load_v14(s), 14, 49, 1);
fn tv15(s:ints) -> ints = run_one(load_v15(s), 15, 95, 1);
fn tv16(s:ints) -> ints = run_one(load_v16(s), 16, 0, 0);
fn tv17(s:ints) -> ints = run_one(load_v17(s), 17, 20, 0);
fn tv18(s:ints) -> ints = run_one(load_v18(s), 18, 34, 0);
fn tv19(s:ints) -> ints = run_one(load_v19(s), 19, 76, 0);
fn tv20(s:ints) -> ints = run_one(load_v20(s), 20, 11, 0);
fn tv21(s:ints) -> ints = run_one(load_v21(s), 21, 27, 0);
fn tv22(s:ints) -> ints = run_one(load_v22(s), 22, 21, 0);
fn tv23(s:ints) -> ints = run_one(load_v23(s), 23, 20, 0);
fn tv24(s:ints) -> ints = run_one(load_v24(s), 24, 21, 0);
fn tv25(s:ints) -> ints = run_one(load_v25(s), 25, 17, 0);
fn tv26(s:ints) -> ints = run_one(load_v26(s), 26, 21, 0);
fn tv27(s:ints) -> ints = run_one(load_v27(s), 27, 18, 0);
fn tv28(s:ints) -> ints = run_one(load_v28(s), 28, 19, 0);
fn tv29(s:ints) -> ints = run_one(load_v29(s), 29, 20, 0);
fn tv30(s:ints) -> ints = run_one(load_v30(s), 30, 29, 0);
fn tv31(s:ints) -> ints = run_one(load_v31(s), 31, 26, 0);
fn tv32(s:ints) -> ints = run_one(load_v32(s), 32, 38, 0);
fn tv33(s:ints) -> ints = run_one(load_v33(s), 33, 33, 0);
fn tv34(s:ints) -> ints = run_one(load_v34(s), 34, 33, 0);
fn tv35(s:ints) -> ints = run_one(load_v35(s), 35, 34, 0);
fn tv36(s:ints) -> ints = run_one(load_v36(s), 36, 26, 0);
fn tv37(s:ints) -> ints = run_one(load_v37(s), 37, 40, 0);
fn tv38(s:ints) -> ints = run_one(load_v38(s), 38, 27, 0);
fn tv39(s:ints) -> ints = run_one(load_v39(s), 39, 36, 0);
fn tv40(s:ints) -> ints = run_one(load_v40(s), 40, 36, 0);
fn tv41(s:ints) -> ints = run_one(load_v41(s), 41, 37, 0);
fn tv42(s:ints) -> ints = run_one(load_v42(s), 42, 38, 0);
fn tv43(s:ints) -> ints = run_one(load_v43(s), 43, 20, 0);
fn run_b0(s:ints) -> ints = tv10(tv9(tv8(tv7(tv6(tv5(tv4(tv3(tv2(tv1(tv0(s)))))))))));
fn run_b1(s:ints) -> ints = tv21(tv20(tv19(tv18(tv17(tv16(tv15(tv14(tv13(tv12(tv11(s)))))))))));
fn run_b2(s:ints) -> ints = tv32(tv31(tv30(tv29(tv28(tv27(tv26(tv25(tv24(tv23(tv22(s)))))))))));
fn run_b3(s:ints) -> ints = tv43(tv42(tv41(tv40(tv39(tv38(tv37(tv36(tv35(tv34(tv33(s)))))))))));

fn main(s:ints) -> ints =
  let s0 = wg(wg(wg(wg(wg(s, 0, 1381190742), 1, 0), 2, 0), 3, 0), 4, 44) in
  let s1 = run_b0(s0) in
  let s2 = run_b1(s1) in
  let s3 = run_b2(s2) in
  let s4 = run_b3(s3) in
  let ok = rg(s4, 1) in
  let err = rg(s4, 2) in
  wg(s4, 3, ((ok == 44) && (err == 0)) ? 1 : 0);
