fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = c == 32 ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ident(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 3 && h == 107332) ? 0 :
  (len == 6 && h == 148608841) ? 1 :
  (len == 8 && h == 84577944) ? 2 :
  (len == 6 && h == 336120696) ? 3 :
  (len == 8 && h == 307196888) ? 4 :
  (len == 8 && h == 289066106) ? 5 :
  (len == 6 && h == 274979259) ? 6 :
  (len == 7 && h == 331961512) ? 7 :
  (len == 5 && h == 110115790) ? 8 :
  (len == 4 && h == 3239397) ? 9 :
  (len == 4 && h == 3239399) ? 10 :
  (len == 8 && h == 8280589) ? 11 : -1;

fn is_id_kw(len:int, h:int) -> int = (len == 2 && h == 3355) ? 1 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 8) in
  wr(s1, 8001, code);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8006, 0) in
  wr(s1, 8007, 0);

fn tok_add(s:ints, c:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let s1 = wr(s, 8006, len + 1) in
  wr(s1, 8007, h_step(h, c));

fn finish_top_kw(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let id = top_kw_id(len, h) in
  id < 0 ? fail(s, 3) :
  let cnt = rd(s, 8004) in
  let s1 = wr(s, 8004, cnt + 1) in
  let s2 = wr(s1, 8011, id) in
  let s3 = wr(s2, 8013, 1) in
  let nst = id == 1 ? 3 : 2 in
  let s4 = wr(s3, 8000, nst) in
  reset_tok(s4);

fn finish_router_kw2(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let seen = rd(s, 8003) in
  let isid = is_id_kw(len, h) in
  (isid == 1 && seen == 1) ? fail(s, 5) :
  let s1 = isid == 1 ? wr(s, 8003, 1) : s in
  let s2 = wr(s1, 8000, 2) in
  reset_tok(s2);

fn enter_comment(s:ints, ret_st:int) -> ints =
  let s1 = wr(s, 8010, ret_st) in
  wr(s1, 8000, 6);

fn enter_str(s:ints, ret_st:int) -> ints =
  let s1 = wr(s, 8009, ret_st) in
  let s2 = wr(s1, 8012, 0) in
  wr(s2, 8000, 7);

fn open_brace(s:ints) -> ints =
  let d = rd(s, 8002) in
  d >= 8 ? fail(s, 8) :
  let s1 = wr(s, 8002, d + 1) in
  let s2 = wr(s1, 8013, 0) in
  wr(s2, 8000, 5);

fn close_brace(s:ints) -> ints =
  let d = rd(s, 8002) in
  d <= 0 ? fail(s, 4) :
  let nd = d - 1 in
  let s1 = wr(s, 8002, nd) in
  nd == 0 ? wr(s1, 8000, 0) : wr(s1, 8000, 5);

fn step_st0(s:ints, c:int) -> ints =
  is_sp(c) == 1 ? s :
  c == 10 ? s :
  c == 35 ? enter_comment(s, 0) :
  c == 59 ? s :
  c == 123 ? fail(s, 4) :
  c == 125 ? fail(s, 4) :
  is_alpha(c) == 1 ? tok_add(wr(reset_tok(s), 8000, 1), c) :
  fail(s, 3);

fn step_st1_after(s:ints, c:int) -> ints =
  let st = rd(s, 8000) in
  st == 8 ? s :
  is_sp(c) == 1 ? s :
  c == 10 ? s :
  c == 35 ? enter_comment(s, 2) :
  c == 59 ? wr(wr(s, 8013, 0), 8000, 0) :
  c == 123 ? open_brace(s) :
  c == 125 ? fail(s, 4) :
  c == 34 ? enter_str(s, 2) :
  s;

fn step_st1(s:ints, c:int) -> ints =
  is_ident(c) == 1 ? tok_add(s, c) :
  step_st1_after(finish_top_kw(s), c);

fn step_st2(s:ints, c:int) -> ints =
  c == 35 ? enter_comment(s, 2) :
  c == 34 ? enter_str(s, 2) :
  c == 59 ? wr(wr(s, 8013, 0), 8000, 0) :
  c == 123 ? open_brace(s) :
  c == 125 ? fail(s, 4) :
  s;

fn step_st3(s:ints, c:int) -> ints =
  is_sp(c) == 1 ? s :
  c == 10 ? wr(s, 8000, 2) :
  c == 35 ? enter_comment(s, 2) :
  c == 59 ? wr(wr(s, 8013, 0), 8000, 0) :
  c == 123 ? open_brace(s) :
  c == 125 ? fail(s, 4) :
  c == 34 ? enter_str(s, 2) :
  is_alpha(c) == 1 ? tok_add(wr(reset_tok(s), 8000, 4), c) :
  wr(s, 8000, 2);

fn step_st4_after(s:ints, c:int) -> ints =
  let st = rd(s, 8000) in
  st == 8 ? s : step_st2(s, c);

fn step_st4(s:ints, c:int) -> ints =
  is_ident(c) == 1 ? tok_add(s, c) :
  step_st4_after(finish_router_kw2(s), c);

fn step_st5(s:ints, c:int) -> ints =
  c == 35 ? enter_comment(s, 5) :
  c == 34 ? enter_str(s, 5) :
  c == 123 ? open_brace(s) :
  c == 125 ? close_brace(s) :
  s;

fn step_st6(s:ints, c:int) -> ints =
  let rs = rd(s, 8010) in
  c == 10 ? wr(s, 8000, rs) : s;

fn step_st7(s:ints, c:int) -> ints =
  let esc = rd(s, 8012) in
  let rs = rd(s, 8009) in
  esc == 1 ? wr(s, 8012, 0) :
  c == 92 ? wr(s, 8012, 1) :
  c == 34 ? wr(s, 8000, rs) :
  c == 10 ? fail(s, 7) :
  s;

fn step_char(s:ints, i:int, n:int) -> ints =
  let st = rd(s, 8000) in
  st == 8 ? s :
  let c = rd(s, i) in
  is_ctl_or_tab(c) == 1 ? fail(s, 1) :
  let pcr = rd(s, 8008) in
  (pcr == 1 && c != 10) ? fail(s, 2) :
  c == 13 ? wr(s, 8008, 1) :
  let s1 = pcr == 1 ? wr(s, 8008, 0) : s in
  st == 0 ? step_st0(s1, c) :
  st == 1 ? step_st1(s1, c) :
  st == 2 ? step_st2(s1, c) :
  st == 3 ? step_st3(s1, c) :
  st == 4 ? step_st4(s1, c) :
  st == 5 ? step_st5(s1, c) :
  st == 6 ? step_st6(s1, c) :
  step_st7(s1, c);

fn init_parse(s:ints) -> ints =
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8006, 0) in
  let s7 = wr(s6, 8007, 0) in
  let s8 = wr(s7, 8008, 0) in
  let s9 = wr(s8, 8009, 0) in
  let s10 = wr(s9, 8010, 0) in
  let s11 = wr(s10, 8011, -1) in
  let s12 = wr(s11, 8012, 0) in
  wr(s12, 8013, 0);

fn eval_eof(s:ints) -> int =
  let st = rd(s, 8000) in
  let pcr = rd(s, 8008) in
  let d = rd(s, 8002) in
  let ns = rd(s, 8013) in
  let cnt = rd(s, 8004) in
  (st == 8 || pcr == 1 || st == 7 || d != 0 || st == 1 || st == 4 || ns == 1 || cnt < 1) ? 0 : 1;

fn scan_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s : step_char(s, i, n);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = init_parse(s) in
  let s2 = iterate(scan_step, 128, s1, n) in
  let got = eval_eof(s2) in
  let pass = got == exp ? 1 : 0 in
  wr(s2, 7944 + idx, pass);

fn p(s:ints, o:int, c:int) -> ints = wr(s, o, c);

fn p_log(s:ints, o:int) -> ints =
  p(p(p(s, o, 108), o+1, 111), o+2, 103);

fn p_router(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 114), o+1, 111), o+2, 117), o+3, 116), o+4, 101), o+5, 114);

