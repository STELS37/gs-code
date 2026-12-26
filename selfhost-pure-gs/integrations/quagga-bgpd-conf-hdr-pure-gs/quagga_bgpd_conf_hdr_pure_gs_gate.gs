fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 8 && h == 237067315) ? 0 :
  (len == 8 && h == 143243931) ? 1 :
  (len == 6 && h == 311764355) ? 2 :
  (len == 3 && h == 107332) ? 3 :
  (len == 6 && h == 148608841) ? 4 :
  (len == 3 && h == 97483) ? 5 :
  (len == 8 && h == 446675698) ? 6 :
  (len == 7 && h == 232872494) ? 7 :
  (len == 17 && h == 425676262) ? 8 :
  (len == 9 && h == 166494168) ? 9 :
  (len == 2 && h == 3367) ? 10 :
  (len == 4 && h == 3239399) ? 11 :
  (len == 11 && h == 531815271) ? 12 :
  (len == 4 && h == 3321844) ? 13 : -1;

fn is_block_kw(id:int) -> int =
  (id == 4 || id == 9 || id == 13) ? 1 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 5) in
  wr(s1, 8001, code);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8006, 0) in
  wr(s1, 8007, 0);

fn tok_add(s:ints, c:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let s1 = wr(s, 8006, len + 1) in
  wr(s1, 8007, h_step(h, c));

fn finish_kw(s:ints, next_st:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let id = top_kw_id(len, h) in
  id < 0 ? fail(s, 3) :
  let sh = rd(s, 8002) in
  (id == 0 && sh == 1) ? fail(s, 5) :
  let cnt = rd(s, 8003) in
  let s1 = id == 0 ? wr(s, 8002, 1) : s in
  let s2 = wr(s1, 8003, cnt + 1) in
  let na = id == 0 ? 1 : 0 in
  let s3 = wr(s2, 8004, na) in
  let ib = is_block_kw(id) in
  let prev_ib = rd(s, 8005) in
  let next_ib = ib == 1 ? 1 : prev_ib in
  let s4 = wr(s3, 8005, next_ib) in
  let s5 = wr(s4, 8000, next_st) in
  reset_tok(s5);

fn end_of_line(s:ints) -> ints =
  let na = rd(s, 8004) in
  na == 1 ? fail(s, 6) : wr(s, 8000, 0);

fn step_st0(s:ints, c:int) -> ints =
  c == 10 ? s :
  (c == 33 || c == 35) ? wr(s, 8000, 3) :
  c == 32 ? (rd(s, 8005) == 1 ? wr(s, 8000, 4) : fail(s, 3)) :
  is_alpha(c) == 1 ? tok_add(wr(reset_tok(s), 8000, 1), c) :
  fail(s, 3);

fn step_st1(s:ints, c:int) -> ints =
  is_kw_char(c) == 1 ? tok_add(s, c) :
  c == 32 ? finish_kw(s, 2) :
  c == 10 ? finish_kw(s, 0) :
  fail(s, 3);

fn step_st2(s:ints, c:int) -> ints =
  c == 10 ? end_of_line(s) :
  (c == 33 || c == 35) ? (rd(s, 8004) == 1 ? fail(s, 6) : wr(s, 8000, 3)) :
  c == 32 ? s :
  wr(s, 8004, 0);

fn step_st3(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8000, 0) : s;

fn step_st4(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8000, 0) : s;

fn step_char(s:ints, i:int, n:int) -> ints =
  let st = rd(s, 8000) in
  st == 5 ? s :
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
  step_st4(s1, c);

fn init_parse(s:ints) -> ints =
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8005, 0) in
  let s7 = wr(s6, 8006, 0) in
  let s8 = wr(s7, 8007, 0) in
  wr(s8, 8008, 0);

fn finish_eof(s:ints) -> ints =
  let st = rd(s, 8000) in
  st == 1 ? finish_kw(s, 0) : s;

fn eval_eof(s:ints) -> int =
  let st = rd(s, 8000) in
  let pcr = rd(s, 8008) in
  let na = rd(s, 8004) in
  let cnt = rd(s, 8003) in
  (st == 5 || pcr == 1 || na == 1 || cnt < 1) ? 0 : 1;

fn scan_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s : step_char(s, i, n);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = init_parse(s) in
  let s2 = iterate(scan_step, 128, s1, n) in
  let s3 = finish_eof(s2) in
  let got = eval_eof(s3) in
  let pass = got == exp ? 1 : 0 in
  wr(s3, 7944 + idx, pass);

fn p(s:ints, o:int, c:int) -> ints = wr(s, o, c);

fn p_hn(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 104), o+1, 111), o+2, 115), o+3, 116) in
  p(p(p(p(a, o+4, 110), o+5, 97), o+6, 109), o+7, 101);

