// knip-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Knip knip.json validator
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
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 101) && (rd(s, 1025) == 110) && (rd(s, 1026) == 116) && (rd(s, 1027) == 114) && (rd(s, 1028) == 121)) ? 1 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 112) && (rd(s, 1025) == 114) && (rd(s, 1026) == 111) && (rd(s, 1027) == 106) && (rd(s, 1028) == 101) && (rd(s, 1029) == 99) && (rd(s, 1030) == 116)) ? 2 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101)) ? 3 :
  ((rd(s, 2006) == 18) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 68) && (rd(s, 1031) == 101) && (rd(s, 1032) == 112) && (rd(s, 1033) == 101) && (rd(s, 1034) == 110) && (rd(s, 1035) == 100) && (rd(s, 1036) == 101) && (rd(s, 1037) == 110) && (rd(s, 1038) == 99) && (rd(s, 1039) == 105) && (rd(s, 1040) == 101) && (rd(s, 1041) == 115)) ? 4 :
  ((rd(s, 2006) == 14) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 66) && (rd(s, 1031) == 105) && (rd(s, 1032) == 110) && (rd(s, 1033) == 97) && (rd(s, 1034) == 114) && (rd(s, 1035) == 105) && (rd(s, 1036) == 101) && (rd(s, 1037) == 115)) ? 5 :
  ((rd(s, 2006) == 19) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 69) && (rd(s, 1032) == 110) && (rd(s, 1033) == 116) && (rd(s, 1034) == 114) && (rd(s, 1035) == 121) && (rd(s, 1036) == 69) && (rd(s, 1037) == 120) && (rd(s, 1038) == 112) && (rd(s, 1039) == 111) && (rd(s, 1040) == 114) && (rd(s, 1041) == 116) && (rd(s, 1042) == 115)) ? 6 :
  ((rd(s, 2006) == 10) && (rd(s, 1024) == 119) && (rd(s, 1025) == 111) && (rd(s, 1026) == 114) && (rd(s, 1027) == 107) && (rd(s, 1028) == 115) && (rd(s, 1029) == 112) && (rd(s, 1030) == 97) && (rd(s, 1031) == 99) && (rd(s, 1032) == 101) && (rd(s, 1033) == 115)) ? 7 :
  99;

fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 6) ? 3 :
  (kid == 7) ? 4 :
  2;

fn key_bit_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 1) ? 2 :
  (kid == 2) ? 4 :
  (kid == 3) ? 8 :
  (kid == 4) ? 16 :
  (kid == 5) ? 32 :
  (kid == 6) ? 64 :
  (kid == 7) ? 128 :
  0;

fn bit_set(mask:int, kid:int) -> int =
  (kid == 0) ? ((mask % 2) >= 1 ? 1 : 0) :
  (kid == 1) ? (((mask / 2) % 2) >= 1 ? 1 : 0) :
  (kid == 2) ? (((mask / 4) % 2) >= 1 ? 1 : 0) :
  (kid == 3) ? (((mask / 8) % 2) >= 1 ? 1 : 0) :
  (kid == 4) ? (((mask / 16) % 2) >= 1 ? 1 : 0) :
  (kid == 5) ? (((mask / 32) % 2) >= 1 ? 1 : 0) :
  (kid == 6) ? (((mask / 64) % 2) >= 1 ? 1 : 0) :
  (kid == 7) ? (((mask / 128) % 2) >= 1 ? 1 : 0) :
  0;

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
  (c == 123) ? wr(wr(wr(wr(s, 2001, 1), 2004, 1), 2005, 0), 1088, 0) :
  set_err(s, 2);

fn step_phase_0_wrap(s:ints, c:int) -> ints =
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

fn step_phase_4_ws(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_str_or_arr(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 91) ? wr(wr(wr(s, 2004, 8), 2005, 0), 2012, 1) :
  set_err(s, 11);

fn step_phase_4_schema(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_schema(s, c) :
  (vk == 2) ? step_phase_4_str_or_arr(s, c) :
  (vk == 3) ? step_phase_4_bool(s, c) :
  step_phase_4_ws(s, c);

fn step_phase_5(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_top_str(s) :
  store_str_char(s, c);

fn step_phase_6_done(s:ints, c:int) -> ints =
  step_phase_7(wr(wr(s, 2004, 7), 2005, 0), c);

fn step_phase_6(s:ints, c:int) -> ints =
  let lk = rd(s, 2010) in
  let lp = rd(s, 2011) in
  let ex = lit_expected(lk, lp) in
  let ll = lit_len(lk) in
  (lp >= ll) ? step_phase_6_done(s, c) :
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
  (c == 93) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2004, 7), 2005, 0), 2012, 0)) :
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 1) :
  set_err(s, 15);

