fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 8 && h == 237067315) ? 0 :
  (len == 8 && h == 143243931) ? 1 :
  (len == 3 && h == 107332) ? 2 :
  (len == 10 && h == 318832913) ? 3 :
  (len == 9 && h == 394937809) ? 4 :
  (len == 8 && h == 13233439) ? 5 :
  (len == 9 && h == 502623545) ? 6 :
  (len == 10 && h == 70283161) ? 7 :
  (len == 4 && h == 3207033) ? 8 :
  (len == 4 && h == 3207035) ? 9 :
  (len == 2 && h == 3521) ? 10 :
  (len == 3 && h == 100571) ? 11 : -1;

fn is_block_kw(id:int) -> int =
  (id == 6 || id == 7) ? 1 : 0;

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

fn test_0_15(s:ints) -> ints =
  let c0_0 = p(p(p(p(s, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c0_1 = p(p(p(p(c0_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let s0 = run_case(p(p(p(p(c0_1, 8, 32), 9, 111), 10, 108), 11, 49), 0, 12, 1) in
  let c1_0 = p(p(p(p(s0, 0, 112), 1, 97), 2, 115), 3, 115) in
  let c1_1 = p(p(p(p(c1_0, 4, 119), 5, 111), 6, 114), 7, 100) in
  let s1 = run_case(p(p(p(p(c1_1, 8, 32), 9, 115), 10, 101), 11, 99), 1, 12, 1) in
  let c2_0 = p(p(p(p(s1, 0, 108), 1, 111), 2, 103), 3, 32) in
  let c2_1 = p(p(p(p(c2_0, 4, 115), 5, 121), 6, 115), 7, 108) in
  let s2 = run_case(p(p(c2_1, 8, 111), 9, 103), 2, 10, 1) in
  let c3_0 = p(p(p(p(s2, 0, 100), 1, 101), 2, 98), 3, 117) in
  let c3_1 = p(p(p(p(c3_0, 4, 103), 5, 108), 6, 101), 7, 118) in
  let s3 = run_case(p(p(p(p(c3_1, 8, 101), 9, 108), 10, 32), 11, 50), 3, 12, 1) in
  let c4_0 = p(p(p(p(s3, 0, 105), 1, 112), 2, 118), 3, 101) in
  let c4_1 = p(p(p(p(c4_0, 4, 114), 5, 115), 6, 105), 7, 111) in
  let s4 = run_case(p(p(p(c4_1, 8, 110), 9, 32), 10, 52), 4, 11, 1) in
  let c5_0 = p(p(p(p(s4, 0, 112), 1, 111), 2, 108), 3, 108) in
  let c5_1 = p(p(p(p(c5_0, 4, 114), 5, 97), 6, 116), 7, 101) in
  let s5 = run_case(p(p(p(p(c5_1, 8, 32), 9, 48), 10, 46), 11, 49), 5, 12, 1) in
  let c6_0 = p(p(p(p(s5, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c6_1 = p(p(p(p(c6_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c6_2 = p(p(p(p(c6_1, 8, 101), 9, 32), 10, 101), 11, 116) in
  let s6 = run_case(p(p(c6_2, 12, 104), 13, 48), 6, 14, 1) in
  let c7_0 = p(p(p(p(s6, 0, 108), 1, 111), 2, 97), 3, 100) in
  let c7_1 = p(p(p(p(c7_0, 4, 112), 5, 108), 6, 117), 7, 103) in
  let c7_2 = p(p(p(p(c7_1, 8, 105), 9, 110), 10, 32), 11, 112) in
  let s7 = run_case(p(c7_2, 12, 49), 7, 13, 1) in
  let c8_0 = p(p(p(p(s7, 0, 104), 1, 110), 2, 97), 3, 52) in
  let s8 = run_case(p(p(p(p(c8_0, 4, 32), 5, 48), 6, 32), 7, 48), 8, 8, 1) in
  let c9_0 = p(p(p(p(s8, 0, 104), 1, 110), 2, 97), 3, 54) in
  let c9_1 = p(p(p(p(c9_0, 4, 32), 5, 58), 6, 58), 7, 32) in
  let s9 = run_case(p(c9_1, 8, 48), 9, 9, 1) in
  let c10_0 = p(p(p(p(s9, 0, 110), 1, 111), 2, 32), 3, 100) in
  let c10_1 = p(p(p(p(c10_0, 4, 101), 5, 98), 6, 117), 7, 103) in
  let c10_2 = p(p(p(p(c10_1, 8, 108), 9, 101), 10, 118), 11, 101) in
  let s10 = run_case(p(c10_2, 12, 108), 10, 13, 1) in
  let s11 = run_case(p(p(p(s10, 0, 101), 1, 110), 2, 100), 11, 3, 1) in
  let c12_0 = p(p(p(p(s11, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c12_1 = p(p(p(p(c12_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c12_2 = p(p(p(p(c12_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let s12 = run_case(p(p(p(p(c12_2, 12, 10), 13, 101), 14, 110), 15, 100), 12, 16, 1) in
  let c13_0 = p(p(p(p(s12, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c13_1 = p(p(p(p(c13_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c13_2 = p(p(p(p(c13_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let c13_3 = p(p(p(p(c13_2, 12, 13), 13, 10), 14, 101), 15, 110) in
  let s13 = run_case(p(p(p(c13_3, 16, 100), 17, 13), 18, 10), 13, 19, 1) in
  let c14_0 = p(p(p(p(s13, 0, 33), 1, 32), 2, 99), 3, 109) in
  let c14_1 = p(p(p(p(c14_0, 4, 116), 5, 10), 6, 104), 7, 111) in
  let c14_2 = p(p(p(p(c14_1, 8, 115), 9, 116), 10, 110), 11, 97) in
  let c14_3 = p(p(p(p(c14_2, 12, 109), 13, 101), 14, 32), 15, 111) in
  let c14_4 = p(p(p(p(c14_3, 16, 108), 17, 49), 18, 10), 19, 101) in
  let s14 = run_case(p(p(c14_4, 20, 110), 21, 100), 14, 22, 1) in
  let c15_0 = p(p(p(p(s14, 0, 35), 1, 32), 2, 99), 3, 109) in
  let c15_1 = p(p(p(p(c15_0, 4, 116), 5, 10), 6, 112), 7, 97) in
  let c15_2 = p(p(p(p(c15_1, 8, 115), 9, 115), 10, 119), 11, 111) in
  let c15_3 = p(p(p(p(c15_2, 12, 114), 13, 100), 14, 32), 15, 112) in
  let c15_4 = p(p(p(p(c15_3, 16, 49), 17, 10), 18, 101), 19, 110) in
  run_case(p(c15_4, 20, 100), 15, 21, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 10), 1, 10), 2, 104), 3, 111) in
  let c16_1 = p(p(p(p(c16_0, 4, 115), 5, 116), 6, 110), 7, 97) in
  let c16_2 = p(p(p(p(c16_1, 8, 109), 9, 101), 10, 32), 11, 111) in
  let s16 = run_case(p(p(p(c16_2, 12, 108), 13, 49), 14, 10), 16, 15, 1) in
  let c17_0 = p(p(p(p(s16, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c17_1 = p(p(p(p(c17_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c17_2 = p(p(p(p(c17_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let c17_3 = p(p(p(p(c17_2, 12, 32), 13, 35), 14, 32), 15, 99) in
  let s17 = run_case(p(p(p(p(c17_3, 16, 10), 17, 101), 18, 110), 19, 100), 17, 20, 1) in
  let c18_0 = p(p(p(p(s17, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c18_1 = p(p(p(p(c18_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c18_2 = p(p(p(p(c18_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let c18_3 = p(p(p(p(c18_2, 12, 32), 13, 33), 14, 32), 15, 99) in
  let s18 = run_case(p(p(p(p(c18_3, 16, 10), 17, 101), 18, 110), 19, 100), 18, 20, 1) in
  let c19_0 = p(p(p(p(s18, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c19_1 = p(p(p(p(c19_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c19_2 = p(p(p(p(c19_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let c19_3 = p(p(p(p(c19_2, 12, 10), 13, 112), 14, 97), 15, 115) in
  let c19_4 = p(p(p(p(c19_3, 16, 115), 17, 119), 18, 111), 19, 114) in
  let c19_5 = p(p(p(p(c19_4, 20, 100), 21, 32), 22, 112), 23, 49) in
  let s19 = run_case(p(p(p(p(c19_5, 24, 10), 25, 101), 26, 110), 27, 100), 19, 28, 1) in
  let c20_0 = p(p(p(p(s19, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c20_1 = p(p(p(p(c20_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c20_2 = p(p(p(p(c20_1, 8, 101), 9, 32), 10, 101), 11, 116) in
  let c20_3 = p(p(p(p(c20_2, 12, 104), 13, 48), 14, 10), 15, 32) in
  let c20_4 = p(p(p(p(c20_3, 16, 109), 17, 111), 18, 100), 19, 101) in
  let c20_5 = p(p(p(p(c20_4, 20, 32), 21, 109), 22, 101), 23, 115) in
  let c20_6 = p(p(p(p(c20_5, 24, 104), 25, 10), 26, 101), 27, 110) in
  let s20 = run_case(p(c20_6, 28, 100), 20, 29, 1) in
  let c21_0 = p(p(p(p(s20, 0, 108), 1, 111), 2, 97), 3, 100) in
  let c21_1 = p(p(p(p(c21_0, 4, 112), 5, 108), 6, 117), 7, 103) in
  let c21_2 = p(p(p(p(c21_1, 8, 105), 9, 110), 10, 32), 11, 112) in
  let c21_3 = p(p(p(p(c21_2, 12, 49), 13, 10), 14, 32), 15, 32) in
  let c21_4 = p(p(p(p(c21_3, 16, 112), 17, 111), 18, 114), 19, 116) in
  let c21_5 = p(p(p(p(c21_4, 20, 32), 21, 50), 22, 48), 23, 48) in
  let c21_6 = p(p(p(p(c21_5, 24, 54), 25, 10), 26, 101), 27, 110) in
  let s21 = run_case(p(c21_6, 28, 100), 21, 29, 1) in
  let c22_0 = p(p(p(p(s21, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c22_1 = p(p(p(p(c22_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c22_2 = p(p(p(p(c22_1, 8, 101), 9, 32), 10, 101), 11, 116) in
  let c22_3 = p(p(p(p(c22_2, 12, 104), 13, 48), 14, 10), 15, 32) in
  let c22_4 = p(p(p(p(c22_3, 16, 105), 17, 112), 18, 52), 19, 10) in
  let s22 = run_case(p(p(p(c22_4, 20, 101), 21, 110), 22, 100), 22, 23, 1) in
  let c23_0 = p(p(p(p(s22, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c23_1 = p(p(p(p(c23_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c23_2 = p(p(p(p(c23_1, 8, 101), 9, 32), 10, 101), 11, 116) in
  let c23_3 = p(p(p(p(c23_2, 12, 104), 13, 48), 14, 13), 15, 10) in
  let c23_4 = p(p(p(p(c23_3, 16, 32), 17, 109), 18, 111), 19, 100) in
  let c23_5 = p(p(p(p(c23_4, 20, 101), 21, 13), 22, 10), 23, 101) in
  let s23 = run_case(p(p(p(p(c23_5, 24, 110), 25, 100), 26, 13), 27, 10), 23, 28, 1) in
  let c24_0 = p(p(p(p(s23, 0, 108), 1, 111), 2, 103), 3, 32) in
  let c24_1 = p(p(p(p(c24_0, 4, 115), 5, 121), 6, 115), 7, 108) in
  let c24_2 = p(p(p(p(c24_1, 8, 111), 9, 103), 10, 10), 11, 108) in
  let c24_3 = p(p(p(p(c24_2, 12, 111), 13, 103), 14, 32), 15, 115) in
  let c24_4 = p(p(p(p(c24_3, 16, 116), 17, 100), 18, 111), 19, 117) in
  let c24_5 = p(p(p(p(c24_4, 20, 116), 21, 10), 22, 101), 23, 110) in
  let s24 = run_case(p(c24_5, 24, 100), 24, 25, 1) in
  let c25_0 = p(p(p(p(s24, 0, 100), 1, 101), 2, 98), 3, 117) in
  let c25_1 = p(p(p(p(c25_0, 4, 103), 5, 108), 6, 101), 7, 118) in
  let c25_2 = p(p(p(p(c25_1, 8, 101), 9, 108), 10, 32), 11, 49) in
  let c25_3 = p(p(p(p(c25_2, 12, 10), 13, 100), 14, 101), 15, 98) in
  let c25_4 = p(p(p(p(c25_3, 16, 117), 17, 103), 18, 108), 19, 101) in
  let c25_5 = p(p(p(p(c25_4, 20, 118), 21, 101), 22, 108), 23, 32) in
  let c25_6 = p(p(p(p(c25_5, 24, 50), 25, 10), 26, 101), 27, 110) in
  let s25 = run_case(p(c25_6, 28, 100), 25, 29, 1) in
  let c26_0 = p(p(p(p(s25, 0, 105), 1, 112), 2, 118), 3, 101) in
  let c26_1 = p(p(p(p(c26_0, 4, 114), 5, 115), 6, 105), 7, 111) in
  let c26_2 = p(p(p(p(c26_1, 8, 110), 9, 32), 10, 52), 11, 10) in
  let c26_3 = p(p(p(p(c26_2, 12, 105), 13, 112), 14, 118), 15, 101) in
  let c26_4 = p(p(p(p(c26_3, 16, 114), 17, 115), 18, 105), 19, 111) in
  let c26_5 = p(p(p(p(c26_4, 20, 110), 21, 32), 22, 54), 23, 10) in
  let s26 = run_case(p(p(p(c26_5, 24, 101), 25, 110), 26, 100), 26, 27, 1) in
  let c27_0 = p(p(p(p(s26, 0, 112), 1, 111), 2, 108), 3, 108) in
  let c27_1 = p(p(p(p(c27_0, 4, 114), 5, 97), 6, 116), 7, 101) in
  let c27_2 = p(p(p(p(c27_1, 8, 32), 9, 49), 10, 10), 11, 112) in
  let c27_3 = p(p(p(p(c27_2, 12, 111), 13, 108), 14, 108), 15, 114) in
  let c27_4 = p(p(p(p(c27_3, 16, 97), 17, 116), 18, 101), 19, 32) in
  let c27_5 = p(p(p(p(c27_4, 20, 50), 21, 10), 22, 101), 23, 110) in
  let s27 = run_case(p(c27_5, 24, 100), 27, 25, 1) in
  let c28_0 = p(p(p(p(s27, 0, 104), 1, 110), 2, 97), 3, 52) in
  let c28_1 = p(p(p(p(c28_0, 4, 32), 5, 97), 6, 10), 7, 104) in
  let c28_2 = p(p(p(p(c28_1, 8, 110), 9, 97), 10, 54), 11, 32) in
  let c28_3 = p(p(p(p(c28_2, 12, 98), 13, 10), 14, 101), 15, 110) in
  let s28 = run_case(p(c28_3, 16, 100), 28, 17, 1) in
  let c29_0 = p(p(p(p(s28, 0, 110), 1, 111), 2, 32), 3, 97) in
  let c29_1 = p(p(p(p(c29_0, 4, 10), 5, 101), 6, 110), 7, 100) in
  run_case(p(p(c29_1, 8, 13), 9, 10), 29, 10, 1);

fn test_30_43(s:ints) -> ints =
  let s30 = run_case(s, 30, 0, 0) in
  let c31_0 = p(p(p(p(s30, 0, 33), 1, 32), 2, 111), 3, 110) in
  let c31_1 = p(p(p(p(c31_0, 4, 108), 5, 121), 6, 32), 7, 99) in
  let c31_2 = p(p(p(p(c31_1, 8, 111), 9, 109), 10, 109), 11, 101) in
  let s31 = run_case(p(p(p(c31_2, 12, 110), 13, 116), 14, 10), 31, 15, 0) in
  let c32_0 = p(p(p(p(s31, 0, 35), 1, 32), 2, 111), 3, 110) in
  let c32_1 = p(p(p(p(c32_0, 4, 108), 5, 121), 6, 32), 7, 99) in
  let c32_2 = p(p(p(p(c32_1, 8, 111), 9, 109), 10, 109), 11, 101) in
  let s32 = run_case(p(p(p(c32_2, 12, 110), 13, 116), 14, 10), 32, 15, 0) in
  let c33_0 = p(p(p(p(s32, 0, 102), 1, 111), 2, 111), 3, 32) in
  let s33 = run_case(p(p(p(c33_0, 4, 98), 5, 97), 6, 114), 33, 7, 0) in
  let c34_0 = p(p(p(p(s33, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c34_1 = p(p(p(p(c34_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c34_2 = p(p(p(p(c34_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let c34_3 = p(p(p(p(c34_2, 12, 10), 13, 104), 14, 111), 15, 115) in
  let c34_4 = p(p(p(p(c34_3, 16, 116), 17, 110), 18, 97), 19, 109) in
  let c34_5 = p(p(p(p(c34_4, 20, 101), 21, 32), 22, 111), 23, 108) in
  let s34 = run_case(p(c34_5, 24, 49), 34, 25, 0) in
  let c35_0 = p(p(p(p(s34, 0, 104), 1, 111), 2, 115), 3, 116) in
  let s35 = run_case(p(p(p(p(c35_0, 4, 110), 5, 97), 6, 109), 7, 101), 35, 8, 0) in
  let c36_0 = p(p(p(p(s35, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c36_1 = p(p(p(p(c36_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let s36 = run_case(p(c36_1, 8, 32), 36, 9, 0) in
  let c37_0 = p(p(p(p(s36, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c37_1 = p(p(p(p(c37_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let s37 = run_case(p(p(c37_1, 8, 32), 9, 33), 37, 10, 0) in
  let c38_0 = p(p(p(p(s37, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c38_1 = p(p(p(p(c38_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c38_2 = p(p(p(p(c38_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let s38 = run_case(p(c38_2, 12, 9), 38, 13, 0) in
  let c39_0 = p(p(p(p(s38, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c39_1 = p(p(p(p(c39_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c39_2 = p(p(p(p(c39_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let s39 = run_case(p(c39_2, 12, 1), 39, 13, 0) in
  let c40_0 = p(p(p(p(s39, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c40_1 = p(p(p(p(c40_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c40_2 = p(p(p(p(c40_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let s40 = run_case(p(c40_2, 12, 127), 40, 13, 0) in
  let c41_0 = p(p(p(p(s40, 0, 104), 1, 111), 2, 115), 3, 116) in
  let c41_1 = p(p(p(p(c41_0, 4, 110), 5, 97), 6, 109), 7, 101) in
  let c41_2 = p(p(p(p(c41_1, 8, 32), 9, 111), 10, 108), 11, 49) in
  let s41 = run_case(p(c41_2, 12, 13), 41, 13, 0) in
  let c42_0 = p(p(p(p(s41, 0, 112), 1, 97), 2, 115), 3, 115) in
  let c42_1 = p(p(p(p(c42_0, 4, 119), 5, 111), 6, 114), 7, 100) in
  let c42_2 = p(p(p(p(c42_1, 8, 10), 9, 112), 10, 97), 11, 115) in
  let c42_3 = p(p(p(p(c42_2, 12, 115), 13, 119), 14, 111), 15, 114) in
  let s42 = run_case(p(c42_3, 16, 100), 42, 17, 0) in
  let c43_0 = p(p(p(p(s42, 0, 32), 1, 109), 2, 111), 3, 100) in
  let c43_1 = p(p(p(p(c43_0, 4, 101), 5, 32), 6, 109), 7, 101) in
  run_case(p(p(c43_1, 8, 115), 9, 104), 43, 10, 0);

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
  wr(s10, 7943, 1330402097);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
