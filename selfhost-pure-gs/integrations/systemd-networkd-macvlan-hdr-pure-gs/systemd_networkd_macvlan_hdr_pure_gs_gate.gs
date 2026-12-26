// Pure-GS zero-libc systemd.netdev(5) [NetDev]/[MACVLAN] INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4D43564C ("MCVL"), pass_count, total_tests=50, ok_flag, err_flag]
//   16..65     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2079 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_hex(b:int) -> int =
  let c = ((b >= 48 && b <= 57) ? 1 : 0) + ((b >= 65 && b <= 70) ? 1 : 0) + ((b >= 97 && b <= 102) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_alnum(b:int) -> int =
  let c = ((b >= 65 && b <= 90) ? 1 : 0) + ((b >= 97 && b <= 122) ? 1 : 0) + ((b >= 48 && b <= 57) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_ifname_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 95 || b == 46 || b == 45) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_mac_ch(b:int) -> int =
  let c = is_hex(b) + ((b == 58) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 6 && h == 14620635) ? 1 : (((l == 7 && h == 292372) ? 2 : (0))));
fn lookup_nd_bit(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 1 : (((l == 4 && h == 2338740) ? 2 : (((l == 8 && h == 22257022) ? 4 : (((l == 10 && h == 20531102) ? 8 : (0))))))));
fn lookup_nd_typ(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 10 : (((l == 4 && h == 2338740) ? 11 : (((l == 8 && h == 22257022) ? 12 : (((l == 10 && h == 20531102) ? 13 : (0))))))));
fn lookup_mv_bit(h:int, l:int) -> int = ((l == 4 && h == 2403779) ? 1 : (((l == 16 && h == 22379406) ? 2 : (((l == 29 && h == 1013915) ? 4 : (0))))));
fn lookup_mv_typ(h:int, l:int) -> int = ((l == 4 && h == 2403779) ? 14 : (((l == 16 && h == 22379406) ? 13 : (((l == 29 && h == 1013915) ? 15 : (0))))));
fn is_mode_val(h:int, l:int) -> int = ((l == 7 && h == 21166077) || (l == 4 && h == 3615968) || (l == 6 && h == 28487843) || (l == 8 && h == 12615620) || (l == 6 && h == 9467774)) ? 1 : 0;
fn is_macvlan_val(h:int, l:int) -> int = ((l == 7 && h == 20541274)) ? 1 : 0;

fn check_value(s:ints, typ:int) -> int =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let maco = rd(s, 2070) in
  let colc = rd(s, 2071) in
  let bw = rd(s, 2078) in
  (vl <= 0 || bw == 1) ? 0 :
  (typ == 10) ? ((ifo == 1 && vl >= 1 && vl <= 15) ? 1 : 0) :
  (typ == 11) ? is_macvlan_val(vh, vl) :
  (typ == 12) ? ((vp == 0 && vd == vl && vd > 0 && vd <= 5 && vn >= 68 && vn <= 65535) ? 1 : 0) :
  (typ == 13) ? ((maco == 1 && vl == 17 && colc == 5) ? 1 : 0) :
  (typ == 14) ? is_mode_val(vh, vl) :
  (typ == 15) ? ((vp == 0 && vd == vl && vd > 0 && vd <= 5 && vn >= 0 && vn <= 65535) ? 1 : 0) : 0;

fn reset_val(s:ints) -> ints =
  let a = wr(wr(wr(wr(s, 2062, 0), 2063, 0), 2064, 0), 2065, 0) in
  let b = wr(wr(wr(wr(a, 2068, 0), 2069, 1), 2070, 1), 2071, 0) in
  wr(wr(b, 2077, 0), 2078, 0);