fn step_phase_9(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 8), 2005, 1) :
  (c == 93) ? wr(wr(wr(s, 2004, 7), 2005, 0), 2012, 0) :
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

fn step_phase_13_ws_entry(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 3) :
  set_err(s, 16);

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
  let d = rd(s, 2003) in
  let top = rd(s, 1088 + d - 1) in
  (is_ws(c) == 1) ? s :
  ((d == 2) && (top == 2)) ? step_phase_13_ws_entry(s, c) :
  step_phase_13_any(s, c);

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
  (ph == 0) ? step_phase_0_wrap(s, c) :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 50), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 117), 21, 110), 22, 112), 23, 107), 24, 103), 25, 46), 26, 99), 27, 111), 28, 109), 29, 47), 30, 107), 31, 110), 32, 105), 33, 112), 34, 64), 35, 53), 36, 47), 37, 115), 38, 99), 39, 104), 40, 101), 41, 109), 42, 97), 43, 46), 44, 106), 45, 115), 46, 111), 47, 110), 48, 34), 49, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 115), 11, 114), 12, 99), 13, 47), 14, 105), 15, 110), 16, 100), 17, 101), 18, 120), 19, 46), 20, 116), 21, 115), 22, 34), 23, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 91), 10, 34), 11, 115), 12, 114), 13, 99), 14, 47), 15, 105), 16, 110), 17, 100), 18, 101), 19, 120), 20, 46), 21, 116), 22, 115), 23, 34), 24, 44), 25, 34), 26, 115), 27, 114), 28, 99), 29, 47), 30, 99), 31, 108), 32, 105), 33, 46), 34, 116), 35, 115), 36, 34), 37, 93), 38, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 47), 0, 123), 1, 34), 2, 112), 3, 114), 4, 111), 5, 106), 6, 101), 7, 99), 8, 116), 9, 34), 10, 58), 11, 91), 12, 34), 13, 115), 14, 114), 15, 99), 16, 47), 17, 42), 18, 42), 19, 47), 20, 42), 21, 46), 22, 116), 23, 115), 24, 34), 25, 44), 26, 34), 27, 33), 28, 115), 29, 114), 30, 99), 31, 47), 32, 42), 33, 42), 34, 47), 35, 42), 36, 46), 37, 116), 38, 101), 39, 115), 40, 116), 41, 46), 42, 116), 43, 115), 44, 34), 45, 93), 46, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 36), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 100), 13, 105), 14, 115), 15, 116), 16, 47), 17, 42), 18, 42), 19, 34), 20, 44), 21, 34), 22, 99), 23, 111), 24, 118), 25, 101), 26, 114), 27, 97), 28, 103), 29, 101), 30, 47), 31, 42), 32, 42), 33, 34), 34, 93), 35, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 47), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 68), 9, 101), 10, 112), 11, 101), 12, 110), 13, 100), 14, 101), 15, 110), 16, 99), 17, 105), 18, 101), 19, 115), 20, 34), 21, 58), 22, 91), 23, 34), 24, 108), 25, 111), 26, 100), 27, 97), 28, 115), 29, 104), 30, 34), 31, 44), 32, 34), 33, 64), 34, 116), 35, 121), 36, 112), 37, 101), 38, 115), 39, 47), 40, 110), 41, 111), 42, 100), 43, 101), 44, 34), 45, 93), 46, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 66), 9, 105), 10, 110), 11, 97), 12, 114), 13, 105), 14, 101), 15, 115), 16, 34), 17, 58), 18, 91), 19, 34), 20, 114), 21, 105), 22, 109), 23, 114), 24, 97), 25, 102), 26, 34), 27, 44), 28, 34), 29, 101), 30, 115), 31, 98), 32, 117), 33, 105), 34, 108), 35, 100), 36, 34), 37, 93), 38, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 69), 10, 110), 11, 116), 12, 114), 13, 121), 14, 69), 15, 120), 16, 112), 17, 111), 18, 114), 19, 116), 20, 115), 21, 34), 22, 58), 23, 116), 24, 114), 25, 117), 26, 101), 27, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 69), 10, 110), 11, 116), 12, 114), 13, 121), 14, 69), 15, 120), 16, 112), 17, 111), 18, 114), 19, 116), 20, 115), 21, 34), 22, 58), 23, 102), 24, 97), 25, 108), 26, 115), 27, 101), 28, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 125), 16, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 77), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 34), 16, 112), 17, 97), 18, 99), 19, 107), 20, 97), 21, 103), 22, 101), 23, 115), 24, 47), 25, 97), 26, 112), 27, 112), 28, 34), 29, 58), 30, 123), 31, 34), 32, 101), 33, 110), 34, 116), 35, 114), 36, 121), 37, 34), 38, 58), 39, 91), 40, 34), 41, 115), 42, 114), 43, 99), 44, 47), 45, 109), 46, 97), 47, 105), 48, 110), 49, 46), 50, 116), 51, 115), 52, 34), 53, 93), 54, 44), 55, 34), 56, 105), 57, 103), 58, 110), 59, 111), 60, 114), 61, 101), 62, 34), 63, 58), 64, 91), 65, 34), 66, 116), 67, 109), 68, 112), 69, 47), 70, 42), 71, 42), 72, 34), 73, 93), 74, 125), 75, 125), 76, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 345), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 104), 17, 116), 18, 116), 19, 112), 20, 115), 21, 58), 22, 47), 23, 47), 24, 117), 25, 110), 26, 112), 27, 107), 28, 103), 29, 46), 30, 99), 31, 111), 32, 109), 33, 47), 34, 107), 35, 110), 36, 105), 37, 112), 38, 64), 39, 53), 40, 47), 41, 115), 42, 99), 43, 104), 44, 101), 45, 109), 46, 97), 47, 46), 48, 106), 49, 115), 50, 111), 51, 110), 52, 34), 53, 44), 54, 10), 55, 32), 56, 32), 57, 34), 58, 101), 59, 110), 60, 116), 61, 114), 62, 121), 63, 34), 64, 58), 65, 32), 66, 91), 67, 34), 68, 115), 69, 114), 70, 99), 71, 47), 72, 105), 73, 110), 74, 100), 75, 101), 76, 120), 77, 46), 78, 116), 79, 115), 80, 34), 81, 93), 82, 44), 83, 10), 84, 32), 85, 32), 86, 34), 87, 112), 88, 114), 89, 111), 90, 106), 91, 101), 92, 99), 93, 116), 94, 34), 95, 58), 96, 32), 97, 34), 98, 115), 99, 114), 100, 99), 101, 47), 102, 42), 103, 42), 104, 47), 105, 42), 106, 46), 107, 116), 108, 115), 109, 34), 110, 44), 111, 10), 112, 32), 113, 32), 114, 34), 115, 105), 116, 103), 117, 110), 118, 111), 119, 114), 120, 101), 121, 34), 122, 58), 123, 32), 124, 91), 125, 34), 126, 100), 127, 105), 128, 115), 129, 116), 130, 47), 131, 42), 132, 42), 133, 34), 134, 93), 135, 44), 136, 10), 137, 32), 138, 32), 139, 34), 140, 105), 141, 103), 142, 110), 143, 111), 144, 114), 145, 101), 146, 68), 147, 101), 148, 112), 149, 101), 150, 110), 151, 100), 152, 101), 153, 110), 154, 99), 155, 105), 156, 101), 157, 115), 158, 34), 159, 58), 160, 32), 161, 91), 162, 34), 163, 101), 164, 115), 165, 108), 166, 105), 167, 110), 168, 116), 169, 34), 170, 93), 171, 44), 172, 10), 173, 32), 174, 32), 175, 34), 176, 105), 177, 103), 178, 110), 179, 111), 180, 114), 181, 101), 182, 66), 183, 105), 184, 110), 185, 97), 186, 114), 187, 105), 188, 101), 189, 115), 190, 34), 191, 58), 192, 32), 193, 91), 194, 34), 195, 103), 196, 105), 197, 116), 198, 34), 199, 93), 200, 44), 201, 10), 202, 32), 203, 32), 204, 34), 205, 105), 206, 110), 207, 99), 208, 108), 209, 117), 210, 100), 211, 101), 212, 69), 213, 110), 214, 116), 215, 114), 216, 121), 217, 69), 218, 120), 219, 112), 220, 111), 221, 114), 222, 116), 223, 115), 224, 34), 225, 58), 226, 32), 227, 116), 228, 114), 229, 117), 230, 101), 231, 44), 232, 10), 233, 32), 234, 32), 235, 34), 236, 119), 237, 111), 238, 114), 239, 107), 240, 115), 241, 112), 242, 97), 243, 99), 244, 101), 245, 115), 246, 34), 247, 58), 248, 32), 249, 123), 250, 10), 251, 32), 252, 32), 253, 32), 254, 32), 255, 34), 256, 97), 257, 112), 258, 112), 259, 115), 260, 47), 261, 119), 262, 101), 263, 98), 264, 34), 265, 58), 266, 32), 267, 123), 268, 32), 269, 34), 270, 101), 271, 110), 272, 116), 273, 114), 274, 121), 275, 34), 276, 58), 277, 32), 278, 91), 279, 34), 280, 112), 281, 97), 282, 103), 283, 101), 284, 115), 285, 47), 286, 105), 287, 110), 288, 100), 289, 101), 290, 120), 291, 46), 292, 116), 293, 115), 294, 120), 295, 34), 296, 93), 297, 44), 298, 32), 299, 34), 300, 99), 301, 111), 302, 117), 303, 110), 304, 116), 305, 34), 306, 58), 307, 32), 308, 50), 309, 44), 310, 32), 311, 34), 312, 111), 313, 107), 314, 34), 315, 58), 316, 32), 317, 116), 318, 114), 319, 117), 320, 101), 321, 44), 322, 32), 323, 34), 324, 101), 325, 120), 326, 116), 327, 114), 328, 97), 329, 34), 330, 58), 331, 32), 332, 110), 333, 117), 334, 108), 335, 108), 336, 32), 337, 125), 338, 10), 339, 32), 340, 32), 341, 125), 342, 10), 343, 125), 344, 10);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 34), 16, 97), 17, 34), 18, 58), 19, 123), 20, 34), 21, 98), 22, 34), 23, 58), 24, 123), 25, 34), 26, 99), 27, 34), 28, 58), 29, 123), 30, 34), 31, 100), 32, 34), 33, 58), 34, 91), 35, 49), 36, 44), 37, 50), 38, 44), 39, 51), 40, 93), 41, 125), 42, 125), 43, 125), 44, 125), 45, 125);

