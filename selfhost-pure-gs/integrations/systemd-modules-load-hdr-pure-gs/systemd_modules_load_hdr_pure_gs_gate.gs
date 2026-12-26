// systemd /etc/modules-load.d/*.conf validator in pure GS zero-libc ELF64
// modules-load.d(5): LF/CRLF, blank lines, # and ; comments, [A-Za-z0-9_-]+ names
// Rejects empty/comment-only, invalid chars, path separators, inline whitespace,
// trailing junk, bare CR, control bytes, duplicates, >16 modules, >256 bytes.
// MAGIC = 0x4D4C4444 ("MLDD")

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn is_hws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_mod_ch(b: int) -> int =
  let up = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0) in
  let lo = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0) in
  let dg = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0) in
  let ex = bor(b == 95 ? 1 : 0, b == 45 ? 1 : 0) in
  bor(bor(up, lo), bor(dg, ex));
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn set_err(s: ints) -> ints =
  let s1 = ints_set(s, 1001, 99) in
  ints_set(s1, 1002, 1);

fn fail_if(s: ints, cond: int) -> ints = cond == 1 ? set_err(s) : s;

fn eq_slot(s: ints, k: int, h: int, ln: int, cnt: int) -> int =
  let in_r = k < cnt ? 1 : 0 in
  let sh = ints_get(s, 1200 + k, 0) in
  let sl = ints_get(s, 1300 + k, 0) in
  band(in_r, band(sh == h ? 1 : 0, sl == ln ? 1 : 0));

fn has_dup(s: ints, h: int, ln: int, cnt: int) -> int =
  (eq_slot(s, 0, h, ln, cnt) + eq_slot(s, 1, h, ln, cnt) + eq_slot(s, 2, h, ln, cnt) + eq_slot(s, 3, h, ln, cnt) + eq_slot(s, 4, h, ln, cnt) + eq_slot(s, 5, h, ln, cnt) + eq_slot(s, 6, h, ln, cnt) + eq_slot(s, 7, h, ln, cnt) + eq_slot(s, 8, h, ln, cnt) + eq_slot(s, 9, h, ln, cnt) + eq_slot(s, 10, h, ln, cnt) + eq_slot(s, 11, h, ln, cnt) + eq_slot(s, 12, h, ln, cnt) + eq_slot(s, 13, h, ln, cnt) + eq_slot(s, 14, h, ln, cnt) + eq_slot(s, 15, h, ln, cnt)) > 0 ? 1 : 0;

fn finish_mod(s: ints, next_st: int) -> ints =
  let h = ints_get(s, 1004, 0) in
  let ln = ints_get(s, 1005, 0) in
  let cnt = ints_get(s, 1003, 0) in
  let bad_ln = ln == 0 ? 1 : 0 in
  let bad_ov = cnt >= 16 ? 1 : 0 in
  let dup = has_dup(s, h, ln, cnt) in
  let bad = bor(bad_ln, bor(bad_ov, dup)) in
  let s1 = bad == 0 ? ints_set(s, 1200 + cnt, h) : s in
  let s2 = bad == 0 ? ints_set(s1, 1300 + cnt, ln) : s1 in
  let s3 = bad == 0 ? ints_set(s2, 1003, cnt + 1) : s2 in
  let s4 = ints_set(s3, 1004, 0) in
  let s5 = ints_set(s4, 1005, 0) in
  let s6 = bad == 0 ? ints_set(s5, 1001, next_st) : s5 in
  fail_if(s6, bad);

fn do_s0(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let cm = bor(b == 35 ? 1 : 0, b == 59 ? 1 : 0) in
  let mc = is_mod_ch(b) in
  let s1 = cr == 1 ? ints_set(s, 1001, 4) : s in
  let s2 = cm == 1 ? ints_set(s1, 1001, 1) : s1 in
  let s3 = mc == 1 ? ints_set(s2, 1001, 2) : s2 in
  let s4 = mc == 1 ? ints_set(s3, 1004, hstep(0, b)) : s3 in
  let s5 = mc == 1 ? ints_set(s4, 1005, 1) : s4 in
  let ok = bor(bor(ws, nl), bor(cr, bor(cm, mc))) in
  fail_if(s5, bnot(ok));

fn do_s1(s: ints, b: int) -> ints =
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let ctl = band(b < 32 ? 1 : 0, band(bnot(nl), band(bnot(cr), bnot(b == 9 ? 1 : 0)))) in
  let del_c = b == 127 ? 1 : 0 in
  let s1 = nl == 1 ? ints_set(s, 1001, 0) : s in
  let s2 = cr == 1 ? ints_set(s1, 1001, 4) : s1 in
  fail_if(s2, bor(ctl, del_c));

fn do_s2_ext(s: ints, b: int) -> ints =
  let h = ints_get(s, 1004, 0) in
  let ln = ints_get(s, 1005, 0) in
  let s1 = ints_set(s, 1004, hstep(h, b)) in
  ints_set(s1, 1005, ln + 1);

fn do_s2(s: ints, b: int) -> ints =
  let mc = is_mod_ch(b) in
  let ws = is_hws(b) in
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  mc == 1 ? do_s2_ext(s, b) :
  ws == 1 ? finish_mod(s, 3) :
  nl == 1 ? finish_mod(s, 0) :
  cr == 1 ? finish_mod(s, 4) :
  set_err(s);

fn do_s3(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let s1 = nl == 1 ? ints_set(s, 1001, 0) : s in
  let s2 = cr == 1 ? ints_set(s1, 1001, 4) : s1 in
  fail_if(s2, bnot(bor(ws, bor(nl, cr))));

fn do_s4(s: ints, b: int) -> ints =
  let nl = b == 10 ? 1 : 0 in
  let s1 = nl == 1 ? ints_set(s, 1001, 0) : s in
  fail_if(s1, bnot(nl));

fn step_byte(s: ints, i: int, extra: int) -> ints =
  let b = ints_get(s, 2000 + i, 0) in
  let st = ints_get(s, 1001, 0) in
  st == 0 ? do_s0(s, b) :
  st == 1 ? do_s1(s, b) :
  st == 2 ? do_s2(s, b) :
  st == 3 ? do_s3(s, b) :
  st == 4 ? do_s4(s, b) :
  s;

fn validate(s: ints, ln: int) -> ints =
  let s1 = ints_set(s, 1000, ln) in
  let s2 = ints_set(s1, 1001, 0) in
  let s3 = ints_set(s2, 1002, 0) in
  let s4 = ints_set(s3, 1003, 0) in
  let s5 = ints_set(s4, 1004, 0) in
  let s6 = ints_set(s5, 1005, 0) in
  let s7 = iterate(step_byte, ln, s6, 0) in
  let st_end = ints_get(s7, 1001, 0) in
  let s8 = st_end == 2 ? finish_mod(s7, 0) : s7 in
  let err = ints_get(s8, 1002, 0) in
  let cnt = ints_get(s8, 1003, 0) in
  let st_fin = ints_get(s8, 1001, 0) in
  let ok_st = band(bnot(st_fin == 4 ? 1 : 0), bnot(st_fin == 99 ? 1 : 0)) in
  let ok = band(ln > 0 ? 1 : 0, band(ln <= 256 ? 1 : 0, band(err == 0 ? 1 : 0, band(cnt >= 1 ? 1 : 0, ok_st)))) in
  ints_set(s8, 1099, ok);

fn load_v0(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v1(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 98) in
  let s1 = ints_set(s0, 2001, 114) in
  let s2 = ints_set(s1, 2002, 95) in
  let s3 = ints_set(s2, 2003, 110) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 102) in
  let s7 = ints_set(s6, 2007, 105) in
  let s8 = ints_set(s7, 2008, 108) in
  let s9 = ints_set(s8, 2009, 116) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 114) in
  validate(s11, 12);

fn load_v2(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 118) in
  let s1 = ints_set(s0, 2001, 105) in
  let s2 = ints_set(s1, 2002, 114) in
  let s3 = ints_set(s2, 2003, 116) in
  let s4 = ints_set(s3, 2004, 105) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 45) in
  let s7 = ints_set(s6, 2007, 110) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 116) in
  let s10 = ints_set(s9, 2010, 10) in
  validate(s10, 11);

