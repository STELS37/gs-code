fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 4 && h == 3446913 ? 0 :
  len == 14 && h == 508220910 ? 1 :
  len == 10 && h == 519746412 ? 2 :
  len == 9 && h == 502623545 ? 3 :
  len == 15 && h == 345205226 ? 4 :
  len == 13 && h == 388511966 ? 5 :
  len == 10 && h == 226993540 ? 6 :
  len == 6 && h == 167915331 ? 7 :
  len == 7 && h == 462920692 ? 8 :
  len == 9 && h == 349192997 ? 9 :
  len == 11 && h == 291011888 ? 10 :
  len == 11 && h == 226286045 ? 11 :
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
  let c0_0 = p(p(p(p(s, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c0_1 = p(p(p(p(c0_0, 4, 32), 5, 53), 6, 51), 7, 53) in
  let s0 = run_case(p(p(c0_1, 8, 51), 9, 10), 0, 10, 1) in
  let c1_0 = p(p(p(p(s0, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c1_1 = p(p(p(p(c1_0, 4, 101), 5, 110), 6, 45), 7, 97) in
  let c1_2 = p(p(p(p(c1_1, 8, 100), 9, 100), 10, 114), 11, 101) in
  let c1_3 = p(p(p(p(c1_2, 12, 115), 13, 115), 14, 32), 15, 49) in
  let c1_4 = p(p(p(p(c1_3, 16, 50), 17, 55), 18, 46), 19, 48) in
  let c1_5 = p(p(p(p(c1_4, 20, 46), 21, 48), 22, 46), 23, 49) in
  let s1 = run_case(p(c1_5, 24, 10), 1, 25, 1) in
  let c2_0 = p(p(p(p(s1, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c2_1 = p(p(p(p(c2_0, 4, 101), 5, 45), 6, 115), 7, 105) in
  let c2_2 = p(p(p(p(c2_1, 8, 122), 9, 101), 10, 32), 11, 49) in
  let s2 = run_case(p(p(p(p(c2_2, 12, 48), 13, 48), 14, 48), 15, 10), 2, 16, 1) in
  let c3_0 = p(p(p(p(s2, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c3_1 = p(p(p(p(c3_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c3_2 = p(p(p(p(c3_1, 8, 101), 9, 32), 10, 101), 11, 116) in
  let s3 = run_case(p(p(p(c3_2, 12, 104), 13, 48), 14, 10), 3, 15, 1) in
  let c4_0 = p(p(p(p(s3, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c4_1 = p(p(p(p(c4_0, 4, 45), 5, 105), 6, 110), 7, 116) in
  let c4_2 = p(p(p(p(c4_1, 8, 101), 9, 114), 10, 102), 11, 97) in
  let c4_3 = p(p(p(p(c4_2, 12, 99), 13, 101), 14, 115), 15, 32) in
  let s4 = run_case(p(p(p(p(c4_3, 16, 121), 17, 101), 18, 115), 19, 10), 4, 20, 1) in
  let c5_0 = p(p(p(p(s4, 0, 100), 1, 111), 2, 109), 3, 97) in
  let c5_1 = p(p(p(p(c5_0, 4, 105), 5, 110), 6, 45), 7, 110) in
  let c5_2 = p(p(p(p(c5_1, 8, 101), 9, 101), 10, 100), 11, 101) in
  let c5_3 = p(p(p(p(c5_2, 12, 100), 13, 32), 14, 121), 15, 101) in
  let s5 = run_case(p(p(c5_3, 16, 115), 17, 10), 5, 18, 1) in
  let c6_0 = p(p(p(p(s5, 0, 98), 1, 111), 2, 103), 3, 117) in
  let c6_1 = p(p(p(p(c6_0, 4, 115), 5, 45), 6, 112), 7, 114) in
  let c6_2 = p(p(p(p(c6_1, 8, 105), 9, 118), 10, 32), 11, 121) in
  let s6 = run_case(p(p(p(c6_2, 12, 101), 13, 115), 14, 10), 6, 15, 1) in
  let c7_0 = p(p(p(p(s6, 0, 115), 1, 101), 2, 114), 3, 118) in
  let c7_1 = p(p(p(p(c7_0, 4, 101), 5, 114), 6, 32), 7, 49) in
  let c7_2 = p(p(p(p(c7_1, 8, 46), 9, 49), 10, 46), 11, 49) in
  let s7 = run_case(p(p(p(c7_2, 12, 46), 13, 49), 14, 10), 7, 15, 1) in
  let c8_0 = p(p(p(p(s7, 0, 97), 1, 100), 2, 100), 3, 114) in
  let c8_1 = p(p(p(p(c8_0, 4, 101), 5, 115), 6, 115), 7, 32) in
  let c8_2 = p(p(p(p(c8_1, 8, 47), 9, 108), 10, 111), 11, 99) in
  let c8_3 = p(p(p(p(c8_2, 12, 97), 13, 108), 14, 47), 15, 49) in
  let c8_4 = p(p(p(p(c8_3, 16, 50), 17, 55), 18, 46), 19, 48) in
  let c8_5 = p(p(p(p(c8_4, 20, 46), 21, 48), 22, 46), 23, 49) in
  let s8 = run_case(p(c8_5, 24, 10), 8, 25, 1) in
  let c9_0 = p(p(p(p(s8, 0, 110), 1, 111), 2, 45), 3, 114) in
  let c9_1 = p(p(p(p(c9_0, 4, 101), 5, 115), 6, 111), 7, 108) in
  let c9_2 = p(p(p(p(c9_1, 8, 118), 9, 32), 10, 121), 11, 101) in
  let s9 = run_case(p(p(c9_2, 12, 115), 13, 10), 9, 14, 1) in
  let c10_0 = p(p(p(p(s9, 0, 114), 1, 101), 2, 115), 3, 111) in
  let c10_1 = p(p(p(p(c10_0, 4, 108), 5, 118), 6, 45), 7, 102) in
  let c10_2 = p(p(p(p(c10_1, 8, 105), 9, 108), 10, 101), 11, 32) in
  let c10_3 = p(p(p(p(c10_2, 12, 47), 13, 101), 14, 116), 15, 99) in
  let c10_4 = p(p(p(p(c10_3, 16, 47), 17, 114), 18, 101), 19, 115) in
  let c10_5 = p(p(p(p(c10_4, 20, 111), 21, 108), 22, 118), 23, 46) in
  let c10_6 = p(p(p(p(c10_5, 24, 99), 25, 111), 26, 110), 27, 102) in
  let s10 = run_case(p(c10_6, 28, 10), 10, 29, 1) in
  let c11_0 = p(p(p(p(s10, 0, 108), 1, 111), 2, 103), 3, 45) in
  let c11_1 = p(p(p(p(c11_0, 4, 113), 5, 117), 6, 101), 7, 114) in
  let c11_2 = p(p(p(p(c11_1, 8, 105), 9, 101), 10, 115), 11, 32) in
  let s11 = run_case(p(p(p(p(c11_2, 12, 121), 13, 101), 14, 115), 15, 10), 11, 16, 1) in
  let c12_0 = p(p(p(p(s11, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c12_1 = p(p(p(p(c12_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c12_2 = p(p(p(p(c12_1, 8, 99), 9, 97), 10, 99), 11, 104) in
  let c12_3 = p(p(p(p(c12_2, 12, 101), 13, 45), 14, 115), 15, 105) in
  let c12_4 = p(p(p(p(c12_3, 16, 122), 17, 101), 18, 32), 19, 53) in
  let c12_5 = p(p(p(p(c12_4, 20, 48), 21, 48), 22, 10), 23, 105) in
  let c12_6 = p(p(p(p(c12_5, 24, 110), 25, 116), 26, 101), 27, 114) in
  let c12_7 = p(p(p(p(c12_6, 28, 102), 29, 97), 30, 99), 31, 101) in
  let s12 = run_case(p(p(p(p(c12_7, 32, 32), 33, 108), 34, 111), 35, 10), 12, 36, 1) in
  let c13_0 = p(p(p(p(s12, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c13_1 = p(p(p(p(c13_0, 4, 32), 5, 53), 6, 51), 7, 13) in
  let c13_2 = p(p(p(p(c13_1, 8, 10), 9, 99), 10, 97), 11, 99) in
  let c13_3 = p(p(p(p(c13_2, 12, 104), 13, 101), 14, 45), 15, 115) in
  let c13_4 = p(p(p(p(c13_3, 16, 105), 17, 122), 18, 101), 19, 32) in
  let c13_5 = p(p(p(p(c13_4, 20, 50), 21, 48), 22, 48), 23, 13) in
  let s13 = run_case(p(c13_5, 24, 10), 13, 25, 1) in
  let c14_0 = p(p(p(p(s13, 0, 35), 1, 32), 2, 100), 3, 110) in
  let c14_1 = p(p(p(p(c14_0, 4, 115), 5, 109), 6, 97), 7, 115) in
  let c14_2 = p(p(p(p(c14_1, 8, 113), 9, 32), 10, 99), 11, 111) in
  let c14_3 = p(p(p(p(c14_2, 12, 110), 13, 102), 14, 105), 15, 103) in
  let c14_4 = p(p(p(p(c14_3, 16, 10), 17, 112), 18, 111), 19, 114) in
  let c14_5 = p(p(p(p(c14_4, 20, 116), 21, 32), 22, 53), 23, 51) in
  let c14_6 = p(p(p(p(c14_5, 24, 10), 25, 35), 26, 32), 27, 101) in
  let s14 = run_case(p(p(p(c14_6, 28, 110), 29, 100), 30, 10), 14, 31, 1) in
  let c15_0 = p(p(p(p(s14, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c15_1 = p(p(p(p(c15_0, 4, 101), 5, 45), 6, 115), 7, 105) in
  let c15_2 = p(p(p(p(c15_1, 8, 122), 9, 101), 10, 32), 11, 49) in
  let c15_3 = p(p(p(p(c15_2, 12, 48), 13, 48), 14, 48), 15, 32) in
  let c15_4 = p(p(p(p(c15_3, 16, 35), 17, 32), 18, 101), 19, 110) in
  let c15_5 = p(p(p(p(c15_4, 20, 116), 21, 114), 22, 105), 23, 101) in
  let s15 = run_case(p(p(c15_5, 24, 115), 25, 10), 15, 26, 1) in
  s15;

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c16_1 = p(p(p(p(c16_0, 4, 101), 5, 110), 6, 45), 7, 97) in
  let c16_2 = p(p(p(p(c16_1, 8, 100), 9, 100), 10, 114), 11, 101) in
  let c16_3 = p(p(p(p(c16_2, 12, 115), 13, 115), 14, 32), 15, 48) in
  let c16_4 = p(p(p(p(c16_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let c16_5 = p(p(p(p(c16_4, 20, 46), 21, 48), 22, 10), 23, 115) in
  let c16_6 = p(p(p(p(c16_5, 24, 101), 25, 114), 26, 118), 27, 101) in
  let c16_7 = p(p(p(p(c16_6, 28, 114), 29, 32), 30, 56), 31, 46) in
  let c16_8 = p(p(p(p(c16_7, 32, 56), 33, 46), 34, 56), 35, 46) in
  let c16_9 = p(p(p(p(c16_8, 36, 56), 37, 10), 38, 108), 39, 111) in
  let c16_10 = p(p(p(p(c16_9, 40, 103), 41, 45), 42, 113), 43, 117) in
  let c16_11 = p(p(p(p(c16_10, 44, 101), 45, 114), 46, 105), 47, 101) in
  let c16_12 = p(p(p(p(c16_11, 48, 115), 49, 32), 50, 110), 51, 111) in
  let s0 = run_case(p(c16_12, 52, 10), 16, 53, 1) in
  let c17_0 = p(p(p(p(s0, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c17_1 = p(p(p(p(c17_0, 4, 32), 5, 53), 6, 51), 7, 53) in
  let s1 = run_case(p(c17_1, 8, 51), 17, 9, 1) in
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
  let c21_3 = p(p(p(p(c21_2, 12, 116), 13, 10), 14, 112), 15, 111) in
  let c21_4 = p(p(p(p(c21_3, 16, 114), 17, 116), 18, 32), 19, 53) in
  let s5 = run_case(p(p(c21_4, 20, 51), 21, 10), 21, 22, 0) in
  let c22_0 = p(p(p(p(s5, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c22_1 = p(p(p(p(c22_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c22_2 = p(p(p(p(c22_1, 8, 59), 9, 32), 10, 98), 11, 97) in
  let s6 = run_case(p(p(c22_2, 12, 100), 13, 10), 22, 14, 0) in
  let s7 = run_case(p(p(s6, 0, 59), 1, 10), 23, 2, 0) in
  let c24_0 = p(p(p(p(s7, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c24_1 = p(p(p(p(c24_0, 4, 111), 5, 119), 6, 110), 7, 45) in
  let c24_2 = p(p(p(p(c24_1, 8, 107), 9, 101), 10, 121), 11, 32) in
  let s8 = run_case(p(p(c24_2, 12, 49), 13, 10), 24, 14, 0) in
  let c25_0 = p(p(p(p(s8, 0, 108), 1, 97), 2, 117), 3, 110) in
  let c25_1 = p(p(p(p(c25_0, 4, 99), 5, 104), 6, 32), 7, 98) in
  let s9 = run_case(p(p(p(p(c25_1, 8, 105), 9, 110), 10, 100), 11, 10), 25, 12, 0) in
  let c26_0 = p(p(p(p(s9, 0, 101), 1, 114), 2, 114), 3, 111) in
  let c26_1 = p(p(p(p(c26_0, 4, 114), 5, 115), 6, 32), 7, 115) in
  let c26_2 = p(p(p(p(c26_1, 8, 116), 9, 100), 10, 111), 11, 117) in
  let s10 = run_case(p(p(c26_2, 12, 116), 13, 10), 26, 14, 0) in
  let c27_0 = p(p(p(p(s10, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c27_1 = p(p(p(p(c27_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c27_2 = p(p(p(p(c27_1, 8, 112), 9, 111), 10, 114), 11, 116) in
  let c27_3 = p(p(p(p(c27_2, 12, 32), 13, 53), 14, 51), 15, 53) in
  let s11 = run_case(p(p(c27_3, 16, 51), 17, 10), 27, 18, 0) in
  let c28_0 = p(p(p(p(s11, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c28_1 = p(p(p(p(c28_0, 4, 101), 5, 45), 6, 115), 7, 105) in
  let c28_2 = p(p(p(p(c28_1, 8, 122), 9, 101), 10, 32), 11, 49) in
  let c28_3 = p(p(p(p(c28_2, 12, 48), 13, 48), 14, 10), 15, 99) in
  let c28_4 = p(p(p(p(c28_3, 16, 97), 17, 99), 18, 104), 19, 101) in
  let c28_5 = p(p(p(p(c28_4, 20, 45), 21, 115), 22, 105), 23, 122) in
  let c28_6 = p(p(p(p(c28_5, 24, 101), 25, 32), 26, 50), 27, 48) in
  let s12 = run_case(p(p(c28_6, 28, 48), 29, 10), 28, 30, 0) in
  let c29_0 = p(p(p(p(s12, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c29_1 = p(p(p(p(c29_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c29_2 = p(p(p(p(c29_1, 8, 99), 9, 97), 10, 99), 11, 104) in
  let c29_3 = p(p(p(p(c29_2, 12, 101), 13, 45), 14, 115), 15, 105) in
  let c29_4 = p(p(p(p(c29_3, 16, 122), 17, 101), 18, 32), 19, 49) in
  let c29_5 = p(p(p(p(c29_4, 20, 48), 21, 48), 22, 10), 23, 112) in
  let c29_6 = p(p(p(p(c29_5, 24, 111), 25, 114), 26, 116), 27, 32) in
  let s13 = run_case(p(p(p(c29_6, 28, 53), 29, 52), 30, 10), 29, 31, 0) in
  s13;

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 112), 1, 111), 2, 114), 3, 116) in
  let s0 = run_case(p(p(c30_0, 4, 32), 5, 10), 30, 6, 0) in
  let c31_0 = p(p(p(p(s0, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c31_1 = p(p(p(p(c31_0, 4, 32), 5, 35), 6, 32), 7, 99) in
  let s1 = run_case(p(p(p(c31_1, 8, 109), 9, 116), 10, 10), 31, 11, 0) in
  let c32_0 = p(p(p(p(s1, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c32_1 = p(p(p(p(c32_0, 4, 32), 5, 53), 6, 51), 7, 13) in
  let c32_2 = p(p(p(p(c32_1, 8, 99), 9, 97), 10, 99), 11, 104) in
  let c32_3 = p(p(p(p(c32_2, 12, 101), 13, 45), 14, 115), 15, 105) in
  let c32_4 = p(p(p(p(c32_3, 16, 122), 17, 101), 18, 32), 19, 49) in
  let s2 = run_case(p(p(p(c32_4, 20, 48), 21, 48), 22, 10), 32, 23, 0) in
  let c33_0 = p(p(p(p(s2, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c33_1 = p(p(p(p(c33_0, 4, 32), 5, 53), 6, 51), 7, 1) in
  let s3 = run_case(p(c33_1, 8, 10), 33, 9, 0) in
  let c34_0 = p(p(p(p(s3, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c34_1 = p(p(p(p(c34_0, 4, 32), 5, 53), 6, 51), 7, 7) in
  let s4 = run_case(p(c34_1, 8, 10), 34, 9, 0) in
  let c35_0 = p(p(p(p(s4, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c35_1 = p(p(p(p(c35_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c35_2 = p(p(p(p(c35_1, 8, 101), 9, 32), 10, 101), 11, 116) in
  let c35_3 = p(p(p(p(c35_2, 12, 104), 13, 48), 14, 13), 15, 10) in
  let c35_4 = p(p(p(p(c35_3, 16, 98), 17, 105), 18, 110), 19, 100) in
  let c35_5 = p(p(p(p(c35_4, 20, 45), 21, 105), 22, 110), 23, 116) in
  let c35_6 = p(p(p(p(c35_5, 24, 101), 25, 114), 26, 102), 27, 97) in
  let c35_7 = p(p(p(p(c35_6, 28, 99), 29, 101), 30, 115), 31, 32) in
  let c35_8 = p(p(p(p(c35_7, 32, 121), 33, 101), 34, 115), 35, 13) in
  let s5 = run_case(p(c35_8, 36, 10), 35, 37, 1) in
  let c36_0 = p(p(p(p(s5, 0, 100), 1, 111), 2, 109), 3, 97) in
  let c36_1 = p(p(p(p(c36_0, 4, 105), 5, 110), 6, 45), 7, 110) in
  let c36_2 = p(p(p(p(c36_1, 8, 101), 9, 101), 10, 100), 11, 101) in
  let c36_3 = p(p(p(p(c36_2, 12, 100), 13, 32), 14, 121), 15, 101) in
  let c36_4 = p(p(p(p(c36_3, 16, 115), 17, 10), 18, 98), 19, 111) in
  let c36_5 = p(p(p(p(c36_4, 20, 103), 21, 117), 22, 115), 23, 45) in
  let c36_6 = p(p(p(p(c36_5, 24, 112), 25, 114), 26, 105), 27, 118) in
  let c36_7 = p(p(p(p(c36_6, 28, 32), 29, 121), 30, 101), 31, 115) in
  let s6 = run_case(p(c36_7, 32, 10), 36, 33, 1) in
  let c37_0 = p(p(p(p(s6, 0, 114), 1, 101), 2, 115), 3, 111) in
  let c37_1 = p(p(p(p(c37_0, 4, 108), 5, 118), 6, 45), 7, 102) in
  let c37_2 = p(p(p(p(c37_1, 8, 105), 9, 108), 10, 101), 11, 32) in
  let c37_3 = p(p(p(p(c37_2, 12, 47), 13, 101), 14, 116), 15, 99) in
  let c37_4 = p(p(p(p(c37_3, 16, 47), 17, 114), 18, 101), 19, 115) in
  let c37_5 = p(p(p(p(c37_4, 20, 111), 21, 108), 22, 118), 23, 46) in
  let c37_6 = p(p(p(p(c37_5, 24, 99), 25, 111), 26, 110), 27, 102) in
  let c37_7 = p(p(p(p(c37_6, 28, 13), 29, 10), 30, 115), 31, 101) in
  let c37_8 = p(p(p(p(c37_7, 32, 114), 33, 118), 34, 101), 35, 114) in
  let c37_9 = p(p(p(p(c37_8, 36, 32), 37, 57), 38, 46), 39, 57) in
  let c37_10 = p(p(p(p(c37_9, 40, 46), 41, 57), 42, 46), 43, 57) in
  let s7 = run_case(p(p(c37_10, 44, 13), 45, 10), 37, 46, 1) in
  let c38_0 = p(p(p(p(s7, 0, 10), 1, 10), 2, 99), 3, 97) in
  let c38_1 = p(p(p(p(c38_0, 4, 99), 5, 104), 6, 101), 7, 45) in
  let c38_2 = p(p(p(p(c38_1, 8, 115), 9, 105), 10, 122), 11, 101) in
  let c38_3 = p(p(p(p(c38_2, 12, 32), 13, 53), 14, 48), 15, 48) in
  let s8 = run_case(p(p(c38_3, 16, 10), 17, 10), 38, 18, 1) in
  let c39_0 = p(p(p(p(s8, 0, 112), 1, 111), 2, 114), 3, 32) in
  let s9 = run_case(p(p(p(c39_0, 4, 53), 5, 51), 6, 10), 39, 7, 0) in
  let c40_0 = p(p(p(p(s9, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c40_1 = p(p(p(p(c40_0, 4, 120), 5, 32), 6, 53), 7, 51) in
  let s10 = run_case(p(c40_1, 8, 10), 40, 9, 0) in
  let c41_0 = p(p(p(p(s10, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c41_1 = p(p(p(p(c41_0, 4, 101), 5, 110), 6, 45), 7, 97) in
  let c41_2 = p(p(p(p(c41_1, 8, 100), 9, 100), 10, 114), 11, 101) in
  let c41_3 = p(p(p(p(c41_2, 12, 115), 13, 115), 14, 32), 15, 58) in
  let c41_4 = p(p(p(p(c41_3, 16, 58), 17, 49), 18, 32), 19, 35) in
  let c41_5 = p(p(p(p(c41_4, 20, 32), 21, 105), 22, 112), 23, 118) in
  let s11 = run_case(p(p(c41_5, 24, 54), 25, 10), 41, 26, 1) in
  let c42_0 = p(p(p(p(s11, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c42_1 = p(p(p(p(c42_0, 4, 101), 5, 45), 6, 115), 7, 105) in
  let c42_2 = p(p(p(p(c42_1, 8, 122), 9, 101), 10, 32), 11, 49) in
  let c42_3 = p(p(p(p(c42_2, 12, 48), 13, 48), 14, 10), 15, 35) in
  let c42_4 = p(p(p(p(c42_3, 16, 32), 17, 109), 18, 105), 19, 100) in
  let c42_5 = p(p(p(p(c42_4, 20, 10), 21, 99), 22, 97), 23, 99) in
  let c42_6 = p(p(p(p(c42_5, 24, 104), 25, 101), 26, 45), 27, 115) in
  let c42_7 = p(p(p(p(c42_6, 28, 105), 29, 122), 30, 101), 31, 32) in
  let s12 = run_case(p(p(p(p(c42_7, 32, 53), 33, 48), 34, 48), 35, 10), 42, 36, 0) in
  let c43_0 = p(p(p(p(s12, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c43_1 = p(p(p(p(c43_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c43_2 = p(p(p(p(c43_1, 8, 108), 9, 105), 10, 115), 11, 116) in
  let c43_3 = p(p(p(p(c43_2, 12, 101), 13, 110), 14, 45), 15, 97) in
  let c43_4 = p(p(p(p(c43_3, 16, 100), 17, 100), 18, 114), 19, 101) in
  let c43_5 = p(p(p(p(c43_4, 20, 115), 21, 115), 22, 32), 23, 49) in
  let c43_6 = p(p(p(p(c43_5, 24, 50), 25, 55), 26, 46), 27, 48) in
  let c43_7 = p(p(p(p(c43_6, 28, 46), 29, 48), 30, 46), 31, 49) in
  let c43_8 = p(p(p(p(c43_7, 32, 10), 33, 99), 34, 97), 35, 99) in
  let c43_9 = p(p(p(p(c43_8, 36, 104), 37, 101), 38, 45), 39, 115) in
  let c43_10 = p(p(p(p(c43_9, 40, 105), 41, 122), 42, 101), 43, 32) in
  let c43_11 = p(p(p(p(c43_10, 44, 49), 45, 48), 46, 48), 47, 48) in
  let c43_12 = p(p(p(p(c43_11, 48, 10), 49, 105), 50, 110), 51, 116) in
  let c43_13 = p(p(p(p(c43_12, 52, 101), 53, 114), 54, 102), 55, 97) in
  let c43_14 = p(p(p(p(c43_13, 56, 99), 57, 101), 58, 32), 59, 108) in
  let c43_15 = p(p(p(p(c43_14, 60, 111), 61, 10), 62, 108), 63, 111) in
  let c43_16 = p(p(p(p(c43_15, 64, 103), 65, 45), 66, 113), 67, 117) in
  let c43_17 = p(p(p(p(c43_16, 68, 101), 69, 114), 70, 105), 71, 101) in
  let c43_18 = p(p(p(p(c43_17, 72, 115), 73, 32), 74, 121), 75, 101) in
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
  wr(s10, 7943, 1145914161);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
