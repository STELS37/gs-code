fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_pydcore(a:int, b:int, ln:int) -> int =
  (a == 87495 && b == 785302 && ln == 18) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (a == 863033 && b == 412795 && ln == 6) ? 1 :
  (a == 222315 && b == 431460 && ln == 19) ? 2 :
  (a == 401459 && b == 209273 && ln == 23) ? 4 :
  (a == 542018 && b == 214815 && ln == 15) ? 8 :
  (a == 297086 && b == 327550 && ln == 16) ? 16 :
  (a == 551829 && b == 813049 && ln == 6) ? 32 :
  (a == 668719 && b == 679040 && ln == 20) ? 64 :
  (a == 160219 && b == 550649 && ln == 21) ? 128 :
  (a == 502771 && b == 806577 && ln == 20) ? 256 :
  (a == 795992 && b == 709615 && ln == 5) ? 512 :
  (a == 556716 && b == 24597 && ln == 18) ? 1024 :
  (a == 160185 && b == 232310 && ln == 14) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 1 || bit == 2 || bit == 4 || bit == 8 || bit == 16 || bit == 32 || bit == 64 || bit == 128) ? 1 : 0;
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
  (is_sec_pydcore(a, b, ln) == 0) ? set_err(s, 4) :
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
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  s35;

fn load_t1(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 118) in
  let s23 = wr(s22, 2022, 97) in
  let s24 = wr(s23, 2023, 108) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 100) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 97) in
  let s32 = wr(s31, 2031, 115) in
  let s33 = wr(s32, 2032, 115) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 103) in
  let s36 = wr(s35, 2035, 110) in
  let s37 = wr(s36, 2036, 109) in
  let s38 = wr(s37, 2037, 101) in
  let s39 = wr(s38, 2038, 110) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 32) in
  let s42 = wr(s41, 2041, 61) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 102) in
  let s45 = wr(s44, 2044, 97) in
  let s46 = wr(s45, 2045, 108) in
  let s47 = wr(s46, 2046, 115) in
  let s48 = wr(s47, 2047, 101) in
  let s49 = wr(s48, 2048, 10) in
  s49;

fn load_t2(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 97) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 98) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 116) in
  let s27 = wr(s26, 2026, 114) in
  let s28 = wr(s27, 2027, 97) in
  let s29 = wr(s28, 2028, 114) in
  let s30 = wr(s29, 2029, 121) in
  let s31 = wr(s30, 2030, 95) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 121) in
  let s34 = wr(s33, 2033, 112) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 95) in
  let s38 = wr(s37, 2037, 97) in
  let s39 = wr(s38, 2038, 108) in
  let s40 = wr(s39, 2039, 108) in
  let s41 = wr(s40, 2040, 111) in
  let s42 = wr(s41, 2041, 119) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 100) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 61) in
  let s47 = wr(s46, 2046, 32) in
  let s48 = wr(s47, 2047, 116) in
  let s49 = wr(s48, 2048, 114) in
  let s50 = wr(s49, 2049, 117) in
  let s51 = wr(s50, 2050, 101) in
  let s52 = wr(s51, 2051, 10) in
  s52;

fn load_t3(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 109) in
  let s26 = wr(s25, 2025, 95) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 105) in
  let s32 = wr(s31, 2031, 98) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 116) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 32) in
  let s38 = wr(s37, 2037, 61) in
  let s39 = wr(s38, 2038, 32) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 117) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 10) in
  s44;

fn load_t4(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 112) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 112) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 108) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 121) in
  let s33 = wr(s32, 2032, 95) in
  let s34 = wr(s33, 2033, 110) in
  let s35 = wr(s34, 2034, 97) in
  let s36 = wr(s35, 2035, 109) in
  let s37 = wr(s36, 2036, 101) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 61) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 102) in
  let s42 = wr(s41, 2041, 97) in
  let s43 = wr(s42, 2042, 108) in
  let s44 = wr(s43, 2043, 115) in
  let s45 = wr(s44, 2044, 101) in
  let s46 = wr(s45, 2045, 10) in
  s46;

fn load_t5(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 122) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  s35;

fn load_t6(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 115) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 105) in
  let s30 = wr(s29, 2029, 112) in
  let s31 = wr(s30, 2030, 95) in
  let s32 = wr(s31, 2031, 119) in
  let s33 = wr(s32, 2032, 104) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 112) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 101) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 61) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 102) in
  let s46 = wr(s45, 2045, 97) in
  let s47 = wr(s46, 2046, 108) in
  let s48 = wr(s47, 2047, 115) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 10) in
  s50;

fn load_t7(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 95) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 117) in
  let s31 = wr(s30, 2030, 109) in
  let s32 = wr(s31, 2031, 98) in
  let s33 = wr(s32, 2032, 101) in
  let s34 = wr(s33, 2033, 114) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 95) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 111) in
  let s39 = wr(s38, 2038, 95) in
  let s40 = wr(s39, 2039, 115) in
  let s41 = wr(s40, 2040, 116) in
  let s42 = wr(s41, 2041, 114) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 116) in
  let s47 = wr(s46, 2046, 114) in
  let s48 = wr(s47, 2047, 117) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 10) in
  s50;

fn load_t8(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 118) in
  let s25 = wr(s24, 2024, 97) in
  let s26 = wr(s25, 2025, 108) in
  let s27 = wr(s26, 2026, 105) in
  let s28 = wr(s27, 2027, 100) in
  let s29 = wr(s28, 2028, 97) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 101) in
  let s32 = wr(s31, 2031, 95) in
  let s33 = wr(s32, 2032, 105) in
  let s34 = wr(s33, 2033, 110) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 97) in
  let s38 = wr(s37, 2037, 110) in
  let s39 = wr(s38, 2038, 99) in
  let s40 = wr(s39, 2039, 101) in
  let s41 = wr(s40, 2040, 115) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 61) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 34) in
  let s46 = wr(s45, 2045, 97) in
  let s47 = wr(s46, 2046, 108) in
  let s48 = wr(s47, 2047, 119) in
  let s49 = wr(s48, 2048, 97) in
  let s50 = wr(s49, 2049, 121) in
  let s51 = wr(s50, 2050, 115) in
  let s52 = wr(s51, 2051, 34) in
  let s53 = wr(s52, 2052, 10) in
  s53;

