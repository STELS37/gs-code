// Pure-GS zero-libc systemd.netdev(5) [NetDev]/[Tun] Kind=tun INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4B54554E ("KTUN"), pass_count, total_tests=59, ok_flag, err_flag]
//   16..74     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2080 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alnum(b:int) -> int =
  let c = ((b >= 65 && b <= 90) ? 1 : 0) + ((b >= 97 && b <= 122) ? 1 : 0) + ((b >= 48 && b <= 57) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_name_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 95 || b == 46 || b == 45) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_safe_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 6 && h == 14620635) ? 1 : ((l == 3 && h == 84461) ? 2 : 0));
fn lookup_nd_bit(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 1 : ((l == 4 && h == 2338740) ? 2 : ((l == 8 && h == 22257022) ? 4 : ((l == 11 && h == 30245172) ? 8 : 0))));
fn lookup_nd_typ(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 10 : ((l == 4 && h == 2338740) ? 11 : ((l == 8 && h == 22257022) ? 12 : ((l == 11 && h == 30245172) ? 13 : 0))));
fn lookup_tun_bit(h:int, l:int) -> int = ((l == 8 && h == 9978678) ? 1 : ((l == 10 && h == 11733598) ? 2 : ((l == 10 && h == 8759626) ? 4 : ((l == 10 && h == 10389178) ? 8 : ((l == 4 && h == 2645995) ? 16 : ((l == 5 && h == 1967789) ? 32 : ((l == 11 && h == 26920160) ? 64 : 0)))))));
fn lookup_tun_typ(h:int, l:int) -> int = ((l == 8 && h == 9978678) ? 20 : ((l == 10 && h == 11733598) ? 21 : ((l == 10 && h == 8759626) ? 22 : ((l == 10 && h == 10389178) ? 23 : ((l == 4 && h == 2645995) ? 24 : ((l == 5 && h == 1967789) ? 25 : ((l == 11 && h == 26920160) ? 26 : 0)))))));
fn is_tun_kind(h:int, l:int) -> int = (l == 3 && h == 115213) ? 1 : 0;
fn is_bool_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : 0))))));

fn check_value(s:ints, typ:int) -> int =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let sp = rd(s, 2072) in
  let bw = rd(s, 2078) in
  (vl <= 0) ? 0 :
  (typ == 10) ? ((bw == 0 && ifo == 1 && vl >= 1 && vl <= 15) ? 1 : 0) :
  (typ == 11) ? ((bw == 0) ? is_tun_kind(vh, vl) : 0) :
  (typ == 12) ? ((bw == 0 && vp == 0 && vd == vl && vd > 0 && vd <= 5 && vn >= 68 && vn <= 65535) ? 1 : 0) :
  (typ == 13) ? sp :
  (typ >= 20 && typ <= 23) ? ((bw == 0) ? is_bool_val(vh, vl) : 0) :
  (typ == 26) ? ((bw == 0) ? is_bool_val(vh, vl) : 0) :
  (typ == 24 || typ == 25) ? ((bw == 0 && ifo == 1 && vl >= 1 && vl <= 32) ? 1 : 0) : 0;

fn reset_val(s:ints) -> ints =
  let a = wr(wr(wr(wr(s, 2062, 0), 2063, 0), 2064, 0), 2065, 0) in
  let b = wr(wr(wr(a, 2068, 0), 2069, 1), 2072, 1) in
  wr(wr(b, 2077, 0), 2078, 0);

fn push_val_byte(s:ints, b:int) -> ints =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let sp = rd(s, 2072) in
  let wsp = rd(s, 2077) in
  let bw = rd(s, 2078) in
  let d = is_digit(b) in
  let nvp = (vp == 0 && d == 1) ? 0 : 1 in
  let nvd = (vp == 0 && d == 1) ? (vd + 1) : vd in
  let nvn = (vp == 0 && d == 1 && vn < 99999999) ? (vn * 10 + (b - 48)) : vn in
  let nifo = (ifo == 1 && is_name_ch(b) == 1) ? 1 : 0 in
  let nsp = (sp == 1 && is_safe_print(b) == 1) ? 1 : 0 in
  let nbw = (wsp == 1) ? 1 : bw in
  let a1 = wr(wr(wr(wr(s, 2062, hstep(vh, b)), 2063, vl + 1), 2064, nvd), 2065, nvn) in
  let a2 = wr(wr(wr(a1, 2068, nvp), 2069, nifo), 2072, nsp) in
  wr(wr(a2, 2077, 0), 2078, nbw);

fn finish_kv(s:ints) -> ints =
  let csec = rd(s, 2054) in
  let kh = rd(s, 2055) in
  let kl = rd(s, 2056) in
  let vl = rd(s, 2063) in
  (kl <= 0) ? wr(s, 2051, 9) :
  (vl <= 0) ? wr(s, 2051, 10) :
  let kbit = (csec == 1) ? lookup_nd_bit(kh, kl) : lookup_tun_bit(kh, kl) in
  (kbit == 0) ? wr(s, 2051, 7) :
  let kslot = (csec == 1) ? 2058 : 2059 in
  let kmask = rd(s, kslot) in
  ((kmask & kbit) != 0) ? wr(s, 2051, 8) :
  let ktyp = (csec == 1) ? lookup_nd_typ(kh, kl) : lookup_tun_typ(kh, kl) in
  (check_value(s, ktyp) == 0) ? wr(s, 2051, 11) :
  let kvc = rd(s, 2061) in
  let nkvc = (csec == 1) ? (kvc + 1) : kvc in
  wr(wr(wr(s, kslot, kmask | kbit), 2061, nkvc), 2053, 0);