fn load_v3(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 110) in
  let s1 = ints_set(s0, 2001, 102) in
  let s2 = ints_set(s1, 2002, 95) in
  let s3 = ints_set(s2, 2003, 99) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 110) in
  let s6 = ints_set(s5, 2006, 110) in
  let s7 = ints_set(s6, 2007, 116) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 97) in
  let s10 = ints_set(s9, 2010, 99) in
  let s11 = ints_set(s10, 2011, 107) in
  let s12 = ints_set(s11, 2012, 10) in
  validate(s12, 13);

fn load_v4(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 108) in
  let s1 = ints_set(s0, 2001, 111) in
  let s2 = ints_set(s1, 2002, 111) in
  let s3 = ints_set(s2, 2003, 112) in
  let s4 = ints_set(s3, 2004, 13) in
  let s5 = ints_set(s4, 2005, 10) in
  validate(s5, 6);

fn load_v5(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 100) in
  let s1 = ints_set(s0, 2001, 109) in
  let s2 = ints_set(s1, 2002, 95) in
  let s3 = ints_set(s2, 2003, 109) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 100) in
  let s6 = ints_set(s5, 2006, 13) in
  let s7 = ints_set(s6, 2007, 10) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 120) in
  let s10 = ints_set(s9, 2010, 116) in
  let s11 = ints_set(s10, 2011, 52) in
  let s12 = ints_set(s11, 2012, 13) in
  let s13 = ints_set(s12, 2013, 10) in
  validate(s13, 14);

fn load_v6(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 10) in
  let s8 = ints_set(s7, 2008, 98) in
  let s9 = ints_set(s8, 2009, 114) in
  let s10 = ints_set(s9, 2010, 95) in
  let s11 = ints_set(s10, 2011, 110) in
  let s12 = ints_set(s11, 2012, 101) in
  let s13 = ints_set(s12, 2013, 116) in
  let s14 = ints_set(s13, 2014, 102) in
  let s15 = ints_set(s14, 2015, 105) in
  let s16 = ints_set(s15, 2016, 108) in
  let s17 = ints_set(s16, 2017, 116) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 114) in
  let s20 = ints_set(s19, 2020, 10) in
  let s21 = ints_set(s20, 2021, 105) in
  let s22 = ints_set(s21, 2022, 112) in
  let s23 = ints_set(s22, 2023, 95) in
  let s24 = ints_set(s23, 2024, 116) in
  let s25 = ints_set(s24, 2025, 97) in
  let s26 = ints_set(s25, 2026, 98) in
  let s27 = ints_set(s26, 2027, 108) in
  let s28 = ints_set(s27, 2028, 101) in
  let s29 = ints_set(s28, 2029, 115) in
  let s30 = ints_set(s29, 2030, 10) in
  validate(s30, 31);

fn load_v7(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 35) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 76) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 97) in
  let s5 = ints_set(s4, 2005, 100) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 118) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 114) in
  let s10 = ints_set(s9, 2010, 116) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 111) in
  let s13 = ints_set(s12, 2013, 10) in
  let s14 = ints_set(s13, 2014, 118) in
  let s15 = ints_set(s14, 2015, 105) in
  let s16 = ints_set(s15, 2016, 114) in
  let s17 = ints_set(s16, 2017, 116) in
  let s18 = ints_set(s17, 2018, 105) in
  let s19 = ints_set(s18, 2019, 111) in
  let s20 = ints_set(s19, 2020, 95) in
  let s21 = ints_set(s20, 2021, 112) in
  let s22 = ints_set(s21, 2022, 99) in
  let s23 = ints_set(s22, 2023, 105) in
  let s24 = ints_set(s23, 2024, 10) in
  validate(s24, 25);

fn load_v8(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 59) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 83) in
  let s3 = ints_set(s2, 2003, 101) in
  let s4 = ints_set(s3, 2004, 109) in
  let s5 = ints_set(s4, 2005, 105) in
  let s6 = ints_set(s5, 2006, 99) in
  let s7 = ints_set(s6, 2007, 111) in
  let s8 = ints_set(s7, 2008, 108) in
  let s9 = ints_set(s8, 2009, 111) in
  let s10 = ints_set(s9, 2010, 110) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 99) in
  let s13 = ints_set(s12, 2013, 111) in
  let s14 = ints_set(s13, 2014, 109) in
  let s15 = ints_set(s14, 2015, 109) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 110) in
  let s18 = ints_set(s17, 2018, 116) in
  let s19 = ints_set(s18, 2019, 10) in
  let s20 = ints_set(s19, 2020, 116) in
  let s21 = ints_set(s20, 2021, 117) in
  let s22 = ints_set(s21, 2022, 110) in
  let s23 = ints_set(s22, 2023, 10) in
  validate(s23, 24);