fn load_t15(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 123), 1, 125), 2, 123), 3, 125);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 102), 3, 111), 4, 111), 5, 34), 6, 58), 7, 34), 8, 98), 9, 97), 10, 114), 11, 34), 12, 125);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 116), 13, 115), 14, 34), 15, 44), 16, 34), 17, 101), 18, 110), 19, 116), 20, 114), 21, 121), 22, 34), 23, 58), 24, 34), 25, 98), 26, 46), 27, 116), 28, 115), 29, 34), 30, 125);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 125), 16, 44), 17, 34), 18, 119), 19, 111), 20, 114), 21, 107), 22, 115), 23, 112), 24, 97), 25, 99), 26, 101), 27, 115), 28, 34), 29, 58), 30, 123), 31, 125), 32, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 69), 10, 110), 11, 116), 12, 114), 13, 121), 14, 69), 15, 120), 16, 112), 17, 111), 18, 114), 19, 116), 20, 115), 21, 34), 22, 58), 23, 116), 24, 114), 25, 117), 26, 101), 27, 44), 28, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 91), 10, 34), 11, 97), 12, 46), 13, 116), 14, 115), 15, 34), 16, 44), 17, 93), 18, 44), 19, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 91), 10, 34), 11, 97), 12, 46), 13, 116), 14, 115), 15, 34), 16, 44), 17, 93), 18, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 34), 16, 97), 17, 34), 18, 58), 19, 123), 20, 125), 21, 44), 22, 125), 23, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 91), 12, 34), 13, 97), 14, 34), 15, 93), 16, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 34), 11, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 91), 10, 49), 11, 50), 12, 51), 13, 93), 14, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 91), 10, 34), 11, 34), 12, 93), 13, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 69), 10, 110), 11, 116), 12, 114), 13, 121), 14, 69), 15, 120), 16, 112), 17, 111), 18, 114), 19, 116), 20, 115), 21, 34), 22, 58), 23, 34), 24, 116), 25, 114), 26, 117), 27, 101), 28, 34), 29, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 69), 10, 110), 11, 116), 12, 114), 13, 121), 14, 69), 15, 120), 16, 112), 17, 111), 18, 114), 19, 116), 20, 115), 21, 34), 22, 58), 23, 49), 24, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 91), 15, 93), 16, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 34), 16, 97), 17, 112), 18, 112), 19, 34), 20, 58), 21, 34), 22, 115), 23, 114), 24, 99), 25, 34), 26, 125), 27, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 32), 9, 34), 10, 97), 11, 46), 12, 116), 13, 115), 14, 34), 15, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 116), 13, 115), 14, 34), 15, 32), 16, 34), 17, 112), 18, 114), 19, 111), 20, 106), 21, 101), 22, 99), 23, 116), 24, 34), 25, 58), 26, 34), 27, 98), 28, 46), 29, 116), 30, 115), 31, 34), 32, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 116), 13, 115), 14, 34);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 116), 13, 115), 14, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 97), 11, 92), 12, 120), 13, 46), 14, 116), 15, 115), 16, 34), 17, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 34), 8, 58), 9, 34), 10, 97), 11, 1), 12, 98), 13, 34), 14, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 7), 2, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 47), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 115), 12, 34), 13, 58), 14, 123), 15, 34), 16, 97), 17, 34), 18, 58), 19, 123), 20, 34), 21, 98), 22, 34), 23, 58), 24, 123), 25, 34), 26, 99), 27, 34), 28, 58), 29, 123), 30, 34), 31, 100), 32, 34), 33, 58), 34, 123), 35, 34), 36, 101), 37, 34), 38, 58), 39, 123), 40, 125), 41, 125), 42, 125), 43, 125), 44, 125), 45, 125), 46, 125);

