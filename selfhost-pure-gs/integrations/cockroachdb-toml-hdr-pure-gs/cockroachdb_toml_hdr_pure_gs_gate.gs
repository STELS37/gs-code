fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_pony(a:int, b:int, ln:int) -> int = ((ln == 16) && (a == 925958) && (b == 227072)) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  ((ln == 8) && (a == 790282) && (b == 667472)) ? 1 :
  ((ln == 6) && (a == 863033) && (b == 412795)) ? 2 :
  ((ln == 9) && (a == 911316) && (b == 651752)) ? 4 :
  ((ln == 5) && (a == 704379) && (b == 883598)) ? 8 :
  ((ln == 11) && (a == 144015) && (b == 778405)) ? 16 :
  ((ln == 14) && (a == 800110) && (b == 741926)) ? 32 :
  ((ln == 9) && (a == 561176) && (b == 104439)) ? 64 :
  ((ln == 4) && (a == 708926) && (b == 605051)) ? 128 :
  ((ln == 8) && (a == 977934) && (b == 580196)) ? 256 :
  ((ln == 5) && (a == 798937) && (b == 255123)) ? 512 :
  ((ln == 14) && (a == 681747) && (b == 326201)) ? 1024 :
  ((ln == 7) && (a == 354890) && (b == 972715)) ? 2048 :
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  wr(s34, 2034, 10);

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 35) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 105) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 116) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 102) in
  let s30 = wr(s29, 2029, 97) in
  let s31 = wr(s30, 2030, 108) in
  let s32 = wr(s31, 2031, 115) in
  let s33 = wr(s32, 2032, 101) in
  wr(s33, 2033, 10);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 34) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 100) in
  let s27 = wr(s26, 2026, 105) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 47) in
  let s33 = wr(s32, 2032, 101) in
  let s34 = wr(s33, 2033, 116) in
  let s35 = wr(s34, 2034, 99) in
  let s36 = wr(s35, 2035, 47) in
  let s37 = wr(s36, 2036, 99) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 100) in
  let s40 = wr(s39, 2039, 98) in
  let s41 = wr(s40, 2040, 47) in
  let s42 = wr(s41, 2041, 99) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 114) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 115) in
  wr(s46, 2046, 10);

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 47) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 47) in
  let s29 = wr(s28, 2028, 118) in
  let s30 = wr(s29, 2029, 97) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 47) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 98) in
  let s36 = wr(s35, 2035, 47) in
  let s37 = wr(s36, 2036, 99) in
  let s38 = wr(s37, 2037, 111) in
  let s39 = wr(s38, 2038, 99) in
  let s40 = wr(s39, 2039, 107) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 111) in
  let s43 = wr(s42, 2042, 97) in
  let s44 = wr(s43, 2043, 99) in
  let s45 = wr(s44, 2044, 104) in
  wr(s45, 2045, 10);

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 46) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 105) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 110) in
  let s26 = wr(s25, 2025, 95) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 100) in
  let s29 = wr(s28, 2028, 100) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 61) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 48) in
  let s35 = wr(s34, 2034, 46) in
  let s36 = wr(s35, 2035, 48) in
  let s37 = wr(s36, 2036, 46) in
  let s38 = wr(s37, 2037, 48) in
  let s39 = wr(s38, 2038, 46) in
  let s40 = wr(s39, 2039, 48) in
  let s41 = wr(s40, 2040, 58) in
  let s42 = wr(s41, 2041, 50) in
  let s43 = wr(s42, 2042, 54) in
  let s44 = wr(s43, 2043, 50) in
  let s45 = wr(s44, 2044, 53) in
  let s46 = wr(s45, 2045, 55) in
  wr(s46, 2046, 10);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 47) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 97) in
  let s21 = wr(s20, 2020, 100) in
  let s22 = wr(s21, 2021, 118) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 116) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 95) in
  let s30 = wr(s29, 2029, 97) in
  let s31 = wr(s30, 2030, 100) in
  let s32 = wr(s31, 2031, 100) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 32) in
  let s35 = wr(s34, 2034, 61) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 49) in
  let s38 = wr(s37, 2037, 48) in
  let s39 = wr(s38, 2038, 46) in
  let s40 = wr(s39, 2039, 48) in
  let s41 = wr(s40, 2040, 46) in
  let s42 = wr(s41, 2041, 48) in
  let s43 = wr(s42, 2042, 46) in
  let s44 = wr(s43, 2043, 49) in
  let s45 = wr(s44, 2044, 48) in
  let s46 = wr(s45, 2045, 58) in
  let s47 = wr(s46, 2046, 50) in
  let s48 = wr(s47, 2047, 54) in
  let s49 = wr(s48, 2048, 50) in
  let s50 = wr(s49, 2049, 53) in
  let s51 = wr(s50, 2050, 55) in
  wr(s51, 2051, 10);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 52) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 104) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 116) in
  let s23 = wr(s22, 2022, 112) in
  let s24 = wr(s23, 2023, 95) in
  let s25 = wr(s24, 2024, 97) in
  let s26 = wr(s25, 2025, 100) in
  let s27 = wr(s26, 2026, 100) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 48) in
  let s33 = wr(s32, 2032, 46) in
  let s34 = wr(s33, 2033, 48) in
  let s35 = wr(s34, 2034, 46) in
  let s36 = wr(s35, 2035, 48) in
  let s37 = wr(s36, 2036, 46) in
  let s38 = wr(s37, 2037, 48) in
  let s39 = wr(s38, 2038, 58) in
  let s40 = wr(s39, 2039, 56) in
  let s41 = wr(s40, 2040, 48) in
  let s42 = wr(s41, 2041, 56) in
  let s43 = wr(s42, 2042, 48) in
  wr(s43, 2043, 10);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 44) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 106) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 105) in
  let s23 = wr(s22, 2022, 110) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 100) in
  let s30 = wr(s29, 2029, 101) in
  let s31 = wr(s30, 2030, 49) in
  let s32 = wr(s31, 2031, 58) in
  let s33 = wr(s32, 2032, 50) in
  let s34 = wr(s33, 2033, 54) in
  let s35 = wr(s34, 2034, 50) in
  let s36 = wr(s35, 2035, 53) in
  let s37 = wr(s36, 2036, 55) in
  let s38 = wr(s37, 2037, 44) in
  let s39 = wr(s38, 2038, 110) in
  let s40 = wr(s39, 2039, 111) in
  let s41 = wr(s40, 2040, 100) in
  let s42 = wr(s41, 2041, 101) in
  let s43 = wr(s42, 2042, 50) in
  let s44 = wr(s43, 2043, 58) in
  let s45 = wr(s44, 2044, 50) in
  let s46 = wr(s45, 2045, 54) in
  let s47 = wr(s46, 2046, 50) in
  let s48 = wr(s47, 2047, 53) in
  let s49 = wr(s48, 2048, 55) in
  wr(s49, 2049, 10);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 50) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 97) in
  let s24 = wr(s23, 2023, 108) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 116) in
  let s27 = wr(s26, 2026, 121) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 103) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 111) in
  let s36 = wr(s35, 2035, 110) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 101) in
  let s39 = wr(s38, 2038, 117) in
  let s40 = wr(s39, 2039, 45) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 101) in
  let s43 = wr(s42, 2042, 110) in
  let s44 = wr(s43, 2043, 116) in
  let s45 = wr(s44, 2044, 114) in
  let s46 = wr(s45, 2045, 97) in
  let s47 = wr(s46, 2046, 108) in
  let s48 = wr(s47, 2047, 44) in
  let s49 = wr(s48, 2048, 122) in
  let s50 = wr(s49, 2049, 111) in
  let s51 = wr(s50, 2050, 110) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 61) in
  let s54 = wr(s53, 2053, 97) in
  wr(s54, 2054, 10);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 55) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 97) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 104) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 50) in
  let s29 = wr(s28, 2028, 53) in
  let s30 = wr(s29, 2029, 37) in
  wr(s30, 2030, 10);

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 31) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 109) in
  let s21 = wr(s20, 2020, 97) in
  let s22 = wr(s21, 2021, 120) in
  let s23 = wr(s22, 2022, 95) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 113) in
  let s26 = wr(s25, 2025, 108) in
  let s27 = wr(s26, 2026, 95) in
  let s28 = wr(s27, 2027, 109) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 109) in
  let s31 = wr(s30, 2030, 111) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 121) in
  let s34 = wr(s33, 2033, 32) in
  let s35 = wr(s34, 2034, 61) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 50) in
  let s38 = wr(s37, 2037, 53) in
  let s39 = wr(s38, 2038, 37) in
  wr(s39, 2039, 10);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 40) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 95) in
  let s24 = wr(s23, 2023, 100) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 47) in
  let s31 = wr(s30, 2030, 118) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 47) in
  let s35 = wr(s34, 2034, 108) in
  let s36 = wr(s35, 2035, 111) in
  let s37 = wr(s36, 2036, 103) in
  let s38 = wr(s37, 2037, 47) in
  let s39 = wr(s38, 2038, 99) in
  let s40 = wr(s39, 2039, 111) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 107) in
  let s43 = wr(s42, 2042, 114) in
  let s44 = wr(s43, 2043, 111) in
  let s45 = wr(s44, 2044, 97) in
  let s46 = wr(s45, 2045, 99) in
  let s47 = wr(s46, 2046, 104) in
  wr(s47, 2047, 10);

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 48) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 27, ok) in
  let s4 = wr(s3, 75, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t12(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 102) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 115) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 10) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 116) in
  let s39 = wr(s38, 2038, 114) in
  let s40 = wr(s39, 2039, 105) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 116) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 116) in
  let s47 = wr(s46, 2046, 114) in
  let s48 = wr(s47, 2047, 117) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 10) in
  let s51 = wr(s50, 2050, 99) in
  let s52 = wr(s51, 2051, 97) in
  let s53 = wr(s52, 2052, 99) in
  let s54 = wr(s53, 2053, 104) in
  let s55 = wr(s54, 2054, 101) in
  let s56 = wr(s55, 2055, 32) in
  let s57 = wr(s56, 2056, 61) in
  let s58 = wr(s57, 2057, 32) in
  let s59 = wr(s58, 2058, 49) in
  let s60 = wr(s59, 2059, 71) in
  let s61 = wr(s60, 2060, 105) in
  let s62 = wr(s61, 2061, 66) in
  let s63 = wr(s62, 2062, 10) in
  let s64 = wr(s63, 2063, 109) in
  let s65 = wr(s64, 2064, 97) in
  let s66 = wr(s65, 2065, 120) in
  let s67 = wr(s66, 2066, 95) in
  let s68 = wr(s67, 2067, 115) in
  let s69 = wr(s68, 2068, 113) in
  let s70 = wr(s69, 2069, 108) in
  let s71 = wr(s70, 2070, 95) in
  let s72 = wr(s71, 2071, 109) in
  let s73 = wr(s72, 2072, 101) in
  let s74 = wr(s73, 2073, 109) in
  let s75 = wr(s74, 2074, 111) in
  let s76 = wr(s75, 2075, 114) in
  let s77 = wr(s76, 2076, 121) in
  let s78 = wr(s77, 2077, 32) in
  let s79 = wr(s78, 2078, 61) in
  let s80 = wr(s79, 2079, 32) in
  let s81 = wr(s80, 2080, 49) in
  let s82 = wr(s81, 2081, 71) in
  let s83 = wr(s82, 2082, 105) in
  let s84 = wr(s83, 2083, 66) in
  wr(s84, 2084, 10);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 85) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 28, ok) in
  let s4 = wr(s3, 76, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t13(s:ints) -> ints =
  let s1 = wr(s, 2000, 35) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 67) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 99) in
  let s6 = wr(s5, 2005, 107) in
  let s7 = wr(s6, 2006, 114) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 68) in
  let s13 = wr(s12, 2012, 66) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 99) in
  let s16 = wr(s15, 2015, 111) in
  let s17 = wr(s16, 2016, 110) in
  let s18 = wr(s17, 2017, 102) in
  let s19 = wr(s18, 2018, 105) in
  let s20 = wr(s19, 2019, 103) in
  let s21 = wr(s20, 2020, 10) in
  let s22 = wr(s21, 2021, 91) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 111) in
  let s26 = wr(s25, 2025, 108) in
  let s27 = wr(s26, 2026, 46) in
  let s28 = wr(s27, 2027, 99) in
  let s29 = wr(s28, 2028, 111) in
  let s30 = wr(s29, 2029, 99) in
  let s31 = wr(s30, 2030, 107) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 111) in
  let s34 = wr(s33, 2033, 97) in
  let s35 = wr(s34, 2034, 99) in
  let s36 = wr(s35, 2035, 104) in
  let s37 = wr(s36, 2036, 100) in
  let s38 = wr(s37, 2037, 98) in
  let s39 = wr(s38, 2038, 93) in
  let s40 = wr(s39, 2039, 10) in
  let s41 = wr(s40, 2040, 35) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 110) in
  let s44 = wr(s43, 2043, 101) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 119) in
  let s47 = wr(s46, 2046, 111) in
  let s48 = wr(s47, 2047, 114) in
  let s49 = wr(s48, 2048, 107) in
  let s50 = wr(s49, 2049, 10) in
  let s51 = wr(s50, 2050, 108) in
  let s52 = wr(s51, 2051, 105) in
  let s53 = wr(s52, 2052, 115) in
  let s54 = wr(s53, 2053, 116) in
  let s55 = wr(s54, 2054, 101) in
  let s56 = wr(s55, 2055, 110) in
  let s57 = wr(s56, 2056, 95) in
  let s58 = wr(s57, 2057, 97) in
  let s59 = wr(s58, 2058, 100) in
  let s60 = wr(s59, 2059, 100) in
  let s61 = wr(s60, 2060, 114) in
  let s62 = wr(s61, 2061, 32) in
  let s63 = wr(s62, 2062, 61) in
  let s64 = wr(s63, 2063, 32) in
  let s65 = wr(s64, 2064, 49) in
  let s66 = wr(s65, 2065, 50) in
  let s67 = wr(s66, 2066, 55) in
  let s68 = wr(s67, 2067, 46) in
  let s69 = wr(s68, 2068, 48) in
  let s70 = wr(s69, 2069, 46) in
  let s71 = wr(s70, 2070, 48) in
  let s72 = wr(s71, 2071, 46) in
  let s73 = wr(s72, 2072, 49) in
  let s74 = wr(s73, 2073, 58) in
  let s75 = wr(s74, 2074, 50) in
  let s76 = wr(s75, 2075, 54) in
  let s77 = wr(s76, 2076, 50) in
  let s78 = wr(s77, 2077, 53) in
  let s79 = wr(s78, 2078, 55) in
  let s80 = wr(s79, 2079, 10) in
  let s81 = wr(s80, 2080, 104) in
  let s82 = wr(s81, 2081, 116) in
  let s83 = wr(s82, 2082, 116) in
  let s84 = wr(s83, 2083, 112) in
  let s85 = wr(s84, 2084, 95) in
  let s86 = wr(s85, 2085, 97) in
  let s87 = wr(s86, 2086, 100) in
  let s88 = wr(s87, 2087, 100) in
  let s89 = wr(s88, 2088, 114) in
  let s90 = wr(s89, 2089, 32) in
  let s91 = wr(s90, 2090, 61) in
  let s92 = wr(s91, 2091, 32) in
  let s93 = wr(s92, 2092, 49) in
  let s94 = wr(s93, 2093, 50) in
  let s95 = wr(s94, 2094, 55) in
  let s96 = wr(s95, 2095, 46) in
  let s97 = wr(s96, 2096, 48) in
  let s98 = wr(s97, 2097, 46) in
  let s99 = wr(s98, 2098, 48) in
  let s100 = wr(s99, 2099, 46) in
  let s101 = wr(s100, 2100, 49) in
  let s102 = wr(s101, 2101, 58) in
  let s103 = wr(s102, 2102, 56) in
  let s104 = wr(s103, 2103, 48) in
  let s105 = wr(s104, 2104, 56) in
  let s106 = wr(s105, 2105, 48) in
  wr(s106, 2106, 10);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 107) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 13) in
  let s20 = wr(s19, 2019, 10) in
  let s21 = wr(s20, 2020, 105) in
  let s22 = wr(s21, 2021, 110) in
  let s23 = wr(s22, 2022, 115) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 99) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 114) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 117) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 13) in
  let s37 = wr(s36, 2036, 10) in
  let s38 = wr(s37, 2037, 115) in
  let s39 = wr(s38, 2038, 116) in
  let s40 = wr(s39, 2039, 111) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 101) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 47) in
  let s47 = wr(s46, 2046, 100) in
  let s48 = wr(s47, 2047, 97) in
  let s49 = wr(s48, 2048, 116) in
  let s50 = wr(s49, 2049, 97) in
  let s51 = wr(s50, 2050, 47) in
  let s52 = wr(s51, 2051, 99) in
  let s53 = wr(s52, 2052, 114) in
  let s54 = wr(s53, 2053, 100) in
  let s55 = wr(s54, 2054, 98) in
  let s56 = wr(s55, 2055, 13) in
  wr(s56, 2056, 10);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 57) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 116) in
  let s26 = wr(s25, 2025, 115) in
  let s27 = wr(s26, 2026, 95) in
  let s28 = wr(s27, 2027, 100) in
  let s29 = wr(s28, 2028, 105) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 61) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 34) in
  let s35 = wr(s34, 2034, 47) in
  let s36 = wr(s35, 2035, 99) in
  let s37 = wr(s36, 2036, 101) in
  let s38 = wr(s37, 2037, 114) in
  let s39 = wr(s38, 2038, 116) in
  let s40 = wr(s39, 2039, 115) in
  let s41 = wr(s40, 2040, 34) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 10) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 32) in
  let s47 = wr(s46, 2046, 108) in
  let s48 = wr(s47, 2047, 111) in
  let s49 = wr(s48, 2048, 99) in
  let s50 = wr(s49, 2049, 97) in
  let s51 = wr(s50, 2050, 108) in
  let s52 = wr(s51, 2051, 105) in
  let s53 = wr(s52, 2052, 116) in
  let s54 = wr(s53, 2053, 121) in
  let s55 = wr(s54, 2054, 32) in
  let s56 = wr(s55, 2055, 61) in
  let s57 = wr(s56, 2056, 32) in
  let s58 = wr(s57, 2057, 34) in
  let s59 = wr(s58, 2058, 116) in
  let s60 = wr(s59, 2059, 105) in
  let s61 = wr(s60, 2060, 101) in
  let s62 = wr(s61, 2061, 114) in
  let s63 = wr(s62, 2062, 61) in
  let s64 = wr(s63, 2063, 48) in
  let s65 = wr(s64, 2064, 34) in
  let s66 = wr(s65, 2065, 32) in
  let s67 = wr(s66, 2066, 35) in
  let s68 = wr(s67, 2067, 32) in
  let s69 = wr(s68, 2068, 105) in
  let s70 = wr(s69, 2069, 110) in
  let s71 = wr(s70, 2070, 108) in
  let s72 = wr(s71, 2071, 105) in
  let s73 = wr(s72, 2072, 110) in
  let s74 = wr(s73, 2073, 101) in
  let s75 = wr(s74, 2074, 32) in
  let s76 = wr(s75, 2075, 99) in
  let s77 = wr(s76, 2076, 111) in
  let s78 = wr(s77, 2077, 109) in
  let s79 = wr(s78, 2078, 109) in
  let s80 = wr(s79, 2079, 101) in
  let s81 = wr(s80, 2080, 110) in
  let s82 = wr(s81, 2081, 116) in
  wr(s82, 2082, 10);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 83) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  wr(s18, 2018, 10);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 19) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 32, ok) in
  let s4 = wr(s3, 80, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t17(s:ints) -> ints =
  let s1 = wr(s, 2000, 10) in
  let s2 = wr(s1, 2001, 35) in
  let s3 = wr(s2, 2002, 32) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 110) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 121) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 111) in
  let s11 = wr(s10, 2010, 109) in
  let s12 = wr(s11, 2011, 109) in
  let s13 = wr(s12, 2012, 101) in
  let s14 = wr(s13, 2013, 110) in
  let s15 = wr(s14, 2014, 116) in
  let s16 = wr(s15, 2015, 115) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 32) in
  let s19 = wr(s18, 2018, 32) in
  wr(s19, 2019, 10);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 20) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 33, ok) in
  let s4 = wr(s3, 81, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t18(s:ints) -> ints =
  wr(s, 2000, 0);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 0) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 117) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 115) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 114) in
  let s37 = wr(s36, 2036, 105) in
  let s38 = wr(s37, 2037, 99) in
  let s39 = wr(s38, 2038, 116) in
  let s40 = wr(s39, 2039, 61) in
  let s41 = wr(s40, 2040, 102) in
  let s42 = wr(s41, 2041, 97) in
  let s43 = wr(s42, 2042, 108) in
  let s44 = wr(s43, 2043, 115) in
  let s45 = wr(s44, 2044, 101) in
  let s46 = wr(s45, 2045, 10) in
  let s47 = wr(s46, 2046, 115) in
  let s48 = wr(s47, 2047, 116) in
  let s49 = wr(s48, 2048, 111) in
  let s50 = wr(s49, 2049, 114) in
  let s51 = wr(s50, 2050, 101) in
  let s52 = wr(s51, 2051, 61) in
  let s53 = wr(s52, 2052, 47) in
  let s54 = wr(s53, 2053, 116) in
  let s55 = wr(s54, 2054, 109) in
  let s56 = wr(s55, 2055, 112) in
  let s57 = wr(s56, 2056, 47) in
  let s58 = wr(s57, 2057, 115) in
  let s59 = wr(s58, 2058, 10) in
  let s60 = wr(s59, 2059, 106) in
  let s61 = wr(s60, 2060, 111) in
  let s62 = wr(s61, 2061, 105) in
  let s63 = wr(s62, 2062, 110) in
  let s64 = wr(s63, 2063, 61) in
  let s65 = wr(s64, 2064, 108) in
  let s66 = wr(s65, 2065, 111) in
  let s67 = wr(s66, 2066, 99) in
  let s68 = wr(s67, 2067, 97) in
  let s69 = wr(s68, 2068, 108) in
  let s70 = wr(s69, 2069, 104) in
  let s71 = wr(s70, 2070, 111) in
  let s72 = wr(s71, 2071, 115) in
  let s73 = wr(s72, 2072, 116) in
  let s74 = wr(s73, 2073, 58) in
  let s75 = wr(s74, 2074, 50) in
  let s76 = wr(s75, 2075, 54) in
  let s77 = wr(s76, 2076, 50) in
  let s78 = wr(s77, 2077, 53) in
  let s79 = wr(s78, 2078, 55) in
  let s80 = wr(s79, 2079, 10) in
  let s81 = wr(s80, 2080, 108) in
  let s82 = wr(s81, 2081, 111) in
  let s83 = wr(s82, 2082, 103) in
  let s84 = wr(s83, 2083, 95) in
  let s85 = wr(s84, 2084, 100) in
  let s86 = wr(s85, 2085, 105) in
  let s87 = wr(s86, 2086, 114) in
  let s88 = wr(s87, 2087, 61) in
  let s89 = wr(s88, 2088, 47) in
  let s90 = wr(s89, 2089, 116) in
  let s91 = wr(s90, 2090, 109) in
  let s92 = wr(s91, 2091, 112) in
  let s93 = wr(s92, 2092, 47) in
  let s94 = wr(s93, 2093, 108) in
  wr(s94, 2094, 10);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 95) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 102) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 108) in
  let s34 = wr(s33, 2033, 115) in
  let s35 = wr(s34, 2034, 101) in
  let s36 = wr(s35, 2035, 10) in
  let s37 = wr(s36, 2036, 115) in
  let s38 = wr(s37, 2037, 116) in
  let s39 = wr(s38, 2038, 114) in
  let s40 = wr(s39, 2039, 105) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 116) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 61) in
  let s45 = wr(s44, 2044, 32) in
  let s46 = wr(s45, 2045, 116) in
  let s47 = wr(s46, 2046, 114) in
  let s48 = wr(s47, 2047, 117) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 10) in
  let s51 = wr(s50, 2050, 99) in
  let s52 = wr(s51, 2051, 101) in
  let s53 = wr(s52, 2052, 114) in
  let s54 = wr(s53, 2053, 116) in
  let s55 = wr(s54, 2054, 115) in
  let s56 = wr(s55, 2055, 95) in
  let s57 = wr(s56, 2056, 100) in
  let s58 = wr(s57, 2057, 105) in
  let s59 = wr(s58, 2058, 114) in
  let s60 = wr(s59, 2059, 32) in
  let s61 = wr(s60, 2060, 61) in
  let s62 = wr(s61, 2061, 32) in
  let s63 = wr(s62, 2062, 47) in
  let s64 = wr(s63, 2063, 99) in
  let s65 = wr(s64, 2064, 10) in
  let s66 = wr(s65, 2065, 115) in
  let s67 = wr(s66, 2066, 116) in
  let s68 = wr(s67, 2067, 111) in
  let s69 = wr(s68, 2068, 114) in
  let s70 = wr(s69, 2069, 101) in
  let s71 = wr(s70, 2070, 32) in
  let s72 = wr(s71, 2071, 61) in
  let s73 = wr(s72, 2072, 32) in
  let s74 = wr(s73, 2073, 47) in
  let s75 = wr(s74, 2074, 115) in
  let s76 = wr(s75, 2075, 10) in
  let s77 = wr(s76, 2076, 108) in
  let s78 = wr(s77, 2077, 105) in
  let s79 = wr(s78, 2078, 115) in
  let s80 = wr(s79, 2079, 116) in
  let s81 = wr(s80, 2080, 101) in
  let s82 = wr(s81, 2081, 110) in
  let s83 = wr(s82, 2082, 95) in
  let s84 = wr(s83, 2083, 97) in
  let s85 = wr(s84, 2084, 100) in
  let s86 = wr(s85, 2085, 100) in
  let s87 = wr(s86, 2086, 114) in
  let s88 = wr(s87, 2087, 32) in
  let s89 = wr(s88, 2088, 61) in
  let s90 = wr(s89, 2089, 32) in
  let s91 = wr(s90, 2090, 48) in
  let s92 = wr(s91, 2091, 46) in
  let s93 = wr(s92, 2092, 48) in
  let s94 = wr(s93, 2093, 46) in
  let s95 = wr(s94, 2094, 48) in
  let s96 = wr(s95, 2095, 46) in
  let s97 = wr(s96, 2096, 48) in
  let s98 = wr(s97, 2097, 58) in
  let s99 = wr(s98, 2098, 50) in
  let s100 = wr(s99, 2099, 54) in
  let s101 = wr(s100, 2100, 50) in
  let s102 = wr(s101, 2101, 53) in
  let s103 = wr(s102, 2102, 55) in
  let s104 = wr(s103, 2103, 10) in
  let s105 = wr(s104, 2104, 97) in
  let s106 = wr(s105, 2105, 100) in
  let s107 = wr(s106, 2106, 118) in
  let s108 = wr(s107, 2107, 101) in
  let s109 = wr(s108, 2108, 114) in
  let s110 = wr(s109, 2109, 116) in
  let s111 = wr(s110, 2110, 105) in
  let s112 = wr(s111, 2111, 115) in
  let s113 = wr(s112, 2112, 101) in
  let s114 = wr(s113, 2113, 95) in
  let s115 = wr(s114, 2114, 97) in
  let s116 = wr(s115, 2115, 100) in
  let s117 = wr(s116, 2116, 100) in
  let s118 = wr(s117, 2117, 114) in
  let s119 = wr(s118, 2118, 32) in
  let s120 = wr(s119, 2119, 61) in
  let s121 = wr(s120, 2120, 32) in
  let s122 = wr(s121, 2121, 49) in
  let s123 = wr(s122, 2122, 48) in
  let s124 = wr(s123, 2123, 46) in
  let s125 = wr(s124, 2124, 48) in
  let s126 = wr(s125, 2125, 46) in
  let s127 = wr(s126, 2126, 48) in
  let s128 = wr(s127, 2127, 46) in
  let s129 = wr(s128, 2128, 49) in
  let s130 = wr(s129, 2129, 58) in
  let s131 = wr(s130, 2130, 50) in
  let s132 = wr(s131, 2131, 54) in
  let s133 = wr(s132, 2132, 50) in
  let s134 = wr(s133, 2133, 53) in
  let s135 = wr(s134, 2134, 55) in
  let s136 = wr(s135, 2135, 10) in
  let s137 = wr(s136, 2136, 104) in
  let s138 = wr(s137, 2137, 116) in
  let s139 = wr(s138, 2138, 116) in
  let s140 = wr(s139, 2139, 112) in
  let s141 = wr(s140, 2140, 95) in
  let s142 = wr(s141, 2141, 97) in
  let s143 = wr(s142, 2142, 100) in
  let s144 = wr(s143, 2143, 100) in
  let s145 = wr(s144, 2144, 114) in
  let s146 = wr(s145, 2145, 32) in
  let s147 = wr(s146, 2146, 61) in
  let s148 = wr(s147, 2147, 32) in
  let s149 = wr(s148, 2148, 48) in
  let s150 = wr(s149, 2149, 46) in
  let s151 = wr(s150, 2150, 48) in
  let s152 = wr(s151, 2151, 46) in
  let s153 = wr(s152, 2152, 48) in
  let s154 = wr(s153, 2153, 46) in
  let s155 = wr(s154, 2154, 48) in
  let s156 = wr(s155, 2155, 58) in
  let s157 = wr(s156, 2156, 56) in
  let s158 = wr(s157, 2157, 48) in
  let s159 = wr(s158, 2158, 56) in
  let s160 = wr(s159, 2159, 48) in
  let s161 = wr(s160, 2160, 10) in
  let s162 = wr(s161, 2161, 106) in
  let s163 = wr(s162, 2162, 111) in
  let s164 = wr(s163, 2163, 105) in
  let s165 = wr(s164, 2164, 110) in
  let s166 = wr(s165, 2165, 32) in
  let s167 = wr(s166, 2166, 61) in
  let s168 = wr(s167, 2167, 32) in
  let s169 = wr(s168, 2168, 110) in
  let s170 = wr(s169, 2169, 49) in
  let s171 = wr(s170, 2170, 58) in
  let s172 = wr(s171, 2171, 50) in
  let s173 = wr(s172, 2172, 54) in
  let s174 = wr(s173, 2173, 50) in
  let s175 = wr(s174, 2174, 53) in
  let s176 = wr(s175, 2175, 55) in
  let s177 = wr(s176, 2176, 10) in
  let s178 = wr(s177, 2177, 108) in
  let s179 = wr(s178, 2178, 111) in
  let s180 = wr(s179, 2179, 99) in
  let s181 = wr(s180, 2180, 97) in
  let s182 = wr(s181, 2181, 108) in
  let s183 = wr(s182, 2182, 105) in
  let s184 = wr(s183, 2183, 116) in
  let s185 = wr(s184, 2184, 121) in
  let s186 = wr(s185, 2185, 32) in
  let s187 = wr(s186, 2186, 61) in
  let s188 = wr(s187, 2187, 32) in
  let s189 = wr(s188, 2188, 114) in
  let s190 = wr(s189, 2189, 101) in
  let s191 = wr(s190, 2190, 103) in
  let s192 = wr(s191, 2191, 105) in
  let s193 = wr(s192, 2192, 111) in
  let s194 = wr(s193, 2193, 110) in
  let s195 = wr(s194, 2194, 61) in
  let s196 = wr(s195, 2195, 117) in
  let s197 = wr(s196, 2196, 115) in
  let s198 = wr(s197, 2197, 10) in
  let s199 = wr(s198, 2198, 99) in
  let s200 = wr(s199, 2199, 97) in
  let s201 = wr(s200, 2200, 99) in
  let s202 = wr(s201, 2201, 104) in
  let s203 = wr(s202, 2202, 101) in
  let s204 = wr(s203, 2203, 32) in
  let s205 = wr(s204, 2204, 61) in
  let s206 = wr(s205, 2205, 32) in
  let s207 = wr(s206, 2206, 53) in
  let s208 = wr(s207, 2207, 49) in
  let s209 = wr(s208, 2208, 50) in
  let s210 = wr(s209, 2209, 77) in
  let s211 = wr(s210, 2210, 105) in
  let s212 = wr(s211, 2211, 66) in
  let s213 = wr(s212, 2212, 10) in
  let s214 = wr(s213, 2213, 109) in
  let s215 = wr(s214, 2214, 97) in
  let s216 = wr(s215, 2215, 120) in
  let s217 = wr(s216, 2216, 95) in
  let s218 = wr(s217, 2217, 115) in
  let s219 = wr(s218, 2218, 113) in
  let s220 = wr(s219, 2219, 108) in
  let s221 = wr(s220, 2220, 95) in
  let s222 = wr(s221, 2221, 109) in
  let s223 = wr(s222, 2222, 101) in
  let s224 = wr(s223, 2223, 109) in
  let s225 = wr(s224, 2224, 111) in
  let s226 = wr(s225, 2225, 114) in
  let s227 = wr(s226, 2226, 121) in
  let s228 = wr(s227, 2227, 32) in
  let s229 = wr(s228, 2228, 61) in
  let s230 = wr(s229, 2229, 32) in
  let s231 = wr(s230, 2230, 53) in
  let s232 = wr(s231, 2231, 49) in
  let s233 = wr(s232, 2232, 50) in
  let s234 = wr(s233, 2233, 77) in
  let s235 = wr(s234, 2234, 105) in
  let s236 = wr(s235, 2235, 66) in
  let s237 = wr(s236, 2236, 10) in
  let s238 = wr(s237, 2237, 108) in
  let s239 = wr(s238, 2238, 111) in
  let s240 = wr(s239, 2239, 103) in
  let s241 = wr(s240, 2240, 95) in
  let s242 = wr(s241, 2241, 100) in
  let s243 = wr(s242, 2242, 105) in
  let s244 = wr(s243, 2243, 114) in
  let s245 = wr(s244, 2244, 32) in
  let s246 = wr(s245, 2245, 61) in
  let s247 = wr(s246, 2246, 32) in
  let s248 = wr(s247, 2247, 47) in
  let s249 = wr(s248, 2248, 118) in
  let s250 = wr(s249, 2249, 97) in
  let s251 = wr(s250, 2250, 114) in
  let s252 = wr(s251, 2251, 47) in
  let s253 = wr(s252, 2252, 108) in
  let s254 = wr(s253, 2253, 111) in
  let s255 = wr(s254, 2254, 103) in
  wr(s255, 2255, 10);

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 256) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 13) in
  let s20 = wr(s19, 2019, 10) in
  let s21 = wr(s20, 2020, 35) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 99) in
  let s24 = wr(s23, 2023, 114) in
  let s25 = wr(s24, 2024, 108) in
  let s26 = wr(s25, 2025, 102) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 102) in
  let s29 = wr(s28, 2028, 117) in
  let s30 = wr(s29, 2029, 108) in
  let s31 = wr(s30, 2030, 108) in
  let s32 = wr(s31, 2031, 13) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 110) in
  let s36 = wr(s35, 2035, 115) in
  let s37 = wr(s36, 2036, 101) in
  let s38 = wr(s37, 2037, 99) in
  let s39 = wr(s38, 2038, 117) in
  let s40 = wr(s39, 2039, 114) in
  let s41 = wr(s40, 2040, 101) in
  let s42 = wr(s41, 2041, 32) in
  let s43 = wr(s42, 2042, 61) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 114) in
  let s47 = wr(s46, 2046, 117) in
  let s48 = wr(s47, 2047, 101) in
  let s49 = wr(s48, 2048, 13) in
  let s50 = wr(s49, 2049, 10) in
  let s51 = wr(s50, 2050, 115) in
  let s52 = wr(s51, 2051, 116) in
  let s53 = wr(s52, 2052, 114) in
  let s54 = wr(s53, 2053, 105) in
  let s55 = wr(s54, 2054, 99) in
  let s56 = wr(s55, 2055, 116) in
  let s57 = wr(s56, 2056, 32) in
  let s58 = wr(s57, 2057, 61) in
  let s59 = wr(s58, 2058, 32) in
  let s60 = wr(s59, 2059, 102) in
  let s61 = wr(s60, 2060, 97) in
  let s62 = wr(s61, 2061, 108) in
  let s63 = wr(s62, 2062, 115) in
  let s64 = wr(s63, 2063, 101) in
  let s65 = wr(s64, 2064, 13) in
  let s66 = wr(s65, 2065, 10) in
  let s67 = wr(s66, 2066, 99) in
  let s68 = wr(s67, 2067, 97) in
  let s69 = wr(s68, 2068, 99) in
  let s70 = wr(s69, 2069, 104) in
  let s71 = wr(s70, 2070, 101) in
  let s72 = wr(s71, 2071, 32) in
  let s73 = wr(s72, 2072, 61) in
  let s74 = wr(s73, 2073, 32) in
  let s75 = wr(s74, 2074, 50) in
  let s76 = wr(s75, 2075, 53) in
  let s77 = wr(s76, 2076, 37) in
  let s78 = wr(s77, 2077, 13) in
  wr(s78, 2078, 10);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 79) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 95) in
  let s24 = wr(s23, 2023, 100) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 47) in
  let s31 = wr(s30, 2030, 118) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 47) in
  let s35 = wr(s34, 2034, 108) in
  let s36 = wr(s35, 2035, 111) in
  let s37 = wr(s36, 2036, 103) in
  let s38 = wr(s37, 2037, 47) in
  let s39 = wr(s38, 2038, 99) in
  let s40 = wr(s39, 2039, 114) in
  let s41 = wr(s40, 2040, 100) in
  let s42 = wr(s41, 2041, 98) in
  let s43 = wr(s42, 2042, 10) in
  let s44 = wr(s43, 2043, 105) in
  let s45 = wr(s44, 2044, 110) in
  let s46 = wr(s45, 2045, 115) in
  let s47 = wr(s46, 2046, 101) in
  let s48 = wr(s47, 2047, 99) in
  let s49 = wr(s48, 2048, 117) in
  let s50 = wr(s49, 2049, 114) in
  let s51 = wr(s50, 2050, 101) in
  let s52 = wr(s51, 2051, 32) in
  let s53 = wr(s52, 2052, 61) in
  let s54 = wr(s53, 2053, 32) in
  let s55 = wr(s54, 2054, 102) in
  let s56 = wr(s55, 2055, 97) in
  let s57 = wr(s56, 2056, 108) in
  let s58 = wr(s57, 2057, 115) in
  let s59 = wr(s58, 2058, 101) in
  wr(s59, 2059, 10);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 60) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 47) in
  let s29 = wr(s28, 2028, 100) in
  let s30 = wr(s29, 2029, 97) in
  let s31 = wr(s30, 2030, 116) in
  wr(s31, 2031, 97);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 32) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 39, ok) in
  let s4 = wr(s3, 87, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t24(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 106) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 105) in
  let s23 = wr(s22, 2022, 110) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 34) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 114) in
  let s30 = wr(s29, 2029, 117) in
  let s31 = wr(s30, 2030, 101) in
  wr(s31, 2031, 34);

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 32) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 35) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 109) in
  let s25 = wr(s24, 2024, 109) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 111) in
  let s31 = wr(s30, 2030, 110) in
  let s32 = wr(s31, 2031, 108) in
  wr(s32, 2032, 121);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 33) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 9) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 10) in
  let s27 = wr(s26, 2026, 115) in
  let s28 = wr(s27, 2027, 116) in
  let s29 = wr(s28, 2028, 114) in
  let s30 = wr(s29, 2029, 105) in
  let s31 = wr(s30, 2030, 99) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 61) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 114) in
  let s38 = wr(s37, 2037, 117) in
  let s39 = wr(s38, 2038, 101) in
  wr(s39, 2039, 10);

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 40) in
  let er = rd(s2, 4000) in
  let ok = (er == 0) ? 1 : 0 in
  let s3 = wr(s2, 42, ok) in
  let s4 = wr(s3, 90, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t27(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 98) in
  let s29 = wr(s28, 2028, 97) in
  let s30 = wr(s29, 2029, 100) in
  let s31 = wr(s30, 2030, 1) in
  let s32 = wr(s31, 2031, 118) in
  let s33 = wr(s32, 2032, 97) in
  let s34 = wr(s33, 2033, 108) in
  wr(s34, 2034, 10);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 35) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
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
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 0) in
  let s21 = wr(s20, 2020, 105) in
  let s22 = wr(s21, 2021, 110) in
  let s23 = wr(s22, 2022, 115) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 99) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 114) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 117) in
  let s35 = wr(s34, 2034, 101) in
  wr(s35, 2035, 10);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 36) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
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
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 95) in
  let s24 = wr(s23, 2023, 100) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 47) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 109) in
  let s33 = wr(s32, 2032, 112) in
  let s34 = wr(s33, 2033, 127) in
  wr(s34, 2034, 10);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 35) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
  let s3 = wr(s2, 45, ok) in
  let s4 = wr(s3, 93, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t30(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 99) in
  let s8 = wr(s7, 2007, 111) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 106) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 105) in
  let s23 = wr(s22, 2022, 110) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 97) in
  let s28 = wr(s27, 2027, 8) in
  let s29 = wr(s28, 2028, 98) in
  wr(s29, 2029, 10);

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 30) in
  let er = rd(s2, 4000) in
  let ok = (er == 1) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 13) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 47) in
  let s29 = wr(s28, 2028, 100) in
  let s30 = wr(s29, 2029, 97) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 97) in
  wr(s32, 2032, 10);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 33) in
  let er = rd(s2, 4000) in
  let ok = (er == 2) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  wr(s34, 2034, 13);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 35) in
  let er = rd(s2, 4000) in
  let ok = (er == 2) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 61) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 109) in
  let s23 = wr(s22, 2022, 105) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 115) in
  let s26 = wr(s25, 2025, 105) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 103) in
  let s29 = wr(s28, 2028, 95) in
  let s30 = wr(s29, 2029, 107) in
  let s31 = wr(s30, 2030, 101) in
  let s32 = wr(s31, 2031, 121) in
  wr(s32, 2032, 10);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 33) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 95) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 111) in
  let s31 = wr(s30, 2030, 95) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 113) in
  wr(s33, 2033, 10);

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 34) in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 10) in
  let s19 = wr(s18, 2018, 105) in
  let s20 = wr(s19, 2019, 110) in
  let s21 = wr(s20, 2020, 115) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 99) in
  let s24 = wr(s23, 2023, 117) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 101) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 61) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 116) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 117) in
  let s33 = wr(s32, 2032, 101) in
  wr(s33, 2033, 10);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 34) in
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
  let s7 = wr(s6, 2006, 111) in
  let s8 = wr(s7, 2007, 116) in
  let s9 = wr(s8, 2008, 104) in
  let s10 = wr(s9, 2009, 101) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 105) in
  let s15 = wr(s14, 2014, 110) in
  let s16 = wr(s15, 2015, 115) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 99) in
  let s19 = wr(s18, 2018, 117) in
  let s20 = wr(s19, 2019, 114) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 61) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 116) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 117) in
  let s28 = wr(s27, 2027, 101) in
  wr(s28, 2028, 10);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 29) in
  let er = rd(s2, 4000) in
  let ok = (er == 4) ? 1 : 0 in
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
  let s8 = wr(s7, 2007, 97) in
  let s9 = wr(s8, 2008, 115) in
  let s10 = wr(s9, 2009, 115) in
  let s11 = wr(s10, 2010, 97) in
  let s12 = wr(s11, 2011, 110) in
  let s13 = wr(s12, 2012, 100) in
  let s14 = wr(s13, 2013, 114) in
  let s15 = wr(s14, 2014, 97) in
  let s16 = wr(s15, 2015, 93) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 115) in
  let s19 = wr(s18, 2018, 116) in
  let s20 = wr(s19, 2019, 114) in
  let s21 = wr(s20, 2020, 105) in
  let s22 = wr(s21, 2021, 99) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 117) in
  let s30 = wr(s29, 2029, 101) in
  wr(s30, 2030, 10);

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 31) in
  let er = rd(s2, 4000) in
  let ok = (er == 4) ? 1 : 0 in
  let s3 = wr(s2, 53, ok) in
  let s4 = wr(s3, 101, er) in
  wr(s4, 4030, rd(s4, 4030) + ok);