fn load_v9(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 35) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 73) in
  let s5 = ints_set(s4, 2005, 110) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 101) in
  let s8 = ints_set(s7, 2008, 110) in
  let s9 = ints_set(s8, 2009, 116) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 100) in
  let s12 = ints_set(s11, 2012, 32) in
  let s13 = ints_set(s12, 2013, 99) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 109) in
  let s16 = ints_set(s15, 2016, 109) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 110) in
  let s19 = ints_set(s18, 2019, 116) in
  let s20 = ints_set(s19, 2020, 10) in
  let s21 = ints_set(s20, 2021, 10) in
  let s22 = ints_set(s21, 2022, 32) in
  let s23 = ints_set(s22, 2023, 32) in
  let s24 = ints_set(s23, 2024, 102) in
  let s25 = ints_set(s24, 2025, 117) in
  let s26 = ints_set(s25, 2026, 115) in
  let s27 = ints_set(s26, 2027, 101) in
  let s28 = ints_set(s27, 2028, 32) in
  let s29 = ints_set(s28, 2029, 32) in
  let s30 = ints_set(s29, 2030, 10) in
  validate(s30, 31);

fn load_v10(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 10) in
  let s1 = ints_set(s0, 2001, 9) in
  let s2 = ints_set(s1, 2002, 10) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 32) in
  let s5 = ints_set(s4, 2005, 107) in
  let s6 = ints_set(s5, 2006, 118) in
  let s7 = ints_set(s6, 2007, 109) in
  let s8 = ints_set(s7, 2008, 95) in
  let s9 = ints_set(s8, 2009, 105) in
  let s10 = ints_set(s9, 2010, 110) in
  let s11 = ints_set(s10, 2011, 116) in
  let s12 = ints_set(s11, 2012, 101) in
  let s13 = ints_set(s12, 2013, 108) in
  let s14 = ints_set(s13, 2014, 9) in
  let s15 = ints_set(s14, 2015, 10) in
  let s16 = ints_set(s15, 2016, 10) in
  validate(s16, 17);

fn load_v11(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 115) in
  let s1 = ints_set(s0, 2001, 110) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 45) in
  let s4 = ints_set(s3, 2004, 104) in
  let s5 = ints_set(s4, 2005, 100) in
  let s6 = ints_set(s5, 2006, 97) in
  let s7 = ints_set(s6, 2007, 45) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 110) in
  let s10 = ints_set(s9, 2010, 116) in
  let s11 = ints_set(s10, 2011, 101) in
  let s12 = ints_set(s11, 2012, 108) in
  let s13 = ints_set(s12, 2013, 10) in
  validate(s13, 14);

fn load_v12(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 56) in
  let s1 = ints_set(s0, 2001, 48) in
  let s2 = ints_set(s1, 2002, 50) in
  let s3 = ints_set(s2, 2003, 49) in
  let s4 = ints_set(s3, 2004, 113) in
  let s5 = ints_set(s4, 2005, 10) in
  validate(s5, 6);

fn load_v13(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 118) in
  let s1 = ints_set(s0, 2001, 101) in
  let s2 = ints_set(s1, 2002, 116) in
  let s3 = ints_set(s2, 2003, 104) in
  let s4 = ints_set(s3, 2004, 10) in
  let s5 = ints_set(s4, 2005, 98) in
  let s6 = ints_set(s5, 2006, 114) in
  let s7 = ints_set(s6, 2007, 105) in
  let s8 = ints_set(s7, 2008, 100) in
  let s9 = ints_set(s8, 2009, 103) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 10) in
  let s12 = ints_set(s11, 2012, 118) in
  let s13 = ints_set(s12, 2013, 120) in
  let s14 = ints_set(s13, 2014, 108) in
  let s15 = ints_set(s14, 2015, 97) in
  let s16 = ints_set(s15, 2016, 110) in
  let s17 = ints_set(s16, 2017, 10) in
  let s18 = ints_set(s17, 2018, 119) in
  let s19 = ints_set(s18, 2019, 105) in
  let s20 = ints_set(s19, 2020, 114) in
  let s21 = ints_set(s20, 2021, 101) in
  let s22 = ints_set(s21, 2022, 103) in
  let s23 = ints_set(s22, 2023, 117) in
  let s24 = ints_set(s23, 2024, 97) in
  let s25 = ints_set(s24, 2025, 114) in
  let s26 = ints_set(s25, 2026, 100) in
  let s27 = ints_set(s26, 2027, 10) in
  validate(s27, 28);

fn load_v14(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 97) in
  let s1 = ints_set(s0, 2001, 10) in
  let s2 = ints_set(s1, 2002, 98) in
  let s3 = ints_set(s2, 2003, 10) in
  let s4 = ints_set(s3, 2004, 99) in
  let s5 = ints_set(s4, 2005, 10) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 10) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 10) in
  let s10 = ints_set(s9, 2010, 102) in
  let s11 = ints_set(s10, 2011, 10) in
  validate(s11, 12);

fn load_v15(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 77) in
  let s1 = ints_set(s0, 2001, 79) in
  let s2 = ints_set(s1, 2002, 68) in
  let s3 = ints_set(s2, 2003, 85) in
  let s4 = ints_set(s3, 2004, 76) in
  let s5 = ints_set(s4, 2005, 69) in
  let s6 = ints_set(s5, 2006, 95) in
  let s7 = ints_set(s6, 2007, 85) in
  let s8 = ints_set(s7, 2008, 80) in
  let s9 = ints_set(s8, 2009, 80) in
  let s10 = ints_set(s9, 2010, 69) in
  let s11 = ints_set(s10, 2011, 82) in
  let s12 = ints_set(s11, 2012, 45) in
  let s13 = ints_set(s12, 2013, 49) in
  let s14 = ints_set(s13, 2014, 50) in
  let s15 = ints_set(s14, 2015, 51) in
  let s16 = ints_set(s15, 2016, 10) in
  validate(s16, 17);

fn load_v16(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 105) in
  let s1 = ints_set(s0, 2001, 112) in
  let s2 = ints_set(s1, 2002, 54) in
  let s3 = ints_set(s2, 2003, 116) in
  let s4 = ints_set(s3, 2004, 97) in
  let s5 = ints_set(s4, 2005, 98) in
  let s6 = ints_set(s5, 2006, 108) in
  let s7 = ints_set(s6, 2007, 101) in
  let s8 = ints_set(s7, 2008, 95) in
  let s9 = ints_set(s8, 2009, 102) in
  let s10 = ints_set(s9, 2010, 105) in
  let s11 = ints_set(s10, 2011, 108) in
  let s12 = ints_set(s11, 2012, 116) in
  let s13 = ints_set(s12, 2013, 101) in
  let s14 = ints_set(s13, 2014, 114) in
  let s15 = ints_set(s14, 2015, 13) in
  let s16 = ints_set(s15, 2016, 10) in
  let s17 = ints_set(s16, 2017, 105) in
  let s18 = ints_set(s17, 2018, 112) in
  let s19 = ints_set(s18, 2019, 116) in
  let s20 = ints_set(s19, 2020, 97) in
  let s21 = ints_set(s20, 2021, 98) in
  let s22 = ints_set(s21, 2022, 108) in
  let s23 = ints_set(s22, 2023, 101) in
  let s24 = ints_set(s23, 2024, 95) in
  let s25 = ints_set(s24, 2025, 110) in
  let s26 = ints_set(s25, 2026, 97) in
  let s27 = ints_set(s26, 2027, 116) in
  let s28 = ints_set(s27, 2028, 13) in
  let s29 = ints_set(s28, 2029, 10) in
  validate(s29, 30);

