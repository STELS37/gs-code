fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_name(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45) ? 1 : 0;
fn is_ctl(c:int) -> int = ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;
fn has_bit(mask:int, b:int) -> int = ((mask / b) % 2) == 1 ? 1 : 0;

fn tag_id(len:int, h:int) -> int =
  (len == 3 && h == 98492) ? 0 :
  (len == 13 && h == 322139382) ? 1 :
  (len == 10 && h == 175098051) ? 2 :
  (len == 5 && h == 104993457) ? 3 :
  (len == 9 && h == 164412965) ? 4 :
  (len == 11 && h == 3909174) ? 5 :
  (len == 6 && h == 181260274) ? 6 : -1;

fn cib_attr_bit(len:int, h:int) -> int =
  (len == 13 && h == 196802333) ? 1 :
  (len == 15 && h == 115408568) ? 2 :
  (len == 5 && h == 96722057) ? 4 :
  (len == 11 && h == 379866009) ? 8 :
  (len == 11 && h == 529485073) ? 16 :
  (len == 11 && h == 336547812) ? 32 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 13) in
  wr(s1, 8001, code);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8006, 0) in
  wr(s1, 8007, 0);

fn tok_add(s:ints, c:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let s1 = wr(s, 8006, len + 1) in
  wr(s1, 8007, h_step(h, c));

fn push_open_tag(s:ints, tid:int, next_st:int) -> ints =
  let d = rd(s, 8002) in
  d >= 8 ? fail(s, 4) :
  let saw_open = rd(s, 8003) in
  let saw_close = rd(s, 8004) in
  (d == 0 && tid != 0) ? fail(s, 6) :
  (d == 0 && (saw_open == 1 || saw_close == 1)) ? fail(s, 5) :
  (d > 0 && tid <= 0) ? fail(s, 6) :
  let s1 = wr(s, 8040 + d, tid) in
  let s2 = wr(s1, 8002, d + 1) in
  let s3 = (d == 0 && tid == 0) ? wr(s2, 8003, 1) : s2 in
  let s4 = wr(s3, 8009, tid == 0 ? 1 : 0) in
  let s5 = wr(s4, 8010, tid) in
  let s6 = wr(s5, 8000, next_st) in
  reset_tok(s6);

fn finish_open_tag_name(s:ints, next_st:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let tid = tag_id(len, h) in
  tid < 0 ? fail(s, 6) :
  push_open_tag(s, tid, next_st);

fn finish_self_close(s:ints) -> ints =
  let d = rd(s, 8002) in
  d <= 0 ? fail(s, 4) :
  let nd = d - 1 in
  let tid = rd(s, 8040 + nd) in
  let s1 = wr(s, 8002, nd) in
  let s2 = (nd == 0 && tid == 0) ? wr(s1, 8004, 1) : s1 in
  let s3 = wr(s2, 8009, 0) in
  wr(s3, 8000, 0);

fn finish_close_tag_name(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let tid = tag_id(len, h) in
  let d = rd(s, 8002) in
  (tid < 0 || d <= 0) ? fail(s, 4) :
  let nd = d - 1 in
  let top = rd(s, 8040 + nd) in
  top != tid ? fail(s, 4) :
  let s1 = wr(s, 8002, nd) in
  let s2 = (nd == 0 && tid == 0) ? wr(s1, 8004, 1) : s1 in
  let s3 = wr(s2, 8000, 0) in
  reset_tok(s3);

fn finish_attr_name(s:ints, next_st:int) -> ints =
  let in_cib = rd(s, 8009) in
  in_cib == 0 ? wr(reset_tok(s), 8000, next_st) :
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let ab = cib_attr_bit(len, h) in
  ab == 0 ? fail(s, 6) :
  let mask = rd(s, 8005) in
  has_bit(mask, ab) == 1 ? fail(s, 5) :
  let s1 = wr(s, 8005, mask + ab) in
  let s2 = wr(s1, 8000, next_st) in
  reset_tok(s2);

fn step_st0(s:ints, c:int) -> ints =
  c == 60 ? wr(s, 8000, 1) :
  c == 62 ? fail(s, 3) :
  is_ws(c) == 1 ? s :
  rd(s, 8002) == 0 ? fail(s, 3) :
  s;

fn step_st1(s:ints, c:int) -> ints =
  c == 47 ? wr(reset_tok(s), 8000, 4) :
  c == 33 ? wr(s, 8000, 10) :
  is_alpha(c) == 1 ? tok_add(wr(reset_tok(s), 8000, 2), c) :
  fail(s, 3);

fn step_st2(s:ints, c:int) -> ints =
  is_name(c) == 1 ? tok_add(s, c) :
  is_ws(c) == 1 ? finish_open_tag_name(s, 3) :
  c == 62 ? finish_open_tag_name(s, 0) :
  c == 47 ? finish_open_tag_name(s, 9) :
  fail(s, 3);

fn step_st3(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 62 ? wr(wr(s, 8009, 0), 8000, 0) :
  c == 47 ? wr(s, 8000, 9) :
  is_alpha(c) == 1 ? tok_add(wr(reset_tok(s), 8000, 5), c) :
  fail(s, 3);

fn step_st4(s:ints, c:int) -> ints =
  is_name(c) == 1 ? tok_add(s, c) :
  c == 62 ? finish_close_tag_name(s) :
  fail(s, 3);

fn step_st5(s:ints, c:int) -> ints =
  is_name(c) == 1 ? tok_add(s, c) :
  c == 61 ? finish_attr_name(s, 7) :
  is_ws(c) == 1 ? finish_attr_name(s, 6) :
  fail(s, 3);

fn step_st6(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 61 ? wr(s, 8000, 7) :
  fail(s, 3);

fn step_st7(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 34 ? wr(s, 8000, 8) :
  fail(s, 3);

fn step_st8(s:ints, c:int) -> ints =
  c == 34 ? wr(s, 8000, 3) :
  c == 60 ? fail(s, 3) :
  s;

fn step_st9(s:ints, c:int) -> ints =
  c == 62 ? finish_self_close(s) : fail(s, 3);

fn step_st10(s:ints, c:int) -> ints =
  c == 45 ? wr(s, 8000, 11) : fail(s, 3);

fn step_st11(s:ints, c:int) -> ints =
  c == 45 ? wr(wr(s, 8012, 0), 8000, 12) : fail(s, 3);

fn step_st12(s:ints, c:int) -> ints =
  let d = rd(s, 8012) in
  c == 45 ? wr(s, 8012, d >= 2 ? 2 : d + 1) :
  (c == 62 && d >= 2) ? wr(wr(s, 8012, 0), 8000, 0) :
  wr(s, 8012, 0);

fn step_char(s:ints, i:int, n:int) -> ints =
  let st = rd(s, 8000) in
  st == 13 ? s :
  let c = rd(s, i) in
  is_ctl(c) == 1 ? fail(s, 1) :
  let pcr = rd(s, 8008) in
  (pcr == 1 && c != 10) ? fail(s, 2) :
  c == 13 ? wr(s, 8008, 1) :
  let s1 = pcr == 1 ? wr(s, 8008, 0) : s in
  st == 0 ? step_st0(s1, c) :
  st == 1 ? step_st1(s1, c) :
  st == 2 ? step_st2(s1, c) :
  st == 3 ? step_st3(s1, c) :
  st == 4 ? step_st4(s1, c) :
  st == 5 ? step_st5(s1, c) :
  st == 6 ? step_st6(s1, c) :
  st == 7 ? step_st7(s1, c) :
  st == 8 ? step_st8(s1, c) :
  st == 9 ? step_st9(s1, c) :
  st == 10 ? step_st10(s1, c) :
  st == 11 ? step_st11(s1, c) :
  step_st12(s1, c);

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
  let s10 = wr(s9, 8009, 0) in
  let s11 = wr(s10, 8010, -1) in
  let s12 = wr(s11, 8012, 0) in
  s12;

fn eval_eof(s:ints) -> int =
  let st = rd(s, 8000) in
  let pcr = rd(s, 8008) in
  let d = rd(s, 8002) in
  let so = rd(s, 8003) in
  let sc = rd(s, 8004) in
  (st != 0 || pcr == 1 || d != 0 || so != 1 || sc != 1) ? 0 : 1;

fn scan_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s : step_char(s, i, n);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = init_parse(s) in
  let s2 = iterate(scan_step, 128, s1, n) in
  let got = eval_eof(s2) in
  let pass = got == exp ? 1 : 0 in
  wr(s2, 7944 + idx, pass);

fn p(s:ints, o:int, c:int) -> ints = wr(s, o, c);

fn p_cib_open(s:ints, o:int) -> ints =
  p(p(p(p(p(s, o, 60), o+1, 99), o+2, 105), o+3, 98), o+4, 62);

fn p_cib_close(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 60), o+1, 47), o+2, 99), o+3, 105), o+4, 98), o+5, 62);

fn p_cib_sc(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 60), o+1, 99), o+2, 105), o+3, 98), o+4, 47), o+5, 62);