fn load_t9(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 120) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 97) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 34) in
  let s31 = wr(s30, 2030, 102) in
  let s32 = wr(s31, 2031, 111) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 98) in
  let s35 = wr(s34, 2034, 105) in
  let s36 = wr(s35, 2035, 100) in
  let s37 = wr(s36, 2036, 34) in
  let s38 = wr(s37, 2037, 10) in
  s38;

fn load_t10(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 106) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 105) in
  let s33 = wr(s32, 2032, 109) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 100) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 108) in
  let s38 = wr(s37, 2037, 116) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 61) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 34) in
  let s44 = wr(s43, 2043, 105) in
  let s45 = wr(s44, 2044, 115) in
  let s46 = wr(s45, 2045, 111) in
  let s47 = wr(s46, 2046, 56) in
  let s48 = wr(s47, 2047, 54) in
  let s49 = wr(s48, 2048, 48) in
  let s50 = wr(s49, 2049, 49) in
  let s51 = wr(s50, 2050, 34) in
  let s52 = wr(s51, 2051, 10) in
  s52;

fn load_t11(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 106) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 121) in
  let s33 = wr(s32, 2032, 116) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 34) in
  let s40 = wr(s39, 2039, 98) in
  let s41 = wr(s40, 2040, 97) in
  let s42 = wr(s41, 2041, 115) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 54) in
  let s45 = wr(s44, 2044, 52) in
  let s46 = wr(s45, 2045, 34) in
  let s47 = wr(s46, 2046, 10) in
  s47;

fn load_t12(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 13) in
  let s22 = wr(s21, 2021, 10) in
  let s23 = wr(s22, 2022, 115) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 99) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 117) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 13) in
  let s37 = wr(s36, 2036, 10) in
  let s38 = wr(s37, 2037, 101) in
  let s39 = wr(s38, 2038, 120) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 97) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 34) in
  let s47 = wr(s46, 2046, 105) in
  let s48 = wr(s47, 2047, 103) in
  let s49 = wr(s48, 2048, 110) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 114) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 34) in
  let s54 = wr(s53, 2053, 13) in
  let s55 = wr(s54, 2054, 10) in
  s55;

fn load_t13(s:ints) -> ints =
  let s1 = wr(s, 2000, 35) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 104) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 97) in
  let s6 = wr(s5, 2005, 100) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 114) in
  let s9 = wr(s8, 2008, 32) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 111) in
  let s12 = wr(s11, 2011, 109) in
  let s13 = wr(s12, 2012, 109) in
  let s14 = wr(s13, 2013, 101) in
  let s15 = wr(s14, 2014, 110) in
  let s16 = wr(s15, 2015, 116) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 91) in
  let s19 = wr(s18, 2018, 116) in
  let s20 = wr(s19, 2019, 111) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 108) in
  let s23 = wr(s22, 2022, 46) in
  let s24 = wr(s23, 2023, 112) in
  let s25 = wr(s24, 2024, 121) in
  let s26 = wr(s25, 2025, 100) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 105) in
  let s31 = wr(s30, 2030, 99) in
  let s32 = wr(s31, 2031, 45) in
  let s33 = wr(s32, 2032, 99) in
  let s34 = wr(s33, 2033, 111) in
  let s35 = wr(s34, 2034, 114) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 93) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 35) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 105) in
  let s42 = wr(s41, 2041, 110) in
  let s43 = wr(s42, 2042, 108) in
  let s44 = wr(s43, 2043, 105) in
  let s45 = wr(s44, 2044, 110) in
  let s46 = wr(s45, 2045, 101) in
  let s47 = wr(s46, 2046, 10) in
  let s48 = wr(s47, 2047, 102) in
  let s49 = wr(s48, 2048, 114) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 122) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 110) in
  let s54 = wr(s53, 2053, 32) in
  let s55 = wr(s54, 2054, 61) in
  let s56 = wr(s55, 2055, 32) in
  let s57 = wr(s56, 2056, 116) in
  let s58 = wr(s57, 2057, 114) in
  let s59 = wr(s58, 2058, 117) in
  let s60 = wr(s59, 2059, 101) in
  let s61 = wr(s60, 2060, 32) in
  let s62 = wr(s61, 2061, 35) in
  let s63 = wr(s62, 2062, 32) in
  let s64 = wr(s63, 2063, 105) in
  let s65 = wr(s64, 2064, 109) in
  let s66 = wr(s65, 2065, 109) in
  let s67 = wr(s66, 2066, 117) in
  let s68 = wr(s67, 2067, 116) in
  let s69 = wr(s68, 2068, 97) in
  let s70 = wr(s69, 2069, 98) in
  let s71 = wr(s70, 2070, 108) in
  let s72 = wr(s71, 2071, 101) in
  let s73 = wr(s72, 2072, 10) in
  s73;

