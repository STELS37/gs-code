// Pure-GS zero-libc Jest jest.config.json validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4A455354 ("JEST"), pass_count, total_tests=48, ok_flag, err_flag]
//   16..63     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch JSON input buffer (max 256 bytes)
//   2048..2095 : FSM state slots
//   2100..2115 : container stack (1=obj, 2=arr)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 10 || b == 13) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_hex(b:int) -> int = ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn is_esc(b:int) -> int = (b == 34 || b == 92 || b == 47 || b == 98 || b == 102 || b == 110 || b == 114 || b == 116) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_bit(h:int, l:int) -> int = (l == 7 && h == 4336432) ? 1 : ((l == 6 && h == 26538445) ? 2 : ((l == 15 && h == 9048456) ? 4 : ((l == 9 && h == 28342732) ? 8 : ((l == 22 && h == 12144645) ? 16 : ((l == 9 && h == 30557082) ? 32 : ((l == 16 && h == 18726652) ? 64 : ((l == 15 && h == 13815285) ? 128 : ((l == 17 && h == 14474834) ? 256 : ((l == 17 && h == 17837113) ? 512 : ((l == 18 && h == 12241763) ? 1024 : ((l == 7 && h == 15688328) ? 2048 : ((l == 10 && h == 8355474) ? 4096 : (0)))))))))))));
fn lookup_typ(h:int, l:int) -> int = (l == 7 && h == 4336432) ? 1 : ((l == 6 && h == 26538445) ? 1 : ((l == 15 && h == 9048456) ? 1 : ((l == 9 && h == 28342732) ? 2 : ((l == 22 && h == 12144645) ? 2 : ((l == 9 && h == 30557082) ? 3 : ((l == 16 && h == 18726652) ? 3 : ((l == 15 && h == 13815285) ? 4 : ((l == 17 && h == 14474834) ? 1 : ((l == 17 && h == 17837113) ? 3 : ((l == 18 && h == 12241763) ? 2 : ((l == 7 && h == 15688328) ? 4 : ((l == 10 && h == 8355474) ? 5 : (0)))))))))))));

fn after_val_mode(s:ints) -> int =
  let d = rd(s, 2052) in
  (d == 0) ? 8 : ((rd(s, 2100 + d - 1) == 1) ? 4 : 5);

fn enter_val_type_chk(s:ints, kind:int) -> int =
  let d = rd(s, 2052) in
  let tv = rd(s, 2065) in
  let typ = rd(s, 2058) in
  (d == 0) ? ((kind == 3) ? 0 : 5) :
  (d == 1 && tv == 1) ?
    ((typ == 1) ? ((kind == 1) ? 0 : 8) :
     (typ == 2) ? ((kind == 2) ? 0 : 8) :
     (typ == 3) ? ((kind == 3) ? 0 : 8) :
     (typ == 4) ? ((kind == 4) ? 0 : 8) :
     (typ == 5) ? ((kind == 1 || kind == 5) ? 0 : 8) : 0) :
  (d == 2 && typ == 2 && rd(s, 2101) == 2) ?
    ((kind == 1) ? 0 : 8) :
  0;

fn start_val(s:ints, b:int) -> ints =
  let d = rd(s, 2052) in
  (b == 123) ?
    (let tc = enter_val_type_chk(s, 3) in
     (tc != 0) ? wr(s, 2051, tc) :
     (d >= 8) ? wr(s, 2051, 9) :
     wr(wr(wr(wr(s, 2100 + d, 1), 2052, d + 1), 2053, 2), 2065, 0)) :
  (b == 91) ?
    (let tc = enter_val_type_chk(s, 2) in
     (tc != 0) ? wr(s, 2051, tc) :
     (d >= 8) ? wr(s, 2051, 9) :
     wr(wr(wr(wr(s, 2100 + d, 2), 2052, d + 1), 2053, 0), 2065, 0)) :
  (b == 34) ?
    (let tc = enter_val_type_chk(s, 1) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 1), 2059, 0), 2060, 0)) :
  (b == 116) ?
    (let tc = enter_val_type_chk(s, 4) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 6), 2061, 1), 2062, 1)) :
  (b == 102) ?
    (let tc = enter_val_type_chk(s, 4) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 6), 2061, 2), 2062, 1)) :
  (b == 110) ?
    (let tc = enter_val_type_chk(s, 6) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 6), 2061, 3), 2062, 1)) :
  (b == 45) ?
    (let tc = enter_val_type_chk(s, 5) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 7), 2063, 0), 2064, 1)) :
  (b == 48) ?
    (let tc = enter_val_type_chk(s, 5) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 7), 2063, 1), 2064, 0)) :
  (b >= 49 && b <= 57) ?
    (let tc = enter_val_type_chk(s, 5) in
     (tc != 0) ? wr(s, 2051, tc) :
     wr(wr(wr(s, 2053, 7), 2063, 2), 2064, 0)) :
  wr(s, 2051, 4);

fn finish_num_chk(s:ints) -> int =
  let d = rd(s, 2052) in
  let tv = rd(s, 2065) in
  let typ = rd(s, 2058) in
  let nf = rd(s, 2064) in
  (d == 1 && tv == 1 && typ == 5 && nf == 1) ? 8 : 0;

fn expected_lit_char(kind:int, idx:int) -> int =
  (kind == 1) ? ((idx == 1) ? 114 : ((idx == 2) ? 117 : ((idx == 3) ? 101 : 0))) :
  (kind == 2) ? ((idx == 1) ? 97 : ((idx == 2) ? 108 : ((idx == 3) ? 115 : ((idx == 4) ? 101 : 0)))) :
  ((idx == 1) ? 117 : ((idx == 2) ? 108 : ((idx == 3) ? 108 : 0)));

fn lit_len(kind:int) -> int = (kind == 2) ? 5 : 4;

fn close_c_set_mode(s:ints) -> ints =
  wr(s, 2053, (rd(s, 2052) == 0) ? 8 : ((rd(s, 2100 + rd(s, 2052) - 1) == 1) ? 4 : 5));