fn push_val_byte(s:ints, b:int) -> ints =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let maco = rd(s, 2070) in
  let colc = rd(s, 2071) in
  let wsp = rd(s, 2077) in
  let bw = rd(s, 2078) in
  let d = is_digit(b) in
  let nvp = (vp == 0 && d == 1) ? 0 : 1 in
  let nvd = (vp == 0 && d == 1) ? (vd + 1) : vd in
  let nvn = (vp == 0 && d == 1 && vn < 1000000) ? (vn * 10 + (b - 48)) : vn in
  let nifo = (ifo == 1 && is_ifname_ch(b) == 1) ? 1 : 0 in
  let nmaco = (maco == 1 && is_mac_ch(b) == 1) ? 1 : 0 in
  let ncolc = (b == 58) ? (colc + 1) : colc in
  let nbw = (wsp == 1) ? 1 : bw in
  let a1 = wr(wr(wr(wr(s, 2062, hstep(vh, b)), 2063, vl + 1), 2064, nvd), 2065, nvn) in
  let a2 = wr(wr(wr(wr(a1, 2068, nvp), 2069, nifo), 2070, nmaco), 2071, ncolc) in
  wr(wr(a2, 2077, 0), 2078, nbw);

fn finish_kv(s:ints) -> ints =
  let csec = rd(s, 2054) in
  let kh = rd(s, 2055) in
  let kl = rd(s, 2056) in
  let vl = rd(s, 2063) in
  (kl <= 0) ? wr(s, 2051, 9) :
  (vl <= 0) ? wr(s, 2051, 10) :
  let kbit = (csec == 1) ? lookup_nd_bit(kh, kl) : lookup_mv_bit(kh, kl) in
  (kbit == 0) ? wr(s, 2051, 7) :
  let kslot = (csec == 1) ? 2058 : 2059 in
  let kmask = rd(s, kslot) in
  ((kmask & kbit) != 0) ? wr(s, 2051, 8) :
  let ktyp = (csec == 1) ? lookup_nd_typ(kh, kl) : lookup_mv_typ(kh, kl) in
  (check_value(s, ktyp) == 0) ? wr(s, 2051, 11) :
  let kvc = rd(s, 2061) in
  let nkvc = (csec == 1) ? (kvc + 1) : kvc in
  wr(wr(wr(s, kslot, kmask | kbit), 2061, nkvc), 2053, 0);

fn step_byte(s:ints, i:int, len:int) -> ints =
  let err = rd(s, 2051) in
  (i > len || err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let cr_seen = rd(s, 2057) in
  (cr_seen == 1 && b != 10) ? wr(s, 2051, 3) :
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
       ((sid == 0) ? wr(s0, 2051, 5) :
        let sbit = (sid == 1) ? 1 : 2 in
        ((seen & sbit) != 0) ? wr(s0, 2051, 6) :
        wr(wr(wr(s0, 2052, seen | sbit), 2054, sid), 2053, 3)) :
     wr(wr(s0, 2055, hstep(kh, b)), 2056, kl + 1)) :
  (st == 3) ? ((eol == 1) ? wr(s0, 2053, 0) : ((ws == 1) ? s0 : wr(s0, 2051, 5))) :
  (st == 4) ?
    ((eol == 1) ? wr(s0, 2051, 9) :
     (ws == 1) ? wr(s0, 2053, 5) :
     (b == 61) ? wr(reset_val(s0), 2053, 6) :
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
  ((eol == 1) ? finish_kv(s0) : ((ws == 1) ? wr(s0, 2077, 1) : push_val_byte(s0, b)));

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
  let kvc = rd(r1, 2061) in
  ((seen & 1) == 0 || kvc == 0) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2073) in
  let t = rd(v, 2074) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2073, np), 2074, t + 1);

// Case 0: valid minimal Name+Kind (exp=0, len=31)
fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 75) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 109) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 118) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

// Case 1: valid Name max 15 chars (exp=0, len=30)
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 95) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 50) in
  let s20 = wr(s19, 1044, 51) in
  let s21 = wr(s20, 1045, 52) in
  let s22 = wr(s21, 1046, 53) in
  let s23 = wr(s22, 1047, 54) in
  let s24 = wr(s23, 1048, 55) in
  let s25 = wr(s24, 1049, 56) in
  let s26 = wr(s25, 1050, 57) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);

// Case 2: valid MTUBytes min 68 (exp=0, len=21)
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 56) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

// Case 3: valid MTUBytes max 65535 (exp=0, len=24)
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 53) in
  let s20 = wr(s19, 1044, 53) in
  let s21 = wr(s20, 1045, 51) in
  let s22 = wr(s21, 1046, 53) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

