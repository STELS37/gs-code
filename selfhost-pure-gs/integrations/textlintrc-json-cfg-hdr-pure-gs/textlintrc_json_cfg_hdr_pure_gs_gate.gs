// textlintrc-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc textlint .textlintrc.json validator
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
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 112) && (rd(s, 1025) == 108) && (rd(s, 1026) == 117) && (rd(s, 1027) == 103) && (rd(s, 1028) == 105) && (rd(s, 1029) == 110) && (rd(s, 1030) == 115)) ? 1 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 102) && (rd(s, 1025) == 105) && (rd(s, 1026) == 108) && (rd(s, 1027) == 116) && (rd(s, 1028) == 101) && (rd(s, 1029) == 114) && (rd(s, 1030) == 115)) ? 2 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 114) && (rd(s, 1025) == 117) && (rd(s, 1026) == 108) && (rd(s, 1027) == 101) && (rd(s, 1028) == 115)) ? 3 :
  ((rd(s, 2006) == 14) && (rd(s, 1024) == 114) && (rd(s, 1025) == 117) && (rd(s, 1026) == 108) && (rd(s, 1027) == 101) && (rd(s, 1028) == 115) && (rd(s, 1029) == 68) && (rd(s, 1030) == 105) && (rd(s, 1031) == 114) && (rd(s, 1032) == 101) && (rd(s, 1033) == 99) && (rd(s, 1034) == 116) && (rd(s, 1035) == 111) && (rd(s, 1036) == 114) && (rd(s, 1037) == 121)) ? 4 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 112) && (rd(s, 1025) == 114) && (rd(s, 1026) == 101) && (rd(s, 1027) == 115) && (rd(s, 1028) == 101) && (rd(s, 1029) == 116)) ? 5 :
  ((rd(s, 2006) == 13) && (rd(s, 1024) == 102) && (rd(s, 1025) == 111) && (rd(s, 1026) == 114) && (rd(s, 1027) == 109) && (rd(s, 1028) == 97) && (rd(s, 1029) == 116) && (rd(s, 1030) == 116) && (rd(s, 1031) == 101) && (rd(s, 1032) == 114) && (rd(s, 1033) == 78) && (rd(s, 1034) == 97) && (rd(s, 1035) == 109) && (rd(s, 1036) == 101)) ? 6 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 99) && (rd(s, 1025) == 111) && (rd(s, 1026) == 108) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114)) ? 7 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 113) && (rd(s, 1025) == 117) && (rd(s, 1026) == 105) && (rd(s, 1027) == 101) && (rd(s, 1028) == 116)) ? 8 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 99) && (rd(s, 1025) == 97) && (rd(s, 1026) == 99) && (rd(s, 1027) == 104) && (rd(s, 1028) == 101)) ? 9 :
  99;

// 1=str ($schema/preset/formatterName), 2=str_or_arr (rulesDirectory),
// 4=obj (filters/rules), 7=bool (color/quiet/cache), 10=obj_or_arr (plugins)
fn val_kind_of(kid:int) -> int =
  ((kid == 0) || (kid == 5) || (kid == 6)) ? 1 :
  (kid == 1) ? 10 :
  ((kid == 2) || (kid == 3)) ? 4 :
  (kid == 4) ? 2 :
  7;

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
  (kid == 9) ? 512 :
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
  (sl == 0) ? set_err(s, 9) :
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
  (c == 91) ? push_stack(wr(wr(s, 2004, 18), 2005, 0), 4) :
  set_err(s, 11);

