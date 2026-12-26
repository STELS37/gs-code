// Pure-GS zero-libc systemd.netdev(5) [NetDev] Kind=dummy INI validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x44554D59 ("DUMY"), pass_count, total_tests=48, ok_flag, err_flag]
//   16..63     : per-test actual error code (0=valid, 1..11=error)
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
fn is_safe_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 6 && h == 14620635) ? 1 : (0));
fn lookup_nd_bit(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 1 : (((l == 4 && h == 2338740) ? 2 : (((l == 8 && h == 22257022) ? 4 : (((l == 10 && h == 20531102) ? 8 : (((l == 11 && h == 30245172) ? 16 : (0))))))))));
fn lookup_nd_typ(h:int, l:int) -> int = ((l == 4 && h == 2420395) ? 10 : (((l == 4 && h == 2338740) ? 11 : (((l == 8 && h == 22257022) ? 12 : (((l == 10 && h == 20531102) ? 13 : (((l == 11 && h == 30245172) ? 14 : (0))))))))));
fn is_dummy_val(h:int, l:int) -> int = ((l == 5 && h == 28837110)) ? 1 : 0;

fn check_value(s:ints, typ:int) -> int =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let maco = rd(s, 2070) in
  let colc = rd(s, 2071) in
  let sp = rd(s, 2072) in
  let bw = rd(s, 2078) in
  (vl <= 0) ? 0 :
  (typ == 10) ? ((bw == 0 && ifo == 1 && vl >= 1 && vl <= 15) ? 1 : 0) :
  (typ == 11) ? ((bw == 0) ? is_dummy_val(vh, vl) : 0) :
  (typ == 12) ? ((bw == 0 && vp == 0 && vd == vl && vd > 0 && vd <= 5 && vn >= 68 && vn <= 65535) ? 1 : 0) :
  (typ == 13) ? ((bw == 0 && maco == 1 && vl == 17 && colc == 5) ? 1 : 0) :
  (typ == 14) ? sp : 0;

fn reset_val(s:ints) -> ints =
  let a = wr(wr(wr(wr(s, 2062, 0), 2063, 0), 2064, 0), 2065, 0) in
  let b = wr(wr(wr(wr(a, 2068, 0), 2069, 1), 2070, 1), 2071, 0) in
  wr(wr(wr(b, 2072, 1), 2077, 0), 2078, 0);

fn push_val_byte(s:ints, b:int) -> ints =
  let vh = rd(s, 2062) in
  let vl = rd(s, 2063) in
  let vd = rd(s, 2064) in
  let vn = rd(s, 2065) in
  let vp = rd(s, 2068) in
  let ifo = rd(s, 2069) in
  let maco = rd(s, 2070) in
  let colc = rd(s, 2071) in
  let sp = rd(s, 2072) in
  let wsp = rd(s, 2077) in
  let bw = rd(s, 2078) in
  let d = is_digit(b) in
  let nvp = (vp == 0 && d == 1) ? 0 : 1 in
  let nvd = (vp == 0 && d == 1) ? (vd + 1) : vd in
  let nvn = (vp == 0 && d == 1 && vn < 1000000) ? (vn * 10 + (b - 48)) : vn in
  let nifo = (ifo == 1 && is_ifname_ch(b) == 1) ? 1 : 0 in
  let nmaco = (maco == 1 && is_mac_ch(b) == 1) ? 1 : 0 in
  let ncolc = (b == 58) ? (colc + 1) : colc in
  let nsp = (sp == 1 && is_safe_print(b) == 1) ? 1 : 0 in
  let nbw = (wsp == 1) ? 1 : bw in
  let a1 = wr(wr(wr(wr(s, 2062, hstep(vh, b)), 2063, vl + 1), 2064, nvd), 2065, nvn) in
  let a2 = wr(wr(wr(wr(a1, 2068, nvp), 2069, nifo), 2070, nmaco), 2071, ncolc) in
  wr(wr(wr(a2, 2072, nsp), 2077, 0), 2078, nbw);

