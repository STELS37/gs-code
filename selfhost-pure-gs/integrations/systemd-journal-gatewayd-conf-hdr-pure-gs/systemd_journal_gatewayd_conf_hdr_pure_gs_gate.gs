// Pure-GS zero-libc systemd-journal-gatewayd(8) INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x47574159 ("GWAY"), pass_count, total_tests=56, ok_flag, err_flag]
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
fn is_path_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 95 || b == 46 || b == 45 || b == 47) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_bind_ch(b:int) -> int =
  let c = is_alnum(b) + ((b == 46 || b == 58 || b == 45 || b == 95 || b == 91 || b == 93 || b == 42) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 7 && h == 32770353) ? 1 : (((l == 3 && h == 83163) ? 2 : (0))));
fn lookup_gw_bit(h:int, l:int) -> int = ((l == 10 && h == 9058074) ? 1 : (((l == 11 && h == 32013084) ? 2 : (((l == 9 && h == 3753613) ? 4 : (((l == 10 && h == 15618548) ? 8 : (((l == 11 && h == 8902901) ? 16 : (0))))))))));
fn lookup_gw_typ(h:int, l:int) -> int = ((l == 10 && h == 9058074) ? 10 : (((l == 11 && h == 32013084) ? 11 : (((l == 9 && h == 3753613) ? 12 : (((l == 10 && h == 15618548) ? 13 : (((l == 11 && h == 8902901) ? 14 : (0))))))))));
fn lookup_tls_bit(h:int, l:int) -> int = ((l == 13 && h == 13894044) ? 1 : (((l == 21 && h == 5800337) ? 2 : (((l == 22 && h == 24311718) ? 4 : (((l == 17 && h == 9215867) ? 8 : (0))))))));
fn lookup_tls_typ(h:int, l:int) -> int = ((l == 13 && h == 13894044) ? 12 : (((l == 21 && h == 5800337) ? 12 : (((l == 22 && h == 24311718) ? 12 : (((l == 17 && h == 9215867) ? 14 : (0))))))));
fn is_bool_val(h:int, l:int) -> int = ((l == 1 && h == 48) || (l == 1 && h == 49) || (l == 3 && h == 119527) || (l == 2 && h == 3521) || (l == 4 && h == 3569038) || (l == 5 && h == 30087537)) ? 1 : 0;

fn check_value(s:ints, typ:int) -> int =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ap = rd(s, 2069) in
  let bo = rd(s, 2070) in
  let fs = rd(s, 2071) in
  let sl = rd(s, 2072) in
  let sd = rd(s, 2075) in
  let dd = rd(s, 2076) in
  let bw = rd(s, 2078) in
  let end_dd = (sl == 2 && sd == 2) ? 1 : 0 in
  (vl <= 0 || bw == 1) ? 0 :
  (typ == 10) ? ((vp == 0 && vd == vl && vd > 0 && vd <= 5 && vn >= 1 && vn <= 65535) ? 1 : 0) :
  (typ == 11) ? bo :
  (typ == 12) ? ((ap == 1 && fs == 1 && dd == 0 && end_dd == 0) ? 1 : 0) :
  (typ == 13) ? ((vp == 0 && vd == vl && vd > 0 && vd <= 7 && vn >= 1 && vn <= 1000000) ? 1 : 0) :
  (typ == 14) ? is_bool_val(vh, vl) : 0;

fn reset_val(s:ints) -> ints =
  let a = wr(wr(wr(wr(s, 2062, 0), 2063, 0), 2064, 0), 2065, 0) in
  let b = wr(wr(wr(wr(a, 2068, 0), 2069, 1), 2070, 1), 2071, 0) in
  wr(wr(wr(wr(b, 2072, 0), 2075, 0), 2076, 0), 2077, 0);

fn reset_val2(s:ints) -> ints =
  wr(reset_val(s), 2078, 0);

fn push_val_byte(s:ints, b:int) -> ints =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ap = rd(s, 2069) in
  let bo = rd(s, 2070) in
  let fs = rd(s, 2071) in
  let sl = rd(s, 2072) in
  let sd = rd(s, 2075) in
  let dd = rd(s, 2076) in
  let wsp = rd(s, 2077) in
  let bw = rd(s, 2078) in
  let d = is_digit(b) in
  let nvp = (vp == 0 && d == 1) ? 0 : 1 in
  let nvd = (vp == 0 && d == 1) ? (vd + 1) : vd in
  let nvn = (vp == 0 && d == 1 && vn < 10000000) ? (vn * 10 + (b - 48)) : vn in
  let nap = (ap == 1 && is_path_ch(b) == 1) ? 1 : 0 in
  let nbo = (bo == 1 && is_bind_ch(b) == 1) ? 1 : 0 in
  let nfs = (vl == 0) ? ((b == 47) ? 1 : 0) : fs in
  let ndd = (b == 47 && sl == 2 && sd == 2) ? 1 : dd in
  let nsl = (b == 47) ? 0 : (sl + 1) in
  let nsd = (b == 47) ? 0 : ((b == 46) ? (sd + 1) : sd) in
  let nbw = (wsp == 1) ? 1 : bw in
  let a1 = wr(wr(wr(wr(s, 2062, hstep(vh, b)), 2063, vl + 1), 2064, nvd), 2065, nvn) in
  let a2 = wr(wr(wr(wr(a1, 2068, nvp), 2069, nap), 2070, nbo), 2071, nfs) in
  let a3 = wr(wr(wr(wr(a2, 2072, nsl), 2075, nsd), 2076, ndd), 2077, 0) in
  wr(a3, 2078, nbw);

