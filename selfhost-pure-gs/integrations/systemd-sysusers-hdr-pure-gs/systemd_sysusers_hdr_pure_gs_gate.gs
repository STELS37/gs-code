// systemd sysusers.d(5) validator in pure GS zero-libc ELF64
// Types: u (user), g (group), m (membership), r (ID range).
// Supports #/; comments, blank lines, LF/CRLF, optional quoted GECOS field.
// MAGIC = 0x53595355 ("SYSU")

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn is_hws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_alpha(b: int) -> int = bor(band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0), band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0));
fn is_nstart(b: int) -> int = bor(is_alpha(b), b == 95 ? 1 : 0);
fn is_ncont(b: int) -> int = bor(bor(is_nstart(b), is_dig(b)), b == 45 ? 1 : 0);
fn is_bad_ctl(b: int) -> int =
  let c_lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(c_lo, b == 127 ? 1 : 0);

fn set_err(s: ints) -> ints =
  let s1 = ints_set(s, 1001, 99) in
  ints_set(s1, 1002, 1);

fn fail_if(s: ints, cond: int) -> ints = cond == 1 ? set_err(s) : s;

fn type_id(b: int) -> int =
  b == 117 ? 1 :
  b == 103 ? 2 :
  b == 109 ? 3 :
  b == 114 ? 4 :
  0;