fn step_byte(s:ints, i:int, len:int) -> ints =
  let err = rd(s, 2051) in
  (i > len || err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let cr_seen = rd(s, 2057) in
  (cr_seen == 1 && (b != 10 || i == len)) ? wr(s, 2051, 3) :
  (i < len && is_ctrl_bad(b) == 1) ? wr(s, 2051, 3) :
  (b == 13) ? wr(s, 2057, 1) :
  let s0 = (cr_seen == 1) ? wr(s, 2057, 0) : s in
  let st = rd(s0, 2053) in
  let csec = rd(s0, 2054) in
  let seen = rd(s0, 2052) in
  let kh = rd(s0, 2055) in
  let kl = rd(s0, 2056) in
  let ws = is_ws(b) in
  let eol = (b == 10) ? 1 : 0 in
  (st == 0) ?
    ((ws == 1 || eol == 1) ? s0 :
     (b == 35 || b == 59) ? wr(s0, 2053, 1) :
     (b == 91) ? wr(wr(wr(s0, 2053, 2), 2055, 0), 2056, 0) :
     (csec == 0) ? wr(s0, 2051, 5) :
     (b == 61) ? wr(s0, 2051, 9) :
     wr(wr(wr(s0, 2053, 4), 2055, hstep(0, b)), 2056, 1)) :
  (st == 1) ? ((eol == 1) ? wr(s0, 2053, 0) : s0) :
  (st == 2) ?
    ((eol == 1) ? wr(s0, 2051, 5) :
     (b == 93) ?
       let sid = lookup_sec(kh, kl) in
       (sid == 0) ? wr(s0, 2051, 5) :
       let sbit = (sid == 1) ? 1 : 2 in
       ((seen & sbit) != 0) ? wr(s0, 2051, 6) :
       wr(wr(wr(s0, 2052, seen | sbit), 2054, sid), 2053, 3) :
     (ws == 1) ? wr(s0, 2051, 5) :
     wr(wr(s0, 2055, hstep(kh, b)), 2056, kl + 1)) :
  (st == 3) ?
    ((eol == 1) ? wr(s0, 2053, 0) :
     (ws == 1) ? s0 :
     (b == 35 || b == 59) ? wr(s0, 2053, 1) :
     wr(s0, 2051, 5)) :
  (st == 4) ?
    ((eol == 1) ? wr(s0, 2051, 9) :
     (b == 61) ? wr(reset_val(s0), 2053, 6) :
     (ws == 1) ? wr(s0, 2053, 5) :
     wr(wr(s0, 2055, hstep(kh, b)), 2056, kl + 1)) :
  (st == 5) ?
    ((eol == 1) ? wr(s0, 2051, 9) :
     (ws == 1) ? s0 :
     (b == 61) ? wr(reset_val(s0), 2053, 6) :
     wr(s0, 2051, 9)) :
  (st == 6) ?
    ((eol == 1) ? wr(s0, 2051, 10) :
     (ws == 1) ? s0 :
     push_val_byte(wr(s0, 2053, 7), b)) :
  ((eol == 1) ? finish_kv(s0) :
   (ws == 1) ? wr(s0, 2077, 1) :
   push_val_byte(s0, b));

fn reset_state(s:ints) -> ints =
  let a = wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0) in
  let b = wr(wr(wr(wr(wr(a, 2056, 0), 2057, 0), 2058, 0), 2059, 0), 2061, 0) in
  reset_val(b);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  let seen = rd(r1, 2052) in
  let ndm = rd(r1, 2058) in
  let kvc = rd(r1, 2061) in
  (((seen & 1) == 0) || kvc <= 0 || ((ndm & 3) != 3)) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2073) in
  let t = rd(v, 2074) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2073, np), 2074, t + 1);

fn fill_step(s:ints, k:int, n:int) -> ints =
  (k >= n) ? s :
  let base = rd(s, 2079) in
  let bv = rd(s, 2080) in
  wr(s, 1024 + base + k, bv);

fn fill_rep(s:ints, base:int, bv:int, n:int) -> ints =
  let s0 = wr(wr(s, 2079, base), 2080, bv) in
  iterate(fill_step, 40, s0, n);

fn tc_0(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let bfin = wr(b27, 2048, 28) in
  run_case(bfin, 0, 0);
fn tc_1(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let bfin = wr(b26, 2048, 27) in
  run_case(bfin, 1, 0);
fn tc_2(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 75) in
  let b10 = wr(b9, 1034, 105) in
  let b11 = wr(b10, 1035, 110) in
  let b12 = wr(b11, 1036, 100) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 10) in
  let b18 = wr(b17, 1042, 78) in
  let b19 = wr(b18, 1043, 97) in
  let b20 = wr(b19, 1044, 109) in
  let b21 = wr(b20, 1045, 101) in
  let b22 = wr(b21, 1046, 61) in
  let b23 = wr(b22, 1047, 116) in
  let b24 = wr(b23, 1048, 117) in
  let b25 = wr(b24, 1049, 110) in
  let b26 = wr(b25, 1050, 49) in
  let b27 = wr(b26, 1051, 10) in
  let bfin = wr(b27, 2048, 28) in
  run_case(bfin, 2, 0);
fn tc_3(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 77) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 85) in
  let b31 = wr(b30, 1055, 66) in
  let b32 = wr(b31, 1056, 121) in
  let b33 = wr(b32, 1057, 116) in
  let b34 = wr(b33, 1058, 101) in
  let b35 = wr(b34, 1059, 115) in
  let b36 = wr(b35, 1060, 61) in
  let b37 = wr(b36, 1061, 54) in
  let b38 = wr(b37, 1062, 56) in
  let b39 = wr(b38, 1063, 10) in
  let bfin = wr(b39, 2048, 40) in
  run_case(bfin, 3, 0);
fn tc_4(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 77), 1053, 84), 1054, 85), 1055, 66) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 121), 1057, 116), 1058, 101), 1059, 115), 1060, 61), 1061, 49), 1062, 53), 1063, 48), 1064, 48), 1065, 10) in
  let bfin = wr(c2, 2048, 42) in
  run_case(bfin, 4, 0);
fn tc_5(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 77), 1053, 84), 1054, 85), 1055, 66) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 121), 1057, 116), 1058, 101), 1059, 115), 1060, 61), 1061, 57), 1062, 48), 1063, 48), 1064, 48), 1065, 10) in
  let bfin = wr(c2, 2048, 42) in
  run_case(bfin, 5, 0);
