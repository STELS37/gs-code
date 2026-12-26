fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 8 && h == 237067315) ? 0 :
  (len == 3 && h == 107332) ? 1 :
  (len == 3 && h == 97440) ? 2 :
  (len == 4 && h == 3436898) ? 3 :
  (len == 7 && h == 227445161) ? 4 :
  (len == 17 && h == 93933355) ? 5 :
  (len == 16 && h == 356811887) ? 6 :
  (len == 17 && h == 435723074) ? 7 :
  (len == 13 && h == 237803373) ? 8 :
  (len == 9 && h == 145981515) ? 9 :
  (len == 11 && h == 470224813) ? 10 :
  (len == 12 && h == 211635337) ? 11 :
  (len == 8 && h == 367527510) ? 12 :
  (len == 3 && h == 100571) ? 13 : -1;

fn is_block_kw(id:int) -> int =
  (id == 2 || id == 3 || id == 4) ? 1 : 0;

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

fn flush_pending(s:ints) -> ints =
  let pb = rd(s, 8009) in
  let sh = rd(s, 8002) in
  let prev_st = rd(s, 8000) in
  let prev_err = rd(s, 8001) in
  let dup = (pb == 1 && (sh % 2) == 1) ? 1 : 0 in
  let n_sh = (pb == 1 && dup == 0) ? (sh + 1) : sh in
  let n_st = dup == 1 ? 5 : prev_st in
  let n_err = dup == 1 ? 5 : prev_err in
  let s1 = wr(s, 8002, n_sh) in
  let s2 = wr(s1, 8009, 0) in
  let s3 = wr(s2, 8000, n_st) in
  wr(s3, 8001, n_err);

fn finish_kw(s:ints, next_st:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let id = top_kw_id(len, h) in
  let cnt = rd(s, 8003) in
  let prev_na = rd(s, 8004) in
  let prev_ib = rd(s, 8005) in
  let prev_err = rd(s, 8001) in
  let ok = id >= 0 ? 1 : 0 in
  let n_st = ok == 1 ? next_st : 5 in
  let n_err = ok == 1 ? prev_err : 3 in
  let n_cnt = ok == 1 ? (cnt + 1) : cnt in
  let n_na = ok == 1 ? (id == 0 ? 1 : 0) : prev_na in
  let n_ib = (ok == 1 && is_block_kw(id) == 1) ? 1 : prev_ib in
  let n_pb = (ok == 1 && id == 0) ? 1 : 0 in
  let s1 = wr(s, 8000, n_st) in
  let s2 = wr(s1, 8001, n_err) in
  let s3 = wr(s2, 8003, n_cnt) in
  let s4 = wr(s3, 8004, n_na) in
  let s5 = wr(s4, 8005, n_ib) in
  let s6 = wr(s5, 8009, n_pb) in
  let s7 = reset_tok(s6) in
  flush_pending(s7);

fn step_st0(s:ints, c:int) -> ints =
  let prev_ib = rd(s, 8005) in
  let prev_err = rd(s, 8001) in
  let prev_len = rd(s, 8006) in
  let prev_h = rd(s, 8007) in
  let is_nl = c == 10 ? 1 : 0 in
  let is_cmt = (c == 33 || c == 35) ? 1 : 0 in
  let is_sp = c == 32 ? 1 : 0 in
  let is_a = is_alpha(c) in
  let n_st =
    is_nl == 1 ? 0 :
    is_cmt == 1 ? 3 :
    is_sp == 1 ? (prev_ib == 1 ? 4 : 5) :
    is_a == 1 ? 1 : 5 in
  let n_err = (is_sp == 1 && prev_ib == 0) ? 3 : ((is_nl == 0 && is_cmt == 0 && is_sp == 0 && is_a == 0) ? 3 : prev_err) in
  let n_len = is_a == 1 ? 1 : prev_len in
  let n_h = is_a == 1 ? h_step(0, c) : prev_h in
  let s1 = wr(s, 8000, n_st) in
  let s2 = wr(s1, 8001, n_err) in
  let s3 = wr(s2, 8006, n_len) in
  wr(s3, 8007, n_h);

fn step_st1(s:ints, c:int) -> ints =
  is_kw_char(c) == 1 ? tok_add(s, c) :
  c == 32 ? finish_kw(s, 2) :
  c == 10 ? finish_kw(s, 0) :
  fail(s, 3);

fn step_st2(s:ints, c:int) -> ints =
  let na = rd(s, 8004) in
  let prev_err = rd(s, 8001) in
  let is_nl = c == 10 ? 1 : 0 in
  let is_cmt = (c == 33 || c == 35) ? 1 : 0 in
  let is_sp = c == 32 ? 1 : 0 in
  let n_st =
    is_nl == 1 ? (na == 1 ? 5 : 0) :
    is_cmt == 1 ? (na == 1 ? 5 : 3) : 2 in
  let n_err = ((is_nl == 1 || is_cmt == 1) && na == 1) ? 6 : prev_err in
  let n_na = (is_nl == 0 && is_cmt == 0 && is_sp == 0) ? 0 : na in
  let s1 = wr(s, 8000, n_st) in
  let s2 = wr(s1, 8001, n_err) in
  wr(s2, 8004, n_na);

fn step_st34(s:ints, c:int, cur:int) -> ints =
  let n_st = c == 10 ? 0 : cur in
  wr(s, 8000, n_st);

fn step_char(s:ints, i:int, n:int) -> ints =
  let st = rd(s, 8000) in
  let c = rd(s, i) in
  let ctl = is_ctl_or_tab(c) in
  let pcr = rd(s, 8008) in
  let is_cr = c == 13 ? 1 : 0 in
  let bad_cr = (pcr == 1 && c != 10) ? 1 : 0 in
  let n_pcr = is_cr == 1 ? 1 : 0 in
  let s1 = wr(s, 8008, n_pcr) in
  st == 5 ? s1 :
  ctl == 1 ? fail(s1, 1) :
  bad_cr == 1 ? fail(s1, 2) :
  is_cr == 1 ? s1 :
  st == 0 ? step_st0(s1, c) :
  st == 1 ? step_st1(s1, c) :
  st == 2 ? step_st2(s1, c) :
  step_st34(s1, c, st);

fn init_parse(s:ints) -> ints =
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8005, 0) in
  let s7 = wr(s6, 8006, 0) in
  let s8 = wr(s7, 8007, 0) in
  let s9 = wr(s8, 8008, 0) in
  wr(s9, 8009, 0);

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

