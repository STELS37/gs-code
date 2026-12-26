fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 36) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 4 && h == 1154753) ? 0 :
  (len == 3 && h == 37097) ? 1 :
  (len == 4 && h == 1155880) ? 2 :
  (len == 3 && h == 36823) ? 3 :
  (len == 8 && h == 477859764) ? 4 :
  (len == 10 && h == 299888983) ? 5 :
  (len == 10 && h == 62202194) ? 6 :
  (len == 6 && h == 426803541) ? 7 :
  (len == 7 && h == 346049927) ? 8 :
  (len == 7 && h == 347896969) ? 9 :
  (len == 5 && h == 95742872) ? 10 :
  (len == 8 && h == 461286149) ? 11 : -1;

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
  let c3_0 = p(p(p(p(s2, 0, 36), 1, 83), 2, 79), 3, 65) in
  let c3_1 = p(p(p(p(c3_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let c3_2 = p(p(p(p(c3_1, 8, 32), 9, 110), 10, 115), 11, 49) in
  let c3_3 = p(p(p(p(c3_2, 12, 32), 13, 104), 14, 111), 15, 115) in
  let s3 = run_case(p(p(p(p(c3_3, 16, 116), 17, 32), 18, 49), 19, 10), 3, 20, 1) in
  let c4_0 = p(p(p(p(s3, 0, 36), 1, 83), 2, 79), 3, 65) in
  let c4_1 = p(p(p(p(c4_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let c4_2 = p(p(p(p(c4_1, 8, 32), 9, 110), 10, 115), 11, 49) in
  let c4_3 = p(p(p(p(c4_2, 12, 32), 13, 104), 14, 111), 15, 115) in
  let c4_4 = p(p(p(p(c4_3, 16, 116), 17, 32), 18, 49), 19, 13) in
  let s4 = run_case(p(c4_4, 20, 10), 4, 21, 1) in
  let c5_0 = p(p(p(p(s4, 0, 36), 1, 78), 2, 83), 3, 32) in
  let c5_1 = p(p(p(p(c5_0, 4, 51), 5, 48), 6, 48), 7, 32) in
  let c5_2 = p(p(p(p(c5_1, 8, 110), 9, 115), 10, 49), 11, 46) in
  let s5 = run_case(p(p(p(c5_2, 12, 101), 13, 120), 14, 10), 5, 15, 1) in
  let c6_0 = p(p(p(p(s5, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c6_1 = p(p(p(p(c6_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let s6 = run_case(p(c6_1, 8, 10), 6, 9, 1) in
  let c7_0 = p(p(p(p(s6, 0, 36), 1, 69), 2, 88), 3, 32) in
  let s7 = run_case(p(p(p(c7_0, 4, 54), 5, 48), 6, 10), 7, 7, 1) in
  let c8_0 = p(p(p(p(s7, 0, 36), 1, 68), 2, 65), 3, 84) in
  let c8_1 = p(p(p(p(c8_0, 4, 65), 5, 83), 6, 69), 7, 84) in
  let c8_2 = p(p(p(p(c8_1, 8, 32), 9, 105), 10, 112), 11, 52) in
  let c8_3 = p(p(p(p(c8_2, 12, 115), 13, 101), 14, 116), 15, 32) in
  let s8 = run_case(p(p(c8_3, 16, 64), 17, 10), 8, 18, 1) in
  let c9_0 = p(p(p(p(s8, 0, 36), 1, 77), 2, 65), 3, 88) in
  let c9_1 = p(p(p(p(c9_0, 4, 82), 5, 65), 6, 78), 7, 71) in
  let c9_2 = p(p(p(p(c9_1, 8, 69), 9, 52), 10, 32), 11, 50) in
  let s9 = run_case(p(p(p(c9_2, 12, 53), 13, 54), 14, 10), 9, 15, 1) in
  let c10_0 = p(p(p(p(s9, 0, 36), 1, 84), 2, 73), 3, 77) in
  let c10_1 = p(p(p(p(c10_0, 4, 69), 5, 83), 6, 84), 7, 65) in
  let c10_2 = p(p(p(p(c10_1, 8, 77), 9, 80), 10, 32), 11, 49) in
  let c10_3 = p(p(p(p(c10_2, 12, 55), 13, 48), 14, 48), 15, 48) in
  let c10_4 = p(p(p(p(c10_3, 16, 48), 17, 48), 18, 48), 19, 48) in
  let s10 = run_case(p(p(c10_4, 20, 48), 21, 10), 10, 22, 1) in
  let c11_0 = p(p(p(p(s10, 0, 105), 1, 112), 2, 52), 3, 115) in
  let c11_1 = p(p(p(p(c11_0, 4, 101), 5, 116), 6, 32), 7, 49) in
  let c11_2 = p(p(p(p(c11_1, 8, 57), 9, 50), 10, 46), 11, 48) in
  let c11_3 = p(p(p(p(c11_2, 12, 46), 13, 50), 14, 46), 15, 49) in
  let s11 = run_case(p(c11_3, 16, 10), 11, 17, 1) in
  let c12_0 = p(p(p(p(s11, 0, 105), 1, 112), 2, 52), 3, 116) in
  let c12_1 = p(p(p(p(c12_0, 4, 114), 5, 105), 6, 101), 7, 32) in
  let c12_2 = p(p(p(p(c12_1, 8, 49), 9, 57), 10, 56), 11, 46) in
  let c12_3 = p(p(p(p(c12_2, 12, 53), 13, 49), 14, 46), 15, 49) in
  let c12_4 = p(p(p(p(c12_3, 16, 48), 17, 48), 18, 46), 19, 48) in
  let s12 = run_case(p(p(p(p(c12_4, 20, 47), 21, 50), 22, 52), 23, 10), 12, 24, 1) in
  let c13_0 = p(p(p(p(s12, 0, 105), 1, 112), 2, 54), 3, 116) in
  let c13_1 = p(p(p(p(c13_0, 4, 114), 5, 105), 6, 101), 7, 32) in
  let c13_2 = p(p(p(p(c13_1, 8, 50), 9, 48), 10, 48), 11, 49) in
  let c13_3 = p(p(p(p(c13_2, 12, 58), 13, 100), 14, 98), 15, 56) in
  let c13_4 = p(p(p(p(c13_3, 16, 58), 17, 58), 18, 47), 19, 51) in
  let s13 = run_case(p(p(c13_4, 20, 50), 21, 10), 13, 22, 1) in
  let c14_0 = p(p(p(p(s13, 0, 100), 1, 110), 2, 115), 3, 101) in
  let c14_1 = p(p(p(p(c14_0, 4, 116), 5, 32), 6, 98), 7, 97) in
  let c14_2 = p(p(p(p(c14_1, 8, 100), 9, 46), 10, 101), 11, 120) in
  let c14_3 = p(p(p(p(c14_2, 12, 97), 13, 109), 14, 112), 15, 108) in
  let s14 = run_case(p(p(c14_3, 16, 101), 17, 10), 14, 18, 1) in
  let c15_0 = p(p(p(p(s14, 0, 99), 1, 111), 2, 109), 3, 98) in
  let c15_1 = p(p(p(p(c15_0, 4, 105), 5, 110), 6, 101), 7, 100) in
  let c15_2 = p(p(p(p(c15_1, 8, 32), 9, 50), 10, 48), 11, 51) in
  let c15_3 = p(p(p(p(c15_2, 12, 46), 13, 48), 14, 46), 15, 49) in
  let c15_4 = p(p(p(p(c15_3, 16, 49), 17, 51), 18, 46), 19, 48) in
  run_case(p(p(p(p(c15_4, 20, 47), 21, 50), 22, 52), 23, 10), 15, 24, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 35), 1, 32), 2, 104), 3, 100) in
  let c16_1 = p(p(p(p(c16_0, 4, 114), 5, 10), 6, 36), 7, 83) in
  let c16_2 = p(p(p(p(c16_1, 8, 79), 9, 65), 10, 32), 11, 51) in
  let c16_3 = p(p(p(p(c16_2, 12, 48), 13, 48), 14, 32), 15, 97) in
  let c16_4 = p(p(p(p(c16_3, 16, 32), 17, 98), 18, 32), 19, 49) in
  let c16_5 = p(p(p(p(c16_4, 20, 10), 21, 36), 22, 78), 23, 83) in
  let c16_6 = p(p(p(p(c16_5, 24, 32), 25, 51), 26, 48), 27, 48) in
  let s16 = run_case(p(p(p(c16_6, 28, 32), 29, 97), 30, 10), 16, 31, 1) in
  let c17_0 = p(p(p(p(s16, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c17_1 = p(p(p(p(c17_0, 4, 32), 5, 54), 6, 48), 7, 13) in
  let c17_2 = p(p(p(p(c17_1, 8, 10), 9, 36), 10, 69), 11, 88) in
  let c17_3 = p(p(p(p(c17_2, 12, 32), 13, 51), 14, 48), 15, 13) in
  let s17 = run_case(p(c17_3, 16, 10), 17, 17, 1) in
  let c18_0 = p(p(p(p(s17, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c18_1 = p(p(p(p(c18_0, 4, 32), 5, 54), 6, 48), 7, 10) in
  let c18_2 = p(p(p(p(c18_1, 8, 36), 9, 84), 10, 84), 11, 76) in
  let c18_3 = p(p(p(p(c18_2, 12, 32), 13, 49), 14, 50), 15, 48) in
  let s18 = run_case(p(c18_3, 16, 10), 18, 17, 1) in
  let c19_0 = p(p(p(p(s18, 0, 105), 1, 112), 2, 52), 3, 115) in
  let c19_1 = p(p(p(p(c19_0, 4, 101), 5, 116), 6, 32), 7, 49) in
  let c19_2 = p(p(p(p(c19_1, 8, 46), 9, 50), 10, 46), 11, 51) in
  let c19_3 = p(p(p(p(c19_2, 12, 46), 13, 52), 14, 10), 15, 105) in
  let c19_4 = p(p(p(p(c19_3, 16, 112), 17, 52), 18, 115), 19, 101) in
  let c19_5 = p(p(p(p(c19_4, 20, 116), 21, 32), 22, 53), 23, 46) in
  let c19_6 = p(p(p(p(c19_5, 24, 54), 25, 46), 26, 55), 27, 46) in
  let s19 = run_case(p(p(c19_6, 28, 56), 29, 10), 19, 30, 1) in
  let c20_0 = p(p(p(p(s19, 0, 36), 1, 83), 2, 79), 3, 65) in
  let c20_1 = p(p(p(p(c20_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let c20_2 = p(p(p(p(c20_1, 8, 32), 9, 97), 10, 32), 11, 98) in
  let c20_3 = p(p(p(p(c20_2, 12, 32), 13, 49), 14, 32), 15, 35) in
  let s20 = run_case(p(p(p(p(c20_3, 16, 32), 17, 111), 18, 107), 19, 10), 20, 20, 1) in
  let c21_0 = p(p(p(p(s20, 0, 10), 1, 10), 2, 36), 3, 84) in
  let c21_1 = p(p(p(p(c21_0, 4, 84), 5, 76), 6, 32), 7, 51) in
  let s21 = run_case(p(p(p(p(c21_1, 8, 48), 9, 48), 10, 10), 11, 10), 21, 12, 1) in
  let c22_0 = p(p(p(p(s21, 0, 100), 1, 110), 2, 115), 3, 101) in
  let c22_1 = p(p(p(p(c22_0, 4, 116), 5, 32), 6, 97), 7, 46) in
  let c22_2 = p(p(p(p(c22_1, 8, 101), 9, 120), 10, 10), 11, 100) in
  let c22_3 = p(p(p(p(c22_2, 12, 110), 13, 115), 14, 101), 15, 116) in
  let c22_4 = p(p(p(p(c22_3, 16, 32), 17, 98), 18, 46), 19, 101) in
  let s22 = run_case(p(p(c22_4, 20, 120), 21, 10), 22, 22, 1) in
  let c23_0 = p(p(p(p(s22, 0, 105), 1, 112), 2, 52), 3, 116) in
  let c23_1 = p(p(p(p(c23_0, 4, 114), 5, 105), 6, 101), 7, 32) in
  let c23_2 = p(p(p(p(c23_1, 8, 49), 9, 48), 10, 46), 11, 48) in
  let c23_3 = p(p(p(p(c23_2, 12, 46), 13, 48), 14, 46), 15, 48) in
  let c23_4 = p(p(p(p(c23_3, 16, 47), 17, 56), 18, 10), 19, 105) in
  let c23_5 = p(p(p(p(c23_4, 20, 112), 21, 54), 22, 116), 23, 114) in
  let c23_6 = p(p(p(p(c23_5, 24, 105), 25, 101), 26, 32), 27, 58) in
  let c23_7 = p(p(p(p(c23_6, 28, 58), 29, 49), 30, 47), 31, 49) in
  let s23 = run_case(p(p(p(c23_7, 32, 50), 33, 56), 34, 10), 23, 35, 1) in
  let c24_0 = p(p(p(p(s23, 0, 36), 1, 68), 2, 65), 3, 84) in
  let c24_1 = p(p(p(p(c24_0, 4, 65), 5, 83), 6, 69), 7, 84) in
  let c24_2 = p(p(p(p(c24_1, 8, 32), 9, 105), 10, 112), 11, 52) in
  let c24_3 = p(p(p(p(c24_2, 12, 115), 13, 101), 14, 116), 15, 32) in
  let c24_4 = p(p(p(p(c24_3, 16, 97), 17, 10), 18, 36), 19, 77) in
  let c24_5 = p(p(p(p(c24_4, 20, 65), 21, 88), 22, 82), 23, 65) in
  let c24_6 = p(p(p(p(c24_5, 24, 78), 25, 71), 26, 69), 27, 52) in
  let s24 = run_case(p(p(p(p(c24_6, 28, 32), 29, 54), 30, 52), 31, 10), 24, 32, 1) in
  let c25_0 = p(p(p(p(s24, 0, 36), 1, 84), 2, 84), 3, 76) in
  let s25 = run_case(p(p(p(p(c25_0, 4, 32), 5, 51), 6, 48), 7, 48), 25, 8, 1) in
  let c26_0 = p(p(p(p(s25, 0, 36), 1, 84), 2, 73), 3, 77) in
  let c26_1 = p(p(p(p(c26_0, 4, 69), 5, 83), 6, 84), 7, 65) in
  let c26_2 = p(p(p(p(c26_1, 8, 77), 9, 80), 10, 32), 11, 49) in
  let s26 = run_case(p(c26_2, 12, 10), 26, 13, 1) in
  let c27_0 = p(p(p(p(s26, 0, 99), 1, 111), 2, 109), 3, 98) in
  let c27_1 = p(p(p(p(c27_0, 4, 105), 5, 110), 6, 101), 7, 100) in
  let c27_2 = p(p(p(p(c27_1, 8, 32), 9, 97), 10, 13), 11, 10) in
  let c27_3 = p(p(p(p(c27_2, 12, 36), 13, 69), 14, 88), 15, 32) in
  let s27 = run_case(p(p(p(p(c27_3, 16, 49), 17, 48), 18, 13), 19, 10), 27, 20, 1) in
  let c28_0 = p(p(p(p(s27, 0, 36), 1, 78), 2, 83), 3, 32) in
  let c28_1 = p(p(p(p(c28_0, 4, 51), 5, 48), 6, 48), 7, 32) in
  let c28_2 = p(p(p(p(c28_1, 8, 110), 9, 115), 10, 49), 11, 10) in
  let c28_3 = p(p(p(p(c28_2, 12, 36), 13, 84), 14, 84), 15, 76) in
  let c28_4 = p(p(p(p(c28_3, 16, 32), 17, 51), 18, 48), 19, 48) in
  let s28 = run_case(p(c28_4, 20, 10), 28, 21, 1) in
  let c29_0 = p(p(p(p(s28, 0, 105), 1, 112), 2, 52), 3, 115) in
  let c29_1 = p(p(p(p(c29_0, 4, 101), 5, 116), 6, 32), 7, 49) in
  let c29_2 = p(p(p(p(c29_1, 8, 50), 9, 55), 10, 46), 11, 48) in
  let c29_3 = p(p(p(p(c29_2, 12, 46), 13, 48), 14, 46), 15, 50) in
  run_case(p(c29_3, 16, 10), 29, 17, 1);

fn test_30_43(s:ints) -> ints =
  let c30_0 = p(p(p(p(s, 0, 117), 1, 110), 2, 107), 3, 110) in
  let c30_1 = p(p(p(p(c30_0, 4, 111), 5, 119), 6, 110), 7, 32) in
  let s30 = run_case(p(p(c30_1, 8, 49), 9, 10), 30, 10, 0) in
  let c31_0 = p(p(p(p(s30, 0, 36), 1, 83), 2, 79), 3, 65) in
  let s31 = run_case(p(c31_0, 4, 10), 31, 5, 0) in
  let c32_0 = p(p(p(p(s31, 0, 36), 1, 83), 2, 79), 3, 65) in
  let c32_1 = p(p(p(p(c32_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let c32_2 = p(p(p(p(c32_1, 8, 32), 9, 97), 10, 32), 11, 98) in
  let c32_3 = p(p(p(p(c32_2, 12, 32), 13, 49), 14, 10), 15, 36) in
  let c32_4 = p(p(p(p(c32_3, 16, 83), 17, 79), 18, 65), 19, 32) in
  let c32_5 = p(p(p(p(c32_4, 20, 51), 21, 48), 22, 48), 23, 32) in
  let c32_6 = p(p(p(p(c32_5, 24, 99), 25, 32), 26, 100), 27, 32) in
  let s32 = run_case(p(p(c32_6, 28, 50), 29, 10), 32, 30, 0) in
  let c33_0 = p(p(p(p(s32, 0, 36), 1, 78), 2, 83), 3, 32) in
  let c33_1 = p(p(p(p(c33_0, 4, 51), 5, 48), 6, 48), 7, 32) in
  let c33_2 = p(p(p(p(c33_1, 8, 97), 9, 10), 10, 36), 11, 78) in
  let c33_3 = p(p(p(p(c33_2, 12, 83), 13, 32), 14, 51), 15, 48) in
  let s33 = run_case(p(p(p(p(c33_3, 16, 48), 17, 32), 18, 98), 19, 10), 33, 20, 0) in
  let c34_0 = p(p(p(p(s33, 0, 36), 1, 83), 2, 79), 3, 65) in
  let c34_1 = p(p(p(p(c34_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let c34_2 = p(p(p(p(c34_1, 8, 32), 9, 97), 10, 32), 11, 98) in
  let c34_3 = p(p(p(p(c34_2, 12, 32), 13, 49), 14, 13), 15, 10) in
  let c34_4 = p(p(p(p(c34_3, 16, 36), 17, 83), 18, 79), 19, 65) in
  let c34_5 = p(p(p(p(c34_4, 20, 32), 21, 54), 22, 48), 23, 32) in
  let c34_6 = p(p(p(p(c34_5, 24, 97), 25, 32), 26, 98), 27, 32) in
  let s34 = run_case(p(p(p(c34_6, 28, 50), 29, 13), 30, 10), 34, 31, 0) in
  let c35_0 = p(p(p(p(s34, 0, 36), 1, 78), 2, 83), 3, 32) in
  let c35_1 = p(p(p(p(c35_0, 4, 51), 5, 48), 6, 48), 7, 32) in
  let c35_2 = p(p(p(p(c35_1, 8, 97), 9, 10), 10, 35), 11, 32) in
  let c35_3 = p(p(p(p(c35_2, 12, 99), 13, 10), 14, 36), 15, 78) in
  let c35_4 = p(p(p(p(c35_3, 16, 83), 17, 32), 18, 51), 19, 48) in
  let s35 = run_case(p(p(p(p(c35_4, 20, 48), 21, 32), 22, 98), 23, 10), 35, 24, 0) in
  let c36_0 = p(p(p(p(s35, 0, 36), 1, 83), 2, 79), 3, 65) in
  let c36_1 = p(p(p(p(c36_0, 4, 0), 5, 51), 6, 48), 7, 48) in
  let c36_2 = p(p(p(p(c36_1, 8, 32), 9, 97), 10, 32), 11, 98) in
  let s36 = run_case(p(p(p(c36_2, 12, 32), 13, 49), 14, 10), 36, 15, 0) in
  let c37_0 = p(p(p(p(s36, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c37_1 = p(p(p(p(c37_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let s37 = run_case(p(p(c37_1, 8, 1), 9, 10), 37, 10, 0) in
  let c38_0 = p(p(p(p(s37, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c38_1 = p(p(p(p(c38_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let s38 = run_case(p(p(c38_1, 8, 7), 9, 10), 38, 10, 0) in
  let c39_0 = p(p(p(p(s38, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c39_1 = p(p(p(p(c39_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let s39 = run_case(p(p(c39_1, 8, 127), 9, 10), 39, 10, 0) in
  let c40_0 = p(p(p(p(s39, 0, 98), 1, 97), 2, 100), 3, 107) in
  let s40 = run_case(p(p(p(c40_0, 4, 101), 5, 121), 6, 10), 40, 7, 0) in
  let c41_0 = p(p(p(p(s40, 0, 36), 1, 115), 2, 111), 3, 97) in
  let c41_1 = p(p(p(p(c41_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let c41_2 = p(p(p(p(c41_1, 8, 32), 9, 97), 10, 32), 11, 98) in
  let s41 = run_case(p(p(p(c41_2, 12, 32), 13, 49), 14, 10), 41, 15, 0) in
  let c42_0 = p(p(p(p(s41, 0, 36), 1, 84), 2, 84), 3, 76) in
  let c42_1 = p(p(p(p(c42_0, 4, 32), 5, 51), 6, 48), 7, 48) in
  let s42 = run_case(p(c42_1, 8, 13), 42, 9, 0) in
  let c43_0 = p(p(p(p(s42, 0, 32), 1, 36), 2, 84), 3, 84) in
  let c43_1 = p(p(p(p(c43_0, 4, 76), 5, 32), 6, 51), 7, 48) in
  run_case(p(p(c43_1, 8, 48), 9, 10), 43, 10, 0);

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
  wr(s10, 7943, 1380076593);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