fn finish_kv(s:ints) -> ints =
  let kh = rd(s, 2055) in
  let kl = rd(s, 2056) in
  let vl = rd(s, 2063) in
  (kl <= 0) ? wr(s, 2051, 9) :
  (vl <= 0) ? wr(s, 2051, 10) :
  let kbit = lookup_nd_bit(kh, kl) in
  (kbit == 0) ? wr(s, 2051, 7) :
  let kmask = rd(s, 2058) in
  ((kmask & kbit) != 0) ? wr(s, 2051, 8) :
  let ktyp = lookup_nd_typ(kh, kl) in
  (check_value(s, ktyp) == 0) ? wr(s, 2051, 11) :
  let kvc = rd(s, 2061) in
  wr(wr(wr(s, 2058, kmask | kbit), 2061, kvc + 1), 2053, 0);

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
        ((seen & 1) != 0) ? wr(s0, 2051, 6) :
        wr(wr(wr(s0, 2052, seen | 1), 2054, sid), 2053, 3)) :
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

// Case 0: valid minimal Name+Kind (exp=0, len=32)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 48) in
  let s20 = wr(s19, 1044, 10) in
  let s21 = wr(s20, 1045, 75) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 110) in
  let s24 = wr(s23, 1048, 100) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 100) in
  let s27 = wr(s26, 1051, 117) in
  let s28 = wr(s27, 1052, 109) in
  let s29 = wr(s28, 1053, 109) in
  let s30 = wr(s29, 1054, 121) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);

// Case 1: valid Name single char (exp=0, len=16)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);

// Case 2: valid Name max 15 chars (exp=0, len=30)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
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

// Case 3: valid Name hyphen dot (exp=0, len=22)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 45) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 46) in
  let s20 = wr(s19, 1044, 49) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);

// Case 4: valid Kind dummy (exp=0, len=20)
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
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);

// Case 5: valid MTUBytes min 68 (exp=0, len=21)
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

// Case 6: valid MTUBytes 1500 (exp=0, len=23)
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
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 53) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 7: valid MTUBytes 9000 (exp=0, len=23)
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
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 57) in
  let s19 = wr(s18, 1043, 48) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 8: valid MTUBytes max 65535 (exp=0, len=24)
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

// Case 9: valid MACAddress lower (exp=0, len=38)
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

// Case 10: valid MACAddress upper (exp=0, len=38)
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

// Case 11: valid Description single word (exp=0, len=30)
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
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 111) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 112) in
  let s25 = wr(s24, 1049, 98) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 99) in
  let s28 = wr(s27, 1052, 107) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);

// Case 12: valid Description with spaces (exp=0, len=47)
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
  let s21 = wr(s20, 1045, 86) in
  let s22 = wr(s21, 1046, 105) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 117) in
  let s26 = wr(s25, 1050, 97) in
  let s27 = wr(s26, 1051, 108) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 117) in
  let s31 = wr(s30, 1055, 109) in
  let s32 = wr(s31, 1056, 109) in
  let s33 = wr(s32, 1057, 121) in
  let s34 = wr(s33, 1058, 32) in
  let s35 = wr(s34, 1059, 105) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 114) in
  let s40 = wr(s39, 1064, 102) in
  let s41 = wr(s40, 1065, 97) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 32) in
  let s45 = wr(s44, 1069, 48) in
  let s46 = wr(s45, 1070, 10) in
  wr(s46, 2048, 47);

// Case 13: valid Description punctuation (exp=0, len=48)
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
  let s21 = wr(s20, 1045, 100) in
  let s22 = wr(s21, 1046, 117) in
  let s23 = wr(s22, 1047, 109) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 121) in
  let s26 = wr(s25, 1050, 45) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 102) in
  let s29 = wr(s28, 1053, 32) in
  let s30 = wr(s29, 1054, 40) in
  let s31 = wr(s30, 1055, 105) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 101) in
  let s35 = wr(s34, 1059, 114) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 97) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 47) in
  let s40 = wr(s39, 1064, 116) in
  let s41 = wr(s40, 1065, 101) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 116) in
  let s44 = wr(s43, 1068, 58) in
  let s45 = wr(s44, 1069, 49) in
  let s46 = wr(s45, 1070, 41) in
  let s47 = wr(s46, 1071, 10) in
  wr(s47, 2048, 48);

// Case 14: valid no trailing LF (exp=0, len=20)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 48) in
  wr(s19, 2048, 20);