// Case 4: valid MACAddress (exp=0, len=38)
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 67) in
  let s12 = wr(s11, 1036, 65) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 50) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 49) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 50) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 58) in
  let s29 = wr(s28, 1053, 51) in
  let s30 = wr(s29, 1054, 51) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 52) in
  let s33 = wr(s32, 1057, 52) in
  let s34 = wr(s33, 1058, 58) in
  let s35 = wr(s34, 1059, 53) in
  let s36 = wr(s35, 1060, 53) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 5: valid MACAddress uppercase hex (exp=0, len=38)
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 67) in
  let s12 = wr(s11, 1036, 65) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 65) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 66) in
  let s24 = wr(s23, 1048, 66) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 67) in
  let s27 = wr(s26, 1051, 67) in
  let s28 = wr(s27, 1052, 58) in
  let s29 = wr(s28, 1053, 68) in
  let s30 = wr(s29, 1054, 68) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 69) in
  let s33 = wr(s32, 1057, 69) in
  let s34 = wr(s33, 1058, 58) in
  let s35 = wr(s34, 1059, 70) in
  let s36 = wr(s35, 1060, 70) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 6: valid Mode private (exp=0, len=41)
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 112) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 118) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);

// Case 7: valid Mode vepa (exp=0, len=38)
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 118) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 112) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 8: valid Mode bridge (exp=0, len=40)
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 98) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 103) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);

// Case 9: valid Mode passthru (exp=0, len=42)
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 112) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 104) in
  let s39 = wr(s38, 1063, 114) in
  let s40 = wr(s39, 1064, 117) in
  let s41 = wr(s40, 1065, 10) in
  wr(s41, 2048, 42);

// Case 10: valid Mode source (exp=0, len=40)
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 117) in
  let s36 = wr(s35, 1060, 114) in
  let s37 = wr(s36, 1061, 99) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);

// Case 11: valid SourceMACAddress (exp=0, len=63)
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 83) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 117) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 99) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 77) in
  let s35 = wr(s34, 1059, 65) in
  let s36 = wr(s35, 1060, 67) in
  let s37 = wr(s36, 1061, 65) in
  let s38 = wr(s37, 1062, 100) in
  let s39 = wr(s38, 1063, 100) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 115) in
  let s44 = wr(s43, 1068, 61) in
  let s45 = wr(s44, 1069, 53) in
  let s46 = wr(s45, 1070, 50) in
  let s47 = wr(s46, 1071, 58) in
  let s48 = wr(s47, 1072, 53) in
  let s49 = wr(s48, 1073, 52) in
  let s50 = wr(s49, 1074, 58) in
  let s51 = wr(s50, 1075, 48) in
  let s52 = wr(s51, 1076, 48) in
  let s53 = wr(s52, 1077, 58) in
  let s54 = wr(s53, 1078, 49) in
  let s55 = wr(s54, 1079, 50) in
  let s56 = wr(s55, 1080, 58) in
  let s57 = wr(s56, 1081, 51) in
  let s58 = wr(s57, 1082, 52) in
  let s59 = wr(s58, 1083, 58) in
  let s60 = wr(s59, 1084, 53) in
  let s61 = wr(s60, 1085, 54) in
  let s62 = wr(s61, 1086, 10) in
  wr(s62, 2048, 63);

// Case 12: valid BroadcastMulticastQueueLength 0 (exp=0, len=60)
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 66) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 77) in
  let s38 = wr(s37, 1062, 117) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 81) in
  let s47 = wr(s46, 1071, 117) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 117) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 76) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 110) in
  let s54 = wr(s53, 1078, 103) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 104) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 48) in
  let s59 = wr(s58, 1083, 10) in
  wr(s59, 2048, 60);

// Case 13: valid BroadcastMulticastQueueLength 1000 (exp=0, len=63)
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 66) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 77) in
  let s38 = wr(s37, 1062, 117) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 81) in
  let s47 = wr(s46, 1071, 117) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 117) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 76) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 110) in
  let s54 = wr(s53, 1078, 103) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 104) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 49) in
  let s59 = wr(s58, 1083, 48) in
  let s60 = wr(s59, 1084, 48) in
  let s61 = wr(s60, 1085, 48) in
  let s62 = wr(s61, 1086, 10) in
  wr(s62, 2048, 63);