fn p_proto(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(s, o, 112), o+1, 114), o+2, 111), o+3, 116), o+4, 111), o+5, 99), o+6, 111), o+7, 108);

fn p_bgp(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 32), o+1, 98), o+2, 103), o+3, 112);

fn p_filter(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 102), o+1, 105), o+2, 108), o+3, 116), o+4, 101), o+5, 114);

fn p_func(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(s, o, 102), o+1, 117), o+2, 110), o+3, 99), o+4, 116), o+5, 105), o+6, 111), o+7, 110);

fn p_tmpl(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(s, o, 116), o+1, 101), o+2, 109), o+3, 112), o+4, 108), o+5, 97), o+6, 116), o+7, 101);

fn p_def(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 100), o+1, 101), o+2, 102), o+3, 105), o+4, 110), o+5, 101);

fn p_inc(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(s, o, 105), o+1, 110), o+2, 99), o+3, 108), o+4, 117), o+5, 100), o+6, 101);

fn p_tbl(s:ints, o:int) -> ints =
  p(p(p(p(p(s, o, 116), o+1, 97), o+2, 98), o+3, 108), o+4, 101);

fn p_ip4(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 105), o+1, 112), o+2, 118), o+3, 52);

fn p_ip6(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 105), o+1, 112), o+2, 118), o+3, 54);