// s[1001]=st: 0=start, 1=comment, 2=after type (need ws), 3=ws before f2,
//             4=f2 (name or '-' for r), 5=ws before f3, 6=f3 (id/uid:gid/-/group/range),
//             7=ws after f3 (for g/m/r only ws/nl/cr; for u optional rest),
//             8=u optional tail (gecos/home/shell), 9=saw CR, 99=err
// s[1003]=rec_count, s[1004]=rtype (1=u,2=g,3=m,4=r)
// s[1005]=f3_mode (0=init,1=dash,2=digs1,3=colon,4=digs2,5=r_dash,6=r_digs2,7=name)
fn do_s0(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let cm = bor(b == 35 ? 1 : 0, b == 59 ? 1 : 0) in
  let tid = type_id(b) in
  let is_t = tid > 0 ? 1 : 0 in
  let s1 = cr == 1 ? ints_set(s, 1001, 9) : s in
  let s2 = cm == 1 ? ints_set(s1, 1001, 1) : s1 in
  let s3 = is_t == 1 ? ints_set(s2, 1001, 2) : s2 in
  let s4 = is_t == 1 ? ints_set(s3, 1004, tid) : s3 in
  let ok = bor(bor(ws, nl), bor(cr, bor(cm, is_t))) in
  fail_if(s4, bnot(ok));

fn do_s1(s: ints, b: int) -> ints =
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let bad = is_bad_ctl(b) in
  let s1 = nl == 1 ? ints_set(s, 1001, 0) : s in
  let s2 = cr == 1 ? ints_set(s1, 1001, 9) : s1 in
  fail_if(s2, bad);

fn do_s2(s: ints, b: int) -> ints =
  is_hws(b) == 1 ? ints_set(s, 1001, 3) : set_err(s);

fn start_f2_r(s: ints, b: int) -> ints =
  let is_d = b == 45 ? 1 : 0 in
  let s1 = ints_set(s, 1001, 4) in
  let s2 = ints_set(s1, 1005, 1) in
  fail_if(s2, bnot(is_d));

fn start_f2_name(s: ints, b: int) -> ints =
  let ok = is_nstart(b) in
  let s1 = ints_set(s, 1001, 4) in
  let s2 = ints_set(s1, 1005, 7) in
  fail_if(s2, bnot(ok));

fn do_s3(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let rt = ints_get(s, 1004, 0) in
  ws == 1 ? s :
  rt == 4 ? start_f2_r(s, b) :
  start_f2_name(s, b);

fn do_s4(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let m = ints_get(s, 1005, 0) in
  let ok_cont = band(m == 7 ? 1 : 0, is_ncont(b)) in
  ws == 1 ? ints_set(s, 1001, 5) :
  ok_cont == 1 ? s :
  set_err(s);

fn start_f3_id(s: ints, b: int) -> ints =
  let is_d = b == 45 ? 1 : 0 in
  let is_dg = is_dig(b) in
  let s1 = ints_set(s, 1001, 6) in
  let s2 = is_d == 1 ? ints_set(s1, 1005, 1) : s1 in
  let s3 = is_dg == 1 ? ints_set(s2, 1005, 2) : s2 in
  fail_if(s3, bnot(bor(is_d, is_dg)));

fn start_f3_name(s: ints, b: int) -> ints =
  let ok = is_nstart(b) in
  let s1 = ints_set(s, 1001, 6) in
  let s2 = ints_set(s1, 1005, 7) in
  fail_if(s2, bnot(ok));

fn start_f3_rng(s: ints, b: int) -> ints =
  let ok = is_dig(b) in
  let s1 = ints_set(s, 1001, 6) in
  let s2 = ints_set(s1, 1005, 2) in
  fail_if(s2, bnot(ok));

fn do_s5(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let rt = ints_get(s, 1004, 0) in
  ws == 1 ? s :
  rt == 3 ? start_f3_name(s, b) :
  rt == 4 ? start_f3_rng(s, b) :
  start_f3_id(s, b);

fn finish_f3(s: ints, next_st: int) -> ints =
  let rt = ints_get(s, 1004, 0) in
  let m = ints_get(s, 1005, 0) in
  let rc = ints_get(s, 1003, 0) in
  let ok_u = band(rt == 1 ? 1 : 0, bor(bor(m == 1 ? 1 : 0, m == 2 ? 1 : 0), m == 4 ? 1 : 0)) in
  let ok_g = band(rt == 2 ? 1 : 0, bor(m == 1 ? 1 : 0, m == 2 ? 1 : 0)) in
  let ok_m = band(rt == 3 ? 1 : 0, m == 7 ? 1 : 0) in
  let ok_r = band(rt == 4 ? 1 : 0, m == 6 ? 1 : 0) in
  let ok = bor(bor(ok_u, ok_g), bor(ok_m, ok_r)) in
  let s1 = ok == 1 ? ints_set(s, 1003, rc + 1) : s in
  let s2 = ok == 1 ? ints_set(s1, 1001, next_st) : s1 in
  fail_if(s2, bnot(ok));

fn f3_cont(s: ints, b: int) -> ints =
  let rt = ints_get(s, 1004, 0) in
  let m = ints_get(s, 1005, 0) in
  let dg = is_dig(b) in
  let ok_d2 = band(m == 2 ? 1 : 0, dg) in
  let ok_u_col = band(rt == 1 ? 1 : 0, band(m == 2 ? 1 : 0, b == 58 ? 1 : 0)) in
  let ok_u_c2 = band(m == 3 ? 1 : 0, dg) in
  let ok_d4 = band(m == 4 ? 1 : 0, dg) in
  let ok_r_d = band(rt == 4 ? 1 : 0, band(m == 2 ? 1 : 0, b == 45 ? 1 : 0)) in
  let ok_r_c2 = band(m == 5 ? 1 : 0, dg) in
  let ok_r_d6 = band(m == 6 ? 1 : 0, dg) in
  let ok_nm = band(m == 7 ? 1 : 0, is_ncont(b)) in
  let s1 = ok_u_col == 1 ? ints_set(s, 1005, 3) : s in
  let s2 = ok_u_c2 == 1 ? ints_set(s1, 1005, 4) : s1 in
  let s3 = ok_r_d == 1 ? ints_set(s2, 1005, 5) : s2 in
  let s4 = ok_r_c2 == 1 ? ints_set(s3, 1005, 6) : s3 in
  let ok = bor(bor(bor(ok_d2, ok_u_col), bor(ok_u_c2, ok_d4)), bor(bor(ok_r_d, ok_r_c2), bor(ok_r_d6, ok_nm))) in
  fail_if(s4, bnot(ok));

fn do_s6(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  ws == 1 ? finish_f3(s, 7) :
  nl == 1 ? finish_f3(s, 0) :
  cr == 1 ? finish_f3(s, 9) :
  f3_cont(s, b);

fn do_s7(s: ints, b: int) -> ints =
  let ws = is_hws(b) in
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let rt = ints_get(s, 1004, 0) in
  let bad = is_bad_ctl(b) in
  bad == 1 ? set_err(s) :
  ws == 1 ? s :
  nl == 1 ? ints_set(s, 1001, 0) :
  cr == 1 ? ints_set(s, 1001, 9) :
  rt == 1 ? ints_set(s, 1001, 8) :
  set_err(s);

fn do_s8(s: ints, b: int) -> ints =
  let nl = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let bad = is_bad_ctl(b) in
  bad == 1 ? set_err(s) :
  nl == 1 ? ints_set(s, 1001, 0) :
  cr == 1 ? ints_set(s, 1001, 9) :
  s;

fn do_s9(s: ints, b: int) -> ints =
  let nl = b == 10 ? 1 : 0 in
  nl == 1 ? ints_set(s, 1001, 0) : set_err(s);

fn step_byte(s: ints, i: int, extra: int) -> ints =
  let b = ints_get(s, 2000 + i, 0) in
  let st = ints_get(s, 1001, 0) in
  st == 0 ? do_s0(s, b) :
  st == 1 ? do_s1(s, b) :
  st == 2 ? do_s2(s, b) :
  st == 3 ? do_s3(s, b) :
  st == 4 ? do_s4(s, b) :
  st == 5 ? do_s5(s, b) :
  st == 6 ? do_s6(s, b) :
  st == 7 ? do_s7(s, b) :
  st == 8 ? do_s8(s, b) :
  st == 9 ? do_s9(s, b) :
  s;

fn validate(s: ints, ln: int) -> ints =
  let s1 = ints_set(s, 1000, ln) in
  let s2 = ints_set(s1, 1001, 0) in
  let s3 = ints_set(s2, 1002, 0) in
  let s4 = ints_set(s3, 1003, 0) in
  let s5 = ints_set(s4, 1004, 0) in
  let s6 = ints_set(s5, 1005, 0) in
  let s7 = iterate(step_byte, ln, s6, 0) in
  let st_e = ints_get(s7, 1001, 0) in
  let s8 = st_e == 6 ? finish_f3(s7, 0) : s7 in
  let err = ints_get(s8, 1002, 0) in
  let rc = ints_get(s8, 1003, 0) in
  let st_f = ints_get(s8, 1001, 0) in
  let ok_st = bor(bor(st_f == 0 ? 1 : 0, st_f == 1 ? 1 : 0), bor(st_f == 7 ? 1 : 0, st_f == 8 ? 1 : 0)) in
  let ok = band(ln > 0 ? 1 : 0, band(ln <= 256 ? 1 : 0, band(err == 0 ? 1 : 0, band(rc >= 1 ? 1 : 0, ok_st)))) in
  ints_set(s8, 1099, ok);

fn load_v0(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 114) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 32) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 83) in
  let s11 = ints_set(s10, 2011, 117) in
  let s12 = ints_set(s11, 2012, 112) in
  let s13 = ints_set(s12, 2013, 101) in
  let s14 = ints_set(s13, 2014, 114) in
  let s15 = ints_set(s14, 2015, 32) in
  let s16 = ints_set(s15, 2016, 85) in
  let s17 = ints_set(s16, 2017, 115) in
  let s18 = ints_set(s17, 2018, 101) in
  let s19 = ints_set(s18, 2019, 114) in
  let s20 = ints_set(s19, 2020, 34) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 47) in
  let s23 = ints_set(s22, 2023, 114) in
  let s24 = ints_set(s23, 2024, 111) in
  let s25 = ints_set(s24, 2025, 111) in
  let s26 = ints_set(s25, 2026, 116) in
  let s27 = ints_set(s26, 2027, 32) in
  let s28 = ints_set(s27, 2028, 47) in
  let s29 = ints_set(s28, 2029, 98) in
  let s30 = ints_set(s29, 2030, 105) in
  let s31 = ints_set(s30, 2031, 110) in
  let s32 = ints_set(s31, 2032, 47) in
  let s33 = ints_set(s32, 2033, 98) in
  let s34 = ints_set(s33, 2034, 97) in
  let s35 = ints_set(s34, 2035, 115) in
  let s36 = ints_set(s35, 2036, 104) in
  let s37 = ints_set(s36, 2037, 10) in
  validate(s37, 38);

fn load_v1(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 110) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 98) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 121) in
  let s8 = ints_set(s7, 2008, 32) in
  let s9 = ints_set(s8, 2009, 54) in
  let s10 = ints_set(s9, 2010, 53) in
  let s11 = ints_set(s10, 2011, 53) in
  let s12 = ints_set(s11, 2012, 51) in
  let s13 = ints_set(s12, 2013, 52) in
  let s14 = ints_set(s13, 2014, 32) in
  let s15 = ints_set(s14, 2015, 34) in
  let s16 = ints_set(s15, 2016, 75) in
  let s17 = ints_set(s16, 2017, 101) in
  let s18 = ints_set(s17, 2018, 114) in
  let s19 = ints_set(s18, 2019, 110) in
  let s20 = ints_set(s19, 2020, 101) in
  let s21 = ints_set(s20, 2021, 108) in
  let s22 = ints_set(s21, 2022, 32) in
  let s23 = ints_set(s22, 2023, 79) in
  let s24 = ints_set(s23, 2024, 118) in
  let s25 = ints_set(s24, 2025, 101) in
  let s26 = ints_set(s25, 2026, 114) in
  let s27 = ints_set(s26, 2027, 102) in
  let s28 = ints_set(s27, 2028, 108) in
  let s29 = ints_set(s28, 2029, 111) in
  let s30 = ints_set(s29, 2030, 119) in
  let s31 = ints_set(s30, 2031, 32) in
  let s32 = ints_set(s31, 2032, 85) in
  let s33 = ints_set(s32, 2033, 115) in
  let s34 = ints_set(s33, 2034, 101) in
  let s35 = ints_set(s34, 2035, 114) in
  let s36 = ints_set(s35, 2036, 34) in
  let s37 = ints_set(s36, 2037, 32) in
  let s38 = ints_set(s37, 2038, 47) in
  let s39 = ints_set(s38, 2039, 32) in
  let s40 = ints_set(s39, 2040, 47) in
  let s41 = ints_set(s40, 2041, 115) in
  let s42 = ints_set(s41, 2042, 98) in
  let s43 = ints_set(s42, 2043, 105) in
  let s44 = ints_set(s43, 2044, 110) in
  let s45 = ints_set(s44, 2045, 47) in
  let s46 = ints_set(s45, 2046, 110) in
  let s47 = ints_set(s46, 2047, 111) in
  let s48 = ints_set(s47, 2048, 108) in
  let s49 = ints_set(s48, 2049, 111) in
  let s50 = ints_set(s49, 2050, 103) in
  let s51 = ints_set(s50, 2051, 105) in
  let s52 = ints_set(s51, 2052, 110) in
  let s53 = ints_set(s52, 2053, 10) in
  validate(s53, 54);

