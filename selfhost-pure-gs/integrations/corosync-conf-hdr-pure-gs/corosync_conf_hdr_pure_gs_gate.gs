fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ident(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45) ? 1 : 0;
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn is_ctl(c:int) -> int = ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;
fn has_bit(mask:int, b:int) -> int = ((mask / b) % 2) == 1 ? 1 : 0;

fn singleton_bit(id:int) -> int =
  id == 0 ? 1 :
  id == 1 ? 2 :
  id == 2 ? 4 :
  id == 3 ? 8 :
  id == 4 ? 16 : 0;

fn top_block_id(len:int, h:int) -> int =
  (len == 5 && h == 110549953) ? 0 :
  (len == 8 && h == 50040224) ? 1 :
  (len == 6 && h == 125340639) ? 2 :
  (len == 7 && h == 342281055) ? 3 :
  (len == 9 && h == 164412965) ? 4 :
  (len == 9 && h == 502623545) ? 5 :
  (len == 4 && h == 3386882) ? 6 : -1;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 8) in
  wr(s1, 8001, code);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8006, 0) in
  wr(s1, 8007, 0);

fn tok_add(s:ints, c:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let s1 = wr(s, 8006, len + 1) in
  wr(s1, 8007, h_step(h, c));

fn open_top_block(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let id = top_block_id(len, h) in
  id < 0 ? fail(s, 4) :
  let seen = rd(s, 8003) in
  let sb = singleton_bit(id) in
  (sb > 0 && has_bit(seen, sb) == 1) ? fail(s, 5) :
  let cnt = rd(s, 8004) in
  let s1 = wr(s, 8003, seen + sb) in
  let s2 = wr(s1, 8004, cnt + 1) in
  let s3 = wr(s2, 8002, 1) in
  let s4 = wr(s3, 8000, 0) in
  reset_tok(s4);

fn check_top_block_name(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let id = top_block_id(len, h) in
  id < 0 ? fail(s, 4) :
  wr(s, 8000, 3);

fn step_bol(s:ints, c:int) -> ints =
  is_sp(c) == 1 ? s :
  is_eol(c) == 1 ? s :
  c == 35 ? wr(s, 8000, 1) :
  c == 125 ? (
    let d = rd(s, 8002) in
    d <= 0 ? fail(s, 6) : wr(s, 8002, d - 1)
  ) :
  c == 123 ? fail(s, 7) :
  let d = rd(s, 8002) in
  d == 0 ? (
    is_ident(c) == 1 ? (
      let s1 = wr(s, 8000, 2) in
      let s2 = reset_tok(s1) in
      tok_add(s2, c)
    ) : fail(s, 8)
  ) :
  is_ident(c) == 1 ? (
    let s1 = wr(s, 8000, 4) in
    let s2 = reset_tok(s1) in
    tok_add(s2, c)
  ) : fail(s, 9);

fn step_cmt(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? wr(s, 8000, 0) : s;

fn step_top_name(s:ints, c:int) -> ints =
  c == 123 ? open_top_block(s) :
  is_sp(c) == 1 ? check_top_block_name(s) :
  is_eol(c) == 1 ? fail(s, 10) :
  is_ident(c) == 1 ? tok_add(s, c) :
  fail(s, 8);

fn step_top_wait_brace(s:ints, c:int) -> ints =
  is_sp(c) == 1 ? s :
  c == 123 ? open_top_block(s) :
  fail(s, 10);

fn step_in_ident(s:ints, c:int) -> ints =
  c == 58 ? wr(s, 8000, 5) :
  c == 123 ? (
    let d = rd(s, 8002) in
    d >= 8 ? fail(s, 11) :
    let s1 = wr(s, 8002, d + 1) in
    wr(s1, 8000, 0)
  ) :
  is_sp(c) == 1 ? wr(s, 8000, 6) :
  is_eol(c) == 1 ? fail(s, 12) :
  is_ident(c) == 1 ? tok_add(s, c) :
  fail(s, 9);

fn step_in_wait_brace(s:ints, c:int) -> ints =
  is_sp(c) == 1 ? s :
  c == 123 ? (
    let d = rd(s, 8002) in
    d >= 8 ? fail(s, 11) :
    let s1 = wr(s, 8002, d + 1) in
    wr(s1, 8000, 0)
  ) :
  c == 58 ? wr(s, 8000, 5) :
  fail(s, 12);

fn step_val(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? wr(s, 8000, 0) :
  is_print(c) == 1 ? s :
  c == 9 ? s :
  fail(s, 1);

fn feed_ch(s:ints, c:int) -> ints =
  let m = rd(s, 8000) in
  m == 8 ? s :
  is_ctl(c) == 1 ? fail(s, 1) :
  m == 0 ? step_bol(s, c) :
  m == 1 ? step_cmt(s, c) :
  m == 2 ? step_top_name(s, c) :
  m == 3 ? step_top_wait_brace(s, c) :
  m == 4 ? step_in_ident(s, c) :
  m == 5 ? step_val(s, c) :
  m == 6 ? step_in_wait_brace(s, c) : s;

fn feed_step(s:ints, i:int, p:int) -> ints =
  let n = rd(s, 8019) in
  i < n ? feed_ch(s, rd(s, i)) : s;

fn init_st(s:ints, n:int) -> ints =
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8006, 0) in
  let s7 = wr(s6, 8007, 0) in
  wr(s7, 8019, n);

fn check_doc(s:ints) -> int =
  let m = rd(s, 8000) in
  let d = rd(s, 8002) in
  let cnt = rd(s, 8004) in
  (m != 8 && m != 2 && m != 3 && m != 4 && m != 6 && d == 0 && cnt > 0) ? 1 : 0;

fn run_doc(s:ints, n:int) -> ints =
  let s1 = init_st(s, n) in
  iterate(feed_step, 96, s1, n);

fn p(s:ints, i:int, c:int) -> ints = wr(s, i, c);

fn p_ob_cb(s:ints, i:int) -> ints =
  p(p(p(p(s, i, 32), i+1, 123), i+2, 10), i+3, 125);

fn p_totem(s:ints, i:int) -> ints =
  p(p(p(p(p(s, i, 116), i+1, 111), i+2, 116), i+3, 101), i+4, 109);

fn p_node(s:ints, i:int) -> ints =
  p(p(p(p(s, i, 110), i+1, 111), i+2, 100), i+3, 101);

fn p_quorum(s:ints, i:int) -> ints =
  p(p(p(p(p(p(s, i, 113), i+1, 117), i+2, 111), i+3, 114), i+4, 117), i+5, 109);

fn p_logging(s:ints, i:int) -> ints =
  let s1 = p(s, i, 108) in let s2 = p(s1, i+1, 111) in let s3 = p(s2, i+2, 103) in
  let s4 = p(s3, i+3, 103) in let s5 = p(s4, i+4, 105) in let s6 = p(s5, i+5, 110) in
  p(s6, i+6, 103);

fn p_nodelist(s:ints, i:int) -> ints =
  let s1 = p(s, i, 110) in let s2 = p(s1, i+1, 111) in let s3 = p(s2, i+2, 100) in
  let s4 = p(s3, i+3, 101) in let s5 = p(s4, i+4, 108) in let s6 = p(s5, i+5, 105) in
  p(p(s6, i+6, 115), i+7, 116);

fn p_resources(s:ints, i:int) -> ints =
  let s1 = p(s, i, 114) in let s2 = p(s1, i+1, 101) in let s3 = p(s2, i+2, 115) in
  let s4 = p(s3, i+3, 111) in let s5 = p(s4, i+4, 117) in let s6 = p(s5, i+5, 114) in
  p(p(p(s6, i+6, 99), i+7, 101), i+8, 115);

fn p_interface(s:ints, i:int) -> ints =
  let s1 = p(s, i, 105) in let s2 = p(s1, i+1, 110) in let s3 = p(s2, i+2, 116) in
  let s4 = p(s3, i+3, 101) in let s5 = p(s4, i+4, 114) in let s6 = p(s5, i+5, 102) in
  p(p(p(s6, i+6, 97), i+7, 99), i+8, 101);

fn p_foo(s:ints, i:int) -> ints =
  p(p(p(s, i, 102), i+1, 111), i+2, 111);

fn p_cmt(s:ints, i:int) -> ints =
  p(p(p(p(p(s, i, 35), i+1, 32), i+2, 111), i+3, 107), i+4, 10);

fn p_totem_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_totem(s, i), i+5), i+9, 10);

fn p_node_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_node(s, i), i+4), i+8, 10);

