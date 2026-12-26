fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_isort(a:int, b:int, ln:int) -> int = (ln == 10 && a == 993929 && b == 524972) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 7 && a == 222051 && b == 804106) ? 1 :
  (ln == 11 && a == 107981 && b == 133525) ? 2 :
  (ln == 17 && a == 402472 && b == 120815) ? 4 :
  (ln == 22 && a == 397029 && b == 56330) ? 8 :
  (ln == 15 && a == 306727 && b == 157758) ? 16 :
  (ln == 15 && a == 150938 && b == 289761) ? 32 :
  (ln == 30 && a == 861327 && b == 565372) ? 64 :
  (ln == 4 && a == 873043 && b == 111735) ? 128 :
  (ln == 17 && a == 38889 && b == 755049) ? 256 :
  (ln == 17 && a == 541579 && b == 532542) ? 512 :
  (ln == 18 && a == 479438 && b == 128786) ? 1024 :
  (ln == 26 && a == 597034 && b == 430542) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 8 || bit == 32 || bit == 64 || bit == 1024 || bit == 2048) ? 1 : 0;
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
  (is_sec_isort(a, b, ln) == 0) ? set_err(s, 4) :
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 111) in
  let a16 = wr(a15, 2016, 102) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 108) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 32) in
  let a21 = wr(a20, 2021, 61) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 34) in
  let a24 = wr(a23, 2024, 98) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 99) in
  let a28 = wr(a27, 2028, 107) in
  let a29 = wr(a28, 2029, 34) in
  wr(a29, 2030, 10);

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 31) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 108) in
  let a14 = wr(a13, 2014, 105) in
  let a15 = wr(a14, 2015, 110) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 95) in
  let a18 = wr(a17, 2018, 108) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 110) in
  let a21 = wr(a20, 2021, 103) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 104) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 56) in
  let a28 = wr(a27, 2028, 56) in
  wr(a28, 2029, 10);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 30) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 109) in
  let a14 = wr(a13, 2014, 117) in
  let a15 = wr(a14, 2015, 108) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 95) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 110) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 95) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 117) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 112) in
  let a28 = wr(a27, 2028, 117) in
  let a29 = wr(a28, 2029, 116) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 61) in
  let a32 = wr(a31, 2032, 32) in
  let a33 = wr(a32, 2033, 51) in
  wr(a33, 2034, 10);

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 35) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 105) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 99) in
  let a16 = wr(a15, 2016, 108) in
  let a17 = wr(a16, 2017, 117) in
  let a18 = wr(a17, 2018, 100) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 95) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 97) in
  let a24 = wr(a23, 2024, 105) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 105) in
  let a27 = wr(a26, 2027, 110) in
  let a28 = wr(a27, 2028, 103) in
  let a29 = wr(a28, 2029, 95) in
  let a30 = wr(a29, 2030, 99) in
  let a31 = wr(a30, 2031, 111) in
  let a32 = wr(a31, 2032, 109) in
  let a33 = wr(a32, 2033, 109) in
  let a34 = wr(a33, 2034, 97) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 61) in
  let a37 = wr(a36, 2037, 32) in
  let a38 = wr(a37, 2038, 116) in
  let a39 = wr(a38, 2039, 114) in
  let a40 = wr(a39, 2040, 117) in
  let a41 = wr(a40, 2041, 101) in
  wr(a41, 2042, 10);

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 43) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 102) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 99) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 95) in
  let a19 = wr(a18, 2019, 103) in
  let a20 = wr(a19, 2020, 114) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 95) in
  let a24 = wr(a23, 2024, 119) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 112) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 48) in
  wr(a31, 2032, 10);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 33) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 117) in
  let a14 = wr(a13, 2014, 115) in
  let a15 = wr(a14, 2015, 101) in
  let a16 = wr(a15, 2016, 95) in
  let a17 = wr(a16, 2017, 112) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 110) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 104) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 115) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 114) in
  let a33 = wr(a32, 2033, 117) in
  let a34 = wr(a33, 2034, 101) in
  wr(a34, 2035, 10);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 36) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 115) in
  let a16 = wr(a15, 2016, 117) in
  let a17 = wr(a16, 2017, 114) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 95) in
  let a20 = wr(a19, 2020, 110) in
  let a21 = wr(a20, 2021, 101) in
  let a22 = wr(a21, 2022, 119) in
  let a23 = wr(a22, 2023, 108) in
  let a24 = wr(a23, 2024, 105) in
  let a25 = wr(a24, 2025, 110) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 95) in
  let a28 = wr(a27, 2028, 98) in
  let a29 = wr(a28, 2029, 101) in
  let a30 = wr(a29, 2030, 102) in
  let a31 = wr(a30, 2031, 111) in
  let a32 = wr(a31, 2032, 114) in
  let a33 = wr(a32, 2033, 101) in
  let a34 = wr(a33, 2034, 95) in
  let a35 = wr(a34, 2035, 99) in
  let a36 = wr(a35, 2036, 111) in
  let a37 = wr(a36, 2037, 109) in
  let a38 = wr(a37, 2038, 109) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 110) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 32) in
  let a44 = wr(a43, 2044, 61) in
  let a45 = wr(a44, 2045, 32) in
  let a46 = wr(a45, 2046, 116) in
  let a47 = wr(a46, 2047, 114) in
  let a48 = wr(a47, 2048, 117) in
  let a49 = wr(a48, 2049, 101) in
  wr(a49, 2050, 10);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 51) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 115) in
  let a14 = wr(a13, 2014, 107) in
  let a15 = wr(a14, 2015, 105) in
  let a16 = wr(a15, 2016, 112) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 61) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 91) in
  let a21 = wr(a20, 2021, 34) in
  let a22 = wr(a21, 2022, 98) in
  let a23 = wr(a22, 2023, 117) in
  let a24 = wr(a23, 2024, 105) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 100) in
  let a27 = wr(a26, 2027, 34) in
  let a28 = wr(a27, 2028, 44) in
  let a29 = wr(a28, 2029, 32) in
  let a30 = wr(a29, 2030, 34) in
  let a31 = wr(a30, 2031, 100) in
  let a32 = wr(a31, 2032, 105) in
  let a33 = wr(a32, 2033, 115) in
  let a34 = wr(a33, 2034, 116) in
  let a35 = wr(a34, 2035, 34) in
  let a36 = wr(a35, 2036, 93) in
  wr(a36, 2037, 10);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 38) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 107) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 111) in
  let a16 = wr(a15, 2016, 119) in
  let a17 = wr(a16, 2017, 110) in
  let a18 = wr(a17, 2018, 95) in
  let a19 = wr(a18, 2019, 102) in
  let a20 = wr(a19, 2020, 105) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 115) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 121) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 61) in
  let a32 = wr(a31, 2032, 32) in
  let a33 = wr(a32, 2033, 91) in
  let a34 = wr(a33, 2034, 34) in
  let a35 = wr(a34, 2035, 97) in
  let a36 = wr(a35, 2036, 112) in
  let a37 = wr(a36, 2037, 112) in
  let a38 = wr(a37, 2038, 34) in
  let a39 = wr(a38, 2039, 93) in
  wr(a39, 2040, 10);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 41) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 107) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 111) in
  let a16 = wr(a15, 2016, 119) in
  let a17 = wr(a16, 2017, 110) in
  let a18 = wr(a17, 2018, 95) in
  let a19 = wr(a18, 2019, 116) in
  let a20 = wr(a19, 2020, 104) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 100) in
  let a24 = wr(a23, 2024, 95) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 121) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 61) in
  let a32 = wr(a31, 2032, 32) in
  let a33 = wr(a32, 2033, 91) in
  let a34 = wr(a33, 2034, 34) in
  let a35 = wr(a34, 2035, 112) in
  let a36 = wr(a35, 2036, 121) in
  let a37 = wr(a36, 2037, 116) in
  let a38 = wr(a37, 2038, 101) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 34) in
  let a42 = wr(a41, 2042, 93) in
  wr(a42, 2043, 10);

fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_check(s1, 44) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 99) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 109) in
  let a16 = wr(a15, 2016, 98) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 95) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 115) in
  let a23 = wr(a22, 2023, 95) in
  let a24 = wr(a23, 2024, 105) in
  let a25 = wr(a24, 2025, 109) in
  let a26 = wr(a25, 2026, 112) in
  let a27 = wr(a26, 2027, 111) in
  let a28 = wr(a27, 2028, 114) in
  let a29 = wr(a28, 2029, 116) in
  let a30 = wr(a29, 2030, 115) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 61) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 116) in
  let a35 = wr(a34, 2035, 114) in
  let a36 = wr(a35, 2036, 117) in
  let a37 = wr(a36, 2037, 101) in
  wr(a37, 2038, 10);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 39) in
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
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 102) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 99) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 95) in
  let a19 = wr(a18, 2019, 115) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 95) in
  let a24 = wr(a23, 2024, 119) in
  let a25 = wr(a24, 2025, 105) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 104) in
  let a28 = wr(a27, 2028, 105) in
  let a29 = wr(a28, 2029, 110) in
  let a30 = wr(a29, 2030, 95) in
  let a31 = wr(a30, 2031, 115) in
  let a32 = wr(a31, 2032, 101) in
  let a33 = wr(a32, 2033, 99) in
  let a34 = wr(a33, 2034, 116) in
  let a35 = wr(a34, 2035, 105) in
  let a36 = wr(a35, 2036, 111) in
  let a37 = wr(a36, 2037, 110) in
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

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 48) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 27, p);

fn load_t12(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 114) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 102) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 34) in
  let a11 = wr(a10, 2011, 100) in
  let a12 = wr(a11, 2012, 106) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 103) in
  let a16 = wr(a15, 2016, 111) in
  let a17 = wr(a16, 2017, 34) in
  wr(a17, 2018, 10);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 28, p);

fn load_t13(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 49) in
  let a15 = wr(a14, 2015, 50) in
  let a16 = wr(a15, 2016, 48) in
  wr(a16, 2017, 10);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 29, p);

fn load_t14(s:ints) -> ints =
  let a0 = wr(s, 2000, 109) in
  let a1 = wr(a0, 2001, 117) in
  let a2 = wr(a1, 2002, 108) in
  let a3 = wr(a2, 2003, 116) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 95) in
  let a6 = wr(a5, 2006, 108) in
  let a7 = wr(a6, 2007, 105) in
  let a8 = wr(a7, 2008, 110) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 111) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 117) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 61) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 53) in
  wr(a20, 2021, 10);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 22) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 30, p);

fn load_t15(s:ints) -> ints =
  let a0 = wr(s, 2000, 105) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 99) in
  let a3 = wr(a2, 2003, 108) in
  let a4 = wr(a3, 2004, 117) in
  let a5 = wr(a4, 2005, 100) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 95) in
  let a8 = wr(a7, 2008, 116) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 97) in
  let a11 = wr(a10, 2011, 105) in
  let a12 = wr(a11, 2012, 108) in
  let a13 = wr(a12, 2013, 105) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 103) in
  let a16 = wr(a15, 2016, 95) in
  let a17 = wr(a16, 2017, 99) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 109) in
  let a20 = wr(a19, 2020, 109) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 102) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 108) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 101) in
  wr(a29, 2030, 10);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 31, p);

fn load_t16(s:ints) -> ints =
  let a0 = wr(s, 2000, 102) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 114) in
  let a3 = wr(a2, 2003, 99) in
  let a4 = wr(a3, 2004, 101) in
  let a5 = wr(a4, 2005, 95) in
  let a6 = wr(a5, 2006, 103) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 105) in
  let a9 = wr(a8, 2009, 100) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 119) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 50) in
  wr(a18, 2019, 10);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 20) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 32, p);

fn load_t17(s:ints) -> ints =
  let a0 = wr(s, 2000, 117) in
  let a1 = wr(a0, 2001, 115) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 95) in
  let a4 = wr(a3, 2004, 112) in
  let a5 = wr(a4, 2005, 97) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 110) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 115) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 115) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 102) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 108) in
  let a21 = wr(a20, 2021, 115) in
  let a22 = wr(a21, 2022, 101) in
  wr(a22, 2023, 10);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 24) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 33, p);

