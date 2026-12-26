fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 9 && h == 487195186) ? 0 :
  (len == 6 && h == 93631122) ? 1 :
  (len == 4 && h == 3446913) ? 2 :
  (len == 7 && h == 496494983) ? 3 :
  (len == 10 && h == 12073562) ? 4 :
  (len == 3 && h == 114213) ? 5 :
  (len == 5 && h == 95458899) ? 6 :
  (len == 3 && h == 114657) ? 7 :
  (len == 3 && h == 115649) ? 8 :
  (len == 5 && h == 108405416) ? 9 :
  (len == 7 && h == 296701281) ? 10 :
  (len == 5 && h == 97513095) ? 11 : -1;

fn is_block_kw(id:int) -> int = 0;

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
  let is_cmt = (c == 33 || (c == 35 || c == 59)) ? 1 : 0 in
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
  let is_cmt = (c == 33 || (c == 35 || c == 59)) ? 1 : 0 in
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
  let c1_0 = p(p(p(p(s0, 0, 35), 1, 32), 2, 99), 3, 111) in
  let c1_1 = p(p(p(p(c1_0, 4, 109), 5, 109), 6, 101), 7, 110) in
  let s1 = run_case(p(p(c1_1, 8, 116), 9, 10), 1, 10, 0) in
  let c2_0 = p(p(p(p(s1, 0, 59), 1, 32), 2, 115), 3, 101) in
  let c2_1 = p(p(p(p(c2_0, 4, 109), 5, 105), 6, 32), 7, 99) in
  let c2_2 = p(p(p(p(c2_1, 8, 111), 9, 109), 10, 109), 11, 101) in
  let s2 = run_case(p(p(p(c2_2, 12, 110), 13, 116), 14, 10), 2, 15, 0) in
  let c3_0 = p(p(p(p(s2, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c3_1 = p(p(p(p(c3_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c3_2 = p(p(p(p(c3_1, 8, 114), 9, 32), 10, 49), 11, 46) in
  let c3_3 = p(p(p(p(c3_2, 12, 49), 13, 46), 14, 49), 15, 46) in
  let s3 = run_case(p(p(c3_3, 16, 49), 17, 10), 3, 18, 1) in
  let c4_0 = p(p(p(p(s3, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c4_1 = p(p(p(p(c4_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c4_2 = p(p(p(p(c4_1, 8, 114), 9, 32), 10, 56), 11, 46) in
  let c4_3 = p(p(p(p(c4_2, 12, 56), 13, 46), 14, 56), 15, 46) in
  let s4 = run_case(p(p(p(c4_3, 16, 56), 17, 13), 18, 10), 4, 19, 1) in
  let c5_0 = p(p(p(p(s4, 0, 112), 1, 114), 2, 101), 3, 102) in
  let c5_1 = p(p(p(p(c5_0, 4, 105), 5, 120), 6, 32), 7, 54) in
  let c5_2 = p(p(p(p(c5_1, 8, 52), 9, 58), 10, 102), 11, 102) in
  let c5_3 = p(p(p(p(c5_2, 12, 57), 13, 98), 14, 58), 15, 58) in
  let s5 = run_case(p(c5_3, 16, 10), 5, 17, 1) in
  let c6_0 = p(p(p(p(s5, 0, 112), 1, 111), 2, 114), 3, 116) in
  let s6 = run_case(p(p(p(p(c6_0, 4, 32), 5, 53), 6, 51), 7, 10), 6, 8, 1) in
  let c7_0 = p(p(p(p(s6, 0, 112), 1, 105), 2, 100), 3, 102) in
  let c7_1 = p(p(p(p(c7_0, 4, 105), 5, 108), 6, 101), 7, 32) in
  let c7_2 = p(p(p(p(c7_1, 8, 47), 9, 114), 10, 117), 11, 110) in
  let c7_3 = p(p(p(p(c7_2, 12, 47), 13, 116), 14, 111), 15, 116) in
  let c7_4 = p(p(p(p(c7_3, 16, 100), 17, 46), 18, 112), 19, 105) in
  let s7 = run_case(p(p(c7_4, 20, 100), 21, 10), 7, 22, 1) in
  let c8_0 = p(p(p(p(s7, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c8_1 = p(p(p(p(c8_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c8_2 = p(p(p(p(c8_1, 8, 101), 9, 115), 10, 32), 11, 101) in
  let s8 = run_case(p(p(p(p(c8_2, 12, 116), 13, 104), 14, 48), 15, 10), 8, 16, 1) in
  let c9_0 = p(p(p(p(s8, 0, 115), 1, 116), 2, 102), 3, 32) in
  let s9 = run_case(p(p(p(c9_0, 4, 111), 5, 110), 6, 10), 9, 7, 1) in
  let c10_0 = p(p(p(p(s9, 0, 100), 1, 101), 2, 98), 3, 117) in
  let s10 = run_case(p(p(p(p(c10_0, 4, 103), 5, 32), 6, 50), 7, 10), 10, 8, 1) in
  let c11_0 = p(p(p(p(s10, 0, 116), 1, 99), 2, 112), 3, 32) in
  let s11 = run_case(p(p(p(c11_0, 4, 111), 5, 110), 6, 10), 11, 7, 1) in
  let c12_0 = p(p(p(p(s11, 0, 117), 1, 100), 2, 112), 3, 32) in
  let s12 = run_case(p(p(p(c12_0, 4, 111), 5, 110), 6, 10), 12, 7, 1) in
  let c13_0 = p(p(p(p(s12, 0, 114), 1, 101), 2, 116), 3, 114) in
  let s13 = run_case(p(p(p(p(c13_0, 4, 121), 5, 32), 6, 51), 7, 10), 13, 8, 1) in
  let c14_0 = p(p(p(p(s13, 0, 116), 1, 105), 2, 109), 3, 101) in
  let c14_1 = p(p(p(p(c14_0, 4, 111), 5, 117), 6, 116), 7, 32) in
  let s14 = run_case(p(p(c14_1, 8, 53), 9, 10), 14, 10, 1) in
  let c15_0 = p(p(p(p(s14, 0, 102), 1, 108), 2, 97), 3, 103) in
  let c15_1 = p(p(p(p(c15_0, 4, 115), 5, 32), 6, 100), 7, 110) in
  run_case(p(p(p(p(c15_1, 8, 115), 9, 54), 10, 52), 11, 10), 15, 12, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 35), 1, 32), 2, 104), 3, 100) in
  let c16_1 = p(p(p(p(c16_0, 4, 114), 5, 10), 6, 102), 7, 111) in
  let c16_2 = p(p(p(p(c16_1, 8, 114), 9, 119), 10, 97), 11, 114) in
  let c16_3 = p(p(p(p(c16_2, 12, 100), 13, 101), 14, 114), 15, 32) in
  let c16_4 = p(p(p(p(c16_3, 16, 49), 17, 46), 18, 49), 19, 46) in
  let c16_5 = p(p(p(p(c16_4, 20, 49), 21, 46), 22, 49), 23, 10) in
  let c16_6 = p(p(p(p(c16_5, 24, 112), 25, 114), 26, 101), 27, 102) in
  let c16_7 = p(p(p(p(c16_6, 28, 105), 29, 120), 30, 32), 31, 54) in
  let c16_8 = p(p(p(p(c16_7, 32, 52), 33, 58), 34, 102), 35, 102) in
  let c16_9 = p(p(p(p(c16_8, 36, 57), 37, 98), 38, 58), 39, 58) in
  let s16 = run_case(p(c16_9, 40, 10), 16, 41, 1) in
  let c17_0 = p(p(p(p(s16, 0, 59), 1, 32), 2, 104), 3, 100) in
  let c17_1 = p(p(p(p(c17_0, 4, 114), 5, 10), 6, 112), 7, 111) in
  let c17_2 = p(p(p(p(c17_1, 8, 114), 9, 116), 10, 32), 11, 53) in
  let c17_3 = p(p(p(p(c17_2, 12, 51), 13, 53), 14, 51), 15, 13) in
  let c17_4 = p(p(p(p(c17_3, 16, 10), 17, 116), 18, 105), 19, 109) in
  let c17_5 = p(p(p(p(c17_4, 20, 101), 21, 111), 22, 117), 23, 116) in
  let s17 = run_case(p(p(p(p(c17_5, 24, 32), 25, 51), 26, 13), 27, 10), 17, 28, 1) in
  let c18_0 = p(p(p(p(s17, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c18_1 = p(p(p(p(c18_0, 4, 32), 5, 53), 6, 51), 7, 10) in
  let c18_2 = p(p(p(p(c18_1, 8, 112), 9, 111), 10, 114), 11, 116) in
  let c18_3 = p(p(p(p(c18_2, 12, 32), 13, 53), 14, 51), 15, 53) in
  let s18 = run_case(p(p(c18_3, 16, 51), 17, 10), 18, 18, 1) in
  let c19_0 = p(p(p(p(s18, 0, 102), 1, 108), 2, 97), 3, 103) in
  let c19_1 = p(p(p(p(c19_0, 4, 115), 5, 32), 6, 97), 7, 10) in
  let c19_2 = p(p(p(p(c19_1, 8, 102), 9, 108), 10, 97), 11, 103) in
  let s19 = run_case(p(p(p(p(c19_2, 12, 115), 13, 32), 14, 98), 15, 10), 19, 16, 1) in
  let c20_0 = p(p(p(p(s19, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c20_1 = p(p(p(p(c20_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c20_2 = p(p(p(p(c20_1, 8, 114), 9, 32), 10, 49), 11, 46) in
  let c20_3 = p(p(p(p(c20_2, 12, 49), 13, 46), 14, 49), 15, 46) in
  let c20_4 = p(p(p(p(c20_3, 16, 49), 17, 32), 18, 35), 19, 32) in
  let s20 = run_case(p(p(p(c20_4, 20, 111), 21, 107), 22, 10), 20, 23, 1) in
  let c21_0 = p(p(p(p(s20, 0, 10), 1, 10), 2, 112), 3, 111) in
  let c21_1 = p(p(p(p(c21_0, 4, 114), 5, 116), 6, 32), 7, 53) in
  let s21 = run_case(p(p(p(c21_1, 8, 51), 9, 10), 10, 10), 21, 11, 1) in
  let c22_0 = p(p(p(p(s21, 0, 105), 1, 110), 2, 116), 3, 101) in
  let c22_1 = p(p(p(p(c22_0, 4, 114), 5, 102), 6, 97), 7, 99) in
  let c22_2 = p(p(p(p(c22_1, 8, 101), 9, 115), 10, 32), 11, 108) in
  let c22_3 = p(p(p(p(c22_2, 12, 111), 13, 32), 14, 101), 15, 116) in
  let c22_4 = p(p(p(p(c22_3, 16, 104), 17, 48), 18, 10), 19, 115) in
  let c22_5 = p(p(p(p(c22_4, 20, 116), 21, 102), 22, 32), 23, 111) in
  let s22 = run_case(p(p(p(c22_5, 24, 102), 25, 102), 26, 10), 22, 27, 1) in
  let c23_0 = p(p(p(p(s22, 0, 116), 1, 99), 2, 112), 3, 32) in
  let c23_1 = p(p(p(p(c23_0, 4, 111), 5, 102), 6, 102), 7, 10) in
  let c23_2 = p(p(p(p(c23_1, 8, 117), 9, 100), 10, 112), 11, 32) in
  let s23 = run_case(p(p(p(c23_2, 12, 111), 13, 110), 14, 10), 23, 15, 1) in
  let c24_0 = p(p(p(p(s23, 0, 114), 1, 101), 2, 116), 3, 114) in
  let c24_1 = p(p(p(p(c24_0, 4, 121), 5, 32), 6, 50), 7, 10) in
  let c24_2 = p(p(p(p(c24_1, 8, 100), 9, 101), 10, 98), 11, 117) in
  let s24 = run_case(p(p(p(p(c24_2, 12, 103), 13, 32), 14, 49), 15, 10), 24, 16, 1) in
  let c25_0 = p(p(p(p(s24, 0, 112), 1, 111), 2, 114), 3, 116) in
  let s25 = run_case(p(p(p(c25_0, 4, 32), 5, 53), 6, 51), 25, 7, 1) in
  let c26_0 = p(p(p(p(s25, 0, 112), 1, 105), 2, 100), 3, 102) in
  let c26_1 = p(p(p(p(c26_0, 4, 105), 5, 108), 6, 101), 7, 32) in
  let s26 = run_case(p(p(p(c26_1, 8, 47), 9, 112), 10, 10), 26, 11, 1) in
  let c27_0 = p(p(p(p(s26, 0, 112), 1, 114), 2, 101), 3, 102) in
  let c27_1 = p(p(p(p(c27_0, 4, 105), 5, 120), 6, 32), 7, 50) in
  let c27_2 = p(p(p(p(c27_1, 8, 48), 9, 48), 10, 49), 11, 58) in
  let c27_3 = p(p(p(p(c27_2, 12, 100), 13, 98), 14, 56), 15, 58) in
  let c27_4 = p(p(p(p(c27_3, 16, 58), 17, 13), 18, 10), 19, 114) in
  let c27_5 = p(p(p(p(c27_4, 20, 101), 21, 116), 22, 114), 23, 121) in
  let s27 = run_case(p(p(p(p(c27_5, 24, 32), 25, 52), 26, 13), 27, 10), 27, 28, 1) in
  let c28_0 = p(p(p(p(s27, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c28_1 = p(p(p(p(c28_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c28_2 = p(p(p(p(c28_1, 8, 114), 9, 32), 10, 57), 11, 46) in
  let c28_3 = p(p(p(p(c28_2, 12, 57), 13, 46), 14, 57), 15, 46) in
  let c28_4 = p(p(p(p(c28_3, 16, 57), 17, 32), 18, 59), 19, 32) in
  let c28_5 = p(p(p(p(c28_4, 20, 105), 21, 110), 22, 108), 23, 105) in
  let s28 = run_case(p(p(p(c28_5, 24, 110), 25, 101), 26, 10), 28, 27, 1) in
  let c29_0 = p(p(p(p(s28, 0, 116), 1, 105), 2, 109), 3, 101) in
  let c29_1 = p(p(p(p(c29_0, 4, 111), 5, 117), 6, 116), 7, 32) in
  let c29_2 = p(p(p(p(c29_1, 8, 49), 9, 48), 10, 10), 11, 102) in
  let c29_3 = p(p(p(p(c29_2, 12, 108), 13, 97), 14, 103), 15, 115) in
  let c29_4 = p(p(p(p(c29_3, 16, 32), 17, 115), 18, 116), 19, 114) in
  run_case(p(p(p(p(c29_4, 20, 105), 21, 99), 22, 116), 23, 10), 29, 24, 1);

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c30_1 = p(p(p(p(c30_0, 4, 111), 5, 119), 6, 110), 7, 32) in
  let s30 = run_case(p(p(c30_1, 8, 49), 9, 10), 30, 10, 0) in
  let c31_0 = p(p(p(p(s30, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c31_1 = p(p(p(p(c31_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let s31 = run_case(p(p(c31_1, 8, 114), 9, 10), 31, 10, 0) in
  let c32_0 = p(p(p(p(s31, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c32_1 = p(p(p(p(c32_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c32_2 = p(p(p(p(c32_1, 8, 114), 9, 32), 10, 49), 11, 46) in
  let c32_3 = p(p(p(p(c32_2, 12, 49), 13, 46), 14, 49), 15, 46) in
  let c32_4 = p(p(p(p(c32_3, 16, 49), 17, 10), 18, 102), 19, 111) in
  let c32_5 = p(p(p(p(c32_4, 20, 114), 21, 119), 22, 97), 23, 114) in
  let c32_6 = p(p(p(p(c32_5, 24, 100), 25, 101), 26, 114), 27, 32) in
  let c32_7 = p(p(p(p(c32_6, 28, 56), 29, 46), 30, 56), 31, 46) in
  let s32 = run_case(p(p(p(p(c32_7, 32, 56), 33, 46), 34, 56), 35, 10), 32, 36, 0) in
  let c33_0 = p(p(p(p(s32, 0, 112), 1, 114), 2, 101), 3, 102) in
  let c33_1 = p(p(p(p(c33_0, 4, 105), 5, 120), 6, 32), 7, 54) in
  let c33_2 = p(p(p(p(c33_1, 8, 52), 9, 58), 10, 102), 11, 102) in
  let c33_3 = p(p(p(p(c33_2, 12, 57), 13, 98), 14, 58), 15, 58) in
  let c33_4 = p(p(p(p(c33_3, 16, 10), 17, 112), 18, 114), 19, 101) in
  let c33_5 = p(p(p(p(c33_4, 20, 102), 21, 105), 22, 120), 23, 32) in
  let c33_6 = p(p(p(p(c33_5, 24, 50), 25, 48), 26, 48), 27, 49) in
  let c33_7 = p(p(p(p(c33_6, 28, 58), 29, 100), 30, 98), 31, 56) in
  let s33 = run_case(p(p(p(c33_7, 32, 58), 33, 58), 34, 10), 33, 35, 0) in
  let c34_0 = p(p(p(p(s33, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c34_1 = p(p(p(p(c34_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c34_2 = p(p(p(p(c34_1, 8, 114), 9, 32), 10, 49), 11, 46) in
  let c34_3 = p(p(p(p(c34_2, 12, 49), 13, 46), 14, 49), 15, 46) in
  let c34_4 = p(p(p(p(c34_3, 16, 49), 17, 13), 18, 10), 19, 102) in
  let c34_5 = p(p(p(p(c34_4, 20, 111), 21, 114), 22, 119), 23, 97) in
  let c34_6 = p(p(p(p(c34_5, 24, 114), 25, 100), 26, 101), 27, 114) in
  let c34_7 = p(p(p(p(c34_6, 28, 32), 29, 57), 30, 46), 31, 57) in
  let c34_8 = p(p(p(p(c34_7, 32, 46), 33, 57), 34, 46), 35, 57) in
  let s34 = run_case(p(p(c34_8, 36, 13), 37, 10), 34, 38, 0) in
  let c35_0 = p(p(p(p(s34, 0, 112), 1, 114), 2, 101), 3, 102) in
  let c35_1 = p(p(p(p(c35_0, 4, 105), 5, 120), 6, 32), 7, 54) in
  let c35_2 = p(p(p(p(c35_1, 8, 52), 9, 58), 10, 102), 11, 102) in
  let c35_3 = p(p(p(p(c35_2, 12, 57), 13, 98), 14, 58), 15, 58) in
  let c35_4 = p(p(p(p(c35_3, 16, 10), 17, 59), 18, 32), 19, 115) in
  let c35_5 = p(p(p(p(c35_4, 20, 101), 21, 112), 22, 10), 23, 112) in
  let c35_6 = p(p(p(p(c35_5, 24, 114), 25, 101), 26, 102), 27, 105) in
  let c35_7 = p(p(p(p(c35_6, 28, 120), 29, 32), 30, 50), 31, 48) in
  let c35_8 = p(p(p(p(c35_7, 32, 48), 33, 49), 34, 58), 35, 100) in
  let c35_9 = p(p(p(p(c35_8, 36, 98), 37, 56), 38, 58), 39, 58) in
  let s35 = run_case(p(c35_9, 40, 10), 35, 41, 0) in
  let c36_0 = p(p(p(p(s35, 0, 102), 1, 111), 2, 114), 3, 119) in
  let c36_1 = p(p(p(p(c36_0, 4, 97), 5, 114), 6, 100), 7, 101) in
  let c36_2 = p(p(p(p(c36_1, 8, 114), 9, 0), 10, 49), 11, 46) in
  let c36_3 = p(p(p(p(c36_2, 12, 49), 13, 46), 14, 49), 15, 46) in
  let s36 = run_case(p(p(c36_3, 16, 49), 17, 10), 36, 18, 0) in
  let c37_0 = p(p(p(p(s36, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c37_1 = p(p(p(p(c37_0, 4, 32), 5, 53), 6, 51), 7, 1) in
  let s37 = run_case(p(c37_1, 8, 10), 37, 9, 0) in
  let c38_0 = p(p(p(p(s37, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c38_1 = p(p(p(p(c38_0, 4, 32), 5, 53), 6, 51), 7, 7) in
  let s38 = run_case(p(c38_1, 8, 10), 38, 9, 0) in
  let c39_0 = p(p(p(p(s38, 0, 112), 1, 111), 2, 114), 3, 116) in
  let c39_1 = p(p(p(p(c39_0, 4, 32), 5, 53), 6, 51), 7, 127) in
  let s39 = run_case(p(c39_1, 8, 10), 39, 9, 0) in
  let c40_0 = p(p(p(p(s39, 0, 98), 1, 97), 2, 100), 3, 107) in
  let s40 = run_case(p(p(p(c40_0, 4, 101), 5, 121), 6, 10), 40, 7, 0) in
  let c41_0 = p(p(p(p(s40, 0, 70), 1, 79), 2, 82), 3, 87) in
  let c41_1 = p(p(p(p(c41_0, 4, 65), 5, 82), 6, 68), 7, 69) in
  let c41_2 = p(p(p(p(c41_1, 8, 82), 9, 32), 10, 49), 11, 46) in
  let c41_3 = p(p(p(p(c41_2, 12, 49), 13, 46), 14, 49), 15, 46) in
  let s41 = run_case(p(p(c41_3, 16, 49), 17, 10), 41, 18, 0) in
  let c42_0 = p(p(p(p(s41, 0, 112), 1, 111), 2, 114), 3, 116) in
  let s42 = run_case(p(p(p(p(c42_0, 4, 32), 5, 53), 6, 51), 7, 13), 42, 8, 0) in
  let c43_0 = p(p(p(p(s42, 0, 32), 1, 112), 2, 111), 3, 114) in
  let c43_1 = p(p(p(p(c43_0, 4, 116), 5, 32), 6, 53), 7, 51) in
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
  wr(s10, 7943, 1414485041);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
