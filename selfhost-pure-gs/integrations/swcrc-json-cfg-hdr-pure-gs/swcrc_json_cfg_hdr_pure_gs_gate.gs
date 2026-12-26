// swcrc-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc SWC .swcrc validator
// Strictly linear s:ints, flat iterate(), no bit-31 shifts, no nested ints_set in ternaries.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int =
  ((c == 32) || (c == 9) || (c == 10) || (c == 13)) ? 1 : 0;

fn is_digit(c:int) -> int =
  ((c >= 48) && (c <= 57)) ? 1 : 0;

fn is_ctrl(c:int) -> int =
  (((c >= 0) && (c < 32)) || (c == 127)) ? 1 : 0;

fn is_bad_outside_ctrl(c:int) -> int =
  ((is_ctrl(c) == 1) && (is_ws(c) == 0)) ? 1 : 0;

fn is_valid_esc(c:int) -> int =
  ((c == 34) || (c == 92) || (c == 47) || (c == 98) || (c == 102) || (c == 110) || (c == 114) || (c == 116)) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  (rd(s, 2000) != 0) ? s : wr(s, 2000, code);

fn lit_expected(kind:int, pos:int) -> int =
  (kind == 1) ? (
    (pos == 0) ? 116 : (pos == 1) ? 114 : (pos == 2) ? 117 : (pos == 3) ? 101 : 0
  ) : (kind == 2) ? (
    (pos == 0) ? 102 : (pos == 1) ? 97 : (pos == 2) ? 108 : (pos == 3) ? 115 : (pos == 4) ? 101 : 0
  ) : (
    (pos == 0) ? 110 : (pos == 1) ? 117 : (pos == 2) ? 108 : (pos == 3) ? 108 : 0
  );

fn lit_len(kind:int) -> int =
  (kind == 1) ? 4 : (kind == 2) ? 5 : 4;

fn key_id_of(s:ints) -> int =
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 36) && (rd(s, 1025) == 115) && (rd(s, 1026) == 99) && (rd(s, 1027) == 104) && (rd(s, 1028) == 101) && (rd(s, 1029) == 109) && (rd(s, 1030) == 97)) ? 0 :
  ((rd(s, 2006) == 3) && (rd(s, 1024) == 106) && (rd(s, 1025) == 115) && (rd(s, 1026) == 99)) ? 1 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 109) && (rd(s, 1025) == 111) && (rd(s, 1026) == 100) && (rd(s, 1027) == 117) && (rd(s, 1028) == 108) && (rd(s, 1029) == 101)) ? 2 :
  ((rd(s, 2006) == 3) && (rd(s, 1024) == 101) && (rd(s, 1025) == 110) && (rd(s, 1026) == 118)) ? 3 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 109) && (rd(s, 1025) == 105) && (rd(s, 1026) == 110) && (rd(s, 1027) == 105) && (rd(s, 1028) == 102) && (rd(s, 1029) == 121)) ? 4 :
  ((rd(s, 2006) == 10) && (rd(s, 1024) == 115) && (rd(s, 1025) == 111) && (rd(s, 1026) == 117) && (rd(s, 1027) == 114) && (rd(s, 1028) == 99) && (rd(s, 1029) == 101) && (rd(s, 1030) == 77) && (rd(s, 1031) == 97) && (rd(s, 1032) == 112) && (rd(s, 1033) == 115)) ? 5 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101)) ? 6 :
  99;

// 1=str, 2=str_or_str_arr, 3=bool, 4=obj, 5=bool|"inline"
fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  ((kid == 1) || (kid == 2) || (kid == 3)) ? 4 :
  (kid == 4) ? 3 :
  (kid == 5) ? 5 :
  2;

fn key_bit_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 1) ? 2 :
  (kid == 2) ? 4 :
  (kid == 3) ? 8 :
  (kid == 4) ? 16 :
  (kid == 5) ? 32 :
  (kid == 6) ? 64 :
  0;

fn bit_set(mask:int, kid:int) -> int =
  let b = key_bit_of(kid) in
  (b == 0) ? 0 : (((mask / b) % 2) >= 1 ? 1 : 0);

