fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_cattrs(a:int, b:int, ln:int) -> int = (ln == 11 && a == 252753 && b == 512550) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 32 && a == 313509 && b == 826694) ? 1 :
  (ln == 15 && a == 627843 && b == 403185) ? 2 :
  (ln == 8 && a == 964067 && b == 109271) ? 4 :
  (ln == 7 && a == 979318 && b == 607960) ? 8 :
  (ln == 17 && a == 43872 && b == 403439) ? 16 :
  (ln == 19 && a == 654812 && b == 249880) ? 32 :
  (ln == 24 && a == 679665 && b == 780747) ? 64 :
  (ln == 15 && a == 702684 && b == 626818) ? 128 :
  (ln == 18 && a == 661737 && b == 131670) ? 256 :
  (ln == 9 && a == 852608 && b == 701918) ? 512 :
  (ln == 12 && a == 415097 && b == 127117) ? 1024 :
  (ln == 14 && a == 805934 && b == 585365) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 16 || bit == 32 || bit == 64 || bit == 128 || bit == 256 || bit == 512 || bit == 1024 || bit == 2048) ? 1 : 0;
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
  (is_sec_cattrs(a, b, ln) == 0) ? set_err(s, 4) :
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
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 115) in
  let s17 = wr(s16, 2017, 116) in
  let s18 = wr(s17, 2018, 114) in
  let s19 = wr(s18, 2019, 117) in
  let s20 = wr(s19, 2020, 99) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 117) in
  let s23 = wr(s22, 2023, 114) in
  let s24 = wr(s23, 2024, 101) in
  let s25 = wr(s24, 2025, 95) in
  let s26 = wr(s25, 2026, 99) in
  let s27 = wr(s26, 2027, 111) in
  let s28 = wr(s27, 2028, 108) in
  let s29 = wr(s28, 2029, 108) in
  let s30 = wr(s29, 2030, 101) in
  let s31 = wr(s30, 2031, 99) in
  let s32 = wr(s31, 2032, 116) in
  let s33 = wr(s32, 2033, 105) in
  let s34 = wr(s33, 2034, 111) in
  let s35 = wr(s34, 2035, 110) in
  let s36 = wr(s35, 2036, 95) in
  let s37 = wr(s36, 2037, 111) in
  let s38 = wr(s37, 2038, 118) in
  let s39 = wr(s38, 2039, 101) in
  let s40 = wr(s39, 2040, 114) in
  let s41 = wr(s40, 2041, 114) in
  let s42 = wr(s41, 2042, 105) in
  let s43 = wr(s42, 2043, 100) in
  let s44 = wr(s43, 2044, 101) in
  let s45 = wr(s44, 2045, 115) in
  let s46 = wr(s45, 2046, 32) in
  let s47 = wr(s46, 2047, 61) in
  let s48 = wr(s47, 2048, 32) in
  let s49 = wr(s48, 2049, 34) in
  let s50 = wr(s49, 2050, 108) in
  let s51 = wr(s50, 2051, 105) in
  let s52 = wr(s51, 2052, 115) in
  let s53 = wr(s52, 2053, 116) in
  let s54 = wr(s53, 2054, 34) in
  wr(s54, 2055, 10);

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 56) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 16, ok) in
  let s4 = wr(s3, 64, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t1(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 114) in
  let s15 = wr(s14, 2015, 101) in
  let s16 = wr(s15, 2016, 110) in
  let s17 = wr(s16, 2017, 97) in
  let s18 = wr(s17, 2018, 109) in
  let s19 = wr(s18, 2019, 101) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 115) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 114) in
  let s24 = wr(s23, 2024, 97) in
  let s25 = wr(s24, 2025, 116) in
  let s26 = wr(s25, 2026, 101) in
  let s27 = wr(s26, 2027, 103) in
  let s28 = wr(s27, 2028, 121) in
  let s29 = wr(s28, 2029, 32) in
  let s30 = wr(s29, 2030, 61) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 34) in
  let s33 = wr(s32, 2033, 99) in
  let s34 = wr(s33, 2034, 97) in
  let s35 = wr(s34, 2035, 109) in
  let s36 = wr(s35, 2036, 101) in
  let s37 = wr(s36, 2037, 108) in
  let s38 = wr(s37, 2038, 34) in
  wr(s38, 2039, 10);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 40) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 17, ok) in
  let s4 = wr(s3, 65, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t2(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 101) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 99) in
  let s17 = wr(s16, 2017, 111) in
  let s18 = wr(s17, 2018, 100) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 103) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 61) in
  let s24 = wr(s23, 2024, 32) in
  let s25 = wr(s24, 2025, 34) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 116) in
  let s28 = wr(s27, 2028, 102) in
  let s29 = wr(s28, 2029, 45) in
  let s30 = wr(s29, 2030, 56) in
  let s31 = wr(s30, 2031, 34) in
  wr(s31, 2032, 10);

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 18, ok) in
  let s4 = wr(s3, 66, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t3(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 118) in
  let s15 = wr(s14, 2015, 101) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 115) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 111) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 32) in
  let s22 = wr(s21, 2022, 61) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 34) in
  let s25 = wr(s24, 2025, 50) in
  let s26 = wr(s25, 2026, 52) in
  let s27 = wr(s26, 2027, 46) in
  let s28 = wr(s27, 2028, 49) in
  let s29 = wr(s28, 2029, 34) in
  wr(s29, 2030, 10);

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 19, ok) in
  let s4 = wr(s3, 67, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t4(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 102) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 98) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 100) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 101) in
  let s22 = wr(s21, 2022, 120) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 95) in
  let s27 = wr(s26, 2027, 107) in
  let s28 = wr(s27, 2028, 101) in
  let s29 = wr(s28, 2029, 121) in
  let s30 = wr(s29, 2030, 115) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 61) in
  let s33 = wr(s32, 2033, 32) in
  let s34 = wr(s33, 2034, 116) in
  let s35 = wr(s34, 2035, 114) in
  let s36 = wr(s35, 2036, 117) in
  let s37 = wr(s36, 2037, 101) in
  wr(s37, 2038, 10);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 39) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 20, ok) in
  let s4 = wr(s3, 68, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t5(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 100) in
  let s15 = wr(s14, 2015, 101) in
  let s16 = wr(s15, 2016, 116) in
  let s17 = wr(s16, 2017, 97) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 101) in
  let s21 = wr(s20, 2021, 100) in
  let s22 = wr(s21, 2022, 95) in
  let s23 = wr(s22, 2023, 118) in
  let s24 = wr(s23, 2024, 97) in
  let s25 = wr(s24, 2025, 108) in
  let s26 = wr(s25, 2026, 105) in
  let s27 = wr(s26, 2027, 100) in
  let s28 = wr(s27, 2028, 97) in
  let s29 = wr(s28, 2029, 116) in
  let s30 = wr(s29, 2030, 105) in
  let s31 = wr(s30, 2031, 111) in
  let s32 = wr(s31, 2032, 110) in
  let s33 = wr(s32, 2033, 32) in
  let s34 = wr(s33, 2034, 61) in
  let s35 = wr(s34, 2035, 32) in
  let s36 = wr(s35, 2036, 102) in
  let s37 = wr(s36, 2037, 97) in
  let s38 = wr(s37, 2038, 108) in
  let s39 = wr(s38, 2039, 115) in
  let s40 = wr(s39, 2040, 101) in
  wr(s40, 2041, 10);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 42) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 21, ok) in
  let s4 = wr(s3, 69, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t6(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 112) in
  let s15 = wr(s14, 2015, 114) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 102) in
  let s18 = wr(s17, 2018, 101) in
  let s19 = wr(s18, 2019, 114) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 105) in
  let s26 = wr(s25, 2026, 98) in
  let s27 = wr(s26, 2027, 95) in
  let s28 = wr(s27, 2028, 99) in
  let s29 = wr(s28, 2029, 111) in
  let s30 = wr(s29, 2030, 110) in
  let s31 = wr(s30, 2031, 118) in
  let s32 = wr(s31, 2032, 101) in
  let s33 = wr(s32, 2033, 114) in
  let s34 = wr(s33, 2034, 116) in
  let s35 = wr(s34, 2035, 101) in
  let s36 = wr(s35, 2036, 114) in
  let s37 = wr(s36, 2037, 115) in
  let s38 = wr(s37, 2038, 32) in
  let s39 = wr(s38, 2039, 61) in
  let s40 = wr(s39, 2040, 32) in
  let s41 = wr(s40, 2041, 116) in
  let s42 = wr(s41, 2042, 114) in
  let s43 = wr(s42, 2043, 117) in
  let s44 = wr(s43, 2044, 101) in
  wr(s44, 2045, 10);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 46) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 22, ok) in
  let s4 = wr(s3, 70, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t7(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 111) in
  let s15 = wr(s14, 2015, 109) in
  let s16 = wr(s15, 2016, 105) in
  let s17 = wr(s16, 2017, 116) in
  let s18 = wr(s17, 2018, 95) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 102) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 100) in
  let s23 = wr(s22, 2023, 101) in
  let s24 = wr(s23, 2024, 102) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 108) in
  let s28 = wr(s27, 2028, 116) in
  let s29 = wr(s28, 2029, 32) in
  let s30 = wr(s29, 2030, 61) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 102) in
  let s33 = wr(s32, 2033, 97) in
  let s34 = wr(s33, 2034, 108) in
  let s35 = wr(s34, 2035, 115) in
  let s36 = wr(s35, 2036, 101) in
  wr(s36, 2037, 10);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 38) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 23, ok) in
  let s4 = wr(s3, 71, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t8(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 105) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 99) in
  let s17 = wr(s16, 2017, 108) in
  let s18 = wr(s17, 2018, 117) in
  let s19 = wr(s18, 2019, 100) in
  let s20 = wr(s19, 2020, 101) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 115) in
  let s23 = wr(s22, 2023, 117) in
  let s24 = wr(s23, 2024, 98) in
  let s25 = wr(s24, 2025, 99) in
  let s26 = wr(s25, 2026, 108) in
  let s27 = wr(s26, 2027, 97) in
  let s28 = wr(s27, 2028, 115) in
  let s29 = wr(s28, 2029, 115) in
  let s30 = wr(s29, 2030, 101) in
  let s31 = wr(s30, 2031, 115) in
  let s32 = wr(s31, 2032, 32) in
  let s33 = wr(s32, 2033, 61) in
  let s34 = wr(s33, 2034, 32) in
  let s35 = wr(s34, 2035, 116) in
  let s36 = wr(s35, 2036, 114) in
  let s37 = wr(s36, 2037, 117) in
  let s38 = wr(s37, 2038, 101) in
  wr(s38, 2039, 10);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 40) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 24, ok) in
  let s4 = wr(s3, 72, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t9(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 95) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 105) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 115) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 61) in
  let s25 = wr(s24, 2025, 32) in
  let s26 = wr(s25, 2026, 102) in
  let s27 = wr(s26, 2027, 97) in
  let s28 = wr(s27, 2028, 108) in
  let s29 = wr(s28, 2029, 115) in
  let s30 = wr(s29, 2030, 101) in
  wr(s30, 2031, 10);

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 25, ok) in
  let s4 = wr(s3, 73, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t10(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 115) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 105) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 116) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 121) in
  let s23 = wr(s22, 2023, 112) in
  let s24 = wr(s23, 2024, 101) in
  let s25 = wr(s24, 2025, 115) in
  let s26 = wr(s25, 2026, 32) in
  let s27 = wr(s26, 2027, 61) in
  let s28 = wr(s27, 2028, 32) in
  let s29 = wr(s28, 2029, 116) in
  let s30 = wr(s29, 2030, 114) in
  let s31 = wr(s30, 2031, 117) in
  let s32 = wr(s31, 2032, 101) in
  wr(s32, 2033, 10);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 26, ok) in
  let s4 = wr(s3, 74, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t11(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 99) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 114) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 101) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 115) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 114) in
  let s24 = wr(s23, 2024, 105) in
  let s25 = wr(s24, 2025, 110) in
  let s26 = wr(s25, 2026, 103) in
  let s27 = wr(s26, 2027, 115) in
  let s28 = wr(s27, 2028, 32) in
  let s29 = wr(s28, 2029, 61) in
  let s30 = wr(s29, 2030, 32) in
  let s31 = wr(s30, 2031, 102) in
  let s32 = wr(s31, 2032, 97) in
  let s33 = wr(s32, 2033, 108) in
  let s34 = wr(s33, 2034, 115) in
  let s35 = wr(s34, 2035, 101) in
  wr(s35, 2036, 10);

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 37) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 27, ok) in
  let s4 = wr(s3, 75, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t12(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 13) in
  let s14 = wr(s13, 2014, 10) in
  let s15 = wr(s14, 2015, 102) in
  let s16 = wr(s15, 2016, 111) in
  let s17 = wr(s16, 2017, 114) in
  let s18 = wr(s17, 2018, 98) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 100) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 101) in
  let s23 = wr(s22, 2023, 120) in
  let s24 = wr(s23, 2024, 116) in
  let s25 = wr(s24, 2025, 114) in
  let s26 = wr(s25, 2026, 97) in
  let s27 = wr(s26, 2027, 95) in
  let s28 = wr(s27, 2028, 107) in
  let s29 = wr(s28, 2029, 101) in
  let s30 = wr(s29, 2030, 121) in
  let s31 = wr(s30, 2031, 115) in
  let s32 = wr(s31, 2032, 32) in
  let s33 = wr(s32, 2033, 61) in
  let s34 = wr(s33, 2034, 32) in
  let s35 = wr(s34, 2035, 116) in
  let s36 = wr(s35, 2036, 114) in
  let s37 = wr(s36, 2037, 117) in
  let s38 = wr(s37, 2038, 101) in
  let s39 = wr(s38, 2039, 13) in
  let s40 = wr(s39, 2040, 10) in
  let s41 = wr(s40, 2041, 117) in
  let s42 = wr(s41, 2042, 115) in
  let s43 = wr(s42, 2043, 101) in
  let s44 = wr(s43, 2044, 95) in
  let s45 = wr(s44, 2045, 97) in
  let s46 = wr(s45, 2046, 108) in
  let s47 = wr(s46, 2047, 105) in
  let s48 = wr(s47, 2048, 97) in
  let s49 = wr(s48, 2049, 115) in
  let s50 = wr(s49, 2050, 32) in
  let s51 = wr(s50, 2051, 61) in
  let s52 = wr(s51, 2052, 32) in
  let s53 = wr(s52, 2053, 102) in
  let s54 = wr(s53, 2054, 97) in
  let s55 = wr(s54, 2055, 108) in
  let s56 = wr(s55, 2056, 115) in
  let s57 = wr(s56, 2057, 101) in
  let s58 = wr(s57, 2058, 13) in
  wr(s58, 2059, 10);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 60) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 28, ok) in
  let s4 = wr(s3, 76, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t13(s:ints) -> ints =
  let s0 = wr(s, 2000, 35) in
  let s1 = wr(s0, 2001, 32) in
  let s2 = wr(s1, 2002, 104) in
  let s3 = wr(s2, 2003, 101) in
  let s4 = wr(s3, 2004, 97) in
  let s5 = wr(s4, 2005, 100) in
  let s6 = wr(s5, 2006, 101) in
  let s7 = wr(s6, 2007, 114) in
  let s8 = wr(s7, 2008, 32) in
  let s9 = wr(s8, 2009, 99) in
  let s10 = wr(s9, 2010, 111) in
  let s11 = wr(s10, 2011, 109) in
  let s12 = wr(s11, 2012, 109) in
  let s13 = wr(s12, 2013, 101) in
  let s14 = wr(s13, 2014, 110) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 10) in
  let s17 = wr(s16, 2017, 91) in
  let s18 = wr(s17, 2018, 116) in
  let s19 = wr(s18, 2019, 111) in
  let s20 = wr(s19, 2020, 111) in
  let s21 = wr(s20, 2021, 108) in
  let s22 = wr(s21, 2022, 46) in
  let s23 = wr(s22, 2023, 99) in
  let s24 = wr(s23, 2024, 97) in
  let s25 = wr(s24, 2025, 116) in
  let s26 = wr(s25, 2026, 116) in
  let s27 = wr(s26, 2027, 114) in
  let s28 = wr(s27, 2028, 115) in
  let s29 = wr(s28, 2029, 93) in
  let s30 = wr(s29, 2030, 32) in
  let s31 = wr(s30, 2031, 35) in
  let s32 = wr(s31, 2032, 32) in
  let s33 = wr(s32, 2033, 105) in
  let s34 = wr(s33, 2034, 110) in
  let s35 = wr(s34, 2035, 108) in
  let s36 = wr(s35, 2036, 105) in
  let s37 = wr(s36, 2037, 110) in
  let s38 = wr(s37, 2038, 101) in
  let s39 = wr(s38, 2039, 10) in
  let s40 = wr(s39, 2040, 35) in
  let s41 = wr(s40, 2041, 32) in
  let s42 = wr(s41, 2042, 109) in
  let s43 = wr(s42, 2043, 105) in
  let s44 = wr(s43, 2044, 100) in
  let s45 = wr(s44, 2045, 10) in
  let s46 = wr(s45, 2046, 117) in
  let s47 = wr(s46, 2047, 115) in
  let s48 = wr(s47, 2048, 101) in
  let s49 = wr(s48, 2049, 95) in
  let s50 = wr(s49, 2050, 97) in
  let s51 = wr(s50, 2051, 108) in
  let s52 = wr(s51, 2052, 105) in
  let s53 = wr(s52, 2053, 97) in
  let s54 = wr(s53, 2054, 115) in
  let s55 = wr(s54, 2055, 32) in
  let s56 = wr(s55, 2056, 61) in
  let s57 = wr(s56, 2057, 32) in
  let s58 = wr(s57, 2058, 116) in
  let s59 = wr(s58, 2059, 114) in
  let s60 = wr(s59, 2060, 117) in
  let s61 = wr(s60, 2061, 101) in
  let s62 = wr(s61, 2062, 32) in
  let s63 = wr(s62, 2063, 35) in
  let s64 = wr(s63, 2064, 32) in
  let s65 = wr(s64, 2065, 111) in
  let s66 = wr(s65, 2066, 107) in
  wr(s66, 2067, 10);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 68) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 29, ok) in
  let s4 = wr(s3, 77, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t14(s:ints) -> ints =
  let s0 = wr(s, 2000, 32) in
  let s1 = wr(s0, 2001, 32) in
  let s2 = wr(s1, 2002, 91) in
  let s3 = wr(s2, 2003, 32) in
  let s4 = wr(s3, 2004, 32) in
  let s5 = wr(s4, 2005, 116) in
  let s6 = wr(s5, 2006, 111) in
  let s7 = wr(s6, 2007, 111) in
  let s8 = wr(s7, 2008, 108) in
  let s9 = wr(s8, 2009, 46) in
  let s10 = wr(s9, 2010, 99) in
  let s11 = wr(s10, 2011, 97) in
  let s12 = wr(s11, 2012, 116) in
  let s13 = wr(s12, 2013, 116) in
  let s14 = wr(s13, 2014, 114) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 32) in
  let s17 = wr(s16, 2017, 32) in
  let s18 = wr(s17, 2018, 93) in
  let s19 = wr(s18, 2019, 32) in
  let s20 = wr(s19, 2020, 32) in
  let s21 = wr(s20, 2021, 10) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 115) in
  let s25 = wr(s24, 2025, 116) in
  let s26 = wr(s25, 2026, 114) in
  let s27 = wr(s26, 2027, 105) in
  let s28 = wr(s27, 2028, 99) in
  let s29 = wr(s28, 2029, 116) in
  let s30 = wr(s29, 2030, 95) in
  let s31 = wr(s30, 2031, 116) in
  let s32 = wr(s31, 2032, 121) in
  let s33 = wr(s32, 2033, 112) in
  let s34 = wr(s33, 2034, 101) in
  let s35 = wr(s34, 2035, 115) in
  let s36 = wr(s35, 2036, 32) in
  let s37 = wr(s36, 2037, 32) in
  let s38 = wr(s37, 2038, 61) in
  let s39 = wr(s38, 2039, 32) in
  let s40 = wr(s39, 2040, 32) in
  let s41 = wr(s40, 2041, 102) in
  let s42 = wr(s41, 2042, 97) in
  let s43 = wr(s42, 2043, 108) in
  let s44 = wr(s43, 2044, 115) in
  let s45 = wr(s44, 2045, 101) in
  let s46 = wr(s45, 2046, 32) in
  let s47 = wr(s46, 2047, 32) in
  wr(s47, 2048, 10);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 49) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 30, ok) in
  let s4 = wr(s3, 78, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t15(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 102) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 98) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 100) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 101) in
  let s22 = wr(s21, 2022, 120) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 95) in
  let s27 = wr(s26, 2027, 107) in
  let s28 = wr(s27, 2028, 101) in
  let s29 = wr(s28, 2029, 121) in
  let s30 = wr(s29, 2030, 115) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 61) in
  let s33 = wr(s32, 2033, 32) in
  let s34 = wr(s33, 2034, 116) in
  let s35 = wr(s34, 2035, 114) in
  let s36 = wr(s35, 2036, 117) in
  let s37 = wr(s36, 2037, 101) in
  let s38 = wr(s37, 2038, 10) in
  let s39 = wr(s38, 2039, 100) in
  let s40 = wr(s39, 2040, 101) in
  let s41 = wr(s40, 2041, 116) in
  let s42 = wr(s41, 2042, 97) in
  let s43 = wr(s42, 2043, 105) in
  let s44 = wr(s43, 2044, 108) in
  let s45 = wr(s44, 2045, 101) in
  let s46 = wr(s45, 2046, 100) in
  let s47 = wr(s46, 2047, 95) in
  let s48 = wr(s47, 2048, 118) in
  let s49 = wr(s48, 2049, 97) in
  let s50 = wr(s49, 2050, 108) in
  let s51 = wr(s50, 2051, 105) in
  let s52 = wr(s51, 2052, 100) in
  let s53 = wr(s52, 2053, 97) in
  let s54 = wr(s53, 2054, 116) in
  let s55 = wr(s54, 2055, 105) in
  let s56 = wr(s55, 2056, 111) in
  let s57 = wr(s56, 2057, 110) in
  let s58 = wr(s57, 2058, 32) in
  let s59 = wr(s58, 2059, 61) in
  let s60 = wr(s59, 2060, 32) in
  let s61 = wr(s60, 2061, 116) in
  let s62 = wr(s61, 2062, 114) in
  let s63 = wr(s62, 2063, 117) in
  let s64 = wr(s63, 2064, 101) in
  let s65 = wr(s64, 2065, 10) in
  let s66 = wr(s65, 2066, 117) in
  let s67 = wr(s66, 2067, 115) in
  let s68 = wr(s67, 2068, 101) in
  let s69 = wr(s68, 2069, 95) in
  let s70 = wr(s69, 2070, 97) in
  let s71 = wr(s70, 2071, 108) in
  let s72 = wr(s71, 2072, 105) in
  let s73 = wr(s72, 2073, 97) in
  let s74 = wr(s73, 2074, 115) in
  let s75 = wr(s74, 2075, 32) in
  let s76 = wr(s75, 2076, 61) in
  let s77 = wr(s76, 2077, 32) in
  let s78 = wr(s77, 2078, 102) in
  let s79 = wr(s78, 2079, 97) in
  let s80 = wr(s79, 2080, 108) in
  let s81 = wr(s80, 2081, 115) in
  wr(s81, 2082, 101);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 83) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 31, ok) in
  let s4 = wr(s3, 79, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t16(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 101) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 99) in
  let s17 = wr(s16, 2017, 111) in
  let s18 = wr(s17, 2018, 100) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 103) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 61) in
  let s24 = wr(s23, 2024, 32) in
  let s25 = wr(s24, 2025, 34) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 116) in
  let s28 = wr(s27, 2028, 102) in
  let s29 = wr(s28, 2029, 45) in
  let s30 = wr(s29, 2030, 56) in
  let s31 = wr(s30, 2031, 34) in
  let s32 = wr(s31, 2032, 10) in
  let s33 = wr(s32, 2033, 118) in
  let s34 = wr(s33, 2034, 101) in
  let s35 = wr(s34, 2035, 114) in
  let s36 = wr(s35, 2036, 115) in
  let s37 = wr(s36, 2037, 105) in
  let s38 = wr(s37, 2038, 111) in
  let s39 = wr(s38, 2039, 110) in
  let s40 = wr(s39, 2040, 32) in
  let s41 = wr(s40, 2041, 61) in
  let s42 = wr(s41, 2042, 32) in
  let s43 = wr(s42, 2043, 34) in
  let s44 = wr(s43, 2044, 49) in
  let s45 = wr(s44, 2045, 34) in
  let s46 = wr(s45, 2046, 10) in
  let s47 = wr(s46, 2047, 114) in
  let s48 = wr(s47, 2048, 101) in
  let s49 = wr(s48, 2049, 110) in
  let s50 = wr(s49, 2050, 97) in
  let s51 = wr(s50, 2051, 109) in
  let s52 = wr(s51, 2052, 101) in
  let s53 = wr(s52, 2053, 95) in
  let s54 = wr(s53, 2054, 115) in
  let s55 = wr(s54, 2055, 116) in
  let s56 = wr(s55, 2056, 114) in
  let s57 = wr(s56, 2057, 97) in
  let s58 = wr(s57, 2058, 116) in
  let s59 = wr(s58, 2059, 101) in
  let s60 = wr(s59, 2060, 103) in
  let s61 = wr(s60, 2061, 121) in
  let s62 = wr(s61, 2062, 32) in
  let s63 = wr(s62, 2063, 61) in
  let s64 = wr(s63, 2064, 32) in
  let s65 = wr(s64, 2065, 34) in
  let s66 = wr(s65, 2066, 115) in
  let s67 = wr(s66, 2067, 110) in
  let s68 = wr(s67, 2068, 97) in
  let s69 = wr(s68, 2069, 107) in
  let s70 = wr(s69, 2070, 101) in
  let s71 = wr(s70, 2071, 34) in
  wr(s71, 2072, 10);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 73) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 32, ok) in
  let s4 = wr(s3, 80, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t17(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 111) in
  let s15 = wr(s14, 2015, 109) in
  let s16 = wr(s15, 2016, 105) in
  let s17 = wr(s16, 2017, 116) in
  let s18 = wr(s17, 2018, 95) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 102) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 100) in
  let s23 = wr(s22, 2023, 101) in
  let s24 = wr(s23, 2024, 102) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 108) in
  let s28 = wr(s27, 2028, 116) in
  let s29 = wr(s28, 2029, 32) in
  let s30 = wr(s29, 2030, 61) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 116) in
  let s33 = wr(s32, 2033, 114) in
  let s34 = wr(s33, 2034, 117) in
  let s35 = wr(s34, 2035, 101) in
  let s36 = wr(s35, 2036, 10) in
  let s37 = wr(s36, 2037, 105) in
  let s38 = wr(s37, 2038, 110) in
  let s39 = wr(s38, 2039, 99) in
  let s40 = wr(s39, 2040, 108) in
  let s41 = wr(s40, 2041, 117) in
  let s42 = wr(s41, 2042, 100) in
  let s43 = wr(s42, 2043, 101) in
  let s44 = wr(s43, 2044, 95) in
  let s45 = wr(s44, 2045, 115) in
  let s46 = wr(s45, 2046, 117) in
  let s47 = wr(s46, 2047, 98) in
  let s48 = wr(s47, 2048, 99) in
  let s49 = wr(s48, 2049, 108) in
  let s50 = wr(s49, 2050, 97) in
  let s51 = wr(s50, 2051, 115) in
  let s52 = wr(s51, 2052, 115) in
  let s53 = wr(s52, 2053, 101) in
  let s54 = wr(s53, 2054, 115) in
  let s55 = wr(s54, 2055, 32) in
  let s56 = wr(s55, 2056, 61) in
  let s57 = wr(s56, 2057, 32) in
  let s58 = wr(s57, 2058, 102) in
  let s59 = wr(s58, 2059, 97) in
  let s60 = wr(s59, 2060, 108) in
  let s61 = wr(s60, 2061, 115) in
  let s62 = wr(s61, 2062, 101) in
  wr(s62, 2063, 10);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 64) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 33, ok) in
  let s4 = wr(s3, 81, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t18(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 112) in
  let s15 = wr(s14, 2015, 114) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 102) in
  let s18 = wr(s17, 2018, 101) in
  let s19 = wr(s18, 2019, 114) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 105) in
  let s26 = wr(s25, 2026, 98) in
  let s27 = wr(s26, 2027, 95) in
  let s28 = wr(s27, 2028, 99) in
  let s29 = wr(s28, 2029, 111) in
  let s30 = wr(s29, 2030, 110) in
  let s31 = wr(s30, 2031, 118) in
  let s32 = wr(s31, 2032, 101) in
  let s33 = wr(s32, 2033, 114) in
  let s34 = wr(s33, 2034, 116) in
  let s35 = wr(s34, 2035, 101) in
  let s36 = wr(s35, 2036, 114) in
  let s37 = wr(s36, 2037, 115) in
  let s38 = wr(s37, 2038, 32) in
  let s39 = wr(s38, 2039, 61) in
  let s40 = wr(s39, 2040, 32) in
  let s41 = wr(s40, 2041, 116) in
  let s42 = wr(s41, 2042, 114) in
  let s43 = wr(s42, 2043, 117) in
  let s44 = wr(s43, 2044, 101) in
  let s45 = wr(s44, 2045, 10) in
  let s46 = wr(s45, 2046, 99) in
  let s47 = wr(s46, 2047, 111) in
  let s48 = wr(s47, 2048, 101) in
  let s49 = wr(s48, 2049, 114) in
  let s50 = wr(s49, 2050, 99) in
  let s51 = wr(s50, 2051, 101) in
  let s52 = wr(s51, 2052, 95) in
  let s53 = wr(s52, 2053, 115) in
  let s54 = wr(s53, 2054, 116) in
  let s55 = wr(s54, 2055, 114) in
  let s56 = wr(s55, 2056, 105) in
  let s57 = wr(s56, 2057, 110) in
  let s58 = wr(s57, 2058, 103) in
  let s59 = wr(s58, 2059, 115) in
  let s60 = wr(s59, 2060, 32) in
  let s61 = wr(s60, 2061, 61) in
  let s62 = wr(s61, 2062, 32) in
  let s63 = wr(s62, 2063, 102) in
  let s64 = wr(s63, 2064, 97) in
  let s65 = wr(s64, 2065, 108) in
  let s66 = wr(s65, 2066, 115) in
  let s67 = wr(s66, 2067, 101) in
  wr(s67, 2068, 10);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 69) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 34, ok) in
  let s4 = wr(s3, 82, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t19(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 102) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 98) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 100) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 101) in
  let s22 = wr(s21, 2022, 120) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 95) in
  let s27 = wr(s26, 2027, 107) in
  let s28 = wr(s27, 2028, 101) in
  let s29 = wr(s28, 2029, 121) in
  let s30 = wr(s29, 2030, 115) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 61) in
  let s33 = wr(s32, 2033, 32) in
  let s34 = wr(s33, 2034, 102) in
  let s35 = wr(s34, 2035, 97) in
  let s36 = wr(s35, 2036, 108) in
  let s37 = wr(s36, 2037, 115) in
  let s38 = wr(s37, 2038, 101) in
  let s39 = wr(s38, 2039, 10) in
  let s40 = wr(s39, 2040, 100) in
  let s41 = wr(s40, 2041, 101) in
  let s42 = wr(s41, 2042, 116) in
  let s43 = wr(s42, 2043, 97) in
  let s44 = wr(s43, 2044, 105) in
  let s45 = wr(s44, 2045, 108) in
  let s46 = wr(s45, 2046, 101) in
  let s47 = wr(s46, 2047, 100) in
  let s48 = wr(s47, 2048, 95) in
  let s49 = wr(s48, 2049, 118) in
  let s50 = wr(s49, 2050, 97) in
  let s51 = wr(s50, 2051, 108) in
  let s52 = wr(s51, 2052, 105) in
  let s53 = wr(s52, 2053, 100) in
  let s54 = wr(s53, 2054, 97) in
  let s55 = wr(s54, 2055, 116) in
  let s56 = wr(s55, 2056, 105) in
  let s57 = wr(s56, 2057, 111) in
  let s58 = wr(s57, 2058, 110) in
  let s59 = wr(s58, 2059, 32) in
  let s60 = wr(s59, 2060, 61) in
  let s61 = wr(s60, 2061, 32) in
  let s62 = wr(s61, 2062, 102) in
  let s63 = wr(s62, 2063, 97) in
  let s64 = wr(s63, 2064, 108) in
  let s65 = wr(s64, 2065, 115) in
  let s66 = wr(s65, 2066, 101) in
  let s67 = wr(s66, 2067, 10) in
  let s68 = wr(s67, 2068, 111) in
  let s69 = wr(s68, 2069, 109) in
  let s70 = wr(s69, 2070, 105) in
  let s71 = wr(s70, 2071, 116) in
  let s72 = wr(s71, 2072, 95) in
  let s73 = wr(s72, 2073, 105) in
  let s74 = wr(s73, 2074, 102) in
  let s75 = wr(s74, 2075, 95) in
  let s76 = wr(s75, 2076, 100) in
  let s77 = wr(s76, 2077, 101) in
  let s78 = wr(s77, 2078, 102) in
  let s79 = wr(s78, 2079, 97) in
  let s80 = wr(s79, 2080, 117) in
  let s81 = wr(s80, 2081, 108) in
  let s82 = wr(s81, 2082, 116) in
  let s83 = wr(s82, 2083, 32) in
  let s84 = wr(s83, 2084, 61) in
  let s85 = wr(s84, 2085, 32) in
  let s86 = wr(s85, 2086, 102) in
  let s87 = wr(s86, 2087, 97) in
  let s88 = wr(s87, 2088, 108) in
  let s89 = wr(s88, 2089, 115) in
  let s90 = wr(s89, 2090, 101) in
  wr(s90, 2091, 10);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 92) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 35, ok) in
  let s4 = wr(s3, 83, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t20(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 115) in
  let s17 = wr(s16, 2017, 116) in
  let s18 = wr(s17, 2018, 114) in
  let s19 = wr(s18, 2019, 117) in
  let s20 = wr(s19, 2020, 99) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 117) in
  let s23 = wr(s22, 2023, 114) in
  let s24 = wr(s23, 2024, 101) in
  let s25 = wr(s24, 2025, 95) in
  let s26 = wr(s25, 2026, 99) in
  let s27 = wr(s26, 2027, 111) in
  let s28 = wr(s27, 2028, 108) in
  let s29 = wr(s28, 2029, 108) in
  let s30 = wr(s29, 2030, 101) in
  let s31 = wr(s30, 2031, 99) in
  let s32 = wr(s31, 2032, 116) in
  let s33 = wr(s32, 2033, 105) in
  let s34 = wr(s33, 2034, 111) in
  let s35 = wr(s34, 2035, 110) in
  let s36 = wr(s35, 2036, 95) in
  let s37 = wr(s36, 2037, 111) in
  let s38 = wr(s37, 2038, 118) in
  let s39 = wr(s38, 2039, 101) in
  let s40 = wr(s39, 2040, 114) in
  let s41 = wr(s40, 2041, 114) in
  let s42 = wr(s41, 2042, 105) in
  let s43 = wr(s42, 2043, 100) in
  let s44 = wr(s43, 2044, 101) in
  let s45 = wr(s44, 2045, 115) in
  let s46 = wr(s45, 2046, 61) in
  let s47 = wr(s46, 2047, 34) in
  let s48 = wr(s47, 2048, 108) in
  let s49 = wr(s48, 2049, 105) in
  let s50 = wr(s49, 2050, 115) in
  let s51 = wr(s50, 2051, 116) in
  let s52 = wr(s51, 2052, 34) in
  let s53 = wr(s52, 2053, 10) in
  let s54 = wr(s53, 2054, 114) in
  let s55 = wr(s54, 2055, 101) in
  let s56 = wr(s55, 2056, 110) in
  let s57 = wr(s56, 2057, 97) in
  let s58 = wr(s57, 2058, 109) in
  let s59 = wr(s58, 2059, 101) in
  let s60 = wr(s59, 2060, 95) in
  let s61 = wr(s60, 2061, 115) in
  let s62 = wr(s61, 2062, 116) in
  let s63 = wr(s62, 2063, 114) in
  let s64 = wr(s63, 2064, 97) in
  let s65 = wr(s64, 2065, 116) in
  let s66 = wr(s65, 2066, 101) in
  let s67 = wr(s66, 2067, 103) in
  let s68 = wr(s67, 2068, 121) in
  let s69 = wr(s68, 2069, 61) in
  let s70 = wr(s69, 2070, 34) in
  let s71 = wr(s70, 2071, 115) in
  let s72 = wr(s71, 2072, 34) in
  let s73 = wr(s72, 2073, 10) in
  let s74 = wr(s73, 2074, 101) in
  let s75 = wr(s74, 2075, 110) in
  let s76 = wr(s75, 2076, 99) in
  let s77 = wr(s76, 2077, 111) in
  let s78 = wr(s77, 2078, 100) in
  let s79 = wr(s78, 2079, 105) in
  let s80 = wr(s79, 2080, 110) in
  let s81 = wr(s80, 2081, 103) in
  let s82 = wr(s81, 2082, 61) in
  let s83 = wr(s82, 2083, 34) in
  let s84 = wr(s83, 2084, 117) in
  let s85 = wr(s84, 2085, 116) in
  let s86 = wr(s85, 2086, 102) in
  let s87 = wr(s86, 2087, 45) in
  let s88 = wr(s87, 2088, 56) in
  let s89 = wr(s88, 2089, 34) in
  let s90 = wr(s89, 2090, 10) in
  let s91 = wr(s90, 2091, 118) in
  let s92 = wr(s91, 2092, 101) in
  let s93 = wr(s92, 2093, 114) in
  let s94 = wr(s93, 2094, 115) in
  let s95 = wr(s94, 2095, 105) in
  let s96 = wr(s95, 2096, 111) in
  let s97 = wr(s96, 2097, 110) in
  let s98 = wr(s97, 2098, 61) in
  let s99 = wr(s98, 2099, 34) in
  let s100 = wr(s99, 2100, 49) in
  let s101 = wr(s100, 2101, 34) in
  let s102 = wr(s101, 2102, 10) in
  let s103 = wr(s102, 2103, 102) in
  let s104 = wr(s103, 2104, 111) in
  let s105 = wr(s104, 2105, 114) in
  let s106 = wr(s105, 2106, 98) in
  let s107 = wr(s106, 2107, 105) in
  let s108 = wr(s107, 2108, 100) in
  let s109 = wr(s108, 2109, 95) in
  let s110 = wr(s109, 2110, 101) in
  let s111 = wr(s110, 2111, 120) in
  let s112 = wr(s111, 2112, 116) in
  let s113 = wr(s112, 2113, 114) in
  let s114 = wr(s113, 2114, 97) in
  let s115 = wr(s114, 2115, 95) in
  let s116 = wr(s115, 2116, 107) in
  let s117 = wr(s116, 2117, 101) in
  let s118 = wr(s117, 2118, 121) in
  let s119 = wr(s118, 2119, 115) in
  let s120 = wr(s119, 2120, 61) in
  let s121 = wr(s120, 2121, 116) in
  let s122 = wr(s121, 2122, 114) in
  let s123 = wr(s122, 2123, 117) in
  let s124 = wr(s123, 2124, 101) in
  let s125 = wr(s124, 2125, 10) in
  let s126 = wr(s125, 2126, 100) in
  let s127 = wr(s126, 2127, 101) in
  let s128 = wr(s127, 2128, 116) in
  let s129 = wr(s128, 2129, 97) in
  let s130 = wr(s129, 2130, 105) in
  let s131 = wr(s130, 2131, 108) in
  let s132 = wr(s131, 2132, 101) in
  let s133 = wr(s132, 2133, 100) in
  let s134 = wr(s133, 2134, 95) in
  let s135 = wr(s134, 2135, 118) in
  let s136 = wr(s135, 2136, 97) in
  let s137 = wr(s136, 2137, 108) in
  let s138 = wr(s137, 2138, 105) in
  let s139 = wr(s138, 2139, 100) in
  let s140 = wr(s139, 2140, 97) in
  let s141 = wr(s140, 2141, 116) in
  let s142 = wr(s141, 2142, 105) in
  let s143 = wr(s142, 2143, 111) in
  let s144 = wr(s143, 2144, 110) in
  let s145 = wr(s144, 2145, 61) in
  let s146 = wr(s145, 2146, 102) in
  let s147 = wr(s146, 2147, 97) in
  let s148 = wr(s147, 2148, 108) in
  let s149 = wr(s148, 2149, 115) in
  let s150 = wr(s149, 2150, 101) in
  let s151 = wr(s150, 2151, 10) in
  let s152 = wr(s151, 2152, 112) in
  let s153 = wr(s152, 2153, 114) in
  let s154 = wr(s153, 2154, 101) in
  let s155 = wr(s154, 2155, 102) in
  let s156 = wr(s155, 2156, 101) in
  let s157 = wr(s156, 2157, 114) in
  let s158 = wr(s157, 2158, 95) in
  let s159 = wr(s158, 2159, 97) in
  let s160 = wr(s159, 2160, 116) in
  let s161 = wr(s160, 2161, 116) in
  let s162 = wr(s161, 2162, 114) in
  let s163 = wr(s162, 2163, 105) in
  let s164 = wr(s163, 2164, 98) in
  let s165 = wr(s164, 2165, 95) in
  let s166 = wr(s165, 2166, 99) in
  let s167 = wr(s166, 2167, 111) in
  let s168 = wr(s167, 2168, 110) in
  let s169 = wr(s168, 2169, 118) in
  let s170 = wr(s169, 2170, 101) in
  let s171 = wr(s170, 2171, 114) in
  let s172 = wr(s171, 2172, 116) in
  let s173 = wr(s172, 2173, 101) in
  let s174 = wr(s173, 2174, 114) in
  let s175 = wr(s174, 2175, 115) in
  let s176 = wr(s175, 2176, 61) in
  let s177 = wr(s176, 2177, 116) in
  let s178 = wr(s177, 2178, 114) in
  let s179 = wr(s178, 2179, 117) in
  let s180 = wr(s179, 2180, 101) in
  let s181 = wr(s180, 2181, 10) in
  let s182 = wr(s181, 2182, 111) in
  let s183 = wr(s182, 2183, 109) in
  let s184 = wr(s183, 2184, 105) in
  let s185 = wr(s184, 2185, 116) in
  let s186 = wr(s185, 2186, 95) in
  let s187 = wr(s186, 2187, 105) in
  let s188 = wr(s187, 2188, 102) in
  let s189 = wr(s188, 2189, 95) in
  let s190 = wr(s189, 2190, 100) in
  let s191 = wr(s190, 2191, 101) in
  let s192 = wr(s191, 2192, 102) in
  let s193 = wr(s192, 2193, 97) in
  let s194 = wr(s193, 2194, 117) in
  let s195 = wr(s194, 2195, 108) in
  let s196 = wr(s195, 2196, 116) in
  let s197 = wr(s196, 2197, 61) in
  let s198 = wr(s197, 2198, 102) in
  let s199 = wr(s198, 2199, 97) in
  let s200 = wr(s199, 2200, 108) in
  let s201 = wr(s200, 2201, 115) in
  let s202 = wr(s201, 2202, 101) in
  let s203 = wr(s202, 2203, 10) in
  let s204 = wr(s203, 2204, 105) in
  let s205 = wr(s204, 2205, 110) in
  let s206 = wr(s205, 2206, 99) in
  let s207 = wr(s206, 2207, 108) in
  let s208 = wr(s207, 2208, 117) in
  let s209 = wr(s208, 2209, 100) in
  let s210 = wr(s209, 2210, 101) in
  let s211 = wr(s210, 2211, 95) in
  let s212 = wr(s211, 2212, 115) in
  let s213 = wr(s212, 2213, 117) in
  let s214 = wr(s213, 2214, 98) in
  let s215 = wr(s214, 2215, 99) in
  let s216 = wr(s215, 2216, 108) in
  let s217 = wr(s216, 2217, 97) in
  let s218 = wr(s217, 2218, 115) in
  let s219 = wr(s218, 2219, 115) in
  let s220 = wr(s219, 2220, 101) in
  let s221 = wr(s220, 2221, 115) in
  let s222 = wr(s221, 2222, 61) in
  let s223 = wr(s222, 2223, 116) in
  let s224 = wr(s223, 2224, 114) in
  let s225 = wr(s224, 2225, 117) in
  let s226 = wr(s225, 2226, 101) in
  let s227 = wr(s226, 2227, 10) in
  let s228 = wr(s227, 2228, 117) in
  let s229 = wr(s228, 2229, 115) in
  let s230 = wr(s229, 2230, 101) in
  let s231 = wr(s230, 2231, 95) in
  let s232 = wr(s231, 2232, 97) in
  let s233 = wr(s232, 2233, 108) in
  let s234 = wr(s233, 2234, 105) in
  let s235 = wr(s234, 2235, 97) in
  let s236 = wr(s235, 2236, 115) in
  let s237 = wr(s236, 2237, 61) in
  let s238 = wr(s237, 2238, 102) in
  let s239 = wr(s238, 2239, 97) in
  let s240 = wr(s239, 2240, 108) in
  let s241 = wr(s240, 2241, 115) in
  let s242 = wr(s241, 2242, 101) in
  let s243 = wr(s242, 2243, 10) in
  let s244 = wr(s243, 2244, 115) in
  let s245 = wr(s244, 2245, 116) in
  let s246 = wr(s245, 2246, 114) in
  let s247 = wr(s246, 2247, 105) in
  let s248 = wr(s247, 2248, 99) in
  let s249 = wr(s248, 2249, 116) in
  let s250 = wr(s249, 2250, 95) in
  let s251 = wr(s250, 2251, 116) in
  let s252 = wr(s251, 2252, 121) in
  let s253 = wr(s252, 2253, 112) in
  let s254 = wr(s253, 2254, 101) in
  let s255 = wr(s254, 2255, 115) in
  let s256 = wr(s255, 2256, 61) in
  let s257 = wr(s256, 2257, 116) in
  let s258 = wr(s257, 2258, 114) in
  let s259 = wr(s258, 2259, 117) in
  let s260 = wr(s259, 2260, 101) in
  let s261 = wr(s260, 2261, 10) in
  let s262 = wr(s261, 2262, 99) in
  let s263 = wr(s262, 2263, 111) in
  let s264 = wr(s263, 2264, 101) in
  let s265 = wr(s264, 2265, 114) in
  let s266 = wr(s265, 2266, 99) in
  let s267 = wr(s266, 2267, 101) in
  let s268 = wr(s267, 2268, 95) in
  let s269 = wr(s268, 2269, 115) in
  let s270 = wr(s269, 2270, 116) in
  let s271 = wr(s270, 2271, 114) in
  let s272 = wr(s271, 2272, 105) in
  let s273 = wr(s272, 2273, 110) in
  let s274 = wr(s273, 2274, 103) in
  let s275 = wr(s274, 2275, 115) in
  let s276 = wr(s275, 2276, 61) in
  let s277 = wr(s276, 2277, 102) in
  let s278 = wr(s277, 2278, 97) in
  let s279 = wr(s278, 2279, 108) in
  let s280 = wr(s279, 2280, 115) in
  let s281 = wr(s280, 2281, 101) in
  wr(s281, 2282, 10);

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 283) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 36, ok) in
  let s4 = wr(s3, 84, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t21(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 118) in
  let s15 = wr(s14, 2015, 101) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 115) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 111) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 32) in
  let s22 = wr(s21, 2022, 61) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 34) in
  let s25 = wr(s24, 2025, 49) in
  let s26 = wr(s25, 2026, 35) in
  let s27 = wr(s26, 2027, 50) in
  let s28 = wr(s27, 2028, 34) in
  wr(s28, 2029, 10);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 37, ok) in
  let s4 = wr(s3, 85, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t22(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  wr(s12, 2013, 10);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 14) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 38, ok) in
  let s4 = wr(s3, 86, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t23(s:ints) -> ints =
  let s0 = wr(s, 2000, 10) in
  let s1 = wr(s0, 2001, 10) in
  let s2 = wr(s1, 2002, 35) in
  let s3 = wr(s2, 2003, 32) in
  let s4 = wr(s3, 2004, 99) in
  let s5 = wr(s4, 2005, 111) in
  let s6 = wr(s5, 2006, 109) in
  let s7 = wr(s6, 2007, 109) in
  let s8 = wr(s7, 2008, 101) in
  let s9 = wr(s8, 2009, 110) in
  let s10 = wr(s9, 2010, 116) in
  let s11 = wr(s10, 2011, 10) in
  let s12 = wr(s11, 2012, 91) in
  let s13 = wr(s12, 2013, 116) in
  let s14 = wr(s13, 2014, 111) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 108) in
  let s17 = wr(s16, 2017, 46) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 97) in
  let s20 = wr(s19, 2020, 116) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 114) in
  let s23 = wr(s22, 2023, 115) in
  let s24 = wr(s23, 2024, 93) in
  let s25 = wr(s24, 2025, 10) in
  let s26 = wr(s25, 2026, 9) in
  let s27 = wr(s26, 2027, 9) in
  let s28 = wr(s27, 2028, 10) in
  let s29 = wr(s28, 2029, 9) in
  let s30 = wr(s29, 2030, 117) in
  let s31 = wr(s30, 2031, 115) in
  let s32 = wr(s31, 2032, 101) in
  let s33 = wr(s32, 2033, 95) in
  let s34 = wr(s33, 2034, 97) in
  let s35 = wr(s34, 2035, 108) in
  let s36 = wr(s35, 2036, 105) in
  let s37 = wr(s36, 2037, 97) in
  let s38 = wr(s37, 2038, 115) in
  let s39 = wr(s38, 2039, 9) in
  let s40 = wr(s39, 2040, 61) in
  let s41 = wr(s40, 2041, 9) in
  let s42 = wr(s41, 2042, 116) in
  let s43 = wr(s42, 2043, 114) in
  let s44 = wr(s43, 2044, 117) in
  let s45 = wr(s44, 2045, 101) in
  let s46 = wr(s45, 2046, 9) in
  wr(s46, 2047, 10);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 48) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 39, ok) in
  let s4 = wr(s3, 87, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t24(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 13) in
  let s14 = wr(s13, 2014, 10) in
  let s15 = wr(s14, 2015, 35) in
  let s16 = wr(s15, 2016, 32) in
  let s17 = wr(s16, 2017, 99) in
  let s18 = wr(s17, 2018, 114) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 102) in
  let s21 = wr(s20, 2021, 32) in
  let s22 = wr(s21, 2022, 99) in
  let s23 = wr(s22, 2023, 111) in
  let s24 = wr(s23, 2024, 109) in
  let s25 = wr(s24, 2025, 109) in
  let s26 = wr(s25, 2026, 101) in
  let s27 = wr(s26, 2027, 110) in
  let s28 = wr(s27, 2028, 116) in
  let s29 = wr(s28, 2029, 13) in
  let s30 = wr(s29, 2030, 10) in
  let s31 = wr(s30, 2031, 115) in
  let s32 = wr(s31, 2032, 116) in
  let s33 = wr(s32, 2033, 114) in
  let s34 = wr(s33, 2034, 105) in
  let s35 = wr(s34, 2035, 99) in
  let s36 = wr(s35, 2036, 116) in
  let s37 = wr(s36, 2037, 95) in
  let s38 = wr(s37, 2038, 116) in
  let s39 = wr(s38, 2039, 121) in
  let s40 = wr(s39, 2040, 112) in
  let s41 = wr(s40, 2041, 101) in
  let s42 = wr(s41, 2042, 115) in
  let s43 = wr(s42, 2043, 32) in
  let s44 = wr(s43, 2044, 61) in
  let s45 = wr(s44, 2045, 32) in
  let s46 = wr(s45, 2046, 116) in
  let s47 = wr(s46, 2047, 114) in
  let s48 = wr(s47, 2048, 117) in
  let s49 = wr(s48, 2049, 101) in
  let s50 = wr(s49, 2050, 13) in
  wr(s50, 2051, 10);

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 52) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 40, ok) in
  let s4 = wr(s3, 88, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t25(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 114) in
  let s15 = wr(s14, 2015, 101) in
  let s16 = wr(s15, 2016, 110) in
  let s17 = wr(s16, 2017, 97) in
  let s18 = wr(s17, 2018, 109) in
  let s19 = wr(s18, 2019, 101) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 115) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 114) in
  let s24 = wr(s23, 2024, 97) in
  let s25 = wr(s24, 2025, 116) in
  let s26 = wr(s25, 2026, 101) in
  let s27 = wr(s26, 2027, 103) in
  let s28 = wr(s27, 2028, 121) in
  let s29 = wr(s28, 2029, 32) in
  let s30 = wr(s29, 2030, 61) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 34) in
  let s33 = wr(s32, 2033, 107) in
  let s34 = wr(s33, 2034, 101) in
  let s35 = wr(s34, 2035, 98) in
  let s36 = wr(s35, 2036, 97) in
  let s37 = wr(s36, 2037, 98) in
  let s38 = wr(s37, 2038, 34) in
  let s39 = wr(s38, 2039, 32) in
  let s40 = wr(s39, 2040, 35) in
  let s41 = wr(s40, 2041, 32) in
  let s42 = wr(s41, 2042, 116) in
  let s43 = wr(s42, 2043, 114) in
  let s44 = wr(s43, 2044, 97) in
  let s45 = wr(s44, 2045, 105) in
  let s46 = wr(s45, 2046, 108) in
  let s47 = wr(s46, 2047, 105) in
  let s48 = wr(s47, 2048, 110) in
  let s49 = wr(s48, 2049, 103) in
  wr(s49, 2050, 10);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 51) in
  let err = rd(s2, 4000) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 41, ok) in
  let s4 = wr(s3, 89, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t26(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 102) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 98) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 100) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 101) in
  let s22 = wr(s21, 2022, 120) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 95) in
  let s27 = wr(s26, 2027, 107) in
  let s28 = wr(s27, 2028, 101) in
  let s29 = wr(s28, 2029, 121) in
  let s30 = wr(s29, 2030, 115) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 61) in
  let s33 = wr(s32, 2033, 32) in
  let s34 = wr(s33, 2034, 116) in
  let s35 = wr(s34, 2035, 114) in
  let s36 = wr(s35, 2036, 117) in
  let s37 = wr(s36, 2037, 101) in
  let s38 = wr(s37, 2038, 10) in
  let s39 = wr(s38, 2039, 102) in
  let s40 = wr(s39, 2040, 111) in
  let s41 = wr(s40, 2041, 114) in
  let s42 = wr(s41, 2042, 98) in
  let s43 = wr(s42, 2043, 105) in
  let s44 = wr(s43, 2044, 100) in
  let s45 = wr(s44, 2045, 95) in
  let s46 = wr(s45, 2046, 101) in
  let s47 = wr(s46, 2047, 120) in
  let s48 = wr(s47, 2048, 116) in
  let s49 = wr(s48, 2049, 114) in
  let s50 = wr(s49, 2050, 97) in
  let s51 = wr(s50, 2051, 95) in
  let s52 = wr(s51, 2052, 107) in
  let s53 = wr(s52, 2053, 101) in
  let s54 = wr(s53, 2054, 121) in
  let s55 = wr(s54, 2055, 115) in
  let s56 = wr(s55, 2056, 32) in
  let s57 = wr(s56, 2057, 61) in
  let s58 = wr(s57, 2058, 32) in
  let s59 = wr(s58, 2059, 102) in
  let s60 = wr(s59, 2060, 97) in
  let s61 = wr(s60, 2061, 108) in
  let s62 = wr(s61, 2062, 115) in
  let s63 = wr(s62, 2063, 101) in
  wr(s63, 2064, 10);

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 65) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 42, ok) in
  let s4 = wr(s3, 90, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t27(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 101) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 99) in
  let s17 = wr(s16, 2017, 111) in
  let s18 = wr(s17, 2018, 100) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 103) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 61) in
  let s24 = wr(s23, 2024, 32) in
  let s25 = wr(s24, 2025, 34) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 116) in
  let s28 = wr(s27, 2028, 102) in
  let s29 = wr(s28, 2029, 45) in
  let s30 = wr(s29, 2030, 56) in
  let s31 = wr(s30, 2031, 34) in
  let s32 = wr(s31, 2032, 10) in
  let s33 = wr(s32, 2033, 101) in
  let s34 = wr(s33, 2034, 110) in
  let s35 = wr(s34, 2035, 99) in
  let s36 = wr(s35, 2036, 111) in
  let s37 = wr(s36, 2037, 100) in
  let s38 = wr(s37, 2038, 105) in
  let s39 = wr(s38, 2039, 110) in
  let s40 = wr(s39, 2040, 103) in
  let s41 = wr(s40, 2041, 32) in
  let s42 = wr(s41, 2042, 61) in
  let s43 = wr(s42, 2043, 32) in
  let s44 = wr(s43, 2044, 34) in
  let s45 = wr(s44, 2045, 97) in
  let s46 = wr(s45, 2046, 115) in
  let s47 = wr(s46, 2047, 99) in
  let s48 = wr(s47, 2048, 105) in
  let s49 = wr(s48, 2049, 105) in
  let s50 = wr(s49, 2050, 34) in
  wr(s50, 2051, 10);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 52) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 43, ok) in
  let s4 = wr(s3, 91, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t28(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 95) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 105) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 115) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 61) in
  let s25 = wr(s24, 2025, 32) in
  let s26 = wr(s25, 2026, 116) in
  let s27 = wr(s26, 2027, 114) in
  let s28 = wr(s27, 2028, 117) in
  let s29 = wr(s28, 2029, 101) in
  let s30 = wr(s29, 2030, 10) in
  let s31 = wr(s30, 2031, 118) in
  let s32 = wr(s31, 2032, 101) in
  let s33 = wr(s32, 2033, 114) in
  let s34 = wr(s33, 2034, 115) in
  let s35 = wr(s34, 2035, 105) in
  let s36 = wr(s35, 2036, 111) in
  let s37 = wr(s36, 2037, 110) in
  let s38 = wr(s37, 2038, 32) in
  let s39 = wr(s38, 2039, 61) in
  let s40 = wr(s39, 2040, 32) in
  let s41 = wr(s40, 2041, 34) in
  let s42 = wr(s41, 2042, 49) in
  let s43 = wr(s42, 2043, 34) in
  let s44 = wr(s43, 2044, 10) in
  let s45 = wr(s44, 2045, 117) in
  let s46 = wr(s45, 2046, 115) in
  let s47 = wr(s46, 2047, 101) in
  let s48 = wr(s47, 2048, 95) in
  let s49 = wr(s48, 2049, 97) in
  let s50 = wr(s49, 2050, 108) in
  let s51 = wr(s50, 2051, 105) in
  let s52 = wr(s51, 2052, 97) in
  let s53 = wr(s52, 2053, 115) in
  let s54 = wr(s53, 2054, 32) in
  let s55 = wr(s54, 2055, 61) in
  let s56 = wr(s55, 2056, 32) in
  let s57 = wr(s56, 2057, 102) in
  let s58 = wr(s57, 2058, 97) in
  let s59 = wr(s58, 2059, 108) in
  let s60 = wr(s59, 2060, 115) in
  let s61 = wr(s60, 2061, 101) in
  wr(s61, 2062, 10);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 63) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 44, ok) in
  let s4 = wr(s3, 92, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t29(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 115) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 105) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 116) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 121) in
  let s23 = wr(s22, 2023, 112) in
  let s24 = wr(s23, 2024, 101) in
  let s25 = wr(s24, 2025, 115) in
  let s26 = wr(s25, 2026, 32) in
  let s27 = wr(s26, 2027, 61) in
  let s28 = wr(s27, 2028, 32) in
  let s29 = wr(s28, 2029, 116) in
  let s30 = wr(s29, 2030, 114) in
  let s31 = wr(s30, 2031, 117) in
  let s32 = wr(s31, 2032, 101) in
  let s33 = wr(s32, 2033, 10) in
  let s34 = wr(s33, 2034, 115) in
  let s35 = wr(s34, 2035, 116) in
  let s36 = wr(s35, 2036, 114) in
  let s37 = wr(s36, 2037, 105) in
  let s38 = wr(s37, 2038, 99) in
  let s39 = wr(s38, 2039, 116) in
  let s40 = wr(s39, 2040, 95) in
  let s41 = wr(s40, 2041, 116) in
  let s42 = wr(s41, 2042, 121) in
  let s43 = wr(s42, 2043, 112) in
  let s44 = wr(s43, 2044, 101) in
  let s45 = wr(s44, 2045, 115) in
  let s46 = wr(s45, 2046, 32) in
  let s47 = wr(s46, 2047, 61) in
  let s48 = wr(s47, 2048, 32) in
  let s49 = wr(s48, 2049, 116) in
  let s50 = wr(s49, 2050, 114) in
  let s51 = wr(s50, 2051, 117) in
  let s52 = wr(s51, 2052, 101) in
  wr(s52, 2053, 10);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 54) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 45, ok) in
  let s4 = wr(s3, 93, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t30(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 111) in
  let s15 = wr(s14, 2015, 109) in
  let s16 = wr(s15, 2016, 105) in
  let s17 = wr(s16, 2017, 116) in
  let s18 = wr(s17, 2018, 95) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 102) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 100) in
  let s23 = wr(s22, 2023, 101) in
  let s24 = wr(s23, 2024, 102) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 108) in
  let s28 = wr(s27, 2028, 116) in
  let s29 = wr(s28, 2029, 32) in
  let s30 = wr(s29, 2030, 61) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 116) in
  let s33 = wr(s32, 2033, 114) in
  let s34 = wr(s33, 2034, 117) in
  let s35 = wr(s34, 2035, 101) in
  let s36 = wr(s35, 2036, 10) in
  let s37 = wr(s36, 2037, 111) in
  let s38 = wr(s37, 2038, 109) in
  let s39 = wr(s38, 2039, 105) in
  let s40 = wr(s39, 2040, 116) in
  let s41 = wr(s40, 2041, 95) in
  let s42 = wr(s41, 2042, 105) in
  let s43 = wr(s42, 2043, 102) in
  let s44 = wr(s43, 2044, 95) in
  let s45 = wr(s44, 2045, 100) in
  let s46 = wr(s45, 2046, 101) in
  let s47 = wr(s46, 2047, 102) in
  let s48 = wr(s47, 2048, 97) in
  let s49 = wr(s48, 2049, 117) in
  let s50 = wr(s49, 2050, 108) in
  let s51 = wr(s50, 2051, 116) in
  let s52 = wr(s51, 2052, 32) in
  let s53 = wr(s52, 2053, 61) in
  let s54 = wr(s53, 2054, 32) in
  let s55 = wr(s54, 2055, 102) in
  let s56 = wr(s55, 2056, 97) in
  let s57 = wr(s56, 2057, 108) in
  let s58 = wr(s57, 2058, 115) in
  let s59 = wr(s58, 2059, 101) in
  wr(s59, 2060, 10);

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 61) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 46, ok) in
  let s4 = wr(s3, 94, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t31(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 99) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 114) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 101) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 115) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 114) in
  let s24 = wr(s23, 2024, 105) in
  let s25 = wr(s24, 2025, 110) in
  let s26 = wr(s25, 2026, 103) in
  let s27 = wr(s26, 2027, 115) in
  let s28 = wr(s27, 2028, 32) in
  let s29 = wr(s28, 2029, 61) in
  let s30 = wr(s29, 2030, 32) in
  let s31 = wr(s30, 2031, 102) in
  let s32 = wr(s31, 2032, 97) in
  let s33 = wr(s32, 2033, 108) in
  let s34 = wr(s33, 2034, 115) in
  let s35 = wr(s34, 2035, 101) in
  let s36 = wr(s35, 2036, 10) in
  let s37 = wr(s36, 2037, 99) in
  let s38 = wr(s37, 2038, 111) in
  let s39 = wr(s38, 2039, 101) in
  let s40 = wr(s39, 2040, 114) in
  let s41 = wr(s40, 2041, 99) in
  let s42 = wr(s41, 2042, 101) in
  let s43 = wr(s42, 2043, 95) in
  let s44 = wr(s43, 2044, 115) in
  let s45 = wr(s44, 2045, 116) in
  let s46 = wr(s45, 2046, 114) in
  let s47 = wr(s46, 2047, 105) in
  let s48 = wr(s47, 2048, 110) in
  let s49 = wr(s48, 2049, 103) in
  let s50 = wr(s49, 2050, 115) in
  let s51 = wr(s50, 2051, 32) in
  let s52 = wr(s51, 2052, 61) in
  let s53 = wr(s52, 2053, 32) in
  let s54 = wr(s53, 2054, 102) in
  let s55 = wr(s54, 2055, 97) in
  let s56 = wr(s55, 2056, 108) in
  let s57 = wr(s56, 2057, 115) in
  let s58 = wr(s57, 2058, 101) in
  wr(s58, 2059, 10);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 60) in
  let err = rd(s2, 4000) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 47, ok) in
  let s4 = wr(s3, 95, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t32(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 107) in
  let s17 = wr(s16, 2017, 110) in
  let s18 = wr(s17, 2018, 111) in
  let s19 = wr(s18, 2019, 119) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 107) in
  let s23 = wr(s22, 2023, 101) in
  let s24 = wr(s23, 2024, 121) in
  let s25 = wr(s24, 2025, 32) in
  let s26 = wr(s25, 2026, 61) in
  let s27 = wr(s26, 2027, 32) in
  let s28 = wr(s27, 2028, 116) in
  let s29 = wr(s28, 2029, 114) in
  let s30 = wr(s29, 2030, 117) in
  let s31 = wr(s30, 2031, 101) in
  wr(s31, 2032, 10);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 48, ok) in
  let s4 = wr(s3, 96, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t33(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 115) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 105) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 116) in
  let s20 = wr(s19, 2020, 32) in
  let s21 = wr(s20, 2021, 61) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 117) in
  let s26 = wr(s25, 2026, 101) in
  wr(s26, 2027, 10);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 49, ok) in
  let s4 = wr(s3, 97, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t34(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 110) in
  let s15 = wr(s14, 2015, 117) in
  let s16 = wr(s15, 2016, 108) in
  let s17 = wr(s16, 2017, 108) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 98) in
  let s20 = wr(s19, 2020, 108) in
  let s21 = wr(s20, 2021, 101) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 61) in
  let s24 = wr(s23, 2024, 32) in
  let s25 = wr(s24, 2025, 116) in
  let s26 = wr(s25, 2026, 114) in
  let s27 = wr(s26, 2027, 117) in
  let s28 = wr(s27, 2028, 101) in
  wr(s28, 2029, 10);

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 50, ok) in
  let s4 = wr(s3, 98, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t35(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 109) in
  let s15 = wr(s14, 2015, 105) in
  let s16 = wr(s15, 2016, 115) in
  let s17 = wr(s16, 2017, 115) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 110) in
  let s20 = wr(s19, 2020, 103) in
  let s21 = wr(s20, 2021, 32) in
  let s22 = wr(s21, 2022, 61) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 34) in
  let s25 = wr(s24, 2025, 120) in
  let s26 = wr(s25, 2026, 34) in
  wr(s26, 2027, 10);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 51, ok) in
  let s4 = wr(s3, 99, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t36(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 95) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 105) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 115) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 61) in
  let s25 = wr(s24, 2025, 32) in
  let s26 = wr(s25, 2026, 116) in
  let s27 = wr(s26, 2027, 114) in
  let s28 = wr(s27, 2028, 117) in
  let s29 = wr(s28, 2029, 101) in
  let s30 = wr(s29, 2030, 0) in
  wr(s30, 2031, 10);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 52, ok) in
  let s4 = wr(s3, 100, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t37(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 115) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 105) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 116) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 121) in
  let s23 = wr(s22, 2023, 112) in
  let s24 = wr(s23, 2024, 101) in
  let s25 = wr(s24, 2025, 115) in
  let s26 = wr(s25, 2026, 32) in
  let s27 = wr(s26, 2027, 61) in
  let s28 = wr(s27, 2028, 32) in
  let s29 = wr(s28, 2029, 116) in
  let s30 = wr(s29, 2030, 114) in
  let s31 = wr(s30, 2031, 117) in
  let s32 = wr(s31, 2032, 101) in
  let s33 = wr(s32, 2033, 7) in
  wr(s33, 2034, 10);

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 53, ok) in
  let s4 = wr(s3, 101, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t38(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 13) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 95) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 105) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 115) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 61) in
  let s25 = wr(s24, 2025, 32) in
  let s26 = wr(s25, 2026, 116) in
  let s27 = wr(s26, 2027, 114) in
  let s28 = wr(s27, 2028, 117) in
  let s29 = wr(s28, 2029, 101) in
  wr(s29, 2030, 10);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 54, ok) in
  let s4 = wr(s3, 102, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t39(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 111) in
  let s15 = wr(s14, 2015, 109) in
  let s16 = wr(s15, 2016, 105) in
  let s17 = wr(s16, 2017, 116) in
  let s18 = wr(s17, 2018, 95) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 102) in
  let s21 = wr(s20, 2021, 95) in
  let s22 = wr(s21, 2022, 100) in
  let s23 = wr(s22, 2023, 101) in
  let s24 = wr(s23, 2024, 102) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 117) in
  let s27 = wr(s26, 2027, 108) in
  let s28 = wr(s27, 2028, 116) in
  let s29 = wr(s28, 2029, 32) in
  let s30 = wr(s29, 2030, 61) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 31) in
  let s33 = wr(s32, 2033, 116) in
  let s34 = wr(s33, 2034, 114) in
  let s35 = wr(s34, 2035, 117) in
  let s36 = wr(s35, 2036, 101) in
  wr(s36, 2037, 10);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 38) in
  let err = rd(s2, 4000) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 55, ok) in
  let s4 = wr(s3, 103, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t40(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 102) in
  let s15 = wr(s14, 2015, 111) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 98) in
  let s18 = wr(s17, 2018, 105) in
  let s19 = wr(s18, 2019, 100) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 101) in
  let s22 = wr(s21, 2022, 120) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 97) in
  let s26 = wr(s25, 2026, 95) in
  let s27 = wr(s26, 2027, 107) in
  let s28 = wr(s27, 2028, 101) in
  let s29 = wr(s28, 2029, 121) in
  let s30 = wr(s29, 2030, 115) in
  let s31 = wr(s30, 2031, 32) in
  let s32 = wr(s31, 2032, 61) in
  let s33 = wr(s32, 2033, 32) in
  let s34 = wr(s33, 2034, 121) in
  let s35 = wr(s34, 2035, 101) in
  let s36 = wr(s35, 2036, 115) in
  wr(s36, 2037, 10);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 38) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 56, ok) in
  let s4 = wr(s3, 104, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t41(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 95) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 105) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 115) in
  let s23 = wr(s22, 2023, 32) in
  let s24 = wr(s23, 2024, 61) in
  let s25 = wr(s24, 2025, 32) in
  let s26 = wr(s25, 2026, 49) in
  wr(s26, 2027, 10);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 57, ok) in
  let s4 = wr(s3, 105, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t42(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 115) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 114) in
  let s17 = wr(s16, 2017, 105) in
  let s18 = wr(s17, 2018, 99) in
  let s19 = wr(s18, 2019, 116) in
  let s20 = wr(s19, 2020, 95) in
  let s21 = wr(s20, 2021, 116) in
  let s22 = wr(s21, 2022, 121) in
  let s23 = wr(s22, 2023, 112) in
  let s24 = wr(s23, 2024, 101) in
  let s25 = wr(s24, 2025, 115) in
  let s26 = wr(s25, 2026, 32) in
  let s27 = wr(s26, 2027, 61) in
  let s28 = wr(s27, 2028, 32) in
  let s29 = wr(s28, 2029, 84) in
  let s30 = wr(s29, 2030, 114) in
  let s31 = wr(s30, 2031, 117) in
  let s32 = wr(s31, 2032, 101) in
  wr(s32, 2033, 10);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 58, ok) in
  let s4 = wr(s3, 106, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t43(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 101) in
  let s15 = wr(s14, 2015, 110) in
  let s16 = wr(s15, 2016, 99) in
  let s17 = wr(s16, 2017, 111) in
  let s18 = wr(s17, 2018, 100) in
  let s19 = wr(s18, 2019, 105) in
  let s20 = wr(s19, 2020, 110) in
  let s21 = wr(s20, 2021, 103) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 61) in
  let s24 = wr(s23, 2024, 32) in
  wr(s24, 2025, 10);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 26) in
  let err = rd(s2, 4000) in
  let ok = (err == 8) ? 1 : 0 in
  let s3 = wr(s2, 59, ok) in
  let s4 = wr(s3, 107, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t44(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 111) in
  let s8 = wr(s7, 2008, 108) in
  let s9 = wr(s8, 2009, 97) in
  let s10 = wr(s9, 2010, 110) in
  let s11 = wr(s10, 2011, 100) in
  let s12 = wr(s11, 2012, 101) in
  let s13 = wr(s12, 2013, 114) in
  let s14 = wr(s13, 2014, 93) in
  let s15 = wr(s14, 2015, 10) in
  let s16 = wr(s15, 2016, 110) in
  let s17 = wr(s16, 2017, 97) in
  let s18 = wr(s17, 2018, 109) in
  let s19 = wr(s18, 2019, 101) in
  let s20 = wr(s19, 2020, 32) in
  let s21 = wr(s20, 2021, 61) in
  let s22 = wr(s21, 2022, 32) in
  let s23 = wr(s22, 2023, 34) in
  let s24 = wr(s23, 2024, 120) in
  let s25 = wr(s24, 2025, 34) in
  wr(s25, 2026, 10);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 27) in
  let err = rd(s2, 4000) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 60, ok) in
  let s4 = wr(s3, 108, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t45(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 91) in
  let s15 = wr(s14, 2015, 116) in
  let s16 = wr(s15, 2016, 111) in
  let s17 = wr(s16, 2017, 111) in
  let s18 = wr(s17, 2018, 108) in
  let s19 = wr(s18, 2019, 46) in
  let s20 = wr(s19, 2020, 99) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 116) in
  let s23 = wr(s22, 2023, 116) in
  let s24 = wr(s23, 2024, 114) in
  let s25 = wr(s24, 2025, 115) in
  let s26 = wr(s25, 2026, 93) in
  wr(s26, 2027, 10);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let ok = (err == 5) ? 1 : 0 in
  let s3 = wr(s2, 61, ok) in
  let s4 = wr(s3, 109, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t46(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  wr(s11, 2012, 10);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 13) in
  let err = rd(s2, 4000) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 62, ok) in
  let s4 = wr(s3, 110, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn load_t47(s:ints) -> ints =
  let s0 = wr(s, 2000, 91) in
  let s1 = wr(s0, 2001, 116) in
  let s2 = wr(s1, 2002, 111) in
  let s3 = wr(s2, 2003, 111) in
  let s4 = wr(s3, 2004, 108) in
  let s5 = wr(s4, 2005, 46) in
  let s6 = wr(s5, 2006, 99) in
  let s7 = wr(s6, 2007, 97) in
  let s8 = wr(s7, 2008, 116) in
  let s9 = wr(s8, 2009, 116) in
  let s10 = wr(s9, 2010, 114) in
  let s11 = wr(s10, 2011, 115) in
  let s12 = wr(s11, 2012, 93) in
  let s13 = wr(s12, 2013, 10) in
  let s14 = wr(s13, 2014, 117) in
  let s15 = wr(s14, 2015, 115) in
  let s16 = wr(s15, 2016, 101) in
  let s17 = wr(s16, 2017, 95) in
  let s18 = wr(s17, 2018, 97) in
  let s19 = wr(s18, 2019, 108) in
  let s20 = wr(s19, 2020, 105) in
  let s21 = wr(s20, 2021, 97) in
  let s22 = wr(s21, 2022, 115) in
  wr(s22, 2023, 10);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 24) in
  let err = rd(s2, 4000) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 63, ok) in
  let s4 = wr(s3, 111, err) in
  let p = rd(s4, 4030) in
  wr(s4, 4030, p + ok);

fn run_all(s:ints) -> ints =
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
  let h0 = wr(t47, 0, 1381253443) in
  let h1 = wr(h0, 1, 1) in
  let h2 = wr(h1, 2, 0) in
  let h3 = wr(h2, 3, 48) in
  let passed = rd(h3, 4030) in
  let h4 = wr(h3, 4, passed) in
  let h5 = wr(h4, 5, passed) in
  let h6 = wr(h5, 6, 12) in
  wr(h6, 7, (passed == 48) ? 1 : 0);

fn entry(r0:ints) -> ints = run_all(r0);