// Case 14: valid BroadcastMulticastQueueLength 65535 (exp=0, len=63)
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 66) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 77) in
  let s38 = wr(s37, 1062, 117) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 81) in
  let s47 = wr(s46, 1071, 117) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 117) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 76) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 110) in
  let s54 = wr(s53, 1078, 103) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 104) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 54) in
  let s59 = wr(s58, 1083, 53) in
  let s60 = wr(s59, 1084, 53) in
  let s61 = wr(s60, 1085, 51) in
  let s62 = wr(s61, 1086, 53) in
  wr(s62, 2048, 63);

// Case 15: valid empty optional [MACVLAN] (exp=0, len=28)
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 16: valid full with comments (exp=0, len=191)
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 99) in
  let s5 = wr(s4, 1029, 118) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 110) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 91) in
  let s11 = wr(s10, 1035, 78) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 68) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 118) in
  let s17 = wr(s16, 1041, 93) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 78) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 118) in
  let s28 = wr(s27, 1052, 45) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 104) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 10) in
  let s34 = wr(s33, 1058, 75) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 100) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 61) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 109) in
  let s42 = wr(s41, 1066, 97) in
  let s43 = wr(s42, 1067, 99) in
  let s44 = wr(s43, 1068, 118) in
  let s45 = wr(s44, 1069, 108) in
  let s46 = wr(s45, 1070, 97) in
  let s47 = wr(s46, 1071, 110) in
  let s48 = wr(s47, 1072, 10) in
  let s49 = wr(s48, 1073, 77) in
  let s50 = wr(s49, 1074, 84) in
  let s51 = wr(s50, 1075, 85) in
  let s52 = wr(s51, 1076, 66) in
  let s53 = wr(s52, 1077, 121) in
  let s54 = wr(s53, 1078, 116) in
  let s55 = wr(s54, 1079, 101) in
  let s56 = wr(s55, 1080, 115) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 49) in
  let s59 = wr(s58, 1083, 53) in
  let s60 = wr(s59, 1084, 48) in
  let s61 = wr(s60, 1085, 48) in
  let s62 = wr(s61, 1086, 10) in
  let s63 = wr(s62, 1087, 77) in
  let s64 = wr(s63, 1088, 65) in
  let s65 = wr(s64, 1089, 67) in
  let s66 = wr(s65, 1090, 65) in
  let s67 = wr(s66, 1091, 100) in
  let s68 = wr(s67, 1092, 100) in
  let s69 = wr(s68, 1093, 114) in
  let s70 = wr(s69, 1094, 101) in
  let s71 = wr(s70, 1095, 115) in
  let s72 = wr(s71, 1096, 115) in
  let s73 = wr(s72, 1097, 61) in
  let s74 = wr(s73, 1098, 48) in
  let s75 = wr(s74, 1099, 50) in
  let s76 = wr(s75, 1100, 58) in
  let s77 = wr(s76, 1101, 97) in
  let s78 = wr(s77, 1102, 97) in
  let s79 = wr(s78, 1103, 58) in
  let s80 = wr(s79, 1104, 98) in
  let s81 = wr(s80, 1105, 98) in
  let s82 = wr(s81, 1106, 58) in
  let s83 = wr(s82, 1107, 99) in
  let s84 = wr(s83, 1108, 99) in
  let s85 = wr(s84, 1109, 58) in
  let s86 = wr(s85, 1110, 100) in
  let s87 = wr(s86, 1111, 100) in
  let s88 = wr(s87, 1112, 58) in
  let s89 = wr(s88, 1113, 101) in
  let s90 = wr(s89, 1114, 101) in
  let s91 = wr(s90, 1115, 10) in
  let s92 = wr(s91, 1116, 59) in
  let s93 = wr(s92, 1117, 32) in
  let s94 = wr(s93, 1118, 109) in
  let s95 = wr(s94, 1119, 111) in
  let s96 = wr(s95, 1120, 100) in
  let s97 = wr(s96, 1121, 101) in
  let s98 = wr(s97, 1122, 10) in
  let s99 = wr(s98, 1123, 91) in
  let s100 = wr(s99, 1124, 77) in
  let s101 = wr(s100, 1125, 65) in
  let s102 = wr(s101, 1126, 67) in
  let s103 = wr(s102, 1127, 86) in
  let s104 = wr(s103, 1128, 76) in
  let s105 = wr(s104, 1129, 65) in
  let s106 = wr(s105, 1130, 78) in
  let s107 = wr(s106, 1131, 93) in
  let s108 = wr(s107, 1132, 10) in
  let s109 = wr(s108, 1133, 77) in
  let s110 = wr(s109, 1134, 111) in
  let s111 = wr(s110, 1135, 100) in
  let s112 = wr(s111, 1136, 101) in
  let s113 = wr(s112, 1137, 61) in
  let s114 = wr(s113, 1138, 98) in
  let s115 = wr(s114, 1139, 114) in
  let s116 = wr(s115, 1140, 105) in
  let s117 = wr(s116, 1141, 100) in
  let s118 = wr(s117, 1142, 103) in
  let s119 = wr(s118, 1143, 101) in
  let s120 = wr(s119, 1144, 10) in
  let s121 = wr(s120, 1145, 83) in
  let s122 = wr(s121, 1146, 111) in
  let s123 = wr(s122, 1147, 117) in
  let s124 = wr(s123, 1148, 114) in
  let s125 = wr(s124, 1149, 99) in
  let s126 = wr(s125, 1150, 101) in
  let s127 = wr(s126, 1151, 77) in
  let s128 = wr(s127, 1152, 65) in
  let s129 = wr(s128, 1153, 67) in
  let s130 = wr(s129, 1154, 65) in
  let s131 = wr(s130, 1155, 100) in
  let s132 = wr(s131, 1156, 100) in
  let s133 = wr(s132, 1157, 114) in
  let s134 = wr(s133, 1158, 101) in
  let s135 = wr(s134, 1159, 115) in
  let s136 = wr(s135, 1160, 115) in
  let s137 = wr(s136, 1161, 61) in
  let s138 = wr(s137, 1162, 48) in
  let s139 = wr(s138, 1163, 50) in
  let s140 = wr(s139, 1164, 58) in
  let s141 = wr(s140, 1165, 48) in
  let s142 = wr(s141, 1166, 48) in
  let s143 = wr(s142, 1167, 58) in
  let s144 = wr(s143, 1168, 48) in
  let s145 = wr(s144, 1169, 48) in
  let s146 = wr(s145, 1170, 58) in
  let s147 = wr(s146, 1171, 48) in
  let s148 = wr(s147, 1172, 48) in
  let s149 = wr(s148, 1173, 58) in
  let s150 = wr(s149, 1174, 48) in
  let s151 = wr(s150, 1175, 48) in
  let s152 = wr(s151, 1176, 58) in
  let s153 = wr(s152, 1177, 48) in
  let s154 = wr(s153, 1178, 49) in
  let s155 = wr(s154, 1179, 10) in
  let s156 = wr(s155, 1180, 66) in
  let s157 = wr(s156, 1181, 114) in
  let s158 = wr(s157, 1182, 111) in
  let s159 = wr(s158, 1183, 97) in
  let s160 = wr(s159, 1184, 100) in
  let s161 = wr(s160, 1185, 99) in
  let s162 = wr(s161, 1186, 97) in
  let s163 = wr(s162, 1187, 115) in
  let s164 = wr(s163, 1188, 116) in
  let s165 = wr(s164, 1189, 77) in
  let s166 = wr(s165, 1190, 117) in
  let s167 = wr(s166, 1191, 108) in
  let s168 = wr(s167, 1192, 116) in
  let s169 = wr(s168, 1193, 105) in
  let s170 = wr(s169, 1194, 99) in
  let s171 = wr(s170, 1195, 97) in
  let s172 = wr(s171, 1196, 115) in
  let s173 = wr(s172, 1197, 116) in
  let s174 = wr(s173, 1198, 81) in
  let s175 = wr(s174, 1199, 117) in
  let s176 = wr(s175, 1200, 101) in
  let s177 = wr(s176, 1201, 117) in
  let s178 = wr(s177, 1202, 101) in
  let s179 = wr(s178, 1203, 76) in
  let s180 = wr(s179, 1204, 101) in
  let s181 = wr(s180, 1205, 110) in
  let s182 = wr(s181, 1206, 103) in
  let s183 = wr(s182, 1207, 116) in
  let s184 = wr(s183, 1208, 104) in
  let s185 = wr(s184, 1209, 61) in
  let s186 = wr(s185, 1210, 49) in
  let s187 = wr(s186, 1211, 48) in
  let s188 = wr(s187, 1212, 50) in
  let s189 = wr(s188, 1213, 52) in
  let s190 = wr(s189, 1214, 10) in
  wr(s190, 2048, 191);

