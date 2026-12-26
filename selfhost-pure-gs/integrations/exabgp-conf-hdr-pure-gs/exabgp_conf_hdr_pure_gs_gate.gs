fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn kw_id(len:int, h:int) -> int =
  (len == 8 && h == 446675698) ? 0 :
  (len == 9 && h == 168488479) ? 1 :
  (len == 13 && h == 77448082) ? 2 :
  (len == 8 && h == 290134484) ? 3 :
  (len == 7 && h == 383201405) ? 4 :
  (len == 9 && h == 82157339) ? 5 :
  (len == 11 && h == 422937596) ? 6 :
  (len == 6 && h == 328751972) ? 7 :
  (len == 10 && h == 290071832) ? 8 :
  (len == 7 && h == 227352175) ? 9 :
  (len == 6 && h == 181259886) ? 10 :
  (len == 5 && h == 108704329) ? 11 :
  (len == 5 && h == 98629247) ? 12 :
  (len == 8 && h == 289066106) ? 13 : -1;

fn singleton_bit(id:int) -> int =
  id == 1 ? 1 :
  id == 2 ? 2 :
  id == 3 ? 4 :
  id == 4 ? 8 :
  id == 5 ? 16 :
  id == 6 ? 32 : 0;

fn has_bit(mask:int, b:int) -> int =
  b == 0 ? 0 : (((mask / b) % 2) == 1 ? 1 : 0);

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 4) in
  wr(s1, 8001, code);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8005, 0) in
  wr(s1, 8006, 0);

fn tok_add(s:ints, c:int) -> ints =
  let len = rd(s, 8005) in
  let h = rd(s, 8006) in
  let s1 = wr(s, 8005, len + 1) in
  wr(s1, 8006, h_step(h, c));

fn flush_pending(s:ints) -> ints =
  let pb = rd(s, 8008) in
  let seen = rd(s, 8002) in
  let dup = has_bit(seen, pb) in
  let prev_st = rd(s, 8000) in
  let prev_err = rd(s, 8001) in
  let n_seen = (dup == 0 && pb > 0) ? (seen + pb) : seen in
  let n_st = dup == 1 ? 4 : prev_st in
  let n_err = dup == 1 ? 5 : prev_err in
  let s1 = wr(s, 8002, n_seen) in
  let s2 = wr(s1, 8008, 0) in
  let s3 = wr(s2, 8000, n_st) in
  wr(s3, 8001, n_err);

fn finish_kw(s:ints, next_st:int) -> ints =
  let len = rd(s, 8005) in
  let h = rd(s, 8006) in
  let id = kw_id(len, h) in
  let prev_err = rd(s, 8001) in
  let cnt = rd(s, 8004) in
  let ok = id >= 0 ? 1 : 0 in
  let pb = ok == 1 ? singleton_bit(id) : 0 in
  let n_st = ok == 1 ? next_st : 4 in
  let n_err = ok == 1 ? prev_err : 3 in
  let n_cnt = ok == 1 ? (cnt + 1) : cnt in
  let s1 = wr(s, 8000, n_st) in
  let s2 = wr(s1, 8001, n_err) in
  let s3 = wr(s2, 8004, n_cnt) in
  let s4 = wr(s3, 8008, pb) in
  let s5 = reset_tok(s4) in
  flush_pending(s5);

fn brace_open(s:ints) -> ints =
  let d = rd(s, 8003) in
  let s1 = wr(s, 8003, d + 1) in
  wr(s1, 8000, 0);

fn brace_close(s:ints) -> ints =
  let d = rd(s, 8003) in
  let prev_err = rd(s, 8001) in
  let ok = d > 0 ? 1 : 0 in
  let n_d = ok == 1 ? (d - 1) : d in
  let n_st = ok == 1 ? 0 : 4 in
  let n_err = ok == 1 ? prev_err : 6 in
  let s1 = wr(s, 8003, n_d) in
  let s2 = wr(s1, 8000, n_st) in
  wr(s2, 8001, n_err);

