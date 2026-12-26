fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_sec_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 46 || c == 95) ? 1 : 0;
fn is_key_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 95) ? 1 : 0;
fn is_ctl(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13 && c != 9) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn sec_id(len:int, h:int) -> int =
  (len == 13 && h == 444291053) ? 0 :
  (len == 26 && h == 388521108) ? 1 :
  (len == 9 && h == 425173953) ? 2 :
  (len == 16 && h == 129759759) ? 3 :
  (len == 26 && h == 201038900) ? 4 :
  (len == 30 && h == 31746310) ? 5 :
  (len == 23 && h == 14154741) ? 6 :
  (len == 18 && h == 445444453) ? 7 :
  (len == 12 && h == 333377941) ? 8 : -1;

fn is_arr_sec(id:int) -> int =
  (id == 2 || id == 7 || id == 8) ? 1 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 11) in
  wr(s1, 8001, code);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8005, 0) in
  wr(s1, 8006, 0);

fn tok_add(s:ints, c:int) -> ints =
  let len = rd(s, 8005) in
  let h = rd(s, 8006) in
  let s1 = wr(s, 8005, len + 1) in
  wr(s1, 8006, h_step(h, c));

fn finish_sec(s:ints, want_arr:int) -> ints =
  let len = rd(s, 8005) in
  let h = rd(s, 8006) in
  let id = sec_id(len, h) in
  id < 0 ? fail(s, 3) :
  let arr = is_arr_sec(id) in
  arr != want_arr ? fail(s, 4) :
  let sg = rd(s, 8002) in
  let sa = rd(s, 8003) in
  (id == 0 && sg == 1) ? fail(s, 5) :
  (id == 1 && sa == 1) ? fail(s, 6) :
  let s1 = id == 0 ? wr(s, 8002, 1) : s in
  let s2 = id == 1 ? wr(s1, 8003, 1) : s1 in
  let cnt = rd(s2, 8004) in
  let s3 = wr(s2, 8004, cnt + 1) in
  let s4 = wr(s3, 8000, 5) in
  reset_tok(s4);

fn step_st0(s:ints, c:int) -> ints =
  (c == 10 || c == 32 || c == 9) ? s :
  c == 35 ? wr(s, 8000, 10) :
  c == 91 ? wr(reset_tok(s), 8000, 1) :
  is_key_char(c) == 1 ? (rd(s, 8004) > 0 ? wr(s, 8000, 6) : fail(s, 7)) :
  fail(s, 3);

fn step_st1(s:ints, c:int) -> ints =
  c == 91 ? wr(s, 8000, 3) :
  is_sec_char(c) == 1 ? tok_add(wr(s, 8000, 2), c) :
  fail(s, 3);

fn step_st2(s:ints, c:int) -> ints =
  is_sec_char(c) == 1 ? tok_add(s, c) :
  c == 93 ? finish_sec(s, 0) :
  fail(s, 3);

fn step_st3(s:ints, c:int) -> ints =
  is_sec_char(c) == 1 ? tok_add(s, c) :
  c == 93 ? wr(s, 8000, 4) :
  fail(s, 3);

fn step_st4(s:ints, c:int) -> ints =
  c == 93 ? finish_sec(s, 1) : fail(s, 8);

fn step_st5(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8000, 0) :
  (c == 32 || c == 9) ? s :
  c == 35 ? wr(s, 8000, 10) :
  fail(s, 3);

fn step_st6(s:ints, c:int) -> ints =
  is_key_char(c) == 1 ? s :
  (c == 32 || c == 9) ? wr(s, 8000, 7) :
  c == 61 ? wr(s, 8000, 8) :
  fail(s, 9);

fn step_st7(s:ints, c:int) -> ints =
  (c == 32 || c == 9) ? s :
  c == 61 ? wr(s, 8000, 8) :
  fail(s, 9);

fn step_st8(s:ints, c:int) -> ints =
  (c == 32 || c == 9) ? s :
  (c == 10 || c == 35) ? fail(s, 10) :
  wr(s, 8000, 9);

fn step_st9(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8000, 0) :
  c == 35 ? wr(s, 8000, 10) :
  s;

fn step_st10(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8000, 0) : s;

