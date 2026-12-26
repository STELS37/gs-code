fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_typeguard(a:int, b:int, ln:int) -> int = (ln == 14 && a == 439806 && b == 43331) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 18 && a == 542048 && b == 494699) ? 1 :
  (ln == 23 && a == 620296 && b == 858124) ? 2 :
  (ln == 25 && a == 598230 && b == 291267) ? 4 :
  (ln == 9 && a == 53390 && b == 939502) ? 8 :
  (ln == 25 && a == 388700 && b == 764322) ? 16 :
  (ln == 29 && a == 746067 && b == 400412) ? 32 :
  (ln == 23 && a == 745981 && b == 973607) ? 64 :
  (ln == 17 && a == 571890 && b == 950193) ? 128 :
  (ln == 20 && a == 441160 && b == 988194) ? 256 :
  (ln == 19 && a == 172980 && b == 941097) ? 512 :
  (ln == 6 && a == 863033 && b == 412795) ? 1024 :
  (ln == 7 && a == 989647 && b == 395466) ? 2048 :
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

fn fin_kv(s:ints) -> ints =
  let kbit = rd(s, 4011) in
  let vlen = rd(s, 4014) in
  (vlen == 0) ? set_err(s, 8) :
  let s1 = (is_bool_key(kbit) == 1) ? fin_val_bool(s) : s in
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
  (is_sec_typeguard(a, b, ln) == 0) ? set_err(s, 4) :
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
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 109) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 120) in
  let a20 = wr(a19, 2020, 95) in
  let a21 = wr(a20, 2021, 100) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 104) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 61) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 56) in
  let a30 = wr(a29, 2030, 56) in
  wr(a30, 2031, 10);

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 16, p);

fn load_t1(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 100) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 98) in
  let a20 = wr(a19, 2020, 117) in
  let a21 = wr(a20, 2021, 103) in
  let a22 = wr(a21, 2022, 95) in
  let a23 = wr(a22, 2023, 105) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 115) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 109) in
  let a30 = wr(a29, 2030, 101) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 116) in
  let a33 = wr(a32, 2033, 95) in
  let a34 = wr(a33, 2034, 119) in
  let a35 = wr(a34, 2035, 97) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 110) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 110) in
  let a40 = wr(a39, 2040, 103) in
  let a41 = wr(a40, 2041, 115) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 61) in
  let a44 = wr(a43, 2044, 32) in
  let a45 = wr(a44, 2045, 116) in
  let a46 = wr(a45, 2046, 114) in
  let a47 = wr(a46, 2047, 117) in
  let a48 = wr(a47, 2048, 101) in
  wr(a48, 2049, 10);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 50) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 17, p);

fn load_t2(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 99) in
  let a20 = wr(a19, 2020, 108) in
  let a21 = wr(a20, 2021, 117) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 117) in
  let a26 = wr(a25, 2026, 110) in
  let a27 = wr(a26, 2027, 97) in
  let a28 = wr(a27, 2028, 110) in
  let a29 = wr(a28, 2029, 110) in
  let a30 = wr(a29, 2030, 111) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 97) in
  let a33 = wr(a32, 2033, 116) in
  let a34 = wr(a33, 2034, 101) in
  let a35 = wr(a34, 2035, 100) in
  let a36 = wr(a35, 2036, 95) in
  let a37 = wr(a36, 2037, 102) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 110) in
  let a40 = wr(a39, 2040, 99) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 105) in
  let a43 = wr(a42, 2043, 111) in
  let a44 = wr(a43, 2044, 110) in
  let a45 = wr(a44, 2045, 115) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 61) in
  let a48 = wr(a47, 2048, 32) in
  let a49 = wr(a48, 2049, 102) in
  let a50 = wr(a49, 2050, 97) in
  let a51 = wr(a50, 2051, 108) in
  let a52 = wr(a51, 2052, 115) in
  let a53 = wr(a52, 2053, 101) in
  wr(a53, 2054, 10);

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 55) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 18, p);

fn load_t3(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 120) in
  let a19 = wr(a18, 2019, 112) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 95) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 121) in
  let a26 = wr(a25, 2026, 112) in
  let a27 = wr(a26, 2027, 101) in
  let a28 = wr(a27, 2028, 95) in
  let a29 = wr(a28, 2029, 97) in
  let a30 = wr(a29, 2030, 110) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 111) in
  let a33 = wr(a32, 2033, 116) in
  let a34 = wr(a33, 2034, 97) in
  let a35 = wr(a34, 2035, 116) in
  let a36 = wr(a35, 2036, 105) in
  let a37 = wr(a36, 2037, 111) in
  let a38 = wr(a37, 2038, 110) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 48) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 19, p);

fn load_t4(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 117) in
  let a19 = wr(a18, 2019, 112) in
  let a20 = wr(a19, 2020, 112) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 115) in
  let a24 = wr(a23, 2024, 115) in
  let a25 = wr(a24, 2025, 95) in
  let a26 = wr(a25, 2026, 119) in
  let a27 = wr(a26, 2027, 97) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 110) in
  let a30 = wr(a29, 2030, 105) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 103) in
  let a33 = wr(a32, 2033, 115) in
  let a34 = wr(a33, 2034, 32) in
  let a35 = wr(a34, 2035, 61) in
  let a36 = wr(a35, 2036, 32) in
  let a37 = wr(a36, 2037, 102) in
  let a38 = wr(a37, 2038, 97) in
  let a39 = wr(a38, 2039, 108) in
  let a40 = wr(a39, 2040, 115) in
  let a41 = wr(a40, 2041, 101) in
  wr(a41, 2042, 10);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 43) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 20, p);