fn load_t18(s:ints) -> ints =
  let a0 = wr(s, 2000, 101) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 115) in
  let a3 = wr(a2, 2003, 117) in
  let a4 = wr(a3, 2004, 114) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 95) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 101) in
  let a9 = wr(a8, 2009, 119) in
  let a10 = wr(a9, 2010, 108) in
  let a11 = wr(a10, 2011, 105) in
  let a12 = wr(a11, 2012, 110) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 95) in
  let a15 = wr(a14, 2015, 98) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 102) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 95) in
  let a22 = wr(a21, 2022, 99) in
  let a23 = wr(a22, 2023, 111) in
  let a24 = wr(a23, 2024, 109) in
  let a25 = wr(a24, 2025, 109) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 110) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 115) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 61) in
  let a32 = wr(a31, 2032, 32) in
  let a33 = wr(a32, 2033, 102) in
  let a34 = wr(a33, 2034, 97) in
  let a35 = wr(a34, 2035, 108) in
  let a36 = wr(a35, 2036, 115) in
  let a37 = wr(a36, 2037, 101) in
  wr(a37, 2038, 10);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 39) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 34, p);

fn load_t19(s:ints) -> ints =
  let a0 = wr(s, 2000, 115) in
  let a1 = wr(a0, 2001, 107) in
  let a2 = wr(a1, 2002, 105) in
  let a3 = wr(a2, 2003, 112) in
  let a4 = wr(a3, 2004, 32) in
  let a5 = wr(a4, 2005, 61) in
  let a6 = wr(a5, 2006, 32) in
  let a7 = wr(a6, 2007, 91) in
  let a8 = wr(a7, 2008, 34) in
  let a9 = wr(a8, 2009, 46) in
  let a10 = wr(a9, 2010, 118) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 110) in
  let a13 = wr(a12, 2013, 118) in
  let a14 = wr(a13, 2014, 34) in
  let a15 = wr(a14, 2015, 93) in
  wr(a15, 2016, 10);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 35, p);

fn load_t20(s:ints) -> ints =
  let a0 = wr(s, 2000, 107) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 119) in
  let a4 = wr(a3, 2004, 110) in
  let a5 = wr(a4, 2005, 95) in
  let a6 = wr(a5, 2006, 102) in
  let a7 = wr(a6, 2007, 105) in
  let a8 = wr(a7, 2008, 114) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 95) in
  let a12 = wr(a11, 2012, 112) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 116) in
  let a16 = wr(a15, 2016, 121) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 61) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 91) in
  let a21 = wr(a20, 2021, 34) in
  let a22 = wr(a21, 2022, 112) in
  let a23 = wr(a22, 2023, 107) in
  let a24 = wr(a23, 2024, 103) in
  let a25 = wr(a24, 2025, 34) in
  let a26 = wr(a25, 2026, 44) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 34) in
  let a29 = wr(a28, 2029, 99) in
  let a30 = wr(a29, 2030, 111) in
  let a31 = wr(a30, 2031, 114) in
  let a32 = wr(a31, 2032, 101) in
  let a33 = wr(a32, 2033, 34) in
  let a34 = wr(a33, 2034, 93) in
  wr(a34, 2035, 10);

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 36) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 36, p);

fn load_t21(s:ints) -> ints =
  let a0 = wr(s, 2000, 107) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 119) in
  let a4 = wr(a3, 2004, 110) in
  let a5 = wr(a4, 2005, 95) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 104) in
  let a8 = wr(a7, 2008, 105) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 100) in
  let a11 = wr(a10, 2011, 95) in
  let a12 = wr(a11, 2012, 112) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 116) in
  let a16 = wr(a15, 2016, 121) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 61) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 91) in
  let a21 = wr(a20, 2021, 34) in
  let a22 = wr(a21, 2022, 110) in
  let a23 = wr(a22, 2023, 117) in
  let a24 = wr(a23, 2024, 109) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 121) in
  let a27 = wr(a26, 2027, 34) in
  let a28 = wr(a27, 2028, 93) in
  wr(a28, 2029, 10);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 37, p);

fn load_t22(s:ints) -> ints =
  let a0 = wr(s, 2000, 99) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 109) in
  let a3 = wr(a2, 2003, 98) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 110) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 95) in
  let a8 = wr(a7, 2008, 97) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 105) in
  let a12 = wr(a11, 2012, 109) in
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 61) in
  let a20 = wr(a19, 2020, 32) in
  let a21 = wr(a20, 2021, 102) in
  let a22 = wr(a21, 2022, 97) in
  let a23 = wr(a22, 2023, 108) in
  let a24 = wr(a23, 2024, 115) in
  let a25 = wr(a24, 2025, 101) in
  wr(a25, 2026, 10);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 27) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 38, p);

fn load_t23(s:ints) -> ints =
  let a0 = wr(s, 2000, 102) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 114) in
  let a3 = wr(a2, 2003, 99) in
  let a4 = wr(a3, 2004, 101) in
  let a5 = wr(a4, 2005, 95) in
  let a6 = wr(a5, 2006, 115) in
  let a7 = wr(a6, 2007, 111) in
  let a8 = wr(a7, 2008, 114) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 119) in
  let a12 = wr(a11, 2012, 105) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 104) in
  let a15 = wr(a14, 2015, 105) in
  let a16 = wr(a15, 2016, 110) in
  let a17 = wr(a16, 2017, 95) in
  let a18 = wr(a17, 2018, 115) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 99) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 105) in
  let a23 = wr(a22, 2023, 111) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 115) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 61) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 116) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 117) in
  let a32 = wr(a31, 2032, 101) in
  wr(a32, 2033, 10);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 39, p);

fn load_t24(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 13) in
  let a13 = wr(a12, 2013, 10) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 111) in
  let a17 = wr(a16, 2017, 102) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 32) in
  let a22 = wr(a21, 2022, 61) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 34) in
  let a25 = wr(a24, 2025, 98) in
  let a26 = wr(a25, 2026, 108) in
  let a27 = wr(a26, 2027, 97) in
  let a28 = wr(a27, 2028, 99) in
  let a29 = wr(a28, 2029, 107) in
  let a30 = wr(a29, 2030, 34) in
  let a31 = wr(a30, 2031, 13) in
  let a32 = wr(a31, 2032, 10) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 105) in
  let a35 = wr(a34, 2035, 110) in
  let a36 = wr(a35, 2036, 101) in
  let a37 = wr(a36, 2037, 95) in
  let a38 = wr(a37, 2038, 108) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 110) in
  let a41 = wr(a40, 2041, 103) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 104) in
  let a44 = wr(a43, 2044, 32) in
  let a45 = wr(a44, 2045, 61) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 56) in
  let a48 = wr(a47, 2048, 56) in
  let a49 = wr(a48, 2049, 13) in
  wr(a49, 2050, 10);

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 51) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 40, p);