fn finish_kv(s:ints) -> ints =
  let csec = rd(s, 2054) in
  let kh = rd(s, 2055) in
  let kl = rd(s, 2056) in
  let vl = rd(s, 2063) in
  (kl <= 0) ? wr(s, 2051, 9) :
  (vl <= 0) ? wr(s, 2051, 10) :
  let kbit = (csec == 1) ? lookup_gw_bit(kh, kl) : lookup_tls_bit(kh, kl) in
  (kbit == 0) ? wr(s, 2051, 7) :
  let kslot = (csec == 1) ? 2058 : 2059 in
  let kmask = rd(s, kslot) in
  ((kmask & kbit) != 0) ? wr(s, 2051, 8) :
  let ktyp = (csec == 1) ? lookup_gw_typ(kh, kl) : lookup_tls_typ(kh, kl) in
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
     (b == 61) ? wr(reset_val2(s0), 2053, 6) :
     wr(wr(s0, 2055, hstep(kh, b)), 2056, kl + 1)) :
  (st == 5) ?
    ((eol == 1) ? wr(s0, 2051, 9) :
     (ws == 1) ? s0 :
     (b == 61) ? wr(reset_val2(s0), 2053, 6) :
     wr(s0, 2051, 9)) :
  (st == 6) ?
    ((eol == 1) ? wr(s0, 2051, 10) :
     (ws == 1) ? s0 :
     push_val_byte(wr(s0, 2053, 7), b)) :
  ((eol == 1) ? finish_kv(s0) : ((ws == 1) ? wr(s0, 2077, 1) : push_val_byte(s0, b)));

fn reset_state(s:ints) -> ints =
  let a = wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0) in
  let b = wr(wr(wr(wr(wr(a, 2056, 0), 2057, 0), 2058, 0), 2059, 0), 2061, 0) in
  reset_val2(b);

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

// Case 0: valid minimal ListenPort (exp=0, len=27)
fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 57) in
  let s23 = wr(s22, 1047, 53) in
  let s24 = wr(s23, 1048, 51) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);

// Case 1: valid port 1 (exp=0, len=23)
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 2: valid port 65535 (exp=0, len=27)
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 54) in
  let s22 = wr(s21, 1046, 53) in
  let s23 = wr(s22, 1047, 53) in
  let s24 = wr(s23, 1048, 51) in
  let s25 = wr(s24, 1049, 53) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);

// Case 3: valid BindAddress ipv4 (exp=0, len=32)
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 66) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 65) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 49) in
  let s23 = wr(s22, 1047, 50) in
  let s24 = wr(s23, 1048, 55) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 48) in
  let s27 = wr(s26, 1051, 46) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 46) in
  let s30 = wr(s29, 1054, 49) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);

// Case 4: valid BindAddress ipv6 bracket (exp=0, len=28)
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 66) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 65) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 91) in
  let s23 = wr(s22, 1047, 58) in
  let s24 = wr(s23, 1048, 58) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 93) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 5: valid BindAddress wildcard (exp=0, len=30)
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 66) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 65) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 46) in
  let s24 = wr(s23, 1048, 48) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 48) in
  let s27 = wr(s26, 1051, 46) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);

// Case 6: valid BindAddress hostname (exp=0, len=36)
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 66) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 65) in
  let s15 = wr(s14, 1039, 100) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 106) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 110) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 46) in
  let s30 = wr(s29, 1054, 108) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 99) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 108) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 7: valid StateFile abs (exp=0, len=60)
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 118) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 108) in
  let s26 = wr(s25, 1050, 105) in
  let s27 = wr(s26, 1051, 98) in
  let s28 = wr(s27, 1052, 47) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 121) in
  let s31 = wr(s30, 1055, 115) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 100) in
  let s36 = wr(s35, 1060, 47) in
  let s37 = wr(s36, 1061, 106) in
  let s38 = wr(s37, 1062, 111) in
  let s39 = wr(s38, 1063, 117) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 97) in
  let s43 = wr(s42, 1067, 108) in
  let s44 = wr(s43, 1068, 45) in
  let s45 = wr(s44, 1069, 103) in
  let s46 = wr(s45, 1070, 97) in
  let s47 = wr(s46, 1071, 116) in
  let s48 = wr(s47, 1072, 101) in
  let s49 = wr(s48, 1073, 119) in
  let s50 = wr(s49, 1074, 97) in
  let s51 = wr(s50, 1075, 121) in
  let s52 = wr(s51, 1076, 100) in
  let s53 = wr(s52, 1077, 46) in
  let s54 = wr(s53, 1078, 115) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 97) in
  let s57 = wr(s56, 1081, 116) in
  let s58 = wr(s57, 1082, 101) in
  let s59 = wr(s58, 1083, 10) in
  wr(s59, 2048, 60);