fn tc_6(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 77), 1053, 84), 1054, 85), 1055, 66) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 121), 1057, 116), 1058, 101), 1059, 115), 1060, 61), 1061, 54), 1062, 53), 1063, 53), 1064, 51), 1065, 53), 1066, 10) in
  let bfin = wr(c2, 2048, 43) in
  run_case(bfin, 6, 0);
fn tc_7(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 68), 1053, 101), 1054, 115), 1055, 99) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 114), 1057, 105), 1058, 112), 1059, 116), 1060, 105), 1061, 111), 1062, 110), 1063, 61), 1064, 80), 1065, 114), 1066, 105), 1067, 109), 1068, 97), 1069, 114), 1070, 121), 1071, 32) in
  let c3 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c2, 1072, 86), 1073, 80), 1074, 78), 1075, 32), 1076, 116), 1077, 117), 1078, 110), 1079, 110), 1080, 101), 1081, 108), 1082, 10) in
  let bfin = wr(c3, 2048, 59) in
  run_case(bfin, 7, 0);
fn tc_8(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 49) in
  let b19 = wr(b18, 1043, 50) in
  let b20 = wr(b19, 1044, 51) in
  let b21 = wr(b20, 1045, 52) in
  let b22 = wr(b21, 1046, 53) in
  let b23 = wr(b22, 1047, 54) in
  let b24 = wr(b23, 1048, 55) in
  let b25 = wr(b24, 1049, 56) in
  let b26 = wr(b25, 1050, 57) in
  let b27 = wr(b26, 1051, 97) in
  let b28 = wr(b27, 1052, 98) in
  let b29 = wr(b28, 1053, 10) in
  let b30 = wr(b29, 1054, 75) in
  let b31 = wr(b30, 1055, 105) in
  let b32 = wr(b31, 1056, 110) in
  let b33 = wr(b32, 1057, 100) in
  let b34 = wr(b33, 1058, 61) in
  let b35 = wr(b34, 1059, 116) in
  let b36 = wr(b35, 1060, 117) in
  let b37 = wr(b36, 1061, 110) in
  let b38 = wr(b37, 1062, 10) in
  let bfin = wr(b38, 2048, 39) in
  run_case(bfin, 8, 0);
fn tc_9(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 95) in
  let b18 = wr(b17, 1042, 97) in
  let b19 = wr(b18, 1043, 45) in
  let b20 = wr(b19, 1044, 98) in
  let b21 = wr(b20, 1045, 46) in
  let b22 = wr(b21, 1046, 49) in
  let b23 = wr(b22, 1047, 10) in
  let b24 = wr(b23, 1048, 75) in
  let b25 = wr(b24, 1049, 105) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 100) in
  let b28 = wr(b27, 1052, 61) in
  let b29 = wr(b28, 1053, 116) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 10) in
  let bfin = wr(b32, 2048, 33) in
  run_case(bfin, 9, 0);
fn tc_10(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 13) in
  let b9 = wr(b8, 1033, 10) in
  let b10 = wr(b9, 1034, 78) in
  let b11 = wr(b10, 1035, 97) in
  let b12 = wr(b11, 1036, 109) in
  let b13 = wr(b12, 1037, 101) in
  let b14 = wr(b13, 1038, 61) in
  let b15 = wr(b14, 1039, 116) in
  let b16 = wr(b15, 1040, 117) in
  let b17 = wr(b16, 1041, 110) in
  let b18 = wr(b17, 1042, 48) in
  let b19 = wr(b18, 1043, 13) in
  let b20 = wr(b19, 1044, 10) in
  let b21 = wr(b20, 1045, 75) in
  let b22 = wr(b21, 1046, 105) in
  let b23 = wr(b22, 1047, 110) in
  let b24 = wr(b23, 1048, 100) in
  let b25 = wr(b24, 1049, 61) in
  let b26 = wr(b25, 1050, 116) in
  let b27 = wr(b26, 1051, 117) in
  let b28 = wr(b27, 1052, 110) in
  let b29 = wr(b28, 1053, 13) in
  let b30 = wr(b29, 1054, 10) in
  let bfin = wr(b30, 2048, 31) in
  run_case(bfin, 10, 0);
fn tc_11(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 116), 1027, 111), 1028, 112), 1029, 10), 1030, 59), 1031, 32), 1032, 115), 1033, 101), 1034, 109), 1035, 105), 1036, 10), 1037, 91), 1038, 78), 1039, 101) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 116), 1041, 68), 1042, 101), 1043, 118), 1044, 93), 1045, 10), 1046, 35), 1047, 32), 1048, 105), 1049, 110), 1050, 110), 1051, 101), 1052, 114), 1053, 10), 1054, 78), 1055, 97) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 109), 1057, 101), 1058, 61), 1059, 116), 1060, 117), 1061, 110), 1062, 48), 1063, 10), 1064, 59), 1065, 32), 1066, 107), 1067, 10), 1068, 75), 1069, 105), 1070, 110), 1071, 100) in
  let c3 = wr(wr(wr(wr(wr(c2, 1072, 61), 1073, 116), 1074, 117), 1075, 110), 1076, 10) in
  let bfin = wr(c3, 2048, 53) in
  run_case(bfin, 11, 0);
fn tc_12(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 32), 1034, 32), 1035, 78), 1036, 97), 1037, 109), 1038, 101), 1039, 32) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 9), 1041, 32), 1042, 61), 1043, 32), 1044, 9), 1045, 32), 1046, 116), 1047, 117), 1048, 110), 1049, 48), 1050, 32), 1051, 32), 1052, 10), 1053, 9), 1054, 75), 1055, 105) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 110), 1057, 100), 1058, 32), 1059, 61), 1060, 32), 1061, 116), 1062, 117), 1063, 110), 1064, 10) in
  let bfin = wr(c2, 2048, 41) in
  run_case(bfin, 12, 0);
