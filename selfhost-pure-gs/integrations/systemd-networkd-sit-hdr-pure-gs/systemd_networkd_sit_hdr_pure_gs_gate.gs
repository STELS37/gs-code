// Pure-GS zero-libc systemd.netdev(5) [NetDev]/[Tunnel] Kind=sit INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x53495454 ("SITT"), pass_count, total_tests=56, ok_flag, err_flag]
//   16..71     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2079 : FSM state slots

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alnum(b:int) -> int =
  let c = ((b >= 65 && b <= 90) ? 1 : 0) + ((b >= 97 && b <= 122) ? 1 : 0) + ((b >= 48 && b <= 57) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_ifname_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 95 || b == 46 || b == 45) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_host_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 46 || b == 58 || b == 45 || b == 95 || b == 91 || b == 93) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_safe_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 6 && h == 14620635) ? 1 : (((l == 6 && h == 33261518) ? 2 : (0))));
fn lookup_nd_bit(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 1 : (((l == 4 && h == 2338740) ? 2 : (((l == 8 && h == 22257022) ? 4 : (((l == 11 && h == 30245172) ? 8 : (0))))))));
fn lookup_nd_typ(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 10 : (((l == 4 && h == 2338740) ? 11 : (((l == 8 && h == 22257022) ? 12 : (((l == 11 && h == 30245172) ? 13 : (0))))))));
fn lookup_tn_bit(h:int, l:int) -> int = ((l == 5 && h == 6483865) ? 1 : (((l == 6 && h == 28307294) ? 2 : (((l == 3 && h == 83256) ? 4 : (((l == 3 && h == 83404) ? 8 : (((l == 15 && h == 25749964) ? 16 : (((l == 13 && h == 4875954) ? 32 : (((l == 8 && h == 30210479) ? 64 : (((l == 18 && h == 2394173) ? 128 : (((l == 11 && h == 22670861) ? 256 : (((l == 16 && h == 11748105) ? 512 : (0))))))))))))))))))));
fn lookup_tn_typ(h:int, l:int) -> int = ((l == 5 && h == 6483865) ? 14 : (((l == 6 && h == 28307294) ? 14 : (((l == 3 && h == 83256) ? 15 : (((l == 3 && h == 83404) ? 16 : (((l == 15 && h == 25749964) ? 17 : (((l == 13 && h == 4875954) ? 18 : (((l == 8 && h == 30210479) ? 17 : (((l == 18 && h == 2394173) ? 19 : (((l == 11 && h == 22670861) ? 17 : (((l == 16 && h == 11748105) ? 17 : (0))))))))))))))))))));
fn is_bool_val(h:int, l:int) -> int = ((l == 1 && h == 48) || (l == 1 && h == 49) || (l == 3 && h == 119527) || (l == 2 && h == 3521) || (l == 4 && h == 3569038) || (l == 5 && h == 30087537)) ? 1 : 0;
fn is_sit_val(h:int, l:int) -> int = ((l == 3 && h == 113886)) ? 1 : 0;
fn is_inherit_val(h:int, l:int) -> int = ((l == 7 && h == 935633)) ? 1 : 0;
fn is_none_val(h:int, l:int) -> int = ((l == 4 && h == 3387192)) ? 1 : 0;

fn check_value(s:ints, typ:int) -> int =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let ho = rd(s, 2070) in
  let sp = rd(s, 2072) in
  let bw = rd(s, 2078) in
  (vl <= 0) ? 0 :
  (typ == 10) ? ((bw == 0 && ifo == 1 && vl >= 1 && vl <= 15) ? 1 : 0) :
  (typ == 11) ? ((bw == 0) ? is_sit_val(vh, vl) : 0) :
  (typ == 12) ? ((bw == 0 && vp == 0 && vd == vl && vd > 0 && vd <= 5 && vn >= 68 && vn <= 65535) ? 1 : 0) :
  (typ == 13) ? sp :
  (typ == 14) ? ((bw == 0 && ho == 1) ? 1 : 0) :
  (typ == 15) ? ((bw == 0) ? ((is_inherit_val(vh, vl) == 1) ? 1 : ((vp == 0 && vd == vl && vd > 0 && vd <= 3 && vn >= 0 && vn <= 255) ? 1 : 0)) : 0) :
  (typ == 16) ? ((bw == 0 && vp == 0 && vd == vl && vd > 0 && vd <= 3 && vn >= 0 && vn <= 255) ? 1 : 0) :
  (typ == 17) ? ((bw == 0) ? is_bool_val(vh, vl) : 0) :
  (typ == 18) ? ((bw == 0) ? ((is_inherit_val(vh, vl) == 1) ? 1 : ((vp == 0 && vd == vl && vd > 0 && vd <= 7 && vn >= 0 && vn <= 1048575) ? 1 : 0)) : 0) :
  (typ == 19) ? ((bw == 0) ? ((is_none_val(vh, vl) == 1) ? 1 : ((vp == 0 && vd == vl && vd > 0 && vd <= 3 && vn >= 0 && vn <= 255) ? 1 : 0)) : 0) : 0;

