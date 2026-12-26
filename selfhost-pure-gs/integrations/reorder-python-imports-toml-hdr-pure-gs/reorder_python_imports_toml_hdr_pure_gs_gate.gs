fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_rpit(a:int, b:int, ln:int) -> int = (ln == 27 && a == 104577 && b == 82797) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 9 && a == 920723 && b == 267242) ? 1 :
  (ln == 9 && a == 294634 && b == 796846) ? 2 :
  (ln == 9 && a == 668548 && b == 326447) ? 4 :
  (ln == 9 && a == 42459 && b == 856051) ? 8 :
  (ln == 10 && a == 225908 && b == 395043) ? 16 :
  (ln == 10 && a == 599822 && b == 924647) ? 32 :
  (ln == 10 && a == 973736 && b == 454248) ? 64 :
  (ln == 23 && a == 336894 && b == 310284) ? 128 :
  (ln == 10 && a == 121743 && b == 750245) ? 256 :
  (ln == 10 && a == 487081 && b == 471485) ? 512 :
  (ln == 13 && a == 202298 && b == 120607) ? 1024 :
  (ln == 14 && a == 754555 && b == 659153) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 1 || bit == 2 || bit == 4 || bit == 8 || bit == 16 || bit == 32 || bit == 64) ? 1 : 0;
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
  (is_sec_rpit(a, b, ln) == 0) ? set_err(s, 4) :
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  wr(a45, 2046, 10);

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 47) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 55) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 102) in
  let a43 = wr(a42, 2043, 97) in
  let a44 = wr(a43, 2044, 108) in
  let a45 = wr(a44, 2045, 115) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 56) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  wr(a45, 2046, 10);

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 47) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 57) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 102) in
  let a43 = wr(a42, 2043, 97) in
  let a44 = wr(a43, 2044, 108) in
  let a45 = wr(a44, 2045, 115) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 49) in
  let a34 = wr(a33, 2034, 48) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 49) in
  let a34 = wr(a33, 2034, 49) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 102) in
  let a44 = wr(a43, 2044, 97) in
  let a45 = wr(a44, 2045, 108) in
  let a46 = wr(a45, 2046, 115) in
  let a47 = wr(a46, 2047, 101) in
  wr(a47, 2048, 10);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 49) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 49) in
  let a34 = wr(a33, 2034, 50) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 97) in
  let a31 = wr(a30, 2031, 112) in
  let a32 = wr(a31, 2032, 112) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 105) in
  let a35 = wr(a34, 2035, 99) in
  let a36 = wr(a35, 2036, 97) in
  let a37 = wr(a36, 2037, 116) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 111) in
  let a40 = wr(a39, 2040, 110) in
  let a41 = wr(a40, 2041, 45) in
  let a42 = wr(a41, 2042, 100) in
  let a43 = wr(a42, 2043, 105) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 99) in
  let a47 = wr(a46, 2047, 116) in
  let a48 = wr(a47, 2048, 111) in
  let a49 = wr(a48, 2049, 114) in
  let a50 = wr(a49, 2050, 105) in
  let a51 = wr(a50, 2051, 101) in
  let a52 = wr(a51, 2052, 115) in
  let a53 = wr(a52, 2053, 32) in
  let a54 = wr(a53, 2054, 61) in
  let a55 = wr(a54, 2055, 32) in
  let a56 = wr(a55, 2056, 91) in
  let a57 = wr(a56, 2057, 34) in
  let a58 = wr(a57, 2058, 46) in
  let a59 = wr(a58, 2059, 34) in
  let a60 = wr(a59, 2060, 44) in
  let a61 = wr(a60, 2061, 32) in
  let a62 = wr(a61, 2062, 34) in
  let a63 = wr(a62, 2063, 115) in
  let a64 = wr(a63, 2064, 114) in
  let a65 = wr(a64, 2065, 99) in
  let a66 = wr(a65, 2066, 34) in
  let a67 = wr(a66, 2067, 93) in
  wr(a67, 2068, 10);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 69) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 115) in
  let a33 = wr(a32, 2033, 101) in
  let a34 = wr(a33, 2034, 112) in
  let a35 = wr(a34, 2035, 97) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 97) in
  let a38 = wr(a37, 2038, 116) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 91) in
  let a44 = wr(a43, 2044, 34) in
  let a45 = wr(a44, 2045, 102) in
  let a46 = wr(a45, 2046, 111) in
  let a47 = wr(a46, 2047, 111) in
  let a48 = wr(a47, 2048, 34) in
  let a49 = wr(a48, 2049, 93) in
  wr(a49, 2050, 10);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 51) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 97) in
  let a31 = wr(a30, 2031, 100) in
  let a32 = wr(a31, 2032, 100) in
  let a33 = wr(a32, 2033, 45) in
  let a34 = wr(a33, 2034, 105) in
  let a35 = wr(a34, 2035, 109) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 111) in
  let a38 = wr(a37, 2038, 114) in
  let a39 = wr(a38, 2039, 116) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 91) in
  let a44 = wr(a43, 2044, 34) in
  let a45 = wr(a44, 2045, 102) in
  let a46 = wr(a45, 2046, 114) in
  let a47 = wr(a46, 2047, 111) in
  let a48 = wr(a47, 2048, 109) in
  let a49 = wr(a48, 2049, 32) in
  let a50 = wr(a49, 2050, 95) in
  let a51 = wr(a50, 2051, 95) in
  let a52 = wr(a51, 2052, 102) in
  let a53 = wr(a52, 2053, 117) in
  let a54 = wr(a53, 2054, 116) in
  let a55 = wr(a54, 2055, 117) in
  let a56 = wr(a55, 2056, 114) in
  let a57 = wr(a56, 2057, 101) in
  let a58 = wr(a57, 2058, 95) in
  let a59 = wr(a58, 2059, 95) in
  let a60 = wr(a59, 2060, 32) in
  let a61 = wr(a60, 2061, 105) in
  let a62 = wr(a61, 2062, 109) in
  let a63 = wr(a62, 2063, 112) in
  let a64 = wr(a63, 2064, 111) in
  let a65 = wr(a64, 2065, 114) in
  let a66 = wr(a65, 2066, 116) in
  let a67 = wr(a66, 2067, 32) in
  let a68 = wr(a67, 2068, 97) in
  let a69 = wr(a68, 2069, 110) in
  let a70 = wr(a69, 2070, 110) in
  let a71 = wr(a70, 2071, 111) in
  let a72 = wr(a71, 2072, 116) in
  let a73 = wr(a72, 2073, 97) in
  let a74 = wr(a73, 2074, 116) in
  let a75 = wr(a74, 2075, 105) in
  let a76 = wr(a75, 2076, 111) in
  let a77 = wr(a76, 2077, 110) in
  let a78 = wr(a77, 2078, 115) in
  let a79 = wr(a78, 2079, 34) in
  let a80 = wr(a79, 2080, 93) in
  wr(a80, 2081, 10);

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 82) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 109) in
  let a33 = wr(a32, 2033, 111) in
  let a34 = wr(a33, 2034, 118) in
  let a35 = wr(a34, 2035, 101) in
  let a36 = wr(a35, 2036, 45) in
  let a37 = wr(a36, 2037, 105) in
  let a38 = wr(a37, 2038, 109) in
  let a39 = wr(a38, 2039, 112) in
  let a40 = wr(a39, 2040, 111) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 32) in
  let a44 = wr(a43, 2044, 61) in
  let a45 = wr(a44, 2045, 32) in
  let a46 = wr(a45, 2046, 91) in
  let a47 = wr(a46, 2047, 34) in
  let a48 = wr(a47, 2048, 102) in
  let a49 = wr(a48, 2049, 114) in
  let a50 = wr(a49, 2050, 111) in
  let a51 = wr(a50, 2051, 109) in
  let a52 = wr(a51, 2052, 32) in
  let a53 = wr(a52, 2053, 95) in
  let a54 = wr(a53, 2054, 95) in
  let a55 = wr(a54, 2055, 102) in
  let a56 = wr(a55, 2056, 117) in
  let a57 = wr(a56, 2057, 116) in
  let a58 = wr(a57, 2058, 117) in
  let a59 = wr(a58, 2059, 114) in
  let a60 = wr(a59, 2060, 101) in
  let a61 = wr(a60, 2061, 95) in
  let a62 = wr(a61, 2062, 95) in
  let a63 = wr(a62, 2063, 32) in
  let a64 = wr(a63, 2064, 105) in
  let a65 = wr(a64, 2065, 109) in
  let a66 = wr(a65, 2066, 112) in
  let a67 = wr(a66, 2067, 111) in
  let a68 = wr(a67, 2068, 114) in
  let a69 = wr(a68, 2069, 116) in
  let a70 = wr(a69, 2070, 32) in
  let a71 = wr(a70, 2071, 117) in
  let a72 = wr(a71, 2072, 110) in
  let a73 = wr(a72, 2073, 105) in
  let a74 = wr(a73, 2074, 99) in
  let a75 = wr(a74, 2075, 111) in
  let a76 = wr(a75, 2076, 100) in
  let a77 = wr(a76, 2077, 101) in
  let a78 = wr(a77, 2078, 95) in
  let a79 = wr(a78, 2079, 108) in
  let a80 = wr(a79, 2080, 105) in
  let a81 = wr(a80, 2081, 116) in
  let a82 = wr(a81, 2082, 101) in
  let a83 = wr(a82, 2083, 114) in
  let a84 = wr(a83, 2084, 97) in
  let a85 = wr(a84, 2085, 108) in
  let a86 = wr(a85, 2086, 115) in
  let a87 = wr(a86, 2087, 34) in
  let a88 = wr(a87, 2088, 93) in
  wr(a88, 2089, 10);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 90) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 112) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 97) in
  let a35 = wr(a34, 2035, 99) in
  let a36 = wr(a35, 2036, 101) in
  let a37 = wr(a36, 2037, 45) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 109) in
  let a40 = wr(a39, 2040, 112) in
  let a41 = wr(a40, 2041, 111) in
  let a42 = wr(a41, 2042, 114) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 32) in
  let a45 = wr(a44, 2045, 61) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 91) in
  let a48 = wr(a47, 2048, 34) in
  let a49 = wr(a48, 2049, 97) in
  let a50 = wr(a49, 2050, 61) in
  let a51 = wr(a50, 2051, 98) in
  let a52 = wr(a51, 2052, 34) in
  let a53 = wr(a52, 2053, 93) in
  wr(a53, 2054, 10);

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 55) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 102) in
  let a43 = wr(a42, 2043, 97) in
  let a44 = wr(a43, 2044, 108) in
  let a45 = wr(a44, 2045, 115) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 49) in
  let a34 = wr(a33, 2034, 48) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 102) in
  let a44 = wr(a43, 2044, 97) in
  let a45 = wr(a44, 2045, 108) in
  let a46 = wr(a45, 2046, 115) in
  let a47 = wr(a46, 2047, 101) in
  wr(a47, 2048, 10);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 49) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 49) in
  let a34 = wr(a33, 2034, 50) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 102) in
  let a44 = wr(a43, 2044, 97) in
  let a45 = wr(a44, 2045, 108) in
  let a46 = wr(a45, 2046, 115) in
  let a47 = wr(a46, 2047, 101) in
  wr(a47, 2048, 10);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 49) in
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
  let a23 = wr(a22, 2023, 114) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 111) in
  let a26 = wr(a25, 2026, 114) in
  let a27 = wr(a26, 2027, 100) in
  let a28 = wr(a27, 2028, 101) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 45) in
  let a31 = wr(a30, 2031, 112) in
  let a32 = wr(a31, 2032, 121) in
  let a33 = wr(a32, 2033, 116) in
  let a34 = wr(a33, 2034, 104) in
  let a35 = wr(a34, 2035, 111) in
  let a36 = wr(a35, 2036, 110) in
  let a37 = wr(a36, 2037, 45) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 109) in
  let a40 = wr(a39, 2040, 112) in
  let a41 = wr(a40, 2041, 111) in
  let a42 = wr(a41, 2042, 114) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 115) in
  let a45 = wr(a44, 2045, 93) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 35) in
  let a48 = wr(a47, 2048, 32) in
  let a49 = wr(a48, 2049, 105) in
  let a50 = wr(a49, 2050, 110) in
  let a51 = wr(a50, 2051, 108) in
  let a52 = wr(a51, 2052, 105) in
  let a53 = wr(a52, 2053, 110) in
  let a54 = wr(a53, 2054, 101) in
  let a55 = wr(a54, 2055, 10) in
  let a56 = wr(a55, 2056, 112) in
  let a57 = wr(a56, 2057, 121) in
  let a58 = wr(a57, 2058, 51) in
  let a59 = wr(a58, 2059, 56) in
  let a60 = wr(a59, 2060, 45) in
  let a61 = wr(a60, 2061, 112) in
  let a62 = wr(a61, 2062, 108) in
  let a63 = wr(a62, 2063, 117) in
  let a64 = wr(a63, 2064, 115) in
  let a65 = wr(a64, 2065, 32) in
  let a66 = wr(a65, 2066, 61) in
  let a67 = wr(a66, 2067, 32) in
  let a68 = wr(a67, 2068, 116) in
  let a69 = wr(a68, 2069, 114) in
  let a70 = wr(a69, 2070, 117) in
  let a71 = wr(a70, 2071, 101) in
  let a72 = wr(a71, 2072, 32) in
  let a73 = wr(a72, 2073, 35) in
  let a74 = wr(a73, 2074, 32) in
  let a75 = wr(a74, 2075, 111) in
  let a76 = wr(a75, 2076, 107) in
  wr(a76, 2077, 10);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 78) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 13) in
  let a30 = wr(a29, 2030, 10) in
  let a31 = wr(a30, 2031, 112) in
  let a32 = wr(a31, 2032, 121) in
  let a33 = wr(a32, 2033, 51) in
  let a34 = wr(a33, 2034, 54) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  let a47 = wr(a46, 2047, 13) in
  let a48 = wr(a47, 2048, 10) in
  let a49 = wr(a48, 2049, 112) in
  let a50 = wr(a49, 2050, 121) in
  let a51 = wr(a50, 2051, 51) in
  let a52 = wr(a51, 2052, 55) in
  let a53 = wr(a52, 2053, 45) in
  let a54 = wr(a53, 2054, 112) in
  let a55 = wr(a54, 2055, 108) in
  let a56 = wr(a55, 2056, 117) in
  let a57 = wr(a56, 2057, 115) in
  let a58 = wr(a57, 2058, 32) in
  let a59 = wr(a58, 2059, 61) in
  let a60 = wr(a59, 2060, 32) in
  let a61 = wr(a60, 2061, 102) in
  let a62 = wr(a61, 2062, 97) in
  let a63 = wr(a62, 2063, 108) in
  let a64 = wr(a63, 2064, 115) in
  let a65 = wr(a64, 2065, 101) in
  let a66 = wr(a65, 2066, 13) in
  wr(a66, 2067, 10);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 68) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 32, p);