fn tc_13(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 79), 1059, 110), 1060, 101), 1061, 81), 1062, 117), 1063, 101), 1064, 117), 1065, 101), 1066, 61), 1067, 121), 1068, 101), 1069, 115), 1070, 10), 1071, 77) in
  let c3 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c2, 1072, 117), 1073, 108), 1074, 116), 1075, 105), 1076, 81), 1077, 117), 1078, 101), 1079, 117), 1080, 101), 1081, 61), 1082, 116), 1083, 114), 1084, 117), 1085, 101), 1086, 10), 1087, 80) in
  let c4 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c3, 1088, 97), 1089, 99), 1090, 107), 1091, 101), 1092, 116), 1093, 73), 1094, 110), 1095, 102), 1096, 111), 1097, 61), 1098, 49), 1099, 10), 1100, 86), 1101, 78), 1102, 101), 1103, 116) in
  let c5 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c4, 1104, 72), 1105, 101), 1106, 97), 1107, 100), 1108, 101), 1109, 114), 1110, 61), 1111, 110), 1112, 111), 1113, 10), 1114, 75), 1115, 101), 1116, 101), 1117, 112), 1118, 67), 1119, 97) in
  let c6 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c5, 1120, 114), 1121, 114), 1122, 105), 1123, 101), 1124, 114), 1125, 61), 1126, 102), 1127, 97), 1128, 108), 1129, 115), 1130, 101), 1131, 10) in
  let bfin = wr(c6, 2048, 108) in
  run_case(bfin, 13, 0);
fn tc_14(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 79), 1059, 110), 1060, 101), 1061, 81), 1062, 117), 1063, 101), 1064, 117), 1065, 101), 1066, 61), 1067, 48), 1068, 10) in
  let bfin = wr(c2, 2048, 45) in
  run_case(bfin, 14, 0);
fn tc_15(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 85), 1059, 115), 1060, 101), 1061, 114), 1062, 61), 1063, 115), 1064, 121), 1065, 115), 1066, 116), 1067, 101), 1068, 109), 1069, 100), 1070, 45), 1071, 110) in
  let c3 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c2, 1072, 101), 1073, 116), 1074, 119), 1075, 111), 1076, 114), 1077, 107), 1078, 10), 1079, 71), 1080, 114), 1081, 111), 1082, 117), 1083, 112), 1084, 61), 1085, 110), 1086, 101), 1087, 116) in
  let c4 = wr(wr(wr(wr(wr(wr(wr(wr(wr(c3, 1088, 95), 1089, 97), 1090, 100), 1091, 109), 1092, 105), 1093, 110), 1094, 46), 1095, 48), 1096, 10) in
  let bfin = wr(c4, 2048, 73) in
  run_case(bfin, 15, 0);
fn tc_16(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 117), 1027, 110), 1028, 93), 1029, 10), 1030, 77), 1031, 117), 1032, 108), 1033, 116), 1034, 105), 1035, 81), 1036, 117), 1037, 101), 1038, 117), 1039, 101) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 61), 1041, 121), 1042, 101), 1043, 115), 1044, 10), 1045, 91), 1046, 78), 1047, 101), 1048, 116), 1049, 68), 1050, 101), 1051, 118), 1052, 93), 1053, 10), 1054, 78), 1055, 97) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 109), 1057, 101), 1058, 61), 1059, 116), 1060, 117), 1061, 110), 1062, 48), 1063, 10), 1064, 75), 1065, 105), 1066, 110), 1067, 100), 1068, 61), 1069, 116), 1070, 117), 1071, 110) in
  let c3 = wr(c2, 1072, 10) in
  let bfin = wr(c3, 2048, 49) in
  run_case(bfin, 16, 0);
fn tc_17(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 93) in
  let b33 = wr(b32, 1057, 10) in
  let bfin = wr(b33, 2048, 34) in
  run_case(bfin, 17, 0);
fn tc_18(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 93) in
  let b33 = wr(b32, 1057, 10) in
  let b34 = wr(b33, 1058, 85) in
  let b35 = wr(b34, 1059, 115) in
  let b36 = wr(b35, 1060, 101) in
  let b37 = wr(b36, 1061, 114) in
  let b38 = wr(b37, 1062, 61) in
  let r0 = fill_rep(b38, 39, 117, 32) in
  let r1 = wr(r0, 1095, 10) in
  let bfin = wr(r1, 2048, 72) in
  run_case(bfin, 18, 0);
fn tc_19(s:ints) -> ints =
  let bfin = wr(s, 2048, 0) in
  run_case(bfin, 19, 1);
fn tc_20(s:ints) -> ints =
  let b0 = wr(s, 1024, 35) in
  let b1 = wr(b0, 1025, 32) in
  let b2 = wr(b1, 1026, 111) in
  let b3 = wr(b2, 1027, 110) in
  let b4 = wr(b3, 1028, 108) in
  let b5 = wr(b4, 1029, 121) in
  let b6 = wr(b5, 1030, 32) in
  let b7 = wr(b6, 1031, 99) in
  let b8 = wr(b7, 1032, 111) in
  let b9 = wr(b8, 1033, 109) in
  let b10 = wr(b9, 1034, 109) in
  let b11 = wr(b10, 1035, 101) in
  let b12 = wr(b11, 1036, 110) in
  let b13 = wr(b12, 1037, 116) in
  let b14 = wr(b13, 1038, 10) in
  let b15 = wr(b14, 1039, 59) in
  let b16 = wr(b15, 1040, 32) in
  let b17 = wr(b16, 1041, 97) in
  let b18 = wr(b17, 1042, 110) in
  let b19 = wr(b18, 1043, 100) in
  let b20 = wr(b19, 1044, 32) in
  let b21 = wr(b20, 1045, 115) in
  let b22 = wr(b21, 1046, 101) in
  let b23 = wr(b22, 1047, 109) in
  let b24 = wr(b23, 1048, 105) in
  let b25 = wr(b24, 1049, 10) in
  let bfin = wr(b25, 2048, 26) in
  run_case(bfin, 20, 4);