fn load_t25(s:ints) -> ints =
  let a0 = wr(s, 2000, 35) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 105) in
  let a3 = wr(a2, 2003, 115) in
  let a4 = wr(a3, 2004, 111) in
  let a5 = wr(a4, 2005, 114) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 99) in
  let a9 = wr(a8, 2009, 111) in
  let a10 = wr(a9, 2010, 110) in
  let a11 = wr(a10, 2011, 102) in
  let a12 = wr(a11, 2012, 105) in
  let a13 = wr(a12, 2013, 103) in
  let a14 = wr(a13, 2014, 10) in
  let a15 = wr(a14, 2015, 91) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 111) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 46) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 115) in
  let a23 = wr(a22, 2023, 111) in
  let a24 = wr(a23, 2024, 114) in
  let a25 = wr(a24, 2025, 116) in
  let a26 = wr(a25, 2026, 93) in
  let a27 = wr(a26, 2027, 10) in
  let a28 = wr(a27, 2028, 35) in
  let a29 = wr(a28, 2029, 32) in
  let a30 = wr(a29, 2030, 109) in
  let a31 = wr(a30, 2031, 97) in
  let a32 = wr(a31, 2032, 116) in
  let a33 = wr(a32, 2033, 99) in
  let a34 = wr(a33, 2034, 104) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 98) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 97) in
  let a39 = wr(a38, 2039, 99) in
  let a40 = wr(a39, 2040, 107) in
  let a41 = wr(a40, 2041, 10) in
  let a42 = wr(a41, 2042, 112) in
  let a43 = wr(a42, 2043, 114) in
  let a44 = wr(a43, 2044, 111) in
  let a45 = wr(a44, 2045, 102) in
  let a46 = wr(a45, 2046, 105) in
  let a47 = wr(a46, 2047, 108) in
  let a48 = wr(a47, 2048, 101) in
  let a49 = wr(a48, 2049, 32) in
  let a50 = wr(a49, 2050, 61) in
  let a51 = wr(a50, 2051, 32) in
  let a52 = wr(a51, 2052, 34) in
  let a53 = wr(a52, 2053, 98) in
  let a54 = wr(a53, 2054, 108) in
  let a55 = wr(a54, 2055, 97) in
  let a56 = wr(a55, 2056, 99) in
  let a57 = wr(a56, 2057, 107) in
  let a58 = wr(a57, 2058, 34) in
  wr(a58, 2059, 10);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 60) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 41, p);

fn load_t26(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 49) in
  let a15 = wr(a14, 2015, 48) in
  let a16 = wr(a15, 2016, 48) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 35) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 109) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 120) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 119) in
  let a25 = wr(a24, 2025, 105) in
  let a26 = wr(a25, 2026, 100) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 104) in
  wr(a28, 2029, 10);

fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 42, p);

fn load_t27(s:ints) -> ints =
  let a0 = wr(s, 2000, 102) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 114) in
  let a3 = wr(a2, 2003, 99) in
  let a4 = wr(a3, 2004, 101) in
  let a5 = wr(a4, 2005, 95) in
  let a6 = wr(a5, 2006, 103) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 105) in
  let a9 = wr(a8, 2009, 100) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 119) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 112) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  wr(a17, 2018, 48);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 43, p);

fn load_t28(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 114) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 102) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 39) in
  let a11 = wr(a10, 2011, 103) in
  let a12 = wr(a11, 2012, 111) in
  let a13 = wr(a12, 2013, 111) in
  let a14 = wr(a13, 2014, 103) in
  let a15 = wr(a14, 2015, 108) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 39) in
  wr(a17, 2018, 10);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 44, p);

fn load_t29(s:ints) -> ints =
  let a0 = wr(s, 2000, 32) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 108) in
  let a3 = wr(a2, 2003, 105) in
  let a4 = wr(a3, 2004, 110) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 95) in
  let a7 = wr(a6, 2007, 108) in
  let a8 = wr(a7, 2008, 101) in
  let a9 = wr(a8, 2009, 110) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 116) in
  let a12 = wr(a11, 2012, 104) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 32) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 57) in
  let a21 = wr(a20, 2021, 57) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 32) in
  wr(a23, 2024, 10);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 25) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 45, p);

fn load_t30(s:ints) -> ints =
  let a0 = wr(s, 2000, 115) in
  let a1 = wr(a0, 2001, 107) in
  let a2 = wr(a1, 2002, 105) in
  let a3 = wr(a2, 2003, 112) in
  let a4 = wr(a3, 2004, 32) in
  let a5 = wr(a4, 2005, 61) in
  let a6 = wr(a5, 2006, 32) in
  let a7 = wr(a6, 2007, 91) in
  let a8 = wr(a7, 2008, 34) in
  let a9 = wr(a8, 2009, 97) in
  let a10 = wr(a9, 2010, 34) in
  let a11 = wr(a10, 2011, 44) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 34) in
  let a14 = wr(a13, 2014, 98) in
  let a15 = wr(a14, 2015, 34) in
  let a16 = wr(a15, 2016, 93) in
  wr(a16, 2017, 10);

fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 46, p);