fn load_v17(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 59) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 104) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 97) in
  let s7 = ints_set(s6, 2007, 100) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 114) in
  let s10 = ints_set(s9, 2010, 10) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 32) in
  let s13 = ints_set(s12, 2013, 35) in
  let s14 = ints_set(s13, 2014, 32) in
  let s15 = ints_set(s14, 2015, 115) in
  let s16 = ints_set(s15, 2016, 101) in
  let s17 = ints_set(s16, 2017, 99) in
  let s18 = ints_set(s17, 2018, 111) in
  let s19 = ints_set(s18, 2019, 110) in
  let s20 = ints_set(s19, 2020, 100) in
  let s21 = ints_set(s20, 2021, 10) in
  let s22 = ints_set(s21, 2022, 110) in
  let s23 = ints_set(s22, 2023, 102) in
  let s24 = ints_set(s23, 2024, 95) in
  let s25 = ints_set(s24, 2025, 116) in
  let s26 = ints_set(s25, 2026, 97) in
  let s27 = ints_set(s26, 2027, 98) in
  let s28 = ints_set(s27, 2028, 108) in
  let s29 = ints_set(s28, 2029, 101) in
  let s30 = ints_set(s29, 2030, 115) in
  let s31 = ints_set(s30, 2031, 10) in
  let s32 = ints_set(s31, 2032, 35) in
  let s33 = ints_set(s32, 2033, 32) in
  let s34 = ints_set(s33, 2034, 116) in
  let s35 = ints_set(s34, 2035, 114) in
  let s36 = ints_set(s35, 2036, 97) in
  let s37 = ints_set(s36, 2037, 105) in
  let s38 = ints_set(s37, 2038, 108) in
  let s39 = ints_set(s38, 2039, 101) in
  let s40 = ints_set(s39, 2040, 114) in
  let s41 = ints_set(s40, 2041, 10) in
  validate(s41, 42);

fn load_v18(s: ints) -> ints =
  validate(s, 0);

fn load_v19(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 32) in
  let s3 = ints_set(s2, 2003, 9) in
  let s4 = ints_set(s3, 2004, 32) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 10) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v20(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 35) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 111) in
  let s3 = ints_set(s2, 2003, 110) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 121) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 99) in
  let s8 = ints_set(s7, 2008, 111) in
  let s9 = ints_set(s8, 2009, 109) in
  let s10 = ints_set(s9, 2010, 109) in
  let s11 = ints_set(s10, 2011, 101) in
  let s12 = ints_set(s11, 2012, 110) in
  let s13 = ints_set(s12, 2013, 116) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v21(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 59) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 111) in
  let s3 = ints_set(s2, 2003, 110) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 121) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 115) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 109) in
  let s10 = ints_set(s9, 2010, 105) in
  let s11 = ints_set(s10, 2011, 99) in
  let s12 = ints_set(s11, 2012, 111) in
  let s13 = ints_set(s12, 2013, 108) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 32) in
  let s17 = ints_set(s16, 2017, 99) in
  let s18 = ints_set(s17, 2018, 111) in
  let s19 = ints_set(s18, 2019, 109) in
  let s20 = ints_set(s19, 2020, 109) in
  let s21 = ints_set(s20, 2021, 101) in
  let s22 = ints_set(s21, 2022, 110) in
  let s23 = ints_set(s22, 2023, 116) in
  let s24 = ints_set(s23, 2024, 10) in
  validate(s24, 25);

fn load_v22(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 10) in
  let s8 = ints_set(s7, 2008, 111) in
  let s9 = ints_set(s8, 2009, 118) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 114) in
  let s12 = ints_set(s11, 2012, 108) in
  let s13 = ints_set(s12, 2013, 97) in
  let s14 = ints_set(s13, 2014, 121) in
  let s15 = ints_set(s14, 2015, 10) in
  validate(s15, 16);

fn load_v23(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 98) in
  let s1 = ints_set(s0, 2001, 114) in
  let s2 = ints_set(s1, 2002, 95) in
  let s3 = ints_set(s2, 2003, 110) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 102) in
  let s7 = ints_set(s6, 2007, 105) in
  let s8 = ints_set(s7, 2008, 108) in
  let s9 = ints_set(s8, 2009, 116) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 114) in
  let s12 = ints_set(s11, 2012, 13) in
  let s13 = ints_set(s12, 2013, 10) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 117) in
  let s16 = ints_set(s15, 2016, 110) in
  let s17 = ints_set(s16, 2017, 13) in
  let s18 = ints_set(s17, 2018, 10) in
  let s19 = ints_set(s18, 2019, 98) in
  let s20 = ints_set(s19, 2020, 114) in
  let s21 = ints_set(s20, 2021, 95) in
  let s22 = ints_set(s21, 2022, 110) in
  let s23 = ints_set(s22, 2023, 101) in
  let s24 = ints_set(s23, 2024, 116) in
  let s25 = ints_set(s24, 2025, 102) in
  let s26 = ints_set(s25, 2026, 105) in
  let s27 = ints_set(s26, 2027, 108) in
  let s28 = ints_set(s27, 2028, 116) in
  let s29 = ints_set(s28, 2029, 101) in
  let s30 = ints_set(s29, 2030, 114) in
  let s31 = ints_set(s30, 2031, 10) in
  validate(s31, 32);

fn load_v24(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 102) in
  let s1 = ints_set(s0, 2001, 111) in
  let s2 = ints_set(s1, 2002, 111) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 98) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 114) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v25(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 102) in
  let s1 = ints_set(s0, 2001, 111) in
  let s2 = ints_set(s1, 2002, 111) in
  let s3 = ints_set(s2, 2003, 9) in
  let s4 = ints_set(s3, 2004, 98) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 114) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v26(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 102) in
  let s1 = ints_set(s0, 2001, 111) in
  let s2 = ints_set(s1, 2002, 111) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 47) in
  let s5 = ints_set(s4, 2005, 98) in
  let s6 = ints_set(s5, 2006, 97) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 10) in
  validate(s8, 9);