fn load_v2(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 109) in
  let s3 = ints_set(s2, 2003, 121) in
  let s4 = ints_set(s3, 2004, 100) in
  let s5 = ints_set(s4, 2005, 97) in
  let s6 = ints_set(s5, 2006, 101) in
  let s7 = ints_set(s6, 2007, 109) in
  let s8 = ints_set(s7, 2008, 111) in
  let s9 = ints_set(s8, 2009, 110) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 45) in
  let s12 = ints_set(s11, 2012, 32) in
  let s13 = ints_set(s12, 2013, 34) in
  let s14 = ints_set(s13, 2014, 77) in
  let s15 = ints_set(s14, 2015, 121) in
  let s16 = ints_set(s15, 2016, 32) in
  let s17 = ints_set(s16, 2017, 68) in
  let s18 = ints_set(s17, 2018, 97) in
  let s19 = ints_set(s18, 2019, 101) in
  let s20 = ints_set(s19, 2020, 109) in
  let s21 = ints_set(s20, 2021, 111) in
  let s22 = ints_set(s21, 2022, 110) in
  let s23 = ints_set(s22, 2023, 34) in
  let s24 = ints_set(s23, 2024, 10) in
  validate(s24, 25);

fn load_v3(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 97) in
  let s3 = ints_set(s2, 2003, 112) in
  let s4 = ints_set(s3, 2004, 112) in
  let s5 = ints_set(s4, 2005, 95) in
  let s6 = ints_set(s5, 2006, 117) in
  let s7 = ints_set(s6, 2007, 115) in
  let s8 = ints_set(s7, 2008, 101) in
  let s9 = ints_set(s8, 2009, 114) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 49) in
  let s12 = ints_set(s11, 2012, 48) in
  let s13 = ints_set(s12, 2013, 48) in
  let s14 = ints_set(s13, 2014, 48) in
  let s15 = ints_set(s14, 2015, 10) in
  validate(s15, 16);

fn load_v4(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 119) in
  let s3 = ints_set(s2, 2003, 101) in
  let s4 = ints_set(s3, 2004, 98) in
  let s5 = ints_set(s4, 2005, 45) in
  let s6 = ints_set(s5, 2006, 115) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 118) in
  let s9 = ints_set(s8, 2009, 32) in
  let s10 = ints_set(s9, 2010, 53) in
  let s11 = ints_set(s10, 2011, 48) in
  let s12 = ints_set(s11, 2012, 48) in
  let s13 = ints_set(s12, 2013, 58) in
  let s14 = ints_set(s13, 2014, 53) in
  let s15 = ints_set(s14, 2015, 48) in
  let s16 = ints_set(s15, 2016, 48) in
  let s17 = ints_set(s16, 2017, 10) in
  validate(s17, 18);

fn load_v5(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 114) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 10) in
  validate(s8, 9);

fn load_v6(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 119) in
  let s3 = ints_set(s2, 2003, 104) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 108) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 45) in
  let s9 = ints_set(s8, 2009, 10) in
  validate(s9, 10);

fn load_v7(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 97) in
  let s3 = ints_set(s2, 2003, 112) in
  let s4 = ints_set(s3, 2004, 112) in
  let s5 = ints_set(s4, 2005, 95) in
  let s6 = ints_set(s5, 2006, 103) in
  let s7 = ints_set(s6, 2007, 114) in
  let s8 = ints_set(s7, 2008, 112) in
  let s9 = ints_set(s8, 2009, 32) in
  let s10 = ints_set(s9, 2010, 49) in
  let s11 = ints_set(s10, 2011, 48) in
  let s12 = ints_set(s11, 2012, 48) in
  let s13 = ints_set(s12, 2013, 49) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v8(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 97) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 105) in
  let s5 = ints_set(s4, 2005, 99) in
  let s6 = ints_set(s5, 2006, 101) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 119) in
  let s9 = ints_set(s8, 2009, 104) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 101) in
  let s12 = ints_set(s11, 2012, 108) in
  let s13 = ints_set(s12, 2013, 10) in
  validate(s13, 14);

fn load_v9(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 98) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 98) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 111) in
  let s8 = ints_set(s7, 2008, 99) in
  let s9 = ints_set(s8, 2009, 107) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 114) in
  let s12 = ints_set(s11, 2012, 10) in
  validate(s12, 13);

fn load_v10(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 53) in
  let s5 = ints_set(s4, 2005, 48) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 45) in
  let s8 = ints_set(s7, 2008, 57) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 10) in
  validate(s11, 12);