fn load_t31(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 111) in
  let a16 = wr(a15, 2016, 102) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 108) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 32) in
  let a21 = wr(a20, 2021, 61) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 34) in
  let a24 = wr(a23, 2024, 98) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 99) in
  let a28 = wr(a27, 2028, 107) in
  let a29 = wr(a28, 2029, 34) in
  let a30 = wr(a29, 2030, 10) in
  let a31 = wr(a30, 2031, 108) in
  let a32 = wr(a31, 2032, 105) in
  let a33 = wr(a32, 2033, 110) in
  let a34 = wr(a33, 2034, 101) in
  let a35 = wr(a34, 2035, 95) in
  let a36 = wr(a35, 2036, 108) in
  let a37 = wr(a36, 2037, 101) in
  let a38 = wr(a37, 2038, 110) in
  let a39 = wr(a38, 2039, 103) in
  let a40 = wr(a39, 2040, 116) in
  let a41 = wr(a40, 2041, 104) in
  let a42 = wr(a41, 2042, 32) in
  let a43 = wr(a42, 2043, 61) in
  let a44 = wr(a43, 2044, 32) in
  let a45 = wr(a44, 2045, 56) in
  let a46 = wr(a45, 2046, 56) in
  let a47 = wr(a46, 2047, 10) in
  let a48 = wr(a47, 2048, 109) in
  let a49 = wr(a48, 2049, 117) in
  let a50 = wr(a49, 2050, 108) in
  let a51 = wr(a50, 2051, 116) in
  let a52 = wr(a51, 2052, 105) in
  let a53 = wr(a52, 2053, 95) in
  let a54 = wr(a53, 2054, 108) in
  let a55 = wr(a54, 2055, 105) in
  let a56 = wr(a55, 2056, 110) in
  let a57 = wr(a56, 2057, 101) in
  let a58 = wr(a57, 2058, 95) in
  let a59 = wr(a58, 2059, 111) in
  let a60 = wr(a59, 2060, 117) in
  let a61 = wr(a60, 2061, 116) in
  let a62 = wr(a61, 2062, 112) in
  let a63 = wr(a62, 2063, 117) in
  let a64 = wr(a63, 2064, 116) in
  let a65 = wr(a64, 2065, 32) in
  let a66 = wr(a65, 2066, 61) in
  let a67 = wr(a66, 2067, 32) in
  let a68 = wr(a67, 2068, 51) in
  let a69 = wr(a68, 2069, 10) in
  let a70 = wr(a69, 2070, 105) in
  let a71 = wr(a70, 2071, 110) in
  let a72 = wr(a71, 2072, 99) in
  let a73 = wr(a72, 2073, 108) in
  let a74 = wr(a73, 2074, 117) in
  let a75 = wr(a74, 2075, 100) in
  let a76 = wr(a75, 2076, 101) in
  let a77 = wr(a76, 2077, 95) in
  let a78 = wr(a77, 2078, 116) in
  let a79 = wr(a78, 2079, 114) in
  let a80 = wr(a79, 2080, 97) in
  let a81 = wr(a80, 2081, 105) in
  let a82 = wr(a81, 2082, 108) in
  let a83 = wr(a82, 2083, 105) in
  let a84 = wr(a83, 2084, 110) in
  let a85 = wr(a84, 2085, 103) in
  let a86 = wr(a85, 2086, 95) in
  let a87 = wr(a86, 2087, 99) in
  let a88 = wr(a87, 2088, 111) in
  let a89 = wr(a88, 2089, 109) in
  let a90 = wr(a89, 2090, 109) in
  let a91 = wr(a90, 2091, 97) in
  let a92 = wr(a91, 2092, 32) in
  let a93 = wr(a92, 2093, 61) in
  let a94 = wr(a93, 2094, 32) in
  let a95 = wr(a94, 2095, 116) in
  let a96 = wr(a95, 2096, 114) in
  let a97 = wr(a96, 2097, 117) in
  let a98 = wr(a97, 2098, 101) in
  let a99 = wr(a98, 2099, 10) in
  let a100 = wr(a99, 2100, 102) in
  let a101 = wr(a100, 2101, 111) in
  let a102 = wr(a101, 2102, 114) in
  let a103 = wr(a102, 2103, 99) in
  let a104 = wr(a103, 2104, 101) in
  let a105 = wr(a104, 2105, 95) in
  let a106 = wr(a105, 2106, 103) in
  let a107 = wr(a106, 2107, 114) in
  let a108 = wr(a107, 2108, 105) in
  let a109 = wr(a108, 2109, 100) in
  let a110 = wr(a109, 2110, 95) in
  let a111 = wr(a110, 2111, 119) in
  let a112 = wr(a111, 2112, 114) in
  let a113 = wr(a112, 2113, 97) in
  let a114 = wr(a113, 2114, 112) in
  let a115 = wr(a114, 2115, 32) in
  let a116 = wr(a115, 2116, 61) in
  let a117 = wr(a116, 2117, 32) in
  let a118 = wr(a117, 2118, 48) in
  let a119 = wr(a118, 2119, 10) in
  let a120 = wr(a119, 2120, 117) in
  let a121 = wr(a120, 2121, 115) in
  let a122 = wr(a121, 2122, 101) in
  let a123 = wr(a122, 2123, 95) in
  let a124 = wr(a123, 2124, 112) in
  let a125 = wr(a124, 2125, 97) in
  let a126 = wr(a125, 2126, 114) in
  let a127 = wr(a126, 2127, 101) in
  let a128 = wr(a127, 2128, 110) in
  let a129 = wr(a128, 2129, 116) in
  let a130 = wr(a129, 2130, 104) in
  let a131 = wr(a130, 2131, 101) in
  let a132 = wr(a131, 2132, 115) in
  let a133 = wr(a132, 2133, 101) in
  let a134 = wr(a133, 2134, 115) in
  let a135 = wr(a134, 2135, 32) in
  let a136 = wr(a135, 2136, 61) in
  let a137 = wr(a136, 2137, 32) in
  let a138 = wr(a137, 2138, 116) in
  let a139 = wr(a138, 2139, 114) in
  let a140 = wr(a139, 2140, 117) in
  let a141 = wr(a140, 2141, 101) in
  let a142 = wr(a141, 2142, 10) in
  let a143 = wr(a142, 2143, 101) in
  let a144 = wr(a143, 2144, 110) in
  let a145 = wr(a144, 2145, 115) in
  let a146 = wr(a145, 2146, 117) in
  let a147 = wr(a146, 2147, 114) in
  let a148 = wr(a147, 2148, 101) in
  let a149 = wr(a148, 2149, 95) in
  let a150 = wr(a149, 2150, 110) in
  let a151 = wr(a150, 2151, 101) in
  let a152 = wr(a151, 2152, 119) in
  let a153 = wr(a152, 2153, 108) in
  let a154 = wr(a153, 2154, 105) in
  let a155 = wr(a154, 2155, 110) in
  let a156 = wr(a155, 2156, 101) in
  let a157 = wr(a156, 2157, 95) in
  let a158 = wr(a157, 2158, 98) in
  let a159 = wr(a158, 2159, 101) in
  let a160 = wr(a159, 2160, 102) in
  let a161 = wr(a160, 2161, 111) in
  let a162 = wr(a161, 2162, 114) in
  let a163 = wr(a162, 2163, 101) in
  let a164 = wr(a163, 2164, 95) in
  let a165 = wr(a164, 2165, 99) in
  let a166 = wr(a165, 2166, 111) in
  let a167 = wr(a166, 2167, 109) in
  let a168 = wr(a167, 2168, 109) in
  let a169 = wr(a168, 2169, 101) in
  let a170 = wr(a169, 2170, 110) in
  let a171 = wr(a170, 2171, 116) in
  let a172 = wr(a171, 2172, 115) in
  let a173 = wr(a172, 2173, 32) in
  let a174 = wr(a173, 2174, 61) in
  let a175 = wr(a174, 2175, 32) in
  let a176 = wr(a175, 2176, 116) in
  let a177 = wr(a176, 2177, 114) in
  let a178 = wr(a177, 2178, 117) in
  let a179 = wr(a178, 2179, 101) in
  let a180 = wr(a179, 2180, 10) in
  let a181 = wr(a180, 2181, 115) in
  let a182 = wr(a181, 2182, 107) in
  let a183 = wr(a182, 2183, 105) in
  let a184 = wr(a183, 2184, 112) in
  let a185 = wr(a184, 2185, 32) in
  let a186 = wr(a185, 2186, 61) in
  let a187 = wr(a186, 2187, 32) in
  let a188 = wr(a187, 2188, 91) in
  let a189 = wr(a188, 2189, 34) in
  let a190 = wr(a189, 2190, 98) in
  let a191 = wr(a190, 2191, 117) in
  let a192 = wr(a191, 2192, 105) in
  let a193 = wr(a192, 2193, 108) in
  let a194 = wr(a193, 2194, 100) in
  let a195 = wr(a194, 2195, 34) in
  let a196 = wr(a195, 2196, 93) in
  let a197 = wr(a196, 2197, 10) in
  let a198 = wr(a197, 2198, 107) in
  let a199 = wr(a198, 2199, 110) in
  let a200 = wr(a199, 2200, 111) in
  let a201 = wr(a200, 2201, 119) in
  let a202 = wr(a201, 2202, 110) in
  let a203 = wr(a202, 2203, 95) in
  let a204 = wr(a203, 2204, 102) in
  let a205 = wr(a204, 2205, 105) in
  let a206 = wr(a205, 2206, 114) in
  let a207 = wr(a206, 2207, 115) in
  let a208 = wr(a207, 2208, 116) in
  let a209 = wr(a208, 2209, 95) in
  let a210 = wr(a209, 2210, 112) in
  let a211 = wr(a210, 2211, 97) in
  let a212 = wr(a211, 2212, 114) in
  let a213 = wr(a212, 2213, 116) in
  let a214 = wr(a213, 2214, 121) in
  let a215 = wr(a214, 2215, 32) in
  let a216 = wr(a215, 2216, 61) in
  let a217 = wr(a216, 2217, 32) in
  let a218 = wr(a217, 2218, 91) in
  let a219 = wr(a218, 2219, 34) in
  let a220 = wr(a219, 2220, 97) in
  let a221 = wr(a220, 2221, 112) in
  let a222 = wr(a221, 2222, 112) in
  let a223 = wr(a222, 2223, 34) in
  let a224 = wr(a223, 2224, 93) in
  let a225 = wr(a224, 2225, 10) in
  let a226 = wr(a225, 2226, 107) in
  let a227 = wr(a226, 2227, 110) in
  let a228 = wr(a227, 2228, 111) in
  let a229 = wr(a228, 2229, 119) in
  let a230 = wr(a229, 2230, 110) in
  let a231 = wr(a230, 2231, 95) in
  let a232 = wr(a231, 2232, 116) in
  let a233 = wr(a232, 2233, 104) in
  let a234 = wr(a233, 2234, 105) in
  let a235 = wr(a234, 2235, 114) in
  let a236 = wr(a235, 2236, 100) in
  let a237 = wr(a236, 2237, 95) in
  let a238 = wr(a237, 2238, 112) in
  let a239 = wr(a238, 2239, 97) in
  let a240 = wr(a239, 2240, 114) in
  let a241 = wr(a240, 2241, 116) in
  let a242 = wr(a241, 2242, 121) in
  let a243 = wr(a242, 2243, 32) in
  let a244 = wr(a243, 2244, 61) in
  let a245 = wr(a244, 2245, 32) in
  let a246 = wr(a245, 2246, 91) in
  let a247 = wr(a246, 2247, 34) in
  let a248 = wr(a247, 2248, 112) in
  let a249 = wr(a248, 2249, 121) in
  let a250 = wr(a249, 2250, 116) in
  let a251 = wr(a250, 2251, 101) in
  let a252 = wr(a251, 2252, 115) in
  let a253 = wr(a252, 2253, 116) in
  let a254 = wr(a253, 2254, 34) in
  let a255 = wr(a254, 2255, 93) in
  let a256 = wr(a255, 2256, 10) in
  let a257 = wr(a256, 2257, 99) in
  let a258 = wr(a257, 2258, 111) in
  let a259 = wr(a258, 2259, 109) in
  let a260 = wr(a259, 2260, 98) in
  let a261 = wr(a260, 2261, 105) in
  let a262 = wr(a261, 2262, 110) in
  let a263 = wr(a262, 2263, 101) in
  let a264 = wr(a263, 2264, 95) in
  let a265 = wr(a264, 2265, 97) in
  let a266 = wr(a265, 2266, 115) in
  let a267 = wr(a266, 2267, 95) in
  let a268 = wr(a267, 2268, 105) in
  let a269 = wr(a268, 2269, 109) in
  let a270 = wr(a269, 2270, 112) in
  let a271 = wr(a270, 2271, 111) in
  let a272 = wr(a271, 2272, 114) in
  let a273 = wr(a272, 2273, 116) in
  let a274 = wr(a273, 2274, 115) in
  let a275 = wr(a274, 2275, 32) in
  let a276 = wr(a275, 2276, 61) in
  let a277 = wr(a276, 2277, 32) in
  let a278 = wr(a277, 2278, 116) in
  let a279 = wr(a278, 2279, 114) in
  let a280 = wr(a279, 2280, 117) in
  let a281 = wr(a280, 2281, 101) in
  let a282 = wr(a281, 2282, 10) in
  let a283 = wr(a282, 2283, 102) in
  let a284 = wr(a283, 2284, 111) in
  let a285 = wr(a284, 2285, 114) in
  let a286 = wr(a285, 2286, 99) in
  let a287 = wr(a286, 2287, 101) in
  let a288 = wr(a287, 2288, 95) in
  let a289 = wr(a288, 2289, 115) in
  let a290 = wr(a289, 2290, 111) in
  let a291 = wr(a290, 2291, 114) in
  let a292 = wr(a291, 2292, 116) in
  let a293 = wr(a292, 2293, 95) in
  let a294 = wr(a293, 2294, 119) in
  let a295 = wr(a294, 2295, 105) in
  let a296 = wr(a295, 2296, 116) in
  let a297 = wr(a296, 2297, 104) in
  let a298 = wr(a297, 2298, 105) in
  let a299 = wr(a298, 2299, 110) in
  let a300 = wr(a299, 2300, 95) in
  let a301 = wr(a300, 2301, 115) in
  let a302 = wr(a301, 2302, 101) in
  let a303 = wr(a302, 2303, 99) in
  let a304 = wr(a303, 2304, 116) in
  let a305 = wr(a304, 2305, 105) in
  let a306 = wr(a305, 2306, 111) in
  let a307 = wr(a306, 2307, 110) in
  let a308 = wr(a307, 2308, 115) in
  let a309 = wr(a308, 2309, 32) in
  let a310 = wr(a309, 2310, 61) in
  let a311 = wr(a310, 2311, 32) in
  let a312 = wr(a311, 2312, 102) in
  let a313 = wr(a312, 2313, 97) in
  let a314 = wr(a313, 2314, 108) in
  let a315 = wr(a314, 2315, 115) in
  let a316 = wr(a315, 2316, 101) in
  wr(a316, 2317, 10);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 318) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 47, p);