fn load_v27(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 47) in
  let s1 = ints_set(s0, 2001, 108) in
  let s2 = ints_set(s1, 2002, 105) in
  let s3 = ints_set(s2, 2003, 98) in
  let s4 = ints_set(s3, 2004, 47) in
  let s5 = ints_set(s4, 2005, 109) in
  let s6 = ints_set(s5, 2006, 111) in
  let s7 = ints_set(s6, 2007, 100) in
  let s8 = ints_set(s7, 2008, 117) in
  let s9 = ints_set(s8, 2009, 108) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 115) in
  let s12 = ints_set(s11, 2012, 47) in
  let s13 = ints_set(s12, 2013, 111) in
  let s14 = ints_set(s13, 2014, 118) in
  let s15 = ints_set(s14, 2015, 101) in
  let s16 = ints_set(s15, 2016, 114) in
  let s17 = ints_set(s16, 2017, 108) in
  let s18 = ints_set(s17, 2018, 97) in
  let s19 = ints_set(s18, 2019, 121) in
  let s20 = ints_set(s19, 2020, 10) in
  validate(s20, 21);

fn load_v28(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 46) in
  let s1 = ints_set(s0, 2001, 46) in
  let s2 = ints_set(s1, 2002, 47) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 118) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 114) in
  let s7 = ints_set(s6, 2007, 108) in
  let s8 = ints_set(s7, 2008, 97) in
  let s9 = ints_set(s8, 2009, 121) in
  let s10 = ints_set(s9, 2010, 10) in
  validate(s10, 11);

fn load_v29(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 110) in
  let s1 = ints_set(s0, 2001, 101) in
  let s2 = ints_set(s1, 2002, 116) in
  let s3 = ints_set(s2, 2003, 47) in
  let s4 = ints_set(s3, 2004, 105) in
  let s5 = ints_set(s4, 2005, 112) in
  let s6 = ints_set(s5, 2006, 118) in
  let s7 = ints_set(s6, 2007, 52) in
  let s8 = ints_set(s7, 2008, 10) in
  validate(s8, 9);

fn load_v30(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 92) in
  let s8 = ints_set(s7, 2008, 98) in
  let s9 = ints_set(s8, 2009, 97) in
  let s10 = ints_set(s9, 2010, 100) in
  let s11 = ints_set(s10, 2011, 10) in
  validate(s11, 12);

fn load_v31(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 46) in
  let s8 = ints_set(s7, 2008, 107) in
  let s9 = ints_set(s8, 2009, 111) in
  let s10 = ints_set(s9, 2010, 10) in
  validate(s10, 11);

fn load_v32(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 61) in
  let s8 = ints_set(s7, 2008, 49) in
  let s9 = ints_set(s8, 2009, 10) in
  validate(s9, 10);

fn load_v33(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 58) in
  let s8 = ints_set(s7, 2008, 116) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 115) in
  let s11 = ints_set(s10, 2011, 116) in
  let s12 = ints_set(s11, 2012, 10) in
  validate(s12, 13);

fn load_v34(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 33) in
  let s8 = ints_set(s7, 2008, 10) in
  validate(s8, 9);

fn load_v35(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 64) in
  let s8 = ints_set(s7, 2008, 49) in
  let s9 = ints_set(s8, 2009, 10) in
  validate(s9, 10);

fn load_v36(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 35) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 110) in
  let s10 = ints_set(s9, 2010, 108) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 110) in
  let s13 = ints_set(s12, 2013, 101) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v37(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 59) in
  let s8 = ints_set(s7, 2008, 105) in
  let s9 = ints_set(s8, 2009, 110) in
  let s10 = ints_set(s9, 2010, 108) in
  let s11 = ints_set(s10, 2011, 105) in
  let s12 = ints_set(s11, 2012, 110) in
  let s13 = ints_set(s12, 2013, 101) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v38(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 13) in
  validate(s7, 8);

fn load_v39(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 111) in
  let s1 = ints_set(s0, 2001, 118) in
  let s2 = ints_set(s1, 2002, 101) in
  let s3 = ints_set(s2, 2003, 114) in
  let s4 = ints_set(s3, 2004, 108) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 121) in
  let s7 = ints_set(s6, 2007, 13) in
  let s8 = ints_set(s7, 2008, 98) in
  let s9 = ints_set(s8, 2009, 97) in
  let s10 = ints_set(s9, 2010, 100) in
  let s11 = ints_set(s10, 2011, 10) in
  validate(s11, 12);

fn load_v40(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 98) in
  let s1 = ints_set(s0, 2001, 97) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 1) in
  let s4 = ints_set(s3, 2004, 109) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v41(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 98) in
  let s1 = ints_set(s0, 2001, 97) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 0) in
  let s4 = ints_set(s3, 2004, 109) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v42(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 98) in
  let s1 = ints_set(s0, 2001, 97) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 31) in
  let s4 = ints_set(s3, 2004, 109) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v43(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 98) in
  let s1 = ints_set(s0, 2001, 97) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 127) in
  let s4 = ints_set(s3, 2004, 109) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v44(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 97) in
  let s1 = ints_set(s0, 2001, 10) in
  let s2 = ints_set(s1, 2002, 98) in
  let s3 = ints_set(s2, 2003, 10) in
  let s4 = ints_set(s3, 2004, 99) in
  let s5 = ints_set(s4, 2005, 10) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 10) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 10) in
  let s10 = ints_set(s9, 2010, 102) in
  let s11 = ints_set(s10, 2011, 10) in
  let s12 = ints_set(s11, 2012, 103) in
  let s13 = ints_set(s12, 2013, 10) in
  let s14 = ints_set(s13, 2014, 104) in
  let s15 = ints_set(s14, 2015, 10) in
  let s16 = ints_set(s15, 2016, 105) in
  let s17 = ints_set(s16, 2017, 10) in
  let s18 = ints_set(s17, 2018, 106) in
  let s19 = ints_set(s18, 2019, 10) in
  let s20 = ints_set(s19, 2020, 107) in
  let s21 = ints_set(s20, 2021, 10) in
  let s22 = ints_set(s21, 2022, 108) in
  let s23 = ints_set(s22, 2023, 10) in
  let s24 = ints_set(s23, 2024, 109) in
  let s25 = ints_set(s24, 2025, 10) in
  let s26 = ints_set(s25, 2026, 110) in
  let s27 = ints_set(s26, 2027, 10) in
  let s28 = ints_set(s27, 2028, 111) in
  let s29 = ints_set(s28, 2029, 10) in
  let s30 = ints_set(s29, 2030, 112) in
  let s31 = ints_set(s30, 2031, 10) in
  let s32 = ints_set(s31, 2032, 113) in
  let s33 = ints_set(s32, 2033, 10) in
  validate(s33, 34);