fn load_t14(s:ints) -> ints =
  let s1 = wr(s, 2000, 32) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 91) in
  let s4 = wr(s3, 2003, 32) in
  let s5 = wr(s4, 2004, 116) in
  let s6 = wr(s5, 2005, 111) in
  let s7 = wr(s6, 2006, 111) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 46) in
  let s10 = wr(s9, 2009, 112) in
  let s11 = wr(s10, 2010, 121) in
  let s12 = wr(s11, 2011, 100) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 110) in
  let s15 = wr(s14, 2014, 116) in
  let s16 = wr(s15, 2015, 105) in
  let s17 = wr(s16, 2016, 99) in
  let s18 = wr(s17, 2017, 45) in
  let s19 = wr(s18, 2018, 99) in
  let s20 = wr(s19, 2019, 111) in
  let s21 = wr(s20, 2020, 114) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 93) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 10) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 102) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 111) in
  let s33 = wr(s32, 2032, 109) in
  let s34 = wr(s33, 2033, 95) in
  let s35 = wr(s34, 2034, 97) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 105) in
  let s40 = wr(s39, 2039, 98) in
  let s41 = wr(s40, 2040, 117) in
  let s42 = wr(s41, 2041, 116) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 115) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 61) in
  let s47 = wr(s46, 2046, 32) in
  let s48 = wr(s47, 2047, 116) in
  let s49 = wr(s48, 2048, 114) in
  let s50 = wr(s49, 2049, 117) in
  let s51 = wr(s50, 2050, 101) in
  let s52 = wr(s51, 2051, 32) in
  let s53 = wr(s52, 2052, 32) in
  let s54 = wr(s53, 2053, 10) in
  s54;

fn load_t15(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  let s36 = wr(s35, 2035, 118) in
  let s37 = wr(s36, 2036, 97) in
  let s38 = wr(s37, 2037, 108) in
  let s39 = wr(s38, 2038, 105) in
  let s40 = wr(s39, 2039, 100) in
  let s41 = wr(s40, 2040, 97) in
  let s42 = wr(s41, 2041, 116) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 95) in
  let s45 = wr(s44, 2044, 97) in
  let s46 = wr(s45, 2045, 115) in
  let s47 = wr(s46, 2046, 115) in
  let s48 = wr(s47, 2047, 105) in
  let s49 = wr(s48, 2048, 103) in
  let s50 = wr(s49, 2049, 110) in
  let s51 = wr(s50, 2050, 109) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 110) in
  let s54 = wr(s53, 2053, 116) in
  let s55 = wr(s54, 2054, 32) in
  let s56 = wr(s55, 2055, 61) in
  let s57 = wr(s56, 2056, 32) in
  let s58 = wr(s57, 2057, 116) in
  let s59 = wr(s58, 2058, 114) in
  let s60 = wr(s59, 2059, 117) in
  let s61 = wr(s60, 2060, 101) in
  let s62 = wr(s61, 2061, 10) in
  let s63 = wr(s62, 2062, 97) in
  let s64 = wr(s63, 2063, 114) in
  let s65 = wr(s64, 2064, 98) in
  let s66 = wr(s65, 2065, 105) in
  let s67 = wr(s66, 2066, 116) in
  let s68 = wr(s67, 2067, 114) in
  let s69 = wr(s68, 2068, 97) in
  let s70 = wr(s69, 2069, 114) in
  let s71 = wr(s70, 2070, 121) in
  let s72 = wr(s71, 2071, 95) in
  let s73 = wr(s72, 2072, 116) in
  let s74 = wr(s73, 2073, 121) in
  let s75 = wr(s74, 2074, 112) in
  let s76 = wr(s75, 2075, 101) in
  let s77 = wr(s76, 2076, 115) in
  let s78 = wr(s77, 2077, 95) in
  let s79 = wr(s78, 2078, 97) in
  let s80 = wr(s79, 2079, 108) in
  let s81 = wr(s80, 2080, 108) in
  let s82 = wr(s81, 2081, 111) in
  let s83 = wr(s82, 2082, 119) in
  let s84 = wr(s83, 2083, 101) in
  let s85 = wr(s84, 2084, 100) in
  let s86 = wr(s85, 2085, 32) in
  let s87 = wr(s86, 2086, 61) in
  let s88 = wr(s87, 2087, 32) in
  let s89 = wr(s88, 2088, 102) in
  let s90 = wr(s89, 2089, 97) in
  let s91 = wr(s90, 2090, 108) in
  let s92 = wr(s91, 2091, 115) in
  let s93 = wr(s92, 2092, 101) in
  let s94 = wr(s93, 2093, 10) in
  let s95 = wr(s94, 2094, 102) in
  let s96 = wr(s95, 2095, 114) in
  let s97 = wr(s96, 2096, 111) in
  let s98 = wr(s97, 2097, 109) in
  let s99 = wr(s98, 2098, 95) in
  let s100 = wr(s99, 2099, 97) in
  let s101 = wr(s100, 2100, 116) in
  let s102 = wr(s101, 2101, 116) in
  let s103 = wr(s102, 2102, 114) in
  let s104 = wr(s103, 2103, 105) in
  let s105 = wr(s104, 2104, 98) in
  let s106 = wr(s105, 2105, 117) in
  let s107 = wr(s106, 2106, 116) in
  let s108 = wr(s107, 2107, 101) in
  let s109 = wr(s108, 2108, 115) in
  let s110 = wr(s109, 2109, 32) in
  let s111 = wr(s110, 2110, 61) in
  let s112 = wr(s111, 2111, 32) in
  let s113 = wr(s112, 2112, 116) in
  let s114 = wr(s113, 2113, 114) in
  let s115 = wr(s114, 2114, 117) in
  let s116 = wr(s115, 2115, 101) in
  let s117 = wr(s116, 2116, 10) in
  let s118 = wr(s117, 2117, 112) in
  let s119 = wr(s118, 2118, 111) in
  let s120 = wr(s119, 2119, 112) in
  let s121 = wr(s120, 2120, 117) in
  let s122 = wr(s121, 2121, 108) in
  let s123 = wr(s122, 2122, 97) in
  let s124 = wr(s123, 2123, 116) in
  let s125 = wr(s124, 2124, 101) in
  let s126 = wr(s125, 2125, 95) in
  let s127 = wr(s126, 2126, 98) in
  let s128 = wr(s127, 2127, 121) in
  let s129 = wr(s128, 2128, 95) in
  let s130 = wr(s129, 2129, 110) in
  let s131 = wr(s130, 2130, 97) in
  let s132 = wr(s131, 2131, 109) in
  let s133 = wr(s132, 2132, 101) in
  let s134 = wr(s133, 2133, 32) in
  let s135 = wr(s134, 2134, 61) in
  let s136 = wr(s135, 2135, 32) in
  let s137 = wr(s136, 2136, 116) in
  let s138 = wr(s137, 2137, 114) in
  let s139 = wr(s138, 2138, 117) in
  let s140 = wr(s139, 2139, 101) in
  let s141 = wr(s140, 2140, 10) in
  let s142 = wr(s141, 2141, 102) in
  let s143 = wr(s142, 2142, 114) in
  let s144 = wr(s143, 2143, 111) in
  let s145 = wr(s144, 2144, 122) in
  let s146 = wr(s145, 2145, 101) in
  let s147 = wr(s146, 2146, 110) in
  let s148 = wr(s147, 2147, 32) in
  let s149 = wr(s148, 2148, 61) in
  let s150 = wr(s149, 2149, 32) in
  let s151 = wr(s150, 2150, 102) in
  let s152 = wr(s151, 2151, 97) in
  let s153 = wr(s152, 2152, 108) in
  let s154 = wr(s153, 2153, 115) in
  let s155 = wr(s154, 2154, 101) in
  let s156 = wr(s155, 2155, 10) in
  s156;