fn p_hn_r1(s:ints, o:int) -> ints =
  p(p(p(p_hn(s, o), o+8, 32), o+9, 114), o+10, 49);

fn p_pw(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 112), o+1, 97), o+2, 115), o+3, 115) in
  p(p(p(p(a, o+4, 119), o+5, 111), o+6, 114), o+7, 100);

fn p_en(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 101), o+1, 110), o+2, 97), o+3, 98), o+4, 108), o+5, 101);

fn p_log(s:ints, o:int) -> ints =
  p(p(p(s, o, 108), o+1, 111), o+2, 103);

fn p_rtr(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 114), o+1, 111), o+2, 117), o+3, 116), o+4, 101), o+5, 114);

fn p_bgp(s:ints, o:int) -> ints =
  p(p(p(s, o, 98), o+1, 103), o+2, 112);

fn p_nbr(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 110), o+1, 101), o+2, 105), o+3, 103) in
  p(p(p(p(a, o+4, 104), o+5, 98), o+6, 111), o+7, 114);

fn p_net(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 110), o+1, 101), o+2, 116), o+3, 119) in
  p(p(p(a, o+4, 111), o+5, 114), o+6, 107);

fn p_agg(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 97), o+1, 103), o+2, 103), o+3, 114) in
  let b = p(p(p(p(a, o+4, 101), o+5, 103), o+6, 97), o+7, 116) in
  let c = p(p(p(p(b, o+8, 101), o+9, 45), o+10, 97), o+11, 100) in
  p(p(p(p(p(c, o+12, 100), o+13, 114), o+14, 101), o+15, 115), o+16, 115);

fn p_rmap(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 114), o+1, 111), o+2, 117), o+3, 116), o+4, 101) in
  p(p(p(p(a, o+5, 45), o+6, 109), o+7, 97), o+8, 112);

fn p_ip(s:ints, o:int) -> ints =
  p(p(s, o, 105), o+1, 112);

fn p_ip6(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 105), o+1, 112), o+2, 118), o+3, 54);

fn p_acl(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 97), o+1, 99), o+2, 99), o+3, 101), o+4, 115), o+5, 115) in
  p(p(p(p(p(a, o+6, 45), o+7, 108), o+8, 105), o+9, 115), o+10, 116);

fn p_line(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 108), o+1, 105), o+2, 110), o+3, 101);

fn test_0_15(s:ints) -> ints =
  let s0 = run_case(p_hn_r1(s, 0), 0, 11, 1) in
  let s1 = run_case(p(p(p_pw(s0, 0), 8, 32), 9, 120), 1, 10, 1) in
  let s2 = run_case(p(p(p_en(s1, 0), 6, 32), 7, 120), 2, 8, 1) in
  let s3 = run_case(p(p(p_log(s2, 0), 3, 32), 4, 120), 3, 5, 1) in
  let s4 = run_case(p(p(p_rtr(s3, 0), 6, 32), 7, 98), 4, 8, 1) in
  let s5 = run_case(p(p(p_bgp(s4, 0), 3, 32), 4, 49), 5, 5, 1) in
  let s6 = run_case(p(p(p_nbr(s5, 0), 8, 32), 9, 49), 6, 10, 1) in
  let s7 = run_case(p(p(p_net(s6, 0), 7, 32), 8, 49), 7, 9, 1) in
  let s8 = run_case(p(p(p_agg(s7, 0), 17, 32), 18, 49), 8, 19, 1) in
  let s9 = run_case(p(p(p_rmap(s8, 0), 9, 32), 10, 109), 9, 11, 1) in
  let s10 = run_case(p(p(p_ip(s9, 0), 2, 32), 3, 114), 10, 4, 1) in
  let s11 = run_case(p(p(p_ip6(s10, 0), 4, 32), 5, 114), 11, 6, 1) in
  let s12 = run_case(p(p(p_acl(s11, 0), 11, 32), 12, 49), 12, 13, 1) in
  let s13 = run_case(p(p(p_line(s12, 0), 4, 32), 5, 118), 13, 6, 1) in
  let s14 = run_case(p_hn_r1(p(p(p(s13, 0, 33), 1, 99), 2, 10), 3), 14, 14, 1) in
  run_case(p_hn_r1(p(p(p(s14, 0, 35), 1, 99), 2, 10), 3), 15, 14, 1);