fn load_v11(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 49) in
  let s5 = ints_set(s4, 2005, 48) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 45) in
  let s9 = ints_set(s8, 2009, 54) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 48) in
  let s12 = ints_set(s11, 2012, 48) in
  let s13 = ints_set(s12, 2013, 48) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v12(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 115) in
  let s3 = ints_set(s2, 2003, 118) in
  let s4 = ints_set(s3, 2004, 99) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 45) in
  let s7 = ints_set(s6, 2007, 13) in
  let s8 = ints_set(s7, 2008, 10) in
  let s9 = ints_set(s8, 2009, 103) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 115) in
  let s12 = ints_set(s11, 2012, 118) in
  let s13 = ints_set(s12, 2013, 99) in
  let s14 = ints_set(s13, 2014, 32) in
  let s15 = ints_set(s14, 2015, 45) in
  let s16 = ints_set(s15, 2016, 13) in
  let s17 = ints_set(s16, 2017, 10) in
  let s18 = ints_set(s17, 2018, 109) in
  let s19 = ints_set(s18, 2019, 32) in
  let s20 = ints_set(s19, 2020, 115) in
  let s21 = ints_set(s20, 2021, 118) in
  let s22 = ints_set(s21, 2022, 99) in
  let s23 = ints_set(s22, 2023, 32) in
  let s24 = ints_set(s23, 2024, 100) in
  let s25 = ints_set(s24, 2025, 111) in
  let s26 = ints_set(s25, 2026, 99) in
  let s27 = ints_set(s26, 2027, 107) in
  let s28 = ints_set(s27, 2028, 101) in
  let s29 = ints_set(s28, 2029, 114) in
  let s30 = ints_set(s29, 2030, 13) in
  let s31 = ints_set(s30, 2031, 10) in
  validate(s31, 32);

fn load_v13(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 35) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 115) in
  let s3 = ints_set(s2, 2003, 121) in
  let s4 = ints_set(s3, 2004, 115) in
  let s5 = ints_set(s4, 2005, 117) in
  let s6 = ints_set(s5, 2006, 115) in
  let s7 = ints_set(s6, 2007, 101) in
  let s8 = ints_set(s7, 2008, 114) in
  let s9 = ints_set(s8, 2009, 115) in
  let s10 = ints_set(s9, 2010, 46) in
  let s11 = ints_set(s10, 2011, 100) in
  let s12 = ints_set(s11, 2012, 32) in
  let s13 = ints_set(s12, 2013, 99) in
  let s14 = ints_set(s13, 2014, 111) in
  let s15 = ints_set(s14, 2015, 110) in
  let s16 = ints_set(s15, 2016, 102) in
  let s17 = ints_set(s16, 2017, 105) in
  let s18 = ints_set(s17, 2018, 103) in
  let s19 = ints_set(s18, 2019, 10) in
  let s20 = ints_set(s19, 2020, 59) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 99) in
  let s23 = ints_set(s22, 2023, 111) in
  let s24 = ints_set(s23, 2024, 109) in
  let s25 = ints_set(s24, 2025, 109) in
  let s26 = ints_set(s25, 2026, 101) in
  let s27 = ints_set(s26, 2027, 110) in
  let s28 = ints_set(s27, 2028, 116) in
  let s29 = ints_set(s28, 2029, 10) in
  let s30 = ints_set(s29, 2030, 10) in
  let s31 = ints_set(s30, 2031, 117) in
  let s32 = ints_set(s31, 2032, 32) in
  let s33 = ints_set(s32, 2033, 104) in
  let s34 = ints_set(s33, 2034, 116) in
  let s35 = ints_set(s34, 2035, 116) in
  let s36 = ints_set(s35, 2036, 112) in
  let s37 = ints_set(s36, 2037, 32) in
  let s38 = ints_set(s37, 2038, 51) in
  let s39 = ints_set(s38, 2039, 51) in
  let s40 = ints_set(s39, 2040, 10) in
  validate(s40, 41);

fn load_v14(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 103) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 118) in
  let s5 = ints_set(s4, 2005, 105) in
  let s6 = ints_set(s5, 2006, 100) in
  let s7 = ints_set(s6, 2007, 101) in
  let s8 = ints_set(s7, 2008, 111) in
  let s9 = ints_set(s8, 2009, 32) in
  let s10 = ints_set(s9, 2010, 52) in
  let s11 = ints_set(s10, 2011, 52) in
  let s12 = ints_set(s11, 2012, 32) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 10) in
  let s15 = ints_set(s14, 2015, 32) in
  let s16 = ints_set(s15, 2016, 32) in
  let s17 = ints_set(s16, 2017, 109) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 97) in
  let s20 = ints_set(s19, 2020, 108) in
  let s21 = ints_set(s20, 2021, 105) in
  let s22 = ints_set(s21, 2022, 99) in
  let s23 = ints_set(s22, 2023, 101) in
  let s24 = ints_set(s23, 2024, 32) in
  let s25 = ints_set(s24, 2025, 118) in
  let s26 = ints_set(s25, 2026, 105) in
  let s27 = ints_set(s26, 2027, 100) in
  let s28 = ints_set(s27, 2028, 101) in
  let s29 = ints_set(s28, 2029, 111) in
  let s30 = ints_set(s29, 2030, 9) in
  let s31 = ints_set(s30, 2031, 10) in
  validate(s31, 32);

fn load_v15(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 95) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 112) in
  let s5 = ints_set(s4, 2005, 116) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 45) in
  let s8 = ints_set(s7, 2008, 32) in
  let s9 = ints_set(s8, 2009, 34) in
  let s10 = ints_set(s9, 2010, 65) in
  let s11 = ints_set(s10, 2011, 80) in
  let s12 = ints_set(s11, 2012, 84) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 83) in
  let s15 = ints_set(s14, 2015, 97) in
  let s16 = ints_set(s15, 2016, 110) in
  let s17 = ints_set(s16, 2017, 100) in
  let s18 = ints_set(s17, 2018, 98) in
  let s19 = ints_set(s18, 2019, 111) in
  let s20 = ints_set(s19, 2020, 120) in
  let s21 = ints_set(s20, 2021, 34) in
  let s22 = ints_set(s21, 2022, 10) in
  validate(s22, 23);

fn load_v16(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 117) in
  let s3 = ints_set(s2, 2003, 115) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 114) in
  let s6 = ints_set(s5, 2006, 49) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 57) in
  let s9 = ints_set(s8, 2009, 57) in
  let s10 = ints_set(s9, 2010, 57) in
  let s11 = ints_set(s10, 2011, 10) in
  let s12 = ints_set(s11, 2012, 103) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 103) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 112) in
  let s17 = ints_set(s16, 2017, 49) in
  let s18 = ints_set(s17, 2018, 32) in
  let s19 = ints_set(s18, 2019, 57) in
  let s20 = ints_set(s19, 2020, 57) in
  let s21 = ints_set(s20, 2021, 57) in
  let s22 = ints_set(s21, 2022, 10) in
  let s23 = ints_set(s22, 2023, 109) in
  let s24 = ints_set(s23, 2024, 32) in
  let s25 = ints_set(s24, 2025, 117) in
  let s26 = ints_set(s25, 2026, 115) in
  let s27 = ints_set(s26, 2027, 101) in
  let s28 = ints_set(s27, 2028, 114) in
  let s29 = ints_set(s28, 2029, 49) in
  let s30 = ints_set(s29, 2030, 32) in
  let s31 = ints_set(s30, 2031, 103) in
  let s32 = ints_set(s31, 2032, 114) in
  let s33 = ints_set(s32, 2033, 112) in
  let s34 = ints_set(s33, 2034, 49) in
  let s35 = ints_set(s34, 2035, 10) in
  let s36 = ints_set(s35, 2036, 114) in
  let s37 = ints_set(s36, 2037, 32) in
  let s38 = ints_set(s37, 2038, 45) in
  let s39 = ints_set(s38, 2039, 32) in
  let s40 = ints_set(s39, 2040, 49) in
  let s41 = ints_set(s40, 2041, 48) in
  let s42 = ints_set(s41, 2042, 48) in
  let s43 = ints_set(s42, 2043, 45) in
  let s44 = ints_set(s43, 2044, 57) in
  let s45 = ints_set(s44, 2045, 57) in
  let s46 = ints_set(s45, 2046, 57) in
  let s47 = ints_set(s46, 2047, 10) in
  validate(s47, 48);