fn load_t16(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 115) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 105) in
  let s30 = wr(s29, 2029, 112) in
  let s31 = wr(s30, 2030, 95) in
  let s32 = wr(s31, 2031, 119) in
  let s33 = wr(s32, 2032, 104) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 112) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 101) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 61) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 114) in
  let s47 = wr(s46, 2046, 117) in
  let s48 = wr(s47, 2047, 101) in
  let s49 = wr(s48, 2048, 10) in
  let s50 = wr(s49, 2049, 99) in
  let s51 = wr(s50, 2050, 111) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 114) in
  let s54 = wr(s53, 2053, 99) in
  let s55 = wr(s54, 2054, 101) in
  let s56 = wr(s55, 2055, 95) in
  let s57 = wr(s56, 2056, 110) in
  let s58 = wr(s57, 2057, 117) in
  let s59 = wr(s58, 2058, 109) in
  let s60 = wr(s59, 2059, 98) in
  let s61 = wr(s60, 2060, 101) in
  let s62 = wr(s61, 2061, 114) in
  let s63 = wr(s62, 2062, 115) in
  let s64 = wr(s63, 2063, 95) in
  let s65 = wr(s64, 2064, 116) in
  let s66 = wr(s65, 2065, 111) in
  let s67 = wr(s66, 2066, 95) in
  let s68 = wr(s67, 2067, 115) in
  let s69 = wr(s68, 2068, 116) in
  let s70 = wr(s69, 2069, 114) in
  let s71 = wr(s70, 2070, 32) in
  let s72 = wr(s71, 2071, 61) in
  let s73 = wr(s72, 2072, 32) in
  let s74 = wr(s73, 2073, 102) in
  let s75 = wr(s74, 2074, 97) in
  let s76 = wr(s75, 2075, 108) in
  let s77 = wr(s76, 2076, 115) in
  let s78 = wr(s77, 2077, 101) in
  let s79 = wr(s78, 2078, 10) in
  let s80 = wr(s79, 2079, 114) in
  let s81 = wr(s80, 2080, 101) in
  let s82 = wr(s81, 2081, 118) in
  let s83 = wr(s82, 2082, 97) in
  let s84 = wr(s83, 2083, 108) in
  let s85 = wr(s84, 2084, 105) in
  let s86 = wr(s85, 2085, 100) in
  let s87 = wr(s86, 2086, 97) in
  let s88 = wr(s87, 2087, 116) in
  let s89 = wr(s88, 2088, 101) in
  let s90 = wr(s89, 2089, 95) in
  let s91 = wr(s90, 2090, 105) in
  let s92 = wr(s91, 2091, 110) in
  let s93 = wr(s92, 2092, 115) in
  let s94 = wr(s93, 2093, 116) in
  let s95 = wr(s94, 2094, 97) in
  let s96 = wr(s95, 2095, 110) in
  let s97 = wr(s96, 2096, 99) in
  let s98 = wr(s97, 2097, 101) in
  let s99 = wr(s98, 2098, 115) in
  let s100 = wr(s99, 2099, 32) in
  let s101 = wr(s100, 2100, 61) in
  let s102 = wr(s101, 2101, 32) in
  let s103 = wr(s102, 2102, 34) in
  let s104 = wr(s103, 2103, 110) in
  let s105 = wr(s104, 2104, 101) in
  let s106 = wr(s105, 2105, 118) in
  let s107 = wr(s106, 2106, 101) in
  let s108 = wr(s107, 2107, 114) in
  let s109 = wr(s108, 2108, 34) in
  let s110 = wr(s109, 2109, 10) in
  let s111 = wr(s110, 2110, 101) in
  let s112 = wr(s111, 2111, 120) in
  let s113 = wr(s112, 2112, 116) in
  let s114 = wr(s113, 2113, 114) in
  let s115 = wr(s114, 2114, 97) in
  let s116 = wr(s115, 2115, 32) in
  let s117 = wr(s116, 2116, 61) in
  let s118 = wr(s117, 2117, 32) in
  let s119 = wr(s118, 2118, 34) in
  let s120 = wr(s119, 2119, 97) in
  let s121 = wr(s120, 2120, 108) in
  let s122 = wr(s121, 2121, 108) in
  let s123 = wr(s122, 2122, 111) in
  let s124 = wr(s123, 2123, 119) in
  let s125 = wr(s124, 2124, 34) in
  let s126 = wr(s125, 2125, 10) in
  let s127 = wr(s126, 2126, 115) in
  let s128 = wr(s127, 2127, 101) in
  let s129 = wr(s128, 2128, 114) in
  let s130 = wr(s129, 2129, 95) in
  let s131 = wr(s130, 2130, 106) in
  let s132 = wr(s131, 2131, 115) in
  let s133 = wr(s132, 2132, 111) in
  let s134 = wr(s133, 2133, 110) in
  let s135 = wr(s134, 2134, 95) in
  let s136 = wr(s135, 2135, 116) in
  let s137 = wr(s136, 2136, 105) in
  let s138 = wr(s137, 2137, 109) in
  let s139 = wr(s138, 2138, 101) in
  let s140 = wr(s139, 2139, 100) in
  let s141 = wr(s140, 2140, 101) in
  let s142 = wr(s141, 2141, 108) in
  let s143 = wr(s142, 2142, 116) in
  let s144 = wr(s143, 2143, 97) in
  let s145 = wr(s144, 2144, 32) in
  let s146 = wr(s145, 2145, 61) in
  let s147 = wr(s146, 2146, 32) in
  let s148 = wr(s147, 2147, 34) in
  let s149 = wr(s148, 2148, 102) in
  let s150 = wr(s149, 2149, 108) in
  let s151 = wr(s150, 2150, 111) in
  let s152 = wr(s151, 2151, 97) in
  let s153 = wr(s152, 2152, 116) in
  let s154 = wr(s153, 2153, 34) in
  let s155 = wr(s154, 2154, 10) in
  let s156 = wr(s155, 2155, 115) in
  let s157 = wr(s156, 2156, 101) in
  let s158 = wr(s157, 2157, 114) in
  let s159 = wr(s158, 2158, 95) in
  let s160 = wr(s159, 2159, 106) in
  let s161 = wr(s160, 2160, 115) in
  let s162 = wr(s161, 2161, 111) in
  let s163 = wr(s162, 2162, 110) in
  let s164 = wr(s163, 2163, 95) in
  let s165 = wr(s164, 2164, 98) in
  let s166 = wr(s165, 2165, 121) in
  let s167 = wr(s166, 2166, 116) in
  let s168 = wr(s167, 2167, 101) in
  let s169 = wr(s168, 2168, 115) in
  let s170 = wr(s169, 2169, 32) in
  let s171 = wr(s170, 2170, 61) in
  let s172 = wr(s171, 2171, 32) in
  let s173 = wr(s172, 2172, 34) in
  let s174 = wr(s173, 2173, 117) in
  let s175 = wr(s174, 2174, 116) in
  let s176 = wr(s175, 2175, 102) in
  let s177 = wr(s176, 2176, 56) in
  let s178 = wr(s177, 2177, 34) in
  let s179 = wr(s178, 2178, 10) in
  s179;