// Case 8: valid StateFile double-dot in filename (exp=0, len=36)
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 117) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 106) in
  let s26 = wr(s25, 1050, 103) in
  let s27 = wr(s26, 1051, 119) in
  let s28 = wr(s27, 1052, 46) in
  let s29 = wr(s28, 1053, 46) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 97) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 9: valid MaxEntries 1 (exp=0, len=23)
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 120) in
  let s13 = wr(s12, 1037, 69) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 10: valid MaxEntries 1000000 (exp=0, len=29)
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 120) in
  let s13 = wr(s12, 1037, 69) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 48) in
  let s24 = wr(s23, 1048, 48) in
  let s25 = wr(s24, 1049, 48) in
  let s26 = wr(s25, 1050, 48) in
  let s27 = wr(s26, 1051, 48) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);

// Case 11: valid AllowRemote yes (exp=0, len=26)
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 121) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 115) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);

// Case 12: valid AllowRemote no (exp=0, len=25)
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 13: valid AllowRemote true (exp=0, len=27)
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 117) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);

// Case 14: valid AllowRemote false (exp=0, len=28)
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 102) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 15: valid AllowRemote 0 and MaxEntries (exp=0, len=39)
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 77) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 69) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 53) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 48) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);

// Case 16: valid AllowRemote 1 no trailing LF (exp=0, len=23)
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 49) in
  wr(s22, 2048, 23);