fn reset_val(s:ints) -> ints =
  let a = wr(wr(wr(wr(s, 2062, 0), 2063, 0), 2064, 0), 2065, 0) in
  let b = wr(wr(wr(wr(a, 2068, 0), 2069, 1), 2070, 1), 2072, 1) in
  wr(wr(b, 2077, 0), 2078, 0);

fn push_val_byte(s:ints, b:int) -> ints =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let ho = rd(s, 2070) in
  let sp = rd(s, 2072) in
  let wsp = rd(s, 2077) in
  let bw = rd(s, 2078) in
  let d = is_digit(b) in
  let nvp = (vp == 0 && d == 1) ? 0 : 1 in
  let nvd = (vp == 0 && d == 1) ? (vd + 1) : vd in
  let nvn = (vp == 0 && d == 1 && vn < 99999999) ? (vn * 10 + (b - 48)) : vn in
  let nifo = (ifo == 1 && is_ifname_ch(b) == 1) ? 1 : 0 in
  let nho = (ho == 1 && is_host_ch(b) == 1) ? 1 : 0 in
  let nsp = (sp == 1 && is_safe_print(b) == 1) ? 1 : 0 in
  let nbw = (wsp == 1) ? 1 : bw in
  let a1 = wr(wr(wr(wr(s, 2062, hstep(vh, b)), 2063, vl + 1), 2064, nvd), 2065, nvn) in
  let a2 = wr(wr(wr(wr(a1, 2068, nvp), 2069, nifo), 2070, nho), 2072, nsp) in
  wr(wr(a2, 2077, 0), 2078, nbw);

fn finish_kv(s:ints) -> ints =
  let csec = rd(s, 2054) in
  let kh = rd(s, 2055) in
  let kl = rd(s, 2056) in
  let vl = rd(s, 2063) in
  (kl <= 0) ? wr(s, 2051, 9) :
  (vl <= 0) ? wr(s, 2051, 10) :
  let kbit = (csec == 1) ? lookup_nd_bit(kh, kl) : lookup_tn_bit(kh, kl) in
  (kbit == 0) ? wr(s, 2051, 7) :
  let kslot = (csec == 1) ? 2058 : 2059 in
  let kmask = rd(s, kslot) in
  ((kmask & kbit) != 0) ? wr(s, 2051, 8) :
  let ktyp = (csec == 1) ? lookup_nd_typ(kh, kl) : lookup_tn_typ(kh, kl) in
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

// Case 0: valid minimal Name+Kind (exp=0, len=28)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 75) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 61) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 95) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 49) in
  let s20 = wr(s19, 1044, 50) in
  let s21 = wr(s20, 1045, 51) in
  let s22 = wr(s21, 1046, 52) in
  let s23 = wr(s22, 1047, 53) in
  let s24 = wr(s23, 1048, 54) in
  let s25 = wr(s24, 1049, 55) in
  let s26 = wr(s25, 1050, 56) in
  let s27 = wr(s26, 1051, 57) in
  let s28 = wr(s27, 1052, 97) in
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

// Case 4: valid Description with spaces (exp=0, len=45)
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
  let s9 = wr(s8, 1033, 68) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 99) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 73) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 118) in
  let s24 = wr(s23, 1048, 54) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 73) in
  let s30 = wr(s29, 1054, 80) in
  let s31 = wr(s30, 1055, 118) in
  let s32 = wr(s31, 1056, 52) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 83) in
  let s35 = wr(s34, 1059, 73) in
  let s36 = wr(s35, 1060, 84) in
  let s37 = wr(s36, 1061, 32) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 117) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 108) in
  let s44 = wr(s43, 1068, 10) in
  wr(s44, 2048, 45);

// Case 5: valid Local ipv4 (exp=0, len=44)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 76) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 108) in
  let s33 = wr(s32, 1057, 61) in
  let s34 = wr(s33, 1058, 49) in
  let s35 = wr(s34, 1059, 57) in
  let s36 = wr(s35, 1060, 50) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 48) in
  let s39 = wr(s38, 1063, 46) in
  let s40 = wr(s39, 1064, 50) in
  let s41 = wr(s40, 1065, 46) in
  let s42 = wr(s41, 1066, 49) in
  let s43 = wr(s42, 1067, 10) in
  wr(s43, 2048, 44);