fn load_t17(s:ints) -> ints =
  let s1 = wr(s, 2000, 35) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 110) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 121) in
  let s7 = wr(s6, 2006, 32) in
  let s8 = wr(s7, 2007, 99) in
  let s9 = wr(s8, 2008, 111) in
  let s10 = wr(s9, 2009, 109) in
  let s11 = wr(s10, 2010, 109) in
  let s12 = wr(s11, 2011, 101) in
  let s13 = wr(s12, 2012, 110) in
  let s14 = wr(s13, 2013, 116) in
  let s15 = wr(s14, 2014, 10) in
  let s16 = wr(s15, 2015, 10) in
  s16;

fn load_t18(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 120) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 97) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 34) in
  let s31 = wr(s30, 2030, 102) in
  let s32 = wr(s31, 2031, 111) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 98) in
  let s35 = wr(s34, 2034, 105) in
  let s36 = wr(s35, 2035, 100) in
  let s37 = wr(s36, 2036, 35) in
  let s38 = wr(s37, 2037, 115) in
  let s39 = wr(s38, 2038, 116) in
  let s40 = wr(s39, 2039, 114) in
  let s41 = wr(s40, 2040, 105) in
  let s42 = wr(s41, 2041, 99) in
  let s43 = wr(s42, 2042, 116) in
  let s44 = wr(s43, 2043, 34) in
  let s45 = wr(s44, 2044, 10) in
  s45;

fn load_t19(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 106) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 121) in
  let s33 = wr(s32, 2032, 116) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 39) in
  let s40 = wr(s39, 2039, 104) in
  let s41 = wr(s40, 2040, 101) in
  let s42 = wr(s41, 2041, 120) in
  let s43 = wr(s42, 2042, 39) in
  let s44 = wr(s43, 2043, 10) in
  s44;

fn load_t20(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 102) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 115) in
  let s35 = wr(s34, 2034, 101) in
  s35;

fn load_t21(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 0) in
  let s36 = wr(s35, 2035, 10) in
  s36;

fn load_t22(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 122) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 102) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 115) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 7) in
  let s37 = wr(s36, 2036, 10) in
  s37;

fn load_t23(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 109) in
  let s26 = wr(s25, 2025, 95) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 105) in
  let s32 = wr(s31, 2031, 98) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 116) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 32) in
  let s38 = wr(s37, 2037, 61) in
  let s39 = wr(s38, 2038, 32) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 117) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 27) in
  let s45 = wr(s44, 2044, 10) in
  s45;

fn load_t24(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 13) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  s35;

fn load_t25(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 13) in
  s35;

fn load_t26(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 122) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 13) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 120) in
  let s38 = wr(s37, 2037, 116) in
  let s39 = wr(s38, 2038, 114) in
  let s40 = wr(s39, 2039, 97) in
  let s41 = wr(s40, 2040, 32) in
  let s42 = wr(s41, 2041, 61) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 34) in
  let s45 = wr(s44, 2044, 105) in
  let s46 = wr(s45, 2045, 103) in
  let s47 = wr(s46, 2046, 110) in
  let s48 = wr(s47, 2047, 111) in
  let s49 = wr(s48, 2048, 114) in
  let s50 = wr(s49, 2049, 101) in
  let s51 = wr(s50, 2050, 34) in
  let s52 = wr(s51, 2051, 10) in
  s52;

