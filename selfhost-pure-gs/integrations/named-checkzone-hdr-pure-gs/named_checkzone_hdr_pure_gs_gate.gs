fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 3 && h == 115180 ? 0 :
  len == 6 && h == 65122086 ? 1 :
  len == 3 && h == 114053 ? 2 :
  len == 2 && h == 3525 ? 3 :
  len == 1 && h == 97 ? 4 :
  len == 4 && h == 2986048 ? 5 :
  len == 5 && h == 94802286 ? 6 :
  len == 2 && h == 3499 ? 7 :
  len == 3 && h == 115312 ? 8 :
  len == 3 && h == 111342 ? 9 :
  len == 3 && h == 114167 ? 10 :
  len == 3 && h == 98243 ? 11 :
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
  let is_cmt = c == 59 ? 1 : 0 in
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
  let is_cmt = c == 59 ? 1 : 0 in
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
  let c0_0 = p(p(p(p(s, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c0_1 = p(p(p(p(c0_0, 4, 51), 5, 54), 6, 48), 7, 48) in
  let s0 = run_case(p(c0_1, 8, 10), 0, 9, 1) in
  let c1_0 = p(p(p(p(s0, 0, 111), 1, 114), 2, 105), 3, 103) in
  let c1_1 = p(p(p(p(c1_0, 4, 105), 5, 110), 6, 32), 7, 101) in
  let c1_2 = p(p(p(p(c1_1, 8, 120), 9, 97), 10, 109), 11, 112) in
  let c1_3 = p(p(p(p(c1_2, 12, 108), 13, 101), 14, 46), 15, 99) in
  let s1 = run_case(p(p(p(p(c1_3, 16, 111), 17, 109), 18, 46), 19, 10), 1, 20, 1) in
  let c2_0 = p(p(p(p(s1, 0, 115), 1, 111), 2, 97), 3, 32) in
  let c2_1 = p(p(p(p(c2_0, 4, 110), 5, 115), 6, 49), 7, 46) in
  let c2_2 = p(p(p(p(c2_1, 8, 101), 9, 120), 10, 97), 11, 109) in
  let c2_3 = p(p(p(p(c2_2, 12, 112), 13, 108), 14, 101), 15, 46) in
  let c2_4 = p(p(p(p(c2_3, 16, 99), 17, 111), 18, 109), 19, 46) in
  let s2 = run_case(p(c2_4, 20, 10), 2, 21, 1) in
  let c3_0 = p(p(p(p(s2, 0, 110), 1, 115), 2, 32), 3, 110) in
  let c3_1 = p(p(p(p(c3_0, 4, 115), 5, 49), 6, 46), 7, 101) in
  let c3_2 = p(p(p(p(c3_1, 8, 120), 9, 97), 10, 109), 11, 112) in
  let c3_3 = p(p(p(p(c3_2, 12, 108), 13, 101), 14, 46), 15, 99) in
  let s3 = run_case(p(p(p(p(c3_3, 16, 111), 17, 109), 18, 46), 19, 10), 3, 20, 1) in
  let c4_0 = p(p(p(p(s3, 0, 97), 1, 32), 2, 49), 3, 57) in
  let c4_1 = p(p(p(p(c4_0, 4, 50), 5, 46), 6, 48), 7, 46) in
  let s4 = run_case(p(p(p(p(c4_1, 8, 50), 9, 46), 10, 49), 11, 10), 4, 12, 1) in
  let c5_0 = p(p(p(p(s4, 0, 97), 1, 97), 2, 97), 3, 97) in
  let c5_1 = p(p(p(p(c5_0, 4, 32), 5, 50), 6, 48), 7, 48) in
  let c5_2 = p(p(p(p(c5_1, 8, 49), 9, 58), 10, 100), 11, 98) in
  let c5_3 = p(p(p(p(c5_2, 12, 56), 13, 58), 14, 58), 15, 49) in
  let s5 = run_case(p(c5_3, 16, 10), 5, 17, 1) in
  let c6_0 = p(p(p(p(s5, 0, 99), 1, 110), 2, 97), 3, 109) in
  let c6_1 = p(p(p(p(c6_0, 4, 101), 5, 32), 6, 119), 7, 119) in
  let c6_2 = p(p(p(p(c6_1, 8, 119), 9, 46), 10, 101), 11, 120) in
  let c6_3 = p(p(p(p(c6_2, 12, 97), 13, 109), 14, 112), 15, 108) in
  let c6_4 = p(p(p(p(c6_3, 16, 101), 17, 46), 18, 99), 19, 111) in
  let s6 = run_case(p(p(p(c6_4, 20, 109), 21, 46), 22, 10), 6, 23, 1) in
  let c7_0 = p(p(p(p(s6, 0, 109), 1, 120), 2, 32), 3, 109) in
  let c7_1 = p(p(p(p(c7_0, 4, 97), 5, 105), 6, 108), 7, 46) in
  let c7_2 = p(p(p(p(c7_1, 8, 101), 9, 120), 10, 97), 11, 109) in
  let c7_3 = p(p(p(p(c7_2, 12, 112), 13, 108), 14, 101), 15, 46) in
  let c7_4 = p(p(p(p(c7_3, 16, 99), 17, 111), 18, 109), 19, 46) in
  let s7 = run_case(p(c7_4, 20, 10), 7, 21, 1) in
  let c8_0 = p(p(p(p(s7, 0, 116), 1, 120), 2, 116), 3, 32) in
  let c8_1 = p(p(p(p(c8_0, 4, 104), 5, 101), 6, 108), 7, 108) in
  let s8 = run_case(p(p(c8_1, 8, 111), 9, 10), 8, 10, 1) in
  let c9_0 = p(p(p(p(s8, 0, 112), 1, 116), 2, 114), 3, 32) in
  let c9_1 = p(p(p(p(c9_0, 4, 104), 5, 111), 6, 115), 7, 116) in
  let c9_2 = p(p(p(p(c9_1, 8, 46), 9, 101), 10, 120), 11, 97) in
  let c9_3 = p(p(p(p(c9_2, 12, 109), 13, 112), 14, 108), 15, 101) in
  let c9_4 = p(p(p(p(c9_3, 16, 46), 17, 99), 18, 111), 19, 109) in
  let s9 = run_case(p(p(c9_4, 20, 46), 21, 10), 9, 22, 1) in
  let c10_0 = p(p(p(p(s9, 0, 115), 1, 114), 2, 118), 3, 32) in
  let c10_1 = p(p(p(p(c10_0, 4, 116), 5, 97), 6, 114), 7, 103) in
  let c10_2 = p(p(p(p(c10_1, 8, 101), 9, 116), 10, 46), 11, 101) in
  let c10_3 = p(p(p(p(c10_2, 12, 120), 13, 97), 14, 109), 15, 112) in
  let c10_4 = p(p(p(p(c10_3, 16, 108), 17, 101), 18, 46), 19, 99) in
  let s10 = run_case(p(p(p(p(c10_4, 20, 111), 21, 109), 22, 46), 23, 10), 10, 24, 1) in
  let c11_0 = p(p(p(p(s10, 0, 99), 1, 97), 2, 97), 3, 32) in
  let c11_1 = p(p(p(p(c11_0, 4, 105), 5, 115), 6, 115), 7, 117) in
  let s11 = run_case(p(p(c11_1, 8, 101), 9, 10), 11, 10, 1) in
  let c12_0 = p(p(p(p(s11, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c12_1 = p(p(p(p(c12_0, 4, 51), 5, 48), 6, 48), 7, 10) in
  let c12_2 = p(p(p(p(c12_1, 8, 115), 9, 111), 10, 97), 11, 32) in
  let c12_3 = p(p(p(p(c12_2, 12, 110), 13, 115), 14, 49), 15, 46) in
  let c12_4 = p(p(p(p(c12_3, 16, 101), 17, 120), 18, 97), 19, 109) in
  let c12_5 = p(p(p(p(c12_4, 20, 112), 21, 108), 22, 101), 23, 46) in
  let c12_6 = p(p(p(p(c12_5, 24, 99), 25, 111), 26, 109), 27, 46) in
  let c12_7 = p(p(p(p(c12_6, 28, 10), 29, 110), 30, 115), 31, 32) in
  let c12_8 = p(p(p(p(c12_7, 32, 110), 33, 115), 34, 49), 35, 46) in
  let c12_9 = p(p(p(p(c12_8, 36, 101), 37, 120), 38, 97), 39, 109) in
  let c12_10 = p(p(p(p(c12_9, 40, 112), 41, 108), 42, 101), 43, 46) in
  let c12_11 = p(p(p(p(c12_10, 44, 99), 45, 111), 46, 109), 47, 46) in
  let s12 = run_case(p(c12_11, 48, 10), 12, 49, 1) in
  let c13_0 = p(p(p(p(s12, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c13_1 = p(p(p(p(c13_0, 4, 51), 5, 48), 6, 48), 7, 13) in
  let c13_2 = p(p(p(p(c13_1, 8, 10), 9, 115), 10, 111), 11, 97) in
  let c13_3 = p(p(p(p(c13_2, 12, 32), 13, 110), 14, 115), 15, 49) in
  let c13_4 = p(p(p(p(c13_3, 16, 46), 17, 101), 18, 120), 19, 97) in
  let c13_5 = p(p(p(p(c13_4, 20, 109), 21, 112), 22, 108), 23, 101) in
  let c13_6 = p(p(p(p(c13_5, 24, 46), 25, 99), 26, 111), 27, 109) in
  let s13 = run_case(p(p(p(c13_6, 28, 46), 29, 13), 30, 10), 13, 31, 1) in
  let c14_0 = p(p(p(p(s13, 0, 59), 1, 32), 2, 122), 3, 111) in
  let c14_1 = p(p(p(p(c14_0, 4, 110), 5, 101), 6, 32), 7, 102) in
  let c14_2 = p(p(p(p(c14_1, 8, 105), 9, 108), 10, 101), 11, 10) in
  let c14_3 = p(p(p(p(c14_2, 12, 116), 13, 116), 14, 108), 15, 32) in
  let c14_4 = p(p(p(p(c14_3, 16, 54), 17, 48), 18, 48), 19, 10) in
  let c14_5 = p(p(p(p(c14_4, 20, 59), 21, 32), 22, 101), 23, 110) in
  let s14 = run_case(p(p(c14_5, 24, 100), 25, 10), 14, 26, 1) in
  let c15_0 = p(p(p(p(s14, 0, 115), 1, 111), 2, 97), 3, 32) in
  let c15_1 = p(p(p(p(c15_0, 4, 110), 5, 115), 6, 49), 7, 46) in
  let c15_2 = p(p(p(p(c15_1, 8, 101), 9, 120), 10, 97), 11, 109) in
  let c15_3 = p(p(p(p(c15_2, 12, 112), 13, 108), 14, 101), 15, 46) in
  let c15_4 = p(p(p(p(c15_3, 16, 99), 17, 111), 18, 109), 19, 46) in
  let c15_5 = p(p(p(p(c15_4, 20, 32), 21, 59), 22, 32), 23, 112) in
  let c15_6 = p(p(p(p(c15_5, 24, 114), 25, 105), 26, 109), 27, 97) in
  let s15 = run_case(p(p(p(c15_6, 28, 114), 29, 121), 30, 10), 15, 31, 1) in
  s15;

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 97), 1, 32), 2, 49), 3, 57) in
  let c16_1 = p(p(p(p(c16_0, 4, 50), 5, 46), 6, 48), 7, 46) in
  let c16_2 = p(p(p(p(c16_1, 8, 50), 9, 46), 10, 49), 11, 10) in
  let c16_3 = p(p(p(p(c16_2, 12, 97), 13, 97), 14, 97), 15, 97) in
  let c16_4 = p(p(p(p(c16_3, 16, 32), 17, 50), 18, 48), 19, 48) in
  let c16_5 = p(p(p(p(c16_4, 20, 49), 21, 58), 22, 100), 23, 98) in
  let c16_6 = p(p(p(p(c16_5, 24, 56), 25, 58), 26, 58), 27, 49) in
  let c16_7 = p(p(p(p(c16_6, 28, 10), 29, 109), 30, 120), 31, 32) in
  let c16_8 = p(p(p(p(c16_7, 32, 109), 33, 97), 34, 105), 35, 108) in
  let c16_9 = p(p(p(p(c16_8, 36, 46), 37, 101), 38, 120), 39, 97) in
  let c16_10 = p(p(p(p(c16_9, 40, 109), 41, 112), 42, 108), 43, 101) in
  let c16_11 = p(p(p(p(c16_10, 44, 46), 45, 99), 46, 111), 47, 109) in
  let s0 = run_case(p(p(c16_11, 48, 46), 49, 10), 16, 50, 1) in
  let c17_0 = p(p(p(p(s0, 0, 116), 1, 116), 2, 108), 3, 32) in
  let s1 = run_case(p(p(p(c17_0, 4, 49), 5, 50), 6, 48), 17, 7, 1) in
  let s2 = run_case(s1, 18, 0, 0) in
  let c19_0 = p(p(p(p(s2, 0, 32), 1, 32), 2, 32), 3, 10) in
  let s3 = run_case(p(p(c19_0, 4, 9), 5, 10), 19, 6, 0) in
  let c20_0 = p(p(p(p(s3, 0, 59), 1, 32), 2, 111), 3, 110) in
  let c20_1 = p(p(p(p(c20_0, 4, 108), 5, 121), 6, 32), 7, 97) in
  let c20_2 = p(p(p(p(c20_1, 8, 32), 9, 99), 10, 111), 11, 109) in
  let c20_3 = p(p(p(p(c20_2, 12, 109), 13, 101), 14, 110), 15, 116) in
  let c20_4 = p(p(p(p(c20_3, 16, 10), 17, 59), 18, 32), 19, 97) in
  let c20_5 = p(p(p(p(c20_4, 20, 110), 21, 111), 22, 116), 23, 104) in
  let s4 = run_case(p(p(p(c20_5, 24, 101), 25, 114), 26, 10), 20, 27, 0) in
  let c21_0 = p(p(p(p(s4, 0, 35), 1, 32), 2, 98), 3, 97) in
  let c21_1 = p(p(p(p(c21_0, 4, 100), 5, 32), 6, 99), 7, 111) in
  let c21_2 = p(p(p(p(c21_1, 8, 109), 9, 109), 10, 101), 11, 110) in
  let c21_3 = p(p(p(p(c21_2, 12, 116), 13, 10), 14, 116), 15, 116) in
  let c21_4 = p(p(p(p(c21_3, 16, 108), 17, 32), 18, 51), 19, 48) in
  let s5 = run_case(p(p(c21_4, 20, 48), 21, 10), 21, 22, 0) in
  let c22_0 = p(p(p(p(s5, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c22_1 = p(p(p(p(c22_0, 4, 51), 5, 48), 6, 48), 7, 10) in
  let c22_2 = p(p(p(p(c22_1, 8, 35), 9, 32), 10, 98), 11, 97) in
  let s6 = run_case(p(p(c22_2, 12, 100), 13, 10), 22, 14, 0) in
  let s7 = run_case(p(p(s6, 0, 35), 1, 10), 23, 2, 0) in
  let c24_0 = p(p(p(p(s7, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c24_1 = p(p(p(p(c24_0, 4, 111), 5, 119), 6, 110), 7, 32) in
  let s8 = run_case(p(p(c24_1, 8, 49), 9, 10), 24, 10, 0) in
  let c25_0 = p(p(p(p(s8, 0, 110), 1, 97), 2, 112), 3, 116) in
  let c25_1 = p(p(p(p(c25_0, 4, 114), 5, 32), 6, 49), 7, 48) in
  let s9 = run_case(p(p(c25_1, 8, 48), 9, 10), 25, 10, 0) in
  let c26_0 = p(p(p(p(s9, 0, 112), 1, 111), 2, 114), 3, 116) in
  let s10 = run_case(p(p(p(p(c26_0, 4, 32), 5, 53), 6, 51), 7, 10), 26, 8, 0) in
  let c27_0 = p(p(p(p(s10, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c27_1 = p(p(p(p(c27_0, 4, 51), 5, 48), 6, 48), 7, 10) in
  let c27_2 = p(p(p(p(c27_1, 8, 116), 9, 116), 10, 108), 11, 32) in
  let s11 = run_case(p(p(p(p(c27_2, 12, 54), 13, 48), 14, 48), 15, 10), 27, 16, 0) in
  let c28_0 = p(p(p(p(s11, 0, 115), 1, 111), 2, 97), 3, 32) in
  let c28_1 = p(p(p(p(c28_0, 4, 110), 5, 115), 6, 49), 7, 46) in
  let c28_2 = p(p(p(p(c28_1, 8, 101), 9, 120), 10, 97), 11, 109) in
  let c28_3 = p(p(p(p(c28_2, 12, 112), 13, 108), 14, 101), 15, 46) in
  let c28_4 = p(p(p(p(c28_3, 16, 99), 17, 111), 18, 109), 19, 46) in
  let c28_5 = p(p(p(p(c28_4, 20, 10), 21, 115), 22, 111), 23, 97) in
  let c28_6 = p(p(p(p(c28_5, 24, 32), 25, 110), 26, 115), 27, 50) in
  let c28_7 = p(p(p(p(c28_6, 28, 46), 29, 101), 30, 120), 31, 97) in
  let c28_8 = p(p(p(p(c28_7, 32, 109), 33, 112), 34, 108), 35, 101) in
  let c28_9 = p(p(p(p(c28_8, 36, 46), 37, 99), 38, 111), 39, 109) in
  let s12 = run_case(p(p(c28_9, 40, 46), 41, 10), 28, 42, 0) in
  let c29_0 = p(p(p(p(s12, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c29_1 = p(p(p(p(c29_0, 4, 51), 5, 48), 6, 48), 7, 10) in
  let c29_2 = p(p(p(p(c29_1, 8, 115), 9, 111), 10, 97), 11, 32) in
  let c29_3 = p(p(p(p(c29_2, 12, 110), 13, 115), 14, 49), 15, 46) in
  let c29_4 = p(p(p(p(c29_3, 16, 101), 17, 120), 18, 97), 19, 109) in
  let c29_5 = p(p(p(p(c29_4, 20, 112), 21, 108), 22, 101), 23, 46) in
  let c29_6 = p(p(p(p(c29_5, 24, 99), 25, 111), 26, 109), 27, 46) in
  let c29_7 = p(p(p(p(c29_6, 28, 10), 29, 116), 30, 116), 31, 108) in
  let c29_8 = p(p(p(p(c29_7, 32, 32), 33, 57), 34, 48), 35, 48) in
  let s13 = run_case(p(c29_8, 36, 10), 29, 37, 0) in
  s13;

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 116), 1, 116), 2, 108), 3, 32) in
  let s0 = run_case(p(c30_0, 4, 10), 30, 5, 0) in
  let c31_0 = p(p(p(p(s0, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c31_1 = p(p(p(p(c31_0, 4, 59), 5, 32), 6, 99), 7, 109) in
  let s1 = run_case(p(p(c31_1, 8, 116), 9, 10), 31, 10, 0) in
  let c32_0 = p(p(p(p(s1, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c32_1 = p(p(p(p(c32_0, 4, 51), 5, 48), 6, 48), 7, 13) in
  let c32_2 = p(p(p(p(c32_1, 8, 115), 9, 111), 10, 97), 11, 32) in
  let c32_3 = p(p(p(p(c32_2, 12, 110), 13, 115), 14, 49), 15, 46) in
  let c32_4 = p(p(p(p(c32_3, 16, 101), 17, 120), 18, 97), 19, 109) in
  let c32_5 = p(p(p(p(c32_4, 20, 112), 21, 108), 22, 101), 23, 46) in
  let c32_6 = p(p(p(p(c32_5, 24, 99), 25, 111), 26, 109), 27, 46) in
  let s2 = run_case(p(c32_6, 28, 10), 32, 29, 0) in
  let c33_0 = p(p(p(p(s2, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c33_1 = p(p(p(p(c33_0, 4, 51), 5, 48), 6, 48), 7, 1) in
  let s3 = run_case(p(c33_1, 8, 10), 33, 9, 0) in
  let c34_0 = p(p(p(p(s3, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c34_1 = p(p(p(p(c34_0, 4, 51), 5, 48), 6, 48), 7, 7) in
  let s4 = run_case(p(c34_1, 8, 10), 34, 9, 0) in
  let c35_0 = p(p(p(p(s4, 0, 110), 1, 115), 2, 32), 3, 110) in
  let c35_1 = p(p(p(p(c35_0, 4, 115), 5, 49), 6, 46), 7, 101) in
  let c35_2 = p(p(p(p(c35_1, 8, 120), 9, 97), 10, 109), 11, 112) in
  let c35_3 = p(p(p(p(c35_2, 12, 108), 13, 101), 14, 46), 15, 99) in
  let c35_4 = p(p(p(p(c35_3, 16, 111), 17, 109), 18, 46), 19, 13) in
  let c35_5 = p(p(p(p(c35_4, 20, 10), 21, 97), 22, 32), 23, 49) in
  let c35_6 = p(p(p(p(c35_5, 24, 57), 25, 50), 26, 46), 27, 48) in
  let c35_7 = p(p(p(p(c35_6, 28, 46), 29, 50), 30, 46), 31, 49) in
  let s5 = run_case(p(p(p(c35_7, 32, 48), 33, 13), 34, 10), 35, 35, 1) in
  let c36_0 = p(p(p(p(s5, 0, 99), 1, 110), 2, 97), 3, 109) in
  let c36_1 = p(p(p(p(c36_0, 4, 101), 5, 32), 6, 97), 7, 108) in
  let c36_2 = p(p(p(p(c36_1, 8, 105), 9, 97), 10, 115), 11, 46) in
  let c36_3 = p(p(p(p(c36_2, 12, 101), 13, 120), 14, 97), 15, 109) in
  let c36_4 = p(p(p(p(c36_3, 16, 112), 17, 108), 18, 101), 19, 46) in
  let c36_5 = p(p(p(p(c36_4, 20, 99), 21, 111), 22, 109), 23, 46) in
  let c36_6 = p(p(p(p(c36_5, 24, 10), 25, 116), 26, 120), 27, 116) in
  let c36_7 = p(p(p(p(c36_6, 28, 32), 29, 115), 30, 112), 31, 102) in
  let s6 = run_case(p(p(c36_7, 32, 49), 33, 10), 36, 34, 1) in
  let c37_0 = p(p(p(p(s6, 0, 112), 1, 116), 2, 114), 3, 32) in
  let c37_1 = p(p(p(p(c37_0, 4, 114), 5, 101), 6, 118), 7, 46) in
  let c37_2 = p(p(p(p(c37_1, 8, 101), 9, 120), 10, 97), 11, 109) in
  let c37_3 = p(p(p(p(c37_2, 12, 112), 13, 108), 14, 101), 15, 46) in
  let c37_4 = p(p(p(p(c37_3, 16, 99), 17, 111), 18, 109), 19, 46) in
  let c37_5 = p(p(p(p(c37_4, 20, 13), 21, 10), 22, 116), 23, 116) in
  let c37_6 = p(p(p(p(c37_5, 24, 108), 25, 32), 26, 51), 27, 54) in
  let s7 = run_case(p(p(p(p(c37_6, 28, 48), 29, 48), 30, 13), 31, 10), 37, 32, 1) in
  let c38_0 = p(p(p(p(s7, 0, 10), 1, 10), 2, 115), 3, 111) in
  let c38_1 = p(p(p(p(c38_0, 4, 97), 5, 32), 6, 110), 7, 115) in
  let c38_2 = p(p(p(p(c38_1, 8, 49), 9, 46), 10, 101), 11, 120) in
  let c38_3 = p(p(p(p(c38_2, 12, 97), 13, 109), 14, 112), 15, 108) in
  let c38_4 = p(p(p(p(c38_3, 16, 101), 17, 46), 18, 99), 19, 111) in
  let s8 = run_case(p(p(p(p(c38_4, 20, 109), 21, 46), 22, 10), 23, 10), 38, 24, 1) in
  let c39_0 = p(p(p(p(s8, 0, 116), 1, 116), 2, 32), 3, 51) in
  let s9 = run_case(p(p(p(c39_0, 4, 48), 5, 48), 6, 10), 39, 7, 0) in
  let c40_0 = p(p(p(p(s9, 0, 116), 1, 116), 2, 108), 3, 120) in
  let c40_1 = p(p(p(p(c40_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let s10 = run_case(p(c40_1, 8, 10), 40, 9, 0) in
  let c41_0 = p(p(p(p(s10, 0, 111), 1, 114), 2, 105), 3, 103) in
  let c41_1 = p(p(p(p(c41_0, 4, 105), 5, 110), 6, 32), 7, 101) in
  let c41_2 = p(p(p(p(c41_1, 8, 120), 9, 97), 10, 109), 11, 112) in
  let c41_3 = p(p(p(p(c41_2, 12, 108), 13, 101), 14, 46), 15, 111) in
  let c41_4 = p(p(p(p(c41_3, 16, 114), 17, 103), 18, 46), 19, 32) in
  let c41_5 = p(p(p(p(c41_4, 20, 59), 21, 32), 22, 122), 23, 111) in
  let s11 = run_case(p(p(p(c41_5, 24, 110), 25, 101), 26, 10), 41, 27, 1) in
  let c42_0 = p(p(p(p(s11, 0, 115), 1, 111), 2, 97), 3, 32) in
  let c42_1 = p(p(p(p(c42_0, 4, 110), 5, 115), 6, 49), 7, 46) in
  let c42_2 = p(p(p(p(c42_1, 8, 101), 9, 120), 10, 97), 11, 109) in
  let c42_3 = p(p(p(p(c42_2, 12, 112), 13, 108), 14, 101), 15, 46) in
  let c42_4 = p(p(p(p(c42_3, 16, 99), 17, 111), 18, 109), 19, 46) in
  let c42_5 = p(p(p(p(c42_4, 20, 10), 21, 59), 22, 32), 23, 109) in
  let c42_6 = p(p(p(p(c42_5, 24, 105), 25, 100), 26, 10), 27, 115) in
  let c42_7 = p(p(p(p(c42_6, 28, 111), 29, 97), 30, 32), 31, 110) in
  let c42_8 = p(p(p(p(c42_7, 32, 115), 33, 50), 34, 46), 35, 101) in
  let c42_9 = p(p(p(p(c42_8, 36, 120), 37, 97), 38, 109), 39, 112) in
  let c42_10 = p(p(p(p(c42_9, 40, 108), 41, 101), 42, 46), 43, 99) in
  let s12 = run_case(p(p(p(p(c42_10, 44, 111), 45, 109), 46, 46), 47, 10), 42, 48, 0) in
  let c43_0 = p(p(p(p(s12, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c43_1 = p(p(p(p(c43_0, 4, 51), 5, 54), 6, 48), 7, 48) in
  let c43_2 = p(p(p(p(c43_1, 8, 10), 9, 111), 10, 114), 11, 105) in
  let c43_3 = p(p(p(p(c43_2, 12, 103), 13, 105), 14, 110), 15, 32) in
  let c43_4 = p(p(p(p(c43_3, 16, 101), 17, 120), 18, 97), 19, 109) in
  let c43_5 = p(p(p(p(c43_4, 20, 112), 21, 108), 22, 101), 23, 46) in
  let c43_6 = p(p(p(p(c43_5, 24, 99), 25, 111), 26, 109), 27, 46) in
  let c43_7 = p(p(p(p(c43_6, 28, 10), 29, 115), 30, 111), 31, 97) in
  let c43_8 = p(p(p(p(c43_7, 32, 32), 33, 110), 34, 115), 35, 49) in
  let c43_9 = p(p(p(p(c43_8, 36, 46), 37, 101), 38, 120), 39, 97) in
  let c43_10 = p(p(p(p(c43_9, 40, 109), 41, 112), 42, 108), 43, 101) in
  let c43_11 = p(p(p(p(c43_10, 44, 46), 45, 99), 46, 111), 47, 109) in
  let c43_12 = p(p(p(p(c43_11, 48, 46), 49, 10), 50, 110), 51, 115) in
  let c43_13 = p(p(p(p(c43_12, 52, 32), 53, 110), 54, 115), 55, 49) in
  let c43_14 = p(p(p(p(c43_13, 56, 46), 57, 101), 58, 120), 59, 97) in
  let c43_15 = p(p(p(p(c43_14, 60, 109), 61, 112), 62, 108), 63, 101) in
  let c43_16 = p(p(p(p(c43_15, 64, 46), 65, 99), 66, 111), 67, 109) in
  let c43_17 = p(p(p(p(c43_16, 68, 46), 69, 10), 70, 97), 71, 32) in
  let c43_18 = p(p(p(p(c43_17, 72, 49), 73, 57), 74, 50), 75, 46) in
  let c43_19 = p(p(p(p(c43_18, 76, 48), 77, 46), 78, 50), 79, 46) in
  let s13 = run_case(p(p(c43_19, 80, 49), 81, 10), 43, 82, 1) in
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
  wr(s10, 7943, 1313036849);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