// Case 6: valid Local any (exp=0, len=38)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 76) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 108) in
  let s33 = wr(s32, 1057, 61) in
  let s34 = wr(s33, 1058, 97) in
  let s35 = wr(s34, 1059, 110) in
  let s36 = wr(s35, 1060, 121) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 7: valid Remote ipv4 (exp=0, len=48)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 82) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 109) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 49) in
  let s36 = wr(s35, 1060, 57) in
  let s37 = wr(s36, 1061, 56) in
  let s38 = wr(s37, 1062, 46) in
  let s39 = wr(s38, 1063, 53) in
  let s40 = wr(s39, 1064, 49) in
  let s41 = wr(s40, 1065, 46) in
  let s42 = wr(s41, 1066, 49) in
  let s43 = wr(s42, 1067, 48) in
  let s44 = wr(s43, 1068, 48) in
  let s45 = wr(s44, 1069, 46) in
  let s46 = wr(s45, 1070, 50) in
  let s47 = wr(s46, 1071, 10) in
  wr(s47, 2048, 48);

// Case 8: valid Remote hostname (exp=0, len=42)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 82) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 109) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 104) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 46) in
  let s38 = wr(s37, 1062, 110) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 10) in
  wr(s41, 2048, 42);

// Case 9: valid TOS 0 (exp=0, len=34)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 79) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 48) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);

// Case 10: valid TOS 255 (exp=0, len=36)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 79) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 53) in
  let s34 = wr(s33, 1058, 53) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 11: valid TOS inherit (exp=0, len=40)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 79) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 105) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 104) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 114) in
  let s37 = wr(s36, 1061, 105) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 10) in
  wr(s39, 2048, 40);

// Case 12: valid TTL 64 (exp=0, len=35)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 84) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 54) in
  let s33 = wr(s32, 1057, 52) in
  let s34 = wr(s33, 1058, 10) in
  wr(s34, 2048, 35);

// Case 13: valid TTL 255 (exp=0, len=36)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 84) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 53) in
  let s34 = wr(s33, 1058, 53) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 14: valid DiscoverPathMTU yes (exp=0, len=48)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 68) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 118) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 80) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 104) in
  let s40 = wr(s39, 1064, 77) in
  let s41 = wr(s40, 1065, 84) in
  let s42 = wr(s41, 1066, 85) in
  let s43 = wr(s42, 1067, 61) in
  let s44 = wr(s43, 1068, 121) in
  let s45 = wr(s44, 1069, 101) in
  let s46 = wr(s45, 1070, 115) in
  let s47 = wr(s46, 1071, 10) in
  wr(s47, 2048, 48);

// Case 15: valid IPv6FlowLabel inherit (exp=0, len=50)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 73) in
  let s29 = wr(s28, 1053, 80) in
  let s30 = wr(s29, 1054, 118) in
  let s31 = wr(s30, 1055, 54) in
  let s32 = wr(s31, 1056, 70) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 119) in
  let s36 = wr(s35, 1060, 76) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 98) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 108) in
  let s41 = wr(s40, 1065, 61) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 110) in
  let s44 = wr(s43, 1068, 104) in
  let s45 = wr(s44, 1069, 101) in
  let s46 = wr(s45, 1070, 114) in
  let s47 = wr(s46, 1071, 105) in
  let s48 = wr(s47, 1072, 116) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

// Case 16: valid IPv6FlowLabel numeric (exp=0, len=50)
fn load_c16(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 73) in
  let s29 = wr(s28, 1053, 80) in
  let s30 = wr(s29, 1054, 118) in
  let s31 = wr(s30, 1055, 54) in
  let s32 = wr(s31, 1056, 70) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 119) in
  let s36 = wr(s35, 1060, 76) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 98) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 108) in
  let s41 = wr(s40, 1065, 61) in
  let s42 = wr(s41, 1066, 49) in
  let s43 = wr(s42, 1067, 48) in
  let s44 = wr(s43, 1068, 52) in
  let s45 = wr(s44, 1069, 56) in
  let s46 = wr(s45, 1070, 53) in
  let s47 = wr(s46, 1071, 55) in
  let s48 = wr(s47, 1072, 53) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

// Case 17: valid CopyDSCP true (exp=0, len=42)
fn load_c17(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 67) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 121) in
  let s32 = wr(s31, 1056, 68) in
  let s33 = wr(s32, 1057, 83) in
  let s34 = wr(s33, 1058, 67) in
  let s35 = wr(s34, 1059, 80) in
  let s36 = wr(s35, 1060, 61) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 114) in
  let s39 = wr(s38, 1063, 117) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 10) in
  wr(s41, 2048, 42);

// Case 18: valid EncapsulationLimit none (exp=0, len=52)
fn load_c18(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 69) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 112) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 117) in
  let s35 = wr(s34, 1059, 108) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 76) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 109) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 61) in
  let s47 = wr(s46, 1071, 110) in
  let s48 = wr(s47, 1072, 111) in
  let s49 = wr(s48, 1073, 110) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 10) in
  wr(s51, 2048, 52);