fn is_inline(s:ints) -> int =
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 108) && (rd(s, 1027) == 105) && (rd(s, 1028) == 110) && (rd(s, 1029) == 101)) ? 1 : 0;

fn push_stack(s:ints, kind:int) -> ints =
  let d = rd(s, 2003) in
  (d >= 6) ? set_err(s, 17) :
  wr(wr(s, 1088 + d, kind), 2003, d + 1);

fn pop_stack_to_after_nested(s:ints) -> ints =
  let d = rd(s, 2003) - 1 in
  (d <= 1) ? wr(wr(s, 2003, 1), 2004, 7) :
  wr(wr(s, 2003, d), 2004, 17);

fn store_str_char(s:ints, c:int) -> ints =
  let n = rd(s, 2006) in
  (n < 64) ? wr(wr(s, 1024 + n, c), 2006, n + 1) :
  wr(s, 2006, n + 1);

fn finish_top_key(s:ints) -> ints =
  let kid = key_id_of(s) in
  let mask = rd(s, 2008) in
  (kid == 99) ? set_err(s, 7) :
  (bit_set(mask, kid) == 1) ? set_err(s, 8) :
  wr(wr(wr(wr(s, 2008, mask + key_bit_of(kid)), 2009, val_kind_of(kid)), 2014, kid), 2004, 3);

fn finish_top_str(s:ints) -> ints =
  let sl = rd(s, 2006) in
  let in_arr = rd(s, 2012) in
  let vk = rd(s, 2009) in
  (sl == 0) ? set_err(s, (in_arr == 1) ? 15 : 9) :
  (in_arr == 1) ? wr(wr(s, 2004, 9), 2005, 0) :
  ((vk == 5) && (is_inline(s) == 0)) ? set_err(s, 20) :
  wr(wr(s, 2004, 7), 2005, 0);

fn step_phase_0(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 123) ? push_stack(wr(wr(wr(s, 2001, 1), 2004, 1), 2005, 0), 0) :
  set_err(s, 2);

fn step_phase_1(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 125) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 19)) :
  (c == 34) ? wr(wr(wr(s, 2004, 2), 2006, 0), 2007, 0) :
  set_err(s, 4);

fn step_phase_2(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_top_key(s) :
  store_str_char(s, c);

fn step_phase_3(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 58) ? wr(s, 2004, 4) :
  set_err(s, 10);

fn step_phase_4_str(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  set_err(s, 11);

fn step_phase_4_str_or_arr(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 91) ? wr(wr(wr(wr(s, 2003, 2), 2004, 8), 2005, 0), 2012, 1) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_sm(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_obj(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_str(s, c) :
  (vk == 2) ? step_phase_4_str_or_arr(s, c) :
  (vk == 3) ? step_phase_4_bool(s, c) :
  (vk == 5) ? step_phase_4_sm(s, c) :
  step_phase_4_obj(s, c);

fn step_phase_5(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_top_str(s) :
  store_str_char(s, c);

fn step_phase_6(s:ints, c:int) -> ints =
  let lk = rd(s, 2010) in
  let lp = rd(s, 2011) in
  let ex = lit_expected(lk, lp) in
  let ll = lit_len(lk) in
  (c == ex) ? (
    ((lp + 1) == ll) ? wr(wr(s, 2004, 7), 2005, 0) : wr(s, 2011, lp + 1)
  ) : set_err(s, 12);

fn step_phase_7(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 1), 2005, 1) :
  (c == 125) ? wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 19) :
  set_err(s, 13);

fn step_phase_8(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 93) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(wr(s, 2003, 1), 2004, 7), 2005, 0), 2012, 0)) :
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 1) :
  ((c == 91) || (c == 123)) ? set_err(s, 17) :
  set_err(s, 15);

fn step_phase_9(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 8), 2005, 1) :
  (c == 93) ? wr(wr(wr(wr(s, 2003, 1), 2004, 7), 2005, 0), 2012, 0) :
  set_err(s, 14);