fn close_container(s:ints, expect_kind:int) -> ints =
  let ok = (rd(s, 2052) > 0 && rd(s, 2100 + rd(s, 2052) - 1) == expect_kind) ? 1 : 0 in
  (ok == 0) ? wr(s, 2051, 4) :
  close_c_set_mode(wr(wr(s, 2052, rd(s, 2052) - 1), 2065, 0));

fn finish_key(s:ints) -> ints =
  let d = rd(s, 2052) in
  (d != 1) ? wr(s, 2053, 3) :
  let kh = rd(s, 2056) in
  let kl = rd(s, 2057) in
  let bit = lookup_bit(kh, kl) in
  (bit == 0) ? wr(s, 2051, 6) :
  let seen = rd(s, 2055) in
  ((seen & bit) != 0) ? wr(s, 2051, 7) :
  let typ = lookup_typ(kh, kl) in
  wr(wr(wr(wr(s, 2055, seen | bit), 2058, typ), 2065, 1), 2053, 3);

fn step_byte(s:ints, i:int, len:int) -> ints =
  let err = rd(s, 2051) in
  (i >= len || err != 0) ? s :
  let b = rdi(s, i) in
  let m = rd(s, 2053) in
  (m == 1) ?
    (let er = rd(s, 2060) in
     (er == 1) ?
       ((b == 117) ? wr(s, 2060, 5) : ((is_esc(b) == 1) ? wr(s, 2060, 0) : wr(s, 2051, 11))) :
     (er >= 2) ?
       ((is_hex(b) == 1) ? wr(s, 2060, (er == 2) ? 0 : (er - 1)) : wr(s, 2051, 11)) :
     (b < 32) ? wr(s, 2051, 3) :
     (b == 92) ? wr(s, 2060, 1) :
     (b == 34) ?
       ((rd(s, 2059) == 1) ? finish_key(s) : wr(wr(s, 2053, after_val_mode(s)), 2065, 0)) :
     ((rd(s, 2059) == 1) ? wr(wr(s, 2056, hstep(rd(s, 2056), b)), 2057, rd(s, 2057) + 1) : s)) :
  (m == 6) ?
    (let lk = rd(s, 2061) in
     let li = rd(s, 2062) in
     let ec = expected_lit_char(lk, li) in
     (b != ec) ? wr(s, 2051, 4) :
     (li + 1 == lit_len(lk)) ? wr(wr(s, 2053, after_val_mode(s)), 2065, 0) :
     wr(s, 2062, li + 1)) :
  (m == 7) ?
    (let ns = rd(s, 2063) in
     (ns == 0) ?
       ((b == 48) ? wr(s, 2063, 1) : ((b >= 49 && b <= 57) ? wr(s, 2063, 2) : wr(s, 2051, 4))) :
     (ns == 2 && is_digit(b) == 1) ? s :
     (ns == 4 && is_digit(b) == 1) ? s :
     (ns == 7 && is_digit(b) == 1) ? s :
     (ns == 3) ? ((is_digit(b) == 1) ? wr(s, 2063, 4) : wr(s, 2051, 4)) :
     (ns == 5) ? (((b == 43 || b == 45) ? wr(s, 2063, 6) : ((is_digit(b) == 1) ? wr(s, 2063, 7) : wr(s, 2051, 4)))) :
     (ns == 6) ? ((is_digit(b) == 1) ? wr(s, 2063, 7) : wr(s, 2051, 4)) :
     ((ns == 1 || ns == 2) && b == 46) ? wr(wr(s, 2063, 3), 2064, 1) :
     ((ns == 1 || ns == 2 || ns == 4) && (b == 101 || b == 69)) ? wr(wr(s, 2063, 5), 2064, 1) :
     (let ft = finish_num_chk(s) in
      (ft != 0) ? wr(s, 2051, ft) :
      let nm = after_val_mode(s) in
      let s1 = wr(wr(s, 2053, nm), 2065, 0) in
      (is_ws(b) == 1) ? s1 :
      (b == 44) ? ((nm == 4) ? wr(s1, 2053, 9) : ((nm == 5) ? wr(s1, 2053, 10) : wr(s1, 2051, 4))) :
      (b == 125 && nm == 4) ? close_container(s1, 1) :
      (b == 93 && nm == 5) ? close_container(s1, 2) :
      wr(s1, 2051, 4))) :
  (is_ws(b) == 1) ? s :
  (b < 32) ? wr(s, 2051, 3) :
  (m == 8) ? wr(s, 2051, 4) :
  (m == 0) ?
    ((b == 93 && rd(s, 2052) > 0 && rd(s, 2100 + rd(s, 2052) - 1) == 2) ? close_container(s, 2) : start_val(s, b)) :
  (m == 10) ?
    ((b == 93) ? wr(s, 2051, 10) : start_val(s, b)) :
  (m == 2) ?
    ((b == 125) ? close_container(s, 1) :
     (b == 34) ? wr(wr(wr(wr(wr(s, 2053, 1), 2059, 1), 2060, 0), 2056, 0), 2057, 0) :
     wr(s, 2051, 4)) :
  (m == 9) ?
    ((b == 125) ? wr(s, 2051, 10) :
     (b == 34) ? wr(wr(wr(wr(wr(s, 2053, 1), 2059, 1), 2060, 0), 2056, 0), 2057, 0) :
     wr(s, 2051, 4)) :
  (m == 3) ?
    ((b == 58) ? wr(s, 2053, 0) : wr(s, 2051, 4)) :
  (m == 4) ?
    ((b == 44) ? wr(s, 2053, 9) :
     (b == 125) ? close_container(s, 1) :
     wr(s, 2051, 4)) :
  ((b == 44) ? wr(s, 2053, 10) :
   (b == 93) ? close_container(s, 2) :
   wr(s, 2051, 4));