// Case 19: valid EncapsulationLimit 4 (exp=0, len=49)
fn load_c19(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 69) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 112) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 117) in
  let s35 = wr(s34, 1059, 108) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 76) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 109) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 61) in
  let s47 = wr(s46, 1071, 52) in
  let s48 = wr(s47, 1072, 10) in
  wr(s48, 2048, 49);

// Case 20: valid full with comments (exp=0, len=240)
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 105) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 10) in
  let s6 = wr(s5, 1030, 91) in
  let s7 = wr(s6, 1031, 78) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 68) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 118) in
  let s13 = wr(s12, 1037, 93) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 78) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 49) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 75) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 100) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 10) in
  let s34 = wr(s33, 1058, 77) in
  let s35 = wr(s34, 1059, 84) in
  let s36 = wr(s35, 1060, 85) in
  let s37 = wr(s36, 1061, 66) in
  let s38 = wr(s37, 1062, 121) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 49) in
  let s44 = wr(s43, 1068, 52) in
  let s45 = wr(s44, 1069, 56) in
  let s46 = wr(s45, 1070, 48) in
  let s47 = wr(s46, 1071, 10) in
  let s48 = wr(s47, 1072, 68) in
  let s49 = wr(s48, 1073, 101) in
  let s50 = wr(s49, 1074, 115) in
  let s51 = wr(s50, 1075, 99) in
  let s52 = wr(s51, 1076, 114) in
  let s53 = wr(s52, 1077, 105) in
  let s54 = wr(s53, 1078, 112) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 105) in
  let s57 = wr(s56, 1081, 111) in
  let s58 = wr(s57, 1082, 110) in
  let s59 = wr(s58, 1083, 61) in
  let s60 = wr(s59, 1084, 54) in
  let s61 = wr(s60, 1085, 105) in
  let s62 = wr(s61, 1086, 110) in
  let s63 = wr(s62, 1087, 52) in
  let s64 = wr(s63, 1088, 10) in
  let s65 = wr(s64, 1089, 59) in
  let s66 = wr(s65, 1090, 32) in
  let s67 = wr(s66, 1091, 116) in
  let s68 = wr(s67, 1092, 110) in
  let s69 = wr(s68, 1093, 10) in
  let s70 = wr(s69, 1094, 91) in
  let s71 = wr(s70, 1095, 84) in
  let s72 = wr(s71, 1096, 117) in
  let s73 = wr(s72, 1097, 110) in
  let s74 = wr(s73, 1098, 110) in
  let s75 = wr(s74, 1099, 101) in
  let s76 = wr(s75, 1100, 108) in
  let s77 = wr(s76, 1101, 93) in
  let s78 = wr(s77, 1102, 10) in
  let s79 = wr(s78, 1103, 76) in
  let s80 = wr(s79, 1104, 111) in
  let s81 = wr(s80, 1105, 99) in
  let s82 = wr(s81, 1106, 97) in
  let s83 = wr(s82, 1107, 108) in
  let s84 = wr(s83, 1108, 61) in
  let s85 = wr(s84, 1109, 49) in
  let s86 = wr(s85, 1110, 48) in
  let s87 = wr(s86, 1111, 46) in
  let s88 = wr(s87, 1112, 48) in
  let s89 = wr(s88, 1113, 46) in
  let s90 = wr(s89, 1114, 48) in
  let s91 = wr(s90, 1115, 46) in
  let s92 = wr(s91, 1116, 49) in
  let s93 = wr(s92, 1117, 10) in
  let s94 = wr(s93, 1118, 82) in
  let s95 = wr(s94, 1119, 101) in
  let s96 = wr(s95, 1120, 109) in
  let s97 = wr(s96, 1121, 111) in
  let s98 = wr(s97, 1122, 116) in
  let s99 = wr(s98, 1123, 101) in
  let s100 = wr(s99, 1124, 61) in
  let s101 = wr(s100, 1125, 49) in
  let s102 = wr(s101, 1126, 48) in
  let s103 = wr(s102, 1127, 46) in
  let s104 = wr(s103, 1128, 48) in
  let s105 = wr(s104, 1129, 46) in
  let s106 = wr(s105, 1130, 48) in
  let s107 = wr(s106, 1131, 46) in
  let s108 = wr(s107, 1132, 50) in
  let s109 = wr(s108, 1133, 10) in
  let s110 = wr(s109, 1134, 84) in
  let s111 = wr(s110, 1135, 79) in
  let s112 = wr(s111, 1136, 83) in
  let s113 = wr(s112, 1137, 61) in
  let s114 = wr(s113, 1138, 105) in
  let s115 = wr(s114, 1139, 110) in
  let s116 = wr(s115, 1140, 104) in
  let s117 = wr(s116, 1141, 101) in
  let s118 = wr(s117, 1142, 114) in
  let s119 = wr(s118, 1143, 105) in
  let s120 = wr(s119, 1144, 116) in
  let s121 = wr(s120, 1145, 10) in
  let s122 = wr(s121, 1146, 84) in
  let s123 = wr(s122, 1147, 84) in
  let s124 = wr(s123, 1148, 76) in
  let s125 = wr(s124, 1149, 61) in
  let s126 = wr(s125, 1150, 50) in
  let s127 = wr(s126, 1151, 53) in
  let s128 = wr(s127, 1152, 53) in
  let s129 = wr(s128, 1153, 10) in
  let s130 = wr(s129, 1154, 68) in
  let s131 = wr(s130, 1155, 105) in
  let s132 = wr(s131, 1156, 115) in
  let s133 = wr(s132, 1157, 99) in
  let s134 = wr(s133, 1158, 111) in
  let s135 = wr(s134, 1159, 118) in
  let s136 = wr(s135, 1160, 101) in
  let s137 = wr(s136, 1161, 114) in
  let s138 = wr(s137, 1162, 80) in
  let s139 = wr(s138, 1163, 97) in
  let s140 = wr(s139, 1164, 116) in
  let s141 = wr(s140, 1165, 104) in
  let s142 = wr(s141, 1166, 77) in
  let s143 = wr(s142, 1167, 84) in
  let s144 = wr(s143, 1168, 85) in
  let s145 = wr(s144, 1169, 61) in
  let s146 = wr(s145, 1170, 110) in
  let s147 = wr(s146, 1171, 111) in
  let s148 = wr(s147, 1172, 10) in
  let s149 = wr(s148, 1173, 73) in
  let s150 = wr(s149, 1174, 80) in
  let s151 = wr(s150, 1175, 118) in
  let s152 = wr(s151, 1176, 54) in
  let s153 = wr(s152, 1177, 70) in
  let s154 = wr(s153, 1178, 108) in
  let s155 = wr(s154, 1179, 111) in
  let s156 = wr(s155, 1180, 119) in
  let s157 = wr(s156, 1181, 76) in
  let s158 = wr(s157, 1182, 97) in
  let s159 = wr(s158, 1183, 98) in
  let s160 = wr(s159, 1184, 101) in
  let s161 = wr(s160, 1185, 108) in
  let s162 = wr(s161, 1186, 61) in
  let s163 = wr(s162, 1187, 105) in
  let s164 = wr(s163, 1188, 110) in
  let s165 = wr(s164, 1189, 104) in
  let s166 = wr(s165, 1190, 101) in
  let s167 = wr(s166, 1191, 114) in
  let s168 = wr(s167, 1192, 105) in
  let s169 = wr(s168, 1193, 116) in
  let s170 = wr(s169, 1194, 10) in
  let s171 = wr(s170, 1195, 67) in
  let s172 = wr(s171, 1196, 111) in
  let s173 = wr(s172, 1197, 112) in
  let s174 = wr(s173, 1198, 121) in
  let s175 = wr(s174, 1199, 68) in
  let s176 = wr(s175, 1200, 83) in
  let s177 = wr(s176, 1201, 67) in
  let s178 = wr(s177, 1202, 80) in
  let s179 = wr(s178, 1203, 61) in
  let s180 = wr(s179, 1204, 49) in
  let s181 = wr(s180, 1205, 10) in
  let s182 = wr(s181, 1206, 69) in
  let s183 = wr(s182, 1207, 110) in
  let s184 = wr(s183, 1208, 99) in
  let s185 = wr(s184, 1209, 97) in
  let s186 = wr(s185, 1210, 112) in
  let s187 = wr(s186, 1211, 115) in
  let s188 = wr(s187, 1212, 117) in
  let s189 = wr(s188, 1213, 108) in
  let s190 = wr(s189, 1214, 97) in
  let s191 = wr(s190, 1215, 116) in
  let s192 = wr(s191, 1216, 105) in
  let s193 = wr(s192, 1217, 111) in
  let s194 = wr(s193, 1218, 110) in
  let s195 = wr(s194, 1219, 76) in
  let s196 = wr(s195, 1220, 105) in
  let s197 = wr(s196, 1221, 109) in
  let s198 = wr(s197, 1222, 105) in
  let s199 = wr(s198, 1223, 116) in
  let s200 = wr(s199, 1224, 61) in
  let s201 = wr(s200, 1225, 52) in
  let s202 = wr(s201, 1226, 10) in
  let s203 = wr(s202, 1227, 73) in
  let s204 = wr(s203, 1228, 110) in
  let s205 = wr(s204, 1229, 100) in
  let s206 = wr(s205, 1230, 101) in
  let s207 = wr(s206, 1231, 112) in
  let s208 = wr(s207, 1232, 101) in
  let s209 = wr(s208, 1233, 110) in
  let s210 = wr(s209, 1234, 100) in
  let s211 = wr(s210, 1235, 101) in
  let s212 = wr(s211, 1236, 110) in
  let s213 = wr(s212, 1237, 116) in
  let s214 = wr(s213, 1238, 61) in
  let s215 = wr(s214, 1239, 48) in
  let s216 = wr(s215, 1240, 10) in
  let s217 = wr(s216, 1241, 65) in
  let s218 = wr(s217, 1242, 115) in
  let s219 = wr(s218, 1243, 115) in
  let s220 = wr(s219, 1244, 105) in
  let s221 = wr(s220, 1245, 103) in
  let s222 = wr(s221, 1246, 110) in
  let s223 = wr(s222, 1247, 84) in
  let s224 = wr(s223, 1248, 111) in
  let s225 = wr(s224, 1249, 76) in
  let s226 = wr(s225, 1250, 111) in
  let s227 = wr(s226, 1251, 111) in
  let s228 = wr(s227, 1252, 112) in
  let s229 = wr(s228, 1253, 98) in
  let s230 = wr(s229, 1254, 97) in
  let s231 = wr(s230, 1255, 99) in
  let s232 = wr(s231, 1256, 107) in
  let s233 = wr(s232, 1257, 61) in
  let s234 = wr(s233, 1258, 102) in
  let s235 = wr(s234, 1259, 97) in
  let s236 = wr(s235, 1260, 108) in
  let s237 = wr(s236, 1261, 115) in
  let s238 = wr(s237, 1262, 101) in
  let s239 = wr(s238, 1263, 10) in
  wr(s239, 2048, 240);

