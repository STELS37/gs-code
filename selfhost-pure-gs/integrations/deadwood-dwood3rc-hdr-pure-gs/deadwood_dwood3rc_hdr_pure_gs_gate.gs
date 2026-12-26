fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 95) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 12 && h == 239065586) ? 0 :
  (len == 13 && h == 194487037) ? 1 :
  (len == 16 && h == 281678636) ? 2 :
  (len == 12 && h == 435347251) ? 3 :
  (len == 8 && h == 423747833) ? 4 :
  (len == 15 && h == 402476449) ? 5 :
  (len == 7 && h == 307578001) ? 6 :
  (len == 10 && h == 28663833) ? 7 :
  (len == 10 && h == 172411669) ? 8 :
  (len == 11 && h == 69542935) ? 9 :
  (len == 13 && h == 106352263) ? 10 :
  (len == 14 && h == 516974007) ? 11 : -1;

fn is_block_kw(id:int) -> int =
  (id == 2 || id == 3) ? 1 : 0;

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
  let c1_0 = p(p(p(p(s0, 0, 35), 1, 32), 2, 99), 3, 111) in
  let c1_1 = p(p(p(p(c1_0, 4, 109), 5, 109), 6, 101), 7, 110) in
  let s1 = run_case(p(p(c1_1, 8, 116), 9, 10), 1, 10, 0) in
  let c2_0 = p(p(p(p(s1, 0, 33), 1, 32), 2, 98), 3, 97) in
  let s2 = run_case(p(p(p(c2_0, 4, 110), 5, 103), 6, 10), 2, 7, 0) in
  let c3_0 = p(p(p(p(s2, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c3_1 = p(p(p(p(c3_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c3_2 = p(p(p(p(c3_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c3_3 = p(p(p(p(c3_2, 12, 32), 13, 49), 14, 50), 15, 55) in
  let c3_4 = p(p(p(p(c3_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let s3 = run_case(p(p(p(c3_4, 20, 46), 21, 49), 22, 10), 3, 23, 1) in
  let c4_0 = p(p(p(p(s3, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c4_1 = p(p(p(p(c4_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c4_2 = p(p(p(p(c4_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c4_3 = p(p(p(p(c4_2, 12, 32), 13, 48), 14, 46), 15, 48) in
  let c4_4 = p(p(p(p(c4_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let s4 = run_case(p(p(c4_4, 20, 13), 21, 10), 4, 22, 1) in
  let c5_0 = p(p(p(p(s4, 0, 114), 1, 101), 2, 99), 3, 117) in
  let c5_1 = p(p(p(p(c5_0, 4, 114), 5, 115), 6, 105), 7, 118) in
  let c5_2 = p(p(p(p(c5_1, 8, 101), 9, 95), 10, 97), 11, 99) in
  let c5_3 = p(p(p(p(c5_2, 12, 108), 13, 32), 14, 49), 15, 50) in
  let c5_4 = p(p(p(p(c5_3, 16, 55), 17, 46), 18, 48), 19, 46) in
  let c5_5 = p(p(p(p(c5_4, 20, 48), 21, 46), 22, 49), 23, 47) in
  let s5 = run_case(p(p(c5_5, 24, 56), 25, 10), 5, 26, 1) in
  let c6_0 = p(p(p(p(s5, 0, 117), 1, 112), 2, 115), 3, 116) in
  let c6_1 = p(p(p(p(c6_0, 4, 114), 5, 101), 6, 97), 7, 109) in
  let c6_2 = p(p(p(p(c6_1, 8, 95), 9, 115), 10, 101), 11, 114) in
  let c6_3 = p(p(p(p(c6_2, 12, 118), 13, 101), 14, 114), 15, 115) in
  let c6_4 = p(p(p(p(c6_3, 16, 32), 17, 49), 18, 46), 19, 49) in
  let c6_5 = p(p(p(p(c6_4, 20, 46), 21, 49), 22, 46), 23, 49) in
  let s6 = run_case(p(c6_5, 24, 10), 6, 25, 1) in
  let c7_0 = p(p(p(p(s6, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c7_1 = p(p(p(p(c7_0, 4, 95), 5, 115), 6, 101), 7, 114) in
  let c7_2 = p(p(p(p(c7_1, 8, 118), 9, 101), 10, 114), 11, 115) in
  let c7_3 = p(p(p(p(c7_2, 12, 32), 13, 49), 14, 57), 15, 56) in
  let c7_4 = p(p(p(p(c7_3, 16, 46), 17, 52), 18, 49), 19, 46) in
  let s7 = run_case(p(p(p(p(c7_4, 20, 48), 21, 46), 22, 52), 23, 10), 7, 24, 1) in
  let c8_0 = p(p(p(p(s7, 0, 109), 1, 97), 2, 120), 3, 112) in
  let c8_1 = p(p(p(p(c8_0, 4, 114), 5, 111), 6, 99), 7, 115) in
  let c8_2 = p(p(p(p(c8_1, 8, 32), 9, 49), 10, 48), 11, 48) in
  let s8 = run_case(p(c8_2, 12, 10), 8, 13, 1) in
  let c9_0 = p(p(p(p(s8, 0, 116), 1, 105), 2, 109), 3, 101) in
  let c9_1 = p(p(p(p(c9_0, 4, 111), 5, 117), 6, 116), 7, 95) in
  let c9_2 = p(p(p(p(c9_1, 8, 115), 9, 101), 10, 99), 11, 111) in
  let c9_3 = p(p(p(p(c9_2, 12, 110), 13, 100), 14, 115), 15, 32) in
  let s9 = run_case(p(p(c9_3, 16, 50), 17, 10), 9, 18, 1) in
  let c10_0 = p(p(p(p(s9, 0, 109), 1, 97), 2, 120), 3, 95) in
  let c10_1 = p(p(p(p(c10_0, 4, 116), 5, 116), 6, 108), 7, 32) in
  let c10_2 = p(p(p(p(c10_1, 8, 56), 9, 54), 10, 52), 11, 48) in
  let s10 = run_case(p(p(c10_2, 12, 48), 13, 10), 10, 14, 1) in
  let c11_0 = p(p(p(p(s10, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c11_1 = p(p(p(p(c11_0, 4, 101), 5, 95), 6, 102), 7, 105) in
  let c11_2 = p(p(p(p(c11_1, 8, 108), 9, 101), 10, 32), 11, 47) in
  let c11_3 = p(p(p(p(c11_2, 12, 118), 13, 97), 14, 114), 15, 47) in
  let c11_4 = p(p(p(p(c11_3, 16, 99), 17, 97), 18, 99), 19, 104) in
  let c11_5 = p(p(p(p(c11_4, 20, 101), 21, 47), 22, 100), 23, 119) in
  let s11 = run_case(p(c11_5, 24, 10), 11, 25, 1) in
  let c12_0 = p(p(p(p(s11, 0, 99), 1, 104), 2, 114), 3, 111) in
  let c12_1 = p(p(p(p(c12_0, 4, 111), 5, 116), 6, 95), 7, 100) in
  let c12_2 = p(p(p(p(c12_1, 8, 105), 9, 114), 10, 32), 11, 47) in
  let c12_3 = p(p(p(p(c12_2, 12, 101), 13, 116), 14, 99), 15, 47) in
  let c12_4 = p(p(p(p(c12_3, 16, 100), 17, 101), 18, 97), 19, 100) in
  let c12_5 = p(p(p(p(c12_4, 20, 119), 21, 111), 22, 111), 23, 100) in
  let s12 = run_case(p(c12_5, 24, 10), 12, 25, 1) in
  let c13_0 = p(p(p(p(s12, 0, 109), 1, 97), 2, 114), 3, 97) in
  let c13_1 = p(p(p(p(c13_0, 4, 100), 5, 110), 6, 115), 7, 95) in
  let c13_2 = p(p(p(p(c13_1, 8, 117), 9, 105), 10, 100), 11, 32) in
  let s13 = run_case(p(p(p(c13_2, 12, 57), 13, 57), 14, 10), 13, 15, 1) in
  let c14_0 = p(p(p(p(s13, 0, 118), 1, 101), 2, 114), 3, 98) in
  let c14_1 = p(p(p(p(c14_0, 4, 111), 5, 115), 6, 101), 7, 95) in
  let c14_2 = p(p(p(p(c14_1, 8, 108), 9, 101), 10, 118), 11, 101) in
  let s14 = run_case(p(p(p(p(c14_2, 12, 108), 13, 32), 14, 51), 15, 10), 14, 16, 1) in
  let c15_0 = p(p(p(p(s14, 0, 102), 1, 105), 2, 108), 3, 116) in
  let c15_1 = p(p(p(p(c15_0, 4, 101), 5, 114), 6, 95), 7, 114) in
  let c15_2 = p(p(p(p(c15_1, 8, 102), 9, 99), 10, 49), 11, 57) in
  let c15_3 = p(p(p(p(c15_2, 12, 49), 13, 56), 14, 32), 15, 48) in
  run_case(p(c15_3, 16, 10), 15, 17, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 35), 1, 32), 2, 104), 3, 100) in
  let c16_1 = p(p(p(p(c16_0, 4, 114), 5, 10), 6, 98), 7, 105) in
  let c16_2 = p(p(p(p(c16_1, 8, 110), 9, 100), 10, 95), 11, 97) in
  let c16_3 = p(p(p(p(c16_2, 12, 100), 13, 100), 14, 114), 15, 101) in
  let c16_4 = p(p(p(p(c16_3, 16, 115), 17, 115), 18, 32), 19, 49) in
  let c16_5 = p(p(p(p(c16_4, 20, 50), 21, 55), 22, 46), 23, 48) in
  let c16_6 = p(p(p(p(c16_5, 24, 46), 25, 48), 26, 46), 27, 49) in
  let c16_7 = p(p(p(p(c16_6, 28, 10), 29, 109), 30, 97), 31, 120) in
  let c16_8 = p(p(p(p(c16_7, 32, 112), 33, 114), 34, 111), 35, 99) in
  let c16_9 = p(p(p(p(c16_8, 36, 115), 37, 32), 38, 54), 39, 52) in
  let s16 = run_case(p(c16_9, 40, 10), 16, 41, 1) in
  let c17_0 = p(p(p(p(s16, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c17_1 = p(p(p(p(c17_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c17_2 = p(p(p(p(c17_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c17_3 = p(p(p(p(c17_2, 12, 32), 13, 49), 14, 50), 15, 55) in
  let c17_4 = p(p(p(p(c17_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let c17_5 = p(p(p(p(c17_4, 20, 46), 21, 49), 22, 13), 23, 10) in
  let c17_6 = p(p(p(p(c17_5, 24, 109), 25, 97), 26, 120), 27, 95) in
  let c17_7 = p(p(p(p(c17_6, 28, 116), 29, 116), 30, 108), 31, 32) in
  let c17_8 = p(p(p(p(c17_7, 32, 51), 33, 54), 34, 48), 35, 48) in
  let s17 = run_case(p(p(c17_8, 36, 13), 37, 10), 17, 38, 1) in
  let c18_0 = p(p(p(p(s17, 0, 117), 1, 112), 2, 115), 3, 116) in
  let c18_1 = p(p(p(p(c18_0, 4, 114), 5, 101), 6, 97), 7, 109) in
  let c18_2 = p(p(p(p(c18_1, 8, 95), 9, 115), 10, 101), 11, 114) in
  let c18_3 = p(p(p(p(c18_2, 12, 118), 13, 101), 14, 114), 15, 115) in
  let c18_4 = p(p(p(p(c18_3, 16, 32), 17, 49), 18, 46), 19, 49) in
  let c18_5 = p(p(p(p(c18_4, 20, 46), 21, 49), 22, 46), 23, 49) in
  let c18_6 = p(p(p(p(c18_5, 24, 10), 25, 117), 26, 112), 27, 115) in
  let c18_7 = p(p(p(p(c18_6, 28, 116), 29, 114), 30, 101), 31, 97) in
  let c18_8 = p(p(p(p(c18_7, 32, 109), 33, 95), 34, 115), 35, 101) in
  let c18_9 = p(p(p(p(c18_8, 36, 114), 37, 118), 38, 101), 39, 114) in
  let c18_10 = p(p(p(p(c18_9, 40, 115), 41, 32), 42, 56), 43, 46) in
  let c18_11 = p(p(p(p(c18_10, 44, 56), 45, 46), 46, 56), 47, 46) in
  let s18 = run_case(p(p(c18_11, 48, 56), 49, 10), 18, 50, 1) in
  let c19_0 = p(p(p(p(s18, 0, 114), 1, 111), 2, 111), 3, 116) in
  let c19_1 = p(p(p(p(c19_0, 4, 95), 5, 115), 6, 101), 7, 114) in
  let c19_2 = p(p(p(p(c19_1, 8, 118), 9, 101), 10, 114), 11, 115) in
  let c19_3 = p(p(p(p(c19_2, 12, 32), 13, 97), 14, 10), 15, 114) in
  let c19_4 = p(p(p(p(c19_3, 16, 111), 17, 111), 18, 116), 19, 95) in
  let c19_5 = p(p(p(p(c19_4, 20, 115), 21, 101), 22, 114), 23, 118) in
  let c19_6 = p(p(p(p(c19_5, 24, 101), 25, 114), 26, 115), 27, 32) in
  let s19 = run_case(p(p(c19_6, 28, 98), 29, 10), 19, 30, 1) in
  let c20_0 = p(p(p(p(s19, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c20_1 = p(p(p(p(c20_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c20_2 = p(p(p(p(c20_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c20_3 = p(p(p(p(c20_2, 12, 32), 13, 49), 14, 50), 15, 55) in
  let c20_4 = p(p(p(p(c20_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let c20_5 = p(p(p(p(c20_4, 20, 46), 21, 49), 22, 32), 23, 35) in
  let s20 = run_case(p(p(p(p(c20_5, 24, 32), 25, 111), 26, 107), 27, 10), 20, 28, 1) in
  let c21_0 = p(p(p(p(s20, 0, 10), 1, 10), 2, 109), 3, 97) in
  let c21_1 = p(p(p(p(c21_0, 4, 120), 5, 112), 6, 114), 7, 111) in
  let c21_2 = p(p(p(p(c21_1, 8, 99), 9, 115), 10, 32), 11, 51) in
  let s21 = run_case(p(p(p(c21_2, 12, 50), 13, 10), 14, 10), 21, 15, 1) in
  let c22_0 = p(p(p(p(s21, 0, 116), 1, 105), 2, 109), 3, 101) in
  let c22_1 = p(p(p(p(c22_0, 4, 111), 5, 117), 6, 116), 7, 95) in
  let c22_2 = p(p(p(p(c22_1, 8, 115), 9, 101), 10, 99), 11, 111) in
  let c22_3 = p(p(p(p(c22_2, 12, 110), 13, 100), 14, 115), 15, 32) in
  let c22_4 = p(p(p(p(c22_3, 16, 49), 17, 10), 18, 116), 19, 105) in
  let c22_5 = p(p(p(p(c22_4, 20, 109), 21, 101), 22, 111), 23, 117) in
  let c22_6 = p(p(p(p(c22_5, 24, 116), 25, 95), 26, 115), 27, 101) in
  let c22_7 = p(p(p(p(c22_6, 28, 99), 29, 111), 30, 110), 31, 100) in
  let s22 = run_case(p(p(p(p(c22_7, 32, 115), 33, 32), 34, 51), 35, 10), 22, 36, 1) in
  let c23_0 = p(p(p(p(s22, 0, 99), 1, 97), 2, 99), 3, 104) in
  let c23_1 = p(p(p(p(c23_0, 4, 101), 5, 95), 6, 102), 7, 105) in
  let c23_2 = p(p(p(p(c23_1, 8, 108), 9, 101), 10, 32), 11, 47) in
  let c23_3 = p(p(p(p(c23_2, 12, 99), 13, 10), 14, 99), 15, 104) in
  let c23_4 = p(p(p(p(c23_3, 16, 114), 17, 111), 18, 111), 19, 116) in
  let c23_5 = p(p(p(p(c23_4, 20, 95), 21, 100), 22, 105), 23, 114) in
  let s23 = run_case(p(p(p(p(c23_5, 24, 32), 25, 47), 26, 114), 27, 10), 23, 28, 1) in
  let c24_0 = p(p(p(p(s23, 0, 109), 1, 97), 2, 114), 3, 97) in
  let c24_1 = p(p(p(p(c24_0, 4, 100), 5, 110), 6, 115), 7, 95) in
  let c24_2 = p(p(p(p(c24_1, 8, 117), 9, 105), 10, 100), 11, 32) in
  let c24_3 = p(p(p(p(c24_2, 12, 54), 13, 53), 14, 53), 15, 51) in
  let c24_4 = p(p(p(p(c24_3, 16, 52), 17, 10), 18, 118), 19, 101) in
  let c24_5 = p(p(p(p(c24_4, 20, 114), 21, 98), 22, 111), 23, 115) in
  let c24_6 = p(p(p(p(c24_5, 24, 101), 25, 95), 26, 108), 27, 101) in
  let c24_7 = p(p(p(p(c24_6, 28, 118), 29, 101), 30, 108), 31, 32) in
  let s24 = run_case(p(p(c24_7, 32, 49), 33, 10), 24, 34, 1) in
  let c25_0 = p(p(p(p(s24, 0, 109), 1, 97), 2, 120), 3, 112) in
  let c25_1 = p(p(p(p(c25_0, 4, 114), 5, 111), 6, 99), 7, 115) in
  let s25 = run_case(p(p(p(c25_1, 8, 32), 9, 49), 10, 54), 25, 11, 1) in
  let c26_0 = p(p(p(p(s25, 0, 102), 1, 105), 2, 108), 3, 116) in
  let c26_1 = p(p(p(p(c26_0, 4, 101), 5, 114), 6, 95), 7, 114) in
  let c26_2 = p(p(p(p(c26_1, 8, 102), 9, 99), 10, 49), 11, 57) in
  let c26_3 = p(p(p(p(c26_2, 12, 49), 13, 56), 14, 32), 15, 49) in
  let s26 = run_case(p(c26_3, 16, 10), 26, 17, 1) in
  let c27_0 = p(p(p(p(s26, 0, 117), 1, 112), 2, 115), 3, 116) in
  let c27_1 = p(p(p(p(c27_0, 4, 114), 5, 101), 6, 97), 7, 109) in
  let c27_2 = p(p(p(p(c27_1, 8, 95), 9, 115), 10, 101), 11, 114) in
  let c27_3 = p(p(p(p(c27_2, 12, 118), 13, 101), 14, 114), 15, 115) in
  let c27_4 = p(p(p(p(c27_3, 16, 32), 17, 57), 18, 46), 19, 57) in
  let c27_5 = p(p(p(p(c27_4, 20, 46), 21, 57), 22, 46), 23, 57) in
  let c27_6 = p(p(p(p(c27_5, 24, 13), 25, 10), 26, 109), 27, 97) in
  let c27_7 = p(p(p(p(c27_6, 28, 120), 29, 95), 30, 116), 31, 116) in
  let c27_8 = p(p(p(p(c27_7, 32, 108), 33, 32), 34, 54), 35, 48) in
  let s27 = run_case(p(p(p(c27_8, 36, 48), 37, 13), 38, 10), 27, 39, 1) in
  let c28_0 = p(p(p(p(s27, 0, 114), 1, 101), 2, 99), 3, 117) in
  let c28_1 = p(p(p(p(c28_0, 4, 114), 5, 115), 6, 105), 7, 118) in
  let c28_2 = p(p(p(p(c28_1, 8, 101), 9, 95), 10, 97), 11, 99) in
  let c28_3 = p(p(p(p(c28_2, 12, 108), 13, 32), 14, 49), 15, 48) in
  let c28_4 = p(p(p(p(c28_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let c28_5 = p(p(p(p(c28_4, 20, 46), 21, 48), 22, 47), 23, 56) in
  let c28_6 = p(p(p(p(c28_5, 24, 10), 25, 109), 26, 97), 27, 120) in
  let c28_7 = p(p(p(p(c28_6, 28, 112), 29, 114), 30, 111), 31, 99) in
  let c28_8 = p(p(p(p(c28_7, 32, 115), 33, 32), 34, 49), 35, 50) in
  let s28 = run_case(p(p(c28_8, 36, 56), 37, 10), 28, 38, 1) in
  let c29_0 = p(p(p(p(s28, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c29_1 = p(p(p(p(c29_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c29_2 = p(p(p(p(c29_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c29_3 = p(p(p(p(c29_2, 12, 32), 13, 58), 14, 58), 15, 49) in
  run_case(p(c29_3, 16, 10), 29, 17, 1);

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c30_1 = p(p(p(p(c30_0, 4, 111), 5, 119), 6, 110), 7, 32) in
  let s30 = run_case(p(p(c30_1, 8, 49), 9, 10), 30, 10, 0) in
  let c31_0 = p(p(p(p(s30, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c31_1 = p(p(p(p(c31_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c31_2 = p(p(p(p(c31_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let s31 = run_case(p(c31_2, 12, 10), 31, 13, 0) in
  let c32_0 = p(p(p(p(s31, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c32_1 = p(p(p(p(c32_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c32_2 = p(p(p(p(c32_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c32_3 = p(p(p(p(c32_2, 12, 32), 13, 49), 14, 46), 15, 49) in
  let c32_4 = p(p(p(p(c32_3, 16, 46), 17, 49), 18, 46), 19, 49) in
  let c32_5 = p(p(p(p(c32_4, 20, 10), 21, 98), 22, 105), 23, 110) in
  let c32_6 = p(p(p(p(c32_5, 24, 100), 25, 95), 26, 97), 27, 100) in
  let c32_7 = p(p(p(p(c32_6, 28, 100), 29, 114), 30, 101), 31, 115) in
  let c32_8 = p(p(p(p(c32_7, 32, 115), 33, 32), 34, 50), 35, 46) in
  let c32_9 = p(p(p(p(c32_8, 36, 50), 37, 46), 38, 50), 39, 46) in
  let s32 = run_case(p(p(c32_9, 40, 50), 41, 10), 32, 42, 0) in
  let c33_0 = p(p(p(p(s32, 0, 114), 1, 101), 2, 99), 3, 117) in
  let c33_1 = p(p(p(p(c33_0, 4, 114), 5, 115), 6, 105), 7, 118) in
  let c33_2 = p(p(p(p(c33_1, 8, 101), 9, 95), 10, 97), 11, 99) in
  let c33_3 = p(p(p(p(c33_2, 12, 108), 13, 32), 14, 49), 15, 48) in
  let c33_4 = p(p(p(p(c33_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let c33_5 = p(p(p(p(c33_4, 20, 46), 21, 48), 22, 47), 23, 56) in
  let c33_6 = p(p(p(p(c33_5, 24, 10), 25, 114), 26, 101), 27, 99) in
  let c33_7 = p(p(p(p(c33_6, 28, 117), 29, 114), 30, 115), 31, 105) in
  let c33_8 = p(p(p(p(c33_7, 32, 118), 33, 101), 34, 95), 35, 97) in
  let c33_9 = p(p(p(p(c33_8, 36, 99), 37, 108), 38, 32), 39, 49) in
  let c33_10 = p(p(p(p(c33_9, 40, 50), 41, 55), 42, 46), 43, 48) in
  let c33_11 = p(p(p(p(c33_10, 44, 46), 45, 48), 46, 46), 47, 49) in
  let s33 = run_case(p(c33_11, 48, 10), 33, 49, 0) in
  let c34_0 = p(p(p(p(s33, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c34_1 = p(p(p(p(c34_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c34_2 = p(p(p(p(c34_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c34_3 = p(p(p(p(c34_2, 12, 32), 13, 49), 14, 46), 15, 49) in
  let c34_4 = p(p(p(p(c34_3, 16, 46), 17, 49), 18, 46), 19, 49) in
  let c34_5 = p(p(p(p(c34_4, 20, 13), 21, 10), 22, 98), 23, 105) in
  let c34_6 = p(p(p(p(c34_5, 24, 110), 25, 100), 26, 95), 27, 97) in
  let c34_7 = p(p(p(p(c34_6, 28, 100), 29, 100), 30, 114), 31, 101) in
  let c34_8 = p(p(p(p(c34_7, 32, 115), 33, 115), 34, 32), 35, 48) in
  let c34_9 = p(p(p(p(c34_8, 36, 46), 37, 48), 38, 46), 39, 48) in
  let s34 = run_case(p(p(p(p(c34_9, 40, 46), 41, 48), 42, 13), 43, 10), 34, 44, 0) in
  let c35_0 = p(p(p(p(s34, 0, 114), 1, 101), 2, 99), 3, 117) in
  let c35_1 = p(p(p(p(c35_0, 4, 114), 5, 115), 6, 105), 7, 118) in
  let c35_2 = p(p(p(p(c35_1, 8, 101), 9, 95), 10, 97), 11, 99) in
  let c35_3 = p(p(p(p(c35_2, 12, 108), 13, 32), 14, 49), 15, 48) in
  let c35_4 = p(p(p(p(c35_3, 16, 46), 17, 48), 18, 46), 19, 48) in
  let c35_5 = p(p(p(p(c35_4, 20, 46), 21, 48), 22, 47), 23, 56) in
  let c35_6 = p(p(p(p(c35_5, 24, 10), 25, 35), 26, 32), 27, 99) in
  let c35_7 = p(p(p(p(c35_6, 28, 10), 29, 114), 30, 101), 31, 99) in
  let c35_8 = p(p(p(p(c35_7, 32, 117), 33, 114), 34, 115), 35, 105) in
  let c35_9 = p(p(p(p(c35_8, 36, 118), 37, 101), 38, 95), 39, 97) in
  let c35_10 = p(p(p(p(c35_9, 40, 99), 41, 108), 42, 32), 43, 49) in
  let c35_11 = p(p(p(p(c35_10, 44, 57), 45, 50), 46, 46), 47, 49) in
  let c35_12 = p(p(p(p(c35_11, 48, 54), 49, 56), 50, 46), 51, 48) in
  let c35_13 = p(p(p(p(c35_12, 52, 46), 53, 48), 54, 47), 55, 49) in
  let s35 = run_case(p(p(c35_13, 56, 54), 57, 10), 35, 58, 0) in
  let c36_0 = p(p(p(p(s35, 0, 98), 1, 105), 2, 110), 3, 100) in
  let c36_1 = p(p(p(p(c36_0, 4, 95), 5, 97), 6, 100), 7, 100) in
  let c36_2 = p(p(p(p(c36_1, 8, 114), 9, 101), 10, 115), 11, 115) in
  let c36_3 = p(p(p(p(c36_2, 12, 0), 13, 49), 14, 46), 15, 49) in
  let c36_4 = p(p(p(p(c36_3, 16, 46), 17, 49), 18, 46), 19, 49) in
  let s36 = run_case(p(c36_4, 20, 10), 36, 21, 0) in
  let c37_0 = p(p(p(p(s36, 0, 109), 1, 97), 2, 120), 3, 112) in
  let c37_1 = p(p(p(p(c37_0, 4, 114), 5, 111), 6, 99), 7, 115) in
  let c37_2 = p(p(p(p(c37_1, 8, 32), 9, 49), 10, 48), 11, 1) in
  let s37 = run_case(p(c37_2, 12, 10), 37, 13, 0) in
  let c38_0 = p(p(p(p(s37, 0, 109), 1, 97), 2, 120), 3, 112) in
  let c38_1 = p(p(p(p(c38_0, 4, 114), 5, 111), 6, 99), 7, 115) in
  let c38_2 = p(p(p(p(c38_1, 8, 32), 9, 49), 10, 48), 11, 7) in
  let s38 = run_case(p(c38_2, 12, 10), 38, 13, 0) in
  let c39_0 = p(p(p(p(s38, 0, 109), 1, 97), 2, 120), 3, 112) in
  let c39_1 = p(p(p(p(c39_0, 4, 114), 5, 111), 6, 99), 7, 115) in
  let c39_2 = p(p(p(p(c39_1, 8, 32), 9, 49), 10, 48), 11, 127) in
  let s39 = run_case(p(c39_2, 12, 10), 39, 13, 0) in
  let c40_0 = p(p(p(p(s39, 0, 98), 1, 97), 2, 100), 3, 107) in
  let s40 = run_case(p(p(p(c40_0, 4, 101), 5, 121), 6, 10), 40, 7, 0) in
  let c41_0 = p(p(p(p(s40, 0, 66), 1, 73), 2, 78), 3, 68) in
  let c41_1 = p(p(p(p(c41_0, 4, 95), 5, 65), 6, 68), 7, 68) in
  let c41_2 = p(p(p(p(c41_1, 8, 82), 9, 69), 10, 83), 11, 83) in
  let c41_3 = p(p(p(p(c41_2, 12, 32), 13, 49), 14, 46), 15, 49) in
  let c41_4 = p(p(p(p(c41_3, 16, 46), 17, 49), 18, 46), 19, 49) in
  let s41 = run_case(p(c41_4, 20, 10), 41, 21, 0) in
  let c42_0 = p(p(p(p(s41, 0, 109), 1, 97), 2, 120), 3, 112) in
  let c42_1 = p(p(p(p(c42_0, 4, 114), 5, 111), 6, 99), 7, 115) in
  let s42 = run_case(p(p(p(p(c42_1, 8, 32), 9, 49), 10, 48), 11, 13), 42, 12, 0) in
  let c43_0 = p(p(p(p(s42, 0, 32), 1, 109), 2, 97), 3, 120) in
  let c43_1 = p(p(p(p(c43_0, 4, 112), 5, 114), 6, 111), 7, 99) in
  let c43_2 = p(p(p(p(c43_1, 8, 115), 9, 32), 10, 49), 11, 48) in
  run_case(p(c43_2, 12, 10), 43, 13, 0);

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
  wr(s10, 7943, 1146572849);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