fn test_16_29(s:ints) -> ints =
  let s16 = run_case(p(p(p_hn_r1(s, 0), 11, 13), 12, 10), 16, 13, 1) in
  let s17 = run_case(p(p_hn_r1(s16, 0), 11, 10), 17, 12, 1) in
  let s18a = p(p(p(p_rtr(s17, 0), 6, 32), 7, 98), 8, 10) in
  let s18 = run_case(p(p(s18a, 9, 32), 10, 110), 18, 11, 1) in
  let s19a = p(p(p(p_rmap(s18, 0), 9, 32), 10, 109), 11, 10) in
  let s19 = run_case(p(p(s19a, 12, 32), 13, 115), 19, 14, 1) in
  let s20a = p(p(p(p_line(s19, 0), 4, 32), 5, 118), 6, 10) in
  let s20 = run_case(p(p(s20a, 7, 32), 8, 108), 20, 9, 1) in
  let s21 = run_case(p(p(p(p_hn_r1(s20, 0), 11, 32), 12, 33), 13, 99), 21, 14, 1) in
  let s22 = run_case(p(p(p(p_hn_r1(s21, 0), 11, 32), 12, 35), 13, 99), 22, 14, 1) in
  let s23a = p(p(p_hn_r1(s22, 0), 11, 10), 12, 33) in
  let s23 = run_case(p(p(s23a, 13, 10), 14, 10), 23, 15, 1) in
  let s24a = p(p(p_hn_r1(s23, 0), 11, 13), 12, 10) in
  let s24 = run_case(p(p(p_pw(s24a, 13), 21, 13), 22, 10), 24, 23, 1) in
  let s25 = run_case(p(p(p_log(s24, 0), 3, 10), 4, 10), 25, 5, 1) in
  let s26a = p(p(p(p_rtr(s25, 0), 6, 32), 7, 98), 8, 10) in
  let s26 = run_case(p(p(p(s26a, 9, 32), 10, 110), 11, 10), 26, 12, 1) in
  let s27 = run_case(p_agg(s26, 0), 27, 17, 1) in
  let s28 = run_case(p_ip6(s27, 0), 28, 4, 1) in
  let s29a = p(p(p(p_nbr(s28, 0), 8, 32), 9, 49), 10, 10) in
  run_case(p(p(p_bgp(s29a, 11), 14, 32), 15, 49), 29, 16, 1);

fn test_30_43(s:ints) -> ints =
  let s30 = run_case(s, 30, 0, 0) in
  let s31 = run_case(p(p(p(s30, 0, 33), 1, 99), 2, 10), 31, 3, 0) in
  let s32 = run_case(p(p(p(s31, 0, 35), 1, 99), 2, 10), 32, 3, 0) in
  let s33 = run_case(p(p(p(p(s32, 0, 102), 1, 111), 2, 111), 3, 32), 33, 4, 0) in
  let s34 = run_case(p_hn_r1(p(p_hn_r1(s33, 0), 11, 10), 12), 34, 23, 0) in
  let s35 = run_case(p_hn(s34, 0), 35, 8, 0) in
  let s36 = run_case(p(p_hn(s35, 0), 8, 32), 36, 9, 0) in
  let s37 = run_case(p(p(p_hn(s36, 0), 8, 32), 9, 33), 37, 10, 0) in
  let s38 = run_case(p(p_hn_r1(s37, 0), 11, 9), 38, 12, 0) in
  let s39 = run_case(p(p_hn_r1(s38, 0), 11, 1), 39, 12, 0) in
  let s40 = run_case(p(p_hn_r1(s39, 0), 11, 127), 40, 12, 0) in
  let s41 = run_case(p(p_hn_r1(s40, 0), 11, 13), 41, 12, 0) in
  let s42 = run_case(p_hn_r1(p(p_hn_r1(s41, 0), 11, 13), 12), 42, 23, 0) in
  run_case(p(p(p_ip(p(s42, 0, 32), 1), 3, 32), 4, 114), 43, 5, 0);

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
  wr(s10, 7943, 1363298097);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