fn load_t32(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 117) in
  let a8 = wr(a7, 2008, 102) in
  let a9 = wr(a8, 2009, 102) in
  let a10 = wr(a9, 2010, 93) in
  let a11 = wr(a10, 2011, 10) in
  let a12 = wr(a11, 2012, 108) in
  let a13 = wr(a12, 2013, 105) in
  let a14 = wr(a13, 2014, 110) in
  let a15 = wr(a14, 2015, 101) in
  let a16 = wr(a15, 2016, 95) in
  let a17 = wr(a16, 2017, 108) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 103) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 104) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 61) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 56) in
  let a27 = wr(a26, 2027, 56) in
  wr(a27, 2028, 10);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 48, p);

fn load_t33(s:ints) -> ints =
  let a0 = wr(s, 2000, 91) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 46) in
  let a6 = wr(a5, 2006, 105) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 111) in
  let a16 = wr(a15, 2016, 102) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 108) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 32) in
  let a21 = wr(a20, 2021, 61) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 34) in
  let a24 = wr(a23, 2024, 98) in
  let a25 = wr(a24, 2025, 108) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 99) in
  let a28 = wr(a27, 2028, 107) in
  let a29 = wr(a28, 2029, 34) in
  let a30 = wr(a29, 2030, 10) in
  let a31 = wr(a30, 2031, 91) in
  let a32 = wr(a31, 2032, 116) in
  let a33 = wr(a32, 2033, 111) in
  let a34 = wr(a33, 2034, 111) in
  let a35 = wr(a34, 2035, 108) in
  let a36 = wr(a35, 2036, 46) in
  let a37 = wr(a36, 2037, 105) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 111) in
  let a40 = wr(a39, 2040, 114) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 93) in
  let a43 = wr(a42, 2043, 10) in
  let a44 = wr(a43, 2044, 108) in
  let a45 = wr(a44, 2045, 105) in
  let a46 = wr(a45, 2046, 110) in
  let a47 = wr(a46, 2047, 101) in
  let a48 = wr(a47, 2048, 95) in
  let a49 = wr(a48, 2049, 108) in
  let a50 = wr(a49, 2050, 101) in
  let a51 = wr(a50, 2051, 110) in
  let a52 = wr(a51, 2052, 103) in
  let a53 = wr(a52, 2053, 116) in
  let a54 = wr(a53, 2054, 104) in
  let a55 = wr(a54, 2055, 32) in
  let a56 = wr(a55, 2056, 61) in
  let a57 = wr(a56, 2057, 32) in
  let a58 = wr(a57, 2058, 56) in
  let a59 = wr(a58, 2059, 56) in
  wr(a59, 2060, 10);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 61) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 49, p);