fn load_v45(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 111) in
  let s2 = ints_set(s1, 2002, 100) in
  let s3 = ints_set(s2, 2003, 49) in
  let s4 = ints_set(s3, 2004, 10) in
  let s5 = ints_set(s4, 2005, 109) in
  let s6 = ints_set(s5, 2006, 111) in
  let s7 = ints_set(s6, 2007, 100) in
  let s8 = ints_set(s7, 2008, 50) in
  let s9 = ints_set(s8, 2009, 10) in
  let s10 = ints_set(s9, 2010, 109) in
  let s11 = ints_set(s10, 2011, 111) in
  let s12 = ints_set(s11, 2012, 100) in
  let s13 = ints_set(s12, 2013, 49) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v46(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 97) in
  let s1 = ints_set(s0, 2001, 44) in
  let s2 = ints_set(s1, 2002, 98) in
  let s3 = ints_set(s2, 2003, 10) in
  validate(s3, 4);

fn load_v47(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 109) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 109) in
  let s4 = ints_set(s3, 2004, 109) in
  let s5 = ints_set(s4, 2005, 109) in
  let s6 = ints_set(s5, 2006, 109) in
  let s7 = ints_set(s6, 2007, 109) in
  let s8 = ints_set(s7, 2008, 109) in
  let s9 = ints_set(s8, 2009, 109) in
  let s10 = ints_set(s9, 2010, 109) in
  let s11 = ints_set(s10, 2011, 109) in
  let s12 = ints_set(s11, 2012, 109) in
  let s13 = ints_set(s12, 2013, 109) in
  let s14 = ints_set(s13, 2014, 109) in
  let s15 = ints_set(s14, 2015, 109) in
  let s16 = ints_set(s15, 2016, 109) in
  let s17 = ints_set(s16, 2017, 109) in
  let s18 = ints_set(s17, 2018, 109) in
  let s19 = ints_set(s18, 2019, 109) in
  let s20 = ints_set(s19, 2020, 109) in
  let s21 = ints_set(s20, 2021, 109) in
  let s22 = ints_set(s21, 2022, 109) in
  let s23 = ints_set(s22, 2023, 109) in
  let s24 = ints_set(s23, 2024, 109) in
  let s25 = ints_set(s24, 2025, 109) in
  let s26 = ints_set(s25, 2026, 109) in
  let s27 = ints_set(s26, 2027, 109) in
  let s28 = ints_set(s27, 2028, 109) in
  let s29 = ints_set(s28, 2029, 109) in
  let s30 = ints_set(s29, 2030, 109) in
  let s31 = ints_set(s30, 2031, 109) in
  let s32 = ints_set(s31, 2032, 109) in
  let s33 = ints_set(s32, 2033, 109) in
  let s34 = ints_set(s33, 2034, 109) in
  let s35 = ints_set(s34, 2035, 109) in
  let s36 = ints_set(s35, 2036, 109) in
  let s37 = ints_set(s36, 2037, 109) in
  let s38 = ints_set(s37, 2038, 109) in
  let s39 = ints_set(s38, 2039, 109) in
  let s40 = ints_set(s39, 2040, 109) in
  let s41 = ints_set(s40, 2041, 109) in
  let s42 = ints_set(s41, 2042, 109) in
  let s43 = ints_set(s42, 2043, 109) in
  let s44 = ints_set(s43, 2044, 109) in
  let s45 = ints_set(s44, 2045, 109) in
  let s46 = ints_set(s45, 2046, 109) in
  let s47 = ints_set(s46, 2047, 109) in
  let s48 = ints_set(s47, 2048, 109) in
  let s49 = ints_set(s48, 2049, 109) in
  let s50 = ints_set(s49, 2050, 109) in
  let s51 = ints_set(s50, 2051, 109) in
  let s52 = ints_set(s51, 2052, 109) in
  let s53 = ints_set(s52, 2053, 109) in
  let s54 = ints_set(s53, 2054, 109) in
  let s55 = ints_set(s54, 2055, 109) in
  let s56 = ints_set(s55, 2056, 109) in
  let s57 = ints_set(s56, 2057, 109) in
  let s58 = ints_set(s57, 2058, 109) in
  let s59 = ints_set(s58, 2059, 109) in
  let s60 = ints_set(s59, 2060, 109) in
  let s61 = ints_set(s60, 2061, 109) in
  let s62 = ints_set(s61, 2062, 109) in
  let s63 = ints_set(s62, 2063, 109) in
  let s64 = ints_set(s63, 2064, 109) in
  let s65 = ints_set(s64, 2065, 109) in
  let s66 = ints_set(s65, 2066, 109) in
  let s67 = ints_set(s66, 2067, 109) in
  let s68 = ints_set(s67, 2068, 109) in
  let s69 = ints_set(s68, 2069, 109) in
  let s70 = ints_set(s69, 2070, 109) in
  let s71 = ints_set(s70, 2071, 109) in
  let s72 = ints_set(s71, 2072, 109) in
  let s73 = ints_set(s72, 2073, 109) in
  let s74 = ints_set(s73, 2074, 109) in
  let s75 = ints_set(s74, 2075, 109) in
  let s76 = ints_set(s75, 2076, 109) in
  let s77 = ints_set(s76, 2077, 109) in
  let s78 = ints_set(s77, 2078, 109) in
  let s79 = ints_set(s78, 2079, 109) in
  let s80 = ints_set(s79, 2080, 109) in
  let s81 = ints_set(s80, 2081, 109) in
  let s82 = ints_set(s81, 2082, 109) in
  let s83 = ints_set(s82, 2083, 109) in
  let s84 = ints_set(s83, 2084, 109) in
  let s85 = ints_set(s84, 2085, 109) in
  let s86 = ints_set(s85, 2086, 109) in
  let s87 = ints_set(s86, 2087, 109) in
  let s88 = ints_set(s87, 2088, 109) in
  let s89 = ints_set(s88, 2089, 109) in
  let s90 = ints_set(s89, 2090, 109) in
  let s91 = ints_set(s90, 2091, 109) in
  let s92 = ints_set(s91, 2092, 109) in
  let s93 = ints_set(s92, 2093, 109) in
  let s94 = ints_set(s93, 2094, 109) in
  let s95 = ints_set(s94, 2095, 109) in
  let s96 = ints_set(s95, 2096, 109) in
  let s97 = ints_set(s96, 2097, 109) in
  let s98 = ints_set(s97, 2098, 109) in
  let s99 = ints_set(s98, 2099, 109) in
  let s100 = ints_set(s99, 2100, 109) in
  let s101 = ints_set(s100, 2101, 109) in
  let s102 = ints_set(s101, 2102, 109) in
  let s103 = ints_set(s102, 2103, 109) in
  let s104 = ints_set(s103, 2104, 109) in
  let s105 = ints_set(s104, 2105, 109) in
  let s106 = ints_set(s105, 2106, 109) in
  let s107 = ints_set(s106, 2107, 109) in
  let s108 = ints_set(s107, 2108, 109) in
  let s109 = ints_set(s108, 2109, 109) in
  let s110 = ints_set(s109, 2110, 109) in
  let s111 = ints_set(s110, 2111, 109) in
  let s112 = ints_set(s111, 2112, 109) in
  let s113 = ints_set(s112, 2113, 109) in
  let s114 = ints_set(s113, 2114, 109) in
  let s115 = ints_set(s114, 2115, 109) in
  let s116 = ints_set(s115, 2116, 109) in
  let s117 = ints_set(s116, 2117, 109) in
  let s118 = ints_set(s117, 2118, 109) in
  let s119 = ints_set(s118, 2119, 109) in
  let s120 = ints_set(s119, 2120, 109) in
  let s121 = ints_set(s120, 2121, 109) in
  let s122 = ints_set(s121, 2122, 109) in
  let s123 = ints_set(s122, 2123, 109) in
  let s124 = ints_set(s123, 2124, 109) in
  let s125 = ints_set(s124, 2125, 109) in
  let s126 = ints_set(s125, 2126, 109) in
  let s127 = ints_set(s126, 2127, 109) in
  let s128 = ints_set(s127, 2128, 109) in
  let s129 = ints_set(s128, 2129, 109) in
  let s130 = ints_set(s129, 2130, 109) in
  let s131 = ints_set(s130, 2131, 109) in
  let s132 = ints_set(s131, 2132, 109) in
  let s133 = ints_set(s132, 2133, 109) in
  let s134 = ints_set(s133, 2134, 109) in
  let s135 = ints_set(s134, 2135, 109) in
  let s136 = ints_set(s135, 2136, 109) in
  let s137 = ints_set(s136, 2137, 109) in
  let s138 = ints_set(s137, 2138, 109) in
  let s139 = ints_set(s138, 2139, 109) in
  let s140 = ints_set(s139, 2140, 109) in
  let s141 = ints_set(s140, 2141, 109) in
  let s142 = ints_set(s141, 2142, 109) in
  let s143 = ints_set(s142, 2143, 109) in
  let s144 = ints_set(s143, 2144, 109) in
  let s145 = ints_set(s144, 2145, 109) in
  let s146 = ints_set(s145, 2146, 109) in
  let s147 = ints_set(s146, 2147, 109) in
  let s148 = ints_set(s147, 2148, 109) in
  let s149 = ints_set(s148, 2149, 109) in
  let s150 = ints_set(s149, 2150, 109) in
  let s151 = ints_set(s150, 2151, 109) in
  let s152 = ints_set(s151, 2152, 109) in
  let s153 = ints_set(s152, 2153, 109) in
  let s154 = ints_set(s153, 2154, 109) in
  let s155 = ints_set(s154, 2155, 109) in
  let s156 = ints_set(s155, 2156, 109) in
  let s157 = ints_set(s156, 2157, 109) in
  let s158 = ints_set(s157, 2158, 109) in
  let s159 = ints_set(s158, 2159, 109) in
  let s160 = ints_set(s159, 2160, 109) in
  let s161 = ints_set(s160, 2161, 109) in
  let s162 = ints_set(s161, 2162, 109) in
  let s163 = ints_set(s162, 2163, 109) in
  let s164 = ints_set(s163, 2164, 109) in
  let s165 = ints_set(s164, 2165, 109) in
  let s166 = ints_set(s165, 2166, 109) in
  let s167 = ints_set(s166, 2167, 109) in
  let s168 = ints_set(s167, 2168, 109) in
  let s169 = ints_set(s168, 2169, 109) in
  let s170 = ints_set(s169, 2170, 109) in
  let s171 = ints_set(s170, 2171, 109) in
  let s172 = ints_set(s171, 2172, 109) in
  let s173 = ints_set(s172, 2173, 109) in
  let s174 = ints_set(s173, 2174, 109) in
  let s175 = ints_set(s174, 2175, 109) in
  let s176 = ints_set(s175, 2176, 109) in
  let s177 = ints_set(s176, 2177, 109) in
  let s178 = ints_set(s177, 2178, 109) in
  let s179 = ints_set(s178, 2179, 109) in
  let s180 = ints_set(s179, 2180, 109) in
  let s181 = ints_set(s180, 2181, 109) in
  let s182 = ints_set(s181, 2182, 109) in
  let s183 = ints_set(s182, 2183, 109) in
  let s184 = ints_set(s183, 2184, 109) in
  let s185 = ints_set(s184, 2185, 109) in
  let s186 = ints_set(s185, 2186, 109) in
  let s187 = ints_set(s186, 2187, 109) in
  let s188 = ints_set(s187, 2188, 109) in
  let s189 = ints_set(s188, 2189, 109) in
  let s190 = ints_set(s189, 2190, 109) in
  let s191 = ints_set(s190, 2191, 109) in
  let s192 = ints_set(s191, 2192, 109) in
  let s193 = ints_set(s192, 2193, 109) in
  let s194 = ints_set(s193, 2194, 109) in
  let s195 = ints_set(s194, 2195, 109) in
  let s196 = ints_set(s195, 2196, 109) in
  let s197 = ints_set(s196, 2197, 109) in
  let s198 = ints_set(s197, 2198, 109) in
  let s199 = ints_set(s198, 2199, 109) in
  let s200 = ints_set(s199, 2200, 109) in
  let s201 = ints_set(s200, 2201, 109) in
  let s202 = ints_set(s201, 2202, 109) in
  let s203 = ints_set(s202, 2203, 109) in
  let s204 = ints_set(s203, 2204, 109) in
  let s205 = ints_set(s204, 2205, 109) in
  let s206 = ints_set(s205, 2206, 109) in
  let s207 = ints_set(s206, 2207, 109) in
  let s208 = ints_set(s207, 2208, 109) in
  let s209 = ints_set(s208, 2209, 109) in
  let s210 = ints_set(s209, 2210, 109) in
  let s211 = ints_set(s210, 2211, 109) in
  let s212 = ints_set(s211, 2212, 109) in
  let s213 = ints_set(s212, 2213, 109) in
  let s214 = ints_set(s213, 2214, 109) in
  let s215 = ints_set(s214, 2215, 109) in
  let s216 = ints_set(s215, 2216, 109) in
  let s217 = ints_set(s216, 2217, 109) in
  let s218 = ints_set(s217, 2218, 109) in
  let s219 = ints_set(s218, 2219, 109) in
  let s220 = ints_set(s219, 2220, 109) in
  let s221 = ints_set(s220, 2221, 109) in
  let s222 = ints_set(s221, 2222, 109) in
  let s223 = ints_set(s222, 2223, 109) in
  let s224 = ints_set(s223, 2224, 109) in
  let s225 = ints_set(s224, 2225, 109) in
  let s226 = ints_set(s225, 2226, 109) in
  let s227 = ints_set(s226, 2227, 109) in
  let s228 = ints_set(s227, 2228, 109) in
  let s229 = ints_set(s228, 2229, 109) in
  let s230 = ints_set(s229, 2230, 109) in
  let s231 = ints_set(s230, 2231, 109) in
  let s232 = ints_set(s231, 2232, 109) in
  let s233 = ints_set(s232, 2233, 109) in
  let s234 = ints_set(s233, 2234, 109) in
  let s235 = ints_set(s234, 2235, 109) in
  let s236 = ints_set(s235, 2236, 109) in
  let s237 = ints_set(s236, 2237, 109) in
  let s238 = ints_set(s237, 2238, 109) in
  let s239 = ints_set(s238, 2239, 109) in
  let s240 = ints_set(s239, 2240, 109) in
  let s241 = ints_set(s240, 2241, 109) in
  let s242 = ints_set(s241, 2242, 109) in
  let s243 = ints_set(s242, 2243, 109) in
  let s244 = ints_set(s243, 2244, 109) in
  let s245 = ints_set(s244, 2245, 109) in
  let s246 = ints_set(s245, 2246, 109) in
  let s247 = ints_set(s246, 2247, 109) in
  let s248 = ints_set(s247, 2248, 109) in
  let s249 = ints_set(s248, 2249, 109) in
  let s250 = ints_set(s249, 2250, 109) in
  let s251 = ints_set(s250, 2251, 109) in
  let s252 = ints_set(s251, 2252, 109) in
  let s253 = ints_set(s252, 2253, 109) in
  let s254 = ints_set(s253, 2254, 109) in
  let s255 = ints_set(s254, 2255, 109) in
  let s256 = ints_set(s255, 2256, 109) in
  validate(s256, 257);