fn p_quorum_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_quorum(s, i), i+6), i+10, 10);

fn p_logging_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_logging(s, i), i+7), i+11, 10);

fn p_nodelist_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_nodelist(s, i), i+8), i+12, 10);

fn p_resources_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_resources(s, i), i+9), i+13, 10);

fn p_interface_blk(s:ints, i:int) -> ints =
  p(p_ob_cb(p_interface(s, i), i+9), i+13, 10);

fn p_kv_line(s:ints, i:int) -> ints =
  let s1 = p(s, i, 32) in let s2 = p(s1, i+1, 32) in
  let s3 = p(s2, i+2, 118) in let s4 = p(s3, i+3, 58) in
  let s5 = p(s4, i+4, 32) in let s6 = p(s5, i+5, 50) in
  p(s6, i+6, 10);

fn rec(s:ints, idx:int, ok:int) -> ints =
  wr(s, 7944 + idx, ok);

fn rec_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = run_doc(s, n) in
  let got = check_doc(s1) in
  rec(s1, idx, got == exp ? 1 : 0);

fn test_0_15(s:ints) -> ints =
  let s1 = rec_case(p_totem_blk(s, 0), 0, 10, 1) in
  let s2 = rec_case(p_nodelist_blk(s1, 0), 1, 13, 1) in
  let s3 = rec_case(p_quorum_blk(s2, 0), 2, 11, 1) in
  let s4 = rec_case(p_logging_blk(s3, 0), 3, 12, 1) in
  let s5 = rec_case(p_resources_blk(s4, 0), 4, 14, 1) in
  let s6 = rec_case(p_interface_blk(s5, 0), 5, 14, 1) in
  let s7 = rec_case(p_node_blk(s6, 0), 6, 9, 1) in
  let s8 = rec_case(p_node_blk(p_node_blk(s7, 0), 9), 7, 18, 1) in
  let s9 = rec_case(p_interface_blk(p_interface_blk(s8, 0), 14), 8, 28, 1) in
  let s10 = p(p(p(p_totem(s9, 0), 5, 123), 6, 10), 7, 125) in
  let s11 = rec_case(s10, 9, 8, 1) in
  let s12 = p(p(p(p(p_totem(s11, 0), 5, 32), 6, 123), 7, 13), 8, 10) in
  let s13 = rec_case(p(p(s12, 9, 125), 10, 13), 10, 11, 1) in
  let s14 = rec_case(p(p(p_totem(s13, 0), 5, 123), 6, 125), 11, 7, 1) in
  let s15 = rec_case(p_totem_blk(p_cmt(s14, 0), 5), 12, 15, 1) in
  let s16 = rec_case(p_totem_blk(p(s15, 0, 10), 1), 13, 11, 1) in
  let s17 = p(p(p_totem(s16, 0), 5, 32), 6, 123) in
  let s18 = p_kv_line(p(s17, 7, 10), 8) in
  let s19 = rec_case(p(p(s18, 15, 125), 16, 10), 14, 17, 1) in
  let s20 = p_quorum_blk(p_totem_blk(s19, 0), 10) in
  rec_case(s20, 15, 21, 1);