fn reset_state(s:ints) -> ints =
  let a = wr(wr(wr(wr(wr(s, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0) in
  let b = wr(wr(wr(wr(wr(a, 2056, 0), 2057, 0), 2058, 0), 2059, 0), 2060, 0) in
  wr(wr(wr(wr(wr(b, 2061, 0), 2062, 0), 2063, 0), 2064, 0), 2065, 0);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  (rd(r1, 2053) != 8 || rd(r1, 2052) != 0) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2070) in
  let t = rd(v, 2071) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2070, np), 2071, t + 1);

fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 125) in
  wr(s1, 2048, 2);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 45) in
  let s14 = wr(s13, 1038, 106) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 34) in
  let s19 = wr(s18, 1043, 125) in
  wr(s19, 2048, 20);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 118) in
  let s9 = wr(s8, 1033, 105) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 111) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 109) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 116) in
  let s17 = wr(s16, 1041, 34) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 34) in
  let s20 = wr(s19, 1044, 110) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 125) in
  wr(s25, 2048, 26);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 36) in
  let s3 = wr(s2, 1027, 115) in
  let s4 = wr(s3, 1028, 99) in
  let s5 = wr(s4, 1029, 104) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 109) in
  let s8 = wr(s7, 1032, 97) in
  let s9 = wr(s8, 1033, 34) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 104) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 47) in
  let s19 = wr(s18, 1043, 47) in
  let s20 = wr(s19, 1044, 106) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 106) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 46) in
  let s27 = wr(s26, 1051, 105) in
  let s28 = wr(s27, 1052, 111) in
  let s29 = wr(s28, 1053, 47) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 99) in
  let s32 = wr(s31, 1056, 104) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 115) in
  let s37 = wr(s36, 1061, 47) in
  let s38 = wr(s37, 1062, 99) in
  let s39 = wr(s38, 1063, 111) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 102) in
  let s42 = wr(s41, 1066, 105) in
  let s43 = wr(s42, 1067, 103) in
  let s44 = wr(s43, 1068, 46) in
  let s45 = wr(s44, 1069, 106) in
  let s46 = wr(s45, 1070, 115) in
  let s47 = wr(s46, 1071, 111) in
  let s48 = wr(s47, 1072, 110) in
  let s49 = wr(s48, 1073, 34) in
  let s50 = wr(s49, 1074, 125) in
  wr(s50, 2048, 51);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 67) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 103) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 34) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 114) in
  let s21 = wr(s20, 1045, 117) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 44) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 118) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 114) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 111) in
  let s30 = wr(s29, 1054, 115) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 34) in
  let s33 = wr(s32, 1057, 58) in
  let s34 = wr(s33, 1058, 102) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 108) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 101) in
  let s39 = wr(s38, 1063, 125) in
  wr(s39, 2048, 40);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 103) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 68) in
  let s11 = wr(s10, 1035, 105) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 99) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 121) in
  let s19 = wr(s18, 1043, 34) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 34) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 111) in
  let s24 = wr(s23, 1048, 118) in
  let s25 = wr(s24, 1049, 101) in
  let s26 = wr(s25, 1050, 114) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 103) in
  let s29 = wr(s28, 1053, 101) in
  let s30 = wr(s29, 1054, 34) in
  let s31 = wr(s30, 1055, 125) in
  wr(s31, 2048, 32);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 120) in
  let s5 = wr(s4, 1029, 87) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 107) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 52) in
  let s15 = wr(s14, 1039, 125) in
  wr(s15, 2048, 16);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 120) in
  let s5 = wr(s4, 1029, 87) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 107) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 53) in
  let s16 = wr(s15, 1040, 48) in
  let s17 = wr(s16, 1041, 37) in
  let s18 = wr(s17, 1042, 34) in
  let s19 = wr(s18, 1043, 125) in
  wr(s19, 2048, 20);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 77) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 104) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 91) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 42) in
  let s16 = wr(s15, 1040, 42) in
  let s17 = wr(s16, 1041, 47) in
  let s18 = wr(s17, 1042, 42) in
  let s19 = wr(s18, 1043, 46) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 116) in
  let s24 = wr(s23, 1048, 46) in
  let s25 = wr(s24, 1049, 116) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 34) in
  let s28 = wr(s27, 1052, 93) in
  let s29 = wr(s28, 1053, 125) in
  wr(s29, 2048, 30);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 80) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 104) in
  let s10 = wr(s9, 1034, 73) in
  let s11 = wr(s10, 1035, 103) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 111) in
  let s14 = wr(s13, 1038, 114) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 80) in
  let s17 = wr(s16, 1041, 97) in
  let s18 = wr(s17, 1042, 116) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 114) in
  let s22 = wr(s21, 1046, 110) in
  let s23 = wr(s22, 1047, 115) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 91) in
  let s27 = wr(s26, 1051, 34) in
  let s28 = wr(s27, 1052, 47) in
  let s29 = wr(s28, 1053, 110) in
  let s30 = wr(s29, 1054, 111) in
  let s31 = wr(s30, 1055, 100) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 95) in
  let s34 = wr(s33, 1058, 109) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 100) in
  let s37 = wr(s36, 1061, 117) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 47) in
  let s42 = wr(s41, 1066, 34) in
  let s43 = wr(s42, 1067, 44) in
  let s44 = wr(s43, 1068, 34) in
  let s45 = wr(s44, 1069, 47) in
  let s46 = wr(s45, 1070, 100) in
  let s47 = wr(s46, 1071, 105) in
  let s48 = wr(s47, 1072, 115) in
  let s49 = wr(s48, 1073, 116) in
  let s50 = wr(s49, 1074, 47) in
  let s51 = wr(s50, 1075, 34) in
  let s52 = wr(s51, 1076, 93) in
  let s53 = wr(s52, 1077, 125) in
  wr(s53, 2048, 54);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 115) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 116) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 112) in
  let s7 = wr(s6, 1031, 70) in
  let s8 = wr(s7, 1032, 105) in
  let s9 = wr(s8, 1033, 108) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 65) in
  let s13 = wr(s12, 1037, 102) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 69) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 118) in
  let s20 = wr(s19, 1044, 34) in
  let s21 = wr(s20, 1045, 58) in
  let s22 = wr(s21, 1046, 91) in
  let s23 = wr(s22, 1047, 34) in
  let s24 = wr(s23, 1048, 46) in
  let s25 = wr(s24, 1049, 47) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 116) in
  let s29 = wr(s28, 1053, 117) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 46) in
  let s32 = wr(s31, 1056, 116) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 34) in
  let s35 = wr(s34, 1059, 93) in
  let s36 = wr(s35, 1060, 125) in
  wr(s36, 2048, 37);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 114) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 123) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 94) in
  let s16 = wr(s15, 1040, 46) in
  let s17 = wr(s16, 1041, 43) in
  let s18 = wr(s17, 1042, 92) in
  let s19 = wr(s18, 1043, 92) in
  let s20 = wr(s19, 1044, 46) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 36) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 34) in
  let s27 = wr(s26, 1051, 116) in
  let s28 = wr(s27, 1052, 115) in
  let s29 = wr(s28, 1053, 45) in
  let s30 = wr(s29, 1054, 106) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 115) in
  let s33 = wr(s32, 1057, 116) in
  let s34 = wr(s33, 1058, 34) in
  let s35 = wr(s34, 1059, 125) in
  let s36 = wr(s35, 1060, 125) in
  wr(s36, 2048, 37);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 100) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 78) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 77) in
  let s13 = wr(s12, 1037, 97) in
  let s14 = wr(s13, 1038, 112) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 34) in
  let s19 = wr(s18, 1043, 58) in
  let s20 = wr(s19, 1044, 123) in
  let s21 = wr(s20, 1045, 34) in
  let s22 = wr(s21, 1046, 94) in
  let s23 = wr(s22, 1047, 64) in
  let s24 = wr(s23, 1048, 47) in
  let s25 = wr(s24, 1049, 40) in
  let s26 = wr(s25, 1050, 46) in
  let s27 = wr(s26, 1051, 42) in
  let s28 = wr(s27, 1052, 41) in
  let s29 = wr(s28, 1053, 36) in
  let s30 = wr(s29, 1054, 34) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 34) in
  let s33 = wr(s32, 1057, 60) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 111) in
  let s36 = wr(s35, 1060, 111) in
  let s37 = wr(s36, 1061, 116) in
  let s38 = wr(s37, 1062, 68) in
  let s39 = wr(s38, 1063, 105) in
  let s40 = wr(s39, 1064, 114) in
  let s41 = wr(s40, 1065, 62) in
  let s42 = wr(s41, 1066, 47) in
  let s43 = wr(s42, 1067, 115) in
  let s44 = wr(s43, 1068, 114) in
  let s45 = wr(s44, 1069, 99) in
  let s46 = wr(s45, 1070, 47) in
  let s47 = wr(s46, 1071, 36) in
  let s48 = wr(s47, 1072, 49) in
  let s49 = wr(s48, 1073, 34) in
  let s50 = wr(s49, 1074, 125) in
  let s51 = wr(s50, 1075, 125) in
  wr(s51, 2048, 52);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 103) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 104) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 104) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 34) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 123) in
  let s22 = wr(s21, 1046, 34) in
  let s23 = wr(s22, 1047, 103) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 98) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 34) in
  let s30 = wr(s29, 1054, 58) in
  let s31 = wr(s30, 1055, 123) in
  let s32 = wr(s31, 1056, 34) in
  let s33 = wr(s32, 1057, 98) in
  let s34 = wr(s33, 1058, 114) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 110) in
  let s37 = wr(s36, 1061, 99) in
  let s38 = wr(s37, 1062, 104) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 115) in
  let s41 = wr(s40, 1065, 34) in
  let s42 = wr(s41, 1066, 58) in
  let s43 = wr(s42, 1067, 56) in
  let s44 = wr(s43, 1068, 48) in
  let s45 = wr(s44, 1069, 44) in
  let s46 = wr(s45, 1070, 34) in
  let s47 = wr(s46, 1071, 108) in
  let s48 = wr(s47, 1072, 105) in
  let s49 = wr(s48, 1073, 110) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 115) in
  let s52 = wr(s51, 1076, 34) in
  let s53 = wr(s52, 1077, 58) in
  let s54 = wr(s53, 1078, 57) in
  let s55 = wr(s54, 1079, 48) in
  let s56 = wr(s55, 1080, 125) in
  let s57 = wr(s56, 1081, 125) in
  let s58 = wr(s57, 1082, 125) in
  wr(s58, 2048, 59);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 45) in
  let s14 = wr(s13, 1038, 106) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 34) in
  let s19 = wr(s18, 1043, 44) in
  let s20 = wr(s19, 1044, 34) in
  let s21 = wr(s20, 1045, 118) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 114) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 115) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 34) in
  let s29 = wr(s28, 1053, 58) in
  let s30 = wr(s29, 1054, 116) in
  let s31 = wr(s30, 1055, 114) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 101) in
  let s34 = wr(s33, 1058, 44) in
  let s35 = wr(s34, 1059, 34) in
  let s36 = wr(s35, 1060, 99) in
  let s37 = wr(s36, 1061, 111) in
  let s38 = wr(s37, 1062, 108) in
  let s39 = wr(s38, 1063, 108) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 99) in
  let s42 = wr(s41, 1066, 116) in
  let s43 = wr(s42, 1067, 67) in
  let s44 = wr(s43, 1068, 111) in
  let s45 = wr(s44, 1069, 118) in
  let s46 = wr(s45, 1070, 101) in
  let s47 = wr(s46, 1071, 114) in
  let s48 = wr(s47, 1072, 97) in
  let s49 = wr(s48, 1073, 103) in
  let s50 = wr(s49, 1074, 101) in
  let s51 = wr(s50, 1075, 34) in
  let s52 = wr(s51, 1076, 58) in
  let s53 = wr(s52, 1077, 102) in
  let s54 = wr(s53, 1078, 97) in
  let s55 = wr(s54, 1079, 108) in
  let s56 = wr(s55, 1080, 115) in
  let s57 = wr(s56, 1081, 101) in
  let s58 = wr(s57, 1082, 44) in
  let s59 = wr(s58, 1083, 34) in
  let s60 = wr(s59, 1084, 109) in
  let s61 = wr(s60, 1085, 97) in
  let s62 = wr(s61, 1086, 120) in
  let s63 = wr(s62, 1087, 87) in
  let s64 = wr(s63, 1088, 111) in
  let s65 = wr(s64, 1089, 114) in
  let s66 = wr(s65, 1090, 107) in
  let s67 = wr(s66, 1091, 101) in
  let s68 = wr(s67, 1092, 114) in
  let s69 = wr(s68, 1093, 115) in
  let s70 = wr(s69, 1094, 34) in
  let s71 = wr(s70, 1095, 58) in
  let s72 = wr(s71, 1096, 50) in
  let s73 = wr(s72, 1097, 125) in
  wr(s73, 2048, 74);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 10) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 32) in
  let s4 = wr(s3, 1028, 34) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 69) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 105) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 111) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 34) in
  let s21 = wr(s20, 1045, 58) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 34) in
  let s24 = wr(s23, 1048, 106) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 100) in
  let s27 = wr(s26, 1051, 111) in
  let s28 = wr(s27, 1052, 109) in
  let s29 = wr(s28, 1053, 34) in
  let s30 = wr(s29, 1054, 44) in
  let s31 = wr(s30, 1055, 10) in
  let s32 = wr(s31, 1056, 32) in
  let s33 = wr(s32, 1057, 32) in
  let s34 = wr(s33, 1058, 34) in
  let s35 = wr(s34, 1059, 116) in
  let s36 = wr(s35, 1060, 101) in
  let s37 = wr(s36, 1061, 115) in
  let s38 = wr(s37, 1062, 116) in
  let s39 = wr(s38, 1063, 77) in
  let s40 = wr(s39, 1064, 97) in
  let s41 = wr(s40, 1065, 116) in
  let s42 = wr(s41, 1066, 99) in
  let s43 = wr(s42, 1067, 104) in
  let s44 = wr(s43, 1068, 34) in
  let s45 = wr(s44, 1069, 58) in
  let s46 = wr(s45, 1070, 32) in
  let s47 = wr(s46, 1071, 91) in
  let s48 = wr(s47, 1072, 34) in
  let s49 = wr(s48, 1073, 42) in
  let s50 = wr(s49, 1074, 42) in
  let s51 = wr(s50, 1075, 47) in
  let s52 = wr(s51, 1076, 95) in
  let s53 = wr(s52, 1077, 95) in
  let s54 = wr(s53, 1078, 116) in
  let s55 = wr(s54, 1079, 101) in
  let s56 = wr(s55, 1080, 115) in
  let s57 = wr(s56, 1081, 116) in
  let s58 = wr(s57, 1082, 115) in
  let s59 = wr(s58, 1083, 95) in
  let s60 = wr(s59, 1084, 95) in
  let s61 = wr(s60, 1085, 47) in
  let s62 = wr(s61, 1086, 42) in
  let s63 = wr(s62, 1087, 46) in
  let s64 = wr(s63, 1088, 106) in
  let s65 = wr(s64, 1089, 115) in
  let s66 = wr(s65, 1090, 34) in
  let s67 = wr(s66, 1091, 93) in
  let s68 = wr(s67, 1092, 10) in
  let s69 = wr(s68, 1093, 125) in
  let s70 = wr(s69, 1094, 10) in
  wr(s70, 2048, 71);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 114) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 123) in
  let s14 = wr(s13, 1038, 125) in
  let s15 = wr(s14, 1039, 44) in
  let s16 = wr(s15, 1040, 34) in
  let s17 = wr(s16, 1041, 109) in
  let s18 = wr(s17, 1042, 111) in
  let s19 = wr(s18, 1043, 100) in
  let s20 = wr(s19, 1044, 117) in
  let s21 = wr(s20, 1045, 108) in
  let s22 = wr(s21, 1046, 101) in
  let s23 = wr(s22, 1047, 78) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 109) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 77) in
  let s28 = wr(s27, 1052, 97) in
  let s29 = wr(s28, 1053, 112) in
  let s30 = wr(s29, 1054, 112) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 114) in
  let s33 = wr(s32, 1057, 34) in
  let s34 = wr(s33, 1058, 58) in
  let s35 = wr(s34, 1059, 123) in
  let s36 = wr(s35, 1060, 125) in
  let s37 = wr(s36, 1061, 44) in
  let s38 = wr(s37, 1062, 34) in
  let s39 = wr(s38, 1063, 116) in
  let s40 = wr(s39, 1064, 101) in
  let s41 = wr(s40, 1065, 115) in
  let s42 = wr(s41, 1066, 116) in
  let s43 = wr(s42, 1067, 77) in
  let s44 = wr(s43, 1068, 97) in
  let s45 = wr(s44, 1069, 116) in
  let s46 = wr(s45, 1070, 99) in
  let s47 = wr(s46, 1071, 104) in
  let s48 = wr(s47, 1072, 34) in
  let s49 = wr(s48, 1073, 58) in
  let s50 = wr(s49, 1074, 91) in
  let s51 = wr(s50, 1075, 93) in
  let s52 = wr(s51, 1076, 125) in
  wr(s52, 2048, 53);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 103) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 104) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 104) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 34) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 123) in
  let s22 = wr(s21, 1046, 34) in
  let s23 = wr(s22, 1047, 103) in
  let s24 = wr(s23, 1048, 108) in
  let s25 = wr(s24, 1049, 111) in
  let s26 = wr(s25, 1050, 98) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 34) in
  let s30 = wr(s29, 1054, 58) in
  let s31 = wr(s30, 1055, 123) in
  let s32 = wr(s31, 1056, 34) in
  let s33 = wr(s32, 1057, 115) in
  let s34 = wr(s33, 1058, 116) in
  let s35 = wr(s34, 1059, 97) in
  let s36 = wr(s35, 1060, 116) in
  let s37 = wr(s36, 1061, 101) in
  let s38 = wr(s37, 1062, 109) in
  let s39 = wr(s38, 1063, 101) in
  let s40 = wr(s39, 1064, 110) in
  let s41 = wr(s40, 1065, 116) in
  let s42 = wr(s41, 1066, 115) in
  let s43 = wr(s42, 1067, 34) in
  let s44 = wr(s43, 1068, 58) in
  let s45 = wr(s44, 1069, 45) in
  let s46 = wr(s45, 1070, 49) in
  let s47 = wr(s46, 1071, 48) in
  let s48 = wr(s47, 1072, 44) in
  let s49 = wr(s48, 1073, 34) in
  let s50 = wr(s49, 1074, 102) in
  let s51 = wr(s50, 1075, 117) in
  let s52 = wr(s51, 1076, 110) in
  let s53 = wr(s52, 1077, 99) in
  let s54 = wr(s53, 1078, 116) in
  let s55 = wr(s54, 1079, 105) in
  let s56 = wr(s55, 1080, 111) in
  let s57 = wr(s56, 1081, 110) in
  let s58 = wr(s57, 1082, 115) in
  let s59 = wr(s58, 1083, 34) in
  let s60 = wr(s59, 1084, 58) in
  let s61 = wr(s60, 1085, 56) in
  let s62 = wr(s61, 1086, 48) in
  let s63 = wr(s62, 1087, 125) in
  let s64 = wr(s63, 1088, 125) in
  let s65 = wr(s64, 1089, 125) in
  wr(s65, 2048, 66);
