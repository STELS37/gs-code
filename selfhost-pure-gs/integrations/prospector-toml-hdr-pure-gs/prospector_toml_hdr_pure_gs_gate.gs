fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn is_sec_prospector(a:int, b:int, ln:int) -> int = (ln == 15 && a == 894149 && b == 289970) ? 1 : 0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 10 && a == 870936 && b == 679324) ? 1 :
  (ln == 13 && a == 996069 && b == 162247) ? 2 :
  (ln == 12 && a == 888131 && b == 300409) ? 4 :
  (ln == 15 && a == 674123 && b == 813007) ? 8 :
  (ln == 10 && a == 796046 && b == 360267) ? 16 :
  (ln == 4 && a == 505977 && b == 588186) ? 32 :
  (ln == 8 && a == 192847 && b == 667919) ? 64 :
  (ln == 12 && a == 576055 && b == 965802) ? 128 :
  (ln == 15 && a == 662090 && b == 88569) ? 256 :
  (ln == 13 && a == 319834 && b == 895423) ? 512 :
  (ln == 15 && a == 833820 && b == 801191) ? 1024 :
  (ln == 7 && a == 129945 && b == 8184) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 2 || bit == 4 || bit == 8 || bit == 16 || bit == 2048) ? 1 : 0;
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
  (is_sec_prospector(a, b, ln) == 0) ? set_err(s, 4) :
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 115) in
  let a19 = wr(a18, 2019, 116) in
  let a20 = wr(a19, 2020, 114) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 99) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 101) in
  let a26 = wr(a25, 2026, 115) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 34) in
  let a32 = wr(a31, 2032, 109) in
  let a33 = wr(a32, 2033, 101) in
  let a34 = wr(a33, 2034, 100) in
  let a35 = wr(a34, 2035, 105) in
  let a36 = wr(a35, 2036, 117) in
  let a37 = wr(a36, 2037, 109) in
  let a38 = wr(a37, 2038, 104) in
  let a39 = wr(a38, 2039, 105) in
  let a40 = wr(a39, 2040, 103) in
  let a41 = wr(a40, 2041, 104) in
  let a42 = wr(a41, 2042, 34) in
  wr(a42, 2043, 10);

fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_check(s1, 44) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 115) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 45) in
  let a23 = wr(a22, 2023, 119) in
  let a24 = wr(a23, 2024, 97) in
  let a25 = wr(a24, 2025, 114) in
  let a26 = wr(a25, 2026, 110) in
  let a27 = wr(a26, 2027, 105) in
  let a28 = wr(a27, 2028, 110) in
  let a29 = wr(a28, 2029, 103) in
  let a30 = wr(a29, 2030, 115) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 61) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 116) in
  let a35 = wr(a34, 2035, 114) in
  let a36 = wr(a35, 2036, 117) in
  let a37 = wr(a36, 2037, 101) in
  wr(a37, 2038, 10);

fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_check(s1, 39) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 100) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 99) in
  let a21 = wr(a20, 2021, 45) in
  let a22 = wr(a21, 2022, 119) in
  let a23 = wr(a22, 2023, 97) in
  let a24 = wr(a23, 2024, 114) in
  let a25 = wr(a24, 2025, 110) in
  let a26 = wr(a25, 2026, 105) in
  let a27 = wr(a26, 2027, 110) in
  let a28 = wr(a27, 2028, 103) in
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

fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_check(s1, 39) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 109) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 109) in
  let a21 = wr(a20, 2021, 98) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 114) in
  let a24 = wr(a23, 2024, 45) in
  let a25 = wr(a24, 2025, 119) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 110) in
  let a29 = wr(a28, 2029, 105) in
  let a30 = wr(a29, 2030, 110) in
  let a31 = wr(a30, 2031, 103) in
  let a32 = wr(a31, 2032, 115) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 61) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 102) in
  let a37 = wr(a36, 2037, 97) in
  let a38 = wr(a37, 2038, 108) in
  let a39 = wr(a38, 2039, 115) in
  let a40 = wr(a39, 2040, 101) in
  wr(a40, 2041, 10);

fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_check(s1, 42) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 117) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 111) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 101) in
  let a26 = wr(a25, 2026, 99) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 114) in
  let a33 = wr(a32, 2033, 117) in
  let a34 = wr(a33, 2034, 101) in
  wr(a34, 2035, 10);

fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_check(s1, 36) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 117) in
  let a19 = wr(a18, 2019, 115) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 115) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 91) in
  let a26 = wr(a25, 2026, 34) in
  let a27 = wr(a26, 2027, 100) in
  let a28 = wr(a27, 2028, 106) in
  let a29 = wr(a28, 2029, 97) in
  let a30 = wr(a29, 2030, 110) in
  let a31 = wr(a30, 2031, 103) in
  let a32 = wr(a31, 2032, 111) in
  let a33 = wr(a32, 2033, 34) in
  let a34 = wr(a33, 2034, 44) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 34) in
  let a37 = wr(a36, 2037, 99) in
  let a38 = wr(a37, 2038, 101) in
  let a39 = wr(a38, 2039, 108) in
  let a40 = wr(a39, 2040, 101) in
  let a41 = wr(a40, 2041, 114) in
  let a42 = wr(a41, 2042, 121) in
  let a43 = wr(a42, 2043, 34) in
  let a44 = wr(a43, 2044, 93) in
  wr(a44, 2045, 10);

fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_check(s1, 46) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 110) in
  let a20 = wr(a19, 2020, 104) in
  let a21 = wr(a20, 2021, 101) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 105) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 115) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 61) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 91) in
  let a30 = wr(a29, 2030, 34) in
  let a31 = wr(a30, 2031, 98) in
  let a32 = wr(a31, 2032, 97) in
  let a33 = wr(a32, 2033, 115) in
  let a34 = wr(a33, 2034, 101) in
  let a35 = wr(a34, 2035, 34) in
  let a36 = wr(a35, 2036, 93) in
  wr(a36, 2037, 10);

fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_check(s1, 38) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 103) in
  let a20 = wr(a19, 2020, 110) in
  let a21 = wr(a20, 2021, 111) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 45) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 104) in
  let a29 = wr(a28, 2029, 115) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 61) in
  let a32 = wr(a31, 2032, 32) in
  let a33 = wr(a32, 2033, 91) in
  let a34 = wr(a33, 2034, 34) in
  let a35 = wr(a34, 2035, 100) in
  let a36 = wr(a35, 2036, 111) in
  let a37 = wr(a36, 2037, 99) in
  let a38 = wr(a37, 2038, 115) in
  let a39 = wr(a38, 2039, 34) in
  let a40 = wr(a39, 2040, 44) in
  let a41 = wr(a40, 2041, 32) in
  let a42 = wr(a41, 2042, 34) in
  let a43 = wr(a42, 2043, 98) in
  let a44 = wr(a43, 2044, 117) in
  let a45 = wr(a44, 2045, 105) in
  let a46 = wr(a45, 2046, 108) in
  let a47 = wr(a46, 2047, 100) in
  let a48 = wr(a47, 2048, 34) in
  let a49 = wr(a48, 2049, 93) in
  wr(a49, 2050, 10);

fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_check(s1, 51) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 103) in
  let a20 = wr(a19, 2020, 110) in
  let a21 = wr(a20, 2021, 111) in
  let a22 = wr(a21, 2022, 114) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 45) in
  let a25 = wr(a24, 2025, 112) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 101) in
  let a30 = wr(a29, 2030, 114) in
  let a31 = wr(a30, 2031, 110) in
  let a32 = wr(a31, 2032, 115) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 61) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 91) in
  let a37 = wr(a36, 2037, 34) in
  let a38 = wr(a37, 2038, 94) in
  let a39 = wr(a38, 2039, 46) in
  let a40 = wr(a39, 2040, 42) in
  let a41 = wr(a40, 2041, 95) in
  let a42 = wr(a41, 2042, 112) in
  let a43 = wr(a42, 2043, 98) in
  let a44 = wr(a43, 2044, 50) in
  let a45 = wr(a44, 2045, 92) in
  let a46 = wr(a45, 2046, 46) in
  let a47 = wr(a46, 2047, 112) in
  let a48 = wr(a47, 2048, 121) in
  let a49 = wr(a48, 2049, 36) in
  let a50 = wr(a49, 2050, 34) in
  let a51 = wr(a50, 2051, 93) in
  wr(a51, 2052, 10);

fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_check(s1, 53) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 117) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 112) in
  let a22 = wr(a21, 2022, 117) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 45) in
  let a25 = wr(a24, 2025, 102) in
  let a26 = wr(a25, 2026, 111) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 109) in
  let a29 = wr(a28, 2029, 97) in
  let a30 = wr(a29, 2030, 116) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 61) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 34) in
  let a35 = wr(a34, 2035, 103) in
  let a36 = wr(a35, 2036, 114) in
  let a37 = wr(a36, 2037, 111) in
  let a38 = wr(a37, 2038, 117) in
  let a39 = wr(a38, 2039, 112) in
  let a40 = wr(a39, 2040, 101) in
  let a41 = wr(a40, 2041, 100) in
  let a42 = wr(a41, 2042, 34) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 109) in
  let a19 = wr(a18, 2019, 97) in
  let a20 = wr(a19, 2020, 120) in
  let a21 = wr(a20, 2021, 45) in
  let a22 = wr(a21, 2022, 108) in
  let a23 = wr(a22, 2023, 105) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 101) in
  let a26 = wr(a25, 2026, 45) in
  let a27 = wr(a26, 2027, 108) in
  let a28 = wr(a27, 2028, 101) in
  let a29 = wr(a28, 2029, 110) in
  let a30 = wr(a29, 2030, 103) in
  let a31 = wr(a30, 2031, 116) in
  let a32 = wr(a31, 2032, 104) in
  let a33 = wr(a32, 2033, 32) in
  let a34 = wr(a33, 2034, 61) in
  let a35 = wr(a34, 2035, 32) in
  let a36 = wr(a35, 2036, 49) in
  let a37 = wr(a36, 2037, 50) in
  let a38 = wr(a37, 2038, 48) in
  wr(a38, 2039, 10);

fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_check(s1, 40) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 98) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 110) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 114) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 101) in
  wr(a31, 2032, 10);

fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_check(s1, 33) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 27, p);

fn load_t12(s:ints) -> ints =
  let a0 = wr(s, 2000, 115) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 114) in
  let a3 = wr(a2, 2003, 105) in
  let a4 = wr(a3, 2004, 99) in
  let a5 = wr(a4, 2005, 116) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 115) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 34) in
  let a14 = wr(a13, 2014, 104) in
  let a15 = wr(a14, 2015, 105) in
  let a16 = wr(a15, 2016, 103) in
  let a17 = wr(a16, 2017, 104) in
  let a18 = wr(a17, 2018, 34) in
  wr(a18, 2019, 10);

fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_check(s1, 20) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 28, p);

fn load_t13(s:ints) -> ints =
  let a0 = wr(s, 2000, 116) in
  let a1 = wr(a0, 2001, 101) in
  let a2 = wr(a1, 2002, 115) in
  let a3 = wr(a2, 2003, 116) in
  let a4 = wr(a3, 2004, 45) in
  let a5 = wr(a4, 2005, 119) in
  let a6 = wr(a5, 2006, 97) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 110) in
  let a9 = wr(a8, 2009, 105) in
  let a10 = wr(a9, 2010, 110) in
  let a11 = wr(a10, 2011, 103) in
  let a12 = wr(a11, 2012, 115) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 61) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 102) in
  let a17 = wr(a16, 2017, 97) in
  let a18 = wr(a17, 2018, 108) in
  let a19 = wr(a18, 2019, 115) in
  let a20 = wr(a19, 2020, 101) in
  wr(a20, 2021, 10);

fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_check(s1, 22) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 29, p);

fn load_t14(s:ints) -> ints =
  let a0 = wr(s, 2000, 100) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 99) in
  let a3 = wr(a2, 2003, 45) in
  let a4 = wr(a3, 2004, 119) in
  let a5 = wr(a4, 2005, 97) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 105) in
  let a9 = wr(a8, 2009, 110) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 115) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 61) in
  let a14 = wr(a13, 2014, 32) in
  let a15 = wr(a14, 2015, 116) in
  let a16 = wr(a15, 2016, 114) in
  let a17 = wr(a16, 2017, 117) in
  let a18 = wr(a17, 2018, 101) in
  wr(a18, 2019, 10);

fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_check(s1, 20) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 30, p);

fn load_t15(s:ints) -> ints =
  let a0 = wr(s, 2000, 109) in
  let a1 = wr(a0, 2001, 101) in
  let a2 = wr(a1, 2002, 109) in
  let a3 = wr(a2, 2003, 98) in
  let a4 = wr(a3, 2004, 101) in
  let a5 = wr(a4, 2005, 114) in
  let a6 = wr(a5, 2006, 45) in
  let a7 = wr(a6, 2007, 119) in
  let a8 = wr(a7, 2008, 97) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 110) in
  let a11 = wr(a10, 2011, 105) in
  let a12 = wr(a11, 2012, 110) in
  let a13 = wr(a12, 2013, 103) in
  let a14 = wr(a13, 2014, 115) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 114) in
  let a20 = wr(a19, 2020, 117) in
  let a21 = wr(a20, 2021, 101) in
  wr(a21, 2022, 10);

fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_check(s1, 23) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 31, p);