// Case 15: valid full with comments (exp=0, len=134)
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 100) in
  let s3 = wr(s2, 1027, 117) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 109) in
  let s6 = wr(s5, 1030, 121) in
  let s7 = wr(s6, 1031, 32) in
  let s8 = wr(s7, 1032, 110) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 100) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 118) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 91) in
  let s16 = wr(s15, 1040, 78) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 68) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 118) in
  let s22 = wr(s21, 1046, 93) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 78) in
  let s25 = wr(s24, 1049, 97) in
  let s26 = wr(s25, 1050, 109) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 61) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 100) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 121) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 10) in
  let s38 = wr(s37, 1062, 75) in
  let s39 = wr(s38, 1063, 105) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 100) in
  let s42 = wr(s41, 1066, 32) in
  let s43 = wr(s42, 1067, 61) in
  let s44 = wr(s43, 1068, 32) in
  let s45 = wr(s44, 1069, 100) in
  let s46 = wr(s45, 1070, 117) in
  let s47 = wr(s46, 1071, 109) in
  let s48 = wr(s47, 1072, 109) in
  let s49 = wr(s48, 1073, 121) in
  let s50 = wr(s49, 1074, 10) in
  let s51 = wr(s50, 1075, 59) in
  let s52 = wr(s51, 1076, 32) in
  let s53 = wr(s52, 1077, 109) in
  let s54 = wr(s53, 1078, 116) in
  let s55 = wr(s54, 1079, 117) in
  let s56 = wr(s55, 1080, 32) in
  let s57 = wr(s56, 1081, 38) in
  let s58 = wr(s57, 1082, 32) in
  let s59 = wr(s58, 1083, 109) in
  let s60 = wr(s59, 1084, 97) in
  let s61 = wr(s60, 1085, 99) in
  let s62 = wr(s61, 1086, 10) in
  let s63 = wr(s62, 1087, 77) in
  let s64 = wr(s63, 1088, 84) in
  let s65 = wr(s64, 1089, 85) in
  let s66 = wr(s65, 1090, 66) in
  let s67 = wr(s66, 1091, 121) in
  let s68 = wr(s67, 1092, 116) in
  let s69 = wr(s68, 1093, 101) in
  let s70 = wr(s69, 1094, 115) in
  let s71 = wr(s70, 1095, 61) in
  let s72 = wr(s71, 1096, 49) in
  let s73 = wr(s72, 1097, 53) in
  let s74 = wr(s73, 1098, 48) in
  let s75 = wr(s74, 1099, 48) in
  let s76 = wr(s75, 1100, 10) in
  let s77 = wr(s76, 1101, 77) in
  let s78 = wr(s77, 1102, 65) in
  let s79 = wr(s78, 1103, 67) in
  let s80 = wr(s79, 1104, 65) in
  let s81 = wr(s80, 1105, 100) in
  let s82 = wr(s81, 1106, 100) in
  let s83 = wr(s82, 1107, 114) in
  let s84 = wr(s83, 1108, 101) in
  let s85 = wr(s84, 1109, 115) in
  let s86 = wr(s85, 1110, 115) in
  let s87 = wr(s86, 1111, 61) in
  let s88 = wr(s87, 1112, 53) in
  let s89 = wr(s88, 1113, 50) in
  let s90 = wr(s89, 1114, 58) in
  let s91 = wr(s90, 1115, 53) in
  let s92 = wr(s91, 1116, 52) in
  let s93 = wr(s92, 1117, 58) in
  let s94 = wr(s93, 1118, 48) in
  let s95 = wr(s94, 1119, 48) in
  let s96 = wr(s95, 1120, 58) in
  let s97 = wr(s96, 1121, 97) in
  let s98 = wr(s97, 1122, 98) in
  let s99 = wr(s98, 1123, 58) in
  let s100 = wr(s99, 1124, 99) in
  let s101 = wr(s100, 1125, 100) in
  let s102 = wr(s101, 1126, 58) in
  let s103 = wr(s102, 1127, 101) in
  let s104 = wr(s103, 1128, 102) in
  let s105 = wr(s104, 1129, 10) in
  let s106 = wr(s105, 1130, 68) in
  let s107 = wr(s106, 1131, 101) in
  let s108 = wr(s107, 1132, 115) in
  let s109 = wr(s108, 1133, 99) in
  let s110 = wr(s109, 1134, 114) in
  let s111 = wr(s110, 1135, 105) in
  let s112 = wr(s111, 1136, 112) in
  let s113 = wr(s112, 1137, 116) in
  let s114 = wr(s113, 1138, 105) in
  let s115 = wr(s114, 1139, 111) in
  let s116 = wr(s115, 1140, 110) in
  let s117 = wr(s116, 1141, 61) in
  let s118 = wr(s117, 1142, 67) in
  let s119 = wr(s118, 1143, 111) in
  let s120 = wr(s119, 1144, 114) in
  let s121 = wr(s120, 1145, 101) in
  let s122 = wr(s121, 1146, 32) in
  let s123 = wr(s122, 1147, 100) in
  let s124 = wr(s123, 1148, 117) in
  let s125 = wr(s124, 1149, 109) in
  let s126 = wr(s125, 1150, 109) in
  let s127 = wr(s126, 1151, 121) in
  let s128 = wr(s127, 1152, 32) in
  let s129 = wr(s128, 1153, 108) in
  let s130 = wr(s129, 1154, 105) in
  let s131 = wr(s130, 1155, 110) in
  let s132 = wr(s131, 1156, 107) in
  let s133 = wr(s132, 1157, 10) in
  wr(s133, 2048, 134);