fn load_c18(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 32) in
  let s3 = wr(s2, 1027, 10) in
  let s4 = wr(s3, 1028, 9) in
  let s5 = wr(s4, 1029, 32) in
  let s6 = wr(s5, 1030, 32) in
  wr(s6, 2048, 7);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 91) in
  let s1 = wr(s0, 1025, 93) in
  wr(s1, 2048, 2);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 34) in
  let s1 = wr(s0, 1025, 115) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 34) in
  wr(s4, 2048, 5);
fn load_c22(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 49) in
  let s1 = wr(s0, 1025, 50) in
  let s2 = wr(s1, 1026, 51) in
  wr(s2, 2048, 3);
fn load_c23(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 116) in
  let s1 = wr(s0, 1025, 114) in
  let s2 = wr(s1, 1026, 117) in
  let s3 = wr(s2, 1027, 101) in
  wr(s3, 2048, 4);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 117) in
  let s3 = wr(s2, 1027, 110) in
  let s4 = wr(s3, 1028, 107) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 119) in
  let s8 = wr(s7, 1032, 110) in
  let s9 = wr(s8, 1033, 75) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 121) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 117) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 125) in
  wr(s18, 2048, 19);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 44) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 114) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 115) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 34) in
  let s22 = wr(s21, 1046, 58) in
  let s23 = wr(s22, 1047, 34) in
  let s24 = wr(s23, 1048, 98) in
  let s25 = wr(s24, 1049, 34) in
  let s26 = wr(s25, 1050, 125) in
  wr(s26, 2048, 27);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 118) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 114) in
  let s5 = wr(s4, 1029, 98) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 34) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 117) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 44) in
  let s16 = wr(s15, 1040, 34) in
  let s17 = wr(s16, 1041, 118) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 114) in
  let s20 = wr(s19, 1044, 98) in
  let s21 = wr(s20, 1045, 111) in
  let s22 = wr(s21, 1046, 115) in
  let s23 = wr(s22, 1047, 101) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 102) in
  let s27 = wr(s26, 1051, 97) in
  let s28 = wr(s27, 1052, 108) in
  let s29 = wr(s28, 1053, 115) in
  let s30 = wr(s29, 1054, 101) in
  let s31 = wr(s30, 1055, 125) in
  wr(s31, 2048, 32);
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 49) in
  let s11 = wr(s10, 1035, 50) in
  let s12 = wr(s11, 1036, 51) in
  let s13 = wr(s12, 1037, 125) in
  wr(s13, 2048, 14);