// Case 17: valid full Gateway+TLS with comments (exp=0, len=215)
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 10) in
  let s4 = wr(s3, 1028, 91) in
  let s5 = wr(s4, 1029, 71) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 119) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 121) in
  let s12 = wr(s11, 1036, 93) in
  let s13 = wr(s12, 1037, 10) in
  let s14 = wr(s13, 1038, 76) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 80) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 57) in
  let s27 = wr(s26, 1051, 53) in
  let s28 = wr(s27, 1052, 51) in
  let s29 = wr(s28, 1053, 49) in
  let s30 = wr(s29, 1054, 10) in
  let s31 = wr(s30, 1055, 66) in
  let s32 = wr(s31, 1056, 105) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 100) in
  let s35 = wr(s34, 1059, 65) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 100) in
  let s38 = wr(s37, 1062, 114) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 48) in
  let s44 = wr(s43, 1068, 46) in
  let s45 = wr(s44, 1069, 48) in
  let s46 = wr(s45, 1070, 46) in
  let s47 = wr(s46, 1071, 48) in
  let s48 = wr(s47, 1072, 46) in
  let s49 = wr(s48, 1073, 48) in
  let s50 = wr(s49, 1074, 10) in
  let s51 = wr(s50, 1075, 59) in
  let s52 = wr(s51, 1076, 32) in
  let s53 = wr(s52, 1077, 115) in
  let s54 = wr(s53, 1078, 10) in
  let s55 = wr(s54, 1079, 83) in
  let s56 = wr(s55, 1080, 116) in
  let s57 = wr(s56, 1081, 97) in
  let s58 = wr(s57, 1082, 116) in
  let s59 = wr(s58, 1083, 101) in
  let s60 = wr(s59, 1084, 70) in
  let s61 = wr(s60, 1085, 105) in
  let s62 = wr(s61, 1086, 108) in
  let s63 = wr(s62, 1087, 101) in
  let s64 = wr(s63, 1088, 61) in
  let s65 = wr(s64, 1089, 47) in
  let s66 = wr(s65, 1090, 114) in
  let s67 = wr(s66, 1091, 117) in
  let s68 = wr(s67, 1092, 110) in
  let s69 = wr(s68, 1093, 47) in
  let s70 = wr(s69, 1094, 103) in
  let s71 = wr(s70, 1095, 10) in
  let s72 = wr(s71, 1096, 77) in
  let s73 = wr(s72, 1097, 97) in
  let s74 = wr(s73, 1098, 120) in
  let s75 = wr(s74, 1099, 69) in
  let s76 = wr(s75, 1100, 110) in
  let s77 = wr(s76, 1101, 116) in
  let s78 = wr(s77, 1102, 114) in
  let s79 = wr(s78, 1103, 105) in
  let s80 = wr(s79, 1104, 101) in
  let s81 = wr(s80, 1105, 115) in
  let s82 = wr(s81, 1106, 61) in
  let s83 = wr(s82, 1107, 49) in
  let s84 = wr(s83, 1108, 48) in
  let s85 = wr(s84, 1109, 48) in
  let s86 = wr(s85, 1110, 48) in
  let s87 = wr(s86, 1111, 48) in
  let s88 = wr(s87, 1112, 10) in
  let s89 = wr(s88, 1113, 65) in
  let s90 = wr(s89, 1114, 108) in
  let s91 = wr(s90, 1115, 108) in
  let s92 = wr(s91, 1116, 111) in
  let s93 = wr(s92, 1117, 119) in
  let s94 = wr(s93, 1118, 82) in
  let s95 = wr(s94, 1119, 101) in
  let s96 = wr(s95, 1120, 109) in
  let s97 = wr(s96, 1121, 111) in
  let s98 = wr(s97, 1122, 116) in
  let s99 = wr(s98, 1123, 101) in
  let s100 = wr(s99, 1124, 61) in
  let s101 = wr(s100, 1125, 121) in
  let s102 = wr(s101, 1126, 101) in
  let s103 = wr(s102, 1127, 115) in
  let s104 = wr(s103, 1128, 10) in
  let s105 = wr(s104, 1129, 10) in
  let s106 = wr(s105, 1130, 91) in
  let s107 = wr(s106, 1131, 84) in
  let s108 = wr(s107, 1132, 76) in
  let s109 = wr(s108, 1133, 83) in
  let s110 = wr(s109, 1134, 93) in
  let s111 = wr(s110, 1135, 10) in
  let s112 = wr(s111, 1136, 83) in
  let s113 = wr(s112, 1137, 101) in
  let s114 = wr(s113, 1138, 114) in
  let s115 = wr(s114, 1139, 118) in
  let s116 = wr(s115, 1140, 101) in
  let s117 = wr(s116, 1141, 114) in
  let s118 = wr(s117, 1142, 75) in
  let s119 = wr(s118, 1143, 101) in
  let s120 = wr(s119, 1144, 121) in
  let s121 = wr(s120, 1145, 70) in
  let s122 = wr(s121, 1146, 105) in
  let s123 = wr(s122, 1147, 108) in
  let s124 = wr(s123, 1148, 101) in
  let s125 = wr(s124, 1149, 61) in
  let s126 = wr(s125, 1150, 47) in
  let s127 = wr(s126, 1151, 107) in
  let s128 = wr(s127, 1152, 46) in
  let s129 = wr(s128, 1153, 112) in
  let s130 = wr(s129, 1154, 101) in
  let s131 = wr(s130, 1155, 109) in
  let s132 = wr(s131, 1156, 10) in
  let s133 = wr(s132, 1157, 83) in
  let s134 = wr(s133, 1158, 101) in
  let s135 = wr(s134, 1159, 114) in
  let s136 = wr(s135, 1160, 118) in
  let s137 = wr(s136, 1161, 101) in
  let s138 = wr(s137, 1162, 114) in
  let s139 = wr(s138, 1163, 67) in
  let s140 = wr(s139, 1164, 101) in
  let s141 = wr(s140, 1165, 114) in
  let s142 = wr(s141, 1166, 116) in
  let s143 = wr(s142, 1167, 105) in
  let s144 = wr(s143, 1168, 102) in
  let s145 = wr(s144, 1169, 105) in
  let s146 = wr(s145, 1170, 99) in
  let s147 = wr(s146, 1171, 97) in
  let s148 = wr(s147, 1172, 116) in
  let s149 = wr(s148, 1173, 101) in
  let s150 = wr(s149, 1174, 70) in
  let s151 = wr(s150, 1175, 105) in
  let s152 = wr(s151, 1176, 108) in
  let s153 = wr(s152, 1177, 101) in
  let s154 = wr(s153, 1178, 61) in
  let s155 = wr(s154, 1179, 47) in
  let s156 = wr(s155, 1180, 99) in
  let s157 = wr(s156, 1181, 46) in
  let s158 = wr(s157, 1182, 112) in
  let s159 = wr(s158, 1183, 101) in
  let s160 = wr(s159, 1184, 109) in
  let s161 = wr(s160, 1185, 10) in
  let s162 = wr(s161, 1186, 84) in
  let s163 = wr(s162, 1187, 114) in
  let s164 = wr(s163, 1188, 117) in
  let s165 = wr(s164, 1189, 115) in
  let s166 = wr(s165, 1190, 116) in
  let s167 = wr(s166, 1191, 101) in
  let s168 = wr(s167, 1192, 100) in
  let s169 = wr(s168, 1193, 67) in
  let s170 = wr(s169, 1194, 101) in
  let s171 = wr(s170, 1195, 114) in
  let s172 = wr(s171, 1196, 116) in
  let s173 = wr(s172, 1197, 105) in
  let s174 = wr(s173, 1198, 102) in
  let s175 = wr(s174, 1199, 105) in
  let s176 = wr(s175, 1200, 99) in
  let s177 = wr(s176, 1201, 97) in
  let s178 = wr(s177, 1202, 116) in
  let s179 = wr(s178, 1203, 101) in
  let s180 = wr(s179, 1204, 70) in
  let s181 = wr(s180, 1205, 105) in
  let s182 = wr(s181, 1206, 108) in
  let s183 = wr(s182, 1207, 101) in
  let s184 = wr(s183, 1208, 61) in
  let s185 = wr(s184, 1209, 47) in
  let s186 = wr(s185, 1210, 97) in
  let s187 = wr(s186, 1211, 46) in
  let s188 = wr(s187, 1212, 112) in
  let s189 = wr(s188, 1213, 101) in
  let s190 = wr(s189, 1214, 109) in
  let s191 = wr(s190, 1215, 10) in
  let s192 = wr(s191, 1216, 82) in
  let s193 = wr(s192, 1217, 101) in
  let s194 = wr(s193, 1218, 113) in
  let s195 = wr(s194, 1219, 117) in
  let s196 = wr(s195, 1220, 105) in
  let s197 = wr(s196, 1221, 114) in
  let s198 = wr(s197, 1222, 101) in
  let s199 = wr(s198, 1223, 67) in
  let s200 = wr(s199, 1224, 108) in
  let s201 = wr(s200, 1225, 105) in
  let s202 = wr(s201, 1226, 101) in
  let s203 = wr(s202, 1227, 110) in
  let s204 = wr(s203, 1228, 116) in
  let s205 = wr(s204, 1229, 67) in
  let s206 = wr(s205, 1230, 101) in
  let s207 = wr(s206, 1231, 114) in
  let s208 = wr(s207, 1232, 116) in
  let s209 = wr(s208, 1233, 61) in
  let s210 = wr(s209, 1234, 116) in
  let s211 = wr(s210, 1235, 114) in
  let s212 = wr(s211, 1236, 117) in
  let s213 = wr(s212, 1237, 101) in
  let s214 = wr(s213, 1238, 10) in
  wr(s214, 2048, 215);