fn step_st0(s:ints, c:int) -> ints =
  let prev_err = rd(s, 8001) in
  let prev_len = rd(s, 8005) in
  let prev_h = rd(s, 8006) in
  let is_ws = (c == 10 || c == 32) ? 1 : 0 in
  let is_cmt = c == 35 ? 1 : 0 in
  let is_op = c == 123 ? 1 : 0 in
  let is_cl = c == 125 ? 1 : 0 in
  let is_a = is_alpha(c) in
  let n_st =
    is_ws == 1 ? 0 :
    is_cmt == 1 ? 3 :
    is_a == 1 ? 1 :
    (is_op == 1 || is_cl == 1) ? 0 : 4 in
  let n_err = (is_ws == 0 && is_cmt == 0 && is_a == 0 && is_op == 0 && is_cl == 0) ? 3 : prev_err in
  let n_len = is_a == 1 ? 1 : prev_len in
  let n_h = is_a == 1 ? h_step(0, c) : prev_h in
  let s1 = wr(s, 8000, n_st) in
  let s2 = wr(s1, 8001, n_err) in
  let s3 = wr(s2, 8005, n_len) in
  let s4 = wr(s3, 8006, n_h) in
  is_op == 1 ? brace_open(s4) : (is_cl == 1 ? brace_close(s4) : s4);

fn step_st1(s:ints, c:int) -> ints =
  is_kw_char(c) == 1 ? tok_add(s, c) :
  c == 32 ? finish_kw(s, 2) :
  c == 10 ? finish_kw(s, 0) :
  c == 59 ? finish_kw(s, 0) :
  c == 123 ? brace_open(finish_kw(s, 0)) :
  c == 125 ? brace_close(finish_kw(s, 0)) :
  fail(s, 3);

fn step_st2(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8000, 0) :
  c == 59 ? wr(s, 8000, 0) :
  c == 35 ? wr(s, 8000, 3) :
  c == 123 ? brace_open(s) :
  c == 125 ? brace_close(s) :
  s;

fn step_st3(s:ints, c:int) -> ints =
  let n_st = c == 10 ? 0 : 3 in
  wr(s, 8000, n_st);

fn step_char(s:ints, i:int, n:int) -> ints =
  let st = rd(s, 8000) in
  let c = rd(s, i) in
  let ctl = is_ctl_or_tab(c) in
  let pcr = rd(s, 8007) in
  let is_cr = c == 13 ? 1 : 0 in
  let bad_cr = (pcr == 1 && c != 10) ? 1 : 0 in
  let n_pcr = is_cr == 1 ? 1 : 0 in
  let s1 = wr(s, 8007, n_pcr) in
  st == 4 ? s1 :
  ctl == 1 ? fail(s1, 1) :
  bad_cr == 1 ? fail(s1, 2) :
  is_cr == 1 ? s1 :
  st == 0 ? step_st0(s1, c) :
  st == 1 ? step_st1(s1, c) :
  st == 2 ? step_st2(s1, c) :
  step_st3(s1, c);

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
  let pcr = rd(s, 8007) in
  let d = rd(s, 8003) in
  let cnt = rd(s, 8004) in
  (st == 4 || pcr == 1 || d != 0 || cnt < 1) ? 0 : 1;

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

fn p_nb(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 110), o+1, 101), o+2, 105), o+3, 103) in
  p(p(p(p(a, o+4, 104), o+5, 98), o+6, 111), o+7, 114);

fn p_rid(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 114), o+1, 111), o+2, 117), o+3, 116), o+4, 101) in
  p(p(p(p(a, o+5, 114), o+6, 45), o+7, 105), o+8, 100);

fn p_la(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 108), o+1, 111), o+2, 99), o+3, 97), o+4, 108) in
  let b = p(p(p(p(a, o+5, 45), o+6, 97), o+7, 100), o+8, 100) in
  p(p(p(p(b, o+9, 114), o+10, 101), o+11, 115), o+12, 115);

fn p_las(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 108), o+1, 111), o+2, 99), o+3, 97) in
  p(p(p(p(a, o+4, 108), o+5, 45), o+6, 97), o+7, 115);

fn p_pas(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 112), o+1, 101), o+2, 101), o+3, 114) in
  p(p(p(a, o+4, 45), o+5, 97), o+6, 115);

fn p_ht(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 104), o+1, 111), o+2, 108), o+3, 100), o+4, 45) in
  p(p(p(p(a, o+5, 116), o+6, 105), o+7, 109), o+8, 101);

fn p_desc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 100), o+1, 101), o+2, 115), o+3, 99), o+4, 114) in
  p(p(p(p(p(p(a, o+5, 105), o+6, 112), o+7, 116), o+8, 105), o+9, 111), o+10, 110);

fn p_fam(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 102), o+1, 97), o+2, 109), o+3, 105), o+4, 108), o+5, 121);