fn tc_21(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 68) in
  let b29 = wr(b28, 1053, 101) in
  let b30 = wr(b29, 1054, 115) in
  let b31 = wr(b30, 1055, 99) in
  let b32 = wr(b31, 1056, 114) in
  let b33 = wr(b32, 1057, 105) in
  let b34 = wr(b33, 1058, 112) in
  let b35 = wr(b34, 1059, 116) in
  let b36 = wr(b35, 1060, 105) in
  let b37 = wr(b36, 1061, 111) in
  let b38 = wr(b37, 1062, 110) in
  let b39 = wr(b38, 1063, 61) in
  let bfin = wr(b39, 2048, 281) in
  run_case(bfin, 21, 2);
fn tc_22(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 1) in
  let b18 = wr(b17, 1042, 48) in
  let b19 = wr(b18, 1043, 10) in
  let b20 = wr(b19, 1044, 75) in
  let b21 = wr(b20, 1045, 105) in
  let b22 = wr(b21, 1046, 110) in
  let b23 = wr(b22, 1047, 100) in
  let b24 = wr(b23, 1048, 61) in
  let b25 = wr(b24, 1049, 116) in
  let b26 = wr(b25, 1050, 117) in
  let b27 = wr(b26, 1051, 110) in
  let b28 = wr(b27, 1052, 10) in
  let bfin = wr(b28, 2048, 29) in
  run_case(bfin, 22, 3);
fn tc_23(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 127) in
  let b28 = wr(b27, 1052, 10) in
  let bfin = wr(b28, 2048, 29) in
  run_case(bfin, 23, 3);
fn tc_24(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 13) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let bfin = wr(b27, 2048, 28) in
  run_case(bfin, 24, 3);
fn tc_25(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 13) in
  let bfin = wr(b27, 2048, 28) in
  run_case(bfin, 25, 3);
fn tc_26(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 84) in
  let b2 = wr(b1, 1026, 117) in
  let b3 = wr(b2, 1027, 110) in
  let b4 = wr(b3, 1028, 93) in
  let b5 = wr(b4, 1029, 10) in
  let b6 = wr(b5, 1030, 79) in
  let b7 = wr(b6, 1031, 110) in
  let b8 = wr(b7, 1032, 101) in
  let b9 = wr(b8, 1033, 81) in
  let b10 = wr(b9, 1034, 117) in
  let b11 = wr(b10, 1035, 101) in
  let b12 = wr(b11, 1036, 117) in
  let b13 = wr(b12, 1037, 101) in
  let b14 = wr(b13, 1038, 61) in
  let b15 = wr(b14, 1039, 121) in
  let b16 = wr(b15, 1040, 101) in
  let b17 = wr(b16, 1041, 115) in
  let b18 = wr(b17, 1042, 10) in
  let bfin = wr(b18, 2048, 19) in
  run_case(bfin, 26, 4);
fn tc_27(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 75) in
  let b10 = wr(b9, 1034, 105) in
  let b11 = wr(b10, 1035, 110) in
  let b12 = wr(b11, 1036, 100) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 10) in
  let bfin = wr(b17, 2048, 18) in
  run_case(bfin, 27, 4);
fn tc_28(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let bfin = wr(b18, 2048, 19) in
  run_case(bfin, 28, 4);
fn tc_29(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let bfin = wr(b8, 2048, 9) in
  run_case(bfin, 29, 4);
fn tc_30(s:ints) -> ints =
  let b0 = wr(s, 1024, 78) in
  let b1 = wr(b0, 1025, 97) in
  let b2 = wr(b1, 1026, 109) in
  let b3 = wr(b2, 1027, 101) in
  let b4 = wr(b3, 1028, 61) in
  let b5 = wr(b4, 1029, 116) in
  let b6 = wr(b5, 1030, 117) in
  let b7 = wr(b6, 1031, 110) in
  let b8 = wr(b7, 1032, 48) in
  let b9 = wr(b8, 1033, 10) in
  let b10 = wr(b9, 1034, 91) in
  let b11 = wr(b10, 1035, 78) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 116) in
  let b14 = wr(b13, 1038, 68) in
  let b15 = wr(b14, 1039, 101) in
  let b16 = wr(b15, 1040, 118) in
  let b17 = wr(b16, 1041, 93) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let bfin = wr(b27, 2048, 28) in
  run_case(bfin, 30, 5);
fn tc_31(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 10) in
  let b8 = wr(b7, 1032, 78) in
  let b9 = wr(b8, 1033, 97) in
  let b10 = wr(b9, 1034, 109) in
  let b11 = wr(b10, 1035, 101) in
  let b12 = wr(b11, 1036, 61) in
  let b13 = wr(b12, 1037, 116) in
  let b14 = wr(b13, 1038, 117) in
  let b15 = wr(b14, 1039, 110) in
  let b16 = wr(b15, 1040, 48) in
  let b17 = wr(b16, 1041, 10) in
  let b18 = wr(b17, 1042, 75) in
  let b19 = wr(b18, 1043, 105) in
  let b20 = wr(b19, 1044, 110) in
  let b21 = wr(b20, 1045, 100) in
  let b22 = wr(b21, 1046, 61) in
  let b23 = wr(b22, 1047, 116) in
  let b24 = wr(b23, 1048, 117) in
  let b25 = wr(b24, 1049, 110) in
  let b26 = wr(b25, 1050, 10) in
  let bfin = wr(b26, 2048, 27) in
  run_case(bfin, 31, 5);
fn tc_32(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 97) in
  let b31 = wr(b30, 1055, 112) in
  let b32 = wr(b31, 1056, 93) in
  let b33 = wr(b32, 1057, 10) in
  let bfin = wr(b33, 2048, 34) in
  run_case(bfin, 32, 5);
fn tc_33(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 66) in
  let b2 = wr(b1, 1026, 114) in
  let b3 = wr(b2, 1027, 105) in
  let b4 = wr(b3, 1028, 100) in
  let b5 = wr(b4, 1029, 103) in
  let b6 = wr(b5, 1030, 101) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let bfin = wr(b18, 2048, 19) in
  run_case(bfin, 33, 5);
fn tc_34(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 78) in
  let b30 = wr(b29, 1054, 101) in
  let b31 = wr(b30, 1055, 116) in
  let b32 = wr(b31, 1056, 68) in
  let b33 = wr(b32, 1057, 101) in
  let b34 = wr(b33, 1058, 118) in
  let b35 = wr(b34, 1059, 93) in
  let b36 = wr(b35, 1060, 10) in
  let bfin = wr(b36, 2048, 37) in
  run_case(bfin, 34, 6);
fn tc_35(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 93) in
  let b33 = wr(b32, 1057, 10) in
  let b34 = wr(b33, 1058, 91) in
  let b35 = wr(b34, 1059, 84) in
  let b36 = wr(b35, 1060, 117) in
  let b37 = wr(b36, 1061, 110) in
  let b38 = wr(b37, 1062, 93) in
  let b39 = wr(b38, 1063, 10) in
  let bfin = wr(b39, 2048, 40) in
  run_case(bfin, 35, 6);
fn tc_36(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 70) in
  let b29 = wr(b28, 1053, 111) in
  let b30 = wr(b29, 1054, 111) in
  let b31 = wr(b30, 1055, 61) in
  let b32 = wr(b31, 1056, 98) in
  let b33 = wr(b32, 1057, 97) in
  let b34 = wr(b33, 1058, 114) in
  let b35 = wr(b34, 1059, 10) in
  let bfin = wr(b35, 2048, 36) in
  run_case(bfin, 36, 7);
fn tc_37(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 70), 1059, 111), 1060, 111), 1061, 61), 1062, 98), 1063, 97), 1064, 114), 1065, 10) in
  let bfin = wr(c2, 2048, 42) in
  run_case(bfin, 37, 7);