fn load_t5(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 99) in
  let a18 = wr(a17, 2018, 104) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 99) in
  let a21 = wr(a20, 2021, 107) in
  let a22 = wr(a21, 2022, 95) in
  let a23 = wr(a22, 2023, 97) in
  let a24 = wr(a23, 2024, 114) in
  let a25 = wr(a24, 2025, 103) in
  let a26 = wr(a25, 2026, 117) in
  let a27 = wr(a26, 2027, 109) in
  let a28 = wr(a27, 2028, 101) in
  let a29 = wr(a28, 2029, 110) in
  let a30 = wr(a29, 2030, 116) in
  let a31 = wr(a30, 2031, 95) in
  let a32 = wr(a31, 2032, 116) in
  let a33 = wr(a32, 2033, 121) in
  let a34 = wr(a33, 2034, 112) in
  let a35 = wr(a34, 2035, 101) in
  let a36 = wr(a35, 2036, 115) in
  let a37 = wr(a36, 2037, 32) in
  let a38 = wr(a37, 2038, 61) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 117) in
  let a43 = wr(a42, 2043, 101) in
  wr(a43, 2044, 10);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 45) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 21, p);

fn load_t6(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 99) in
  let a18 = wr(a17, 2018, 104) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 99) in
  let a21 = wr(a20, 2021, 107) in
  let a22 = wr(a21, 2022, 95) in
  let a23 = wr(a22, 2023, 114) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 116) in
  let a26 = wr(a25, 2026, 117) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 110) in
  let a29 = wr(a28, 2029, 95) in
  let a30 = wr(a29, 2030, 118) in
  let a31 = wr(a30, 2031, 97) in
  let a32 = wr(a31, 2032, 108) in
  let a33 = wr(a32, 2033, 117) in
  let a34 = wr(a33, 2034, 101) in
  let a35 = wr(a34, 2035, 115) in
  let a36 = wr(a35, 2036, 32) in
  let a37 = wr(a36, 2037, 61) in
  let a38 = wr(a37, 2038, 32) in
  let a39 = wr(a38, 2039, 102) in
  let a40 = wr(a39, 2040, 97) in
  let a41 = wr(a40, 2041, 108) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 101) in
  wr(a43, 2044, 10);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 45) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 22, p);

fn load_t7(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 99) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 101) in
  wr(a29, 2030, 10);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 23, p);

fn load_t8(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 102) in
  let a28 = wr(a27, 2028, 97) in
  let a29 = wr(a28, 2029, 108) in
  let a30 = wr(a29, 2030, 115) in
  let a31 = wr(a30, 2031, 101) in
  wr(a31, 2032, 10);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 24, p);

fn load_t9(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 99) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 101) in
  wr(a29, 2030, 10);

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 25, p);

fn load_t10(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 102) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 119) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 102) in
  let a28 = wr(a27, 2028, 95) in
  let a29 = wr(a28, 2029, 112) in
  let a30 = wr(a29, 2030, 111) in
  let a31 = wr(a30, 2031, 108) in
  let a32 = wr(a31, 2032, 105) in
  let a33 = wr(a32, 2033, 99) in
  let a34 = wr(a33, 2034, 121) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 61) in
  let a37 = wr(a36, 2037, 32) in
  let a38 = wr(a37, 2038, 91) in
  let a39 = wr(a38, 2039, 34) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 101) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 115) in
  let a45 = wr(a44, 2045, 34) in
  let a46 = wr(a45, 2046, 93) in
  wr(a46, 2047, 10);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 48) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 26, p);

fn load_t11(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 99) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 108) in
  let a21 = wr(a20, 2021, 101) in
  let a22 = wr(a21, 2022, 99) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 105) in
  let a25 = wr(a24, 2025, 111) in
  let a26 = wr(a25, 2026, 110) in
  let a27 = wr(a26, 2027, 95) in
  let a28 = wr(a27, 2028, 99) in
  let a29 = wr(a28, 2029, 104) in
  let a30 = wr(a29, 2030, 101) in
  let a31 = wr(a30, 2031, 99) in
  let a32 = wr(a31, 2032, 107) in
  let a33 = wr(a32, 2033, 95) in
  let a34 = wr(a33, 2034, 115) in
  let a35 = wr(a34, 2035, 116) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 97) in
  let a38 = wr(a37, 2038, 116) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 103) in
  let a41 = wr(a40, 2041, 121) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 61) in
  let a44 = wr(a43, 2044, 32) in
  let a45 = wr(a44, 2045, 91) in
  let a46 = wr(a45, 2046, 34) in
  let a47 = wr(a46, 2047, 115) in
  let a48 = wr(a47, 2048, 114) in
  let a49 = wr(a48, 2049, 99) in
  let a50 = wr(a49, 2050, 34) in
  let a51 = wr(a50, 2051, 93) in
  wr(a51, 2052, 10);

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 53) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 27, p);

fn load_t12(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 117) in
  let a30 = wr(a29, 2030, 101) in
  wr(a30, 2031, 10);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 28, p);

fn load_t13(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 99) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 102) in
  let a27 = wr(a26, 2027, 97) in
  let a28 = wr(a27, 2028, 108) in
  let a29 = wr(a28, 2029, 115) in
  let a30 = wr(a29, 2030, 101) in
  wr(a30, 2031, 10);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 29, p);

fn load_t14(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 99) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 102) in
  let a27 = wr(a26, 2027, 97) in
  let a28 = wr(a27, 2028, 108) in
  let a29 = wr(a28, 2029, 115) in
  let a30 = wr(a29, 2030, 101) in
  wr(a30, 2031, 10);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 30, p);