fn load_v17(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 49) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 48) in
  let s9 = ints_set(s8, 2009, 32) in
  let s10 = ints_set(s9, 2010, 34) in
  let s11 = ints_set(s10, 2011, 70) in
  let s12 = ints_set(s11, 2012, 117) in
  let s13 = ints_set(s12, 2013, 108) in
  let s14 = ints_set(s13, 2014, 108) in
  let s15 = ints_set(s14, 2015, 32) in
  let s16 = ints_set(s15, 2016, 78) in
  let s17 = ints_set(s16, 2017, 97) in
  let s18 = ints_set(s17, 2018, 109) in
  let s19 = ints_set(s18, 2019, 101) in
  let s20 = ints_set(s19, 2020, 34) in
  let s21 = ints_set(s20, 2021, 32) in
  let s22 = ints_set(s21, 2022, 47) in
  let s23 = ints_set(s22, 2023, 118) in
  let s24 = ints_set(s23, 2024, 97) in
  let s25 = ints_set(s24, 2025, 114) in
  let s26 = ints_set(s25, 2026, 47) in
  let s27 = ints_set(s26, 2027, 108) in
  let s28 = ints_set(s27, 2028, 105) in
  let s29 = ints_set(s28, 2029, 98) in
  let s30 = ints_set(s29, 2030, 47) in
  let s31 = ints_set(s30, 2031, 102) in
  let s32 = ints_set(s31, 2032, 111) in
  let s33 = ints_set(s32, 2033, 111) in
  let s34 = ints_set(s33, 2034, 32) in
  let s35 = ints_set(s34, 2035, 47) in
  let s36 = ints_set(s35, 2036, 117) in
  let s37 = ints_set(s36, 2037, 115) in
  let s38 = ints_set(s37, 2038, 114) in
  let s39 = ints_set(s38, 2039, 47) in
  let s40 = ints_set(s39, 2040, 115) in
  let s41 = ints_set(s40, 2041, 98) in
  let s42 = ints_set(s41, 2042, 105) in
  let s43 = ints_set(s42, 2043, 110) in
  let s44 = ints_set(s43, 2044, 47) in
  let s45 = ints_set(s44, 2045, 110) in
  let s46 = ints_set(s45, 2046, 111) in
  let s47 = ints_set(s46, 2047, 108) in
  let s48 = ints_set(s47, 2048, 111) in
  let s49 = ints_set(s48, 2049, 103) in
  let s50 = ints_set(s49, 2050, 105) in
  let s51 = ints_set(s50, 2051, 110) in
  validate(s51, 52);

fn load_v18(s: ints) -> ints =
  validate(s, 0);

fn load_v19(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 32) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 32) in
  let s3 = ints_set(s2, 2003, 9) in
  let s4 = ints_set(s3, 2004, 10) in
  let s5 = ints_set(s4, 2005, 10) in
  validate(s5, 6);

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
  let s7 = ints_set(s6, 2007, 99) in
  let s8 = ints_set(s7, 2008, 111) in
  let s9 = ints_set(s8, 2009, 109) in
  let s10 = ints_set(s9, 2010, 109) in
  let s11 = ints_set(s10, 2011, 101) in
  let s12 = ints_set(s11, 2012, 110) in
  let s13 = ints_set(s12, 2013, 116) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v22(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 120) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 49) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 48) in
  let s9 = ints_set(s8, 2009, 10) in
  validate(s9, 10);

fn load_v23(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 117) in
  let s2 = ints_set(s1, 2002, 32) in
  let s3 = ints_set(s2, 2003, 102) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 111) in
  let s6 = ints_set(s5, 2006, 32) in
  let s7 = ints_set(s6, 2007, 49) in
  let s8 = ints_set(s7, 2008, 48) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 10) in
  validate(s10, 11);

fn load_v24(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 10) in
  validate(s1, 2);

fn load_v25(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 10) in
  validate(s5, 6);

fn load_v26(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 10) in
  validate(s1, 2);

fn load_v27(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 119) in
  let s3 = ints_set(s2, 2003, 104) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 108) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v28(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 10) in
  validate(s1, 2);

fn load_v29(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 97) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 105) in
  let s5 = ints_set(s4, 2005, 99) in
  let s6 = ints_set(s5, 2006, 101) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v30(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 10) in
  validate(s1, 2);

fn load_v31(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 10) in
  validate(s3, 4);

fn load_v32(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 49) in
  let s3 = ints_set(s2, 2003, 48) in
  let s4 = ints_set(s3, 2004, 32) in
  let s5 = ints_set(s4, 2005, 53) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 45) in
  let s9 = ints_set(s8, 2009, 57) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 48) in
  let s12 = ints_set(s11, 2012, 10) in
  validate(s12, 13);

fn load_v33(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 53) in
  let s5 = ints_set(s4, 2005, 48) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 10) in
  validate(s7, 8);

fn load_v34(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 53) in
  let s5 = ints_set(s4, 2005, 48) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 45) in
  let s8 = ints_set(s7, 2008, 10) in
  validate(s8, 9);

fn load_v35(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 45) in
  let s5 = ints_set(s4, 2005, 57) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 10) in
  validate(s8, 9);

fn load_v36(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 97) in
  let s5 = ints_set(s4, 2005, 98) in
  let s6 = ints_set(s5, 2006, 99) in
  let s7 = ints_set(s6, 2007, 45) in
  let s8 = ints_set(s7, 2008, 57) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 10) in
  validate(s11, 12);

fn load_v37(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 114) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 45) in
  let s3 = ints_set(s2, 2003, 32) in
  let s4 = ints_set(s3, 2004, 53) in
  let s5 = ints_set(s4, 2005, 48) in
  let s6 = ints_set(s5, 2006, 48) in
  let s7 = ints_set(s6, 2007, 45) in
  let s8 = ints_set(s7, 2008, 57) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 101) in
  let s13 = ints_set(s12, 2013, 120) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 97) in
  let s17 = ints_set(s16, 2017, 10) in
  validate(s17, 18);