fn load_t27(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 105) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 116) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 61) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 102) in
  let s46 = wr(s45, 2045, 97) in
  let s47 = wr(s46, 2046, 108) in
  let s48 = wr(s47, 2047, 115) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 10) in
  s50;

fn load_t28(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 120) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 97) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 34) in
  let s31 = wr(s30, 2030, 97) in
  let s32 = wr(s31, 2031, 108) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 111) in
  let s35 = wr(s34, 2034, 119) in
  let s36 = wr(s35, 2035, 34) in
  let s37 = wr(s36, 2036, 10) in
  let s38 = wr(s37, 2037, 101) in
  let s39 = wr(s38, 2038, 120) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 97) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 34) in
  let s47 = wr(s46, 2046, 102) in
  let s48 = wr(s47, 2047, 111) in
  let s49 = wr(s48, 2048, 114) in
  let s50 = wr(s49, 2049, 98) in
  let s51 = wr(s50, 2050, 105) in
  let s52 = wr(s51, 2051, 100) in
  let s53 = wr(s52, 2052, 34) in
  let s54 = wr(s53, 2053, 10) in
  s54;

fn load_t29(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 122) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  let s36 = wr(s35, 2035, 102) in
  let s37 = wr(s36, 2036, 114) in
  let s38 = wr(s37, 2037, 111) in
  let s39 = wr(s38, 2038, 109) in
  let s40 = wr(s39, 2039, 95) in
  let s41 = wr(s40, 2040, 97) in
  let s42 = wr(s41, 2041, 116) in
  let s43 = wr(s42, 2042, 116) in
  let s44 = wr(s43, 2043, 114) in
  let s45 = wr(s44, 2044, 105) in
  let s46 = wr(s45, 2045, 98) in
  let s47 = wr(s46, 2046, 117) in
  let s48 = wr(s47, 2047, 116) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 115) in
  let s51 = wr(s50, 2050, 32) in
  let s52 = wr(s51, 2051, 61) in
  let s53 = wr(s52, 2052, 32) in
  let s54 = wr(s53, 2053, 102) in
  let s55 = wr(s54, 2054, 97) in
  let s56 = wr(s55, 2055, 108) in
  let s57 = wr(s56, 2056, 115) in
  let s58 = wr(s57, 2057, 101) in
  let s59 = wr(s58, 2058, 10) in
  let s60 = wr(s59, 2059, 102) in
  let s61 = wr(s60, 2060, 114) in
  let s62 = wr(s61, 2061, 111) in
  let s63 = wr(s62, 2062, 122) in
  let s64 = wr(s63, 2063, 101) in
  let s65 = wr(s64, 2064, 110) in
  let s66 = wr(s65, 2065, 32) in
  let s67 = wr(s66, 2066, 61) in
  let s68 = wr(s67, 2067, 32) in
  let s69 = wr(s68, 2068, 102) in
  let s70 = wr(s69, 2069, 97) in
  let s71 = wr(s70, 2070, 108) in
  let s72 = wr(s71, 2071, 115) in
  let s73 = wr(s72, 2072, 101) in
  let s74 = wr(s73, 2073, 10) in
  s74;

fn load_t30(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 115) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 105) in
  let s30 = wr(s29, 2029, 112) in
  let s31 = wr(s30, 2030, 95) in
  let s32 = wr(s31, 2031, 119) in
  let s33 = wr(s32, 2032, 104) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 112) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 101) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 61) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 114) in
  let s47 = wr(s46, 2046, 117) in
  let s48 = wr(s47, 2047, 101) in
  let s49 = wr(s48, 2048, 10) in
  let s50 = wr(s49, 2049, 115) in
  let s51 = wr(s50, 2050, 116) in
  let s52 = wr(s51, 2051, 114) in
  let s53 = wr(s52, 2052, 95) in
  let s54 = wr(s53, 2053, 115) in
  let s55 = wr(s54, 2054, 116) in
  let s56 = wr(s55, 2055, 114) in
  let s57 = wr(s56, 2056, 105) in
  let s58 = wr(s57, 2057, 112) in
  let s59 = wr(s58, 2058, 95) in
  let s60 = wr(s59, 2059, 119) in
  let s61 = wr(s60, 2060, 104) in
  let s62 = wr(s61, 2061, 105) in
  let s63 = wr(s62, 2062, 116) in
  let s64 = wr(s63, 2063, 101) in
  let s65 = wr(s64, 2064, 115) in
  let s66 = wr(s65, 2065, 112) in
  let s67 = wr(s66, 2066, 97) in
  let s68 = wr(s67, 2067, 99) in
  let s69 = wr(s68, 2068, 101) in
  let s70 = wr(s69, 2069, 32) in
  let s71 = wr(s70, 2070, 61) in
  let s72 = wr(s71, 2071, 32) in
  let s73 = wr(s72, 2072, 102) in
  let s74 = wr(s73, 2073, 97) in
  let s75 = wr(s74, 2074, 108) in
  let s76 = wr(s75, 2075, 115) in
  let s77 = wr(s76, 2076, 101) in
  let s78 = wr(s77, 2077, 10) in
  s78;

fn load_t31(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 117) in
  let s23 = wr(s22, 2022, 110) in
  let s24 = wr(s23, 2023, 107) in
  let s25 = wr(s24, 2024, 110) in
  let s26 = wr(s25, 2025, 111) in
  let s27 = wr(s26, 2026, 119) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 95) in
  let s30 = wr(s29, 2029, 107) in
  let s31 = wr(s30, 2030, 101) in
  let s32 = wr(s31, 2031, 121) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 61) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 114) in
  let s38 = wr(s37, 2037, 117) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 10) in
  s40;