fn load_t17(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 121) in
  let a2 = wr(a1, 2002, 51) in
  let a3 = wr(a2, 2003, 49) in
  let a4 = wr(a3, 2004, 48) in
  let a5 = wr(a4, 2005, 45) in
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 108) in
  let a8 = wr(a7, 2008, 117) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 117) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 112) in
  let a19 = wr(a18, 2019, 121) in
  let a20 = wr(a19, 2020, 51) in
  let a21 = wr(a20, 2021, 49) in
  let a22 = wr(a21, 2022, 49) in
  let a23 = wr(a22, 2023, 45) in
  let a24 = wr(a23, 2024, 112) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 117) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 102) in
  let a32 = wr(a31, 2032, 97) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 115) in
  let a35 = wr(a34, 2035, 101) in
  wr(a35, 2036, 10);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 37) in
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
  let a8 = wr(a7, 2008, 114) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 111) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 100) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 45) in
  let a16 = wr(a15, 2016, 112) in
  let a17 = wr(a16, 2017, 121) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 104) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 110) in
  let a22 = wr(a21, 2022, 45) in
  let a23 = wr(a22, 2023, 105) in
  let a24 = wr(a23, 2024, 109) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 111) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 115) in
  let a30 = wr(a29, 2030, 93) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 32) in
  let a33 = wr(a32, 2033, 10) in
  let a34 = wr(a33, 2034, 9) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 121) in
  let a37 = wr(a36, 2037, 51) in
  let a38 = wr(a37, 2038, 57) in
  let a39 = wr(a38, 2039, 45) in
  let a40 = wr(a39, 2040, 112) in
  let a41 = wr(a40, 2041, 108) in
  let a42 = wr(a41, 2042, 117) in
  let a43 = wr(a42, 2043, 115) in
  let a44 = wr(a43, 2044, 9) in
  let a45 = wr(a44, 2045, 61) in
  let a46 = wr(a45, 2046, 9) in
  let a47 = wr(a46, 2047, 102) in
  let a48 = wr(a47, 2048, 97) in
  let a49 = wr(a48, 2049, 108) in
  let a50 = wr(a49, 2050, 115) in
  let a51 = wr(a50, 2051, 101) in
  wr(a51, 2052, 10);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 53) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 61) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 117) in
  let a43 = wr(a42, 2043, 101) in
  let a44 = wr(a43, 2044, 10) in
  let a45 = wr(a44, 2045, 112) in
  let a46 = wr(a45, 2046, 121) in
  let a47 = wr(a46, 2047, 51) in
  let a48 = wr(a47, 2048, 55) in
  let a49 = wr(a48, 2049, 45) in
  let a50 = wr(a49, 2050, 112) in
  let a51 = wr(a50, 2051, 108) in
  let a52 = wr(a51, 2052, 117) in
  let a53 = wr(a52, 2053, 115) in
  let a54 = wr(a53, 2054, 61) in
  let a55 = wr(a54, 2055, 102) in
  let a56 = wr(a55, 2056, 97) in
  let a57 = wr(a56, 2057, 108) in
  let a58 = wr(a57, 2058, 115) in
  let a59 = wr(a58, 2059, 101) in
  wr(a59, 2060, 10);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 61) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 61) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 117) in
  let a43 = wr(a42, 2043, 101) in
  let a44 = wr(a43, 2044, 10) in
  let a45 = wr(a44, 2045, 112) in
  let a46 = wr(a45, 2046, 121) in
  let a47 = wr(a46, 2047, 51) in
  let a48 = wr(a47, 2048, 55) in
  let a49 = wr(a48, 2049, 45) in
  let a50 = wr(a49, 2050, 112) in
  let a51 = wr(a50, 2051, 108) in
  let a52 = wr(a51, 2052, 117) in
  let a53 = wr(a52, 2053, 115) in
  let a54 = wr(a53, 2054, 61) in
  let a55 = wr(a54, 2055, 116) in
  let a56 = wr(a55, 2056, 114) in
  let a57 = wr(a56, 2057, 117) in
  let a58 = wr(a57, 2058, 101) in
  let a59 = wr(a58, 2059, 10) in
  let a60 = wr(a59, 2060, 112) in
  let a61 = wr(a60, 2061, 121) in
  let a62 = wr(a61, 2062, 51) in
  let a63 = wr(a62, 2063, 56) in
  let a64 = wr(a63, 2064, 45) in
  let a65 = wr(a64, 2065, 112) in
  let a66 = wr(a65, 2066, 108) in
  let a67 = wr(a66, 2067, 117) in
  let a68 = wr(a67, 2068, 115) in
  let a69 = wr(a68, 2069, 61) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 57) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 61) in
  let a40 = wr(a39, 2040, 102) in
  let a41 = wr(a40, 2041, 97) in
  let a42 = wr(a41, 2042, 108) in
  let a43 = wr(a42, 2043, 115) in
  let a44 = wr(a43, 2044, 101) in
  let a45 = wr(a44, 2045, 10) in
  let a46 = wr(a45, 2046, 112) in
  let a47 = wr(a46, 2047, 121) in
  let a48 = wr(a47, 2048, 51) in
  let a49 = wr(a48, 2049, 49) in
  let a50 = wr(a49, 2050, 48) in
  let a51 = wr(a50, 2051, 45) in
  let a52 = wr(a51, 2052, 112) in
  let a53 = wr(a52, 2053, 108) in
  let a54 = wr(a53, 2054, 117) in
  let a55 = wr(a54, 2055, 115) in
  let a56 = wr(a55, 2056, 61) in
  let a57 = wr(a56, 2057, 116) in
  let a58 = wr(a57, 2058, 114) in
  let a59 = wr(a58, 2059, 117) in
  let a60 = wr(a59, 2060, 101) in
  let a61 = wr(a60, 2061, 10) in
  let a62 = wr(a61, 2062, 112) in
  let a63 = wr(a62, 2063, 121) in
  let a64 = wr(a63, 2064, 51) in
  let a65 = wr(a64, 2065, 49) in
  let a66 = wr(a65, 2066, 49) in
  let a67 = wr(a66, 2067, 45) in
  let a68 = wr(a67, 2068, 112) in
  let a69 = wr(a68, 2069, 108) in
  let a70 = wr(a69, 2070, 117) in
  let a71 = wr(a70, 2071, 115) in
  let a72 = wr(a71, 2072, 61) in
  let a73 = wr(a72, 2073, 102) in
  let a74 = wr(a73, 2074, 97) in
  let a75 = wr(a74, 2075, 108) in
  let a76 = wr(a75, 2076, 115) in
  let a77 = wr(a76, 2077, 101) in
  wr(a77, 2078, 10);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 79) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 115) in
  let a33 = wr(a32, 2033, 101) in
  let a34 = wr(a33, 2034, 112) in
  let a35 = wr(a34, 2035, 97) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 97) in
  let a38 = wr(a37, 2038, 116) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 91) in
  let a42 = wr(a41, 2042, 34) in
  let a43 = wr(a42, 2043, 112) in
  let a44 = wr(a43, 2044, 107) in
  let a45 = wr(a44, 2045, 103) in
  let a46 = wr(a45, 2046, 34) in
  let a47 = wr(a46, 2047, 93) in
  let a48 = wr(a47, 2048, 10) in
  let a49 = wr(a48, 2049, 97) in
  let a50 = wr(a49, 2050, 100) in
  let a51 = wr(a50, 2051, 100) in
  let a52 = wr(a51, 2052, 45) in
  let a53 = wr(a52, 2053, 105) in
  let a54 = wr(a53, 2054, 109) in
  let a55 = wr(a54, 2055, 112) in
  let a56 = wr(a55, 2056, 111) in
  let a57 = wr(a56, 2057, 114) in
  let a58 = wr(a57, 2058, 116) in
  let a59 = wr(a58, 2059, 61) in
  let a60 = wr(a59, 2060, 91) in
  let a61 = wr(a60, 2061, 34) in
  let a62 = wr(a61, 2062, 97) in
  let a63 = wr(a62, 2063, 34) in
  let a64 = wr(a63, 2064, 93) in
  let a65 = wr(a64, 2065, 10) in
  let a66 = wr(a65, 2066, 114) in
  let a67 = wr(a66, 2067, 101) in
  let a68 = wr(a67, 2068, 109) in
  let a69 = wr(a68, 2069, 111) in
  let a70 = wr(a69, 2070, 118) in
  let a71 = wr(a70, 2071, 101) in
  let a72 = wr(a71, 2072, 45) in
  let a73 = wr(a72, 2073, 105) in
  let a74 = wr(a73, 2074, 109) in
  let a75 = wr(a74, 2075, 112) in
  let a76 = wr(a75, 2076, 111) in
  let a77 = wr(a76, 2077, 114) in
  let a78 = wr(a77, 2078, 116) in
  let a79 = wr(a78, 2079, 61) in
  let a80 = wr(a79, 2080, 91) in
  let a81 = wr(a80, 2081, 34) in
  let a82 = wr(a81, 2082, 98) in
  let a83 = wr(a82, 2083, 34) in
  let a84 = wr(a83, 2084, 93) in
  let a85 = wr(a84, 2085, 10) in
  let a86 = wr(a85, 2086, 112) in
  let a87 = wr(a86, 2087, 121) in
  let a88 = wr(a87, 2088, 51) in
  let a89 = wr(a88, 2089, 49) in
  let a90 = wr(a89, 2090, 50) in
  let a91 = wr(a90, 2091, 45) in
  let a92 = wr(a91, 2092, 112) in
  let a93 = wr(a92, 2093, 108) in
  let a94 = wr(a93, 2094, 117) in
  let a95 = wr(a94, 2095, 115) in
  let a96 = wr(a95, 2096, 61) in
  let a97 = wr(a96, 2097, 116) in
  let a98 = wr(a97, 2098, 114) in
  let a99 = wr(a98, 2099, 117) in
  wr(a99, 2100, 101);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 101) in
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
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 111) in
  let a24 = wr(a23, 2024, 114) in
  let a25 = wr(a24, 2025, 100) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 45) in
  let a29 = wr(a28, 2029, 112) in
  let a30 = wr(a29, 2030, 121) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 104) in
  let a33 = wr(a32, 2033, 111) in
  let a34 = wr(a33, 2034, 110) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 105) in
  let a37 = wr(a36, 2037, 109) in
  let a38 = wr(a37, 2038, 112) in
  let a39 = wr(a38, 2039, 111) in
  let a40 = wr(a39, 2040, 114) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 93) in
  let a44 = wr(a43, 2044, 10) in
  let a45 = wr(a44, 2045, 35) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 97) in
  let a48 = wr(a47, 2048, 110) in
  let a49 = wr(a48, 2049, 111) in
  let a50 = wr(a49, 2050, 116) in
  let a51 = wr(a50, 2051, 104) in
  let a52 = wr(a51, 2052, 101) in
  let a53 = wr(a52, 2053, 114) in
  wr(a53, 2054, 10);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 55) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 109) in
  let a33 = wr(a32, 2033, 111) in
  let a34 = wr(a33, 2034, 118) in
  let a35 = wr(a34, 2035, 101) in
  let a36 = wr(a35, 2036, 45) in
  let a37 = wr(a36, 2037, 105) in
  let a38 = wr(a37, 2038, 109) in
  let a39 = wr(a38, 2039, 112) in
  let a40 = wr(a39, 2040, 111) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 61) in
  let a44 = wr(a43, 2044, 91) in
  let a45 = wr(a44, 2045, 34) in
  let a46 = wr(a45, 2046, 111) in
  let a47 = wr(a46, 2047, 108) in
  let a48 = wr(a47, 2048, 100) in
  let a49 = wr(a48, 2049, 34) in
  let a50 = wr(a49, 2050, 93) in
  let a51 = wr(a50, 2051, 10) in
  let a52 = wr(a51, 2052, 114) in
  let a53 = wr(a52, 2053, 101) in
  let a54 = wr(a53, 2054, 112) in
  let a55 = wr(a54, 2055, 108) in
  let a56 = wr(a55, 2056, 97) in
  let a57 = wr(a56, 2057, 99) in
  let a58 = wr(a57, 2058, 101) in
  let a59 = wr(a58, 2059, 45) in
  let a60 = wr(a59, 2060, 105) in
  let a61 = wr(a60, 2061, 109) in
  let a62 = wr(a61, 2062, 112) in
  let a63 = wr(a62, 2063, 111) in
  let a64 = wr(a63, 2064, 114) in
  let a65 = wr(a64, 2065, 116) in
  let a66 = wr(a65, 2066, 61) in
  let a67 = wr(a66, 2067, 91) in
  let a68 = wr(a67, 2068, 34) in
  let a69 = wr(a68, 2069, 120) in
  let a70 = wr(a69, 2070, 61) in
  let a71 = wr(a70, 2071, 121) in
  let a72 = wr(a71, 2072, 34) in
  let a73 = wr(a72, 2073, 93) in
  wr(a73, 2074, 10);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 75) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 2) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 41, p);