fn load_c28(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 118) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 114) in
  let s5 = wr(s4, 1029, 98) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 115) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 34) in
  let s10 = wr(s9, 1034, 58) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 117) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 34) in
  let s17 = wr(s16, 1041, 125) in
  wr(s17, 2048, 18);
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 108) in
  let s5 = wr(s4, 1029, 108) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 99) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 67) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 118) in
  let s12 = wr(s11, 1036, 101) in
  let s13 = wr(s12, 1037, 114) in
  let s14 = wr(s13, 1038, 97) in
  let s15 = wr(s14, 1039, 103) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 34) in
  let s18 = wr(s17, 1042, 58) in
  let s19 = wr(s18, 1043, 49) in
  let s20 = wr(s19, 1044, 125) in
  wr(s20, 2048, 21);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 77) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 104) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 34) in
  let s14 = wr(s13, 1038, 42) in
  let s15 = wr(s14, 1039, 42) in
  let s16 = wr(s15, 1040, 47) in
  let s17 = wr(s16, 1041, 42) in
  let s18 = wr(s17, 1042, 46) in
  let s19 = wr(s18, 1043, 116) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 115) in
  let s22 = wr(s21, 1046, 116) in
  let s23 = wr(s22, 1047, 46) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 115) in
  let s26 = wr(s25, 1050, 34) in
  let s27 = wr(s26, 1051, 125) in
  wr(s27, 2048, 28);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 77) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 104) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 91) in
  let s14 = wr(s13, 1038, 49) in
  let s15 = wr(s14, 1039, 50) in
  let s16 = wr(s15, 1040, 51) in
  let s17 = wr(s16, 1041, 93) in
  let s18 = wr(s17, 1042, 125) in
  wr(s18, 2048, 19);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 97) in
  let s5 = wr(s4, 1029, 110) in
  let s6 = wr(s5, 1030, 115) in
  let s7 = wr(s6, 1031, 102) in
  let s8 = wr(s7, 1032, 111) in
  let s9 = wr(s8, 1033, 114) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 91) in
  let s14 = wr(s13, 1038, 93) in
  let s15 = wr(s14, 1039, 125) in
  wr(s15, 2048, 16);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 100) in
  let s5 = wr(s4, 1029, 117) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 78) in
  let s9 = wr(s8, 1033, 97) in
  let s10 = wr(s9, 1034, 109) in
  let s11 = wr(s10, 1035, 101) in
  let s12 = wr(s11, 1036, 77) in
  let s13 = wr(s12, 1037, 97) in
  let s14 = wr(s13, 1038, 112) in
  let s15 = wr(s14, 1039, 112) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 34) in
  let s19 = wr(s18, 1043, 58) in
  let s20 = wr(s19, 1044, 34) in
  let s21 = wr(s20, 1045, 98) in
  let s22 = wr(s21, 1046, 97) in
  let s23 = wr(s22, 1047, 100) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 125) in
  wr(s25, 2048, 26);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 103) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 104) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 104) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 34) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 116) in
  let s22 = wr(s21, 1046, 114) in
  let s23 = wr(s22, 1047, 117) in
  let s24 = wr(s23, 1048, 101) in
  let s25 = wr(s24, 1049, 125) in
  wr(s25, 2048, 26);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 120) in
  let s5 = wr(s4, 1029, 87) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 107) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 116) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 117) in
  let s17 = wr(s16, 1041, 101) in
  let s18 = wr(s17, 1042, 125) in
  wr(s18, 2048, 19);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 120) in
  let s5 = wr(s4, 1029, 87) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 107) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 50) in
  let s16 = wr(s15, 1040, 125) in
  wr(s16, 2048, 17);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 109) in
  let s3 = wr(s2, 1027, 97) in
  let s4 = wr(s3, 1028, 120) in
  let s5 = wr(s4, 1029, 87) in
  let s6 = wr(s5, 1030, 111) in
  let s7 = wr(s6, 1031, 114) in
  let s8 = wr(s7, 1032, 107) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 114) in
  let s11 = wr(s10, 1035, 115) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 58) in
  let s14 = wr(s13, 1038, 49) in
  let s15 = wr(s14, 1039, 46) in
  let s16 = wr(s15, 1040, 53) in
  let s17 = wr(s16, 1041, 125) in
  wr(s17, 2048, 18);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 44) in
  let s14 = wr(s13, 1038, 125) in
  wr(s14, 2048, 15);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 116) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 77) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 104) in
  let s11 = wr(s10, 1035, 34) in
  let s12 = wr(s11, 1036, 58) in
  let s13 = wr(s12, 1037, 91) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 97) in
  let s16 = wr(s15, 1040, 34) in
  let s17 = wr(s16, 1041, 44) in
  let s18 = wr(s17, 1042, 93) in
  let s19 = wr(s18, 1043, 125) in
  wr(s19, 2048, 20);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 112) in
  let s2 = wr(s1, 1026, 114) in
  let s3 = wr(s2, 1027, 101) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 116) in
  let s7 = wr(s6, 1031, 58) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 116) in
  let s10 = wr(s9, 1034, 115) in
  let s11 = wr(s10, 1035, 45) in
  let s12 = wr(s11, 1036, 106) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 34) in
  let s17 = wr(s16, 1041, 125) in
  wr(s17, 2048, 18);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 39) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 39) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 39) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 115) in
  let s13 = wr(s12, 1037, 45) in
  let s14 = wr(s13, 1038, 106) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 116) in
  let s18 = wr(s17, 1042, 39) in
  let s19 = wr(s18, 1043, 125) in
  wr(s19, 2048, 20);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 32) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 118) in
  let s16 = wr(s15, 1040, 101) in
  let s17 = wr(s16, 1041, 114) in
  let s18 = wr(s17, 1042, 98) in
  let s19 = wr(s18, 1043, 111) in
  let s20 = wr(s19, 1044, 115) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 34) in
  let s23 = wr(s22, 1047, 58) in
  let s24 = wr(s23, 1048, 116) in
  let s25 = wr(s24, 1049, 114) in
  let s26 = wr(s25, 1050, 117) in
  let s27 = wr(s26, 1051, 101) in
  let s28 = wr(s27, 1052, 125) in
  wr(s28, 2048, 29);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 125) in
  let s14 = wr(s13, 1038, 123) in
  let s15 = wr(s14, 1039, 125) in
  wr(s15, 2048, 16);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 98) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 92) in
  let s15 = wr(s14, 1039, 120) in
  let s16 = wr(s15, 1040, 50) in
  let s17 = wr(s16, 1041, 48) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 115) in
  let s20 = wr(s19, 1044, 99) in
  let s21 = wr(s20, 1045, 34) in
  let s22 = wr(s21, 1046, 125) in
  wr(s22, 2048, 23);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 97) in
  let s12 = wr(s11, 1036, 1) in
  let s13 = wr(s12, 1037, 98) in
  let s14 = wr(s13, 1038, 34) in
  let s15 = wr(s14, 1039, 125) in
  wr(s15, 2048, 16);