// Case 18: valid CRLF and spaces (exp=0, len=90)
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 13) in
  let s10 = wr(s9, 1034, 10) in
  let s11 = wr(s10, 1035, 32) in
  let s12 = wr(s11, 1036, 32) in
  let s13 = wr(s12, 1037, 76) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 115) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 80) in
  let s20 = wr(s19, 1044, 111) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 32) in
  let s26 = wr(s25, 1050, 56) in
  let s27 = wr(s26, 1051, 48) in
  let s28 = wr(s27, 1052, 56) in
  let s29 = wr(s28, 1053, 48) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 32) in
  let s32 = wr(s31, 1056, 13) in
  let s33 = wr(s32, 1057, 10) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 32) in
  let s36 = wr(s35, 1060, 35) in
  let s37 = wr(s36, 1061, 32) in
  let s38 = wr(s37, 1062, 99) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 109) in
  let s41 = wr(s40, 1065, 109) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 110) in
  let s44 = wr(s43, 1068, 116) in
  let s45 = wr(s44, 1069, 13) in
  let s46 = wr(s45, 1070, 10) in
  let s47 = wr(s46, 1071, 32) in
  let s48 = wr(s47, 1072, 32) in
  let s49 = wr(s48, 1073, 59) in
  let s50 = wr(s49, 1074, 32) in
  let s51 = wr(s50, 1075, 115) in
  let s52 = wr(s51, 1076, 101) in
  let s53 = wr(s52, 1077, 109) in
  let s54 = wr(s53, 1078, 105) in
  let s55 = wr(s54, 1079, 13) in
  let s56 = wr(s55, 1080, 10) in
  let s57 = wr(s56, 1081, 13) in
  let s58 = wr(s57, 1082, 10) in
  let s59 = wr(s58, 1083, 91) in
  let s60 = wr(s59, 1084, 84) in
  let s61 = wr(s60, 1085, 76) in
  let s62 = wr(s61, 1086, 83) in
  let s63 = wr(s62, 1087, 93) in
  let s64 = wr(s63, 1088, 13) in
  let s65 = wr(s64, 1089, 10) in
  let s66 = wr(s65, 1090, 82) in
  let s67 = wr(s66, 1091, 101) in
  let s68 = wr(s67, 1092, 113) in
  let s69 = wr(s68, 1093, 117) in
  let s70 = wr(s69, 1094, 105) in
  let s71 = wr(s70, 1095, 114) in
  let s72 = wr(s71, 1096, 101) in
  let s73 = wr(s72, 1097, 67) in
  let s74 = wr(s73, 1098, 108) in
  let s75 = wr(s74, 1099, 105) in
  let s76 = wr(s75, 1100, 101) in
  let s77 = wr(s76, 1101, 110) in
  let s78 = wr(s77, 1102, 116) in
  let s79 = wr(s78, 1103, 67) in
  let s80 = wr(s79, 1104, 101) in
  let s81 = wr(s80, 1105, 114) in
  let s82 = wr(s81, 1106, 116) in
  let s83 = wr(s82, 1107, 32) in
  let s84 = wr(s83, 1108, 61) in
  let s85 = wr(s84, 1109, 32) in
  let s86 = wr(s85, 1110, 110) in
  let s87 = wr(s86, 1111, 111) in
  let s88 = wr(s87, 1112, 13) in
  let s89 = wr(s88, 1113, 10) in
  wr(s89, 2048, 90);

// Case 19: valid empty optional TLS section (exp=0, len=33)
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 57) in
  let s23 = wr(s22, 1047, 53) in
  let s24 = wr(s23, 1048, 51) in
  let s25 = wr(s24, 1049, 49) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 91) in
  let s28 = wr(s27, 1052, 84) in
  let s29 = wr(s28, 1053, 76) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 93) in
  let s32 = wr(s31, 1056, 10) in
  wr(s32, 2048, 33);

// Case 20: empty input (exp=1, len=0)
fn load_c20(s:ints, _u:int) -> ints = wr(s, 2048, 0);

// Case 21: oversized >256 bytes (exp=2, len=272)
fn load_c21(s:ints, _u:int) -> ints = wr(s, 2048, 272);

// Case 22: control NUL byte (exp=3, len=25)
fn load_c22(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 0) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 23: control BEL byte (exp=3, len=25)
fn load_c23(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 7) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 24: bare CR before char (exp=3, len=24)
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 13) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

// Case 25: missing [Gateway] only TLS (exp=4, len=28)
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 84) in
  let s2 = wr(s1, 1026, 76) in
  let s3 = wr(s2, 1027, 83) in
  let s4 = wr(s3, 1028, 93) in
  let s5 = wr(s4, 1029, 10) in
  let s6 = wr(s5, 1030, 82) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 113) in
  let s9 = wr(s8, 1033, 117) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 67) in
  let s14 = wr(s13, 1038, 108) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 110) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 67) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 61) in
  let s24 = wr(s23, 1048, 121) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 26: missing [Gateway] comments only (exp=4, len=28)