fn p_cap(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 99), o+1, 97), o+2, 112), o+3, 97), o+4, 98) in
  p(p(p(p(p(a, o+5, 105), o+6, 108), o+7, 105), o+8, 116), o+9, 121);

fn p_proc(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(s, o, 112), o+1, 114), o+2, 111), o+3, 99), o+4, 101), o+5, 115), o+6, 115);

fn p_stat(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 115), o+1, 116), o+2, 97), o+3, 116), o+4, 105), o+5, 99);

fn p_rt(s:ints, o:int) -> ints =
  p(p(p(p(p(s, o, 114), o+1, 111), o+2, 117), o+3, 116), o+4, 101);

fn p_grp(s:ints, o:int) -> ints =
  p(p(p(p(p(s, o, 103), o+1, 114), o+2, 111), o+3, 117), o+4, 112);

fn p_tmpl(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 116), o+1, 101), o+2, 109), o+3, 112) in
  p(p(p(p(a, o+4, 108), o+5, 97), o+6, 116), o+7, 101);

fn test_0_15(s:ints) -> ints =
  let s0 = run_case(p(p(p_nb(s, 0), 8, 32), 9, 123), 0, 11, 1) in
  let s0b = run_case(p(p(p(p_nb(s0, 0), 8, 32), 9, 123), 10, 125), 0, 11, 1) in
  let s1 = run_case(p(p(p_rid(s0b, 0), 9, 32), 10, 49), 1, 11, 1) in
  let s2 = run_case(p(p(p_la(s1, 0), 13, 32), 14, 49), 2, 15, 1) in
  let s3 = run_case(p(p(p_las(s2, 0), 8, 32), 9, 49), 3, 10, 1) in
  let s4 = run_case(p(p(p_pas(s3, 0), 7, 32), 8, 49), 4, 9, 1) in
  let s5 = run_case(p(p(p_ht(s4, 0), 9, 32), 10, 49), 5, 11, 1) in
  let s6 = run_case(p(p(p_desc(s5, 0), 11, 32), 12, 97), 6, 13, 1) in
  let s7 = run_case(p(p(p_fam(s6, 0), 6, 123), 7, 125), 7, 8, 1) in
  let s8 = run_case(p(p(p_cap(s7, 0), 10, 123), 11, 125), 8, 12, 1) in
  let s9 = run_case(p(p(p_proc(s8, 0), 7, 123), 8, 125), 9, 9, 1) in
  let s10 = run_case(p(p(p_stat(s9, 0), 6, 123), 7, 125), 10, 8, 1) in
  let s11 = run_case(p(p(p_rt(s10, 0), 5, 32), 6, 49), 11, 7, 1) in
  let s12 = run_case(p(p(p_grp(s11, 0), 5, 123), 6, 125), 12, 7, 1) in
  let s13 = run_case(p(p(p_tmpl(s12, 0), 8, 123), 9, 125), 13, 10, 1) in
  let s14 = run_case(p(p(p_rid(p(p(p(s13, 0, 35), 1, 99), 2, 10), 3), 12, 32), 13, 49), 14, 14, 1) in
  run_case(p(p(p(p_rid(s14, 0), 9, 32), 10, 49), 11, 59), 15, 12, 1);