fn run_vec(s: ints, idx: int) -> ints =
  idx == 0 ? load_v0(s) :
  idx == 1 ? load_v1(s) :
  idx == 2 ? load_v2(s) :
  idx == 3 ? load_v3(s) :
  idx == 4 ? load_v4(s) :
  idx == 5 ? load_v5(s) :
  idx == 6 ? load_v6(s) :
  idx == 7 ? load_v7(s) :
  idx == 8 ? load_v8(s) :
  idx == 9 ? load_v9(s) :
  idx == 10 ? load_v10(s) :
  idx == 11 ? load_v11(s) :
  idx == 12 ? load_v12(s) :
  idx == 13 ? load_v13(s) :
  idx == 14 ? load_v14(s) :
  idx == 15 ? load_v15(s) :
  idx == 16 ? load_v16(s) :
  idx == 17 ? load_v17(s) :
  idx == 18 ? load_v18(s) :
  idx == 19 ? load_v19(s) :
  idx == 20 ? load_v20(s) :
  idx == 21 ? load_v21(s) :
  idx == 22 ? load_v22(s) :
  idx == 23 ? load_v23(s) :
  idx == 24 ? load_v24(s) :
  idx == 25 ? load_v25(s) :
  idx == 26 ? load_v26(s) :
  idx == 27 ? load_v27(s) :
  idx == 28 ? load_v28(s) :
  idx == 29 ? load_v29(s) :
  idx == 30 ? load_v30(s) :
  idx == 31 ? load_v31(s) :
  idx == 32 ? load_v32(s) :
  idx == 33 ? load_v33(s) :
  idx == 34 ? load_v34(s) :
  idx == 35 ? load_v35(s) :
  idx == 36 ? load_v36(s) :
  idx == 37 ? load_v37(s) :
  idx == 38 ? load_v38(s) :
  idx == 39 ? load_v39(s) :
  idx == 40 ? load_v40(s) :
  idx == 41 ? load_v41(s) :
  idx == 42 ? load_v42(s) :
  idx == 43 ? load_v43(s) :
  idx == 44 ? load_v44(s) :
  idx == 45 ? load_v45(s) :
  idx == 46 ? load_v46(s) :
  idx == 47 ? load_v47(s) :
  s;