fn test_16_31(s:ints) -> ints =
  let s1 = rec_case(p_totem_blk(p_totem_blk(s, 0), 10), 16, 20, 0) in
  let s2 = rec_case(p_nodelist_blk(p_nodelist_blk(s1, 0), 13), 17, 26, 0) in
  let s3 = rec_case(p_quorum_blk(p_quorum_blk(s2, 0), 11), 18, 22, 0) in
  let s4 = rec_case(p_logging_blk(p_logging_blk(s3, 0), 12), 19, 24, 0) in
  let s5 = rec_case(p_resources_blk(p_resources_blk(s4, 0), 14), 20, 28, 0) in
  let s6 = rec_case(p(p_ob_cb(p_foo(s5, 0), 3), 7, 10), 21, 8, 0) in
  let s7 = rec_case(s6, 22, 0, 0) in
  let s8 = rec_case(p_cmt(s7, 0), 23, 5, 0) in
  let s9 = rec_case(p(p(s8, 0, 10), 1, 10), 24, 2, 0) in
  let s10 = rec_case(p(p(s9, 0, 123), 1, 125), 25, 2, 0) in
  let s11 = rec_case(p(s10, 0, 125), 26, 1, 0) in
  let s12 = rec_case(p(p_totem_blk(s11, 0), 10, 125), 27, 11, 0) in
  let s13 = rec_case(p(p_totem(s12, 0), 5, 123), 28, 6, 0) in
  let s14 = rec_case(p(p_totem(s13, 0), 5, 10), 29, 6, 0) in
  let s15 = rec_case(p_totem(s14, 0), 30, 5, 0) in
  let s16 = rec_case(p(p(p_totem(s15, 0), 5, 32), 6, 120), 31, 7, 0) in
  s16;

