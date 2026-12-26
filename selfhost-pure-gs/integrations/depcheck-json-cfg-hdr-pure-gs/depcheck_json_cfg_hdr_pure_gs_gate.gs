// depcheck-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Depcheck .depcheckrc.json validator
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
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 115)) ? 1 :
  ((rd(s, 2006) == 10) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 68) && (rd(s, 1031) == 105) && (rd(s, 1032) == 114) && (rd(s, 1033) == 115)) ? 2 :
  ((rd(s, 2006) == 14) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 80) && (rd(s, 1031) == 97) && (rd(s, 1032) == 116) && (rd(s, 1033) == 116) && (rd(s, 1034) == 101) && (rd(s, 1035) == 114) && (rd(s, 1036) == 110) && (rd(s, 1037) == 115)) ? 3 :
  ((rd(s, 2006) == 13) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 77) && (rd(s, 1031) == 97) && (rd(s, 1032) == 116) && (rd(s, 1033) == 99) && (rd(s, 1034) == 104) && (rd(s, 1035) == 101) && (rd(s, 1036) == 115)) ? 4 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 112) && (rd(s, 1025) == 97) && (rd(s, 1026) == 114) && (rd(s, 1027) == 115) && (rd(s, 1028) == 101) && (rd(s, 1029) == 114) && (rd(s, 1030) == 115)) ? 5 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 116) && (rd(s, 1027) == 101) && (rd(s, 1028) == 99) && (rd(s, 1029) == 116) && (rd(s, 1030) == 111) && (rd(s, 1031) == 114) && (rd(s, 1032) == 115)) ? 6 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 115) && (rd(s, 1025) == 112) && (rd(s, 1026) == 101) && (rd(s, 1027) == 99) && (rd(s, 1028) == 105) && (rd(s, 1029) == 97) && (rd(s, 1030) == 108) && (rd(s, 1031) == 115)) ? 7 :
  ((rd(s, 2006) == 11) && (rd(s, 1024) == 115) && (rd(s, 1025) == 107) && (rd(s, 1026) == 105) && (rd(s, 1027) == 112) && (rd(s, 1028) == 77) && (rd(s, 1029) == 105) && (rd(s, 1030) == 115) && (rd(s, 1031) == 115) && (rd(s, 1032) == 105) && (rd(s, 1033) == 110) && (rd(s, 1034) == 103)) ? 8 :
  99;

// 1=str ($schema), 4=obj (parsers), 5=arr (ignores/ignoreDirs/ignorePatterns/ignoreMatches/detectors/specials), 7=bool (skipMissing)
fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 5) ? 4 :
  (kid == 8) ? 7 :
  5;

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