fn load_c26(s:ints, _u:int) -> ints =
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
  let s17 = wr(s16, 1041, 59) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 104) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 27: empty [Gateway] section (exp=4, len=38)
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 91) in
  let s11 = wr(s10, 1035, 84) in
  let s12 = wr(s11, 1036, 76) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 93) in
  let s15 = wr(s14, 1039, 10) in
  let s16 = wr(s15, 1040, 82) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 113) in
  let s19 = wr(s18, 1043, 117) in
  let s20 = wr(s19, 1044, 105) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 67) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 67) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 61) in
  let s34 = wr(s33, 1058, 121) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 28: unknown section (exp=5, len=24)
fn load_c28(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 85) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 107) in
  let s4 = wr(s3, 1028, 110) in
  let s5 = wr(s4, 1029, 111) in
  let s6 = wr(s5, 1030, 119) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

// Case 29: malformed section missing bracket (exp=5, len=23)
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 10) in
  let s9 = wr(s8, 1033, 76) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 80) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 56) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 30: trailing junk after section (exp=5, len=30)
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 32) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 120) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 10) in
  let s16 = wr(s15, 1040, 76) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 80) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 114) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 61) in
  let s27 = wr(s26, 1051, 56) in
  let s28 = wr(s27, 1052, 48) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);

// Case 31: key before section (exp=5, len=38)
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 105) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 80) in
  let s7 = wr(s6, 1031, 111) in
  let s8 = wr(s7, 1032, 114) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 61) in
  let s11 = wr(s10, 1035, 56) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 10) in
  let s14 = wr(s13, 1038, 91) in
  let s15 = wr(s14, 1039, 71) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 119) in
  let s20 = wr(s19, 1044, 97) in
  let s21 = wr(s20, 1045, 121) in
  let s22 = wr(s21, 1046, 93) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 77) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 120) in
  let s27 = wr(s26, 1051, 69) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 49) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 32: duplicate [Gateway] (exp=6, len=48)
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 71) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 119) in
  let s30 = wr(s29, 1054, 97) in
  let s31 = wr(s30, 1055, 121) in
  let s32 = wr(s31, 1056, 93) in
  let s33 = wr(s32, 1057, 10) in
  let s34 = wr(s33, 1058, 77) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 120) in
  let s37 = wr(s36, 1061, 69) in
  let s38 = wr(s37, 1062, 110) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 115) in
  let s44 = wr(s43, 1068, 61) in
  let s45 = wr(s44, 1069, 49) in
  let s46 = wr(s45, 1070, 48) in
  let s47 = wr(s46, 1071, 10) in
  wr(s47, 2048, 48);

// Case 33: duplicate [TLS] (exp=6, len=36)
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 91) in
  let s31 = wr(s30, 1055, 84) in
  let s32 = wr(s31, 1056, 76) in
  let s33 = wr(s32, 1057, 83) in
  let s34 = wr(s33, 1058, 93) in
  let s35 = wr(s34, 1059, 10) in
  wr(s35, 2048, 36);

// Case 34: unknown key in Gateway (exp=7, len=23)
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 85) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 107) in
  let s13 = wr(s12, 1037, 110) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 119) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 75) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 121) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 35: TLS key in Gateway (exp=7, len=32)
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 82) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 113) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 67) in
  let s18 = wr(s17, 1042, 108) in
  let s19 = wr(s18, 1043, 105) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 67) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 116) in
  let s27 = wr(s26, 1051, 61) in
  let s28 = wr(s27, 1052, 121) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);

// Case 36: Gateway key in TLS (exp=7, len=45)
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 110) in
  let s36 = wr(s35, 1060, 80) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 114) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 61) in
  let s41 = wr(s40, 1065, 52) in
  let s42 = wr(s41, 1066, 52) in
  let s43 = wr(s42, 1067, 51) in
  let s44 = wr(s43, 1068, 10) in
  wr(s44, 2048, 45);

// Case 37: duplicate key in Gateway (exp=8, len=39)
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 76) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 80) in
  let s31 = wr(s30, 1055, 111) in
  let s32 = wr(s31, 1056, 114) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 61) in
  let s35 = wr(s34, 1059, 52) in
  let s36 = wr(s35, 1060, 52) in
  let s37 = wr(s36, 1061, 51) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);

