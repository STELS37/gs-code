fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 6 && h == 500769715 ? 0 :
  len == 13 && h == 77448082 ? 1 :
  len == 10 && h == 183682467 ? 2 :
  len == 14 && h == 490675366 ? 3 :
  len == 6 && h == 529345122 ? 4 :
  len == 5 && h == 109519319 ? 5 :
  len == 3 && h == 96794 ? 6 :
  len == 7 && h == 272166956 ? 7 :
  len == 9 && h == 298527639 ? 8 :
  len == 14 && h == 433206519 ? 9 :
  len == 6 && h == 167974062 ? 10 :
  len == 6 && h == 167960608 ? 11 :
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
  let c0_0 = p(p(p(p(s, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c0_1 = p(p(p(p(c0_0, 4, 99), 5, 104), 6, 32), 7, 103) in
  let c0_2 = p(p(p(p(c0_1, 8, 115), 9, 113), 10, 108), 11, 105) in
  let s0 = run_case(p(p(p(p(c0_2, 12, 116), 13, 101), 14, 51), 15, 10), 0, 16, 1) in
  let c1_0 = p(p(p(p(s0, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c1_1 = p(p(p(p(c1_0, 4, 108), 5, 45), 6, 97), 7, 100) in
  let c1_2 = p(p(p(p(c1_1, 8, 100), 9, 114), 10, 101), 11, 115) in
  let c1_3 = p(p(p(p(c1_2, 12, 115), 13, 32), 14, 49), 15, 50) in
  let c1_4 = p(p(p(p(c1_3, 16, 55), 17, 46), 18, 48), 19, 46) in
  let s1 = run_case(p(p(p(p(c1_4, 20, 48), 21, 46), 22, 49), 23, 10), 1, 24, 1) in
  let c2_0 = p(p(p(p(s1, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c2_1 = p(p(p(p(c2_0, 4, 108), 5, 45), 6, 112), 7, 111) in
  let c2_2 = p(p(p(p(c2_1, 8, 114), 9, 116), 10, 32), 11, 53) in
  let s2 = run_case(p(p(p(p(c2_2, 12, 51), 13, 48), 14, 48), 15, 10), 2, 16, 1) in
  let c3_0 = p(p(p(p(s2, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c3_1 = p(p(p(p(c3_0, 4, 119), 5, 45), 6, 97), 7, 120) in
  let c3_2 = p(p(p(p(c3_1, 8, 102), 9, 114), 10, 45), 11, 105) in
  let c3_3 = p(p(p(p(c3_2, 12, 112), 13, 115), 14, 32), 15, 49) in
  let c3_4 = p(p(p(p(c3_3, 16, 50), 17, 55), 18, 46), 19, 48) in
  let c3_5 = p(p(p(p(c3_4, 20, 46), 21, 48), 22, 46), 23, 49) in
  let s3 = run_case(p(p(p(c3_5, 24, 47), 25, 56), 26, 10), 3, 27, 1) in
  let c4_0 = p(p(p(p(s3, 0, 109), 1, 97), 2, 115), 3, 116) in
  let c4_1 = p(p(p(p(c4_0, 4, 101), 5, 114), 6, 32), 7, 121) in
  let s4 = run_case(p(p(p(c4_1, 8, 101), 9, 115), 10, 10), 4, 11, 1) in
  let c5_0 = p(p(p(p(s4, 0, 115), 1, 108), 2, 97), 3, 118) in
  let c5_1 = p(p(p(p(c5_0, 4, 101), 5, 32), 6, 110), 7, 111) in
  let s5 = run_case(p(c5_1, 8, 10), 5, 9, 1) in
  let c6_0 = p(p(p(p(s5, 0, 97), 1, 112), 2, 105), 3, 32) in
  let s6 = run_case(p(p(p(p(c6_0, 4, 121), 5, 101), 6, 115), 7, 10), 6, 8, 1) in
  let c7_0 = p(p(p(p(s6, 0, 97), 1, 112), 2, 105), 3, 45) in
  let c7_1 = p(p(p(p(c7_0, 4, 107), 5, 101), 6, 121), 7, 32) in
  let c7_2 = p(p(p(p(c7_1, 8, 115), 9, 101), 10, 99), 11, 114) in
  let c7_3 = p(p(p(p(c7_2, 12, 101), 13, 116), 14, 49), 15, 50) in
  let s7 = run_case(p(p(c7_3, 16, 51), 17, 10), 7, 18, 1) in
  let c8_0 = p(p(p(p(s7, 0, 119), 1, 101), 2, 98), 3, 115) in
  let c8_1 = p(p(p(p(c8_0, 4, 101), 5, 114), 6, 118), 7, 101) in
  let c8_2 = p(p(p(p(c8_1, 8, 114), 9, 32), 10, 121), 11, 101) in
  let s8 = run_case(p(p(c8_2, 12, 115), 13, 10), 8, 14, 1) in
  let c9_0 = p(p(p(p(s8, 0, 119), 1, 101), 2, 98), 3, 115) in
  let c9_1 = p(p(p(p(c9_0, 4, 101), 5, 114), 6, 118), 7, 101) in
  let c9_2 = p(p(p(p(c9_1, 8, 114), 9, 45), 10, 112), 11, 111) in
  let c9_3 = p(p(p(p(c9_2, 12, 114), 13, 116), 14, 32), 15, 56) in
  let s9 = run_case(p(p(p(p(c9_3, 16, 48), 17, 56), 18, 49), 19, 10), 9, 20, 1) in
  let c10_0 = p(p(p(p(s9, 0, 115), 1, 101), 2, 116), 3, 117) in
  let c10_1 = p(p(p(p(c10_0, 4, 105), 5, 100), 6, 32), 7, 112) in
  let s10 = run_case(p(p(p(p(c10_1, 8, 100), 9, 110), 10, 115), 11, 10), 10, 12, 1) in
  let c11_0 = p(p(p(p(s10, 0, 115), 1, 101), 2, 116), 3, 103) in
  let c11_1 = p(p(p(p(c11_0, 4, 105), 5, 100), 6, 32), 7, 112) in
  let s11 = run_case(p(p(p(p(c11_1, 8, 100), 9, 110), 10, 115), 11, 10), 11, 12, 1) in
  let c12_0 = p(p(p(p(s11, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c12_1 = p(p(p(p(c12_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c12_2 = p(p(p(p(c12_1, 8, 105), 9, 110), 10, 100), 11, 10) in
  let c12_3 = p(p(p(p(c12_2, 12, 108), 13, 111), 14, 99), 15, 97) in
  let c12_4 = p(p(p(p(c12_3, 16, 108), 17, 45), 18, 112), 19, 111) in
  let c12_5 = p(p(p(p(c12_4, 20, 114), 21, 116), 22, 32), 23, 53) in
  let c12_6 = p(p(p(p(c12_5, 24, 51), 25, 10), 26, 115), 27, 101) in
  let c12_7 = p(p(p(p(c12_6, 28, 116), 29, 117), 30, 105), 31, 100) in
  let c12_8 = p(p(p(p(c12_7, 32, 32), 33, 112), 34, 100), 35, 110) in
  let s12 = run_case(p(p(c12_8, 36, 115), 37, 10), 12, 38, 1) in
  let c13_0 = p(p(p(p(s12, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c13_1 = p(p(p(p(c13_0, 4, 99), 5, 104), 6, 32), 7, 103) in
  let c13_2 = p(p(p(p(c13_1, 8, 112), 9, 103), 10, 115), 11, 113) in
  let c13_3 = p(p(p(p(c13_2, 12, 108), 13, 13), 14, 10), 15, 108) in
  let c13_4 = p(p(p(p(c13_3, 16, 111), 17, 99), 18, 97), 19, 108) in
  let c13_5 = p(p(p(p(c13_4, 20, 45), 21, 112), 22, 111), 23, 114) in
  let c13_6 = p(p(p(p(c13_5, 24, 116), 25, 32), 26, 53), 27, 51) in
  let s13 = run_case(p(p(p(p(c13_6, 28, 53), 29, 51), 30, 13), 31, 10), 13, 32, 1) in
  let c14_0 = p(p(p(p(s13, 0, 35), 1, 32), 2, 112), 3, 111) in
  let c14_1 = p(p(p(p(c14_0, 4, 119), 5, 101), 6, 114), 7, 100) in
  let c14_2 = p(p(p(p(c14_1, 8, 110), 9, 115), 10, 32), 11, 99) in
  let c14_3 = p(p(p(p(c14_2, 12, 111), 13, 110), 14, 102), 15, 105) in
  let c14_4 = p(p(p(p(c14_3, 16, 103), 17, 10), 18, 108), 19, 97) in
  let c14_5 = p(p(p(p(c14_4, 20, 117), 21, 110), 22, 99), 23, 104) in
  let c14_6 = p(p(p(p(c14_5, 24, 32), 25, 103), 26, 115), 27, 113) in
  let c14_7 = p(p(p(p(c14_6, 28, 108), 29, 105), 30, 116), 31, 101) in
  let c14_8 = p(p(p(p(c14_7, 32, 51), 33, 10), 34, 35), 35, 32) in
  let s14 = run_case(p(p(p(p(c14_8, 36, 101), 37, 110), 38, 100), 39, 10), 14, 40, 1) in
  let c15_0 = p(p(p(p(s14, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c15_1 = p(p(p(p(c15_0, 4, 108), 5, 45), 6, 112), 7, 111) in
  let c15_2 = p(p(p(p(c15_1, 8, 114), 9, 116), 10, 32), 11, 53) in
  let c15_3 = p(p(p(p(c15_2, 12, 51), 13, 32), 14, 35), 15, 32) in
  let c15_4 = p(p(p(p(c15_3, 16, 100), 17, 110), 18, 115), 19, 32) in
  let c15_5 = p(p(p(p(c15_4, 20, 112), 21, 111), 22, 114), 23, 116) in
  let s15 = run_case(p(c15_5, 24, 10), 15, 25, 1) in
  s15;

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 109), 1, 97), 2, 115), 3, 116) in
  let c16_1 = p(p(p(p(c16_0, 4, 101), 5, 114), 6, 32), 7, 121) in
  let c16_2 = p(p(p(p(c16_1, 8, 101), 9, 115), 10, 10), 11, 115) in
  let c16_3 = p(p(p(p(c16_2, 12, 108), 13, 97), 14, 118), 15, 101) in
  let c16_4 = p(p(p(p(c16_3, 16, 32), 17, 110), 18, 111), 19, 10) in
  let c16_5 = p(p(p(p(c16_4, 20, 97), 21, 112), 22, 105), 23, 32) in
  let c16_6 = p(p(p(p(c16_5, 24, 121), 25, 101), 26, 115), 27, 10) in
  let c16_7 = p(p(p(p(c16_6, 28, 119), 29, 101), 30, 98), 31, 115) in
  let c16_8 = p(p(p(p(c16_7, 32, 101), 33, 114), 34, 118), 35, 101) in
  let c16_9 = p(p(p(p(c16_8, 36, 114), 37, 32), 38, 121), 39, 101) in
  let s0 = run_case(p(p(c16_9, 40, 115), 41, 10), 16, 42, 1) in
  let c17_0 = p(p(p(p(s0, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c17_1 = p(p(p(p(c17_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let s1 = run_case(p(p(p(c17_1, 8, 105), 9, 110), 10, 100), 17, 11, 1) in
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
  let c21_3 = p(p(p(p(c21_2, 12, 116), 13, 10), 14, 108), 15, 97) in
  let c21_4 = p(p(p(p(c21_3, 16, 117), 17, 110), 18, 99), 19, 104) in
  let c21_5 = p(p(p(p(c21_4, 20, 32), 21, 98), 22, 105), 23, 110) in
  let s5 = run_case(p(p(c21_5, 24, 100), 25, 10), 21, 26, 0) in
  let c22_0 = p(p(p(p(s5, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c22_1 = p(p(p(p(c22_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c22_2 = p(p(p(p(c22_1, 8, 105), 9, 110), 10, 100), 11, 10) in
  let c22_3 = p(p(p(p(c22_2, 12, 59), 13, 32), 14, 98), 15, 97) in
  let s6 = run_case(p(p(c22_3, 16, 100), 17, 10), 22, 18, 0) in
  let s7 = run_case(p(p(s6, 0, 59), 1, 10), 23, 2, 0) in
  let c24_0 = p(p(p(p(s7, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c24_1 = p(p(p(p(c24_0, 4, 111), 5, 119), 6, 110), 7, 45) in
  let c24_2 = p(p(p(p(c24_1, 8, 107), 9, 101), 10, 121), 11, 32) in
  let s8 = run_case(p(p(c24_2, 12, 49), 13, 10), 24, 14, 0) in
  let c25_0 = p(p(p(p(s8, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c25_1 = p(p(p(p(c25_0, 4, 51), 5, 54), 6, 48), 7, 48) in
  let s9 = run_case(p(c25_1, 8, 10), 25, 9, 0) in
  let c26_0 = p(p(p(p(s9, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c26_1 = p(p(p(p(c26_0, 4, 101), 5, 114), 6, 45), 7, 99) in
  let c26_2 = p(p(p(p(c26_1, 8, 111), 9, 117), 10, 110), 11, 116) in
  let s10 = run_case(p(p(p(c26_2, 12, 32), 13, 50), 14, 10), 26, 15, 0) in
  let c27_0 = p(p(p(p(s10, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c27_1 = p(p(p(p(c27_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c27_2 = p(p(p(p(c27_1, 8, 105), 9, 110), 10, 100), 11, 10) in
  let c27_3 = p(p(p(p(c27_2, 12, 108), 13, 97), 14, 117), 15, 110) in
  let c27_4 = p(p(p(p(c27_3, 16, 99), 17, 104), 18, 32), 19, 103) in
  let c27_5 = p(p(p(p(c27_4, 20, 115), 21, 113), 22, 108), 23, 105) in
  let s11 = run_case(p(p(p(p(c27_5, 24, 116), 25, 101), 26, 51), 27, 10), 27, 28, 0) in
  let c28_0 = p(p(p(p(s11, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c28_1 = p(p(p(p(c28_0, 4, 108), 5, 45), 6, 112), 7, 111) in
  let c28_2 = p(p(p(p(c28_1, 8, 114), 9, 116), 10, 32), 11, 53) in
  let c28_3 = p(p(p(p(c28_2, 12, 51), 13, 10), 14, 108), 15, 111) in
  let c28_4 = p(p(p(p(c28_3, 16, 99), 17, 97), 18, 108), 19, 45) in
  let c28_5 = p(p(p(p(c28_4, 20, 112), 21, 111), 22, 114), 23, 116) in
  let c28_6 = p(p(p(p(c28_5, 24, 32), 25, 53), 26, 51), 27, 48) in
  let s12 = run_case(p(p(c28_6, 28, 48), 29, 10), 28, 30, 0) in
  let c29_0 = p(p(p(p(s12, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c29_1 = p(p(p(p(c29_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c29_2 = p(p(p(p(c29_1, 8, 105), 9, 110), 10, 100), 11, 10) in
  let c29_3 = p(p(p(p(c29_2, 12, 108), 13, 111), 14, 99), 15, 97) in
  let c29_4 = p(p(p(p(c29_3, 16, 108), 17, 45), 18, 112), 19, 111) in
  let c29_5 = p(p(p(p(c29_4, 20, 114), 21, 116), 22, 32), 23, 53) in
  let c29_6 = p(p(p(p(c29_5, 24, 51), 25, 10), 26, 108), 27, 97) in
  let c29_7 = p(p(p(p(c29_6, 28, 117), 29, 110), 30, 99), 31, 104) in
  let c29_8 = p(p(p(p(c29_7, 32, 32), 33, 103), 34, 112), 35, 103) in
  let s13 = run_case(p(p(p(p(c29_8, 36, 115), 37, 113), 38, 108), 39, 10), 29, 40, 0) in
  s13;

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 108), 1, 97), 2, 117), 3, 110) in
  let s0 = run_case(p(p(p(p(c30_0, 4, 99), 5, 104), 6, 32), 7, 10), 30, 8, 0) in
  let c31_0 = p(p(p(p(s0, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c31_1 = p(p(p(p(c31_0, 4, 99), 5, 104), 6, 32), 7, 35) in
  let c31_2 = p(p(p(p(c31_1, 8, 32), 9, 99), 10, 109), 11, 116) in
  let s1 = run_case(p(c31_2, 12, 10), 31, 13, 0) in
  let c32_0 = p(p(p(p(s1, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c32_1 = p(p(p(p(c32_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c32_2 = p(p(p(p(c32_1, 8, 105), 9, 110), 10, 100), 11, 13) in
  let c32_3 = p(p(p(p(c32_2, 12, 108), 13, 111), 14, 99), 15, 97) in
  let c32_4 = p(p(p(p(c32_3, 16, 108), 17, 45), 18, 112), 19, 111) in
  let c32_5 = p(p(p(p(c32_4, 20, 114), 21, 116), 22, 32), 23, 53) in
  let s2 = run_case(p(p(c32_5, 24, 51), 25, 10), 32, 26, 0) in
  let c33_0 = p(p(p(p(s2, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c33_1 = p(p(p(p(c33_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c33_2 = p(p(p(p(c33_1, 8, 105), 9, 110), 10, 100), 11, 1) in
  let s3 = run_case(p(c33_2, 12, 10), 33, 13, 0) in
  let c34_0 = p(p(p(p(s3, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c34_1 = p(p(p(p(c34_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let c34_2 = p(p(p(p(c34_1, 8, 105), 9, 110), 10, 100), 11, 7) in
  let s4 = run_case(p(c34_2, 12, 10), 34, 13, 0) in
  let c35_0 = p(p(p(p(s4, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c35_1 = p(p(p(p(c35_0, 4, 108), 5, 45), 6, 97), 7, 100) in
  let c35_2 = p(p(p(p(c35_1, 8, 100), 9, 114), 10, 101), 11, 115) in
  let c35_3 = p(p(p(p(c35_2, 12, 115), 13, 32), 14, 48), 15, 46) in
  let c35_4 = p(p(p(p(c35_3, 16, 48), 17, 46), 18, 48), 19, 46) in
  let c35_5 = p(p(p(p(c35_4, 20, 48), 21, 13), 22, 10), 23, 108) in
  let c35_6 = p(p(p(p(c35_5, 24, 111), 25, 99), 26, 97), 27, 108) in
  let c35_7 = p(p(p(p(c35_6, 28, 45), 29, 112), 30, 111), 31, 114) in
  let c35_8 = p(p(p(p(c35_7, 32, 116), 33, 32), 34, 53), 35, 51) in
  let s5 = run_case(p(p(c35_8, 36, 13), 37, 10), 35, 38, 1) in
  let c36_0 = p(p(p(p(s5, 0, 97), 1, 112), 2, 105), 3, 32) in
  let c36_1 = p(p(p(p(c36_0, 4, 121), 5, 101), 6, 115), 7, 10) in
  let c36_2 = p(p(p(p(c36_1, 8, 97), 9, 112), 10, 105), 11, 45) in
  let c36_3 = p(p(p(p(c36_2, 12, 107), 13, 101), 14, 121), 15, 32) in
  let c36_4 = p(p(p(p(c36_3, 16, 116), 17, 111), 18, 107), 19, 10) in
  let c36_5 = p(p(p(p(c36_4, 20, 119), 21, 101), 22, 98), 23, 115) in
  let c36_6 = p(p(p(p(c36_5, 24, 101), 25, 114), 26, 118), 27, 101) in
  let c36_7 = p(p(p(p(c36_6, 28, 114), 29, 45), 30, 112), 31, 111) in
  let c36_8 = p(p(p(p(c36_7, 32, 114), 33, 116), 34, 32), 35, 56) in
  let s6 = run_case(p(p(p(p(c36_8, 36, 48), 37, 56), 38, 49), 39, 10), 36, 40, 1) in
  let c37_0 = p(p(p(p(s6, 0, 115), 1, 101), 2, 116), 3, 117) in
  let c37_1 = p(p(p(p(c37_0, 4, 105), 5, 100), 6, 32), 7, 112) in
  let c37_2 = p(p(p(p(c37_1, 8, 100), 9, 110), 10, 115), 11, 13) in
  let c37_3 = p(p(p(p(c37_2, 12, 10), 13, 115), 14, 101), 15, 116) in
  let c37_4 = p(p(p(p(c37_3, 16, 103), 17, 105), 18, 100), 19, 32) in
  let c37_5 = p(p(p(p(c37_4, 20, 112), 21, 100), 22, 110), 23, 115) in
  let s7 = run_case(p(p(c37_5, 24, 13), 25, 10), 37, 26, 1) in
  let c38_0 = p(p(p(p(s7, 0, 10), 1, 10), 2, 108), 3, 111) in
  let c38_1 = p(p(p(p(c38_0, 4, 99), 5, 97), 6, 108), 7, 45) in
  let c38_2 = p(p(p(p(c38_1, 8, 112), 9, 111), 10, 114), 11, 116) in
  let c38_3 = p(p(p(p(c38_2, 12, 32), 13, 53), 14, 51), 15, 10) in
  let s8 = run_case(p(c38_3, 16, 10), 38, 17, 1) in
  let c39_0 = p(p(p(p(s8, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c39_1 = p(p(p(p(c39_0, 4, 99), 5, 32), 6, 98), 7, 105) in
  let s9 = run_case(p(p(p(c39_1, 8, 110), 9, 100), 10, 10), 39, 11, 0) in
  let c40_0 = p(p(p(p(s9, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c40_1 = p(p(p(p(c40_0, 4, 99), 5, 104), 6, 120), 7, 32) in
  let c40_2 = p(p(p(p(c40_1, 8, 98), 9, 105), 10, 110), 11, 100) in
  let s10 = run_case(p(c40_2, 12, 10), 40, 13, 0) in
  let c41_0 = p(p(p(p(s10, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c41_1 = p(p(p(p(c41_0, 4, 108), 5, 45), 6, 97), 7, 100) in
  let c41_2 = p(p(p(p(c41_1, 8, 100), 9, 114), 10, 101), 11, 115) in
  let c41_3 = p(p(p(p(c41_2, 12, 115), 13, 32), 14, 49), 15, 50) in
  let c41_4 = p(p(p(p(c41_3, 16, 55), 17, 46), 18, 48), 19, 46) in
  let c41_5 = p(p(p(p(c41_4, 20, 48), 21, 46), 22, 49), 23, 32) in
  let c41_6 = p(p(p(p(c41_5, 24, 35), 25, 32), 26, 108), 27, 111) in
  let c41_7 = p(p(p(p(c41_6, 28, 111), 29, 112), 30, 98), 31, 97) in
  let s11 = run_case(p(p(p(c41_7, 32, 99), 33, 107), 34, 10), 41, 35, 1) in
  let c42_0 = p(p(p(p(s11, 0, 108), 1, 111), 2, 99), 3, 97) in
  let c42_1 = p(p(p(p(c42_0, 4, 108), 5, 45), 6, 112), 7, 111) in
  let c42_2 = p(p(p(p(c42_1, 8, 114), 9, 116), 10, 32), 11, 53) in
  let c42_3 = p(p(p(p(c42_2, 12, 51), 13, 10), 14, 35), 15, 32) in
  let c42_4 = p(p(p(p(c42_3, 16, 109), 17, 105), 18, 100), 19, 10) in
  let c42_5 = p(p(p(p(c42_4, 20, 108), 21, 111), 22, 99), 23, 97) in
  let c42_6 = p(p(p(p(c42_5, 24, 108), 25, 45), 26, 112), 27, 111) in
  let c42_7 = p(p(p(p(c42_6, 28, 114), 29, 116), 30, 32), 31, 53) in
  let s12 = run_case(p(p(p(p(c42_7, 32, 51), 33, 53), 34, 51), 35, 10), 42, 36, 0) in
  let c43_0 = p(p(p(p(s12, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c43_1 = p(p(p(p(c43_0, 4, 99), 5, 104), 6, 32), 7, 103) in
  let c43_2 = p(p(p(p(c43_1, 8, 115), 9, 113), 10, 108), 11, 105) in
  let c43_3 = p(p(p(p(c43_2, 12, 116), 13, 101), 14, 51), 15, 10) in
  let c43_4 = p(p(p(p(c43_3, 16, 108), 17, 111), 18, 99), 19, 97) in
  let c43_5 = p(p(p(p(c43_4, 20, 108), 21, 45), 22, 97), 23, 100) in
  let c43_6 = p(p(p(p(c43_5, 24, 100), 25, 114), 26, 101), 27, 115) in
  let c43_7 = p(p(p(p(c43_6, 28, 115), 29, 32), 30, 49), 31, 50) in
  let c43_8 = p(p(p(p(c43_7, 32, 55), 33, 46), 34, 48), 35, 46) in
  let c43_9 = p(p(p(p(c43_8, 36, 48), 37, 46), 38, 49), 39, 10) in
  let c43_10 = p(p(p(p(c43_9, 40, 108), 41, 111), 42, 99), 43, 97) in
  let c43_11 = p(p(p(p(c43_10, 44, 108), 45, 45), 46, 112), 47, 111) in
  let c43_12 = p(p(p(p(c43_11, 48, 114), 49, 116), 50, 32), 51, 53) in
  let c43_13 = p(p(p(p(c43_12, 52, 51), 53, 10), 54, 115), 55, 101) in
  let c43_14 = p(p(p(p(c43_13, 56, 116), 57, 117), 58, 105), 59, 100) in
  let c43_15 = p(p(p(p(c43_14, 60, 32), 61, 112), 62, 100), 63, 110) in
  let c43_16 = p(p(p(p(c43_15, 64, 115), 65, 10), 66, 115), 67, 101) in
  let c43_17 = p(p(p(p(c43_16, 68, 116), 69, 103), 70, 105), 71, 100) in
  let c43_18 = p(p(p(p(c43_17, 72, 32), 73, 112), 74, 100), 75, 110) in
  let s13 = run_case(p(p(c43_18, 76, 115), 77, 10), 43, 78, 1) in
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
  wr(s10, 7943, 1346650929);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
