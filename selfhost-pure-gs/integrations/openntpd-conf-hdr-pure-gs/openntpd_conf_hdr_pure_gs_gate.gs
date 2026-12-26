fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 6 && h == 508104135) ? 0 :
  (len == 6 && h == 152613532) ? 1 :
  (len == 5 && h == 107944136) ? 2 :
  (len == 6 && h == 167793594) ? 3 :
  (len == 6 && h == 167915331) ? 4 :
  (len == 7 && h == 373537168) ? 5 :
  (len == 10 && h == 346494429) ? 6 :
  (len == 11 && h == 3909174) ? 7 :
  (len == 7 && h == 331961512) ? 8 :
  (len == 6 && h == 282149496) ? 9 :
  (len == 7 && h == 25302263) ? 10 :
  (len == 10 && h == 81928030) ? 11 : -1;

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
  let s0 = run_case(s, 0, 0, 0) in
  let c1_0 = p(p(p(p(s0, 0, 35), 1, 32), 2, 111), 3, 112) in
  let c1_1 = p(p(p(p(c1_0, 4, 101), 5, 110), 6, 110), 7, 116) in
  let c1_2 = p(p(p(p(c1_1, 8, 112), 9, 100), 10, 32), 11, 99) in
  let c1_3 = p(p(p(p(c1_2, 12, 111), 13, 110), 14, 102), 15, 105) in
  let s1 = run_case(p(c1_3, 16, 103), 1, 17, 0) in
  let c2_0 = p(p(p(p(s1, 0, 33), 1, 32), 2, 97), 3, 108) in
  let c2_1 = p(p(p(p(c2_0, 4, 116), 5, 32), 6, 99), 7, 111) in
  let c2_2 = p(p(p(p(c2_1, 8, 109), 9, 109), 10, 101), 11, 110) in
  let s2 = run_case(p(c2_2, 12, 116), 2, 13, 0) in
  let c3_0 = p(p(p(p(s2, 0, 108), 1, 105), 2, 115), 3, 116) in
  let s3 = run_case(p(p(p(p(c3_0, 4, 101), 5, 110), 6, 32), 7, 42), 3, 8, 1) in
  let c4_0 = p(p(p(p(s3, 0, 114), 1, 116), 2, 97), 3, 98) in
  let s4 = run_case(p(p(p(p(c4_0, 4, 108), 5, 101), 6, 32), 7, 48), 4, 8, 1) in
  let c5_0 = p(p(p(p(s4, 0, 113), 1, 117), 2, 101), 3, 114) in
  let c5_1 = p(p(p(p(c5_0, 4, 121), 5, 32), 6, 102), 7, 114) in
  let c5_2 = p(p(p(p(c5_1, 8, 111), 9, 109), 10, 32), 11, 49) in
  let c5_3 = p(p(p(p(c5_2, 12, 57), 13, 50), 14, 46), 15, 48) in
  let s5 = run_case(p(p(p(p(c5_3, 16, 46), 17, 50), 18, 46), 19, 49), 5, 20, 1) in
  let c6_0 = p(p(p(p(s5, 0, 115), 1, 101), 2, 110), 3, 115) in
  let s6 = run_case(p(p(p(p(c6_0, 4, 111), 5, 114), 6, 32), 7, 42), 6, 8, 1) in
  let c7_0 = p(p(p(p(s6, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c7_1 = p(p(p(p(c7_0, 4, 101), 5, 114), 6, 32), 7, 116) in
  let c7_2 = p(p(p(p(c7_1, 8, 105), 9, 109), 10, 101), 11, 46) in
  let c7_3 = p(p(p(p(c7_2, 12, 101), 13, 120), 14, 97), 15, 109) in
  let c7_4 = p(p(p(p(c7_3, 16, 112), 17, 108), 18, 101), 19, 46) in
  let s7 = run_case(p(p(p(c7_4, 20, 99), 21, 111), 22, 109), 7, 23, 1) in
  let c8_0 = p(p(p(p(s7, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c8_1 = p(p(p(p(c8_0, 4, 101), 5, 114), 6, 115), 7, 32) in
  let c8_2 = p(p(p(p(c8_1, 8, 112), 9, 111), 10, 111), 11, 108) in
  let c8_3 = p(p(p(p(c8_2, 12, 46), 13, 110), 14, 116), 15, 112) in
  let s8 = run_case(p(p(p(p(c8_3, 16, 46), 17, 111), 18, 114), 19, 103), 8, 20, 1) in
  let c9_0 = p(p(p(p(s8, 0, 99), 1, 111), 2, 110), 3, 115) in
  let c9_1 = p(p(p(p(c9_0, 4, 116), 5, 114), 6, 97), 7, 105) in
  let c9_2 = p(p(p(p(c9_1, 8, 110), 9, 116), 10, 32), 11, 102) in
  let c9_3 = p(p(p(p(c9_2, 12, 114), 13, 111), 14, 109), 15, 32) in
  let c9_4 = p(p(p(p(c9_3, 16, 104), 17, 116), 18, 116), 19, 112) in
  let c9_5 = p(p(p(p(c9_4, 20, 115), 21, 58), 22, 47), 23, 47) in
  let s9 = run_case(p(p(p(p(c9_5, 24, 97), 25, 46), 26, 101), 27, 120), 9, 28, 1) in
  let c10_0 = p(p(p(p(s9, 0, 99), 1, 111), 2, 110), 3, 115) in
  let c10_1 = p(p(p(p(c10_0, 4, 116), 5, 114), 6, 97), 7, 105) in
  let c10_2 = p(p(p(p(c10_1, 8, 110), 9, 116), 10, 115), 11, 32) in
  let c10_3 = p(p(p(p(c10_2, 12, 102), 13, 114), 14, 111), 15, 109) in
  let c10_4 = p(p(p(p(c10_3, 16, 32), 17, 104), 18, 116), 19, 116) in
  let c10_5 = p(p(p(p(c10_4, 20, 112), 21, 115), 22, 58), 23, 47) in
  let c10_6 = p(p(p(p(c10_5, 24, 47), 25, 98), 26, 46), 27, 101) in
  let s10 = run_case(p(c10_6, 28, 120), 10, 29, 1) in
  let c11_0 = p(p(p(p(s10, 0, 105), 1, 110), 2, 99), 3, 108) in
  let c11_1 = p(p(p(p(c11_0, 4, 117), 5, 100), 6, 101), 7, 32) in
  let c11_2 = p(p(p(p(c11_1, 8, 47), 9, 101), 10, 116), 11, 99) in
  let c11_3 = p(p(p(p(c11_2, 12, 47), 13, 110), 14, 116), 15, 112) in
  let c11_4 = p(p(p(p(c11_3, 16, 100), 17, 46), 18, 100), 19, 47) in
  let c11_5 = p(p(p(p(c11_4, 20, 97), 21, 46), 22, 99), 23, 111) in
  let s11 = run_case(p(p(c11_5, 24, 110), 25, 102), 11, 26, 1) in
  let c12_0 = p(p(p(p(s11, 0, 119), 1, 101), 2, 105), 3, 103) in
  let s12 = run_case(p(p(p(p(c12_0, 4, 104), 5, 116), 6, 32), 7, 50), 12, 8, 1) in
  let c13_0 = p(p(p(p(s12, 0, 116), 1, 114), 2, 117), 3, 115) in
  let s13 = run_case(p(p(p(c13_0, 4, 116), 5, 101), 6, 100), 13, 7, 1) in
  let c14_0 = p(p(p(p(s13, 0, 99), 1, 111), 2, 114), 3, 114) in
  let c14_1 = p(p(p(p(c14_0, 4, 101), 5, 99), 6, 116), 7, 105) in
  let c14_2 = p(p(p(p(c14_1, 8, 111), 9, 110), 10, 32), 11, 49) in
  let s14 = run_case(p(p(c14_2, 12, 48), 13, 48), 14, 14, 1) in
  let c15_0 = p(p(p(p(s14, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c15_1 = p(p(p(p(c15_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c15_2 = p(p(p(p(c15_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c15_3 = p(p(p(p(c15_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c15_4 = p(p(p(p(c15_3, 16, 10), 17, 114), 18, 116), 19, 97) in
  let c15_5 = p(p(p(p(c15_4, 20, 98), 21, 108), 22, 101), 23, 32) in
  run_case(p(c15_5, 24, 48), 15, 25, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c16_1 = p(p(p(p(c16_0, 4, 101), 5, 110), 6, 32), 7, 42) in
  let c16_2 = p(p(p(p(c16_1, 8, 13), 9, 10), 10, 114), 11, 116) in
  let c16_3 = p(p(p(p(c16_2, 12, 97), 13, 98), 14, 108), 15, 101) in
  let s16 = run_case(p(p(p(p(c16_3, 16, 32), 17, 49), 18, 13), 19, 10), 16, 20, 1) in
  let c17_0 = p(p(p(p(s16, 0, 99), 1, 111), 2, 110), 3, 115) in
  let c17_1 = p(p(p(p(c17_0, 4, 116), 5, 114), 6, 97), 7, 105) in
  let c17_2 = p(p(p(p(c17_1, 8, 110), 9, 116), 10, 32), 11, 102) in
  let c17_3 = p(p(p(p(c17_2, 12, 114), 13, 111), 14, 109), 15, 32) in
  let c17_4 = p(p(p(p(c17_3, 16, 97), 17, 10), 18, 32), 19, 115) in
  let c17_5 = p(p(p(p(c17_4, 20, 101), 21, 114), 22, 118), 23, 101) in
  let s17 = run_case(p(p(p(p(c17_5, 24, 114), 25, 32), 26, 115), 27, 49), 17, 28, 1) in
  let c18_0 = p(p(p(p(s17, 0, 99), 1, 111), 2, 110), 3, 115) in
  let c18_1 = p(p(p(p(c18_0, 4, 116), 5, 114), 6, 97), 7, 105) in
  let c18_2 = p(p(p(p(c18_1, 8, 110), 9, 116), 10, 115), 11, 32) in
  let c18_3 = p(p(p(p(c18_2, 12, 102), 13, 114), 14, 111), 15, 109) in
  let c18_4 = p(p(p(p(c18_3, 16, 32), 17, 98), 18, 10), 19, 32) in
  let c18_5 = p(p(p(p(c18_4, 20, 32), 21, 119), 22, 101), 23, 105) in
  let c18_6 = p(p(p(p(c18_5, 24, 103), 25, 104), 26, 116), 27, 32) in
  let s18 = run_case(p(c18_6, 28, 50), 18, 29, 1) in
  let c19_0 = p(p(p(p(s18, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c19_1 = p(p(p(p(c19_0, 4, 101), 5, 114), 6, 32), 7, 97) in
  let c19_2 = p(p(p(p(c19_1, 8, 46), 9, 101), 10, 120), 11, 97) in
  let c19_3 = p(p(p(p(c19_2, 12, 109), 13, 112), 14, 108), 15, 101) in
  let c19_4 = p(p(p(p(c19_3, 16, 10), 17, 115), 18, 101), 19, 114) in
  let c19_5 = p(p(p(p(c19_4, 20, 118), 21, 101), 22, 114), 23, 32) in
  let c19_6 = p(p(p(p(c19_5, 24, 98), 25, 46), 26, 101), 27, 120) in
  let c19_7 = p(p(p(p(c19_6, 28, 97), 29, 109), 30, 112), 31, 108) in
  let s19 = run_case(p(c19_7, 32, 101), 19, 33, 1) in
  let c20_0 = p(p(p(p(s19, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c20_1 = p(p(p(p(c20_0, 4, 101), 5, 114), 6, 115), 7, 32) in
  let c20_2 = p(p(p(p(c20_1, 8, 112), 9, 111), 10, 111), 11, 108) in
  let c20_3 = p(p(p(p(c20_2, 12, 49), 13, 10), 14, 115), 15, 101) in
  let c20_4 = p(p(p(p(c20_3, 16, 114), 17, 118), 18, 101), 19, 114) in
  let c20_5 = p(p(p(p(c20_4, 20, 115), 21, 32), 22, 112), 23, 111) in
  let s20 = run_case(p(p(p(c20_5, 24, 111), 25, 108), 26, 50), 20, 27, 1) in
  let c21_0 = p(p(p(p(s20, 0, 115), 1, 101), 2, 110), 3, 115) in
  let c21_1 = p(p(p(p(c21_0, 4, 111), 5, 114), 6, 32), 7, 117) in
  let c21_2 = p(p(p(p(c21_1, 8, 100), 9, 99), 10, 102), 11, 48) in
  let c21_3 = p(p(p(p(c21_2, 12, 10), 13, 115), 14, 101), 15, 110) in
  let c21_4 = p(p(p(p(c21_3, 16, 115), 17, 111), 18, 114), 19, 32) in
  let c21_5 = p(p(p(p(c21_4, 20, 110), 21, 109), 22, 101), 23, 97) in
  let s21 = run_case(p(c21_5, 24, 48), 21, 25, 1) in
  let c22_0 = p(p(p(p(s21, 0, 119), 1, 101), 2, 105), 3, 103) in
  let c22_1 = p(p(p(p(c22_0, 4, 104), 5, 116), 6, 32), 7, 49) in
  let c22_2 = p(p(p(p(c22_1, 8, 10), 9, 119), 10, 101), 11, 105) in
  let c22_3 = p(p(p(p(c22_2, 12, 103), 13, 104), 14, 116), 15, 32) in
  let s22 = run_case(p(c22_3, 16, 50), 22, 17, 1) in
  let c23_0 = p(p(p(p(s22, 0, 99), 1, 111), 2, 114), 3, 114) in
  let c23_1 = p(p(p(p(c23_0, 4, 101), 5, 99), 6, 116), 7, 105) in
  let c23_2 = p(p(p(p(c23_1, 8, 111), 9, 110), 10, 32), 11, 53) in
  let c23_3 = p(p(p(p(c23_2, 12, 10), 13, 99), 14, 111), 15, 114) in
  let c23_4 = p(p(p(p(c23_3, 16, 114), 17, 101), 18, 99), 19, 116) in
  let c23_5 = p(p(p(p(c23_4, 20, 105), 21, 111), 22, 110), 23, 32) in
  let s23 = run_case(p(p(c23_5, 24, 49), 25, 48), 23, 26, 1) in
  let c24_0 = p(p(p(p(s23, 0, 35), 1, 32), 2, 104), 3, 101) in
  let c24_1 = p(p(p(p(c24_0, 4, 97), 5, 100), 6, 101), 7, 114) in
  let c24_2 = p(p(p(p(c24_1, 8, 10), 9, 108), 10, 105), 11, 115) in
  let c24_3 = p(p(p(p(c24_2, 12, 116), 13, 101), 14, 110), 15, 32) in
  let c24_4 = p(p(p(p(c24_3, 16, 42), 17, 10), 18, 114), 19, 116) in
  let c24_5 = p(p(p(p(c24_4, 20, 97), 21, 98), 22, 108), 23, 101) in
  let s24 = run_case(p(p(p(c24_5, 24, 32), 25, 48), 26, 10), 24, 27, 1) in
  let c25_0 = p(p(p(p(s24, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c25_1 = p(p(p(p(c25_0, 4, 101), 5, 110), 6, 32), 7, 42) in
  let c25_2 = p(p(p(p(c25_1, 8, 10), 9, 35), 10, 32), 11, 99) in
  let c25_3 = p(p(p(p(c25_2, 12, 10), 13, 115), 14, 101), 15, 114) in
  let c25_4 = p(p(p(p(c25_3, 16, 118), 17, 101), 18, 114), 19, 32) in
  let c25_5 = p(p(p(p(c25_4, 20, 115), 21, 49), 22, 46), 23, 101) in
  let s25 = run_case(p(c25_5, 24, 120), 25, 25, 1) in
  let c26_0 = p(p(p(p(s25, 0, 105), 1, 110), 2, 99), 3, 108) in
  let c26_1 = p(p(p(p(c26_0, 4, 117), 5, 100), 6, 101), 7, 32) in
  let c26_2 = p(p(p(p(c26_1, 8, 47), 9, 101), 10, 116), 11, 99) in
  let c26_3 = p(p(p(p(c26_2, 12, 47), 13, 97), 14, 46), 15, 99) in
  let c26_4 = p(p(p(p(c26_3, 16, 111), 17, 110), 18, 102), 19, 10) in
  let c26_5 = p(p(p(p(c26_4, 20, 105), 21, 110), 22, 99), 23, 108) in
  let c26_6 = p(p(p(p(c26_5, 24, 117), 25, 100), 26, 101), 27, 32) in
  let c26_7 = p(p(p(p(c26_6, 28, 47), 29, 101), 30, 116), 31, 99) in
  let c26_8 = p(p(p(p(c26_7, 32, 47), 33, 98), 34, 46), 35, 99) in
  let s26 = run_case(p(p(p(c26_8, 36, 111), 37, 110), 38, 102), 26, 39, 1) in
  let c27_0 = p(p(p(p(s26, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c27_1 = p(p(p(p(c27_0, 4, 101), 5, 110), 6, 32), 7, 42) in
  let c27_2 = p(p(p(p(c27_1, 8, 10), 9, 10), 10, 10), 11, 114) in
  let c27_3 = p(p(p(p(c27_2, 12, 116), 13, 97), 14, 98), 15, 108) in
  let s27 = run_case(p(p(p(p(c27_3, 16, 101), 17, 32), 18, 50), 19, 10), 27, 20, 1) in
  let c28_0 = p(p(p(p(s27, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c28_1 = p(p(p(p(c28_0, 4, 111), 5, 119), 6, 110), 7, 32) in
  let s28 = run_case(p(p(p(c28_1, 8, 49), 9, 50), 10, 51), 28, 11, 0) in
  let c29_0 = p(p(p(p(s28, 0, 108), 1, 105), 2, 115), 3, 116) in
  run_case(p(p(c29_0, 4, 101), 5, 110), 29, 6, 0);

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 108), 1, 105), 2, 115), 3, 116) in
  let s30 = run_case(p(p(p(c30_0, 4, 101), 5, 110), 6, 10), 30, 7, 0) in
  let c31_0 = p(p(p(p(s30, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c31_1 = p(p(p(p(c31_0, 4, 101), 5, 110), 6, 32), 7, 35) in
  let s31 = run_case(p(p(p(p(c31_1, 8, 32), 9, 99), 10, 109), 11, 116), 31, 12, 0) in
  let c32_0 = p(p(p(p(s31, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c32_1 = p(p(p(p(c32_0, 4, 101), 5, 110), 6, 32), 7, 42) in
  let c32_2 = p(p(p(p(c32_1, 8, 10), 9, 108), 10, 105), 11, 115) in
  let c32_3 = p(p(p(p(c32_2, 12, 116), 13, 101), 14, 110), 15, 32) in
  let c32_4 = p(p(p(p(c32_3, 16, 49), 17, 50), 18, 55), 19, 46) in
  let c32_5 = p(p(p(p(c32_4, 20, 48), 21, 46), 22, 48), 23, 46) in
  let s32 = run_case(p(c32_5, 24, 49), 32, 25, 0) in
  let c33_0 = p(p(p(p(s32, 0, 114), 1, 116), 2, 97), 3, 98) in
  let c33_1 = p(p(p(p(c33_0, 4, 108), 5, 101), 6, 32), 7, 48) in
  let c33_2 = p(p(p(p(c33_1, 8, 10), 9, 114), 10, 116), 11, 97) in
  let c33_3 = p(p(p(p(c33_2, 12, 98), 13, 108), 14, 101), 15, 32) in
  let s33 = run_case(p(c33_3, 16, 49), 33, 17, 0) in
  let c34_0 = p(p(p(p(s33, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c34_1 = p(p(p(p(c34_0, 4, 101), 5, 110), 6, 32), 7, 42) in
  let c34_2 = p(p(p(p(c34_1, 8, 13), 9, 10), 10, 108), 11, 105) in
  let c34_3 = p(p(p(p(c34_2, 12, 115), 13, 116), 14, 101), 15, 110) in
  let c34_4 = p(p(p(p(c34_3, 16, 32), 17, 49), 18, 50), 19, 55) in
  let c34_5 = p(p(p(p(c34_4, 20, 46), 21, 48), 22, 46), 23, 48) in
  let s34 = run_case(p(p(p(p(c34_5, 24, 46), 25, 49), 26, 13), 27, 10), 34, 28, 0) in
  let c35_0 = p(p(p(p(s34, 0, 114), 1, 116), 2, 97), 3, 98) in
  let c35_1 = p(p(p(p(c35_0, 4, 108), 5, 101), 6, 32), 7, 48) in
  let c35_2 = p(p(p(p(c35_1, 8, 10), 9, 115), 10, 101), 11, 114) in
  let c35_3 = p(p(p(p(c35_2, 12, 118), 13, 101), 14, 114), 15, 32) in
  let c35_4 = p(p(p(p(c35_3, 16, 115), 17, 49), 18, 10), 19, 114) in
  let c35_5 = p(p(p(p(c35_4, 20, 116), 21, 97), 22, 98), 23, 108) in
  let s35 = run_case(p(p(p(c35_5, 24, 101), 25, 32), 26, 49), 35, 27, 0) in
  let c36_0 = p(p(p(p(s35, 0, 32), 1, 115), 2, 101), 3, 114) in
  let c36_1 = p(p(p(p(c36_0, 4, 118), 5, 101), 6, 114), 7, 32) in
  let c36_2 = p(p(p(p(c36_1, 8, 115), 9, 49), 10, 46), 11, 101) in
  let s36 = run_case(p(c36_2, 12, 120), 36, 13, 0) in
  let c37_0 = p(p(p(p(s36, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c37_1 = p(p(p(p(c37_0, 4, 101), 5, 110), 6, 120), 7, 32) in
  let s37 = run_case(p(c37_1, 8, 42), 37, 9, 0) in
  let c38_0 = p(p(p(p(s37, 0, 108), 1, 105), 2, 115), 3, 116) in
  let s38 = run_case(p(p(p(p(c38_0, 4, 101), 5, 110), 6, 0), 7, 42), 38, 8, 0) in
  let c39_0 = p(p(p(p(s38, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c39_1 = p(p(p(p(c39_0, 4, 101), 5, 114), 6, 32), 7, 115) in
  let s39 = run_case(p(p(c39_1, 8, 49), 9, 7), 39, 10, 0) in
  let c40_0 = p(p(p(p(s39, 0, 116), 1, 114), 2, 117), 3, 115) in
  let s40 = run_case(p(p(p(p(c40_0, 4, 116), 5, 101), 6, 100), 7, 27), 40, 8, 0) in
  let c41_0 = p(p(p(p(s40, 0, 116), 1, 114), 2, 117), 3, 115) in
  let s41 = run_case(p(p(p(p(c41_0, 4, 116), 5, 101), 6, 100), 7, 127), 41, 8, 0) in
  let c42_0 = p(p(p(p(s41, 0, 108), 1, 105), 2, 115), 3, 116) in
  let s42 = run_case(p(p(p(p(c42_0, 4, 101), 5, 110), 6, 9), 7, 42), 42, 8, 0) in
  let c43_0 = p(p(p(p(s42, 0, 49), 1, 50), 2, 51), 3, 98) in
  run_case(p(p(c43_0, 4, 97), 5, 100), 43, 6, 0);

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
  wr(s10, 7943, 1330533425);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