fn load_t15(s:ints) -> ints =
  let a0 = wr(s, 2000, 35) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 104) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 97) in
  let a5 = wr(a4, 2005, 100) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 32) in
  let a9 = wr(a8, 2009, 99) in
  let a10 = wr(a9, 2010, 111) in
  let a11 = wr(a10, 2011, 109) in
  let a12 = wr(a11, 2012, 109) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 116) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 91) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 46) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 121) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 103) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 97) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 100) in
  let a32 = wr(a31, 2032, 93) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 35) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 105) in
  let a37 = wr(a36, 2037, 110) in
  let a38 = wr(a37, 2038, 108) in
  let a39 = wr(a38, 2039, 105) in
  let a40 = wr(a39, 2040, 110) in
  let a41 = wr(a40, 2041, 101) in
  let a42 = wr(a41, 2042, 10) in
  let a43 = wr(a42, 2043, 109) in
  let a44 = wr(a43, 2044, 97) in
  let a45 = wr(a44, 2045, 120) in
  let a46 = wr(a45, 2046, 95) in
  let a47 = wr(a46, 2047, 100) in
  let a48 = wr(a47, 2048, 101) in
  let a49 = wr(a48, 2049, 112) in
  let a50 = wr(a49, 2050, 116) in
  let a51 = wr(a50, 2051, 104) in
  let a52 = wr(a51, 2052, 32) in
  let a53 = wr(a52, 2053, 61) in
  let a54 = wr(a53, 2054, 32) in
  let a55 = wr(a54, 2055, 49) in
  let a56 = wr(a55, 2056, 50) in
  let a57 = wr(a56, 2057, 48) in
  let a58 = wr(a57, 2058, 32) in
  let a59 = wr(a58, 2059, 35) in
  let a60 = wr(a59, 2060, 32) in
  let a61 = wr(a60, 2061, 111) in
  let a62 = wr(a61, 2062, 107) in
  wr(a62, 2063, 10);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 64) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 31, p);

fn load_t16(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 13) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 109) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 120) in
  let a21 = wr(a20, 2021, 95) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 112) in
  let a25 = wr(a24, 2025, 116) in
  let a26 = wr(a25, 2026, 104) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 61) in
  let a29 = wr(a28, 2029, 32) in
  let a30 = wr(a29, 2030, 49) in
  let a31 = wr(a30, 2031, 48) in
  let a32 = wr(a31, 2032, 48) in
  let a33 = wr(a32, 2033, 13) in
  let a34 = wr(a33, 2034, 10) in
  let a35 = wr(a34, 2035, 115) in
  let a36 = wr(a35, 2036, 116) in
  let a37 = wr(a36, 2037, 114) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 99) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 61) in
  let a43 = wr(a42, 2043, 32) in
  let a44 = wr(a43, 2044, 116) in
  let a45 = wr(a44, 2045, 114) in
  let a46 = wr(a45, 2046, 117) in
  let a47 = wr(a46, 2047, 101) in
  let a48 = wr(a47, 2048, 13) in
  wr(a48, 2049, 10);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 50) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 32, p);

fn load_t17(s:ints) -> ints =
  let a0 = wr(s, 2000, 109) in
  let a1 = wr(a0, 2001, 97) in
  let a2 = wr(a1, 2002, 120) in
  let a3 = wr(a2, 2003, 95) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 116) in
  let a8 = wr(a7, 2008, 104) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 61) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 55) in
  let a13 = wr(a12, 2013, 57) in
  let a14 = wr(a13, 2014, 10) in
  let a15 = wr(a14, 2015, 101) in
  let a16 = wr(a15, 2016, 110) in
  let a17 = wr(a16, 2017, 97) in
  let a18 = wr(a17, 2018, 98) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 100) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 116) in
  let a26 = wr(a25, 2026, 114) in
  let a27 = wr(a26, 2027, 117) in
  let a28 = wr(a27, 2028, 101) in
  wr(a28, 2029, 10);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 33, p);

fn load_t18(s:ints) -> ints =
  let a0 = wr(s, 2000, 32) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 91) in
  let a3 = wr(a2, 2003, 116) in
  let a4 = wr(a3, 2004, 111) in
  let a5 = wr(a4, 2005, 111) in
  let a6 = wr(a5, 2006, 108) in
  let a7 = wr(a6, 2007, 46) in
  let a8 = wr(a7, 2008, 116) in
  let a9 = wr(a8, 2009, 121) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 103) in
  let a13 = wr(a12, 2013, 117) in
  let a14 = wr(a13, 2014, 97) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 100) in
  let a17 = wr(a16, 2017, 93) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 10) in
  let a21 = wr(a20, 2021, 9) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 110) in
  let a24 = wr(a23, 2024, 97) in
  let a25 = wr(a24, 2025, 98) in
  let a26 = wr(a25, 2026, 108) in
  let a27 = wr(a26, 2027, 101) in
  let a28 = wr(a27, 2028, 100) in
  let a29 = wr(a28, 2029, 9) in
  let a30 = wr(a29, 2030, 61) in
  let a31 = wr(a30, 2031, 9) in
  let a32 = wr(a31, 2032, 102) in
  let a33 = wr(a32, 2033, 97) in
  let a34 = wr(a33, 2034, 108) in
  let a35 = wr(a34, 2035, 115) in
  let a36 = wr(a35, 2036, 101) in
  wr(a36, 2037, 10);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 38) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 34, p);

fn load_t19(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 109) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 120) in
  let a20 = wr(a19, 2020, 95) in
  let a21 = wr(a20, 2021, 100) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 104) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 56) in
  let a28 = wr(a27, 2028, 56) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 115) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 114) in
  let a33 = wr(a32, 2033, 105) in
  let a34 = wr(a33, 2034, 99) in
  let a35 = wr(a34, 2035, 116) in
  let a36 = wr(a35, 2036, 61) in
  let a37 = wr(a36, 2037, 102) in
  let a38 = wr(a37, 2038, 97) in
  let a39 = wr(a38, 2039, 108) in
  let a40 = wr(a39, 2040, 115) in
  let a41 = wr(a40, 2041, 101) in
  wr(a41, 2042, 10);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 43) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 35, p);