// Case 17: valid CRLF and spaces (exp=0, len=66)
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 13) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 78) in
  let s13 = wr(s12, 1037, 97) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 109) in
  let s20 = wr(s19, 1044, 118) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 13) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 32) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 35) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 13) in
  let s32 = wr(s31, 1056, 10) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 59) in
  let s36 = wr(s35, 1060, 32) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 13) in
  let s39 = wr(s38, 1063, 10) in
  let s40 = wr(s39, 1064, 13) in
  let s41 = wr(s40, 1065, 10) in
  let s42 = wr(s41, 1066, 91) in
  let s43 = wr(s42, 1067, 77) in
  let s44 = wr(s43, 1068, 65) in
  let s45 = wr(s44, 1069, 67) in
  let s46 = wr(s45, 1070, 86) in
  let s47 = wr(s46, 1071, 76) in
  let s48 = wr(s47, 1072, 65) in
  let s49 = wr(s48, 1073, 78) in
  let s50 = wr(s49, 1074, 93) in
  let s51 = wr(s50, 1075, 13) in
  let s52 = wr(s51, 1076, 10) in
  let s53 = wr(s52, 1077, 77) in
  let s54 = wr(s53, 1078, 111) in
  let s55 = wr(s54, 1079, 100) in
  let s56 = wr(s55, 1080, 101) in
  let s57 = wr(s56, 1081, 32) in
  let s58 = wr(s57, 1082, 61) in
  let s59 = wr(s58, 1083, 32) in
  let s60 = wr(s59, 1084, 118) in
  let s61 = wr(s60, 1085, 101) in
  let s62 = wr(s61, 1086, 112) in
  let s63 = wr(s62, 1087, 97) in
  let s64 = wr(s63, 1088, 13) in
  let s65 = wr(s64, 1089, 10) in
  wr(s65, 2048, 66);

