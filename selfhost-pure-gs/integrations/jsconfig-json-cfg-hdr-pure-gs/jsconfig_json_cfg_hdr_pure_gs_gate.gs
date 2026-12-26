// jsconfig-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc jsconfig.json validator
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
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 116) && (rd(s, 1027) == 101) && (rd(s, 1028) == 110) && (rd(s, 1029) == 100) && (rd(s, 1030) == 115)) ? 1 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 99) && (rd(s, 1025) == 111) && (rd(s, 1026) == 109) && (rd(s, 1027) == 112) && (rd(s, 1028) == 105) && (rd(s, 1029) == 108) && (rd(s, 1030) == 101) && (rd(s, 1031) == 114) && (rd(s, 1032) == 79) && (rd(s, 1033) == 112) && (rd(s, 1034) == 116) && (rd(s, 1035) == 105) && (rd(s, 1036) == 111) && (rd(s, 1037) == 110) && (rd(s, 1038) == 115)) ? 2 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101)) ? 3 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101)) ? 4 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 102) && (rd(s, 1025) == 105) && (rd(s, 1026) == 108) && (rd(s, 1027) == 101) && (rd(s, 1028) == 115)) ? 5 :
  ((rd(s, 2006) == 10) && (rd(s, 1024) == 114) && (rd(s, 1025) == 101) && (rd(s, 1026) == 102) && (rd(s, 1027) == 101) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 110) && (rd(s, 1031) == 99) && (rd(s, 1032) == 101) && (rd(s, 1033) == 115)) ? 6 :
  ((rd(s, 2006) == 12) && (rd(s, 1024) == 119) && (rd(s, 1025) == 97) && (rd(s, 1026) == 116) && (rd(s, 1027) == 99) && (rd(s, 1028) == 104) && (rd(s, 1029) == 79) && (rd(s, 1030) == 112) && (rd(s, 1031) == 116) && (rd(s, 1032) == 105) && (rd(s, 1033) == 111) && (rd(s, 1034) == 110) && (rd(s, 1035) == 115)) ? 7 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 116) && (rd(s, 1025) == 121) && (rd(s, 1026) == 112) && (rd(s, 1027) == 101) && (rd(s, 1028) == 65) && (rd(s, 1029) == 99) && (rd(s, 1030) == 113) && (rd(s, 1031) == 117) && (rd(s, 1032) == 105) && (rd(s, 1033) == 115) && (rd(s, 1034) == 105) && (rd(s, 1035) == 116) && (rd(s, 1036) == 105) && (rd(s, 1037) == 111) && (rd(s, 1038) == 110)) ? 8 :
  99;

// 1=str, 2=str_or_str_arr, 3=str_arr, 4=obj, 5=gen_arr (references)
fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 1) ? 2 :
  ((kid == 2) || (kid == 7) || (kid == 8)) ? 4 :
  (kid == 6) ? 5 :
  3;

fn key_bit_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 1) ? 2 :
  (kid == 2) ? 4 :
  (kid == 3) ? 8 :
  (kid == 4) ? 16 :
  (kid == 5) ? 32 :
  (kid == 6) ? 64 :
  (kid == 7) ? 128 :
  (kid == 8) ? 256 :
  0;

fn bit_set(mask:int, kid:int) -> int =
  let b = key_bit_of(kid) in
  (b == 0) ? 0 : (((mask / b) % 2) >= 1 ? 1 : 0);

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
  (sl == 0) ? set_err(s, (in_arr == 1) ? 15 : 9) :
  wr(wr(s, 2004, (in_arr == 1) ? 9 : 7), 2005, 0);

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

fn step_phase_4_arr(s:ints, c:int) -> ints =
  (c == 91) ? wr(wr(wr(wr(s, 2003, 2), 2004, 8), 2005, 0), 2012, 1) :
  set_err(s, 11);

