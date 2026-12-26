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
  (len == 4 && h == 3358314) ? 4 :
  (len == 14 && h == 358846301) ? 5 :
  (len == 9 && h == 502623545) ? 6 :
  (len == 9 && h == 168488479) ? 7 :
  (len == 8 && h == 446675698) ? 8 :
  (len == 9 && h == 415663536) ? 9 :
  (len == 10 && h == 280936951) ? 10 :
  (len == 3 && h == 100571) ? 11 : -1;

fn is_block_kw(id:int) -> int =
  (id == 4 || id == 5 || id == 6) ? 1 : 0;

fn scalar_bit(id:int) -> int =
  id == 0 ? 1 : id == 1 ? 2 : 0;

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
  let dup = ((pb == 1 && (sh % 2) == 1) || (pb == 2 && ((sh / 2) % 2) == 1)) ? 1 : 0 in
  let n_sh = (pb > 0 && dup == 0) ? (sh + pb) : sh in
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
  let n_pb = ok == 1 ? scalar_bit(id) : 0 in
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
  let a0 = p(p(p(p(s, o, 104), o+1, 111), o+2, 115), o+3, 116) in
  p(p(p(p(a0, o+4, 110), o+5, 97), o+6, 109), o+7, 101);
fn p_hn_r1(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 104), o+1, 111), o+2, 115), o+3, 116) in
  let a1 = p(p(p(p(a0, o+4, 110), o+5, 97), o+6, 109), o+7, 101) in
  p(p(p(a1, o+8, 32), o+9, 114), o+10, 49);
fn p_pw(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 112), o+1, 97), o+2, 115), o+3, 115) in
  p(p(p(p(a0, o+4, 119), o+5, 111), o+6, 114), o+7, 100);
fn p_ena(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 101), o+1, 110), o+2, 97), o+3, 98) in
  p(p(a0, o+4, 108), o+5, 101);
fn p_log(s:ints, o:int) -> ints = p(p(p(s, o, 108), o+1, 111), o+2, 103);
fn p_mpls(s:ints, o:int) -> ints = p(p(p(p(s, o, 109), o+1, 112), o+2, 108), o+3, 115);
fn p_af(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 97), o+1, 100), o+2, 100), o+3, 114) in
  let a1 = p(p(p(p(a0, o+4, 101), o+5, 115), o+6, 115), o+7, 45) in
  let a2 = p(p(p(p(a1, o+8, 102), o+9, 97), o+10, 109), o+11, 105) in
  p(p(a2, o+12, 108), o+13, 121);
fn p_iface(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 105), o+1, 110), o+2, 116), o+3, 101) in
  let a1 = p(p(p(p(a0, o+4, 114), o+5, 102), o+6, 97), o+7, 99) in
  p(a1, o+8, 101);
fn p_rid(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 114), o+1, 111), o+2, 117), o+3, 116) in
  let a1 = p(p(p(p(a0, o+4, 101), o+5, 114), o+6, 45), o+7, 105) in
  p(a1, o+8, 100);
fn p_nbr(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 110), o+1, 101), o+2, 105), o+3, 103) in
  p(p(p(p(a0, o+4, 104), o+5, 98), o+6, 111), o+7, 114);
fn p_disc(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 100), o+1, 105), o+2, 115), o+3, 99) in
  let a1 = p(p(p(p(a0, o+4, 111), o+5, 118), o+6, 101), o+7, 114) in
  p(a1, o+8, 121);
fn p_ds(s:ints, o:int) -> ints =
  let a0 = p(p(p(p(s, o, 100), o+1, 117), o+2, 97), o+3, 108) in
  let a1 = p(p(p(p(a0, o+4, 45), o+5, 115), o+6, 116), o+7, 97) in
  p(p(a1, o+8, 99), o+9, 107);
fn p_end(s:ints, o:int) -> ints = p(p(p(s, o, 101), o+1, 110), o+2, 100);

