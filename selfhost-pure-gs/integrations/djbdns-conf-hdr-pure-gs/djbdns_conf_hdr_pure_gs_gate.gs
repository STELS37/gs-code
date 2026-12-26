fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn p(s:ints, i:int, v:int) -> ints = wr(s, i, v);

fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kw_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_ctl_or_tab(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn top_kw_id(len:int, h:int) -> int =
  (len == 2 && h == 2343) ? 0 :
  (len == 6 && h == 18867503) ? 1 :
  (len == 4 && h == 2521314) ? 2 :
  (len == 3 && h == 84016) ? 3 :
  (len == 3 && h == 70562) ? 4 :
  (len == 9 && h == 86445667) ? 5 :
  (len == 9 && h == 287417905) ? 6 :
  (len == 11 && h == 48913361) ? 7 :
  (len == 7 && h == 20009290) ? 8 :
  (len == 8 && h == 346672761) ? 9 :
  (len == 5 && h == 64921139) ? 10 :
  (len == 5 && h == 66975335) ? 11 :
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
  let s0 = run_case(s, 0, 0, 0) in
  let c1_0 = p(p(p(p(s0, 0, 35), 1, 32), 2, 99), 3, 111) in
  let c1_1 = p(p(p(p(c1_0, 4, 109), 5, 109), 6, 101), 7, 110) in
  let s1 = run_case(p(p(c1_1, 8, 116), 9, 10), 1, 10, 0) in
  let c2_0 = p(p(p(p(s1, 0, 59), 1, 32), 2, 115), 3, 101) in
  let c2_1 = p(p(p(p(c2_0, 4, 109), 5, 105), 6, 32), 7, 114) in
  let c2_2 = p(p(p(p(c2_1, 8, 101), 9, 106), 10, 101), 11, 99) in
  let s2 = run_case(p(p(p(p(c2_2, 12, 116), 13, 101), 14, 100), 15, 10), 2, 16, 0) in
  let c3_0 = p(p(p(p(s2, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c3_1 = p(p(p(p(c3_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c3_2 = p(p(p(p(c3_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s3 = run_case(p(c3_2, 12, 10), 3, 13, 1) in
  let c4_0 = p(p(p(p(s3, 0, 73), 1, 80), 2, 83), 3, 69) in
  let c4_1 = p(p(p(p(c4_0, 4, 78), 5, 68), 6, 32), 7, 48) in
  let c4_2 = p(p(p(p(c4_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let s4 = run_case(p(p(p(c4_2, 12, 46), 13, 48), 14, 10), 4, 15, 1) in
  let c5_0 = p(p(p(p(s4, 0, 82), 1, 79), 2, 79), 3, 84) in
  let c5_1 = p(p(p(p(c5_0, 4, 32), 5, 47), 6, 101), 7, 116) in
  let c5_2 = p(p(p(p(c5_1, 8, 99), 9, 47), 10, 100), 11, 110) in
  let c5_3 = p(p(p(p(c5_2, 12, 115), 13, 99), 14, 97), 15, 99) in
  let c5_4 = p(p(p(p(c5_3, 16, 104), 17, 101), 18, 47), 19, 114) in
  let s5 = run_case(p(p(p(p(c5_4, 20, 111), 21, 111), 22, 116), 23, 10), 5, 24, 1) in
  let c6_0 = p(p(p(p(s5, 0, 85), 1, 73), 2, 68), 3, 32) in
  let c6_1 = p(p(p(p(c6_0, 4, 49), 5, 48), 6, 48), 7, 48) in
  let s6 = run_case(p(c6_1, 8, 10), 6, 9, 1) in
  let c7_0 = p(p(p(p(s6, 0, 71), 1, 73), 2, 68), 3, 32) in
  let c7_1 = p(p(p(p(c7_0, 4, 49), 5, 48), 6, 48), 7, 48) in
  let s7 = run_case(p(c7_1, 8, 10), 7, 9, 1) in
  let c8_0 = p(p(p(p(s7, 0, 67), 1, 65), 2, 67), 3, 72) in
  let c8_1 = p(p(p(p(c8_0, 4, 69), 5, 83), 6, 73), 7, 90) in
  let c8_2 = p(p(p(p(c8_1, 8, 69), 9, 32), 10, 49), 11, 48) in
  let c8_3 = p(p(p(p(c8_2, 12, 52), 13, 56), 14, 53), 15, 55) in
  let s8 = run_case(p(p(c8_3, 16, 54), 17, 10), 8, 18, 1) in
  let c9_0 = p(p(p(p(s8, 0, 68), 1, 65), 2, 84), 3, 65) in
  let c9_1 = p(p(p(p(c9_0, 4, 76), 5, 73), 6, 77), 7, 73) in
  let c9_2 = p(p(p(p(c9_1, 8, 84), 9, 32), 10, 51), 11, 48) in
  let c9_3 = p(p(p(p(c9_2, 12, 48), 13, 48), 14, 48), 15, 48) in
  let s9 = run_case(p(p(c9_3, 16, 48), 17, 10), 9, 18, 1) in
  let c10_0 = p(p(p(p(s9, 0, 70), 1, 79), 2, 82), 3, 87) in
  let c10_1 = p(p(p(p(c10_0, 4, 65), 5, 82), 6, 68), 7, 79) in
  let c10_2 = p(p(p(p(c10_1, 8, 78), 9, 76), 10, 89), 11, 32) in
  let s10 = run_case(p(p(c10_2, 12, 49), 13, 10), 10, 14, 1) in
  let c11_0 = p(p(p(p(s10, 0, 72), 1, 73), 2, 68), 3, 69) in
  let c11_1 = p(p(p(p(c11_0, 4, 84), 5, 84), 6, 76), 7, 32) in
  let s11 = run_case(p(p(c11_1, 8, 49), 9, 10), 11, 10, 1) in
  let c12_0 = p(p(p(p(s11, 0, 73), 1, 71), 2, 78), 3, 79) in
  let c12_1 = p(p(p(p(c12_0, 4, 82), 5, 69), 6, 73), 7, 80) in
  let c12_2 = p(p(p(p(c12_1, 8, 32), 9, 49), 10, 48), 11, 46) in
  let c12_3 = p(p(p(p(c12_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let s12 = run_case(p(p(c12_3, 16, 49), 17, 10), 12, 18, 1) in
  let c13_0 = p(p(p(p(s12, 0, 68), 1, 69), 2, 66), 3, 85) in
  let s13 = run_case(p(p(p(p(c13_0, 4, 71), 5, 32), 6, 49), 7, 10), 13, 8, 1) in
  let c14_0 = p(p(p(p(s13, 0, 70), 1, 76), 2, 65), 3, 71) in
  let c14_1 = p(p(p(p(c14_0, 4, 83), 5, 32), 6, 111), 7, 107) in
  let s14 = run_case(p(c14_1, 8, 10), 14, 9, 1) in
  let c15_0 = p(p(p(p(s14, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c15_1 = p(p(p(p(c15_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c15_2 = p(p(p(p(c15_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  run_case(p(p(c15_2, 12, 13), 13, 10), 15, 14, 1);

fn test_16_29(s:ints) -> ints =
  let c16_0 = p(p(p(p(s, 0, 35), 1, 32), 2, 104), 3, 100) in
  let c16_1 = p(p(p(p(c16_0, 4, 114), 5, 10), 6, 73), 7, 80) in
  let c16_2 = p(p(p(p(c16_1, 8, 32), 9, 49), 10, 50), 11, 55) in
  let c16_3 = p(p(p(p(c16_2, 12, 46), 13, 48), 14, 46), 15, 48) in
  let s16 = run_case(p(p(p(c16_3, 16, 46), 17, 49), 18, 10), 16, 19, 1) in
  let c17_0 = p(p(p(p(s16, 0, 35), 1, 32), 2, 104), 3, 100) in
  let c17_1 = p(p(p(p(c17_0, 4, 114), 5, 10), 6, 82), 7, 79) in
  let c17_2 = p(p(p(p(c17_1, 8, 79), 9, 84), 10, 32), 11, 47) in
  let c17_3 = p(p(p(p(c17_2, 12, 118), 13, 97), 14, 114), 15, 47) in
  let c17_4 = p(p(p(p(c17_3, 16, 100), 17, 110), 18, 115), 19, 99) in
  let c17_5 = p(p(p(p(c17_4, 20, 97), 21, 99), 22, 104), 23, 101) in
  let s17 = run_case(p(c17_5, 24, 10), 17, 25, 1) in
  let c18_0 = p(p(p(p(s17, 0, 10), 1, 10), 2, 73), 3, 80) in
  let c18_1 = p(p(p(p(c18_0, 4, 83), 5, 69), 6, 78), 7, 68) in
  let c18_2 = p(p(p(p(c18_1, 8, 32), 9, 48), 10, 46), 11, 48) in
  let c18_3 = p(p(p(p(c18_2, 12, 46), 13, 48), 14, 46), 15, 48) in
  let s18 = run_case(p(c18_3, 16, 10), 18, 17, 1) in
  let c19_0 = p(p(p(p(s18, 0, 73), 1, 71), 2, 78), 3, 79) in
  let c19_1 = p(p(p(p(c19_0, 4, 82), 5, 69), 6, 73), 7, 80) in
  let c19_2 = p(p(p(p(c19_1, 8, 32), 9, 49), 10, 48), 11, 46) in
  let c19_3 = p(p(p(p(c19_2, 12, 48), 13, 46), 14, 48), 15, 46) in
  let c19_4 = p(p(p(p(c19_3, 16, 49), 17, 10), 18, 73), 19, 71) in
  let c19_5 = p(p(p(p(c19_4, 20, 78), 21, 79), 22, 82), 23, 69) in
  let c19_6 = p(p(p(p(c19_5, 24, 73), 25, 80), 26, 32), 27, 49) in
  let c19_7 = p(p(p(p(c19_6, 28, 48), 29, 46), 30, 48), 31, 46) in
  let s19 = run_case(p(p(p(p(c19_7, 32, 48), 33, 46), 34, 50), 35, 10), 19, 36, 1) in
  let c20_0 = p(p(p(p(s19, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c20_1 = p(p(p(p(c20_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c20_2 = p(p(p(p(c20_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c20_3 = p(p(p(p(c20_2, 12, 10), 13, 82), 14, 79), 15, 79) in
  let c20_4 = p(p(p(p(c20_3, 16, 84), 17, 32), 18, 47), 19, 101) in
  let c20_5 = p(p(p(p(c20_4, 20, 116), 21, 99), 22, 47), 23, 100) in
  let c20_6 = p(p(p(p(c20_5, 24, 110), 25, 115), 26, 99), 27, 97) in
  let s20 = run_case(p(p(p(p(c20_6, 28, 99), 29, 104), 30, 101), 31, 10), 20, 32, 1) in
  let c21_0 = p(p(p(p(s20, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c21_1 = p(p(p(p(c21_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c21_2 = p(p(p(p(c21_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c21_3 = p(p(p(p(c21_2, 12, 13), 13, 10), 14, 35), 15, 32) in
  let c21_4 = p(p(p(p(c21_3, 16, 109), 17, 105), 18, 100), 19, 13) in
  let c21_5 = p(p(p(p(c21_4, 20, 10), 21, 82), 22, 79), 23, 79) in
  let c21_6 = p(p(p(p(c21_5, 24, 84), 25, 32), 26, 47), 27, 101) in
  let c21_7 = p(p(p(p(c21_6, 28, 116), 29, 99), 30, 47), 31, 100) in
  let c21_8 = p(p(p(p(c21_7, 32, 110), 33, 115), 34, 99), 35, 97) in
  let c21_9 = p(p(p(p(c21_8, 36, 99), 37, 104), 38, 101), 39, 13) in
  let s21 = run_case(p(c21_9, 40, 10), 21, 41, 1) in
  let c22_0 = p(p(p(p(s21, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c22_1 = p(p(p(p(c22_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c22_2 = p(p(p(p(c22_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c22_3 = p(p(p(p(c22_2, 12, 10), 13, 73), 14, 80), 15, 32) in
  let c22_4 = p(p(p(p(c22_3, 16, 49), 17, 50), 18, 55), 19, 46) in
  let c22_5 = p(p(p(p(c22_4, 20, 48), 21, 46), 22, 48), 23, 46) in
  let s22 = run_case(p(p(c22_5, 24, 50), 25, 10), 22, 26, 0) in
  let c23_0 = p(p(p(p(s22, 0, 82), 1, 79), 2, 79), 3, 84) in
  let c23_1 = p(p(p(p(c23_0, 4, 32), 5, 47), 6, 97), 7, 10) in
  let c23_2 = p(p(p(p(c23_1, 8, 82), 9, 79), 10, 79), 11, 84) in
  let s23 = run_case(p(p(p(p(c23_2, 12, 32), 13, 47), 14, 98), 15, 10), 23, 16, 0) in
  let c24_0 = p(p(p(p(s23, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c24_1 = p(p(p(p(c24_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c24_2 = p(p(p(p(c24_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c24_3 = p(p(p(p(c24_2, 12, 10), 13, 35), 14, 32), 15, 109) in
  let c24_4 = p(p(p(p(c24_3, 16, 105), 17, 100), 18, 10), 19, 73) in
  let c24_5 = p(p(p(p(c24_4, 20, 80), 21, 32), 22, 49), 23, 48) in
  let c24_6 = p(p(p(p(c24_5, 24, 46), 25, 48), 26, 46), 27, 48) in
  let s24 = run_case(p(p(p(c24_6, 28, 46), 29, 49), 30, 10), 24, 31, 0) in
  let c25_0 = p(p(p(p(s24, 0, 73), 1, 80), 2, 83), 3, 69) in
  let c25_1 = p(p(p(p(c25_0, 4, 78), 5, 68), 6, 32), 7, 48) in
  let c25_2 = p(p(p(p(c25_1, 8, 46), 9, 48), 10, 46), 11, 48) in
  let c25_3 = p(p(p(p(c25_2, 12, 46), 13, 48), 14, 10), 15, 73) in
  let c25_4 = p(p(p(p(c25_3, 16, 80), 17, 83), 18, 69), 19, 78) in
  let c25_5 = p(p(p(p(c25_4, 20, 68), 21, 32), 22, 49), 23, 50) in
  let c25_6 = p(p(p(p(c25_5, 24, 55), 25, 46), 26, 48), 27, 46) in
  let s25 = run_case(p(p(p(p(c25_6, 28, 48), 29, 46), 30, 49), 31, 10), 25, 32, 1) in
  let c26_0 = p(p(p(p(s25, 0, 85), 1, 73), 2, 68), 3, 32) in
  let c26_1 = p(p(p(p(c26_0, 4, 49), 5, 48), 6, 48), 7, 10) in
  let c26_2 = p(p(p(p(c26_1, 8, 71), 9, 73), 10, 68), 11, 32) in
  let s26 = run_case(p(p(p(p(c26_2, 12, 49), 13, 48), 14, 48), 15, 10), 26, 16, 1) in
  let c27_0 = p(p(p(p(s26, 0, 85), 1, 78), 2, 75), 3, 78) in
  let c27_1 = p(p(p(p(c27_0, 4, 79), 5, 87), 6, 78), 7, 32) in
  let s27 = run_case(p(p(c27_1, 8, 49), 9, 10), 27, 10, 0) in
  let c28_0 = p(p(p(p(s27, 0, 67), 1, 65), 2, 67), 3, 72) in
  let c28_1 = p(p(p(p(c28_0, 4, 69), 5, 95), 6, 83), 7, 73) in
  let c28_2 = p(p(p(p(c28_1, 8, 90), 9, 69), 10, 32), 11, 49) in
  let s28 = run_case(p(c28_2, 12, 10), 28, 13, 0) in
  let c29_0 = p(p(p(p(s28, 0, 32), 1, 73), 2, 80), 3, 32) in
  let c29_1 = p(p(p(p(c29_0, 4, 49), 5, 50), 6, 55), 7, 46) in
  let c29_2 = p(p(p(p(c29_1, 8, 48), 9, 46), 10, 48), 11, 46) in
  run_case(p(p(c29_2, 12, 49), 13, 10), 29, 14, 0);

fn test_30_43(s:ints) -> ints =
  let s30 = run_case(p(p(p(p(s, 0, 73), 1, 80), 2, 32), 3, 10), 30, 4, 0) in
  let c31_0 = p(p(p(p(s30, 0, 73), 1, 80), 2, 32), 3, 35) in
  let c31_1 = p(p(p(p(c31_0, 4, 32), 5, 99), 6, 109), 7, 116) in
  let s31 = run_case(p(c31_1, 8, 10), 31, 9, 0) in
  let c32_0 = p(p(p(p(s31, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c32_1 = p(p(p(p(c32_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c32_2 = p(p(p(p(c32_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c32_3 = p(p(p(p(c32_2, 12, 32), 13, 35), 14, 32), 15, 105) in
  let c32_4 = p(p(p(p(c32_3, 16, 110), 17, 108), 18, 105), 19, 110) in
  let s32 = run_case(p(p(c32_4, 20, 101), 21, 10), 32, 22, 1) in
  let c33_0 = p(p(p(p(s32, 0, 70), 1, 76), 2, 65), 3, 71) in
  let c33_1 = p(p(p(p(c33_0, 4, 83), 5, 32), 6, 115), 7, 116) in
  let c33_2 = p(p(p(p(c33_1, 8, 114), 9, 105), 10, 99), 11, 116) in
  let c33_3 = p(p(p(p(c33_2, 12, 10), 13, 68), 14, 69), 15, 66) in
  let c33_4 = p(p(p(p(c33_3, 16, 85), 17, 71), 18, 32), 19, 48) in
  let s33 = run_case(p(c33_4, 20, 10), 33, 21, 1) in
  let c34_0 = p(p(p(p(s33, 0, 73), 1, 80), 2, 0), 3, 49) in
  let c34_1 = p(p(p(p(c34_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c34_2 = p(p(p(p(c34_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s34 = run_case(p(c34_2, 12, 10), 34, 13, 0) in
  let c35_0 = p(p(p(p(s34, 0, 73), 1, 80), 2, 1), 3, 49) in
  let c35_1 = p(p(p(p(c35_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c35_2 = p(p(p(p(c35_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s35 = run_case(p(c35_2, 12, 10), 35, 13, 0) in
  let c36_0 = p(p(p(p(s35, 0, 73), 1, 80), 2, 7), 3, 49) in
  let c36_1 = p(p(p(p(c36_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c36_2 = p(p(p(p(c36_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s36 = run_case(p(c36_2, 12, 10), 36, 13, 0) in
  let c37_0 = p(p(p(p(s36, 0, 73), 1, 80), 2, 27), 3, 49) in
  let c37_1 = p(p(p(p(c37_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c37_2 = p(p(p(p(c37_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s37 = run_case(p(c37_2, 12, 10), 37, 13, 0) in
  let c38_0 = p(p(p(p(s37, 0, 73), 1, 80), 2, 127), 3, 49) in
  let c38_1 = p(p(p(p(c38_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c38_2 = p(p(p(p(c38_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s38 = run_case(p(c38_2, 12, 10), 38, 13, 0) in
  let c39_0 = p(p(p(p(s38, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c39_1 = p(p(p(p(c39_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c39_2 = p(p(p(p(c39_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c39_3 = p(p(p(p(c39_2, 12, 13), 13, 82), 14, 79), 15, 79) in
  let c39_4 = p(p(p(p(c39_3, 16, 84), 17, 32), 18, 47), 19, 97) in
  let s39 = run_case(p(c39_4, 20, 10), 39, 21, 0) in
  let c40_0 = p(p(p(p(s39, 0, 13), 1, 73), 2, 80), 3, 32) in
  let c40_1 = p(p(p(p(c40_0, 4, 49), 5, 50), 6, 55), 7, 46) in
  let c40_2 = p(p(p(p(c40_1, 8, 48), 9, 46), 10, 48), 11, 46) in
  let s40 = run_case(p(p(c40_2, 12, 49), 13, 10), 40, 14, 0) in
  let c41_0 = p(p(p(p(s40, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c41_1 = p(p(p(p(c41_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c41_2 = p(p(p(p(c41_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s41 = run_case(p(c41_2, 12, 13), 41, 13, 0) in
  let c42_0 = p(p(p(p(s41, 0, 105), 1, 112), 2, 32), 3, 49) in
  let c42_1 = p(p(p(p(c42_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c42_2 = p(p(p(p(c42_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let s42 = run_case(p(c42_2, 12, 10), 42, 13, 0) in
  let c43_0 = p(p(p(p(s42, 0, 73), 1, 80), 2, 32), 3, 49) in
  let c43_1 = p(p(p(p(c43_0, 4, 50), 5, 55), 6, 46), 7, 48) in
  let c43_2 = p(p(p(p(c43_1, 8, 46), 9, 48), 10, 46), 11, 49) in
  let c43_3 = p(p(p(p(c43_2, 12, 10), 13, 82), 14, 79), 15, 79) in
  let c43_4 = p(p(p(p(c43_3, 16, 84), 17, 32), 18, 47), 19, 101) in
  let c43_5 = p(p(p(p(c43_4, 20, 116), 21, 99), 22, 47), 23, 100) in
  let c43_6 = p(p(p(p(c43_5, 24, 110), 25, 115), 26, 99), 27, 97) in
  let c43_7 = p(p(p(p(c43_6, 28, 99), 29, 104), 30, 101), 31, 10) in
  let c43_8 = p(p(p(p(c43_7, 32, 67), 33, 65), 34, 67), 35, 72) in
  let c43_9 = p(p(p(p(c43_8, 36, 69), 37, 83), 38, 73), 39, 90) in
  let c43_10 = p(p(p(p(c43_9, 40, 69), 41, 32), 42, 49), 43, 48) in
  let c43_11 = p(p(p(p(c43_10, 44, 52), 45, 56), 46, 53), 47, 55) in
  let c43_12 = p(p(p(p(c43_11, 48, 54), 49, 10), 50, 70), 51, 76) in
  let c43_13 = p(p(p(p(c43_12, 52, 65), 53, 71), 54, 83), 55, 32) in
  run_case(p(p(p(c43_13, 56, 111), 57, 107), 58, 10), 43, 59, 1);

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
  wr(s10, 7943, 1145717297);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_29(s1) in
  let s3 = test_30_43(s2) in
  finalize(s3);