// Case 16: valid CRLF and blank lines (exp=0, len=68)
fn load_c16(s:ints, _u:int) -> ints =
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
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 13) in
  let s24 = wr(s23, 1048, 10) in
  let s25 = wr(s24, 1049, 13) in
  let s26 = wr(s25, 1050, 10) in
  let s27 = wr(s26, 1051, 32) in
  let s28 = wr(s27, 1052, 32) in
  let s29 = wr(s28, 1053, 35) in
  let s30 = wr(s29, 1054, 32) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 111) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 101) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 13) in
  let s39 = wr(s38, 1063, 10) in
  let s40 = wr(s39, 1064, 32) in
  let s41 = wr(s40, 1065, 32) in
  let s42 = wr(s41, 1066, 59) in
  let s43 = wr(s42, 1067, 32) in
  let s44 = wr(s43, 1068, 115) in
  let s45 = wr(s44, 1069, 101) in
  let s46 = wr(s45, 1070, 109) in
  let s47 = wr(s46, 1071, 105) in
  let s48 = wr(s47, 1072, 13) in
  let s49 = wr(s48, 1073, 10) in
  let s50 = wr(s49, 1074, 32) in
  let s51 = wr(s50, 1075, 32) in
  let s52 = wr(s51, 1076, 75) in
  let s53 = wr(s52, 1077, 105) in
  let s54 = wr(s53, 1078, 110) in
  let s55 = wr(s54, 1079, 100) in
  let s56 = wr(s55, 1080, 32) in
  let s57 = wr(s56, 1081, 61) in
  let s58 = wr(s57, 1082, 32) in
  let s59 = wr(s58, 1083, 100) in
  let s60 = wr(s59, 1084, 117) in
  let s61 = wr(s60, 1085, 109) in
  let s62 = wr(s61, 1086, 109) in
  let s63 = wr(s62, 1087, 121) in
  let s64 = wr(s63, 1088, 32) in
  let s65 = wr(s64, 1089, 32) in
  let s66 = wr(s65, 1090, 13) in
  let s67 = wr(s66, 1091, 10) in
  wr(s67, 2048, 68);

// Case 17: valid tabs around equals (exp=0, len=39)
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
  let s13 = wr(s12, 1037, 9) in
  let s14 = wr(s13, 1038, 61) in
  let s15 = wr(s14, 1039, 9) in
  let s16 = wr(s15, 1040, 100) in
  let s17 = wr(s16, 1041, 117) in
  let s18 = wr(s17, 1042, 109) in
  let s19 = wr(s18, 1043, 109) in
  let s20 = wr(s19, 1044, 121) in
  let s21 = wr(s20, 1045, 49) in
  let s22 = wr(s21, 1046, 10) in
  let s23 = wr(s22, 1047, 77) in
  let s24 = wr(s23, 1048, 84) in
  let s25 = wr(s24, 1049, 85) in
  let s26 = wr(s25, 1050, 66) in
  let s27 = wr(s26, 1051, 121) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 9) in
  let s32 = wr(s31, 1056, 61) in
  let s33 = wr(s32, 1057, 9) in
  let s34 = wr(s33, 1058, 49) in
  let s35 = wr(s34, 1059, 52) in
  let s36 = wr(s35, 1060, 48) in
  let s37 = wr(s36, 1061, 48) in
  let s38 = wr(s37, 1062, 10) in
  wr(s38, 2048, 39);