fn tc_38(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 79), 1053, 110), 1054, 101), 1055, 81) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 117), 1057, 101), 1058, 117), 1059, 101), 1060, 61), 1061, 121), 1062, 101), 1063, 115), 1064, 10) in
  let bfin = wr(c2, 2048, 41) in
  run_case(bfin, 38, 7);
fn tc_39(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 77), 1059, 84), 1060, 85), 1061, 66), 1062, 121), 1063, 116), 1064, 101), 1065, 115), 1066, 61), 1067, 49), 1068, 53), 1069, 48), 1070, 48), 1071, 10) in
  let bfin = wr(c2, 2048, 48) in
  run_case(bfin, 39, 7);
fn tc_40(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 78) in
  let b20 = wr(b19, 1044, 97) in
  let b21 = wr(b20, 1045, 109) in
  let b22 = wr(b21, 1046, 101) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 49) in
  let b28 = wr(b27, 1052, 10) in
  let b29 = wr(b28, 1053, 75) in
  let b30 = wr(b29, 1054, 105) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 100) in
  let b33 = wr(b32, 1057, 61) in
  let b34 = wr(b33, 1058, 116) in
  let b35 = wr(b34, 1059, 117) in
  let b36 = wr(b35, 1060, 110) in
  let b37 = wr(b36, 1061, 10) in
  let bfin = wr(b37, 2048, 38) in
  run_case(bfin, 40, 8);
fn tc_41(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 75) in
  let b29 = wr(b28, 1053, 105) in
  let b30 = wr(b29, 1054, 110) in
  let b31 = wr(b30, 1055, 100) in
  let b32 = wr(b31, 1056, 61) in
  let b33 = wr(b32, 1057, 116) in
  let b34 = wr(b33, 1058, 117) in
  let b35 = wr(b34, 1059, 110) in
  let b36 = wr(b35, 1060, 10) in
  let bfin = wr(b36, 2048, 37) in
  run_case(bfin, 41, 8);
fn tc_42(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 79), 1059, 110), 1060, 101), 1061, 81), 1062, 117), 1063, 101), 1064, 117), 1065, 101), 1066, 61), 1067, 121), 1068, 101), 1069, 115), 1070, 10), 1071, 79) in
  let c3 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c2, 1072, 110), 1073, 101), 1074, 81), 1075, 117), 1076, 101), 1077, 117), 1078, 101), 1079, 61), 1080, 110), 1081, 111), 1082, 10) in
  let bfin = wr(c3, 2048, 59) in
  run_case(bfin, 42, 8);
fn tc_43(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 85), 1059, 115), 1060, 101), 1061, 114), 1062, 61), 1063, 97), 1064, 10), 1065, 85), 1066, 115), 1067, 101), 1068, 114), 1069, 61), 1070, 98), 1071, 10) in
  let bfin = wr(c2, 2048, 48) in
  run_case(bfin, 43, 8);
fn tc_44(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 10) in
  let bfin = wr(b23, 2048, 24) in
  run_case(bfin, 44, 9);
fn tc_45(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 61) in
  let b10 = wr(b9, 1034, 116) in
  let b11 = wr(b10, 1035, 117) in
  let b12 = wr(b11, 1036, 110) in
  let b13 = wr(b12, 1037, 10) in
  let b14 = wr(b13, 1038, 78) in
  let b15 = wr(b14, 1039, 97) in
  let b16 = wr(b15, 1040, 109) in
  let b17 = wr(b16, 1041, 101) in
  let b18 = wr(b17, 1042, 61) in
  let b19 = wr(b18, 1043, 116) in
  let b20 = wr(b19, 1044, 117) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 48) in
  let b23 = wr(b22, 1047, 10) in
  let b24 = wr(b23, 1048, 75) in
  let b25 = wr(b24, 1049, 105) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 100) in
  let b28 = wr(b27, 1052, 61) in
  let b29 = wr(b28, 1053, 116) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 10) in
  let bfin = wr(b32, 2048, 33) in
  run_case(bfin, 45, 9);
fn tc_46(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 10) in
  let b15 = wr(b14, 1039, 75) in
  let b16 = wr(b15, 1040, 105) in
  let b17 = wr(b16, 1041, 110) in
  let b18 = wr(b17, 1042, 100) in
  let b19 = wr(b18, 1043, 61) in
  let b20 = wr(b19, 1044, 116) in
  let b21 = wr(b20, 1045, 117) in
  let b22 = wr(b21, 1046, 110) in
  let b23 = wr(b22, 1047, 10) in
  let bfin = wr(b23, 2048, 24) in
  run_case(bfin, 46, 10);