fn load_t26(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 121) in
  let a2 = wr(a1, 2002, 51) in
  let a3 = wr(a2, 2003, 56) in
  let a4 = wr(a3, 2004, 45) in
  let a5 = wr(a4, 2005, 112) in
  let a6 = wr(a5, 2006, 108) in
  let a7 = wr(a6, 2007, 117) in
  let a8 = wr(a7, 2008, 115) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 61) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 116) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 117) in
  let a15 = wr(a14, 2015, 101) in
  let a16 = wr(a15, 2016, 13) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 112) in
  let a19 = wr(a18, 2019, 121) in
  let a20 = wr(a19, 2020, 51) in
  let a21 = wr(a20, 2021, 57) in
  let a22 = wr(a21, 2022, 45) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 108) in
  let a25 = wr(a24, 2025, 117) in
  let a26 = wr(a25, 2026, 115) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 61) in
  let a29 = wr(a28, 2029, 32) in
  let a30 = wr(a29, 2030, 102) in
  let a31 = wr(a30, 2031, 97) in
  let a32 = wr(a31, 2032, 108) in
  let a33 = wr(a32, 2033, 115) in
  let a34 = wr(a33, 2034, 101) in
  let a35 = wr(a34, 2035, 13) in
  wr(a35, 2036, 10);

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 37) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 97) in
  let a31 = wr(a30, 2031, 112) in
  let a32 = wr(a31, 2032, 112) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 105) in
  let a35 = wr(a34, 2035, 99) in
  let a36 = wr(a35, 2036, 97) in
  let a37 = wr(a36, 2037, 116) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 111) in
  let a40 = wr(a39, 2040, 110) in
  let a41 = wr(a40, 2041, 45) in
  let a42 = wr(a41, 2042, 100) in
  let a43 = wr(a42, 2043, 105) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 99) in
  let a47 = wr(a46, 2047, 116) in
  let a48 = wr(a47, 2048, 111) in
  let a49 = wr(a48, 2049, 114) in
  let a50 = wr(a49, 2050, 105) in
  let a51 = wr(a50, 2051, 101) in
  let a52 = wr(a51, 2052, 115) in
  let a53 = wr(a52, 2053, 32) in
  let a54 = wr(a53, 2054, 61) in
  let a55 = wr(a54, 2055, 32) in
  let a56 = wr(a55, 2056, 91) in
  let a57 = wr(a56, 2057, 34) in
  let a58 = wr(a57, 2058, 115) in
  let a59 = wr(a58, 2059, 114) in
  let a60 = wr(a59, 2060, 99) in
  let a61 = wr(a60, 2061, 34) in
  let a62 = wr(a61, 2062, 44) in
  let a63 = wr(a62, 2063, 32) in
  let a64 = wr(a63, 2064, 34) in
  let a65 = wr(a64, 2065, 108) in
  let a66 = wr(a65, 2066, 105) in
  let a67 = wr(a66, 2067, 98) in
  let a68 = wr(a67, 2068, 34) in
  let a69 = wr(a68, 2069, 93) in
  wr(a69, 2070, 10);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 71) in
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
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 121) in
  let a15 = wr(a14, 2015, 51) in
  let a16 = wr(a15, 2016, 54) in
  let a17 = wr(a16, 2017, 45) in
  let a18 = wr(a17, 2018, 112) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 117) in
  let a21 = wr(a20, 2021, 115) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 116) in
  let a26 = wr(a25, 2026, 114) in
  let a27 = wr(a26, 2027, 117) in
  let a28 = wr(a27, 2028, 101) in
  wr(a28, 2029, 10);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 30) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 91) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 111) in
  let a33 = wr(a32, 2033, 111) in
  let a34 = wr(a33, 2034, 108) in
  let a35 = wr(a34, 2035, 46) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 101) in
  let a38 = wr(a37, 2038, 111) in
  let a39 = wr(a38, 2039, 114) in
  let a40 = wr(a39, 2040, 100) in
  let a41 = wr(a40, 2041, 101) in
  let a42 = wr(a41, 2042, 114) in
  let a43 = wr(a42, 2043, 45) in
  let a44 = wr(a43, 2044, 112) in
  let a45 = wr(a44, 2045, 121) in
  let a46 = wr(a45, 2046, 116) in
  let a47 = wr(a46, 2047, 104) in
  let a48 = wr(a47, 2048, 111) in
  let a49 = wr(a48, 2049, 110) in
  let a50 = wr(a49, 2050, 45) in
  let a51 = wr(a50, 2051, 105) in
  let a52 = wr(a51, 2052, 109) in
  let a53 = wr(a52, 2053, 112) in
  let a54 = wr(a53, 2054, 111) in
  let a55 = wr(a54, 2055, 114) in
  let a56 = wr(a55, 2056, 116) in
  let a57 = wr(a56, 2057, 115) in
  let a58 = wr(a57, 2058, 93) in
  wr(a58, 2059, 10);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 60) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 98) in
  let a31 = wr(a30, 2031, 111) in
  let a32 = wr(a31, 2032, 103) in
  let a33 = wr(a32, 2033, 117) in
  let a34 = wr(a33, 2034, 115) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 107) in
  let a37 = wr(a36, 2037, 101) in
  let a38 = wr(a37, 2038, 121) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 49) in
  wr(a42, 2043, 10);

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 44) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 10) in
  let a47 = wr(a46, 2047, 112) in
  let a48 = wr(a47, 2048, 121) in
  let a49 = wr(a48, 2049, 51) in
  let a50 = wr(a49, 2050, 54) in
  let a51 = wr(a50, 2051, 45) in
  let a52 = wr(a51, 2052, 112) in
  let a53 = wr(a52, 2053, 108) in
  let a54 = wr(a53, 2054, 117) in
  let a55 = wr(a54, 2055, 115) in
  let a56 = wr(a55, 2056, 32) in
  let a57 = wr(a56, 2057, 61) in
  let a58 = wr(a57, 2058, 32) in
  let a59 = wr(a58, 2059, 102) in
  let a60 = wr(a59, 2060, 97) in
  let a61 = wr(a60, 2061, 108) in
  let a62 = wr(a61, 2062, 115) in
  let a63 = wr(a62, 2063, 101) in
  wr(a63, 2064, 10);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 65) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = 1 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 47, p);