// Case 18: empty input (exp=1, len=0)
fn load_c18(s:ints, _u:int) -> ints = wr(s, 2048, 0);

// Case 19: oversized >256 bytes (exp=2, len=272)
fn load_c19(s:ints, _u:int) -> ints = wr(s, 2048, 272);

// Case 20: control NUL byte (exp=3, len=18)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 0) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);

// Case 21: control BEL byte (exp=3, len=18)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 7) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);

// Case 22: control DEL byte (exp=3, len=25)
fn load_c22(s:ints, _u:int) -> ints =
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
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 107) in
  let s23 = wr(s22, 1047, 127) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 23: bare CR (exp=3, len=17)
fn load_c23(s:ints, _u:int) -> ints =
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 24: comments only missing [NetDev] (exp=4, len=9)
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

// Case 25: empty [NetDev] (exp=4, len=19)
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
  let s9 = wr(s8, 1033, 35) in
  let s10 = wr(s9, 1034, 32) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 111) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 104) in
  let s15 = wr(s14, 1039, 105) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 103) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 26: unknown section (exp=5, len=16)
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 68) in
  let s2 = wr(s1, 1026, 117) in
  let s3 = wr(s2, 1027, 109) in
  let s4 = wr(s3, 1028, 109) in
  let s5 = wr(s4, 1029, 121) in
  let s6 = wr(s5, 1030, 93) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 78) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);

// Case 27: malformed section (exp=5, len=16)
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
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 48) in
  let s15 = wr(s14, 1039, 10) in
  wr(s15, 2048, 16);

// Case 28: trailing junk after section (exp=5, len=23)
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
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 120) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 97) in
  let s14 = wr(s13, 1038, 10) in
  let s15 = wr(s14, 1039, 78) in
  let s16 = wr(s15, 1040, 97) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 61) in
  let s20 = wr(s19, 1044, 100) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  wr(s22, 2048, 23);

// Case 29: key before section (exp=5, len=28)
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 78) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 48) in
  let s7 = wr(s6, 1031, 10) in
  let s8 = wr(s7, 1032, 91) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 68) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 118) in
  let s15 = wr(s14, 1039, 93) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 75) in
  let s18 = wr(s17, 1042, 105) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 100) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 109) in
  let s25 = wr(s24, 1049, 109) in
  let s26 = wr(s25, 1050, 121) in
  let s27 = wr(s26, 1051, 10) in
  wr(s27, 2048, 28);

// Case 30: duplicate [NetDev] (exp=6, len=37)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 91) in
  let s18 = wr(s17, 1042, 78) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 68) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 118) in
  let s24 = wr(s23, 1048, 93) in
  let s25 = wr(s24, 1049, 10) in
  let s26 = wr(s25, 1050, 75) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 110) in
  let s29 = wr(s28, 1053, 100) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 100) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 109) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 121) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);

// Case 31: unknown key Foo (exp=7, len=17)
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
  let s9 = wr(s8, 1033, 70) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 61) in
  let s13 = wr(s12, 1037, 98) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 32: unknown key Mode (exp=7, len=21)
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

// Case 33: duplicate key Name (exp=8, len=25)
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
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 97) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 78) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 109) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 61) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 49) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 34: duplicate key Kind (exp=8, len=31)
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
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 10) in
  let s20 = wr(s19, 1044, 75) in
  let s21 = wr(s20, 1045, 105) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 100) in
  let s24 = wr(s23, 1048, 61) in
  let s25 = wr(s24, 1049, 100) in
  let s26 = wr(s25, 1050, 117) in
  let s27 = wr(s26, 1051, 109) in
  let s28 = wr(s27, 1052, 109) in
  let s29 = wr(s28, 1053, 121) in
  let s30 = wr(s29, 1054, 10) in
  wr(s30, 2048, 31);

// Case 35: duplicate key MTUBytes (exp=8, len=37)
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
  let s9 = wr(s8, 1033, 77) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 66) in
  let s13 = wr(s12, 1037, 121) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 49) in
  let s19 = wr(s18, 1043, 53) in
  let s20 = wr(s19, 1044, 48) in
  let s21 = wr(s20, 1045, 48) in
  let s22 = wr(s21, 1046, 10) in
  let s23 = wr(s22, 1047, 77) in
  let s24 = wr(s23, 1048, 84) in
  let s25 = wr(s24, 1049, 85) in
  let s26 = wr(s25, 1050, 66) in
  let s27 = wr(s26, 1051, 121) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 61) in
  let s32 = wr(s31, 1056, 57) in
  let s33 = wr(s32, 1057, 48) in
  let s34 = wr(s33, 1058, 48) in
  let s35 = wr(s34, 1059, 48) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);