fn load_t20(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 109) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 120) in
  let a20 = wr(a19, 2020, 95) in
  let a21 = wr(a20, 2021, 100) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 104) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 61) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 52) in
  let a30 = wr(a29, 2030, 10) in
  let a31 = wr(a30, 2031, 102) in
  let a32 = wr(a31, 2032, 111) in
  let a33 = wr(a32, 2033, 114) in
  let a34 = wr(a33, 2034, 119) in
  let a35 = wr(a34, 2035, 97) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 100) in
  let a38 = wr(a37, 2038, 95) in
  let a39 = wr(a38, 2039, 114) in
  let a40 = wr(a39, 2040, 101) in
  let a41 = wr(a40, 2041, 102) in
  let a42 = wr(a41, 2042, 95) in
  let a43 = wr(a42, 2043, 112) in
  let a44 = wr(a43, 2044, 111) in
  let a45 = wr(a44, 2045, 108) in
  let a46 = wr(a45, 2046, 105) in
  let a47 = wr(a46, 2047, 99) in
  let a48 = wr(a47, 2048, 121) in
  let a49 = wr(a48, 2049, 32) in
  let a50 = wr(a49, 2050, 61) in
  let a51 = wr(a50, 2051, 32) in
  let a52 = wr(a51, 2052, 34) in
  let a53 = wr(a52, 2053, 69) in
  let a54 = wr(a53, 2054, 82) in
  let a55 = wr(a54, 2055, 82) in
  let a56 = wr(a55, 2056, 79) in
  let a57 = wr(a56, 2057, 82) in
  let a58 = wr(a57, 2058, 34) in
  let a59 = wr(a58, 2059, 10) in
  let a60 = wr(a59, 2060, 101) in
  let a61 = wr(a60, 2061, 110) in
  let a62 = wr(a61, 2062, 97) in
  let a63 = wr(a62, 2063, 98) in
  let a64 = wr(a63, 2064, 108) in
  let a65 = wr(a64, 2065, 101) in
  let a66 = wr(a65, 2066, 100) in
  let a67 = wr(a66, 2067, 32) in
  let a68 = wr(a67, 2068, 61) in
  let a69 = wr(a68, 2069, 32) in
  let a70 = wr(a69, 2070, 116) in
  let a71 = wr(a70, 2071, 114) in
  let a72 = wr(a71, 2072, 117) in
  let a73 = wr(a72, 2073, 101) in
  wr(a73, 2074, 10);

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 75) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 3) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 36, p);

fn load_t21(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 13) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 99) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 108) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 99) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 105) in
  let a26 = wr(a25, 2026, 111) in
  let a27 = wr(a26, 2027, 110) in
  let a28 = wr(a27, 2028, 95) in
  let a29 = wr(a28, 2029, 99) in
  let a30 = wr(a29, 2030, 104) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 99) in
  let a33 = wr(a32, 2033, 107) in
  let a34 = wr(a33, 2034, 95) in
  let a35 = wr(a34, 2035, 115) in
  let a36 = wr(a35, 2036, 116) in
  let a37 = wr(a36, 2037, 114) in
  let a38 = wr(a37, 2038, 97) in
  let a39 = wr(a38, 2039, 116) in
  let a40 = wr(a39, 2040, 101) in
  let a41 = wr(a40, 2041, 103) in
  let a42 = wr(a41, 2042, 121) in
  let a43 = wr(a42, 2043, 32) in
  let a44 = wr(a43, 2044, 61) in
  let a45 = wr(a44, 2045, 32) in
  let a46 = wr(a45, 2046, 34) in
  let a47 = wr(a46, 2047, 65) in
  let a48 = wr(a47, 2048, 76) in
  let a49 = wr(a48, 2049, 76) in
  let a50 = wr(a49, 2050, 95) in
  let a51 = wr(a50, 2051, 73) in
  let a52 = wr(a51, 2052, 84) in
  let a53 = wr(a52, 2053, 69) in
  let a54 = wr(a53, 2054, 77) in
  let a55 = wr(a54, 2055, 83) in
  let a56 = wr(a55, 2056, 34) in
  let a57 = wr(a56, 2057, 13) in
  let a58 = wr(a57, 2058, 10) in
  let a59 = wr(a58, 2059, 116) in
  let a60 = wr(a59, 2060, 121) in
  let a61 = wr(a60, 2061, 112) in
  let a62 = wr(a61, 2062, 101) in
  let a63 = wr(a62, 2063, 99) in
  let a64 = wr(a63, 2064, 104) in
  let a65 = wr(a64, 2065, 101) in
  let a66 = wr(a65, 2066, 99) in
  let a67 = wr(a66, 2067, 107) in
  let a68 = wr(a67, 2068, 95) in
  let a69 = wr(a68, 2069, 102) in
  let a70 = wr(a69, 2070, 97) in
  let a71 = wr(a70, 2071, 105) in
  let a72 = wr(a71, 2072, 108) in
  let a73 = wr(a72, 2073, 95) in
  let a74 = wr(a73, 2074, 99) in
  let a75 = wr(a74, 2075, 97) in
  let a76 = wr(a75, 2076, 108) in
  let a77 = wr(a76, 2077, 108) in
  let a78 = wr(a77, 2078, 98) in
  let a79 = wr(a78, 2079, 97) in
  let a80 = wr(a79, 2080, 99) in
  let a81 = wr(a80, 2081, 107) in
  let a82 = wr(a81, 2082, 32) in
  let a83 = wr(a82, 2083, 61) in
  let a84 = wr(a83, 2084, 32) in
  let a85 = wr(a84, 2085, 34) in
  let a86 = wr(a85, 2086, 114) in
  let a87 = wr(a86, 2087, 97) in
  let a88 = wr(a87, 2088, 105) in
  let a89 = wr(a88, 2089, 115) in
  let a90 = wr(a89, 2090, 101) in
  let a91 = wr(a90, 2091, 34) in
  let a92 = wr(a91, 2092, 13) in
  let a93 = wr(a92, 2093, 10) in
  let a94 = wr(a93, 2094, 115) in
  let a95 = wr(a94, 2095, 116) in
  let a96 = wr(a95, 2096, 114) in
  let a97 = wr(a96, 2097, 105) in
  let a98 = wr(a97, 2098, 99) in
  let a99 = wr(a98, 2099, 116) in
  let a100 = wr(a99, 2100, 32) in
  let a101 = wr(a100, 2101, 61) in
  let a102 = wr(a101, 2102, 32) in
  let a103 = wr(a102, 2103, 102) in
  let a104 = wr(a103, 2104, 97) in
  let a105 = wr(a104, 2105, 108) in
  let a106 = wr(a105, 2106, 115) in
  let a107 = wr(a106, 2107, 101) in
  let a108 = wr(a107, 2108, 13) in
  wr(a108, 2109, 10);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 110) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 3) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 37, p);

