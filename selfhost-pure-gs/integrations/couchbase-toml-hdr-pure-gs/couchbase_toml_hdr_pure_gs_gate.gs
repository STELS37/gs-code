fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_pony(a:int, b:int, ln:int) -> int = (a == 202586 && b == 877061 && ln == 14) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (a == 741525 && b == 358580 && ln == 3) ? 1 :
  (a == 465372 && b == 66863 && ln == 11) ? 2 :
  (a == 230087 && b == 399559 && ln == 17) ? 4 :
  (a == 967824 && b == 650798 && ln == 8) ? 8 :
  (a == 894221 && b == 730353 && ln == 8) ? 16 :
  (a == 318870 && b == 381348 && ln == 6) ? 32 :
  (a == 486684 && b == 315867 && ln == 5) ? 64 :
  (a == 702390 && b == 204255 && ln == 10) ? 128 :
  (a == 191517 && b == 998639 && ln == 10) ? 256 :
  (a == 369253 && b == 475197 && ln == 13) ? 512 :
  (a == 509750 && b == 463207 && ln == 11) ? 1024 :
  (a == 273313 && b == 270868 && ln == 8) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 1 || bit == 2) ? 1 : 0;
fn is_bool_val(a:int, b:int, ln:int) -> int = ((ln == 4 && a == 242813 && b == 551693) || (ln == 5 && a == 451938 && b == 224330)) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  (rd(s, 4000) != 0) ? s : wr(s, 4000, code);

fn reset_line(s:ints) -> ints =
  let s1 = wr(s, 4001, 0) in
  let s2 = wr(s1, 4004, 7) in
  let s3 = wr(s2, 4005, 13) in
  let s4 = wr(s3, 4006, 0) in
  let s5 = wr(s4, 4007, 0) in
  let s6 = wr(s5, 4008, 7) in
  let s7 = wr(s6, 4009, 13) in
  let s8 = wr(s7, 4010, 0) in
  let s9 = wr(s8, 4011, 0) in
  let s10 = wr(s9, 4013, 0) in
  let s11 = wr(s10, 4014, 0) in
  let s12 = wr(s11, 4015, 0) in
  let s13 = wr(s12, 4016, 7) in
  let s14 = wr(s13, 4017, 13) in
  let s15 = wr(s14, 4018, 1) in
  let s16 = wr(s15, 4019, 0) in
  let s17 = wr(s16, 4020, 0) in
  let s18 = wr(s17, 4021, 0) in
  let s19 = wr(s18, 4025, 0) in
  wr(s19, 4026, 0);

fn reset_state(s:ints, ln:int) -> ints =
  let s1 = wr(s, 4000, 0) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = wr(s2, 4003, 0) in
  let s4 = wr(s3, 4012, 0) in
  let s5 = wr(s4, 4022, 0) in
  let s6 = wr(s5, 4023, ln) in
  let s7 = wr(s6, 4024, 2000) in
  reset_line(s7);

fn fin_val_bool(s:ints) -> ints =
  let h1 = rd(s, 4016) in
  let h2 = rd(s, 4017) in
  let ln = rd(s, 4014) in
  let bad = rd(s, 4025) in
  (bad != 0 || is_bool_val(h1, h2, ln) == 0) ? set_err(s, 9) : s;

fn fin_kv(s:ints) -> ints =
  let kbit = rd(s, 4011) in
  let pbit = rd(s, 4026) in
  let vlen = rd(s, 4014) in
  (vlen == 0) ? set_err(s, 8) :
  let s1 = (is_bool_key(kbit) == 1) ? fin_val_bool(s) : s in
  let seen = rd(s1, 4012) in
  let s2 = wr(s1, 4012, seen | pbit) in
  let s3 = wr(s2, 4026, 0) in
  let cnt = rd(s3, 4022) in
  wr(s3, 4022, cnt + 1);

fn fin_line(s:ints) -> ints =
  let ph = rd(s, 4001) in
  let s1 = (ph == 1 || ph == 3 || ph == 4) ? set_err(s, 3) : (ph == 5) ? fin_kv(s) : s in
  reset_line(s1);

fn on_sec_close(s:ints) -> ints =
  let a = rd(s, 4004) in
  let b = rd(s, 4005) in
  let ln = rd(s, 4006) in
  let seen = rd(s, 4003) in
  (is_sec_pony(a, b, ln) == 0) ? set_err(s, 4) :
  (seen != 0) ? set_err(s, 5) :
  let s1 = wr(s, 4003, 1) in
  wr(s1, 4001, 2);

fn on_sec_char(s:ints, c:int) -> ints =
  (c == 93) ? on_sec_close(s) :
  let ln = rd(s, 4006) in
  (is_ws(c) == 1 && ln == 0) ? s :
  (is_ws(c) == 1 && ln > 0) ? wr(s, 4007, 1) :
  (rd(s, 4007) != 0) ? set_err(s, 4) :
  let h1 = h1_step(rd(s, 4004), c) in
  let h2 = h2_step(rd(s, 4005), c) in
  let s1 = wr(s, 4004, h1) in
  let s2 = wr(s1, 4005, h2) in
  wr(s2, 4006, ln + 1);

fn on_key_eq(s:ints) -> ints =
  let a = rd(s, 4008) in
  let b = rd(s, 4009) in
  let ln = rd(s, 4010) in
  let bit = cls_key(a, b, ln) in
  let seen = rd(s, 4012) in
  (bit == 0) ? set_err(s, 7) :
  ((seen & bit) != 0) ? set_err(s, 6) :
  let s1 = wr(s, 4026, bit) in
  let s2 = wr(s1, 4011, bit) in
  wr(s2, 4001, 5);