fn step_phase_4_obj(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  set_err(s, 11);

fn step_phase_4_gen_arr(s:ints, c:int) -> ints =
  (c == 91) ? push_stack(wr(wr(s, 2004, 18), 2005, 0), 4) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_str(s, c) :
  (vk == 2) ? step_phase_4_str_or_arr(s, c) :
  (vk == 3) ? step_phase_4_arr(s, c) :
  (vk == 4) ? step_phase_4_obj(s, c) :
  step_phase_4_gen_arr(s, c);

fn step_phase_5(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_top_str(s) :
  store_str_char(s, c);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 51), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 106), 21, 115), 22, 111), 23, 110), 24, 46), 25, 115), 26, 99), 27, 104), 28, 101), 29, 109), 30, 97), 31, 115), 32, 116), 33, 111), 34, 114), 35, 101), 36, 46), 37, 111), 38, 114), 39, 103), 40, 47), 41, 106), 42, 115), 43, 99), 44, 111), 45, 110), 46, 102), 47, 105), 48, 103), 49, 34), 50, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 34), 12, 46), 13, 47), 14, 106), 15, 115), 16, 99), 17, 111), 18, 110), 19, 102), 20, 105), 21, 103), 22, 46), 23, 98), 24, 97), 25, 115), 26, 101), 27, 46), 28, 106), 29, 115), 30, 111), 31, 110), 32, 34), 33, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 43), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 46), 14, 47), 15, 98), 16, 97), 17, 115), 18, 101), 19, 46), 20, 106), 21, 115), 22, 111), 23, 110), 24, 34), 25, 44), 26, 34), 27, 46), 28, 47), 29, 115), 30, 116), 31, 114), 32, 105), 33, 99), 34, 116), 35, 46), 36, 106), 37, 115), 38, 111), 39, 110), 40, 34), 41, 93), 42, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 34), 21, 98), 22, 97), 23, 115), 24, 101), 25, 85), 26, 114), 27, 108), 28, 34), 29, 58), 30, 34), 31, 46), 32, 34), 33, 44), 34, 34), 35, 112), 36, 97), 37, 116), 38, 104), 39, 115), 40, 34), 41, 58), 42, 123), 43, 34), 44, 64), 45, 47), 46, 42), 47, 34), 48, 58), 49, 91), 50, 34), 51, 115), 52, 114), 53, 99), 54, 47), 55, 42), 56, 34), 57, 93), 58, 125), 59, 125), 60, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 115), 14, 114), 15, 99), 16, 47), 17, 42), 18, 42), 19, 47), 20, 42), 21, 34), 22, 93), 23, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 110), 14, 111), 15, 100), 16, 101), 17, 95), 18, 109), 19, 111), 20, 100), 21, 117), 22, 108), 23, 101), 24, 115), 25, 34), 26, 44), 27, 34), 28, 100), 29, 105), 30, 115), 31, 116), 32, 34), 33, 93), 34, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 91), 10, 34), 11, 115), 12, 114), 13, 99), 14, 47), 15, 105), 16, 110), 17, 100), 18, 101), 19, 120), 20, 46), 21, 106), 22, 115), 23, 34), 24, 44), 25, 34), 26, 115), 27, 114), 28, 99), 29, 47), 30, 101), 31, 110), 32, 118), 33, 46), 34, 100), 35, 46), 36, 116), 37, 115), 38, 34), 39, 93), 40, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 43), 0, 123), 1, 34), 2, 114), 3, 101), 4, 102), 5, 101), 6, 114), 7, 101), 8, 110), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 91), 15, 123), 16, 34), 17, 112), 18, 97), 19, 116), 20, 104), 21, 34), 22, 58), 23, 34), 24, 46), 25, 47), 26, 112), 27, 97), 28, 99), 29, 107), 30, 97), 31, 103), 32, 101), 33, 115), 34, 47), 35, 99), 36, 111), 37, 114), 38, 101), 39, 34), 40, 125), 41, 93), 42, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 44), 0, 123), 1, 34), 2, 119), 3, 97), 4, 116), 5, 99), 6, 104), 7, 79), 8, 112), 9, 116), 10, 105), 11, 111), 12, 110), 13, 115), 14, 34), 15, 58), 16, 123), 17, 34), 18, 119), 19, 97), 20, 116), 21, 99), 22, 104), 23, 70), 24, 105), 25, 108), 26, 101), 27, 34), 28, 58), 29, 34), 30, 117), 31, 115), 32, 101), 33, 70), 34, 115), 35, 69), 36, 118), 37, 101), 38, 110), 39, 116), 40, 115), 41, 34), 42, 125), 43, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 56), 0, 123), 1, 34), 2, 116), 3, 121), 4, 112), 5, 101), 6, 65), 7, 99), 8, 113), 9, 117), 10, 105), 11, 115), 12, 105), 13, 116), 14, 105), 15, 111), 16, 110), 17, 34), 18, 58), 19, 123), 20, 34), 21, 101), 22, 110), 23, 97), 24, 98), 25, 108), 26, 101), 27, 34), 28, 58), 29, 116), 30, 114), 31, 117), 32, 101), 33, 44), 34, 34), 35, 105), 36, 110), 37, 99), 38, 108), 39, 117), 40, 100), 41, 101), 42, 34), 43, 58), 44, 91), 45, 34), 46, 106), 47, 113), 48, 117), 49, 101), 50, 114), 51, 121), 52, 34), 53, 93), 54, 125), 55, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 54), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 93), 13, 44), 14, 34), 15, 101), 16, 120), 17, 99), 18, 108), 19, 117), 20, 100), 21, 101), 22, 34), 23, 58), 24, 91), 25, 93), 26, 44), 27, 34), 28, 102), 29, 105), 30, 108), 31, 101), 32, 115), 33, 34), 34, 58), 35, 91), 36, 93), 37, 44), 38, 34), 39, 114), 40, 101), 41, 102), 42, 101), 43, 114), 44, 101), 45, 110), 46, 99), 47, 101), 48, 115), 49, 34), 50, 58), 51, 91), 52, 93), 53, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 72), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 34), 21, 99), 22, 104), 23, 101), 24, 99), 25, 107), 26, 74), 27, 115), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 44), 35, 34), 36, 116), 37, 97), 38, 114), 39, 103), 40, 101), 41, 116), 42, 34), 43, 58), 44, 34), 45, 69), 46, 83), 47, 50), 48, 48), 49, 50), 50, 50), 51, 34), 52, 44), 53, 34), 54, 109), 55, 111), 56, 100), 57, 117), 58, 108), 59, 101), 60, 34), 61, 58), 62, 34), 63, 69), 64, 83), 65, 78), 66, 101), 67, 120), 68, 116), 69, 34), 70, 125), 71, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 125), 21, 44), 22, 34), 23, 119), 24, 97), 25, 116), 26, 99), 27, 104), 28, 79), 29, 112), 30, 116), 31, 105), 32, 111), 33, 110), 34, 115), 35, 34), 36, 58), 37, 123), 38, 125), 39, 44), 40, 34), 41, 116), 42, 121), 43, 112), 44, 101), 45, 65), 46, 99), 47, 113), 48, 117), 49, 105), 50, 115), 51, 105), 52, 116), 53, 105), 54, 111), 55, 110), 56, 34), 57, 58), 58, 123), 59, 125), 60, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 392), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 104), 17, 116), 18, 116), 19, 112), 20, 115), 21, 58), 22, 47), 23, 47), 24, 106), 25, 115), 26, 111), 27, 110), 28, 46), 29, 115), 30, 99), 31, 104), 32, 101), 33, 109), 34, 97), 35, 115), 36, 116), 37, 111), 38, 114), 39, 101), 40, 46), 41, 111), 42, 114), 43, 103), 44, 47), 45, 106), 46, 115), 47, 99), 48, 111), 49, 110), 50, 102), 51, 105), 52, 103), 53, 34), 54, 44), 55, 10), 56, 32), 57, 32), 58, 34), 59, 101), 60, 120), 61, 116), 62, 101), 63, 110), 64, 100), 65, 115), 66, 34), 67, 58), 68, 32), 69, 34), 70, 46), 71, 47), 72, 98), 73, 97), 74, 115), 75, 101), 76, 46), 77, 106), 78, 115), 79, 111), 80, 110), 81, 34), 82, 44), 83, 10), 84, 32), 85, 32), 86, 34), 87, 99), 88, 111), 89, 109), 90, 112), 91, 105), 92, 108), 93, 101), 94, 114), 95, 79), 96, 112), 97, 116), 98, 105), 99, 111), 100, 110), 101, 115), 102, 34), 103, 58), 104, 32), 105, 123), 106, 34), 107, 99), 108, 104), 109, 101), 110, 99), 111, 107), 112, 74), 113, 115), 114, 34), 115, 58), 116, 32), 117, 116), 118, 114), 119, 117), 120, 101), 121, 44), 122, 32), 123, 34), 124, 97), 125, 108), 126, 108), 127, 111), 128, 119), 129, 83), 130, 121), 131, 110), 132, 116), 133, 104), 134, 101), 135, 116), 136, 105), 137, 99), 138, 68), 139, 101), 140, 102), 141, 97), 142, 117), 143, 108), 144, 116), 145, 73), 146, 109), 147, 112), 148, 111), 149, 114), 150, 116), 151, 115), 152, 34), 153, 58), 154, 32), 155, 116), 156, 114), 157, 117), 158, 101), 159, 125), 160, 44), 161, 10), 162, 32), 163, 32), 164, 34), 165, 105), 166, 110), 167, 99), 168, 108), 169, 117), 170, 100), 171, 101), 172, 34), 173, 58), 174, 32), 175, 91), 176, 34), 177, 115), 178, 114), 179, 99), 180, 47), 181, 42), 182, 42), 183, 47), 184, 42), 185, 46), 186, 106), 187, 115), 188, 34), 189, 93), 190, 44), 191, 10), 192, 32), 193, 32), 194, 34), 195, 101), 196, 120), 197, 99), 198, 108), 199, 117), 200, 100), 201, 101), 202, 34), 203, 58), 204, 32), 205, 91), 206, 34), 207, 110), 208, 111), 209, 100), 210, 101), 211, 95), 212, 109), 213, 111), 214, 100), 215, 117), 216, 108), 217, 101), 218, 115), 219, 34), 220, 93), 221, 44), 222, 10), 223, 32), 224, 32), 225, 34), 226, 102), 227, 105), 228, 108), 229, 101), 230, 115), 231, 34), 232, 58), 233, 32), 234, 91), 235, 34), 236, 103), 237, 108), 238, 111), 239, 98), 240, 97), 241, 108), 242, 46), 243, 100), 244, 46), 245, 116), 246, 115), 247, 34), 248, 93), 249, 44), 250, 10), 251, 32), 252, 32), 253, 34), 254, 114), 255, 101), 256, 102), 257, 101), 258, 114), 259, 101), 260, 110), 261, 99), 262, 101), 263, 115), 264, 34), 265, 58), 266, 32), 267, 91), 268, 123), 269, 34), 270, 112), 271, 97), 272, 116), 273, 104), 274, 34), 275, 58), 276, 32), 277, 34), 278, 46), 279, 47), 280, 115), 281, 117), 282, 98), 283, 34), 284, 125), 285, 93), 286, 44), 287, 10), 288, 32), 289, 32), 290, 34), 291, 119), 292, 97), 293, 116), 294, 99), 295, 104), 296, 79), 297, 112), 298, 116), 299, 105), 300, 111), 301, 110), 302, 115), 303, 34), 304, 58), 305, 32), 306, 123), 307, 34), 308, 101), 309, 120), 310, 99), 311, 108), 312, 117), 313, 100), 314, 101), 315, 68), 316, 105), 317, 114), 318, 101), 319, 99), 320, 116), 321, 111), 322, 114), 323, 105), 324, 101), 325, 115), 326, 34), 327, 58), 328, 32), 329, 91), 330, 34), 331, 42), 332, 42), 333, 47), 334, 110), 335, 111), 336, 100), 337, 101), 338, 95), 339, 109), 340, 111), 341, 100), 342, 117), 343, 108), 344, 101), 345, 115), 346, 34), 347, 93), 348, 125), 349, 44), 350, 10), 351, 32), 352, 32), 353, 34), 354, 116), 355, 121), 356, 112), 357, 101), 358, 65), 359, 99), 360, 113), 361, 117), 362, 105), 363, 115), 364, 105), 365, 116), 366, 105), 367, 111), 368, 110), 369, 34), 370, 58), 371, 32), 372, 123), 373, 34), 374, 101), 375, 110), 376, 97), 377, 98), 378, 108), 379, 101), 380, 34), 381, 58), 382, 32), 383, 102), 384, 97), 385, 108), 386, 115), 387, 101), 388, 125), 389, 10), 390, 125), 391, 10);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 101), 17, 120), 18, 116), 19, 101), 20, 110), 21, 100), 22, 115), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 43), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 125), 21, 44), 22, 34), 23, 99), 24, 111), 25, 109), 26, 112), 27, 105), 28, 108), 29, 101), 30, 114), 31, 79), 32, 112), 33, 116), 34, 105), 35, 111), 36, 110), 37, 115), 38, 34), 39, 58), 40, 123), 41, 125), 42, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 97), 14, 34), 15, 93), 16, 44), 17, 34), 18, 105), 19, 110), 20, 99), 21, 108), 22, 117), 23, 100), 24, 101), 25, 34), 26, 58), 27, 91), 28, 34), 29, 98), 30, 34), 31, 93), 32, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 34), 12, 46), 13, 47), 14, 97), 15, 46), 16, 106), 17, 115), 18, 111), 19, 110), 20, 34), 21, 44), 22, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 115), 14, 114), 15, 99), 16, 47), 17, 42), 18, 34), 19, 44), 20, 93), 21, 44), 22, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 37), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 34), 21, 99), 22, 104), 23, 101), 24, 99), 25, 107), 26, 74), 27, 115), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 44), 35, 125), 36, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 32), 0, 123), 1, 34), 2, 114), 3, 101), 4, 102), 5, 101), 6, 114), 7, 101), 8, 110), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 91), 15, 123), 16, 34), 17, 112), 18, 97), 19, 116), 20, 104), 21, 34), 22, 58), 23, 34), 24, 46), 25, 47), 26, 97), 27, 34), 28, 44), 29, 125), 30, 93), 31, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 34), 14, 93), 15, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 91), 20, 93), 21, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 34), 12, 115), 13, 114), 14, 99), 15, 47), 16, 42), 17, 34), 18, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 49), 13, 50), 14, 51), 15, 93), 16, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 34), 14, 93), 15, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 91), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 93), 16, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 114), 3, 101), 4, 102), 5, 101), 6, 114), 7, 101), 8, 110), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 125), 16, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 119), 3, 97), 4, 116), 5, 99), 6, 104), 7, 79), 8, 112), 9, 116), 10, 105), 11, 111), 12, 110), 13, 115), 14, 34), 15, 58), 16, 34), 17, 102), 18, 97), 19, 115), 20, 116), 21, 34), 22, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 116), 3, 121), 4, 112), 5, 101), 6, 65), 7, 99), 8, 113), 9, 117), 10, 105), 11, 115), 12, 105), 13, 116), 14, 105), 15, 111), 16, 110), 17, 34), 18, 58), 19, 116), 20, 114), 21, 117), 22, 101), 23, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 52), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 112), 6, 105), 7, 108), 8, 101), 9, 114), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 34), 21, 97), 22, 34), 23, 58), 24, 123), 25, 34), 26, 98), 27, 34), 28, 58), 29, 123), 30, 34), 31, 99), 32, 34), 33, 58), 34, 123), 35, 34), 36, 100), 37, 34), 38, 58), 39, 123), 40, 34), 41, 101), 42, 34), 43, 58), 44, 123), 45, 125), 46, 125), 47, 125), 48, 125), 49, 125), 50, 125), 51, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 32), 11, 34), 12, 46), 13, 47), 14, 97), 15, 46), 16, 106), 17, 115), 18, 111), 19, 110), 20, 34), 21, 125);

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
    4007, 1246970695);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
