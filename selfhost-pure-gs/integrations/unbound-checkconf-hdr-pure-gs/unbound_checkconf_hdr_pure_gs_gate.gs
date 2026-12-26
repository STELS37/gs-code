fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 9 && h == 259341963 ? 0 :
  len == 11 && h == 332291170 ? 1 :
  len == 4 && h == 3446913 ? 2 :
  len == 9 && h == 502623545 ? 3 :
  len == 6 && h == 282516395 ? 4 :
  len == 6 && h == 282516397 ? 5 :
  len == 6 && h == 282527615 ? 6 :
  len == 6 && h == 282526623 ? 7 :
  len == 8 && h == 271157462 ? 8 :
  len == 9 && h == 111156845 ? 9 :
  len == 6 && h == 249483975 ? 10 :
  len == 7 && h == 342251200 ? 11 :
  -1;

fn is_block_kw(id:int) -> int = 0;

fn scalar_bit(id:int) -> int =
  id == 0 ? 1 : id == 2 ? 2 : 0;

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
  let is_cmt = c == 35 ? 1 : 0 in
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
  let is_cmt = c == 35 ? 1 : 0 in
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

fn test_0_15(s:ints) -> ints =
  let c0_0 = p(p(p(p(s, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c0_1 = p(p(p(p(c0_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let s0 = run_case(p(p(p(p(c0_1, 8, 121), 9, 32), 10, 50), 11, 10), 0, 12, 1) in
  let c1_0 = p(p(p(p(s0, 0, 110), 1, 117), 2, 109), 3, 45) in
  let c1_1 = p(p(p(p(c1_0, 4, 116), 5, 104), 6, 114), 7, 101) in
  let c1_2 = p(p(p(p(c1_1, 8, 97), 9, 100), 10, 115), 11, 32) in
  let s1 = run_case(p(p(c1_2, 12, 52), 13, 10), 1, 14, 1) in
  let c2_0 = p(p(p(p(s1, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c2_1 = p(p(p(p(c2_0, 4, 32), 5, 53), 6, 51), 7, 53) in
  let s2 = run_case(p(p(c2_1, 8, 51), 9, 10), 2, 10, 1) in
  let c3_0 = p(p(p(p(s2, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c3_1 = p(p(p(p(c3_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c3_2 = p(p(p(p(c3_1, 8, 101), 9, 32), 10, 49), 11, 50) in
  let c3_3 = p(p(p(p(c3_2, 12, 55), 13, 46), 14, 48), 15, 46) in
  let s3 = run_case(p(p(p(p(c3_3, 16, 48), 17, 46), 18, 49), 19, 10), 3, 20, 1) in
  let c4_0 = p(p(p(p(s3, 0, 100), 1, 111), 2, 45), 3, 105) in
  let c4_1 = p(p(p(p(c4_0, 4, 112), 5, 52), 6, 32), 7, 121) in
  let s4 = run_case(p(p(p(c4_1, 8, 101), 9, 115), 10, 10), 4, 11, 1) in
  let c5_0 = p(p(p(p(s4, 0, 100), 1, 111), 2, 45), 3, 105) in
  let c5_1 = p(p(p(p(c5_0, 4, 112), 5, 54), 6, 32), 7, 121) in
  let s5 = run_case(p(p(p(c5_1, 8, 101), 9, 115), 10, 10), 5, 11, 1) in
  let c6_0 = p(p(p(p(s5, 0, 100), 1, 111), 2, 45), 3, 117) in
  let c6_1 = p(p(p(p(c6_0, 4, 100), 5, 112), 6, 32), 7, 121) in
  let s6 = run_case(p(p(p(c6_1, 8, 101), 9, 115), 10, 10), 6, 11, 1) in
  let c7_0 = p(p(p(p(s6, 0, 100), 1, 111), 2, 45), 3, 116) in
  let c7_1 = p(p(p(p(c7_0, 4, 99), 5, 112), 6, 32), 7, 121) in
  let s7 = run_case(p(p(p(c7_1, 8, 101), 9, 115), 10, 10), 7, 11, 1) in
  let c8_0 = p(p(p(p(s7, 0, 117), 1, 115), 2, 101), 3, 114) in
  let c8_1 = p(p(p(p(c8_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c8_2 = p(p(p(p(c8_1, 8, 32), 9, 117), 10, 110), 11, 98) in
  let c8_3 = p(p(p(p(c8_2, 12, 111), 13, 117), 14, 110), 15, 100) in
  let s8 = run_case(p(c8_3, 16, 10), 8, 17, 1) in
  let c9_0 = p(p(p(p(s8, 0, 100), 1, 105), 2, 114), 3, 101) in
  let c9_1 = p(p(p(p(c9_0, 4, 99), 5, 116), 6, 111), 7, 114) in
  let c9_2 = p(p(p(p(c9_1, 8, 121), 9, 32), 10, 47), 11, 101) in
  let c9_3 = p(p(p(p(c9_2, 12, 116), 13, 99), 14, 47), 15, 117) in
  let c9_4 = p(p(p(p(c9_3, 16, 110), 17, 98), 18, 111), 19, 117) in
  let s9 = run_case(p(p(p(c9_4, 20, 110), 21, 100), 22, 10), 9, 23, 1) in
  let c10_0 = p(p(p(p(s9, 0, 99), 1, 104), 2, 114), 3, 111) in
  let c10_1 = p(p(p(p(c10_0, 4, 111), 5, 116), 6, 32), 7, 47) in
  let c10_2 = p(p(p(p(c10_1, 8, 118), 9, 97), 10, 114), 11, 47) in
  let c10_3 = p(p(p(p(c10_2, 12, 108), 13, 105), 14, 98), 15, 47) in
  let c10_4 = p(p(p(p(c10_3, 16, 117), 17, 110), 18, 98), 19, 111) in
  let s10 = run_case(p(p(p(p(c10_4, 20, 117), 21, 110), 22, 100), 23, 10), 10, 24, 1) in
  let c11_0 = p(p(p(p(s10, 0, 108), 1, 111), 2, 103), 3, 102) in
  let c11_1 = p(p(p(p(c11_0, 4, 105), 5, 108), 6, 101), 7, 32) in
  let c11_2 = p(p(p(p(c11_1, 8, 47), 9, 118), 10, 97), 11, 114) in
  let c11_3 = p(p(p(p(c11_2, 12, 47), 13, 108), 14, 111), 15, 103) in
  let c11_4 = p(p(p(p(c11_3, 16, 47), 17, 117), 18, 110), 19, 98) in
  let c11_5 = p(p(p(p(c11_4, 20, 111), 21, 117), 22, 110), 23, 100) in
  let c11_6 = p(p(p(p(c11_5, 24, 46), 25, 108), 26, 111), 27, 103) in
  let s11 = run_case(p(c11_6, 28, 10), 11, 29, 1) in
  let c12_0 = p(p(p(p(s11, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c12_1 = p(p(p(p(c12_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c12_2 = p(p(p(p(c12_1, 8, 121), 9, 32), 10, 49), 11, 10) in
  let c12_3 = p(p(p(p(c12_2, 12, 112), 13, 111), 14, 114), 15, 116) in
  let c12_4 = p(p(p(p(c12_3, 16, 32), 17, 53), 18, 51), 19, 10) in
  let c12_5 = p(p(p(p(c12_4, 20, 117), 21, 115), 22, 101), 23, 114) in
  let c12_6 = p(p(p(p(c12_5, 24, 110), 25, 97), 26, 109), 27, 101) in
  let c12_7 = p(p(p(p(c12_6, 28, 32), 29, 117), 30, 110), 31, 98) in
  let c12_8 = p(p(p(p(c12_7, 32, 111), 33, 117), 34, 110), 35, 100) in
  let s12 = run_case(p(c12_8, 36, 10), 12, 37, 1) in
  let c13_0 = p(p(p(p(s12, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c13_1 = p(p(p(p(c13_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c13_2 = p(p(p(p(c13_1, 8, 121), 9, 32), 10, 50), 11, 13) in
  let c13_3 = p(p(p(p(c13_2, 12, 10), 13, 112), 14, 111), 15, 114) in
  let c13_4 = p(p(p(p(c13_3, 16, 116), 17, 32), 18, 53), 19, 51) in
  let s13 = run_case(p(p(p(p(c13_4, 20, 53), 21, 51), 22, 13), 23, 10), 13, 24, 1) in
  let c14_0 = p(p(p(p(s13, 0, 35), 1, 32), 2, 117), 3, 110) in
  let c14_1 = p(p(p(p(c14_0, 4, 98), 5, 111), 6, 117), 7, 110) in
  let c14_2 = p(p(p(p(c14_1, 8, 100), 9, 32), 10, 99), 11, 111) in
  let c14_3 = p(p(p(p(c14_2, 12, 110), 13, 102), 14, 105), 15, 103) in
  let c14_4 = p(p(p(p(c14_3, 16, 10), 17, 118), 18, 101), 19, 114) in
  let c14_5 = p(p(p(p(c14_4, 20, 98), 21, 111), 22, 115), 23, 105) in
  let c14_6 = p(p(p(p(c14_5, 24, 116), 25, 121), 26, 32), 27, 49) in
  let c14_7 = p(p(p(p(c14_6, 28, 10), 29, 35), 30, 32), 31, 101) in
  let s14 = run_case(p(p(p(c14_7, 32, 110), 33, 100), 34, 10), 14, 35, 1) in
  let c15_0 = p(p(p(p(s14, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c15_1 = p(p(p(p(c15_0, 4, 32), 5, 53), 6, 51), 7, 32) in
  let c15_2 = p(p(p(p(c15_1, 8, 35), 9, 32), 10, 100), 11, 110) in
  let c15_3 = p(p(p(p(c15_2, 12, 115), 13, 32), 14, 112), 15, 111) in
  let s15 = run_case(p(p(p(c15_3, 16, 114), 17, 116), 18, 10), 15, 19, 1) in
  s15;

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 100), 1, 111), 2, 45), 3, 105) in
  let c16_1 = p(p(p(p(c16_0, 4, 112), 5, 52), 6, 32), 7, 121) in
  let c16_2 = p(p(p(p(c16_1, 8, 101), 9, 115), 10, 10), 11, 100) in
  let c16_3 = p(p(p(p(c16_2, 12, 111), 13, 45), 14, 105), 15, 112) in
  let c16_4 = p(p(p(p(c16_3, 16, 54), 17, 32), 18, 110), 19, 111) in
  let c16_5 = p(p(p(p(c16_4, 20, 10), 21, 100), 22, 111), 23, 45) in
  let c16_6 = p(p(p(p(c16_5, 24, 117), 25, 100), 26, 112), 27, 32) in
  let c16_7 = p(p(p(p(c16_6, 28, 121), 29, 101), 30, 115), 31, 10) in
  let c16_8 = p(p(p(p(c16_7, 32, 100), 33, 111), 34, 45), 35, 116) in
  let c16_9 = p(p(p(p(c16_8, 36, 99), 37, 112), 38, 32), 39, 110) in
  let s0 = run_case(p(p(c16_9, 40, 111), 41, 10), 16, 42, 1) in
  let c17_0 = p(p(p(p(s0, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c17_1 = p(p(p(p(c17_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let s1 = run_case(p(p(p(c17_1, 8, 121), 9, 32), 10, 51), 17, 11, 1) in
  let s2 = run_case(s1, 18, 0, 0) in
  let c19_0 = p(p(p(p(s2, 0, 32), 1, 32), 2, 32), 3, 10) in
  let s3 = run_case(p(p(c19_0, 4, 9), 5, 10), 19, 6, 0) in
  let c20_0 = p(p(p(p(s3, 0, 35), 1, 32), 2, 111), 3, 110) in
  let c20_1 = p(p(p(p(c20_0, 4, 108), 5, 121), 6, 32), 7, 97) in
  let c20_2 = p(p(p(p(c20_1, 8, 32), 9, 99), 10, 111), 11, 109) in
  let c20_3 = p(p(p(p(c20_2, 12, 109), 13, 101), 14, 110), 15, 116) in
  let c20_4 = p(p(p(p(c20_3, 16, 10), 17, 35), 18, 32), 19, 97) in
  let c20_5 = p(p(p(p(c20_4, 20, 110), 21, 111), 22, 116), 23, 104) in
  let s4 = run_case(p(p(p(c20_5, 24, 101), 25, 114), 26, 10), 20, 27, 0) in
  let c21_0 = p(p(p(p(s4, 0, 59), 1, 32), 2, 98), 3, 97) in
  let c21_1 = p(p(p(p(c21_0, 4, 100), 5, 32), 6, 99), 7, 111) in
  let c21_2 = p(p(p(p(c21_1, 8, 109), 9, 109), 10, 101), 11, 110) in
  let c21_3 = p(p(p(p(c21_2, 12, 116), 13, 10), 14, 118), 15, 101) in
  let c21_4 = p(p(p(p(c21_3, 16, 114), 17, 98), 18, 111), 19, 115) in
  let c21_5 = p(p(p(p(c21_4, 20, 105), 21, 116), 22, 121), 23, 32) in
  let s5 = run_case(p(p(c21_5, 24, 49), 25, 10), 21, 26, 0) in
  let c22_0 = p(p(p(p(s5, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c22_1 = p(p(p(p(c22_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c22_2 = p(p(p(p(c22_1, 8, 121), 9, 32), 10, 49), 11, 10) in
  let c22_3 = p(p(p(p(c22_2, 12, 59), 13, 32), 14, 98), 15, 97) in
  let s6 = run_case(p(p(c22_3, 16, 100), 17, 10), 22, 18, 0) in
  let s7 = run_case(p(p(s6, 0, 59), 1, 10), 23, 2, 0) in
  let c24_0 = p(p(p(p(s7, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c24_1 = p(p(p(p(c24_0, 4, 111), 5, 119), 6, 110), 7, 45) in
  let c24_2 = p(p(p(p(c24_1, 8, 107), 9, 101), 10, 121), 11, 32) in
  let s8 = run_case(p(p(c24_2, 12, 49), 13, 10), 24, 14, 0) in
  let c25_0 = p(p(p(p(s8, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c25_1 = p(p(p(p(c25_0, 4, 101), 5, 114), 6, 45), 7, 99) in
  let c25_2 = p(p(p(p(c25_1, 8, 111), 9, 117), 10, 110), 11, 116) in
  let s9 = run_case(p(p(p(c25_2, 12, 32), 13, 50), 14, 10), 25, 15, 0) in
  let c26_0 = p(p(p(p(s9, 0, 112), 1, 105), 2, 100), 3, 102) in
  let c26_1 = p(p(p(p(c26_0, 4, 105), 5, 108), 6, 101), 7, 32) in
  let c26_2 = p(p(p(p(c26_1, 8, 47), 9, 114), 10, 117), 11, 110) in
  let c26_3 = p(p(p(p(c26_2, 12, 47), 13, 117), 14, 110), 15, 98) in
  let c26_4 = p(p(p(p(c26_3, 16, 111), 17, 117), 18, 110), 19, 100) in
  let c26_5 = p(p(p(p(c26_4, 20, 46), 21, 112), 22, 105), 23, 100) in
  let s10 = run_case(p(c26_5, 24, 10), 26, 25, 0) in
  let c27_0 = p(p(p(p(s10, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c27_1 = p(p(p(p(c27_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c27_2 = p(p(p(p(c27_1, 8, 121), 9, 32), 10, 49), 11, 10) in
  let c27_3 = p(p(p(p(c27_2, 12, 118), 13, 101), 14, 114), 15, 98) in
  let c27_4 = p(p(p(p(c27_3, 16, 111), 17, 115), 18, 105), 19, 116) in
  let s11 = run_case(p(p(p(p(c27_4, 20, 121), 21, 32), 22, 50), 23, 10), 27, 24, 0) in
  let c28_0 = p(p(p(p(s11, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c28_1 = p(p(p(p(c28_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c28_2 = p(p(p(p(c28_1, 8, 112), 9, 111), 10, 114), 11, 116) in
  let c28_3 = p(p(p(p(c28_2, 12, 32), 13, 53), 14, 51), 15, 53) in
  let s12 = run_case(p(p(c28_3, 16, 51), 17, 10), 28, 18, 0) in
  let c29_0 = p(p(p(p(s12, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c29_1 = p(p(p(p(c29_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c29_2 = p(p(p(p(c29_1, 8, 121), 9, 32), 10, 48), 11, 10) in
  let c29_3 = p(p(p(p(c29_2, 12, 112), 13, 111), 14, 114), 15, 116) in
  let c29_4 = p(p(p(p(c29_3, 16, 32), 17, 53), 18, 51), 19, 10) in
  let c29_5 = p(p(p(p(c29_4, 20, 118), 21, 101), 22, 114), 23, 98) in
  let c29_6 = p(p(p(p(c29_5, 24, 111), 25, 115), 26, 105), 27, 116) in
  let s13 = run_case(p(p(p(p(c29_6, 28, 121), 29, 32), 30, 50), 31, 10), 29, 32, 0) in
  s13;

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c30_1 = p(p(p(p(c30_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let s0 = run_case(p(p(p(c30_1, 8, 121), 9, 32), 10, 10), 30, 11, 0) in
  let c31_0 = p(p(p(p(s0, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c31_1 = p(p(p(p(c31_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c31_2 = p(p(p(p(c31_1, 8, 121), 9, 32), 10, 35), 11, 32) in
  let s1 = run_case(p(p(p(p(c31_2, 12, 99), 13, 109), 14, 116), 15, 10), 31, 16, 0) in
  let c32_0 = p(p(p(p(s1, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c32_1 = p(p(p(p(c32_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c32_2 = p(p(p(p(c32_1, 8, 121), 9, 32), 10, 49), 11, 13) in
  let c32_3 = p(p(p(p(c32_2, 12, 112), 13, 111), 14, 114), 15, 116) in
  let s2 = run_case(p(p(p(p(c32_3, 16, 32), 17, 53), 18, 51), 19, 10), 32, 20, 0) in
  let c33_0 = p(p(p(p(s2, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c33_1 = p(p(p(p(c33_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c33_2 = p(p(p(p(c33_1, 8, 121), 9, 32), 10, 49), 11, 1) in
  let s3 = run_case(p(c33_2, 12, 10), 33, 13, 0) in
  let c34_0 = p(p(p(p(s3, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c34_1 = p(p(p(p(c34_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c34_2 = p(p(p(p(c34_1, 8, 121), 9, 32), 10, 49), 11, 7) in
  let s4 = run_case(p(c34_2, 12, 10), 34, 13, 0) in
  let c35_0 = p(p(p(p(s4, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c35_1 = p(p(p(p(c35_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c35_2 = p(p(p(p(c35_1, 8, 101), 9, 32), 10, 48), 11, 46) in
  let c35_3 = p(p(p(p(c35_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let c35_4 = p(p(p(p(c35_3, 16, 48), 17, 13), 18, 10), 19, 112) in
  let c35_5 = p(p(p(p(c35_4, 20, 111), 21, 114), 22, 116), 23, 32) in
  let s5 = run_case(p(p(p(p(c35_5, 24, 53), 25, 51), 26, 13), 27, 10), 35, 28, 1) in
  let c36_0 = p(p(p(p(s5, 0, 100), 1, 105), 2, 114), 3, 101) in
  let c36_1 = p(p(p(p(c36_0, 4, 99), 5, 116), 6, 111), 7, 114) in
  let c36_2 = p(p(p(p(c36_1, 8, 121), 9, 32), 10, 47), 11, 101) in
  let c36_3 = p(p(p(p(c36_2, 12, 116), 13, 99), 14, 47), 15, 117) in
  let c36_4 = p(p(p(p(c36_3, 16, 110), 17, 98), 18, 111), 19, 117) in
  let c36_5 = p(p(p(p(c36_4, 20, 110), 21, 100), 22, 10), 23, 99) in
  let c36_6 = p(p(p(p(c36_5, 24, 104), 25, 114), 26, 111), 27, 111) in
  let c36_7 = p(p(p(p(c36_6, 28, 116), 29, 32), 30, 47), 31, 101) in
  let c36_8 = p(p(p(p(c36_7, 32, 116), 33, 99), 34, 47), 35, 117) in
  let c36_9 = p(p(p(p(c36_8, 36, 110), 37, 98), 38, 111), 39, 117) in
  let s6 = run_case(p(p(p(c36_9, 40, 110), 41, 100), 42, 10), 36, 43, 1) in
  let c37_0 = p(p(p(p(s6, 0, 108), 1, 111), 2, 103), 3, 102) in
  let c37_1 = p(p(p(p(c37_0, 4, 105), 5, 108), 6, 101), 7, 32) in
  let c37_2 = p(p(p(p(c37_1, 8, 47), 9, 118), 10, 97), 11, 114) in
  let c37_3 = p(p(p(p(c37_2, 12, 47), 13, 108), 14, 111), 15, 103) in
  let c37_4 = p(p(p(p(c37_3, 16, 47), 17, 117), 18, 110), 19, 98) in
  let c37_5 = p(p(p(p(c37_4, 20, 111), 21, 117), 22, 110), 23, 100) in
  let c37_6 = p(p(p(p(c37_5, 24, 46), 25, 108), 26, 111), 27, 103) in
  let c37_7 = p(p(p(p(c37_6, 28, 13), 29, 10), 30, 118), 31, 101) in
  let c37_8 = p(p(p(p(c37_7, 32, 114), 33, 98), 34, 111), 35, 115) in
  let c37_9 = p(p(p(p(c37_8, 36, 105), 37, 116), 38, 121), 39, 32) in
  let s7 = run_case(p(p(p(c37_9, 40, 50), 41, 13), 42, 10), 37, 43, 1) in
  let c38_0 = p(p(p(p(s7, 0, 10), 1, 10), 2, 112), 3, 111) in
  let c38_1 = p(p(p(p(c38_0, 4, 114), 5, 116), 6, 32), 7, 53) in
  let s8 = run_case(p(p(p(c38_1, 8, 51), 9, 10), 10, 10), 38, 11, 1) in
  let c39_0 = p(p(p(p(s8, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c39_1 = p(p(p(p(c39_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let s9 = run_case(p(p(p(c39_1, 8, 32), 9, 49), 10, 10), 39, 11, 0) in
  let c40_0 = p(p(p(p(s9, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c40_1 = p(p(p(p(c40_0, 4, 111), 5, 115), 6, 105), 7, 116) in
  let c40_2 = p(p(p(p(c40_1, 8, 121), 9, 120), 10, 32), 11, 49) in
  let s10 = run_case(p(c40_2, 12, 10), 40, 13, 0) in
  let c41_0 = p(p(p(p(s10, 0, 110), 1, 117), 2, 109), 3, 45) in
  let c41_1 = p(p(p(p(c41_0, 4, 116), 5, 104), 6, 114), 7, 101) in
  let c41_2 = p(p(p(p(c41_1, 8, 97), 9, 100), 10, 115), 11, 32) in
  let c41_3 = p(p(p(p(c41_2, 12, 50), 13, 32), 14, 35), 15, 32) in
  let c41_4 = p(p(p(p(c41_3, 16, 119), 17, 111), 18, 114), 19, 107) in
  let s11 = run_case(p(p(p(p(c41_4, 20, 101), 21, 114), 22, 115), 23, 10), 41, 24, 1) in
  let c42_0 = p(p(p(p(s11, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c42_1 = p(p(p(p(c42_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c42_2 = p(p(p(p(c42_1, 8, 35), 9, 32), 10, 109), 11, 105) in
  let c42_3 = p(p(p(p(c42_2, 12, 100), 13, 10), 14, 112), 15, 111) in
  let c42_4 = p(p(p(p(c42_3, 16, 114), 17, 116), 18, 32), 19, 56) in
  let s12 = run_case(p(p(p(c42_4, 20, 53), 21, 51), 22, 10), 42, 23, 0) in
  let c43_0 = p(p(p(p(s12, 0, 100), 1, 111), 2, 45), 3, 105) in
  let c43_1 = p(p(p(p(c43_0, 4, 112), 5, 52), 6, 32), 7, 121) in
  let c43_2 = p(p(p(p(c43_1, 8, 101), 9, 115), 10, 10), 11, 105) in
  let c43_3 = p(p(p(p(c43_2, 12, 110), 13, 116), 14, 101), 15, 114) in
  let c43_4 = p(p(p(p(c43_3, 16, 102), 17, 97), 18, 99), 19, 101) in
  let c43_5 = p(p(p(p(c43_4, 20, 32), 21, 49), 22, 50), 23, 55) in
  let c43_6 = p(p(p(p(c43_5, 24, 46), 25, 48), 26, 46), 27, 48) in
  let c43_7 = p(p(p(p(c43_6, 28, 46), 29, 49), 30, 10), 31, 112) in
  let c43_8 = p(p(p(p(c43_7, 32, 111), 33, 114), 34, 116), 35, 32) in
  let c43_9 = p(p(p(p(c43_8, 36, 53), 37, 51), 38, 10), 39, 117) in
  let c43_10 = p(p(p(p(c43_9, 40, 115), 41, 101), 42, 114), 43, 110) in
  let c43_11 = p(p(p(p(c43_10, 44, 97), 45, 109), 46, 101), 47, 32) in
  let c43_12 = p(p(p(p(c43_11, 48, 117), 49, 110), 50, 98), 51, 111) in
  let c43_13 = p(p(p(p(c43_12, 52, 117), 53, 110), 54, 100), 55, 10) in
  let c43_14 = p(p(p(p(c43_13, 56, 99), 57, 104), 58, 114), 59, 111) in
  let c43_15 = p(p(p(p(c43_14, 60, 111), 61, 116), 62, 32), 63, 47) in
  let c43_16 = p(p(p(p(c43_15, 64, 118), 65, 97), 66, 114), 67, 47) in
  let c43_17 = p(p(p(p(c43_16, 68, 108), 69, 105), 70, 98), 71, 47) in
  let c43_18 = p(p(p(p(c43_17, 72, 117), 73, 110), 74, 98), 75, 111) in
  let s13 = run_case(p(p(p(p(c43_18, 76, 117), 77, 110), 78, 100), 79, 10), 43, 80, 1) in
  s13;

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
  wr(s10, 7943, 1430473521);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