fn step_char(s:ints, i:int, n:int) -> ints =
  let st = rd(s, 8000) in
  st == 11 ? s :
  let c = rd(s, i) in
  is_ctl(c) == 1 ? fail(s, 1) :
  let pcr = rd(s, 8007) in
  (pcr == 1 && c != 10) ? fail(s, 2) :
  c == 13 ? wr(s, 8007, 1) :
  let s1 = pcr == 1 ? wr(s, 8007, 0) : s in
  st == 0 ? step_st0(s1, c) :
  st == 1 ? step_st1(s1, c) :
  st == 2 ? step_st2(s1, c) :
  st == 3 ? step_st3(s1, c) :
  st == 4 ? step_st4(s1, c) :
  st == 5 ? step_st5(s1, c) :
  st == 6 ? step_st6(s1, c) :
  st == 7 ? step_st7(s1, c) :
  st == 8 ? step_st8(s1, c) :
  st == 9 ? step_st9(s1, c) :
  step_st10(s1, c);

fn init_parse(s:ints) -> ints =
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8005, 0) in
  let s7 = wr(s6, 8006, 0) in
  wr(s7, 8007, 0);

fn eval_eof(s:ints) -> int =
  let st = rd(s, 8000) in
  let pcr = rd(s, 8007) in
  let cnt = rd(s, 8004) in
  (st == 0 || st == 5 || st == 9 || st == 10) ? ((pcr == 0 && cnt >= 1) ? 1 : 0) : 0;

fn scan_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s : step_char(s, i, n);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = init_parse(s) in
  let s2 = iterate(scan_step, 128, s1, n) in
  let got = eval_eof(s2) in
  let pass = got == exp ? 1 : 0 in
  wr(s2, 7944 + idx, pass);

fn p(s:ints, o:int, c:int) -> ints = wr(s, o, c);

fn p_gc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 103), o+2, 108), o+3, 111), o+4, 98) in
  let b = p(p(p(p(p(a, o+5, 97), o+6, 108), o+7, 46), o+8, 99), o+9, 111) in
  p(p(p(p(p(b, o+10, 110), o+11, 102), o+12, 105), o+13, 103), o+14, 93);

fn p_gap(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 103), o+2, 108), o+3, 111), o+4, 98) in
  let b = p(p(p(p(p(a, o+5, 97), o+6, 108), o+7, 46), o+8, 97), o+9, 112) in
  let c = p(p(p(p(p(b, o+10, 112), o+11, 108), o+12, 121), o+13, 45), o+14, 112) in
  let d = p(p(p(p(p(c, o+15, 111), o+16, 108), o+17, 105), o+18, 99), o+19, 121) in
  let e = p(p(p(p(p(d, o+20, 46), o+21, 99), o+22, 111), o+23, 110), o+24, 102) in
  p(p(p(e, o+25, 105), o+26, 103), o+27, 93);

fn p_nb_a(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 91), o+2, 110), o+3, 101), o+4, 105) in
  let b = p(p(p(p(p(a, o+5, 103), o+6, 104), o+7, 98), o+8, 111), o+9, 114) in
  p(p(p(b, o+10, 115), o+11, 93), o+12, 93);

fn p_nb_c(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 110), o+2, 101), o+3, 105), o+4, 103) in
  let b = p(p(p(p(p(a, o+5, 104), o+6, 98), o+7, 111), o+8, 114), o+9, 115) in
  let c = p(p(p(p(p(b, o+10, 46), o+11, 99), o+12, 111), o+13, 110), o+14, 102) in
  p(p(p(c, o+15, 105), o+16, 103), o+17, 93);

fn p_nb_tr(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 110), o+2, 101), o+3, 105), o+4, 103) in
  let b = p(p(p(p(p(a, o+5, 104), o+6, 98), o+7, 111), o+8, 114), o+9, 115) in
  let c = p(p(p(p(p(b, o+10, 46), o+11, 116), o+12, 114), o+13, 97), o+14, 110) in
  let d = p(p(p(p(p(c, o+15, 115), o+16, 112), o+17, 111), o+18, 114), o+19, 116) in
  let e = p(p(p(p(p(d, o+20, 46), o+21, 99), o+22, 111), o+23, 110), o+24, 102) in
  p(p(p(e, o+25, 105), o+26, 103), o+27, 93);

fn p_nb_em(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 110), o+2, 101), o+3, 105), o+4, 103) in
  let b = p(p(p(p(p(a, o+5, 104), o+6, 98), o+7, 111), o+8, 114), o+9, 115) in
  let c = p(p(p(p(p(b, o+10, 46), o+11, 101), o+12, 98), o+13, 103), o+14, 112) in
  let d = p(p(p(p(p(c, o+15, 45), o+16, 109), o+17, 117), o+18, 108), o+19, 116) in
  let e = p(p(p(p(p(d, o+20, 105), o+21, 104), o+22, 111), o+23, 112), o+24, 46) in
  let f = p(p(p(p(p(e, o+25, 99), o+26, 111), o+27, 110), o+28, 102), o+29, 105) in
  p(p(f, o+30, 103), o+31, 93);