// Case 38: duplicate key in TLS (exp=8, len=73)
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 82) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 113) in
  let s33 = wr(s32, 1057, 117) in
  let s34 = wr(s33, 1058, 105) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 67) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 105) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 116) in
  let s43 = wr(s42, 1067, 67) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 114) in
  let s46 = wr(s45, 1070, 116) in
  let s47 = wr(s46, 1071, 61) in
  let s48 = wr(s47, 1072, 121) in
  let s49 = wr(s48, 1073, 101) in
  let s50 = wr(s49, 1074, 115) in
  let s51 = wr(s50, 1075, 10) in
  let s52 = wr(s51, 1076, 82) in
  let s53 = wr(s52, 1077, 101) in
  let s54 = wr(s53, 1078, 113) in
  let s55 = wr(s54, 1079, 117) in
  let s56 = wr(s55, 1080, 105) in
  let s57 = wr(s56, 1081, 114) in
  let s58 = wr(s57, 1082, 101) in
  let s59 = wr(s58, 1083, 67) in
  let s60 = wr(s59, 1084, 108) in
  let s61 = wr(s60, 1085, 105) in
  let s62 = wr(s61, 1086, 101) in
  let s63 = wr(s62, 1087, 110) in
  let s64 = wr(s63, 1088, 116) in
  let s65 = wr(s64, 1089, 67) in
  let s66 = wr(s65, 1090, 101) in
  let s67 = wr(s66, 1091, 114) in
  let s68 = wr(s67, 1092, 116) in
  let s69 = wr(s68, 1093, 61) in
  let s70 = wr(s69, 1094, 110) in
  let s71 = wr(s70, 1095, 111) in
  let s72 = wr(s71, 1096, 10) in
  wr(s72, 2048, 73);

// Case 39: missing equals (exp=9, len=24)
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

// Case 40: empty key (exp=9, len=14)
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 61) in
  let s11 = wr(s10, 1035, 56) in
  let s12 = wr(s11, 1036, 48) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);

// Case 41: empty value (exp=10, len=22)
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);

// Case 42: empty value spaces (exp=10, len=24)
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);

// Case 43: invalid port 0 (exp=11, len=23)
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 44: invalid port 65536 (exp=11, len=27)
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 54) in
  let s22 = wr(s21, 1046, 53) in
  let s23 = wr(s22, 1047, 53) in
  let s24 = wr(s23, 1048, 51) in
  let s25 = wr(s24, 1049, 54) in
  let s26 = wr(s25, 1050, 10) in
  wr(s26, 2048, 27);

// Case 45: invalid port alpha (exp=11, len=26)
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 104) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);

// Case 46: invalid MaxEntries 0 (exp=11, len=23)
fn load_c46(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 120) in
  let s13 = wr(s12, 1037, 69) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 47: invalid MaxEntries 1000001 (exp=11, len=29)
fn load_c47(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 77) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 120) in
  let s13 = wr(s12, 1037, 69) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 48) in
  let s24 = wr(s23, 1048, 48) in
  let s25 = wr(s24, 1049, 48) in
  let s26 = wr(s25, 1050, 48) in
  let s27 = wr(s26, 1051, 49) in
  let s28 = wr(s27, 1052, 10) in
  wr(s28, 2048, 29);

// Case 48: invalid AllowRemote maybe (exp=11, len=28)
fn load_c48(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 65) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 108) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 119) in
  let s15 = wr(s14, 1039, 82) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 109) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 121) in
  let s25 = wr(s24, 1049, 98) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 49: invalid RequireClientCert 2 (exp=11, len=50)
fn load_c49(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 82) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 113) in
  let s33 = wr(s32, 1057, 117) in
  let s34 = wr(s33, 1058, 105) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 67) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 105) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 110) in
  let s42 = wr(s41, 1066, 116) in
  let s43 = wr(s42, 1067, 67) in
  let s44 = wr(s43, 1068, 101) in
  let s45 = wr(s44, 1069, 114) in
  let s46 = wr(s45, 1070, 116) in
  let s47 = wr(s46, 1071, 61) in
  let s48 = wr(s47, 1072, 50) in
  let s49 = wr(s48, 1073, 10) in
  wr(s49, 2048, 50);

// Case 50: invalid StateFile relative (exp=11, len=34)
fn load_c50(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 118) in
  let s21 = wr(s20, 1045, 97) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 47) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 105) in
  let s26 = wr(s25, 1050, 98) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 97) in
  let s31 = wr(s30, 1055, 116) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 10) in
  wr(s33, 2048, 34);

// Case 51: invalid StateFile dotdot mid (exp=11, len=39)
fn load_c51(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 118) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 46) in
  let s27 = wr(s26, 1051, 47) in
  let s28 = wr(s27, 1052, 101) in
  let s29 = wr(s28, 1053, 116) in
  let s30 = wr(s29, 1054, 99) in
  let s31 = wr(s30, 1055, 47) in
  let s32 = wr(s31, 1056, 112) in
  let s33 = wr(s32, 1057, 97) in
  let s34 = wr(s33, 1058, 115) in
  let s35 = wr(s34, 1059, 115) in
  let s36 = wr(s35, 1060, 119) in
  let s37 = wr(s36, 1061, 100) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);

// Case 52: invalid StateFile dotdot end (exp=11, len=28)
fn load_c52(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 105) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 47) in
  let s21 = wr(s20, 1045, 118) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 46) in
  let s26 = wr(s25, 1050, 46) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 53: invalid ServerKeyFile dotdot (exp=11, len=58)
