fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_black(a:int, b:int, ln:int) -> int = (ln == 10 && a == 521848 && b == 573435) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 11 && a == 978631 && b == 742543) ? 1 :
  (ln == 14 && a == 717903 && b == 106119) ? 2 :
  (ln == 7 && a == 553230 && b == 80975) ? 4 :
  (ln == 7 && a == 362010 && b == 945723) ? 8 :
  (ln == 14 && a == 805524 && b == 473646) ? 16 :
  (ln == 13 && a == 700949 && b == 958512) ? 32 :
  (ln == 25 && a == 579529 && b == 577367) ? 64 :
  (ln == 25 && a == 854115 && b == 1249) ? 128 :
  (ln == 7 && a == 200125 && b == 821862) ? 256 :
  (ln == 16 && a == 720941 && b == 927699) ? 512 :
  (ln == 5 && a == 427494 && b == 494964) ? 1024 :
  (ln == 7 && a == 865366 && b == 438056) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 64 || bit == 128 || bit == 256 || bit == 1024 || bit == 2048) ? 1 : 0;
fn is_int_key(bit:int) -> int = (bit == 1) ? 1 : 0;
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
  wr(s18, 4025, 0);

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

fn fin_val_int(s:ints) -> ints =
  let dg = rd(s, 4018) in
  let bad = rd(s, 4025) in
  let iv = rd(s, 4019) in
  (bad != 0 || dg == 0) ? set_err(s, 10) :
  (iv < 1 || iv > 1000) ? set_err(s, 11) : s;

fn fin_kv(s:ints) -> ints =
  let kbit = rd(s, 4011) in
  let vlen = rd(s, 4014) in
  (vlen == 0) ? set_err(s, 8) :
  let s1 = (is_bool_key(kbit) == 1) ? fin_val_bool(s) : (is_int_key(kbit) == 1) ? fin_val_int(s) : s in
  let cnt = rd(s1, 4022) in
  wr(s1, 4022, cnt + 1);

fn fin_line(s:ints) -> ints =
  let ph = rd(s, 4001) in
  let s1 = (ph == 1 || ph == 3 || ph == 4) ? set_err(s, 3) : (ph == 5) ? fin_kv(s) : s in
  reset_line(s1);

fn on_sec_close(s:ints) -> ints =
  let a = rd(s, 4004) in
  let b = rd(s, 4005) in
  let ln = rd(s, 4006) in
  let seen = rd(s, 4003) in
  (is_sec_black(a, b, ln) == 0) ? set_err(s, 4) :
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
  let s1 = wr(s, 4012, seen | bit) in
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

fn on_val_ws(s:ints) -> ints =
  (rd(s, 4014) == 0) ? s : wr(s, 4015, 1);

fn fin_then_comment(s:ints) -> ints =
  let s1 = fin_kv(s) in
  wr(s1, 4001, 6);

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
  s;
fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 0) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 8, 0) in
  let s4 = wr(s3, 9, err) in
  let s5 = wr(s4, 10, kvc) in
  wr(s5, 11, ok);

fn load_t1(s:ints) -> ints =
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
  wr(s14, 2014, 10);
fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 15) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 12, 0) in
  let s4 = wr(s3, 13, err) in
  let s5 = wr(s4, 14, kvc) in
  wr(s5, 15, ok);

fn load_t2(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  wr(s16, 2016, 10);
fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 16, 0) in
  let s4 = wr(s3, 17, err) in
  let s5 = wr(s4, 18, kvc) in
  wr(s5, 19, ok);

fn load_t3(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 108) in
  let s15 = wr(s14, 2014, 105) in
  let s16 = wr(s15, 2015, 110) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 45) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 104) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 56) in
  let s29 = wr(s28, 2028, 56) in
  wr(s29, 2029, 10);
fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 20, 0) in
  let s4 = wr(s3, 21, err) in
  let s5 = wr(s4, 22, kvc) in
  wr(s5, 23, ok);

fn load_t4(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 13) in
  let s14 = wr(s13, 2013, 10) in
  let s15 = wr(s14, 2014, 108) in
  let s16 = wr(s15, 2015, 105) in
  let s17 = wr(s16, 2016, 110) in
  let s18 = wr(s17, 2017, 101) in
  let s19 = wr(s18, 2018, 45) in
  let s20 = wr(s19, 2019, 108) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 110) in
  let s23 = wr(s22, 2022, 103) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 104) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 49) in
  let s30 = wr(s29, 2029, 48) in
  let s31 = wr(s30, 2030, 48) in
  let s32 = wr(s31, 2031, 13) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 112) in
  let s35 = wr(s34, 2034, 114) in
  let s36 = wr(s35, 2035, 101) in
  let s37 = wr(s36, 2036, 118) in
  let s38 = wr(s37, 2037, 105) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 119) in
  let s41 = wr(s40, 2040, 32) in
  let s42 = wr(s41, 2041, 61) in
  let s43 = wr(s42, 2042, 32) in
  let s44 = wr(s43, 2043, 116) in
  let s45 = wr(s44, 2044, 114) in
  let s46 = wr(s45, 2045, 117) in
  let s47 = wr(s46, 2046, 101) in
  let s48 = wr(s47, 2047, 13) in
  wr(s48, 2048, 10);
fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 49) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 24, 0) in
  let s4 = wr(s3, 25, err) in
  let s5 = wr(s4, 26, kvc) in
  wr(s5, 27, ok);

fn load_t5(s:ints) -> ints =
  let s1 = wr(s, 2000, 32) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 32) in
  let s4 = wr(s3, 2003, 91) in
  let s5 = wr(s4, 2004, 116) in
  let s6 = wr(s5, 2005, 111) in
  let s7 = wr(s6, 2006, 111) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 46) in
  let s10 = wr(s9, 2009, 98) in
  let s11 = wr(s10, 2010, 108) in
  let s12 = wr(s11, 2011, 97) in
  let s13 = wr(s12, 2012, 99) in
  let s14 = wr(s13, 2013, 107) in
  let s15 = wr(s14, 2014, 93) in
  let s16 = wr(s15, 2015, 32) in
  let s17 = wr(s16, 2016, 32) in
  let s18 = wr(s17, 2017, 32) in
  let s19 = wr(s18, 2018, 35) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 104) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 97) in
  let s24 = wr(s23, 2023, 100) in
  let s25 = wr(s24, 2024, 101) in
  let s26 = wr(s25, 2025, 114) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 99) in
  let s29 = wr(s28, 2028, 111) in
  let s30 = wr(s29, 2029, 109) in
  let s31 = wr(s30, 2030, 109) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 110) in
  let s34 = wr(s33, 2033, 116) in
  let s35 = wr(s34, 2034, 10) in
  let s36 = wr(s35, 2035, 108) in
  let s37 = wr(s36, 2036, 105) in
  let s38 = wr(s37, 2037, 110) in
  let s39 = wr(s38, 2038, 101) in
  let s40 = wr(s39, 2039, 45) in
  let s41 = wr(s40, 2040, 108) in
  let s42 = wr(s41, 2041, 101) in
  let s43 = wr(s42, 2042, 110) in
  let s44 = wr(s43, 2043, 103) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 104) in
  let s47 = wr(s46, 2046, 61) in
  let s48 = wr(s47, 2047, 55) in
  let s49 = wr(s48, 2048, 57) in
  let s50 = wr(s49, 2049, 10) in
  let s51 = wr(s50, 2050, 99) in
  let s52 = wr(s51, 2051, 111) in
  let s53 = wr(s52, 2052, 108) in
  let s54 = wr(s53, 2053, 111) in
  let s55 = wr(s54, 2054, 114) in
  let s56 = wr(s55, 2055, 32) in
  let s57 = wr(s56, 2056, 61) in
  let s58 = wr(s57, 2057, 32) in
  let s59 = wr(s58, 2058, 102) in
  let s60 = wr(s59, 2059, 97) in
  let s61 = wr(s60, 2060, 108) in
  let s62 = wr(s61, 2061, 115) in
  let s63 = wr(s62, 2062, 101) in
  let s64 = wr(s63, 2063, 10) in
  let s65 = wr(s64, 2064, 118) in
  let s66 = wr(s65, 2065, 101) in
  let s67 = wr(s66, 2066, 114) in
  let s68 = wr(s67, 2067, 98) in
  let s69 = wr(s68, 2068, 111) in
  let s70 = wr(s69, 2069, 115) in
  let s71 = wr(s70, 2070, 101) in
  let s72 = wr(s71, 2071, 32) in
  let s73 = wr(s72, 2072, 61) in
  let s74 = wr(s73, 2073, 32) in
  let s75 = wr(s74, 2074, 116) in
  let s76 = wr(s75, 2075, 114) in
  let s77 = wr(s76, 2076, 117) in
  let s78 = wr(s77, 2077, 101) in
  wr(s78, 2078, 10);
fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 79) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 28, 0) in
  let s4 = wr(s3, 29, err) in
  let s5 = wr(s4, 30, kvc) in
  wr(s5, 31, ok);

fn load_t6(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 116) in
  let s15 = wr(s14, 2014, 97) in
  let s16 = wr(s15, 2015, 114) in
  let s17 = wr(s16, 2016, 103) in
  let s18 = wr(s17, 2017, 101) in
  let s19 = wr(s18, 2018, 116) in
  let s20 = wr(s19, 2019, 45) in
  let s21 = wr(s20, 2020, 118) in
  let s22 = wr(s21, 2021, 101) in
  let s23 = wr(s22, 2022, 114) in
  let s24 = wr(s23, 2023, 115) in
  let s25 = wr(s24, 2024, 105) in
  let s26 = wr(s25, 2025, 111) in
  let s27 = wr(s26, 2026, 110) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 91) in
  let s32 = wr(s31, 2031, 39) in
  let s33 = wr(s32, 2032, 112) in
  let s34 = wr(s33, 2033, 121) in
  let s35 = wr(s34, 2034, 51) in
  let s36 = wr(s35, 2035, 49) in
  let s37 = wr(s36, 2036, 49) in
  let s38 = wr(s37, 2037, 39) in
  let s39 = wr(s38, 2038, 44) in
  let s40 = wr(s39, 2039, 32) in
  let s41 = wr(s40, 2040, 39) in
  let s42 = wr(s41, 2041, 112) in
  let s43 = wr(s42, 2042, 121) in
  let s44 = wr(s43, 2043, 51) in
  let s45 = wr(s44, 2044, 49) in
  let s46 = wr(s45, 2045, 50) in
  let s47 = wr(s46, 2046, 39) in
  let s48 = wr(s47, 2047, 93) in
  let s49 = wr(s48, 2048, 10) in
  let s50 = wr(s49, 2049, 105) in
  let s51 = wr(s50, 2050, 110) in
  let s52 = wr(s51, 2051, 99) in
  let s53 = wr(s52, 2052, 108) in
  let s54 = wr(s53, 2053, 117) in
  let s55 = wr(s54, 2054, 100) in
  let s56 = wr(s55, 2055, 101) in
  let s57 = wr(s56, 2056, 32) in
  let s58 = wr(s57, 2057, 61) in
  let s59 = wr(s58, 2058, 32) in
  let s60 = wr(s59, 2059, 39) in
  let s61 = wr(s60, 2060, 92) in
  let s62 = wr(s61, 2061, 46) in
  let s63 = wr(s62, 2062, 112) in
  let s64 = wr(s63, 2063, 121) in
  let s65 = wr(s64, 2064, 105) in
  let s66 = wr(s65, 2065, 63) in
  let s67 = wr(s66, 2066, 36) in
  let s68 = wr(s67, 2067, 39) in
  wr(s68, 2068, 10);
fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 69) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 32, 0) in
  let s4 = wr(s3, 33, err) in
  let s5 = wr(s4, 34, kvc) in
  wr(s5, 35, ok);

fn load_t7(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 49) in
  let s16 = wr(s15, 2015, 50) in
  let s17 = wr(s16, 2016, 48) in
  let s18 = wr(s17, 2017, 10) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 120) in
  let s21 = wr(s20, 2020, 99) in
  let s22 = wr(s21, 2021, 108) in
  let s23 = wr(s22, 2022, 117) in
  let s24 = wr(s23, 2023, 100) in
  let s25 = wr(s24, 2024, 101) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 39) in
  let s30 = wr(s29, 2029, 39) in
  let s31 = wr(s30, 2030, 39) in
  let s32 = wr(s31, 2031, 47) in
  let s33 = wr(s32, 2032, 40) in
  let s34 = wr(s33, 2033, 92) in
  let s35 = wr(s34, 2034, 46) in
  let s36 = wr(s35, 2035, 103) in
  let s37 = wr(s36, 2036, 105) in
  let s38 = wr(s37, 2037, 116) in
  let s39 = wr(s38, 2038, 124) in
  let s40 = wr(s39, 2039, 98) in
  let s41 = wr(s40, 2040, 117) in
  let s42 = wr(s41, 2041, 105) in
  let s43 = wr(s42, 2042, 108) in
  let s44 = wr(s43, 2043, 100) in
  let s45 = wr(s44, 2044, 41) in
  let s46 = wr(s45, 2045, 47) in
  let s47 = wr(s46, 2046, 39) in
  let s48 = wr(s47, 2047, 39) in
  let s49 = wr(s48, 2048, 39) in
  let s50 = wr(s49, 2049, 10) in
  let s51 = wr(s50, 2050, 101) in
  let s52 = wr(s51, 2051, 120) in
  let s53 = wr(s52, 2052, 116) in
  let s54 = wr(s53, 2053, 101) in
  let s55 = wr(s54, 2054, 110) in
  let s56 = wr(s55, 2055, 100) in
  let s57 = wr(s56, 2056, 45) in
  let s58 = wr(s57, 2057, 101) in
  let s59 = wr(s58, 2058, 120) in
  let s60 = wr(s59, 2059, 99) in
  let s61 = wr(s60, 2060, 108) in
  let s62 = wr(s61, 2061, 117) in
  let s63 = wr(s62, 2062, 100) in
  let s64 = wr(s63, 2063, 101) in
  let s65 = wr(s64, 2064, 32) in
  let s66 = wr(s65, 2065, 61) in
  let s67 = wr(s66, 2066, 32) in
  let s68 = wr(s67, 2067, 34) in
  let s69 = wr(s68, 2068, 102) in
  let s70 = wr(s69, 2069, 111) in
  let s71 = wr(s70, 2070, 111) in
  let s72 = wr(s71, 2071, 34) in
  let s73 = wr(s72, 2072, 10) in
  let s74 = wr(s73, 2073, 102) in
  let s75 = wr(s74, 2074, 111) in
  let s76 = wr(s75, 2075, 114) in
  let s77 = wr(s76, 2076, 99) in
  let s78 = wr(s77, 2077, 101) in
  let s79 = wr(s78, 2078, 45) in
  let s80 = wr(s79, 2079, 101) in
  let s81 = wr(s80, 2080, 120) in
  let s82 = wr(s81, 2081, 99) in
  let s83 = wr(s82, 2082, 108) in
  let s84 = wr(s83, 2083, 117) in
  let s85 = wr(s84, 2084, 100) in
  let s86 = wr(s85, 2085, 101) in
  let s87 = wr(s86, 2086, 32) in
  let s88 = wr(s87, 2087, 61) in
  let s89 = wr(s88, 2088, 32) in
  let s90 = wr(s89, 2089, 34) in
  let s91 = wr(s90, 2090, 98) in
  let s92 = wr(s91, 2091, 97) in
  let s93 = wr(s92, 2092, 114) in
  let s94 = wr(s93, 2093, 34) in
  wr(s94, 2094, 10);
fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 95) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 36, 0) in
  let s4 = wr(s3, 37, err) in
  let s5 = wr(s4, 38, kvc) in
  wr(s5, 39, ok);

fn load_t8(s:ints) -> ints =
  let s1 = wr(s, 2000, 115) in
  let s2 = wr(s1, 2001, 107) in
  let s3 = wr(s2, 2002, 105) in
  let s4 = wr(s3, 2003, 112) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 115) in
  let s7 = wr(s6, 2006, 116) in
  let s8 = wr(s7, 2007, 114) in
  let s9 = wr(s8, 2008, 105) in
  let s10 = wr(s9, 2009, 110) in
  let s11 = wr(s10, 2010, 103) in
  let s12 = wr(s11, 2011, 45) in
  let s13 = wr(s12, 2012, 110) in
  let s14 = wr(s13, 2013, 111) in
  let s15 = wr(s14, 2014, 114) in
  let s16 = wr(s15, 2015, 109) in
  let s17 = wr(s16, 2016, 97) in
  let s18 = wr(s17, 2017, 108) in
  let s19 = wr(s18, 2018, 105) in
  let s20 = wr(s19, 2019, 122) in
  let s21 = wr(s20, 2020, 97) in
  let s22 = wr(s21, 2021, 116) in
  let s23 = wr(s22, 2022, 105) in
  let s24 = wr(s23, 2023, 111) in
  let s25 = wr(s24, 2024, 110) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 61) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 116) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 117) in
  let s32 = wr(s31, 2031, 101) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 115) in
  let s35 = wr(s34, 2034, 107) in
  let s36 = wr(s35, 2035, 105) in
  let s37 = wr(s36, 2036, 112) in
  let s38 = wr(s37, 2037, 45) in
  let s39 = wr(s38, 2038, 109) in
  let s40 = wr(s39, 2039, 97) in
  let s41 = wr(s40, 2040, 103) in
  let s42 = wr(s41, 2041, 105) in
  let s43 = wr(s42, 2042, 99) in
  let s44 = wr(s43, 2043, 45) in
  let s45 = wr(s44, 2044, 116) in
  let s46 = wr(s45, 2045, 114) in
  let s47 = wr(s46, 2046, 97) in
  let s48 = wr(s47, 2047, 105) in
  let s49 = wr(s48, 2048, 108) in
  let s50 = wr(s49, 2049, 105) in
  let s51 = wr(s50, 2050, 110) in
  let s52 = wr(s51, 2051, 103) in
  let s53 = wr(s52, 2052, 45) in
  let s54 = wr(s53, 2053, 99) in
  let s55 = wr(s54, 2054, 111) in
  let s56 = wr(s55, 2055, 109) in
  let s57 = wr(s56, 2056, 109) in
  let s58 = wr(s57, 2057, 97) in
  let s59 = wr(s58, 2058, 32) in
  let s60 = wr(s59, 2059, 61) in
  let s61 = wr(s60, 2060, 32) in
  let s62 = wr(s61, 2061, 102) in
  let s63 = wr(s62, 2062, 97) in
  let s64 = wr(s63, 2063, 108) in
  let s65 = wr(s64, 2064, 115) in
  let s66 = wr(s65, 2065, 101) in
  let s67 = wr(s66, 2066, 10) in
  let s68 = wr(s67, 2067, 112) in
  let s69 = wr(s68, 2068, 114) in
  let s70 = wr(s69, 2069, 101) in
  let s71 = wr(s70, 2070, 118) in
  let s72 = wr(s71, 2071, 105) in
  let s73 = wr(s72, 2072, 101) in
  let s74 = wr(s73, 2073, 119) in
  let s75 = wr(s74, 2074, 32) in
  let s76 = wr(s75, 2075, 61) in
  let s77 = wr(s76, 2076, 32) in
  let s78 = wr(s77, 2077, 102) in
  let s79 = wr(s78, 2078, 97) in
  let s80 = wr(s79, 2079, 108) in
  let s81 = wr(s80, 2080, 115) in
  let s82 = wr(s81, 2081, 101) in
  let s83 = wr(s82, 2082, 10) in
  let s84 = wr(s83, 2083, 114) in
  let s85 = wr(s84, 2084, 101) in
  let s86 = wr(s85, 2085, 113) in
  let s87 = wr(s86, 2086, 117) in
  let s88 = wr(s87, 2087, 105) in
  let s89 = wr(s88, 2088, 114) in
  let s90 = wr(s89, 2089, 101) in
  let s91 = wr(s90, 2090, 100) in
  let s92 = wr(s91, 2091, 45) in
  let s93 = wr(s92, 2092, 118) in
  let s94 = wr(s93, 2093, 101) in
  let s95 = wr(s94, 2094, 114) in
  let s96 = wr(s95, 2095, 115) in
  let s97 = wr(s96, 2096, 105) in
  let s98 = wr(s97, 2097, 111) in
  let s99 = wr(s98, 2098, 110) in
  let s100 = wr(s99, 2099, 32) in
  let s101 = wr(s100, 2100, 61) in
  let s102 = wr(s101, 2101, 32) in
  let s103 = wr(s102, 2102, 34) in
  let s104 = wr(s103, 2103, 50) in
  let s105 = wr(s104, 2104, 52) in
  let s106 = wr(s105, 2105, 46) in
  let s107 = wr(s106, 2106, 52) in
  let s108 = wr(s107, 2107, 46) in
  let s109 = wr(s108, 2108, 50) in
  let s110 = wr(s109, 2109, 34) in
  let s111 = wr(s110, 2110, 10) in
  let s112 = wr(s111, 2111, 99) in
  let s113 = wr(s112, 2112, 111) in
  let s114 = wr(s113, 2113, 108) in
  let s115 = wr(s114, 2114, 111) in
  let s116 = wr(s115, 2115, 114) in
  let s117 = wr(s116, 2116, 32) in
  let s118 = wr(s117, 2117, 61) in
  let s119 = wr(s118, 2118, 32) in
  let s120 = wr(s119, 2119, 116) in
  let s121 = wr(s120, 2120, 114) in
  let s122 = wr(s121, 2121, 117) in
  let s123 = wr(s122, 2122, 101) in
  let s124 = wr(s123, 2123, 10) in
  let s125 = wr(s124, 2124, 118) in
  let s126 = wr(s125, 2125, 101) in
  let s127 = wr(s126, 2126, 114) in
  let s128 = wr(s127, 2127, 98) in
  let s129 = wr(s128, 2128, 111) in
  let s130 = wr(s129, 2129, 115) in
  let s131 = wr(s130, 2130, 101) in
  let s132 = wr(s131, 2131, 32) in
  let s133 = wr(s132, 2132, 61) in
  let s134 = wr(s133, 2133, 32) in
  let s135 = wr(s134, 2134, 102) in
  let s136 = wr(s135, 2135, 97) in
  let s137 = wr(s136, 2136, 108) in
  let s138 = wr(s137, 2137, 115) in
  let s139 = wr(s138, 2138, 101) in
  wr(s139, 2139, 10);
fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 140) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 40, 0) in
  let s4 = wr(s3, 41, err) in
  let s5 = wr(s4, 42, kvc) in
  wr(s5, 43, ok);

fn load_t9(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 108) in
  let s15 = wr(s14, 2014, 105) in
  let s16 = wr(s15, 2015, 110) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 45) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 104) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 49) in
  wr(s28, 2028, 10);
fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 44, 0) in
  let s4 = wr(s3, 45, err) in
  let s5 = wr(s4, 46, kvc) in
  wr(s5, 47, ok);

fn load_t10(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 108) in
  let s15 = wr(s14, 2014, 105) in
  let s16 = wr(s15, 2015, 110) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 45) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 104) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 49) in
  let s29 = wr(s28, 2028, 48) in
  let s30 = wr(s29, 2029, 48) in
  let s31 = wr(s30, 2030, 48) in
  wr(s31, 2031, 10);
fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 48, 0) in
  let s4 = wr(s3, 49, err) in
  let s5 = wr(s4, 50, kvc) in
  wr(s5, 51, ok);

fn load_t11(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 32) in
  let s18 = wr(s17, 2017, 35) in
  let s19 = wr(s18, 2018, 32) in
  let s20 = wr(s19, 2019, 105) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 108) in
  let s23 = wr(s22, 2022, 105) in
  let s24 = wr(s23, 2023, 110) in
  let s25 = wr(s24, 2024, 101) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 99) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 109) in
  let s30 = wr(s29, 2029, 109) in
  let s31 = wr(s30, 2030, 101) in
  let s32 = wr(s31, 2031, 110) in
  let s33 = wr(s32, 2032, 116) in
  wr(s33, 2033, 10);
fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 52, 0) in
  let s4 = wr(s3, 53, err) in
  let s5 = wr(s4, 54, kvc) in
  wr(s5, 55, ok);

fn load_t12(s:ints) -> ints =
  let s1 = wr(s, 2000, 32) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 9) in
  let s4 = wr(s3, 2003, 32) in
  let s5 = wr(s4, 2004, 32) in
  let s6 = wr(s5, 2005, 10) in
  let s7 = wr(s6, 2006, 35) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 108) in
  let s10 = wr(s9, 2009, 105) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 101) in
  let s13 = wr(s12, 2012, 32) in
  let s14 = wr(s13, 2013, 50) in
  let s15 = wr(s14, 2014, 10) in
  let s16 = wr(s15, 2015, 10) in
  let s17 = wr(s16, 2016, 108) in
  let s18 = wr(s17, 2017, 105) in
  let s19 = wr(s18, 2018, 110) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 45) in
  let s22 = wr(s21, 2021, 108) in
  let s23 = wr(s22, 2022, 101) in
  let s24 = wr(s23, 2023, 110) in
  let s25 = wr(s24, 2024, 103) in
  let s26 = wr(s25, 2025, 116) in
  let s27 = wr(s26, 2026, 104) in
  let s28 = wr(s27, 2027, 32) in
  let s29 = wr(s28, 2028, 61) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 56) in
  let s32 = wr(s31, 2031, 56) in
  let s33 = wr(s32, 2032, 10) in
  let s34 = wr(s33, 2033, 32) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 32) in
  wr(s36, 2036, 10);
fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 37) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 56, 0) in
  let s4 = wr(s3, 57, err) in
  let s5 = wr(s4, 58, kvc) in
  wr(s5, 59, ok);

fn load_t13(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 114) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 113) in
  let s17 = wr(s16, 2016, 117) in
  let s18 = wr(s17, 2017, 105) in
  let s19 = wr(s18, 2018, 114) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 100) in
  let s22 = wr(s21, 2021, 45) in
  let s23 = wr(s22, 2022, 118) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 115) in
  let s27 = wr(s26, 2026, 105) in
  let s28 = wr(s27, 2027, 111) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 32) in
  let s31 = wr(s30, 2030, 61) in
  let s32 = wr(s31, 2031, 32) in
  let s33 = wr(s32, 2032, 34) in
  let s34 = wr(s33, 2033, 50) in
  let s35 = wr(s34, 2034, 52) in
  let s36 = wr(s35, 2035, 46) in
  let s37 = wr(s36, 2036, 49) in
  let s38 = wr(s37, 2037, 48) in
  let s39 = wr(s38, 2038, 46) in
  let s40 = wr(s39, 2039, 48) in
  let s41 = wr(s40, 2040, 34) in
  let s42 = wr(s41, 2041, 10) in
  let s43 = wr(s42, 2042, 35) in
  let s44 = wr(s43, 2043, 32) in
  let s45 = wr(s44, 2044, 107) in
  let s46 = wr(s45, 2045, 101) in
  let s47 = wr(s46, 2046, 101) in
  let s48 = wr(s47, 2047, 112) in
  let s49 = wr(s48, 2048, 32) in
  let s50 = wr(s49, 2049, 104) in
  let s51 = wr(s50, 2050, 97) in
  let s52 = wr(s51, 2051, 115) in
  let s53 = wr(s52, 2052, 104) in
  let s54 = wr(s53, 2053, 32) in
  let s55 = wr(s54, 2054, 35) in
  let s56 = wr(s55, 2055, 32) in
  let s57 = wr(s56, 2056, 105) in
  let s58 = wr(s57, 2057, 110) in
  let s59 = wr(s58, 2058, 32) in
  let s60 = wr(s59, 2059, 99) in
  let s61 = wr(s60, 2060, 111) in
  let s62 = wr(s61, 2061, 109) in
  let s63 = wr(s62, 2062, 109) in
  let s64 = wr(s63, 2063, 101) in
  let s65 = wr(s64, 2064, 110) in
  let s66 = wr(s65, 2065, 116) in
  let s67 = wr(s66, 2066, 10) in
  let s68 = wr(s67, 2067, 99) in
  let s69 = wr(s68, 2068, 111) in
  let s70 = wr(s69, 2069, 108) in
  let s71 = wr(s70, 2070, 111) in
  let s72 = wr(s71, 2071, 114) in
  let s73 = wr(s72, 2072, 32) in
  let s74 = wr(s73, 2073, 61) in
  let s75 = wr(s74, 2074, 32) in
  let s76 = wr(s75, 2075, 116) in
  let s77 = wr(s76, 2076, 114) in
  let s78 = wr(s77, 2077, 117) in
  wr(s78, 2078, 101);
fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 79) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 60, 0) in
  let s4 = wr(s3, 61, err) in
  let s5 = wr(s4, 62, kvc) in
  wr(s5, 63, ok);

fn load_t14(s:ints) -> ints =
  let s1 = wr(s, 2000, 116) in
  let s2 = wr(s1, 2001, 97) in
  let s3 = wr(s2, 2002, 114) in
  let s4 = wr(s3, 2003, 103) in
  let s5 = wr(s4, 2004, 101) in
  let s6 = wr(s5, 2005, 116) in
  let s7 = wr(s6, 2006, 45) in
  let s8 = wr(s7, 2007, 118) in
  let s9 = wr(s8, 2008, 101) in
  let s10 = wr(s9, 2009, 114) in
  let s11 = wr(s10, 2010, 115) in
  let s12 = wr(s11, 2011, 105) in
  let s13 = wr(s12, 2012, 111) in
  let s14 = wr(s13, 2013, 110) in
  let s15 = wr(s14, 2014, 32) in
  let s16 = wr(s15, 2015, 61) in
  let s17 = wr(s16, 2016, 32) in
  let s18 = wr(s17, 2017, 91) in
  let s19 = wr(s18, 2018, 34) in
  let s20 = wr(s19, 2019, 112) in
  let s21 = wr(s20, 2020, 121) in
  let s22 = wr(s21, 2021, 51) in
  let s23 = wr(s22, 2022, 49) in
  let s24 = wr(s23, 2023, 48) in
  let s25 = wr(s24, 2024, 34) in
  let s26 = wr(s25, 2025, 93) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 35) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 97) in
  let s31 = wr(s30, 2030, 114) in
  let s32 = wr(s31, 2031, 114) in
  let s33 = wr(s32, 2032, 32) in
  let s34 = wr(s33, 2033, 99) in
  let s35 = wr(s34, 2034, 111) in
  let s36 = wr(s35, 2035, 109) in
  let s37 = wr(s36, 2036, 109) in
  let s38 = wr(s37, 2037, 101) in
  let s39 = wr(s38, 2038, 110) in
  let s40 = wr(s39, 2039, 116) in
  wr(s40, 2040, 10);
fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 41) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 64, 0) in
  let s4 = wr(s3, 65, err) in
  let s5 = wr(s4, 66, kvc) in
  wr(s5, 67, ok);

fn load_t15(s:ints) -> ints =
  let s1 = wr(s, 2000, 105) in
  let s2 = wr(s1, 2001, 110) in
  let s3 = wr(s2, 2002, 99) in
  let s4 = wr(s3, 2003, 108) in
  let s5 = wr(s4, 2004, 117) in
  let s6 = wr(s5, 2005, 100) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 61) in
  let s10 = wr(s9, 2009, 32) in
  let s11 = wr(s10, 2010, 34) in
  let s12 = wr(s11, 2011, 102) in
  let s13 = wr(s12, 2012, 111) in
  let s14 = wr(s13, 2013, 111) in
  let s15 = wr(s14, 2014, 35) in
  let s16 = wr(s15, 2015, 98) in
  let s17 = wr(s16, 2016, 97) in
  let s18 = wr(s17, 2017, 114) in
  let s19 = wr(s18, 2018, 34) in
  wr(s19, 2019, 10);
fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 20) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 0) ? 1 : 0 in
  let s3 = wr(s2, 68, 0) in
  let s4 = wr(s3, 69, err) in
  let s5 = wr(s4, 70, kvc) in
  wr(s5, 71, ok);

fn load_t16(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 0) in
  wr(s17, 2017, 10);
fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 72, 1) in
  let s4 = wr(s3, 73, err) in
  let s5 = wr(s4, 74, kvc) in
  wr(s5, 75, ok);

fn load_t17(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 7) in
  wr(s17, 2017, 10);
fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 76, 1) in
  let s4 = wr(s3, 77, err) in
  let s5 = wr(s4, 78, kvc) in
  wr(s5, 79, ok);

fn load_t18(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 31) in
  wr(s17, 2017, 10);
fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 80, 1) in
  let s4 = wr(s3, 81, err) in
  let s5 = wr(s4, 82, kvc) in
  wr(s5, 83, ok);

fn load_t19(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 127) in
  wr(s17, 2017, 10);
fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 84, 1) in
  let s4 = wr(s3, 85, err) in
  let s5 = wr(s4, 86, kvc) in
  wr(s5, 87, ok);

fn load_t20(s:ints) -> ints =
  let s1 = wr(s, 2000, 1) in
  let s2 = wr(s1, 2001, 91) in
  let s3 = wr(s2, 2002, 116) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 111) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 46) in
  let s8 = wr(s7, 2007, 98) in
  let s9 = wr(s8, 2008, 108) in
  let s10 = wr(s9, 2009, 97) in
  let s11 = wr(s10, 2010, 99) in
  let s12 = wr(s11, 2011, 107) in
  let s13 = wr(s12, 2012, 93) in
  wr(s13, 2013, 10);
fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 14) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 1) ? 1 : 0 in
  let s3 = wr(s2, 88, 1) in
  let s4 = wr(s3, 89, err) in
  let s5 = wr(s4, 90, kvc) in
  wr(s5, 91, ok);

fn load_t21(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  wr(s16, 2016, 13);
fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 92, 2) in
  let s4 = wr(s3, 93, err) in
  let s5 = wr(s4, 94, kvc) in
  wr(s5, 95, ok);

fn load_t22(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 13) in
  let s14 = wr(s13, 2013, 108) in
  let s15 = wr(s14, 2014, 105) in
  let s16 = wr(s15, 2015, 110) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 45) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 104) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 56) in
  let s29 = wr(s28, 2028, 56) in
  wr(s29, 2029, 10);
fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 96, 2) in
  let s4 = wr(s3, 97, err) in
  let s5 = wr(s4, 98, kvc) in
  wr(s5, 99, ok);

fn load_t23(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 13) in
  let s18 = wr(s17, 2017, 32) in
  wr(s18, 2018, 10);
fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 2) ? 1 : 0 in
  let s3 = wr(s2, 100, 2) in
  let s4 = wr(s3, 101, err) in
  let s5 = wr(s4, 102, kvc) in
  wr(s5, 103, ok);

fn load_t24(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 114) in
  let s8 = wr(s7, 2007, 117) in
  let s9 = wr(s8, 2008, 102) in
  let s10 = wr(s9, 2009, 102) in
  let s11 = wr(s10, 2010, 93) in
  let s12 = wr(s11, 2011, 10) in
  let s13 = wr(s12, 2012, 108) in
  let s14 = wr(s13, 2013, 105) in
  let s15 = wr(s14, 2014, 110) in
  let s16 = wr(s15, 2015, 101) in
  let s17 = wr(s16, 2016, 45) in
  let s18 = wr(s17, 2017, 108) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 110) in
  let s21 = wr(s20, 2020, 103) in
  let s22 = wr(s21, 2021, 116) in
  let s23 = wr(s22, 2022, 104) in
  let s24 = wr(s23, 2023, 32) in
  let s25 = wr(s24, 2024, 61) in
  let s26 = wr(s25, 2025, 32) in
  let s27 = wr(s26, 2026, 56) in
  let s28 = wr(s27, 2027, 56) in
  wr(s28, 2028, 10);
fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 104, 4) in
  let s4 = wr(s3, 105, err) in
  let s5 = wr(s4, 106, kvc) in
  wr(s5, 107, ok);