fn p_cib_hd(s:ints, o:int) -> ints =
  p(p(p(p(p(s, o, 60), o+1, 99), o+2, 105), o+3, 98), o+4, 32);

fn p_epoch_1(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 101), o+1, 112), o+2, 111), o+3, 99), o+4, 104) in
  p(p(p(p(a, o+5, 61), o+6, 34), o+7, 49), o+8, 34);

fn p_adm_ep(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 97), o+1, 100), o+2, 109), o+3, 105), o+4, 110), o+5, 95) in
  p(p(p(p(p(a, o+6, 101), o+7, 112), o+8, 111), o+9, 99), o+10, 104);

fn p_num_upd(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 110), o+1, 117), o+2, 109), o+3, 95) in
  p(p(p(p(p(p(p(a, o+4, 117), o+5, 112), o+6, 100), o+7, 97), o+8, 116), o+9, 101), o+10, 115);

fn p_hq(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 104), o+1, 97), o+2, 118), o+3, 101), o+4, 45) in
  p(p(p(p(p(p(a, o+5, 113), o+6, 117), o+7, 111), o+8, 114), o+9, 117), o+10, 109);

fn p_vw(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 118), o+1, 97), o+2, 108), o+3, 105), o+4, 100), o+5, 97) in
  let b = p(p(p(a, o+6, 116), o+7, 101), o+8, 45) in
  p(p(p(p(b, o+9, 119), o+10, 105), o+11, 116), o+12, 104);