fn load_t22(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 35) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 99) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 109) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 116) in
  let a26 = wr(a25, 2026, 10) in
  let a27 = wr(a26, 2027, 100) in
  let a28 = wr(a27, 2028, 101) in
  let a29 = wr(a28, 2029, 98) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 103) in
  let a32 = wr(a31, 2032, 95) in
  let a33 = wr(a32, 2033, 105) in
  let a34 = wr(a33, 2034, 110) in
  let a35 = wr(a34, 2035, 115) in
  let a36 = wr(a35, 2036, 116) in
  let a37 = wr(a36, 2037, 114) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 109) in
  let a40 = wr(a39, 2040, 101) in
  let a41 = wr(a40, 2041, 110) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 95) in
  let a44 = wr(a43, 2044, 119) in
  let a45 = wr(a44, 2045, 97) in
  let a46 = wr(a45, 2046, 114) in
  let a47 = wr(a46, 2047, 110) in
  let a48 = wr(a47, 2048, 105) in
  let a49 = wr(a48, 2049, 110) in
  let a50 = wr(a49, 2050, 103) in
  let a51 = wr(a50, 2051, 115) in
  let a52 = wr(a51, 2052, 32) in
  let a53 = wr(a52, 2053, 61) in
  let a54 = wr(a53, 2054, 32) in
  let a55 = wr(a54, 2055, 116) in
  let a56 = wr(a55, 2056, 114) in
  let a57 = wr(a56, 2057, 117) in
  let a58 = wr(a57, 2058, 101) in
  let a59 = wr(a58, 2059, 10) in
  let a60 = wr(a59, 2060, 105) in
  let a61 = wr(a60, 2061, 110) in
  let a62 = wr(a61, 2062, 99) in
  let a63 = wr(a62, 2063, 108) in
  let a64 = wr(a63, 2064, 117) in
  let a65 = wr(a64, 2065, 100) in
  let a66 = wr(a65, 2066, 101) in
  let a67 = wr(a66, 2067, 95) in
  let a68 = wr(a67, 2068, 117) in
  let a69 = wr(a68, 2069, 110) in
  let a70 = wr(a69, 2070, 97) in
  let a71 = wr(a70, 2071, 110) in
  let a72 = wr(a71, 2072, 110) in
  let a73 = wr(a72, 2073, 111) in
  let a74 = wr(a73, 2074, 116) in
  let a75 = wr(a74, 2075, 97) in
  let a76 = wr(a75, 2076, 116) in
  let a77 = wr(a76, 2077, 101) in
  let a78 = wr(a77, 2078, 100) in
  let a79 = wr(a78, 2079, 95) in
  let a80 = wr(a79, 2080, 102) in
  let a81 = wr(a80, 2081, 117) in
  let a82 = wr(a81, 2082, 110) in
  let a83 = wr(a82, 2083, 99) in
  let a84 = wr(a83, 2084, 116) in
  let a85 = wr(a84, 2085, 105) in
  let a86 = wr(a85, 2086, 111) in
  let a87 = wr(a86, 2087, 110) in
  let a88 = wr(a87, 2088, 115) in
  let a89 = wr(a88, 2089, 32) in
  let a90 = wr(a89, 2090, 61) in
  let a91 = wr(a90, 2091, 32) in
  let a92 = wr(a91, 2092, 102) in
  let a93 = wr(a92, 2093, 97) in
  let a94 = wr(a93, 2094, 108) in
  let a95 = wr(a94, 2095, 115) in
  let a96 = wr(a95, 2096, 101) in
  let a97 = wr(a96, 2097, 10) in
  let a98 = wr(a97, 2098, 101) in
  let a99 = wr(a98, 2099, 120) in
  let a100 = wr(a99, 2100, 112) in
  let a101 = wr(a100, 2101, 111) in
  let a102 = wr(a101, 2102, 114) in
  let a103 = wr(a102, 2103, 116) in
  let a104 = wr(a103, 2104, 95) in
  let a105 = wr(a104, 2105, 116) in
  let a106 = wr(a105, 2106, 121) in
  let a107 = wr(a106, 2107, 112) in
  let a108 = wr(a107, 2108, 101) in
  let a109 = wr(a108, 2109, 95) in
  let a110 = wr(a109, 2110, 97) in
  let a111 = wr(a110, 2111, 110) in
  let a112 = wr(a111, 2112, 110) in
  let a113 = wr(a112, 2113, 111) in
  let a114 = wr(a113, 2114, 116) in
  let a115 = wr(a114, 2115, 97) in
  let a116 = wr(a115, 2116, 116) in
  let a117 = wr(a116, 2117, 105) in
  let a118 = wr(a117, 2118, 111) in
  let a119 = wr(a118, 2119, 110) in
  let a120 = wr(a119, 2120, 115) in
  let a121 = wr(a120, 2121, 32) in
  let a122 = wr(a121, 2122, 61) in
  let a123 = wr(a122, 2123, 32) in
  let a124 = wr(a123, 2124, 116) in
  let a125 = wr(a124, 2125, 114) in
  let a126 = wr(a125, 2126, 117) in
  let a127 = wr(a126, 2127, 101) in
  let a128 = wr(a127, 2128, 10) in
  let a129 = wr(a128, 2129, 115) in
  let a130 = wr(a129, 2130, 117) in
  let a131 = wr(a130, 2131, 112) in
  let a132 = wr(a131, 2132, 112) in
  let a133 = wr(a132, 2133, 114) in
  let a134 = wr(a133, 2134, 101) in
  let a135 = wr(a134, 2135, 115) in
  let a136 = wr(a135, 2136, 115) in
  let a137 = wr(a136, 2137, 95) in
  let a138 = wr(a137, 2138, 119) in
  let a139 = wr(a138, 2139, 97) in
  let a140 = wr(a139, 2140, 114) in
  let a141 = wr(a140, 2141, 110) in
  let a142 = wr(a141, 2142, 105) in
  let a143 = wr(a142, 2143, 110) in
  let a144 = wr(a143, 2144, 103) in
  let a145 = wr(a144, 2145, 115) in
  let a146 = wr(a145, 2146, 32) in
  let a147 = wr(a146, 2147, 61) in
  let a148 = wr(a147, 2148, 32) in
  let a149 = wr(a148, 2149, 102) in
  let a150 = wr(a149, 2150, 97) in
  let a151 = wr(a150, 2151, 108) in
  let a152 = wr(a151, 2152, 115) in
  let a153 = wr(a152, 2153, 101) in
  wr(a153, 2154, 10);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 155) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 4) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 38, p);

