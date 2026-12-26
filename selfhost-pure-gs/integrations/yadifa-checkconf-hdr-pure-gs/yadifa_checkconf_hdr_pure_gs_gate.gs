fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = c == 95 ? 1 : ((is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0);
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 8 && h == 179269327 ? 0 :
  len == 7 && h == 496494983 ? 1 :
  len == 7 && h == 342541673 ? 2 :
  len == 6 && h == 508104135 ? 3 :
  len == 3 && h == 115792 ? 4 :
  len == 3 && h == 102338 ? 5 :
  len == 6 && h == 271259268 ? 6 :
  len == 15 && h == 23124653 ? 7 :
  len == 11 && h == 280347730 ? 8 :
  len == 12 && h == 210697855 ? 9 :
  len == 14 && h == 38594593 ? 10 :
  len == 13 && h == 187662025 ? 11 :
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
  let c0_0 = p(p(p(p(s, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c0_1 = p(p(p(p(c0_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c0_2 = p(p(p(p(c0_1, 8, 32), 9, 47), 10, 118), 11, 97) in
  let c0_3 = p(p(p(p(c0_2, 12, 114), 13, 47), 14, 108), 15, 105) in
  let c0_4 = p(p(p(p(c0_3, 16, 98), 17, 47), 18, 121), 19, 97) in
  let c0_5 = p(p(p(p(c0_4, 20, 100), 21, 105), 22, 102), 23, 97) in
  let s0 = run_case(p(c0_5, 24, 10), 0, 25, 1) in
  let c1_0 = p(p(p(p(s0, 0, 112), 1, 105), 2, 100), 3, 102) in
  let c1_1 = p(p(p(p(c1_0, 4, 105), 5, 108), 6, 101), 7, 32) in
  let c1_2 = p(p(p(p(c1_1, 8, 47), 9, 118), 10, 97), 11, 114) in
  let c1_3 = p(p(p(p(c1_2, 12, 47), 13, 114), 14, 117), 15, 110) in
  let c1_4 = p(p(p(p(c1_3, 16, 47), 17, 121), 18, 97), 19, 100) in
  let c1_5 = p(p(p(p(c1_4, 20, 105), 21, 102), 22, 97), 23, 100) in
  let c1_6 = p(p(p(p(c1_5, 24, 46), 25, 112), 26, 105), 27, 100) in
  let s1 = run_case(p(c1_6, 28, 10), 1, 29, 1) in
  let c2_0 = p(p(p(p(s1, 0, 108), 1, 111), 2, 103), 3, 112) in
  let c2_1 = p(p(p(p(c2_0, 4, 97), 5, 116), 6, 104), 7, 32) in
  let c2_2 = p(p(p(p(c2_1, 8, 47), 9, 118), 10, 97), 11, 114) in
  let c2_3 = p(p(p(p(c2_2, 12, 47), 13, 108), 14, 111), 15, 103) in
  let c2_4 = p(p(p(p(c2_3, 16, 47), 17, 121), 18, 97), 19, 100) in
  let s2 = run_case(p(p(p(p(c2_4, 20, 105), 21, 102), 22, 97), 23, 10), 2, 24, 1) in
  let c3_0 = p(p(p(p(s2, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c3_1 = p(p(p(p(c3_0, 4, 101), 5, 110), 6, 32), 7, 48) in
  let c3_2 = p(p(p(p(c3_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let c3_3 = p(p(p(p(c3_2, 12, 46), 13, 48), 14, 32), 15, 112) in
  let c3_4 = p(p(p(p(c3_3, 16, 111), 17, 114), 18, 116), 19, 32) in
  let s3 = run_case(p(p(p(c3_4, 20, 53), 21, 51), 22, 10), 3, 23, 1) in
  let c4_0 = p(p(p(p(s3, 0, 117), 1, 105), 2, 100), 3, 32) in
  let c4_1 = p(p(p(p(c4_0, 4, 121), 5, 97), 6, 100), 7, 105) in
  let s4 = run_case(p(p(p(c4_1, 8, 102), 9, 97), 10, 10), 4, 11, 1) in
  let c5_0 = p(p(p(p(s4, 0, 103), 1, 105), 2, 100), 3, 32) in
  let c5_1 = p(p(p(p(c5_0, 4, 121), 5, 97), 6, 100), 7, 105) in
  let s5 = run_case(p(p(p(c5_1, 8, 102), 9, 97), 10, 10), 5, 11, 1) in
  let c6_0 = p(p(p(p(s5, 0, 100), 1, 97), 2, 101), 3, 109) in
  let c6_1 = p(p(p(p(c6_0, 4, 111), 5, 110), 6, 32), 7, 111) in
  let s6 = run_case(p(p(c6_1, 8, 110), 9, 10), 6, 10, 1) in
  let c7_0 = p(p(p(p(s6, 0, 109), 1, 97), 2, 120), 3, 95) in
  let c7_1 = p(p(p(p(c7_0, 4, 116), 5, 99), 6, 112), 7, 95) in
  let c7_2 = p(p(p(p(c7_1, 8, 113), 9, 117), 10, 101), 11, 114) in
  let c7_3 = p(p(p(p(c7_2, 12, 105), 13, 101), 14, 115), 15, 32) in
  let s7 = run_case(p(p(p(p(c7_3, 16, 53), 17, 49), 18, 50), 19, 10), 7, 20, 1) in
  let c8_0 = p(p(p(p(s7, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c8_1 = p(p(p(p(c8_0, 4, 119), 5, 95), 6, 113), 7, 117) in
  let c8_2 = p(p(p(p(c8_1, 8, 101), 9, 114), 10, 121), 11, 32) in
  let s8 = run_case(p(p(p(p(c8_2, 12, 97), 13, 110), 14, 121), 15, 10), 8, 16, 1) in
  let c9_0 = p(p(p(p(s8, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c9_1 = p(p(p(p(c9_0, 4, 119), 5, 95), 6, 117), 7, 112) in
  let c9_2 = p(p(p(p(c9_1, 8, 100), 9, 97), 10, 116), 11, 101) in
  let c9_3 = p(p(p(p(c9_2, 12, 32), 13, 110), 14, 111), 15, 110) in
  let s9 = run_case(p(p(c9_3, 16, 101), 17, 10), 9, 18, 1) in
  let c10_0 = p(p(p(p(s9, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c10_1 = p(p(p(p(c10_0, 4, 119), 5, 95), 6, 116), 7, 114) in
  let c10_2 = p(p(p(p(c10_1, 8, 97), 9, 110), 10, 115), 11, 102) in
  let c10_3 = p(p(p(p(c10_2, 12, 101), 13, 114), 14, 32), 15, 110) in
  let s10 = run_case(p(p(p(p(c10_3, 16, 111), 17, 110), 18, 101), 19, 10), 10, 20, 1) in
  let c11_0 = p(p(p(p(s10, 0, 100), 1, 110), 2, 115), 3, 115) in
  let c11_1 = p(p(p(p(c11_0, 4, 101), 5, 99), 6, 95), 7, 112) in
  let c11_2 = p(p(p(p(c11_1, 8, 111), 9, 108), 10, 105), 11, 99) in
  let c11_3 = p(p(p(p(c11_2, 12, 121), 13, 32), 14, 100), 15, 101) in
  let c11_4 = p(p(p(p(c11_3, 16, 102), 17, 97), 18, 117), 19, 108) in
  let s11 = run_case(p(p(c11_4, 20, 116), 21, 10), 11, 22, 1) in
  let c12_0 = p(p(p(p(s11, 0, 35), 1, 32), 2, 99), 3, 111) in
  let c12_1 = p(p(p(p(c12_0, 4, 109), 5, 109), 6, 101), 7, 110) in
  let c12_2 = p(p(p(p(c12_1, 8, 116), 9, 10), 10, 100), 11, 97) in
  let c12_3 = p(p(p(p(c12_2, 12, 116), 13, 97), 14, 112), 15, 97) in
  let c12_4 = p(p(p(p(c12_3, 16, 116), 17, 104), 18, 32), 19, 47) in
  let c12_5 = p(p(p(p(c12_4, 20, 118), 21, 97), 22, 114), 23, 47) in
  let c12_6 = p(p(p(p(c12_5, 24, 121), 25, 97), 26, 100), 27, 105) in
  let s12 = run_case(p(p(p(c12_6, 28, 102), 29, 97), 30, 10), 12, 31, 1) in
  let c13_0 = p(p(p(p(s12, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c13_1 = p(p(p(p(c13_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c13_2 = p(p(p(p(c13_1, 8, 32), 9, 47), 10, 118), 11, 97) in
  let c13_3 = p(p(p(p(c13_2, 12, 114), 13, 47), 14, 121), 15, 97) in
  let c13_4 = p(p(p(p(c13_3, 16, 100), 17, 105), 18, 102), 19, 97) in
  let c13_5 = p(p(p(p(c13_4, 20, 13), 21, 10), 22, 108), 23, 111) in
  let c13_6 = p(p(p(p(c13_5, 24, 103), 25, 112), 26, 97), 27, 116) in
  let c13_7 = p(p(p(p(c13_6, 28, 104), 29, 32), 30, 47), 31, 118) in
  let c13_8 = p(p(p(p(c13_7, 32, 97), 33, 114), 34, 47), 35, 108) in
  let s13 = run_case(p(p(p(p(c13_8, 36, 111), 37, 103), 38, 13), 39, 10), 13, 40, 1) in
  let c14_0 = p(p(p(p(s13, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c14_1 = p(p(p(p(c14_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c14_2 = p(p(p(p(c14_1, 8, 32), 9, 47), 10, 118), 11, 97) in
  let c14_3 = p(p(p(p(c14_2, 12, 114), 13, 47), 14, 121), 15, 97) in
  let c14_4 = p(p(p(p(c14_3, 16, 100), 17, 105), 18, 102), 19, 97) in
  let c14_5 = p(p(p(p(c14_4, 20, 10), 21, 10), 22, 112), 23, 105) in
  let c14_6 = p(p(p(p(c14_5, 24, 100), 25, 102), 26, 105), 27, 108) in
  let c14_7 = p(p(p(p(c14_6, 28, 101), 29, 32), 30, 47), 31, 114) in
  let c14_8 = p(p(p(p(c14_7, 32, 117), 33, 110), 34, 47), 35, 121) in
  let c14_9 = p(p(p(p(c14_8, 36, 97), 37, 100), 38, 105), 39, 102) in
  let c14_10 = p(p(p(p(c14_9, 40, 97), 41, 46), 42, 112), 43, 105) in
  let s14 = run_case(p(p(c14_10, 44, 100), 45, 10), 14, 46, 1) in
  let c15_0 = p(p(p(p(s14, 0, 112), 1, 105), 2, 100), 3, 102) in
  run_case(p(p(p(p(c15_0, 4, 105), 5, 108), 6, 101), 7, 10), 15, 8, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c16_1 = p(p(p(p(c16_0, 4, 111), 5, 119), 6, 110), 7, 95) in
  let c16_2 = p(p(p(p(c16_1, 8, 107), 9, 101), 10, 121), 11, 32) in
  let s16 = run_case(p(p(c16_2, 12, 49), 13, 10), 16, 14, 0) in
  let c17_0 = p(p(p(p(s16, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c17_1 = p(p(p(p(c17_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c17_2 = p(p(p(p(c17_1, 8, 32), 9, 47), 10, 97), 11, 10) in
  let c17_3 = p(p(p(p(c17_2, 12, 100), 13, 97), 14, 116), 15, 97) in
  let c17_4 = p(p(p(p(c17_3, 16, 112), 17, 97), 18, 116), 19, 104) in
  let s17 = run_case(p(p(p(p(c17_4, 20, 32), 21, 47), 22, 98), 23, 10), 17, 24, 0) in
  let c18_0 = p(p(p(p(s17, 0, 108), 1, 111), 2, 103), 3, 112) in
  let c18_1 = p(p(p(p(c18_0, 4, 97), 5, 116), 6, 104), 7, 32) in
  let c18_2 = p(p(p(p(c18_1, 8, 47), 9, 97), 10, 10), 11, 108) in
  let c18_3 = p(p(p(p(c18_2, 12, 111), 13, 103), 14, 112), 15, 97) in
  let c18_4 = p(p(p(p(c18_3, 16, 116), 17, 104), 18, 32), 19, 47) in
  let s18 = run_case(p(p(c18_4, 20, 98), 21, 10), 18, 22, 0) in
  let c19_0 = p(p(p(p(s18, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c19_1 = p(p(p(p(c19_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let s19 = run_case(p(c19_1, 8, 10), 19, 9, 0) in
  let c20_0 = p(p(p(p(s19, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c20_1 = p(p(p(p(c20_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let s20 = run_case(p(p(p(p(c20_1, 8, 32), 9, 32), 10, 32), 11, 10), 20, 12, 0) in
  let c21_0 = p(p(p(p(s20, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c21_1 = p(p(p(p(c21_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c21_2 = p(p(p(p(c21_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c21_3 = p(p(p(p(c21_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c21_4 = p(p(p(p(c21_3, 16, 13), 17, 98), 18, 97), 19, 100) in
  let s21 = run_case(p(c21_4, 20, 10), 21, 21, 0) in
  let c22_0 = p(p(p(p(s21, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c22_1 = p(p(p(p(c22_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c22_2 = p(p(p(p(c22_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c22_3 = p(p(p(p(c22_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s22 = run_case(p(p(c22_3, 16, 1), 17, 10), 22, 18, 0) in
  let c23_0 = p(p(p(p(s22, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c23_1 = p(p(p(p(c23_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c23_2 = p(p(p(p(c23_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c23_3 = p(p(p(p(c23_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s23 = run_case(p(p(c23_3, 16, 127), 17, 10), 23, 18, 0) in
  let c24_0 = p(p(p(p(s23, 0, 59), 1, 32), 2, 115), 3, 101) in
  let c24_1 = p(p(p(p(c24_0, 4, 109), 5, 105), 6, 99), 7, 111) in
  let c24_2 = p(p(p(p(c24_1, 8, 108), 9, 111), 10, 110), 11, 32) in
  let c24_3 = p(p(p(p(c24_2, 12, 99), 13, 111), 14, 109), 15, 109) in
  let s24 = run_case(p(p(p(p(c24_3, 16, 101), 17, 110), 18, 116), 19, 10), 24, 20, 0) in
  let c25_0 = p(p(p(p(s24, 0, 32), 1, 100), 2, 97), 3, 116) in
  let c25_1 = p(p(p(p(c25_0, 4, 97), 5, 112), 6, 97), 7, 116) in
  let c25_2 = p(p(p(p(c25_1, 8, 104), 9, 32), 10, 47), 11, 118) in
  let c25_3 = p(p(p(p(c25_2, 12, 97), 13, 114), 14, 47), 15, 121) in
  let c25_4 = p(p(p(p(c25_3, 16, 97), 17, 100), 18, 105), 19, 102) in
  let s25 = run_case(p(p(c25_4, 20, 97), 21, 10), 25, 22, 0) in
  let c26_0 = p(p(p(p(s25, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c26_1 = p(p(p(p(c26_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c26_2 = p(p(p(p(c26_1, 8, 32), 9, 47), 10, 118), 11, 97) in
  let c26_3 = p(p(p(p(c26_2, 12, 114), 13, 47), 14, 121), 15, 97) in
  let c26_4 = p(p(p(p(c26_3, 16, 100), 17, 105), 18, 102), 19, 97) in
  let c26_5 = p(p(p(p(c26_4, 20, 10), 21, 35), 22, 32), 23, 109) in
  let c26_6 = p(p(p(p(c26_5, 24, 105), 25, 100), 26, 10), 27, 108) in
  let c26_7 = p(p(p(p(c26_6, 28, 111), 29, 103), 30, 112), 31, 97) in
  let c26_8 = p(p(p(p(c26_7, 32, 116), 33, 104), 34, 32), 35, 47) in
  let c26_9 = p(p(p(p(c26_8, 36, 118), 37, 97), 38, 114), 39, 47) in
  let s26 = run_case(p(p(p(p(c26_9, 40, 108), 41, 111), 42, 103), 43, 10), 26, 44, 1) in
  let c27_0 = p(p(p(p(s26, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c27_1 = p(p(p(p(c27_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c27_2 = p(p(p(p(c27_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c27_3 = p(p(p(p(c27_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c27_4 = p(p(p(p(c27_3, 16, 10), 17, 108), 18, 105), 19, 115) in
  let c27_5 = p(p(p(p(c27_4, 20, 116), 21, 101), 22, 110), 23, 32) in
  let s27 = run_case(p(p(p(p(c27_5, 24, 58), 25, 58), 26, 49), 27, 10), 27, 28, 1) in
  let c28_0 = p(p(p(p(s27, 0, 117), 1, 105), 2, 100), 3, 32) in
  let c28_1 = p(p(p(p(c28_0, 4, 114), 5, 111), 6, 111), 7, 116) in
  let c28_2 = p(p(p(p(c28_1, 8, 10), 9, 103), 10, 105), 11, 100) in
  let c28_3 = p(p(p(p(c28_2, 12, 32), 13, 119), 14, 104), 15, 101) in
  let s28 = run_case(p(p(p(c28_3, 16, 101), 17, 108), 18, 10), 28, 19, 1) in
  let c29_0 = p(p(p(p(s28, 0, 100), 1, 97), 2, 101), 3, 109) in
  let c29_1 = p(p(p(p(c29_0, 4, 111), 5, 110), 6, 32), 7, 111) in
  let c29_2 = p(p(p(p(c29_1, 8, 102), 9, 102), 10, 10), 11, 109) in
  let c29_3 = p(p(p(p(c29_2, 12, 97), 13, 120), 14, 95), 15, 116) in
  let c29_4 = p(p(p(p(c29_3, 16, 99), 17, 112), 18, 95), 19, 113) in
  let c29_5 = p(p(p(p(c29_4, 20, 117), 21, 101), 22, 114), 23, 105) in
  let c29_6 = p(p(p(p(c29_5, 24, 101), 25, 115), 26, 32), 27, 49) in
  run_case(p(p(p(p(c29_6, 28, 48), 29, 50), 30, 52), 31, 10), 29, 32, 1);

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c30_1 = p(p(p(p(c30_0, 4, 119), 5, 95), 6, 113), 7, 117) in
  let c30_2 = p(p(p(p(c30_1, 8, 101), 9, 114), 10, 121), 11, 32) in
  let c30_3 = p(p(p(p(c30_2, 12, 97), 13, 110), 14, 121), 15, 10) in
  let c30_4 = p(p(p(p(c30_3, 16, 97), 17, 108), 18, 108), 19, 111) in
  let c30_5 = p(p(p(p(c30_4, 20, 119), 21, 95), 22, 117), 23, 112) in
  let c30_6 = p(p(p(p(c30_5, 24, 100), 25, 97), 26, 116), 27, 101) in
  let c30_7 = p(p(p(p(c30_6, 28, 32), 29, 110), 30, 111), 31, 110) in
  let c30_8 = p(p(p(p(c30_7, 32, 101), 33, 10), 34, 100), 35, 110) in
  let c30_9 = p(p(p(p(c30_8, 36, 115), 37, 115), 38, 101), 39, 99) in
  let c30_10 = p(p(p(p(c30_9, 40, 95), 41, 112), 42, 111), 43, 108) in
  let c30_11 = p(p(p(p(c30_10, 44, 105), 45, 99), 46, 121), 47, 32) in
  let c30_12 = p(p(p(p(c30_11, 48, 115), 49, 116), 50, 114), 51, 105) in
  let s30 = run_case(p(p(p(c30_12, 52, 99), 53, 116), 54, 10), 30, 55, 1) in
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
  let c34_0 = p(p(p(p(s33, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c34_1 = p(p(p(p(c34_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c34_2 = p(p(p(p(c34_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let s34 = run_case(p(p(p(p(c34_2, 12, 46), 13, 48), 14, 46), 15, 49), 34, 16, 1) in
  let c35_0 = p(p(p(p(s34, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c35_1 = p(p(p(p(c35_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c35_2 = p(p(p(p(c35_1, 8, 32), 9, 47), 10, 115), 11, 114) in
  let c35_3 = p(p(p(p(c35_2, 12, 118), 13, 47), 14, 121), 15, 97) in
  let s35 = run_case(p(p(p(p(c35_3, 16, 100), 17, 105), 18, 102), 19, 97), 35, 20, 1) in
  let c36_0 = p(p(p(p(s35, 0, 100), 1, 97), 2, 116), 3, 97) in
  let s36 = run_case(p(p(p(p(c36_0, 4, 112), 5, 97), 6, 116), 7, 104), 36, 8, 0) in
  let c37_0 = p(p(p(p(s36, 0, 98), 1, 97), 2, 100), 3, 107) in
  let c37_1 = p(p(p(p(c37_0, 4, 101), 5, 121), 6, 32), 7, 118) in
  let c37_2 = p(p(p(p(c37_1, 8, 97), 9, 108), 10, 117), 11, 101) in
  let s37 = run_case(p(c37_2, 12, 10), 37, 13, 0) in
  let c38_0 = p(p(p(p(s37, 0, 100), 1, 97), 2, 116), 3, 97) in
  let c38_1 = p(p(p(p(c38_0, 4, 112), 5, 97), 6, 116), 7, 104) in
  let c38_2 = p(p(p(p(c38_1, 8, 32), 9, 47), 10, 97), 11, 10) in
  let c38_3 = p(p(p(p(c38_2, 12, 108), 13, 105), 14, 115), 15, 116) in
  let c38_4 = p(p(p(p(c38_3, 16, 101), 17, 110), 18, 32), 19, 49) in
  let c38_5 = p(p(p(p(c38_4, 20, 50), 21, 55), 22, 46), 23, 48) in
  let c38_6 = p(p(p(p(c38_5, 24, 46), 25, 48), 26, 46), 27, 49) in
  let c38_7 = p(p(p(p(c38_6, 28, 10), 29, 100), 30, 97), 31, 116) in
  let c38_8 = p(p(p(p(c38_7, 32, 97), 33, 112), 34, 97), 35, 116) in
  let c38_9 = p(p(p(p(c38_8, 36, 104), 37, 32), 38, 47), 39, 98) in
  let s38 = run_case(p(c38_9, 40, 10), 38, 41, 0) in
  let c39_0 = p(p(p(p(s38, 0, 108), 1, 111), 2, 103), 3, 112) in
  let c39_1 = p(p(p(p(c39_0, 4, 97), 5, 116), 6, 104), 7, 32) in
  let c39_2 = p(p(p(p(c39_1, 8, 47), 9, 97), 10, 10), 11, 117) in
  let c39_3 = p(p(p(p(c39_2, 12, 105), 13, 100), 14, 32), 15, 121) in
  let c39_4 = p(p(p(p(c39_3, 16, 97), 17, 100), 18, 105), 19, 102) in
  let c39_5 = p(p(p(p(c39_4, 20, 97), 21, 10), 22, 108), 23, 111) in
  let c39_6 = p(p(p(p(c39_5, 24, 103), 25, 112), 26, 97), 27, 116) in
  let c39_7 = p(p(p(p(c39_6, 28, 104), 29, 32), 30, 47), 31, 98) in
  let s39 = run_case(p(c39_7, 32, 10), 39, 33, 0) in
  let c40_0 = p(p(p(p(s39, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c40_1 = p(p(p(p(c40_0, 4, 119), 5, 95), 6, 116), 7, 114) in
  let c40_2 = p(p(p(p(c40_1, 8, 97), 9, 110), 10, 115), 11, 102) in
  let c40_3 = p(p(p(p(c40_2, 12, 101), 13, 114), 14, 32), 15, 49) in
  let c40_4 = p(p(p(p(c40_3, 16, 48), 17, 46), 18, 48), 19, 46) in
  let c40_5 = p(p(p(p(c40_4, 20, 48), 21, 46), 22, 48), 23, 47) in
  let c40_6 = p(p(p(p(c40_5, 24, 56), 25, 10), 26, 100), 27, 110) in
  let c40_7 = p(p(p(p(c40_6, 28, 115), 29, 115), 30, 101), 31, 99) in
  let c40_8 = p(p(p(p(c40_7, 32, 95), 33, 112), 34, 111), 35, 108) in
  let c40_9 = p(p(p(p(c40_8, 36, 105), 37, 99), 38, 121), 39, 32) in
  let s40 = run_case(p(p(p(c40_9, 40, 112), 41, 49), 42, 10), 40, 43, 1) in
  let c41_0 = p(p(p(p(s40, 0, 117), 1, 105), 2, 100), 3, 32) in
  let c41_1 = p(p(p(p(c41_0, 4, 121), 5, 97), 6, 100), 7, 105) in
  let c41_2 = p(p(p(p(c41_1, 8, 102), 9, 97), 10, 13), 11, 10) in
  let c41_3 = p(p(p(p(c41_2, 12, 103), 13, 105), 14, 100), 15, 32) in
  let c41_4 = p(p(p(p(c41_3, 16, 121), 17, 97), 18, 100), 19, 105) in
  let s41 = run_case(p(p(p(p(c41_4, 20, 102), 21, 97), 22, 13), 23, 10), 41, 24, 1) in
  let c42_0 = p(p(p(p(s41, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c42_1 = p(p(p(p(c42_0, 4, 101), 5, 110), 6, 0), 7, 49) in
  let s42 = run_case(p(c42_1, 8, 10), 42, 9, 0) in
  let c43_0 = p(p(p(p(s42, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c43_1 = p(p(p(p(c43_0, 4, 101), 5, 110), 6, 27), 7, 49) in
  run_case(p(c43_1, 8, 10), 43, 9, 0);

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
  wr(s10, 7943, 1497646641);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
