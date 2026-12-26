// releaserc-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc semantic-release .releaserc.json validator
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
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 98) && (rd(s, 1025) == 114) && (rd(s, 1026) == 97) && (rd(s, 1027) == 110) && (rd(s, 1028) == 99) && (rd(s, 1029) == 104) && (rd(s, 1030) == 101) && (rd(s, 1031) == 115)) ? 1 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 116) && (rd(s, 1025) == 97) && (rd(s, 1026) == 103) && (rd(s, 1027) == 70) && (rd(s, 1028) == 111) && (rd(s, 1029) == 114) && (rd(s, 1030) == 109) && (rd(s, 1031) == 97) && (rd(s, 1032) == 116)) ? 2 :
  ((rd(s, 2006) == 13) && (rd(s, 1024) == 114) && (rd(s, 1025) == 101) && (rd(s, 1026) == 112) && (rd(s, 1027) == 111) && (rd(s, 1028) == 115) && (rd(s, 1029) == 105) && (rd(s, 1030) == 116) && (rd(s, 1031) == 111) && (rd(s, 1032) == 114) && (rd(s, 1033) == 121) && (rd(s, 1034) == 85) && (rd(s, 1035) == 114) && (rd(s, 1036) == 108)) ? 3 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 112) && (rd(s, 1025) == 108) && (rd(s, 1026) == 117) && (rd(s, 1027) == 103) && (rd(s, 1028) == 105) && (rd(s, 1029) == 110) && (rd(s, 1030) == 115)) ? 4 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 116) && (rd(s, 1027) == 101) && (rd(s, 1028) == 110) && (rd(s, 1029) == 100) && (rd(s, 1030) == 115)) ? 5 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 100) && (rd(s, 1025) == 114) && (rd(s, 1026) == 121) && (rd(s, 1027) == 82) && (rd(s, 1028) == 117) && (rd(s, 1029) == 110)) ? 6 :
  ((rd(s, 2006) == 2) && (rd(s, 1024) == 99) && (rd(s, 1025) == 105)) ? 7 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 98) && (rd(s, 1027) == 117) && (rd(s, 1028) == 103)) ? 8 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 112) && (rd(s, 1025) == 114) && (rd(s, 1026) == 101) && (rd(s, 1027) == 115) && (rd(s, 1028) == 101) && (rd(s, 1029) == 116)) ? 9 :
  99;