fn p_log(s:ints, o:int) -> ints =
  p(p(p(s, o, 108), o+1, 111), o+2, 103);

fn p_bfd(s:ints, o:int) -> ints =
  p(p(p(s, o, 98), o+1, 102), o+2, 100);

fn p_peer(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 112), o+1, 101), o+2, 101), o+3, 114);

fn p_prof(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 112), o+1, 114), o+2, 111), o+3, 102) in
  p(p(p(a, o+4, 105), o+5, 108), o+6, 101);

fn p_dm(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 100), o+1, 101), o+2, 116), o+3, 101) in
  let b = p(p(p(p(a, o+4, 99), o+5, 116), o+6, 45), o+7, 109) in
  let c = p(p(p(p(b, o+8, 117), o+9, 108), o+10, 116), o+11, 105) in
  p(p(p(p(p(c, o+12, 112), o+13, 108), o+14, 105), o+15, 101), o+16, 114);

fn p_ri(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 114), o+1, 101), o+2, 99), o+3, 101) in
  let b = p(p(p(p(a, o+4, 105), o+5, 118), o+6, 101), o+7, 45) in
  let c = p(p(p(p(b, o+8, 105), o+9, 110), o+10, 116), o+11, 101) in
  p(p(p(p(c, o+12, 114), o+13, 118), o+14, 97), o+15, 108);

fn p_ti(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 116), o+1, 114), o+2, 97), o+3, 110), o+4, 115) in
  let b = p(p(p(p(a, o+5, 109), o+6, 105), o+7, 116), o+8, 45) in
  let c = p(p(p(p(b, o+9, 105), o+10, 110), o+11, 116), o+12, 101) in
  p(p(p(p(c, o+13, 114), o+14, 118), o+15, 97), o+16, 108);

fn p_ei(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 101), o+1, 99), o+2, 104), o+3, 111) in
  let b = p(p(p(p(a, o+4, 45), o+5, 105), o+6, 110), o+7, 116) in
  p(p(p(p(p(b, o+8, 101), o+9, 114), o+10, 118), o+11, 97), o+12, 108);

fn p_em(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 101), o+1, 99), o+2, 104), o+3, 111) in
  p(p(p(p(p(a, o+4, 45), o+5, 109), o+6, 111), o+7, 100), o+8, 101);

fn p_ttl(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 109), o+1, 105), o+2, 110), o+3, 105) in
  let b = p(p(p(p(a, o+4, 109), o+5, 117), o+6, 109), o+7, 45) in
  p(p(p(b, o+8, 116), o+9, 116), o+10, 108);

fn p_pm(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 112), o+1, 97), o+2, 115), o+3, 115) in
  let b = p(p(p(p(a, o+4, 105), o+5, 118), o+6, 101), o+7, 45) in
  p(p(p(p(b, o+8, 109), o+9, 111), o+10, 100), o+11, 101);