fn step_phase_4_obj(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 20), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 20), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_obj_or_arr(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  (c == 91) ? push_stack(wr(wr(s, 2004, 18), 2005, 0), 4) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_str(s, c) :
  (vk == 2) ? step_phase_4_str_or_arr(s, c) :
  (vk == 4) ? step_phase_4_obj(s, c) :
  (vk == 7) ? step_phase_4_bool(s, c) :
  step_phase_4_obj_or_arr(s, c);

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

fn step_phase_20(s:ints, c:int) -> ints =
  let lk = rd(s, 2010) in
  let lp = rd(s, 2011) in
  let ex = lit_expected(lk, lp) in
  let ll = lit_len(lk) in
  (c == ex) ? (
    ((lp + 1) == ll) ? wr(wr(s, 2004, 7), 2005, 0) : wr(s, 2011, lp + 1)
  ) : set_err(s, 12);

fn step_dispatch(s:ints, ph:int, c:int) -> ints =
  (ph == 0) ? step_phase_0(s, c) :
  (ph == 1) ? step_phase_1(s, c) :
  (ph == 2) ? step_phase_2(s, c) :
  (ph == 3) ? step_phase_3(s, c) :
  (ph == 4) ? step_phase_4(s, c) :
  (ph == 5) ? step_phase_5(s, c) :
  (ph == 7) ? step_phase_7(s, c) :
  (ph == 10) ? step_phase_10(s, c) :
  (ph == 11) ? step_phase_11(s, c) :
  (ph == 12) ? step_phase_12(s, c) :
  (ph == 13) ? step_phase_13(s, c) :
  (ph == 14) ? step_phase_14(s, c) :
  (ph == 15) ? step_phase_15(s, c) :
  (ph == 16) ? step_phase_16(s, c) :
  (ph == 17) ? step_phase_17(s, c) :
  (ph == 18) ? step_phase_18(s, c) :
  (ph == 19) ? step_phase_19(s, c) :
  (ph == 20) ? step_phase_20(s, c) :
  set_err(s, 19);

fn step_one_char(s:ints, idx:int, dummy:int) -> ints =
  let err = rd(s, 2000) in
  let n = rd(s, 2013) in
  let ph = rd(s, 2004) in
  let c = rd(s, idx) in
  (err != 0) ? s :
  (idx >= n) ? s :
  (is_bad_outside_ctrl(c) == 1) ? set_err(s, 1) :
  step_dispatch(s, ph, c);

fn reset_parser(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0), 2009, 0), 2010, 0), 2011, 0), 2012, 0), 2014, 0);

fn finalize_parse(s:ints) -> ints =
  let ok = ((rd(s, 2000) == 0) && (rd(s, 2001) == 1) && (rd(s, 2002) == 1) && (rd(s, 2003) == 0) && (rd(s, 2004) == 19)) ? 1 : 0 in
  wr(s, 2015, ok);

fn run_validate(s:ints) -> ints =
  let s1 = reset_parser(s) in
  let s2 = iterate(step_one_char, 320, s1, 0) in
  finalize_parse(s2);

fn record_test(s:ints, idx:int, exp:int) -> ints =
  let ok = rd(s, 2015) in
  let pass = (ok == exp) ? 1 : 0 in
  wr(s, 3000 + idx, pass);

fn load_t01(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 123), 1, 125);