fn p_nested_totem(s:ints, depth_extra:int) -> ints =
  let s1 = p(p(p_totem(s, 0), 5, 123), 6, 10) in
  p_kv_line(s1, 7);

fn test_32_43(s:ints) -> ints =
  let s1 = p(p(p_totem(s, 0), 5, 123), 6, 10) in
  let s2 = p(p(p_node(s1, 7), 11, 123), 12, 10) in
  let s3 = p(p(p(s2, 13, 125), 14, 10), 15, 125) in
  let s4 = rec_case(p(s3, 16, 10), 32, 17, 1) in
  let s5 = p(p(p_totem(s4, 0), 5, 123), 6, 10) in
  let s6 = p(p(p_node(s5, 7), 11, 123), 12, 10) in
  let s7 = rec_case(p(s6, 13, 125), 33, 14, 0) in
  let s8 = p(p_totem(s7, 0), 5, 123) in
  let s9 = rec_case(p(p(p(p_kv_line(p(s8, 6, 10), 7), 11, 0), 14, 125), 15, 10), 34, 16, 0) in
  let s10 = p(p_totem(s9, 0), 5, 123) in
  let s11 = rec_case(p(p(p(p_kv_line(p(s10, 6, 10), 7), 11, 27), 14, 125), 15, 10), 35, 16, 0) in
  let s12 = p(p_totem(s11, 0), 5, 123) in
  let s13 = rec_case(p(p(p(p_kv_line(p(s12, 6, 10), 7), 11, 127), 14, 125), 15, 10), 36, 16, 0) in
  let s14 = p(p(p_totem(s13, 0), 5, 123), 6, 10) in
  let s15 = p(p(p(s14, 7, 32), 8, 97), 9, 10) in
  let s16 = rec_case(p(s15, 10, 125), 37, 11, 0) in
  let s17 = p(p(p_totem(s16, 0), 5, 123), 6, 10) in
  let s18 = p_cmt(s17, 7) in
  let s19 = rec_case(p(s18, 12, 125), 38, 13, 1) in
  let s20 = p_totem_blk(s19, 0) in
  let s21 = p_nodelist_blk(s20, 10) in
  let s22 = p_quorum_blk(s21, 23) in
  let s23 = p_logging_blk(s22, 34) in
  let s24 = p_resources_blk(s23, 46) in
  let s25 = p_interface_blk(s24, 60) in
  let s26 = p_node_blk(s25, 74) in
  let s27 = rec_case(s26, 39, 83, 1) in
  let s28 = p(p(p_totem(s27, 0), 5, 123), 6, 10) in
  let s29 = p(p(p(p(s28, 7, 118), 8, 32), 9, 58), 10, 50) in
  let s30 = rec_case(p(p(s29, 11, 10), 12, 125), 40, 13, 1) in
  let s31 = rec_case(p(p_totem(s30, 0), 5, 58), 41, 6, 0) in
  let s32 = p(p(p_totem(s31, 0), 5, 123), 6, 10) in
  let s33 = p(p(p(p(s32, 7, 118), 8, 32), 9, 123), 10, 125) in
  let s34 = rec_case(p(p(s33, 11, 10), 12, 125), 42, 13, 1) in
  let s35 = p(p(p(p_totem(s34, 0), 5, 9), 6, 123), 7, 125) in
  rec_case(s35, 43, 8, 1);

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
  wr(s10, 7943, 1129467697);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_31(s1) in
  let s3 = test_32_43(s2) in
  finalize(s3);