fn test_16_29(s:ints) -> ints =
  let s16 = run_case(p(p(p(p_rid(s, 0), 9, 32), 10, 49), 11, 10), 16, 12, 1) in
  let s17 = run_case(p(p(p(p(p_rid(s16, 0), 9, 32), 10, 49), 11, 13), 12, 10), 17, 13, 1) in
  let s18a = p(p(p_nb(s17, 0), 8, 32), 9, 123) in
  let s18 = run_case(p(p(p(p_rid(s18a, 10), 19, 32), 20, 49), 21, 125), 18, 22, 1) in
  let s19a = p(p(p_grp(s18, 0), 5, 123), 6, 10) in
  let s19b = p(p(p(p_nb(s19a, 7), 15, 123), 16, 125), 17, 10) in
  let s19 = run_case(p(s19b, 18, 125), 19, 19, 1) in
  let s20a = p(p(p_stat(s19, 0), 6, 123), 7, 10) in
  let s20 = run_case(p(p(p(p_rt(s20a, 8), 13, 32), 14, 49), 15, 125), 20, 16, 1) in
  let s21 = run_case(p(p(p(p(p_rid(s20, 0), 9, 32), 10, 49), 11, 32), 12, 35), 21, 13, 1) in
  let s22a = p(p(p_rid(s21, 0), 9, 32), 10, 49) in
  let s22 = run_case(p(p(p(p_la(p(s22a, 11, 10), 12), 25, 32), 26, 49), 27, 10), 22, 28, 1) in
  let s23a = p(p(p_las(s22, 0), 8, 32), 9, 49) in
  let s23 = run_case(p(p(p_pas(p(s23a, 10, 59), 11), 18, 32), 19, 49), 23, 20, 1) in
  let s24a = p(p(p_ht(s23, 0), 9, 32), 10, 49) in
  let s24 = run_case(p(p(p_desc(p(s24a, 11, 10), 12), 23, 32), 24, 97), 24, 25, 1) in
  let s25 = run_case(p(p(p_nb(p(s24, 0, 32), 1), 9, 123), 10, 125), 25, 11, 1) in
  let s26 = run_case(p(p(p(p_nb(s25, 0), 8, 123), 9, 10), 10, 125), 26, 11, 1) in
  let s27 = run_case(p(p(p_fam(s26, 0), 6, 32), 7, 123), 27, 9, 1) in
  let s27b = run_case(p(p(p(p_fam(s27, 0), 6, 32), 7, 123), 8, 125), 27, 9, 1) in
  let s28 = run_case(p(p(p_tmpl(s27b, 0), 8, 123), 9, 125), 28, 10, 1) in
  run_case(p(p(p(p_rid(s28, 0), 9, 32), 10, 49), 11, 59), 29, 12, 1);

fn test_30_43(s:ints) -> ints =
  let s30 = run_case(s, 30, 0, 0) in
  let s31 = run_case(p(p(p(s30, 0, 35), 1, 99), 2, 10), 31, 3, 0) in
  let s32 = run_case(p(p(p(p(s31, 0, 102), 1, 111), 2, 111), 3, 59), 32, 4, 0) in
  let s33a = p(p(p(p_rid(s32, 0), 9, 32), 10, 49), 11, 10) in
  let s33 = run_case(p(p(p_rid(s33a, 12), 21, 32), 22, 49), 33, 23, 0) in
  let s34a = p(p(p(p_la(s33, 0), 13, 32), 14, 49), 15, 10) in
  let s34 = run_case(p(p(p_la(s34a, 16), 29, 32), 30, 49), 34, 31, 0) in
  let s35a = p(p(p(p_las(s34, 0), 8, 32), 9, 49), 10, 10) in
  let s35 = run_case(p(p(p_las(s35a, 11), 19, 32), 20, 49), 35, 21, 0) in
  let s36a = p(p(p(p_pas(s35, 0), 7, 32), 8, 49), 9, 10) in
  let s36 = run_case(p(p(p_pas(s36a, 10), 17, 32), 18, 49), 36, 19, 0) in
  let s37a = p(p(p(p_ht(s36, 0), 9, 32), 10, 49), 11, 10) in
  let s37 = run_case(p(p(p_ht(s37a, 12), 21, 32), 22, 49), 37, 23, 0) in
  let s38a = p(p(p(p_desc(s37, 0), 11, 32), 12, 97), 13, 10) in
  let s38 = run_case(p(p(p_desc(s38a, 14), 25, 32), 26, 98), 38, 27, 0) in
  let s39 = run_case(p(p_nb(s38, 0), 8, 123), 39, 9, 0) in
  let s40 = run_case(p(p(p_nb(s39, 0), 8, 125), 9, 125), 40, 10, 0) in
  let s41 = run_case(p(p(p(p_rid(s40, 0), 9, 32), 10, 49), 11, 9), 41, 12, 0) in
  let s42 = run_case(p(p(p(p_rid(s41, 0), 9, 32), 10, 49), 11, 1), 42, 12, 0) in
  run_case(p(p(p(p_rid(s42, 0), 9, 32), 10, 49), 11, 13), 43, 12, 0);

fn count_pass_step(s:ints, i:int, p:int) -> ints =
  let ok = rd(s, 7944 + i) in
  let cnt = rd(s, 8020) in
  let lf = rd(s, 8021) in
  let n_cnt = ok == 1 ? (cnt + 1) : cnt in
  let n_lf = (ok == 0 && lf == -1) ? i : lf in
  let s1 = wr(s, 8020, n_cnt) in
  wr(s1, 8021, n_lf);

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
  wr(s10, 7943, 1163411761);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