fn p_nb_tm(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 110), o+2, 101), o+3, 105), o+4, 103) in
  let b = p(p(p(p(p(a, o+5, 104), o+6, 98), o+7, 111), o+8, 114), o+9, 115) in
  let c = p(p(p(p(p(b, o+10, 46), o+11, 116), o+12, 105), o+13, 109), o+14, 101) in
  let d = p(p(p(p(p(c, o+15, 114), o+16, 115), o+17, 46), o+18, 99), o+19, 111) in
  p(p(p(p(p(d, o+20, 110), o+21, 102), o+22, 105), o+23, 103), o+24, 93);

fn p_pd(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 91), o+2, 112), o+3, 111), o+4, 108) in
  let b = p(p(p(p(p(a, o+5, 105), o+6, 99), o+7, 121), o+8, 45), o+9, 100) in
  let c = p(p(p(p(p(b, o+10, 101), o+11, 102), o+12, 105), o+13, 110), o+14, 105) in
  let d = p(p(p(p(p(c, o+15, 116), o+16, 105), o+17, 111), o+18, 110), o+19, 115) in
  p(p(d, o+20, 93), o+21, 93);

fn p_ds(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 91), o+1, 91), o+2, 100), o+3, 101), o+4, 102) in
  let b = p(p(p(p(p(a, o+5, 105), o+6, 110), o+7, 101), o+8, 100), o+9, 45) in
  let c = p(p(p(p(p(b, o+10, 115), o+11, 101), o+12, 116), o+13, 115), o+14, 93) in
  p(c, o+15, 93);

fn p_kv(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 97), o+1, 115), o+2, 32), o+3, 61), o+4, 32), o+5, 49);

fn test_0_15(s:ints) -> ints =
  let s0 = run_case(p_gc(s, 0), 0, 15, 1) in
  let s1 = run_case(p_gap(s0, 0), 1, 28, 1) in
  let s2 = run_case(p_nb_a(s1, 0), 2, 13, 1) in
  let s3 = run_case(p_nb_c(s2, 0), 3, 18, 1) in
  let s4 = run_case(p_nb_tr(s3, 0), 4, 28, 1) in
  let s5 = run_case(p_nb_em(s4, 0), 5, 32, 1) in
  let s6 = run_case(p_nb_tm(s5, 0), 6, 25, 1) in
  let s7 = run_case(p_pd(s6, 0), 7, 22, 1) in
  let s8 = run_case(p_ds(s7, 0), 8, 16, 1) in
  let s9 = run_case(p_gc(p(p(p(s8, 0, 35), 1, 99), 2, 10), 3), 9, 18, 1) in
  let s10 = run_case(p(p(p(p_gc(s9, 0), 15, 32), 16, 35), 17, 99), 10, 18, 1) in
  let s11 = run_case(p(p(p_gc(s10, 0), 15, 13), 16, 10), 11, 17, 1) in
  let s12 = run_case(p(p_gc(s11, 0), 15, 10), 12, 16, 1) in
  let s13 = run_case(p_kv(p(p_gc(s12, 0), 15, 10), 16), 13, 22, 1) in
  let s14a = p(p_gc(s13, 0), 15, 10) in
  let s14 = run_case(p(p(p(p(s14a, 16, 97), 17, 115), 18, 61), 19, 49), 14, 20, 1) in
  let s15a = p(p(p_gc(s14, 0), 15, 13), 16, 10) in
  run_case(p(p(p_kv(s15a, 17), 23, 13), 24, 10), 15, 25, 1);