fn load_t25(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 98) in
  let s3 = wr(s2, 2002, 108) in
  let s4 = wr(s3, 2003, 97) in
  let s5 = wr(s4, 2004, 99) in
  let s6 = wr(s5, 2005, 107) in
  let s7 = wr(s6, 2006, 93) in
  let s8 = wr(s7, 2007, 10) in
  let s9 = wr(s8, 2008, 108) in
  let s10 = wr(s9, 2009, 105) in
  let s11 = wr(s10, 2010, 110) in
  let s12 = wr(s11, 2011, 101) in
  let s13 = wr(s12, 2012, 45) in
  let s14 = wr(s13, 2013, 108) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 110) in
  let s17 = wr(s16, 2016, 103) in
  let s18 = wr(s17, 2017, 116) in
  let s19 = wr(s18, 2018, 104) in
  let s20 = wr(s19, 2019, 32) in
  let s21 = wr(s20, 2020, 61) in
  let s22 = wr(s21, 2021, 32) in
  let s23 = wr(s22, 2022, 56) in
  let s24 = wr(s23, 2023, 56) in
  wr(s24, 2024, 10);
fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 25) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 108, 4) in
  let s4 = wr(s3, 109, err) in
  let s5 = wr(s4, 110, kvc) in
  wr(s5, 111, ok);

fn load_t26(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 93) in
  wr(s2, 2002, 10);
fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 3) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 112, 4) in
  let s4 = wr(s3, 113, err) in
  let s5 = wr(s4, 114, kvc) in
  wr(s5, 115, ok);

fn load_t27(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  wr(s11, 2011, 10);
fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 12) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 116, 3) in
  let s4 = wr(s3, 117, err) in
  let s5 = wr(s4, 118, kvc) in
  wr(s5, 119, ok);

fn load_t28(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 32) in
  let s14 = wr(s13, 2013, 101) in
  let s15 = wr(s14, 2014, 120) in
  let s16 = wr(s15, 2015, 116) in
  let s17 = wr(s16, 2016, 114) in
  let s18 = wr(s17, 2017, 97) in
  wr(s18, 2018, 10);
fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 120, 3) in
  let s4 = wr(s3, 121, err) in
  let s5 = wr(s4, 122, kvc) in
  wr(s5, 123, ok);

fn load_t29(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 91) in
  let s15 = wr(s14, 2014, 116) in
  let s16 = wr(s15, 2015, 111) in
  let s17 = wr(s16, 2016, 111) in
  let s18 = wr(s17, 2017, 108) in
  let s19 = wr(s18, 2018, 46) in
  let s20 = wr(s19, 2019, 98) in
  let s21 = wr(s20, 2020, 108) in
  let s22 = wr(s21, 2021, 97) in
  let s23 = wr(s22, 2022, 99) in
  let s24 = wr(s23, 2023, 107) in
  let s25 = wr(s24, 2024, 93) in
  wr(s25, 2025, 10);
fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 26) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 5) ? 1 : 0 in
  let s3 = wr(s2, 124, 5) in
  let s4 = wr(s3, 125, err) in
  let s5 = wr(s4, 126, kvc) in
  wr(s5, 127, ok);

fn load_t30(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 108) in
  let s15 = wr(s14, 2014, 105) in
  let s16 = wr(s15, 2015, 110) in
  let s17 = wr(s16, 2016, 101) in
  let s18 = wr(s17, 2017, 45) in
  let s19 = wr(s18, 2018, 108) in
  let s20 = wr(s19, 2019, 101) in
  let s21 = wr(s20, 2020, 110) in
  let s22 = wr(s21, 2021, 103) in
  let s23 = wr(s22, 2022, 116) in
  let s24 = wr(s23, 2023, 104) in
  let s25 = wr(s24, 2024, 32) in
  let s26 = wr(s25, 2025, 61) in
  let s27 = wr(s26, 2026, 32) in
  let s28 = wr(s27, 2027, 56) in
  let s29 = wr(s28, 2028, 56) in
  let s30 = wr(s29, 2029, 10) in
  let s31 = wr(s30, 2030, 91) in
  let s32 = wr(s31, 2031, 116) in
  let s33 = wr(s32, 2032, 111) in
  let s34 = wr(s33, 2033, 111) in
  let s35 = wr(s34, 2034, 108) in
  let s36 = wr(s35, 2035, 46) in
  let s37 = wr(s36, 2036, 98) in
  let s38 = wr(s37, 2037, 108) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 99) in
  let s41 = wr(s40, 2040, 107) in
  let s42 = wr(s41, 2041, 93) in
  wr(s42, 2042, 10);
fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 43) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 5) ? 1 : 0 in
  let s3 = wr(s2, 128, 5) in
  let s4 = wr(s3, 129, err) in
  let s5 = wr(s4, 130, kvc) in
  wr(s5, 131, ok);

fn load_t31(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 32) in
  let s14 = wr(s13, 2013, 35) in
  let s15 = wr(s14, 2014, 32) in
  let s16 = wr(s15, 2015, 111) in
  let s17 = wr(s16, 2016, 107) in
  let s18 = wr(s17, 2017, 10) in
  let s19 = wr(s18, 2018, 91) in
  let s20 = wr(s19, 2019, 116) in
  let s21 = wr(s20, 2020, 111) in
  let s22 = wr(s21, 2021, 111) in
  let s23 = wr(s22, 2022, 108) in
  let s24 = wr(s23, 2023, 46) in
  let s25 = wr(s24, 2024, 111) in
  let s26 = wr(s25, 2025, 116) in
  let s27 = wr(s26, 2026, 104) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 114) in
  let s30 = wr(s29, 2029, 93) in
  wr(s30, 2030, 10);
fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 4) ? 1 : 0 in
  let s3 = wr(s2, 132, 4) in
  let s4 = wr(s3, 133, err) in
  let s5 = wr(s4, 134, kvc) in
  wr(s5, 135, ok);

fn load_t32(s:ints) -> ints =
  let s1 = wr(s, 2000, 117) in
  let s2 = wr(s1, 2001, 110) in
  let s3 = wr(s2, 2002, 107) in
  let s4 = wr(s3, 2003, 110) in
  let s5 = wr(s4, 2004, 111) in
  let s6 = wr(s5, 2005, 119) in
  let s7 = wr(s6, 2006, 110) in
  let s8 = wr(s7, 2007, 45) in
  let s9 = wr(s8, 2008, 107) in
  let s10 = wr(s9, 2009, 101) in
  let s11 = wr(s10, 2010, 121) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 116) in
  let s16 = wr(s15, 2015, 114) in
  let s17 = wr(s16, 2016, 117) in
  let s18 = wr(s17, 2017, 101) in
  wr(s18, 2018, 10);
fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 136, 7) in
  let s4 = wr(s3, 137, err) in
  let s5 = wr(s4, 138, kvc) in
  wr(s5, 139, ok);

fn load_t33(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 95) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  wr(s16, 2016, 10);
fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 140, 7) in
  let s4 = wr(s3, 141, err) in
  let s5 = wr(s4, 142, kvc) in
  wr(s5, 143, ok);

fn load_t34(s:ints) -> ints =
  let s1 = wr(s, 2000, 61) in
  let s2 = wr(s1, 2001, 32) in
  let s3 = wr(s2, 2002, 56) in
  let s4 = wr(s3, 2003, 56) in
  wr(s4, 2004, 10);
fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 5) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 144, 3) in
  let s4 = wr(s3, 145, err) in
  let s5 = wr(s4, 146, kvc) in
  wr(s5, 147, ok);

fn load_t35(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  wr(s11, 2011, 10);
fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 12) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 3) ? 1 : 0 in
  let s3 = wr(s2, 148, 3) in
  let s4 = wr(s3, 149, err) in
  let s5 = wr(s4, 150, kvc) in
  wr(s5, 151, ok);

fn load_t36(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 108) in
  let s19 = wr(s18, 2018, 105) in
  let s20 = wr(s19, 2019, 110) in
  let s21 = wr(s20, 2020, 101) in
  let s22 = wr(s21, 2021, 45) in
  let s23 = wr(s22, 2022, 108) in
  let s24 = wr(s23, 2023, 101) in
  let s25 = wr(s24, 2024, 110) in
  let s26 = wr(s25, 2025, 103) in
  let s27 = wr(s26, 2026, 116) in
  let s28 = wr(s27, 2027, 104) in
  let s29 = wr(s28, 2028, 32) in
  let s30 = wr(s29, 2029, 61) in
  let s31 = wr(s30, 2030, 32) in
  let s32 = wr(s31, 2031, 49) in
  let s33 = wr(s32, 2032, 48) in
  let s34 = wr(s33, 2033, 48) in
  wr(s34, 2034, 10);
fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 152, 6) in
  let s4 = wr(s3, 153, err) in
  let s5 = wr(s4, 154, kvc) in
  wr(s5, 155, ok);

fn load_t37(s:ints) -> ints =
  let s1 = wr(s, 2000, 91) in
  let s2 = wr(s1, 2001, 116) in
  let s3 = wr(s2, 2002, 111) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 108) in
  let s6 = wr(s5, 2005, 46) in
  let s7 = wr(s6, 2006, 98) in
  let s8 = wr(s7, 2007, 108) in
  let s9 = wr(s8, 2008, 97) in
  let s10 = wr(s9, 2009, 99) in
  let s11 = wr(s10, 2010, 107) in
  let s12 = wr(s11, 2011, 93) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 112) in
  let s15 = wr(s14, 2014, 114) in
  let s16 = wr(s15, 2015, 101) in
  let s17 = wr(s16, 2016, 118) in
  let s18 = wr(s17, 2017, 105) in
  let s19 = wr(s18, 2018, 101) in
  let s20 = wr(s19, 2019, 119) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 116) in
  let s25 = wr(s24, 2024, 114) in
  let s26 = wr(s25, 2025, 117) in
  let s27 = wr(s26, 2026, 101) in
  let s28 = wr(s27, 2027, 10) in
  let s29 = wr(s28, 2028, 112) in
  let s30 = wr(s29, 2029, 114) in
  let s31 = wr(s30, 2030, 101) in
  let s32 = wr(s31, 2031, 118) in
  let s33 = wr(s32, 2032, 105) in
  let s34 = wr(s33, 2033, 101) in
  let s35 = wr(s34, 2034, 119) in
  let s36 = wr(s35, 2035, 32) in
  let s37 = wr(s36, 2036, 61) in
  let s38 = wr(s37, 2037, 32) in
  let s39 = wr(s38, 2038, 102) in
  let s40 = wr(s39, 2039, 97) in
  let s41 = wr(s40, 2040, 108) in
  let s42 = wr(s41, 2041, 115) in
  let s43 = wr(s42, 2042, 101) in
  wr(s43, 2043, 10);
fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 44) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 156, 6) in
  let s4 = wr(s3, 157, err) in
  let s5 = wr(s4, 158, kvc) in
  wr(s5, 159, ok);

fn load_t38(s:ints) -> ints =
  let s1 = wr(s, 2000, 99) in
  let s2 = wr(s1, 2001, 111) in
  let s3 = wr(s2, 2002, 108) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 114) in
  let s6 = wr(s5, 2005, 32) in
  let s7 = wr(s6, 2006, 61) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 116) in
  let s10 = wr(s9, 2009, 114) in
  let s11 = wr(s10, 2010, 117) in
  let s12 = wr(s11, 2011, 101) in
  let s13 = wr(s12, 2012, 10) in
  let s14 = wr(s13, 2013, 118) in
  let s15 = wr(s14, 2014, 101) in
  let s16 = wr(s15, 2015, 114) in
  let s17 = wr(s16, 2016, 98) in
  let s18 = wr(s17, 2017, 111) in
  let s19 = wr(s18, 2018, 115) in
  let s20 = wr(s19, 2019, 101) in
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
  let s32 = wr(s31, 2031, 108) in
  let s33 = wr(s32, 2032, 111) in
  let s34 = wr(s33, 2033, 114) in
  let s35 = wr(s34, 2034, 32) in
  let s36 = wr(s35, 2035, 61) in
  let s37 = wr(s36, 2036, 32) in
  let s38 = wr(s37, 2037, 102) in
  let s39 = wr(s38, 2038, 97) in
  let s40 = wr(s39, 2039, 108) in
  let s41 = wr(s40, 2040, 115) in
  let s42 = wr(s41, 2041, 101) in
  wr(s42, 2042, 10);
fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 43) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 6) ? 1 : 0 in
  let s3 = wr(s2, 160, 6) in
  let s4 = wr(s3, 161, err) in
  let s5 = wr(s4, 162, kvc) in
  wr(s5, 163, ok);

fn load_t39(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 56) in
  let s16 = wr(s15, 2015, 56) in
  let s17 = wr(s16, 2016, 10) in
  let s18 = wr(s17, 2017, 98) in
  let s19 = wr(s18, 2018, 97) in
  let s20 = wr(s19, 2019, 100) in
  let s21 = wr(s20, 2020, 32) in
  let s22 = wr(s21, 2021, 61) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 49) in
  wr(s24, 2024, 10);
fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 25) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 7) ? 1 : 0 in
  let s3 = wr(s2, 164, 7) in
  let s4 = wr(s3, 165, err) in
  let s5 = wr(s4, 166, kvc) in
  wr(s5, 167, ok);

fn load_t40(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  wr(s13, 2013, 10);
fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 14) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 8) ? 1 : 0 in
  let s3 = wr(s2, 168, 8) in
  let s4 = wr(s3, 169, err) in
  let s5 = wr(s4, 170, kvc) in
  wr(s5, 171, ok);

fn load_t41(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 32) in
  let s16 = wr(s15, 2015, 32) in
  let s17 = wr(s16, 2016, 35) in
  let s18 = wr(s17, 2017, 32) in
  let s19 = wr(s18, 2018, 111) in
  let s20 = wr(s19, 2019, 110) in
  let s21 = wr(s20, 2020, 108) in
  let s22 = wr(s21, 2021, 121) in
  let s23 = wr(s22, 2022, 32) in
  let s24 = wr(s23, 2023, 99) in
  let s25 = wr(s24, 2024, 111) in
  let s26 = wr(s25, 2025, 109) in
  let s27 = wr(s26, 2026, 109) in
  let s28 = wr(s27, 2027, 101) in
  let s29 = wr(s28, 2028, 110) in
  let s30 = wr(s29, 2029, 116) in
  wr(s30, 2030, 10);
fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 8) ? 1 : 0 in
  let s3 = wr(s2, 172, 8) in
  let s4 = wr(s3, 173, err) in
  let s5 = wr(s4, 174, kvc) in
  wr(s5, 175, ok);

fn load_t42(s:ints) -> ints =
  let s1 = wr(s, 2000, 112) in
  let s2 = wr(s1, 2001, 114) in
  let s3 = wr(s2, 2002, 101) in
  let s4 = wr(s3, 2003, 118) in
  let s5 = wr(s4, 2004, 105) in
  let s6 = wr(s5, 2005, 101) in
  let s7 = wr(s6, 2006, 119) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 61) in
  let s10 = wr(s9, 2009, 32) in
  let s11 = wr(s10, 2010, 121) in
  let s12 = wr(s11, 2011, 101) in
  let s13 = wr(s12, 2012, 115) in
  wr(s13, 2013, 10);
fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 14) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 176, 9) in
  let s4 = wr(s3, 177, err) in
  let s5 = wr(s4, 178, kvc) in
  wr(s5, 179, ok);

fn load_t43(s:ints) -> ints =
  let s1 = wr(s, 2000, 99) in
  let s2 = wr(s1, 2001, 111) in
  let s3 = wr(s2, 2002, 108) in
  let s4 = wr(s3, 2003, 111) in
  let s5 = wr(s4, 2004, 114) in
  let s6 = wr(s5, 2005, 32) in
  let s7 = wr(s6, 2006, 61) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 49) in
  wr(s9, 2009, 10);
fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 10) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 180, 9) in
  let s4 = wr(s3, 181, err) in
  let s5 = wr(s4, 182, kvc) in
  wr(s5, 183, ok);

fn load_t44(s:ints) -> ints =
  let s1 = wr(s, 2000, 118) in
  let s2 = wr(s1, 2001, 101) in
  let s3 = wr(s2, 2002, 114) in
  let s4 = wr(s3, 2003, 98) in
  let s5 = wr(s4, 2004, 111) in
  let s6 = wr(s5, 2005, 115) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 32) in
  let s9 = wr(s8, 2008, 61) in
  let s10 = wr(s9, 2009, 32) in
  let s11 = wr(s10, 2010, 84) in
  let s12 = wr(s11, 2011, 114) in
  let s13 = wr(s12, 2012, 117) in
  let s14 = wr(s13, 2013, 101) in
  wr(s14, 2014, 10);
fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 15) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 9) ? 1 : 0 in
  let s3 = wr(s2, 184, 9) in
  let s4 = wr(s3, 185, err) in
  let s5 = wr(s4, 186, kvc) in
  wr(s5, 187, ok);

fn load_t45(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 97) in
  let s16 = wr(s15, 2015, 98) in
  let s17 = wr(s16, 2016, 99) in
  wr(s17, 2017, 10);
fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 10) ? 1 : 0 in
  let s3 = wr(s2, 188, 10) in
  let s4 = wr(s3, 189, err) in
  let s5 = wr(s4, 190, kvc) in
  wr(s5, 191, ok);

fn load_t46(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 48) in
  wr(s15, 2015, 10);
fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 16) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 11) ? 1 : 0 in
  let s3 = wr(s2, 192, 11) in
  let s4 = wr(s3, 193, err) in
  let s5 = wr(s4, 194, kvc) in
  wr(s5, 195, ok);

fn load_t47(s:ints) -> ints =
  let s1 = wr(s, 2000, 108) in
  let s2 = wr(s1, 2001, 105) in
  let s3 = wr(s2, 2002, 110) in
  let s4 = wr(s3, 2003, 101) in
  let s5 = wr(s4, 2004, 45) in
  let s6 = wr(s5, 2005, 108) in
  let s7 = wr(s6, 2006, 101) in
  let s8 = wr(s7, 2007, 110) in
  let s9 = wr(s8, 2008, 103) in
  let s10 = wr(s9, 2009, 116) in
  let s11 = wr(s10, 2010, 104) in
  let s12 = wr(s11, 2011, 32) in
  let s13 = wr(s12, 2012, 61) in
  let s14 = wr(s13, 2013, 32) in
  let s15 = wr(s14, 2014, 49) in
  let s16 = wr(s15, 2015, 48) in
  let s17 = wr(s16, 2016, 48) in
  let s18 = wr(s17, 2017, 49) in
  wr(s18, 2018, 10);
fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let kvc = rd(s2, 4022) in
  let ok = (err == 11) ? 1 : 0 in
  let s3 = wr(s2, 196, 11) in
  let s4 = wr(s3, 197, err) in
  let s5 = wr(s4, 198, kvc) in
  wr(s5, 199, ok);

fn sum_pass(s:ints, i:int) -> ints =
  let ok = rd(s, 8 + i * 4 + 3) in
  let cur = rd(s, 4) in
  wr(s, 4, cur + ok);

fn main(inp:ints) -> ints =
  let r0 = run_t0(inp) in
  let r1 = run_t1(r0) in
  let r2 = run_t2(r1) in
  let r3 = run_t3(r2) in
  let r4 = run_t4(r3) in
  let r5 = run_t5(r4) in
  let r6 = run_t6(r5) in
  let r7 = run_t7(r6) in
  let r8 = run_t8(r7) in
  let r9 = run_t9(r8) in
  let r10 = run_t10(r9) in
  let r11 = run_t11(r10) in
  let r12 = run_t12(r11) in
  let r13 = run_t13(r12) in
  let r14 = run_t14(r13) in
  let r15 = run_t15(r14) in
  let r16 = run_t16(r15) in
  let r17 = run_t17(r16) in
  let r18 = run_t18(r17) in
  let r19 = run_t19(r18) in
  let r20 = run_t20(r19) in
  let r21 = run_t21(r20) in
  let r22 = run_t22(r21) in
  let r23 = run_t23(r22) in
  let r24 = run_t24(r23) in
  let r25 = run_t25(r24) in
  let r26 = run_t26(r25) in
  let r27 = run_t27(r26) in
  let r28 = run_t28(r27) in
  let r29 = run_t29(r28) in
  let r30 = run_t30(r29) in
  let r31 = run_t31(r30) in
  let r32 = run_t32(r31) in
  let r33 = run_t33(r32) in
  let r34 = run_t34(r33) in
  let r35 = run_t35(r34) in
  let r36 = run_t36(r35) in
  let r37 = run_t37(r36) in
  let r38 = run_t38(r37) in
  let r39 = run_t39(r38) in
  let r40 = run_t40(r39) in
  let r41 = run_t41(r40) in
  let r42 = run_t42(r41) in
  let r43 = run_t43(r42) in
  let r44 = run_t44(r43) in
  let r45 = run_t45(r44) in
  let r46 = run_t46(r45) in
  let r47 = run_t47(r46) in
  let h0 = wr(r47, 0, 1112293707) in
  let h1 = wr(h0, 1, 1) in
  let h2 = wr(h1, 2, 0) in
  let h3 = wr(h2, 3, 48) in
  let h4 = wr(h3, 4, 0) in
  let h5 = wr(h4, 5, 48) in
  let h6 = wr(h5, 6, 12) in
  let h7 = iterate(sum_pass, 48, h6) in
  let passed = rd(h7, 4) in
  wr(h7, 7, (passed == 48) ? 1 : 0);