// Case 21: valid CRLF and empty [Tunnel] (exp=0, len=53)
fn load_c21(s:ints, _u:int) -> ints =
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
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 32) in
  let s25 = wr(s24, 1049, 13) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 35) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 13) in
  let s33 = wr(s32, 1057, 10) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 59) in
  let s37 = wr(s36, 1061, 32) in
  let s38 = wr(s37, 1062, 115) in
  let s39 = wr(s38, 1063, 13) in
  let s40 = wr(s39, 1064, 10) in
  let s41 = wr(s40, 1065, 13) in
  let s42 = wr(s41, 1066, 10) in
  let s43 = wr(s42, 1067, 91) in
  let s44 = wr(s43, 1068, 84) in
  let s45 = wr(s44, 1069, 117) in
  let s46 = wr(s45, 1070, 110) in
  let s47 = wr(s46, 1071, 110) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 108) in
  let s50 = wr(s49, 1074, 93) in
  let s51 = wr(s50, 1075, 13) in
  let s52 = wr(s51, 1076, 10) in
  wr(s52, 2048, 53);

// Case 22: empty input (exp=1, len=0)
fn load_c22(s:ints, _u:int) -> ints = wr(s, 2048, 0);

// Case 23: oversized >256 bytes (exp=2, len=272)
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 272);