fn step_phase_10(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 125) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : pop_stack_to_after_nested(s)) :
  (c == 34) ? wr(wr(wr(s, 2004, 11), 2006, 0), 2007, 0) :
  set_err(s, 16);

fn step_phase_11(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? ((rd(s, 2006) == 0) ? set_err(s, 9) : wr(s, 2004, 12)) :
  store_str_char(s, c);

fn step_phase_12(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 58) ? wr(s, 2004, 13) :
  set_err(s, 10);

fn step_phase_13_any(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 3) :
  (c == 91) ? push_stack(wr(wr(s, 2004, 18), 2005, 0), 4) :
  (c == 34) ? wr(wr(wr(s, 2004, 14), 2006, 0), 2007, 0) :
  (c == 116) ? wr(wr(wr(s, 2004, 15), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 15), 2010, 2), 2011, 1) :
  (c == 110) ? wr(wr(wr(s, 2004, 15), 2010, 3), 2011, 1) :
  ((is_digit(c) == 1) || (c == 45)) ? wr(wr(s, 2004, 16), 2006, 1) :
  set_err(s, 18);

fn step_phase_13(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s : step_phase_13_any(s, c);

fn step_phase_14(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? wr(wr(s, 2004, 17), 2005, 0) :
  store_str_char(s, c);

fn step_phase_15(s:ints, c:int) -> ints =
  let lk = rd(s, 2010) in
  let lp = rd(s, 2011) in
  let ex = lit_expected(lk, lp) in
  let ll = lit_len(lk) in
  (c == ex) ? (
    ((lp + 1) == ll) ? wr(wr(s, 2004, 17), 2005, 0) : wr(s, 2011, lp + 1)
  ) : set_err(s, 12);

fn step_phase_16(s:ints, c:int) -> ints =
  ((is_digit(c) == 1) || (c == 46) || (c == 101) || (c == 69) || (c == 43) || (c == 45)) ? s :
  step_phase_17(wr(wr(s, 2004, 17), 2005, 0), c);

fn step_phase_17_obj(s:ints, c:int) -> ints =
  (c == 44) ? wr(wr(s, 2004, 10), 2005, 1) :
  (c == 125) ? pop_stack_to_after_nested(s) :
  set_err(s, 13);

fn step_phase_17_arr(s:ints, c:int) -> ints =
  (c == 44) ? wr(wr(s, 2004, 18), 2005, 1) :
  (c == 93) ? pop_stack_to_after_nested(s) :
  set_err(s, 14);

fn step_phase_17(s:ints, c:int) -> ints =
  let d = rd(s, 2003) in
  let top = rd(s, 1088 + d - 1) in
  (is_ws(c) == 1) ? s :
  (top == 4) ? step_phase_17_arr(s, c) :
  step_phase_17_obj(s, c);

fn step_phase_18(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 93) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : pop_stack_to_after_nested(s)) :
  step_phase_13_any(s, c);

fn step_phase_19(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s : set_err(s, 3);

fn step_dispatch(s:ints, ph:int, c:int) -> ints =
  (ph == 0) ? step_phase_0(s, c) :
  (ph == 1) ? step_phase_1(s, c) :
  (ph == 2) ? step_phase_2(s, c) :
  (ph == 3) ? step_phase_3(s, c) :
  (ph == 4) ? step_phase_4(s, c) :
  (ph == 5) ? step_phase_5(s, c) :
  (ph == 6) ? step_phase_6(s, c) :
  (ph == 7) ? step_phase_7(s, c) :
  (ph == 8) ? step_phase_8(s, c) :
  (ph == 9) ? step_phase_9(s, c) :
  (ph == 10) ? step_phase_10(s, c) :
  (ph == 11) ? step_phase_11(s, c) :
  (ph == 12) ? step_phase_12(s, c) :
  (ph == 13) ? step_phase_13(s, c) :
  (ph == 14) ? step_phase_14(s, c) :
  (ph == 15) ? step_phase_15(s, c) :
  (ph == 16) ? step_phase_16(s, c) :
  (ph == 17) ? step_phase_17(s, c) :
  (ph == 18) ? step_phase_18(s, c) :
  step_phase_19(s, c);

fn step_doc(s:ints, i:int, d:int) -> ints =
  let len = rd(s, 2013) in
  let err = rd(s, 2000) in
  let ph = rd(s, 2004) in
  let c = rd(s, i) in
  let in_str = ((ph == 2) || (ph == 5) || (ph == 11) || (ph == 14)) ? 1 : 0 in
  (i >= len) ? s :
  (err != 0) ? s :
  ((in_str == 0) && (is_bad_outside_ctrl(c) == 1)) ? set_err(s, 1) :
  step_dispatch(s, ph, c);

fn reset_state(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0),
    2005, 0), 2006, 0), 2007, 0), 2008, 0), 2009, 0),
    2010, 0), 2011, 0), 2012, 0), 2014, 0);