fn load_t32(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 95) in
  let s29 = wr(s28, 2028, 109) in
  let s30 = wr(s29, 2029, 111) in
  let s31 = wr(s30, 2030, 100) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 61) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 114) in
  let s38 = wr(s37, 2037, 117) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 10) in
  s40;

fn load_t33(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 97) in
  let s23 = wr(s22, 2022, 108) in
  let s24 = wr(s23, 2023, 108) in
  let s25 = wr(s24, 2024, 111) in
  let s26 = wr(s25, 2025, 119) in
  let s27 = wr(s26, 2026, 95) in
  let s28 = wr(s27, 2027, 109) in
  let s29 = wr(s28, 2028, 117) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 97) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 105) in
  let s34 = wr(s33, 2033, 111) in
  let s35 = wr(s34, 2034, 110) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 102) in
  let s40 = wr(s39, 2039, 97) in
  let s41 = wr(s40, 2040, 108) in
  let s42 = wr(s41, 2041, 115) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 10) in
  s44;

fn load_t34(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 118) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 115) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 110) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 34) in
  let s33 = wr(s32, 2032, 50) in
  let s34 = wr(s33, 2033, 34) in
  let s35 = wr(s34, 2034, 10) in
  s35;

fn load_t35(s:ints) -> ints =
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
  let s14 = wr(s13, 2013, 115) in
  let s15 = wr(s14, 2014, 116) in
  let s16 = wr(s15, 2015, 114) in
  let s17 = wr(s16, 2016, 105) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 116) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 61) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 10) in
  s27;

fn load_t36(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 46) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 120) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 97) in
  let s26 = wr(s25, 2025, 93) in
  let s27 = wr(s26, 2026, 10) in
  let s28 = wr(s27, 2027, 115) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 105) in
  let s32 = wr(s31, 2031, 99) in
  let s33 = wr(s32, 2032, 116) in
  let s34 = wr(s33, 2033, 32) in
  let s35 = wr(s34, 2034, 61) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 117) in
  let s40 = wr(s39, 2039, 101) in
  let s41 = wr(s40, 2040, 10) in
  s41;

fn load_t37(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  let s36 = wr(s35, 2035, 91) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 111) in
  let s39 = wr(s38, 2038, 111) in
  let s40 = wr(s39, 2039, 108) in
  let s41 = wr(s40, 2040, 46) in
  let s42 = wr(s41, 2041, 112) in
  let s43 = wr(s42, 2042, 121) in
  let s44 = wr(s43, 2043, 100) in
  let s45 = wr(s44, 2044, 97) in
  let s46 = wr(s45, 2045, 110) in
  let s47 = wr(s46, 2046, 116) in
  let s48 = wr(s47, 2047, 105) in
  let s49 = wr(s48, 2048, 99) in
  let s50 = wr(s49, 2049, 45) in
  let s51 = wr(s50, 2050, 99) in
  let s52 = wr(s51, 2051, 111) in
  let s53 = wr(s52, 2052, 114) in
  let s54 = wr(s53, 2053, 101) in
  let s55 = wr(s54, 2054, 93) in
  let s56 = wr(s55, 2055, 10) in
  let s57 = wr(s56, 2056, 102) in
  let s58 = wr(s57, 2057, 114) in
  let s59 = wr(s58, 2058, 111) in
  let s60 = wr(s59, 2059, 122) in
  let s61 = wr(s60, 2060, 101) in
  let s62 = wr(s61, 2061, 110) in
  let s63 = wr(s62, 2062, 32) in
  let s64 = wr(s63, 2063, 61) in
  let s65 = wr(s64, 2064, 32) in
  let s66 = wr(s65, 2065, 102) in
  let s67 = wr(s66, 2066, 97) in
  let s68 = wr(s67, 2067, 108) in
  let s69 = wr(s68, 2068, 115) in
  let s70 = wr(s69, 2069, 101) in
  let s71 = wr(s70, 2070, 10) in
  s71;

fn load_t38(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 121) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 115) in
  let s34 = wr(s33, 2033, 10) in
  s34;

fn load_t39(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 102) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 122) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 49) in
  let s32 = wr(s31, 2031, 10) in
  s32;

fn load_t40(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 112) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 112) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 108) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 121) in
  let s33 = wr(s32, 2032, 95) in
  let s34 = wr(s33, 2033, 110) in
  let s35 = wr(s34, 2034, 97) in
  let s36 = wr(s35, 2035, 109) in
  let s37 = wr(s36, 2036, 101) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 61) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 34) in
  let s42 = wr(s41, 2041, 116) in
  let s43 = wr(s42, 2042, 114) in
  let s44 = wr(s43, 2043, 117) in
  let s45 = wr(s44, 2044, 101) in
  let s46 = wr(s45, 2045, 34) in
  let s47 = wr(s46, 2046, 10) in
  s47;

fn load_t41(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 95) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 117) in
  let s31 = wr(s30, 2030, 109) in
  let s32 = wr(s31, 2031, 98) in
  let s33 = wr(s32, 2032, 101) in
  let s34 = wr(s33, 2033, 114) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 95) in
  let s37 = wr(s36, 2036, 116) in
  let s38 = wr(s37, 2037, 111) in
  let s39 = wr(s38, 2038, 95) in
  let s40 = wr(s39, 2039, 115) in
  let s41 = wr(s40, 2040, 116) in
  let s42 = wr(s41, 2041, 114) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 116) in
  let s47 = wr(s46, 2046, 114) in
  let s48 = wr(s47, 2047, 117) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 32) in
  let s51 = wr(s50, 2050, 102) in
  let s52 = wr(s51, 2051, 97) in
  let s53 = wr(s52, 2052, 108) in
  let s54 = wr(s53, 2053, 115) in
  let s55 = wr(s54, 2054, 101) in
  let s56 = wr(s55, 2055, 10) in
  s56;