fn run_all_tests(s:ints) -> ints =
  record_test(run_validate(load_t44(record_test(run_validate(load_t43(record_test(run_validate(load_t42(record_test(run_validate(load_t41(record_test(run_validate(load_t40(record_test(run_validate(load_t39(record_test(run_validate(load_t38(record_test(run_validate(load_t37(record_test(run_validate(load_t36(record_test(run_validate(load_t35(record_test(run_validate(load_t34(record_test(run_validate(load_t33(record_test(run_validate(load_t32(record_test(run_validate(load_t31(record_test(run_validate(load_t30(record_test(run_validate(load_t29(record_test(run_validate(load_t28(record_test(run_validate(load_t27(record_test(run_validate(load_t26(record_test(run_validate(load_t25(record_test(run_validate(load_t24(record_test(run_validate(load_t23(record_test(run_validate(load_t22(record_test(run_validate(load_t21(record_test(run_validate(load_t20(record_test(run_validate(load_t19(record_test(run_validate(load_t18(record_test(run_validate(load_t17(record_test(run_validate(load_t16(record_test(run_validate(load_t15(record_test(run_validate(load_t14(record_test(run_validate(load_t13(record_test(run_validate(load_t12(record_test(run_validate(load_t11(record_test(run_validate(load_t10(record_test(run_validate(load_t09(record_test(run_validate(load_t08(record_test(run_validate(load_t07(record_test(run_validate(load_t06(record_test(run_validate(load_t05(record_test(run_validate(load_t04(record_test(run_validate(load_t03(record_test(run_validate(load_t02(record_test(run_validate(load_t01(s)), 0, 1))), 1, 1))), 2, 1))), 3, 1))), 4, 1))), 5, 1))), 6, 1))), 7, 1))), 8, 1))), 9, 1))), 10, 1))), 11, 1))), 12, 1))), 13, 1))), 14, 0))), 15, 0))), 16, 0))), 17, 0))), 18, 0))), 19, 0))), 20, 0))), 21, 0))), 22, 0))), 23, 0))), 24, 0))), 25, 0))), 26, 0))), 27, 0))), 28, 0))), 29, 0))), 30, 0))), 31, 0))), 32, 0))), 33, 0))), 34, 0))), 35, 0))), 36, 0))), 37, 0))), 38, 0))), 39, 0))), 40, 0))), 41, 0))), 42, 0))), 43, 0);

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
    4007, 1263421776);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