fn finalize_doc(s:ints) -> ints =
  let err = rd(s, 2000) in
  let ended = rd(s, 2002) in
  let depth = rd(s, 2003) in
  (err != 0) ? s :
  ((ended == 1) && (depth == 0)) ? s :
  set_err(s, 19);

fn run_validate(s:ints) -> ints =
  finalize_doc(iterate(step_doc, rd(s, 2013), reset_state(s), 0));

fn record_test(s:ints, idx:int, expect_ok:int) -> ints =
  let got_ok = (rd(s, 2000) == 0) ? 1 : 0 in
  wr(s, 3000 + idx, (got_ok == expect_ok) ? 1 : 0);

fn load_t01(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 123), 1, 125);

fn load_t02(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 115), 21, 119), 22, 99), 23, 46), 24, 114), 25, 115), 26, 47), 27, 115), 28, 99), 29, 104), 30, 101), 31, 109), 32, 97), 33, 46), 34, 106), 35, 115), 36, 111), 37, 110), 38, 34), 39, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 53), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 123), 8, 34), 9, 112), 10, 97), 11, 114), 12, 115), 13, 101), 14, 114), 15, 34), 16, 58), 17, 123), 18, 34), 19, 115), 20, 121), 21, 110), 22, 116), 23, 97), 24, 120), 25, 34), 26, 58), 27, 34), 28, 116), 29, 121), 30, 112), 31, 101), 32, 115), 33, 99), 34, 114), 35, 105), 36, 112), 37, 116), 38, 34), 39, 44), 40, 34), 41, 116), 42, 115), 43, 120), 44, 34), 45, 58), 46, 116), 47, 114), 48, 117), 49, 101), 50, 125), 51, 125), 52, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 123), 1, 34), 2, 109), 3, 111), 4, 100), 5, 117), 6, 108), 7, 101), 8, 34), 9, 58), 10, 123), 11, 34), 12, 116), 13, 121), 14, 112), 15, 101), 16, 34), 17, 58), 18, 34), 19, 101), 20, 115), 21, 54), 22, 34), 23, 44), 24, 34), 25, 115), 26, 116), 27, 114), 28, 105), 29, 99), 30, 116), 31, 34), 32, 58), 33, 116), 34, 114), 35, 117), 36, 101), 37, 125), 38, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 123), 1, 34), 2, 101), 3, 110), 4, 118), 5, 34), 6, 58), 7, 123), 8, 34), 9, 116), 10, 97), 11, 114), 12, 103), 13, 101), 14, 116), 15, 115), 16, 34), 17, 58), 18, 34), 19, 62), 20, 32), 21, 48), 22, 46), 23, 50), 24, 53), 25, 37), 26, 44), 27, 32), 28, 110), 29, 111), 30, 116), 31, 32), 32, 100), 33, 101), 34, 97), 35, 100), 36, 34), 37, 125), 38, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 77), 9, 97), 10, 112), 11, 115), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 77), 9, 97), 10, 112), 11, 115), 12, 34), 13, 58), 14, 102), 15, 97), 16, 108), 17, 115), 18, 101), 19, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 77), 9, 97), 10, 112), 11, 115), 12, 34), 13, 58), 14, 34), 15, 105), 16, 110), 17, 108), 18, 105), 19, 110), 20, 101), 21, 34), 22, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 34), 12, 46), 13, 42), 14, 92), 15, 92), 16, 46), 17, 116), 18, 101), 19, 115), 20, 116), 21, 92), 22, 92), 23, 46), 24, 116), 25, 115), 26, 36), 27, 34), 28, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 110), 14, 111), 15, 100), 16, 101), 17, 95), 18, 109), 19, 111), 20, 100), 21, 117), 22, 108), 23, 101), 24, 115), 25, 34), 26, 44), 27, 34), 28, 100), 29, 105), 30, 115), 31, 116), 32, 34), 33, 93), 34, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 71), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 123), 8, 34), 9, 116), 10, 97), 11, 114), 12, 103), 13, 101), 14, 116), 15, 34), 16, 58), 17, 34), 18, 101), 19, 115), 20, 50), 21, 48), 22, 50), 23, 50), 24, 34), 25, 125), 26, 44), 27, 34), 28, 109), 29, 111), 30, 100), 31, 117), 32, 108), 33, 101), 34, 34), 35, 58), 36, 123), 37, 34), 38, 116), 39, 121), 40, 112), 41, 101), 42, 34), 43, 58), 44, 34), 45, 99), 46, 111), 47, 109), 48, 109), 49, 111), 50, 110), 51, 106), 52, 115), 53, 34), 54, 125), 55, 44), 56, 34), 57, 109), 58, 105), 59, 110), 60, 105), 61, 102), 62, 121), 63, 34), 64, 58), 65, 102), 66, 97), 67, 108), 68, 115), 69, 101), 70, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 101), 3, 110), 4, 118), 5, 34), 6, 58), 7, 123), 8, 34), 9, 99), 10, 111), 11, 114), 12, 101), 13, 74), 14, 115), 15, 34), 16, 58), 17, 34), 18, 51), 19, 46), 20, 51), 21, 50), 22, 34), 23, 44), 24, 34), 25, 109), 26, 111), 27, 100), 28, 101), 29, 34), 30, 58), 31, 34), 32, 101), 33, 110), 34, 116), 35, 114), 36, 121), 37, 34), 38, 125), 39, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 249), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 104), 17, 116), 18, 116), 19, 112), 20, 115), 21, 58), 22, 47), 23, 47), 24, 115), 25, 119), 26, 99), 27, 46), 28, 114), 29, 115), 30, 47), 31, 115), 32, 99), 33, 104), 34, 101), 35, 109), 36, 97), 37, 46), 38, 106), 39, 115), 40, 111), 41, 110), 42, 34), 43, 44), 44, 10), 45, 32), 46, 32), 47, 34), 48, 106), 49, 115), 50, 99), 51, 34), 52, 58), 53, 32), 54, 123), 55, 10), 56, 32), 57, 32), 58, 32), 59, 32), 60, 34), 61, 112), 62, 97), 63, 114), 64, 115), 65, 101), 66, 114), 67, 34), 68, 58), 69, 32), 70, 123), 71, 34), 72, 115), 73, 121), 74, 110), 75, 116), 76, 97), 77, 120), 78, 34), 79, 58), 80, 32), 81, 34), 82, 116), 83, 121), 84, 112), 85, 101), 86, 115), 87, 99), 88, 114), 89, 105), 90, 112), 91, 116), 92, 34), 93, 125), 94, 44), 95, 10), 96, 32), 97, 32), 98, 32), 99, 32), 100, 34), 101, 116), 102, 97), 103, 114), 104, 103), 105, 101), 106, 116), 107, 34), 108, 58), 109, 32), 110, 34), 111, 101), 112, 115), 113, 50), 114, 48), 115, 50), 116, 50), 117, 34), 118, 10), 119, 32), 120, 32), 121, 125), 122, 44), 123, 10), 124, 32), 125, 32), 126, 34), 127, 109), 128, 111), 129, 100), 130, 117), 131, 108), 132, 101), 133, 34), 134, 58), 135, 32), 136, 123), 137, 34), 138, 116), 139, 121), 140, 112), 141, 101), 142, 34), 143, 58), 144, 32), 145, 34), 146, 101), 147, 115), 148, 54), 149, 34), 150, 125), 151, 44), 152, 10), 153, 32), 154, 32), 155, 34), 156, 101), 157, 110), 158, 118), 159, 34), 160, 58), 161, 32), 162, 123), 163, 34), 164, 109), 165, 111), 166, 100), 167, 101), 168, 34), 169, 58), 170, 32), 171, 34), 172, 117), 173, 115), 174, 97), 175, 103), 176, 101), 177, 34), 178, 125), 179, 44), 180, 10), 181, 32), 182, 32), 183, 34), 184, 109), 185, 105), 186, 110), 187, 105), 188, 102), 189, 121), 190, 34), 191, 58), 192, 32), 193, 116), 194, 114), 195, 117), 196, 101), 197, 44), 198, 10), 199, 32), 200, 32), 201, 34), 202, 115), 203, 111), 204, 117), 205, 114), 206, 99), 207, 101), 208, 77), 209, 97), 210, 112), 211, 115), 212, 34), 213, 58), 214, 32), 215, 34), 216, 105), 217, 110), 218, 108), 219, 105), 220, 110), 221, 101), 222, 34), 223, 44), 224, 10), 225, 32), 226, 32), 227, 34), 228, 101), 229, 120), 230, 99), 231, 108), 232, 117), 233, 100), 234, 101), 235, 34), 236, 58), 237, 32), 238, 91), 239, 34), 240, 100), 241, 105), 242, 115), 243, 116), 244, 34), 245, 93), 246, 10), 247, 125), 248, 10);