fn load_t23(s:ints) -> ints =
  let a0 = wr(s, 2000, 35) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 99) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 109) in
  let a5 = wr(a4, 2005, 109) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 116) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 111) in
  let a11 = wr(a10, 2011, 110) in
  let a12 = wr(a11, 2012, 108) in
  let a13 = wr(a12, 2013, 121) in
  let a14 = wr(a13, 2014, 10) in
  let a15 = wr(a14, 2015, 91) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 111) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 46) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 121) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 103) in
  let a26 = wr(a25, 2026, 117) in
  let a27 = wr(a26, 2027, 97) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 100) in
  let a30 = wr(a29, 2030, 93) in
  let a31 = wr(a30, 2031, 10) in
  let a32 = wr(a31, 2032, 35) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 97) in
  let a35 = wr(a34, 2035, 110) in
  let a36 = wr(a35, 2036, 111) in
  let a37 = wr(a36, 2037, 116) in
  let a38 = wr(a37, 2038, 104) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 114) in
  wr(a40, 2041, 10);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 42) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 39, p);

fn load_t24(s:ints) -> ints =
  s;

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 0) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 40, p);

fn load_t25(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 102) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 119) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 102) in
  let a28 = wr(a27, 2028, 95) in
  let a29 = wr(a28, 2029, 112) in
  let a30 = wr(a29, 2030, 111) in
  let a31 = wr(a30, 2031, 108) in
  let a32 = wr(a31, 2032, 105) in
  let a33 = wr(a32, 2033, 99) in
  let a34 = wr(a33, 2034, 121) in
  let a35 = wr(a34, 2035, 61) in
  let a36 = wr(a35, 2036, 91) in
  let a37 = wr(a36, 2037, 34) in
  let a38 = wr(a37, 2038, 100) in
  let a39 = wr(a38, 2039, 105) in
  let a40 = wr(a39, 2040, 115) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 34) in
  let a43 = wr(a42, 2043, 93) in
  let a44 = wr(a43, 2044, 10) in
  let a45 = wr(a44, 2045, 99) in
  let a46 = wr(a45, 2046, 111) in
  let a47 = wr(a46, 2047, 108) in
  let a48 = wr(a47, 2048, 108) in
  let a49 = wr(a48, 2049, 101) in
  let a50 = wr(a49, 2050, 99) in
  let a51 = wr(a50, 2051, 116) in
  let a52 = wr(a51, 2052, 105) in
  let a53 = wr(a52, 2053, 111) in
  let a54 = wr(a53, 2054, 110) in
  let a55 = wr(a54, 2055, 95) in
  let a56 = wr(a55, 2056, 99) in
  let a57 = wr(a56, 2057, 104) in
  let a58 = wr(a57, 2058, 101) in
  let a59 = wr(a58, 2059, 99) in
  let a60 = wr(a59, 2060, 107) in
  let a61 = wr(a60, 2061, 95) in
  let a62 = wr(a61, 2062, 115) in
  let a63 = wr(a62, 2063, 116) in
  let a64 = wr(a63, 2064, 114) in
  let a65 = wr(a64, 2065, 97) in
  let a66 = wr(a65, 2066, 116) in
  let a67 = wr(a66, 2067, 101) in
  let a68 = wr(a67, 2068, 103) in
  let a69 = wr(a68, 2069, 121) in
  let a70 = wr(a69, 2070, 61) in
  let a71 = wr(a70, 2071, 91) in
  let a72 = wr(a71, 2072, 34) in
  let a73 = wr(a72, 2073, 97) in
  let a74 = wr(a73, 2074, 112) in
  let a75 = wr(a74, 2075, 112) in
  let a76 = wr(a75, 2076, 34) in
  let a77 = wr(a76, 2077, 93) in
  wr(a77, 2078, 10);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 79) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 41, p);