fn test_0_15(s:ints) -> ints =
  let s0 = run_case(p_hn_r1(s, 0), 0, 11, 1) in
  let s1 = run_case(p(p(p_pw(s0, 0), 8, 32), 9, 120), 1, 10, 1) in
  let s2 = run_case(p(p(p_ena(s1, 0), 6, 32), 7, 120), 2, 8, 1) in
  let s3 = run_case(p(p(p_log(s2, 0), 3, 32), 4, 120), 3, 5, 1) in
  let s4 = run_case(p(p(p_mpls(s3, 0), 4, 32), 5, 108), 4, 6, 1) in
  let s5 = run_case(p(p(p_af(s4, 0), 14, 32), 15, 105), 5, 16, 1) in
  let s6 = run_case(p(p(p_iface(s5, 0), 9, 32), 10, 101), 6, 11, 1) in
  let s7 = run_case(p(p(p_rid(s6, 0), 9, 32), 10, 49), 7, 11, 1) in
  let s8 = run_case(p(p(p_nbr(s7, 0), 8, 32), 9, 49), 8, 10, 1) in
  let s9 = run_case(p(p(p_disc(s8, 0), 9, 32), 10, 104), 9, 11, 1) in
  let s10 = run_case(p(p(p_ds(s9, 0), 10, 32), 11, 99), 10, 12, 1) in
  let s11 = run_case(p_end(s10, 0), 11, 3, 1) in
  let s12 = run_case(p_hn_r1(p(p(p(s11, 0, 33), 1, 99), 2, 10), 3), 12, 14, 1) in
  let s13 = run_case(p_hn_r1(p(p(p(s12, 0, 35), 1, 99), 2, 10), 3), 13, 14, 1) in
  let s14 = run_case(p(p(p_hn_r1(s13, 0), 11, 13), 12, 10), 14, 13, 1) in
  run_case(p(p(p_hn_r1(s14, 0), 11, 10), 12, 10), 15, 13, 1);

fn test_16_29(s:ints) -> ints =
  let s16a = p(p(p(p_mpls(s, 0), 4, 32), 5, 108), 6, 10) in
  let s16 = run_case(p(p(s16a, 7, 32), 8, 114), 16, 9, 1) in
  let s17a = p(p(p(p_iface(s16, 0), 9, 32), 10, 101), 11, 10) in
  let s17 = run_case(p(p(s17a, 12, 32), 13, 105), 17, 14, 1) in
  let s18a = p(p(p(p_af(s17, 0), 14, 32), 15, 105), 16, 10) in
  let s18 = run_case(p(p(s18a, 17, 32), 18, 100), 18, 19, 1) in
  let s19 = run_case(p(p(p(p_hn_r1(s18, 0), 11, 32), 12, 33), 13, 99), 19, 14, 1) in
  let s20 = run_case(p(p(p(p_hn_r1(s19, 0), 11, 32), 12, 35), 13, 99), 20, 14, 1) in
  let s21a = p(p(p_hn_r1(s20, 0), 11, 10), 12, 33) in
  let s21 = run_case(p(p(s21a, 13, 10), 14, 10), 21, 15, 1) in
  let s22a = p(p(p_hn_r1(s21, 0), 11, 13), 12, 10) in
  let s22 = run_case(p(p(p_end(s22a, 13), 16, 13), 17, 10), 22, 18, 1) in
  let s23 = run_case(p(p(p_log(s22, 0), 3, 10), 4, 10), 23, 5, 1) in
  let s24 = run_case(p_disc(s23, 0), 24, 9, 1) in
  let s25 = run_case(p_ds(s24, 0), 25, 10, 1) in
  let s26 = run_case(p(p(p_rid(s25, 0), 9, 32), 10, 50), 26, 11, 1) in
  let s27 = run_case(p(p(p_nbr(s26, 0), 8, 32), 9, 50), 27, 10, 1) in
  let s28a = p(p(p_hn_r1(s27, 0), 11, 10), 12, 112) in
  let s28 = run_case(p(p(p_pw(s28a, 12), 20, 32), 21, 120), 28, 22, 1) in
  let s29a = p(p(p(p_ena(s28, 0), 6, 32), 7, 120), 8, 10) in
  run_case(p(p(p_pw(s29a, 9), 17, 32), 18, 120), 29, 19, 1);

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
  let s42 = run_case(p_pw(p(p_pw(s41, 0), 8, 10), 9), 42, 17, 0) in
  run_case(p(p(p_rid(p(s42, 0, 32), 1), 10, 32), 11, 49), 43, 12, 0);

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
  wr(s10, 7943, 1279545393);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