// 1=str ($schema/tagFormat/repositoryUrl/preset), 2=str_or_gen_arr (extends), 5=gen_arr (branches/plugins), 7=bool (dryRun/ci/debug)
fn val_kind_of(kid:int) -> int =
  ((kid == 0) || (kid == 2) || (kid == 3) || (kid == 9)) ? 1 :
  ((kid == 1) || (kid == 4)) ? 5 :
  (kid == 5) ? 2 :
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
  (vk == 2) ? step_phase_4_str_or_arr(s, c) :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 64), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 106), 21, 115), 22, 111), 23, 110), 24, 46), 25, 115), 26, 99), 27, 104), 28, 101), 29, 109), 30, 97), 31, 115), 32, 116), 33, 111), 34, 114), 35, 101), 36, 46), 37, 111), 38, 114), 39, 103), 40, 47), 41, 115), 42, 101), 43, 109), 44, 97), 45, 110), 46, 116), 47, 105), 48, 99), 49, 45), 50, 114), 51, 101), 52, 108), 53, 101), 54, 97), 55, 115), 56, 101), 57, 46), 58, 106), 59, 115), 60, 111), 61, 110), 62, 34), 63, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 98), 3, 114), 4, 97), 5, 110), 6, 99), 7, 104), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 109), 15, 97), 16, 105), 17, 110), 18, 34), 19, 44), 20, 34), 21, 110), 22, 101), 23, 120), 24, 116), 25, 34), 26, 93), 27, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 55), 0, 123), 1, 34), 2, 98), 3, 114), 4, 97), 5, 110), 6, 99), 7, 104), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 109), 15, 97), 16, 105), 17, 110), 18, 34), 19, 44), 20, 123), 21, 34), 22, 110), 23, 97), 24, 109), 25, 101), 26, 34), 27, 58), 28, 34), 29, 98), 30, 101), 31, 116), 32, 97), 33, 34), 34, 44), 35, 34), 36, 112), 37, 114), 38, 101), 39, 114), 40, 101), 41, 108), 42, 101), 43, 97), 44, 115), 45, 101), 46, 34), 47, 58), 48, 116), 49, 114), 50, 117), 51, 101), 52, 125), 53, 93), 54, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 116), 3, 97), 4, 103), 5, 70), 6, 111), 7, 114), 8, 109), 9, 97), 10, 116), 11, 34), 12, 58), 13, 34), 14, 118), 15, 34), 16, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 51), 0, 123), 1, 34), 2, 114), 3, 101), 4, 112), 5, 111), 6, 115), 7, 105), 8, 116), 9, 111), 10, 114), 11, 121), 12, 85), 13, 114), 14, 108), 15, 34), 16, 58), 17, 34), 18, 104), 19, 116), 20, 116), 21, 112), 22, 115), 23, 58), 24, 47), 25, 47), 26, 103), 27, 105), 28, 116), 29, 104), 30, 117), 31, 98), 32, 46), 33, 99), 34, 111), 35, 109), 36, 47), 37, 111), 38, 114), 39, 103), 40, 47), 41, 114), 42, 101), 43, 112), 44, 111), 45, 46), 46, 103), 47, 105), 48, 116), 49, 34), 50, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 96), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 64), 14, 115), 15, 101), 16, 109), 17, 97), 18, 110), 19, 116), 20, 105), 21, 99), 22, 45), 23, 114), 24, 101), 25, 108), 26, 101), 27, 97), 28, 115), 29, 101), 30, 47), 31, 99), 32, 111), 33, 109), 34, 109), 35, 105), 36, 116), 37, 45), 38, 97), 39, 110), 40, 97), 41, 108), 42, 121), 43, 122), 44, 101), 45, 114), 46, 34), 47, 44), 48, 91), 49, 34), 50, 64), 51, 115), 52, 101), 53, 109), 54, 97), 55, 110), 56, 116), 57, 105), 58, 99), 59, 45), 60, 114), 61, 101), 62, 108), 63, 101), 64, 97), 65, 115), 66, 101), 67, 47), 68, 110), 69, 112), 70, 109), 71, 34), 72, 44), 73, 123), 74, 34), 75, 110), 76, 112), 77, 109), 78, 80), 79, 117), 80, 98), 81, 108), 82, 105), 83, 115), 84, 104), 85, 34), 86, 58), 87, 102), 88, 97), 89, 108), 90, 115), 91, 101), 92, 125), 93, 93), 94, 93), 95, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 34), 12, 115), 13, 101), 14, 109), 15, 97), 16, 110), 17, 116), 18, 105), 19, 99), 20, 45), 21, 114), 22, 101), 23, 108), 24, 101), 25, 97), 26, 115), 27, 101), 28, 45), 29, 109), 30, 111), 31, 110), 32, 111), 33, 114), 34, 101), 35, 112), 36, 111), 37, 34), 38, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 112), 14, 107), 15, 103), 16, 45), 17, 97), 18, 34), 19, 44), 20, 34), 21, 112), 22, 107), 23, 103), 24, 45), 25, 98), 26, 34), 27, 93), 28, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 100), 3, 114), 4, 121), 5, 82), 6, 117), 7, 110), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 99), 3, 105), 4, 34), 5, 58), 6, 102), 7, 97), 8, 108), 9, 115), 10, 101), 11, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 100), 3, 101), 4, 98), 5, 117), 6, 103), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 32), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 116), 8, 34), 9, 58), 10, 34), 11, 99), 12, 111), 13, 110), 14, 118), 15, 101), 16, 110), 17, 116), 18, 105), 19, 111), 20, 110), 21, 97), 22, 108), 23, 99), 24, 111), 25, 109), 26, 109), 27, 105), 28, 116), 29, 115), 30, 34), 31, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 123), 1, 34), 2, 100), 3, 114), 4, 121), 5, 82), 6, 117), 7, 110), 8, 34), 9, 58), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 44), 16, 34), 17, 99), 18, 105), 19, 34), 20, 58), 21, 116), 22, 114), 23, 117), 24, 101), 25, 44), 26, 34), 27, 100), 28, 101), 29, 98), 30, 117), 31, 103), 32, 34), 33, 58), 34, 102), 35, 97), 36, 108), 37, 115), 38, 101), 39, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 236), 0, 32), 1, 123), 2, 10), 3, 32), 4, 32), 5, 34), 6, 36), 7, 115), 8, 99), 9, 104), 10, 101), 11, 109), 12, 97), 13, 34), 14, 58), 15, 32), 16, 34), 17, 104), 18, 116), 19, 116), 20, 112), 21, 115), 22, 58), 23, 47), 24, 47), 25, 115), 26, 46), 27, 100), 28, 101), 29, 118), 30, 47), 31, 114), 32, 34), 33, 44), 34, 10), 35, 32), 36, 32), 37, 34), 38, 98), 39, 114), 40, 97), 41, 110), 42, 99), 43, 104), 44, 101), 45, 115), 46, 34), 47, 58), 48, 32), 49, 91), 50, 34), 51, 109), 52, 97), 53, 105), 54, 110), 55, 34), 56, 93), 57, 44), 58, 10), 59, 32), 60, 32), 61, 34), 62, 116), 63, 97), 64, 103), 65, 70), 66, 111), 67, 114), 68, 109), 69, 97), 70, 116), 71, 34), 72, 58), 73, 32), 74, 34), 75, 118), 76, 34), 77, 44), 78, 10), 79, 32), 80, 32), 81, 34), 82, 114), 83, 101), 84, 112), 85, 111), 86, 115), 87, 105), 88, 116), 89, 111), 90, 114), 91, 121), 92, 85), 93, 114), 94, 108), 95, 34), 96, 58), 97, 32), 98, 34), 99, 103), 100, 105), 101, 116), 102, 64), 103, 103), 104, 104), 105, 58), 106, 97), 107, 47), 108, 98), 109, 34), 110, 44), 111, 10), 112, 32), 113, 32), 114, 34), 115, 112), 116, 108), 117, 117), 118, 103), 119, 105), 120, 110), 121, 115), 122, 34), 123, 58), 124, 32), 125, 91), 126, 34), 127, 64), 128, 115), 129, 114), 130, 47), 131, 103), 132, 105), 133, 116), 134, 34), 135, 93), 136, 44), 137, 10), 138, 32), 139, 32), 140, 34), 141, 101), 142, 120), 143, 116), 144, 101), 145, 110), 146, 100), 147, 115), 148, 34), 149, 58), 150, 32), 151, 34), 152, 115), 153, 114), 154, 45), 155, 99), 156, 102), 157, 103), 158, 34), 159, 44), 160, 10), 161, 32), 162, 32), 163, 34), 164, 100), 165, 114), 166, 121), 167, 82), 168, 117), 169, 110), 170, 34), 171, 58), 172, 32), 173, 102), 174, 97), 175, 108), 176, 115), 177, 101), 178, 44), 179, 10), 180, 32), 181, 32), 182, 34), 183, 99), 184, 105), 185, 34), 186, 58), 187, 32), 188, 116), 189, 114), 190, 117), 191, 101), 192, 44), 193, 10), 194, 32), 195, 32), 196, 34), 197, 100), 198, 101), 199, 98), 200, 117), 201, 103), 202, 34), 203, 58), 204, 32), 205, 102), 206, 97), 207, 108), 208, 115), 209, 101), 210, 44), 211, 10), 212, 32), 213, 32), 214, 34), 215, 112), 216, 114), 217, 101), 218, 115), 219, 101), 220, 116), 221, 34), 222, 58), 223, 32), 224, 34), 225, 97), 226, 110), 227, 103), 228, 117), 229, 108), 230, 97), 231, 114), 232, 34), 233, 10), 234, 125), 235, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 9), 0, 34), 1, 114), 2, 101), 3, 108), 4, 101), 5, 97), 6, 115), 7, 101), 8, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(s, 2013, 1), 0, 55);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(s, 2013, 5), 0, 102), 1, 97), 2, 108), 3, 115), 4, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 125), 2, 122);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 98), 3, 114), 4, 97), 5, 110), 6, 99), 7, 104), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 93), 14, 44), 15, 34), 16, 98), 17, 114), 18, 97), 19, 110), 20, 99), 21, 104), 22, 101), 23, 115), 24, 34), 25, 58), 26, 91), 27, 34), 28, 109), 29, 97), 30, 105), 31, 110), 32, 34), 33, 93), 34, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 100), 3, 114), 4, 121), 5, 82), 6, 117), 7, 110), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 44), 15, 34), 16, 100), 17, 114), 18, 121), 19, 82), 20, 117), 21, 110), 22, 34), 23, 58), 24, 102), 25, 97), 26, 108), 27, 115), 28, 101), 29, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 52), 12, 50), 13, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 98), 3, 114), 4, 97), 5, 110), 6, 99), 7, 104), 8, 101), 9, 115), 10, 34), 11, 58), 12, 34), 13, 109), 14, 97), 15, 105), 16, 110), 17, 34), 18, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 98), 3, 114), 4, 97), 5, 110), 6, 99), 7, 104), 8, 101), 9, 115), 10, 34), 11, 58), 12, 123), 13, 125), 14, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 116), 3, 97), 4, 103), 5, 70), 6, 111), 7, 114), 8, 109), 9, 97), 10, 116), 11, 34), 12, 58), 13, 116), 14, 114), 15, 117), 16, 101), 17, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 116), 3, 97), 4, 103), 5, 70), 6, 111), 7, 114), 8, 109), 9, 97), 10, 116), 11, 34), 12, 58), 13, 34), 14, 34), 15, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 114), 3, 101), 4, 112), 5, 111), 6, 115), 7, 105), 8, 116), 9, 111), 10, 114), 11, 121), 12, 85), 13, 114), 14, 108), 15, 34), 16, 58), 17, 91), 18, 93), 19, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 123), 12, 125), 13, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 34), 12, 110), 13, 112), 14, 109), 15, 34), 16, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 110), 7, 100), 8, 115), 9, 34), 10, 58), 11, 123), 12, 125), 13, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 100), 3, 114), 4, 121), 5, 82), 6, 117), 7, 110), 8, 34), 9, 58), 10, 34), 11, 116), 12, 114), 13, 117), 14, 101), 15, 34), 16, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 8), 0, 123), 1, 34), 2, 99), 3, 105), 4, 34), 5, 58), 6, 49), 7, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 100), 3, 101), 4, 98), 5, 117), 6, 103), 7, 34), 8, 58), 9, 110), 10, 117), 11, 108), 12, 108), 13, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 116), 8, 34), 9, 58), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 99), 3, 105), 4, 34), 5, 58), 6, 116), 7, 114), 8, 117), 9, 101), 10, 44), 11, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 98), 3, 114), 4, 97), 5, 110), 6, 99), 7, 104), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 109), 15, 97), 16, 105), 17, 110), 18, 34), 19, 44), 20, 93), 21, 125);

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
    4007, 1380733778);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