fn load_t26(s:ints) -> ints =
  let a0 = wr(s, 2000, 101) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 97) in
  let a3 = wr(a2, 2003, 98) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 100) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 13) in
  let a15 = wr(a14, 2015, 10) in
  let a16 = wr(a15, 2016, 115) in
  let a17 = wr(a16, 2017, 116) in
  let a18 = wr(a17, 2018, 114) in
  let a19 = wr(a18, 2019, 105) in
  let a20 = wr(a19, 2020, 99) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 102) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 108) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 101) in
  let a30 = wr(a29, 2030, 13) in
  wr(a30, 2031, 10);

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 42, p);

fn load_t27(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 102) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 119) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 102) in
  let a28 = wr(a27, 2028, 95) in
  let a29 = wr(a28, 2029, 112) in
  let a30 = wr(a29, 2030, 111) in
  let a31 = wr(a30, 2031, 108) in
  let a32 = wr(a31, 2032, 105) in
  let a33 = wr(a32, 2033, 99) in
  let a34 = wr(a33, 2034, 121) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 61) in
  let a37 = wr(a36, 2037, 32) in
  let a38 = wr(a37, 2038, 91) in
  let a39 = wr(a38, 2039, 34) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 101) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 115) in
  let a45 = wr(a44, 2045, 34) in
  let a46 = wr(a45, 2046, 44) in
  let a47 = wr(a46, 2047, 32) in
  let a48 = wr(a47, 2048, 34) in
  let a49 = wr(a48, 2049, 98) in
  let a50 = wr(a49, 2050, 117) in
  let a51 = wr(a50, 2051, 105) in
  let a52 = wr(a51, 2052, 108) in
  let a53 = wr(a52, 2053, 100) in
  let a54 = wr(a53, 2054, 34) in
  let a55 = wr(a54, 2055, 93) in
  wr(a55, 2056, 10);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 57) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 43, p);

fn load_t28(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 111) in
  let a7 = wr(a6, 2007, 116) in
  let a8 = wr(a7, 2008, 104) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 114) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 109) in
  let a14 = wr(a13, 2014, 97) in
  let a15 = wr(a14, 2015, 120) in
  let a16 = wr(a15, 2016, 95) in
  let a17 = wr(a16, 2017, 100) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 112) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 104) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 56) in
  let a26 = wr(a25, 2026, 56) in
  wr(a26, 2027, 10);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 44, p);

fn load_t29(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 91) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 46) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 121) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 103) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 97) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 100) in
  let a32 = wr(a31, 2032, 93) in
  wr(a32, 2033, 10);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 45, p);

fn load_t30(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 98) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 103) in
  let a20 = wr(a19, 2020, 117) in
  let a21 = wr(a20, 2021, 115) in
  let a22 = wr(a21, 2022, 45) in
  let a23 = wr(a22, 2023, 107) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 121) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 61) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 49) in
  wr(a29, 2030, 10);

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 46, p);

fn load_t31(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 109) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 120) in
  let a20 = wr(a19, 2020, 95) in
  let a21 = wr(a20, 2021, 100) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 104) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 61) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 56) in
  let a30 = wr(a29, 2030, 56) in
  let a31 = wr(a30, 2031, 10) in
  let a32 = wr(a31, 2032, 109) in
  let a33 = wr(a32, 2033, 97) in
  let a34 = wr(a33, 2034, 120) in
  let a35 = wr(a34, 2035, 95) in
  let a36 = wr(a35, 2036, 100) in
  let a37 = wr(a36, 2037, 101) in
  let a38 = wr(a37, 2038, 112) in
  let a39 = wr(a38, 2039, 116) in
  let a40 = wr(a39, 2040, 104) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 61) in
  let a43 = wr(a42, 2043, 32) in
  let a44 = wr(a43, 2044, 49) in
  let a45 = wr(a44, 2045, 50) in
  let a46 = wr(a45, 2046, 48) in
  wr(a46, 2047, 10);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 48) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 47, p);

fn load_t32(s:ints) -> ints =
  let a0 = wr(s, 2000, 101) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 97) in
  let a3 = wr(a2, 2003, 98) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 100) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 10) in
  let a15 = wr(a14, 2015, 101) in
  let a16 = wr(a15, 2016, 110) in
  let a17 = wr(a16, 2017, 97) in
  let a18 = wr(a17, 2018, 98) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 100) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 102) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 108) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 101) in
  wr(a29, 2030, 10);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 48, p);

fn load_t33(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 121) in
  let a28 = wr(a27, 2028, 101) in
  let a29 = wr(a28, 2029, 115) in
  wr(a29, 2030, 10);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 49, p);

fn load_t34(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 99) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 49) in
  wr(a26, 2027, 10);

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 28) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 50, p);

fn load_t35(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 99) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 101) in
  let a30 = wr(a29, 2030, 101) in
  wr(a30, 2031, 10);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 51, p);

fn load_t36(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 108) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 45) in
  let a22 = wr(a21, 2022, 108) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 103) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 104) in
  wr(a27, 2028, 10);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 52, p);

fn load_t37(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 61) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 56) in
  let a20 = wr(a19, 2020, 56) in
  wr(a20, 2021, 10);

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 22) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 53, p);

fn load_t38(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 10) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 110) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 98) in
  let a20 = wr(a19, 2020, 108) in
  let a21 = wr(a20, 2021, 101) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 101) in
  wr(a29, 2030, 10);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 54, p);

fn load_t39(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 34) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 34) in
  wr(a32, 2033, 10);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 55, p);

fn load_t40(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 117) in
  let a30 = wr(a29, 2030, 101) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 101) in
  let a33 = wr(a32, 2033, 120) in
  let a34 = wr(a33, 2034, 116) in
  let a35 = wr(a34, 2035, 114) in
  let a36 = wr(a35, 2036, 97) in
  wr(a36, 2037, 10);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 38) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 56, p);

fn load_t41(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 13) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 117) in
  let a30 = wr(a29, 2030, 101) in
  wr(a30, 2031, 10);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 32) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 57, p);