fn test_16_29(s:ints) -> ints =
  let s16 = run_case(p_nb_c(p(p_nb_a(s, 0), 13, 10), 14), 16, 32, 1) in
  let s17 = run_case(p_nb_a(p(p_nb_a(s16, 0), 13, 10), 14), 17, 27, 1) in
  let s18 = run_case(p_pd(p(p_pd(s17, 0), 22, 10), 23), 18, 45, 1) in
  let s19 = run_case(p_ds(p(p_ds(s18, 0), 16, 10), 17), 19, 33, 1) in
  let s20 = run_case(p_nb_c(p(p_nb_c(s19, 0), 18, 10), 19), 20, 37, 1) in
  let s21 = run_case(p_gap(p(p_gc(s20, 0), 15, 10), 16), 21, 44, 1) in
  let s22 = run_case(p(p(p(p_gc(s21, 0), 15, 32), 16, 32), 17, 10), 22, 18, 1) in
  let s23 = run_case(p_nb_tm(p(p(p_gc(s22, 0), 15, 10), 16, 10), 17), 23, 42, 1) in
  let s24 = run_case(p_nb_em(p(p_nb_tr(s23, 0), 28, 10), 29), 24, 61, 1) in
  let s25 = run_case(p_gc(p(p(s24, 0, 32), 1, 32), 2), 25, 17, 1) in
  let s26 = run_case(p_kv(p(p(p(p_gc(s25, 0), 15, 10), 16, 32), 17, 32), 18), 26, 24, 1) in
  let s27 = run_case(p(p(p(p_kv(p(p_gc(s26, 0), 15, 10), 16), 22, 32), 23, 35), 24, 99), 27, 25, 1) in
  let s28a = p_nb_c(p(p_nb_a(s27, 0), 13, 10), 14) in
  let s28 = run_case(p_nb_tm(p(s28a, 32, 10), 33), 28, 58, 1) in
  let s29a = p(p(p(p(p_gc(s28, 0), 15, 10), 16, 35), 17, 99), 18, 10) in
  run_case(p(p_kv(s29a, 19), 25, 10), 29, 26, 1);

fn test_30_43(s:ints) -> ints =
  let s30 = run_case(s, 30, 0, 0) in
  let s31 = run_case(p(p(p(s30, 0, 35), 1, 99), 2, 10), 31, 3, 0) in
  let s32 = run_case(p(p(p(p(p(s31, 0, 91), 1, 102), 2, 111), 3, 111), 4, 93), 32, 5, 0) in
  let s33 = run_case(p(p_gc(p(s32, 0, 91), 1), 16, 93), 33, 17, 0) in
  let s34a = p(p(p(p(p(s33, 0, 91), 1, 110), 2, 101), 3, 105), 4, 103) in
  let s34b = p(p(p(p(p(s34a, 5, 104), 6, 98), 7, 111), 8, 114), 9, 115) in
  let s34 = run_case(p(s34b, 10, 93), 34, 11, 0) in
  let s35 = run_case(p_gc(p(p_gc(s34, 0), 15, 10), 16), 35, 31, 0) in
  let s36 = run_case(p_gap(p(p_gap(s35, 0), 28, 10), 29), 36, 57, 0) in
  let s37 = run_case(p_gc(s36, 0), 37, 14, 0) in
  let s38 = run_case(p_nb_a(s37, 0), 38, 12, 0) in
  let s39 = run_case(p_kv(s38, 0), 39, 6, 0) in
  let s40 = run_case(p(p(p(p_gc(s39, 0), 15, 10), 16, 97), 17, 115), 40, 18, 0) in
  let s41a = p(p(p(p_gc(s40, 0), 15, 10), 16, 97), 17, 115) in
  let s41 = run_case(p(p(s41a, 18, 32), 19, 61), 41, 20, 0) in
  let s42 = run_case(p(p_gc(s41, 0), 15, 1), 42, 16, 0) in
  run_case(p(p_gc(s42, 0), 15, 13), 43, 16, 0);

fn count_pass_step(s:ints, i:int, p:int) -> ints =
  let ok = rd(s, 7944 + i) in
  let cnt = rd(s, 8020) in
  let lf = rd(s, 8021) in
  let s1 = ok == 1 ? wr(s, 8020, cnt + 1) : s in
  (ok == 0 && lf == -1) ? wr(s1, 8021, i) : s1;

fn finalize(s:ints) -> ints =
  let s1 = wr(s, 8020, 0) in
  let s2 = wr(s1, 8021, -1) in
  let s3 = iterate(count_pass_step, 44, s2, 44) in
  let passed = rd(s3, 8020) in
  let lf = rd(s3, 8021) in
  let ok = passed == 44 ? 1 : 0 in
  let s4 = wr(s3, 7936, ok) in
  let s5 = wr(s4, 7937, passed) in
  let s6 = wr(s5, 7938, 44) in
  let s7 = wr(s6, 7939, lf) in
  let s8 = wr(s7, 7940, 1) in
  let s9 = wr(s8, 7941, 1) in
  let s10 = wr(s9, 7942, 1) in
  wr(s10, 7943, 1195528241);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