fn load_c46(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 99) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 118) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 103) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 84) in
  let s11 = wr(s10, 1035, 104) in
  let s12 = wr(s11, 1036, 114) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 115) in
  let s15 = wr(s14, 1039, 104) in
  let s16 = wr(s15, 1040, 111) in
  let s17 = wr(s16, 1041, 108) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 34) in
  let s20 = wr(s19, 1044, 58) in
  let s21 = wr(s20, 1045, 123) in
  let s22 = wr(s21, 1046, 34) in
  let s23 = wr(s22, 1047, 97) in
  let s24 = wr(s23, 1048, 34) in
  let s25 = wr(s24, 1049, 58) in
  let s26 = wr(s25, 1050, 123) in
  let s27 = wr(s26, 1051, 34) in
  let s28 = wr(s27, 1052, 98) in
  let s29 = wr(s28, 1053, 34) in
  let s30 = wr(s29, 1054, 58) in
  let s31 = wr(s30, 1055, 123) in
  let s32 = wr(s31, 1056, 34) in
  let s33 = wr(s32, 1057, 99) in
  let s34 = wr(s33, 1058, 34) in
  let s35 = wr(s34, 1059, 58) in
  let s36 = wr(s35, 1060, 123) in
  let s37 = wr(s36, 1061, 34) in
  let s38 = wr(s37, 1062, 100) in
  let s39 = wr(s38, 1063, 34) in
  let s40 = wr(s39, 1064, 58) in
  let s41 = wr(s40, 1065, 123) in
  let s42 = wr(s41, 1066, 34) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 34) in
  let s45 = wr(s44, 1069, 58) in
  let s46 = wr(s45, 1070, 123) in
  let s47 = wr(s46, 1071, 34) in
  let s48 = wr(s47, 1072, 102) in
  let s49 = wr(s48, 1073, 34) in
  let s50 = wr(s49, 1074, 58) in
  let s51 = wr(s50, 1075, 123) in
  let s52 = wr(s51, 1076, 34) in
  let s53 = wr(s52, 1077, 103) in
  let s54 = wr(s53, 1078, 34) in
  let s55 = wr(s54, 1079, 58) in
  let s56 = wr(s55, 1080, 123) in
  let s57 = wr(s56, 1081, 34) in
  let s58 = wr(s57, 1082, 104) in
  let s59 = wr(s58, 1083, 34) in
  let s60 = wr(s59, 1084, 58) in
  let s61 = wr(s60, 1085, 49) in
  let s62 = wr(s61, 1086, 125) in
  let s63 = wr(s62, 1087, 125) in
  let s64 = wr(s63, 1088, 125) in
  let s65 = wr(s64, 1089, 125) in
  let s66 = wr(s65, 1090, 125) in
  let s67 = wr(s66, 1091, 125) in
  let s68 = wr(s67, 1092, 125) in
  let s69 = wr(s68, 1093, 125) in
  let s70 = wr(s69, 1094, 125) in
  wr(s70, 2048, 71);