// Case 18: empty input (exp=1, len=0)
fn load_c18(s:ints, _u:int) -> ints = wr(s, 2048, 0);

// Case 19: oversized >256 bytes (exp=2, len=265)
fn load_c19(s:ints, _u:int) -> ints = wr(s, 2048, 265);

// Case 20: control NUL byte (exp=3, len=19)
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 0) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 21: control BEL byte (exp=3, len=19)
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 7) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 22: bare CR (exp=3, len=18)
fn load_c22(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 13) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);

// Case 23: missing [NetDev] only [MACVLAN] (exp=4, len=22)
fn load_c23(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 77) in
  let s2 = wr(s1, 1026, 65) in
  let s3 = wr(s2, 1027, 67) in
  let s4 = wr(s3, 1028, 86) in
  let s5 = wr(s4, 1029, 76) in
  let s6 = wr(s5, 1030, 65) in
  let s7 = wr(s6, 1031, 78) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 61) in
  let s15 = wr(s14, 1039, 98) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 103) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);

// Case 24: missing [NetDev] comments only (exp=4, len=9)
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 10) in
  let s4 = wr(s3, 1028, 59) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 100) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 10) in
  wr(s8, 2048, 9);

// Case 25: empty [NetDev] (exp=4, len=31)
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 91) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 65) in
  let s12 = wr(s11, 1036, 67) in
  let s13 = wr(s12, 1037, 86) in
  let s14 = wr(s13, 1038, 76) in
  let s15 = wr(s14, 1039, 65) in
  let s16 = wr(s15, 1040, 78) in
  let s17 = wr(s16, 1041, 93) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 61) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 100) in
  let s28 = wr(s27, 1052, 103) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

// Case 26: unknown section (exp=5, len=17)
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 66) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 100) in
  let s5 = wr(s4, 1029, 103) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 80) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 27: malformed section (exp=5, len=17)
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 78) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 109) in
  let s14 = wr(s13, 1038, 118) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 28: trailing junk after section (exp=5, len=20)
fn load_c28(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 120) in
  let s10 = wr(s9, 1034, 10) in
  let s11 = wr(s10, 1035, 78) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 109) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 118) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);