fn p_wd(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(s, o, 119), o+1, 97), o+2, 116), o+3, 99), o+4, 104), o+5, 100), o+6, 111), o+7, 103);

fn p_id(s:ints, o:int) -> ints =
  p(p(p(s, o, 32), o+1, 105), o+2, 100);

fn p_log_a(s:ints, o:int) -> ints =
  p(p(p(p(p_log(s, o), o+3, 32), o+4, 34), o+5, 97), o+6, 34);

fn p_rid(s:ints, o:int) -> ints =
  p(p(p(p(p_id(p_router(s, o), o+6), o+9, 32), o+10, 49), o+11, 59), o+12, 32);

fn p_pbgp(s:ints, o:int) -> ints =
  p_bgp(p_proto(s, o), o+8);

fn test_0_15(s:ints) -> ints =
  let s0 = run_case(p(p_log_a(s, 0), 7, 59), 0, 8, 1) in
  let s1 = run_case(p_rid(s0, 0), 1, 12, 1) in
  let s2 = run_case(p(p(p(p_pbgp(s1, 0), 12, 32), 13, 123), 14, 125), 2, 15, 1) in
  let s3 = run_case(p(p(p(p(p_pbgp(s2, 0), 12, 32), 13, 123), 14, 125), 15, 59), 3, 16, 1) in
  let s4 = run_case(p(p(p(p(p(p_filter(s3, 0), 6, 32), 7, 102), 8, 123), 9, 125), 10, 32), 4, 10, 1) in
  let s5 = run_case(p(p(p(p(p_func(s4, 0), 8, 32), 9, 102), 10, 123), 11, 125), 5, 12, 1) in
  let s6 = run_case(p(p(p(p_bgp(p_tmpl(s5, 0), 8), 12, 123), 13, 125), 14, 32), 6, 14, 1) in
  let s7 = run_case(p(p(p(p(p_def(s6, 0), 6, 32), 7, 88), 8, 49), 9, 59), 7, 10, 1) in
  let s8 = run_case(p(p(p(p(p_inc(s7, 0), 7, 32), 8, 34), 9, 97), 10, 34), 8, 12, 0) in
  let s8b = run_case(p(p(p(p(p(p_inc(s8, 0), 7, 32), 8, 34), 9, 97), 10, 34), 11, 59), 8, 12, 1) in
  let s9 = run_case(p(p(p(p_tbl(s8b, 0), 5, 32), 6, 116), 7, 59), 9, 8, 1) in
  let s10 = run_case(p(p(p(p_ip4(s9, 0), 4, 32), 5, 116), 6, 59), 10, 7, 1) in
  let s11 = run_case(p(p(p(p_ip6(s10, 0), 4, 32), 5, 116), 6, 59), 11, 7, 1) in
  let s12 = run_case(p(p(p(p_wd(s11, 0), 8, 32), 9, 53), 10, 59), 12, 11, 1) in
  let s13 = run_case(p(p(p(p_log_a(p(p(p(s12, 0, 35), 1, 99), 2, 10), 3), 10, 59), 11, 10), 12, 32), 13, 12, 1) in
  let s14 = run_case(p(p(p(p_log_a(s13, 0), 7, 59), 8, 13), 9, 10), 14, 10, 1) in
  let s15a = p(p_rid(s14, 0), 12, 10) in
  run_case(p(p(p(p_pbgp(s15a, 13), 25, 32), 26, 123), 27, 125), 15, 28, 1);

