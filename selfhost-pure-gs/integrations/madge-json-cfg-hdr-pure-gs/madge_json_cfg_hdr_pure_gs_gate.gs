// madge-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Madge .madgerc validator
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
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 102) && (rd(s, 1025) == 111) && (rd(s, 1026) == 110) && (rd(s, 1027) == 116) && (rd(s, 1028) == 78) && (rd(s, 1029) == 97) && (rd(s, 1030) == 109) && (rd(s, 1031) == 101)) ? 0 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 102) && (rd(s, 1025) == 111) && (rd(s, 1026) == 110) && (rd(s, 1027) == 116) && (rd(s, 1028) == 83) && (rd(s, 1029) == 105) && (rd(s, 1030) == 122) && (rd(s, 1031) == 101)) ? 1 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 98) && (rd(s, 1025) == 97) && (rd(s, 1026) == 99) && (rd(s, 1027) == 107) && (rd(s, 1028) == 103) && (rd(s, 1029) == 114) && (rd(s, 1030) == 111) && (rd(s, 1031) == 117) && (rd(s, 1032) == 110) && (rd(s, 1033) == 100) && (rd(s, 1034) == 67) && (rd(s, 1035) == 111) && (rd(s, 1036) == 108) && (rd(s, 1037) == 111) && (rd(s, 1038) == 114)) ? 2 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 110) && (rd(s, 1025) == 111) && (rd(s, 1026) == 100) && (rd(s, 1027) == 101) && (rd(s, 1028) == 67) && (rd(s, 1029) == 111) && (rd(s, 1030) == 108) && (rd(s, 1031) == 111) && (rd(s, 1032) == 114)) ? 3 :
  ((rd(s, 2006) == 17) && (rd(s, 1024) == 110) && (rd(s, 1025) == 111) && (rd(s, 1026) == 68) && (rd(s, 1027) == 101) && (rd(s, 1028) == 112) && (rd(s, 1029) == 101) && (rd(s, 1030) == 110) && (rd(s, 1031) == 100) && (rd(s, 1032) == 101) && (rd(s, 1033) == 110) && (rd(s, 1034) == 99) && (rd(s, 1035) == 121) && (rd(s, 1036) == 67) && (rd(s, 1037) == 111) && (rd(s, 1038) == 108) && (rd(s, 1039) == 111) && (rd(s, 1040) == 114)) ? 4 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 99) && (rd(s, 1025) == 121) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 105) && (rd(s, 1029) == 99) && (rd(s, 1030) == 78) && (rd(s, 1031) == 111) && (rd(s, 1032) == 100) && (rd(s, 1033) == 101) && (rd(s, 1034) == 67) && (rd(s, 1035) == 111) && (rd(s, 1036) == 108) && (rd(s, 1037) == 111) && (rd(s, 1038) == 114)) ? 5 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 101) && (rd(s, 1025) == 100) && (rd(s, 1026) == 103) && (rd(s, 1027) == 101) && (rd(s, 1028) == 67) && (rd(s, 1029) == 111) && (rd(s, 1030) == 108) && (rd(s, 1031) == 111) && (rd(s, 1032) == 114)) ? 6 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 103) && (rd(s, 1025) == 114) && (rd(s, 1026) == 97) && (rd(s, 1027) == 112) && (rd(s, 1028) == 104) && (rd(s, 1029) == 86) && (rd(s, 1030) == 105) && (rd(s, 1031) == 122) && (rd(s, 1032) == 79) && (rd(s, 1033) == 112) && (rd(s, 1034) == 116) && (rd(s, 1035) == 105) && (rd(s, 1036) == 111) && (rd(s, 1037) == 110) && (rd(s, 1038) == 115)) ? 7 :
  ((rd(s, 2006) == 12) && (rd(s, 1024) == 103) && (rd(s, 1025) == 114) && (rd(s, 1026) == 97) && (rd(s, 1027) == 112) && (rd(s, 1028) == 104) && (rd(s, 1029) == 86) && (rd(s, 1030) == 105) && (rd(s, 1031) == 122) && (rd(s, 1032) == 80) && (rd(s, 1033) == 97) && (rd(s, 1034) == 116) && (rd(s, 1035) == 104)) ? 8 :
  ((rd(s, 2006) == 16) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 116) && (rd(s, 1027) == 101) && (rd(s, 1028) == 99) && (rd(s, 1029) == 116) && (rd(s, 1030) == 105) && (rd(s, 1031) == 118) && (rd(s, 1032) == 101) && (rd(s, 1033) == 79) && (rd(s, 1034) == 112) && (rd(s, 1035) == 116) && (rd(s, 1036) == 105) && (rd(s, 1037) == 111) && (rd(s, 1038) == 110) && (rd(s, 1039) == 115)) ? 9 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 116) && (rd(s, 1025) == 115) && (rd(s, 1026) == 67) && (rd(s, 1027) == 111) && (rd(s, 1028) == 110) && (rd(s, 1029) == 102) && (rd(s, 1030) == 105) && (rd(s, 1031) == 103)) ? 10 :
  ((rd(s, 2006) == 14) && (rd(s, 1024) == 102) && (rd(s, 1025) == 105) && (rd(s, 1026) == 108) && (rd(s, 1027) == 101) && (rd(s, 1028) == 69) && (rd(s, 1029) == 120) && (rd(s, 1030) == 116) && (rd(s, 1031) == 101) && (rd(s, 1032) == 110) && (rd(s, 1033) == 115) && (rd(s, 1034) == 105) && (rd(s, 1035) == 111) && (rd(s, 1036) == 110) && (rd(s, 1037) == 115)) ? 11 :
  ((rd(s, 2006) == 13) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 82) && (rd(s, 1032) == 101) && (rd(s, 1033) == 103) && (rd(s, 1034) == 69) && (rd(s, 1035) == 120) && (rd(s, 1036) == 112)) ? 12 :
  ((rd(s, 2006) == 10) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 78) && (rd(s, 1032) == 112) && (rd(s, 1033) == 109)) ? 13 :
  99;