fn p_cfs(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 99), o+1, 114), o+2, 109), o+3, 95) in
  let b = p(p(p(p(p(p(p(a, o+4, 102), o+5, 101), o+6, 97), o+7, 116), o+8, 117), o+9, 114), o+10, 101) in
  p(p(p(p(b, o+11, 95), o+12, 115), o+13, 101), o+14, 116);

fn p_eq_q1(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 61), o+1, 34), o+2, 49), o+3, 34);

fn p_nodes_sc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 60), o+1, 110), o+2, 111), o+3, 100), o+4, 101), o+5, 115) in
  p(p(a, o+6, 47), o+7, 62);

fn p_res_sc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 60), o+1, 114), o+2, 101), o+3, 115), o+4, 111) in
  let b = p(p(p(p(p(a, o+5, 117), o+6, 114), o+7, 99), o+8, 101), o+9, 115) in
  p(p(b, o+10, 47), o+11, 62);

fn p_con_sc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 60), o+1, 99), o+2, 111), o+3, 110), o+4, 115), o+5, 116) in
  let b = p(p(p(p(p(p(a, o+6, 114), o+7, 97), o+8, 105), o+9, 110), o+10, 116), o+11, 115) in
  p(p(b, o+12, 47), o+13, 62);

fn p_cfg_sc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 60), o+1, 99), o+2, 111), o+3, 110), o+4, 102), o+5, 105) in
  let b = p(p(p(p(p(p(a, o+6, 103), o+7, 117), o+8, 114), o+9, 97), o+10, 116), o+11, 105) in
  p(p(p(p(b, o+12, 111), o+13, 110), o+14, 47), o+15, 62);

fn p_crm_sc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(s, o, 60), o+1, 99), o+2, 114), o+3, 109), o+4, 95) in
  let b = p(p(p(p(p(p(a, o+5, 99), o+6, 111), o+7, 110), o+8, 102), o+9, 105), o+10, 103) in
  p(p(b, o+11, 47), o+12, 62);

fn p_stat_sc(s:ints, o:int) -> ints =
  let a = p(p(p(p(p(p(s, o, 60), o+1, 115), o+2, 116), o+3, 97), o+4, 116), o+5, 117) in
  p(p(p(a, o+6, 115), o+7, 47), o+8, 62);

fn p_cmt(s:ints, o:int) -> ints =
  let a = p(p(p(p(s, o, 60), o+1, 33), o+2, 45), o+3, 45) in
  p(p(p(p(a, o+4, 120), o+5, 45), o+6, 45), o+7, 62);