fn test_16_23(s:ints) -> ints =
  let s16 = run_case(p(p(p(p(p(p(p_pbgp(s, 0), 12, 123), 13, 35), 14, 99), 15, 10), 16, 125), 17, 32), 16, 17, 1) in
  let s17 = run_case(p(p(p(p(p(p(p_pbgp(s16, 0), 12, 123), 13, 97), 14, 123), 15, 125), 16, 125), 17, 32), 17, 17, 1) in
  let s18a = p(p(p(p(p_log(s17, 0), 3, 32), 4, 34), 5, 59), 6, 123) in
  let s18 = run_case(p(p(p(p(p(s18a, 7, 125), 8, 35), 9, 34), 10, 59), 11, 32), 18, 11, 1) in
  let s19a = p(p(p(p(p_log(s18, 0), 3, 32), 4, 34), 5, 97), 6, 92) in
  let s19 = run_case(p(p(p(p(s19a, 7, 34), 8, 98), 9, 34), 10, 59), 19, 11, 1) in
  let s20 = run_case(p(p(p(p(p(p_log_a(s19, 0), 7, 59), 8, 32), 9, 35), 10, 101), 11, 10), 20, 12, 1) in
  let s21a = p_log_a(p(p(s20, 0, 32), 1, 32), 2) in
  let s21 = run_case(p(p(p(s21a, 9, 59), 10, 32), 11, 32), 21, 12, 1) in
  let s22 = run_case(p(p(p(p(p_pbgp(s21, 0), 12, 10), 13, 123), 14, 10), 15, 125), 22, 16, 1) in
  let s23a = p(p(p(p(p_router(s22, 0), 6, 32), 7, 120), 8, 32), 9, 49) in
  run_case(p(s23a, 10, 59), 23, 11, 1);

fn test_24_31(s:ints) -> ints =
  let s24a = p(p(p(p(p_router(s, 0), 6, 32), 7, 120), 8, 59), 9, 32) in
  let s24 = run_case(p(p(p(p(p_router(s24a, 10), 16, 32), 17, 120), 18, 59), 19, 32), 24, 19, 1) in
  let s25a = p(p(p_rid(s24, 0), 12, 13), 13, 10) in
  let s25 = run_case(p(p(p(p(p_pbgp(s25a, 14), 26, 123), 27, 13), 28, 10), 29, 125), 25, 30, 1) in
  let s26 = run_case(p(p(p_log_a(s25, 0), 7, 59), 8, 10), 26, 9, 1) in
  let s27a = p(p(p(p(p_pbgp(s26, 0), 12, 123), 13, 123), 14, 123), 15, 123) in
  let s27 = run_case(p(p(p(p(s27a, 16, 125), 17, 125), 18, 125), 19, 125), 27, 20, 1) in
  let s28 = run_case(s27, 28, 0, 0) in
  let s29 = run_case(p(p(p(s28, 0, 35), 1, 99), 2, 10), 29, 3, 0) in
  let s30 = run_case(p(p(p(p(p(p(s29, 0, 98), 1, 111), 2, 103), 3, 117), 4, 115), 5, 59), 30, 6, 0) in
  let s31a = p_rid(s30, 0) in
  run_case(p_rid(s31a, 13), 31, 25, 0);

fn test_32_43(s:ints) -> ints =
  let s32 = run_case(p(p(p_id(p_router(s, 0), 6), 9, 32), 10, 49), 32, 11, 0) in
  let s33 = run_case(p_log_a(s32, 0), 33, 7, 0) in
  let s34 = run_case(p(p_pbgp(s33, 0), 12, 123), 34, 13, 0) in
  let s35 = run_case(p(p_pbgp(s34, 0), 12, 125), 35, 13, 0) in
  let s36 = run_case(p(s35, 0, 125), 36, 1, 0) in
  let s37 = run_case(p(p(p_log_a(s36, 0), 7, 59), 8, 9), 37, 9, 0) in
  let s38 = run_case(p(p(p_log_a(s37, 0), 5, 1), 7, 59), 38, 8, 0) in
  let s39 = run_case(p(p(p_log_a(s38, 0), 7, 59), 8, 127), 39, 9, 0) in
  let s40 = run_case(p(p(p_log_a(s39, 0), 7, 59), 8, 13), 40, 9, 0) in
  let s41a = p(p(p_log_a(s40, 0), 7, 59), 8, 13) in
  let s41 = run_case(p(p_log_a(s41a, 9), 16, 59), 41, 17, 0) in
  let s42 = run_case(p(p(p(p(p(p_log(s41, 0), 3, 32), 4, 34), 5, 97), 6, 59), 7, 32), 42, 7, 0) in
  let s43a = p(p(p(p(p(p_pbgp(s42, 0), 12, 123), 13, 123), 14, 123), 15, 123), 16, 123) in
  let s43b = p(p(p(p(s43a, 17, 123), 18, 123), 19, 123), 20, 123) in
  let s43c = p(p(p(p(p(s43b, 21, 125), 22, 125), 23, 125), 24, 125), 25, 125) in
  run_case(p(p(p(p(s43c, 26, 125), 27, 125), 28, 125), 29, 125), 43, 30, 0);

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
  wr(s10, 7943, 1112687665);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_23(s1) in
  let s3 = test_24_31(s2) in
  let s4 = test_32_43(s3) in
  finalize(s4);