fn load_c53(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 114) in
  let s33 = wr(s32, 1057, 118) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 75) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 121) in
  let s39 = wr(s38, 1063, 70) in
  let s40 = wr(s39, 1064, 105) in
  let s41 = wr(s40, 1065, 108) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 61) in
  let s44 = wr(s43, 1068, 47) in
  let s45 = wr(s44, 1069, 101) in
  let s46 = wr(s45, 1070, 116) in
  let s47 = wr(s46, 1071, 99) in
  let s48 = wr(s47, 1072, 47) in
  let s49 = wr(s48, 1073, 46) in
  let s50 = wr(s49, 1074, 46) in
  let s51 = wr(s50, 1075, 47) in
  let s52 = wr(s51, 1076, 107) in
  let s53 = wr(s52, 1077, 46) in
  let s54 = wr(s53, 1078, 112) in
  let s55 = wr(s54, 1079, 101) in
  let s56 = wr(s55, 1080, 109) in
  let s57 = wr(s56, 1081, 10) in
  wr(s57, 2048, 58);

// Case 54: invalid ServerCertificateFile rel (exp=11, len=61)
fn load_c54(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 114) in
  let s33 = wr(s32, 1057, 118) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 67) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 114) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 105) in
  let s41 = wr(s40, 1065, 102) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 99) in
  let s44 = wr(s43, 1068, 97) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 70) in
  let s48 = wr(s47, 1072, 105) in
  let s49 = wr(s48, 1073, 108) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 61) in
  let s52 = wr(s51, 1076, 99) in
  let s53 = wr(s52, 1077, 101) in
  let s54 = wr(s53, 1078, 114) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 46) in
  let s57 = wr(s56, 1081, 112) in
  let s58 = wr(s57, 1082, 101) in
  let s59 = wr(s58, 1083, 109) in
  let s60 = wr(s59, 1084, 10) in
  wr(s60, 2048, 61);

// Case 55: invalid TrustedCertificateFile ws (exp=11, len=66)
fn load_c55(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 71) in
  let s2 = wr(s1, 1026, 97) in
  let s3 = wr(s2, 1027, 116) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 119) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 121) in
  let s8 = wr(s7, 1032, 93) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 111) in
  let s18 = wr(s17, 1042, 114) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 61) in
  let s21 = wr(s20, 1045, 56) in
  let s22 = wr(s21, 1046, 48) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 91) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 76) in
  let s27 = wr(s26, 1051, 83) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 84) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 67) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 114) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 105) in
  let s42 = wr(s41, 1066, 102) in
  let s43 = wr(s42, 1067, 105) in
  let s44 = wr(s43, 1068, 99) in
  let s45 = wr(s44, 1069, 97) in
  let s46 = wr(s45, 1070, 116) in
  let s47 = wr(s46, 1071, 101) in
  let s48 = wr(s47, 1072, 70) in
  let s49 = wr(s48, 1073, 105) in
  let s50 = wr(s49, 1074, 108) in
  let s51 = wr(s50, 1075, 101) in
  let s52 = wr(s51, 1076, 61) in
  let s53 = wr(s52, 1077, 47) in
  let s54 = wr(s53, 1078, 101) in
  let s55 = wr(s54, 1079, 116) in
  let s56 = wr(s55, 1080, 99) in
  let s57 = wr(s56, 1081, 47) in
  let s58 = wr(s57, 1082, 97) in
  let s59 = wr(s58, 1083, 32) in
  let s60 = wr(s59, 1084, 98) in
  let s61 = wr(s60, 1085, 46) in
  let s62 = wr(s61, 1086, 112) in
  let s63 = wr(s62, 1087, 101) in
  let s64 = wr(s63, 1088, 109) in
  let s65 = wr(s64, 1089, 10) in
  wr(s65, 2048, 66);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2073) in
  let t = rd(s, 2074) in
  let ok = (p == t && t > 0) ? 1 : 0 in
  let err = (ok == 1) ? 0 : (t - p) in
  wr(wr(wr(wr(wr(s, 0, 1196900697), 1, p), 2, t), 3, ok), 4, err);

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
  let t20 = run_case(load_c20(t19, 0), 20, 1) in
  let t21 = run_case(load_c21(t20, 0), 21, 2) in
  let t22 = run_case(load_c22(t21, 0), 22, 3) in
  let t23 = run_case(load_c23(t22, 0), 23, 3) in
  let t24 = run_case(load_c24(t23, 0), 24, 3) in
  let t25 = run_case(load_c25(t24, 0), 25, 4) in
  let t26 = run_case(load_c26(t25, 0), 26, 4) in
  let t27 = run_case(load_c27(t26, 0), 27, 4) in
  let t28 = run_case(load_c28(t27, 0), 28, 5) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 5) in
  let t31 = run_case(load_c31(t30, 0), 31, 5) in
  let t32 = run_case(load_c32(t31, 0), 32, 6) in
  let t33 = run_case(load_c33(t32, 0), 33, 6) in
  let t34 = run_case(load_c34(t33, 0), 34, 7) in
  let t35 = run_case(load_c35(t34, 0), 35, 7) in
  let t36 = run_case(load_c36(t35, 0), 36, 7) in
  let t37 = run_case(load_c37(t36, 0), 37, 8) in
  let t38 = run_case(load_c38(t37, 0), 38, 8) in
  let t39 = run_case(load_c39(t38, 0), 39, 9) in
  let t40 = run_case(load_c40(t39, 0), 40, 9) in
  let t41 = run_case(load_c41(t40, 0), 41, 10) in
  let t42 = run_case(load_c42(t41, 0), 42, 10) in
  let t43 = run_case(load_c43(t42, 0), 43, 11) in
  let t44 = run_case(load_c44(t43, 0), 44, 11) in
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