fn test_0_11(s:ints) -> ints =
  let s0 = run_case(p_cib_close(p_cib_open(s, 0), 5), 0, 11, 1) in
  let s1 = run_case(p_cib_sc(s0, 0), 1, 6, 1) in
  let s2 = run_case(p_cib_close(p_nodes_sc(p_cib_open(s1, 0), 5), 13), 2, 19, 1) in
  let s3 = run_case(p_cib_close(p_res_sc(p_cib_open(s2, 0), 5), 17), 3, 23, 1) in
  let s4 = run_case(p_cib_close(p_con_sc(p_cib_open(s3, 0), 5), 19), 4, 25, 1) in
  let s5 = run_case(p_cib_close(p_cfg_sc(p_cib_open(s4, 0), 5), 21), 5, 27, 1) in
  let s6 = run_case(p_cib_close(p_crm_sc(p_cib_open(s5, 0), 5), 18), 6, 24, 1) in
  let s7 = run_case(p_cib_close(p_stat_sc(p_cib_open(s6, 0), 5), 14), 7, 20, 1) in
  let s8a = p(p_epoch_1(p_cib_hd(s7, 0), 5), 14, 62) in
  let s8 = run_case(p_cib_close(s8a, 15), 8, 21, 1) in
  let s9a = p(p_eq_q1(p_adm_ep(p_cib_hd(s8, 0), 5), 16), 20, 62) in
  let s9 = run_case(p_cib_close(s9a, 21), 9, 27, 1) in
  let s10a = p(p_eq_q1(p_num_upd(p_cib_hd(s9, 0), 5), 16), 20, 62) in
  let s10 = run_case(p_cib_close(s10a, 21), 10, 27, 1) in
  let s11a = p(p_eq_q1(p_hq(p_cib_hd(s10, 0), 5), 16), 20, 62) in
  run_case(p_cib_close(s11a, 21), 11, 27, 1);

fn test_12_23(s:ints) -> ints =
  let s12a = p(p_eq_q1(p_vw(p_cib_hd(s, 0), 5), 18), 22, 62) in
  let s12 = run_case(p_cib_close(s12a, 23), 12, 29, 1) in
  let s13a = p(p_eq_q1(p_cfs(p_cib_hd(s12, 0), 5), 20), 24, 62) in
  let s13 = run_case(p_cib_close(s13a, 25), 13, 31, 1) in
  let s14a = p(p_epoch_1(p_cib_hd(s13, 0), 5), 14, 47) in
  let s14 = run_case(p(s14a, 15, 62), 14, 16, 1) in
  let s15a = p_cib_close(p_cib_open(p_cmt(s14, 0), 8), 13) in
  let s15 = run_case(s15a, 15, 19, 1) in
  let s16a = p_cib_close(p_cmt(p_cib_open(s15, 0), 5), 13) in
  let s16 = run_case(s16a, 16, 19, 1) in
  let s17a = p_cmt(p_cib_close(p_cib_open(s16, 0), 5), 11) in
  let s17 = run_case(s17a, 17, 19, 1) in
  let s18a = p(p_cib_open(s17, 0), 5, 10) in
  let s18 = run_case(p_cib_close(s18a, 6), 18, 12, 1) in
  let s19a = p(p(p_cib_open(s18, 0), 5, 13), 6, 10) in
  let s19 = run_case(p_cib_close(s19a, 7), 19, 13, 1) in
  let s20a = p(p_cib_open(s19, 0), 5, 9) in
  let s20 = run_case(p_cib_close(s20a, 6), 20, 12, 1) in
  let s21a = p(p(p_cib_open(s20, 0), 5, 32), 6, 120) in
  let s21 = run_case(p_cib_close(s21a, 7), 21, 13, 1) in
  let s22a = p_res_sc(p_nodes_sc(p_cib_open(s21, 0), 5), 13) in
  let s22 = run_case(p_cib_close(s22a, 25), 22, 31, 1) in
  let s23a = p_cib_close(p(p_cib_open(p(p(s22, 0, 32), 1, 10), 2), 7, 10), 8) in
  run_case(p(s23a, 14, 10), 23, 15, 1);