fn load_t02(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 58), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 106), 21, 115), 22, 111), 23, 110), 24, 46), 25, 115), 26, 99), 27, 104), 28, 101), 29, 109), 30, 97), 31, 115), 32, 116), 33, 111), 34, 114), 35, 101), 36, 46), 37, 111), 38, 114), 39, 103), 40, 47), 41, 116), 42, 101), 43, 120), 44, 116), 45, 108), 46, 105), 47, 110), 48, 116), 49, 114), 50, 99), 51, 46), 52, 106), 53, 115), 54, 111), 55, 110), 56, 34), 57, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 42), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 123), 12, 34), 13, 109), 14, 97), 15, 114), 16, 107), 17, 100), 18, 111), 19, 119), 20, 110), 21, 34), 22, 58), 23, 116), 24, 114), 25, 117), 26, 101), 27, 44), 28, 34), 29, 104), 30, 116), 31, 109), 32, 108), 33, 34), 34, 58), 35, 102), 36, 97), 37, 108), 38, 115), 39, 101), 40, 125), 41, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 32), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 109), 14, 97), 15, 114), 16, 107), 17, 100), 18, 111), 19, 119), 20, 110), 21, 34), 22, 44), 23, 34), 24, 108), 25, 97), 26, 116), 27, 101), 28, 120), 29, 34), 30, 93), 31, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 123), 12, 34), 13, 99), 14, 111), 15, 109), 16, 109), 17, 101), 18, 110), 19, 116), 20, 115), 21, 34), 22, 58), 23, 116), 24, 114), 25, 117), 26, 101), 27, 125), 28, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 123), 10, 125), 11, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 48), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 123), 10, 34), 11, 110), 12, 111), 13, 45), 14, 116), 15, 111), 16, 100), 17, 111), 18, 34), 19, 58), 20, 116), 21, 114), 22, 117), 23, 101), 24, 44), 25, 34), 26, 109), 27, 97), 28, 120), 29, 45), 30, 99), 31, 111), 32, 109), 33, 109), 34, 97), 35, 34), 36, 58), 37, 123), 38, 34), 39, 109), 40, 97), 41, 120), 42, 34), 43, 58), 44, 51), 45, 125), 46, 125), 47, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 68), 8, 105), 9, 114), 10, 101), 11, 99), 12, 116), 13, 111), 14, 114), 15, 121), 16, 34), 17, 58), 18, 34), 19, 46), 20, 47), 21, 114), 22, 117), 23, 108), 24, 101), 25, 115), 26, 34), 27, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 68), 8, 105), 9, 114), 10, 101), 11, 99), 12, 116), 13, 111), 14, 114), 15, 121), 16, 34), 17, 58), 18, 91), 19, 34), 20, 46), 21, 47), 22, 114), 23, 49), 24, 34), 25, 44), 26, 34), 27, 46), 28, 47), 29, 114), 30, 50), 31, 34), 32, 93), 33, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 116), 8, 34), 9, 58), 10, 34), 11, 112), 12, 114), 13, 101), 14, 115), 15, 101), 16, 116), 17, 45), 18, 106), 19, 97), 20, 45), 21, 116), 22, 101), 23, 99), 24, 104), 25, 110), 26, 105), 27, 99), 28, 97), 29, 108), 30, 45), 31, 119), 32, 114), 33, 105), 34, 116), 35, 105), 36, 110), 37, 103), 38, 34), 39, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 102), 3, 111), 4, 114), 5, 109), 6, 97), 7, 116), 8, 116), 9, 101), 10, 114), 11, 78), 12, 97), 13, 109), 14, 101), 15, 34), 16, 58), 17, 34), 18, 115), 19, 116), 20, 121), 21, 108), 22, 105), 23, 115), 24, 104), 25, 34), 26, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 99), 3, 111), 4, 108), 5, 111), 6, 114), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 113), 3, 117), 4, 105), 5, 101), 6, 116), 7, 34), 8, 58), 9, 102), 10, 97), 11, 108), 12, 115), 13, 101), 14, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 99), 3, 97), 4, 99), 5, 104), 6, 101), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 42), 0, 123), 1, 34), 2, 99), 3, 111), 4, 108), 5, 111), 6, 114), 7, 34), 8, 58), 9, 102), 10, 97), 11, 108), 12, 115), 13, 101), 14, 44), 15, 34), 16, 113), 17, 117), 18, 105), 19, 101), 20, 116), 21, 34), 22, 58), 23, 116), 24, 114), 25, 117), 26, 101), 27, 44), 28, 34), 29, 99), 30, 97), 31, 99), 32, 104), 33, 101), 34, 34), 35, 58), 36, 102), 37, 97), 38, 108), 39, 115), 40, 101), 41, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 268), 0, 32), 1, 123), 2, 10), 3, 32), 4, 32), 5, 34), 6, 36), 7, 115), 8, 99), 9, 104), 10, 101), 11, 109), 12, 97), 13, 34), 14, 58), 15, 32), 16, 34), 17, 104), 18, 116), 19, 116), 20, 112), 21, 115), 22, 58), 23, 47), 24, 47), 25, 116), 26, 101), 27, 120), 28, 116), 29, 108), 30, 105), 31, 110), 32, 116), 33, 46), 34, 100), 35, 101), 36, 118), 37, 47), 38, 115), 39, 34), 40, 44), 41, 10), 42, 32), 43, 32), 44, 34), 45, 112), 46, 108), 47, 117), 48, 103), 49, 105), 50, 110), 51, 115), 52, 34), 53, 58), 54, 32), 55, 91), 56, 34), 57, 109), 58, 97), 59, 114), 60, 107), 61, 100), 62, 111), 63, 119), 64, 110), 65, 34), 66, 93), 67, 44), 68, 10), 69, 32), 70, 32), 71, 34), 72, 102), 73, 105), 74, 108), 75, 116), 76, 101), 77, 114), 78, 115), 79, 34), 80, 58), 81, 32), 82, 123), 83, 34), 84, 99), 85, 111), 86, 109), 87, 109), 88, 101), 89, 110), 90, 116), 91, 115), 92, 34), 93, 58), 94, 32), 95, 116), 96, 114), 97, 117), 98, 101), 99, 125), 100, 44), 101, 10), 102, 32), 103, 32), 104, 34), 105, 114), 106, 117), 107, 108), 108, 101), 109, 115), 110, 34), 111, 58), 112, 32), 113, 123), 114, 34), 115, 110), 116, 111), 117, 45), 118, 116), 119, 111), 120, 100), 121, 111), 122, 34), 123, 58), 124, 32), 125, 116), 126, 114), 127, 117), 128, 101), 129, 125), 130, 44), 131, 10), 132, 32), 133, 32), 134, 34), 135, 114), 136, 117), 137, 108), 138, 101), 139, 115), 140, 68), 141, 105), 142, 114), 143, 101), 144, 99), 145, 116), 146, 111), 147, 114), 148, 121), 149, 34), 150, 58), 151, 32), 152, 34), 153, 46), 154, 47), 155, 114), 156, 117), 157, 108), 158, 101), 159, 115), 160, 34), 161, 44), 162, 10), 163, 32), 164, 32), 165, 34), 166, 112), 167, 114), 168, 101), 169, 115), 170, 101), 171, 116), 172, 34), 173, 58), 174, 32), 175, 34), 176, 106), 177, 116), 178, 102), 179, 45), 180, 115), 181, 116), 182, 121), 183, 108), 184, 101), 185, 34), 186, 44), 187, 10), 188, 32), 189, 32), 190, 34), 191, 102), 192, 111), 193, 114), 194, 109), 195, 97), 196, 116), 197, 116), 198, 101), 199, 114), 200, 78), 201, 97), 202, 109), 203, 101), 204, 34), 205, 58), 206, 32), 207, 34), 208, 106), 209, 115), 210, 111), 211, 110), 212, 34), 213, 44), 214, 10), 215, 32), 216, 32), 217, 34), 218, 99), 219, 111), 220, 108), 221, 111), 222, 114), 223, 34), 224, 58), 225, 32), 226, 116), 227, 114), 228, 117), 229, 101), 230, 44), 231, 10), 232, 32), 233, 32), 234, 34), 235, 113), 236, 117), 237, 105), 238, 101), 239, 116), 240, 34), 241, 58), 242, 32), 243, 102), 244, 97), 245, 108), 246, 115), 247, 101), 248, 44), 249, 10), 250, 32), 251, 32), 252, 34), 253, 99), 254, 97), 255, 99), 256, 104), 257, 101), 258, 34), 259, 58), 260, 32), 261, 116), 262, 114), 263, 117), 264, 101), 265, 10), 266, 125), 267, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 10), 0, 34), 1, 116), 2, 101), 3, 120), 4, 116), 5, 108), 6, 105), 7, 110), 8, 116), 9, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(s, 2013, 1), 0, 57);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 125), 2, 120);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 123), 10, 125), 11, 44), 12, 34), 13, 114), 14, 117), 15, 108), 16, 101), 17, 115), 18, 34), 19, 58), 20, 123), 21, 34), 22, 97), 23, 34), 24, 58), 25, 116), 26, 114), 27, 117), 28, 101), 29, 125), 30, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 99), 3, 97), 4, 99), 5, 104), 6, 101), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 34), 15, 99), 16, 97), 17, 99), 18, 104), 19, 101), 20, 34), 21, 58), 22, 102), 23, 97), 24, 108), 25, 115), 26, 101), 27, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 34), 12, 109), 13, 97), 14, 114), 15, 107), 16, 100), 17, 111), 18, 119), 19, 110), 20, 34), 21, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 91), 10, 93), 11, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 34), 10, 97), 11, 108), 12, 108), 13, 34), 14, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 68), 8, 105), 9, 114), 10, 101), 11, 99), 12, 116), 13, 111), 14, 114), 15, 121), 16, 34), 17, 58), 18, 52), 19, 50), 20, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 68), 8, 105), 9, 114), 10, 101), 11, 99), 12, 116), 13, 111), 14, 114), 15, 121), 16, 34), 17, 58), 18, 34), 19, 34), 20, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 116), 8, 34), 9, 58), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 102), 3, 111), 4, 114), 5, 109), 6, 97), 7, 116), 8, 116), 9, 101), 10, 114), 11, 78), 12, 97), 13, 109), 14, 101), 15, 34), 16, 58), 17, 91), 18, 93), 19, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 99), 3, 111), 4, 108), 5, 111), 6, 114), 7, 34), 8, 58), 9, 34), 10, 121), 11, 101), 12, 115), 13, 34), 14, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 113), 3, 117), 4, 105), 5, 101), 6, 116), 7, 34), 8, 58), 9, 49), 10, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 99), 3, 97), 4, 99), 5, 104), 6, 101), 7, 34), 8, 58), 9, 110), 10, 117), 11, 108), 12, 108), 13, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 99), 3, 111), 4, 108), 5, 111), 6, 114), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 114), 3, 117), 4, 108), 5, 101), 6, 115), 7, 34), 8, 58), 9, 123), 10, 34), 11, 97), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 44), 19, 125), 20, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 92), 14, 120), 15, 98), 16, 34), 17, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 116), 8, 34), 9, 58), 10, 34), 11, 97), 12, 1), 13, 98), 14, 34), 15, 125);