fn load_c47(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 123) in
  let s1 = wr(s0, 1025, 34) in
  let s2 = wr(s1, 1026, 112) in
  let s3 = wr(s2, 1027, 114) in
  let s4 = wr(s3, 1028, 101) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 116) in
  let s8 = wr(s7, 1032, 34) in
  let s9 = wr(s8, 1033, 58) in
  let s10 = wr(s9, 1034, 34) in
  let s11 = wr(s10, 1035, 117) in
  let s12 = wr(s11, 1036, 110) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 114) in
  let s16 = wr(s15, 1040, 109) in
  let s17 = wr(s16, 1041, 105) in
  let s18 = wr(s17, 1042, 110) in
  let s19 = wr(s18, 1043, 97) in
  let s20 = wr(s19, 1044, 116) in
  let s21 = wr(s20, 1045, 101) in
  let s22 = wr(s21, 1046, 100) in
  let s23 = wr(s22, 1047, 125) in
  wr(s23, 2048, 24);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2070) in
  let t = rd(s, 2071) in
  let ok = (p == t && t > 0) ? 1 : 0 in
  let err = (ok == 1) ? 0 : (t - p) in
  wr(wr(wr(wr(wr(s, 0, 1246057300), 1, p), 2, t), 3, ok), 4, err);