fn exp_vec(idx: int) -> int =
  idx == 0 ? 1 :
  idx == 1 ? 1 :
  idx == 2 ? 1 :
  idx == 3 ? 1 :
  idx == 4 ? 1 :
  idx == 5 ? 1 :
  idx == 6 ? 1 :
  idx == 7 ? 1 :
  idx == 8 ? 1 :
  idx == 9 ? 1 :
  idx == 10 ? 1 :
  idx == 11 ? 1 :
  idx == 12 ? 1 :
  idx == 13 ? 1 :
  idx == 14 ? 1 :
  idx == 15 ? 1 :
  idx == 16 ? 1 :
  idx == 17 ? 1 :
  idx == 18 ? 0 :
  idx == 19 ? 0 :
  idx == 20 ? 0 :
  idx == 21 ? 0 :
  idx == 22 ? 0 :
  idx == 23 ? 0 :
  idx == 24 ? 0 :
  idx == 25 ? 0 :
  idx == 26 ? 0 :
  idx == 27 ? 0 :
  idx == 28 ? 0 :
  idx == 29 ? 0 :
  idx == 30 ? 0 :
  idx == 31 ? 0 :
  idx == 32 ? 0 :
  idx == 33 ? 0 :
  idx == 34 ? 0 :
  idx == 35 ? 0 :
  idx == 36 ? 0 :
  idx == 37 ? 0 :
  idx == 38 ? 0 :
  idx == 39 ? 0 :
  idx == 40 ? 0 :
  idx == 41 ? 0 :
  idx == 42 ? 0 :
  idx == 43 ? 0 :
  idx == 44 ? 0 :
  idx == 45 ? 0 :
  idx == 46 ? 0 :
  idx == 47 ? 0 :
  0;

fn test_step(s: ints, idx: int, extra: int) -> ints =
  let s1 = run_vec(s, idx) in
  let got = ints_get(s1, 1099, 0) in
  let ok = got == exp_vec(idx) ? 1 : 0 in
  let s2 = ints_set(s1, 100 + idx, ok) in
  let p = ints_get(s2, 1, 0) in
  let f = ints_get(s2, 2, 0) in
  let s3 = ok == 1 ? ints_set(s2, 1, p + 1) : s2 in
  let s4 = ok == 0 ? ints_set(s3, 2, f + 1) : s3 in
  s4;

fn main(s: ints) -> ints =
  let s1 = ints_set(s, 0, 1296843844) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 48) in
  let s5 = iterate(test_step, 48, s4, 0) in
  let all_ok = band(ints_get(s5, 1, 0) == 48 ? 1 : 0, ints_get(s5, 2, 0) == 0 ? 1 : 0) in
  ints_set(s5, 4, all_ok);