fn load_t16(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 123), 1, 125), 2, 123), 3, 125);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 75), 10, 101), 11, 121), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 125);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 123), 8, 125), 9, 44), 10, 34), 11, 106), 12, 115), 13, 99), 14, 34), 15, 58), 16, 123), 17, 125), 18, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 44), 15, 34), 16, 109), 17, 105), 18, 110), 19, 105), 20, 102), 21, 121), 22, 34), 23, 58), 24, 102), 25, 97), 26, 108), 27, 115), 28, 101), 29, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 44), 15, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 97), 14, 34), 15, 44), 16, 93), 17, 44), 18, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 123), 8, 34), 9, 116), 10, 97), 11, 114), 12, 103), 13, 101), 14, 116), 15, 34), 16, 58), 17, 34), 18, 101), 19, 115), 20, 50), 21, 48), 22, 50), 23, 50), 24, 34), 25, 44), 26, 125), 27, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 10), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 91), 8, 93), 9, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 109), 3, 111), 4, 100), 5, 117), 6, 108), 7, 101), 8, 34), 9, 58), 10, 34), 11, 101), 12, 115), 13, 54), 14, 34), 15, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 101), 3, 110), 4, 118), 5, 34), 6, 58), 7, 116), 8, 114), 9, 117), 10, 101), 11, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 34), 11, 116), 12, 114), 13, 117), 14, 101), 15, 34), 16, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 49), 11, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 77), 9, 97), 10, 112), 11, 115), 12, 34), 13, 58), 14, 34), 15, 101), 16, 120), 17, 116), 18, 101), 19, 114), 20, 110), 21, 97), 22, 108), 23, 34), 24, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 77), 9, 97), 10, 112), 11, 115), 12, 34), 13, 58), 14, 49), 15, 50), 16, 51), 17, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 34), 14, 93), 15, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 49), 13, 50), 14, 51), 15, 93), 16, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 123), 8, 34), 9, 97), 10, 34), 11, 58), 12, 123), 13, 34), 14, 98), 15, 34), 16, 58), 17, 123), 18, 34), 19, 99), 20, 34), 21, 58), 22, 123), 23, 34), 24, 100), 25, 34), 26, 58), 27, 123), 28, 34), 29, 101), 30, 34), 31, 58), 32, 123), 33, 125), 34, 125), 35, 125), 36, 125), 37, 125), 38, 125), 39, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 32), 10, 116), 11, 114), 12, 117), 13, 101), 14, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 109), 3, 105), 4, 110), 5, 105), 6, 102), 7, 121), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 32), 15, 34), 16, 115), 17, 111), 18, 117), 19, 114), 20, 99), 21, 101), 22, 77), 23, 97), 24, 112), 25, 115), 26, 34), 27, 58), 28, 102), 29, 97), 30, 108), 31, 115), 32, 101), 33, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 26), 0, 123), 1, 34), 2, 106), 3, 115), 4, 99), 5, 34), 6, 58), 7, 123), 8, 34), 9, 116), 10, 97), 11, 114), 12, 103), 13, 101), 14, 116), 15, 34), 16, 58), 17, 34), 18, 101), 19, 115), 20, 50), 21, 48), 22, 50), 23, 50), 24, 34), 25, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 92), 14, 120), 15, 34), 16, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 1), 14, 98), 15, 34), 16, 125);