fn main(s:ints) -> ints =
  let s0 = wr(wr(s, 2070, 0), 2071, 0) in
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
  let t19 = run_case(load_c19(t18, 0), 19, 4) in
  let t20 = run_case(load_c20(t19, 0), 20, 5) in
  let t21 = run_case(load_c21(t20, 0), 21, 5) in
  let t22 = run_case(load_c22(t21, 0), 22, 5) in
  let t23 = run_case(load_c23(t22, 0), 23, 5) in
  let t24 = run_case(load_c24(t23, 0), 24, 6) in
  let t25 = run_case(load_c25(t24, 0), 25, 7) in
  let t26 = run_case(load_c26(t25, 0), 26, 7) in
  let t27 = run_case(load_c27(t26, 0), 27, 8) in
  let t28 = run_case(load_c28(t27, 0), 28, 8) in
  let t29 = run_case(load_c29(t28, 0), 29, 8) in
  let t30 = run_case(load_c30(t29, 0), 30, 8) in
  let t31 = run_case(load_c31(t30, 0), 31, 8) in
  let t32 = run_case(load_c32(t31, 0), 32, 8) in
  let t33 = run_case(load_c33(t32, 0), 33, 8) in
  let t34 = run_case(load_c34(t33, 0), 34, 8) in
  let t35 = run_case(load_c35(t34, 0), 35, 8) in
  let t36 = run_case(load_c36(t35, 0), 36, 8) in
  let t37 = run_case(load_c37(t36, 0), 37, 8) in
  let t38 = run_case(load_c38(t37, 0), 38, 10) in
  let t39 = run_case(load_c39(t38, 0), 39, 10) in
  let t40 = run_case(load_c40(t39, 0), 40, 4) in
  let t41 = run_case(load_c41(t40, 0), 41, 4) in
  let t42 = run_case(load_c42(t41, 0), 42, 4) in
  let t43 = run_case(load_c43(t42, 0), 43, 4) in
  let t44 = run_case(load_c44(t43, 0), 44, 11) in
  let t45 = run_case(load_c45(t44, 0), 45, 3) in
  let t46 = run_case(load_c46(t45, 0), 46, 9) in
  let t47 = run_case(load_c47(t46, 0), 47, 4) in
  finalize(t47);
