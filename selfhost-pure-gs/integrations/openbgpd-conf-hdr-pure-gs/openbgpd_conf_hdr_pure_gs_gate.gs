fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 2 && h == 2098) ? 0 :
  (len == 9 && h == 168488479) ? 1 :
  (len == 8 && h == 22073356) ? 2 :
  (len == 10 && h == 67136087) ? 3 :
  (len == 6 && h == 508104135) ? 4 :
  (len == 7 && h == 232872494) ? 5 :
  (len == 5 && h == 98629247) ? 6 :
  (len == 8 && h == 446675698) ? 7 :
  (len == 10 && h == 269175463) ? 8 :
  (len == 6 && h == 200332359) ? 9 :
  (len == 5 && h == 92906313) ? 10 :
  (len == 4 && h == 3079692) ? 11 : -1;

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
  let c0_0 = p(p(p(p(s, 0, 65), 1, 83), 2, 32), 3, 54) in
  let s0 = run_case(p(p(p(p(c0_0, 4, 53), 5, 48), 6, 48), 7, 49), 0, 8, 1) in
  let c1_0 = p(p(p(p(s0, 0, 114), 1, 111), 2, 117), 3, 116) in
  let c1_1 = p(p(p(p(c1_0, 4, 101), 5, 114), 6, 45), 7, 105) in
  let c1_2 = p(p(p(p(c1_1, 8, 100), 9, 32), 10, 49), 11, 46) in
  let c1_3 = p(p(p(p(c1_2, 12, 50), 13, 46), 14, 51), 15, 46) in
  let s1 = run_case(p(c1_3, 16, 52), 1, 17, 1) in
  let c2_0 = p(p(p(p(s1, 0, 104), 1, 111), 2, 108), 3, 100) in
  let c2_1 = p(p(p(p(c2_0, 4, 116), 5, 105), 6, 109), 7, 101) in
  let s2 = run_case(p(p(p(p(c2_1, 8, 32), 9, 49), 10, 56), 11, 48), 2, 12, 1) in
  let c3_0 = p(p(p(p(s2, 0, 102), 1, 105), 2, 98), 3, 45) in
  let c3_1 = p(p(p(p(c3_0, 4, 117), 5, 112), 6, 100), 7, 97) in
  let c3_2 = p(p(p(p(c3_1, 8, 116), 9, 101), 10, 32), 11, 121) in
  let s3 = run_case(p(p(c3_2, 12, 101), 13, 115), 3, 14, 1) in
  let c4_0 = p(p(p(p(s3, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c4_1 = p(p(p(p(c4_0, 4, 101), 5, 110), 6, 32), 7, 111) in
  let c4_2 = p(p(p(p(c4_1, 8, 110), 9, 32), 10, 48), 11, 46) in
  let c4_3 = p(p(p(p(c4_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let s4 = run_case(p(c4_3, 16, 48), 4, 17, 1) in
  let c5_0 = p(p(p(p(s4, 0, 110), 1, 101), 2, 116), 3, 119) in
  let c5_1 = p(p(p(p(c5_0, 4, 111), 5, 114), 6, 107), 7, 32) in
  let c5_2 = p(p(p(p(c5_1, 8, 49), 9, 48), 10, 46), 11, 48) in
  let c5_3 = p(p(p(p(c5_2, 12, 46), 13, 48), 14, 46), 15, 48) in
  let s5 = run_case(p(p(c5_3, 16, 47), 17, 56), 5, 18, 1) in
  let c6_0 = p(p(p(p(s5, 0, 103), 1, 114), 2, 111), 3, 117) in
  let c6_1 = p(p(p(p(c6_0, 4, 112), 5, 32), 6, 112), 7, 101) in
  let s6 = run_case(p(p(p(c6_1, 8, 101), 9, 114), 10, 115), 6, 11, 1) in
  let c7_0 = p(p(p(p(s6, 0, 110), 1, 101), 2, 105), 3, 103) in
  let c7_1 = p(p(p(p(c7_0, 4, 104), 5, 98), 6, 111), 7, 114) in
  let c7_2 = p(p(p(p(c7_1, 8, 32), 9, 49), 10, 48), 11, 46) in
  let c7_3 = p(p(p(p(c7_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let s7 = run_case(p(c7_3, 16, 49), 7, 17, 1) in
  let c8_0 = p(p(p(p(s7, 0, 112), 1, 114), 2, 101), 3, 102) in
  let c8_1 = p(p(p(p(c8_0, 4, 105), 5, 120), 6, 45), 7, 115) in
  let c8_2 = p(p(p(p(c8_1, 8, 101), 9, 116), 10, 32), 11, 98) in
  let c8_3 = p(p(p(p(c8_2, 12, 111), 13, 103), 14, 111), 15, 110) in
  let s8 = run_case(p(c8_3, 16, 115), 8, 17, 1) in
  let c9_0 = p(p(p(p(s8, 0, 97), 1, 115), 2, 45), 3, 115) in
  let c9_1 = p(p(p(p(c9_0, 4, 101), 5, 116), 6, 32), 7, 99) in
  let s9 = run_case(p(p(p(c9_1, 8, 117), 9, 115), 10, 116), 9, 11, 1) in
  let c10_0 = p(p(p(p(s9, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c10_1 = p(p(p(p(c10_0, 4, 119), 5, 32), 6, 102), 7, 114) in
  let c10_2 = p(p(p(p(c10_1, 8, 111), 9, 109), 10, 32), 11, 97) in
  let s10 = run_case(p(p(c10_2, 12, 110), 13, 121), 10, 14, 1) in
  let c11_0 = p(p(p(p(s10, 0, 100), 1, 101), 2, 110), 3, 121) in
  let c11_1 = p(p(p(p(c11_0, 4, 32), 5, 102), 6, 114), 7, 111) in
  let c11_2 = p(p(p(p(c11_1, 8, 109), 9, 32), 10, 97), 11, 110) in
  let s11 = run_case(p(c11_2, 12, 121), 11, 13, 1) in
  let c12_0 = p(p(p(p(s11, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c12_1 = p(p(p(p(c12_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let c12_2 = p(p(p(p(c12_1, 8, 10), 9, 97), 10, 108), 11, 108) in
  let c12_3 = p(p(p(p(c12_2, 12, 111), 13, 119), 14, 32), 15, 102) in
  let c12_4 = p(p(p(p(c12_3, 16, 114), 17, 111), 18, 109), 19, 32) in
  let s12 = run_case(p(p(p(c12_4, 20, 97), 21, 110), 22, 121), 12, 23, 1) in
  let c13_0 = p(p(p(p(s12, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c13_1 = p(p(p(p(c13_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let c13_2 = p(p(p(p(c13_1, 8, 13), 9, 10), 10, 100), 11, 101) in
  let c13_3 = p(p(p(p(c13_2, 12, 110), 13, 121), 14, 32), 15, 102) in
  let c13_4 = p(p(p(p(c13_3, 16, 114), 17, 111), 18, 109), 19, 32) in
  let c13_5 = p(p(p(p(c13_4, 20, 97), 21, 110), 22, 121), 23, 13) in
  let s13 = run_case(p(c13_5, 24, 10), 13, 25, 1) in
  let c14_0 = p(p(p(p(s13, 0, 33), 1, 32), 2, 99), 3, 109) in
  let c14_1 = p(p(p(p(c14_0, 4, 116), 5, 10), 6, 65), 7, 83) in
  let c14_2 = p(p(p(p(c14_1, 8, 32), 9, 54), 10, 53), 11, 48) in
  let c14_3 = p(p(p(p(c14_2, 12, 48), 13, 49), 14, 10), 15, 97) in
  let s14 = run_case(p(p(p(p(c14_3, 16, 108), 17, 108), 18, 111), 19, 119), 14, 20, 1) in
  let c15_0 = p(p(p(p(s14, 0, 35), 1, 32), 2, 99), 3, 109) in
  let c15_1 = p(p(p(p(c15_0, 4, 116), 5, 10), 6, 114), 7, 111) in
  let c15_2 = p(p(p(p(c15_1, 8, 117), 9, 116), 10, 101), 11, 114) in
  let c15_3 = p(p(p(p(c15_2, 12, 45), 13, 105), 14, 100), 15, 32) in
  let c15_4 = p(p(p(p(c15_3, 16, 49), 17, 46), 18, 49), 19, 46) in
  run_case(p(p(p(c15_4, 20, 49), 21, 46), 22, 49), 15, 23, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 10), 1, 10), 2, 65), 3, 83) in
  let c16_1 = p(p(p(p(c16_0, 4, 32), 5, 54), 6, 53), 7, 48) in
  let s16 = run_case(p(p(p(c16_1, 8, 48), 9, 49), 10, 10), 16, 11, 1) in
  let c17_0 = p(p(p(p(s16, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c17_1 = p(p(p(p(c17_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let c17_2 = p(p(p(p(c17_1, 8, 32), 9, 35), 10, 32), 11, 99) in
  let c17_3 = p(p(p(p(c17_2, 12, 10), 13, 97), 14, 108), 15, 108) in
  let s17 = run_case(p(p(c17_3, 16, 111), 17, 119), 17, 18, 1) in
  let c18_0 = p(p(p(p(s17, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c18_1 = p(p(p(p(c18_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let c18_2 = p(p(p(p(c18_1, 8, 32), 9, 33), 10, 32), 11, 99) in
  let c18_3 = p(p(p(p(c18_2, 12, 10), 13, 100), 14, 101), 15, 110) in
  let s18 = run_case(p(c18_3, 16, 121), 18, 17, 1) in
  let c19_0 = p(p(p(p(s18, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c19_1 = p(p(p(p(c19_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let c19_2 = p(p(p(p(c19_1, 8, 10), 9, 114), 10, 111), 11, 117) in
  let c19_3 = p(p(p(p(c19_2, 12, 116), 13, 101), 14, 114), 15, 45) in
  let c19_4 = p(p(p(p(c19_3, 16, 105), 17, 100), 18, 32), 19, 49) in
  let c19_5 = p(p(p(p(c19_4, 20, 46), 21, 49), 22, 46), 23, 49) in
  let s19 = run_case(p(p(c19_5, 24, 46), 25, 49), 19, 26, 1) in
  let c20_0 = p(p(p(p(s19, 0, 103), 1, 114), 2, 111), 3, 117) in
  let c20_1 = p(p(p(p(c20_0, 4, 112), 5, 32), 6, 112), 7, 101) in
  let c20_2 = p(p(p(p(c20_1, 8, 101), 9, 114), 10, 115), 11, 10) in
  let c20_3 = p(p(p(p(c20_2, 12, 32), 13, 114), 14, 101), 15, 109) in
  let c20_4 = p(p(p(p(c20_3, 16, 111), 17, 116), 18, 101), 19, 45) in
  let c20_5 = p(p(p(p(c20_4, 20, 97), 21, 115), 22, 32), 23, 54) in
  let s20 = run_case(p(p(p(p(c20_5, 24, 53), 25, 48), 26, 48), 27, 50), 20, 28, 1) in
  let c21_0 = p(p(p(p(s20, 0, 110), 1, 101), 2, 105), 3, 103) in
  let c21_1 = p(p(p(p(c21_0, 4, 104), 5, 98), 6, 111), 7, 114) in
  let c21_2 = p(p(p(p(c21_1, 8, 32), 9, 49), 10, 48), 11, 46) in
  let c21_3 = p(p(p(p(c21_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let c21_4 = p(p(p(p(c21_3, 16, 49), 17, 10), 18, 32), 19, 32) in
  let c21_5 = p(p(p(p(c21_4, 20, 100), 21, 101), 22, 115), 23, 99) in
  let s21 = run_case(p(p(p(p(c21_5, 24, 114), 25, 32), 26, 112), 27, 49), 21, 28, 1) in
  let c22_0 = p(p(p(p(s21, 0, 103), 1, 114), 2, 111), 3, 117) in
  let c22_1 = p(p(p(p(c22_0, 4, 112), 5, 32), 6, 112), 7, 101) in
  let c22_2 = p(p(p(p(c22_1, 8, 101), 9, 114), 10, 115), 11, 10) in
  let c22_3 = p(p(p(p(c22_2, 12, 32), 13, 104), 14, 111), 15, 108) in
  let c22_4 = p(p(p(p(c22_3, 16, 100), 17, 116), 18, 105), 19, 109) in
  let s22 = run_case(p(p(p(p(c22_4, 20, 101), 21, 32), 22, 57), 23, 48), 22, 24, 1) in
  let c23_0 = p(p(p(p(s22, 0, 110), 1, 101), 2, 105), 3, 103) in
  let c23_1 = p(p(p(p(c23_0, 4, 104), 5, 98), 6, 111), 7, 114) in
  let c23_2 = p(p(p(p(c23_1, 8, 32), 9, 49), 10, 48), 11, 46) in
  let c23_3 = p(p(p(p(c23_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let c23_4 = p(p(p(p(c23_3, 16, 50), 17, 13), 18, 10), 19, 32) in
  let c23_5 = p(p(p(p(c23_4, 20, 100), 21, 101), 22, 115), 23, 99) in
  let c23_6 = p(p(p(p(c23_5, 24, 114), 25, 32), 26, 112), 27, 50) in
  let s23 = run_case(p(p(c23_6, 28, 13), 29, 10), 23, 30, 1) in
  let c24_0 = p(p(p(p(s23, 0, 110), 1, 101), 2, 116), 3, 119) in
  let c24_1 = p(p(p(p(c24_0, 4, 111), 5, 114), 6, 107), 7, 32) in
  let c24_2 = p(p(p(p(c24_1, 8, 49), 9, 46), 10, 48), 11, 46) in
  let c24_3 = p(p(p(p(c24_2, 12, 48), 13, 46), 14, 48), 15, 47) in
  let c24_4 = p(p(p(p(c24_3, 16, 56), 17, 10), 18, 110), 19, 101) in
  let c24_5 = p(p(p(p(c24_4, 20, 116), 21, 119), 22, 111), 23, 114) in
  let c24_6 = p(p(p(p(c24_5, 24, 107), 25, 32), 26, 50), 27, 46) in
  let c24_7 = p(p(p(p(c24_6, 28, 48), 29, 46), 30, 48), 31, 46) in
  let s24 = run_case(p(p(p(c24_7, 32, 48), 33, 47), 34, 56), 24, 35, 1) in
  let c25_0 = p(p(p(p(s24, 0, 97), 1, 108), 2, 108), 3, 111) in
  let c25_1 = p(p(p(p(c25_0, 4, 119), 5, 32), 6, 97), 7, 10) in
  let c25_2 = p(p(p(p(c25_1, 8, 97), 9, 108), 10, 108), 11, 111) in
  let s25 = run_case(p(p(p(c25_2, 12, 119), 13, 32), 14, 98), 25, 15, 1) in
  let c26_0 = p(p(p(p(s25, 0, 100), 1, 101), 2, 110), 3, 121) in
  let c26_1 = p(p(p(p(c26_0, 4, 32), 5, 97), 6, 10), 7, 100) in
  let c26_2 = p(p(p(p(c26_1, 8, 101), 9, 110), 10, 121), 11, 32) in
  let s26 = run_case(p(c26_2, 12, 98), 26, 13, 1) in
  let c27_0 = p(p(p(p(s26, 0, 108), 1, 105), 2, 115), 3, 116) in
  let c27_1 = p(p(p(p(c27_0, 4, 101), 5, 110), 6, 32), 7, 111) in
  let c27_2 = p(p(p(p(c27_1, 8, 110), 9, 32), 10, 58), 11, 58) in
  let c27_3 = p(p(p(p(c27_2, 12, 49), 13, 10), 14, 108), 15, 105) in
  let c27_4 = p(p(p(p(c27_3, 16, 115), 17, 116), 18, 101), 19, 110) in
  let c27_5 = p(p(p(p(c27_4, 20, 32), 21, 111), 22, 110), 23, 32) in
  let c27_6 = p(p(p(p(c27_5, 24, 49), 25, 50), 26, 55), 27, 46) in
  let c27_7 = p(p(p(p(c27_6, 28, 48), 29, 46), 30, 48), 31, 46) in
  let s27 = run_case(p(c27_7, 32, 49), 27, 33, 1) in
  let c28_0 = p(p(p(p(s27, 0, 112), 1, 114), 2, 101), 3, 102) in
  let c28_1 = p(p(p(p(c28_0, 4, 105), 5, 120), 6, 45), 7, 115) in
  let c28_2 = p(p(p(p(c28_1, 8, 101), 9, 116), 10, 32), 11, 112) in
  let c28_3 = p(p(p(p(c28_2, 12, 49), 13, 10), 14, 97), 15, 115) in
  let c28_4 = p(p(p(p(c28_3, 16, 45), 17, 115), 18, 101), 19, 116) in
  let s28 = run_case(p(p(p(c28_4, 20, 32), 21, 97), 22, 49), 28, 23, 1) in
  let c29_0 = p(p(p(p(s28, 0, 104), 1, 111), 2, 108), 3, 100) in
  let c29_1 = p(p(p(p(c29_0, 4, 116), 5, 105), 6, 109), 7, 101) in
  let c29_2 = p(p(p(p(c29_1, 8, 32), 9, 54), 10, 48), 11, 13) in
  run_case(p(c29_2, 12, 10), 29, 13, 1);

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
  let c34_0 = p(p(p(p(s33, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c34_1 = p(p(p(p(c34_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let c34_2 = p(p(p(p(c34_1, 8, 10), 9, 65), 10, 83), 11, 32) in
  let c34_3 = p(p(p(p(c34_2, 12, 54), 13, 53), 14, 48), 15, 48) in
  let s34 = run_case(p(c34_3, 16, 50), 34, 17, 0) in
  let s35 = run_case(p(p(s34, 0, 65), 1, 83), 35, 2, 0) in
  let s36 = run_case(p(p(p(s35, 0, 65), 1, 83), 2, 32), 36, 3, 0) in
  let s37 = run_case(p(p(p(p(s36, 0, 65), 1, 83), 2, 32), 3, 35), 37, 4, 0) in
  let c38_0 = p(p(p(p(s37, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c38_1 = p(p(p(p(c38_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let s38 = run_case(p(c38_1, 8, 9), 38, 9, 0) in
  let c39_0 = p(p(p(p(s38, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c39_1 = p(p(p(p(c39_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let s39 = run_case(p(c39_1, 8, 1), 39, 9, 0) in
  let c40_0 = p(p(p(p(s39, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c40_1 = p(p(p(p(c40_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let s40 = run_case(p(c40_1, 8, 127), 40, 9, 0) in
  let c41_0 = p(p(p(p(s40, 0, 65), 1, 83), 2, 32), 3, 54) in
  let c41_1 = p(p(p(p(c41_0, 4, 53), 5, 48), 6, 48), 7, 49) in
  let s41 = run_case(p(c41_1, 8, 13), 41, 9, 0) in
  let c42_0 = p(p(p(p(s41, 0, 114), 1, 111), 2, 117), 3, 116) in
  let c42_1 = p(p(p(p(c42_0, 4, 101), 5, 114), 6, 45), 7, 105) in
  let c42_2 = p(p(p(p(c42_1, 8, 100), 9, 10), 10, 114), 11, 111) in
  let c42_3 = p(p(p(p(c42_2, 12, 117), 13, 116), 14, 101), 15, 114) in
  let s42 = run_case(p(p(p(c42_3, 16, 45), 17, 105), 18, 100), 42, 19, 0) in
  let c43_0 = p(p(p(p(s42, 0, 32), 1, 114), 2, 101), 3, 109) in
  let c43_1 = p(p(p(p(c43_0, 4, 111), 5, 116), 6, 101), 7, 45) in
  let c43_2 = p(p(p(p(c43_1, 8, 97), 9, 115), 10, 32), 11, 54) in
  run_case(p(p(p(p(c43_2, 12, 53), 13, 48), 14, 48), 15, 50), 43, 16, 0);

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
  wr(s10, 7943, 1329743665);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