fn p_sd(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 115), o+1, 104), o+2, 117), o+3, 116) in
  p(p(p(p(a, o+4, 100), o+5, 111), o+6, 119), o+7, 110);

fn p_end(s:ints, o:int) -> ints =
  p(p(p(s, o, 101), o+1, 110), o+2, 100);

fn test_0_15(s:ints) -> ints =
  let s0 = run_case(p_hn_r1(s, 0), 0, 11, 1) in
  let s1 = run_case(p(p(p_log(s0, 0), 3, 32), 4, 120), 1, 5, 1) in
  let s2 = run_case(p_bfd(s1, 0), 2, 3, 1) in
  let s3 = run_case(p(p(p_peer(s2, 0), 4, 32), 5, 49), 3, 6, 1) in
  let s4 = run_case(p(p(p_prof(s3, 0), 7, 32), 8, 112), 4, 9, 1) in
  let s5 = run_case(p(p(p_dm(s4, 0), 17, 32), 18, 51), 5, 19, 1) in
  let s6 = run_case(p(p(p_ri(s5, 0), 16, 32), 17, 51), 6, 18, 1) in
  let s7 = run_case(p(p(p_ti(s6, 0), 17, 32), 18, 51), 7, 19, 1) in
  let s8 = run_case(p(p(p_ei(s7, 0), 13, 32), 14, 53), 8, 15, 1) in
  let s9 = run_case(p_em(s8, 0), 9, 9, 1) in
  let s10 = run_case(p(p(p_ttl(s9, 0), 11, 32), 12, 50), 10, 13, 1) in
  let s11 = run_case(p_pm(s10, 0), 11, 12, 1) in
  let s12 = run_case(p_sd(s11, 0), 12, 8, 1) in
  let s13 = run_case(p_end(s12, 0), 13, 3, 1) in
  let s14 = run_case(p_hn_r1(p(p(p(s13, 0, 33), 1, 99), 2, 10), 3), 14, 14, 1) in
  run_case(p_hn_r1(p(p(p(s14, 0, 35), 1, 99), 2, 10), 3), 15, 14, 1);

fn test_16_29(s:ints) -> ints =
  let s16 = run_case(p(p(p_hn_r1(s, 0), 11, 13), 12, 10), 16, 13, 1) in
  let s17 = run_case(p(p_hn_r1(s16, 0), 11, 10), 17, 12, 1) in
  let s18a = p(p(s17, 0, 98), 1, 102) in
  let s18b = p(p(p(s18a, 2, 100), 3, 10), 4, 32) in
  let s18 = run_case(p(s18b, 5, 112), 18, 6, 1) in
  let s19a = p(p(p(p_peer(s18, 0), 4, 32), 5, 49), 6, 10) in
  let s19 = run_case(p(p(s19a, 7, 32), 8, 100), 19, 9, 1) in
  let s20a = p(p(p(p_prof(s19, 0), 7, 32), 8, 112), 9, 10) in
  let s20 = run_case(p(p(s20a, 10, 32), 11, 114), 20, 12, 1) in
  let s21 = run_case(p(p(p(p_hn_r1(s20, 0), 11, 32), 12, 33), 13, 99), 21, 14, 1) in
  let s22 = run_case(p(p(p(p_hn_r1(s21, 0), 11, 32), 12, 35), 13, 99), 22, 14, 1) in
  let s23a = p(p(p_hn_r1(s22, 0), 11, 10), 12, 33) in
  let s23 = run_case(p(p(s23a, 13, 10), 14, 10), 23, 15, 1) in
  let s24a = p(p(p_hn_r1(s23, 0), 11, 13), 12, 10) in
  let s24 = run_case(p(p(p_end(s24a, 13), 16, 13), 17, 10), 24, 18, 1) in
  let s25 = run_case(p(p(p_log(s24, 0), 3, 10), 4, 10), 25, 5, 1) in
  let s26 = run_case(p(p(p_em(s25, 0), 9, 32), 10, 49), 26, 11, 1) in
  let s27 = run_case(p_sd(s26, 0), 27, 8, 1) in
  let s28 = run_case(p(p(p_pm(s27, 0), 12, 32), 13, 49), 28, 14, 1) in
  let s29a = p(p(p(p_dm(s28, 0), 17, 32), 18, 51), 19, 10) in
  run_case(p(p(p_ttl(s29a, 20), 31, 32), 32, 50), 29, 33, 1);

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
  run_case(p(p(p_bfd(p(s42, 0, 32), 1), 4, 32), 5, 49), 43, 6, 0);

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
  wr(s10, 7943, 1111901233);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