fn load_t34(s:ints) -> ints =
  let a0 = wr(s, 2000, 117) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 107) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 111) in
  let a5 = wr(a4, 2005, 119) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 95) in
  let a8 = wr(a7, 2008, 107) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 121) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 116) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 117) in
  let a17 = wr(a16, 2017, 101) in
  wr(a17, 2018, 10);

fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 50, p);

fn load_t35(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 56) in
  let a15 = wr(a14, 2015, 56) in
  let a16 = wr(a15, 2016, 10) in
  let a17 = wr(a16, 2017, 108) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 95) in
  let a22 = wr(a21, 2022, 108) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 103) in
  let a26 = wr(a25, 2026, 116) in
  let a27 = wr(a26, 2027, 104) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 49) in
  let a32 = wr(a31, 2032, 50) in
  let a33 = wr(a32, 2033, 48) in
  wr(a33, 2034, 10);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 51, p);

fn load_t36(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 114) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 102) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 34) in
  let a11 = wr(a10, 2011, 98) in
  let a12 = wr(a11, 2012, 108) in
  let a13 = wr(a12, 2013, 97) in
  let a14 = wr(a13, 2014, 99) in
  let a15 = wr(a14, 2015, 107) in
  let a16 = wr(a15, 2016, 34) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 112) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 111) in
  let a21 = wr(a20, 2021, 102) in
  let a22 = wr(a21, 2022, 105) in
  let a23 = wr(a22, 2023, 108) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 34) in
  let a29 = wr(a28, 2029, 100) in
  let a30 = wr(a29, 2030, 106) in
  let a31 = wr(a30, 2031, 97) in
  let a32 = wr(a31, 2032, 110) in
  let a33 = wr(a32, 2033, 103) in
  let a34 = wr(a33, 2034, 111) in
  let a35 = wr(a34, 2035, 34) in
  wr(a35, 2036, 10);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 37) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 52, p);