fn run_all_tests(s:ints) -> ints =
  record_test(run_validate(load_t44(record_test(run_validate(load_t43(record_test(run_validate(load_t42(record_test(run_validate(load_t41(record_test(run_validate(load_t40(record_test(run_validate(load_t39(record_test(run_validate(load_t38(record_test(run_validate(load_t37(record_test(run_validate(load_t36(record_test(run_validate(load_t35(record_test(run_validate(load_t34(record_test(run_validate(load_t33(record_test(run_validate(load_t32(record_test(run_validate(load_t31(record_test(run_validate(load_t30(record_test(run_validate(load_t29(record_test(run_validate(load_t28(record_test(run_validate(load_t27(record_test(run_validate(load_t26(record_test(run_validate(load_t25(record_test(run_validate(load_t24(record_test(run_validate(load_t23(record_test(run_validate(load_t22(record_test(run_validate(load_t21(record_test(run_validate(load_t20(record_test(run_validate(load_t19(record_test(run_validate(load_t18(record_test(run_validate(load_t17(record_test(run_validate(load_t16(record_test(run_validate(load_t15(record_test(run_validate(load_t14(record_test(run_validate(load_t13(record_test(run_validate(load_t12(record_test(run_validate(load_t11(record_test(run_validate(load_t10(record_test(run_validate(load_t09(record_test(run_validate(load_t08(record_test(run_validate(load_t07(record_test(run_validate(load_t06(record_test(run_validate(load_t05(record_test(run_validate(load_t04(record_test(run_validate(load_t03(record_test(run_validate(load_t02(record_test(run_validate(load_t01(s)), 0, 1))), 1, 1))), 2, 1))), 3, 1))), 4, 1))), 5, 1))), 6, 1))), 7, 1))), 8, 1))), 9, 1))), 10, 1))), 11, 1))), 12, 1))), 13, 1))), 14, 1))), 15, 0))), 16, 0))), 17, 0))), 18, 0))), 19, 0))), 20, 0))), 21, 0))), 22, 0))), 23, 0))), 24, 0))), 25, 0))), 26, 0))), 27, 0))), 28, 0))), 29, 0))), 30, 0))), 31, 0))), 32, 0))), 33, 0))), 34, 0))), 35, 0))), 36, 0))), 37, 0))), 38, 0))), 39, 0))), 40, 0))), 41, 0))), 42, 0))), 43, 0);

fn sum_passes(s:ints, i:int, d:int) -> ints =
  let prev = rd(s, 4002) in
  let ok = rd(s, 3000 + i) in
  wr(s, 4002, prev + ok);

fn write_summary(s:ints) -> ints =
  let p = rd(s, 4002) in
  let tot = 44 in
  let fail = tot - p in
  let all_ok = (p == tot) ? 1 : 0 in
  wr(wr(wr(wr(wr(wr(wr(s,
    4000, all_ok),
    4001, tot),
    4003, fail),
    4004, 1),
    4005, 1),
    4006, 1),
    4007, 1398227794);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