fn load_t42(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 0) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 97) in
  let a21 = wr(a20, 2021, 98) in
  let a22 = wr(a21, 2022, 108) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 100) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 101) in
  wr(a31, 2032, 10);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 58, p);

fn load_t43(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 1) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 101) in
  wr(a31, 2032, 10);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 59, p);

fn load_t44(s:ints) -> ints =
  let a0 = wr(s, 2000, 7) in
  let a1 = wr(a0, 2001, 91) in
  let a2 = wr(a1, 2002, 116) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 111) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 46) in
  let a7 = wr(a6, 2007, 116) in
  let a8 = wr(a7, 2008, 121) in
  let a9 = wr(a8, 2009, 112) in
  let a10 = wr(a9, 2010, 101) in
  let a11 = wr(a10, 2011, 103) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 100) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 97) in
  let a21 = wr(a20, 2021, 98) in
  let a22 = wr(a21, 2022, 108) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 100) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 101) in
  wr(a31, 2032, 10);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 60, p);

fn load_t45(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 102) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 119) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 102) in
  let a28 = wr(a27, 2028, 95) in
  let a29 = wr(a28, 2029, 112) in
  let a30 = wr(a29, 2030, 111) in
  let a31 = wr(a30, 2031, 108) in
  let a32 = wr(a31, 2032, 105) in
  let a33 = wr(a32, 2033, 99) in
  let a34 = wr(a33, 2034, 121) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 61) in
  let a37 = wr(a36, 2037, 32) in
  let a38 = wr(a37, 2038, 34) in
  let a39 = wr(a38, 2039, 8) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 101) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 115) in
  let a45 = wr(a44, 2045, 34) in
  wr(a45, 2046, 10);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 47) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 61, p);

fn load_t46(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 117) in
  let a30 = wr(a29, 2030, 101) in
  let a31 = wr(a30, 2031, 27) in
  wr(a31, 2032, 10);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 62, p);

fn load_t47(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 121) in
  let a8 = wr(a7, 2008, 112) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 117) in
  let a12 = wr(a11, 2012, 97) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 100) in
  let a15 = wr(a14, 2015, 93) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 98) in
  let a21 = wr(a20, 2021, 108) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 117) in
  let a30 = wr(a29, 2030, 101) in
  let a31 = wr(a30, 2031, 127) in
  wr(a31, 2032, 10);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 63, p);

fn main(s:ints) -> ints =
  let s1 = run_t0(s) in
  let s2 = run_t1(s1) in
  let s3 = run_t2(s2) in
  let s4 = run_t3(s3) in
  let s5 = run_t4(s4) in
  let s6 = run_t5(s5) in
  let s7 = run_t6(s6) in
  let s8 = run_t7(s7) in
  let s9 = run_t8(s8) in
  let s10 = run_t9(s9) in
  let s11 = run_t10(s10) in
  let s12 = run_t11(s11) in
  let s13 = run_t12(s12) in
  let s14 = run_t13(s13) in
  let s15 = run_t14(s14) in
  let s16 = run_t15(s15) in
  let s17 = run_t16(s16) in
  let s18 = run_t17(s17) in
  let s19 = run_t18(s18) in
  let s20 = run_t19(s19) in
  let s21 = run_t20(s20) in
  let s22 = run_t21(s21) in
  let s23 = run_t22(s22) in
  let s24 = run_t23(s23) in
  let s25 = run_t24(s24) in
  let s26 = run_t25(s25) in
  let s27 = run_t26(s26) in
  let s28 = run_t27(s27) in
  let s29 = run_t28(s28) in
  let s30 = run_t29(s29) in
  let s31 = run_t30(s30) in
  let s32 = run_t31(s31) in
  let s33 = run_t32(s32) in
  let s34 = run_t33(s33) in
  let s35 = run_t34(s34) in
  let s36 = run_t35(s35) in
  let s37 = run_t36(s36) in
  let s38 = run_t37(s37) in
  let s39 = run_t38(s38) in
  let s40 = run_t39(s39) in
  let s41 = run_t40(s40) in
  let s42 = run_t41(s41) in
  let s43 = run_t42(s42) in
  let s44 = run_t43(s43) in
  let s45 = run_t44(s44) in
  let s46 = run_t45(s45) in
  let s47 = run_t46(s46) in
  let s48 = run_t47(s47) in
  let pass = rd(s48, 16) + rd(s48, 17) + rd(s48, 18) + rd(s48, 19) + rd(s48, 20) + rd(s48, 21) + rd(s48, 22) + rd(s48, 23) + rd(s48, 24) + rd(s48, 25) + rd(s48, 26) + rd(s48, 27) + rd(s48, 28) + rd(s48, 29) + rd(s48, 30) + rd(s48, 31) + rd(s48, 32) + rd(s48, 33) + rd(s48, 34) + rd(s48, 35) + rd(s48, 36) + rd(s48, 37) + rd(s48, 38) + rd(s48, 39) + rd(s48, 40) + rd(s48, 41) + rd(s48, 42) + rd(s48, 43) + rd(s48, 44) + rd(s48, 45) + rd(s48, 46) + rd(s48, 47) + rd(s48, 48) + rd(s48, 49) + rd(s48, 50) + rd(s48, 51) + rd(s48, 52) + rd(s48, 53) + rd(s48, 54) + rd(s48, 55) + rd(s48, 56) + rd(s48, 57) + rd(s48, 58) + rd(s48, 59) + rd(s48, 60) + rd(s48, 61) + rd(s48, 62) + rd(s48, 63) in
  let h0 = wr(s48, 0, 1413960260) in
  let h1 = wr(h0, 1, 1) in
  let h2 = wr(h1, 2, 0) in
  let h3 = wr(h2, 3, 48) in
  let h4 = wr(h3, 4, pass) in
  let h5 = wr(h4, 5, 48) in
  let h6 = wr(h5, 6, 12) in
  wr(h6, 7, 1);