fn load_t37(s:ints) -> ints =
  let a0 = wr(s, 2000, 115) in
  let a1 = wr(a0, 2001, 107) in
  let a2 = wr(a1, 2002, 105) in
  let a3 = wr(a2, 2003, 112) in
  let a4 = wr(a3, 2004, 32) in
  let a5 = wr(a4, 2005, 61) in
  let a6 = wr(a5, 2006, 32) in
  let a7 = wr(a6, 2007, 91) in
  let a8 = wr(a7, 2008, 34) in
  let a9 = wr(a8, 2009, 97) in
  let a10 = wr(a9, 2010, 34) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 115) in
  let a14 = wr(a13, 2014, 107) in
  let a15 = wr(a14, 2015, 105) in
  let a16 = wr(a15, 2016, 112) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 61) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 91) in
  let a21 = wr(a20, 2021, 34) in
  let a22 = wr(a21, 2022, 98) in
  let a23 = wr(a22, 2023, 34) in
  let a24 = wr(a23, 2024, 93) in
  wr(a24, 2025, 10);

fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_check(s1, 26) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 53, p);

fn load_t38(s:ints) -> ints =
  let a0 = wr(s, 2000, 99) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 109) in
  let a3 = wr(a2, 2003, 98) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 110) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 95) in
  let a8 = wr(a7, 2008, 97) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 105) in
  let a12 = wr(a11, 2012, 109) in
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 61) in
  let a20 = wr(a19, 2020, 32) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 117) in
  let a24 = wr(a23, 2024, 101) in
  let a25 = wr(a24, 2025, 10) in
  let a26 = wr(a25, 2026, 99) in
  let a27 = wr(a26, 2027, 111) in
  let a28 = wr(a27, 2028, 109) in
  let a29 = wr(a28, 2029, 98) in
  let a30 = wr(a29, 2030, 105) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 101) in
  let a33 = wr(a32, 2033, 95) in
  let a34 = wr(a33, 2034, 97) in
  let a35 = wr(a34, 2035, 115) in
  let a36 = wr(a35, 2036, 95) in
  let a37 = wr(a36, 2037, 105) in
  let a38 = wr(a37, 2038, 109) in
  let a39 = wr(a38, 2039, 112) in
  let a40 = wr(a39, 2040, 111) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 116) in
  let a43 = wr(a42, 2043, 115) in
  let a44 = wr(a43, 2044, 32) in
  let a45 = wr(a44, 2045, 61) in
  let a46 = wr(a45, 2046, 32) in
  let a47 = wr(a46, 2047, 102) in
  let a48 = wr(a47, 2048, 97) in
  let a49 = wr(a48, 2049, 108) in
  let a50 = wr(a49, 2050, 115) in
  let a51 = wr(a50, 2051, 101) in
  wr(a51, 2052, 10);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 53) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 54, p);

fn load_t39(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 56) in
  let a15 = wr(a14, 2015, 56) in
  let a16 = wr(a15, 2016, 13) in
  let a17 = wr(a16, 2017, 112) in
  let a18 = wr(a17, 2018, 114) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 102) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 108) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 61) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 34) in
  let a28 = wr(a27, 2028, 98) in
  let a29 = wr(a28, 2029, 108) in
  let a30 = wr(a29, 2030, 97) in
  let a31 = wr(a30, 2031, 99) in
  let a32 = wr(a31, 2032, 107) in
  let a33 = wr(a32, 2033, 34) in
  wr(a33, 2034, 10);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 35) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 55, p);

fn load_t40(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 56) in
  let a15 = wr(a14, 2015, 56) in
  wr(a15, 2016, 13);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 56, p);

fn load_t41(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 56) in
  let a15 = wr(a14, 2015, 56) in
  let a16 = wr(a15, 2016, 0) in
  wr(a16, 2017, 10);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 57, p);

fn load_t42(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 56) in
  let a15 = wr(a14, 2015, 56) in
  let a16 = wr(a15, 2016, 7) in
  wr(a16, 2017, 10);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 58, p);

fn load_t43(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 61) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 56) in
  let a15 = wr(a14, 2015, 56) in
  let a16 = wr(a15, 2016, 127) in
  wr(a16, 2017, 10);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 18) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 59, p);

fn load_t44(s:ints) -> ints =
  let a0 = wr(s, 2000, 108) in
  let a1 = wr(a0, 2001, 105) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 95) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 103) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 32) in
  let a12 = wr(a11, 2012, 56) in
  let a13 = wr(a12, 2013, 56) in
  wr(a13, 2014, 10);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 15) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 60, p);

fn load_t45(s:ints) -> ints =
  let a0 = wr(s, 2000, 112) in
  let a1 = wr(a0, 2001, 114) in
  let a2 = wr(a1, 2002, 111) in
  let a3 = wr(a2, 2003, 102) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 108) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  wr(a8, 2009, 10);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 10) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 61, p);

fn load_t46(s:ints) -> ints =
  let a0 = wr(s, 2000, 117) in
  let a1 = wr(a0, 2001, 115) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 95) in
  let a4 = wr(a3, 2004, 112) in
  let a5 = wr(a4, 2005, 97) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 110) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 115) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 115) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 121) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 115) in
  wr(a20, 2021, 10);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 22) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 62, p);

fn load_t47(s:ints) -> ints =
  let a0 = wr(s, 2000, 99) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 109) in
  let a3 = wr(a2, 2003, 98) in
  let a4 = wr(a3, 2004, 105) in
  let a5 = wr(a4, 2005, 110) in
  let a6 = wr(a5, 2006, 101) in
  let a7 = wr(a6, 2007, 95) in
  let a8 = wr(a7, 2008, 97) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 95) in
  let a11 = wr(a10, 2011, 105) in
  let a12 = wr(a11, 2012, 109) in
  let a13 = wr(a12, 2013, 112) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 116) in
  let a17 = wr(a16, 2017, 115) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 61) in
  let a20 = wr(a19, 2020, 32) in
  let a21 = wr(a20, 2021, 49) in
  wr(a21, 2022, 10);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 23) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 63, p);

fn sum_pass(s:ints, i:int) -> ints =
  let ok = rd(s, 16 + i) in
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
  let h0 = wr(r47, 0, 1230197332) in
  let h1 = wr(h0, 1, 1) in
  let h2 = wr(h1, 2, 0) in
  let h3 = wr(h2, 3, 48) in
  let h4 = wr(h3, 4, 0) in
  let h5 = wr(h4, 5, 48) in
  let h6 = wr(h5, 6, 12) in
  let h7 = iterate(sum_pass, 48, h6) in
  let passed = rd(h7, 4) in
  wr(h7, 7, (passed == 48) ? 1 : 0);