// Case 24: control NUL byte (exp=3, len=20)
fn load_c24(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 0) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);

// Case 25: control BEL byte (exp=3, len=20)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 7) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);

// Case 26: bare CR (exp=3, len=19)
fn load_c26(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 27: missing [NetDev] only [Tunnel] (exp=4, len=16)
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 84) in
  let s2 = wr(s1, 1026, 117) in
  let s3 = wr(s2, 1027, 110) in
  let s4 = wr(s3, 1028, 110) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 84) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 54) in
  let s14 = wr(s13, 1038, 52) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);

// Case 28: missing [NetDev] comments only (exp=4, len=9)
fn load_c28(s:ints, _u:int) -> ints =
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

// Case 29: empty [NetDev] (exp=4, len=25)
fn load_c29(s:ints, _u:int) -> ints =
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
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 108) in
  let s16 = wr(s15, 1040, 93) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 84) in
  let s19 = wr(s18, 1043, 84) in
  let s20 = wr(s19, 1044, 76) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 54) in
  let s23 = wr(s22, 1047, 52) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 30: unknown section (exp=5, len=14)
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 69) in
  let s3 = wr(s2, 1027, 78) in
  let s4 = wr(s3, 1028, 69) in
  let s5 = wr(s4, 1029, 86) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 93) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 73) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 49) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);

// Case 31: malformed section (exp=5, len=18)
fn load_c31(s:ints, _u:int) -> ints =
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
  let s13 = wr(s12, 1037, 115) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 49) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);

// Case 32: trailing junk after section (exp=5, len=21)
fn load_c32(s:ints, _u:int) -> ints =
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
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 49) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