fn load_t16(s:ints) -> ints =
  let a0 = wr(s, 2000, 97) in
  let a1 = wr(a0, 2001, 117) in
  let a2 = wr(a1, 2002, 116) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 99) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 102) in
  let a14 = wr(a13, 2014, 97) in
  let a15 = wr(a14, 2015, 108) in
  let a16 = wr(a15, 2016, 115) in
  let a17 = wr(a16, 2017, 101) in
  wr(a17, 2018, 10);

fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 32, p);

fn load_t17(s:ints) -> ints =
  let a0 = wr(s, 2000, 117) in
  let a1 = wr(a0, 2001, 115) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 115) in
  let a4 = wr(a3, 2004, 32) in
  let a5 = wr(a4, 2005, 61) in
  let a6 = wr(a5, 2006, 32) in
  let a7 = wr(a6, 2007, 91) in
  let a8 = wr(a7, 2008, 34) in
  let a9 = wr(a8, 2009, 102) in
  let a10 = wr(a9, 2010, 108) in
  let a11 = wr(a10, 2011, 97) in
  let a12 = wr(a11, 2012, 115) in
  let a13 = wr(a12, 2013, 107) in
  let a14 = wr(a13, 2014, 34) in
  let a15 = wr(a14, 2015, 93) in
  wr(a15, 2016, 10);

fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 33, p);

fn load_t18(s:ints) -> ints =
  let a0 = wr(s, 2000, 105) in
  let a1 = wr(a0, 2001, 110) in
  let a2 = wr(a1, 2002, 104) in
  let a3 = wr(a2, 2003, 101) in
  let a4 = wr(a3, 2004, 114) in
  let a5 = wr(a4, 2005, 105) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 115) in
  let a8 = wr(a7, 2008, 32) in
  let a9 = wr(a8, 2009, 61) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 91) in
  let a12 = wr(a11, 2012, 34) in
  let a13 = wr(a12, 2013, 115) in
  let a14 = wr(a13, 2014, 116) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 105) in
  let a17 = wr(a16, 2017, 99) in
  let a18 = wr(a17, 2018, 116) in
  let a19 = wr(a18, 2019, 34) in
  let a20 = wr(a19, 2020, 93) in
  wr(a20, 2021, 10);

fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_check(s1, 22) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 34, p);

fn load_t19(s:ints) -> ints =
  let a0 = wr(s, 2000, 105) in
  let a1 = wr(a0, 2001, 103) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 114) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 45) in
  let a7 = wr(a6, 2007, 112) in
  let a8 = wr(a7, 2008, 97) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 104) in
  let a11 = wr(a10, 2011, 115) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 61) in
  let a14 = wr(a13, 2014, 32) in
  let a15 = wr(a14, 2015, 91) in
  let a16 = wr(a15, 2016, 34) in
  let a17 = wr(a16, 2017, 109) in
  let a18 = wr(a17, 2018, 105) in
  let a19 = wr(a18, 2019, 103) in
  let a20 = wr(a19, 2020, 114) in
  let a21 = wr(a20, 2021, 97) in
  let a22 = wr(a21, 2022, 116) in
  let a23 = wr(a22, 2023, 105) in
  let a24 = wr(a23, 2024, 111) in
  let a25 = wr(a24, 2025, 110) in
  let a26 = wr(a25, 2026, 115) in
  let a27 = wr(a26, 2027, 34) in
  let a28 = wr(a27, 2028, 93) in
  wr(a28, 2029, 10);

fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_check(s1, 30) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 35, p);

fn load_t20(s:ints) -> ints =
  let a0 = wr(s, 2000, 105) in
  let a1 = wr(a0, 2001, 103) in
  let a2 = wr(a1, 2002, 110) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 114) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 45) in
  let a7 = wr(a6, 2007, 112) in
  let a8 = wr(a7, 2008, 97) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 114) in
  let a13 = wr(a12, 2013, 110) in
  let a14 = wr(a13, 2014, 115) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 91) in
  let a19 = wr(a18, 2019, 34) in
  let a20 = wr(a19, 2020, 103) in
  let a21 = wr(a20, 2021, 101) in
  let a22 = wr(a21, 2022, 110) in
  let a23 = wr(a22, 2023, 47) in
  let a24 = wr(a23, 2024, 46) in
  let a25 = wr(a24, 2025, 42) in
  let a26 = wr(a25, 2026, 34) in
  let a27 = wr(a26, 2027, 93) in
  wr(a27, 2028, 10);

fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 36, p);

fn load_t21(s:ints) -> ints =
  let a0 = wr(s, 2000, 111) in
  let a1 = wr(a0, 2001, 117) in
  let a2 = wr(a1, 2002, 116) in
  let a3 = wr(a2, 2003, 112) in
  let a4 = wr(a3, 2004, 117) in
  let a5 = wr(a4, 2005, 116) in
  let a6 = wr(a5, 2006, 45) in
  let a7 = wr(a6, 2007, 102) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 109) in
  let a11 = wr(a10, 2011, 97) in
  let a12 = wr(a11, 2012, 116) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 61) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 34) in
  let a17 = wr(a16, 2017, 106) in
  let a18 = wr(a17, 2018, 115) in
  let a19 = wr(a18, 2019, 111) in
  let a20 = wr(a19, 2020, 110) in
  let a21 = wr(a20, 2021, 34) in
  wr(a21, 2022, 10);

fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_check(s1, 23) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 37, p);

fn load_t22(s:ints) -> ints =
  let a0 = wr(s, 2000, 109) in
  let a1 = wr(a0, 2001, 97) in
  let a2 = wr(a1, 2002, 120) in
  let a3 = wr(a2, 2003, 45) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 105) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 45) in
  let a9 = wr(a8, 2009, 108) in
  let a10 = wr(a9, 2010, 101) in
  let a11 = wr(a10, 2011, 110) in
  let a12 = wr(a11, 2012, 103) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 104) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 56) in
  let a19 = wr(a18, 2019, 56) in
  wr(a19, 2020, 10);

fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_check(s1, 21) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 38, p);

fn load_t23(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 102) in
  let a11 = wr(a10, 2011, 97) in
  let a12 = wr(a11, 2012, 108) in
  let a13 = wr(a12, 2013, 115) in
  let a14 = wr(a13, 2014, 101) in
  wr(a14, 2015, 10);

fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_check(s1, 16) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 13) in
  let a18 = wr(a17, 2018, 10) in
  let a19 = wr(a18, 2019, 115) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 105) in
  let a23 = wr(a22, 2023, 99) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 110) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 32) in
  let a30 = wr(a29, 2030, 61) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 34) in
  let a33 = wr(a32, 2033, 118) in
  let a34 = wr(a33, 2034, 101) in
  let a35 = wr(a34, 2035, 114) in
  let a36 = wr(a35, 2036, 121) in
  let a37 = wr(a36, 2037, 104) in
  let a38 = wr(a37, 2038, 105) in
  let a39 = wr(a38, 2039, 103) in
  let a40 = wr(a39, 2040, 104) in
  let a41 = wr(a40, 2041, 34) in
  let a42 = wr(a41, 2042, 13) in
  let a43 = wr(a42, 2043, 10) in
  let a44 = wr(a43, 2044, 98) in
  let a45 = wr(a44, 2045, 108) in
  let a46 = wr(a45, 2046, 101) in
  let a47 = wr(a46, 2047, 110) in
  let a48 = wr(a47, 2048, 100) in
  let a49 = wr(a48, 2049, 101) in
  let a50 = wr(a49, 2050, 114) in
  let a51 = wr(a50, 2051, 32) in
  let a52 = wr(a51, 2052, 61) in
  let a53 = wr(a52, 2053, 32) in
  let a54 = wr(a53, 2054, 116) in
  let a55 = wr(a54, 2055, 114) in
  let a56 = wr(a55, 2056, 117) in
  let a57 = wr(a56, 2057, 101) in
  let a58 = wr(a57, 2058, 13) in
  wr(a58, 2059, 10);

fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_check(s1, 60) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 40, p);

fn load_t25(s:ints) -> ints =
  let a0 = wr(s, 2000, 35) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 80) in
  let a3 = wr(a2, 2003, 114) in
  let a4 = wr(a3, 2004, 111) in
  let a5 = wr(a4, 2005, 115) in
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 99) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 111) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 99) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 110) in
  let a16 = wr(a15, 2016, 102) in
  let a17 = wr(a16, 2017, 105) in
  let a18 = wr(a17, 2018, 103) in
  let a19 = wr(a18, 2019, 10) in
  let a20 = wr(a19, 2020, 91) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 111) in
  let a23 = wr(a22, 2023, 111) in
  let a24 = wr(a23, 2024, 108) in
  let a25 = wr(a24, 2025, 46) in
  let a26 = wr(a25, 2026, 112) in
  let a27 = wr(a26, 2027, 114) in
  let a28 = wr(a27, 2028, 111) in
  let a29 = wr(a28, 2029, 115) in
  let a30 = wr(a29, 2030, 112) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 99) in
  let a33 = wr(a32, 2033, 116) in
  let a34 = wr(a33, 2034, 111) in
  let a35 = wr(a34, 2035, 114) in
  let a36 = wr(a35, 2036, 93) in
  let a37 = wr(a36, 2037, 10) in
  let a38 = wr(a37, 2038, 35) in
  let a39 = wr(a38, 2039, 32) in
  let a40 = wr(a39, 2040, 115) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 114) in
  let a43 = wr(a42, 2043, 105) in
  let a44 = wr(a43, 2044, 99) in
  let a45 = wr(a44, 2045, 116) in
  let a46 = wr(a45, 2046, 10) in
  let a47 = wr(a46, 2047, 115) in
  let a48 = wr(a47, 2048, 116) in
  let a49 = wr(a48, 2049, 114) in
  let a50 = wr(a49, 2050, 105) in
  let a51 = wr(a50, 2051, 99) in
  let a52 = wr(a51, 2052, 116) in
  let a53 = wr(a52, 2053, 110) in
  let a54 = wr(a53, 2054, 101) in
  let a55 = wr(a54, 2055, 115) in
  let a56 = wr(a55, 2056, 115) in
  let a57 = wr(a56, 2057, 32) in
  let a58 = wr(a57, 2058, 61) in
  let a59 = wr(a58, 2059, 32) in
  let a60 = wr(a59, 2060, 34) in
  let a61 = wr(a60, 2061, 104) in
  let a62 = wr(a61, 2062, 105) in
  let a63 = wr(a62, 2063, 103) in
  let a64 = wr(a63, 2064, 104) in
  let a65 = wr(a64, 2065, 34) in
  wr(a65, 2066, 10);

fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_check(s1, 67) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 41, p);

fn load_t26(s:ints) -> ints =
  let a0 = wr(s, 2000, 109) in
  let a1 = wr(a0, 2001, 97) in
  let a2 = wr(a1, 2002, 120) in
  let a3 = wr(a2, 2003, 45) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 105) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 45) in
  let a9 = wr(a8, 2009, 108) in
  let a10 = wr(a9, 2010, 101) in
  let a11 = wr(a10, 2011, 110) in
  let a12 = wr(a11, 2012, 103) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 104) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 61) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 49) in
  let a19 = wr(a18, 2019, 48) in
  let a20 = wr(a19, 2020, 48) in
  let a21 = wr(a20, 2021, 32) in
  let a22 = wr(a21, 2022, 35) in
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
  let a0 = wr(s, 2000, 97) in
  let a1 = wr(a0, 2001, 117) in
  let a2 = wr(a1, 2002, 116) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 99) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 117) in
  wr(a15, 2016, 101);

fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_check(s1, 17) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 43, p);

fn load_t28(s:ints) -> ints =
  let a0 = wr(s, 2000, 111) in
  let a1 = wr(a0, 2001, 117) in
  let a2 = wr(a1, 2002, 116) in
  let a3 = wr(a2, 2003, 112) in
  let a4 = wr(a3, 2004, 117) in
  let a5 = wr(a4, 2005, 116) in
  let a6 = wr(a5, 2006, 45) in
  let a7 = wr(a6, 2007, 102) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 114) in
  let a10 = wr(a9, 2010, 109) in
  let a11 = wr(a10, 2011, 97) in
  let a12 = wr(a11, 2012, 116) in
  let a13 = wr(a12, 2013, 32) in
  let a14 = wr(a13, 2014, 61) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 39) in
  let a17 = wr(a16, 2017, 116) in
  let a18 = wr(a17, 2018, 101) in
  let a19 = wr(a18, 2019, 120) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 39) in
  wr(a21, 2022, 10);

fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_check(s1, 23) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 44, p);

fn load_t29(s:ints) -> ints =
  let a0 = wr(s, 2000, 32) in
  let a1 = wr(a0, 2001, 32) in
  let a2 = wr(a1, 2002, 109) in
  let a3 = wr(a2, 2003, 97) in
  let a4 = wr(a3, 2004, 120) in
  let a5 = wr(a4, 2005, 45) in
  let a6 = wr(a5, 2006, 108) in
  let a7 = wr(a6, 2007, 105) in
  let a8 = wr(a7, 2008, 110) in
  let a9 = wr(a8, 2009, 101) in
  let a10 = wr(a9, 2010, 45) in
  let a11 = wr(a10, 2011, 108) in
  let a12 = wr(a11, 2012, 101) in
  let a13 = wr(a12, 2013, 110) in
  let a14 = wr(a13, 2014, 103) in
  let a15 = wr(a14, 2015, 116) in
  let a16 = wr(a15, 2016, 104) in
  let a17 = wr(a16, 2017, 32) in
  let a18 = wr(a17, 2018, 32) in
  let a19 = wr(a18, 2019, 32) in
  let a20 = wr(a19, 2020, 61) in
  let a21 = wr(a20, 2021, 32) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 32) in
  let a24 = wr(a23, 2024, 57) in
  let a25 = wr(a24, 2025, 57) in
  let a26 = wr(a25, 2026, 32) in
  let a27 = wr(a26, 2027, 32) in
  wr(a27, 2028, 10);

fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_check(s1, 29) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err == 0 && ok == 1) ? 1 : 0 in
  wr(s2, 45, p);

fn load_t30(s:ints) -> ints =
  let a0 = wr(s, 2000, 117) in
  let a1 = wr(a0, 2001, 115) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 115) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 115) in
  let a19 = wr(a18, 2019, 116) in
  let a20 = wr(a19, 2020, 114) in
  let a21 = wr(a20, 2021, 105) in
  let a22 = wr(a21, 2022, 99) in
  let a23 = wr(a22, 2023, 116) in
  let a24 = wr(a23, 2024, 110) in
  let a25 = wr(a24, 2025, 101) in
  let a26 = wr(a25, 2026, 115) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 34) in
  let a32 = wr(a31, 2032, 104) in
  let a33 = wr(a32, 2033, 105) in
  let a34 = wr(a33, 2034, 103) in
  let a35 = wr(a34, 2035, 104) in
  let a36 = wr(a35, 2036, 34) in
  let a37 = wr(a36, 2037, 10) in
  let a38 = wr(a37, 2038, 116) in
  let a39 = wr(a38, 2039, 101) in
  let a40 = wr(a39, 2040, 115) in
  let a41 = wr(a40, 2041, 116) in
  let a42 = wr(a41, 2042, 45) in
  let a43 = wr(a42, 2043, 119) in
  let a44 = wr(a43, 2044, 97) in
  let a45 = wr(a44, 2045, 114) in
  let a46 = wr(a45, 2046, 110) in
  let a47 = wr(a46, 2047, 105) in
  let a48 = wr(a47, 2048, 110) in
  let a49 = wr(a48, 2049, 103) in
  let a50 = wr(a49, 2050, 115) in
  let a51 = wr(a50, 2051, 32) in
  let a52 = wr(a51, 2052, 61) in
  let a53 = wr(a52, 2053, 32) in
  let a54 = wr(a53, 2054, 116) in
  let a55 = wr(a54, 2055, 114) in
  let a56 = wr(a55, 2056, 117) in
  let a57 = wr(a56, 2057, 101) in
  let a58 = wr(a57, 2058, 10) in
  let a59 = wr(a58, 2059, 100) in
  let a60 = wr(a59, 2060, 111) in
  let a61 = wr(a60, 2061, 99) in
  let a62 = wr(a61, 2062, 45) in
  let a63 = wr(a62, 2063, 119) in
  let a64 = wr(a63, 2064, 97) in
  let a65 = wr(a64, 2065, 114) in
  let a66 = wr(a65, 2066, 110) in
  let a67 = wr(a66, 2067, 105) in
  let a68 = wr(a67, 2068, 110) in
  let a69 = wr(a68, 2069, 103) in
  let a70 = wr(a69, 2070, 115) in
  let a71 = wr(a70, 2071, 32) in
  let a72 = wr(a71, 2072, 61) in
  let a73 = wr(a72, 2073, 32) in
  let a74 = wr(a73, 2074, 102) in
  let a75 = wr(a74, 2075, 97) in
  let a76 = wr(a75, 2076, 108) in
  let a77 = wr(a76, 2077, 115) in
  let a78 = wr(a77, 2078, 101) in
  let a79 = wr(a78, 2079, 10) in
  let a80 = wr(a79, 2080, 109) in
  let a81 = wr(a80, 2081, 101) in
  let a82 = wr(a81, 2082, 109) in
  let a83 = wr(a82, 2083, 98) in
  let a84 = wr(a83, 2084, 101) in
  let a85 = wr(a84, 2085, 114) in
  let a86 = wr(a85, 2086, 45) in
  let a87 = wr(a86, 2087, 119) in
  let a88 = wr(a87, 2088, 97) in
  let a89 = wr(a88, 2089, 114) in
  let a90 = wr(a89, 2090, 110) in
  let a91 = wr(a90, 2091, 105) in
  let a92 = wr(a91, 2092, 110) in
  let a93 = wr(a92, 2093, 103) in
  let a94 = wr(a93, 2094, 115) in
  let a95 = wr(a94, 2095, 32) in
  let a96 = wr(a95, 2096, 61) in
  let a97 = wr(a96, 2097, 32) in
  let a98 = wr(a97, 2098, 102) in
  let a99 = wr(a98, 2099, 97) in
  let a100 = wr(a99, 2100, 108) in
  let a101 = wr(a100, 2101, 115) in
  let a102 = wr(a101, 2102, 101) in
  let a103 = wr(a102, 2103, 10) in
  let a104 = wr(a103, 2104, 97) in
  let a105 = wr(a104, 2105, 117) in
  let a106 = wr(a105, 2106, 116) in
  let a107 = wr(a106, 2107, 111) in
  let a108 = wr(a107, 2108, 100) in
  let a109 = wr(a108, 2109, 101) in
  let a110 = wr(a109, 2110, 116) in
  let a111 = wr(a110, 2111, 101) in
  let a112 = wr(a111, 2112, 99) in
  let a113 = wr(a112, 2113, 116) in
  let a114 = wr(a113, 2114, 32) in
  let a115 = wr(a114, 2115, 61) in
  let a116 = wr(a115, 2116, 32) in
  let a117 = wr(a116, 2117, 116) in
  let a118 = wr(a117, 2118, 114) in
  let a119 = wr(a118, 2119, 117) in
  let a120 = wr(a119, 2120, 101) in
  let a121 = wr(a120, 2121, 10) in
  let a122 = wr(a121, 2122, 117) in
  let a123 = wr(a122, 2123, 115) in
  let a124 = wr(a123, 2124, 101) in
  let a125 = wr(a124, 2125, 115) in
  let a126 = wr(a125, 2126, 32) in
  let a127 = wr(a126, 2127, 61) in
  let a128 = wr(a127, 2128, 32) in
  let a129 = wr(a128, 2129, 91) in
  let a130 = wr(a129, 2130, 34) in
  let a131 = wr(a130, 2131, 100) in
  let a132 = wr(a131, 2132, 106) in
  let a133 = wr(a132, 2133, 97) in
  let a134 = wr(a133, 2134, 110) in
  let a135 = wr(a134, 2135, 103) in
  let a136 = wr(a135, 2136, 111) in
  let a137 = wr(a136, 2137, 34) in
  let a138 = wr(a137, 2138, 93) in
  let a139 = wr(a138, 2139, 10) in
  let a140 = wr(a139, 2140, 105) in
  let a141 = wr(a140, 2141, 110) in
  let a142 = wr(a141, 2142, 104) in
  let a143 = wr(a142, 2143, 101) in
  let a144 = wr(a143, 2144, 114) in
  let a145 = wr(a144, 2145, 105) in
  let a146 = wr(a145, 2146, 116) in
  let a147 = wr(a146, 2147, 115) in
  let a148 = wr(a147, 2148, 32) in
  let a149 = wr(a148, 2149, 61) in
  let a150 = wr(a149, 2150, 32) in
  let a151 = wr(a150, 2151, 91) in
  let a152 = wr(a151, 2152, 34) in
  let a153 = wr(a152, 2153, 98) in
  let a154 = wr(a153, 2154, 97) in
  let a155 = wr(a154, 2155, 115) in
  let a156 = wr(a155, 2156, 101) in
  let a157 = wr(a156, 2157, 34) in
  let a158 = wr(a157, 2158, 93) in
  let a159 = wr(a158, 2159, 10) in
  let a160 = wr(a159, 2160, 105) in
  let a161 = wr(a160, 2161, 103) in
  let a162 = wr(a161, 2162, 110) in
  let a163 = wr(a162, 2163, 111) in
  let a164 = wr(a163, 2164, 114) in
  let a165 = wr(a164, 2165, 101) in
  let a166 = wr(a165, 2166, 45) in
  let a167 = wr(a166, 2167, 112) in
  let a168 = wr(a167, 2168, 97) in
  let a169 = wr(a168, 2169, 116) in
  let a170 = wr(a169, 2170, 104) in
  let a171 = wr(a170, 2171, 115) in
  let a172 = wr(a171, 2172, 32) in
  let a173 = wr(a172, 2173, 61) in
  let a174 = wr(a173, 2174, 32) in
  let a175 = wr(a174, 2175, 91) in
  let a176 = wr(a175, 2176, 34) in
  let a177 = wr(a176, 2177, 100) in
  let a178 = wr(a177, 2178, 111) in
  let a179 = wr(a178, 2179, 99) in
  let a180 = wr(a179, 2180, 115) in
  let a181 = wr(a180, 2181, 34) in
  let a182 = wr(a181, 2182, 93) in
  let a183 = wr(a182, 2183, 10) in
  let a184 = wr(a183, 2184, 105) in
  let a185 = wr(a184, 2185, 103) in
  let a186 = wr(a185, 2186, 110) in
  let a187 = wr(a186, 2187, 111) in
  let a188 = wr(a187, 2188, 114) in
  let a189 = wr(a188, 2189, 101) in
  let a190 = wr(a189, 2190, 45) in
  let a191 = wr(a190, 2191, 112) in
  let a192 = wr(a191, 2192, 97) in
  let a193 = wr(a192, 2193, 116) in
  let a194 = wr(a193, 2194, 116) in
  let a195 = wr(a194, 2195, 101) in
  let a196 = wr(a195, 2196, 114) in
  let a197 = wr(a196, 2197, 110) in
  let a198 = wr(a197, 2198, 115) in
  let a199 = wr(a198, 2199, 32) in
  let a200 = wr(a199, 2200, 61) in
  let a201 = wr(a200, 2201, 32) in
  let a202 = wr(a201, 2202, 91) in
  let a203 = wr(a202, 2203, 34) in
  let a204 = wr(a203, 2204, 103) in
  let a205 = wr(a204, 2205, 101) in
  let a206 = wr(a205, 2206, 110) in
  let a207 = wr(a206, 2207, 34) in
  let a208 = wr(a207, 2208, 93) in
  let a209 = wr(a208, 2209, 10) in
  let a210 = wr(a209, 2210, 111) in
  let a211 = wr(a210, 2211, 117) in
  let a212 = wr(a211, 2212, 116) in
  let a213 = wr(a212, 2213, 112) in
  let a214 = wr(a213, 2214, 117) in
  let a215 = wr(a214, 2215, 116) in
  let a216 = wr(a215, 2216, 45) in
  let a217 = wr(a216, 2217, 102) in
  let a218 = wr(a217, 2218, 111) in
  let a219 = wr(a218, 2219, 114) in
  let a220 = wr(a219, 2220, 109) in
  let a221 = wr(a220, 2221, 97) in
  let a222 = wr(a221, 2222, 116) in
  let a223 = wr(a222, 2223, 32) in
  let a224 = wr(a223, 2224, 61) in
  let a225 = wr(a224, 2225, 32) in
  let a226 = wr(a225, 2226, 34) in
  let a227 = wr(a226, 2227, 103) in
  let a228 = wr(a227, 2228, 114) in
  let a229 = wr(a228, 2229, 111) in
  let a230 = wr(a229, 2230, 117) in
  let a231 = wr(a230, 2231, 112) in
  let a232 = wr(a231, 2232, 101) in
  let a233 = wr(a232, 2233, 100) in
  let a234 = wr(a233, 2234, 34) in
  let a235 = wr(a234, 2235, 10) in
  let a236 = wr(a235, 2236, 109) in
  let a237 = wr(a236, 2237, 97) in
  let a238 = wr(a237, 2238, 120) in
  let a239 = wr(a238, 2239, 45) in
  let a240 = wr(a239, 2240, 108) in
  let a241 = wr(a240, 2241, 105) in
  let a242 = wr(a241, 2242, 110) in
  let a243 = wr(a242, 2243, 101) in
  let a244 = wr(a243, 2244, 45) in
  let a245 = wr(a244, 2245, 108) in
  let a246 = wr(a245, 2246, 101) in
  let a247 = wr(a246, 2247, 110) in
  let a248 = wr(a247, 2248, 103) in
  let a249 = wr(a248, 2249, 116) in
  let a250 = wr(a249, 2250, 104) in
  let a251 = wr(a250, 2251, 32) in
  let a252 = wr(a251, 2252, 61) in
  let a253 = wr(a252, 2253, 32) in
  let a254 = wr(a253, 2254, 49) in
  let a255 = wr(a254, 2255, 50) in
  let a256 = wr(a255, 2256, 48) in
  let a257 = wr(a256, 2257, 10) in
  let a258 = wr(a257, 2258, 98) in
  let a259 = wr(a258, 2259, 108) in
  let a260 = wr(a259, 2260, 101) in
  let a261 = wr(a260, 2261, 110) in
  let a262 = wr(a261, 2262, 100) in
  let a263 = wr(a262, 2263, 101) in
  let a264 = wr(a263, 2264, 114) in
  let a265 = wr(a264, 2265, 32) in
  let a266 = wr(a265, 2266, 61) in
  let a267 = wr(a266, 2267, 32) in
  let a268 = wr(a267, 2268, 116) in
  let a269 = wr(a268, 2269, 114) in
  let a270 = wr(a269, 2270, 117) in
  let a271 = wr(a270, 2271, 101) in
  wr(a271, 2272, 10);

fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_check(s1, 273) in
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
  let a12 = wr(a11, 2012, 115) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 105) in
  let a16 = wr(a15, 2016, 99) in
  let a17 = wr(a16, 2017, 116) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 101) in
  let a20 = wr(a19, 2020, 115) in
  let a21 = wr(a20, 2021, 115) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 34) in
  let a26 = wr(a25, 2026, 104) in
  let a27 = wr(a26, 2027, 105) in
  let a28 = wr(a27, 2028, 103) in
  let a29 = wr(a28, 2029, 104) in
  let a30 = wr(a29, 2030, 34) in
  wr(a30, 2031, 10);

fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_check(s1, 32) in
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
  let a6 = wr(a5, 2006, 112) in
  let a7 = wr(a6, 2007, 114) in
  let a8 = wr(a7, 2008, 111) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 112) in
  let a11 = wr(a10, 2011, 101) in
  let a12 = wr(a11, 2012, 99) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 111) in
  let a15 = wr(a14, 2015, 114) in
  let a16 = wr(a15, 2016, 93) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 98) in
  let a19 = wr(a18, 2019, 108) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 110) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 114) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 116) in
  let a29 = wr(a28, 2029, 114) in
  let a30 = wr(a29, 2030, 117) in
  let a31 = wr(a30, 2031, 101) in
  let a32 = wr(a31, 2032, 10) in
  let a33 = wr(a32, 2033, 91) in
  let a34 = wr(a33, 2034, 116) in
  let a35 = wr(a34, 2035, 111) in
  let a36 = wr(a35, 2036, 111) in
  let a37 = wr(a36, 2037, 108) in
  let a38 = wr(a37, 2038, 46) in
  let a39 = wr(a38, 2039, 112) in
  let a40 = wr(a39, 2040, 114) in
  let a41 = wr(a40, 2041, 111) in
  let a42 = wr(a41, 2042, 115) in
  let a43 = wr(a42, 2043, 112) in
  let a44 = wr(a43, 2044, 101) in
  let a45 = wr(a44, 2045, 99) in
  let a46 = wr(a45, 2046, 116) in
  let a47 = wr(a46, 2047, 111) in
  let a48 = wr(a47, 2048, 114) in
  let a49 = wr(a48, 2049, 93) in
  let a50 = wr(a49, 2050, 10) in
  let a51 = wr(a50, 2051, 97) in
  let a52 = wr(a51, 2052, 117) in
  let a53 = wr(a52, 2053, 116) in
  let a54 = wr(a53, 2054, 111) in
  let a55 = wr(a54, 2055, 100) in
  let a56 = wr(a55, 2056, 101) in
  let a57 = wr(a56, 2057, 116) in
  let a58 = wr(a57, 2058, 101) in
  let a59 = wr(a58, 2059, 99) in
  let a60 = wr(a59, 2060, 116) in
  let a61 = wr(a60, 2061, 32) in
  let a62 = wr(a61, 2062, 61) in
  let a63 = wr(a62, 2063, 32) in
  let a64 = wr(a63, 2064, 102) in
  let a65 = wr(a64, 2065, 97) in
  let a66 = wr(a65, 2066, 108) in
  let a67 = wr(a66, 2067, 115) in
  let a68 = wr(a67, 2068, 101) in
  wr(a68, 2069, 10);

fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_check(s1, 70) in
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
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 10) in
  let a15 = wr(a14, 2015, 98) in
  let a16 = wr(a15, 2016, 108) in
  let a17 = wr(a16, 2017, 101) in
  let a18 = wr(a17, 2018, 110) in
  let a19 = wr(a18, 2019, 100) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 32) in
  let a23 = wr(a22, 2023, 61) in
  let a24 = wr(a23, 2024, 32) in
  let a25 = wr(a24, 2025, 102) in
  let a26 = wr(a25, 2026, 97) in
  let a27 = wr(a26, 2027, 108) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 101) in
  wr(a29, 2030, 10);

fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_check(s1, 31) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 51, p);

fn load_t36(s:ints) -> ints =
  let a0 = wr(s, 2000, 115) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 114) in
  let a3 = wr(a2, 2003, 105) in
  let a4 = wr(a3, 2004, 99) in
  let a5 = wr(a4, 2005, 116) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 115) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 34) in
  let a14 = wr(a13, 2014, 108) in
  let a15 = wr(a14, 2015, 111) in
  let a16 = wr(a15, 2016, 119) in
  let a17 = wr(a16, 2017, 34) in
  let a18 = wr(a17, 2018, 10) in
  let a19 = wr(a18, 2019, 115) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 114) in
  let a22 = wr(a21, 2022, 105) in
  let a23 = wr(a22, 2023, 99) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 110) in
  let a26 = wr(a25, 2026, 101) in
  let a27 = wr(a26, 2027, 115) in
  let a28 = wr(a27, 2028, 115) in
  let a29 = wr(a28, 2029, 32) in
  let a30 = wr(a29, 2030, 61) in
  let a31 = wr(a30, 2031, 32) in
  let a32 = wr(a31, 2032, 34) in
  let a33 = wr(a32, 2033, 104) in
  let a34 = wr(a33, 2034, 105) in
  let a35 = wr(a34, 2035, 103) in
  let a36 = wr(a35, 2036, 104) in
  let a37 = wr(a36, 2037, 34) in
  wr(a37, 2038, 10);

fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_check(s1, 39) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 52, p);

fn load_t37(s:ints) -> ints =
  let a0 = wr(s, 2000, 117) in
  let a1 = wr(a0, 2001, 115) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 115) in
  let a4 = wr(a3, 2004, 32) in
  let a5 = wr(a4, 2005, 61) in
  let a6 = wr(a5, 2006, 32) in
  let a7 = wr(a6, 2007, 91) in
  let a8 = wr(a7, 2008, 34) in
  let a9 = wr(a8, 2009, 97) in
  let a10 = wr(a9, 2010, 34) in
  let a11 = wr(a10, 2011, 93) in
  let a12 = wr(a11, 2012, 10) in
  let a13 = wr(a12, 2013, 117) in
  let a14 = wr(a13, 2014, 115) in
  let a15 = wr(a14, 2015, 101) in
  let a16 = wr(a15, 2016, 115) in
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
  let a0 = wr(s, 2000, 97) in
  let a1 = wr(a0, 2001, 117) in
  let a2 = wr(a1, 2002, 116) in
  let a3 = wr(a2, 2003, 111) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 116) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 99) in
  let a9 = wr(a8, 2009, 116) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 114) in
  let a15 = wr(a14, 2015, 117) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 10) in
  let a18 = wr(a17, 2018, 97) in
  let a19 = wr(a18, 2019, 117) in
  let a20 = wr(a19, 2020, 116) in
  let a21 = wr(a20, 2021, 111) in
  let a22 = wr(a21, 2022, 100) in
  let a23 = wr(a22, 2023, 101) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 101) in
  let a26 = wr(a25, 2026, 99) in
  let a27 = wr(a26, 2027, 116) in
  let a28 = wr(a27, 2028, 32) in
  let a29 = wr(a28, 2029, 61) in
  let a30 = wr(a29, 2030, 32) in
  let a31 = wr(a30, 2031, 102) in
  let a32 = wr(a31, 2032, 97) in
  let a33 = wr(a32, 2033, 108) in
  let a34 = wr(a33, 2034, 115) in
  let a35 = wr(a34, 2035, 101) in
  wr(a35, 2036, 10);

fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_check(s1, 37) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 54, p);

fn load_t39(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 13) in
  let a15 = wr(a14, 2015, 97) in
  let a16 = wr(a15, 2016, 117) in
  let a17 = wr(a16, 2017, 116) in
  let a18 = wr(a17, 2018, 111) in
  let a19 = wr(a18, 2019, 100) in
  let a20 = wr(a19, 2020, 101) in
  let a21 = wr(a20, 2021, 116) in
  let a22 = wr(a21, 2022, 101) in
  let a23 = wr(a22, 2023, 99) in
  let a24 = wr(a23, 2024, 116) in
  let a25 = wr(a24, 2025, 32) in
  let a26 = wr(a25, 2026, 61) in
  let a27 = wr(a26, 2027, 32) in
  let a28 = wr(a27, 2028, 102) in
  let a29 = wr(a28, 2029, 97) in
  let a30 = wr(a29, 2030, 108) in
  let a31 = wr(a30, 2031, 115) in
  let a32 = wr(a31, 2032, 101) in
  wr(a32, 2033, 10);

fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_check(s1, 34) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 55, p);

fn load_t40(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  wr(a13, 2014, 13);

fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_check(s1, 15) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 56, p);

fn load_t41(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 0) in
  wr(a14, 2015, 10);

fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_check(s1, 16) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 57, p);

fn load_t42(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 7) in
  wr(a14, 2015, 10);

fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_check(s1, 16) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 58, p);

fn load_t43(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 116) in
  let a11 = wr(a10, 2011, 114) in
  let a12 = wr(a11, 2012, 117) in
  let a13 = wr(a12, 2013, 101) in
  let a14 = wr(a13, 2014, 127) in
  wr(a14, 2015, 10);

fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_check(s1, 16) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 59, p);

fn load_t44(s:ints) -> ints =
  let a0 = wr(s, 2000, 109) in
  let a1 = wr(a0, 2001, 97) in
  let a2 = wr(a1, 2002, 120) in
  let a3 = wr(a2, 2003, 45) in
  let a4 = wr(a3, 2004, 108) in
  let a5 = wr(a4, 2005, 105) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 45) in
  let a9 = wr(a8, 2009, 108) in
  let a10 = wr(a9, 2010, 101) in
  let a11 = wr(a10, 2011, 110) in
  let a12 = wr(a11, 2012, 103) in
  let a13 = wr(a12, 2013, 116) in
  let a14 = wr(a13, 2014, 104) in
  let a15 = wr(a14, 2015, 32) in
  let a16 = wr(a15, 2016, 49) in
  let a17 = wr(a16, 2017, 50) in
  let a18 = wr(a17, 2018, 48) in
  wr(a18, 2019, 10);

fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_check(s1, 20) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 60, p);

fn load_t45(s:ints) -> ints =
  let a0 = wr(s, 2000, 115) in
  let a1 = wr(a0, 2001, 116) in
  let a2 = wr(a1, 2002, 114) in
  let a3 = wr(a2, 2003, 105) in
  let a4 = wr(a3, 2004, 99) in
  let a5 = wr(a4, 2005, 116) in
  let a6 = wr(a5, 2006, 110) in
  let a7 = wr(a6, 2007, 101) in
  let a8 = wr(a7, 2008, 115) in
  let a9 = wr(a8, 2009, 115) in
  let a10 = wr(a9, 2010, 32) in
  let a11 = wr(a10, 2011, 61) in
  wr(a11, 2012, 10);

fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_check(s1, 13) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 61, p);

fn load_t46(s:ints) -> ints =
  let a0 = wr(s, 2000, 100) in
  let a1 = wr(a0, 2001, 111) in
  let a2 = wr(a1, 2002, 99) in
  let a3 = wr(a2, 2003, 45) in
  let a4 = wr(a3, 2004, 119) in
  let a5 = wr(a4, 2005, 97) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 110) in
  let a8 = wr(a7, 2008, 105) in
  let a9 = wr(a8, 2009, 110) in
  let a10 = wr(a9, 2010, 103) in
  let a11 = wr(a10, 2011, 115) in
  let a12 = wr(a11, 2012, 32) in
  let a13 = wr(a12, 2013, 61) in
  let a14 = wr(a13, 2014, 32) in
  let a15 = wr(a14, 2015, 121) in
  let a16 = wr(a15, 2016, 101) in
  let a17 = wr(a16, 2017, 115) in
  wr(a17, 2018, 10);

fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_check(s1, 19) in
  let err = rd(s2, 4000) in
  let cnt = rd(s2, 4022) in
  let ok = (cnt >= 1) ? 1 : 0 in
  let p = (err != 0) ? 1 : 0 in
  wr(s2, 62, p);

fn load_t47(s:ints) -> ints =
  let a0 = wr(s, 2000, 98) in
  let a1 = wr(a0, 2001, 108) in
  let a2 = wr(a1, 2002, 101) in
  let a3 = wr(a2, 2003, 110) in
  let a4 = wr(a3, 2004, 100) in
  let a5 = wr(a4, 2005, 101) in
  let a6 = wr(a5, 2006, 114) in
  let a7 = wr(a6, 2007, 32) in
  let a8 = wr(a7, 2008, 61) in
  let a9 = wr(a8, 2009, 32) in
  let a10 = wr(a9, 2010, 49) in
  wr(a10, 2011, 10);

fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_check(s1, 12) in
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
  let h0 = wr(r47, 0, 1347572560) in
  let h1 = wr(h0, 1, 1) in
  let h2 = wr(h1, 2, 0) in
  let h3 = wr(h2, 3, 48) in
  let h4 = wr(h3, 4, 0) in
  let h5 = wr(h4, 5, 48) in
  let h6 = wr(h5, 6, 12) in
  let h7 = iterate(sum_pass, 48, h6) in
  let passed = rd(h7, 4) in
  wr(h7, 7, (passed == 48) ? 1 : 0);