fn test_24_33(s:ints) -> ints =
  let s24a = p(p_epoch_1(p_cib_hd(s, 0), 5), 14, 32) in
  let s24b = p(p_eq_q1(p_hq(s24a, 15), 26), 30, 62) in
  let s24 = run_case(p_cib_close(s24b, 31), 24, 37, 1) in
  let s25a = p(p(p(p_cib_hd(s24, 0), 5, 10), 6, 101), 7, 112) in
  let s25b = p(p(p(p(s25a, 8, 111), 9, 99), 10, 104), 11, 61) in
  let s25c = p(p(p(p(s25b, 12, 34), 13, 50), 14, 34), 15, 62) in
  let s25 = run_case(p_cib_close(s25c, 16), 25, 22, 1) in
  let s26a = p(p(p(p(p_cib_open(s25, 0), 5, 60), 6, 110), 7, 111), 8, 100) in
  let s26b = p(p(p(s26a, 9, 101), 10, 115), 11, 62) in
  let s26c = p(p(p(p(p(s26b, 12, 60), 13, 47), 14, 110), 15, 111), 16, 100) in
  let s26d = p(p(p(s26c, 17, 101), 18, 115), 19, 62) in
  let s26 = run_case(p_cib_close(s26d, 20), 26, 26, 1) in
  let s27 = run_case(s26, 27, 0, 0) in
  let s28 = run_case(p_cmt(s27, 0), 28, 8, 0) in
  let s29 = run_case(p_cib_open(s28, 0), 29, 5, 0) in
  let s30 = run_case(p_cib_close(s29, 0), 30, 6, 0) in
  let s31 = run_case(p_nodes_sc(s30, 0), 31, 8, 0) in
  let s32 = run_case(p_cib_close(p_cib_close(p_cib_open(s31, 0), 5), 11), 32, 17, 0) in
  let s33 = run_case(p_cib_sc(p_cib_sc(s32, 0), 6), 33, 12, 0) in
  s33;

fn test_34_43(s:ints) -> ints =
  let s34a = p(p(p_cib_open(s, 0), 5, 60), 6, 110) in
  let s34b = p(p(p(p(p(s34a, 7, 111), 8, 100), 9, 101), 10, 115), 11, 62) in
  let s34c = p(p(p(p(s34b, 12, 60), 13, 47), 14, 115), 15, 62) in
  let s34 = run_case(p_cib_close(s34c, 16), 34, 22, 0) in
  let s35a = p(p_epoch_1(p_cib_hd(s34, 0), 5), 14, 32) in
  let s35b = p(p_epoch_1(s35a, 15), 24, 62) in
  let s35 = run_case(p_cib_close(s35b, 25), 35, 31, 0) in
  let s36a = p(p(p(p(p_cib_hd(s35, 0), 5, 102), 6, 111), 7, 111), 8, 61) in
  let s36b = p(p(p(p(s36a, 9, 34), 10, 49), 11, 34), 12, 62) in
  let s36 = run_case(p_cib_close(s36b, 13), 36, 19, 0) in
  let s37a = p(p(p_cib_open(s36, 0), 5, 60), 6, 102) in
  let s37b = p(p(p(p(s37a, 7, 111), 8, 111), 9, 47), 10, 62) in
  let s37 = run_case(p_cib_close(s37b, 11), 37, 17, 0) in
  let s38 = run_case(p_cib_close(p(p_cib_open(s37, 0), 5, 1), 6), 38, 12, 0) in
  let s39 = run_case(p_cib_close(p(p_cib_open(s38, 0), 5, 127), 6), 39, 12, 0) in
  let s40 = run_case(p_cib_close(p(p_cib_open(s39, 0), 5, 13), 6), 40, 12, 0) in
  let s41a = p(p(p(p(p_cib_open(s40, 0), 5, 60), 6, 33), 7, 45), 8, 45) in
  let s41 = run_case(p(s41a, 9, 120), 41, 10, 0) in
  let s42 = run_case(p(p_cib_open(s41, 0), 5, 62), 42, 6, 0) in
  let s43a = p(p(p_cib_hd(s42, 0), 5, 101), 6, 61) in
  run_case(p(p(s43a, 7, 34), 8, 49), 43, 9, 0);

fn count_pass_step(s:ints, i:int, p:int) -> ints =
  let ok = rd(s, 7944 + i) in
  let cnt = rd(s, 8020) in
  let lf = rd(s, 8021) in
  let s1 = ok == 1 ? wr(s, 8020, cnt + 1) : s in
  (ok == 0 && lf == -1) ? wr(s1, 8021, i) : s1;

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
  wr(s10, 7943, 1346585137);

fn main(s:ints) -> ints =
  let s1 = test_0_11(s) in
  let s2 = test_12_23(s1) in
  let s3 = test_24_33(s2) in
  let s4 = test_34_43(s3) in
  finalize(s4);