// Case 36: missing equals (exp=9, len=17)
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
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 48) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);

// Case 37: empty key (exp=9, len=13)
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
  let s9 = wr(s8, 1033, 61) in
  let s10 = wr(s9, 1034, 100) in
  let s11 = wr(s10, 1035, 48) in
  let s12 = wr(s11, 1036, 10) in
  wr(s12, 2048, 13);

// Case 38: empty value (exp=10, len=15)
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
  let s14 = wr(s13, 1038, 10) in
  wr(s14, 2048, 15);

// Case 39: empty value spaces (exp=10, len=25)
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
  let s21 = wr(s20, 1045, 32) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 32) in
  let s24 = wr(s23, 1048, 10) in
  wr(s24, 2048, 25);

// Case 40: invalid Name too long 16 (exp=11, len=32)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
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

// Case 41: invalid Name internal space (exp=11, len=20)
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
  let s14 = wr(s13, 1038, 100) in
  let s15 = wr(s14, 1039, 117) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 32) in
  let s18 = wr(s17, 1042, 48) in
  let s19 = wr(s18, 1043, 10) in
  wr(s19, 2048, 20);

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

// Case 43: invalid Kind veth (exp=11, len=19)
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
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 105) in
  let s11 = wr(s10, 1035, 110) in
  let s12 = wr(s11, 1036, 100) in
  let s13 = wr(s12, 1037, 61) in
  let s14 = wr(s13, 1038, 118) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 104) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);

// Case 44: invalid MTUBytes 67 (exp=11, len=21)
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
  let s19 = wr(s18, 1043, 55) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);

// Case 45: invalid MTUBytes 65536 (exp=11, len=24)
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

// Case 46: invalid MACAddress bad char (exp=11, len=38)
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
  let s34 = wr(s33, 1058, 58) in
  let s35 = wr(s34, 1059, 122) in
  let s36 = wr(s35, 1060, 122) in
  let s37 = wr(s36, 1061, 10) in
  wr(s37, 2048, 38);

// Case 47: invalid MACAddress short (exp=11, len=35)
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

fn finalize(s:ints) -> ints =
  let p = rd(s, 2073) in
  let t = rd(s, 2074) in
  let ok = (p == t && t > 0) ? 1 : 0 in
  let err = (ok == 1) ? 0 : (t - p) in
  wr(wr(wr(wr(wr(s, 0, 1146441049), 1, p), 2, t), 3, ok), 4, err);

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
  let t23 = run_case(load_c23(t22, 0), 23, 3) in
  let t24 = run_case(load_c24(t23, 0), 24, 4) in
  let t25 = run_case(load_c25(t24, 0), 25, 4) in
  let t26 = run_case(load_c26(t25, 0), 26, 5) in
  let t27 = run_case(load_c27(t26, 0), 27, 5) in
  let t28 = run_case(load_c28(t27, 0), 28, 5) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 6) in
  let t31 = run_case(load_c31(t30, 0), 31, 7) in
  let t32 = run_case(load_c32(t31, 0), 32, 7) in
  let t33 = run_case(load_c33(t32, 0), 33, 8) in
  let t34 = run_case(load_c34(t33, 0), 34, 8) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 9) in
  let t37 = run_case(load_c37(t36, 0), 37, 9) in
  let t38 = run_case(load_c38(t37, 0), 38, 10) in
  let t39 = run_case(load_c39(t38, 0), 39, 10) in
  let t40 = run_case(load_c40(t39, 0), 40, 11) in
  let t41 = run_case(load_c41(t40, 0), 41, 11) in
  let t42 = run_case(load_c42(t41, 0), 42, 11) in
  let t43 = run_case(load_c43(t42, 0), 43, 11) in
  let t44 = run_case(load_c44(t43, 0), 44, 11) in
  let t45 = run_case(load_c45(t44, 0), 45, 11) in
  let t46 = run_case(load_c46(t45, 0), 46, 11) in
  let t47 = run_case(load_c47(t46, 0), 47, 11) in
  finalize(t47);