fn add_key_ch(s:ints, c:int) -> ints =
  let h1 = h1_step(rd(s, 4008), c) in
  let h2 = h2_step(rd(s, 4009), c) in
  let ln = rd(s, 4010) in
  let s1 = wr(s, 4008, h1) in
  let s2 = wr(s1, 4009, h2) in
  wr(s2, 4010, ln + 1);

fn on_key_char(s:ints, c:int) -> ints =
  (c == 61) ? on_key_eq(s) :
  (is_ws(c) == 1) ? wr(s, 4001, 4) :
  (is_key_char(c) == 0) ? set_err(s, 3) :
  add_key_ch(s, c);

fn on_after_key_ws(s:ints, c:int) -> ints =
  (c == 61) ? on_key_eq(s) :
  (is_ws(c) == 1) ? s :
  set_err(s, 3);

fn calc_tbad(ws:int, cur:int) -> int = (ws != 0) ? 1 : cur;
fn calc_dg(c:int, cur:int) -> int = (is_digit(c) == 1) ? cur : 0;
fn calc_iv(c:int, prev:int) -> int = (is_digit(c) == 1 && prev <= 10000) ? (prev * 10 + (c - 48)) : prev;

fn av_vlen(s:ints) -> ints = let v = rd(s, 4014) in wr(s, 4014, v + 1);
fn av_tbad(s:ints) -> ints = let w = rd(s, 4015) in let cur = rd(s, 4025) in wr(s, 4025, calc_tbad(w, cur));
fn av_h1(s:ints, c:int) -> ints = let h = h1_step(rd(s, 4016), c) in wr(s, 4016, h);
fn av_h2(s:ints, c:int) -> ints = let h = h2_step(rd(s, 4017), c) in wr(s, 4017, h);
fn av_dg(s:ints, c:int) -> ints = let d = calc_dg(c, rd(s, 4018)) in wr(s, 4018, d);
fn av_iv(s:ints, c:int) -> ints = let v = calc_iv(c, rd(s, 4019)) in wr(s, 4019, v);
fn av_vtot(s:ints) -> ints = let v = rd(s, 4013) in wr(s, 4013, v + 1);
fn add_val_nonws(s:ints, c:int) -> ints =
  av_vtot(av_iv(av_dg(av_h2(av_h1(av_tbad(av_vlen(s)), c), c), c), c));

fn on_val_quoted(s:ints, c:int) -> ints =
  let q = rd(s, 4020) in
  let esc = rd(s, 4021) in
  let s1 = (esc != 0) ? wr(s, 4021, 0) : (c == 92) ? wr(s, 4021, 1) : (c == q) ? wr(s, 4020, 0) : s in
  let vlen = rd(s1, 4014) in
  let s2 = wr(s1, 4014, vlen + 1) in
  let s3 = wr(s2, 4018, 0) in
  let vtot = rd(s3, 4013) in
  wr(s3, 4013, vtot + 1);

fn on_val_open_q(s:ints, c:int) -> ints =
  let s1 = wr(s, 4020, c) in
  let s2 = wr(s1, 4018, 0) in
  let vlen = rd(s2, 4014) in
  let s3 = wr(s2, 4014, vlen + 1) in
  let vtot = rd(s3, 4013) in
  wr(s3, 4013, vtot + 1);

fn fin_then_comment(s:ints) -> ints =
  let s1 = fin_kv(s) in
  wr(s1, 4001, 6);

fn on_val_ws(s:ints) -> ints =
  (rd(s, 4014) == 0) ? s : wr(s, 4015, 1);

fn on_val_unquoted(s:ints, c:int) -> ints =
  (c == 35) ? fin_then_comment(s) :
  (c == 34 || c == 39) ? on_val_open_q(s, c) :
  (is_ws(c) == 1) ? on_val_ws(s) :
  add_val_nonws(s, c);

fn on_val_char(s:ints, c:int) -> ints =
  (rd(s, 4020) != 0) ? on_val_quoted(s, c) : on_val_unquoted(s, c);

fn start_key_ch(s:ints, c:int) -> ints =
  let s1 = wr(s, 4001, 3) in
  add_key_ch(s1, c);

fn on_line_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 35) ? wr(s, 4001, 6) :
  (c == 91) ? wr(s, 4001, 1) :
  (c == 61) ? set_err(s, 3) :
  (is_key_char(c) == 1) ? start_key_ch(s, c) :
  set_err(s, 3);

fn on_after_sec(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 35) ? wr(s, 4001, 6) :
  set_err(s, 3);

fn step_byte_act(s:ints, c:int) -> ints =
  let ph = rd(s, 4001) in
  (c == 13) ? wr(s, 4002, 1) :
  (c == 10) ? fin_line(s) :
  (ph == 6) ? s :
  (ph == 0) ? on_line_start(s, c) :
  (ph == 1) ? on_sec_char(s, c) :
  (ph == 2) ? on_after_sec(s, c) :
  (ph == 3) ? on_key_char(s, c) :
  (ph == 4) ? on_after_key_ws(s, c) :
  on_val_char(s, c);

fn step_byte_nocr(s:ints, c:int) -> ints =
  let was_cr = rd(s, 4002) in
  let s1 = wr(s, 4002, 0) in
  (was_cr == 1 && c != 10) ? set_err(s1, 2) : step_byte_act(s1, c);

fn step_byte(s:ints, i:int) -> ints =
  let ln = rd(s, 4023) in
  let err = rd(s, 4000) in
  (i >= ln || err != 0) ? s :
  let base = rd(s, 4024) in
  let c = rd(s, base + i) in
  (is_ctrl(c) == 1) ? set_err(s, 1) : step_byte_nocr(s, c);

