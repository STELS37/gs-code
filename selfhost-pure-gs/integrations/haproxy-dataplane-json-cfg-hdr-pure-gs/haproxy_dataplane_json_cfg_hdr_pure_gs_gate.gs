fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_ctl(c:int) -> int = ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_str_ctl(c:int) -> int = ((c >= 0 && c < 32) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;
fn has_bit(mask:int, b:int) -> int = ((mask / b) % 2) == 1 ? 1 : 0;

fn bit_of(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 2 :
  k == 2 ? 4 :
  k == 3 ? 8 :
  k == 4 ? 16 :
  k == 5 ? 32 :
  k == 6 ? 64 :
  k == 7 ? 128 :
  k == 8 ? 256 :
  k == 9 ? 512 :
  k == 10 ? 1024 :
  k == 11 ? 2048 : 0;

fn top_key_id(len:int, h:int) -> int =
  (len == 14 && h == 3531995) ? 0 :
  (len == 4 && h == 3373707) ? 1 :
  (len == 12 && h == 447338472) ? 2 :
  (len == 7 && h == 158200085) ? 3 :
  (len == 11 && h == 347834119) ? 4 :
  (len == 6 && h == 186406231) ? 5 :
  (len == 7 && h == 335221242) ? 6 :
  (len == 17 && h == 108931238) ? 7 :
  (len == 8 && h == 271105769) ? 8 :
  (len == 11 && h == 530633438) ? 9 :
  (len == 7 && h == 477220824) ? 10 :
  (len == 5 && h == 109757599) ? 11 : -1;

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

fn push_delim(s:ints, kind:int) -> ints =
  let d = rd(s, 8002) in
  d >= 16 ? fail(s, 11) :
  let s1 = wr(s, 8030 + d, kind) in
  wr(s1, 8002, d + 1);

fn pop_delim(s:ints, kind:int) -> ints =
  let d = rd(s, 8002) in
  d <= 0 ? fail(s, 13) :
  let top = rd(s, 8030 + d - 1) in
  top != kind ? fail(s, 14) :
  let nd = d - 1 in
  let s1 = wr(s, 8002, nd) in
  nd == 0 ? wr(s1, 8000, 5) : s1;

fn finish_top_key(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let k = top_key_id(len, h) in
  k < 0 ? fail(s, 4) :
  let seen = rd(s, 8003) in
  let kb = bit_of(k) in
  has_bit(seen, kb) == 1 ? fail(s, 5) :
  let cnt = rd(s, 8004) in
  let s1 = wr(s, 8003, seen + kb) in
  let s2 = wr(s1, 8004, cnt + 1) in
  let s3 = wr(s2, 8000, 3) in
  reset_tok(s3);

fn step_pre(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 123 ? (
    let s1 = push_delim(s, 1) in
    wr(s1, 8000, 1)
  ) : fail(s, 2);

fn step_expect_key(s:ints, c:int, allow_end:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 34 ? (
    let s1 = reset_tok(s) in
    wr(s1, 8000, 6)
  ) :
  (allow_end == 1 && c == 125) ? pop_delim(s, 1) :
  fail(s, allow_end == 1 ? 3 : 12);

fn step_expect_colon(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 58 ? (
    let s1 = wr(s, 8010, 0) in
    let s2 = wr(s1, 8011, 0) in
    wr(s2, 8000, 4)
  ) : fail(s, 6);

fn step_top_key(s:ints, c:int) -> ints =
  is_str_ctl(c) == 1 ? fail(s, 1) :
  c == 34 ? finish_top_key(s) :
  tok_add(s, c);

fn step_in_val(s:ints, c:int) -> ints =
  let istr = rd(s, 8010) in
  istr == 2 ? (
    is_str_ctl(c) == 1 ? fail(s, 1) :
    wr(s, 8010, 1)
  ) :
  istr == 1 ? (
    is_str_ctl(c) == 1 ? fail(s, 1) :
    c == 92 ? wr(s, 8010, 2) :
    c == 34 ? wr(s, 8010, 0) : s
  ) :
  is_ws(c) == 1 ? s :
  c == 34 ? (
    let s1 = wr(s, 8010, 1) in
    wr(s1, 8011, 1)
  ) :
  c == 123 ? (
    let s1 = wr(s, 8011, 1) in
    push_delim(s1, 1)
  ) :
  c == 91 ? (
    let s1 = wr(s, 8011, 1) in
    push_delim(s1, 2)
  ) :
  c == 125 ? (
    let d = rd(s, 8002) in
    let hv = rd(s, 8011) in
    (d == 1 && hv == 0) ? fail(s, 15) :
    pop_delim(s, 1)
  ) :
  c == 93 ? pop_delim(s, 2) :
  c == 44 ? (
    let d = rd(s, 8002) in
    d == 1 ? (
      let hv = rd(s, 8011) in
      hv == 0 ? fail(s, 15) : wr(s, 8000, 2)
    ) : s
  ) :
  wr(s, 8011, 1);

fn step_done(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s : fail(s, 16);

fn feed_ch(s:ints, c:int) -> ints =
  let m = rd(s, 8000) in
  m == 8 ? s :
  is_ctl(c) == 1 ? fail(s, 1) :
  m == 0 ? step_pre(s, c) :
  m == 1 ? step_expect_key(s, c, 1) :
  m == 2 ? step_expect_key(s, c, 0) :
  m == 3 ? step_expect_colon(s, c) :
  m == 4 ? step_in_val(s, c) :
  m == 5 ? step_done(s, c) :
  m == 6 ? step_top_key(s, c) : s;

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
  let s8 = wr(s7, 8010, 0) in
  let s9 = wr(s8, 8011, 0) in
  wr(s9, 8019, n);

fn check_doc(s:ints) -> int =
  let m = rd(s, 8000) in
  let d = rd(s, 8002) in
  let cnt = rd(s, 8004) in
  let istr = rd(s, 8010) in
  (m == 5 && d == 0 && istr == 0 && cnt > 0) ? 1 : 0;

fn run_doc(s:ints, n:int) -> ints =
  let s1 = init_st(s, n) in
  iterate(feed_step, 64, s1, n);

fn p(s:ints, i:int, c:int) -> ints = wr(s, i, c);
fn pq(s:ints, i:int) -> ints = p(s, i, 34);
fn p_colon(s:ints, i:int) -> ints = p(s, i, 58);

fn p_name(s:ints, i:int) -> ints =
  p(p(p(p(s, i, 110), i+1, 97), i+2, 109), i+3, 101);

fn p_stats(s:ints, i:int) -> ints =
  p(p(p(p(p(s, i, 115), i+1, 116), i+2, 97), i+3, 116), i+4, 115);

fn p_syslog(s:ints, i:int) -> ints =
  p(p(p(p(p(p(s, i, 115), i+1, 121), i+2, 115), i+3, 108), i+4, 111), i+5, 103);

fn p_haproxy(s:ints, i:int) -> ints =
  let s1 = p(s, i, 104) in let s2 = p(s1, i+1, 97) in let s3 = p(s2, i+2, 112) in
  let s4 = p(s3, i+3, 114) in let s5 = p(s4, i+4, 111) in let s6 = p(s5, i+5, 120) in
  p(s6, i+6, 121);

fn p_cluster(s:ints, i:int) -> ints =
  let s1 = p(s, i, 99) in let s2 = p(s1, i+1, 108) in let s3 = p(s2, i+2, 117) in
  let s4 = p(s3, i+3, 115) in let s5 = p(s4, i+4, 116) in let s6 = p(s5, i+5, 101) in
  p(s6, i+6, 114);

fn p_runtime(s:ints, i:int) -> ints =
  let s1 = p(s, i, 114) in let s2 = p(s1, i+1, 117) in let s3 = p(s2, i+2, 110) in
  let s4 = p(s3, i+3, 116) in let s5 = p(s4, i+4, 105) in let s6 = p(s5, i+5, 109) in
  p(s6, i+6, 101);

fn p_userlist(s:ints, i:int) -> ints =
  let s1 = p(s, i, 117) in let s2 = p(s1, i+1, 115) in let s3 = p(s2, i+2, 101) in
  let s4 = p(s3, i+3, 114) in let s5 = p(s4, i+4, 108) in let s6 = p(s5, i+5, 105) in
  p(p(s6, i+6, 115), i+7, 116);

fn p_log_targets(s:ints, i:int) -> ints =
  let s1 = p(s, i, 108) in let s2 = p(s1, i+1, 111) in let s3 = p(s2, i+2, 103) in
  let s4 = p(s3, i+3, 95) in let s5 = p(s4, i+4, 116) in let s6 = p(s5, i+5, 97) in
  let s7 = p(s6, i+6, 114) in let s8 = p(s7, i+7, 103) in let s9 = p(s8, i+8, 101) in
  p(p(s9, i+9, 116), i+10, 115);

fn p_transaction(s:ints, i:int) -> ints =
  let s1 = p(s, i, 116) in let s2 = p(s1, i+1, 114) in let s3 = p(s2, i+2, 97) in
  let s4 = p(s3, i+3, 110) in let s5 = p(s4, i+4, 115) in let s6 = p(s5, i+5, 97) in
  let s7 = p(s6, i+6, 99) in let s8 = p(s7, i+7, 116) in let s9 = p(s8, i+8, 105) in
  p(p(s9, i+9, 111), i+10, 110);

fn p_dataplaneapi(s:ints, i:int) -> ints =
  let s1 = p(s, i, 100) in let s2 = p(s1, i+1, 97) in let s3 = p(s2, i+2, 116) in
  let s4 = p(s3, i+3, 97) in let s5 = p(s4, i+4, 112) in let s6 = p(s5, i+5, 108) in
  let s7 = p(s6, i+6, 97) in let s8 = p(s7, i+7, 110) in let s9 = p(s8, i+8, 101) in
  p(p(p(s9, i+9, 97), i+10, 112), i+11, 105);

fn p_config_version(s:ints, i:int) -> ints =
  let s1 = p(s, i, 99) in let s2 = p(s1, i+1, 111) in let s3 = p(s2, i+2, 110) in
  let s4 = p(s3, i+3, 102) in let s5 = p(s4, i+4, 105) in let s6 = p(s5, i+5, 103) in
  let s7 = p(s6, i+6, 95) in let s8 = p(s7, i+7, 118) in let s9 = p(s8, i+8, 101) in
  let s10 = p(s9, i+9, 114) in let s11 = p(s10, i+10, 115) in let s12 = p(s11, i+11, 105) in
  p(p(s12, i+12, 111), i+13, 110);

fn p_service_discovery(s:ints, i:int) -> ints =
  let s1 = p(s, i, 115) in let s2 = p(s1, i+1, 101) in let s3 = p(s2, i+2, 114) in
  let s4 = p(s3, i+3, 118) in let s5 = p(s4, i+4, 105) in let s6 = p(s5, i+5, 99) in
  let s7 = p(s6, i+6, 101) in let s8 = p(s7, i+7, 95) in let s9 = p(s8, i+8, 100) in
  let s10 = p(s9, i+9, 105) in let s11 = p(s10, i+10, 115) in let s12 = p(s11, i+11, 99) in
  let s13 = p(s12, i+12, 111) in let s14 = p(s13, i+13, 118) in let s15 = p(s14, i+14, 101) in
  p(p(s15, i+15, 114), i+16, 121);

fn p_kv_val0(s:ints, i:int) -> ints =
  p(p(p(s, i, 58), i+1, 48), i+2, 125);

fn p_foo(s:ints, i:int) -> ints =
  p(p(p(s, i, 102), i+1, 111), i+2, 111);

fn p_one_name(s:ints) -> ints =
  p_kv_val0(pq(p_name(pq(p(s, 0, 123), 1), 2), 6), 7);

fn p_one_stats(s:ints) -> ints =
  p_kv_val0(pq(p_stats(pq(p(s, 0, 123), 1), 2), 7), 8);

fn p_one_syslog(s:ints) -> ints =
  p_kv_val0(pq(p_syslog(pq(p(s, 0, 123), 1), 2), 8), 9);

fn p_one_haproxy(s:ints) -> ints =
  p_kv_val0(pq(p_haproxy(pq(p(s, 0, 123), 1), 2), 9), 10);

fn p_one_cluster(s:ints) -> ints =
  p_kv_val0(pq(p_cluster(pq(p(s, 0, 123), 1), 2), 9), 10);

fn p_one_runtime(s:ints) -> ints =
  p_kv_val0(pq(p_runtime(pq(p(s, 0, 123), 1), 2), 9), 10);

fn p_one_userlist(s:ints) -> ints =
  p_kv_val0(pq(p_userlist(pq(p(s, 0, 123), 1), 2), 10), 11);

fn p_one_log_targets(s:ints) -> ints =
  p_kv_val0(pq(p_log_targets(pq(p(s, 0, 123), 1), 2), 13), 14);

fn p_one_transaction(s:ints) -> ints =
  p_kv_val0(pq(p_transaction(pq(p(s, 0, 123), 1), 2), 13), 14);

fn p_one_dataplaneapi(s:ints) -> ints =
  p_kv_val0(pq(p_dataplaneapi(pq(p(s, 0, 123), 1), 2), 14), 15);

fn p_one_config_version(s:ints) -> ints =
  p_kv_val0(pq(p_config_version(pq(p(s, 0, 123), 1), 2), 16), 17);

fn p_one_service_discovery(s:ints) -> ints =
  p_kv_val0(pq(p_service_discovery(pq(p(s, 0, 123), 1), 2), 19), 20);

fn rec(s:ints, idx:int, ok:int) -> ints =
  wr(s, 7944 + idx, ok);

fn rec_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = run_doc(s, n) in
  let got = check_doc(s1) in
  rec(s1, idx, got == exp ? 1 : 0);

fn test_0_15(s:ints) -> ints =
  let s1 = rec_case(p_one_config_version(s), 0, 20, 1) in
  let s2 = rec_case(p_one_name(s1), 1, 10, 1) in
  let s3 = rec_case(p_one_dataplaneapi(s2), 2, 18, 1) in
  let s4 = rec_case(p_one_haproxy(s3), 3, 13, 1) in
  let s5 = rec_case(p_one_log_targets(s4), 4, 17, 1) in
  let s6 = rec_case(p_one_syslog(s5), 5, 12, 1) in
  let s7 = rec_case(p_one_cluster(s6), 6, 13, 1) in
  let s8 = rec_case(p_one_service_discovery(s7), 7, 23, 1) in
  let s9 = rec_case(p_one_userlist(s8), 8, 14, 1) in
  let s10 = rec_case(p_one_transaction(s9), 9, 17, 1) in
  let s11 = rec_case(p_one_runtime(s10), 10, 13, 1) in
  let s12 = rec_case(p_one_stats(s11), 11, 11, 1) in
  let s13 = p(p(p(p(p(p_name(pq(p(s12, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 97), 10, 34) in
  let s14 = rec_case(p(s13, 11, 125), 12, 12, 1) in
  let s15 = p(p(p(p(p(p_name(pq(p(s14, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 97), 10, 92) in
  let s16 = p(p(p(p(s15, 11, 34), 12, 98), 13, 34), 14, 125) in
  let s17 = rec_case(s16, 13, 15, 1) in
  let s18 = p(p(p(p(p(p_name(pq(p(s17, 0, 123), 1), 2), 6, 34), 7, 58), 8, 91), 9, 49), 10, 44) in
  let s19 = p(p(p(s18, 11, 50), 12, 93), 13, 125) in
  let s20 = rec_case(s19, 14, 14, 1) in
  let s21 = p(p(p(p(p(p_name(pq(p(s20, 0, 123), 1), 2), 6, 34), 7, 58), 8, 123), 9, 91), 10, 123) in
  let s22 = p(p(p(p(s21, 11, 125), 12, 93), 13, 125), 14, 125) in
  rec_case(s22, 15, 15, 1);

fn p_dup_pair(s:ints) -> ints =
  let s1 = p(p(p(p(p_name(pq(p(s, 0, 123), 1), 2), 6, 34), 7, 58), 8, 48), 9, 44) in
  p_kv_val0(pq(p_name(pq(s1, 10), 11), 15), 16);

fn test_16_31(s:ints) -> ints =
  let s1 = rec_case(p_dup_pair(s), 16, 19, 0) in
  let s2 = p(p(p(p(p_stats(pq(p(s1, 0, 123), 1), 2), 7, 34), 8, 58), 9, 48), 10, 44) in
  let s3 = p_kv_val0(pq(p_stats(pq(s2, 11), 12), 17), 18) in
  let s4 = rec_case(s3, 17, 21, 0) in
  let s5 = p(p(p(p(p_name(pq(p(s4, 0, 123), 1), 2), 6, 34), 7, 58), 8, 48), 9, 44) in
  let s6 = p_kv_val0(pq(p_stats(pq(s5, 10), 11), 16), 17) in
  let s7 = rec_case(s6, 18, 20, 1) in
  let s8 = p_kv_val0(pq(p_foo(pq(p(s7, 0, 123), 1), 2), 5), 6) in
  let s9 = rec_case(s8, 19, 9, 0) in
  let s10 = rec_case(s9, 20, 0, 0) in
  let s11 = rec_case(p(p(s10, 0, 123), 1, 125), 21, 2, 0) in
  let s12 = rec_case(p(p(s11, 0, 91), 1, 93), 22, 2, 0) in
  let s13 = p(p(p(p(p_name(pq(p(s12, 0, 123), 1), 2), 6, 34), 7, 58), 8, 48), 9, 44) in
  let s14 = rec_case(p(s13, 10, 125), 23, 11, 0) in
  let s15 = p(p(p(p_name(pq(p(s14, 0, 123), 1), 2), 6, 34), 7, 48), 8, 125) in
  let s16 = rec_case(s15, 24, 9, 0) in
  let s17 = p(p(p(p_name(pq(p(s16, 0, 123), 1), 2), 6, 34), 7, 58), 8, 125) in
  let s18 = rec_case(s17, 25, 9, 0) in
  let s19 = p(p(p(p_name(pq(p(s18, 0, 123), 1), 2), 6, 34), 7, 58), 8, 44) in
  let s20 = rec_case(p_kv_val0(pq(p_stats(pq(s19, 9), 10), 15), 16), 26, 19, 0) in
  let s21 = rec_case(p_one_name(s20), 27, 9, 0) in
  let s22 = rec_case(p(p_one_name(s21), 10, 125), 28, 11, 0) in
  let s23 = p(p(p(p(p_name(pq(p(s22, 0, 123), 1), 2), 6, 34), 7, 58), 8, 91), 9, 125) in
  let s24 = rec_case(p(s23, 10, 125), 29, 11, 0) in
  let s25 = p(p(p(p(p_name(pq(p(s24, 0, 123), 1), 2), 6, 34), 7, 58), 8, 123), 9, 93) in
  let s26 = rec_case(p(s25, 10, 125), 30, 11, 0) in
  let s27 = p(p(p(p(p_name(pq(p(s26, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 97) in
  rec_case(p(s27, 10, 125), 31, 11, 0);

fn test_32_43(s:ints) -> ints =
  let s1 = rec_case(p(p_one_name(s), 10, 120), 32, 11, 0) in
  let s2 = p(p(p(p(p_name(pq(p(p(s1, 0, 10), 1, 123), 2), 3), 7, 34), 8, 58), 9, 48), 10, 125) in
  let s3 = rec_case(p(p(s2, 11, 13), 12, 10), 33, 13, 1) in
  let s4 = rec_case(p(p_one_name(s3), 8, 0), 34, 10, 0) in
  let s5 = rec_case(p(p_one_name(s4), 8, 27), 35, 10, 0) in
  let s6 = rec_case(p(p_one_name(s5), 8, 127), 36, 10, 0) in
  let s7 = p(p(p(p(p_name(pq(p(s6, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 10) in
  let s8 = rec_case(p(p(s7, 10, 34), 11, 125), 37, 12, 0) in
  let s9 = p(p(p(p(p_name(pq(p(s8, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 9) in
  let s10 = rec_case(p(p(s9, 10, 34), 11, 125), 38, 12, 0) in
  let s11 = p(p(p(p(p_name(pq(p(s10, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 125) in
  let s12 = rec_case(p(p(p(s11, 10, 123), 11, 34), 12, 125), 39, 13, 1) in
  let s13 = p(p(p(p(p_name(pq(p(s12, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 93) in
  let s14 = rec_case(p(p(p(s13, 10, 91), 11, 34), 12, 125), 40, 13, 1) in
  let s15 = p(p(p(p(p_name(pq(p(s14, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 44) in
  let s16 = rec_case(p(p(s15, 10, 34), 11, 125), 41, 12, 1) in
  let s17 = rec_case(p_kv_val0(p_name(p(s16, 0, 123), 1), 5), 42, 8, 0) in
  let s18 = p(p(p(p(p_name(pq(p(s17, 0, 123), 1), 2), 6, 34), 7, 58), 8, 34), 9, 92) in
  let s19 = p(p(p(s18, 10, 92), 11, 34), 12, 125) in
  rec_case(s19, 43, 13, 1);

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
  wr(s10, 7943, 1212436529);

fn main(s:ints) -> ints =
  let s1 = test_0_15(s) in
  let s2 = test_16_31(s1) in
  let s3 = test_32_43(s2) in
  finalize(s3);