fn tc_47(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 93) in
  let b33 = wr(b32, 1057, 10) in
  let b34 = wr(b33, 1058, 85) in
  let b35 = wr(b34, 1059, 115) in
  let b36 = wr(b35, 1060, 101) in
  let b37 = wr(b36, 1061, 114) in
  let b38 = wr(b37, 1062, 61) in
  let b39 = wr(b38, 1063, 10) in
  let bfin = wr(b39, 2048, 40) in
  run_case(bfin, 47, 10);
fn tc_48(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 97) in
  let b26 = wr(b25, 1050, 112) in
  let b27 = wr(b26, 1051, 10) in
  let bfin = wr(b27, 2048, 28) in
  run_case(bfin, 48, 11);
fn tc_49(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 77) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 85) in
  let b31 = wr(b30, 1055, 66) in
  let b32 = wr(b31, 1056, 121) in
  let b33 = wr(b32, 1057, 116) in
  let b34 = wr(b33, 1058, 101) in
  let b35 = wr(b34, 1059, 115) in
  let b36 = wr(b35, 1060, 61) in
  let b37 = wr(b36, 1061, 54) in
  let b38 = wr(b37, 1062, 55) in
  let b39 = wr(b38, 1063, 10) in
  let bfin = wr(b39, 2048, 40) in
  run_case(bfin, 49, 11);
fn tc_50(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 77), 1053, 84), 1054, 85), 1055, 66) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 121), 1057, 116), 1058, 101), 1059, 115), 1060, 61), 1061, 54), 1062, 53), 1063, 53), 1064, 51), 1065, 54), 1066, 10) in
  let bfin = wr(c2, 2048, 43) in
  run_case(bfin, 50, 11);
fn tc_51(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 77), 1053, 84), 1054, 85), 1055, 66) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 121), 1057, 116), 1058, 101), 1059, 115), 1060, 61), 1061, 49), 1062, 53), 1063, 97), 1064, 48), 1065, 10) in
  let bfin = wr(c2, 2048, 42) in
  run_case(bfin, 51, 11);
fn tc_52(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 79), 1059, 110), 1060, 101), 1061, 81), 1062, 117), 1063, 101), 1064, 117), 1065, 101), 1066, 61), 1067, 109), 1068, 97), 1069, 121), 1070, 98), 1071, 101) in
  let c3 = wr(c2, 1072, 10) in
  let bfin = wr(c3, 2048, 49) in
  run_case(bfin, 52, 11);
fn tc_53(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 49) in
  let b19 = wr(b18, 1043, 50) in
  let b20 = wr(b19, 1044, 51) in
  let b21 = wr(b20, 1045, 52) in
  let b22 = wr(b21, 1046, 53) in
  let b23 = wr(b22, 1047, 54) in
  let b24 = wr(b23, 1048, 55) in
  let b25 = wr(b24, 1049, 56) in
  let b26 = wr(b25, 1050, 57) in
  let b27 = wr(b26, 1051, 97) in
  let b28 = wr(b27, 1052, 98) in
  let b29 = wr(b28, 1053, 99) in
  let b30 = wr(b29, 1054, 10) in
  let b31 = wr(b30, 1055, 75) in
  let b32 = wr(b31, 1056, 105) in
  let b33 = wr(b32, 1057, 110) in
  let b34 = wr(b33, 1058, 100) in
  let b35 = wr(b34, 1059, 61) in
  let b36 = wr(b35, 1060, 116) in
  let b37 = wr(b36, 1061, 117) in
  let b38 = wr(b37, 1062, 110) in
  let b39 = wr(b38, 1063, 10) in
  let bfin = wr(b39, 2048, 40) in
  run_case(bfin, 53, 11);
fn tc_54(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 32) in
  let b18 = wr(b17, 1042, 48) in
  let b19 = wr(b18, 1043, 10) in
  let b20 = wr(b19, 1044, 75) in
  let b21 = wr(b20, 1045, 105) in
  let b22 = wr(b21, 1046, 110) in
  let b23 = wr(b22, 1047, 100) in
  let b24 = wr(b23, 1048, 61) in
  let b25 = wr(b24, 1049, 116) in
  let b26 = wr(b25, 1050, 117) in
  let b27 = wr(b26, 1051, 110) in
  let b28 = wr(b27, 1052, 10) in
  let bfin = wr(b28, 2048, 29) in
  run_case(bfin, 54, 11);
fn tc_55(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 47) in
  let b18 = wr(b17, 1042, 48) in
  let b19 = wr(b18, 1043, 10) in
  let b20 = wr(b19, 1044, 75) in
  let b21 = wr(b20, 1045, 105) in
  let b22 = wr(b21, 1046, 110) in
  let b23 = wr(b22, 1047, 100) in
  let b24 = wr(b23, 1048, 61) in
  let b25 = wr(b24, 1049, 116) in
  let b26 = wr(b25, 1050, 117) in
  let b27 = wr(b26, 1051, 110) in
  let b28 = wr(b27, 1052, 10) in
  let bfin = wr(b28, 2048, 29) in
  run_case(bfin, 55, 11);