// 1=str, 4=obj (graphVizOptions/detectiveOptions), 5=arr (fileExtensions/excludeRegExp), 7=bool (includeNpm)
fn val_kind_of(kid:int) -> int =
  ((kid == 7) || (kid == 9)) ? 4 :
  ((kid == 11) || (kid == 12)) ? 5 :
  (kid == 13) ? 7 :
  1;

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
  (kid == 10) ? 1024 :
  (kid == 11) ? 2048 :
  (kid == 12) ? 4096 :
  (kid == 13) ? 8192 :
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
  let s2 = iterate(step_one_char, 384, s1, 0) in
  finalize_parse(s2);

fn record_test(s:ints, idx:int, exp:int) -> ints =
  let ok = rd(s, 2015) in
  let pass = (ok == exp) ? 1 : 0 in
  wr(s, 3000 + idx, pass);

fn load_t01(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 123), 1, 125);

fn load_t02(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 102), 3, 111), 4, 110), 5, 116), 6, 78), 7, 97), 8, 109), 9, 101), 10, 34), 11, 58), 12, 34), 13, 65), 14, 114), 15, 105), 16, 97), 17, 108), 18, 34), 19, 44), 20, 34), 21, 102), 22, 111), 23, 110), 24, 116), 25, 83), 26, 105), 27, 122), 28, 101), 29, 34), 30, 58), 31, 34), 32, 49), 33, 52), 34, 112), 35, 120), 36, 34), 37, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 51), 0, 123), 1, 34), 2, 98), 3, 97), 4, 99), 5, 107), 6, 103), 7, 114), 8, 111), 9, 117), 10, 110), 11, 100), 12, 67), 13, 111), 14, 108), 15, 111), 16, 114), 17, 34), 18, 58), 19, 34), 20, 35), 21, 49), 22, 49), 23, 49), 24, 49), 25, 49), 26, 49), 27, 34), 28, 44), 29, 34), 30, 110), 31, 111), 32, 100), 33, 101), 34, 67), 35, 111), 36, 108), 37, 111), 38, 114), 39, 34), 40, 58), 41, 34), 42, 35), 43, 99), 44, 54), 45, 99), 46, 53), 47, 102), 48, 101), 49, 34), 50, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 81), 0, 123), 1, 34), 2, 110), 3, 111), 4, 68), 5, 101), 6, 112), 7, 101), 8, 110), 9, 100), 10, 101), 11, 110), 12, 99), 13, 121), 14, 67), 15, 111), 16, 108), 17, 111), 18, 114), 19, 34), 20, 58), 21, 34), 22, 35), 23, 99), 24, 102), 25, 102), 26, 102), 27, 97), 28, 99), 29, 34), 30, 44), 31, 34), 32, 99), 33, 121), 34, 99), 35, 108), 36, 105), 37, 99), 38, 78), 39, 111), 40, 100), 41, 101), 42, 67), 43, 111), 44, 108), 45, 111), 46, 114), 47, 34), 48, 58), 49, 34), 50, 35), 51, 102), 52, 102), 53, 54), 54, 99), 55, 54), 56, 48), 57, 34), 58, 44), 59, 34), 60, 101), 61, 100), 62, 103), 63, 101), 64, 67), 65, 111), 66, 108), 67, 111), 68, 114), 69, 34), 70, 58), 71, 34), 72, 35), 73, 55), 74, 53), 75, 55), 76, 53), 77, 55), 78, 53), 79, 34), 80, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 103), 3, 114), 4, 97), 5, 112), 6, 104), 7, 86), 8, 105), 9, 122), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 125), 21, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 42), 0, 123), 1, 34), 2, 103), 3, 114), 4, 97), 5, 112), 6, 104), 7, 86), 8, 105), 9, 122), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 123), 20, 34), 21, 71), 22, 34), 23, 58), 24, 123), 25, 34), 26, 114), 27, 97), 28, 110), 29, 107), 30, 100), 31, 105), 32, 114), 33, 34), 34, 58), 35, 34), 36, 76), 37, 82), 38, 34), 39, 125), 40, 125), 41, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 103), 3, 114), 4, 97), 5, 112), 6, 104), 7, 86), 8, 105), 9, 122), 10, 80), 11, 97), 12, 116), 13, 104), 14, 34), 15, 58), 16, 34), 17, 47), 18, 117), 19, 115), 20, 114), 21, 47), 22, 98), 23, 105), 24, 110), 25, 47), 26, 100), 27, 111), 28, 116), 29, 34), 30, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 52), 0, 123), 1, 34), 2, 100), 3, 101), 4, 116), 5, 101), 6, 99), 7, 116), 8, 105), 9, 118), 10, 101), 11, 79), 12, 112), 13, 116), 14, 105), 15, 111), 16, 110), 17, 115), 18, 34), 19, 58), 20, 123), 21, 34), 22, 116), 23, 115), 24, 34), 25, 58), 26, 123), 27, 34), 28, 115), 29, 107), 30, 105), 31, 112), 32, 84), 33, 121), 34, 112), 35, 101), 36, 73), 37, 109), 38, 112), 39, 111), 40, 114), 41, 116), 42, 115), 43, 34), 44, 58), 45, 116), 46, 114), 47, 117), 48, 101), 49, 125), 50, 125), 51, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 116), 3, 115), 4, 67), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 34), 11, 58), 12, 34), 13, 46), 14, 47), 15, 116), 16, 115), 17, 99), 18, 111), 19, 110), 20, 102), 21, 105), 22, 103), 23, 46), 24, 106), 25, 115), 26, 111), 27, 110), 28, 34), 29, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 36), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 101), 6, 69), 7, 120), 8, 116), 9, 101), 10, 110), 11, 115), 12, 105), 13, 111), 14, 110), 15, 115), 16, 34), 17, 58), 18, 91), 19, 34), 20, 106), 21, 115), 22, 34), 23, 44), 24, 34), 25, 116), 26, 115), 27, 34), 28, 44), 29, 34), 30, 116), 31, 115), 32, 120), 33, 34), 34, 93), 35, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 52), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 82), 10, 101), 11, 103), 12, 69), 13, 120), 14, 112), 15, 34), 16, 58), 17, 91), 18, 34), 19, 94), 20, 110), 21, 111), 22, 100), 23, 101), 24, 95), 25, 109), 26, 111), 27, 100), 28, 117), 29, 108), 30, 101), 31, 115), 32, 47), 33, 34), 34, 44), 35, 34), 36, 92), 37, 92), 38, 46), 39, 116), 40, 101), 41, 115), 42, 116), 43, 92), 44, 92), 45, 46), 46, 116), 47, 115), 48, 36), 49, 34), 50, 93), 51, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 78), 10, 112), 11, 109), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 78), 10, 112), 11, 109), 12, 34), 13, 58), 14, 102), 15, 97), 16, 108), 17, 115), 18, 101), 19, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 71), 0, 123), 1, 34), 2, 116), 3, 115), 4, 67), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 34), 11, 58), 12, 34), 13, 116), 14, 115), 15, 99), 16, 111), 17, 110), 18, 102), 19, 105), 20, 103), 21, 46), 22, 106), 23, 115), 24, 111), 25, 110), 26, 34), 27, 44), 28, 34), 29, 102), 30, 105), 31, 108), 32, 101), 33, 69), 34, 120), 35, 116), 36, 101), 37, 110), 38, 115), 39, 105), 40, 111), 41, 110), 42, 115), 43, 34), 44, 58), 45, 91), 46, 34), 47, 116), 48, 115), 49, 34), 50, 93), 51, 44), 52, 34), 53, 105), 54, 110), 55, 99), 56, 108), 57, 117), 58, 100), 59, 101), 60, 78), 61, 112), 62, 109), 63, 34), 64, 58), 65, 102), 66, 97), 67, 108), 68, 115), 69, 101), 70, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 67), 0, 123), 1, 34), 2, 98), 3, 97), 4, 99), 5, 107), 6, 103), 7, 114), 8, 111), 9, 117), 10, 110), 11, 100), 12, 67), 13, 111), 14, 108), 15, 111), 16, 114), 17, 34), 18, 58), 19, 34), 20, 35), 21, 48), 22, 48), 23, 48), 24, 34), 25, 44), 26, 34), 27, 103), 28, 114), 29, 97), 30, 112), 31, 104), 32, 86), 33, 105), 34, 122), 35, 79), 36, 112), 37, 116), 38, 105), 39, 111), 40, 110), 41, 115), 42, 34), 43, 58), 44, 123), 45, 34), 46, 69), 47, 34), 48, 58), 49, 123), 50, 34), 51, 99), 52, 111), 53, 108), 54, 111), 55, 114), 56, 34), 57, 58), 58, 34), 59, 35), 60, 102), 61, 102), 62, 102), 63, 34), 64, 125), 65, 125), 66, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 363), 0, 32), 1, 123), 2, 10), 3, 32), 4, 32), 5, 34), 6, 102), 7, 111), 8, 110), 9, 116), 10, 78), 11, 97), 12, 109), 13, 101), 14, 34), 15, 58), 16, 32), 17, 34), 18, 65), 19, 114), 20, 105), 21, 97), 22, 108), 23, 34), 24, 44), 25, 10), 26, 32), 27, 32), 28, 34), 29, 102), 30, 111), 31, 110), 32, 116), 33, 83), 34, 105), 35, 122), 36, 101), 37, 34), 38, 58), 39, 32), 40, 34), 41, 49), 42, 50), 43, 112), 44, 120), 45, 34), 46, 44), 47, 10), 48, 32), 49, 32), 50, 34), 51, 98), 52, 97), 53, 99), 54, 107), 55, 103), 56, 114), 57, 111), 58, 117), 59, 110), 60, 100), 61, 67), 62, 111), 63, 108), 64, 111), 65, 114), 66, 34), 67, 58), 68, 32), 69, 34), 70, 35), 71, 49), 72, 49), 73, 49), 74, 34), 75, 44), 76, 10), 77, 32), 78, 32), 79, 34), 80, 110), 81, 111), 82, 100), 83, 101), 84, 67), 85, 111), 86, 108), 87, 111), 88, 114), 89, 34), 90, 58), 91, 32), 92, 34), 93, 35), 94, 99), 95, 99), 96, 99), 97, 34), 98, 44), 99, 10), 100, 32), 101, 32), 102, 34), 103, 110), 104, 111), 105, 68), 106, 101), 107, 112), 108, 101), 109, 110), 110, 100), 111, 101), 112, 110), 113, 99), 114, 121), 115, 67), 116, 111), 117, 108), 118, 111), 119, 114), 120, 34), 121, 58), 122, 32), 123, 34), 124, 35), 125, 48), 126, 102), 127, 48), 128, 34), 129, 44), 130, 10), 131, 32), 132, 32), 133, 34), 134, 99), 135, 121), 136, 99), 137, 108), 138, 105), 139, 99), 140, 78), 141, 111), 142, 100), 143, 101), 144, 67), 145, 111), 146, 108), 147, 111), 148, 114), 149, 34), 150, 58), 151, 32), 152, 34), 153, 35), 154, 102), 155, 48), 156, 48), 157, 34), 158, 44), 159, 10), 160, 32), 161, 32), 162, 34), 163, 101), 164, 100), 165, 103), 166, 101), 167, 67), 168, 111), 169, 108), 170, 111), 171, 114), 172, 34), 173, 58), 174, 32), 175, 34), 176, 35), 177, 56), 178, 56), 179, 56), 180, 34), 181, 44), 182, 10), 183, 32), 184, 32), 185, 34), 186, 103), 187, 114), 188, 97), 189, 112), 190, 104), 191, 86), 192, 105), 193, 122), 194, 79), 195, 112), 196, 116), 197, 105), 198, 111), 199, 110), 200, 115), 201, 34), 202, 58), 203, 32), 204, 123), 205, 125), 206, 44), 207, 10), 208, 32), 209, 32), 210, 34), 211, 103), 212, 114), 213, 97), 214, 112), 215, 104), 216, 86), 217, 105), 218, 122), 219, 80), 220, 97), 221, 116), 222, 104), 223, 34), 224, 58), 225, 32), 226, 34), 227, 47), 228, 98), 229, 105), 230, 110), 231, 47), 232, 100), 233, 111), 234, 116), 235, 34), 236, 44), 237, 10), 238, 32), 239, 32), 240, 34), 241, 100), 242, 101), 243, 116), 244, 101), 245, 99), 246, 116), 247, 105), 248, 118), 249, 101), 250, 79), 251, 112), 252, 116), 253, 105), 254, 111), 255, 110), 256, 115), 257, 34), 258, 58), 259, 32), 260, 123), 261, 125), 262, 44), 263, 10), 264, 32), 265, 32), 266, 34), 267, 116), 268, 115), 269, 67), 270, 111), 271, 110), 272, 102), 273, 105), 274, 103), 275, 34), 276, 58), 277, 32), 278, 34), 279, 116), 280, 115), 281, 46), 282, 106), 283, 115), 284, 111), 285, 110), 286, 34), 287, 44), 288, 10), 289, 32), 290, 32), 291, 34), 292, 102), 293, 105), 294, 108), 295, 101), 296, 69), 297, 120), 298, 116), 299, 101), 300, 110), 301, 115), 302, 105), 303, 111), 304, 110), 305, 115), 306, 34), 307, 58), 308, 32), 309, 91), 310, 34), 311, 116), 312, 115), 313, 34), 314, 93), 315, 44), 316, 10), 317, 32), 318, 32), 319, 34), 320, 101), 321, 120), 322, 99), 323, 108), 324, 117), 325, 100), 326, 101), 327, 82), 328, 101), 329, 103), 330, 69), 331, 120), 332, 112), 333, 34), 334, 58), 335, 32), 336, 91), 337, 93), 338, 44), 339, 10), 340, 32), 341, 32), 342, 34), 343, 105), 344, 110), 345, 99), 346, 108), 347, 117), 348, 100), 349, 101), 350, 78), 351, 112), 352, 109), 353, 34), 354, 58), 355, 32), 356, 116), 357, 114), 358, 117), 359, 101), 360, 10), 361, 125), 362, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 7), 0, 34), 1, 109), 2, 97), 3, 100), 4, 103), 5, 101), 6, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 52), 1, 50);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 125), 2, 120);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 102), 3, 111), 4, 110), 5, 116), 6, 78), 7, 97), 8, 109), 9, 101), 10, 34), 11, 58), 12, 34), 13, 65), 14, 34), 15, 44), 16, 34), 17, 102), 18, 111), 19, 110), 20, 116), 21, 78), 22, 97), 23, 109), 24, 101), 25, 34), 26, 58), 27, 34), 28, 66), 29, 34), 30, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 101), 6, 69), 7, 120), 8, 116), 9, 101), 10, 110), 11, 115), 12, 105), 13, 111), 14, 110), 15, 115), 16, 34), 17, 58), 18, 91), 19, 93), 20, 44), 21, 34), 22, 102), 23, 105), 24, 108), 25, 101), 26, 69), 27, 120), 28, 116), 29, 101), 30, 110), 31, 115), 32, 105), 33, 111), 34, 110), 35, 115), 36, 34), 37, 58), 38, 91), 39, 34), 40, 106), 41, 115), 42, 34), 43, 93), 44, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 78), 10, 112), 11, 109), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 44), 19, 34), 20, 105), 21, 110), 22, 99), 23, 108), 24, 117), 25, 100), 26, 101), 27, 78), 28, 112), 29, 109), 30, 34), 31, 58), 32, 102), 33, 97), 34, 108), 35, 115), 36, 101), 37, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 102), 3, 111), 4, 110), 5, 116), 6, 78), 7, 97), 8, 109), 9, 101), 10, 34), 11, 58), 12, 49), 13, 50), 14, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 102), 3, 111), 4, 110), 5, 116), 6, 78), 7, 97), 8, 109), 9, 101), 10, 34), 11, 58), 12, 34), 13, 34), 14, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 102), 3, 111), 4, 110), 5, 116), 6, 83), 7, 105), 8, 122), 9, 101), 10, 34), 11, 58), 12, 116), 13, 114), 14, 117), 15, 101), 16, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 98), 3, 97), 4, 99), 5, 107), 6, 103), 7, 114), 8, 111), 9, 117), 10, 110), 11, 100), 12, 67), 13, 111), 14, 108), 15, 111), 16, 114), 17, 34), 18, 58), 19, 91), 20, 93), 21, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 110), 3, 111), 4, 100), 5, 101), 6, 67), 7, 111), 8, 108), 9, 111), 10, 114), 11, 34), 12, 58), 13, 123), 14, 125), 15, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 110), 3, 111), 4, 68), 5, 101), 6, 112), 7, 101), 8, 110), 9, 100), 10, 101), 11, 110), 12, 99), 13, 121), 14, 67), 15, 111), 16, 108), 17, 111), 18, 114), 19, 34), 20, 58), 21, 34), 22, 34), 23, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 99), 3, 121), 4, 99), 5, 108), 6, 105), 7, 99), 8, 78), 9, 111), 10, 100), 11, 101), 12, 67), 13, 111), 14, 108), 15, 111), 16, 114), 17, 34), 18, 58), 19, 48), 20, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 101), 3, 100), 4, 103), 5, 101), 6, 67), 7, 111), 8, 108), 9, 111), 10, 114), 11, 34), 12, 58), 13, 102), 14, 97), 15, 108), 16, 115), 17, 101), 18, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 103), 3, 114), 4, 97), 5, 112), 6, 104), 7, 86), 8, 105), 9, 122), 10, 79), 11, 112), 12, 116), 13, 105), 14, 111), 15, 110), 16, 115), 17, 34), 18, 58), 19, 91), 20, 93), 21, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 103), 3, 114), 4, 97), 5, 112), 6, 104), 7, 86), 8, 105), 9, 122), 10, 80), 11, 97), 12, 116), 13, 104), 14, 34), 15, 58), 16, 57), 17, 57), 18, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 100), 3, 101), 4, 116), 5, 101), 6, 99), 7, 116), 8, 105), 9, 118), 10, 101), 11, 79), 12, 112), 13, 116), 14, 105), 15, 111), 16, 110), 17, 115), 18, 34), 19, 58), 20, 34), 21, 116), 22, 115), 23, 34), 24, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 116), 3, 115), 4, 67), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 34), 11, 58), 12, 116), 13, 114), 14, 117), 15, 101), 16, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 101), 6, 69), 7, 120), 8, 116), 9, 101), 10, 110), 11, 115), 12, 105), 13, 111), 14, 110), 15, 115), 16, 34), 17, 58), 18, 34), 19, 106), 20, 115), 21, 34), 22, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 82), 10, 101), 11, 103), 12, 69), 13, 120), 14, 112), 15, 34), 16, 58), 17, 123), 18, 125), 19, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 78), 10, 112), 11, 109), 12, 34), 13, 58), 14, 34), 15, 121), 16, 101), 17, 115), 18, 34), 19, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 78), 10, 112), 11, 109), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 44), 19, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 26), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 101), 6, 69), 7, 120), 8, 116), 9, 101), 10, 110), 11, 115), 12, 105), 13, 111), 14, 110), 15, 115), 16, 34), 17, 58), 18, 91), 19, 34), 20, 116), 21, 115), 22, 34), 23, 44), 24, 93), 25, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 102), 3, 111), 4, 110), 5, 116), 6, 78), 7, 97), 8, 109), 9, 101), 10, 34), 11, 58), 12, 34), 13, 97), 14, 1), 15, 98), 16, 34), 17, 125);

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
    4007, 1296122951);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
