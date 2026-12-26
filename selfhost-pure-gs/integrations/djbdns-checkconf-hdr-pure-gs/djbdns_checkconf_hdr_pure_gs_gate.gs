fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = c == 95 ? 1 : ((is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0);
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 4 && h == 3506402 ? 0 :
  len == 2 && h == 3367 ? 1 :
  len == 6 && h == 428667183 ? 2 :
  len == 9 && h == 521076355 ? 3 :
  len == 11 && h == 43436017 ? 4 :
  len == 7 && h == 375768426 ? 5 :
  len == 9 && h == 520932980 ? 6 :
  len == 3 && h == 115792 ? 7 :
  len == 3 && h == 102338 ? 8 :
  len == 4 && h == 3526257 ? 9 :
  len == 6 && h == 513272521 ? 10 :
  len == 8 && h == 179269327 ? 11 :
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
  let c0_0 = p(p(p(p(s, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c0_1 = p(p(p(p(c0_0, 4, 32), 5, 47), 6, 101), 7, 116) in
  let c0_2 = p(p(p(p(c0_1, 8, 99), 9, 47), 10, 100), 11, 110) in
  let c0_3 = p(p(p(p(c0_2, 12, 115), 13, 99), 14, 97), 15, 99) in
  let c0_4 = p(p(p(p(c0_3, 16, 104), 17, 101), 18, 47), 19, 114) in
  let s0 = run_case(p(p(p(p(c0_4, 20, 111), 21, 111), 22, 116), 23, 10), 0, 24, 1) in
  let c1_0 = p(p(p(p(s0, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c1_1 = p(p(p(p(c1_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c1_2 = p(p(p(p(c1_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s1 = run_case(p(c1_2, 12, 10), 1, 13, 1) in
  let c2_0 = p(p(p(p(s1, 0, 105), 1, 112), 2, 115), 3, 101) in
  let c2_1 = p(p(p(p(c2_0, 4, 110), 5, 100), 6, 32), 7, 48) in
  let c2_2 = p(p(p(p(c2_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let s2 = run_case(p(p(p(c2_2, 12, 46), 13, 48), 14, 10), 2, 15, 1) in
  let c3_0 = p(p(p(p(s2, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c3_1 = p(p(p(p(c3_0, 4, 101), 5, 115), 6, 105), 7, 122) in
  let c3_2 = p(p(p(p(c3_1, 8, 101), 9, 32), 10, 49), 11, 48) in
  let c3_3 = p(p(p(p(c3_2, 12, 48), 13, 48), 14, 48), 15, 48) in
  let s3 = run_case(p(p(c3_3, 16, 48), 17, 10), 3, 18, 1) in
  let c4_0 = p(p(p(p(s3, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c4_1 = p(p(p(p(c4_0, 4, 97), 5, 114), 6, 100), 7, 111) in
  let c4_2 = p(p(p(p(c4_1, 8, 110), 9, 108), 10, 121), 11, 32) in
  let s4 = run_case(p(p(c4_2, 12, 49), 13, 10), 4, 14, 1) in
  let c5_0 = p(p(p(p(s4, 0, 104), 1, 105), 2, 100), 3, 101) in
  let c5_1 = p(p(p(p(c5_0, 4, 116), 5, 116), 6, 108), 7, 32) in
  let s5 = run_case(p(p(c5_1, 8, 48), 9, 10), 5, 10, 1) in
  let c6_0 = p(p(p(p(s5, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c6_1 = p(p(p(p(c6_0, 4, 101), 5, 110), 6, 111), 7, 116) in
  let s6 = run_case(p(p(p(p(c6_1, 8, 101), 9, 32), 10, 48), 11, 10), 6, 12, 1) in
  let c7_0 = p(p(p(p(s6, 0, 117), 1, 105), 2, 100), 3, 32) in
  let c7_1 = p(p(p(p(c7_0, 4, 49), 5, 48), 6, 48), 7, 48) in
  let s7 = run_case(p(c7_1, 8, 10), 7, 9, 1) in
  let c8_0 = p(p(p(p(s7, 0, 103), 1, 105), 2, 100), 3, 32) in
  let c8_1 = p(p(p(p(c8_0, 4, 49), 5, 48), 6, 48), 7, 48) in
  let s8 = run_case(p(c8_1, 8, 10), 8, 9, 1) in
  let c9_0 = p(p(p(p(s8, 0, 115), 1, 101), 2, 101), 3, 100) in
  let c9_1 = p(p(p(p(c9_0, 4, 32), 5, 49), 6, 50), 7, 51) in
  let s9 = run_case(p(p(p(c9_1, 8, 52), 9, 53), 10, 10), 9, 11, 1) in
  let c10_0 = p(p(p(p(s9, 0, 108), 1, 111), 2, 103), 3, 100) in
  let c10_1 = p(p(p(p(c10_0, 4, 105), 5, 114), 6, 32), 7, 47) in
  let c10_2 = p(p(p(p(c10_1, 8, 118), 9, 97), 10, 114), 11, 47) in
  let c10_3 = p(p(p(p(c10_2, 12, 108), 13, 111), 14, 103), 15, 47) in
  let c10_4 = p(p(p(p(c10_3, 16, 100), 17, 110), 18, 115), 19, 99) in
  let c10_5 = p(p(p(p(c10_4, 20, 97), 21, 99), 22, 104), 23, 101) in
  let s10 = run_case(p(c10_5, 24, 10), 10, 25, 1) in
  let c11_0 = p(p(p(p(s10, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c11_1 = p(p(p(p(c11_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c11_2 = p(p(p(p(c11_1, 8, 32), 9, 47), 10, 115), 11, 101) in
  let c11_3 = p(p(p(p(c11_2, 12, 114), 13, 118), 14, 105), 15, 99) in
  let c11_4 = p(p(p(p(c11_3, 16, 101), 17, 47), 18, 100), 19, 110) in
  let c11_5 = p(p(p(p(c11_4, 20, 115), 21, 99), 22, 97), 23, 99) in
  let s11 = run_case(p(p(p(c11_5, 24, 104), 25, 101), 26, 10), 11, 27, 1) in
  let c12_0 = p(p(p(p(s11, 0, 35), 1, 32), 2, 99), 3, 111) in
  let c12_1 = p(p(p(p(c12_0, 4, 109), 5, 109), 6, 101), 7, 110) in
  let c12_2 = p(p(p(p(c12_1, 8, 116), 9, 10), 10, 114), 11, 111) in
  let c12_3 = p(p(p(p(c12_2, 12, 111), 13, 116), 14, 32), 15, 47) in
  let c12_4 = p(p(p(p(c12_3, 16, 101), 17, 116), 18, 99), 19, 47) in
  let c12_5 = p(p(p(p(c12_4, 20, 100), 21, 110), 22, 115), 23, 99) in
  let c12_6 = p(p(p(p(c12_5, 24, 97), 25, 99), 26, 104), 27, 101) in
  let s12 = run_case(p(c12_6, 28, 10), 12, 29, 1) in
  let c13_0 = p(p(p(p(s12, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c13_1 = p(p(p(p(c13_0, 4, 32), 5, 47), 6, 101), 7, 116) in
  let c13_2 = p(p(p(p(c13_1, 8, 99), 9, 47), 10, 100), 11, 110) in
  let c13_3 = p(p(p(p(c13_2, 12, 115), 13, 99), 14, 97), 15, 99) in
  let c13_4 = p(p(p(p(c13_3, 16, 104), 17, 101), 18, 13), 19, 10) in
  let c13_5 = p(p(p(p(c13_4, 20, 105), 21, 112), 22, 115), 23, 101) in
  let c13_6 = p(p(p(p(c13_5, 24, 110), 25, 100), 26, 32), 27, 48) in
  let c13_7 = p(p(p(p(c13_6, 28, 46), 29, 48), 30, 46), 31, 48) in
  let s13 = run_case(p(p(p(p(c13_7, 32, 46), 33, 48), 34, 13), 35, 10), 13, 36, 1) in
  let c14_0 = p(p(p(p(s13, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c14_1 = p(p(p(p(c14_0, 4, 32), 5, 47), 6, 101), 7, 116) in
  let c14_2 = p(p(p(p(c14_1, 8, 99), 9, 47), 10, 100), 11, 110) in
  let c14_3 = p(p(p(p(c14_2, 12, 115), 13, 99), 14, 97), 15, 99) in
  let c14_4 = p(p(p(p(c14_3, 16, 104), 17, 101), 18, 10), 19, 10) in
  let c14_5 = p(p(p(p(c14_4, 20, 105), 21, 112), 22, 32), 23, 49) in
  let c14_6 = p(p(p(p(c14_5, 24, 50), 25, 55), 26, 46), 27, 48) in
  let c14_7 = p(p(p(p(c14_6, 28, 46), 29, 48), 30, 46), 31, 49) in
  let s14 = run_case(p(c14_7, 32, 10), 14, 33, 1) in
  run_case(p(p(p(s14, 0, 105), 1, 112), 2, 10), 15, 3, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c16_1 = p(p(p(p(c16_0, 4, 111), 5, 119), 6, 110), 7, 95) in
  let c16_2 = p(p(p(p(c16_1, 8, 107), 9, 101), 10, 121), 11, 32) in
  let s16 = run_case(p(p(c16_2, 12, 49), 13, 10), 16, 14, 0) in
  let c17_0 = p(p(p(p(s16, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c17_1 = p(p(p(p(c17_0, 4, 32), 5, 47), 6, 97), 7, 10) in
  let c17_2 = p(p(p(p(c17_1, 8, 114), 9, 111), 10, 111), 11, 116) in
  let s17 = run_case(p(p(p(p(c17_2, 12, 32), 13, 47), 14, 98), 15, 10), 17, 16, 0) in
  let c18_0 = p(p(p(p(s17, 0, 105), 1, 112), 2, 115), 3, 101) in
  let c18_1 = p(p(p(p(c18_0, 4, 110), 5, 100), 6, 32), 7, 48) in
  let c18_2 = p(p(p(p(c18_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let c18_3 = p(p(p(p(c18_2, 12, 46), 13, 48), 14, 10), 15, 105) in
  let c18_4 = p(p(p(p(c18_3, 16, 112), 17, 115), 18, 101), 19, 110) in
  let c18_5 = p(p(p(p(c18_4, 20, 100), 21, 32), 22, 49), 23, 50) in
  let c18_6 = p(p(p(p(c18_5, 24, 55), 25, 46), 26, 48), 27, 46) in
  let s18 = run_case(p(p(p(p(c18_6, 28, 48), 29, 46), 30, 49), 31, 10), 18, 32, 0) in
  let c19_0 = p(p(p(p(s18, 0, 114), 1, 111), 2, 111), 3, 116) in
  let s19 = run_case(p(c19_0, 4, 10), 19, 5, 0) in
  let c20_0 = p(p(p(p(s19, 0, 114), 1, 111), 2, 111), 3, 116) in
  let s20 = run_case(p(p(p(p(c20_0, 4, 32), 5, 32), 6, 32), 7, 10), 20, 8, 0) in
  let c21_0 = p(p(p(p(s20, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c21_1 = p(p(p(p(c21_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c21_2 = p(p(p(p(c21_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c21_3 = p(p(p(p(c21_2, 12, 13), 13, 98), 14, 97), 15, 100) in
  let s21 = run_case(p(c21_3, 16, 10), 21, 17, 0) in
  let c22_0 = p(p(p(p(s21, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c22_1 = p(p(p(p(c22_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c22_2 = p(p(p(p(c22_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s22 = run_case(p(p(c22_2, 12, 1), 13, 10), 22, 14, 0) in
  let c23_0 = p(p(p(p(s22, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c23_1 = p(p(p(p(c23_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c23_2 = p(p(p(p(c23_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s23 = run_case(p(p(c23_2, 12, 127), 13, 10), 23, 14, 0) in
  let c24_0 = p(p(p(p(s23, 0, 59), 1, 32), 2, 115), 3, 101) in
  let c24_1 = p(p(p(p(c24_0, 4, 109), 5, 105), 6, 99), 7, 111) in
  let c24_2 = p(p(p(p(c24_1, 8, 108), 9, 111), 10, 110), 11, 32) in
  let c24_3 = p(p(p(p(c24_2, 12, 99), 13, 111), 14, 109), 15, 109) in
  let s24 = run_case(p(p(p(p(c24_3, 16, 101), 17, 110), 18, 116), 19, 10), 24, 20, 0) in
  let c25_0 = p(p(p(p(s24, 0, 32), 1, 114), 2, 111), 3, 111) in
  let c25_1 = p(p(p(p(c25_0, 4, 116), 5, 32), 6, 47), 7, 101) in
  let c25_2 = p(p(p(p(c25_1, 8, 116), 9, 99), 10, 47), 11, 100) in
  let c25_3 = p(p(p(p(c25_2, 12, 110), 13, 115), 14, 99), 15, 97) in
  let s25 = run_case(p(p(p(p(c25_3, 16, 99), 17, 104), 18, 101), 19, 10), 25, 20, 0) in
  let c26_0 = p(p(p(p(s25, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c26_1 = p(p(p(p(c26_0, 4, 32), 5, 47), 6, 101), 7, 116) in
  let c26_2 = p(p(p(p(c26_1, 8, 99), 9, 47), 10, 100), 11, 110) in
  let c26_3 = p(p(p(p(c26_2, 12, 115), 13, 99), 14, 97), 15, 99) in
  let c26_4 = p(p(p(p(c26_3, 16, 104), 17, 101), 18, 10), 19, 35) in
  let c26_5 = p(p(p(p(c26_4, 20, 32), 21, 109), 22, 105), 23, 100) in
  let c26_6 = p(p(p(p(c26_5, 24, 10), 25, 105), 26, 112), 27, 115) in
  let c26_7 = p(p(p(p(c26_6, 28, 101), 29, 110), 30, 100), 31, 32) in
  let c26_8 = p(p(p(p(c26_7, 32, 48), 33, 46), 34, 48), 35, 46) in
  let s26 = run_case(p(p(p(p(c26_8, 36, 48), 37, 46), 38, 48), 39, 10), 26, 40, 1) in
  let c27_0 = p(p(p(p(s26, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c27_1 = p(p(p(p(c27_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c27_2 = p(p(p(p(c27_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c27_3 = p(p(p(p(c27_2, 12, 10), 13, 105), 14, 112), 15, 32) in
  let c27_4 = p(p(p(p(c27_3, 16, 49), 17, 48), 18, 46), 19, 48) in
  let c27_5 = p(p(p(p(c27_4, 20, 46), 21, 48), 22, 46), 23, 49) in
  let s27 = run_case(p(c27_5, 24, 10), 27, 25, 1) in
  let c28_0 = p(p(p(p(s27, 0, 117), 1, 105), 2, 100), 3, 32) in
  let c28_1 = p(p(p(p(c28_0, 4, 49), 5, 48), 6, 49), 7, 10) in
  let c28_2 = p(p(p(p(c28_1, 8, 103), 9, 105), 10, 100), 11, 32) in
  let s28 = run_case(p(p(p(p(c28_2, 12, 49), 13, 48), 14, 49), 15, 10), 28, 16, 1) in
  let c29_0 = p(p(p(p(s28, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c29_1 = p(p(p(p(c29_0, 4, 101), 5, 115), 6, 105), 7, 122) in
  let c29_2 = p(p(p(p(c29_1, 8, 101), 9, 32), 10, 50), 11, 48) in
  let c29_3 = p(p(p(p(c29_2, 12, 48), 13, 48), 14, 48), 15, 48) in
  let c29_4 = p(p(p(p(c29_3, 16, 48), 17, 10), 18, 102), 19, 111) in
  let c29_5 = p(p(p(p(c29_4, 20, 114), 21, 119), 22, 97), 23, 114) in
  let c29_6 = p(p(p(p(c29_5, 24, 100), 25, 111), 26, 110), 27, 108) in
  run_case(p(p(p(p(c29_6, 28, 121), 29, 32), 30, 49), 31, 10), 29, 32, 1);

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 108), 1, 111), 2, 103), 3, 100) in
  let c30_1 = p(p(p(p(c30_0, 4, 105), 5, 114), 6, 32), 7, 47) in
  let c30_2 = p(p(p(p(c30_1, 8, 118), 9, 97), 10, 114), 11, 47) in
  let c30_3 = p(p(p(p(c30_2, 12, 108), 13, 111), 14, 103), 15, 10) in
  let c30_4 = p(p(p(p(c30_3, 16, 100), 17, 97), 18, 116), 19, 97) in
  let c30_5 = p(p(p(p(c30_4, 20, 112), 21, 97), 22, 116), 23, 104) in
  let c30_6 = p(p(p(p(c30_5, 24, 32), 25, 47), 26, 115), 27, 101) in
  let c30_7 = p(p(p(p(c30_6, 28, 114), 29, 118), 30, 105), 31, 99) in
  let c30_8 = p(p(p(p(c30_7, 32, 101), 33, 10), 34, 115), 35, 101) in
  let c30_9 = p(p(p(p(c30_8, 36, 101), 37, 100), 38, 32), 39, 57) in
  let s30 = run_case(p(p(c30_9, 40, 57), 41, 10), 30, 42, 1) in
  let c31_0 = p(p(p(p(s30, 0, 10), 1, 35), 2, 32), 3, 111) in
  let c31_1 = p(p(p(p(c31_0, 4, 110), 5, 108), 6, 121), 7, 32) in
  let c31_2 = p(p(p(p(c31_1, 8, 99), 9, 111), 10, 109), 11, 109) in
  let s31 = run_case(p(p(p(p(c31_2, 12, 101), 13, 110), 14, 116), 15, 10), 31, 16, 0) in
  let c32_0 = p(p(p(p(s31, 0, 13), 1, 10), 2, 35), 3, 32) in
  let c32_1 = p(p(p(p(c32_0, 4, 99), 5, 114), 6, 108), 7, 102) in
  let c32_2 = p(p(p(p(c32_1, 8, 32), 9, 99), 10, 111), 11, 109) in
  let c32_3 = p(p(p(p(c32_2, 12, 109), 13, 101), 14, 110), 15, 116) in
  let s32 = run_case(p(p(c32_3, 16, 13), 17, 10), 32, 18, 0) in
  let s33 = run_case(s32, 33, 0, 0) in
  let c34_0 = p(p(p(p(s33, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c34_1 = p(p(p(p(c34_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let s34 = run_case(p(p(p(p(c34_1, 8, 46), 9, 48), 10, 46), 11, 49), 34, 12, 1) in
  let c35_0 = p(p(p(p(s34, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c35_1 = p(p(p(p(c35_0, 4, 32), 5, 47), 6, 115), 7, 101) in
  let c35_2 = p(p(p(p(c35_1, 8, 114), 9, 118), 10, 105), 11, 99) in
  let c35_3 = p(p(p(p(c35_2, 12, 101), 13, 47), 14, 116), 15, 105) in
  let c35_4 = p(p(p(p(c35_3, 16, 110), 17, 121), 18, 100), 19, 110) in
  let s35 = run_case(p(c35_4, 20, 115), 35, 21, 1) in
  let s36 = run_case(p(p(p(p(s35, 0, 114), 1, 111), 2, 111), 3, 116), 36, 4, 0) in
  let c37_0 = p(p(p(p(s36, 0, 98), 1, 97), 2, 100), 3, 107) in
  let c37_1 = p(p(p(p(c37_0, 4, 101), 5, 121), 6, 32), 7, 118) in
  let c37_2 = p(p(p(p(c37_1, 8, 97), 9, 108), 10, 117), 11, 101) in
  let s37 = run_case(p(c37_2, 12, 10), 37, 13, 0) in
  let c38_0 = p(p(p(p(s37, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c38_1 = p(p(p(p(c38_0, 4, 32), 5, 47), 6, 97), 7, 10) in
  let c38_2 = p(p(p(p(c38_1, 8, 105), 9, 112), 10, 32), 11, 49) in
  let c38_3 = p(p(p(p(c38_2, 12, 50), 13, 55), 14, 46), 15, 48) in
  let c38_4 = p(p(p(p(c38_3, 16, 46), 17, 48), 18, 46), 19, 49) in
  let c38_5 = p(p(p(p(c38_4, 20, 10), 21, 114), 22, 111), 23, 111) in
  let c38_6 = p(p(p(p(c38_5, 24, 116), 25, 32), 26, 47), 27, 98) in
  let s38 = run_case(p(c38_6, 28, 10), 38, 29, 0) in
  let c39_0 = p(p(p(p(s38, 0, 105), 1, 112), 2, 115), 3, 101) in
  let c39_1 = p(p(p(p(c39_0, 4, 110), 5, 100), 6, 32), 7, 48) in
  let c39_2 = p(p(p(p(c39_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let c39_3 = p(p(p(p(c39_2, 12, 46), 13, 48), 14, 10), 15, 117) in
  let c39_4 = p(p(p(p(c39_3, 16, 105), 17, 100), 18, 32), 19, 49) in
  let c39_5 = p(p(p(p(c39_4, 20, 48), 21, 48), 22, 10), 23, 105) in
  let c39_6 = p(p(p(p(c39_5, 24, 112), 25, 115), 26, 101), 27, 110) in
  let c39_7 = p(p(p(p(c39_6, 28, 100), 29, 32), 30, 49), 31, 46) in
  let c39_8 = p(p(p(p(c39_7, 32, 49), 33, 46), 34, 49), 35, 46) in
  let s39 = run_case(p(p(c39_8, 36, 49), 37, 10), 39, 38, 0) in
  let c40_0 = p(p(p(p(s39, 0, 104), 1, 105), 2, 100), 3, 101) in
  let c40_1 = p(p(p(p(c40_0, 4, 116), 5, 116), 6, 108), 7, 32) in
  let c40_2 = p(p(p(p(c40_1, 8, 49), 9, 10), 10, 99), 11, 97) in
  let c40_3 = p(p(p(p(c40_2, 12, 99), 13, 104), 14, 101), 15, 110) in
  let c40_4 = p(p(p(p(c40_3, 16, 111), 17, 116), 18, 101), 19, 32) in
  let s40 = run_case(p(p(c40_4, 20, 49), 21, 10), 40, 22, 1) in
  let c41_0 = p(p(p(p(s40, 0, 117), 1, 105), 2, 100), 3, 32) in
  let c41_1 = p(p(p(p(c41_0, 4, 49), 5, 48), 6, 48), 7, 13) in
  let c41_2 = p(p(p(p(c41_1, 8, 10), 9, 103), 10, 105), 11, 100) in
  let c41_3 = p(p(p(p(c41_2, 12, 32), 13, 49), 14, 48), 15, 48) in
  let s41 = run_case(p(p(c41_3, 16, 13), 17, 10), 41, 18, 1) in
  let c42_0 = p(p(p(p(s41, 0, 105), 1, 112), 2, 0), 3, 49) in
  let s42 = run_case(p(c42_0, 4, 10), 42, 5, 0) in
  let c43_0 = p(p(p(p(s42, 0, 105), 1, 112), 2, 27), 3, 49) in
  run_case(p(c43_0, 4, 10), 43, 5, 0);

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
  wr(s10, 7943, 1145717553);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