// Case 29: key before section (exp=5, len=31)
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 78) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 48) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 91) in
  let s10 = wr(s9, 1034, 78) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 68) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 93) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 75) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 109) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 99) in
  let s26 = wr(s25, 1050, 118) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

// Case 30: duplicate [NetDev] (exp=6, len=40)
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 78) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 68) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 118) in
  let s25 = wr(s24, 1049, 93) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 75) in
  let s28 = wr(s27, 1052, 105) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 109) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 99) in
  let s35 = wr(s34, 1059, 118) in
  let s36 = wr(s35, 1060, 108) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 110) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);

// Case 31: duplicate [MACVLAN] (exp=6, len=38)
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 91) in
  let s29 = wr(s28, 1053, 77) in
  let s30 = wr(s29, 1054, 65) in
  let s31 = wr(s30, 1055, 67) in
  let s32 = wr(s31, 1056, 86) in
  let s33 = wr(s32, 1057, 76) in
  let s34 = wr(s33, 1058, 65) in
  let s35 = wr(s34, 1059, 78) in
  let s36 = wr(s35, 1060, 93) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 32: unknown key in NetDev (exp=7, len=17)
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 70) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 98) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 33: MACVLAN key in NetDev (exp=7, len=21)
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 100) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 98) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 103) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

// Case 34: NetDev key in MACVLAN (exp=7, len=41)
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 75) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 100) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 99) in
  let s36 = wr(s35, 1060, 118) in
  let s37 = wr(s36, 1061, 108) in
  let s38 = wr(s37, 1062, 97) in
  let s39 = wr(s38, 1063, 110) in
  let s40 = wr(s39, 1064, 10) in
  wr(s40, 2048, 41);

// Case 35: duplicate key in NetDev (exp=8, len=27)
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 78) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 109) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 61) in
  let s23 = wr(s22, 1047, 109) in
  let s24 = wr(s23, 1048, 118) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);

// Case 36: duplicate key in MACVLAN (exp=8, len=50)
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 118) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 112) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 10) in
  let s38 = wr(s37, 1062, 77) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 100) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 98) in
  let s44 = wr(s43, 1068, 114) in
  let s45 = wr(s44, 1069, 105) in
  let s46 = wr(s45, 1070, 100) in
  let s47 = wr(s46, 1071, 103) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

// Case 37: missing equals (exp=9, len=18)
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);

// Case 38: empty key (exp=9, len=14)
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);

// Case 39: empty value (exp=10, len=15)
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);

// Case 40: empty value spaces (exp=10, len=22)
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);

// Case 41: invalid Name too long 16 (exp=11, len=31)
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 50) in
  let s19 = wr(s18, 1043, 51) in
  let s20 = wr(s19, 1044, 52) in
  let s21 = wr(s20, 1045, 53) in
  let s22 = wr(s21, 1046, 54) in
  let s23 = wr(s22, 1047, 55) in
  let s24 = wr(s23, 1048, 56) in
  let s25 = wr(s24, 1049, 57) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 98) in
  let s28 = wr(s27, 1052, 99) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

// Case 42: invalid Kind bridge (exp=11, len=21)
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 98) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 100) in
  let s18 = wr(s17, 1042, 103) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

// Case 43: invalid MTUBytes 67 (exp=11, len=21)
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 55) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

// Case 44: invalid MTUBytes 65536 (exp=11, len=24)
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 54) in
  let s19 = wr(s18, 1043, 53) in
  let s20 = wr(s19, 1044, 53) in
  let s21 = wr(s20, 1045, 51) in
  let s22 = wr(s21, 1046, 54) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

// Case 45: invalid MACAddress bad char (exp=11, len=38)
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 67) in
  let s12 = wr(s11, 1036, 65) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 50) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 49) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 50) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 58) in
  let s29 = wr(s28, 1053, 51) in
  let s30 = wr(s29, 1054, 51) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 52) in
  let s33 = wr(s32, 1057, 52) in
  let s34 = wr(s33, 1058, 58) in
  let s35 = wr(s34, 1059, 122) in
  let s36 = wr(s35, 1060, 122) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 46: invalid MACAddress short (exp=11, len=35)
fn load_c46(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 67) in
  let s12 = wr(s11, 1036, 65) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 115) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 50) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 49) in
  let s24 = wr(s23, 1048, 49) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 50) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 58) in
  let s29 = wr(s28, 1053, 51) in
  let s30 = wr(s29, 1054, 51) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 52) in
  let s33 = wr(s32, 1057, 52) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);