fn load_v38(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 49) in
  let s3 = ints_set(s2, 2003, 50) in
  let s4 = ints_set(s3, 2004, 51) in
  let s5 = ints_set(s4, 2005, 98) in
  let s6 = ints_set(s5, 2006, 97) in
  let s7 = ints_set(s6, 2007, 100) in
  let s8 = ints_set(s7, 2008, 32) in
  let s9 = ints_set(s8, 2009, 49) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 48) in
  let s12 = ints_set(s11, 2012, 10) in
  validate(s12, 13);

fn load_v39(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 98) in
  let s3 = ints_set(s2, 2003, 97) in
  let s4 = ints_set(s3, 2004, 100) in
  let s5 = ints_set(s4, 2005, 47) in
  let s6 = ints_set(s5, 2006, 110) in
  let s7 = ints_set(s6, 2007, 97) in
  let s8 = ints_set(s7, 2008, 109) in
  let s9 = ints_set(s8, 2009, 101) in
  let s10 = ints_set(s9, 2010, 32) in
  let s11 = ints_set(s10, 2011, 49) in
  let s12 = ints_set(s11, 2012, 48) in
  let s13 = ints_set(s12, 2013, 48) in
  let s14 = ints_set(s13, 2014, 10) in
  validate(s14, 15);

fn load_v40(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 97) in
  let s7 = ints_set(s6, 2007, 98) in
  let s8 = ints_set(s7, 2008, 99) in
  let s9 = ints_set(s8, 2009, 10) in
  validate(s9, 10);

fn load_v41(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 49) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 48) in
  let s9 = ints_set(s8, 2009, 58) in
  let s10 = ints_set(s9, 2010, 97) in
  let s11 = ints_set(s10, 2011, 98) in
  let s12 = ints_set(s11, 2012, 99) in
  let s13 = ints_set(s12, 2013, 10) in
  validate(s13, 14);

fn load_v42(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 119) in
  let s3 = ints_set(s2, 2003, 104) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 108) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 49) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 32) in
  let s12 = ints_set(s11, 2012, 101) in
  let s13 = ints_set(s12, 2013, 120) in
  let s14 = ints_set(s13, 2014, 116) in
  let s15 = ints_set(s14, 2015, 114) in
  let s16 = ints_set(s15, 2016, 97) in
  let s17 = ints_set(s16, 2017, 10) in
  validate(s17, 18);

fn load_v43(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 109) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 97) in
  let s3 = ints_set(s2, 2003, 108) in
  let s4 = ints_set(s3, 2004, 105) in
  let s5 = ints_set(s4, 2005, 99) in
  let s6 = ints_set(s5, 2006, 101) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 119) in
  let s9 = ints_set(s8, 2009, 104) in
  let s10 = ints_set(s9, 2010, 101) in
  let s11 = ints_set(s10, 2011, 101) in
  let s12 = ints_set(s11, 2012, 108) in
  let s13 = ints_set(s12, 2013, 32) in
  let s14 = ints_set(s13, 2014, 101) in
  let s15 = ints_set(s14, 2015, 120) in
  let s16 = ints_set(s15, 2016, 116) in
  let s17 = ints_set(s16, 2017, 114) in
  let s18 = ints_set(s17, 2018, 97) in
  let s19 = ints_set(s18, 2019, 10) in
  validate(s19, 20);

fn load_v44(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 119) in
  let s3 = ints_set(s2, 2003, 104) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 108) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 49) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 13) in
  validate(s11, 12);

fn load_v45(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 103) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 119) in
  let s3 = ints_set(s2, 2003, 104) in
  let s4 = ints_set(s3, 2004, 101) in
  let s5 = ints_set(s4, 2005, 101) in
  let s6 = ints_set(s5, 2006, 108) in
  let s7 = ints_set(s6, 2007, 32) in
  let s8 = ints_set(s7, 2008, 49) in
  let s9 = ints_set(s8, 2009, 48) in
  let s10 = ints_set(s9, 2010, 48) in
  let s11 = ints_set(s10, 2011, 13) in
  let s12 = ints_set(s11, 2012, 98) in
  let s13 = ints_set(s12, 2013, 97) in
  let s14 = ints_set(s13, 2014, 100) in
  let s15 = ints_set(s14, 2015, 10) in
  validate(s15, 16);

fn load_v46(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 49) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 48) in
  let s9 = ints_set(s8, 2009, 32) in
  let s10 = ints_set(s9, 2010, 34) in
  let s11 = ints_set(s10, 2011, 98) in
  let s12 = ints_set(s11, 2012, 97) in
  let s13 = ints_set(s12, 2013, 100) in
  let s14 = ints_set(s13, 2014, 1) in
  let s15 = ints_set(s14, 2015, 34) in
  let s16 = ints_set(s15, 2016, 10) in
  validate(s16, 17);