fn run_all_tests(s:ints) -> ints =
  record_test(run_validate(load_t44(record_test(run_validate(load_t43(record_test(run_validate(load_t42(record_test(run_validate(load_t41(record_test(run_validate(load_t40(record_test(run_validate(load_t39(record_test(run_validate(load_t38(record_test(run_validate(load_t37(record_test(run_validate(load_t36(record_test(run_validate(load_t35(record_test(run_validate(load_t34(record_test(run_validate(load_t33(record_test(run_validate(load_t32(record_test(run_validate(load_t31(record_test(run_validate(load_t30(record_test(run_validate(load_t29(record_test(run_validate(load_t28(record_test(run_validate(load_t27(record_test(run_validate(load_t26(record_test(run_validate(load_t25(record_test(run_validate(load_t24(record_test(run_validate(load_t23(record_test(run_validate(load_t22(record_test(run_validate(load_t21(record_test(run_validate(load_t20(record_test(run_validate(load_t19(record_test(run_validate(load_t18(record_test(run_validate(load_t17(record_test(run_validate(load_t16(record_test(run_validate(load_t15(record_test(run_validate(load_t14(record_test(run_validate(load_t13(record_test(run_validate(load_t12(record_test(run_validate(load_t11(record_test(run_validate(load_t10(record_test(run_validate(load_t09(record_test(run_validate(load_t08(record_test(run_validate(load_t07(record_test(run_validate(load_t06(record_test(run_validate(load_t05(record_test(run_validate(load_t04(record_test(run_validate(load_t03(record_test(run_validate(load_t02(record_test(run_validate(load_t01(s)), 0, 1))), 1, 1))), 2, 1))), 3, 1))), 4, 1))), 5, 1))), 6, 1))), 7, 1))), 8, 1))), 9, 1))), 10, 1))), 11, 1))), 12, 1))), 13, 1))), 14, 1))), 15, 1))), 16, 0))), 17, 0))), 18, 0))), 19, 0))), 20, 0))), 21, 0))), 22, 0))), 23, 0))), 24, 0))), 25, 0))), 26, 0))), 27, 0))), 28, 0))), 29, 0))), 30, 0))), 31, 0))), 32, 0))), 33, 0))), 34, 0))), 35, 0))), 36, 0))), 37, 0))), 38, 0))), 39, 0))), 40, 0))), 41, 0))), 42, 0))), 43, 0);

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
    4007, 1415072852);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