fn load_t42(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 120) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 97) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 10) in
  s29;

fn load_t43(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 32) in
  let s33 = wr(s32, 2032, 35) in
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

fn load_t44(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 106) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 95) in
  let s31 = wr(s30, 2030, 98) in
  let s32 = wr(s31, 2031, 121) in
  let s33 = wr(s32, 2032, 116) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 115) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 10) in
  s39;

fn load_t45(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 10) in
  let s21 = wr(s20, 2020, 115) in
  let s22 = wr(s21, 2021, 116) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 105) in
  let s25 = wr(s24, 2024, 99) in
  let s26 = wr(s25, 2025, 116) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 117) in
  let s33 = wr(s32, 2032, 101) in
  let s34 = wr(s33, 2033, 10) in
  s34;

fn load_t46(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 120) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 97) in
  let s27 = wr(s26, 2026, 10) in
  s27;

fn load_t47(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 112) in
  let s8 = wr(s7, 2007, 121) in
  let s9 = wr(s8, 2008, 100) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 116) in
  let s13 = wr(s12, 2012, 105) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 45) in
  let s16 = wr(s15, 2015, 99) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 93) in
  let s21 = wr(s20, 2020, 10) in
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
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 16, ok) in
  let s4 = wr(s3, 64, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 49) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 17, ok) in
  let s4 = wr(s3, 65, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 52) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 18, ok) in
  let s4 = wr(s3, 66, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 44) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 19, ok) in
  let s4 = wr(s3, 67, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 46) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 20, ok) in
  let s4 = wr(s3, 68, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 21, ok) in
  let s4 = wr(s3, 69, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 50) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 22, ok) in
  let s4 = wr(s3, 70, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 50) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 23, ok) in
  let s4 = wr(s3, 71, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 53) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 24, ok) in
  let s4 = wr(s3, 72, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 38) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 25, ok) in
  let s4 = wr(s3, 73, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 52) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 26, ok) in
  let s4 = wr(s3, 74, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 47) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 27, ok) in
  let s4 = wr(s3, 75, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 55) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 28, ok) in
  let s4 = wr(s3, 76, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 73) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 29, ok) in
  let s4 = wr(s3, 77, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 54) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 30, ok) in
  let s4 = wr(s3, 78, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 156) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 31, ok) in
  let s4 = wr(s3, 79, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 179) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 32, ok) in
  let s4 = wr(s3, 80, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 16) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 33, ok) in
  let s4 = wr(s3, 81, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 45) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 34, ok) in
  let s4 = wr(s3, 82, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 44) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 35, ok) in
  let s4 = wr(s3, 83, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 36, ok) in
  let s4 = wr(s3, 84, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 36) in
  let err = rd(s2, 4000) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 37, ok) in
  let s4 = wr(s3, 85, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 37) in
  let err = rd(s2, 4000) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 38, ok) in
  let s4 = wr(s3, 86, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 45) in
  let err = rd(s2, 4000) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 39, ok) in
  let s4 = wr(s3, 87, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 40, ok) in
  let s4 = wr(s3, 88, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 41, ok) in
  let s4 = wr(s3, 89, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 52) in
  let err = rd(s2, 4000) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 42, ok) in
  let s4 = wr(s3, 90, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 50) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 43, ok) in
  let s4 = wr(s3, 91, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 54) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 44, ok) in
  let s4 = wr(s3, 92, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 74) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 45, ok) in
  let s4 = wr(s3, 93, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 78) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 46, ok) in
  let s4 = wr(s3, 94, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 40) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 47, ok) in
  let s4 = wr(s3, 95, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 40) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 48, ok) in
  let s4 = wr(s3, 96, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 44) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 49, ok) in
  let s4 = wr(s3, 97, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 50, ok) in
  let s4 = wr(s3, 98, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 27) in
  let err = rd(s2, 4000) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 51, ok) in
  let s4 = wr(s3, 99, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 41) in
  let err = rd(s2, 4000) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 52, ok) in
  let s4 = wr(s3, 100, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 71) in
  let err = rd(s2, 4000) in
  let ok = (err == 5) ? 1 : 0 in
  let s3 = wr(s2, 53, ok) in
  let s4 = wr(s3, 101, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 54, ok) in
  let s4 = wr(s3, 102, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 55, ok) in
  let s4 = wr(s3, 103, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 47) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 56, ok) in
  let s4 = wr(s3, 104, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 56) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 57, ok) in
  let s4 = wr(s3, 105, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let ok = (err == 8) ? 1 : 0 in
  let s3 = wr(s2, 58, ok) in
  let s4 = wr(s3, 106, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 42) in
  let err = rd(s2, 4000) in
  let ok = (err == 8) ? 1 : 0 in
  let s3 = wr(s2, 59, ok) in
  let s4 = wr(s3, 107, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 39) in
  let err = rd(s2, 4000) in
  let ok = (err == 8) ? 1 : 0 in
  let s3 = wr(s2, 60, ok) in
  let s4 = wr(s3, 108, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 61, ok) in
  let s4 = wr(s3, 109, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 27) in
  let err = rd(s2, 4000) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 62, ok) in
  let s4 = wr(s3, 110, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 63, ok) in
  let s4 = wr(s3, 111, err) in
  let pc = rd(s4, 4030) in
  wr(s4, 4030, pc + ok);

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
  let h1 = wr(t47, 0, 1348027459) in
  let h2 = wr(h1, 1, 1) in
  let h3 = wr(h2, 2, 48) in
  let h4 = wr(h3, 3, pc) in
  let h5 = wr(h4, 4, (pc == 48) ? 1 : 0) in
  let h6 = wr(h5, 5, 0) in
  let h7 = wr(h6, 6, 0) in
  wr(h7, 7, 0);