// Case 33: key before section (exp=5, len=28)
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 78) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 105) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 49) in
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
  let s19 = wr(s18, 1043, 75) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 61) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 34: duplicate [NetDev] (exp=6, len=37)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 78) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 68) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 118) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 75) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 100) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 105) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);

// Case 35: duplicate [Tunnel] (exp=6, len=37)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 91) in
  let s29 = wr(s28, 1053, 84) in
  let s30 = wr(s29, 1054, 117) in
  let s31 = wr(s30, 1055, 110) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 108) in
  let s35 = wr(s34, 1059, 93) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);

// Case 36: unknown key in NetDev (exp=7, len=17)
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
  let s9 = wr(s8, 1033, 70) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 98) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 37: Tunnel key in NetDev (exp=7, len=16)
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
  let s9 = wr(s8, 1033, 84) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 76) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 54) in
  let s14 = wr(s13, 1038, 52) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);

// Case 38: NetDev key in Tunnel (exp=7, len=37)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 75) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 110) in
  let s31 = wr(s30, 1055, 100) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 105) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);

// Case 39: duplicate key in NetDev (exp=8, len=29)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 78) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 109) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 61) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 50) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);

// Case 40: duplicate key in Tunnel (exp=8, len=43)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 84) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 54) in
  let s33 = wr(s32, 1057, 52) in
  let s34 = wr(s33, 1058, 10) in
  let s35 = wr(s34, 1059, 84) in
  let s36 = wr(s35, 1060, 84) in
  let s37 = wr(s36, 1061, 76) in
  let s38 = wr(s37, 1062, 61) in
  let s39 = wr(s38, 1063, 49) in
  let s40 = wr(s39, 1064, 50) in
  let s41 = wr(s40, 1065, 56) in
  let s42 = wr(s41, 1066, 10) in
  wr(s42, 2048, 43);

// Case 41: missing equals (exp=9, len=19)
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
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 42: empty key (exp=9, len=15)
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
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 49) in
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);

// Case 43: empty value (exp=10, len=15)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);

// Case 44: empty value spaces (exp=10, len=20)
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
  let s9 = wr(s8, 1033, 82) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 61) in
  let s16 = wr(s15, 1040, 32) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);

// Case 45: invalid Name too long 16 (exp=11, len=32)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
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
  let s29 = wr(s28, 1053, 99) in
  let s30 = wr(s29, 1054, 100) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);

// Case 46: invalid Kind ipip (exp=11, len=19)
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
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 112) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 47: invalid MTUBytes 67 (exp=11, len=21)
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

// Case 48: invalid MTUBytes 65536 (exp=11, len=24)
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

// Case 49: invalid Local internal space (exp=11, len=43)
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 76) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 108) in
  let s33 = wr(s32, 1057, 61) in
  let s34 = wr(s33, 1058, 49) in
  let s35 = wr(s34, 1059, 48) in
  let s36 = wr(s35, 1060, 46) in
  let s37 = wr(s36, 1061, 48) in
  let s38 = wr(s37, 1062, 32) in
  let s39 = wr(s38, 1063, 48) in
  let s40 = wr(s39, 1064, 46) in
  let s41 = wr(s40, 1065, 49) in
  let s42 = wr(s41, 1066, 10) in
  wr(s42, 2048, 43);

// Case 50: invalid TOS 256 (exp=11, len=36)
fn load_c50(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 79) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 53) in
  let s34 = wr(s33, 1058, 54) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 51: invalid TTL 256 (exp=11, len=36)
fn load_c51(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 84) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 50) in
  let s33 = wr(s32, 1057, 53) in
  let s34 = wr(s33, 1058, 54) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 52: invalid DiscoverPathMTU maybe (exp=11, len=50)
fn load_c52(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 68) in
  let s29 = wr(s28, 1053, 105) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 118) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 80) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 104) in
  let s40 = wr(s39, 1064, 77) in
  let s41 = wr(s40, 1065, 84) in
  let s42 = wr(s41, 1066, 85) in
  let s43 = wr(s42, 1067, 61) in
  let s44 = wr(s43, 1068, 109) in
  let s45 = wr(s44, 1069, 97) in
  let s46 = wr(s45, 1070, 121) in
  let s47 = wr(s46, 1071, 98) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

// Case 53: invalid IPv6FlowLabel 1048576 (exp=11, len=50)
fn load_c53(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 73) in
  let s29 = wr(s28, 1053, 80) in
  let s30 = wr(s29, 1054, 118) in
  let s31 = wr(s30, 1055, 54) in
  let s32 = wr(s31, 1056, 70) in
  let s33 = wr(s32, 1057, 108) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 119) in
  let s36 = wr(s35, 1060, 76) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 98) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 108) in
  let s41 = wr(s40, 1065, 61) in
  let s42 = wr(s41, 1066, 49) in
  let s43 = wr(s42, 1067, 48) in
  let s44 = wr(s43, 1068, 52) in
  let s45 = wr(s44, 1069, 56) in
  let s46 = wr(s45, 1070, 53) in
  let s47 = wr(s46, 1071, 55) in
  let s48 = wr(s47, 1072, 54) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