fn load_t32(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 121) in
  let a2 = wr(a1, 2002, 51) in
  let a3 = wr(a2, 2003, 49) in
  let a4 = wr(a3, 2004, 48) in
  let a5 = wr(a4, 2005, 45) in
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 108) in
  let a8 = wr(a7, 2008, 117) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 117) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 112) in
  let a19 = wr(a18, 2019, 121) in
  let a20 = wr(a19, 2020, 51) in
  let a21 = wr(a20, 2021, 49) in
  let a22 = wr(a21, 2022, 48) in
  let a23 = wr(a22, 2023, 45) in
  let a24 = wr(a23, 2024, 112) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 117) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 102) in
  let a32 = wr(a31, 2032, 97) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 115) in
  let a35 = wr(a34, 2035, 101) in
  wr(a35, 2036, 10);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 37) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 55) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 121) in
  let a43 = wr(a42, 2043, 101) in
  let a44 = wr(a43, 2044, 115) in
  wr(a44, 2045, 10);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 46) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 56) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 49) in
  wr(a42, 2043, 10);

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 44) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 57) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 49) in
  let a34 = wr(a33, 2034, 48) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  wr(a39, 2040, 10);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 41) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 61) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 116) in
  let a33 = wr(a32, 2033, 114) in
  let a34 = wr(a33, 2034, 117) in
  let a35 = wr(a34, 2035, 101) in
  wr(a35, 2036, 10);

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 37) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 10) in
  let a29 = wr(a28, 2029, 112) in
  let a30 = wr(a29, 2030, 121) in
  let a31 = wr(a30, 2031, 51) in
  let a32 = wr(a31, 2032, 54) in
  let a33 = wr(a32, 2033, 45) in
  let a34 = wr(a33, 2034, 112) in
  let a35 = wr(a34, 2035, 108) in
  let a36 = wr(a35, 2036, 117) in
  let a37 = wr(a36, 2037, 115) in
  let a38 = wr(a37, 2038, 32) in
  let a39 = wr(a38, 2039, 61) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 114) in
  let a43 = wr(a42, 2043, 117) in
  let a44 = wr(a43, 2044, 101) in
  wr(a44, 2045, 10);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 46) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 34) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  let a47 = wr(a46, 2047, 34) in
  wr(a47, 2048, 10);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 49) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 101) in
  let a48 = wr(a47, 2048, 120) in
  let a49 = wr(a48, 2049, 116) in
  let a50 = wr(a49, 2050, 114) in
  let a51 = wr(a50, 2051, 97) in
  wr(a51, 2052, 10);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 53) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 13) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  wr(a45, 2046, 10);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 47) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 0) in
  let a31 = wr(a30, 2031, 112) in
  let a32 = wr(a31, 2032, 121) in
  let a33 = wr(a32, 2033, 51) in
  let a34 = wr(a33, 2034, 54) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 1) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 48) in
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
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 101) in
  let a9 = wr(a8, 2009, 111) in
  let a10 = wr(a9, 2010, 114) in
  let a11 = wr(a10, 2011, 100) in
  let a12 = wr(a11, 2012, 101) in
  let a13 = wr(a12, 2013, 114) in
  let a14 = wr(a13, 2014, 45) in
  let a15 = wr(a14, 2015, 112) in
  let a16 = wr(a15, 2016, 121) in
  let a17 = wr(a16, 2017, 116) in
  let a18 = wr(a17, 2018, 104) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 110) in
  let a21 = wr(a20, 2021, 45) in
  let a22 = wr(a21, 2022, 105) in
  let a23 = wr(a22, 2023, 109) in
  let a24 = wr(a23, 2024, 112) in
  let a25 = wr(a24, 2025, 111) in
  let a26 = wr(a25, 2026, 114) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 93) in
  let a30 = wr(a29, 2030, 10) in
  let a31 = wr(a30, 2031, 112) in
  let a32 = wr(a31, 2032, 121) in
  let a33 = wr(a32, 2033, 51) in
  let a34 = wr(a33, 2034, 54) in
  let a35 = wr(a34, 2035, 45) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 116) in
  let a44 = wr(a43, 2044, 114) in
  let a45 = wr(a44, 2045, 117) in
  let a46 = wr(a45, 2046, 101) in
  wr(a46, 2047, 10);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 115) in
  let a33 = wr(a32, 2033, 101) in
  let a34 = wr(a33, 2034, 112) in
  let a35 = wr(a34, 2035, 97) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 97) in
  let a38 = wr(a37, 2038, 116) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 32) in
  let a41 = wr(a40, 2041, 61) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 34) in
  let a44 = wr(a43, 2044, 8) in
  let a45 = wr(a44, 2045, 102) in
  let a46 = wr(a45, 2046, 111) in
  let a47 = wr(a46, 2047, 111) in
  let a48 = wr(a47, 2048, 34) in
  wr(a48, 2049, 10);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 50) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 27) in
  wr(a46, 2047, 10);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 48) in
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
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 45) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 45) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 109) in
  let a23 = wr(a22, 2023, 112) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 93) in
  let a29 = wr(a28, 2029, 10) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 121) in
  let a32 = wr(a31, 2032, 51) in
  let a33 = wr(a32, 2033, 54) in
  let a34 = wr(a33, 2034, 45) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 117) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 61) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 101) in
  let a46 = wr(a45, 2046, 127) in
  wr(a46, 2047, 10);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 48) in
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
  let h0 = wr(s48, 0, 1380993364) in
  let h1 = wr(h0, 1, 1) in
  let h2 = wr(h1, 2, 0) in
  let h3 = wr(h2, 3, 48) in
  let h4 = wr(h3, 4, pass) in
  let h5 = wr(h4, 5, 48) in
  let h6 = wr(h5, 6, 12) in
  wr(h6, 7, 1);