fn tc_56(s:ints) -> ints =
  let b0 = wr(s, 1024, 91) in
  let b1 = wr(b0, 1025, 78) in
  let b2 = wr(b1, 1026, 101) in
  let b3 = wr(b2, 1027, 116) in
  let b4 = wr(b3, 1028, 68) in
  let b5 = wr(b4, 1029, 101) in
  let b6 = wr(b5, 1030, 118) in
  let b7 = wr(b6, 1031, 93) in
  let b8 = wr(b7, 1032, 10) in
  let b9 = wr(b8, 1033, 78) in
  let b10 = wr(b9, 1034, 97) in
  let b11 = wr(b10, 1035, 109) in
  let b12 = wr(b11, 1036, 101) in
  let b13 = wr(b12, 1037, 61) in
  let b14 = wr(b13, 1038, 116) in
  let b15 = wr(b14, 1039, 117) in
  let b16 = wr(b15, 1040, 110) in
  let b17 = wr(b16, 1041, 48) in
  let b18 = wr(b17, 1042, 10) in
  let b19 = wr(b18, 1043, 75) in
  let b20 = wr(b19, 1044, 105) in
  let b21 = wr(b20, 1045, 110) in
  let b22 = wr(b21, 1046, 100) in
  let b23 = wr(b22, 1047, 61) in
  let b24 = wr(b23, 1048, 116) in
  let b25 = wr(b24, 1049, 117) in
  let b26 = wr(b25, 1050, 110) in
  let b27 = wr(b26, 1051, 10) in
  let b28 = wr(b27, 1052, 91) in
  let b29 = wr(b28, 1053, 84) in
  let b30 = wr(b29, 1054, 117) in
  let b31 = wr(b30, 1055, 110) in
  let b32 = wr(b31, 1056, 93) in
  let b33 = wr(b32, 1057, 10) in
  let b34 = wr(b33, 1058, 85) in
  let b35 = wr(b34, 1059, 115) in
  let b36 = wr(b35, 1060, 101) in
  let b37 = wr(b36, 1061, 114) in
  let b38 = wr(b37, 1062, 61) in
  let r0 = fill_rep(b38, 39, 117, 33) in
  let r1 = wr(r0, 1096, 10) in
  let bfin = wr(r1, 2048, 73) in
  run_case(bfin, 56, 11);
fn tc_57(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 85), 1059, 115), 1060, 101), 1061, 114), 1062, 61), 1063, 97), 1064, 32), 1065, 98), 1066, 10) in
  let bfin = wr(c2, 2048, 43) in
  run_case(bfin, 57, 11);
fn tc_58(s:ints) -> ints =
  let c0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116), 1028, 68), 1029, 101), 1030, 118), 1031, 93), 1032, 10), 1033, 78), 1034, 97), 1035, 109), 1036, 101), 1037, 61), 1038, 116), 1039, 117) in
  let c1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c0, 1040, 110), 1041, 48), 1042, 10), 1043, 75), 1044, 105), 1045, 110), 1046, 100), 1047, 61), 1048, 116), 1049, 117), 1050, 110), 1051, 10), 1052, 91), 1053, 84), 1054, 117), 1055, 110) in
  let c2 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c1, 1056, 93), 1057, 10), 1058, 71), 1059, 114), 1060, 111), 1061, 117), 1062, 112), 1063, 61), 1064, 103), 1065, 114), 1066, 112), 1067, 64), 1068, 49), 1069, 10) in
  let bfin = wr(c2, 2048, 46) in
  run_case(bfin, 58, 11);

fn run_g0(s:ints) -> ints =
  let t0 = tc_0(s) in
  let t1 = tc_1(t0) in
  let t2 = tc_2(t1) in
  let t3 = tc_3(t2) in
  let t4 = tc_4(t3) in
  let t5 = tc_5(t4) in
  let t6 = tc_6(t5) in
  let t7 = tc_7(t6) in
  let t8 = tc_8(t7) in
  let t9 = tc_9(t8) in
  t9;
fn run_g1(s:ints) -> ints =
  let t10 = tc_10(s) in
  let t11 = tc_11(t10) in
  let t12 = tc_12(t11) in
  let t13 = tc_13(t12) in
  let t14 = tc_14(t13) in
  let t15 = tc_15(t14) in
  let t16 = tc_16(t15) in
  let t17 = tc_17(t16) in
  let t18 = tc_18(t17) in
  let t19 = tc_19(t18) in
  t19;
fn run_g2(s:ints) -> ints =
  let t20 = tc_20(s) in
  let t21 = tc_21(t20) in
  let t22 = tc_22(t21) in
  let t23 = tc_23(t22) in
  let t24 = tc_24(t23) in
  let t25 = tc_25(t24) in
  let t26 = tc_26(t25) in
  let t27 = tc_27(t26) in
  let t28 = tc_28(t27) in
  let t29 = tc_29(t28) in
  t29;
fn run_g3(s:ints) -> ints =
  let t30 = tc_30(s) in
  let t31 = tc_31(t30) in
  let t32 = tc_32(t31) in
  let t33 = tc_33(t32) in
  let t34 = tc_34(t33) in
  let t35 = tc_35(t34) in
  let t36 = tc_36(t35) in
  let t37 = tc_37(t36) in
  let t38 = tc_38(t37) in
  let t39 = tc_39(t38) in
  t39;
fn run_g4(s:ints) -> ints =
  let t40 = tc_40(s) in
  let t41 = tc_41(t40) in
  let t42 = tc_42(t41) in
  let t43 = tc_43(t42) in
  let t44 = tc_44(t43) in
  let t45 = tc_45(t44) in
  let t46 = tc_46(t45) in
  let t47 = tc_47(t46) in
  let t48 = tc_48(t47) in
  let t49 = tc_49(t48) in
  t49;
fn run_g5(s:ints) -> ints =
  let t50 = tc_50(s) in
  let t51 = tc_51(t50) in
  let t52 = tc_52(t51) in
  let t53 = tc_53(t52) in
  let t54 = tc_54(t53) in
  let t55 = tc_55(t54) in
  let t56 = tc_56(t55) in
  let t57 = tc_57(t56) in
  let t58 = tc_58(t57) in
  t58;

fn main(s:ints) -> ints =
  let s0 = wr(wr(s, 2073, 0), 2074, 0) in
  let g0 = run_g0(s0) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let g4 = run_g4(g3) in
  let g5 = run_g5(g4) in
  let pass = rd(g5, 2073) in
  let tot = rd(g5, 2074) in
  let ok = (pass == tot && tot == 59) ? 1 : 0 in
  let err = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(g5, 0, 1263818062), 1, pass), 2, tot), 3, ok), 4, err);