fn load_t38(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 99) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 99) in
  let s5 = wr(s4, 2004, 107) in
  let s6 = wr(s5, 2005, 114) in
  let s7 = wr(s6, 2006, 111) in
  let s8 = wr(s7, 2007, 97) in
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 104) in
  let s11 = wr(s10, 2010, 100) in
  let s12 = wr(s11, 2011, 98) in
  let s13 = wr(s12, 2012, 93) in
  let s14 = wr(s13, 2013, 10) in
  let s15 = wr(s14, 2014, 115) in
  let s16 = wr(s15, 2015, 116) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 61) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 47) in
  let s24 = wr(s23, 2023, 115) in
  wr(s24, 2024, 10);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 25) in
  let er = rd(s2, 4000) in
  let ok = (er == 4) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 105) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 116) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 117) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 91) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 111) in
  let s37 = wr(s36, 2036, 111) in
  let s38 = wr(s37, 2037, 108) in
  let s39 = wr(s38, 2038, 46) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 111) in
  let s42 = wr(s41, 2041, 99) in
  let s43 = wr(s42, 2042, 107) in
  let s44 = wr(s43, 2043, 114) in
  let s45 = wr(s44, 2044, 111) in
  let s46 = wr(s45, 2045, 97) in
  let s47 = wr(s46, 2046, 99) in
  let s48 = wr(s47, 2047, 104) in
  let s49 = wr(s48, 2048, 100) in
  let s50 = wr(s49, 2049, 98) in
  let s51 = wr(s50, 2050, 93) in
  let s52 = wr(s51, 2051, 10) in
  let s53 = wr(s52, 2052, 105) in
  let s54 = wr(s53, 2053, 110) in
  let s55 = wr(s54, 2054, 115) in
  let s56 = wr(s55, 2055, 101) in
  let s57 = wr(s56, 2056, 99) in
  let s58 = wr(s57, 2057, 117) in
  let s59 = wr(s58, 2058, 114) in
  let s60 = wr(s59, 2059, 101) in
  let s61 = wr(s60, 2060, 32) in
  let s62 = wr(s61, 2061, 61) in
  let s63 = wr(s62, 2062, 32) in
  let s64 = wr(s63, 2063, 102) in
  let s65 = wr(s64, 2064, 97) in
  let s66 = wr(s65, 2065, 108) in
  let s67 = wr(s66, 2066, 115) in
  let s68 = wr(s67, 2067, 101) in
  wr(s68, 2068, 10);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 69) in
  let er = rd(s2, 4000) in
  let ok = (er == 5) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 91) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 111) in
  let s24 = wr(s23, 2023, 108) in
  let s25 = wr(s24, 2024, 46) in
  let s26 = wr(s25, 2025, 99) in
  let s27 = wr(s26, 2026, 111) in
  let s28 = wr(s27, 2027, 99) in
  let s29 = wr(s28, 2028, 107) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 111) in
  let s32 = wr(s31, 2031, 97) in
  let s33 = wr(s32, 2032, 99) in
  let s34 = wr(s33, 2033, 104) in
  let s35 = wr(s34, 2034, 100) in
  let s36 = wr(s35, 2035, 98) in
  let s37 = wr(s36, 2036, 93) in
  wr(s37, 2037, 10);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 38) in
  let er = rd(s2, 4000) in
  let ok = (er == 5) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 116) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 117) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 10) in
  let s36 = wr(s35, 2035, 105) in
  let s37 = wr(s36, 2036, 110) in
  let s38 = wr(s37, 2037, 115) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 117) in
  let s42 = wr(s41, 2041, 114) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 61) in
  let s46 = wr(s45, 2045, 32) in
  let s47 = wr(s46, 2046, 102) in
  let s48 = wr(s47, 2047, 97) in
  let s49 = wr(s48, 2048, 108) in
  let s50 = wr(s49, 2049, 115) in
  let s51 = wr(s50, 2050, 101) in
  wr(s51, 2051, 10);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 52) in
  let er = rd(s2, 4000) in
  let ok = (er == 6) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 47) in
  let s29 = wr(s28, 2028, 97) in
  let s30 = wr(s29, 2029, 10) in
  let s31 = wr(s30, 2030, 115) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 114) in
  let s34 = wr(s33, 2033, 105) in
  let s35 = wr(s34, 2034, 99) in
  let s36 = wr(s35, 2035, 116) in
  let s37 = wr(s36, 2036, 32) in
  let s38 = wr(s37, 2037, 61) in
  let s39 = wr(s38, 2038, 32) in
  let s40 = wr(s39, 2039, 116) in
  let s41 = wr(s40, 2040, 114) in
  let s42 = wr(s41, 2041, 117) in
  let s43 = wr(s42, 2042, 101) in
  let s44 = wr(s43, 2043, 10) in
  let s45 = wr(s44, 2044, 115) in
  let s46 = wr(s45, 2045, 116) in
  let s47 = wr(s46, 2046, 111) in
  let s48 = wr(s47, 2047, 114) in
  let s49 = wr(s48, 2048, 101) in
  let s50 = wr(s49, 2049, 32) in
  let s51 = wr(s50, 2050, 61) in
  let s52 = wr(s51, 2051, 32) in
  let s53 = wr(s52, 2052, 47) in
  let s54 = wr(s53, 2053, 98) in
  wr(s54, 2054, 10);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 55) in
  let er = rd(s2, 4000) in
  let ok = (er == 6) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 117) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 107) in
  let s23 = wr(s22, 2022, 110) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 119) in
  let s26 = wr(s25, 2025, 110) in
  let s27 = wr(s26, 2026, 95) in
  let s28 = wr(s27, 2027, 107) in
  let s29 = wr(s28, 2028, 101) in
  let s30 = wr(s29, 2029, 121) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 61) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 49) in
  wr(s34, 2034, 10);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 35) in
  let er = rd(s2, 4000) in
  let ok = (er == 7) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 114) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 112) in
  let s23 = wr(s22, 2022, 108) in
  let s24 = wr(s23, 2023, 105) in
  let s25 = wr(s24, 2024, 99) in
  let s26 = wr(s25, 2025, 97) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 105) in
  let s29 = wr(s28, 2028, 111) in
  let s30 = wr(s29, 2029, 110) in
  let s31 = wr(s30, 2030, 95) in
  let s32 = wr(s31, 2031, 102) in
  let s33 = wr(s32, 2032, 97) in
  let s34 = wr(s33, 2033, 99) in
  let s35 = wr(s34, 2034, 116) in
  let s36 = wr(s35, 2035, 111) in
  let s37 = wr(s36, 2036, 114) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 61) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 51) in
  wr(s41, 2041, 10);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 42) in
  let er = rd(s2, 4000) in
  let ok = (er == 7) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 115) in
  let s21 = wr(s20, 2020, 116) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  wr(s26, 2026, 10);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 27) in
  let er = rd(s2, 4000) in
  let ok = (er == 8) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 99) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 114) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 95) in
  let s26 = wr(s25, 2025, 100) in
  let s27 = wr(s26, 2026, 105) in
  let s28 = wr(s27, 2027, 114) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 32) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 35) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 111) in
  let s37 = wr(s36, 2036, 110) in
  let s38 = wr(s37, 2037, 108) in
  let s39 = wr(s38, 2038, 121) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 99) in
  let s42 = wr(s41, 2041, 111) in
  let s43 = wr(s42, 2042, 109) in
  let s44 = wr(s43, 2043, 109) in
  let s45 = wr(s44, 2044, 101) in
  let s46 = wr(s45, 2045, 110) in
  let s47 = wr(s46, 2046, 116) in
  wr(s47, 2047, 10);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 48) in
  let er = rd(s2, 4000) in
  let ok = (er == 8) ? 1 : 0 in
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
  let s9 = wr(s8, 2008, 99) in
  let s10 = wr(s9, 2009, 107) in
  let s11 = wr(s10, 2010, 114) in
  let s12 = wr(s11, 2011, 111) in
  let s13 = wr(s12, 2012, 97) in
  let s14 = wr(s13, 2013, 99) in
  let s15 = wr(s14, 2014, 104) in
  let s16 = wr(s15, 2015, 100) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 93) in
  let s19 = wr(s18, 2018, 10) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 115) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 117) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 121) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 115) in
  wr(s33, 2033, 10);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 34) in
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
  let h1 = wr(t47, 0, 1129464898) in
  let h2 = wr(h1, 1, 1) in
  let h3 = wr(h2, 2, 48) in
  let h4 = wr(h3, 3, pc) in
  let h5 = wr(h4, 4, (pc == 48) ? 1 : 0) in
  let h6 = wr(h5, 5, 0) in
  let h7 = wr(h6, 6, 0) in
  wr(h7, 7, 0);