fn load_v47(s: ints) -> ints =
  let s0 = ints_set(s, 2000, 117) in
  let s1 = ints_set(s0, 2001, 32) in
  let s2 = ints_set(s1, 2002, 102) in
  let s3 = ints_set(s2, 2003, 111) in
  let s4 = ints_set(s3, 2004, 111) in
  let s5 = ints_set(s4, 2005, 32) in
  let s6 = ints_set(s5, 2006, 49) in
  let s7 = ints_set(s6, 2007, 48) in
  let s8 = ints_set(s7, 2008, 48) in
  let s9 = ints_set(s8, 2009, 32) in
  let s10 = ints_set(s9, 2010, 120) in
  let s11 = ints_set(s10, 2011, 120) in
  let s12 = ints_set(s11, 2012, 120) in
  let s13 = ints_set(s12, 2013, 120) in
  let s14 = ints_set(s13, 2014, 120) in
  let s15 = ints_set(s14, 2015, 120) in
  let s16 = ints_set(s15, 2016, 120) in
  let s17 = ints_set(s16, 2017, 120) in
  let s18 = ints_set(s17, 2018, 120) in
  let s19 = ints_set(s18, 2019, 120) in
  let s20 = ints_set(s19, 2020, 120) in
  let s21 = ints_set(s20, 2021, 120) in
  let s22 = ints_set(s21, 2022, 120) in
  let s23 = ints_set(s22, 2023, 120) in
  let s24 = ints_set(s23, 2024, 120) in
  let s25 = ints_set(s24, 2025, 120) in
  let s26 = ints_set(s25, 2026, 120) in
  let s27 = ints_set(s26, 2027, 120) in
  let s28 = ints_set(s27, 2028, 120) in
  let s29 = ints_set(s28, 2029, 120) in
  let s30 = ints_set(s29, 2030, 120) in
  let s31 = ints_set(s30, 2031, 120) in
  let s32 = ints_set(s31, 2032, 120) in
  let s33 = ints_set(s32, 2033, 120) in
  let s34 = ints_set(s33, 2034, 120) in
  let s35 = ints_set(s34, 2035, 120) in
  let s36 = ints_set(s35, 2036, 120) in
  let s37 = ints_set(s36, 2037, 120) in
  let s38 = ints_set(s37, 2038, 120) in
  let s39 = ints_set(s38, 2039, 120) in
  let s40 = ints_set(s39, 2040, 120) in
  let s41 = ints_set(s40, 2041, 120) in
  let s42 = ints_set(s41, 2042, 120) in
  let s43 = ints_set(s42, 2043, 120) in
  let s44 = ints_set(s43, 2044, 120) in
  let s45 = ints_set(s44, 2045, 120) in
  let s46 = ints_set(s45, 2046, 120) in
  let s47 = ints_set(s46, 2047, 120) in
  let s48 = ints_set(s47, 2048, 120) in
  let s49 = ints_set(s48, 2049, 120) in
  let s50 = ints_set(s49, 2050, 120) in
  let s51 = ints_set(s50, 2051, 120) in
  let s52 = ints_set(s51, 2052, 120) in
  let s53 = ints_set(s52, 2053, 120) in
  let s54 = ints_set(s53, 2054, 120) in
  let s55 = ints_set(s54, 2055, 120) in
  let s56 = ints_set(s55, 2056, 120) in
  let s57 = ints_set(s56, 2057, 120) in
  let s58 = ints_set(s57, 2058, 120) in
  let s59 = ints_set(s58, 2059, 120) in
  let s60 = ints_set(s59, 2060, 120) in
  let s61 = ints_set(s60, 2061, 120) in
  let s62 = ints_set(s61, 2062, 120) in
  let s63 = ints_set(s62, 2063, 120) in
  let s64 = ints_set(s63, 2064, 120) in
  let s65 = ints_set(s64, 2065, 120) in
  let s66 = ints_set(s65, 2066, 120) in
  let s67 = ints_set(s66, 2067, 120) in
  let s68 = ints_set(s67, 2068, 120) in
  let s69 = ints_set(s68, 2069, 120) in
  let s70 = ints_set(s69, 2070, 120) in
  let s71 = ints_set(s70, 2071, 120) in
  let s72 = ints_set(s71, 2072, 120) in
  let s73 = ints_set(s72, 2073, 120) in
  let s74 = ints_set(s73, 2074, 120) in
  let s75 = ints_set(s74, 2075, 120) in
  let s76 = ints_set(s75, 2076, 120) in
  let s77 = ints_set(s76, 2077, 120) in
  let s78 = ints_set(s77, 2078, 120) in
  let s79 = ints_set(s78, 2079, 120) in
  let s80 = ints_set(s79, 2080, 120) in
  let s81 = ints_set(s80, 2081, 120) in
  let s82 = ints_set(s81, 2082, 120) in
  let s83 = ints_set(s82, 2083, 120) in
  let s84 = ints_set(s83, 2084, 120) in
  let s85 = ints_set(s84, 2085, 120) in
  let s86 = ints_set(s85, 2086, 120) in
  let s87 = ints_set(s86, 2087, 120) in
  let s88 = ints_set(s87, 2088, 120) in
  let s89 = ints_set(s88, 2089, 120) in
  let s90 = ints_set(s89, 2090, 120) in
  let s91 = ints_set(s90, 2091, 120) in
  let s92 = ints_set(s91, 2092, 120) in
  let s93 = ints_set(s92, 2093, 120) in
  let s94 = ints_set(s93, 2094, 120) in
  let s95 = ints_set(s94, 2095, 120) in
  let s96 = ints_set(s95, 2096, 120) in
  let s97 = ints_set(s96, 2097, 120) in
  let s98 = ints_set(s97, 2098, 120) in
  let s99 = ints_set(s98, 2099, 120) in
  let s100 = ints_set(s99, 2100, 120) in
  let s101 = ints_set(s100, 2101, 120) in
  let s102 = ints_set(s101, 2102, 120) in
  let s103 = ints_set(s102, 2103, 120) in
  let s104 = ints_set(s103, 2104, 120) in
  let s105 = ints_set(s104, 2105, 120) in
  let s106 = ints_set(s105, 2106, 120) in
  let s107 = ints_set(s106, 2107, 120) in
  let s108 = ints_set(s107, 2108, 120) in
  let s109 = ints_set(s108, 2109, 120) in
  let s110 = ints_set(s109, 2110, 120) in
  let s111 = ints_set(s110, 2111, 120) in
  let s112 = ints_set(s111, 2112, 120) in
  let s113 = ints_set(s112, 2113, 120) in
  let s114 = ints_set(s113, 2114, 120) in
  let s115 = ints_set(s114, 2115, 120) in
  let s116 = ints_set(s115, 2116, 120) in
  let s117 = ints_set(s116, 2117, 120) in
  let s118 = ints_set(s117, 2118, 120) in
  let s119 = ints_set(s118, 2119, 120) in
  let s120 = ints_set(s119, 2120, 120) in
  let s121 = ints_set(s120, 2121, 120) in
  let s122 = ints_set(s121, 2122, 120) in
  let s123 = ints_set(s122, 2123, 120) in
  let s124 = ints_set(s123, 2124, 120) in
  let s125 = ints_set(s124, 2125, 120) in
  let s126 = ints_set(s125, 2126, 120) in
  let s127 = ints_set(s126, 2127, 120) in
  let s128 = ints_set(s127, 2128, 120) in
  let s129 = ints_set(s128, 2129, 120) in
  let s130 = ints_set(s129, 2130, 120) in
  let s131 = ints_set(s130, 2131, 120) in
  let s132 = ints_set(s131, 2132, 120) in
  let s133 = ints_set(s132, 2133, 120) in
  let s134 = ints_set(s133, 2134, 120) in
  let s135 = ints_set(s134, 2135, 120) in
  let s136 = ints_set(s135, 2136, 120) in
  let s137 = ints_set(s136, 2137, 120) in
  let s138 = ints_set(s137, 2138, 120) in
  let s139 = ints_set(s138, 2139, 120) in
  let s140 = ints_set(s139, 2140, 120) in
  let s141 = ints_set(s140, 2141, 120) in
  let s142 = ints_set(s141, 2142, 120) in
  let s143 = ints_set(s142, 2143, 120) in
  let s144 = ints_set(s143, 2144, 120) in
  let s145 = ints_set(s144, 2145, 120) in
  let s146 = ints_set(s145, 2146, 120) in
  let s147 = ints_set(s146, 2147, 120) in
  let s148 = ints_set(s147, 2148, 120) in
  let s149 = ints_set(s148, 2149, 120) in
  let s150 = ints_set(s149, 2150, 120) in
  let s151 = ints_set(s150, 2151, 120) in
  let s152 = ints_set(s151, 2152, 120) in
  let s153 = ints_set(s152, 2153, 120) in
  let s154 = ints_set(s153, 2154, 120) in
  let s155 = ints_set(s154, 2155, 120) in
  let s156 = ints_set(s155, 2156, 120) in
  let s157 = ints_set(s156, 2157, 120) in
  let s158 = ints_set(s157, 2158, 120) in
  let s159 = ints_set(s158, 2159, 120) in
  let s160 = ints_set(s159, 2160, 120) in
  let s161 = ints_set(s160, 2161, 120) in
  let s162 = ints_set(s161, 2162, 120) in
  let s163 = ints_set(s162, 2163, 120) in
  let s164 = ints_set(s163, 2164, 120) in
  let s165 = ints_set(s164, 2165, 120) in
  let s166 = ints_set(s165, 2166, 120) in
  let s167 = ints_set(s166, 2167, 120) in
  let s168 = ints_set(s167, 2168, 120) in
  let s169 = ints_set(s168, 2169, 120) in
  let s170 = ints_set(s169, 2170, 120) in
  let s171 = ints_set(s170, 2171, 120) in
  let s172 = ints_set(s171, 2172, 120) in
  let s173 = ints_set(s172, 2173, 120) in
  let s174 = ints_set(s173, 2174, 120) in
  let s175 = ints_set(s174, 2175, 120) in
  let s176 = ints_set(s175, 2176, 120) in
  let s177 = ints_set(s176, 2177, 120) in
  let s178 = ints_set(s177, 2178, 120) in
  let s179 = ints_set(s178, 2179, 120) in
  let s180 = ints_set(s179, 2180, 120) in
  let s181 = ints_set(s180, 2181, 120) in
  let s182 = ints_set(s181, 2182, 120) in
  let s183 = ints_set(s182, 2183, 120) in
  let s184 = ints_set(s183, 2184, 120) in
  let s185 = ints_set(s184, 2185, 120) in
  let s186 = ints_set(s185, 2186, 120) in
  let s187 = ints_set(s186, 2187, 120) in
  let s188 = ints_set(s187, 2188, 120) in
  let s189 = ints_set(s188, 2189, 120) in
  let s190 = ints_set(s189, 2190, 120) in
  let s191 = ints_set(s190, 2191, 120) in
  let s192 = ints_set(s191, 2192, 120) in
  let s193 = ints_set(s192, 2193, 120) in
  let s194 = ints_set(s193, 2194, 120) in
  let s195 = ints_set(s194, 2195, 120) in
  let s196 = ints_set(s195, 2196, 120) in
  let s197 = ints_set(s196, 2197, 120) in
  let s198 = ints_set(s197, 2198, 120) in
  let s199 = ints_set(s198, 2199, 120) in
  let s200 = ints_set(s199, 2200, 120) in
  let s201 = ints_set(s200, 2201, 120) in
  let s202 = ints_set(s201, 2202, 120) in
  let s203 = ints_set(s202, 2203, 120) in
  let s204 = ints_set(s203, 2204, 120) in
  let s205 = ints_set(s204, 2205, 120) in
  let s206 = ints_set(s205, 2206, 120) in
  let s207 = ints_set(s206, 2207, 120) in
  let s208 = ints_set(s207, 2208, 120) in
  let s209 = ints_set(s208, 2209, 120) in
  let s210 = ints_set(s209, 2210, 120) in
  let s211 = ints_set(s210, 2211, 120) in
  let s212 = ints_set(s211, 2212, 120) in
  let s213 = ints_set(s212, 2213, 120) in
  let s214 = ints_set(s213, 2214, 120) in
  let s215 = ints_set(s214, 2215, 120) in
  let s216 = ints_set(s215, 2216, 120) in
  let s217 = ints_set(s216, 2217, 120) in
  let s218 = ints_set(s217, 2218, 120) in
  let s219 = ints_set(s218, 2219, 120) in
  let s220 = ints_set(s219, 2220, 120) in
  let s221 = ints_set(s220, 2221, 120) in
  let s222 = ints_set(s221, 2222, 120) in
  let s223 = ints_set(s222, 2223, 120) in
  let s224 = ints_set(s223, 2224, 120) in
  let s225 = ints_set(s224, 2225, 120) in
  let s226 = ints_set(s225, 2226, 120) in
  let s227 = ints_set(s226, 2227, 120) in
  let s228 = ints_set(s227, 2228, 120) in
  let s229 = ints_set(s228, 2229, 120) in
  let s230 = ints_set(s229, 2230, 120) in
  let s231 = ints_set(s230, 2231, 120) in
  let s232 = ints_set(s231, 2232, 120) in
  let s233 = ints_set(s232, 2233, 120) in
  let s234 = ints_set(s233, 2234, 120) in
  let s235 = ints_set(s234, 2235, 120) in
  let s236 = ints_set(s235, 2236, 120) in
  let s237 = ints_set(s236, 2237, 120) in
  let s238 = ints_set(s237, 2238, 120) in
  let s239 = ints_set(s238, 2239, 120) in
  let s240 = ints_set(s239, 2240, 120) in
  let s241 = ints_set(s240, 2241, 120) in
  let s242 = ints_set(s241, 2242, 120) in
  let s243 = ints_set(s242, 2243, 120) in
  let s244 = ints_set(s243, 2244, 120) in
  let s245 = ints_set(s244, 2245, 120) in
  let s246 = ints_set(s245, 2246, 120) in
  let s247 = ints_set(s246, 2247, 120) in
  let s248 = ints_set(s247, 2248, 120) in
  let s249 = ints_set(s248, 2249, 120) in
  let s250 = ints_set(s249, 2250, 120) in
  let s251 = ints_set(s250, 2251, 120) in
  let s252 = ints_set(s251, 2252, 120) in
  let s253 = ints_set(s252, 2253, 120) in
  let s254 = ints_set(s253, 2254, 120) in
  let s255 = ints_set(s254, 2255, 120) in
  let s256 = ints_set(s255, 2256, 120) in
  let s257 = ints_set(s256, 2257, 120) in
  let s258 = ints_set(s257, 2258, 120) in
  let s259 = ints_set(s258, 2259, 120) in
  validate(s259, 260);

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
  let s1 = ints_set(s, 0, 1398362965) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 48) in
  let s5 = iterate(test_step, 48, s4, 0) in
  let all_ok = band(ints_get(s5, 1, 0) == 48 ? 1 : 0, ints_get(s5, 2, 0) == 0 ? 1 : 0) in
  ints_set(s5, 4, all_ok);