fn fin_eof(s:ints) -> ints =
  (rd(s, 4000) != 0) ? s :
  (rd(s, 4002) == 1) ? set_err(s, 2) : fin_line(s);

fn run_check(s:ints, ln:int) -> ints =
  let s1 = reset_state(s, ln) in
  let s2 = iterate(step_byte, 320, s1) in
  fin_eof(s2);












fn load_t0(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 10) in
  s28;

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 28) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 16, ok) in
  let s4 = wr(s3, 64, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t1(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 109) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 115) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 102) in
  let s33 = wr(s32, 2032, 97) in
  let s34 = wr(s33, 2033, 108) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 10) in
  s37;

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 37) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 17, ok) in
  let s4 = wr(s3, 65, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t2(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 110) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 99) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 111) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 95) in
  let s29 = wr(s28, 2028, 115) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 105) in
  let s33 = wr(s32, 2032, 110) in
  let s34 = wr(s33, 2033, 103) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 61) in
  let s37 = wr(s36, 2036, 32) in
  let s38 = wr(s37, 2037, 34) in
  let s39 = wr(s38, 2038, 99) in
  let s40 = wr(s39, 2039, 111) in
  let s41 = wr(s40, 2040, 117) in
  let s42 = wr(s41, 2041, 99) in
  let s43 = wr(s42, 2042, 104) in
  let s44 = wr(s43, 2043, 98) in
  let s45 = wr(s44, 2044, 97) in
  let s46 = wr(s45, 2045, 115) in
  let s47 = wr(s46, 2046, 101) in
  let s48 = wr(s47, 2047, 58) in
  let s49 = wr(s48, 2048, 47) in
  let s50 = wr(s49, 2049, 47) in
  let s51 = wr(s50, 2050, 108) in
  let s52 = wr(s51, 2051, 111) in
  let s53 = wr(s52, 2052, 99) in
  let s54 = wr(s53, 2053, 97) in
  let s55 = wr(s54, 2054, 108) in
  let s56 = wr(s55, 2055, 104) in
  let s57 = wr(s56, 2056, 111) in
  let s58 = wr(s57, 2057, 115) in
  let s59 = wr(s58, 2058, 116) in
  let s60 = wr(s59, 2059, 34) in
  let s61 = wr(s60, 2060, 10) in
  s61;

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 61) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 18, ok) in
  let s4 = wr(s3, 66, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t3(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 117) in
  let s19 = wr(s18, 2018, 115) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 114) in
  let s22 = wr(s21, 2021, 110) in
  let s23 = wr(s22, 2022, 97) in
  let s24 = wr(s23, 2023, 109) in
  let s25 = wr(s24, 2024, 101) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 65) in
  let s31 = wr(s30, 2030, 100) in
  let s32 = wr(s31, 2031, 109) in
  let s33 = wr(s32, 2032, 105) in
  let s34 = wr(s33, 2033, 110) in
  let s35 = wr(s34, 2034, 105) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 111) in
  let s42 = wr(s41, 2041, 114) in
  let s43 = wr(s42, 2042, 34) in
  let s44 = wr(s43, 2043, 10) in
  s44;

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 44) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 19, ok) in
  let s4 = wr(s3, 67, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t4(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 112) in
  let s19 = wr(s18, 2018, 97) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 115) in
  let s22 = wr(s21, 2021, 119) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 100) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 115) in
  let s31 = wr(s30, 2030, 101) in
  let s32 = wr(s31, 2031, 99) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 34) in
  let s37 = wr(s36, 2036, 10) in
  s37;

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 37) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 20, ok) in
  let s4 = wr(s3, 68, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t5(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 34) in
  let s28 = wr(s27, 2027, 100) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 102) in
  let s31 = wr(s30, 2030, 97) in
  let s32 = wr(s31, 2031, 117) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 116) in
  let s35 = wr(s34, 2034, 34) in
  let s36 = wr(s35, 2035, 10) in
  s36;

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 36) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 21, ok) in
  let s4 = wr(s3, 69, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t6(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 115) in
  let s19 = wr(s18, 2018, 99) in
  let s20 = wr(s19, 2019, 111) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 61) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 34) in
  let s27 = wr(s26, 2026, 95) in
  let s28 = wr(s27, 2027, 100) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 102) in
  let s31 = wr(s30, 2030, 97) in
  let s32 = wr(s31, 2031, 117) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 116) in
  let s35 = wr(s34, 2034, 34) in
  let s36 = wr(s35, 2035, 10) in
  s36;

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 36) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 22, ok) in
  let s4 = wr(s3, 70, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t7(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 108) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 99) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 111) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 34) in
  let s32 = wr(s31, 2031, 117) in
  let s33 = wr(s32, 2032, 115) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 114) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 34) in
  let s38 = wr(s37, 2037, 10) in
  s38;

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 38) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 23, ok) in
  let s4 = wr(s3, 71, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t8(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 107) in
  let s19 = wr(s18, 2018, 118) in
  let s20 = wr(s19, 2019, 95) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 105) in
  let s23 = wr(s22, 2022, 109) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 111) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 53) in
  let s32 = wr(s31, 2031, 10) in
  s32;

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 32) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 24, ok) in
  let s4 = wr(s3, 72, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t9(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 113) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 114) in
  let s22 = wr(s21, 2021, 121) in
  let s23 = wr(s22, 2022, 95) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 109) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 117) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 61) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 55) in
  let s35 = wr(s34, 2034, 53) in
  let s36 = wr(s35, 2035, 10) in
  s36;

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 36) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 25, ok) in
  let s4 = wr(s3, 73, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t10(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 109) in
  let s19 = wr(s18, 2018, 97) in
  let s20 = wr(s19, 2019, 120) in
  let s21 = wr(s20, 2020, 95) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 115) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 51) in
  let s33 = wr(s32, 2032, 10) in
  s33;

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 33) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 26, ok) in
  let s4 = wr(s3, 74, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t11(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 97) in
  let s19 = wr(s18, 2018, 112) in
  let s20 = wr(s19, 2019, 112) in
  let s21 = wr(s20, 2020, 95) in
  let s22 = wr(s21, 2021, 110) in
  let s23 = wr(s22, 2022, 97) in
  let s24 = wr(s23, 2023, 109) in
  let s25 = wr(s24, 2024, 101) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 103) in
  let s31 = wr(s30, 2030, 115) in
  let s32 = wr(s31, 2031, 45) in
  let s33 = wr(s32, 2032, 99) in
  let s34 = wr(s33, 2033, 98) in
  let s35 = wr(s34, 2034, 34) in
  let s36 = wr(s35, 2035, 10) in
  s36;

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 36) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 27, ok) in
  let s4 = wr(s3, 75, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t12(s:ints) -> ints =
  s;

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 0) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 28, ok) in
  let s4 = wr(s3, 76, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t13(s:ints) -> ints =
  let s1 = wr(s, 2000, 35) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 99) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 109) in
  let s6 = wr(s5, 2005, 109) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 116) in
  let s10 = wr(s9, 2009, 32) in
  let s11 = wr(s10, 2010, 111) in
  let s12 = wr(s11, 2011, 110) in
  let s13 = wr(s12, 2012, 108) in
  let s14 = wr(s13, 2013, 121) in
  let s15 = wr(s14, 2014, 10) in
  s15;

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 15) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 29, ok) in
  let s4 = wr(s3, 77, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t14(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  s17;

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 17) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 30, ok) in
  let s4 = wr(s3, 78, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t15(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 102) in
  let s25 = wr(s24, 2024, 97) in
  let s26 = wr(s25, 2025, 108) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 10) in
  let s30 = wr(s29, 2029, 99) in
  let s31 = wr(s30, 2030, 111) in
  let s32 = wr(s31, 2031, 109) in
  let s33 = wr(s32, 2032, 112) in
  let s34 = wr(s33, 2033, 114) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 105) in
  let s39 = wr(s38, 2038, 111) in
  let s40 = wr(s39, 2039, 110) in
  let s41 = wr(s40, 2040, 32) in
  let s42 = wr(s41, 2041, 61) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 116) in
  let s45 = wr(s44, 2044, 114) in
  let s46 = wr(s45, 2045, 117) in
  let s47 = wr(s46, 2046, 101) in
  let s48 = wr(s47, 2047, 10) in
  s48;

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 48) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 31, ok) in
  let s4 = wr(s3, 79, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t16(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 35) in
  let s19 = wr(s18, 2018, 32) in
  let s20 = wr(s19, 2019, 104) in
  let s21 = wr(s20, 2020, 100) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 13) in
  let s24 = wr(s23, 2023, 10) in
  let s25 = wr(s24, 2024, 98) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 99) in
  let s28 = wr(s27, 2027, 107) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 61) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 34) in
  let s35 = wr(s34, 2034, 97) in
  let s36 = wr(s35, 2035, 112) in
  let s37 = wr(s36, 2036, 112) in
  let s38 = wr(s37, 2037, 34) in
  let s39 = wr(s38, 2038, 13) in
  let s40 = wr(s39, 2039, 10) in
  let s41 = wr(s40, 2040, 109) in
  let s42 = wr(s41, 2041, 97) in
  let s43 = wr(s42, 2042, 120) in
  let s44 = wr(s43, 2043, 95) in
  let s45 = wr(s44, 2044, 114) in
  let s46 = wr(s45, 2045, 101) in
  let s47 = wr(s46, 2046, 116) in
  let s48 = wr(s47, 2047, 114) in
  let s49 = wr(s48, 2048, 105) in
  let s50 = wr(s49, 2049, 101) in
  let s51 = wr(s50, 2050, 115) in
  let s52 = wr(s51, 2051, 32) in
  let s53 = wr(s52, 2052, 61) in
  let s54 = wr(s53, 2053, 32) in
  let s55 = wr(s54, 2054, 50) in
  let s56 = wr(s55, 2055, 13) in
  let s57 = wr(s56, 2056, 10) in
  s57;

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 57) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 32, ok) in
  let s4 = wr(s3, 80, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t17(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 34) in
  let s28 = wr(s27, 2027, 112) in
  let s29 = wr(s28, 2028, 114) in
  let s30 = wr(s29, 2029, 111) in
  let s31 = wr(s30, 2030, 100) in
  let s32 = wr(s31, 2031, 34) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 35) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 105) in
  let s37 = wr(s36, 2036, 110) in
  let s38 = wr(s37, 2037, 108) in
  let s39 = wr(s38, 2038, 105) in
  let s40 = wr(s39, 2039, 110) in
  let s41 = wr(s40, 2040, 101) in
  let s42 = wr(s41, 2041, 10) in
  let s43 = wr(s42, 2042, 107) in
  let s44 = wr(s43, 2043, 118) in
  let s45 = wr(s44, 2044, 95) in
  let s46 = wr(s45, 2045, 116) in
  let s47 = wr(s46, 2046, 105) in
  let s48 = wr(s47, 2047, 109) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 117) in
  let s52 = wr(s51, 2051, 116) in
  let s53 = wr(s52, 2052, 32) in
  let s54 = wr(s53, 2053, 61) in
  let s55 = wr(s54, 2054, 32) in
  let s56 = wr(s55, 2055, 49) in
  let s57 = wr(s56, 2056, 48) in
  let s58 = wr(s57, 2057, 10) in
  s58;

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 58) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 33, ok) in
  let s4 = wr(s3, 81, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t18(s:ints) -> ints =
  let s1 = wr(s, 2000, 32) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 32) in
  let s4 = wr(s3, 2003, 35) in
  let s5 = wr(s4, 2004, 32) in
  let s6 = wr(s5, 2005, 105) in
  let s7 = wr(s6, 2006, 110) in
  let s8 = wr(s7, 2007, 100) in
  let s9 = wr(s8, 2008, 101) in
  let s10 = wr(s9, 2009, 110) in
  let s11 = wr(s10, 2010, 116) in
  let s12 = wr(s11, 2011, 101) in
  let s13 = wr(s12, 2012, 100) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 99) in
  let s16 = wr(s15, 2015, 111) in
  let s17 = wr(s16, 2016, 109) in
  let s18 = wr(s17, 2017, 109) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 110) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 10) in
  let s23 = wr(s22, 2022, 91) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 111) in
  let s26 = wr(s25, 2025, 111) in
  let s27 = wr(s26, 2026, 108) in
  let s28 = wr(s27, 2027, 46) in
  let s29 = wr(s28, 2028, 99) in
  let s30 = wr(s29, 2029, 111) in
  let s31 = wr(s30, 2030, 117) in
  let s32 = wr(s31, 2031, 99) in
  let s33 = wr(s32, 2032, 104) in
  let s34 = wr(s33, 2033, 98) in
  let s35 = wr(s34, 2034, 97) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 101) in
  let s38 = wr(s37, 2037, 93) in
  let s39 = wr(s38, 2038, 10) in
  let s40 = wr(s39, 2039, 115) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 111) in
  let s43 = wr(s42, 2042, 112) in
  let s44 = wr(s43, 2043, 101) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 61) in
  let s47 = wr(s46, 2046, 32) in
  let s48 = wr(s47, 2047, 34) in
  let s49 = wr(s48, 2048, 99) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 114) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 34) in
  let s54 = wr(s53, 2053, 10) in
  s54;

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 54) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 34, ok) in
  let s4 = wr(s3, 82, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t19(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 10) in
  s28;

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 28) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 35, ok) in
  let s4 = wr(s3, 83, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t20(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 109) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 115) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 102) in
  let s33 = wr(s32, 2032, 97) in
  let s34 = wr(s33, 2033, 108) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 10) in
  s37;

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 37) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 36, ok) in
  let s4 = wr(s3, 84, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t21(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 108) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 99) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 111) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 34) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 118) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 110) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 34) in
  let s39 = wr(s38, 2038, 10) in
  let s40 = wr(s39, 2039, 97) in
  let s41 = wr(s40, 2040, 112) in
  let s42 = wr(s41, 2041, 112) in
  let s43 = wr(s42, 2042, 95) in
  let s44 = wr(s43, 2043, 110) in
  let s45 = wr(s44, 2044, 97) in
  let s46 = wr(s45, 2045, 109) in
  let s47 = wr(s46, 2046, 101) in
  let s48 = wr(s47, 2047, 32) in
  let s49 = wr(s48, 2048, 61) in
  let s50 = wr(s49, 2049, 32) in
  let s51 = wr(s50, 2050, 34) in
  let s52 = wr(s51, 2051, 115) in
  let s53 = wr(s52, 2052, 118) in
  let s54 = wr(s53, 2053, 99) in
  let s55 = wr(s54, 2054, 34) in
  let s56 = wr(s55, 2055, 10) in
  s56;

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 56) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 37, ok) in
  let s4 = wr(s3, 85, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t22(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 1) in
  let s19 = wr(s18, 2018, 98) in
  let s20 = wr(s19, 2019, 117) in
  let s21 = wr(s20, 2020, 99) in
  let s22 = wr(s21, 2021, 107) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 34) in
  let s29 = wr(s28, 2028, 120) in
  let s30 = wr(s29, 2029, 34) in
  let s31 = wr(s30, 2030, 10) in
  s31;

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 31) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
  let s3 = wr(s2, 38, ok) in
  let s4 = wr(s3, 86, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t23(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 115) in
  let s19 = wr(s18, 2018, 99) in
  let s20 = wr(s19, 2019, 111) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 61) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 34) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 7) in
  let s29 = wr(s28, 2028, 98) in
  let s30 = wr(s29, 2029, 34) in
  let s31 = wr(s30, 2030, 10) in
  s31;

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 31) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
  let s3 = wr(s2, 39, ok) in
  let s4 = wr(s3, 87, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t24(s:ints) -> ints =
  let s1 = wr(s, 2000, 0) in
  let s2 = wr(s1, 2001, 91) in
  let s3 = wr(s2, 2002, 116) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 111) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 46) in
  let s8 = wr(s7, 2007, 99) in
  let s9 = wr(s8, 2008, 111) in
  let s10 = wr(s9, 2009, 117) in
  let s11 = wr(s10, 2010, 99) in
  let s12 = wr(s11, 2011, 104) in
  let s13 = wr(s12, 2012, 98) in
  let s14 = wr(s13, 2013, 97) in
  let s15 = wr(s14, 2014, 115) in
  let s16 = wr(s15, 2015, 101) in
  let s17 = wr(s16, 2016, 93) in
  let s18 = wr(s17, 2017, 10) in
  s18;

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 18) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
  let s3 = wr(s2, 40, ok) in
  let s4 = wr(s3, 88, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t25(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 34) in
  let s28 = wr(s27, 2027, 120) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 13) in
  let s31 = wr(s30, 2030, 115) in
  let s32 = wr(s31, 2031, 99) in
  let s33 = wr(s32, 2032, 111) in
  let s34 = wr(s33, 2033, 112) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 34) in
  let s40 = wr(s39, 2039, 121) in
  let s41 = wr(s40, 2040, 34) in
  let s42 = wr(s41, 2041, 10) in
  s42;

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 42) in
  let er = rd(s2, 4000) in
  let ok = (er == 2) ? 1 : 0 in
  let s3 = wr(s2, 41, ok) in
  let s4 = wr(s3, 89, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t26(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 13) in
  s17;

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 17) in
  let er = rd(s2, 4000) in
  let ok = (er == 2) ? 1 : 0 in
  let s3 = wr(s2, 42, ok) in
  let s4 = wr(s3, 90, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t27(s:ints) -> ints =
  let s1 = wr(s, 2000, 35) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 99) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 109) in
  let s6 = wr(s5, 2005, 109) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 116) in
  let s10 = wr(s9, 2009, 13) in
  let s11 = wr(s10, 2010, 35) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 110) in
  let s14 = wr(s13, 2013, 101) in
  let s15 = wr(s14, 2014, 120) in
  let s16 = wr(s15, 2015, 116) in
  let s17 = wr(s16, 2016, 10) in
  s17;

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 17) in
  let er = rd(s2, 4000) in
  let ok = (er == 2) ? 1 : 0 in
  let s3 = wr(s2, 43, ok) in
  let s4 = wr(s3, 91, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t28(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 111) in
  let s8 = wr(s7, 2007, 116) in
  let s9 = wr(s8, 2008, 104) in
  let s10 = wr(s9, 2009, 101) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 98) in
  let s15 = wr(s14, 2014, 117) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 107) in
  let s18 = wr(s17, 2017, 101) in
  let s19 = wr(s18, 2018, 116) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 61) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 34) in
  let s24 = wr(s23, 2023, 120) in
  let s25 = wr(s24, 2024, 34) in
  let s26 = wr(s25, 2025, 10) in
  s26;

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 26) in
  let er = rd(s2, 4000) in
  let ok = (er == 4) ? 1 : 0 in
  let s3 = wr(s2, 44, ok) in
  let s4 = wr(s3, 92, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t29(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 100) in
  let s8 = wr(s7, 2007, 103) in
  let s9 = wr(s8, 2008, 114) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 112) in
  let s12 = wr(s11, 2011, 104) in
  let s13 = wr(s12, 2012, 93) in
  let s14 = wr(s13, 2013, 10) in
  let s15 = wr(s14, 2014, 98) in
  let s16 = wr(s15, 2015, 117) in
  let s17 = wr(s16, 2016, 99) in
  let s18 = wr(s17, 2017, 107) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 116) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 34) in
  let s25 = wr(s24, 2024, 120) in
  let s26 = wr(s25, 2025, 34) in
  let s27 = wr(s26, 2026, 10) in
  s27;

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 27) in
  let er = rd(s2, 4000) in
  let ok = (er == 4) ? 1 : 0 in
  let s3 = wr(s2, 45, ok) in
  let s4 = wr(s3, 93, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t30(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 99) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 117) in
  let s5 = wr(s4, 2004, 99) in
  let s6 = wr(s5, 2005, 104) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 97) in
  let s9 = wr(s8, 2008, 115) in
  let s10 = wr(s9, 2009, 101) in
  let s11 = wr(s10, 2010, 93) in
  let s12 = wr(s11, 2011, 10) in
  let s13 = wr(s12, 2012, 98) in
  let s14 = wr(s13, 2013, 117) in
  let s15 = wr(s14, 2014, 99) in
  let s16 = wr(s15, 2015, 107) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 32) in
  let s20 = wr(s19, 2019, 61) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 34) in
  let s23 = wr(s22, 2022, 120) in
  let s24 = wr(s23, 2023, 34) in
  let s25 = wr(s24, 2024, 10) in
  s25;

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 25) in
  let er = rd(s2, 4000) in
  let ok = (er == 4) ? 1 : 0 in
  let s3 = wr(s2, 46, ok) in
  let s4 = wr(s3, 94, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t31(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 34) in
  let s28 = wr(s27, 2027, 120) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 10) in
  let s31 = wr(s30, 2030, 91) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 111) in
  let s34 = wr(s33, 2033, 111) in
  let s35 = wr(s34, 2034, 108) in
  let s36 = wr(s35, 2035, 46) in
  let s37 = wr(s36, 2036, 99) in
  let s38 = wr(s37, 2037, 111) in
  let s39 = wr(s38, 2038, 117) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 104) in
  let s42 = wr(s41, 2041, 98) in
  let s43 = wr(s42, 2042, 97) in
  let s44 = wr(s43, 2043, 115) in
  let s45 = wr(s44, 2044, 101) in
  let s46 = wr(s45, 2045, 93) in
  let s47 = wr(s46, 2046, 10) in
  let s48 = wr(s47, 2047, 115) in
  let s49 = wr(s48, 2048, 99) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 112) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 32) in
  let s54 = wr(s53, 2053, 61) in
  let s55 = wr(s54, 2054, 32) in
  let s56 = wr(s55, 2055, 34) in
  let s57 = wr(s56, 2056, 121) in
  let s58 = wr(s57, 2057, 34) in
  let s59 = wr(s58, 2058, 10) in
  s59;

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 59) in
  let er = rd(s2, 4000) in
  let ok = (er == 5) ? 1 : 0 in
  let s3 = wr(s2, 47, ok) in
  let s4 = wr(s3, 95, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t32(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 13) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 91) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 108) in
  let s25 = wr(s24, 2024, 46) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 117) in
  let s29 = wr(s28, 2028, 99) in
  let s30 = wr(s29, 2029, 104) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 115) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 93) in
  let s36 = wr(s35, 2035, 10) in
  s36;

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 36) in
  let er = rd(s2, 4000) in
  let ok = (er == 5) ? 1 : 0 in
  let s3 = wr(s2, 48, ok) in
  let s4 = wr(s3, 96, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t33(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 61) in
  let s19 = wr(s18, 2018, 32) in
  let s20 = wr(s19, 2019, 109) in
  let s21 = wr(s20, 2020, 105) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 115) in
  let s24 = wr(s23, 2023, 105) in
  let s25 = wr(s24, 2024, 110) in
  let s26 = wr(s25, 2025, 103) in
  let s27 = wr(s26, 2026, 95) in
  let s28 = wr(s27, 2027, 107) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 121) in
  let s31 = wr(s30, 2030, 10) in
  s31;

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 31) in
  let er = rd(s2, 4000) in
  let ok = (er == 3) ? 1 : 0 in
  let s3 = wr(s2, 49, ok) in
  let s4 = wr(s3, 97, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t34(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 10) in
  s16;

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 16) in
  let er = rd(s2, 4000) in
  let ok = (er == 3) ? 1 : 0 in
  let s3 = wr(s2, 50, ok) in
  let s4 = wr(s3, 98, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t35(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 34) in
  let s26 = wr(s25, 2025, 109) in
  let s27 = wr(s26, 2026, 105) in
  let s28 = wr(s27, 2027, 115) in
  let s29 = wr(s28, 2028, 115) in
  let s30 = wr(s29, 2029, 105) in
  let s31 = wr(s30, 2030, 110) in
  let s32 = wr(s31, 2031, 103) in
  let s33 = wr(s32, 2032, 95) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 113) in
  let s36 = wr(s35, 2035, 34) in
  let s37 = wr(s36, 2036, 10) in
  s37;

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 37) in
  let er = rd(s2, 4000) in
  let ok = (er == 3) ? 1 : 0 in
  let s3 = wr(s2, 51, ok) in
  let s4 = wr(s3, 99, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t36(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 34) in
  let s28 = wr(s27, 2027, 97) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 10) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 117) in
  let s33 = wr(s32, 2032, 99) in
  let s34 = wr(s33, 2033, 107) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 32) in
  let s38 = wr(s37, 2037, 61) in
  let s39 = wr(s38, 2038, 32) in
  let s40 = wr(s39, 2039, 34) in
  let s41 = wr(s40, 2040, 98) in
  let s42 = wr(s41, 2041, 34) in
  let s43 = wr(s42, 2042, 10) in
  s43;

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 43) in
  let er = rd(s2, 4000) in
  let ok = (er == 6) ? 1 : 0 in
  let s3 = wr(s2, 52, ok) in
  let s4 = wr(s3, 100, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t37(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 10) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 108) in
  let s31 = wr(s30, 2030, 115) in
  let s32 = wr(s31, 2031, 32) in
  let s33 = wr(s32, 2032, 61) in
  let s34 = wr(s33, 2033, 32) in
  let s35 = wr(s34, 2034, 102) in
  let s36 = wr(s35, 2035, 97) in
  let s37 = wr(s36, 2036, 108) in
  let s38 = wr(s37, 2037, 115) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 10) in
  s40;

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 40) in
  let er = rd(s2, 4000) in
  let ok = (er == 6) ? 1 : 0 in
  let s3 = wr(s2, 53, ok) in
  let s4 = wr(s3, 101, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t38(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 109) in
  let s19 = wr(s18, 2018, 97) in
  let s20 = wr(s19, 2019, 120) in
  let s21 = wr(s20, 2020, 95) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 115) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 49) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 109) in
  let s35 = wr(s34, 2034, 97) in
  let s36 = wr(s35, 2035, 120) in
  let s37 = wr(s36, 2036, 95) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 105) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 115) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 61) in
  let s47 = wr(s46, 2046, 32) in
  let s48 = wr(s47, 2047, 50) in
  let s49 = wr(s48, 2048, 10) in
  s49;

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 49) in
  let er = rd(s2, 4000) in
  let ok = (er == 6) ? 1 : 0 in
  let s3 = wr(s2, 54, ok) in
  let s4 = wr(s3, 102, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t39(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 109) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 115) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 117) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 10) in
  let s37 = wr(s36, 2036, 35) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 99) in
  let s40 = wr(s39, 2039, 10) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 111) in
  let s43 = wr(s42, 2042, 109) in
  let s44 = wr(s43, 2043, 112) in
  let s45 = wr(s44, 2044, 114) in
  let s46 = wr(s45, 2045, 101) in
  let s47 = wr(s46, 2046, 115) in
  let s48 = wr(s47, 2047, 115) in
  let s49 = wr(s48, 2048, 105) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 110) in
  let s52 = wr(s51, 2051, 32) in
  let s53 = wr(s52, 2052, 61) in
  let s54 = wr(s53, 2053, 32) in
  let s55 = wr(s54, 2054, 116) in
  let s56 = wr(s55, 2055, 114) in
  let s57 = wr(s56, 2056, 117) in
  let s58 = wr(s57, 2057, 101) in
  let s59 = wr(s58, 2058, 10) in
  s59;

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 59) in
  let er = rd(s2, 4000) in
  let ok = (er == 6) ? 1 : 0 in
  let s3 = wr(s2, 55, ok) in
  let s4 = wr(s3, 103, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t40(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 103) in
  let s21 = wr(s20, 2020, 117) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 61) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 34) in
  let s27 = wr(s26, 2026, 120) in
  let s28 = wr(s27, 2027, 34) in
  let s29 = wr(s28, 2028, 10) in
  s29;

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 29) in
  let er = rd(s2, 4000) in
  let ok = (er == 7) ? 1 : 0 in
  let s3 = wr(s2, 56, ok) in
  let s4 = wr(s3, 104, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t41(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 97) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 112) in
  let s21 = wr(s20, 2020, 104) in
  let s22 = wr(s21, 2021, 97) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 61) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 34) in
  let s27 = wr(s26, 2026, 120) in
  let s28 = wr(s27, 2027, 34) in
  let s29 = wr(s28, 2028, 10) in
  s29;

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 29) in
  let er = rd(s2, 4000) in
  let ok = (er == 7) ? 1 : 0 in
  let s3 = wr(s2, 57, ok) in
  let s4 = wr(s3, 105, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t42(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 117) in
  let s19 = wr(s18, 2018, 114) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 34) in
  let s25 = wr(s24, 2024, 120) in
  let s26 = wr(s25, 2025, 34) in
  let s27 = wr(s26, 2026, 10) in
  s27;

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 27) in
  let er = rd(s2, 4000) in
  let ok = (er == 7) ? 1 : 0 in
  let s3 = wr(s2, 58, ok) in
  let s4 = wr(s3, 106, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t43(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 107) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 10) in
  s26;

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 26) in
  let er = rd(s2, 4000) in
  let ok = (er == 8) ? 1 : 0 in
  let s3 = wr(s2, 59, ok) in
  let s4 = wr(s3, 107, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t44(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 115) in
  let s19 = wr(s18, 2018, 99) in
  let s20 = wr(s19, 2019, 111) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 61) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 35) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 111) in
  let s31 = wr(s30, 2030, 110) in
  let s32 = wr(s31, 2031, 108) in
  let s33 = wr(s32, 2032, 121) in
  let s34 = wr(s33, 2033, 32) in
  let s35 = wr(s34, 2034, 99) in
  let s36 = wr(s35, 2035, 111) in
  let s37 = wr(s36, 2036, 109) in
  let s38 = wr(s37, 2037, 109) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 110) in
  let s41 = wr(s40, 2040, 116) in
  let s42 = wr(s41, 2041, 10) in
  s42;

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 42) in
  let er = rd(s2, 4000) in
  let ok = (er == 8) ? 1 : 0 in
  let s3 = wr(s2, 60, ok) in
  let s4 = wr(s3, 108, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t45(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 121) in
  let s25 = wr(s24, 2024, 101) in
  let s26 = wr(s25, 2025, 115) in
  let s27 = wr(s26, 2026, 10) in
  s27;

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 27) in
  let er = rd(s2, 4000) in
  let ok = (er == 9) ? 1 : 0 in
  let s3 = wr(s2, 61, ok) in
  let s4 = wr(s3, 109, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t46(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 109) in
  let s21 = wr(s20, 2020, 112) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 115) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 49) in
  let s33 = wr(s32, 2032, 10) in
  s33;

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 33) in
  let er = rd(s2, 4000) in
  let ok = (er == 9) ? 1 : 0 in
  let s3 = wr(s2, 62, ok) in
  let s4 = wr(s3, 110, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t47(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 117) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 34) in
  let s25 = wr(s24, 2024, 116) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 117) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 34) in
  let s30 = wr(s29, 2029, 10) in
  s30;

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 30) in
  let er = rd(s2, 4000) in
  let ok = (er == 9) ? 1 : 0 in
  let s3 = wr(s2, 63, ok) in
  let s4 = wr(s3, 111, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn main(s:ints) -> ints =
  let s0 = wr(s, 4030, 0) in
  let t0 = run_t0(s0) in
  let t1 = run_t1(t0) in
  let t2 = run_t2(t1) in
  let t3 = run_t3(t2) in
  let t4 = run_t4(t3) in
  let t5 = run_t5(t4) in
  let t6 = run_t6(t5) in
  let t7 = run_t7(t6) in
  let t8 = run_t8(t7) in
  let t9 = run_t9(t8) in
  let t10 = run_t10(t9) in
  let t11 = run_t11(t10) in
  let t12 = run_t12(t11) in
  let t13 = run_t13(t12) in
  let t14 = run_t14(t13) in
  let t15 = run_t15(t14) in
  let t16 = run_t16(t15) in
  let t17 = run_t17(t16) in
  let t18 = run_t18(t17) in
  let t19 = run_t19(t18) in
  let t20 = run_t20(t19) in
  let t21 = run_t21(t20) in
  let t22 = run_t22(t21) in
  let t23 = run_t23(t22) in
  let t24 = run_t24(t23) in
  let t25 = run_t25(t24) in
  let t26 = run_t26(t25) in
  let t27 = run_t27(t26) in
  let t28 = run_t28(t27) in
  let t29 = run_t29(t28) in
  let t30 = run_t30(t29) in
  let t31 = run_t31(t30) in
  let t32 = run_t32(t31) in
  let t33 = run_t33(t32) in
  let t34 = run_t34(t33) in
  let t35 = run_t35(t34) in
  let t36 = run_t36(t35) in
  let t37 = run_t37(t36) in
  let t38 = run_t38(t37) in
  let t39 = run_t39(t38) in
  let t40 = run_t40(t39) in
  let t41 = run_t41(t40) in
  let t42 = run_t42(t41) in
  let t43 = run_t43(t42) in
  let t44 = run_t44(t43) in
  let t45 = run_t45(t44) in
  let t46 = run_t46(t45) in
  let t47 = run_t47(t46) in
  let pc = rd(t47, 4030) in
  let h1 = wr(t47, 0, 1128415571) in
  let h2 = wr(h1, 1, 1) in
  let h3 = wr(h2, 2, 48) in
  let h4 = wr(h3, 3, pc) in
  let h5 = wr(h4, 4, (pc == 48) ? 1 : 0) in
  let h6 = wr(h5, 5, 0) in
  let h7 = wr(h6, 6, 0) in
  wr(h7, 7, 0);