fn step_phase_4_obj(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  set_err(s, 11);

fn step_phase_4_gen_arr(s:ints, c:int) -> ints =
  (c == 91) ? push_stack(wr(wr(s, 2004, 18), 2005, 0), 4) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 20), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 20), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_str(s, c) :
  (vk == 4) ? step_phase_4_obj(s, c) :
  (vk == 5) ? step_phase_4_gen_arr(s, c) :
  step_phase_4_bool(s, c);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 58), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 106), 21, 115), 22, 111), 23, 110), 24, 46), 25, 115), 26, 99), 27, 104), 28, 101), 29, 109), 30, 97), 31, 115), 32, 116), 33, 111), 34, 114), 35, 101), 36, 46), 37, 111), 38, 114), 39, 103), 40, 47), 41, 100), 42, 101), 43, 112), 44, 99), 45, 104), 46, 101), 47, 99), 48, 107), 49, 114), 50, 99), 51, 46), 52, 106), 53, 115), 54, 111), 55, 110), 56, 34), 57, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 44), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 101), 14, 115), 15, 108), 16, 105), 17, 110), 18, 116), 19, 34), 20, 44), 21, 34), 22, 112), 23, 114), 24, 101), 25, 116), 26, 116), 27, 105), 28, 101), 29, 114), 30, 34), 31, 44), 32, 34), 33, 64), 34, 116), 35, 121), 36, 112), 37, 101), 38, 115), 39, 47), 40, 42), 41, 34), 42, 93), 43, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 68), 9, 105), 10, 114), 11, 115), 12, 34), 13, 58), 14, 91), 15, 34), 16, 100), 17, 105), 18, 115), 19, 116), 20, 34), 21, 44), 22, 34), 23, 98), 24, 117), 25, 105), 26, 108), 27, 100), 28, 34), 29, 44), 30, 34), 31, 110), 32, 111), 33, 100), 34, 101), 35, 95), 36, 109), 37, 111), 38, 100), 39, 117), 40, 108), 41, 101), 42, 115), 43, 34), 44, 93), 45, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 42), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 80), 9, 97), 10, 116), 11, 116), 12, 101), 13, 114), 14, 110), 15, 115), 16, 34), 17, 58), 18, 91), 19, 34), 20, 115), 21, 97), 22, 110), 23, 100), 24, 98), 25, 111), 26, 120), 27, 34), 28, 44), 29, 34), 30, 42), 31, 46), 32, 116), 33, 101), 34, 115), 35, 116), 36, 46), 37, 106), 38, 115), 39, 34), 40, 93), 41, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 77), 9, 97), 10, 116), 11, 99), 12, 104), 13, 101), 14, 115), 15, 34), 16, 58), 17, 91), 18, 34), 19, 101), 20, 115), 21, 108), 22, 105), 23, 110), 24, 116), 25, 45), 26, 42), 27, 34), 28, 44), 29, 34), 30, 64), 31, 98), 32, 97), 33, 98), 34, 101), 35, 108), 36, 47), 37, 42), 38, 34), 39, 93), 40, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 97), 4, 114), 5, 115), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 123), 12, 125), 13, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 112), 3, 97), 4, 114), 5, 115), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 123), 12, 34), 13, 42), 14, 46), 15, 106), 16, 115), 17, 34), 18, 58), 19, 34), 20, 101), 21, 115), 22, 54), 23, 34), 24, 44), 25, 34), 26, 42), 27, 46), 28, 116), 29, 115), 30, 34), 31, 58), 32, 34), 33, 116), 34, 121), 35, 112), 36, 101), 37, 115), 38, 99), 39, 114), 40, 105), 41, 112), 42, 116), 43, 34), 44, 125), 45, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 59), 0, 123), 1, 34), 2, 100), 3, 101), 4, 116), 5, 101), 6, 99), 7, 116), 8, 111), 9, 114), 10, 115), 11, 34), 12, 58), 13, 91), 14, 34), 15, 114), 16, 101), 17, 113), 18, 117), 19, 105), 20, 114), 21, 101), 22, 67), 23, 97), 24, 108), 25, 108), 26, 69), 27, 120), 28, 112), 29, 114), 30, 101), 31, 115), 32, 115), 33, 105), 34, 111), 35, 110), 36, 34), 37, 44), 38, 34), 39, 105), 40, 109), 41, 112), 42, 111), 43, 114), 44, 116), 45, 68), 46, 101), 47, 99), 48, 108), 49, 97), 50, 114), 51, 97), 52, 116), 53, 105), 54, 111), 55, 110), 56, 34), 57, 93), 58, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 115), 3, 112), 4, 101), 5, 99), 6, 105), 7, 97), 8, 108), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 101), 15, 115), 16, 108), 17, 105), 18, 110), 19, 116), 20, 34), 21, 44), 22, 34), 23, 106), 24, 101), 25, 115), 26, 116), 27, 34), 28, 44), 29, 34), 30, 119), 31, 101), 32, 98), 33, 112), 34, 97), 35, 99), 36, 107), 37, 34), 38, 93), 39, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 115), 3, 107), 4, 105), 5, 112), 6, 77), 7, 105), 8, 115), 9, 115), 10, 105), 11, 110), 12, 103), 13, 34), 14, 58), 15, 116), 16, 114), 17, 117), 18, 101), 19, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 115), 3, 107), 4, 105), 5, 112), 6, 77), 7, 105), 8, 115), 9, 115), 10, 105), 11, 110), 12, 103), 13, 34), 14, 58), 15, 102), 16, 97), 17, 108), 18, 115), 19, 101), 20, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 67), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 116), 14, 121), 15, 112), 16, 101), 17, 115), 18, 99), 19, 114), 20, 105), 21, 112), 22, 116), 23, 34), 24, 93), 25, 44), 26, 34), 27, 105), 28, 103), 29, 110), 30, 111), 31, 114), 32, 101), 33, 68), 34, 105), 35, 114), 36, 115), 37, 34), 38, 58), 39, 91), 40, 34), 41, 100), 42, 105), 43, 115), 44, 116), 45, 34), 46, 93), 47, 44), 48, 34), 49, 115), 50, 107), 51, 105), 52, 112), 53, 77), 54, 105), 55, 115), 56, 115), 57, 105), 58, 110), 59, 103), 60, 34), 61, 58), 62, 116), 63, 114), 64, 117), 65, 101), 66, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 112), 3, 97), 4, 114), 5, 115), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 123), 12, 34), 13, 42), 14, 46), 15, 109), 16, 106), 17, 115), 18, 34), 19, 58), 20, 34), 21, 101), 22, 115), 23, 54), 24, 34), 25, 125), 26, 44), 27, 34), 28, 115), 29, 112), 30, 101), 31, 99), 32, 105), 33, 97), 34, 108), 35, 115), 36, 34), 37, 58), 38, 91), 39, 34), 40, 98), 41, 105), 42, 110), 43, 34), 44, 93), 45, 44), 46, 34), 47, 100), 48, 101), 49, 116), 50, 101), 51, 99), 52, 116), 53, 111), 54, 114), 55, 115), 56, 34), 57, 58), 58, 91), 59, 93), 60, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 281), 0, 32), 1, 123), 2, 10), 3, 32), 4, 32), 5, 34), 6, 36), 7, 115), 8, 99), 9, 104), 10, 101), 11, 109), 12, 97), 13, 34), 14, 58), 15, 32), 16, 34), 17, 104), 18, 116), 19, 116), 20, 112), 21, 115), 22, 58), 23, 47), 24, 47), 25, 100), 26, 101), 27, 112), 28, 99), 29, 104), 30, 101), 31, 99), 32, 107), 33, 46), 34, 100), 35, 101), 36, 118), 37, 47), 38, 115), 39, 34), 40, 44), 41, 10), 42, 32), 43, 32), 44, 34), 45, 105), 46, 103), 47, 110), 48, 111), 49, 114), 50, 101), 51, 115), 52, 34), 53, 58), 54, 32), 55, 91), 56, 34), 57, 101), 58, 115), 59, 108), 60, 105), 61, 110), 62, 116), 63, 34), 64, 93), 65, 44), 66, 10), 67, 32), 68, 32), 69, 34), 70, 105), 71, 103), 72, 110), 73, 111), 74, 114), 75, 101), 76, 68), 77, 105), 78, 114), 79, 115), 80, 34), 81, 58), 82, 32), 83, 91), 84, 34), 85, 100), 86, 105), 87, 115), 88, 116), 89, 34), 90, 93), 91, 44), 92, 10), 93, 32), 94, 32), 95, 34), 96, 105), 97, 103), 98, 110), 99, 111), 100, 114), 101, 101), 102, 80), 103, 97), 104, 116), 105, 116), 106, 101), 107, 114), 108, 110), 109, 115), 110, 34), 111, 58), 112, 32), 113, 91), 114, 34), 115, 116), 116, 109), 117, 112), 118, 34), 119, 93), 120, 44), 121, 10), 122, 32), 123, 32), 124, 34), 125, 105), 126, 103), 127, 110), 128, 111), 129, 114), 130, 101), 131, 77), 132, 97), 133, 116), 134, 99), 135, 104), 136, 101), 137, 115), 138, 34), 139, 58), 140, 32), 141, 91), 142, 34), 143, 64), 144, 116), 145, 121), 146, 112), 147, 101), 148, 115), 149, 47), 150, 42), 151, 34), 152, 93), 153, 44), 154, 10), 155, 32), 156, 32), 157, 34), 158, 112), 159, 97), 160, 114), 161, 115), 162, 101), 163, 114), 164, 115), 165, 34), 166, 58), 167, 32), 168, 123), 169, 34), 170, 42), 171, 46), 172, 116), 173, 115), 174, 34), 175, 58), 176, 32), 177, 34), 178, 116), 179, 121), 180, 112), 181, 101), 182, 115), 183, 99), 184, 114), 185, 105), 186, 112), 187, 116), 188, 34), 189, 125), 190, 44), 191, 10), 192, 32), 193, 32), 194, 34), 195, 100), 196, 101), 197, 116), 198, 101), 199, 99), 200, 116), 201, 111), 202, 114), 203, 115), 204, 34), 205, 58), 206, 32), 207, 91), 208, 34), 209, 105), 210, 109), 211, 112), 212, 111), 213, 114), 214, 116), 215, 68), 216, 101), 217, 99), 218, 108), 219, 97), 220, 114), 221, 97), 222, 116), 223, 105), 224, 111), 225, 110), 226, 34), 227, 93), 228, 44), 229, 10), 230, 32), 231, 32), 232, 34), 233, 115), 234, 112), 235, 101), 236, 99), 237, 105), 238, 97), 239, 108), 240, 115), 241, 34), 242, 58), 243, 32), 244, 91), 245, 34), 246, 101), 247, 115), 248, 108), 249, 105), 250, 110), 251, 116), 252, 34), 253, 93), 254, 44), 255, 10), 256, 32), 257, 32), 258, 34), 259, 115), 260, 107), 261, 105), 262, 112), 263, 77), 264, 105), 265, 115), 266, 115), 267, 105), 268, 110), 269, 103), 270, 34), 271, 58), 272, 32), 273, 102), 274, 97), 275, 108), 276, 115), 277, 101), 278, 10), 279, 125), 280, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 10), 0, 34), 1, 100), 2, 101), 3, 112), 4, 99), 5, 104), 6, 101), 7, 99), 8, 107), 9, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(s, 2013, 1), 0, 53);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 125), 2, 120);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 91), 12, 93), 13, 44), 14, 34), 15, 105), 16, 103), 17, 110), 18, 111), 19, 114), 20, 101), 21, 115), 22, 34), 23, 58), 24, 91), 25, 34), 26, 97), 27, 34), 28, 93), 29, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 115), 3, 107), 4, 105), 5, 112), 6, 77), 7, 105), 8, 115), 9, 115), 10, 105), 11, 110), 12, 103), 13, 34), 14, 58), 15, 116), 16, 114), 17, 117), 18, 101), 19, 44), 20, 34), 21, 115), 22, 107), 23, 105), 24, 112), 25, 77), 26, 105), 27, 115), 28, 115), 29, 105), 30, 110), 31, 103), 32, 34), 33, 58), 34, 102), 35, 97), 36, 108), 37, 115), 38, 101), 39, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 34), 12, 101), 13, 115), 14, 108), 15, 105), 16, 110), 17, 116), 18, 34), 19, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 123), 12, 125), 13, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 68), 9, 105), 10, 114), 11, 115), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 80), 9, 97), 10, 116), 11, 116), 12, 101), 13, 114), 14, 110), 15, 115), 16, 34), 17, 58), 18, 34), 19, 100), 20, 105), 21, 115), 22, 116), 23, 34), 24, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 77), 9, 97), 10, 116), 11, 99), 12, 104), 13, 101), 14, 115), 15, 34), 16, 58), 17, 123), 18, 125), 19, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 97), 4, 114), 5, 115), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 112), 3, 97), 4, 114), 5, 115), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 34), 12, 101), 13, 115), 14, 54), 15, 34), 16, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 100), 3, 101), 4, 116), 5, 101), 6, 99), 7, 116), 8, 111), 9, 114), 10, 115), 11, 34), 12, 58), 13, 123), 14, 125), 15, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 115), 3, 112), 4, 101), 5, 99), 6, 105), 7, 97), 8, 108), 9, 115), 10, 34), 11, 58), 12, 49), 13, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 115), 3, 107), 4, 105), 5, 112), 6, 77), 7, 105), 8, 115), 9, 115), 10, 105), 11, 110), 12, 103), 13, 34), 14, 58), 15, 34), 16, 116), 17, 114), 18, 117), 19, 101), 20, 34), 21, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 115), 3, 107), 4, 105), 5, 112), 6, 77), 7, 105), 8, 115), 9, 115), 10, 105), 11, 110), 12, 103), 13, 34), 14, 58), 15, 48), 16, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 115), 3, 107), 4, 105), 5, 112), 6, 77), 7, 105), 8, 115), 9, 115), 10, 105), 11, 110), 12, 103), 13, 34), 14, 58), 15, 116), 16, 114), 17, 117), 18, 101), 19, 44), 20, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 97), 14, 34), 15, 44), 16, 93), 17, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 112), 3, 97), 4, 114), 5, 115), 6, 101), 7, 114), 8, 115), 9, 34), 10, 58), 11, 123), 12, 34), 13, 42), 14, 46), 15, 106), 16, 115), 17, 34), 18, 58), 19, 34), 20, 101), 21, 115), 22, 54), 23, 34), 24, 44), 25, 125), 26, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 92), 14, 120), 15, 98), 16, 34), 17, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 1), 14, 98), 15, 34), 16, 125);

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
    4007, 1146110795);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
