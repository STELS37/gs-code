fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = c == 95 ? 1 : ((is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0);
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  len == 6 && h == 508104135 ? 0 :
  len == 4 && h == 3744684 ? 1 :
  len == 4 && h == 3143036 ? 2 :
  len == 6 && h == 65122086 ? 3 :
  len == 3 && h == 115180 ? 4 :
  len == 6 && h == 167902708 ? 5 :
  len == 7 && h == 11703003 ? 6 :
  len == 5 && h == 108405416 ? 7 :
  len == 6 && h == 321453343 ? 8 :
  len == 7 && h == 527667214 ? 9 :
  len == 4 && h == 3575610 ? 10 :
  len == 6 && h == 284415172 ? 11 :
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
  let is_cmt = (c == 35 || c == 59) ? 1 : 0 in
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
  let is_cmt = (c == 35 || c == 59) ? 1 : 0 in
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
  let c0_0 = p(p(p(p(s, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c0_1 = p(p(p(p(c0_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c0_2 = p(p(p(p(c0_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c0_3 = p(p(p(p(c0_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s0 = run_case(p(c0_3, 16, 10), 0, 17, 1) in
  let c1_0 = p(p(p(p(s0, 0, 122), 1, 111), 2, 110), 3, 101) in
  let c1_1 = p(p(p(p(c1_0, 4, 32), 5, 101), 6, 120), 7, 97) in
  let c1_2 = p(p(p(p(c1_1, 8, 109), 9, 112), 10, 108), 11, 101) in
  let c1_3 = p(p(p(p(c1_2, 12, 46), 13, 99), 14, 111), 15, 109) in
  let s1 = run_case(p(c1_3, 16, 10), 1, 17, 1) in
  let c2_0 = p(p(p(p(s1, 0, 102), 1, 105), 2, 108), 3, 101) in
  let c2_1 = p(p(p(p(c2_0, 4, 32), 5, 101), 6, 120), 7, 97) in
  let c2_2 = p(p(p(p(c2_1, 8, 109), 9, 112), 10, 108), 11, 101) in
  let c2_3 = p(p(p(p(c2_2, 12, 46), 13, 122), 14, 111), 15, 110) in
  let s2 = run_case(p(p(c2_3, 16, 101), 17, 10), 2, 18, 1) in
  let c3_0 = p(p(p(p(s2, 0, 111), 1, 114), 2, 105), 3, 103) in
  let c3_1 = p(p(p(p(c3_0, 4, 105), 5, 110), 6, 32), 7, 101) in
  let c3_2 = p(p(p(p(c3_1, 8, 120), 9, 97), 10, 109), 11, 112) in
  let c3_3 = p(p(p(p(c3_2, 12, 108), 13, 101), 14, 46), 15, 99) in
  let s3 = run_case(p(p(p(p(c3_3, 16, 111), 17, 109), 18, 46), 19, 10), 3, 20, 1) in
  let c4_0 = p(p(p(p(s3, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c4_1 = p(p(p(p(c4_0, 4, 51), 5, 54), 6, 48), 7, 48) in
  let s4 = run_case(p(c4_1, 8, 10), 4, 9, 1) in
  let c5_0 = p(p(p(p(s4, 0, 115), 1, 101), 2, 114), 3, 105) in
  let c5_1 = p(p(p(p(c5_0, 4, 97), 5, 108), 6, 32), 7, 50) in
  let c5_2 = p(p(p(p(c5_1, 8, 48), 9, 50), 10, 54), 11, 49) in
  let c5_3 = p(p(p(p(c5_2, 12, 50), 13, 50), 14, 54), 15, 48) in
  let s5 = run_case(p(p(c5_3, 16, 49), 17, 10), 5, 18, 1) in
  let c6_0 = p(p(p(p(s5, 0, 114), 1, 101), 2, 102), 3, 114) in
  let c6_1 = p(p(p(p(c6_0, 4, 101), 5, 115), 6, 104), 7, 32) in
  let c6_2 = p(p(p(p(c6_1, 8, 55), 9, 50), 10, 48), 11, 48) in
  let s6 = run_case(p(c6_2, 12, 10), 6, 13, 1) in
  let c7_0 = p(p(p(p(s6, 0, 114), 1, 101), 2, 116), 3, 114) in
  let c7_1 = p(p(p(p(c7_0, 4, 121), 5, 32), 6, 57), 7, 48) in
  let s7 = run_case(p(p(c7_1, 8, 48), 9, 10), 7, 10, 1) in
  let c8_0 = p(p(p(p(s7, 0, 101), 1, 120), 2, 112), 3, 105) in
  let c8_1 = p(p(p(p(c8_0, 4, 114), 5, 101), 6, 32), 7, 49) in
  let c8_2 = p(p(p(p(c8_1, 8, 50), 9, 48), 10, 57), 11, 54) in
  let s8 = run_case(p(p(p(c8_2, 12, 48), 13, 48), 14, 10), 8, 15, 1) in
  let c9_0 = p(p(p(p(s8, 0, 109), 1, 105), 2, 110), 3, 105) in
  let c9_1 = p(p(p(p(c9_0, 4, 109), 5, 117), 6, 109), 7, 32) in
  let s9 = run_case(p(p(p(p(c9_1, 8, 51), 9, 48), 10, 48), 11, 10), 9, 12, 1) in
  let c10_0 = p(p(p(p(s9, 0, 116), 1, 121), 2, 112), 3, 101) in
  let c10_1 = p(p(p(p(c10_0, 4, 32), 5, 109), 6, 97), 7, 115) in
  let s10 = run_case(p(p(p(p(c10_1, 8, 116), 9, 101), 10, 114), 11, 10), 10, 12, 1) in
  let c11_0 = p(p(p(p(s10, 0, 100), 1, 111), 2, 109), 3, 97) in
  let c11_1 = p(p(p(p(c11_0, 4, 105), 5, 110), 6, 32), 7, 101) in
  let c11_2 = p(p(p(p(c11_1, 8, 120), 9, 97), 10, 109), 11, 112) in
  let c11_3 = p(p(p(p(c11_2, 12, 108), 13, 101), 14, 46), 15, 111) in
  let s11 = run_case(p(p(p(c11_3, 16, 114), 17, 103), 18, 10), 11, 19, 1) in
  let c12_0 = p(p(p(p(s11, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c12_1 = p(p(p(p(c12_0, 4, 101), 5, 110), 6, 32), 7, 48) in
  let c12_2 = p(p(p(p(c12_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let c12_3 = p(p(p(p(c12_2, 12, 46), 13, 48), 14, 13), 15, 10) in
  let c12_4 = p(p(p(p(c12_3, 16, 122), 17, 111), 18, 110), 19, 101) in
  let c12_5 = p(p(p(p(c12_4, 20, 32), 21, 116), 22, 101), 23, 115) in
  let c12_6 = p(p(p(p(c12_5, 24, 116), 25, 46), 26, 111), 27, 114) in
  let s12 = run_case(p(p(p(c12_6, 28, 103), 29, 13), 30, 10), 12, 31, 1) in
  let c13_0 = p(p(p(p(s12, 0, 35), 1, 32), 2, 104), 3, 97) in
  let c13_1 = p(p(p(p(c13_0, 4, 115), 5, 104), 6, 32), 7, 99) in
  let c13_2 = p(p(p(p(c13_1, 8, 111), 9, 109), 10, 109), 11, 101) in
  let c13_3 = p(p(p(p(c13_2, 12, 110), 13, 116), 14, 10), 15, 108) in
  let c13_4 = p(p(p(p(c13_3, 16, 105), 17, 115), 18, 116), 19, 101) in
  let c13_5 = p(p(p(p(c13_4, 20, 110), 21, 32), 22, 49), 23, 50) in
  let c13_6 = p(p(p(p(c13_5, 24, 55), 25, 46), 26, 48), 27, 46) in
  let s13 = run_case(p(p(p(p(c13_6, 28, 48), 29, 46), 30, 49), 31, 10), 13, 32, 1) in
  let c14_0 = p(p(p(p(s13, 0, 102), 1, 105), 2, 108), 3, 101) in
  let c14_1 = p(p(p(p(c14_0, 4, 32), 5, 97), 6, 46), 7, 122) in
  let c14_2 = p(p(p(p(c14_1, 8, 111), 9, 110), 10, 101), 11, 10) in
  let c14_3 = p(p(p(p(c14_2, 12, 35), 13, 32), 14, 109), 15, 105) in
  let c14_4 = p(p(p(p(c14_3, 16, 100), 17, 10), 18, 116), 19, 116) in
  let c14_5 = p(p(p(p(c14_4, 20, 108), 21, 32), 22, 54), 23, 48) in
  let s14 = run_case(p(p(c14_5, 24, 48), 25, 10), 14, 26, 1) in
  let c15_0 = p(p(p(p(s14, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c15_1 = p(p(p(p(c15_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c15_2 = p(p(p(p(c15_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c15_3 = p(p(p(p(c15_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c15_4 = p(p(p(p(c15_3, 16, 10), 17, 115), 18, 101), 19, 114) in
  let c15_5 = p(p(p(p(c15_4, 20, 105), 21, 97), 22, 108), 23, 32) in
  let s15 = run_case(p(p(c15_5, 24, 49), 25, 10), 15, 26, 1) in
  s15;

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c16_1 = p(p(p(p(c16_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c16_2 = p(p(p(p(c16_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c16_3 = p(p(p(p(c16_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c16_4 = p(p(p(p(c16_3, 16, 32), 17, 35), 18, 32), 19, 105) in
  let c16_5 = p(p(p(p(c16_4, 20, 110), 21, 108), 22, 105), 23, 110) in
  let s0 = run_case(p(p(c16_5, 24, 101), 25, 10), 16, 26, 1) in
  let c17_0 = p(p(p(p(s0, 0, 122), 1, 111), 2, 110), 3, 101) in
  let c17_1 = p(p(p(p(c17_0, 4, 32), 5, 101), 6, 120), 7, 97) in
  let c17_2 = p(p(p(p(c17_1, 8, 109), 9, 112), 10, 108), 11, 101) in
  let c17_3 = p(p(p(p(c17_2, 12, 46), 13, 110), 14, 101), 15, 116) in
  let c17_4 = p(p(p(p(c17_3, 16, 10), 17, 114), 18, 101), 19, 102) in
  let c17_5 = p(p(p(p(c17_4, 20, 114), 21, 101), 22, 115), 23, 104) in
  let c17_6 = p(p(p(p(c17_5, 24, 32), 25, 51), 26, 54), 27, 48) in
  let c17_7 = p(p(p(p(c17_6, 28, 48), 29, 10), 30, 114), 31, 101) in
  let c17_8 = p(p(p(p(c17_7, 32, 116), 33, 114), 34, 121), 35, 32) in
  let s1 = run_case(p(p(p(p(c17_8, 36, 54), 37, 48), 38, 48), 39, 10), 17, 40, 1) in
  let c18_0 = p(p(p(p(s1, 0, 101), 1, 120), 2, 112), 3, 105) in
  let c18_1 = p(p(p(p(c18_0, 4, 114), 5, 101), 6, 32), 7, 56) in
  let c18_2 = p(p(p(p(c18_1, 8, 54), 9, 52), 10, 48), 11, 48) in
  let c18_3 = p(p(p(p(c18_2, 12, 10), 13, 109), 14, 105), 15, 110) in
  let c18_4 = p(p(p(p(c18_3, 16, 105), 17, 109), 18, 117), 19, 109) in
  let c18_5 = p(p(p(p(c18_4, 20, 32), 21, 49), 22, 50), 23, 48) in
  let c18_6 = p(p(p(p(c18_5, 24, 10), 25, 116), 26, 121), 27, 112) in
  let c18_7 = p(p(p(p(c18_6, 28, 101), 29, 32), 30, 115), 31, 108) in
  let s2 = run_case(p(p(p(p(c18_7, 32, 97), 33, 118), 34, 101), 35, 10), 18, 36, 1) in
  let c19_0 = p(p(p(p(s2, 0, 100), 1, 111), 2, 109), 3, 97) in
  let c19_1 = p(p(p(p(c19_0, 4, 105), 5, 110), 6, 32), 7, 110) in
  let c19_2 = p(p(p(p(c19_1, 8, 101), 9, 116), 10, 46), 11, 111) in
  let c19_3 = p(p(p(p(c19_2, 12, 114), 13, 103), 14, 10), 15, 111) in
  let c19_4 = p(p(p(p(c19_3, 16, 114), 17, 105), 18, 103), 19, 105) in
  let c19_5 = p(p(p(p(c19_4, 20, 110), 21, 32), 22, 110), 23, 101) in
  let c19_6 = p(p(p(p(c19_5, 24, 116), 25, 46), 26, 111), 27, 114) in
  let s3 = run_case(p(p(p(c19_6, 28, 103), 29, 46), 30, 10), 19, 31, 1) in
  let c20_0 = p(p(p(p(s3, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c20_1 = p(p(p(p(c20_0, 4, 101), 5, 110), 6, 32), 7, 58) in
  let s4 = run_case(p(p(p(c20_1, 8, 58), 9, 49), 10, 10), 20, 11, 1) in
  let c21_0 = p(p(p(p(s4, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c21_1 = p(p(p(p(c21_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c21_2 = p(p(p(p(c21_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c21_3 = p(p(p(p(c21_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c21_4 = p(p(p(p(c21_3, 16, 10), 17, 102), 18, 105), 19, 108) in
  let c21_5 = p(p(p(p(c21_4, 20, 101), 21, 32), 22, 122), 23, 46) in
  let c21_6 = p(p(p(p(c21_5, 24, 122), 25, 111), 26, 110), 27, 101) in
  let c21_7 = p(p(p(p(c21_6, 28, 10), 29, 100), 30, 111), 31, 109) in
  let c21_8 = p(p(p(p(c21_7, 32, 97), 33, 105), 34, 110), 35, 32) in
  let c21_9 = p(p(p(p(c21_8, 36, 122), 37, 46), 38, 111), 39, 114) in
  let s5 = run_case(p(p(c21_9, 40, 103), 41, 10), 21, 42, 1) in
  let c22_0 = p(p(p(p(s5, 0, 116), 1, 116), 2, 108), 3, 32) in
  let c22_1 = p(p(p(p(c22_0, 4, 51), 5, 48), 6, 48), 7, 10) in
  let c22_2 = p(p(p(p(c22_1, 8, 115), 9, 101), 10, 114), 11, 105) in
  let c22_3 = p(p(p(p(c22_2, 12, 97), 13, 108), 14, 32), 15, 50) in
  let c22_4 = p(p(p(p(c22_3, 16, 10), 17, 122), 18, 111), 19, 110) in
  let c22_5 = p(p(p(p(c22_4, 20, 101), 21, 32), 22, 115), 23, 117) in
  let c22_6 = p(p(p(p(c22_5, 24, 98), 25, 46), 26, 116), 27, 101) in
  let s6 = run_case(p(p(p(c22_6, 28, 115), 29, 116), 30, 10), 22, 31, 1) in
  let c23_0 = p(p(p(p(s6, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c23_1 = p(p(p(p(c23_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c23_2 = p(p(p(p(c23_1, 8, 48), 9, 46), 10, 48), 11, 46) in
  let c23_3 = p(p(p(p(c23_2, 12, 48), 13, 46), 14, 49), 15, 13) in
  let c23_4 = p(p(p(p(c23_3, 16, 10), 17, 102), 18, 105), 19, 108) in
  let c23_5 = p(p(p(p(c23_4, 20, 101), 21, 32), 22, 98), 23, 46) in
  let c23_6 = p(p(p(p(c23_5, 24, 122), 25, 111), 26, 110), 27, 101) in
  let s7 = run_case(p(p(c23_6, 28, 13), 29, 10), 23, 30, 1) in
  let c24_0 = p(p(p(p(s7, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c24_1 = p(p(p(p(c24_0, 4, 111), 5, 119), 6, 110), 7, 95) in
  let c24_2 = p(p(p(p(c24_1, 8, 107), 9, 101), 10, 121), 11, 32) in
  let s8 = run_case(p(p(c24_2, 12, 49), 13, 10), 24, 14, 0) in
  let c25_0 = p(p(p(p(s8, 0, 108), 1, 105), 2, 115), 3, 116) in
  let s9 = run_case(p(p(p(c25_0, 4, 101), 5, 110), 6, 10), 25, 7, 0) in
  let c26_0 = p(p(p(p(s9, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c26_1 = p(p(p(p(c26_0, 4, 101), 5, 110), 6, 32), 7, 32) in
  let s10 = run_case(p(p(c26_1, 8, 32), 9, 10), 26, 10, 0) in
  let c27_0 = p(p(p(p(s10, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c27_1 = p(p(p(p(c27_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c27_2 = p(p(p(p(c27_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c27_3 = p(p(p(p(c27_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c27_4 = p(p(p(p(c27_3, 16, 10), 17, 108), 18, 105), 19, 115) in
  let c27_5 = p(p(p(p(c27_4, 20, 116), 21, 101), 22, 110), 23, 32) in
  let c27_6 = p(p(p(p(c27_5, 24, 48), 25, 46), 26, 48), 27, 46) in
  let s11 = run_case(p(p(p(p(c27_6, 28, 48), 29, 46), 30, 48), 31, 10), 27, 32, 0) in
  let c28_0 = p(p(p(p(s11, 0, 102), 1, 105), 2, 108), 3, 101) in
  let c28_1 = p(p(p(p(c28_0, 4, 32), 5, 97), 6, 46), 7, 122) in
  let c28_2 = p(p(p(p(c28_1, 8, 111), 9, 110), 10, 101), 11, 10) in
  let c28_3 = p(p(p(p(c28_2, 12, 102), 13, 105), 14, 108), 15, 101) in
  let c28_4 = p(p(p(p(c28_3, 16, 32), 17, 98), 18, 46), 19, 122) in
  let s12 = run_case(p(p(p(p(c28_4, 20, 111), 21, 110), 22, 101), 23, 10), 28, 24, 0) in
  let c29_0 = p(p(p(p(s12, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c29_1 = p(p(p(p(c29_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c29_2 = p(p(p(p(c29_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c29_3 = p(p(p(p(c29_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c29_4 = p(p(p(p(c29_3, 16, 13), 17, 122), 18, 111), 19, 110) in
  let c29_5 = p(p(p(p(c29_4, 20, 101), 21, 32), 22, 120), 23, 46) in
  let s13 = run_case(p(p(p(p(c29_5, 24, 111), 25, 114), 26, 103), 27, 10), 29, 28, 0) in
  s13;

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c30_1 = p(p(p(p(c30_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c30_2 = p(p(p(p(c30_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c30_3 = p(p(p(p(c30_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s0 = run_case(p(p(c30_3, 16, 0), 17, 10), 30, 18, 0) in
  let s1 = run_case(s0, 31, 0, 0) in
  let c32_0 = p(p(p(p(s1, 0, 35), 1, 32), 2, 111), 3, 110) in
  let c32_1 = p(p(p(p(c32_0, 4, 108), 5, 121), 6, 32), 7, 99) in
  let c32_2 = p(p(p(p(c32_1, 8, 111), 9, 109), 10, 109), 11, 101) in
  let s2 = run_case(p(p(p(c32_2, 12, 110), 13, 116), 14, 10), 32, 15, 0) in
  let c33_0 = p(p(p(p(s2, 0, 32), 1, 32), 2, 32), 3, 10) in
  let s3 = run_case(p(p(p(c33_0, 4, 9), 5, 13), 6, 10), 33, 7, 0) in
  let c34_0 = p(p(p(p(s3, 0, 59), 1, 32), 2, 115), 3, 101) in
  let c34_1 = p(p(p(p(c34_0, 4, 109), 5, 105), 6, 99), 7, 111) in
  let c34_2 = p(p(p(p(c34_1, 8, 108), 9, 111), 10, 110), 11, 32) in
  let c34_3 = p(p(p(p(c34_2, 12, 99), 13, 111), 14, 109), 15, 109) in
  let c34_4 = p(p(p(p(c34_3, 16, 101), 17, 110), 18, 116), 19, 10) in
  let c34_5 = p(p(p(p(c34_4, 20, 108), 21, 105), 22, 115), 23, 116) in
  let c34_6 = p(p(p(p(c34_5, 24, 101), 25, 110), 26, 32), 27, 49) in
  let c34_7 = p(p(p(p(c34_6, 28, 50), 29, 55), 30, 46), 31, 48) in
  let c34_8 = p(p(p(p(c34_7, 32, 46), 33, 48), 34, 46), 35, 49) in
  let s4 = run_case(p(c34_8, 36, 10), 34, 37, 1) in
  let c35_0 = p(p(p(p(s4, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c35_1 = p(p(p(p(c35_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c35_2 = p(p(p(p(c35_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c35_3 = p(p(p(p(c35_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s5 = run_case(p(p(c35_3, 16, 7), 17, 10), 35, 18, 0) in
  let c36_0 = p(p(p(p(s5, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c36_1 = p(p(p(p(c36_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c36_2 = p(p(p(p(c36_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c36_3 = p(p(p(p(c36_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s6 = run_case(p(p(c36_3, 16, 27), 17, 10), 36, 18, 0) in
  let c37_0 = p(p(p(p(s6, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c37_1 = p(p(p(p(c37_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c37_2 = p(p(p(p(c37_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c37_3 = p(p(p(p(c37_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let s7 = run_case(p(p(c37_3, 16, 127), 17, 10), 37, 18, 0) in
  let c38_0 = p(p(p(p(s7, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c38_1 = p(p(p(p(c38_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c38_2 = p(p(p(p(c38_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c38_3 = p(p(p(p(c38_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c38_4 = p(p(p(p(c38_3, 16, 10), 17, 102), 18, 105), 19, 108) in
  let c38_5 = p(p(p(p(c38_4, 20, 101), 21, 32), 22, 97), 23, 46) in
  let c38_6 = p(p(p(p(c38_5, 24, 122), 25, 111), 26, 110), 27, 101) in
  let c38_7 = p(p(p(p(c38_6, 28, 10), 29, 108), 30, 105), 31, 115) in
  let c38_8 = p(p(p(p(c38_7, 32, 116), 33, 101), 34, 110), 35, 32) in
  let c38_9 = p(p(p(p(c38_8, 36, 49), 37, 46), 38, 50), 39, 46) in
  let s8 = run_case(p(p(p(p(c38_9, 40, 51), 41, 46), 42, 52), 43, 10), 38, 44, 0) in
  let c39_0 = p(p(p(p(s8, 0, 102), 1, 105), 2, 108), 3, 101) in
  let c39_1 = p(p(p(p(c39_0, 4, 32), 5, 97), 6, 46), 7, 122) in
  let c39_2 = p(p(p(p(c39_1, 8, 111), 9, 110), 10, 101), 11, 10) in
  let c39_3 = p(p(p(p(c39_2, 12, 116), 13, 116), 14, 108), 15, 32) in
  let c39_4 = p(p(p(p(c39_3, 16, 54), 17, 48), 18, 10), 19, 102) in
  let c39_5 = p(p(p(p(c39_4, 20, 105), 21, 108), 22, 101), 23, 32) in
  let c39_6 = p(p(p(p(c39_5, 24, 98), 25, 46), 26, 122), 27, 111) in
  let s9 = run_case(p(p(p(c39_6, 28, 110), 29, 101), 30, 10), 39, 31, 0) in
  let c40_0 = p(p(p(p(s9, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c40_1 = p(p(p(p(c40_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c40_2 = p(p(p(p(c40_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c40_3 = p(p(p(p(c40_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c40_4 = p(p(p(p(c40_3, 16, 10), 17, 102), 18, 111), 19, 111) in
  let c40_5 = p(p(p(p(c40_4, 20, 95), 21, 98), 22, 97), 23, 114) in
  let s10 = run_case(p(p(p(c40_5, 24, 32), 25, 50), 26, 10), 40, 27, 0) in
  let c41_0 = p(p(p(p(s10, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c41_1 = p(p(p(p(c41_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c41_2 = p(p(p(p(c41_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c41_3 = p(p(p(p(c41_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c41_4 = p(p(p(p(c41_3, 16, 10), 17, 122), 18, 111), 19, 110) in
  let c41_5 = p(p(p(p(c41_4, 20, 101), 21, 32), 22, 120), 23, 46) in
  let c41_6 = p(p(p(p(c41_5, 24, 105), 25, 111), 26, 10), 27, 109) in
  let c41_7 = p(p(p(p(c41_6, 28, 105), 29, 110), 30, 105), 31, 109) in
  let c41_8 = p(p(p(p(c41_7, 32, 117), 33, 109), 34, 32), 35, 54) in
  let c41_9 = p(p(p(p(c41_8, 36, 48), 37, 10), 38, 116), 39, 121) in
  let c41_10 = p(p(p(p(c41_9, 40, 112), 41, 101), 42, 32), 43, 109) in
  let c41_11 = p(p(p(p(c41_10, 44, 97), 45, 115), 46, 116), 47, 101) in
  let s11 = run_case(p(p(c41_11, 48, 114), 49, 10), 41, 50, 1) in
  let c42_0 = p(p(p(p(s11, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c42_1 = p(p(p(p(c42_0, 4, 101), 5, 110), 6, 32), 7, 49) in
  let c42_2 = p(p(p(p(c42_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c42_3 = p(p(p(p(c42_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c42_4 = p(p(p(p(c42_3, 16, 10), 17, 59), 18, 32), 19, 111) in
  let c42_5 = p(p(p(p(c42_4, 20, 107), 21, 10), 22, 114), 23, 101) in
  let c42_6 = p(p(p(p(c42_5, 24, 102), 25, 114), 26, 101), 27, 115) in
  let c42_7 = p(p(p(p(c42_6, 28, 104), 29, 32), 30, 51), 31, 54) in
  let c42_8 = p(p(p(p(c42_7, 32, 48), 33, 48), 34, 10), 35, 114) in
  let c42_9 = p(p(p(p(c42_8, 36, 101), 37, 116), 38, 114), 39, 121) in
  let c42_10 = p(p(p(p(c42_9, 40, 32), 41, 51), 42, 48), 43, 48) in
  let c42_11 = p(p(p(p(c42_10, 44, 10), 45, 101), 46, 120), 47, 112) in
  let c42_12 = p(p(p(p(c42_11, 48, 105), 49, 114), 50, 101), 51, 32) in
  let c42_13 = p(p(p(p(c42_12, 52, 56), 53, 54), 54, 52), 55, 48) in
  let s12 = run_case(p(p(c42_13, 56, 48), 57, 10), 42, 58, 1) in
  let c43_0 = p(p(p(p(s12, 0, 122), 1, 111), 2, 110), 3, 101) in
  let c43_1 = p(p(p(p(c43_0, 4, 32), 5, 97), 6, 46), 7, 100) in
  let c43_2 = p(p(p(p(c43_1, 8, 101), 9, 118), 10, 13), 11, 10) in
  let c43_3 = p(p(p(p(c43_2, 12, 111), 13, 114), 14, 105), 15, 103) in
  let c43_4 = p(p(p(p(c43_3, 16, 105), 17, 110), 18, 32), 19, 97) in
  let c43_5 = p(p(p(p(c43_4, 20, 46), 21, 100), 22, 101), 23, 118) in
  let c43_6 = p(p(p(p(c43_5, 24, 46), 25, 13), 26, 10), 27, 100) in
  let c43_7 = p(p(p(p(c43_6, 28, 111), 29, 109), 30, 97), 31, 105) in
  let c43_8 = p(p(p(p(c43_7, 32, 110), 33, 32), 34, 97), 35, 46) in
  let c43_9 = p(p(p(p(c43_8, 36, 100), 37, 101), 38, 118), 39, 13) in
  let s13 = run_case(p(c43_9, 40, 10), 43, 41, 1) in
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
  wr(s10, 7943, 1499087665);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