// Case 47: invalid Mode unknown (exp=11, len=39)
fn load_c47(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 77) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 117) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 107) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);

// Case 48: invalid BroadcastMulticastQueueLength 65536 (exp=11, len=64)
fn load_c48(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 66) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 77) in
  let s38 = wr(s37, 1062, 117) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 81) in
  let s47 = wr(s46, 1071, 117) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 117) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 76) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 110) in
  let s54 = wr(s53, 1078, 103) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 104) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 54) in
  let s59 = wr(s58, 1083, 53) in
  let s60 = wr(s59, 1084, 53) in
  let s61 = wr(s60, 1085, 51) in
  let s62 = wr(s61, 1086, 54) in
  let s63 = wr(s62, 1087, 10) in
  wr(s63, 2048, 64);

// Case 49: invalid BroadcastMulticastQueueLength alpha (exp=11, len=62)
fn load_c49(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 78) in
  let s2 = wr(s1, 1026, 101) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 68) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 118) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 109) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 91) in
  let s19 = wr(s18, 1043, 77) in
  let s20 = wr(s19, 1044, 65) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 86) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 78) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 66) in
  let s29 = wr(s28, 1053, 114) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 100) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 77) in
  let s38 = wr(s37, 1062, 117) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 97) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 81) in
  let s47 = wr(s46, 1071, 117) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 117) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 76) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 110) in
  let s54 = wr(s53, 1078, 103) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 104) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 97) in
  let s59 = wr(s58, 1083, 98) in
  let s60 = wr(s59, 1084, 99) in
  let s61 = wr(s60, 1085, 10) in
  wr(s61, 2048, 62);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2073) in
  let t = rd(s, 2074) in
  let ok = (p == t && t > 0) ? 1 : 0 in
  let err = (ok == 1) ? 0 : (t - p) in
  wr(wr(wr(wr(wr(s, 0, 1296258636), 1, p), 2, t), 3, ok), 4, err);

fn main(s:ints) -> ints =
  let s0 = wr(wr(s, 2073, 0), 2074, 0) in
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
  let t18 = run_case(load_c18(t17, 0), 18, 1) in
  let t19 = run_case(load_c19(t18, 0), 19, 2) in
  let t20 = run_case(load_c20(t19, 0), 20, 3) in
  let t21 = run_case(load_c21(t20, 0), 21, 3) in
  let t22 = run_case(load_c22(t21, 0), 22, 3) in
  let t23 = run_case(load_c23(t22, 0), 23, 4) in
  let t24 = run_case(load_c24(t23, 0), 24, 4) in
  let t25 = run_case(load_c25(t24, 0), 25, 4) in
  let t26 = run_case(load_c26(t25, 0), 26, 5) in
  let t27 = run_case(load_c27(t26, 0), 27, 5) in
  let t28 = run_case(load_c28(t27, 0), 28, 5) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 6) in
  let t31 = run_case(load_c31(t30, 0), 31, 6) in
  let t32 = run_case(load_c32(t31, 0), 32, 7) in
  let t33 = run_case(load_c33(t32, 0), 33, 7) in
  let t34 = run_case(load_c34(t33, 0), 34, 7) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 8) in
  let t37 = run_case(load_c37(t36, 0), 37, 9) in
  let t38 = run_case(load_c38(t37, 0), 38, 9) in
  let t39 = run_case(load_c39(t38, 0), 39, 10) in
  let t40 = run_case(load_c40(t39, 0), 40, 10) in
  let t41 = run_case(load_c41(t40, 0), 41, 11) in
  let t42 = run_case(load_c42(t41, 0), 42, 11) in
  let t43 = run_case(load_c43(t42, 0), 43, 11) in
  let t44 = run_case(load_c44(t43, 0), 44, 11) in
  let t45 = run_case(load_c45(t44, 0), 45, 11) in
  let t46 = run_case(load_c46(t45, 0), 46, 11) in
  let t47 = run_case(load_c47(t46, 0), 47, 11) in
  let t48 = run_case(load_c48(t47, 0), 48, 11) in
  let t49 = run_case(load_c49(t48, 0), 49, 11) in
  finalize(t49);