// Case 54: invalid EncapsulationLimit 256 (exp=11, len=51)
fn load_c54(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 69) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 97) in
  let s32 = wr(s31, 1056, 112) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 117) in
  let s35 = wr(s34, 1059, 108) in
  let s36 = wr(s35, 1060, 97) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 105) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 76) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 109) in
  let s44 = wr(s43, 1068, 105) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 61) in
  let s47 = wr(s46, 1071, 50) in
  let s48 = wr(s47, 1072, 53) in
  let s49 = wr(s48, 1073, 54) in
  let s50 = wr(s49, 1074, 10) in
  wr(s50, 2048, 51);

// Case 55: invalid AssignToLoopback 2 (exp=11, len=47)
fn load_c55(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 49) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 91) in
  let s20 = wr(s19, 1044, 84) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  let s28 = wr(s27, 1052, 65) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 103) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 84) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 76) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 111) in
  let s39 = wr(s38, 1063, 112) in
  let s40 = wr(s39, 1064, 98) in
  let s41 = wr(s40, 1065, 97) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 107) in
  let s44 = wr(s43, 1068, 61) in
  let s45 = wr(s44, 1069, 50) in
  let s46 = wr(s45, 1070, 10) in
  wr(s46, 2048, 47);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2073) in
  let t = rd(s, 2074) in
  let ok = (p == t && t > 0) ? 1 : 0 in
  let err = (ok == 1) ? 0 : (t - p) in
  wr(wr(wr(wr(wr(s, 0, 1397314644), 1, p), 2, t), 3, ok), 4, err);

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
  let t18 = run_case(load_c18(t17, 0), 18, 0) in
  let t19 = run_case(load_c19(t18, 0), 19, 0) in
  let t20 = run_case(load_c20(t19, 0), 20, 0) in
  let t21 = run_case(load_c21(t20, 0), 21, 0) in
  let t22 = run_case(load_c22(t21, 0), 22, 1) in
  let t23 = run_case(load_c23(t22, 0), 23, 2) in
  let t24 = run_case(load_c24(t23, 0), 24, 3) in
  let t25 = run_case(load_c25(t24, 0), 25, 3) in
  let t26 = run_case(load_c26(t25, 0), 26, 3) in
  let t27 = run_case(load_c27(t26, 0), 27, 4) in
  let t28 = run_case(load_c28(t27, 0), 28, 4) in
  let t29 = run_case(load_c29(t28, 0), 29, 4) in
  let t30 = run_case(load_c30(t29, 0), 30, 5) in
  let t31 = run_case(load_c31(t30, 0), 31, 5) in
  let t32 = run_case(load_c32(t31, 0), 32, 5) in
  let t33 = run_case(load_c33(t32, 0), 33, 5) in
  let t34 = run_case(load_c34(t33, 0), 34, 6) in
  let t35 = run_case(load_c35(t34, 0), 35, 6) in
  let t36 = run_case(load_c36(t35, 0), 36, 7) in
  let t37 = run_case(load_c37(t36, 0), 37, 7) in
  let t38 = run_case(load_c38(t37, 0), 38, 7) in
  let t39 = run_case(load_c39(t38, 0), 39, 8) in
  let t40 = run_case(load_c40(t39, 0), 40, 8) in
  let t41 = run_case(load_c41(t40, 0), 41, 9) in
  let t42 = run_case(load_c42(t41, 0), 42, 9) in
  let t43 = run_case(load_c43(t42, 0), 43, 10) in
  let t44 = run_case(load_c44(t43, 0), 44, 10) in
  let t45 = run_case(load_c45(t44, 0), 45, 11) in
  let t46 = run_case(load_c46(t45, 0), 46, 11) in
  let t47 = run_case(load_c47(t46, 0), 47, 11) in
  let t48 = run_case(load_c48(t47, 0), 48, 11) in
  let t49 = run_case(load_c49(t48, 0), 49, 11) in
  let t50 = run_case(load_c50(t49, 0), 50, 11) in
  let t51 = run_case(load_c51(t50, 0), 51, 11) in
  let t52 = run_case(load_c52(t51, 0), 52, 11) in
  let t53 = run_case(load_c53(t52, 0), 53, 11) in
  let t54 = run_case(load_c54(t53, 0), 54, 11) in
  let t55 = run_case(load_c55(t54, 0), 55, 11) in
  finalize(t55);
